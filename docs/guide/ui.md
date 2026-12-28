# The page (`ui/`): its files, tabs, navigation and layout

One of the guides listed in `AGENTS.md`; read that first. "Above" and "below" can mean another guide:
search `docs/guide/`.

- `ui/` plain HTML/CSS/ES modules, no build step. `api.js` (bridge) · `render.js` (inline Markdown)
  · `math.js` (small TeX) · `editor.js` (block editor, undo, selection, saving, conflicts) · `app.js`
  (routing, journals/page views, back/forward + title bar, sidebar, Look picker, shortcuts,
  phone toolbar, rescan) · `search.js` (the search box, `App.sbox`, two modes in one box as in
  Logseq: search (Ctrl+K: Pages, "New page: …" after them, Notes drawn by `renderBlock` minus
  pictures, two lines, cut before the first word found (a Range), words marked `mark.hit` by the
  same `fold`; Enter / Shift+Enter (to the side) / Ctrl+Enter (new tab); opened empty: recent
  searches, kept per notes folder in localStorage `recentSearches` {folder: [≤8]}, saved when a
  result is picked, "Clear"; then `App.recent()` minus the page open) and commands (Ctrl+Shift+P =
  `command-palette/toggle` in DEFAULT_KEYS, Logseq's name; the footer button swaps modes; phones: the
  menu's "Commands", `.cmd-btn`, narrow/touch only). The note being edited when it opened is edited
  again on Esc or before an editing command (`editingNow`/`editAgain`, keys.js) · `commands.js` (the command
  list: `commandList(app, ed)` calls the app's own methods (App, Tabs, Find, Outline, the / menu's
  `SLASH` and `Outline.command`, `openHistory`, settings' `TABS`, `SKINS`), never copies of them; each
  shows its key from `app.keyMap` (`key`: an action name) or fixed keys (`keys`), `keyHtml` (keys.js) draws
  them; groups Editing / Selected notes / Page / Go / Window / Look; `more` = only when typed for) · `views.js` (All pages, tags, props, to-dos; no Calendar tab, the maintainer removed it) · `welcome.js` (the
  welcome screen, below "Starting fresh") · `settings.js` (tabs About / Notes / Safety / Look / Typing & keys / Capture / AI / Help (`SETTINGS_TABS`), at `#/settings/<tab>`;
  Help's `feedbackCard`: "Send feedback" opens a new issue on the public GitHub repo in the browser
  (`feedbackUrl`: the first line as the title, the message, then only "thinky <version> · <system>";
  `FEEDBACK_URL`), through `App.openUrl`. The app sends nothing itself; no email box, no problems log.
  t16_feedback checks the address and that no request leaves the page.
  About's `updateBox`: "Update now" (with the download's size, from GitHub's answer) → download, check,
  `App.saveAll` (also used when closing; refuses with unsaved changes or a clash), then on Windows the
  page goes inert (nothing typed after the last save) and, if About was left, a message says it's
  installing; one update at a time (`job`), shown by whichever About box is open, `data-stage` for tests
  (t13_update);
  the last one remembered) · `popups.js` (suggest,
  slash menu, date picker with dots on days that have notes (`journal_days`), menus, dialogs, hover
  preview) · `calendar.js` (month grid) · `dom.js` (icons) ·
  `paste.js` (formatted paste) · `export.js` (Copy page as text)
  · `move.js` (notes dragged to another page, loaded on first use) · `filedrop.js` (files from Explorer)
  · `find.js` (find and replace on the page: Ctrl+F / Ctrl+H,
  the page menu on phones; `still` keeps the notes where he was reading as the bar comes, grows or goes, and on a phone the room
  for it is on the notes (`scroll-margin-top`), not on the page: in the page's `scroll-padding` the bar's own box lay in it, and each letter scrolled up; searches the notes' file text minus what isn't shown as typed
  (`hiddenSpans`: hidden properties, SCHEDULED/DEADLINE lines, drawers, box BEGIN/END lines, quote
  marks, link addresses, whole pictures, formulas ($…$, $$ blocks), ((refs)), {{macros}}, the to-do
  word, priority and heading marks; a match touching one is skipped); CSS `::highlight()` marks what's
  found (not words the app adds: date chips, to-do words, `[data-auto]` = a box's default title, the
  "↗ block" label); replaces through `setText` so Undo works; Replace all in several pages asks first;
  right after a replace, Ctrl+Z (bar or page) or the message's Undo undoes it on every page it changed,
  if that page's newest Undo step is still the replace's; leaving the page forgets it) ·
  `tabs.js` (below) · `history.js` (a page's History: the list, a version drawn by a preview `Outline`
  (`opts.preview`: read-only, clicks do nothing, never saved), "Put this version back": refused while a
  clash on that page waits (`clashWaiting(o)`), "Undo" in the message; zoomed in, the whole page shows
  again) · `skins.css` · `app.css` (`.panel`: the big dialog the clash screen and History share; the
  whole screen on phones). `App.toast(msg, ms, {label, run})` can carry a button (Undo).
- Tabs and two pages side by side (`tabs.js`, Build 21; wide windows on the laptop only, like VS Code).
  `Tabs.panes`: left `#main` (always the first) and right `#main2`, each with its own `tabs`
  (`{hist, at, top}`: a back/forward list, and how far down it was) and `cur` (the one shown), its
  `outlines` and drawing state. `app.outlines` = both sides' (a getter); `app.pane` = the active side,
  where links, the sidebar, search, find (`find.js` uses `app.pane.outlines`), keys and Back act (last
  clicked or focused, or a press on its part of the strip; marked by its tab's accent line;
  `Tabs.activate` stops the old side's editing, clears its block selection, `App.active` (unless on the
  new side) and find's replace Undo, so Delete/Tab/Ctrl+Z never act on the side the maintainer left). Only a real
  click or tap makes a side active: not the wheel, not a press on its scroll bar (`onScrollBar`) or the
  middle button away from a link on the other side (both also keep the focus where it was), not a
  touch that scrolls (touch: on `click`), so letters typed on one side never become shortcuts on the
  other. Only shown
  tabs are loaded: `App.draw(pane)` (the old `route()` body) draws a pane's place after saving,
  `scrollBack` puts a tab's scroll back. The address is always the active
  pane's place (`sync`, replaceState); `route()` → `fromAddress`: a new address is a new place in the
  active tab, the browser's own back/forward (`history.state.n` as before; `App.histN`, used by the
  Android test) moves it as many steps; Alt+←/→, the mouse buttons, Android Back and the phone bar's
  arrows use `move(±1)` on the active side. The strip: each side has its own Home, Back, Forward and Go to date
  (`.hb-nav[data-p]`, `sideNav`; the right one's only exist while there are two sides, drawn by
  `layout()`), acting on that side (`updateHistBar` greys each by its own tab), then its tabs (a
  `role="tablist"` of `role="tab"` only, `aria-controls` = the pane; at least 96px, then the strip
  scrolls sideways), then its "+" (`.tab-new[data-p]`, outside the scrolling part); the left half starts
  with `.hb-app` (logo, sidebar, Search), which belongs to no side. Keyboard: the shown
  tab is in the Tab order (the others tabindex -1), ←/→/Home/End move along, Enter/Space show, Delete
  closes (`tabKey`); a mouse press never gives a tab the focus (Space/arrows go on scrolling); the × is
  `aria-hidden` (screen readers hear the page's name only).
  Settings' own tabs (`#/settings/look`) rename the tab's place (`Tabs.replace`: no step for Back; in
  the address only on the active side). A page with a clash can't be left (not even redrawn, e.g. Home
  on the Journals list): `draw` puts the pane back (`drew`/`undo`); moving a tab between sides and
  closing a side check first (`App.canLeave`); rename (redraws both sides) and delete wait too
  (`clashWaiting`, again after saving; rename also refuses while typing couldn't be saved, which the
  redraw would drop). Typing that couldn't be saved goes to logseq/bak whenever a page leaves the
  screen (`keepCopy`: `draw`, `dropPane` for a side that closes, a deleted page). The same page on
  both sides never clashes with the maintainer's own words:
  - `draw` first saves the other side's unsent typing (the page it reads may be that one); one editing
    box at a time (editor.js stops editing on blur unless a pop-up is open, `.pop:not([hidden])`; the
    bars' and the message's buttons don't take the focus, `QUIET_BUTTONS`).
  - Editing that starts on one side (`Outline.edit` → `App.takeOver`) while the other has typing not
    saved yet, or a save on its way, or this side missed a save from there (`behind`): if both read the
    same file version and differ in at most one note's words (`oneNoteApart`), that typing comes over
    at once (`Outline.takeFrom`: doc, base, hash); else `editAfterSave`: the other side stops editing
    and saves first, this side reads the page again, then the clicked note opens, found again by its
    words (`findAgain`: unchanged start/end by place, else same words, else most alike; `caretAgain`).
    Meanwhile a hidden box (`.ed-wait`) has the focus and takes what the maintainer types (IME, AltGr, paste too);
    Enter, Tab/Shift+Tab, Esc, and Backspace/Delete on an empty box are kept as steps, and `App.replay`
    types it all in through the editor (split, indent) once the note opens; a word still being composed
    with an input method then is waited for (`compositionend`, at most 10 s). No time limit: after 1.5 s
    it says "Saving the other side first…". What can't go in (the maintainer clicked elsewhere, a clash, the note is
    gone, typed after Esc) goes to logseq/bak and a message (`keepTyped`), never dropped without a word.
    Closing (`lean-close` → `App.saveAll`, as before an update) waits for a note that's opening
    (`App.opening`: editAfterSave's promise) so it takes the typing and is saved too; if it can't open in
    time (a quarter of saveAll's time, at least 1 s, is kept for saving), its `keep()` puts the typing
    in logseq/bak instead (so does a page unload).
  - `saved(o, file)` (file: what the file holds now, from `Outline.save`) marks the other side
    `behind` and `catchUp`s it: one note's words changed → that note updated in place
    (`Outline.takeSaved`: no re-reading, no redrawing a long page); else read again, its reading place
    kept (`readingPlace`/`backToPlace`), selected notes let go; a side editing with nothing typed reads
    again at once and reopens the same note (`Outline.refresh`); a side with typing of its own merges on
    its save; `editing()` retries when its editing stops. A zoomed-in note is found again by its words
    (`Outline.rezoom`, in reload/refresh/applyMerged; `takeSaved` works its line out again) and the
    tab's place follows (`App.zoomMoved` → `Tabs.replace`). Zoom line numbers count each note's lines
    as the file has them (`fileLines`: its lines as read while its words have as many, else the words').
  - If it still clashes with the other side, the words say so (`Outline.elsewhere()`: "on the other side
    of this window" when `behind` at the clash, `fromSide`); a clean merge of the two sides shows no
    "Changes made elsewhere" message.
  `reloadPage` covers both sides. Settings open on both sides: ids and the capture card's radio group
  get a suffix when taken (`free` in settings.js). Choosing another notes folder
  (`useVault`): `App.leaveAll` saves and stops both sides first, then `Tabs.reset` (one side, one tab).
  Ctrl+click / middle button: a new tab; Shift+click: the other side (Logseq's Shift+click; `Tabs.how`,
  read by `App.go`); page menu: Open in a new tab / Open to the side / Close this side. Ctrl+T, Ctrl+W,
  Ctrl+Tab(+Shift), Ctrl+PageUp/Down: a capture-phase listener, before the editor's Tab. Dragging a tab
  (pointer events: HTML5 drag and drop doesn't reach the page in the Windows app while Tauri's file drop
  is on) along a strip, to the other strip, or onto a half of the notes. Kept: sessionStorage `tabs` (a
  reload, with back/forward) and localStorage `tabs` (the next start; only with 2+ tabs or two sides,
  never on Android, so one tab starts on Journals as always; with its notes folder `vault`: another
  folder doesn't get them; a page gone meanwhile, with no file and no links to it, doesn't come back).
  Narrow windows and phones: no strip, only the active side shows (`#col > .pane:not(.act)` hidden),
  Ctrl+click opens in place. CSS: the "tabs" block in app.css (`#col.split` grid, the left side
  `--split` of the width; `#app.split > #histbar` in two `.hb-h` halves, the left one `--sw` + its side,
  so each side's buttons and tabs sit above it; tabs.js `layout()` sets both classes). `#histbar`, its `.hb-h` halves
  and `.tabs` are `data-tauri-drag-region` (bare: only presses on them directly move the window, so
  the gaps and the empty end of each half do; a button or a `role="tab"` never does).
- Navigation and layout (Build 29; app.js `sideExtras`/`grip`/`slide`, tabs.js `linkMenu`; t15_nav):
  - The top strip runs across the window (`#app` grid: row 1 `#histbar`, row 2 `#side` | `#col`); nothing in
    it moves when the sidebar opens or closes. Hiding (`toggleSidebar`): `--sw` (the sidebar's column)
    goes to 0 at once; `App.slide` slides the sidebar and what moved (each side's `.view`, the find bar, the right
    side's strip buttons) from where they were by WAAPI transforms (FLIP), all in one timing (the look's slide time and
    curve, or a glass look's spring), so they keep together, turned back part way too: one layout, no layout per frame,
    so 3,000-note pages slide smoothly. In a look whose page is a rounded sheet (`--pane-clip`, Starling) a clip on `#col` takes
    the sheet's edge along. Opening, `#col` and `#main` reach back to where they started by `--pull` (not inherited, or every
    note is restyled), so nothing is cut off on its way; what is placed in them counts it in (`.split-grip`, `#col::after`); none with reduced motion or in narrow windows. A hidden sidebar
    is `visibility: hidden` (out of the Tab order).
  - Handles (`App.grip`, role separator, ←/→, double-click resets): `.side-grip` on the sidebar's edge
    sets `--side-w` (200–480 px, at most half the window; `--side-now` caps it), `.split-grip` on the
    line between two sides sets `--split` (each side ≥ 340 px). Kept in localStorage `sideW`/`splitAt`;
    boot.js puts them (and wide mode) on `<html>` before anything paints.
  - Wide mode (`ui/toggle-wide-mode`, `t w`, configurable in `:shortcuts`; the page ⋯ menu on wide
    windows; Settings → Look; `App.setWide`, localStorage `wide`): `html.wide .view` has no max-width
    (Settings keep theirs: `.view[data-kind]`, set by `draw`).
  - Page link menu (`Tabs.linkMenu`: Open in a new tab / Open to the side, by passing the click on with
    Ctrl or Shift, then `App.linkItems(a)`: "Remove from favourites" for `#favs` entries): a right-click
    on any page link (sidebar, All pages, Tags, Properties, reference headings…) or search result
    (`#search .results li` of a page or a note: `.r-page/.r-recent/.r-hit`, not headings, commands,
    recent searches or "New page"), and the ⋯ beside the Favourites/Recent entry under the mouse (one floating
    `.side-more` button, `position: fixed`, so the entries' markup is unchanged). Wide windows only
    (`Tabs.on`).
  - Favourites by dragging (`App.dragFavourite`: mouse at once, a finger after a 450 ms hold; the entry
    moves among the others live, Esc puts it back; Alt+Shift+↑/↓ from the keyboard) → `moveFavourite` →
    `reorder_favorites` (the names in their new order; ones added or removed elsewhere meanwhile keep
    the file's places).
  - Folding: a day in the Journals list from its date (`.day-fold`, `App.foldDay`; `.sheet.day.folded`
    shows only its date) and a page's group of references from its heading (`.grp-fold` in `refGroup`,
    `foldGroup`; a group that starts folded draws its references only when opened, `grp.later`), both
    kept for the session (sessionStorage `dayFolds`, `refFolds`). Laptop: the arrow left of the date / in
    the group's margin, on hover; phones: at the right end (weekday line / heading), always faintly.
    A folded day says what's in it after its weekday (`App.dayHolds`: "5 notes · 2 references", or "no
    notes"; Outline.render keeps it right), and a press anywhere on it but its date and ⋯ opens it. `.shut`
    is there from the press (the arrow turns, the notes fade with the slide), `.folded` once the slide has
    ended. Pressed, only the part of a day on the screen slides (`slide`'s `seen`), or a long one flew past;
    the longer the day, the slightly longer it takes (`--day-ms`: the arrow and the fade take as long).
    A folded day's notes are never acted on unseen: keys and commands that don't name an outline use
    `App.mainOutline()` (the last used if it `shows`, else the active side's first that shows: Ctrl+A,
    Ctrl+Shift+A, t o, Undo's fallback), and what must change notes there opens the day first
    (`App.unfoldFor`: Undo/Redo reaching a step there, the phone's "+", find going to a match there).
  - Note menu: compact on a laptop (smaller swatches, heading buttons and rows); with `(pointer:
    coarse)` finger-sized and compact too (one column, "Phone chrome" below). Hover preview (`Preview`): the whole page (folded notes' sub-notes left out) in
    a box that scrolls, drawn 60 notes then 150 more each time it's scrolled near the end; its title or
    a link in it opens that page (`App.go`). Not grabby: it takes the mouse only once entered on purpose
    (`.pv-wait` = pointer-events none until the pointer rests in it 300 ms, or the wheel turns over it,
    which then scrolls the box), so a click on a note under it reaches the note; before that, the pointer
    going anywhere but the link or the box closes it in 120 ms.
- A new screen (Build 45): put its title straight in `.view` (or its box in
  `.page-head`) and it follows; don't give the thing under a title a top margin of its own.
