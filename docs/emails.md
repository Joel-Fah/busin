# Emails to design

What BusIn will send once there is an email provider. Nothing is sent by email today: people get push notifications and
notices in the portal. The design and the texts (English and French) come later. Choosing a provider needs the owner's
approval and a decision record, as [ADR 0010](decisions/0010-push-notifications.md) leaves email out.

"Today" says how the person learns it now. Priority 1 is what BusIn misses most without email.

## School administrators

| # | Email | Sent when | Today | Priority |
|---|---|---|---|---|
| 1 | You are invited to manage your school | The platform creates a school or invites an administrator | Told by hand | 1 |
| 2 | Welcome, here is how to set up | First sign-in: price, stops, bus, semester, staff | Portal | 2 |
| 3 | Your free trial has started | First student approved, with the two limits | Portal | 2 |
| 4 | Your free trial ends soon | 2 days or 2 students left | Portal notice | 1 |
| 5 | Your free trial is over | Either limit reached: accept billing to go on | Portal notice | 1 |
| 6 | Billing accepted | An administrator accepts: the charge, its first day, the terms accepted | Portal | 2 |
| 7 | Your invoice | The 1st of the month, with the amount and the due date | Portal | 1 |
| 8 | Your invoice is due soon | 3 days before the due date, and on the day | Portal notice | 1 |
| 9 | Your invoice is late | The day after the due date, with the date approvals pause | Portal notice | 1 |
| 10 | Approvals are paused | 7 days after the due date | Portal notice | 1 |
| 11 | Invoice paid, thank you | The payment arrives, with the receipt; says approvals are back if they were paused | Portal | 1 |
| 12 | Mobile money is on | BusIn approves the school's request, or switches it on | Portal | 1 |
| 13 | A payout number was proposed or confirmed | So that another administrator checks it (fraud protection) | Portal | 1 |
| 14 | Withdrawal requested | With the amount and the date it is paid by | Portal | 2 |
| 15 | Withdrawal paid | With the reference | Portal | 1 |
| 16 | Withdrawal declined or failed | With the reason and what to do | Portal | 1 |
| 17 | Requests are waiting for you | A daily summary: subscriptions, refunds and access requests; only when there are some | Portal counters | 2 |
| 18 | Your month with BusIn | Monthly summary: students, boardings, money received | Nothing | 3 |
| 19 | The school terms changed | A new version to accept | Portal notice | 2 |
| 20 | An administrator was added or removed | Security notice to the other administrators | Nothing | 2 |
| 43 | Your mobile money request was declined | With BusIn's reason, and how to ask again | Portal | 1 |

## Students

| # | Email | Sent when | Today | Priority |
|---|---|---|---|---|
| 21 | Welcome to BusIn | First sign-in | App | 3 |
| 22 | Payment receipt | A mobile money payment succeeds, with the receipt number | Push, app | 1 |
| 23 | Your subscription is approved | Approved, with its dates | Push | 2 |
| 24 | Your subscription was rejected | With the reason and how to send it again | Push | 2 |
| 25 | Your subscription was stopped or restored | By the school | Push | 2 |
| 26 | An installment is due | Before the date, with the amount | Push | 2 |
| 27 | An installment was accepted or refused | The school reviews a receipt | Push | 3 |
| 28 | Your subscription ends soon | Before the semester or the month ends | Nothing | 2 |
| 29 | Refund sent | With the receipt number | Push | 1 |
| 30 | Refund declined | With the school's reason | Push | 2 |

A failed payment stays a push: the student is in the app at that moment.

## Staff

| # | Email | Sent when | Today | Priority |
|---|---|---|---|---|
| 31 | You are invited to join the staff | An administrator adds them by email, with the link to the ops app | Told by hand | 1 |
| 32 | Your access request was accepted or declined | The school decides | App | 2 |

Trips (crew assigned, trip still running) stay push only: an email would arrive too late.

## Everyone

| # | Email | Sent when | Today | Priority |
|---|---|---|---|---|
| 33 | Your account will be deleted | They ask: what is deleted, what is kept and when | App | 1 |
| 34 | Your account was deleted | Once it is done | Nothing | 1 |
| 35 | Your account was suspended or reactivated | By the school or BusIn | App | 2 |
| 36 | Our terms or privacy policy changed | A version that matters to them | Nothing | 2 |

## Schools that are not on BusIn yet

| # | Email | Sent when | Today | Priority |
|---|---|---|---|---|
| 37 | We received your request | A school fills in the form on the website | Page message | 1 |

## BusIn's own team

| # | Email | Sent when | Today | Priority |
|---|---|---|---|---|
| 38 | A school is interested | The website form is filled in | Console | 1 |
| 39 | A withdrawal is due in 3 days, or late | The date promised to the school comes near | Console | 1 |
| 40 | A payment, refund or payout needs a look | Something could not be settled by itself | Console | 1 |
| 41 | A school's invoice is late, or its approvals are paused | The due date, then 7 days after | Console | 2 |
| 42 | A school asks for mobile money | Its administrator sends the request | Console | 1 |

## Notes for the design

- One layout for all: logo, one clear message, one button, a short footer. Light and dark, readable on a phone.
- English and French, in the person's language.
- Receipts, invoices, payouts and account emails always go out. Summaries and welcome emails (2, 17, 18, 21) can be
  turned off.
- Never a full phone number, a boarding code or another student's details in an email.
- No password or code emails: sign-in is with Google.
