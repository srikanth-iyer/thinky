// A phone's keyboard, acted out in the test browser, which has none (he asked, Dec 30: "In the tests you should account for the
// keyboard"). As on Android: a moment after a box to write in takes the focus, the app's page gets shorter by the keyboard's
// height, in one step, and a moment after the focus is gone it is as tall as before. Unless the page said how far down it needs
// to be seen (window.LeanKeyboard, ui/dom.js keepAbove) and the keyboard stays below that: then nothing changes size, and the
// keyboard lies over the page. (The same rule as in MainActivity.kt: change both together.) Used by lib.mjs open({ touch }) and film.mjs.
export const TALL = 300, WAIT = 100; // px it takes on a phone 844 px tall; ms from the focus to the change (measured on none: about what Android takes)

/** In the page, before its own scripts: tells(JSON of { up: a box to write in has the focus, over }) at every change. */
export const watch = (tells) => `{ let over = 0, was = ''; const say = () => {
  const e = document.activeElement, up = !!e && document.hasFocus() && (e.isContentEditable || e.matches('textarea, input:not([type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="range"], [type="color"], [type="file"])')) && !e.readOnly;
  const now = JSON.stringify({ up, over }); if (now !== was && (was || up)) { was = now; window.${tells}(now); } };
  window.LeanKeyboard = { over(y) { over = y / devicePixelRatio; say(); } };
  addEventListener('focusin', say, true); addEventListener('focusout', () => queueMicrotask(say), true); }`;

/** What the phone does with it. shorter(px): makes the page that much shorter than the screen; later(f, ms); tall(): the screen's height. */
export function keyboard({ shorter, later, tall }) {
  let up = false, over = 0, cut = 0, wanted = false; // (cut: how much shorter the page is now)
  const set = () => {
    const covers = up && !cut && over > 0 && over <= tall() - TALL, now = up && !covers ? TALL : 0;
    if (now !== cut) shorter(cut = now);
  };
  return {
    get up() { return up; }, get cut() { return cut; },
    told(json) {
      ({ up: wanted, over } = JSON.parse(json));
      set();
      if (wanted !== up) later(() => { if (wanted !== up) { up = wanted; set(); } }, WAIT);
    },
  };
}
