# Guide for Claude

Kids Code: one Next.js app that lets developers aged 12-18 build real software for free.
Main test for every decision: **would a 14-year-old in Uzbekistan with only a phone understand it and
succeed?**

## Start of every session

1. Read `PROGRESS.md` (state, next exact step, decisions). Read only the section of `docs/SPEC.md` you need.
2. New machine: `npm install && npm run setup`.
3. Work in small steps. End each one with tests, `PROGRESS.md` updated, a commit and a push.

Tasks usually come from a phone and are short. Do not ask questions that this repository answers:
choose the simple solution and write it into "Decisions".

## Language

- Code, comments, commits, docs: English.
- Everything the owner reads in chat: Uzbek (Latin), simple, friendly, short, with "sen".
- Interface: Uzbek (Latin), "sen" for teenagers, "siz" for parents. All texts in `src/locales/uz`.

## Commands

`npm run dev`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run e2e`, `npm run build`.
Before a push all of them must pass. One unit test file: `npx vitest run tests/unit/auth.test.ts`.
One browser test: `npx playwright test tests/e2e/account.spec.ts --trace off`. `E2E_SKIP_BUILD=1` reuses the last build.
In a Claude cloud session the browser is already installed: never run `playwright install`.

## Map

| Folder | What is inside |
| --- | --- |
| `src/app/(public)`, `(open)`, `(member)`, `(admin)` | Pages. Groups only choose the frame around the page. `(open)` = guests and members |
| `src/app/api` | Thin route handlers: check input, call a service |
| `src/app/hosted` | Files of user sites. Reachable only through the sites host, see `src/proxy.ts` |
| `src/features/<name>` | Rules and components of one feature: `service.ts`, `schema.ts`, `*.tsx` |
| `src/components/ui`, `src/components/app` | Design system, page frames |
| `src/lib` | Shared server helpers: session, limits, mail, errors, time, money |
| `src/config` | Product name, environment settings |
| `src/locales/uz` | Every visible word |
| `examples` | Code that users copy. It must run as it is, tests start it |
| `prisma` | Schema and migrations for SQLite, `prisma/postgres` is generated. `catalog.ts` = first catalog entries |
| `tests/unit`, `tests/e2e` | Vitest, Playwright |

## How to

- **Text**: add it to a file in `src/locales/uz` with a plain `'` and `"`. `getMessages()` turns them into ʻ ʼ “ ”.
  Server components read texts; client components get them as props. Lint refuses literal text in JSX.
- **API route**: `endpoint({ access, body }, handler)` from `src/lib/api.ts`. It does the same-origin check,
  session, role, validation and error texts. Zod messages are error codes from `errors.ts`.
  Expected problems: `throw new AppError('CODE')` or `fieldError('field', 'CODE')`.
- **Somebody else's data** always looks missing (404). Use `ownedProject(userId, id)`.
- **Table**: edit `prisma/schema.prisma`, run `npm run db:new -- <name>`, then `npm run db:migrate`. Strings
  instead of enums, JSON as text, no database-specific types. Personal rows need `onDelete: Cascade` and a
  place in `exportAccount`.
- **Form**: `ApiForm` with fields from `src/components/ui/form.tsx`. Buttons stay disabled until the page is ready.
- **Page**: phone first at 360 px, one obvious next step, and loading, empty and error states. Add it to `tests/e2e/a11y.spec.ts`.
- **Limit an admin can change**: `src/lib/limits.ts` plus its text in `admin.ts`.
- **Next.js 16** differs from older versions: read `node_modules/next/dist/docs` before using an unfamiliar API.
- Scripts that import server code run with `node --conditions=react-server --import tsx`.

## Never

- Real payments, paid services, trackers, ads, outside fonts or scripts.
- Asking for a phone, address, school or real name. Showing emails or birth years to others.
- Private messages between users, or anything that ranks children.
- Ways around an age or card rule. Show the rule and an alternative that fits.
- Secrets in code, logs or the mentor's prompt. Real card fields.
- Logos or brand design of Payme, Click or others. The lab is always labelled "Sinov muhiti, rasmiy emas".
- Invented facts about payment systems or free tiers. What was not read on an official page is "unverified".
- Running user code on our server. That plan is in `docs/server-plan.md`.
- Calls to addresses given by users outside `src/features/lab/http.ts` (it blocks private networks).
