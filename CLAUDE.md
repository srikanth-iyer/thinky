# thinky (formerly Lean Outliner) — the detailed guide (for people and for Claude)

**Start with `docs/ARCHITECTURE.md`**, the top-down map (program modes, what runs in the background,
what the app leaves outside the repo, the rules mirrored in Kotlin). Check it before building any new
component, and update it in the same commit when you add one. This file holds the detailed rules behind each part.

A lean Logseq-style outliner for Windows and Android. Most of it is written and maintained with
Claude (an AI), and this file is the detailed guide for whoever works on it next, person or AI.
Keep it small and plain: no frameworks, one place per concern.
**Motion: smooth and visible** (the maintainer's rule, Nov 27, 2026: "Anything that is drastic, sudden, or jittery is
unrelaxing. I want the experience to be relaxing and pleasurable", and the movements should not be "too quick that I barely
notice it"). Every movement in thinky (opening, shutting, folding, sliding, fading) is smooth and visible:
- slow enough to follow with the eye (in-page slides 340 ms open, 280 ms shut, `SLIDE_*` in dom.js; small pop-ups 260/210);
- one even curve from start to end, with no jump, flash or redraw at its start or its end, and no stutter partway;
- what it moves goes where the eye expects (grows from the button pressed, folds back into it), and the rest of the page
  glides along with it instead of snapping into place;
- nothing moves by itself or out of the blue; with reduced motion turned on, nothing moves at all.
- smooth and visible never means slow: what he does all the time (typing, moving between notes, opening a page, the
  menus' quick 260/210, his pick Dec 21: "Keep the new speed") stays instant or quick, because waiting is unrelaxing too (he agreed, Nov 27).
- what a finger moves follows it one to one, and when it lets go it finishes with a spring (dom.js `springTo`, `springEase`,
  `SPRING_S`; no bounce) from where the finger left it (the phone's menu: at the finger's speed too); a movement turned back
  part way turns around from where it is, at its speed, never jumping to its end first (`rowsInMotion`, and `slide` when its
  `el.sliding`: callers read `el.slideShut` then); moved notes glide to their new place (editor.js `glide`). (He asked Dec 21 for an "organic natural feel", like the Claude app on the iPad, and picked all five changes.)
A new movement reuses those constants, and gets a check like t41_build62_motion section 5 (stops the animation at its
start, quarter, half, three quarters and end, and checks that what is below it moves evenly one way, with no jump).
Name: **thinky** (all lowercase, always, even at the start of a sentence; the maintainer decided Oct 29, 2026; it was
"Lean Outliner"). Only what people see changed (productName, window title, UI text, messages, the
Android app's label); the hidden identifier `com.srikanth.leanoutliner`, the `leanoutliner://` link
scheme, the cargo package and exe `lean-outliner(.exe)`, the repo names, hidden window classes/titles
(`LeanOutlinerHotkey`, "Lean Outliner shortcut key…", the Run value's name, `LeanOutlinerLinks`, the
capture box's owner) stay. The release files are named thinky since Build 35 (`thinky-setup.exe(.sig)`,
`thinky-portable.exe`, `thinky.apk`: core/src/update.rs, MainActivity, site links); each release also
carries copies under the old names `LeanOutliner-setup.exe(.sig)`/`-portable.exe`/`LeanOutliner.apk`
(the old .sig signed for the old name), because Build 34 and older look for those to update; drop them
only when the maintainer says so. Updates must install over older builds. The name the page shows comes from dom.js `BRAND` (`BRAND.word`), the one place to change it.
Brand (the maintainer's picks on the "thnki + thinky · scribble to spark" board): `ui/brand/` — `icon.svg` (the
"scribble to spark" icon: cream tile #F4EEE3, ink #1D1A2E, red spark #FF4B2B; the designer's three
drawings by size: `icon.svg` fine lines for 128px and up, `icon-mid.svg` ~40–96px, `icon-small.svg`
thick lines drawn 1.14× bigger for 32px and less), `wordmark.svg` ("thinky" in Reenie Beanie, option
10: leaned skewX(-14°), a 1.5px-at-104px outline, a dotless ı whose dot is the red four-point spark)
(no `[[thinky]]` mark: the maintainer tried it and said not to use it, Oct 29). The wordmark is outlines made ONCE
from the font (`scripts/make_wordmark.py`, how to get the font is in it; the app ships no font for
them), each a `<symbol id="m">` drawn with `<use href="brand/wordmark.svg#m">` so the letters take the
look's ink (`currentColor`; readable in night looks) while the spark stays red. Inside the app
the icon takes the look's colours (Build 32, the maintainer asked): `ui/brand/icon-in.svg` holds icon-small (`#s`) and
icon-mid (`#m`) as symbols, numbers rounded, filled by `--logo-tile`/`--logo-ink`/`--logo-spark` (skins.css;
the brand's cream/ink/red by default, each look's own otherwise), drawn inline (`<svg class="logo"><use>`: an
`<img>` can't take CSS); the scribble's spark (scribble.svg, the start-up drawing) takes `--logo-spark` too.
The OS icons (Windows, Android, the tab's) and make_icons.mjs's sources stay the brand's own files. The maintainer's rules (Oct 29): wherever the name shows in the app's own
screens it is the wordmark, set in the sentence like any word (`BRAND.word`, `.wm-in`, 1.3em tall),
never the name in plain letters (only where pictures can't go: window title, Android's label, tooltips,
screen-reader names); the icon with the name: UNDER it where it stacks, BESIDE it where a row has room
(the phone's menu `.brand-mark`); the welcome screen: the big icon (112px) on top, then "Welcome to
<wordmark>"; About: "About <wordmark>". `dom.js` `BRAND`/`ICON.logo`/`ICON.brand`. App icons: `node scripts/make_icons.mjs` renders src-tauri/icons (icon.ico 16–256
with PNGs inside, the PNGs) and the Android launcher set (legacy square/round 48dp, the adaptive
icon's foreground 108dp with the drawing inside the 66dp safe circle, background colour #F4EEE3) from
ui/brand; the journal widget's header shows `android/res/drawable/widget_logo.xml` (the small icon as
a vector). Tested by t16_brand.
The logo in use (Build 32, tested by t16_logo): start-up: `index.html` `#splash` (the scribble inline,
rounded to whole units, + the spark; app.css `#splash`, CSS only: the line draws in 0.45 s, the spark
pops at the end) covers the window on the brand's cream in every look while the app opens, takes no clicks, fades
when the first page is drawn (`App.unsplash`, end of `draw`; never waited for, never again), goes by
itself after 12 s; still with reduced motion.
The spark as a small mark (sparingly; colour token `--spark`, default #FF4B2B, in skins.css; the shape
`--spark-mask` + `.spark-mark` in app.css): a page's favourite button is the spark (`ICON.fav`, `.icon-btn.fav`:
an outline, filled red when on), today in the date picker (bold, a spark at the cell's corner, no ring),
`html.has-update` (set by `checkUpdate`) puts one on the sidebar's Settings, the About tab and the phone's
menu button, and "Opened in your browser. Thank you!" after Send feedback starts with one.
Saved: `App.saved` → `sparkSaved(o)` moves ONE `.saved-mark` (zero width and height, so nothing moves)
into the saved page's `.page-title` (a day's date in the Journals list) and replays its 0.6 s fade
(`saved-spark`; `saved-still` with reduced motion).
Slow waits: `BRAND.wait(words)` / `BRAND.spin` (dom.js; app.css `.spin`): two `<use>` of brand/scribble.svg
(its path has `pathLength="1"`; dash properties inherit into `<use>`), a faint copy under one that
draws and undraws in 1.6 s; still with reduced motion. An outer svg showing that symbol uses
`viewBox="0 0 720 680"` (the symbol's own viewBox does the rest). Used by: unlinked references,
History's list, Check this folder, `useVault` (opening a folder), the update box's busy stages, the
first search when slow (>250 ms; `App.searched`).
The phone's "+" (`#addnote`) is `ICON.addNote`: two pen strokes (round ends) in `--fab-ink` (default now the
ink) and a red spark (`.fab-spark`, `--spark`) at its upper tip.
The Windows capture box's strip starts with the app's icon, 16 px (`Canvas::logo` in outline_core::capture_box:
the cream tile with a faint edge, `LOGO_LINE` = icon-small.svg's line sampled to 35 points drawn as round-ended
lines, the spark as sqrt|x|+sqrt|y| curves; tested by core/tests/capture_box.rs `the_logo_is_drawn_in_its_square`);
its words start after it (`left` = 38 px).
Calm's accent (Build 32, the maintainer asked: keep it green but warmer, to sit with the brand) is a sage-green
`#2F6E52` with cream-green tints and a faintly warm page (`[data-skin="calm"], [data-skin="calmplain"]`). Calm plain has its own slate teal since Build 51 (below). The
fallbacks when no look was saved yet are thinky's, not Calm's (Build 33, below). The thinky look's in-app icon is an ink tile with cream lines (a cream tile melted into its
light page).
The installer and the rename: Tauri's NSIS installer keys its folder (`%LOCALAPPDATA%\thinky`), its
Apps & features entry and shortcuts on productName, so `src-tauri/windows/hooks.nsh` `LO_MIGRATE`
(PREINSTALL) finds the old "Lean Outliner" entry, waits until that program isn't open (asks when
installing by hand), runs its uninstaller in place as an update (`/S /UPDATE _?=<dir>`, waited for;
it keeps the Run value and data), removes its uninstall.exe, folder, Tauri's `Software\<maker>\Lean
Outliner` note and its Start-menu/desktop shortcuts; POSTINSTALL makes the thinky shortcuts it had
(an /UPDATE install makes none itself), points a taskbar pin, `leanoutliner://` and the shortcut key's
Run value at the new exe. Uninstalling also removes the leanoutliner:// key when it points there. The
app's data folders are named by the identifier, so the maintainer's notes folder, look, settings and key carry
over. CI's `rename-check` job installs the real Build 31 then this build (`/P /R /UPDATE`) and
checks all of it, then uninstalls (`makensis` isn't on the cloud workspace by default: `apt-get
install nsis` compiles a stub harness of the hooks, but only CI runs them).

## Priority: lean
Speed, efficiency and small size come first. Before adding anything that grows the app noticeably
(a library, bundled fonts/assets, extra startup work), warn the maintainer with the cost and get a yes first.
Prefer hand-written, small code over dependencies. Current size (Build 31, agreed Oct 27 with Inter): ~2.6 MB Windows installer, ~8.45 MB APK
(CI warns when a file grows >10% over `ci/baseline.json`; update the baseline only for agreed growth).

## How to change code (adapted from Ponytail, Nov 23, 2026)
- Reuse first: before writing anything new, search the code for an existing helper, component or pattern and use it the way the surrounding code does.
- Fix bugs at the root: before changing a function, find every place that calls it (grep), then fix the cause once in the shared code, not in each caller.
- Never cut, even to make code smaller: checks on input from outside (files, links, the notes folder), error handling that prevents lost notes, security, accessibility.
- Code that is moved or merged keeps its error handling and checks.
- A shortcut with a known limit gets a comment: `shortcut: <the limit>, <when to upgrade>`.
- Comments still explain what each line does, for a beginner reader (the maintainer's rule; it wins over any "fewer comments" advice).

## Branches (he asked, Nov 25, 2026)
- Once a branch is merged into main, delete it (on GitHub too), in the same session that merged it. "Merged" means all its changes are in main, also when they came in as a squash or a cherry-pick under other commit hashes: check by content (`git cherry`, or each changed file's version in main's history), not by "commits ahead".
- Never delete these, they are not work branches: `android-test-results` and `capture-box-shots` (the workflows force-push test results there), `play-assets` (the Play store listing pictures and texts, kept only there), and Dependabot's `dependabot/...` branches (deleting one closes its update pull request).
- A branch with changes that never reached main is kept until he says what to do with it.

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
never removed, `repo_own`), add/commit/push via the `git` program, a failed push is retried next
time; both refuse a folder inside the notes folder (`real_path` + `holds`: the real path also for a folder
not made yet, in any capitals on Windows/macOS) and a notes folder with no notes; logseq/.safety-* is left
out; `backup_now_at(root, …)` runs without the App (A2: the shell can let the App's lock go); ≥ 20 (or a tenth) gone →
warning; `find_in_backup`/`restore_from_backup` with create_new), dispatch `backup_now`/`backup_find`/
`backup_restore`; UI `App.backupNow`/`backupIfDue` (hourly check, day/week, localStorage `backup` per device),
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

## Shape
- Files this map doesn't walk through (each one's first lines say what it does; the rules are in its Build entry):
  ui `keys.js` (key helpers), `clash.js` (the clash screen), `attach.js` (Show attachments, Build 48), `chips.js`
  (filter buttons, Build 37), `ai.js`/`polish.js`/`ai-page.js` (the AI features, Builds 51–52), `version.js` (the version,
  Build 41), `build.js` (the build number, written by ci_version.py); core `ai.rs` (AI requests and answers),
  `app/backup.rs` (backups, Build 37), `app/older.rs` (where a picture was used before, Build 43); src-tauri `ai_key.rs`
  (AI keys in Credential Manager), `shell_rules.rs` (the shell's small decisions), `native_host.rs` (the extension's receiver).
- `core/` (Rust, `outline_core`): everything that understands notes.
  - `parse.rs` text → blocks/props/refs · `vault.rs` index (backlinks, tags, props, search, to-dos,
    unlinked refs, templates; duplicate names: first file owns the name, `take`/`promote`, except that the file named for a
    page wins over a copy that only claims it by `title::` ("Foo (1).md" sorts first; `misowned` →
    `app::give_names_back` after loading and after changes; `promote` prefers the named file: review R5, Nov 22); an alias
    counts as its page: `page_info`/`resolve` open the page, `all_pages` gives each page its
    `aliases` (not one that's a page of its own or another page's; `search_pages` the same), so the
    `[[`/`#` list (popups.js `Suggest.pages`) shows "SB → Sourdough Bread" and never "New page: SB",
    like the search box; tests: tests/vault.rs `aliases_count_as_the_page`, t16_alias; block
    references: `search_blocks`, a pass over the notes; `blocks_by_id` from `Vault::ids`, an index of
    `id::` kept by `upsert`/`unindex`, one id on two notes gives the first file's by path; `names_of`
    from `aliases_of`, the alias map turned round; `all_tags` from each page's `#tags`, read once a
    file version (`Page::hash_tags`); review A3, tests/vault_index.rs)
  - `search.rs` the Ctrl+K search's rules (tests in `tests/search.rs`): `fold` (small letters, Latin
    accents dropped by two tables; ui/search.js has the same), words in any order, page names (and
    `alias::`) forgive typos (`allowed_typos`: 0 under 5 letters, 1 from 5, 2 from 8; `prefix_distance`,
    swaps count 1, against the start of a word of the name), ranked by `NameRank` (as typed / starts
    with / together / any order / typos); notes need every word exactly (`note_score`: together first),
    then newer journal days, then pages A–Z; `note_excerpt` (whole lines around the words, ≤600 chars).
    `Vault::search`: ≤`SEARCH_PAGES` (10) pages (`search_pages`, also the `[[`/`#` list's, the
    `search_pages` command; t16_find), then notes up to the limit (40); the capture box's page list
    (`rank_pages`) and `((` (`search_blocks`: folded notes + `note_score`) use the same rules; a page found by its
    alias says so (`alias`), `marks` = where the words are in the name (chars). Each page keeps its
    notes' folded text (`Page::folded`, a OnceLock made by the first search after the file was read:
    nothing at start-up). Bench: `search_first_ms` (makes those), `search_ms`, `search_words_ms`,
    `search_typo_ms`; keep each keystroke well under 30 ms.
  - `doc.rs` editing model: split a file into bullets and join back; **untouched bullets are written
    back byte-for-byte** (tests in `tests/doc.rs`). Never weaken this.
  - `config.rs` + `edn.rs` read/edit `logseq/config.edn` in place (journals dir, date formats, comma
    props, favorites, workflow, quick capture, :shortcuts, :ref/default-open-blocks-level; favourites put
    in another order by `App::reorder_favorites` → `edn::reorder_items`: only the items' own texts
    move, so spaces, comments and `#_` forms between them stay byte for byte; tests in tests/features.rs
    `favourites_reorder_in_place` and the fuzz test) · `date.rs` date-fns-style format/parse
  - `task.rs` TODO/DOING/LATER/NOW…, priorities, SCHEDULED/DEADLINE, repeaters · `text.rs` link/tag
    pieces, rename (also inside `{{embed}}`/`{{query}}`, as the index reads links there; a new name ending in "." or ":"
    written `#[[x.]]`, as a `#tag` drops those at its end; Ponytail audit findings 2 and 10), unlinked mentions (macros
    left whole) · `parse::ends_tag` the one rule for where a `#tag` ends (the invisible space `clip::defuse` puts after
    a "#" ends it too: finding 8); the page's copy of that rule is render.js's one set (`TAG_CH`, `TAG_AT`, `tagEnd`,
    and `tagBody(name)` = `name` or `[[name]]`), used by `inline`, `pagesIn` (filter chips: `#v1.2` is "v1.2"), the #
    list (popups.js) and paste.js: never write another tag reader in ui/ · render.js `splitList` = parse.rs
    `split_list` (tags::/alias:: split only at commas outside `[[ ]]`, counted by depth like the core; `propsHtml`
    uses it: finding 9) · `merge.rs` three-way block merge for edits made elsewhere
  - `capture.rs` quick capture (Logseq templates; an empty `{url}` drops a joining "from"). Web addresses
    are neat Markdown links everywhere (Build 32, the maintainer asked): `md_link(url, title, site)` = "[Title ·
    Site](url)" (`clean_title` drops a "| Site" ending; the site's address, `host`, when its name isn't
    known), "[site](url)" with no title; `split_url` takes a bare address or a whole `[name](http…)`
    link, `as_link` makes a bare one neat, and a note with no other words is just the link (no dangling
    "from"). The Edge extension sends `title`/`site` and, with a selection, a text-fragment address
    (`#:~:text=first 4 words,last 4 words`, ≤8 words whole) that opens the page at it; the capture box is prefilled "words [Title · Site](url)"; Android asks the core for it (android_capture.rs
    `cmd: "share"` → `share_text`, `LeanCore.share`, off the screen's thread, the words put in only if nothing was typed;
    a shared page's subject + address → one link; audit finding 16, Nov 23, 2026: the phone's own Kotlin copy had fallen
    behind and is gone, so never write it again in Kotlin). Tests: tests/clip.rs, android_capture.rs.
  - `clip.rs` the browser extension's highlights (Build 32; tests in `tests/clip.rs`, in a real browser
    `t16_browser.mjs`): `file_clip` files a `Clip {url, title, site, highlights: [{text, link}]}` on the
    article's page: the page whose `source::` (page property) is this article (`normalize_url`: no `#`,
    no utm_/fbclid…, no www., http = https, no final "/"; `source_url` reads a link's address), else the
    page named like it (`page_name`: cleaned title) unless it has another article's `source::`, else
    "Title (Site)", "(Site) (2)"…. A new page: `tags:: [[quick capture]]`, `source:: [Title · Site](url)`
    (the maintainer files quick captures this way), a blank line. Highlights go under the top-level `[[<journal
    title>]]` bullet (made at the end; the same day's batch joins it), each `highlight_note`: `guard`ed
    words (a line that would start a note, property, ``` or #+ box gets a zero-width space in front;
    ≤1 empty line) + ` [↗](text-fragment link)`; a passage the page has anywhere (words, link ignored)
    is skipped. Written via split_doc/join_doc (the maintainer's bullets byte for byte, BOM kept) with
    `write_atomic_checked` (Expect::Bytes / Missing, 3 tries). Messages (`answer`, `serve`, `read_message`
    / `message_bytes`: 4-byte native-endian length + JSON, ≤8 MB): `hello`, `clip`, `journal` (the usual
    quick capture with a neat link to the passage), `articles` (every article with a page), `kept` (a page's kept passages); always `{ok, …}` or `{ok: false, error}`.
    `HOST_NAME` com.srikanth.leanoutliner; the extensions answered (`EXTENSION_IDS`, `is_our_origin`, the
    host manifest's allowed_origins): `EXTENSION_ID` fjgdgmpheeihnlbpmbajkmoapjfieggg (unpacked; fixed by
    the public `key` in browser/manifest.json, whose private key was thrown away), and since Build 35 the
    store copies, `EDGE_STORE_ID` cpdmmmcipjfebaemgdnbamipolboaokn (Edge Add-ons) and `CHROME_STORE_ID`
    ggainimehhgjmblabbjkiemfhhlhcgnk (Chrome Web Store; the same ids in scripts/extension_store.py); the store zip
    is browser/ without `key`, made and sent by CI since Build 59 ("Build & test", the stores).
  - `log.rs`
    problems log (`<cache>/problems.log`) · `app.rs` `App` + `dispatch(cmd, args)` = the whole API
  - `app/pictures.rs` (child of app.rs, uses its private parts): "Check this folder" lists pictures in
    `assets/` that no text file mentions (index texts in memory + whiteboards, config.edn, custom.css/js,
    the bin's pages, notes outside pages/journals; not `logseq/bak`): file name in any case, URL-decoded,
    one pass per text; Logseq PDF-highlight pictures count via their note id; a text that can't be read →
    none listed. Pictures changed in the last 3 days (the newer of change time and creation time on this
    disk, where known) are only counted (`recent`), never listed or moved: a picture can arrive before
    its note. `bin_pictures` checks each again (disk as now) and moves it to `logseq/.recycle`, named by
    its exact path (`bin_name`: "%"→"%25", "/"→"%2F", `assets%2Fsub%2Fx.png`; a name the bin has gets
    "%~2"… before the extension, which the encoding never makes) with its file time set to the move
    time; `recycled`/`restore` (in app.rs) list and put back pictures (`from_bin_name`: exactly there, the folder made
    again if gone; never over a picture; `restore` returns its path, so the message names the folder).
    Nothing reads the older `assets_x.png` naming (never released).
    `picture_check_at`/`bin_pictures_at(now)`/`check_vault_at` (app.rs) for tests and the bench (their pictures
    are new); the dev server takes `X-Test-Now: <secs>` on `check`/`bin_pictures` for UI tests.
  - `app/safety.rs`: safety copies, kept IN the notes folder since Build 32 (the maintainer asked, Oct 28: Google
    Drive keeps them in the cloud; ~100 MB agreed): `logseq/.safety-<device>/<id>.copy`. Dot folders:
    Logseq 0.10 skips every path with a part starting with "." (desktop `ignored-path?`, its watcher,
    the phone's readdir) and reads no `.copy` file; the app's index, watcher (`.md` only) and picture
    check skip them too; `<device>` = "computer-1a2b3c4d" /
    "phone-…" (`device`: kind + 8 random hex, made once, `<data>/safety-device.txt`); a folder per
    device right in `logseq/` (not a shared `.safety/` with one inside per device: two devices making
    one folder before either synced leave Google Drive with two folders of that name, and a sync app
    may then see only one), so the laptop and the phone never make, write, trim or delete the same
    folder or file; both list and read both (`places`,
    `all_copies`; `CopyInfo.kind/mine`, History's `Version.made`; the UI says "this computer", "your
    phone", "another computer": `madeBy` in history.js). ONE file per copy (Drive syncs few files much
    faster than many): line 1 = its list as JSON (v 2: path, mtime_ns, size, before, `at` = [offset
    after line 1, length]; skipped with why), then the texts byte for byte (`bundle`/`read_copy`,
    which leaves out a copy whose texts don't all lie inside the file: damaged or half-synced). Written
    with `write_atomic_checked(Expect::Missing)` (temp file, rename; "-2"… if the name is taken).
    On `open` (never `--check`), in the background, notes whose files changed in the last 3 days; none
    if nothing changed since this device's newest; this device keeps of its own: newest 15 + the newest
    of each of the last 7 (UTC) days + every other copy of those 7 days holding earlier texts, trimmed
    to just those (`trim`: rewritten whole, renamed over; those texts ≤ 25 MB together); all copies in
    the notes folder together (both devices') ≤ ~100 MB of texts (`cap_all`: only this device's are
    trimmed or deleted, the oldest first, their notes as they were before the last 7 days' earlier
    texts; never its newest copy, nor its newest copy of notes; another device's are never touched; a
    device no longer used keeps its last copies until removed by hand; `run_within(cap)` for tests);
    ≤500 notes / 25 MB each. Never through a link or junction: `real_chain` (each folder from the
    notes folder down a real folder, made where missing) and `real_dir`/real files when listing.
    A notes folder that can't be written (`logseq/.safety-<device>` not a real folder, read-only, a write
    failing) keeps them on this device as before, `<data>/safety-copies/vault-<hash>/<id>.copy` (ids
    "local/<id>"; all notes folders' local ones ≤ ~100 MB; the problems log says so once per run; none
    if `<data>` is inside the notes folder); `move_local` (at each open, before the new copy) moves
    those, and the copies older versions kept there (a folder each: list.json + files +
    `.before/<n>/`), into the notes folder: written, read back and compared, only then removed here
    (one there already, the same, counts as moved); a damaged one stays, with a problems-log line;
    while the notes folder can't be written the old folders become one file each where they are.
    Also earlier texts ("before" entries numbered 1, 2… per copy):
    `App::replaced` holds every text that changes made elsewhere replaced or removed (several per note;
    ≤500 / 25 MB): at start-up from the index cache (files changed while closed), while open from
    `apply_changes`; `write_cache` first writes them into a copy of their own (`keep_replaced`, while
    the app waits, so `quick`: only its own folder's trimming, not `cap_all`, which reads the other
    device's copies that Google Drive may first have to fetch; the next background copy does it; if that
    copy can't be made, the cache isn't written: the one on disk still has them, tried again next
    time; the same when a copy is being made in the background just then: `keep_replaced`, held with the
    app, waits at most a second for the copies' lock, then defers, review A2, tests/safety_defer.rs;
    `start_safety_copy` at opening still waits), so an old text is always in the cache or in a copy (`check_vault` never writes the cache).
    At start-up `load` leaves the cache unwritten when there are earlier texts; `start_safety_copy`
    keeps them right away, then writes the cache, then moves local copies and makes the copy of recent
    notes in the background. `<data>` = `set_data_dir` (Tauri `app_local_data_dir`: Windows `%LOCALAPPDATA%\com.srikanth.leanoutliner`, Android
    `/data/user/0/com.srikanth.leanoutliner`; dev server `$LEAN_DATA_DIR` or `<temp>/lean-outliner-dev-data`).
    Settings → Safety copies: list (both devices', "12 notes · your phone"), a copy's notes ("<page> —
    before a change made elsewhere" for an earlier text), a note's text, "Put this version back"
    (`before`: 0 or the earlier text's number on safety_note/safety_restore; ids "<device>/<id>",
    `split_ref`). Settings → Safety → "Deleted pages and pictures": pages (newest 50) and
    a "Pictures" section (all, newest move first, "Put back").
  - `app/history.rs`: a page's History (⋯ → History…, `ui/history.js`). Versions: its backup folder
    `logseq/bak/<file without .md>/` (Logseq's `<UTC>.<Desktop|android|ios>.md`, the app's `<UTC>.md`/
    `-2.md` from `backup`, which returns its path; dated by name, else file time; only plain files right
    in it, the folder really inside the notes folder) and the safety copies, both devices' (`copies_of`:
    as copied, dated by the copy; "before" texts by their own time; read from its span of the copy's
    file, `read_span`; `made` = which device). Newest first (≤100); the current text and a
    run of the same text (keeps the newest) left out; each says how it differs now (`merge::lcs` by
    note: more/fewer/changed, properties). Named "bak:<file>" / "copy:<device>/<id>:<n>": only names the listing
    gives are read. `history_keep` keeps the current text in logseq/bak (refused for non-UTF-8), then
    the editor saves the version (`Outline.putBack`: one Undo step, base_hash: merged or the clash screen).
  - `link.rs` `leanoutliner://` links: page, note (a capture link is read but ignored since Build 34),
    and `is_app_page`, the window's navigation guard (below, "Pages"; tests in `tests/pages.rs`)
  - `start.rs` starting from scratch (tests in `tests/start.rs`): `new_folder` (the picker's "New
    folder": `folder_name_problem` refuses empty, `.`/`..`, `/\:*?"<>|`, a leading or ending dot,
    Windows' reserved names in any capitals; `create_dir`, never over a folder or file of that name in
    any capitals) and `start_notes` (a new notes folder: `pages/`, `journals/`, `logseq/config.edn` in
    Logseq's shape with 0.10's default date formats "MMM do, yyyy" / "yyyy_MM_dd" and `:todo`; with
    `demo`, the tour's 4 pages ("Start here" first, a favourite; a heading per topic, lines starting
    **Computer:**/**Phone:** where they differ; every instruction is the app's real behaviour: when a key,
    button, gesture or menu changes, change `DEMO` too) and today's journal note pointing at
    it). Refused in or inside a notes folder (`notes_folder_of`) or with a file named pages/journals/
    logseq in the way (checked before anything is made); files `create_new`, so nothing there is ever
    written over. `list_dir` (app.rs) also says `files` (how many) and `inside` (the notes folder above).
  - `update.rs` one-click update rules (tests in `tests/update.rs`): "build-N" → download address,
    the exact signed text (`thinky-update-2\n<file>\n<version>\nbuild <N>\n<sha256>\n` in `thinky-update.sig`,
    `UPDATE_SIG_FILE`; the old `lean-outliner-update\n…` text in `thinky-setup.exe.sig`/`LeanOutliner-setup.exe.sig` is still made for Build 40 and older;
    JSON file/version/sha256/sig = base64 r‖s), version checks
- `src-tauri/` Tauri 2 shell: one command `call(cmd, args)` → `dispatch`; `vault://` protocol for
  pictures; `watch.rs` file-change notices (ReadDirectoryChangesW / inotify) → `lean-files` event;
  closing waits for saves (`lean-close`); `android_capture.rs` the Android pop-up's way into the core
  (JNI, see "Android extras"); `win.rs` Windows link/shortcut/clipboard/clock; `links.rs`
  page and note links handed to the open app (below, "Pages");
  `capture_box/` the native Windows capture box and `hotkey.rs` its shortcut key's helper (below).
  `native_host.rs` the browser extension's receiver (Build 32): Edge starts the exe with
  `chrome-extension://<id>/` as its first argument (main.rs, first, before Tauri) → `clip::serve` on
  stdin/stdout with the last notes folder (`LEAN_CLIP_VAULT` overrides it, for tests), then exits;
  nothing stays running. `setup` (Settings → Capture → "Highlights from your browser" → Set up, commands
  `browser_setup`/`browser_status`; Windows only, the files are `include_bytes!` on Windows only):
  browser/ → `%LOCALAPPDATA%\com.srikanth.leanoutliner\browser-extension\` (Explorer shows it, for
  Edge's "Load unpacked"), `native-host.json` beside it (`clip::host_manifest`: this exe, only our
  extensions' ids), its path as the default value of `HKCU\Software\Microsoft\Edge\NativeMessagingHosts\
  com.srikanth.leanoutliner` (and Chrome's); files written only when they differ. Once set up, each
  start (`refresh`, a thread) brings files and manifest up to date (Edge reloads an unpacked
  extension's files when it restarts). Uninstalling (hooks.nsh) removes both registry keys.
  `--check <vault> <out.json>` = read-only health check; `--capture-box`, `leanoutliner://`;
  `--hotkey` (the helper; handled first in main.rs, before anything of Tauri);
  `--verify-update <installer> <sig> <N>` (exit 0 = would accept it as build N; CI runs it).
  `update.rs` one-click updates on Windows, no updater plugin (+1 MB): only the installed app
  (`uninstall.exe` beside the exe; the portable copy gets the downloads page) and only with the public
  key built in (`option_env!("LEAN_UPDATE_KEY")`, base64 X‖Y, set by CI). Windows' own curl.exe (full
  path, https only) downloads build N's installer + .sig into `<cache>/update` (addresses made from the
  number; nothing from the page is a URL or path); CNG (bcrypt.dll, hand-declared like win.rs) checks
  SHA-256 + ECDSA P-256 against the key and that it's build N and newer; `update_install` persists,
  checks again through a handle held open (FILE_SHARE_READ: nothing can change or swap the file) until
  ShellExecute has started it with `/P /R /UPDATE` (passive, restart, no new desktop shortcut), and
  exits. Not while another copy of the program runs (Toolhelp32 by exe name, not our pid: another
  window, the capture box; the shortcut key's helper doesn't count, `hotkey::helper_pids`, and
  `update_install` asks it to quit first, `hotkey::stop`; if the install doesn't start it's started
  again): the installer's Restart Manager would close it without saving. curl gets
  `-q` first (no .curlrc). A failed check deletes the download. `tidy` removes an old one at start (>10 min).
  No Windows title bar (`decorations: false`): the UI draws its own. `#histbar` (wide windows: across
  the whole window, above the sidebar: the logo, the sidebar's button, Search (`.hb-app`), Home,
  back/forward, Go to date, the tabs, drag area, minimise/maximise/close), the sidebar's `.brand` strip
  (narrow windows' drawer only) and `#topbar` (narrow windows) get `data-tauri-drag-region` (the strip's
  buttons sit level, checked by t7_layout) and the window buttons only in the desktop app (`window.__TAURI__.window`,
  permissions in `capabilities/default.json`); never on Android (the drag call doesn't exist there).
  The capture box ("Add to journal", a launcher-style box like Spotlight): on Windows a native Win32
  window, `src-tauri/src/capture_box/` (Win32 declared by hand in `ffi.rs`, the one place for the whole app: win.rs, hotkey.rs, update.rs, ai_key.rs, links.rs and watch.rs import from it rather than declare a function again, audit finding 18; no web engine, so it shows
  at once with the app closed), made straight from `main` for `--capture-box [words]`
  (`open_box`; `--capture`, a note added with no window, went in Build 34: nothing used it); if that window can't be made (or not on Windows), the reason
  and the words handed to it go to the problems log and the app opens instead (no web box since
  Build 32). Its rules
  are platform-free in `outline_core::capture_box`, tested in core/tests/capture_box.rs: pre-fill (a
  link's words, else the clipboard's, selected), Enter adds (ignored in its first half-second: an Enter
  meant for another window; once while adding), Shift+Enter new line, Esc / × / Alt+F4 close (not while
  adding), clicking elsewhere closes it when nothing new is in it (empty, or the clipboard's text
  untouched; text from a web page stays; while a mouse button is held it waits, so files can be dragged
  in), sizes (`layout`: 640×98 for one line, grows to 6 lines then scrolls), the page list's order
  (`rank_pages`: Ctrl+K's `match_name`), smooth shapes (`Canvas`). Native look: built like Tauri's frameless windows
  (WS_CAPTION with the frame trimmed in WM_NCCALCSIZE, `insets`) so Windows 11 draws the rounded
  corners, shadow and thin border; on top, not in the taskbar (a hidden owner window); per-monitor DPI;
  colours from `<cache>/look.txt`, which the app writes from the CSS tokens when the look changes
  (`save_look` command, `lookColors` in app.js; thinky's colours if missing, Build 33); Segoe UI Variable/Segoe UI;
  Windows' own EDIT controls (IME, clipboard, right-click menu, screen readers; Ctrl shortcuts never
  fire with AltGr). The "+" button (or Alt+↓ / Ctrl+Space) opens a native menu: Picture or file…
  (GetOpenFileNameW; also Ctrl+V of a picture or of files, and dropping files): linked at once under
  the name it will get (`app::asset_file_name`, Logseq's, its own extension or none; `asset_markdown`),
  but copied into assets/ only when the note is added (`save_asset_file_at`, never over a file;
  `swap_all` fixes a link whose name was taken meanwhile), so a box closed without adding leaves
  nothing; a pasted bitmap becomes PNG (GDI+) on a helper thread ("Copying…"; Enter waits for it).
  To-do (TODO, or LATER with `:preferred-workflow :now`; a mark left of the text). Add to another
  page…: when the box opens, a helper thread opens the notes folder read-only with the app's own code
  (`App::open_read_only`: the index cache is read, only changed files re-read, the cache never
  written; a config.edn that's there but can't be read stops it, never guessed; `--check` uses it
  too, and the app itself, below), so the list (`App::page_list`,
  recently changed first, "Loading pages…" until then, a plain problem if it fails, and then no other
  page can be picked; review L5, Build 61: before the folder is open the list the app kept is shown,
  `app::saved_page_list`, `<cache>/pages-<hash>.json`, written only by the app itself with the index
  cache and at start when missing, never by an open only to read; only a first list, replaced by the
  folder's own, never used to decide where a note goes; adding to a page picked before the folder is
  open waits for it, up to 30 s, `with_vault`) and what's typed (`App::page_target`: title:: names, aliases, the first of two
  files with one name, a journal date → "Journal: …", a new page's file as the editor gives it
  (`Vault::free_rel`, below), names no file can have refused) are exactly the app's;
  `App::capture_to_page` re-reads changes and resolves the page again right before adding, writes a
  new page only where no file is (`Expect::Missing`, else it looks again), and is done the moment the
  note is written. The usual place: `capture::capture_to_usual`, also the browser
  button; today's journal needs only the settings, the quick capture page is found as everywhere
  (the notes folder opened read-only, then `App::capture_to_page`). Both add with
  `capture::append_note`: the file is read again and the new text written only if nobody saved it
  meanwhile (`app::write_atomic_checked`, its own temp name `.<file>.<pid>-<n>.tmp`, a refused rename
  retried ~0.5 s; the first save into a folder in a run removes such temp files over a day old),
  else redone (3 tries, then it says so and keeps the text). Pressing the shortcut again finds the
  open box (window class + title) and brings it forward, handing it any words it was given (WM_COPYDATA,
  `pack_words` with the time sent: words arriving after the sender stopped waiting are dropped;
  `Rules::more_words`) and starting the Enter guard again (`Rules::ready`, also when it's in front,
  and for Enter in the page list), so an Enter meant for another window can't add the note; a box that's adding or closing says no and a new one opens.
  `default_place` says where the note goes; `last_vault_or_why` says why not. Known
  limit: Narrator can't reach the drawn "+" and × or read the bottom strip's messages (the text boxes
  and the menu are Windows' own and work). `--capture-box-selftest <dir>`: CI's check (below).
  Its shortcut key (Settings → Capture, e.g. Ctrl+Shift+L): `src-tauri/src/hotkey.rs`. Windows' own
  way (a Start-menu shortcut with a Hotkey) took ~3.1 s on a typical laptop (Explorer asks every window if
  the key is theirs and waits ~3 s for one that hangs; our exe starts in 22–121 ms), so the installed
  copy has a tiny helper (the maintainer agreed to its cost): `lean-outliner.exe --hotkey`, started with Windows
  (HKCU\…\CurrentVersion\Run, value "Lean Outliner shortcut key" = `"<exe>" --hotkey`). It reads
  `<cache>/hotkey.txt` (`outline_core::hotkey`'s spelling "Ctrl+Alt+Shift+K", tested in
  core/tests/hotkey.rs; empty = off; a sign that isn't a letter/digit/F-key/named key is found with
  VkKeyScanW), RegisterHotKey (MOD_NOREPEAT, no window: it comes to the thread) and on WM_HOTKEY
  starts `<exe> --capture-box` (CreateProcessW suspended, AllowSetForegroundWindow, resumed; no
  handles inherited, cwd = system32, out of the job when allowed). No timers, no polling (it sleeps in
  GetMessage), no Tauri/WebView2, EmptyWorkingSet after start and after each box (CI, Oct 27: 52 KB
  in RAM, 1.5 MB private, 0 CPU while waiting, 26 system DLLs, none webview; the box on screen 40–120
  ms after the key; Explorer does hold an old .lnk's key, and lets go ~0.5 s after the .lnk is
  removed: moving it took 550 ms). One at a time:
  starts take turns (mutex `Local\LeanOutlinerHotkeyStart`); a new one takes its key first (an old one
  holding the same key is asked to quit first), then asks the others that hold a key to quit
  (WM_CLOSE to the message-only window, class `LeanOutlinerHotkey`, title "Lean Outliner shortcut
  key: <key>", which is how the app knows the running key, `running()`). The window is made first
  thing, titled "Lean Outliner shortcut key (starting)" until the key is held, so a helper still
  starting is known too (`helper_pids`; update.rs's other-copies check also looks once more 300 ms
  later if it saw any, for the milliseconds before the window) and quits at once when asked
  (PeekMessage for WM_CLOSE while it tries for the key). A key it can't get within 4 s (Explorer
  letting go) → the problems log and `<cache>/hotkey-status.txt` (`why` in the maintainer's words; removed once a
  helper holds the key), exit 3 (4: a key Windows can't use). The app's side (`set`, Settings'
  Save/Remove; it returns the key as saved; `get_shortcut` = `hotkey::state()`: `{key, helper, running,
  starting (the app handing it over, or a helper still starting), fallback (the old .lnk still
  answers it), why}`; Settings shows a `.banner.key-state` line when it isn't running, "is starting…"
  re-asked each second, else why and Try again = Save of the same key): `turn_on` saves the key,
  sets Run, starts a helper and waits for its answer (its window with the key, or its exit code; ≤15 s), then
  removes the old Start-menu shortcut `Lean Outliner capture.lnk` (the maintainer doesn't want it any more). With
  the same key as that shortcut (Explorer holds it) the shortcut is removed first (SHChangeNotify) and,
  if the helper can't take the key, put back byte for byte, with hotkey.txt, Run and the old helper as
  they were. `turn_off`: hotkey.txt "", Run removed, helper asked to quit, shortcut removed. App start
  (`at_start`, installed copy only, a thread): `ensure` — no hotkey.txt yet (first start after the
  update) → the shortcut's key (read from the .lnk header, `outline_core::hotkey::lnk_key`) moves to
  the helper; otherwise the helper must run with the saved key (else `turn_on` again) and Run point at
  this exe. The portable copy keeps the old way (`win::set_capture_shortcut`, the .lnk with a Hotkey
  via WScript.Shell; its exe can move, which Run wouldn't follow). The installer/uninstaller stop the
  helper too (`src-tauri/windows/hooks.nsh`, Tauri's NSIS `installerHooks`: before Tauri's own
  "is the app running" check); uninstalling (not an update's) also removes the Run value and the .lnk.
  Wide windows scroll the pane only (`#main`, and `#main2` on the right; under `#histbar`, so the scroll
  bar starts below the strip); narrow windows/phones scroll the whole page. Keyboard scrolling of the
  active pane: `App.focusForScroll` (makes it focusable only then: always focusable, grabbing its scroll
  bar would pull the focus out of the block being edited). `noteTop`/`restoreTop` keep the reading
  position across the 860px switch. `App.draw(pane)` lets only the newest of quick successive moves in
  a pane finish (`pane.seq`); views check `view.isConnected` / `list.isConnected` after each await
  before adding outlines (to `paneOf(view).outlines`).
  CSP in `tauri.conf.json`: no inline scripts (hence `ui/boot.js`), images from vault/https (never
  `http:`). A navigation guard (lib.rs, `link::is_app_page`) keeps the window on the app's own page on
  every system, which also keeps Android's `LeanAndroid` bridge to the app's page.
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
  the page menu on phones; searches the notes' file text minus what isn't shown as typed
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
    goes to 0 at once and the sidebar slides off by a CSS transform (`html.sliding`, 200 ms, app.css's
    cubic-bezier(.2, .7, .3, 1), close to `SLIDE_EASE`'s (.2, .8, .2, 1)); `App.slide` slides what moved (each side's `.view`, the find bar, the right
    side's strip buttons) from where it was by WAAPI transforms (FLIP): one layout, no layout per frame,
    so 3,000-note pages slide smoothly; none with reduced motion or in narrow windows. A hidden sidebar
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
- Outline drawing (app.css): each level steps in by `--ind` (= the look's `--indent`, 24px, Plain 29px
  like Logseq; 20 on narrow screens). Pale lines
  (`--guide`) only: `.blk::before` draws the lines of the levels above through a row, `.blk::after` a
  note's own line (when its children show). A line leaves room by the dots (the maintainer asked, Build 32): it starts
  `--guide-gap` (8px) under the parent's dot, the same when its words wrap onto more lines or it's a
  heading (round 2: not under its last line) and stops at its last note's words (`--guide-end` above the end of that row):
  `editor.js` `blockEl` sets `--e` on the last row of a branch (the depth of the next shown row; the
  levels from `--e` to `--d` end there, a second, shorter background layer); `showThread` (the line
  under the mouse) reads the same tokens. t16_looks measures the gaps in the drawn pixels. Phones and
  narrow windows: even sides, the outline reaches out `6.5px + --bullet-w / 2` on the right, so the
  words end as far from the right edge as the dots start from the left in every look (a note with an
  arrow keeps its words 18px + that short of it). Nothing sits on a line: the fold
  arrow is left of the dot on a laptop (hover), at the right end of the first line on phones and narrow
  windows. `--bul-h` = height of the first line (headings: `editor.viewEl` sets `--hf`; `--h-grow` 0 in
  looks with a fixed line height). No `:has()` in per-block rules (it slowed 3,000-block pages).
  `--bc-pad-y` (3px; Plain 2px) = the room above and below each
  note's words; with `--lh`/`--line-box` (1.5; Paper 1.65) a one-line note is 29.3px
  (Plain = Logseq: 16px words, 24px lines, 28px; Paper 34px, its own rhythm; Build 29 tightened them all
  from 34.8px). A folded note's dot is ringed in `--bullet-ring`. Dots on a laptop: hovering one shows
  a soft round patch (`--bullet-hover-bg` = the ring's colour, `--bullet-hover-size`,
  a `::before` made only while hovered) and scales it 1.2 (no animation with reduced motion; not on
  touch, not number lists). Done/cancelled to-dos: words at `--done-fade` of their colour (links too),
  line-through in that same colour (`--done-line`, currentcolor), as Logseq; a heading gets it too, the
  properties box doesn't (inline-block). Properties (`.props`, a note's and a page's): a pale rounded
  box, one `.prop` per line, tokens `--props-bg/-border/-radius/-pad/-gap/-size/-key-*/-val-ink`
  (Paper: a dashed pencilled box). The hand cursor: one `:where(...)` rule (zero weight) in app.css
  ("the hand") for links, buttons, tabs, selects, choices; a note's words keep the text cursor, the
  window buttons the arrow. Sidebar: the pages under Favourites/Recent step in 21px from their headings. Page properties sit in `.page-head` under the title; a page without any shows nothing
  there (the maintainer wanted it minimal): the ⋯ menu's "Add properties" opens the box (`renderPageProps` sets
  `box.edit`/`box.has`, `pageMenu` reads them). Properties written as the page's first note (only
  `key::` lines: Logseq's way, `parse.rs` takes them as the page's) show in that note, not again under
  the title. Journal days: `.day-head` (a small faint weekday above the date; no icon; in the Journals list a
  fold arrow, `.day-fold`). Journals list
  days are `.sheet.day` (the maintainer asked for room, like Logseq; roomier again Build 32): its padding + 30px above,
  + 32px below (18/20 on phones), `.day-body` 28px under the date (20), a day's references 36px under its
  notes (28), `--day-gap` between days (64px; Calm 32px, the maintainer found its gap too big, round 2; on phones at
  most `--day-gap-phone`, 40px, Calm 22px; Plain 20px = the hairline's space below it, the same as above,
  ~48px each on a laptop: kept over Logseq's 48px above and 24px below, t8_phone and t16_refs check it),
  and a least height, 250px (today 400; phones 200/300; Logseq: 250/500), so short days don't crowd
  together. A day with no notes yet (`daySheet`: one empty note; often a day only other pages link to):
  `.day-body.blank`, 140px (116 on phones) under its empty note ("Click to write…", "Tap to write…" with
  `pointer: coarse`, editor.js `viewEl`), a click there edits that note, so it's plain nothing is written and
  its references sit well below. Dates are page-title size on a laptop (`--title-size`), `clamp(26px, 8vw, 34px)` on
  phones (the longest, "September 30th, 2026", fits one line in most looks). No "On this day" (the maintainer
  removed it). Go to date: a calendar button after Back and Forward in each side's strip, sharing one spot with Home
  (Build 41: the calendar on today's journal, Home elsewhere, `.at-today`; `sideNav`; the right side's
  calendar hides in a two-sided window under 940px with the sidebar showing, else the window buttons get
  pushed off), and the same shared spot beside Search in the phone bar; g d opens it under the active side's. Sheet spacing: `--sheet-pad-top`/
  `--sheet-pad-bottom`/`--sheet-gap` (Plain: no cards, equal space around the hairline between days).
  Filter rows (`.chips`, `fitChips` in views.js) stay on one line, scrolling sideways only if they must.
  The phone bar (`#topbar`) has back/forward like `#histbar`; on the Journals list, already at today,
  Home's spot shows the calendar (Go to date) instead (`App.updateHome` sets `.at-today`, also while scrolling; since
  Build 41 the laptop strip's sides too), so the buttons beside it never move. The editing toolbar (icons for every button, Italics = `*…*` as
  Ctrl+I) keeps "close keyboard" (`.tb-pin`) at its end.
  Undo/Redo follow the page's changes in order across its outlines (the Journals list has one per
  day): `Outline.snap` → `App.stepped(o)`; `App.undo/redo(from)` take the newest step of an outline
  on the active side (keys, the phone bar), `App.unstep` when an outline undid one itself (a message's
  Undo, find's replace).
  Flashcards (reviewed elsewhere, e.g. in Anki through a Logseq plugin; no review mode here): `{{cloze X}}`
  shows X, marked (`.cloze`); find matches X, never `{{cloze`.
- Reading and writing (Build 18): `render.js` turns `#+BEGIN_NOTE…#+END_NOTE` (TIP, IMPORTANT, WARNING,
  CAUTION, PINNED) and `> [!KIND] title` quotes into `.callout` boxes (`--c-note`… colours in skins.css;
  `--callout-gap`/`--callout-pad` 0 in Paper so the words stay on its lines), other `>` lines and
  `#+BEGIN_QUOTE` into quotes, `#+BEGIN_SRC/EXAMPLE/QUERY` into code. A note starting with a box or quote
  gets `--lead` (editor.viewEl) so its dot moves down to the first line of words. A `#+BEGIN_` is a box
  only when its `#+END_` follows (`hasEnd`, also used by find); code fences inside a box stay code;
  VERSE keeps its spaces. Page icons: `icon::` (`PageEntry.icon`, `App.icon(name)`, `.pg-ic`; a save
  that touches `icon::` refreshes the names). Long pages: `.pins` (sticky, `Outline.pinParents`, called
  once a frame while scrolling by `App.pinSoon`; the row at the top is found by `rowAt`, a binary search
  over `Outline.divs`, the drawn rows by note, which also makes `blockDiv` a lookup) shows the parents
  of the note at the top; `#main`'s scroll-padding-top grows by the pinned rows (and `Outline.edit`
  sets it for the edited note's own parents first) so scrolling a note into view keeps it below them;
  hidden while typing on a phone. Phones: `Preview` takes a
  press and hold on a link (450ms; the click after it is swallowed, and so is the tap that closes it;
  "Open" button); a sideways swipe on a note's words moves it in/out a level (`Outline.shiftLevel`, no
  keyboard; cancelled when the finger drifts > 24px up or down or the page scrolls, or on touchcancel;
  the message offers Undo), a swipe in from the left edge (< `EDGE` = 48px) opens the menu, a swipe left
  closes it. Editing: `[` with words selected wraps them (twice = page link), a web address pasted over
  words makes `[words](address)` (not over an address, nor inside a link's `(…)`). The find keys give
  way to a note's own use of them (`:editor/highlight "ctrl+h"`).
- Pictures (Build 20): `render.js` `image()` wraps each in `.pic` (`data-md` = its link as written) and
  reads Logseq's size right after the link, `{:height 200, :width 300}` (Logseq writes it so: height
  first, ", ", whole pixels; it reads EDN, so any order, commas, decimals, one key): that width, own
  shape. Without one: at most `--pic-max-h` tall (app.css, 320px; 260 on phones). Editor: a corner handle
  `.pic-h` (hover on a laptop, always on touch; at most a third of the picture, so a small one still
  opens; none when read-only): `dragPicture` (pointer events), then `sizePicture` → `withPictureSize`
  through `setText` (Undo); double-click = no size. Touch: `touch-action: pan-y`, so an up-down swipe
  from a corner scrolls and a sideways drag resizes. Refused (with the reason) when the same picture is
  also written as code or as a property value in that note. `text.rs` `pieces()` keeps the size with
  its picture (never linked as words); the clash screen suggests the other copy when this device only
  changed a picture's size. The widget's `clean()` drops the size too.
- Linked references (Build 28, as Logseq shows them): `Vault::linked_refs` gives each referencing note
  with what's around it (`RefHit::with_context`): `parents` (the notes it sits under, first lines only:
  the faint path `.refpath` above it) and `kids` (its sub-notes, ≤ `REF_KIDS` = 50: over that, whole
  levels nearest it first; `more` = how many left out, "… N more" opens it zoomed in); a note already
  among an earlier one's sub-notes isn't listed again. Unlinked references and property matches stay one
  row each (no context fields in their JSON). UI: `App.refTree` (`groupsEl(…, {tree: true})`: a page's
  and a journal day's linked references; clicks `refClick`, one listener per list, a row or a path part
  goes to that note in its page): the reference row as in other lists, sub-notes `.kid` with the look's
  dot (`--d` = its column, `data-d` = levels below the reference), folded from
  `:ref/default-open-blocks-level` on (`Config::ref_open_level`, default 2: the note and its children
  open) or by their own `collapsed:: true`, with the outline's `.fold` arrow and ring (`--fold-x`). Rows are
  made only when they show (`drawRefs`), and a page's references are drawn after its notes, in ~12 ms
  slices (`fillRefs`): a page linked from hundreds of notes opens as fast as any (t5_long checks it). The
  hover preview shows only a count. A page shows "Linked references" only when there are some, and the
  folded "Unlinked references" only when `unlinked_any` finds a mention, asked after the page shows
  (`App.addUnlinked`, as for the Journals list's days; worst case = the bench's `day_unlinked_ms`).
  Each page's group folds from its heading (Build 29, above).
  How they look (Build 32, the maintainer asked: they read as one document; Calm's sat on the tinted page): each page's
  references (linked, unlinked, a day's) in a box of its own, `.refgrp`, sunken into the page like a well
  (tokens `--refgrp-bg/-border/-radius/-shadow/-line/-gap` per look: Calm a white well with a firm inner
  shade at the top and a light edge below (round 1's; the maintainer tried a softer one in round 2 and asked for this
  back, round 3); raised sheets' `--sheet-shadow` only blurred layers, no hard offset (round 2, the maintainer kept
  it), except Sticker/Sticker night's drawn ones); Plain/Plain night/teal Logseq's flat grey box; Paper a pencilled slip; Night a dark
  well), headed (`refGroup`) by its `icon::` emoji, or a small calendar (`.grp-day`) for a journal day,
  the name (16px, 600) and "N notes" (`.grp-n`); a faint line (`--refgrp-line`) between its notes. Linked references (a page's, and a
  day's in the Journals list) get `App.refTools(sec, groups, host, fill)`: from one page Fold all alone (he asked, Dec 1),
  from 2+ pages three small quiet icon buttons
  at the right end of the heading (`.sec-h.has-acts`: its words in `.sec-t` on the left, `.ref-acts` on the
  right; the maintainer asked, Oct 29 round 3, no row of tools): Filter (`.ref-f`; a click opens the filter box under the
  heading, `.ref-tools`, focused; again, or Esc in the empty box, closes it and empties it), Sort (`.ref-s`,
  Last changed ↔ Name, `data-sort`, its icon `ICON.sortChanged`/`sortName` and tooltip say the order now)
  and Fold all (`.ref-fa`, `ICON.foldAll`/`openAll` and the tooltip say which it does). Each `.ref-tbtn`
  has an aria-label and title; on phones 30px, 40px to a finger by `::after`, the heading no taller. Kept per page (`refPrefs`/`setRefPrefs`, localStorage
  `refTools` = [[page in small letters, open 0/1, sort]…], newest last, ≤200, a page back to closed + Last
  changed leaves it; never the words typed; t16_reftools). The filter box (every word, in the note, its
  sub-notes, its path or its page's name; capitals/accents ignored; the heading's count says "N of M
  match"; the words lit by a CSS highlight `ref-filter`, `litWords`, as `fillRefs` draws each reference),
  Sort (`sortRefs(groups, host)`, that page's or day's own: "changed" = `RefGroup.changed`,
  the page's file time that `App::page` adds from the times the app keeps (`files`), newest first; "name" =
  pages A to Z, then days newest first) and Fold all / Open all (`refFolds`, the session's; since Dec 9 also every
  level inside each reference, `refLevels`/`refShutSet`, kept for the session per page; Unlinked references have their own
  Fold all for their page groups, shown once the mentions are there; t43_dec12). Each change
  draws the list again with `fillRefs` (still a slice at a time). Phones: the filter box across (16px, 44px
  tall). Tested by t16_refs.
  The Journals list also shows past days with no notes that other pages link to (`App::journals` +
  `Vault::linked_journal_dates`, as Logseq; bench `journals_ms`; t9_journals).
- Note menu, moving notes by their dot (Build 28; editor.js `openMenu`/`menuPick`, popups.js `noteMenu`):
  Logseq's block menu from a right-click on a dot (on a selected one: for the selection), the context-menu
  key / Shift+F10, a phone's hold-and-let-go on a dot, or the phone toolbar's ⋯. Colours as Logseq writes
  them (`background-color:: yellow|red|pink|green|blue|purple|gray`; a pale tint, tokens `--hl-*`/`--hl-tint`;
  an old "#978626" as is), H1–H6 (`withHeading`, "#"s after a to-do word as the / menu does), auto heading
  (`heading:: true`, drawn one size below its level), Select, Cut / Delete (Undo message), Copy, Copy as text
  (no hidden properties), Numbered list (`logseq.order-list-type:: number`, drawn 1./a./I. by `listMarks`;
  Enter continues it, Enter on an empty one or Backspace at its start ends it; a note moved or added next to a
  numbered one joins it, `joinList`), Next to-do state, Expand/Collapse all. Properties go where Logseq puts
  them (`withProp`); these are hidden in the editing box (HIDE). Dragging (`pressDot`/`dropAt`/`dropNotes`,
  pointer events): mouse press-and-move; phone hold 450 ms (buzz), then move (a non-passive touchmove on each
  dot only, so scrolling elsewhere never waits for it). The line: the gap nearest the pointer, the level from
  how far right (at most a child of the note above, not into a folded one, never shallower than the note
  below); in its own place any level out = Shift+Tab repeated. Edges scroll (the side under the pointer);
  Esc cancels; one Undo step. Tested by t14_blockmenu (laptop) and t8_phone. Elsewhere: next item.
- Dragging notes anywhere (Build 30; editor.js `dropTarget`/`dropRows`/`dropAt(x, y, D)`, `ui/move.js`;
  t15_drag). The target under the pointer: these notes first (as above), else the outline whose `.sheet`
  is under it (another Journals day, the other side; its rows `dropRows`, once per drag; the level from
  its own left edge, a dot 9.5px in; anywhere on its sheet counts), else a `#favs`/`#recent` sidebar link
  (lit `.drop-to`: to the end of that page, level 0). The copy says where (`.dg-to` "→ Page"). Alt held
  (Logseq's way; mouse only, also pressed/let go mid-drag): `((id))` references there instead (`dropRefs`;
  a note without `id::` gets one, `withProp`), the notes stay (not faded, `.drag-ref`). The same page (its
  own sidebar link, or open on the other side with the same `docKey`): a move within it (`dropNotes` with
  that side's place: `t.B`/`t.end` are indices of the same doc). Another page: `move.js` `transfer`, in
  this order: (1) both pages `settle`d (typing saved the usual way; a clash or failed save: nothing
  moves); (2) into the other page (an empty page's empty note makes way; `raw` dropped, so the notes are
  written in its indent and line ends; `id::` kept), saved at once (`saveNow`: one try, `o.quiet` = no
  clash screen); (3) only then out of this page, saved at once. A step that can't be saved goes back to
  what its file has (`putBack`: an error → as before, a clash → `reload(true)`); if (3) fails, (2) is
  taken back (`unstep`; by words if a merge dropped its step); if even that fails the message says the
  notes are in both pages (never lost). Alt: the ids first, then the references. While it runs both
  outlines are `locked` (no edit, drag, undo; `reload` waits) and `app.moving` refuses a second one. A page
  not on screen (sidebar): its file read and saved with `base_hash` (`addToPage`/`takeFromPage`). Undo:
  a `Link` on both outlines' undo steps (`step.link`); `Outline.undo()`/`redo()` hand a linked step to
  `link.go`, which does both in the same safe order (the page getting the notes back first; `one(p)` =
  `undo(true)`/`redo(true)`, plain = this outline only) and keeps `App.steps`/`redoSteps` itself
  (`App.step`: `act(o)` true = handled). Never one page alone: a link whose page closed or was read again
  is `drop`ped (that step and older ones on its pages go, each would bring notes back or take them away in
  one page alone); a newer change on the other side: "First undo the newer changes in …". The message
  after a move has Undo (none when a merge with a change made elsewhere dropped the steps). Phones: hold a
  dot and drag it to another day in the Journals list (the same code; no sidebar or two sides there).
- Files from outside (Build 30; `ui/filedrop.js`, t15_drag; `app::save_dropped_file`, core/tests/dropped.rs):
  dropped on a note → copied into assets/ (Logseq's name, `save_asset_file`; one in assets/ already is
  linked where it is, spaces as %20) and linked under its words, a line each (`fileLink`: pictures
  `![name](…)`, files `[name.ext](…)`, as "Upload a file"); on the note being typed in: at the caret;
  on a page/day's sheet but not on a note: a new note at its end each; elsewhere: nothing copied, a
  message. Lit while over it (`.blk.file-over`, `.outline.file-end`). One Undo step. Windows app: Tauri's
  file drop stays on (the default), its `tauri://drag-enter/over/drop/leave` events (position in window
  pixels ÷ devicePixelRatio) and the `save_asset_path` command in src-tauri lib.rs (not in `dispatch`, so
  the dev server can't copy arbitrary paths; only paths of the window's last `WindowEvent::DragDrop`
  (`DROPPED`), so the page can't ask for any other file; folders, non-files, empty and >25 MB files
  refused, read with a limit). Browser/dev server and Android: HTML5 `dragover`/`drop` with File objects →
  `save_asset`; a file dropped anywhere is kept from opening in place of the app.
- Writing (Build 29, as Logseq 0.10.9; tested by t15_edit). `/` menu: `SLASH` in popups.js ([label, hint,
  id, more words it's found by]; all shown, the list scrolls; names starting with the query first; the query
  may have spaces, "/block ref"). Block references: `((` (or / Block reference) → `Suggest.blocks` →
  `search_blocks` (vault.rs: every word, as the search box finds notes; only `- ` notes, `Block::dash`: adding an id
  to a plain paragraph or a `* ` bullet would rewrite it as `- `); `((` opens it only when not right after
  a letter or digit (`f((x`), notes from 2 letters on; picking one → `noteId` (editor.js): its `id::` if
  it has one (never replaced: one that isn't a UUID, which Logseq can't use, is refused with a message;
  `cantRefer` also refuses paragraphs and `* ` bullets), else a new UUID written with `withProp` (its page
  on screen: through that outline, Undo + its save; else `page` + `save` with base_hash, a clash adds
  nothing); `referTo` gives up if the note typed in closed or moved meanwhile, and takes in the one or two
  ")" the "((" brought. `((id))` renders as
  `span.bref[data-ref]` (render.js); `App.blockRefs` fills in the note's first line from `blocks_by_id`
  (one pass, batched per drawing, `refCache` cleared on any save/rescan; also in reference lists, `refRow`,
  and the hover preview); a click zooms to it. Link…
  (`formBox` in popups.js), Upload a file… (`addFile`: pictures `![name]`, other files `[name.ext]`, as
  `app::asset_markdown`), Underline (`<ins>…</ins>`; render.js shows `<ins>`/`<u>`), H4–H6, CANCELED,
  Number list / Number children (`numberList`). Markers and headings from the menu put the caret at the end.
  Ctrl+A (`editor/select-parent`): the words, then the note (`select`), then its parent (`selectParent`),
  then all; Ctrl+Shift+A (`editor/select-all-blocks`) all (`selectAll`); with nothing selected too (app.js
  onKey: the active outline if it shows, else the first that shows; never a folded day's). Typing pairs (`beforeInput`, Logseq's autopair): `PAIRS` ( [ { ` close themselves ("(" only after
  a space/start/"]"/"("; "`" not where a line starts with backticks: ``` keeps its code-block rule); with
  words selected those and `MARKS` * _ ~ ^ = go round them, the words staying selected (twice = **bold**);
  ) ] } ` step over the same one; Backspace between a pair (`UNPAIR`) takes both; `"` and a lone `~` aren't
  paired (Logseq pairs ~; the maintainer didn't ask). Only `insertText` outside a composition (`composing`): IME and
  AltGr typing go through untouched. Paste (`onPaste`): pictures; an address over words; Ctrl+Shift+V
  (`plainAt`) = the plain words in this note; text/html that `RICH` says carries links/bold/lists/headings/
  code → `paste.js` (`htmlToNotes`, loaded on first use: DOMParser + a small walker; styles, scripts,
  comments, hidden and Word's `mso-list:Ignore` dropped; Google Docs' style-only bold/italic, its
  `<b style="font-weight:normal">` wrapper and lists nested as `<ul>` in `<ul>`; Word's list paragraphs by
  `mso-list: lN levelK`; a code editor's box, `white-space: pre` in a fixed-width font, `codeBox`: one
  code block): one paragraph → at the caret, else notes (`pasteNotes`, as the "- " paste does; `<ol>`
  items numbered; into the zoomed-in note itself: its last sub-notes); else the old plain paste. A copy
  that starts with such a code box (VS Code: `codeCopy`) is plain words, as before. Page ⋯ → "Copy page as text…" (`export.js`, loaded on
  first use): Text (tabs / spaces / none), OPML, HTML; properties (hidden ones never), [[links]] as plain
  words; Copy (HTML as text/html too), Save as file… (`showSaveFilePicker`, else a download; not on
  Android); options remembered (`exportOpts`). Phones: the "+" (`#addnote`, small and quiet since Build 32, below; `App.addNote` →
  `Outline.addAtEnd`: today's journal on the Journals list, unfolded first; an empty last note is reused;
  hidden while the toolbar shows, and where there are no notes, `here()`; shown under 860px with
  `any-pointer: coarse`, and always on Android, `.android`: its emulator may not report a touch screen); the toolbar's "/" (`openCommands`: types "/" and
  opens the list, `Suggest.slashAt`) and date button (`dateMenu`: under a small "Link to a day" heading
  Today / Tomorrow / Yesterday / Another day…, then under "To-do date" Scheduled… / Deadline…, one column,
  `{head}` items, the maintainer picked it Oct 29; `menu(…, {keep})` leaves the keyboard up). The "/" list offers
  only TODO, DOING, DONE and CANCELED as to-do words (the maintainer asked, Oct 29): popups.js `NOT_IN_SLASH` leaves
  LATER/NOW/WAITING out of it, but they stay in `SLASH` for the command list (Ctrl+Shift+P, commands.js),
  and notes with them show and cycle as before (t15_edit).
- Pages (Build 30; core `tests/pages.rs`, UI `t15_pages.mjs`):
  - All pages (views.js `pagesView`, as Logseq's table): column heads Name / Links / Created / Changed
    (`.pg-cols`, buttons; `SORTS`: a click sorts, again the other way; localStorage `pagesOpts`: sort, desc and the filters
    journals/ghosts/orphans/tree); pages with no file (no times) last; Namespaces on: only pages in a namespace (and their parents), each level sorted by the column. Rows are one grid
    (`--pg-cols`, px widths); a narrow side or phone (`@container`, `.pg-table` < 560px) shows only the
    sorted column (`data-sort`). Times come with the `pages` command (`App::pages`: `PageEntry.changed`
    = the file's change time, `.created`, seconds). "Created" = `App::born`: the earliest of the
    system's creation time (`made_of`; Windows' folder listing has it, so `scan` costs nothing more;
    Linux statx; Android none), the change time, and what the app noted before (index cache `born`,
    `born_from`): a save writes a new file under the old name (new creation time) and never makes a
    page look new; a rename carries it over; a removed file forgets it. Android without creation times:
    the change time when the app first saw the file. (Logseq's own Created/Updated are its database's:
    first parse and last edit in Logseq, reset by a re-index.)
  - Rename by clicking the title (app.js `editTitle`, `h1.renamable` > `.pt-name`, contenteditable
    plaintext-only; not journal days, read-only or unreadable pages): the caret where clicked; Enter or
    leaving renames (`renamePage(name, to)`), Esc / Android's Back (`closeTop`) puts it back; switching
    windows keeps it editable (`document.hasFocus()`); its keys don't reach the app's. A namespaced
    page edits its last part, the parents stay.
  - Merge (`App::rename_target` says whether the name is free, else which page has it (or its
    alias); `renamePage` asks "“X” already exists — Merge pages", then `App::merge_pages`, as Logseq's
    merge-pages!): the old page's notes go at the end of the target (raw None, the target's indent and
    line ends; paragraphs become bullets; depth at most one below the note before), its page
    properties first as a note of their own (`moved_notes`: Logseq lines as written, YAML as `k:: v`,
    `title::` dropped, `alias::` too: its names join the target's own `alias::` (`add_aliases`: at the
    end of its line, else a new line after its last page property), so links to them still lead to
    its notes; or its properties-only first note; a YAML header with values over several lines
    or nested keys is refused, `yaml_header_simple`; so is a name another file also claims,
    `Vault::has_duplicate`, and a journal day's alias as the target), links to the old name in every file (the
    target's own notes too, `rename_doc`) point at the target's name, the old file to the bin
    (`bin_file`, as `delete_pages`; read again first: one changed meanwhile isn't binned, and the
    target is put back). The target is written with `Expect::Bytes` (nobody saved it
    meanwhile), before the old file moves (if that fails, it's put back): its other bytes, BOM, CRLF,
    no final newline stay. A link file that can't be written is listed (`skipped`), the merge still
    finishes. A favourite follows a rename or merge (`rename_favorite`: only its entry's text changes in
    config.edn; dropped when the target is a favourite already; a merge's Undo puts config.edn back).
    `undo_merge(id)` (the toast's Undo; only the last merge, in memory): every
    file back only if each still holds what the merge wrote, the old file out of the bin; else it
    says so and changes nothing. Refused while a clash waits (`readyToRename`, shared with rename);
    tabs on the old page follow to the target (`Tabs.renamed(…, merged)`: zoomed places → the page).
  - Links (core `link.rs`, the only parser): `leanoutliner://page/<encodeURIComponent name>`,
    `…/note/<id>`, anything else a capture link, which the app ignores (`Link::{Page, Note, App, Capture}`; the
    `link` command). Page ⋯ "Copy link" (`pageLinkUrl`, api.js) and the note menu's "Copy link to this
    note" (`Outline.copyNoteLink`: an `id::` the Logseq way if it has none, one Undo step). `App.openLink`
    opens a page, or a note zoomed in (`blocks_by_id`); used by `openUrl` (links in notes: render.js
    autolinks `leanoutliner://`), the `lean-link` event and `start_link` (Windows), `openShortcut`
    (Android). Windows (src-tauri `links.rs`): main.rs hands a page/note link to the open app
    (`send_to_running`: WM_COPYDATA, tag "LNK1", to its message-only window `LeanOutlinerLinks`, made by
    `listen` for the main window only; it brings the window forward and emits `lean-link`), else starts
    the app with it (`set_start`). Android: a VIEW filter for the scheme on MainActivity
    (android_overlay.py), `takeIntent` keeps it like a shortcut's pick; android_test.sh step 13d.
  - Page ⋯ "Show file in Explorer" (the Windows app only: `isApp && !isAndroid`, a page with a file):
    `reveal_file` (lib.rs) = `App::page_file` + tauri-plugin-opener's `reveal_item_in_dir` (already in
    the build: SHOpenFolderAndSelectItems).
- Looks (skins): a look is ONLY token values on `[data-skin="id"]` in `ui/skins.css` (colours, fonts,
  sheet border/shadow/band image, bullet shape, tag decorations, weekday prefix…); `app.css` reads tokens
  and never names a skin. Tokens inherit, so a sample with `data-skin` shows that look anywhere: the
  sidebar's Look button opens a list with small samples, Settings shows large previews. Add a look:
  token block + entry in `SKINS` (app.js: id, name, note, `dark: true` for a night look, `pair` = the other half of its family). Images live in `ui/skins/`. Looks: Plain, Plain night (near-black), Plain teal (Logseq's dark blue-green),
  Calm, Night, Paper, Sticker, Sticker night (from the first mockups), thinky night (Build 39), Automaton (a rule 30
  pattern around the cards), Calm plain (Calm without cards on a white page, a hairline between days); Azulejo went in Build 44. thinky (Build 32: the logo's
  colours laid out like Calm plain (the maintainer asked: a white page, no cards, a hairline between days; the menu a hint of
  cream #F4F2EE; the cream page was "too creamy"), ink #1D1A2E, its in-app icon an ink tile, accent #C2331A (a deeper red from the spark, so
  words in it read ≥4.5:1; the spark's own red stays `--spark`), ink-blue links with a red line, Inter; the scribble
  faint low in the sidebar, `ui/skins/thinky-corner.svg` as `--side-art` (Build 44: in room of its own, `.side-art`; no `--` in SVG comments: XML
  refuses it); its name is drawn as the wordmark where looks are listed (`SKINS` `word: true`, `lookName`)). Grimoire was
  taken out (Build 32, the maintainer asked): a saved "grimoire" opens as Calm (`setSkin`'s fallback, and boot.js's
  small map of removed looks before the first paint). Automaton (refined, Build 32): a stronger
  ultramarine (#1E56E6, also in `ui/skins/rule30.svg`, a real rule 30, rows fading 1→.3, round 2),
  the rule 30 pattern on the page around plain white cards (round 3, the maintainer's pick of two: `--page-image` =
  rule30.svg tiled at 576×38, twice its size, under a .72 wash of the #F5F5F6 page colour; no grid, no
  `--sheet-band`), square dots, the weekday in the blue (`--weekday-ink`). Plain is
  Logseq 0.10.9's default light theme (its "logseq" colours: page #FCFCFC, words #171717, links
  #1B6898 with no underline, dots rgba(199,199,199,.8) 6px, guide rgba(46,27,5,.08), hairline #DBDBDB,
  properties #F3F3F3, sidebar #F8F8F8, date 36px weight 500), Plain teal its default dark one (#002B36,
  words #A4B5B6, links #9BD3D4), Plain night the same in near-black (#141414, links #8AB4F8); font
  Inter, bundled in fonts.css (one upright variable file, 48 KB; italics slanted by the browser, as
  IBM Plex Sans' since Build 32: its italic file, 24 KB, is gone). Plain's
  accent (Build 32, the maintainer found it too black and white) is its links' blue, `--accent: var(--link)` (so a
  link colour picked in Settings carries it along): ticked boxes, the sidebar's current place
  (`--accent-tint`, a pale mix), pressed buttons, selections; quotes' bar (`--quote-bar`, default
  `--line`) and the sidebar's and strips' icons (`--icon-ink`, default currentColor; app.css `.nav svg,
  .hb-app button svg, .hb-nav svg, #topbar > button svg`) a softer share of it. Plain night the same in
  its soft blue; Plain teal keeps its teal accent, quotes and icons in its links' teal. No look colours "today" differently (`--today-bg` = the sheet's; Sticker and Sticker night
  had their own). Page links: `--link-deco` (the line under them; Plain/Plain night 0 = colour only),
  `--link-open/-close` ("[[" "]]" in `--link-bracket`; never for `[words]([[Page]])`, class `lbl`);
  Settings → Look → Page links (Look's own / Underlined / Colour only / Show [[ ]], localStorage
  `linkStyle`) sets `html[data-links]` (boot.js before paint, `App.applyTextStyle`), whose token rules
  at the end of skins.css win over every look and its samples; tags stay as they are. The Android widget gets the
  look's colours via `LeanAndroid.setWidgetColors`. Boxes and section headings (today's "Scheduled &
  deadline", references) read `--sec-font`, `--box-bg/-border/-radius`, `--refgrp-*`. Paper's notes sit
  on plain grained paper (round 2: the dot grid there distracted the maintainer); the first mockups' dot grid is on the
  sidebar, faint (`--side-image` + `--side-image-size`, a pattern on `#side` and the phone's menu); no ruled
  lines, no red margin (the maintainer asked); Sticker's today is no longer yellow (the maintainer asked). Plain/Plain night have their own link colour
  (Logseq's); the colour picked in Settings overrides every look's. Looks and the Logseq feel are
  tested by t15_looks (every look's today and done line, Plain's numbers, hover, cursors, properties,
  Page links, sidebar, phone) and t16_looks (Build 32: thread-line gaps in pixels, Plain's accent, no
  Grimoire, Automaton, the phone's even sides in every look) and t16_looks2 (round 2: soft raised
  shadows, round 1's reference wells, Paper's grid on the sidebar, Calm's day gap, lines under wrapped
  notes, Automaton's neutral page and pattern).
- Starting fresh (Build 32; `ui/welcome.js`, settings.js `folderPicker`, core `start.rs`; t16_start):
  with no notes folder ever chosen (localStorage `vault` empty) the app opens at `#/welcome` (tabs.js
  `start`, and `App.draw` sends other places there; a chosen folder that can't be opened still goes to
  Settings, saying why). It's loaded only then (dynamic import); `html.welcome` puts the sidebar and the
  bars' buttons away (a Windows window keeps its own buttons and drag strip). Logo, "Welcome to
  thinky" (`BRAND.word`), one line, two choices:
  Open an existing notes folder → `folderPicker(…, {mode: 'open'})`; Create a new notes folder →
  `{mode: 'new'}` (starts in Documents when home has one; a name, "Notes" or the next free "Notes 2";
  the tour ticked; `new_folder` + `start_notes`, then `useVault(app, path, place)` at "Start here").
  × or Esc → Settings. Android: the access card first, as before (android_test.sh taps "Open an
  existing notes folder" first). The picker in either place: any folder can be used: a notes folder
  opens; one inside a notes folder offers that one; any other → `useHere` asks "Start a new notes folder
  here?" (empty) or warns "among other things" (what's there counted; Cancel changes nothing), with a
  tour tick box; "New folder" (`newFolder`: asks again with the reason when a name can't be used).
  Tine's welcome was the idea only (AGPL): our own layout and words.
- Phone chrome (Build 32, the maintainer asked for it quieter; t16_phone; laptop menus as before). On `(pointer:
  coarse)`: pop-up menus are compact and stay by what opened them. Round 2 (the maintainer's words: "one column,
  much smaller gaps between lines, not just cut smaller"): the note menu (popups.js `noteMenu`), the
  "/" list (`#ac`) and the toolbar's date menu (`.tb-menu`) are one column with 32px rows (shorter
  than 44 because the maintainer asked; keep ≥32 and the whole row tappable); the note menu 272px wide with 20px
  colour dots whose buttons reach 6px past them (`.nm-sw::before`; on a phone the colours and headings wait behind the small ○H
  button `.nm-style-btn` by the filter, Nov 27, so the whole menu shows at once with nothing to scroll); `#ac` 280px tall (8½ rows, the
  rest scrolls). The toolbar's ⋯ opens the note menu by its button (`at`); other `menu()`s (a page's ⋯)
  ≤280px wide, ≤62vh, rows 44px (`{head}` items are small headings: the date menu's); the look list ≤60vh.
  The search box (`(pointer: coarse), (max-width: 640px)`): where it always was (10vh down, over the
  28% darkening; the maintainer didn't want it at the top), compact: 44px input, 36px rows, results ≤42vh; on a
  touch screen 6 and 22 hundredths of the height without the keyboard (`--sb-vh`, set by search.js) so it stays whole above it. The phone bar: `--topbar-h` 42px (was 55, then 45; 44px buttons, no padding; the find
  bar and scroll-padding follow it); the editing toolbar 45px (was 51). The drawer: `min(70vw, 280px)`, starting under the top bar, which
  stays usable above the dimming (`body.drawer #topbar` z 46; the menu button lit, `aria-expanded` kept
  by a MutationObserver on body's class); a tap beside it, the button again, a swipe left or Back close
  it. The "+": 46px, a see-through disc in the page's colour with a hairline and soft shadow, the logo's pen line
  in the ink and its spark red (tokens `--fab-bg/-ink/-border/-shadow`); `App.fabScroll` (in the scroll handler's frame)
  adds `.away` while a finger scrolls down (`touchedAt`, within 1 s of a touchmove: the app's own
  scrolling never hides it) and drops it scrolling up, near the top, on another page or when typing
  stops.
- `browser/` the Edge extension "thinky highlights" (Build 32, MV3, no build step, ~50 KB; installed
  from the Edge and Chrome stores since Build 35). Permissions: activeTab, scripting, storage,
  contextMenus, nativeMessaging, and `<all_urls>` only as an optional host permission (`optional_host_permissions`) that the popup's
  "show again" tick asks for, so without it `page.js` is put into a page only when the maintainer uses
  it there (toolbar button, right-click menu, Ctrl+Shift+H highlight (Build 34; an older setup keeps Alt+Shift+H; Ctrl+Shift+J would be Edge's developer tools and Ctrl+Shift+L is the Windows capture key, so J and L stay Alt+Shift), Alt+Shift+J to the journal / L the box; Settings → Capture lists them and gives `edge://extensions/shortcuts` to copy: a page can't open edge:// links). `page.js`:
  `window.__leanOutliner` (once per page): `pageInfo` (canonical address on the same site, og:title,
  og:site_name), `highlight` (the selection → {id, plain, text: Markdown, pos, link}; marks it with the
  CSS Custom Highlight API, no change to the page's HTML), `paint` (finds kept passages again by their
  plain words, nearest `pos`), `toast`. Markdown (`md`): bold, italics, code, http links, line/paragraph
  breaks, maths as `$TeX$`/`$$TeX$$` (KaTeX/Wikipedia `annotation[encoding=application/x-tex]`,
  `math[alttext]`, MathJax 2 scripts; a selection starting/ending inside a formula takes it whole);
  `safe` puts a zero-width space in `[[ ]] (( {{ ::` and `#word`. `background.js`: lists per article in
  storage.local (`a:<articleKey>`, the same rule as `normalize_url`), sorted by `pos`; `cleanTitle` as
  core's; the badge count; `sendAll` → `clip`, cleared when ok; `toJournal` → `journal`; a missing
  receiver says to use Settings → Capture → Set up. Its icons (`browser/icons/32|48|128.png`) are the brand's
  icon-small/icon-mid/icon drawn at that size. `popup.*`: the page name (editable), the list
  (readable words, × to drop), Send N, Clear, "Send the selected text to today’s journal"; `?tab=<id>`
  for tests. Marks come back by themselves after a reload only with that tick on (`showAgain` and the permission:
  background.js `tabs.onUpdated`); otherwise when the box is opened there.
- `dev/` dev server (hand-written HTTP, one thread per connection): serves `ui/` with the app's CSP,
  `POST /api/<cmd>` → same `dispatch`, `/vault/<path>` files. `cargo run -p devserver -- <vault> [port]`.
- `android/MainActivity.kt` + `scripts/android_overlay.py`: applied after `tauri android init` in CI
  (insets, All-files-access permission, `window.LeanAndroid` JS bridge). `src-tauri/gen/` is not committed.
  `android/kotlin/Checks.kt`: the Android code's rules with no Android in them (where a key may go, picture sizes,
  front matter, selection limits, today's journal file and title as core date.rs/`journal_rel_path` make them: the widget
  must read the file notes go to; audit finding 17…), tested on a plain JVM by `bash android/test/run.sh` (ChecksTest.kt);
  `python3 android/test/overlay_test.py` runs the overlay on a stand-in tree (APK and Play). Both run in android-test.yml.
- Drawing only what changed (Build 44): `Outline.render` hands the drawn rows to `keepRows`, which keeps the rows at the start and the end
  of the page whose `rowSig` (the note's words, depth, the level its line ends at, has-kids/folded, list number, placeholder,
  and render.js `drawStamp`: the Property display rules' count + the day) is what they were drawn from (`div.sig`) and whose
  words weren't drawn again in place since (`bc.from`), makes the rows between, renumbers `data-i`, and sets hidden/selected
  on kept rows; a row being typed in, one with a ((reference)) (`bc.noKeep`: its words are fetched) or with any passing class
  is made again; more than `CHUNK` new rows, or nothing kept, falls back to the old way (all rows, in parts). `shownStart`/
  `shownEnd`: what the last render showed. t26 compares the page after each kind of change with the same page drawn from
  scratch (`o.shownEnd = -1; o.render()`): keep that check when touching `blockEl`/`viewEl`, and put anything new a row is
  made from into `rowSig`. Long lists: views.js `drawInParts(host, items, html, {first, each, done})` (an invisible
  `.more-tail` over the last 700px; an IntersectionObserver draws the next 300), used by `todosView` (group after group;
  `draw(keep)` draws at least as many rows as were showing, so ticking one far down keeps the place) and by today's
  `scheduledBox` (a group's rows only once it shows). Journals: `journalsView`'s `list.farObs` marks a `.sheet.day` that is off
  the screen (where the whole page scrolls, phones: more than 1.5 screens away; an IntersectionObserver's margin doesn't
  reach past a scrolling pane) `far` = `content-visibility: auto` (only far days, so the containment never clips a day on
  screen; its notes stay in the page: find, Undo and saving as before); every day has `contain-intrinsic-size: auto 400px`,
  so the browser notes its height while it is drawn and holds a far day at it; `textSize` takes `far` off every day and
  watches it again, so each is measured at the new text size (t26; t3_pages' "end of the notes can still be reached").
- Text sizes and roundings (Build 44): one scale (skins.css `--fs-tiny/small/sub/ui/read/big/head/top` = 11–16, 18, 22px and
  `--r-line/s/m/l/xl/pill` = 2, 4, 6, 8, 12px, 999px): every fixed text size and rounding in app.css is one of them
  (17 sizes and 13 roundings before; halves went up, except `.chip`, `.chip-find input`, `.crumbs`, `.sec-h .n`, `.pg-col`
  and `#side`, a step down: he wanted filter buttons small, and the sidebar's menu now matches its lists); t26 fails on a
  fixed px size or rounding in app.css, so new rules take a step. The looks' own tokens (`--body-size`, `--title-size`,
  `--props-size`, `--btn-radius`…) and em sizes are as they were.
- A new screen (Build 45): put its title straight in `.view` (or its box in
  `.page-head`) and it follows; don't give the thing under a title a top margin of its own.

## File shapes in real notes folders (all must round-trip byte-for-byte; see tests/doc.rs, tests/fuzz.rs)
Logseq `- ` bullets (tabs), Obsidian `* ` bullets, plain paragraphs before any bullet (one block each;
once one is edited, later ones are written as bullets), YAML `---` headers (page props; YAML `title`
never renames), `key::` props, files without a final newline, CRLF, BOM, duplicate page names (first
file wins, `Vault::duplicates`), emoji/curly quotes in names (never slice strings by byte index),
unclosed code fences (end at the next bullet that isn't deeper; ```code``` closed on its own line is inline
code, never a fence: `doc::fence_line`, also used by parse and text). A note's later line that would read
as a bullet (`- x`, `* x`, `+ x`, a lone `-`) is written as `\- x` outside code blocks and read back
without the backslash (one more backslash in front of lines that already start with some; a backslash followed by a space or
tab is always the note's own, `unescape_line`: Ponytail audit finding 12). File names: Logseq triple-lowbar rules
(`file_stem_for`, Windows' reserved names in any capitals); names a file can't hold get `title::` (new
pages, and renames: `add_title_prop`, after a YAML header; only a `title::` line counts, not `subtitle::`).
A rename changes the page's own file and its name first, then links in other files (a rename that
fails, or whose new file name turns up meanwhile, changes no links and puts its words back). A new page never takes another page's file: when its file name
is already used (by a page named by its `title::`; capitals ignored, as Windows and Android do), it gets
the next free `<name> (2).md` with `title::` (`Vault::free_rel`, used by `page_info` for pages without
a file, so the editor's page view and first save, renames, quick capture and the capture box all follow
it; the first save of a new page writes only where no file is: one that turned up is a clash).

## Rules that protect the notes
- thinky's own folder (Build 64, he asked Dec 12, 2026: "I don't want to make it look like it's not an independent
  app", no `logseq` folder in a folder thinky makes; naming Logseq in tutorials and content is fine). Settings,
  backups (`bak/`), the bin (`.recycle/`), `thinky.json` and the safety copies live in one folder, chosen by
  `app::own_dir(root)` on each call: `.thinky` when `.thinky/config.edn` is a file, else `logseq` when that folder
  exists (older folders, his own: nothing moves), else `.thinky` (start.rs makes it). Never hard-code either
  name: use `own_dir`, `config_rel`, `folder_settings_rel`, `is_own_dir_name` (both names are never pages,
  pictures or backups), and in ui/ `own()` from api.js (set from the summary's `own`). History and the picture
  check read `bak/` from both folders, since Logseq keeps its own backups in `logseq/bak`.
- Files stay Logseq-compatible Markdown; other writers exist (Logseq, sync apps such
  as Google Drive, scripts and other tools). Saves send `base_hash` + the base doc (a save whose words the file already holds writes nothing:
  review R8, Nov 22; when a file can't be replaced and the in-place write fails, the temp copy keeps the new
  words and the error names it: S4); edits made elsewhere are merged
  block by block (`merge.rs`, one `stretch` rule for both `merge_blocks` and `clash_parts`: between
  notes both left alone, one side's change wins; notes edited in place on both sides merge note by note
  only when every note resolves and both line up (`aligned`); notes added at the same place on both
  sides are both kept, this device's first, a subtree made the same on both kept once, unless that
  re-parents a note (the order, or an added note shallower than the next note both still have), one
  side's subtree starts with the same note as one of the other's but has other notes under it (review
  claim 7), one of them has words that were on the page (moved, or a repeat), or both took a note away
  from its place (`both_added`); a note the base had that would come out more often than either side
  has it (a note moved to two places, one per device) makes the whole page one clash (`comes_out_twice`,
  review R10, Nov 22); words edited on one side next to notes added on the other combine only
  when the edited notes kept their depths and line up (`edits_and_insertions`); else the whole stretch
  is one clash). A real clash opens the clash screen (`ui/clash.js`, from `Outline.showConflict`): `clash`
  (app.rs, `merge::clash_parts`; checks `path` like `save`) gives the file's version and the page in
  parts; only the clashing stretches (and the page properties, if both changed them) are shown, this
  device's and the other copy's side by side with how they were before, one pre-picked as suggested
  (the one that keeps more, else this device's; where nothing or only empty bullets were before, "Keep
  both", this device's then the other copy's, is offered and pre-picked: it loses nothing; but if one
  side already has every note of the other, by words, that side is, so a note moved there on both
  doesn't show twice: `prePick`; and if the pre-picked page would have a note's words more times
  than this device's page or the other copy has them, every "Keep both" item gets the usual
  suggestion instead: `noTwice`); arrows go from one to the next; "All: …" picks one side.
  While a clash waits the page exists only in memory: `backupMine`/`backupPending` copy this device's
  version to `logseq/bak` when the clash first shows and on hide/reload/close if it changed since (never
  the same version twice); rename/delete are refused (`App.clashWaiting`). Keeping backs up each version
  that loses something (the screen stays up, buttons off, until done), then saves with the file's
  version as the base (a newer change is merged or asks again). After a merge or a choice the undo
  steps are dropped (`forgetUndo`): they'd bring back what was merged in or chosen against (a merge
  arriving while more typing is pending keeps them: that Undo is merged too). If `clash` fails, the
  banner offers whole versions ("Keep mine" = forced save, the file's version to bak first; "Use the
  other version" backs the user's up first; "Keep mine" waits for a save on its way, and a save queued behind
  another stays forced, `againForce`); a failed "Keep mine" keeps the page waiting. "Decide later" leaves
  a banner ("Nothing on this page is saved until you choose."); the page can't be left until the user
  chooses. Never silently overwrite. Unreadable/non-UTF-8 files are read-only. Backups: `logseq/bak/`,
  bin: `logseq/.recycle/`.
- Writes go to a temp file, flushed before the rename (Build 44: app.rs `write_flushed`: `File::create`, `write_all`,
  `sync_all`, used for the temp file and for the direct write a synced drive may need; a flush the drive refuses is
  skipped, the save isn't), then renamed. Property values only link via `[[ ]]`/`#` (Logseq 0.8.9+),
  except `tags`, `alias` and keys in `:property/separated-by-commas` (config.rs).
- Every write of a note or of config.edn replaces exactly the bytes it read (Build 32): `save` (and
  `rewrite` in app.rs for `save_block`, rename's and merge's link files and the page's own
  file, favourites, `edit_config`) write with `Expect::Bytes(<what was read>)` (`Expect::Missing` for no
  file); `write_atomic_checked` checks again right before each rename and before the direct write a
  synced drive may need, and a file it can't read just then (Google Drive holding it) is waited for
  within its ~0.5 s, never written over unseen. Saved elsewhere in between: read again and redone on
  that version (`save`: merged again, 3 tries, then `conflict: true` = the clash screen; a forced save
  backs up each newer version too; `save_block`: a clash when the note isn't there any more; link
  files: 3 tries, then listed as `skipped`; config: 2 tries, then "try again"). `read_text` keeps every
  byte (BOM, CRLF, no last line break), so the bytes compared are the file's. Tests:
  core/tests/elsewhere.rs, with `set_write_hook` (tests only: runs right before the check, as another
  program saving at the worst moment).
- The settings (config.edn) are never guessed (Build 32): `capture::read_config` is the one rule for
  opening (`App::open`, `open_read_only`) and adding notes: missing → Logseq's defaults (and on Android
  a PermissionDenied when opening: without "all files access" the folder opens empty, `App.noAccess`; adding
  a note uses `read_config_to_add`, where that is an error too, never the defaults); a UTF-8 BOM at the
  start is skipped (`edn::parse`, kept by rewrites; review claim 9d); any other read
  problem, or text that isn't whole EDN, is tried again ~0.5 s, then the folder isn't opened (a file
  that stays unparseable still gives the defaults). Settings → Notes folder shows why with "Try again"
  (`.btn-row.retry`, finger-sized on touch; a fresh page load, as at a start). While open, a rescan
  stats config.edn (`App::config_stamp`; the app's own writes record theirs) and reads it when it
  changed, whole files only (`collect_changes`; its `Changes` name the folder, `root`, and the opening
  of it they were read for, and `apply_changes` ignores ones from another: a folder switched while a
  rescan read the old one never gets the old one's files); `take_config` takes favourites, shortcuts, capture…
  in place, and for other folders, date formats or comma properties opens the index again (`load`,
  from the cache); `"logseq/config.edn"` in rescan's list → the UI takes the settings
  (`App.useSettings`) and redraws both sides if journals moved; the Windows app watches the new
  folders (`watch_notes` in lib.rs). Tests: core/tests/elsewhere.rs, `t16_gaps.mjs`.
- Nothing in the vault is ever deleted: a page merged into another goes to the bin (`logseq/.recycle`),
  unused pictures are moved to the bin, and only after checking
  each again right before (when unsure, a picture counts as used; pictures from the last 3 days are
  never moved); its bin name says its exact path, and putting one back never overwrites a picture.
  A page's bin name is Logseq's ("pages_sub_a.md", " (2)" when taken); where it came from is noted in
  the bin's hidden `.thinky-bin.json` (`bin_index`), so it goes back to `pages/sub/a.md`, and a real
  "X (2)" stays "X (2)"; a file not noted there is worked out from its name as before. Only a plain
  file right in the bin is shown or put back (`bin_entry`: no `/ \ :` or NUL, not a link, its real
  path in the bin; review claim 5).
  The one exception: the app deletes (or trims) its OWN old safety copies in `logseq/.safety-<this
  device>/` (Build 32, the maintainer agreed to keep them in the cloud): only `<id>.copy` files there, only this
  device's folder, never another device's, never through a link or junction (`real_chain`, real files
  only), and nothing else in the notes folder;
  putting a version back first keeps the current text in `logseq/bak`, never over a non-UTF-8 file;
  copy ids and note paths are validated (no `..`, only entries the copy's list names, by path and
  earlier-text number). History (history.rs) only reads what its own listing names, and puts a version
  back through the normal save (base_hash), never deleting a backup.

- Review fixes (Nov 22, 2026; four claims of an outside review, each checked again by a second reviewer first):
  a save that fails (file locked, offline) keeps a copy in `logseq/bak` at once (editor.js `backupPending` now
  covers `saveError` too, not only a waiting clash), tries again by itself (5, 10, 20, 40 s, then every
  minute; `retryMs`; says so once), and is asked before the save when the app is put away; closing while
  `saveAll` says not all is saved copies every unsaved page to `logseq/bak` first (app.js `keepUnsaved`, at
  most 1 s). A merge in `App::save` that takes out notes this device left as they were (`merge::theirs_removed`:
  more notes gone there than new ones) first keeps the page as it was in `logseq/bak`: a real deletion
  elsewhere and a file cut short by a sync app look the same; a file that is only the first part of the
  version last read, cut inside a line (not at a line's end: Logseq's files end with no line break, so a
  last note deleted elsewhere looks like that), is a clash (core/tests/truncated_merge.rs). A copy that
  can't be made goes to the problems log and never stops the save. A retry runs only while that page is
  still on screen (`keepCopy` clears it), never for a renamed/moved file or a waiting clash.
- Many files at once (Build 44, he asked, Nov 11: the flush made many-file actions slow on a slow disk, 21.5 ms a save on GitHub's;
  "isn't there a way without compromising on the safety?"): `each_file` (app.rs) does a rename's and a merge's link files
  (`link_files`: each once), a merge's Undo and `rename_property` on `AT_ONCE` = 8 threads when there are 8 files or more
  (fewer: one by one on the calling thread, where the tests' write hook lives); every file is still flushed before its
  rename and checked with `Expect::Bytes`; results come back in order with each file's stamp taken right after its own
  work (`record_written`), so a save made elsewhere a moment later still shows as a change. The threads are in `at_once`
  (not generic, a `&dyn Fn(usize)`), which `each_file` only wraps: written per action it cost 52 KB of program, so 13 KB. core/tests/many_files.rs
  (rename over 60 files, a property in 40, merge + Undo over 30, bytes compared); the bench renames a page 300 files link
  to (`rename_ms`) and prints 300 flushed writes one after another against 8 at a time.

## Where outside input gets in (security review, Oct 30, 2026)
Anything a web page, another app, a synced file or config.edn brings is data, never a command or a
path out of the notes folder. Keep these when changing the code (tests in brackets):
- Words from the web (the extension's highlights and its `journal` message): `clip::defuse` (a zero-width space inside `[[ ]] (( {{ :: @@`, after a tag's `#` and after a
  `<` that could start HTML) and `clip::guard` (no line starts a note, property, code block, box,
  hiccup `[:…]`, SCHEDULED/DEADLINE line or drawer; the first line no to-do word or priority); addresses only
  http(s), through `clip::safe_url`. `capture::md_link`
  defuses the name. The extension's page.js does the same first (`safe`), skips words the reader
  can't see (judged on the page's own nodes in the selection's Range, never a detached copy: review claim 18), and its toast is in a closed shadow root; background.js answers only its own pages
  (`sender.id`, not a tab). (tests/clip.rs `web_words_stay_words`, tests/pages.rs)
- The native host runs only when Edge or Chrome starts it for one of our extensions (`native_host::is_our_extension` → `clip::is_our_origin`: the unpacked id and the two store ids);
  `LEAN_CLIP_VAULT` works only in debug builds; its errors never name the folder.
- Files from the notes folder (`vault://`, the dev server's `/vault/`): `app::asset_file` builds the
  path from plain names only, before touching the disk (no `..`, no drive, no `\\server\share`:
  on Windows opening one connects there and offers the user's sign-in); served with
  `Content-Security-Policy: sandbox; default-src 'none'…` and `nosniff`, so an SVG or HTML file
  synced into assets/ never runs. render.js/api.js `assetUrl` refuse such addresses too, and web
  pictures load with `referrerpolicy="no-referrer"`. "Check this folder"'s missing files and "Show attachments"
  take only names `pictures::asset_links` gives: read (`%2e`, `%5C`, `%3A`) first, then any `..`, `\`, `:` or NUL
  refused, and looked up only through `asset_file` (review claim 4). (tests/features.rs, tests/pictures.rs, t18_security)
  The app's `vault://` sends a picture type only for pictures (`shell_rules::picture_type`, the
  endings render.js's IMG shows; a PDF, video or sound goes as plain bytes, since the page never asks
  for one) and reads none over `ASSET_MAX`, the same 25 MB as `app::MAX_ASSET_BYTES` (audit finding 19).
  A picture over that limit is not served as a broken image: both shells (`vault://` and the dev
  server's `/vault/`) answer with `app::too_big_picture()`, a small SVG note reading "Picture not shown:
  it is over thinky's 25 MB limit" (no script or link in it), when `app::too_big_to_show` says the
  file is bigger than the limit; exactly 25 MB still shows. (tests/ponytail_audit.rs, t36_audit)
- Drawing notes: a note that makes a drawing rule throw shows as its plain words (`renderBlock`'s
  catch); math.js looks names up with `Object.hasOwn` (no `\constructor`); a formula of more than 2,000
  matrix cells or nested more than 40 deep shows as its source (`.m-src`); a link's label holds no other link
  (`inline(label, true)`). (t18_security, unit.mjs)
- config.edn: `:pages-directory`/`:journals-directory` only folders inside the notes folder
  (`config::inside_folder`), a journal file name with `/`, `\`, `:` or a leading `.` falls back to
  `yyyy_MM_dd` (`journal_rel_path`). (tests/features.rs `folder_settings_stay_inside_the_notes_folder`)
- Windows file names: Windows' reserved names include COM¹–³, LPT¹–³, CONIN$, CONOUT$ and any of them
  before a dot (`file_stem_for`, `start.rs`).
- Android's share pop-up opens only `content://` pictures from another app's provider
  (`QuickCaptureActivity.sharedPicture`; android_test.sh step 6 checks a file:// share is refused): never an
  authority with an `@` (`Checks.otherAppsAuthority`, claim 15), looked up off the main thread, the preview read
  with a byte cap (`Checks.readAtMost`, `PREVIEW_MAX`), never trusting the size the other app gives.
- The dev server answers only requests addressed to 127.0.0.1/localhost on its own port (`Host`; a
  web page renaming itself to 127.0.0.1, "DNS rebinding", is refused), and its API only by POST from
  its own page. It still serves whatever notes folder it is given: never point it at a real one.
- Windows shortcuts made with PowerShell (`win::make_shortcut`): `'` and the curly quotes ‘ ’ ‚ ‛ are
  doubled inside its '…' texts.
- The window's permissions: `opener:allow-open-url` + `allow-default-urls` only (web, mail, phone
  links); "Show file in Explorer" is the app's own command for its own page files.
- No web page can add a note (Build 34, the maintainer's choice): the bookmarklet is gone and the app does
  nothing with a `leanoutliner://capture` link (main.rs); page and note links only open something.
- Android's share pop-up always shows and waits for Add (the no-pop-up setting went in Build 34).
- Pictures on the old, open web (`http://`) are never fetched (render.js `image`: a "Picture not shown"
  line with the address as a link; no `http:` in the CSP's img-src). (t18_security)
- The window shows only the app's own page (`link::is_app_page`, a navigation guard in lib.rs: also
  keeps Android's `LeanAndroid` bridge to the app's own page). (tests/pages.rs)
- A web link never opens a window of the app's own: in the app, a middle click or a click with
  Ctrl/Shift/Alt on one goes to the browser through `App.openUrl` (app.js `start`), as a plain click does.
- The git backup (backup.rs): nothing named like git's own files (`git_special`: exactly `.git`, `.gitmodules`,
  `.gitattributes`, `.gitignore`, any case, Windows' trailing dots/spaces and `GIT~<n>`, macOS's ignorable
  characters) is copied from the notes folder into the git repo (`git_files`; zips keep them), file or folder, at any depth (a planted `sub/.git` FILE,
  "gitdir: ../gd", pointed git at a folder of someone else's settings: `core.fsmonitor` or a clean filter ran
  their command during a backup; a top `.git` file stopped every backup; a `.gitignore` of `*` kept new
  notes out). Such files an older backup left in the repo's subfolders are removed (`remove_planted`). git
  runs only through `git_cmd` (on Windows by git.exe's full path found in PATH's full-path folders, never the app's own
  folder, where a downloaded git.exe would run beside the portable copy: `git_program`, Ponytail audit finding 7): the repo's own `--git-dir`/`--work-tree` named outright, fsmonitor and
  submodule recursion off, `GIT_DIR`-style variables removed, `status --ignore-submodules=all`
  (core/tests/backup_git_planted.rs). Still trusted: the user's own global git config and his backup repo's hooks.
Known and accepted: script running inside the app's page could still call
any command (`open` any folder…), but the page's CSP lets no script in but the app's own, and the
window can't be sent to another page.

## Build & test
- Here: `cargo test -p outline_core`; speed: `cargo run --release -p outline_core --example bench`.
  Big folders, old (origin/main) against the branch you're on, on Windows: `powershell -ExecutionPolicy
  Bypass -File scripts\bench_big_folders.ps1` (core/examples/thinkybench.rs; made-up folders of about
  1,600 / 5,000 / 23,000 files in %TEMP%\thinky-bench, never the real notes).
  The Windows shell's own decisions (`src-tauri/src/shell_rules.rs`, `ai_key.rs`: closing, the capture box's
  footer/placing/wheel, links between copies, size limits, which address an AI key may go to) have tests
  that need no Windows or Tauri: `sh src-tauri/pure_tests.sh` (`cargo test -p shell_pure_tests`, a small package in src-tauri/pure that builds those files as tests against outline_core alone; since audit finding 13, Nov 23, 2026, also `watch.rs`, whose inotify tests are the phone's file watcher's, run on Linux, and `android_capture.rs`); on Windows
  `cargo test -p lean-outliner` runs them with the rest.
  CI (build.yml `ui-tests`, from Build 37): all of them on every build, in six groups on six machines (every group runs to the end, `fail-fast: false`; t5_long first in its group)
  (Playwright 1.63.0 installed into /opt/npm-tools there, Pillow from pip); main signs only after all six
  pass, then it signs and publishes at once (the `release` environment has no reviewer since Nov 5, 2026 and
  no wait since Nov 15, 2026, Build 49, he asked, and he confirmed it Nov 23: a push to main that passes is a release). A new test goes into run.sh's list AND one of the six groups.
  Page modules that load on their own (math.js, render.js; ai.js as on the phone, in a process of its own):
  `node dev/ui-tests/unit.mjs` (plain Node, no server; CI's `test` job and pr.yml).
  Type check of the page's JavaScript (since the outside review's item 1, Nov 21, 2026): `npm run typecheck`
  (TypeScript's checker, pinned in package.json, reads ui/ with jsconfig.json: checkJs, not strict; the
  globals the page reads, LeanAndroid and __TAURI__, are declared in dev/types/globals.d.ts, outside ui/ so it isn't packed into the app). Types are
  JSDoc comments (`/** @type {HTMLElement} */ (e.target)`, `@param`), never @ts-ignore. CI's `test` job and
  pr.yml run it, with `python3 scripts/update_sig_test.py`, `python3 scripts/release_check_test.py`, `bash android/test/run.sh` and
  `python3 android/test/overlay_test.py` (until Nov 21 those two ran only in android-test.yml). Dev server: `cargo test -p devserver`
  (its paths, Origin, AI keys). The outside review's fixes (Nov 21) in the browser: t34_review; in the core: tests/review_core.rs, tests/ai_keys.rs
  (where an AI key may go), tests/last_vault.rs (where quick capture adds notes).
  UI: `dev/ui-tests/run.sh [test…]` (Playwright against the dev server, fresh sample vault per test,
  screenshots in `$UI_TEST_DIR/shots`; Playwright import `/opt/npm-tools/node_modules/playwright/index.mjs`).
  Run them all after UI changes; they catch CSP blocks too. Two copies of the project (git worktrees)
  can test at once with their own `UI_TEST_PORT` and `UI_TEST_DIR`. run.sh gives the dev server a fresh
  `LEAN_DATA_DIR` per test (safety copies). Pictures/safety: `tests/pictures.rs`, `tests/safety.rs`,
  `tests/safety_before.rs` (own program: sets the cache + data folders), `tests/cache.rs` (the check
  leaves the cache alone; its tests share one cache folder, which none deletes), `t10_safety.mjs` (pictures judged 4 days ahead via `X-Test-Now`: the file
  system knows each test picture was just made; a bin with 60 deleted pages); the bench times
  `pictures_ms` (1,000 pictures), `safety_copy_ms` and `open_changed_ms` (a start after 20 notes
  changed elsewhere: their earlier texts kept first). Clashes: `tests/features.rs` (merge cases),
  `t4_sync.mjs` (Undo, waiting clash backups, rename/delete refused, Keep both, fallback; `page.route`
  to slow or fail a command). Linked references with their sub-notes: `tests/vault.rs`, `t14_refs.mjs`
  (`t5_long` times a page with 450 of them); typing that couldn't be saved surviving a close or a hide: `t35_lost_typing.mjs`; their boxes, filter, sort, Fold all and the empty days in
  Journals: `t16_refs.mjs` (`tests/pages.rs` for `RefGroup.changed`).
  Safety copies in the notes folder (two devices, moving older copies in, a folder that can't be
  written, links): `tests/safety.rs`, `tests/safety_before.rs`, `t16_safety.mjs` (a phone's copy
  planted in logseq/.safety-phone-…: listed, read, put back, in History). The widgets' colours: `t16_widget.mjs`
  (a stand-in LeanAndroid records `setWidgetColors`) and the emulator's step 7b.
  History: `tests/history.rs` (own program: sets the data folder),
  `t14_history.mjs` (merge and clash while putting back, refusals, zoom, journal day, every look, phone).
  Search and the command list: `tests/search.rs`, `t15_search.mjs`.
  Pages (All pages' columns, renaming by the title, merging, links, Explorer): `tests/pages.rs`,
  `t15_pages.mjs` (it stands in for the Windows app's bridge with an init script for Explorer and links).
  Dragging notes to other pages and dropping files: `t15_drag.mjs` (`page.route` makes saves fail or
  clash), `tests/dropped.rs`.
  Starting fresh: `tests/start.rs`, `t16_start.mjs` (its folders in `$UI_TEST_DIR/start`, stepping
  the picker there through the folders from the top). The phone's chrome: `t16_phone.mjs`.
  Browser extension: `t16_browser.mjs` (its own Chromium with browser/ loaded, given host permission in a
  copy for the test; the dev server's `chrome-extension://` mode is the receiver, the same core code,
  `LEAN_CLIP_VAULT` = a throwaway folder; highlight, reload + box, remove, send, maths, journal, not set
  up), `t16_settings.mjs` (the Settings card with the Windows commands stood in for).
  Navigation and layout: `t15_nav.mjs` (the strip staying put, the slide on a 3,000-note page, the
  handles, wide mode, the ⋯ and right-click menus, dragging favourites with config.edn checked byte for
  byte, folding days and reference groups, the note menu's size, the preview, phone).
- On a real Windows computer: `lean-outliner.exe --check <notes folder> <out.json>` is read-only; start
  the app with `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9222` to drive it over CDP
  with Node (while that port is open, any program on the computer can drive the app and read or change
  its notes: only with a throwaway notes folder, and close the app afterwards). Never test against a
  real notes folder: use a throwaway folder and delete it. Any test exe
  re-points the `leanoutliner://` link handler (HKCU\Software\Classes\leanoutliner\shell\open\command)
  to itself: put it back to the installed `"%LOCALAPPDATA%\thinky\lean-outliner.exe" "%1"` afterwards.
  The capture box always adds to the notes folder in `last-vault.txt` (the real one) and takes the
  keyboard when it pops up, so an Enter meant for another window can add a line: only open it on purpose,
  and check the day's journal afterwards. Never run CI's capture-box or shortcut-key self-tests on your
  own computer (they use the clipboard and press keys). A portable/test exe never touches the installed
  shortcut-key helper (`at_start` is for the installed copy only), but its Settings → Save key would make
  a Start-menu shortcut with that key (the portable way).
- Android: put `[android-test]` in a commit message (main or `wip/**`) → `.github/workflows/android-test.yml`
  runs a debug x86_64 build on an emulator (scripts/android_test.sh; its numbered steps say what each checks; 320x640
  screen) and force-pushes screenshots, log and the gzipped
  system log to the `android-test-results` branch (`git fetch origin android-test-results:refs/remotes/
  origin/android-test-results`). The log ends with PASS/FAIL lines; any FAIL fails the job. The emulator
  is plain Android (`target: default`, no Google Play services): with them it often stalled and Android
  killed the app with it ("depends on provider ... FontsProvider in dying proc"), even with EmojiCompat's
  start-up removed. If a run still fails that way, re-run it (`gh api -X POST repos/.../actions/runs/<id>/rerun`).
  Never install a wip build on a computer or phone you use: on Windows it trusts only that run's
  throw-away update key, so it would refuse every real update; wip and debug APKs aren't signed with the release key, so
  releases can't update them. Test with the portable exe.
  Artifact/release downloads are blocked from the cloud workspace.
- Index cache: `<app cache dir>/vault-<hash>.json` (file stamps + text); startup only re-reads changed
  files; the cache is written when the app hides/quits (or after ≥20 outside changes). Beside it,
  `pages-<hash>.json`: the page list for quick capture (review L5, Build 61), written with it.
  Opening (`App::load`, also `open_read_only`) reads every file's notes on several threads at once
  (`parse_parallel`, one per core up to 8; one after another under 200 files and in a web browser),
  then fills the index file by file in sorted order (`Vault::upsert_parsed`), so the result is the
  same as before (tests/big_folder.rs).
- GitHub Actions (`.github/workflows/build.yml`): tests + speed check, Windows (NSIS + portable exe),
  Android (APK), size check (each size also a notice, readable from the release job's annotations:
  `gh api repos/srikanth-iyer/thinky/check-runs/<job id>/annotations`); on main a Release "Build N" (N = one more than the newest release, from
  the `number` job, the newest here or on the old downloads repo; the app's version is ui/version.js's `VERSION`, which the update
  check compares, Build 41 on) on this repo, where the app looks for updates from Build 34 on (at start, every 2 hours and when
  the window comes back: `core/src/update.rs`
  `DOWNLOADS`, app.js `checkUpdate`, MainActivity's APK address). Build 33 and older look on the old downloads repo
  `srikanth-iyer/lean-outliner-releases`, so Build 34 was published there too, the last one (its tags stop at build-34; nothing
  publishes there now, and the step that did went in Build 61; that repo stays readable, and the Rename check needs its Build 31). `wip/**` branches build without publishing — use them to check Windows/Android compile. GitHub's
  builds take time (~27 minutes for a full build + phone test): batch features into one
  build, run the phone test once per release candidate; a newer push to a wip branch stops its older
  run (`concurrency`, never on main; the phone test's is on its job, so a push that skips it never
  stops one that's running).
  Release notes = the head commit message (trailers and `[android-test]` stripped), so write it for the maintainer.
  The Windows job also runs `lean-outliner.exe --capture-box-selftest $RUNNER_TEMP` (capture_box/
  selftest.rs: only in a fresh `<dir>\capbox-selftest` of its own, with a throwaway notes folder and
  cache, checked to be the cache in use before any box opens; four boxes worked by messages and clicks,
  plus the program started a second time for the "press the shortcut again" check); a failure fails
  the job. Its notice gives the ms from the program's start to the box on screen (`gh api
  repos/srikanth-iyer/thinky/check-runs/<job id>/annotations`); wip builds keep its pictures and
  result.txt on the `capture-box-shots` branch (pushed by the small `capture-shots` job: the build job
  can only read). The size check also notes each file's size there. Then `lean-outliner.exe
  --hotkey-selftest $RUNNER_TEMP` (hotkey/selftest.rs: a fresh `<dir>\hotkey-selftest` with its own
  notes folder and cache, LOCALAPPDATA pointed there for the helper and its boxes, its own Run value
  "Lean Outliner shortcut key (self-test)", removed after): saving a key (helper up, Run, hotkey.txt,
  update's other-copies check 0), its memory, libraries (no webview) and CPU while waiting, SendInput
  of the key → box on screen within 1 s (ms in the notice), a changed key taking over, a key the test
  holds (refused, old helper kept, problems log, an old .lnk with it kept byte for byte and `fallback`;
  a helper still trying for it: in `helper_pids`, not an other copy, `starting`, quits at once when
  asked; then `why` shown, and Try again working once the key is free), an old .lnk's
  key moving over, the real Start menu with Explorer (GitHub only: a test .lnk made with a key, then
  moved; Windows' slow path must not fire too), Remove. Its notice: box ms, helper KB; NOTE lines in a
  second notice.
  Signing (public repo, Build 34 on). No secret is a file in the repo or a repository-level secret.
  Two environments, each allowed only for `main`: `release` (no reviewer since Nov 5, 2026 and no wait since Nov 15, 2026; secrets
  `ANDROID_KEY_PASSWORD`, `ANDROID_KEYSTORE_B64` = the locked Android keystore in base64, `UPDATE_KEY_PEM`
  = the locked P-256 update key as PEM text) and `publish` (no secrets: it held `RELEASES_TOKEN` for Build 34 only). The keys were made once (Oct 26, 2026) and must
  never be replaced: phones refuse an APK signed with another certificate, and installed Windows apps
  refuse an installer signed with another update key. Jobs: `update-key` (no secrets) gives the build
  the update key's public half: on main `ci/update-key.pub` (checked against the newest signed release's
  .sig here or on the old downloads repo, whichever is newer), on wip a throw-away key made in that run (its private half passed to
  `sign-wip` as a one-day artifact). `windows` and `android` build with no secrets and a read-only token, upload what they built
  straight after the build and give its SHA-256 as an output (`sums`); `sign`, `sign-wip`, `verify` and
  `release` check every file they get against those (and `release` the signed APK and .sig against
  `sign`'s), so no other job of the run can swap one. The Rename check (the real Build 31 installer,
  downloaded, then this one over it) is a job of its own, `rename-check`, that gets only the uploaded
  installer and feeds nothing into signing; a release waits for it. It runs the old installer only if its
  SHA-256 is Build 31's genuine one, pinned in the workflow (its .sig checked with ci/update-key.pub, Oct 31).
  On main, `windows` and `android` restore no build cache (Swatinem/rust-cache only on wip branches), so
  nothing another job or run put in a cache can reach what is signed. `prev-cert` (main, no secrets) reads
  the newest release APK's certificate.
  `sign` (main only, once every test passes; a fresh runner with only scripts/, tauri.conf.json and ui/version.js, no build
  tools) writes the keys from the secrets into the runner's temp folder (umask 077, deleted on exit),
  checks the update key matches `ci/update-key.pub`, reads the version from ui/version.js
  (`update_sig.py version`; refuses if the build claims another), signs the installer
  (`thinky-update.sig` with the version and build N for Build 41 on; `thinky-setup.exe.sig`, and `LeanOutliner-setup.exe.sig` for
  the same bytes under the old name, with 0.1.N from `update_sig.py legacy N` for Build 40 and older; checked
  with `update_sig.py check`; also one with another key, for `verify`) and the APK, whose certificate
  must equal `prev-cert`'s (it opens no downloaded file while it holds the keys), then the signed APK's
  `thinky-apk.sig` (`sign-update`, same key; checked with `check-update` and `apk-check`), and the Google Play bundle
  `thinky-play.aab` with the APK's key (jarsigner, checked to carry the APK's certificate). `sign-wip` does the same with throw-away keys.
  `verify` (windows) runs the shipped exe's `--verify-update` on the signed installer (must pass) and on
  a changed copy, another build number, an edited version and another key (must fail). `sizes` reports
  sizes; `release` (main only, environment `publish`; its first step after the checkout, `scripts/release_check.py
  unpublished N` then `version --main`, stops if the tag build-N exists or a release build-N or newer is here or on the old
  downloads repo, and repeats the version check: audit finding 11, a re-run of an older cancelled run reuses its build number
  and skips `number`; so a release that failed half-published is finished by a new run, not a re-run) publishes here. Build numbers follow the newest release here or on the old downloads repo
  (`number` refuses to start below build 33; so does `prev-cert` look in both). Pull requests run
  only `pr.yml` (the checks listed at the top of this section that need no Windows, the phone or a browser, plus
  Clippy with its correctness and suspicious lints stopping it; no secrets, never `pull_request_target`). Every action is pinned to a
  commit; Dependabot proposes updates; Cargo.lock is used as is (`--locked`, `cargo fetch --locked`) and
  npm installs without install scripts; `deny` runs cargo-deny (deny.toml): a security advisory holds the
  release back (`sign` needs `deny`), licences, bans and sources only report. Release lists are read with
  `gh api --paginate` (all pages, not only the newest 100). The first build with updates is installed by hand.
- Versions and changelogs (rules from Build 40 on). Version numbers (he decided, Nov 9): the version's first number = released to the public, the middle = big changes,
  the last = small ones, back to 0 when the middle goes up. Versions given afterwards (he agreed, Nov 9; CHANGELOG.md's
  headings): 0.1 = Builds 1–22, 0.2 = 23–28, 0.3 = 29–31, 0.4 = 32–38, 0.5 = 39–50 (Build 40 = 0.5.1, Build 41 = 0.5.2, Build 50 = 0.5.11), 0.6 = 51–66 (Build 66 = 0.6.15), 0.7 = 67 on (Build 67 = 0.7.0, a big change: motion redone across the app).
  Since Build 41 the version is `ui/version.js` `VERSION`, set by hand with every build (with CHANGELOG.md's heading),
  and it is the app's real version: ci_version.py stamps it into tauri.conf.json (and Android's versionCode =
  major·1,000,000 + minor·1,000 + patch, so it rises with it) and writes `ui/build.js` `BUILD` = N (null in the repo:
  dev and tests show "(preview)"); update_sig.py `version` reads it (`app_version`, one rule for the build, the
  signature and the release title "Build N · version X"). Updates compare versions (he decided, Nov 9: any part may go
  up): app.js `checkUpdate` offers the newest release when the version in its title (`releaseVersion`) is higher
  (`higherVersion`); Windows reads `thinky-update.sig` (core update.rs `UPDATE_SIG_FILE`, `update_text`: its own first
  line "thinky-update-2", the version and "build N" signed, `update_text_to_verify`: made for the build asked for,
  version higher than its own); Android needs a higher versionCode (MainActivity, unchanged). Every release still
  carries `thinky-setup.exe.sig`/`LeanOutliner-setup.exe.sig` signed the old way with version 0.1.N (`legacy N`),
  which Build 40 and older read (they want a version ending in the build number); Build 41 was the bridge. CI: the
  `number` job refuses (main) or warns (wip) when VERSION isn't higher than the newest release's title; `sign` refuses
  an APK whose versionCode isn't higher than the last release's (`prev-cert` reads it); `verify` runs
  `--verify-update` (old kind) and `--verify-update-newer` (thinky-update.sig) cases. Suggest which number to raise.
  (Builds 34–40's titles were renamed by hand on GitHub, Nov 9; the cloud session's gh can't edit releases.)
  CHANGELOG.md gets a section for every release (Builds 38 and 39 were added late).
  Website changelog (he asked, Nov 10): every release ALSO adds its entry at the top of `site/changelog.html` (the
  public page at srikanth-iyer.github.io/thinky/changelog.html), in the same commit as CHANGELOG.md: heading
  "Build N · version X (Month Year)" and a short <ul> of 2–6 plain one-line points (shorter than CHANGELOG.md, no
  "Under the hood" detail; escape & as &amp;). Builds 38–42 were added late (Nov 10). New site pages go in `site/sitemap.xml`.
- The website's "Try it" demo (Build 60, he asked Nov 25, 2026: add it to the site and keep the site's pages about the
  app): `site/` is published with the demo at `/try/` by `.github/workflows/pages.yml`, which runs after each release
  (`workflow_run` of `build`, a push's on main), on a push touching site/ or web/, and by hand. It builds the demo from the
  newest `build-N` tag (from main only before a release has web/), with `web/build-demo.sh` (ui/ + `web/demo/` +
  the core for wasm32-wasip1 from `web/core-wasm`), and publishes only if `web/demo-test.mjs` passes (Chromium via
  Playwright from /opt/npm-tools: it starts on the journal with the intro notes, links "Start here", keeps a typed note
  over a reload, no page errors; laptop and phone). `web/demo/web-core.js` (the core in the page, its notes in
  localStorage under `SAVED`; `INTRO` = the first notes, in his words) and `web/demo/wasi/` (the WASI file layer) stay
  out of ui/ so the app doesn't pack them; ui/api.js imports web-core.js by a name the type check doesn't look up.
  Core changes for wasm: jobs run one at a time (app.rs, app/history.rs), `crate::process_id()` (lib.rs) is 1.
  A change to the demo's first notes needs a new `SAVED` key, or returning visitors keep the old ones.
- The website's looks (Build 60, he asked Nov 25, 2026: the home page in thinky's outline form, "and also maybe allow it
  to have different looks"; whole site in the app itself: advised against, for load time, search and direct links):
  `site/index.html` is an outline (`ul.outline`, `li.h` for a heading note, a `.props` box); `site/style.css` reads
  only the app's look tokens (`--bg`, `--ink`, `--accent`, `--font-body`…, through its own `--s-*` names, with the
  old warm colours as fallback). pages.yml runs `web/site-looks.mjs` (from main) on the same release as the demo: it
  copies ui/skins.css, fonts, skins/ pictures (also to the site's root: browsers resolve a look's `url(skins/…)`
  next to style.css) and the wordmark into `look/`, and reads `ALL_SKINS` out of ui/app.js, kept to `WEB_LOOKS`,
  into `look/looks.js`. Online only Plain and Plain night (he asked, Nov 25: "just keep the plain and the plain
  night. That is light, dark, or system"): `WEB_LOOKS` in ui/app.js; in the demo (`isWebDemo`, api.js) `SKINS` is
  only those, the sidebar's Look offers Light/Dark/System, and boot.js paints them first. The app keeps all looks.
  `site/look.js` (in each page's head) sets `data-skin` before paint and builds the "Look" menu into `#looks`
  (just Light/Dark/System when there is one look of each kind); it saves `lookMode`/`skinDay`/`skinNight` as the
  app does, so site and demo (same origin) share a look.
  With nothing saved the site follows the system with Plain / Plain night.
  `site/nav.js` (deferred, each page) adds the side menu like the app's sidebar (he asked Nov 25): Home, Try it,
  the page's own h2 sections (ids made from their words) and the other pages; fixed at the left from 1000px,
  a ☰ drawer below. The home page's Try it box sits after the intro, a light left-line box (he asked Nov 25).
- The browser extension's stores (Build 59, he asked Nov 23, 2026: "automate them as much as possible"):
  `.github/workflows/stores.yml` runs when `build` passes on main (a release; `workflow_run`, only a push's) and by
  hand (Actions → stores → Run workflow, main only). `scripts/extension_store.py zip` makes the store package
  (browser/ without manifest.json's `key`, dot files left out, sorted, one fixed time: the same files make the same
  zip; kept as the run's artifact `thinky-highlights` for 30 days), then `edge` and `chrome` each send it only when
  that store doesn't show this version yet (Edge: its public `getproductdetailsbycrxid` answer; Chrome: fetchStatus'
  published and in-review versions): Edge's REST API v1.1 (`Authorization: ApiKey`, `X-ClientID`; upload to the
  draft, wait, publish with reviewers' notes made from the package's own manifest, wait), the Chrome Web Store API
  v2 (upload, wait, publish). A store not set up (its settings missing) or still reviewing an earlier version
  (Edge `InProgressSubmission`; Chrome refusing an upload while one is in review) is a notice, and the next
  release's run tries again; anything else fails the step with the store's own words (the app's release is
  unaffected: it is a separate workflow). Settings: environment `stores` (main only): secret `EDGE_API_KEY`
  (Partner Center → Publish API; lasts 72 days, Microsoft emails before it ends; a refused key says how to renew
  it), vars `EDGE_CLIENT_ID`, `EDGE_PRODUCT_ID`, `CWS_PUBLISHER_ID`, `GCP_WIF_PROVIDER` (projects/<number>/locations/
  global/workloadIdentityPools/<pool>/providers/<provider>), `GCP_SERVICE_ACCOUNT`. Chrome has no stored key:
  the job's `id-token: write` gives GitHub's sign-in token, Google's STS swaps it (the provider only accepts this
  repository in the `stores` environment), and `generateAccessToken` gives the service account (linked in the
  Chrome Developer Dashboard → Account) a 10-minute token for the chromewebstore scope only; masked in the log.
  No third-party action, nothing installed. The version rule: `number` runs `release_check.py extension`
  (browser/ compared file by file, by git's blob ids, with the newest release's tag; changed → manifest.json's
  version must be higher: main stops, wip warns). So with every change to browser/ raise its version (1.1.2 in
  Build 59: the Nov 21 change had shipped as a second "1.1.1"). Tests: scripts/extension_store_test.py (stand-in
  stores, no network), release_check_test.py; both in CI's `test` job and pr.yml. The store ids are clip.rs's.
- Google Play's closed test (he asked, Dec 17, 2026: each release to the Play test on its own). stores.yml's `play` job
  (its own job, same runs and `stores` environment) downloads `thinky-play.aab` from the release (after a build: the
  newest build-N, only if its tag points at the built commit; by hand: the number typed in Run workflow, or the newest)
  and runs `scripts/play_store.py upload`: Play Developer API v3 in one edit, track `vars.PLAY_TRACK` ("alpha" = Play's
  own Closed testing track), release named "Build N · version X", status completed, versionCode from the title by
  ci_version.py's rule (checked against what Play reads from the bundle). Skips when the track already has that code
  or Play has a higher one; a bundle Play already has is only put on the track. PLAY_TRACK unset = "not set up" (the
  on-switch). Sign-in: the same Workload Identity Federation as Chrome (`google_token(scope=…)`, scope androidpublisher),
  so no key is stored; the service account is invited in Play Console with release rights for thinky only, and the
  Google Play Android Developer API is on in its Cloud project. Tests: scripts/play_store_test.py (CI `test`, pr.yml).
  Play App Signing uses the release key, so a Play install and the GitHub APK carry the same certificate.
- Pull before pushing.

## Android extras
The Google Play version (Build 42, he said go Nov 10; tested by t13_update "the Google Play version"). CI's
`android` job builds the APK, then runs android_overlay.py again with `THINKY_PLAY=1` and builds `thinky-play.aab`
(Play takes bundles): no REQUEST_INSTALL_PACKAGES, no UpdateReceiver, no `LeanAndroid.update`/`installUpdate` (Play apps
may update only through Play), `LeanAndroid.fromPlay()` true → app.js `checkUpdate` asks GitHub nothing and About says
"Updates come from Google Play" (`play` stage). Since the outside review (claim 10a) the updater's code isn't in the Play
bundle at all: android_overlay.py `without_updater` cuts MainActivity.kt between its `// ---- updater…` / `// ---- end of
the updater…` markers (and the UpdateReceiver to the end of the file), drops imports no longer used and sets
`const val PLAY` (`__PLAY__`); android/test/overlay_test.py checks both shapes. `sign` signs the bundle with jarsigner and the same release key (Play's
upload key; its certificate must equal the APK's; its manifest checked for the install permission; `android` also
searches its DEX for the updater's code, `releases/download` and `PackageInstaller$Session`, review claim 10c); `sign-wip` with the
throw-away key; `release` publishes it with the others (8 files with thinky-apk.sig, 11 with the old names). Play App Signing reuses the
release key (he chose it, Nov 10): it is already set up in Play Console (Play's app signing key has the release
certificate's SHA-256, checked Nov 22, 2026), so the export workflow (play-key.yml, PEPK) and Play's encryption key were
taken out (he asked, Nov 22). Package name on Play: `com.srikanth.leanoutliner`.
Home-screen widgets in `android/kotlin/JournalWidget.kt`: today's journal (to-dos due *today* only, under
"DUE TODAY", then the day's notes; since Build 46 drawn as the app draws them, `Journal.styled`: bold,
italics, strike, highlight on the look's `--mark-bg`, code and $TeX$ in a fixed-width font, headings a size up,
page links, #tags and web links in the look's `--link` (sent by `setWidgetText`, before `setWidgetColors`), a
to-do word as a box (done/cancelled struck through and faded; DOING/NOW/WAITING a bold word in the accent);
a ((reference)) "…"; he asked for the app's graphics too (Nov 12): each row (`Journal.row`, layout widget_item:
`item_mark` + `item_text` + `item_pic`) has its to-do box as a drawing (`Journal.drawn` → `box`;
drawable/widget_box_open|done|cancel, the dot widget_dot, white and tinted by `setColorFilter`: open and
cancelled in the faint colour, ticked in the accent with the tick cut out) and the note's first picture in
assets/ as a small copy (`Journal.thumb`: ≤160×72 dp and ≤ `Checks.THUMB_PIXELS` = 100,000 pixels, sampled while
decoding until both sides fit (`Checks.sampleSize`: a tall screenshot too), JPEGs as RGB_565, EXIF-turned; `row` sets all
three views' visibility every time, as rows are reused; `assetName`: a
plain name right in assets/ only, as app::asset_file; web pictures keep their name), at most `THUMBS` = 6 in
the list (Android allows a widget's pictures about one screenful of memory); formulas stay their TeX: the home
screen draws widgets from text, pictures and lists only (RemoteViews); checked by android_test.sh 7c,
`LeanAndroid.testWidgetText(note)` → words, spans, box, picture width) and `QuickAddWidget`, a 1x1 round "+" in the look's accent colour. QuickCaptureActivity (both
widgets' "+" and the share sheet's "Add to journal", text or pictures, Logseq quick-capture format;
always shown, nothing added until Add): since Build 39 a compact card near the bottom in the look's colours
(he picked "A · compact composer"): a small "Add to <page>" line with the 16dp logo, the words with no box of
their own (one line, grows to 8), one row of tool chips ([[ ]], #, to-do, new line, paste; each its own fill
and 1dp edge, 6dp apart, 36dp tall) and a round 44dp Add (content-desc "Add", greyed until there's
something to add, `addState`); a preview of a shared picture (EXIF-turned). They read what the app stores via `setWidgetConfig`,
`setCaptureConfig`, `setWidgetTasks` (`{day, tasks}`: a list worked out on another day isn't shown) and
`setWidgetColors` (called by `App.setSkin` at every start and look change, with `lookColors()`: the
colours as seen, #rrggbb, which `Color.parseColor` always reads; `JournalWidget.paint` /
`QuickAddWidget.paint` put them on the widgets: background, title, "+", empty line; the list's rows
take ink/faint in `Factory.onDataSetChanged`; the one-tap "+" its circle; `Journal.refresh` repaints
both). The emulator test proves it (step 7b: five looks, light and dark, against the test-build-only
`LeanAndroid.testWidgetColors()`, which applies the same RemoteViews to real views and reads the
colours back). Adding uses the app's own Rust code, no Kotlin copy of its rules (Build 32; a copy had drifted: it put
an "Inbox" note into the file of a page "Mail" whose file was inbox.md): `android/kotlin/LeanCore.kt`
loads the app's library itself (`System.loadLibrary`, the `[lib]` name of src-tauri/Cargo.toml, which
android_overlay.py fills in for `__RUST_LIB__`; a no-op when the app runs in that process) and calls
`LeanCore.capture(json, bytes)` = `Java_com_srikanth_leanoutliner_LeanCore_capture` in
`src-tauri/src/android_capture.rs` (the `jni` crate tao/wry already use, Android only; the overlay
checks the name against the package and adds an R8 keep rule; tests in that file run on any
computer) → `capture::capture_to_usual` (words; the quick capture page found as the app finds it,
`App::capture_to_page` from the folder opened read-only) or `save_asset_file_at` + `asset_markdown` +
`capture::capture_media_to_usual` (pictures: the media template; its own extension, else its type's
from Android; a picture copied by a try that then failed is added by its link next time, not copied
again). Kotlin passes the app's own cache/data folders (cacheDir/dataDir, as Tauri gives the app),
the phone's day and time; "where" gives the pop-up's "to …" line from config.edn. On helper threads;
a failure shows its reason in the card (`qc_error`) and keeps the text. The emulator test's step 15
proves it with the app stopped (the Inbox/Mail case). `LeanAndroid.print` opens Android's print / save-as-PDF screen; `setBarColors` paints
the status and navigation bars in the look's page colour (remembered for the next start); `leave` sends
the app to the home screen. Back: the app takes it via `window.__TAURI__.app.onBackButtonPress`
(`App.onBack`): close what's open (`closeTop`: pop-ups, search, look list, drawer, editing), else back a
page, else leave. Without "all files access" a folder opens with no notes (`App.noAccess`): Journals and
Settings say so (`accessCard`), the folder picker waits for it, and coming back with access re-opens it.
Quick Settings tile "Add note" (`android/kotlin/AddNoteTile.kt`, a `TileService` in the overlay's
COMPONENTS): opens QuickCaptureActivity and closes the shade (PendingIntent on Android 14+, `unlockAndRun`
when locked). App icon long-press shortcuts Today / Add note / Search: dynamic, set by
`MainActivity.publishShortcuts` at each start (manifest ones always start with CLEAR_TASK, which would
restart the open app); action MAIN + extra `open=today|search` (MAIN: tao reads VIEW/SEND intents itself,
and MAIN matches the launcher filter, so `am start` can send it too); Add note goes straight to the pop-up.
MainActivity keeps the pick until the page takes it (`LeanAndroid.takeShortcut()` in `App.openShortcut`,
called at the end of `start()`, or from `onNewIntent` via evaluateJavascript); `LeanAndroid.showKeyboard()`
brings up the keyboard for the search box (WebView focus() alone doesn't without a tap).
One-click update: `LeanAndroid.update(tag)` (Android 8+: first opens "Install unknown apps" for the app
and carries on in `onResume` once allowed) downloads build N's `thinky-apk.sig` (since the outside review's
item 3, Nov 21, 2026; none = refused, nothing downloaded) and `thinky.apk` into
`<cache>/update-apk`, checks the signature file first (`Checks.apkSigProblem`, the rules of core
`update_text_to_verify` in Kotlin: for thinky.apk and build N, version higher than the app's versionName,
the download's SHA-256, ECDSA P-256 good with `UPDATE_KEY` = the update key's public half that
android_overlay.py writes in from `LEAN_UPDATE_KEY`, empty = every update refused; tested by
android/test/ChecksTest.kt with a fixture made by update_sig.py, and scripts/update_sig_test.py), then
that it's this package with a higher versionCode and (`signedLikeThisApp`, failing closed
since the outside review's claim 12: Android 9+ every signer of the download among this app's, below 9 the same
signatures; anything unreadable is a no) the same signing certificate, reports `lean-update` events (permission, download %,
check, ready, install, confirm, done, error) to the page and keeps the newest one (`lastUpdate`, read by
`LeanAndroid.updateState()`: when Android started the app again while "Install unknown apps" was open,
onResume carries on before the new page listens, so app.js, once `start()` is done, loads settings.js and
`resumeAndroidUpdate` acts on that state, "ready" only once; the outside review of Dec 21, 2026, item A2);
the page saves, then `installUpdate()` abandons
this app's earlier sessions (`mySessions`) and writes a PackageInstaller session; `UpdateReceiver` (not
exported) starts Android's "Update this app?" box and reports its answer. Android itself refuses an APK
not signed with the release key (the `ANDROID_KEYSTORE_B64` secret, never in the repo): that is the genuineness check (ours only says it sooner).
Android doesn't restart the app. `testInstallSelf` (debuggable test builds only) hands the installer the
app's own APK. The emulator test (step 11) downloads the newest real release and expects the app to
refuse it (debug key), then hands over its own APK, sees Android's installer ask, cancels, and expects
"cancelled"; it also leaves a notice in the job's annotations (the results branch is shared: the newest
run wins).

