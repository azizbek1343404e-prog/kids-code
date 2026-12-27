# Progress

Keep this file true. Update it in the same commit as the work.

## Status

| Stage | State |
| --- | --- |
| 1 Foundation | done |
| 2 Payment Lab | done |
| 3 Catalog of free services | done |
| 4 Free hosting | done |
| 5 AI mentor | done |
| 6 Growth path, portfolio, admin | next |
| Handover | not started |

## Next exact step

Stage 6. Read sections 11, 12 and 13 of `docs/SPEC.md`. The tables `Progress`, `Badge`, `Portfolio`, `Report`,
`AuditLog` and `Setting` exist already. Build in this order: lessons and checklists as locale texts, `/path` with
automatic ticks, badges, `/portfolio` and `/u/[nickname]`, then the admin sections users, reports, limits and
audit log with `tests/unit/admin.test.ts`.

## Done

- **Stage 1**: design system, landing page, sign-up, login, logout, password reset, parent consent by email,
  dashboard, projects (create, rename, notes, delete), settings (password, export, delete account), privacy
  page, database for all stages (SQLite and PostgreSQL migrations), unit and browser tests.

- **Stage 2**: Payment Lab. Safe outgoing HTTP client, Payme style and Click style protocol, built-in sample
  shop, test checkout with five cards, 25 + 15 check scenarios with explanations, log with replay, four
  runnable examples (site and Telegram bot in Python and Node.js), all covered by tests that start the examples.

- **Stage 3**: catalog with 48 services (33 verified, 15 unverified), search, filters, saved entries, "does it suit
  you?", alternatives, reports of outdated information, admin list and form. Seed file and `npm run db:seed`.

- **Stage 4**: hosting of static sites. Safe ZIP reader, code editor for the phone, pictures from the gallery, preview,
  publish, address, versions and going back, download, separate host, page check, reports, take down and
  restore, `/server` ("Tez orada") and `docs/server-plan.md`.

- **Stage 5**: AI mentor. Local safety checks, hiding of personal data, a sample mentor with ready lessons that works
  without a key, the Claude API behind the same interface, limits per day and per month, chat page, links from
  the lab and the project, reports about answers.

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
| A new lab uses the built-in sample server | The next tap is already the first payment, also on a phone without a computer |
| A payment whose last call failed stays open and can be retried | The same happens in reality. The learner fixes the server and presses the button again |
| "Time is over" card skips the 12 hours | We cannot move the clock of somebody's server, so the lab shows the wait and sends the real cancellation |
| Click style failures are always sent as `error=-1` | Which negative codes the real system uses is not verified. The shop must only look at the sign |
| The check sends the amount as `1000.00` and as `1000` | The exact format is not verified, and a signature must be built from the text as it came |
| After a cancelled payment the order can be paid again; after a refund it is closed | The simplest rule that never sells twice |
| Orders `KC-TEST-…` at 1 000 so'm exist in the examples by themselves | The check needs no preparation. The code says to delete these lines in a real shop |
| Names are resolved by our own DNS question and the connection goes to the checked address | A second DNS answer cannot lead into a private network |
| Check: at most 60 seconds, stops after two connection problems in a row | One clear cause instead of thirty red lines |
| Logged bodies are cut to 8 000 characters, keys are masked | The log is for reading, not for storage |
| Example files are called `dokon` and `bot`, not `site` | `site.py` could hide a module of Python itself |
| Catalog facts only from official docs or repositories; what was seen only in search results stays unverified and has no numbers | Search results may be old. One exception: a stricter age rule seen there is shown, because that is the safe side |
| "Shartlarda so'ralmagan" when the terms do not mention parents | The honest wording. It does not say that a parent is not needed |
| Unknown card and age values are shown as unknown and never pass a filter | A child must not be told "no card" when nobody checked it |
| Nobody is told "you may" before the birthday of this year | Only the birth year is known |
| Extra catalog categories `data` (open data without an account) and `tools` | They are the easiest first projects |
| Verified facts older than 90 days are marked as possibly outdated | Free tiers change often |
| `npm run db:seed` never changes existing entries | Corrections of administrators must survive |
| Nominatim (address search of OpenStreetMap) is not in the catalog | Its usage policy asks platforms not to offer it as a general service |
| One draft per site, published versions never change | Going back always works, and saving often does not fill the disk |
| Files of a kind that a site cannot use are left out and listed | A 14-year-old packs the whole folder. "Your .psd was not needed" helps more than an error |
| GPS data is removed from pictures on the server | Children upload phone photos. The place where they live must not be in them |
| Published sites are `noindex` | Children stay out of search results, and the host is useless for link spam |
| Service workers are refused on the sites host | They would keep a page alive in browsers after it was taken down |
| Pages with password or card fields are not blocked, but administrators get a report | Login pages are a normal exercise. A person has to look |
| "Restore" does not put a site online by itself | Nothing goes online without the owner's own tap |
| Editor is a plain text field with a row of symbols | Works with every phone keyboard and screen reader. Colours can come later |
| Adding and deleting stored files happens one after another inside one process | Simple and safe for one copy of the app. More copies need a shared lock, see `src/features/hosting/storage.ts` |
| Body of an upload is the file itself, not a form | It can be stopped as soon as it is too large |
| User code on servers is only a plan (`docs/server-plan.md`): sleeping apps in gVisor sandboxes | The brief asks for it. Price of about 30, 235 and 1,360 USD a month for 100, 1,000 and 10,000 users, with assumptions that a closed test has to check |
| The mentor checks for danger and unsafe subjects with word lists before any model | It works without a key, costs nothing and always gives the same answer. A model may still miss or add something, that is why both exist |
| A message about danger is not stored, counted or sent | The child is told exactly that. Nobody at home finds it in the chat |
| Milder subjects stay open: "xafa bo'ldim" gets no emergency text | A wrong alarm teaches children to ignore the right one |
| The sample mentor only uses ready lessons | It cannot invent anything. All programs in the lessons are checked by tests |
| Default model of the full mentor: `claude-opus-5-6`, effort `low`, one attempt, 45 seconds | About 0.016 USD per answer, so 5 USD are about 300 answers a month. `MENTOR_MODEL=claude-sonnet-5-6` costs half, `claude-haiku-5-5` about a fortieth. The owner decides |
| No automatic switch to another model when the provider declines | Readers are children. A declined answer stays declined |
| The highest possible price is set aside before a question is sent | The monthly cap holds even when many ask at once |
| Reports about the mentor carry a copy of the answer but not the question | The administrator sees what went wrong, not what the child wrote |
| Filters run in memory | The catalog is small, and both databases behave the same |
| Next.js may not write `AGENTS.md` or stop a build to offer an upgrade | `CLAUDE.md` is the one guide. Updates are checked by hand, see `HANDOVER.md` |

## Must be confirmed by a lawyer before launch

- `CONSENT_AGE` (16) and `MIN_AGE` (12), and whether an email from a parent is enough as consent in Uzbekistan.
- The privacy page text and the rules for storing personal data of citizens (location of servers).
- The product name: "KIDSCODE" may be somebody's trademark. It is one value in `src/config/product.ts`.
- Sending questions of minors to a provider in another country, before a key is added.

## Before a key for the full mentor is added

Anthropic lets organizations serve minors only under conditions. Read on 2026-12-27 at
support.claude.com/en/articles/9307344 (page dated 2026-03-16):

- age verification, content moderation and filtering, monitoring and reporting;
- teaching material for minors about safe use; telling users that they talk to an AI;
- following child safety and privacy laws and saying so publicly on the website;
- a safety text for the system prompt, if Anthropic provides one, has to be used;
- Anthropic checks from time to time and may close accounts.

What exists here: age gate by birth year, parent consent under 16, filters, reports, the AI notice, this privacy
page. What is missing: a real age check, the public compliance statement, somebody who reads reports. The
default model keeps requests for 30 days at the provider.

The prices in `src/features/mentor/prices.ts` were read on 2026-12-27. Check them when the model changes.

## Payment facts

The lab imitates two protocols. `developer.help.paycom.uz` and `docs.click.uz` could not be opened from the
development environment on 2026-12-26 (its network blocks them), so facts have two levels.

**Read in official sample code** (github.com/PayComUz/paycom-integration-php-template,
github.com/click-llc/click-integration-php and click-integration-django):

- Payme: Basic auth with the login `Paycom`; errors -32504, -32400, -32600, -32601, -31001, -31003, -31007,
  -31008, -31050; states 1, 2, -1, -2; 43 200 000 ms lifetime; reasons 1, 2, 3, 4, 5, 10; fields of all six
  answers; `GetStatement` filters by the time of the payment system, both ends included; repeated calls get
  the first answer; an expired transaction gets reason 4 and -31008.
- Click: both md5 formulas; error codes 0 and -1 … -9; order of checks; amount compared with 0.01 tolerance;
  form fields of Prepare and Complete; `error` may come back as text.

**Seen only in search extracts of the official pages** (read them again when the sites can be opened):

- Payme: every answer must be HTTP 200; -32300 and -32700; -31050 … -31099 for account problems with the
  field name in `data`; checkout link `base64(m=…;ac.x=…;a=…;l=…;c=…)`; an unfinished transaction is
  cancelled after 12 hours.
- Click: payment link parameters `service_id`, `merchant_id`, `amount`, `transaction_param`, `return_url`;
  a negative `error` in Complete means the payment failed and the shop answers -9.

## Not verified

Payments:

- Payme: how often and how long failed calls are repeated, time limits, allowed ports, IP addresses of the
  service, the reason code sent when the card has no money (we send 2) or the buyer cancels (we send 3), who
  sends the cancellation after 12 hours, whether an expired card stops the payment before CreateTransaction.
- Click: the negative codes in Complete, the text format of `amount`, repeated Prepare calls, time limits,
  IP addresses, behaviour with an expired card.

Tools named in the lab:

- `cloudflared tunnel --url …` without an account: read on 2026-12-26 in github.com/cloudflare/cloudflare-docs.
- GitHub Codespaces: 120 hours a month, public ports, 13+: read on 2026-12-26 in github.com/github/docs.
  That it is comfortable in a phone browser was **not** tried.

Help lines in `src/config/help.ts`: 102 (police), 103 (ambulance), 1246 (violence against children, National Agency
for Social Protection, since July 2026). Seen only in search extracts of gazeta.uz, uzdaily.uz and other news.
**Call all three before launch.** A wrong number here is worse than none.

Mentor lessons: every program was run once, except the ones that need a real service: `ai` (Ollama), `api`,
`async`, `http`, `badJson`, `network`, `botTwice`. Those are only checked for syntax. The full mentor was tested
against a stand-in server, never against the real API, because no key exists here.

Catalog, 15 entries. Their official pages could not be opened from the development environment, so they are shown
as "Tekshirilmagan", without numbers. Read the page, correct the entry in `/admin/catalog` (and in
`prisma/catalog.ts`), then mark it as verified:

vercel, netlify, render, deno-deploy, firebase, turso, upstash-redis, gemini-api, telegram-bot, twilio, resend,
brevo, markaziy-bank-kurslari, jetbrains-students, figma-education.

Age rules seen only in search results of the official pages: gemini-api 18, jetbrains-students 13 with a parent,
figma-education 13.

## Catalog sources

Read on 2026-12-26. Companies publish their documentation in these repositories; the page of every entry is in
`prisma/catalog.ts`.

| Repository | Commit | Date of the commit | Entries |
| --- | --- | --- | --- |
| github/docs | 4810584 | 2026-12-23 | github, github-pages, github-releases, github-copilot-free, github-student-pack, github-codespaces, github-actions |
| cloudflare/cloudflare-docs | f49b5fc | 2026-12-25 | cloudflare-pages, -workers, -d1, -workers-ai, -email, -r2, -quick-tunnel |
| supabase/supabase | 9824607 | 2026-12-25 | supabase |
| neondatabase/website | 21a3c2c | 2026-12-26 | neon |
| mongodb/docs | f40b282 | 2026-12-23 | mongodb-atlas |
| get-convex/convex-backend | 632fb26 | 2026-12-26 | convex |
| appwrite/website | 2381902 | 2026-09-02 | appwrite |
| huggingface/hub-docs | 1744f02 | 2026-12-22 | hugging-face-spaces |
| OpenRouterTeam/docs | d4f3361 | 2026-12-26 | openrouter |
| cohere-ai/cohere-developer-experience | 986577d | 2026-12-18 | cohere |
| MicrosoftDocs/azure-docs | 2b343c0 | 2026-12-24 | azure-students, azure-students-starter |
| is-a-dev/register | 896548e | 2026-12-26 | is-a-dev |
| js-org/js.org | 9b5369d | 2026-12-25 | js-org |
| hyperknot/openfreemap | 6166504 | 2026-12-20 | openfreemap |
| openstreetmap/owg-website | 2fe2a37 | 2026-12-18 | openstreetmap |
| open-meteo/open-meteo | 6bf4270 | 2026-12-24 | open-meteo |
| axllent/mailpit | 1f1ccd0 | 2026-12-13 | mailpit |
| ollama/ollama | 09eb4b8 | 2026-12-25 | ollama |
| microsoft/vscode-docs | 98fd20e | 2026-12-20 | vscode-web |
| pythonanywhere/help_pages | f425d43 | 2026-11-17 | pythonanywhere |
