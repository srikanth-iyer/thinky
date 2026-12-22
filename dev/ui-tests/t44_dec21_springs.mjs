// Dec 21, 2026: he asked for movement with "an organic natural feel", like the Claude app on the iPad, and
// picked all five changes from a preview (the Appllama app-design skill; Apple's WWDC18 "Designing Fluid
// Interfaces" and WWDC23 "Animate with springs"):
//  1. a spring for what a finger lets go of (dom.js springEase, springTo);
//  2. a fold or a slide pressed again part way turns around from where it is, with no jump to its end first;
//  3. notes moved up or down glide to their new place;
//  4. on a phone the menu follows the finger and settles open or shut; a slow half swipe goes back;
//  5. a swiped note that doesn't move a level springs back; buttons show a press.
// With reduced motion, none of it moves.
import { open, check, failures, sleep, go, write, read, editBlock } from './lib.mjs';

write('pages/Springs fold.md', '- parent\n\t- child one\n\t- child two\n\t- child three\n\t- child four\n- after\n');
write('pages/Springs move.md', '- first note\n- second note\n- third note\n');
for (let k = 0; k < 4; k++) write(`pages/Spring ref ${k}.md`, `- line ${k} about [[Springs move]]\n`);

{
  console.log('1. the spring');
  const { browser, page, errors } = await open();
  const s = await page.evaluate(async () => {
    const d = await import('/dom.js');
    const a = d.springEase(0), b = d.springEase(-4);
    const vals = (e) => e.easing.replace(/^linear\(|\)$/g, '').split(',').map(Number);
    return { a: a.easing.slice(0, 7), dur: a.duration, first: vals(a)[0], last: vals(a).at(-1), mono: vals(a).every((v, k, l) => !k || v >= l[k - 1] - 1e-9), back: Math.min(...vals(b)) };
  });
  check(s.a === 'linear(' && s.dur >= 250 && s.dur <= 1100, 'springEase draws a spring as linear(), a few tenths of a second long', JSON.stringify(s));
  check(s.first === 0 && s.last === 1 && s.mono, 'from rest it goes from 0 to 1 and never overshoots (no bounce)', JSON.stringify(s));
  check(s.back < 0, 'started moving the other way, it carries on that way a little before it turns', JSON.stringify(s));

  console.log('2. pressed again part way: turns around from where it is');
  await go(page, '#/page/Springs fold');
  await page.waitForSelector('.outline .blk');
  await sleep(600); // (the page just opened: its first drawing can hold a frame for a third of a second, so the slide hadn't begun 110 ms after the press)
  const kidsH = () => page.evaluate(() => [...document.querySelectorAll('.outline .blk')].filter((b) => /child/.test(b.textContent) && !b.hidden).reduce((t, b) => t + b.getBoundingClientRect().height, 0));
  const full = await kidsH();
  const press = () => page.evaluate(() => { [...document.querySelectorAll('.outline .blk')].find((b) => b.textContent.includes('parent')).querySelector(':scope > .fold').click(); });
  await press();
  await sleep(110);
  const turn = await page.evaluate(() => {
    const kids = () => [...document.querySelectorAll('.outline .blk')].filter((b) => /child/.test(b.textContent) && !b.hidden);
    const h = () => kids().reduce((t, b) => t + b.getBoundingClientRect().height, 0);
    const before = h();
    [...document.querySelectorAll('.outline .blk')].find((b) => b.textContent.includes('parent')).querySelector(':scope > .fold').click();
    return { before, after: h(), moving: kids().filter((b) => b.getAnimations().length).length };
  });
  check(turn.before > 2 && turn.before < full - 2, 'the notes were part way shut when pressed again', JSON.stringify({ ...turn, full }));
  check(Math.abs(turn.after - turn.before) < 4 && turn.moving >= 3, 'they carry on from that height (no jump to the end first)', JSON.stringify(turn));
  await sleep(1200);
  check(Math.abs((await kidsH()) - full) < 1 && await page.evaluate(() => [...document.querySelectorAll('.outline .blk')].every((b) => !b.style.overflow && !b.getAnimations().length)), 'then they are fully open, nothing left clipped or moving');

  console.log('2b. the linked references, pressed again part way');
  await go(page, '#/page/Springs move');
  await page.waitForSelector('.sec:not(.unlinked) > .sec-h .disclose');
  await sleep(600);
  await page.evaluate(() => document.querySelector('.sec:not(.unlinked) > .sec-h .disclose').click());
  await sleep(110);
  const r = await page.evaluate(() => {
    const sec = document.querySelector('.sec:not(.unlinked)');
    const before = sec.getBoundingClientRect().height;
    sec.querySelector(':scope > .sec-h .disclose').click();
    return { before, after: sec.getBoundingClientRect().height };
  });
  check(Math.abs(r.after - r.before) < 4, 'the references carry on from where they were', JSON.stringify(r));
  await sleep(1200);
  check(await page.evaluate(() => !document.querySelector('.sec:not(.unlinked)').classList.contains('shut')), 'and end open');

  console.log('3. moved notes glide to their new place');
  await editBlock(page, 'third note');
  await page.keyboard.press('Control+Shift+ArrowUp'); // (the test notes' config.edn makes Move up shift+ctrl+up, make_vault.py)
  const g = await page.evaluate(() => {
    // (the note being typed in shows its words in a textarea, so rows are counted by their movement)
    return [...document.querySelectorAll('.outline .blk')].filter((b) => b.getAnimations().some((a) => String(a.effect?.getKeyframes?.()[0]?.transform ?? '').startsWith('translate'))).length;
  });
  check(g >= 2, 'the note moved up and the one it passed both glide', JSON.stringify(g));
  await sleep(1400);
  check(read('pages/Springs move.md').startsWith('- first note\n- third note\n- second note'), 'and the move is saved', read('pages/Springs move.md'));

  console.log('3b. the AI ✦ on another row: only the note that moved glides');
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.documentElement.classList.add('ai-on'));
  await editBlock(page, 'second note');
  await page.locator('.outline .blk', { hasText: 'first note' }).first().hover(); // (the ✦ goes to the row under the mouse)
  const sparkOn = await page.evaluate(() => !!document.querySelector('.pz-spark')?.closest('.blk')?.textContent.includes('first note'));
  await page.keyboard.press('Tab');
  const tabbed = await page.evaluate(() => [...document.querySelectorAll('.outline .blk')].map((b) => ({ typing: !!b.querySelector(':scope > textarea.ed'), moves: b.getAnimations().map((a) => String(a.effect?.getKeyframes?.()[0]?.transform ?? '')).filter((t) => t.startsWith('translate')) })));
  const typingRow = tabbed.find((r) => r.typing), others = tabbed.filter((r) => !r.typing);
  check(sparkOn && others.every((r) => !r.moves.length) && typingRow?.moves.length === 1 && /^translate\(-\d/.test(typingRow.moves[0]), 'Tab with the ✦ on another row: that row stays still, the note moved in a level glides in from the left', JSON.stringify({ sparkOn, tabbed }));
  await sleep(500);
  await page.keyboard.press('Shift+Tab'); // (back as it was)
  await page.evaluate(() => document.documentElement.classList.remove('ai-on'));
  await sleep(1400);
  check(read('pages/Springs move.md').startsWith('- first note\n- third note\n- second note'), '… and back out a level', read('pages/Springs move.md'));

  console.log('3c. Text size 150%: moved notes glide by their own height');
  await page.evaluate(() => document.querySelector('#main').style.setProperty('--text-scale', '1.5'));
  await sleep(300);
  await page.keyboard.press('Escape');
  await editBlock(page, 'second note');
  await page.keyboard.press('Control+Shift+ArrowUp');
  const zoomed = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.outline .blk')];
    const dys = rows.flatMap((b) => b.getAnimations().map((a) => /translate\([^,]+,\s*(-?[\d.]+)px/.exec(String(a.effect?.getKeyframes?.()[0]?.transform ?? ''))?.[1]).filter(Boolean).map(Number));
    return { dys, tallest: Math.max(...rows.map((b) => b.offsetHeight)) };
  });
  check(zoomed.dys.length === 2 && zoomed.dys.every((dy) => Math.abs(dy) > 5 && Math.abs(dy) <= zoomed.tallest + 1), 'each glides by one row of its own size, not one and a half', JSON.stringify(zoomed));
  await sleep(600);
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.querySelector('#main').style.removeProperty('--text-scale'));
  await sleep(1400);
  check(read('pages/Springs move.md').startsWith('- first note\n- second note\n- third note'), '… and that move is saved', read('pages/Springs move.md'));

  console.log('3d. laptop: the sidebar button');
  for (let k = 0; k < 2; k++) {
    await page.locator('#histbar [data-a="side"]').click();
    await sleep(500);
    const alive = await Promise.race([page.evaluate(() => 'yes'), sleep(3000).then(() => 'no answer in 3 s')]);
    check(alive === 'yes', k ? 'shown again: the page still answers' : 'hidden: the page still answers (nothing loops)', alive);
  }
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}

{
  console.log('4. phone: the menu follows the finger');
  const { browser, page, errors } = await open({ touch: true, viewport: { width: 390, height: 800 } });
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await sleep(400);
  await touch('touchStart', 6, 400);
  for (let k = 1; k <= 4; k++) { await touch('touchMove', 6 + k * 20, 401); await sleep(16); }
  const mid = await page.evaluate(() => ({ drag: document.body.classList.contains('drawer-drag'), right: document.querySelector('#side').getBoundingClientRect().right }));
  check(mid.drag && mid.right > 20 && mid.right < 120, 'part way through the swipe, the menu is out as far as the finger went', JSON.stringify(mid));
  const inh = await page.evaluate(() => { const n = document.querySelector('.blk') ?? document.querySelector('main, #main'), cs = getComputedStyle(n); return { x: cs.getPropertyValue('--drawer-x').trim(), p: cs.getPropertyValue('--drawer-p').trim(), dim: +getComputedStyle(document.body, '::after').opacity }; });
  check(inh.x === '' && (inh.p === '' || +inh.p === 0) && inh.dim > 0.05 && inh.dim < 0.95, '… the notes don\'t inherit where it is (so a finger move restyles only the menu and the dimming), and the page dims part way', JSON.stringify(inh));
  await touch('touchEnd');
  await sleep(1000);
  check(await page.evaluate(() => document.body.classList.contains('drawer') && !document.body.classList.contains('drawer-drag') && Math.abs(document.querySelector('#side').getBoundingClientRect().left) < 1), 'a quick swipe: it settles fully open');
  // a slow swipe to the left that stops short of half way, then waits: it settles back open
  await touch('touchStart', 300, 400);
  for (let k = 1; k <= 3; k++) { await touch('touchMove', 300 - k * 20, 401); await sleep(16); }
  await sleep(250);
  await touch('touchEnd');
  await sleep(1000);
  check(await page.evaluate(() => document.body.classList.contains('drawer')), 'a short, slow pull that stops: it goes back open');
  await touch('touchStart', 300, 400);
  for (let k = 1; k <= 8; k++) { await touch('touchMove', 300 - k * 15, 401); await sleep(16); }
  await touch('touchEnd');
  await sleep(1000);
  check(await page.evaluate(() => !document.body.classList.contains('drawer') && !document.body.classList.contains('drawer-drag')), 'a swipe to the left: it settles shut');

  console.log('4b. phone: a second finger, or a touch cut short, while the menu is being swiped');
  const settled = () => page.evaluate(() => {
    const b = document.body, r = document.querySelector('#side').getBoundingClientRect();
    return { drag: b.classList.contains('drawer-drag'), open: b.classList.contains('drawer'), left: Math.round(r.left), right: Math.round(r.right), x: document.querySelector('#side').style.getPropertyValue('--drawer-x') };
  });
  const ok = (s) => !s.drag && !s.x && (s.open ? Math.abs(s.left) < 1 : s.right <= 0);
  await touch('touchStart', 6, 400);
  for (let k = 1; k <= 4; k++) { await touch('touchMove', 6 + k * 20, 401); await sleep(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 86, y: 401 }, { x: 250, y: 600 }] }); // (a second finger)
  await sleep(50);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 86, y: 401 }] }); // (the second finger lifts)
  await touch('touchEnd');
  await sleep(1000);
  const two = await settled();
  check(ok(two), 'a second finger: lifting both, the menu settles open or shut, nothing left half way', JSON.stringify(two));
  await page.locator('#topbar [data-a="menu"]').tap();
  await sleep(600);
  const after = await settled();
  check(ok(after) && after.open !== two.open, '… and the menu button still opens or shuts it', JSON.stringify(after));
  if (after.open) { await page.locator('#topbar [data-a="menu"]').tap(); await sleep(600); }
  await touch('touchStart', 6, 400);
  for (let k = 1; k <= 4; k++) { await touch('touchMove', 6 + k * 20, 401); await sleep(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await sleep(1000);
  const cut = await settled();
  check(ok(cut), 'a touch cut short (touchcancel): it settles too', JSON.stringify(cut));
  if (cut.open) { await page.locator('#topbar [data-a="menu"]').tap(); await sleep(600); }

  console.log('5. a swiped note springs back; a press shows');
  await go(page, '#/page/Springs move');
  const row = await page.locator('.outline .blk', { hasText: 'second note' }).first().boundingBox();
  await touch('touchStart', 150, row.y + 12);
  for (let k = 1; k <= 4; k++) { await touch('touchMove', 150 + k * 8, row.y + 12); await sleep(16); }
  await touch('touchEnd');
  const back = await page.evaluate(() => {
    const b = [...document.querySelectorAll('.outline .blk')].find((x) => x.textContent.includes('second note'));
    return { anim: b.getAnimations().length, inline: b.style.translate };
  });
  check(back.anim > 0 && !back.inline, 'let go short of a level: it springs back from where the finger left it', JSON.stringify(back));
  await sleep(600);
  check(read('pages/Springs move.md').includes('\n- second note'), 'and nothing moved a level', read('pages/Springs move.md'));
  const press = await page.evaluate(() => {
    const all = [];
    const walk = (list) => { for (const r of list) { if (r.cssRules) walk(r.cssRules); if (r.selectorText) all.push(r.selectorText); } };
    for (const sh of document.styleSheets) { try { walk(sh.cssRules); } catch { /* another site's sheet */ } }
    return ['#topbar button:active:not(:disabled)', '.icon-btn:active', '.nav a:active'].every((s) => all.some((t) => t.includes(s)));
  });
  check(press, 'buttons and list rows have a pressed look');
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}

{
  console.log('6. reduced motion: nothing moves');
  const { browser, page, errors } = await open({ touch: true, viewport: { width: 390, height: 800 } });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await sleep(300);
  await touch('touchStart', 6, 400);
  for (let k = 1; k <= 2; k++) { await touch('touchMove', 6 + k * 20, 401); await sleep(16); }
  check(!(await page.evaluate(() => document.body.classList.contains('drawer-drag'))), 'the menu doesn\'t follow the finger');
  for (let k = 3; k <= 6; k++) { await touch('touchMove', 6 + k * 20, 401); await sleep(16); }
  await touch('touchEnd');
  await sleep(100);
  check(await page.evaluate(() => document.body.classList.contains('drawer')), 'it opens at once after the swipe, as before');
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}
if (failures()) process.exit(1);
