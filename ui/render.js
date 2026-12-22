// Block text → HTML (view mode). Logseq-flavoured Markdown, deliberately small.

import { tex, findMath } from './math.js';
import { assetUrl, today, nowTime } from './api.js';

const HIDDEN_PROPS = new Set(['id', 'collapsed', 'ls-type', 'hl-type', 'hl-page', 'hl-stamp', 'hl-color',
  'heading', 'created-at', 'updated-at', 'annotation-id', 'hid', 'card-last-interval', 'card-repeats',
  'card-ease-factor', 'card-next-schedule', 'card-last-reviewed', 'card-last-score', 'logseq.order-list-type',
  'template-including-parent', 'background-color', 'background_color']);
// Property display (Build 37, he asked Nov 6): per property, Show (as usual), Quiet (smaller and
// lighter), Icon (a small sign, the words on hover) or Hidden (like id::); and a mark, a thin
// coloured line down the left of a note that has it. Kept in the notes folder (.thinky/thinky.json,
// "propertyDisplay": { key: { show, icon, mark } }) so every device agrees. Logseq's own
// :block-hidden-properties (config.edn) hide too. Nothing about any one property is built in.
let RULES = {};
let CFG_HIDDEN = new Set();
let drawRules = 0;
/** Changes whenever a note may draw differently though its words are the same: the Property display
 *  rules changed, or the day did (date chips say "Today", "overdue"). The editor keeps a drawn row only
 *  while this is the same (editor.js rowSig). */
export const drawStamp = () => drawRules + ':' + today().join('-');
export const PROP_SHOWS = ['show', 'quiet', 'icon', 'hidden'];
export const MARK_COLORS = ['purple', 'blue', 'green', 'yellow', 'red', 'pink', 'gray'];
/** rules: { key: { show, icon, mark } } (keys in small letters); cfgHidden: config.edn's list. */
export function setPropRules(rules, cfgHidden = []) {
  drawRules++;
  RULES = {};
  for (const [k, r] of Object.entries(rules && typeof rules === 'object' ? rules : {})) {
    if (!r || typeof r !== 'object') continue;
    const show = PROP_SHOWS.includes(r.show) ? r.show : 'show';
    const icon = typeof r.icon === 'string' ? [...r.icon.trim()].slice(0, 2).join('') : '';
    const mark = MARK_COLORS.includes(r.mark) ? r.mark : '';
    if (show !== 'show' || mark) RULES[String(k).toLowerCase().trim()] = { show, icon: icon || '●', mark };
  }
  CFG_HIDDEN = new Set((cfgHidden || []).map((k) => String(k).toLowerCase()));
}
export const propRules = () => RULES;
/** propsHtml as it would be with these rules instead of the folder's (Settings' examples, Build 40). */
export function propsHtmlAs(props, rules) {
  const keep = RULES;
  RULES = rules;
  try { return propsHtml(props); } finally { RULES = keep; }
}
/** The colour of the mark for a note with these properties ([key, value]), or ''. */
export const markOf = (props) => { for (const [k] of props || []) { const m = RULES[k]?.mark; if (m) return m; } return ''; };
/** Logseq's bookkeeping properties (ids, folding, flashcard and highlight data, colours…): never shown;
 *  nor those hidden by Property display or config.edn's :block-hidden-properties. */
export const builtinHidden = (k) => HIDDEN_PROPS.has(k) || k.startsWith('card-') || k.startsWith('hl-');
export const hiddenKey = (k) => builtinHidden(k) || CFG_HIDDEN.has(k) || RULES[k]?.show === 'hidden';
export const MARKERS = /^(TODO|DOING|DONE|LATER|NOW|WAITING|WAIT|CANCELED|CANCELLED|IN-PROGRESS|STARTED)(?=\s|$)/;
export const PROP = /^\s*([\p{L}\p{N}_.\/-]+)::(?:\s(.*)|$)/u;
const IMG = /\.(png|jpe?g|gif|webp|svg|bmp|avif|ico)(\?.*)?$/i;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The characters a #tag is made of (anything but a space and these: , ; ! ? " ' ( ) [ ] { } < > ` #).
 *  One rule for drawing tags (inline), reading them (pagesIn) and writing them (tagBody). */
const TAG_CH = '[^\\s,;!?"\'()[\\]{}<>`#]';
const TAG_AT = new RegExp(`^#(${TAG_CH}+)`); // a #tag at the start of the words left (inline)
const TAG_ONLY = new RegExp(`^${TAG_CH}+$`); // a name made only of tag characters (tagBody)
/** A #tag's page: a "." or ":" at its end is the sentence's, not the tag's ("see #v1.2." → v1.2). */
const tagEnd = (t) => t.replace(/[.:]+$/, '');
/** How a page's name is written after a "#": bare when it reads back as the same name, else in
 *  [[ ]] (a space or a comma in it, or a "." or ":" at its end, as in "U.S.": #U.S. would tag "U.S"). */
export const tagBody = (name) => (TAG_ONLY.test(name) && tagEnd(name) === name ? name : `[[${name}]]`);
/** The pages a note's words link to or tag: [[Page]], #tag, #[[Page]] (the filter buttons of linked
 *  references and of To-dos). A #tag is read as it is drawn (TAG_CH, tagEnd): #v1.2 is "v1.2". */
const LINKS_IN = new RegExp(`\\[\\[([^\\[\\]\\n]+?)\\]\\]|(?:^|[\\s(,])#(${TAG_CH}+)`, 'g');
export const pagesIn = (text) => {
  const out = []; // the page names found, in the order written
  // m[1]: the name inside [[ ]] (spaces around it trimmed); m[2]: a #tag (only its end trimmed)
  for (const m of String(text || '').matchAll(LINKS_IN)) out.push(m[1] !== undefined ? m[1].trim() : tagEnd(m[2]));
  return out.filter(Boolean); // (a tag that was only dots, "#...", names no page)
};
/** A tags:: or alias:: value's page names, as the core reads it (parse.rs split_list): split at the
 *  commas outside [[ ]] ("[[New York, NY]], travel" is two pages, not three), each without its "#"
 *  or [[ ]]. */
export function splitList(v) {
  const out = []; // the names found
  let depth = 0; // how many [[ are open at this point
  let cur = ''; // the item being read
  const push = () => {
    let x = cur.trim().replace(/^#/, ''); // spaces around it and a leading # go
    const m = x.match(/^\[\[([\s\S]*)\]\]$/); // written as [[name]]?
    if (m) x = m[1]; // then just the name
    x = x.trim(); // (spaces inside the brackets too)
    if (x) out.push(x); // an empty item (",,") names no page
  };
  for (let i = 0; i < v.length; i++) {
    const two = v.slice(i, i + 2); // this character and the next
    if (two === '[[') { depth++; cur += two; i++; } // a link opens
    else if (two === ']]') { depth--; cur += two; i++; } // a link closes
    else if (v[i] === ',' && depth <= 0) { push(); cur = ''; } // a comma outside links ends an item
    else cur += v[i]; // any other character belongs to the item
  }
  push(); // the last item
  return out;
}
/** Only web, mail and phone links open; anything else (javascript:, file:, …) stays text. */
// (leanoutliner:// links open a page or a note of these notes: App.openLink)
export const safeHref = (u) => (/^(https?:|mailto:|tel:|leanoutliner:)/i.test(u.trim()) ? u.trim() : null);

const link = (name, label, cls = 'pl') =>
  `<a class="${cls}" data-page="${esc(name)}" href="#">${label ?? esc(name)}</a>`;
// tags carry their '#' in a span, so a skin can hide or replace it
const tagLink = (name) => `<a class="tag" data-page="${esc(name)}" href="#"><span class="hash">#</span>${esc(name)}</a>`;

// Find matching ]] for [[ at i (nesting aware). Returns index after ]] or -1.
function closeBrackets(s, i) {
  let depth = 0;
  for (let j = i; j < s.length - 1; j++) {
    if (s[j] === '[' && s[j + 1] === '[') { depth++; j++; }
    else if (s[j] === ']' && s[j + 1] === ']') { depth--; j++; if (depth === 0) return j + 1; }
  }
  return -1;
}

// Index after the ')' matching the '(' at i (balanced, e.g. Wikipedia URLs), or -1.
function closeParen(s, i) {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '(') depth++;
    else if (s[j] === ')' && --depth === 0) return j + 1;
    else if (s[j] === '\n') return -1;
  }
  return -1;
}

// Logseq's size for a picture, written right after its link: ![a](../assets/a.png){:height 200, :width 300}
// (Logseq writes it with pr-str: height first, ", " between, whole pixels; it reads it as EDN, so any
// order, commas or not, decimals, one key alone). Logseq takes it only directly after the ")".
const SIZE_MAP = /^\{\s*(:[^}\r\n]*)\}/;
const sizeOf = (attrs, k) => Math.round(attrs?.match(new RegExp(`:${k}\\s+"?(\\d+(?:\\.\\d*)?)`))?.[1] || 0);

/** A picture: <span class="pic"> around the <img>, whose data-md is its link as written (editor.js
 *  finds it again there to resize it). With a size it shows at that width (its own shape, so never
 *  stretched), or that height when only that is given; without one it is kept small (app.css). */
function image(alt, url, attrs, md) {
  const u = url.trim();
  let src = null;
  // a picture on the old, open web (http://) is never fetched: anyone on the way could watch or
  // swap it. Its address stays a plain link, which opens in the browser (Build 34)
  if (/^http:/i.test(u)) {
    let site = u;
    try { site = new URL(u).host || u; } catch { /* not a whole address: shown as written */ }
    return `<span class="pic-off" title="${esc(u)}">Picture not shown: it uses the old, open web · <a class="ext" href="${esc(u)}" target="_blank" rel="noopener">${esc(site)}</a></span>`;
  }
  if (/^https:/i.test(u) || /^data:image\//i.test(u)) src = u;
  // (a file in the notes folder; never \\server\share or //server: Windows would connect there)
  else if (!/^[a-z]+:/i.test(u) && !/^[\\/]{2}|^\\|:/.test(u)) src = assetUrl(u);
  if (!src) return esc(alt || u);
  if (!IMG.test(u) && !/^data:image\//i.test(u)) {
    let name = u.split('/').pop() || u;
    try { name = decodeURIComponent(name); } catch { /* a stray % stays as written */ }
    return `<span class="file" title="${esc(u)}">📎 ${esc(alt || name)}</span>`;
  }
  const w = sizeOf(attrs, 'width');
  const h = sizeOf(attrs, 'height');
  const size = w ? ` width="${w}"${h ? ` height="${h}"` : ''}` : h ? ` style="height:${h}px"` : '';
  return `<span class="pic"><img class="img${size ? ' sized' : ''}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer"${size} data-md="${esc(md)}"></span>`;
}

/** text with the k-th (from 0) picture link `md` followed by its size the way Logseq writes it,
 *  {:height h, :width w}, in place of a size there already (other keys in it stay); w 0: no size. */
export function withPictureSize(text, md, k, w, h) {
  let at = -1;
  for (let n = 0; n <= k; n++) if ((at = text.indexOf(md, at + 1)) < 0) return text;
  const end = at + md.length;
  const old = text.slice(end).match(SIZE_MAP);
  const rest = (old?.[1] ?? '').replace(/:(height|width)\s+[^\s,}]+[\s,]*/g, '').replace(/[\s,]+$/, '');
  const map = w ? `{:height ${h}, :width ${w}${rest ? ', ' + rest : ''}}` : rest ? `{${rest}}` : '';
  return text.slice(0, end) + map + text.slice(end + (old?.[0].length ?? 0));
}

/** Inline code's places in `s` ([start, end) of each `…`), as inline() reads them. */
function codeSpans(s) {
  const out = [];
  for (let i = s.indexOf('`'); i >= 0; i = s.indexOf('`', i)) {
    const m = s.slice(i).match(/^(`+)([\s\S]*?)\1/);
    if (!m) { i += s.slice(i).match(/^`+/)[0].length; continue; }
    out.push([i, i + m[0].length]);
    i += m[0].length;
  }
  return out;
}

/** A note's words as HTML. `nolink`: inside a link's own label, where another link can't go (an <a>
 *  inside an <a>): pages, tags and addresses there are plain words. */
export function inline(s, nolink = false) {
  // (a formula and inline code that overlap: the code wins, as `$x$` is code)
  const code = s.includes('`') ? codeSpans(s) : [];
  const maths = findMath(s).filter((m) => !code.some(([a, b]) => m.start < b && a < m.end));
  let mk = 0;
  let out = '';
  let i = 0;
  let prev = ' ';
  while (i < s.length) {
    while (mk < maths.length && maths[mk].start < i) mk++;
    if (mk < maths.length && maths[mk].start === i) {
      const m = maths[mk];
      out += `<span class="math${m.display ? ' display' : ''}">${tex(m.tex)}</span>`;
      i = m.end; prev = '$'; mk++; continue;
    }
    const c = s[i];
    const rest = s.slice(i);
    let m;
    if (c === '`' && (m = rest.match(/^(`+)([\s\S]*?)\1/))) {
      out += `<code>${esc(m[2])}</code>`; i += m[0].length; prev = '`'; continue;
    }
    if (rest.startsWith('{{cloze') && (m = rest.match(/^\{\{cloze\s+([\s\S]*?)\}\}/))) { // a flashcard's hidden words
      out += `<span class="cloze">${inline(m[1], nolink)}</span>`; i += m[0].length; prev = '}'; continue;
    }
    if (!nolink && rest.startsWith('{{') && (m = rest.match(/^\{\{(?:video|youtube)\s+(\S+?)\s*\}\}/)) && youtube(m[1])) { // Logseq's video, as its picture
      out += videoHtml(youtube(m[1])); i += m[0].length; prev = '}'; continue;
    }
    if (rest.startsWith('{{') && (m = rest.match(/^\{\{[\s\S]*?\}\}/))) {
      out += `<span class="macro">${esc(m[0])}</span>`; i += m[0].length; prev = '}'; continue;
    }
    if (!nolink && rest.startsWith('((') && (m = rest.match(/^\(\(([0-9a-fA-F-]{36})\)\)/))) {
      // the note it names shows here once found (App.blockRefs fills data-ref; a click goes to it)
      out += `<span class="macro bref" data-auto data-ref="${m[1].toLowerCase()}" title="Block reference">↗ block</span>`; i += m[0].length; prev = ')'; continue;
    }
    // underline, as Logseq's / menu writes it (<ins>…</ins>; <u> too)
    if (c === '<' && (m = rest.match(/^<(ins|u)>([\s\S]*?)<\/\1>/i))) { out += `<ins>${inline(m[2], nolink)}</ins>`; i += m[0].length; prev = '>'; continue; }
    if (rest.startsWith('[[')) {
      const end = closeBrackets(s, i);
      if (end > 0) { const n = s.slice(i + 2, end - 2).trim(); out += nolink ? esc(n) : link(n); i = end; prev = ']'; continue; }
    }
    if (c === '#' && !nolink && /[\s(,]/.test(prev)) {
      if (rest.startsWith('#[[')) {
        const end = closeBrackets(s, i + 1);
        if (end > 0) { const n = s.slice(i + 3, end - 2).trim(); out += tagLink(n); i = end; prev = ']'; continue; }
      }
      if ((m = rest.match(TAG_AT))) {
        const t = tagEnd(m[1]); // (a "." or ":" at its end is the sentence's)
        if (t) { out += tagLink(t); i += 1 + t.length; prev = 'x'; continue; }
      }
    }
    // [label](url), ![alt](url){:width 200}, [label]([[Page]])
    if ((c === '[' || (c === '!' && s[i + 1] === '[')) && (m = rest.match(/^!?\[([^\]\n]*)\]\(/))) {
      const close = closeParen(s, i + m[0].length - 1);
      if (close > 0) {
        const label = m[1];
        const url = s.slice(i + m[0].length, close - 1);
        let after = close;
        let attrs = null;
        const am = s.slice(close).match(SIZE_MAP);
        if (am) { attrs = am[1]; after = close + am[0].length; }
        const page = url.match(/^\[\[(.+)\]\]$/);
        if (c === '!') out += image(label, url, attrs, s.slice(i, close));
        else if (nolink) out += inline(label, true) || esc(url);
        else if (page) out += link(page[1].trim(), inline(label, true) || esc(page[1]), 'pl lbl'); // (its own words: no [[ ]] shown)
        else {
          const href = safeHref(url);
          out += href ? `<a class="ext" href="${esc(href)}" target="_blank" rel="noopener">${inline(label, true) || esc(url)}</a>` : `<span class="ext-off" title="${esc(url)}">${inline(label) || esc(url)}</span>`;
        }
        i = after; prev = ')'; continue;
      }
    }
    if (!nolink && /[\s(]/.test(prev) && (m = rest.match(/^(?:https?|leanoutliner):\/\/[^\s<>]+/))) {
      let u = m[0];
      // trailing punctuation isn't part of the address; ')' only when unbalanced
      for (;;) {
        if (/[.,;:!?'"]$/.test(u)) u = u.slice(0, -1);
        else if (u.endsWith(')') && (u.match(/\(/g) || []).length < (u.match(/\)/g) || []).length) u = u.slice(0, -1);
        else break;
      }
      out += `<a class="ext" href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a>`;
      i += u.length; prev = 'x'; continue;
    }
    if ((m = rest.match(/^\*\*([\s\S]+?)\*\*/)) || (m = rest.match(/^__([\s\S]+?)__/))) {
      out += `<strong>${inline(m[1], nolink)}</strong>`; i += m[0].length; prev = '*'; continue;
    }
    if ((m = rest.match(/^~~([\s\S]+?)~~/))) { out += `<s>${inline(m[1], nolink)}</s>`; i += m[0].length; prev = '~'; continue; }
    if ((m = rest.match(/^\^\^([\s\S]+?)\^\^/)) || (m = rest.match(/^==([\s\S]+?)==/))) {
      out += `<mark>${inline(m[1], nolink)}</mark>`; i += m[0].length; prev = '='; continue;
    }
    if (/[\s(]/.test(prev) && ((m = rest.match(/^\*([^\s*][^*]*?)\*/)) || (m = rest.match(/^_([^\s_][^_]*?)_(?![\p{L}\p{N}])/u)))) {
      out += `<em>${inline(m[1], nolink)}</em>`; i += m[0].length; prev = '*'; continue;
    }
    out += esc(c);
    prev = c;
    i++;
  }
  return out;
}

/** `<2026-10-26 Mon 10:00 .+1d>` → {date:[y,m,d], time, repeat} */
export function parseStamp(s) {
  const m = s.match(/<(\d{4})-(\d{2})-(\d{2})(?:\s+[A-Za-z]{2,3})?(?:\s+(\d{1,2}:\d{2}))?(?:\s+((?:\.\+|\+\+|\+)\d+[hdwmy]))?\s*>/);
  return m ? { date: [+m[1], +m[2], +m[3]], time: m[4] || null, repeat: m[5] || null } : null;
}

export const stampText = ([y, m, d], time, repeat) => {
  const dt = new Date(y, m - 1, d);
  return `<${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} ${DAYS[dt.getDay()]}${time ? ' ' + time : ''}${repeat ? ' ' + repeat : ''}>`;
};

/** Day number of a date, to count the days between two.
 *  @param {number[]} ymd  a date as [year, month, day] */
const dayNum = ([y, m, d]) => Math.round(new Date(y, m - 1, d).getTime() / 864e5);

/** A time (seconds since 1970, local) in few words: "Today 14:05", "Yesterday 09:12", else "Oct 24"
 *  (", 2025" in another year, or always with `year`), then ", 14:05" with `time`. */
export function whenText(secs, { time = true, year = false, now = new Date() } = {}) {
  if (!secs) return '';
  const d = new Date(secs * 1000);
  const hm = nowTime(d);
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const ago = Math.round((day(now) - day(d)) / 864e5);
  if (ago === 0) return `Today ${hm}`;
  if (ago === 1) return `Yesterday ${hm}`;
  const y = year || d.getFullYear() !== now.getFullYear() ? `, ${d.getFullYear()}` : '';
  return `${MONTHS[d.getMonth()]} ${d.getDate()}${y}${time ? `, ${hm}` : ''}`;
}

/** "Mon, Oct 27" / "Today" / "Tomorrow" */
export function niceDate(date) {
  const diff = dayNum(date) - dayNum(today());
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  const dt = new Date(date[0], date[1] - 1, date[2]);
  const yr = date[0] !== today()[0] ? ` ${date[0]}` : '';
  return `${DAYS[dt.getDay()]}, ${MONTHS[dt.getMonth()]} ${dt.getDate()}${yr}`;
}

/** Date chips for SCHEDULED/DEADLINE. `open`: the to-do isn't done (overdue colouring). */
export function datesHtml(dates, open = true) {
  if (!dates?.length) return '';
  const t = dayNum(today());
  return '<div class="dates">' + dates.map((d) => {
    const n = dayNum(d.date);
    const cls = !open ? '' : n < t ? ' overdue' : n === t ? ' due' : '';
    const icon = d.kind === 'deadline' ? '⚑' : '◷';
    const label = d.kind === 'deadline' ? 'Deadline' : 'Scheduled';
    return `<span class="date-chip${cls}" title="${label}${d.repeat ? ', repeats ' + esc(d.repeat) : ''}">${icon} ${label} ${esc(niceDate(d.date))}${d.time ? ' ' + esc(d.time) : ''}${d.repeat ? ' ↻' : ''}</span>`;
  }).join('') + '</div>';
}

// #+BEGIN_… blocks (Logseq) and "> [!KIND]" quotes (GitHub, Obsidian) that show as coloured boxes
const CALLOUT = { NOTE: 'Note', TIP: 'Tip', IMPORTANT: 'Important', WARNING: 'Warning', CAUTION: 'Caution', PINNED: 'Pinned' };
const KIND_ALIAS = { INFO: 'NOTE', HINT: 'TIP', SUCCESS: 'TIP', CHECK: 'TIP', DONE: 'TIP', QUESTION: 'IMPORTANT', HELP: 'IMPORTANT', FAQ: 'IMPORTANT',
  ATTENTION: 'WARNING', FAILURE: 'CAUTION', FAIL: 'CAUTION', MISSING: 'CAUTION', DANGER: 'CAUTION', ERROR: 'CAUTION', BUG: 'CAUTION' };
/** The inside of a box: its lines, with code fences and ">" quotes inside it shown as such. */
function boxBody(lines) {
  let html = '', code = null, q = null, inl = false;
  const put = (h, isInline) => { if (isInline && inl) html += '<br>'; html += h; inl = isInline; };
  const endQuote = () => { if (q) { put(quote(q), false); q = null; } };
  for (const l of lines) {
    const t = l.trim();
    if (code !== null) {
      if (t.startsWith('```')) { put(`<pre><code>${esc(code.join('\n'))}</code></pre>`, false); code = null; } else code.push(l);
      continue;
    }
    if (t.startsWith('```')) { endQuote(); code = []; continue; }
    const m = l.match(/^\s*>\s?(.*)$/);
    if (m) { (q ??= []).push(m[1]); continue; }
    endQuote();
    put(inline(l), true);
  }
  if (code !== null) put(`<pre><code>${esc(code.join('\n'))}</code></pre>`, false);
  endQuote();
  return html;
}
const callout = (kind, title, lines) => {
  const k = CALLOUT[kind] ? kind : KIND_ALIAS[kind] || 'NOTE';
  const body = boxBody(lines);
  return `<div class="callout c-${k.toLowerCase()}"><div class="callout-t"${title ? '' : ' data-auto'}>${title ? inline(title) : CALLOUT[kind] || esc(kind.charAt(0) + kind.slice(1).toLowerCase())}</div>${body ? `<div class="callout-b">${body}</div>` : ''}</div>`;
};
/** Whether line li's "#+BEGIN_KIND" has its "#+END_KIND" further down (outside code fences). */
export function hasEnd(lines, li, kind) {
  const end = '#+END_' + kind.toUpperCase();
  let fence = false;
  for (let k = li + 1; k < lines.length; k++) {
    const t = lines[k].trim();
    if (t.startsWith('```')) fence = !fence;
    else if (!fence && t.toUpperCase() === end) return true;
  }
  return false;
}
/** A #+BEGIN_KIND … #+END_KIND block. */
function special({ kind, lines }) {
  if (CALLOUT[kind]) return callout(kind, '', lines);
  if (kind === 'QUOTE') return `<blockquote>${lines.map((l) => inline(l)).join('<br>')}</blockquote>`;
  if (kind === 'SRC' || kind === 'EXAMPLE' || kind === 'QUERY') return `<pre><code>${esc(lines.join('\n'))}</code></pre>`;
  if (kind === 'CENTER') return `<div class="center">${lines.map((l) => inline(l)).join('<br>')}</div>`;
  if (kind === 'VERSE') return `<div class="verse">${lines.map((l) => inline(l)).join('\n')}</div>`; // spaces kept (app.css)
  return `<div>${lines.map((l) => inline(l)).join('<br>')}</div>`; // others: the lines as they are
}
/** Lines starting with ">": a quote, or a coloured box when the first says [!KIND] (and a title). */
function quote(lines) {
  const m = lines[0].match(/^\[!([\w-]+)\][+-]?\s*(.*)$/);
  if (m) return callout(m[1].toUpperCase(), m[2], lines.slice(1));
  return `<blockquote>${lines.map((l) => inline(l)).join('<br>')}</blockquote>`;
}

// Markdown tables (Build 44): a row of cells between "|"s, then a line of dashes ("|---|:--:|", its
// colons say which way a column lines up), then the other rows. Drawn as a table; without the dashes
// line the rows stay as typed. find.js uses the same two helpers, so it never marks a "|" or the dashes.
const TROW = /^\s*\|.*\|\s*$/;
const TDASH = /^\s*\|\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|\s*$/;
/** How many lines from line li on are one table (its heading row, the dashes, its rows), else 0. */
export function tableLines(lines, li) {
  if (li + 1 >= lines.length || !TROW.test(lines[li]) || !TDASH.test(lines[li + 1])) return 0;
  let n = 2;
  while (li + n < lines.length && TROW.test(lines[li + n])) n++;
  return n;
}
/** A row's cells as [start, end) places in its line, each without the spaces around it. A "|" after a
 *  "\" or inside `code` is part of a cell. */
export function tableCells(line) {
  const bars = [];
  let code = false;
  for (let k = 0; k < line.length; k++) {
    const c = line[k];
    if (c === '\\') { k++; continue; }
    if (c === '`') code = !code;
    else if (c === '|' && !code) bars.push(k);
  }
  if (code) { bars.length = 0; for (let k = 0; k < line.length; k++) if (line[k] === '|' && line[k - 1] !== '\\') bars.push(k); } // (a lone ` isn't code)
  const out = [];
  for (let k = 0; k + 1 < bars.length; k++) {
    let a = bars[k] + 1, b = bars[k + 1];
    while (a < b && /\s/.test(line[a])) a++;
    while (b > a && /\s/.test(line[b - 1])) b--;
    out.push([a, b]);
  }
  return out;
}
function table(lines) {
  const cells = (l) => tableCells(l).map(([a, b]) => l.slice(a, b).replace(/\\\|/g, '|'));
  const head = cells(lines[0]);
  const align = cells(lines[1]).map((d) => (d.startsWith(':') && d.endsWith(':') && d.length > 1 ? 'c' : d.endsWith(':') ? 'r' : ''));
  const row = (c, tag) => '<tr>' + head.map((_, k) => `<${tag}${align[k] ? ` class="ta-${align[k]}"` : ''}>${inline(c[k] ?? '')}</${tag}>`).join('') + '</tr>';
  return `<div class="tbl-wrap"><table class="tbl"><thead>${row(head, 'th')}</thead><tbody>${lines.slice(2).map((l) => row(cells(l), 'td')).join('')}</tbody></table></div>`;
}

// Full block: marker, priority, heading, properties, dates, drawers, code fences, display math,
// #+BEGIN_… blocks, tables, quotes and coloured boxes.
// Returns { html, marker, priority, props, dates, heading, bg } (props = the visible properties;
// heading = 1–6 when the first line is a "#" heading, or for Logseq's auto heading (heading:: true:
// one size smaller than its level, at depth 0 a "##"), else 0; bg = its background-color:: value).
/** A note drawn as HTML. Never throws: if drawing it fails (a note no rule expected), it shows as
 *  its plain words, so one odd note can't blank a whole page, the Journals list or search. */
export function renderBlock(text, depth = 0) {
  try {
    return drawBlock(text, depth);
  } catch (e) {
    console.error('a note could not be drawn', e);
    return { html: `<span class="raw">${esc(text)}</span>`, marker: null, priority: null, props: [], dates: [], heading: 0, bg: '' };
  }
}

function drawBlock(text, depth = 0) {
  const lines = text.split('\n');
  const body = [];
  const props = [];
  const dates = [];
  let auto = false, bg = '', mark = '';
  let fence = null;
  let mathBlock = null;
  let drawer = false;
  let block = null; // #+BEGIN_KIND … #+END_KIND
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const t = line.trim();
    if (block !== null) { // (a "#+END_…" inside a code fence in the box doesn't end it)
      if (!block.fence && t.toUpperCase() === '#+END_' + block.kind) { body.push({ special: block }); block = null; continue; }
      if (t.startsWith('```')) block.fence = !block.fence;
      block.lines.push(line);
      continue;
    }
    if (fence !== null) {
      if (t.startsWith('```')) { body.push({ code: fence.join('\n') }); fence = null; }
      else fence.push(line);
      continue;
    }
    if (mathBlock !== null) {
      if (t === '$$') { body.push({ math: mathBlock.join('\n') }); mathBlock = null; }
      else mathBlock.push(line);
      continue;
    }
    if (drawer) { if (/^:END:$/i.test(t)) drawer = false; continue; }
    if (/^:[A-Za-z-]+:$/.test(t)) { drawer = true; continue; } // :LOGBOOK: … :END:
    if (t.startsWith('```')) { fence = []; continue; }
    if (t === '$$') { mathBlock = []; continue; }
    // a box only when its "#+END_…" follows (else the line shows as typed, and the rest stays itself)
    const begin = t.match(/^#\+BEGIN_(\w+)/i);
    if (begin && hasEnd(lines, li, begin[1])) { block = { kind: begin[1].toUpperCase(), lines: [], fence: false }; continue; }
    const sd = t.match(/^(SCHEDULED|DEADLINE):\s*(<[^>]*>)(.*)$/);
    if (sd) {
      const st = parseStamp(sd[2]);
      if (st) {
        dates.push({ kind: sd[1] === 'DEADLINE' ? 'deadline' : 'scheduled', ...st });
        if (sd[3].trim()) body.push({ text: sd[3].trim() }); // (words written after the date show, never hidden)
        continue;
      }
    }
    const tn = tableLines(lines, li);
    if (tn) { body.push({ table: lines.slice(li, li + tn) }); li += tn - 1; continue; }
    const pm = line.match(PROP);
    if (pm) {
      const k = pm[1].toLowerCase();
      if (RULES[k]?.mark && !mark) mark = RULES[k].mark; // (a hidden one can still mark its note)
      if (!hiddenKey(k)) props.push([k, pm[2] ?? '']);
      else if (k === 'heading') auto = /^true$/i.test((pm[2] ?? '').trim());
      else if (k === 'background-color' || k === 'background_color') bg = (pm[2] ?? '').trim();
      continue;
    }
    const q = line.match(/^\s*>\s?(.*)$/);
    if (q) { // a quote: lines starting with ">" belong together
      const last = body[body.length - 1];
      if (last?.quote) last.quote.push(q[1]); else body.push({ quote: [q[1]] });
      continue;
    }
    body.push({ text: line });
  }
  if (fence !== null) body.push({ code: fence.join('\n') });
  if (mathBlock !== null) body.push({ math: mathBlock.join('\n') });
  if (block !== null) body.push({ special: block }); // (can't happen: hasEnd)

  let marker = null;
  let priority = null;
  let heading = 0;
  let html = '';
  body.forEach((b, idx) => {
    if (b.code !== undefined) { html += `<pre><code>${esc(b.code)}</code></pre>`; return; }
    if (b.math !== undefined) { html += `<div class="math display">${tex(b.math)}</div>`; return; }
    if (b.special) { html += special(b.special); return; }
    if (b.quote) { html += quote(b.quote); return; }
    if (b.table) { html += table(b.table); return; }
    let t = b.text;
    if (idx === 0) {
      const mm = t.match(MARKERS);
      if (mm) { marker = mm[1]; t = t.slice(mm[0].length).replace(/^\s/, ''); }
      const pr = t.match(/^\[#([A-Ca-c])\]\s?/) || t.match(/\s\[#([A-Ca-c])\](?=\s|$)/);
      if (pr) { priority = pr[1].toUpperCase(); t = t.replace(pr[0], ''); }
      const h = t.match(/^(#{1,6})\s+(.*)$/);
      if (h) { heading = h[1].length; html += `<span class="h h${heading}">${inline(h[2])}</span>`; return; }
      // Logseq's auto heading (its "#"s win when it has both, as in Logseq)
      if (auto) { heading = Math.min(depth + 2, 6); html += `<span class="h h${heading}">${inline(t)}</span>`; return; }
    }
    if (html && !html.endsWith('</pre>') && !html.endsWith('</div>') && !html.endsWith('</blockquote>')) html += '<br>';
    html += inline(t);
  });
  return { html, marker, priority, props, dates, heading, bg, mark };
}

/** Drop bookkeeping properties (ids, fold state, flashcard and highlight data). */
export function visibleProps(props) {
  return props.filter(([k]) => !hiddenKey(k));
}

export function propsHtml(props) {
  props = props.filter(([k]) => !hiddenKey(k));
  if (!props.length) return '';
  const icons = [], rows = [];
  for (const [k, v] of props) {
    const r = RULES[k];
    if (r?.show === 'icon') { // a small sign at the end of the note; its words on hover (and to a screen reader)
      icons.push(`<span class="prop-icon" data-prop="${esc(k)}" role="img" aria-label="${esc(k)}: ${esc(v)}" title="${esc(k)}: ${esc(v)}">${esc(r.icon)}</span>`);
      continue;
    }
    const vals = (k === 'tags' || k === 'tag' || k === 'alias' || k === 'aliases')
      ? splitList(v).map((n) => link(n)).join(', ') // (a comma inside [[ ]] is part of the name: audit finding 9, Nov 23)
      : inline(v);
    rows.push(`<span class="prop${r?.show === 'quiet' ? ' prop-quiet' : ''}"><span class="pk" data-prop="${esc(k)}">${esc(k)}</span><span class="pv">${vals}</span></span>`);
  }
  return (rows.length ? '<div class="props">' + rows.join('') + '</div>' : '') + (icons.length ? `<span class="prop-icons">${icons.join('')}</span>` : '');
}

// ---------------------------------------------------------------------------
// YouTube videos (Build 38, he asked): Logseq's own `{{video <address>}}` (and `{{youtube <address>}}`),
// so a note works in both. Shown as the video's picture with a play button; YouTube's player is
// loaded only when it's clicked (playVideo), from youtube-nocookie.com (no tracking cookies), the one
// address the window's CSP lets a frame come from. Anything that isn't a YouTube address stays as
// written (a macro).

/** A YouTube address → {id, start (seconds)}, else null. Takes youtube.com/watch?v=, youtu.be/,
 *  /shorts/, /embed/, /live/, m. and music. ones; t= or start= as 90, 90s or 1h2m3s. */
export function youtube(address) {
  let u;
  try { u = new URL(address); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.split('/')[1];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const p = u.pathname.split('/');
    id = u.pathname === '/watch' ? u.searchParams.get('v') : ['shorts', 'embed', 'live', 'v'].includes(p[1]) ? p[2] : null;
  }
  if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
  const t = u.searchParams.get('t') || u.searchParams.get('start') || '';
  const hms = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  const start = hms ? (+(hms[1] || 0)) * 3600 + (+(hms[2] || 0)) * 60 + (+(hms[3] || 0)) : 0;
  return { id, start };
}

function videoHtml({ id, start }) {
  return `<span class="yt" data-yt="${id}" data-start="${start}"><img class="yt-pic" src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="YouTube video" loading="lazy" referrerpolicy="no-referrer" draggable="false"><button type="button" class="yt-play" aria-label="Play the video"><svg viewBox="0 0 68 48" aria-hidden="true"><path d="M66.5 7.7a8.5 8.5 0 0 0-6-6C55.3.3 34 .3 34 .3S12.7.3 7.5 1.7a8.5 8.5 0 0 0-6 6C.2 13 .2 24 .2 24s0 11 1.3 16.3a8.5 8.5 0 0 0 6 6C12.7 47.7 34 47.7 34 47.7s21.3 0 26.5-1.4a8.5 8.5 0 0 0 6-6C67.8 35 67.8 24 67.8 24s0-11-1.3-16.3z"/><path d="M27 34l18-10-18-10z" fill="#fff"/></svg></button></span>`;
}

/** Swap a video's picture for YouTube's player, playing (a click on it, editor.js). On Android the
 *  video opens outside the app instead, with `openOutside` (the app's own open-a-link route): Android
 *  gives every frame of the page the app's LeanAndroid bridge, a YouTube player's frame too (review
 *  claim 2). */
export function playVideo(el, openOutside) {
  if (!el?.dataset.yt || el.querySelector('iframe')) return;
  const id = el.dataset.yt;
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return;
  if (window.LeanAndroid) {
    openOutside?.(`https://www.youtube.com/watch?v=${id}${+el.dataset.start ? '&t=' + +el.dataset.start + 's' : ''}`);
    return;
  }
  const f = document.createElement('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0${+el.dataset.start ? '&start=' + +el.dataset.start : ''}`;
  f.title = 'YouTube video';
  f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  f.allowFullscreen = true;
  f.referrerPolicy = 'strict-origin-when-cross-origin'; // (YouTube's player needs to know the page's origin)
  f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
  el.replaceChildren(f);
  el.classList.add('playing');
}
