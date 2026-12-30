// "File quick captures" (ui/captures.js): today's ⋯ menu, the plan, filing the ticked
// ones, and an Undo that puts every file back. The rules themselves: core/tests/captures.rs.
import fs from 'node:fs';
import { open, check, failures, sleep, read, write, exists, SHOTS, VAULT } from './lib.mjs';

const Q = '[[quick capture]]: #inbox';
const M = 'January February March April May June July August September October November December'.split(' ');
const title = (back) => { // the sample folder's day names: "December 27th, 2026"
  const d = new Date(Date.now() - back * 864e5), n = d.getDate();
  return `${M[d.getMonth()]} ${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}, ${d.getFullYear()}`;
};
const D3 = `Diary/${title(3)}.md`, D5 = `Diary/${title(5)}.md`, GARDEN = 'pages/Garden plan.md', REPOS = 'pages/Useful repos.md';
write(D3, `- a note of my own\n- **18:04** ${Q} [[Garden plan]] cold frames [growveg.example](https://growveg.example/cold-frames)\n- **18:10** ${Q} the soup from the market, [[Soup recipes]]\n- **18:20** ${Q} ask about the blue one\n`);
write(D5, `- **09:15** ${Q} [[Garden plan]] seed swap https://swap.example/feb\n- **09:20** ${Q} [a tiny outliner · github.com](https://github.com/example/outliner)\n`);
write(GARDEN, '- beds\n\t- tomatoes by the wall\n');
write('pages/filing rules.md', '- Sites\n\t- `github.com` → [[Useful repos]]\n');
const files = () => Object.fromEntries(['pages', 'Diary'].flatMap((d) => fs.readdirSync(`${VAULT}/${d}`).filter((n) => n[0] !== '.').map((f) => [`${d}/${f}`, read(`${d}/${f}`)])));

for (const [size, opts] of [['laptop', {}], ['phone', { viewport: { width: 390, height: 780 }, touch: true }]]) {
  console.log(size);
  const { browser, page, errors } = await open(opts);
  page.setDefaultTimeout(6000);
  const was = files();
  await page.waitForFunction(() => window.leanApp?.captures === 4);
  check(!(await page.locator('.day-head', { hasText: 'to file' }).count()), 'nothing on the page itself');
  const row = page.locator('.menu button', { hasText: 'File quick captures' });
  const more = async (day) => { await page.locator(day).first().click(); await sleep(500); };
  await more('.sheet.day:not(.today) .day-more');
  check(!(await row.count()), 'another day’s menu doesn’t have it');
  await page.keyboard.press('Escape');
  await sleep(400);
  await more('.sheet.today .day-more');
  check((await row.locator('.mhint').textContent()) === '4', 'today’s ⋯ menu has it, with how many wait');
  await page.screenshot({ path: `${SHOTS}/cap-${size}-menu.png` });
  await row.click();
  await page.waitForSelector('.modal .cap-row');
  await sleep(600);
  await page.screenshot({ path: `${SHOTS}/cap-${size}-plan.png` });
  const heads = await page.$$eval('.modal .sec-h', (hs) => hs.map((h) => h.textContent.trim()));
  check(heads.join('|') === 'To Garden plan 2|To Useful repos new page 1|Stay in their day, without the capture’s marks 1|Stay exactly as they are 1', 'the plan: two pages, one tidied, one that stays', heads.join('|'));
  check(JSON.stringify(files()) === JSON.stringify(was), 'the plan changed no file');
  // one unticked: it waits
  await page.locator('.cap-row', { hasText: 'seed swap' }).locator('.where').click({ position: { x: 150, y: 6 } }); // (anywhere on the row)
  check((await page.textContent('.modal [data-v="file"]')) === 'File 3', 'unticking one lowers the count');
  await page.click('.modal [data-v="file"]');
  await page.waitForSelector('.cap-done:not([hidden])');
  await sleep(700);
  await page.screenshot({ path: `${SHOTS}/cap-${size}-done.png` });
  check((await page.textContent('.cap-note')) === '2 captures filed. 1 tidied in its day.', 'it says what it did', await page.textContent('.cap-note'));
  check(read(GARDEN) === `- beds\n\t- tomatoes by the wall\n- [[${title(3)}]]\n\t- **18:04** [[Garden plan]] cold frames [growveg.example](https://growveg.example/cold-frames)\n`, 'the page has it under its day', read(GARDEN));
  check(read(REPOS) === `- [[${title(5)}]]\n\t- **09:20** [a tiny outliner · github.com](https://github.com/example/outliner)\n`, 'the new page too', read(REPOS));
  check(read(D3) === `- a note of my own\n- **18:10** the soup from the market, [[Soup recipes]]\n- **18:20** ${Q} ask about the blue one\n`, 'its journal lost only the filed one and the marks', read(D3));
  check(read(D5) === `- **09:15** ${Q} [[Garden plan]] seed swap https://swap.example/feb\n`, 'the unticked one waits', read(D5));
  check((await page.evaluate(() => window.leanApp.captures)) === 1, 'and one waits');
  await page.click('.modal [data-v="undo"]');
  await page.waitForSelector('.cap-list:not([hidden])');
  await sleep(700);
  check(JSON.stringify(files()) === JSON.stringify(was), 'Undo: every file is as it was, the new page gone', Object.entries(files()).filter(([k, v]) => was[k] !== v).map(([k]) => k).join());
  check((await page.textContent('.cap-note')) === '3 captures back where they were.', 'and it says so');
  // filed again, closed, and undone later from the command list
  await page.click('.modal [data-v="file"]');
  await page.waitForSelector('.cap-done:not([hidden])');
  await page.click('.modal [data-v="close"]');
  await sleep(500);
  check(!(await page.$('.modal')) , 'Done closes it');
  await more('.sheet.today .day-more');
  check(!(await row.count()), 'and with none waiting it has left the menu');
  await page.keyboard.press('Escape');
  await sleep(400);
  if (size === 'laptop') await page.keyboard.press('Control+Shift+P');
  else { await page.click('#topbar [data-a="menu"]'); await sleep(700); await page.locator('#side [data-a="commands"]').click(); }
  await sleep(500);
  await page.keyboard.type('file quick');
  await sleep(300);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.modal .cap-row');
  await sleep(500);
  check((await page.textContent('.modal [data-v="undo"]')) === 'Undo the last 4', 'it can still be undone later');
  await page.click('.modal [data-v="undo"]');
  await sleep(900);
  check(JSON.stringify(files()) === JSON.stringify(was), 'and every file is back again');
  await page.keyboard.press('Escape');
  await sleep(400);
  check(!(await page.$('.modal')), 'Esc closes it');
  check(!errors.length, 'no script errors', errors.join(' | '));
  await browser.close();
}
process.exit(failures() ? 1 : 0);
