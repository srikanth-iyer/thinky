# The core (`core/`, Rust): everything that understands notes

One of the guides listed in `AGENTS.md`; read that first. "Above" and "below" can mean another guide:
search `docs/guide/`.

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
