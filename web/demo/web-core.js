// thinky's own core (core/, the Rust code that reads, writes and searches notes) running inside
// this web page, for the website's "try it" demo. The core is built as WebAssembly (a program
// format browsers run; web/core-wasm), and is handed a pretend notes folder kept in the page's
// memory (the WASI file layer in ./wasi, copied next to it by web/build-demo.sh: MIT/Apache licensed, from @bjorn3/browser_wasi_shim 0.4.2).
// Nothing leaves the visitor's browser: no server, no account.
import { WASI, File, OpenFile, OpenDirectory, ConsoleStdout, PreopenDirectory, Directory, wasi as W } from './wasi/index.js';
import { sampleNotes, onlyFor } from './sample-days.js';

// Three things the pretend disk lacks, which the core uses to tell changed files from unchanged:
// each file's "last changed" time (always 0 in the file layer), when it was made, and the right place for times in its
// answer (its write_bytes puts them at bytes 38/46/52; WASI's layout has them at 40/48/56).
const nowNs = () => BigInt(Date.now()) * 1000000n;
W.Filestat.prototype.write_bytes = function (view, ptr) {
  view.setBigUint64(ptr, this.dev, true);
  view.setBigUint64(ptr + 8, this.ino, true);
  view.setUint8(ptr + 16, this.filetype);
  view.setBigUint64(ptr + 24, this.nlink, true);
  view.setBigUint64(ptr + 32, this.size, true);
  view.setBigUint64(ptr + 40, this.atim, true);
  view.setBigUint64(ptr + 48, this.mtim, true);
  view.setBigUint64(ptr + 56, this.ctim, true);
};
const fileStat = File.prototype.stat;
File.prototype.stat = function () {
  const st = fileStat.call(this);
  this.mtime ??= nowNs();
  st.mtim = st.atim = this.mtime;
  st.ctim = this.born ?? this.mtime; // (when it was made: what the core's created() reads)
  return st;
};
for (const m of ['fd_write', 'fd_pwrite', 'fd_filestat_set_size']) {
  const f = OpenFile.prototype[m];
  OpenFile.prototype[m] = function (...a) { this.file.mtime = nowNs(); dirty = true; return f.apply(this, a); };
}
// (a page renamed or moved to the bin writes no file, it only moves one)
for (const m of ['path_link', 'path_unlink', 'path_unlink_file']) {
  const f = OpenDirectory.prototype[m];
  OpenDirectory.prototype[m] = function (...a) { dirty = true; return f.apply(this, a); };
}
// (a save writes a new file and moves it over the old one: it was still made when the old one was)
const link = OpenDirectory.prototype.path_link;
OpenDirectory.prototype.path_link = function (path, inode, ...a) {
  const was = this.path_lookup(path, 0).inode_obj;
  if (was instanceof File && inode instanceof File) inode.born ??= was.born ?? was.mtime;
  return link.call(this, path, inode, ...a);
};
OpenFile.prototype.fd_filestat_set_times = function (atim, mtim, flags) {
  // (WASI's flags: 4 = set the given time, 8 = set now; the file layer's own names for them are wrong)
  if (flags & 4) this.file.mtime = mtim;
  else if (flags & 8) this.file.mtime = nowNs();
  return W.ERRNO_SUCCESS;
};

const NOTES = '/notes'; // where the pretend notes folder sits
const SAVED = 'webDemoNotes5'; // the visitor's notes, kept in this browser between visits (localStorage)
// Until Build 67 the demo's first notes were kept too, so a visitor who came back saw only the day of the
// first visit and today. What such a visitor wrote is brought along (start); a file still exactly as the
// demo made it is not. These are the hashes of those files, from every release that had the demo (60 to 67).
const OLD_SAVED = 'webDemoNotes4';
const OLD_FIRST = new Set('qwgxlb hxtxny 2b3bm8 47q86k 1ynwgn8 wx4yrv r1j9mn 1awenvx i8x7f7'.split(' '));
const hash = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
// The first notes a visitor sees on today's journal page (website demo only; the app's own new
// notes folders don't get them). Plain outline text, as in any journal file.
const INTRO = `- **thinky**: a Markdown-based outliner for Windows and Android that helps you place thoughts and ideas in the right place, so they are remembered at the right time.
\t- **Why I made it**: I was an avid Logseq user. When Logseq decided to move away from Markdown files, I built my own, so I could keep working the way I loved and add the features I wanted along the way.
\t- Inspired by Logseq and Obsidian: every note is a plain Markdown file in a folder you own.
\t- Made for everyone.
\t- Built around linked references, so each note stays in view of its larger context, and ideas connect to the setting and function they belong to.
\t- Optional AI: it can tidy a note or answer a question about a page when you ask, and saves nothing until you accept it (in the app; it's off in this demo).
\t- The notes are plain files, so AI tools on your computer can work on them too. thinky shows what they change.
\t- Open source and free for anyone to use and adopt.
- This is an online demo of thinky, running in your browser. Try anything: your notes stay in this browser and nothing is sent anywhere.
\t- The older days below, and the pages they link to, are made-up examples. Where days were skipped, a faint **+** on the line between two days adds one there.
- To get thinky for Windows or Android, see the [thinky website](https://srikanth-iyer.github.io/thinky/).
`;
let dirty = false; // a file changed since the notes were last kept
const made = {}; // path → when that file was made (ms): a save makes the file anew, so its path keeps it

let started;
/** The core, started on first use (one per page). */
export function webCore() {
  return (started ??= start());
}

/** Every file under `dir`: files { "pages/a.md": text }, pictures { "assets/a.png": bytes } (what isn't text),
 *  and when each was last changed (times, in ms). */
function snapshot(dir, prefix = '', out = { files: {}, pictures: {}, times: {} }) {
  const dec = new TextDecoder('utf-8', { fatal: true });
  for (const [name, e] of dir.contents) {
    const f = prefix + name;
    if (e instanceof Directory) snapshot(e, f + '/', out);
    else if (e instanceof File) {
      if (e.mtime) {
        const ms = out.times[f] = Number(e.mtime / 1000000n);
        made[f] = Math.min(made[f] ?? ms, ms, e.born ? Number(e.born / 1000000n) : ms);
      }
      try { out.files[f] = dec.decode(e.data); } catch { out.pictures[f] = e.data; }
    }
  }
  return out;
}

/** Puts files (path → text, or bytes) into the pretend folder `top`, over any of the same name. */
function put(top, files, times = {}) {
  const enc = new TextEncoder();
  for (const [path, text] of Object.entries(files)) {
    const parts = path.split('/');
    let d = top;
    for (const p of parts.slice(0, -1)) {
      if (!d.contents.has(p)) { const nd = new Directory(new Map()); nd.parent = d; d.contents.set(p, nd); }
      d = d.contents.get(p);
    }
    const file = new File(typeof text === 'string' ? enc.encode(text) : text);
    if (times[path]) file.mtime = BigInt(times[path]) * 1000000n;
    if (made[path]) file.born = BigInt(made[path]) * 1000000n;
    d.contents.set(parts.at(-1), file);
  }
  return top;
}

/** Takes the file at `path` out of the pretend folder `top`. */
function takeOut(top, path) {
  const parts = path.split('/'), name = parts.pop();
  let d = top;
  for (const p of parts) d = d?.contents?.get(p);
  d?.contents?.delete(name);
}

function loadKept(key) {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
}

// Pictures are kept apart from the notes, in the browser's own small database (IndexedDB): localStorage
// has room for about 5 MB in all, and only as text.
let db = null; // (null: not allowed here)
/** @returns the kept pictures: { "assets/a.png": bytes } */
async function keptPictures() {
  const done = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  try {
    if (!db) {
      const open = indexedDB.open('webDemoPictures', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('files');
      db = await done(open);
    }
    const all = db.transaction('files').objectStore('files');
    const [names, bytes] = await Promise.all([done(all.getAllKeys()), done(all.getAll())]);
    return Object.fromEntries(names.map((n, i) => [n, bytes[i]]));
  } catch { return {}; }
}

let told = false;
/** Says, once, that the browser isn't keeping what the visitor does here (a click puts it away). */
function cantKeep() {
  if (told) return;
  told = true;
  const p = document.createElement('p');
  p.setAttribute('role', 'alert');
  p.textContent = 'Your browser can’t keep more changes for this demo: its storage is full or switched off. What you add now is gone when you close this page.';
  p.style.cssText = 'position:fixed;z-index:200;left:50%;bottom:24px;transform:translateX(-50%);width:min(420px,calc(100vw - 32px));box-sizing:border-box;margin:0;padding:12px 16px;border-radius:10px;background:var(--ink);color:var(--bg);font:14px/1.45 var(--font-body);cursor:pointer';
  p.onclick = () => p.remove();
  document.body.append(p);
}

async function start() {
  const enc = new TextEncoder(), dec = new TextDecoder();
  // the pretend disk: "/" holds the "notes" folder (the visitor's kept notes, or an empty one that the
  // core fills with its own sample pages below)
  const kept = loadKept(SAVED);
  Object.assign(made, kept?.made);
  const pictures = await keptPictures(); // (as last kept, to see what changed)
  const root = new PreopenDirectory('/', new Map([['notes', put(new Directory(new Map()), { ...kept?.files, ...(kept && pictures) }, kept?.times)]]));
  const url = new URL('thinky_core.wasm', import.meta.url);
  let module;
  try {
    module = await WebAssembly.compileStreaming(fetch(url));
  } catch {
    // (a server that doesn't say the file is application/wasm: load it the slower way)
    module = await WebAssembly.compile(await (await fetch(url)).arrayBuffer());
  }

  // One running copy of the core. If it stops on an error (a Rust "panic": the program can't go on),
  // a fresh copy is started on the same pretend disk and the notes are opened again, so the page
  // keeps working; only the command that failed is lost.
  let x;
  function boot() {
    const fds = [
      new OpenFile(new File([])), // (nothing to read from the keyboard)
      ConsoleStdout.lineBuffered((m) => console.log('[core] ' + m)),
      ConsoleStdout.lineBuffered((m) => console.warn('[core] ' + m)),
      root,
    ];
    const wasi = new WASI([], [], fds, { debug: false });
    const instance = new WebAssembly.Instance(module, { wasi_snapshot_preview1: wasi.wasiImport });
    wasi.initialize(instance);
    x = instance.exports;
  }
  boot();

  function raw(cmd, args) {
    const c = enc.encode(cmd), a = enc.encode(JSON.stringify(args ?? {}));
    const cp = x.thinky_alloc(c.length), ap = x.thinky_alloc(a.length);
    new Uint8Array(x.memory.buffer, cp, c.length).set(c);
    new Uint8Array(x.memory.buffer, ap, a.length).set(a);
    const out = x.thinky_call(cp, c.length, ap, a.length);
    x.thinky_free(cp, c.length);
    x.thinky_free(ap, a.length);
    // the answer: 4 bytes of length, then JSON (memory may have grown: read it fresh)
    const len = new DataView(x.memory.buffer).getUint32(out, true);
    return JSON.parse(dec.decode(new Uint8Array(x.memory.buffer, out + 4, len)));
  }

  let opened = null; // the "open" arguments, to open again after a restart
  /** One command to the core, as the app's call(): its answer, or an Error with the core's words. */
  function call(cmd, args = {}) {
    let j;
    try {
      j = raw(cmd, args);
    } catch (e) {
      if (!(e instanceof WebAssembly.RuntimeError)) throw e;
      console.warn('[core] stopped on an error in ' + cmd + '; starting it again', e);
      boot();
      if (opened) raw('open', opened);
      throw new Error('Something went wrong in ' + cmd + ' (the demo started its notes engine again).');
    }
    if ('error' in j) throw new Error(j.error);
    if (cmd === 'open') opened = args;
    if (dirty) keepSoon();
    return j.ok;
  }

  const notes = root.dir.contents.get('notes');
  let last = kept?.files || {}; // the notes as last kept, by this tab or another (path → text)
  let lastText = null; // …and exactly as stored (null: not looked at since the page opened)
  let broughtOld = false; // an earlier release's notes were brought along: its copy can go once they're kept here
  // keep the visitor's notes in this browser a moment after a change, and when the page is left
  let timer = 0;
  function keep() {
    clearTimeout(timer);
    if (!dirty) return;
    takeTheirs(); // (kept by another tab a moment ago, its word of it still on the way)
    const now = snapshot(notes);
    for (const f in made) if (!(f in now.times)) delete made[f]; // (gone: a new file of that name is new)
    const text = JSON.stringify({ files: now.files, times: now.times, made });
    if (keepNotes(text)) { dirty = false; last = now.files; lastText = text; } else cantKeep();
    keepPictures(now.pictures);
  }
  function keepSoon() { clearTimeout(timer); timer = setTimeout(keep, 800); }
  function keepNotes(text) {
    let old = null;
    try { old = localStorage.getItem(OLD_SAVED); localStorage.setItem(SAVED, text); if (broughtOld) localStorage.removeItem(OLD_SAVED); return true; } catch { /* full, or switched off */ }
    if (!old || !broughtOld) return false;
    // (an earlier release's notes, brought along by now, may be what takes the room)
    try { localStorage.removeItem(OLD_SAVED); localStorage.setItem(SAVED, text); return true; } catch { localStorage.setItem(OLD_SAVED, old); return false; }
  }
  /** Only the pictures added, changed or gone since the last time are written. */
  function keepPictures(now) {
    const add = Object.keys(now).filter((f) => pictures[f] !== now[f]), gone = Object.keys(pictures).filter((f) => !(f in now));
    if (!add.length && !gone.length) return;
    if (!db) { cantKeep(); return; }
    try {
      const t = db.transaction('files', 'readwrite'), all = t.objectStore('files');
      for (const f of add) all.put(pictures[f] = now[f], f);
      for (const f of gone) { all.delete(f); delete pictures[f]; }
      t.onabort = () => { for (const f of add) delete pictures[f]; cantKeep(); }; // (no room: tried again with the next change)
      t.commit?.(); // (written at once: the page may be closing, and wouldn't wait for it)
    } catch { cantKeep(); }
  }
  addEventListener('pagehide', keep);
  document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });

  // The demo open in two tabs: what the other one keeps comes into this one's folder too, as a synced file
  // does in the app, so that neither writes over the other's notes. (shortcut: a page changed in both within
  // the same second stays as it is here; the app's own merge if that ever matters)
  function takeTheirs() {
    let text = null;
    try { text = localStorage.getItem(SAVED); } catch { /* switched off */ }
    if (!text || text === lastText) return;
    const theirs = JSON.parse(text), here = snapshot(notes).files;
    Object.assign(made, theirs.made);
    for (const f of new Set([...Object.keys(theirs.files), ...Object.keys(last)])) {
      if (theirs.files[f] === last[f] || here[f] !== last[f]) continue;
      if (f in theirs.files) put(notes, { [f]: theirs.files[f] }, theirs.times); else takeOut(notes, f);
    }
    last = theirs.files;
    lastText = text;
    setTimeout(async () => { // (its new pictures, once they're written)
      for (const [f, bytes] of Object.entries(await keptPictures())) if (!(f in pictures)) put(notes, { [f]: pictures[f] = bytes });
    }, 600);
  }
  addEventListener('storage', (e) => { if (e.key === SAVED) takeTheirs(); });

  if (!kept) {
    // the core's own sample notes (the welcome screen's "Start with a few sample pages"), dated today
    const d = new Date();
    call('start_notes', { path: NOTES, today: [d.getFullYear(), d.getMonth() + 1, d.getDate()], demo: true });
    // the website's own first notes, above the app's welcome: what thinky is for and why it exists
    const first = snapshot(notes).files;
    const day = Object.keys(first).find((f) => f.startsWith('journals/'));
    first[day] = INTRO + first[day].replace('Welcome to your new notes folder! ', '');
    first['.thinky/config.edn'] = first['.thinky/config.edn'].replace('["Start here"]', '["Start here" "Garden plan" "Soup recipes" "Editing my novel"]');
    // the tour's pages without the lines for the other kind of device (he found "Start here" crowded)
    for (const f of Object.keys(first)) if (f.startsWith('pages/')) first[f] = onlyFor(matchMedia('(max-width: 860px)').matches ? 'Phone' : 'Computer', first[f]);
    // what the visitor wrote in an earlier release's demo goes over the made-up notes
    // (thinky's own folder was called logseq/ in the demo until Build 63)
    const mine = Object.fromEntries(Object.entries(loadKept(OLD_SAVED) || {}).map(([f, text]) => [f.replace(/^logseq\//, '.thinky/'), text])
      .filter(([f, text]) => !(OLD_FIRST.has(hash(text)) && (f in first || f.startsWith('journals/')))));
    const sample = sampleNotes(d), names = new Set(Object.keys(mine).map((f) => f.toLowerCase()));
    for (const ours of [sample.files, first]) for (const f of Object.keys(ours)) if (names.has(f.toLowerCase())) { delete ours[f]; takeOut(notes, f); } // (theirs has the name, in any capitals)
    Object.assign(made, sample.made);
    put(notes, { ...sample.files, ...first, ...mine }, sample.times);
    last = snapshot(notes).files;
    // Nothing is kept until the visitor changes something: until then the made-up days are counted from
    // the day of each visit, so the demo is never left with only an old first day.
    dirty = broughtOld = Object.keys(mine).length > 0;
    if (dirty) keepSoon(); else clearTimeout(timer);
  }

  /** A file in the pretend folder ("assets/x.png"), as bytes, or null: for pictures. */
  function readFile(rel) {
    let e = notes;
    for (const part of rel.split('/').filter(Boolean)) e = e?.contents?.get(part);
    return e instanceof File ? e.data : null;
  }
  return { call, readFile, folder: NOTES };
}
