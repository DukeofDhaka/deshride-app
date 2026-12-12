// Two-phone end-to-end test: a driver and a rider, each in their own browser
// profile, against a real Supabase backend (see e2e/README.md).
//
//   driver: sign up → post a ride → driver profile → "ID check in progress"
//   rider:  can't see the ride until DeshRide approves the driver
//   admin:  approves the driver (SQL Editor) → driver is told, ride is live
//   rider:  sign up → search → open ride → request a seat
//   driver: sees the request live → accepts
//   rider:  sees "confirmed" live → chats (a phone number gets hidden)
//   driver: replies → can't complete before departure → completes after
//   rider:  rates the driver;  driver: rates the passenger
//   both:   notifications arrived;  a second rider is declined;
//           the driver cancels a ride and its rider is told
const assert = require('assert');
const { chromium, phone, snap, go, until, pickPlace, sql } = require('./lib.cjs');

const log = (...a) => console.log('  ✓', ...a);

async function signUp(page, name, number) {
  await go(page, '/signup');
  await page.fill('#signup-name', name);
  await page.fill('#signup-phone', number);
  await page.click('button[type=submit]');
  const code = (await page.locator('.banner--info').innerText()).match(/\d{6}/)?.[0];
  assert(code, 'sign-up code shown');
  await page.fill('#signup-code', code);
  await page.click('button[type=submit]');
  await page.waitForURL(/welcome=/);
}

function tomorrowKey(days = 1) {
  const d = new Date(Date.now() + days * 86400000 + 6 * 3600000); // Dhaka is UTC+6
  return d.toISOString().slice(0, 10);
}

async function postRide(page, { from, to, days, time, seats, price, note }) {
  await go(page, '/post');
  const pickers = page.locator('.field__control input.field__input');
  await pickPlace(page, pickers.nth(0), from);
  await pickPlace(page, pickers.nth(1), to);
  await page.fill('#post-date', tomorrowKey(days));
  await page.fill('#post-time', time);
  await page.selectOption('#post-seats', String(seats));
  await page.fill('#post-price', String(price));
  await page.fill('#post-car', 'Toyota Axio · Blue');
  if (note) await page.fill('#post-note', note);
  await page.click('form.post-form button[type=submit], form button[type=submit] >> text=/Post ride/');
}

(async () => {
  const browser = await chromium.launch();
  const driver = await phone(browser, 'driver');
  const rider = await phone(browser, 'rider');
  const rider2 = await phone(browser, 'rider2');

  // ---------------------------------------------------------------- driver
  console.log('Driver posts a ride');
  await signUp(driver, 'Karim Uddin', '01712345678');
  log('driver signed up');
  await postRide(driver, { from: 'Dhaka', to: 'Rajshahi', days: 1, time: '07:30', seats: 3, price: 1400, note: 'Call me on 01712345678' });
  // First ride: the driver profile comes before the ride goes live.
  await driver.waitForURL(/driver-onboarding/);
  await driver.fill('#ob-owner-nid', '1234567890');
  await driver.fill('#ob-plate', 'Dhaka Metro GA 11-2233');
  await driver.fill('#ob-color', 'Blue');
  await snap(driver, 'onboarding');
  await driver.click('form.post-form button[type=submit]');
  await driver.waitForURL(/\/ride\/.+posted=1/);
  const rideUrl = new URL(driver.url());
  const rideId = rideUrl.pathname.split('/').pop();
  await snap(driver, 'ride-posted');
  const noteText = await driver.locator('main').innerText();
  assert(!noteText.includes('01712345678'), 'phone number in the ride note is hidden');
  log('ride posted, number in note hidden:', rideId);
  await until(driver, 'ID check notice', async () => /ID check in progress/.test(await driver.locator('main').innerText()));
  log('driver is told their ID is being checked');
  assert.equal(await driver.locator('.verified-tick').count(), 0, 'no verified tick before the ID check');
  log('no verified tick before approval');

  // ---------------------------------------------------------------- review
  console.log('Riders only see the ride once DeshRide approves the driver');
  await signUp(rider, 'Nusrat Jahan', '01812345678');
  log('rider signed up');
  await go(rider, `/ride/${rideId}`);
  await rider.waitForTimeout(1500);
  assert(!(await rider.locator('#book').count()), 'unreviewed ride must not be bookable');
  log('rider cannot see the unreviewed ride');
  const driverId = sql(`select id from app.driver_review_queue where name = 'Karim Uddin' limit 1`);
  assert(driverId, 'driver is in the review queue');
  console.log('    admin:', sql(`select app.review_driver('${driverId}', true)`));
  await go(driver, '/notifications');
  await until(driver, 'approval notification', async () => /approved/i.test(await driver.locator('main').innerText()), 30000);
  await snap(driver, 'approved');
  log('driver is told they are approved');

  // ---------------------------------------------------------------- rider
  console.log('Rider finds and requests the ride');
  await go(rider, '/');
  const homePickers = rider.locator('.field__control input.field__input');
  await pickPlace(rider, homePickers.nth(0), 'Dhaka');
  await pickPlace(rider, homePickers.nth(1), 'Rajshahi');
  await rider.fill('input[type=date]', tomorrowKey(1));
  await rider.click('button[type=submit]');
  await rider.waitForURL(/results/);
  await until(rider, 'driver ride in results', async () => (await rider.locator(`a[href*="${rideId}"]`).count()) > 0);
  await snap(rider, 'results');
  log('ride shows in search results');
  await rider.locator(`a[href*="${rideId}"]`).first().click();
  await rider.waitForURL(new RegExp(rideId));
  await rider.selectOption('#req-seats', '2');
  await rider.fill('#req-msg', 'Two of us, one small bag each.');
  await snap(rider, 'ride-page');
  await rider.click('#book button[type=submit]');
  await until(rider, 'request sent', async () => /pending|waiting|sent/i.test(await rider.locator('main').innerText()));
  await snap(rider, 'requested');
  log('rider requested 2 seats');

  // ---------------------------------------------------------------- accept
  console.log('Driver accepts, live');
  await go(driver, '/rides');
  await until(driver, 'request appears', async () => (await driver.getByRole('button', { name: 'Accept' }).count()) > 0);
  await snap(driver, 'request-arrived');
  await driver.getByRole('button', { name: 'Accept' }).first().click();
  await until(driver, 'accepted', async () => (await driver.getByRole('link', { name: 'Message' }).count()) > 0);
  log('driver accepted');
  // The rider's screen updates on its own (Realtime), no reload.
  await until(rider, 'rider sees confirmation', async () => /confirmed/i.test(await rider.locator('main').innerText()), 30000);
  await snap(rider, 'confirmed');
  log('rider sees the seat confirmed without reloading');

  // ---------------------------------------------------------------- chat
  console.log('Chat both ways');
  const bookingId = (await driver.getByRole('link', { name: 'Message' }).first().getAttribute('href')).split('/').pop();
  await go(rider, `/chat/${bookingId}`);
  await rider.locator('textarea, input[type=text]').last().fill('Hi! My number is 01812345678, where exactly is pickup?');
  await rider.keyboard.press('Enter');
  await until(rider, 'rider message shows', async () => /HIDDEN|hidden/.test(await rider.locator('main').innerText()));
  await snap(rider, 'chat-hidden-number');
  log('rider message sent, number hidden');
  await go(driver, `/chat/${bookingId}`);
  await until(driver, 'driver gets message', async () => /where exactly is pickup/.test(await driver.locator('main').innerText()));
  assert(!(await driver.locator('main').innerText()).includes('01812345678'), 'driver never sees the number');
  await driver.locator('textarea, input[type=text]').last().fill('Kalabagan bus stand, gate 2 at 7:20.');
  await driver.keyboard.press('Enter');
  await until(rider, 'rider gets reply live', async () => /gate 2 at 7:20/.test(await rider.locator('main').innerText()), 30000);
  await snap(rider, 'chat-reply');
  log('driver reply reached rider live');

  // ---------------------------------------------------------------- decline
  console.log('A second rider is declined');
  await signUp(rider2, 'Second Rider', '01912345678');
  await go(rider2, `/ride/${rideId}`);
  await rider2.click('#book button[type=submit]');
  await until(rider2, 'request sent', async () => /pending|waiting|sent/i.test(await rider2.locator('main').innerText()));
  await go(driver, '/rides');
  await until(driver, 'second request', async () => (await driver.getByRole('button', { name: 'Decline' }).count()) > 0);
  await driver.getByRole('button', { name: 'Decline' }).first().click();
  await until(rider2, 'rider2 sees decline', async () => /declined|can't take you|Not accepted/i.test(await rider2.locator('main').innerText()), 30000);
  log('second rider declined and told');

  // ---------------------------------------------------------------- complete
  console.log('Trip completes and both rate');
  await go(driver, '/rides');
  const complete = driver.getByRole('button', { name: /complete/i });
  await until(driver, 'not yet departed note', async () => /once it has left/.test(await driver.locator('main').innerText()));
  assert.equal(await complete.count(), 0, 'no complete button before departure');
  log('driver cannot complete before departure');
  // Move the trip into the past, as if the day of travel had come.
  sql(`update public.rides set departure = now() - interval '6 hours' where id = '${rideId}'`);
  await driver.waitForTimeout(1500);
  await go(driver, '/rides');
  await until(driver, 'complete button', async () => (await complete.count()) > 0);
  await snap(driver, 'before-complete');
  await complete.first().click();
  await until(driver, 'rate passenger prompt', async () => /rate/i.test(await driver.locator('main').innerText()));
  log('driver completed the trip');
  await go(rider, `/booking/${bookingId}`);
  await until(rider, 'rider can rate', async () => (await rider.locator('.star-picker button, [aria-label*="star" i]').count()) > 0, 30000);
  await snap(rider, 'rate-driver');
  await rider.locator('.star-picker button, [aria-label*="star" i]').nth(4).click();
  await until(rider, 'rated', async () => /thank|rated|completed/i.test(await rider.locator('main').innerText()));
  await snap(rider, 'rated');
  log('rider rated the driver');
  await go(driver, '/rides');
  const driverStars = driver.locator('.star-picker button, [aria-label*="star" i]');
  await until(driver, 'driver star picker', async () => (await driverStars.count()) > 0);
  await driverStars.nth(4).click();
  await until(driver, 'driver rated', async () => /You rated|rated/i.test(await driver.locator('main').innerText()));
  log('driver rated the passenger');

  // ---------------------------------------------------------------- cancel
  console.log('Driver cancels a ride with a booked rider');
  await postRide(driver, { from: 'Dhaka', to: 'Sylhet', days: 3, time: '08:00', seats: 2, price: 1200 });
  await driver.waitForURL(/\/ride\//);
  const ride2 = new URL(driver.url()).pathname.split('/').pop();
  await go(rider, `/ride/${ride2}`);
  await until(rider, 'ride2 loads', async () => (await rider.locator('#book button[type=submit]').count()) > 0);
  await rider.click('#book button[type=submit]');
  await go(driver, '/rides');
  await until(driver, 'ride2 request', async () => (await driver.getByRole('button', { name: 'Accept' }).count()) > 0);
  await driver.getByRole('button', { name: 'Accept' }).first().click();
  await driver.waitForTimeout(1500);
  await go(driver, '/rides?tab=driving');
  const card = driver.locator('.manage-card', { hasText: 'Sylhet' });
  await until(driver, 'cancel ride button', async () => (await card.getByRole('button', { name: 'Cancel ride' }).count()) > 0);
  await card.getByRole('button', { name: 'Cancel ride' }).click();
  await until(driver, 'cancel confirmation', async () => /1 confirmed passenger/.test(await card.innerText()));
  await snap(driver, 'cancel-confirm');
  await card.getByRole('button', { name: 'Yes, cancel it' }).click();
  log('driver confirmed the cancellation');
  await go(rider, '/notifications');
  await until(rider, 'cancel notification', async () => /cancel/i.test(await rider.locator('main').innerText()), 30000);
  await snap(rider, 'notifications');
  log('rider was told the ride was cancelled');

  for (const p of [driver, rider, rider2]) {
    const real = p.errors.filter((e) => !/Failed to load resource/.test(e));
    if (real.length) console.log(`  ! ${p.who} console errors:\n    ` + real.join('\n    '));
  }
  console.log('\nALL TWO-PHONE CHECKS PASSED');
  await browser.close();
})().catch((e) => {
  console.error('\nFAILED:', e.message);
  process.exit(1);
});
