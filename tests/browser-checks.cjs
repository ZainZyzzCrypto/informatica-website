const { chromium } = require(process.env.NATURA_PLAYWRIGHT || 'playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

async function run() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:8000');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  async function navigate(route) {
    await page.evaluate(route => { location.hash = route; }, route);
    await page.waitForTimeout(180);
    assert.equal(await page.locator('main h1').count(), 1, `Heading exists for ${route}`);
  }
  async function noOverflow(label) {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `No horizontal overflow: ${label}`);
  }
  async function checkImages(label) {
    await page.locator('main img').evaluateAll(images => images.forEach(img => img.loading = 'eager'));
    await page.waitForFunction(() => [...document.querySelectorAll('main img')].every(img => img.complete));
    const broken = await page.locator('main img').evaluateAll(images => images.filter(img => !img.naturalWidth).map(img => img.src));
    assert.deepEqual(broken, [], `All images load: ${label}`);
  }
  async function screenshot(name, fullPage = true) {
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 700) {
        window.scrollTo(0, y);
        await new Promise(resolve => setTimeout(resolve, 70));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(650);
    await page.screenshot({ path: path.join(__dirname, name), fullPage });
  }

  await checkImages('home');
  await screenshot('home-desktop.png');
  await page.getByRole('link', { name: 'Explore the animals', exact: true }).click();
  await page.waitForSelector('#animal-search');
  assert.equal(await page.locator('.animal-card').count(), 12);
  await checkImages('directory');
  await page.locator('#animal-search').fill('orangutan');
  assert.equal(await page.locator('.animal-card').count(), 1);
  await page.locator('#continent-filter').selectOption('Africa');
  assert.equal(await page.locator('.animal-card').count(), 0);
  await page.locator('[data-reset-filters]').click();
  assert.equal(await page.locator('.animal-card').count(), 12);
  await page.locator('#type-filter').selectOption('Reptile');
  assert.equal(await page.locator('.animal-card').count(), 1);
  await page.locator('#status-filter').selectOption('Vulnerable');
  assert.equal(await page.locator('.animal-card').count(), 0);
  await page.locator('#reset-filters').click();
  await page.locator('a[href="#/animal/orangutan"]').first().click();
  await page.waitForSelector('.animal-challenge');
  assert.match(await page.locator('main h1').innerText(), /Bornean orangutan/);
  await page.locator('[data-challenge="animal-orangutan-0"]').check();
  assert.equal(await page.locator('#header-xp').innerText(), '25 XP');
  await page.reload();
  assert(await page.locator('[data-challenge="animal-orangutan-0"]').isChecked());
  assert.equal(await page.locator('#header-xp').innerText(), '25 XP');
  await page.locator('[data-challenge="animal-orangutan-0"]').uncheck();
  assert.equal(await page.locator('#header-xp').innerText(), '0 XP');

  await navigate('/map');
  await page.locator('[data-continent="Africa"]').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#map-results .animal-card').count(), 5);
  await page.locator('[data-marker="elephant"]').focus();
  await page.keyboard.press('Enter');
  assert(await page.locator('#map-popup').evaluate(el => el.classList.contains('open')));
  assert.match(await page.locator('#map-popup h3').innerText(), /elephant/);
  await page.locator('.popup-close').click();
  await page.getByRole('button', { name: 'Europe', exact: true }).click();
  assert.equal(await page.locator('#map-results .animal-card').count(), 2);
  await screenshot('map-desktop.png');

  await navigate('/actions');
  await page.locator('[data-challenge="plastic"]').check();
  assert.equal(await page.locator('#header-xp').innerText(), '50 XP');
  await page.reload();
  assert(await page.locator('[data-challenge="plastic"]').isChecked());
  assert.equal(await page.locator('#header-xp').innerText(), '50 XP');
  for (const id of ['detective','share','cleanup','travel','reuse']) await page.locator(`[data-challenge="${id}"]`).check();
  assert.equal(await page.locator('#header-xp').innerText(), '380 XP');
  assert.match(await page.locator('.impact-details h3').innerText(), /Level 2/);
  await screenshot('actions-desktop.png');

  await navigate('/quiz');
  const answers = [0,2,0,3,1,2,0,3,1,2];
  for (let i = 0; i < 10; i++) {
    await page.locator(`[data-answer="${answers[i]}"]`).click();
    assert.equal(await page.locator('.quiz-feedback').count(), 1);
    assert.equal(await page.locator('.quiz-option.correct').count(), 1);
    if (!i) assert.equal(await page.locator('.quiz-option.incorrect').count(), 1);
    await page.locator('#next-question').click();
  }
  assert.match(await page.locator('.quiz-result').innerText(), /9 out of 10/);
  assert.equal(await page.locator('.quiz-recommendations a').count(), 1);
  await page.locator('#restart-quiz').click();
  assert.match(await page.locator('.quiz-progress-row').innerText(), /QUESTION 01/);
  await screenshot('quiz-desktop.png');

  await navigate('/profile');
  assert.equal(await page.locator('.badge-card.earned').count(), 2);
  assert.match(await page.locator('.profile-stats').innerText(), /9/);
  await page.locator('#reset-progress').click();
  await page.locator('#cancel-reset').click();
  assert.equal(await page.locator('#header-xp').innerText(), '380 XP');
  await page.reload();
  assert.equal(await page.locator('#header-xp').innerText(), '380 XP');

  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/', '/animals', '/animal/orangutan', '/map', '/actions', '/quiz', '/profile', '/about']) {
      await navigate(route);
      await noOverflow(`${route} at ${width}px`);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await navigate('/');
  await screenshot('home-mobile.png');
  await page.locator('.menu-toggle').click();
  assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'), 'true');
  await page.locator('.main-nav a[href="#/animals"]').click();
  assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'), 'false');
  await navigate('/profile');
  await page.locator('#reset-progress').click();
  await page.locator('#confirm-reset').click();
  assert.equal(await page.locator('#header-xp').innerText(), '0 XP');
  await navigate('/animal/not-a-real-animal');
  assert.match(await page.locator('main h1').innerText(), /This trail ends here/);
  assert.deepEqual(errors, [], 'No browser JavaScript errors');
  await browser.close();
  console.log('PASS: routing, all images, search and combined filters, keyboard map, challenge XP and persistence, levels, quiz feedback/results/restart, badges, confirmed reset, mobile menu, and overflow at 1440/768/390/320px.');
}

run().catch(error => { console.error(error); process.exit(1); });
