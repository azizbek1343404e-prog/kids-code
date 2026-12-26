# Plan: running bots and server code of users

Status: a plan. Nothing here is built. The `/server` page says "Tez orada", and this version never runs
code of users. Static sites (section 9 of `SPEC.md`) are a different and much safer thing: we only send
files, the visitor's browser runs them.

Prices were read on 2026-12-26 in the official AWS price list for Lightsail, region Frankfurt
(published 2026-12-07), see "Cost". Everything marked *assumption* is a guess of ours that the closed
test in step 2 has to replace with a measured number.

## 1. What a teenager gets

- Python or Node.js code from the phone editor, a ZIP or a public Git repository.
- A Telegram bot that answers while their own computer is off, or a small web server for a site.
- Keys and tokens kept as secrets, a log, a restart button, and the Payment Lab reaching it by a public
  address.
- No bank card. Never a paid plan for a child.

Not planned: root access, own Docker images, databases as a service, long background jobs, incoming
connections other than HTTP, anything with a graphics card.

## 2. The most important decision: apps sleep

An app runs only while it has something to do. A request (from a visitor, the Payment Lab or Telegram)
wakes it, 15 minutes without requests stop it.

- Bots have to use webhooks. Long polling (`getUpdates`) needs a program that never stops. We give a
  tested example and set the webhook for the user.
- Cost falls about four times (see the table), and mining loses its point: nothing runs without
  requests.
- The first answer after a pause is slow. The screen has to say so, and it is measured in step 2.

## 3. Isolation

User code is treated as hostile, always. Four walls, each one enough to stop most mistakes:

1. **Separate machines.** User code never runs on a machine that has the platform, its database, its
   secrets or another trusted service. A stolen worker machine gives access to the apps on it and to
   nothing else.
2. **A sandbox for every app.** gVisor (`runsc`): the app talks to a second kernel written in Go, not to
   the real one. Its `systrap` platform is meant for machines that are themselves virtual and needs no
   hardware virtualization, so normal rented servers are enough. Firecracker gives a real small virtual
   machine for each app (its own specification promises at most 5 MiB of extra memory for the virtual
   machine manager and at most 125 ms to start a minimal Linux), but it needs `/dev/kvm`, which means
   renting whole physical machines. Start with gVisor, compare again at 10,000 users.
3. **Nothing extra inside.** Not root, no new privileges, all capabilities dropped, read-only system,
   one small writable folder with a size limit, no devices, no other app visible.
4. **A closed network** (next section).

Building (installing packages) runs foreign code as well, so it happens in the same kind of sandbox,
without the user's secrets, with a time limit, and may reach only the package registries. Install
scripts of npm packages are off by default.

Secrets: encrypted in the platform database with a key that is not in the database, sent to the
sandbox only when it starts, hidden in logs, never shown again after saving.

## 4. Quotas for one app

| What | Limit (*assumption*, configurable like today's limits) |
| --- | --- |
| Apps per user | 1, later 2 |
| Memory | 128 MB, stopped when it is exceeded |
| Processor | 0.1 of a core on average, short bursts up to 0.5 |
| Processor time | 20 minutes a day, then the app rests until midnight |
| Processes / open files | 32 / 256 |
| Disk | 100 MB code with packages, 50 MB writable |
| Running time | sleeps after 15 minutes without requests, restarted at least once a day |
| One request | 30 seconds, 1 MB in, 5 MB out |
| Outgoing traffic | 500 MB a month, 60 connections a minute |
| Build | 3 minutes, 512 MB memory, 10 a day |
| Log | newest 1 MB, 7 days |

Crash loops wait longer after every crash (10 s, 1 min, 10 min) and then stop with an explanation.

## 5. Abuse

| Danger | What prevents it | What notices it | What happens |
| --- | --- | --- | --- |
| Mining | Sleeping apps, processor time per day, one app per user, no graphics cards, known pool ports closed | Processor at its limit for 10 minutes without requests | App stops, the owner sees why, second time a person decides |
| Spam by email | Ports 25, 465, 587 and 2525 closed for everybody | Attempts are counted | Warning, then block |
| Spam through Telegram | Only the user's own bot token, connections limited | Many `sendMessage` calls to many chats, complaints | App stops, a person decides |
| Attacks on others | All outgoing traffic goes through one proxy: only HTTP(S), no private, loopback, link-local or metadata addresses (the rules of `src/features/lab/http.ts`), no raw sockets, no UDP | Many different addresses, many errors | App stops at once |
| Open proxies, tunnels, torrents | Same proxy, traffic per month, incoming only HTTP | Traffic pattern | App stops |
| Phishing and stolen data | Other domain than the platform, `noindex`, report link, reserved words in names, the page check that static sites already have | Reports, automatic check of the answers for password and card fields | Taken down by an administrator, kept as evidence for 30 days |
| Many accounts | Verified email, slow sign-up per network address, apps only after the first finished lesson level | Same code hash in many accounts | All of them wait for a person |
| Breaking out of the sandbox | Section 3, updates of gVisor and the system within 7 days, urgent ones within a day | Canary files, unexpected processes on the host | The machine is thrown away and rebuilt, keys on it are replaced |
| Harm to children | No chat features for apps, parent's consent under 16 before an app gets a public address | Reports | Child safety process: hide first, look second |

One switch turns off all user code at once ("panic button"). It has to work without the platform.

Every stop tells the owner in simple Uzbek what happened and how to fix it. Most of these are honest
mistakes (an endless loop looks like mining), so the first time is never a punishment.

## 6. Parts to build

```
phone ── platform (Next.js) ── queue ── builder (sandbox, no secrets) ── image store
                                 │
visitor / Telegram / lab ── gateway ── worker machines (gVisor) ── outgoing proxy ── internet
```

- **Gateway**: finds the app by its host name, wakes it, holds the request, applies limits.
- **Worker agent**: starts and stops sandboxes, reports usage. It only takes signed orders and has no
  way into the platform database.
- **Outgoing proxy**: the only way out.
- The Payment Lab already treats every user server as a public address, so it needs no change.

## 7. Cost per month

### Formula

```
awake apps  = users x 20% with an app x 25% awake at the busiest moment
memory      = awake apps x (128 MB limit + 32 MB for the sandbox)
machines    = round up(memory / (75% of the memory of one machine)) + 1 spare (from 1,000 users)
month       = 744 hours x price per hour
```

The shares, the 32 MB and the 75% are *assumptions*. "Users" are registered users.

### Prices used

Linux with a public IPv4 address, Lightsail, Frankfurt, USD per hour: 2 GB 0.01612, 4 GB 0.03225,
8 GB 0.05913, 32 GB 0.22043. PostgreSQL 2 GB 0.04032, 4 GB with a standby copy 0.16129. Load balancer 0.0242.
Object storage 5 GB 1.00, 100 GB 3.00, 250 GB 5.00 a month and 0.0245 per GB above. Snapshots 0.05 per GB.

### Result

| Part | 100 users | 1,000 users | 10,000 users |
| --- | --- | --- | --- |
| Awake apps / memory they need | 5 / 0.8 GB | 50 / 7.8 GB | 500 / 78 GB |
| Machines for user code | 1 x 2 GB: $12 | 3 x 8 GB: $132 | 5 x 32 GB: $820 |
| Builder | same machine | the spare one | 8 GB: $44 |
| Gateway and outgoing proxy | same machine | 2 GB: $12 | 2 x 4 GB: $48 |
| Platform (this app) | 2 GB: $12 | 4 GB: $24 | 2 x 8 GB and balancer: $106 |
| Database | SQLite or PostgreSQL on the same machine | $30 | $120 |
| Monitoring | included | included | 4 GB: $24 |
| Files of sites and apps | $1 | $3 | $9 |
| Backups | $1 | $3 | $10 |
| **Sum** | **$26** | **$204** | **$1,181** |
| **With 15% reserve** | **about $30** | **about $235** | **about $1,360** |
| Per registered user | $0.30 | $0.24 | $0.14 |

If apps never slept, user code alone would need 3 x 2 GB ($36), 7 x 8 GB ($308) and 15 x 32 GB
($2,460). Sleeping is what makes this affordable.

Not included: taxes, domains, sending email, the AI mentor (it has its own monthly cap), traffic above
what the machines include (the included amounts were not checked), and people's time. At 10,000 users
somebody has to look at reports every day; that will cost more than the machines.

### What changes the result most

- Share of users with an app: 40% instead of 20% doubles the machines for user code.
- Awake share: 50% instead of 25% doubles them too.
- 256 MB instead of 128 MB: +80%.
- Another provider may be cheaper. Compare only after gVisor has been tested there.

## 8. Order of work

1. **Decide with a lawyer**: rules for running code of minors, consent text, what is kept as evidence,
   and whether the provider's rules allow code of third parties. Not checked yet.
2. **Closed test, 20 people**, one worker machine, Python and Node.js bots, everything by invitation.
   Measure: real memory with the sandbox, wake-up time, awake share, how often limits are hit.
3. **Attack it ourselves**: a test suite that tries to mine, scan the network, read the metadata
   address, fill the disk, fork without end, read a neighbour, keep a stolen token. All of it runs
   automatically before every release of the worker.
4. **Open for people who finished level 2** of the growth path, 100 apps at most.
5. **Open for everybody** when a month has passed without a serious incident, the panic button was
   tried, and the money for six months is there.

Stop and think again if: a sandbox is broken once, more than 2% of apps are stopped for abuse, or
reports wait longer than a day.

## 9. Sources

- AWS price list for Lightsail: `https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonLightsail/current/index.json`
  (version 20261207220356, region `eu-central-1`).
- gVisor, platforms and security model: `g3doc/architecture_guide/platforms.md` and `security.md` in
  `github.com/google/gvisor`.
- Firecracker: `SPECIFICATION.md` and `docs/getting-started.md` in
  `github.com/firecracker-microvm/firecracker`.
