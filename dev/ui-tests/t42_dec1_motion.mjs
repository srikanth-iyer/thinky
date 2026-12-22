// Two looks he asked for in his notes of Dec 1 and Nov 27:
//  1. a fold arrow inside a linked reference: the sub-notes under it slide open and shut (dom.js
//     slideRowList, the same wipe as a note's fold arrow in its page), instead of appearing at once;
//  2. Settings → What's new (and every other box in Settings that opens and shuts): it slides open and
//     shut (dom.js smoothDetails) instead of jumping, and grows smoothly when the notes have loaded;
//  3. a new note at the top of a page: a row of its own above the first note (editor.js addStart), with
//     a small faint "+" where that note's dot would be, the same size as the one at the end; a click
//     turns the "+" into the new note's dot in place, nothing else moves, and the "+" slides back in
//     above once writing stops.
// Each check reads the movement in the same step as the click (the page's own clock), so a slow machine
// can't miss it.
import { open, check, failures, sleep, go, write, read } from './lib.mjs';

write('pages/Top.md', '- first\n\t- under first\n- second\n');
write('pages/Meeting notes.md', '- Talked to [[Tobias Wren Okafor]] about brine\n\t- first point\n\t\t- a detail\n\t\t- another detail\n\t- second point\n');

const { browser, page, errors } = await open();
// (What's new reads GitHub's list of releases: a made-up list, so the test needs no network)
await page.route('https://api.github.com/**', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify([
  { tag_name: 'build-62', name: 'thinky version 0.6.11', published_at: '2026-11-27T05:20:00Z', body: '- smooth motion everywhere\n- two fixes' },
  { tag_name: 'build-61', name: 'thinky version 0.6.10', published_at: '2026-11-25T22:00:00Z', body: '- menu filter\n- Move to page' },
  { tag_name: 'build-60', name: 'thinky version 0.6.9', published_at: '2026-11-25T12:00:00Z', body: '- older news' },
]) }));

console.log('1. a fold arrow inside a linked reference slides');
await go(page, '#/page/Tobias%20Wren%20Okafor');
await page.waitForSelector('.refnote .refhit');
await sleep(500);
const click = (words) => page.evaluate((words) => {
  const note = [...document.querySelectorAll('.refnote')].find((n) => n.textContent.includes('Talked to'));
  const row = [...note.querySelectorAll('.refhit')].find((r) => r.textContent.trim().startsWith(words));
  row.querySelector(':scope > .fold').click();
  const kids = [...note.querySelectorAll('.refhit')].filter((r) => /detail/.test(r.textContent));
  return { moving: kids.filter((r) => r.getAnimations().length).length, shown: kids.filter((r) => !r.hidden).length };
}, words);
const details = () => page.evaluate(() => [...document.querySelectorAll('.refnote .refhit')].filter((r) => /detail/.test(r.textContent)).map((r) => ({ shown: !r.hidden, moving: r.getAnimations().length > 0, clip: r.style.overflow })));
let m = await click('first point');
check(m.moving === 2 && m.shown === 2, 'opening: the two sub-notes slide open', JSON.stringify(m));
await sleep(450);
check((await details()).every((d) => d.shown && !d.moving && !d.clip), 'then they show, still, nothing clipped', JSON.stringify(await details()));
m = await click('first point');
check(m.moving === 2 && m.shown === 2, 'folding: they stay on screen while they slide shut', JSON.stringify(m));
await sleep(450);
check((await details()).every((d) => !d.shown && !d.clip), 'then they are hidden', JSON.stringify(await details()));
// the whole reference folds the same way: its two children slide shut
const top = await page.evaluate(() => {
  const note = [...document.querySelectorAll('.refnote')].find((n) => n.textContent.includes('Talked to'));
  note.querySelector('.refhit > .fold').click();
  const kids = [...note.querySelectorAll('.refhit')].filter((r) => /point/.test(r.textContent));
  return { moving: kids.filter((r) => r.getAnimations().length).length, shown: kids.filter((r) => !r.hidden).length };
});
check(top.moving === 2 && top.shown === 2, 'the reference itself folds with a slide', JSON.stringify(top));
await sleep(450);
// quickly twice (opened again while still shutting): it ends open, nothing left hidden or clipped
await page.evaluate(() => { const b = [...document.querySelectorAll('.refnote')].find((n) => n.textContent.includes('Talked to')).querySelector('.refhit > .fold'); b.click(); b.click(); b.click(); });
await sleep(800); // (pressed again mid-slide, it turns around on a spring that comes to rest gently, about 0.6 s since Dec 21: dom.js springEase)
const end = await page.evaluate(() => [...document.querySelectorAll('.refnote .refhit')].filter((r) => /point/.test(r.textContent)).map((r) => !r.hidden && !r.style.overflow));
check(end.length === 2 && end.every(Boolean), 'clicked three times fast: it ends open, nothing stuck', JSON.stringify(end));

console.log('2. Settings → What’s new slides open and shut');
await go(page, '#/settings/about');
await page.waitForSelector('details.whatsnew > summary');
await sleep(400);
const wn = await page.evaluate(() => {
  const box = document.querySelector('details.whatsnew');
  box.querySelector('summary').click();
  return { open: box.open, moving: box.getAnimations().length > 0, loading: /Loading/.test(box.textContent) };
});
check(wn.open && wn.moving && wn.loading, 'opening: it slides open with "Loading…" already in it', JSON.stringify(wn));
await sleep(700);
const wn2 = await page.evaluate(() => { const box = document.querySelector('details.whatsnew'); return { rels: box.querySelectorAll('.wn-rel').length, still: !box.getAnimations().length && !box.style.overflow, h: box.getBoundingClientRect().height }; });
check(wn2.rels === 3 && wn2.still && wn2.h > 100, 'then the releases are in it, still', JSON.stringify(wn2));
// one release folds with a slide too
const rel = await page.evaluate(() => { const d = document.querySelector('details.wn-rel[open]'); d.querySelector('summary').click(); return { open: d.open, moving: d.getAnimations().length > 0 }; });
check(rel.open && rel.moving, 'a release folds with a slide (shown while it slides shut)', JSON.stringify(rel));
await sleep(400);
check(await page.evaluate(() => !document.querySelector('details.wn-rel').open), 'then it is shut');
const shut = await page.evaluate(() => { const box = document.querySelector('details.whatsnew'); box.querySelector('summary').click(); return { open: box.open, moving: box.getAnimations().length > 0 }; });
check(shut.open && shut.moving, 'closing What’s new: it slides shut', JSON.stringify(shut));
await sleep(400);
check(await page.evaluate(() => !document.querySelector('details.whatsnew').open), 'then it is shut');

console.log('3. a new note at the top of a page');
await go(page, '#/page/Top');
await page.waitForSelector('.add-start');
await sleep(300);
const at = await page.evaluate(() => {
  const a = document.querySelector('#main .add-start'), r = a.getBoundingClientRect(), f = document.querySelector('#main .outline .blk'), fr = f.getBoundingClientRect();
  const p = a.querySelector('svg').getBoundingClientRect(), d = f.querySelector('.bul').getBoundingClientRect();
  return { faint: getComputedStyle(a.querySelector('svg')).opacity, gap: Math.round(fr.top - r.bottom), h: Math.round(r.height), rowH: Math.round(fr.height),
    dx: Math.round(Math.abs((p.left + p.width / 2) - (d.left + d.width / 2))), x: r.left + 200, y: r.top + r.height / 2,
    plus: [p.left + p.width / 2, p.top + p.height / 2], firstTop: fr.top };
});
check(+at.faint > 0.2 && +at.faint < 0.6 && Math.abs(at.gap) <= 1 && at.h === at.rowH && at.dx <= 1,
  'a small faint "+" has a row of its own, as tall as a note, right in the dots’ line above the first note', JSON.stringify(at));
const sizes = await page.evaluate(() => [...document.querySelectorAll('#main .add-start svg, #main .add-end svg')].map((g) => Math.round(g.getBoundingClientRect().width)));
check(sizes.length === 2 && sizes[0] === sizes[1] && sizes[0] <= 10, 'the + at the top and the + at the end are the same small size', JSON.stringify(sizes));
await page.mouse.move(at.x, at.y);
await sleep(400);
check(await page.evaluate(() => getComputedStyle(document.querySelector('#main .add-start svg')).opacity) > 0.5, 'the pointer over it: the "+" gets stronger');
const add = await page.evaluate(([x, y]) => {
  document.elementFromPoint(x, y).closest('.add-start').click();
  const rows = [...document.querySelectorAll('#main .outline > .blk')], b = rows[0], d = b.querySelector('.bul').getBoundingClientRect();
  return { editing: !!b.querySelector('.ed'), n: rows.length, plusHidden: document.querySelector('#main .add-start').hidden,
    dot: [d.left + d.width / 2, d.top + d.height / 2], dotComing: b.querySelector('.bul').getAnimations().length > 0,
    sliding: rows.some((r) => r.getAnimations().length > 0), ghost: !!document.querySelector('.plus-ghost'), firstTop: rows[1].getBoundingClientRect().top };
}, [at.x, at.y]);
check(add.editing && add.n === 4 && add.plusHidden, 'a click: a new empty note at the top, typing in it, in place of the "+"', JSON.stringify(add));
check(Math.abs(add.dot[0] - at.plus[0]) <= 1 && Math.abs(add.dot[1] - at.plus[1]) <= 1 && add.dotComing && add.ghost,
  'the "+" turns into the new note’s dot, in the same spot', JSON.stringify({ plus: at.plus, dot: add.dot }));
check(!add.sliding && Math.abs(add.firstTop - at.firstTop) < 0.5, 'nothing else on the page moves', JSON.stringify({ before: at.firstTop, after: add.firstTop }));
await sleep(450);
check(await page.evaluate(() => !document.querySelector('.plus-ghost')), 'the fading "+" is gone after');
await page.keyboard.type('now first');
await sleep(900);
check(await page.evaluate(() => document.querySelector('#main .add-start').hidden), 'while writing, the "+" stays away (nothing jumps under the typing)');
check(/^- now first\n- first\n/.test(read('pages/Top.md')), 'it is saved as the page’s first note', read('pages/Top.md'));
await page.keyboard.press('Escape');
const back = await page.evaluate(() => { const a = document.querySelector('#main .add-start'); return { shown: !a.hidden, sliding: a.getAnimations().length > 0 }; });
check(back.shown && back.sliding, 'writing stopped: the "+" slides back in above', JSON.stringify(back));
await sleep(450);
// an empty first note is used again, not a second one added
await page.evaluate(() => document.querySelector('#main .add-start').click());
await sleep(450);
await page.evaluate(() => document.querySelector('#main .add-start').click());
await sleep(450);
check(await page.evaluate(() => document.querySelectorAll('#main .outline .blk').length) === 5, 'clicked twice: one new note, not two');
await page.keyboard.press('Escape');
await go(page, '#/journals');
await page.waitForSelector('.sheet .outline');
check(await page.locator('.sheet').first().locator('.add-start').count() === 1, 'a day in the Journals has one too');

if (errors.length) console.log('script errors:', errors);
await browser.close();
process.exit(failures() ? 1 : 0);
