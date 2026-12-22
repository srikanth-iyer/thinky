// The independent review of Dec 22, 2026, findings 3 to 12 (each made to happen on Build 67 first):
//  3. words typed after a to-do's date were hidden, and ticking or a new date deleted them;
//  4. typing in a page's properties box wiped a property another device had just added;
//  5. Delete pressed twice took notes hidden in a folded note;
//  6. notes cut or copied didn't paste back as the same notes;
//  7. Enter in a code block split the note in two;
//  8. ↑ and ↓ left a long, wrapped note at once instead of going row by row;
//  9-12. backups: another project's folder, a failed upload, another notes folder, no folder chosen
//  (the core's side of 9 and 10: core/tests/backup.rs).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { open, check, failures, sleep, go, editBlock, read, write, readWhen, DIR, VAULT } from './lib.mjs';

const ID = '11111111-2222-4333-8444-555555555555';
write('pages/Dates.md', '- TODO call the bank\n- after\n- TODO water\n  SCHEDULED: <2026-12-22 Tue .+1w>and ask Ana\n- TODO dated\n  SCHEDULED: <2026-12-22 Tue>\n- plain\n- Run\n  ```\n  go()\n  ```\n- then look\n');
write('pages/Props.md', 'tags:: idea\n\n- a note\n');
write('pages/Folded.md', '- top\n- Folded\n  collapsed:: true\n\t- secret 1\n\t- secret 2\n- B\n- parent\n\t- kid 1\n\t- kid 2\n');
write('pages/Paste.md', `- milk\n  id:: ${ID}\n- Config:\n  \`\`\`yaml\n  steps:\n  - run: a\n\n  - run: b\n  \`\`\`\n- Para one\n\n  Para two\n- end\n`);
write('pages/Code.md', '- Setup\n\t- a sub-note\n- next\n');
write('pages/Rows.md', `- above\n- ${'many words in one long line '.repeat(24).trim()}\n- below\n`);

const { browser, page, errors } = await open();
await page.clock.setFixedTime(new Date('2026-12-22T12:00:00'));
const key = async (...ks) => { for (const k of ks) { await page.keyboard.press(k); await sleep(60); } };
const box = () => page.evaluate(() => { const t = document.activeElement; return t?.matches('textarea.ed') ? { v: t.value, c: t.selectionStart } : null; });
const row = (t) => page.locator('.outline .blk', { hasText: t }).first();
const file = (f, ok) => readWhen(`pages/${f}.md`, ok);

console.log('3. words after a date');
await go(page, '#/page/Dates');
await editBlock(page, 'call the bank');
await page.keyboard.type(' /scheduled');
await sleep(300);
await key('Enter');
await page.waitForSelector('.quick button');
await page.locator('.quick button', { hasText: 'Tomorrow' }).click();
await sleep(200);
await page.keyboard.type('at ten');
let t = await file('Dates', (x) => /at ten/.test(x));
check(/- TODO call the bank at ten *\n {2}SCHEDULED: <2026-12-23 Wed>\n/.test(t), 'typing on after picking a date goes before the date', t.slice(0, 120));
await key('Enter');
await page.keyboard.type('new one');
t = await file('Dates', (x) => /new one/.test(x));
check(/at ten *\n {2}SCHEDULED: <2026-12-23 Wed>\n- new one\n/.test(t), 'Enter there keeps the date with its to-do', t.slice(0, 120));
await key('Escape', 'Escape');
check(await row('water').locator('.bc').innerText().then((x) => /and ask Ana/.test(x)), 'words already after a date show on the page', await row('water').innerText());
await row('water').locator('.todo').first().click();
t = await file('Dates', (x) => /12-29/.test(x));
check(/SCHEDULED: <2026-12-29 Tue \.\+1w>and ask Ana/.test(t), 'ticking the repeating to-do moves its date and keeps them', t);
await editBlock(page, 'plain', 'start');
await key('Home', 'Backspace');
t = await file('Dates', (x) => /datedplain/.test(x));
check(/- TODO datedplain\n {2}SCHEDULED: <2026-12-22 Tue>\n/.test(t), 'Backspace at the start of the note below joins it before the date', t);
await key('Escape', 'Escape');
await editBlock(page, 'then look', 'start');
await key('Home', 'Backspace');
t = await file('Dates', (x) => /```\n {2}then look/.test(x));
check(/ {2}go\(\)\n {2}```\n {2}then look\n/.test(t), 'joined to a note ending in code: on a line of its own', t);
await key('Escape', 'Escape');

console.log('4. a page’s properties box while a sync brings a property');
await go(page, '#/page/Props');
await page.locator('.page-props').click();
await page.waitForSelector('.preamble-ed');
await page.keyboard.press('End');
write('pages/Props.md', 'tags:: idea\ndue:: 2027-01-05\n\n- a note\n');
await page.evaluate(() => window.dispatchEvent(new Event('focus')));
await sleep(900);
await page.keyboard.type(', big');
await sleep(1800);
check(read('pages/Props.md').includes('due:: 2027-01-05'), 'the other device’s property is still in the file', read('pages/Props.md'));
check(await page.locator('.clash').count() === 1 || read('pages/Props.md').includes(', big'), 'both are kept, or he is asked');
for (const b of await page.locator('.clash button', { hasText: /^Keep|^Save|^Done/ }).all()) if (await b.isVisible() && await b.isEnabled()) { await b.click(); break; }
await sleep(600);
write('pages/Props.md', 'tags:: idea\n\n- a note\n');
await page.goto('about:blank'); await page.goto(process.env.BASE + '/#/page/Props'); await page.waitForSelector('.page-props:not(:empty)');
await page.locator('.page-props').click();
await page.waitForSelector('.preamble-ed');
write('pages/Props.md', 'tags:: idea\ndue:: 2027-01-05\n\n- a note\n');
await page.evaluate(() => window.dispatchEvent(new Event('focus')));
await sleep(700);
await page.evaluate(() => document.activeElement.blur());
await page.waitForFunction(() => /due/.test(document.querySelector('.page-props')?.textContent ?? ''), null, { timeout: 4000 }).catch(() => {});
await editBlock(page, 'a note');
await page.keyboard.type(' more');
t = await file('Props', (x) => /more/.test(x));
check(t === 'tags:: idea\ndue:: 2027-01-05\n\n- a note more\n' && await page.locator('.clash').count() === 0, 'closed with nothing typed: the page takes the change in, no question later', t);

console.log('5. Delete below a folded note');
await go(page, '#/page/Folded');
await editBlock(page, 'B');
await key('Escape', 'Delete');
await sleep(150);
check(await page.locator('.blk.sel:visible').first().innerText().then((x) => /Folded/.test(x)), 'the note shown above is selected, not one hidden in it');
await key('Control+z');
await sleep(200);
await editBlock(page, 'kid 2');
await key('Escape');
await row('parent').locator('.fold').first().click();
await sleep(600);
check(await page.locator('.blk.sel:visible').first().innerText().then((x) => /parent/.test(x)), 'folding a note over the selected one selects the folded note', await page.locator('.blk.sel:visible').allInnerTexts().then(String));
t = await file('Folded', (x) => /collapsed:: true\n\t- kid 1/.test(x));
check(['secret 1', 'secret 2', 'kid 1', 'kid 2', '- B'].every((x) => t.includes(x)), 'nothing hidden was deleted', t);

console.log('6. cut and copy, then paste');
await go(page, '#/page/Paste');
await editBlock(page, 'milk');
await key('Escape', 'Control+c');
await sleep(150);
await editBlock(page, 'end');
await key('Enter', 'Control+v');
await sleep(200);
await page.keyboard.type('!');
t = await file('Paste', (x) => /milk!/.test(x));
check(/- end\n- milk!\n$/.test(t) && t.split('id::').length === 2, 'one note copied comes back as a note, without a dash or the same id', t.slice(-60));
await key('Escape', 'Escape');
const before = read('pages/Paste.md');
await editBlock(page, 'Config');
await key('Escape', 'Shift+ArrowDown', 'Control+x');
await sleep(300);
t = await file('Paste', (x) => !/Config/.test(x));
check(!/Config|Para one/.test(t), 'cut: both notes are gone', t);
await editBlock(page, 'milk');
await key('Control+v');
await sleep(300);
await key('Escape', 'Escape');
t = await file('Paste', (x) => /Para two/.test(x));
check(t === before, 'pasted back: code, blank lines and all as they were', t);
await editBlock(page, 'milk');
await key('Escape', 'Control+x');
await sleep(300);
await editBlock(page, 'end');
await key('Control+v');
await sleep(200);
t = await file('Paste', (x) => x.includes(ID) && x.indexOf(ID) > x.indexOf('- end'));
check(t.split(ID).length === 2 && t.indexOf(ID) > t.indexOf('- end'), 'a note that was cut keeps its id where it is pasted', t);
await key('Escape', 'Escape');

console.log('7. Enter in a code block');
await go(page, '#/page/Code');
await editBlock(page, 'Setup');
await key('Shift+Enter');
await page.keyboard.type('```');
await key('Enter');
await page.keyboard.type('npm start');
await key('Enter');
await page.keyboard.type('- a dash');
t = await file('Code', (x) => /a dash/.test(x));
check(t === '- Setup\n  ```\n  npm start\n  - a dash\n  ```\n\t- a sub-note\n- next\n', 'a new line in the code, and the sub-note stays a note', t);
await key('ArrowDown', 'End', 'Enter');
check((await box())?.v === '', 'after the closing ```: a new note, as before', JSON.stringify(await box()));
await key('Escape', 'Escape');

console.log('8. ↑ and ↓ in a wrapped line');
await go(page, '#/page/Rows');
await editBlock(page, 'above');
await key('ArrowDown');
let b = await box(), n = 0;
check(b?.v.startsWith('many') && b.c === 0, '↓ from the note above: the start of the long one');
const places = [];
while (b?.v.startsWith('many') && n < 20) { places.push(b.c); await key('ArrowDown'); b = await box(); n++; }
check(n >= 3 && b?.v === 'below' && places.every((c, k) => !k || c > places[k - 1]), '↓ goes through its rows, then to the note below', JSON.stringify([places, b]));
await key('ArrowUp');
b = await box();
check(b?.v.startsWith('many') && b.c === b.v.length, '↑: back at its end');
let up = 0;
while (b?.v.startsWith('many') && up < 20) { await key('ArrowUp'); b = await box(); up++; }
check(up === n && b?.v === 'above', '↑ goes through as many rows, then to the note above', JSON.stringify([up, n, b]));
await key('ArrowDown', 'ArrowDown', 'Shift+ArrowDown');
check(await page.evaluate(() => { const a = document.activeElement; return a.matches('textarea.ed') && a.selectionEnd > a.selectionStart; }), 'Shift+↓ inside it selects words, not notes');
await key('Escape', 'Escape');

console.log('9 to 12. backups');
const OTHER = DIR + '/project', REPO = DIR + '/bk-repo';
for (const d of [OTHER, REPO, DIR + '/no-such-place']) fs.rmSync(d, { recursive: true, force: true });
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
for (const d of [OTHER, REPO]) { fs.mkdirSync(d); git(d, 'init', '-q', '-b', 'main'); git(d, 'config', 'user.email', 'test@example.com'); git(d, 'config', 'user.name', 'test'); }
fs.writeFileSync(OTHER + '/main.py', 'print()\n');
fs.writeFileSync(OTHER + '/.env', 'SECRET\n');
await page.evaluate(() => localStorage.removeItem('backup'));
await go(page, '#/settings/safety');
await page.waitForSelector('.backup-card');
const last = () => page.locator('.bk-last').textContent();
await page.locator('.bk-on-in').check();
check(await last() === 'Choose a folder: nothing is backed up yet.', 'turned on with no folder: it says nothing is backed up', await last());
await page.locator('input[name="bk-kind"][value="git"]').check();
const backUp = async (dest) => {
  await page.locator('.bk-dest').fill(dest);
  await page.locator('.bk-dest').dispatchEvent('change');
  await page.locator('.bk-now').click();
  await page.waitForFunction(() => document.querySelector('.bk-now')?.textContent === 'Back up now');
};
await backUp(OTHER);
check(/holds other files/.test(await last()) && fs.existsSync(OTHER + '/main.py') && fs.existsSync(OTHER + '/.env') && !fs.existsSync(OTHER + '/pages'), 'a folder with another project: refused, its files untouched', await last());
git(REPO, 'remote', 'add', 'origin', DIR + '/no-such-place');
const prefs = () => page.evaluate(() => JSON.parse(localStorage.getItem('backup')));
await page.locator('.bk-dest').fill(REPO);
await page.locator('.bk-dest').dispatchEvent('change');
// the app opened again with a clock the test moves on: its own look a minute after the start, then hourly
await page.clock.install({ time: new Date('2026-12-22T13:00:00') });
const restart = async () => { await page.goto('about:blank'); await page.goto(process.env.BASE + '/#/journals'); await page.waitForSelector('.sheet .outline'); };
/** The next look (ms on), and the message it showed ('' for none). */
const look = async (ms = 3600e3) => {
  await page.evaluate(() => document.querySelectorAll('#toast').forEach((x) => { x.textContent = ''; }));
  await page.clock.fastForward(ms);
  await sleep(1500);
  return page.evaluate(() => [...document.querySelectorAll('#toast')].map((x) => x.textContent).join(' | '));
};
await restart();
let said = await look(61e3);
check(/upload didn't work/.test(said) && !(await prefs()).last, 'an automatic backup that can’t upload says so, and doesn’t count as done', said);
said = await look();
check(said === '' && /upload didn't work/.test((await prefs()).said), 'the next look an hour later tries again without saying it again', said);
fs.mkdirSync(DIR + '/no-such-place', { recursive: true }); git(DIR + '/no-such-place', 'init', '-q', '--bare', '-b', 'main');
said = await look();
check(said === '' && (await prefs()).last > 0 && git(DIR + '/no-such-place', 'log', '--format=%s', 'main').startsWith('Backup '), 'once it can, it uploads and counts as done', said);
// another notes folder open: its notes never go where the first one's are kept
const heads = git(REPO, 'rev-list', '--count', 'HEAD');
write('pages/Changed since.md', '- something new\n');
await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('backup')); localStorage.setItem('backup', JSON.stringify({ ...b, root: 'C:\\Real notes', last: 0 })); });
said = await look();
check(/another notes folder/.test(said) && git(REPO, 'rev-list', '--count', 'HEAD') === heads, 'with another notes folder open nothing is backed up, and it says so', said);
check(await look() === '', '(once)');
await go(page, '#/settings/safety');
await page.waitForSelector('.backup-card');
check(await page.locator('.bk-other').isVisible() && await page.locator('.bk-now').isDisabled(), 'Settings says whose backups they are');
await page.locator('.bk-here').click();
const p = await prefs();
check(p.root.replace(/\\/g, '/') === VAULT && p.dest === '' && /Choose a folder/.test(await last()), '“Back up this folder instead” asks for a place of its own', JSON.stringify(p));

if (errors.length) { console.log('script errors:', errors); process.exitCode = 1; }
await browser.close();
if (failures()) { console.log(failures() + ' FAILED'); process.exitCode = 1; } else console.log('all passed');
