// The glitch sweep (Dec 28, he asked: "Build the glitch sweep", because he kept finding glitches that every test passed).
// Every look, and one with colours of his own, on a phone and a laptop, does what he does all day on a long page: folds notes, opens
// menus, uses Find, writes, moves notes and moves them in, ticks a to-do, opens Settings, changes pages and tabs, scrolls. Each
// movement is filmed frame by frame (film.mjs), and the film is checked for what no look should ever do, so a new glitch is caught
// without a test of its own:
//   jumps    something is suddenly somewhere else: one step far longer than those before and after it, or there and back in a few
//            frames, or it stops half way and goes on; much of the screen changes in one frame (a list that shuts with no movement);
//            as the page scrolls, a part of it doesn't move along with the rest
//   blinks   something goes away, fades or changes colour, and comes back; or comes, and is gone again
//   unlike   of the notes that open or close together, some of the dots take part and some don't; or a dot is there at once as its
//            drop hands back to it
//   edges    the empty edge of the page changes colour as the page scrolls
//   words    in a glass look, a window's words show while its glass is still see-through (the notes read through them), or while they
//            are pressed flat, or don't move with it
//   left     after opening and closing something, the screen isn't what it was (squares of 8 px, by more than 4 of 255); or it
//            never comes to rest, or changes again half a second after it did
// And its resting screens are compared with pictures he approved (approved/, one file a look and size: each screen shrunk to a dot
// for every 8 px, so that letters drawn a little differently on another machine don't count, but a new tint or a missing part does).
// Allowed, as he asked for them or as they are meant: another page is there at once, after 4 empty frames at most, 7 for Settings (then
// what was on the screen before may be anywhere, what is new may not), and so is what search finds; so are the marks on what Find
// finds, room for one line as he types, and a new look's colours; a glass look swells a fifth too far, at most, and settles, and a
// drop fills the box that is ticked in it (its colours aren't looked at).
// Not seen: glass on its own (its colour is only looked at behind the words of a menu or of search), shifts of 3 px and less,
// marks fainter than a hair line, what lies under glass or a closing menu, a wrong colour on something that then leaves the screen,
// what is there at once in a wrong colour and then turns right (a row as search goes from over it, too), one that isn't in a menu and
// is far out of place in its last two frames, near an edge, a pulse so faint that a square changes by 5 of 255 or less, a flash of the
// page by less than 20 of 255 as another page comes, one of 1 or 2 frames after all came to rest, the colours of a row while others
// pass over it, a note that jumps by 8 px or less as it is let go or is a wrong colour just then, the star that says a page is saved, dropped frames, a real phone's or graphics card's own drawing (its
// keyboard is acted out, keyboard.mjs: the page gets shorter, but no keyboard is drawn), anything later than 0.9 s after all came to rest, and screens and actions not in sweep(). (Next, if it is to do more: Settings' other tabs, the page's own menu.)
// t53_sweep_phone, _phone2, _laptop and _laptop2 run it (the 2s: the looks the others leave), 3 to 4 minutes each.
//   A look was changed on purpose: SWEEP=thatlook SWEEP_APPROVE=1 dev/ui-tests/run.sh t53_sweep_{phone,phone2,laptop,laptop2} makes its
//   pictures again (full size in $UI_TEST_DIR/shots). Look at the full-size ones and have them reviewed. (He approved them all on Dec 28, and asked not to be asked about each.)
//   SWEEP=dew,calm does only those looks. A fault: the frames around it are in $UI_TEST_DIR/shots.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { check, failures, DIR, SHOTS, BASE } from './lib.mjs';
import { studio, pixels, pngOf, STALLED, FRAME } from './film.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), APPROVED = HERE + '/approved', APPROVE = !!process.env.SWEEP_APPROVE, size = process.env.SWEEP_SIZE; // 'phone' or 'laptop'

// ---- the made-up notes: a long page, a page to go to, and three days
function notes(vault) {
  fs.mkdirSync(vault + '/logseq/looks'); // (the sample's folder for thinky's own things has that name)
  fs.writeFileSync(vault + '/logseq/looks/plum.txt', 'name: Plum\nkind: day\nbackground: #FFF6F9\nmenu: #F7E1EA\nwords: #3A1730\nfaint words: #7F5870\nlines: #E9CBD8\nbuttons: #A3195B\nlinks: #6A1B9A\ntags: #EBD9F5\ntag words: #4F1C75\nhighlight: #FFE08A\n');
  const write = (rel, text) => fs.writeFileSync(`${vault}/${rel}`, text);
  fs.rmSync(vault + '/Diary', { recursive: true }); fs.mkdirSync(vault + '/Diary'); // (the sample's days are around the real today; the films' day is film.mjs DAY)
  write('Diary/June 17th, 2026.md', '- Reading [[The Patient Baker]] #reading\n\t- cold-proving is the key idea\n\t- a second sub-note\n- TODO email Rosa about the spice order\n- DONE submit market order\n');
  write('Diary/June 16th, 2026.md', '- Walked to the bakery\n- LATER read ==Bramble== on jars\n');
  for (let d = 1; d < 28; d++) write(`Diary/May ${d}${d % 10 === 1 && d !== 11 ? 'st' : d % 10 === 2 && d !== 12 ? 'nd' : d % 10 === 3 && d !== 13 ? 'rd' : 'th'}, 2026.md`, `- a day in May\n\t- with a note under it, ${d}\n- and another\n`);
  write('Diary/June 11th, 2026.md', Array.from({ length: 30 }, (_, i) => `- an older line, number ${i + 1}\n`).join(''));
  const deep = (i) => (i % 8 === 3 ? `\t\t- one level down, under ${i + 1}\n\t\t\t- and one more, under ${i + 1}\n` : i % 8 === 6 ? `\t  collapsed:: true\n\t\t- tucked away, under ${i + 1}\n` : '');
  write('pages/Long list.md', `- a parent with a long list\n${Array.from({ length: 24 }, (_, i) => `\t- plain row number ${i + 1}\n${deep(i)}`).join('')}- the note after it\n${Array.from({ length: 30 }, (_, i) => `- further on, line ${i + 1}\n`).join('')}`);
}

// ---- what is on the screen in one frame (runs in the page)
const look = () => {
  const w = /** @type {any} */ (window), out = [], same = {}, W = innerWidth, H = w.tall ??= innerHeight; // (H: with what is under a phone's keyboard)

  w.ids ??= new WeakMap(); w.nextId ??= 1;
  const kids = new Set(), left = (b) => b.querySelector('.bul').getBoundingClientRect().left; // (the notes under the one whose arrow was pressed: further in than it, down to the next that isn't)
  const above = w.pressed?.matches('.blk > .fold') ? [...document.querySelectorAll('.blk')].find((b) => b.textContent === w.pressed.parentElement.textContent) : null; // (it is drawn anew as it folds)
  for (let b = above?.nextElementSibling; b?.matches('.blk') && (/** @type {HTMLElement} */ (b).hidden || left(b) > left(above) + 1); b = b.nextElementSibling) kids.add(b);
  const known = new Map(), solid = (e) => { if (!e) return 1; let o = known.get(e); if (o === undefined) known.set(e, o = +getComputedStyle(e).opacity * solid(e.parentElement)); return o; }; // (how see-through it is, with all it is in)
  // what floats over the page (menus, bars, glass, the rows held at the top with their soft edge), but not what covers all of it to dim it: a thing under or beside one isn't looked at for its colour
  const all = [...document.body.querySelectorAll('*')], over = all.filter((e) => getComputedStyle(e).position === 'fixed' || e.matches('.pop, .pins-in')).map((e) => /** @type {const} */ ([e, e.getBoundingClientRect()])).filter(([, o]) => o.width && o.height && (o.width < W || o.height < H));
  // (a menu on its way out is a copy that can't be looked into: it covers what the menu did, and a little more)
  if (!document.querySelector('.fade-host')) w.over = over.map(([e, o]) => /** @type {const} */ ([e, o]));
  else for (const [e, o] of w.over ?? []) if (!e.isConnected || !e.getClientRects().length) over.push([e, new DOMRect(o.x - 24, o.y - 24, o.width + 48, o.height + 48)]);
  const drawer = document.body.matches('.lq-drawer'); // (a glass look's side menu takes the bar's own glass with it as it goes: the bar's icons lie on glass one frame, on the dimmed page the next)
  const unpainted = (c) => c.opacity === '0' || (c.backgroundImage === 'none' && /, 0\)$/.test(c.backgroundColor)); // (its place is empty: a drop stands in for it)
  const rows = [...document.querySelectorAll('.blk > .bc, .blk > .ed')].map((e) => /** @type {const} */ ([e, e.getBoundingClientRect()])).filter(([, o]) => o.height && o.bottom > 0 && o.top < H); // (one that moves passes over others: their colours aren't looked at then)
  for (const el of all) {
    const row = el.closest('.blk')?.querySelector(':scope > .bc, :scope > .ed'), words = [...el.childNodes].some((c) => c.nodeType === 3 && /** @type {Text} */ (c).data.trim()), dot = el.matches('.bul');
    if (!words && !dot && !el.matches('svg, img, .fold, input[type="checkbox"], textarea, .pop, .search-box, .sb-glass, #topbar, .pins-in')) continue; // (what he sees as one thing: words, a mark, a picture)
    if (el.parentElement?.closest('svg')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 3 || r.height < 3 || r.bottom <= 0 || r.right <= 0 || r.top >= H || r.left >= W) continue;
    const list = el.closest('.results')?.getBoundingClientRect(); if (list && (r.top >= list.bottom || r.bottom <= list.top)) continue; // (scrolled out of its list)
    // its name: its words, as a redrawn note is a new element with the same words; a mark's own number if it has none
    const text = (words ? el.textContent : el.matches('textarea') ? 'the box written in' : dot || el.closest('.blk') ? el.closest('.blk')?.textContent ?? '' : el.closest('#findbar button')?.getAttribute('aria-label') ?? '').trim().slice(0, 40);
    if (!text && !w.ids.has(el)) w.ids.set(el, w.nextId++);
    let name = `${el.closest('.pop, #ac, .search-box, #findbar') ? 'menu ' : el.closest('.pins') ? 'pinned ' : el.closest('#topbar, #histbar') ? 'bar ' : el.closest('#recent') ? 'recent ' : ''}${dot ? 'dot' : el.tagName.toLowerCase()} “${text || w.ids.get(el)}”`;
    same[name] = (same[name] ?? 0) + 1; if (same[name] > 1) name += ` (${same[name]})`;
    const shown = getComputedStyle(el).visibility === 'hidden' ? 0 : solid(el);
    const clear = !(row && rows.some(([e, o]) => e !== row && r.bottom > o.top + 3 && r.top < o.bottom - 3 && r.right > o.left && r.x < o.right)) && !(drawer && el.closest('#topbar')) && r.x >= 0 && r.y >= 0 && r.right <= W && r.bottom <= innerHeight && !over.some(([e, o]) => !e.contains(el) && !(e.closest('.lq') && el.closest('.pop, .search-box')) && r.right > o.left - 16 && r.x < o.right + 16 && r.bottom > o.top - 16 && r.y < o.bottom + 16)
      && [r.y + 1, r.bottom - 1].every((y) => { const top = document.elementFromPoint(r.x + r.width / 2, y); return !!top && (el.contains(top) || (top.contains(el) && top.clientHeight < 80)); }); // (80: its own button or row, not the page behind it where it is cut off)
    let c = r; // (where its colour is looked at: a row is as wide as the page, its words aren't)
    if (words) { const g = document.createRange(); g.selectNodeContents(el); const box = el.querySelector(':scope > .todo'); if (box) g.setStartAfter(box); const t = g.getBoundingClientRect(); if (t.width > 2 && t.height > 2 && t.width < r.width) c = t; }
    out.push([name, r.x, r.y, r.width, r.height, shown, clear, dot && unpainted(getComputedStyle(el, '::after')), !!w.pressed?.contains(el), dot && kids.has(el.closest('.blk')), !!el.closest('#topbar, #histbar, .pins'), c.x, c.y, c.right, c.bottom]);
  }
  return out;
};

// ---- reading the films
/** The mean colour of a part of a picture. */
const mean = ({ w, h, n, px }, x0, y0, x1, y1) => {
  x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0)); x1 = Math.min(w, Math.round(x1)); y1 = Math.min(h, Math.round(y1));
  const sum = [0, 0, 0], many = (x1 - x0) * (y1 - y0);
  if (x1 <= x0 || y1 <= y0) return null;
  for (let y = y0; y < y1; y++) for (let k = (y * w + x0) * n, e = (y * w + x1) * n; k < e; k += n) { sum[0] += px[k]; sum[1] += px[k + 1]; sum[2] += px[k + 2]; }
  return sum.map((v) => v / many);
};
/** How far a row of numbers goes away and comes back again, and when: [how far, at]. (0 for one that only goes one way.) */
const outAndBack = (v) => {
  let far = 0, at = 0;
  for (const sign of [1, -1]) {
    const a = v.map((x) => x * sign), after = a.slice();
    for (let i = a.length - 2; i >= 0; i--) after[i] = Math.min(after[i], after[i + 1]);
    let before = Infinity;
    a.forEach((x, i) => { before = Math.min(before, x); const d = Math.min(x - before, x - after[i]); if (d > far) { far = d; at = i; } });
  }
  return [far, at];
};
/** The mean colour of every square of 8 px of a picture: { w, h: how many beside and below each other, v: red, green and blue of each }. */
const squares = (p) => {
  if (p.squares) return p.squares;
  const w = Math.ceil(p.w / 8), h = Math.ceil(p.h / 8), v = new Float32Array(w * h * 3), { n, px } = p;
  for (let y = 0; y < p.h; y++) for (let x = 0, k = y * p.w * n; x < p.w; x++, k += n) { const at = ((y >> 3) * w + (x >> 3)) * 3; v[at] += px[k]; v[at + 1] += px[k + 1]; v[at + 2] += px[k + 2]; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const many = Math.min(8, p.w - x * 8) * Math.min(8, p.h - y * 8); for (let c = 0; c < 3; c++) v[(y * w + x) * 3 + c] /= many; }
  return (p.squares = { w, h, v });
};
/** How far square k of a is from square l of b, of 255. */
const apart = (a, k, b, l) => Math.max(Math.abs(a.v[k * 3] - b.v[l * 3]), Math.abs(a.v[k * 3 + 1] - b.v[l * 3 + 1]), Math.abs(a.v[k * 3 + 2] - b.v[l * 3 + 2]));

/** The parts of the screen that differ between two pictures of it. (Not pixel by pixel: the browser may draw a letter's edge a
 *  quarter of a pixel off when it draws it again.) */
const differ = (p, q, by = 4) => {
  const a = squares(p), b = squares(q), off = [];
  for (let k = 0; k < a.w * a.h; k++) if (apart(a, k, b, k) > by) off.push(`${k % a.w * 8},${Math.floor(k / a.w) * 8}`);
  return off.length ? `${off.length} places differ: ${off.slice(0, 4).join(' ')}` : '';
};

/** How much of the screen changes from one picture to the next, in squares: one that changes by 32 of 255 or more is a whole one. */
const changed = (p, q) => {
  const a = squares(p), b = squares(q); let sum = 0; // (not where a phone's keyboard comes or goes: that part isn't thinky's)
  for (let k = 0; k < a.w * Math.floor(Math.min(p.low, q.low) / 8); k++) { const d = apart(a, k, b, k); if (d > 1) sum += Math.min(32, d) / 32; }
  return Math.round(sum);
};

/** How many squares of the page, right of x0 and between y0 and y1, are not what they were, moved by as much as it was scrolled (a multiple of 8). */
const torn = (p, q, by, x0, y0, y1) => {
  const a = squares(p), b = squares(q), up = by / 8; let many = 0;
  for (let y = Math.ceil(y0 / 8) + Math.max(0, -up); y < Math.floor(y1 / 8) - Math.max(0, up); y++) for (let x = Math.ceil(x0 / 8); x < a.w; x++) if (apart(a, (y + up) * a.w + x, b, y * a.w + x) > 6) many++;
  return many;
};

/** The faults in a film: [words, frame]. again: a movement turned back on purpose; scrolls: the page was scrolled in it. */
function faults(frames, { dims, swaps, settles, again, scrolls, glass, page, atOnce, grows, bar, folds, worn, typed, release = 0, hand, asks = 1, mark = 60 }) { // (release: the frame in which the finger or the mouse lets go of the note hand: what it did before and after are two movements; mark: how much of the screen a note's mark may cover at once; bar: Find's bar, or a row of it, comes or goes; atOnce: it marks notes, and a mark is there at once; page: another page is there at once, his rule)
  const out = [], names = new Set(frames.flatMap((f) => [...f.things.keys()])), rows = [1, 2].map((n) => frames[0].things.get(`div “plain row number ${n + 5}”`)?.y), line = rows[1] - rows[0]; // (typed: a line comes or goes, and those below make room at once)
  for (const name of names) {
    const parts = []; let on = null; // (while it is on the screen: usually one part)
    frames.forEach((f, i) => { const e = f.things.get(name); if (i === release && hand && name.includes(hand)) on = null; if (e && e.shown > .02) { if (!on) parts.push(on = { from: i, e: [] }); on.e.push(e); } else on = null; });
    const inside = (r) => r.y > 0 && r.y + r.h < frames[0].h && r.x > 0; // (not one that went out of the screen and came in again)
    const filled = glass && (name.startsWith('input') || (swaps && /^menu (div|i) “\d+”$/.test(name))), // (swaps: one list's words go from the glass, the next one's come: its mean colour does too)
      inHand = hand && name.includes(hand), held = parts[0]?.e[0].held, going = scrolls && !held; // (what is scrolled is looked at as a whole, below)
    parts.forEach((b, k) => { const a = parts[k - 1]; if (a && b.from > a.from + a.e.length && !again && !going && !(name.startsWith('recent') && page && Math.abs(a.e.at(-1).y - b.e[0].y) > 3) && inside(a.e.at(-1)) && inside(b.e[0])) out.push([`blinks: ${name} goes away and comes back`, b.from]); });
    const outer = (r, s, side) => !inside(r) || r[side] < 1.5 * Math.abs(s) || (side === 'y' && r.y + r.h > frames[0].h - 1.5 * Math.abs(s)); // (that near the edge, for its speed)
    const came = (r, s, next, side) => outer(r, s, side) && (again || (next * s > 0 && Math.abs(next) > Math.abs(s) / 5)), goes = (r, s, side) => outer(r, s, side) && !name.startsWith('menu'); // (it may have come from outside the screen: then it is still on its way; or it leaves. No menu does)
    if (parts.length === 1 && parts[0].from && !(inHand && parts[0].from < release) && parts[0].from + parts[0].e.length < frames.length && !again && !scrolls && inside(parts[0].e[0]) && inside(parts[0].e.at(-1)) && parts[0].e.some((r) => r.shown > .3)) out.push([`blinks: ${name} comes, and is gone again`, parts[0].from]);
    for (const { from, e } of parts) {
      if (bar && name.startsWith('menu') && (from || e.length < frames.length) && (e.every((r) => r.shown > .9 && Math.abs(r.y - e[0].y) < 3) || (e.some((r) => r.shown < .9) && Math.max(from ? e[0].shown : 0, from + e.length < frames.length ? e.at(-1).shown : 0) > .3))) out.push([`jumps: ${name} is there, or gone, at once`, from || e.length]);
      if (bar && name.startsWith('pinned div')) for (const [i, r] of [[from, e[0]], [from + e.length - 1, e.at(-1)]]) { // (a row that starts to be held, or is let go, lies about on its note, within a line, or its note is out of sight, or under them)
        const note = i && i < frames.length - 1 && frames[i].things.get(name.slice(7)), held = [...frames[i].things].filter(([n]) => n.startsWith('pinned div')).map(([, h]) => h.y);
        if (note && note.y > frames[i].shows && !(note.y > Math.min(...held) - 3 && note.y < Math.max(...held) + 28) && Math.abs(note.y - r.y) > 28) out.push([`jumps: ${name} is held ${Math.round(r.y - note.y)} px from its note`, i]);
      }
      if (!going) for (const side of ['x', 'y']) for (let i = 1; i < e.length; i++) { // whatever is going on: somewhere else for a frame or a few
        const d = e[i][side] - e[i - 1][side], k = [1, 2, 3, 4].find((k) => i + k < e.length && Math.abs(e[i + k][side] - e[i - 1][side]) < 1);
        if (k && Math.abs(d) > 3 && [i - 2, i - 3].every((j) => j < 0 || Math.abs(e[j][side] - e[i - 1][side]) < 1)) { out.push([`jumps: ${name}, ${Math.round(d)} px ${side === 'x' ? 'sideways' : 'down'} for ${k} frame${k > 1 ? 's' : ''}`, from + i]); break; }
      }
      if (!going && !(page && !from && (worn || !name.startsWith('recent'))) && !(scrolls && name.startsWith('pinned'))) for (const side of ['x', 'y']) { // (another page: what was there before it may go anywhere)
        const v = e.map((r) => r[side]), step = v.slice(1).map((n, i) => n - v[i]);
        step.forEach((s, i) => { // (before the film and after it, and before it is there: still. Off the screen: not known. The step that undoes this one doesn't make it any smoother)
          const near = Math.max(...[i - 2, i - 1, i + 1, i + 2].map((k) => (k in step ? (Math.abs(step[k] + s) < 1 ? 0 : Math.abs(step[k])) : (k < 0 ? (!i || again) && from && came(e[0], s, step[1], side) : from + e.length < frames.length && goes(e.at(-1), s, side)) ? Infinity : 0)));
          const keys = frames[from + i + 1].low - frames[from + i].low; // (what stands on the page's lower edge goes up and down with the keyboard)
          if (Math.abs(s) > 3 + 2.2 * near && !(keys && side === 'y' && Math.abs(s - keys) < 2) && !(typed && side === 'y' && Math.abs(Math.abs(s) - line) < 2)) out.push([`jumps: ${name}, ${Math.round(s)} px ${side === 'x' ? 'sideways' : 'down'} in one frame`, from + i + 1]);
        });
        const stop = step.findIndex((s, i) => Math.abs(s) > 3 && [1, 2, 3].every((k) => Math.abs(step[i + k]) < .3) && Math.abs(step.slice(i + 1).find((n) => Math.abs(n) >= .3)) > 3);
        if (stop >= 0 && !again && !typed) out.push([`jumps: ${name} stops half way, and goes on`, from + stop + 1]);
        const [far, at] = outAndBack(v);
        if (far > 3 + (glass ? .2 * Math.abs(v.at(-1) - v[0]) : 0) && !again) out.push([`jumps: ${name} goes ${Math.round(far)} px ${side === 'x' ? 'sideways' : 'up or down'} and back`, from + at]);
      }
      // its colour is at once further off than before and after, whatever else goes on (the page brightens as search goes, say)
      if (!again && !scrolls && !filled && !worn && !e.some((r) => r.out || r.pressed)) for (const c of [0, 1, 2]) {
        const v = e.filter((r) => r.colour).map((r) => r.colour[c]), [far, at] = outAndBack(v), step = v.slice(1).map((x, i) => Math.abs(x - v[i]));
        if (far > (e[0].w * e[0].h < 100 ? 30 : page || atOnce || e[0].w * e[0].h < 400 ? 20 : name === 'the whole screen' ? 4 : 8) && [step.slice(0, at), step.slice(at)].every((s) => Math.max(...s) > .7 * far)) { out.push([`blinks: ${name} is another colour by ${far.toFixed(1)} for a while`, from + at]); break; }
      }
      const [fade, at] = outAndBack(e.map((r) => r.shown));
      if (fade > .1 && !again && !going && !e.some((r) => r.pressed)) out.push([`blinks: ${name} fades and comes back`, from + at]);
      // its colour, steady, is suddenly another one and soon what it was again, or the other way round. (Gliding there and back is
      // no blink: the page dims, then glass slides over it. A dot that a drop stands in for isn't there to look at)
      if (!again && !scrolls && !filled && !(worn && name !== 'the whole screen') && !e.some((r) => r.out || r.pressed)) for (const [way, c] of [1, -1].flatMap((d) => [0, 1, 2].map((c) => /** @type {const} */ ([d, c])))) {
        const r = way > 0 ? e : e.toReversed(), v = r.map((x) => (x.colour ? x.colour[c] : NaN)), size = r[0].size ?? r[0].w * r[0].h;
        const k = v.findIndex((x, i) => {
          if (!i) return false;
          const s = Math.abs(x - v[i - 1]), still = ['x', 'y', 'w'].every((d) => Math.abs(r[i][d] - r[i - 1][d]) < .05 && Math.abs(r[i][d] - (r[i + 1] ?? r[i])[d]) < .05), first = way > 0 ? from === 0 : from + e.length === frames.length; // (first: before the film it was at rest)
          return i > (first ? 0 : 3) && s > (name === 'the whole screen' && (page || atOnce) ? 20 : size < 400 ? 15 : still ? 4 : 12) && Math.abs(v[i - 1] - v[Math.max(0, i - 4)]) < s / 4
            && v.slice(i + 1).some((y, j) => [y, v[i + j + 5]].every((u) => Math.abs(u - v[i - 1]) < s / (page ? 3 : 10))); // (and stays so. Another page: about what it was)
        });
        if (k >= 0) { out.push([`blinks: ${name} changes colour by ${Math.abs(v[k] - v[k - 1]).toFixed(1)} at once, and back (${v.slice(Math.max(0, k - 3), k + 12).map((n) => Math.round(n)).join(' ')})`, from + (way > 0 ? k : e.length - 1 - k)]); break; }
      }
    }
  }
  if (hand) { // as it is let go it goes on from where the hand had it: the note itself, or the one drawn under the mouse
    const at = (i) => [...frames[i].things].filter(([n]) => !/^(dot|svg|button)/.test(n) && n.includes(hand)).map(([, r]) => r), [now] = at(release), was = at(release - 1);
    const far = now ? Math.min(...was.map((r) => Math.max(Math.abs(r.x - now.x), Math.abs(r.y - now.y)))) : Infinity;
    if (far > 8) out.push([`jumps: ${hand} is ${Math.round(far)} px from where it was held, as it is let go`, release]);
    const a = at(0)[0], b = at(frames.length - 1)[0];
    if (!a || !b || Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) < 10) out.push([`unlike: ${hand} is where it was: nothing moved`, 0]);
  }
  // the dots of the notes that open or close together (on the screen in the film's first or last frame)
  const dots = [...names].filter((n) => [frames[0], frames.at(-1)].some((f) => f.things.get(n)?.kid) || frames.some((f) => f.things.get(n)?.kid) && [frames[0], frames.at(-1)].some((f) => f.things.has(n))), took = dots.filter((n) => frames.some((f) => f.things.get(n)?.out));
  if (dots.length > 2 && took.length < dots.length && (took.length || (folds && glass)) && !again) out.push([`unlike: only ${took.length} of ${dots.length} dots take part`, 2]);
  // a drop hands back to its dot: the spot looks the same before and after
  for (const n of dots) for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1].things.get(n), b = frames[i].things.get(n), d = a?.spot && b?.spot && a.out !== b.out && a.shown > .9 && b.shown > .9 ? Math.max(...a.spot.map((v, c) => Math.abs(v - b.spot[c]))) : 0;
    if (d > 15) { out.push([`unlike: ${n} is there at once, or gone, as a drop takes over`, i]); break; }
  }
  if (page) { // another page is there at once: not after a while of nothing (each time it asks its server for something takes the films 3 frames; asks: how often)
    const many = frames.map((f) => [...f.things.values()].filter((r) => !r.held && r.shown > .5).length), least = Math.min(many[0], many.at(-1)) / 2, empty = many.filter((n) => n < least).length;
    if (empty > 1 + 3 * asks) out.push([`blinks: the page is empty for ${empty} frames`, many.findIndex((n) => n < least)]);
  }
  if (!scrolls && !page && !atOnce) { // a whole part of the screen changes in one frame, and hardly before or after: something moved by nothing at all
    const c = frames.map((f) => f.changed ?? 0), near = (i) => Math.max(0, ...c.slice(Math.max(0, i - 6), i), ...c.slice(i + 1, i + 7));
    const settling = (i) => [...frames[i].things].filter(([n, r]) => { const w = frames[i - 1]?.things.get(n), d = w ? Math.abs(r.x - w.x) + Math.abs(r.y - w.y) : 0; return d > .01 && d < 3; }).length > 2; // (a spring comes to rest a pixel at a time, some frames apart)
    const i = c.findIndex((n, i) => n > mark + 2.2 * near(i) && !settling(i));
    if (i >= 0) out.push([`jumps: ${c[i]} places on the screen change in one frame, hardly any just before and after`, i]);
  }
  if (grows) { // a menu comes and goes in some way: grown, slid, faded or poured
    const c = frames.filter((f) => f.changed).length;
    if (c < 4) out.push([`jumps: it is there, or gone, in ${c} frame${c === 1 ? '' : 's'}`, 1]);
  }
  if (glass && grows) { // the glass first, then its words, in their own shape
    const end = frames.at(-1).things, words = [...names].filter((n) => /^menu (?!(div|i) “\d+”|svg)/.test(n) && end.has(n));
    for (const [i, f] of frames.entries()) {
      const box = [...f.things].findLast(([n]) => /^menu (div|i) “\d+”$/.test(n))?.[1], bad = box && words.find((n) => {
        const w = f.things.get(n), e = end.get(n);
        return w && w.shown > .2 && ((box.shown < .9 && w.shown > .5 * box.shown) || (w.h / w.w) / (e.h / e.w) < .75);
      });
      if (bad) { out.push([`words: ${bad} shows ${box.shown < .9 ? 'with the notes behind it' : 'pressed flat'}`, i]); break; }
    }
    if (!swaps) for (const [i, f] of frames.entries()) { // (he saw two things, a pane and then its words, Dec 30: they are one, and stay where they are in it)
      const glassOf = (t) => [...t].findLast(([n]) => /^menu (div|i) “\d+”$/.test(n))?.[1], box = glassOf(f.things), last = glassOf(end);
      const bad = box && last && words.find((n) => { const w = f.things.get(n), e = end.get(n); return w && w.shown > .1 && ['x', 'y'].some((k, j) => Math.abs((w[k] - box[k]) / box[j ? 'h' : 'w'] - (e[k] - last[k]) / last[j ? 'h' : 'w']) > .02); });
      if (bad) { out.push([`words: ${bad} doesn't move with its window`, i]); break; }
    }
  }
  if (settles) { // (glass looks) his phone showed what these films did, and no check said (Dec 30): the last of the bounce
    const last = frames.findLastIndex((f) => f.changed);
    if (last > 45) out.push([`blinks: something changes ${last * FRAME} ms after it was pressed, long after the window lies still`, last]);
  }
  if (dims) { // one dimming takes over from another: the page beside them only goes the one way
    const [far, at] = [0, 1, 2].map((c) => outAndBack(frames.map((f) => f.beside[c]))).sort((a, b) => b[0] - a[0])[0];
    if (far > 3) out.push([`blinks: the page behind is another colour by ${far.toFixed(1)} for a while`, at]);
  }
  if (scrolls) { // what is scrolled moves as one
    const i = frames.findIndex((f) => f.torn > 12);
    if (i >= 0) out.push([`jumps: ${frames[i].torn} places on the page don't move along as it scrolls`, i]);
  }
  if (scrolls) { // the empty edge of the page, in blocks of 8 px
    const [a, ...rest] = frames.map((f) => f.edge);
    let far = 0, at = 0, y = 0;
    rest.forEach((e, i) => e.forEach((m, k) => m.forEach((v, c) => { const d = Math.abs(v - a[k][c]); if (d > far) { far = d; at = i + 1; y = k * 8; } })));
    if (far > 5) out.push([`edges: the empty edge of the page changes colour by ${far.toFixed(1)} at ${y} px from the top`, at]);
  }
  return out;
}

/** Films made up here, one with each fault and one without: each is found, and nothing else. */
function selfCheck() {
  const film = (change, how = {}, start = {}) => {
    const row = { x: 20, y: 100, w: 200, h: 20, shown: 1, out: false, pressed: false, kid: false, colour: [200, 200, 200] };
    return [...new Set(faults(Array.from({ length: 40 }, (_, i) => { const dots = [1, 2, 3].map((n) => [`dot ${n}`, { ...row, w: 8, h: 8, kid: true, out: i > 3 && i < 20 && !(start.few && n === 3) }]); return { h: 700, changed: change(i).changed, things: new Map([['a', { ...row, ...('gone' in change(i) ? {} : change(i)) }], ...(change(i).gone ? [] : [['b', { ...row, ...('gone' in change(i) ? change(i) : {}) }]]), ...dots, ...(change(i).menu ? [['menu div “7”', { ...row, shown: change(i).menu[0] }], ['menu li “words”', { ...row, shown: change(i).menu[1], h: change(i).menu[2] }]] : [])]), edge: [change(i).edge ?? [255, 255, 255]], beside: change(i).beside }; }), how).map(([w]) => w.split(':')[0]))].join();
  };
  const glide = (i) => 100 + 300 * (1 - Math.cos(Math.PI * Math.min(1, i / 25))) / 2;
  for (const [what, got, want] of [
    ['a row that glides, and dims as it goes', film((i) => ({ y: glide(i), shown: Math.max(.3, 1 - i / 30), colour: [200 - Math.min(50, 2 * i), 200, 200] })), ''],
    ['a row that is suddenly further down', film((i) => ({ y: i < 9 ? 100 : 148 })), 'jumps'],
    ['one that jumps on its way', film((i) => ({ y: glide(i) + (i === 12 ? 60 : 0) })), 'jumps'],
    ['one that is 12 px off for a frame, in a look that bounces', film((i) => ({ y: glide(i) + (i === 30 ? 12 : 0) }), { glass: true }), 'jumps'],
    ['one that goes too far and comes back', film((i) => ({ y: 100 + 20 * Math.sin(Math.PI * i / 39) })), 'jumps'],
    ['one that is gone for two frames', film((i) => ({ gone: i === 9 || i === 10 })), 'blinks'],
    ['one that is another colour for four frames', film((i) => ({ colour: [i > 8 && i < 13 ? 176 : 200, 200, 200] })), 'blinks'],
    ['one that is another colour for three frames, while the page brightens', film((i) => ({ colour: [i > 1 && i < 5 ? 120 : Math.min(230, 200 + 4 * i), 200, 200] })), 'blinks'],
    ['one that is another colour for half a second', film((i) => ({ colour: [i > 5 && i < 34 ? 176 : 200, 200, 200] })), 'blinks'],
    ['one that comes for three frames', film((i) => ({ gone: i < 9 || i > 11 })), 'blinks'],
    ['one that is out of place for its first two frames', film((i) => ({ gone: i < 9, y: i < 11 ? 320 : 200 })), 'jumps'],
    ['one that is in the corner for its first two frames', film((i) => ({ gone: i < 9, x: i < 11 ? 5 : 420, y: i < 11 ? 5 : 300 })), 'jumps'],
    ['one that comes in from below, fast', film((i) => ({ gone: i < 9, y: 300 + 350 * .7 ** (i - 9) })), ''],
    ['one that stops half way and goes on', film((i) => ({ y: glide(i < 12 ? i : i < 20 ? 12 : i - 8) })), 'jumps'],
    ['one that fades out and in', film((i) => ({ shown: 1 - Math.sin(Math.PI * i / 39) })), 'blinks'],
    ['a list shut with no movement', film((i) => ({ changed: i === 5 ? 900 : 0 })), 'jumps'],
    ['two of three dots taking part', film(() => ({}), {}, { few: true }), 'unlike'],
    ['a menu whose glass comes first, then its words', film((i) => ({ changed: 9, menu: [Math.min(1, i / 8), Math.max(0, Math.min(1, (i - 8) / 10)), 20] }), { glass: true, grows: true }), ''],
    ['a menu that fades in, words and all', film((i) => ({ changed: 9, menu: [Math.min(1, i / 20), Math.min(1, i / 20), 20] }), { glass: true, grows: true }), 'words'],
    ['a menu whose words are pressed flat at first', film((i) => ({ changed: 9, menu: [1, 1, Math.min(20, 8 + i)] }), { glass: true, grows: true }), 'words'],
    ['one dimming that takes over from another', film((i) => ({ beside: [Math.min(214, 205 + i), 200, 200] }), { dims: true }), ''],
    ['two dimmings that add up for a while', film((i) => ({ beside: [i < 8 ? 205 - i : Math.min(214, 190 + i), 200, 200] }), { dims: true }), 'blinks'],
    ['the page\'s edge changing colour as it scrolls', film((i) => ({ edge: [i > 9 ? 245 : 255, 255, 255] }), { scrolls: true }), 'edges'],
  ]) check(got === want, `the checks themselves: ${what}`, `found “${got}”, not “${want}”`);
}

// ---- one look at one size
async function sweep(st, id) {
  const phone = size === 'phone', name = `${id}, ${size}`, screens = [];
  const p = await st.open({ look: id, phone, hash: '#/page/Long%20list' });
  // looks at the page once in every frame, after everything has moved and before it is painted (a change of size is told then):
  // asked between two frames, the page would sometimes answer with what the next one will be
  await p.ev(`() => {
    const s = new CSSStyleSheet(); s.replaceSync('* { caret-color: transparent !important; } .saved-mark::before { animation: none !important; } .path { color: transparent !important; height: 2.4em; overflow: hidden; }'); document.adoptedStyleSheets.push(s); // (the caret blinks for ever; the star that says a page is saved comes when the saving is done; the folder's place is another one on each machine)
    const look = ${look}, probe = document.documentElement.appendChild(document.createElement('div'));
    probe.style.cssText = 'position: fixed; left: 0; top: 0; height: 0; width: 1px; visibility: hidden';
    new ResizeObserver(() => { if (window.filming) window.seen = { things: look(), edge: ((m) => Math.max(m.top + (parseFloat(getComputedStyle(document.querySelector('#main')).getPropertyValue('--cut')) || 0), ...[...document.querySelectorAll('#topbar, #findbar')].filter(() => innerWidth <= 860).map((e) => e.getBoundingClientRect().bottom)))(document.querySelector('#main').getBoundingClientRect()), left: document.querySelector('#main').getBoundingClientRect().left, top: Math.max(...[...document.querySelectorAll('#topbar, #histbar, .pins-in')].map((e) => e.getBoundingClientRect().bottom)), scroll: (document.querySelector('#main').scrollHeight > document.querySelector('#main').clientHeight + 1 ? document.querySelector('#main') : document.scrollingElement).scrollTop }; }).observe(probe);
    const tick = () => { if (window.filming) probe.style.width = (probe.offsetWidth % 2) + 1 + 'px'; requestAnimationFrame(tick); }; tick();
  }`);
  if (id.startsWith('own-')) await p.ev((l) => /** @type {any} */ (window).leanApp.setSkin(l), id); // (not known before the folder is open)
  await p.run(4700); // (Starling's light runs in as a page opens, 3 s, and then drifts to its place, 1.5 s)
  const glass = await p.ev(() => getComputedStyle(document.documentElement).getPropertyValue('--liquid').trim() === '1'); // (the glass looks swell a little too far and settle: he asked, Dec 26)
  const at = (q) => p.ev((q) => { const r = [...document.querySelectorAll(q)].find((x) => x.getClientRects().length).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, q);
  const mouse = (type, x, y) => p.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
  const touch = (type, touchPoints) => p.send('Input.dispatchTouchEvent', { type, touchPoints });
  /** A finger or the mouse on what q finds (or a place). Not waited for: the page answers in its next frame. */
  const press = async (q) => {
    const [x, y] = typeof q === 'string' ? await at(q) : q;
    await p.ev((x, y) => { /** @type {any} */ (window).pressed = document.elementFromPoint(x, y)?.closest('button, a'); }, x, y); // (it shows that it is pressed: no blink)
    if (phone) { touch('touchStart', [{ x, y }]); touch('touchEnd', []); } else for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) mouse(type, x, y);
  };
  const key = async (k, code, text, modifiers = 0) => { for (const type of ['keyDown', 'keyUp']) p.send('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: code, modifiers, ...(text && type === 'keyDown' ? { text } : {}) }); };
  const escape = () => key('Escape', 27);
  const rest = async () => { if (!phone) mouse('mouseMoved', 1170, 400); await p.run(900); }; // (the mouse out of the way: what it lies on looks different)
  const scrolled = (y) => p.ev((ph, y) => { (ph ? document.scrollingElement : document.querySelector('#main')).scrollTop = y; }, phone, y);

  /** Films what do() starts until it has come to rest; each(i) goes on doing something in frame i. */
  const film = async (what, start, { each = null, ...how } = {}) => {
    const frames = [], shots = []; let still = 0, px = null, quiet = null; // (quiet: the picture since which nothing has changed that can be seen)
    const take = async () => {
      const shot = await p.step(true);
      const same = shots.length && shot.equals(shots.at(-1));
      shots.push(shot);
      if (same) { still++; frames.push({ ...frames.at(-1), changed: 0, torn: 0 }); if (frames.length > 2) frames.at(-2).px = null; return; }
      const last = px; px = pixels(shot, p.tall);
      if (quiet && !differ(quiet, px, 2)) still++; else { still = 0; quiet = px; }
      const under = phone && glass ? 64 : 0; // (a glass look's bar is glass as soon as notes go under it)
      const { things, edge, left, top, scroll } = await p.ev(() => /** @type {any} */ (window).seen), x0 = phone ? 0 : left + 10;
      frames.push({ px, h: px.h, low: px.low, beside: how.dims && mean(px, px.w * .8, px.h * .6, px.w, px.h * .85), shows: edge, changed: last ? changed(last, px) : 0, torn: how.scrolls && last ? torn(last, px, scroll - frames.at(-1).scroll, x0, Math.max(top, frames.at(-1).top) + 24, px.h - 72) : 0, top, scroll, things: new Map(things.map(([n, x, y, w, h, shown, clear, out, pressed, kid, held, ...c]) => [n, { x, y, w, h, shown, out, pressed, kid, held, colour: clear ? mean(px, ...c) : null, size: (c[2] - c[0]) * (c[3] - c[1]), spot: kid ? mean(px, x, y, x + w, y + h) : null }])).set('the whole screen', { x: 0, y: 0, w: px.w, h: px.h, shown: 1, colour: mean(px, 0, 0, px.w, px.h) }), edge: how.scrolls ? Array.from({ length: 24 }, (_, k) => mean(px, x0, k * 8 + under, x0 + 6, k * 8 + 8 + under)) : null });
      if (frames.length > 2) frames.at(-2).px = null; // (only the first and the last are kept)
    };
    const filming = (on) => p.ev((on) => { /** @type {any} */ (window).filming = on; }, on);
    await filming(true); await p.step();
    await take(); await start();
    while (frames.length < 240 && (still < 24 || frames.length < (each ? 75 : 30))) { if (each) await each(frames.length); await take(); }
    await filming(false);
    const bad = faults(frames, { glass, again: false, scrolls: false, ...how });
    if (still < 24) bad.push(['left: it never comes to rest', frames.length - 1]);
    else { // (half a second later it is still so: what stays for a while and then goes isn't rest)
      for (let k = 0, was = shots.at(-1), shot; k < 10; k++, was = shot) {
        shot = await p.step(true, 51); const d = shot.equals(was) ? '' : differ(px, pixels(shot, p.tall));
        if (d) { bad.push([`left: it was at rest, and changes again: ${d}`, frames.length - 1]); break; }
      }
    }
    told(what, bad, shots);
    return { first: frames[0].px, last: frames.at(-1).px, shots, frames: frames.length - still };
  };
  /** Says how a film was; the frames around its first fault are kept to look at. */
  const told = (what, bad, shots, before = null) => { // (before: what it should look like again)
    if (bad.length && before) fs.writeFileSync(`${SHOTS}/${id}-${size}-${what.replace(/\W+/g, '-')}-before.png`, before);
    check(!bad.length, `${name}: ${what}`, bad.length ? `${bad.length}: ${bad.slice(0, 8).map(([w, f]) => `${w} (frame ${f})`).join('; ')}` : '');
    if (bad.length) for (const k of [-1, 0, 1]) { const f = bad[0][1] + k; if (shots[f]) fs.writeFileSync(`${SHOTS}/${id}-${size}-${what.replace(/\W+/g, '-')}-${f}.png`, shots[f]); }
  };
  /** Opens something and shuts it again: two films, and the screen is as it was. */
  const pair = async (what, open, shut, how = {}) => {
    if (how.warm) for (const f of [open, shut]) { await f(); await p.run(how.later ?? 1500); } // (once before: what is pressed keeps the colour of a thing pointed at, and a page gone back from leaves an arrow to it)
    const a = await film(what, open, how);
    if (how.picture) screens.push([how.picture, a.last]);
    if (how.hand) await p.run(how.later); // (what it says is gone)
    const b = await film(what + ', back', shut, { ...how, each: how.eachBack ?? how.each });
    if (how.later) { await p.run(how.later); b.shots.push(await p.step(true)); b.last = pixels(b.shots.at(-1), p.tall); }
    if (how.moves && !differ(a.first, a.last)) told(what + ' at all', [['unlike: nothing moved', 0]], a.shots);
    const d = differ(a.first, b.last);
    told(what + ', and all as it was', d ? [[`left: ${d}`, b.shots.length - 1]] : [], b.shots, a.shots[0]);
  };

  /** A finger that goes sideways from x, by px in each frame, and lets go: at y, or on the note that says q. */
  const swipe = (x, by, y = 500, q = '') => (i) => (i < 22 ? p.ev((x, i, y, q) => {
    const w = /** @type {any} */ (window), row = [...document.querySelectorAll('.blk > .bc')].find((e) => e.textContent === q)?.getBoundingClientRect(); if (row) y = row.y + 9;
    const t = w.finger = i === 1 ? document.elementFromPoint(x, y) : w.finger, at = [new Touch({ identifier: 1, target: t, clientX: x, clientY: y })];
    const e = new TouchEvent(i === 1 ? 'touchstart' : i === 21 ? 'touchend' : 'touchmove', { bubbles: true, cancelable: true, touches: i === 21 ? [] : at, targetTouches: i === 21 ? [] : at, changedTouches: at });
    Object.defineProperty(e, 'timeStamp', { value: performance.now() }); // (the film's clock: the browser would put the real time on it, and how fast a finger goes is worked out from that)
    t.dispatchEvent(e);
  }, x + by * i, i, y, q) : null);

  const arrow = '.has-kids > .fold', picture = async (what) => { screens.push([what, pixels(await p.step(true), p.tall)]); };
  await picture('page');
  await pair('a note folds', () => press(arrow), () => press(arrow), { warm: true, folds: true });
  const turned = await film('a fold turned back part way', () => press(arrow), { again: true, each: (i) => (i === 10 ? press(arrow) : null) }), d = differ(turned.first, turned.last);
  told('a fold turned back, and all as it was', d ? [[`left: ${d}`, turned.shots.length - 1]] : [], turned.shots, turned.shots[0]);
  await rest();
  // (not a real press of the right button: that may wait for the browser's own menu, which these films can't draw)
  if (phone) await pair('a dot is held for its menu', async () => { const [x, y] = await at('.outline .blk:not(.has-kids) > .bul'); touch('touchStart', [{ x, y }]); }, escape, { each: (i) => { if (i === 45) touch('touchEnd', []); }, eachBack: () => null, picture: 'menu', grows: true });
  else await pair('a note\'s menu', () => p.ev(() => { const e = document.querySelector('.blk .bul'), r = e.getBoundingClientRect(); e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.x + 3, clientY: r.y + 3 })); }), escape, { picture: 'menu', grows: true });
  await pair('search', () => (phone ? press('#topbar [data-a="search"]') : p.ev(() => /** @type {any} */ (window).leanApp.openSearch())), escape, { picture: 'search' });
  await (phone ? press('#topbar [data-a="search"]') : p.ev(() => /** @type {any} */ (window).leanApp.openSearch())); await p.run(1500);
  screens.push(['found', (await film('search finds pages and notes', () => p.send('Input.insertText', { text: 'number 1' }), { page: true })).last]); // (what is found is there at once)
  await film('search finds others as he types on', () => p.send('Input.insertText', { text: '2' }), { page: true });
  await escape(); await p.run(1200);

  await scrolled(300); await p.run(700);
  // (the arrow of a note whose parents are held at the top)
  const deep = () => p.ev(() => { const r = [...document.querySelectorAll('.blk.has-kids > .fold')].map((e) => e.getBoundingClientRect()).find((r) => r.top > 200); return [r.x + r.width / 2, r.y + r.height / 2]; }).then(press);
  await pair('a note folds further down the page', deep, deep, { warm: true, folds: true });
  await rest();
  const before = await film('Find opens on a scrolled page', () => p.ev(() => /** @type {any} */ (window).leanApp.find.open()), { bar: true });
  await film('Find looks for words', () => p.send('Input.insertText', { text: 'number 1' }), { atOnce: true });
  screens.push(['find', (await film('Find goes to the next', () => key('Enter', 13, '\r'), { atOnce: true })).last]);
  const after = await film('Find closes', escape, { bar: true }), d2 = differ(before.first, after.last);
  told('Find, and all as it was', d2 ? [[`left: ${d2}`, after.shots.length - 1]] : [], after.shots, before.shots[0]);
  await scrolled(0); await p.run(700);
  const open = () => p.ev(() => /** @type {any} */ (window).leanApp.find.open()), shut = () => p.ev(() => /** @type {any} */ (window).leanApp.find.close());
  await pair('Find is turned round half way', open, open, { bar: true, again: true, each: (i) => (i === 16 ? shut() : null), eachBack: (i) => (i === 40 ? shut() : i === 48 ? open() : i === 60 ? shut() : null) });
  await scrolled(phone ? 100 : 130); await p.run(700); // (a row is held only once its bar is there)
  await pair('Find opens over notes in notes', open, escape, { bar: true });
  await scrolled(0); await p.run(700);
  await pair('Find at the top of the page', open, escape, { bar: true });
  await open(); await p.run(900);
  await pair('Replace, in Find', () => press('#findbar [data-f="rep"]'), () => press('#findbar [data-f="rep"]'), { warm: true, bar: true });
  await p.ev(() => /** @type {any} */ (window).leanApp.find.open(true)); await p.run(900); await escape(); await p.run(900);
  await pair('Find opens with both its rows', open, escape, { bar: true });
  await open(); await p.run(900); await press('#findbar [data-f="rep"]'); await p.run(900); await escape(); await p.run(900);
  const roll = (d) => (i) => (i < 45 ? p.ev((ph, d) => { (ph ? document.scrollingElement : document.querySelector('#main')).scrollTop += d; }, phone, d) : null);
  await pair('the page scrolls', async () => {}, async () => {}, { scrolls: true, each: roll(16), eachBack: roll(-16) });

  await pair('a note is written in', () => press('.outline .blk:not(.has-kids) > .bc'), escape, { picture: 'writing', atOnce: true, eachBack: (i) => (i === 40 ? escape() : null) }); // (the first Escape leaves the note selected, as in Logseq)
  await press('.outline .blk:not(.has-kids) > .bc'); await p.run(900);
  await film('Enter makes a note', () => key('Enter', 13, '\r'), { typed: true, atOnce: true }); // (typing is never held up)
  const list = await film('[[ lists the pages', () => p.send('Input.insertText', { text: '[[' }), { atOnce: true });
  await film('and all of it deleted', escape, { typed: true, atOnce: true, each: (i) => (i === 20 || i === 40 || i === 60 ? key('Backspace', 8) : null) });
  screens.push(['list', list.last]);
  await escape(); await p.run(300); await escape();
  await rest();
  const third = 'plain row number 3', where = (q, part) => p.ev((q, part) => { const e = [...document.querySelectorAll('.blk > .bc')].find((e) => e.textContent === q), r = (part ? e.parentElement.querySelector(part) : e).getBoundingClientRect(); return [r.x + (part ? r.width / 2 : 30), r.y + r.height / 2, r.height / 2]; }, q, part);
  await press(await where(third)); await p.run(900);
  const CTRL = 2, SHIFT = 8;
  await pair('a note moves down', () => key('ArrowDown', 40, '', CTRL + SHIFT), () => key('ArrowUp', 38, '', CTRL + SHIFT), { moves: true }); // (past one with notes under it)
  if (!phone) await pair('a note moves in', () => key('Tab', 9), () => key('Tab', 9, '', SHIFT), { moves: true });
  await escape(); await p.run(300); await escape(); await rest();
  if (phone) await pair('a note moves in, by a finger', async () => {}, async () => {}, { each: swipe(100, 5, 0, third), eachBack: swipe(260, -5, 0, third), release: 21, hand: third, mark: 170, later: 9000 }); // (later: it says so, with Undo, for a while)
  else {
    const drag = (past) => { let from, to; return async (i) => { // (by its dot)
      if (i === 1) { from = await where(third, '.bul'); to = await where(past); mouse('mouseMoved', from[0], from[1]); mouse('mousePressed', from[0], from[1]); }
      else if (i < 24) p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from[0], y: from[1] + (to[1] + to[2] - 3 - from[1]) * Math.min(1, (i - 1) / 18), button: 'left', buttons: 1 });
      else if (i === 24) mouse('mouseReleased', from[0], to[1] + to[2] - 3);
      else if (i === 25) mouse('mouseMoved', 1170, 400); // (out of the way: a dot that is pointed at looks different)
    }; };
    await pair('a note is dragged', async () => {}, async () => {}, { each: drag('plain row number 6'), eachBack: drag('plain row number 2'), release: 24, hand: third, later: 9000 });
  }
  await rest();
  if (!phone) { // two tabs
    await p.ev(() => /** @type {any} */ (window).leanApp.tabs.open('#/page/Sourdough%20Bread')); await p.run(1200);
    const other = () => p.ev(() => { const e = document.querySelector('#histbar .tab:not(.cur)'), r = e.getBoundingClientRect(); for (const t of ['pointerdown', 'pointerup', 'click']) e.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: r.x + 40, clientY: r.y + 9, pointerId: 1, isPrimary: true })); }); // (a real press of a tab stops the films' clock)
    await other(); await p.run(4700);
    await pair('another tab', other, other, { page: true });
  }
  await pair('another page', () => p.ev(() => { location.hash = '#/page/Sourdough%20Bread'; }), () => p.ev(() => history.back()), { picture: 'another page', warm: true, page: true });
  await p.ev(() => { location.hash = '#/journals'; }); await p.run(4700);
  await picture('journals');
  await pair('the journals scroll', async () => {}, async () => {}, { scrolls: true, each: roll(16), eachBack: roll(-16) });
  const day = '.sheet.day.today .day-fold';
  await pair('a day folds', () => press(day), () => press(day), { warm: !phone }); // (a phone: the arrow doesn't keep the colour of a thing pointed at)
  if (phone) await pair('the side menu', () => press('#topbar [data-a="menu"]'), () => press([375, 500]), { picture: 'side', warm: true });
  else {
    const favs = (n) => () => p.ev((n) => { const app = /** @type {any} */ (window).leanApp; app.favsWas ??= app.summary.config.favorites; app.summary.config.favorites = app.favsWas.slice(n); app.renderSideLists(); }, n);
    await pair('a favourite goes and comes', favs(1), favs(0));
    await pair('the sidebar', () => press('#histbar [data-a="side"]'), () => press('[data-a="side"]'), { warm: true });
  }
  if (phone) await pair('the side menu, by a finger', async () => {}, async () => {}, { each: swipe(4, 14), eachBack: swipe(270, -14) });
  const tick = () => p.ev(() => /** @type {HTMLElement} */ (document.querySelector('.sheet.day.today .todo')).click()); // (a real press of a box to tick stops the films' clock, like that of a tab)
  await pair('a to-do is ticked', tick, tick, { warm: true });
  await pair('Settings', () => p.ev(() => { location.hash = '#/settings'; }), () => p.ev(() => history.back()), { picture: 'settings', warm: true, page: true, asks: 2, later: 4700 });
  const wear = (l) => () => p.ev((l) => /** @type {any} */ (window).leanApp.setSkin(l), l);
  await pair('another look', wear(id === 'night' ? 'thinky' : 'night'), wear(id), { page: true, worn: true, later: 4700 }); // (Starling's light runs in anew)

  await p.ev(() => { location.hash = '#/page/Long%20list'; }); await p.run(4700);
  await scrolled(300); await p.run(700); // (the top bar is glass there)
  // (his Dec 30 finds: none of these was filmed. The commands are clicked, not pressed: a real press there stops the films' clock)
  if (phone) for (const [what, go] of [['search, from the side menu', () => press('#side .searchbtn')], ['the commands, from the side menu', () => p.ev(() => /** @type {HTMLElement} */ (document.querySelector('.cmd-btn')).click())]]) {
    await press('#topbar [data-a="menu"]'); await p.run(1500);
    await film(what, go, { grows: true, dims: true, settles: glass });
    await escape(); await p.run(1200);
  }
  else if (glass) await pair('the commands', () => p.ev(() => /** @type {any} */ (window).leanApp.openCommands()), escape, { grows: true });
  const foot = () => p.ev(() => /** @type {HTMLElement} */ (document.querySelector('.sb-mode')).click());
  await p.ev(() => /** @type {any} */ (window).leanApp.openCommands()); await p.run(1500);
  await film('search, from the commands', foot, { atOnce: true, grows: glass, swaps: true, settles: glass });
  await film('the commands again, from search', foot, { atOnce: true, grows: glass, swaps: true, settles: glass });
  await escape(); await p.run(1200);
  if (phone) { // (a laptop's leaves the strip and comes in the middle of the window: another place, so it can't be looked at as one thing)
    await p.ev(() => /** @type {any} */ (window).leanApp.openSearch()); await p.run(1500);
    await film('the commands, from search', foot, { atOnce: true, grows: glass, swaps: true, settles: glass });
    await escape(); await p.run(1200);
  }

  if (p.errors.length) check(false, `${name}: no errors`, p.errors.join(' | '));
  await p.close();
  return screens;
}

// ---- the approved pictures: every screen of a look and size beside each other, each block of pixels one dot of its mean colour
const shrunk = (screens) => {
  const { w, h } = squares(screens[0][1]), all = Buffer.alloc(w * screens.length * h * 3);
  screens.forEach(([, px], k) => squares(px).v.forEach((v, i) => { const y = Math.floor(i / 3 / w), x = Math.floor(i / 3) % w; all[(y * w * screens.length + k * w + x) * 3 + i % 3] = Math.round(v); }));
  return { w: w * screens.length, h, n: 3, px: all };
};
function compare(id, screens) {
  const now = shrunk(screens), file = `${APPROVED}/${id}-${size}.png`, w = now.w / screens.length;
  if (APPROVE) { fs.mkdirSync(APPROVED, { recursive: true }); fs.writeFileSync(file, pngOf(now)); }
  if (APPROVE) for (const [what, px] of screens) fs.writeFileSync(`${SHOTS}/${id}-${size}-${what.replace(/\W+/g, '-')}.png`, pngOf(px));
  if (!fs.existsSync(file)) { check(false, `${id}, ${size}: has approved pictures`, 'none: see SWEEP_APPROVE at the top of this file'); return; }
  const was = pixels(fs.readFileSync(file));
  check(was.w === now.w && was.h === now.h, `${id}, ${size}: as many screens as he approved`, `${was.w}x${was.h}, now ${now.w}x${now.h}`);
  if (was.w !== now.w || was.h !== now.h) return;
  screens.forEach(([what, px], k) => {
    // a part that looks different (a dot far from what it was), and a tint (a whole area a little off)
    let far = 0, at = '', tint = 0, where = '';
    for (let y = 0; y < now.h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { const i = (y * now.w + k * w + x) * 3 + c, d = Math.abs(now.px[i] - was.px[i]); if (d > 16) { far++; at ||= `${x * 8},${y * 8}`; break; } }
    for (let y = 0; y < now.h; y += 8) for (let x = 0; x < w; x += 8) { const a = mean(now, k * w + x, y, Math.min(k * w + w, k * w + x + 8), y + 8), b = mean(was, k * w + x, y, Math.min(k * w + w, k * w + x + 8), y + 8), d = Math.max(...a.map((v, c) => Math.abs(v - b[c]))); if (d > tint) { tint = d; where = `${x * 8},${y * 8}`; } }
    const same = far < 3 && tint <= 2;
    check(same, `${id}, ${size}: the ${what} screen is as he approved it`, `${far} spots differ (the first at ${at}), an area by up to ${tint.toFixed(1)} (at ${where})`);
    if (!same) fs.writeFileSync(`${SHOTS}/${id}-${size}-${what.replace(/\W+/g, '-')}-now.png`, pngOf(px));
  });
}

// ---- the work, shared out over the computer's processors: each part has notes, a server and a browser of its own
const LOOKS = [...fs.readFileSync(HERE + '/../../ui/app.js', 'utf8').matchAll(/^ {2}\{ id: '(\w+)'/gm)].map((m) => m[1]).concat('own-plum.txt'); // (app.js SKINS; and one of the kind he makes himself: notes())
const half = process.env.SWEEP_HALF; // (0 or 1: every other look, so that two machines can share them)
if (LOOKS.length < 2) throw new Error('no looks found in app.js');
for (const l of process.env.SWEEP?.split(',') ?? []) if (!LOOKS.includes(l)) throw new Error(`no look is called ${l}: ${LOOKS.join(', ')}`);
const jobs = (process.env.SWEEP?.split(',') ?? LOOKS).filter((id) => !half || LOOKS.indexOf(id) % 2 === +half);
if (!process.env.SWEEP_PART) {
  selfCheck();
  const queue = [...jobs]; let bad = false;
  const one = async (id) => { // one look: its notes, server and browser, all new
    const dir = `${DIR}/${id}`, port = +new URL(BASE).port + 1000 * (LOOKS.indexOf(id) + 1);
    fs.rmSync(dir, { recursive: true, force: true });
    execFileSync('python3', [HERE + '/make_vault.py', dir + '/vault']);
    notes(dir + '/vault'); // (before the server starts: it would tell the page of files that changed)
    const server = spawn(HERE + '/../../target/debug/devserver', [dir + '/vault', String(port)], { env: { ...process.env, LEAN_DATA_DIR: dir + '/data' }, stdio: ['ignore', 'ignore', 'pipe'] });
    const said = await new Promise((ok) => server.stderr.once('data', (d) => ok(String(d)))); // (where it listens, or that something else does there)
    if (!said.includes('http://')) throw new Error(`no dev server for ${id}: ${said}`);
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, UI_TEST_DIR: dir, BASE: `http://127.0.0.1:${port}`, SWEEP: id, SWEEP_PART: '1' }, stdio: 'inherit' });
    const code = await new Promise((ok) => child.on('exit', (c) => ok(c ?? 1)));
    server.kill();
    for (const f of fs.readdirSync(dir + '/shots')) fs.renameSync(`${dir}/shots/${f}`, `${SHOTS}/${f}`);
    return code;
  };
  await Promise.all(Array.from({ length: Math.min(2 * os.availableParallelism(), jobs.length) }, async () => {
    for (let id; (id = queue.shift());) {
      let code = await one(id);
      for (let n = 0; code === STALLED && n < 3; n++) code = await one(id); // (film.mjs stopped: the test browser's fault, not thinky's)
      if (code === STALLED) console.log(`  FAIL ${id}: the browser stopped drawing four times in a row`);
      if (code) bad = true;
    }
  }));
  if (failures()) bad = true;
  process.exit(bad ? 1 : 0);
}
const id = jobs[0], t0 = Date.now(), st = await studio();
compare(id, await sweep(st, id));
console.log(`  ok  ${id}, ${size}: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
await st.close();
process.exit(failures() ? 1 : 0);
