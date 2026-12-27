// Starling and Starling night (Dec 25): the light at the top of a page runs once as a page opens and rests beside the
// page's name; a tick opens a ring. With movement off nothing moves, and no other look has any of it.
import { open, editBlock, check, failures, sleep, go, write } from './lib.mjs';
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
// the strip of dots at the window's foot (Dec 26): never over the note being written, away with the phone's toolbar, only by day
const foot = (page) => page.evaluate(() => { const cs = getComputedStyle(document.querySelector('#col'), '::after'), end = innerWidth > 860 ? document.querySelector('#col').getBoundingClientRect().bottom : innerHeight; return { on: cs.content !== 'none', shown: +cs.opacity, top: end - parseFloat(cs.height) - parseFloat(cs.paddingTop) }; });
write('pages/Long foot.md', Array.from({ length: 60 }, (_, i) => `- line ${i}\n`).join(''));
for (const touch of [false, true]) {
  const { browser, page, errors } = await open({ look: 'starling', viewport: touch ? { width: 390, height: 844 } : { width: 1366, height: 768 }, touch }), at = touch ? 'phone' : 'laptop';
  await go(page, '#/page/Long foot'); await page.waitForSelector('.outline .blk');
  const f = await foot(page);
  check(f.on && f.shown === 1, `${at}: dots at the window's foot`, JSON.stringify(f));
  await editBlock(page, 'line 5'); await sleep(600);
  if (touch) check((await foot(page)).shown === 0, 'phone: away while the toolbar is there');
  for (let i = 0; i < 25; i++) await page.keyboard.press('ArrowDown');
  await sleep(300);
  const low = await page.evaluate(() => document.activeElement.getBoundingClientRect().bottom);
  if (!touch) check(low > 400 && low <= f.top + 1, 'laptop: the note being written stops above them', `${low} ${f.top}`);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { for (const e of [document.scrollingElement, document.querySelector('#main')]) e.scrollTo(0, 1e6); }); await sleep(300);
  const last = await page.evaluate(() => [...document.querySelectorAll('.outline .bc')].pop().getBoundingClientRect().bottom);
  check(last < f.top, `${at}: the last note scrolls clear of them`, `${last} ${f.top}`);
  check(errors.length === 0, `${at}: no errors`, errors.join(' | '));
  await browser.close();
}
for (const look of ['starlingnight', 'thinky', 'dew']) { const { browser, page } = await open({ look }); check(!(await foot(page)).on, `${look}: none`); await browser.close(); }
if (failures()) process.exit(1);
