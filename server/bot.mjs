// "Virtual admin" bot: a headless Chromium that opens the review moderation
// page every 10 seconds, so a stored XSS payload actually executes (step 4).
//
// Containment: the browser may only load the moderation page and the lab's
// own /api/v1/collect endpoint. Every other request is aborted, so a payload
// cannot reach internal routes or anything outside the lab.
import {chromium} from 'playwright';
import {secret, followEngine} from './common.mjs';

const origin = process.env.TARGET_URL || 'http://target:4102';
const engineUrl = process.env.ENGINE_URL || 'http://engine:4101';
const INTERVAL_MS = Number(process.env.BOT_INTERVAL_MS || 10000);
const ALLOWED_PATHS = new Set(['/bot/reviews', '/api/v1/collect']);

let browser;
try {
  browser = await chromium.launch({headless: true, args: ['--disable-dev-shm-usage', '--no-first-run']});
} catch (error) {
  console.error(`[bot] Chromium unavailable, step 4 cannot be solved: ${error.message}`);
  process.exit(1);
}

const allowed = requestUrl => {
  try {
    const url = new URL(requestUrl);
    return url.origin === origin && ALLOWED_PATHS.has(url.pathname);
  } catch {
    return false;
  }
};

async function visit() {
  const context = await browser.newContext({extraHTTPHeaders: {'x-internal-key': secret}, serviceWorkers: 'block'});
  try {
    await context.route('**/*', route => (allowed(route.request().url()) ? route.continue() : route.abort()));
    const page = await context.newPage();
    page.on('dialog', dialog => dialog.dismiss().catch(() => {}));
    await page.goto(origin + '/bot/reviews', {waitUntil: 'load', timeout: 5000});
    await page.waitForTimeout(1500); // give async payloads (fetch, img) time to fire
  } catch (error) {
    console.log(`[bot] visit skipped: ${error.message.split('\n')[0]}`);
  } finally {
    await context.close().catch(() => {});
  }
}

let busy = false;
async function tick() {
  if (busy) return;
  busy = true;
  await visit();
  busy = false;
}

console.log(`[bot] visiting ${origin}/bot/reviews every ${INTERVAL_MS / 1000}s`);
await tick();
setInterval(tick, INTERVAL_MS);
followEngine(engineUrl, 'bot');

async function stop() {
  await browser?.close().catch(() => {});
  process.exit(0);
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
