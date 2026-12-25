// His own looks (0.7.1): a colours file in the notes folder shows as one more look, in Settings → Look and
// in the sidebar's list; only plain colours are taken; a mistake is named on its card; "Start from this
// look" makes a file; a file changed, or gone, is noticed; the first paint already wears it.
import { open, check, failures, sleep, SHOTS, VAULT, BASE } from './lib.mjs';
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(VAULT, 'logseq/looks'); // (the sample notes folder is an older one: thinky's folder there is "logseq")
fs.mkdirSync(dir, { recursive: true });
const plum = `name: Plum <b>pie</b>
kind: day

background: #FFF6F9
menu: #F7E1EA
words: #3A1730
faint words: #7F5870
lines: #E9CBD8
buttons: #A3195B
links: #6A1B9A
tags: #EBD9F5
tag words: #4F1C75
highlight: #FFE08A
`;
fs.writeFileSync(path.join(dir, 'plum "é.txt'), plum);
const ID = 'own-' + encodeURIComponent('plum "é.txt');

const { browser, page, errors } = await open({ look: 'thinky' });
const css = (t) => page.evaluate((k) => getComputedStyle(document.documentElement).getPropertyValue('--' + k).trim(), t);
const skin = () => page.evaluate(() => document.documentElement.dataset.skin);
const back = async () => { await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await sleep(700); }; // (coming back to the app)
const card = page.locator('.skin-card:last-child:visible').last();
const settings = async () => { await page.evaluate(() => { location.hash = '#/settings/look'; }); await page.waitForSelector('.own-line'); await sleep(300); };

// ---------- in Settings ----------
await settings();
check(await page.locator('.skin-card').count() === 11 && (await card.locator('b').textContent()) === 'Plum <b>pie</b>', 'the file is one more card after the day looks, its name as plain words', await card.innerText());
check((await card.locator('.label span').textContent()) === 'Yours: logseq/looks/plum "é.txt', 'its card says where the file is');
const line = await page.locator('.own-line').boundingBox();
check(await page.locator('.own-line').count() === 1 && line.height <= 50, 'Settings gets one short line under the looks', JSON.stringify(line));
await card.click();
check(await skin() === ID && await css('link') === '#6A1B9A' && await css('bg') === '#FFF6F9' && (await card.getAttribute('aria-pressed')) === 'true', 'a click wears it');
check((await page.locator('#side .look-cur').textContent()) === 'Plum <b>pie</b>', 'the menu names it');
check(await page.evaluate(() => getComputedStyle(document.querySelector('.skin-card[data-skin="calm"]')).getPropertyValue('--link').trim()) !== '#6A1B9A', 'the other cards keep their own colours');
await page.screenshot({ path: SHOTS + '/t45-settings.png' });

// ---------- the first paint, and the list in the menu ----------
await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.first = [document.documentElement.dataset.skin, getComputedStyle(document.documentElement).getPropertyValue('--link').trim()]; }));
await page.goto(BASE + '/?t=1#/journals');
await page.waitForSelector('.sheet .outline');
check(JSON.stringify(await page.evaluate(() => window.first)) === JSON.stringify([ID, '#6A1B9A']), 'it is there from the first paint', JSON.stringify(await page.evaluate(() => window.first)));
await page.screenshot({ path: SHOTS + '/t45-journals.png' });
await page.locator('#side [data-a="looks"]').click();
check(await page.locator('.pop.looks [data-look]').count() === 11 && (await page.locator('.pop.looks [aria-pressed="true"]').first().getAttribute('data-look')) === ID, 'the menu’s Look list has it, marked');
await page.keyboard.press('Escape');

// ---------- the file changes: only plain colours are taken, a mistake is named ----------
await settings();
fs.writeFileSync(path.join(dir, 'plum "é.txt'), plum.replace('#6A1B9A', 'url(https://example.com/x)').replace('#FFF6F9', '#fdf'));
await back();
check(await css('link') === '#2E3A87' && await css('bg') === '#fdf', 'coming back wears the change; what isn’t a plain colour stays thinky’s');
check((await card.locator('.label span').textContent()).startsWith('Line 10: “url(https://example.com/x)” isn’t a colour like #2E3A87'), 'its card names the line', await card.locator('.label span').textContent());
check(!(await page.evaluate(() => document.getElementById('own-looks').textContent + JSON.parse(localStorage.getItem('ownLooks')).map((l) => l.css))).includes('example.com'), 'nothing else in the file reaches the styles');
for (const bad of ['background: #fff; } body { display: none', 'words: red', '__proto__: #ffffff', 'constructor: #ffffff', 'just words']) {
  fs.writeFileSync(path.join(dir, 'plum "é.txt'), 'name: X\n' + bad + '\n');
  await back();
  check((await card.locator('.label span').textContent()).startsWith('Line 2: ') && await page.locator('.own-line').isVisible() && await css('bg') === '#FFFFFF', `not taken: ${bad}`, await card.locator('.label span').textContent());
}

// ---------- it says "night" now, then the file goes ----------
fs.writeFileSync(path.join(dir, 'plum "é.txt'), plum.replace('kind: day', 'kind: night').replace('#FFF6F9', '#2A1420'));
await back();
check(await skin() === 'thinky' && await page.locator('.skin-cards[data-for="night"] .skin-card').count() === 6, 'a look that became a night one: thinky by day, its card among the night looks', await skin());
await page.locator('.look-mode [data-mode="dark"]').click();
await page.locator('.skin-cards[data-for="night"] .skin-card').last().click();
check(await skin() === ID && await css('bg') === '#2A1420' && await css('ink') === '#3A1730' && await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme) === 'dark', 'worn by night on thinky night');
await page.locator('.look-mode [data-mode="light"]').click();
await page.locator('.skin-card[data-skin="paper"]').click();
await page.locator('.look-mode [data-mode="dark"]').click();
fs.rmSync(path.join(dir, 'plum "é.txt'));
await back();
check(await skin() === 'thinkynight' && await page.locator('.skin-card').count() === 10, 'its file gone: thinky night in its place', await skin());
await page.locator('.look-mode [data-mode="light"]').click();
check(await skin() === 'paper', 'and the day look stays as picked', await skin());

// ---------- read at start and with the folder; a pick outlives its look being away ----------
{
  const other = path.join(VAULT, '..', 'other-folder'), asked = [];
  fs.rmSync(other, { recursive: true, force: true });
  fs.mkdirSync(path.join(other, 'pages'), { recursive: true });
  fs.writeFileSync(path.join(other, 'pages/A.md'), '- a note\n');
  fs.writeFileSync(path.join(dir, 'plum.txt'), plum);
  const { browser: b2, page: p } = await open({ look: 'thinky' });
  p.on('request', (q) => { if (q.url().includes('/api/')) asked.push(q.url().split('/api/')[1]); });
  const now = () => p.evaluate(async () => ({ skin: document.documentElement.dataset.skin, day: JSON.parse(localStorage.getItem('skinDay')), own: (await import('/app.js')).SKINS.filter((s) => s.id.startsWith('own-')).length }));
  const to = (dirTo) => p.evaluate(async (d) => { const app = window.leanApp; localStorage.setItem('vault', JSON.stringify(d)); await app.openVault(); }, dirTo);
  check((await now()).own === 1, 'there right after a start, with nothing pressed', JSON.stringify(await now()));
  await p.evaluate(async () => window.leanApp.setSkin('own-plum.txt'));
  await to(other);
  let n = await now();
  check(n.skin === 'thinky' && n.own === 0 && n.day === 'own-plum.txt', 'another notes folder without it: thinky shows, the pick is kept', JSON.stringify(n));
  await p.evaluate(async () => { const app = window.leanApp; app.setLookMode('dark'); app.setSkin('night'); app.setLookMode('light'); });
  await to(VAULT);
  n = await now();
  check(n.skin === 'own-plum.txt' && n.own === 1, 'back in the first one: his look again, whatever else he pressed meanwhile', JSON.stringify(n));
  // the folder can't be read just then (a synced drive offline): nothing changes
  fs.renameSync(dir, dir + '-away');
  fs.writeFileSync(dir, 'not a folder');
  await p.evaluate(async () => window.leanApp.loadOwnLooks());
  n = await now();
  check(n.skin === 'own-plum.txt' && n.own === 1, 'a looks folder that can’t be read changes nothing', JSON.stringify(n));
  fs.rmSync(dir); fs.renameSync(dir + '-away', dir);
  // the Look list open while its file goes: the list closes, nothing breaks
  await p.locator('#side [data-a="looks"]').click();
  fs.rmSync(path.join(dir, 'plum.txt'));
  await p.evaluate(async () => window.leanApp.loadOwnLooks());
  await p.evaluate(() => window.leanApp.setSkin('own-plum.txt'));
  check((await now()).day === 'own-plum.txt', 'a press on a look that is gone changes nothing', JSON.stringify(await now()));
  check(await p.locator('.pop.looks').count() === 0 && (await now()).skin === 'thinky', 'the Look list closes when the looks change under it');
  // it says "night" since the last time: a light start never shows it, not even first
  fs.writeFileSync(path.join(dir, 'plum.txt'), plum);
  await p.evaluate(async () => { const app = window.leanApp; await app.loadOwnLooks(); app.setSkin('own-plum.txt'); });
  fs.writeFileSync(path.join(dir, 'plum.txt'), plum.replace('kind: day', 'kind: night'));
  await p.evaluate(async () => window.leanApp.loadOwnLooks());
  await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.first = document.documentElement.dataset.skin; }));
  await p.reload(); await p.waitForSelector('.sheet .outline');
  check(await p.evaluate(() => window.first) === 'thinky', 'a day look that became a night one isn’t the first thing a light start shows', await p.evaluate(() => window.first));
  fs.rmSync(path.join(dir, 'plum.txt'));
  await b2.close();
  fs.rmSync(other, { recursive: true });
}

// ---------- Start from this look ----------
await page.locator('.own-start').dblclick(); // (two presses at once make one file)
await sleep(500);
const file = path.join(dir, 'my-colours.txt');
check(fs.existsSync(file) && fs.readFileSync(file, 'utf8').startsWith('name: My colours\nkind: day\n\nbackground: #f5f1e9\n') && fs.readFileSync(file, 'utf8').trim().split('\n').length === 13 && /highlight: #f[0-9a-f]e[0-9a-f]{3}/.test(fs.readFileSync(file, 'utf8')), 'it makes a file with the colours showing now', fs.existsSync(file) && fs.readFileSync(file, 'utf8'));
check(!fs.existsSync(path.join(dir, 'my-colours-2.txt')) && await skin() === 'own-my-colours.txt' && (await css('link')).toLowerCase() === '#24456e' && (await card.getAttribute('aria-pressed')) === 'true', 'worn at once, the same colours');
check((await page.locator('#toast').textContent()).startsWith('Made logseq/looks/my-colours.txt.'), 'the message says where it is');
await page.locator('.own-start').click();
await sleep(500);
check(fs.existsSync(path.join(dir, 'my-colours-2.txt')) && await skin() === 'own-my-colours-2.txt', 'a second one gets its own file');
check(errors.length === 0, 'no script errors', errors.join('\n'));
await browser.close();

// ---------- phone ----------
{
  const { browser: b, page: p, errors: e } = await open({ viewport: { width: 390, height: 844 }, touch: true, look: 'thinky' });
  await p.evaluate(() => { location.hash = '#/settings/look'; });
  await p.waitForSelector('.own-line');
  const r = await p.locator('.own-line').boundingBox();
  check(r.height <= 80 && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'phone: the line is short, nothing wider than the screen', JSON.stringify(r));
  await p.locator('.own-line').scrollIntoViewIfNeeded();
  await sleep(300);
  await p.screenshot({ path: SHOTS + '/t45-phone.png' });
  check(e.length === 0, 'phone: no script errors', e.join('\n'));
  await b.close();
}
fs.rmSync(dir, { recursive: true });
process.exit(failures() ? 1 : 0);
