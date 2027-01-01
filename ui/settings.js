// Settings, in tabs so nothing needs a long scroll (Build 48's): About (version, updates, what's new),
// Notes (the folder and Check this folder), Safety (deleted pages and pictures, safety copies, backups),
// Look (looks, text size, link colour, page links, property display), Typing & keys (spelling; the
// laptop's keyboard shortcuts), Capture (quick capture; on Windows also the browser button and the
// shortcut key), Help (send feedback, problems log). The tab shows in the address (#/settings/look) and the last one
// is remembered.

import { call, store, nowTime, isApp, isAndroid, isWebDemo, assetUrl, today, own, sameFolder } from './api.js';
import { esc, PROP_SHOWS, MARK_COLORS, builtinHidden, propsHtmlAs, renderBlock, whenText } from './render.js';
import { h, ICON, BRAND, plural, SETTINGS_TABS, motionOn, smoothDetails, resize } from './dom.js';
import { leans } from './liquid.js';
import { promptBox, confirmBox } from './popups.js';
import { ownLine } from './own-looks.js';
import { SKINS, accessCard, lookName, lookState, RUN_ACTIONS } from './app.js';
import { fitChips } from './views.js';
import { keyHtml, chordText, sameKey, SEQ_MS } from './keys.js';
import { madeBy, showBinPage } from './history.js';
import { VERSION } from './version.js';
import { BUILD } from './build.js';

const $ = (sel, root = document) => root.querySelector(sel);

export const TABS = SETTINGS_TABS;

/** Settings for a phone: in the Android app, and in the website's demo on a phone. */
const onPhone = isAndroid || (isWebDemo && matchMedia('(max-width: 860px)').matches);
/** The website's demo only: a line where a setting needs the app itself, so nothing there looks broken. */
const demoSays = (words) => (isWebDemo ? `<p class="note"><b>In this demo:</b> ${words}</p>` : '');

export async function settingsView(app, view, want = null) {
  const failed = !app.vaultOpen && app.vaultError && store.get('vault', ''); // (chosen, but it couldn't be opened just now)
  view.append(h('h1', 'page-title', app.vaultOpen || failed ? 'Settings' : 'Welcome'));
  if (!app.vaultOpen && !failed) view.append(h('p', 'note', 'Choose the folder that holds your notes (the Logseq folder with <code>pages</code> and journals inside), or start a new one: any folder can become a notes folder. Nothing is changed until you edit a page.'));

  // Android: file access first (without it a folder opens with no notes in it)
  if (window.LeanAndroid && !window.LeanAndroid.hasAllFilesAccess()) view.append(accessCard('Allow access to your files'));

  const platform = isApp ? await call('platform').catch(() => '') : '';
  if (!view.isConnected) return;
  smoothDetails(view); // (its boxes that open, like What's new, slide open and shut: dom.js)
  // Build 40 (he asked: some tabs mixed things): About first (he goes there often: the version and
  // updates), then Notes (the folder), Safety (bin, safety copies, backups), Look, Typing & keys and
  // Capture. Build 48 (his pick, Nov 13): Property display moved to Look (it's how notes look), Writing
  // became Typing & keys (spelling, the laptop's keys), and Send feedback and the problems log went to
  // a Help tab of their own, last
  const parts = {
    about: async () => [await aboutCard(app)],
    notes: async () => [folderCard(app)],
    safety: async () => [binCard(app), safetyCard(app), ...(onPhone ? [] : [backupCard(app)])],
    look: async () => [lookCard(app), ...(app.vaultOpen ? [propDisplayCard(app)] : [])],
    typing: async () => [writingCard(), ...(onPhone ? [] : [keysCard(app)])],
    capture: async () => [captureCard(app), ...(platform === 'windows' ? [browserCard(app), windowsCard(app)] : [])],
    ai: async () => [await aiCard(app)],
    help: async () => [learnCard(app), feedbackCard(app), problemsCard()],
  };
  // (Safety, Typing & keys and Capture once a notes folder is open)
  const tabs = TABS.filter(([id]) => app.vaultOpen || !['safety', 'typing', 'capture'].includes(id));
  const OLD = { keys: 'typing', writing: 'typing' }; // (older tabs' addresses)
  if (OLD[want]) want = OLD[want];
  // a newer build waiting: Settings opens on About (unless a tab was asked for)
  let cur = want || (document.documentElement.classList.contains('has-update') ? 'about' : store.get('settingsTab', 'notes'));
  if (OLD[cur]) cur = OLD[cur];
  if (!app.vaultOpen || !tabs.some(([id]) => id === cur)) cur = want && tabs.some(([id]) => id === want) ? want : 'notes';
  const bar = h('div', 'chips set-tabs');
  bar.setAttribute('role', 'tablist');
  bar.setAttribute('aria-label', 'Settings');
  const sfx = free('st-notes').slice(8); // (Settings open on both sides: ids of its own)
  bar.innerHTML = tabs.map(([id, label]) => `<button class="chip" role="tab" id="st-${id}${sfx}" data-tab="${id}" aria-controls="sp-${id}${sfx}">${esc(label)}</button>`).join('');
  view.append(tabArrows(bar));
  fitChips(bar); // a hint (the end fades) if they still don't all fit
  const panels = {};
  const show = async (id) => {
    cur = id;
    leans(bar, bar.querySelector(`[data-tab="${id}"]`));
    bar.querySelectorAll('[data-tab]').forEach((b) => {
      const on = b.dataset.tab === id;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    // the row scrolls sideways when the tabs don't fit (a phone; he asked, Nov 9): the chosen one in view
    const sel = bar.querySelector(`[data-tab="${id}"]`);
    if (sel && bar.scrollWidth > bar.clientWidth) {
      const l = sel.offsetLeft - bar.offsetLeft, r = l + sel.offsetWidth;
      if (l < bar.scrollLeft || r > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = Math.max(0, l - 16);
    }
    for (const p of Object.values(panels)) p.hidden = true;
    if (!panels[id]) { // built the first time it's shown
      const p = h('div', 'set-panel');
      p.id = 'sp-' + id + sfx;
      p.setAttribute('role', 'tabpanel');
      p.setAttribute('aria-labelledby', 'st-' + id + sfx);
      panels[id] = p;
      view.append(p);
      p.append(...await parts[id]());
      if (cur !== id || !view.isConnected) return; // another tab (or page) was picked meanwhile
    }
    panels[id].hidden = false;
    if (app.vaultOpen) store.set('settingsTab', id);
    // the address names the tab (without adding a step for Back): the place shown here (tabs.js)
    app.tabs.replace(view, '#/settings/' + id);
  };
  bar.addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); });
  bar.addEventListener('keydown', (e) => { // arrow keys move between the tabs
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const ids = tabs.map(([id]) => id);
    const next = ids[(ids.indexOf(cur) + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length];
    show(next).then(() => bar.querySelector(`[data-tab="${next}"]`).focus());
  });
  await show(cur);
}

function folderCard(app) {
  const vc = h('div', 'card');
  const path = store.get('vault', '');
  const retry = path && app.vaultError && !app.vaultOpen; // (chosen, but it couldn't be opened just now)
  vc.innerHTML = `<h2>Notes folder</h2>
    ${path ? `<div class="path">${esc(path)}</div>` : '<p class="note">No folder chosen yet.</p>'}
    ${app.vaultError ? `<p class="err">${esc(app.vaultError)}</p>` : ''}
    ${app.vaultOpen ? `<p class="note">${app.summary.pages} pages · journals in <code>${esc(app.summary.config.journals_dir)}</code> · journal titles like “${esc(app.summary.today)}”</p>` : ''}
    ${demoSays('the notes are kept in your browser. In the app they’re files in a folder that you choose here.')}
    <div class="btn-row${retry ? ' retry' : ''}">${retry ? '<button class="btn" data-a="again">Try again</button>' : ''}<button class="btn${retry ? ' ghost' : ''}" data-a="pick"${isWebDemo ? ' disabled' : ''}>${path ? 'Choose another folder' : 'Choose folder'}</button>
    ${app.vaultOpen ? '<button class="btn ghost" data-a="check">Check this folder</button>' : ''}</div>
    <div class="check-out"></div>`;
  $('[data-a="pick"]', vc).onclick = () => folderPicker(app, vc, path);
  // the folder couldn't be opened just now (its settings, config.edn, couldn't be read): opened again
  // as at a start (a fresh page: the tabs as they were kept come back too)
  const again = $('[data-a="again"]', vc);
  if (again) again.onclick = () => {
    again.disabled = true;
    history.replaceState(null, '', location.pathname + location.search);
    location.reload();
  };
  const chk = $('[data-a="check"]', vc);
  const out = $('.check-out', vc);
  // the last check's report stays (he asked, Nov 10): going elsewhere and back shows it again, with
  // when it was made, until "Check again" or another notes folder (app.lastCheck, this run only)
  const show = (r, at) => {
    const list = (items) => `<div class="path">${items.map(esc).join('<br>')}</div>`;
    // Build 48 (he asked: easier to read): the report in short labelled parts, lists one item a line,
    // every ✓ in a column of its own so the ticks line up (okLine)
    const part = (title, body, cls = '') => `<section class="chk-part${cls}"><h3>${title}</h3>${body}</section>`;
    // (one or many: "1 file looks…", "2 files look…")
    const count = (items, one, many) => (items.length === 1 ? `1 ${one}` : `${items.length} ${many}`);
    let html = part('Read', `<p class="chk-line">${plural(r.files, 'file')} read in ${r.load_ms} ms.</p>`);
    html += part('Saving', r.roundtrip_failures.length
      ? `<p class="err"><b>${count(r.roundtrip_failures, 'file would', 'files would')} be reformatted if saved untouched:</b></p>${list(r.roundtrip_failures)}`
      : okLine('Every file can be opened and saved without being reformatted.'));
    let look = '';
    // Build 43 (he asked): each copy can be compared with its page and merged (clash.js openCopyMerge)
    if (r.conflict_copies.length) look += `<p class="note"><b>${count(r.conflict_copies, 'file looks like a copy', 'files look like copies')} made by a sync conflict</b> (e.g. “Page (1).md” next to “Page.md”). <b>Compare and merge</b> shows ${r.conflict_copies.length === 1 ? 'it' : 'each'} side by side with its page, so you can keep what you need; the copy then goes to the bin:</p>
      <ul class="rows conflict-copies">${r.conflict_copies.map((f) => `<li><code>${esc(f)}</code><button type="button" class="btn ghost small cc-merge" data-copy="${esc(f)}">Compare and merge…</button></li>`).join('')}</ul>`;
    // Build 38 (he asked): two pages at the same place under a page and its alias, both listed there
    if (r.alias_clashes?.length) look += `<p class="note"><b>${count(r.alias_clashes, 'pair of pages sits', 'pairs of pages sit')} at the same place under a page and its alias.</b> Both show under the page; renaming one to the other’s name merges them:</p>${list(r.alias_clashes.map(([page, names]) => `${page}: ${names.join(' and ')}`))}`;
    if (r.duplicates.length) look += `<p class="note"><b>${count(r.duplicates, 'page name belongs', 'page names belong')} to more than one file.</b> The first file is the one shown:</p>${list(r.duplicates.map(([n, files]) => `${n}: ${files.join(', ')}`))}`;
    if (r.non_utf8.length) look += `<p class="note"><b>${count(r.non_utf8, 'file isn’t', 'files aren’t')} plain text</b> (shown read-only, never changed):</p>${list(r.non_utf8)}`;
    if (look) html += part('Worth a look', look);
    // one page a line, its number on the right; a click opens it
    const rank = (items, unit) => `<ol class="chk-rank">${items.map(([n, c]) => `<li><a href="#" data-page="${esc(n)}">${esc(n)}</a><span class="n">${unit(c)}</span></li>`).join('')}</ol>`;
    if (r.biggest.length) html += part('Longest pages', rank(r.biggest, (b) => plural(b, 'block')), ' chk-half');
    if (r.most_linked.length) html += part('Most linked', rank(r.most_linked, (c) => plural(c, 'link')), ' chk-half');
    const when = new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    out.innerHTML = `<p class="note check-when">Checked at ${esc(when)}. <b>Check again</b> to see changes since.</p><div class="chk-parts">${html}</div>`;
    out.querySelector('.chk-parts').addEventListener('click', (e) => { if (e.target.closest('.chk-rank a')) app.linkClick(e); });
    out.querySelectorAll('.cc-merge').forEach((b) => { b.onclick = () => import('./clash.js').then((m) => m.openCopyMerge(app, b.dataset.copy)); });
    // a copy that went to the bin: its row goes (and from the kept report, for coming back)
    app.copyMerged = (rel) => {
      out.querySelector(`.cc-merge[data-copy="${CSS.escape(rel)}"]`)?.closest('li')?.remove();
      r.conflict_copies = r.conflict_copies.filter((f) => f !== rel);
    };
    const files = h('section', 'chk-part chk-files', '<h3>Files in <code>assets</code></h3>');
    files.append(missingBox(app, r), picturesBox(app, r));
    out.querySelector('.chk-parts').append(files);
  };
  if (chk && app.lastCheck?.vault === path) {
    show(app.lastCheck.r, app.lastCheck.at);
    chk.textContent = 'Check again';
  }
  if (chk) chk.onclick = async () => {
    chk.disabled = true;
    out.innerHTML = BRAND.wait('Reading every page…');
    try {
      const r = await call('check');
      app.lastCheck = { vault: path, r, at: Date.now() };
      show(r, app.lastCheck.at);
      chk.textContent = 'Check again';
    } catch (e) { out.innerHTML = `<p class="err">${esc(e)}</p>`; }
    chk.disabled = false;
  };
  if (!path) folderPicker(app, vc, '');
  return vc;
}

/** "1.4 MB", "820 KB" (as Windows counts them). */
const fileSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
/** An id (or, with taken, a radio group's name) that no other copy of Settings on screen uses: it can
 *  be open on both sides, and two of the same would get in each other's way. */
function free(base, taken = (id) => document.getElementById(id)) {
  let k = 1;
  while (taken(k === 1 ? base : `${base}-${k}`)) k++;
  return k === 1 ? base : `${base}-${k}`;
}

/** A line of "Check this folder" that says all is well: the ✓ in a column of its own, so the ticks of
 *  every part line up (Build 48); sub: a smaller grey line under it (the 3-day note). */
const okLine = (words, sub = '') => `<p class="chk-ok"><span class="tick" aria-hidden="true">✓</span><span>${words}${sub ? `<span class="chk-sub">${sub}</span>` : ''}</span></p>`;
/** What kind of file a link names (Build 48, he asked: they aren't all pictures): the same picture
 *  types as core/src/app/pictures.rs `PICTURES`. */
const PICTURE_EXT = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif', 'heic', 'heif', 'tif', 'tiff', 'ico']);
export function fileKind(name) {
  const ext = /\.([a-z0-9]{1,10})(?:[#?].*)?$/i.exec(String(name))?.[1]?.toLowerCase() ?? '';
  return PICTURE_EXT.has(ext) ? 'picture' : ext === 'pdf' ? 'PDF' : 'other';
}

/** Part of "Check this folder": the pictures in assets/ that nothing uses, each with a tick box (all
 *  ticked), and a button that moves the ticked ones to the bin (the app checks each one again first,
 *  see core/src/app/pictures.rs). Pictures from the last 3 days aren't listed: a note using one may
 *  still be on its way. */
/** Notes that link to a picture missing from assets (Build 36, he asked): each page (a click opens
 *  it) with the files it lacks. A picture saved on the phone may still be syncing, or never got there. */
function missingBox(app, r) {
  const box = h('div', 'missing-box');
  const miss = r.missing_pictures || [];
  // Build 48 (he asked): every kind of file a note links to is checked, so the words say "files", and
  // each missing one says its kind (picture, PDF, other)
  if (!miss.length) {
    box.innerHTML = okLine('Every file a note links to is in <code>assets</code>.');
    return box;
  }
  const by = new Map();
  for (const [page, file] of miss) by.set(page, [...(by.get(page) || []), file]);
  const fileRow = (f) => { const k = fileKind(f); return `<span class="mf"><span class="kind" data-kind="${k === 'PDF' ? 'pdf' : k}">${k}</span>${esc(f)}</span>`; };
  box.innerHTML = `<h4>Missing files</h4>
    <p class="note">${miss.length === 1 ? 'A note links to a file that isn’t' : `Notes link to ${miss.length} files that aren’t`} in <code>assets</code> on this device. A file added on another device may still be syncing (check your sync app there), or it never got here.</p>
    <ul class="rows">${[...by].map(([page, files]) => `<li><a href="#" data-page="${esc(page)}">${esc(page)}<span class="meta">${files.map(fileRow).join('')}</span></a></li>`).join('')}</ul>`;
  box.addEventListener('click', (e) => { if (!e.target.closest('.bk-restore')) app.linkClick(e); });
  // Build 37: with backups on, each missing picture is looked for in them, with a Restore button
  const bk = app.backupsHere?.();
  if (bk) {
    (async () => {
      for (const li of box.querySelectorAll('.rows li')) {
        const page = li.querySelector('a')?.dataset.page;
        for (const file of by.get(page) || []) {
          const rel = 'assets/' + file;
          const found = await call('backup_find', { kind: bk.kind, dest: bk.dest, rel }).catch(() => null);
          if (!found || !box.isConnected) continue;
          li.insertAdjacentHTML('beforeend', `<button class="btn ghost small bk-restore" data-rel="${esc(rel)}" title="Found in ${esc(found)}">Found in your backup: restore ${esc(file)}</button>`);
        }
      }
    })();
    box.addEventListener('click', async (e) => {
      const btn = e.target.closest('.bk-restore');
      if (!btn) return;
      e.preventDefault();
      try {
        await call('backup_restore', { kind: bk.kind, dest: bk.dest, rel: btn.dataset.rel });
        btn.replaceWith(Object.assign(document.createElement('span'), { className: 'note', textContent: `✓ ${btn.dataset.rel.slice(7)} is back` }));
        r.missing_pictures = r.missing_pictures.filter(([, f]) => 'assets/' + f !== btn.dataset.rel); // (the kept report too)
      } catch (err) { app.toast(String(err), 6000); }
    });
  }
  return box;
}

function picturesBox(app, r) {
  const box = h('div', 'pics-box');
  const list = (items) => `<div class="path">${items.map(esc).join('<br>')}</div>`;
  if (r.pictures_unreadable.length) {
    box.innerHTML = `<p class="note"><b>Pictures weren’t checked:</b> ${plural(r.pictures_unreadable.length, 'file')} couldn’t be read, so it isn’t certain which pictures are still used. If they’re in Google Drive, make them available offline, then check again.</p>${list(r.pictures_unreadable.slice(0, 20))}`;
    return box;
  }
  const pics = r.unused_pictures;
  const recent = r.pictures_recent || 0;
  const checked = r.pictures - recent;
  const newer = recent ? `${recent === 1 ? 'One picture was' : `${recent} pictures were`} added in the last 3 days, so ${recent === 1 ? 'it was' : 'they were'} left out of this check: a new picture can arrive before the note that uses it.` : '';
  if (!r.pictures) return box;
  if (!checked) {
    box.innerHTML = `<p class="note">The ${plural(recent, 'picture')} in <code>assets</code> ${recent === 1 ? 'was' : 'were'} added in the last 3 days, so ${recent === 1 ? 'it isn’t' : 'they aren’t'} checked yet (a note using ${recent === 1 ? 'it' : 'them'} may still be on its way).</p>`;
    return box;
  }
  if (!pics.length) {
    box.innerHTML = okLine(`Nothing to clean up: each of the ${plural(checked, 'picture')} in <code>assets</code> is used by a note.`, newer);
    return box;
  }
  const n = pics.length;
  box.innerHTML = `<h4>Pictures nothing uses</h4>
    <p class="note">${n} of the ${plural(checked, 'picture')} in <code>assets</code> ${n === 1 ? 'isn’t' : 'aren’t'} used by any note, whiteboard or setting: ${fileSize(r.unused_pictures_bytes)} in total.${newer ? `<span class="chk-sub">${newer}</span>` : ''}</p>
    <ul class="pics">${pics.map(([p, b]) => { const nm = esc(p.replace(/^assets\//i, '')); return `<li><label class="pic-tick"><input type="checkbox" checked data-p="${esc(p)}" aria-label="Move ${nm} to the bin"></label><button class="pic-open" type="button" data-src="${esc(assetUrl(p.split('/').map(encodeURIComponent).join('/')))}" title="See this picture"><span class="th"><img src="${esc(assetUrl(p.split('/').map(encodeURIComponent).join('/')))}" alt="" loading="lazy"></span><span class="nm">${nm}</span></button><span class="meta">${fileSize(b)}</span><button class="btn ghost small pic-older" type="button" data-p="${esc(p)}" aria-expanded="false">Where was it used?</button></li>`; }).join('')}</ul>
    <div class="btn-row"><button class="btn ghost" data-a="bin-pics"></button></div>`;
  // pictures this window can't show (HEIC, TIFF…) keep a plain square
  box.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.classList.add('broken'); }, true);
  const btn = $('[data-a="bin-pics"]', box);
  const ticked = () => [...box.querySelectorAll('.pics input:checked')].map((i) => i.dataset.p);
  const label = () => {
    const k = ticked().length;
    btn.textContent = k === n ? 'Move to the bin…' : `Move ${k} to the bin…`;
    btn.disabled = !k;
  };
  label();
  box.addEventListener('change', label);
  // a click on a picture or its name shows it big (the notes' own picture view; a click or Esc closes it)
  box.addEventListener('click', (e) => { const o = e.target.closest('.pic-open'); if (o) app.showImage(o.dataset.src); });
  // "Where was it used?": no note uses it now, so its notes are looked for in the older copies of the
  // pages (core older.rs: .thinky/bak, the safety copies, the backups when on), shown under its row;
  // "Open <page>" asks first (the note isn't on the page now). Again: closes it.
  box.addEventListener('click', async (e) => {
    const btn = e.target.closest('.pic-older');
    const go = e.target.closest('.pc-go');
    if (go) {
      const ok = await confirmBox({ title: `Open “${go.dataset.page}”?` /* (confirmBox escapes its title) */, body: 'The note with this picture was in an older copy of this page; it isn’t on the page now. The page’s History (its ⋯ menu) has its older versions.', ok: 'Open the page' });
      if (ok) app.go('page', go.dataset.page);
      return;
    }
    if (!btn) return;
    const li = btn.closest('li');
    const open = li.querySelector('.pic-ctx');
    if (open) { open.remove(); btn.setAttribute('aria-expanded', 'false'); return; }
    const ctx = h('div', 'pic-ctx');
    ctx.innerHTML = BRAND.wait('Looking in the older copies…');
    li.append(ctx);
    btn.setAttribute('aria-expanded', 'true');
    const on = app.backupsHere?.();
    let hits;
    try { hits = await call('picture_in_older', { picture: btn.dataset.p, kind: on ? on.kind : '', dest: on ? on.dest : '' }); }
    catch (err) { ctx.innerHTML = `<p class="err">${esc(said(err))}</p>`; return; }
    const FROM = { bak: 'backup by', copy: 'safety copy made by', zip: 'snapshot', git: 'git backup' };
    const where = `<code>${own()}/bak</code>, the safety copies${on ? ' and your backups' : ''}`;
    ctx.innerHTML = !hits.length
      ? `<p class="note">Not in any older copy of your pages (looked in ${where}). It may have been pasted and never kept in a note, or it was used before the oldest copy.</p>`
      : `<p class="note">${hits.length === 1 ? 'A note used it' : `${hits.length} notes used it`} in older copies of your pages (newest first):</p>
        <ul class="pc-list">${hits.map((x) => `<li>
          <div class="pc-head"><b>${esc(x.page)}</b><span class="meta">${esc(whenText(x.when))} · ${esc(FROM[x.from] || '')} ${esc(x.which)}</span>
            ${x.exists ? `<button class="btn ghost small pc-go" type="button" data-page="${esc(x.page)}">Open ${esc(x.page)}…</button>` : '<span class="meta">(the page isn’t in your notes now)</span>'}</div>
          ${x.path.length ? `<div class="pc-path">${x.path.map((t) => esc(t)).join(' › ')}</div>` : ''}
          <div class="pc-note">${renderBlock(x.note).html}</div></li>`).join('')}</ul>`;
  });
  btn.onclick = async () => {
    const paths = ticked();
    const k = paths.length;
    if (!k) return;
    const ok = await confirmBox({
      title: k === 1 ? 'Move this picture to the bin?' : `Move these ${k} pictures to the bin?`,
      body: `${k === 1 ? 'It goes' : 'They go'} to the bin, <code>${own()}/.recycle</code> in your notes folder (where deleted pages go), so nothing is lost; there ${k === 1 ? 'its name says' : 'each one’s name says'} where it came from (it starts with “assets%2F”). To bring one back: Settings → Safety → Deleted pages and pictures → Pictures → Put back. A picture a note has started using since the check stays where it is.`,
      ok: 'Move to the bin',
    });
    if (!ok) return;
    btn.disabled = true;
    try {
      await app.rescan(); // take in notes changed elsewhere since the check
      const res = await call('bin_pictures', { paths });
      const m = res.moved.length;
      // the kept report (coming back to Settings) no longer lists the ones moved
      const moved = new Set(res.moved);
      r.unused_pictures = r.unused_pictures.filter(([p]) => !moved.has(p));
      r.unused_pictures_bytes = r.unused_pictures.reduce((n, [, b]) => n + b, 0);
      const left = res.skipped.length;
      box.innerHTML = `<h4>Pictures nothing uses</h4>${okLine(`Moved ${plural(m, 'picture')} to the bin (<code>${own()}/.recycle</code>).`)}
        ${left ? `<p class="note"><b>${left} stayed where ${left === 1 ? 'it was' : 'they were'}:</b></p>${list(res.skipped.map(([p, why]) => `${p}: ${why}`))}` : ''}`;
      app.toast(`Moved ${plural(m, 'picture')} to the bin.`);
      app.binChanged?.();
    } catch (e) { app.toast(String(e), 6000); label(); }
  };
  return box;
}

/** Android without "all files access": folders show, but the notes in them can't be read. */
const noAccess = () => !!window.LeanAndroid && !window.LeanAndroid.hasAllFilesAccess();
/** A refusal's words (the app's answers are words; the dev server's come in an Error). */
const said = (e) => String(e?.message ?? e);
/** A name for a new folder that isn't taken in the folder listed: "Notes", else "Notes 2"… */
function freeName(list, base) {
  const taken = new Set(list.dirs.map((d) => d.name.toLowerCase()));
  for (let k = 1; ; k++) { const n = k === 1 ? base : `${base} ${k}`; if (!taken.has(n.toLowerCase())) return n; }
}

/**
 * The folder picker (Settings → Notes folder, and the welcome screen): folders to step through, from
 * the places `roots` gives (home and drives; Android: the phone's storage). opts.mode:
 * - 'open' (default): "Use this folder" takes any folder: a notes folder opens as it is; one inside a
 *   notes folder offers that one; any other is set up as a new notes folder once he says so
 *   (`useHere`: plainly for an empty one, with a warning for one holding other things). "New
 *   folder" makes a folder in the one shown and steps into it.
 * - 'new' (the welcome screen's "Create a new notes folder"): a name and "Create notes folder": a new
 *   folder in the one shown, set up as a notes folder, with the tour if ticked. Starts in Documents
 *   when home has one.
 * - 'choose' (Settings → Backups' "Choose…"): any folder outside every notes folder;
 *   "Use this folder" hands its path to opts.pick, Cancel calls opts.cancel. With opts.git it says
 *   whether the folder is a git clone (a GitHub backup needs one), but takes it either way.
 * Nothing is ever made in a notes folder or inside one (the core refuses too, start.rs).
 */
export async function folderPicker(app, card, start, opts = {}) {
  const mode = opts.mode || 'open';
  let box = $('.picker', card);
  if (!box) { box = h('div', 'picker'); card.append(box); }
  box.dataset.mode = mode;
  const roots = await call('roots');
  let list = null;
  let name = null; // ('new': the name he typed, kept while he steps through folders; else a free one)
  let tour = true;
  let busy = false;
  const crumbs = (parent) => `<div class="crumbs">${roots.map((r) => `<button data-p="${esc(r)}">${esc(r)}</button>`).join('')}
    ${parent ? `<button data-p="${esc(parent)}">↑ Up</button>` : ''}</div>`;
  const show = async (p, first = false) => {
    let l;
    try { l = await call('list_dir', { path: p }); }
    catch (e) {
      // (a saved folder that's gone: start from the top instead)
      if (first && p !== roots[0]) return show(roots[0]);
      box.innerHTML = `${crumbs(null)}<p class="err" style="padding:10px">${esc(e)}</p>`;
      return;
    }
    // (a new notes folder: Documents is a better first place than home itself)
    const docs = first && mode === 'new' && l.dirs.find((d) => d.name.toLowerCase() === 'documents');
    if (docs) return show(docs.path);
    list = l;
    const empty = !l.files && !l.dirs.length;
    let foot;
    if (mode === 'new') {
      const blocked = noAccess() ? 'First allow access to your files (above).' : l.vault ? 'This is a notes folder: choose a place outside it.' : l.inside ? 'This is inside a notes folder: choose a place outside it.' : '';
      foot = `<div class="foot pk-make">
        <label class="pk-name"><span>Name</span><input type="text" value="${esc(name ?? freeName(l, 'Notes'))}" autocomplete="off" spellcheck="false" aria-label="Name of the new notes folder"></label>
        <label class="toggle pk-tour"><input type="checkbox"${tour ? ' checked' : ''}> Add the short tour (4 pages)</label>
        <div class="btn-row"><button class="btn" data-create${blocked ? ' disabled' : ''}>Create notes folder</button>
        <span class="note pk-msg">${blocked || 'It’s made inside the folder shown above.'}</span></div></div>`;
    } else if (mode === 'choose') {
      // (backups: never in a notes folder or inside one, where they'd be synced and backed up again.
      //  Build 50, he asked Nov 18: a GitHub backup's clone holds a copy of the notes, so it has
      //  `pages` and looks like a notes folder; with the GitHub kind a git clone that isn't the open
      //  notes folder can be used. core backup.rs `check_place` still refuses the open one, or one
      //  inside it or holding it.)
      const open = app.summary?.root;
      const copy = opts.git && l.vault && l.git && !l.inside && !sameFolder(l.path, open);
      const no = sameFolder(l.path, open) ? 'This is your notes folder: choose a folder outside it.'
        : l.inside ? `This is inside the notes folder <code>${esc(l.inside)}</code>: choose a folder outside it.`
          : l.vault && !copy ? (opts.git ? 'This is a notes folder, not a git repository: choose a folder outside it, or a clone of your backup repository.' : 'This is a notes folder: choose a folder outside it.') : '';
      const why = no || (copy
        ? 'A git repository holding a copy of your notes: backups are saved and uploaded from here. Each backup makes it match your notes folder exactly (earlier versions stay in its history).'
        : opts.git
          ? (l.git ? 'A git repository: backups are saved and uploaded from here. It must be one made only for your backups: thinky backs nothing up into a folder that holds another project.' : 'Not a git repository yet: clone your backup repository into a folder first (<code>git clone …</code>), then choose that folder.')
          : 'Backups are saved in this folder.');
      foot = `<div class="foot"><button class="btn" data-use${no ? ' disabled' : ''}>Use this folder</button><button class="btn ghost pk-new" data-new>${ICON.plus}New folder</button><button class="btn ghost" data-cancel>Cancel</button>
        <span class="note pk-msg">${why}</span></div>`;
    } else {
      const why = noAccess() ? 'First allow access to your files (above).'
        : l.vault ? 'This is a notes folder.'
          : l.inside ? `This folder is inside the notes folder <code>${esc(l.inside)}</code>.`
            : empty ? 'A new notes folder can start here.'
              : l.other_notes ? cantRead(l)
              : 'No notes here yet: open the folder that holds <code>pages</code>, or start a new one.';
      const off = noAccess() ? ' disabled' : '';
      foot = `<div class="foot"><button class="btn" data-use${off}>Use this folder</button><button class="btn ghost pk-new" data-new${off}>${ICON.plus}New folder</button>
        <span class="note pk-msg">${why}</span></div>`;
    }
    box.innerHTML = `${crumbs(l.parent)}
      <div class="path" style="margin:8px 10px">${esc(l.path)}</div>
      <ul>${l.dirs.map((d) => `<li><button data-p="${esc(d.path)}">${esc(d.name)}${d.vault ? '<span class="badge">notes folder</span>' : ''}</button></li>`).join('')
        || `<li class="note" style="padding:10px 12px">${empty ? 'This folder is empty.' : 'No folders here.'}</li>`}</ul>${foot}`;
  };
  box.onclick = async (ev) => {
    const b = ev.target.closest('[data-p]');
    if (b) return show(b.dataset.p);
    if (ev.target.closest('[data-cancel]')) return opts.cancel?.();
    if (busy || !list) return;
    const act = ev.target.closest('[data-use], [data-new], [data-create]');
    if (!act || act.disabled) return;
    busy = true;
    try {
      if (act.matches('[data-use]')) await (mode === 'choose' ? opts.pick(list.path) : useHere(app, list));
      else if (act.matches('[data-new]')) { const p = await newFolder(list); if (p) await show(p); }
      else await create();
    } finally { busy = false; }
  };
  box.oninput = (ev) => {
    if (ev.target.matches('.pk-name input')) name = ev.target.value;
    if (ev.target.matches('.pk-tour input')) tour = ev.target.checked;
  };
  box.onkeydown = (ev) => { if (ev.key === 'Enter' && ev.target.matches('.pk-name input')) { ev.preventDefault(); $('[data-create]', box)?.click(); } };
  // 'new': a folder of that name in the one shown, set up as a notes folder
  const create = async () => {
    const msg = $('.pk-msg', box);
    const btn = $('[data-create]', box);
    btn.disabled = true;
    let p;
    try { p = await call('new_folder', { path: list.path, name: name ?? freeName(list, 'Notes') }); }
    catch (e) { msg.innerHTML = `<span class="err">${esc(said(e))}</span>`; btn.disabled = false; return; }
    if (!(await startNotes(app, p, tour))) btn.disabled = false;
  };
  await show(start || roots[0], true);
}

/** "New folder": asks for a name (again with the reason, if it can't be used) and makes it in the
 *  folder listed. Its path, or null. */
async function newFolder(list) {
  let value = freeName(list, 'New folder');
  let err = '';
  for (;;) {
    const v = await promptBox({ title: 'New folder', body: `In <code>${esc(list.path)}</code>${err ? `<br><span class="err">${esc(err)}</span>` : ''}`, value, ok: 'Make folder' });
    if (v === null) return null;
    try { return await call('new_folder', { path: list.path, name: v }); }
    catch (e) { err = said(e); value = v; }
  }
}

/** Why the notes in this folder can't be read (list_dir's `other_notes`: Obsidian's folders, or other Markdown
 *  files), or ''. */
const cantRead = (l) => (!l.other_notes ? '' : `${l.other_notes === 'obsidian' ? 'This is an Obsidian folder' : 'This folder has Markdown notes'}, but thinky can’t read ${l.other_notes === 'obsidian' ? 'Obsidian’s layout' : 'this layout'}: it reads notes kept in <code>pages</code> and <code>journals</code> folders, as Logseq keeps them.`);

/** "Use this folder": a notes folder opens; inside one, that one is offered; any other folder can be
 *  started as a new notes folder (startHere). */
async function useHere(app, list) {
  if (list.vault) return useVault(app, list.path);
  if (list.inside) {
    const ok = await confirmBox({ title: 'This folder is inside a notes folder', body: `It’s part of the notes folder <code>${esc(list.inside)}</code>. Open that one?`, ok: 'Open it' });
    if (ok) await useVault(app, list.inside);
    return;
  }
  const empty = !list.files && !list.dirs.length;
  const nm = `“${esc(list.path.split(/[\\/]/).filter(Boolean).pop() || list.path)}”`; // (its name; the path is above)
  const things = [list.files && plural(list.files, 'file'), list.dirs.length && plural(list.dirs.length, 'folder')].filter(Boolean).join(' and ');
  const ask = confirmBox({
    title: empty ? 'Start a new notes folder here?' : list.other_notes ? 'Your notes here won’t show in thinky' : 'Start a notes folder among other things?',
    body: (empty
      ? `${nm} is empty. It gets the folders <code>pages</code> and <code>journals</code> and a small settings folder, <code>.thinky</code>. To open it in Logseq too, rename <code>.thinky</code> to <code>logseq</code>.`
      : `${list.other_notes ? cantRead(list) : `${nm} already holds ${things}, but no notes.`} The folders <code>pages</code>, <code>journals</code> and <code>.thinky</code> would be added beside them; nothing that’s there is changed. <b>A folder of its own</b> keeps notes apart from everything else: Cancel, then <b>New folder</b>.`)
      + '<label class="toggle pk-tour"><input type="checkbox" checked> Add the short tour (4 pages)</label>',
    ok: empty ? 'Start here' : 'Start here anyway',
  });
  const tick = /** @type {HTMLInputElement} */ (document.querySelector('.modal .pk-tour input')); // (read once it's answered)
  if (await ask) await startNotes(app, list.path, tick ? tick.checked : true);
}

/** Set up `path` as a new notes folder (start.rs; with the tour: its first page opens) and open it.
 *  False (and why, in a message) if it couldn't be. */
async function startNotes(app, path, demo) {
  let r;
  try { r = await call('start_notes', { path, today: today(), demo }); }
  catch (e) { app.toast(said(e), 7000); return false; }
  await useVault(app, path, r.start ? '#/page/' + encodeURIComponent(r.start) : '#/journals');
  if (app.vaultOpen && !r.start) app.toast('Your new notes folder is ready.', 3500); // (the tour's page says so itself)
  return true;
}

/** Open the notes folder at path, at `place` (default: the Journals). */
export async function useVault(app, path, place = '#/journals') {
  // the pages on screen (the other side too) belong to the folder open now: saved there first
  if (!(await app.leaveAll())) return;
  store.set('vault', path);
  app.vaultError = null;
  // (a big folder takes a moment the first time: say so where the page will be)
  const v = h('div', 'view'); v.innerHTML = BRAND.wait('Opening your notes…');
  app.pane.el.replaceChildren(v);
  await app.openVault();
  // one side, one tab: the tabs were the other folder's pages
  app.tabs.reset(app.vaultOpen ? place : '#/settings');
  app.draw(app.pane);
}

function lookCard(app) {
  // each card is a live miniature drawn with that look's own tokens
  const sc = h('div', 'card');
  // Build 39 (he picked "a day look and a night look"): Light / Dark / Match system, then the day looks and
  // the night looks; with Light or Dark only that list shows, with Match system both
  sc.innerHTML = `<h2>Look</h2><p class="note">Pick how your notes look. Each card is a live preview.</p>
    <div class="look-mode" role="radiogroup" aria-label="Light or dark">${[['light', 'Light'], ['dark', 'Dark'], ['system', 'Match system']]
      .map(([m, t]) => `<button type="button" role="radio" data-mode="${m}">${t}</button>`).join('')}</div>
    <p class="note look-mode-note"></p>
    <h3 class="look-h" data-for="day">Day look</h3><div class="skin-cards" data-for="day"></div>
    <h3 class="look-h" data-for="night">Night look</h3><div class="skin-cards" data-for="night"></div>`;
  const paint = () => {
    const st = lookState();
    leans($('.look-mode', sc), sc.querySelector(`[data-mode="${st.mode}"]`));
    sc.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-checked', b.dataset.mode === st.mode));
    sc.querySelectorAll('[data-for]').forEach((x) => { x.hidden = st.mode !== 'system' && x.dataset.for !== (st.mode === 'dark' ? 'night' : 'day'); });
    sc.querySelectorAll('.skin-card').forEach((b) => b.setAttribute('aria-pressed', b.dataset.skin === (b.dataset.dark ? st.night : st.day)));
    $('.look-mode-note', sc).textContent = st.mode === 'system'
      ? 'The day look shows while your system is light, the night look while it is dark.'
      : st.mode === 'dark' ? 'Always the night look.' : 'Always the day look.';
  };
  sc.querySelector('.look-mode').onclick = (e) => { const b = e.target.closest('[data-mode]'); if (b) { app.setLookMode(b.dataset.mode); paint(); } };
  const sample = `<div class="sheet"><div class="day-head"><p class="weekday">Sunday</p><div class="page-title">October 25th, 2026</div></div>
    <div class="outline day-body">
      <div class="blk" style="--d:0"><span class="bul"></span><div class="bc">Read <a class="pl">Marta Pell</a> on bread <a class="tag"><span class="hash">#</span>reading</a></div></div>
      <div class="blk" style="--d:1"><span class="bul"></span><div class="bc">cold-proving is the <mark>key idea</mark></div></div>
      <div class="blk marker-done" style="--d:0"><span class="bul"></span><div class="bc"><input type="checkbox" class="todo" checked tabindex="-1">order more flour</div></div>
    </div></div>`;
  const cards = () => {
    sc.querySelectorAll('.skin-card').forEach((b) => b.remove());
    for (const s of SKINS) {
      const b = h('button', 'skin-card', `<div class="stage">${sample}</div><div class="label"><b>${lookName(s)}</b><span>${esc(s.note)}</span></div>`);
      b.dataset.skin = s.id;
      if (s.dark) b.dataset.dark = '1';
      b.onclick = () => { app.setSkin(s.id); paint(); };
      $(`.skin-cards[data-for="${s.dark ? 'night' : 'day'}"]`, sc).append(b);
    }
    paint();
  };
  cards();
  // looks of his own (own-looks.js): one line under the cards, which are drawn again when a colours file changes
  if (isWebDemo) sc.insertAdjacentHTML('beforeend', demoSays('every look works. In the app you can also make one in your own colours.'));
  else if (app.vaultOpen) {
    sc.insertAdjacentHTML('beforeend', ownLine(own() + '/looks'));
    const start = /** @type {HTMLButtonElement} */ ($('.own-start', sc));
    start.onclick = () => { start.disabled = true; app.newOwnLook().then(paint).finally(() => { start.disabled = false; }); };
    app.looksChanged = () => { if (sc.isConnected) cards(); };
    app.loadOwnLooks();
  }
  const size = h('div', 'size-row');
  // Build 46 (he asked, Nov 11: the whole screen changed size while the slider was being dragged, so
  // it moved under the finger): while dragging only the sample line shows the new size; letting go
  // (or − / +) sets it everywhere
  size.innerHTML = `<label>Text size <button type="button" class="btn ghost small sz-step" data-d="-1" aria-label="Smaller text">−</button><input type="range" min="0.8" max="1.6" step="0.05" value="${app.textSize()}" aria-label="Text size"><button type="button" class="btn ghost small sz-step" data-d="1" aria-label="Larger text">+</button> <span class="v">${Math.round(app.textSize() * 100)}%</span></label>
    <span class="note">On the laptop also Ctrl + and Ctrl −.</span>
    <div class="size-sample" aria-hidden="true"><span class="ss-dot"></span>A note at this size.</div>`;
  const r = $('input', size), szSample = $('.size-sample', size);
  const sayPct = (v) => { $('.v', size).textContent = Math.round(v * 100) + '%'; };
  const preview = () => { sayPct(Number(r.value)); szSample.style.zoom = String(Number(r.value) / app.textSize()); };
  const apply = () => { r.value = String(app.textSize(Number(r.value))); sayPct(Number(r.value)); szSample.style.zoom = ''; };
  r.oninput = preview;
  r.onchange = apply; // (let go of the slider, or its arrow keys)
  size.onclick = (e) => {
    const b = e.target.closest('.sz-step');
    if (!b) return;
    r.value = String(Math.round((Number(r.value) + 0.05 * Number(b.dataset.d)) * 20) / 20);
    apply();
  };
  sc.append(size);
  // wide mode (also t w, and a page's ⋯ menu): notes use the whole width instead of a reading width
  if (!onPhone) {
    const wide = h('label', 'toggle wide-row', `<input type="checkbox"${app.wide ? ' checked' : ''}> Wide mode: notes use the whole width of the window <kbd>t w</kbd>`);
    $('input', wide).onchange = (e) => app.setWide(e.target.checked, true);
    sc.append(wide);
  }
  // animations (Build 38, he asked): opening and closing fades and slides; off = nothing moves
  // (html[data-motion="off"], app.css; boot.js sets it before the first paint)
  const motion = h('label', 'toggle motion-row', `<input type="checkbox"${store.get('motion', true) ? ' checked' : ''}> Animations: menus, the calendar, search and dialogs fade and slide as they open and close`);
  $('input', motion).onchange = (e) => {
    store.set('motion', e.target.checked);
    if (e.target.checked) delete document.documentElement.dataset.motion;
    else document.documentElement.dataset.motion = 'off';
  };
  sc.append(motion);
  sc.append(textStyle(app));
  return sc;
}

// Link colour, how page links look, and fonts, on top of whichever look is chosen. Fonts are ones
// that come with the app or are already on the computer/phone, so nothing extra is downloaded or stored.
const LINK_COLOURS = ['#2F6BFF', '#7B5CFF', '#E0457B', '#E8590C', '#0F9D8A', '#D93636'];
// Page links: the look's own way (Plain and Plain night: colour only, like Logseq; the others
// underlined), or the same in every look (html[data-links], skins.css). Tags stay as they are.
const LINK_STYLES = [['', 'Look’s own'], ['underline', '<span class="lk-u">Underlined</span>'], ['color', 'Colour only'], ['brackets', 'Show [[ ]]']];
// Fonts that come with the app work everywhere; the rest are the device's own (Windows has many,
// phones have their own sans-serif, serif, monospace and handwriting).
const ON = isAndroid ? 'this phone' : 'this computer';
const FONTS = [
  ['', 'The look’s own'],
  ['"Newsreader", Georgia, serif', 'Newsreader (comes with the app)'],
  ['"IBM Plex Sans", system-ui, sans-serif', 'IBM Plex Sans (comes with the app)'],
  ['"Bricolage Grotesque", system-ui, sans-serif', 'Bricolage Grotesque (comes with the app)'],
  ['"IBM Plex Mono", ui-monospace, monospace', 'IBM Plex Mono (comes with the app)'],
  ...(isAndroid ? [
    ['sans-serif', 'The phone’s own sans-serif'],
    ['serif', 'The phone’s own serif'],
    ['monospace', 'The phone’s own monospace'],
    ['cursive', 'The phone’s own handwriting'],
  ] : [
    ['"Segoe UI", system-ui, sans-serif', 'Segoe UI'],
    ['Calibri, "Segoe UI", sans-serif', 'Calibri'],
    ['Candara, "Segoe UI", sans-serif', 'Candara'],
    ['Bahnschrift, "Segoe UI", sans-serif', 'Bahnschrift'],
    ['Verdana, sans-serif', 'Verdana'],
    ['Cambria, Georgia, serif', 'Cambria'],
    ['Georgia, serif', 'Georgia'],
    ['Constantia, Georgia, serif', 'Constantia'],
    ['"Palatino Linotype", Palatino, serif', 'Palatino'],
    ['"Sitka Text", Georgia, serif', 'Sitka'],
    ['Consolas, ui-monospace, monospace', 'Consolas'],
    ['system-ui, sans-serif', 'This computer’s own sans-serif'],
    ['serif', 'This computer’s own serif'],
  ]),
  ['other', `Another font on ${ON}…`],
];

function textStyle(app) {
  const box = h('div', 'text-style');
  const fb = free('ts-body'), ft = free('ts-title');
  const link = store.get('linkColor', '');
  const linkStyle = store.get('linkStyle', '');
  const opts = (cur) => {
    const known = FONTS.some(([v]) => v === cur);
    const custom = cur && !known ? `<option value="${esc(cur)}" selected>${esc(cur.split(',')[0].replace(/"/g, ''))}</option>` : '';
    return custom + FONTS.map(([v, label]) => `<option value="${esc(v)}"${known && v === cur ? ' selected' : ''}>${esc(label)}</option>`).join('');
  };
  box.innerHTML = `<div class="ts-row"><span class="ts-l">Link colour</span><div class="swatches" role="group" aria-label="Link colour">
      <button type="button" class="sw own" data-c="" aria-pressed="${!link}">Look’s own</button>
      ${LINK_COLOURS.map((c) => `<button type="button" class="sw" data-c="${c}" style="--c:${c}" title="${c}" aria-label="Link colour ${c}" aria-pressed="${link.toLowerCase() === c.toLowerCase()}"></button>`).join('')}
      <label class="sw pick" title="Any colour" aria-pressed="${!!link && !LINK_COLOURS.some((c) => c.toLowerCase() === link.toLowerCase())}"><input type="color" value="${esc(link || '#4A3CB0')}" aria-label="Pick any colour"></label></div></div>
    <div class="ts-row"><span class="ts-l">Page links</span><div class="lk-opts" role="group" aria-label="How page links look">
      ${LINK_STYLES.map(([v, label]) => `<button type="button" class="chip" data-lk="${v}" aria-pressed="${linkStyle === v}">${label}</button>`).join('')}</div></div>
    <div class="ts-row"><label class="ts-l" for="${fb}">Text font</label><select id="${fb}" data-k="fontBody">${opts(store.get('fontBody', ''))}</select></div>
    <div class="ts-row"><label class="ts-l" for="${ft}">Titles</label><select id="${ft}" data-k="fontTitle">${opts(store.get('fontTitle', ''))}</select></div>`;
  const setLink = (c) => {
    store.set('linkColor', c);
    app.applyTextStyle();
    app.showSkin(document.documentElement.dataset.skin, true); // (Plain's accent is its link colour: the widget, bars and capture box follow)
    box.querySelectorAll('.sw').forEach((b) => b.setAttribute('aria-pressed', String(b.classList.contains('pick') ? !!c && !LINK_COLOURS.includes(c) : (b.dataset.c || '') === c)));
  };
  box.querySelector('.swatches').addEventListener('click', (e) => {
    const b = e.target.closest('button.sw');
    if (b) setLink(b.dataset.c || '');
  });
  box.querySelector('input[type=color]').addEventListener('input', (e) => setLink(e.target.value));
  box.querySelector('.lk-opts').addEventListener('click', (e) => {
    const b = e.target.closest('[data-lk]');
    if (!b) return;
    store.set('linkStyle', b.dataset.lk);
    app.applyTextStyle();
    box.querySelectorAll('[data-lk]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  });
  box.querySelectorAll('select').forEach((sel) => {
    let before = sel.value;
    sel.onchange = async () => {
      let v = sel.value;
      if (v === 'other') {
        const name = await promptBox({ title: 'Which font?', body: `Type the name of a font installed on ${ON}, for example ${isAndroid ? 'Roboto' : 'Garamond'}.`, placeholder: 'Font name' });
        const clean = (name || '').replace(/["';{}<>\\]/g, '').trim();
        if (!clean) { sel.value = before; return; }
        v = `"${clean}", system-ui, sans-serif`;
        sel.insertAdjacentHTML('afterbegin', `<option value="${esc(v)}">${esc(clean)}</option>`);
        sel.value = v;
      }
      before = v;
      store.set(sel.dataset.k, v);
      app.applyTextStyle();
    };
  });
  return box;
}

function captureCard(app) {
  const c = app.summary.config;
  const card = h('div', 'card');
  const where = free('where', (n) => document.querySelector(`[name="${n}"]`)); // (one choice per copy of Settings)
  card.innerHTML = `<h2>Quick capture</h2>
    <p class="note">What gets added when you share something to the app (phone share menu, the widget’s +, the shortcut key and “Send to today’s journal” from the browser extension on the laptop). Same settings as Logseq’s, kept in <code>${own()}/config.edn</code>, so Logseq uses them too.
    <br><code>{time}</code> = time, <code>{date}</code> = today’s date, <code>{text}</code> = what you shared or typed, <code>{url}</code> = its web address (or the picture).</p>
    ${demoSays('nothing can be shared to it. The phone’s share menu, the widget, the shortcut key and the browser extension come with the app.')}
    <label class="field">Shared text and links<input data-f="text" value="${esc(c.capture_text)}"></label>
    <label class="field">Shared pictures<input data-f="media" value="${esc(c.capture_media)}"></label>
    <div class="radio"><label><input type="radio" name="${where}" value="today" ${c.capture_today ? 'checked' : ''}> Add to today’s journal</label>
      <label><input type="radio" name="${where}" value="page" ${c.capture_today ? '' : 'checked'}> Add to the page <input data-f="page" value="${esc(c.capture_page)}" class="inline"></label></div>
    <p class="note preview"></p>
    <div class="btn-row"><button class="btn" data-a="save">Save</button><span class="note saved" hidden>Saved to config.edn</span></div>`;
  const f = (k) => $(`[data-f="${k}"]`, card);
  const preview = () => {
    const tpl = f('text').value;
    const line = tpl.replace('{time}', nowTime()).replace('{date}', app.summary.today).replace('{text}', 'An article worth reading').replace('{url}', 'https://example.org/article');
    $('.preview', card).innerHTML = `Example: <code>- ${esc(line)}</code>`;
  };
  card.oninput = preview;
  preview();
  $('[data-a="save"]', card).onclick = async () => {
    try {
      const s = await call('set_capture', { text: f('text').value, media: f('media').value, today: $('input[type=radio]:checked', card).value === 'today', page: f('page').value });
      app.summary.config = s.config;
      app.sendCaptureConfig();
      $('.saved', card).hidden = false;
      setTimeout(() => ($('.saved', card).hidden = true), 2500);
    } catch (e) { app.toast(String(e), 6000); }
  };
  return card;
}


// The browser extension (browser/ in the repo; native_host.rs in the app): Set up registers the app as
// its receiver for Edge and Chrome; the extension itself comes from the Edge Add-ons store or the
// Chrome Web Store (their ids: clip.rs EXTENSION_IDS), or is loaded unpacked from the folder Set up
// fills ("Load unpacked", for testing or before the stores have it).
const STORES = {
  edge: 'https://microsoftedge.microsoft.com/addons/detail/cpdmmmcipjfebaemgdnbamipolboaokn',
  chrome: 'https://chromewebstore.google.com/detail/ggainimehhgjmblabbjkiemfhhlhcgnk',
};
// the website's how-to page (site/highlights.html), also linked from the extension's box and store page
const HOWTO = 'https://srikanth-iyer.github.io/thinky/highlights.html';
function browserCard(app) {
  const card = h('div', 'card');
  card.innerHTML = `<h2>Highlights from your browser</h2>
    <p class="note">With the ${BRAND.word} extension in Edge or Chrome you highlight passages as you read, then send them all at once to the article’s own page in your notes (one page per article, the day’s highlights under the date, each linked to its place in the article).</p>
    <ul class="note how">
      <li>Highlight: select text, then right-click → <b>Highlight for thinky</b>, or press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>H</kbd>.</li>
      <li>Send: click the extension’s button next to the address bar (or <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>L</kbd>), then <b>Send</b>.</li>
      <li>One passage to today’s journal: right-click → <b>Send to today’s journal</b>, or <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>J</kbd>.</li>
      <li class="again-how">See them again: open the extension’s box on an article and the passages already in your notes are marked on it (a paler yellow, underlined) and listed. To have them marked whenever you come back, tick <b>Show my highlights again on pages I’ve highlighted</b> in the box (the browser asks once to let it see the pages you open).</li>
      <li>On your phone: share an article to ${BRAND.word} (Share → <b>Add to journal</b>) and the box lists the passages your notes already have from it.</li>
    </ul>
    <p class="note"><button class="btn ghost small" data-a="howto">How highlights work, step by step</button></p>
    <p class="note keys-how">These are the keys of a new setup (an extension set up before Build 34 keeps <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>H</kbd> for Highlight). To see or change them, open <code class="ext-keys">edge://extensions/shortcuts</code> in Edge <button class="btn ghost small" data-a="copykeys">Copy address</button> or <code class="ext-keys-chrome">chrome://extensions/shortcuts</code> in Chrome <button class="btn ghost small" data-a="copykeyschrome">Copy address</button> (a browser doesn’t let a page open these for you).</p>
    <p class="note ext-state" role="status" hidden></p>
    <div class="btn-row"><button class="btn" data-a="setup">Set up</button></div>
    <div class="steps" hidden>
      <p class="note">Then add the extension to your browser:</p>
      <div class="btn-row"><button class="btn" data-a="edge">Get it for Edge</button><button class="btn" data-a="chrome">Get it for Chrome</button></div>
      <details class="note unpacked"><summary>Or load it by hand (Edge)</summary>
        <ol class="note">
          <li>In Edge, open <code>edge://extensions</code> <button class="btn ghost small" data-a="copyext">Copy address</button></li>
          <li>Turn on <b>Developer mode</b> (on the left, near the bottom).</li>
          <li>Click <b>Load unpacked</b> and choose the folder that just opened in Explorer: <code class="ext-folder"></code> <button class="btn ghost small" data-a="copyfolder">Copy</button></li>
        </ol>
      </details>
      <p class="note">Then click the puzzle-piece button next to the address bar and pin <b>thinky highlights</b>, so its button stays in view.</p>
    </div>`;
  const state = $('.ext-state', card), steps = $('.steps', card), btn = $('[data-a="setup"]', card);
  const show = (st) => {
    if (st.folder) $('.ext-folder', card).textContent = st.folder;
    if (st.set_up) {
      state.hidden = false;
      state.textContent = 'Set up: the extension in Edge or Chrome can now reach your notes.';
      btn.textContent = 'Show the steps again';
    }
  };
  call('browser_status').then(show).catch(() => {});
  btn.onclick = async () => {
    btn.disabled = true;
    try { show({ ...(await call('browser_setup')), set_up: true }); steps.hidden = false; }
    catch (e) { app.toast(String(e), 8000); }
    finally { btn.disabled = false; }
  };
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); app.toast('Copied', 1200); } catch { app.toast('Couldn’t copy'); } };
  $('[data-a="edge"]', card).onclick = () => app.openUrl(STORES.edge);
  $('[data-a="chrome"]', card).onclick = () => app.openUrl(STORES.chrome);
  $('[data-a="howto"]', card).onclick = () => app.openUrl(HOWTO);
  $('[data-a="copyext"]', card).onclick = () => copy('edge://extensions');
  $('[data-a="copykeys"]', card).onclick = () => copy('edge://extensions/shortcuts');
  $('[data-a="copykeyschrome"]', card).onclick = () => copy('chrome://extensions/shortcuts');
  $('[data-a="copyfolder"]', card).onclick = () => copy($('.ext-folder', card).textContent);
  return card;
}

function windowsCard(app) {
  const card = h('div', 'card');
  const hk = store.get('captureKey', '');
  card.innerHTML = `<h2>Capture from anywhere on the laptop</h2>
    <p class="note">Press a key combination (for example Ctrl+Alt+N) anywhere in Windows to open a small box that adds a note to your journal, pre-filled with what you last copied.</p>
    <p class="note key-how">The key works instantly because a tiny helper waits for it in the background (it starts with Windows and uses under 2 MB of memory). Remove the key to turn the helper off.</p>
    <div class="btn-row"><input class="filter key" readonly placeholder="Click here, then press keys" value="${esc(hk)}">
      <button class="btn" data-a="setkey">Save</button><button class="btn ghost" data-a="clearkey" ${hk ? '' : 'hidden'}>Remove</button></div>
    <div class="banner key-state" role="status" hidden><span></span><button class="btn ghost small" data-a="retrykey">Try again</button></div>`;
  const key = $('.key', card);
  // the key as the app has it now (the helper's, or the portable copy's Start-menu shortcut), which
  // way this copy answers it, and whether it works right now: if the helper doesn't hold it (say,
  // another program took the key when Windows started), a line says so, and why, with Try again
  const keyState = $('.key-state', card);
  let savedKey = '', waits = 0, timer = 0;
  const showState = (st) => {
    clearTimeout(timer);
    const words = $('span', keyState), retry = $('[data-a="retrykey"]', keyState);
    if (!st.helper || !st.key || st.running) { keyState.hidden = true; waits = 0; return; }
    keyState.hidden = false;
    if (st.starting && waits < 20) { // (a helper takes a few seconds at most)
      words.textContent = `${st.key} is starting…`;
      retry.hidden = true;
      waits++;
      timer = setTimeout(refresh, 1000);
      return;
    }
    waits = 0;
    retry.hidden = false;
    words.textContent = st.fallback
      ? `${st.key} still opens the box the slow way (the old Start-menu shortcut): its helper couldn’t take the key yet. ${st.why}`
      : `${st.key} isn’t working right now. ${st.why || 'Its helper isn’t running.'}`;
  };
  const refresh = () => call('get_shortcut').then((st) => {
    if (!card.isConnected) return;
    savedKey = typeof st.key === 'string' ? st.key : '';
    if (document.activeElement !== key) { // (not while he's choosing a new key)
      key.value = savedKey;
      store.set('captureKey', savedKey);
      $('[data-a="clearkey"]', card).hidden = !key.value;
    }
    if (!st.helper) $('.key-how', card).textContent = 'This portable copy uses a Windows Start-menu shortcut for the key instead, which can take a few seconds to open the box.';
    showState(st);
  }).catch(() => {});
  refresh();
  $('[data-a="retrykey"]', keyState).onclick = async (ev) => {
    const btn = ev.currentTarget;
    if (btn.disabled || !savedKey) return;
    btn.disabled = true;
    $('span', keyState).textContent = `Trying ${savedKey} again…`;
    try { await call('set_shortcut', { key: savedKey }); app.toast(`Done: press ${savedKey} anywhere to add a note.`, 4000); }
    catch (e) { app.toast(String(e), 8000); }
    finally { btn.disabled = false; refresh(); }
  };
  key.onkeydown = (e) => {
    e.preventDefault();
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return;
    const k = e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : (/^F\d+$/.test(e.key) ? e.key : null);
    if (!k) return;
    const mods = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean);
    if (mods.length < 2 && !/^F\d+$/.test(k)) { app.toast('Use two of Ctrl, Alt and Shift with a key, e.g. Ctrl+Alt+N'); return; }
    key.value = [...mods, k].join('+');
  };
  $('[data-a="setkey"]', card).onclick = async (ev) => {
    const btn = ev.currentTarget;
    if (!key.value || btn.disabled) return;
    btn.disabled = true; // (the helper takes a moment to start)
    try {
      const saved = await call('set_shortcut', { key: key.value });
      if (typeof saved === 'string' && saved) key.value = saved;
      store.set('captureKey', key.value); $('[data-a="clearkey"]', card).hidden = false;
      app.toast(`Done: press ${key.value} anywhere to add a note.`, 4000);
    }
    catch (e) { app.toast(String(e), 8000); }
    finally { btn.disabled = false; refresh(); }
  };
  $('[data-a="clearkey"]', card).onclick = async () => {
    try { await call('set_shortcut', { key: '' }); store.set('captureKey', ''); key.value = ''; $('[data-a="clearkey"]', card).hidden = true; }
    catch (e) { app.toast(String(e), 6000); }
    refresh();
  };
  return card;
}

/** The bin (.thinky/.recycle, like Logseq): deleted pages (the newest 50) and, in a section of their
 *  own, every picture "Check this folder" moved there, newest move first; "Put back" returns one to
 *  exactly where it was (its name in the bin says so, see core/src/app/pictures.rs). */
/** Property display (Build 37, he asked Nov 6): how each property shows on the notes, for any
 *  property: Show, Quiet (smaller, lighter), Icon (a small sign; its words on hover) or Hidden (like
 *  id::), and an optional mark (a thin coloured line down the note's left edge). Saved in the notes
 *  folder (.thinky/thinky.json) so the laptop and the phone agree; render.js applies it. */
/** Settings' tab row on a phone (Build 43, he asked Nov 10: it wasn't plain that the tabs scroll): a small
 *  ‹ / › at an edge while tabs are hidden past it (a press scrolls the row that way; screen readers skip
 *  them, the tabs themselves are reachable), and the first time the row doesn't fit, a short nudge of it.
 *  Still one line (he asked, Nov 9). Nothing shows when every tab fits (a laptop). */
function tabArrows(bar) {
  const wrap = h('div', 'set-tabs-wrap');
  const arrow = (dir) => {
    const b = h('button', `tab-arrow ${dir}`, dir === 'prev' ? '‹' : '›');
    b.type = 'button';
    b.tabIndex = -1;
    b.setAttribute('aria-hidden', 'true');
    b.hidden = true;
    b.onclick = () => bar.scrollBy({ left: (dir === 'prev' ? -1 : 1) * bar.clientWidth * 0.7, behavior: 'smooth' });
    return b;
  };
  const prev = arrow('prev'), next = arrow('next');
  wrap.append(prev, bar, next);
  const paint = () => {
    const more = bar.scrollWidth > bar.clientWidth + 2;
    prev.hidden = !more || bar.scrollLeft < 2;
    next.hidden = !more || bar.scrollLeft + bar.clientWidth > bar.scrollWidth - 2;
    wrap.classList.toggle('more', more);
    if (more && !store.get('setTabsNudged', false) && bar.isConnected) {
      store.set('setTabsNudged', true);
      if (motionOn() && bar.scrollLeft < 2) {
        bar.scrollTo({ left: 48, behavior: 'smooth' });
        setTimeout(() => { if (bar.scrollLeft <= 50) bar.scrollTo({ left: 0, behavior: 'smooth' }); }, 450);
      }
    }
  };
  bar.addEventListener('scroll', paint, { passive: true });
  new ResizeObserver(paint).observe(bar);
  document.fonts?.ready.then(paint);
  return wrap;
}

/** Writing (Build 40: its own tab): the spelling check (Build 34, he asked): the system's own check, as
 *  he types; the words are underlined and a right-click (on the phone, the keyboard) offers the right
 *  spelling. Nothing leaves the device. */
// The optional AI features (Build 51, ui/ai.js; he asked, Nov 18): off until a service is picked. Dropdowns,
// not a wall of boxes (his words: "I don't want to clutter up the UI"): the service, then only what it
// needs (an address for a program on this computer or "Other", a key for a service on the internet), the
// models for text and for pictures (filled from the service's own list), the by:: ai mark, and a folded
// Advanced part: extra wishes for Polish note, added after thinky's own fixed instructions (he decided:
// those are built in and can't be broken; empty = the default).
async function aiCard(app) {
  const ai = await import('./ai.js');
  const card = h('div', 'card ai-card');
  let s = ai.aiSettings();
  // (the phone sends only to https:// addresses (AiKeys.kt), so a program "on this computer" isn't offered
  // there; one chosen before stays listed, so it can be turned off)
  const list = (await ai.providers().catch(() => [])).filter((p) => !isAndroid || p.key !== 'none' || p.id === s.provider);
  const opt = (v, label, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(label)}</option>`;
  card.innerHTML = `<h2>AI <span class="note">(optional)</span></h2>
    <p class="note">Off until you choose a service. thinky sends something to the AI only when you use one of its features (Polish note, Picture to text, Ask about this page, Suggest links, aliases and a description, Suggest places), shows you what it suggests, and saves nothing until you press its button. Your key stays on this device, never in your notes.</p>
    ${demoSays('AI is off, because it needs the app.')}
    <label class="field">Service<select data-f="provider"${isWebDemo ? ' disabled' : ''}>${opt('', 'Off', !s.provider)}${list.map((p) => opt(p.id, p.name, p.id === s.provider)).join('')}</select></label>
    <p class="note small ai-say"></p>
    <label class="field ai-base" hidden>Address<input data-f="base" spellcheck="false" autocomplete="off" placeholder="https://…/v1"></label>
    <div class="ai-key" hidden>
      <label class="field">Key<input data-f="key" type="password" spellcheck="false" autocomplete="off" placeholder="Paste your key"></label>
      <div class="btn-row"><button class="btn" data-a="savekey">Save key</button><button class="btn ghost" data-a="dropkey" hidden>Remove key</button><span class="note ai-keysay"></span></div>
    </div>
    <div class="ai-models" hidden>
      <label class="field">Model for text<select data-f="textModel"></select></label>
      <label class="field ai-type" hidden>Model’s name<input data-f="typed" spellcheck="false" autocomplete="off" placeholder="e.g. llama3.2"></label>
      <label class="field">Model for pictures<select data-f="pictureModel"></select></label>
      <div class="btn-row"><button class="btn ghost" data-a="test">Test</button><span class="note ai-test" role="status"></span></div>
      <label class="toggle"><input type="checkbox" data-f="mark"${s.mark ? ' checked' : ''}> Mark notes the AI writes with <code>by:: ai</code></label>
      <div><label class="toggle ai-places"><input type="checkbox" data-f="places"${s.places ? ' checked' : ''}> Suggest places for quick captures</label></div>
      <p class="note small">Adds a button to File quick captures for the ones your rules don’t cover. It shows what would be sent before anything goes. Filing by your rules never uses AI.</p>
      <details class="ai-adv"><summary>Advanced</summary>
        <label class="field">Your own wishes for Polish note<textarea data-f="polish" rows="3" placeholder="e.g. Use British spelling. Keep my abbreviations."></textarea></label>
        <p class="note small">Added after thinky’s own instructions, which stay as they are. Leave it empty for the usual behaviour.</p>
      </details>
    </div>`;
  const f = (k) => $(`[data-f="${k}"]`, card);
  let models = [];
  const prov = () => list.find((p) => p.id === s.provider);
  const fillModels = () => {
    const have = new Set(models);
    const t = s.textModel, p = s.pictureModel;
    const extra = (m) => (m && !have.has(m) ? opt(m, m, true) : '');
    f('textModel').innerHTML = (t ? '' : opt('', models.length ? 'Choose a model' : 'Press Test to list the models', true)) + extra(t) + models.map((m) => opt(m, m, m === t)).join('') + opt('__type', 'Type a name…', false);
    f('pictureModel').innerHTML = opt('', 'Same as the model for text', !p) + extra(p) + models.map((m) => opt(m, m, m === p)).join('');
  };
  let asked = 0; // (only the newest question's answer is shown)
  const load = async (quiet) => {
    const say = $('.ai-test', card);
    const me = ++asked;
    say.textContent = 'Asking for its models…';
    try {
      const got = await ai.listModels(s);
      if (me !== asked) return;
      models = got;
      say.textContent = `✓ Connected: ${models.length} model${models.length === 1 ? '' : 's'}.`;
    } catch (e) {
      if (me !== asked) return;
      models = [];
      say.textContent = quiet ? '' : String(e.message || e);
    }
    fillModels();
  };
  const draw = async () => {
    const p = prov();
    $('.ai-say', card).textContent = p ? p.note : 'Polish note and the other AI features stay hidden while this is off.';
    const local = p && p.key === 'none';
    $('.ai-base', card).hidden = !p || !(p.id === 'other' || local);
    f('base').value = s.base || (p ? p.base : '');
    $('.ai-key', card).hidden = !p || p.key === 'none';
    $('.ai-models', card).hidden = !p;
    if (p && p.key !== 'none') {
      const has = await ai.keyHas(p.id);
      $('[data-a="dropkey"]', card).hidden = !has;
      $('.ai-keysay', card).textContent = has ? '✓ A key is saved on this device.' : '';
      f('key').placeholder = has ? 'Paste a new key to replace it' : 'Paste your key';
    }
    fillModels();
    f('polish').value = s.extra.polish || '';
  };
  f('provider').onchange = async () => {
    s = ai.setAiSettings({ provider: f('provider').value, base: '', textModel: '', pictureModel: '' });
    models = [];
    asked++; // (the last service's model list, still on its way, is not this one's)
    $('.ai-test', card).textContent = '';
    await draw();
    const p = prov();
    if (p && (p.key === 'none' || await ai.keyHas(p.id))) load(true);
  };
  f('base').onchange = async () => {
    const v = f('base').value.trim();
    try {
      const b = v ? await call('ai_check_base', { base: v }) : '';
      const was = s.base;
      s = ai.setAiSettings({ base: b === prov()?.base ? '' : b });
      $('.ai-test', card).textContent = '';
      // ("Other"'s key goes only to the address it was saved with)
      if (s.provider === 'other' && s.base !== was && await ai.keyHas('other')) $('.ai-keysay', card).textContent = 'Paste the key again to use it with this address.';
      load(true);
    } catch (e) { asked++; $('.ai-test', card).textContent = String(e.message || e); } // (a model list still on its way says nothing over this)
  };
  $('[data-a="savekey"]', card).onclick = async () => {
    try {
      // "Other": the key is kept with the address in the box (it goes there and nowhere else)
      const v = f('base').value.trim();
      if (s.provider === 'other' && !v) throw new Error('Type the address first: the key is kept for that address only.');
      const base = s.provider === 'other' ? await call('ai_check_base', { base: v }) : '';
      await ai.keySet(s.provider, f('key').value, base);
      f('key').value = '';
      await draw();
      load(false);
    } catch (e) { $('.ai-keysay', card).textContent = String(e.message || e); }
  };
  $('[data-a="dropkey"]', card).onclick = async () => {
    await ai.keySet(s.provider, '').catch(() => {});
    await draw();
  };
  f('textModel').onchange = () => {
    const v = f('textModel').value;
    $('.ai-type', card).hidden = v !== '__type';
    if (v === '__type') { f('typed').focus(); return; }
    s = ai.setAiSettings({ textModel: v });
  };
  f('typed').onchange = () => { s = ai.setAiSettings({ textModel: f('typed').value.trim() }); $('.ai-type', card).hidden = true; fillModels(); };
  f('pictureModel').onchange = () => { s = ai.setAiSettings({ pictureModel: f('pictureModel').value }); };
  f('mark').onchange = () => { s = ai.setAiSettings({ mark: f('mark').checked }); };
  f('places').onchange = () => { s = ai.setAiSettings({ places: f('places').checked }); app.countCaptures(); };
  f('polish').onchange = () => { s = ai.setAiSettings({ extra: { ...s.extra, polish: f('polish').value.slice(0, 2000) } }); };
  $('[data-a="test"]', card).onclick = () => load(false);
  await draw();
  const p = prov();
  if (p && (p.key === 'none' || await ai.keyHas(p.id))) load(true);
  return card;
}

function writingCard() {
  const card = h('div', 'card writing');
  card.innerHTML = '<h2>Spelling</h2>';
  const spell = h('label', 'toggle spell-row', `<input type="checkbox"${store.get('spellcheck', true) ? ' checked' : ''}> Check spelling as I type ${matchMedia('(pointer: coarse)').matches ? '(your keyboard suggests the right word)' : '(right-click an underlined word for suggestions)'}`);
  $('input', spell).onchange = (e) => {
    store.set('spellcheck', /** @type {HTMLInputElement} */ (e.target).checked);
    for (const ta of /** @type {NodeListOf<HTMLTextAreaElement>} */ (document.querySelectorAll('textarea.ed'))) ta.spellcheck = /** @type {HTMLInputElement} */ (e.target).checked; // (a note being typed in now too)
  };
  card.append(spell);
  return card;
}

function propDisplayCard(app) {
  const card = h('div', 'card prop-display');
  const SAY = { show: 'Show', quiet: 'Quiet', icon: 'Icon', hidden: 'Hidden' };
  const cap = (c) => c[0].toUpperCase() + c.slice(1);
  // what each choice looks like (Build 40, he asked: he couldn't tell the kinds apart): one note drawn
  // with each rule for by::, by the app's own property drawing and this look's colours
  const props = [['by', 'claude']];
  const ex = (name, says, rule) => `<figure class="pd-ex"><figcaption><b>${name}</b> ${says}</figcaption>
    <div class="pd-note"${rule.mark ? ` data-mark="${rule.mark}"` : ''}><i class="pd-dot"></i><div class="pd-w">Draft the talk${propsHtmlAs(props, { by: { icon: '●', ...rule } })}</div></div></figure>`;
  card.innerHTML = `<h2>Property display</h2><p class="note">Choose how a property shows on your notes. Here is one note with <code>by:: claude</code> under each choice:</p>
    <div class="pd-demo" aria-label="Examples">${ex('Show', 'as usual', { show: 'show' })}${ex('Quiet', 'smaller, lighter', { show: 'quiet' })}${ex('Icon', 'its words on hover', { show: 'icon' })}${ex('Hidden', 'kept, not shown', { show: 'hidden' })}${ex('+ Mark', 'a line beside it', { show: 'show', mark: 'blue' })}</div>
    <p class="note small">A mark goes with any of the four. A hidden property is still there: the note menu’s “Show hidden properties” shows it. Saved in your notes folder (<code>${own()}/thinky.json</code>), so your laptop and phone agree. Each property’s own page (Properties → its name) has the same choice. Properties Logseq is told to hide (<code>:block-hidden-properties</code> in <code>config.edn</code>) are hidden here too.</p>
    <ul class="rows prop-rules"></ul>
    <form class="prop-add"><input class="prop-new" list="prop-keys" placeholder="A property’s name, e.g. by" aria-label="A property’s name" autocomplete="off" spellcheck="false"><datalist id="prop-keys"></datalist><button class="btn small" type="submit">Add</button></form>`;
  const list = $('.prop-rules', card), add = $('.prop-add', card), input = $('.prop-new', card);
  const rules = () => ({ ...(app.folderSettings?.propertyDisplay || {}) });
  const draw = () => {
    const r = rules(), keys = Object.keys(r).sort();
    list.innerHTML = keys.map((k) => {
      const x = r[k] || {}, show = PROP_SHOWS.includes(x.show) ? x.show : 'show';
      return `<li data-k="${esc(k)}"><code class="pr-k">${esc(k)}::</code>
        <select class="pr-show" aria-label="How ${esc(k)} shows">${PROP_SHOWS.map((v) => `<option value="${v}"${v === show ? ' selected' : ''}>${SAY[v]}</option>`).join('')}</select>
        <input class="pr-icon" value="${esc(x.icon || '●')}" maxlength="2" aria-label="The icon for ${esc(k)}" title="The icon (a character or emoji)"${show === 'icon' ? '' : ' hidden'}>
        <select class="pr-mark" aria-label="A mark on notes with ${esc(k)}"><option value="">No mark</option>${MARK_COLORS.map((c) => `<option value="${c}"${c === x.mark ? ' selected' : ''}>${cap(c)} mark</option>`).join('')}</select>
        <button class="btn ghost small pr-del" type="button" aria-label="Back to usual for ${esc(k)}">Remove</button></li>`;
    }).join('') || '<li class="note">No rules yet: every property shows as usual.</li>';
  };
  const save = async (k, rule) => {
    const r = rules();
    if (rule) r[k] = rule; else delete r[k];
    try { await app.setFolderSetting('propertyDisplay', Object.keys(r).length ? r : null); } catch (err) { app.toast(String(err), 6000); }
    draw();
  };
  const ruleOf = (li) => ({ show: $('.pr-show', li).value, icon: $('.pr-icon', li).value.trim() || '●', mark: $('.pr-mark', li).value });
  list.addEventListener('change', (e) => {
    const li = e.target.closest('li[data-k]');
    if (li) save(li.dataset.k, ruleOf(li));
  });
  list.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-k]');
    if (li && e.target.closest('.pr-del')) save(li.dataset.k, null);
  });
  add.onsubmit = (e) => {
    e.preventDefault();
    const k = input.value.trim().replace(/::\s*$/, '').toLowerCase();
    if (!k) return;
    if (!/^[\p{L}\p{N}_.\/-]+$/u.test(k)) { app.toast('A property’s name is letters, numbers and - _ . / only.', 4000); return; }
    if (builtinHidden(k)) { app.toast(`${k}:: is one the app always hides (Logseq keeps it for itself).`, 4000); return; }
    input.value = '';
    if (!rules()[k]) save(k, { show: 'quiet', icon: '●', mark: '' });
  };
  call('props').then((ps) => { $('#prop-keys', card).innerHTML = ps.map(([k]) => `<option value="${esc(k)}">`).join(''); }).catch(() => {});
  draw();
  return card;
}

/** Backups (Build 37, he asked Nov 6): optional, off unless turned on here; this computer only (the
 *  phone's notes are the same files, synced). A dated zip of the notes folder in a folder outside it
 *  (the last few kept), or a copy into a git repository folder, saved ("commit") and uploaded
 *  ("push") with git. Only when something changed. App.backupNow does it; core/src/app/backup.rs. */
function backupCard(app) {
  const card = h('div', 'card backup-card');
  const b = app.backupPrefs();
  card.innerHTML = `<h2>Backups</h2><p class="note">Keep copies of your notes folder somewhere else, so a page or picture deleted by mistake can be brought back. Made only when something changed. Off unless you turn it on; each computer has its own setting.</p>
    ${demoSays('there’s no folder to back up to. The app can do it.')}
    <label class="bk-on"><input type="checkbox" class="bk-on-in"${b.on ? ' checked' : ''}${isWebDemo ? ' disabled' : ''}> Back up my notes</label>
    <div class="bk-opts"${isWebDemo ? ' inert' : ''}>
      <fieldset class="bk-kind"><legend>How</legend>
        <label><input type="radio" name="bk-kind" value="zip"${b.kind !== 'git' ? ' checked' : ''}> <b>Snapshot folder</b>: a dated zip of the notes in a folder you choose (no account needed)</label>
        <label><input type="radio" name="bk-kind" value="git"${b.kind === 'git' ? ' checked' : ''}> <b>GitHub</b> (or any git repository): needs <a href="https://git-scm.com" target="_blank" rel="noopener">git</a> and a folder cloned from your backup repository; every snapshot stays in its history</label>
      </fieldset>
      <div class="bk-row"><label class="bk-l" for="bk-dest">Folder</label><span class="bk-dest-row"><input class="bk-dest" id="bk-dest" type="text" value="${esc(b.dest)}" placeholder="${b.kind === 'git' ? 'C:\\Users\\you\\notes-backup (a git clone)' : 'C:\\Users\\you\\notes-backups'}" spellcheck="false" autocomplete="off"><button class="btn ghost small bk-choose" type="button" aria-expanded="false">Choose…</button></span></div>
      <div class="bk-pick"></div>
      <p class="note bk-hint">Outside your notes folder (a backup inside it would be synced and backed up again).</p>
      <label class="bk-row"><span class="bk-l">How often</span><select class="bk-every"><option value="week"${b.every !== 'day' ? ' selected' : ''}>Once a week</option><option value="day"${b.every === 'day' ? ' selected' : ''}>Once a day</option></select></label>
      <label class="bk-row bk-keep-row"${b.kind === 'git' ? ' hidden' : ''}><span class="bk-l">Keep</span><select class="bk-keep">${[2, 4, 8, 12].map((n) => `<option value="${n}"${n === Number(b.keep) ? ' selected' : ''}>the last ${n}</option>`).join('')}</select></label>
      <div class="bk-other" hidden><p class="note"></p><button class="btn ghost small bk-here" type="button">Back up this folder instead</button></div>
      <div class="bk-actions"><button class="btn small bk-now" type="button">Back up now</button><span class="note bk-last"></span></div>
    </div>`;
  const $$ = (sel) => $(sel, card);
  const paint = () => {
    const p = app.backupPrefs();
    $$('.bk-opts').classList.toggle('off', !p.on);
    $$('.bk-keep-row').hidden = p.kind === 'git';
    const other = app.backupElsewhere(p); // (made for another notes folder: nothing is backed up now)
    $$('.bk-other').hidden = !other;
    if (other) $('.note', $$('.bk-other')).innerHTML = `These backups are for <code>${esc(p.root)}</code>. The notes folder open now isn’t backed up.`;
    $$('.bk-now').disabled = other;
    const when = p.last ? new Date(p.last).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    $$('.bk-last').textContent = p.on && !p.dest ? 'Choose a folder: nothing is backed up yet.' : p.said ? `${p.last ? `Last backup: ${when}. ` : ''}${p.said}` : (p.on ? 'No backup yet.' : '');
  };
  card.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('.bk-on-in')) app.setBackupPrefs({ on: t.checked });
    else if (t.name === 'bk-kind') app.setBackupPrefs({ kind: t.value });
    else if (t.matches('.bk-dest')) app.setBackupPrefs({ dest: t.value.trim() });
    else if (t.matches('.bk-every')) app.setBackupPrefs({ every: t.value });
    else if (t.matches('.bk-keep')) app.setBackupPrefs({ keep: Number(t.value) });
    paint();
  });
  // "Choose…": the app's folder picker under the box (again: closes it); a folder picked goes in the box
  const shut = () => { $$('.bk-pick').replaceChildren(); $$('.bk-choose').setAttribute('aria-expanded', 'false'); };
  $$('.bk-choose').onclick = () => {
    if ($$('.bk-pick').firstChild) return shut();
    $$('.bk-choose').setAttribute('aria-expanded', 'true');
    folderPicker(app, $$('.bk-pick'), $$('.bk-dest').value.trim(), {
      mode: 'choose',
      git: app.backupPrefs().kind === 'git',
      pick: (path) => { $$('.bk-dest').value = path; app.setBackupPrefs({ dest: path }); shut(); paint(); $$('.bk-choose').focus(); },
      cancel: () => { shut(); $$('.bk-choose').focus(); },
    });
  };
  $$('.bk-here').onclick = () => { // (with its own backup folder: the other folder's snapshots stay as they are)
    app.setBackupPrefs({ root: app.summary.root, dest: '', last: 0, said: '' });
    $$('.bk-dest').value = '';
    paint();
    $$('.bk-choose').focus();
  };
  $$('.bk-now').onclick = async () => {
    app.setBackupPrefs({ dest: $$('.bk-dest').value.trim() });
    const btn = $$('.bk-now');
    btn.disabled = true; btn.textContent = 'Backing up…';
    try { await app.backupNow(); } finally { btn.disabled = false; btn.textContent = 'Back up now'; paint(); }
  };
  paint();
  return card;
}

function binCard(app) {
  const card = h('div', 'card');
  card.innerHTML = `<h2>Deleted pages and pictures</h2><p class="note">Pages you delete, and pictures moved here from “Check this folder”, wait in the bin (<code>${own()}/.recycle</code> in your notes folder, like Logseq). Bring one back with Restore or Put back.</p>
    <ul class="rows bin bin-pages"></ul><h3 class="bin-pics-h" hidden>Pictures</h3><ul class="rows bin bin-pics" hidden></ul>`;
  const pages = $('.bin-pages', card);
  const pics = $('.bin-pics', card);
  const when = (r) => new Date(r.when * 1000).toLocaleDateString();
  const thumb = (r) => `<img class="bin-th" src="${esc(assetUrl(own() + '/.recycle/' + encodeURIComponent(r.file)))}" alt="" loading="lazy">`;
  const draw = async () => {
    let items = [];
    try { items = await call('recycled'); } catch { /* none */ }
    const p = items.filter((r) => !r.picture);
    const q = items.filter((r) => r.picture); // newest move first (the list comes newest first)
    pages.innerHTML = p.slice(0, 50).map((r) => `<li><button type="button" class="bin-see" data-see="${esc(r.file)}" title="See this page">${esc(r.name)}</button><span class="meta">${when(r)}</span><button class="btn ghost small" data-f="${esc(r.file)}">Restore</button></li>`).join('')
      || '<li class="note">No deleted pages.</li>';
    pics.innerHTML = q.map((r) => `<li><button type="button" class="bin-see bin-pic" data-src="${esc(assetUrl(own() + '/.recycle/' + encodeURIComponent(r.file)))}" title="See this picture">${thumb(r)}${esc(r.picture.replace(/^assets\//i, ''))}</button><span class="meta">${when(r)}</span><button class="btn ghost small" data-f="${esc(r.file)}" data-pic>Put back</button></li>`).join('');
    pics.hidden = $('.bin-pics-h', card).hidden = !q.length;
  };
  card.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.classList.add('broken'); }, true);
  // a click on a page or a picture shows it (read-only), to decide whether to bring it back
  const restore = async (b) => {
    try {
      const name = await call('restore', { file: b.dataset.f }); // a picture: where it went ("assets/sub/x.png")
      const at = name.lastIndexOf('/');
      if (b.hasAttribute('data-pic')) app.toast(`Put “${name.slice(at + 1)}” back in ${name.slice(0, at)}.`);
      else { await app.refreshNames(); app.toast(`Restored “${name}”`); }
      draw();
    } catch (err) { app.toast(String(err), 6000); }
  };
  card.onclick = (e) => {
    const see = e.target.closest('.bin-see');
    if (see?.dataset.src) return app.showImage(see.dataset.src);
    if (see) return showBinPage(app, see.dataset.see, () => restore(card.querySelector(`[data-f="${CSS.escape(see.dataset.see)}"]`)));
    const b = e.target.closest('[data-f]');
    if (b) restore(b);
  };
  app.binChanged = draw; // pictures moved to the bin from the check above show up here
  draw();
  return card;
}

/** Safety copies (core/src/app/safety.rs): the notes changed in the last 3 days, copied each time the
 *  folder opens, and a note's earlier text when it was changed or removed somewhere else; kept in the
 *  notes folder (.thinky/.safety-<device>), so both devices' show, each saying who made it. Open a copy, then a
 *  note, to read it as it was and put that version back. */
function safetyCard(app) {
  const card = h('div', 'card');
  card.innerHTML = `<h2>Safety copies</h2>
    <p class="note">Each time your notes folder opens, the app keeps a copy of the notes changed in the last 3 days. When a note is changed or removed somewhere else (your ${isAndroid ? 'computer' : 'phone'}, Claude, another app), the app also keeps its text from before. The copies are kept in your notes folder, in hidden folders in <code>${own()}</code> (<code>.safety-computer-…</code>, <code>.safety-phone-…</code>, which Logseq leaves alone), so Google Drive keeps them in the cloud too, and your computer’s and your phone’s both show here. Each keeps its newest 15, one a day for the last week, and every earlier text from the last week; all of them together at most about 100 MB (the oldest go first). The app checks a page’s file again right before it saves, but a change that lands at that very moment can still be missed. If a note gets damaged or overwritten, open a copy and put the earlier version back.</p>
    ${demoSays('no copies are made. That needs the app.')}
    <div class="sc"${isWebDemo ? ' hidden' : ''}></div>`;
  const body = $('.sc', card);
  const when = (s) => new Date(s * 1000).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const NOW = { same: 'same as now', changed: 'changed since', gone: 'deleted since' };
  const row = (attr, label, meta) => `<li><button type="button" ${attr}><span>${esc(label)}</span><span class="meta">${esc(meta)}</span></button></li>`;
  const holds = (c) => [c.notes && plural(c.notes, 'note'), c.before && plural(c.before, 'earlier version')].filter(Boolean).join(' · ');

  const copies = async () => {
    let items = [];
    try { items = await call('safety_copies'); } catch { /* none */ }
    body.innerHTML = items.length
      ? `<ul class="rows sc-list">${items.map((c) => row(`data-id="${esc(c.id)}"`, when(c.when), `${holds(c)} · ${madeBy(c)}`)).join('')}</ul>`
      : BRAND.empty('No copies yet. One is made the next time the folder opens, if a note changed in the last 3 days.');
    body.onclick = (e) => { const b = e.target.closest('[data-id]'); if (b) copy(b.dataset.id); };
  };
  const copy = async (id) => {
    let c;
    try { c = await call('safety_copy', { id }); } catch (e) { app.toast(String(e), 5000); return copies(); }
    // a note's earlier text: "<page> — before a change made elsewhere", with that version's time
    const label = (x) => (x.before ? `${x.name} — before a change made elsewhere` : x.name);
    const meta = (x) => (x.before && x.now !== 'same' ? `as of ${when(x.changed)}` : NOW[x.now] || '');
    body.innerHTML = `<button type="button" class="btn ghost small" data-back>‹ All copies</button>
      <h3>Copy from ${esc(when(c.when))}${c.mine ? '' : ` <span class="meta">made by ${esc(madeBy(c))}</span>`}</h3>
      <ul class="rows sc-list">${c.notes.map((x) => row(`data-p="${esc(x.path)}" data-before="${x.before || 0}"`, label(x), meta(x))).join('')}</ul>
      ${c.skipped.length ? `<p class="note small">Left out of this copy: ${c.skipped.map(([p, why]) => `${esc(p)} (${esc(why)})`).join(', ')}.</p>` : ''}`;
    body.onclick = (e) => {
      if (e.target.closest('[data-back]')) return copies();
      const b = e.target.closest('[data-p]');
      if (b) note(id, b.dataset.p, Number(b.dataset.before) || 0); // 0: the note as copied, 1, 2…: an earlier text
    };
  };
  const note = async (id, path, before) => {
    let n;
    try { n = await call('safety_note', { id, path, before }); } catch (e) { app.toast(String(e), 5000); return copy(id); }
    const asOf = before ? when(n.changed) : when(n.when); // an earlier text: when that version was saved
    const said = n.same ? 'The note reads like this now too, so there’s nothing to put back.'
      : `${before ? `This is the note as it was before it was changed somewhere else (that version is from ${esc(asOf)}).` : `This is the note as it was on ${esc(asOf)}.`}${n.exists ? '' : ' Its file has been deleted or renamed since; putting it back makes the file again.'}`;
    body.innerHTML = `<button type="button" class="btn ghost small" data-back>‹ Copy from ${esc(when(n.when))}</button>
      <h3>${esc(n.name)}${before ? ' — before a change made elsewhere' : ''}</h3><p class="note">${said}</p><pre class="sc-text"></pre>
      ${n.same ? '' : '<div class="btn-row"><button type="button" class="btn" data-a="put-back">Put this version back</button></div>'}`;
    $('.sc-text', body).textContent = n.text;
    body.onclick = async (e) => {
      if (e.target.closest('[data-back]')) return copy(id);
      if (!e.target.closest('[data-a="put-back"]')) return;
      const ok = await confirmBox({
        title: `Put back this version of “${n.name}”?`,
        body: `The note will read as it did ${before ? 'before it was changed somewhere else' : `on ${esc(asOf)}`}. Its text as it is now is kept first, as a backup copy in <code>${own()}/bak</code>.`,
        ok: 'Put it back',
      });
      if (!ok) return;
      try {
        const r = await call('safety_restore', { id, path, before });
        if (r.changed) {
          app.toast(`Put back “${r.name}”. The text it replaced is in ${own()}/bak.`, 5000);
          await app.refreshNames();
          for (const o of app.outlines) if (o.path === r.path) await o.reload(); // an open page shows it
        } else app.toast('The note already reads like this.');
        note(id, path, before);
      } catch (err) { app.toast(String(err), 6000); }
    };
  };
  copies();
  return card;
}

// Settings → Typing & keys → Keyboard shortcuts (laptop). Build 48 (his requests of Nov 13): the keys
// that can change, in groups, each with a Change button (press the new keys; a warning when another
// action already has them; saved in .thinky/config.edn :shortcuts, where Logseq reads them too, with
// "Back to default" and "Turn off"), then the fixed keys as a table in groups (they were one long
// sentence). The fixed editing keys stay fixed (his pick).
/** @type {[string, [string, string][]][]} */ // (each group: its name, then [label, action] rows)
const KEY_ROWS = [
  ['Go', [['Search', 'go/search'], ['Command list', 'command-palette/toggle'], ['Journals', 'go/journals'], ['Today’s journal', 'sidebar/open-today-page'], ['All pages', 'go/all-pages'], ['To-dos', 'go/todos'],
    ['Go to a date', 'go/date'], ['Next journal day', 'go/next-journal'], ['Previous journal day', 'go/prev-journal'], ['Back', 'go/backward'], ['Forward', 'go/forward']]],
  ['Notes', [['Find on the page', 'go/search-in-page'], ['Find and replace', 'go/replace-in-page'], ['Fold or unfold all', 'editor/toggle-open-blocks'], ['Fold a note', 'editor/collapse-block-children'], ['Unfold a note', 'editor/expand-block-children'],
    ['Move a note up', 'editor/move-block-up'], ['Move a note down', 'editor/move-block-down'], ['Move a note to another page', 'editor/move-to-page'], ['Highlight', 'editor/highlight'],
    ['Select the words, then the note, then its parent', 'editor/select-parent'], ['Select every note on the page', 'editor/select-all-blocks']]],
  ['Window', [['Hide or show the sidebar', 'ui/toggle-left-sidebar'], ['Wide mode (notes use the whole width)', 'ui/toggle-wide-mode'], ['Bigger text', 'ui/text-bigger'], ['Smaller text', 'ui/text-smaller'],
    ['Text back to 100%', 'ui/text-reset'], ['Refresh (the notes as their files are now)', 'ui/refresh']]],
];
// keys that always do one thing (editor.js, tabs.js, the browser's own): never given to an action
const FIXED = [
  ['Editing', [['Enter', 'New note'], ['Shift+Enter', 'New line in the note'], ['Tab / Shift+Tab', 'Indent / outdent'], ['Ctrl+Enter', 'To-do, then Done, then Cancelled'],
    ['Ctrl+Z / Ctrl+Y', 'Undo / redo'], ['Ctrl+B / Ctrl+I', 'Bold / italics'], ['Ctrl+Shift+V', 'Paste as plain words']]],
  ['Selecting', [['Esc', 'Select the note'], ['Shift+↑ / Shift+↓', 'Select more notes'], ['← / →', 'Fold / unfold the selected notes'], ['Ctrl+C / Ctrl+X', 'Copy / cut them'], ['Delete', 'Delete them']]],
  ['While typing', [['/', 'Commands'], ['[[', 'Link to a page'], ['((', 'Block reference'], ['#', 'Tag'], ['::', 'Property']]],
];
const FIXED_KEYS = ['enter', 'shift+enter', 'tab', 'shift+tab', 'mod+enter', 'mod+z', 'mod+y', 'mod+shift+z', 'mod+b', 'mod+i', 'mod+shift+v', 'mod+c', 'mod+x', 'mod+v',
  'esc', 'delete', 'backspace', 'up', 'down', 'left', 'right', 'shift+up', 'shift+down', 'mod+t', 'mod+w', 'mod+tab', 'mod+shift+tab', 'mod+pageup', 'mod+pagedown',
  'shift+f10', 'contextmenu']; // (the note menu's keys, Build 49)
// keys kept for one action: Alt+Shift+↑ / ↓ also move a favourite in the sidebar (Build 49)
const KEPT_FOR = { 'alt+shift+up': 'editor/move-block-up', 'alt+shift+down': 'editor/move-block-down' };
// (keys that scroll the page are taken before a two-key shortcut is: app.js onKey)
const SCROLLS = ['space', 'up', 'down', 'pageup', 'pagedown', 'home', 'end'];
const keyLabel = (action) => KEY_ROWS.flatMap(([, rows]) => rows).find(([, a]) => a === action)?.[0] ?? action;

function keysCard(app) {
  const card = h('div', 'card keys-card');
  const set = new Map((app.summary?.config?.shortcuts || []).map(([a, k]) => [a, k]));
  const keysOf = (a) => (app.keyMap[a] || []);
  // (no keys: "turned off" when config.edn turned it off, "none" when it has no key to begin with)
  const cell = (a) => (keysOf(a).length ? keysOf(a).map(keyHtml).join(' <span class="or">or</span> ') : `<span class="note">${set.has(a) ? 'turned off' : 'none'}</span>`);
  const row = ([label, a]) => `<tr data-a="${esc(a)}"><td>${esc(label)}</td><td class="kk">${cell(a)}${set.has(a) ? ` <span class="mine" title="Set in ${own()}/config.edn">changed</span>` : ''}</td>
    <td class="kc"><button type="button" class="btn ghost small k-change" aria-label="Change the keys for ${esc(label)}">Change</button></td></tr>`;
  const groups = (list, fn, cols) => list.map(([g, rows]) => `<tbody><tr class="kg"><th colspan="${cols}" scope="colgroup">${esc(g)}</th></tr>${rows.map(fn).join('')}</tbody>`).join('');
  card.innerHTML = `<h2>Keyboard shortcuts</h2>
    <p class="note">Change a shortcut: press <b>Change</b>, then the new keys (with Ctrl or Alt, an F-key, or for going places two keys one after the other like <kbd>g</kbd> <kbd>j</kbd>). It’s saved in <code>${own()}/config.edn</code> (<code>:shortcuts</code>), where Logseq reads the ones it has too (a few do slightly different things there).</p>
    ${demoSays('your browser keeps some keys for itself, like Ctrl+T, Ctrl+W and Ctrl+Tab.')}
    <table class="keys keys-change">${groups(KEY_ROWS, row, 3)}</table>
    <h3 class="keys-h">Fixed keys</h3>
    <table class="keys keys-fixed">${groups(FIXED, ([k, what]) => `<tr><td>${esc(what)}</td><td class="kk">${k.split(' / ').map((x) => x.split(' ').map((y) => `<kbd>${esc(y)}</kbd>`).join(' ')).join(' / ')}</td></tr>`, 2)}</table>`;
  card.addEventListener('click', (e) => {
    const b = e.target.closest('.k-change');
    if (b) recordKeys(app, card, b.closest('tr'));
  });
  return card;
}

/** Change one action's keys: the row waits for a key press (Esc: cancel), offers Back to default and
 *  Turn off, warns when the keys belong to another action (yes: that one gives them up) and refuses
 *  fixed keys; then saves (core set_shortcut) and draws the card again. */
function recordKeys(app, card, tr) {
  card.querySelector('.k-rec')?.cancel?.();
  const a = tr.dataset.a;
  const label = keyLabel(a);
  const kk = tr.querySelector('.kk'), kc = tr.querySelector('.kc');
  const was = [kk.innerHTML, kc.innerHTML];
  tr.classList.add('k-rec');
  kk.innerHTML = '<span class="k-wait" role="status" tabindex="-1">Press the new keys… <span class="note">(Esc: cancel)</span></span>';
  const isDefault = !(app.summary?.config?.shortcuts || []).some(([x]) => x === a);
  kc.innerHTML = `<span class="k-acts"><button type="button" class="btn ghost small" data-k="default"${isDefault ? ' disabled' : ''}>Back to default</button><button type="button" class="btn ghost small" data-k="off">Turn off</button><button type="button" class="btn ghost small" data-k="cancel">Cancel</button></span>`;
  // the keyboard goes to the row (it says what to do); Tab then reaches its buttons (Build 49)
  kk.querySelector('.k-wait').focus({ preventScroll: true });
  let first = null, firstT = 0;
  // Build 49 (three reviewers found it): it listens only while this row waits for keys, and stops the
  // moment Settings leaves the screen (another page, another tab of Settings), so keys pressed later
  // in a note are never taken as the new shortcut. app.recordingKeys() (true while the row waits and
  // shows) tells tabs.js's own keys (Ctrl+T, Ctrl+W, Ctrl+Tab) to stand aside meanwhile.
  const listen = () => { document.addEventListener('keydown', onKey, true); app.recordingKeys = () => !gone(); };
  const unlisten = () => { document.removeEventListener('keydown', onKey, true); app.recordingKeys = null; };
  const away = () => cancel();
  window.addEventListener('hashchange', away);
  const done = () => {
    unlisten();
    window.removeEventListener('hashchange', away);
    tr.classList.remove('k-rec');
    tr.cancel = null;
  };
  const changeBtn = (row) => row?.querySelector('.k-change')?.focus({ preventScroll: true });
  const cancel = () => {
    done();
    if (!tr.isConnected) return;
    [kk.innerHTML, kc.innerHTML] = was;
    if (tr.getClientRects().length) changeBtn(tr);
  };
  tr.cancel = cancel;
  const save = async (keys) => {
    done();
    kk.innerHTML = '<span class="note">Saving…</span>';
    try {
      // (the actions that had these keys, before this one takes them)
      const others = keys?.length ? Object.entries(app.keyMap).filter(([o, oks]) => o !== a && oks.some((k) => sameKey(k, keys[0]))) : [];
      app.takeShortcuts(await call('set_shortcut', { action: a, keys }));
      // then, he said yes, they give them up (Build 49: this one first, so a save that fails leaves no
      // action without keys)
      for (const [other, oks] of others) {
        app.takeShortcuts(await call('set_shortcut', { action: other, keys: oks.filter((k) => !sameKey(k, keys[0])) }));
      }
      app.toast(keys === null ? `${label}: back to its usual keys` : keys.length ? `${label}: saved` : `${label}: turned off`, 2000);
    } catch (err) { app.toast(said(err), 6000); }
    if (!card.isConnected) return;
    const fresh = keysCard(app);
    card.replaceWith(fresh);
    changeBtn(fresh.querySelector(`tr[data-a="${CSS.escape(a)}"]`)); // (the keyboard back on this row's Change)
  };
  const refuse = (why) => {
    kk.innerHTML = `<span class="err" role="status">${why} Press other keys, or Esc.</span>`;
    listen();
  };
  const take = async (k) => {
    // the same as now: nothing to do
    if (keysOf().some((x) => sameKey(x, k))) { cancel(); return; }
    // Build 49 (checked by a reviewer each): keys that wouldn't work, or would take another job's
    const parts = k.split(' ');
    const fixed = parts.find((p) => FIXED_KEYS.some((f) => sameKey(f, p)));
    if (fixed) return refuse(`${keyHtml(fixed)} always does its own job (see Fixed keys).`);
    const kept = Object.keys(KEPT_FOR).find((f) => sameKey(f, k));
    if (kept && KEPT_FOR[kept] !== a) return refuse(`${keyHtml(kept)} also moves a favourite in the sidebar, so it’s kept for ${esc(keyLabel(KEPT_FOR[kept]))}.`);
    if (parts.length > 1 && !RUN_ACTIONS.includes(a)) return refuse('Two keys one after the other work for going places, folding and the window; this one needs Ctrl or Alt, or an F-key.');
    if (parts.length > 1 && parts.some((p) => SCROLLS.includes(p.split('+').pop()))) return refuse('Arrows, Space, Home, End and Page Up / Down scroll the page, so they can’t start or end two-key shortcuts.');
    // (config.edn may have changed elsewhere since this window read it: read it again first)
    unlisten();
    await app.rescan?.().catch(() => {});
    if (gone()) { cancel(); return; }
    const other = Object.entries(app.keyMap).find(([x, ks]) => x !== a && ks.some((y) => sameKey(y, k)));
    if (other) {
      const ok = await confirmBox({ title: 'These keys are taken', body: `${keyHtml(k)} is already used for <b>${esc(keyLabel(other[0]))}</b>. Use ${keyHtml(k)} for <b>${esc(label)}</b> instead? ${esc(keyLabel(other[0]))} then loses these keys.`, ok: 'Use them here' });
      if (!ok || gone()) { cancel(); return; }
    }
    save([k]);
  };
  const keysOf = () => app.keyMap[a] || [];
  // (off the screen: another page, or another tab of Settings, which only hides this one)
  const gone = () => !tr.isConnected || !tr.getClientRects().length;
  const onKey = (e) => {
    if (gone()) { cancel(); return; } // (Settings left the screen: let the key be)
    if (e.isComposing) return;
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
    // Tab / Shift+Tab move to the row's buttons, and Enter or Space press the one that has the keyboard
    if (plain && e.key === 'Tab') return;
    if (plain && !e.shiftKey && (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('button') && tr.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape' && plain && !e.shiftKey) { cancel(); return; }
    const c = chordText(e);
    if (!c) return; // (Ctrl, Shift or Alt alone: wait for the key)
    // a key without Ctrl or Alt (and not F1–F12): the first of two, like "g j"
    const fkey = /^f\d{1,2}$/.test(c.split('+').pop());
    if (plain && !fkey) {
      if (first && Date.now() - firstT < SEQ_MS) { const k = `${first} ${c}`; first = null; unlisten(); take(k); return; }
      first = c; firstT = Date.now();
      kk.innerHTML = `<span class="k-wait" role="status">${keyHtml(c)} then… <span class="note">(the second key; Esc: cancel)</span></span>`;
      return;
    }
    unlisten();
    take(c);
  };
  listen();
  kc.querySelector('.k-acts').addEventListener('click', (e) => {
    const k = e.target.closest('[data-k]')?.dataset.k;
    if (k === 'cancel') cancel();
    if (k === 'default') save(null);
    if (k === 'off') save([]);
  });
}

// "Send feedback": opens a new issue on the public GitHub repo in the browser, with the words
// typed here and the app's version filled in. The app itself sends nothing: the person sees it all
// on GitHub, can change it, and sends it there (it is public). Needs a GitHub account.
export const PRIVACY_URL = 'https://srikanth-iyer.github.io/thinky/privacy.html';
export const FEEDBACK_URL = 'https://github.com/srikanth-iyer/thinky/issues/new';

// The address of a new issue with this message and the app's details (version and system only).
export function feedbackUrl(text, details) {
  const title = text.split('\n')[0].slice(0, 80); // the first line, short, as the issue's title
  const body = `${text}\n\n---\n${details}`; // the message, then the details under a line
  return `${FEEDBACK_URL}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}

function learnCard(app) {
  const card = h('div', 'card learn');
  card.innerHTML = `<h2>Learn ${BRAND.word}</h2>
    <p class="note">${app.vaultOpen ? 'The tour is four short pages of notes that you can try things in. They’re added to your notes folder if they aren’t there; delete them whenever you like. ' : ''}The guide is the website, with pictures of what ${BRAND.word} does.</p>
    <div class="btn-row">${app.vaultOpen ? '<button class="btn" data-a="tour">Open the tour</button>' : ''}<button class="btn ghost" data-a="guide">Guide</button></div>`;
  card.onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'tour') app.openTour();
    if (a === 'guide') app.openGuide();
  };
  return card;
}

function feedbackCard(app) {
  const card = h('div', 'card fb');
  card.innerHTML = `<h2>Send feedback</h2><p class="note">Tell the app’s maker what works, what doesn’t, or what you’d like. This opens a new issue on GitHub in your browser, with your words and the app’s version filled in. You can read and change it there before you send it; issues are public, and you’ll need a GitHub account.</p>
    <label class="field">Message<textarea class="fb-msg" rows="4" placeholder="What happened, or what would you like?"></textarea></label>
    <div class="btn-row"><button class="btn" data-a="send">Open on GitHub</button></div><p class="note fb-out" role="status"></p>`;
  const msg = $('.fb-msg', card), out = $('.fb-out', card), btn = $('[data-a="send"]', card);
  btn.onclick = async () => {
    const text = msg.value.trim();
    if (!text) { out.textContent = 'Write a message first.'; msg.focus(); return; }
    const where = isAndroid ? 'Android' : isApp ? await call('platform').catch(() => 'app') : 'browser';
    app.openUrl(feedbackUrl(text, `thinky ${VERSION}${BUILD ? ` (Build ${BUILD})` : ' (preview)'} · ${where}`));
    out.innerHTML = '<i class="spark-mark" aria-hidden="true"></i>Opened in your browser. Thank you!';
  };
  return card;
}

function problemsCard() {
  const card = h('div', 'card');
  card.innerHTML = `<h2>Problems log</h2><p class="note">If something goes wrong, the details are noted here. To report it, copy them into your message above. Read them through first: they can name your pages, and what you send is public.</p>
    <pre class="log">…</pre><div class="btn-row"><button class="btn ghost" data-a="copy">Copy</button><button class="btn ghost" data-a="clear">Clear</button></div>`;
  const pre = $('.log', card);
  const load = async () => { try { pre.textContent = (await call('errors')).trim() || 'No problems recorded.'; } catch (e) { pre.textContent = String(e); } };
  card.onclick = async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'copy') { try { await navigator.clipboard.writeText(pre.textContent); } catch { /* ignore */ } }
    if (a === 'clear') { await call('clear_errors').catch(() => {}); load(); }
  };
  load();
  return card;
}

async function aboutCard(app) {
  const card = h('div', 'card');
  // Build 41: the version (also the app's own) with the build number (ui/build.js, made by CI)
  card.innerHTML = `<h2>About ${BRAND.word}</h2><p class="note">${BRAND.word} ${esc(VERSION)}${BUILD ? ` · Build ${BUILD}` : ' (preview)'}. Your notes stay as plain Markdown files in your folder. <a href="${PRIVACY_URL}" data-privacy>Privacy</a></p>`;
  // (Build 42: Google Play wants the privacy policy reachable inside the app too)
  card.querySelector('[data-privacy]').addEventListener('click', (e) => { e.preventDefault(); app.openUrl(PRIVACY_URL); });
  if (isApp) card.append(await updateBox(app));
  if (isWebDemo) card.insertAdjacentHTML('beforeend', demoSays('you’re trying it online. <a href="../">Get the app</a> for Windows or Android; it finds its own updates here.'));
  card.append(whatsNew(app));
  return card;
}

/** What's new (Build 40, he asked: the changes, in the app): each build's release notes from the public
 *  repo's releases (the same words as the release page and the changelog's newest sections), newest
 *  first; the one installed is marked, and a newer one says so. Read only when opened (nothing is asked
 *  of GitHub until then), and open by itself when an update is waiting or this build is new to him. */
function whatsNew(app) {
  const box = h('details', 'whatsnew');
  const mine = BUILD || 0; // (this build's number: ui/build.js)
  box.innerHTML = '<summary><span>What’s new</span></summary><div class="wn-list" aria-live="polite"></div>';
  const list = $('.wn-list', box);
  const notes = (body) => {
    const out = [];
    let ul = null;
    for (const raw of String(body || '').split(/\r?\n/)) {
      const t = raw.trim();
      if (/^#+\s*app size/i.test(t)) break; // (the build's sizes table that CI adds: not news)
      if (!t || /^(co-authored-by|claude-session):/i.test(t) || t === '[android-test]') { ul = null; continue; }
      if (/^[-*] /.test(t)) { if (!ul) { ul = []; out.push(ul); } ul.push(t.slice(2)); continue; }
      ul = null;
      out.push(t);
    }
    return out.map((x) => Array.isArray(x) ? `<ul>${x.map((li) => `<li>${esc(li)}</li>`).join('')}</ul>` : `<p>${esc(x)}</p>`).join('');
  };
  let loaded = false;
  const load = async () => {
    if (loaded) return;
    loaded = true;
    list.innerHTML = `<p class="note">${BRAND.spin}Loading…</p>`;
    try {
      const r = await fetch('https://api.github.com/repos/srikanth-iyer/thinky/releases?per_page=8', { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(String(r.status));
      const rel = (await r.json()).filter((x) => !x.draft);
      // (the Google Play version updates only through Play: nothing here is ready to install; review claim 10d)
      const play = !!window.LeanAndroid?.fromPlay?.();
      // (the box grows smoothly from "Loading…" to the notes, even while it is still sliding open: dom.js resize)
      resize(box, () => { list.innerHTML = rel.map((x, i) => {
        const n = Number(String(x.tag_name).match(/(\d+)$/)?.[1] || 0);
        const tag = n === mine ? '<span class="wn-tag">this version</span>' : mine && n > mine && !play ? '<span class="wn-tag new">ready to install</span>' : '';
        const day = x.published_at ? new Date(x.published_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
        const v = /\bversion (\d+\.\d+\.\d+)/.exec(x.name || '')?.[1];
        return `<details class="wn-rel"${i < 2 || n >= mine ? ' open' : ''}><summary><b>${v ? `Version ${esc(v)}` : `Build ${n}`}</b>${v ? ` <span class="wn-day">Build ${n}</span>` : ''} ${tag}<span class="wn-day">${esc(day)}</span></summary><div class="wn-body">${notes(x.body)}</div></details>`;
      }).join('') + `<p class="note"><a href="https://github.com/srikanth-iyer/thinky/blob/main/CHANGELOG.md" data-ext>The whole history</a></p>`; });
    } catch {
      loaded = false;
      resize(box, () => { list.innerHTML = '<p class="note">Couldn’t load what’s new (offline?). Open this again to try again.</p>'; });
    }
  };
  box.beforeOpen = load; // (sliding open: "Loading…" is in it before it's measured; dom.js smoothDetails)
  box.addEventListener('toggle', () => { if (box.open) load(); });
  list.addEventListener('click', (e) => { const a = e.target.closest('a[data-ext]'); if (a) { e.preventDefault(); app.openUrl(a.href); } });
  // open by itself: an update waiting, or the first time he looks after updating
  const seen = store.get('seenBuild', 0);
  if (isApp && (document.documentElement.classList.contains('has-update') || (mine && mine > seen))) box.open = true;
  if (mine) store.set('seenBuild', mine);
  return box;
}

// ---------------------------------------------------------------------------
// Newer versions. "Update now" (the installed app on Windows, and Android) downloads the new
// version, checks it's genuine, saves everything and installs it: on Windows the app restarts by
// itself (src-tauri/src/update.rs); on Android, Android asks to confirm and he opens the app again
// (android/MainActivity.kt). Otherwise (the portable copy, a build without the update key) the
// downloads page. One update at a time, shown by whichever About box is open (Settings may be left
// and opened again meanwhile). The box's data-stage says how far it has got (also for the tests).
const job = { busy: false, stage: '', html: '', show: null, android: null, app: null };
const UNSAVED = 'Some changes aren’t saved yet (see the message at the top of the page), so nothing was installed. Sort that out, then try again.';
const say = (stage, html) => { job.stage = stage; job.html = html; job.show?.(stage, html); };

async function updateBox(app) {
  const box = h('div', 'upd');
  job.app = app;
  const how = isAndroid ? { can: !!window.LeanAndroid?.update } : await call('update_status').catch(() => ({ can: false }));
  const page = () => (app.latest?.url ? ` <a href="${esc(app.latest.url)}" data-ext>the downloads page</a>` : ' the downloads page');
  const draw = (stage, html, button = '') => {
    box.dataset.stage = stage;
    const busy = ['checking', 'download', 'check', 'save'].includes(stage); // (waiting: the scribble turns)
    box.innerHTML = `<p class="note upd-out" role="status">${busy ? BRAND.spin : ''}${html}</p>${button ? `<div class="btn-row">${button}</div>` : ''}`;
    box.querySelector('[data-ext]')?.addEventListener('click', (e) => { e.preventDefault(); app.openUrl(app.latest.url); });
  };
  const idle = (msg = '') => draw('idle', msg, '<button class="btn ghost" data-a="check">Check for a newer version</button>');
  const offer = () => {
    const name = `version ${esc(app.latest.version || '')}, Build ${esc(String(app.latest.tag).replace(/^build-/, ''))}`;
    if (!how.can) return draw('newer', `A newer version (${name}) is ready: get it from${page()}.${how.msg ? ' ' + esc(how.msg) : ''}`); // why not (update.rs)
    // how much it downloads (on the phone he may want to wait for Wi-Fi)
    const sz = app.latest.sizes || {};
    const bytes = isAndroid ? sz['thinky.apk'] : sz['thinky-setup.exe'];
    const size = bytes ? `about ${Math.max(1, Math.round(bytes / 1e6))} MB` : isAndroid ? 'about 8 MB' : 'about 2 MB';
    draw('newer', `A newer version (${name}) is ready. <b>Update now</b> downloads it (${size}), checks it’s genuine and installs it${isAndroid ? '' : `, then restarts ${BRAND.word}`}. Your notes are saved first. You can also get it from${page()}.`,
      '<button class="btn" data-a="update">Update now</button>');
  };
  // how the update is going, in this box (the newest one shown)
  job.show = (stage, html) => {
    if (stage === 'error') draw(stage, `${html} You can try again, or get it from${page()}.`, '<button class="btn" data-a="update">Update now</button>');
    else if (stage === 'confirm') draw(stage, `${html} (If Android’s box went away: Try again.)`, '<button class="btn ghost" data-a="update">Try again</button>');
    else draw(stage, html, '<button class="btn" data-a="update" disabled>Update now</button>');
  };
  box.onclick = async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'check') {
      draw('checking', 'Checking…');
      const newer = await app.checkUpdate(true);
      if (newer) offer(); else idle(newer === null ? 'Couldn’t check (offline?).' : 'You have the latest version.');
    }
    if (a === 'update' && !job.busy && app.latest) updateNow(app, app.latest.tag);
  };
  if (window.LeanAndroid?.fromPlay?.()) draw('play', 'Updates come from Google Play.');
  else if (job.busy || job.stage === 'confirm' || job.stage === 'error') job.show(job.stage, job.html);
  else if (await app.checkUpdate(6e4)) offer(); // (a build that came out today shows here at once)
  else idle();
  return box;
}

/** Download, check, save, install; anything wrong is shown in words. */
/** "Update now" from the strip's button (app.js updateMenu): as the About box's own button. */
export function startUpdate(app) {
  if (!job.busy && app.latest) updateNow(app, app.latest.tag);
}
async function updateNow(app, tag) {
  job.busy = true;
  try {
    if (isAndroid) await androidUpdate(app, tag);
    else {
      say('download', 'Downloading…');
      await call('update_download', { tag });
      say('check', 'Checking it’s genuine…');
      await call('update_check');
      await saveFirst(app);
      // everything is saved: from here on nothing more can be typed (it couldn't be saved before
      // the installer closes the app)
      document.body.inert = true;
      say('install', `Installing: ${BRAND.word} will restart in a moment.`);
      if (!document.querySelector('.upd')) app.toast('Installing the update: thinky will restart in a moment.', 60000); // (About was left)
      await call('update_install'); // the installer closes the app, updates it and starts it again
    }
    job.busy = false;
  } catch (e) {
    fail(app, String(e?.message ?? e));
  }
}
/** Something stopped the update: said in the About box, and at the bottom if he's elsewhere. */
function fail(app, msg) {
  job.busy = false;
  document.body.inert = false;
  say('error', esc(msg));
  if (!document.querySelector('.upd')) app?.toast('The update didn’t go ahead: ' + msg, 9000);
}

async function saveFirst(app) {
  say('save', 'Saving your notes…');
  if (!(await app.saveAll(15000))) throw new Error(UNSAVED);
  if (app.vaultOpen) await call('persist').catch(() => {});
}

/** Android: MainActivity downloads and checks the APK and says how it goes ("lean-update"
 *  events); once it's ready the page saves everything and hands over to Android's installer,
 *  which asks him to confirm. Its answer (cancelled, refused, done) can come any time after. */
function androidUpdate(app, tag) {
  return new Promise((resolve, reject) => {
    job.android = androidSteps(app, resolve, reject); // how each "lean-update" event is shown and acted on
    window.LeanAndroid.update(tag); // MainActivity downloads and checks build `tag`
  });
}
/** What the page does with each "lean-update" event of one update (resolve: Android has it from here;
 *  reject: it stopped). Shared by androidUpdate and resumeAndroidUpdate. */
function androidSteps(app, resolve, reject) {
  const shown = () => (document.visibilityState === 'visible' ? Promise.resolve() : new Promise((r) => {
    const f = () => { if (document.visibilityState === 'visible') { document.removeEventListener('visibilitychange', f); r(); } };
    document.addEventListener('visibilitychange', f);
  }));
  let readied = false; // "ready" acted on once (a resumed update can hear it twice: as an event and from updateState)
  return async ({ stage, msg = '' }) => {
    if (stage === 'permission') say(stage, `Android asks first: turn on <b>Allow from this source</b> for ${BRAND.word}, then come back here.`);
    else if (stage === 'download') say(stage, `Downloading… ${esc(msg)}`);
    else if (stage === 'check') say(stage, 'Checking it’s genuine…');
    else if (stage === 'ready') {
      if (readied) return; // (already saving and installing)
      readied = true;
      try { await saveFirst(app); } catch (err) { job.android = null; return reject(err); }
      await shown(); // Android only shows its installer over the app while it's on screen
      say('install', `Installing: open ${BRAND.word} again when Android has finished.`);
      window.LeanAndroid.installUpdate();
    } else if (stage === 'confirm') {
      say(stage, `Tap <b>Update</b> in Android’s box. When Android has finished, open ${BRAND.word} again.`);
      job.android = null; // the rest is Android's (its answer goes to androidSaid)
      resolve();
    } else if (stage === 'error' || stage === 'done') {
      job.android = null;
      androidSaid({ stage, msg });
      resolve();
    }
  };
}
/** Android started the app again while an update was under way (its "Install unknown apps" screen
 *  was open): MainActivity carried on downloading before this page was listening, so the page picks
 *  the update up from its newest event (the outside review of Dec 21, 2026, item A2). app.js calls
 *  this at start when MainActivity has an update under way. */
export async function resumeAndroidUpdate(app) {
  if (job.busy || job.stage) return; // (this page started an update itself: its own steps heard it all)
  const state = window.LeanAndroid?.updateState?.(); // the newest event as JSON text, or empty
  if (!state) return;
  const now = JSON.parse(state); // {stage, msg}
  if (['install', 'confirm', 'done'].includes(now.stage)) return; // (Android's installer has it already: nothing to pick up)
  job.busy = true;
  job.app = app;
  try {
    await new Promise((resolve, reject) => {
      job.android = androidSteps(app, resolve, reject); // set before anything waits, so no later event is missed
      job.android(now); // act on where it has got to (e.g. "ready": save, then install)
    });
    job.busy = false;
  } catch (e) {
    fail(app, String(e?.message ?? e));
  }
}
function androidSaid({ stage, msg = '' }) {
  if (stage === 'done') return say(stage, `Updated: open ${BRAND.word} again.`);
  if (stage !== 'error') return;
  call('log', { msg: 'update (Android): ' + msg }).catch(() => {});
  fail(job.app, msg);
}
if (isAndroid) document.addEventListener('lean-update', (e) => (job.android || androidSaid)(/** @type {CustomEvent} */ (e).detail || {}));
