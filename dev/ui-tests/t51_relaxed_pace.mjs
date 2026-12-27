// Dec 26 (he asked: "I like the relaxing style. Let's do that in all the themes. The dew theme can keep it's own timings"):
// every look moves in Starling's times and curves, his own colours too; the Dew looks keep the ones they had. And slower
// never means stuck: what shows can be pressed at once, and a second press turns a movement round.
import fs from 'node:fs';
import { open, check, failures, sleep, go, write, lookIds, VAULT } from './lib.mjs';

const RELAXED = '0.4 0.25 0.5 0.4 0.4 | cubic-bezier(.27, 1.06, .18, 1) | cubic-bezier(.34, .8, .34, 1) | cubic-bezier(.5, .05, .15, .95) | cubic-bezier(.5, .05, .15, .95)';
const DEW = '0.26 0.21 0.34 0.28 0.26 | cubic-bezier(.22, 1, .36, 1) | cubic-bezier(.32, .72, 0, 1) | cubic-bezier(.45, 0, .2, 1) | cubic-bezier(.32, .72, 0, 1)';
/** the look's times and curves in the stylesheet, and what dom.js moves by */
const pace = (page) => page.evaluate(async () => {
  const cs = getComputedStyle(document.documentElement), v = (k) => cs.getPropertyValue(k).trim(), d = await import(/** @type {any} */ ('/dom.js'));
  return { css: [['open', 'close', 'slide', 'shut', 'bar'].map((k) => parseFloat(v(`--${k}-ms`))).join(' '), ...['open', 'close', 'slide', 'bar'].map((k) => v(`--${k}-ease`))].join(' | '),
    js: [[d.OPEN_MS, d.CLOSE_MS, d.SLIDE_OPEN_MS, d.SLIDE_CLOSE_MS].map((x) => x / 1000).join(' '), d.EASE, d.CLOSE_EASE, d.SLIDE_EASE].join(' | ') };
});
const js = (css) => { const [times, ...eases] = css.split(' | '); return [times.split(' ').slice(0, 4).join(' '), ...eases.slice(0, 3)].join(' | '); };

console.log('every look\'s times and curves');
fs.mkdirSync(VAULT + '/logseq/looks', { recursive: true });
write('logseq/looks/mine.txt', 'name: Mine\nkind: day\nbackground: #FFF6F9\n');
{
  const { browser, page, errors } = await open();
  const ids = await lookIds(page);
  check(ids.some((id) => id.startsWith('own-')) && ids.includes('dew'), 'his own colours are among them', ids.join(' '));
  for (const id of ids) {
    await page.evaluate((id) => /** @type {any} */ (window).leanApp.setSkin(id), id);
    const p = await pace(page), want = /^dew/.test(id) ? DEW : RELAXED;
    check(p.css === want && p.js === js(want), `${id}: ${/^dew/.test(id) ? 'its own' : 'the relaxed ones'}`, JSON.stringify(p));
  }
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}
console.log('slower is never stuck');
{
  write('pages/Pressed.md', '- one\n- two\n- three\n');
  const { browser, page, errors } = await open({ look: 'thinky' });
  // a day's arrow (in the margin) stays there while the day slides, and a second press turns the day round
  const f = await page.locator('.sheet.day.today .day-fold').boundingBox(), day = () => page.evaluate(() => { const s = /** @type {any} */ (document.querySelector('.sheet.day.today')); return s.sliding ? (s.slideShut ? 'shutting' : 'opening') : s.matches('.folded') ? 'shut' : 'open'; });
  const press = () => page.mouse.click(f.x + f.width / 2, f.y + f.height / 2);
  await press(); await sleep(150); await press();
  check(await day() === 'opening', 'a day pressed again while it folds: it opens again', await day());
  await sleep(150); await press();
  check(await day() === 'shutting', 'and pressed again while it opens: it folds', await day());
  await sleep(1200);
  check(await day() === 'shut', 'and ends folded', await day());
  // a menu's rows can be pressed as soon as they show
  await go(page, '#/page/Pressed'); await page.waitForSelector('.outline .blk');
  const dot = await page.locator('#main .outline .bul').first().boundingBox();
  await page.mouse.click(dot.x + dot.width / 2, dot.y + dot.height / 2, { button: 'right' });
  // (its last row, looked for frame by frame while the menu opens; a machine too slow to draw it part way can't tell)
  const row = await page.evaluate(() => new Promise((done) => {
    const m = document.querySelector('.pop.menu'), a = m.getAnimations()[0], of = a.effect.getComputedTiming().duration, r = [...m.querySelectorAll('button')].at(-1).getBoundingClientRect();
    let at = 0, frames = 0;
    const look = () => {
      if (a.playState !== 'running') { done({ at, frames, of }); return; }
      frames++;
      if (m.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) done({ at: Math.round(+a.currentTime), frames, of }); else requestAnimationFrame(look);
    };
    look();
  }));
  check(row.of === 400 && (row.at > 0 || row.frames < 4), 'a menu still opening: its last row can be pressed already', JSON.stringify(row));
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}
process.exit(failures() ? 1 : 0);
