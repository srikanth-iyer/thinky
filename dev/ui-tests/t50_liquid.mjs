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
  console.log('the search box, used again');
  const { browser, page, errors } = await open();
  await wear(page, 'dew');
  await page.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('#histbar [data-a="search"]')).click()); await sleep(120);
  await page.keyboard.press('Escape'); await sleep(700);
  await page.keyboard.press('Control+Shift+P'); await sleep(1500);
  const box = await page.evaluate(() => { const b = /** @type {HTMLElement} */ (document.querySelector('.search-box')); return { own: b.classList.contains('lq-own'), clip: b.style.clipPath, glass: getComputedStyle(b).backdropFilter !== 'none', sheets: document.querySelectorAll('.lq').length }; });
  check(!box.own && !box.clip && box.glass && box.sheets === 0, 'shut while it was opening, then opened as the command list: whole, in its own glass', JSON.stringify(box));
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
if (failures()) process.exit(1);
