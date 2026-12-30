# Building, testing, releasing, the website and the stores

One of the guides listed in `AGENTS.md`; read that first. "Above" and "below" can mean another guide:
search `docs/guide/`.

- `dev/` dev server (hand-written HTTP, one thread per connection): serves `ui/` with the app's CSP,
  `POST /api/<cmd>` → same `dispatch`, `/vault/<path>` files. `cargo run -p devserver -- <vault> [port]`.
## Build & test
- Here: `cargo test -p outline_core`; speed: `cargo run --release -p outline_core --example bench`.
  Big folders, old (origin/main) against the branch you're on, on Windows: `powershell -ExecutionPolicy
  Bypass -File scripts\bench_big_folders.ps1` (core/examples/thinkybench.rs; made-up folders of about
  1,600 / 5,000 / 23,000 files in %TEMP%\thinky-bench, never the real notes).
  The Windows shell's own decisions (`src-tauri/src/shell_rules.rs`, `ai_key.rs`: closing, the capture box's
  footer/placing/wheel, links between copies, size limits, which address an AI key may go to) have tests
  that need no Windows or Tauri: `sh src-tauri/pure_tests.sh` (`cargo test -p shell_pure_tests`, a small package in src-tauri/pure that builds those files as tests against outline_core alone; since audit finding 13, Nov 23, 2026, also `watch.rs`, whose inotify tests are the phone's file watcher's, run on Linux, and `android_capture.rs`); on Windows
  `cargo test -p lean-outliner` runs them with the rest.
  CI (build.yml `ui-tests`, from Build 37): all of them on every build, in ten groups on ten machines (every group runs to the end, `fail-fast: false`; t5_long first in its group)
  (Playwright 1.63.0 installed into /opt/npm-tools there, Pillow from pip); main signs only after all ten
  pass, then it signs and publishes at once (the `release` environment has no reviewer since Nov 5, 2026 and
  no wait since Nov 15, 2026, Build 49, he asked, and he confirmed it Nov 23: a push to main that passes is a release). A new test goes into run.sh's list AND one of the first six groups (the last four are the glitch sweep's, alone on their machines).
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
  screenshots in `$UI_TEST_DIR/shots`; Playwright found by lib.mjs: the `PLAYWRIGHT` folder, else the project's own, else `/opt/npm-tools`).
  A phone's keyboard is acted out (Dec 30, 2026, he asked): in every test that opens with `touch: true`, and in the sweep on a
  phone, a box to write in that takes the focus makes the page 300 px shorter 100 ms later, and back when it goes (`keyboard.mjs`, the same
  rule as MainActivity.kt; `keyboard: false` turns it off; `open()` gives `keys.up` and `keys.cut`). A new test of something written in on a phone uses `touch: true`.
  The glitch sweep (`t53_sweep_phone`, `_phone2`, `_laptop` and `_laptop2`, all `glitch_sweep.mjs`; Dec 28, 2026, he asked): every look films its
  folds, menus, search, Find, writing, moving a note (up, down, in, by its dot or a finger), a to-do ticked, tabs, pages, Settings, scrolling, the phone's menu by finger and a change of look on made-up notes (one more "look" is a colours file like his own), one drawn frame at a time on a
  clock that stands still in between (`film.mjs`), and fails on jumps, blinks, dots that don't take part, a page edge that changes
  colour and marks left behind. Its resting screens are compared with the pictures he approved (`approved/`, shrunk). A look or a
  sample screen changed on purpose: `SWEEP=thatlook SWEEP_APPROVE=1 dev/ui-tests/run.sh t53_sweep_{phone,phone2,laptop,laptop2}`, look at
  the new full-size ones (`$UI_TEST_DIR/shots`) and have them reviewed before `approved/` is committed (he asked, Dec 28, not to be asked to approve each). What it allows and what it can't see is at
  the top of `glitch_sweep.mjs`. A new movement in what it already does is covered as it is; a new
  screen or action needs a line in `sweep()`.
  Run them all after UI changes; they catch CSP blocks too. Two copies of the project (git worktrees)
  can test at once with their own `UI_TEST_PORT` and `UI_TEST_DIR`. run.sh gives the dev server a fresh
  `LEAN_DATA_DIR` per test (safety copies). Pictures/safety: `tests/pictures.rs`, `tests/safety.rs`,
  `tests/safety_before.rs` (own program: sets the cache + data folders), `tests/cache.rs` (the check
  leaves the cache alone; its tests share one cache folder, which none deletes), `t10_safety.mjs` (pictures judged 4 days ahead via `X-Test-Now`: the file
  system knows each test picture was just made; a bin with 60 deleted pages); the bench times
  `pictures_ms` (1,000 pictures), `safety_copy_ms` and `open_changed_ms` (a start after 20 notes
  changed elsewhere: their earlier texts kept first). Clashes: `tests/features.rs` (merge cases),
  `t4_sync.mjs` (Undo, waiting clash backups, rename/delete refused, Keep both, fallback; `page.route`
  to slow or fail a command); a file still being written: `t46_unsettled.mjs`. Linked references with their sub-notes: `tests/vault.rs`, `t14_refs.mjs`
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
- The website's own pictures (site/shots/add-*.jpg), on wallpapers drawn by `scripts/site_wallpapers.py` (dev/site-wallpapers): the
  phone's with `[site-pictures]` in a commit message on `wip/**` (`scripts/android_site_shots.py home`, on Google's own home
  screen, no checks), to `android-test-results`; the Windows desktop with every `wip/**` build, `site-desktop.png` on
  `capture-box-shots`. Cut by hand: the desktop without the server's name at its right, the phone without the test page's address.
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
  (`thinky-update.sig` with the version and build N for Build 41 on; `thinky-setup.exe.sig`
  with 0.1.N from `update_sig.py legacy N` for Builds 35 to 40; checked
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
  carries `thinky-setup.exe.sig` signed the old way with version 0.1.N (`legacy N`),
  which Builds 35 to 40 read (they want a version ending in the build number); Build 41 was the bridge. CI: the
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
  Playwright from /opt/npm-tools: it starts on the journal with the intro notes, links "Start here", scrolls through 60
  days, has every look, keeps a typed note, a day put in with the +, a renamed page and a picture over a reload, keeps what
  two tabs write, brings an earlier visitor's notes along, says when nothing can be kept, no page errors; laptop and phone). `web/demo/web-core.js` (the core in the page, its notes in
  localStorage under `SAVED`; `INTRO` = the first notes, in his words) and `web/demo/wasi/` (the WASI file layer) stay
  out of ui/ so the app doesn't pack them; ui/api.js imports web-core.js by a name the type check doesn't look up.
  Core changes for wasm: jobs run one at a time (app.rs, app/history.rs), `crate::process_id()` (lib.rs) is 1.
  The demo must look and behave like the app (he asked, Dec 25, 2026): same looks, same screens. Its journal goes back two
  years: `web/demo/sample-days.js` makes the days and the pages they link to, counted from the visitor's own day, with
  no weekday, season or weather in them. Nothing is kept until the visitor changes something, so the days stay fresh;
  after that the notes and file times are in `SAVED` and pictures in IndexedDB `webDemoPictures`; another tab's changes come in
  through the `storage` event (one page changed in both within a second or so: the later one stays). The tour's pages lose the lines marked for the other kind of device (`onlyFor`). Notes kept by Builds 60 to 67 (`OLD_SAVED`) are brought
  along, except files still as the demo made them (`OLD_FIRST`, their hashes). `web/demo/first.js` runs before boot.js:
  it lets go of the Plain looks those builds saved unasked. It opens in Calm (he asked, Dec 25; `FIRST_DAY` in app.js, and build-demo.sh
  puts it on the page for boot.js), the app in thinky. What a browser can't do is said on its settings card
  (`demoSays`, settings.js). `crate::real_path` (lib.rs) stands in for canonicalize, which WebAssembly lacks.
- The website's looks (Build 60, he asked Nov 25, 2026: the home page in thinky's outline form, "and also maybe allow it
  to have different looks"; whole site in the app itself: advised against, for load time, search and direct links):
  `site/index.html` is an outline (`ul.outline`, `li.h` for a heading note, a `.props` box); `site/style.css` reads
  only the app's look tokens (`--bg`, `--ink`, `--accent`, `--font-body`…, through its own `--s-*` names, with the
  old warm colours as fallback). pages.yml runs `web/site-looks.mjs` (from main) on the same release as the demo: it
  copies ui/skins.css, fonts, skins/ pictures (also to the site's root: browsers resolve a look's `url(skins/…)`
  next to style.css) and the wordmark into `look/`, and reads `SKINS` out of ui/app.js, kept to its own `WEB_LOOKS`,
  into `look/looks.js`. On the site's own pages only Plain and Plain night (he asked, Nov 25: "just keep the plain and the plain
  night. That is light, dark, or system"): `WEB_LOOKS` in web/site-looks.mjs. The demo has every look, as the app does
  (he asked, Dec 25, 2026: "the look option in the online demo is not like the actual app").
  `site/look.js` (in each page's head) sets `data-skin` before paint and builds the "Look" menu into `#looks`
  (just Light/Dark/System when there is one look of each kind); it saves `lookMode`/`skinDay`/`skinNight` as the
  app does, so site and demo (same origin) share Light/Dark/System; the site's switch leaves the demo's looks alone.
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
