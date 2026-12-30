# The Windows shell (`src-tauri/`), quick capture and the browser extension (`browser/`)

One of the guides listed in `AGENTS.md`; read that first. "Above" and "below" can mean another guide:
search `docs/guide/`.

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
  meant for another window; once while adding), Ctrl+Enter a to-do or not (as the To-do button, Dec 30, 2026), Shift+Enter new line, Esc / × / Alt+F4 close (not while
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
