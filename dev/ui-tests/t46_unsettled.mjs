// Dec 22 (a reader's comment on thinky's post, checked and confirmed): a page's file that a sync app is
// still writing while he types.
//  1. half written (cut off in the middle of a line): nothing is saved over it and the notes it lacks
//     aren't taken as deleted; once it is whole, his words and the other device's are both in it;
//  2. a file that keeps changing: a few calm tries, not some 80 saves a second, a note above the page
//     after a few seconds, his typing never interrupted; saved by itself once the file settles;
//  3. a clash with nothing left to choose, again and again: the same few tries;
//  4. moving a note, and merging a conflict copy, while a page's file is being written: nothing is lost;
//     (nor when a note edited inside a reference is let go of meanwhile);
//  5. a half-written file nobody finishes: he is asked, his page's notes suggested.
import fs from 'node:fs';
import { open, check, failures, sleep, go, editBlock, read, write, readWhen, exists, VAULT, SHOTS } from './lib.mjs';

const FULL = '- note one\n- note two\n- note three is long\n- note four\n- note five\n';
write('pages/Half.md', FULL);
write('pages/Stuck.md', FULL);
write('pages/Busy.md', '- alpha\n- beta\n');
write('pages/Round.md', '- alpha\n- beta\n');
write('pages/Target.md', '- a page\n');
write('pages/Refd.md', '- see [[Target]]\n- a note after it\n');
write('pages/Movers.md', '- stays\n- goes\n');
write('pages/Shelf.md', '- already here\n');
write('pages/Copied.md', '- one\n- two\n');
write('pages/Copied (conflict 2026-12-22-10-00-00).md', '- one\n- two\n- three, from the phone\n');

const { browser, page, errors } = await open();
const waitNote = page.locator('.banner.wait');
const clash = page.locator('.clash');
const editing = () => page.evaluate(() => document.activeElement?.matches('textarea.ed') ? /** @type {HTMLTextAreaElement} */ (document.activeElement).value : null);
const copies = (name) => { const d = `${VAULT}/logseq/bak/pages/${name}`; return fs.existsSync(d) ? fs.readdirSync(d).map((f) => fs.readFileSync(`${d}/${f}`, 'utf8')) : []; };
/** The core's answer to each save of page `name` until off(): `body`. `n`: how many there were. */
async function answer(name, body) {
  const a = { n: 0, off: () => page.unroute('**/save') };
  await page.route('**/save', (r) => {
    if (r.request().postDataJSON()?.name !== name) return r.continue();
    a.n++;
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, hash: 'h' + a.n, conflict: true, ...body }) });
  });
  return a;
}

console.log('1. a half-written file, then the rest of it');
await go(page, '#/page/Half');
await editBlock(page, 'note one');
const cut = '- note one\n- note two\n- note three, phone\n- note fo';
write('pages/Half.md', cut);
await page.keyboard.type(' mine');
await sleep(2500);
check(read('pages/Half.md') === cut, 'nothing is written over the half-written file', read('pages/Half.md'));
check(await clash.count() === 0 && await waitNote.count() === 0 && await editing() === 'note one mine', 'no question, no note yet, and the note is still open for typing', await editing());
check(copies('Half').some((t) => t.includes('note one mine') && t.includes('note five')), 'a copy of his version is in the backup folder');
write('pages/Half.md', '- note one\n- note two\n- note three, phone\n- note four\n- note five\n');
const whole = '- note one mine\n- note two\n- note three, phone\n- note four\n- note five\n';
check(await readWhen('pages/Half.md', (t) => t === whole) === whole, 'once it is whole, both changes are in it and nothing is missing', read('pages/Half.md'));

console.log('2. a file that keeps changing');
await page.keyboard.press('Escape');
await go(page, '#/page/Busy');
const busy = await answer('Busy', { unsettled: true });
await editBlock(page, 'alpha');
await page.keyboard.type(' mine');
const before = await page.evaluate(() => document.querySelector('.outline').getBoundingClientRect().top);
// (the slide stopped at its start, quarter, half, three quarters and end: where the notes start then)
await page.waitForFunction(() => !!(/** @type {any} */ (document.querySelector('.banner.wait')))?.slideAnim, null, { timeout: 9000, polling: 'raf' }).catch(() => {});
const tops = await page.evaluate(() => {
  const a = /** @type {any} */ (document.querySelector('.banner.wait'))?.slideAnim, el = document.querySelector('.outline');
  if (!a) return null;
  a.pause();
  const at = [0, 0.25, 0.5, 0.75, 0.999].map((p) => { a.currentTime = p * a.effect.getTiming().duration; return el.getBoundingClientRect().top; });
  a.play();
  return at;
});
await sleep(1300);
const top = await page.evaluate(() => document.querySelector('.outline').getBoundingClientRect().top);
check(!!tops && Math.abs(tops[0] - before) < 1 && tops.every((t, i) => !i || t > tops[i - 1]) && Math.abs(tops[4] - top) < 1, 'the waiting note slides open: the notes move down with it, with no jump at either end', JSON.stringify({ before, tops, top }));
check(busy.n >= 3 && busy.n <= 6, 'a few tries, further and further apart', busy.n);
check(/Not saved yet/.test(await waitNote.textContent()) && await clash.count() === 0 && await editing() === 'alpha mine', 'a note says it isn’t saved yet; the note is still open for typing', await waitNote.textContent());
await page.screenshot({ path: SHOTS + '/unsettled-wait.png' });
await page.keyboard.type(' too');
await sleep(300);
check(await editing() === 'alpha mine too', 'typing goes on');
await busy.off();
const settled = await readWhen('pages/Busy.md', (t) => t.includes('too'), 16000);
check(settled === '- alpha mine too\n- beta\n', 'saved by itself once the file settles', settled);
await waitNote.waitFor({ state: 'detached', timeout: 3000 }).catch(() => {});
check(await waitNote.count() === 0, 'and the note goes');
check(copies('Busy').length <= 4, 'no pile of copies', copies('Busy').length);

console.log('3. a clash with nothing left to choose, again and again');
await page.keyboard.press('Escape');
await go(page, '#/page/Round');
const round = await answer('Round', {});
await editBlock(page, 'alpha');
await page.keyboard.type(' mine');
await waitNote.waitFor({ timeout: 9000 });
await sleep(1000);
check(round.n >= 3 && round.n <= 6, 'a few tries, further and further apart, not a loop', round.n);
check(await page.locator('.banner:not(.wait):not([hidden])').count() === 0 && await clash.count() === 0, 'only the waiting note shows, nothing to choose');
await round.off();
check((await readWhen('pages/Round.md', (t) => t.includes('mine'), 16000)) === '- alpha mine\n- beta\n', 'saved once the answer changes', read('pages/Round.md'));

console.log('4. moving a note, and merging a conflict copy');
await go(page, '#/page/Movers');
const mover = await answer('Movers', { unsettled: true });
await page.locator('.outline .blk', { hasText: 'goes' }).first().locator(':scope > .bul').click({ button: 'right' });
await page.locator('.note-menu .nm-item', { hasText: 'Move to page' }).click();
await page.locator('.modal .pp-find').fill('shelf');
await sleep(150);
await page.keyboard.press('Enter');
await page.locator('#toast', { hasText: 'Nothing was moved' }).waitFor({ timeout: 5000 }).catch(() => {});
check(/Nothing was moved.*still being changed/.test(await page.locator('#toast').textContent()), 'the move says why it didn’t happen', await page.locator('#toast').textContent());
check(read('pages/Movers.md') === '- stays\n- goes\n' && read('pages/Shelf.md') === '- already here\n' && await page.locator('.outline .bc', { hasText: 'goes' }).count() === 1 && await clash.count() === 0, 'both pages are as they were', read('pages/Shelf.md'));
await mover.off();
const copied = await answer('Copied', { unsettled: true });
await page.evaluate(async () => { const m = await import('/clash.js'); m.openCopyMerge(window.leanApp, 'pages/Copied (conflict 2026-12-22-10-00-00).md'); });
await page.locator('.cl-copy [data-c="apply"]').click({ timeout: 8000 });
await page.locator('#toast', { hasText: 'the copy was left' }).waitFor({ timeout: 5000 }).catch(() => {});
check(copied.n >= 1 && exists('pages/Copied (conflict 2026-12-22-10-00-00).md') && read('pages/Copied.md') === '- one\n- two\n', 'the page couldn’t be saved yet, so the conflict copy stays', await page.locator('#toast').textContent());
await copied.off();
check((await readWhen('pages/Copied.md', (t) => t.includes('three'), 8000)) === '- one\n- two\n- three, from the phone\n', 'the page is saved by itself afterwards', read('pages/Copied.md'));

console.log('4b. a note edited inside a reference, let go of while its page’s file is half written');
await go(page, '#/page/Target');
await page.locator('.refnote', { hasText: 'see' }).locator('.refhit .bc').first().click({ position: { x: 6, y: 8 } });
await page.waitForSelector('.refnote.live textarea.ed');
await page.keyboard.press('End');
write('pages/Refd.md', '- see [[Target]]\n- a note af');
await page.keyboard.type(' first');
await sleep(1300);
await page.keyboard.type(' second');
await page.evaluate(() => window.leanApp.dropLive(document.body)); // (what drawing the references again does)
await sleep(3500);
check(copies('Refd').some((t) => t.includes('first second')), 'all he typed is in a copy', JSON.stringify(copies('Refd')));

console.log('5. a half-written file nobody finishes');
await go(page, '#/page/Stuck');
await editBlock(page, 'note one');
const left = '- note one\n- note two\n- note th';
write('pages/Stuck.md', left);
await page.keyboard.type(' mine');
const comparing = page.waitForRequest('**/clash', { timeout: 30000 });
await page.route('**/clash', async (r) => { await sleep(600); await r.continue(); }); // (a slow comparison)
await comparing;
await page.keyboard.type(' late'); // (typed while it compares)
await clash.waitFor({ timeout: 10000 });
await page.unroute('**/clash');
const asked = (await clash.textContent()).replace(/\s+/g, ' ');
check(/may be unfinished/.test(asked) && /note three is long/.test(asked) && /note five/.test(asked) && await clash.locator('.cl-item').count() === 1, 'he is asked, and sees the notes the file lacks', asked);
check(await clash.locator('.cl-col.mine input').isChecked(), 'his page’s notes are suggested');
await waitNote.waitFor({ state: 'detached', timeout: 3000 }).catch(() => {}); // (it slides shut)
check(read('pages/Stuck.md') === left && await waitNote.count() === 0, 'nothing is saved until he chooses');
await page.screenshot({ path: SHOTS + '/unsettled-choose.png' });
await clash.locator('[data-c="apply"]').click();
const kept = '- note one mine late\n- note two\n- note three is long\n- note four\n- note five'; // (no line break at its end, as the file had none)
check(await readWhen('pages/Stuck.md', (t) => t.trimEnd() === kept).then((t) => t.trimEnd()) === kept, 'the whole page is saved, with what was typed last', read('pages/Stuck.md'));
check(copies('Stuck').includes(left), 'and the half-written version is in the backup folder', JSON.stringify(copies('Stuck')));

check(errors.length === 0, 'no script errors', errors.join('\n'));
await browser.close();
process.exit(failures() ? 1 : 0);
