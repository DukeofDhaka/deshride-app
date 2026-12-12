// Shared helpers for the two-phone end-to-end test (see e2e/README.md).
const { chromium } = require('playwright');

const BASE = process.env.E2E_URL || 'http://localhost:5173';
const SHOTS = process.env.E2E_SHOTS || require('path').join(__dirname, 'screenshots');

async function phone(browser, name) {
  // Each phone is its own browser profile: own storage, own sign-in.
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    timezoneId: 'Asia/Dhaka',
    locale: 'en-US'
  });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/favicon|ERR_INTERNET_DISCONNECTED/.test(m.text())) page.errors.push(m.text());
  });
  page.who = name;
  // English UI, so the test reads the same labels a reviewer would.
  await page.addInitScript(() => localStorage.setItem('deshride.lang.v1', 'en'));
  return page;
}

let shot = 0;
async function snap(page, label) {
  shot += 1;
  const file = `${SHOTS}/${String(shot).padStart(2, '0')}-${page.who}-${label}.png`;
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function go(page, path) {
  await page.goto(BASE + path);
  await page.waitForLoadState('networkidle').catch(() => {});
}

// Waits until `check` passes, re-reading the page; used for live updates
// arriving from the other phone.
async function until(page, what, check, timeout = 20000) {
  const start = Date.now();
  for (;;) {
    try {
      if (await check()) return;
    } catch {}
    if (Date.now() - start > timeout) {
      await snap(page, 'FAILED-' + what.replace(/\W+/g, '-'));
      const state = await page.evaluate(() => localStorage.getItem('deshride.profile.v1')).catch(() => null);
      console.log(`  ${page.who} profile on this phone: ${state}`);
      if (page.errors.length) console.log(`  ${page.who} errors: ${page.errors.join(' | ')}`);
      throw new Error(`${page.who}: timed out waiting for ${what}`);
    }
    await page.waitForTimeout(400);
  }
}

async function pickPlace(page, inputLocator, query) {
  await inputLocator.click();
  await inputLocator.fill(query);
  const option = page.locator('.pick-list li button:not(.pick-list__locate)').first();
  await option.waitFor({ timeout: 5000 });
  await option.click();
}

// Admin actions and clock changes go straight to the database, the way the
// DeshRide team would run them from the Supabase SQL Editor.
const DB_URL = process.env.E2E_DB_URL || 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
function sql(query) {
  return require('child_process')
    .execFileSync('psql', [DB_URL, '-X', '-At', '-v', 'ON_ERROR_STOP=1', '-c', query], { encoding: 'utf8' })
    .trim();
}

module.exports = { chromium, BASE, SHOTS, phone, snap, go, until, pickPlace, sql };
