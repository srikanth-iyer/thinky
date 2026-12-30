// The outside review of 0.8.4 (Dec 30, 2026), each fault confirmed first: closing while two versions of a
// page wait for a choice is said the next time that page opens; the filters of All pages, Tags and To-dos
// find what the search box finds; All pages draws a long list in parts and a tick changes only its row.
import { chromium, check, failures, sleep, go, read, write, open, VAULT, BASE } from './lib.mjs';
import fs from 'node:fs';
const FAIL = (r) => r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'the file is locked' }) });

// ---------- closing during a clash ----------
{
  const browser = await chromium.launch();
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { // the desktop app stand-in, as in t35_lost_typing
    window.__ev = {}; window.__quit = false;
    const win = { minimize: async () => {}, toggleMaximize: async () => {}, close: async () => {}, isMaximized: async () => false, onResized: () => {}, setSize: async () => {} };
    window.__TAURI__ = {
      core: { invoke: async (_c, { cmd, args }) => {
        if (cmd === 'quit') { window.__quit = true; return true; }
        const r = await fetch('/api/' + cmd, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
        const j = await r.json(); if (!r.ok) throw new Error(j.error || r.statusText); return j;
      } },
      event: { listen: async (name, fn) => { window.__ev[name] = fn; return () => {}; } },
      window: { getCurrentWindow: () => win }, app: { getVersion: async () => { throw new Error('test'); } },
    };
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE + '/');
  await page.evaluate((v) => { localStorage.clear(); localStorage.setItem('vault', JSON.stringify(v)); localStorage.setItem('skin', JSON.stringify('calm')); }, VAULT);
  // the app starting again: the same storage, a new page
  const start = async (name) => { await page.goto('about:blank'); await page.goto(BASE + '/?t=' + Date.now() + '#/page/' + encodeURIComponent(name)); await page.waitForSelector('#main .outline .blk'); await sleep(300); };
  const closeApp = async () => { await page.evaluate(() => { window.__ev['lean-close']({}); }); for (let i = 0; i < 60 && !(await page.evaluate(() => window.__quit)); i++) await sleep(100); };
  // the app ended, then started again: what it had stored by then, with none of what a page does as it is left
  const killed = async (name) => { const had = await page.evaluate(() => ({ ...localStorage })); await start(name); await page.evaluate((o) => { localStorage.clear(); Object.assign(localStorage, o); }, had); await start(name); await sleep(300); };
  const note = page.locator('#main .banner.kept');
  const type = async (words) => {
    await page.locator('#main .outline .blk > .bc', { hasText: 'plan' }).first().click({ position: { x: 4, y: 6 } });
    await page.waitForSelector('#main textarea.ed');
    await page.keyboard.press('End');
    await page.keyboard.type(words);
  };
  const clash = async (name) => {
    write(`pages/${name}.md`, '- plan\n- other\n');
    await start(name);
    await type(' MINE');
    write(`pages/${name}.md`, '- plan THEIRS\n- other\n'); // (the same note changed on another device)
    await page.waitForSelector('.clash', { timeout: 6000 });
  };

  console.log('closing thinky before choosing between two versions of a page');
  await clash('Clash one');
  await page.keyboard.press('Escape'); // decide later
  await sleep(500);
  check(await note.count() === 0, 'while the choice still waits, only its own banner shows');
  await closeApp();
  check(await page.evaluate(() => window.__quit) && read('pages/Clash one.md') === '- plan THEIRS\n- other\n', 'thinky closes, and the file keeps the other version');
  await start('Clash one');
  check(await note.count() === 1 && /your version|yours/i.test(await note.textContent()), 'the next time, the page says that his version is kept', await note.count() ? await note.textContent() : 'nothing says so');
  if (await note.count()) {
    await start('Clash one');
    check(await note.count() === 1, 'and still says so the time after, until he looks or puts it away');
    await go(page, '#/page/Marta%20Pell');
    check(await note.count() === 0, 'another page says nothing');
    await go(page, '#/page/Clash%20one');
    await note.locator('[data-a="see"]').click();
    await page.waitForSelector('.hist .hv-page .blk');
    check(/plan MINE/.test(await page.locator('.hist .hv-page').textContent()), 'its button opens his version', await page.locator('.hist .hv-page').textContent());
    await page.locator('.hist [data-h="put"]').click();
    await sleep(900);
    check(/plan MINE/.test(read('pages/Clash one.md')), 'which can be put back', read('pages/Clash one.md'));
    await sleep(700);
    check(await note.count() === 0, 'the note is gone once he has looked');
    await start('Clash one');
    check(await note.count() === 0, 'and stays gone');
  }

  console.log('closing after choosing, or putting the note away, says nothing more');
  await clash('Clash two');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(500); // (put away, as Android does before it ends an app without a word)
  await start('Clash two');
  check(await note.count() === 1, 'put away during a clash and ended there: said too');
  if (await note.count()) {
    await note.locator('[data-a="hide"]').click();
    await sleep(700);
    check(await note.count() === 0, 'its × puts it away');
    await start('Clash two');
    check(await note.count() === 0, 'for good');
  }
  await clash('Clash three');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { let v = 'hidden'; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); v = 'visible'; document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(400);
  await page.locator('#main .banner [data-a="choose"]').click();
  await page.waitForSelector('.clash');
  await page.locator('.clash [data-c="apply"]').click();
  await sleep(900);
  await closeApp();
  await start('Clash three');
  check(await note.count() === 0, 'put away, back, then chosen: nothing left to say', await note.count() ? await note.textContent() : '');

  console.log('closing while a save fails');
  write('pages/Locked.md', '- plan\n- other\n');
  await start('Locked');
  await page.route('**/api/save', FAIL);
  await type(' UNSAVED');
  await sleep(1300);
  await closeApp();
  await killed('Locked');
  await page.unroute('**/api/save');
  check(await note.count() === 1 && /couldn’t be saved/.test(await note.textContent()), 'the next time, the page says that the last changes couldn’t be saved, and are kept', await note.count() ? await note.textContent() : 'nothing says so');
  await note.locator('[data-a="hide"]').click();

  // (a fresh review of this fix found the next four)
  const hide = () => page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  console.log('put away right after typing: the save made then is the one that clashes, or fails');
  write('pages/Late clash.md', '- plan\n- other [[Late clash]]\n');
  await start('Late clash');
  await type(' MINE');
  write('pages/Late clash.md', '- plan THEIRS\n- other [[Late clash]]\n');
  await hide();
  await sleep(1200);
  await killed('Late clash');
  check(await note.count() === 1 && /Your version is kept/.test(await note.textContent()), 'a clash met only then is said too', await note.count() ? await note.textContent() : 'nothing says so');
  write('pages/Late fail.md', '- plan\n- other\n');
  await start('Late fail');
  await page.route('**/api/save', FAIL);
  await type(' LATE');
  await hide();
  await sleep(1200);
  await killed('Late fail');
  await page.unroute('**/api/save');
  check(await note.count() === 1 && /couldn’t be saved/.test(await note.textContent()), 'and a save that fails only then', await note.count() ? await note.textContent() : 'nothing says so');

  console.log('never an older copy as his last words, never a note about words that were saved');
  write('pages/Older copy.md', '- plan\n- other\n');
  await start('Older copy');
  await page.route('**/api/save', FAIL);
  await type(' FIRST');
  await sleep(1300); // (a copy with FIRST is made)
  await page.route('**/api/backup', FAIL);
  await page.keyboard.type(' SECOND');
  await sleep(1300);
  await closeApp();
  await killed('Older copy');
  await page.unroute('**/api/save'); await page.unroute('**/api/backup');
  check(await note.count() === 1 && !/is kept/.test(await note.textContent()), 'no copy of the last words could be made: it doesn’t say that they are kept', await note.count() ? await note.textContent() : 'nothing says so');
  write('pages/Saved late.md', '- plan'); // (as Logseq ends its files: no last line break)
  await start('Saved late');
  await page.route('**/api/save', FAIL);
  await type(' SAVED');
  await sleep(1300);
  await page.unroute('**/api/save');
  await start('Saved late'); // (its last save goes through as the page goes)
  check(/plan SAVED/.test(read('pages/Saved late.md')) && await note.count() === 0, 'saved after all as it closed: nothing to say', read('pages/Saved late.md') + (await note.count() ? await note.textContent() : ''));

  console.log('the same page on both sides');
  await start('Late clash');
  await page.locator('#main a[data-page="Late clash"]', { hasText: 'Late clash' }).last().click({ modifiers: ['Shift'] });
  await page.waitForSelector('#main2 .outline .blk');
  await sleep(300);
  const both = page.locator('.banner.kept');
  check(await both.count() === 2, '(it shows on both)', String(await both.count()));
  await both.first().locator('[data-a="hide"]').click();
  await sleep(800);
  check(await both.count() === 0, 'put away on one side, it goes on the other too', String(await both.count()));
  check(errors.length === 0, 'no script errors (closing)', errors.join('\n'));
  await browser.close();
}

// ---------- the lists' filters ----------
{
  write('pages/Crémerie du coin.md', 'tags:: Pâtisserie fine\n\n- TODO goûter le fromage\n');
  const { browser, page, errors } = await open();
  const filter = page.locator('.view input.filter');
  const names = () => page.locator('.pg-rows .pg-name').allTextContents().then((a) => a.map((t) => t.trim()));
  console.log('All pages, Tags and To-dos filter as the search box searches');
  await go(page, '#/pages');
  for (const [typed, want, why] of [['cremerie', 'Crémerie du coin', 'without its accent'], ['coin crem', 'Crémerie du coin', 'its words in another order'], ['sb', 'Sourdough Bread', 'by its alias'], ['bread', 'Sourdough Bread', 'by its name']]) {
    await filter.fill(typed);
    await sleep(250);
    const n = await names();
    check(n.includes(want), `All pages: “${typed}” finds “${want}” (${why})`, n.join(' | '));
  }
  await filter.fill('cremerie bread');
  await sleep(250);
  check((await names()).every((n) => /No pages match/.test(n)) , 'words of two different pages find neither', (await names()).join(' | '));
  await go(page, '#/tags');
  await filter.fill('fine patis');
  await sleep(150);
  check((await page.locator('.view .rows li a').allTextContents()).some((t) => t.includes('Pâtisserie fine')), 'Tags: the same', (await page.locator('.view .rows').textContent()).slice(0, 200));
  await go(page, '#/todos');
  await filter.fill('fromage gouter');
  await sleep(150);
  check(await page.locator('.todo-item', { hasText: 'goûter le fromage' }).count() === 1, 'To-dos: the same');
  await filter.fill('gouter coin'); // (a word of the to-do and one of its page's name)
  await sleep(150);
  check(await page.locator('.todo-item', { hasText: 'goûter le fromage' }).count() === 1, 'To-dos: a word of the to-do and one of its page’s name');

  console.log('Namespaces while a filter is typed');
  await go(page, '#/pages');
  await page.locator('.chips [data-o="tree"]').click();
  const say = page.locator('.chip-say');
  const before = await say.textContent();
  await filter.fill('spice');
  await sleep(250);
  check(/while you filter/.test(await say.textContent()), 'the line under the buttons says that the list is a plain one meanwhile', await say.textContent());
  await filter.fill('');
  await sleep(250);
  check(await say.textContent() === before && await page.locator('.tree-rows').count() === 1, 'and the groups come back with their words once the box is empty', await say.textContent());
  await page.locator('.chips [data-o="tree"]').click();
  check(errors.length === 0, 'no script errors (filters)', errors.join('\n'));
  await browser.close();
}

// ---------- All pages: a long list in parts, a tick changes only its row ----------
{
  for (let k = 0; k < 900; k++) fs.writeFileSync(`${VAULT}/pages/Zz ${String(k).padStart(3, '0')}.md`, '- x\n');
  const { browser, page, errors } = await open();
  await go(page, '#/pages');
  await page.waitForSelector('.pg-rows li');
  const drawn = () => page.locator('.pg-rows li').count();
  console.log('All pages with 900 pages more');
  check(await drawn() >= 150 && await drawn() < 700, 'opens with the first part of the list drawn', String(await drawn()));
  const down = async () => { for (let k = 0; k < 15 && !(await page.locator('.pg-rows a[data-page="Zz 899"]').count()); k++) { await page.evaluate(() => { const s = document.querySelector('.pane.act'); s.scrollTop = s.scrollHeight; }); await sleep(150); } };
  await down();
  check(await page.locator('.pg-rows a[data-page="Zz 899"]').count() === 1 && await page.locator('.more-tail').count() === 0, 'scrolling to the end draws the rest');
  // another tab, then this one again: where it was
  const top = await page.evaluate(() => { const s = document.querySelector('.pane.act'); s.scrollTop = 20000; return s.scrollTop; });
  await sleep(200);
  await page.keyboard.press('Control+t');
  await page.waitForSelector('.pg-rows', { state: 'detached' });
  await page.locator('.tab', { hasText: 'All pages' }).click();
  await page.waitForSelector('.pg-rows li');
  await sleep(100);
  const again = await page.evaluate(() => document.querySelector('.pane.act').scrollTop);
  check(top > 10000 && Math.abs(again - top) < 3, 'a tab shown again: the list is where it was, at once', `${top} → ${again}`);

  console.log('ticking pages');
  await page.evaluate(() => { document.querySelector('.pane.act').scrollTop = 0; });
  await page.locator('[data-a="select"]').click();
  await sleep(200);
  await down();
  const row = (n) => page.locator(`.pg-rows a[data-page="${n}"]`);
  const state = (n) => page.evaluate((x) => { const a = document.querySelector(`.pg-rows a[data-page="${x}"]`); return `${a.closest('li').classList.contains('chosen')} ${a.querySelector('input').checked}`; }, n);
  await page.evaluate(() => { for (const li of document.querySelectorAll('.pg-rows li')) li.__same = true; });
  const kept = () => page.evaluate(() => [...document.querySelectorAll('.pg-rows li')].every((li) => li.__same));
  await row('Zz 500').scrollIntoViewIfNeeded();
  const y0 = await page.evaluate(() => document.querySelector('.pane.act').scrollTop);
  await row('Zz 500').click({ position: { x: 150, y: 10 } });
  await sleep(100);
  check(await state('Zz 500') === 'true true' && await kept(), 'a tick changes its row, and no row is drawn again', `${await state('Zz 500')} ${await kept()}`);
  check(await page.evaluate(() => document.querySelector('.pane.act').scrollTop) === y0, 'the list stays where it is');
  await row('Zz 502').locator('input').click(); // (on the box itself)
  await sleep(100);
  check(await state('Zz 502') === 'true true', 'a click on the box itself ticks it', await state('Zz 502'));
  await row('Zz 502').locator('input').click();
  await sleep(100);
  check(await state('Zz 502') === 'false false', 'and takes the tick off again', await state('Zz 502'));
  await row('Zz 500').click({ position: { x: 150, y: 10 } });
  await row('Zz 505').locator('input').click({ modifiers: ['Shift'] });
  await sleep(100);
  check(await state('Zz 500') === 'true true' && await state('Zz 503') === 'true true' && await state('Zz 505') === 'true true' && await state('Zz 506') === 'false false', 'Shift takes all between', [await state('Zz 500'), await state('Zz 503'), await state('Zz 505'), await state('Zz 506')].join(' | '));
  check(/Delete 6 pages/.test(await page.locator('[data-a="delete"]').textContent()), 'the Delete button counts them', await page.locator('[data-a="delete"]').textContent());
  await row('Zz 510').focus();
  await page.keyboard.press('Enter');
  await sleep(100);
  check(await state('Zz 510') === 'true true' && await page.evaluate(() => document.activeElement?.dataset?.page) === 'Zz 510', 'Enter ticks the row the keyboard is on, and the keyboard stays there', await state('Zz 510'));
  check(await page.evaluate(() => location.hash) === '#/pages', '(still on All pages)');
  // rows not drawn yet are taken by Select all shown too, and come ticked
  await page.locator('input.filter').fill('zz');
  await sleep(300);
  await page.locator('[data-a="all"]').click();
  await sleep(150);
  check(/Delete 900 pages/.test(await page.locator('[data-a="delete"]').textContent()), 'Select all shown takes the rows further down too', await page.locator('[data-a="delete"]').textContent());
  await down();
  check(await state('Zz 899') === 'true true', 'and they come ticked');
  await page.locator('[data-a="none"]').click();
  await sleep(150);
  check(await page.locator('.pg-rows li.chosen, .pg-rows input').count() === 0, 'Done: no ticks left');
  // sorting starts at the top again, in the other order
  await page.locator('.pg-col[data-s="name"]').click();
  await sleep(200);
  check(/Zz 899/.test(await page.locator('.pg-rows li').first().textContent()), 'sorting Z to A: the last page first');
  check(errors.length === 0, 'no script errors (All pages)', errors.join('\n'));
  await browser.close();
}
process.exit(failures() ? 1 : 0);
