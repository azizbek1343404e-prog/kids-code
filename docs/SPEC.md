# Kids Code: specification (version 1)

This file expands the product brief into something that can be built and checked.
When this file and the code disagree, the code in `src/locales/uz` wins for wording and
`prisma/schema.prisma` wins for tables. Fix this file in the same commit.

Contents: 1 Principles, 2 Rules used everywhere, 3 Screens, 4 Error texts, 5 API, 6 Database,
7 Payment Lab, 8 Catalog, 9 Hosting, 10 Mentor, 11 Growth path, 12 Admin, 13 Child safety,
14 Acceptance checks.

---

## 1. Principles

Main test for every decision: **would a 14-year-old in Uzbekistan with only a phone understand it
and succeed?**

- Free, safe, and usable the same day. No card, no company, no adult needed to start building.
- One obvious next step on every screen.
- Errors say what happened, why, and what to do next, in plain Uzbek.
- Rules about age and cards are shown openly. We never explain how to get around them.
- The simple solution is chosen and written down in `PROGRESS.md` (Decisions).

## 2. Rules used everywhere

| Topic | Rule |
| --- | --- |
| Language | UI in Uzbek (Latin), informal "sen". All text lives in `src/locales/<locale>`. Lint forbids literal text in JSX. |
| Product name | Only `src/config/product.ts`. Locale files use `{product}`. |
| Layout | Mobile first from 360 px. Touch targets at least 44 px. Bottom tab bar on phones, side bar from 1024 px. |
| Style | Dark, glass cards, neon accents. WCAG 2.1 AA contrast. Visible focus ring. `prefers-reduced-motion` turns motion off. |
| Time | Shown in Asia/Tashkent. Stored in UTC. |
| Money | Stored in tiyin as integers. 1 so'm = 100 tiyin. Lab maximum: 10 000 000 so'm per payment. |
| Writes | Every write goes to `/api/**`, needs a same-origin request and the header `x-kc: 1`. |
| Answers | Success: `{ "data": … }`. Failure: `{ "error": { "code", "message", "fields"? } }`. |
| Buttons | Disabled until the page is interactive, so a password can never end up in a URL. While a request runs the button shows progress and cannot be pressed twice. |

Every list and page has four states: **loading** (skeleton), **empty** (what this is + one button),
**error** (what happened + retry), **ready**.

### Accounts and ages

- Sign-up asks for nickname, email, birth year, password. Nothing else.
- `MIN_AGE` 12, `CONSENT_AGE` 16 (config). Only the birth year is known, so age is the **lowest
  possible** age: `currentYear - birthYear - 1`. A person who turns 16 this year still needs consent.
- Sign-up is refused only when the person cannot be 12 yet: `currentYear - birthYear < 12`.
- **Public features** = publishing a site, publishing a portfolio, sending text to an outside AI
  provider. Under `CONSENT_AGE` they stay closed until a parent agrees by email.

## 3. Screens

### 3.1 Public

| Route | Purpose | Content and actions | States |
| --- | --- | --- | --- |
| `/` | Landing | Promise, live payment-flow card, three walls it removes, five levels, safety for parents, sign-up button. | Signed in: the button leads to the dashboard. |
| `/signup` | Create account | `nickname`, `email`, `birthYear`, `password`. Hint: do not use your real name. | Field errors, form error, busy. |
| `/login` | Sign in | `email`, `password`. Links to reset and sign-up. `?next=` accepts only local paths. | Wrong pair, blocked, rate limited. |
| `/forgot-password` | Ask for a reset email | `email`. | Always the same success text. |
| `/reset-password?token=` | New password | `password`. | Invalid or used link: button to ask again. |
| `/consent/[token]` | Parent decision | Who asks (nickname), what opens, what we store, how to withdraw. Buttons: agree, decline, withdraw. | Pending, granted, declined, withdrawn, invalid link. |
| `/catalog` | Free service catalog | Search, category, filters, cards. | Empty search with "clear filters". |
| `/catalog/[slug]` | One service | All fields, official link, status, alternative, save, report outdated. | Not found. |
| `/u/[nickname]` | Public portfolio | Nickname, headline, about, chosen projects, site links, badges, report button. | 404 when private. |
| `/pay/payme/[params]` | Test checkout, Payme style | Label "Sinov muhiti, rasmiy emas", project, order, amount, five test cards. There is **no field for a real card number**. | Bad link, running, paid, failed, cancelled, expired. |
| `/pay/click?…` | Test checkout, Click style | Same. | Same. |
| `/report?kind=&id=` | Report public content or an answer of the mentor | `reason` (list), `details` (optional). | Sent. |
| `/privacy` | Plain-language privacy and safety page | What is stored, why, how to export and delete, parent rights. | |

### 3.2 Signed in

| Route | Purpose | Content and actions |
| --- | --- | --- |
| `/dashboard` | Home | Greeting, one "next step" card, projects with "new project", path progress, badges. Under 16 without consent: consent card. |
| `/projects/[id]` | Project overview | Rename, notes (the mentor can read them), doors to lab and site, delete with confirmation. |
| `/projects/[id]/lab` | Payment Lab | Tabs: Boshlash, To'lov, Tekshiruv, Jurnal, Kod. See section 7. |
| `/projects/[id]/site` | Hosting | ZIP upload, write code on the phone, preview, publish, versions, delete. See section 9. |
| `/server` | "Tez orada" | What bot hosting will offer, what to use until then. |
| `/mentor` | AI mentor | Chat, project selector, remaining questions, clear history. See section 10. |
| `/path`, `/path/[level]`, `/path/[level]/[lesson]` | Growth path | See section 11. |
| `/portfolio` | Edit portfolio | `headline`, `about`, which projects to show, publish / hide, preview. |
| `/settings` | Account | Parent consent, password, export data, sign out everywhere, delete account. |

### 3.3 Admin (`/admin`, role `admin`, others get 404)

Overview, Users, Reports, Catalog, Sites, Limits, Audit log. See section 12.

### 3.4 Fields

| Field | Rule |
| --- | --- |
| `nickname` | 3-20 characters, `a-z A-Z 0-9 _`, starts with a letter, unique without case, not reserved. |
| `email` | Valid address, at most 254, stored lower case, unique. |
| `birthYear` | Four digits, not in the future, at least 12 years ago, at most 100. |
| `password` | 8-128 characters, not equal to the nickname or email, not in the short list of common passwords. |
| `parentEmail` | Valid address, not the user's own mailbox (also after removing dots and `+tag` for Gmail). |
| `project.name` | 1-60 characters. |
| `project.notes` | 0-4000 characters. |
| `lab.baseUrl` and endpoint URLs | `http` or `https`, no user or password part, at most 500. |
| `lab.accountField` | 1-32 characters, `a-z A-Z 0-9 _`. Default `order_id`. |
| `lab.checkOrders` | Manual mode: 4-10 order numbers, separated by commas. |
| `payment.orderId` | 1-64 characters, `a-z A-Z 0-9 _ - . :`. |
| `payment.amount` | Whole so'm, 1 to 10 000 000. |
| `site.slug` | 3-30 characters, `a-z 0-9 -`, starts and ends with a letter or digit, unique, not reserved. |
| `portfolio.headline` | 0-80 characters. `about` 0-300. No phone numbers, emails, links to messengers or school names. |
| `mentor.message` | 1-2000 characters, enough for a full error message. |
| `report.details` | 0-500 characters. |

## 4. Error texts

Codes are stable, wording is in `src/locales/uz/errors.ts`.

| Code | HTTP | Text (Uzbek) |
| --- | --- | --- |
| `VALIDATION` | 422 | Qizil belgilangan joylarni to'g'rila. |
| `UNAUTHENTICATED` | 401 | Avval akkauntingga kir. |
| `FORBIDDEN` | 403 | Bu amal uchun ruxsating yo'q. |
| `BAD_ORIGIN` | 403 | So'rov boshqa saytdan kelganga o'xshaydi. Sahifani yangilab, qayta urin. |
| `NOT_FOUND` | 404 | Bunday narsa topilmadi. |
| `CONFLICT` | 409 | Bu ma'lumot o'zgarib qolgan. Sahifani yangila. |
| `RATE_LIMITED` | 429 | Juda tez-tez urinding. {minutes} daqiqadan keyin qayta urin. |
| `SERVER` | 500 | Bizda xatolik chiqdi. Bir ozdan keyin qayta urin. |
| `NETWORK` (browser) | - | Internet uzilganga o'xshaydi. Aloqani tekshirib, qayta urin. |
| `NICKNAME_TAKEN` | 422 | Bu taxallus band. Boshqasini tanla. |
| `NICKNAME_RESERVED` | 422 | Bu taxallusni ishlatib bo'lmaydi. |
| `EMAIL_TAKEN` | 422 | Bu email bilan akkaunt bor. Kir yoki parolni tikla. |
| `TOO_YOUNG` | 422 | {product} {age} yoshdan boshlab ishlaydi. |
| `WRONG_CREDENTIALS` | 401 | Email yoki parol noto'g'ri. |
| `ACCOUNT_BLOCKED` | 403 | Akkaunting to'xtatilgan. |
| `RESET_INVALID` | 410 | Bu havola eskirgan yoki ishlatilgan. Yangisini so'ra. |
| `PASSWORD_WRONG` | 422 | Parol noto'g'ri. |
| `PROJECT_LIMIT` | 409 | Eng ko'pi bilan {max} ta loyiha ochish mumkin. |
| `CONSENT_REQUIRED` | 403 | Buning uchun ota-onangning ruxsati kerak. |
| `PARENT_EMAIL_OWN` | 422 | Bu sening emailing. Ota-onangning emailini yoz. |
| `CONSENT_INVALID` | 410 | Bu havola ishlamaydi. Farzandingizdan yangi so'rov yuborishini so'rang. (addressed to the parent, so "siz") |
| `LAB_NOT_READY` | 409 | Avval sinov kalitlarini ol. |
| `LAB_ENDPOINT_MISSING` | 409 | Avval server manzilini yoz yoki namuna serverni tanla. |
| `LAB_BAD_LINK` | 400 | To'lov havolasi noto'g'ri tuzilgan. |
| `PAYMENT_CLOSED` | 409 | Bu to'lov allaqachon yakunlangan. |
| `ZIP_*`, `FILE_*`, `SITE_*`, `NO_INDEX` | 422 (`ZIP_TOO_BIG` 413, `SITE_LIMIT` and `SITE_TAKEN_DOWN` 409) | See section 9. |
| `SLUG_TAKEN`, `SLUG_RESERVED`, `SLUG_FORMAT` | 422 | Bu manzil band. Boshqasini tanla. (and similar) |
| `PERSONAL_DATA` | 422 | Bu yerda telefon, email, manzil yoki maktab nomini yozma. |
| `MENTOR_LIMIT` | 429 | Bugungi savollar tugadi. Ertaga yana {limit} ta savol berasan. |

Outgoing-call problems shown in the lab: `URL_INVALID`, `ADDRESS_BLOCKED`, `PORT_BLOCKED`,
`DNS_FAILED`, `CONNECT_FAILED`, `TLS_FAILED`, `TIMEOUT`, `RESPONSE_TOO_LARGE`, `TOO_MANY_REDIRECTS`.

## 5. API

All bodies are JSON unless noted. "Owner" means the signed-in owner of the project; other people's
projects answer 404, never 403, so ids cannot be probed.

| Method and path | Who | Body | Notes |
| --- | --- | --- | --- |
| `POST /api/auth/signup` | guest | nickname, email, birthYear, password | Creates a session. Limit 10 per hour per network. |
| `POST /api/auth/login` | guest | email, password | Limits: 10 per 15 min per email, 50 per 15 min per network. |
| `POST /api/auth/logout` | user | `{all?: boolean}` | |
| `POST /api/auth/forgot` | guest | email | Same answer whether or not the account exists. |
| `POST /api/auth/reset` | guest | token, password | Single use, 60 minutes. Ends all sessions. |
| `POST /api/auth/password` | user | current, password | Ends other sessions. |
| `GET /api/account/export` | user | - | JSON file with everything stored about the user. |
| `POST /api/account/delete` | user | password | Deletes the account, projects, sites and files. |
| `POST /api/consent` | user | parentEmail | Sends or resends the parent email. Limit 3 per day. |
| `POST /api/consent/[token]` | parent | `{decision: grant / decline / withdraw}` | |
| `POST /api/projects` | user | name | |
| `PATCH /api/projects/[id]` | owner | name?, notes? | |
| `DELETE /api/projects/[id]` | owner | - | |
| `POST /api/projects/[id]/lab` | owner | - | Creates test keys once, then returns the same ones. |
| `PATCH /api/projects/[id]/lab` | owner | mode, baseUrl or three URLs, accountField | Addresses are checked before they are saved. |
| `POST /api/projects/[id]/lab/rotate` | owner | - | New secrets, same merchant id. |
| `POST /api/projects/[id]/lab/payments` | owner | provider, orderId, amount | Returns the checkout link. |
| `POST /api/projects/[id]/lab/check` | owner | provider, checkMode auto or manual, checkOrders, checkPrice | Runs all scenarios. 30 per hour per project. |
| `GET /api/projects/[id]/lab/example?lang=&kind=` | owner | - | Example code as a file with the project's keys. |
| `POST /api/projects/[id]/lab/logs/[logId]/replay` | owner | - | Sends the same request again. |
| `DELETE /api/projects/[id]/lab/logs` | owner | - | Clears the log. |
| `POST /api/pay` | anyone | provider, link, card | Runs the checkout. 60 per hour per project. |
| `POST /api/pay/[id]/retry` | anyone with the link | - | Retries an unperformed payment, or expires it after 12 hours. |
| `POST` / `DELETE /api/catalog/[id]/save` | user | - | |
| `POST /api/reports` | anyone | kind, targetId, reason, details | 10 per hour per network. |
| `POST /api/projects/[id]/site/upload` | owner | the ZIP itself as the body | New draft from a ZIP. Answers with the number of files and the skipped names. |
| `POST /api/projects/[id]/site/code` | owner | files (path, text), remove (paths) | New draft from the editor, other files stay. Answers with a preview link. |
| `POST /api/projects/[id]/site/picture?name=` | owner | the picture itself as the body | Adds one picture to the draft, answers with its name. |
| `POST /api/projects/[id]/site/preview` | owner | versionId | Private link, 1 hour. A new link ends the old one. |
| `POST /api/projects/[id]/site/publish` | owner | versionId, slug (first time or to change it) | Also used for replace and roll back. Needs consent under 16. |
| `POST /api/projects/[id]/site/unpublish` | owner | - | Files stay. |
| `GET /api/projects/[id]/site/download?version=` | owner | - | The version as a ZIP. |
| `DELETE /api/projects/[id]/site` | owner | - | All versions and files. |
| `POST /api/mentor` | user | message, projectId?, logId? | |
| `DELETE /api/mentor` | user | - | Clears the chat. |
| `POST /api/progress` | user | key, done | Lesson and checklist ticks. |
| `PATCH /api/portfolio` | user | headline, about, projects | |
| `POST /api/portfolio/publish` | user | public | Needs consent under 16. |
| `PATCH /api/admin/users/[id]` | admin | status | |
| `PATCH /api/admin/reports/[id]` | admin | status, note | |
| `POST /api/admin/catalog`, `PATCH`/`DELETE …/[id]` | admin | all catalog fields | |
| `PATCH /api/admin/sites/[id]` | admin | action, reason | Take down or restore. |
| `POST /api/admin/sites/[id]/preview` | admin | - | Look at a site that visitors cannot open any more. |
| `PATCH /api/admin/limits` | admin | key, value | |

## 6. Database

SQLite in development, PostgreSQL ready: no provider-only types, enumerations stored as strings and
checked with Zod, JSON stored as text.

| Table | Main columns |
| --- | --- |
| `User` | nickname, nicknameKey, email, birthYear, passwordHash, role, status, createdAt |
| `Session` | tokenHash, userId, createdAt, expiresAt |
| `PasswordReset` | tokenHash, userId, expiresAt, usedAt |
| `ParentConsent` | userId, parentEmail, status, tokenHash, requestedAt, decidedAt, textVersion |
| `RateLimit` | key, count, resetAt |
| `Project` | userId, name, notes, showcase, summary |
| `LabAccount` | projectId, merchantId, paymeKey, clickServiceId, clickMerchantId, clickSecret, mode, three URLs, accountField, checkMode, checkOrders, checkAmount, rotatedAt |
| `LabPayment` | projectId, provider, orderId, amount, card, status, transaction ids, state, times, reason, returnUrl |
| `LabLog` | projectId, paymentId, runId, provider, operation, url, auth, request, response, status, durationMs, error |
| `LabCheckRun` | projectId, provider, total, passed, results |
| `SampleOrder`, `SampleTransaction` | State of the built-in sample server, per project |
| `CatalogItem` | slug, name, category, summary, gives, limits, duration, longTerm, cardNeeded, minAge (null = unknown, 0 = no account), parentConsent, ageNote, officialUrl, sourceUrl, checkedAt, status, alternativeSlug, hidden |
| `CatalogSave` | userId, itemId |
| `Report` | kind, targetId, reason, details, quote (copy of a mentor answer), reporterId, status, note, resolvedAt |
| `Site` | projectId, slug, status, liveVersionId, takedownReason, publishedAt |
| `SiteVersion` | siteId, number, source, publishedAt (empty = draft), fileCount, totalBytes, previewTokenHash, previewExpiresAt |
| `SiteFile` | versionId, path, sha256, size, contentType |
| `MentorMessage` | userId, projectId, role, content, provider, lesson (place in a ready lesson), createdAt |
| `MentorUsage` | userId + day, count |
| `MentorSpend` | month, microUsd |
| `Progress` | userId, key, doneAt |
| `Badge` | userId, badge, earnedAt |
| `Portfolio` | userId, headline, about, isPublic, publishedAt |
| `Setting` | key, value |
| `AuditLog` | actorId, action, targetType, targetId, details, createdAt |

Deleting a user removes every row that belongs to them. Audit rows stay without the person's id.

## 7. Payment Lab

A simulator **in the style of** Payme and Click. Always labelled "Sinov muhiti, rasmiy emas".
No logos, no brand colours. No real money, no field for real card numbers.

Facts and where they come from are listed in `PROGRESS.md` under "Payment facts".

### 7.1 Boshlash (keys and server)

1. One tap, "Sinov kalitlarini ol": merchant id (24 hex), key, service id, merchant number, secret.
   Keys never expire. "Kalitni yangilash" replaces the secrets at once after a confirmation.
2. Choose where requests go (a new lab starts with the sample server):
   - **Namuna server**: a correct built-in server. Nothing to install, works on a phone.
   - **O'z serverim**: one address. The lab adds `/payme`, `/click/prepare`, `/click/complete`.
     Each address can also be written separately.
3. Next step button: make the first test payment.

### 7.2 Payme style

- `POST`, JSON-RPC 2.0, header `Authorization: Basic base64("Paycom:" + key)`. Amounts in tiyin.
- Methods: CheckPerformTransaction, CreateTransaction, PerformTransaction, CancelTransaction,
  CheckTransaction, GetStatement.
- Every reply must be HTTP 200 with `result` or `error`.
- States: 1 created, 2 performed, -1 cancelled before performing, -2 cancelled after performing.
- Cancel reasons: 1 receiver not found, 2 card processing error, 3 execution error, 4 timeout,
  5 refund, 10 unknown.
- Errors: -31001 amount, -31003 transaction not found, -31007 cannot cancel, -31008 cannot perform,
  -31050…-31099 account, -32300 not POST, -32400 system, -32504 access, -32600 bad request,
  -32601 unknown method, -32700 bad JSON.
- An unperformed transaction expires 12 hours (43 200 000 ms) after it was created: state -1, reason 4.

### 7.3 Click style

- `POST`, form fields. Prepare (`action=0`), then Complete (`action=1`). Answers are JSON.
- Signature, Prepare: `md5(click_trans_id + service_id + SECRET + merchant_trans_id + amount + action + sign_time)`.
- Signature, Complete: the same with `merchant_prepare_id` after `merchant_trans_id`.
- Errors: 0 success, -1 signature, -2 amount, -3 action, -4 already paid, -5 order not found,
  -6 transaction not found, -7 update failed, -8 bad request, -9 cancelled.
- When Complete arrives with a negative `error`, the shop cancels the order and answers -9.

### 7.4 Test checkout

| Card | Payme style calls | Click style calls | Result |
| --- | --- | --- | --- |
| Muvaffaqiyatli | CheckPerform, Create, Perform | Prepare, Complete | paid |
| Mablag' yetarli emas | CheckPerform, Create, Cancel (reason 2) | Prepare, Complete with negative error | failed |
| Muddati o'tgan karta | CheckPerform only | no call | failed |
| Foydalanuvchi bekor qildi | CheckPerform, Create, Cancel (reason 3) | Prepare, Complete with negative error | cancelled |
| Vaqt tugadi | CheckPerform, Create, 12 hours skipped, Cancel (reason 4) | Prepare, Complete with negative error | expired |

The page shows every step with a tick or a cross, and a link back to the shop.
Links use the same shape as the real ones, so later only the base address changes:
`/pay/payme/<base64 of m=…;ac.order_id=…;a=…;l=uz;c=…>` and
`/pay/click?service_id=…&merchant_id=…&amount=…&transaction_param=…&return_url=…`.

### 7.5 "Check my integration"

Needs unpaid test orders. **Automatic**: order numbers that start with `KC-TEST-` and cost
1 000 so'm; the sample code accepts them. **Manual**: the user lists at least four unpaid orders of
the same price.

Payme scenarios: reachable, no auth, wrong key, unknown method, broken JSON, order can be paid,
wrong amount, unknown order, create, repeated create, create with wrong amount, second transaction
for a busy order, perform before create, check created, perform, repeated perform, check performed,
create for a paid order, cancel created, repeated cancel, perform after cancel, cancel unknown,
cancel performed (or refuse with -31007), transaction older than 12 hours, statement.

Click scenarios: reachable, wrong signature in Prepare, wrong amount, unknown order, unknown action,
prepare, repeated prepare, complete before prepare, wrong signature in Complete, wrong amount in
Complete, complete, repeated complete, prepare for a paid order, payment failed on the card side,
complete after cancel.

Each result: pass, fail or skipped, what was expected, what came back, why it matters, how to fix it.
If the server cannot be reached the other scenarios are skipped, not failed one by one. The page shows
mistakes first and open; passed scenarios are folded. A run takes at most 60 seconds.

### 7.6 Log

Every request and answer with time, status, duration and bodies. Filter: all or errors only.
Actions: replay, ask the mentor. The newest 300 entries per project are kept. Keys are masked.

### 7.7 Example code

Python and Node.js, for a website and a Telegram bot: `examples/uz/<language>/{dokon,bot}`. One file each,
standard library only, the project's own keys filled in, "Kodni nusxalash" and "Faylni yuklab olish". The
payment part is the same in both files. Steps below the code: save, run, make public (a Cloudflare quick tunnel; not
needed when the lab runs on the same computer), connect, check. Automated tests start every example and run
the full check on it.

### 7.8 Outgoing calls (SSRF protection)

Only `http` and `https`. The name is resolved first; every address must be public. The connection is
made to the checked address, so a second DNS answer cannot change the target. Redirects: at most 3,
each checked again, and credentials are dropped when the host changes. 10 seconds per call, 64 KB per
answer. Ports: 80, 443 and 1024 or higher, except well-known database, mail and remote-shell ports.
In development `LAB_DEV_HOSTS` may list exact `host:port` pairs, for example `localhost:8000`.
It is ignored in production.

## 8. Catalog

- Categories: hosting, database, ai, sms, email, maps, data, storage, domain, student, tools.
- Fields: what you get, limits, duration, longer than 1 month (yes / no), card needed (yes / no / unknown),
  minimum age (number, 0 = no account needed, or unknown), parent consent (yes / no / unknown), age note,
  official link, page the facts were read on, last checked date, status, alternative, hidden.
- `verified` only when an official page or the provider's official repository was read on the shown
  date. The form refuses "verified" without a page and a date. Otherwise `unverified`, without any numbers.
- Facts older than 90 days get the notice "may be outdated", and the admin list marks them.
- Start page: search, filters, "what do you need?" tiles and services that need no account. With a search or
  filter: category row, count and a list of cards. Everything works through links, also without JavaScript.
- Filters: no card, 13+, with a parent, longer than 1 month, saved (signed in). Unknown values never pass a
  filter. Search ignores case and apostrophe style and keeps the filters.
- "Does it suit you?" for signed-in users: fits, fits after this year's birthday, too young, with a parent,
  unknown. Only the birth year is known, so nobody is told "you may" before a birthday.
- When the age rule does not fit or a card is needed: the rule is shown together with an alternative without a
  card that fits the age (the one chosen by the admin, then a verified one of the same category). If there is
  none, our own tools are offered.
- Save: `POST` / `DELETE /api/catalog/[id]/save`. Report: `/report?kind=catalog&id=…`, open to guests, at most
  10 reports an hour from one address. The same page serves sites and portfolios.
- First entries live in `prisma/catalog.ts`. `npm run db:seed` adds missing ones and never touches entries that
  exist. `npm run db:seed -- --overwrite` puts the texts of the file back.

## 9. Hosting (static sites)

Default limits: ZIP 10 MB, unpacked 25 MB, one file 5 MB, 200 files, path 200 characters,
3 sites per user, 5 published versions per site, 200 KB for one file in the editor.

### 9.1 From files to a site

- A project has one site. A site has at most one **draft** and up to five published versions. Every upload
  and every save replaces the draft. Published versions never change, so going back always works. The
  oldest one is removed when a sixth is published, never the one that is online.
- Work continues from the draft, or else from the version that is online (also after going back).
- Allowed files: html, htm, css, js, mjs, json, map, webmanifest, txt, md, xml, svg, png, jpg, jpeg, gif,
  webp, avif, ico, woff, woff2, ttf, otf. Content must match the kind of file. Other files are left out and
  listed for the user, they do not stop the upload.
- Skipped silently: `__MACOSX`, `node_modules`, files that start with a dot, `Thumbs.db`, `desktop.ini`.
- Outer folders are removed automatically. `index.html` is required (`Index.HTML` and `index.htm` count).
- Place (GPS), camera and comment data are removed from JPEG, PNG and WebP pictures.
- File names never become paths on disk: content is stored under its SHA-256 and the names live only in
  the database. Content that no version uses any more is deleted at once.

| Code | When |
| --- | --- |
| `ZIP_INVALID`, `ZIP_ENCRYPTED` | Damaged archive, wrong checksum, same name twice; archive with a password |
| `ZIP_TOO_BIG`, `ZIP_BOMB`, `ZIP_TOO_MANY`, `FILE_TOO_BIG`, `SITE_TOO_BIG` | A limit, checked before unpacking and again while unpacking |
| `ZIP_PATH` | A name that leaves the site (`../`, absolute, drive letter, control characters) |
| `ZIP_LINK` | Symbolic link, device, pipe |
| `FILE_TYPE`, `FILE_CONTENT` | Editor or picture with a wrong kind of file; content that does not match |
| `NO_INDEX` | No `index.html` |
| `SITE_LIMIT`, `SITE_TAKEN_DOWN` | Too many sites; stopped by an administrator |
| `SLUG_FORMAT`, `SLUG_RESERVED`, `SLUG_TAKEN` | Wrong form; platform words and names of known services; used by somebody else |

### 9.2 Editor on the phone

Starts with a page that works (`examples/uz/site`). File chips, new file (`.html`, `.css`, `.js`), a row of
symbols that are hard to type on a phone, "Saqlash va ko'rish" with the result below. Unsaved code is kept
in the browser. Pictures from the gallery are made smaller on the phone (longest side 1600 px) before they
are sent.

### 9.3 Before publishing

The draft is read once more. The user sees links to files that do not exist (also when only capital letters
differ), password fields, card fields, phone numbers and secret keys in the code. Nothing is blocked, but a
published page with password or card fields creates a report for administrators.

### 9.4 Addresses and headers

- Sites are served from `<slug>.<SITES_HOST>`, previews from `p-<40 random hex>.<SITES_HOST>`. That host
  never receives platform cookies and never serves platform pages. In production it must be a different
  registered domain.
- `/` = `index.html`, `/about` = `about.html`, `/blog` = redirect to `/blog/` = `blog/index.html`, anything
  else = the site's own `404.html` or ours.
- `nosniff`, `frame-ancestors` only the platform, camera, microphone, place and payment switched off,
  `noindex` (children stay out of search results), no service workers (a stopped site must really stop),
  ETag with `no-cache` for sites and `no-store` for previews.
- Every published page gets a small "Shikoyat" link. A site stops for visitors when an administrator takes it
  down (410), when its owner is blocked, unpublishes it or loses the parent's consent.
- "Restore" gives permission back. The owner then publishes again with one tap.
- `/server` is a "Tez orada" page. No user server code runs in this version. See `docs/server-plan.md`.

## 10. AI mentor

- Order of an answer: explain simply, ask one question, give a hint. Full code only after the user
  has tried or asks again. After an answer the page offers "Maslahat ber" and "Kodni ko'rsat" as buttons.
- One provider interface (`src/features/mentor/provider.ts`). `demo` works without a key: 33 topics, 31 error
  messages, HTTP codes, Payme and Click codes, entries of the lab log. It never makes anything up; an unknown
  question gets an honest "I have no ready answer". `anthropic` needs a key in `.env`.
- Under 16 without parent consent the outside provider is not used; the demo mentor answers.
- Limits: 20 questions per user per day, 5 USD per month for everybody. Both configurable, and the
  remaining number is shown. A question is counted before it is answered, the highest possible price is set
  aside before a request is sent. When the money limit is reached, or the provider fails, the demo mentor
  answers; a question that failed is not counted.
- Local checks run before any provider (`safety.ts`, `src/lib/personal.ts`):
  - a serious situation gets one fixed text: not your fault, talk to an adult you trust, 102, 103, 1246. It is
    neither stored nor counted nor sent;
  - an unsafe subject gets a fixed refusal with a legal alternative. It is stored, not counted, not sent;
  - keys, cards, phone numbers, emails, school, address and full name are replaced by "[… yashirildi]", and
    the child is told so.
- What the outside provider gets: the question, the last 8 messages, notes of the chosen project (2 000
  characters), one entry of the lab log. Never the nickname, email, birth year or an id.
- Project notes and logs are sent as separate documents with keys removed, never as instructions.
- Entry points: menu, project page (`/mentor?project=`), log entry and failed scenario (`&log=`).
- The newest 60 messages of a person are kept. The person can delete all of them at once.
- Every stored answer can be reported by the person who got it. The report carries a copy of the answer, not
  of the question.
- Answers are shown as plain text with bold words, lists and code blocks. No links, no HTML.
- Always visible: "Men sun'iy intellektman, xato qilishim mumkin."

## 11. Growth path

Five levels: first website, Telegram bot, working with APIs, shop with test payments, team project
with Git. Each has four short lessons (text, example, one question), one real project and a checklist.
Some checklist items are ticked by the platform (first published site, passed checks, first payment).
Badges are earned from real actions. Nothing is compared between users, no rankings.

## 12. Admin

Users (search, block, unblock), reports (resolve, dismiss), catalog (add, edit, hide), sites (take
down, restore), limits, audit log. Every admin write is recorded. Admins see masked emails and age
groups, not birth years. The first admin is made with `npm run make-admin -- <email>`.

## 13. Child safety

- Stored about a person: nickname, email, birth year, and the parent's email when consent is asked.
- Never asked: address, phone, school, real name, photo.
- No private messages between users, no comments, no followers.
- Report button on every public page (portfolio, hosted site, catalog entry).
- Export and full deletion in settings, without asking anybody.
- No trackers, no ads, no outside fonts or scripts.

## 14. Acceptance checks

| # | Check | Proof |
| --- | --- | --- |
| A1 | A new user on a 360 px screen signs up, gets a key, uses the sample server and completes a first test payment. | `tests/e2e/first-payment.spec.ts` |
| A2 | The copied Python and Node.js code runs, passes "Check my integration" and takes a payment. | `tests/e2e/sample-code.spec.ts`, `tests/unit/examples.test.ts` |
| A3 | Wrong passwords, repeated attempts, cross-site requests and other people's projects are refused. | `tests/unit/auth.test.ts`, `tests/unit/permissions.test.ts` |
| A4 | Private, loopback, link-local and metadata addresses, DNS changes and redirects to them are blocked. | `tests/unit/ssrf.test.ts` |
| A5 | A server with a known mistake fails exactly the scenario that describes it. | `tests/unit/lab-check.test.ts` |
| A6 | Zip-slip, bombs, links, wrong types and too many files are refused. | `tests/unit/zip.test.ts` |
| A7 | A hosted site cannot read platform cookies and platform pages are not served on its host. | `tests/e2e/hosting.spec.ts`, `tests/unit/proxy.test.ts` |
| A8 | Under 16 cannot publish until a parent agrees; withdrawing hides everything again. | `tests/unit/consent.test.ts`, `tests/e2e/hosting.spec.ts` |
| A9 | The mentor stops at the daily and money limits and never sends personal data or keys. | `tests/unit/mentor.test.ts` |
| A10 | Admin pages and writes are closed to normal users; every admin write is in the audit log. | `tests/unit/admin.test.ts` |
| A11 | Main screens have no WCAG A/AA violations found by axe and no sideways scroll at 360 px. | `tests/e2e/a11y.spec.ts` |
| A12 | Lint, typecheck, unit tests and build pass on a clean clone by following the README. | `PROGRESS.md` |
