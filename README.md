<p align="center">
  <a href="https://busin-navy.vercel.app/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/images/readme-hero-dark.webp">
      <img src="docs/images/readme-hero-light.webp" alt="The BusIn landing page: Your bus. On time. On your side." width="100%">
    </picture>
  </a>
</p>

# BusIn

Campus bus management for schools: subscriptions, boarding scans, live bus tracking and decision-support analytics.

Many campus buses still run on paper lists, cash receipts and guesswork about when the bus will come. BusIn replaces that with three apps on one backend:

- **Students** subscribe for a semester, show a rotating QR code when boarding, follow their bus on a map and get told when it is near.
- **Staff** scan those codes at the door, even offline, and see who is on board. **Drivers** start a trip and share the bus position from the same app.
- **School admins** review subscriptions and manage stops, semesters, buses and trips from a web portal. Over time the boarding data shows where pickup points and routes should be.

Each school runs on its own data (multi-tenant), every rule is enforced on the server, and everything is available in English and French. See it live at [busin-navy.vercel.app](https://busin-navy.vercel.app/).

## How it is built

BusIn is being rebuilt from a single Flutter and Firebase app into separate apps on a shared Supabase backend. The original app is kept in [apps/legacy](apps/legacy/) for reference.

| Part | Path | Audience |
|---|---|---|
| Student app (Flutter) | [apps/student](apps/student/) | Students |
| Ops app (Flutter) | [apps/ops](apps/ops/) | Staff and drivers |
| Admin portal (Next.js) | [apps/admin_web](apps/admin_web/) | School admins |
| Shared Dart packages | [packages/](packages/) | The Flutter apps |
| Backend | [supabase/](supabase/) | All apps |

## Start here

- [ARCHITECTURE.md](ARCHITECTURE.md): how the pieces fit together
- [STATUS.md](STATUS.md): current phase, blockers, last handoff
- [CLAUDE.md](CLAUDE.md): working rules for contributors and Claude Code
- [docs/phases/](docs/phases/): what each phase delivers
- [docs/guides/local-setup.md](docs/guides/local-setup.md): tools and how to run each tier
- [build_log.md](build_log.md): history of PRs

## License

MIT, see [LICENSE](LICENSE).
