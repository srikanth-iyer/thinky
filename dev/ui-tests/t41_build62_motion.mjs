// Build 62, four looks he asked for in his notes of Nov 26:
//  1. a note's fold arrow: the notes under it slide open and shut (editor.js slideFold), like the rest of
//     the app, instead of appearing and vanishing at once;
//  2. every other opening and closing slides too (dom.js slide): the linked references, a day, a page's
//     group of references, the filter bar, Scheduled & deadline;
//  3. on a phone the note menu fits without scrolling: Cut, Copy and Copy link on one line, the rows used
//     less in "More commands…" (and the filter still finds them); the laptop's menu is as before;
//  4. the quiet days: two thin lines that split open like a book's pages, and a small arrow above or
//     below the dates where there are more days to scroll to.
// Each check reads the movement in the same step as the click (the page's own clock), so a slow machine
// can't miss it.
import { open, check, failures, sleep, go, read, write } from './lib.mjs';

write('pages/Folding.md', '- parent\n\t- child one\n\t- child two\n\t\t- grandchild\n\t- child three\n- after\n');
for (let k = 0; k < 4; k++) write(`pages/Ref ${k}.md`, `- line ${k} about [[Hub]] and [[Sourdough Bread]]\n`);
write('pages/Folding more.md', '- parent\n\t- child one\n\t- child two\n\t\t- grandchild\n\t- child three\n- parent two\n\t- kid a\n\t- kid b\n- after\n');
for (let k = 0; k < 4; k++) write(`pages/Mention ${k}.md`, `- line ${k} about [[Even]]\n\t- a sub-note ${k}\n- a mention of even here ${k}\n`);
write('pages/Even.md', '- the page every slide is tried on\n');
for (let k = 0; k < 6; k++) write(`pages/Chip ${k}.md`, `- about [[Chipful]], [[A longer page name ${k}]] and [[Another page called ${k}]]\n`);
write('pages/Chipful.md', '- a page whose references mention many pages\n');
for (const n of ['seeds', 'tools', 'beds']) write(`pages/Garden___${n}.md`, `- about ${n}\n`);
for (const n of ['a', 'b']) write(`pages/Zoo___${n}.md`, `- zoo ${n}\n`);
for (const n of ['Ochre', 'Umber', 'Sienna']) write(`pages/${n}.md`, 'tags:: [[Hue]]\n\n- a colour\n');
write('pages/Phone menu.md', '- a note with kids\n\t- kid one\n\t- kid two\n- next\n');

{
  console.log('1. a note folds and unfolds with a slide');
  const { browser, page, errors } = await open();
  await go(page, '#/page/Folding');
  await page.waitForSelector('.outline .blk');
  const fold = async () => page.evaluate(() => {
    const row = [...document.querySelectorAll('.outline .blk')].find((b) => b.textContent.includes('parent'));
    row.querySelector(':scope > .fold').click();
    const kids = [...document.querySelectorAll('.outline .blk')].filter((b) => /child/.test(b.textContent));
    return { moving: kids.filter((b) => b.getAnimations().length).length, shown: kids.filter((b) => !b.hidden).length };
  });
  let m = await fold();
  check(m.moving >= 3 && m.shown >= 3, 'folding: the sub-notes stay on screen while they slide shut', JSON.stringify(m));
  await sleep(750);
  check(await page.evaluate(() => [...document.querySelectorAll('.outline .blk')].filter((b) => /child/.test(b.textContent)).every((b) => b.hidden && !b.style.overflow)), 'then they are hidden, nothing left clipped');
  m = await fold();
  check(m.moving >= 3, 'unfolding: they slide open', JSON.stringify(m));
  await sleep(750);
  check(await page.evaluate(() => [...document.querySelectorAll('.outline .blk')].filter((b) => /child/.test(b.textContent)).every((b) => !b.hidden && !b.getAnimations().length)), 'then they show, still');

  console.log('2. the references, the filter bar and a day slide open and shut');
  await go(page, '#/page/Sourdough Bread');
  await page.waitForSelector('.sec:not(.unlinked) > .sec-h .disclose');
  await sleep(600);
  const sl = await page.evaluate(() => {
    const sec = document.querySelector('.sec:not(.unlinked)');
    sec.querySelector('.sec-h .disclose').click();
    return { moving: sec.getAnimations().length > 0, kids: getComputedStyle(sec.querySelector('.refs-list, .refgrp') ?? sec).display };
  });
  check(sl.moving && sl.kids !== 'none', 'closing the linked references: they slide shut (still shown meanwhile)', JSON.stringify(sl));
  await sleep(750);
  check(await page.evaluate(() => document.querySelector('.sec:not(.unlinked)').classList.contains('shut')), 'then they are closed');
  await page.evaluate(() => document.querySelector('.sec:not(.unlinked) .sec-h .disclose').click());
  await sleep(750);
  const fb = await page.evaluate(() => {
    document.querySelector('.ref-f').click();
    const bar = document.querySelector('.ref-tools');
    return { shown: !bar.hidden, moving: bar.getAnimations().length > 0 };
  });
  check(fb.shown && fb.moving, 'the filter bar slides open', JSON.stringify(fb));
  await sleep(750);
  const fb2 = await page.evaluate(() => { document.querySelector('.ref-f').click(); const bar = document.querySelector('.ref-tools'); return { shown: !bar.hidden, moving: bar.getAnimations().length > 0 }; });
  check(fb2.shown && fb2.moving, 'and slides shut', JSON.stringify(fb2));
  await sleep(750);
  check(await page.evaluate(() => document.querySelector('.ref-tools').hidden), 'then it is gone');
  await go(page, '#/journals');
  await page.waitForSelector('.sheet.day .day-fold');
  await sleep(850);
  const day = await page.evaluate(() => { const s = document.querySelector('.sheet.day'); s.querySelector('.day-fold').click(); return s.getAnimations().length > 0; });
  check(day, 'a day folds with a slide');
  await sleep(750);
  check(await page.evaluate(() => document.querySelector('.sheet.day').classList.contains('folded')), 'then it is folded');
  await page.evaluate(() => document.querySelector('.sheet.day .day-fold').click());
  await sleep(650);

  console.log('4. the quiet days: lines that split open, arrows where there are more days');
  await page.waitForSelector('#main .quiet .q-mark');
  const qs = await page.evaluate(() => [...document.querySelectorAll('#main .quiet')].map((q, k) => [k, q.querySelectorAll('.q-edge').length]));
  check(qs.length && qs.every(([, n]) => n === 2), 'each run has its two lines', JSON.stringify(qs));
  // a long run (the one between a year ago and March 2020)
  const long = await page.evaluate(() => {
    const q = [...document.querySelectorAll('#main .quiet')].at(-1);
    q.scrollIntoView({ block: 'center' });
    q.querySelector('.q-mark').click();
    return true;
  });
  await sleep(850);
  const st = await page.evaluate(() => {
    const q = [...document.querySelectorAll('#main .quiet')].at(-1);
    const [a, b] = q.querySelectorAll('.q-edge');
    // the day above: its own line (the sheet's divider) is the top one
    const day = q.previousElementSibling, rd = day.getBoundingClientRect(), cd = getComputedStyle(day), cb = getComputedStyle(b);
    const rb = b.getBoundingClientRect(), w = q.querySelector('.q-wheel').getBoundingClientRect();
    const op = (s) => +getComputedStyle(q.querySelector(s)).opacity;
    return { apart: Math.round(rb.top - rd.bottom), below: rb.top >= w.bottom - 1, topDrawn: getComputedStyle(a).display !== 'none',
      width: [Math.round(rb.left), Math.round(rb.width), Math.round(rd.left), Math.round(rd.width)],
      look: [cb.borderTopWidth, cb.borderTopStyle, cb.borderTopColor, cb.opacity], dayLine: [cd.borderBottomWidth, cd.borderBottomStyle, cd.borderBottomColor, '1'],
      up: op('.q-arrow.up'), down: op('.q-arrow.down') };
  });
  // (he asked, Nov 27: no extra highlight on the lines, and the bottom one as wide and as faint as the original)
  check(long && st.apart > 60 && st.below && !st.topDrawn, 'open: the day\'s own line stays at the +, a second one below the last date; nothing drawn over the first', JSON.stringify(st));
  check(st.width[0] === st.width[2] && st.width[1] === st.width[3] && JSON.stringify(st.look) === JSON.stringify(st.dayLine), 'the second line looks just like the day\'s own line: the full width, the same colour', JSON.stringify(st));
  check(st.down > 0.5 && st.up < 0.1, 'at the top: an arrow below (more days), none above', JSON.stringify(st));
  await page.evaluate(() => { const w = [...document.querySelectorAll('#main .q-wheel')].at(-1); w.scrollTop = 60; });
  await sleep(650);
  const st2 = await page.evaluate(() => { const q = [...document.querySelectorAll('#main .quiet')].at(-1); return { up: +getComputedStyle(q.querySelector('.q-arrow.up')).opacity }; });
  check(st2.up > 0.5, 'scrolled down a little: an arrow above too', JSON.stringify(st2));
  // (he asked, Nov 27) the marked date is the one in the middle of the wheel, in full view, at the top,
  // part way through and at the end of the run
  for (const to of [0, 'some', 'end']) {
    await page.evaluate((to) => { const w = [...document.querySelectorAll('#main .q-wheel')].at(-1); const r = w.firstElementChild.offsetHeight; w.scrollTop = to === 0 ? 0 : to === 'end' ? w.scrollHeight : r * 4 + 3; }, to);
    await sleep(750); // (it settles on a date: snap)
    const c = await page.evaluate(() => {
      const w = [...document.querySelectorAll('#main .q-wheel')].at(-1), wr = w.getBoundingClientRect();
      const ms = [...w.querySelectorAll('.q-day.mid')], m = ms[0]?.getBoundingClientRect();
      return { marked: ms.length, off: m ? Math.round(Math.abs(m.top + m.height / 2 - (wr.top + wr.height / 2))) : 99, inside: m ? m.top >= wr.top - 0.5 && m.bottom <= wr.bottom + 0.5 : false, k: [...w.children].findIndex((b) => b.classList.contains('mid')), n: w.children.length };
    });
    check(c.marked === 1 && c.off <= 1 && c.inside && (to !== 0 || c.k === 0) && (to !== 'end' || c.k === c.n - 1), `scrolled to ${to}: the marked date sits in the middle of the wheel, whole`, JSON.stringify(c));
  }
  await page.screenshot({ path: '/tmp/lean-ui-test/shots/t41-quiet.png' });
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}

{
  console.log('3. the note menu on a phone fits without scrolling');
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 800 }, touch: true, look: 'thinky' });
  await go(page, '#/page/Phone menu');
  await page.waitForSelector('.outline .blk');
  await sleep(850);
  const ctx = page.context();
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const dot = await page.locator('.outline .blk > .bul').nth(0).boundingBox();
  await touch('touchStart', dot.x + 7, dot.y + dot.height / 2); await sleep(650); await touch('touchEnd'); await sleep(500);
  const m = await page.evaluate(() => {
    const b = document.querySelector('.note-menu');
    return { h: b.offsetHeight, sh: b.scrollHeight, rows: [...b.querySelectorAll('.nm-main .nm-item')].map((x) => x.textContent.trim()), strip: b.querySelectorAll('.nm-strip .nm-item').length };
  });
  check(m.sh <= m.h + 1, 'nothing to scroll', JSON.stringify(m));
  // (he asked, Nov 27) the colours and headings wait behind one small button beside the filter
  const tuck = await page.evaluate(() => { const b = document.querySelector('.note-menu'), p = b.querySelector('.nm-style'), btn = b.querySelector('.pop-head .nm-style-btn'), r = b.getBoundingClientRect();
    return { panel: !!p && p.hidden, btn: !!btn && btn.getAttribute('aria-expanded'), h: Math.round(r.height), onScreen: r.top >= 0 && r.bottom <= innerHeight };
  });
  check(tuck.panel && tuck.btn === 'false' && tuck.onScreen && tuck.h < 330, 'the colours and headings are tucked behind a small button by the filter; the menu is short and whole on screen', JSON.stringify(tuck));
  await sleep(750);
  await page.locator('.note-menu .nm-style-btn').tap();
  const sl = await page.evaluate(() => { const p = document.querySelector('.note-menu .nm-style'); return { anim: p.getAnimations().length, shown: !p.hidden }; });
  await sleep(800);
  const op = await page.evaluate(() => { const b = document.querySelector('.note-menu'), r = b.getBoundingClientRect(); return { sw: b.querySelectorAll('.nm-style .nm-sw').length, hd: b.querySelectorAll('.nm-style .nm-h').length, onScreen: r.top >= 0 && r.bottom <= innerHeight + 0.5, scroll: b.scrollHeight - b.offsetHeight, exp: b.querySelector('.nm-style-btn').getAttribute('aria-expanded') }; });
  check(sl.anim === 1 && sl.shown && op.sw >= 5 && op.hd === 8 && op.exp === 'true', 'a tap on it: the colours and headings slide open under the filter', JSON.stringify({ sl, op }));
  check(op.onScreen && op.scroll <= 1, 'still all on screen, nothing to scroll', JSON.stringify(op));
  await page.screenshot({ path: '/tmp/lean-ui-test/shots/t41-phone-style.png' });
  await page.locator('.note-menu .nm-style-btn').tap();
  await sleep(800);
  check(await page.evaluate(() => document.querySelector('.note-menu .nm-style').hidden && !!document.querySelector('.note-menu')), 'a second tap tucks them away again; the menu stays open');
  check(m.strip === 3 && ['Cut', 'Copy', 'Copy link', 'Move to page…', 'Delete'].every((x) => m.rows.includes(x)), 'Cut, Copy and Copy link side by side; Move to page and Delete still there', JSON.stringify(m.rows));
  check(!m.rows.includes('Copy as text') && !m.rows.includes('Numbered list'), 'the rows used less are not in the menu itself', JSON.stringify(m.rows));
  check(await page.evaluate(() => !document.querySelector('.note-menu .nm-main .nm-sw:not(.nm-style .nm-sw)')), 'no colour dots in the menu itself');
  check(m.rows.filter((x) => /all$/.test(x)).length === 1, 'one Expand all / Collapse all row', JSON.stringify(m.rows));
  await page.screenshot({ path: '/tmp/lean-ui-test/shots/t41-phone-menu.png' });
  await sleep(750);
  const mb = await page.locator('.note-menu .nm-has-sub').boundingBox();
  await page.touchscreen.tap(mb.x + 20, mb.y + mb.height / 2);
  await sleep(650);
  const more = await page.evaluate(() => [...document.querySelectorAll('.note-menu .nm-alt .nm-item')].slice(0, 6).map((x) => x.textContent.trim()));
  check(more.some((x) => x.startsWith('Copy as text')) && more.some((x) => x.startsWith('Numbered list')), 'they are first in More commands…', JSON.stringify(more));
  await page.screenshot({ path: '/tmp/lean-ui-test/shots/t41-phone-more.png' });
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}
{
  console.log('3b. the laptop menu is as before');
  const { browser, page, errors } = await open();
  await go(page, '#/page/Phone menu');
  await page.waitForSelector('.outline .blk');
  await page.locator('.outline .blk').first().locator(':scope > .bul').click({ button: 'right' });
  await page.waitForSelector('.note-menu');
  const rows = await page.evaluate(() => [...document.querySelectorAll('.note-menu .nm-main .nm-item')].map((x) => x.querySelector('.nm-l').textContent));
  check(['Cut', 'Copy', 'Copy as text', 'Copy link to this note', 'Numbered list', 'Expand all', 'Collapse all'].every((x) => rows.includes(x)), 'all its rows, one per line', JSON.stringify(rows));
  check(await page.evaluate(() => !document.querySelector('.note-menu .nm-strip')), 'no side-by-side line');
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}
{
  // (he asked, Nov 27: every opening and closing as smooth as a note's arrow; the filter bar jittered, and
  // Fold all / Expand all didn't slide at all.) Each movement is stopped at its start, a quarter, half,
  // three quarters and its end (the page's own clock, so a slow machine can't miss frames), and where the
  // things below it stand is read each time: they move one way only, evenly, with no jump at the start
  // (before the movement) or at the end (after it, when it settles).
  console.log('5. every slide moves evenly: no jump at its start or end');
  const { browser, page, errors } = await open();
  // (the page forbids running code from text, so the movements and the things watched are picked by name)
  const sweep = (what, trigger, witness) => page.evaluate(([trigger, witness]) => new Promise((done) => {
    const q = (sel) => document.querySelector(sel);
    const blk = (start) => [...document.querySelectorAll('.outline .blk')].find((b) => b.textContent.trim().startsWith(start));
    const WIT = { // (each: the spot watched, in pixels from the top of the window)
      unlinked: () => q('#main .sec.unlinked').getBoundingClientRect().top,
      firstGroup: () => q('#main .sec:not(.unlinked) .refgrp').getBoundingClientRect().top,
      after: () => [...document.querySelectorAll('.outline .blk')].find((b) => b.textContent.trim() === 'after').getBoundingClientRect().top,
      recentEnd: () => q('#side .side-sec[data-sec="recent"]').getBoundingClientRect().bottom, // (the end of Recent)
      todoList: () => q('#main .todos').getBoundingClientRect().top, // (the to-dos under the filter)
      nsEnd: () => q('#main .tree-rows').getBoundingClientRect().bottom, // (the end of the Namespaces list)
      // (Dec 12: what comes after the Unlinked references, the room kept at the page's end included: the
      // last group's bottom margin reached out of the box once a slide ended, and that jumped 14px)
      belowUnlinked: () => { let n = q('#main .sec.unlinked').nextElementSibling; while (n && !n.getClientRects().length) n = n.nextElementSibling; return n ? n.getBoundingClientRect().top : NaN; },
    };
    const DO = {
      filter: () => q('#main .sec:not(.unlinked) .ref-f').click(),
      foldAll: () => q('#main .ref-fa').click(),
      linked: () => q('#main .sec:not(.unlinked) .sec-h .disclose').click(),
      collapse: () => window.leanApp.mainOutline().foldAll(true),
      expand: () => window.leanApp.mainOutline().foldAll(false),
      arrow: () => blk('parent').querySelector(':scope > .fold').click(),
      branch: () => window.leanApp.mainOutline().toggleBranch(0), // (a click on the thread line under "parent")
      recent: () => q('#side .side-sec[data-sec="recent"] .side-fold').click(),
      todoFilter: () => q('#main .todo-f').click(),
      garden: () => q('#main .ns-fold[data-ns="garden"]').click(),
      unlinked: () => q('#main .sec.unlinked .disclose').click(),
    };
    try {
      const top = () => Math.round(WIT[witness]() * 10) / 10;
      const y0 = top();
      DO[trigger]();
      // only this movement's own animations: in the page, played once, at least 200 ms long
      const anims = document.getAnimations().filter((a) => {
        const t = a.effect?.getComputedTiming();
        // (a fold arrow's turn, a CSS transition, takes .3s either way and isn't what moves the page)
        return a.playState === 'running' && t && t.iterations === 1 && !(a instanceof CSSTransition) && t.duration >= 200 && t.duration <= 2000
          && document.querySelector('#app')?.contains(a.effect.target); // (the page, its sidebar too)
      });
      const D = Math.max(0, ...anims.map((a) => a.effect.getComputedTiming().duration));
      anims.forEach((a) => a.pause());
      const ys = [0, 0.25, 0.5, 0.75, 1].map((f) => { anims.forEach((a) => { a.currentTime = f * D - (f === 1 ? 1 : 0); }); return top(); });
      anims.forEach((a) => a.play());
      setTimeout(() => { try { done({ y0, ys, end: top(), n: anims.length, D }); } catch (e) { done({ error: String(e) }); } }, D + 250);
    } catch (e) { done({ error: String(e) }); }
  }), [trigger, witness]);
  const even = (what, r) => {
    if (r.error) { check(false, `${what}: slides, one way, no jump at its start or end`, r.error); return; }
    const all = [r.y0, ...r.ys, r.end], d = all.slice(1).map((y, k) => y - all[k]), tot = r.end - r.y0;
    const oneWay = d.every((x) => Math.abs(x) < 1.5 || Math.sign(x) === Math.sign(tot));
    check(r.n > 0 && Math.abs(tot) > 10 && Math.abs(r.ys[0] - r.y0) < 1.5 && Math.abs(r.end - r.ys[4]) < 2 && oneWay,
      `${what}: slides, one way, no jump at its start or end`, JSON.stringify(r));
  };
  await go(page, '#/page/Even');
  await page.waitForSelector('#main .sec:not(.unlinked) .refgrp');
  await sleep(850);
  even('the filter bar opening', await sweep('', 'filter', 'firstGroup'));
  even('the filter bar shutting', await sweep('', 'filter', 'firstGroup'));
  even('Fold all (the references)', await sweep('', 'foldAll', 'unlinked'));
  check(await page.evaluate(() => [...document.querySelectorAll('#main .sec:not(.unlinked) .refgrp')].every((g) => g.classList.contains('folded'))), 'then every group is folded');
  even('Open all', await sweep('', 'foldAll', 'unlinked'));
  even('Linked references shutting', await sweep('', 'linked', 'unlinked'));
  even('Linked references opening', await sweep('', 'linked', 'unlinked'));
  // (a 1px mark at the page's end, after the room kept there, which a slide shutting may remove: what comes
  // after the Unlinked references is then always there to watch)
  await page.evaluate(() => { const m = document.createElement('div'); m.style.height = '1px'; document.querySelector('#main .view').append(m); });
  // Unlinked references open while thinky looks through the notes: the movement goes on to their real
  // height (groups out of view used to count as 80px until seen, and the rest jumped at the end)
  const un = await page.evaluate(() => new Promise((done) => {
    const sec = document.querySelector('#main .sec.unlinked'), body = sec.querySelector('.body');
    // where what comes after the box starts (Dec 12: the height set while it slides holds the last group's
    // bottom margin too, which reaches out of the box once it settles; what follows mustn't move then)
    const below = () => { let n = sec.nextElementSibling; while (n && !n.getClientRects().length) n = n.nextElementSibling; return n ? n.getBoundingClientRect().top - sec.getBoundingClientRect().top : body.offsetHeight; };
    sec.querySelector('.disclose').click();
    const t0 = performance.now();
    const wait = () => {
      const a = body.getAnimations()[0];
      if (body.querySelector('.refgrp') && a) {
        a.pause(); a.currentTime = a.effect.getComputedTiming().duration - 1;
        const atEnd = below();
        a.play();
        a.finished.then(() => setTimeout(() => done({ atEnd, settled: below() }), 100));
      } else if (performance.now() - t0 < 4000) requestAnimationFrame(wait); else done(null);
    };
    wait();
  }));
  check(un && un.settled > 100 && Math.abs(un.settled - un.atEnd) < 2, 'Unlinked references slide open to their real height, no jump at the end', JSON.stringify(un));
  // Dec 12 (his note of Dec 2: the references' box "is jittery"): shutting them, the page's end under them
  // moves up evenly too, with no jump as the slide starts
  // (first the Fold all that came with the mentions finishes fading in: its .3s fade, still running, made the
  // last sample land past the slide's own end, after the box was back to full height and not yet hidden)
  await sleep(850);
  even('Unlinked references shutting (what comes after them)', await sweep('', 'unlinked', 'belowUnlinked'));
  await go(page, '#/page/Folding more');
  await page.waitForSelector('.outline .blk');
  await sleep(750);
  even('Collapse all (the notes)', await sweep('', 'collapse', 'after'));
  // (one level a press, as Logseq does: the deepest open level folds first)
  check(await page.evaluate(() => { const r = [...document.querySelectorAll('.outline .blk')]; return r.find((b) => b.textContent.trim() === 'grandchild').hidden && r.every((b) => !b.style.overflow && !b.style.height); }),
    'then the deepest sub-note is hidden, and nothing is left clipped');
  even('Expand all', await sweep('', 'expand', 'after'));
  even('a note\'s arrow shutting', await sweep('', 'arrow', 'after'));
  even('and opening', await sweep('', 'arrow', 'after'));
  // (he asked, Nov 27: a click on a thread line folded or opened all the notes under it in an instant)
  even('a thread line folding the notes under it', await sweep('', 'branch', 'after'));
  even('and opening them again', await sweep('', 'branch', 'after'));
  // On a phone the filter bar's page buttons are drawn while it is hidden, so all of them showed (four rows)
  // and the bar was measured that tall; trimmed to two rows ("N more") partway through, the box and
  // buttons jumped down, then the bar snapped up at the end (he saw a stutter, Nov 27). Now they fit first.
  await page.setViewportSize({ width: 390, height: 800 });
  await go(page, '#/page/Chipful');
  await page.waitForSelector('#main .sec:not(.unlinked) .refgrp');
  await sleep(850);
  await page.evaluate(() => document.querySelector('#main .sec:not(.unlinked) .ref-f').scrollIntoView({ block: 'start' }));
  await sleep(650);
  even('the filter bar opening on a phone, with many page buttons', await sweep('', 'filter', 'firstGroup'));
  const rows = await page.evaluate(() => { const cs = [...document.querySelectorAll('#main .ref-chips .chip')].filter((c) => !c.hidden); return { rows: new Set(cs.map((c) => c.offsetTop)).size, more: !document.querySelector('#main .ref-chips .ref-more').hidden }; });
  check(rows.rows <= 2 && rows.more, 'its page buttons fit in two rows, with "N more"', JSON.stringify(rows));
  // He asked (Nov 27): check every action for anything that opens or shuts in an instant. These did:
  // Favourites and Recent folding in the sidebar, the To-dos page's filter, a namespace in All pages,
  // and the message at the bottom (it now fades in and out).
  console.log('6. the rest that used to open or shut at once: sidebar lists, To-dos filter, namespaces, the message');
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const n of ['Folding', 'Even', 'Chipful', 'Phone menu']) await go(page, '#/page/' + encodeURIComponent(n)); // (some pages in Recent)
  await sleep(850);
  even('Recent folding in the sidebar', await sweep('', 'recent', 'recentEnd'));
  even('and opening again', await sweep('', 'recent', 'recentEnd'));
  check(await page.evaluate(() => [...document.querySelectorAll('#recent a')].some((a) => !a.hidden)), 'Recent shows its pages again');
  await go(page, '#/todos');
  await page.waitForSelector('#main .todo-f');
  await sleep(850);
  even('the To-dos filter opening', await sweep('', 'todoFilter', 'todoList'));
  even('and shutting', await sweep('', 'todoFilter', 'todoList'));
  await go(page, '#/pages');
  await page.waitForSelector('.pg-rows li');
  const tree = page.locator('.chips [data-o="tree"]');
  if (await tree.getAttribute('aria-pressed') !== 'true') await tree.click();
  await page.waitForSelector('#main .ns-fold[data-ns="garden"]');
  await sleep(650);
  even('a namespace opening', await sweep('', 'garden', 'nsEnd'));
  check(await page.locator('.tree-rows li .pg-name', { hasText: 'seeds' }).count() === 1, 'its pages show');
  even('and shutting', await sweep('', 'garden', 'nsEnd'));
  check(await page.locator('.tree-rows li .pg-name', { hasText: 'seeds' }).count() === 0, 'its pages are gone again');
  await tree.click(); // (back to the plain list, as other tests expect)
  // the message at the bottom: fades in, stays, fades out, then hides
  const t = await page.evaluate(() => new Promise((done) => {
    window.leanApp.toast('a short message', 500);
    const el = document.querySelector('#toast');
    const fadeIn = el.getAnimations().length > 0 && !el.hidden;
    setTimeout(() => {
      const fadingOut = !el.hidden && el.getAnimations().length > 0;
      setTimeout(() => done({ fadeIn, fadingOut, hiddenAfter: el.hidden }), 700);
    }, 560);
  }));
  check(t.fadeIn && t.fadingOut && t.hiddenAfter, 'the message fades in, then fades out before it hides', JSON.stringify(t));
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}
{
  // The rest of the Nov 27 check of every action: the tagged-pages filter (a finger's tap opens it without
  // the keyboard, Escape slides it shut like its button), the fold arrows turning with the slide, and the
  // sidebar and the phone drawer moving on the same gentle curve, for the same time, as every slide.
  console.log('7. the tagged-pages filter, the arrows, the sidebar and the drawer');
  const { browser, page, errors } = await open();
  await go(page, '#/page/Hue');
  await page.waitForSelector('.tagged-sec .ref-f');
  await page.locator('.tagged-sec .ref-f').click();
  await page.waitForSelector('.tagged-sec .ref-tools:not([hidden])');
  await sleep(750);
  check(await page.evaluate(() => document.activeElement?.classList.contains('ref-filter')), 'a click on the tagged pages\' filter button puts the cursor in its box');
  const esc = await page.evaluate(() => new Promise((done) => {
    const input = document.querySelector('.tagged-sec .ref-filter'), bar = document.querySelector('.tagged-sec .ref-tools');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const during = { shown: !bar.hidden, moving: bar.getAnimations().length > 0 };
    setTimeout(() => done({ ...during, hiddenAfter: bar.hidden }), 750);
  }));
  check(esc.shown && esc.moving && esc.hiddenAfter, 'Escape in it: the bar slides shut (still shown meanwhile), then it is gone', JSON.stringify(esc));
  // the arrows: each turns on the slides' curve (they used to snap round in .12s)
  const arrows = await page.evaluate(() => {
    const want = (sel, pseudo) => { const e = document.querySelector(sel); if (!e) return sel + ' missing'; const cs = getComputedStyle(e, pseudo); return cs.transitionDuration + ' ' + cs.transitionTimingFunction; };
    return [want('#main .disclose', '::before'), want('#side .side-h.side-fold', '::after')];
  });
  check(arrows.every((a) => a === '0.5s cubic-bezier(0.5, 0.05, 0.15, 0.95)'), 'the fold arrows turn in .5s, on the same curve as the slides', JSON.stringify(arrows));
  // the sidebar (laptop) and the drawer (phone): their rules in the stylesheet, whatever the window's size
  const rules = await page.evaluate(() => {
    const all = [];
    const walk = (list) => { for (const r of list) { if (r.cssRules) walk(r.cssRules); if (r.selectorText) all.push([r.selectorText, r.style.transition]); } };
    for (const sh of document.styleSheets) { try { walk(sh.cssRules); } catch { /* another site's sheet */ } }
    const cs = getComputedStyle(document.documentElement);
    const of = (sel) => all.filter(([t]) => t === sel).map(([, v]) => v.replace(/var\((--[\w-]+)\)/g, (_, k) => cs.getPropertyValue(k).trim())).filter(Boolean);
    /** @type {HTMLElement} */ (document.querySelector('#histbar [data-a="side"]')).click(); // (App.slide moves it, with the page)
    const t = document.querySelector('#side').getAnimations().filter((a) => a.effect.getKeyframes()[0].transform).map((a) => a.effect.getTiming());
    return { side: t.map((x) => `${+x.duration / 1000}s ${x.easing}`.replace(/^0/, '')), drawer: of('body.drawer #side') };
  });
  const gentle = (v) => /\.5s/.test(v) && /cubic-bezier\(0?\.5, 0?\.05, 0?\.15, 0?\.95\)/.test(v);
  check(rules.side.length > 0 && rules.side.every(gentle), 'the laptop sidebar slides in .5s on the gentle curve', JSON.stringify(rules.side));
  check(rules.drawer.length > 0 && rules.drawer.every(gentle), 'the phone drawer slides in .5s on the gentle curve', JSON.stringify(rules.drawer));
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}
{
  // Dec 26 (he asked: the whole-day arrow in the journal "need refining"): a long day slid its whole length in
  // the same 0.3 s, so it flew past the screen in 0.1 s; the arrow turned only once the slide had ended; and a
  // folded day looked just like one with nothing written.
  console.log('8. a whole day in the Journals list folds and opens');
  const day = (back) => { const d = new Date(); d.setDate(d.getDate() - back); const n = d.getDate(); return `${d.toLocaleString('en', { month: 'long' })} ${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}, ${d.getFullYear()}`; };
  const long = day(1), file = `Diary/${long}.md`;
  write(file, Array.from({ length: 60 }, (_, k) => `- long day, note ${k}\n`).join(''));
  write('pages/Day ref.md', `- about [[${day(1)}]]\n- and [[${day(2)}]], a day with nothing written\n`);
  const { browser, page, errors } = await open();
  await page.waitForFunction((n) => document.querySelector(`.sheet.day[data-day="${n}"] .day-refs .sec`), day(2));
  // press the arrow, stop the movement at each share of its time, and read where the day ends and its arrow
  const press = (name) => page.evaluate((name) => new Promise((done) => {
    const s = document.querySelector(`.sheet.day[data-day="${name}"]`), f = s.querySelector('.day-fold'), end = () => Math.round(s.getBoundingClientRect().bottom);
    const y0 = end(), date0 = s.querySelector('h2').getBoundingClientRect().top;
    f.click();
    const all = s.getAnimations({ subtree: true }), own = s.getAnimations()[0], D = own.effect.getComputedTiming().duration;
    const part = s.querySelector('.day-body'), seen = +getComputedStyle(part).opacity; // (its notes, the moment it is pressed)
    all.forEach((a) => a.pause());
    const at = [0, .25, .5, .75, 1].map((k) => { all.forEach((a) => { a.currentTime = k * D - (k === 1 ? 1 : 0); }); const m = new DOMMatrix(getComputedStyle(f, '::before').transform); return [end(), Math.round(Math.atan2(m.b, m.a) * 180 / Math.PI)]; });
    all.forEach((a) => a.play());
    const turn = all.find((a) => a.effect.pseudoElement === '::before').effect.getComputedTiming().duration;
    setTimeout(() => done({ D, turn, seen, y0, at, end: end(), H: innerHeight, date: Math.round(s.querySelector('h2').getBoundingClientRect().top - date0) }), D + 300);
  }), name);
  await page.evaluate((n) => document.querySelector(`.sheet.day[data-day="${n}"]`).scrollIntoView(), long);
  await sleep(650);
  const shut = await press(long);
  const ys = shut.at.map(([y]) => y);
  check(shut.y0 > shut.H * 1.5 && ys[0] >= shut.H && ys[0] <= shut.H + 40 && ys.every((y, k) => !k || y < ys[k - 1]) && Math.abs(shut.end - ys[4]) < 2, 'a long day folds from the screen\'s bottom edge, evenly, no jump at the end', JSON.stringify(shut));
  check(shut.seen > .95, 'its notes fade from where they were, not gone at once', JSON.stringify(shut));
  check(shut.at[2][1] < -20 && shut.at[4][1] < -85 && Math.abs(shut.date) < 1, 'its arrow turns while it folds, and its date stays where it was', JSON.stringify(shut));
  const holds = (n) => page.evaluate((n) => { const e = document.querySelector(`.sheet.day[data-day="${n}"] .day-holds`); return getComputedStyle(e).visibility === 'visible' ? e.textContent : ''; }, n);
  check(await holds(long) === '60 notes · 1 reference', 'folded, it says what is in it', await holds(long));
  check(await holds(day(2)) === '', 'an open day doesn\'t');
  write(file, '- just the one now\n');
  await page.evaluate(() => window.leanApp.rescan());
  await sleep(650);
  check(await holds(long) === '1 note · 1 reference', 'its file changed meanwhile: it says so', await holds(long));
  write(file, Array.from({ length: 60 }, (_, k) => `- long day, note ${k}\n`).join(''));
  await page.evaluate(() => window.leanApp.rescan());
  await sleep(650);
  const op = await press(long);
  check(op.at[4][0] >= op.H && op.at[4][0] <= op.H + 40 && op.at[2][0] < op.H && op.end > op.H * 1.5, 'it opens down to the screen\'s bottom edge, then is there whole', JSON.stringify(op));
  const short = await press(day(2));
  // (he asked, Dec 26: a longer day takes slightly longer)
  check(short.D >= 400 && short.D < 470 && shut.D > short.D * 1.25 && shut.D < short.D * 1.7 && op.D > shut.D && Math.abs(shut.turn - shut.D) < 1, 'a longer day takes slightly longer than a short one, and its arrow as long as it', JSON.stringify([short.D, shut.D, shut.turn, op.D]));
  check(await holds(day(2)) === 'no notes · 1 reference', 'a day with nothing written says that', await holds(day(2)));
  const box = await page.evaluate((n) => { const s = document.querySelector(`.sheet.day[data-day="${n}"]`); s.scrollIntoView({ block: 'center' }); const r = s.getBoundingClientRect(); return { x: r.right - 60, y: r.bottom - 12 }; }, day(2));
  await page.mouse.click(box.x, box.y);
  await sleep(850);
  check(await page.evaluate((n) => !document.querySelector(`.sheet.day[data-day="${n}"]`).matches('.shut, .folded'), day(2)), 'a press anywhere on a folded day opens it');
  // (the review of Dec 26) a double press: the second one, on what has just opened there (the + at the top), does nothing
  const two = `Diary/${day(3)}.md`;
  write(two, '- one\n- two\n');
  await page.reload();
  await page.waitForSelector(`.sheet.day[data-day="${day(3)}"] .outline`, { state: 'attached' });
  await sleep(600);
  await press(day(3));
  const low = await page.evaluate((n) => { const s = document.querySelector(`.sheet.day[data-day="${n}"]`); s.scrollIntoView({ block: 'center' }); const r = s.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.bottom - 8 }; }, day(3));
  for (const wait of [120, 1200]) { await page.mouse.click(low.x, low.y); await sleep(wait); }
  check(await page.evaluate((n) => !document.querySelector(`.sheet.day[data-day="${n}"]`).matches('.shut') && !document.querySelector('textarea.ed'), day(3)) && read(two) === '- one\n- two\n', 'a double press on a folded day only opens it: no note is added', JSON.stringify(read(two)));
  // scrolled while a long day opens: all of it is there at once, and the page scrolls only as far as the wheel turned
  await page.evaluate((n) => document.querySelector(`.sheet.day[data-day="${n}"]`).scrollIntoView(), long);
  await sleep(650);
  await press(long);
  await page.mouse.move(700, 500);
  const y0 = await page.evaluate((n) => { const s = document.querySelector(`.sheet.day[data-day="${n}"]`); s.querySelector('.day-fold').click(); return s.getBoundingClientRect().top; }, long);
  for (let k = 0; k < 3; k++) await page.mouse.wheel(0, 100);
  await sleep(1200);
  const y1 = await page.evaluate((n) => document.querySelector(`.sheet.day[data-day="${n}"]`).getBoundingClientRect().top, long);
  check(Math.abs(y1 - y0 + 300) < 40, 'the wheel turned while a long day opens: no jump', JSON.stringify([y0, y1]));
  // and what the screen shows of it goes on opening from where it was: the day after it doesn't leave at once
  await page.evaluate((n) => document.querySelector(`.sheet.day[data-day="${n}"]`).scrollIntoView(), long);
  await press(long);
  const on = await page.evaluate((n) => new Promise((done) => {
    const s = document.querySelector(`.sheet.day[data-day="${n}"]`), next = () => Math.round(s.nextElementSibling.getBoundingClientRect().top);
    s.querySelector('.day-fold').click();
    s.slideAnim.pause(); s.slideAnim.currentTime = 200; s.slideAnim.play();
    const was = next();
    s.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
    const now = next(), whole = s.offsetHeight > innerHeight;
    // pressed again meanwhile: it folds from what shows, the day after it doesn't leave first
    s.querySelector('.day-fold').click();
    const again = next();
    setTimeout(() => { s.querySelector('.day-fold').click(); setTimeout(() => done({ was, now, whole, again, end: next(), H: innerHeight }), 1200); }, 900);
  }), long);
  check(on.whole && on.was < on.H && Math.abs(on.now - on.was) <= 3 && on.end > on.H, 'and it goes on opening smoothly from there', JSON.stringify(on));
  check(Math.abs(on.again - on.now) <= 3, 'pressed again meanwhile, it folds from where it is', JSON.stringify(on));
  // larger text (its pixels aren't the screen's): the day after it is moved along there too
  const big = await page.evaluate((n) => new Promise((done) => {
    const s = document.querySelector(`.sheet.day[data-day="${n}"]`), next = () => Math.round(s.nextElementSibling.getBoundingClientRect().top), body = s.querySelector('.day-body');
    body.style.minHeight = '9000px'; // (a very long day)
    s.closest('.view').style.zoom = '1.4';
    s.scrollIntoView();
    s.querySelector('.day-fold').click();
    setTimeout(() => {
      s.querySelector('.day-fold').click();
      s.slideAnim.pause(); s.slideAnim.currentTime = 200; s.slideAnim.play();
      const was = next();
      document.documentElement.classList.remove('slide-rest'); // (as another day that opened just before does when it ends)
      s.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
      const now = next(), rest = document.querySelectorAll('.slide-rest').length;
      setTimeout(() => { body.style.minHeight = ''; s.closest('.view').style.zoom = ''; done({ was, now, rest, H: innerHeight }); }, 2600);
    }, 900);
  }), long);
  check(big.was < big.H && Math.abs(big.now - big.was) <= 4 && big.rest === 1, 'the same with larger text and a very long day', JSON.stringify(big));
  // one hard turn of the wheel part way: the page goes as far as it turned, not to the days further down
  await page.evaluate((n) => document.querySelector(`.sheet.day[data-day="${n}"]`).scrollIntoView(), long);
  await press(long);
  const top = () => page.evaluate(() => document.querySelector('#main').scrollTop);
  const t0 = await top();
  await page.evaluate((n) => { const s = document.querySelector(`.sheet.day[data-day="${n}"]`); s.querySelector('.day-fold').click(); }, long);
  await sleep(150);
  await page.mouse.wheel(0, 600);
  await sleep(1500);
  check(Math.abs(await top() - t0 - 600) < 5, 'a hard turn of the wheel meanwhile scrolls as far as it turned', `${t0} ${await top()}`);
  check(await page.evaluate((n) => { const s = document.querySelector(`.sheet.day[data-day="${n}"]`); return getComputedStyle(s).clipPath === 'none' && !document.querySelector('.slide-rest'); }, long), 'and nothing is left over');
  // pressed again mid-slide: turned back, a long day still only moves on the screen
  const turned = await page.evaluate((n) => new Promise((done) => {
    const s = document.querySelector(`.sheet.day[data-day="${n}"]`), f = s.querySelector('.day-fold');
    s.scrollIntoView();
    f.click();
    setTimeout(() => { f.click(); const k = s.getAnimations()[0].effect.getKeyframes(); const top = s.getBoundingClientRect().top; setTimeout(() => done({ to: parseFloat(k.at(-1).height) + top, H: innerHeight, shut: s.matches('.shut, .folded') }), 1200); }, 120);
  }), long);
  check(turned.to <= turned.H + 40 && !turned.shut, 'pressed again part way: it turns back, still only on the screen', JSON.stringify(turned));
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}
{
  console.log('7b. on a phone: a tap on the tagged pages\' filter button opens it without the keyboard');
  const { browser, page, errors } = await open({ touch: true, viewport: { width: 390, height: 800 } });
  await go(page, '#/page/Hue');
  await page.waitForSelector('.tagged-sec .ref-f');
  await page.locator('.tagged-sec .ref-f').tap();
  await page.waitForSelector('.tagged-sec .ref-tools:not([hidden])');
  await sleep(750);
  const f = await page.evaluate(() => ({ focused: document.activeElement?.classList.contains('ref-filter') }));
  check(!f.focused, 'the box opens without a cursor (no keyboard over the page)', JSON.stringify(f));
  check(errors.length === 0, 'no errors', errors.join(' | '));
  await browser.close();
}
if (failures()) process.exit(1);
