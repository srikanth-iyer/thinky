# thinky (Lean Outliner) — architecture map

**Read this first, before building anything new.** It is the top-down map: what programs exist,
what runs in the background on a Windows computer and an Android phone, what the app leaves outside its own folder,
and which file owns which job. `AGENTS.md` has the rules and `docs/guide/` the details and history of each
part; this file tells you which part to look up there.

Written Oct 29, 2026 (Build 31) and kept up since; the parts and jobs listed were checked against the code again on Dec 22, 2026. When you add or remove a component, a background
process, or a footprint outside the repo, **update this file in the same commit**.

> Name: "thinky" (hand-lettered wordmark, picked late Oct 2026) is what the screen, the installer and the
> downloads say now. The hidden identifiers never change (`com.srikanth.leanoutliner`,
> `leanoutliner://`, cargo `lean-outliner`, repo names), so updates install over old builds.

---

## 1. The big picture

```mermaid
flowchart LR
  subgraph Laptop["Windows computer"]
    HK["lean-outliner.exe --hotkey<br/>(shortcut-key helper, running while a key is set)"]
    BOX["lean-outliner.exe --capture-box<br/>(native Win32 box, one-shot)"]
    APP["lean-outliner.exe<br/>(main app: Tauri + WebView2)"]
    EXT["Browser extension, Edge or Chrome<br/>(highlights, Send to today's journal)"]
    HK -- "key pressed" --> BOX
    EXT -- "native host: exe started by the browser" --> VAULT
  end
  subgraph Phone["Android phone"]
    AAPP["thinky APK<br/>(Tauri + Android WebView)"]
    WID["Journal widget · + widget ·<br/>Quick Settings tile · share sheet"]
  end
  VAULT[("Notes vault<br/>Logseq Markdown files<br/>D:\\Notes")]
  APP <--> VAULT
  BOX --> VAULT
  AAPP <--> VAULT
  WID --> VAULT
  DRIVE["Google Drive for desktop /<br/>Drive Sync (phone)"] <--> VAULT
  LOGSEQ["Logseq"] <--> VAULT
```

Key idea: **the notes vault is plain Logseq Markdown files, and many writers touch it** (this app,
the capture box, the phone widget, Logseq, sync apps, other tools). The app never assumes
it is the only writer: every save carries the version it started from and merges or shows a clash.

---

## 2. One program, many jobs (Windows)

There is a single executable, `lean-outliner.exe`. What it does depends on how it's started
(`src-tauri/src/main.rs`; real order checked there: started by Edge or Chrome for the browser extension,
`--hotkey`, `--hotkey-selftest`, `--capture-box-selftest`, `--check`, `--verify-update` / `--verify-update-newer`,
`--capture-box`, a `leanoutliner://` link, else the app):

| Started as | What it is | Web engine? | Lives in |
|---|---|---|---|
| `chrome-extension://<id>/ …` (Edge or Chrome starts it) | The **browser extension's receiver** (native messaging): answers our extension's messages on standard input and output, then exits; any other extension gets nothing. | No | `src-tauri/src/native_host.rs`, rules in `core/src/clip.rs` |
| `--hotkey` | The **shortcut-key helper**. Sits asleep, waits for the capture key, starts `--capture-box`. Started with Windows (installed copy only); quits at once if no key is set (`hotkey.txt` empty). | No | `src-tauri/src/hotkey.rs` |
| `--capture-box` | The **"Add to journal" box** (Spotlight-like). Native Win32 window, appears in ~40–120 ms, adds one note, exits. Uses worker threads (opening the vault read-only for the page list, adding, pasted picture → PNG) and reads the clipboard to pre-fill. | No | `src-tauri/src/capture_box/` (`files.rs`: clipboard, file picker, PNG), rules in `core/src/capture_box.rs` |
| `leanoutliner://capture?…` | Nothing since Build 34 (any web page can send one; the bookmarklet that made them is gone). The program exits at once. | No | `main.rs` |
| `leanoutliner://page/<name>`, `…/note/<id>` (or any other non-capture `leanoutliner://`, `Link::App`) | Hands the link to the open app and quits; if none is open, starts the app on that page. | Only if it starts the app | `src-tauri/src/links.rs` |
| `--check <vault> <out.json>` | Read-only health check of a vault. | No | `core/src/app.rs` `check_vault` |
| `--verify-update <exe> <sig> <N>`, `--verify-update-newer` (`thinky-update.sig`) | CI only: would the app accept this installer as build N? | No | `src-tauri/src/update.rs` |
| `--hotkey-selftest <dir>`, `--capture-box-selftest <dir>` | CI only. **Never run on your own computer** (they press keys / use the clipboard). | — | `hotkey/selftest.rs`, `capture_box/selftest.rs` |
| *(no arguments)* | The **main app** window. | Yes (WebView2) | `src-tauri/src/lib.rs` + `ui/` |

On Android there is one app (the APK) plus Kotlin extras (section 4). The Google Play version (`thinky-play.aab`, Build 42) is the same app built with `THINKY_PLAY=1`: no one-click updates (Play updates it; the updater's code, permission and receiver are left out of the bundle by `android_overlay.py`), `LeanAndroid.fromPlay()` true.

---

## 3. What runs in the background (the part new work keeps missing)

### On the laptop, at any moment

| Thing | When it runs | How to spot it | Why it exists |
|---|---|---|---|
| **Shortcut-key helper** `lean-outliner.exe --hotkey` | From Windows start-up while a key is set (installed copy only; exits at once if `hotkey.txt` is empty) | Hidden message-only window, class `LeanOutlinerHotkey`, title `Lean Outliner shortcut key: <key>` (or `… (starting)`) | Windows' own shortcut-key way took ~3 s; this answers in ~0.1 s. Uses 52 KB RAM, no CPU, no polling. |
| **Start-up threads** (inside the main app, every start: `lib.rs` `setup`; Windows only) | Once per start | — | `hotkey::at_start` (installed copy only) checks and **repairs** the helper: may start one, rewrite the Run value, write `hotkey.txt`, delete the old `.lnk`. `update::tidy` clears an old download. `native_host::refresh` renews the browser extension's files once set up; `ai::sweep_temp` clears an AI request's leftover files. `win::register_link_handler` points `leanoutliner://` at *this* exe. |
| **Link listener** (inside the main app) | While the main window is open | Hidden window class `LeanOutlinerLinks`, title "Lean Outliner links" | Lets a clicked `leanoutliner://page/…` link reach the open app instead of opening a second one. |
| **File watcher** (a thread inside the main app) | While a vault is open | — | Notices `.md` changes in `pages/` and `journals/` (sync apps, the phone, other tools) within ~400 ms and tells the page (`lean-files` event → `rescan`). Windows change notifications / inotify on Android (folders inside, and ones made or moved in later, too); dot-files ignored. A watch replaced by a newer one (another vault, reloaded settings) ends within about a second. The page *also* rescans when the window regains focus or becomes visible (and polls every 30 s under the dev server). |
| **Safety-copy thread** (inside the main app) | Once, in the background after a vault opens | — | Copies recently changed notes into `.thinky/.safety-<device>/` (`logseq/` in an older folder) inside the notes folder (falls back to the app's data folder only when the notes folder can't be written; docs/guide/core.md, "app/safety.rs"). |
| **Backup check** (inside the page; laptop, only when backups are turned on) | A minute after the notes folder opens, then once an hour | `git` or zip work only when a backup is due | Settings → Safety; core `app/backup.rs`, `ui/app.js`. |
| **Close guard thread** | When the window is closing | — | Gives the page 5 s to save (`lean-close`), then saves the index cache (if the app's lock is free within a second) and exits anyway. The main window never closes by itself: a second click on × while it saves is ignored (`shell_rules::close_step`). |
| **AI requests** (Build 51, optional: only once Settings → AI is set up) | Only when the person presses one of the AI features (Polish note, Picture to text, Ask about this page, Suggest links, Suggest aliases and a description, Suggest places), Test, or opens Settings → AI with a key saved. **Never on a timer or by itself.** | `ai_send`: one Windows curl.exe process per request (no console window), gone when it answers; Android: one thread in MainActivity | Sends what that one feature needs (a note with nearby page names and tags in use; a picture with its note's words and up to 120 page names; or one page with the notes that link to it, for Suggest links also up to 40 that only mention it; the privacy page, `site/privacy.html`, says the same) to the AI service the person chose, with their key (Credential Manager / Keystore). |
| **Update check** (inside the page) | At start, every 2 hours and when the window comes back (an answer under 30 minutes old is reused), and from Settings → About. Laptop and phone, not the Google Play version. | The check talks to `api.github.com`; "Update now" downloads from `github.com/…/releases/download` (curl.exe on Windows, MainActivity on Android) | Looks for a newer "Build N" among this repo's releases (Build 33 and older: the old downloads repo). |

Rules that follow from this:
- **Anything that must react to a key press, a link or a file change already has a home.** Add to
  the helper, the link listener or the watcher instead of starting another background process.
- **Anything that counts "is the app open?" must ignore the helper** (`hotkey::helper_pids`). The
  updater leaves it out; the installer stops it first. A new check that forgets this will think the app is
  always open.
- **Before replacing or removing the exe, stop the helper first** (`hotkey::stop`; the installer
  does it in `src-tauri/windows/hooks.nsh`).
- The helper must stay tiny: no Tauri, no web engine, no timers. Adding work there needs the maintainer's OK.
- **Every start of any copy (installed, portable, test) re-points the link handler to itself**, and
  the installed copy's start re-checks the helper. Keep that in mind when testing an exe on your own computer.

### On the phone

No background service. While the app is open it runs the same watcher and safety-copy threads.
The journal widget refreshes on its own every 30 min (`updatePeriodMillis` 1800000; the "+" widget
never) and when the app pushes new data; everything else runs only when opened.

---

## 4. Components, layer by layer

### `core/` — Rust library `outline_core`: everything that understands notes (no UI, no OS)
| File | Job |
|---|---|
| `app.rs` | `App` (an open vault) and **`dispatch(cmd, args)` = the whole API** the UI calls. Index cache, saving, rename/merge, assets, last-vault. |
| `ai.rs` | The optional AI features (Build 51): the services' presets, both request formats (Claude's, OpenAI-style), reading answers, allowed addresses (`check_base`), where a key may go (`key_header`, `key_may_go`), `send_with_curl`/`send_keyed` (used by the Windows shell and the dev server), and Polish note's fixed instructions and answer checks. Never holds a key. |
| `app/safety.rs`, `app/history.rs`, `app/pictures.rs`, `app/older.rs` | Safety copies · a page's History · finding/binning unused pictures · where a picture was used before |
| `app/captures.rs` | File quick captures: which journal notes are captures, where each belongs by plain rules, filing them (page first, then the journal) and one Undo for all of it |
| `app/backup.rs` | Optional backups (off until turned on, laptop only): dated zips, or a git repository |
| `start.rs` | A new notes folder and its first pages |
| `clip.rs` | Web highlights from the browser extension, filed on the article's page |
| `parse.rs` | Text → blocks, properties, links, tags |
| `vault.rs` | The index: backlinks, tags, properties, to-dos, search, linked/unlinked references |
| `doc.rs` | Split a file into bullets and join back; **untouched bullets come back byte-for-byte** |
| `merge.rs` | Three-way merge when someone else changed the file; clash parts |
| `search.rs` | Ctrl+K search rules (typo-tolerant page names, ranking) |
| `config.rs`, `edn.rs` | Read and edit `.thinky/config.edn` (or an older folder's `logseq/config.edn`) in place |
| `date.rs`, `task.rs`, `text.rs` | Date formats · TODO/DOING/SCHEDULED/DEADLINE · link pieces, rename, mentions |
| `capture.rs` | Quick capture: where a note goes and appending it safely |
| `capture_box.rs` | The capture box's platform-free rules (pre-fill, Enter guard, sizes, page list order) |
| `hotkey.rs` | How a key is spelled ("Ctrl+Shift+L") and reading an old `.lnk`'s key |
| `link.rs` | **The only parser** of `leanoutliner://` links |
| `update.rs` | Rules for one-click updates (addresses, signed text) |
| `log.rs` | The problems log |
| `lib.rs` | Module list, `append_bullet` (add one bullet keeping the file's shape), `key` (page-name lookup key) |

### `src-tauri/` — the Tauri 2 shell: OS glue only
| File | Job |
|---|---|
| `main.rs` | Picks the job from the command line (section 2) |
| `lib.rs` | Starts Tauri; **one command `call`** that forwards to `dispatch`, plus a few OS-only commands handled before it (`save_asset_path`, `start_link`, `reveal_file`, `set_shortcut`/`get_shortcut`, `update_*`, `browser_setup`/`browser_status`, `quit`, `platform`; see `lib.rs`). Four shared commands are special-cased there: `rescan`, `check` and `backup_now` read files without holding the lock, and `open` also starts the file watcher. The `vault://` protocol that serves pictures (four threads in turn, `shell_rules::Pool`; none over 25 MB, the limit pictures are added at, and only pictures sent as pictures, `shell_rules::picture_type`; audit finding 19). Close waits for saves (`lean-close`). The start-up threads (section 3, Windows only). |
| `shell_rules.rs` | The shell's small decisions with no Windows or Tauri in them (closing, the capture box's footer, placing and wheel, links between copies, file-size limits, the thread pool), so their tests also run where the shell can't be built (`src-tauri/pure_tests.sh`) |
| `watch.rs` | File-change watcher |
| `hotkey.rs` | The shortcut-key helper and the app's side of it (`set`, `state`, `at_start`, `stop`) |
| `capture_box/` | Native Win32 capture box (`mod.rs` the window, `ffi.rs` = the Windows functions declared by hand, once for the whole app (win.rs, hotkey.rs, update.rs, ai_key.rs, links.rs and watch.rs use it too, with its one `wide`/`wide_os` and `system_dir`); `files.rs` clipboard, file picker, picture → PNG; `selftest.rs` CI) |
| `links.rs` | Handing page/note links to the open app |
| `native_host.rs`, `android_capture.rs` | The browser extension's receiver (section 2) · adding a note from Android's pop-up through the core |
| `update.rs` | Download, check signature, run the installer (Windows' own `curl.exe` + CNG) |
| `ai_key.rs` | The AI services' keys in Windows' Credential Manager, and `ai_send` (a request sent with the key through curl.exe; core `ai.rs` builds it) |
| `win.rs` | Registry (link handler), the old Start-menu shortcut, clipboard, local time |
| `windows/hooks.nsh` | Installer/uninstaller additions (stop the helper; remove Run value on uninstall) |
| `tauri.conf.json`, `capabilities/default.json` | Window settings, the CSP (no inline scripts), window permissions |

### `ui/` — the page: plain HTML/CSS/ES modules, no framework, no build step
| File | Job |
|---|---|
| `index.html`, `boot.js` | Shell markup; settings applied before first paint |
| `api.js` | **The bridge**: `call(cmd, args)` → Tauri, or HTTP under the dev server; `listen(event)` |
| `app.js` | `App`: start-up, routing, journals/page views, sidebar, top strip, keys, looks list (`SKINS`) |
| `editor.js` | `Outline`: the block editor — typing, undo, selection, saving, clashes, dragging notes |
| `tabs.js` | Tabs and two pages side by side |
| `render.js`, `math.js` | Markdown → HTML for a note · small TeX |
| `search.js`, `commands.js` | Ctrl+K search and the Ctrl+Shift+P command list |
| `popups.js` | Suggestions, `/` menu, date picker, menus, dialogs, hover preview |
| `views.js`, `chips.js` | All pages, tags, properties, to-dos · the filter buttons on Linked references and To-dos |
| `welcome.js` | The first screen, before a notes folder is chosen |
| `settings.js` | Settings tabs (About/update, Notes, Safety, Look incl. Property display, Typing & keys incl. changing shortcuts in config.edn, Capture incl. the browser extension's set-up + shortcut key, Help) |
| `clash.js`, `history.js` | Clash screen · page History |
| `find.js`, `attach.js`, `paste.js`, `export.js`, `move.js`, `filedrop.js` | Find/replace · Show attachments on this page (Build 48) · rich paste · copy page as text · move notes between pages · files dropped from Explorer |
| `ai.js`, `polish.js`, `ai-page.js` | The optional AI features (Build 51–52): this device's AI settings, keys and sending (through the shell, never the key itself) · Polish note's ✦ and Picture to text, shown in the note until Keep · the page's Ask about this page, Suggest aliases and a description, and Suggest links (ai-page.js, loaded on first use) |
| `captures.js` | "File quick captures": the plan with its ticks, what was done, Undo, and Suggest places (loaded on first use) |
| `keys.js` | Key notation (Logseq's "mod+shift+up", "g j") against key presses; keycaps for the command list and Settings |
| `calendar.js`, `dom.js` | Month grid · small DOM helpers and icons |
| `skins.css`, `app.css` | Looks are only token values in `skins.css`; `app.css` reads tokens and never names a look |
| `liquid.js` | The glass looks (Dew, Dew night): drops of glass and small marks that join, stretch and settle, one sheet for each joined shape; does nothing in any other look |
| `own-looks.js` | Looks of the user's own: colours files in the notes folder, read into tokens (core `app/own_looks.rs`) |
| `brand/` | The icon and wordmark drawings |
| `version.js`, `build.js` | This version's number (raised by hand each release) · the build's number (written by CI) |
| `fonts.css`, `fonts/`, `skins/` | Bundled fonts (Inter since Build 31, Plex, Newsreader, Bricolage) · looks' background images |

Tauri events the shell sends the page (`api.js listen`): `lean-files` (files changed), `lean-close`
(window closing: save now), `lean-link` (a link arrived), `tauri://drag-*` (files dropped). On Android,
`MainActivity` fires **DOM** events instead, through `evaluateJavascript` (`lean-update`,
`lean-access`, `lean-ai` = an AI request's answer), which the page catches with `document.addEventListener`.

**Browser storage** (WebView2's own data lives in the app folder, section 5): localStorage `vault`
decides which notes folder the app opens (separate from `last-vault.txt`, which is for the capture
paths). Other localStorage keys: `tabs`, `updateCheck`, `skin`, `sideW`, `splitAt`, `wide`,
`linkStyle`, `recentSearches`, `pagesOpts`, `exportOpts`, `ai` (Build 51: the AI service, address, models, by:: ai, extra wishes; never the key) and more (grep `store.get`); sessionStorage:
`tabs`, `dayFolds`, `refFolds`.

### `browser/` — the browser extension (Edge and Chrome)
`background.js` (talks to the app's receiver, the context menu), `page.js` (highlighting on the web page),
`popup.html`/`.css`/`.js` (its box), `manifest.json` (its version and fixed key).

### `android/` — added on top of Tauri's generated Android project
`src-tauri/gen/` is **not committed**: CI runs `tauri android init`, then
`scripts/android_overlay.py` copies these in and patches the manifest.
| File | Job |
|---|---|
| `MainActivity.kt` | Window insets, all-files permission, the **`window.LeanAndroid` bridge** (widget config/colours/tasks, bar colours, print, keyboard, shortcuts, updates), app-icon shortcuts, `leanoutliner://` links |
| `kotlin/JournalWidget.kt` | Today's-journal widget (notes drawn with their formatting, to-do boxes and small pictures, `Journal.row`), the round "+" widget, and `Journal` (reads today's journal for the widget; the pop-up adds notes through the app's own Rust code, `LeanCore.kt` → `src-tauri/src/android_capture.rs`) |
| `kotlin/QuickCaptureActivity.kt` | The "Add to journal" pop-up (widgets' "+", share sheet, tile) |
| `kotlin/AiKeys.kt` | The AI services' keys, sealed by a Keystore key of the app's own, and sending an AI request (https only; Build 51); a key goes only to its own service's address (for "Other", the address saved with it) |
| `kotlin/SelectionCaptureActivity.kt` | "Add to thinky" over selected text in other apps (PROCESS_TEXT only; ≤ 20,000 characters, ≤ 10 a minute) |
| `kotlin/Checks.kt` | The rules above with no Android in them (where a key may go, picture sizes, front matter, selection limits, today's journal file and title), tested on a plain JVM: `android/test/run.sh`; `android/test/overlay_test.py` tests the overlay |
| `kotlin/AddNoteTile.kt` | Quick Settings tile |
| `kotlin/LeanCore.kt` | Calls the app's Rust code while the app is closed (`src-tauri/src/android_capture.rs`) |
| `res/` | Widget layouts and info XML, drawables, the pop-up's layout |
| `release.keystore` | Not in the repo: the signing key is the `ANDROID_KEYSTORE_B64` secret (locked; never replace) |

Android footprint (put in place by `scripts/android_overlay.py`): permissions MANAGE_EXTERNAL_STORAGE,
READ/WRITE_EXTERNAL_STORAGE, INTERNET, VIBRATE, REQUEST_INSTALL_PACKAGES; components JournalWidget,
JournalWidgetService, QuickAddWidget, QuickCaptureActivity, SelectionCaptureActivity (a PROCESS_TEXT filter), AddNoteTile, UpdateReceiver (class in
`MainActivity.kt`); a SEND filter (text/plain, image/*) for the share sheet and a VIEW filter for
`leanoutliner://`; `allowBackup="false"` (no Android backup of the app's settings or sealed keys); EmojiCompat's start-up removed. SharedPreferences `lean_widget` (vault, folders,
formats, capture settings, tasks, colours, bar colours, the times of the last "Add to thinky" selections); `lean_update` (the update being installed, for 30 minutes, APK only); `cacheDir/update-apk` (the downloaded
`thinky-apk.sig` and `thinky.apk`; the signature is checked with the update key before the APK is opened); app-icon shortcuts
re-published at each start.

### `scripts/` and `ci/`
`android_overlay.py` (above) · `android_test.sh` and helpers (the emulator test) · `update_sig.py`
(sign/check updates, and `apk-check` for the APK's `thinky-apk.sig`; tested by `update_sig_test.py`) · `ci_version.py` (stamps ui/version.js's version into the build, and N into ui/build.js) · `ci_report.py` (sizes) ·
`make_test_vault.py` · `extension_store.py`, `play_store.py` (send a release to the stores) · `release_check.py` (version and build
number checks) · `make_icons.mjs`, `make_wordmark.py` (icons, wordmark) ·
`bench_big_folders.ps1` (speed on big folders). `ci/baseline.json` (agreed sizes), `ci/update-key.pub` (the update key's public half; the
locked keys themselves are secrets, never files in the repo).

### `dev/` — testing without Tauri
`devserver` (`dev/src/main.rs`, hand-written HTTP) serves `ui/` and `POST /api/<cmd>` → the same
`dispatch`. `cargo run -p devserver -- <vault> [port]` (default 8765). `dev/ui-tests/`: Playwright tests
(smoke, then t1 onward, named after what they check), `run.sh` runs them all. `film.mjs` and `glitch_sweep.mjs`: every look's
movements filmed frame by frame and checked for glitches, and its screens compared with `approved/` (`docs/guide/build-and-release.md`).

### `web/` and `site/` — the website
`site/` is the website as it is. `web/` builds its "Try thinky" demo: the real `ui/` with the core compiled to
WebAssembly, running in the visitor's browser (`build-demo.sh`, `demo-test.mjs`), and copies the app's looks
for the site (`site-looks.mjs`). `.github/workflows/pages.yml` publishes both.

---

## 5. Footprints outside the repo (what the app leaves on a computer)

**Windows registry (per user, HKCU):**
- `Software\Microsoft\Windows\CurrentVersion\Run` → value `Lean Outliner shortcut key` =
  `"<exe>" --hotkey` (starts the helper with Windows).
- `Software\Classes\leanoutliner` (default "URL:Lean Outliner", "URL Protocol") and
  `…\shell\open\command` = `"<exe>" "%1"` (the link handler). **Every start of any copy — installed,
  portable, test, even the capture box — re-points this to itself.** After testing an exe, put it
  back to `"%LOCALAPPDATA%\thinky\lean-outliner.exe" "%1"`.

- `Software\Microsoft\Edge\NativeMessagingHosts\com.srikanth.leanoutliner` and `Software\Google\Chrome\NativeMessagingHosts\…`
  (default = the path of `native-host.json`), only once Settings → Capture → Browser extension → Set up was used.

**Windows Credential Manager** (Build 51, only once a key is saved in Settings → AI): one generic credential per AI
service, `thinky AI key: <service id>` (user "thinky", this computer only); Settings' Remove key deletes it. "Other
(OpenAI-style)" also keeps the address its key was saved for, `thinky AI base: other` (its key goes nowhere else).
Uninstalling leaves it (Windows → Credential Manager → Windows Credentials can remove it).

**Start menu:** `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Lean Outliner capture.lnk` — the
*old* way to get a shortcut key (made by spawning PowerShell/WScript.Shell). The installed copy
removes it once the helper holds the key; the portable copy still uses it.

**Named things Windows knows about:** mutex `Local\LeanOutlinerHotkeyStart`; hidden windows
`LeanOutlinerHotkey` ("Lean Outliner shortcut key: <key>"), `LeanOutlinerLinks` ("Lean Outliner
links"), `LeanOutlinerCaptureBox` (the box, plus a hidden owner window "Lean Outliner capture"; a
second box finds the first by class + title and hands it its words by WM_COPYDATA).

**Installed program:** `%LOCALAPPDATA%\thinky\` (per-user installer, `installMode: currentUser`;
before the rename, Oct 29, 2026, `…\Lean Outliner\`, moved by `src-tauri/windows/hooks.nsh`). Tauri's
NSIS installer adds its own uninstall entry and shortcuts; CI's Rename check covers both.

**App folder** `%LOCALAPPDATA%\com.srikanth.leanoutliner\` (Android: the app's private cache/data):
| File | Written by | Read by |
|---|---|---|
| `last-vault.txt` | the app when a vault opens (`remember_vault`) | the capture box, the browser extension's receiver, the Android pop-up (they add to this vault **without** the app open) |
| `hotkey.txt` | Settings → Capture → Save/Remove (Remove writes it empty); also `at_start`'s `ensure` (moves an old `.lnk` key over) | the helper at start (empty = off) |
| `hotkey-status.txt` | the helper when it can't take the key | Settings (shows why + Try again) |
| `look.txt` | the app when the look changes (`save_look`) | the native capture box (its colours) |
| `vault-<hash>.json` | index cache: on hide/quit, after ≥20 outside changes, after rename/merge/delete, and at start when earlier texts were kept | app start (only changed files re-read) |
| `problems.log` | anything that fails | Settings → About |
| `safety-copies/vault-<hash>/…` | the safety thread, and `keep_replaced` right before each cache write (earlier texts) | Settings → Safety copies, History |
| `update/` (Android: `cacheDir/update-apk`) | the updater | the updater (old ones tidied after 10 min) |
| `browser-extension\` + `native-host.json` | Settings → Capture → Browser extension → Set up, then each app start (`native_host::refresh`) | the browser's "Load unpacked"; the browser, to find the receiver |
| `ai/` | an AI request's body while curl.exe sends it (`ai-<pid>-<n>.json`, removed when it answers) | curl.exe |
| Android only: SharedPreferences `lean_ai` + Keystore key `thinky-ai-keys` | Settings → AI's Save key (AiKeys.kt: the key sealed with AES-GCM; Remove key deletes it) | AiKeys.kt, when a request is sent |
| WebView2 data (localStorage etc.) | the web engine | the page (section 4, "Browser storage") |

**Inside the vault** (all Logseq-compatible), in thinky's own folder: `.thinky/` in a folder thinky made
(Build 64), `logseq/` in an older one (`app::own_dir`; renaming `.thinky` to `logseq` is all Logseq needs):
`bak/` (backups/History), `.recycle/` (the bin — nothing is ever deleted), `config.edn` (edited in place),
`thinky.json`, `.safety-<device>/`; and `assets/` (pictures).
Short-lived temp files next to the files they replace: `.<file>.<pid>-<n>.tmp` (saves; ones over a
day old are removed on the first save into a folder), `.rename-<pid>.tmp`, Android's
`.capture-*.tmp`; `.list.tmp` in a safety copy. The watcher ignores dot-files, so they never show.

---

## 6. How the main pieces talk

- **A request:** page → `api.js call(cmd, args)` → Tauri `call` (`lib.rs`) → `dispatch` (`core/app.rs`)
  → JSON back. Under the dev server the same `dispatch` is reached over HTTP. So **a new feature that
  only needs notes logic goes in `dispatch`, and works in the app, on Android and in UI tests at once.**
  Only things that need the OS (files dropped, clipboard, registry, links, updates) go in `lib.rs`.
- **A save:** `save` sends the edited doc + `base_hash` (the version it started from). If the file
  changed meanwhile, `merge.rs` merges note by note, or the clash screen opens; a file still being written
  is waited for (`unsettled`). Writes go to a temp file, checked again right before the rename: a change
  in the instant between the two can't be ruled out, so no text may claim that it can.
- **A change made elsewhere:** watcher → `lean-files` → page calls `rescan` → index updated →
  open pages catch up (merging with any typing).
- **Pictures:** `vault://localhost/assets/x.png` → `lib.rs` protocol → file in the vault.

---

## 7. Every way a note can be added (capture paths)

All of these end in "append one bullet to today's journal (or a chosen page) without clobbering
anyone else's change".

| Entry point | Code path |
|---|---|
| Shortcut key on the laptop | helper → `--capture-box` → native box → `capture::capture_to_usual` or `App::capture_to_page` (both via `capture::append_note`) |
| Inside the app | Ordinary editing: the phone "+" → `App.addNote` → `Outline.addAtEnd`, saved like any note. |
| "Add to thinky" over selected text (phone) | `SelectionCaptureActivity` (no window) → `LeanCore.capture` |
| Phone widget "+", share sheet, Quick Settings tile | `QuickCaptureActivity` (always shown; Add) → `LeanCore.capture` → the app's Rust code (`android_capture.rs` → `capture.rs`) |

Browser highlights (Build 32) go through the browser extension and its native host (`clip.rs`), not
links: no web page can add a note. The host answers only our extension: loaded unpacked, or (Build 35)
installed from the Edge Add-ons store or the Chrome Web Store, each with its own id (`clip::EXTENSION_IDS`;
Settings' store buttons use the same ids, `STORES` in `ui/settings.js`).
Since Build 46 the host also answers two read-only questions, `articles` (every article with a page)
and `kept` (one article's passages, `clip::kept_highlights`), so the extension marks a page's passages
already in the notes; the phone's share pop-up asks `kept` through `LeanCore.kept` → `android_capture.rs`.
The extension asks for its "all websites" permission only when "Show my highlights again" is turned on.

---

## 8. Rules that live in more than one place (keep them in step)

The same note-format rules exist in **two** codebases. Change one → change the others:
1. Rust `core/` (`append_bullet` in `lib.rs`, `capture.rs`, `file_stem_for`, `asset_file_name`, dates, config)
2. Kotlin, only for reading and the pop-up's pre-fill: `android/kotlin/Checks.kt` `formatDate`/
   `journalRelPath` ≈ `date.rs` `format` / config.rs `journal_rel_path` (today's journal file and title
   for the widget; tested with the core's own cases in android/test/ChecksTest.kt), and in
   `android/kotlin/JournalWidget.kt` `splitUrl`/`mdLink` ≈
   `capture::split_url`/`md_link`. Adding notes and pictures is NOT mirrored any more
   (since Build 32): the pop-up calls the app's own Rust code (`LeanCore.kt` → `android_capture.rs`).

Other pairs that must match:
- **Installer ↔ Rust:** `src-tauri/windows/hooks.nsh` hard-codes the class `LeanOutlinerHotkey`, the
  Run value name and the `.lnk` path; they must match `hotkey.rs` (`CLASS`, `RUN_VALUE`) and `win.rs`.
- `ui/api.js` `pageLinkUrl`/`noteLinkUrl` build the links `link.rs` parses.
- `look.txt`: written from `lookColors` (app.js) via `save_look`, read by `core/src/capture_box.rs`.

Also mirrored: `search.rs` `fold` ↔ `ui/search.js`.
- **The same article, however its address is written:** `clip::normalize_url` (Rust) ↔ `browser/background.js`
  `articleKey` (the extension compares page addresses with the app's list of articles).
- **Making web words inert:** `clip::defuse`/`guard` (Rust) ↔ `browser/page.js` `safe`; the picture
  path rule `app::asset_file` ↔ `ui/api.js` `assetUrl` / render.js `image` (docs/guide/security.md).

---

## 9. Checklist before building a new component

1. **Does something here already do it?** Re-read sections 2, 3 and 7. Background work → the
   helper, link listener or watcher. Notes logic → `dispatch`. Capture → the capture paths.
2. **Lean first.** A new library, bundled asset, startup work or background process: tell the maintainer the
   size/memory cost and get a yes. CI warns past 10% over `ci/baseline.json`.
3. **Does it count running copies, replace the exe, or touch the registry/Start menu?** Account for
   the helper (`helper_pids`, `stop`) and the link handler.
4. **Does it write notes?** Go through `base_hash` / `append_note`; keep files byte-for-byte; update
   the Kotlin mirror.
5. **Windows-only?** Guard it (`#[cfg(windows)]`, `isApp && !isAndroid` in the page).
6. **Tests:** core logic → `cargo test -p outline_core`; UI → `dev/ui-tests/run.sh`; Android →
   `[android-test]` in a commit message; Windows-only native parts → a self-test in CI. Never test
   against a real notes folder; the capture box always writes to the real one.
7. **Update this file and the part's page in `docs/guide/`** in the same commit (`AGENTS.md` only when a rule changes).

---

## 10. Build, release, CI (short)

- Push to `main` = a public release "Build N" (Windows installer + portable exe, Android APK) on
  this repo, where the app looks for updates from Build 34 on (Build 34 also went to the old downloads
  repo, `srikanth-iyer/lean-outliner-releases`, where Build 33 and older look). Commits touching only Markdown, `site/`, `fastlane/`, `ci/baseline.json`, `pr.yml`, `android-test.yml` or the phone-test scripts don't build (`dev/**` does since the review fixes: the dev server and UI tests are checked) (`paths-ignore` in build.yml; the phone test has no such list, so `[android-test]` still runs it). `wip/**` branches
  build without publishing — use them to check compiling. Build minutes are limited: batch features.
- Jobs in `.github/workflows/build.yml`: `number`, `test`, `ui-tests`, `deny` (known faults in dependencies),
  `update-key`, `windows` (also runs both self-tests), `rename-check` (updating over Build 31), `capture-shots`, `android`,
  `prev-cert` (the last release's Android certificate), `sign` (main, once every test passes; no approval or wait), `sign-wip`, `verify`, `sizes`,
  `release` (main). Pull requests: `pr.yml`. Phone
  emulator test: `android-test.yml`.
- The browser extension's store copies (Build 59): `.github/workflows/stores.yml` runs after each release
  (and by hand) and sends `browser/` to Edge Add-ons and the Chrome Web Store when the store doesn't have its
  version yet (`scripts/extension_store.py`; each store then reviews it and updates people's copies by itself).
  `number` stops a release whose `browser/` changed without a higher `manifest.json` version
  (`scripts/release_check.py extension`). Its settings are the `stores` environment's (main only): Edge's
  API key (a secret that lasts 72 days) and ids; Chrome has no stored key (Google trusts this repository's
  GitHub sign-in through Workload Identity Federation).
- The Google Play bundle goes to the closed test the same way (`stores.yml`, job `play`; `scripts/play_store.py`).
- The website: `.github/workflows/pages.yml`, after each release and when `site/` or `web/` changes on `main`.
- Signing keys (the `release` environment's secrets; see docs/guide/build-and-release.md) are made once and **never replaced**
  — installed apps would refuse every update.

---

## Glossary (plain words)

- **Tauri** — the toolkit that wraps a web page (`ui/`) in a real desktop/phone app, with Rust code behind it.
- **WebView2** — the Edge-based web engine Windows apps use to show web pages inside a window.
- **Rust crate / workspace** — a Rust library or program (`core`, `src-tauri`, `dev`); the workspace builds them together.
- **dispatch** — the single function that answers every request from the page, by name.
- **Message-only window** — an invisible Windows "window" used just to receive messages (here: "quit" or a link).
- **Registry Run key** — the Windows list of programs to start when you log in.
- **CSP** — the page's safety rules about what it may load (no inline scripts here).
- **CI** — GitHub Actions: GitHub's machines that build, test and publish each push.
- **Vault** — the folder of notes (Logseq calls it a graph).
- **base_hash** — a fingerprint of the file as it was when editing began, so the app can tell if someone else changed it.
