// Starling and Starling night (Dec 25): the light at the top of a page runs once as a page opens and rests beside the
// page's name; a tick opens a ring. With movement off nothing moves, and no other look has any of it.
import { open, check, failures, sleep, go, write } from './lib.mjs';
write('pages/Lit two.md', '- a line\n');
const light = (page) => page.evaluate(() => { const el = [...document.querySelectorAll('.pane')].find((e) => e.offsetWidth); const cs = getComputedStyle(el, '::before');
  return { drawn: cs.content !== 'none', runs: el.getAnimations({ subtree: true }).filter((a) => a.effect.pseudoElement === '::before' && a.effect.target === el).map((a) => a.effect.getTiming().duration), rest: el.style.getPropertyValue('--sky-x') }; });
const still = async (page) => { await sleep(300); for (let i = 0; i < 60 && (await light(page)).runs.length; i++) await sleep(100); }; // (until the light has come to rest)
const tick = async (page) => { await page.locator('.sheet input.todo').first().click(); return page.evaluate(() => document.querySelectorAll('.tick-ring').length); };
for (const look of ['starling', 'starlingnight']) {
  write('pages/Lit one.md', '- TODO tick me\n- a line\n');
  const { browser, page, errors } = await open({ look });
  await go(page, '#/page/Lit one'); await page.waitForSelector('.outline .blk');
  const one = await light(page);
  check(one.drawn && one.runs.length > 0 && one.runs.every((d) => d === 3000), `${look}: the light runs as a page opens`, JSON.stringify(one));
  await go(page, '#/page/Lit two'); await still(page);
  const two = await light(page);
  await go(page, '#/page/Lit one'); await still(page);
  const again = await light(page);
  const sits = await page.evaluate(() => { const el = [...document.querySelectorAll('.pane')].find((e) => e.offsetWidth), v = (k) => parseFloat(el.style.getPropertyValue(k)), box = el.getBoundingClientRect(), name = document.createRange(); name.selectNodeContents(el.querySelector('.page-title'));
    return { from: v('--sky-from') + box.left, to: v('--sky-to') + box.left, name: name.getBoundingClientRect().right, tools: el.querySelector('.title-row button').getBoundingClientRect().left, warm: box.left + box.width * (1.5 - v('--sky-x') / 100) }; });
  check(two.runs.length === 0 && again.runs.length === 0 && sits.from > sits.name && sits.to < sits.tools && Math.abs(sits.warm + 16 - sits.to) < 2, 'and rests after the page\'s name, its warm end short of the page\'s buttons', JSON.stringify(sits));
  // the sidebar hidden and shown: the light is still after the name (it was measured while the page slid)
  const after = () => page.evaluate(() => { const el = [...document.querySelectorAll('.pane')].find((e) => e.offsetWidth), box = el.getBoundingClientRect(), name = document.createRange(); name.selectNodeContents(el.querySelector('.page-title'));
    return Math.round(parseFloat(el.style.getPropertyValue('--sky-from')) + box.left - name.getBoundingClientRect().right); });
  const gaps = [await after()];
  for (let k = 0; k < 2; k++) { await page.locator('[data-a="side"]:visible').first().click(); await sleep(900); gaps.push(await after()); }
  check(gaps.every((g) => g >= 12), 'and still after it with the sidebar hidden, and shown again', gaps.join(' '));
  await go(page, '#/pages'); await page.waitForSelector('.pg-rows, .rows');
  check(await page.evaluate(() => [...document.querySelectorAll('.pane')].find((e) => e.offsetWidth).style.getPropertyValue('--sky-h')) === '0px', 'a list has no dots');
  await go(page, '#/page/Lit one'); await still(page);
  // two pages in a row: the light under way goes on, and still ends at rest
  await go(page, '#/page/Lit two'); await sleep(700); await go(page, '#/page/Lit one');
  check((await light(page)).runs.length === 1, 'a light already under way is not begun again');
  await still(page);
  check((await light(page)).rest === again.rest, 'and it ends where it rests');
  check(await tick(page) === 1, 'a tick opens one ring'); await sleep(1200);
  check(await page.locator('.tick-ring').count() === 0, 'and it is gone after');
  check(await page.evaluate(async () => { const d = await import('/dom.js'); return d.OPEN_MS === 400 && d.CLOSE_MS === 250 && d.SLIDE_OPEN_MS === 500 && d.SLIDE_CLOSE_MS === 400; }), 'the look\'s own times are used by what the app moves itself');
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}
{
  write('pages/Lit one.md', '- TODO tick me\n- a line\n');
  const { browser, page } = await open({ look: 'thinky' });
  await go(page, '#/page/Lit one'); await page.waitForSelector('.outline .blk');
  const l = await light(page);
  check(!l.drawn && !l.runs.length && await tick(page) === 0, 'thinky has no light and no ring', JSON.stringify(l));
  await browser.close();
}
{
  write('pages/Lit one.md', '- TODO tick me\n- a line\n');
  const { browser, page } = await open({ look: 'starling' });
  await page.emulateMedia({ reducedMotion: 'reduce' }); await still(page); // (the first page's light, begun before)
  await go(page, '#/page/Lit two'); await page.waitForSelector('.outline .blk'); await go(page, '#/page/Lit one'); await sleep(300);
  const l = await light(page);
  check(l.drawn && !l.runs.length && await tick(page) === 0, 'less movement asked for: the light is there and still, no ring', JSON.stringify(l));
  await browser.close();
}
// scrolling (Dec 27, "the top part of the graphics show some discoloration when scrolling down"): the phone's bar and the pinned
// parents have the very colour of the page they lie on, wherever the page is, and the light scrolls away uncovered. No dots at the foot
write('pages/Long lit.md', '- the parent of them all\n' + Array.from({ length: 60 }, (_, i) => `\t- line ${i}\n`).join(''));
for (const [look, touch, scale] of /** @type {const} */ ([['starling', true, 1], ['starlingnight', true, 1], ['starlingnight', true, 1.25], ['starlingnight', false, 1]])) {
  const { browser, page, errors } = await open({ look, viewport: touch ? { width: 390, height: 844 } : { width: 1366, height: 768 }, touch }), at = `${look}, ${touch ? 'phone' : 'laptop'}${scale === 1 ? '' : ', larger notes'}`, eye = await browser.newPage();
  await page.evaluate((s) => document.documentElement.style.setProperty('--text-scale', String(s)), scale);
  await go(page, '#/page/Long lit'); await page.waitForSelector('.outline .blk'); await still(page);
  check(await page.evaluate(() => getComputedStyle(document.querySelector('#col'), '::after').content) === 'none', `${at}: nothing at the window's foot`);
  const x = await page.evaluate(() => Math.round(innerWidth > 860 ? document.querySelector('.sheet').getBoundingClientRect().left + 1 : document.querySelector('#topbar [data-a="search"]').getBoundingClientRect().left)); // (a column with no word, dot or button in it that crosses the bar and the pinned parents)
  const column = async () => { const d = (await page.screenshot({ clip: { x, y: 0, width: 1, height: 130 } })).toString('base64'); return eye.evaluate(async (d) => { const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); const g = new OffscreenCanvas(1, 130).getContext('2d'); g.drawImage(i, 0, 0); return [...g.getImageData(0, 0, 1, 130).data]; }, d); };
  await page.addStyleTag({ content: '.sheet, .pane::before { visibility: hidden !important; } .pins { visibility: visible; }' }); // (colours only: the words and dots that pass under are left out)
  const top = await column(), plain = await page.evaluate(() => { const c = document.createElement('i'); c.style.color = 'var(--bg)'; document.body.append(c); const v = getComputedStyle(c).color.match(/\d+/g).map(Number); c.remove(); return v; });
  const tint = Math.max(...Array.from({ length: 130 - (touch ? 0 : 60) }, (_, i) => (touch ? i : i + 60)).flatMap((y) => plain.map((v, k) => Math.abs(top[y * 4 + k] - v)))); // (a laptop: from under the window's own strip)
  check(tint <= 1, `${at}: at the top only the dots, no tint (Dec 28: "remove it and just leave the dots")`, String(tint));
  const off = [];
  for (const y of [15, 40, 100, 150, 190, 250, 600]) {
    await page.evaluate((v) => { (innerWidth > 860 ? document.querySelector('#main') : document.scrollingElement).scrollTop = v; }, y); await sleep(500);
    if (touch && y === 15) check(!await page.evaluate(() => document.querySelector('#topbar').classList.contains('lifted')), `${at}: the light scrolls a little and is not covered`);
    const seen = await column(), hide = await page.addStyleTag({ content: '#topbar, .pins { visibility: hidden !important; transition: none !important; }' }), page0 = await column();
    await hide.evaluate((e) => /** @type {Element} */ (e).remove());
    off.push(Math.max(...seen.map((v, i) => Math.abs(v - page0[i]))));
  }
  check(await page.evaluate(() => [...document.querySelectorAll('.pins')].some((e) => !(/** @type {HTMLElement} */ (e).hidden))) && off.every((n) => n <= 3), `${at}: scrolled, what is held at the top has the page's own colour`, off.join(' '));
  if (touch) { // the bar gone up under a finger, and back: still
    await page.evaluate(() => { scrollTo(0, 90); document.querySelector('#topbar').classList.add('away'); }); await sleep(700);
    const seen = await column(), hide = await page.addStyleTag({ content: '#topbar { visibility: hidden !important; }' }), page0 = await column(); await hide.evaluate((e) => /** @type {Element} */ (e).remove());
    check(seen.every((v, i) => Math.abs(v - page0[i]) <= 3), `${at}: and its soft edge, with the bar out of sight`);
  }
  check(errors.length === 0, `${at}: no errors`, errors.join(' | '));
  await browser.close();
}
// the bar covers the page before any words are under it: the day's name and a page's path stand above the page's name
write('pages/Lit___in___Deep.md', Array.from({ length: 60 }, (_, i) => `- line ${i}\n`).join(''));
{
  const { browser, page } = await open({ look: 'starling', viewport: { width: 390, height: 844 }, touch: true });
  for (const [hash, first] of [['#/journals', '.weekday'], ['#/page/Lit%2Fin%2FDeep', '.ns-path'], ['#/page/Lit two', '.page-title']]) {
    if (hash.includes('two')) write('pages/Lit two.md', Array.from({ length: 60 }, (_, i) => `- line ${i}\n`).join(''));
    await go(page, hash); await page.waitForSelector(first); await still(page);
    const bad = await page.evaluate(async (first) => { const bar = document.querySelector('#topbar'), out = []; let covered = 0;
      for (let y = 0; y <= 80; y += 4) { scrollTo(0, y); await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); const under = document.querySelector(first).getBoundingClientRect().top <= bar.offsetHeight, on = bar.classList.contains('lifted'); covered += +on; if (under !== on && y > 4) out.push(y); }
      return [covered, ...out]; }, first);
    check(bad.length === 1 && bad[0] > 3, `phone, ${hash}: the bar is there as the first words come under it, not before`, bad.join(' '));
  }
  // another look put on while the page is scrolled (night falls): the bar is there at once
  await page.evaluate(() => { window.leanApp.showSkin('thinky'); }); await sleep(300); await page.evaluate(() => scrollTo(0, 300)); await sleep(300);
  await page.evaluate(() => { window.leanApp.showSkin('starlingnight'); }); await sleep(300);
  check(await page.evaluate(() => document.querySelector('#topbar').classList.contains('lifted')), 'Starling night put on while the page is scrolled: the bar covers the words under it');
  // Find's strip moves the page down: no edge across the bar
  await page.evaluate(() => scrollTo(0, 0)); await sleep(300); await page.evaluate(() => window.leanApp.find.open()); await sleep(600); // (it glides in)
  const eye = await browser.newPage(), steps = [];
  for (const y of [0, 10, 25, 40, 120]) {
    await page.evaluate((v) => scrollTo(0, v), y); await sleep(450);
    const d = (await page.screenshot({ clip: { x: 3, y: 0, width: 1, height: 130 } })).toString('base64');
    steps.push(await eye.evaluate(async (d) => { const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); const g = new OffscreenCanvas(1, 130).getContext('2d'); g.drawImage(i, 0, 0); const a = g.getImageData(0, 0, 1, 130).data; return Math.max(...a.slice(4).map((v, k) => Math.abs(v - a[k]))); }, d));
  }
  check(steps.every((n) => n <= 4), 'Starling night with Find open: no edge of colour across the bar as the page scrolls', steps.join(' '));
  await browser.close();
}
if (failures()) process.exit(1);
