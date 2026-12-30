/** The glass looks' liquid (skins.css --liquid): what floats over the notes is one kind of drop. Drops that
 *  come within REACH / 2 of each other flow into one outline with a soft neck, and part again when they move
 *  away; what opens overshoots a little and settles. Other looks never come here (liquidOn).
 *
 *  How: every drop is a rounded box given as a signed distance (below 0 inside). A smooth minimum of the
 *  distances is the joined shape, traced once a frame into a mask for ONE sheet of glass, because two
 *  sheets with a blur each always show a seam where they overlap. (A mask, not a clip-path: inside a frame with
 *  round corners Chrome doesn't clip the blur.) */
import { motionOn, springTo, growing } from './dom.js';

export const REACH = 30; // px: drops start to join when half of this apart (Apple's "spacing" does the same job)
export const SOFT = { s: 0.55, z: 0.70 }; // 0.55 s with a bounce of 0.3 (z is 1 less the bounce): 5% too far, then back; dom.js SPRING_S has none

/** What opens (menus, search, the calendar): quicker than SOFT, and half the swing: 2.5% too far, at rest in under half a second.
 *  Close to what others measured of an iPhone's own glass menus (17 rad/s, damping 0.76); he found 0.55 s and up to 13%
 *  "too pronounced or slow" (Dec 30). skins.css --pop-soft is the same spring. */
export const OPEN = { s: 0.37, z: 0.76 };

/** SOFT for something that travels px: the bounce is never more than about 4 px, so a long list opening settles as
 *  calmly as a short one. */
export const softFor = (px) => { const l = Math.log(Math.min(.046, 4 / Math.max(1, Math.abs(px)))); return { s: SOFT.s, z: Math.min(.99, -l / Math.hypot(Math.PI, l)) }; };
/** A phone: the glass moves whole, a finished picture that the phone's graphics can slide by itself. (The liquid outline is
 *  cut anew in every frame, with everything behind it: too much for a phone to do 60 times a second.) */
export const whole = () => matchMedia('(pointer: coarse)').matches;
export const liquidOn = () => getComputedStyle(document.documentElement).getPropertyValue('--liquid').trim() === '1';

/** Distance from a point to a drop { x, y, w, h, r, b }, and which way its edge faces there (out[1], out[2]).
 *  b: how far its right edge is pushed out in the middle by its own speed. arm: a second box that is part of it (a "+"). */
function reach(d, px, py, out) {
  if (d.arm) { const e = reach(d.arm, px, py, out), x = out[1], y = out[2], f = reach({ ...d, arm: null }, px, py, out); if (f < e) return f; out[1] = x; out[2] = y; return e; }
  const cx = d.x + d.w / 2, cy = d.y + d.h / 2, r = Math.min(d.r, d.w / 2, d.h / 2);
  if (d.b && px > cx) { const t = (py - cy) / (d.h / 2); if (t > -1 && t < 1) px -= d.b * (1 - t * t) ** 2; }
  const sx = px < cx ? -1 : 1, sy = py < cy ? -1 : 1;
  const qx = Math.abs(px - cx) - d.w / 2 + r, qy = Math.abs(py - cy) - d.h / 2 + r;
  if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; out[1] = sx * qx / l; out[2] = sy * qy / l; return l - r; }
  if (qx > qy) { out[1] = sx; out[2] = 0; return qx - r; }
  out[1] = 0; out[2] = sy; return qy - r;
}
/** The joined distance of several drops. Edges that face the same way don't swell where they run on into each other. */
const a = [0, 0, 0], b = [0, 0, 0];
export function joined(drops, px, py, R = REACH, soft = 0) {
  let d = Infinity;
  for (const p of drops) {
    if (p.w < 1 || p.h < 1) continue;
    const e = reach(p, px, py, b);
    if (d === Infinity) { d = e; a[1] = b[1]; a[2] = b[2]; continue; }
    const k = R * Math.min(1, Math.max(soft, 1 - a[1] * b[1] - a[2] * b[2])), h = k > 0 ? Math.max(0, k - Math.abs(d - e)) / k : 0;
    if (e < d) { a[1] = b[1]; a[2] = b[2]; }
    d = Math.min(d, e) - h * h * k / 4;
  }
  return d;
}
/** The closed curves where f(x, y) is 0, over a box, as an SVG path (marching squares, corners rounded off by
 *  curves through the middles). Coordinates are relative to the box. */
export function outline(f, box, step = 6) {
  const nx = Math.ceil(box.w / step) + 3, ny = Math.ceil(box.h / step) + 3, v = new Float32Array(nx * ny);
  v.fill(1); // (outside at the rim, so every curve closes)
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1;) {
    const d = f(box.x + (i - 1) * step, box.y + (j - 1) * step) || 1e-6;
    for (let n = Math.max(1, Math.floor((Math.abs(d) - REACH / 4) / step)); n > 0 && i < nx - 1; n--) v[j * nx + i++] = d; // (far from any edge: no need to ask again until near one)
  }
  const next = new Map(); // from one crossed cell edge to the next; an edge is 2 * cell (its top) or 2 * cell + 1 (its left)
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = j * nx + i, A = v[c] < 0, B = v[c + 1] < 0, C = v[c + nx + 1] < 0, D = v[c + nx] < 0;
    const n = +A + +B + +C + +D;
    if (!n || n === 4) continue;
    const top = 2 * c, left = top + 1, right = 2 * (c + 1) + 1, foot = 2 * (c + nx);
    // (inside on the right hand going round, so each edge has one way out)
    const out = [], inn = [];
    if (A !== B) (A ? out : inn).push(top);
    if (B !== C) (B ? out : inn).push(right);
    if (C !== D) (C ? out : inn).push(foot);
    if (D !== A) (D ? out : inn).push(left);
    if (out.length === 1) next.set(inn[0], out[0]);
    else if (A) { next.set(left, top); next.set(right, foot); } else { next.set(top, right); next.set(foot, left); }
  }
  const at = (e) => {
    const c = e >> 1, i = c % nx, j = (c - i) / nx, a = v[c], b = v[e & 1 ? c + nx : c + 1], t = a / (a - b);
    return e & 1 ? [(i - 1) * step, (j - 1 + t) * step] : [(i - 1 + t) * step, (j - 1) * step];
  };
  let path = '';
  while (next.size) {
    const pts = [], first = next.keys().next().value;
    for (let e = first; next.has(e);) { const to = next.get(e); next.delete(e); pts.push(at(e)); e = to; }
    if (pts.length < 3) continue;
    const mid = (p, q) => `${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}`;
    path += `M${mid(pts.at(-1), pts[0])}`;
    pts.forEach((p, n) => { path += `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(p, pts[(n + 1) % pts.length])}`; });
    path += 'Z';
  }
  return path;
}

let sheets = 0; // each sheet's mask needs a name of its own
/** One sheet of glass in any outline: its shadow, the glass, and the light on its edge (app.css .lq-*). */
class Sheet {
  constructor(before, z, edgeZ = z) {
    this.el = document.createElement('div');
    this.el.className = 'lq';
    this.el.setAttribute('aria-hidden', 'true');
    this.el.innerHTML = '<div class="lq-lift"><i></i><svg><path/></svg></div><div class="lq-glass"></div><div class="lq-edge"><svg><path/><path/><path/><path/><path fill-rule="evenodd"/></svg></div>'
      + `<svg class="lq-cut"><mask id="lq-${++sheets}" maskUnits="userSpaceOnUse" x="0" y="0"><path fill="#fff"/></mask></svg>`;
    const [lift, glass, edge] = /** @type {HTMLCollectionOf<HTMLElement>} */ (this.el.children);
    this.lift = lift; this.glass = glass; this.edge = edge; this.cut = this.el.querySelector('mask path');
    this.glass.style.mask = `url(#lq-${sheets})`;
    this.lift.style.zIndex = this.glass.style.zIndex = z; this.edge.style.zIndex = edgeZ;
    before.before(this.el);
  }
  /** all: every drop of the outline. main: the box its shadow follows. glass(x, y): where this sheet is glass
   *  (below 0), when a neighbour brings its own. */
  draw(all, main, glass = null) {
    const x = Math.floor(Math.min(...all.map((d) => d.x))) - 24, y = Math.floor(Math.min(...all.map((d) => d.y))) - 24;
    const box = { x, y, w: Math.ceil(Math.max(...all.map((d) => d.x + d.w + (d.b || 0)))) + 24 - x, h: Math.ceil(Math.max(...all.map((d) => d.y + d.h))) + 24 - y };
    const d = outline((px, py) => joined(all, px, py), box);
    const place = `left:${x}px;top:${y}px;width:${box.w}px;height:${box.h}px;`;
    for (const p of [this.lift, this.glass, this.edge]) p.style.cssText = `${place}z-index:${p.style.zIndex};mask:${p.style.mask}`;
    this.cut.setAttribute('d', glass ? outline(glass, box) : d);
    this.cut.parentElement.setAttribute('width', `${box.w}`); this.cut.parentElement.setAttribute('height', `${box.h}`);
    this.edge.style.clipPath = `path("${d}")`;
    this.lift.style.clipPath = `path(evenodd, "M-99 -99H${box.w + 99}V${box.h + 99}H-99Z${d}")`;
    /** @type {HTMLElement} */ (this.lift.firstChild).style.cssText = `left:${main.x - x}px;top:${main.y - y}px;width:${Math.max(0, main.w)}px;height:${Math.max(0, main.h)}px;border-radius:${main.r}px`;
    const lines = this.edge.querySelectorAll('path');
    this.lift.querySelector('path').setAttribute('d', d);
    lines.forEach((p) => p.setAttribute('d', d));
    lines[lines.length - 1].setAttribute('d', d + this.lower(d));
    return { d, x, y };
  }
  /** The same outline 1.5 px lower: what's between the two is the light along the top edges. */
  lower(d) { return d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${a} ${(+b + 1.5).toFixed(1)}`); }
  remove() { this.el.remove(); }
}
const mix = (a, b, p) => a + (b - a) * p;

/** A pop-up pours out of `from` (a spot in its own box, dom.js grow; it may lie outside it: a drop then leaves
 *  the button, the neck stretches and lets go) and wobbles to rest, or back = runs back into it from wherever it
 *  is. If it ends up touching the phone's bar or its toolbar, the two stay one shape for as long as it's open.
 *  Returns { finished }, like an Animation. */
export function pour(el, from, back = false, start = 0) {
  still(el);
  el.classList.add('lq-own', 'lq-still'); // (its own opening movement is off from here on: this is it)
  el.classList.toggle('lq-there', !!start); // (its words are there already)
  const css = getComputedStyle(el), r1 = parseFloat(css.borderTopLeftRadius) || 16, sheet = new Sheet(el, css.zIndex === 'auto' ? 1 : css.zIndex);
  let own = el.getBoundingClientRect(), run = null, over = false;
  const near = el.matches('.pop') ? beside(own) : []; // (search lies on its own dimmed page: a drop by itself)
  for (const n of near) { met.set(n.el, (met.get(n.el) ?? 0) + 1); n.el.classList.add('lq-joined'); }
  const spot = { x: own.x + from.x, y: own.y + from.y, w: from.w, h: from.h, r: Math.min(from.w, from.h) / 2 };
  if (near.length) { const b = near[0].drop(); spot.y = Math.max(b.y, Math.min(b.y + b.h - spot.h, spot.y)); spot.x = Math.max(b.x, Math.min(b.x + b.w - spot.w, spot.x)); } // (out of the bar itself, and back into it)
  const draw = (p, v) => {
    own = el.getBoundingClientRect(); // (search's box moves and changes size as it opens)
    const bars = near.map((n) => n.drop()); // (all measured before anything is drawn: after, the browser would lay the page out twice a frame)
    el.dataset.lq = p.toFixed(3); // (a closing copy, dom.js fadeAway, starts from here)
    const q = back ? Math.max(0, p) : p, body = { x: mix(spot.x, own.x, q), y: mix(spot.y, own.y, q), r: 0 };
    body.w = Math.max(0, mix(spot.w, own.width, q)); body.h = Math.max(0, mix(spot.h, own.height, q));
    body.r = mix(Math.min(body.w, body.h) / 2, r1, Math.min(1, Math.max(0, q)) ** .6);
    body.b = Math.max(-10, Math.min(10, v * 1.6));
    const s = Math.max(0, 1 - q * 1.5), left = { x: spot.x + spot.w * (1 - s) / 2, y: spot.y + spot.h * (1 - s) / 2, w: spot.w * s, h: spot.h * s, r: spot.r };
    if (back && q < .12) { const e = q / .12; body.x += body.w * (1 - e) / 2; body.y += body.h * (1 - e) / 2; body.w *= e; body.h *= e; left.w = 0; } // (the last of it soaks into the button)
    for (const b of bars) if (Math.abs(body.y - b.y) < 8) { body.h += body.y - b.y; body.y = b.y; } // (starting level with the bar: one straight top edge)
    const me = [body, left], all = [...me, ...bars];
    // (its glass runs 1.5 px in under the bar's edge: no hairline between the two)
    const o = sheet.draw(all, body, bars.length ? (x, y) => Math.min(joined(me, x, y), Math.max(joined(all, x, y), -1.5 - joined(bars, x, y))) : null);
    el.style.clipPath = `path("${o.d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${(+a + o.x - own.x).toFixed(1)} ${(+b + o.y - own.y).toFixed(1)}`)}")`;
  };
  let done; const finished = new Promise((ok) => { done = ok; });
  const end = () => {
    if (over) return;
    over = true;
    run?.stop();
    sheet.remove();
    pouring.delete(el);
    for (const n of near) { met.set(n.el, met.get(n.el) - 1); if (!met.get(n.el)) n.el.classList.remove('lq-joined'); }
    if (!back) { el.classList.remove('lq-own'); el.style.clipPath = ''; delete el.dataset.lq; } // (search's box is used again)
    done();
  };
  pouring.set(el, end);
  const p0 = back ? Math.min(1, +(el.dataset.lq ?? 1)) : start;
  draw(p0, 0);
  run = springTo(p0 * 300, back ? 0 : 300, 0, (x, v) => { // (300: about a menu's size, so it rests within a pixel)
    if (over) return;
    if (!el.isConnected || !el.offsetWidth) return end();
    draw(x / 300, (v || 0) / 300);
    if (back && x < 4) end();
  }, () => {
    if (over) return;
    if (back || !near.length) return end();
    el.style.clipPath = ''; // (at rest its words may reach past the glass by a focus ring)
    // shortcut: looks once a frame while a joined pop-up is open (either may move or change size); worth events of its own if one ever stays open long
    let was = '';
    const look = () => {
      if (over) return;
      if (!el.isConnected || !el.offsetWidth) return end();
      const n = JSON.stringify([el.getBoundingClientRect(), near.map((k) => k.drop())]);
      if (n !== was) { was = n; draw(1, 0); el.style.clipPath = ''; }
      requestAnimationFrame(look);
    };
    look();
    done();
  }, back ? { s: .4, z: 1 } : OPEN);
  return { finished };
}
const met = new Map(); // how many pop-ups each bar is joined to (one may open as another closes)
const pouring = new Map(); // what pours now, or stays joined to a bar: how to stop it
/** el stops pouring: at once in its own glass, whole. */
export const still = (el) => pouring.get(el)?.();
/** The glass a pop-up at r touches (not what it mostly lies over: there it stays a drop of its own on top). */
function beside(r) {
  return ['#topbar.lifted', '#toolbar:not([hidden])'].flatMap((q) => {
    const el = /** @type {HTMLElement} */ (document.querySelector(q));
    if (!el?.offsetWidth) return [];
    const n = { el, drop: () => el.id === 'topbar' ? barDrop(el) : { ...boxOf(el), r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 } };
    const b = n.drop(), gx = Math.max(b.x - r.right, r.x - b.x - b.w), gy = Math.max(b.y - r.bottom, r.y - b.y - b.h);
    return Math.max(gx, gy) < REACH / 2 && -gy < r.height / 2 ? [n] : [];
  });
}
/** A phone: a pop-up swells out of `from` (as pour) with the same bounce, or back = shrinks into it. Only its size moves, which
 *  the phone's graphics do by themselves: cutting its glass to a shape, or fading it, let the notes show sharp through it for
 *  a moment, and that flickered. */
export function leap(el, from, back = false) {
  const W = el.offsetWidth, H = el.offsetHeight, icon = el.querySelector('.pop-hic'), glass = el.querySelector(':scope > .sb-glass');
  // search is one thing, words and all, out of its button or the menu's search bar (it starts as wide as that, over its middle). From one list to
  // the other only its glass goes from size to size, behind the words: they would be pressed flat
  const list = !!from.list, s = glass && !list ? Math.max(.3, from.w / W) : 0, bar = !!s && from.w > 100;
  const skin = (back ? glass?.now && glass : list && glass) || el;
  const start = (x, w, all) => (bar ? [s, (x + w / 2 - s * all / 2) / (1 - s)] : s ? [s, x + w / 2] : list ? [w / all, w === all ? 0 : x / (1 - w / all)] : [Math.min(.6, Math.max(.2, w / all)), x + w / 2]);
  const [w0, x0] = start(from.x, from.w, W), [h0, y0] = start(from.y, from.h, H);
  const size = [], held = [], add = (x, y) => { size.push({ scale: `${x.toFixed(4)} ${y.toFixed(4)}` }); held.push({ scale: `${(1 / x).toFixed(4)} ${(1 / y).toFixed(4)}` }); };
  const [x1, y1 = x1] = (parseFloat(skin.now?.scale) ? skin.now.scale.split(' ') : [1]).map(Number); // (closed while it still opens: from there, dom.js fadeAway)
  if (back) for (let p = 1; p >= -.001; p -= .05) add(mix(w0, x1, p), mix(h0, y1, p));
  else for (let t = 0; t < .55; t += 1 / 60) { const p = springAt(t, OPEN); add(mix(w0, 1, p), mix(h0, 1, p)); }
  if (!back) add(1, 1);
  skin.style.transformOrigin = `${x0}px ${y0}px`;
  const time = back ? { duration: 260, easing: 'cubic-bezier(.4, 0, .7, 1)' } : { duration: (size.length - 1) * 1000 / 60 };
  // (search's glass fades by itself: with the box fading, it would lose sight of what is behind it)
  if (back && glass) glass.animate([{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }], time);
  else if (back) size.at(-1).opacity = 0, size.at(-5).opacity = 1;
  const a = skin.animate(size, time);
  if (icon) { icon.style.transformOrigin = '50% 50%'; icon.animate(held, time); } // (the button's own icon stays as it is)
  if (bar && !back) glass.animate([{ opacity: 0 }, {}], 80); // (bigger than the bar it starts over)
  el.style.setProperty('--words-wait', list ? '.16s' : '0s'); // (words that stand still wait for the glass)
  el.classList.toggle('lq-leap', !back);
  if (!back) growing(skin, a), a.finished.then(() => { skin.style.transformOrigin = ''; el.classList.remove('lq-leap'); join(el, from); }, () => { if (skin.growing === a) { skin.style.transformOrigin = ''; el.classList.remove('lq-leap'); } }); // (closed meanwhile: used again, it starts clean)
  return a;
}
/** A pop-up that opened whole (leap) is there: if it touches a bar, the two are one shape from now on. */
function join(el, from) { if (el.isConnected && el.matches('.pop') && beside(el.getBoundingClientRect()).length) pour(el, from, false, 1); }
const boxOf = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
/** The phone's bar as a drop (app.css #topbar::before: 2px lower than the bar, --float in from the sides). */
function barDrop(top) { const b = boxOf(top), f = 8; return { x: b.x + f, y: b.y + 2, w: b.w - 2 * f, h: b.h, r: b.h / 2 }; }

/** The phone's menu and bar as one drop: the menu slides out from the left, meets the bar and hangs from it.
 *  draw(x, v): x px left of open (0 open, above 0 stretched past it), as app.js drawAt. On a phone the shape is cut
 *  once, as it is when open, and slides in whole. */
export class DrawerSheet {
  constructor(side, top) { this.side = side; this.top = top; this.b = 0; }
  draw(x, v = 0) {
    if (!whole()) return this.cut(x, v);
    const key = [this.side.offsetWidth, this.side.offsetHeight, this.top.offsetWidth], p = Math.max(0, Math.min(1, 1 + x / key[0]));
    if (!this.sheet || `${key}` !== this.key) { this.key = `${key}`; this.cut(0); for (const e of this.parts = [this.sheet.lift, this.sheet.glass, this.sheet.edge]) e.style.transformOrigin = `${-e.offsetLeft}px 0`; }
    this.b += (Math.max(-14, Math.min(14, v * .014)) - this.b) * .22; if (!v) this.b = 0;
    // the glass stretches from the screen's left edge: its front runs ahead on the way, and swings past its place (the bar is wider than the menu: unseen, its end would stick out before it starts)
    for (const e of this.parts) { e.style.transform = `translateX(${Math.min(0, x)}px) scaleX(${1 + Math.max(0, x + this.b) / key[0]})`; e.style.opacity = `${Math.min(1, p * 8)}`; }
    if (this.whole) this.top.style.setProperty('--left', `${1 - p}`);
  }
  cut(x, v = 0) {
    if (!this.sheet) {
      this.sheet = new Sheet(this.side, 45, 47);
      this.sheet.el.classList.add('lq-menu');
      this.whole = this.top.classList.contains('lifted'); // (the bar is glass already; else it runs out of the menu button)
      document.body.classList.add('lq-drawer');
    }
    const W = this.side.offsetWidth, bar = barDrop(this.top), foot = this.side.offsetTop + this.side.offsetHeight, f = this.side.offsetLeft;
    const p = Math.max(0, Math.min(1, 1 + x / W));
    if (!this.whole) { bar.w *= p * (2 - p); const h = Math.min(bar.h, bar.w); bar.y += (bar.h - h) / 2; bar.h = h; }
    this.b += (Math.max(-14, Math.min(14, v * .014)) - this.b) * .22;
    // it comes in a little below the bar, a drop of its own; then the two lean together, meet and are one: its top
    // ends up hidden in the bar, so their left edges run on in one line
    const m = Math.max(0, Math.min(1, (p - .2) / .55)), up = mix(bar.y + bar.h + REACH, bar.y + bar.h / 2, m * m * (3 - 2 * m));
    const menu = { x: f + Math.min(0, x), y: up, w: W + Math.max(0, x), h: foot - up, r: 20 + Math.min(26, Math.abs(v) * .03), b: v ? this.b : (this.b = 0) };
    this.sheet.draw([bar, menu], menu);
    this.sheet.glass.style.setProperty('--thick', p.toFixed(2)); // (a bar is clearer than a menu: the glass thickens as it grows)
  }
  remove() { this.sheet?.remove(); this.sheet = null; document.body.classList.remove('lq-drawer'); this.top.style.removeProperty('--left'); }
}

// ---------- small drops in the page: a note's dot, the "+"s, a fold ----------

/** How far a spring { s, z } has gone from 0 to 1, t seconds after it was let go. */
const springAt = (t, { s, z } = SOFT) => {
  if (t <= 0) return 0;
  const w = 2 * Math.PI / s, d = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + z * w / d * Math.sin(d * t));
};
/** A spring { s, z } let go a from its rest, at speed v: [how far from it, how fast], t seconds later. */
const swing = ({ s, z }, a, v) => {
  const k = z * 2 * Math.PI / s, w = 2 * Math.PI / s * Math.sqrt(1 - z * z), b = (v + k * a) / w;
  return (t) => { const e = Math.exp(-k * t), c = Math.cos(w * t), n = Math.sin(w * t); return [e * (a * c + b * n), e * ((b * w - k * a) * c - (a * w + k * b) * n)]; };
};
/** Something swells at once (1 at `at` seconds) and eases off. */
const swell = (t, at = .12) => (t <= 0 ? 0 : (t / at) * Math.exp(1 - t / at));
const NEAR = 10; // px: REACH for drops this small
const round = (x, y, r) => ({ x: x - r, y: y - r, w: 2 * r, h: 2 * r, r });
/** A round drop on its way from one spot to another: longer the way it goes, the faster it goes; smaller ones follow it a
 *  little later and draw the neck out. go(t): how far along it is. */
function falling(from, to, r, t, go) {
  const p = go(t), dx = to.x - from.x, dy = to.y - from.y, v = Math.abs(go(t + .016) - p) / .016 * Math.hypot(dx, dy), e = Math.min(.7, v / 420);
  const c = round(from.x + dx * p, from.y + dy * p, r * (1 + .45 * swell(t, .16))), up = Math.abs(dy) >= Math.abs(dx), left = Math.max(0, 1 - p) * Math.min(1, p * 4); // (none yet as it starts: nothing swells in one frame)
  const trail = (late, size) => { const l = go(t - late); return round(from.x + dx * l, from.y + dy * l, r * size * left); };
  const [w, h] = up ? [c.w * (1 - e * .28), c.h * (1 + e)] : [c.w * (1 + e), c.h * (1 - e * .28)];
  return [{ x: c.x + (c.w - w) / 2, y: c.y + (c.h - h) / 2, w, h, r: Math.min(w, h) / 2 }, trail(.03, .8), trail(.065, .62), trail(.1, .5)];
}
/** A "+" (size: its whole width) round (x, y) that has melted into a round drop by p (0 a "+", 1 a drop). */
const plus = (x, y, size, r, p) => {
  const l = Math.max(1, mix(size, 2 * r, p)), t = Math.max(1, mix(size * .13, 2 * r, p));
  return [{ x: x - l / 2, y: y - t / 2, w: l, h: t, r: Math.min(l, t) / 2, arm: { x: x - t / 2, y: y - l / 2, w: t, h: l, r: Math.min(l, t) / 2 } }];
};

const falls = []; // the ones running, oldest first: how to end each
/** Draws drops over the middle of `host` for ms: shapes(t) gives them each frame, in px from there. The real marks
 *  (hide) are left out meanwhile and come back at the end, where the drops came to rest. Returns what ends it. */
function drops(host, shapes, hide, ms = 1000) {
  if (falls.length > 3) falls[0](); // (Enter held down: only the last few still move)
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  svg.setAttribute('class', 'lq-drops');
  svg.setAttribute('aria-hidden', 'true');
  svg.append(path);
  const held = hide.filter(Boolean), dots = held.every((e) => e.matches('.bul')); // (dots: drop and mark are the same there, and see-through: both at once was a darker flash)
  const show = () => { for (const e of held.splice(0)) { e.lqHeld--; if (!e.lqHeld) e.classList.remove('lq-held'); } };
  for (const e of held) { e.lqHeld = (e.lqHeld || 0) + 1; e.classList.add('lq-held'); }
  const end = () => { const k = falls.indexOf(end); if (k >= 0) falls.splice(k, 1); show(); svg.remove(); };
  const draw = (t) => {
    const all = shapes(t).filter((d) => d.w > .2 && d.h > .2);
    if (!all.length) { path.setAttribute('d', ''); return; }
    const parts = all.flatMap((d) => (d.arm ? [d, d.arm] : [d]));
    const x = Math.floor(Math.min(...parts.map((d) => d.x))) - 4, y = Math.floor(Math.min(...parts.map((d) => d.y))) - 4;
    const box = { x, y, w: Math.max(...parts.map((d) => d.x + d.w)) + 4 - x, h: Math.max(...parts.map((d) => d.y + d.h)) + 4 - y };
    let line = NaN, near = all; // (only the drops near this line of the picture count: a long list has a hundred of them)
    path.setAttribute('d', outline((px, py) => {
      if (py !== line) { line = py; near = all.filter((d) => d.arm || (d.y - NEAR < py && d.y + d.h + NEAR > py)); }
      return joined(near, px, py, NEAR, .55);
    }, box, box.h > 160 ? 1.2 : .7));
    path.setAttribute('transform', `translate(${x} ${y})`);
  };
  draw(0);
  host.append(svg);
  falls.push(end);
  const t0 = performance.now();
  const tick = (now) => {
    if (falls.indexOf(end) < 0) return;
    const t = Math.max(0, now - t0);
    if (t >= ms || !svg.isConnected) return end();
    draw(t / 1000);
    if (!dots && t > ms - 160) { show(); svg.style.opacity = String((ms - t) / 160); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return end;
}
const alive = () => liquidOn() && motionOn();
/** Where the middle of `el` is, from the middle of `host`, in the page's own pixels (Settings' text size zooms notes). */
export function spotFrom(host, el) {
  const a = host.getBoundingClientRect(), b = el.getBoundingClientRect(), z = (host.offsetWidth ? a.width / host.offsetWidth : 1) || 1;
  return { x: (b.x + b.width / 2 - a.x - a.width / 2) / z, y: (b.y + b.height / 2 - a.y - a.height / 2) / z };
}
const radius = (bul) => (parseFloat(getComputedStyle(bul).getPropertyValue('--bullet-w')) || 6) / 2;
const FAR = 170;
const far = (p, q = { x: 0, y: 0 }) => Math.hypot(p.x - q.x, p.y - q.y) > FAR; // (a drop that would cross half the screen: too much, and nobody sees where it came from)

/** A new note's dot (bul) comes out of the dot at `from` (its spot from bul): that one swells, a drop leaves it, the
 *  neck stretches and lets go, and it settles in its place. src: that dot itself, if it's still there. */
export function bud(bul, from, src) {
  if (!alive() || !bul || far(from)) return;
  const r = radius(bul), to = { x: 0, y: 0 }, soft = softFor(Math.hypot(from.x, from.y)), go = (t) => springAt(t, soft);
  drops(bul, (t) => [round(from.x, from.y, r + 1.3 * swell(t, .09)), ...falling(from, to, r * (.5 + .5 * Math.min(1, 2.5 * go(t - .05))), t - .05, go)], [bul, src]);
}
/** The other way: a note is gone (its dot was at `from`), and its drop runs into the dot that is left. */
export function sink(bul, from) {
  if (!alive() || !bul || far(from)) return;
  const r = radius(bul), go = (t) => springAt(t, { s: .42, z: .99 });
  drops(bul, (t) => { const p = go(t); return [round(0, 0, r + 1.7 * swell(t - .16, .13)), ...falling(from, { x: 0, y: 0 }, r * Math.max(.1, 1 - .7 * p), t, go)]; }, [bul], 800);
}
/** A "+" (its middle at `at` from bul, `size` px wide) melts into the new note's dot; then a second drop leaves it for
 *  the "+"'s new place (again: { x, y, el }) and opens into a "+" there. */
export function melt(bul, at, size, again = null) {
  if (!alive() || !bul || far(at)) return;
  const r = radius(bul), soft = softFor(Math.hypot(at.x, at.y)), next = again && softFor(Math.hypot(again.x, again.y));
  drops(bul, (t) => {
    const p = springAt(t, soft), x = mix(at.x, 0, p), y = mix(at.y, 0, p), all = plus(x, y, size, r + 1.8 * swell(t, .14), springAt(t, { s: .42, z: .85 }));
    if (!again || t < .2) return all;
    const o = springAt(t - .5, { s: .45, z: .7 });
    return [...all, ...(o > .02 ? plus(again.x, mix(0, again.y, springAt(t - .2, next)), size, r * .9, 1 - o) : falling({ x: 0, y: 0 }, again, r * (.4 + .5 * Math.min(1, 2.5 * springAt(t - .2, next))), t - .2, (u) => springAt(u, next)))];
  }, [bul, again?.el], again ? 1350 : 900);
}
/** A fold opens or shuts: the marks under it (kids: { x, y, el, w?, ring? }, from the middle of host; ring: its shadow now, if it comes and goes with it) come out of host's own
 *  mark one after another, or run back into it. w: a mark that is a short line this wide. size: host's mark is a "+".
 *  edge(): where on the screen what follows them is by now (it slides as they open and shut): no drop is ever past it, on its words. */
export function fan(host, kids, back = false, size = 0, edge = null) {
  if (!alive() || !host || (!kids.length && !(fanned.get(host)?.until > performance.now()))) return; // (none, but its own dot may still be on its way: coming)
  const r = size ? 3 : radius(host), n = kids.length, step = Math.min(.05, .2 / n), ms = back ? 900 : 1050;
  const o = { x: 0, y: 0 };
  // where each comes from: the note it is under, or, further down a long list, a neighbour above it that is near enough
  const from = kids.map((k, i) => {
    let at = null, under = false;
    for (let j = i - 1; j >= 0 && !under; j--) {
      const q = kids[j];
      if (q.x > k.x + 1) continue; // (deeper: another note's)
      if (at && far(k, q)) break;
      at = q;
      under = q.x < k.x - 1; // (the note it is under)
    }
    if (!at || (!under && !far(k))) at = o;
    return far(k, at) ? { x: at.x, y: k.y - FAR } : at; // (nothing near: a long note between them)
  });
  const lateOf = (i) => (back ? n - 1 - i : i) * step, to = back ? 0 : 1, t0 = performance.now(), me = { kids, end: null }, olds = new Set();
  // how far each is from there to its own place (0 to 1), and how fast it goes; turned back part way, from where it is
  const go = kids.map((k, i) => {
    const was = fanned.get(k.el), s = back ? { s: .36, z: .99 } : softFor(Math.hypot(k.x - from[i].x, k.y - from[i].y));
    let [q, v] = was && was.back !== back && t0 < was.until ? was.at((t0 - was.t0) / 1000) : [1 - to, 0], late = 0;
    if (was) olds.add(was.fan);
    if (Math.abs(q - 1 + to) < .02) { q = 1 - to; v = 0; late = lateOf(i); }
    const run = swing(s, q - to, v);
    return (t) => { const [x, u] = run(Math.max(0, t - late)); return [to + x, u]; };
  });
  const rings = kids.map((k) => fanned.get(k.el)?.ring);
  // host's own drop may still be on its way in another fold (the note above it opens): drawn there until it lands, then here
  const coming = () => {
    const f = fanned.get(host), now = performance.now();
    if (!f || f.fan === me || now >= f.until || f.back) return false;
    if (Math.abs(f.at((now - f.t0) / 1000)[0] - 1) > .03) return true;
    f.fan = me;
    return false;
  };
  kids.forEach((k, i) => fanned.set(k.el, { at: go[i], back, t0, until: t0 + ms, fan: me, ring: null }));
  me.end = drops(host, (t) => {
    const big = back ? 2 * swell(t - .17, .14) : 1.6 * swell(t, .1);
    const all = size ? plus(0, 0, size, r + big, .9 * swell(back ? t - .1 : t, .16)) : [round(0, 0, coming() ? 0 : r + big)];
    kids.forEach((k, i) => {
      if (fanned.get(k.el)?.fan !== me) return; // (another fold took it over)
      const q = go[i](t)[0], born = from[i] === o ? 1 : Math.min(1, q * 3); // (in the middle of the list it grows from nothing, and is gone as it gets there)
      if (q <= (back ? .015 : 0)) return;
      const flat = k.w ? Math.max(0, Math.min(1, (q - .72) / .28)) : 0; // (a line's drop spreads out as it lands)
      const at = all.length;
      const [d, ...neck] = back ? falling(k, from[i], r * born * Math.max(.2, .4 + .6 * q), t, (u) => 1 - go[i](u)[0]) : falling(from[i], k, r * born * Math.min(1, .5 + q * .5), t, (u) => go[i](u)[0]);
      if (flat) { const w = mix(d.w, k.w, flat), h = mix(d.h, 1, flat); all.push({ x: d.x + (d.w - w) / 2, y: d.y + (d.h - h) / 2, w, h, r: h / 2 }); } else all.push(d);
      all.push(...neck);
      if (from[i] !== o) for (const e of all.slice(at)) e.sinks = true;
    });
    if (edge) { // (the lowest are swept up with it)
      const b = host.getBoundingClientRect(), y = (edge() - b.y - b.height / 2) / ((host.offsetWidth ? b.width / host.offsetWidth : 1) || 1);
      for (const d of all.slice(1)) {
        const over = d.y - (y - d.h - 3); // (3: joined, they swell a little)
        if (over <= 0) continue;
        const f = d.sinks ? Math.max(0, 1 - over / 20) : 1; // (one that only goes to a neighbour melts away there: a long list would pile up)
        d.x += d.w * (1 - f) / 2; d.w *= f; d.h *= f; d.y = y - d.h - 3;
      }
    }
    return all;
  }, [host, ...kids.map((k) => k.el)], ms);
  for (const f of olds) if (!f.kids.some((k) => fanned.get(k.el)?.fan === f)) f.end?.(); // (turned back: all of its marks are in this one now)
  kids.forEach((k, i) => {
    // the ring round a folded one swells as its drop has landed, and sinks in as it leaves
    const old = rings[i], none = '0 0 0 0 transparent', at = Math.min(.65, (lateOf(i) * 1000 + (back ? 0 : 450)) / ms);
    const first = (back || old?.playState === 'running') && k.ring !== 'none' ? k.ring : none;
    old?.cancel();
    const own = getComputedStyle(k.el, '::after').boxShadow, last = back ? none : own;
    const ring = !k.ring || own === 'none' ? null : k.el.animate([{ boxShadow: first }, { boxShadow: first, offset: at, easing: 'ease-out' }, { boxShadow: last, offset: at + (back ? .2 : .3) }, { boxShadow: last }], { duration: ms, pseudoElement: '::after' });
    fanned.get(k.el).ring = ring;
  });
}
/** A note's dot was drawn again (now): it goes on as the one before it. */
export const sameDot = (was, now) => { const f = fanned.get(was); if (f && now) fanned.set(now, f); };
const fanned = new WeakMap(); // the marks a fold moves, or moved last: how, and since when
const floats = new WeakMap(); // what still drifts to its place: how, and its animation
/** How far el is from its own place now, and how fast it goes there (in the page's own pixels, per second). */
export function drift(el) {
  const f = floats.get(el);
  return f && f.run.playState !== 'finished' && f.run.playState !== 'idle' ? f.at((Number(f.run.currentTime) || 0) / 1000) : { x: 0, y: 0, vx: 0, vy: 0 };
}
/** el is at its place at once. */
export function settle(el) { floats.get(el)?.run.cancel(); floats.delete(el); }
/** el has just landed (dx, dy) short of where it was: it is drawn there and drifts to its place on the slow spring. If it was
 *  drifting already it goes on from there, as fast as it went. was: the element it took over from, if it was drawn again. */
export function float(el, dx, dy, was = el) {
  const d = drift(was), x = d.x + dx, y = d.y + dy;
  settle(was); settle(el);
  if (!el.animate || (Math.abs(x) < .3 && Math.abs(y) < .3 && Math.abs(d.vx) < 5 && Math.abs(d.vy) < 5)) return;
  const soft = softFor(Math.hypot(x, y)), fx = swing(soft, x, d.vx), fy = swing(soft, y, d.vy), at = (t) => { const [px, vx] = fx(t), [py, vy] = fy(t); return { x: px, y: py, vx, vy }; };
  const frames = Array.from({ length: 41 }, (_, i) => { const p = i < 40 ? at(i / 40) : { x: 0, y: 0 }; return { transform: `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px)` }; });
  floats.set(el, { at, run: el.animate(frames, 1000) });
}
/** A box is ticked, or its tick taken away: a drop fills it from the middle, or drains (app.css .lq-tick). True if it does. */
export function tick(box) {
  if (!alive() || !box) return false;
  box.classList.remove('lq-tick');
  box.getBoundingClientRect(); // (again from the start)
  box.classList.add('lq-tick');
  setTimeout(() => box.classList.remove('lq-tick'), 900);
  return true;
}
/** The highlight of a row of tabs stretches the way it goes (app.css .set-tabs::before): which way that is, told just before
 *  another one is chosen, by a press or the arrow keys. */
export function leans(row, to) {
  const was = row.querySelector('[aria-selected="true"], [aria-checked="true"]');
  if (was && to && was !== to) row.dataset.go = was.compareDocumentPosition(to) & 4 ? 'right' : 'left';
}
