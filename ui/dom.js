// Small shared helpers for building the page, and the icons.
import { esc } from './render.js';
import { liquidOn, pour, softFor, whole, leap, still } from './liquid.js';

export const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
/** "1 note", "3 notes" (`many` for other plurals). */
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const pageLink = (name, label) => `<a href="#" data-page="${esc(name)}">${esc(label ?? name)}</a>`;

/** The name and its marks, drawn from ui/brand/ (made once from the font, scripts/make_wordmark.py:
 *  the app ships no font for them). The letters take the look's ink (currentColor through <use>);
 *  the spark stays red. The box (0 0 207 91) is the file's own. */
export const BRAND = {
  // the icon in the look's colours (ui/brand/icon-in.svg: the drawing meant for that size, coloured by
  // --logo-tile/-ink/-spark; he asked, Oct 29: "modify the thinky icon accordingly" in other looks)
  icon: (big) => `<svg class="logo" viewBox="0 0 1024 1024" aria-hidden="true"><use href="brand/icon-in.svg#${big ? 'm' : 's'}"/></svg>`,
  wordmark: '<svg class="wordmark" viewBox="0 0 207 91" role="img" aria-label="thinky"><use href="brand/wordmark.svg#m"/></svg>',
  // the name inside a sentence or heading, as any word would sit there (he asked: wherever the name
  // shows, it's the wordmark, Oct 29); sized and lined up with the words around it (app.css .wm-in)
  word: '<svg class="wm-in" viewBox="0 0 207 91" role="img" aria-label="thinky"><use href="brand/wordmark.svg#m"/></svg>',
  // an empty screen or list: the icon's scribble alone, faded, over its line of words (he picked it,
  // Oct 29); the scribble takes the look's ink (brand/scribble.svg, currentColor), the spark stays red
  // a slow wait (opening a notes folder, the first search, reading every note…): the scribble drawing
  // itself round and round, small, beside its words (app.css .spin; still with reduced motion)
  spin: '<svg class="spin" viewBox="0 0 720 680" aria-hidden="true"><use class="sp-base" href="brand/scribble.svg#m"/><use class="sp-run" href="brand/scribble.svg#m"/></svg>',
  wait: (words, tag = 'p', cls = '') => `<${tag} class="wait-mark${cls ? ' ' + cls : ''}" role="status">${BRAND.spin}<span>${words}</span></${tag}>`,
  empty: (words, tag = 'div') => `<${tag} class="empty-mark"><svg class="scribble" viewBox="0 0 720 680" aria-hidden="true"><use href="brand/scribble.svg#m"/></svg><span>${words}</span></${tag}>`,
};

const svg = (body, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"${extra}>${body}</svg>`;
export const ICON = {
  tray: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v9M8.5 9.5 12 13l3.5-3.5"/><path d="M4 13v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5h-4l-1.5 2.5h-5L8 13z"/></svg>', // quick captures to file
  journals: svg('<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/>'),
  pages: svg('<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/>'),
  todos: svg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8.5 12 2.5 2.5 4.5-5"/>'),
  calendar: svg('<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  tags: svg('<path d="M3.5 12.5V4.5h8l9 9-8 8z"/><circle cx="8" cy="9" r="1.4"/>'),
  props: svg('<path d="M5 7h3M11 7h8M5 12h3M11 12h8M5 17h3M11 17h8"/>'),
  // the page ⋯ menu's (Build 49, he asked: icons like the phone's side menu)
  pen: svg('<path d="M4.5 19.5h4l10-10a2.1 2.1 0 0 0-3-3l-10 10z"/><path d="m13.5 8.5 3 3"/>'),
  history: svg('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4.5V8h3.5"/><path d="M12 8v4l2.8 1.8"/>'),
  copyText: svg('<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>'),
  folder: svg('<path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'),
  tabNew: svg('<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M12 9.5v5M9.5 12h5"/>'),
  wide: svg('<path d="M3.5 12h17M7 8.5 3.5 12 7 15.5M17 8.5l3.5 3.5-3.5 3.5"/>'),
  narrow: svg('<path d="M3.5 12h6M14.5 12h6M6.5 8.5 10 12l-3.5 3.5M17.5 8.5 14 12l3.5 3.5"/>'),
  print: svg('<path d="M7 9V4.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14h10v6H7z"/>'),
  trash: svg('<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>'),
  clip: svg('<path d="M19 11.5l-7 7a4.2 4.2 0 0 1-6-6L13.5 5a2.8 2.8 0 0 1 4 4L10 16.5a1.4 1.4 0 0 1-2-2L14.5 8"/>'),
  chain: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  settings: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M4.2 7.5l2.1 1.2M17.7 15.3l2.1 1.2M4.2 16.5l2.1-1.2M17.7 8.7l2.1-1.2"/>'),
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>'),
  filter: svg('<path d="M4.5 7h15M7.5 12h9M10.5 17h3"/>'), // (the references' tools, App.refTools)
  sortChanged: svg('<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>'), // (sorted by: last changed)
  sortName: svg('<path d="M3.5 10.5 6.5 3.5l3 7M4.6 8h3.8M3.8 14h5.4l-5.4 6.5h5.4"/><path d="M17 4v16M13.5 16.5 17 20l3.5-3.5"/>'), // (by name, A to Z)
  foldAll: svg('<path d="m8 4 4 4 4-4M8 20l4-4 4 4M5 12h14"/>'), // (fold all: arrows in to a line)
  openAll: svg('<path d="m8 9 4-4 4 4M8 15l4 4 4-4"/>'), // (open all: arrows out)
  cmd: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="m7.5 10 2.5 2-2.5 2M12 15h4.5"/>'), // the command list
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  home: svg('<path d="M3.5 11.2 12 4.5l8.5 6.7"/><path d="M6 9.6v9.9h12V9.6"/><path d="M10 19.5v-5h4v5"/>'),
  back: svg('<path d="M19 12H5M11 18l-6-6 6-6"/>'),
  forward: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  // window buttons (the app draws its own title bar on Windows)
  winMin: svg('<path d="M6 12h12"/>', ' stroke-width="1.3"'),
  winMax: svg('<rect x="6.5" y="6.5" width="11" height="11" rx="1.2"/>', ' stroke-width="1.3"'),
  winRestore: svg('<rect x="6.5" y="8.5" width="9" height="9" rx="1.2"/><path d="M9 8.5V7.2c0-.7.5-1.2 1.2-1.2h6.6c.7 0 1.2.5 1.2 1.2v6.6c0 .7-.5 1.2-1.2 1.2h-1.3"/>', ' stroke-width="1.3"'),
  winClose: svg('<path d="M7 7l10 10M17 7 7 17"/>', ' stroke-width="1.3"'),
  plus: svg('<path d="M12 6v12M6 12h12"/>', ' stroke-width="1.5"'),
  // the phone's "+" (#addnote): the plus in the logo's pen line (a hand's slight curves, round ends)
  // with the red spark at its upper tip (app.css .fab-spark)
  addNote: svg('<path d="M11.7 7.1c.25 3.7.05 7.6.15 11.6M5.6 12.95c4.2-.35 8.2-.15 12.2-.4"/><path class="fab-spark" d="M17.9 2.3Q17.9 6.1 21.7 6.1Q17.9 6.1 17.9 9.9Q17.9 6.1 14.1 6.1Q17.9 6.1 17.9 2.3Z"/>'),
  // the app's icon (ui/brand/, his "scribble to spark", Oct 29 2026), in the look's colours (BRAND.icon)
  logo: '<svg class="logo" viewBox="0 0 1024 1024" aria-hidden="true"><use href="brand/icon-in.svg#s"/></svg>',
  // the sidebar's strip (narrow windows, the phone's menu): the icon with the name beside it (a row has room)
  brand: '<span class="brand-mark" aria-label="thinky" role="img"><svg class="logo" viewBox="0 0 1024 1024" aria-hidden="true"><use href="brand/icon-in.svg#s"/></svg>'
    + '<svg class="wordmark" viewBox="0 0 207 91" aria-hidden="true"><use href="brand/wordmark.svg#m"/></svg></span>',
  outdent: svg('<path d="M20 6H10M20 12h-7M20 18H10M7 9l-3 3 3 3"/>'),
  indent: svg('<path d="M20 6H10M20 12h-7M20 18H10M4 9l3 3-3 3"/>'),
  up: svg('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  down: svg('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  check: svg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8.5 12 2.5 2.5 4.5-5"/>'),
  done: svg('<path d="M6 9l6 6 6-6"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
  newline: svg('<path d="M19 5v6a3 3 0 0 1-3 3H6"/><path d="m9 10-4 4 4 4"/>'),
  date: svg('<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h3"/>'),
  image: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5.5-5.5 4 4 2.5-2.5 4.5 4.5"/>'),
  bold: svg('<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>', ' stroke-width="2.2"'),
  italic: svg('<path d="M10.5 5H18M6 19h7.5M14.5 5l-5 14"/>', ' stroke-width="2.2"'),
  link: svg('<path d="M7 5H4v14h3M10.5 5h-3v14h3M17 5h3v14h-3M13.5 5h3v14h-3"/>', ' stroke-width="2"'),
  tag: svg('<path d="M9.5 4 7.5 20M16.5 4l-2 16M5 9h15M4 15h15"/>', ' stroke-width="2"'),
  mark: svg('<path d="m15 4 5 5-9 9H6v-5z"/><path d="M4 21h16"/>'),
  // the optional AI features (Build 51): a four-point sparkle and a small one (Polish note), an eye
  // (Changes), round arrows (Retry), a back arrow (Undo)
  polish: svg('<path d="M10 4c.5 3.5 2.5 5.5 6 6-3.5.5-5.5 2.5-6 6-.5-3.5-2.5-5.5-6-6 3.5-.5 5.5-2.5 6-6z"/><path d="M18 14.5c.2 1.4 1 2.2 2.5 2.5-1.5.3-2.3 1.1-2.5 2.5-.2-1.4-1-2.2-2.5-2.5 1.5-.3 2.3-1.1 2.5-2.5z"/>'),
  tick: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  eye: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.6"/>'),
  retry: svg('<path d="M19.5 11A7.6 7.6 0 0 0 5 8.5M4.5 4.5v4h4"/><path d="M4.5 13A7.6 7.6 0 0 0 19 15.5M19.5 19.5v-4h-4"/>'),
  undoArrow: svg('<path d="M9 14 4.5 9.5 9 5"/><path d="M4.5 9.5h10a5 5 0 0 1 0 10h-2"/>'),
  heading: svg('<path d="M6 4v16M18 4v16M6 12h12"/>'),
  slash: svg('<path d="M15.5 4 8.5 20"/>', ' stroke-width="2.2"'),
  more: svg('<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>'),
  star: svg('<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>'),
  // a page's favourite button: the logo's four-point spark (an outline; filled in --spark when on)
  fav: svg('<path d="M12 3.2Q12 12 20.8 12Q12 12 12 20.8Q12 12 3.2 12Q12 12 12 3.2Z"/>'),
  side: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9.5 4.5v15"/>'),
  shuffle: svg('<path d="M4 7h3.5c4 0 5 10 9 10H20M17 14l3 3-3 3M4 17h3.5c1.5 0 2.5-1.4 3.4-3M20 7h-3.5c-1.5 0-2.5 1.4-3.4 3M17 4l3 3-3 3"/>'),
  replace: svg('<path d="M4 8h11.5M12 4.5 15.5 8 12 11.5M20 16H8.5M12 12.5 8.5 16l3.5 3.5"/>'),
  palette: svg('<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.1-1.6-1.1-2.8 0-1 .8-1.6 1.8-1.6h2.2a3.8 3.8 0 0 0 3.8-3.8c0-4-3.8-7.1-8.5-7.1z"/><circle cx="7.6" cy="11.2" r="1.1"/><circle cx="10" cy="7.5" r="1.1"/><circle cx="14.4" cy="7.5" r="1.1"/>'),
};

/** The "/" list's icons, by what each row does (popups.js SLASH's ids; Build 44, he said go: every row
 *  looked the same, so the list was slow to scan). Drawn like the rest (`svg`); a heading's level and a
 *  priority's letter are the letters themselves (`t`: a small badge, app.css .ac-ic). The phone toolbar's
 *  icons are used where it has one for the same thing. */
const box = '<rect x="4" y="4" width="16" height="16" rx="3"/>';
const cal = '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>';
const frame = '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/>';
export const SLASH_ICON = {
  TODO: svg(box), DOING: svg(box + '<path d="M8.5 12h7"/>'), LATER: svg(box + '<path d="M12 8.5V12l2.5 1.5"/>'), NOW: svg(box + '<circle cx="12" cy="12" r="2" fill="currentColor"/>'),
  WAITING: svg(box + '<path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>', ' stroke-width="2.4"'), DONE: ICON.check, CANCELED: svg(box + '<path d="m9 9 6 6M15 9l-6 6"/>'),
  polish: ICON.polish, picture: ICON.polish, sched: svg('<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>'), deadline: svg('<path d="M6 21V4.5M6 5h12l-3 4 3 4H6"/>'), date: ICON.date,
  today: svg(cal + '<circle cx="12" cy="15" r="1.4" fill="currentColor"/>'), tomorrow: svg(cal + '<path d="M9 15h6M13 13l2 2-2 2"/>'), yesterday: svg(cal + '<path d="M15 15H9M11 13l-2 2 2 2"/>'),
  time: svg('<circle cx="12" cy="12" r="5.5"/><path d="M12 9.5V12l1.8 1.2M9.6 7 10.2 3.5h3.6l.6 3.5M9.6 17l.6 3.5h3.6l.6-3.5"/>'),
  link: ICON.link, blockref: svg('<path d="M8 4.5c-3 4.5-3 10.5 0 15M11.5 7.5c-1.6 2.8-1.6 6.2 0 9M16 4.5c3 4.5 3 10.5 0 15M12.5 7.5c1.6 2.8 1.6 6.2 0 9"/>'),
  weblink: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  tag: ICON.tag, template: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  image: ICON.image, imagelink: svg(frame + '<path d="M9.5 14.5l5-5M10.5 9.5h4v4"/>'),
  upload: svg('<path d="M19 11.5l-7 7a4.2 4.2 0 0 1-6-6L13.5 5a2.8 2.8 0 0 1 4 4L10 16.5a1.4 1.4 0 0 1-2-2L14.5 8"/>'),
  bold: ICON.bold, italic: ICON.italic, mark: ICON.mark,
  strike: svg('<path d="M4.5 12h15M16 8c-.5-1.8-2-3-4-3-2.3 0-4 1.2-4 3 0 .8.3 1.4.8 2M8 16c.5 1.8 2 3 4 3 2.3 0 4-1.2 4-3 0-.4-.1-.7-.2-1"/>'),
  underline: svg('<path d="M7 4.5V11a5 5 0 0 0 10 0V4.5M6 20h12"/>'),
  code: svg('<path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5"/>'), codeblock: svg(frame + '<path d="m9.5 9.5-2.5 2.5 2.5 2.5M14.5 9.5l2.5 2.5-2.5 2.5"/>'),
  math: svg('<path d="M17 6.5V4.5H7l5.5 7.5L7 19.5h10v-2"/>'),
  h1: { t: 'H1' }, h2: { t: 'H2' }, h3: { t: 'H3' }, h4: { t: 'H4' }, h5: { t: 'H5' }, h6: { t: 'H6' },
  numlist: svg('<path d="M10.5 6.5H20M10.5 12H20M10.5 17.5H20M4.5 5.6 6 4.8V9M4.3 15.2c.4-.9 2.4-.9 2.4.3 0 .9-1.4 1.6-2.4 3h2.6"/>'),
  numkids: svg('<path d="M5 4.5V12a2 2 0 0 0 2 2h2.5M12.5 9.5H20M12.5 14H20M12.5 18.5H20"/>'),
  pa: { t: 'A', b: 1 }, pb: { t: 'B', b: 1 }, pc: { t: 'C', b: 1 },
};


/** Animations are on unless the system asks for less motion or Settings → Look turned them off
 * (html[data-motion="off"], boot.js before the first paint). */
/** Build 41 (he asked: one feel for everything that opens and closes): opening settles gently without
 *  feeling abrupt; closing moves softly back into its button. skins.css has the same numbers. */
export let OPEN_MS = 400, CLOSE_MS = 250, EASE = 'cubic-bezier(.27, 1.06, .18, 1)', CLOSE_EASE = 'cubic-bezier(.34, .8, .34, 1)';
/** Build 62 (he asked, Nov 27: "Anything that is drastic, sudden, or jittery is unrelaxing. I want the
 *  experience to be relaxing and pleasurable."): things that slide open or shut in the page (notes,
 *  references, days, the filter bar, the quiet days) take a little longer, and start and end gently
 *  (ease in and out), instead of the quick start of EASE. 0.5 s open, 0.4 s shut since
 *  Dec 26 (he asked for Starling's pace in every look; Dew keeps 0.34 and 0.28). */
export let SLIDE_OPEN_MS = 500, SLIDE_CLOSE_MS = 400, SLIDE_EASE = 'cubic-bezier(.5, .05, .15, .95)';
/** A look can move in its own time (skins.css --open-ms, --slide-ease…): read when the look shows
 *  (App.showSkin), so what the script moves and what app.css moves keep the same times. */
export function wearMotion() {
  const cs = getComputedStyle(document.documentElement), ms = (k) => Math.round(parseFloat(cs.getPropertyValue(k)) * 1000), ease = (k) => cs.getPropertyValue(k).trim();
  if (!ms('--open-ms')) return; // (the styles aren't there: as they were)
  [OPEN_MS, CLOSE_MS, SLIDE_OPEN_MS, SLIDE_CLOSE_MS] = ['--open-ms', '--close-ms', '--slide-ms', '--shut-ms'].map(ms);
  [EASE, CLOSE_EASE, SLIDE_EASE] = ['--open-ease', '--close-ease', '--slide-ease'].map(ease);
}
/** The panes that have a light, and whether it is on its way. */
const lights = new Map();
/** Where a page's light sits (--sky-from, --sky-to, --sky-h): from after its name, or above a long one, to the right end
 *  of the words' column, short of the page's buttons (on a phone, of the top bar's). None on a screen that is a list (a
 *  title of its own, no note under it). Measured again when the pane changes size. Returns where the light rests (--sky-x). */
function room(el) {
  const all = el.getBoundingClientRect(), zoom = all.width / el.offsetWidth || 1, name = el.querySelector('.page-title'), row = name?.closest('.title-row, .day-head'), words = document.createRange();
  if (name) words.selectNodeContents(name);
  // (while the sidebar slides the page is still on its way, and the left side reaches back under it: measured as it will be, App.slide)
  const pull = el.id === 'main' ? parseFloat(getComputedStyle(el).getPropertyValue('--pull')) || 0 : 0, box = new DOMRect(all.x + pull, all.y + (/** @type {any} */ (el).letOut || 0), all.width - pull, all.height); // (and as Find's bar comes and goes, find.js still)
  const { m41, m42 } = new DOMMatrix(getComputedStyle(el.firstElementChild ?? el).transform), still = (/** @type {Element | Range} */ e) => { const r = e.getBoundingClientRect(); return new DOMRect(r.x - m41 * zoom, r.y - m42 * zoom, r.width, r.height); };
  const b = still(words), at = row && still(row), left = (/** @type {Element} */ e) => e.getBoundingClientRect().left;
  if (!row || !b.width) { el.style.setProperty('--sky-h', '0px'); return 55; }
  const icons = [...row.querySelectorAll('button')].map((e) => still(e).left).filter((x) => x > b.left), bar = [...document.querySelectorAll('#topbar button')].filter((e) => /** @type {HTMLElement} */ (e).offsetWidth);
  const top = box.top + ((parseFloat(getComputedStyle(el, '::before').top) || 0) - el.scrollTop) * zoom, wide = 460 * zoom;
  let to = Math.min(at.right, ...icons.map((x) => x - 24)), from = b.right + 16;
  const beside = to - from >= 180 * zoom;
  if (!beside) {
    // (above the name: on a phone that is the top bar, between its buttons)
    const mid = box.left + box.width / 2;
    to = Math.min(at.right, ...bar.map(left).filter((x) => x > mid).map((x) => x - 12));
    from = Math.max(b.left, ...bar.map((e) => e.getBoundingClientRect().right).filter((x) => x < mid).map((x) => x + 12));
  }
  from = Math.max(from, to - wide);
  const foot = beside ? b.bottom + 14 : at.top - 2, tall = foot - top; // (whole or not at all: too thin a strip looks torn)
  for (const [k, v] of Object.entries({ from: from - box.left, to: to - box.left, h: tall < 40 * zoom ? 0 : Math.min(200 * zoom, tall) })) el.style.setProperty(`--sky-${k}`, `${Math.round(v / zoom)}px`);
  return Math.round((1.5 - (to - 16 * zoom - box.left) / box.width) * 1000) / 10; // (its front is three quarters along a tile two panes wide)
}
const watch = new ResizeObserver((all) => all.forEach((e) => { const el = /** @type {HTMLElement} */ (e.target); el.style.setProperty('--sky-x', String(room(el))); }));
/** The light at the top of a page, in a look that has one (skins.css --sky, --arrive-ms): it runs once across the dots
 *  and rests with its warm end at the right of the words' column. */
function light(el) {
  const cs = getComputedStyle(document.documentElement), ms = parseFloat(cs.getPropertyValue('--arrive-ms')) * 1000, running = lights.get(el);
  for (const e of lights.keys()) if (!e.isConnected) { lights.delete(e); watch.unobserve(e); }
  lights.set(el, !!ms && running);
  if (!ms) { watch.unobserve(el); el.style.removeProperty('--sky-x'); return; } // (no light in this look)
  const seen = el.style.getPropertyValue('--sky-x'), rest = room(el);
  watch.observe(el);
  el.style.setProperty('--sky-x', String(rest));
  if (running || !motionOn()) return; // (one is on its way: it lands, then drifts to this page's place, below)
  const run = (from, to, at, time) => {
    lights.set(el, true);
    el.animate({ backgroundPosition: [`${from}% 0`, `${to}% 0`] }, { duration: time, easing: cs.getPropertyValue('--arrive-ease').trim(), pseudoElement: '::before' }).finished.catch(() => {}).then(() => {
      if (!lights.has(el)) return;
      lights.set(el, false);
      const now = +el.style.getPropertyValue('--sky-x');
      if (now && now !== at && motionOn()) run(at, now, now, ms / 2);
    });
  };
  // (the band repeats every two pane widths, 200%: from where it rests it runs on, off the right edge, and in again
  // from the left; on a pane's first page there is none yet, 155 = just off the left edge)
  run(seen || 155, seen ? rest - 200 : rest, rest, ms);
}
/** Another look is on: its light, if it has one, in every pane. */
export const relight = () => { for (const el of [...lights.keys()]) if (el.isConnected) light(el); };
/** A page has opened: its light runs, and its name comes into focus (--title-ms). */
export function arrive(el) {
  light(el);
  const ms = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--title-ms')) * 1000;
  if (ms && motionOn()) el.querySelector('.page-title')?.animate([{ opacity: 0, filter: 'blur(7px)', transform: 'translateY(8px)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }], { duration: ms, easing: EASE });
}
/** A box was ticked at (x, y): in a look with --ring-ms, a soft ring opens round it once. */
export function ring(x, y) {
  const ms = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ring-ms')) * 1000;
  if (!ms || !motionOn()) return;
  const r = h('i', 'tick-ring');
  r.style.left = `${x}px`; r.style.top = `${y}px`;
  document.body.append(r);
  r.animate([{ opacity: 0, transform: 'scale(.35)' }, { opacity: .55, offset: .3 }, { opacity: 0, transform: 'scale(1)' }], { duration: ms, easing: SLIDE_EASE }).finished.finally(() => r.remove());
}
/** el (fixed on screen) opens out of a spot of it (from: {x, y, w, h} in el's own box, a corner) and grows
 *  to its whole size, its shadow too; back = it folds back into that spot. One movement, no fading
 *  until the very end of folding back (so a pop-up's copy of its button's icon sits exactly on the
 *  button from the first frame). Returns the Animation (null when animations are off). */
export function grow(el, from, back = false, slow = false) {
  const glass = !slow && liquidOn();
  if (glass && (motionOn() ? !whole() : !back)) return pour(el, from, back); // (a glass look; with less motion only its joined shape, at once)
  if (glass) { still(el); el.classList.remove('lq-own'); } // (used again, or open already)
  if (!motionOn() || !el?.animate) return null;
  if (glass) return leap(el, from, back); // (a phone)
  const W = el.offsetWidth, H = el.offsetHeight;
  const r = Math.min(9, from.w / 2, from.h / 2);
  const small = `inset(${from.y}px ${Math.max(0, W - from.x - from.w)}px ${Math.max(0, H - from.y - from.h)}px ${from.x}px round ${r}px)`;
  const big = 'inset(-32px -32px -56px -32px round 22px)'; // (the shadow too: nothing of it appears at the end)
  const frames = back
    ? [{ clipPath: el.now?.clipPath ?? big, opacity: 1 }, { clipPath: small, opacity: 1, offset: 0.85 }, { clipPath: small, opacity: 0 }]
    // (outlineOffset: drawn by the page itself, not handed to the graphics side, where a press went through what
    // already showed until the whole movement had ended: 0.4 s, Dec 26. It has no outline, so nothing is drawn)
    : [{ clipPath: small, outlineOffset: '0px' }, { clipPath: big, outlineOffset: '.01px' }];
  // (slow: in the slide times, to move together with something sliding: the quiet days' dates)
  const opts = slow
    ? { duration: back ? SLIDE_CLOSE_MS : SLIDE_OPEN_MS, easing: SLIDE_EASE }
    : { duration: back ? CLOSE_MS : OPEN_MS, easing: back ? CLOSE_EASE : EASE };
  const a = el.animate(frames, opts);
  if (!back) { a.finished.then(() => { el.style.clipPath = ''; }, () => {}); growing(el, a); }
  return a;
}
/** Marks a pop-up while it opens (a), so that one closed meanwhile starts from the size it has (fadeAway). */
export function growing(el, a) {
  el.dataset.growing = ''; el.growing = a;
  a.finished.catch(() => {}).then(() => { if (el.growing === a) delete el.dataset.growing; });
}
/** A press (pointerdown) closed something lying over its button: the click this press makes, if it makes
 *  one, isn't passed on (it would open it again). Unlike waiting a while for a click, nothing is left
 *  to eat a later press's click when this one makes none (the press began on what closed). */
export function eatThisClick() {
  const eat = (c) => { c.preventDefault(); c.stopPropagation(); };
  document.addEventListener('click', eat, { capture: true, once: true });
  const stop = () => setTimeout(() => document.removeEventListener('click', eat, true), 60);
  document.addEventListener('pointerup', stop, { capture: true, once: true });
  setTimeout(() => document.removeEventListener('click', eat, true), 1500); // (whatever happens)
}
/** Android: a phone's keyboard makes the page shorter, in one step, and it did so while search or a dialog was still opening:
 *  the opening stuttered (he saw it, Dec 30). While a box to write in there has the focus and all of its window stays above the
 *  keyboard, nothing has to move: Android is told how far down the window can reach, and lets the keyboard lie over the page
 *  behind (MainActivity.kt `keepTo`). Told as it takes the focus: that is before Android knows of the keyboard. */
export function keepAbove() {
  if (!window.LeanKeyboard) return;
  window.LeanKeyboard.over(0); // (the page may have been loaded again)
  let win = null, said = 0, late = 0;
  const say = () => {
    const list = /** @type {HTMLElement} */ (win?.querySelector('.results, .pp-list')); // (it may still grow to its full height)
    const y = win?.isConnected ? win.offsetTop + win.offsetHeight + (list ? Math.max(0, parseFloat(getComputedStyle(list).maxHeight) - list.offsetHeight || 0) : 0) : 0; // (not its place on the screen: it is still small)
    if (y !== said) window.LeanKeyboard.over(Math.ceil((said = y) * devicePixelRatio));
  };
  const now = (el) => { clearTimeout(late); if (el !== win) { grows.disconnect(); win = el; if (el) grows.observe(el); } say(); };
  const grows = new ResizeObserver(() => { if (win?.offsetHeight) say(); else later(); }); // (closed: the keyboard is still there for a moment)
  const later = () => { clearTimeout(late); late = setTimeout(() => now(null), 500); }; // (once the keyboard is gone, or it would push the page up as it goes)
  document.addEventListener('focusin', (e) => {
    const el = /** @type {HTMLElement} */ (e.target), w = el.closest('.modal, .search-box');
    if (w || el.matches('input, textarea')) now(w); else later(); // (a note, say: its toolbar belongs above the keyboard at once)
  });
  document.addEventListener('focusout', (e) => { if (!e.relatedTarget) later(); });
  addEventListener('resize', () => { said = NaN; say(); }); // (the phone was turned: Android looks again)
}
/** Where in el's box the spot r (a rectangle on screen) is. */
export const spotIn = (el, r) => { const b = el.getBoundingClientRect(); return { x: r.left - b.left, y: r.top - b.top, w: r.width || 1, h: r.height || 1 }; };

export const motionOn = () => document.documentElement.dataset.motion !== 'off' && !matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Dec 21 (he asked for movement with "an organic natural feel", like the Claude app on the iPad; the
 *  Appllama app-design skill and Apple's "Animate with springs", WWDC23, say the same): what a finger
 *  lets go of, and a slide turned back part way, finish with a spring. A spring can start at any speed
 *  (the finger's, or the slide's own), so the movement carries on from where it is instead of stopping
 *  dead or jumping, and it comes to rest gradually. No bounce (damping 1): nothing overshoots.
 *  SPRING_S is how quickly it gets there (Apple's "response"; the skill's 400 ms "settle"). */
export const SPRING_S = 0.42;
/** Simulates the spring from 0 to 1, starting at speed v0 (in "whole distances per second": a finger
 *  moving 300 px/s over a 100 px distance is 3), in steps of 1/60 s. step(x, v) sees each step. */
function springSteps(v0, step, { s: S, z } = { s: SPRING_S, z: 1 }) {
  const k = (2 * Math.PI / S) ** 2, c = 4 * Math.PI * z / S; // (stiffness and damping, mass 1)
  let x = 0, v = Math.max(-200, Math.min(200, v0 || 0)), t = 0; // (a fold turned back very early has only a few px to go back: many times its distance a second)
  step(0, v);
  for (let n = 0; n < 60; n++) { // (at most a second)
    for (let s = 0; s < 8; s++) { const a = -k * (x - 1) - c * v; v += a / 480; x += v / 480; } // (8 small steps per frame: steady)
    t += 1 / 60;
    if (Math.abs(1 - x) < 0.002 && Math.abs(v) < 0.05) break;
    step(x, v);
  }
  return t;
}
/** linear() easing (Chrome 113+: WebView2 and the phone's WebView) can draw any curve, a spring too. */
const LINEAR_OK = typeof CSS !== 'undefined' && !!CSS.supports?.('transition-timing-function', 'linear(0, 1)');
/** The spring as a Web Animations timing, for a movement that starts at speed v0 (as springSteps).
 *  Where linear() can't be drawn: the gentle slide curve and times instead (fallback). path: how far along it is, step by
 *  step, for what must know how far past either end it goes (slideRowList).
 *  @returns {{ easing: string, duration: number, path?: number[] }} */
export function springEase(v0 = 0, fallback = { easing: SLIDE_EASE, duration: SLIDE_OPEN_MS }, spring = undefined) {
  if (!LINEAR_OK) return fallback;
  const xs = [];
  const t = springSteps(v0, (x) => xs.push(x), spring);
  // (it is called at rest 0.2% short of its end, 1.3 px for a day as tall as the screen: spread over the last steps, not left to one, Dec 26)
  const left = 1 - xs.at(-1), last = Math.min(12, xs.length - 1);
  for (let k = 1; k <= last; k++) xs[xs.length - 1 - last + k] += left * k / (last + 1);
  xs.push(1);
  return { easing: `linear(${xs.map((x) => +x.toFixed(4)).join(', ')})`, duration: Math.round(t * 1000), path: xs };
}
/** A movement's timing as it is; in a glass look, a slow spring that goes a little past the end and settles (px: how
 *  far it goes, so the bounce stays small: liquid.js softFor). For what opens, arrives or moves; what shuts keeps its own.
 *  v0: its speed as it starts, when it is turned back part way (as springEase; then every look gets a spring). */
export const lively = (timing, px = 0, longer = 1, v0 = 0) => {
  if (!liquidOn()) return v0 ? springEase(v0, timing) : timing;
  const soft = softFor(px);
  return springEase(v0, timing, { s: soft.s * (1 + longer) / 2, z: soft.z }); // (half of longer, slide's: a spring is the slower one already, and springSteps stops at a second)
};
/** A spring driven frame by frame, for what follows a finger and must be catchable again mid-way (the
 *  phone's menu): from `from` to `to` (any unit) at speed v (units per second); frame(x) draws each step,
 *  with its speed there, done() at rest. Returns { stop(), x, v } (x and v as they are now, for a finger catching it). */
export function springTo(from, to, v, frame, done = () => {}, { s: S, z } = { s: SPRING_S, z: 1 }) {
  const k = (2 * Math.PI / S) ** 2, c = 4 * Math.PI * z / S; // (z below 1: it goes a little too far and comes back; the glass looks)
  const s = { x: from, v: v || 0, id: 0, stop() { cancelAnimationFrame(s.id); s.id = -1; } };
  if (!motionOn() || Math.abs(to - from) < 0.5 && Math.abs(s.v) < 20) { s.x = to; s.v = 0; s.id = -1; frame(to); queueMicrotask(done); return s; } // (done after the caller has s)
  let last = performance.now();
  const tick = (now) => {
    if (s.id === -1) return;
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)) / 8; last = now; // (the first frame's time can be before `last`)
    for (let n = 0; n < 8; n++) { const a = -k * (s.x - to) - c * s.v; s.v += a * dt; s.x += s.v * dt; }
    if (Math.abs(s.x - to) < 0.4 && Math.abs(s.v) < 8) { s.x = to; s.v = 0; frame(to); done(); return; }
    frame(s.x, s.v);
    if (s.id !== -1) s.id = requestAnimationFrame(tick); // (frame may have stopped it)
  };
  s.id = requestAnimationFrame(tick);
  return s;
}
/** Animations still running, read at this moment and 16 ms earlier (each put back where it was): what
 *  read(el) gives for each animated element now and then, so a new movement can take over from where
 *  they are, at their speed. null when none is running. */
function inMotion(anims, read) {
  const run = (anims ?? []).filter((a) => a?.playState === 'running' && a.effect?.target);
  if (!run.length) return null;
  const now = new Map(), was = new Map();
  for (const a of run) now.set(a.effect.target, read(a.effect.target));
  const ts = run.map((a) => Number(a.currentTime) || 0);
  run.forEach((a, n) => { a.currentTime = Math.max(0, ts[n] - 16); });
  for (const a of run) was.set(a.effect.target, read(a.effect.target));
  run.forEach((a, n) => { a.currentTime = ts[n]; });
  return { now, was, dt: 0.016 };
}
/** Rows still sliding open or shut (slideRowList's Animations): each row's height now, and how fast the
 *  block of them grows (v, px per second; negative: shrinking). For slideRowList's `from`. */
export function rowsInMotion(anims) {
  const m = inMotion(anims, (el) => parseFloat(getComputedStyle(el).height) || 0);
  if (!m) return null;
  let a = 0, b = 0;
  for (const [el, y] of m.now) { a += y; b += m.was.get(el) ?? y; }
  return { heights: m.now, v: (a - b) / m.dt };
}

/** Which way a fold arrow (its ::before) points, in degrees: 0 down (open), -90 to the right (folded), or on its way. */
const angleOf = (arrow) => { const m = new DOMMatrix(getComputedStyle(arrow, '::before').transform); return Math.atan2(m.b, m.a) * 180 / Math.PI; };
/** Where a fold arrow is, and how fast it turns (degrees a second): read before its row is drawn again, for turnArrow. */
export function arrowNow(arrow) {
  const m = inMotion([arrow.turning], angleOf), at = m ? m.now.get(arrow) : angleOf(arrow);
  return { at, v: m ? (at - m.was.get(arrow)) / m.dt : 0 };
}
/** A note's fold arrow turns along with its notes. (Its row is drawn again as it folds, so a transition in app.css has
 *  nothing to start from, and the arrow snapped round in one frame in every look but the glass ones, Dec 26.) from: arrowNow
 *  of the arrow it takes over from; one turned back part way goes on from where it was, at its speed. */
export function turnArrow(arrow, from) {
  if (!motionOn() || !arrow?.animate) return;
  const to = angleOf(arrow), way = to - from.at;
  if (Math.abs(way) < 1) return;
  const timing = lively({ duration: to && !liquidOn() ? SLIDE_CLOSE_MS : SLIDE_OPEN_MS, easing: SLIDE_EASE }, 90, 1, from.v / way);
  arrow.turning = arrow.animate([{ transform: `rotate(${from.at}deg)` }, { transform: `rotate(${to}deg)` }], { duration: timing.duration, easing: timing.easing, pseudoElement: '::before' });
}

/** The parts of a box around its words that a slide grows from nothing, or shrinks to nothing. */
const BOX_EDGES = ['marginTop', 'marginBottom', 'paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'];

/** Build 62 (his notes of Nov 26: "all opening and closing should have some kind of animation or
 *  transition"): el slides open or shut, top to bottom, gently (SLIDE_OPEN_MS, SLIDE_CLOSE_MS, SLIDE_EASE).
 *  set(shut) puts el in its open (false) or shut (true) state at once; it must be safe to call more than
 *  once. Opening: set(false), then el grows from its old height to its new one. Shutting: el is measured
 *  shut, shown open again while it shrinks to that height, then set(true) at the end. While it slides,
 *  el.sliding is true (code that hides or shows el leaves it alone then). seen: only the part of el that
 *  the screen shows moves, the rest below it comes or goes at once, unseen: a day of 60 notes slid its
 *  whole length in the same 0.3 s, so it flew past the screen in 0.1 s (Dec 26); and the longer el is, the
 *  slightly longer it takes (he asked, Dec 26). Returns the Animation, or null
 *  when animations are off (then set(shut) has simply been done). */
/** An element's exact height in CSS pixels, with its fraction (offsetHeight rounds to a whole pixel, and over
 *  several groups opening at once those half pixels added up to a small jump at the start, Nov 27); 0 when hidden. */
export const heightOf = (el) => {
  if (!el.getClientRects().length) return 0; // (hidden: takes no room)
  const h = parseFloat(getComputedStyle(el).height); // (everything is border-box, so this is the whole box)
  return Number.isFinite(h) ? h : el.offsetHeight;
};
/** Where what comes after el starts on the screen: the top of the next box shown after it, beside it in
 *  its parent or further up the page; null when nothing comes after it. */
function nextTop(el) {
  for (let e = el; e?.parentElement && e !== document.body; e = e.parentElement) { // el, then its parents
    for (let n = e.nextElementSibling; n; n = n.nextElementSibling) { // what comes after it there
      if (!n.getClientRects().length) continue; // (hidden: takes no room)
      const pos = getComputedStyle(n).position;
      if (pos === 'absolute' || pos === 'fixed') continue; // (laid over the page: nothing pushes it)
      return n.getBoundingClientRect().top;
    }
  }
  return null;
}
/** How much of el's foot openRest still hides. */
const hidden = (el) => +(getComputedStyle(el).clipPath.match(/ ([\d.]+)px\)$/)?.[1] ?? 0);
/** A long el, opening by a (slide's `seen`), is scrolled before its rest is there. It takes its whole height at once, or
 *  what follows it showed, then jumped far down; what the screen shows of it goes on opening from where it is, as fast, all
 *  the way to its end, and what follows it moves along. */
function openRest(el, a) {
  const m = inMotion([a], heightOf), root = document.documentElement, z = el.getBoundingClientRect().height / heightOf(el) || 1; // (z: the text size zooms the notes, so a rect is z times their pixels)
  if (!m) return;
  const y = m.now.get(el), v = (y - m.was.get(el)) / m.dt; // (px per second)
  el.style.contentVisibility = 'visible'; // (mostly hidden, it counts as far off, app.css .far, and was left undrawn: an empty screen)
  root.classList.add('slide-rest'); // (again: another day that opened meanwhile takes it off when it ends)
  a.finish();
  const gap = heightOf(el) - y, next = [];
  for (let n = el.nextElementSibling; n && n.getBoundingClientRect().top - gap * z < innerHeight * 3; n = n.nextElementSibling) next.push(n);
  const duration = Math.min(2500, Math.max(SLIDE_OPEN_MS, 1000 * gap / Math.max(1500, v)));
  /** @type {KeyframeAnimationOptions} */
  const t = { duration, easing: `cubic-bezier(.4, ${(0.4 * Math.min(1, v * duration / 1000 / (gap || 1))).toFixed(3)}, .5, 1)`, fill: 'backwards' }; // (begun by a finger, its first frame can come before its start)
  el.restAnims = [el.animate({ clipPath: [`inset(-99px -99px ${gap}px)`, 'inset(-99px -99px 0px)'] }, t), ...next.map((n) => n.animate({ transform: [`translateY(${-gap}px)`, 'none'] }, t))];
  // scrolled past what is open: the rest hurries, so the screen isn't empty for long
  const hurry = () => { if (el.getBoundingClientRect().bottom - hidden(el) * z < 0) for (const r of el.restAnims) r.updatePlaybackRate(4); };
  addEventListener('scroll', hurry, { passive: true, capture: true });
  const done = () => { el.style.contentVisibility = ''; root.classList.remove('slide-rest'); removeEventListener('scroll', hurry, { capture: true }); };
  el.restAnims[0].finished.then(done, done);
}
/** Dec 12 (his note of Dec 2: the references' main box opening and closing "is jittery … I see sometimes on
 *  the text getting a disturbed"): while a slide sets el's height, the bottom margin of the last thing in it
 *  stays inside el; once the slide ends and the browser sizes el again, that margin reaches out through el's
 *  bottom edge (the browser joins a box's bottom margin with its last child's, "margin collapsing", only while
 *  the box's height is left to it), so what came after el moved down at once at the end (14 px under the
 *  references at a page's or a day's end), and up at once as a slide shut started. This is how much further
 *  down what follows el starts with el sized by the browser than with el's height set: added to the height
 *  the slide aims for, the slide ends (and starts) exactly where the page is. 0 when nothing follows el. */
function marginOut(el) {
  const cs = getComputedStyle(el);
  // (a box with room or a line at its bottom, or one laid out on its own, keeps its parts' margins in:
  // nothing to measure, and Fold all on many groups stays quick. A slide's own overflow clip doesn't: the
  // margin still reaches out through it, so overflow isn't asked here)
  if (parseFloat(cs.paddingBottom) || parseFloat(cs.borderBottomWidth) || cs.display !== 'block') return 0;
  const y = nextTop(el); // with el's height left to the browser (as it is now)
  if (y === null) return 0;
  const keep = el.style.height; // (el's own setting, put back below)
  el.style.height = `${heightOf(el)}px`; // the same height, but set
  const y1 = nextTop(el);
  el.style.height = keep;
  if (y1 === null) return 0;
  // (the screen counts a zoomed page's pixels bigger, Settings' text size: back to el's own pixels)
  const h = heightOf(el), z = h ? el.getBoundingClientRect().height / h || 1 : 1;
  return (y - y1) / z;
}
export function slide(el, shut, set, seen = false) {
  if (!el?.isConnected || !motionOn() || !el.animate) { set(shut); return null; }
  // Turned back while still sliding (Dec 21: it jumped to the end of the old slide first, then slid
  // back): where it is now and how fast it moves, so the new slide turns around from there (below)
  const back = inMotion([el.slideAnim], (e) => { const cs = getComputedStyle(e); const o = { opacity: cs.opacity, height: parseFloat(cs.height) || 0 }; for (const k of BOX_EDGES) o[k] = cs[k]; return o; });
  // (one still sliding ends now. Turned back, its own ending is skipped: the new slide below starts from
  // where it was and does its own ending; otherwise its ending sets everything as it should be)
  const old = el.slideAnim;
  if (back) el.slideAnim = null;
  old?.finish();
  const held = seen ? hidden(el) : 0; // (a long one scrolled while it opened, openRest: what of it isn't seen yet)
  for (const r of el.restAnims ?? []) r.finish();
  el.classList.add('slide-real'); // (its parts at their real heights while it slides: app.css "slide-real")
  const h0 = heightOf(el); // its height now
  let room = Infinity; // its height down to the screen's bottom edge (innerHeight too is read here, while el is laid out: read later, a long day started folding twice as late)
  if (seen) { const r = el.getBoundingClientRect(); room = (innerHeight - r.top) / (r.height / h0 || 1) + 2; }
  const m0 = h0 < 1 ? 0 : marginOut(el); // the margin that reaches out of it now (marginOut above)
  set(shut);
  const h1 = heightOf(el); // its height after
  const m1 = h1 < 1 ? 0 : marginOut(el); // and after
  if (shut) set(false); // (open again while it slides shut)
  const turned = back && Math.abs(h1 + (h1 < 1 ? 0 : m1) - back.now.get(el).height) >= 1; // (turned back: it moves even where h0 is h1)
  if (Math.abs(h1 - h0) < 1 && !turned) { if (shut) set(true); el.classList.remove('slide-real'); el.style.overflow = ''; el.sliding = false; return null; }
  el.style.overflow = 'visible clip'; // (what doesn't fit yet is cut off, not spilled over what's below. Not at its sides: a day's arrow, in the margin, went away while the day slid, and a second press missed it, Dec 26)
  el.sliding = true;
  // min-height 0 while it slides: a day in the Journals list has a minimum height (250 px, today's more),
  // which held its height there part way and then jumped the rest at the end (he saw it jitter, Nov 27).
  // Each height has the margin reaching out of it added (Dec 12, marginOut above): only empty margin is
  // added, cut off by the clip, so nothing shows in it, and what follows el doesn't jump at either end.
  let H0 = Math.max(0, h0 - held + m0), H1 = Math.max(0, h1 + m1);
  let longer = 1; // (times the usual time)
  let rest = false; // (some of it is below the screen: there at once when it has opened)
  if (seen) { // no taller than down to the screen's bottom edge, nor shorter than its other end
    const far = Math.max(0, Math.abs(H1 - H0) - 200); // (up to 200px, a few notes: the usual time)
    longer = 1 + 0.7 * far / (far + 900); // (a screen's height: about 1.3; 60 notes: 1.5; never over 1.7)
    const all = H1;
    if (shut) H0 = Math.min(H0, Math.max(H1, room)); else H1 = Math.min(H1, Math.max(back ? back.now.get(el).height : H0, room)); // (turned back: from where it is now)
    rest = H1 < all;
  }
  const from = { height: `${H0}px`, minHeight: '0px' }, to = { height: `${H1}px`, minHeight: '0px' };
  // Sliding from nothing, or to nothing (a filter bar, a hidden part): its space outside the height
  // (margins) and the padding and border inside it come and go with the slide too. Left out, they
  // appeared all at once when it started opening and went all at once when it finished closing: the
  // filter bar's 16px gap under it jumped, which he saw as a jitter (Nov 27).
  if (h0 < 1 || h1 < 1) {
    const cs = getComputedStyle(el); // (it is showing now: its own margins, padding and border)
    /** @type {Record<string, string | number>} */
    const full = {};
    /** @type {Record<string, string | number>} */
    const none = {};
    for (const k of BOX_EDGES) {
      full[k] = cs[k]; // e.g. marginBottom: '16px'
      none[k] = '0px'; // and nothing at the closed end
    }
    // In a column of things with a gap between them (flex or grid), the gap above it also comes and goes
    // at once (the To-dos filter's 8px jumped, Nov 27): at the closed end a margin of minus the gap
    // cancels it, so the gap opens with the slide too.
    const ps = el.parentElement && getComputedStyle(el.parentElement);
    const column = ps && (ps.display.includes('grid') || (ps.display.includes('flex') && ps.flexDirection.startsWith('column')));
    const gap = column ? parseFloat(ps.rowGap) || 0 : 0;
    let before = el.previousElementSibling; // (the gap is only there when something shows above it)
    while (before && !before.getClientRects().length) before = before.previousElementSibling;
    if (gap > 0 && before) none.marginTop = `${-gap}px`;
    // Dec 14 (CI found the Unlinked references ending their shut slide 2px off): while el is drawn, even
    // 0px tall, the top margin of its first part passes out through el's top edge and joins the margin
    // above el ("margin collapsing": the larger of the two counts, here 14px over the heading's 12px); a
    // hidden el lets the heading's own margin count alone. So what follows jumped by the difference as the
    // slide ended (or began, opening). Measure where what follows starts with el hidden and with el drawn
    // as the closed end, and let the closed end's bottom margin make up the difference.
    // (el.style only, never set(): set() may fill or load el's contents as it opens)
    const keep = el.style.cssText; // (el's own settings, put back below)
    el.style.display = 'none'; // el taking no room, as once shut (its height there was 0)
    const yHidden = nextTop(el);
    el.style.cssText = keep;
    Object.assign(el.style, { height: '0px', minHeight: '0px' }, none); // el as the closed end draws it
    const yZero = nextTop(el);
    el.style.cssText = keep;
    if (yHidden !== null && yZero !== null && Math.abs(yHidden - yZero) >= 0.5) {
      const z = el.getBoundingClientRect().height / (heightOf(el) || 1) || 1; // (a zoomed page: back to el's pixels)
      none.marginBottom = `${(yHidden - yZero) / z}px`; // (negative when the closed end drew it lower)
    }
    full.opacity = 1;
    none.opacity = 0;
    Object.assign(h0 < 1 ? from : to, none); // the closed end: no margins, padding, border or opacity
    Object.assign(h0 < 1 ? to : from, full); // the open end: its own
  }
  let timing = { duration: (shut ? SLIDE_CLOSE_MS : SLIDE_OPEN_MS) * longer, easing: SLIDE_EASE };
  if (!shut) timing = lively(timing, H1 - H0, longer);
  if (back) { // from exactly where the old slide was, carrying on at its speed, then turning (a spring)
    const now = back.now.get(el), was = back.was.get(el);
    const y1 = parseFloat(String(to.height)), dist = y1 - now.height;
    if (Math.abs(dist) < 1) { // (turned back almost at once: from where it is, the last pixel at once, not from the far end)
      from.height = `${now.height}px`;
      if ('opacity' in to) from.opacity = now.opacity;
      for (const k of BOX_EDGES) if (k in to) from[k] = now[k];
      timing = { duration: 1, easing: 'linear' };
    } else {
      // its margins, padding, border and fading as they are now, to their own at the end (opening:
      // as they are drawn once it's open; shutting: the closed end set above)
      const cs = getComputedStyle(el);
      from.height = `${now.height}px`;
      from.opacity = now.opacity;
      if (!('opacity' in to)) to.opacity = cs.opacity;
      for (const k of BOX_EDGES) { from[k] = now[k]; if (!(k in to)) to[k] = cs[k]; }
      timing = springEase((now.height - was.height) / back.dt / dist, timing);
    }
  }
  const a = el.animate([from, to], timing);
  el.slideAnim = a;
  el.slideShut = shut; // (which way it goes: resize() may take over an opening slide)
  // scrolled while the rest of it isn't there yet: openRest, above
  const evs = rest ? ['wheel', 'touchmove', 'keydown', 'scroll'] : [], whole = (e) => { if (e.key !== ' ' && e.key !== 'Enter') openRest(el, a); }; // (those two press the arrow again)
  for (const ev of evs) addEventListener(ev, whole, { passive: true, capture: true });
  if (rest) document.documentElement.classList.add('slide-rest'); // (app.css: scrolled meanwhile, the browser doesn't follow what moves here)
  const done = () => {
    for (const ev of evs) removeEventListener(ev, whole, { capture: true });
    if (rest && el.restAnims?.[0].playState !== 'running') document.documentElement.classList.remove('slide-rest');
    if (el.slideAnim !== a) return; // (another slide took over)
    el.slideAnim = null;
    el.sliding = false;
    el.style.overflow = '';
    el.classList.remove('slide-real');
    if (shut) set(true);
  };
  a.finished.then(done, done);
  return a;
}
/** The <details> boxes under root (Settings' What's new and each version in it, Advanced, "Or load it by
 *  hand") slide open and shut like everything else (he asked, Nov 27: "the what's new toggle should also
 *  slide. its doing a direct jump right now"): a click on a summary (or Enter or Space on it) opens or shuts
 *  its box with slide(), the box's own height moving from its summary alone to all of it. A box may have
 *  beforeOpen(), run as it opens, before it's measured (What's new puts "Loading…" in it then). One
 *  listener per root; with animations off, the browser's own open and shut, at once. */
export function smoothDetails(root) {
  if (!root || root.smoothDetails) return;
  root.smoothDetails = true;
  root.addEventListener('click', (e) => {
    const sum = e.target.closest?.('summary');
    const det = sum?.parentElement;
    if (!det || det.tagName !== 'DETAILS' || !root.contains(det) || e.target.closest('a')) return;
    if (!motionOn() || !det.animate) { if (!det.open) det.beforeOpen?.(); return; } // (the browser opens it)
    e.preventDefault(); // (not the browser's jump: the slide below)
    // (pressed again mid-slide: the other way, Dec 21)
    slide(det, det.sliding ? !det.slideShut : det.open, (shut) => { if (!shut && !det.open) det.beforeOpen?.(); det.open = !shut; });
  });
}
/** Rows that sit one after another on the page (not inside each other) slide shut (closing) or open as one
 *  block, top to bottom, the way a note's arrow folds its sub-notes (editor.js slideRows) and a note's arrow
 *  inside a linked reference (app.js refClick; he asked, Dec 1: it "lacks the animation that is used in other
 *  places"). rows: [row, height] in page order, the heights they have open. Each row gets its own share of
 *  the movement: it grows (or shrinks) only while the block's moving edge passes over it, so what is under
 *  the block glides along instead of jumping. Closing rows are shown while they slide, then hiddenAfter(row)
 *  says whether to hide them at the end (false: opened again meanwhile). Returns the Animations.
 *  @param {Array<[HTMLElement, number]>} rows
 *  @param {boolean} closing
 *  @param {(row: HTMLElement) => boolean} [hiddenAfter] */
export function slideRowList(rows, closing, hiddenAfter = (_row) => true, from = null) {
  const H = rows.reduce((t, [, hgt]) => t + hgt, 0); // the whole block's height
  if (!rows.length || !H || !motionOn()) return [];
  // Dec 21: turned back while the block was still sliding (from: rowsInMotion, taken before the old
  // slide was ended): the block starts at the height it had then (Y0) and at its speed, and a spring
  // takes it to its end; each row keeps its share (the moving edge still passes over the rows in order)
  /** @type {{ easing: string, duration: number, path?: number[] }} */
  let timing = { duration: closing ? SLIDE_CLOSE_MS : SLIDE_OPEN_MS, easing: SLIDE_EASE };
  let Y0 = closing ? H : 0;
  if (from && rows.some(([d]) => from.heights.has(d))) {
    Y0 = rows.reduce((t, [d, hgt], k) => { const h = from.heights.get(d) ?? (closing ? hgt : 0); return t + (k < rows.length - 1 ? Math.min(hgt, h) : h); }, 0); // (the last one may be past its height, bouncing)
    const dist = (closing ? 0 : H) - Y0;
    timing = Math.abs(dist) >= 1 ? springEase(from.v / dist, timing) : { duration: 1, easing: 'linear' }; // (already there, near enough: at once, from where it is)
  }
  else if (!closing) timing = lively(timing, H); // (a glass look: the last row carries the bounce, the others stop at their own height)
  const Y1 = closing ? 0 : H, span = Y1 - Y0;
  // a spring goes past its ends: turned back early, the block first goes on the way it was going, over rows further up or
  // down. The keyframes cover all of that way (lo … hi, 0 and 1 being its ends), or only the row at the edge would move, to
  // nothing or to its whole height, and the block stood still until the spring came back (0.1 s, Dec 26)
  const lo = Math.min(0, ...timing.path ?? []), hi = Math.max(1, ...timing.path ?? []), part = (p) => (p - lo) / (hi - lo);
  if (timing.path) timing = { duration: timing.duration, easing: `linear(${timing.path.map((x) => +part(x).toFixed(4)).join(', ')})` };
  const out = [];
  let o = 0; // how far down the block this row starts
  for (const [d, hgt] of rows) {
    const top = o;
    o += hgt;
    // the block's edge at Y: this row is closed until the edge reaches it, then grows to its height
    // (closing: the same backwards, the bottom row going first). Keyframes where the edge crosses it.
    // (the last one has the room past the block's end, where a glass look's bounce goes)
    const at = (Y) => Math.max(0, d === rows.at(-1)[0] ? Y - top : Math.min(hgt, Y - top));
    const ps = [lo, hi, (top - Y0) / span, (top + hgt - Y0) / span].filter((p) => p >= lo && p <= hi).sort((p, q) => p - q);
    // (a heading's room above it, app.css --room, goes with its height: a row is never shorter than its padding)
    const room = d.style.getPropertyValue('--room') ? parseFloat(getComputedStyle(d).getPropertyValue('--room')) || 0 : 0;
    const frames = [...new Set(ps)].map((p) => { const y = at(Y0 + span * p); return { height: `${y}px`, opacity: hgt ? Math.min(1, y / hgt) : (closing ? 1 - part(p) : part(p)), offset: part(p), ...(room && { '--room': `${room * Math.min(1, y / hgt)}px` }) }; });
    if (closing) d.hidden = false; // (shown while it slides shut)
    const mark = /** @type {any} */ (d); // (its own marks: slidingShut, rowAnim)
    mark.slidingShut = closing; // (shown, but on its way out: a fold pressed again counts it as shut, Dec 21)
    d.style.overflow = 'clip'; // (nothing spills out of a row while it's shorter than its words)
    const a = d.animate(frames, timing);
    mark.rowAnim = a;
    const done = () => {
      if (mark.rowAnim !== a) return; // (a newer slide took the row over: its ending is the one that counts)
      mark.rowAnim = null;
      mark.slidingShut = false;
      d.style.overflow = '';
      if (closing && d.isConnected) d.hidden = hiddenAfter(d); // (hidden again, unless opened meanwhile)
    };
    a.finished.then(done, done);
    out.push(a);
  }
  return out;
}
/** el's height moves smoothly from what it was to what it is after change() (its contents changed:
 *  more or fewer lines). Returns the Animation, or null. */
export function resize(el, change) {
  if (!el?.isConnected || !motionOn() || !el.animate) { change(); return null; }
  el.classList.add('slide-real'); // (its parts at their real heights while it moves: app.css "slide-real")
  const h0 = heightOf(el);
  // the margin reaching out of it (marginOut above): none while a slide sets its height (just below)
  const m0 = el.slideAnim || h0 < 1 ? 0 : marginOut(el);
  /** @type {Record<string, string | number>} */
  const from = { height: `${Math.max(0, h0 + m0)}px`, minHeight: '0px' };
  /** @type {Record<string, string | number>} */
  const to = { minHeight: '0px' };
  // Still sliding open (dom.js slide, e.g. Unlinked references opening while it looks through the
  // notes): the slide's own movement holds its height, so the new height can't be measured, and when
  // the slide ended the rest came all at once (a jump he saw, Nov 27). This movement takes over from
  // where the slide is: its height, margins and padding now, to the new ones.
  const s = el.slideAnim;
  if (s && !el.slideShut) {
    const cs = getComputedStyle(el);
    for (const k of BOX_EDGES) from[k] = cs[k]; // (part way: as they are this moment)
    from.opacity = cs.opacity;
    el.slideAnim = null; // (the slide's own ending does nothing now)
    el.sliding = false;
    s.cancel(); // (its movement stops; this one goes on from the same place)
    const cs1 = getComputedStyle(el);
    for (const k of BOX_EDGES) to[k] = cs1[k]; // (its own, at the end)
    to.opacity = '1';
  }
  change();
  const h1 = heightOf(el);
  if (Math.abs(h1 - h0) < 1) { el.classList.remove('slide-real'); return null; }
  to.height = `${Math.max(0, h1 + (h1 < 1 ? 0 : marginOut(el)))}px`; // (with the margin reaching out of it then)
  el.style.overflow = 'clip';
  const a = el.animate([from, to], h1 > h0 ? lively({ duration: SLIDE_OPEN_MS, easing: SLIDE_EASE }, h1 - h0) : { duration: SLIDE_CLOSE_MS, easing: SLIDE_EASE });
  const done = () => { el.style.overflow = ''; el.classList.remove('slide-real'); };
  a.finished.then(done, done);
  return a;
}

/** Build 62 (his note of Nov 26): closing something near the end of a page (the linked or unlinked
 *  references, a day, a folded note) makes the page shorter. The browser then pulls the page down to
 *  fill the screen, and the heading he just pressed jumps away from his finger (to the top of a short
 *  page). keepPlace(el, change) runs change() and keeps el where it was on the screen: a spacer
 *  (.keep-room) at the end of the view holds the room the closed part took, only as long as it's
 *  needed. It shrinks as he scrolls back up, and goes when it's no longer needed or the view changes.
 *  change() may return the Animation of something sliding shut: the room is trimmed when it ends. */
export function keepPlace(el, change) {
  const view = el?.isConnected ? el.closest('.view') : null; // the page or journals drawn in the pane
  if (!view) { change(); return; }
  const box = scrollBoxOf(view); // what scrolls: the pane (wide window) or the whole page (phone)
  const y0 = el.getBoundingClientRect().top; // where the heading is on the screen now
  let pad = view.querySelector(':scope > .keep-room');
  if (!pad) {
    pad = h('div', 'keep-room'); // an empty block that only takes up room
    pad.setAttribute('aria-hidden', 'true'); // (screen readers skip it)
    view.append(pad);
  }
  // first, more than enough room (a whole screen), so closing can't make the page too short
  pad.style.height = `${pad.offsetHeight + innerHeight}px`;
  // the closing itself; it may return its sliding Animation (the page gets shorter while it slides)
  const a = change();
  const settle = () => {
    if (!pad.isConnected) return;
    const dy = el.isConnected ? el.getBoundingClientRect().top - y0 : 0; // (should be 0; if not, move it back)
    if (Math.abs(dy) > 0.5) scrollByOn(box, dy);
    trimRoom(pad, box); // then only as much room as is needed to stay put
  };
  if (a?.finished) a.finished.then(settle, settle); else settle();
  if (!pad.watching) { // shrink the room as he scrolls back up
    pad.watching = true;
    const target = box === document.scrollingElement ? window : box;
    const onScroll = () => { if (!pad.isConnected || !trimRoom(pad, box)) { target.removeEventListener('scroll', onScroll); pad.watching = false; } };
    target.addEventListener('scroll', onScroll, { passive: true });
  }
}
/** The element that scrolls el: its nearest scrolling parent, or the whole page. */
function scrollBoxOf(el) {
  for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
  }
  return document.scrollingElement;
}
/** Scroll box by dy screen pixels (a zoomed pane counts its scrolling in its own, unzoomed pixels). */
function scrollByOn(box, dy) {
  if (box === document.scrollingElement) { window.scrollBy(0, dy); return; }
  const z = box.getBoundingClientRect().height / (box.offsetHeight || 1) || 1;
  box.scrollTop += dy / z;
}
/** Make the spacer just tall enough that the page isn't too short for where it's scrolled to.
 *  Returns false (and takes the spacer away) when none is needed any more. */
function trimRoom(pad, box) {
  const doc = box === document.scrollingElement;
  // s: screen pixels per scrolled pixel (1 for the page; the text size for a zoomed pane)
  const s = doc ? 1 : (box.getBoundingClientRect().height / (box.offsetHeight || 1) || 1);
  const padScreen = pad.getBoundingClientRect().height; // the spacer's height on the screen
  const zp = padScreen / (pad.offsetHeight || 1) || 1; // screen pixels per spacer pixel
  // how far past the end of the real content the screen reaches now (screen pixels)
  const past = (box.scrollTop + box.clientHeight - box.scrollHeight) * s + padScreen;
  if (past <= 0.5) { pad.remove(); return false; } // the page is long enough without it
  pad.style.height = `${past / zp}px`;
  return true;
}

/** Build 38: something closing fades away the way it came (app.css "Closing"). Call it right before
 * removing or hiding el. A copy of it stays on screen for the closing animation, then goes; the real
 * one is gone at once, so nothing waits for it. The copy is drawn in a closed shadow root of its own
 * (with the page's styles), so no code, test or screen reader looking for open pop-ups ever finds it,
 * and it takes no clicks. */
let fadeSheets = null; // the page's styles, copied once for the shadow root
function buildFadeSheets() {
  if (!fadeSheets) {
    try {
      fadeSheets = [...document.styleSheets].map((ss) => {
        const c = new CSSStyleSheet();
        try { c.replaceSync([...ss.cssRules].map((r) => r.cssText).join('\n')); } catch { /* (another origin's: none) */ }
        return c;
      });
    } catch { return null; }
  }
  return fadeSheets;
}
// Warm the cloned stylesheets while idle so the very first menu/search close doesn't stutter.
if (typeof document !== 'undefined' && typeof matchMedia === 'function') setTimeout(() => { if (motionOn()) buildFadeSheets(); }, 1200);
export function fadeAway(el, cls = '', anim = null) {
  if (!el?.isConnected || !motionOn()) return;
  try {
    const sheets = buildFadeSheets();
    if (!sheets) return;
    const host = document.createElement('div');
    host.className = 'fade-host';
    const root = host.attachShadow({ mode: 'closed' });
    root.adoptedStyleSheets = sheets;
    const open = '[data-growing]', part = (/** @type {any} */ e) => (e.matches(open) ? e : e.querySelector(open)), mid = part(el); // (closed while it still opens, grow)
    const g = el.cloneNode(true);
    if (mid) { const { clipPath, scale } = getComputedStyle(mid); part(g).now = { clipPath, scale }; } // (the copy folds back from the size it has now: it jumped to its whole size first)
    // (a glass look's window that still springs open: its copy starts at the size it has, glass and words as faint as they are. It was whole for a moment first)
    const win = /** @type {HTMLElement} */ (el.querySelector(':scope > :is(.modal, .search-box)')), copy = /** @type {HTMLElement} */ (g.querySelector(':scope > :is(.modal, .search-box)'));
    if (win && getComputedStyle(win).scale !== 'none') {
      if (!mid) copy.style.scale = getComputedStyle(win).scale;
      [win, ...win.children].forEach((e, i) => { /** @type {HTMLElement} */ ([copy, ...copy.children][i]).style.opacity = getComputedStyle(e).opacity; });
    }
    g.removeAttribute('id');
    for (const x of g.querySelectorAll('.lq')) x.remove(); // (search closed as it pours out: its glass has lost its shape with its name, and showed as a square)
    for (const x of g.querySelectorAll('[id]')) x.removeAttribute('id');
    g.classList.add('fading');
    if (cls) g.classList.add(cls);
    const ins = el.querySelectorAll('input'), gins = g.querySelectorAll('input'); // (a copy shows the typed words too)
    ins.forEach((x, k) => { gins[k].value = x.value; });
    root.append(g);
    host.inert = true;
    host.setAttribute('aria-hidden', 'true');
    document.body.append(host);
    el.querySelectorAll('.pp-list').forEach((x, k) => { if (x.scrollTop) g.querySelectorAll('.pp-list')[k].scrollTop = x.scrollTop; }); // (a long list showed its top as it faded)
    const bye = () => host.remove();
    // (Build 41) anim(copy): the copy's own closing movement (it folds back into its button): the copy
    // goes when that ends
    const a = anim?.(g);
    if (a) { g.classList.add('folding'); a.finished.then(bye, bye); }
    else g.addEventListener('animationend', (e) => { if (e.target === g) bye(); });
    setTimeout(bye, 600); // (whatever happens)
  } catch { /* the closing animation is only a nicety */ }
}

/** Settings' tabs (settings.js; also the command list's "Settings: …" commands). */
// (Build 48, his pick of Nov 13: About and Help apart, Property display under Look, Writing became
// Typing & keys; the old #/settings/writing and #/settings/keys open Typing & keys)
export const SETTINGS_TABS = [['about', 'About'], ['notes', 'Notes'], ['safety', 'Safety'], ['look', 'Look'], ['typing', 'Typing & keys'], ['capture', 'Capture'], ['ai', 'AI'], ['help', 'Help']];
