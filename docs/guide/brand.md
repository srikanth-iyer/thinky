# The name, the icon and the installer's rename

One of the guides listed in `AGENTS.md`; read that first. "Above" and "below" can mean another guide:
search `docs/guide/`.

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
