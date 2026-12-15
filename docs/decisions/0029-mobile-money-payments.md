# 0029: Mobile money payments through pawaPay

Status: proposed, 2026-11-17 (the owner's decisions of the same day). Built on the `phase-6/payments` branch and not
deployed until it has been tested end to end against the pawaPay sandbox and the owner approves.

## Context
A student pays the school outside BusIn and uploads a photo of the receipt, which an administrator approves (ADR 0022).
The owner wants students to be able to pay in the app with MTN Mobile Money or Orange Money, through pawaPay (API v2),
as an added option: the receipt upload stays. Mobile money in Cameroon fails often for ordinary reasons (weak network,
the PIN prompt ignored, an empty wallet), so the flow has to survive interruptions without charging twice or losing a
payment.

## Decision
1. **What can be paid.** A student's pending request (in full, or part 1 when paying in installments), a later
   installment part of an approved subscription, and BusIn's invoice to a school. A request paid by mobile money is
   created first, as today but without a receipt (`payment_method = 'mobile_money'`); the payment then approves it. If
   the payment fails, the request stays pending: the student retries, or sends a receipt instead. An administrator
   cannot approve such a request without a receipt, and cannot decide on it while its payment is in progress.
2. **The server starts every payment.** The `payments` Edge Function, called with the student's session, asks the
   database to open the payment (`start_payment`: checks the item, the amount, one payment in progress per item, and a
   limit per hour), which writes the row with its id first; that id is pawaPay's `depositId` and its idempotency key.
   Only then is pawaPay called. The phone never talks to pawaPay and never holds a key.
3. **The result is applied once, whichever way it arrives:** pawaPay's signed callback, a reconciler every two minutes
   for payments still open, and a status check after any timeout. `settle_payment` locks the row and is a no-op for a
   payment already final. A payment pawaPay has never heard of after 15 minutes is failed. An amount or currency that
   does not match, or a status it does not know, is set aside as `needs_attention` for the platform.
4. **Completed means approved.** The request is approved (part 1 paid with it), or the part is marked paid with a
   receipt line, and the student is told. When the item can no longer take the money (already paid, rejected, ended),
   the payment is refunded in full automatically.
5. **The money.** pawaPay takes 1% of every transaction (payments, payouts, refunds). It told the owner there was
   nothing more for Cameroon, but its sandbox also takes the operators' shares (measured 2026-12-15): MTN 0.75% of a
   payment and 0.30% of a payout or refund, Orange 0.77% of a payment and nothing on the others. BusIn counts them until
   pawaPay confirms otherwise in writing; they are platform settings, like the VAT on pawaPay's fee (0 for now).
   BusIn's margin, which has to cover its infrastructure and the
   service, is its charge per approved student (1,000 XAF a month or 2,000 a semester unless a school has its own,
   whatever the payment method, from the date its charges start), worked out when the request is approved. **It always
   comes from the school's share** (owner, 2026-12-15): students pay exactly the price their school sets.
   **Each school chooses who pays mobile money's transfer fee**, where it sets its price, with a breakdown per way of paying
   (`price_breakdown`): what the student pays, BusIn's charge, the transfer costs and what the school receives.
   - Students (the default): paying by mobile money adds a fee worked out per operator so that the payment and the
     payout are paid for (plus 0.2% for rounding). On a 20,000 XAF semester pass: 20,000 by receipt; by mobile money
     20,700 with either operator, for a school paid on an MTN number. The school receives 18,000 either way, its price
     less BusIn's 2,000. What is paid by mobile money is
     rounded up to a multiple of 50 XAF, and BusIn's own charges are multiples of 50 (owner, 2026-12-15). The payout counted is that
     of the school's number, or of the dearest operator until it has one (`private.payout_provider`).
   - The school: students pay the price only, however they pay; the transfer costs (a `transaction_fee` ledger row) come
     out of the school's share too.

   BusIn holds the money in its pawaPay wallet. The school's share is written to its ledger (`school_ledger`, one signed
   row per movement, never edited), available after a hold (7 days). The school asks for a withdrawal (point 12), paid to
   its confirmed payout number. A negative balance (a school paid only by receipts, or a refund after a payout) is
   what the school owes: it is taken from later payments, or invoiced monthly and paid from the portal with the cost of
   collecting it on top.
6. **Refunds.** System errors are refunded in full, fee included, at BusIn's cost. Otherwise the school decides on a
   student's request (full or partial, of the school's price; the fee is not returned, as it paid for the transfers)
   and bears what sending the refund costs (a `refund_fee` row in its ledger), or refunds on its own. One refund per
   payment (pawaPay refuses a second one for a deposit already refunded); a declined or failed one leaves the payment
   refundable again. Approving takes the amount from the school's balance at once; a refund that fails is put back,
   except BusIn's own, which goes to the platform. A refund of a request's whole price ends the subscription. The
   reconciler sends refunds and checks them; pawaPay's callbacks settle them like payments.
7. **Receipts.** Every completed payment and refund gets a number (`BI-2026-000123`, refunds `BR-`, invoices `BF-`).
   The payer's number is stored masked; pawaPay keeps the full one under the payment's id.
8. **Who sees what.** A student reads their own payments and refunds; a school administrator their school's payments,
   refunds, ledger, payouts and invoices. Writing is done by `security definer` functions only. The platform reads
   totals through `platform_*` functions; settings and infrastructure costs are private.
9. **Switched on per school** by the platform, with the date its charges start.
10. **The key** lives only in Edge Function secrets (`PAWAPAY_API_TOKEN`, `PAWAPAY_BASE_URL`).
11. **pawaPay's terms.** In pawaPay's merchant terms, BusIn is an intermediary merchant (Schedule 2) and each school a
    sub-merchant: BusIn needs a written agreement with each school, no less strict than pawaPay's general terms, that
    includes the sub-merchant terms (Appendix 1), which pawaPay can enforce against the school directly. Those terms
    forbid surcharging end users (Appendix 1, 3.5.1), and the mobile money fee could read as one. Until pawaPay confirms
    in writing that it may stand, the platform can withhold it (`student_fee_allowed`): schools that chose students then
    bear the transfer costs.

12. **Withdrawals on request** (owner, 2026-12-15; replaces the payout of the whole balance every Monday). An
    administrator asks for an amount between the minimum and the available balance, and is told the date it is paid by:
    14 days, a platform setting (`payout_days`), because BusIn may itself wait on pawaPay for the funds. A date already
    given does not move. One request at a time per school.
    - The amount leaves the balance when asked for, so it cannot be spent twice, and comes back if the request is
      cancelled by the school (until it is released), declined by BusIn with a reason, or fails.
    - BusIn releases each request from the console. The database refuses when the wallet (its last reading, moved by the
      books since, less what is on its way) cannot pay it, when a new payout number is still in its 7 days, or when
      refunds since then left the school owing. It goes to the number in use at the release.
    - A failed payout is sent again as a new one, as pawaPay knows a payout by its id, with the first date.
    - The console warns 3 days before a date and when it is past. Money asked for counts as held for schools.
    - With the 7-day hold, a student's payment can reach the school at most about three weeks after it is made.

13. **Free trial, accepting billing, late invoices** (owner, 2026-12-15). All the numbers below are platform settings.
    - A school the platform creates starts on a free trial: 7 days from its first approval or 10 approved students,
      whichever ends first. Those students stay free for that pass. Schools that existed before are not put on one; the
      platform can switch it on or off per school.
    - During it: receipts, codes, scans, trips, live tracking and notifications, with 1 bus and up to 3 staff. Mobile
      money, withdrawals and Insights come after.
    - When it is over, approvals stop until an administrator accepts billing (`admin_accept_billing`, audited), which
      accepts the school terms and starts the charges that day. The charge is worked out at approval, so requests
      collected during the trial are not free when approved later.
    - An invoice is issued on the 1st and due on the 15th. The portal shows a notice from 3 days before. 7 days after
      the due date, new approvals by receipt pause until it is paid. Approved students keep riding, and requests paid by
      mobile money are still approved, as that money passes through BusIn. This is what makes a school that only takes
      receipts pay.
    - Where a school sets its price, Billing shows what it receives from each student, for the period being chosen and
      with BusIn's charge even while a trial or a later start keeps it at nothing today.
    - The rules are triggers, so no client can get round them. Reminders are notices in the portal only, no email yet.
14. **A school asks for mobile money, BusIn decides** (owner, 2026-12-15). A school whose mobile money is off asks for it
    on Payments or Billing, and can cancel while it waits. BusIn approves or declines in the console; a declined school
    reads the reason and can ask again. Approving also starts BusIn's charges that day, unless BusIn unticks it or they
    already have a first day. A school on its free trial accepts billing first.

## Consequences
- The receipt flow is unchanged; mobile money is one more way to reach the same approved subscription.
- Accounting rows (payments, refunds, ledger) stay after an account is deleted, under the empty profile (ADR 0028).
- BusIn becomes a collector for schools: pawaPay must enable the intermediary schedule on the account and confirm the
  service fee, and the rules on holding funds for others (CEMAC) and the tax on the fee are to be checked before going
  live.
- The school terms grow a payments part that carries pawaPay's sub-merchant terms (slice 7).
