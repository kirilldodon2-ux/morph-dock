// Run against a static server with an existing Playwright installation.
const { chromium, webkit, devices } = require(process.env.PW || 'playwright');
const assert = require('node:assert/strict');
const hosts = require('./hosts.cjs');

const base = process.argv[2] || 'http://127.0.0.1:8000/';
const profiles = [
  [chromium, { channel: 'chrome' }, { viewport: { width: 1440, height: 900 } }],
  [webkit, {}, devices['iPhone 13']],
];

async function check(page, mobile) {
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  const root = page.locator('.morph-dock');
  const menu = root.locator('nav');
  const cta = root.locator('[data-action]');
  const active = root.locator('[aria-current]');
  const activate = target => mobile ? target.tap() : target.press('Enter');
  const settle = () => page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  async function scroll(position) {
    await page.evaluate(ratio => scrollTo({ top: document.querySelector('#intro').offsetHeight * ratio, behavior: 'instant' }), position);
    await settle();
  }

  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion });
    await page.goto(base);
    await page.waitForSelector('[data-phase=action]');
    const box = await root.boundingBox();
    if (mobile) {
      assert.equal(await page.evaluate(() => innerWidth), 390);
      assert.equal(box.width, 350);
      assert.equal(box.height, 60);
    }
    await cta.focus();
    for (const [ratio, phase] of [[.38,'action'], [.41,'menu'], [.35,'menu'], [.30,'action']]) {
      await scroll(ratio);
      assert.equal(await root.getAttribute('data-phase'), phase);
      assert.deepEqual(await menu.boundingBox(), box);
      assert.deepEqual(await cta.boundingBox(), box);
      assert.equal(await active.count(), 1);
      assert.equal(await menu.evaluate(el => el.inert), phase === 'action');
      assert.equal(await cta.evaluate(el => el.inert), phase === 'menu');
      assert.equal(await page.evaluate(() => document.activeElement.matches('[data-action]')), phase === 'action');
      if (phase === 'menu') assert(await page.evaluate(() => document.activeElement.matches('[data-focus]')));
      if (reducedMotion === 'reduce') assert.equal(await root.evaluate(el => el.getAnimations({subtree:true}).length), 0);
    }
    await scroll(0);
    await activate(cta);
    await page.waitForSelector('[aria-current][href="#form"]');
    await page.waitForFunction(() => Math.abs(document.querySelector('#form').getBoundingClientRect().top) < 0.5);
    await settle();
    await activate(menu.locator('[href="#finish"]'));
    await page.waitForSelector('[aria-current][href="#finish"]');
    assert.equal(await active.count(), 1);
    await page.goto(base + '?theme=glass#motion');
    await page.waitForSelector('[data-phase=menu] [aria-current][href="#motion"]');
    await page.waitForFunction(() => document.querySelector('.md-marker').getBoundingClientRect().width > 0);
    await root.evaluate(el => Promise.all(el.getAnimations({subtree:true}).map(a => a.finished.catch(() => {}))));
    const marker = await root.locator('.md-marker').boundingBox();
    const item = await active.boundingBox();
    assert.ok(Math.abs(marker.x - item.x) <= 1 && Math.abs(marker.width - item.width) <= 1);
    await page.selectOption('#theme', 'ink');
    assert.equal(await root.getAttribute('data-theme'), 'ink');
    await page.selectOption('#theme', 'auto');
    await page.waitForSelector('[data-tone]');
    assert.equal(await root.getAttribute('data-tone'), await page.evaluate(() => {
      const hour = new Date().getHours();
      return hour >= 8 && hour < 20 ? 'paper' : 'ink';
    }));
    await root.evaluate(async el => {
      const { mountMorphDock } = await import('/skills/morph-dock/src/morph-dock.js');
      mountMorphDock(el)();
    });
    assert.equal(await root.locator('[inert], .md-marker, [aria-current]').count(), 0);
    assert.deepEqual(failures, []);
  }
}

(async () => {
  for (const [engine, options, context] of profiles) {
    if (process.env.ENGINE && process.env.ENGINE !== engine.name()) continue;
    const browser = await engine.launch(options);
    try {
      const page = await browser.newPage(context);
      page.setDefaultTimeout(5000);
      await check(page, !!context.hasTouch);
      await page.setViewportSize({ width: 320, height: 680 });
      await page.goto(base + 'skills/morph-dock/examples/minimal.html#work');
      await page.waitForSelector('[data-phase=menu] [aria-current][href="#work"]');
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const plain = await browser.newPage({ ...context, javaScriptEnabled: false });
      await plain.goto(base);
      assert.equal(await plain.getByRole('navigation').getByRole('link').count(), 4);
      for (const [, , size] of profiles) {
        await hosts(browser, { viewport: size.viewport, hasTouch: size.hasTouch, isMobile: size.isMobile }, base);
      }
      console.log(engine.name(), 'PASS');
    } finally { await browser.close(); }
  }
})();
