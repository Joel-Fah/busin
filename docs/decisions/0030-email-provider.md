# 0030: Email provider and how few emails we send

Status: accepted, 2026-12-18 (the owner chose Resend after comparing it with EmailJS).

## Context
BusIn's emails are written ([docs/guides/emails.md](../guides/emails.md)) but nothing sends them. There are many of
them (invitations, subscriptions, installments, account, notices, summaries, and the money emails on the payments
branch), and every email sent costs the same, alone or in a batch. We need a provider that a server can call, that
authenticates a domain we own, and that tells us about bounces, with a cost that grows slowly with schools.

EmailJS was considered. It sends from a web page through your own Gmail or SMTP account, with templates kept in its
dashboard: 200 a month free, then $9 for 2,000 up to $40 for 25,000, and requests over the quota are dropped. It has no
bounce webhooks or idempotency, and we already render our own HTML.

## Decision
1. **Resend** sends BusIn's email, called from Edge Functions (server side only). The key is a function secret, never in
   a client. Its free plan (3,000 a month, at most 100 a day) covers tests and the pilot; Pro (about $20 a month for
   50,000, no daily cap) once a second school joins or the start of a semester passes 100 a day.
2. **The sender's domain** is one BusIn owns, with SPF, DKIM and DMARC records. Until it exists, test sends use
   Resend's test sender, which delivers only to the account's own address (`npm run email:send`).
3. **Push first.** Email only what changes access, money or legal standing, or must reach someone without the app:
   - always: invitations, account deletion, account status, staff access, administrator changes, terms, the website
     form, a subscription approved, rejected, stopped or restored;
   - once: an installment due (3 days before), a subscription ending, an installment proof refused (accepted is push
     only);
   - summaries for administrators: requests waiting at most once a day and only when something waits (not when they
     opened the portal that day), the monthly summary once; both can be turned off (List-Unsubscribe).
4. **One email per event.** Every email comes from an outbox row with a unique key, and is sent with that key as
   Resend's Idempotency-Key, so a retry never sends twice.
5. **A daily budget and a kill switch** (platform settings). Essential emails go first; the others wait for the next day
   once the budget is reached. At most 3 non-essential emails per person per day.
6. **Bounces and complaints** stop further emails to that address (a Resend webhook, signature checked).
7. **No marketing email** from this system.

## Consequences
- A new vendor: an account, a domain and its DNS records, and later a paid plan are owner actions.
- The outbox, the sender function, the webhook and the budget are built next (stage 2 in the guide); until then, no
  real person receives an email.
- Text-only fallbacks stay: every email has a plain text version.
- If Resend stops fitting, only the transport in the sender changes; the templates and the outbox stay.
