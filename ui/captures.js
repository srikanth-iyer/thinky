// "File quick captures": the captures waiting in the journals, sorted by plain rules (core
// app/captures.rs), shown as a plan with a tick on each. Nothing changes until File is pressed; then
// the same box says what went where, with an Undo for all of it. With Suggest places on (Settings → AI),
// the ones no rule covers can be sent to the AI, once he has seen what goes; its pages start unticked. Opened from today's ⋯ menu
// (Journals) and the command list; loaded the first time it's used.
import { call, today } from './api.js';
import { ICON, slide, smoothDetails, pageLink } from './dom.js';
import { placesOn, placesRequest, suggestPlaces, providers, aiSettings } from './ai.js';
import { modal } from './popups.js';
import { esc, renderBlock } from './render.js';

const said = (e) => String(e?.message ?? e).replace(/^Error: /, '');
const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** One capture: its tick (unless it stays), its words, then its day, its time and why. tick: 'File', or '' for none; to: the page the AI suggests (unticked until he ticks it). */
const row = (r, tick, to = null) => `<div class="todo-item cap-row${tick ? '' : ' cap-stays'}">${tick ? `<input type="checkbox" class="todo" data-id="${esc(r.id)}"${to ? '' : ' checked'} aria-label="${esc(`${tick}${to ? ` to ${to.page}` : ''}: ${r.text.replace(/\s+/g, ' ').slice(0, 80)}`)}">` : ''}
  <div class="bc">${renderBlock(r.text).html || '&nbsp;'}<div class="where">${to ? `To ${pageLink(to.page)} · ${esc(to.why)}` : `${pageLink(r.day)} · ${esc(r.time)} · ${esc(r.why)}`}</div></div></div>`;
const group = (name, title, rows, tick = 'File', draw = (r) => row(r, tick)) => (rows.length ? `<section class="sec" data-g="${name}"><h3 class="sec-h">${title} <span class="n">${rows.length}</span></h3>${rows.map(draw).join('')}</section>` : '');

export async function fileCaptures(app) {
  if (!(await app.readyToRename('filed'))) return; // (what's being typed is saved first)
  let plan;
  try { plan = await call('captures', { today: today() }); } catch (e) { app.toast(said(e), 6000); return; }
  let did = ''; // (what the last filing in this box did, while it can be undone)
  await modal('<h2>File quick captures</h2><div class="note cap-note" role="status"></div><div class="cap-list"><div class="pp-list"></div></div><div class="cap-ask" hidden><div class="pp-list"></div></div><div class="cap-done" role="status" hidden></div><div class="btn-row end"></div>', (box, close) => {
    const $ = (q) => /** @type {HTMLElement} */ (box.querySelector(q));
    const note = $('.cap-note'), list = $('.cap-list'), ask = $('.cap-ask'), done = $('.cap-done'), foot = $('.btn-row');
    let places = {}; // (what the AI suggested: id → {page, why})
    const ticked = (el = list) => [...el.querySelectorAll('input:checked')].map((i) => /** @type {HTMLElement} */ (i).dataset.id);
    const count = () => {
      for (const [v, word, el] of /** @type {[string, string, HTMLElement][]} */ ([['file', 'File', list], ['send', 'Send', ask]])) {
        const n = ticked(el).length, b = /** @type {HTMLButtonElement} */ (foot.querySelector(`[data-v="${v}"]`));
        if (b) { b.disabled = !n; b.textContent = n ? `${word} ${n}` : word; }
      }
    };
    const showPlan = () => {
      const sug = plan.stay.filter((r) => places[r.id]?.page), stay = plan.stay.filter((r) => !places[r.id]?.page);
      const can = plan.pages.reduce((s, p) => s + p.rows.length, plan.tidy.length + sug.length);
      note.innerHTML = can ? `Nothing moves until you press File. Untick what should wait.${plan.names.length ? ` Names put right: ${esc(plan.names.join(', '))}.` : ''}`
        : `Nothing to file in the last ${plan.days_back} days.${plan.stay.length ? ' These have no rule, so they stay.' : ''}`;
      list.firstElementChild.innerHTML = plan.pages.map((p) => group('page', `To ${pageLink(p.page)}${p.new ? ' <span class="n">new page</span>' : ''}`, p.rows)).join('')
        + group('sug', 'Suggested by AI, tick the ones to file', sug, 'File', (r) => row(r, 'File', places[r.id]))
        + group('tidy', 'Stay in their day, without the capture’s marks', plan.tidy)
        + group('stay', 'Stay exactly as they are', stay, '', (r) => row(places[r.id] ? { ...r, why: `the AI found no place: ${places[r.id].why}` } : r, ''));
      if (placesOn() && toAsk().length) list.querySelector('[data-g="stay"] .sec-h')?.insertAdjacentHTML('beforeend', `<button type="button" class="ai-chip" data-v="ask">${ICON.polish}<span>Suggest places</span></button>`);
      const last = plan.last ? `<button class="btn ghost" data-v="undo" data-undo="${plan.last[0]}">Undo the last ${plan.last[1]}</button>` : '';
      foot.innerHTML = `${last}<button class="btn ghost" data-v="close">${can ? 'Cancel' : 'Close'}</button>${can ? '<button class="btn" data-v="file"></button>' : ''}`;
      count();
    };
    // from the plan to what would be sent, or to what was done, and back: one slides shut as the other opens
    const turn = (to) => { for (const el of [list, ask, done]) if ((/** @type {any} */ (el).sliding ? /** @type {any} */ (el).slideShut : el.hidden) === (el === to)) slide(el, el !== to, (s) => { el.hidden = s; }); };
    /** The captures the AI can be asked about (as many as the core sends at once). */
    const toAsk = () => plan.stay.filter((r) => r.ask && !places[r.id]).slice(0, 40);
    let asked = 0; // (gone back, or asked again: an older answer is dropped)
    const backToPlan = () => {
      asked++;
      const was = new Map([...list.querySelectorAll('input')].map((i) => [i.dataset.id, i.checked]));
      showPlan();
      for (const i of list.querySelectorAll('input')) i.checked = was.get(i.dataset.id) ?? i.checked;
      count();
      turn(list);
      [.../** @type {NodeListOf<HTMLElement>} */ (foot.querySelectorAll('button:not(:disabled)'))].at(-1)?.focus();
    };
    let shown = null; // (the pages he was shown would go)
    /** What would go to the AI, whole, before anything does: he can keep any back. */
    const showAsk = async (again = '') => {
      const rows = toAsk(), all = rows.map((r) => r.id), me = ++asked, own = plan.stay.filter((r) => r.ask === false).length;
      let pages, captures, who;
      try { ({ pages, captures } = await placesRequest(all, all)); who = (await providers()).find((p) => p.id === aiSettings().provider)?.name ?? 'your AI'; } catch (e) { app.toast(said(e), 6000); return; }
      if (me !== asked || !box.isConnected) return;
      shown = pages;
      note.textContent = `${again}These go to ${who} when you press Send. Untick any to keep back.${own ? ` ${own} more ${own === 1 ? 'looks' : 'look'} personal and ${own === 1 ? 'isn’t' : 'aren’t'} sent.` : ''}`;
      ask.firstElementChild.innerHTML = `${captures.map(([id, words]) => `<label class="todo-item cap-row"><input type="checkbox" class="todo" data-id="${esc(id)}" checked><span class="bc">${esc(words)}</span></label>`).join('')}<details class="cap-pages"><summary>And ${pages.length === 1 ? 'the name' : 'the names'} of ${many(pages.length, 'page')}, with ${pages.length === 1 ? 'its description' : 'their descriptions'}</summary><ul class="note small">${pages.map(([, line]) => `<li>${esc(line)}</li>`).join('')}</ul></details>`;
      foot.innerHTML = '<button class="btn ghost" data-v="back">Back</button><button class="btn" data-v="send"></button>';
      count();
      turn(ask);
      /** @type {HTMLElement} */ (foot.lastElementChild).focus();
    };
    const sendAsk = async () => {
      const ids = ticked(ask), all = toAsk().map((r) => r.id), me = ++asked;
      note.innerHTML = '<span class="pz-reading" aria-busy="true">Asking the AI…<span class="pz-sweep" aria-hidden="true"></span></span>';
      for (const i of ask.querySelectorAll('input')) i.disabled = true;
      /** @type {HTMLButtonElement} */ (foot.querySelector('[data-v="send"]')).disabled = true;
      /** @type {HTMLElement} */ (foot.firstElementChild).focus();
      let got;
      try { got = await suggestPlaces(ids, all, shown); } catch (e) {
        if (me !== asked || !box.isConnected) return;
        note.textContent = said(e);
        for (const i of ask.querySelectorAll('input')) i.disabled = false;
        count();
        return;
      }
      if (me !== asked || !box.isConnected) return;
      if (!got) { showAsk('Your pages changed just now, so nothing was sent yet. '); return; }
      places = { ...places, ...got };
      const n = Object.values(got).filter((x) => x.page).length;
      backToPlan();
      note.textContent = n ? `The AI suggested a page for ${n}. Tick the ones that are right.` : 'The AI found no page that fits.';
      list.querySelector('[data-g="sug"]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    const file = async () => {
      if (app.moving) { app.toast('The last move is still being saved. Try again in a moment.', 4000); return; }
      const ids = ticked(), free = app.holdEdits(); // (the box may be closed while it runs)
      for (const b of foot.querySelectorAll('button')) b.disabled = true;
      let r;
      try { r = await call('file_captures', { today: today(), ids, places: Object.fromEntries(ids.filter((i) => places[i]?.page).map((i) => [i, places[i].page])) }); } catch (e) { r = { filed: 0, tidied: 0, pages: [], problems: [said(e)], undo: null }; }
      if (r.undo) app.filed(r.undo);
      did = !r.undo ? '' : r.filed + r.tidied ? `${many(r.filed + r.tidied, 'capture')} filed.` : 'The filing stopped half-way.';
      try { await app.refreshNames(); app.redrawAll(); } finally { free(); }
      await app.countCaptures();
      if (!box.isConnected) { if (r.problems.length) app.toast(r.problems.join(' '), 9000); return; } // (closed meanwhile)
      note.textContent = [r.filed ? `${many(r.filed, 'capture')} filed.` : '', r.tidied ? `${r.tidied} tidied in ${r.tidied === 1 ? 'its' : 'their'} day.` : ''].filter(Boolean).join(' ') || 'Nothing was filed.';
      done.innerHTML = `${r.pages.length ? `<p>Now on ${r.pages.map((p) => pageLink(p)).join(', ')}.</p>` : ''}${r.problems.map((p) => `<p>${esc(p)}</p>`).join('')}`;
      foot.innerHTML = `${r.undo ? `<button class="btn ghost" data-v="undo" data-undo="${r.undo}">Undo</button>` : ''}<button class="btn" data-v="close">Done</button>`;
      turn(done);
      /** @type {HTMLElement} */ (foot.lastElementChild).focus();
    };
    const undo = async (id) => {
      const off = (v) => { for (const b of foot.querySelectorAll('button')) b.disabled = v; };
      off(true);
      const n = await app.undoFiling(id);
      if (!n) { off(false); count(); return; }
      plan = await call('captures', { today: today() });
      if (!box.isConnected) return;
      showPlan();
      note.textContent = `${many(n, 'capture')} back where ${n === 1 ? 'it was' : 'they were'}.`;
      turn(list);
      /** @type {HTMLElement} */ (foot.lastElementChild).focus();
    };
    smoothDetails(ask);
    list.onchange = ask.onchange = count;
    box.onkeydown = (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); /** @type {HTMLElement} */ (foot.querySelector('[data-v="undo"]:not(:disabled)'))?.click(); } };
    box.onclick = (e) => {
      const at = /** @type {HTMLElement} */ (e.target);
      const v = /** @type {HTMLElement} */ (at.closest('[data-v]'));
      const a = /** @type {HTMLElement} */ (at.closest('a'));
      const tick = /** @type {HTMLInputElement} */ (at.closest('.cap-row')?.querySelector('input'));
      if (a) { close(); app.linkClick(e); } // (a page or a day: it opens, and the box closes)
      else if (v?.dataset.v === 'close') close();
      else if (v?.dataset.v === 'file') file();
      else if (v?.dataset.v === 'undo') undo(+v.dataset.undo);
      else if (v?.dataset.v === 'ask') showAsk();
      else if (v?.dataset.v === 'back') backToPlan();
      else if (v?.dataset.v === 'send') sendAsk();
      else if (tick && !tick.disabled && at !== tick && !at.closest('label')) { tick.checked = !tick.checked; count(); } // (anywhere on its row)
    };
    showPlan();
    /** @type {HTMLElement} */ (foot.lastElementChild).focus();
  });
  // (a phone has no Undo button unless a note is being edited: the message has one)
  if (did && app.filing) app.toast(did, 6000, { label: 'Undo', run: () => (app.steps.length ? app.toast('Something else was changed since, so this can’t be undone from here.', 3000) : app.undo()) });
  // (today's ⋯ was drawn anew: the keyboard goes on from the new one)
  if (document.activeElement === document.body) /** @type {HTMLElement} */ (document.querySelector('.sheet.today .day-more'))?.focus({ preventScroll: true });
}
