# Mobile money payments: setup

How to connect BusIn to pawaPay, first in the sandbox. Design: [ADR 0029](../decisions/0029-mobile-money-payments.md).
Nothing here is live until the owner approves it.

## Before you start (owner)

- A pawaPay account. For Cameroon, both operators are on the Enterprise plan and pawaPay notes extra launch
  requirements for each: ask pawaPay what they are.
- Ask pawaPay to enable the intermediary merchant schedule (BusIn collects for schools, which are sub-merchants), and to
  confirm in writing whether the student's service fee is allowed (its sub-merchant terms forbid surcharges). Until
  they confirm, set `costs_paid_by` to `school` before going live.
- Ask whether the operators' shares measured in the sandbox (below) apply to the live account on top of pawaPay's 1%,
  refunds included, and whether VAT applies to that 1%.

## The key

The API token lives only in Edge Function secrets. Never put it in an app, the portal, `config/*.json` or git.

Locally, in `supabase/functions/.env` (git-ignored; copy `supabase/functions/.env.example`):

```bash
PAWAPAY_API_TOKEN=<sandbox token from the pawaPay dashboard>
PAWAPAY_BASE_URL=https://api.sandbox.pawapay.io
PAWAPAY_CALLBACK_URL=<the callback address given to pawaPay>
PAWAPAY_SIGNED_CALLBACKS=on
PAYMENTS_RECONCILE_SECRET=<a long random value>
```

On a hosted project (owner approval needed), from a file created with `umask 077` and deleted afterwards:

```bash
npx supabase secrets set --env-file <file> --project-ref <ref>
```

## pawaPay's dashboard

- Callback URLs: the same address for deposits, payouts and refunds,
  `https://<project-ref>.supabase.co/functions/v1/pawapay-callback`. Put it in `PAWAPAY_CALLBACK_URL` too, exactly as
  typed in the dashboard (pawaPay signs it). BusIn does not use pawaPay's checkout page: leave that one empty, or give
  the same address if the form requires it (a callback that is not a deposit, payout or refund is ignored).
- Until the function is deployed there, callbacks get a 404: the reconciler finds each result by asking pawaPay.
- Turn on signed callbacks. With them off, set `PAWAPAY_SIGNED_CALLBACKS=off`: each callback is then checked with
  pawaPay instead of trusted.

## The reconciler

Every two minutes, `pg_cron` calls `payments-reconcile` when a payment has been open for more than two minutes. On a
hosted project it needs two Vault values (owner approval needed), as for push:

```sql
select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/payments-reconcile', 'payments_reconcile_url');
select vault.create_secret('<the PAYMENTS_RECONCILE_SECRET value>', 'payments_reconcile_secret');
```

## Switching a school on

Done by the platform (the console gets a switch in slice 6). Until then, in SQL:

```sql
insert into private.school_payment_terms (school_id, enabled) values ('<school id>', true)
on conflict (school_id) do update set enabled = true;
```

Rates and the fee are in `private.payment_settings` and `private.provider_rates`, and can be changed in the platform
console. They start from what pawaPay's sandbox took on 2026-12-15 (the wallet before and after each transaction):

| Operator | Payment | Payout | Refund |
|---|---|---|---|
| MTN | 1.75% | 1.30% | 1.30% |
| Orange | 1.77% | 1.00% | 1.00% |

Each includes pawaPay's 1%; the rest is the operator's share (`provider_rates`).

## Testing in the sandbox

pawaPay's sandbox answers by phone number. Check the exact list on pawaPay's sandbox test numbers page before
testing; for Cameroon:

| Number | Result |
|---|---|
| 237653456789 (MTN), 237693456789 (Orange) | Completed |
| Numbers ending in 019, 029, 039, 049, 069 | Failed, each with a different reason |
| Numbers ending in 129 | Stays processing (exercises the reconciler) |

Check after each: the payment's status, the request approved (or not), one ledger row, one notification. Send the same
callback twice and check nothing changes the second time.

### Run of 2026-12-15 (local backend, real sandbox)

| Case | Result |
|---|---|
| Payments with MTN and Orange | Completed, request approved, receipt, ledger row, one notification |
| Numbers ending in 039 and 049 | Failed (`PAYMENT_NOT_APPROVED`, `INSUFFICIENT_BALANCE`); paying again worked |
| Number ending in 129 | Stayed open; a second payment for it was refused |
| Whole refund | Completed, subscription revoked, its cost charged to the school |
| Payout to a number ending in 089 | Failed (`RECIPIENT_NOT_FOUND`), the money back in the balance |
| The same payout sent again to a good number | Refused during the number's 7 days, then completed |
| Reconciler | Called by the schedule every two minutes; refused with a wrong secret |
| Unsigned callback | Refused (401), nothing changed |

The 7-day waits were moved forward by hand. Not tested: pawaPay's own signed callbacks, which need the callback function
on a public address (signed callbacks are on in the sandbox dashboard).

## Operators' logos and codes

- Logos: `apps/admin_web/public/operators/` and `packages/busin_ui/assets/operators/` (the same files). MTN MoMo is the
  app badge from momo.mtn.com, made smaller. Orange Money is the symbol of the logo on Wikimedia Commons (taken there from
  orange.ci), on a white tile, without the words. Both are trademarks: used only beside a way of paying. Before going live,
  ask pawaPay or the operators to confirm that use.
- When no PIN prompt comes, the payer dials `*126#` (MTN) or `#150*50#` (Orange) and enters the PIN. This is what pawaPay's
  `active-conf` gives for Cameroon (`pinPromptInstructions`, read in the sandbox on 2026-12-15).
- In the sandbox no prompt ever reaches a phone: the test number decides the result.
