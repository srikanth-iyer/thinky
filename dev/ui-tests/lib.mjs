// Shared helpers for the UI tests.
// Run through run.sh, which makes a fresh sample vault and starts the dev server.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { keyboard, watch, TALL } from './keyboard.mjs';
// Playwright (the test browser), for every test: they import `chromium` from here. The folder named in
// PLAYWRIGHT if that is set, else the one npm finds from this folder (`npm install --no-save
// playwright@1.63.0` in the project), else GitHub's (/opt/npm-tools, where build.yml puts it).
async function findPlaywright() {
  if (process.env.PLAYWRIGHT) return import(pathToFileURL(path.resolve(process.env.PLAYWRIGHT, 'index.mjs')).href);
  for (const from of ['playwright', '/opt/npm-tools/node_modules/playwright/index.mjs']) {
    // (only "not there" goes on to the next; a Playwright that is there but broken says so itself)
    try { return await import(from); } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; }
  }
  throw new Error('Playwright isn’t installed. In the project’s folder: npm install --no-save playwright@1.63.0 && npx playwright install chromium');
}
export const { chromium } = await findPlaywright();
export const DIR = process.env.UI_TEST_DIR || '/tmp/lean-ui-test'; // vault, server log, screenshots
export const VAULT = DIR + '/vault';
export const SHOTS = DIR + '/shots';
export const BASE = process.env.BASE || 'http://127.0.0.1:8766';
fs.mkdirSync(SHOTS, { recursive: true });
export const read = (rel) => fs.readFileSync(VAULT + '/' + rel, 'utf8');
export const write = (rel, t) => fs.writeFileSync(VAULT + '/' + rel, t);
export const exists = (rel) => fs.existsSync(VAULT + '/' + rel);
/** The file's text once ok(text) is true, or after ms its text as it is (slow machines save later). */
export async function readWhen(rel, ok, ms = 5000) {
  const until = Date.now() + ms;
  for (;;) {
    const t = exists(rel) ? read(rel) : '';
    if (ok(t) || Date.now() > until) return t;
    await new Promise((r) => setTimeout(r, 100));
  }
}
let fails = 0;
export function check(cond, msg, extra = '') {
  if (cond) console.log('  ok  ' + msg);
  else { fails++; console.log('  FAIL ' + msg + (extra ? ' :: ' + String(extra).slice(0, 400) : '')); }
}
export const failures = () => fails;
export async function open(opts = {}) {
  // (scrollbars: draw the scroll bars as a desktop does; the test browser hides them unless asked)
  const browser = await chromium.launch(opts.scrollbars ? { ignoreDefaultArgs: ['--hide-scrollbars'] } : {});
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 900 }, hasTouch: !!opts.touch, isMobile: !!opts.touch });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await ctx.newPage();
  // (a phone's keyboard comes up, and the page gets shorter; keyboard: false for a test that sets the height itself)
  let keys = null;
  if (opts.touch && opts.keyboard !== false) {
    keys = keyboard({ tall: () => page.viewportSize().height + (keys?.cut ?? 0), later: setTimeout, shorter: (px) => { const { width, height } = page.viewportSize(); page.setViewportSize({ width, height: height + (px ? -px : TALL) }).catch(() => {}); } });
    await page.exposeBinding('keysTell', (_, json) => keys.told(json));
    await page.addInitScript(watch('keysTell'));
  }
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/cancel a touchstart/.test(m.text())) errors.push(m.text()); }); // (Playwright's own tap says that when the keyboard moves the page under it; thinky never cancels one)
  // the dev server sends the app's Content-Security-Policy; report anything it blocks
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => console.error('CSP blocked ' + e.violatedDirective + ' ' + e.blockedURI)));
  let t0 = Date.now();
  await page.goto(BASE + '/');
  if (Date.now() - t0 > 3000) console.log('  (slow first load: ' + (Date.now() - t0) + ' ms)');
  // Calm unless a test asks for another (thinky is the app's own default since Build 33; the tests were
  // written in Calm, and t6_looks checks the default)
  await page.evaluate(([p, l]) => { localStorage.clear(); localStorage.setItem('vault', JSON.stringify(p)); if (l) localStorage.setItem('skin', JSON.stringify(l)); }, [VAULT, opts.look === undefined ? 'calm' : opts.look]);
  await page.goto(BASE + '/?t=' + Date.now() + '#/journals');
  await page.waitForSelector('.sheet .outline');
  return { browser, page, errors, keys };
}
/** Every look's id, as the app lists them (app.js SKINS), so tests never keep a copy of the list. */
export const lookIds = (page) => page.evaluate(async () => (await import('/app.js')).SKINS.map((s) => s.id));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function go(page, hash) {
  await page.evaluate((h) => { location.hash = h; }, hash);
  await sleep(450);
}
/** Click a block (by text) in the first outline that has it, to edit it. */
export async function editBlock(page, text, where = 'end') {
  const bc = page.locator('.outline .blk > .bc', { hasText: text }).first();
  await bc.click({ position: where === 'start' ? { x: 2, y: 8 } : undefined });
  await page.waitForSelector('textarea.ed');
  if (where === 'end') await page.keyboard.press('End');
}
