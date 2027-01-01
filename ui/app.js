// App shell: routing, journals and page views, search, sidebar, keyboard shortcuts, phone
// toolbar, background refresh. Lists live in views.js, Settings in settings.js, blocks in
// editor.js / render.js, floating bits in popups.js.

import { call, today, nowTime, store, isApp, isAndroid, isWebDemo, listen, pageLinkUrl, own, setOwn, sameFolder } from './api.js';
import { Outline, docKey, EDGE, PIN_H, findAgain, caretAgain, foldedIn, lineLook } from './editor.js';
import { renderBlock, propsHtml, visibleProps, esc, pagesIn, setPropRules } from './render.js';
import { Suggest, Preview, menu, confirmBox, promptBox, pickDate, place, closeFrom } from './popups.js';
import { pagesView, tagsView, propsView, todosView, taskRow, taskClicks, taskDay, byDay, num, drawInParts } from './views.js';
import { DrawerSheet, SOFT, liquidOn, whole, fan, tick, spotFrom } from './liquid.js';
import { h, pageLink, ICON, BRAND, fadeAway, keepAbove, motionOn, grow, spotIn, keepPlace, slide, resize, slideRowList, rowsInMotion, springTo, lively, heightOf, OPEN_MS, CLOSE_MS, EASE, SLIDE_OPEN_MS, SLIDE_CLOSE_MS, SLIDE_EASE, SLIDE_EASE as GENTLE, wearMotion, arrive, relight, ring } from './dom.js';
import { keyOf } from './calendar.js';
import { Find } from './find.js';
import { placesOn } from './ai.js';
import { Tabs, placeOf, parsePlace, sideNav } from './tabs.js';
// Settings and History load when first opened (Build 39: a faster start)
const settingsView = (...a) => import('./settings.js').then((m) => m.settingsView(...a));
const openHistory = (...a) => import('./history.js').then((m) => m.openHistory(...a));
import { SearchBox } from './search.js';
import { parseChord, evChord, same, SEQ_MS } from './keys.js';
import { initFileDrop } from './filedrop.js';
import { makeChips } from './chips.js';
import { ownId, ownLook, START_TOKENS, startText, wearOwnLooks } from './own-looks.js';
import { releaseVersion, higherVersion } from './version.js';

// Looks: name and one-line note for the picker; the look itself lives in skins.css.
// The looks, family by family (Build 39, he asked: a day look and a night look, and Light / Dark / Match
// system). dark: a night look; pair: the other half of its family, the first guess for the other slot.
export const SKINS = [
  { id: 'thinky', name: 'thinky', word: true, note: 'The logo’s cream, ink and red spark', pair: 'thinkynight' },
  { id: 'thinkynight', name: 'thinky night', word: true, after: 'night', dark: true, note: 'Warm charcoal, cream words, the spark', pair: 'thinky' },
  { id: 'plain', name: 'Plain', note: 'Logseq’s own look: off-white, flat and quiet', pair: 'plainnight' },
  { id: 'plainnight', name: 'Plain night', dark: true, note: 'Plain in near-black, quiet', pair: 'plain' },
  { id: 'plainteal', name: 'Plain teal', dark: true, note: 'Logseq’s dark look: deep blue-green', pair: 'plain' },
  { id: 'calm', name: 'Calm', note: 'White and teal, a thin line between days', pair: 'night' },
  { id: 'night', name: 'Night', dark: true, note: 'The Board’s dark look, labels set into the page', pair: 'calm' },
  { id: 'sticker', name: 'Sticker', note: 'The Board’s sticker look: bold outlines', pair: 'stickernight' },
  { id: 'stickernight', name: 'Sticker night', dark: true, note: 'Sticker, dimmed for evenings', pair: 'sticker' },
  { id: 'dew', name: 'Dew', note: 'Soft light through glass: menus and bars float over your notes', pair: 'dewnight' },
  { id: 'dewnight', name: 'Dew night', dark: true, note: 'Dew after dark: smoked glass, a low ember', pair: 'dew' },
  { id: 'starling', name: 'Starling', note: 'Soft blue light, round shapes, a flock of dots', pair: 'starlingnight' },
  { id: 'starlingnight', name: 'Starling night', dark: true, note: 'Starling after dark: near-black, blue and violet', pair: 'starling' },
  { id: 'paper', name: 'Paper', note: 'Dot-grid paper, serif writing, highlighter' },
];
/** the looks shown when none is saved (or the saved one isn't offered here) */
const FIRST_DAY = isWebDemo ? 'calm' : 'thinky', FIRST_NIGHT = isWebDemo ? 'night' : 'thinkynight'; // (the website's demo opens in Calm: he asked, Dec 25)
const SKIN_IDS = new Set(SKINS.map((s) => s.id));
/** His own looks (own-looks.js) after the built-in ones: as last read, until the notes folder is open. */
const BUILT_IN = SKINS.length;
function takeOwnLooks(looks) {
  for (const s of SKINS.splice(BUILT_IN)) SKIN_IDS.delete(s.id);
  SKINS.push(...looks);
  for (const s of looks) SKIN_IDS.add(s.id);
  wearOwnLooks(looks);
}
takeOwnLooks(store.get('ownLooks', []));
/** A look's name as HTML: the look named after the app shows the wordmark (his rule: the name is never plain letters). */
export const lookName = (s) => (s.word ? BRAND.word + (s.after ? ' ' + esc(s.after) : '') : esc(s.name));
const skinOf = (id) => SKINS.find((s) => s.id === id);
/** Looks that were taken out open as another (boot.js has the same list for the first paint): Grimoire
 *  (Build 32) as Calm, Azulejo (Build 44, he asked) and Automaton (0.7.1, he asked) as thinky; Calm plain is
 *  called Calm now, in place of the first one with cards (0.7.1, he asked). */
const REMOVED = { grimoire: 'calm', calmplain: 'calm', screenplay: 'plain', azulejo: 'thinky', automaton: 'thinky' };
const kept = (id) => REMOVED[id] || id;
/** Light / Dark / Match system and the two looks (localStorage lookMode, skinDay, skinNight; boot.js
 *  works out the same before the first paint). Before Build 39 there was one look, `skin`: a night one
 *  meant Dark, else Light, and its family's other half fills the other slot. */
export function lookState() {
  const mode = store.get('lookMode', '');
  // (a look of his own whose file isn't here, or now says the other kind: thinky in its place, the other slot as it was)
  const slot = (id, dark, first) => (!id.startsWith('own-') ? kept(id) : skinOf(id)?.dark === dark ? id : first);
  const [d, n] = [slot(store.get('skinDay', ''), false, FIRST_DAY), slot(store.get('skinNight', ''), true, FIRST_NIGHT)];
  if (mode && SKIN_IDS.has(d) && SKIN_IDS.has(n)) return { mode, day: d, night: n };
  const old = kept(store.get('skin', FIRST_DAY));
  const o = skinOf(old) || skinOf(FIRST_DAY);
  const other = skinOf(o.pair) || null;
  const day = o.dark ? (other && !other.dark ? other.id : FIRST_DAY) : o.id;
  const night = o.dark ? o.id : (other?.dark ? other.id : FIRST_NIGHT);
  return { mode: mode || (o.dark ? 'dark' : 'light'), day, night };
}
const darkSystem = () => matchMedia('(prefers-color-scheme: dark)').matches;
/** The look to show now. */
export function shownLook(st = lookState()) {
  return st.mode === 'dark' || (st.mode === 'system' && darkSystem()) ? st.night : st.day;
}
/** The current look's colours for the Windows "Add to journal" box and the Android widgets, as #rrggbb: each token painted
 *  on a 1-pixel canvas over the box's background, so any CSS colour (see-through ones too) comes
 *  out as the colour seen. The names are the CSS tokens (outline_core::capture_box::COLOR_KEYS). */
function lookColors(extra = []) {
  const probe = document.createElement('i');
  probe.style.display = 'none';
  document.body.append(probe);
  const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  const paint = (token, under) => {
    // (Paper's highlighter is a drawn stroke, a gradient: its own colour then, not the words')
    const v = getComputedStyle(probe).getPropertyValue('--' + token).trim();
    probe.style.color = CSS.supports('color', v) ? v : v.match(/rgba?\([^)]*\)|#\w+/)?.[0] ?? '';
    g.fillStyle = under;
    g.fillRect(0, 0, 1, 1);
    g.fillStyle = getComputedStyle(probe).color;
    g.fillRect(0, 0, 1, 1);
    return '#' + [...g.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((c) => c.toString(16).padStart(2, '0')).join('');
  };
  const out = { surface: paint('surface', '#ffffff') };
  for (const t of ['surface-2', 'ink', 'ink-soft', 'ink-faint', 'accent', 'accent-ink', 'line', 'line-soft', 'danger', ...extra]) out[t] = paint(t, out.surface);
  probe.remove();
  return out;
}
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SCROLL_KEYS = new Set(['PageDown', 'PageUp', 'Home', 'End', ' ', 'ArrowDown', 'ArrowUp']);
const QUIET_BUTTONS = '#histbar button, #topbar button, .side-fold, .title-row .icon-btn, #toast button';
// (the sidebar's slide, App.slide, has the in-page slides' time and gentle curve, dom.js SLIDE_*, since Nov 27; the same in app.css, html.sliding)
// the sidebar's width (dragging its edge; 252 px until then) and the least width of each of two sides
const SIDE_MIN = 200, SIDE_MAX = 480, PANE_MIN = 340;
const VIEW_NAMES = { journals: 'Journals', pages: 'All pages', tags: 'Tags', props: 'Properties', settings: 'Settings', todos: 'To-dos', welcome: 'Welcome' };
const $ = (sel, root = document) => root.querySelector(sel);
/** A refusal's words (the app's answers are words; the dev server's come in an Error). */
const said = (e) => String(e?.message ?? e);
/** One note in a list of references: its words as on its page (a to-do word as a label, properties),
 *  in a .refhit row. n: a reference ({line, text, props}; line null = the page's own properties) or
 *  a note next to one ({line, text}); extra: HTML after the words (the Link button). */
function refRow(n, extra = '') {
  const row = h('div', 'refhit');
  const r = n.line === null ? { html: '', props: n.props } : renderBlock(n.text);
  // a to-do: its tick box, as on its page (he asked: not the word TODO); other words as labels
  let mk = '';
  if (r.marker) {
    if (!r.marker.startsWith('CANCEL')) mk += `<input type="checkbox" class="todo" ${r.marker === 'DONE' ? 'checked' : ''} aria-label="Done">`;
    if (!['TODO', 'DONE'].includes(r.marker)) mk += `<span class="mk">${esc(r.marker)}</span>`;
    row.refText = n.text;
    if (['DONE', 'CANCELED', 'CANCELLED'].includes(r.marker)) row.classList.add('marker-done');
  }
  row.innerHTML = `<div class="bc">${mk}${r.html}${propsHtml(r.props)}</div>${extra}`;
  if (r.html.includes(' data-ref="')) app.blockRefs(row); // ((block references)): the note's words (one look-up per list drawn)
  const { hf, lead } = lineLook(r); // (where linked references draw a dot or an arrow)
  if (hf) row.style.setProperty('--hf', hf);
  if (lead) row.style.setProperty('--lead', lead);
  return row;
}
/** The filter's words (small letters, accents dropped) lit in el's words: ranges added to the
 *  highlight hl (App.refTools). Matched in each piece of text as shown. */
function litWords(el, words, hl) {
  const fold = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const t = fold(/** @type {Text} */ (n).data);
    if (t.length !== /** @type {Text} */ (n).data.length) continue; // (letters with accents written as two: places would differ)
    for (const w of words) {
      for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + w.length)) {
        const r = new Range();
        r.setStart(n, i);
        r.setEnd(n, i + w.length);
        hl.add(r);
      }
    }
  }
}
/** A linked reference's rows (App.refTree): the reference and the sub-notes not inside a folded
 *  one. A row is made the first time its note shows (in order, after the rows before it), then only
 *  hidden and shown again. */
function drawRefs(box) {
  const { hit, notes, shut, rows } = box.tree;
  const hid = box.tree.hiddenKs = new Set(); // (the rows hidden now: a row sliding shut is hidden at its end only if still in here)
  let cut = Infinity;
  let prev = box.querySelector('.refpath');
  notes.forEach((n, k) => {
    const d = n.depth - hit.depth;
    const show = d <= cut;
    if (show) cut = shut.has(k) ? d : Infinity;
    let row = rows.get(k);
    if (!row && show) {
      row = refRow(n);
      row.dataset.line = n.line ?? '';
      row.dataset.k = k;
      if (hit.kids) row.dataset.d = d;
      if (k) {
        row.classList.add('kid');
        row.style.setProperty('--d', Math.min(d - 1, 5)); // its dot's place (app.css)
      }
      if (notes[k + 1]?.depth > n.depth) {
        row.classList.add('has-kids');
        row.classList.toggle('collapsed', shut.has(k));
        row.prepend(foldSays(h('button', 'fold'), shut.has(k)));
      }
      if (prev) prev.after(row); else box.prepend(row);
      rows.set(k, row);
    }
    if (row) {
      row.hidden = !show;
      prev = row;
      // (Fold all / Open all change many notes' folds at once: each arrow drawn already shows its note's)
      if (row.classList.contains('has-kids') && row.classList.contains('collapsed') !== shut.has(k)) {
        row.classList.toggle('collapsed', shut.has(k));
        foldSays(/** @type {HTMLElement} */ (row.querySelector(':scope > .fold')), shut.has(k));
      }
    }
    if (!show) hid.add(k);
  });
}
/** A fold arrow says whether its note is folded (for screen readers). */
function foldSays(b, shut) {
  b.setAttribute('aria-expanded', String(!shut));
  b.setAttribute('aria-label', shut ? 'Unfold' : 'Fold');
  return b;
}
/** A note's first line as plain words, cut short (the path above a linked reference). */
function firstWords(text) {
  const line = text.split('\n')[0];
  const t = document.createElement('template'); // (inert: its pictures don't load)
  t.innerHTML = renderBlock(line).html;
  const w = [...(t.content.textContent.trim() || line.trim())];
  return w.length > 40 ? w.slice(0, 38).join('').trimEnd() + '…' : w.join('') || '…';
}
/** Two outlines showing the same file (the same page open on both sides). */
const sameFile = (a, b) => a.path === b.path && a.name.toLowerCase() === b.name.toLowerCase();
/** Two outlines of the same file that read the same version of it and differ in at most one note's
 *  words (the notes in the same places): typing in that note can simply come over (App.takeOver). */
function oneNoteApart(x, o) {
  const a = x.blocks, b = o.blocks;
  if (a.length !== b.length || (x.doc.preamble ?? '') !== (o.doc.preamble ?? '')) return false;
  let n = 0;
  for (let k = 0; k < a.length; k++) {
    if (a[k].depth !== b[k].depth) return false;
    if (a[k].text !== b[k].text && ++n > 1) return false;
  }
  return true;
}
/** Android: the card asking for "all files access" (Journals and Settings show it until it's on). */
export function accessCard(title) {
  const c = h('div', 'card');
  c.innerHTML = `<h2>${esc(title)}</h2>
    <p class="note">Android needs your permission before the app can read your notes folder. Turn on <b>Allow access to manage all files</b> for ${BRAND.word}, then come back.</p>
    <button class="btn">Open the setting</button>`;
  c.querySelector('button').onclick = () => window.LeanAndroid?.openAllFilesSettings();
  return c;
}
const dateOf = ([y, m, d]) => new Date(y, m - 1, d);
/** Kept while the app is open (folded days and reference groups), not for the next start. */
const session = {
  get: (k, def) => { try { return JSON.parse(sessionStorage.getItem(k)) ?? def; } catch { return def; } },
  set: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* not available */ } },
};
/** The days folded in the Journals list (their names in small letters). */
const dayFolds = () => new Set(session.get('dayFolds', []));
/** Reference groups folded (App.refGroup): kind 'l' (linked) or 'u' (unlinked) references to host, from page. */
const refKey = (kind, host, page) => `${kind}:${String(host).toLowerCase()}\n${String(page).toLowerCase()}`;
const refFolds = () => new Set(session.get('refFolds', []));
/** Dec 9 (he asked: "Fold all" should fold and unfold every level, not only the page groups): what the
 *  last Fold all / Open all of the linked references to host did inside each reference, kept for this
 *  session as the folds are. 'open': every note inside a reference open (also past the config's
 *  :ref/default-open-blocks-level and notes folded in their own page); 'shut': each reference with its
 *  sub-notes folded; null (no Fold all pressed yet): as the config and the pages' own folds say (App.refTree). */
const refLevels = () => session.get('refLevels', {}); // { host in small letters: 'open' | 'shut' }
const refLevel = (host) => (host ? refLevels()[String(host).toLowerCase()] ?? null : null);
const setRefLevel = (host, level) => { const all = refLevels(); all[String(host).toLowerCase()] = level; session.set('refLevels', all); };
/** Which notes of a linked reference start folded (their indexes in notes: the reference, then its
 *  sub-notes): level 'open' none, 'shut' every note that has sub-notes; otherwise the notes from the
 *  open level down (open: :ref/default-open-blocks-level, at least 1) and the notes folded in their page. */
function refShutSet(hit, notes, open, level) {
  const shut = new Set();
  notes.forEach((n, k) => {
    if (!(notes[k + 1]?.depth > n.depth)) return; // (no sub-notes: nothing to fold)
    if (level === 'shut' || (level !== 'open' && (n.depth - hit.depth + 1 >= open || foldedIn(n.text)))) shut.add(k);
  });
  return shut;
}
/** The references' orders (Build 33, he asked: each both ways, and by date created): its key → [what
 *  it sorts by, which way, the words in the menu and on the button]. */
const REF_SORTS = {
  changed: ['changed', -1, 'Last changed, newest first'], 'changed-old': ['changed', 1, 'Last changed, oldest first'],
  name: ['name', 1, 'Name, A to Z'], 'name-za': ['name', -1, 'Name, Z to A'],
  created: ['created', -1, 'Date created, newest first'], 'created-old': ['created', 1, 'Date created, oldest first'],
};
/** The references' tools, per page (he asked, Oct 29): is the filter box open, and the sort picked. Kept in
 *  localStorage `refTools` = [[page in small letters, open 0/1, 'changed'|'name'], …], the page used
 *  last at the end, at most REF_TOOLS_MAX; a page back to closed + Last changed leaves the list. */
const REF_TOOLS_MAX = 200;
const refToolsList = () => { const l = store.get('refTools', []); return Array.isArray(l) ? l.filter((x) => Array.isArray(x)) : []; };
const refPrefs = (host) => {
  const e = refToolsList().find((x) => x[0] === String(host).toLowerCase());
  return { open: !!e?.[1], sort: REF_SORTS[e?.[2]] ? e[2] : 'changed' };
};
const setRefPrefs = (host, { open, sort }) => {
  const k = String(host).toLowerCase(), l = refToolsList().filter((x) => x[0] !== k);
  if (open || sort !== 'changed') l.push([k, open ? 1 : 0, sort]);
  store.set('refTools', l.slice(-REF_TOOLS_MAX));
};
/** "Linked references" folded shut from its heading (Build 34, the maintainer asked: like Unlinked references):
 *  localStorage `refShut` = [page or day in small letters…], the last folded at the end, at most 200. */
const refShutList = () => { const l = store.get('refShut', []); return Array.isArray(l) ? l.map(String) : []; };
const refShut = (host) => refShutList().includes(String(host).toLowerCase());
const setRefShut = (host, shut) => {
  const k = String(host).toLowerCase(), l = refShutList().filter((x) => x !== k);
  if (shut) l.push(k);
  store.set('refShut', l.slice(-REF_TOOLS_MAX));
};
/** The heading's "Linked references" as a fold button (the section's notes and tools hide). */
function foldableRefs(sec, host) {
  const btn = sec.querySelector('.sec-h .disclose');
  const show = (shut) => { sec.classList.toggle('shut', shut); btn.setAttribute('aria-expanded', String(!shut)); };
  show(refShut(host));
  btn.onclick = () => {
    const shut = !(sec.sliding ? sec.slideShut : sec.classList.contains('shut')); // (pressed again mid-slide: the other way, Dec 21)
    setRefShut(host, shut);
    // closing: the heading stays under his finger (dom.js keepPlace), the page isn't pulled up;
    // either way the references slide open or shut (dom.js slide)
    // (Dec 12: its small buttons fade in only as it opens, app.css .acts-in; closing, they go with it at the end)
    sec.classList.toggle('acts-in', !shut);
    if (shut) keepPlace(btn, () => slide(sec, true, show)); else slide(sec, false, show);
  };
}
const ymd = (dt) => [dt.getFullYear(), dt.getMonth() + 1, dt.getDate()];

// ---------------------------------------------------------------------------
// Keyboard shortcuts, in Logseq's notation ("mod+shift+up", "g j"). Logseq's
// :shortcuts in config.edn override these for the same action names.
export const DEFAULT_KEYS = {
  'editor/move-block-up': ['alt+shift+up', 'mod+shift+up'],
  'editor/move-block-down': ['alt+shift+down', 'mod+shift+down'],
  'editor/highlight': [],
  // Build 61 (he asked, Nov 25): move the note being typed in (with its sub-notes), or the selected
  // notes, to the end of another page, picked from a list (editor.js moveToPage)
  'editor/move-to-page': ['mod+shift+m'],
  'editor/toggle-open-blocks': ['t o'],
  // Build 48 (he asked, as in Logseq): fold / unfold the note being typed in or the selected notes
  // (nothing selected: every note on the page)
  'editor/collapse-block-children': ['mod+up'],
  'editor/expand-block-children': ['mod+down'],
  'editor/select-parent': ['mod+a'], // (editing: the words first, then the note; then its parent…)
  'editor/select-all-blocks': ['mod+shift+a'],
  'go/search': ['mod+k'],
  'command-palette/toggle': ['mod+shift+p'], // the command list (search.js, commands.js)
  'go/search-in-page': ['mod+f'], // find (and replace) on the page that's open
  'go/replace-in-page': ['mod+h'],
  'go/journals': ['g j', 'mod+j'],
  'go/all-pages': ['g a'],
  'go/todos': ['g t'],
  'go/date': ['g d'],
  'go/next-journal': ['g n'],
  'go/prev-journal': ['g p'],
  'go/backward': ['alt+left', 'mod+open-square-bracket'],
  'go/forward': ['alt+right', 'mod+close-square-bracket'],
  'sidebar/open-today-page': [],
  'ui/toggle-left-sidebar': ['t l', 'mod+backslash'],
  'ui/toggle-wide-mode': ['t w'],
  'ui/text-bigger': ['mod+=', 'mod+plus'],
  'ui/text-smaller': ['mod+-'],
  'ui/text-reset': ['mod+0'],
  'ui/refresh': ['mod+r', 'f5', 'mod+shift+r'], // (Build 36: re-read the pages shown, not the whole window)
};
// The actions runAction does (one-press keys with Ctrl or Alt run them anywhere, Build 48: the keys
// set in config.edn did nothing unless a note was being typed in)
export const RUN_ACTIONS = ['go/journals', 'go/all-pages', 'go/todos', 'go/date', 'go/next-journal', 'go/prev-journal',
  'sidebar/open-today-page', 'ui/toggle-left-sidebar', 'ui/toggle-wide-mode', 'editor/toggle-open-blocks',
  'editor/collapse-block-children', 'editor/expand-block-children', 'ui/text-bigger', 'ui/text-smaller', 'ui/text-reset', 'ui/refresh'];

// ---------------------------------------------------------------------------
class App {
  constructor() {
    this.names = [];
    this.active = null;
    this.ac = new Suggest(this);
    this.preview = new Preview(this);
    this.find = new Find(this);
    keepAbove();
    this.sbox = new SearchBox(this); // the search box and the command list (search.js)
    this.tabs = new Tabs(this); // tabs and the two sides (tabs.js); the page(s) on screen are its panes
    this.pendingLine = null;
    this.conflicts = new Set();
    this.opening = new Set(); // notes waiting to open (editAfterSave): { done, keep }, for saveAll
    this.keyMap = { ...DEFAULT_KEYS };
    this.filing = null; // (the quick captures filed last, while Undo can still take them back: filed below)
    /** @type {boolean | undefined} */ this.moving; // notes are being moved to another page (move.js)
    this.steps = []; this.redoSteps = []; // which outline each Undo step is in, newest last (undo below)
    // Kept on the app later, when first needed (each is undefined until then). They are listed here
    // only so the type checker knows what they hold: a line like `this.attach;` just reads the
    // property and does nothing, so it doesn't change how the app runs.
    /** @type {import('./attach.js').Attachments | undefined} */ this.attach; // the attachments bar (showAttachments)
    /** @type {Set<HTMLElement> | undefined} */ this.refWait; // block references waiting to be filled in (blockRefs)
    /** @type {Map<string, any> | undefined} */ this.refCache; // note id → the note found for it (any: as the Rust side sends it)
    /** @type {MediaQueryList | undefined} */ this.narrowMQ; // whether the window is narrow (as app.css decides)
    /** @type {HTMLElement | undefined} */ this.savedMark; // the small "saved" mark
    /** @type {Map<string, boolean> | undefined} */ this.homeStates; // place → is it the Journals list (updateHome)
    /** @type {(() => void) | undefined} */ this.looksChanged; // Settings → Look, while it shows: draw its cards again (loadOwnLooks)
  }
  /** The outlines (editors) on screen, on both sides. */
  get outlines() { return this.tabs.panes.flatMap((p) => p.outlines); }
  /** The active pane: where links, the keys and find act ({el, outlines, …}, tabs.js). */
  get pane() { return this.tabs.pane; }
  /** The step of the browser's history we're at (Android's test script goes back that many). */
  get histN() { return this.tabs.n; }
  paneOf(el) { return this.tabs.panes.find((p) => p.el.contains(el)); }
  /** Save pane p's notes; false (with the reason shown) if its page has a clash to settle first. */
  async canLeave(p) {
    await Promise.all(p.outlines.map((o) => { o.stopEdit(); return o.flush(); }));
    return !this.stuckIn(p);
  }
  /** The pages whose newest words are in no page file: a clash waiting for his choice, or a save that failed. */
  waiting() { return this.outlines.filter((o) => !o.readonly && (o.conflict || (o.saveError && (o.dirty || o.saving)))); }
  /** thinky is closing, or is put away (Android may then end it without a word), while `left` pages
   *  aren't saved: remembered on this device, so each of them says so the next time it opens (keptNote);
   *  before, the page just showed the file's version, as if his words were gone (the outside review of
   *  Dec 30, 2026, 1.1). Called again when he comes back (with none: nothing was closed) or as one is
   *  saved after all: only what this run of the app noted changes (`at`), never an earlier note. */
  markKept(left) {
    if (!left.length && !this.keptAt) return;
    const all = store.get('keptAtClose', {}), folder = store.get('vault', '');
    const list = (all[folder] || []).filter((x) => x.at !== this.keptAt);
    this.keptAt = left.length ? Date.now() : 0;
    for (const o of left) list.push({ name: o.name, file: (o.bakKey === docKey(o.doc) && o.bakFile) || '', clash: !!o.conflict, at: this.keptAt });
    all[folder] = list.slice(-50);
    store.set('keptAtClose', all);
  }
  /** Page o just opened: if thinky was closed while its newest words were in no page file, a calm note
   *  above its notes says that they are kept, with a button that opens them in its History. It shows
   *  each time the page opens until he looks or puts it away. Nothing is said when the page reads as he
   *  left it (that save got through as the app went), and never that a copy is kept when none is known. */
  async keptNote(o) {
    const folder = store.get('vault', ''), same = (x) => x.name.toLowerCase() === o.name.toLowerCase();
    const forget = () => { const all = store.get('keptAtClose', {}); all[folder] = (all[folder] || []).filter((k) => !same(k)); store.set('keptAtClose', all); };
    const x = (store.get('keptAtClose', {})[folder] || []).filter((k) => same(k) && k.at !== this.keptAt).at(-1); // (the newest)
    if (!x) return;
    const v = x.file && await call('history_version', { name: o.name, path: o.path, id: 'bak:' + x.file }).catch(() => null); // (null: not there any more)
    if (v && docKey(v.doc) === docKey(o.base)) { forget(); return; }
    if (!o.el.isConnected) return; // (he went on to another page meanwhile)
    const note = h('div', 'banner kept', `<span>${x.clash
      ? 'thinky closed before you chose between two versions of this page. This is the other version.'
      : 'Your last changes to this page couldn’t be saved before thinky closed.'} ${v ? 'Your version is kept.' : `No copy of ${x.clash ? 'yours' : 'them'} was found, but its History may have one.`}</span>
      <span class="btn-row"><button class="btn" data-a="see">${v ? 'See your version' : 'Open History'}</button><button class="btn ghost" data-a="hide">Dismiss</button></span>`);
    note.setAttribute('role', 'status');
    note.onclick = (e) => {
      const a = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest('[data-a]'))?.dataset.a;
      if (!a) return;
      forget();
      for (const y of this.sameFileAs(o)) { // (the page may be open on the other side too)
        const el = /** @type {HTMLElement | null} */ (y.host.querySelector('.banner.kept'));
        if (!el) continue;
        const gone = () => el.remove(), s = slide(el, true, (shut) => { el.hidden = shut; });
        if (s) s.finished.then(gone, gone); else gone();
      }
      if (a === 'see') openHistory(this, o, x.file);
    };
    note.hidden = true; // (until it slides open)
    o.banner.after(note);
    slide(note, false, (shut) => { note.hidden = shut; });
  }
  /** Typing that couldn't be saved (e.g. the file is offline), on a page about to leave the screen:
   *  a copy goes to .thinky/bak first. */
  async keepCopy(o) {
    clearTimeout(o.timer); // (no save tried again later by an editor leaving the screen: editor.js save)
    if (!o.dirty || o.readonly) return;
    try { await call('backup', { name: o.name, doc: o.doc }); this.toast(`Couldn’t save “${o.name}”; a copy of your changes is in ${own()}/bak.`, 6000); }
    catch (e) { this.toast(`Couldn’t save “${o.name}”: ${e}`, 6000); }
  }
  /** Words typed while a note was opening that couldn't go into it (he went elsewhere, the app is
   *  closing…): a copy in .thinky/bak (as a note in a backup of that page), and a message. */
  async keepTyped(o, words, what, keepalive = false) {
    if (!words) return;
    let copy = '';
    try {
      await call('backup', { name: o.name, doc: { preamble: '', blocks: [{ depth: 0, text: words, raw: null }], indent: o.doc?.indent || '\t', crlf: !!o.doc?.crlf } }, { keepalive });
      copy = ` A copy is in ${own()}/bak.`;
    } catch { /* (said below) */ }
    this.toast(`${what} wasn’t added: “${words}”.${copy}`, 10000);
  }
  /** Before another notes folder opens: both sides saved (what can't be saved kept in this folder's
   *  .thinky/bak) and their editors stopped for good, so nothing is saved into the other folder.
   *  false if a page has a clash to settle first. */
  async leaveAll() {
    for (const p of this.tabs.panes) if (!(await this.canLeave(p))) return false;
    for (const p of this.tabs.panes) {
      for (const o of p.outlines) { await this.keepCopy(o); o.readonly = true; }
      p.outlines = [];
    }
    this.active = null;
    return true;
  }
  /** The active pane changed or shows another place: the arrows, the sidebar's highlight and the
   *  phone bar's title follow. */
  here() {
    const t = this.tabs.tab();
    if (!t) return;
    const { kind, arg } = parsePlace(placeOf(t));
    // (for a look with one highlight that travels, app.css .nav::before: the row it is on or was last on, data-was, and which
    // way it goes, data-go: it stretches that way. None = it fades in or out where it is)
    document.querySelectorAll('.nav').forEach((el) => {
      const nav = /** @type {HTMLElement} */ (el), links = [...nav.querySelectorAll('a')], from = links.findIndex((a) => a.hasAttribute('aria-current')), to = links.findIndex((a) => a.dataset.view === kind);
      if (to >= 0) links.forEach((a, k) => a.toggleAttribute('data-was', k === to));
      if (from >= 0 && to >= 0 && from !== to) nav.dataset.go = to > from ? 'down' : 'up'; else if (from !== to) delete nav.dataset.go;
      links.forEach((a, k) => (k === to ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    });
    const bar = $('#topbar .t');
    if (bar) bar.textContent = VIEW_NAMES[kind] ?? (arg || '');
    // the phone bar's Go to date shows on the Journals list only: on a page, its name keeps the room
    $('#topbar')?.classList.toggle('journals', kind === 'journals');
    $('#topbar')?.classList.remove('away', 'titled'); // (another place: the bar is there, its name waits)
    this.barUp = 0;
    const add = $('#addnote'); // phones: "+" adds a note (Journals list: to today), where there are notes
    if (add) { add.hidden = !['journals', 'page', 'zoom'].includes(kind); add.classList.remove('away'); }
    this.updateHistBar();
  }

  // ----- small services used by editors and views -----
  /** A short message at the bottom; action {label, run}: a button in it (e.g. Undo), or a list of
   *  them (Build 61: Undo and Open after Move to page). */
  toast(msg, ms = 3200, action = null) {
    let t = $('#toast');
    const fresh = !t; // (the first message: made now, so it fades in too)
    if (!t) { t = h('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg;
    // one button, several, or none: always a list here (.flat() turns one into a list of one)
    const acts = action ? [action].flat() : [];
    for (const a of acts) {
      const b = h('button', 'toast-act');
      b.type = 'button';
      b.textContent = a.label;
      b.onclick = () => { this.hideToast(); a.run(); }; // (a press hides the message, then does its job)
      t.append(b);
    }
    t.classList.toggle('has-act', acts.length > 0);
    const was = fresh || t.hidden || !!t.toastOut; // (not showing, or on its way out: it fades in)
    t.toastOut?.cancel(); // (one still fading out stays)
    t.toastOut = null;
    t.hidden = false;
    // (he asked, Nov 27: nothing appears or goes in an instant; the message fades in, rising a little)
    if (was && motionOn() && t.animate) {
      t.animate([{ opacity: 0, transform: `translateX(-50%) ${liquidOn() ? 'translateY(22px) scale(.86)' : 'translateY(6px)'}` }, { opacity: 1, transform: 'translateX(-50%)' }],
        lively({ duration: OPEN_MS, easing: EASE }));
    }
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => this.hideToast(), ms);
  }
  /** The message at the bottom goes: it fades out (a small pop-up's quick 150 ms), then hides. */
  hideToast() {
    const t = $('#toast');
    clearTimeout(this.toastT);
    if (!t || t.hidden) return;
    if (!motionOn() || !t.animate) { t.hidden = true; return; }
    const a = t.animate([{ opacity: 1, transform: 'translateX(-50%)' }, { opacity: 0, transform: 'translateX(-50%) translateY(4px)' }], { duration: CLOSE_MS, easing: GENTLE, fill: 'forwards' });
    t.toastOut = a;
    a.finished.then(() => { if (t.toastOut === a) { t.hidden = true; t.toastOut = null; a.cancel(); } }, () => {});
  }
  /** The tour from the first start (start.rs), at any time (Settings → Help, the command list): pages of it
   *  that are gone come back. */
  async openTour() {
    try {
      const name = await call('tour');
      await this.refreshNames();
      this.go('page', name);
    } catch (e) { this.toast(String(e?.message ?? e), 6000); }
  }
  /** The website, with pictures of what thinky does. */
  openGuide() { this.openUrl('https://srikanthiyer.com/thinky/'); }
  async openUrl(url) {
    if (/^leanoutliner:/i.test(url) && (await this.openLink(url))) return; // (a page or note of these notes: here)
    const T = window.__TAURI__;
    if (T?.opener?.openUrl) T.opener.openUrl(url).catch((e) => this.toast(String(e)));
    else window.open(url, '_blank', 'noopener');
  }
  showImage(src) {
    const back = h('div', 'modal-back lightbox', `<img src="${esc(src)}" alt="">`);
    // a box of its own for the keyboard and screen readers too (review claim R11c, Nov 22): Esc
    // closes it, Tab can't reach the page behind it, and the keyboard goes back where it was
    back.setAttribute('role', 'dialog');
    back.setAttribute('aria-modal', 'true');
    back.setAttribute('aria-label', 'Picture (Esc or a click closes it)');
    back.tabIndex = -1; // it can hold the keyboard itself
    const was = document.activeElement; // what had the keyboard before
    const close = () => {
      back.remove(); // the picture goes
      document.removeEventListener('keydown', onKey, true); // and so does its key handler
      if (was instanceof HTMLElement && was.isConnected) was.focus({ preventScroll: true }); // keyboard back
    };
    const onKey = (e) => {
      if (!back.isConnected) { document.removeEventListener('keydown', onKey, true); return; } // closed another way (Android Back)
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } // Esc closes it
      else if (e.key === 'Tab') e.preventDefault(); // nothing else to go to while it's open
    };
    back.onclick = close; // a click anywhere closes it, as before
    document.addEventListener('keydown', onKey, true); // first to see each key while it's open
    document.body.append(back);
    back.focus({ preventScroll: true }); // the keyboard is in the picture's box
  }
  workflow() { return this.summary?.config?.workflow || 'todo'; }
  /** Block references in el (render.js: span.bref[data-ref]) show the words of the note they name
   *  (its first line) and lead to it (data-page/data-line, editor.js click). The notes are looked up
   *  by id, together, a moment after drawing, each id once until something is saved or changed
   *  elsewhere (refCache). An id no note has keeps "↗ block". */
  blockRefs(el) {
    (this.refWait ??= new Set()).add(el);
    if (this.refT) return;
    this.refT = setTimeout(async () => {
      this.refT = 0;
      const spans = [...this.refWait].flatMap((x) => [.../** @type {NodeListOf<HTMLElement>} */ (x.querySelectorAll('.bref[data-ref]:not([data-page])'))]);
      this.refWait.clear();
      const cache = (this.refCache ??= new Map());
      const ask = [...new Set(spans.map((x) => x.dataset.ref))].filter((id) => !cache.has(id));
      if (ask.length) {
        try { (await call('blocks_by_id', { ids: ask })).forEach((hit, k) => cache.set(ask[k], hit)); } catch { return; }
      }
      for (const x of spans) {
        const hit = cache.get(x.dataset.ref);
        if (!hit || !x.isConnected) { x.title = 'Block reference: no note has this id'; continue; }
        const line = hit.text.split('\n')[0];
        const r = renderBlock(line);
        x.innerHTML = (r.marker ? `<span class="mk">${esc(r.marker)}</span> ` : '') + (r.html || '…');
        for (const a of x.querySelectorAll('a, .bref')) { // (no links inside: the whole of it leads to the note)
          const sp = h('span', a.className.replace(/\bbref\b/, ''), a.innerHTML);
          a.replaceWith(sp);
        }
        Object.assign(x.dataset, { page: hit.page, line: hit.line });
        x.title = `Block reference (${hit.page})`;
      }
    }, 0);
  }
  editing(outline, on) {
    this.active = on ? outline : (this.active === outline ? null : this.active);
    if (on) this.outlines.forEach((o) => o !== outline && o.clearSel());
    else if (outline.behind) setTimeout(() => this.catchUp(outline), 0); // (after Esc has selected the note)
    this.updateToolbar();
    this.pinSoon();
  }
  /** Long pages keep the parents of the note at the top of the screen pinned there (editor.js
   *  pinParents); worked out once per frame while scrolling. On a phone, not while typing: the
   *  keyboard leaves little room. */
  pinSoon() {
    if (this.pinF) return;
    this.pinF = requestAnimationFrame(() => this.pinNow());
  }
  /** The same, at once. */
  pinNow() {
    cancelAnimationFrame(this.pinF);
    this.pinF = 0;
    const fb = $('#findbar');
    for (const p of this.tabs.panes) { // each side has its own (a hidden one, in a narrow window, none)
      if (!p.outlines.length || !p.el.offsetParent) continue;
      const cs = getComputedStyle(p.el);
      const narrow = cs.overflowY === 'visible';
      const late = this.find.late(p.el), out = (/** @type {any} */ (p.el).letOut || 0) + late; // (find.js still: as Find's bar comes and goes)
      const top = (narrow ? $('#topbar').getBoundingClientRect().bottom : p.el.getBoundingClientRect().top + out) + (narrow ? (fb.hidden ? 0 : fb.getBoundingClientRect().height) + late : 0);
      const typing = narrow && p.outlines.some((o) => o.cur !== null);
      // sticky rows stop at the scrolling part's padding: in a wide window that's the pane's, so they
      // go up by as much to sit right under the top strip
      const z = (p.el.offsetWidth ? p.el.getBoundingClientRect().width / p.el.offsetWidth : 1) || 1; // text size zooms the pane, not the top bar
      const stick = narrow ? top / z : out / z - parseFloat(cs.paddingTop);
      for (const o of p.outlines) o.pinParents(top - late / 100, stick, typing); // (as Find's bar starts to move, half a pixel ahead: the page's place is rounded then, and a row at the very edge came, or went, for one frame)
      if (narrow) document.documentElement.classList.toggle('has-pins', p.outlines.some((o) => !o.pins.hidden)); // (the bar's fade goes under them)
      // a wide window: scrolling a note into view (typing, find) keeps it below the pinned rows
      if (!narrow) {
        const rows = Math.max(0, ...p.outlines.map((o) => (o.pins.hidden ? 0 : o.pins.firstChild.childElementCount)));
        const pad = rows ? `${8 + rows * PIN_H}px` : '';
        if (p.el.style.scrollPaddingTop !== pad) p.el.style.scrollPaddingTop = pad;
      }
    }
  }
  selecting(outline, on) {
    if (on) { this.active = outline; this.outlines.forEach((o) => o !== outline && o.clearSel()); }
    this.updateToolbar();
  }
  updateToolbar() {
    const narrow = window.matchMedia('(max-width: 860px), (pointer: coarse)').matches;
    const o = this.active;
    const tb = $('#toolbar');
    const text = this.textTa?.isConnected && document.activeElement === this.textTa; // (a page's properties box)
    tb.hidden = !(narrow && (text || (o && (o.cur !== null || o.sel))));
    tb.classList.toggle('tb-text', !!text);
    document.documentElement.classList.toggle('tb-on', !tb.hidden); // (Build 49: what floats at the bottom moves up)
    if (tb.hidden) $('#addnote')?.classList.remove('away'); // (done typing: the "+" is back)
    const typing = !tb.hidden && !text && !!document.querySelector('textarea.ed');
    $('#topbar')?.classList.toggle('typing', typing); // (typing in a note: the bar out of the way; not for selected notes)
    // Build 44 (he said go): the bar's strip is given to the notes while it's away, so the top of a
    // small screen isn't left empty above the keyboard (app.css html.typing-in)
    document.documentElement.classList.toggle('typing-in', typing);
    if (!tb.hidden) this.fitTools?.(); // (which tools show may have changed: the fades at its edges too)
  }
  /** Press and hold (or right-click) the phone bar's Back or Forward: the places that way in this tab,
   *  nearest first (at most 12), as a browser lists them; picking one goes there in one step. */
  historyMenu(btn) {
    const T = this.tabs, t = T.tab();
    if (!t) return;
    const dir = btn.dataset.h === 'back' ? -1 : 1;
    const places = dir < 0 ? t.hist.slice(0, t.at).reverse() : t.hist.slice(t.at + 1);
    if (!places.length) return;
    const items = places.slice(0, 12).map((place, i) => ({ label: T.label(place).text, run: () => T.move(dir * (i + 1)) }));
    menu(btn, [{ head: dir < 0 ? 'Back to' : 'Forward to' }, ...items], { cls: 'hist-menu' });
  }
  /** Phones (Build 39, he picked it, Nov 9): the bar goes up out of sight while a finger scrolls the page
   *  down and comes back when it scrolls up a little (36px), at the top or the end of the page, or with a
   *  touch at the very top; away from the top it sits on the page mostly solid (.lifted); the page's name
   *  shows in it once the big title is out of sight (.titled). Only a finger's scrolling hides it. */
  barScroll() {
    const top = document.getElementById('topbar');
    if (!top || !(this.narrowMQ ??= matchMedia('(max-width: 860px)')).matches) return;
    const y = window.scrollY, dy = y - (this.barY ?? y);
    this.barY = y;
    const pane = this.pane.el, title = pane.querySelector('.page-title, .day-head .page-title'), head = pane.querySelector('.weekday, .ns-path, .page-title');
    // (Starling's light scrolls away under the bar: the bar covers it only once the first words come up to it: the page's name, or its day or path above that)
    const lit = !!pane.style.getPropertyValue('--sky-x') && parseFloat(pane.style.getPropertyValue('--sky-h')) > 0;
    const lifted = y > 4 && !(lit && head && head.getBoundingClientRect().top > top.offsetHeight);
    if (top.classList.contains('lifted') !== lifted) top.classList.toggle('lifted', lifted);
    const titled = !!title && title.getBoundingClientRect().bottom < top.offsetHeight;
    if (top.classList.contains('titled') !== titled) top.classList.toggle('titled', titled);
    const end = y + innerHeight >= document.documentElement.scrollHeight - 4;
    if (y < 48 || end || document.body.classList.contains('drawer')) { top.classList.remove('away'); this.barUp = 0; return; }
    if (Date.now() - (this.touchedAt || 0) > 1000 || !dy) return;
    if (dy > 0) { this.barUp = 0; if (y > 60) top.classList.add('away'); }
    else if ((this.barUp = (this.barUp || 0) - dy) > 36) top.classList.remove('away');
  }
  /** Phones: the "+" steps aside while a finger scrolls the page down and comes back when it scrolls
   *  up or reaches the top. Only scrolling by a finger counts (touchedAt): the app's own scrolling
   *  (to a note being typed in, back to where a page was) leaves it as it is. */
  fabScroll() {
    const y = window.scrollY, last = this.fabY ?? y;
    this.fabY = y;
    const add = $('#addnote');
    if (!add || add.hidden) return;
    if (y < 48) add.classList.remove('away');
    else if (Date.now() - (this.touchedAt || 0) < 1000 && Math.abs(y - last) > 3) add.classList.toggle('away', y > last);
  }
  /** The phone's "+": a new note at the end of the page shown, or of today on the Journals list (the
   *  first day there), typing in it (Outline.addAtEnd). */
  async addNote() {
    const { kind } = parsePlace(placeOf(this.tabs.tab()));
    const isToday = (x) => x.journal?.join() === today().join(); // a note list that is today's journal page
    let o = kind === 'journals' ? this.pane.outlines.find(isToday) : this.pane.outlines[0];
    // the app stayed open past midnight and the list still starts on yesterday: it is drawn again
    // (typing in it is saved first), then the new note goes into the new day (audit finding 6, Nov 23)
    if (!o && kind === 'journals' && await this.newDay(true).catch(() => false)) o = this.pane.outlines.find(isToday);
    if (o) {
      this.unfoldFor(o); // (today folded: it opens first, so the new note shows)
      o.addAtEnd();
      // the new note in view at once (he asked: he had to look for it), and again once the phone's
      // keyboard has come up and the screen got shorter
      const show = () => o.ta?.isConnected && o.ta.scrollIntoView({ block: 'center' });
      show();
      const vv = window.visualViewport;
      if (vv) {
        const again = () => { vv.removeEventListener('resize', again); show(); };
        vv.addEventListener('resize', again);
        setTimeout(() => vv.removeEventListener('resize', again), 1500);
      }
    }
    else if (kind === 'journals') this.toast('Today’s journal is still opening. Try again in a moment.', 2500);
  }
  /** After midnight (audit finding 6, Nov 23): a Journals list drawn yesterday still starts on yesterday,
   *  marked as today, and typing there goes into yesterday's page. Each side showing Journals whose
   *  days are drawn but none of them is today is drawn again, so today is on top. Not while one of its
   *  days is in use (a note being edited, typing not saved yet, notes selected, a clash, a menu open),
   *  unless force (the phone's "+": he asked for today; drawing again saves the typing first).
   *  Resolves true when a side was drawn again. Called when coming back to the app, on file notices,
   *  and once a minute (a laptop left open overnight). */
  async newDay(force = false) {
    const t = today().join(); // today's date, as each day's note list holds its date
    let drawn = false; // whether any side was drawn again
    for (const p of this.tabs.panes) {
      if (parsePlace(placeOf(this.tabs.tab(p))).kind !== 'journals') continue; // this side shows another page
      if (!p.outlines.length) continue; // its days are still being read (or can't be): nothing to compare yet
      if (p.outlines.some((o) => o.journal?.join() === t)) continue; // today is there: nothing to do
      if (!force && p.outlines.some((o) => o.busy())) continue; // he is using it: left until he stops
      await this.draw(p); // drawn again: today first
      drawn = true;
    }
    return drawn;
  }
  /** Editing starts on note i of outline o while the same page, open on the other side (x), has typing
   *  not saved yet, or a save on its way, or o missed a save from there (behind). So that this side
   *  never edits an older copy of a note (saving that would clash with his own words):
   *  - the simple case, the typing in one note while both read the same version of the file: it
   *    comes over at once (Outline.takeFrom; nothing can be typed in between): 'took';
   *  - else that side stops editing and saves first, this side reads the page again, then the
   *    clicked note opens, found again by its words (editAfterSave): 'wait';
   *  - nothing newer there: null (edit straight away). */
  takeOver(o, i, caret) {
    const x = this.outlines.find((y) => y !== o && sameFile(y, o) && (y.dirty || y.saving) && !y.conflict);
    if (!x && !o.behind) return null;
    if (x && !x.saving && !x.readonly && !o.dirty && !o.saving && !o.conflict && !o.readonly && !o.behind && o.hash === x.hash && oneNoteApart(x, o)) {
      x.stopEdit();
      o.takeFrom(x);
      return 'took';
    }
    if (o.conflict || o.readonly) return null;
    const w = {};
    w.done = this.editAfterSave(o, i, caret, w).catch(() => {}).finally(() => this.opening.delete(w));
    this.opening.add(w);
    return 'wait';
  }
  /** takeOver's second way: the other side's typing is saved first (and this side's, if any), this
   *  side reads the page again, then note i opens, found again by its words. Meanwhile what he types
   *  goes into a hidden box that has the keyboard (so pasting, accents, AltGr and IME work), and
   *  Enter, Tab, Shift+Tab, Esc, Backspace or Delete with that box empty are kept as steps; when the
   *  note opens it all goes in, the steps done by the editor as if typed there (replay); a word still
   *  being made with an input method is waited for (it goes in as committed, once). Esc before
   *  anything lets it go. A save that takes long says so, and it keeps waiting (opening an older copy
   *  would clash with his own words). Nothing opens if he goes on elsewhere meanwhile; what he typed
   *  then is kept in .thinky/bak and shown, never dropped without a word. w.keep(): stop waiting and
   *  keep what was typed so (saveAll, when it can't wait any longer). */
  async editAfterSave(o, i, caret, w = {}) {
    const seq = this.editSeq = (this.editSeq || 0) + 1;
    const before = o.shape(), was = o.blocks[i]?.text ?? '';
    const box = h('textarea', 'ed-wait');
    box.setAttribute('aria-label', 'The note opens in a moment; what you type goes into it');
    const r = o.blockDiv(i)?.getBoundingClientRect();
    if (r) Object.assign(box.style, { left: r.left + 'px', top: r.top + 'px' }); // (an IME's list shows there)
    document.body.append(box);
    box.focus({ preventScroll: true });
    const steps = [];
    const WAIT = 'Saving the other side first…';
    let left = false, done = false, composing = false, composed = null, kept = false;
    // a word being made with an input method (Japanese, Chinese…) goes into the box when it's committed
    box.addEventListener('compositionstart', () => { composing = true; });
    box.addEventListener('compositionend', () => { composing = false; composed?.(); });
    box.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      const key = e.key;
      if (key === 'Escape' && !steps.length && !box.value) { e.preventDefault(); e.stopPropagation(); left = true; return; } // never mind
      const step = (key === 'Enter' && (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey)) || key === 'Tab' || key === 'Escape'
        || ((key === 'Backspace' || key === 'Delete') && !box.value);
      if (!step) return; // (words, Shift+Enter, pasting… go into the box itself)
      e.preventDefault();
      e.stopPropagation();
      steps.push({ text: box.value, key, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey });
      box.value = '';
    });
    box.addEventListener('paste', (e) => { // kept as a paste: the editor makes an outline of an outline, a picture of a picture…
      e.preventDefault();
      steps.push({ text: box.value, paste: { text: e.clipboardData?.getData('text/plain') ?? '', files: [...(e.clipboardData?.files || [])] } });
      box.value = '';
    });
    // (he clicked elsewhere; not when another window took the keyboard: it comes back to the box)
    box.addEventListener('blur', () => setTimeout(() => { if (!done && document.activeElement !== box) left = true; }));
    const gone = () => left || seq !== this.editSeq || !this.outlines.includes(o) || this.outlines.some((y) => y.cur !== null);
    const finish = () => { // (once) the box's words taken, the box gone
      if (done) return;
      done = true;
      if (box.value) steps.push({ text: box.value });
      box.remove();
      const t = $('#toast');
      if (t?.textContent.startsWith(WAIT)) t.hidden = true;
    };
    const lost = (keepalive = false) => { // (once) what he typed, if it can't go in: .thinky/bak, and a message
      if (kept) return;
      kept = true;
      return this.keepTyped(o, steps.map((st) => [st.text, st.paste?.text].filter(Boolean).join(' ')).join(' ').trim(), 'What you typed while the note was opening', keepalive);
    };
    w.keep = (keepalive) => { left = true; finish(); return lost(keepalive); };
    const slow = setTimeout(() => { if (!gone()) this.toast(`${WAIT} What you type goes into the note as soon as it opens.`, 120000); }, 1500);
    o.waiting = true; // (catchUp leaves it to this)
    try {
      const all = this.outlines.filter((y) => sameFile(y, o));
      for (const y of all) if (y !== o) y.stopEdit();
      await Promise.all(all.map((y) => y.flush()));
      if (!gone()) {
        o.clearSel();
        if (!o.dirty && !o.conflict) await o.reload(); // (as the file is now, with the other side's typing)
      }
    } catch { /* (a save that failed says so itself) */ } finally {
      o.waiting = false;
      clearTimeout(slow);
    }
    // a word still being composed: the note opens once it's committed (taken half-made, it would go in
    // twice, or unconverted); after 10 s, as it is
    if (composing && !gone()) {
      await new Promise((res) => { composed = () => setTimeout(res); setTimeout(res, 10000); });
      if (document.activeElement !== box) left = true; // (it ended because he clicked elsewhere)
    }
    finish();
    if (gone() || o.conflict) { await lost(); return; }
    const j = findAgain(before, i, o.blocks);
    if (j === null) { await lost(); return; }
    kept = true; // (from here it goes into the note; replay keeps what can't)
    o.edit(j, caretAgain(was, o.blocks[j].text, caret), true);
    await this.replay(o, steps);
  }
  /** What he typed while a note was opening (editAfterSave), into it now: the words at the caret, and
   *  each step (Enter, Tab…) done by the editor as if pressed there. */
  async replay(o, steps) {
    for (const [k, st] of steps.entries()) {
      const ta = o.ta;
      if (!ta) { // (after Esc there's no box any more: keep what didn't go in)
        await this.keepTyped(o, steps.slice(k).map((x) => [x.text, x.paste?.text].filter(Boolean).join(' ')).join(' ').trim(), 'What you typed after Esc');
        return;
      }
      if (st.text) o.insertAtCaret(st.text);
      if (st.paste) { // as a paste into the box (the editor's own paste does what it does with it; plain words go in here)
        const dt = new DataTransfer();
        if (st.paste.text) dt.setData('text/plain', st.paste.text);
        for (const f of st.paste.files) dt.items.add(f);
        const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
        o.ta.dispatchEvent(ev);
        if (!ev.defaultPrevented && st.paste.text && o.ta) o.insertAtCaret(st.paste.text);
      }
      if (!st.key || !o.ta) continue;
      // Backspace / Delete inside the words: done here (a key sent from a script doesn't delete), a whole
      // letter at a time (an emoji is two characters to JavaScript); at either end the editor joins notes
      const box = o.ta, a = box.selectionStart, z = box.selectionEnd, v = box.value;
      const letters = (t) => [...new Intl.Segmenter().segment(t)];
      if (st.key === 'Backspace' && z > 0) { o.snap(); box.setRangeText('', z > a ? a : letters(v.slice(0, a)).pop().index, z, 'end'); o.typed(); continue; }
      if (st.key === 'Delete' && (z > a || z < v.length)) { o.snap(); box.setRangeText('', a, z > a ? z : z + letters(v.slice(z))[0].segment.length, 'end'); o.typed(); continue; }
      box.dispatchEvent(new KeyboardEvent('keydown', { key: st.key, shiftKey: st.shiftKey, ctrlKey: st.ctrlKey, metaKey: st.metaKey, altKey: st.altKey, bubbles: true, cancelable: true }));
    }
  }
  /** file: what the file holds now (Outline.save), for the other side to catch up with. */
  saved(outline, file = null) {
    this.savedAt = Date.now(); // when the app last saved a file (see refresh in start)
    // the phone's journal widget shows today's journal page only, so only a save of that page redraws it
    // (before Nov 23 every save of any page redrew it and decoded its pictures again; review claim 6, Nov 22)
    if (outline.journal?.join() === today().join()) window.LeanAndroid?.refreshWidget?.();
    this.refCache?.clear(); // (block references show the newest words when drawn again)
    const key = outline.name.toLowerCase();
    const isNew = !this.names.some((n) => n.exists && n.name.toLowerCase() === key);
    // a page icon (icon::) added, changed or removed shows next to its name everywhere straight away
    const iconAt = (t) => (t || '').match(/(?:^|\n)\s*icon::[ \t]*(.*)/i)?.[1].trim() ?? '';
    const icon = iconAt(outline.doc?.preamble) || iconAt(outline.doc?.blocks?.[0]?.text);
    if (isNew || icon !== (this.icons?.get(key) ?? '')) this.refreshNames();
    this.widgetTasksSoon();
    outline.behind = false; // (its save took in what the file had)
    this.sparkSaved(outline);
    if (this.keptAt) this.markKept(this.waiting()); // (saved after all, while put away)
    // the same page open on the other side shows what was just saved
    for (const o of this.outlines) if (o !== outline && sameFile(o, outline)) { o.behind = true; this.catchUp(o, file); }
  }
  /** Saved: a tiny spark by the page's title (a journal day's date) fades in and out (app.css
   *  .saved-mark). One element, moved to the title of the page just saved; it takes no room (no line
   *  moves), nothing per note. */
  sparkSaved(o) {
    const title = o.host?.closest?.('.sheet')?.querySelector('.page-title');
    if (!title) return;
    const m = this.savedMark ??= h('i', 'saved-mark');
    m.setAttribute('aria-hidden', 'true');
    m.classList.remove('on');
    if (m.parentNode !== title) title.append(m);
    void m.offsetWidth; // (start the fade again)
    m.classList.add('on');
  }
  /** Outline o is behind: the same page was saved from the other side (file: what it holds now, if
   *  known). It shows that now, keeping its reading place: one note changed, in place
   *  (Outline.takeSaved), else read again (notes selected there were picked in the older version:
   *  let go). A note open for editing with nothing typed opens again on the newer words
   *  (Outline.refresh). Not with typing of its own to save (that save takes the change in, as with
   *  changes made elsewhere), nor while it waits to open a note (editAfterSave reads it), nor during a
   *  clash; editing() tries again when its editing stops. */
  catchUp(o, file = null) {
    if (!o.behind || o.waiting || o.dirty || o.saving || o.conflict || !this.outlines.includes(o)) return;
    if (o.cur !== null) { o.refresh().catch(() => {}); return; }
    const at = this.readingPlace(o);
    if (o.takeSaved(file)) { this.backToPlace(o, at); return; }
    o.clearSel();
    o.reload().then((done) => { if (done) this.backToPlace(o, at); }, () => {});
  }
  /** The note at the top of outline o's side (wide windows: the side scrolls itself), to keep it
   *  there while o is drawn again: a note of o (found again by its words afterwards) or another. */
  readingPlace(o) {
    const p = this.paneOf(o.el);
    if (!p?.el.offsetParent || getComputedStyle(p.el).overflowY === 'visible') return null;
    const r = p.el.getBoundingClientRect();
    let blk = null;
    for (let y = r.top + 12; !blk && y < r.top + 240; y += 24) { // (below any pinned parents)
      const b = /** @type {HTMLElement} */ (document.elementFromPoint(r.left + r.width / 2, y)?.closest('.blk'));
      if (b && p.el.contains(b) && !b.closest('.pins')) blk = b;
    }
    if (!blk) return null;
    const off = blk.getBoundingClientRect().top - r.top;
    return o.el.contains(blk) ? { p, before: o.shape(), k: +blk.dataset.i, off } : { p, el: blk, off };
  }
  backToPlace(o, at) {
    if (!at || !at.p.el.isConnected) return;
    let el = at.el;
    if (!el) {
      const j = findAgain(at.before, at.k, o.blocks);
      if (j === null) return;
      o.ensureDrawn(j);
      el = o.blockDiv(j);
    }
    if (!el?.isConnected) return;
    const r = at.p.el.getBoundingClientRect();
    const z = (at.p.el.offsetWidth ? r.width / at.p.el.offsetWidth : 1) || 1; // (the text size zooms the side)
    at.p.el.scrollTop += (el.getBoundingClientRect().top - r.top - at.off) / z;
  }
  /** A zoomed-in note moved in its file (notes added above it): its tab's place says its new line. */
  zoomMoved(o) { this.tabs.replace(o.el, `#/zoom/${encodeURIComponent(o.name)}/${o.zoomLine}`); }
  recent() { return store.get('recent', []); }
  pushRecent(name) {
    const r = [name, ...this.recent().filter((n) => n.toLowerCase() !== name.toLowerCase())].slice(0, 10);
    store.set('recent', r);
    this.renderSideLists();
  }

  async refreshNames() {
    try { this.names = await call('pages'); } catch { /* vault not open */ }
    // pages with an icon:: (an emoji shown before their name everywhere)
    this.icons = new Map(this.names.filter((n) => n.icon).map((n) => [n.name.toLowerCase(), n.icon]));
    this.renderSideLists();
    this.tabs.paint(); // the tabs' names and icons
  }
  /** A page's icon (its icon:: emoji), ready to put before its name; '' without one. */
  icon(name) {
    const i = this.icons?.get(String(name).toLowerCase());
    return i ? `<span class="pg-ic" aria-hidden="true">${esc(i)}</span>` : '';
  }

  /** Does this key event trigger a Logseq action (single key combinations only)? */
  keyIs(e, action) {
    const ev = evChord(e);
    return (this.keyMap[action] || []).some((k) => !k.includes(' ') && same(parseChord(k), ev));
  }

  // ----- routing -----
  // The address (#/page/…) is the active pane's place; each tab has its own back/forward (tabs.js).
  go(kind, arg, opts = {}) {
    let hash = '#/' + kind + (arg !== undefined && arg !== null ? '/' + encodeURIComponent(arg) : '');
    if (kind === 'zoom') hash += '/' + (opts.line ?? 0);
    const how = this.tabs.how; // a Ctrl/Shift/middle click: a new tab, or the other side
    if (how) { this.tabs.how = null; this.tabs.open(hash, how, kind === 'zoom' ? null : opts.line ?? null); return; }
    this.pendingLine = opts.line ?? null;
    if (location.hash === hash) this.route();
    else location.hash = hash;
  }
  back() { return this.tabs.move(-1); }
  forward() { return this.tabs.move(1); }

  // ----- Undo and Redo across a page's outlines -----
  // Each outline keeps its own steps (a page has one; the Journals list one per day), and this list
  // says which outline each step was made in, newest last: Undo and Redo (the keys, the phone bar)
  // go back through the page's changes in the order they were made, whichever day they were in.
  // from: the outline asking; its own Undo when none is listed (it says if there's nothing).
  stepped(o) { this.steps.push(o); if (this.steps.length > 600) this.steps.splice(0, 100); this.redoSteps = []; }
  /** Outline o undid its newest step itself (a message's Undo button, find's replace): its entry goes too. */
  unstep(o) { const k = this.steps.lastIndexOf(o); if (k >= 0) { this.steps.splice(k, 1); this.redoSteps.push(o); } }
  /** Outline o's step with `newer` of its own after it is done with (undone in its file, or he was told why it can't be): its entry goes. */
  unlist(o, newer, list = this.steps) { for (let k = list.length - 1; k >= 0; k--) if (list[k] === o && newer-- === 0) { list.splice(k, 1); return; } }
  undo(from) { this.step(this.steps, this.redoSteps, (o) => o.undoStack.length, (o) => o.undo() === true, from); }
  redo(from) { this.step(this.redoSteps, this.steps, (o) => o.redoStack.length, (o) => o.redo() === true, from); }
  step(list, other, has, act, from) {
    const here = this.pane.outlines, live = this.outlines;
    let gone = null, n = 0; // (the page of the newest listed step that is no longer there, and how many such steps)
    // that step can't be undone any more: said, and nothing else happens. The next press goes on to `next`, the older change: never without a word
    const stop = (next) => {
      const [un, then] = list === this.steps ? ['undone', 'Undo again goes on to an older change'] : ['redone', 'Redo again goes on to a later change'];
      this.toast((gone.forgot ? `“${gone.name}” was changed somewhere else or refreshed, so earlier changes in it can’t be ${un}.` : `Earlier changes in “${gone.name}” can’t be ${un} any more.`) + (next ? ` ${then}, in “${next.name}”.` : list === this.steps && this.filing ? ' Undo again goes on to the captures filed before that.' : ''), 7000);
    };
    for (let k = list.length - 1; k >= 0; k--) {
      const o = list[k];
      if (!live.includes(o)) { list.splice(k, 1); if (list === this.steps) this.filing = null; if (o.refIn === this.pane) { gone ??= o; n++; } continue; } // its page is no longer open (a change after the filing that can't be undone first: the filing keeps its own Undo, in its box)
      // (a change in a day folded since: the day opens, so he sees what's undone;
      //  true: a step made in two pages at once, moving notes: its link keeps this list itself, move.js)
      if (!here.includes(o)) continue;
      if (!has(o)) { gone ??= o; n++; list.splice(k, 1); continue; }
      // (only the other half of a step made in two pages is gone: its link undoes both, or says why it can't)
      if (n === 1 && (list === this.steps ? o.undoStack : o.redoStack).at(-1).link?.parts?.some((p) => (p.o ?? p.src) === gone)) list.splice(k + 1, 0, gone);
      else if (gone) { stop(o); return; }
      this.unfoldFor(o);
      if (!act(o)) { list.splice(k, 1); other.push(o); }
      return;
    }
    if (gone && !gone.refIn) { stop(null); return; }
    const o = here.includes(from) && this.shows(from) ? from : this.mainOutline();
    if (list === this.steps && this.filing && !(o && has(o))) {
      const later = list.findLast((x) => has(x)); // (a change after it on the other side: that goes first)
      if (later) { this.toast(`First undo the newer changes in “${later.name}” (on the other side).`, 5000); return; }
      this.undoFiling().then((n) => n && this.toast(`${n} capture${n === 1 ? '' : 's'} back where ${n === 1 ? 'it was' : 'they were'}.`, 4000));
      return;
    }
    if (o) act(o);
  }
  /** Quick captures were filed (captures.js): one step of Undo, before every change made after it. The
   *  steps from before it are gone with the pages, drawn anew: they'd put a page back as it was then. */
  filed(id) { this.filing = id; this.steps = []; this.redoSteps = []; }
  /** Undo a filing in all its files at once (the last one). How many captures are back, or 0 (it said why:
   *  one of its pages was changed since). shortcut: no Redo of it, filing again is two presses. */
  async undoFiling(id = this.filing) {
    if (this.undoing) return 0;
    if (this.moving) { this.toast('The last move is still being saved. Try again in a moment.', 4000); return 0; } // (each unlocks the pages as it ends)
    this.undoing = true;
    let free = () => {};
    try {
      if (!(await this.readyToRename('undone'))) return 0;
      free = this.holdEdits();
      const n = await call('undo_captures', { undo: id });
      this.filing = null;
      this.steps = [];
      this.redoSteps = [];
      await this.refreshNames();
      this.redrawAll();
      await this.countCaptures();
      return n;
    } catch (e) {
      this.toast(said(e), 9000);
      // (refused: all is as it was, the pages' own steps too. Else it stopped half-way, or was undone already)
      if (!/changed since/.test(said(e))) { this.filing = null; await this.refreshNames(); this.redrawAll(); await this.countCaptures(); }
      return 0;
    } finally { free(); this.undoing = false; }
  }
  /** No note on the screen opens for typing until the answer is called: its page is about to be drawn anew from its file. */
  holdEdits() { const outs = this.outlines; for (const o of outs) o.locked = true; return () => { for (const o of outs) { o.locked = false; if (o.missed) o.reload(); } }; } // (missed: its file changed meanwhile)

  // the back and forward arrows (laptop strip and phone bar): greyed out when there is nowhere to go.
  // The strip's are each side's own; the phone bar's, the active side's.
  updateHistBar() {
    const T = this.tabs;
    (/** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('[data-h="back"], [data-h="forward"]'))).forEach((b) => {
      const nav = /** @type {HTMLElement} */ (b.closest('.hb-nav')), p = nav ? T.panes[+nav.dataset.p] : T.pane, t = p?.tabs[p.cur];
      b.disabled = b.dataset.h === 'back' ? !(t?.at > 0) : !(t && t.at < t.hist.length - 1);
    });
    this.updateHome();
  }
  /** Home greys out, like the arrows, where it would do nothing: on the Journals list, already at the
   *  top (today). It stays in its place, so the buttons beside it never move. Also while scrolling. */
  updateHome() {
    const T = this.tabs;
    // (cheap: it runs on every scroll frame. Which part scrolls is known from the window's width, as
    // app.css decides it, rather than asked of the styles, which made the browser redo them each
    // frame: Build 39)
    const narrow = this.narrowMQ ??= matchMedia('(max-width: 860px)');
    const states = this.homeStates ??= new Map();
    // (only the two bars are searched, not the whole page: a 3,000-note page made a page-wide search
    // ~20 ms a frame on a phone)
    const bars = [document.getElementById('histbar'), document.getElementById('topbar')];
    bars.flatMap((bar) => (bar ? [.../** @type {NodeListOf<HTMLButtonElement>} */ (bar.querySelectorAll('[data-a="home"]'))] : [])).forEach((b) => {
      const nav = /** @type {HTMLElement} */ (b.closest('.hb-nav')), p = nav ? T.panes[+nav.dataset.p] : T.pane, t = p?.tabs[p.cur];
      const top = p ? (narrow.matches ? scrollY : p.el.scrollTop) : 0;
      const key = t ? placeOf(t) : '';
      let journals = states.get(key);
      if (journals === undefined) { journals = !!t && parsePlace(key).kind === 'journals'; if (states.size > 50) states.clear(); states.set(key, journals); }
      const off = journals && top < 40;
      if (b.disabled !== off) b.disabled = off;
      // on today's journal Home's spot shows the calendar, anywhere else Home: the phone bar, and since
      // Build 41 each side's buttons in the laptop strip
      const bar = b.closest('#topbar') ?? nav;
      if (bar && bar.classList.contains('at-today') !== off) bar.classList.toggle('at-today', off);
    });
  }

  /** The address changed, or the browser stepped back or forward: the active pane follows. force:
   *  draw it even if it shows that place already (a link to the page that's open). */
  route(force = true) {
    const T = this.tabs;
    if (!T.ready) return; // still starting: start() draws what the address says
    const p = T.pane;
    T.fromAddress();
    T.paint();
    this.here();
    if (!force && !T.moved(p)) return;
    p.line = this.pendingLine;
    this.pendingLine = null;
    return this.draw(p);
  }

  /** A page whose changes clash with changes made elsewhere can't be left until he chooses which to
   *  keep: true (and the reason shown) if pane p has one. */
  stuckIn(p) {
    const o = p.outlines.find((x) => x.conflict);
    if (o) { o.banner.scrollIntoView({ block: 'center' }); this.toast('First choose which version of this page to keep.', 4500); }
    return !!o;
  }

  /** Draw pane p's place (its shown tab's), after saving what it showed. opts.restore: scroll back to
   *  where the tab was (starting); a tab shown again does that by itself. */
  async draw(p, opts = {}) {
    const T = this.tabs;
    // Moving quickly (Back twice, two clicks) starts a new draw while an earlier one still waits
    // for saving or reading: only the newest goes on, so pages never mix (see also pageView).
    const seq = p.seq = (p.seq ?? 0) + 1;
    const active = p === T.pane;
    if (active) {
      document.body.classList.remove('drawer');
      this.ac.close();
      this.closeLooks?.();
      this.find.close();
      this.attach?.close();
      this.find.undo = null; // a replace's Undo belongs to the page it was made on
      this.preview.hide();
    }
    // (typing on the other side not saved yet is saved now too: the page drawn here may be that one,
    // and it must show it, or editing it here would clash with his own words)
    const others = this.outlines.filter((o) => !p.outlines.includes(o) && (o.dirty || o.saving));
    await Promise.all([...p.outlines.map((o) => { o.stopEdit(); return o.flush(); }), ...others.map((o) => o.flush())]);
    if (seq !== p.seq) return;
    // a page with a clash stays until the user chooses: the pane goes back to it. Also when the same
    // place is opened again (Home on the Journals list): redrawing would drop the choice.
    if (this.stuckIn(p)) { T.undo(p); return; }
    // couldn't save (e.g. the file is offline): keep a copy of the typing before leaving
    for (const o of p.outlines) {
      if (!o.dirty || o.readonly) continue;
      await this.keepCopy(o);
      if (seq !== p.seq) return;
    }
    const t = T.tab(p);
    const left = p.drawn?.t; // the tab it showed until now keeps how far down it was
    if (left && left !== t && p.restoring !== left && getComputedStyle(p.el).overflowY !== 'visible') left.top = Math.round(p.el.scrollTop);
    const restore = opts.restore || (left && left !== t);
    T.drew(p);
    if (p.outlines.includes(this.active)) this.active = null;
    p.outlines = [];
    this.updateToolbar();
    const { kind, arg, line: zoomLine } = parsePlace(placeOf(t));
    const line = p.line ?? null;
    p.line = null;
    p.obs?.disconnect(); // the journals' "load older days" watcher belongs to the old view
    p.obs = p.watch = p.anchor = null;
    const view = h('div', 'view');
    view.dataset.kind = kind; // (wide mode leaves Settings at its reading width)
    const place = placeOf(t), arriving = p.arriving = () => { if (seq === p.seq && p.arrived !== place) { p.arrived = place; arrive(p.el); } };
    p.el.replaceChildren(view);
    if (active) window.scrollTo(0, 0); // phones and narrow windows scroll the whole page,
    p.el.scrollTop = 0; // wide windows just the pane under the top strip
    // (no notes folder: the welcome screen until one was ever chosen, else Settings, to choose again)
    if (active) document.documentElement.classList.toggle('welcome', kind === 'welcome');
    if (!this.vaultOpen && kind !== 'settings' && kind !== 'welcome') { if (active) this.go(store.get('vault', '') ? 'settings' : 'welcome'); return; }
    try {
      if (kind === 'journals') await this.journalsView(view);
      else if (kind === 'page' || kind === 'zoom') await this.pageView(view, arg, zoomLine, line);
      else if (kind === 'pages') await pagesView(this, view);
      else if (kind === 'tags') await tagsView(this, view);
      else if (kind === 'props') await propsView(this, view, arg);
      else if (kind === 'todos') await todosView(this, view);
      else if (kind === 'settings') await settingsView(this, view, arg);
      else if (kind === 'welcome') (await import('./welcome.js')).welcomeView(this, view); // (loaded only when it shows)
      else await this.journalsView(view);
    } catch (e) {
      view.append(h('p', 'err', esc('Something went wrong: ' + e)));
      call('log', { msg: `view ${kind}: ${e?.stack || e}` }).catch(() => {});
    }
    if (restore && seq === p.seq) T.scrollBack(p, t);
    arriving();
    if (seq === p.seq) this.unsplash();
  }

  /** The start-up drawing (index.html #splash) fades once the first page is drawn: only ever once. */
  unsplash() {
    const s = document.getElementById('splash');
    if (!s || s.classList.contains('done')) return;
    s.classList.add('done');
    setTimeout(() => s.remove(), 300);
    this.barsLater?.(); // (the phone's bars: from the drawing's cream to the look's colour)
    this.barsLater = null;
  }

  // ----- views -----
  async journalsView(view) {
    if (this.noAccess) view.append(accessCard('Your notes can’t be read yet'));
    // (Go to date: the calendar button in the top strip / phone bar, or g d)
    const list = h('div');
    view.append(list);
    // Build 44 (a review found Enter in today's notes eight times slower once 300 days had been scrolled
    // through: the browser went over every day's rows for each change): a day that is off the screen
    // (on a phone, where the whole page scrolls: more than 1.5 screens away) is marked `far`, and the
    // browser leaves it undrawn until it comes near again (app.css). Its notes stay in the page as they
    // are, so find, undo and saving work as before. A new text size measures them again (`textSize`).
    list.farObs = new IntersectionObserver((es) => { for (const x of es) x.target.classList.toggle('far', !x.isIntersecting); }, { rootMargin: '150% 0px' });
    const more = h('button', 'btn ghost more', 'Show older days');
    more.style.visibility = 'hidden'; // (until the first days are there: it showed at the top of the empty page, and jumped down twice, Dec 28)
    view.append(more);
    let end = today();
    let first = true;
    let loading = false;
    let prev = null; // the last day shown (a Date): days between it and the next one shown have no notes (quietRun)
    // Each step waits for the notes; if another page was opened meanwhile (this list is no longer on
    // screen), stop: the days must not join the new page's outlines (its undo, "t o", saving…).
    const loadBatch = async () => {
      if (loading || more.hidden || !more.isConnected) return;
      loading = true;
      more.disabled = true;
      let days = [];
      try {
        days = await call('journals', { end, count: 5, include_end: first });
        const shown = [];
        for (const d of days) {
          if (!list.isConnected) return;
          const dt = dateOf(d.date);
          const q = prev && this.quietRun(list, prev, dt);
          if (q) list.append(q);
          prev = dt;
          const sec = await this.daySheet(list, d);
          if (sec) shown.push([d.name, sec.querySelector('.day-refs')]);
        }
        this.addUnlinked(shown, true); // not waited for: the days show first
      } finally {
        loading = false;
        more.disabled = false;
        more.style.visibility = '';
      }
      if (!list.isConnected) return;
      first = false;
      if (days.length) {
        const last = dateOf(days[days.length - 1].date);
        last.setDate(last.getDate() - 1);
        end = ymd(last);
      }
      more.hidden = days.length < 5;
      // still near the bottom (a tall window, or short days)? keep going
      if (!more.hidden && more.getBoundingClientRect().top < innerHeight + 800) setTimeout(loadBatch, 0);
    };
    more.onclick = loadBatch;
    const pane = this.paneOf(view);
    if (pane) { pane.farObs?.disconnect(); pane.farObs = list.farObs; } // (the list before this one is gone)
    await loadBatch();
    if (!more.isConnected || !pane) return; // moved on to another page meanwhile
    // scrolling near the end loads older days by itself (the button stays, just in case).
    // What scrolls: the pane in a wide window, the whole page in a narrow one (redone when that
    // changes, or when the pane moves to the other side).
    const watch = () => {
      pane.obs?.disconnect();
      const box = view.parentElement;
      if (!box || !more.isConnected) return;
      const root = getComputedStyle(box).overflowY === 'visible' ? null : box;
      pane.obs = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) loadBatch(); }, { root, rootMargin: '0px 0px 800px 0px' });
      pane.obs.observe(more);
    };
    pane.watch = watch;
    watch();
  }

  /** Build 60 (he asked, Nov 25; version 2e of the quiet-days mock-ups): the days between two days in the
   *  Journals list (newer and older, Dates) that have no notes, "quiet days". A faint + sits on the line
   *  that ends the newer day, where the notes' dots are; a tap opens their dates right there, close
   *  together, up to three in view, a longer run scrolling with the next ones fading out (tap again to
   *  close). A tap on a date puts that day in its place in the list, its first note open to write in
   *  (its file is made only once something is written, like today's). A run longer than a year shows its
   *  newest year. Null when there are no days between. app.css .quiet
   *  Build 61 (he asked, Nov 25: "it should slide open ... instead of a quick cut"): the dates open the way
   *  the menus do (dom.js grow: out of the +, 0.2 s, the menus' curve) while the room under the + opens
   *  with them, pushing the older days down smoothly; a second tap folds them back into the + (0.15 s)
   *  as the room closes. Nothing moves when animations are off (motionOn). */
  quietRun(list, newer, older) {
    const dates = [];
    for (const d = new Date(newer); d.setDate(d.getDate() - 1), d > older && dates.length < 366;) dates.push(new Date(d));
    if (!dates.length) return null;
    const n = dates.length;
    const q = h('div', 'quiet');
    q.innerHTML = `<button type="button" class="q-mark" aria-expanded="false" title="${n === 1 ? 'A day' : `${n} days`} with no notes" aria-label="${n === 1 ? 'A day' : `${n} days`} with no notes: show ${n === 1 ? 'it' : 'them'}"><i></i></button>`;
    const mark = /** @type {HTMLElement} */ (q.firstElementChild);
    // Build 62: the two lines that split open like a book's pages (app.css .q-edge)
    q.append(h('i', 'q-edge top'), h('i', 'q-edge bot'));
    const label = (d) => d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    let wheel = null;
    let count = null;
    const mid = () => {
      // the row marked (the + beside it): the top one; in a long run (a wheel of three rows, app.css
      // .q-wheel.long) the one in the middle, which scrollTop / a row's height counts too; it says where it is
      const rows = wheel.children, r = /** @type {HTMLElement} */ (rows[0])?.offsetHeight || 20, k = Math.round(wheel.scrollTop / r);
      for (let i = 0; i < rows.length; i++) rows[i].classList.toggle('mid', i === k);
      wheel.classList.toggle('scrolled', wheel.scrollTop > 2);
      if (count) count.textContent = `${Math.min(k + 1, n)} of ${n}`;
      // Build 62 (his note of Nov 26): a small arrow above or below where there are more days to scroll to
      q.classList.toggle('can-up', wheel.scrollTop > 2);
      q.classList.toggle('can-down', wheel.scrollTop + wheel.clientHeight < wheel.scrollHeight - 2);
    };
    // the short lines before the dates in view, and where they are from the +
    const marks = () => { const w = wheel.getBoundingClientRect(); return [...wheel.querySelectorAll('i')].flatMap((el) => { const r = el.getBoundingClientRect(); return r.top > w.top && r.bottom < w.bottom ? [{ ...spotFrom(mark, el), el, w: 12 }] : []; }); };
    let moving = []; // the opening or closing movement under way (a tap meanwhile turns it round)
    mark.onclick = () => {
      const on = mark.getAttribute('aria-expanded') !== 'true';
      mark.setAttribute('aria-expanded', String(on));
      // the room it takes now, partway through a movement too (its height and the space above and below the dates)
      const now = () => { const c = getComputedStyle(q); return { height: `${q.getBoundingClientRect().height}px`, paddingTop: c.paddingTop, paddingBottom: c.paddingBottom }; };
      const from = now();
      for (const a of moving) a.cancel();
      moving = [];
      q.classList.remove('moving', 'closing');
      if (!on) { // closing: the dates fold back into the + as the room under it closes, then go
        if (!wheel || !motionOn()) { q.classList.remove('open'); if (wheel) { wheel.hidden = true; if (count) count.hidden = true; } return; }
        q.classList.remove('open');
        const to = now(); // (the room once closed)
        q.classList.add('open', 'moving', 'closing'); // (closing: the two lines come back together)
        const room = q.animate([from, to], { duration: SLIDE_CLOSE_MS, easing: GENTLE }); // (gently: Build 62)
        fan(mark, marks(), true, 14, () => q.getBoundingClientRect().bottom); // (a glass look: the dates' marks run back into the +)
        const fold = grow(wheel, this.quietSpot(wheel, mark), true, true);
        moving = fold ? [room, fold] : [room];
        room.finished.then(() => {
          q.classList.remove('open', 'moving', 'closing');
          wheel.hidden = true;
          if (count) count.hidden = true;
          moving = [];
        }, () => {}); // (cancelled: a tap opened them again)
        return;
      }
      q.classList.add('open');
      if (!wheel) {
        // Dec 2 (he asked: the wheel "won't move" with 2 quiet days): any run of 2 or more days is the
        // picker wheel (it was only more than 3); a single day is one row with nothing to scroll
        wheel = h('div', 'q-wheel' + (n > 1 ? ' long' : ''));
        wheel.style.setProperty('--rows', String(Math.min(n, 3)));
        wheel.innerHTML = dates.map((d, i) => `<button type="button" class="q-day" data-i="${i}"><i></i>${esc(label(d))}</button>`).join('');
        if (n > 1) { count = h('p', 'q-count'); q.append(wheel, count, h('i', 'q-arrow up'), h('i', 'q-arrow down')); } else q.append(wheel);
        wheel.addEventListener('scroll', mid, { passive: true });
        wheel.onclick = async (e) => {
          const b = /** @type {HTMLElement | null} */ ((/** @type {HTMLElement} */ (e.target)).closest('.q-day'));
          if (!b || q.dataset.busy) return;
          const dt = dates[+b.dataset.i];
          q.dataset.busy = '1';
          let name;
          try { name = await call('journal_name', { date: ymd(dt) }); } catch (err) { delete q.dataset.busy; this.toast(`That day can’t be opened: ${err}`, 5000); return; }
          if (!q.isConnected) return;
          // what's left of the run: the days above the one put in, and the days below it
          const above = this.quietRun(list, newer, dt), below = this.quietRun(list, dt, older);
          if (above) list.insertBefore(above, q);
          const sec = await this.daySheet(list, { name, date: ymd(dt), exists: false }, q);
          if (!sec || !q.isConnected) return;
          if (below) list.insertBefore(below, q);
          q.remove();
          sec.querySelector('.day-body.blank')?.dispatchEvent(new MouseEvent('click', { bubbles: true })); // (its first note opens)
        };
      }
      wheel.hidden = false;
      if (count) count.hidden = false;
      mid();
      // opening: the room under the + opens from what it was to its whole height as the dates grow out of it
      if (!motionOn()) return;
      const to = now();
      q.classList.add('moving');
      fan(mark, marks(), false, 14); // (a glass look: a drop falls out of the + to each date)
      const room = q.animate([from, to], lively({ duration: SLIDE_OPEN_MS, easing: GENTLE }, 60)); // (gently: Build 62)
      const out = grow(wheel, this.quietSpot(wheel, mark), false, true);
      moving = out ? [room, out] : [room];
      room.finished.then(() => { q.classList.remove('moving'); moving = []; }, () => {});
    };
    return q;
  }

  /** Where a quiet run's + is in its dates' box (dom.js grow's spot): the dates open out of it and fold
   *  back into it, as a menu does out of its button. */
  quietSpot(wheel, mark) {
    const s = spotIn(wheel, mark.getBoundingClientRect());
    const y = wheel.classList.contains('long') ? /** @type {HTMLElement} */ (wheel.firstElementChild)?.offsetHeight || 0 : 0; // (a long run's first date is in the middle row)
    return { x: Math.max(0, s.x), y, w: s.w, h: Math.min(s.h, wheel.offsetHeight || s.h) };
  }

  /** One day in the Journals list: its notes, then (today) the to-dos that are due, then the
   *  references to it from other pages: linked ones, and unlinked ones folded (addUnlinked adds
   *  those, for the days that have some). Returns the day's sheet. Its spacing (roomy, at least
   *  a set height even when empty): app.css `.sheet.day`. */
  async daySheet(list, day, before = null) {
    const sec = h('section', 'sheet day');
    const isToday = day.date.join() === today().join();
    if (isToday) sec.classList.add('today');
    const dt = dateOf(day.date);
    // a day folds away from its date (the arrow left of it on a laptop, on hover; at the right of the
    // weekday on phones), as in Logseq: only its date stays. Remembered while the app is open.
    const folded = dayFolds().has(day.name.toLowerCase());
    sec.classList.toggle('folded', folded);
    sec.classList.toggle('shut', folded); // (folded, or on its way there: foldDay)
    sec.innerHTML = `<div class="day-head"><button type="button" class="day-fold" aria-expanded="${!folded}" aria-label="${folded ? 'Unfold' : 'Fold'} ${esc(day.name)}" title="${folded ? 'Unfold' : 'Fold'} this day"></button><p class="weekday">${WEEKDAYS[dt.getDay()]}<span class="day-holds"></span></p><h2 class="page-title">${pageLink(day.name)}</h2><button type="button" class="day-more" aria-label="Actions for ${esc(day.name)}" title="More">${ICON.more}</button></div>`;
    sec.querySelector('a').onclick = (e) => { e.preventDefault(); this.go('page', day.name); };
    sec.dataset.day = day.name; // (unfoldFor)
    sec.querySelector('.day-fold').onclick = () => this.foldDay(sec, day.name, true);
    // folded, a press anywhere on it opens it (its date still goes to its page, its ⋯ to its menu). The second
    // press of a double one lands on what has just opened there, so it does nothing: on the + at the top it
    // added an empty note to the file
    let opened = -Infinity;
    sec.addEventListener('click', (e) => {
      const at = /** @type {HTMLElement} */ (e.target);
      if (e.timeStamp - opened < 600 && !at.closest('.day-head')) { e.stopPropagation(); e.preventDefault(); return; }
      if (sec.classList.contains('folded') && !at.closest('a, button') && getSelection()?.isCollapsed !== false) { opened = e.timeStamp; this.foldDay(sec, day.name, true); }
    }, true); // (first, before what is in the day)
    const body = h('div', 'day-body');
    const sched = h('div', 'day-sched');
    const refs = h('div', 'day-refs');
    refs.addEventListener('click', (e) => this.linkClick(e));
    sec.append(body, sched, refs);
    list.insertBefore(sec, before); // (at the end, or a quiet day put in where it belongs: quietRun)
    list.farObs?.observe(sec);
    this.paneOf(list)?.arriving(); // (its date is there: it came, went and faded in again once all the first days were, in Starling, Dec 28)
    const pv = await call('page', { name: day.name, today: today(), time: nowTime() });
    const pane = list.isConnected && this.paneOf(list);
    if (!pane) return null; // another page opened meanwhile (see journalsView)
    const o = new Outline(body, pv, this);
    pane.outlines.push(o);
    this.keptNote(o);
    // the day's ⋯: its page menu, as on the day's own page (Delete page… among it; Nov 25, he asked for
    // a way to delete a day from the Journals list)
    sec.querySelector('.day-more').onclick = (e) => this.pageMenu(/** @type {HTMLElement} */ (e.currentTarget), pv, null, o);
    // a day with no notes yet (often one only other pages link to): its empty first note ("Click to
    // write…") with a roomy empty area under it that a click or tap also opens, so it's plain at a
    // glance that nothing is written there, and easy to start (he asked, Oct 27; app.css .day-body.blank)
    if (!o.readonly && o.blocks.length === 1 && !o.blocks[0].text.trim()) {
      body.classList.add('blank');
      body.addEventListener('click', (e) => { if (e.target === body || e.target === o.el) o.edit(o.end - 1); });
    }
    if (isToday) {
      this.scheduledBox(sched, day.name).then(() => this.dayHolds(o));
      this.countCaptures();
    }
    if (pv.refs.length) refs.append(this.dayLinked(pv.refs, day.name));
    this.dayHolds(o);
    return sec;
  }
  /** A folded day in the Journals list says what's in it, after its weekday ("Friday · 5 notes · 2
   *  references"), so it never looks like a day with nothing written. o: the day's outline (editor.js
   *  render calls this too, so the count is right when its file changes while it's folded). */
  dayHolds(o) {
    const sec = o.el.closest('.sheet.day.shut');
    if (!sec) return; // (open: its notes show)
    const some = (n, one, more = one + 's') => (n ? `${n} ${n === 1 ? one : more}` : '');
    const n = (sel) => +(sec.querySelector(sel)?.textContent.match(/\d+/g)?.at(-1) ?? 0); // (the number beside a heading; "6 of 24 match": all 24)
    const parts = [some(o.blocks.filter((b) => b.text.trim()).length, 'note') || 'no notes', some(n('.day-sched .sched-h .n'), 'scheduled', 'scheduled'), some(n('.day-refs .sec-h .n'), 'reference')];
    sec.querySelector('.day-holds').textContent = parts.filter(Boolean).join(' · ');
  }
  /** Fold a day in the Journals list away to its date, or open it again (its sheet, its name). The
   *  note being typed in there stops first. Remembered for this session (sessionStorage). seen: he
   *  pressed it, so its date is on the screen (dom.js slide's seen). */
  foldDay(sec, name, seen = false) {
    const shut = !(sec.sliding ? sec.slideShut : sec.classList.contains('folded')); // (pressed again mid-slide: the other way, Dec 21)
    const pane = this.paneOf(sec);
    for (const o of pane?.outlines ?? []) {
      if (!shut || !sec.contains(o.el)) continue;
      o.stopEdit();
      o.clearSel();
      if (this.active === o) { this.active = null; this.updateToolbar(); } // (keys never act on a day that's folded)
    }
    const b = sec.querySelector('.day-fold');
    const set = (sh) => sec.classList.toggle('folded', sh);
    const parts = /** @type {any[]} */ ([...sec.children].filter((e) => e !== b.closest('.day-head'))), was = parts.map((e) => getComputedStyle(e).opacity); // (how much of its notes shows now)
    let a = null;
    if (shut) keepPlace(b, () => (a = slide(sec, true, set, seen))); // (the day's head stays put; the day slides shut)
    else a = slide(sec, false, set, seen);
    if (!a) for (const e of parts) e.dayFade?.cancel(); // (pressed twice before it had moved: its notes would go on fading)
    if (a) { // (the arrow and the fade: as long as the slide. Set on the date alone: on the day itself every row in it would be worked out again)
      const duration = a.effect.getComputedTiming().duration;
      b.closest('.day-head').style.setProperty('--day-ms', `${duration}ms`);
      // (the notes fade by hand, not in app.css: slide measures the day folded, notes not drawn, so a transition had nothing to start from)
      // (on the slide's own curve: a glass look's spring makes most of the room early, and it stood empty until the notes came, Dec 26)
      parts.forEach((e, k) => { e.dayFade?.cancel(); e.dayFade = e.animate({ opacity: [was[k], shut ? 0 : 1] }, { duration, easing: a.effect.getTiming().easing }); });
    }
    // the arrow turns, the notes fade and what's in the day shows or goes while it slides (app.css .shut), not
    // after it; pressed again mid-slide they turn back from where they are
    sec.classList.toggle('shut', shut);
    const o = shut && pane?.outlines.find((x) => sec.contains(x.el));
    if (o) this.dayHolds(o);
    b.setAttribute('aria-expanded', String(!shut));
    b.setAttribute('aria-label', `${shut ? 'Unfold' : 'Fold'} ${name}`);
    b.title = `${shut ? 'Unfold' : 'Fold'} this day`;
    const all = dayFolds();
    if (shut) all.add(name.toLowerCase()); else all.delete(name.toLowerCase());
    session.set('dayFolds', [...all]);
    this.pinSoon();
  }

  /** Does outline o show, to be acted on: not inside a day folded in the Journals list? */
  shows(o) {
    const d = /** @type {any} */ (o?.el.closest('.sheet.day'));
    return !!o && !(d && (d.sliding ? d.slideShut : d.classList.contains('folded'))); // (one sliding shut counts as folded: unfoldFor)
  }
  /** The outline that keys and commands which don't name one act on (Ctrl+A, t o): the one last used if
   *  it shows, else the active side's first that shows. Never one in a folded day: its notes can't be
   *  seen, so they're never selected, deleted or folded unseen. */
  mainOutline() {
    const here = this.pane.outlines.filter((o) => this.shows(o));
    return here.includes(this.active) ? this.active : here[0] ?? null;
  }
  /** Opens the folded day holding outline o, before something changes its notes where he can see it
   *  (Undo/Redo going back to a change there, the phone's "+", find going to a match there). */
  unfoldFor(o) {
    const sec = /** @type {any} */ (o?.el.closest('.sheet.day'));
    // (also one sliding shut, not yet marked folded: pressed mid-slide it turns around on a spring, about 0.6 s)
    if (sec && (sec.sliding ? sec.slideShut : sec.classList.contains('folded'))) this.foldDay(sec, sec.dataset.day ?? '');
  }

  /** "Linked references" under a day in the Journals list (only shown when there are some). */
  dayLinked(groups, day) {
    const sec = h('section', 'sec');
    const n = groups.reduce((s, g) => s + g.hits.length, 0);
    sec.innerHTML = `<h3 class="sec-h"><button class="disclose" aria-expanded="true">Linked references</button> <span class="n">${n}</span></h3>`;
    foldableRefs(sec, day);
    const MAX = 6; // a day linked from very many pages: the first few, then a button for the rest
    const fill = (gs, mark) => {
      gs = this.sortRefs(gs, day);
      const list = h('div', 'refs-list'), part = (x) => { const el = this.groupsEl(x, { tree: true, host: day }); mark?.(el); return el; };
      list.append(part(gs.slice(0, MAX)));
      if (gs.length > MAX) {
        const more = h('button', 'btn ghost small', `Show ${gs.length - MAX} more page${gs.length - MAX === 1 ? '' : 's'}`);
        more.onclick = () => more.replaceWith(part(gs.slice(MAX)));
        list.append(more);
      }
      sec.append(list);
    };
    this.refTools(sec, groups, day, fill); // (the same tools as a page's, kept per day)
    fill(groups);
    return sec;
  }

  /** Which of these pages are mentioned somewhere as plain text (not linked)? One look through the
   *  notes for all of them (unlinked_any), after they show; those get a folded "Unlinked references"
   *  at the end of their host (filled when opened), if it's still on screen. items: [[name, host]];
   *  day: the short form, under a day in the Journals list. */
  async addUnlinked(items, day = false) {
    if (!items.length) return;
    let any;
    try { any = await call('unlinked_any', { names: items.map(([name]) => name) }); } catch { return; }
    items.forEach(([name, host], k) => { if (any?.[k] && host?.isConnected) host.append(this.unlinkedSection(name, day)); });
  }

  /** Today's "Scheduled & deadline": to-dos from all pages that are overdue (folded), due today or
   *  coming up in the next days (config.edn :scheduled/future-days, 7 by default), like Logseq.
   *  Hidden when there are none; the box and the overdue part remember being folded. */
  async scheduledBox(host, todayName) {
    let tasks;
    try { tasks = await call('tasks', { done: false }); } catch { return; }
    if (!host.isConnected) return;
    const t = num(today());
    const ahead = this.summary?.config?.future_days ?? 7;
    /** @type {[string, string, any[]][]} */ // (key, heading, its to-dos)
    const groups = [['overdue', 'Overdue', []], ['today', 'Today', []], ['soon', ahead === 1 ? 'Tomorrow' : `Next ${ahead} days`, []]];
    for (const x of tasks) {
      const w = taskDay(x);
      // ones written in today's journal are right above
      if (!Number.isFinite(w) || w > t + ahead || x.page.toLowerCase() === todayName.toLowerCase()) continue;
      groups[w < t ? 0 : w === t ? 1 : 2][2].push(x);
    }
    for (const [, , g] of groups) g.sort(byDay);
    const total = groups.reduce((s, [, , g]) => s + g.length, 0);
    if (!total) { host.replaceChildren(); return; }
    const folds = store.get('schedFolds', { box: false, overdue: true });
    const box = h('section', 'sched');
    box.innerHTML = `<h3 class="sched-h"><button class="disclose" data-f="box" aria-expanded="${!folds.box}">Scheduled &amp; deadline</button> <span class="n">${total}</span></h3>
      <div class="sched-body"${folds.box ? ' hidden' : ''}>${groups.filter(([, , g]) => g.length).map(([k, label, g]) => `<div class="sched-grp" data-g="${k}">
        ${k === 'overdue' ? `<h4><button class="disclose" data-f="overdue" aria-expanded="${!folds.overdue}">${label}</button> <span class="n">${g.length}</span></h4>`
          : `<h4>${label} <span class="n">${g.length}</span></h4>`}
        <div class="sched-list"${k === 'overdue' && folds.overdue ? ' hidden' : ''}></div></div>`).join('')}</div>`;
    // (Build 44) a group's rows are drawn when it first shows (the overdue ones start folded), a long
    // group a part at a time (views.js drawInParts)
    const fill = () => {
      if (box.querySelector('.sched-body').hidden) return;
      for (const grp of box.querySelectorAll('.sched-grp')) {
        const list = grp.querySelector('.sched-list');
        if (list.hidden || list.dataset.drawn) continue;
        list.dataset.drawn = '1';
        drawInParts(list, groups.find(([k]) => k === grp.dataset.g)[2], taskRow);
      }
    };
    fill();
    box.addEventListener('click', (e) => {
      const f = e.target.closest('[data-f]');
      if (!f) return;
      const open = f.getAttribute('aria-expanded') !== 'true';
      f.setAttribute('aria-expanded', String(open));
      const part = f.dataset.f === 'box' ? box.querySelector('.sched-body') : f.closest('.sched-grp').querySelector('.sched-list');
      store.set('schedFolds', { ...store.get('schedFolds', { box: false, overdue: true }), [f.dataset.f]: !open });
      // (Build 62) it slides open or shut; fill() draws its lists again, so it runs first when opening
      slide(part, !open, (sh) => { part.hidden = sh; if (!sh) fill(); });
      if (!open) fill();
    });
    taskClicks(this, box, () => tasks, () => this.scheduledBox(host, todayName));
    host.replaceChildren(box);
  }

  /** The calendar to jump to a day. anchorEl: what it opens next to (the button pressed, or for
   *  g d the active side's date button, else the page). */
  async goToDate(anchorEl) {
    if (!this.vaultOpen) { this.toast('First choose your notes folder (Settings).', 3500); return; }
    // pressed again while open: that press closed it, so this click doesn't open it again (he asked)
    if (Date.now() - Number(anchorEl.dataset?.closedAt || 0) < 600) { delete anchorEl.dataset.closedAt; return; }
    const button = anchorEl.closest?.('button') || null;
    const marks = call('journal_days').then((ds) => new Set(ds.map(keyOf))).catch(() => null);
    const pick = await pickDate(anchorEl.getBoundingClientRect(), { title: 'Go to a day', marks, note: 'Dots mark days with notes.', button });
    if (!pick) return;
    try { this.go('page', await call('journal_name', { date: pick.date })); } catch (e) { this.toast(`That day can’t be opened: ${e}`, 5000); }
  }

  /** A page (or one of its notes, zoomed in). line: a note to show (coming from a reference). */
  async pageView(view, name, zoomLine = null, line = null) {
    const pv = await call('page', { name, today: today(), time: nowTime() });
    const pane = view.isConnected && this.paneOf(view);
    if (!pane) return; // moved on to another page while this one was read (see draw)
    this.pushRecent(pv.info.name);
    const head = h('div', 'page-head');
    if (pv.info.journal) { // a journal day: the weekday above the date, as in the Journals list
      head.classList.add('day-head');
      head.append(h('p', 'weekday', WEEKDAYS[dateOf(pv.info.journal).getDay()]));
    }
    // namespace parents: "APRON/Spice jars" shows "APRON /" above the title
    const parts = pv.info.name.split('/');
    const ns = parts.length > 1 && !pv.info.journal && parts.every((p) => p.trim());
    if (ns) head.append(h('p', 'ns-path', parts.slice(0, -1).map((p, k) => pageLink(parts.slice(0, k + 1).join('/'), p)).join(' / ') + ' /'));
    const titleRow = h('div', 'title-row');
    const fav = (this.summary?.config?.favorites || []).some((f) => f.toLowerCase() === pv.info.name.toLowerCase());
    const pic = (pv.info.props || []).find(([k]) => k === 'icon')?.[1]?.trim();
    const picHtml = pic && [...pic].length <= 8 ? `<span class="pg-ic" aria-hidden="true">${esc(pic)}</span>` : '';
    titleRow.innerHTML = `<h1 class="page-title">${picHtml}<span class="pt-name">${esc(ns ? parts[parts.length - 1] : pv.info.name)}</span></h1>
      <button class="icon-btn fav${fav ? ' on' : ''}" data-a="fav" data-name="${esc(pv.info.name)}" aria-label="${fav ? 'Remove from favourites' : 'Add to favourites'}" title="Favourite">${ICON.fav}</button>
      <button class="icon-btn" data-a="more" aria-label="Page actions" title="More">${ICON.more}</button>`;
    // page properties go right under the title (none: nothing; the ⋯ menu's "Add properties")
    const propsBox = h('div', 'page-props');
    head.append(titleRow, propsBox);
    // the title is on the page's sheet, with its notes (as a day's date is in the Journals list)
    const sheet = h('div', 'sheet page');
    // Build 61 (he asked, Nov 25: with the page's big name on top he thought he was still on the page):
    // zoomed in on a note, the page's head (its name, ✦ and ⋯ buttons, properties) hides; the small line
    // of links above the note (page › each parent note, editor.js renderCrumbs) is the top of the view.
    // The note itself keeps its usual size: he edits and extends it there (app.css .zoomed-in)
    if (zoomLine !== null) sheet.classList.add('zoomed-in');
    const body = h('div');
    sheet.append(head, body);
    view.append(sheet);
    const outline = new Outline(body, pv, this, { zoomLine });
    pane.outlines.push(outline);
    this.keptNote(outline);
    this.renderPageProps(propsBox, outline, pv.info.props);
    // (the properties as the file has them now, after an earlier version was put back: history.js)
    outline.refreshHead = () => this.freshProps(propsBox, outline, pv.info.props);
    $('[data-a="fav"]', titleRow).onclick = () => this.toggleFavourite(pv.info.name);
    $('[data-a="more"]', titleRow).onclick = (e) => this.pageMenu(e.currentTarget, pv, propsBox, outline);
    // a click (a tap on a phone) on the title renames the page, as in Logseq; not a journal day's
    // (named by its date), nor a page that can't be changed here
    if (!pv.info.journal && !outline.readonly && !pv.error) {
      const h1 = $('h1', titleRow);
      h1.classList.add('renamable');
      h1.onclick = (e) => this.editTitle($('.pt-name', h1), pv, ns ? parts.slice(0, -1).join('/') + '/' : '', e);
    }

    // pages inside this namespace
    // (Build 38: also pages named under one of its aliases, "thinky/ideas" on a page "thnki" with
    // alias:: thinky; each is placed by the part after its prefix, as if under the page's own name)
    const key = pv.info.name.toLowerCase() + '/';
    const prefixes = [pv.info.name, ...(pv.info.aliases || [])].map((a) => a.toLowerCase() + '/');
    const rel = new Map(); // a subpage → its path below this page
    for (const n of this.names) {
      if (!(n.exists || n.refs)) continue;
      const low = n.name.toLowerCase(), pre = prefixes.find((x) => low.startsWith(x));
      if (pre && !rel.has(n)) rel.set(n, n.name.slice(pre.length));
    }
    // two pages at the same place ("thnki/x" and "thinky/x"): both listed, each by its whole name, so
    // neither hides the other (two pages, not one: they could be merged by renaming one)
    const whole = new Set(), seen = new Map();
    for (const [n, r] of rel) {
      const k = r.toLowerCase();
      if (seen.has(k)) { whole.add(n); whole.add(seen.get(k)); } else seen.set(k, n);
    }
    let k = 0;
    for (const n of whole) rel.set(n, rel.get(n) + '\u2063' + k++); // (an invisible mark keeps them apart)
    const kids = [...rel.keys()];
    if (kids.length && zoomLine === null) {
      // Build 37 (he asked, Nov 6): sorted like Linked references (the same Sort button and menu, kept per
      // page under "ns:<page>"); each level of the tree sorts on its own, so a sub-subpage stays under its
      // parent. A parent that's only a name in the path (no file) sorts by its newest subpage.
      const sec = h('section', 'sec');
      const host = 'ns:' + pv.info.name;
      sec.innerHTML = `<h2 class="sec-h has-acts"><span class="sec-t">Pages in ${esc(pv.info.name)} <span class="n">${kids.length}</span></span><span class="ref-acts"><button type="button" class="ref-tbtn ref-s"></button></span></h2><ul class="tree"></ul>`;
      const sortBtn = $('.ref-s', sec), ul = $('.tree', sec);
      const draw = () => {
        const sort = refPrefs(host).sort, [by, way] = REF_SORTS[sort];
        // the tree: each subpage under its parent path ("a/b/c" under "a/b")
        const byName = new Map(kids.map((n) => [(key + rel.get(n)).toLowerCase(), n]));
        const childrenOf = new Map(); // parent path (small letters) → its direct children's paths
        for (const n of kids) {
          const parts = rel.get(n).split('/');
          for (let d = 0; d < parts.length; d++) {
            const parent = (key + parts.slice(0, d).join('/')).replace(/\/$/, '').toLowerCase();
            const me = (key + parts.slice(0, d + 1).join('/')).toLowerCase();
            if (!childrenOf.has(parent)) childrenOf.set(parent, new Set());
            childrenOf.get(parent).add(me);
          }
        }
        const newest = new Map(); // a path → its own time, or its newest subpage's
        const timeOf = (p) => {
          if (newest.has(p)) return newest.get(p);
          let t = byName.get(p)?.[by] || 0;
          for (const c of childrenOf.get(p) || []) t = Math.max(t, timeOf(c));
          newest.set(p, t);
          return t;
        };
        const label = (p) => { const n = byName.get(p); return n ? (whole.has(n) ? n.name : n.name.split('/').pop()) : p.split('/').pop(); };
        const rows = [];
        const walk = (p, depth) => {
          const cs = [...(childrenOf.get(p) || [])].sort((a, b) => by === 'name'
            ? way * label(a).localeCompare(label(b), undefined, { sensitivity: 'base', numeric: true })
            : way * (timeOf(a) - timeOf(b)) || label(a).localeCompare(label(b)));
          for (const c of cs) {
            const n = byName.get(c);
            rows.push(`<li style="--d:${depth}">${n ? pageLink(n.name, label(c)) : esc(label(c))}</li>`);
            walk(c, depth + 1);
          }
        };
        walk(key.replace(/\/$/, '').toLowerCase(), 0);
        ul.innerHTML = rows.join('');
        sortBtn.innerHTML = by === 'name' ? ICON.sortName : ICON.sortChanged;
        sortBtn.dataset.sort = sort;
        const t = `Sorted: ${REF_SORTS[sort][2].toLowerCase()} (click to change)`;
        sortBtn.title = t; sortBtn.setAttribute('aria-label', t);
      };
      sortBtn.onclick = () => {
        const now = refPrefs(host).sort;
        const item = (k, label) => ({ label, on: k === now, run: () => { setRefPrefs(host, { ...refPrefs(host), sort: k }); draw(); } });
        menu(sortBtn, [{ head: 'Last changed' }, item('changed', 'Newest first'), item('changed-old', 'Oldest first'),
          { head: 'Name' }, item('name', 'A to Z'), item('name-za', 'Z to A'),
          { head: 'Date created' }, item('created', 'Newest first'), item('created-old', 'Oldest first')], { cls: 'sort-menu' });
      };
      draw();
      view.append(sec);
    }
    if (pv.tagged.length) {
      // Build 37 (he asked, Nov 6): folds like Linked references (remembered, under "tagged:<page>");
      // a Filter box and the same Sort button; long names end in "…" on a phone instead of running off
      // the screen (the full name shows on hover). It lists the pages whose tags:: name this page,
      // which Linked references show only as one line each.
      const sec = h('section', 'sec tagged-sec');
      const host = 'tagged:' + pv.info.name;
      sec.innerHTML = `<h2 class="sec-h has-acts"><span class="sec-t"><button class="disclose" aria-expanded="true">Pages tagged with ${esc(pv.info.name)}</button> <span class="n">${pv.tagged.length}</span></span>`
        + `<span class="ref-acts">${pv.tagged.length > 1 ? '<button type="button" class="ref-tbtn ref-f"></button><button type="button" class="ref-tbtn ref-s"></button>' : ''}</span></h2>`
        + '<div class="ref-tools" hidden><label class="ref-find">' + ICON.search + '<input type="search" class="ref-filter" placeholder="Filter pages" aria-label="Filter pages" autocomplete="off" spellcheck="false"></label></div>'
        + '<div class="tagged"></div>';
      foldableRefs(sec, host);
      const list = $('.tagged', sec), fbtn = $('.ref-f', sec), sortBtn = $('.ref-s', sec), bar = $('.ref-tools', sec), input = $('.ref-filter', sec);
      const info = new Map((this.names || []).map((x) => [String(x.name).toLowerCase(), x]));
      const draw = () => {
        const sort = refPrefs(host).sort, [by, way] = REF_SORTS[sort];
        const f = input.value.trim().toLowerCase();
        const ns = pv.tagged.filter((n) => !f || n.toLowerCase().includes(f));
        ns.sort((a, b) => (by === 'name' ? way * a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true })
          : way * ((info.get(a.toLowerCase())?.[by] || 0) - (info.get(b.toLowerCase())?.[by] || 0)) || a.localeCompare(b)));
        list.innerHTML = ns.map((n) => `<a class="tag" href="#" data-page="${esc(n)}" title="${esc(n)}">${esc(n)}</a>`).join('')
          || `<p class="note">No pages match “${esc(input.value.trim())}”.</p>`;
        if (sortBtn) {
          sortBtn.innerHTML = by === 'name' ? ICON.sortName : ICON.sortChanged;
          const t = `Sorted: ${REF_SORTS[sort][2].toLowerCase()} (click to change)`;
          sortBtn.title = t; sortBtn.setAttribute('aria-label', t);
        }
        if (fbtn) {
          const open = bar.dataset.on === '1', t = open ? 'Hide the filter' : 'Filter pages'; // (set by a click: true while it slides too)
          fbtn.innerHTML = ICON.filter; fbtn.title = t; fbtn.setAttribute('aria-label', t); fbtn.setAttribute('aria-expanded', String(open));
        }
      };
      if (fbtn) fbtn.onclick = (e) => {
        const shut = bar.dataset.on === '1';
        bar.dataset.on = shut ? '' : '1';
        slide(bar, shut, (sh) => { bar.hidden = sh; }); // (Build 62: it slides open or shut)
        // a finger's tap only opens it (no keyboard over the page); a mouse click or a key: the cursor too
        if (shut) input.value = ''; else if (e?.pointerType !== 'touch' && e?.pointerType !== 'pen') input.focus({ preventScroll: true });
        draw();
      };
      input.oninput = draw;
      input.onkeydown = (e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        input.value = '';
        bar.dataset.on = '';
        slide(bar, true, (sh) => { bar.hidden = sh; }); // (Escape slides it shut too, like its button; Nov 27)
        draw();
        fbtn?.focus();
      };
      if (sortBtn) sortBtn.onclick = () => {
        const now = refPrefs(host).sort;
        const item = (k, label) => ({ label, on: k === now, run: () => { setRefPrefs(host, { ...refPrefs(host), sort: k }); draw(); } });
        menu(sortBtn, [{ head: 'Last changed' }, item('changed', 'Newest first'), item('changed-old', 'Oldest first'),
          { head: 'Name' }, item('name', 'A to Z'), item('name-za', 'Z to A'),
          { head: 'Date created' }, item('created', 'Newest first'), item('created-old', 'Oldest first')], { cls: 'sort-menu' });
      };
      draw();
      view.append(sec);
    }
    // references to it: each section only when there are some (as under a day in the Journals list)
    if (pv.refs.length) {
      const refs = h('section', 'sec');
      const count = pv.refs.reduce((s, g) => s + g.hits.length, 0);
      refs.innerHTML = `<h2 class="sec-h"><button class="disclose" aria-expanded="true">Linked references</button> <span class="n">${count} in ${pv.refs.length} page${pv.refs.length === 1 ? '' : 's'}</span></h2>`;
      foldableRefs(refs, pv.info.name);
      view.append(refs);
      const name = pv.info.name;
      const fill = (gs, mark) => this.fillRefs(refs, this.sortRefs(gs, name), name, mark); // (after the page's own notes show, a little at a time)
      this.refTools(refs, pv.refs, name, fill); // filter, sort, fold all (more than one page)
      fill(pv.refs);
    }
    view.addEventListener('click', (e) => this.linkClick(e));
    if (line !== null && zoomLine === null) {
      const i = outline.indexForLine(line);
      requestAnimationFrame(() => outline.flash(i));
    }
    this.addUnlinked([[pv.info.name, view]]); // not waited for: the page shows first
  }

  /** "Unlinked references": found only when opened (it reads every note). day: the short form
   *  under a day in the Journals list. */
  unlinkedSection(name, day = false) {
    const sec = h('section', 'sec unlinked');
    sec.innerHTML = day ? '<h3 class="sec-h"><button class="disclose" aria-expanded="false">Unlinked references</button></h3><div class="body"></div>'
      : '<h2 class="sec-h"><button class="disclose" aria-expanded="false">Unlinked references</button> <span class="n">mentions of this page’s name that aren’t links yet</span></h2><div class="body"></div>';
    const btn = $('.disclose', sec);
    const body = $('.body', sec);
    // Dec 9 (he asked: a Fold all in the Unlinked references too): one button at the heading's right end,
    // as on Linked references, shown once the mentions are there; it folds or opens every page's group of
    // mentions (they have no sub-notes to fold). Its state is the groups' own folds (refFolds, kind 'u').
    const acts = h('span', 'ref-acts');
    acts.innerHTML = '<button type="button" class="ref-tbtn ref-fa"></button>';
    acts.hidden = true;
    const all = /** @type {HTMLButtonElement} */ (acts.firstElementChild);
    let pages = []; // the pages with mentions, as last found
    let looks = 0; // counts each look through the notes and each Suggest links: an older look's answer is then dropped
    const keys = () => pages.map((p) => refKey('u', name, p));
    const paint = () => {
      const f = refFolds(), shut = keys().length > 0 && keys().every((k) => f.has(k));
      all.innerHTML = shut ? ICON.openAll : ICON.foldAll;
      all.dataset.shut = String(shut);
      all.setAttribute('aria-label', shut ? 'Open all' : 'Fold all');
      all.title = shut ? 'Open all' : 'Fold all';
    };
    all.onclick = () => {
      const f = refFolds(), shut = !keys().every((k) => f.has(k));
      const move = () => {
        let last = null; // (the last group's movement: keepPlace trims its room when it ends)
        for (const g of body.querySelectorAll('.refgrp')) if (g.foldKey && g.classList.contains('folded') !== shut) last = this.slideGroup(g, shut) ?? last;
        return last;
      };
      if (shut) keepPlace(all, move); else move(); // (folding all: the heading stays put)
      paint();
    };
    body.addEventListener('click', (e) => { if (e.target.closest('.grp-fold')) setTimeout(paint); }); // (a group's own arrow changes what it should do)
    // Build 52: the optional AI's link suggestions (ui/ai-page.js), on a page's own section
    if (!day && document.documentElement.classList.contains('ai-on')) {
      const sug = h('button', 'ai-chip', `${ICON.polish}<span>Suggest links</span>`);
      sug.type = 'button';
      sug.title = 'Suggest which mentions mean this page (AI)';
      $('.sec-h', sec).append(sug);
      sug.onclick = () => {
        btn.setAttribute('aria-expanded', 'true');
        pages = []; acts.hidden = true; // (the suggestions take the mentions' place: no Fold all over them)
        const look = ++looks; // (this look: an older search's answer is dropped, and this one if he closes or looks again)
        import('./ai-page.js').then((m) => m.suggestLinksIn(this, body, name, () => look === looks));
      };
    }
    $('.sec-h', sec).append(acts); // (at the right end, after Suggest links)
    btn.onclick = async () => {
      const open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      if (open) { // (the heading stays put; the mentions slide shut, then go)
        looks++; // (an answer still on its way is dropped)
        keepPlace(btn, () => {
          // Fold all goes with them, when they've slid shut (not at once as they start: Dec 12)
          const anim = slide(body, true, (sh) => { body.hidden = sh; });
          const bye = () => { body.replaceChildren(); body.hidden = false; pages = []; acts.hidden = true; }; // (then they go)
          if (anim) anim.finished.then(bye, bye); else bye();
          return anim;
        });
        return;
      }
      slide(body, false, () => { if (!body.firstChild) body.innerHTML = BRAND.wait('Looking through your notes…'); });
      const look = ++looks; // (this look: Suggest links pressed meanwhile takes over, below)
      let res;
      try { res = await call('unlinked', { name }); } catch (e) { if (look === looks) body.innerHTML = `<p class="err">${esc(e)}</p>`; return; }
      const n = res.groups.reduce((s, g) => s + g.hits.length, 0);
      if (btn.getAttribute('aria-expanded') !== 'true' || look !== looks) return; // (closed again, or Suggest links took over, while it looked)
      resize(body, () => body.replaceChildren(h('p', 'note', n ? `${n} mention${n === 1 ? '' : 's'} in ${res.groups.length} page${res.groups.length === 1 ? '' : 's'}${res.more ? ' (showing the first 300)' : ''}. <b>Link</b> turns a mention into a link.` : 'No unlinked mentions.'),
        this.groupsEl(res.groups, { link: name, host: name })));
      pages = res.groups.map((g) => g.page);
      acts.hidden = !pages.length; // (Fold all once there are mentions to fold)
      paint();
    };
    return sec;
  }

  /** Page properties as the backend read them (Logseq `key::` lines or a YAML header), under the
   *  title; a click on them edits them. A page without any shows nothing there: the ⋯ menu's "Add
   *  properties" opens the box (box.edit; box.has: are there any). Properties written as the page's
   *  first note, holding only them (Logseq's way), show in that note, not a second time here. */
  renderPageProps(box, outline, props) {
    const all = visibleProps(props || []);
    // none of its own: any come from that first note, shown there (here only when zoomed in on another
    // note), and changed there: the box would write a second set above it, and Logseq would then
    // take that set and drop the note's
    const fromFirst = !outline.doc.preamble.trim() && all.length > 0;
    const shown = !fromFirst || (outline.root !== null && outline.root !== 0) ? all : [];
    const editable = !outline.readonly && !fromFirst;
    box.innerHTML = shown.length ? propsHtml(shown) : '';
    box.title = editable && shown.length ? 'Click to edit page properties' : '';
    box.has = all.length > 0;
    box.onclick = (e) => {
      if (e.target.closest('.pk')) { this.go('props', e.target.closest('.pk').dataset.prop); return; }
      if (!e.target.closest('a')) box.edit?.();
    };
    box.edit = !editable ? null : () => {
      if (box.querySelector('textarea')) return;
      const ta = h('textarea', 'preamble-ed');
      ta.value = outline.doc.preamble.replace(/\r\n/g, '\n').replace(/\n+$/, '');
      ta.placeholder = 'tags:: idea, reading\nalias:: Another name';
      ta.rows = Math.max(2, ta.value.split('\n').length);
      box.replaceChildren(ta);
      // phones: the editing toolbar comes up for it too ([[ ]], #, …; he asked)
      this.textTa = ta;
      ta.addEventListener('focus', () => this.updateToolbar());
      ta.focus();
      this.updateToolbar();
      // while it's open the page counts as in use (Outline.busy): a change that syncs in is merged with what
      // is typed here, or asked about, never read under the box and then written over
      outline.propsBox = ta;
      const words = () => outline.doc.preamble.replace(/\r\n/g, '\n').replace(/\n+$/, '');
      outline.propsFresh = () => { // (a merge brought other properties in: Outline.applyMerged; the caret stays in its own line)
        const was = ta.value, c = ta.selectionStart;
        if (words() === was.trim()) return;
        const now = words().split('\n'), above = was.slice(0, c).split('\n'), col = above.pop().length;
        const line = was.split('\n')[above.length];
        // (the same line, the 2nd "---" as the 2nd; else the one of the same property, changed there meanwhile, the 2nd again as the 2nd)
        const nth = (l, n, is = (x) => x === l) => now.reduce((at, x, j) => (is(x) && n-- >= 0 ? j : at), -1); // (the last one when there are fewer)
        const key = line.match(/^[^:\s][^:]*:/)?.[0];
        let k = line.trim() ? nth(line, above.filter((l) => l === line).length) : -1;
        if (k < 0 && key) k = nth(key, above.filter((l) => l.startsWith(key)).length, (x) => x.startsWith(key));
        const own = k >= 0;
        if (!own) { // on an empty line, ready for a new property: still on one, so what is typed next joins nothing
          const before = above.filter((l) => l.trim()).pop();
          // (with nothing above: at the top, or under a YAML header that came in, which must stay first)
          k = before === undefined ? (now[0] === '---' ? now.indexOf('---', 1) + 1 : 0) : nth(before, above.filter((l) => l === before).length - 1) + 1 || now.length;
          now.splice(k, 0, '');
        }
        const at = now.slice(0, k).join('\n').length + (k ? 1 : 0) + (own ? (col === line.length ? now[k].length : Math.min(col, now[k].length)) : 0);
        ta.value = now.join('\n');
        ta.setSelectionRange(at, at);
      };
      let snapped = false;
      ta.oninput = () => {
        if (!snapped) { outline.snap(); snapped = true; }
        const v = ta.value.trim();
        const pre = v ? v + '\n\n' : '';
        outline.doc.preamble = outline.doc.crlf ? pre.replace(/\n/g, '\r\n') : pre;
        outline.markDirty();
      };
      ta.onblur = async () => {
        this.textTa = null;
        this.updateToolbar();
        outline.propsBox = outline.propsFresh = null;
        await outline.flush();
        if (outline.missed) await outline.reload(); // (what synced in while it was open)
        await this.freshProps(box, outline, props);
      };
    };
  }
  /** The phone toolbar on a plain text box (a page's properties): k = the button. */
  textTool(ta, k) {
    const s = ta.selectionStart, e = ta.selectionEnd, v = ta.value;
    const put = (text, caret = text.length, sel = 0) => {
      ta.setRangeText(text, s, e, 'end');
      ta.setSelectionRange(s + caret, s + caret + sel);
      ta.dispatchEvent(new Event('input'));
    };
    const wrap = (a, z) => put(a + v.slice(s, e) + z, a.length, e - s);
    ({
      newline: () => put('\n'), tag: () => put('#'),
      link: () => (s !== e ? wrap('[[', ']]') : put('[[]]', 2)),
      bold: () => wrap('**', '**'), italic: () => wrap('*', '*'), mark: () => wrap('^^', '^^'),
      done: () => { ta.blur(); this.updateToolbar(); },
    })[k]?.();
  }
  /** Page properties drawn again as the page's file has them now (props: if it can't be read). */
  async freshProps(box, outline, props) {
    let fresh = props;
    try { fresh = (await call('page', { name: outline.name })).info.props; } catch {}
    if (box.isConnected) this.renderPageProps(box, outline, fresh);
  }

  /** Reference groups in the order picked in the tools above those references (refPrefs(host).sort,
   *  per page; a day in the Journals list is its own): 'changed' (the default) = the page whose file
   *  changed last first (g.changed, the app's own file times; else the pages list's), 'name' = pages A
   *  to Z, then journal days, newest first. */
  sortRefs(groups, host = '') {
    const [by, way] = REF_SORTS[refPrefs(host).sort];
    if (by === 'name') { // (days by their date, after the pages: a date's words don't sort; Z to A turns both round)
      const day = (g) => (g.journal ? g.journal[0] * 400 + g.journal[1] * 32 + g.journal[2] : 0);
      return [...groups].sort((a, b) => way * ((Number(!!a.journal) - Number(!!b.journal)) || (day(b) - day(a)) || a.page.localeCompare(b.page, undefined, { sensitivity: 'base', numeric: true })));
    }
    let t = null; // (only when the answer had no times: the pages list's)
    const at = (g) => g[by] ?? (t ??= new Map((this.names || []).map((x) => [String(x.name).toLowerCase(), x]))).get(g.page.toLowerCase())?.[by] ?? 0;
    return [...groups].sort((a, b) => way * (at(a) - at(b)));
  }
  /** Linked references get tools (from two pages or more, he asked, Oct 29; Fold all alone from one page, Dec 1:
   *  three small buttons at the
   *  right end of the heading, no row of tools): Filter (opens a filter box under the heading, with the
   *  focus; every word typed, found in a note, the notes around it or its page's name; capitals and
   *  accents ignored), Sort (Last changed ↔ Name; its icon shows the order now) and Fold all / Open all
   *  (kept for the session, as each group's own arrow; its icon shows which it does). Filter again, or
   *  Esc in the empty box, closes the box and empties it. Per page (refPrefs): the box open or not, and
   *  the sort; never the words typed. fill(groups, mark) draws the list (a `.refs-list` in sec,
   *  replaced on each change; mark lights the words in what it draws); host = the page (or day) they
   *  link to. */
  refTools(sec, groups, host, fill) {
    if (!groups.length) return;
    // Dec 1 (he asked: Fold all "should show even with one reference"): references from one page get
    // Fold all / Open all alone, which opens or folds the notes inside them; filter and sort, which
    // change nothing with one page, wait for a second page
    const one = groups.length < 2;
    const fold = (x) => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const texts = new Map(); // (each group's words, worked out the first time a word is typed)
    const textOf = (g) => {
      if (!texts.has(g)) texts.set(g, g.hits.map((x) => fold([g.page, x.text ?? '', ...(x.props || []).flat(), ...(x.parents || []).map((p) => p.text), ...(x.kids || []).map((k) => k.text)].join('\n'))));
      return texts.get(g);
    };
    const head = sec.querySelector('.sec-h'), count = head.querySelector('.n'), said = count.textContent;
    // the heading's words (and count) on the left, wrapping there if they must; the buttons at the right end
    const words0 = h('span', 'sec-t');
    words0.append(...head.childNodes);
    const acts = h('span', 'ref-acts');
    acts.innerHTML = '<button type="button" class="ref-tbtn ref-f"></button><button type="button" class="ref-tbtn ref-s"></button><button type="button" class="ref-tbtn ref-fa"></button>';
    head.classList.add('has-acts');
    head.append(words0, acts);
    const [btn, sortBtn, all] = acts.children;
    btn.innerHTML = ICON.filter;
    btn.hidden = sortBtn.hidden = one; // (one page: Fold all only)
    const bar = h('div', 'ref-tools');
    bar.innerHTML = `<label class="ref-find">${ICON.search}<input type="search" class="ref-filter" placeholder="Filter references" aria-label="Filter references" enterkeyhint="search" autocomplete="off" spellcheck="false"></label>`
      + '<div class="ref-chips" role="group" aria-label="Pages these references mention"></div>';
    head.after(bar);
    const input = $('.ref-filter', bar);
    // Logseq's filter buttons (Build 34, the maintainer asked): the pages these references mention (links and
    // tags in a note, its path and sub-notes, and the page it's on), most mentioned first. A click shows
    // only references mentioning it, a second hides those, a third lets it go; several combine. For the
    // session only (Logseq writes its filters into the page; this never writes).
    const hostKey = String(host).toLowerCase();
    const namesOf = new Map(); // a group → each reference's page names (small letters)
    const refNames = (g) => {
      if (!namesOf.has(g)) namesOf.set(g, g.hits.map((x) => new Set([g.page, ...[x.text, ...(x.parents || []).map((p) => p.text), ...(x.kids || []).map((k) => k.text)].flatMap(pagesIn)].map((n) => n.toLowerCase()))));
      return namesOf.get(g);
    };
    // the buttons (Build 37, chips.js): a click shows only the references mentioning a page, right-click
    // or a hold hides them, chosen ones come first with a ×; they count the references the typed words
    // leave, so typing narrows the buttons too
    let counts = new Map();
    const shown = new Map(); // small letters → the name as written first
    for (const g of groups) g.hits.forEach((x) => { for (const n of [g.page, ...pagesIn(x.text)]) if (!shown.has(n.toLowerCase())) shown.set(n.toLowerCase(), n); });
    const recount = (words = []) => {
      counts = new Map();
      for (const g of groups) g.hits.forEach((x, i) => {
        if (words.length && !words.every((w) => textOf(g)[i].includes(w))) return;
        for (const n of refNames(g)[i]) if (n !== hostKey) counts.set(n, (counts.get(n) || 0) + 1);
      });
    };
    recount();
    const chipsEl = $('.ref-chips', bar);
    const chips = makeChips({ el: chipsEl, counts: () => counts, written: () => shown, onChange: () => draw(), label: 'pages' });
    const picks = chips.picks;
    chips.draw();
    const keys = () => groups.map((g) => refKey('l', host, g.page));
    const tip = (b, t) => { b.setAttribute('aria-label', t); b.title = t; };
    const paint = () => {
      const { sort } = refPrefs(host), open = !one && refPrefs(host).open; // (one page: no filter box, even if it was open when there were more)
      if (!bar.sliding) bar.hidden = !open; // (while it slides, slide() shows and hides it)
      btn.setAttribute('aria-expanded', String(open));
      tip(btn, open ? 'Hide the filter' : 'Filter references');
      sortBtn.innerHTML = REF_SORTS[sort][0] === 'name' ? ICON.sortName : ICON.sortChanged;
      sortBtn.dataset.sort = sort;
      tip(sortBtn, `Sorted: ${REF_SORTS[sort][2].toLowerCase()} (click to change)`);
      const f = refFolds(), shut = keys().every((k) => f.has(k));
      all.innerHTML = shut ? ICON.openAll : ICON.foldAll;
      all.dataset.shut = String(shut);
      tip(all, shut ? 'Open all' : 'Fold all');
    };
    // the words typed, lit where they show (a CSS highlight, as find on the page: the notes' own HTML
    // is untouched); none where the browser has no highlights. One name for all: the box typed in last.
    const lit = window.CSS?.highlights && typeof Highlight === 'function' ? new Highlight() : null;
    const draw = () => {
      const old = sec.querySelector(':scope > .refs-list');
      if (old) { this.dropLive(old); old.remove(); }
      sec.querySelector(':scope > .ref-none')?.remove();
      const words = fold(input.value).split(/\s+/).filter(Boolean);
      let gs = groups;
      if (words.length || picks.size) gs = groups.map((g) => {
        const ts = words.length ? textOf(g) : null, ns = picks.size ? refNames(g) : null;
        return { ...g, hits: g.hits.filter((_, i) => words.every((w) => ts[i].includes(w)) && (!ns || chips.passes(ns[i]))) };
      }).filter((g) => g.hits.length);
      btn.dataset.on = picks.size ? 'true' : 'false';
      const filtering = words.length || picks.size;
      const n = gs.reduce((s, g) => s + g.hits.length, 0), of = groups.reduce((s, g) => s + g.hits.length, 0);
      count.textContent = filtering ? `${n} of ${of} match` : said; // (the heading's count while filtering)
      paint();
      lit?.clear();
      if (lit && words.length) CSS.highlights.set('ref-filter', lit);
      if (!gs.length) { sec.append(h('p', 'note ref-none', words.length ? `No references mention “${esc(input.value.trim())}”.` : 'No references match these pages.')); return; }
      fill(gs, words.length && lit ? (el) => litWords(el, words, lit) : null);
    };
    const set = (change) => setRefPrefs(host, { ...refPrefs(host), ...change });
    const close = () => {
      set({ open: false });
      clearTimeout(timer);
      const had = input.value || picks.size;
      input.value = '';
      recount();
      chips.clear();
      if (bar.contains(document.activeElement)) btn.focus({ preventScroll: true });
      if (had) draw(); else paint();
    };
    const setBar = (sh) => { bar.hidden = sh; };
    btn.onclick = (e) => {
      if (refPrefs(host).open) { slide(bar, true, setBar); close(); return; } // (it slides shut)
      set({ open: true });
      // (it slides open; the page buttons fit to their two rows before slide() measures the bar's height)
      slide(bar, false, (sh) => { setBar(sh); if (!sh) chips.fit(); paint(); });
      // Build 62 (his note of Nov 26): on a phone, the cursor in the box brought the keyboard up over
      // the page buttons below it. A finger's tap now only opens the filter (a tap on the box types);
      // a mouse click or a key (Enter or Space on the button) still puts the cursor there.
      // (e.pointerType says what pressed the button: 'touch', 'pen', 'mouse', or '' for a key.)
      if (e?.pointerType !== 'touch' && e?.pointerType !== 'pen') input.focus({ preventScroll: true });
    };
    // Sort: a small menu of the orders, each both ways; the one in use ticked
    sortBtn.onclick = () => {
      const now = refPrefs(host).sort;
      const item = (k, label) => ({ label, on: k === now, run: () => { set({ sort: k }); draw(); } });
      menu(sortBtn, [{ head: 'Last changed' }, item('changed', 'Newest first'), item('changed-old', 'Oldest first'),
        { head: 'Name' }, item('name', 'A to Z'), item('name-za', 'Z to A'),
        { head: 'Date created' }, item('created', 'Newest first'), item('created-old', 'Oldest first')], { cls: 'sort-menu' });
    };
    all.onclick = () => {
      const f = refFolds(), shut = !keys().every((k) => f.has(k));
      for (const k of keys()) if (shut) f.add(k); else f.delete(k);
      session.set('refFolds', [...f]);
      // Dec 9 (he asked: "fold and unfold every level, not just the top one or two"): the notes inside
      // each reference fold or open too, kept for the references drawn later (refLevel, App.refTree)
      setRefLevel(host, shut ? 'shut' : 'open');
      // (he asked, Nov 27: Fold all and Open all slide as smoothly as one group does; they used to draw
      // the whole list again, which flashed it away and back) each group on the page that changes slides
      // shut or open, all together, in the same time; groups not drawn yet read the folds when they are.
      // Inside a group that opens, its references are set open before it slides, so it opens to its full
      // height in one movement; inside a group that folds, after it has slid shut, out of sight; inside a
      // group that stays open, the notes slide open or shut in place (slideRefRows).
      const move = () => {
        let last = null; // (the last movement started: keepPlace trims its room when it ends)
        for (const g of sec.querySelectorAll('.refgrp')) {
          if (!g.foldKey) continue;
          const boxes = [.../** @type {NodeListOf<HTMLElement & {tree?: any}>} */ (g.querySelectorAll(':scope > .refnote'))].filter((b) => b.tree);
          const level = () => { for (const b of boxes) { b.tree.shut = refShutSet(b.tree.hit, b.tree.notes, 1, shut ? 'shut' : 'open'); drawRefs(b); } };
          const folded = g.classList.contains('folded');
          if (folded === shut) { // (stays as it is)
            if (folded) level(); // (out of sight: at once)
            else for (const b of boxes) { b.tree.shut = refShutSet(b.tree.hit, b.tree.notes, 1, shut ? 'shut' : 'open'); last = this.slideRefRows(b) ?? last; }
            continue;
          }
          if (!shut) level(); // (opening: its references open first, then it slides open to its full height)
          const a = this.slideGroup(g, shut);
          if (shut) { if (a) a.finished.then(level, level); else level(); } // (folding: its notes fold once it's shut)
          last = a ?? last;
        }
        return last;
      };
      if (shut) keepPlace(all, move); else move(); // (folding all: the heading stays put)
      paint();
    };
    let timer;
    input.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { recount(fold(input.value).split(/\s+/).filter(Boolean)); chips.draw(); draw(); }, 150); };
    input.onkeydown = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); if (input.value) { input.value = ''; clearTimeout(timer); recount(); chips.draw(); draw(); } else close(); }
      if (e.key === 'Enter') input.blur(); // (a phone's keyboard goes away, the matches stay)
    };
    // a group's own arrow changes what "Fold all" should do
    sec.addEventListener('click', (e) => { if (e.target.closest('.grp-fold')) setTimeout(paint); });
    paint();
  }

  /** A page's linked references (refTree each), drawn after its own notes have shown and a few at a
   *  time (about 12 ms of work, then the screen gets a turn), so a page that hundreds of notes link
   *  to opens as quickly as any other. Stops if the page is left meanwhile. */
  fillRefs(sec, groups, host = '', mark = null) {
    const wrap = h('div', 'refs-list');
    wrap.addEventListener('click', (e) => this.refClick(e));
    sec.append(wrap);
    // (mark: the filter's words lit in each reference as it's drawn, App.refTools)
    const tree = (x) => { const b = this.refTree(x, refLevel(host)); mark?.(b); return b; }; // (levels: as the last Fold all / Open all left them)
    let gi = 0, hi = 0, grp = null; // the group being filled, and its next reference
    const step = () => {
      if (!wrap.isConnected) return;
      const t0 = performance.now();
      while (gi < groups.length && performance.now() - t0 < 12) {
        const g = groups[gi];
        if (!g.hits.length) { gi++; continue; }
        if (!grp) {
          grp = this.refGroup(g, host && refKey('l', host, g.page), (el) => { for (const x of g.hits) el.append(tree(x)); });
          mark?.(grp.firstChild);
          wrap.append(grp);
          if (grp.later) { grp = null; gi++; continue; } // folded: its references wait until it's opened
        }
        grp.append(tree(g.hits[hi++]));
        if (hi >= g.hits.length) { grp = null; gi++; hi = 0; }
      }
      if (gi < groups.length) setTimeout(step, 0);
    };
    requestAnimationFrame(() => setTimeout(step, 0));
  }

  /** A group of references from one page (g.page), headed by its name with an arrow that folds the
   *  page's references away and opens them again, as nested notes fold (foldGroup; kept for this
   *  session under key, if any). Its references are the caller's to add; for a group that starts
   *  folded, draw(grp) is kept to add them when it's opened (grp.later). */
  refGroup(g, key, draw) {
    const grp = h('div', 'refgrp');
    grp.dataset.page = g.page;
    const shut = !!key && refFolds().has(key);
    // a clear heading (he asked, Oct 27): its icon:: emoji, else a small calendar for a journal day (days
    // and pages tell apart at a glance), the name, and how many of its notes are listed
    const ic = this.icon(g.page) || (g.journal ? `<span class="grp-day" aria-hidden="true">${ICON.calendar}</span>` : '');
    const n = g.hits?.length ?? 0;
    grp.innerHTML = `<h3><button type="button" class="grp-fold" aria-expanded="${!shut}" aria-label="${shut ? 'Unfold' : 'Fold'} the references from ${esc(g.page)}"></button>${ic}${pageLink(g.page)}<span class="grp-n">${n} note${n === 1 ? '' : 's'}</span></h3>`;
    grp.foldKey = key || null;
    if (shut) { grp.classList.add('folded'); grp.later = draw; }
    return grp;
  }
  /** The arrow on a reference group's heading (b) folds it, or opens it (drawing what waited). */
  foldGroup(b) {
    const grp = b.closest('.refgrp'), shut = !grp.classList.contains('folded');
    if (shut) keepPlace(b, () => this.slideGroup(grp, true)); // (its heading stays put; its notes slide shut)
    else this.slideGroup(grp, false);
  }
  /** A reference group (grp) slides shut (shut true) or open, and its arrow and the kept folds follow:
   *  by its own arrow (foldGroup), or with all the others ("Fold all" / "Open all"). Returns the
   *  Animation, or null. */
  slideGroup(grp, shut) {
    const b = grp.querySelector('.grp-fold');
    const set = (sh) => {
      grp.classList.toggle('folded', sh);
      if (!sh && grp.later) { const draw = grp.later; grp.later = null; draw(grp); } // (drawn the first time it opens)
    };
    const anim = slide(grp, shut, set); // (null when animations are off)
    if (!b) return anim;
    b.setAttribute('aria-expanded', String(!shut));
    b.setAttribute('aria-label', `${shut ? 'Unfold' : 'Fold'} the references from ${grp.dataset.page}`);
    if (grp.foldKey) {
      const all = refFolds();
      if (shut) all.add(grp.foldKey); else all.delete(grp.foldKey);
      session.set('refFolds', [...all]);
    }
    return anim;
  }

  /** Reference lists. opts.link: page name, adds "Link" buttons (unlinked references). opts.tree:
   *  linked references, each with the notes around it (refTree). */
  groupsEl(groups, opts = {}) {
    const wrap = h('div');
    // (refClick also folds a group; elsewhere only that)
    wrap.addEventListener('click', (e) => { if (opts.tree) this.refClick(e); else if (e.target.closest('.grp-fold')) this.foldGroup(e.target.closest('.grp-fold')); });
    for (const g of groups) {
      const fill = (grp) => {
        for (const hit of g.hits) {
          if (opts.tree) { grp.append(this.refTree(hit, refLevel(opts.host))); continue; } // (levels: as the last Fold all / Open all left them)
          const row = refRow(hit, opts.link ? '<button class="btn ghost small linkit">Link</button>' : '');
          row.style.setProperty('--d', Math.min(hit.depth, 4));
          row.onclick = async (e) => {
            if (e.target.closest('a')) return;
            if (e.target.matches('input.todo')) { e.preventDefault(); this.tickRef(g.page, hit.line, row.refText, row); return; }
            if (e.target.closest('.linkit')) {
              e.stopPropagation();
              try {
                const res = await call('link_mention', { page: g.page, line: hit.line, base: hit.text, target: opts.link });
                if (res.conflict) { this.toast('That note changed since; open the page to link it there.'); return; }
                row.remove();
                this.toast('Linked', 1200);
                await this.reloadPage(g.page);
              } catch (err) { this.toast(String(err)); }
              return;
            }
            this.go('page', g.page, { line: hit.line });
          };
          grp.append(row);
        }
      };
      const grp = this.refGroup(g, opts.host && refKey(opts.link ? 'u' : 'l', opts.host, g.page), fill);
      if (!grp.later) fill(grp);
      wrap.append(grp);
    }
    return wrap;
  }

  /** A linked reference as Logseq shows it: the notes it sits under as a faint path above it, then
   *  the note (a row as in other reference lists) with its sub-notes under it (.kid, a dot each),
   *  indented as in their page (data-d: levels below the reference). Levels from
   *  :ref/default-open-blocks-level on start folded (1 = the note itself, 2 = its sub-notes), and so
   *  does a note folded in its page; the arrow opens and folds them. level ('open' or 'shut', from
   *  Fold all / Open all: refLevel) opens or folds every level instead. Over the 50 sub-notes sent:
   *  "… N more". Clicks: refClick. */
  refTree(hit, level = null) {
    const box = h('div', 'refnote');
    if (hit.parents) {
      const path = h('div', 'refpath');
      path.innerHTML = hit.parents.map((p) => `<a href="#" data-line="${p.line}">${esc(firstWords(p.text))}</a>`).join('<span class="sep"> › </span>');
      box.append(path);
    }
    const open = Math.max(1, this.summary?.config?.ref_open_level ?? 2);
    const notes = hit.kids ? [hit, ...hit.kids] : [hit];
    // which notes start folded; rows are made only for notes that show (a folded note's sub-notes
    // when it's opened: a page linked from hundreds of notes stays quick)
    // (level: what the last Fold all / Open all did, refLevel; it wins over the config and the pages' folds)
    const shut = refShutSet(hit, notes, open, level);
    box.tree = { hit, notes, shut, rows: new Map() };
    drawRefs(box);
    if (hit.more) {
      const more = h('div', 'refhit kid refmore', `<div class="bc">… ${hit.more} more</div>`);
      more.dataset.d = 1;
      box.append(more);
    }
    return box;
  }

  /** A click in a list of linked references (refTree): a part of the path or a note goes to that
   *  note in its page, "… N more" opens the reference on its own (all its sub-notes), an arrow
   *  folds or opens; a link in the words is linkClick's. */
  refClick(e) {
    const gf = e.target.closest('.grp-fold');
    if (gf) { this.foldGroup(gf); return; }
    const box = e.target.closest('.refnote');
    if (!box) return;
    const page = box.parentElement.dataset.page;
    const at = e.target.closest('.refpath [data-line]');
    if (at) { e.preventDefault(); this.go('page', page, { line: +at.dataset.line }); return; }
    if (box.live) return; // (being edited in place: its outline takes its own clicks)
    if (e.target.closest('a')) return;
    const f = e.target.closest('.fold');
    if (f) {
      const row = f.parentElement, k = +row.dataset.k;
      const shut = row.classList.toggle('collapsed');
      if (shut) box.tree.shut.add(k); else box.tree.shut.delete(k);
      foldSays(f, shut);
      // (he asked, Dec 1: this arrow "lacks the animation that is used in other places") the notes under it
      // slide open or shut as one block, as a note's arrow does in its page; folding keeps the page in place
      if (shut) keepPlace(row, () => this.slideRefRows(box)); else this.slideRefRows(box);
      return;
    }
    const row = e.target.closest('.refhit');
    if (!row) return;
    if (e.target.matches('input.todo')) { e.preventDefault(); this.tickRef(page, +row.dataset.line, row.refText, row); return; }
    const line = (row.classList.contains('refmore') ? box.querySelector('.refhit') : row).dataset.line;
    if (row.classList.contains('refmore') || line === '') { this.go(row.classList.contains('refmore') ? 'zoom' : 'page', page, { line: line === '' ? null : +line }); return; }
    // a note's words: edited right here, as part of this page (he asked, Oct 30, as Logseq does);
    // its page is a click on the group's name or on the path above it
    this.editRef(box, page, +line);
  }

  /** The notes of a linked reference (box: its .refnote, refTree) drawn again after a fold arrow changed
   *  box.tree.shut: the rows that go slide shut and the rows that come slide open, as one block, top to
   *  bottom, the way a note's sub-notes fold in its page (dom.js slideRowList). Returns the last Animation. */
  slideRefRows(box) {
    const from = rowsInMotion(box.sliding); // (still sliding: the new slide turns around from where it is, Dec 21)
    for (const a of box.sliding ?? []) a.finish(); // (one still sliding: it ends now)
    box.sliding = [];
    const rowsOf = () => [...box.querySelectorAll(':scope > .refhit')];
    // shown now, and how tall; a row still sliding shut counts as shut, its height kept in case it goes on shutting
    const before = new Map(), shutting = new Map();
    for (const r of rowsOf()) if (!r.hidden) (/** @type {any} */ (r).slidingShut ? shutting : before).set(r, heightOf(r));
    drawRefs(box);
    if (!motionOn()) return null;
    /** @type {Array<[HTMLElement, number]>} */ const going = [];
    /** @type {Array<[HTMLElement, number]>} */ const coming = []; // [row, height], top to bottom
    for (const r of rowsOf()) {
      const hide = r.hidden || (shutting.has(r) && (box.tree?.hiddenKs.has(+r.dataset.k) ?? false)); // (still folded: it goes on shutting)
      if ((before.has(r) || shutting.has(r)) && hide) going.push([r, before.get(r) ?? shutting.get(r)]);
      else if (!before.has(r) && !hide) coming.push([r, heightOf(r)]);
    }
    box.sliding = [...slideRowList(going, true, (d) => box.tree?.hiddenKs.has(+d.dataset.k) ?? true, from), ...slideRowList(coming, false, undefined, from)];
    return box.sliding.at(-1) ?? null;
  }

  /** A linked reference (box: its .refnote) becomes the real note, editable where it is: an Outline of
   *  its own page zoomed in on it (opts.embed), with every rule of editing a page (saves with the
   *  file's version, merges, the clash screen, Undo, the other side's catching up). line: the note
   *  clicked (the reference or one of its sub-notes), where typing starts. Its rows go; the path stays. */
  async editRef(box, page, line) {
    if (box.live) { const o = box.live, i = o.indexForLine(line); if (i !== null && i !== undefined) o.edit(i); return; }
    if (box.opening) return;
    box.opening = true;
    const hit = box.tree?.hit;
    try {
      const pv = await call('page', { name: page, today: today(), time: nowTime() });
      const pane = box.isConnected && this.paneOf(box);
      if (!pane) return;
      const host = h('div', 'ref-live');
      const o = new Outline(host, pv, this, { zoomLine: hit.line, embed: true });
      // the note moved or went since the list was drawn: open its page instead
      const first = (s) => String(s ?? '').split('\n')[0].trim();
      if (o.root === null || o.root === undefined || !o.blocks[o.root] || o.readonly || first(o.blocks[o.root].text) !== first(hit.text)) { this.go('page', page, { line: hit.line }); return; }
      box.querySelectorAll(':scope > .refhit').forEach((r) => r.remove());
      box.tree = null;
      box.append(host);
      box.classList.add('live');
      box.live = o;
      pane.outlines.push(o);
      const i = o.indexForLine(line);
      o.edit(i ?? o.root);
    } catch (err) {
      this.toast(String(err));
    } finally {
      box.opening = false;
    }
  }
  /** Notes being edited inside references (editRef) under el, about to be drawn again or taken away:
   *  their typing saved, then let go. */
  dropLive(el) {
    for (const p of this.tabs.panes) {
      p.outlines = p.outlines.filter((o) => {
        if (!o.embed || !el.contains(o.el)) return true;
        o.stopEdit();
        o.refIn = p; // (Undo can't reach its changes any more, and says so: App.step)
        o.flush().then(() => { if (!o.conflict) this.keepCopy(o); }); // (still not saved: nothing tries again from here, so a copy)
        return false;
      });
    }
  }

  /** A to-do's tick box in a list of references: ticked off (or back on) in its own page's file,
   *  as the To-dos list does; the row shows it at once, and its page, if open, is read again. */
  async tickRef(page, line, text, row) {
    if (!text || !Number.isFinite(line)) return;
    const open = !/^(DONE|CANCELED|CANCELLED)\b/.test(text);
    try {
      const to = open ? await call('task_done', { text, today: today() }) : text.replace(/^(DONE|CANCELED|CANCELLED)/, this.workflow() === 'now' ? 'LATER' : 'TODO');
      const res = await call('save_block', { name: page, line, base: text, text: to });
      if (!res.ok) { this.toast('That to-do changed somewhere else; open its page to tick it there.'); return; }
      if (/^(TODO|LATER) /.test(to) && open) this.toast('Repeating to-do: moved to its next date', 2200);
      const ticked = /^DONE\b/.test(to);
      if (row) {
        row.refText = to;
        row.classList.toggle('marker-done', ticked);
        const box = row.querySelector('input.todo');
        if (box) { box.checked = ticked; if (ticked === open) tick(box); } // (a glass look: a drop fills it)
      }
      this.widgetTasksSoon?.();
      await this.reloadPage(page); // (its own page, if it's open too)
    } catch (err) { this.toast(String(err)); }
  }

  linkClick(e) {
    const a = e.target.closest('a');
    if (!a || a.closest('.outline')) return;
    e.preventDefault();
    if (a.dataset.page) this.go('page', a.dataset.page);
    else if (a.getAttribute('href') && a.getAttribute('href') !== '#') this.openUrl(a.getAttribute('href'));
  }

  // ----- page actions -----
  /** The ⋯ menu beside a page's title. propsBox: its properties (renderPageProps); outline: its notes. */
  pageMenu(btn, pv, propsBox, outline) {
    const items = [];
    if (propsBox?.edit && !propsBox.has) items.push({ label: 'Add properties', icon: ICON.props, run: () => propsBox.edit() });
    if (!pv.info.journal) items.push({ label: 'Rename…', icon: ICON.pen, run: () => this.renamePage(pv.info.name) });
    items.push({ label: 'Find on this page', icon: ICON.search, run: () => this.find.open() });
    // today's, while some wait (nothing on the page itself says so: he asked, Dec 30)
    if (this.captures && outline?.el.closest('.sheet.today')) items.push({ label: 'File quick captures…', icon: ICON.tray, hint: String(this.captures), run: () => import('./captures.js').then((m) => m.fileCaptures(this)) });
    // Build 52: the optional AI on the whole page (ui/ai-page.js, loaded when first used), once an AI is set up
    if (outline && document.documentElement.classList.contains('ai-on') && propsBox?.parentElement) {
      const head = propsBox.parentElement;
      const ai = () => import('./ai-page.js');
      items.push({ label: 'Ask about this page…', icon: ICON.polish, run: () => ai().then((m) => m.askAbout(this, head, outline, pv.info.name)) });
      if (!pv.info.journal && !outline.readonly) items.push({ label: 'Suggest aliases and a description', icon: ICON.polish, run: () => ai().then((m) => m.suggestAliases(this, head, outline, propsBox, pv.info.name)) });
    }
    // Build 48 (he asked): the notes that link to files in assets, lit, with a count (attach.js)
    if (outline) items.push({ label: this.attach?.on ? 'Hide attachments' : 'Show attachments on this page', icon: ICON.clip, run: () => this.showAttachments() });
    // its earlier versions: backups and safety copies (history.js)
    if (outline) items.push({ label: 'History…', icon: ICON.history, run: () => openHistory(this, outline) });
    // as text, OPML or HTML, to the clipboard or a file (export.js, loaded when first used)
    if (outline) items.push({ label: 'Copy page as text…', icon: ICON.copyText, run: () => import('./export.js').then((m) => m.exportPage(this, outline, pv)) });
    // a leanoutliner://page/… link: opens the app right at this page (links.rs, openLink)
    items.push({ label: 'Copy link', icon: ICON.chain, run: () => this.copyLink(pageLinkUrl(pv.info.name), 'Link to this page copied') });
    // the Windows app: its file, selected in File Explorer (not on a phone)
    if (isApp && !isAndroid && pv.info.exists) items.push({ label: 'Show file in Explorer', icon: ICON.folder, run: () => call('reveal_file', { name: pv.info.name }).catch((e) => this.toast(said(e), 5000)) });
    const T = this.tabs; // wide windows: tabs and two sides (tabs.js)
    if (T.on) {
      const p = this.paneOf(btn) ?? T.pane;
      const place = () => { T.activate(T.panes.indexOf(p)); return placeOf(T.tab(p)); };
      items.push({ label: 'Open in a new tab', icon: ICON.tabNew, run: () => T.open(place()) });
      items.push({ label: 'Open to the side', icon: ICON.side, run: () => T.open(place(), 'side') });
      if (T.panes.length > 1) items.push({ label: 'Close this side', icon: ICON.winClose, run: () => T.closePane(T.panes.indexOf(p)) });
    }
    // (wide windows on the laptop: a phone's notes use its whole width anyway)
    if (!isAndroid && !matchMedia('(max-width: 860px)').matches) items.push({ label: this.wide ? 'Back to reading width' : 'Wide mode: use the whole width', icon: this.wide ? ICON.narrow : ICON.wide, hint: 't w', run: () => this.setWide() });
    items.push({ label: 'Print or save as PDF', icon: ICON.print, run: () => this.printPage() });
    if (pv.info.exists || outline?.exists) items.push({ label: 'Delete page…', icon: ICON.trash, danger: true, run: async () => { if (await this.deletePages([pv.info.name])) this.go('journals'); } });
    menu(btn, items);
  }

  /** How many quick captures can be filed, for today's ⋯ menu and the command list (captures.js). */
  async countCaptures() {
    try {
      const p = await call('captures', { today: today() });
      this.captures = p.pages.reduce((n, g) => n + g.rows.length, p.tidy.length) + (placesOn() ? p.stay.filter((r) => r.ask).length : 0); // (Suggest places on: those the AI may be asked about too)
    } catch { /* as it was */ }
  }

  /** "Show attachments on this page" (attach.js, loaded the first time); again: they're cleared. */
  async showAttachments() {
    if (!this.attach) { const { Attachments } = await import('./attach.js'); this.attach ??= new Attachments(this); }
    await this.attach.toggle();
  }

  /** True (and says so) while a page waits for his choice on the clash screen: renaming or deleting
   *  pages then could take that page's file away from under it. only: just outline only's page (on
   *  either side; putting an earlier version back, history.js). */
  clashWaiting(only = null) {
    const o = (only ? this.sameFileAs(only) : this.outlines).find((x) => x.conflict);
    if (o) this.toast(`First choose which version of “${o.name}” to keep (the button at the top of the page).`, 5000);
    return !!o;
  }
  /** The outlines showing outline o's file (o itself too): the same page on both sides. */
  sameFileAs(o) { return this.outlines.filter((x) => sameFile(x, o)); }

  /** Rename a page (to: the new name; none: ask for it). A name another page already has offers to
   *  merge the two (mergePages), as Logseq does. True when it was renamed or merged. */
  async renamePage(name, to = null) {
    if (this.clashWaiting()) return false;
    let v = to;
    if (v === null) {
      const info = this.names.find((n) => n.name.toLowerCase() === name.toLowerCase());
      const n = info?.refs || 0;
      v = await promptBox({ title: 'Rename page', value: name, ok: 'Rename', body: n ? `Links to it in ${n} place${n === 1 ? '' : 's'} will be updated to the new name.` : '' });
    }
    if (v === null || !v.trim() || v.trim() === name) return false;
    v = v.trim();
    // a page with that name already? Then the two can be merged (its notes and links go there)
    let into;
    try { into = await call('rename_target', { name, new_name: v }); } catch (e) { this.toast(said(e), 6000); return false; }
    // (its other names, if it has some: they come along in a note, so they stop naming a page)
    const o = into && this.outlines.find((x) => x.root === null && x.name.toLowerCase() === name.toLowerCase());
    const alias = !!o && /(^|\n)[ \t]*(- )?alias::/i.test(`${o.doc?.preamble ?? ''}\n${o.blocks?.[0]?.text ?? ''}`);
    if (into && !(await confirmBox({
      title: `“${into}” already exists`,
      body: `Merge “${esc(name)}” into it? The notes of “${esc(name)}” go at the end of “${esc(into)}”, links to “${esc(name)}” will point to “${esc(into)}”, and its file goes to the bin (<code>${own()}/.recycle</code>).${alias ? ` Its other names (<code>alias::</code>) come along in a note, so links to them stop leading anywhere, as in Logseq.` : ''}`,
      ok: 'Merge pages',
    }))) return false;
    if (!(await this.readyToRename())) return false;
    if (into) return this.mergePages(name, into);
    try {
      const res = await call('rename', { name, new_name: v });
      if (res.favorites && this.summary?.config) this.summary.config.favorites = res.favorites; // (a favourite follows its new name)
      await this.refreshNames();
      this.renameRecent(name, res.name);
      this.toast(res.files_changed ? `Renamed. Updated links in ${res.files_changed} other page${res.files_changed === 1 ? '' : 's'}.` : 'Renamed.', 4000);
      if (res.skipped.length) this.toast(`Renamed, but ${res.skipped.length} file(s) couldn’t be updated (not plain text, or being changed elsewhere just then): ${res.skipped.join(', ')}`, 8000);
      this.tabs.renamed(name, res.name); // every tab (and the address) follows the new name
      this.redrawAll();
      return true;
    } catch (e) { this.toast(said(e), 6000); return false; }
  }
  /** Before a rename, a merge or its Undo: every page saved (both sides are drawn again after it, as
   *  links in them may change: not with typing that couldn't be saved, which that would drop), and
   *  no clash waiting (saving just now may have met one). */
  async readyToRename(what = 'renamed') {
    await Promise.all(this.outlines.map((o) => { o.stopEdit(); return o.flush(); }));
    if (this.clashWaiting()) return false;
    const unsaved = this.outlines.find((o) => o.dirty && !o.readonly);
    if (unsaved) { this.toast(`“${unsaved.name}” couldn’t be saved just now, so nothing was ${what}. Try again in a moment.`, 6000); return false; }
    return true;
  }
  /** Both sides drawn again where they were (they're saved; links in them may have changed). */
  redrawAll() {
    for (const p of this.tabs.panes) {
      if (getComputedStyle(p.el).overflowY !== 'visible') this.tabs.tab(p).top = Math.round(p.el.scrollTop);
      p.outlines = [];
      this.draw(p, { restore: true });
    }
  }
  /** Merge page name into page into (the core's merge_pages: name's notes at the end of into, links
   *  to name point at into, name's file to the bin), then show into; the message has an Undo. */
  async mergePages(name, into) {
    let res;
    try { res = await call('merge_pages', { name, into }); } catch (e) { this.toast(said(e), 7000); await this.refreshNames(); return false; }
    if (res.favorites && this.summary?.config) this.summary.config.favorites = res.favorites; // (a favourite of name now names into)
    await this.refreshNames();
    this.renameRecent(name, res.name);
    this.tabs.renamed(name, res.name, true); // (a tab zoomed into one of its notes shows the whole page)
    this.redrawAll();
    const notes = res.notes ? ` ${res.notes} note${res.notes === 1 ? '' : 's'} added at its end${res.props ? ' (its properties first)' : ''}.` : '';
    const links = res.files_changed ? ` Links updated in ${res.files_changed} other page${res.files_changed === 1 ? '' : 's'}.` : '';
    this.toast(`Merged “${name}” into “${res.name}”.${notes}${links}`, 9000, { label: 'Undo', run: () => this.undoMerge(res.undo, name) });
    if (res.skipped.length) setTimeout(() => this.toast(`These files link to “${name}” but couldn’t be changed (not plain text, or being changed elsewhere just then): ${res.skipped.join(', ')}`, 8000), 9000);
    return true;
  }
  /** The merge message's Undo: both pages (and the links) as they were, if nothing changed since. */
  async undoMerge(undo, name) {
    if (!(await this.readyToRename())) return;
    try {
      const back = await call('undo_merge', { undo });
      try { const s = await call('summary'); if (this.summary) this.summary.config = s.config; } catch { /* favourites as they were shown */ }
      await this.refreshNames();
      this.redrawAll();
      this.go('page', back);
      this.toast(`“${back}” is back as it was.`, 4000);
    } catch (e) { this.toast(said(e), 9000); await this.refreshNames(); this.redrawAll(); }
  }

  /** Rename a page by clicking its title, as in Logseq: the name becomes editable where it was
   *  clicked (tapped); Enter or leaving it renames (renamePage: links follow everywhere; a name
   *  another page has offers to merge the two), Esc puts it back. Switching to another window keeps
   *  it editable. prefix: a namespaced page's parents ("APRON/"), shown above its name. */
  editTitle(el, pv, prefix, e) {
    if (!el || el.isContentEditable) return;
    const old = el.textContent;
    el.contentEditable = 'plaintext-only';
    if (!el.isContentEditable) el.contentEditable = 'true';
    el.spellcheck = false;
    el.setAttribute('role', 'textbox');
    el.setAttribute('aria-label', 'Page name');
    el.parentElement.classList.add('renaming');
    el.focus({ preventScroll: true });
    // the caret where he clicked, else at the end
    const sel = getSelection(), at = e && document.caretRangeFromPoint?.(e.clientX, e.clientY);
    const r = at && el.contains(at.startContainer) ? at : document.createRange();
    if (r !== at) { r.selectNodeContents(el); r.collapse(false); }
    sel.removeAllRanges();
    sel.addRange(r);
    let over = false;
    const finish = async (keep) => {
      if (over) return;
      over = true;
      el.removeEventListener('keydown', onKey);
      el.removeEventListener('blur', onBlur);
      el.removeAttribute('contenteditable');
      el.removeAttribute('role');
      el.removeAttribute('aria-label');
      el.parentElement?.classList.remove('renaming');
      if (document.activeElement === el) el.blur();
      const typed = el.textContent.replace(/\s+/g, ' ').trim();
      if (!keep || !typed || typed === old.trim()) { el.textContent = old; return; }
      el.textContent = typed;
      if (!(await this.renamePage(pv.info.name, prefix + typed)) && el.isConnected) el.textContent = old;
    };
    const onKey = (k) => {
      k.stopPropagation(); // (letters of the name, not the app's keys)
      if (k.isComposing) return;
      if (k.key === 'Enter') { k.preventDefault(); finish(true); }
      else if (k.key === 'Escape') { k.preventDefault(); finish(false); }
    };
    const onBlur = () => { if (document.hasFocus()) finish(true); }; // (another window: still renaming when he's back)
    el.addEventListener('keydown', onKey);
    el.addEventListener('blur', onBlur);
  }

  /** Put a link on the clipboard and say so. */
  async copyLink(link, said) {
    try { await navigator.clipboard.writeText(link); this.toast(said, 2500); } catch { this.toast('Couldn’t copy to the clipboard.', 4000); }
  }

  /** A leanoutliner://page/<name> or …/note/<id> link (outline_core::link): clicked in a note, in
   *  another program while the app is open (the "lean-link" event, links.rs) or before it started
   *  ("start_link"), or on the phone (MainActivity, openShortcut). A page opens; a note opens zoomed
   *  in, as Logseq's block links do. False when it isn't such a link. */
  async openLink(link) {
    let l = null;
    try { l = await call('link', { link: String(link) }); } catch { /* not ours */ }
    if (!l || (l.kind !== 'page' && l.kind !== 'note' && l.kind !== 'app')) return false;
    if (!this.vaultOpen) { this.toast('First choose your notes folder (Settings).', 4000); return true; }
    this.closeSearch();
    if (l.kind === 'page') this.go('page', l.name);
    if (l.kind === 'note') {
      let hit = null;
      try { [hit] = await call('blocks_by_id', { ids: [l.id] }); } catch { /* below */ }
      if (hit) this.go('zoom', hit.page, { line: hit.line });
      else this.toast('That note isn’t in your notes any more (no note has its id).', 5000);
    }
    return true;
  }

  renameRecent(from, to) {
    const seen = new Set(); // (merged into a page that was in the list already: once)
    store.set('recent', this.recent().map((n) => (n.toLowerCase() === from.toLowerCase() ? to : n)).filter((n) => !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase())));
    this.renderSideLists();
  }

  /** Delete pages (they go to the bin, .thinky/.recycle). Returns true if deleted. */
  async deletePages(names) {
    if (this.clashWaiting()) return false;
    const links = names.reduce((s, n) => s + (this.names.find((x) => x.name.toLowerCase() === n.toLowerCase())?.refs || 0), 0);
    const what = names.length === 1 ? `“${esc(names[0])}”` : `${names.length} pages`;
    const ok = await confirmBox({
      title: names.length === 1 ? 'Delete this page?' : `Delete ${names.length} pages?`,
      body: `${what} will be moved to the bin (<code>${own()}/.recycle</code> in your notes folder); you can bring ${names.length === 1 ? 'it' : 'them'} back from Settings.${links ? ` <b>${links} link${links === 1 ? '' : 's'}</b> from other notes will point to a page without a file.` : ''}`,
      ok: 'Delete', danger: true,
    });
    if (!ok) return false;
    await Promise.all(this.outlines.map((o) => { o.stopEdit(); return o.flush(); }));
    if (this.clashWaiting()) return false; // (again: saving just now may have met one, on either side)
    try {
      const n = await call('delete', { names });
      await this.refreshNames();
      store.set('recent', this.recent().filter((r) => !names.some((x) => x.toLowerCase() === r.toLowerCase())));
      this.renderSideLists();
      for (const p of this.tabs.panes) { // (deleted pages' editors aren't saved again)
        const had = p.outlines.length;
        for (const o of p.outlines) if (names.some((x) => x.toLowerCase() === o.name.toLowerCase())) this.keepCopy(o); // (typing that couldn't be saved)
        p.outlines = p.outlines.filter((o) => !names.some((x) => x.toLowerCase() === o.name.toLowerCase()));
        if (p.outlines.length !== had && p !== this.pane) this.draw(p); // the other side showed one: as it is now
      }
      this.toast(`Deleted ${n} page${n === 1 ? '' : 's'}. You can restore them in Settings → Safety.`, 4000);
      return true;
    } catch (e) { this.toast(String(e), 6000); await this.refreshNames(); return false; }
  }

  printPage() {
    if (window.LeanAndroid?.print) window.LeanAndroid.print(document.title);
    else window.print();
  }

  /** What a page link's small menu adds for that link (tabs.js linkMenu, a right-click or a sidebar
   *  entry's ⋯): a favourite in the sidebar can be taken off the list there. */
  linkItems(a) {
    const name = a.closest('#favs') && a.dataset.page;
    return name ? [{ label: 'Remove from favourites', run: () => this.toggleFavourite(name) }] : [];
  }

  async toggleFavourite(name) {
    const favs = this.summary?.config?.favorites || [];
    const on = !favs.some((f) => f.toLowerCase() === name.toLowerCase());
    try {
      this.summary.config.favorites = await call('set_favorite', { name, on });
      this.renderSideLists();
      for (const b of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.title-row [data-a="fav"]'))) { // (the page may be open on both sides)
        if (b.dataset.name?.toLowerCase() !== name.toLowerCase()) continue;
        b.classList.toggle('on', on);
        b.setAttribute('aria-label', on ? 'Remove from favourites' : 'Add to favourites');
      }
      this.toast(on ? 'Added to favourites' : 'Removed from favourites', 1500);
    } catch (e) { this.toast(String(e), 5000); }
  }

  randomPage() {
    const pool = this.names.filter((n) => n.exists && !n.journal);
    if (pool.length) this.go('page', pool[Math.floor(Math.random() * pool.length)].name);
  }

  // ----- looks, text size, sidebar -----
  /** A look picked (sidebar list, Settings, commands): it becomes the day or the night look, by its kind.
   *  With Light or Dark it shows at once (a night look picked in Light turns Dark on: he chose it); with
   *  Match system it shows when the system is that way, and a message says so otherwise. */
  setSkin(id) {
    if (id.startsWith('own-') && !SKIN_IDS.has(id)) return; // (a card still showing for a look whose file just went)
    if (!SKIN_IDS.has(id)) id = 'calm'; // (Grimoire, taken out in Build 32, too; boot.js does the same before the first paint)
    const st = lookState(), dark = !!skinOf(id).dark;
    st[dark ? 'night' : 'day'] = id;
    if (st.mode !== 'system') st.mode = dark ? 'dark' : 'light';
    this.saveLooks(st, dark ? 'skinNight' : 'skinDay');
    if (st.mode === 'system' && dark !== darkSystem()) this.toast(`${dark ? 'Night' : 'Day'} look saved: it shows when your system is ${dark ? 'dark' : 'light'}.`);
  }
  /** Light, Dark or Match system (Settings → Look, the commands). */
  setLookMode(mode) {
    const st = lookState();
    st.mode = mode;
    this.saveLooks(st);
  }
  saveLooks(st, picked = '') {
    store.set('lookMode', st.mode);
    // (a look of his own stays his pick while its file is away, unless he picks another in its place)
    for (const [slot, id] of [['skinDay', st.day], ['skinNight', st.night]]) if (slot === picked || !store.get(slot, '').startsWith('own-')) store.set(slot, id);
    this.showSkin(shownLook(st));
  }
  /** Shows a look (the one lookState says): the page, the widgets, the bars, the capture box. */
  showSkin(id, force = false) {
    if (!SKIN_IDS.has(id)) id = 'calm';
    const was = document.documentElement.dataset.skin;
    document.documentElement.dataset.skin = id;
    store.set('skin', id); // (the look shown: an older build reads it)
    const cur = $('#side .look-cur');
    if (cur) cur.innerHTML = lookName(skinOf(id));
    if (was === id && this.skinShown && !force) return; // (nothing else changed; force: its colours did, e.g. the link colour)
    this.skinShown = true;
    wearMotion();
    relight();
    if (this.started) { this.barScroll(); this.pinSoon(); } // (Starling's bar covers its light only once words come up to it)
    // the Android home-screen widgets and the "Add a note" pop-up follow the look (at every start and
    // look change; as #rrggbb, the colours as seen, which Android always reads: a look may use any
    // CSS colour, e.g. rgb() or color-mix(), and Android would fall back to its defaults for those)
    if (window.LeanAndroid?.setWidgetColors) {
      const c = lookColors(['link', 'mark-bg']);
      // Build 46: the journal widget draws notes as the app does, links in the look's link colour and
      // highlights on its highlight colour (sent first: setWidgetColors redraws the widget)
      window.LeanAndroid.setWidgetText?.(c.link, c['mark-bg']);
      window.LeanAndroid.setWidgetColors(c.surface, c.ink, c['ink-faint'], c.accent);
    }
    // and so do the phone's status bar (clock, battery) and navigation bar: the page's colour,
    // with dark icons on a light look and light icons on a dark one
    const rgb = (getComputedStyle(document.body).backgroundColor.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number);
    if (rgb.length === 3 && window.LeanAndroid?.setBarColors) {
      const hex = '#' + rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');
      const bars = () => window.LeanAndroid.setBarColors(hex, 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] > 140);
      // while the start-up drawing shows, the bars stay its cream (MainActivity paints them so): then the look's
      const sp = document.getElementById('splash');
      if (sp && !sp.classList.contains('done')) { this.barsLater = bars; setTimeout(() => { this.barsLater?.(); this.barsLater = null; }, 12500); } else bars(); // (12 s: when the drawing goes by itself)
    }
    // and so does the Windows "Add to journal" box, which draws itself without this page: it reads
    // the colours from a small file the app keeps (written only when they change). A moment later,
    // so starting up and trying looks one after another stay quick.
    if (!isAndroid) {
      clearTimeout(this.lookTimer);
      this.lookTimer = setTimeout(() => call('save_look', { look: id, colors: lookColors() }).catch(() => {}), 700);
    }
  }
  /** His own looks, read again from the notes folder: when it opens, on Refresh, when he comes back to the
   *  app and when Settings → Look opens. Only a change redraws anything. */
  async loadOwnLooks() {
    if (!this.summary) return; // (no folder open yet)
    let files;
    try { files = await call('own_looks'); } catch { return; } // (no folder open, or it can't be read just now: as they were)
    const looks = files.map((f) => ownLook(f, own() + '/looks'));
    if (JSON.stringify(looks) === JSON.stringify(SKINS.slice(BUILT_IN))) return;
    store.set('ownLooks', looks);
    takeOwnLooks(looks);
    this.showSkin(shownLook(), true);
    this.closeLooks?.(); // (the Look list, drawn from the old ones)
    this.looksChanged?.(); // (Settings → Look, while it shows)
  }
  /** Settings → Look, "Start from this look": a colours file with the colours showing now, worn at once. */
  async newOwnLook() {
    const dark = !!skinOf(document.documentElement.dataset.skin)?.dark;
    let file;
    try { file = await call('new_own_look', { text: startText(dark, lookColors(START_TOKENS)) }); } catch (e) { this.toast(said(e), 5000); return; }
    await this.loadOwnLooks();
    this.setSkin(ownId(file));
    const show = { label: 'Show file', run: () => call('reveal_look', { file }).catch((e) => this.toast(said(e), 5000)) };
    this.toast(`Made ${own()}/looks/${file}. Change its colours in any text editor, and the look follows.`, 9000, isApp && !isAndroid ? show : null);
  }
  /** The look picker: a short list that opens from the sidebar's Look button. Each row has a
   *  small live sample (data-skin on the sample paints it with that look's own colours and
   *  fonts). Picking applies at once and leaves the list open, so looks are easy to compare. */
  openLooks(anchor) {
    if (this.closeLooks) { this.closeLooks(); return; }
    const st = lookState();
    const box = h('div', 'pop looks');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Choose a look');
    // two groups, Day and Night (Build 39): the one picked in each is marked
    const row = (s) => `<li><button type="button" data-look="${s.id}" aria-pressed="${s.id === (s.dark ? st.night : st.day)}">
        <span class="look-sw" data-skin="${s.id}" aria-hidden="true"><span><i></i><b>Aa</b></span></span>
        <span class="look-txt"><b>${lookName(s)}</b><small>${esc(s.note)}</small></span></button></li>`;
    const mode = { light: 'Light', dark: 'Dark', system: 'Match system' }[st.mode];
    box.innerHTML = `<p class="looks-h">Day look</p><ul>${SKINS.filter((s) => !s.dark).map(row).join('')}</ul>
      <p class="looks-h">Night look</p><ul>${SKINS.filter((s) => s.dark).map(row).join('')}</ul>
      <a class="look-more" href="#/settings/look">Light, dark or match system (now: ${mode}), bigger previews: Settings</a>`;
    document.body.append(box);
    const rows = () => [...box.querySelectorAll('[data-look]')];
    const onDown = (e) => { if (!box.contains(e.target) && !anchor.contains(e.target)) close(); };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); anchor.focus(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); e.stopPropagation();
        const list = rows();
        const k = list.indexOf(document.activeElement);
        list[(k + (e.key === 'ArrowDown' ? 1 : list.length - 1) + list.length) % list.length].focus();
      }
    };
    const close = () => {
      closeFrom(box); // (closing fades like every other pop-up, Build 39)
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
      anchor.setAttribute('aria-expanded', 'false');
      this.closeLooks = null;
    };
    this.closeLooks = close;
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-look]');
      if (b) {
        this.setSkin(b.dataset.look);
        const dark = !!skinOf(b.dataset.look).dark;
        rows().forEach((x) => { if (!!skinOf(x.dataset.look).dark === dark) x.setAttribute('aria-pressed', x === b); });
      }
      else if (e.target.closest('.look-more')) close();
    });
    setTimeout(() => { document.addEventListener('pointerdown', onDown, true); document.addEventListener('keydown', onKey, true); }, 0);
    anchor.setAttribute('aria-expanded', 'true');
    place(box, anchor.getBoundingClientRect());
    if (liquidOn()) { // (a glass look: out of its button and back into it like the other menus; fading, the glass showed what's behind it sharply)
      const spot = spotIn(box, (anchor.querySelector('svg') ?? anchor).getBoundingClientRect());
      box.dataset.spot = JSON.stringify(spot);
      box.classList.add('grown');
      grow(box, spot);
    }
    (box.querySelector('[aria-pressed="true"]') || rows()[0]).focus();
  }
  textSize(s) {
    if (s === undefined) return store.get('textSize', 1);
    s = Math.round(Math.min(1.6, Math.max(0.8, s)) * 20) / 20;
    store.set('textSize', s);
    document.documentElement.style.setProperty('--text-scale', s);
    // Journals' far days (journalsView) are held at the height they had with the old text size: each is
    // drawn once more, so the browser notes its new height, and marked far again by its list's watcher
    for (const d of document.querySelectorAll('.sheet.day.far')) {
      d.classList.remove('far');
      const obs = /** @type {HTMLElement & { farObs?: IntersectionObserver }} */ (d.parentNode)?.farObs;
      if (obs) { obs.unobserve(d); obs.observe(d); }
    }
    return s;
  }
  /** Wide mode (Logseq's t w): the notes use the whole width of the window (or of their side)
   *  instead of stopping at a reading width. Remembered; boot.js puts it back before anything shows. */
  get wide() { return document.documentElement.classList.contains('wide'); }
  setWide(on = !this.wide, quiet = false) {
    document.documentElement.classList.toggle('wide', on);
    store.set('wide', on);
    if (!quiet) this.toast(on ? 'Wide mode: your notes use the whole width (t w to go back)' : 'Back to the reading width', 2200);
    this.pinSoon();
  }
  /** Show or hide the sidebar. In a wide window it slides away and the notes slide over with it, as
   *  in Logseq; the top strip stays as it is. */
  toggleSidebar(force) {
    const hide = force ?? !document.body.classList.contains('side-hidden');
    const done = hide !== document.body.classList.contains('side-hidden') && this.started ? this.slide() : null;
    document.body.classList.remove('side-peek', 'peeking'); // (a peek ends when it's shown or hidden for good)
    document.body.classList.toggle('side-hidden', hide);
    store.set('sideHidden', hide);
    this.hideMore?.();
    const b = $('#histbar [data-a="side"]');
    if (b) { b.setAttribute('aria-expanded', String(!hide)); b.title = `${hide ? 'Show' : 'Hide'} the sidebar (t l)`; }
    done?.();
  }
  /** A hidden sidebar peeks out while the mouse rests on its button (Build 43, he asked Nov 10, as in
   *  Notion): it floats over the notes (nothing moves), its links and buttons work, and it slides away
   *  when the mouse has left both it and the button (or Esc). A click on the button still pins it open.
   *  Wide windows with a mouse only; the phone's drawer is unchanged. */
  peekSidebar(hb) {
    const body = document.body, side = $('#side');
    if (!side) return;
    const can = () => body.classList.contains('side-hidden') && matchMedia('(min-width: 861px) and (hover: hover)').matches;
    let openT, shutT;
    const shut = () => { clearTimeout(openT); clearTimeout(shutT); body.classList.remove('side-peek'); };
    const near = (e) => e.pointerType === 'mouse' || e.pointerType === 'pen';
    hb.addEventListener('pointerdown', (e) => { if (e.target.closest('[data-a="side"]')) { clearTimeout(openT); openT = null; clearTimeout(shutT); } });
    hb.addEventListener('pointerover', (e) => {
      if (!near(e) || !e.target.closest('[data-a="side"]') || !can()) return;
      clearTimeout(shutT);
      if (body.classList.contains('side-peek')) return;
      openT = setTimeout(() => {
        openT = null;
        if (!can()) return;
        body.classList.toggle('peeking', motionOn()); // (slides in and out; at once with reduced motion)
        body.classList.add('side-peek');
      }, 120);
    });
    const leave = (e) => {
      if (!near(e) || !body.classList.contains('side-peek') && !openT) return;
      const to = e.relatedTarget;
      if (to && (side.contains(to) || to.closest?.('#histbar [data-a="side"]'))) return; // (moving between the two)
      clearTimeout(openT); openT = null;
      clearTimeout(shutT);
      shutT = setTimeout(shut, 300);
    };
    hb.addEventListener('pointerout', (e) => { if (e.target.closest('[data-a="side"]')) leave(e); });
    side.addEventListener('pointerleave', leave);
    side.addEventListener('pointerenter', () => { if (body.classList.contains('side-peek')) clearTimeout(shutT); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && body.classList.contains('side-peek')) shut(); });
    window.addEventListener('resize', () => { if (!can()) shut(); });
  }
  /** The sidebar is about to open or close in a wide window: it, what sits in the notes (each side's
   *  page, the find bar, the right side's buttons in the strip) is noted where it is now; the
   *  function returned, called once the layout changed, slides each from there to its new place.
   *  Only transforms move (no layout while sliding), so a 3,000-note page slides as smoothly as a short
   *  one. All in one timing, so that they keep together (a glass look's spring too). Not with reduced
   *  motion, nor in a narrow window (there it's a drawer). */
  slide() {
    if (matchMedia('(max-width: 860px), (prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off') return null;
    const side = $('#side'), col = $('#col'), els = [side, ...this.tabs.panes.map((p) => p.el.firstElementChild), $('#findbar'),
      ...document.querySelectorAll('#histbar .hb-nav[data-p="1"] > *, #histbar .tabs[data-p="1"], #histbar .tab-new[data-p="1"]')]
      .filter((el) => el && el.offsetParent);
    const was = els.map((el) => el.getBoundingClientRect().left); // (where they're seen, mid-slide too)
    // a look that lays the page as a rounded sheet (skins.css --pane-clip): where its left edge is seen now
    const sheet = getComputedStyle(col).overflowX === 'clip', edge = col.getBoundingClientRect().left + (parseFloat(getComputedStyle(col).clipPath.match(/ ([\d.]+)px(?: round|\))/)?.[1] ?? '') || 0);
    for (const a of this.slideAnims ?? []) a.cancel(); // (opened again while closing: from where it is)
    const root = document.documentElement;
    root.classList.add('sliding');
    side.getBoundingClientRect(); // (its shadow and corners change with it: app.css, html.sliding)
    return () => {
      const reach = (px) => { for (const el of [col, $('#main')]) el.style.setProperty('--pull', `${px}px`); };
      reach(0);
      const to = col.getBoundingClientRect().left;
      const t = lively({ duration: SLIDE_OPEN_MS, easing: GENTLE }, side.offsetWidth); // (the longest way of them all: no bounce is over 4 px)
      const anims = els.flatMap((el, k) => {
        const r = el.getBoundingClientRect(), dx = was[k] - r.left;
        const z = (el.offsetWidth ? r.width / el.offsetWidth : 1) || 1; // (the text size zooms the notes)
        if (Math.abs(dx) < 0.5) return [];
        const own = el === side ? new DOMMatrix(getComputedStyle(el).transform).m41 : 0; // (hidden, it stands to the left of the window)
        const seen = el === side && { visibility: 'visible' }; // (and is out of sight only once it's there)
        const frames = [{ transform: `translateX(${own + dx / z}px)`, ...seen }, { transform: own ? `translateX(${own}px)` : 'none', ...seen }];
        const light = el.parentElement.style.getPropertyValue('--sky-x') ? [el.parentElement.animate(frames, { ...t, pseudoElement: '::before' })] : []; // (a look's light beside the page's name goes with it)
        return [el.animate(frames, el.matches('.tab-new') ? { ...t, composite: 'add' } : t), ...light]; // (a "+" may still glide after a tab closed: tabs.js paint)
      });
      // opening, the page reaches back to where its left edge was meanwhile (app.css --pull), or its words were cut off at the new one
      const pull = Math.max(0, to - edge);
      reach(pull);
      if (sheet) { // (a sheet's own edge goes along with the sidebar's)
        const r = getComputedStyle(col).borderTopLeftRadius, shape = (x) => `inset(0px 0px 0px ${x}px round ${r})`;
        // (outlineOffset, with no outline to draw: moved by the page, not the graphics side alone, or presses would miss it: dom.js grow)
        anims.push(col.animate([{ clipPath: shape(Math.max(0, edge - to)), outlineOffset: '0px' }, { clipPath: shape(pull), outlineOffset: '.01px' }], { ...t, fill: 'forwards' }));
      }
      const last = anims.at(-1);
      if (!last) reach(0); // (pressed twice before it had moved: nothing to wait for)
      last?.finished.then(() => { reach(0); if (sheet) last.cancel(); }, () => {}); // (taken over by another press: that one says)
      clearTimeout(this.slideT);
      this.slideT = setTimeout(() => root.classList.remove('sliding'), t.duration + 40);
      this.slideAnims = anims;
    };
  }

  // ----- search and the command list: one box (search.js) -----
  openSearch() { this.sbox.open('search'); }
  openCommands() { this.sbox.open('commands'); }
  closeSearch() { this.sbox.close(); }

  // ----- chrome -----
  buildChrome() {
    // On Windows the app draws its own title bar (see below); null in a browser and on phones
    const win = isApp && !isAndroid ? window.__TAURI__?.window?.getCurrentWindow?.() : null;
    const side = $('#side');
    side.innerHTML = `
      <div class="brand">${ICON.brand}<button class="icon-btn hide-side" data-a="side" aria-label="Hide the sidebar" title="Hide the sidebar (t l)">${ICON.side}</button></div>
      <button class="searchbtn" data-a="search">${ICON.search.replace('<svg', '<svg width="16" height="16"')}<span>Search</span><kbd>Ctrl K</kbd></button>
      <a class="update" id="update" hidden href="#/settings/about"><i class="spark-mark" aria-hidden="true"></i>A newer version is ready: update</a>
      <nav class="nav">
        <a href="#/journals" data-view="journals">${ICON.journals}Journals</a>
        <a href="#/pages" data-view="pages">${ICON.pages}All pages</a>
        <a href="#/todos" data-view="todos">${ICON.todos}To-dos</a>
        <a href="#/tags" data-view="tags">${ICON.tags}Tags</a>
        <a href="#/props" data-view="props">${ICON.props}Properties</a>
      </nav>
      <div id="favs"></div>
      <div class="side-sec" data-sec="recent"><button type="button" class="side-h side-fold" aria-expanded="true">Recent</button><div class="side-list" id="recent"></div></div>
      <div class="side-art" aria-hidden="true"></div>
      <div class="side-foot">
        <nav class="nav">
          <button type="button" class="nav-btn cmd-btn" data-a="commands" aria-haspopup="dialog">${ICON.cmd}Commands</button>
          <button type="button" class="nav-btn" data-a="looks" aria-haspopup="dialog" title="Change the look">${ICON.palette}Look<span class="look-cur"></span></button>
          <a href="#/settings" data-view="settings">${ICON.settings}Settings</a>
        </nav>
      </div>`;
    side.addEventListener('click', (e) => {
      const fold = e.target.closest('.side-h.side-fold');
      if (fold) { // Favourites / Recent open and close; remembered
        const sec = fold.closest('.side-sec').dataset.sec;
        const shut = store.get('sideShut', {});
        shut[sec] = !shut[sec];
        store.set('sideShut', shut);
        // (he asked, Nov 27: every toggle smooth; the list slides shut or open instead of vanishing at once)
        const secEl = fold.closest('.side-sec'), list = $('.side-list', secEl);
        fold.setAttribute('aria-expanded', String(!shut[sec])); // (the arrow turns at once, along with the slide)
        const a = slide(list, !!shut[sec], (sh) => { secEl.classList.toggle('folded', sh); if (!sh) this.fitRecent(); });
        if (a) a.finished.then(() => this.fitRecent(), () => {}); // (once it has stopped: what fits in Recent now)
        else this.fitRecent();
        return;
      }
      // Settings while already in Settings: stay on its tab (no extra step for Back)
      if (e.target.closest('a[href="#/settings"]') && location.hash.startsWith('#/settings')) { e.preventDefault(); document.body.classList.remove('drawer'); return; }
      if (e.target.closest('[data-a="search"]')) this.openSearch();
      if (e.target.closest('[data-a="commands"]')) this.openCommands();
      if (e.target.closest('[data-a="side"]')) this.toggleSidebar(true);
      const lk = e.target.closest('[data-a="looks"]');
      if (lk) this.openLooks(lk);
      const a = e.target.closest('#recent a, #favs a');
      if (a) { e.preventDefault(); this.go('page', a.dataset.page); }
    });
    this.showSkin(shownLook());
    // Match system: follow the system turning dark or light while the app is open
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (lookState().mode === 'system') this.showSkin(shownLook()); });
    this.sideExtras(side);
    this.textSize(this.textSize());
    this.applyTextStyle();
    // Recent shows only what fits: check again whenever its space changes (window size, the sidebar
    // shown again, Favourites folded, the update notice appearing…). Build 44: the section is as tall
    // as the pages it shows (the look's drawing has the room under it, app.css .side-art), so the
    // sidebar, Favourites and the foot are watched too: more room must bring hidden pages back.
    // (fitRecent ends with the section the size it had when nothing else changed, so it settles.)
    const fit = new ResizeObserver(() => this.fitRecent());
    for (const el of [side, $('.side-sec[data-sec="recent"]', side), $('#favs', side), $('.side-foot', side)]) fit.observe(el);
    // Small buttons (the bars, fold headings, a page's star and menu) don't keep the keyboard focus
    // after a click, like a window's own buttons, so Space or Enter afterwards scroll instead of
    // pressing them again; Tab still reaches them. (The message's button, e.g. Undo, neither: the note
    // being typed in stays open, the keyboard up.)
    document.addEventListener('mousedown', (e) => { if (/** @type {HTMLElement} */ (e.target).closest?.(QUIET_BUTTONS)) e.preventDefault(); });
    // (a to-do ticked, wherever it is: a look's soft ring, dom.js ring; before the note is drawn again)
    document.addEventListener('click', (e) => { const b = /** @type {HTMLInputElement} */ (e.target); if (b.matches?.('input.todo') && b.checked) { const r = b.getBoundingClientRect(); ring(r.x + r.width / 2, r.y + r.height / 2); } }, true);
    // The window got narrow or wide (e.g. snapped to half the screen): a different part of the
    // screen scrolls now (see app.css). Keep what was at the top of the notes there, and let the
    // journals watch the right part for loading older days.
    let noteT = 0;
    let homeF = 0;
    const onScroll = () => {
      clearTimeout(noteT); noteT = setTimeout(() => this.noteTop(), 150);
      // reads first, then writes: Home and the "+" only read where the page is, so they go before the
      // pinned parents change the page; the other way round each frame laid out a long page twice
      // (Build 39: 19 → ~60 frames a second scrolling a 3,000-note page on a phone)
      if (!homeF) homeF = requestAnimationFrame(() => { homeF = 0; this.updateHome(); this.fabScroll(); this.barScroll(); });
      this.pinSoon();
    };
    window.addEventListener('resize', () => this.pinSoon());
    for (const el of this.tabs.els) el.addEventListener('scroll', onScroll, { passive: true }); // (both sides)
    window.addEventListener('scroll', onScroll, { passive: true });
    matchMedia('(max-width: 860px)').addEventListener('change', () => { this.restoreTop(); this.tabs.panes.forEach((p) => p.watch?.()); });

    // back and forward at the top (laptop; on phones the top bar stays as it is)
    // On Windows the app draws its own title bar: these strips can be dragged to move the
    // window (double-click: maximise), with minimise / maximise / close at the right
    const winctl = win ? `<div class="winctl"><button data-w="min" aria-label="Minimise" title="Minimise">${ICON.winMin}</button><button data-w="max" aria-label="Maximise" title="Maximise">${ICON.winMax}</button><button data-w="close" class="close" aria-label="Close" title="Close">${ICON.winClose}</button></div>` : '';
    const winAction = (w) => ({ min: () => win.minimize(), max: () => win.toggleMaximize(), close: () => win.close() })[w]?.();
    const hb = $('#histbar');
    // Home (today in the Journals list) left of back and forward, in the laptop strip and the phone bar;
    // the tabs of each side follow (tabs.js), then its "+". Two halves: with two sides each one's Home,
    // arrows and tabs sit above it and act on it (app.css "tabs" block). The strip runs across the
    // whole window, above the sidebar too, and starts with the logo, the sidebar's button and Search
    // (.hb-app): nothing in it moves when the sidebar opens or closes (like Logseq's top bar)
    const home = `<button data-a="home" aria-label="Today in Journals" title="Today in Journals (g j)">${ICON.home}</button>`;
    const strip = (p) => `<div class="tabs" data-p="${p}" role="tablist" aria-label="Open pages${p ? ' on the right' : ''}" hidden></div>`
      + `<button type="button" class="tab-new" data-p="${p}" aria-label="New tab${p ? ' on the right' : ''}" title="New tab (Ctrl+T)" hidden>${ICON.plus}</button>`;
    const appBtns = `<span class="hb-app"><button data-a="side" aria-controls="side" aria-label="Sidebar" title="Hide the sidebar (t l)">${ICON.side}</button>`
      + `<span class="hb-dv" aria-hidden="true"></span><button data-a="search" aria-label="Search" title="Search (Ctrl+K)">${ICON.search}</button></span>`;
    hb.innerHTML = `<div class="hb-h">${appBtns}<span class="hb-nav" data-p="0">${sideNav(0)}</span>${strip(0)}</div>`
      + `<div class="hb-h"><span class="hb-nav" data-p="1"></span>${strip(1)}<div class="drag"></div>`
      // a newer build: a button at the strip's right end, beside the window's own (Build 40, he asked: easier to spot and click)
      + `<button type="button" class="hb-update" data-a="update" aria-haspopup="menu" hidden><i class="spark-mark" aria-hidden="true"></i>Update ready</button>${winctl}</div>`;
    this.toggleSidebar(store.get('sideHidden', false));
    this.peekSidebar(hb);
    hb.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.w) { winAction(b.dataset.w); return; }
      if (b.dataset.a === 'side') { this.toggleSidebar(); return; }
      if (b.dataset.a === 'update') { this.updateMenu(b); return; }
      if (b.dataset.a === 'search' && b.closest('.hb-app')) { this.openSearch(); return; }
      const nav = b.closest('.hb-nav');
      if (!nav) return; // (the tabs and "+": tabs.js)
      this.tabs.activate(+nav.dataset.p); // a side's buttons act on that side (also from the keyboard)
      if (b.dataset.a === 'home') this.go('journals');
      else if (b.dataset.a === 'date') this.goToDate(b);
      else if (b.dataset.h === 'back') this.back();
      else if (b.dataset.h === 'forward') this.forward();
    };
    this.tabs.bind();
    this.updateHistBar();
    if (win) {
      // the maximise button turns into "restore" while the window is maximised
      const syncMax = async () => {
        const m = await win.isMaximized().catch(() => false);
        (/** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('[data-w="max"]'))).forEach((b) => {
          b.innerHTML = m ? ICON.winRestore : ICON.winMax;
          b.title = m ? 'Restore' : 'Maximise';
          b.setAttribute('aria-label', b.title);
        });
      };
      win.onResized(syncMax);
      syncMax();
    }

    const top = $('#topbar');
    // Build 39 (he picked it, Nov 9): menu, Back, Forward (each only when there's somewhere to go, its place
    // kept), the page's name (once its big title is out of sight), then one place beside Search that is the
    // calendar on today's journal and Home anywhere else (barScroll, updateHome)
    top.innerHTML = `<button data-a="menu" aria-label="Menu" aria-controls="side" aria-expanded="false">${ICON.menu}</button>
      <button data-h="back" aria-label="Back (hold: where you've been)" title="Back">${ICON.back}</button><button data-h="forward" aria-label="Forward (hold: the pages ahead)" title="Forward">${ICON.forward}</button>
      <span class="t"></span><button data-a="date" aria-label="Go to date" title="Go to date">${ICON.date}</button>${home}<button data-a="search" aria-label="Search">${ICON.search}</button>${winctl}`;
    // Tauri moves the window when one of these is pressed directly (not a button inside it).
    // Only on Windows: on a phone the press would ask for something phones can't do.
    // (#topbar is the strip a narrow window shows instead of #histbar.)
    if (win) for (const el of [$('.brand', side), hb, ...hb.querySelectorAll('.hb-h, .hb-app, .tabs'), $('.drag', hb), top, $('.t', top)]) el.setAttribute('data-tauri-drag-region', '');
    top.classList.toggle('has-winctl', !!win); // a very narrow window drops a few buttons (app.css)
    top.onclick = (e) => {
      const wb = e.target.closest('[data-w]');
      if (wb) { winAction(wb.dataset.w); return; }
      const hb = e.target.closest('[data-h]');
      if (hb) { if (hb.held) { hb.held = false; return; } if (!hb.disabled) hb.dataset.h === 'back' ? this.back() : this.forward(); return; }
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'menu') document.body.classList.toggle('drawer');
      if (a === 'search') this.openSearch();
      if (a === 'home') this.go('journals');
      if (a === 'date') this.goToDate(e.target.closest('button'));
    };
    // press and hold Back or Forward (or right-click it): the pages that way, as a browser lists them
    let holdT = 0, holdAt = null;
    top.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-h]');
      if (!b || b.disabled || e.button > 0) return;
      holdAt = [e.clientX, e.clientY];
      clearTimeout(holdT);
      holdT = setTimeout(() => { b.held = true; navigator.vibrate?.(10); this.historyMenu(b); }, 450);
    });
    const unhold = () => { clearTimeout(holdT); holdAt = null; };
    top.addEventListener('pointerup', unhold);
    top.addEventListener('pointercancel', unhold);
    top.addEventListener('pointermove', (e) => { if (holdAt && Math.hypot(e.clientX - holdAt[0], e.clientY - holdAt[1]) > 10) unhold(); });
    top.addEventListener('contextmenu', (e) => {
      const b = e.target.closest('[data-h]');
      if (!b) return;
      e.preventDefault();
      unhold();
      if (!b.disabled && !b.held) this.historyMenu(b);
    });
    top.addEventListener('transitionend', (e) => { if (e.propertyName === 'transform') this.pinSoon(); }); // (the pinned parents follow the bar up or down)
    // the bar out of sight while reading: a touch at the very top of the screen brings it back
    document.addEventListener('touchstart', (e) => {
      if (top.classList.contains('away') && e.touches[0]?.clientY < 28) { top.classList.remove('away'); this.barUp = 0; }
    }, { passive: true });
    document.addEventListener('click', (e) => {
      if (document.body.classList.contains('drawer') && !/** @type {HTMLElement} */ (e.target).closest('#side, #topbar, .pop, .modal-back')) document.body.classList.remove('drawer');
    });
    // the menu button says whether the menu (drawer) is open, whatever opened or closed it
    const menuBtn = $('[data-a="menu"]', top);
    new MutationObserver(() => {
      const open = document.body.classList.contains('drawer');
      menuBtn.setAttribute('aria-expanded', String(open));
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    // phones: a swipe in from the left edge opens the menu, a swipe to the left closes it
    // (Android's Back gesture keeps the very edge; notes swipe in and out further in, editor.js)
    // Dec 21 (he asked for movement with "an organic natural feel", like the Claude app on the iPad): the
    // menu follows the finger after a 10px first move instead of waiting for 50px and then sliding by itself.
    // When the finger lets go it settles open or shut with a spring that starts at the finger's speed
    // (dom.js springTo), so a quick flick opens or closes it from a short swipe (where the throw would
    // carry it decides), and a finger can catch it again mid-way. Apple, WWDC18 "Designing Fluid
    // Interfaces": one-to-one tracking, about 10px before a swipe counts, momentum, catchable mid-way;
    // the Appllama app-design skill: "if a finger was involved, it's a spring". While the finger has it,
    // drawAt puts it there and body.drawer-drag dims the page by --drawer-p (app.css). Reduced motion: as
    // before, it opens or shuts at once after a 50px swipe.
    let sw = null, settle = null, settleOpen = false;
    const body = document.body, menuSide = $('#side');
    const sideW = () => menuSide.offsetWidth || 280;
    const sheet = new DrawerSheet(menuSide, top); // (a glass look: the menu and the bar are one drop, liquid.js)
    const drawAt = (x, v = 0) => { // x: how far left of open it is (0 open, -(width + 48) shut, shadow included)
      const w = sideW(); // (measured before anything is drawn: after, the browser would lay the page out twice a frame)
      if (liquidOn()) sheet.draw(x, v);
      menuSide.style.transform = `translateX(${liquidOn() && x > 0 ? x * 0.35 : x}px)`; // (set as such, not through a custom property: that restyled all that's in the menu at each finger move)
      body.style.setProperty('--drawer-p', String(Math.max(0, Math.min(1, 1 + x / w))));
    };
    const letGo = () => { if (!body.classList.contains('drawer')) sheet.remove(); body.classList.remove('drawer-drag'); menuSide.style.transform = ''; body.style.removeProperty('--drawer-p'); };
    document.addEventListener('touchstart', (e) => {
      if (sw?.on) return; // (a second finger while one drags the menu: the first keeps it, and lifting either settles it)
      const t = e.touches[0];
      const open = body.classList.contains('drawer');
      sw = e.touches.length === 1 && matchMedia('(max-width: 860px)').matches && (open || t.clientX < EDGE || settle) ? { x: t.clientX, y: t.clientY, open, on: false, from: open ? 0 : -(sideW() + 20), cur: 0, pts: [] } : null; // (shut: from just out of sight, its shadow too)
      if (sw) for (const k of ['touchend', 'touchcancel']) e.target.addEventListener(k, drawerEnd, { once: true, passive: true }); // (its list may be redrawn under the finger: then only what was touched hears the finger lift)
      if (sw && settle && !/** @type {HTMLElement} */ (e.target).closest?.('#side')) sw = null; // (settling: only a finger on the menu itself catches it, not the menu button)
      if (sw && settle) { // (still settling: the finger catches it where it is)
        sw.from = sw.cur = Math.min(0, settle.x);
        sw.on = true;
        settle.stop();
        settle = null;
      }
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      this.touchedAt = Date.now(); // (the page scrolled by a finger: the "+" may step aside, fabScroll)
      if (!sw) return;
      const t = e.touches[0];
      const dx = t.clientX - sw.x, dy = Math.abs(t.clientY - sw.y);
      if (!sw.on) {
        if (dy > 30 && dy > Math.abs(dx)) { sw = null; return; }
        if (document.querySelector('.drag-on, .blk.lifted') || body.classList.contains('fav-dragging')) { sw = null; return; } // (a note or a favourite being dragged: that, not the menu)
        if (!motionOn()) { // (reduced motion: at once, as before)
          if (Math.abs(dx) < 50 || Math.abs(dx) < dy * 1.5) return;
          if (!sw.open && dx > 0) body.classList.add('drawer');
          if (sw.open && dx < 0) body.classList.remove('drawer');
          sw = null;
          return;
        }
        if (Math.abs(dx) < 10 || Math.abs(dx) < dy * 1.5 || (!sw.open && dx < 0)) return;
        sw.on = true;
        sw.x = t.clientX; // (it moves from here on, so it doesn't jump by the 10px)
        sw.t0 = e.timeStamp;
        // (where it is drawn now: still sliding after the menu button or Back, the finger takes it from there)
        const m = getComputedStyle(menuSide).transform;
        if (m && m !== 'none') sw.from = Math.min(0, Math.max(-(sideW() + 20), new DOMMatrixReadOnly(m).m41));
        sw.from0 = sw.from;
        body.classList.add('drawer-drag');
      }
      let x = sw.from + (t.clientX - sw.x);
      if (x > 0) x *= 0.25; // (past fully open: it gives a little, then holds)
      x = Math.max(-(sideW() + 48), x);
      sw.cur = x;
      drawAt(x);
      sw.pts.push([e.timeStamp, t.clientX]);
      while (sw.pts.length > 2 && e.timeStamp - sw.pts[0][0] > 100) sw.pts.shift(); // (the last tenth of a second)
    }, { passive: true });
    const drawerEnd = (e) => {
      const g = sw;
      sw = null;
      if (!g?.on) return;
      const p = g.pts, a = p[0], b = p.at(-1);
      const v = a && b && b[0] > a[0] && e.timeStamp - b[0] < 120 ? (b[1] - a[1]) / ((b[0] - a[0]) / 1000) : 0; // (px per second)
      // a flick goes the way it was thrown, and so does a quick swipe of 50px or more (as before Dec 21);
      // otherwise where the throw would carry it: open past half way
      const went = g.cur - (g.from0 ?? g.from), quick = e.timeStamp - (g.t0 ?? 0) < 350 && Math.abs(went) >= 50;
      const open = v > 200 ? true : v < -200 ? false : quick ? went > 0 : g.cur + v * 0.2 > -sideW() / 2;
      settleOpen = open;
      body.classList.toggle('drawer', open); // (open or shut from now on: the button, Back, Escape all know)
      const most = Math.max(0, g.cur); // (never further out than it is: a fast flick's spring could carry it a little past open)
      settleTo(open, g.cur, v, most);
    };
    const settleTo = (open, x0, v, most) => {
      const soft = open && liquidOn();
      const done = () => { settle = null; letGo(); };
      settle = springTo(x0, open ? 0 : -(sideW() + 48), v, (x, v2) => {
        drawAt(soft ? x : Math.min(most, x), v2);
        if (!open && settle && liquidOn() && whole() && x < -sideW() - 8) { settle.stop(); done(); } // (out of sight: it went on for a quarter of a second, and what it leaves was put in order when all else lay still)
      }, done, soft ? SOFT : undefined);
    };
    document.addEventListener('touchend', drawerEnd, { passive: true });
    document.addEventListener('touchcancel', drawerEnd, { passive: true });
    // opened or shut some other way while it settles (the menu button, Back, Escape, a link): the spring
    // stops and the stylesheet's slide takes it from where it is to where it now belongs
    new MutationObserver(() => {
      const open = body.classList.contains('drawer');
      if (liquidOn() && matchMedia('(max-width: 860px)').matches ? !sw?.on && open !== (settle ? settleOpen : !!sheet.sheet) : false) { // (a glass look: the same spring whatever opened it)
        const x = settle?.x ?? (open ? -sideW() - 8 : 0), v = settle?.v ?? 0;
        settle?.stop();
        settleOpen = open;
        body.classList.add('drawer-drag');
        drawAt(x, v);
        settleTo(open, x, v, 0);
        return;
      }
      if (!open && sheet.sheet && !settle && !sw?.on) sheet.remove(); // (another look, or a wide window, since it opened)
      if (!settle || open === settleOpen) return;
      settle.stop();
      settle = null;
      letGo();
    }).observe(body, { attributes: true, attributeFilter: ['class'] });

    // another size of window or another look while the menu is open: its shape follows
    const refit = () => {
      if (sw?.on) return;
      if (!liquidOn() || !matchMedia('(max-width: 860px)').matches) { if (sheet.sheet) { settle?.stop(); settle = null; letGo(); sheet.remove(); } return; }
      if (!settle && body.classList.contains('drawer')) sheet.draw(0);
    };
    addEventListener('resize', refit);
    new MutationObserver(refit).observe(document.documentElement, { attributes: true, attributeFilter: ['data-skin', 'data-clear'] });

    // phone editing toolbar: scrolls sideways, except "close keyboard", which stays at the end
    const tb = $('#toolbar');
    // his order (Oct 30): Undo and Redo first, the writing buttons, then moving the note, "/" last
    const tools = [['undo', 'Undo'], ['redo', 'Redo'], ['newline', 'New line in this block'],
      ['link', 'Link'], ['tag', 'Tag'], ['check', 'To-do'], ['date', 'Date: a link to a day, or scheduled / deadline'], ['polish', 'Polish note (AI)'], ['bold', 'Bold'], ['italic', 'Italics'], ['mark', 'Highlight'], ['heading', 'Heading'],
      ['image', 'Add image'], ['more', 'Note menu: colour, heading, cut, copy…'], ['outdent', 'Outdent'], ['indent', 'Indent'], ['up', 'Move up'], ['down', 'Move down'], ['slash', 'Commands (/)']];
    const POPS = { more: 'menu', date: 'menu', slash: 'listbox' }; // (what each opens, for screen readers)
    /** One button of the toolbar.
     *  @param {string[]} tool  its [key, label]
     *  @param {string} [cls]  an extra CSS class */
    const tbBtn = ([k, label], cls = '') => `<button data-t="${k}"${cls ? ` class="${cls}"` : ''}${POPS[k] ? ` aria-haspopup="${POPS[k]}"${k === 'slash' ? '' : ' aria-expanded="false"'}` : ''} aria-label="${label}" title="${label}">${ICON[k]}</button>`;
    tb.innerHTML = `<div class="tb-scroll">${tools.map((t) => tbBtn(t)).join('')}</div>${tbBtn(['done', 'Close keyboard'], 'tb-pin')}`;
    // Build 44 (he said go: the last tool before "close keyboard" showed cut in half, which looked
    // like a mistake): a whole number of tools fit. Each is as wide as the row divided by how many
    // 36px ones fit in it (--tb-w); scrolled, the row stops on whole tools (CSS scroll snap); and an
    // edge where more are hidden fades softly (.more-l / .more-r), which says "there is more".
    const row = tb.firstChild;
    const edges = () => {
      row.classList.toggle('more-l', row.scrollLeft > 2);
      row.classList.toggle('more-r', row.scrollLeft + row.clientWidth < row.scrollWidth - 2);
    };
    this.fitTools = () => {
      const w = row.clientWidth;
      if (!w) return; // (hidden)
      row.style.setProperty('--tb-w', `${w / Math.max(1, Math.floor(w / 36))}px`);
      edges();
    };
    new ResizeObserver(() => this.fitTools()).observe(row);
    row.addEventListener('scroll', edges, { passive: true });
    // A button acts when it's tapped (the finger lifted where it went down), not as soon as a finger
    // lands on it: a sideways swipe that starts on a button scrolls the toolbar and presses nothing
    // (moving more than 10px, or the browser taking the touch over for scrolling, cancels it).
    let press = null;
    // Pressed again while what it opened is showing (the note menu, the date menu, the "/" list), a
    // button closes it and does nothing else (Build 39, he asked). Seen before the pop-up's own
    // "press outside" listener closes it: this one is on window, in the capture phase, so it runs first.
    const OPENS = { more: '.note-menu', date: '.pop.tb-menu', polish: '.pop.tb-menu', slash: '#ac:not([hidden])' };
    let shut = null;
    addEventListener('pointerdown', (e) => {
      const b = /** @type {HTMLElement} */ (/** @type {Element} */ (e.target).closest?.('#toolbar button'));
      shut = b && OPENS[b.dataset.t] && document.querySelector(OPENS[b.dataset.t]) ? b : null;
    }, true);
    tb.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      e.preventDefault(); // keep the keyboard open (the button never takes the focus)
      press = { b, id: e.pointerId, x: e.clientX, y: e.clientY, shut: shut === b };
    });
    tb.addEventListener('pointermove', (e) => {
      if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) press = null;
    });
    tb.addEventListener('pointercancel', () => { press = null; });
    tb.addEventListener('pointerup', (e) => {
      const p = press;
      press = null;
      if (!p || e.pointerId !== p.id || e.target.closest('button') !== p.b) return;
      const b = p.b;
      if (p.shut) { // it closed what it had opened: the "/" list goes with the "/" it typed, if nothing came after
        if (b.dataset.t === 'slash') this.active?.closeCommands?.(); // (the menus closed on the press itself)
        return;
      }
      // a page's properties box: only the buttons that type something there
      if (this.textTa?.isConnected && document.activeElement === this.textTa) { this.textTool(this.textTa, b.dataset.t); return; }
      const o = this.active;
      if (!o) return;
      const i = o.cur ?? (o.sel ? o.selRange()[0] : null);
      if (i === null) return;
      const heading = () => { const m = o.textOf(i).match(/^(?:[A-Z-]+ )?(#{1,6}) /); o.setHeading(m ? (m[1].length >= 3 ? 0 : m[1].length + 1) : 1); };
      ({
        outdent: () => o.outdent(i), indent: () => o.indent(i), up: () => o.move(i, -1), down: () => o.move(i, 1),
        newline: () => o.insertAtCaret('\n'), tag: () => o.insertAtCaret('#'),
        // with words selected, the link button makes them a page link
        link: () => (o.ta && o.ta.selectionStart !== o.ta.selectionEnd ? o.wrap('[[', ']]') : o.insertAtCaret('[[]]', 2)),
        check: () => (o.sel ? o.cycleTodoSel() : o.cycleTodo()), date: () => o.dateMenu(b),
        polish: () => import('./polish.js').then((m) => m.aiMenu(o, i, b, true)), // (the optional AI, ui/polish.js: shown only once an AI is set up; a menu first, Build 54)
        slash: () => o.openCommands(), // (while typing; not for selected notes)
        bold: () => o.wrap('**', '**'), italic: () => o.wrap('*', '*'), mark: () => o.wrap('^^', '^^'), heading,
        image: () => o.pickFile(true), undo: () => this.undo(o), redo: () => this.redo(o),
        more: () => { // (by the button; the editing box keeps the keyboard)
          o.openMenu(o.cur ?? o.sel.b, { kb: true, touch: true, at: b.getBoundingClientRect() });
          // it says it's open while the note menu shows (Build 39; the date menu's menu() does it itself)
          if (!document.querySelector('.note-menu')) return;
          b.setAttribute('aria-expanded', 'true');
          const watch = new MutationObserver(() => { if (!document.querySelector('.note-menu')) { b.setAttribute('aria-expanded', 'false'); watch.disconnect(); } });
          watch.observe(document.body, { childList: true });
        },
        done: () => { o.stopEdit(); o.clearSel(); /** @type {HTMLElement} */ (document.activeElement)?.blur(); this.updateToolbar(); },
      })[b.dataset.t]?.();
      // the toolbar went away (Close keyboard): the click that comes with this tap mustn't land on
      // what's under the finger now (the "+", a note)
      if (tb.hidden) {
        const eat = (c) => { c.preventDefault(); c.stopPropagation(); };
        document.addEventListener('click', eat, { capture: true, once: true });
        setTimeout(() => document.removeEventListener('click', eat, true), 500);
      }
    });

    // phones: a round "+" at the bottom adds a note at the end of the page shown (on the Journals list,
    // today's) and opens the keyboard; hidden while typing (the toolbar is there) and where there are
    // no notes (here())
    const add = h('button');
    add.id = 'addnote';
    add.type = 'button';
    add.hidden = true;
    add.setAttribute('aria-label', 'Add a note');
    add.title = 'Add a note';
    add.innerHTML = ICON.addNote;
    add.onclick = () => this.addNote();
    if (isAndroid) add.classList.add('android'); // (shown on any Android, app.css)
    tb.after(add);

    document.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('hashchange', () => this.route(false));
    // the browser stepping between two steps with the same address (e.g. left by a page that
    // couldn't be left) fires no hashchange: the active tab follows here (others: hashchange)
    window.addEventListener('popstate', () => { if (this.tabs.ready && location.hash === placeOf(this.tabs.tab())) this.route(false); });
    // laptop mouse back/forward buttons
    window.addEventListener('mouseup', (e) => {
      if (e.button === 3) { e.preventDefault(); this.back(); }
      if (e.button === 4) { e.preventDefault(); this.forward(); }
    });

    // Pick up edits from Drive sync / Claude / other devices: the app is told about file
    // changes; coming back to it re-checks too, in case a notice was missed.
    // (not when "all files access" was just turned on: then the folder is opened again anyway, see start)
    // One check for a burst of notices (review claim L6, Nov 22): coming back to the app fires both
    // "visible" and "focus", and each of the app's own saves wakes the folder watcher too. Nothing is
    // dropped, only put together: a change made elsewhere is still looked at, at most a few seconds late.
    // own: a notice from the folder watcher (each of the app's own saves causes one)
    const refresh = (own = false) => {
      if (this.noAccess && window.LeanAndroid?.hasAllFilesAccess?.()) return; // the folder is opened again anyway
      const now = Date.now(); // the time now, in milliseconds
      this.refreshFirst ??= now; // when the first notice of this burst came
      clearTimeout(this.refreshT); // a check already waiting is replaced by this one
      // the watcher, just after a save of its own: wait until saving pauses (that notice is the app's
      // own file); otherwise (coming back to the app) a moment, so its two notices make one check
      const pause = own && now - (this.savedAt || 0) < 1500 ? 1500 : 200;
      // never more than 5 s after the first notice, even while saves keep coming (the wait is cut short
      // to that; before Nov 23 it was only checked when the next notice came, up to 1.5 s later)
      const wait = Math.max(0, Math.min(pause, 5000 - (now - this.refreshFirst)));
      // the check itself (the burst ends); once the changed files are read, the Journals list moves on
      // to today if the date changed meanwhile (one after the other: both may draw the same notes)
      const go = () => { this.refreshFirst = null; this.rescan().then(() => this.newDay()).catch(() => {}); this.loadOwnLooks(); };
      if (wait === 0) go(); else this.refreshT = setTimeout(go, wait); // now, or after the wait
    };
    listen('lean-files', () => refresh(true));
    // a page or note link clicked in another program while the app is open (links.rs)
    listen('lean-link', (e) => this.openLink(e.payload));
    // Put away (Android may then close the app without a word), reloaded or closed: save what can be
    // saved; a page waiting for his choice on the clash screen, or whose last save failed, is saved
    // nowhere, so it gets a copy in .thinky/bak if he typed more since the last one (editor.js
    // backupPending; asked before the save starts, while it still knows the last save failed)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') { this.markKept([]); refresh(); return; }
      this.markKept(this.waiting());
      // (the save made now may be the one that clashes or fails: looked at again once it and its copy are done)
      const done = this.outlines.map(async (o) => { const p = o.backupPending(true); await o.flush(); await p; await o.backupPending(true); });
      Promise.all(done).then(() => { if (document.visibilityState !== 'visible') this.markKept(this.waiting()); });
      this.tabs.save(true);
      if (this.vaultOpen) call('persist').catch(() => {});
    });
    window.addEventListener('focus', () => refresh());
    // without file notifications (the dev server), fall back to a slow check
    if (!isApp) setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 30000);
    // a window left open and in front overnight gets no "came back" notice: once a minute the Journals
    // list is checked for a new day (only a date comparison, unless the date really changed)
    setInterval(() => { if (document.visibilityState === 'visible') this.newDay().catch(() => {}); }, 60000);
    window.addEventListener('beforeunload', () => { this.markKept(this.waiting()); this.outlines.forEach((o) => { o.backupPending(true); o.flush(); }); this.opening.forEach((w) => w.keep(true)); this.tabs.save(true); });
    // finish saving before the window closes (and remember how far down each tab was)
    listen('lean-close', async () => {
      this.tabs.save(true);
      if (!(await this.saveAll())) await this.keepUnsaved();
      this.markKept(this.outlines.filter((o) => !o.readonly && (o.conflict || o.dirty || o.saving)));
      call('quit').catch(() => {});
    });
  }

  /** Save every open page now (closing the app, installing an update). True when all is saved;
   *  false if something isn't: a clash waiting for him, a save that failed or took over `ms` in all.
   *  A note still opening (editAfterSave: the other side is saved first) opens first and takes what
   *  was typed meanwhile, so that is saved too; if it can't in time (the last quarter of `ms`, at
   *  least 1 s, is kept for saving), that typing goes to .thinky/bak instead. */
  async saveAll(ms = 3500) {
    let done = false, kept = [];
    try {
      const end = Date.now() + ms;
      const timeUp = (v, at = end) => new Promise((r) => setTimeout(() => r(v), Math.max(0, at - Date.now())));
      if (this.opening.size) await Promise.race([Promise.all([...this.opening].map((w) => w.done)), timeUp(null, end - Math.max(1000, ms / 4))]);
      kept = [...this.opening]; // (still waiting)
      // (a page waiting for his choice on the clash screen is saved nowhere: it gets its copy in
      // .thinky/bak first, editor.js backupPending)
      const all = Promise.all([...kept.map((w) => w.keep()), ...this.outlines.map(async (o) => { o.stopEdit(); await o.flush(); await o.backupPending(); })]).then(() => true);
      done = await Promise.race([all, timeUp(false)]);
    } catch { /* not saved */ }
    return done && !kept.length && !this.outlines.some((o) => !o.readonly && (o.dirty || o.conflict));
  }

  /** Closing while something couldn't be saved (saveAll said no): every page with typing not on
   *  disk gets a copy in .thinky/bak before the app quits (at most 1 s: the window closes by itself
   *  5 s after it was asked to, src-tauri lib.rs). A clash waiting for him has its copy already. */
  async keepUnsaved(ms = 1000) {
    const left = this.outlines.filter((o) => !o.readonly && !o.conflict && (o.dirty || o.saving));
    if (!left.length) return;
    call('log', { msg: `closing with unsaved typing on: ${left.map((o) => o.name).join(', ')}` }).catch(() => {});
    const copies = Promise.all(left.map((o) => o.backupMine().catch((e) => call('log', { msg: `backup on close (“${o.name}”): ${e}` }).catch(() => {}))));
    await Promise.race([copies, new Promise((r) => setTimeout(r, ms))]);
  }

  onKey(e) {
    const t = e.target;
    const typing = t.closest?.('input, textarea, select, [contenteditable]');
    if (!$('#search').hidden) { if (e.key === 'Escape') this.closeSearch(); return; }
    // the phone's menu (drawer) closes on Esc too, as on Back (Build 39; a tablet's keyboard)
    if (e.key === 'Escape' && document.body.classList.contains('drawer') && !typing) { e.preventDefault(); document.body.classList.remove('drawer'); return; }
    if (document.querySelector('.modal-back, .pop.datepick, .pop.menu')) return;
    const act = (name) => (this.keyMap[name] || []).some((k) => !k.includes(' ') && same(parseChord(k), evChord(e)));
    if (act('command-palette/toggle')) { e.preventDefault(); this.openCommands(); return; }
    if (act('go/search')) { e.preventDefault(); this.openSearch(); return; }
    // (not when the note being edited already used the key, e.g. :editor/highlight set to ctrl+h)
    if ((act('go/search-in-page') || act('go/replace-in-page')) && this.pane.outlines.length && !e.defaultPrevented) { e.preventDefault(); this.find.open(act('go/replace-in-page')); return; }
    if (act('ui/refresh')) { e.preventDefault(); this.refreshNow(); return; }
    if (act('go/backward')) { e.preventDefault(); this.back(); return; }
    if (act('go/forward')) { e.preventDefault(); this.forward(); return; }
    for (const a of ['ui/text-bigger', 'ui/text-smaller', 'ui/text-reset']) if (act(a)) { e.preventDefault(); this.runAction(a); return; }
    if (act('ui/toggle-left-sidebar') && (!typing || e.ctrlKey || e.metaKey)) { e.preventDefault(); this.toggleSidebar(); return; }
    if (act('go/journals') && (!typing || e.ctrlKey || e.metaKey)) { e.preventDefault(); this.go('journals'); return; }
    if (typing) return;
    // attachments shown (attach.js): ↑ / ↓ step between them, Esc clears them (not with notes selected)
    if (this.attach?.on && !this.pane.outlines.some((x) => x.sel) && this.attach.key(e)) { e.preventDefault(); return; }
    // blocks selected: arrows, Tab, Delete, copy… act on them
    const o = this.pane.outlines.find((x) => x.sel && this.shows(x)); // (the active side's: keys act there)
    // a button or link that has the keyboard keeps Tab, Enter and Space for itself (moving on,
    // pressing it), rather than indenting or opening the selected notes (review claim R11b, Nov 22)
    const onControl = document.activeElement?.closest?.('button, a[href]') && ['Tab', 'Enter', ' '].includes(e.key);
    if (o && !onControl && o.onSelKey(e)) { e.preventDefault(); return; }
    // Ctrl+A / Ctrl+Shift+A with nothing selected: every note on the page (a Journals day: the last
    // one edited, else the first), as Logseq does
    if (!o && (act('editor/select-parent') || act('editor/select-all-blocks'))) {
      const t = this.mainOutline(); // (never a folded day's: they'd be deleted unseen)
      if (t) { e.preventDefault(); t.selectAll(); return; }
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'y') { // (redo, as while writing)
      const last = this.active || this.pane.outlines[0];
      if (last) { e.preventDefault(); this.redo(last); }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      // right after a replace in find (several pages, maybe): undo it everywhere it changed things
      if (!e.shiftKey && this.find.canUndo) { e.preventDefault(); this.find.undoReplace(); return; }
      const last = this.active || this.pane.outlines[0];
      if (last || (this.filing && !e.shiftKey)) { e.preventDefault(); e.shiftKey ? this.redo(last) : this.undo(last); }
      return;
    }
    // one-press shortcuts with Ctrl or Alt (Ctrl+Alt+T…), with nothing being typed in (Build 48), and
    // F1–F12 ones (Build 49: Settings' Change takes them)
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d{1,2}$/.test(e.key)) {
      const name = RUN_ACTIONS.find((a) => act(a));
      if (name) { e.preventDefault(); this.runAction(name); return; }
    }
    // Page Down, Space, arrows, Home / End (also with Ctrl): scroll the notes
    if (SCROLL_KEYS.has(e.key) && !e.altKey && !e.metaKey && (!e.ctrlKey || e.key === 'Home' || e.key === 'End')) {
      if (!e.defaultPrevented) this.focusForScroll(e);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // two-key sequences like "g j"
    const k = evChord(e);
    const now = Date.now();
    const seq = this.seq && now - this.seq.at < SEQ_MS ? [...this.seq.keys, k] : [k];
    const matches = Object.entries(this.keyMap).filter(([, keys]) => keys.some((s) => {
      const parts = s.split(' ').filter(Boolean).map(parseChord);
      return parts.length > 1 && parts.length >= seq.length && seq.every((c, n) => same(parts[n], c));
    }));
    if (!matches.length) { this.seq = null; return; }
    const done = matches.find(([, keys]) => keys.some((s) => s.split(' ').filter(Boolean).length === seq.length && s.split(' ').filter(Boolean).map(parseChord).every((c, n) => same(c, seq[n]))));
    if (!done) { this.seq = { keys: seq, at: now }; return; }
    this.seq = null;
    e.preventDefault();
    this.runAction(done[0]);
  }

  /** Where the notes start on screen (below the top strip or bar), and how to move them by dy: the
   *  active pane (#main, or #main2 on the right) scrolls in a wide window, the whole page in a narrow one. */
  scroller() {
    const main = this.pane.el;
    if (getComputedStyle(main).overflowY === 'visible') return { top: $('#topbar').getBoundingClientRect().bottom, at: window.scrollY, by: (dy) => window.scrollBy(0, dy) };
    const r = main.getBoundingClientRect();
    const z = (main.offsetWidth ? r.width / main.offsetWidth : 1) || 1; // text size zooms #main; its scrolling counts unzoomed
    return { top: r.top + (/** @type {any} */ (main).letOut || 0), at: main.scrollTop, by: (dy) => { main.scrollTop += dy / z; } };
  }
  /** Remember the block (or day) at the top of the notes, a moment after scrolling stops. */
  noteTop() {
    const p = this.pane;
    const { top } = this.scroller();
    const r = p.el.getBoundingClientRect();
    const el = document.elementFromPoint(r.left + r.width / 2, top + 12)?.closest('.blk, .sheet, .view > *');
    p.anchor = el && p.el.contains(el) ? { el, off: el.getBoundingClientRect().top - top } : null;
  }
  /** After the window switched between wide and narrow: scroll that block back to the top. */
  restoreTop() {
    const a = this.pane?.anchor;
    if (!a?.el.isConnected) return;
    const s = this.scroller();
    s.by(a.el.getBoundingClientRect().top - s.top - a.off);
  }

  /** Page Down, Space, arrows… In a wide window the notes scroll inside the pane, and the browser only
   *  scrolls that by keyboard when it (or something in it) has the focus: give it the focus first.
   *  Pop-ups keep their keys, and Space still presses a focused button. */
  focusForScroll(e) {
    const main = this.pane.el;
    if (getComputedStyle(main).overflowY === 'visible') return; // narrow window: the whole page scrolls
    const a = document.activeElement;
    if (a && a !== document.body && (main.contains(a) || a.closest('.pop, [role="dialog"]') || (e.key === ' ' && a.closest('button')))) return;
    // focusable only for this: if it always were, grabbing its scroll bar would pull the focus out
    // of the block being edited
    main.tabIndex = -1;
    main.addEventListener('blur', () => main.removeAttribute('tabindex'), { once: true });
    main.focus({ preventScroll: true });
  }

  async runAction(name) {
    const here = this.pane.outlines; // the active side's
    const journal = here.length === 1 ? here[0].journal : null;
    const shiftDay = async (n) => {
      const d = journal ? dateOf(journal) : new Date();
      d.setDate(d.getDate() + n);
      this.go('page', await call('journal_name', { date: ymd(d) }));
    };
    ({
      'go/journals': () => this.go('journals'),
      'go/all-pages': () => this.go('pages'),
      'go/todos': () => this.go('todos'),
      // the calendar opens under the date button that's showing (the active side's, or the phone bar's),
      // else under that side's Forward (a narrow window or a phone page hides the date button)
      'go/date': () => {
        const nav = `#histbar .hb-nav[data-p="${this.tabs.act}"]`;
        const at = [`${nav} [data-a="date"]`, '#topbar [data-a="date"]', `${nav} [data-h="forward"]`, '#topbar [data-h="forward"]'].map((s) => $(s)).find((b) => b?.offsetParent);
        this.goToDate(at || this.pane.el.querySelector('.view') || document.body);
      },
      'go/next-journal': () => shiftDay(1),
      'go/prev-journal': () => shiftDay(-1),
      'sidebar/open-today-page': async () => this.go('page', await call('journal_name', { date: today() })),
      'ui/toggle-left-sidebar': () => this.toggleSidebar(),
      'ui/toggle-wide-mode': () => this.setWide(),
      'editor/toggle-open-blocks': () => this.mainOutline()?.toggleAll(),
      'editor/collapse-block-children': () => this.mainOutline()?.foldAll(true),
      'editor/expand-block-children': () => this.mainOutline()?.foldAll(false),
      'ui/text-bigger': () => this.toast(`Text size ${Math.round(this.textSize(this.textSize() + 0.05) * 100)}%`, 900),
      'ui/text-smaller': () => this.toast(`Text size ${Math.round(this.textSize(this.textSize() - 0.05) * 100)}%`, 900),
      'ui/text-reset': () => { this.textSize(1); this.toast('Text size 100%', 900); },
      'ui/refresh': () => this.refreshNow(),
    })[name]?.();
  }

  renderSideLists() {
    this.hideMore?.(); // (the ⋯ was beside an entry drawn again now)
    const el = $('#recent'), f = $('#favs'), shown = () => /** @type {HTMLElement[]} */ ([...$('#side').querySelectorAll('#favs a, #favs .side-h, [data-sec="recent"] > .side-h, #recent a')]).filter((e) => e.getClientRects().length);
    const key = (e) => `${e.closest('#favs') ? 'fav' : ''}/${e.dataset.page ?? ''}`, tops = () => new Map(shown().map((e) => /** @type {const} */ ([key(e), e.getBoundingClientRect().top]))), was = tops(), first = !el?.querySelector('a');
    if (el) el.innerHTML = this.recent().map((n) => `<a href="#" data-page="${esc(n)}">${this.icon(n)}${esc(n)}</a>`).join('') || '<span class="note" style="padding:0 8px;font-size:13px">Pages you open show up here.</span>';
    const favs = this.summary?.config?.favorites || [];
    if (f) f.innerHTML = favs.length ? `<div class="side-sec" data-sec="favs"><button type="button" class="side-h side-fold" aria-expanded="true">Favourites</button><div class="side-list">${favs.map((n) => `<a href="#" data-page="${esc(n)}">${this.icon(n)}${esc(n)}</a>`).join('')}</div></div>` : '';
    this.applySideFolds();
    requestAnimationFrame(() => this.fitRecent());
    // Dec 28 (he asked: the list changed places at once): all of it glides to its new place, and what is new, or was just opened, comes up there once the others have made room
    if (first || !was.size || !motionOn()) return;
    this.fitRecent();
    $('[data-sec="recent"] > .side-h').getAnimations().forEach((a) => a.cancel()); // (the one thing here that isn't drawn anew)
    const now = tops(), order = [...was.keys()];
    for (const e of shown()) {
      const k = key(e), d = was.get(k) - now.get(k), opened = e === el.firstElementChild && order.slice(0, order.indexOf(k)).some((x) => /^\/./.test(x) && now.has(x)); // (opened: it went past others)
      if (opened || !was.has(k)) e.animate({ opacity: [0, 0, 1] }, { duration: SLIDE_OPEN_MS, easing: 'ease' });
      else if (Math.abs(d) > .5) e.animate({ transform: [`translateY(${d}px)`, 'none'] }, { duration: SLIDE_OPEN_MS, easing: SLIDE_EASE });
    }
  }

  /** What the sidebar adds to the chrome (wide windows on the laptop, except dragging favourites):
   *  - the handles to make it wider or narrower and to move the line between two sides (grip);
   *  - a ⋯ beside the Favourites or Recent entry under the mouse, for the same small menu as a
   *    right-click on it (tabs.js linkMenu: a new tab, the other side, and for a favourite "Remove
   *    from favourites", linkItems). One button for all entries, put beside the one pointed at;
   *  - Favourites in another order by dragging one (a finger: hold it first), or Alt+Shift+↑/↓ on
   *    the one with the keyboard; written to config.edn (moveFavourite). */
  sideExtras(side) {
    // the handles: the sizes go on the page (boot.js puts them back before anything shows)
    const root = document.documentElement.style;
    const sideGrip = h('div', 'side-grip');
    const splitGrip = h('div', 'split-grip');
    $('#app').append(sideGrip);
    $('#col').append(splitGrip);
    this.grip(sideGrip, {
      label: 'Sidebar width', unit: 'px', step: 16,
      pos: (x) => x, // (the sidebar starts at the window's left edge)
      get: () => side.getBoundingClientRect().width,
      min: () => SIDE_MIN, max: () => Math.max(SIDE_MIN, Math.min(SIDE_MAX, innerWidth / 2)),
      set: (w) => root.setProperty('--side-w', Math.round(w) + 'px'),
      keep: (w) => store.set('sideW', Math.round(w)),
      reset: () => { root.removeProperty('--side-w'); store.set('sideW', null); },
    });
    const col = $('#col');
    const colBox = () => col.getBoundingClientRect();
    this.grip(splitGrip, {
      label: 'Width of the two sides', unit: '%', step: 0.02,
      pos: (x) => (x - colBox().left) / colBox().width,
      get: () => { const r = colBox(); return ($('#main').getBoundingClientRect().width) / r.width; },
      min: () => Math.min(0.5, PANE_MIN / colBox().width), max: () => Math.max(0.5, 1 - PANE_MIN / colBox().width),
      set: (f) => root.setProperty('--split', f.toFixed(4)),
      keep: (f) => store.set('splitAt', +f.toFixed(4)),
      reset: () => { root.removeProperty('--split'); store.set('splitAt', null); },
    });

    // the ⋯ beside the entry under the mouse
    const more = h('button', 'side-more', ICON.more);
    more.type = 'button';
    more.tabIndex = -1; // (the keyboard has the context-menu key on the entry itself)
    more.hidden = true;
    document.body.append(more);
    let at = null; // the entry it's beside
    const hideMore = () => { more.hidden = true; at = null; };
    side.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch' || this.favDrag) return;
      const a = this.tabs.on && e.target.closest?.('#favs .side-list a, #recent a');
      if (!a) { hideMore(); return; }
      if (a === at && !more.hidden) return;
      at = a;
      const r = a.getBoundingClientRect();
      more.setAttribute('aria-label', `More for “${a.dataset.page}”`);
      more.title = 'Open in a new tab, to the side…';
      Object.assign(more.style, { left: r.right - 28 + 'px', top: r.top + (r.height - 24) / 2 + 'px' });
      more.hidden = false;
    });
    side.addEventListener('pointerleave', (e) => { if (!more.contains(e.relatedTarget)) hideMore(); });
    more.addEventListener('pointerleave', (e) => { if (!side.contains(e.relatedTarget)) hideMore(); });
    side.addEventListener('scroll', hideMore, true); // (Favourites scrolls on its own)
    more.addEventListener('mousedown', (e) => e.preventDefault()); // (the note being typed in keeps the keyboard)
    more.addEventListener('click', () => { if (at?.isConnected) this.tabs.linkMenu(at, more.getBoundingClientRect(), more); });
    this.hideMore = hideMore;

    // Favourites in another order: drag one up or down
    side.addEventListener('pointerdown', (e) => {
      const a = e.button === 0 && e.target.closest?.('#favs .side-list a');
      if (a) this.dragFavourite(a, e);
    });
    side.addEventListener('dragstart', (e) => { if (e.target.closest?.('#favs a')) e.preventDefault(); }); // (not the browser's own dragging of links)
    side.addEventListener('click', (e) => { // (the click that ends a drag doesn't open the page)
      if (this.favDragged && e.target.closest?.('#favs a')) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    side.addEventListener('contextmenu', (e) => { if (e.target.closest?.('#favs a') && matchMedia('(pointer: coarse)').matches) e.preventDefault(); });
    side.addEventListener('keydown', (e) => {
      const a = e.target.closest?.('#favs .side-list a');
      if (!a || !e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      e.preventDefault();
      e.stopPropagation();
      const names = this.favNames();
      const k = names.indexOf(a.dataset.page), j = k + (e.key === 'ArrowUp' ? -1 : 1);
      if (k < 0 || j < 0 || j >= names.length) return;
      names.splice(j, 0, names.splice(k, 1)[0]);
      this.moveFavourite(names, a.dataset.page);
    });
  }
  /** The favourites as the sidebar lists them. */
  favNames() { return [.../** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('#favs .side-list a'))].map((a) => a.dataset.page); }
  /** Drag a favourite (a, pressed with event e) up or down the list: it moves among the others as the
   *  pointer goes; let go to keep that order, Esc to put it back. A mouse moves it at once; a finger
   *  holds it first (450 ms, as for a note's dot), so a swipe still scrolls the list. */
  dragFavourite(a, e) {
    const list = a.parentElement, id = e.pointerId, y0 = e.clientY, touch = e.pointerType === 'touch';
    const before = this.favNames();
    let on = false, held = !touch, timer = 0;
    const lift = () => {
      on = true;
      this.favDrag = true;
      this.hideMore?.();
      a.classList.add('fav-drag');
      document.body.classList.add('fav-dragging');
      if (touch) navigator.vibrate?.(10);
    };
    if (touch) timer = setTimeout(() => { held = true; lift(); }, 450);
    // a finger that has lifted the entry: the list mustn't scroll under it
    const noScroll = (ev) => { if (on && ev.cancelable) ev.preventDefault(); };
    const move = (ev) => {
      if (ev.pointerId !== id) return;
      if (!on) {
        if (!held || Math.abs(ev.clientY - y0) < 4) { if (touch && Math.abs(ev.clientY - y0) > 10) end(false); return; }
        lift();
      }
      // the entry goes before the first other one whose middle is below the pointer
      const rows = [...list.children].filter((x) => x !== a);
      const next = rows.find((x) => { const r = x.getBoundingClientRect(); return ev.clientY < r.top + r.height / 2; });
      if (next ? a.nextElementSibling !== next : list.lastElementChild !== a) list.insertBefore(a, next ?? null);
      const lr = list.getBoundingClientRect(); // near the ends of a long list: it scrolls
      if (ev.clientY < lr.top + 16) list.scrollTop -= 8; else if (ev.clientY > lr.bottom - 16) list.scrollTop += 8;
    };
    const end = (keep) => {
      clearTimeout(timer);
      document.removeEventListener('pointermove', move, true);
      document.removeEventListener('pointerup', up, true);
      document.removeEventListener('pointercancel', cancel, true);
      document.removeEventListener('keydown', esc, true);
      list.removeEventListener('touchmove', noScroll);
      if (!on) return;
      this.favDrag = false;
      a.classList.remove('fav-drag');
      document.body.classList.remove('fav-dragging');
      this.favDragged = true; // (the click that follows isn't a click on the page)
      setTimeout(() => { this.favDragged = false; }, 0);
      const names = this.favNames();
      if (keep && names.join('\n') !== before.join('\n')) this.moveFavourite(names, a.dataset.page);
      else this.renderSideLists(); // (put back)
    };
    const up = (ev) => { if (ev.pointerId === id) end(true); };
    const cancel = (ev) => { if (ev.pointerId === id) end(false); };
    const esc = (ev) => { if (ev.key === 'Escape' && on) { ev.preventDefault(); ev.stopPropagation(); end(false); } };
    document.addEventListener('pointermove', move, true);
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointercancel', cancel, true);
    document.addEventListener('keydown', esc, true);
    list.addEventListener('touchmove', noScroll, { passive: false });
  }
  /** Favourites in this order (names: all of them, as listed): config.edn's :favorites is changed in
   *  place (the core moves only the names, everything else in the file stays as it was). focus: the
   *  entry to keep the keyboard on (moved with Alt+Shift+↑/↓). */
  async moveFavourite(names, focus = null) {
    const had = document.activeElement?.closest?.('#favs a') ? focus : null;
    try {
      const favs = await call('reorder_favorites', { names });
      if (this.summary?.config) this.summary.config.favorites = favs;
    } catch (e) { this.toast(`The favourites couldn’t be put in that order: ${e?.message ?? e}`, 5000); }
    this.renderSideLists();
    if (had) [.../** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('#favs .side-list a'))].find((x) => x.dataset.page === had)?.focus();
  }
  /** A drag handle (role separator) for a size: the sidebar's width, or where two sides meet.
   *  o: pos(clientX) → the size the pointer means, get() → the size now, min()/max(), set(v) (each frame
   *  while dragging), keep(v) (once let go), reset() (a double-click), step (← →), label, unit. */
  grip(el, o) {
    el.setAttribute('role', 'separator');
    el.setAttribute('aria-orientation', 'vertical');
    el.setAttribute('aria-label', o.label);
    el.tabIndex = 0;
    el.title = 'Drag to change the width; double-click for the usual width';
    let want = null, raf = 0;
    const say = (v) => el.setAttribute('aria-valuenow', String(Math.round(o.unit === '%' ? v * 100 : v)));
    const to = (v) => {
      want = Math.min(o.max(), Math.max(o.min(), v));
      say(want);
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (want !== null) o.set(want); });
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault(); // (no text selected, and the note being typed in keeps the keyboard)
      el.setPointerCapture?.(e.pointerId);
      const off = o.get() - o.pos(e.clientX);
      document.body.classList.add('resizing');
      const move = (ev) => to(o.pos(ev.clientX) + off);
      const up = () => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        document.body.classList.remove('resizing');
        if (want !== null) { cancelAnimationFrame(raf); raf = 0; o.set(want); o.keep(want); want = null; }
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
    el.addEventListener('dblclick', () => { o.reset(); say(o.get()); });
    el.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!d) return;
      e.preventDefault();
      to(o.get() + d * o.step);
      cancelAnimationFrame(raf); raf = 0;
      o.set(want); o.keep(want); want = null;
    });
    el.addEventListener('focus', () => say(o.get()));
  }

  /** Recent shows only as many pages as fit, so the sidebar never needs a scroll bar. */
  fitRecent() {
    const el = $('#recent');
    if (!el) return;
    const items = [...el.querySelectorAll('a')];
    // (while a sidebar list slides, its room changes every frame: wait for the end, or pages would blink)
    if ([.../** @type {NodeListOf<HTMLElement & {sliding?: boolean}>} */ (document.querySelectorAll('#side .side-list'))].some((l) => l.sliding)) return;
    items.forEach((a) => (a.hidden = false));
    if (!items.length || el.closest('.folded')) return;
    const limit = el.getBoundingClientRect().bottom + 0.5;
    for (const a of items) if (a.getBoundingClientRect().bottom - new DOMMatrix(getComputedStyle(a).transform).m42 > limit) a.hidden = true; // (where it will be: it may be on its way, renderSideLists)
  }

  /** Link colour, how page links look and fonts chosen in Settings (this device only), on top of the look. */
  applyTextStyle() {
    const s = document.documentElement.style;
    const link = store.get('linkColor', '');
    if (link) { s.setProperty('--link', link); s.setProperty('--link-line', `color-mix(in srgb, ${link} 45%, transparent)`); }
    else { s.removeProperty('--link'); s.removeProperty('--link-line'); }
    const ls = store.get('linkStyle', ''); // underline | color | brackets (skins.css); '' = the look's own
    if (ls) document.documentElement.dataset.links = ls; else delete document.documentElement.dataset.links;
    for (const [k, v] of [['fontBody', '--font-body'], ['fontTitle', '--font-title']]) {
      const f = store.get(k, '');
      if (f) s.setProperty(v, f); else s.removeProperty(v);
    }
  }

  /** Favourites and Recent can be folded away (clicking their heading); the choice is remembered. */
  applySideFolds() {
    const shut = store.get('sideShut', {});
    (/** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('#side .side-sec'))).forEach((sec) => {
      const closed = !!shut[sec.dataset.sec];
      sec.classList.toggle('folded', closed);
      sec.querySelector('.side-fold')?.setAttribute('aria-expanded', String(!closed));
    });
  }

  /** After the app itself changed a page from a list (a to-do ticked in "Scheduled & deadline", a
   *  mention linked): the same page open in an outline shows it too (a rescan doesn't see the app's
   *  own writes), so editing it next doesn't look like a clash. */
  /** Draw again the side el is on (its page's references read again: Suggest links). */
  redrawPage(el) { const p = this.paneOf(el) ?? this.tabs.pane; if (p) this.draw(p); }

  async reloadPage(name) {
    const n = String(name).toLowerCase();
    for (const o of this.outlines) if (o.name.toLowerCase() === n) await o.reload();
  }

  /** Ctrl+R / F5 / the phone's pull-down (Build 36, he asked): the notes as their files are now,
   *  without reloading the window. Typing waiting to save is saved first; then every changed file is
   *  taken in (as when the file watcher tells, in case it missed one: a late Drive Sync), and the
   *  pages shown are read again, keeping the reading place. Not a page with unsaved typing or a
   *  clash (its own save takes the other side in, as always), nor a note being edited with typing. */
  async refreshNow() {
    if (!this.vaultOpen || this.refreshing) return;
    this.refreshing = true;
    try {
      await Promise.all(this.outlines.map((o) => o.flush().catch(() => {})));
      while (this.scanning) await new Promise((r) => setTimeout(r, 50)); // (one already running)
      await this.rescan();
      await this.loadFolderSettings(); // (another device may have changed Property display)
      let kept = 0;
      for (const o of [...this.outlines]) {
        if (!this.outlines.includes(o)) continue;
        if (o.dirty || o.saving || o.conflict) { kept++; continue; }
        const at = this.readingPlace(o);
        const done = await (o.cur !== null ? o.refresh() : o.reload()).catch(() => false);
        if (done && o.cur === null) this.backToPlace(o, at);
      }
      this.toast(kept ? 'Up to date (a page with typing still saving was left as it is)' : 'Up to date', 1400);
    } finally { this.refreshing = false; }
  }

  async rescan() {
    if (!this.vaultOpen) return;
    // (one at a time: a change told of meanwhile is looked at once this one is done, not dropped)
    if (this.scanning) { this.rescanAgain = true; return; }
    this.scanning = true;
    this.rescanAgain = false;
    try {
      const changed = await call('rescan');
      if (changed.length) {
        this.refCache?.clear();
        // the settings changed on disk (Logseq, the phone) or arrived late: taken in by the core
        // (core app.rs take_config); journals named or kept elsewhere now: every side drawn again
        const was = changed.includes(`${own()}/config.edn`) && this.summary?.config;
        if (was) await this.useSettings(await call('summary'));
        const c = this.summary?.config;
        const moved = was && ['pages_dir', 'journals_dir', 'journal_title_format', 'journal_file_format'].some((k) => was[k] !== c[k]);
        await this.refreshNames();
        const set = new Set(changed);
        if (moved) await Promise.all(this.tabs.panes.map((p) => this.draw(p)));
        else for (const o of this.outlines) if (set.has(o.path)) await o.reload();
        this.widgetTasksSoon();
        this.countCaptures(); // (new ones may have come in, or gone: today's ⋯ menu)
      }
    } catch { /* ignore */ }
    this.scanning = false;
    if (this.rescanAgain) return this.rescan();
  }

  /** The Android widget shows to-dos due today (scheduled for today or with today's deadline), sent
   *  by the app; nothing runs in the background. Overdue ones belong in the app, not on the home
   *  screen under today's date. Ones written in today's journal show there already. */
  widgetTasksSoon() {
    if (!window.LeanAndroid?.setWidgetTasks) return;
    clearTimeout(this.wtT);
    this.wtT = setTimeout(async () => {
      try {
        const tasks = await call('tasks', { done: false });
        const t = today().join();
        // asked each time: the app may have stayed open past midnight
        const todayPage = String(await call('journal_name', { date: today() })).toLowerCase();
        const due = tasks.filter((x) => [x.scheduled, x.deadline].some((w) => w && w.date.join() === t) && x.page.toLowerCase() !== todayPage)
          .slice(0, 20).map((x) => ({ text: x.text.split('\n')[0], page: x.page }));
        const json = JSON.stringify({ day: today().join('-'), tasks: due }); // the day: stale ones aren't shown
        if (json === this.wtSent) return; // the same list the widget already has: nothing to redraw
        this.wtSent = json; // remembered, so the next unchanged list is skipped
        window.LeanAndroid.setWidgetTasks(json); // the widget saves the list and redraws
      } catch { /* ignore */ }
    }, 1500);
  }

  /** Android's Back button / gesture, handled here instead of by the browser inside the app: first
   *  close whatever is open (a pop-up, the search, the menu drawer, the note being edited), then go
   *  back a page, and only at the start leave the app (to the home screen, like other apps). */
  /** On a touch screen, pulling the page down from its top (past 72 px) refreshes it (refreshNow), as
   *  in a phone's browser. A mark slides down with the finger and turns to the accent when letting go
   *  will refresh. Not from a note being edited, a dot (dragging notes), a pop-up or the search. */
  pullToRefresh() {
    if (!matchMedia('(pointer: coarse)').matches) return;
    const mark = h('div', 'pull-mark');
    mark.setAttribute('aria-hidden', 'true');
    document.body.append(mark);
    const FAR = 72;
    let y0 = null, x0 = 0, d = 0;
    const atTop = () => (document.scrollingElement?.scrollTop ?? 0) <= 0; // (a phone scrolls the whole page)
    const reset = () => { y0 = null; d = 0; mark.style.removeProperty('--pull'); mark.classList.remove('ready', 'on'); };
    addEventListener('touchstart', (e) => {
      reset();
      const t = /** @type {HTMLElement} */ (e.target);
      if (e.touches.length !== 1 || !atTop() || t.closest?.('textarea, input, .bul, .pop, .modal-back, #search, #side, .menu')) return;
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX;
    }, { passive: true });
    addEventListener('touchmove', (e) => {
      if (y0 === null) return;
      const dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
      if (dy < 0 || dx > dy || !atTop()) { if (dy < -4 || dx > 24) reset(); return; } // (a scroll or a sideways swipe)
      d = dy;
      mark.classList.add('on');
      mark.style.setProperty('--pull', `${Math.min(d, FAR + 24)}px`);
      mark.classList.toggle('ready', d >= FAR);
    }, { passive: true });
    const end = () => { const go = y0 !== null && d >= FAR; reset(); if (go) this.refreshNow(); };
    addEventListener('touchend', end, { passive: true });
    addEventListener('touchcancel', reset, { passive: true });
  }

  async listenBack() {
    const listen = isAndroid && window.__TAURI__?.app?.onBackButtonPress;
    if (!listen) return; // elsewhere, or an older app: Back simply goes back a page
    try { await listen(() => this.onBack()); } catch { /* Android's own Back keeps working */ }
  }
  onBack() {
    if (this.closeTop()) return;
    if (!this.back()) window.LeanAndroid?.leave?.();
  }
  /** Close the top-most open thing; false if nothing was open. */
  closeTop() {
    // pop-ups close on Escape (their own handlers, which also stop it going further)
    const esc = () => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    const lightbox = $('.modal-back.lightbox');
    if (lightbox) { lightbox.remove(); return true; }
    if ($('.modal-back, .pop.datepick, .pop.menu')) { esc(); return true; }
    if (!this.preview.el.hidden) { this.preview.hide(); return true; }
    if (this.closeLooks) { this.closeLooks(); return true; }
    if (!$('#search').hidden) { this.closeSearch(); return true; }
    if (this.ac.isOpen) { this.ac.close(); return true; }
    if (this.find.isOpen) { this.find.close(); return true; }
    if (this.attach?.on) { this.attach.close(); return true; }
    if (document.body.classList.contains('drawer')) { document.body.classList.remove('drawer'); return true; }
    const wlBack = $('.welcome .wl-back'); // (the welcome screen's folder picker: back to its first step)
    if (wlBack) { wlBack.click(); return true; }
    const o = this.outlines.find((x) => x.cur !== null || x.sel);
    if (o) { o.stopEdit(); o.clearSel(); /** @type {HTMLElement} */ (document.activeElement)?.blur(); this.updateToolbar(); return true; }
    const a = /** @type {HTMLElement} */ (document.activeElement); // e.g. the page properties box, a filter
    if (a?.matches?.('.pt-name[contenteditable]')) { esc(); return true; } // (a page's name being changed: as it was)
    if (a?.matches?.('input, textarea')) { a.blur(); return true; }
    return false;
  }

  async start() {
    this.listenBack();
    this.pullToRefresh();
    // script problems go to the problems log (Settings), each one at most once a minute, so a
    // problem that repeats can't push everything else out of it
    const sent = new Map();
    const log = (msg) => {
      if (/ResizeObserver loop/.test(msg)) return; // the browser's notice about late resizes: harmless
      const now = Date.now();
      if (now - (sent.get(msg) ?? -1e9) < 60000 || sent.size > 200) return;
      sent.set(msg, now);
      call('log', { msg }).catch(() => {});
    };
    window.addEventListener('error', (e) => log(`script: ${e.message} (${e.filename?.split('/').pop()}:${e.lineno})`));
    window.addEventListener('unhandledrejection', (e) => log(`script: ${e.reason?.stack || e.reason}`));
    // a web link never opens a window of the app's own (Build 34, the security review): a middle
    // click, or Ctrl/Shift/Alt with a click, on one sends it to the browser, as a plain click does
    if (isApp) {
      const web = (e) => e.target.closest?.('a[href]:not([href^="#"])');
      document.addEventListener('mousedown', (e) => { if (e.button === 1 && web(e)) e.preventDefault(); }, true);
      const away = (e) => {
        const a = web(e);
        if (!a || (e.type === 'click' && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) || (e.type === 'auxclick' && e.button !== 1)) return;
        e.preventDefault();
        e.stopPropagation();
        this.openUrl(a.getAttribute('href'));
      };
      document.addEventListener('click', away, true);
      document.addEventListener('auxclick', away, true);
    }
    this.buildChrome();
    this.renderSideLists();
    initFileDrop(this); // pictures and files dragged in from Explorer (filedrop.js)
    await this.openVault();
    // the tabs as they were, else one on the address the app started with, or the journals (that
    // first page replaces the address: adding it would leave a step behind it that Back goes to)
    this.tabs.start(this.vaultOpen);
    for (const p of this.tabs.panes) this.draw(p, { restore: true });
    // Android: coming back from the permission screen (or, on Android 7–10, the permission dialog
    // closing: "lean-access", from MainActivity). Open the folder again if it couldn't be read before
    // (without "all files access" it opens with no notes in it), then redraw.
    const reopen = async () => {
      if (!window.LeanAndroid) return;
      if (this.vaultOpen && !(this.noAccess && window.LeanAndroid.hasAllFilesAccess())) return;
      if (store.get('vault', '')) await this.openVault();
      this.route();
      this.openShortcut(); // (one picked while the folder couldn't be opened)
    };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reopen(); });
    document.addEventListener('lean-access', reopen);
    this.checkUpdate();
    this.started = true;
    this.openShortcut(); // Android: opened from a long-press shortcut on the app icon?
    // Windows: started by a page or note link (links.rs)
    if (isApp && !isAndroid) call('start_link').then((l) => l && this.openLink(l)).catch(() => {});
  }

  /** Android's long-press shortcuts on the app icon: "Today" and "Search" ("Add note" opens the
   *  pop-up, not the app). MainActivity keeps the one picked until the page takes it: at the end of
   *  start(), or straight away (from onNewIntent) when the app was already open. */
  async openShortcut() {
    if (!this.started) return; // still starting: start() asks once the notes are open
    if (!this.vaultOpen) {
      // a folder chosen but not open yet (waiting for access): the shortcut stays with MainActivity
      // until it is (reopen asks again); none chosen yet: the welcome screen, the shortcut used up
      if (!store.get('vault', '')) window.LeanAndroid?.takeShortcut?.();
      return;
    }
    const kind = window.LeanAndroid?.takeShortcut?.();
    if (!kind) return;
    if (/^leanoutliner:/i.test(kind)) { this.openLink(kind); return; } // (a page or note link)
    if (kind === 'today') { this.closeSearch(); this.go('page', await call('journal_name', { date: today() })); }
    else if (kind === 'search') { this.openSearch(); window.LeanAndroid.showKeyboard?.(); }
  }

  async openVault() {
    const path = store.get('vault', '');
    this.vaultOpen = false;
    this.filing = null;
    // Android without "all files access": the folder opens, but no notes can be read in it
    this.noAccess = !!window.LeanAndroid && !window.LeanAndroid.hasAllFilesAccess();
    if (!path) return;
    try {
      await this.useSettings(await call('open', { path }));
      this.vaultOpen = true;
      this.vaultError = null;
      await this.refreshNames();
      this.renderSideLists();
      this.widgetTasksSoon();
      this.backupSoon();
    } catch (e) {
      this.vaultError = String(e?.message ?? e);
    }
  }

  // ----- backups (Build 37, he asked Nov 6; core/src/app/backup.rs) -----
  // Optional, off unless turned on in Settings → Safety → Backups; on the laptop only. While the app
  // is open it checks once an hour (and a minute after the folder opens) whether a backup is due
  // (once a day or once a week); the core makes one only if something changed. Each device keeps
  // its own choice (the backup folder is a folder on that computer): localStorage "backup". The choice is
  // for one notes folder (root: the one open when it was made; from before Dec 22, 2026: the first one a
  // backup runs for), so another folder opened for a while never pushes the first one's backups out.
  backupPrefs() {
    const b = store.get('backup', {});
    return { on: false, kind: 'zip', dest: '', every: 'week', keep: 4, last: 0, said: '', root: '', ...(b && typeof b === 'object' ? b : {}) };
  }
  setBackupPrefs(change) {
    const b = this.backupPrefs();
    store.set('backup', { ...b, root: b.root || this.summary?.root || '', ...change });
  }
  /** Are the backups set up for another notes folder than the open one? */
  backupElsewhere(b = this.backupPrefs()) { return !!b.root && !!this.summary?.root && !sameFolder(b.root, this.summary.root); }
  /** The backups to look for a lost file in (on, with a folder, for this notes folder), or null. */
  backupsHere() { const b = this.backupPrefs(); return b.on && b.dest && !isAndroid && !this.backupElsewhere(b) ? b : null; }
  backupSoon() {
    if (isAndroid || this.backupTimer) return;
    this.backupTimer = setInterval(() => this.backupIfDue(), 3600e3);
    setTimeout(() => this.backupIfDue(), 60e3);
  }
  async backupIfDue() {
    const b = this.backupPrefs();
    if (isAndroid || !this.vaultOpen || !b.on || !b.dest) return;
    if (this.backupElsewhere(b)) {
      if (this.toldElsewhere !== this.summary.root) this.toast(`Your backups are for another notes folder (${b.root}), so this one isn’t backed up. Settings → Safety can change that.`, 8000);
      this.toldElsewhere = this.summary.root; // (said once for each folder, until the app is opened again)
      return;
    }
    const gap = (b.every === 'day' ? 1 : 7) * 86400e3;
    if (Date.now() - (b.last || 0) < gap - 30 * 60e3) return; // (half an hour's leeway: the hourly check)
    await this.backupNow({ quiet: true });
  }
  /** One backup now. Says what happened (quietly: only a failure or a warning). */
  async backupNow({ quiet = false } = {}) {
    const b = this.backupPrefs();
    const d = new Date(), p2 = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}`;
    let r;
    try { r = await call('backup_now', { kind: b.kind, dest: b.dest, keep: b.keep, push: true, stamp }); } catch (e) { r = { status: 'failed', message: String(e?.message ?? e) }; }
    const said = r.status === 'failed' ? `Backup failed: ${r.message}` : r.message;
    // one that didn't work, or wasn't uploaded, isn't a finished backup: tried again at the next hourly
    // look, and said at most once a day meanwhile (Settings shows it all the time)
    const failed = r.status === 'failed', bad = failed || r.not_uploaded;
    // (told: each reason said in the last day, and when. Another one, or that many files are gone, is said
    // at once: the warning holds both. git's "after 2076 ms" isn't a new reason.)
    const why = (failed ? said : r.warning || '').replace(/\d+ (ms|milliseconds)/g, ''), now = Date.now();
    const told = Object.fromEntries(Object.entries(bad ? b.told || {} : {}).filter(([, t]) => now - t < 86400e3));
    const again = quiet && bad && Object.keys(told).some((k) => k.startsWith(why));
    if (bad && !again) told[why] = now;
    this.setBackupPrefs({ ...(bad ? {} : { last: now }), said, saidAt: now, told });
    if (!again && ((!quiet && !r.not_uploaded) || failed)) this.toast(said, r.status === 'failed' ? 8000 : 3000);
    if (r.warning && !again) this.toast(`Backup: ${r.warning}`, 10000);
    return r;
  }

  /** The open folder's summary and its settings (config.edn): the shortcut keys, and the phone
   *  widget's and quick capture's settings. */
  async useSettings(s) {
    s.today = await call('journal_name', { date: today() });
    this.summary = s;
    setOwn(s.own);
    const c = s.config;
    this.takeShortcuts(c.shortcuts);
    window.LeanAndroid?.setWidgetConfig?.(s.root, c.journals_dir, c.journal_file_format, c.journal_title_format);
    this.sendCaptureConfig();
    await this.loadFolderSettings();
  }

  /** The keys: the app's defaults, then config.edn's :shortcuts over them (an empty list = turned off). */
  takeShortcuts(list) {
    this.keyMap = { ...DEFAULT_KEYS };
    for (const [action, keys] of list || []) this.keyMap[action] = keys;
    if (this.summary?.config) this.summary.config.shortcuts = list || [];
  }

  /** Settings kept in the notes folder (Build 37: .thinky/thinky.json): Property display's rules, with
   *  config.edn's :block-hidden-properties. Read when a folder opens and on Refresh. */
  async loadFolderSettings() {
    await this.loadOwnLooks();
    try { this.folderSettings = await call('folder_settings'); } catch { this.folderSettings = this.folderSettings || {}; }
    setPropRules(this.folderSettings?.propertyDisplay, this.summary?.config?.hidden_props || []);
  }
  /** Change one of them (null removes it), then show every open page again with it. */
  async setFolderSetting(key, value) {
    this.folderSettings = await call('set_folder_setting', { key, value });
    setPropRules(this.folderSettings?.propertyDisplay, this.summary?.config?.hidden_props || []);
    for (const o of this.outlines) if (!o.dirty && o.cur === null) await o.reload?.().catch(() => {});
  }

  /** The phone's share pop-up and widget use the same quick capture format as the app. */
  sendCaptureConfig() {
    const c = this.summary?.config;
    if (!c || !window.LeanAndroid?.setCaptureConfig) return;
    window.LeanAndroid.setCaptureConfig(JSON.stringify({ text: c.capture_text, media: c.capture_media, today: c.capture_today, page: c.capture_page, pagesDir: c.pages_dir }));
  }

  /** Is there a newer build on the public repo’s releases page? Asked at start, every 2 hours while
   *  open and when the window comes back (Build 40: once a day was too seldom, he kept going to About to
   *  check), each at most every 30 minutes; maxAge: how old an answer may be (About asks again when
   *  the last answer is over a minute old, its "Check" button always: true).
   *  @param {number | true} [maxAge]  milliseconds, or true: always ask again */
  async checkUpdate(maxAge = 18e5) {
    // (the Google Play version updates through Play only: no checking GitHub, nothing offered)
    if (!isApp || window.LeanAndroid?.fromPlay?.()) return null;
    let ver = '';
    try { ver = await window.__TAURI__.app.getVersion(); } catch { return null; }
    this.version = ver;
    const last = store.get('updateCheck', { at: 0, latest: null });
    let latest = last.latest;
    if (maxAge === true || Date.now() - last.at > maxAge) {
      try {
        // (given up after 8 s: About waits for this answer, and a bad network mustn't leave it blank)
        const r = await fetch('https://api.github.com/repos/srikanth-iyer/thinky/releases/latest', { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(8000) });
        // (with each file's size: About says how much "Update now" downloads)
        // (Build 41: with its version, from its title "Build N · version X")
        if (r.ok) { const j = await r.json(); latest = { tag: j.tag_name, version: releaseVersion(j.name), url: j.html_url, sizes: Object.fromEntries((j.assets || []).map((a) => [a.name, a.size])) }; }
      } catch { /* offline */ }
      store.set('updateCheck', { at: Date.now(), latest });
    }
    // Build 41 (he decided, Nov 9): newer = a higher version, whichever part of it went up (the release's
    // build number only says where its files are). A release whose title names no version isn't offered.
    this.latest = latest;
    const newer = !!latest?.version && higherVersion(latest.version, ver);
    $('#update').hidden = !newer;
    document.documentElement.classList.toggle('has-update', newer); // (a small spark on Settings and About: app.css)
    const b = $('.hb-update');
    const side = $('#update');
    if (newer && side) side.innerHTML = `<i class="spark-mark" aria-hidden="true"></i>Version ${esc(latest.version)} is ready · <u>Update</u>`;
    if (b) {
      b.hidden = !newer;
      if (newer) b.title = `Version ${latest.version} is ready`;
    }
    if (!this.updateWatch) { // (once: every 2 hours, and when the window comes back)
      this.updateWatch = setInterval(() => this.checkUpdate(), 72e5);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.checkUpdate(); });
    }
    return newer;
  }

  /** The strip's "Update ready" button: update now (Settings → About shows how it goes), or read
   *  what's new on the release page. */
  updateMenu(btn) {
    const l = this.latest;
    if (!l?.tag) return;
    menu(btn, [{ head: `Version ${l.version} is ready` },
      { label: 'Update now', run: async () => { await this.go('settings', 'about'); (await import('./settings.js')).startUpdate(this); } },
      { label: 'What’s new', run: async () => { await this.go('settings', 'about'); setTimeout(() => document.querySelector('.whatsnew')?.scrollIntoView({ block: 'start' }), 300); } }], { cls: 'upd-menu' });
  }
}

const app = new App();
window.leanApp = app; // handy for debugging, and for the Android back button
const started = app.start(); // (a promise: done once the notes folder is open)
// Android: an update under way when the app was started again (Android may stop it while its
// "Install unknown apps" screen is open) is picked up here, so it still installs (settings.js)
if (isAndroid && window.LeanAndroid?.updateState) { // (not in the Play version, which has no updater)
  // after the start, so the notes folder is open and saved before Android's installer takes over;
  // settings.js is loaded only when needed, and reads the newest state itself when it runs
  const pickUp = () => started.catch(() => {}).then(() => import('./settings.js')).then((m) => m.resumeAndroidUpdate(app));
  if (window.LeanAndroid.updateState()) pickUp(); // already under way
  else document.addEventListener('lean-update', pickUp, { once: true }); // or its first event comes just after this page starts
}
