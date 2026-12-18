# Emails

How BusIn's emails are built. Nothing is sent yet: there is no email provider (choosing one needs the owner's approval
and a decision record). The list of emails to build, numbered, is in `docs/emails.md` on the payments branch.

## Where they live

`supabase/functions/_shared/email/`, next to the push texts, so the Edge Function that sends them can use them as they are.

| File | What |
|---|---|
| `theme.ts` | Colours (the portal's tokens), font, `esc`, `safeUrl`, dates, the `Rendered` type |
| `patterns.ts` | The hero's abstract patterns |
| `layout.ts` | The one layout and its blocks: chapter, text, bullets, quote, numbered way, action, the ticket and the widgets (calendar, steps, shift, meter, person, details, chip) |
| `invite.ts` | The invitation to join a school as staff or administrator (emails 1 and 31) |
| `account.ts` | Your account will be deleted (33) and Your account was deleted (34) |
| `subscription.ts` | Student welcome (21), subscription approved (23), rejected (24), stopped or restored (25), ends soon (28) |
| `installments.ts` | Installment due (26), installment accepted or refused (27) |
| `access.ts` | Staff access accepted or declined (32), account suspended or restored (35) |
| `admin.ts` | Administrator welcome (2), requests waiting (17), your month (18), administrator added or removed (20) |
| `notices.ts` | School terms changed (19), terms or privacy policy changed (36) |
| `leads.ts` | We received your request (37), a school is interested (38, to BusIn's team) |
| `*.samples.ts` | Each group's sample data, read by the preview and the shared checks |
| `*.test.ts` | Each group's tests; `email.test.ts` checks every sample against the email-client rules |

The account deleted email goes to an address that the erasure removes: the deletion job reads the address first and
sends the email right after the erasure, and keeps it nowhere.

An email is a function that takes its data and the person's language and returns the subject, the preview line, the
HTML and the plain text. Every value goes through `esc`; links must be https.

## The design: a journey

Each email reads from top to bottom like a trip, professional in tone:

1. **Hero**, teal: the logo, a tag (Invitation, Receipt...), an abstract pattern, the headline and one line under it.
2. **Chapters** on a dotted orange route down the left: a ring for each part (for the invitation: where it starts,
   your invitation, the way there), each with a short label.
3. **Arrival**: the last stop, filled orange, with the one button and the link written out.
4. A quiet note above a line (why they got it, what to do if not expected), then the footer.

Each email shows what it is about in one widget, the one that fits it:

| Widget | What it shows | Used for |
|---|---|---|
| Ticket (`pass`) | A pass or a seat: toothed edges, notches at the tear line, From and To with a small route, fields, a pretend barcode (it encodes nothing). Voided: grey badge, faded barcode | Only what is a pass: invitations (1, 31), the subscription approved (23), stopped or restored (25) |
| `calendar` | A day that matters: a tear-off leaf (month on an orange band, the day, the weekday) beside what happens then | Deadlines and last days: deletion date (33), installment due (26), a refused proof (27), the subscription ending (28), new terms taking effect (19, 36) |
| `steps` | Where something stands: filled stops behind, a ring for now, grey rings ahead, a dark stop where it ended | Requests and their outcome: student welcome (21), rejected (24), account deleted (34), website request (37) |
| `shift` | Before and after: the old state, the small route, the new state (orange when given, grey dashed when taken or refused) | Role and status changes: staff access (32), account suspended or restored (35) |
| `meter` | How far along, in parts: a count and a bar of segments | Setup (2), installments paid (27) |
| `person` | Someone: a disc with their initials, name, email and a chip | Administrator added or removed (20), the school lead (38) |
| `details` | Plain facts, two per row, in a soft card | What a visitor sent (37), the school lead (38) |
| `quote` | Someone's own words in a soft card, opened by an orange quote mark | Reasons and messages |

**No one-sided borders.** No box gets a border on one side only (no side bar on a card, no rule on top of a block). A
line is drawn as its own empty cell: the dotted route, the ticket's tear line, a thin rule. The shared test refuses a
one-sided border anywhere else.

Nothing is a picture except the logo: every shape is a table cell. Outlook on Windows draws them with square corners
and leaves out the hero's dots (a plain teal hero), which still reads well.

## Patterns

One grid of dots, 6 rows by 22, with a few dots picked out in orange. The gallery is `patterns.html` in the preview.

| Pattern | What it shows | Emails (numbers from docs/emails.md) |
|---|---|---|
| `route` | A route turning a corner to a stop | Invitations, welcome, access: 1, 2, 21, 31, 32, 37 |
| `arrival` | A route ending inside a ring | Done: 3, 6, 11, 12, 15, 22, 23, 25 (restored), 27, 29 |
| `pulse` | Rings spreading from one point | Coming up: 4, 8, 14, 19, 26, 28, 36, 39 |
| `break` | A route cut by a gap, fading after it | Stopped: 5, 9, 10, 16, 24, 25 (stopped), 30, 40, 41, 43 |
| `frame` | A closed square with a keyhole | Account and security: 13, 20, 33, 34, 35 |
| `rise` | Columns climbing to a stop | Summaries and requests: 17, 18, 38, 42 |

## What the HTML may use

Built for Gmail (web, Android, iPhone), Apple Mail, Outlook (Windows, web, phones) and Yahoo:

- tables for layout, one column at most 600 px wide, wrapped in an Outlook-only 600 px table;
- every style inline; the `<style>` block only adds dark mode and phone spacing, so the email still reads without it;
- no SVG, WebP, flex, grid, CSS variables, positioning, background images, scripts or forms (the test refuses them);
- one image, the logo, a PNG at twice its size with `width`, `height` and `alt`, loaded from `assetBase`;
- no web font is downloaded: Plus Jakarta Sans is named first, then the system's sans serif;
- under 80 KB of HTML (Gmail cuts emails off past 102 KB).

Known limits: Gmail does not apply our dark colours (its apps darken the email themselves); Outlook on Windows shows
square corners and makes only the button's label clickable.

## The logo

`apps/admin_web/public/email/logo-white.png`, drawn by `node tools/email-assets.mjs` from the brand SVG. The portal
serves it, so `assetBase` is the portal's address followed by `/email`.

## Preview

```bash
npm run email:preview          # every email, en and fr, phone and computer, light and dark, and the pattern gallery
node tools/email-preview.mjs --shots --only invite,deletion   # only the samples whose names start so
node tools/email-preview.mjs --out some/folder   # HTML and text only
```

Open the HTML files in a browser. Before the first real send, also test in the real clients (for example by sending to
test inboxes on Gmail, Outlook and an iPhone).

## Sending a test

Resend sends BusIn's email ([ADR 0030](../decisions/0030-email-provider.md)). To check emails in real inboxes:

1. Create a Resend account and an API key (sending access is enough), and put it in `supabase/functions/.env` as
   `RESEND_API_KEY=...` (the file is git-ignored; never commit or paste the key).
2. Send the samples you want, at most 20 at a time:

```bash
npm run email:send -- --to you@example.com --only invite-staff-en,deletion-requested-student-fr
npm run email:send -- --to you@example.com --only subscription --dry-run   # list what would go, send nothing
```

Until a domain is verified in Resend, the sender is `onboarding@resend.dev` and Resend delivers only to the address of
the Resend account. Once a domain is verified, pass `--from "BusIn <no-reply@domain>"` (or set `EMAIL_FROM`) to send
to other inboxes. The logo goes as an inline attachment. Each email counts against the plan's quota (100 a day free).

Check each email on Gmail (web and phone), Outlook (web, and Windows if you can) and Apple Mail on an iPhone, in light
and dark mode: the hero, the widget, the button, and the phone layout.

## Not on this branch

The money emails that depend on mobile money, refunds, withdrawals, the free trial or BusIn's invoices to schools
(3, 4, 5, 6 to 16, 22, 29, 30, 39 to 43) belong to the payments branch, which never goes to `main`. The billing ones
(6 to 11 and 41) are written and wait on the local branch `phase-6/emails-payments`.

## Before an email can be sent

Nothing sends email to real people yet. The provider is Resend (ADR 0030, with the rules that keep the number of
emails low); the sender also needs:

- **The person's language.** It is stored only with push devices (`device_tokens.locale`); profiles have none.
- **Triggers that do not exist:** first sign-in (2, 21), subscription ends soon (28, a daily job), staff access decided
  (32) and account status changed (35) (both only write the audit log today), administrator added or removed (20),
  the daily and monthly summaries (17, 18), a new terms version and its date (19, 36: versions live only in code), the
  website form (37 only when `submit_interest` stored the request, and 38).
- **Triggers that exist** as push outbox kinds and can carry the email: subscription approved, rejected, revoked,
  restored (23, 24, 25) and installments (26, 27; the sender finds the part from the subscription).
- **Deletion (33, 34):** read the address before the erasure, send 34 right after it; skip 35 for accounts the deletion
  job suspends while erasing.
- **Summaries (17, 18)** can be turned off: the sender adds a List-Unsubscribe header.
