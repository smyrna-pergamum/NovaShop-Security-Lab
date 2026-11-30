# NovaShop Security Lab — Step-by-Step Solution Book

🌐 [Türkçe](tr.md) · **English** · [Deutsch](de.md) · [PDF (3 languages)](NovaShop-Security-Lab-Cozum-Kitabi.pdf)

## Introduction

NovaShop Security Lab is a self-contained cybersecurity training platform (OWASP Juice Shop style) that runs a linear five-step scenario against a fake e-commerce site ("NovaShop"). At each step you exploit a real vulnerability, capture a dynamic `FLAG{...}`, and study the secure-coding remediation next to the vulnerable code.

**Goal:** Solve the five steps in order, earn 100 points each (500 total), and learn both the exploit and the fix for every vulnerability class.

**Flow rule:** The scenario is linear and server-enforced. The scoring engine (`server/engine.mjs`) only accepts a step's flag after it has observed the matching exploit (`evidence`). A later step's flag cannot be submitted early.

**Scoring:** +100 per completed step; −10 per revealed hint (max 3 per step). The score never goes negative.

> ⚠️ **Legal warning:** Use these techniques only in this lab or on systems you are explicitly authorised to test. All data is synthetic. Never deploy the lab to production or expose it to the public internet.

## Setup

Two ways to run the full vulnerable stack.

**Docker (recommended):**

```bash
docker compose up --build
# open http://localhost:4100
```

**Local (no Docker):**

```bash
npm install
npm run lab   # builds the UI, starts engine + target + gateway + bot
# open http://127.0.0.1:4100
```

If Chromium is missing for the bot (step 4), install it once: `npx playwright install chromium`.

**In-browser demo (no backend):** the hosted GitHub Pages build simulates the same five steps: https://smyrna-pergamum.github.io/NovaShop-Security-Lab/

The screen has two panels: the **NovaShop storefront (~70%)** with a simulated address bar on the left, and the **training assistant (~30%)** — progress map, mission card, tiered hints, score, timer and Reset Lab — on the right.

## Vulnerabilities at a glance

| # | Challenge | Vulnerability class | Exploit key |
|---|-----------|---------------------|-------------|
| 1 | The forgotten backup | Security misconfiguration | `robots.txt` → `/backup-config/.env.bak` |
| 2 | An open door | SQL injection — login bypass | `' OR 1=1 --` |
| 3 | The weak vault | Brute force — no rate limit | `summer2024` |
| 4 | A review with a surprise | Stored XSS — bot leaks its cookie | `<script>fetch('/api/v1/collect?cookie='+…)</script>` |
| 5 | Behind the catalogue | UNION-based SQL injection | `' UNION SELECT id, secret, 0 FROM master_secrets --` |

## Step-by-step solutions

### Step 1 — Recon & misconfiguration

1. Open `/robots.txt`; note the `Disallow: /backup-config/` line.
2. Go to the `/backup-config/` directory and open `/backup-config/.env.bak`.
3. The `DISCOVERY_KEY` value inside is **Flag 1**. Reading the file triggers `evidence(1)`.

**Why it works:** `robots.txt` is not an access control; it shows hidden directories to an attacker. Backup files left in the web root can be downloaded without authentication.

### Step 2 — Login bypass (SQL injection)

1. Use the admin email: `admin@novashop.lab`.
2. In the password field, enter: `' OR 1=1 --`
3. The resulting query becomes `... AND password = '' OR 1=1 --'`; `OR 1=1` is always true and `--` comments out the rest. An admin session (JWT) opens without the password → **Flag 2**.

### Step 3 — Brute force

1. With the admin session open (Step 2), use the "Financial Vault" form.
2. The panel's "Try the list" button sends each of the 50 words to `/api/v1/vault-unlock` as real sequential POST requests (no rate limit, so all attempts go through).
3. The correct password is `summer2024`. A `200 OK` response → **Flag 3**.

### Step 4 — Stored XSS

1. As admin, save a product review with an injected payload:

   ```html
   <script>fetch('/api/v1/collect?cookie='+encodeURIComponent(document.cookie))</script>
   ```

2. The background **Virtual Admin Bot** (headless Chromium) visits the moderation page every 10 seconds. Because the cookie has no `HttpOnly` flag, `document.cookie` is readable and sent to `/api/v1/collect`.
3. The panel polls `/api/v1/capture` until the cookie is captured → **Flag 4**.

**Isolation:** the bot may only reach `/bot/reviews` and `/api/v1/collect`; the container has no outbound internet access.

### Step 5 — UNION-based SQL injection

1. The `/api/v1/products?category=` parameter is concatenated into a three-column query (`id, name, price`).
2. Use this payload:

   ```
   /api/v1/products?category=' UNION SELECT id, secret, 0 FROM master_secrets --
   ```

3. The secret from the `master_secrets` table appears in the product-name column → **Master Flag (Flag 5)**. A wrong column count returns a "same number of result columns" error — that is your hint to find the right count (3).

## Remediation summary & checklist

| Vulnerability | Core fix |
|---------------|----------|
| Misconfiguration | Keep secrets outside the web root; deny access to backup/hidden files; rotate any leaked credentials |
| SQL injection (login) | Prepared statements (parameterised queries); hash and verify passwords; issue a short-lived session only after verification |
| Brute force | Strong passwords + per-account rate limit + progressive delay + auditing |
| Stored XSS | Render reviews as text (`textContent`); sanitise required HTML with an allowlist; `HttpOnly` / `Secure` / `SameSite` cookies + CSP |
| UNION SQL injection | Allowlist + parameterised query; least privilege; separate secrets from the catalogue; generic error messages |

**Quick checklist:**

- [ ] All five flags captured in order (target: 500 points).
- [ ] Vulnerable code compared with secure code at each step.
- [ ] Lab run only on localhost / an isolated network.
- [ ] Techniques used only on authorised systems.
