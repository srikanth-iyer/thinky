// Dec 12 in a real browser: the first batch from his notes of Dec 1 to Dec 9.
//  1. The quiet days' wheel works with 2 quiet days (Dec 2: it "won't move"; app.js quietRun).
//  2. Fold all shows on Linked references from one page only (Dec 1); filter and sort wait for a second page.
//  3. Fold all folds and opens every level inside the references, not only the page groups (Dec 9).
//  4. Unlinked references get a Fold all too (Dec 9), and it goes once they've slid shut (Dec 12).
//  5. The + rows show a hand cursor (Dec 9).
// (Suggest links with its bar on top: t32_build52. The references box sliding with no jump: t41_build62_motion.)
import { open, write, check, failures, go, sleep } from './lib.mjs';

// a diary file's name in the test folder ("December 8th, 2026")
const title = (d) => { const n = d.getDate(); const suf = n % 100 >= 11 && n % 100 <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'; return d.toLocaleString('en-GB', { month: 'long' }) + ` ${n}${suf}, ${d.getFullYear()}`; };
const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
// the test folder has today and yesterday: a day 4 days ago leaves 2 quiet days between it and yesterday
write(`Diary/${title(ago(4))}.md`, '- a day four days ago\n');
// a page linked from one page only, four levels deep, and one that mentions it without a link
write('pages/Lonely Lighthouse.md', '- linked from one page only\n');
write('pages/Keeper log.md', '- see [[Lonely Lighthouse]]\n\t- level two\n\t\t- level three\n\t\t\t- level four\n');
write('pages/Harbour gossip.md', '- the lonely lighthouse needs paint\n- more on the lonely lighthouse\n');

const { browser, page, errors } = await open();

console.log('1. two quiet days: the wheel turns');
await go(page, '#/journals');
await page.waitForSelector('#main .quiet .q-mark');
await sleep(600);
const two = page.locator('#main .quiet', { has: page.locator('.q-mark[title="2 days with no notes"]') }).first();
await two.scrollIntoViewIfNeeded();
await two.locator('.q-mark').click();
await sleep(600);
const w0 = await two.evaluate((q) => { const w = q.querySelector('.q-wheel'); return { long: w.classList.contains('long'), mid: [...w.children].findIndex((r) => r.classList.contains('mid')), count: q.querySelector('.q-count')?.textContent, room: w.scrollHeight - w.clientHeight }; });
check(w0.long && w0.mid === 0 && w0.count === '1 of 2' && w0.room > 10, '2 quiet days open as the wheel, the first date marked, room to turn it', JSON.stringify(w0));
await two.evaluate((q) => { const w = q.querySelector('.q-wheel'); w.scrollTop = w.scrollHeight; });
await sleep(400);
const w1 = await two.evaluate((q) => { const w = q.querySelector('.q-wheel'); return { mid: [...w.children].findIndex((r) => r.classList.contains('mid')), count: q.querySelector('.q-count')?.textContent }; });
check(w1.mid === 1 && w1.count === '2 of 2', 'turned: the second date is marked', JSON.stringify(w1));

console.log('2. one page links here: Fold all alone');
await go(page, '#/page/Lonely%20Lighthouse');
await page.waitForSelector('#main .sec:not(.unlinked) .refgrp .refnote');
await sleep(500);
const tools = await page.evaluate(() => {
  const sec = document.querySelector('#main .sec:not(.unlinked)'), shown = (s) => { const b = sec.querySelector(s); return !!b && !b.hidden && b.getClientRects().length > 0; };
  return { fold: shown('.ref-fa'), filter: shown('.ref-f'), sort: shown('.ref-s'), box: shown('.ref-tools') };
});
check(tools.fold && !tools.filter && !tools.sort && !tools.box, 'Fold all shows; filter, sort and the filter box don\'t', JSON.stringify(tools));

console.log('3. Fold all and Open all: every level');
// what's hidden inside the reference: its rows (the reference itself, then its sub-notes)
const inside = () => page.evaluate(() => {
  const g = document.querySelector('#main .sec:not(.unlinked) .refgrp');
  const rows = [...g.querySelectorAll('.refnote > *:not(.refmore)')];
  return { folded: g.classList.contains('folded'), rows: rows.length, hidden: rows.filter((r) => r.hidden).length, four: rows.some((r) => !r.hidden && /level four/.test(r.textContent)) };
});
await page.locator('#main .sec:not(.unlinked) .ref-fa').click();
await sleep(700);
const f1 = await inside();
check(f1.folded && f1.hidden > 0, 'Fold all: the group folds, and the notes inside it fold too', JSON.stringify(f1));
check(await page.locator('#main .sec:not(.unlinked) .ref-fa').getAttribute('aria-label') === 'Open all', 'the button then says Open all');
await page.locator('#main .sec:not(.unlinked) .ref-fa').click();
await sleep(700);
const f2 = await inside();
check(!f2.folded && f2.rows >= 4 && f2.hidden === 0 && f2.four, 'Open all: every level shows, the fourth too', JSON.stringify(f2));
// folded again, then the group opened by its own arrow: its notes are still folded (Fold all folded them)
await page.locator('#main .sec:not(.unlinked) .ref-fa').click();
await sleep(700);
await page.locator('#main .sec:not(.unlinked) .refgrp .grp-fold').click();
await sleep(700);
const f3 = await inside();
check(!f3.folded && f3.hidden > 0 && !f3.four, 'a group opened by its own arrow after Fold all: the notes in it stay folded', JSON.stringify(f3));
const nest = await page.evaluate(() => [...document.querySelectorAll('#main .sec:not(.unlinked) .refnote .has-kids')].map((r) => [r.classList.contains('collapsed'), r.querySelector(':scope > .fold')?.getAttribute('aria-expanded')]));
check(nest.length > 0 && nest.every(([c, e]) => c && e !== 'true'), 'their arrows show them folded', JSON.stringify(nest));

console.log('4. Unlinked references: Fold all');
const un = page.locator('#main .sec.unlinked');
const actsShown = () => un.evaluate((s) => { const a = s.querySelector('.sec-h .ref-acts'); return !!a && !a.hidden && a.getClientRects().length > 0; });
check(!(await actsShown()), 'closed: no Fold all');
await un.locator('.disclose').click();
await page.waitForSelector('#main .sec.unlinked .refgrp');
await sleep(600);
check(await actsShown(), 'open, with mentions: Fold all at the heading\'s right end');
await un.locator('.ref-fa').click();
await sleep(700);
check(await un.evaluate((s) => [...s.querySelectorAll('.refgrp')].every((g) => g.classList.contains('folded'))), 'Fold all folds every page\'s mentions');
await un.locator('.ref-fa').click();
await sleep(700);
check(await un.evaluate((s) => [...s.querySelectorAll('.refgrp')].every((g) => !g.classList.contains('folded'))), 'Open all opens them again');
const closing = await un.evaluate((s) => {
  s.querySelector('.disclose').click();
  const a = s.querySelector('.sec-h .ref-acts');
  return { during: !a.hidden }; // (still there while the mentions slide shut)
});
await sleep(700);
check(closing.during && !(await actsShown()), 'closing: Fold all stays while they slide shut, then goes with them', JSON.stringify(closing));

console.log('5. the + rows: a hand cursor');
const cur = await page.evaluate(() => [...document.querySelectorAll('#main .add-end, #main .add-start')].map((b) => getComputedStyle(b).cursor));
check(cur.length > 0 && cur.every((c) => c === 'pointer'), 'a hand over the +', JSON.stringify(cur));

check(errors.length === 0, 'no errors', errors.join(' | '));
await browser.close();
if (failures()) process.exit(1);
