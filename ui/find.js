// Find and replace on the page that's open (Ctrl+F, Ctrl+H; on phones: the page's "…" menu); with two
// pages side by side, on the active one.
// Looks through the notes' own text (what the file holds, so replacing changes exactly that),
// highlights what it finds on screen without touching the page (CSS highlights) and replaces
// through the editor, so Undo works and saving merges with changes made elsewhere as usual.
// In the Journals list it looks through every day shown.
import { ICON, motionOn, SLIDE_OPEN_MS, SLIDE_CLOSE_MS, SLIDE_EASE } from './dom.js';
import { confirmBox } from './popups.js';
import { esc } from './render.js';
import { hiddenKey, PROP, MARKERS, hasEnd, tableLines, tableCells } from './render.js';
import { findMath } from './math.js';

const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The parts of a note's text that aren't shown as typed (so find never matches, and Replace never
 *  changes, what can't be seen): hidden properties (id::, collapsed::, heading::…, on any line),
 *  SCHEDULED/DEADLINE lines (shown as date chips), :LOGBOOK: drawers, #+BEGIN_/#+END_ lines, the ">"
 *  and [!KIND] of quotes, link addresses, block references and {{macros}} (a {{cloze …}}'s words show).
 *  [from, to) pairs. */
function hiddenSpans(text) {
  const out = [];
  let pos = 0, drawer = false, fence = false, math = false, first = true, box = null, tbl = 0, row = 0;
  const lines = text.split('\n');
  lines.forEach((l, li) => {
    const t = l.trim();
    const end = pos + l.length;
    // a table (render.js): its "|"s with the spaces round them and its dashes line aren't shown
    if (!tbl && !fence && !math && !drawer && box === null) { tbl = tableLines(lines, li); row = 0; }
    if (tbl) {
      if (row === 1) out.push([pos, end]); // the dashes
      else { let from = pos; for (const [x, y] of tableCells(l)) { out.push([from, pos + x]); from = pos + y; } out.push([from, end]); }
      tbl--; row++; first = false; pos = end + 1;
      return;
    }
    if (first && !fence) { // the first line's to-do word, priority and heading marks show as a box/chips/size
      first = false;
      const mm = l.match(MARKERS);
      let at = mm ? mm[0].length : 0;
      if (mm) { if (l[at] === ' ') at++; out.push([pos, pos + at]); }
      const pr = l.slice(at).match(/^\[#[A-Ca-c]\]\s?/) || l.slice(at).match(/\s\[#[A-Ca-c]\](?=\s|$)/);
      if (pr) out.push([pos + at + pr.index, pos + at + pr.index + pr[0].length]);
      const h = l.slice(at).match(/^#{1,6}\s+/);
      if (h) out.push([pos + at, pos + at + h[0].length]);
    }
    const begin = !fence && box === null && t.match(/^#\+BEGIN_(\w+)/i);
    if (t.startsWith('```')) { fence = !fence; out.push([pos, end]); }
    else if (fence) { /* code: shown as typed */ }
    else if (box === null && (math || t === '$$')) { out.push([pos, end]); if (t === '$$') math = !math; } // a formula shows as one, not as typed
    else if (begin && hasEnd(lines, li, begin[1])) { box = begin[1].toUpperCase(); out.push([pos, end]); } // as render.js
    else if (box !== null && t.toUpperCase() === '#+END_' + box) { box = null; out.push([pos, end]); }
    else if (drawer || /^:[A-Za-z-]+:$/.test(t)) { out.push([pos, end]); drawer = drawer ? !/^:END:$/i.test(t) : true; }
    else if (/^(SCHEDULED|DEADLINE):/.test(t)) out.push([pos, pos + (l.match(/^\s*\w+:\s*<[^>]*>/)?.[0].length ?? l.length)]); // (words after the date show)
    else if (PROP.test(l) && hiddenKey(l.match(PROP)[1].toLowerCase())) out.push([pos, end]);
    else {
      const q = l.match(/^\s*>\s?(\[![\w-]+\][+-]?\s*)?/);
      if (q) out.push([pos, pos + q[0].length]);
      for (const m of l.matchAll(/!\[[^\]\n]*\]\([^)\n]*\)|\]\([^)\n]*\)|\(\([0-9a-fA-F-]{36}\)\)|\{\{[^}]*\}\}|<\/?(?:ins|u)>/gi)) { // (<ins>: underline's tags)
        const a = pos + m.index, b = a + m[0].length, cz = m[0].match(/^\{\{cloze\s+/); // ({{cloze words}}: the words show)
        if (cz) out.push([a, a + cz[0].length], [b - 2, b]); else out.push([a, b]);
      }
      for (const f of findMath(l)) out.push([pos + f.start, pos + f.end]); // $…$ formulas (render.js inline)
    }
    pos = end + 1;
  });
  return out;
}
/** Order of two places in the page: which day (n), which note (i), where in it (at). */
const cmp = (a, b) => a.n - b.n || a.i - b.i || a.at - b.at;

export class Find {
  constructor(app) {
    this.app = app;
    this.el = document.getElementById('findbar');
    this.matches = []; // {o, n, i, at, len}: outline, its place among the page's outlines, note, where
    this.k = -1; // the current one
    this.away = false; // it is out of sight still (fresh)
    this.caseOn = false;
    this.shown = []; // notes inside a folded note, shown for a moment to show what was found
    this.moving = []; // the Animations of it coming, going or growing (still)
    /** @type {HTMLElement | null} */ this.gone = null; // a copy of it, on its way out
    /** @type {{ a: Animation, far: number, pane: HTMLElement } | null} */ this.clock = null; // the time that takes, and how far the rows held at the top go (late)
  }
  get isOpen() { return !!this.el && !this.el.hidden; }

  build() {
    this.el.setAttribute('role', 'search');
    this.el.innerHTML = `<div class="fb-row">
        <input class="fb-q" type="text" placeholder="Find on this page" aria-label="Find on this page" autocomplete="off" spellcheck="false" enterkeyhint="search">
        <span class="fb-n" aria-live="polite"></span>
        <button type="button" data-f="prev" aria-label="Previous" title="Previous (Shift+Enter)">${ICON.up}</button>
        <button type="button" data-f="next" aria-label="Next" title="Next (Enter)">${ICON.down}</button>
        <button type="button" data-f="case" aria-pressed="false" aria-label="Match capital letters" title="Match capital letters">Aa</button>
        <button type="button" data-f="rep" aria-expanded="false" aria-label="Replace" title="Replace (Ctrl+H)">${ICON.replace}</button>
        <button type="button" data-f="close" aria-label="Close" title="Close (Esc)">${ICON.winClose}</button>
      </div>
      <div class="fb-row fb-rep" hidden>
        <input class="fb-r" type="text" placeholder="Replace with" aria-label="Replace with" autocomplete="off" spellcheck="false" enterkeyhint="done">
        <button type="button" class="fb-txt" data-f="one">Replace</button>
        <button type="button" class="fb-txt" data-f="all">Replace all</button>
      </div>`;
    this.q = /** @type {HTMLInputElement} */ (this.el.querySelector('.fb-q'));
    this.r = /** @type {HTMLInputElement} */ (this.el.querySelector('.fb-r'));
    this.n = this.el.querySelector('.fb-n');
    let t = 0;
    this.q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => this.fresh(), 120); });
    // typing in the boxes after a replace: Ctrl+Z is theirs again (it undid the replace until then)
    this.el.addEventListener('input', () => { this.undo = null; });
    this.el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.close(); return; }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z' && this.canUndo) { e.preventDefault(); e.stopPropagation(); this.undoReplace(); return; }
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      if (e.target === this.r) this.replaceOne();
      else if (e.target === this.q) { clearTimeout(t); this.step(e.shiftKey ? -1 : 1); }
    });
    // the buttons don't take the focus from the boxes (keeps a phone's keyboard open)
    this.el.addEventListener('pointerdown', (e) => { if (/** @type {HTMLElement} */ (e.target).closest('button')) e.preventDefault(); });
    this.el.addEventListener('click', (e) => {
      const f = /** @type {HTMLElement} */ (e.target).closest('button')?.dataset.f;
      if (!f) return;
      if (f === 'prev' || f === 'next') { clearTimeout(t); this.step(f === 'prev' ? -1 : 1); }
      if (f === 'case') { this.caseOn = !this.caseOn; /** @type {HTMLElement} */ (e.target).closest('button').setAttribute('aria-pressed', String(this.caseOn)); this.fresh(); }
      if (f === 'rep') this.still(() => this.showReplace(/** @type {HTMLElement} */ (this.el.querySelector('.fb-rep')).hidden));
      if (f === 'close') this.close();
      if (f === 'one') this.replaceOne();
      if (f === 'all') this.replaceAll();
    });
  }

  /** Open the bar (or go back to it), starting with the words selected on the page, if any. */
  open(replace = false) {
    if (!this.q) this.build();
    const o = this.app.pane.outlines.find((x) => x.ta && x.cur !== null);
    let sel = o && o.ta.selectionStart !== o.ta.selectionEnd ? o.ta.value.slice(o.ta.selectionStart, o.ta.selectionEnd) : String(window.getSelection() || '');
    if (sel.includes('\n') || sel.length > 120) sel = '';
    // the note those words are selected in, and how many times they stand before that in it: that place is the current one, not the first below this bar
    let on = null, before = '';
    if (sel && o) { on = { o, i: o.cur, nth: 0 }; before = o.ta.value.slice(0, o.ta.selectionStart); }
    else if (sel && window.getSelection().rangeCount) {
      const r = window.getSelection().getRangeAt(0), bc = /** @type {HTMLElement | null} */ (r.startContainer.parentElement?.closest('.blk > .bc')), x = bc && this.app.pane.outlines.find((y) => y.el.contains(bc));
      if (x) { on = { o: x, i: +bc.parentElement.dataset.i, nth: 0 }; const f = new Range(); f.setStart(bc, 0); f.setEnd(r.startContainer, r.startOffset); before = f.toString(); }
    }
    if (on) on.nth = before.toLowerCase().split(sel.toLowerCase()).length - 1;
    o?.stopEdit(); // what was being edited shows as text again, so it can be highlighted
    this.still(() => {
      this.el.hidden = false;
      document.documentElement.classList.add('finding');
      if (replace) this.showReplace(true);
    });
    if (sel) this.q.value = sel;
    this.q.focus({ preventScroll: true }); // (it may still be on its way in)
    this.q.select();
    this.app.pinNow(); // (the pinned rows are where they will be: on a phone below this bar, and back after typing)
    const at = on?.o.blockDiv(on.i)?.getBoundingClientRect(), top = this.viewTop(), tall = !!at && at.height > innerHeight - 40 - top; // (tall: a note longer than the screen stays as it is)
    if (at && at.top < top && !tall) this.app.scroller().by(at.top - top - 8); // (this bar came over it: only as far as shows it again)
    if (this.q.value) this.fresh(!sel || tall, on); else this.count(); // (words left from last time: he hasn't asked to go to them yet)
  }
  close() {
    if (!this.isOpen) return;
    this.still(() => {
      this.el.hidden = true;
      document.documentElement.classList.remove('finding');
    });
    this.matches = [];
    this.k = -1;
    this.unreveal();
    this.paint();
    if (this.el.contains(document.activeElement)) /** @type {HTMLElement} */ (document.activeElement).blur();
    this.app.pinSoon();
  }
  /** change() makes this bar come, go or grow, which moves the notes: scrolled, they are put back where he was reading.
   *  (At the very top they make room for it, or it would lie on the title.) Dec 28 (he asked: it came and went at once,
   *  and what is held at the top jumped with it): all that takes another place glides there, from where it is on the screen now. */
  still(change) {
    const { by, at } = this.app.scroller(), { el } = this, pane = this.app.pane.el, notes = pane.firstElementChild;
    const y = (e) => e.getBoundingClientRect().top;
    const wide = getComputedStyle(pane).overflowY !== 'visible', cut = parseFloat(getComputedStyle(pane).getPropertyValue('--cut')) || 0, z = pane.getBoundingClientRect().width / pane.offsetWidth || 1; // (z: the text size zooms the notes)
    const was = notes && y(notes), edge = y(pane) + cut * z, open = this.isOpen, hang = () => (wide ? y(pane) + (/** @type {any} */ (pane).letOut || 0) : this.isOpen ? el.getBoundingClientRect().height : 0), hung = hang() + this.late(pane); // (hang: where the rows held at the top hang from)
    const bar = document.getElementById('topbar'), soft = wide || !bar.classList.contains('lifted') && /, 0\)$/.test(getComputedStyle(bar).backgroundColor); // (soft: the top bar can be seen through, so this one doesn't come from under it)
    const part = (e) => (wide ? e.firstElementChild : e), from = open || this.gone ? new DOMMatrix(getComputedStyle(part(open ? el : this.gone)).transform).m42 : null, box = el.getBoundingClientRect();
    this.rest();
    const top = notes && y(notes), copy = open && motionOn() ? /** @type {HTMLElement} */ (el.cloneNode(true)) : null;
    change();
    if (at > 0 && notes) by(y(notes) - top);
    if (!motionOn()) { this.app.pinNow(); return; }
    const t = { duration: this.isOpen ? SLIDE_OPEN_MS : SLIDE_CLOSE_MS, easing: SLIDE_EASE };
    const go = (e, frames) => { const a = e.animate(frames, t); this.moving.push(a); return a; };
    const d = notes ? was - y(notes) : 0;
    if (Math.abs(d) > .5) go(notes, { transform: [`translateY(${d / z}px)`, 'none'] });
    // the rows held at the top are looked for anew in every frame, as while scrolling: one comes, or goes, as its note passes under the edge
    const c = { a: go(el, {}), far: hung - hang(), pane }, follow = () => { if (this.clock === c) { this.app.pinNow(); requestAnimationFrame(follow); } };
    this.clock = c;
    document.documentElement.style.scrollPaddingTop = '0px'; // (its box is still on its way in: each letter typed there scrolled the page until it lay clear of the top bar)
    c.a.finished.then(() => { if (this.clock !== c) return; this.rest(); this.app.pinNow(); }, () => {});
    // a wide window: the notes end where this bar starts, so their edge moves too. (It is let out to where it was, and cut there)
    const less = wide ? y(pane) - edge : 0;
    if (less > .5) {
      pane.style.marginTop = `${-less / z}px`; pane.style.paddingTop = `${parseFloat(getComputedStyle(pane).paddingTop) + less / z}px`;
      /** @type {any} */ (pane).letOut = less;
    }
    if (Math.abs(less) > .5) {
      pane.style.clipPath = `inset(round(down, var(--cut), ${1 / z / devicePixelRatio}px) 0px 0px)`; // (whole dots of the screen, or a hair of the note under what is held there showed)
      go(pane, { '--cut': [`${Math.max(0, -less) / z}px`, `${Math.max(0, less) / z}px`] });
    }
    // (a look's light at the top of the page goes with it)
    const out = Math.max(0, less), light = pane.style.getPropertyValue('--sky-x');
    if (light && Math.abs(d) + out > .5) for (const pseudoElement of ['::before', '::after']) this.moving.push(pane.animate({ transform: [`translateY(${(d + out) / z}px)`, `translateY(${out / z}px)`] }, { ...t, pseudoElement }));
    // the bar: from under the phone's top bar and back, or (soft) it only fades, close to its place
    const more = this.isOpen && open ? el.getBoundingClientRect().height - box.height : 0; // (its second row came, or went)
    if (copy && more <= 0 && (more || !this.isOpen)) {
      copy.querySelectorAll('input').forEach((x, k) => { x.value = [this.q, this.r][k].value; });
      copy.inert = true; copy.setAttribute('aria-hidden', 'true');
      Object.assign(copy.style, { position: 'fixed', left: `${box.left}px`, top: `${box.top - (wide || more ? 0 : from)}px`, width: `${box.width}px`, margin: '0' });
      el.after(copy); this.gone = copy;
    }
    const e = this.isOpen ? el : copy, bottom = (x) => x.getBoundingClientRect().bottom, second = /** @type {HTMLElement} */ (e.lastElementChild), two = !second.hidden, tail = wide || !two ? 0 : bottom(second) - bottom(e.firstElementChild), h = e.getBoundingClientRect().height - tail;
    const in_ = (k) => (soft ? { opacity: 1 - k, transform: `translateY(${k * -8}px)` } : { transform: `translateY(${k * -h}px)` }), far = (v) => (v === null ? 1 : Math.min(1, -v / (soft ? 8 : h)));
    // a second row fades, once the notes have made room, and a phone's strip ends where they start. (It doesn't come from above with the first one: that one's box would start
    // above the screen, and each letter typed there scroll the page.) A glass look's strip is a card behind it: cut itself, its glass would change
    const row = (px, a, b) => {
      go(second, { opacity: a > b ? [0, 0, 1] : [1, 0, 0] });
      if (!wide) this.moving.push(e.animate({ clipPath: [a, b].map((k) => `inset(-40px -9px ${k * px}px)`) }, { ...t, pseudoElement: getComputedStyle(e, '::before').content === 'none' ? null : '::before' }));
    };
    if (this.isOpen && (!open || from)) go(part(el), [in_(far(from)), in_(0)]);
    if (more > 0) row(more, 1, 0);
    else if (more) { // (only the second row goes: a phone's from under the first)
      /** @type {HTMLElement} */ (copy.firstElementChild).style.visibility = 'hidden';
      copy.style.zIndex = wide ? '' : '28';
      go(wide ? copy.lastElementChild : copy, wide ? { opacity: [1, 0, 0] } : { transform: ['none', `translateY(${more}px)`] });
    } else if (!this.isOpen) {
      go(part(copy), [in_(far(from ?? 0)), in_(1)]);
      if (two) row(tail, far(from ?? 0), 1);
    } else if (two && !open) row(tail, far(from), 0);
    follow();
  }
  /** How far the rows held at the top of a pane still are from where they will hang. */
  late(pane) { return this.clock?.pane === pane ? this.clock.far * (1 - (this.clock.a.effect.getComputedTiming().progress ?? 1)) : 0; }
  /** What still moves (still) is where it ends. */
  rest() {
    for (const p of document.querySelectorAll('.pane')) { Object.assign(/** @type {HTMLElement} */ (p).style, { marginTop: '', paddingTop: '', clipPath: '' }); /** @type {any} */ (p).letOut = 0; }
    for (const a of this.moving.splice(0)) a.cancel();
    this.gone?.remove(); this.gone = this.clock = null;
    document.documentElement.style.scrollPaddingTop = '';
  }
  showReplace(on) {
    /** @type {HTMLElement} */ (this.el.querySelector('.fb-rep')).hidden = !on;
    this.el.querySelector('[data-f="rep"]').setAttribute('aria-expanded', String(on));
    (on && this.q.value ? this.r : this.q).focus({ preventScroll: true }); // (shut, the keyboard stays in this bar)
  }

  re() { return new RegExp(reEsc(this.q.value), this.caseOn ? 'gu' : 'giu'); }

  /** Every place the words appear in the notes on screen, in page order. */
  search() {
    const out = [];
    if (this.q?.value) {
      const re = this.re();
      this.app.pane.outlines.forEach((o, n) => {
        for (let i = o.start; i < o.end; i++) {
          const text = o.textOf(i);
          re.lastIndex = 0;
          let m = re.exec(text);
          if (!m) continue;
          const skip = hiddenSpans(text);
          for (; m; m = re.exec(text)) {
            if (!m[0].length) { re.lastIndex++; continue; }
            if (!skip.some(([a, b]) => m.index < b && m.index + m[0].length > a)) out.push({ o, n, i, at: m.index, len: m[0].length });
          }
        }
      });
    }
    this.matches = out;
  }

  /** The words changed: look again, starting from the first place at or below the top of the screen. stay: the page isn't
   *  scrolled to it; Enter goes there. on: { o, i, nth }, where to start instead. */
  fresh(stay = false, on = null) {
    this.search();
    const top = this.viewTop();
    const below = (edge) => this.matches.findIndex((m) => {
      const d = m.o.drawn > m.i ? m.o.blockDiv(m.i) : null;
      return d && !d.hidden && d.getBoundingClientRect()[edge] > top;
    });
    let k = below('top'); // (one half under the bar would scroll the page, with others in full sight)
    const m = this.matches[k];
    if (!m || m.o.blockDiv(m.i).getBoundingClientRect().bottom > innerHeight - 40) k = below('bottom');
    const own = on ? this.matches.indexOf(this.matches.filter((x) => x.o === on.o && x.i === on.i)[on.nth]) : -1;
    k = this.matches.length ? (own >= 0 ? own : Math.max(0, k)) : -1;
    this.away = stay && k >= 0 && !this.inSight(k);
    if (this.away) { this.k = k; this.paint(); this.count(); } else this.show(k);
  }

  /** Is match k's note on the screen, clear of what lies over the notes? */
  inSight(k) {
    const m = this.matches[k], d = m && m.o.drawn > m.i ? m.o.blockDiv(m.i) : null, r = d && !d.hidden ? d.getBoundingClientRect() : null;
    return !!r && r.top >= this.viewTop() && r.bottom <= window.innerHeight - 40;
  }

  /** Where the notes show from on screen: below the top bar, this bar and any pinned parents. (While these still glide, still:
   *  where it will be, from where the notes are now, so that a note compared with it is judged as it will lie.) */
  viewTop() {
    const pane = this.app.pane.el, notes = pane.firstElementChild, off = (e) => (e ? new DOMMatrix(getComputedStyle(e).transform).m42 : 0), z = pane.getBoundingClientRect().width / pane.offsetWidth || 1;
    const top = Math.max(this.app.scroller().top, this.el.hidden ? 0 : this.el.getBoundingClientRect().bottom - off(this.el)) + off(notes) * z;
    if (this.clock) { const c = this.clock; this.clock = null; this.app.pinNow(); this.clock = c; } // (as they will be; the next frame has them on their way again)
    // the pinned rows (.pins itself is 0 px tall) go right under that; their height, as they move there a frame after this bar comes
    return top + Math.max(0, ...this.app.pane.outlines.map((o) => (o.pins && !o.pins.hidden ? o.pins.firstChild.getBoundingClientRect().height : 0)));
  }

  /** Next (dir 1) or previous (-1) place, going round at the ends. */
  step(dir) {
    const cur = this.matches[this.k];
    this.search(); // fresh: the notes may have changed, or more days come into the list
    if (!this.matches.length) { this.show(-1); return; }
    let k;
    if (!cur) k = dir > 0 ? 0 : this.matches.length - 1;
    else if (dir > 0) { k = this.matches.findIndex((m) => cmp(m, cur) > (this.away ? -1 : 0)); if (k < 0) k = 0; } // (away: the current one hasn't been shown yet)
    else { k = this.matches.findLastIndex((m) => cmp(m, cur) < 0); if (k < 0) k = this.matches.length - 1; }
    this.show(k);
  }

  /** Make place k the current one: scroll it into view (unless it's on screen) and highlight. */
  show(k) {
    this.k = k;
    this.away = false;
    this.unreveal();
    const m = this.matches[k];
    if (m) {
      this.app.unfoldFor?.(m.o); // (in a day folded in the Journals list: it opens)
      m.o.ensureDrawn(m.i);
      const div = m.o.blockDiv(m.i);
      if (div?.hidden) { div.hidden = false; this.shown.push([m.o, m.i]); } // inside a folded note
      if (div) {
        const r = div.getBoundingClientRect();
        const top = this.viewTop();
        if (r.top < top || r.bottom > window.innerHeight - 40) div.scrollIntoView({ block: 'center' });
      }
    }
    this.paint();
    this.count();
  }
  /** Fold away again what was shown from inside folded notes. */
  unreveal() {
    const hiddenOf = new Map(); // each page's folded-away notes, worked out once per page, not once per note
    for (const [o, i] of this.shown) {
      const div = o.blockDiv(i);
      if (!div || o.cur === i) continue; // gone from the screen, or the note being edited: left showing
      if (!hiddenOf.has(o)) hiddenOf.set(o, o.hiddenSet()); // the first note of this page: work it out
      if (hiddenOf.get(o).has(i)) div.hidden = true; // folded away: hidden again
    }
    this.shown = [];
  }
  count() {
    const n = this.matches.length;
    this.n.textContent = !this.q.value ? '' : n ? `${this.k + 1} of ${n}` : 'Not found';
    this.n.classList.toggle('none', !!this.q.value && !n);
  }

  /** Highlight the words on screen: all of them, and the current one more strongly. A note whose
   *  shown text differs from its file text (e.g. the words are in a hidden link address) gets
   *  .find-cur instead when it holds the current one. */
  paint() {
    document.querySelectorAll('.blk.find-cur').forEach((d) => d.classList.remove('find-cur'));
    const hl = window.CSS?.highlights;
    hl?.delete('find');
    hl?.delete('find-cur');
    if (!this.matches.length) return;
    const cur = this.matches[this.k];
    const all = [];
    const now = [];
    let curDone = !cur;
    const re = this.re();
    const seen = new Set();
    for (const m of this.matches) {
      const key = m.n + ':' + m.i;
      if (seen.has(key)) continue;
      seen.add(key);
      const div = m.o.drawn > m.i ? m.o.blockDiv(m.i) : null;
      const bc = div?.querySelector(':scope > .bc');
      if (!bc || div.hidden) continue;
      const ranges = hl ? rangesIn(bc, re) : [];
      all.push(...ranges);
      if (cur && cur.o === m.o && cur.i === m.i) {
        const mine = this.matches.filter((x) => x.o === m.o && x.i === m.i);
        const idx = mine.indexOf(cur);
        if (ranges.length === mine.length && ranges[idx]) now.push(ranges[idx]); else div.classList.add('find-cur');
        curDone = true;
      }
      if (all.length > 3000 && curDone) break; // enough for any screen
    }
    if (hl && all.length) { hl.set('find', new Highlight(...all)); if (now.length) hl.set('find-cur', new Highlight(...now)); }
  }

  /** Replace the current place, then go to the next one. */
  replaceOne() {
    if (!this.q.value) return;
    if (this.away && this.matches[this.k] && !this.inSight(this.k)) { this.show(this.k); return; } // (out of sight still: shown first, changed by the next press)
    let m = this.matches[this.k];
    if (!m) { this.step(1); m = this.matches[this.k]; if (!m) return; }
    const { o, n, i, at } = m;
    if (o.readonly) { this.app.toast('This page can only be read here, so nothing in it can be replaced.'); return; }
    const re = this.re();
    re.lastIndex = at;
    const hit = re.exec(o.textOf(i));
    if (!hit || hit.index !== at) { this.fresh(); return; } // the note changed meanwhile: look again
    const rep = this.r.value;
    o.snap();
    o.setText(i, (t) => t.slice(0, at) + rep + t.slice(at + hit[0].length));
    this.remember([o]);
    this.search();
    const k = this.matches.findIndex((x) => cmp(x, { n, i, at: at + rep.length }) >= 0);
    this.show(this.matches.length ? (k < 0 ? 0 : k) : -1);
  }

  /** Replace every place on the page at once (one Undo step per page; asks first when the
   *  places are in several pages, e.g. days in the Journals list). */
  async replaceAll() {
    this.search();
    if (!this.matches.length) { this.count(); return; }
    const rep = this.r.value;
    const byOutline = new Map();
    for (const m of this.matches) {
      if (!byOutline.has(m.o)) byOutline.set(m.o, new Map());
      const blocks = byOutline.get(m.o);
      if (!blocks.has(m.i)) blocks.set(m.i, []);
      blocks.get(m.i).push(m);
    }
    const writable = [...byOutline.keys()].filter((o) => !o.readonly);
    if (writable.length > 1) {
      const n = this.matches.filter((m) => !m.o.readonly).length;
      const ok = await confirmBox({ title: `Replace ${n} places in ${writable.length} pages?`, body: `They are in ${writable.map((o) => `“${esc(o.name)}”`).join(', ')}.`, ok: 'Replace all' });
      if (this.isOpen) this.r.focus(); // back in the bar (Ctrl+Z there undoes the replace)
      if (!ok || !this.isOpen) return;
      this.search(); // (the notes may have changed while the question was open)
      if (!this.matches.length) { this.count(); return; }
      byOutline.clear();
      for (const m of this.matches) {
        if (!byOutline.has(m.o)) byOutline.set(m.o, new Map());
        const blocks = byOutline.get(m.o);
        if (!blocks.has(m.i)) blocks.set(m.i, []);
        blocks.get(m.i).push(m);
      }
    }
    let done = 0, kept = 0;
    const changed = [];
    for (const [o, blocks] of byOutline) {
      if (o.readonly) { for (const l of blocks.values()) kept += l.length; continue; }
      o.snap();
      changed.push(o);
      for (const [i, list] of blocks) {
        o.setText(i, (t) => list.reduceRight((s, m) => s.slice(0, m.at) + rep + s.slice(m.at + m.len), t));
        done += list.length;
      }
    }
    this.remember(changed);
    let msg = done ? `Replaced ${done}${changed.length > 1 ? ` in ${changed.length} pages` : ''}.` : '';
    if (kept) msg += ` ${kept} in a page that can only be read here stayed as they were.`;
    this.app.toast(msg.trim(), 6000, done ? { label: 'Undo', run: () => this.undoReplace() } : null);
    this.fresh();
  }

  /** What a replace changed, so it can be undone from the bar (Ctrl+Z) or the message's Undo: each
   *  page and the Undo step the replace made there (still the newest = nothing done there since). */
  remember(outlines) { this.undo = outlines.map((o) => [o, o.undoStack.at(-1)]); }
  get canUndo() { return !!this.undo?.some(([o, step]) => this.app.outlines.includes(o) && o.undoStack.at(-1) === step); }
  /** Undo the last replace in each page it changed, if nothing else was done there since. */
  undoReplace() {
    const list = this.undo || [];
    this.undo = null;
    let n = 0;
    for (const [o, step] of list) {
      if (!this.app.outlines.includes(o) || o.undoStack.at(-1) !== step) continue; // gone, or edited since
      o.undo();
      this.app.unstep(o);
      n++;
    }
    if (!n && list.length) this.app.toast('That page was changed since, so use Undo in the page itself.', 3500);
    if (this.isOpen) this.fresh();
  }
}

/** Ranges of every place re matches in the text shown in el (the words may span bold, links…).
 *  Words the app adds itself (date chips, to-do words, priorities, a box's default title) aren't
 *  the note's text, so they're left out. */
const MADE = '.dates, .mk, .prio, [data-auto]';
function rangesIn(el, re) {
  const nodes = [];
  let flat = '';
  const made = [...el.querySelectorAll(MADE)]; // (most notes have none: then no filter at all)
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, made.length ? { acceptNode: (t) => (made.some((m) => m.contains(t)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) } : null);
  for (let t = w.nextNode(); t; t = w.nextNode()) { nodes.push([t, flat.length]); flat += /** @type {Text} */ (t).data; }
  const out = [];
  if (!nodes.length) return out;
  const at = (pos) => { // the text node and offset of a position in flat
    let lo = 0, hi = nodes.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (nodes[mid][1] <= pos) lo = mid; else hi = mid - 1; }
    return [nodes[lo][0], pos - nodes[lo][1]];
  };
  re.lastIndex = 0;
  for (let m = re.exec(flat); m; m = re.exec(flat)) {
    if (!m[0].length) { re.lastIndex++; continue; }
    const r = new Range();
    const [sn, so] = at(m.index);
    const [en, eo] = at(m.index + m[0].length - 1);
    r.setStart(sn, so);
    r.setEnd(en, eo + 1);
    out.push(r);
  }
  return out;
}
