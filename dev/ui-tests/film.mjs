// Films thinky frame by frame, for glitch_sweep.mjs: the page's own clock stands still and is moved on one frame at a
// time (17 ms), and each frame is drawn and photographed before the next. So a slow or busy machine makes the same film as a fast
// one (only what is pressed may show a frame later), and no frame is missed.
// (It needs Playwright's "headless shell", which lets a test draw the frames: --enable-begin-frame-control.)
import zlib from 'node:zlib';
import { chromium, failures, BASE, VAULT } from './lib.mjs';
import { keyboard, watch } from './keyboard.mjs';

export const FRAME = 17, STALLED = 3; // (STALLED: what the process ends with when the browser stops drawing)
/** Wednesday, June 17, 2026, 3 in the afternoon: the day every film is set on. */
export const DAY = Date.UTC(2026, 5, 17, 15) / 1000;

/** A PNG's pixels (8 bits a channel, no interlacing: what the test browser makes): { w, h, n: bytes a pixel, px, low: where the page ends }.
 *  tall: how tall the screen is (below the page, where a phone's keyboard is, it is grey). */
export function pixels(png, tall = 0) {
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20), n = png[25] === 6 ? 4 : 3, data = [];
  for (let at = 8; at < png.length;) { const len = png.readUInt32BE(at); if (png.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(png.subarray(at + 8, at + 8 + len)); at += len + 12; }
  const raw = zlib.inflateSync(Buffer.concat(data)), row = w * n, px = Buffer.allocUnsafe(row * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], from = y * (row + 1) + 1, to = y * row;
    raw.copy(px, to, from, from + row);
    // each line is stored as the difference from the pixel before it (1), above it (2), or a mix of those (3 and 4)
    if (f === 1) for (let i = to + n, e = to + row; i < e; i++) px[i] += px[i - n];
    else if (f === 2) for (let i = to, e = to + row; y && i < e; i++) px[i] += px[i - row];
    else if (f) for (let x = 0; x < row; x++) {
      const a = x >= n ? px[to + x - n] : 0, b = y ? px[to + x - row] : 0, c = x >= n && y ? px[to + x - row - n] : 0;
      let d = (a + b) >> 1;
      if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); d = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[to + x] += d;
    }
  }
  return h < tall ? { w, h: tall, n, px: Buffer.concat([px, Buffer.alloc(row * (tall - h), 128)]), low: h } : { w, h, n, px, low: h };
}

/** A picture's pixels as a PNG file. */
export function pngOf({ w, h, n, px }) {
  const lines = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0, at = y * (w * 3 + 1); x < w; x++) for (let c = 0; c < 3; c++) lines[at + 1 + x * 3 + c] = px[(y * w + x) * n + c];
  const part = (name, data) => { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length); b.write(name, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, data.length + 8)), data.length + 8); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; // (8 bits each of red, green and blue)
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), part('IHDR', head), part('IDAT', zlib.deflateSync(lines, { level: 9 })), part('IEND', Buffer.alloc(0))]);
}

export async function studio() {
  // (the last three: colours and letters drawn alike on every machine)
  const browser = await chromium.launch({ args: ['--enable-begin-frame-control', '--run-all-compositor-stages-before-draw', '--disable-new-content-rendering-timeout', '--disable-threaded-animation', '--disable-threaded-scrolling', '--disable-checker-imaging', '--disable-image-animation-resync', '--force-color-profile=srgb', '--font-render-hinting=none', '--disable-lcd-text'] });
  const root = await browser.newBrowserCDPSession();
  /** thinky in `look` on a phone or a laptop, at `hash`. */
  async function open({ look, phone, hash }) {
    const { browserContextId } = await root.send('Target.createBrowserContext');
    const { targetId } = await root.send('Target.createTarget', { url: 'about:blank', browserContextId, enableBeginFrameControl: true });
    const { sessionId } = await root.send('Target.attachToTarget', { targetId, flatten: false });
    const waiting = new Map(), errors = []; let id = 0, spent = null, keys = null; const soon = []; // (soon: what the keyboard does next, and when on the page's clock)
    const hear = (m) => {
      if (m.sessionId !== sessionId) return;
      const d = JSON.parse(m.message);
      if (d.id) { const [ok, no] = waiting.get(d.id); waiting.delete(d.id); if (d.error) no(new Error(d.error.message)); else ok(d.result); }
      else if (d.method === 'Emulation.virtualTimeBudgetExpired') spent?.();
      else if (d.method === 'Runtime.bindingCalled') keys.told(d.params.payload);
      else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
      else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map((a) => a.value ?? a.description).join(' '));
    };
    root.on('Target.receivedMessageFromTarget', hear);
    let last = '', at = ''; // (what was asked of the browser last, for when it stops)
    /** Nothing came for 20 s. A page that still answers waits for a browser that stopped drawing: that look may be filmed again. (Always
     *  after a real press of a tab or of a box to tick, which these films don't make; else once in about 25 looks.) One that
     *  doesn't answer hangs: that is thinky's fault, and so is what was found before. */
    const stopped = async () => {
      const where = `${at}, after ${last}`;
      const answers = await Promise.race([send('Runtime.evaluate', { expression: '1' }).then(() => true, () => false), new Promise((ok) => setTimeout(ok, 5000))]);
      console.log(answers ? `  ${look}: the browser drew no frame for 20 s (${where})` : `  FAIL ${look}: the page hangs (${where})`);
      process.exit(answers && !failures() ? STALLED : 1);
    };
    const send = (method, params = {}) => new Promise((ok, no) => { if (!/VirtualTime|beginFrame/.test(method)) last = `${method} ${JSON.stringify(params).slice(0, 120)}`; waiting.set(++id, [ok, no]); root.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) }).catch(no); });
    await send('Page.enable'); await send('Runtime.enable');
    const [width, height] = phone ? [390, 844] : [1180, 720], sized = (cut) => send('Emulation.setDeviceMetricsOverride', { width, height: height - cut, deviceScaleFactor: 1, mobile: phone });
    await sized(0);
    if (phone) {
      await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
      keys = keyboard({ tall: () => height, later: (f, ms) => soon.push([now + ms, f]), shorter: sized });
      await send('Runtime.addBinding', { name: 'keysTell' });
      await send('Page.addScriptToEvaluateOnNewDocument', { source: watch('keysTell') });
    }
    await send('Emulation.setTimezoneOverride', { timezoneId: 'UTC' });
    await send('Emulation.setFocusEmulationEnabled', { enabled: true });
    // what the page asks its server for comes back 48 ms later on the page's clock, however long it really took (the clock waits for it)
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const ask = window.fetch; window.fetch = async (...a) => { const [body, r] = await Promise.all([ask(...a).then(async (r) => { const b = await r.arrayBuffer(); return [b, r]; }), new Promise((ok) => setTimeout(ok, 48))]).then(([x]) => x); return new Response([204, 304].includes(r.status) ? null : body, r); }; }` });
    let now = (await send('Emulation.setVirtualTimePolicy', { policy: 'pause', initialVirtualTime: DAY })).virtualTimeTicksBase;
    /** One frame later (or ms): its picture, if asked. */
    const step = async (shot = false, ms = FRAME) => {
      while (soon.length && soon[0][0] <= now) soon.shift()[1]();
      const late = setTimeout(stopped, 20000);
      const done = new Promise((ok) => { spent = ok; });
      await send('Emulation.setVirtualTimePolicy', { policy: 'pauseIfNetworkFetchesPending', budget: ms, maxVirtualTimeTaskStarvationCount: 1000 });
      at = 'time';
      await done;
      at = 'frame';
      now += ms;
      const r = await send('HeadlessExperimental.beginFrame', { frameTimeTicks: now, interval: ms, ...(shot ? { screenshot: { format: 'png', optimizeForSpeed: true } } : {}) });
      clearTimeout(late);
      return shot ? Buffer.from(r.screenshotData, 'base64') : null;
    };
    const run = async (ms) => { for (let t = 0; t < ms; t += 51) await step(false, 51); };
    /** f(...a) in the page. */
    const ev = async (f, ...a) => {
      const late = setTimeout(stopped, 20000), r = await send('Runtime.evaluate', { expression: `(${f})(${a.map((x) => JSON.stringify(x)).join()})`, returnByValue: true });
      clearTimeout(late);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    await step(false, 1 + Math.ceil(now) - now); // (from here on every frame is at a whole millisecond: the browser blurs a page's clock below that, by chance)
    const load = async (url) => { const nav = send('Page.navigate', { url }); for (let k = 0; k < 6; k++) await step(); await nav; };
    await load(BASE + '/');
    await ev((v, l) => { localStorage.clear(); localStorage.setItem('vault', JSON.stringify(v)); localStorage.setItem('skin', JSON.stringify(l)); }, VAULT, look);
    await load(BASE + '/?t=1' + hash);
    for (let k = 0; !await ev(() => !!document.querySelector('.sheet .outline .blk')); k++) { if (k > 300) throw new Error('the page never came'); await step(); }
    // every letter there is, before anything is filmed: one that comes late is drawn in another kind of letter for a frame, whenever that is
    await ev(() => { for (const f of document.fonts) f.load(); });
    for (let k = 0; !await ev(() => [...document.fonts].every((f) => f.status === 'loaded')); k++) { if (k > 300) throw new Error('the letters never came'); await step(); }
    const close = async () => { root.off('Target.receivedMessageFromTarget', hear); await root.send('Target.disposeBrowserContext', { browserContextId }); };
    return { send, step, run, ev, errors, close, phone, look, tall: height };
  }
  return { open, close: () => browser.close() };
}
