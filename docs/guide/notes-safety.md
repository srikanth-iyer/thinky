# Rules that protect the notes, and the file shapes they must keep

One of the guides listed in `AGENTS.md`; read that first. "Above" and "below" can mean another guide:
search `docs/guide/`.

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
  chooses. Never write over a change that was seen. Unreadable/non-UTF-8 files are read-only. Backups: `logseq/bak/`,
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
  most 1 s). A merge in `App::save` that takes out a note this device left as it was (`merge::theirs_removed`: deleted
  there, or edited there since Dec 22; page properties too) first keeps the page as it was in `logseq/bak`: a real change
  elsewhere and a file cut short by a sync app can look the same; a file that is only the first part of the
  version last read, cut inside a line (not at a line's end: Logseq's files end with no line break, so a
  last note deleted elsewhere looks like that), is never merged (next point; core/tests/truncated_merge.rs). A copy that
  can't be made goes to the problems log and never stops the save. A retry runs only while that page is
  still on screen (`keepCopy` clears it), never for a renamed/moved file or a waiting clash.
- Closed, or put away and ended there, while a page's newest words are only in `bak/` (a clash waiting, a save that
  fails; Dec 30, 2026, an outside review's 1.1: the page then opened with the file's version and nothing said that his was
  kept): `App.markKept` notes those pages on this device (localStorage `keptAtClose` {folder: [{name, file: the copy's
  name in bak/ (`Outline.bakFile`), clash, at}]}), and `App.keptNote` shows a calm `.banner.kept` above that page's notes
  each time it opens, until "See your version" (its History, right at that copy: `openHistory(app, o, file)`) or
  "Dismiss". Closing itself never waits or asks. Back in the app, or saved after all, what this run noted goes again;
  an earlier run's stays. `file` only names a copy of the very words on screen (`bakKey`), and `keptNote` says nothing when
  that copy reads like the page. Not noted: a crash while the window shows. Test: `t54_review_dec30.mjs`.
- A file still being written (Dec 22, 2026, a reader's comment, checked first): `save` answers `conflict` with
  `unsettled: true` when the file is cut off part way (`cut_off` in app.rs: emptied, cut inside a line of the version last
  read, stopping inside one of its notes, `merge::stops_inside_a_note`, or without the line break it ended with and some of its
  notes) or was changed again at all 3 tries. Nothing is written, and the editor waits (`waitForFile` in editor.js): it tries
  again after 1 s, then after as long as it has waited (15 s at most), says so above the page after 4 s (`.banner.wait`), and
  saves by itself once the file settles. A cut-off file that stays the same for 14 s goes, at the next try (15 to 30 s in all),
  to the clash screen, where what it lacks is a choice even if only the file differs there (`merge::parts_cut`), this device's suggested. The clash screen finding nothing to choose waits the same way, never going straight back to a save
  (before, that saved a cut-off page without asking, and a file that kept changing about 80 times a second). Moving notes
  (`quiet`): "couldn't be saved", both pages put back. Tests: truncated_merge.rs, `t46_unsettled.mjs`.
  What this can't rule out: a change that lands between the last check and the rename (longer for the direct write some
  synced drives need); a file cut exactly at a line's end, or, if it never ended with a line break (as Logseq writes them), inside a note the
  newer version added or edited (merged, the page as it was kept in `bak/`, `merge::theirs_removed`); a file with every note this
  device had, cut inside a new one (merged with that note as far as it goes); and a half-written file
  that thinky read before the edit began (a page opened or read again at that moment, a note moved or captured to a page not on
  screen, a to-do ticked in a list), since then it is the version the edit starts from. Leaving the page while it waits gives up
  the retries, as for any save that fails: about 2 s more, then a copy in `bak/` and a message.
  And some ordinary changes made elsewhere while he types here look cut off: a last note shortened in a file with no last line
  break, or a note deleted there before an empty last one, or a note deleted, or one near the end edited, together with the page's last line break (Logseq's first save of a page
  thinky made). He is asked after that wait, and nothing is lost.
- Many files at once (Build 44, he asked, Nov 11: the flush made many-file actions slow on a slow disk, 21.5 ms a save on GitHub's;
  "isn't there a way without compromising on the safety?"): `each_file` (app.rs) does a rename's and a merge's link files
  (`link_files`: each once), a merge's Undo and `rename_property` on `AT_ONCE` = 8 threads when there are 8 files or more
  (fewer: one by one on the calling thread, where the tests' write hook lives); every file is still flushed before its
  rename and checked with `Expect::Bytes`; results come back in order with each file's stamp taken right after its own
  work (`record_written`), so a save made elsewhere a moment later still shows as a change. The threads are in `at_once`
  (not generic, a `&dyn Fn(usize)`), which `each_file` only wraps: written per action it cost 52 KB of program, so 13 KB. core/tests/many_files.rs
  (rename over 60 files, a property in 40, merge + Undo over 30, bytes compared); the bench renames a page 300 files link
  to (`rename_ms`) and prints 300 flushed writes one after another against 8 at a time.
