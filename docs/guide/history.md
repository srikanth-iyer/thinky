# What each build changed in the code (Build 33 on)

One of the guides listed in `AGENTS.md`; read that first. "Above" and "below" can mean another guide:
search `docs/guide/`.

## Release history
Earlier builds are summed up in CHANGELOG.md. Below, from Build 33: what each build changed in the code.
A later build's entry wins over an earlier one. Build 50 and Builds 55 on have no entry of their own: their
rules went into the entries they changed and the topic sections further down.
The maintainer agreed (Oct 27): Plain night back to near-black, Logseq's blue-green kept as the look Plain teal; Inter is bundled (one variable file, italics
slanted by the browser; for Plain and Plain night); the grown size is the new `ci/baseline.json`.
Build 33 (the maintainer's list of Oct 30): thinky is the default look (index.html, boot.js, `setSkin`'s
start; the no-look-yet fallbacks too: capture box `BoxColors::default`, the Android widgets' and pop-up's;
UI tests still open in Calm: lib.mjs `open({look})`, t6_looks checks the default). To-dos: one filter at a
time, Open / To do (with WAITING) / Doing / Done / Cancelled (views.js `closed`). References' Sort is a menu
(`REF_SORTS`: last changed, name, date created, each both ways; `RefGroup.created` = `App::born`). Properties
list: filter, A to Z / Most used, and from two letters the values of any property (`with_property` with an
empty key). A to-do in references shows its tick box (`refRow`, `App.tickRef`: save_block, the row updated
in place). A faint "+" after each outline's last note (`Outline.addEnd`/`endPlus`, `.add-end`; not in
History's preview, read-only pages or a page whose only note is empty). Opening animations (end of app.css:
`.pop`, the search box, dialogs; none with reduced motion; not `#ac`). Start-up on the brand's cream in every
look (`#splash`), Android's own splash and window cream with no icon (android_overlay.py themes,
`lean_start`/`lean_blank`; MainActivity's WebView background), checked by android_test.sh 14b (dark mode,
every frame light). Phone: no Ctrl K on the search button; the "/" list chooses on lift (scrolls under a
finger); the toolbar Undo/Redo first, moving buttons and "/" last; the toolbar also in a page's properties
box (`App.textTa`/`textTool`, `.tb-text`); the "+" scrolls its note into view (again after the keyboard);
the calendar button closes the calendar (`pickDate` `button`). The Windows capture box keeps the web page of
copied words (`capture::with_source` / `html_source_url` / `text_fragment`, files.rs `clipboard_source`; on
its pre-fill and on paste). The Android pop-up shows the icon and a small toolbar ([[ ]], #, To-do).
Also Build 33 (the maintainer said yes, Oct 30): linked references edit in place, as in Logseq: a click on a reference's
words (`refClick` → `App.editRef`) swaps that `.refnote`'s rows for an `Outline` of its own page zoomed in on
the note (`opts.embed`: no crumbs, pins or "+"; the path above stays), pushed to the pane's outlines, so
saving, merging, the clash screen, Undo and the other side's catching up are the page's own; a note that
moved or changed since the list was drawn opens its page instead; redrawing the list (`refTools` draw) first
lets such outlines go (`dropLive`: typing saved). The page's name (group heading) and the path still go to
the page; "… N more" still zooms. Tested by t17_refedit. The Tags list counts `#tag`s written in notes too
(`parse::hash_tags`, not in code; `Vault::all_tags` = [name, pages with tags::, notes with #name]).
Build 34 (the maintainer's list of Oct 30; tested by t19_build34, t15_pages, core/tests/capture_box.rs and
CI's capture-box self-test): Ctrl+Enter cycles DONE → CANCELED too (editor.js `nextMarker`); "Linked references" folds from its
heading like the unlinked ones (`foldableRefs`, localStorage `refShut`); the reference filter has buttons for
the pages its references are on or mention (`refTools` chips, `pagesIn` in render.js; how a click works now:
Build 37); the To-dos list orders Newest (default) /
Oldest (by the page file's change time, `TaskHit.changed` from `App::tasks`) / By date (the old groups),
`todoOpts.sort`, with the same page buttons (`.todo-chips`); All pages' Namespaces lists only pages in a
namespace and their parents, each level in the columns' order (views.js); the editor's spelling check
(`textarea.ed` `spellcheck`, Settings → Typing & keys, localStorage `spellcheck`, default on; the system's own:
WebView2's on Windows, the keyboard's on Android; no grammar check: none built in); the Android pop-up
more compact (less space above and below, the same text sizes); the Windows capture box's small buttons
[[ ]], # and To-do at the right of the first line (`Layout.tools`, `Metrics.tool_w`, `Hot::Tool`;
`link_brackets`: selected words become a link, else the caret between empty brackets).
Also Build 34: the faint words (`--ink-faint`: counts, weekday, paths, property names, placeholders) at least
4.5:1 on the page and cards in Plain (#6D6D6D; its soft words #5C5C5C so they stay darker), Plain night
(#878787), Calm and Calm plain (#656D7C), Paper (#6E665A since Build 53) and Night (#9198A2), and Plain's #tags in the
whole link colour (shown to the maintainer as before/after pictures; t19 measures it); the Edge
extension's Highlight key Ctrl+Shift+H for a new setup (`browser/manifest.json`; an existing one keeps
its key; popup.js shows the real one from `chrome.commands`), Settings → Capture lists the keys and gives
`edge://extensions/shortcuts` to copy.
Build 35 (Nov 2, 2026): the downloads named thinky (above, "Name"; CI signs the installer under both
names, `release` copies the files to the old names after checking them; MainActivity tries thinky.apk,
then the old name); the browser extension from the Edge and Chrome stores (clip.rs ids; Settings →
Capture → "Highlights from your browser": Set up, then "Get it for Edge"/"Get it for Chrome" open the
store pages, `STORES` in settings.js, the same ids, t16_settings checks; the keys' addresses for Edge and Chrome); the newer GitHub Actions (Node 24, Dependabot's).
Build 36 (the maintainer's notes of Nov 4 and 5; tested by t20_build36, t15_pages, core tests/vault.rs
`todos_carry_their_parents_links`, tests/pages.rs `a_property_renamed_everywhere`, tests/pictures.rs
`links_to_pictures_that_arent_there`): Namespaces (views.js `draw`, tree branch) list a top-level
namespace only with ≥ 2 pages under it (`under`), each parent folds (`.ns-fold`; `nsOpen` in the
store, folded by default), parents bold with a count (`.ns-parent`, `.ns-n`), subpages softer.
`ui/refresh` (Ctrl+R, F5, Ctrl+Shift+R; checked before the typing stop so the WebView never reloads the
window) and the phone's pull-down (`App.pullToRefresh`, 72 px from the top; not from a textarea, a dot,
a pop-up, the sidebar) run `App.refreshNow`: flush, `rescan`, then each outline read again unless it has
unsaved typing or a clash (`refresh` for one being edited), place kept, "Up to date". Anything that puts
different notes under an outline clears its selection first (`clearSel` in `restore` = Undo/Redo/putting back, `load`,
`takeFrom`, `applyMerged`; Ponytail audit finding 3: a kept selection pointed at other notes). "In use" (typing,
selected, a clash) is one test, `Outline.busy()`, used by `reload` and `App.newDay`. After midnight `App.newDay`
redraws a side showing Journals whose drawn days don't include today (after each refresh check, and once a minute while
the window shows; skipped while a day is in use; finding 6); the phone's "+" (`addNote`, async) calls `newDay(true)`
first (unsaved typing saved), so the note goes into the new day. The refresh check's 5 s limit is its own timer (L6).
Selection mode works out the selected range once per paint (`paintSel`; R9: ↓/↑ on a folded note with 3,000 notes
was 170–300 ms). A menu choice gives the keyboard back to the menu's button before it runs, as Esc does; box heading
ids are counted (`modal-h-N`), never the time (R11a). Tests: dev/ui-tests/t36_audit.mjs (`T36_ONLY=<regex>`), unit.mjs. To-dos: `TaskHit.under`
= links of the notes above (nearest first, its own left out; vault.rs `tasks`), counted by the page
buttons and the filter, shown as "· under …" (`taskRow`). Note menu: "Show hidden properties" when the
note has some (`hiddenProps`, render.js `hiddenKey`), a read-only box with Copy (`showHidden`).
Properties: a key's page has "Rename or merge…" → `rename_property` (app.rs; `rename_prop_in_text`:
whole `key:: value` lines, the first line too, as Logseq reads them, never inside a code block; a note with both merges the values
into its existing line, the file's shape kept; id, collapsed, title, alias, heading, background-color
refused). Check this folder: `missing_pictures` (pictures.rs; `…/assets/<name>` links in pages and
journals whose file isn't there; code spans skipped) → Settings' "Missing pictures" (`missingBox`).
Build 37 (the maintainer's notes of Nov 5 and 6; tested by t21_build37, t14_blockmenu, t13_tabs, t19_build34,
t20_build36, t8_phone, core tests/backup.rs, tests/folder_settings.rs, tests/pictures.rs
`missing_pictures_names_with_brackets_quotes_and_hashes`, tests/vault.rs `tags_merge_with_their_aliases`,
tests/capture_box.rs `selected_words_land_as_plain_words`): tabs.js `paint` shows the left side's "+" whenever
tabs are on (laptop), `alignStrip` starts it (or the tabs) at the sidebar's right edge (ResizeObserver on #side,
body class changes, resize). Note menu: `opentab`/`openside` (editor.js, laptop only) set `tabs.how` then
`go('zoom')`. Filter buttons: `ui/chips.js` `makeChips` (picks Map in/out; click toggles "in", right-click /
500 ms hold / Shift+F10 toggles "out"; chosen first with `.chip-x`; two rows then "N more" by offsetTop; `find`
narrows by name; `passes(names)`), used by `App.refTools` (counts recounted from the typed words) and
`todosView` (`.todo-bar`: kinds left, `.seg.todo-order` right with ⇅; `.todo-f` funnel → `.todo-panel` with
`.chip-find-in`; closing clears the picks; `todoOpts.panel` remembered). "Pages in …" (app.js page view):
`draw` builds a tree per level, sorted with `REF_SORTS` (prefs host `ns:<page>`; a parent without a file sorts
by its newest subpage and isn't a link). "Pages tagged with …": `.tagged-sec`, `foldableRefs` host
`tagged:<page>`, filter box, sort menu, names `text-overflow: ellipsis`. Tags list: vault.rs `all_tags` keys by
`resolve`, shown under the page's own name. Property display: `logseq/thinky.json` ("propertyDisplay": {key:
{show: show|quiet|icon|hidden, icon, mark}}) via `App::folder_settings`/`set_folder_setting` (re-read before a
write, written like a note: hidden temp file, only over what was read, `rewrite`; a broken file is never overwritten); render.js `setPropRules` (with config.rs `hidden_props` from
`:block-hidden-properties`), `hiddenKey` includes rule-hidden and config-hidden keys (`builtinHidden` = the fixed
list), `propsHtml` (quiet row, `.prop-icon` with title), renderBlock's `mark` → editor `div.dataset.mark`
(`--mk` = the look's `--hl-<colour>`); Settings → Look `propDisplayCard`; `App.loadFolderSettings` on open and
Refresh. Backups: core app/backup.rs (`backup_zip`: stored zip written by hand (CRC32, no compression,
under 4 GB), `thinky-backups.json` holds the fingerprint and file list of what the zip really holds (a file
`write_zip` couldn't read just then is named and left out, so the next backup tries it again), keep the newest N;
reading one (`zip_walk`) checks every number against the file (review claim 8); `backup_git`: `mirror`
into a git clone outside the notes folder (same size and time to the nanosecond = unchanged, else compared;
each copy takes its file's time; the repository's own `.gitignore`/`.gitattributes`/README*/`.github/` are
never removed, `repo_own`) (Dec 22, 2026, review finding 9: into a folder that isn't a copy of the notes it is refused, `is_notes_copy`; a file there that isn't a note and that git hasn't saved stops it, `unsaved_there`; ones git ignores stay; LICENSE counts as the repository's own), add/commit/push via the `git` program, a failed push is retried (finding 10: `not_uploaded` and a warning; `backupNow` then leaves `last` alone, so the hourly look
tries again, and says it at most once a day); both refuse a folder inside the notes folder (`real_path` + `holds`: the real path also for a folder
not made yet, in any capitals on Windows/macOS) and a notes folder with no notes; logseq/.safety-* is left
out; `backup_now_at(root, …)` runs without the App (A2: the shell can let the App's lock go); ≥ 20 (or a tenth) gone →
warning; `find_in_backup`/`restore_from_backup` with create_new), dispatch `backup_now`/`backup_find`/
`backup_restore`; UI `App.backupNow`/`backupIfDue` (hourly check, day/week, localStorage `backup` per device, with the notes folder it is for, `root` (finding 11: another folder open → nothing is backed up, said once; `backupElsewhere`, Settings' "Back up this folder instead")),
Settings → Safety `backupCard` (not on Android), Missing pictures' "Found in your backup: restore". Its Choose… (`folderPicker` mode 'choose'; since Build 50, he asked Nov 18): with the GitHub kind a git clone that looks like a notes folder (a copy of the notes, so it has `pages`) can be used unless it is the open notes folder (`app.summary.root`) or inside a notes folder; a notes folder with no `.git`, and with the zip kind any notes folder, stay refused. Tested by t30_build50 (Build 50, 0.5.11). Android:
`SelectionCaptureActivity.kt` (PROCESS_TEXT, translucent, closes once the words are written; `LeanCore.addSelected` →
android_capture.rs `plain` → `clip::guard(clip::defuse(…))` → `capture_to_usual`), manifest entry in android_overlay.py,
android_test.sh step 5b. Since the outside review (claims 11a–c): only an `ACTION_PROCESS_TEXT` start counts (other
apps can start it too), at most `Checks.SELECTED_MAX` = 20,000 characters (android_capture.rs `SELECTED_MAX` refuses
more as well) and `SELECTED_PER_WINDOW` = 10 a minute (`allowedNow`, kept in `lean_widget` as `selected_times`);
LeanCore calls the core one at a time (`oneAtATime`), so a quick run of selections loses none; step 5d. Missing pictures: pictures.rs `link_end` ends a link by what opened it (a Markdown
`(…)` at its own closing bracket, quotes, `<…>`, `[…]`), `#…`/`?…` tried off when the full name isn't there.
Build 38 (the maintainer's notes of Nov 7; tested by t22_build38, core tests/pages.rs
`pages_under_a_page_and_its_alias`): a page's end has no line in the looks without cards (`--sheet-page-end: 0`
in skins.css; cards keep their edge) and 30px under the "+". `menu()` (popups.js): its own button closes it
(the click doesn't reopen it), a finger's press outside eats the click that follows (a mouse's doesn't), Esc
from the moment it shows. The date picker's four quick buttons on one line. The phone's search box: its size
fixed when it opens from the window's height without a keyboard (search.js `fullHeight`, `--sb-vh`; list 22,
top 6 hundredths), so the keyboard doesn't shrink it. "Pages in …" also lists pages named under the page's
aliases (`rel`: each by the part after its prefix; two at one place both listed by their whole names) and
Check this folder lists such pairs (`app::alias_clashes`, CheckReport `alias_clashes`). Closing fades:
`dom.js fadeAway(el)` puts a copy in a closed shadow root (the page's styles adopted; inert, aria-hidden), so
no query, test or screen reader finds it; used by menu, noteMenu, the date picker, modal, search, export,
history; app.css "Closing" (.fading, pop-out/sink-out ~0.1 s). Settings → Look → Animations (localStorage
`motion`, boot.js `html[data-motion="off"]`: every animation/transition ends at once; `motionOn()`; App.slide
too). YouTube: Logseq's `{{video <address>}}` / `{{youtube …}}` (render.js `youtube()` takes watch, youtu.be,
shorts, embed, live, m./music., t=/start=) drawn as the video's picture (i.ytimg.com, no referrer) with a play
button (`.yt`); a click (editor.js, before editing) puts `https://www.youtube-nocookie.com/embed/<id>?autoplay=1`
there (`playVideo`, sandbox without popups); the CSP's only frame-src is that address. On Android the click opens
`https://www.youtube.com/watch?v=<id>` outside the app instead (`App.openUrl`): Android gives every frame the
`LeanAndroid` bridge, a cross-origin one too (review claim 2; t34_review). Anything else stays a macro.
Build 39 (the maintainer's note of Nov 8; tested by t23_build39, every opener pressed three times where it is,
laptop and phone): a button that opened something closes it when pressed again. The phone toolbar acts on
pointerup, after the pop-up's own outside-press listener has closed it, so a window capture listener notes
at pointerdown whether the button's pop-up showed (`OPENS`: more → .note-menu, date → .pop.tb-menu, slash →
#ac) and then does nothing; "/" also takes back the "/" it typed when nothing came after (editor.js
`closeCommands`). `Tabs.linkMenu(a, at, btn)`: the sidebar ⋯ passes itself, so `menu()`'s anchor test knows it.
Also Build 39 (he asked for other such problems; a wider check, t23_build39): a press outside any pop-up
(`menu`, `noteMenu`, `pickDate`; mouse or finger, left button) only closes it (popups.js `eatNextClick`; it
was finger-only for menus); `menu()` sets its button's `aria-haspopup`/`aria-expanded`, `pickDate` its
`opts.button`'s, the search buttons theirs (search.js); Esc gives the keyboard back to the button that opened
it (when the keyboard was in the pop-up; not `keep` menus); the look list fades out and closes when search
opens; Esc closes the phone's drawer; on touch, `.fold` and `.disclose` reach 40px with an invisible `::after`.
The To-dos filter panel is part of the page (remembered), not a pop-up: it stays as it is.
Also Build 39 (he asked: headings and choices in the Sort menu ran together): `menu()` items with `{head}` make the
menu `.grouped` (a line and room before each heading after the first, a group's choices close together; 36px rows on
touch); items with `on` (true/false) are `menuitemradio` with a round dot (`.m-radio`, the one in use filled, bold,
on a soft accent fill): the three Sort menus (linked references, "Pages in …", "Pages tagged with …"). Not `.radio`:
Settings has that class.
Also Build 39 (he asked, Nov 8; his picks: "B · Charcoal" and "a day look and a night look"): thinky night
(`thinkynight`: thinky's layout on a warm near-black #161419, cream words #EAE4D9, the accent #FF6E52, links
#A3B2F2 with a red line, `ui/skins/thinky-night-corner.svg` = the corner scribble cut darker, a cream in-app icon;
its name is the wordmark + "night", `SKINS` `after`). Light / Dark / Match system: `SKINS` in family order with
`dark` and `pair`; localStorage `lookMode` (light|dark|system), `skinDay`, `skinNight` (`skin` = the look shown,
which an older build reads); `lookState()` (no saved mode: the old `skin` decides, a night one = Dark, its `pair`
fills the other slot, else thinky / thinky night), `shownLook()`; boot.js the same rule before the first paint.
`App.setSkin(id)` = a look picked: into its slot; with Light/Dark it shows (a night look picked in Light turns
Dark on), with Match system a message when it waits for the system; `setLookMode`, `showSkin(id, force)` (the old
setSkin body: widgets, bars, capture box); a `prefers-color-scheme` listener follows the system while open.
Settings → Look: `.look-mode` (radiogroup) + "Day look"/"Night look" grids (`[data-for]`; Light or Dark shows only
its own). The sidebar's Look list: two groups (`.looks-h`), each marking its look. Commands "Look: Light / Dark /
Match system". Tests: t23_build39 (the old-look guesses, the setting, the system turning while open, the first
paint, the list, thinky night's contrast), t6_looks/t16_looks (12 looks), android_test.sh 14c (the phone's dark
mode reaches the WebView).
Also Build 39 (he picked each, Nov 9): the phone bar (`#topbar`, narrow windows): 42px, softer 19px icons, no line;
menu, Back, Forward (each hidden when there's nowhere to go, `[data-h]:disabled` visibility hidden: its place kept),
the page's name only once its big title is out of sight (`.titled`), one place beside Search = the calendar on
today's journal (`.at-today`, set by `updateHome`) and Home anywhere else; press and hold (450 ms) or right-click
Back/Forward → `App.historyMenu` (the tab's places that way, nearest first, ≤12, `Tabs.move(±n)`; the click after a
hold is eaten, `held`); `App.barScroll` (in the scroll frame): `.away` while a finger scrolls down past 60px, back
after 36px up, at the top or end, with the drawer, or a touch in the top 28px; `.lifted` away from the top = solid
with an 18px fade under it (his pick "A"; under the pinned parents instead when they show, `html.has-pins`, and
`.pins-in` loses its line for the same fade on phones); `.typing` hides it while a note is being typed in (not for
selected notes). The pinned parents follow the bar (`transitionend` → `pinSoon`). No pills around its buttons (he tried soft tinted
and white raised pills, Nov 9, and kept the plain icons).
Also Build 39 (he asked, Nov 9, as in Logseq): on a phone a sideways swipe on the note being typed in moves it out or
in a level as Tab / Shift+Tab do, the keyboard staying up (editor.js swipe: `typing`, started on the `.ed` box, which
replaces `.bc` while typing; a press held over 350 ms before moving is choosing words and moves nothing); the whole line
under an outline's last note is the `.add-end` button (as wide as the notes, its "+" where it was, a hand cursor since Dec 9, he asked),
so a tap or click anywhere in that empty space adds a note (t23_build39).
Also Build 39 (a review of speed and use, measured with the processor slowed 4×, a 3,000-note page; t23_build39):
the editing box grows by CSS (`field-sizing: content`; editor.js `FIELD_SIZING` skips `autosize`, whose
height:auto + scrollHeight laid out the whole page each key); the scroll frame reads before it writes
(`updateHome` + `fabScroll` before `pinSoon`'s pinned parents; Home buttons looked up in the two bars only, the
scrolling part from `matchMedia('(max-width: 860px)')`, not getComputedStyle); start loads less: settings.js,
history.js, clash.js and commands.js on first use (dynamic `import()`; the search box's key helpers and
`editingNow`/`editAgain` in `ui/keys.js`, re-exported by commands.js; Settings' tab list `SETTINGS_TABS` in
dom.js); search scrolls only its list (no `scrollIntoView`, which laid out the page behind; `.results` is
positioned) and waits 40 ms (was 70) while letters come; Look previews `content-visibility: auto`, two to a
row under 520px; the toolbar's ⋯/date carry aria-haspopup/aria-expanded ("/": aria-haspopup listbox).
Also Build 39 (he asked, Nov 9: "less dark, more subtle, like Calm, for all the bullets and all the themes", the
level lines too): a look gives its dot and line colours as `--bullet-ink`/`--guide-ink`; skins.css's root block
draws `--bullet`/`--guide` from them with `--bullet-strength`/`--guide-strength` (mixed with transparent), set per
look so dots stand out ~2.2:1 and lines ~1.2:1 from the page (Plain: 100%, Logseq's own, already the faintest);
a folded note's ring keeps the full colour. t23_build39 measures every look. Dots are 6px in every look (Logseq's size; he picked it over 7 and 5, Nov 9), Paper's 5px. Picking from the "/" list on lift
eats the click that follows (`eatNextClick`), which otherwise landed on the full-width "+" line and added a note.
Build 40 (the maintainer's notes of Nov 9; tested by t8_phone, t16_feedback, t3_pages, t10_safety, t21_build37): Settings in tabs, Updates & about first (`SETTINGS_TABS`
in dom.js, now eight: about, notes, safety, look, typing ('Typing & keys'), capture, ai, help; Notes = the folder + Check this folder, Safety = bin, safety
copies, backups, Look = looks + Property display, Typing & keys = `writingCard` (spell check) + the laptop's keys, Help = feedback + problems log (settings.js `parts`); the old `#/settings/keys`
and `#/settings/writing` open Typing & keys; with `html.has-update` Settings opens on Updates; on a phone the row scrolls sideways on one line (he
asked: not two lines), the chosen tab scrolled into view). Property display shows one example note per choice
(`propsHtmlAs` in render.js draws `by:: claude` under each rule; the Icon example uses the plain default dot, not a
spark-like sign: he said that reads as something important). Updates: `checkUpdate` at start, every 2 hours and when the
window comes back (each answer kept 30 min); a newer build shows `.hb-update` "Update ready" at the strip's right end
(laptop; `App.updateMenu`: Update now → Settings' `startUpdate`, What's new) and `#update` at the top of the phone's menu.
What's new (`whatsNew` in settings.js): each build's release notes from GitHub's releases (read only when opened; the
CI's "App size" table left out), the installed one marked; it opens by itself when an update waits or after updating
(`seenBuild`). Night looks dim the page DARKER behind the search box and dialogs (`--scrim`/`--scrim-modal`, skins.css;
his pick "A"); day looks keep the ink-coloured dim.
Version numbers and the changelogs: "Build & test" below.
Build 41 (0.5.2; the maintainer's picks of Nov 9, from a clickable preview; tested by t24_build41): the laptop strip
(app.js `buildChrome`, tabs.js `sideNav`/`alignStrip`, app.css "the top strip"): above the sidebar, fixed spots: the
sidebar's button, `.hb-dv`, Search, Back, Forward, then Go to date on today's journal / Home elsewhere (one spot, `.hb-nav.at-today`
from `updateHome`); Back/Forward hidden (`visibility`) when there's nowhere to go; `--hb-gap` 2px; the tabs (or the "+"
alone, one tab = no tab names) start at the sidebar's edge + 6px by the sidebar's width, shown or hidden. The logo is in the
sidebar's `.brand` (shown on wide windows now, without its hide button; the sidebar's Search row hidden there). Search in
place (search.js `setInPlace`/`placeInPlace`, `#search.inplace`, `.sb-ic`): on a laptop (`mag`: the strip's magnifier shown,
no coarse pointer) the box's corner sits on the magnifier, its own magnifier exactly over it, no dimming; it grows right and
down (dom.js `grow`: one clip-path animation that includes the shadow) and folds back (fadeAway's copy, `anim`); a press
outside closes it; the command list stays the centred box. Pop-ups (popups.js `openFrom`/`closeFrom`: `menu`, `noteMenu`
with `from` = the dot, `pickDate` with its button): from a small button (≤48px) the pop-up's corner on it, `.pop-head` with a
copy of its icon (`.pop-hic`; a dot = `.pop-dot`) and its title or colours beside it; it grows out of it and folds back (a long
one low down scrolls, `maxHeight`); else placed as before, growing from its corner nearest. A right-click on a dot opens the
note menu from the dot. Motion: dom.js `OPEN_MS` 260 / `CLOSE_MS` 210 / `EASE` cubic-bezier(.22,1,.36,1) / `CLOSE_EASE` cubic-bezier(.32,.72,0,1), also app.css's
opening/closing keyframes and `SLIDE_EASE`; tabs widen in / slide over (`paint`, WAAPI, by tab object `el.tab`).
Things that slide open or shut in the page (note folds, references, a journal day, filter bars, the quiet days'
room and lines, the phone menu's colours) use the gentler dom.js `SLIDE_OPEN_MS` 340 / `SLIDE_CLOSE_MS` 280 / `SLIDE_EASE`
cubic-bezier(.45,0,.2,1) (since Nov 27, after he found the day fold jittery; Dec 21 he kept this curve when the times went to 340/280); their keyframes set
`minHeight: 0`, or a min-height (a journal day's) holds the height partway and it jumps at the end.
The quiet days' dates in the Journals list (app.js `quietRun`, Build 61, he asked Nov 25: "slide open ... instead of a quick
cut") open the same way: `grow` out of the + (`quietSpot`) while the `.quiet` room's height and padding animate with
it (WAAPI, since Nov 27 `SLIDE_OPEN_MS`/`SLIDE_CLOSE_MS` and the gentle curve; `.quiet.moving` clips); a tap partway turns it round from where it is; tested by t38_build61.
A long run's wheel (`.q-wheel.long`; 2 quiet days or more since Dec 2, he said it "won't move" with 2) is 3 rows tall with one row of padding above and below and rows that snap to the
centre, so the marked date (`.mid`, `round(scrollTop / row)`) is always the middle one, the first and last too (he asked
Nov 27: "I want the one that is selected to be the one that is in the middle"); tested by t41_build62_motion and t43_dec12.
A slide (`slide`, `resize`) adds `marginOut(el)` to the heights it sets (Dec 12, his note of Dec 2 that the references box
"is jittery"): while its height is set, the last child's bottom margin stays inside el; at rest it collapses out through
el's bottom edge, so what followed el jumped by it (14px under the references) as a slide ended or started.
A slide to or from nothing (Dec 14, CI found a 2px jump as Unlinked references shut) also measures where what
follows el starts with el hidden and with el drawn 0px tall, and gives the closed end a bottom margin of the
difference: a drawn el lets its first child's top margin join the one above it, a hidden el doesn't.
Build 42 (0.5.3; he said go, Nov 10): the Google Play version (its rules: "Android extras").
Build 43 (0.5.4; the maintainer's notes of Nov 10; tested by t25_build43): a hidden sidebar peeks out on the mouse (as in
Notion; `App.peekSidebar`: pointerover on the strip's sidebar button, 120 ms, adds `body.side-peek` (+ `.peeking` for the
slide when `motionOn()`), the sidebar floats over the notes (z 30, shadow; app.css "peeking out"), its links work; leaving
both it and the button for 300 ms, Esc, a resize to a narrow window or `toggleSidebar` ends it; the saved `sideHidden` is
untouched; hidden by a click, it doesn't peek until the mouse comes back; wide windows with `(hover: hover)` only). A
property's page has `propShowRow` (views.js): the same rule as Settings' `propDisplayCard` (`propertyDisplay` in
logseq/thinky.json, read fresh before each save; Show with no mark = no rule; built-in hidden keys say so). The Tags list:
filter box + A to Z / Most used (pages + notes), localStorage `tagsOpts`. Settings' tab row: `tabArrows` (settings.js) wraps
it in `.set-tabs-wrap` with `.tab-arrow.prev/.next` (aria-hidden, not in the Tab order) shown only while tabs are hidden past
that edge; a press scrolls 70% of the row; the first time it doesn't fit, a 48px nudge out and back (localStorage
`setTabsNudged`; none without motion).
Also Build 43 (he asked, Nov 10; tested by t21_build37, t10_safety): Settings → Backups' "Choose…" (`.bk-choose`) opens
`folderPicker` in mode 'choose' under the box (`.bk-pick`; again or Cancel closes it): "Use this folder" → `opts.pick` (the box
and `setBackupPrefs`); which folders it refuses is as Build 50 left it (`backupCard` above); a saved folder that's gone starts the picker at the top. "Pictures nothing uses":
the tick box is its own `label.pic-tick`, the picture + name a `.pic-open` button → `App.showImage` (the notes' lightbox). The
bin: each page's name is a `.bin-see` button → history.js `showBinPage` (core `recycled_page`: a plain `.md` right in the bin,
read only → {name, doc, props}; drawn as History draws a version, `.bin-view`, Esc/×/Close, "Restore this page" = the row's
Restore); a picture's → `App.showImage`.
Also Build 43 (he asked, Nov 10; tested by core tests/older.rs, tests/conflict_copy.rs, t10_safety): "Where was it used?"
(`.pic-older` → `.pic-ctx` under the row; again closes) = core app/older.rs `picture_in_older(data, picture, backup)`, read
only: notes mentioning the picture (`pictures::mentioned`, per note of `split_doc`, the page properties if no note) in every
`logseq/bak/**/<backup>.md` (page = the folder's path + ".md"; time from `bak_name`), the safety copies (`copy_texts`, both
devices'), and with backups on the snapshot zips (`backup::zip_files`, the old `read_from_zip` now one case of it) or a git
backup (`git log --all -S<name> -n20 --name-only`, then the file at the commit or its parent); each hit = page, file, whether
the page's file is there, the notes above (first lines), the note, from/which/when; one per (file, note), the newest, ≤30.
"Open <page>…" (`.pc-go`) asks first. Conflict copies: Check this folder lists each with "Compare and merge…" (`.cc-merge`)
→ clash.js `openCopyMerge` → core `compare_copy(copy)` (only `conflict_copy_of` files; the page = `copy_original`: the file
without the sync app's mark next to it (`original_of`/`copy_stems`: " (conflict …)", ".sync-conflict…", " (sync-conflict…",
Dropbox's " (Sam's conflicted copy …)", " (N)" with one or two digits; `conflict_copy_of` counts only those marks, never a name
that merely holds the word "conflict", and a " (N)" file only next to its page and claiming the same page or none by `title::`,
so the app's own "X (2).md" for a new page is never offered for the bin: Ponytail audit finding 1, tests/ponytail_audit.rs),
else the page of that name, as a journal day's copy is named by its title): `merge::lcs` lines them up, every stretch where they
differ is a `Part::Clash` with an empty base (so "Keep both" is offered and pre-picked where both have notes; else the side that
has them), `differ` false = same words (confirm, then `bin_copy`). The page opens (`app.go`), its outline found by path, flushed,
compared again if it changed; `openClash(o, copy)` = the clash screen's copy mode (`.cl-copy`: "This page"/"The copy", no
"Before both changes" row, "(not on this page)", Cancel; `keep` backs the page up first, `o.base` = the file as read, then
saves and `bin_copy`s; `App.copyMerged` drops the row if Settings still shows).
Also Build 43 (he asked, Nov 10, after trying it on his own copies: long notes differing by "TODO"/"DONE" looked the
same; tested by t10_safety, core tests/conflict_copy.rs): `compare_copy` matches notes by `same_words` (spaces at line ends
and `collapsed::` lines dropped; the page's own note kept). clash.js `markDiffs` (both clash modes): `pairNotes` (in order,
each note the most alike of the other side's next 6, ≥40% shared words), `wordDiff` (a longest common run of words over the
drawn rows' text) → CSS highlights `cl-mine`/`cl-theirs` in `--mine`/`--theirs` (cleared by `unmark` on close); unpaired
rows `.cl-solo`; same words at another depth `.cl-indent` + `.cl-why` ("indented 2 levels"); `notesHtml(blocks, min)` draws
both sides from `minDepth(it)`; the to-do word is followed by a real space. `copyPick`: every note paired → "mine", else as
before. Check this folder's report stays (`app.lastCheck` {vault, r, at}, this run only; "Checked at …", the button "Check
again"); binning pictures, restoring a missing one and a merged copy update `r` too.
Build 44 (0.5.5; from a review of the app, Nov 10–11, the maintainer said go for these; tested by t26_build44, t23_build39):
a save is flushed before the rename ("Rules that protect the notes"). Azulejo taken out
(`REMOVED` in app.js and boot.js's map: a saved "azulejo", as `skin`, `skinDay` or `skinNight`, opens as thinky; 12 looks;
`ui/skins/azulejo*.svg` gone; `--sheet-band` stays for a future look). Faint words ≥ 4.5:1 as drawn in every look
(`--ink-faint`: thinky #716A79, Sticker #716C8B, Automaton #646F89, Plain teal #92AAAD with its `--ink-soft` #9BAFB1 and
`--mark-bg` #4A441E; Sticker's `--danger` #B43128): t26 walks every drawn word on Journals, a page, To-dos and All pages in
all 12 looks (not judged: done to-dos and "quiet" properties, faded on purpose). Tables (render.js `tableLines`/`tableCells`/
`table`: a row `| a | b |`, then a dashes line `|---|:-:|`, then rows; `\|` and a "|" in `code` stay in a cell; cells drawn
by `inline`; `.tbl-wrap` scrolls sideways and a sideways swipe on it doesn't move the note; without the dashes line the
rows stay as typed; find.js `hiddenSpans` skips the "|"s, the spaces round them and the dashes line). Fingers
(`@media (pointer: coarse)`, app.css "Fingers"): invisible `::before` reach on `.bul` (left only, 16px into the margin, 4px
up and down), `.todo` (up, down, left; never right: Chromium already gives a tap within ~10px of a button to the button,
so a tap on a note's first letters went to the dot before and would go to the box), `.chip`, `.btn`, `.icon-btn`,
`.tab-arrow`, `.side-h.side-fold` (to 40px by `min(0px, (100% - 40px) / 2)`); `.chips` has more padding taken back by its
margin so the reach isn't cut off; `.seg` no longer clips (round ends on its first and last child); the menu's rows 35px.
The maintainer found filter buttons too big on a phone (Nov 6), so they are drawn as before: only the reach grew. Drawing only what changed and long lists: "Shape".
Also Build 44 (he asked, Nov 11): many-file actions on up to 8 threads (`each_file`, "Rules that protect the notes").
Also Build 44 (his comments on the review's doc, Nov 11; tested by t26_build44, t15_edit, t16_logo): the "/" list has an
icon before each row (dom.js `SLASH_ICON` by the row's id: drawings, a letter badge `{t}` for H1–H6 and a boxed one
`{t, b}` for a priority; popups.js `slashIcon`, `.ac-ic`, aria-hidden, `overflow: hidden` so a badge sits on the line as
a drawing does; a test that reads a row's name skips `.ac-ic`). The thinky looks' sidebar drawing ("don't hide the logo
but ensure better separation of the text from the logo"): no longer `--side-image` behind the lists but `.side-art`
(app.js, between Recent and `.side-foot`; `--side-art` + `--side-art-show: block` in skins.css): `flex: 1 0 52px`, the
picture at its lower end, `auto min(100% - 6px, 125px)`; Recent is `flex: 0 1 auto` (as tall as its pages) and gives up
pages only once the drawing is down to 52px (`fitRecent`, whose ResizeObserver now also watches #side, #favs and the
foot, so more room brings pages back); under 520px of window height the drawing is left out. The phone while typing:
`#topbar.typing` has `margin-bottom: -topbar-h` (the notes move up into its strip) and `html.typing-in` a small
scroll-padding (`updateToolbar`); the toolbar's tools are `--tb-w` wide = the row's width over how many 36px ones fit
(`App.fitTools`, a ResizeObserver on `.tb-scroll`), the row snaps to whole tools and fades at an edge with more past it
(`.more-l`/`.more-r`, a mask). One scale of text sizes and roundings ("Shape").
Build 45 (0.5.6; his note of Nov 11, a picture of All pages' filter box against the title: "check for other such
situations in the ui everywhere"; tested by t27_build45): what sits right under a page's title keeps `--title-gap`
from it (skins.css: `calc(var(--title-size) * .38)`, 16px under a 42px title, 11px under a phone's 30px one):
`.view > .page-title { margin-bottom }` (the list screens' filter box, Settings' tabs, a property's "Rename or merge…"
row) and `.page-head .page-props { margin-top }` (a page's properties box; it was 4px). `.list-tools .filter` and
`.set-tabs-wrap` lost their own 6px above. `.card h3.look-h` has 10px
under it (`.card h3`'s 2px let the chosen look's ring, 5px outside its card, touch "Day look"). The rule for a new screen: "Shape".
Build 46 (0.5.7; his #claude requests of Nov 11–12; tested by t28_build46, t16_widget, android_test.sh 7c): the
journal widget draws notes as the app does (below, "Android extras"). Settings → Check this folder on a phone (he
sent a screenshot): "Pictures nothing uses" rows are a grid in a narrow list (`.pics` `container-type`, under
520px: the name across, size and "Where was it used?" on the line under it, the size lined up with the name);
the missing pictures' file names under their page from the left (`.missing-box .rows .meta` a line of its own).
The edge swipe that opens the phone's menu stays as it is (he asked, Nov 12).
Also Build 46 (he asked, Nov 12: "Can't I just also see what is already highlighted?"; he said yes to all, and
"anyone can use this feature… we need a way to show them how"): highlights shown again, read only. Core clip.rs
`article_urls(app)` (every page's `source::` address, `normalize_url`, sorted, ≤20,000 and ≤900 KB as JSON, under the browser's 1 MB a message) and `kept_highlights(app,
url)` → `Kept {page, highlights: [{plain, link}]}` (the notes of each page whose `source::` is that article, date
bullets `[[…]]` left out; `plain_words`: property lines, pictures, Markdown marks and invisible spaces go, links as
their words except one to the article itself, the ` [↗](…)` link handed back; ≤500, each once); native messages
`articles` and `kept` (`answer`, `App::open_read_only`; tests/clip.rs `passages_already_kept_come_back_as_plain_words`).
The extension (browser/, version 1.1.0): `optional_host_permissions: <all_urls>`; page.js `paintKept` (a second CSS
highlight `lean-outliner-kept`, paler yellow, underlined; a passage kept here too shows as kept here); background.js
`articles(fresh)` (storage `articles` {at, urls}, asked again after 10 min or a send; kept on a failed answer, so a
browser without thinky isn't asked on every page), `kept(url)`, `opts` (storage `opts.showAgain`), `tabs.onUpdated`
(only with the switch on and the permission held: a page whose `articleKey` is on the list, or has highlights kept
here, gets page.js and its marks; any other page nothing); `articleKey` keeps a port other than 80/443 (as core's
`normalize_url`); popup: `#kept` (a `<details>` listing them, after `do: 'kept'`, which also marks the page) and
`#again` (the switch: `chrome.permissions.request` on the click, `remove` when turned off), a link to the how-to page.
Build 47 / extension 1.1.1: `plain_words` drops a leading bold capture time (`strip_capture_time`: `**H:MM**`/`**HH:MM:SS**`
then a space or nothing; bold that runs on, or a time without bold, stays). Quick captures waiting count as kept:
`Vault::capture_notes(also)` (every journal note, oldest day first, then the quick capture page when
`:quick-capture-options {:insert-today? false}`), `capture_rest(template, note)` (the text template's part before `{text}`
matched: literals as written, `{time}` digits/colons/am-pm, `{date}` up to the next literal; fallback: bold time, `[[page]]`
links (at least one), `#tags` and `:`), `web_addresses` (Markdown and bare; a link's address ends at its own `)`, text
fragments' `(…)` kept); a capture note linking to the article adds its address to `article_urls` and its words to
`kept_highlights` (after the pages; `page` = the journal day when the article has no page; `link` = its `#:~:text=` address).
page.js `textMap` also builds `bare`/`bmap` (no whitespace): `find` tries the squeezed text, then (≥ `BARE_MIN` = 12
letters) the bare one; `hasSelection()`. background.js: `toJournal` refuses with `NOTHING_SELECTED` (no bare link to
the journal any more) and refreshes `articles(true)` after a send; `tabs.onUpdated` asks `kept` once and paints at
`PAINT_AGAIN` = 0, +2 s, +4 s until all are found (stops if the tab left the article); the popup's `list` reply's `info`
has `selected`; `articleKey` keeps the query as written (less tracking parts), as core's `normalize_url`. popup: the
switch sits in `#settings`, shown by `#gear` (`aria-expanded`); `#journal` disabled with nothing selected.
Phone: android_capture.rs `cmd: "kept"`, `LeanCore.kept`, QuickCaptureActivity `webAddress`/`showKept` (`qc_kept`
under the words: "N highlights already in “Page”", each with a QuoteSpan in the accent; 7 lines, a tap shows all);
android_test.sh step 5c. Settings → Capture's browser card says how (`.again-how`, `HOWTO`); website
`site/highlights.html` (pictures from t16_browser's shots in site/shots/highlights-*.png; in sitemap.xml, linked from
index and the changelog; privacy.html says what the switch does). The store copies change when CI sends a new
version (since Build 59, "Build & test"; before that he uploaded the zip by hand; a new permission means a new review).
Also Build 46 (his #claude notes, Nov 11–12; t28_build46): the To-dos list's tick box: right-click, Shift+F10 or a
450 ms hold (`taskClicks` `states`: a `{head}` "Set to" menu with `on` radios, his workflow's words; Done through
`task_done`; the phone's own long-press contextmenu after a hold is ignored, `held`). Note menu: "Number its sub-notes"
(`numkids` → `numberList(true, i)`) when the note has some, "More commands…" (`slash`: edits the note at its end and
`openCommands`). A property's page: `.prop-vals` buttons from `prop_values` (value + count, 30 then "N more"); one
picked → `with_property` with `exact` (core `with_property_as`: one of the comma-split values equals it). Settings →
Look → Text size: `input` only moves the number and the sample line (`.size-sample`, `zoom` = new over current), `change`
(let go, arrow keys) and the − / + buttons (`.sz-step`) call `app.textSize`.
The to-do words' colours stay as they are (his decision, Nov 11). In every look `.mk` takes the look's accent, so
LATER, DOING and WAITING look alike, and in thinky like overdue. A preview for all 12 looks proposed grey (`--ink-soft`)
for LATER/WAITING and the look's link colour for DOING/NOW; he didn't like that solution and said to keep it as it is.
Don't bring it back unasked; another idea for it needs his word first.
The speed check's reference for a save is 5 ms (he agreed, Nov 11: with the flush, GitHub's machines measured 21.5,
3.3 and 4.7 ms; `ci/baseline.json` `save_ms`, so it warns above 10).
Seen in the review, not changed (his call): a second
line starting "- " in a note becomes a sub-note when read again; a page name over ~250 bytes says "File name too long …
Google Drive"; numbered lines inside a note show as typed; Automaton's To-dos list on a phone sits on the pattern;
WebView2 on Windows holds ~200 MB private (the app itself 27 MB) and its profile folder 86 MB.
Build 48 (0.5.9; his #claude requests of Nov 13; tested by t29_build48, core tests/features.rs `shortcuts_change_in_place`,
tests/pictures.rs `links_to_files_in_assets_in_one_note`): one-press keys with Ctrl or Alt (`RUN_ACTIONS` in app.js: every action
`runAction` does) run from app.js `onKey` with nothing typed in, and with notes selected (editor.js `onSelKey` takes fold all and
Ctrl+↑/↓ itself; the rest falls through to the app's). Selected notes' ← / → (Build 49 made them start typing, below); `editor/collapse-block-children` / `expand-block-children` (Logseq's
`mod+up` / `mod+down`): the note typed in (`foldNotes`), the selection, else every note (`foldAll`). Key helpers (`parseChord`,
`evChord`, `same`, `chordText`, `sameKey`) live in keys.js. Settings tabs (`SETTINGS_TABS`, his pick): About (version, updates,
What's new) · Notes · Safety · Look (+ Property display) · Typing & keys (`typing`: spelling + the laptop's keys; the old
`writing`/`keys` addresses open it) · Capture · Help (Send feedback, Problems log); AI joined in Build 51. `keysCard`: `KEY_ROWS` in groups Go / Notes /
Window, each with Change (`recordKeys`: a press with Ctrl/Alt or an F-key, or two plain presses within `SEQ_MS` (1.2 s since Build 49) = a sequence; Esc
cancels; `FIXED_KEYS` refused; keys another action has → confirm, that action gives them up first) → core `set_shortcut`
(`App::set_shortcut`, `edn::set_entry`: one `:shortcuts` entry set or taken out in place; keys as Logseq writes them, none =
`false`, Back to default = the entry taken out) → `App.takeShortcuts`; the fixed keys (`FIXED`) a table in groups Editing /
Selecting / While typing (the editing keys stay fixed, his pick). Check this folder: `show` draws `.chk-part`s (Read, Saving,
Worth a look, Longest pages / Most linked as `.chk-rank` side by side, Files in assets = `missingBox` + `picturesBox` with h4
headings); `okLine` puts every ✓ in a column; missing files say "files" with `fileKind` (picture by pictures.rs' 13 types, PDF,
other). "Show attachments on this page" (page ⋯ menu, command list): `ui/attach.js` `Attachments` (`App.showAttachments`,
`App.attach`): core `asset_links` (pictures.rs `asset_links`, also `missing_pictures`' rule) per note of the active side's
outlines, rows `.att-hit`/`.att-cur` repainted after `render`/`drawMore` (`paint`, by block object), `#attbar` fixed at the
bottom, ↑/↓ (app.js `onKey`, nothing selected) step and reveal a hidden one as find does (`unreveal`), Esc / `closeTop` /
`draw` / tab changes close it.
Build 49 (0.5.10; three independent reviews of Build 48 plus a fourth that checked the one-reviewer findings, and his
picks and note of Nov 14; tested by t29_build48, core tests/features.rs `shortcuts_change_in_place`,
`a_change_made_elsewhere_survives_the_apps_own_config_write`): ← / → on selected notes = Logseq's `open-selected-block!`
(edit the first / last picked note, caret 0 / end; not their lit sub-notes); Ctrl+↑ / Ctrl+↓ with nothing selected =
Logseq's `collapse!` / `expand!` (`foldAll`: of the shown notes with sub-notes, the deepest open level folds / the top-most
folded level opens); `keepSelShown` after fold all (a selected note now hidden → its nearest shown parent). F1–F12 run
`RUN_ACTIONS` too (app.js onKey). Settings' Change (`recordKeys`): listens only while its row shows (`gone()`: off the
page or another Settings tab; hashchange cancels), `app.recordingKeys()` makes tabs.js's Ctrl+T/W/Tab stand aside, Tab /
Shift+Tab and Enter / Space on the row's buttons pass through, focus to the row then back to its Change; `refuse(why)`:
any part in `FIXED_KEYS` (now with shift+f10, contextmenu), `KEPT_FOR` (alt+shift+up/down only for move-block), a
sequence for an action not in `RUN_ACTIONS` (act()/keyIs match one-press keys only) or with a part in `SCROLLS`
(onKey's scroll keys return before the sequence code); `app.rescan()` before the clash check; the action saved first,
then the others give their keys up. One key per action (his pick, Nov 14: no "Add a key"). keys.js: `evChord.base` =
the key under Shift as Logseq names it (`BASE`: Slash "/", Minus "dash", Equal "equals", digits; e.code), `same` matches
key or base, `chordText` writes the base ("mod+shift+/", Logseq can't read "?"); `SEQ_MS` = 1200 for both. edn.rs: `#_`
reads on to a real form, so `#_#_` drops two (EDN spec, tools.reader, Logseq); `set_entry` removal: the entry plus its
own same-line comment, the room before it only when that's blank, else its own line (indent and line break); insertion
after the last entry's comment; `set_path` uses the file's line end and a new line after a comment. app.rs
`own_config_written(text)`: the stamp is taken only when memory equals the file, else the next rescan takes the outside
change (set_shortcut, favourites, reorder, edit_config, merge undo). src-tauri watch.rs `start(root, dirs, config, …)`:
the `logseq` folder watched on its own, not recursively, `is_config` (Windows: subtree 0; Linux/Android: its own wd).
Since the outside review (claim 13) a replaced watch (`GEN`) ends within `WAKE_MS` (1 s) and closes its descriptor or
handle: Linux/Android inotify is IN_NONBLOCK and waited on with poll(), EINTR tried again, `Watches.paths` (wd → folder)
follows folders made or moved in at any depth and forgets ones moved out, a queue overflow watches everything again;
Windows reads are overlapped (`finish`: wait, CancelIoEx when stale) and a folder that fails is opened again after
`backoff` (1 s … 30 s). Tests in watch.rs: CI runs them on Windows (`cargo test -p lean-outliner --lib`); the live inotify ones need a Linux build of the shell, which CI doesn't make.
attach.js: `again(o)` (from `paint` and `markDirty`, 400 ms) asks `asset_links` again for an outline whose words changed
and recounts (current hit kept), tips set with `data-att-tip` and removed; app.css `#attbar` 76px up on phones, 53px with
`html.tb-on` (set by `updateToolbar`). The page ⋯ menu: `menu()` items' `icon` (`.m-icon`, `.m-ic`, 17px, `--icon-ink`;
dom.js `pen history copyText folder tabNew wide narrow print trash clip chain`).
Build 51 (0.6.0; he asked, Nov 18, and picked each part from a clickable preview; tested by t31_build51, core
tests/ai.rs): the optional AI features, starting with Polish note. Off and out of sight until an AI is set up: ui/ai.js
puts `ai-on` on <html> once a service and a text model are chosen (localStorage `ai` = {provider, base, textModel,
pictureModel, mark, extra: {polish}}, this device's own; never the key). Not tied to one company (his rule): core
`ai.rs` `PROVIDERS` (Claude, OpenAI, Gemini's OpenAI-style address, OpenRouter, Ollama and LM Studio on this computer
with no key, "Other (OpenAI-style)"), two request formats (`chat_request`: Claude's /messages with x-api-key +
anthropic-version and max_tokens but no temperature (Build 52: Claude's newer models refuse it), else /chat/completions with a Bearer key, no max_tokens or temperature there: newer models refuse
them), `models_request`/`read_models` (Settings' lists and Test), `read_chat`, `answer_json` (401/403/404/429 in plain
words). `check_base`: https anywhere, http only to this computer or a home network (`is_local_name`: localhost,
.local/.lan/.localhost; number addresses read strictly by std's Ipv4Addr/Ipv6Addr: 127.x, 10.x, 192.168.x, 172.16–31.x,
::1, so `0127.0.0.1` is refused), the computer's name ends at the first `/`, `?` or `#`, no spaces, quotes, `@`, `{` or
`}` anywhere (review claim 3: `http://localhost:80@attacker.example`). Where a key may go (review claim 1, the page
builds the request): `key_header(service)` (x-api-key / bearer / none) is the only source of the key's header, and
`key_may_go(service, url, other_base)`: a preset service's key only under its fixed `PROVIDERS` base + "/", "Other"'s
only under the address saved with its key on that device, Ollama/LM Studio/unknown never; else the shell refuses with
`KEY_ELSEWHERE` (`send_keyed` does both for curl; Android mirrors it in Checks.kt `keyMayGo`, below). `setup_base`: a service whose key
is "required" always uses its own address (a typed one is ignored). The key never reaches the page or the notes
folder (Drive syncs it, a backup pushes it): Windows' Credential Manager (src-tauri `ai_key.rs`: CredWriteW/ReadW/
DeleteW by hand, target "thinky AI key: <id>", this user, this computer), Android's Keystore (android/kotlin/AiKeys.kt:
an AES-GCM key of the app's own, the sealed bytes in SharedPreferences `lean_ai`), the dev server's memory. Commands:
core `ai_providers`, `ai_check_base`, `ai_models_request/read`, `ai_polish_request/read` (no vault needed for the first
four); shells `ai_key_set` {provider, key, base} (empty = remove; `key_ok`: printable, no quotes; for "Other" the
address is checked (`check_base`) and kept with the key: Windows "thinky AI base: other"), `ai_key_has`, `ai_send`
{provider, req}. A key goes only to its own service (review claim 1, Nov 2026): the shell names the key's header
from the service (`ai::key_header`, never the page's `auth`) and refuses a request whose address isn't that service's
(`ai::key_may_go`: the preset's fixed base + "/", or "Other"'s saved address) with "That address isn't the one this
service's key belongs to, so the key wasn't sent." Both shells (Windows' `ai_key.rs` `send`, the dev server's `ai_send`)
do it through the core's `ai::send_keyed` = `ai::keyed` (those checks, and whether a key is needed from the service's preset,
never the page's `key_required`) + curl; each had its own copy until audit finding 15 (Nov 23, 2026); tests in core/tests/ai_keys.rs.
Sending: `ai::send_with_curl` (Windows' System32 curl.exe, `update::imp::curl`; the dev server's curl): its settings on
curl's input (`--config -`, `-q` first), so the key is never on a command line; the body through a file in
`<cache>/ai`, removed after (`sweep_temp`, once per run, takes away another run's left-over `ai-*.json` or one older
than 10 minutes; curl that can't take its settings is killed and waited for); the address and whether it is local come
from `check_base` itself, never the page's `req.local`; `globoff` (no `{a,b}`/`[1-9]` lists); `proto =https` (or
`=http,https` for a local one), 120 s, 8 MB, `write-out` the status.
Android: `LeanAndroid.aiKeySet/aiKeySetFor(provider, key, base)/aiKeyHas/aiSend(id, provider, req)` (two helper threads,
`AI_THREADS`; the answer as a `lean-ai` DOM event, its detail a JSON string). Since the outside review (claim 1) the key
goes only to its own service's address (`Checks.keyMayGo`, as core `ai::key_may_go`: the fixed base + "/", for "Other"
the https address kept with its key as `other_base`, which `aiKeySetFor` requires), in the header the service takes
(`Checks.keyHeader`, as `ai::key_header`; a page's Authorization / x-api-key headers are dropped), answers ≤ 8 MB; https only there (http to a home network would need Android's cleartext allowance for the whole
app), so since Build 55 the phone's Settings → AI doesn't offer the services that need no key (Ollama, LM Studio; settings.js `aiCard`). No new library: the app doesn't grow (his choice: "no new library", the same way updates go).
Polish note: `POLISH_RULES` are fixed (he decided: built in, tested, never breakable; Settings → AI → Advanced's "Your
own wishes for Polish note" are added after them, ≤2,000 characters, empty = the default). `polish_question`: today
(weekday, ISO date, a day link as the folder writes it: `journal_title`), the pages it may link (`candidate_pages`:
names or aliases sharing a 3+-letter word with the note, or starting the same 4+ letters, most linked first, ≤60;
never the whole folder), the tags in use (≤150, most used first), and the note's words: its property lines
(`split_props`: id::, collapsed::, by::…) are never sent. `polish_answer`: a code block or the <<< >>> it was sent in
taken off; a picture `![w](addr)` the note didn't have becomes a plain link, so a suggestion never loads a web address
before Keep (`text::unpicture_new`, also in `picture_answer` and the page-name helper's description: review S2, Nov 22); notes split at "- " lines (≤8; at most 4× the note + 600 characters, or 2,000 if that's more); properties it made up dropped; every
`[[link]]`/`#tag` that isn't a page, an alias, a tag in use, a day or already in the note becomes plain words (text.rs
`unlink_unknown`, `link_names`; `unlinked` lists them); the first note gets the note's own property lines back; with
`mark`, `by:: ai` on each (not when one already says `by::`); `same` when nothing changed. UI (ui/polish.js): the ✦
(`.pz-spark`, one button moved into the row under the mouse by editor.js's pointerover, `hoverSpark`; in the margin,
inside a card's padding: `right: -max(22px, --sheet-pad-x - 2px)`; laptops wider than 860px with a fine pointer only),
the phone toolbar's `polish` (after the date button), the note menu's "Polish note" (`polish` in `menuPick`), "/polish"
(`SLASH`, shown only with `ai-on`, as in the command list) → `Outline.polish(i)` → `startPolish`: `.pz-working` (the
words in `--ink-faint`, `.pz-sweep` a 2px line in the accent sweeping along the note's foot), then `show`: the note's
`.bc` hidden, `.pz` with each new note drawn by `viewEl(i, {text, depth})` (it takes a text to draw now), words
wrapped in `.pz-w` (fading in, `--k` ≤ 24 × 22 ms) and `.pz-new` (not in the note: tinted `--accent-tint`), `.pz-bar`
(Keep = `.btn small`, the look's accent with a tick; Changes, Retry, Undo = `.btn small ghost`; one line, his rule, on a
phone too: `.pz` is a container, under 360px Retry is its icon alone), `.pz-diff` (Changes: opens in the page by
grid-template-rows, old words struck), `.pz-why` (what became plain words). Nothing is saved before Keep (`keep`: the
note unchanged since it was asked, `stale`; one `snap`, the first note in place, the others after its sub-notes at its
level, `render`, `markDirty`, `undoToast`; `.pz-kept` fades a tint out). Undo / Esc close it unchanged; Retry asks again.
Picture model: chosen and kept now (Settings), for Picture to text later. Also Build 51: Calm plain's own teal (he asked:
Calm's sage beside purple links and tags was too many colours, and "sickly"; his pick "B+ richer teal"): `--accent`
#0F7487, `--accent-tint` #DDF1F5, `--link` #0B6778, tags #095A69 on #DDF1F5, cool grey lines and dots; Calm keeps its
sage (t16_logo checks both). Settings has an AI tab (`SETTINGS_TABS`, before Help; `aiCard`: dropdowns, only what the
service needs, his rule "I don't want to clutter up the UI"). site/privacy.html says what is sent and when.
Build 52 (0.6.1; his picks from a clickable preview, Nov 20; tested by t32_build52, core tests/ai.rs): the other AI features,
each built and checked in core ai.rs, nothing saved before its one filled button. Picture to text (polish.js `startPicture`,
`PICTURE_IN`: a note linking a PNG/JPEG/GIF/WebP in assets/; the note menu's "Picture to text", "/picture"): dispatch
`ai_picture_request` reads the first such file (≤5 MB, `MAX_PICTURE_BYTES`), `chat_request_with` sends it with the words
(Claude: an "image" part; OpenAI style: an "image_url" data: address), the model for pictures; `picture_answer` → notes
{text, depth} (indent → depth, never more than one deeper, ≤60, links only to pages that exist, by:: ai on the top ones);
shown under the note (`.pz-pic`), Keep adds them after its sub-notes (one Undo step; a folded note opens). ui/ai-page.js
(loaded on first use): the page's ⋯ menu "Ask about this page…" (`askAbout`: `.ai-panel` under the title, `ai_ask_request`
→ `page_material`: [1] the page, then a numbered source per page/day linking to it with the notes it sits under and its
sub-notes, ≤60,000 characters; `ask_answer`: points with their [n] sources as page names; "Your notes don't say." = none;
"Add to page": the question at the end with by:: ai, the points under it ending "([[day]])", one Undo step) and "Suggest
aliases and a description" (not journal days; `names_answer`: never the page's own names, another page's name or alias, a
day or a link; ≤5; `setPageProps`: the lines above the notes, or the first note when it holds only properties; alias:: joins
the values there, description:: replaces; a YAML header refused). "Unlinked references" gets `.ai-chip` "Suggest links"
(`suggestLinksIn`: `link_mentions` = its unlinked references ≤40, `links_answer` reads "n: yes/no - why"; ticked ones go
through `link_mention`, Undo through `mention_linked` + `save_block`; the side is drawn again, `App.redrawPage`; since Dec 9
its Link / Retry / Undo bar, `.pz-bar.pz-top`, is above the list, he asked; t32_build52). The
temperature setting is no longer sent to Claude. site/privacy.html says what each sends.
Build 53 (0.6.2; his notes of Nov 20; tested by t28_build46, t16_looks2): the laptop's note menu opens "More commands" as a
submenu (popups.js `noteMenu`: an item with `sub` gets `.nm-has-sub` and a chevron; `openSub` makes `.nm-sub` beside it, its
filter `.nm-find` and rows `.nm-cmd` from `slashChoices` (shared with the "/" list); 120 ms hover (mouse only), click, → / Enter /
Space; a row → `menuPick('slash', id)` = edit the note at its end and run the command; `(hover: hover) and (pointer: fine)` only,
the phone keeps "More commands…"). (Replaced in Build 61, he asked Nov 25: no hover submenu now. `noteMenu` has a filter `.nm-find` at its top that searches the items, colours/headings and `slashChoices` together in `.nm-alt`; "More commands…" opens its rows `.nm-cmd` in place in `.nm-alt` on click/tap/→, with `.nm-back`; Esc clears → goes back → closes. "Move to page…" (`movepage`, editor.js `moveToPage`, key `editor/move-to-page` mod+shift+m) picks a page with popups.js `pickPage` and moves through move.js `dropElsewhere` (toast: Undo + Open). A zoomed-in note: `.sheet.zoomed-in` hides the page name, namespace line and properties; the `.title-row` ✦ and ⋯ buttons stay, placed absolutely at the right end of the crumbs line (laptop and phone `top` rules in app.css), so the page menu (History…) is still reachable. Layout (he asked, Nov 25): `.nm-find` is the `.pop-head` title beside the dot (sticky), then `.nm-main` holds `.nm-colors` + `.nm-heads` together; editor.js builds the rows in groups (move/select, clipboard, open, kind + More commands…, fold, Delete last alone) joined by '-'. Tested by t39_menu_move, t28_build46, t14_blockmenu, t24_build41, t8_phone.) Calm's `--sheet-shadow` lower (he said the cards looked lifted too high): a thin edge and a
short close shadow. Paper (he asked: like real paper, "a subtle version of" Paper Marathon 100's background, then "too strong":
softened): `ui/skins/washi.svg` (our own: feTurbulence clouding, two thin fibre layers made by a spike in an `feFuncA` table, a
fine speckle; all faint) as `--page-image` and `--sheet-image`, page #F5F1E9, ink #231F1A, `--ink-shadow` (a .4px blur; skins.css
root `none`, app.css `.bc, .page-title, .refgrp`), accent #9C1A22, links #24456E; its sidebar `--side-bg` #FBF9F4 (he asked: the
words merged into the paper), the dot grid fainter. settings.js AI card: `asked++` on a provider change and a refused address.
Build 54 (0.6.3; his notes of Nov 20; tested by t31_build51, t33_build54): Polish note's suggestion can be changed by hand
before Keep (polish.js `editNotes`: a click on `.pz-note` makes every note a `.pz-ed` text box, its hidden properties kept aside
by editor.js `splitHidden`/`joinHidden`; each input updates `res.notes`; Ctrl+Enter = Keep, Esc = `drawNotes` again (no fade);
keys in the box don't reach the page; Keep drops a note emptied by hand). The ✦ (laptop, `hoverSpark`) and the phone toolbar's ✦
open `aiMenu` (he asked: a curious click mustn't start the AI): `menu()` with `title` "AI", Polish note, and Picture to text when `PICTURE_IN`; the toolbar's in OPENS like the date menu. In a `.refgrp` (which
clips at its edge) the outline ends 8px sooner and the ✦ sits at `right: -14px` (it was cut off in every look, Paper most).
Ideas came partly from Tine (an open-source Logseq-compatible outliner, also Tauri + Rust; AGPL, so
ideas only, never its code). Not picked: a camera button, bigger to-do boxes, Tine's sidebar counts.
Build 68 (0.7.1; findings 3 to 12 of the independent review of Dec 22, 2026, tested by t47_dec22_review and core tests/backup.rs):
editor.js `isDate`: a SCHEDULED/DEADLINE line with nothing after its date belongs to its note as its properties do (`contentEnd`,
`split`, `joinInto`); words written after a date are words: drawn (render.js), found (find.js), kept by a new date (`editDate`) and
by ticking (task.rs `complete`). `setText` leaves the caret where it is when only what follows it changed. `inCode`: Enter in a
code block is a new line, and a paste there is plain words. ↑/↓ leave a note from its first/last row on screen (`caretRect(ta, at)`,
which now lays out the words after the caret too). `copied`/`copyNotes`/`pasteOwn`: notes copied or cut here paste back as the
same notes while the clipboard still holds their text (a copy without its id). `afterRemove` selects the note shown before;
folding calls `keepSelShown`. A page's open properties box counts as in use (`propsBox` in `busy`; `propsFresh` shows a merge in it;
`missed` = the file changed meanwhile, read when it closes).
Also Build 68 (the look at a new user's first day, Dec 22; tested by t48_new_user, core tests/start.rs): Settings → Help opens with
`learnCard`: "Open the tour" (`App.openTour` → core `tour`, start.rs `add_tour`: missing tour pages are made, ones there are left
alone) and "Guide" (`App.openGuide`, the website), both also in the command list. `list_dir`'s `other_notes` ("obsidian", "markdown"):
the folder picker says that thinky can't read that layout, never "no notes". Ctrl+Y also redoes with no note open.
Build 69 (0.8.0, he asked Dec 25 and 26): the looks Dew and Dew night (`ui/liquid.js`, t50_liquid) and Starling and Starling night (`room`, `light`,
`wearMotion` in dom.js, t50_starling): docs/guide/looks.md has both. The sidebar's travelling highlight is one rule for both (`App.here`: `data-was`, `data-go`).
Also: folding a whole day (`App.foldDay`; tested by t41_build62_motion section 8). `slide(el, shut, set, seen)`:
`seen` moves only what the screen shows, for 340/280 ms × (1 + 0.7 × far / (far + 900)), far = the length beyond 200px; `--day-ms` gives the
arrow and the fade that time. Scrolled meanwhile, the day takes its whole height at once (or the next day showed, then jumped away) and what the
screen shows of it goes on opening (`openRest`: a clip on it, and the days after it moved along; no scroll anchoring meanwhile). A double press opens the day
only: its second click, on what has just opened there, is dropped (`opened`). `.shut` from the press, `.folded` at the slide's end. `App.dayHolds`:
the words after a folded day's weekday.
Build 70 (0.8.1, he asked Dec 26): Starling's times and curves for every look, Dew's kept in its own block (skins.css, t51_relaxed_pace); Starling's white pages
and dots at the foot (looks.md, t50_starling); Dew on a phone (`whole`, `leap`, `DrawerSheet.draw` in ui/liquid.js, looks.md, t50_liquid); the animation review of 0.8.0
(t52_animation_review has a part for each point): `App.slide` moves the sidebar itself, with `--pull` (ui.md); `turnArrow`/`arrowNow`; `slideRowList`'s keyframes cover
a spring's way past its ends; tabs.js `paint` knows tabs by the tab (`was`, `wide`), its "+" by `plus.glide` (added to `App.slide`'s own movement of it, `composite`), and
lets the others come from outside the strip (`.spill`). A pop-up closed while it opens: `growing` marks it (dom.js), `fadeAway` tells its copy the size it has (`now`).
Build 71 (0.8.2, he asked Dec 27): Dew night's corner (`--backdrop`, #17383D to #13282D); one highlight as the phone's menu lands (app.css `body.lq-drawer .nav a[aria-current]`,
t50_liquid); Starling without the foot strip (`#col::after`, `--foot*` are gone), and with `--bar-page` for what is held at the top (looks.md, t50_starling).
Build 72 (0.8.3, he asked Dec 28): every dot in a fold (`kidDots`, liquid.js `fan`, `fanned`; looks.md, t50_liquid); Find keeps the page still (`Find.still`, `fresh(stay)`,
`away`; ui.md, t11_reading); Starling night's `--pane-wash` is gone, and with it `--wash-at`, `--bar-y`, `--bar-off` and `--find-wash` (looks.md, t50_starling).
Also in Build 72 (he asked, Dec 28: "Release them together"): the glitch sweep (dev/ui-tests/glitch_sweep.mjs, film.mjs; build-and-release.md), and what it found: Dew's search cast a lighter shadow as it
opened than at rest, so its shadow was suddenly deeper (app.css `.lq-lift > i`); on a phone the dimming behind the side menu was gone at once as the menu shut
(app.css `body::after`, which now stays and fades both ways; the class `drawer-still` is gone); and past the last
rows of a deep note a pinned parent went, came back and went again (editor.js `pinParents`, now place by place; t11_reading). Seen in its pictures: on a phone, slices of a note
showed above and below Find's box in the looks whose bar is the page's own colour (Starling's two; app.css `--bar-page`).
Then (he asked, Dec 28: "Add them, then push") a to-do ticked, notes moved and moved in, Settings, and a look with his own colours. Found by them: a ticked box stood 5px lower than an
open one, so it dropped as it was ticked (app.css `.todo`, `contain: layout`); "Show older days" showed at the top of the empty page on the way to Journals and jumped down twice
(app.js `journalsView`); a note swiped sideways jumped 12px as the swipe began to count (editor.js); in Starling the first day's date in Journals came, went and faded in again
(app.js `arriving`); in Dew, as Settings opened, the tabs' highlight lay over the whole row
and shrank to its tab (app.css `[data-go]`); and a note swiped, or dropped, past the screen's right edge made a phone's page wider and taller, so the "+" moved off its corner
until the note was in its place (index.html, `minimum-scale=1`).
Then five things the sweep had allowed (he asked, Dec 28: "Fix this and the others as well"): Find's bar comes from under a phone's top bar and goes back, or fades in where
that bar can be seen through, and the notes, the rows held at the top and Starling's light glide with it (find.js `still`; dom.js `room`; app.css `--cut`, `.pins-in::before`), the held rows looked for anew in every frame, as while scrolling (find.js `late`, App.pinNow);
in Dew on a phone it lies on the card of the held rows, so no line shows between it and the top bar (`#findbar::before`); the mark of a note's menu fades (`.menu-off`);
the pages under Favourites and Recent glide to their new places (app.js `renderSideLists`); a day's arrow and ⋯ don't keep the colour of a thing pointed at after a tap (`hover: hover`).
Build 73 (0.8.4, asked for Dec 30): how search and the commands open in Dew (`OPEN`, `--pop-soft`, `.sb-glass`; `Search.turn` from one to the other; looks.md, t50_liquid). From the side menu one
dimming takes over from the other on one curve in every look (app.css `body.to-search`); in a glass look a phone's `#side` has no transition of its own, and its spring ends once it is out of sight
(app.js `settleTo`); a copy that fades away leaves its sheet of glass behind (dom.js `fadeAway`). The sweep films these openings and looks for words over see-through glass, two dimmings
that add up, words that still move once they show, and anything that changes late (`grows`, `dims`, `settles`).
Build 74 (0.9.0, asked for Dec 30): File quick captures with Suggest places (ui-notes.md; `app/captures.rs`, `ui/captures.js`; t54_captures, t55_captures_more); a cut pasted on another page
undone in one step (ui-notes.md, `move.js` `joinCut`; t55_undo_cut, t55_undo_cut2); six fixes from an outside review (t54_review_dec30: the note about words kept as thinky closed, notes-safety.md;
a shared picture's words, android.md; Ctrl+Enter in the Windows box, shell.md; the filters of All pages, Tags and To-dos, All pages drawn in parts, ui-notes.md; `check` outside the lock);
and Dew's windows as one picture out of their middle, the dimming and the notes behind on layers of their own (looks.md, t50_liquid).
Build 75 (0.9.1, asked for Dec 30): the page keeps its size as a phone's keyboard comes up over search, the commands and dialogs (android.md; dom.js `keepAbove`, MainActivity.kt `keepTo`);
the tests act the keyboard out (build-and-release.md; `keyboard.mjs`, t15_search, android_test.sh 3c); `.nm-find` fits in a phone's note menu.
Build 76 (0.9.2, asked for Dec 31): two points of an outside review. Undo and Redo say so when they come to a step that is gone (ui-notes.md; `App.step`, `App.unlist`, `move.js` `Link.unlist`; t56_review_dec31);
the count of quick captures after a `rescan`, a merge and a turn of Suggest places (`App.countCaptures`).
