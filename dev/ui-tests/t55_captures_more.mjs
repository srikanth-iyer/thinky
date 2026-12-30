// File quick captures: the ordinary Undo takes a filing back in one step, in order with other changes;
// and Suggest places (its switch in Settings → AI, off at first), against a made-up AI on this computer.
import fs from 'node:fs';
import http from 'node:http';
import { open, check, failures, sleep, go, editBlock, read, write, SHOTS, VAULT } from './lib.mjs';

const Q = '[[quick capture]]: #inbox';
const M = 'January February March April May June July August September October November December'.split(' ');
const d = new Date(Date.now() - 3 * 864e5), n = d.getDate();
const DAY = `Diary/${M[d.getMonth()]} ${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}, ${d.getFullYear()}.md`;
write(DAY, `- a note of my own\n- **18:04** ${Q} [[Garden plan]] cold frames https://growveg.example/cold-frames\n- **18:20** ${Q} a chart tool https://charts.example/x\n- **18:21** ${Q} another tool https://second.example/y\n- **18:22** ${Q} my visa papers https://a.example/visa\n- **18:23** ${Q} only a thought\n`);
write('pages/Garden plan.md', '- beds\n\t- tomatoes by the wall\n');
write('pages/Chart tools.md', 'description:: tools that draw charts\n\n- one\n');
const files = () => Object.fromEntries(['pages', 'Diary'].flatMap((f) => fs.readdirSync(`${VAULT}/${f}`).filter((n) => n[0] !== '.').map((x) => [`${f}/${x}`, read(`${f}/${x}`)])));
const same = async (was, ms = 4000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (JSON.stringify(files()) === JSON.stringify(was)) return true; return false; };

const seen = [];
let answer = '1: [[Chart tools]] - it draws charts\n2: [[Made up page]] - no such page';
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/v1/models') { res.end(JSON.stringify({ data: [{ id: 'made-up' }] })); return; }
    seen.push(body);
    setTimeout(() => res.end(JSON.stringify({ choices: [{ message: { content: answer } }] })), 200);
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

for (const [size, opts] of [['laptop', {}], ['phone', { viewport: { width: 390, height: 780 }, touch: true }]]) {
  console.log(size);
  const { browser, page, errors } = await open(opts);
  page.setDefaultTimeout(6000);
  const was = files();
  const toast = () => page.locator('#toast').innerText();
  const box = async () => {
    await page.waitForFunction(() => window.leanApp?.captures > 0);
    await page.locator('.sheet.today .day-more').click();
    await page.locator('.menu button', { hasText: 'File quick captures' }).click();
    await page.waitForSelector('.modal .cap-row');
    await sleep(450);
  };
  const file = async () => { await box(); await page.click('.modal [data-v="file"]'); await page.waitForSelector('.cap-done:not([hidden])'); await page.click('.modal [data-v="close"]'); await sleep(500); };

  console.log(' the ordinary Undo');
  await file();
  check(/1 capture filed\.\s*Undo/.test(await toast()), 'the message after it has an Undo', await toast());
  const filed = files();
  check(filed[DAY] !== was[DAY], 'it is filed');
  if (size === 'phone') {
    await page.click('#toast .toast-act');
    check(await same(was), 'its Undo takes the filing back');
    // the Undo above the phone's keyboard, with a note open and nothing typed in it
    await file();
    await editBlock(page, 'a note of my own');
    await page.locator('#toolbar [data-t="undo"]').click();
    check(await same(was), 'and so does the Undo button while a note is open');
  } else {
    // a change made after it goes first, then the filing, then nothing more
    await go(page, '#/page/Garden%20plan');
    await editBlock(page, 'tomatoes by the wall');
    await page.keyboard.type(' and basil');
    await page.keyboard.press('Escape');
    await sleep(900);
    check(/and basil/.test(read('pages/Garden plan.md')), 'a filed page changed after it');
    await page.keyboard.press('Control+z');
    check(await same(filed), 'Ctrl+Z: first the later change');
    await page.keyboard.press('Control+z');
    check(await same(was), 'Ctrl+Z again: the whole filing');
    await page.keyboard.press('Control+z');
    await sleep(500);
    check(JSON.stringify(files()) === JSON.stringify(was), 'and no further');
    // two sides: a later change on the other one goes first
    await go(page, '#/journals');
    await page.waitForSelector('.sheet.today .day-more');
    await file();
    const two = files();
    await page.evaluate(() => { location.hash = '#/journals'; window.leanApp.tabs.open('#/page/Chart%20tools', 'side'); });
    await sleep(700);
    await page.locator('.pane').nth(1).locator('.outline .blk > .bc', { hasText: 'one' }).first().click();
    await page.waitForSelector('textarea.ed');
    await page.keyboard.press('End');
    await page.keyboard.type(' side');
    await page.keyboard.press('Escape');
    await sleep(900);
    await page.evaluate(() => window.leanApp.tabs.activate(0));
    const side = files();
    await page.keyboard.press('Control+z');
    await sleep(600);
    check(/First undo the newer changes in “Chart tools”/.test(await toast()) && JSON.stringify(files()) === JSON.stringify(side), 'a later change on the other side: it says to undo that first', await toast());
    await page.evaluate(() => window.leanApp.tabs.activate(1));
    await page.keyboard.press('Control+z');
    check(await same(two), 'undone there');
    await page.keyboard.press('Control+z');
    check(await same(was), 'then the filing');
    await page.evaluate(() => window.leanApp.tabs.closePane(1));
    await sleep(400);
    // typing from before a filing never comes back over it
    await go(page, '#/journals');
    await editBlock(page, 'a note of my own');
    await page.keyboard.type(' indeed');
    await page.keyboard.press('Escape');
    await sleep(900);
    const typed = files();
    await file();
    await page.keyboard.press('Control+z');
    check(await same(typed), 'typed before, then filed: Ctrl+Z takes back the filing and keeps the typing');
    await page.keyboard.press('Control+z');
    await sleep(700);
    check(JSON.stringify(files()) === JSON.stringify(typed), 'the step from before the filing is gone, not played over it');
    // changed elsewhere since: refused, nothing done; put right, it can be undone
    await file();
    const now = read('pages/Garden plan.md');
    write('pages/Garden plan.md', now + '- from the phone\n');
    const mixed = files();
    await page.keyboard.press('Control+z');
    await sleep(700);
    check(/“Garden plan” changed since, so nothing was undone/.test(await toast()) && JSON.stringify(files()) === JSON.stringify(mixed), 'a filed page changed elsewhere: it says so and does nothing', await toast());
    write('pages/Garden plan.md', now);
    await sleep(300);
    await page.keyboard.press('Control+z');
    check(await same(typed), 'put right, it is undone');
    // while an Undo runs its pages are about to be drawn anew: no note opens for typing meanwhile (what was typed clashed with thinky's own change)
    await file();
    await page.route('**/api/undo_captures', async (r) => { await sleep(500); await r.continue(); });
    await page.keyboard.press('Control+z');
    await sleep(100);
    await page.locator('.outline .blk > .bc', { hasText: 'a note of my own' }).first().click();
    await sleep(150);
    check(!(await page.$('textarea.ed')), 'no note opens while an Undo of a filing runs');
    check(await same(typed), 'and it is undone');
    await page.unroute('**/api/undo_captures');
    await sleep(500);
    await page.locator('.outline .blk > .bc', { hasText: 'a note of my own' }).first().click();
    check(!!(await page.waitForSelector('textarea.ed').catch(() => null)), 'after it one opens as ever');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    // a later change left behind on another page can't go first: the filing keeps only its own Undo
    await file();
    await go(page, '#/page/Chart%20tools');
    await editBlock(page, 'one');
    await page.keyboard.type(' two');
    await page.keyboard.press('Escape');
    await sleep(900);
    await go(page, '#/journals');
    await sleep(400);
    const left = files();
    await page.keyboard.press('Control+z');
    await sleep(700);
    check(JSON.stringify(files()) === JSON.stringify(left), 'a later change on a page he left: Ctrl+Z doesn’t skip over it');
    write('pages/Chart tools.md', was['pages/Chart tools.md']);
    await page.keyboard.press('Control+Shift+P');
    await sleep(400);
    await page.keyboard.type('file quick');
    await sleep(300);
    await page.keyboard.press('Enter');
    await page.waitForSelector('.modal [data-v="undo"]');
    await sleep(450);
    await page.keyboard.press('Control+z');
    check(await same(typed), 'in its own box Ctrl+Z is that box’s Undo');
    await page.keyboard.press('Escape');
    write(DAY, was[DAY]);
    await page.reload();
    await page.waitForSelector('.sheet .outline');
  }

  console.log(' Suggest places');
  await page.evaluate((base) => localStorage.setItem('ai', JSON.stringify({ provider: 'ollama', base, textModel: 'made-up' })), `http://127.0.0.1:${server.address().port}/v1`);
  await page.reload();
  await page.waitForSelector('.sheet .outline');
  await box();
  check(!(await page.$('.modal [data-v="ask"]')), 'an AI set up, the switch off: no button');
  await page.keyboard.press('Escape');
  await go(page, '#/settings');
  await page.locator('[role="tab"]', { hasText: /^AI$/ }).click();
  const sw = page.locator('[data-f="places"]');
  await sw.waitFor();
  check(!(await sw.isChecked()), 'its switch starts off');
  await sw.scrollIntoViewIfNeeded();
  await sw.click();
  await sleep(300);
  await page.screenshot({ path: `${SHOTS}/more-${size}-switch.png` });
  await go(page, '#/journals');
  seen.length = 0;
  await box();
  await page.locator('.modal [data-v="ask"]').click();
  await page.waitForSelector('.cap-ask:not([hidden]) .cap-row');
  await sleep(700);
  await page.screenshot({ path: `${SHOTS}/more-${size}-ask.png` });
  const rows = await page.locator('.cap-ask .cap-row').allInnerTexts();
  check(rows.length === 2 && rows.every((r) => /tool/.test(r)), 'what would go: the two no rule covers', rows.join(' | '));
  check(/1 more looks personal and isn’t sent/.test(await page.textContent('.cap-note')), 'the personal one is kept back, and it says so', await page.textContent('.cap-note'));
  check(!seen.length, 'nothing sent yet');
  // the pages change while he looks: the new list is shown first, nothing goes
  write('pages/Chart papers.md', 'description:: papers about charts\n\n- x\n');
  await page.evaluate(() => window.leanApp.rescan());
  await page.click('.modal [data-v="send"]');
  await page.waitForFunction(() => /changed just now/.test(document.querySelector('.cap-note').textContent));
  check(!seen.length && /Chart papers - papers about charts/.test(await page.locator('.cap-pages').innerHTML()), 'the pages changed meanwhile: shown again, nothing sent');
  fs.rmSync(`${VAULT}/pages/Chart papers.md`);
  await page.evaluate(() => window.leanApp.rescan());
  await page.click('.modal [data-v="send"]');
  await page.waitForFunction(() => !/Chart papers/.test(document.querySelector('.cap-pages').innerHTML));
  await sleep(300);
  await page.locator('.cap-ask .cap-row', { hasText: 'another tool' }).locator('input').click();
  await page.click('.modal [data-v="send"]');
  await page.waitForSelector('.cap-list:not([hidden]) [data-g="sug"]');
  await sleep(700);
  await page.screenshot({ path: `${SHOTS}/more-${size}-sug.png` });
  check(seen.length === 1 && /a chart tool/.test(seen[0]) && !/another tool|visa|only a thought/.test(seen[0]), 'sent once, only the ticked one');
  const tick = page.locator('[data-g="sug"] input');
  check((await tick.count()) === 1 && !(await tick.isChecked()) && (await page.textContent('.modal [data-v="file"]')) === 'File 1', 'the suggestion starts unticked');
  await tick.click();
  await page.click('.modal [data-v="file"]');
  await page.waitForSelector('.cap-done:not([hidden])');
  check(/\*\*18:20\*\* a chart tool/.test(read('pages/Chart tools.md')) && !/chart tool/.test(read(DAY)) && /another tool/.test(read(DAY)), 'ticked, it is filed on that page');
  await page.click('.modal [data-v="undo"]');
  check(await same(was), 'and Undo puts it back');
  await sleep(600);
  // an answer it can't use: it says so, nothing changes
  answer = 'I would rather not';
  await page.locator('.modal [data-v="ask"]').click();
  await page.waitForSelector('.cap-ask:not([hidden]) .cap-row');
  await sleep(500);
  await page.click('.modal [data-v="send"]');
  await page.waitForFunction(() => /couldn't be read/.test(document.querySelector('.cap-note').textContent));
  check((await page.textContent('.modal [data-v="send"]')) === 'Send 1', 'an answer it can’t read: it says so, and can be asked again');
  await page.click('.modal [data-v="back"]');
  await sleep(600);
  check((await page.textContent('.modal [data-v="file"]')) === 'File 1' && await page.isVisible('.cap-list'), 'Back: the plan as it was');
  // (pressed while the two still slide, the plan stayed shut)
  await page.locator('.modal [data-v="ask"]').click();
  await page.waitForSelector('.modal [data-v="back"]');
  await sleep(60);
  await page.click('.modal [data-v="back"]');
  await sleep(700);
  check(await page.isVisible('.cap-list .cap-row') && !(await page.isVisible('.cap-ask')), 'Back at once: the plan too');
  answer = '1: [[Chart tools]] - it draws charts';
  await page.keyboard.press('Escape');
  const real = errors.filter((e) => !/status of 400/.test(e)); // (the refusals above, answered as errors)
  check(!real.length, 'no script errors', real.join(' | '));
  await browser.close();
}
server.close();
process.exit(failures() ? 1 : 0);
