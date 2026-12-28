// Navigation, layout, menus and folding (Build 29): the top strip stays put when the sidebar opens or
// closes (both slide, by transforms only, also on a 3,000-note page) and has Search; dragging the
// sidebar's edge and the line between two sides (kept, double-click resets, the keyboard too); wide
// mode (t w, the page's ⋯ menu, Settings); the ⋯ beside sidebar entries and the same menu from a
// right-click on page names elsewhere and on search results; favourites in another order by dragging
// (config.edn changed in place, byte for byte); folding a day in the Journals list from its date, and a
// page's group of references; the compact note menu; the hover preview scrolling through a whole page.
// Phones: the day's arrow, dragging favourites, finger-sized menus, nothing else changed.
import { open, read, write, check, failures, sleep, go, SHOTS } from './lib.mjs';

const title = (d) => { const n = d.getDate(); const suf = n % 100 >= 11 && n % 100 <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'; return d.toLocaleString('en-GB', { month: 'long' }) + ` ${n}${suf}, ${d.getFullYear()}`; };
const TODAY = title(new Date());
const CONFIG = read('logseq/config.edn').replace(':favorites ["Sourdough Bread" "to read"]', ':favorites ["Sourdough Bread" ;; the first\n             "to read"   "Maths"]');
write('logseq/config.edn', CONFIG);
write('pages/Hub.md', '- the hub page\n');
write('pages/Ref one.md', `- one links [[Hub]]\n\t- under one\n- again [[Hub]] on [[${TODAY}]]\n`);
write('pages/Ref two.md', `- two links [[Hub]] and [[${TODAY}]]\n`);
write('pages/Plain words.md', '- the hub comes up here as words\n');
let long = '';
for (let k = 0; k < 400; k++) long += `- long read line ${k}\n`;
long += '- folded at the end\n  collapsed:: true\n\t- hidden under it\n- the very last line\n';
write('pages/Long read.md', long);
write('pages/Linker.md', '- see [[Long read]] for all of it\n- a note right below the link\n- another note below\n- a third note below\n');
const YESTERDAY = title(new Date(Date.now() - 864e5));
const huge = ['- root'];
for (let k = 0; k < 3000; k++) huge.push(`\t- item ${k}`);
write('pages/Huge.md', huge.join('\n') + '\n');

let { browser, page, errors } = await open();
const allErrors = [];
const hashNow = () => page.evaluate(() => decodeURIComponent(location.hash));
const box = (sel) => page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) } : null; }, sel);
/** The strip's buttons, each with where it is across the window. */
// (not the tabs' "+": since Build 37 it always shows, just right of the sidebar, so it moves with its edge)
const stripXs = () => page.$$eval('#histbar button:not(.tab-new)', (bs) => bs.filter((b) => b.offsetParent).map((b) => `${b.dataset.a || b.dataset.h || 'tab'}@${Math.round(b.getBoundingClientRect().left)}`).join(' '));
const menuItems = () => page.$$eval('.pop.menu button', (bs) => bs.map((b) => [...b.childNodes].filter((n) => !n.classList?.contains('mhint')).map((n) => n.textContent).join('').trim()));
const pickMenu = (label) => page.locator('.pop.menu button', { hasText: label }).click();
/** Back to one side with one tab on the Journals list. */
const oneTab = () => page.evaluate(async () => { const a = window.leanApp; await a.leaveAll(); a.tabs.reset('#/journals'); await a.draw(a.tabs.panes[0]); });
const sideW = () => page.evaluate(() => Math.round(document.querySelector('#side').getBoundingClientRect().width));

// --------------------------------------------------------------------------------------------
console.log('the top strip: the sidebar button, Search, back, forward, Go to date (Build 41: in spots of their own)');
const xs0 = await stripXs();
check(/^side@\d+ search@\d+ back@\d+ forward@\d+ date@\d+$/.test(xs0), 'in that order, at the left of the window', xs0);
const nums = (xs) => xs.match(/@(\d+)/g).map((v) => +v.slice(1));
const gaps = nums(xs0).slice(2);
const icon = await page.evaluate(() => Math.round(document.querySelector('#histbar [data-a="date"] svg').getBoundingClientRect().width));
const steps = gaps.slice(1).map((x, k) => x - gaps[k]);
check(icon >= 22 && Math.max(...steps) - Math.min(...steps) <= 1, 'big icons, close together', `${gaps} icon ${icon}`);
const hb = await box('#histbar'), sd = await box('#side');
{ // Build 37: the "+" just right of the sidebar, at the notes' top-left corner
  const plus = await box('#histbar .tab-new[data-p="0"]');
  check(plus && plus.x === sd.r + 6, 'the tabs\u2019 "+" starts just right of the sidebar', JSON.stringify({ plus, side: sd.r }));
}
check(hb.x === 0 && hb.w === 1280 && sd.y >= hb.b - 1, 'the strip runs across the whole window, the sidebar below it', JSON.stringify({ hb, sd }));
await page.locator('#histbar [data-a="search"]').click();
await sleep(200);
check(await page.locator('#search').isVisible(), 'the strip’s Search opens the search box');
await page.keyboard.press('Escape');
await sleep(150);
await page.screenshot({ path: SHOTS + '/nav-strip-calm.png' });

console.log('closing and opening the sidebar: the strip stays put, the notes slide');
await go(page, '#/page/Hub');
const mid0 = await box('#main .view');
await page.locator('#histbar [data-a="side"]').click();
const during = await page.evaluate(() => ({
  sliding: document.documentElement.classList.contains('sliding'),
  side: document.querySelector('#side').getAnimations().map((a) => a.effect.getKeyframes()[0].transform ?? '').join(),
  anims: document.getAnimations().filter((a) => a.effect?.target?.closest?.('#main')).length,
}));
await sleep(800);
const xs1 = await stripXs();
const mid1 = await box('#main .view');
check(during.sliding && /translateX/.test(during.side) && during.anims === 1, 'it slides (the sidebar, and the page by a transform)', JSON.stringify(during));
check(nums(xs1).join() === nums(xs0).join(), 'every button in the strip stays exactly where it was', xs1);
check(mid1.x < mid0.x && Math.abs((mid0.x - mid1.x) - 126) <= 2 && await page.evaluate(() => getComputedStyle(document.querySelector('#side')).visibility) === 'hidden', 'the page is centred in the whole width now; the sidebar is out of sight (and of the Tab key)', JSON.stringify({ mid0, mid1 }));
check(await page.locator('#histbar [data-a="side"]').getAttribute('aria-expanded') === 'false' && !(await page.evaluate(() => document.documentElement.classList.contains('sliding'))), 'the button says the sidebar is closed; the slide is over');
await page.screenshot({ path: SHOTS + '/nav-strip-hidden.png' });
await page.keyboard.press('t');
await page.keyboard.press('l');
await sleep(800);
check(nums(await stripXs()).join() === nums(xs0).join() && (await box('#main .view')).x === mid0.x && await sideW() === 252, '"t l" opens it again: all back where it was', await stripXs());

console.log('a 3,000-note page slides as smoothly: transforms only, nothing laid out again while it moves');
await go(page, '#/page/Huge');
await page.waitForFunction(() => window.leanApp.outlines[0]?.drawn >= window.leanApp.outlines[0]?.end, null, { timeout: 20000 }).catch(() => {});
const slide = await page.evaluate(async () => {
  const v = document.querySelector('#main .view');
  const t0 = performance.now();
  document.querySelector('#histbar [data-a="side"]').click();
  const ms = performance.now() - t0;
  const anims = document.getAnimations().filter((a) => a.effect?.target && !document.querySelector('#side').contains(a.effect.target)); // (its Recent list still glides, as the page was just opened)
  const props = [...new Set(anims.flatMap((a) => a.effect.getKeyframes().flatMap((k) => Object.keys(k).filter((x) => !['offset', 'easing', 'composite', 'computedOffset'].includes(x)))))];
  const widths = [];
  for (let k = 0; k < 8; k++) { await new Promise((r) => requestAnimationFrame(r)); widths.push(v.getBoundingClientRect().width); }
  return { ms: Math.round(ms), props, n: anims.length, widths: [...new Set(widths.map(Math.round))] };
});
check(slide.n >= 1 && slide.props.join() === 'transform' && slide.widths.length === 1, 'the page moves by a transform; its size never changes during the slide', JSON.stringify(slide));
await sleep(500);
await page.locator('#histbar [data-a="side"]').click();
await sleep(500);

console.log('with reduced motion: no slide');
await page.emulateMedia({ reducedMotion: 'reduce' });
await page.locator('#histbar [data-a="side"]').click();
const rm = await page.evaluate(() => ({ sliding: document.documentElement.classList.contains('sliding'), anims: document.getAnimations().length }));
check(!rm.sliding && rm.anims === 0, 'it simply closes', JSON.stringify(rm));
await page.locator('#histbar [data-a="side"]').click();
await page.emulateMedia({ reducedMotion: 'no-preference' });
await sleep(300);

// --------------------------------------------------------------------------------------------
console.log('dragging the sidebar’s edge');
await go(page, '#/page/Hub');
const grip = await box('.side-grip');
check(grip && Math.abs(grip.x + grip.w / 2 - 252) <= 2 && await page.locator('.side-grip').getAttribute('role') === 'separator', 'a handle on its edge', JSON.stringify(grip));
const drag = async (x0, y, x1) => { await page.mouse.move(x0, y); await page.mouse.down(); await page.mouse.move((x0 + x1) / 2, y, { steps: 3 }); await page.mouse.move(x1, y, { steps: 3 }); await page.mouse.up(); await sleep(150); };
await drag(252, 400, 352);
check(await sideW() === 352 && (await box('#col')).x === 352 && await page.evaluate(() => JSON.parse(localStorage.getItem('sideW'))) === 352, 'wider by as much as it was dragged; kept', await sideW());
{ // (Build 41) the buttons over the sidebar stay in their spots; the "+" follows the sidebar's edge
  const xs = nums(await stripXs()).slice(2), plus = await box('#histbar .tab-new[data-p="0"]');
  check(xs.join() === gaps.join() && plus.x === 352 + 6, 'the strip’s buttons stay put; the "+" moves to the wider sidebar’s edge', `${xs} + ${plus.x}`);
}
await drag(352, 400, 60);
check(await sideW() === 200, 'never narrower than 200 px', await sideW());
await drag(200, 400, 1100);
check(await sideW() === 480, 'never wider than 480 px', await sideW());
await page.reload();
await page.waitForSelector('.sheet .outline');
await sleep(500);
check(await sideW() === 480, 'still that wide after a restart');
await page.locator('.side-grip').dblclick();
await sleep(150);
check(await sideW() === 252 && await page.evaluate(() => localStorage.getItem('sideW')) === 'null', 'a double-click puts the usual width back', await sideW());
await page.locator('.side-grip').focus();
await page.keyboard.press('ArrowRight');
await page.keyboard.press('ArrowRight');
await sleep(150);
check(await sideW() === 284 && await page.locator('.side-grip').getAttribute('aria-valuenow') === '284', 'the arrow keys move it too', await sideW());
await page.locator('.side-grip').dblclick();
await sleep(150);

console.log('two sides: the line between them, and the strip above each');
await go(page, '#/page/Hub');
await page.evaluate(() => window.leanApp.tabs.open('#/page/Ref%20one', 'side'));
await sleep(900);
const navRight = async () => (await box('#histbar .hb-nav[data-p="1"] > button')).x - (await box('#main2')).x; // (its first spot: Back)
check(await page.locator('.split-grip').isVisible() && Math.abs(await navRight() - 8) <= 2, 'the right side’s buttons sit right above it', await navRight());
const xs2 = await stripXs();
await page.locator('#histbar [data-a="side"]').click();
await sleep(450);
const xs3 = await stripXs();
const left3 = nums(xs3).slice(0, 5).join(), left2 = nums(xs2).slice(0, 5).join();
check(left3 === left2 && Math.abs(await navRight() - 8) <= 2, 'closing the sidebar: the left buttons stay put, the right side’s follow their side', `${xs2} → ${xs3}`);
await page.screenshot({ path: SHOTS + '/nav-two-sides-hidden.png' });
await page.locator('#histbar [data-a="side"]').click();
await sleep(450);
const sg = await box('.split-grip'), m2 = await box('#main2');
check(Math.abs(sg.x + sg.w / 2 - m2.x) <= 2, 'the handle is on the line', JSON.stringify({ sg, m2 }));
await drag(m2.x, 500, m2.x - 150);
const w1 = (await box('#main')).w, w2 = (await box('#main2')).w;
check(Math.abs(w1 - (1028 / 2 - 150)) <= 3 && Math.abs(await navRight() - 8) <= 2, 'dragging it: the left side narrower, the right wider, its buttons still above it', JSON.stringify({ w1, w2, nav: await navRight() }));
await drag((await box('#main2')).x, 500, 300);
check((await box('#main')).w >= 339, 'a side never gets narrower than 340 px', (await box('#main')).w);
await drag((await box('#main2')).x, 500, 1270);
check((await box('#main2')).w >= 339, 'nor the right one', (await box('#main2')).w);
const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('splitAt')));
await page.reload();
await page.waitForSelector('#main2 .sheet');
await sleep(600);
check(kept > 0.6 && Math.abs((await box('#main2')).w - (await box('#col')).w * (1 - kept)) <= 3, 'kept after a restart', kept);
await page.screenshot({ path: SHOTS + '/nav-two-sides.png' });
await page.locator('.split-grip').dblclick();
await sleep(200);
check(Math.abs((await box('#main')).w - (await box('#main2')).w) <= 2, 'a double-click: halves again');
await oneTab();
await sleep(300);
check(!(await page.locator('.split-grip').isVisible()), 'one side: no handle');

// --------------------------------------------------------------------------------------------
console.log('wide mode (t w)');
await go(page, '#/page/Hub');
const reading = (await box('#main .view')).w;
await page.keyboard.press('t');
await page.keyboard.press('w');
await sleep(300);
const pane = await page.evaluate(() => { const m = document.querySelector('#main'); return m.clientWidth - parseFloat(getComputedStyle(m).paddingLeft) - parseFloat(getComputedStyle(m).paddingRight); });
const wideW = (await box('#main .view')).w;
check(reading === 760 && Math.abs(wideW - pane) <= 2, 'the notes use the whole width', JSON.stringify({ reading, wideW, pane }));
check((await page.locator('#toast').textContent()).includes('Wide mode'), 'a message says so');
await page.screenshot({ path: SHOTS + '/nav-wide.png' });
await page.reload();
await page.waitForSelector('.sheet .outline');
await sleep(400);
check(Math.abs((await box('#main .view')).w - pane) <= 2, 'still wide after a restart');
await go(page, '#/settings/look');
check((await box('#main .view')).w <= 760, 'Settings keep their reading width');
const wideBox = page.locator('.wide-row input');
check(await wideBox.isChecked(), 'Settings → Look shows it, ticked');
await wideBox.uncheck();
await sleep(200);
await go(page, '#/page/Hub');
check((await box('#main .view')).w === 760, 'unticked there: the reading width again');
await page.locator('.title-row [data-a="more"]').click();
await sleep(200);
check((await menuItems()).some((t) => t.startsWith('Wide mode')), 'the page’s ⋯ menu has it', (await menuItems()).join(' / '));
await pickMenu('Wide mode');
await sleep(200);
check(Math.abs((await box('#main .view')).w - pane) <= 2, 'and turns it on');
await page.locator('.title-row [data-a="more"]').click();
await sleep(200);
await pickMenu('Back to reading width');
await sleep(200);
check((await box('#main .view')).w === 760 && await page.evaluate(() => localStorage.getItem('wide')) === 'false', '…and off again');
await go(page, '#/settings/keys');
check((await page.locator('table.keys-change').textContent()).includes('Wide mode'), 'Settings → Shortcuts lists it');

// --------------------------------------------------------------------------------------------
console.log('favourites in another order: drag one');
await go(page, '#/page/Hub');
const favs = () => page.$$eval('#favs .side-list a', (as) => as.map((a) => a.dataset.page).join(', '));
check(await favs() === 'Sourdough Bread, to read, Maths', 'three favourites', await favs());
const row = (name) => box(`#favs .side-list a[data-page="${name}"]`);
let ra = await row('Maths'), rc = await row('Sourdough Bread');
await page.mouse.move(ra.x + 30, ra.y + ra.h / 2);
await page.mouse.down();
await page.mouse.move(ra.x + 30, ra.y + ra.h / 2 - 10, { steps: 2 });
await page.mouse.move(rc.x + 30, rc.y + 3, { steps: 6 });
check(await page.evaluate(() => !!document.querySelector('#favs a.fav-drag')), 'it’s lifted and follows the pointer');
await page.mouse.up();
await sleep(700);
const moved = CONFIG.replace('["Sourdough Bread" ;; the first\n             "to read"   "Maths"]', '["Maths" ;; the first\n             "Sourdough Bread"   "to read"]');
check(await favs() === 'Maths, Sourdough Bread, to read', 'dropped at the top', await favs());
check(read('logseq/config.edn') === moved, 'config.edn: only the names moved; the comment, spacing and everything else as they were', read('logseq/config.edn'));
check(await hashNow() === '#/page/Hub', 'letting go didn’t open the page');
ra = await row('to read');
await page.mouse.move(ra.x + 30, ra.y + ra.h / 2);
await page.mouse.down();
await page.mouse.move(ra.x + 30, ra.y - 40, { steps: 6 });
await page.keyboard.press('Escape');
await page.mouse.up();
await sleep(500);
check(await favs() === 'Maths, Sourdough Bread, to read' && read('logseq/config.edn') === moved, 'Esc while dragging puts it back; nothing written');
await page.locator('#favs .side-list a[data-page="Maths"]').focus();
await page.keyboard.press('Alt+Shift+ArrowDown');
await sleep(600);
check(await favs() === 'Sourdough Bread, Maths, to read' && read('logseq/config.edn') === CONFIG.replace('"to read"   "Maths"', '"Maths"   "to read"'), 'Alt+Shift+↓ on one moves it down a place', await favs());
check(await page.evaluate(() => document.activeElement?.dataset.page) === 'Maths', 'and it keeps the keyboard');
await page.keyboard.press('Alt+Shift+ArrowDown');
await sleep(600);
check(read('logseq/config.edn') === CONFIG, 'once more: the file as it was at the start');
await page.keyboard.press('Alt+Shift+ArrowDown');
await sleep(300);
check(read('logseq/config.edn') === CONFIG, 'the last one can’t go further down: nothing written');

// --------------------------------------------------------------------------------------------
console.log('the ⋯ beside a sidebar entry, and the same menu from a right-click');
await go(page, '#/journals');
const more = page.locator('.side-more');
await page.locator('#favs .side-list a[data-page="Maths"]').hover();
await sleep(150);
const mb = await box('.side-more'), fr = await row('Maths');
check(await more.isVisible() && mb.r <= fr.r && mb.r >= fr.r - 8 && mb.y >= fr.y - 1 && mb.b <= fr.b + 1, 'hovering a favourite shows ⋯ at its right end', JSON.stringify({ mb, fr }));
await more.click();
await sleep(200);
check((await menuItems()).join(' / ') === 'Open in a new tab / Open to the side / Remove from favourites', 'its menu', (await menuItems()).join(' / '));
await page.screenshot({ path: SHOTS + '/nav-side-more.png' });
await pickMenu('Open in a new tab');
await sleep(800);
const tabNames = () => page.$$eval('#histbar .tabs[data-p="0"] .tab-t', (t) => t.map((x) => x.textContent).join(', '));
check(await tabNames() === 'Journals, Maths' && await hashNow() === '#/page/Maths', 'a new tab with that page', await tabNames());
await page.locator('#recent a', { hasText: 'Hub' }).hover();
await sleep(150);
await more.click();
await sleep(200);
check((await menuItems()).join(' / ') === 'Open in a new tab / Open to the side', 'a Recent entry: open in a new tab or to the side', (await menuItems()).join(' / '));
await pickMenu('Open to the side');
await sleep(900);
check(await page.locator('#main2').isVisible() && (await page.locator('#main2 h1.page-title').textContent()).trim() === 'Hub', 'opened on the other side');
await page.locator('#side .nav a[data-view="journals"]').hover();
await sleep(150);
check(!(await more.isVisible()), 'elsewhere in the sidebar: no ⋯');
await page.locator('#favs .side-list a[data-page="to read"]').click({ button: 'right' });
await sleep(200);
check((await menuItems()).join(' / ') === 'Open in a new tab / Open to the side / Remove from favourites', 'a right-click on a favourite: the same menu');
await pickMenu('Remove from favourites');
await sleep(600);
check(await favs() === 'Sourdough Bread, Maths' && !read('logseq/config.edn').includes('"to read"'), 'removed from the list and from config.edn', await favs());
await oneTab();
await sleep(300);

console.log('right-click elsewhere: All pages, Tags, Properties, search results, reference headings');
const rightMenu = async (loc) => { await loc.click({ button: 'right' }); await sleep(200); const m = await menuItems(); await page.keyboard.press('Escape'); await sleep(100); return m.slice(0, 2).join(' / '); };
const TWO = 'Open in a new tab / Open to the side';
await go(page, '#/pages');
check(await rightMenu(page.locator('.rows a', { hasText: 'Hub' })) === TWO, 'All pages');
await go(page, '#/tags');
check(await rightMenu(page.locator('.rows a').first()) === TWO, 'Tags');
await go(page, '#/props');
check(await rightMenu(page.locator('.rows a').first()) === TWO, 'Properties');
await go(page, '#/page/Hub');
await page.waitForSelector('.refgrp h3 a');
check(await rightMenu(page.locator('.refgrp h3 a', { hasText: 'Ref one' })) === TWO, 'a page heading a group of references');
await page.keyboard.press('Control+k');
await page.keyboard.type('Long read');
await sleep(600);
const noMenu = async (loc) => { await loc.click({ button: 'right' }); await sleep(200); const n = await page.locator('.pop.menu').count(); if (n) await page.keyboard.press('Escape'); return n === 0; };
check(await noMenu(page.locator('#search .results li.r-h').first()), 'not on a heading in the list (“Pages”)');
const res = page.locator('#search .results li.r-page', { hasText: 'Long read' }).first();
await res.click({ button: 'right' });
await sleep(200);
check((await menuItems()).join(' / ') === TWO, 'a search result', (await menuItems()).join(' / '));
await pickMenu('Open in a new tab');
await sleep(900);
check(!(await page.locator('#search').isVisible()) && await tabNames() === 'Hub, Long read' && await hashNow() === '#/page/Long read', 'it opens in a new tab and the search closes', await tabNames());
await page.evaluate(() => window.leanApp.openCommands());
await sleep(400);
check(await noMenu(page.locator('#search .results li.r-cmd').first()) && await noMenu(page.locator('#search .results li.r-h').first()), 'nor on a command or a heading in the commands list');
await page.keyboard.press('Escape');
await sleep(200);
await oneTab();
await page.setViewportSize({ width: 800, height: 900 });
await sleep(300);
await page.locator('#topbar [data-a="menu"]').click();
await sleep(300);
await page.locator('#favs .side-list a[data-page="Maths"]').hover();
await sleep(150);
check(!(await more.isVisible()), 'a narrow window (no tabs there): no ⋯');
await page.locator('#favs .side-list a[data-page="Maths"]').click({ button: 'right' });
await sleep(200);
check(!(await page.locator('.pop.menu').count()), 'nor that menu');
await page.keyboard.press('Escape');
await page.setViewportSize({ width: 1280, height: 900 });
await sleep(300);
await page.evaluate(() => document.body.classList.remove('drawer'));

// --------------------------------------------------------------------------------------------
console.log('folding a day in the Journals list from its date');
await go(page, '#/journals');
const today = page.locator('.sheet.day.today');
const arrow = today.locator('.day-fold');
check(await arrow.evaluate((b) => getComputedStyle(b).opacity) === '0', 'the arrow hides until the date is pointed at');
await today.locator('.day-head h2').hover();
await sleep(200);
const ab = await arrow.boundingBox(), tb = await today.locator('.day-head h2').boundingBox();
check(+(await arrow.evaluate((b) => getComputedStyle(b).opacity)) > 0.5 && ab.x + ab.width <= tb.x && ab.y + ab.height / 2 > tb.y && ab.y + ab.height / 2 < tb.y + tb.height, 'then shows left of the date, level with it', JSON.stringify({ ab, tb }));
await today.locator('.outline .bc').first().click({ position: { x: 4, y: 6 } });
await page.waitForSelector('textarea.ed');
await arrow.click();
await sleep(1000); // (a longer day takes slightly longer, Dec 26)
const hgt = (await today.boundingBox()).height;
check(await today.evaluate((s) => s.classList.contains('folded')) && !(await today.locator('.day-body').isVisible()) && hgt < 200, 'a click folds it to its date', hgt);
check(!(await page.locator('textarea.ed').count()) && await arrow.getAttribute('aria-expanded') === 'false', 'the note being typed in there stops; the arrow says it’s folded');
check(await page.locator('.sheet.day').nth(1).locator('.day-body').isVisible(), 'other days stay open');
await page.screenshot({ path: SHOTS + '/nav-day-folded.png' });
await page.reload();
await page.waitForSelector('.sheet.day.today');
await sleep(500);
check(await page.locator('.sheet.day.today.folded').count() === 1, 'still folded after a reload (for the session)');
await page.locator('.sheet.day.today .day-fold').click();
await sleep(1000); // (all the way open)
check(await page.locator('.sheet.day.today .day-body').isVisible(), 'a click opens it again');

console.log('a folded day is never acted on unseen: Ctrl+A and Delete, t o, Undo, find');
const todayFile = `Diary/${TODAY}.md`, yFile = `Diary/${YESTERDAY}.md`;
const todayText = read(todayFile), yText = read(yFile);
const foldToday = async () => { await page.locator('.sheet.day.today .day-fold').click({ force: true }); await sleep(1000); await page.evaluate(() => document.activeElement?.blur()); };
const todayFolded = () => page.evaluate(() => document.querySelector('.sheet.day.today').classList.contains('folded'));
// (Build 67: a day still sliding shut, not yet marked folded, is already out of reach too)
await page.locator('.sheet.day.today .day-fold').click({ force: true });
await sleep(60);
await page.evaluate(() => document.activeElement?.blur());
await page.keyboard.press('Control+a');
await sleep(50);
const early = await page.evaluate(() => window.leanApp.pane.outlines.filter((o) => o.sel).map((o) => o.name));
check(early.join() === YESTERDAY, 'Ctrl+A just after folding a day (still sliding shut): that day is left out too', early.join());
await page.keyboard.press('Escape');
await sleep(900);
check(await todayFolded(), '… and it ends folded');
await page.evaluate(() => document.activeElement?.blur());
await page.keyboard.press('Control+a');
await sleep(200);
const picked = await page.evaluate(() => window.leanApp.pane.outlines.filter((o) => o.sel).map((o) => o.name));
check(picked.join() === YESTERDAY, 'Ctrl+A picks the first day that shows, not the folded one', picked.join());
await page.keyboard.press('Delete');
await sleep(1500);
check(read(todayFile) === todayText && read(yFile) !== yText, 'Delete then: today’s notes untouched (only what showed as selected went)', read(todayFile));
await page.keyboard.press('Control+z');
await sleep(1500);
check(read(yFile) === yText && await todayFolded(), 'Undo brings that day back; today stays folded', read(yFile));
await page.keyboard.press('t');
await page.keyboard.press('o');
await sleep(1300);
check(read(todayFile) === todayText, '“t o” leaves the folded day alone');
await page.keyboard.press('t');
await page.keyboard.press('o');
await sleep(1300);
await page.evaluate(() => document.querySelector('.sheet.day.today').scrollIntoView({ block: 'center' }));
await sleep(300); // (the day was out of sight: scrolled there and pressed at once, on a busy machine the press landed beside its arrow)
await page.locator('.sheet.day.today .day-fold').click({ force: true });
await sleep(1000);
await page.locator('.sheet.day.today .outline .bc', { hasText: 'cold-proving' }).click({ position: { x: 4, y: 6 } });
await page.waitForSelector('textarea.ed');
await page.keyboard.press('End');
await page.keyboard.type(' undo me');
await page.keyboard.press('Escape');
await sleep(1300);
check(read(todayFile).includes('undo me'), 'a change typed in today');
await foldToday();
await page.keyboard.press('Control+z');
await sleep(1500);
check(!(await todayFolded()) && read(todayFile) === todayText, 'Undo of it with today folded: today opens, so the undone change shows', read(todayFile));
await foldToday();
await page.keyboard.press('Control+f');
await sleep(200);
await page.keyboard.type('proving');
await sleep(600);
check(!(await todayFolded()), 'find going to words in a folded day opens it');
await page.keyboard.press('Escape');
await sleep(200);

console.log('folding a page’s references');
await go(page, '#/page/Hub');
await page.waitForSelector('.refgrp[data-page="Ref two"] .refnote');
const grp = (name) => page.locator(`#main .sec:not(.unlinked) .refgrp[data-page="${name}"]`);
const gf = grp('Ref one').locator('.grp-fold');
await grp('Ref one').locator('h3').hover();
await sleep(150);
check(+(await gf.evaluate((b) => getComputedStyle(b).opacity)) > 0.5 && await gf.getAttribute('aria-expanded') === 'true', 'an arrow by the page’s name (on hover)');
await gf.click();
await sleep(700); // (it slides shut over 0.4 s)
check(!(await grp('Ref one').locator('.refnote').first().isVisible()) && await grp('Ref two').locator('.refnote').first().isVisible(), 'a click folds that page’s references away; the others stay', '');
check(await grp('Ref one').locator('h3 a').isVisible(), 'its name still shows');
await page.screenshot({ path: SHOTS + '/nav-refs-folded.png' });
await go(page, '#/page/Maths');
await go(page, '#/page/Hub');
await page.waitForSelector('.refgrp[data-page="Ref two"] .refnote');
check(await grp('Ref one').evaluate((g) => g.classList.contains('folded')) && await grp('Ref one').locator('.refnote').count() === 0, 'coming back: still folded, and not even drawn until it opens');
await grp('Ref one').locator('.grp-fold').click();
await sleep(200);
check(await grp('Ref one').locator('.refnote').count() === 2 && await grp('Ref one').locator('.refnote').first().isVisible(), 'opened: its references show');
await page.locator('.sec.unlinked .disclose').click();
await page.waitForSelector('.sec.unlinked .refgrp');
const ug = page.locator('.sec.unlinked .refgrp').first();
await ug.locator('.grp-fold').click();
await sleep(700); // (closing slides shut first, since Build 62)
check(!(await ug.locator('.refhit').first().isVisible()), 'unlinked references fold the same way');
await go(page, '#/journals');
const dayGrp = page.locator('.sheet.day.today .day-refs .refgrp').first();
await dayGrp.locator('.grp-fold').click();
await sleep(700); // (closing slides shut first, since Build 62)
check(!(await dayGrp.locator('.refnote').first().isVisible()), 'and so do a day’s, in the Journals list');
await dayGrp.locator('.grp-fold').click();

// --------------------------------------------------------------------------------------------
console.log('the note menu: compact on a laptop');
await go(page, '#/page/Hub');
await page.locator('.outline .blk > .bul').first().click({ button: 'right' });
await page.waitForSelector('.note-menu');
const nm = await page.evaluate(() => {
  const m = document.querySelector('.note-menu');
  const items = [...m.querySelectorAll('.nm-item')].map((b) => b.getBoundingClientRect().height);
  return { w: Math.round(m.getBoundingClientRect().width), h: Math.round(m.getBoundingClientRect().height), item: Math.round(Math.max(...items)), sw: Math.round(m.querySelector('.nm-sw').getBoundingClientRect().width), head: Math.round(m.querySelector('.nm-h').getBoundingClientRect().height) };
});
check(nm.w <= 260 && nm.item <= 28 && nm.sw <= 20 && nm.head <= 24, 'small rows, swatches and heading buttons', JSON.stringify(nm));
await page.screenshot({ path: SHOTS + '/nav-note-menu.png' });
await page.keyboard.press('Escape');

// --------------------------------------------------------------------------------------------
console.log('the hover preview scrolls through the whole page');
await go(page, '#/page/Linker');
const link = page.locator('.outline .bc a[data-page="Long read"]');
await link.hover();
await page.waitForSelector('.pop.preview:not([hidden]) .pv-b', { timeout: 4000 }).catch(() => {});
const pv = page.locator('.pop.preview');
const pvState = () => pv.evaluate((p) => { const b = p.querySelector('.pv-body'); return { rows: b.querySelectorAll('.pv-b').length, scrolls: b.scrollHeight > b.clientHeight, h: Math.round(p.getBoundingClientRect().height), text: b.textContent }; });
let st = await pvState();
check(st.rows === 60 && st.scrolls && st.h <= 460, 'the first part shows in a box that scrolls', JSON.stringify({ ...st, text: undefined }));
const pb = await pv.boundingBox();
await page.mouse.move(pb.x + 40, pb.y + 60, { steps: 4 });
await page.mouse.wheel(0, 300);
await sleep(250);
check(await pv.evaluate((p) => p.querySelector('.pv-body').scrollTop) > 0, 'the wheel over it scrolls the box at once', '');
await sleep(500);
check(await pv.isVisible(), 'the mouse can go into it: it stays');
for (let k = 0; k < 40 && !(await pvState()).text.includes('the very last line'); k++) { await page.mouse.wheel(0, 1500); await sleep(60); }
st = await pvState();
check(st.text.includes('long read line 399') && st.text.includes('the very last line') && !st.text.includes('hidden under it'), 'scrolling down draws the rest, to the last note (a folded note’s sub-notes left out)', st.rows);
check(await page.evaluate(() => document.querySelector('#main').scrollTop) === 0, 'the page behind didn’t scroll');
await page.screenshot({ path: SHOTS + '/nav-preview.png' });
await page.mouse.move(pb.x + pb.width + 200, pb.y + pb.height + 100, { steps: 3 });
await sleep(600);
check(!(await pv.isVisible()), 'leaving it closes it');
console.log('the preview isn’t grabby: a click on a note under it reaches the note; going elsewhere closes it quickly');
await link.hover();
await page.waitForSelector('.pop.preview:not([hidden]) .pv-b', { timeout: 4000 }).catch(() => {});
const under = page.locator('.outline .blk > .bc', { hasText: 'another note below' });
const ub = await under.boundingBox(), pb3 = await pv.boundingBox();
check(ub.y > pb3.y && ub.y + ub.height < pb3.y + pb3.height, 'the box covers that note (the case to check)', JSON.stringify({ ub, pb3 }));
await page.mouse.move(ub.x + 6, ub.y + ub.height / 2, { steps: 3 });
await page.mouse.down();
await page.mouse.up();
await sleep(500);
check(await page.evaluate(() => document.querySelector('textarea.ed')?.value) === 'another note below' && !(await pv.isVisible()), 'moving down and clicking edits the note under it; the box goes', await page.evaluate(() => document.querySelector('textarea.ed')?.value));
await page.keyboard.press('Escape');
await page.keyboard.press('Escape');
await sleep(300);
await link.hover();
await page.waitForSelector('.pop.preview:not([hidden]) .pv-b', { timeout: 4000 }).catch(() => {});
const lb = await link.boundingBox();
await page.mouse.move(lb.x + lb.width + 300, lb.y, { steps: 2 });
await sleep(250);
check(!(await pv.isVisible()), 'pointing elsewhere (not into it) closes it within a quarter second');
await link.hover();
await page.waitForSelector('.pop.preview:not([hidden]) .pv-b', { timeout: 4000 }).catch(() => {});
const pb2 = await pv.boundingBox();
await page.mouse.move(pb2.x + 40, pb2.y + 15, { steps: 3 });
await page.locator('.pop.preview .pop-title').click();
await sleep(700);
check(await hashNow() === '#/page/Long read' && !(await pv.isVisible()), 'clicking its title opens the page');

console.log('every look: the strip and a folded day');
for (const look of ['plain', 'plainnight', 'paper', 'night']) {
  await page.evaluate((l) => window.leanApp.setSkin(l), look);
  await go(page, '#/journals');
  await page.locator('.sheet.day.today .day-head h2').hover();
  await sleep(200);
  await page.screenshot({ path: `${SHOTS}/nav-${look}.png` });
}
await page.evaluate(() => window.leanApp.setSkin('calm'));

allErrors.push(...errors);
await browser.close();

// --------------------------------------------------------------------------------------------
console.log('phone');
write('logseq/config.edn', CONFIG); // (the three favourites again, "to read" was removed above)
({ browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, touch: true }));
check(!(await page.locator('#histbar').isVisible()) && !(await page.locator('.side-grip').isVisible()), 'no top strip or handles (the phone bar as before)');
const pDay = page.locator('.sheet.day.today');
const pa = await pDay.locator('.day-fold').boundingBox(), pw = await pDay.locator('.weekday').boundingBox(), ps = await pDay.boundingBox();
check(pa.width >= 44 && pa.height >= 40 && pa.x + pa.width >= ps.x + ps.width - 24 && Math.abs(pa.y + pa.height / 2 - (pw.y + pw.height / 2)) <= 3, 'the day’s arrow: finger-sized, at the right end of the weekday’s line', JSON.stringify({ pa, pw }));
await page.touchscreen.tap(pa.x + pa.width / 2, pa.y + pa.height / 2);
await sleep(600);
check(await pDay.evaluate((s) => s.classList.contains('folded')), 'a tap folds the day');
await page.screenshot({ path: SHOTS + '/nav-phone-day.png' });
await page.touchscreen.tap(pa.x + pa.width / 2, pa.y + pa.height / 2);
await sleep(600);
check(!(await pDay.evaluate((s) => s.classList.contains('folded'))), 'another opens it');
await page.touchscreen.tap(pa.x + pa.width / 2, pa.y + pa.height / 2);
await sleep(600);
await page.locator('#addnote').tap();
await sleep(600);
const plusSt = await page.evaluate(() => ({ folded: document.querySelector('.sheet.day.today').classList.contains('folded'), ed: !!document.querySelector('.sheet.day.today textarea.ed')?.offsetParent }));
check(!plusSt.folded && plusSt.ed, 'the “+” with today folded: today opens, the new note is there to type in', JSON.stringify(plusSt));
await page.keyboard.type('typed after plus');
await sleep(1500);
check(read(`Diary/${TODAY}.md`).trimEnd().endsWith('- typed after plus'), 'and what’s typed is saved in today', read(`Diary/${TODAY}.md`).slice(-60));
await page.evaluate(() => document.activeElement?.blur());
await sleep(300);
await page.locator('#topbar [data-a="menu"]').tap();
await sleep(400);
const cdp = await page.context().newCDPSession(page);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
const prow = (name) => page.locator(`#favs .side-list a[data-page="${name}"]`).boundingBox();
const pfavs = () => page.$$eval('#favs .side-list a', (as) => as.map((a) => a.dataset.page).join(', '));
const start = await pfavs();
let r1 = await prow('to read'), r0 = await prow('Sourdough Bread');
await touch('touchStart', r1.x + 40, r1.y + r1.height / 2);
for (let k = 1; k <= 5; k++) { await touch('touchMove', r1.x + 40, r1.y + r1.height / 2 - k * 8); await sleep(16); }
await touch('touchEnd');
await sleep(500);
check(await pfavs() === start && read('logseq/config.edn') === CONFIG, 'a quick swipe over the favourites doesn’t move them', await pfavs());
r1 = await prow('to read');
await touch('touchStart', r1.x + 40, r1.y + r1.height / 2);
await sleep(600);
for (let k = 1; k <= 6; k++) { await touch('touchMove', r1.x + 40, r1.y + r1.height / 2 + (r0.y + 2 - (r1.y + r1.height / 2)) * k / 6); await sleep(30); }
await touch('touchEnd');
await sleep(800);
check(await pfavs() === 'to read, Sourdough Bread, Maths' && read('logseq/config.edn') === CONFIG.replace('["Sourdough Bread" ;; the first\n             "to read"', '["to read" ;; the first\n             "Sourdough Bread"'), 'hold one, then drag: moved, written to config.edn', await pfavs());
check(await page.evaluate(() => document.body.classList.contains('drawer')), 'the menu stays open');
await page.screenshot({ path: SHOTS + '/nav-phone-favs.png' });
await page.evaluate(() => document.body.classList.remove('drawer'));
await sleep(300);
const bul = await page.locator('.sheet.day.today .outline .blk > .bul').first().boundingBox();
await touch('touchStart', bul.x + bul.width / 2, bul.y + bul.height / 2);
await sleep(700);
await touch('touchEnd');
await page.waitForSelector('.note-menu', { timeout: 3000 }).catch(() => {});
const pitem = await page.evaluate(() => Math.round(Math.min(...[...document.querySelectorAll('.note-menu .nm-item')].map((b) => b.getBoundingClientRect().height))));
check(pitem >= 32, 'the note menu stays easy to tap on a phone (32px rows since Build 32, as he asked)', pitem);
await page.keyboard.press('Escape');
allErrors.push(...errors);
console.log(allErrors.length ? 'script errors:\n' + allErrors.join('\n') : 'no script errors');
await browser.close();
process.exit(failures() ? 1 : 0);
