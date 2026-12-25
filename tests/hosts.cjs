// Host pages that once broke the dock. check.cjs runs every case in each engine, at phone and desktop width.
const assert = require('node:assert/strict');

const src = '/skills/morph-dock/src/';
const section = (id, height = '100vh', style = '') => `<section id="${id}" style="min-height:${height};${style}">${id}</section>`;
const three = section('home') + section('work') + section('contact');
const names = ['home', 'work', 'contact'];
const dock = (links = names.map(name => '#' + name), attributes = 'data-hero="home"') => `<div class="morph-dock" ${attributes}>
  <a data-action href="#work"><span>View work</span></a>
  <nav aria-label="Sections">${links.map(href => `<a href="${href}">${href.split('#')[1]}</a>`).join('')}</nav>
</div>`;
const mount = `import { mountMorphDock } from '${src}morph-dock.js';
  window.unmount = mountMorphDock(document.querySelector('.morph-dock'));`;

const settle = page => page.evaluate(() => new Promise(resolve =>
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))));
async function open(page, { css = '', body, script = mount, hash = '' }) {
  await page.unroute('**/host.html*');
  await page.route('**/host.html*', route => route.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="en">
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Host page</title>
    <link rel="stylesheet" href="${src}morph-dock.css"><style>body{margin:0}section{box-sizing:border-box}${css}</style>
    ${body}<script type="module">${script}\nwindow.ready = true;</script></html>` }));
  await page.goto('about:blank');
  await page.goto('host.html' + hash);
  await page.waitForFunction(() => window.ready);
  await settle(page);
}
async function scroll(page, top) {
  await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), top);
  await settle(page);
}
const screens = (page, count) => page.evaluate(count => innerHeight * count, count);
const read = page => page.evaluate(() => {
  const root = document.querySelector('.morph-dock');
  return { phase: root.dataset.phase, current: [...root.querySelectorAll('[aria-current]')].map(link => link.textContent.trim()).join() };
});

const cases = {
  async 'site styles for nav and links stay out of the dock'(page) {
    const look = async css => {
      await open(page, { css, body: three + dock() });
      await scroll(page, await screens(page, 1));
      await page.waitForTimeout(500);
      return page.evaluate(() => {
        const box = selector => { const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect(); return [x, y, width, height]; };
        const nav = getComputedStyle(document.querySelector('.morph-dock nav'));
        const link = getComputedStyle(document.querySelector('.morph-dock nav a'));
        return { boxes: ['.morph-dock', '.morph-dock nav', '[data-action]', '.md-marker', '[aria-current]'].map(box),
          nav: [nav.backgroundColor, nav.borderBottomWidth, nav.boxShadow], link: [link.color, link.textDecorationLine] };
      });
    };
    const plain = await look('');
    for (const css of [
      'nav{height:80px;margin:20px;background:#222;border-bottom:4px solid red;box-shadow:0 2px 9px #000}',
      'nav{position:fixed;top:0;left:0;width:100%;flex-direction:column;align-items:center;gap:24px}',
      'nav a{margin:0 10px;padding:12px 24px;border-bottom:2px solid red}nav a:link{color:red;text-decoration:underline}',
    ]) assert.deepEqual(await look(css), plain, css);
    // A site may restyle the label, but the marker still has to cover its link.
    const [, , , marker, link] = (await look('span{display:inline-block;margin:10px;padding:10px;border:1px solid red}')).boxes;
    marker.forEach((value, index) => assert.ok(Math.abs(value - link[index]) <= 1));
  },

  async 'sections that arrive late or are rendered again are picked up'(page) {
    await open(page, { body: section('home') + section('work') + '<main></main>' + dock() });
    await page.evaluate(html => { document.querySelector('main').innerHTML = html; }, section('contact', '200vh'));
    await settle(page);
    await scroll(page, await screens(page, 2));
    assert.deepEqual(await read(page), { phase: 'menu', current: 'contact' });

    await open(page, { body: section('home') + '<main>' + section('work') + section('contact', '200vh') + '</main>' + dock() });
    await page.evaluate(() => { document.querySelector('main').innerHTML += ''; });
    await settle(page);
    await scroll(page, await screens(page, 1));
    assert.deepEqual(await read(page), { phase: 'menu', current: 'work' });
  },

  async 'a page without sections hides the dock, waits and lets other code run'(page) {
    let warnings = 0;
    page.on('console', message => { if (message.text().startsWith('Morph Dock')) warnings++; });
    // A router takes the sections and the dock away together and cleans up a little later.
    await open(page, { body: '<main>' + three + dock() + '</main>' });
    await page.evaluate(() => document.querySelector('main').remove());
    await settle(page);
    await page.evaluate(() => window.unmount());
    assert.equal(warnings, 0);
    for (const css of ['', 'html,body{height:100%}main{height:100%;overflow:hidden}']) {
      await open(page, { css, body: '<main></main>' + dock(), script: mount + 'window.siteCode = true;' });
      assert.ok(await page.evaluate(() => window.siteCode));
      assert.ok(!await page.locator('.morph-dock').isVisible());
      assert.equal(warnings, 1);
      await page.evaluate(html => { document.querySelector('main').innerHTML = html; }, three);
      await settle(page);
      assert.ok(await page.locator('.morph-dock').isVisible());
      assert.deepEqual(await read(page), { phase: 'action', current: 'home' });
      await page.evaluate(() => document.querySelector('main').replaceChildren());
      await settle(page);
      assert.ok(!await page.locator('.morph-dock').isVisible());
      assert.equal(await page.locator('[aria-current]').count(), 0);
      await page.evaluate(() => window.unmount());
      assert.equal(await page.locator('.morph-dock [inert], .md-marker, [data-phase]').count(), 0);
      warnings = 0;
    }
  },

  async 'the dock follows body or an inner element when that is what scrolls'(page) {
    const main = '<main>' + three + '</main>' + dock();
    for (const [selector, css] of [
      ['body', 'html,body{height:100%;overflow-x:hidden}'],
      ['main', 'main{height:100vh;overflow-y:auto}'],
      ['main', 'header{height:90px}main{height:calc(100vh - 90px);overflow-y:auto}'],
      ['html', 'main{overflow-x:hidden}main::after{content:"";position:absolute;height:20px}'],
    ]) {
      await open(page, { css, body: (css.startsWith('header') ? '<header></header>' : '') + main });
      const go = async ratio => {
        await page.evaluate(([selector, ratio]) => document.querySelector(selector).scrollTo(0, document.querySelector('#home').offsetHeight * ratio), [selector, ratio]);
        await settle(page);
        return read(page);
      };
      for (const [ratio, phase, current] of [[0, 'action', 'home'], [.38, 'action', 'home'], [.41, 'menu', 'home'], [1, 'menu', 'work'], [9, 'menu', 'contact'], [.35, 'menu', 'home'], [.30, 'action', 'home']]) {
        assert.deepEqual(await go(ratio), { phase, current }, `${css} at ${ratio}`);
      }
    }
  },

  async 'a sticky opening section keeps the menu open when the window height changes'(page) {
    const stuck = 'position:sticky;top:0';
    const { width, height } = page.viewportSize();
    for (const body of [
      section('home', '100vh', stuck) + section('work', '200vh', 'position:relative') + section('contact', '200vh', 'position:relative'),
      section('home', '100vh', stuck) + section('work', '100vh', stuck) + section('contact', '200vh', stuck),
      '<div style="height:300vh"><div style="' + stuck + '">' + section('home') + '</div></div>' + section('work') + section('contact'),
    ]) {
      await open(page, { body: '<main>' + body + '</main>' + dock() });
      for (const [ratio, toolbar] of [[.6, 0], [1.1, 64], [1.5, 0], [1.3, 64], [.6, 0]]) {
        await scroll(page, height * ratio);
        const before = await page.evaluate(() => scrollY);
        await page.setViewportSize({ width, height: height - toolbar });
        await page.waitForTimeout(100);
        await settle(page);
        assert.equal((await read(page)).phase, 'menu', `scrolled ${ratio} screens`);
        if (toolbar) assert.ok(Math.abs(await page.evaluate(() => scrollY) - before) <= 1);
      }
      await scroll(page, 0);
      assert.equal((await read(page)).phase, 'action');
      assert.equal(await page.evaluate(() => [...document.querySelectorAll('section')].filter(element => element.style.position === 'static').length), 0);
    }
  },

  async 'the marker stays on the section the reader chose'(page) {
    const choose = async (name, expected = name) => {
      await page.locator(`nav a[href="#${name}"]`).click();
      await page.waitForTimeout(100);
      await settle(page);
      assert.deepEqual(await read(page), { phase: 'menu', current: expected });
    };
    // Two short closing sections share the last screen.
    const short = section('home') + section('work') + section('faq', '45vh') + section('contact', '45vh');
    const links = ['#home', '#work', '#faq', '#contact'];
    await open(page, { body: short + dock(links) });
    await scroll(page, await screens(page, 1));
    for (const name of ['faq', 'contact', 'faq', 'work', 'contact']) await choose(name);
    await scroll(page, await screens(page, 1));
    await scroll(page, await screens(page, 9));
    assert.equal((await read(page)).current, 'contact');
    await open(page, { body: short + dock(links), hash: '#faq' });
    assert.deepEqual(await read(page), { phase: 'menu', current: 'faq' });

    // A block without a link grows and body keeps its height.
    await open(page, { css: 'html,body{height:100%}', body: section('home') + '<div id="late"></div>' + section('work') + section('contact') + dock() });
    await scroll(page, await screens(page, .7));
    await page.evaluate(() => { document.querySelector('#late').style.height = '100vh'; });
    await settle(page);
    await choose('work');

    // The site keeps room for its header with scroll-padding.
    await open(page, { css: 'html{scroll-padding-top:45vh}', body: section('home') + section('work', '150vh') + section('contact', '150vh') + dock() });
    await scroll(page, await screens(page, 1));
    await choose('contact');
  },

  async 'locking the scroll under a dialog leaves the dock alone'(page) {
    await open(page, { css: 'section{width:100%}', body: three + dock() });
    await scroll(page, await screens(page, 1));
    await page.evaluate(() => Object.assign(document.body.style, { position: 'fixed', top: -scrollY + 'px', width: '100%' }));
    await settle(page);
    assert.deepEqual(await read(page), { phase: 'menu', current: 'work' });
  },

  async 'links may carry the page address, and a broken one does not stop the rest'(page) {
    await open(page, { body: three + dock() });
    const address = page.url();
    for (const links of [
      names.map(name => '/host.html#' + name),
      names.map(name => address + '?from=mail#' + name),
      ['#home', '#work', '#50%', '/other.html#contact'],
      ['#home', '#work', '#%D0%BE-%D0%BD%D0%B0%D1%81'],
    ]) {
      await open(page, { body: section('home') + section('work') + section('contact') + section('о-нас', '200vh') + dock(links) });
      await scroll(page, await screens(page, 1));
      assert.deepEqual(await read(page), { phase: 'menu', current: 'work' });
      await scroll(page, await screens(page, 3));
      const last = links.length === 4 ? 'work' : links[2].split('#')[1];
      assert.equal((await read(page)).current, last);
    }
  },

  async 'keyboard focus is never lost when the button turns into a menu'(page) {
    const focused = () => page.evaluate(() => {
      const root = window.root || document.querySelector('.morph-dock');
      return root.getRootNode().activeElement?.textContent.trim();
    });
    await open(page, { css: '[data-focus]{display:none!important}', body: three + dock().replace('href="#contact"', 'href="#contact" data-focus') });
    await page.locator('[data-action]').focus();
    await scroll(page, await screens(page, 1));
    assert.equal(await focused(), 'work');
    await scroll(page, 0);
    assert.equal(await focused(), 'View work');

    await open(page, { body: '<div id="host"></div>', script: `import { mountMorphDock } from '${src}morph-dock.js';
      const shadow = document.querySelector('#host').attachShadow({ mode: 'open' });
      shadow.innerHTML = ${JSON.stringify(`<link rel="stylesheet" href="${src}morph-dock.css">` + three + dock())};
      window.root = shadow.querySelector('.morph-dock');
      mountMorphDock(root);
      root.querySelector('[data-action]').focus();` });
    await scroll(page, await screens(page, 1));
    assert.equal(await page.evaluate(() => window.root.dataset.phase), 'menu');
    assert.equal(await focused(), 'work');
  },

  async 'the documented scroll-padding keeps focused links above the dock'(page, engine) {
    const lines = Array.from({ length: 50 }, (_, index) => `<p style="margin:0;height:32px;text-align:center"><a href="/${index}">Link ${index}</a></p>`).join('');
    await open(page, { css: 'html{scroll-padding-bottom:calc(100px + env(safe-area-inset-bottom))}', body: `<section id="home">${lines}</section>` + section('work') + section('contact') + dock() });
    for (let index = 0; index < 50; index++) {
      await page.keyboard.press(engine === 'webkit' ? 'Alt+Tab' : 'Tab');
      await settle(page);
      const [text, gap] = await page.evaluate(() => [document.activeElement.textContent,
        document.querySelector('.morph-dock').getBoundingClientRect().top - document.activeElement.getBoundingClientRect().bottom]);
      assert.equal(text, 'Link ' + index);
      assert.ok(gap >= 0, `${text} is ${-gap}px under the dock`);
    }
  },

  async 'the tag starts, follows its links and cleans up by itself'(page) {
    await page.goto('skills/morph-dock/examples/tag.html#work');
    await page.waitForSelector('morph-dock[data-phase=menu] [aria-current][href="#work"]');

    const tag = dock().replace('<div', '<morph-dock').replace('</div>', '</morph-dock>');
    await open(page, { body: three + tag, script: `await import('${src}morph-dock-element.js');` });
    await scroll(page, await screens(page, 1));
    assert.deepEqual(await read(page), { phase: 'menu', current: 'work' });

    // A framework renders another set of links, one at a time.
    await page.evaluate(html => {
      document.querySelector('section:last-of-type').insertAdjacentHTML('afterend', html);
      const link = document.querySelector('nav a').cloneNode();
      link.href = '#team';
      link.textContent = 'team';
      document.querySelector('nav').append(link);
      document.querySelector('nav a[href="#work"]').remove();
    }, section('team', '200vh'));
    await settle(page);
    await scroll(page, await screens(page, 3));
    assert.deepEqual(await read(page), { phase: 'menu', current: 'team' });
    assert.equal(await page.locator('.md-marker').count(), 1);

    // Removed and returned elsewhere, then built from scratch with children added last.
    await page.evaluate(() => { window.tag = document.querySelector('morph-dock'); window.tag.remove(); });
    assert.deepEqual(await page.evaluate(() => [window.tag.querySelectorAll('[inert], .md-marker, [aria-current]').length, 'phase' in window.tag.dataset]), [0, false]);
    await page.evaluate(() => document.body.prepend(window.tag));
    await settle(page);
    assert.deepEqual(await read(page), { phase: 'menu', current: 'team' });
    await page.evaluate(() => {
      const fresh = document.createElement('morph-dock');
      fresh.dataset.hero = 'home';
      const children = [...window.tag.children];
      window.tag.replaceWith(fresh);
      fresh.append(...children);
    });
    await settle(page);
    assert.deepEqual(await read(page), { phase: 'menu', current: 'team' });
  },
};

module.exports = async function hosts(browser, context, baseURL) {
  for (const [name, run] of Object.entries(cases)) {
    if (process.env.CASE && !name.includes(process.env.CASE)) continue;
    const page = await browser.newPage({ ...context, baseURL });
    page.setDefaultTimeout(5000);
    const failures = [];
    page.on('pageerror', error => failures.push(error.message));
    try {
      await run(page, browser.browserType().name());
      assert.deepEqual(failures, []);
      if (process.env.REPORT) console.log('  ok   ', name);
    } catch (error) {
      if (!process.env.REPORT) throw new Error(name + ': ' + error.message, { cause: error });
      console.log('  FAIL ', name);
    } finally { await page.close(); }
  }
};
