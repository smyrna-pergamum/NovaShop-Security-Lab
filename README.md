# NovaShop Security Lab

An interactive cybersecurity training platform built in the style of OWASP Juice Shop / CTF challenges. The lab guides learners through a 5-step exploit scenario with defensive remediation for each step.

## What this is

NovaShop Security Lab is a deliberately vulnerable e-commerce simulation. It exposes common web vulnerabilities (SQL injection, XSS, broken access control, insecure configuration) and teaches how to find, exploit, and remediate them step by step.

## Architecture

| Service | Port | Role |
|---------|------|------|
| gateway | 4100 | Public entry point; proxies `/lab/*` to engine and `/api/v1/*`, `/robots.txt`, `/backup-config` to target |
| engine  | 4101 | Holds lab state, flags, scoring (`DATA_DIR/state.json`) |
| target  | 4102 | Intentionally vulnerable backend with SQLite DB (users, products, reviews, master_secrets) |
| bot     | —    | Playwright-driven visitor that reviews `/bot/reviews` every 10s (simulates XSS victim) |

## Quick start (local)

```bash
# install dependencies
npm install

# build the frontend bundle
npm run build

# start the full lab stack (gateway, engine, target, bot)
npm run lab
```

Open **http://127.0.0.1:4100** in your browser.

The lab defaults to English. Set `NOVASHOP_LANG=en` (or leave unset) for English; `NOVASHOP_LANG=tr` for Turkish.

## Testing

```bash
# run the integration test suite (spawns engine/target/gateway on free ports)
npm test

# docker-based e2e smoke test (requires docker compose)
docker compose up --build -d
npm run test:docker
docker compose down
```

## Docker

```bash
docker compose up --build
```

Then visit http://localhost:4100.

## Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `INTERNAL_KEY` | `local-test-only` | Key required for `/lab/*` admin endpoints |
| `DATA_DIR` | `<repo>/.sessions` | Directory for lab state JSON |
| `PORT` | `4100` | Gateway listen port |
| `ENGINE_URL` | `http://127.0.0.1:4101` | Engine service URL |
| `TARGET_URL` | `http://127.0.0.1:4102` | Target service URL |

## Security warning

This project contains intentionally vulnerable endpoints for educational purposes. **Do not deploy to production or expose to the public internet.** Run it only on localhost or an isolated network.

## Repository

https://github.com/smyrna-pergamum/NovaShop-Security-Lab
