# Where outside input gets in

One of the guides listed in `AGENTS.md`; read that first. "Above" and "below" can mean another guide:
search `docs/guide/`.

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
