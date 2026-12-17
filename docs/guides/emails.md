# Emails

How BusIn's emails are built. Nothing is sent yet: there is no email provider (choosing one needs the owner's approval
and a decision record). The list of emails to build is in `docs/emails.md` on the payments branch.

## Where they live

`supabase/functions/_shared/email/`, next to the push texts, so the Edge Function that sends them can use them as they are.

| File | What |
|---|---|
| `layout.ts` | The one layout and its blocks: eyebrow, heading, paragraph, details card, steps, button, link fallback, note |
| `invite.ts` | The invitation to join a school as staff or administrator (emails 1 and 31) |
| `email.test.ts` | Escaping, links, dates, both languages, and a check that only safe HTML is used |

An email is a function that takes its data and the person's language and returns the subject, the preview line, the
HTML and the plain text. Every value goes through `esc`; links must be https.

## The look

The portal's tokens, written out (email has no CSS variables): a teal band with the white logo and an orange route, a
white card with the message, one orange button, and a short footer. Dark mode follows the portal's dark tokens.

## What the HTML may use

Built for Gmail (web, Android, iPhone), Apple Mail, Outlook (Windows, web, phones) and Yahoo:

- tables for layout, one column at most 600 px wide, wrapped in an Outlook-only 600 px table;
- every style inline; the `<style>` block only adds dark mode and phone spacing, so the email still reads without it;
- no SVG, WebP, flex, grid, CSS variables, positioning, background images, scripts or forms (the test refuses them);
- images are PNG at twice their size, with `width`, `height` and `alt`, loaded from `assetBase`;
- no web font is downloaded: Plus Jakarta Sans is named first, then the system's sans serif.

Known limits: Gmail does not apply our dark colours (its apps darken the email themselves, and the band and button were
chosen to survive that); Outlook on Windows shows square corners and makes only the button's label clickable.

## Images

`apps/admin_web/public/email/` holds them; the portal serves them, so `assetBase` is the portal's address followed by
`/email`. They are drawn by `node tools/email-assets.mjs`.

## Preview

```bash
npm run email:preview          # every email, en and fr, phone and computer, light and dark
node tools/email-preview.mjs --out some/folder   # HTML and text only
```

Open the HTML files in a browser. Before the first real send, also test in the real clients (for example by sending to
test inboxes on Gmail, Outlook and an iPhone).
