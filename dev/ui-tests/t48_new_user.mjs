// The look at a new user's first day, Dec 22, 2026: words that were wrong or only made sense to the maker,
// the tour and the guide in Settings → Help, and a plain answer to a folder thinky can't read (Obsidian's).
import fs from 'node:fs';
import { chromium, open, check, failures, sleep, go, editBlock, exists, write, readWhen, BASE, DIR } from './lib.mjs';

const T = DIR + '/newuser';
fs.rmSync(T, { recursive: true, force: true });
fs.mkdirSync(T + '/My vault/.obsidian', { recursive: true });
fs.writeFileSync(T + '/My vault/First note.md', '# First\nsome words\n');
write('pages/Links and tags.md', '- my own page of that name\n');
write('pages/Redo.md', '- one\n- two\n');

const { browser, page, errors } = await open();

console.log('Settings → Help: the tour and the guide');
await go(page, '#/settings/help');
await page.waitForSelector('.learn');
check(await page.locator('.set-tabs ~ *').count() > 0 && await page.locator('.card').first().evaluate((c) => c.classList.contains('learn')), 'help comes first in the Help tab');
check(!/Claude/.test(await page.locator('.card', { hasText: 'Problems log' }).textContent()), 'the problems log no longer says to send it to Claude');
const opened = await page.evaluate(() => { const w = window.open; return new Promise((ok) => { window.open = (u) => { window.open = w; ok(String(u)); return null; }; /** @type {HTMLElement} */ (document.querySelector('.learn [data-a="guide"]')).click(); setTimeout(() => ok(''), 1500); }); });
check(opened === 'https://srikanthiyer.com/thinky/', 'Guide opens the website', opened);
await page.locator('.learn [data-a="tour"]').click();
await page.waitForFunction(() => /Welcome!/.test(document.querySelector('.sheet .outline')?.textContent ?? ''), null, { timeout: 5000 }).catch(() => {});
check(await page.evaluate(() => decodeURIComponent(location.hash)) === '#/page/Start here' && exists('pages/Finding things.md'), 'Open the tour: its pages are there, the first one opens');
check(fs.readFileSync(DIR + '/vault/pages/Links and tags.md', 'utf8') === '- my own page of that name\n', 'his own page with the name of one of them is left alone');
const tour = await page.locator('.sheet .outline').textContent();
check(/first two buttons on the bar, ↶ and ↷/.test(tour) && !/first two buttons on the bar do the same/.test(tour), 'the tour says where Undo and Redo are on a phone');
for (const words of ['tutorial', 'guide']) {
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+Shift+P');
  await page.waitForSelector('#search input');
  await page.keyboard.type(words);
  await sleep(300);
  const t = await page.locator('#search').innerText();
  check(/Open the tour/.test(t) && /Guide: the website/.test(t), `the command list finds both by “${words}”`, t.slice(0, 200));
  await page.keyboard.press('Escape');
}

console.log('Ctrl+Y after a deleted note is undone');
await go(page, '#/page/Redo');
await editBlock(page, 'two');
await page.keyboard.press('Escape');
await page.keyboard.press('Delete');
await readWhen('pages/Redo.md', (x) => x === '- one\n');
await page.keyboard.press('Control+z');
check(await readWhen('pages/Redo.md', (x) => /two/.test(x)) === '- one\n- two\n', 'Ctrl+Z brings it back');
await page.keyboard.press('Control+y');
check(await readWhen('pages/Redo.md', (x) => x === '- one\n') === '- one\n', 'Ctrl+Y takes it out again');
if (errors.length) { console.log('script errors:', errors); process.exitCode = 1; }
await browser.close();

console.log('the first start: an Obsidian folder, and the × on a phone');
for (const phone of [false, true]) {
  const b = await chromium.launch();
  const ctx = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 860 } });
  const p = await ctx.newPage();
  await p.goto(BASE + '/');
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('skin', '"calm"'); });
  await p.goto(BASE + '/#/welcome'); await p.reload();
  await p.locator('[data-w="open"]').click();
  await p.waitForSelector('.picker .path');
  const x = await p.locator('.wl-close').boundingBox();
  check(x.x + x.width > (phone ? 390 : 1280 / 2) - 40, `the × is in the right corner${phone ? ' on a phone' : ''}`, JSON.stringify(x));
  // to the test's folder: up until it is below, then down
  for (let k = 0; k < 16 && !(await p.locator('.picker .path').textContent()).endsWith('My vault'); k++) {
    const at = await p.locator('.picker .path').textContent();
    if ((T + '/').startsWith(at === '/' ? '/' : at + '/')) {
      const next = (T + '/My vault').slice(at === '/' ? 1 : at.length + 1).split('/')[0];
      await p.locator(`.picker li [data-p$="/${next}"]`).click();
    } else await p.locator('.picker .crumbs [data-p]', { hasText: '↑ Up' }).click();
    await sleep(200);
  }
  const msg = await p.locator('.pk-msg').textContent();
  check(/an Obsidian folder, but thinky can’t read Obsidian’s layout: it reads/.test(msg) && !/yet/.test(msg), 'an Obsidian folder: it says plainly that it can’t be read', msg);
  await p.locator('[data-use]').click();
  await p.waitForSelector('.modal');
  const m = await p.locator('.modal').textContent();
  check(/won’t show in thinky/.test(m) && !/no notes/.test(m), 'and “Use this folder” doesn’t call it empty of notes', m);
  await p.locator('.modal button', { hasText: 'Cancel' }).click();
  check(fs.readdirSync(T + '/My vault').sort().join() === '.obsidian,First note.md', 'Cancel leaves it as it was');
  await b.close();
}
if (failures()) { console.log(failures() + ' FAILED'); process.exitCode = 1; } else console.log('all passed');
