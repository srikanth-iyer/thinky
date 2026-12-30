// The glass looks' liquid (ui/liquid.js): drops join when near and part when far; on a phone the menu and the bar
// are one sheet of glass; every other look is left as it was; reduced motion gets the shape without the movement.
import { open, check, failures, sleep, go, read, write } from './lib.mjs';

const PHONE = { viewport: { width: 390, height: 844 }, touch: true };
const state = (page) => page.evaluate(() => {
  const s = document.querySelector('#side'), r = s.getBoundingClientRect();
  return { sheets: document.querySelectorAll('.lq').length, x: Math.round(r.x), own: getComputedStyle(s).backdropFilter, curves: (document.querySelector('.lq-cut path')?.getAttribute('d')?.match(/M/g) ?? []).length };
});
const wear = (page, skin) => page.evaluate((k) => { document.documentElement.dataset.skin = k; }, skin);
const menu = (page) => page.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('#topbar [data-a="menu"]')).click());
{
  console.log('drops');
  const { browser, page, errors } = await open(PHONE);
  const n = await page.evaluate(async () => {
    const { outline, joined, REACH } = await import('/liquid.js');
    const curves = (gap) => (outline((x, y) => joined([{ x: 40, y: 40, w: 60, h: 40, r: 20 }, { x: 100 + gap, y: 40, w: 60, h: 40, r: 20 }], x, y), { x: 0, y: 0, w: 300, h: 120 }).match(/M/g) ?? []).length;
    return [curves(REACH), curves(REACH / 4), curves(-10)];
  });
  check(String(n) === '2,1,1', 'far apart two outlines, near or touching one', String(n));

  console.log('the menu and the bar');
  await menu(page); await sleep(900);
  const plain = await state(page);
  check(plain.sheets === 0 && plain.x === 0, 'another look: the menu opens as before, no sheet', JSON.stringify(plain));
  await menu(page); await sleep(700);
  await wear(page, 'dew');
  await menu(page); await sleep(2500);
  const on = await state(page);
  check(on.sheets === 1 && on.curves === 1 && on.own === 'none' && on.x === 8, 'one sheet with one outline, the menu inside it', JSON.stringify(on));
  await wear(page, 'thinky'); await sleep(200);
  check((await state(page)).sheets === 0, 'another look put on while it is open: the sheet goes');
  await wear(page, 'dew'); await sleep(200);
  check((await state(page)).sheets === 1, 'and comes back with the look');
  await menu(page); await sleep(2000);
  const off = await state(page);
  check(off.sheets === 0 && off.x < -200 && !await page.evaluate(() => document.body.classList.contains('lq-drawer')), 'shut: nothing left of it', JSON.stringify(off));
  // pressed again part way: it turns round, and ends where the last press says
  await menu(page); await sleep(120); await menu(page); await sleep(120); await menu(page); await sleep(2500);
  check((await state(page)).x === 8, 'pressed three times quickly: open');
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}
{
  console.log('smooth on a phone');
  const { browser, page, errors } = await open(PHONE);
  await write('pages/Long.md', Array.from({ length: 300 }, (_, i) => `- note ${i} with [[Link]]`).join('\n') + '\n');
  await go(page, '#/page/Long'); await wear(page, 'dew'); await sleep(900);
  const cdp = await browser.newBrowserCDPSession();
  const most = async (q) => { // how many elements the browser restyled at once, at most, while it opened and shut
    let n = 0; const on = (e) => { for (const v of e.value) if (v.name === 'UpdateLayoutTree') n = Math.max(n, v.args.elementCount ?? 0); };
    cdp.on('Tracing.dataCollected', on);
    await cdp.send('Tracing.start', { traceConfig: { includedCategories: ['devtools.timeline'] }, transferMode: 'ReportEvents' });
    for (let k = 0; k < 2; k++) { await page.evaluate((s) => /** @type {HTMLElement} */ (document.querySelector(s)).click(), q); await sleep(1100); if (!k && q.includes('date')) { await page.keyboard.press('Escape'); await sleep(500); break; } }
    const done = new Promise((ok) => cdp.once('Tracing.tracingComplete', ok)); await cdp.send('Tracing.end'); await done; cdp.off('Tracing.dataCollected', on);
    return n;
  };
  const notes = await page.evaluate(() => document.querySelectorAll('.blk').length), a = await most('#topbar [data-a="menu"]'), b = await most('#topbar [data-a="date"]');
  check(notes >= 300 && a > 0 && a < 300 && b > 0 && b < 300, 'the menu and the calendar open and shut over a long page without restyling it', JSON.stringify({ notes, a, b }));
  await menu(page);
  const seen = await page.evaluate(async () => { // the shape is cut once and slides: nothing about it but where it is changes
    const cut = new Set(), at = new Set();
    for (let k = 0; k < 14; k++) { await new Promise((ok) => requestAnimationFrame(ok)); const g = /** @type {HTMLElement} */ (document.querySelector('.lq-glass')); if (g) { cut.add(document.querySelector('.lq-cut path').getAttribute('d')); at.add(g.style.transform); } }
    return [cut.size, at.size];
  });
  check(seen[0] === 1 && seen[1] > 3, 'the menu and the bar slide in as one finished shape', String(seen));
  await sleep(1500); await menu(page); await sleep(1200);
  const press = await page.evaluate(async () => { // what already shows can be pressed
    /** @type {HTMLElement} */ (document.querySelector('#topbar [data-a="date"]')).click(); const t0 = performance.now();
    for (;;) {
      await new Promise((ok) => requestAnimationFrame(ok));
      const d = [...document.querySelectorAll('.cal-grid .day')].find((x) => x.textContent.trim() === '12'), r = d?.getBoundingClientRect(), t = performance.now() - t0;
      if (t > 2000 || (d && d.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))) return Math.round(t);
    }
  });
  check(press < 400, 'a day in the calendar can be pressed while it still opens', `${press} ms`);
  await sleep(900); await page.keyboard.press('Escape'); await sleep(500);
  const past = async (press, box) => page.evaluate(async ([press, box]) => { // how far its edges go past where they come to rest, and whether its glass is ever cut or see-through on the way
    /** @type {HTMLElement} */ (document.querySelector(press)).click(); const seen = []; let bare = 0; const t0 = performance.now();
    while (performance.now() - t0 < 1500) { await new Promise((ok) => requestAnimationFrame(ok)); const e = document.querySelector(box); if (!e) continue; const r = e.getBoundingClientRect(), c = getComputedStyle(e); seen.push([box === '.lq-glass' ? 0 : -r.left, r.right, r.bottom]); if (e.matches('.sb-glass') && (c.clipPath !== 'none' || c.opacity !== '1' || c.backdropFilter === 'none')) bare++; }
    const end = seen.at(-1); return { px: Math.round(Math.max(...seen.flatMap((s) => s.map((v, i) => v - end[i])))), bare, frames: seen.length };
  }, [press, box]);
  const m = await past('#topbar [data-a="menu"]', '.lq-glass'); await menu(page); await sleep(1200);
  const d = await past('#topbar [data-a="date"]', '.datepick'); await page.keyboard.press('Escape'); await sleep(500);
  const s = await past('#topbar [data-a="search"]', '.sb-glass');
  const back = () => page.evaluate(() => getComputedStyle(document.body, '::before').height), tall = await back(), size = page.viewportSize();
  await page.setViewportSize({ width: size.width, height: size.height - 300 }); await sleep(300); // (the keyboard comes)
  check(await back() === tall, 'the colours behind the page stay as the keyboard comes', `${tall} ${await back()}`);
  await page.keyboard.press('Escape'); await page.setViewportSize(size); await sleep(500);
  // (the menu's glass is as wide as the bar, so its end goes 24 to 26 px too far on this phone: the bounce he tried and liked, Dec 27)
  check([m, d, s].every((x) => x.px >= 5 && x.px <= (x === m ? 28 : 24)), 'the menu, the calendar and search go a little too far and settle', JSON.stringify({ m, d, s }));
  check(s.bare === 0, "search's glass is whole all the way", JSON.stringify(s));
  // Android's own text size makes every letter bigger: the calendar grows with them, and its four buttons stay in it
  const out = await page.evaluate(async () => {
    const root = document.documentElement, css = getComputedStyle(root), names = ['tiny', 'small', 'sub', 'ui', 'read', 'big', 'head', 'top'].map((n) => `--fs-${n}`), was = names.map((n) => parseFloat(css.getPropertyValue(n))), res = [];
    for (const k of [1, 1.15, 1.3, 1.6]) {
      names.forEach((n, i) => { if (was[i]) root.style.setProperty(n, `${was[i] * k}px`); });
      /** @type {HTMLElement} */ (document.querySelector('#topbar [data-a="date"]')).click(); await new Promise((ok) => setTimeout(ok, 900));
      const b = document.querySelector('.datepick').getBoundingClientRect();
      res.push(Math.round(Math.max(b.right - innerWidth, -b.left, ...[...document.querySelectorAll('.datepick button')].map((e) => { const r = e.getBoundingClientRect(); return Math.max(r.right - b.right, b.left - r.left); }))));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((ok) => setTimeout(ok, 500));
    }
    names.forEach((n) => root.style.removeProperty(n));
    return res;
  });
  check(out.every((n) => n <= 0), 'the calendar holds its buttons at every letter size', String(out));
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}
{
  console.log('the search box, used again');
  const { browser, page, errors } = await open();
  await wear(page, 'dew');
  await page.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('#histbar [data-a="search"]')).click()); await sleep(120);
  await page.keyboard.press('Escape'); await sleep(700);
  await page.keyboard.press('Control+Shift+P'); await sleep(1500);
  const box = await page.evaluate(() => { const b = /** @type {HTMLElement} */ (document.querySelector('.search-box')); return { own: b.classList.contains('lq-own'), clip: b.style.clipPath, glass: getComputedStyle(b.querySelector('.sb-glass')).backdropFilter !== 'none', sheets: document.querySelectorAll('.lq').length }; });
  check(!box.own && !box.clip && box.glass && box.sheets === 0, 'shut while it was opening, then opened as the command list: whole, in its own glass', JSON.stringify(box));
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}
{
  console.log('the commands and the menu\'s search (Dec 30: notes showed between the words, a second bar came beside the first, the page behind blinked)');
  const { browser, page, errors } = await open(PHONE);
  await wear(page, 'dew');
  const res = await page.evaluate(async () => {
    const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), $ = (q) => /** @type {HTMLElement} */ (document.querySelector(q)), box = $('.search-box'), app = /** @type {any} */ (window).leanApp;
    $('#topbar [data-a="menu"]').click(); await wait(1300);
    const bar = $('#side .searchbtn').getBoundingClientRect(); $('#side .searchbtn').focus(); // (as a finger's press does)
    const glass = $('.sb-glass'); $('#side .searchbtn').click(); box.getAnimations()[0].currentTime = 0;
    const r = glass.getBoundingClientRect(), mid = (r) => r.top + r.height / 2, off = Math.max(Math.abs(r.left - bar.left), Math.abs(r.right - bar.right), Math.abs(mid(r) - mid(bar)));
    await wait(900); app.closeSearch(); await wait(500);
    app.openCommands(); const at = (e) => e.getBoundingClientRect(), whole = [box.offsetWidth, box.offsetHeight];
    for (const a of document.getAnimations()) { a.pause(); a.currentTime = 100; }
    const b0 = at(box), i0 = at($('.search-box input')), one = { grows: b0.width / whole[0], words: i0.width / $('.search-box input').offsetWidth, off: Math.abs(b0.left + b0.width / 2 - innerWidth / 2), shown: +getComputedStyle($('.search-box input')).opacity };
    for (const a of document.getAnimations()) a.play(); await wait(900);
    let least = 1, on = true; (function f() { least = Math.min(least, +getComputedStyle(glass).opacity); if (on) requestAnimationFrame(f); })();
    $('.sb-mode').click(); await wait(200); $('.sb-mode').click(); await wait(900); on = false;
    return { off, least, body: document.body.className, box: box.className, from: glass.style.transformOrigin + box.style.transformOrigin, one };
  });
  // what covers the whole screen (the notes, the dimming) is on the same layers as the window opens and once it is open: a new one at the end is drawn from nothing, and the
  // notes behind it blinked on his phone (Dec 30). No film shows it: each of its frames waits until all is drawn
  const cdp = await page.context().newCDPSession(page); let layers = []; cdp.on('LayerTree.layerTreeDidChange', (e) => { layers = e.layers ?? layers; }); await cdp.send('DOM.enable'); await cdp.send('LayerTree.enable');
  const big = () => layers.filter((l) => l.drawsContent && l.width >= 390 && l.height >= 844).map((l) => l.layerId);
  await page.evaluate(() => /** @type {any} */ (window).leanApp.closeSearch()); await sleep(900);
  for (const [what, menu, q] of [['the commands', false, ''], ['search from the menu', true, '#side .searchbtn'], ['a dialog', false, 'dialog'], ['the side menu', true, 'none']]) {
    const rest = big();
    if (menu && q !== 'none') { await page.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('#topbar [data-a="menu"]')).click()); await sleep(1300); }
    await page.evaluate(async (q) => { if (q === 'none') /** @type {HTMLElement} */ (document.querySelector('#topbar [data-a="menu"]')).click(); else if (q === 'dialog') { const { promptBox } = await import(/** @type {any} */ ('/popups.js')); promptBox({ title: 'A name' }); } else if (q) /** @type {HTMLElement} */ (document.querySelector(q)).click(); else /** @type {any} */ (window).leanApp.openCommands(); }, q);
    await sleep(120); const first = big(); await sleep(1200); const late = big().filter((l) => !first.includes(l));
    check(first.some((l) => !rest.includes(l)) && !late.length, `${what}: nothing behind it is drawn on a new layer as it comes to rest`, `${first.length - rest.length} more at first, ${late.length} new later`);
    await page.keyboard.press('Escape'); await sleep(900);
  }
  check(res.off < 1, 'the menu\'s search starts as wide as its bar, over the middle of it', String(res.off));
  check(res.one.grows > .6 && res.one.grows < .95 && Math.abs(res.one.grows - res.one.words) < .01 && res.one.off < 1 && res.one.shown > .05, 'the commands spring from their own middle, words and all (he asked, Dec 30)', JSON.stringify(res.one));
  check(res.least === 1 && !/lq-leap/.test(res.box) && !res.from && !/to-search/.test(res.body), 'commands, search, commands, quickly: its glass never fades, and nothing is left over', JSON.stringify(res));
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}
{
  console.log('reduced motion');
  const { browser, page, errors } = await open(PHONE);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await wear(page, 'dew'); await menu(page); await sleep(150);
  const on = await state(page);
  check(on.sheets === 1 && on.x === 8, 'the joined shape, there at once', JSON.stringify(on));
  await menu(page); await sleep(150);
  check((await state(page)).sheets === 0, 'and gone at once');
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}
{
  console.log('small drops in the page');
  const { browser, page, errors } = await open();
  const drops = () => page.evaluate(() => ({ now: document.querySelectorAll('.lq-drops').length, held: document.querySelectorAll('.lq-held').length }));
  const none = async (what) => { await sleep(1500); const d = await drops(); check(!d.now && !d.held, `${what}: nothing left of it, every mark back`, JSON.stringify(d)); };
  const rows = () => page.locator('.sheet .outline').first().locator('.blk').count();
  await page.waitForSelector('.sheet .outline .blk');
  await wear(page, 'thinky');
  await page.locator('.add-end:visible').first().click(); await sleep(60);
  check((await drops()).now === 0, 'another look: none');
  await page.keyboard.press('Escape'); await sleep(200);
  await wear(page, 'dew');
  const n = await rows();
  await page.locator('.sheet .outline .blk > .bc').filter({ hasText: 'cold-proving' }).first().click(); await sleep(200);
  await page.keyboard.press('End'); await page.keyboard.press('Enter'); await sleep(60);
  const one = await drops();
  check(one.now === 1 && one.held === 2 && await rows() === n + 1 && await page.evaluate(() => document.activeElement?.className === 'ed'), 'Enter: a drop, and the new note takes typing at once', JSON.stringify(one));
  await page.keyboard.type('first');
  for (let k = 0; k < 9; k++) await page.keyboard.press('Enter');
  check((await drops()).now <= 4, 'Enter held down: only the last few still move');
  await none('Enter');
  const words = () => page.evaluate(() => /** @type {any} */ (document.activeElement).value);
  for (let k = 0; k < 9 && await words() !== 'first'; k++) await page.keyboard.press('Backspace'); // (one Enter stepped out of the parent)
  await none('Backspace');
  check(await words() === 'first' && await rows() === n + 1, 'the notes are as typed');
  await page.keyboard.press('Shift+Enter'); await sleep(60);
  check(await page.evaluate(() => document.getAnimations().some((a) => /** @type {any} */ (a.effect).getKeyframes().some((k) => /translate\(.*, -[1-9]/.test(k.transform)))), 'a new line in a note: what is below moves down slowly');
  await page.keyboard.press('Escape'); await sleep(900);
  await page.locator('.add-end:visible').first().click(); await none('the "+"');
  await page.keyboard.press('Escape');
  const fold = page.locator('.sheet .outline .has-kids > .fold').first();
  if (await fold.count()) { for (let k = 0; k < 3; k++) { await fold.evaluate((e) => /** @type {HTMLElement} */ (e).click()); await sleep(90); } await none('a fold pressed three times'); }
  // (a review found Enter near the end of 1,000 notes took a second, and the notes below hopping when the next Enter came quickly)
  const long = await page.evaluate(async () => {
    const { float, drift } = await import(/** @type {any} */ ('/liquid.js'));
    const e = document.body.appendChild(document.createElement('div')), top = () => e.getBoundingClientRect().top + 0;
    e.style.cssText = 'position:fixed;left:0;top:300px;width:9px;height:9px';
    float(e, 0, -30); const first = top(); // (it had moved down 30: drawn where it was)
    const run = e.getAnimations()[0]; run.pause(); run.currentTime = 100; const mid = top(), was = drift(e);
    e.style.top = '330px'; float(e, 0, -30); const next = top(), on = drift(e); // (moved again on its way)
    e.remove();
    return { first, mid, next, v: was.vy, v2: on.vy };
  });
  check(Math.abs(long.first - 270) < 1 && long.mid > 272 && long.mid < 300 && Math.abs(long.next - long.mid) < 1 && Math.abs(long.v - long.v2) < 1 && long.v > 20, 'moved again on its way: it goes on from there, as fast as it went', JSON.stringify(long));
  const day = await page.evaluate(async () => { const { lively } = await import(/** @type {any} */ ('/dom.js')); return [1, 1.3, 1.7].map((k) => lively({ duration: 340 * k, easing: 'linear' }, 700, k).duration); });
  check(day[0] < day[1] && day[1] < day[2] && day[2] < 1000, 'a longer day takes slightly longer to open here too, and comes to rest within the second its spring is drawn for', JSON.stringify(day));
  // the To-dos list: its box pressed twice (it waits for its drop): ticked once, no message that it changed elsewhere
  write('pages/Twice.md', '- TODO press me twice\n');
  await page.evaluate(() => window.leanApp.rescan()); await sleep(300);
  await go(page, '#/todos');
  const box = page.locator('.todo-item', { hasText: 'press me twice' }).locator('input[type="checkbox"]').first();
  await box.click(); await sleep(250); await box.click({ force: true, timeout: 500 }).catch(() => {}); await sleep(900);
  check(/^- DONE press me twice/.test(read('pages/Twice.md')) && !/somewhere else/.test(await page.locator('#toast').innerText().catch(() => '')), 'a to-do in the list pressed twice: ticked once, and no message', JSON.stringify([read('pages/Twice.md'), await page.locator('#toast').innerText().catch(() => '')]));
  await go(page, '#/journals'); await page.waitForSelector('.add-end');
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('.add-end:visible').first().click(); await sleep(60);
  check((await drops()).now === 0, 'reduced motion: none');
  await browser.close();
}
{
  console.log('the highlight as the menu opens (Dec 27: it blinked once: two of them lay on each other for 0.1 s as the menu landed)');
  for (const look of ['dew', 'dewnight']) {
    const { browser, page, errors } = await open({ ...PHONE, look }); await sleep(400);
    const lit = () => page.evaluate(async () => { // how strongly the row it is on is lit in each frame: its own colour and the one that glides, together
      const seen = [], alpha = (c) => (c === 'transparent' ? 0 : +(c.match(/[\d.]+/g)?.[3] ?? 1)), row = document.querySelector('.nav a[aria-current="page"]'), nav = row.closest('.nav'), t0 = performance.now();
      /** @type {HTMLElement} */ (document.querySelector('#topbar [data-a="menu"]')).click();
      while (performance.now() - t0 < 1700) { await new Promise((ok) => requestAnimationFrame(ok)); const p = getComputedStyle(nav, '::before'); seen.push(+(alpha(getComputedStyle(row).backgroundColor) + (p.display === 'none' ? 0 : alpha(p.backgroundColor) * +p.opacity)).toFixed(3)); }
      return { low: Math.min(...seen), high: Math.max(...seen), rest: seen.at(-1), frames: seen.length };
    });
    const first = await lit(); await menu(page); await sleep(900); const again = await lit();
    for (const [s, n] of /** @type {const} */ ([[first, 'opened'], [again, 'opened again']])) check(s.rest > .05 && s.low === s.rest && s.high === s.rest, `${look}, ${n}: one highlight, equally strong in every frame`, JSON.stringify(s));
    check(errors.length === 0, 'no errors', errors.join(' | '));
    await browser.close();
  }
}
{
  console.log('a fold moves every dot that shows (Dec 28: only the first 8 right under it did, and a turned one jumped)');
  for (const [name, at, look] of /** @type {const} */ ([['laptop', {}, 'dew'], ['phone', PHONE, 'dewnight']])) {
    write('pages/Folds.md', '- top\n' + Array.from({ length: 14 }, (_, i) => `\t- row ${i}\n${i % 3 ? '' : i === 6 ? '\t\t- deep a\n\t\t\t- deeper\n\t\t- deep b\n' : '\t  collapsed:: true\n\t\t- hidden\n'}`).join('') + '- after\n');
    const { browser, page, errors } = await open({ ...at, look });
    await page.evaluate(() => window.leanApp.rescan()); await go(page, '#/page/Folds'); await sleep(500);
    const film = () => page.evaluate(async () => { // the page's first note folded or opened, frame by frame
      const o = document.querySelector('.sheet .outline'), kids = () => [...o.querySelectorAll('.blk')].filter((d) => !(/** @type {HTMLElement} */ (d).hidden) && !/^(top|after)/.test(/** @type {HTMLElement} */ (d).innerText.trim()));
      const ringed = () => kids().map((d) => d.querySelector('.bul')).filter((b) => b.parentElement.matches('.collapsed')), ring = (b) => parseFloat(getComputedStyle(b, '::after').boxShadow.match(/([\d.e+-]+)px$/)?.[1] ?? '0');
      const shut = kids().length > 0, rings = [];
      /** @type {HTMLElement} */ (o.querySelector('.has-kids > .fold')).click();
      const all = kids().map((d) => d.querySelector('.bul')), held = all.filter((b) => b.matches('.lq-held')).length, t0 = performance.now();
      const next = [...o.querySelectorAll('.blk')].find((d) => /^after/.test(/** @type {HTMLElement} */ (d).innerText.trim()));
      let foot = 0, both = 0, over = -99;
      while (performance.now() - t0 < 1500) {
        await new Promise((ok) => requestAnimationFrame(ok)); const p = document.querySelector('.lq-drops path'); rings.push(ring(ringed()[0] ?? all[0]));
        if (p) { const b = p.getBoundingClientRect().bottom; foot = Math.max(foot, b); over = Math.max(over, Math.round(b - next.getBoundingClientRect().top)); if (!document.querySelector('.lq-held')) both++; }
      }
      return { shut, dots: all.length, held, foot: Math.round(foot), over, last: Math.round(all.at(-1).getBoundingClientRect().bottom), both, first: rings[0], hop: Math.max(...rings.slice(1).map((r, i) => Math.abs(r - rings[i]))) };
    });
    const shut = await film(), opened = await film();
    check(shut.shut && !opened.shut && shut.dots === 17 && shut.held === 17 && opened.held === 17, `${name}: all 17 dots take part, the deeper ones too, shutting and opening`, JSON.stringify([shut, opened]));
    check(Math.abs(opened.foot - opened.last) < 14 && opened.over < 4 && shut.over < 4, `${name}: a drop comes down to the last of them, and in no frame onto the next note`, JSON.stringify([shut, opened]));
    check(shut.first > 3 && opened.first < 1 && opened.hop < 2, `${name}: the ring round a folded one goes and comes with it, never at once`, JSON.stringify([shut, opened]));
    check(!shut.both && !opened.both, `${name}: never a drop and the dot itself together (a darker flash)`, JSON.stringify([shut, opened]));
    const turn = (second, wait) => page.evaluate(async ([second, wait]) => { // folds or opens the first note, then presses second on its way: how much of the drops' picture was somewhere else a frame later
      const press = (q) => /** @type {HTMLElement} */ (document.querySelector(`.sheet .outline ${q} > .fold`)).click(), frame = () => new Promise((ok) => requestAnimationFrame(ok));
      const ink = () => { // the heights on the screen where there is a drop, every 4 px
        const at = new Set();
        for (const p of document.querySelectorAll('.lq-drops path')) for (const d of p.getAttribute('d').split('M').slice(1)) { // (each closed curve of it)
          const m = /** @type {any} */ (p).getScreenCTM(), ys = [...d.matchAll(/-?[\d.]+ (-?[\d.]+)/g)].map((n) => +n[1] * m.d + m.f);
          for (let y = Math.min(...ys); y <= Math.max(...ys); y += 4) at.add(Math.round(y));
        }
        return [...at];
      };
      press('.has-kids'); await new Promise((ok) => setTimeout(ok, wait)); await frame();
      const a = ink(), t = performance.now(); press(second); await frame(); const b = ink(), near = 30 + 1.8 * (performance.now() - t);
      const lost = (x, y) => x.filter((v) => !y.some((w) => Math.abs(v - w) <= near)).length;
      return { had: a.length, gone: lost(a, b), come: lost(b, a) };
    }, [second, wait]);
    for (const way of ['shutting', 'opening']) { // pressed again part way: every drop goes on from where it is
      const s = await turn('.has-kids', 190);
      check(s.had > 5 && s.gone + s.come === 0, `${name}: turned back while ${way}, every drop goes on from where it is`, JSON.stringify(s));
      await sleep(1500);
      if (way === 'shutting') await film();
    }
    // a note in it folded while the first still opens: the other dots go on to their places
    await film();
    const s = await turn('.has-kids ~ .has-kids', 200);
    check(s.had > 5 && s.gone + s.come === 0, `${name}: a note in it folded meanwhile: the others' drops go on, and its own dot isn't there before its drop`, JSON.stringify(s));
    await sleep(1500);
    const left = await page.evaluate(() => [document.querySelectorAll('.lq-drops').length, document.querySelectorAll('.lq-held').length]);
    check(!left[0] && !left[1] && errors.length === 0, `${name}: nothing left of it, no errors`, JSON.stringify([left, errors]));
    await wear(page, 'thinky');
    await page.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('.sheet .outline .has-kids > .fold')).click()); await sleep(60);
    check(await page.evaluate(() => !document.querySelector('.lq-drops, .lq-held')), `${name}: another look: no drops`);
    await browser.close();
  }
}
if (failures()) process.exit(1);
