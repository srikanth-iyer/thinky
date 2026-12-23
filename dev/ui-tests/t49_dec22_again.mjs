// What the second look at the Dec 22 fixes found (t47_dec22_review has the first; each made to happen before it was fixed):
//  1. a date picked again with the caret below the old one put the caret inside the date;
//  2. Enter above a code block took a SCHEDULED line out of the code;
//  3. a property that synced in while an empty line was ready in the properties box joined what was typed next;
//  4. cut, Undo, then paste on another page gave two notes one id;
//  5. Enter in a line that is all inline code;
//  (3 also: a YAML header with a name of two words was read as notes, and an edit there broke it);
//  6. an automatic backup that is refused said so every hour (the core's side: core/tests/backup.rs).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { open, check, failures, sleep, go, editBlock, read, write, readWhen, DIR } from './lib.mjs';

const ID = '11111111-2222-4333-8444-555555555555';
write('pages/Again1.md', '- TODO a\n  more words\n  SCHEDULED: <2026-12-22 Tue>\n- end\n');
write('pages/Again2.md', '- TODO a\n  SCHEDULED: <2026-12-22 Tue> old words\n  DEADLINE: <2026-12-25 Fri>\n- end\n');
write('pages/Again3.md', '- TODO code\n  ```\n  SCHEDULED: <2026-12-22 Tue>\n  key:: x\n  ```\n- end\n');
write('pages/Again4.md', 'tags:: idea\n\n- a note\n');
write('pages/Again9.md', 'tags:: idea\n\n- a note\n');
write('pages/Again10.md', 'tags:: idea\n\n- a note\n');
write('pages/Again11.md', '- TODO \uE000 icon\n  SCHEDULED: <2026-12-22 Tue>\n');
write('pages/Again12.md', '---\ndate created: 2026-12-01\n---\nSome words.\n');
write('pages/Again13.md', '---\nmood: calm\n---\n\n- a note\n');
write('pages/Again14.md', 'tags:: a\ntags:: b\n\n- a note\n');
write('pages/Again8.md', '- TODO call\n- a\n  same\n  x\n  same\n');
write('pages/Again5.md', `- wood\n  id:: ${ID}\n- stays\n`);
write('pages/Again6.md', '- here\n');
write('pages/Again7.md', '- first\n  ```whole line```\n- end\n');

const { browser, page, errors } = await open();
await page.clock.setFixedTime(new Date('2026-12-22T12:00:00'));
const key = async (...ks) => { for (const k of ks) { await page.keyboard.press(k); await sleep(60); } };
const file = (f, ok) => readWhen(`pages/${f}.md`, ok);
const out = () => key('Escape', 'Escape');
const tomorrow = async () => {
  await page.keyboard.type(' /scheduled');
  await sleep(300);
  await key('Enter');
  await page.waitForSelector('.quick button');
  await page.locator('.quick button', { hasText: 'Tomorrow' }).click();
  await sleep(200);
};

console.log('1. another date, the old one below the caret');
await go(page, '#/page/Again1');
await editBlock(page, 'more words');
await key('Control+Home', 'ArrowDown', 'End');
await tomorrow();
await page.keyboard.type('XX');
let t = await file('Again1', (x) => /XX/.test(x));
check(/SCHEDULED: <2026-12-23 Wed>\n/.test(t) && /more words *XX/.test(t), 'typing goes on where it was, not inside the date', t);
await out();
await go(page, '#/page/Again2');
await editBlock(page, 'old words');
await key('Control+Home', 'ArrowDown', 'End');
await tomorrow();
await page.keyboard.type('XX');
t = await file('Again2', (x) => /XX/.test(x));
check(/SCHEDULED: <2026-12-23 Wed>\n/.test(t) && /DEADLINE: <2026-12-25 Fri>/.test(t) && /old words *XX/.test(t), 'also from the words after the old date', t);
await out();

await go(page, '#/page/Again8');
await editBlock(page, 'call');
await key('End', 'Shift+Enter');
await tomorrow();
await page.keyboard.type('bring papers');
t = await file('Again8', (x) => /bring papers/.test(x));
check(/- TODO call\n {2}SCHEDULED: <2026-12-23 Wed>\n {2} ?bring papers\n/.test(t), 'on a new line of the note: the date and the words each on their own', t);
await out();
await editBlock(page, 'x');
await key('Control+End', 'Control+Enter');
await page.keyboard.type('!');
t = await file('Again8', (x) => /!/.test(x));
check(/- TODO a\n {2}same\n {2}x\n {2}same!\n/.test(t), 'made a to-do with the caret at the end: it stays there', t);
await out();

await go(page, '#/page/Again11');
await page.locator('.outline .date-chip').first().click();
await page.waitForSelector('.quick button');
await page.locator('.quick button', { hasText: 'Tomorrow' }).click();
t = await file('Again11', (x) => /12-23/.test(x));
check(t === '- TODO \uE000 icon\n  SCHEDULED: <2026-12-23 Wed>\n', 'an icon font’s letter in the note stays', JSON.stringify(t));
await out();

console.log('2. Enter above a code block');
await go(page, '#/page/Again3');
await editBlock(page, 'code');
await key('Control+Home', 'End', 'Enter');
await page.keyboard.type('NEW');
t = await file('Again3', (x) => /NEW/.test(x));
check(t === '- TODO code\n- NEW\n  ```\n  SCHEDULED: <2026-12-22 Tue>\n  key:: x\n  ```\n- end\n', 'the code moves whole', t);
await out();

console.log('3. an empty line ready in the properties box');
await go(page, '#/page/Again4');
await page.locator('.page-props').click();
await page.waitForSelector('.preamble-ed');
await key('End');
write('pages/Again4.md', 'tags:: idea\ndue:: 2027-01-05\n\n- a note\n');
await key('Enter');
await page.waitForFunction(() => /due::/.test(document.querySelector('.preamble-ed')?.value ?? ''), null, { timeout: 6000 }).catch(() => {});
await page.keyboard.type('foo:: bar');
t = await file('Again4', (x) => /foo:: bar/.test(x));
check(/^foo:: bar$/m.test(t) && /^due:: 2027-01-05$/m.test(t) && /^tags:: idea$/m.test(t), 'three properties, each on its own line', t);
await page.evaluate(() => document.activeElement.blur());
await sleep(300);

await go(page, '#/page/Again9');
await page.locator('.page-props').click();
await page.waitForSelector('.preamble-ed');
await key('End');
write('pages/Again9.md', 'due:: 1\ntags:: idea\nsource:: x\n\n- a note\n');
await key('Enter', 'Backspace');
await page.waitForFunction(() => /source::/.test(document.querySelector('.preamble-ed')?.value ?? ''), null, { timeout: 6000 }).catch(() => {});
await page.keyboard.type('s');
t = await file('Again9', (x) => /ideas|1s|xs/.test(x));
check(t.startsWith('due:: 1\ntags:: ideas\nsource:: x\n'), 'one above and one below came in: the caret is still in its own', t);
await page.evaluate(() => document.activeElement.blur());
await sleep(300);

await go(page, '#/page/Again10');
await page.locator('.page-props').click();
await page.waitForSelector('.preamble-ed');
await key('End');
write('pages/Again10.md', 'due:: 1\ntags:: idea, more\n\n- a note\n');
await key('Enter', 'Backspace');
await page.waitForFunction(() => /more/.test(document.querySelector('.preamble-ed')?.value ?? ''), null, { timeout: 6000 }).catch(() => {});
await page.keyboard.type(', mine');
t = await file('Again10', (x) => /mine/.test(x));
check(t.startsWith('due:: 1\ntags:: idea, more, mine\n'), 'the line he is in was added to there: he goes on in it', t);
await page.evaluate(() => document.activeElement.blur());
await sleep(300);

await go(page, '#/page/Again12');
check(/date created\s*2026-12-01/.test(await page.locator('.page-props').innerText()), 'a YAML name of two words is a property', await page.locator('.page-props').innerText());
await editBlock(page, 'Some words');
await page.keyboard.type('!');
t = await file('Again12', (x) => /!/.test(x));
check(t === '---\ndate created: 2026-12-01\n---\n- Some words.!\n', 'and an edit below leaves the header as it is', t);
await out();

await go(page, '#/page/Again13');
await page.locator('.page-props').click();
await page.waitForSelector('.preamble-ed');
await key('Control+End');
write('pages/Again13.md', '---\nup: 1\nmood: calm\n---\n\n- a note\n');
await key('Enter');
await page.waitForFunction(() => /up:/.test(document.querySelector('.preamble-ed')?.value ?? ''), null, { timeout: 6000 }).catch(() => {});
await page.keyboard.type('due:: 5');
t = await file('Again13', (x) => /due/.test(x));
check(t.startsWith('---\nup: 1\nmood: calm\n---\ndue:: 5\n'), 'below a YAML header: still below it', t);
await page.evaluate(() => document.activeElement.blur());
await sleep(300);

await go(page, '#/page/Again14');
await page.locator('.page-props').click();
await page.waitForSelector('.preamble-ed');
await key('Control+End');
write('pages/Again14.md', 'tags:: a\ntags:: b, c\n\n- a note\n');
await key('q', 'Backspace'); // (a save, which brings it in)
await page.waitForFunction(() => /b, c/.test(document.querySelector('.preamble-ed')?.value ?? ''), null, { timeout: 6000 }).catch(() => {});
await page.keyboard.type('Z');
t = await file('Again14', (x) => /Z/.test(x));
check(t.startsWith('tags:: a\ntags:: b, cZ\n'), 'the same property twice, the second changed elsewhere: typing stays in the second', t);
await page.evaluate(() => document.activeElement.blur());
await sleep(300);

console.log('4. cut, Undo, paste elsewhere');
await go(page, '#/page/Again5');
await editBlock(page, 'wood');
await key('Escape', 'Control+x');
await sleep(300);
await key('Control+z');
await file('Again5', (x) => x.includes(ID));
await sleep(900);
await go(page, '#/page/Again6');
await editBlock(page, 'here');
await key('Control+v');
await file('Again6', (x) => /wood/.test(x));
await out();
check(read('pages/Again5.md').includes(ID) && !read('pages/Again6.md').includes(ID), 'only the note it belongs to has the id', read('pages/Again6.md'));
await go(page, '#/page/Again5');
await editBlock(page, 'wood');
await key('Escape', 'Control+x');
await file('Again5', (x) => !x.includes(ID));
await editBlock(page, 'stays');
await key('Control+v');
await file('Again5', (x) => x.includes(ID));
await key('Escape', 'Control+z');
await file('Again5', (x) => !x.includes(ID));
await out();
await editBlock(page, 'stays');
await key('Control+v');
t = await file('Again5', (x) => x.includes(ID));
check(t.split(ID).length === 2, 'cut, pasted, undone and pasted again: it still has its id', t);
await out();

console.log('5. Enter in a line that is all inline code');
await go(page, '#/page/Again7');
await editBlock(page, 'first');
await key('Control+End', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'Enter');
t = await file('Again7', (x) => x.split('\n- ').length === 3);
check(t.split('\n- ').length === 3, 'makes a new note, as before', t);
await out();

console.log('6. a refused backup is said once a day');
const OTHER = DIR + '/a-project';
fs.rmSync(OTHER, { recursive: true, force: true });
fs.mkdirSync(OTHER + '/pages', { recursive: true });
execFileSync('git', ['init', '-q'], { cwd: OTHER });
for (const f of ['pages/index.md', 'pages/about.md', 'theme.css', 'config.toml']) fs.writeFileSync(OTHER + '/' + f, 'x\n');
await page.evaluate((dest) => localStorage.setItem('backup', JSON.stringify({ on: true, kind: 'git', dest, every: 'day' })), OTHER);
await page.clock.install({ time: new Date('2026-12-22T13:00:00') });
await page.goto('about:blank'); await page.goto(process.env.BASE + '/#/journals'); await page.waitForSelector('.sheet .outline');
const prefs = () => page.evaluate(() => JSON.parse(localStorage.getItem('backup')));
/** The app's next look at the backups (ms on), once it has tried: what it says on the screen. */
const look = async (ms = 3600e3) => {
  await page.evaluate(() => document.querySelectorAll('#toast').forEach((x) => { x.textContent = ''; }));
  const was = (await prefs()).saidAt || 0;
  await page.clock.fastForward(ms);
  await page.waitForFunction((w) => JSON.parse(localStorage.getItem('backup')).saidAt > w, was, { timeout: 20000, polling: 100 });
  await sleep(200);
  return page.evaluate(() => [...document.querySelectorAll('#toast')].map((x) => x.textContent).join(' | '));
};
let said = await look(61e3);
check(/Backup failed: .*holds other files/.test(said) && fs.existsSync(OTHER + '/theme.css'), 'another project with a pages folder: refused, and he is told', said);
said = await look();
check(said === '' && /holds other files/.test((await prefs()).said), 'an hour later: not said again (Settings has it)', said);
fs.rmSync(OTHER + '/.git', { recursive: true, force: true });
said = await look();
check(/isn't a git repository/.test(said), 'another reason is said at once', said);
said = await look(25 * 3600e3);
check(/isn't a git repository/.test(said), 'and again the next day', said);

// (an upload that fails with a time in git's words, another each hour)
await page.evaluate(async () => {
  let n = 2000;
  const real = window.fetch;
  window.fetch = async (u, o) => (String(u).includes('backup_now')
    ? new Response(JSON.stringify({ status: "nochange", message: "x", changed: 0, deleted: 0, made: null, not_uploaded: true, warning: `the upload didn't work (after ${n++} milliseconds: no answer).` }), { headers: { 'content-type': 'application/json' } }) : real(u, o));
});
said = [await look(), await look(), await look()];
check(/no answer/.test(said[0]) && said[1] === '' && said[2] === '', 'the same failed upload with another time in its words: said once', JSON.stringify(said));

if (errors.length) { console.log('script errors:', errors); process.exitCode = 1; }
await browser.close();
if (failures()) { console.log(failures() + ' FAILED'); process.exitCode = 1; } else console.log('all passed');
