# Kids Code

A free and safe workshop where developers aged 12-18 build real software on the same day they sign up:
a payment lab without a company or a bank card, free website hosting, an honest catalog of free
services, an AI mentor that speaks simple Uzbek, and a path from the first page to team work.

The interface is in Uzbek (Latin). Code and documentation are in English.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer and Git. Nothing else: the database is a file.

```bash
git clone https://github.com/azizbek1343404e-prog/kids-code.git
cd kids-code
npm install
npm run setup
npm run dev
```

Open <http://localhost:3000>. `npm run setup` creates `.env` with a private random secret, creates the
database and fills it with starting data. It can be repeated safely: it never overwrites `.env` or data.

**Emails** (password reset, parent consent) are not sent anywhere in development. They are printed in
the terminal where `npm run dev` runs and saved in `data/outbox.jsonl`.

**Your first test payment**, in about two minutes:

1. Sign up, then open a project.
2. In the project open "To'lov laboratoriyasi" and take the test keys.
3. Choose "Namuna server" and make a payment with the "Muvaffaqiyatli" card.

**Your own code in the lab**: open "Kod", copy an example into a file and start it (`python dokon.py` or
`node dokon.mjs`). In development the lab may call `localhost`, so write `http://localhost:8000` as the
address of your server. The addresses it may call are listed in `LAB_DEV_HOSTS` in `.env`.

**Admin panel**: sign up first, then run `npm run make-admin -- your@email` and open `/admin`.

**Hosted sites** open on `http://<name>.sites.localhost:3000`. Chrome, Edge and Firefox understand
such addresses without any setup. Safari does not: add the name to `/etc/hosts` or use another browser.

## Commands

| Command | What it does |
| --- | --- |
| `npm run setup` | Prepares `.env`, the database and starting data |
| `npm run dev` | Development server on port 3000 |
| `npm run lint` | Code rules, zero warnings allowed |
| `npm run typecheck` | Strict TypeScript |
| `npm test` | Unit tests (Vitest) |
| `npm run e2e` | Browser tests on a phone-size screen (Playwright). Builds the app first |
| `npm run build`, `npm start` | Production build and server |
| `npm run check` | Lint, typecheck, unit tests and build in one go |
| `npm run db:new -- <name>` | New migration for SQLite and PostgreSQL after editing `prisma/schema.prisma` |
| `npm run db:seed` | Adds catalog entries that are missing. `-- --overwrite` puts the texts of `prisma/catalog.ts` back |
| `npm run make-admin -- <email>` | Gives an account the admin role |

The first `npm run e2e` on a new computer needs a browser: `npx playwright install chromium`.

## PostgreSQL

Set `DATABASE_URL=postgresql://user:password@host:5432/name` in `.env` and run `npm run setup` again.
The same code works with both databases.

## Where to read more

- [HANDOVER.md](HANDOVER.md): structure, settings, what works, what is left, known risks
- [PROGRESS.md](PROGRESS.md): state of the work, decisions, facts that are not verified yet
- [docs/SPEC.md](docs/SPEC.md): every screen, field, error, endpoint and table
- [docs/server-plan.md](docs/server-plan.md): plan for running user bots, not built yet
- [CLAUDE.md](CLAUDE.md): rules for AI helpers that work in this repository

## Important

The payment lab only imitates the behaviour of payment systems for learning. It is not made or approved
by Payme or Click, and it never moves real money.
