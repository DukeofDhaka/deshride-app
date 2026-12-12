// A phone opens DeshRide with no connection to the server (weak signal, the
// server unreachable). It must show no made-up demo drivers, keep what the
// person does in its outbox, and send it once the connection is back.
const assert = require('assert');
const { chromium, phone, snap, go, until, sql } = require('./lib.cjs');

const log = (...a) => console.log('  ✓', ...a);

(async () => {
  const browser = await chromium.launch();
  const p = await phone(browser, 'offline');
  // Every request to the backend fails, as with no signal.
  const backend = /127\.0\.0\.1:54321|supabase\.co/;
  await p.route(backend, (route) => route.abort('internetdisconnected'));

  console.log('Opening the app with the server unreachable');
  await go(p, '/');
  await p.waitForTimeout(5000);
  const home = await p.locator('main').innerText();
  assert(!/\(demo\)|Tanim Rahman|Mahira Chowdhury|Rafiq Islam/.test(home), 'demo drivers shown on a real phone');
  log('no demo drivers shown');
  assert(/offline|অফলাইন/i.test(await p.locator('body').innerText()), 'offline banner shown');
  await snap(p, 'offline-home');
  log('offline banner shown');

  await go(p, '/signup');
  await p.fill('#signup-name', 'Offline Rider');
  await p.fill('#signup-phone', '01611223344');
  await p.click('button[type=submit]');
  const code = (await p.locator('.banner--info').innerText()).match(/\d{6}/)[0];
  await p.fill('#signup-code', code);
  await p.click('button[type=submit]');
  await p.waitForURL(/welcome=/);
  const waiting = await p.evaluate(() => JSON.parse(localStorage.getItem('deshride.outbox.v1') || '[]').length);
  assert(waiting >= 1, 'sign-up kept in the outbox');
  log(`sign-up kept on the phone (${waiting} waiting)`);

  console.log('Connection comes back');
  await p.unroute(backend);
  await p.evaluate(() => window.dispatchEvent(new Event('online')));
  await until(p, 'outbox sent', async () =>
    (await p.evaluate(() => JSON.parse(localStorage.getItem('deshride.outbox.v1') || '[]').length)) === 0, 90000);
  const id = await p.evaluate(() => JSON.parse(localStorage.getItem('deshride.profile.v1')).id);
  await until(p, 'profile on server', async () => sql(`select name from public.profiles where id = '${id}'`) === 'Offline Rider', 30000);
  log('sign-up reached the server once back online');
  const name = await p.evaluate(() => JSON.parse(localStorage.getItem('deshride.profile.v1')).name);
  assert.equal(name, 'Offline Rider', 'name kept on the phone after the first pull');
  log('name still on the phone after syncing');

  console.log('\nOFFLINE START CHECKS PASSED');
  await browser.close();
})().catch((e) => {
  console.error('\nFAILED:', e.message);
  process.exit(1);
});
