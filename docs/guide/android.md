# Android: widgets, quick capture, updates, the Google Play version

One of the guides listed in `AGENTS.md`; read that first. "Above" and "below" can mean another guide:
search `docs/guide/`.

- `android/MainActivity.kt` + `scripts/android_overlay.py`: applied after `tauri android init` in CI
  (insets, All-files-access permission, `window.LeanAndroid` JS bridge). `src-tauri/gen/` is not committed.
  `android/kotlin/Checks.kt`: the Android code's rules with no Android in them (where a key may go, picture sizes,
  front matter, selection limits, today's journal file and title as core date.rs/`journal_rel_path` make them: the widget
  must read the file notes go to; audit finding 17…), tested on a plain JVM by `bash android/test/run.sh` (ChecksTest.kt);
  `python3 android/test/overlay_test.py` runs the overlay on a stand-in tree (APK and Play). Both run in android-test.yml.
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
throw-away key; `release` publishes it with the others (7 files with thinky-apk.sig). Play App Signing reuses the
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
something to add, `addState`); a preview of a shared picture (EXIF-turned), with the words shared with it (a title alone
isn't taken) and the text box under it for a caption, all one note (`android_capture.rs` `add_picture`, Dec 30, 2026). They read what the app stores via `setWidgetConfig`,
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
The keyboard and the page's height (0.9.1; he saw search stutter as it opened, Dec 30): the page gets shorter by the
keyboard, in one step, except while search, the commands or a dialog is written in and all of it stays above the
keyboard. Then the page keeps its size and the keyboard lies over it: the page says how far down it needs
(ui/dom.js `keepAbove`, `LeanKeyboard.over(px)`; 0 half a second after the focus is gone), MainActivity.kt's `keepTo` obeys.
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
