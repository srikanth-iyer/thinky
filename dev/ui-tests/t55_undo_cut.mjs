// A cut on one page and its paste on another are one step for Undo and Redo (move.js joinCut), also when the
// first page has been left by then: he asked, Dec 30, "So what about changes where I cut paste a block from
// once notes to another". Before, Undo took the pasted notes out again and the page they were cut from had
// forgotten the cut, so they were on neither page. Every check compares whole files. Laptop, then a phone.
import { open, read, write, exists, check, failures, sleep, go, editBlock, readWhen, VAULT } from './lib.mjs';
import fs from 'node:fs';

const PART = +(process.env.PART ?? 1); // (two halves, so they can run side by side: t55_undo_cut2.mjs is the second)

const ID = '6528aaaa-bbbb-4ccc-8ddd-eeeeffff7788';
const B = '- b1\n- b2\n';
let n = 0;
/** Two fresh pages for a case: [the first's name, the second's]. */
const pair = (a, b = B) => { n++; write(`pages/A${n}.md`, a); write(`pages/B${n}.md`, b); return [`A${n}`, `B${n}`]; };
const f = (p) => `pages/${p}.md`;
let { browser, page, errors } = await open({ viewport: { width: 1280, height: 1000 } });
page.setDefaultTimeout(6000);
const key = async (...ks) => { for (const k of ks) { await page.keyboard.press(k); await sleep(60); } };
const toast = () => page.evaluate(() => { const t = document.querySelector('#toast'); return t && !t.hidden ? t.textContent : ''; });
const cut = async (t) => { await editBlock(page, t); await key('Escape', 'Control+x'); };
/** Both files hold what is expected (waited for: saving takes 0.8 s), and still do a moment later. */
async function both(pages, want, msg) {
  for (const [k, p] of pages.entries()) await readWhen(f(p), (t) => t === want[k], 4000);
  await sleep(250);
  const got = pages.map((p) => (exists(f(p)) ? read(f(p)) : null));
  check(JSON.stringify(got) === JSON.stringify(want), msg, JSON.stringify(got) + ' ' + (await toast()));
}
const scan = () => page.evaluate(() => window.leanApp.rescan());

if (PART === 1) {
console.log('notes cut on one page, pasted on another, the first page left');
{
  const A0 = `title-ish:: x\r\n\r\n- a1\r\n  - cut me\r\n    id:: ${ID}\r\n    - kid\r\n\r\n  - a kid\r\n- a3\r\n`; // (its own line ends, indent and a blank line)
  const [A, P] = pair(A0);
  await go(page, `#/page/${A}`);
  await cut('cut me');
  await readWhen(f(A), (t) => !t.includes('cut me'));
  const A1 = read(f(A));
  await go(page, `#/page/${P}`);
  await editBlock(page, 'b2');
  await key('Control+v');
  const P1 = `- b1\n- b2\n- cut me\n  id:: ${ID}\n\t- kid\n`;
  await both([A, P], [A1, P1], 'pasted, with its id');
  await key('Control+z');
  await both([A, P], [A0, B], 'one Undo: out of the second page, back in the first, byte for byte');
  check((await toast()) === `Back in “${A}”.`, 'a message says where they went', await toast());
  check(await page.evaluate(() => document.activeElement?.value) === 'b2', 'the note he was writing in is open again');
  await key('Control+Shift+z');
  await both([A, P], [A1, P1], 'one Redo does both again');
  await key('Control+z');
  await both([A, P], [A0, B], 'and Undo again');
  await key('Control+v');
  await both([A, P], [A0, '- b1\n- b2\n- cut me\n\t- kid\n'], 'pasted once more, now that they are back: a copy, without the id');
  await key('Control+z');
  await both([A, P], [A0, B], 'whose Undo leaves the first page alone');
}

console.log('Redo opens the right note again (third review, Dec 30)');
{
  const [A, P] = pair('- a1\n- cut me\n- a3\n');
  await go(page, `#/page/${A}`);
  await cut('cut me');
  await readWhen(f(A), (t) => !t.includes('cut me'));
  await go(page, `#/page/${P}`);
  await editBlock(page, 'b2');
  await key('Control+v');
  await readWhen(f(P), (t) => t.includes('cut me'));
  await key('Control+z');
  await readWhen(f(P), (t) => t === B);
  await sleep(200);
  write(f(P), '- from a sync\n- b1\n- b2\n');
  await key('Control+Shift+z');
  await readWhen(f(P), (t) => t.includes('cut me'));
  await sleep(300);
  await page.keyboard.type(' typed');
  await both([A, P], ['- a1\n- a3\n', '- from a sync\n- b1\n- b2\n- cut me typed\n'], 'a note merged in above it meanwhile: typing goes on in the pasted note');
  await key('Control+z');
  await sleep(1000);
  await page.route('**/api/save', async (r) => { await sleep(400); return r.continue().catch(() => {}); });
  await page.keyboard.press('Control+Shift+z');
  await page.keyboard.press('Control+k');
  await sleep(1300);
  await page.unroute('**/api/save');
  check(await page.evaluate(() => document.activeElement?.closest('#search') !== null), 'the search box opened meanwhile keeps the keyboard');
  await key('Escape');
}

console.log('undone at once, before anything was saved');
{
  const [A, P] = pair('- a1\n- quick cut\n- a3\n');
  await go(page, `#/page/${A}`);
  await cut('quick cut');
  await go(page, `#/page/${P}`);
  await editBlock(page, 'b2');
  await page.keyboard.press('Control+v');
  await page.keyboard.press('Control+z');
  await both([A, P], ['- a1\n- quick cut\n- a3\n', B], 'both as they were');
}

console.log('words cut out of a note');
{
  const [A, P] = pair('- a1\n- keep these words here\n- a3\n');
  await go(page, `#/page/${A}`);
  await editBlock(page, 'keep these');
  await page.keyboard.type('!');
  await key('Home', 'Shift+Control+ArrowRight', 'Shift+Control+ArrowRight', 'Control+x');
  await page.keyboard.type('X');
  await key('Control+z');
  await both([A, P], ['- a1\n-  words here!\n- a3\n', B], 'typing after the cut is a step of its own');
  await go(page, `#/page/${P}`);
  await editBlock(page, 'b2');
  await page.keyboard.type(' ');
  await key('Control+v');
  await page.keyboard.type('Y');
  await both([A, P], ['- a1\n-  words here!\n- a3\n', '- b1\n- b2 keep theseY\n'], 'pasted in a note on another page');
  await key('Control+z', 'Control+z');
  await both([A, P], ['- a1\n- keep these words here!\n- a3\n', '- b1\n- b2 \n'], 'Undo: the typing after it, then the words go back into their note');
  // the same words copied since: an ordinary paste
  await go(page, `#/page/${A}`);
  await editBlock(page, 'keep these');
  await key('Home', 'Shift+Control+ArrowRight', 'Control+x');
  await page.keyboard.type('keep');
  await key('Shift+Home', 'Control+c');
  await readWhen(f(A), (t) => t.includes('keep these'));
  await go(page, `#/page/${P}`);
  await editBlock(page, 'b1');
  await key('Control+v');
  await readWhen(f(P), (t) => t.includes('b1keep'));
  await key('Control+z');
  await both([A, P], ['- a1\n- keep these words here!\n- a3\n', '- b1\n- b2 \n'], 'something copied in between: Undo leaves the first page alone');
}

console.log('the first page changed since');
{
  const A0 = '- a1\n- cut me\n- a3\n- a4\n';
  let [A, P] = pair(A0);
  await go(page, `#/page/${A}`);
  await cut('cut me');
  await readWhen(f(A), (t) => !t.includes('cut me'));
  await go(page, `#/page/${P}`);
  await editBlock(page, 'b2');
  await key('Control+v');
  await readWhen(f(P), (t) => t.includes('cut me'));
  write(f(A), '- new on top\n- a1\n- a3\n- a4 changed\n'); // (elsewhere on the page)
  await scan();
  await key('Control+z');
  await both([A, P], ['- new on top\n- a1\n- cut me\n- a3\n- a4 changed\n', B], 'changed elsewhere on it: back between the same two notes, the change kept');

  [A, P] = pair(A0);
  await go(page, `#/page/${A}`);
  await cut('cut me');
  await readWhen(f(A), (t) => !t.includes('cut me'));
  await go(page, `#/page/${P}`);
  await editBlock(page, 'b2');
  await key('Control+v');
  await readWhen(f(P), (t) => t.includes('cut me'));
  write(f(A), '- a1 changed\n- a3\n- a4\n');
  await scan();
  await key('Control+z');
  await both([A, P], ['- a1 changed\n- a3\n- a4\n', '- b1\n- b2\n- cut me\n'], 'changed right where they were: nothing is undone, the pasted notes stay');
  check(/can’t be undone any more: “A\d+” was changed since\. What was pasted stays in “B\d+”\./.test(await toast()), 'and a message says why', await toast());

  [A, P] = pair(A0);
  await go(page, `#/page/${A}`);
  await cut('cut me');
  await readWhen(f(A), (t) => !t.includes('cut me'));
  await go(page, `#/page/${P}`);
  await editBlock(page, 'b2');
  await key('Control+v');
  await readWhen(f(P), (t) => t.includes('cut me'));
  write(f(A), A0); // (put back by something else)
  await scan();
  await key('Control+z');
  await both([A, P], [A0, B], 'back there already: only taken out of the second, never twice in the first');

  [A, P] = pair(A0);
  await go(page, `#/page/${A}`);
  await cut('cut me');
  await readWhen(f(A), (t) => !t.includes('cut me'));
  await go(page, `#/page/${P}`);
  await editBlock(page, 'b2');
  await key('Control+v');
  await readWhen(f(P), (t) => t.includes('cut me'));
  fs.renameSync(VAULT + '/' + f(A), VAULT + '/pages/A moved.md');
  await scan();
  await key('Control+z');
  await sleep(600);
  check(!exists(f(A)) && read('pages/A moved.md') === '- a1\n- a3\n- a4\n' && read(f(P)) === '- b1\n- b2\n- cut me\n', 'renamed or gone: the pasted notes stay, and no page is made', await toast());
}

console.log('a page that can’t be saved');
{
  const A0 = '- a1\n- cut me\n- a3\n';
  const [A, P] = pair(A0);
  await go(page, `#/page/${A}`);
  await cut('cut me');
  await readWhen(f(A), (t) => !t.includes('cut me'));
  await go(page, `#/page/${P}`);
  await editBlock(page, 'b2');
  await key('Control+v');
  const P1 = '- b1\n- b2\n- cut me\n';
  await readWhen(f(P), (t) => t === P1);
  const failing = (name) => page.route('**/api/save', (r) => (r.request().postDataJSON().name === name ? r.fulfill({ status: 500, contentType: 'application/json', body: '"locked"' }) : r.continue()));
  await failing(A);
  await key('Control+z');
  await both([A, P], ['- a1\n- a3\n', P1], 'the first page can’t be saved: the pasted notes stay');
  check(/^Couldn’t undo the cut and paste: couldn’t save “A\d+”/.test(await toast()), 'and a message says so', await toast());
  await page.unroute('**/api/save');
  await failing(P);
  await key('Control+z');
  await both([A, P], ['- a1\n- a3\n', P1], 'the second can’t: taken out of the first again, both as they were');
  check(await page.evaluate(() => document.activeElement?.matches('textarea.ed')), 'and the note he was in is open, so typing goes on');
  await page.unroute('**/api/save');
  await key('Control+z');
  await both([A, P], [A0, B], 'tried again once both can be saved: undone');
  // typed while it is being undone (review): what's typed is kept, and the notes are never on neither page
  const slow = (name, bad) => page.route('**/api/save', async (r) => {
    if (r.request().postDataJSON().name !== name) return r.continue();
    await sleep(500);
    return (bad ? r.fulfill({ status: 500, contentType: 'application/json', body: '"locked"' }) : r.continue()).catch(() => {});
  });
  const free = async () => { await sleep(700); await page.unroute('**/api/save'); };
  await key('Control+Shift+z');
  await both([A, P], ['- a1\n- a3\n', P1], 'Redo');
  await slow(P, true);
  await page.keyboard.press('Control+z');
  await sleep(250);
  await page.keyboard.type('z');
  await free();
  await page.keyboard.type('!');
  await both([A, P], [A0, '- b1\n- b2z!\n'], 'typed while the second page’s save was failing: undone, and the typing saved later');
  await key('Control+z', 'Control+z');
  await both([A, P], [A0, B], 'the typing undone too');
  const [C, D] = pair(A0);
  await go(page, `#/page/${C}`);
  await cut('cut me');
  await readWhen(f(C), (t) => !t.includes('cut me'));
  await go(page, `#/page/${D}`);
  await editBlock(page, 'b2');
  await key('Control+v');
  await readWhen(f(D), (t) => t === P1);
  await slow(C, false);
  await page.keyboard.press('Control+z');
  await sleep(200);
  await page.keyboard.type('z');
  await sleep(1500);
  await page.unroute('**/api/save');
  await both([C, D], ['- a1\n- a3\n', '- b1\n- b2\n- cut mez\n'], 'typed while the first page was being saved: not undone');
  check(/^Not undone: something was typed meanwhile/.test(await toast()), 'and a message says so', await toast());
  await key('Control+z', 'Control+z');
  await both([C, D], [A0, B], 'two more Undos: the typing, then the paste with its cut');
  errors.splice(0, errors.length, ...errors.filter((e) => !/500/.test(e)));
}

} else {
console.log('the same page opened again, with other changes before the paste (review, Dec 30)');
{
  const A0 = '- top\n- cut me\n- mid\n- far\n- end\n';
  const again = async (typeIn) => {
    const [A, P] = pair(A0);
    await go(page, `#/page/${A}`);
    await cut('cut me');
    await readWhen(f(A), (t) => !t.includes('cut me'));
    await go(page, `#/page/${P}`);
    await go(page, `#/page/${A}`);
    await editBlock(page, typeIn);
    await page.keyboard.type('!!');
    await editBlock(page, 'end');
    await key('Control+v');
    await readWhen(f(A), (t) => t.endsWith('- cut me\n'));
    await key('Control+z');
    return [A, P];
  };
  let two = await again('far');
  await both(two, ['- top\n- cut me\n- mid\n- far!!\n- end\n', B], 'Undo: the paste, the note back');
  await key('Control+z');
  await both(two, [A0, B], 'Undo again: the typing before it, and the note is still there');
  two = await again('mid');
  await both(two, ['- top\n- mid!!\n- far\n- end\n- cut me\n', B], 'typed right where it was cut: the pasted note stays');
  check(/was changed where the notes were/.test(await toast()), 'and a message says why', await toast());
}

console.log('pasted twice; a page left empty; the same page opened again');
{
  const A0 = '- only one\n\t- its kid\n';
  const [A, P] = pair(A0);
  await go(page, `#/page/${A}`);
  await cut('only one');
  await readWhen(f(A), (t) => !t.includes('only one'));
  const empty = read(f(A));
  await go(page, `#/page/${P}`);
  await editBlock(page, 'b2');
  await key('Control+v', 'Control+v');
  const once = '- b1\n- b2\n- only one\n\t- its kid\n';
  await both([A, P], [empty, '- b1\n- b2\n- only one\n\t- its kid\n\t- only one\n\t\t- its kid\n'], 'pasted twice');
  await key('Control+z');
  await both([A, P], [empty, once], 'Undo: the second paste only');
  await key('Control+z');
  await both([A, P], [A0, B], 'Undo again: the first one, with the cut (the page it left empty is whole again)');

  const C0 = '- top\n- cut me\n- mid\n\t- under mid\n- end\n';
  const [C, D] = pair(C0);
  await go(page, `#/page/${C}`);
  await cut('cut me');
  await readWhen(f(C), (t) => !t.includes('cut me'));
  await go(page, `#/page/${D}`);
  await go(page, `#/page/${C}`);
  await editBlock(page, 'end');
  await key('Control+v');
  await readWhen(f(C), (t) => t.endsWith('- cut me\n'));
  await key('Control+z');
  await both([C, D], [C0, B], 'cut, away and back, pasted lower down: one Undo, back where it was');
  await key('Control+Shift+z');
  await both([C, D], ['- top\n- mid\n\t- under mid\n- end\n- cut me\n', B], 'and Redo');
  await key('Control+z');
  await both([C, D], [C0, B], 'and Undo');
  // pasted under a note shown on its own, below where it was cut
  await cut('cut me');
  await readWhen(f(C), (t) => !t.includes('cut me'));
  await page.locator('.outline .blk', { hasText: /^mid$/ }).first().locator(':scope > .bul').click();
  await sleep(600);
  await editBlock(page, 'under mid');
  await key('Control+v');
  await readWhen(f(C), (t) => t.includes('\t- cut me'));
  await key('Control+z');
  await both([C, D], [C0, B], 'pasted in a note opened on its own: one Undo too');
  check((await page.locator('.outline .blk').first().innerText()).trim() === 'mid' && (await page.evaluate(() => location.hash)).endsWith('/2'), 'which still shows that note', await page.evaluate(() => location.hash));
}

console.log('a cut undone before the paste; the cut’s own message after it');
{
  const A0 = '- a1\n- cut me\n- a3\n';
  let [A, P] = pair(A0);
  await go(page, `#/page/${A}`);
  await cut('cut me');
  await key('Control+z');
  await readWhen(f(A), (t) => t === A0);
  await go(page, `#/page/${P}`);
  await editBlock(page, 'b2');
  await key('Control+v');
  await readWhen(f(P), (t) => t.includes('cut me'));
  await key('Control+z');
  await both([A, P], [A0, B], 'undone first: the paste is a copy, and its Undo leaves the first page alone');

  [A, P] = pair(A0);
  await go(page, `#/page/${A}`);
  await page.locator('.outline .blk', { hasText: 'cut me' }).first().locator(':scope > .bul').click({ button: 'right' });
  await page.locator('.nm-item', { hasText: /^Cut/ }).first().click();
  await sleep(150);
  await page.evaluate((h) => { location.hash = h; }, `#/page/${P}`);
  await sleep(250);
  await editBlock(page, 'b2');
  await key('Control+v');
  await page.locator('#toast .toast-act', { hasText: 'Undo' }).click();
  await both([A, P], [A0, B], 'the message’s Undo, pressed after the paste: both');
}

console.log('two sides');
{
  const A0 = '- a1\n- cut me\n- a3\n', A1 = '- a1\n- a3\n', P1 = '- b1\n- b2\n- cut me\n';
  const [A, P] = pair(A0);
  await go(page, `#/page/${A}`);
  await page.evaluate((p) => window.leanApp.tabs.open(`#/page/${p}`, 'side'), P);
  await sleep(700);
  await cut('cut me');
  await editBlock(page, 'b2');
  await key('Control+v');
  await both([A, P], [A1, P1], 'cut on one, pasted on the other');
  await key('Control+z');
  await both([A, P], [A0, B], 'one Undo on the side it was pasted: both');
  await key('Control+Shift+z');
  await both([A, P], [A1, P1], 'Redo: both');
  await editBlock(page, 'a3');
  await key('Control+z');
  await both([A, P], [A0, B], 'one Undo on the side it was cut: both');
  await key('Control+Shift+z');
  await both([A, P], [A1, P1], 'Redo there: both');
  check(await page.evaluate(() => document.activeElement?.value) === 'a3', 'with the note he was in still open');
  await key('End');
  await page.keyboard.type(' more');
  await readWhen(f(A), (t) => t.includes('more'));
  await editBlock(page, 'b2');
  await key('Control+z');
  await both([A, P], ['- a1\n- a3 more\n', P1], 'a newer change on the first page: refused');
  check(/^First undo the newer changes in “A\d+” \(on the other side\)\./.test(await toast()), 'saying what to undo first', await toast());
  await page.evaluate(() => window.leanApp.tabs.closePane(1));
  await sleep(500);
  await editBlock(page, 'a3 more');
  await key('Control+z', 'Control+z');
  await both([A, P], [A0, B], 'the second page closed: undone from the first, taken out of the other’s file');
}

console.log('the second page without the notes by then (second review, Dec 30): the first keeps them');
{
  const A0 = '- a1\n- cut me\n- a3\n- a4\n', A1 = '- a1\n- a3\n- a4\n', P1 = '- b1\n- b2\n- cut me\n';
  const side = async (a = A0) => {
    const [A, P] = pair(a);
    await go(page, `#/page/${A}`);
    await page.evaluate((p) => window.leanApp.tabs.open(`#/page/${p}`, 'side'), P);
    await sleep(500);
    await cut('cut me');
    await readWhen(f(A), (t) => t === A1);
    return [A, P];
  };
  const close = async () => { await page.evaluate(() => window.leanApp.tabs.closePane(1)); await sleep(400); };
  let [A, P] = await side();
  await editBlock(page, 'b2');
  await key('Control+v');
  await both([A, P], [A1, P1], 'pasted on the other side');
  await close();
  write(f(P), '- b1\n- b2 X\n');
  await scan();
  await editBlock(page, 'a3');
  await key('Control+z');
  await both([A, P], [A0, '- b1\n- b2 X\n'], 'closed, and written again elsewhere without them: Undo puts them back in the first');
  check(/^Back in “A\d+”\. “B\d+” was changed since, so nothing was taken out there: what is still in it is now on both pages\.$/.test(await toast()), 'saying so', await toast());

  // left: pasted on the second page, which another app then changes without the scan having seen it
  [A, P] = pair(A0);
  await go(page, `#/page/${A}`);
  await cut('cut me');
  await readWhen(f(A), (t) => t === A1);
  await go(page, `#/page/${P}`);
  await editBlock(page, 'b2');
  await key('Control+v');
  await readWhen(f(P), (t) => t === P1);
  write(f(P), '- b1\n- b2 X\n');
  await key('Control+z');
  await both([A, P], [A0, '- b1\n- b2 X\n'], 'the same while it is open (a clash): back in the first');

  [A, P] = pair(A0);
  await go(page, `#/page/${A}`);
  await cut('cut me');
  await readWhen(f(A), (t) => t === A1);
  await go(page, `#/page/${P}`);
  await editBlock(page, 'b2');
  await key('Control+v');
  await readWhen(f(P), (t) => t === P1);
  await key('Control+z');
  await both([A, P], [A0, B], 'undone');
  write(f(A), '- a1 X\n- a3\n- a4\n');
  await scan();
  await key('Control+Shift+z');
  await both([A, P], ['- a1 X\n- a3\n- a4\n', P1], 'Redo with the first page without them by then: the second keeps them');

  // a note moved off the first page after the cut: its own Undo never brings the cut back beside the paste
  [A, P] = await side();
  write('pages/Other.md', '- o1\n');
  await page.evaluate(async () => {
    const o = window.leanApp.outlines.find((x) => x.name.startsWith('A')), i = o.blocks.findIndex((b) => b.text === 'a4');
    o.clearSel();
    await (await import('/move.js')).dropElsewhere(o, { a: i, z: i + 1, depth: 0, blocks: o.blocks, changes: o.changes, alt: false }, { page: 'Other' });
  });
  await editBlock(page, 'b2');
  await key('Control+v');
  await readWhen(f(P), (t) => t === P1);
  await editBlock(page, 'a3');
  await key('Control+z');
  await readWhen(f(A), (t) => t === A1);
  await key('Control+z');
  await both([A, P], [A1, P1], 'two Undos on the first side: the move, and no second copy');
  await close();
}

console.log('another tab');
{
  const A0 = '- a1\n- cut me\n- a3\n';
  const [A, P] = pair(A0);
  await go(page, `#/page/${A}`);
  await cut('cut me');
  await page.evaluate((p) => window.leanApp.tabs.open(`#/page/${p}`, 'tab'), P);
  await sleep(700);
  await editBlock(page, 'b2');
  await key('Control+v');
  await both([A, P], ['- a1\n- a3\n', '- b1\n- b2\n- cut me\n'], 'cut in one tab, pasted in another');
  await key('Control+z');
  await both([A, P], [A0, B], 'one Undo: both');
}
}
check(errors.length === 0, 'no script errors', errors.join(' | '));

/** Two days of the Journals list. */
async function journals(phone) {
  await go(page, '#/journals');
  await sleep(500);
  const days = await page.evaluate(() => [...document.querySelectorAll('.sheet.day .page-title')].slice(0, 2).map((x) => x.textContent));
  const files = days.map((d) => `Diary/${d}.md`);
  const T0 = '- today one\n', Y0 = '- yesterday one\n- move me\n\t- its kid\n- yesterday two\n';
  write(files[0], T0); write(files[1], Y0);
  await scan();
  await page.waitForFunction(() => document.querySelectorAll('.sheet.day')[1]?.textContent.includes('move me'));
  const now = async (want, msg) => {
    for (const k of [0, 1]) await readWhen(files[k], (t) => t === want[k], 4000);
    await sleep(250);
    const got = files.map(read);
    check(JSON.stringify(got) === JSON.stringify(want), msg, JSON.stringify(got));
  };
  if (phone) {
    // hold its dot: the note menu, Cut; then the toolbar's Undo
    const b = await page.locator('.outline .blk', { hasText: 'move me' }).last().locator(':scope > .bul').boundingBox();
    const c = await page.context().newCDPSession(page);
    const at = [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }];
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at });
    await sleep(600);
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(400);
    await page.locator('.nm-item', { hasText: /^Cut/ }).first().tap();
    await sleep(400);
  } else await cut('move me');
  const Y1 = '- yesterday one\n- yesterday two\n', T1 = '- today one\n- move me\n\t- its kid\n';
  if (phone) {
    await page.locator('.outline .blk > .bc', { hasText: 'today one' }).first().tap();
    await page.waitForSelector('textarea.ed');
    await page.keyboard.press('End');
  } else await editBlock(page, 'today one');
  await key('Control+v');
  await now([T1, Y1], 'cut from yesterday, pasted today');
  if (phone) {
    await page.locator('#toolbar button[data-t="undo"]').tap();
    await now([T0, Y0], 'the toolbar’s Undo, once: both days as they were');
    check(await page.evaluate(() => document.activeElement?.matches('textarea.ed')), 'the note is still open, so the keyboard stays');
    await page.locator('#toolbar button[data-t="redo"]').tap();
    await now([T1, Y1], 'and Redo');
    return;
  }
  await key('Control+z');
  await now([T0, Y0], 'one Undo: both days as they were');
  await key('Control+Shift+z');
  await now([T1, Y1], 'Redo: both');
  await key('Control+z');
  await now([T0, Y0], 'Undo again');
  // typing in the first day between the cut and the paste: undone before the two, never stuck
  await cut('move me');
  await editBlock(page, 'yesterday two');
  await page.keyboard.type('!');
  await editBlock(page, 'today one');
  await key('Control+v');
  await now([T1, '- yesterday one\n- yesterday two!\n'], 'cut, typed in that day, pasted in the other');
  await key('Control+z');
  await now([T1, Y1], 'Undo: the typing first');
  await key('Control+z');
  await now([T0, Y0], 'then the cut with its paste');
}
if (PART === 2) {
  console.log('two days in the Journals list');
  await journals(false);
  console.log('a note moved off the first day between the cut and the paste (review): never stuck');
  await scan();
  const [T, Y] = await page.evaluate(() => [...document.querySelectorAll('.sheet.day .page-title')].slice(0, 2).map((x) => x.textContent));
  write(`Diary/${T}.md`, '- today one\n'); write(`Diary/${Y}.md`, '- yest one\n- cut me\n- yest two\n- drag me\n');
  await scan();
  await page.waitForFunction(() => document.querySelectorAll('.sheet.day')[1]?.textContent.includes('drag me'));
  await cut('cut me');
  await readWhen(`Diary/${Y}.md`, (t) => !t.includes('cut me'));
  await page.evaluate(async (name) => {
    const o = window.leanApp.outlines[1], i = o.blocks.findIndex((b) => b.text === 'drag me');
    o.clearSel();
    await (await import('/move.js')).dropElsewhere(o, { a: i, z: i + 1, depth: 0, blocks: o.blocks, changes: o.changes, alt: false }, { page: name });
  }, T);
  await editBlock(page, 'today one');
  await key('Control+v');
  await readWhen(`Diary/${T}.md`, (t) => t.includes('cut me'));
  await key('Control+z');
  check((await readWhen(`Diary/${Y}.md`, (t) => t.includes('cut me'))) === '- yest one\n- cut me\n- yest two\n' && (await readWhen(`Diary/${T}.md`, (t) => !t.includes('cut me'))) === '- today one\n- drag me\n', 'one Undo: the cut note back in its day, the moved one where it was moved', read(`Diary/${Y}.md`) + read(`Diary/${T}.md`));
}
check(errors.length === 0, 'no script errors', errors.join(' | '));
await browser.close();

if (PART === 1) {
console.log('the same on a phone');
({ browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, touch: true }));
await journals(true);
check(errors.length === 0, 'no script errors on the phone', errors.join(' | '));
await browser.close();
}
console.log(failures() ? `${failures()} FAILED` : 'all passed');
process.exit(failures() ? 1 : 0);
