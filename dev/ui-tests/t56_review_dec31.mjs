// Two faults an outside review pointed at (Dec 31): (1) a change that Undo can't take back any more, because its page was
// changed somewhere else since, was skipped without a word, and an older change in another day was undone in its place;
// (2) today's ⋯ menu didn't learn of quick captures that came in while the Journals list was open. On a laptop; on a phone: t56_review_dec31_phone.mjs.
import fs from 'node:fs';
import { open, check, failures, sleep, go, editBlock, read, write, readWhen, VAULT } from './lib.mjs';

const M = 'January February March April May June July August September October November December'.split(' ');
const title = (back) => { // the sample folder's day names: "December 27th, 2026"
  const d = new Date(Date.now() - back * 864e5), n = d.getDate();
  return `${M[d.getMonth()]} ${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}, ${d.getFullYear()}`;
};
const [T, Y, B] = [0, 1, 2].map((k) => `Diary/${title(k)}.md`); // today, yesterday, the day before
const [T0, Y0, B0] = ['- today one\n- today two\n', '- yday one\n- yday two\n', '- before one\n'];
const Q = '[[quick capture]]: #inbox';

for (const [size, opts] of [process.env.PART === '2' ? ['phone', { viewport: { width: 390, height: 780 }, touch: true }] : ['laptop', {}]]) {
  console.log(size);
  fs.rmSync(`${VAULT}/pages/filing rules.md`, { force: true });
  const { browser, page, errors, keys } = await open(opts);
  page.setDefaultTimeout(6000);
  const toast = () => page.evaluate(() => { const t = document.querySelector('#toast'); return t && !t.hidden ? t.textContent : ''; });
  const quiet = () => page.evaluate(() => window.leanApp.hideToast());
  const rescan = () => page.evaluate(() => window.leanApp.rescan());
  /** Until thinky has nothing left to save, read or move: on a slow machine (GitHub's, Jan 1) words can be in the file a while before their
   *  save is over, and a page still saving isn't read again yet. */
  const idle = () => page.waitForFunction(() => { const a = window.leanApp; return !a.moving && !a.undoing && !a.scanning && a.outlines.every((o) => !o.dirty && !o.saving); }, null, { timeout: 20000 });
  const inFile = async (file, ok) => { await readWhen(file, ok); await idle(); };
  /** The Journals list with the three days as they start, and no steps to undo. */
  const fresh = async () => { write(T, T0); write(Y, Y0); write(B, B0); await rescan(); await idle(); await go(page, '#/page/Maths'); await go(page, '#/journals'); await page.waitForSelector('.sheet.today .outline'); await sleep(500); };
  /** Types words at the end of a note, and waits until they are in its file. */
  const type = async (note, words, file) => { await editBlock(page, note); await page.keyboard.type(words); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await inFile(file, (t) => t.includes(words)); };
  /** The phone, or Claude, adds a note to a file; thinky takes it in. */
  const elsewhere = async (file, note = '- from elsewhere\n') => { await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); /* (a page in use is read again only once he stops) */
    await idle(); write(file, read(file) + note); await rescan(); await idle(); await sleep(200); };
  /** Undo as he does it: Ctrl+Z, or the button above the phone's keyboard, with a note open. */
  const undo = async (redo = false) => {
    await idle();
    await quiet();
    if (size === 'laptop') await page.keyboard.press(redo ? 'Control+Shift+z' : 'Control+z');
    else {
      if (!(await page.$('textarea.ed'))) { await editBlock(page, 'today one'); await sleep(250); }
      check(keys.up, 'the keyboard is up');
      await page.locator(`#toolbar [data-t="${redo ? 'redo' : 'undo'}"]`).tap();
    }
    await sleep(300);
    await idle();
    await sleep(100);
  };
  const files = () => [T, Y, B].map(read).join('---\n');
  const says = async (re, msg) => check(re.test(await toast()), msg, await toast());

  console.log(' a day changed elsewhere since: Undo says so, and only then goes on to an older change');
  await fresh();
  await type('yday one', ' OLD', Y);
  await type('today two', ' NEW', T);
  await elsewhere(T);
  let was = files();
  await undo();
  check(files() === was, 'the first Undo changes no day', files());
  await says(new RegExp(`^“${title(0)}” was changed somewhere else or refreshed, so earlier changes in it can’t be undone\\. Undo again goes on to an older change, in “${title(1)}”\\.$`), 'it says which day, why, and what comes next');
  await undo();
  check(read(Y) === Y0 && read(T) === was.split('---\n')[0], 'the next one takes back the older change', files());
  await undo(true);
  check(read(Y).includes('OLD'), 'and Redo brings it back');

  console.log(' merged into a day while he typed there');
  await fresh();
  await type('yday one', ' OLD', Y);
  await editBlock(page, 'today two');
  await page.keyboard.type(' NEW');
  write(T, T0 + '- from elsewhere\n');
  await page.keyboard.press('Escape');
  await inFile(T, (t) => t.includes('NEW') && t.includes('elsewhere'));
  await sleep(300);
  was = files();
  await undo();
  check(was.includes('NEW') && files() === was, 'Undo changes no day', files());
  await says(/^“.+” was changed somewhere else or refreshed/, 'and says why');

  console.log(' Redo');
  await fresh();
  await type('today two', ' FIRST', T);
  await type('yday one', ' SECOND', Y);
  await undo();
  await undo();
  check(files() === [T0, Y0, B0].join('---\n'), 'two changes undone', files());
  await elsewhere(T);
  was = files();
  await undo(true);
  check(files() === was, 'the first Redo changes no day', files());
  await says(new RegExp(`earlier changes in it can’t be redone\\. Redo again goes on to a later change, in “${title(1)}”\\.$`), 'and says why');
  await undo(true);
  check(read(Y).includes('SECOND'), 'the next one goes on to the other day');

  console.log(' two days changed elsewhere, and typing after that');
  await fresh();
  await type('before one', ' OLD', B);
  await type('yday one', ' MID', Y);
  await type('today two', ' NEW', T);
  await elsewhere(Y);
  await elsewhere(T);
  await type('today one', ' LAST', T);
  await undo();
  check(!read(T).includes('LAST') && read(T).includes('NEW'), 'what was typed since is undone as ever');
  was = files();
  await undo();
  check(files() === was, 'then it stops', files());
  await says(new RegExp(`Undo again goes on to an older change, in “${title(2)}”\\.$`), 'once for both days, with the day it goes on to');
  await undo();
  check(read(B) === B0, 'and goes on there', read(B));

  console.log(' a page on its own');
  write('pages/Alone.md', '- a\n- b\n');
  await rescan();
  await go(page, '#/page/Alone');
  await type('b', ' typed', 'pages/Alone.md');
  await elsewhere('pages/Alone.md');
  if (size === 'phone') { await editBlock(page, 'typed'); await sleep(250); }
  await undo();
  check(read('pages/Alone.md') === '- a\n- b typed\n- from elsewhere\n', 'nothing is undone', read('pages/Alone.md'));
  check((await toast()) === '“Alone” was changed somewhere else or refreshed, so earlier changes in it can’t be undone.', 'it says why', await toast());
  await undo();
  check((await toast()) === 'Nothing to undo', 'and after that there is nothing', await toast());

  if (size === 'laptop') {
    console.log(' more changes than are kept');
    await fresh();
    await type('yday one', ' OLD', Y);
    await editBlock(page, 'today two');
    await page.keyboard.press('Escape');
    for (let i = 0; i < 205; i++) await page.keyboard.press('Control+Enter'); // (its to-do mark, round and round: a step each)
    await sleep(1200);
    await page.evaluate(() => { for (let i = 0; i < 200; i++) window.leanApp.undo(); });
    await sleep(1000);
    was = files();
    await undo();
    check(files() === was && read(Y).includes('OLD'), 'the oldest are gone: it stops there too', files());
    check((await toast()) === `Earlier changes in “${title(0)}” can’t be undone any more. Undo again goes on to an older change, in “${title(1)}”.`, 'without saying it was changed somewhere else', await toast());

    console.log(' notes moved to another day, then their first day changed elsewhere');
    await fresh();
    await type('before one', ' OLD', B);
    await page.evaluate(async ([from, to]) => { // (as a drag of its dot ends)
      const { dropElsewhere } = await import('/move.js'), [S, o] = [from, to].map((n) => window.leanApp.outlines.find((x) => x.name === n));
      await dropElsewhere(S, { a: 1, z: 2, depth: 0, blocks: S.blocks, changes: S.changes }, { o, t: { own: false, B: null, end: o.blocks.length, d: 0, blocks: o.blocks } });
    }, [title(0), title(1)]);
    await idle();
    check(read(Y) === `${Y0}- today two\n`, 'moved', files());
    await elsewhere(T);
    was = files();
    await undo();
    check(files() === was, 'Undo changes no day', files());
    await says(/^That move can’t be undone any more/, 'it says the move can’t be undone');
    await undo();
    check(read(B) === B0, 'the next one goes on to the older change, with no more words', await toast());

    for (const [day, when] of [[T, 'its first day changed elsewhere'], [Y, 'its second day changed elsewhere']]) {
    console.log(` a cut pasted in another day, ${when}: undone all the same`);
    await fresh();
    await type('before one', ' OLD', B);
    await editBlock(page, 'today one');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+x');
    await inFile(T, (t) => !t.includes('today one'));
    if (day === T) await elsewhere(T);
    await editBlock(page, 'yday two');
    await page.keyboard.press('Control+v');
    await inFile(Y, (t) => t.includes('today one'));
    await page.keyboard.press('Escape');
    if (day === Y) { await page.keyboard.press('Escape'); write(Y, '- from elsewhere\n' + read(Y)); await rescan(); await sleep(200); }
    await undo();
    check(files() === (day === T ? [`${T0}- from elsewhere\n`, Y0, '- before one OLD\n'] : [T0, `- from elsewhere\n${Y0}`, '- before one OLD\n']).join('---\n'), 'one Undo: the cut and the paste undone', files());
    await undo();
    check(read(B) === B0, 'and the next goes straight on: nothing there was left to undo', await toast());
    }

    console.log(' a note edited inside a reference, the list drawn again since');
    write('pages/Src.md', '- see [[Target]] ref words\n');
    write('pages/Target.md', '- own one\n');
    await rescan();
    await go(page, '#/page/Target');
    await type('own one', ' OLD', 'pages/Target.md');
    await page.locator('.refnote', { hasText: 'ref words' }).locator('.refhit .bc').first().click();
    await page.waitForSelector('.refnote.live textarea.ed');
    await page.keyboard.press('End');
    await page.keyboard.type(' NEW');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await inFile('pages/Src.md', (t) => t.includes('NEW'));
    await page.evaluate(() => window.leanApp.dropLive(document.querySelector('.refnote.live').parentElement));
    await undo();
    check(read('pages/Target.md') === '- own one OLD\n', 'the page’s own older change isn’t undone in its place', read('pages/Target.md'));
    await says(/^Earlier changes in “Src” can’t be undone any more\. Undo again goes on to an older change, in “Target”\.$/, 'it says so');
    await undo();
    check(read('pages/Target.md') === '- own one\n', 'then it is', read('pages/Target.md'));
    for (const [from, to] of [['own one', 'ref words'], ['ref words', 'own one']]) { // (cut on the page and pasted in the reference, then the other way)
      write('pages/Src.md', '- see [[Target]] ref words\n\t- ref words under it\n');
      write('pages/Target.md', '- own one\n- own one more\n');
      await rescan();
      await go(page, '#/page/Maths');
      await go(page, '#/page/Target');
      const first = [read('pages/Src.md'), read('pages/Target.md')].join('---\n');
      const at = async (words) => {
        if (words === 'own one') await editBlock(page, 'own one more');
        else { await page.locator('.refnote').locator('.refhit .bc, .outline .blk > .bc', { hasText: 'under it' }).first().click(); await page.waitForSelector('.refnote.live textarea.ed'); }
      };
      await at(from);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Control+x');
      await sleep(1000);
      await idle();
      await at(to);
      await page.keyboard.press('Control+v');
      await sleep(1000);
      await idle();
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      const now = () => [read('pages/Src.md'), read('pages/Target.md')].join('---\n');
      check(now() !== first, `cut from “${from}”, pasted by “${to}”`, now());
      await page.evaluate(() => window.leanApp.dropLive(document.querySelector('.refnote.live').parentElement));
      await undo();
      check(now() === first, 'one Undo puts both back', `${now()} ${await toast()}`);
      await undo();
      check((await toast()) === 'Nothing to undo', 'and then there is nothing left', await toast());
    }

    console.log(' the other side of the window');
    await fresh();
    await type('today two', ' LEFT', T);
    await page.evaluate(() => window.leanApp.tabs.open('#/page/Alone', 'side'));
    await sleep(700);
    await page.locator('.pane').nth(1).locator('.outline .blk > .bc', { hasText: 'a' }).first().click();
    await page.keyboard.press('End');
    await page.keyboard.type(' RIGHT');
    await page.keyboard.press('Escape');
    await inFile('pages/Alone.md', (t) => t.includes('RIGHT'));
    await elsewhere('pages/Alone.md');
    await page.evaluate(() => window.leanApp.tabs.activate(0));
    await undo();
    check(read(T) === T0, 'a page there changed elsewhere: this side’s Undo is as ever', read(T));
    await page.evaluate(() => window.leanApp.tabs.activate(1));
    await undo();
    await says(/^“Alone” was changed/, 'and there it says so');
    await page.evaluate(() => window.leanApp.tabs.closePane(1));
    await sleep(500);

    console.log(' a filing, then a change that can’t be undone any more');
    write('pages/Garden plan.md', '- beds\n');
    await fresh();
    write(B, `${B0}- **18:04** ${Q} [[Garden plan]] cold frames https://growveg.example/x\n`);
    await rescan();
    await page.waitForFunction(() => window.leanApp.captures === 1);
    await page.locator('.sheet.today .day-more').click();
    await page.locator('.menu button', { hasText: 'File quick captures' }).click();
    await page.waitForSelector('.modal .cap-row');
    await sleep(450);
    await page.click('.modal [data-v="file"]');
    await page.waitForSelector('.cap-done:not([hidden])');
    await page.click('.modal [data-v="close"]');
    await sleep(600);
    await type('today two', ' NEW', T);
    await elsewhere(T);
    was = files();
    await undo();
    check(files() === was && !/18:04/.test(was), 'the filing isn’t taken back in its place', files());
    await says(new RegExp(`^“${title(0)}” was changed.*Undo again goes on to the captures filed before that\\.$`), 'it says why, and what comes next');
    await undo();
    check(/18:04/.test(read(B)), 'the next Undo takes the filing back', read(B));
  }

  console.log(' quick captures that come in while the Journals list is open');
  await fresh();
  await page.waitForFunction(() => window.leanApp.captures === 0);
  const menu = async () => {
    await page.locator('.sheet.today .day-more').click();
    await sleep(500);
    const row = page.locator('.menu button', { hasText: 'File quick captures' });
    const n = (await row.count()) ? await row.locator('.mhint').textContent() : '';
    await page.keyboard.press('Escape');
    await sleep(400);
    return n;
  };
  check((await menu()) === '', 'none waiting: not in the menu');
  await elsewhere(T, `- **18:04** ${Q} [[Garden plan]] cold frames https://growveg.example/x\n- **18:05** ${Q} a chart tool https://charts.example/x\n- **18:06** ${Q} my visa papers https://a.example/visa\n- **18:07** ${Q} only a thought\n`);
  check((await menu()) === '1', 'one your rules can file came in: today’s menu has it, with 1', await menu());
  await fresh();
  await editBlock(page, 'today two');
  await page.keyboard.type(' NEW');
  write(T, `${T0}- **18:04** ${Q} [[Garden plan]] cold frames https://growveg.example/x\n- **18:05** ${Q} a chart tool https://charts.example/x\n- **18:06** ${Q} my visa papers https://a.example/visa\n- **18:07** ${Q} only a thought\n`);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await inFile(T, (t) => t.includes('NEW') && t.includes('18:04'));
  await sleep(300);
  check((await menu()) === '1', 'also when it came in with what he typed, as that was saved', await menu());
  await page.evaluate(() => localStorage.setItem('ai', JSON.stringify({ provider: 'ollama', base: 'http://127.0.0.1:9/v1', textModel: 'made-up' })));
  await elsewhere(Y);
  check((await menu()) === '1', 'an AI set up, Suggest places off: the same');
  await go(page, '#/settings');
  await page.locator('[role="tab"]', { hasText: /^AI$/ }).click();
  await page.locator('[data-f="places"]').click();
  await go(page, '#/journals');
  await page.waitForSelector('.sheet.today .day-more');
  await sleep(600);
  check((await menu()) === '2', 'on: the one only the AI could place counts too, not the personal one or the thought', await menu());
  write(T, `${T0}- **18:05** ${Q} a chart tool https://charts.example/x\n`);
  await rescan();
  await sleep(200);
  check((await menu()) === '1', 'and with only that one, it is in the menu', await menu());
  write(T, T0);
  await rescan();
  await sleep(200);
  check((await menu()) === '', 'filed on another device: gone from the menu');
  const real = errors.filter((e) => !/status of 400/.test(e)); // (no AI answers at that address)
  check(!real.length, 'no script errors', real.join(' | '));
  await browser.close();
}
process.exit(failures() ? 1 : 0);
