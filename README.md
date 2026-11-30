# NovaShop Security Lab

An interactive, self-contained cybersecurity training platform in the style of
OWASP Juice Shop / CTF challenges. Learners work through a **linear five-step**
scenario against a fake e-commerce site ("NovaShop"), exploiting a real
vulnerability at each step, capturing a dynamic `FLAG{...}`, and then studying
the **secure-coding remediation** side by side with the vulnerable code.

Turkish training content: [docs/egitim/](docs/egitim/README.md).

Solution book (step-by-step walkthrough): [Türkçe](docs/solution-book/tr.md) · [English](docs/solution-book/en.md) · [Deutsch](docs/solution-book/de.md) · [PDF](docs/solution-book/NovaShop-Security-Lab-Cozum-Kitabi.pdf)

## Live demo (GitHub Pages)

A static build is deployed automatically on every push to `master`:

- **Security lab (in-browser demo):** https://smyrna-pergamum.github.io/NovaShop-Security-Lab/
- **100% shop (storefront only):** https://smyrna-pergamum.github.io/NovaShop-Security-Lab/shop.html

The hosted version runs the **in-browser simulation** (`web/demo.js`) — it teaches
the same five steps with no backend. The full vulnerable stack only runs via Docker
or `npm run lab` (see below).

## The five steps

| # | Challenge | Vulnerability class |
|---|-----------|---------------------|
| 1 | The forgotten backup | Security misconfiguration (`robots.txt` → `/backup-config/.env.bak`) |
| 2 | An open door | SQL injection — login bypass (`' OR 1=1 --`) |
| 3 | The weak vault | Brute force — no rate limit / lockout / CAPTCHA |
| 4 | A review with a surprise | Stored XSS → a headless "virtual admin" leaks its cookie |
| 5 | Behind the catalogue | UNION-based SQL injection (`master_secrets`) |

Progress is **sequential and server-enforced**: the scoring engine only accepts a
step's flag after it has observed the matching exploit, so a later step's flag
cannot be submitted early.

## Architecture

Containerised microservices, so the vulnerable app can never touch the host or the
training state:

| Service | Port | Role |
|---------|------|------|
| **gateway** | 4100 | Public entry: serves the built UI, proxies an allowlist of `/lab/*` (engine) and `/api/v1/*`, `/robots.txt`, `/backup-config` (target) |
| **engine** | 4101 | Owns flags, hints, score, progress and the idle timer — independent of the vulnerable app |
| **target** | 4102 | Intentionally vulnerable REST API with a SQLite DB (`users`, `products`, `reviews`, `master_secrets`) |
| **bot** | — | Headless Chromium (Playwright) that opens the review moderation page every 10 s, triggering stored XSS |

The React UI is a two-panel layout: the **NovaShop storefront (~70%)** with a
simulated address bar on the left, and the **training assistant (~30%)** —
progress map, mission card, tiered hints, score, timer and Reset Lab — on the right.

The storefront is a realistic shop: a **100-product catalogue** across 9 categories
with search, price filtering, sorting, favourites and pagination. Its look is inspired
by the Journal storefront theme — a deep-navy masthead, yellow calls to action and a
cool-gray canvas. Product photos are **royalty-free Unsplash images** (Unsplash
License, no attribution required) matched to each product by keyword, with a
per-category fallback and an offline/CSP-safe SVG placeholder so no image is ever broken.

## Quick start

### Docker (full lab, recommended)

```bash
docker compose up --build
# open http://localhost:4100
```

Each container is hardened per the spec: **0.5 CPU / 512 MB RAM**, non-root user,
read-only filesystem, dropped capabilities, and an **internal network with no
outbound internet access**. Only the gateway is published, and only on
`127.0.0.1`. The engine wipes its session and exits after **30 idle minutes**,
and the other services follow it, stopping the instance.

Many learners at once — one isolated instance (own network, own key, own port) each:

```bash
npm run instance -- start 4100   # start an instance on a port
npm run instance -- list         # list running instances
npm run instance -- reap         # remove instances idle-stopped by the engine
npm run instance -- stop novashop-xxxxxxxx
```

### Local (no Docker)

```bash
npm install
npm run lab          # builds the UI and starts engine + target + gateway + bot
# open http://127.0.0.1:4100
```

If Chromium is missing for the bot (step 4), install it once: `npx playwright install chromium`.

### Storefront only (100% shop)

A separate build with **no training panel** — the full NovaShop storefront on its own
(all 100 products, navy announcement bar, scrolling free-shipping ticker and navy
footer). Locally it is at **`/shop`** (e.g. http://127.0.0.1:4100/shop); when deployed
it is `shop.html`. Source: `web/shop.jsx` / `web/shop.html`.

### Static demo & GitHub Pages

When no gateway is present (static hosting from `dist/`), the UI runs an
**in-browser simulation** (`web/demo.js`) that teaches the same five steps with no
vulnerable backend. Build the static site with `npm run build`; for a sub-path host
like GitHub Pages use `PAGES=1 node scripts/build.mjs` (emits relative asset refs,
a `404.html` fallback and `.nojekyll`). The `.github/workflows/pages.yml` workflow
does this automatically on every push to `master`.

## Testing

```bash
npm test             # platform protections, scoring, idle, and the demo simulation
npm run test:e2e     # E2E exploit suite: all 5 steps solvable, in order, via the gateway
npm run test:ui      # Playwright: a learner solves all 5 steps through the real UI
npm run test:all     # everything
```

The exploit suite is the acceptance gate (spec 6.2): it fails if any step becomes
unsolvable or if the sequence guard regresses.

## Project layout

```
server/        gateway, engine, target, bot, shop-db, shared helpers
web/           React UI (components/, lib/), the demo simulation, i18n (6 languages)
scripts/       build, local session launcher, per-learner instance manager
tests/         integration, exploit E2E, UI E2E, demo, shared stack helper
docs/egitim/   Turkish task text, hints and remediation for each step
```

## Security warning

This project contains **intentionally vulnerable** endpoints with synthetic data,
for education only. **Never deploy it to production or expose it to the public
internet.** Run it only on localhost or an isolated lab network, and use the
techniques only here or on systems you are explicitly authorised to test.

## Repository

https://github.com/smyrna-pergamum/NovaShop-Security-Lab
