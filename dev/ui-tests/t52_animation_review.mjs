// Dec 26 (he asked: "Verify the points in the animation review and fix them all"): the review of 0.8.0 found movements in
// Dew and Starling that jumped, waited or ran over words. One part here for each that was true (its number in the review; 3,
// Dew's side menu on a phone, is in t50_liquid). Most stop the animations and read where things are, so a slow machine can't miss it.
import { open, check, failures, sleep, go, write } from './lib.mjs';

const day = (back) => { const d = new Date(); d.setDate(d.getDate() - back); const n = d.getDate(); return `${d.toLocaleString('en', { month: 'long' })} ${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}, ${d.getFullYear()}`; };
write('pages/Folding.md', `- parent note\n${[1, 2, 3, 4, 5, 6].map((k) => `\t- sub-note ${k}\n`).join('')}- the next note\n- one more\n`);
write('pages/Branches.md', '- top\n\t- left\n\t\t- a\n\t- right\n\t\t- b\n- after\n');
write(`Diary/${day(2)}.md`, Array.from({ length: 14 }, (_, k) => `- line ${k}\n`).join(''));

const wear = (page, look) => page.evaluate((l) => /** @type {any} */ (window).leanApp.setSkin(l), look);
/** What the checks read, in the page. */
const helpers = () => {
  const w = /** @type {any} */ (window);
  w.row = (s) => [...document.querySelectorAll('#main .outline .blk')].find((b) => b.querySelector('.bc')?.textContent.includes(s));
  w.fold = (s) => w.row(s).querySelector(':scope > .fold');
  w.angle = (el, part = '::before') => { const m = new DOMMatrix(getComputedStyle(el, part).transform); return Math.atan2(m.b, m.a) * 180 / Math.PI; };
  w.wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  w.at = (ms) => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = ms; } };
  w.on = () => { for (const a of document.getAnimations()) a.play(); }; // (a stopped one isn't turned back)
  w.end = () => { for (const a of document.getAnimations()) a.finish(); };
  w.unfold = () => { if (w.row('parent note').classList.contains('collapsed')) w.fold('parent note').click(); w.end(); };
  w.side = () => /** @type {HTMLElement} */ (document.querySelector('#histbar [data-a="side"]')).click();
};
/** @type {any} */ const w = {}; // (the helpers above, as they are called inside the page)
const { row, fold, angle, wait, at, on, end, unfold, side } = w;

const { browser, page, errors } = await open({ look: 'dew', viewport: { width: 1100, height: 900 } });
await page.addInitScript(helpers); await page.evaluate(helpers);
const page2 = async (hash) => { await go(page, hash); await page.waitForSelector('.outline .blk'); await sleep(700); };

console.log('1. Dew: what runs back into a folding note is never on the next note\'s words');
for (const [what, hash] of [['a note', '#/page/Folding'], ['the quiet days', '#/journals']]) {
  await page2(hash);
  const r = await page.evaluate(async (note) => {
    const q = /** @type {HTMLElement} */ (document.querySelector('#main .quiet'));
    if (!note) { q.scrollIntoView({ block: 'center' }); /** @type {HTMLElement} */ (q.querySelector('.q-mark')).click(); await wait(1500); }
    const next = note ? row('the next note') : q.nextElementSibling;
    if (note) fold('parent note').click(); else /** @type {HTMLElement} */ (q.querySelector('.q-mark')).click();
    let frames = 0, over = 0;
    for (const t0 = performance.now(); performance.now() - t0 < 700;) {
      await new Promise((ok) => requestAnimationFrame(ok));
      const d = document.querySelector('.lq-drops path')?.getBoundingClientRect();
      if (d?.width) { frames++; over = Math.max(over, d.bottom - next.getBoundingClientRect().top); }
    }
    return { frames, over: Math.round(over) };
  }, what === 'a note');
  check(r.frames > 3 && r.over <= 2, `${what}: the drops stay above it as it slides up`, JSON.stringify(r));
}

console.log('2. Starling: the page\'s sheet goes along with the sidebar');
await wear(page, 'starling'); await page2('#/page/Folding');
for (const way of ['hides', 'shows']) {
  const r = await page.evaluate(() => {
    const col = document.querySelector('#col'), main = document.querySelector('#main'), s = document.querySelector('#side');
    const edge = () => Math.round(col.getBoundingClientRect().left + (+(getComputedStyle(col).clipPath.match(/ ([\d.]+)px round/)?.[1] ?? 0)));
    const seen = () => ({ sheet: edge(), side: Math.round(s.getBoundingClientRect().right), cut: Math.round(main.getBoundingClientRect().left - main.firstElementChild.getBoundingClientRect().left) });
    const before = edge(); side();
    const steps = [0, 200, 250, 300, 499].map((t) => { at(t); return seen(); });
    end(); return { before, steps };
  });
  await sleep(650);
  const last = await page.evaluate(() => ({ x: Math.round(document.querySelector('#col').getBoundingClientRect().left), left: document.querySelector('#col').getAnimations().length, pull: getComputedStyle(document.querySelector('#main')).getPropertyValue('--pull') }));
  check(r.steps[0].sheet === r.before && r.steps.every((s) => Math.abs(s.sheet - s.side) <= 9), `the sidebar ${way}: the sheet's edge starts where it was and stays at the sidebar's`, JSON.stringify(r));
  check(r.steps.every((s) => s.cut <= 0), 'and no words are cut off on their way', JSON.stringify(r.steps));
  check(last.x === (way === 'hides' ? 8 : 252) && !last.left && last.pull === '0px', 'then it lies as it should, nothing left over', JSON.stringify(last));
}
{
  const r = await page.evaluate(async () => { // turned back part way
    const s = document.querySelector('#side'), col = document.querySelector('#col'), edge = () => col.getBoundingClientRect().left + (+(getComputedStyle(col).clipPath.match(/ ([\d.]+)px round/)?.[1] ?? 0));
    side(); at(250); const a = [edge(), s.getBoundingClientRect().right]; on(); side(); at(0); const b = [edge(), s.getBoundingClientRect().right];
    end(); await wait(700); return { a, b, x: col.getBoundingClientRect().left };
  });
  check(r.a[0] > 60 && r.a.every((x, k) => Math.abs(x - r.b[k]) < 2) && r.x === 252, 'pressed again part way: both turn round from where they are', JSON.stringify(r));
}

await wear(page, 'calm');
{
  const r = await page.evaluate(async () => { side(); side(); end(); await wait(700); return [document.querySelector('#col').getBoundingClientRect().left, getComputedStyle(document.querySelector('#main')).getPropertyValue('--pull')]; });
  check(String(r) === '252,0px', 'pressed twice before it had moved: nothing left over', String(r));
}

console.log('5. a note\'s arrow turns along with its notes, in every look');
for (const look of ['starling', 'calm', 'dew']) {
  await wear(page, look); await page2('#/page/Folding');
  const r = await page.evaluate(() => {
    const out = [];
    unfold();
    for (let k = 0; k < 2; k++) { fold('parent note').click(); out.push([0, 150, 200].map((t) => { at(t); return Math.round(angle(fold('parent note'))); })); end(); }
    return out;
  });
  const between = (a) => a < -8 && a > -88;
  check(Math.abs(r[0][0]) < 3 && between(r[0][1]) && between(r[0][2]) && r[0][2] < r[0][1] && Math.abs(r[1][0] + 90) < 3 && between(r[1][1]) && r[1][2] > r[1][1], `${look}: folding and opening`, JSON.stringify(r));
}
await wear(page, 'calm'); await page2('#/page/Branches');
{
  const r = await page.evaluate(() => { const a = /** @type {any} */ (window).leanApp.outlines[0]; a.foldAll(true); at(200); const x = ['left', 'right', 'top'].map((s) => Math.round(angle(fold(s)))); end(); a.foldAll(false); end(); return x; });
  check(r[0] < -8 && r[0] > -88 && r[1] === r[0] && r[2] === 0, 'several folded at once: each of their arrows, and no other', String(r));
}

console.log('6 and 8. a fold turned back part way goes on from where it is, at its speed');
for (const look of ['dew', 'calm']) {
  await wear(page, look); await page2('#/page/Folding');
  const r = await page.evaluate(async () => {
    const y = () => row('the next note').getBoundingClientRect().top, a = () => angle(fold('parent note')), out = [];
    unfold(); await wait(100);
    fold('parent note').click(); at(84); const y0 = y(); at(100); // (one frame apart: how fast it goes)
    const was = { y: y(), a: a(), v: y() - y0 }; on();
    fold('parent note').click();
    for (const t of [0, 16, 33, 50, 67, 83, 100, 117, 133, 150]) { at(t); out.push(+y().toFixed(1)); }
    at(0); const turned = a(); end();
    return { was, turned, y: out };
  });
  // it slows down, turns and comes back: never standing still for more than a frame, never a jump
  const steps = r.y.slice(1).map((v, k) => v - r.y[k]), still = steps.filter((d) => Math.abs(d) < .4).length;
  check(Math.abs(r.turned - r.was.a) < 2 && r.was.a < -5, `${look}: the arrow doesn't jump`, JSON.stringify(r));
  check(Math.abs(r.y[0] - r.was.y) < 1 && steps[0] < r.was.v * .35 && steps.at(-1) > 1 && still <= 1 && steps[0] < 0, `${look}: the notes slow down, turn and come back without a stop`, JSON.stringify({ steps, was: r.was }));
}

await wear(page, 'calm'); await page2('#/page/Branches');
{
  const r = await page.evaluate(async () => { // Collapse all draws its rows again
    const o = /** @type {any} */ (window).leanApp.outlines[0], y = () => row('after').getBoundingClientRect().top;
    o.foldAll(false); end(); await wait(100); o.foldAll(true); at(150); const a = y(); on(); o.foldAll(false); at(0); const b = y(); end(); await wait(100); return [a, b, y()].map(Math.round);
  });
  check(Math.abs(r[0] - r[1]) < 2 && r[2] - r[0] > 5, 'Collapse all, then Expand all part way: on from where it is too', String(r));
}

write('pages/Long.md', Array.from({ length: 20 }, (_, i) => `- top ${i}\n\t- mid ${i}\n\t\t- low ${i}\n\t\t- low b ${i}\n`).join(''));
await page2('#/page/Long');
{
  const r = await page.evaluate(async () => { // (more notes come on the screen as they fold)
    const o = /** @type {any} */ (window).leanApp.outlines[0], turns = () => Object.fromEntries([...document.querySelectorAll('#main .blk')].filter((e) => { const f = e.querySelector(':scope > .fold')?.getBoundingClientRect(); return f?.height && f.top > 0 && f.bottom < innerHeight; }).map((e) => [e.querySelector('.bc').textContent.trim(), Math.round(angle(e.querySelector(':scope > .fold')))]));
    o.foldAll(false); end(); await wait(100); o.foldAll(true); at(250); const a = turns(); on(); o.foldAll(false); at(0); const b = turns(); end();
    return [Object.keys(a).length, ...Object.keys(a).filter((k) => k in b && Math.abs(a[k] - b[k]) > 2).map((k) => `${k} ${a[k]} ${b[k]}`)];
  });
  check(+r[0] > 10 && r.length === 1, 'and no arrow on the screen jumps', String(r));
}

console.log('7 and 10. Dew: a day\'s notes show as its room opens, and it comes to rest without a step');
await wear(page, 'dew'); await go(page, '#/journals'); await page.waitForFunction((n) => document.querySelector(`.sheet.day[data-day="${n}"] .blk`), day(2)); await sleep(700);
{
  const r = await page.evaluate(async (name) => {
    const d = /** @type {any} */ (document.querySelector(`.sheet.day[data-day="${name}"]`)), f = d.querySelector('.day-fold'), h = () => d.getBoundingClientRect().height;
    d.scrollIntoView(); f.click(); end(); await wait(200); d.scrollIntoView();
    const h0 = h(); f.click(); const T = d.slideAnim.effect.getComputedTiming().duration, all = [120, 200, 260, 330].map((t) => { at(t); return [h(), +getComputedStyle(d.querySelector('.day-body')).opacity]; });
    at(T - 17); const near = h(); at(T - .01); const h1 = h(); end();
    return { shares: all.map(([y, o]) => [+((y - h0) / (h1 - h0)).toFixed(2), +o.toFixed(2)]), last: +(h1 - near).toFixed(2), tall: Math.round(h1 - h0) };
  }, day(2));
  check(r.shares.every(([room, notes]) => Math.abs(Math.min(1, room) - notes) < .08) && r.shares[0][1] > .1, 'the notes come as fast as their room', JSON.stringify(r));
  check(r.tall > 300 && Math.abs(r.last) < .3, 'its last step is too small to see', JSON.stringify(r));
}
{
  const o = await page.evaluate(async (name) => { const d = document.querySelector(`.sheet.day[data-day="${name}"]`), f = /** @type {HTMLElement} */ (d.querySelector('.day-fold')); f.click(); f.click(); await wait(180); return +getComputedStyle(d.querySelector('.day-body')).opacity; }, day(2));
  check(o === 1, 'its arrow pressed twice at once: its notes don\'t fade', String(o));
}

console.log('9. Dew: the sidebar and the page move as one, on Dew\'s spring');
await page2('#/page/Folding');
for (const way of ['hides', 'shows']) {
  const r = await page.evaluate(() => {
    const xs = () => [document.querySelector('#side'), document.querySelector('#main').firstElementChild].map((e) => e.getBoundingClientRect().left);
    const a = xs(); side(); const T = Math.max(...document.getAnimations().map((x) => +x.effect.getComputedTiming().duration)), all = [100, 200, 300, 400, 500].map((t) => { at(t); return xs(); }); at(T - .01); const z = xs(); end();
    return all.map((p) => p.map((x, k) => +((x - a[k]) / (z[k] - a[k])).toFixed(3)));
  });
  await sleep(300);
  check(r.every(([s, p]) => Math.abs(s - p) < .02) && r[0][0] > .1 && r[0][0] < .9 && r.some(([s]) => s > 1.003), `it ${way}: the same share of their way at every moment, a little past the end and back`, JSON.stringify(r));
}

console.log('11. Dew: Settings\' highlight stretches the way it goes, by the arrow keys too');
await go(page, '#/settings/notes'); await page.waitForSelector('.set-tabs [aria-selected="true"]'); await sleep(400);
{
  const go1 = () => page.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('.set-tabs')).dataset.go);
  await page.locator('.set-tabs [data-tab="look"]').click(); const a = await go1();
  await page.keyboard.press('ArrowLeft'); await sleep(300); const b = await go1();
  await page.keyboard.press('ArrowRight'); await sleep(300); const c = await go1();
  await page.locator('.look-mode [data-mode="light"]').click(); await page.locator('.look-mode [data-mode="dark"]').click();
  const d = await page.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('.look-mode')).dataset.go);
  await page.locator('.look-mode [data-mode="light"]').click();
  const e = await page.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('.look-mode')).dataset.go);
  check([a, b, c, d, e].join() === 'right,left,right,right,left', 'pressed, left arrow, right arrow; Light and Dark', [a, b, c, d, e].join());
}

console.log('12. the tabs and the "+" glide together when one closes or opens');
for (const look of ['dew', 'starling']) {
  await wear(page, look); await go(page, '#/page/Folding');
  for (const n of ['Branches', 'Tasks', 'Maths']) { await page.evaluate((n) => /** @type {any} */ (window).leanApp.tabs.open('#/page/' + n), n); await sleep(250); }
  await sleep(900);
  const r = await page.evaluate(async () => {
    const tabs = () => /** @type {HTMLElement[]} */ ([...document.querySelectorAll('#histbar .tabs[data-p="0"] .tab')]), plus = /** @type {HTMLElement} */ (document.querySelector('#histbar .tab-new')), x = (e) => e.getBoundingClientRect().left, w = (e) => Math.round(e.getBoundingClientRect().width);
    const out = {}, p0 = x(plus), at0 = tabs().slice(2).map(x), wide = tabs().slice(2).map(w);
    /** @type {any} */ (window).leanApp.tabs.close(0, 1); at(0);
    out.shut = { plus: Math.round(x(plus) - p0), tabs: tabs().slice(1).map((e, k) => Math.round(x(e) - at0[k])), widths: String(tabs().slice(1).map(w)) === String(wide), cut: getComputedStyle(plus.previousElementSibling).overflowX };
    end(); await wait(100); out.after = getComputedStyle(plus.previousElementSibling).overflowX;
    const p1 = x(plus); out.moved = Math.round(p1 - p0);
    /** @type {any} */ (window).leanApp.tabs.close(0, 1); at(60); const p2 = x(plus); on(); /** @type {any} */ (window).leanApp.tabs.close(0, 0); at(0); out.again = Math.round(x(plus) - p2); end(); await wait(50);
    /** @type {any} */ (window).leanApp.tabs.open('#/page/Tasks'); end(); await wait(50);
    const p3 = x(plus); /** @type {any} */ (window).leanApp.tabs.open('#/page/Branches'); at(0); out.open = Math.round(x(plus) - p3); end();
    // another opened while one still widens: that one, and the "+", go on from where they are
    /** @type {any} */ (window).leanApp.tabs.open('#/page/Maths'); at(70); const e1 = tabs().at(-1), one1 = /** @type {any} */ (e1).tab, w1 = w(e1), p4 = x(plus); on();
    /** @type {any} */ (window).leanApp.tabs.open('#/page/Tasks'); at(0); out.two = [w1, w(tabs().find((e) => /** @type {any} */ (e).tab === one1)) - w1, Math.round(x(plus) - p4)]; end(); await wait(50);
    // so many that the strip scrolls, the last one shown: closed, the others start where they were
    for (let k = 0; k < 12; k++) /** @type {any} */ (window).leanApp.tabs.open('#/page/' + ['Tasks', 'Maths'][k % 2]);
    end(); await wait(200); /** @type {any} */ (window).leanApp.tabs.curInSight(); await wait(50);
    const n = tabs().length, one = /** @type {any} */ (tabs()[n - 3]).tab, of = () => x(tabs().find((e) => /** @type {any} */ (e).tab === one)), o0 = of();
    /** @type {any} */ (window).leanApp.tabs.close(0, n - 1); at(0); out.full = [n, Math.round(of() - o0)]; end(); await wait(50);
    while (tabs().length > 1) /** @type {any} */ (window).leanApp.tabs.close(0, 0);
    // side by side the strips are short and scrolled to their end: opened and closed quickly there, every tab starts where it was
    const T = /** @type {any} */ (window).leanApp.tabs, all = () => new Map([...document.querySelectorAll('#histbar .tab')].map((e) => [/** @type {any} */ (e).tab, [x(e), e.getBoundingClientRect().width]]));
    T.open('#/page/Maths', 'side'); T.open('#/page/Tasks'); T.open('#/page/Maths'); end(); await wait(200); T.curInSight(); await wait(50); out.side = [];
    T.open('#/page/Tasks');
    for (const act of [() => T.open('#/page/Maths'), () => T.open('#/page/Tasks'), () => T.close(1, 0), () => T.close(1, T.panes[1].tabs.length - 2)]) {
      at(70); const a = all(); on(); act(); at(0); const z = all();
      out.side.push(Math.round(Math.max(...[...a].filter(([t]) => z.has(t)).flatMap(([t, v]) => v.map((n, k) => Math.abs(z.get(t)[k] - n))))));
    }
    end(); await wait(50); await T.closePane(1); end(); await wait(50);
    return out;
  });
  check(r.shut.plus === 0 && r.shut.tabs.length === 2 && r.shut.tabs.every((d) => d === 0) && r.shut.widths && r.shut.cut === 'visible' && r.after === 'auto' && r.moved < -50, `${look}: a tab closed: the others and the "+" start where they were, as wide as they were`, JSON.stringify(r));
  check(Math.abs(r.again) < 2, `${look}: another closed while they glide: the "+" goes on from where it is`, JSON.stringify(r));
  check(r.full[0] > 10 && Math.abs(r.full[1]) < 2, `${look}: one closed in a strip that scrolls: the others start where they were`, JSON.stringify(r));
  check(r.two[0] < 90 && Math.abs(r.two[1]) < 2 && Math.abs(r.two[2]) < 2, `${look}: two opened quickly: the first goes on widening from where it is`, JSON.stringify(r));
  check(r.side.every((d) => d < 2), `${look}: side by side, tabs opened and closed quickly: all start where they were`, JSON.stringify(r.side));
  check(r.open === 0, `${look}: a tab opened: the "+" starts where it was`, JSON.stringify(r));
}

console.log('13. what the joining of the patches turned up (Dec 27)');
for (const look of ['calm', 'dew']) {
  await wear(page, look); await go(page, '#/page/Folding');
  const r = await page.evaluate(async () => {
    const T = /** @type {any} */ (window).leanApp.tabs, strip = /** @type {HTMLElement} */ (document.querySelector('#histbar .tabs[data-p="1"]')), out = {};
    const pull = () => [document.querySelector('#col'), document.querySelector('#main')].map((e) => parseFloat(getComputedStyle(e).getPropertyValue('--pull')) || 0).join();
    T.open('#/page/Tasks', 'side'); T.open('#/page/Maths'); T.open('#/page/Branches'); end(); await wait(100);
    // the sidebar hidden while the "+" glides, then more tabs than there is room for: the strip scrolls again, the shown one in sight
    T.close(1, 1); at(40); on(); side(); strip.nextElementSibling.getAnimations()[0].finish(); await wait(20); end(); await wait(100); // (the glide ends first)
    for (let k = 0; k < 7; k++) T.open('#/page/' + ['Tasks', 'Maths'][k % 2]);
    end(); await wait(100); const c = strip.querySelector('.tab.cur').getBoundingClientRect(), b = strip.getBoundingClientRect();
    out.strip = [strip.scrollWidth > strip.clientWidth, getComputedStyle(strip).overflowX, c.left >= b.left - 1 && c.right <= b.right + 1].join();
    for (let k = 0; k < 2; k++) { side(); await wait(50); end(); await wait(100); const c2 = strip.querySelector('.tab.cur').getBoundingClientRect(), b2 = strip.getBoundingClientRect(); out.strip += ',' + (c2.right <= b2.right + 1 && c2.left >= b2.left - 1); }
    strip.scrollLeft = 0; document.body.classList.add('x'); await wait(50); document.body.classList.remove('x'); await wait(50); out.strip += ',' + (strip.scrollLeft === 0); T.curInSight(); // (scrolled by hand)
    // a tab opened there: it stays in sight as it widens, and nothing is left for one step at the end
    T.open('#/page/Branches'); const tab = /** @type {HTMLElement} */ (strip.querySelector('.tab.cur')), a = tab.getAnimations()[0], T1 = +a.effect.getComputedTiming().duration; let last = 0, most = 0;
    for (let t = 0; t <= T1; t += T1 / 60) { at(Math.min(t, T1 - .01)); T.curInSight(); const w = tab.offsetWidth; most = Math.max(most, Math.abs(w - last)); last = w; }
    end(); await wait(50); out.wide = Math.abs(tab.offsetWidth - last); out.most = most;
    while (T.panes[1].tabs.length > 2) T.close(1, 0); end(); await wait(50);
    // a tab closed while the sidebar comes back: the page doesn't stay reached back under it
    side(); at(40); on(); T.close(1, 1); end(); await wait(100); out.pull = pull();
    await T.closePane(1); end(); await wait(100);
    return out;
  });
  check(r.strip === 'true,auto,true,true,true,true', `${look}: a tab closed as the sidebar goes: the strip still scrolls afterwards, the shown tab in sight as the sidebar comes and goes; scrolled by hand it stays`, JSON.stringify(r));
  check(r.wide <= 1 && r.most < 20, `${look}: a new tab has its whole width as it ends widening`, JSON.stringify(r));
  check(r.pull === '0,0', `${look}: a tab closed as the sidebar comes: the page is back in its place`, JSON.stringify(r));
}
/** Go to date, closed while it still opens: how big it was, and its copy that folds back as it starts. */
const early = (page) => page.evaluate(async () => {
  const real = Element.prototype.attachShadow; /** @type {ShadowRoot | undefined} */ let root;
  Element.prototype.attachShadow = function (o) { return (root = real.call(this, { ...o, mode: 'open' })); };
  /** @type {HTMLElement} */ ([...document.querySelectorAll('[data-a="date"]')].find((e) => /** @type {HTMLElement} */ (e).offsetParent)).click(); await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
  const box = document.querySelector('.datepick'), size = (e) => { const r = e.getBoundingClientRect(), c = (getComputedStyle(e).clipPath.match(/-?[\d.]+(?=px)/g) ?? [0, 0, 0]).map(Number); return [r.width - Math.max(0, c[1]), r.height - Math.max(0, c[2])]; };
  for (const a of box.getAnimations()) { a.pause(); a.currentTime = 60; }
  const a = size(box); document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  const copy = root.querySelector('.datepick'); for (const x of copy.getAnimations()) { x.pause(); x.currentTime = 0; }
  const b = size(copy); Element.prototype.attachShadow = real; return [...a, ...b].map(Math.round);
});
const near = ([w, h, w2, h2]) => w2 < 270 && Math.abs(w - w2) < 3 && Math.abs(h - h2) < 3;
{ // the window made narrow (no strip there) and as wide as before again
  await page.evaluate(() => { const T = /** @type {any} */ (window).leanApp.tabs; for (let k = 0; k < 14; k++) T.open('#/page/' + ['Tasks', 'Maths'][k % 2]); end(); }); await sleep(300);
  await page.setViewportSize({ width: 800, height: 900 }); await sleep(300); await page.setViewportSize({ width: 1100, height: 900 }); await sleep(300);
  const cut = await page.evaluate(() => { const b = document.querySelector('#histbar .tabs'); return Math.round(b.querySelector('.tab.cur').getBoundingClientRect().right - b.getBoundingClientRect().right); });
  check(cut <= 1, 'the window made narrow and wide again: the shown tab is in sight', `${cut}px cut`);
  await page.evaluate(() => { const T = /** @type {any} */ (window).leanApp.tabs; while (T.panes[0].tabs.length > 1) T.close(0, 0); end(); }); await sleep(300);
}
await go(page, '#/journals'); await sleep(500);
for (const look of ['calm', 'starling']) { await wear(page, look); await sleep(200); const r = await early(page); check(near(r), `${look}: a pop-up closed while it opens folds back from the size it has`, String(r)); await sleep(600); }

check(errors.length === 0, 'no errors', errors.join(' | '));
await browser.close();
{
  const { browser, page, errors } = await open({ look: 'dew', viewport: { width: 390, height: 844 }, touch: true });
  const r = await early(page); check(near(r), 'Dew on a phone: a pop-up closed while it opens shrinks from the size it has', String(r)); await sleep(600);
  // search closed as it opens: its copy starts where the box was and goes into the button; opened again at once, it comes from there
  const s = await page.evaluate(async () => {
    const real = Element.prototype.attachShadow; /** @type {ShadowRoot | undefined} */ let root;
    Element.prototype.attachShadow = function (o) { return (root = real.call(this, { ...o, mode: 'open' })); };
    const b = /** @type {any} */ (window).leanApp.sbox, btn = /** @type {HTMLElement} */ (document.querySelector('#topbar [data-a="search"]')), mid = (e) => { const r = e.getBoundingClientRect(); return Math.round(r.left + r.width / 2); };
    const put = (e, t) => { for (const a of e.getAnimations()) { a.pause(); a.currentTime = t; } return mid(e); };
    btn.click(); const was = put(b.glass, 60); b.close(true); const copy = root.querySelector('.sb-glass'), first = put(copy, 0); put(copy, 259); const r = copy.getBoundingClientRect(), to = mid(btn), into = r.left <= to && r.right >= to;
    btn.click(); const again = put(b.glass, 0); b.close(true); await new Promise((ok) => setTimeout(ok, 700)); const left = [b.box.classList.contains('lq-leap'), b.glass.style.transformOrigin, 'growing' in b.glass.dataset].join(); btn.click(); const usual = put(b.glass, 0); b.close(true); Element.prototype.attachShadow = real; return { was, first, into, again, usual, left };
  });
  check(Math.abs(s.was - s.first) < 3 && s.into && Math.abs(s.again - s.usual) < 3 && s.left === 'false,,false', 'search closed while it opens goes back into its button from where it is', JSON.stringify(s)); await sleep(700);
  await page.setViewportSize({ width: 844, height: 390 }); await sleep(200); await page.setViewportSize({ width: 390, height: 844 }); await sleep(200);
  const tall = await page.evaluate(() => document.documentElement.style.getPropertyValue('--full-h'));
  check(tall === '844px', 'the phone turned and turned back: the colours behind the page are as tall as the screen again', tall);
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}

console.log('4. less motion asked for on the device: nothing turns, the arrows neither');
{
const { browser, page, errors } = await open();
await page.emulateMedia({ reducedMotion: 'reduce' });
for (const look of ['dew', 'starling', 'calm']) {
  await wear(page, look); await go(page, '#/journals'); await page.waitForSelector('.day-fold'); await sleep(300);
  const r = await page.evaluate(async () => {
    const out = [];
    for (const s of ['.sheet.day .day-fold', '#side .side-fold', '.sheet .fold']) {
      const e = /** @type {HTMLElement | null} */ (document.querySelector(s));
      for (let k = 0; k < 2; k++) { e?.click(); await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); out.push(...document.getAnimations().filter((a) => /** @type {any} */ (a).animationName !== 'saved-still').map((a) => `${s} ${/** @type {any} */ (a.effect).target?.className} ${/** @type {any} */ (a).transitionProperty ?? /** @type {any} */ (a).animationName ?? ''}`)); }
    }
    return out;
  });
  check(r.length === 0, `${look}: a day, the sidebar's Recent, a note`, String(r));
}
check(errors.length === 0, 'no errors', errors.join(' | '));
await browser.close();
}
process.exit(failures() ? 1 : 0);
