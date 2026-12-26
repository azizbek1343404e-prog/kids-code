# Progress

Keep this file true. Update it in the same commit as the work.

## Status

| Stage | State |
| --- | --- |
| 1 Foundation | done |
| 2 Payment Lab | next |
| 3 Catalog of free services | not started |
| 4 Free hosting | not started |
| 5 AI mentor | not started |
| 6 Growth path, portfolio, admin | not started |
| Handover | not started |

## Next exact step

Stage 2: `src/features/lab`. Start with the safe outgoing HTTP client and its tests, then the engine for
Payme style and Click style, then the screens. Build from section 7 of `docs/SPEC.md`.

## Done

- **Stage 1**: design system, landing page, sign-up, login, logout, password reset, parent consent by email,
  dashboard, projects (create, rename, notes, delete), settings (password, export, delete account), privacy
  page, database for all stages (SQLite and PostgreSQL migrations), unit and browser tests.

## Decisions

| Decision | Why |
| --- | --- |
| Pushed straight to `main`, no pull request | The owner asked for it: the repository is new |
| Prisma 7, TypeScript 6.0, ESLint 9, Playwright 1.63 | Newest versions that work together. Prisma 8 has no stable client yet, the Next.js lint rules need TypeScript below 6.1 and ESLint 9. Playwright 1.63 matches the browser that is preinstalled in Claude cloud sessions |
| Cross-site protection = `Origin` / `Sec-Fetch-Site` check + header `x-kc: 1` + SameSite cookies | No token to lose or refresh, works with every form through one helper |
| Sign-up says when an email is taken | A clear message matters more here, and sign-ups are rate limited. Login and password reset never reveal whether an account exists |
| Age = lowest possible age (`year - birthYear - 1`) | Only the birth year is known. Nobody under the consent age slips through before a birthday |
| Adults may sign up | Parents and teachers will want to look. Nothing in the product connects people with each other |
| Under the consent age: publishing and the outside AI provider stay closed | Everything else needs no permission, so a child can start the same day |
| Emails go to the console and `data/outbox.jsonl`; production refuses to send | No provider is connected yet. Failing loudly is better than losing a consent email |
| User sites live on a separate host, chosen in `src/proxy.ts` | They cannot read platform cookies |
| Uploaded files are stored by content hash, names only in the database | A file name from a ZIP can never become a path on our disk |
| Locale files use plain `'` and `"` | They are on every keyboard. `uzbekLetters()` turns them into ʻ ʼ “ ” |
| One project has notes, one lab and one site | Simple to understand on a phone |

## Must be confirmed by a lawyer before launch

- `CONSENT_AGE` (16) and `MIN_AGE` (12), and whether an email from a parent is enough as consent in Uzbekistan.
- The privacy page text and the rules for storing personal data of citizens (location of servers).
- The product name: "KIDSCODE" may be somebody's trademark. It is one value in `src/config/product.ts`.

## Not verified

Payment facts are listed here when stage 2 is done, catalog facts when stage 3 is done.
