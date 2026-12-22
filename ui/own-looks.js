// Looks of his own (0.7.1, he asked, Dec 22, 2026): a small text file of colours in the notes folder
// (core app/own_looks.rs) shows up as one more look. It takes ten named plain colours and nothing else
// (no CSS, no web addresses), and only ever draws thinky, or thinky night, in those colours.
import { esc } from './render.js';

/** `pct`% of colour a in colour b */
const mix = (a, pct, b) => `color-mix(in srgb, ${a} ${pct}%, ${b})`;
// Each name in the file: the look's token that holds it (what a new file starts from), and every token it sets.
/** @type {Record<string, [string, (c: string) => Record<string, string>]>} */
const NAMES = {
  background: ['bg', (c) => ({ bg: c, surface: c, 'surface-2': mix('var(--side-bg)', 45, c), 'edit-bg': mix('var(--side-bg)', 45, c), 'refgrp-bg': c, 'btn-bg': c })],
  menu: ['side-bg', (c) => ({ 'side-bg': c, 'props-bg': c })],
  words: ['ink', (c) => ({ ink: c, 'ink-soft': mix(c, 80, 'var(--bg)') })],
  'faint words': ['ink-faint', (c) => ({ 'ink-faint': c, 'bullet-ink': mix(c, 75, 'var(--bg)'), 'check-border': `1.6px solid ${c}` })],
  lines: ['line', (c) => ({ line: c, 'line-soft': mix(c, 65, 'var(--bg)'), 'guide-ink': c, 'refgrp-border': `1px solid ${c}`, 'btn-border': `1px solid ${c}` })],
  buttons: ['accent', (c) => ({ accent: c, 'accent-ink': bright(c) ? '#1D1A2E' : '#FFFFFF', 'check-tick': bright(c) ? '#1D1A2E' : '#FFFFFF', 'accent-tint': mix(c, 13, 'var(--bg)') })],
  links: ['link', (c) => ({ link: c, 'link-line': mix(c, 45, 'transparent') })],
  tags: ['tag-bg', (c) => ({ 'tag-bg': c })],
  'tag words': ['tag-ink', (c) => ({ 'tag-ink': c })],
  highlight: ['mark-bg', (c) => ({ 'mark-bg': c })],
};

// a plain #rgb or #rrggbb: the only kind of value that ever reaches the page's styles
const isColour = (v) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v);
/** whether dark words read better on it than white ones */
function bright(c) {
  const h = c.length === 4 ? [...c.slice(1)].map((x) => x + x).join('') : c.slice(1);
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 150;
}

/** What a colours file says: {name, dark, colours: {name: "#…"}, wrong: [what isn't clear, by line]}. */
export function readLook(text) {
  const out = { name: '', dark: false, colours: {}, wrong: [] };
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim(), at = line.indexOf(':');
    if (!line) return;
    const key = line.slice(0, at).trim().toLowerCase(), val = line.slice(at + 1).trim();
    const say = (words) => out.wrong.push(`Line ${i + 1}: ${words}`);
    if (at < 1) say(`“${line.slice(0, 30)}” has no “:” after its name`);
    else if (key === 'name') out.name = val.slice(0, 30);
    else if (key === 'kind') { if (/^(day|night)$/i.test(val)) out.dark = /^night$/i.test(val); else say('kind is day or night'); }
    else if (!Object.hasOwn(NAMES, key)) say(`“${key.slice(0, 30)}” isn’t a colour’s name here`);
    else if (!isColour(val)) say(`“${val.slice(0, 30)}” isn’t a colour like #2E3A87`);
    else out.colours[key] = val;
  });
  return out;
}

/** Its id among the looks (safe inside a quoted attribute, whatever the file is called). */
export const ownId = (file) => 'own-' + encodeURIComponent(file);
/** The look a colours file makes, as an entry of app.js SKINS. `where`: the folder's path, for its card. */
export function ownLook({ file, text }, where) {
  const look = readLook(text);
  return { id: ownId(file), name: look.name || file.replace(/\.txt$/i, ''), dark: look.dark,
    note: look.wrong[0] ? `${look.wrong[0]} (${where}/${file})` : `Yours: ${where}/${file}`, css: lookCss(look) };
}
/** Its tokens: all of thinky's (or thinky night's), then the colours the file gives. */
function lookCss(look) {
  const base = `[data-skin="${look.dark ? 'thinkynight' : 'thinky'}"]`;
  let all = '';
  for (const s of document.styleSheets) {
    if (!s.href?.endsWith('/skins.css')) continue;
    for (const r of s.cssRules) if (r instanceof CSSStyleRule && r.selectorText.split(', ').includes(base)) all += r.style.cssText;
  }
  // (no drawing low in the menu: it is cut in thinky's own colours)
  const mine = Object.entries(look.colours).flatMap(([k, c]) => Object.entries(NAMES[k][1](c)));
  return all + '--side-art: none; --side-art-show: none; --btn-shadow: none;' + mine.map(([t, v]) => `--${t}: ${v};`).join('');
}

/** Puts his looks' styles in the page (boot.js does the same before the first paint, from what was kept:
 *  its style comes before skins.css there, hence the doubled selector, which wins from anywhere). */
export function wearOwnLooks(looks) {
  const el = document.getElementById('own-looks') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'own-looks' }));
  el.textContent = looks.map((l) => `[data-skin][data-skin="${l.id}"] { ${l.css} }`).join('\n');
}

/** The tokens a new colours file starts from, and its words with their colours as seen now ({token: '#rrggbb'}). */
export const START_TOKENS = Object.values(NAMES).map(([token]) => token);
export const startText = (dark, seen) => `name: My colours\nkind: ${dark ? 'night' : 'day'}\n\n`
  + Object.entries(NAMES).map(([k, [token]]) => `${k}: ${seen[token]}\n`).join('');

/** Settings → Look: the one line under the looks (he asked, Dec 22: "make sure it doesn't clutter up the settings page"). */
export const ownLine = (where) => `<p class="note own-line">Want your own colours? <button type="button" class="link own-start">Start from this look</button>: a small text file in ${esc(where)}, shown here as one more look.</p>`;
