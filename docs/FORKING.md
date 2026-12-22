# Publishing your own version

You may: thinky is AGPL-3.0, so whoever gets your version must be able to get its source under the same
licence. Two things matter. The names: with the same ones, your app and thinky would replace each other, or
share settings and take each other's links. And the updates: unchanged, your app would offer thinky's releases.

## The names

Find each with `git grep` and change it everywhere in the code, the tests included, in this order:

- `productName` and `title` in `src-tauri/tauri.conf.json`, and `BRAND` in `ui/dom.js`: the name people see. The
  installer uses `productName` for its folder, so with "thinky" yours would install over thinky.
- The icon and wordmark in `ui/brand/`; `node scripts/make_icons.mjs` makes the app's icons from them (it needs the
  browser tests' set-up, in `CONTRIBUTING.md`).
- `com.srikanth.leanoutliner`: the app's identity and its data folder, and how the browser extension finds
  the app. On Android the package follows it, so also change `Java_com_srikanth_leanoutliner_` in
  `src-tauri/src/android_capture.rs`.
- `leanoutliner` in small letters, on its own: the links that open a page or note (`leanoutliner://`), registered
  in `src-tauri/`, `scripts/android_overlay.py` and the installer.
- `lean-outliner`: the program's file name. The updater counts running programs with this name.
- `LeanOutliner` and `Lean Outliner`: names of windows and settings Windows knows the app by. In
  `src-tauri/windows/hooks.nsh`, also take out the line `!insertmacro LO_MIGRATE`: it uninstalls the old
  version of thinky itself.
- `thinky AI key` and `thinky AI base` in `src-tauri/src/ai_key.rs`: where Windows keeps the AI keys.
- The browser extension: a new `key` in `browser/manifest.json`, then its ids in `core/src/clip.rs` and
  `scripts/extension_store.py` and its store addresses in `ui/settings.js`.

## The updates and links

- `srikanth-iyer/thinky`: where the app looks for a new version and downloads it, and its feedback and source
  links. Point them at your repository. For no updates at all, let `checkUpdate` in `ui/app.js` return
  `null` straight away (About then says it couldn't check).
- `srikanth-iyer.github.io/thinky`: the help and privacy pages the app and the extension link to. Write your own
  privacy page.
- `ci/update-key.pub`: the public half of the key that signs updates. Make a pair of your own, and keep
  `update-key.pem` safe and out of the repository: an app you've handed out refuses updates signed with any other key.

  ```
  openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out update-key.pem
  python3 scripts/update_sig.py pub update-key.pem > ci/update-key.pub
  ```

## Building

On your own computer, for Windows (see "Building" in `README.md`):

1. Set `LEAN_UPDATE_KEY` to the text in your `ci/update-key.pub`. Without it, the app installs no updates.
2. Raise `VERSION` in `ui/version.js` for every release: an update is only offered, and accepted, when its version is
   higher than the installed one's. Then run `python3 scripts/ci_version.py` with `BUILD_NUMBER` set to your release's number. It writes the version from
   `ui/version.js` into the build, which is 0.1.0 otherwise.
3. Run `npx tauri build --bundles nsis`.
4. To offer it as an update, name the installer `thinky-setup.exe` (or change that name in `core/src/update.rs`), sign it
   with `python3 scripts/update_sig.py sign-update update-key.pem thinky-setup.exe thinky-update.sig <version> <number>`
   (the version in `ui/version.js`),
   and publish both files in a release tagged `build-<number>` and titled `Build <number> · version <version>`.

The workflow that releases thinky, `.github/workflows/build.yml`, won't run as it is in a fork: it needs
thinky's signing keys and compares each build with thinky's last release. Start from
`.github/workflows/pr.yml`, which only runs the tests.
