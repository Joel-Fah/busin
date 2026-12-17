# Emails

How BusIn's emails are built. Nothing is sent yet: there is no email provider (choosing one needs the owner's approval
and a decision record). The list of emails to build, numbered, is in `docs/emails.md` on the payments branch.

## Where they live

`supabase/functions/_shared/email/`, next to the push texts, so the Edge Function that sends them can use them as they are.

| File | What |
|---|---|
| `theme.ts` | Colours (the portal's tokens), font, `esc`, `safeUrl`, dates, the `Rendered` type |
| `patterns.ts` | The hero's abstract patterns |
| `layout.ts` | The one layout and its blocks: chapter, text, bullets, ticket (normal or voided), numbered way, action |
| `invite.ts` | The invitation to join a school as staff or administrator (emails 1 and 31) |
| `account.ts` | Your account will be deleted (33) and Your account was deleted (34) |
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
   your ticket, the way there), each with a short label.
3. **Arrival**: the last stop, filled orange, with the one button and the link written out.
4. A quiet note above a line (why they got it, what to do if not expected), then the footer.

Details that matter go on a **ticket**: toothed top and bottom edges, notches at the tear line, From and To with a
small route, two fields per row, and a pretend barcode (decoration only, it encodes nothing).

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
