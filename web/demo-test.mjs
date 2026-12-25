// A check of the website's "Try thinky" demo, as built by web/build-demo.sh, in a real browser
// (Chromium through Playwright, as dev/ui-tests). The website's build (.github/workflows/pages.yml)
// runs it before publishing, so a demo that doesn't start never goes live.
//   node web/demo-test.mjs [demo folder]     (default web/demo-out)
// Playwright is imported from /opt/npm-tools (PLAYWRIGHT changes where);
// CHROME names another Chromium to use instead of Playwright's own.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(process.argv[2] || fileURLToPath(new URL('./demo-out', import.meta.url)));
const { chromium } = await import((process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright') + '/index.mjs');

// A small web server for the demo folder, sending each file with the type a browser expects
// (WebAssembly must come as application/wasm, scripts as JavaScript).
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.join(DIR, rel);
  if (!file.startsWith(DIR)) { res.writeHead(403).end(); return; } // nothing outside the folder
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

let fails = 0;
function check(ok, msg) {
  console.log((ok ? '  ok  ' : '  FAIL ') + msg);
  if (!ok) fails++;
}

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
try {
  for (const [name, viewport, touch] of [['laptop', { width: 1280, height: 860 }, false], ['phone', { width: 390, height: 780 }, true]]) {
    console.log(`=== ${name}`);
    const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

    // 1. it starts: today's journal with the website's first notes and the sample pages
    await page.goto(BASE);
    const started = await page.waitForSelector('.sheet .outline', { timeout: 30000 }).then(() => true, () => false);
    check(started, 'the demo opens on a journal page');
    const text = started ? await page.locator('.sheet').first().innerText() : '';
    check(text.includes('running in your browser'), "the website's first notes are on today's journal");
    check(started && await page.locator('a, .pl, [data-page]').filter({ hasText: 'Start here' }).count() > 0, 'a link to the "Start here" sample page');
    if (!started) { await ctx.close(); continue; }

    // 1b. the journal goes on and on (he asked, Dec 25), with a + where days were skipped
    const days = () => page.$$eval('.sheet.day', (s) => s.map((x) => x.dataset.day));
    for (let i = 0; i < 40 && (await days()).length < 60; i++) {
      await page.evaluate(() => { const m = document.querySelector('#main'), box = getComputedStyle(m).overflowY === 'visible' ? document.scrollingElement : m; box.scrollTop = box.scrollHeight; });
      await page.waitForTimeout(100);
    }
    const seen = await days();
    check(seen.length >= 60 && new Set(seen).size === seen.length, `scrolling down keeps bringing older days (${seen.length})`);
    await page.waitForTimeout(1500); // (longer than the wait before notes are kept)
    check(await page.evaluate(() => !localStorage.getItem('webDemoNotes5')), 'looking around keeps nothing, so the days are counted afresh next time');
    const found = await page.evaluate(async () => { const { call } = await import('./api.js'); return JSON.stringify([await call('search', { q: 'Turn the pots' }), await call('search', { q: 'chives came up' })]); });
    check(found.includes('"Garden plan"') && /"page":"\w+ \d+\w\w, \d{4}"/.test(found), 'the days and the pages they link to are found by Search');

    // 1c. the looks are the app's own: every one offered, thinky's first
    check(await page.evaluate(() => document.documentElement.dataset.skin) === 'thinky', 'opens in thinky\'s own look, as the app does');
    if (touch) { await page.locator('#topbar button').first().click(); await page.waitForTimeout(600); }
    await page.locator('#side button:has(.look-cur)').click();
    check(await page.locator('.pop.looks [data-look]').count() >= 11, 'the Look menu offers every look');
    await page.keyboard.press('Escape');
    const tour = await page.evaluate(async () => JSON.stringify(await (await import('./api.js')).call('page', { name: 'Start here' })));
    check(tour.includes('Welcome!') && !/Where the two work differently|\*\*(Computer|Phone):/.test(tour), 'the tour has no lines for the other kind of device');

    // 2. a note written is kept when the page is opened again (laptop only: typing on the phone
    //    layout is the same code, and the phone run checks that it starts)
    if (!touch && started) {
      const word = 'demo-check-' + Date.now();
      await page.locator('.outline .blk > .bc').first().click();
      await page.waitForSelector('textarea.ed');
      await page.keyboard.press('End');
      await page.keyboard.type(' ' + word);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(1500); // (the demo keeps notes a moment after a change)
      await page.reload();
      await page.waitForSelector('.sheet .outline', { timeout: 30000 }).catch(() => {});
      check((await page.locator('.sheet').first().innerText()).includes(word), 'a note written is still there after a reload');

      // 3. the + between two days puts a day in, in its place, and it stays
      await page.locator('.q-mark').first().click();
      await page.locator('.q-day').first().click();
      await page.waitForSelector('textarea.ed');
      await page.keyboard.type('a day put in');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(1500);
      const put = (await days()).slice(0, 2);
      await page.reload();
      await page.waitForSelector('.sheet .outline', { timeout: 30000 }).catch(() => {});
      check((await days()).slice(0, 2).join() === put.join() && (await page.locator('.sheet.day').nth(1).innerText()).includes('a day put in'), `the + between two days adds one, kept over a reload (${put[1]})`);

      // 4. a deleted page comes back from the bin, and a picture is kept over a reload
      const back = await page.evaluate(async () => {
        const { call } = await import('./api.js');
        await call('delete', { names: ['Pruning the roses'] });
        await call('save_asset', { name: 'dot.png', data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' });
        return call('restore', { file: (await call('recycled'))[0].file });
      });
      check(back === 'Pruning the roses', 'a deleted page comes back from the bin');
      await page.waitForTimeout(1200);
      // (a rename that changes no other note's links)
      await page.evaluate(async () => (await import('./api.js')).call('rename', { name: 'Finding things', new_name: 'Where things are' }));
      const madeAt = (name) => page.evaluate(async (name) => (await (await import('./api.js')).call('pages')).find((p) => p.name === name)?.created, name);
      const born = await madeAt('Soup recipes');
      await page.evaluate(async () => (await import('./api.js')).call('rename', { name: 'Soup recipes', new_name: 'Soups' }));
      await page.waitForTimeout(1200);
      await page.reload();
      await page.waitForSelector('.sheet .outline', { timeout: 30000 }).catch(() => {});
      check((await page.evaluate(async () => (await (await import('./api.js')).call('check')).pictures)) === 1, 'a picture is kept over a reload');
      check(await page.evaluate(async () => (await (await import('./api.js')).call('page', { name: 'Where things are' })).info.exists), 'a page renamed stays renamed');
      check(born > 0 && await madeAt('Soups') === born, 'a renamed page keeps the day it was made');
      await page.evaluate(async () => { // (a new page, with the name that's free now)
        const { call } = await import('./api.js'), full = await call('page', { name: 'Soups' }), pv = await call('page', { name: 'Soup recipes' });
        await call('save', { name: 'Soup recipes', doc: full.doc, base_hash: pv.hash, force: false, path: pv.info.path, base: pv.doc });
      });
      await page.waitForTimeout(1200);
      await page.reload();
      await page.waitForSelector('.sheet .outline', { timeout: 30000 }).catch(() => {});
      check(await madeAt('Soup recipes') > born, 'a new page with a freed name is new');
      await page.evaluate(async () => { await (await import('./api.js')).call('save_asset', { name: 'last.png', data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' }); });
      await page.reload(); // (at once)
      await page.waitForSelector('.sheet .outline', { timeout: 30000 }).catch(() => {});
      check((await page.evaluate(async () => (await (await import('./api.js')).call('check')).pictures)) === 2, 'a picture added just before the page closes is kept too');

      // 4b. a second tab: neither writes over the other's notes
      const tab = await ctx.newPage();
      await tab.goto(BASE);
      await tab.waitForSelector('.sheet .outline', { timeout: 30000 });
      const add = (p, text) => p.evaluate(async (t) => { const { call } = await import('./api.js'); await call('new_own_look', { text: 'name: ' + t + '\n' }); }, text);
      await add(page, 'one'); await page.waitForTimeout(1500);
      await add(tab, 'two'); await tab.waitForTimeout(1500);
      const beds = await madeAt('Garden plan');
      await tab.evaluate(async () => (await import('./api.js')).call('rename', { name: 'Garden plan', new_name: 'Garden beds' })); await tab.waitForTimeout(1500);
      await add(page, 'three'); await page.waitForTimeout(1500);
      await tab.close();
      await page.reload();
      await page.waitForSelector('.sheet .outline', { timeout: 30000 }).catch(() => {});
      const both = await page.evaluate(async () => JSON.stringify(await (await import('./api.js')).call('own_looks')));
      check(both.includes('one') && both.includes('two'), 'two tabs open: what each one writes is kept');
      check(beds > 0 && await madeAt('Garden beds') === beds, 'a page renamed in one tab keeps the day it was made, though the other tab saved after it');

      // 5. a visitor from an earlier release: what they wrote is brought along, the demo's old first day isn't
      await page.evaluate(() => {
        const old = { 'journals/2026_12_07.md': '- my own words, from the old demo\n', 'pages/My list.md': '- eggs\n', 'pages/garden plan.md': '- my beds\n', 'pages/start here.md': '- my start\n', 'logseq/config.edn': '{:favorites ["My list"]}\n' };
        localStorage.clear();
        for (const [k, v] of Object.entries({ webDemoNotes4: old, skin: 'plain', lookMode: 'dark', skinDay: 'plain', skinNight: 'plainnight' })) localStorage.setItem(k, JSON.stringify(v));
        addEventListener('pagehide', (e) => e.stopImmediatePropagation(), true); // (this page mustn't keep its own notes again as it goes)
      });
      await page.reload();
      await page.waitForSelector('.sheet .outline', { timeout: 30000 }).catch(() => {});
      await page.waitForFunction(() => localStorage.getItem('webDemoNotes5'), null, { timeout: 10000 }).catch(() => {});
      const old = await page.evaluate(async () => {
        const { call } = await import('./api.js');
        return { start: JSON.stringify(await call('page', { name: 'Start here' })), garden: JSON.stringify(await call('page', { name: 'Garden plan' })), hits: JSON.stringify(await call('search', { q: 'my own words' })), list: (await call('page', { name: 'My list' })).info.exists, fav: (await call('summary')).config.favorites, look: document.documentElement.dataset.skin, kept: Object.keys(localStorage).filter((k) => k.startsWith('webDemo')) };
      });
      check(old.garden.includes('my beds') && old.start.includes('my start') && old.hits.includes('Dec 7th, 2026') && old.list && old.fav.join() === 'My list' && old.kept.join() === 'webDemoNotes5', 'an earlier visitor\'s notes are brought along');
      check(old.look === 'thinkynight', 'and the demo is in thinky\'s own look, dark as they had it');

      // 6. no room left, or storage switched off: the demo works, and says that it can't keep changes
      for (const [what, off] of [['full', () => { Storage.prototype.setItem = () => { throw new Error('full'); }; }], ['switched off', () => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('off'); } }); }]]) {
        const c = await browser.newContext({ viewport }), p = await c.newPage();
        await p.addInitScript(off);
        await p.goto(BASE);
        const opens = await p.waitForSelector('.sheet.day .outline', { timeout: 15000 }).then(() => true, () => false);
        if (opens) await p.evaluate(async () => (await import('./api.js')).call('set_favorite', { name: 'Soup recipes', on: false }));
        check(opens && await p.waitForSelector('[role="alert"]', { timeout: 5000 }).then(() => true, () => false), `storage ${what}: the demo opens, and says when a change can't be kept`);
        await c.close();
      }
    }

    check(errors.length === 0, 'no errors in the page' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(fails ? `${fails} check(s) failed` : 'all checks passed');
process.exit(fails ? 1 : 0);
