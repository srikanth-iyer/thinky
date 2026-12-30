//! App-level operations shared by the Tauri app and the dev server.
//! Everything the UI can ask for lives here, as plain functions over `App`.

use crate::{content_hash, join_doc, split_doc, Config, Doc, DocBlock, PageInfo, RefGroup, SearchHit, Vault};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::UNIX_EPOCH;

pub type Date = (i32, u32, u32);

/// Where the app may keep its index cache and problems log (set once by the Tauri shell).
static CACHE_DIR: OnceLock<PathBuf> = OnceLock::new();
pub fn set_cache_dir(dir: PathBuf) {
    let _ = CACHE_DIR.set(dir);
}
pub fn cache_dir() -> Option<PathBuf> {
    CACHE_DIR.get().cloned()
}

/// Where the app keeps files that must last: not the cache, which Android may clear (set once by the
/// Tauri shell / the dev server). The safety copies' name for this device, and the copies themselves
/// only while the notes folder can't be written (they live in its `.thinky/.safety-<device>`: safety.rs).
static DATA_DIR: OnceLock<PathBuf> = OnceLock::new();
pub fn set_data_dir(dir: PathBuf) {
    let _ = DATA_DIR.set(dir);
}
pub fn data_dir() -> Option<PathBuf> {
    DATA_DIR.get().cloned()
}

pub mod backup;
pub mod captures;
pub mod history;
pub mod older;
pub mod own_looks;
pub mod pictures;
pub mod safety;

/// The notes folder last opened in the app (used by quick capture outside the app), or what's wrong
/// in words for him: never chosen, or chosen but out of reach right now (Google Drive not running).
pub fn last_vault_or_why() -> Result<PathBuf, String> {
    let never = || "Open thinky once and choose your notes folder first.".to_string();
    let file = CACHE_DIR.get().ok_or_else(never)?.join("last-vault.txt");
    let t = std::fs::read_to_string(file).map_err(|_| never())?;
    if t.trim().is_empty() {
        return Err(never());
    }
    let p = PathBuf::from(t.trim());
    if p.is_dir() {
        Ok(p)
    } else {
        Err(format!("Your notes folder ({}) can’t be reached right now. If it’s on Google Drive, check that Drive is running.", p.display()))
    }
}

fn remember_vault(root: &Path) {
    if let Some(d) = CACHE_DIR.get() {
        let _ = std::fs::create_dir_all(d);
        let _ = std::fs::write(d.join("last-vault.txt"), root.display().to_string());
    }
}
const CACHE_VERSION: u32 = 3; // (3: YAML names of several words)

/// What we know about a file without reading it: change time and size.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Stamp {
    pub mtime_ns: u64,
    pub size: u64,
}

pub struct App {
    pub root: PathBuf,
    pub vault: Vault,
    /// Stamp of every indexed file, as last read.
    files: HashMap<String, Stamp>,
    /// Text of every readable file (feeds the cache, so the next start needs no reading).
    contents: HashMap<String, String>,
    /// Files that are not valid UTF-8: shown, never saved over.
    non_utf8: HashSet<String>,
    cache_dirty: bool,
    /// Earlier texts (path, its stamp then, text) that changes made elsewhere replaced or removed,
    /// not yet in a safety copy (safety.rs): found at start-up from the index cache, or while open.
    replaced: Vec<(String, Stamp, String)>,
    /// false: opened only to read (the health check, the capture box): the index cache is never
    /// written, so the app's own cache stays as the app left it
    keep_cache: bool,
    /// When each file was made (seconds since 1970), All pages' "Created": the earliest of what the
    /// system says (its creation time, where it keeps one: Windows does, Android doesn't), the file's
    /// change time, and what the app noted before (kept in the index cache). So a save that replaces
    /// the file (a new file under the old name) never makes a page look new.
    born: HashMap<String, u64>,
    /// The last merge of two pages (`merge_pages`), for its Undo.
    last_merge: Option<MergeUndo>,
    /// The last "File quick captures" (captures.rs), for its Undo.
    last_filing: Option<captures::Filing>,
    /// `.thinky/config.edn`'s stamp when the settings were read (None: no file): a rescan reads it
    /// again when it changed (`collect_changes`).
    config_stamp: Option<Stamp>,
    /// This opening of the folder (each `App` gets its own): a rescan made for another one is ignored.
    opened: u64,
}

/// What `undo_merge` needs: every file the merge changed (path, text before, text after) and the
/// merged page's file, now in the bin (where it was, where it is, its text).
struct MergeUndo {
    id: u64,
    from: String,
    files: Vec<(String, String, String)>,
    binned: Option<(String, PathBuf, String)>,
    /// config.edn before and after a favourite was renamed by the merge.
    config: Option<(String, String)>,
}

#[derive(Debug, Serialize)]
pub struct MergeRes {
    /// The page the notes went into.
    pub name: String,
    /// How many notes were added at its end.
    pub notes: usize,
    /// The merged page's properties came along, as the first of those notes.
    pub props: bool,
    /// Other files whose links now point at the page.
    pub files_changed: usize,
    /// Files that link to the old name but couldn't be changed (not UTF-8 text, unreadable, or
    /// saved elsewhere at every try).
    pub skipped: Vec<String>,
    /// For `undo_merge`.
    pub undo: u64,
    /// `:favorites` afterwards (a favourite of the merged page now names the page it went into).
    pub favorites: Vec<String>,
}

#[derive(Serialize)]
pub struct VaultSummary {
    pub root: String,
    /// thinky's own folder in it: ".thinky", or "logseq" in an older notes folder (`own_dir`).
    pub own: &'static str,
    pub pages: usize,
    pub config: Config,
}

#[derive(Serialize)]
pub struct PageView {
    pub info: PageInfo,
    pub doc: Doc,
    /// Hash of the file as read (empty when the file doesn't exist yet).
    pub hash: String,
    pub refs: Vec<RefGroup>,
    pub tagged: Vec<String>,
    /// The file isn't UTF-8 text; it can be read but not saved from the app.
    pub readonly: bool,
    /// The doc was pre-filled from the journal template (nothing is saved until edited).
    pub from_template: bool,
    /// Why the page is read-only, when its file couldn't be read.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

/// See `App::clash`.
#[derive(Serialize)]
pub struct Clash {
    pub hash: String,
    pub theirs: Doc,
    pub parts: Option<Vec<crate::merge::Part>>,
    pub preamble: Option<[String; 3]>,
    /// the file breaks off part way (`cut_off`): the last choice is what it lacks
    pub cut: bool,
}

/// A conflict copy and its page, compared (`compare_copy`); read by the clash screen like a `Clash`
/// (`theirs` = the copy, `mine` = the page as its file is now, `hash` = that file's).
#[derive(Serialize, Debug)]
pub struct CopyCompare {
    pub name: String,
    pub path: String,
    pub copy: String,
    pub copy_name: String,
    pub hash: String,
    pub mine: Doc,
    pub theirs: Doc,
    pub parts: Option<Vec<crate::merge::Part>>,
    pub preamble: Option<[String; 3]>,
    /// false: the copy says exactly what the page says (only its file can go)
    pub differ: bool,
}

#[derive(Deserialize)]
pub struct SaveReq {
    pub name: String,
    pub doc: Doc,
    pub base_hash: String,
    #[serde(default)]
    pub force: bool,
    /// The file the editor opened: a save never goes to a different file.
    #[serde(default)]
    pub path: Option<String>,
    /// The page as it was opened, so changes made elsewhere meanwhile can be merged in.
    #[serde(default)]
    pub base: Option<Doc>,
}

#[derive(Serialize)]
pub struct SaveRes {
    pub ok: bool,
    pub hash: String,
    /// true when the file changed on disk since it was opened (nothing written).
    pub conflict: bool,
    /// The file had changed elsewhere, in other places than this edit: both were kept, and
    /// this is the page as now saved (the editor continues from it).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub merged: Option<Doc>,
    /// With `conflict`: the file is still being written somewhere else (cut off part way, `cut_off`,
    /// or changed again at every try), so the editor tries again later before it asks him to choose.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub unsettled: bool,
}

#[derive(Serialize)]
pub struct JournalDay {
    pub name: String,
    pub date: Date,
    pub exists: bool,
}

/// Where a note for a page goes (`App::page_target`).
#[derive(Debug, Clone, PartialEq)]
pub struct PageTarget {
    /// the page's name as the app shows it
    pub name: String,
    /// its file, vault-relative
    pub rel: String,
    /// the file is there
    pub exists: bool,
    /// a journal day
    pub journal: bool,
    /// a new page whose file name can't hold its name: its first line is `title:: <name>`
    pub title: Option<String>,
}

/// What `rename_property` did.
#[derive(Debug, Serialize)]
pub struct PropRenameRes {
    /// Files whose property lines changed.
    pub files_changed: usize,
    /// Property lines renamed (or merged into a line the note already had).
    pub lines: usize,
    /// Files that use the old name but couldn't be changed (unreadable, or saved elsewhere at every try).
    pub skipped: Vec<String>,
}

#[derive(Serialize)]
pub struct RenameRes {
    pub name: String,
    /// `:favorites` afterwards (a favourite of the page follows its new name).
    pub favorites: Vec<String>,
    /// Other files whose links were updated.
    pub files_changed: usize,
    /// Files that link to the page but couldn't be updated (not UTF-8 text, unreadable, or saved
    /// elsewhere at every try).
    pub skipped: Vec<String>,
}

#[derive(Serialize)]
pub struct Recycled {
    /// File name inside `.thinky/.recycle`.
    pub file: String,
    /// Page name it had (a picture: its file name).
    pub name: String,
    /// Seconds since 1970 when it was deleted (file time).
    pub when: u64,
    /// A picture moved there from assets: where "Put back" puts it (its path in the notes folder).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub picture: Option<String>,
}

#[derive(Debug)]
enum ReadErr {
    /// Exists but isn't UTF-8 text.
    NotText,
    /// Exists (or might) but couldn't be read: offline cloud file, locked, no permission…
    Io(String),
}

impl ReadErr {
    fn say(&self, what: &str) -> String {
        match self {
            ReadErr::NotText => format!("{what} isn't plain UTF-8 text, so it isn't changed from here (to keep it safe)."),
            ReadErr::Io(e) => format!("Couldn't read {what} ({e}), so nothing was changed. If it's in Google Drive, check it's available offline."),
        }
    }
}

/// File text: Ok(None) only if the file really doesn't exist. Any other read problem is an
/// error, so a file that can't be read is never mistaken for an empty one and overwritten.
fn read_text(p: &Path) -> Result<Option<String>, ReadErr> {
    match std::fs::read(p) {
        Ok(bytes) => String::from_utf8(bytes).map(Some).map_err(|_| ReadErr::NotText),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(ReadErr::Io(e.to_string())),
    }
}

/// Now, in seconds since 1970 (UTC).
pub(crate) fn now_secs() -> u64 {
    std::time::SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs())
}

fn stamp_of(md: &std::fs::Metadata) -> Stamp {
    let mtime_ns = md.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map_or(0, |d| d.as_nanos() as u64);
    Stamp { mtime_ns, size: md.len() }
}

/// The file's creation time in seconds, where the system keeps one (Windows, from the folder
/// listing; Linux with most disks); Android doesn't.
fn made_of(md: &std::fs::Metadata) -> Option<u64> {
    md.created().ok()?.duration_since(UNIX_EPOCH).ok().map(|d| d.as_secs()).filter(|&s| s > 0)
}

/// When a file was made, from what's known: what the app noted before, the system's creation time,
/// its change time (a file isn't made after it was last changed). The earliest wins.
fn born_from(noted: Option<u64>, made: Option<u64>, st: Stamp) -> u64 {
    let changed = st.mtime_ns / 1_000_000_000;
    [noted, made, (changed > 0).then_some(changed)].into_iter().flatten().min().unwrap_or(0)
}

/// Write a file safely: to a hidden temp file next to it, then rename over it, so a crash
/// never leaves half a page. Falls back to a direct write where renaming over isn't allowed.
pub fn write_atomic(path: &Path, text: &str) -> Result<(), String> {
    write_atomic_checked(path, text, Expect::Anything).map(|_| ())
}

/// What a file must still hold right before `write_atomic_checked` replaces it.
pub enum Expect<'a> {
    /// no check
    Anything,
    /// the file isn't there
    Missing,
    /// exactly these bytes
    Bytes(&'a [u8]),
}

/// Tests only: see `set_write_hook`.
type WriteHook = Box<dyn FnMut(&Path)>;
thread_local! {
    static WRITE_HOOK: std::cell::RefCell<Option<WriteHook>> = const { std::cell::RefCell::new(None) };
}

/// Tests only: `f(path)` runs inside each `write_atomic_checked` on this thread once the new text
/// is ready in its temp file, right before the file is checked and replaced: another program saving
/// the file at the worst moment. None: no more.
#[doc(hidden)]
pub fn set_write_hook(f: Option<WriteHook>) {
    WRITE_HOOK.with(|h| *h.borrow_mut() = f);
}

/// `write_atomic`, but only if the file still holds what's `expect`ed when the new text is ready to
/// replace it (checked again just before the rename): Ok(false) when someone else saved it
/// meanwhile (nothing written; read it again and redo the change). The temp file has a name of
/// its own (process and a counter), so two programs writing the same page never swap texts; a
/// rename that fails (Google Drive or a virus checker holding the file for a moment) is tried
/// again for about half a second before the direct write that some synced drives need, each try
/// checked first too; a file that can't be read just then is waited for within that half second,
/// and never written over unseen (Ok(false)). The new text is flushed to the disk before the rename
/// (`write_flushed`).
pub fn write_atomic_checked(path: &Path, text: &str, expect: Expect) -> Result<bool, String> {
    static N: AtomicUsize = AtomicUsize::new(0);
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
        let _ = std::panic::catch_unwind(|| sweep_tmp(dir));
    }
    let fname = path.file_name().map(|f| f.to_string_lossy().into_owned()).unwrap_or_default();
    // hidden (a leading dot), so other apps and the app's own scan ignore it
    let tmp = path.with_file_name(format!(".{fname}.{}-{}.tmp", crate::process_id(), N.fetch_add(1, Ordering::Relaxed)));
    write_flushed(&tmp, text).map_err(|e| {
        let _ = std::fs::remove_file(&tmp);
        format!("Couldn't write the page: {e}")
    })?;
    if let Some(mut f) = WRITE_HOOK.with(|h| h.borrow_mut().take()) {
        f(path);
        WRITE_HOOK.with(|h| {
            h.borrow_mut().get_or_insert(f);
        });
    }
    // Some(true): as expected; Some(false): it changed (nothing may be written); None: it can't be
    // read just now (Google Drive holding it, perhaps while it brings a newer version): wait and see
    let still = || match (&expect, std::fs::read(path)) {
        (Expect::Anything, _) => Some(true),
        (Expect::Bytes(b), Ok(now)) => Some(now == *b),
        (Expect::Missing, Ok(_)) => Some(false),
        (_, Err(e)) if e.kind() == std::io::ErrorKind::NotFound => Some(matches!(expect, Expect::Missing)),
        (_, Err(_)) => None,
    };
    for i in 0..6 {
        if i > 0 {
            std::thread::sleep(std::time::Duration::from_millis(100));
        }
        match still() {
            Some(true) => {}
            Some(false) => {
                let _ = std::fs::remove_file(&tmp);
                return Ok(false);
            }
            None => continue,
        }
        if std::fs::rename(&tmp, path).is_ok() {
            return Ok(true);
        }
    }
    // some synced drives refuse to replace a file by renaming: write it in place (checked first too;
    // one that still can't be read is never written over blindly). Renaming is tried once more first:
    // when every try above found the file unreadable for a moment, no rename was tried at all, and
    // the direct write (which empties the file before writing) is only for a drive that refuses it
    if still() != Some(true) {
        let _ = std::fs::remove_file(&tmp);
        return Ok(false);
    }
    let e = match std::fs::rename(&tmp, path) {
        Ok(()) => return Ok(true),
        Err(e) => e,
    };
    // the new words stay in the temporary file until the page's own file is shown to hold them: the
    // direct write empties the file first, so if it stops halfway (drive full, drive gone) the
    // temporary file is the only whole copy left (review claim S4, Nov 22)
    write_flushed(path, text).map_err(|e2| format!("Couldn't save the page: {e} / {e2} (the new words are kept in {})", tmp.display()))?;
    match std::fs::read(path) {
        // read back whole: the temporary copy isn't needed any more
        Ok(now) if now == text.as_bytes() => {
            let _ = std::fs::remove_file(&tmp);
            Ok(true)
        }
        // written but not read back the same: the copy is kept and the save is reported as failed
        _ => Err(format!("Couldn't save the page: it didn't read back the same (the new words are kept in {})", tmp.display())),
    }
}

/// Each file that owns a page name only by its `title::` line, while the file named for that page
/// waits (`Vault::misowned`), is read into the index again: the named file takes the name and the
/// copy waits instead (review claim R5, Nov 22). `contents`: each file's text.
fn give_names_back(vault: &mut Vault, contents: &HashMap<String, String>) {
    for owner in vault.misowned() {
        if let Some(text) = contents.get(&owner) {
            vault.remove(&owner); // the name is free: the file named for it takes it (Vault::promote)
            vault.upsert(&owner, text); // the copy comes back, now waiting for the name
        }
    }
}

/// Write `text` to `path` and ask the system to put it on the disk before going on (Build 44). Without
/// this, the rename that follows can reach the disk before the words do: a power cut right then leaves
/// the note's file empty or cut short. A drive that can't do it (some synced or network drives say so)
/// still gets the words written, as before: only the flush is skipped, never the save.
fn write_flushed(path: &Path, text: &str) -> std::io::Result<()> {
    use std::io::Write;
    let mut f = std::fs::File::create(path)?;
    f.write_all(text.as_bytes())?;
    let _ = f.sync_all();
    Ok(())
}

/// What `rewrite` did.
enum Rewrite {
    /// written: (the text it replaced, "" for no file; the new text)
    Done(String, String),
    /// nothing to change (`edit` gave None): the text as read (None: no file)
    Left(Option<String>),
    /// saved elsewhere between reading and writing, at every try: nothing written
    Busy,
}

/// Change the text file at `path` while other programs may save it too (Logseq, Google Drive sync,
/// Claude's connector): `edit` gets its text as it is now (None: no file) and gives the new text
/// (None: nothing to change). That replaces the file only if it still holds exactly the bytes read
/// (`Expect::Bytes`, or `Expect::Missing`; checked again right before it's written), so a change
/// made elsewhere meanwhile is never written over: the file is read again and the change made on
/// that version, `tries` times in all. A file that can't be read, or isn't UTF-8 text, is an error
/// (`what` names it), never taken for empty.
fn rewrite(path: &Path, what: &str, tries: u32, mut edit: impl FnMut(Option<&str>) -> Result<Option<String>, String>) -> Result<Rewrite, String> {
    for _ in 0..tries {
        // (read_text keeps every byte: a byte-order mark, CRLF, no final line break)
        let cur = read_text(path).map_err(|e| e.say(what))?;
        let Some(new) = edit(cur.as_deref())? else { return Ok(Rewrite::Left(cur)) };
        let expect = cur.as_deref().map_or(Expect::Missing, |c| Expect::Bytes(c.as_bytes()));
        if write_atomic_checked(path, &new, expect)? {
            return Ok(Rewrite::Done(cur.unwrap_or_default(), new));
        }
    }
    Ok(Rewrite::Busy)
}

/// Whether a page's file (`cur`; `theirs`: its notes) is cut off in the middle of a line, as another
/// program (a sync app) leaves it halfway through writing: it's the first part of the version last read
/// (`text`; `base`: its notes), or of a newer one that stops inside a note (`merge::stops_inside_a_note`).
/// A file emptied to be written again counts too, and one that lost a note and the line break at its
/// end together. In a file that never had that line break (as Logseq writes them), one cut at a line's end
/// reads like its last notes deleted elsewhere, and one cut inside a new or edited note like an edit:
/// false (merged, with a copy kept, in `save`). Compared line by line, so the kind of line break
/// doesn't matter.
fn cut_off(cur: &str, theirs: &Doc, text: &str, base: &Doc) -> bool {
    if cur.is_empty() {
        return !text.is_empty();
    }
    if cur.ends_with(['\n', '\r']) {
        return cur.ends_with('\r'); // (half of a Windows line break)
    }
    let (c, b): (Vec<&str>, Vec<&str>) = (cur.lines().collect(), text.lines().collect());
    let k = c.len() - 1; // the line it stops in
    let first_part = b.len() > k && b[..k] == c[..k] && b[k].len() > c[k].len() && b[k].starts_with(c[k]);
    first_part
        || crate::merge::stops_inside_a_note(&base.blocks, &theirs.blocks)
        || (text.ends_with('\n') && crate::merge::theirs_removed(&base.blocks, &base.blocks, &theirs.blocks))
}

/// How many files `each_file` works on at the same time.
const AT_ONCE: usize = 8;

/// Do `work` for each of `items` (each a file in the notes folder, `rel` gives its path there) and
/// give the results in the items' order: the actions that change many files in one go (a rename's
/// or a merge's link files, a property renamed everywhere, a merge's Undo). Each file is still
/// flushed before it replaces the old one (`write_atomic_checked`), so nothing is less safe; but a
/// flush is a wait for the disk (under 1 ms on a good laptop disk, 20 ms on a slow one), and waited
/// for one after another 300 files took seconds. With `AT_ONCE` files or more they are done
/// `AT_ONCE` at a time, on threads of their own: the waits overlap, and a disk takes the flushes
/// that reach it together in one go. Fewer files are done here, one by one, as before.
/// Each result comes with the file's stamp as it was right after its own work (for
/// `record_written`), so a save made elsewhere a moment later still shows as a change.
fn each_file<I: Sync, T: Send>(root: &Path, items: &[I], rel: impl Fn(&I) -> &str + Sync, work: impl Fn(&Path, &I) -> T + Sync) -> Vec<(T, Option<std::fs::Metadata>)> {
    // (each result into its own place, so they come back in the items' order)
    let out: Vec<Mutex<Option<(T, Option<std::fs::Metadata>)>>> = items.iter().map(|_| Mutex::new(None)).collect();
    at_once(items.len(), &|i| {
        let path = root.join(rel(&items[i]));
        let r = work(&path, &items[i]);
        *out[i].lock().unwrap_or_else(|p| p.into_inner()) = Some((r, std::fs::metadata(&path).ok()));
    });
    out.into_iter().map(|m| m.into_inner().unwrap_or_else(|p| p.into_inner()).expect("every file was worked on")).collect()
}

/// `job(i)` for every i below `n`: `AT_ONCE` at a time on threads of their own when there are that many
/// or more, else here, one after another. Written once for every kind of work (`each_file` only wraps
/// it), so the app's size grows by this little and not by a copy for each action. A job that breaks off
/// breaks this off too when the threads are done, as it would have one by one.
fn at_once(n: usize, job: &(dyn Fn(usize) + Sync)) {
    // (in a web browser, as on the website's demo, a program can't start threads: one after another)
    if n < AT_ONCE || cfg!(target_family = "wasm") {
        (0..n).for_each(job);
        return;
    }
    let next = AtomicUsize::new(0);
    std::thread::scope(|s| {
        for _ in 0..AT_ONCE {
            s.spawn(|| loop {
                // (each thread takes the next one nobody has taken yet)
                let i = next.fetch_add(1, Ordering::Relaxed);
                if i >= n {
                    break;
                }
                job(i);
            });
        }
    });
}

/// A settings change that met config.edn being saved elsewhere at each try.
const CONFIG_BUSY: &str = "Your notes settings (config.edn) were being changed somewhere else just then, so this wasn't saved. Try again in a moment.";

/// The hash of a file's text as it is now ("" when it isn't there or can't be read).
fn hash_now(path: &Path) -> String {
    read_text(path).ok().flatten().as_deref().map(content_hash).unwrap_or_default()
}

/// Is `name` one of this app's temp files (`.<file>.<process>-<n>.tmp`, `write_atomic_checked`)?
pub fn is_own_tmp(name: &str) -> bool {
    let Some(rest) = name.strip_prefix('.').and_then(|r| r.strip_suffix(".tmp")) else { return false };
    let Some((file, tag)) = rest.rsplit_once('.') else { return false };
    let Some((pid, n)) = tag.split_once('-') else { return false };
    let digits = |s: &str| !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit());
    !file.is_empty() && !file.starts_with('.') && digits(pid) && digits(n)
}

/// Remove this app's own temp files older than a day in `dir` (left by a crash or a power cut
/// between writing and renaming): only names exactly like `is_own_tmp`, once per folder per run.
fn sweep_tmp(dir: &Path) {
    static DONE: Mutex<Option<HashSet<PathBuf>>> = Mutex::new(None);
    if !DONE.lock().unwrap_or_else(|p| p.into_inner()).get_or_insert_with(HashSet::new).insert(dir.to_path_buf()) {
        return;
    }
    let Ok(rd) = std::fs::read_dir(dir) else { return };
    let day = std::time::Duration::from_secs(24 * 3600);
    for e in rd.flatten() {
        let name = e.file_name().to_string_lossy().into_owned();
        if !is_own_tmp(&name) {
            continue;
        }
        let old = e.metadata().ok().filter(|m| m.is_file()).and_then(|m| m.modified().ok()).and_then(|t| t.elapsed().ok()).is_some_and(|age| age > day);
        if old {
            let _ = std::fs::remove_file(e.path());
        }
    }
}

/// Keep how the original file ended: with a final line break or without one,
/// and with its byte-order mark if it had one.
fn keep_shape(orig: Option<&str>, mut text: String, crlf: bool) -> String {
    let nl = if crlf { "\r\n" } else { "\n" };
    match orig {
        Some(o) if !o.is_empty() && !o.ends_with('\n') => {
            if text.ends_with('\n') {
                text.truncate(text.len() - if text.ends_with("\r\n") { 2 } else { 1 });
            }
        }
        _ => {
            if !text.is_empty() && !text.ends_with('\n') {
                text.push_str(nl);
            }
        }
    }
    if orig.is_some_and(|o| o.starts_with('\u{feff}')) && !text.starts_with('\u{feff}') {
        text.insert(0, '\u{feff}');
    }
    text
}

/// Every `.md` file in the pages and journals folders, with stamps, and the creation times the
/// system gives (`made_of`). Uses the directory listing only (no per-file calls on Windows, where
/// the listing has the creation time too), which matters on Google Drive's virtual drive.
fn scan(root: &Path, cfg: &Config) -> (HashMap<String, Stamp>, HashMap<String, u64>) {
    let mut m = HashMap::new();
    let mut made = HashMap::new();
    for sub in [&cfg.pages_dir, &cfg.journals_dir] {
        let mut stack = vec![root.join(sub)];
        while let Some(d) = stack.pop() {
            let Ok(rd) = std::fs::read_dir(&d) else { continue };
            for e in rd.flatten() {
                let name = e.file_name();
                let name = name.to_string_lossy();
                if name.starts_with('.') {
                    continue; // hidden: our temp files, .DS_Store, …
                }
                let Ok(ft) = e.file_type() else { continue };
                if ft.is_dir() {
                    stack.push(e.path());
                } else if ft.is_file() && name.ends_with(".md") {
                    // (a real file only: a link named .md is never followed out of the folder into
                    // search, the cache or an AI question; review claim 6, as backup.rs and pictures.rs)
                    let Ok(md) = e.metadata() else { continue };
                    if let Ok(rel) = e.path().strip_prefix(root) {
                        let rel = rel.to_string_lossy().replace('\\', "/");
                        if let Some(t) = made_of(&md) {
                            made.insert(rel.clone(), t);
                        }
                        m.insert(rel, stamp_of(&md));
                    }
                }
            }
        }
    }
    (m, made)
}

/// `parse_page` for each file in `rels` (texts from `contents`), on several threads at once; the
/// results come back in the order of `rels` (`App::load`, review L5/L8). One after another in a web
/// browser (no threads there) and for a small folder (starting threads would cost more than it saves).
fn parse_parallel(rels: &[&String], contents: &HashMap<String, String>, comma_props: &[String]) -> Vec<crate::parse::ParsedPage> {
    // read one file's notes, links and properties (the same call `Vault::upsert` makes)
    let one = |rel: &&String| crate::parse_page(&contents[*rel], comma_props);
    // how many threads: one per processor core the system offers, at most 8 (as `read_parallel`)
    let threads = std::thread::available_parallelism().map_or(1, |n| n.get()).min(8);
    if cfg!(target_family = "wasm") || threads < 2 || rels.len() < 200 {
        return rels.iter().map(one).collect(); // one after another
    }
    // split the list into one stretch per thread; each thread reads its stretch in order
    let stretch = rels.len().div_ceil(threads);
    std::thread::scope(|s| {
        // start the threads (each gets its own stretch of the list)
        let running: Vec<_> = rels.chunks(stretch).map(|part| s.spawn(move || part.iter().map(one).collect::<Vec<_>>())).collect();
        // join the stretches back together in their order; a thread that failed fails the open
        // the same way reading on one thread would have (its panic is passed on)
        running.into_iter().flat_map(|h| h.join().unwrap_or_else(|e| std::panic::resume_unwind(e))).collect()
    })
}

/// Read many files at once (Drive's virtual drive answers in parallel much faster).
/// Returns (rel, text, is_utf8); unreadable files are left out.
fn read_parallel<T: Clone + AsRef<Path> + Sync + Send>(root: &Path, rels: &[T]) -> Vec<(T, String, bool)> {
    let n = rels.len();
    let next = AtomicUsize::new(0);
    let out = Mutex::new(Vec::with_capacity(n));
    let one = |i: usize| {
        if let Ok(bytes) = std::fs::read(root.join(&rels[i])) {
            let item = match String::from_utf8(bytes) {
                Ok(t) => (rels[i].clone(), t, true),
                Err(e) => (rels[i].clone(), String::from_utf8_lossy(e.as_bytes()).into_owned(), false),
            };
            out.lock().unwrap_or_else(|p| p.into_inner()).push(item);
        }
    };
    if cfg!(target_family = "wasm") {
        (0..n).for_each(one); // (no threads in a web browser: one after another)
    } else {
        std::thread::scope(|s| {
            for _ in 0..n.clamp(1, 8) {
                s.spawn(|| loop {
                    let i = next.fetch_add(1, Ordering::Relaxed);
                    if i >= n {
                        break;
                    }
                    one(i);
                });
            }
        });
    }
    out.into_inner().unwrap_or_else(|p| p.into_inner())
}

#[derive(Serialize, Deserialize)]
struct CacheFile {
    v: u32,
    root: String,
    files: Vec<(String, Stamp, String)>,
    /// When each file was made, as the app knows it (`App::born`). (Older caches have none.)
    #[serde(default)]
    born: HashMap<String, u64>,
}

/// The page list kept for quick capture (`App::write_page_names`, review L5).
#[derive(Serialize, Deserialize)]
struct NamesFile {
    /// this file's shape (a list of another shape is never read)
    v: u32,
    /// the notes folder it's of
    root: String,
    /// `App::page_list`: each page's name and its file's change time in seconds (0: no file yet)
    pages: Vec<(String, u64)>,
}
const NAMES_VERSION: u32 = 1;

/// Where the page list for the notes folder `root` is kept (beside its index cache).
fn names_path(root: &Path) -> Option<PathBuf> {
    Some(CACHE_DIR.get()?.join(format!("pages-{}.json", content_hash(&root.display().to_string()))))
}

/// The page list the app last kept for the notes folder `root` (`App::write_page_names`), for
/// quick capture to show at once while it opens the folder (review L5); None when there's none, it
/// can't be read, or it's of another folder. It may be a little behind the folder (files changed
/// since the app last kept it): only a first list, replaced by `App::page_list` once the folder is
/// open, and never used to decide where a note goes.
pub fn saved_page_list(root: &Path) -> Option<Vec<(String, u64)>> {
    let bytes = std::fs::read(names_path(root)?).ok()?;
    let n: NamesFile = serde_json::from_slice(&bytes).ok()?;
    // only a list of this shape, of this folder
    (n.v == NAMES_VERSION && n.root == root.display().to_string()).then_some(n.pages)
}

fn cache_path(root: &Path) -> Option<PathBuf> {
    Some(CACHE_DIR.get()?.join(format!("vault-{}.json", content_hash(&root.display().to_string()))))
}

type Cached = (HashMap<String, (Stamp, String)>, HashMap<String, u64>);

fn load_cache(root: &Path) -> Cached {
    let Some(p) = cache_path(root) else { return Default::default() };
    let Ok(bytes) = std::fs::read(&p) else { return Default::default() };
    match serde_json::from_slice::<CacheFile>(&bytes) {
        Ok(c) if c.v == CACHE_VERSION && c.root == root.display().to_string() => {
            (c.files.into_iter().map(|(r, st, t)| (r, (st, t))).collect(), c.born)
        }
        _ => Default::default(),
    }
}

/// What a rescan needs, copied out so the slow part can run without holding the app.
pub struct ScanPlan {
    root: PathBuf,
    opened: u64,
    cfg: Config,
    files: HashMap<String, Stamp>,
    config_stamp: Option<Stamp>,
}

/// Files that changed on disk, already read.
pub struct Changes {
    /// The notes folder they were read from (review 17b: a rescan that read one folder is never
    /// taken into another one opened meanwhile; `App::apply_changes` checks this, and which opening
    /// of the folder it was).
    pub root: PathBuf,
    opened: u64,
    now: HashMap<String, Stamp>,
    /// creation times the system gives (`made_of`)
    made: HashMap<String, u64>,
    read: Vec<(String, String, bool)>,
    removed: Vec<String>,
    base: HashMap<String, Stamp>,
    /// config.edn changed and read again (its stamp, its settings); its stamp before
    config: Option<(Option<Stamp>, Config)>,
    config_base: Option<Stamp>,
}

/// thinky's own folder in a notes folder (Build 64): its settings (`config.edn`, `thinky.json`), the
/// backups (`bak/`), the bin (`.recycle/`) and the safety copies (`.safety-<device>/`). Hidden, so
/// Logseq (which skips every path part starting with ".") and Obsidian don't list its backups as notes.
pub const OWN_DIR: &str = ".thinky";
/// The same folder in a notes folder made before Build 64, or with Logseq: Logseq's own folder. The
/// files inside are named the same, so renaming one to the other is all either app needs.
pub const OLD_DIR: &str = "logseq";

/// Which of the two a notes folder uses: `.thinky` when it holds the settings, else `logseq` when that
/// folder is there (older notes folders stay as they are, so Logseq keeps opening them), else
/// `.thinky` (a new notes folder). Looked up each time, so a folder renamed while open is followed.
pub fn own_dir(root: &Path) -> &'static str {
    if root.join(OWN_DIR).join("config.edn").is_file() {
        OWN_DIR
    } else if root.join(OLD_DIR).is_dir() {
        OLD_DIR
    } else {
        OWN_DIR
    }
}

/// Either folder's name (any capitals): what is never a page, a picture's text or part of a backup.
pub fn is_own_dir_name(name: &str) -> bool {
    name.eq_ignore_ascii_case(OWN_DIR) || name.eq_ignore_ascii_case(OLD_DIR)
}

/// Where the settings are in this notes folder (a rescan reports a change to them by this path).
pub fn config_rel(root: &Path) -> String {
    format!("{}/config.edn", own_dir(root))
}

/// Settings kept in the notes folder for every device (Build 37; `App::folder_settings`).
pub fn folder_settings_rel(root: &Path) -> String {
    format!("{}/thinky.json", own_dir(root))
}

/// config.edn's stamp (None: no file, or it can't be looked at).
fn config_stamp(root: &Path) -> Option<Stamp> {
    std::fs::metadata(root.join(config_rel(root))).ok().filter(|m| m.is_file()).map(|m| stamp_of(&m))
}

/// Scan the folders and read changed files (no app lock needed). A changed config.edn is read too:
/// only a whole file counts (one that can't be read just now, is gone, or is half written stays
/// unread, and the settings as they are, until a later rescan finds it readable).
pub fn collect_changes(plan: ScanPlan) -> Changes {
    let (now, made) = scan(&plan.root, &plan.cfg);
    let to_read: Vec<String> = now.iter().filter(|(r, st)| plan.files.get(*r) != Some(st)).map(|(r, _)| r.clone()).collect();
    let removed: Vec<String> = plan.files.keys().filter(|r| !now.contains_key(*r)).cloned().collect();
    let read = read_parallel(&plan.root, &to_read);
    let cs = config_stamp(&plan.root);
    let config = (cs.is_some() && cs != plan.config_stamp)
        .then(|| std::fs::read_to_string(plan.root.join(config_rel(&plan.root))).ok().filter(|t| crate::edn::parse(t).is_some()))
        .flatten()
        .map(|t| (cs, Config::from_edn(&t)));
    Changes { root: plan.root, opened: plan.opened, now, made, read, removed, base: plan.files, config, config_base: plan.config_stamp }
}

/// A name the user typed for a page: trimmed, one line, not empty.
fn clean_name(s: &str) -> Result<String, String> {
    let n = s.trim();
    if n.is_empty() {
        return Err("The name is empty.".into());
    }
    if n.contains(['\n', '\r']) {
        return Err("A page name has to fit on one line.".into());
    }
    if n.contains("[[") || n.contains("]]") {
        return Err("A page name can't contain [[ or ]].".into());
    }
    Ok(n.to_string())
}

/// A file's bytes when it holds at most `max`, else `Err(its size)`: the size is checked before
/// reading, and the read stops one byte past the limit, so a file that grows meanwhile is caught too.
pub(crate) fn read_at_most(path: &Path, max: usize) -> std::io::Result<Result<Vec<u8>, u64>> {
    let f = std::fs::File::open(path)?;
    let len = f.metadata()?.len();
    if len > max as u64 {
        return Ok(Err(len));
    }
    let mut bytes = Vec::with_capacity(len as usize);
    std::io::Read::read_to_end(&mut std::io::Read::take(f, max as u64 + 1), &mut bytes)?;
    if bytes.len() > max {
        return Ok(Err(bytes.len() as u64));
    }
    Ok(Ok(bytes))
}

/// Minimal base64 decoder (standard alphabet, padding optional, whitespace ignored).
fn b64_decode(s: &str) -> Result<Vec<u8>, String> {
    b64_decode_max(s, MAX_ASSET_BYTES)
}

/// `b64_decode`, refusing data that would decode to more than `max` bytes before any of it is
/// decoded (its size is counted from the letters first, so nothing big is set aside for it).
fn b64_decode_max(s: &str, max: usize) -> Result<Vec<u8>, String> {
    let s = s.split_once("base64,").map_or(s, |(_, d)| d); // accept data: URLs
    let letters = s.bytes().filter(|c| !matches!(c, b'=' | b'\n' | b'\r' | b' ')).count();
    if letters / 4 * 3 + (letters % 4 * 6 / 8) > max {
        return Err(format!("That file is over {} MB; pick a smaller one.", max / 1_000_000));
    }
    let mut out = Vec::with_capacity(letters * 3 / 4);
    let mut buf = 0u32;
    let mut bits = 0;
    for c in s.bytes() {
        let v = match c {
            b'A'..=b'Z' => c - b'A',
            b'a'..=b'z' => c - b'a' + 26,
            b'0'..=b'9' => c - b'0' + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            b'=' | b'\n' | b'\r' | b' ' => continue,
            _ => return Err("The file data is damaged.".into()),
        } as u32;
        buf = buf << 6 | v;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((buf >> bits) as u8);
        }
    }
    Ok(out)
}

/// One note's (or the page's) property lines with `old` (lowercase) renamed to `new`, every other
/// byte kept; when the same note already has `new`, `old`'s value is added to that line after a
/// comma (", ") and `old`'s line goes. Only whole `key:: value` lines count (a note's first line
/// too, as Logseq reads it). Returns the new text and how many lines changed, or None.
fn rename_prop_lines(text: &str, old: &str, new: &str) -> Option<(String, usize)> {
    let mut lines: Vec<String> = text.split_inclusive('\n').map(str::to_string).collect();
    let start = 0;
    // lines inside a code block are code, never properties (as `parse_page` reads them)
    let mut in_fence = false;
    let code: Vec<bool> = lines
        .iter()
        .map(|l| {
            let fence = crate::doc::fence_line(l.trim());
            let c = in_fence || fence;
            if fence {
                in_fence = !in_fence;
            }
            c
        })
        .collect();
    let key_of = |i: usize, l: &str| if code[i] { None } else { crate::parse::property(l.trim_start().trim_end_matches(['\n', '\r'])).map(|(k, _)| k) };
    let target = lines.iter().enumerate().skip(start).find(|(i, l)| key_of(*i, l).as_deref() == Some(&new.to_lowercase())).map(|(i, _)| i);
    let mut n = 0;
    let mut drop = vec![];
    for i in start..lines.len() {
        if key_of(i, &lines[i]).as_deref() != Some(old) {
            continue;
        }
        let l = lines[i].clone();
        let lead = l.len() - l.trim_start().len();
        let body = &l[lead..];
        let cut = body.find("::").unwrap_or(0);
        if let Some(j) = target {
            // merge into the line the note already has: its value, then this one's
            let end = |s: &str| s.len() - s.trim_end_matches(['\n', '\r']).len();
            let val = body[cut + 2..].trim_end_matches(['\n', '\r']).trim();
            if !val.is_empty() {
                let tl = lines[j].clone();
                let (keep, nl) = tl.split_at(tl.len() - end(&tl));
                let joined = if keep.trim_end().ends_with("::") { format!("{} {val}", keep.trim_end()) } else { format!("{}, {val}", keep.trim_end()) };
                lines[j] = format!("{joined}{nl}");
            }
            drop.push(i);
        } else {
            lines[i] = format!("{}{new}{}", &l[..lead], &body[cut..]);
        }
        n += 1;
    }
    // (the text's end stays as it was: with or without a last line break)
    let ended = text.ends_with('\n');
    for i in drop.into_iter().rev() {
        lines.remove(i);
    }
    let mut out = lines.concat();
    if !ended {
        while out.ends_with(['\n', '\r']) {
            out.pop();
        }
    }
    (n > 0).then_some((out, n))
}

/// A property renamed in one file's text (page properties and every note's), the file's shape kept.
fn rename_prop_in_text(text: &str, old: &str, new: &str) -> Option<(String, usize)> {
    let mut doc = split_doc(text);
    let mut n = 0;
    if let Some((p, k)) = rename_prop_lines(&doc.preamble, old, new) {
        doc.preamble = p;
        n += k;
    }
    for b in &mut doc.blocks {
        if let Some((tx, k)) = rename_prop_lines(&b.text, old, new) {
            b.text = tx;
            n += k;
        }
    }
    (n > 0).then(|| (keep_shape(Some(text), join_doc(&doc), doc.crlf), n))
}

/// Apply a page rename to one file's text. None when nothing changed.
fn rename_in_text(text: &str, olds: &[String], new: &str, comma: &[String]) -> Option<String> {
    let mut doc = split_doc(text);
    rename_doc(&mut doc, olds, new, comma).then(|| keep_shape(Some(text), join_doc(&doc), doc.crlf))
}

/// A renamed (or merged) page's links in another file, made safely (`rewrite`: a version saved
/// elsewhere meanwhile is read again and changed instead). Done: changed; Left: no link to change;
/// None: it couldn't be read or written, or kept changing (the caller lists it as skipped).
fn link_rewrite(path: &Path, olds: &[String], new: &str, comma: &[String]) -> Option<Rewrite> {
    rewrite(path, "", 3, |cur| Ok(cur.and_then(|c| rename_in_text(c, olds, new, comma)))).ok().filter(|r| !matches!(r, Rewrite::Busy))
}

/// `rename_in_text` on a page already split: links to `olds` in its properties and notes now point
/// at `new` (only the notes that change are touched). true: something changed.
fn rename_doc(doc: &mut Doc, olds: &[String], new: &str, comma: &[String]) -> bool {
    let mut changed = false; // whether any link was changed
    if let Some(p) = crate::text::rename_refs(&doc.preamble, olds, new, comma) {
        doc.preamble = p; // the page's properties
        changed = true;
    }
    for b in &mut doc.blocks {
        // a plain paragraph (no bullet) gets the change in its own lines, so its layout stays
        // (else it, and everything after it, would be written back as bullets: review claim S5)
        if let (true, Some(raw)) = (b.plain, &b.raw) {
            if let Some(r) = crate::text::rename_refs(raw, olds, new, comma) {
                crate::doc::set_plain_raw(b, r); // new lines and the words read from them
                changed = true;
            }
        } else if let Some(t) = crate::text::rename_refs(&b.text, olds, new, comma) {
            b.text = t; // a note: its words; it is written as a note again
            changed = true;
        }
    }
    changed
}

/// Can a page's YAML header (if it has one) all become `key:: value` properties (`parse::yaml_props`):
/// one-line values, `[a, b]` lists and `- item` lists? Not: a value over several lines (`|`, `>`,
/// an indented continuation) or nested keys, which a merge would lose.
fn yaml_header_simple(text: &str) -> bool {
    let d = split_doc(text);
    let pre: Vec<&str> = d.preamble.split_inclusive('\n').collect();
    let fm = crate::doc::front_matter_len(&pre).unwrap_or(0);
    let mut list = false; // (after a key with no value: its "- item" lines)
    for l in pre.iter().take(fm).skip(1) {
        let t = l.trim_end_matches(['\n', '\r']);
        if t.trim_end() == "---" || t.trim_end() == "..." {
            break;
        }
        if t.trim().is_empty() || t.starts_with('#') {
            continue;
        }
        if t.starts_with(' ') || t.starts_with('\t') || t.starts_with("- ") || t == "-" {
            if !list || !t.trim_start().starts_with("- ") || crate::doc::yaml_key(t.trim_start().trim_start_matches("- ")).is_some() {
                return false;
            }
            continue;
        }
        match crate::doc::yaml_key(t) {
            Some((k, v)) => {
                let v = v.trim();
                // (a name of several words can't be a `key::` line)
                if v.starts_with('|') || v.starts_with('>') || k.contains(' ') {
                    return false;
                }
                list = v.is_empty();
            }
            None => return false,
        }
    }
    true
}

/// The notes of a page being merged into another (`App::merge_pages`), as new notes for the end of
/// that page: its properties first, as a note of their own (Logseq lines as written, a YAML
/// header's as `key:: value`; `title::` left out: the name goes away; `alias::` too: its names
/// join the other page's own aliases, `add_aliases`), then its notes (paragraphs
/// before its first bullet become bullets; a note never steps in more than one level below the one
/// before it), links to `olds` pointing at `new`. Also: did its properties come along?
fn moved_notes(text: &str, olds: &[String], new: &str, comma: &[String]) -> (Vec<DocBlock>, bool) {
    let d = split_doc(text);
    // (title:: goes: the name goes away; alias:: goes to the other page's own alias::, `add_aliases`)
    let gone_key = |k: &str| matches!(k, "title" | "alias" | "aliases");
    let is_title = |l: &str| crate::parse::property(l.trim()).is_some_and(|(k, _)| gone_key(&k));
    let pre: Vec<&str> = d.preamble.split_inclusive('\n').collect();
    let fm = crate::doc::front_matter_len(&pre).unwrap_or(0);
    let mut props: Vec<String> = crate::parse::yaml_props(&pre[..fm]).into_iter().filter(|(k, _)| !gone_key(k)).map(|(k, v)| format!("{k}:: {v}")).collect();
    let mut on_top = fm > 0; // (the page has properties at the top of its file)
    for l in &pre[fm..] {
        let l = l.trim_end_matches(['\n', '\r']).trim();
        if crate::parse::property(l).is_some() {
            on_top = true;
            if !is_title(l) {
                props.push(l.to_string());
            }
        }
    }
    let mut came = !props.is_empty();
    let mut out = vec![];
    let mut prev: Option<usize> = None;
    let mut push = |text: String, depth: usize, out: &mut Vec<DocBlock>| {
        let text = crate::text::rename_refs(&text, olds, new, comma).unwrap_or(text);
        let depth = prev.map_or(0, |p| depth.min(p + 1));
        prev = Some(depth);
        out.push(DocBlock { depth, text, raw: None, plain: false });
    };
    if came {
        push(props.join("\n"), 0, &mut out);
    }
    for (n, b) in d.blocks.iter().enumerate() {
        let mut t = b.text.clone();
        // Logseq's other place for page properties: a first note holding only them
        let lines = || t.split('\n').filter(|l| !l.trim().is_empty());
        if n == 0 && !on_top && !b.plain && b.depth == 0 && lines().count() > 0 && lines().all(|l| crate::parse::property(l.trim()).is_some()) {
            t = lines().filter(|l| !is_title(l)).collect::<Vec<_>>().join("\n");
            if t.is_empty() {
                continue;
            }
            came = true;
        }
        push(t, b.depth, &mut out);
    }
    (out, came)
}

/// Set an existing `title::` property (preamble or a properties-only first block) to `new`.
fn set_title_prop(text: &str, new: &str) -> String {
    let mut doc = split_doc(text);
    let fix = |s: &str| -> Option<String> {
        let mut changed = false;
        let lines: Vec<String> = s
            .split('\n')
            .map(|l| {
                let t = l.trim_start();
                if t.to_lowercase().starts_with("title::") {
                    changed = true;
                    let lead = &l[..l.len() - t.len()];
                    let cr = if l.ends_with('\r') { "\r" } else { "" };
                    format!("{lead}title:: {new}{cr}")
                } else {
                    l.to_string()
                }
            })
            .collect();
        changed.then(|| lines.join("\n"))
    };
    if let Some(p) = fix(&doc.preamble) {
        doc.preamble = p;
    } else if let Some(b) = doc.blocks.first_mut() {
        if let Some(t) = fix(&b.text) {
            b.text = t;
        }
    }
    keep_shape(Some(text), join_doc(&doc), doc.crlf)
}

/// Add `names` to a page's own `alias::` (Merge into…: the merged page's aliases keep leading to
/// its notes): at the end of its `alias::` line among the page's properties, else as a new
/// `alias::` line where `title::` would go. Names it already has, or `name` itself, are left out.
fn add_aliases(text: &str, name: &str, names: &[String], comma: &[String]) -> String {
    let have = crate::parse::parse_page(text, comma).aliases;
    let mut add: Vec<&String> = vec![];
    for n in names {
        let k = crate::key(n);
        if k != crate::key(name) && !have.iter().any(|h| crate::key(h) == k) && !add.iter().any(|a| crate::key(a) == k) {
            add.push(n);
        }
    }
    if add.is_empty() {
        return text.to_string();
    }
    let joined = add.iter().map(|n| n.as_str()).collect::<Vec<_>>().join(", ");
    let extend = |s: &str| -> Option<String> {
        let mut done = false;
        let lines: Vec<String> = s
            .split('\n')
            .map(|l| match crate::parse::property(l.trim()) {
                Some((k, v)) if !done && k == "alias" => {
                    done = true;
                    let cr = if l.ends_with('\r') { "\r" } else { "" };
                    format!("{}{}{joined}{cr}", l.trim_end(), if v.is_empty() { " " } else { ", " })
                }
                _ => l.to_string(),
            })
            .collect();
        done.then(|| lines.join("\n"))
    };
    let mut doc = split_doc(text);
    let pre: Vec<&str> = doc.preamble.split_inclusive('\n').collect();
    let fm = crate::doc::front_matter_len(&pre).unwrap_or(0);
    if let Some(rest) = extend(&pre[fm..].concat()) {
        doc.preamble = format!("{}{rest}", pre[..fm].concat());
        return keep_shape(Some(text), join_doc(&doc), doc.crlf);
    }
    let props_block = |b: &DocBlock| {
        let lines: Vec<&str> = b.text.split('\n').map(|l| l.trim()).filter(|l| !l.is_empty()).collect();
        b.depth == 0 && !b.plain && !lines.is_empty() && lines.iter().all(|l| crate::parse::property(l).is_some())
    };
    let line = format!("alias:: {joined}");
    // no alias:: yet: a new line after the page's last property (every other byte stays)
    let nl = if doc.crlf { "\r\n" } else { "\n" };
    if let Some(last) = (fm..pre.len()).rev().find(|&i| crate::parse::property(pre[i].trim()).is_some()) {
        let mut p: String = pre[..=last].concat();
        if !p.ends_with('\n') {
            p.push_str(nl);
        }
        p.push_str(&format!("{line}{nl}"));
        p.push_str(&pre[last + 1..].concat());
        doc.preamble = p;
        return keep_shape(Some(text), join_doc(&doc), doc.crlf);
    }
    if let Some(b) = doc.blocks.first_mut().filter(|b| fm == 0 && props_block(b)) {
        b.text = extend(&b.text).unwrap_or_else(|| format!("{}\n{line}", b.text.trim_end_matches('\n')));
        return keep_shape(Some(text), join_doc(&doc), doc.crlf);
    }
    add_page_prop(text, &line)
}

/// Give a page's text the `title::` property it lacks: with its page properties at the top (after
/// a YAML header), or in Logseq's properties-only first block, else as a new first line. Nothing
/// else in the file changes.
fn add_title_prop(text: &str, new: &str) -> String {
    add_page_prop(text, &format!("title:: {new}"))
}

/// Add one page property line (`key:: value`) where `add_title_prop` puts `title::`.
fn add_page_prop(text: &str, line: &str) -> String {
    let new = line;
    let mut doc = split_doc(text);
    let nl = if doc.crlf { "\r\n" } else { "\n" };
    let pre: Vec<&str> = doc.preamble.split_inclusive('\n').collect();
    let fm = crate::doc::front_matter_len(&pre).unwrap_or(0);
    let props_on_top = pre[fm..].iter().any(|l| crate::parse::property(l.trim_end_matches(['\n', '\r'])).is_some());
    let props_block = |b: &DocBlock| {
        let lines: Vec<&str> = b.text.split('\n').map(|l| l.trim()).filter(|l| !l.is_empty()).collect();
        b.depth == 0 && !b.plain && !lines.is_empty() && lines.iter().all(|l| crate::parse::property(l).is_some())
    };
    match doc.blocks.first_mut() {
        Some(b) if fm == 0 && !props_on_top && props_block(b) => b.text = format!("{new}\n{}", b.text),
        _ => {
            let mut p: String = pre[..fm].concat();
            if !p.is_empty() && !p.ends_with('\n') {
                p.push_str(nl);
            }
            p.push_str(&format!("{new}{nl}"));
            p.push_str(&pre[fm..].concat());
            doc.preamble = p;
        }
    }
    keep_shape(Some(text), join_doc(&doc), doc.crlf)
}

impl App {
    /// Open a notes folder (the app). A `.thinky/config.edn` that is there but can't be read just now
    /// stops it (`capture::read_config`): the notes are never shown, nor journal days placed, by
    /// guessed settings; the app says so and offers Try again.
    pub fn open(root: &Path) -> Result<App, String> {
        Self::load(root, true)
    }

    /// Open a notes folder only to read it (the health check, the Windows capture box): the index
    /// cache is used, so only files changed since are read, but never written (nor a safety copy
    /// made). Its settings as for `open`.
    pub fn open_read_only(root: &Path) -> Result<App, String> {
        Self::load(root, false)
    }

    /// Open a notes folder; `keep_cache`: write the index cache (the app itself). Not for the
    /// read-only opens, which would otherwise make the cache forget texts that changes made
    /// elsewhere replaced, before the app has put them in a safety copy.
    fn load(root: &Path, keep_cache: bool) -> Result<App, String> {
        if !root.is_dir() {
            return Err(format!("Folder not found: {}", root.display()));
        }
        // (its stamp first: a change while it's read is seen by the next rescan)
        let config_stamp = config_stamp(root);
        let cfg = crate::capture::read_config(root).map_err(|e| format!("Couldn't read your notes settings ({}) just now, so your notes weren't opened: with the wrong settings, journals would show and be saved in the wrong place. Try again in a moment. If the folder is on Google Drive, check that Drive is running. ({e})", config_rel(root)))?;
        let (stamps, made) = scan(root, &cfg);
        let (mut cache, noted) = load_cache(root);
        let cache_had = cache.len();
        let mut contents = HashMap::new();
        let mut to_read = vec![];
        // what the cache held of files that changed while the app was closed (for the safety copy)
        let mut earlier: HashMap<String, (Stamp, String)> = HashMap::new();
        for (rel, st) in &stamps {
            match cache.remove(rel) {
                Some((cst, text)) if cst == *st => {
                    contents.insert(rel.clone(), text);
                }
                Some(old) => {
                    earlier.insert(rel.clone(), old);
                    to_read.push(rel.clone());
                }
                None => to_read.push(rel.clone()),
            }
        }
        // the rest of the cache: files gone since (removed, renamed or moved elsewhere)
        let mut replaced: Vec<(String, Stamp, String)> = cache.into_iter().map(|(r, (st, t))| (r, st, t)).collect();
        let mut non_utf8 = HashSet::new();
        let mut files = HashMap::new();
        for (rel, text, utf8) in read_parallel(root, &to_read) {
            if !utf8 {
                non_utf8.insert(rel.clone());
            }
            if let Some((st, old)) = earlier.remove(&rel) {
                if !utf8 || old != text {
                    replaced.push((rel.clone(), st, old));
                }
            }
            contents.insert(rel, text);
        }
        replaced.extend(earlier.into_iter().map(|(r, (st, t))| (r, st, t))); // changed, and unreadable now
        // index in a fixed order, so which file wins a duplicated page name is stable
        let mut rels: Vec<&String> = contents.keys().collect();
        rels.sort();
        let mut vault = Vault::with_config(cfg);
        // Reading each file's notes and links is most of an open's time (review L5/L8: about half a
        // second for 23,000 files on one thread), and each file is read on its own, so it's done on
        // several threads at once; the index is then filled one file at a time in the same order.
        let parsed = parse_parallel(&rels, &contents, &vault.config.comma_props);
        for (rel, page) in rels.into_iter().zip(parsed) {
            vault.upsert_parsed(rel, &contents[rel], page);
            files.insert(rel.clone(), stamps[rel]);
        }
        give_names_back(&mut vault, &contents); // a copy read before the real page gives its name back
        for rel in &non_utf8 {
            contents.remove(rel); // never cache text we couldn't read exactly
        }
        // when each file was made (All pages' "Created"); a cache from before kept none: written once
        let born: HashMap<String, u64> = files.iter().map(|(r, st)| (r.clone(), born_from(noted.get(r).copied(), made.get(r).copied(), *st))).collect();
        let cache_dirty = !to_read.is_empty() || cache_had != contents.len() || born.keys().any(|r| !noted.contains_key(r));
        // `replaced`: for the safety copy made next (start_safety_copy). Until they're in a copy, the
        // index cache on disk is the only place that has those earlier texts: it's written now only
        // when there are none (else by start_safety_copy once they're kept, or the next persist).
        // Opened only to read (the capture box, the check), it's never written: see write_cache.
        static OPENED: AtomicUsize = AtomicUsize::new(1);
        let opened = OPENED.fetch_add(1, Ordering::Relaxed) as u64;
        let mut app = App { root: root.to_path_buf(), vault, files, contents, non_utf8, cache_dirty, replaced, keep_cache, born, last_merge: None, last_filing: None, config_stamp, opened };
        if keep_cache && app.replaced.is_empty() {
            app.write_cache();
        }
        // quick capture's page list (review L5): written with the cache, and now if there's none yet
        // (a folder opened before this file existed, or whose cache didn't need writing)
        if keep_cache && names_path(root).is_some_and(|p| !p.exists()) {
            app.write_page_names();
        }
        Ok(app)
    }

    /// Persist file texts so the next start only reads files that changed. The cache forgets the
    /// earlier texts that changes made elsewhere replaced, so those go into a safety copy first; if
    /// that copy can't be made, the cache isn't written (the one on disk still has them).
    fn write_cache(&mut self) {
        if !self.keep_cache {
            return; // opened only to read: nothing is written, not the cache, not a safety copy
        }
        if !self.keep_replaced() {
            return;
        }
        if !self.cache_dirty {
            return;
        }
        let Some(p) = cache_path(&self.root) else { return };
        let mut files: Vec<(String, Stamp, String)> = self
            .contents
            .iter()
            .filter_map(|(r, t)| Some((r.clone(), *self.files.get(r)?, t.clone())))
            .collect();
        files.sort_by(|a, b| a.0.cmp(&b.0));
        let born = self.born.iter().filter(|(r, _)| self.contents.contains_key(*r)).map(|(r, t)| (r.clone(), *t)).collect();
        let c = CacheFile { v: CACHE_VERSION, root: self.root.display().to_string(), files, born };
        if let Ok(bytes) = serde_json::to_vec(&c) {
            let _ = std::fs::create_dir_all(p.parent().unwrap_or(Path::new(".")));
            let tmp = p.with_extension("tmp");
            if std::fs::write(&tmp, bytes).is_ok() && std::fs::rename(&tmp, &p).is_ok() {
                self.cache_dirty = false;
                self.write_page_names(); // the page names too, for quick capture (review L5)
            }
        }
    }

    /// Keep the page list (`page_list`) in a small file next to the index cache, so quick capture
    /// can show the pages at once instead of after reading the whole folder (review L5). Only the
    /// app itself writes it (never an open only to read); written with the index cache, and at
    /// start when it's missing. A file that can't be written is left out: quick capture then waits
    /// for the folder, as before.
    fn write_page_names(&self) {
        if !self.keep_cache {
            return; // opened only to read: nothing is written
        }
        let Some(p) = names_path(&self.root) else { return };
        // the list, and which folder it's of (another folder's list is never shown)
        let n = NamesFile { v: NAMES_VERSION, root: self.root.display().to_string(), pages: self.page_list() };
        if let Ok(bytes) = serde_json::to_vec(&n) {
            let _ = std::fs::create_dir_all(p.parent().unwrap_or(Path::new(".")));
            // written to a temporary file first, then renamed over the old one: a reader never
            // sees half a list
            let tmp = p.with_extension("tmp");
            if std::fs::write(&tmp, bytes).is_err() || std::fs::rename(&tmp, &p).is_err() {
                let _ = std::fs::remove_file(&tmp); // never leave half a file behind
            }
        }
    }

    /// Settings kept in the notes folder itself (Build 37): `.thinky/thinky.json`, so the laptop and the
    /// phone agree through the folder's sync (Property display's rules live here). Logseq and Obsidian
    /// leave the file alone. A missing or unreadable file reads as no settings.
    pub fn folder_settings(&self) -> serde_json::Value {
        let p = self.root.join(folder_settings_rel(&self.root));
        std::fs::read_to_string(&p)
            .ok()
            .and_then(|t| serde_json::from_str::<serde_json::Value>(t.trim_start_matches('\u{feff}')).ok())
            .filter(serde_json::Value::is_object)
            .unwrap_or_else(|| serde_json::json!({}))
    }

    /// Change one of those settings (`value` null removes it), read fresh from the file right before, so
    /// a change another device synced meanwhile isn't lost; written like a note (`rewrite`: a hidden
    /// temporary file, put in place only if the file still holds what was read, else read again and
    /// redone, 3 times). Returns the settings as saved.
    pub fn set_folder_setting(&self, key: &str, value: serde_json::Value) -> Result<serde_json::Value, String> {
        let key = key.trim();
        if key.is_empty() || key.len() > 64 {
            return Err("That setting has no name.".into());
        }
        let p = self.root.join(folder_settings_rel(&self.root));
        let rel = folder_settings_rel(&self.root);
        let broken = format!("The notes folder's thinky settings file ({rel}) can't be read, so it wasn't changed.");
        let mut all = serde_json::json!({});
        let done = rewrite(&p, &rel, 3, |cur| {
            all = match cur {
                None => serde_json::json!({}),
                Some(t) => serde_json::from_str::<serde_json::Value>(t.trim_start_matches('\u{feff}')).ok().filter(serde_json::Value::is_object).ok_or_else(|| broken.clone())?,
            };
            let map = all.as_object_mut().expect("an object");
            if value.is_null() {
                map.remove(key);
            } else {
                map.insert(key.to_string(), value.clone());
            }
            Ok(Some(serde_json::to_string_pretty(&all).map_err(|e| e.to_string())? + "\n"))
        })
        .map_err(|e| if e == broken { e } else { format!("Couldn't save the setting: {e}") })?;
        match done {
            Rewrite::Busy => Err(format!("{rel} kept changing (another device is saving it), so the setting wasn't saved. Try again in a moment.")),
            _ => Ok(all),
        }
    }

    pub fn summary(&self) -> VaultSummary {
        VaultSummary { root: self.root.display().to_string(), own: own_dir(&self.root), pages: self.vault.page_count(), config: self.vault.config.clone() }
    }

    /// Snapshot for a rescan (cheap): see `collect_changes` and `apply_changes`.
    pub fn scan_plan(&self) -> ScanPlan {
        ScanPlan { root: self.root.clone(), opened: self.opened, cfg: self.vault.config.clone(), files: self.files.clone(), config_stamp: self.config_stamp }
    }

    /// Take in files that changed on disk. Files the app itself wrote since the snapshot are
    /// left alone (their newer state is already indexed). Returns the changed paths. Changes read
    /// from another folder, or for another opening of this one (the folder was switched while they
    /// were being read), are ignored: nothing changes and nothing is returned.
    pub fn apply_changes(&mut self, ch: Changes) -> Vec<String> {
        if ch.root != self.root || ch.opened != self.opened {
            return vec![];
        }
        let mut changed = vec![];
        for (rel, text, utf8) in ch.read {
            if self.files.get(&rel) != ch.base.get(&rel) {
                continue; // saved by us meanwhile
            }
            if !utf8 || self.contents.get(&rel).is_some_and(|old| *old != text) {
                self.note_replaced(&rel);
            }
            self.vault.upsert(&rel, &text);
            self.files.insert(rel.clone(), ch.now[&rel]);
            let b = born_from(self.born.get(&rel).copied(), ch.made.get(&rel).copied(), ch.now[&rel]);
            self.born.insert(rel.clone(), b);
            if utf8 {
                self.non_utf8.remove(&rel);
                self.contents.insert(rel.clone(), text);
            } else {
                self.non_utf8.insert(rel.clone());
                self.contents.remove(&rel);
            }
            changed.push(rel);
        }
        for rel in ch.removed {
            if self.files.get(&rel) != ch.base.get(&rel) {
                continue;
            }
            self.note_replaced(&rel);
            self.vault.remove(&rel);
            self.files.remove(&rel);
            self.contents.remove(&rel);
            self.non_utf8.remove(&rel);
            self.born.remove(&rel);
            changed.push(rel);
        }
        give_names_back(&mut self.vault, &self.contents); // (a page's file brought back by a sync app)
        // the settings, changed elsewhere (Logseq, the phone) or arrived late (Google Drive); not when
        // the app itself changed them meanwhile (read again next time)
        if let Some((st, cfg)) = ch.config.filter(|_| self.config_stamp == ch.config_base) {
            if self.take_config(st, cfg) {
                changed.push(config_rel(&self.root));
            }
        }
        if !changed.is_empty() {
            self.cache_dirty = true;
        }
        // small changes are re-read cheaply at the next start; only big syncs are worth
        // rewriting the whole cache now (saves flash writes on the phone)
        if changed.len() >= 20 {
            self.write_cache();
        }
        changed
    }

    /// Settings read again because config.edn changed on disk (`collect_changes`). Those that decide
    /// which files are notes and how journal days are named and found (the folders, the date
    /// formats, comma properties) mean the index is made again, as when the folder opens (`load`:
    /// from the index cache, written first, so only files new to it are read); the others are simply
    /// taken. True when any changed.
    /// After the app wrote config.edn itself (`text` = what the file holds now): its own change needs
    /// nothing from a rescan, so the file's stamp is taken, but only when the settings in memory now equal
    /// the file's. A change made elsewhere that its write carried along (it re-reads the file first) is
    /// left for the next rescan to take in (Build 49: it was stamped away and missed until a restart).
    fn own_config_written(&mut self, text: &str) {
        if Config::from_edn(text) == self.vault.config {
            self.config_stamp = config_stamp(&self.root);
        }
    }

    fn take_config(&mut self, stamp: Option<Stamp>, cfg: Config) -> bool {
        let c = &self.vault.config;
        if *c == cfg {
            self.config_stamp = stamp;
            return false;
        }
        let index = (&c.pages_dir, &c.journals_dir, &c.journal_title_format, &c.journal_file_format, &c.comma_props);
        if index == (&cfg.pages_dir, &cfg.journals_dir, &cfg.journal_title_format, &cfg.journal_file_format, &cfg.comma_props) {
            self.vault.config = cfg;
            self.config_stamp = stamp;
            return true;
        }
        self.write_cache(); // (the texts as they are now; earlier texts into a safety copy first)
        match Self::load(&self.root, self.keep_cache) {
            Ok(fresh) => {
                *self = fresh;
                true
            }
            Err(e) => {
                crate::log::record(&format!("The notes settings changed, but couldn't be taken in yet: {e}"));
                false
            }
        }
    }

    /// A change made elsewhere is about to replace (or remove) this file's text: keep the text as it
    /// was for the next safety copy (every one, also several of the same note; within the copies'
    /// limits: 500 texts, 25 MB).
    fn note_replaced(&mut self, rel: &str) {
        let (Some(st), Some(text)) = (self.files.get(rel), self.contents.get(rel)) else { return };
        let bytes: usize = self.replaced.iter().map(|(_, _, t)| t.len()).sum();
        if self.replaced.len() < 500 && bytes + text.len() <= 25 << 20 {
            self.replaced.push((rel.to_string(), *st, text.clone()));
        }
    }

    /// Save the index cache if anything changed (the app calls this when it's put away).
    pub fn persist(&mut self) {
        self.write_cache();
    }

    /// Pick up files changed by sync, Claude or other apps. Returns the changed paths.
    pub fn rescan(&mut self) -> Vec<String> {
        let ch = collect_changes(self.scan_plan());
        self.apply_changes(ch)
    }

    /// A page as the editor needs it. A journal day without a file starts from the
    /// journal template (`:default-templates`), when one is set; `now` fills its variables.
    pub fn page(&self, name: &str, now: Option<(Date, String)>) -> PageView {
        let info = self.vault.page_info(name);
        let path = info.path.as_ref().map(|p| self.root.join(p));
        let mut error = None;
        let (text, readonly) = match path.as_deref().map(read_text) {
            Some(Ok(t)) => (t, false),
            Some(Err(ReadErr::NotText)) => (path.as_deref().and_then(|p| std::fs::read(p).ok()).map(|b| String::from_utf8_lossy(&b).into_owned()), true),
            Some(Err(e)) => {
                error = Some(e.say("this page's file"));
                (None, true)
            }
            None => (None, false),
        };
        let hash = text.as_deref().map(content_hash).unwrap_or_default();
        let mut doc = split_doc(text.as_deref().unwrap_or(""));
        let mut from_template = false;
        if text.is_none() && info.journal.is_some() && !self.vault.config.journal_template.is_empty() {
            let (today, time) = now.unwrap_or(((1970, 1, 1), String::new()));
            if let Some(blocks) = self.template(&self.vault.config.journal_template.clone(), &info.name, today, &time) {
                doc.blocks = blocks;
                from_template = !doc.blocks.is_empty();
            }
        }
        let mut refs = self.vault.linked_refs(name);
        for g in &mut refs {
            // (the times the app keeps for every file: no extra reading)
            g.changed = g.path.as_deref().and_then(|r| self.files.get(r)).map(|s| s.mtime_ns / 1_000_000_000);
            g.created = g.path.as_deref().and_then(|r| self.born.get(r)).copied();
        }
        PageView { refs, tagged: self.vault.pages_tagged(name), info, doc, hash, readonly, from_template, error }
    }

    fn record_write(&mut self, rel: &str, text: &str) {
        let md = std::fs::metadata(self.root.join(rel)).ok();
        self.record_written(rel, text, md);
    }

    /// `record_write` with the file's stamp as taken right after it was written (`each_file`).
    fn record_written(&mut self, rel: &str, text: &str, md: Option<std::fs::Metadata>) {
        self.vault.upsert(rel, text);
        if let Some(md) = md {
            let st = stamp_of(&md);
            self.files.insert(rel.to_string(), st);
            // (a save writes a new file under the old name: its creation time is now, the page's isn't)
            let b = born_from(self.born.get(rel).copied(), made_of(&md), st);
            self.born.insert(rel.to_string(), b);
        }
        self.contents.insert(rel.to_string(), text.to_string());
        self.non_utf8.remove(rel);
        self.cache_dirty = true;
    }

    fn forget(&mut self, rel: &str) {
        self.vault.remove(rel);
        self.files.remove(rel);
        self.contents.remove(rel);
        self.non_utf8.remove(rel);
        self.born.remove(rel);
        self.cache_dirty = true;
    }

    pub fn save(&mut self, req: SaveReq) -> Result<SaveRes, String> {
        let info = self.vault.page_info(&req.name);
        let rel = info.path.ok_or("page has no path")?;
        if req.path.as_ref().is_some_and(|p| *p != rel) {
            // the name now belongs to another file (renamed, or a duplicate name took over)
            return Err("This page's file changed (it was renamed or moved), so nothing was saved. Open the page again.".into());
        }
        let path = self.root.join(&rel);
        // The new text replaces exactly the bytes read (`Expect::Bytes`, checked again right before
        // it's written): a version saved elsewhere in between (Google Drive bringing the phone's, at
        // the very moment) is never written over; it's read again and merged like any other.
        for _ in 0..3 {
            let current = read_text(&path).map_err(|e| e.say("this page's file"))?;
            let cur_hash = current.as_deref().map(content_hash).unwrap_or_default();
            let mut merged = None;
            if cur_hash != req.base_hash {
                if req.force {
                    // "Keep mine": the other version goes to .thinky/bak first, so nothing is lost
                    if let Some(c) = &current {
                        self.backup(&rel, c)?;
                    }
                } else {
                    let base_text = self.last_read(&rel, &req.base_hash, req.base.as_ref());
                    let theirs = split_doc(current.as_deref().unwrap_or(""));
                    // A file cut off in the middle of a line (a sync app caught halfway through writing
                    // it): the notes it lacks are never taken as deleted. Tried again later, and if the
                    // file stays so, the clash screen (editor.js waitForFile).
                    let cut = match (&current, &base_text, &req.base) {
                        (Some(c), Some(bt), Some(b)) => cut_off(c, &theirs, bt, b),
                        _ => false,
                    };
                    match req.base.as_ref().and_then(|b| crate::merge::merge_docs_cut(b, &req.doc, &theirs, cut)) {
                        Some(m) => {
                            // The other version lacks notes this device left as they were. A deletion or an
                            // edit on another device can look exactly like a file cut short, so before such a
                            // merge is saved, the page as it was goes to .thinky/bak (History lists it).
                            let base = req.base.as_ref().map(|b| &b.blocks[..]).unwrap_or(&[]);
                            // (the same for page properties changed there)
                            let props = req.base.as_ref().is_some_and(|b| b.preamble == req.doc.preamble && b.preamble != theirs.preamble);
                            if props || crate::merge::theirs_removed(base, &req.doc.blocks, &theirs.blocks) {
                                // (no second one of the same words, say from a try a moment ago)
                                let same = |e: std::fs::DirEntry, t: &str| e.metadata().is_ok_and(|m| m.len() == t.len() as u64) && std::fs::read_to_string(e.path()).is_ok_and(|x| x == t);
                                let kept = |t: &str| std::fs::read_dir(self.bak_dir(&rel)).is_ok_and(|d| d.flatten().any(|e| same(e, t)));
                                if let Some(bt) = base_text.as_ref().filter(|t| !kept(t)) {
                                    // (a copy that can't be made never stops the save: it goes to the
                                    // problems log, and the start-up safety copy may still have the page)
                                    if let Err(e) = self.backup(&rel, bt) {
                                        crate::log::record(&format!("Couldn't keep {rel} in {}/bak before saving a merge that took notes out: {e}", own_dir(&self.root)));
                                    }
                                }
                            }
                            merged = Some(m)
                        }
                        None => return Ok(SaveRes { ok: false, hash: cur_hash, conflict: true, merged: None, unsettled: cut }),
                    }
                }
            }
            let doc = merged.as_ref().unwrap_or(&req.doc);
            let text = join_doc(doc);
            // a brand-new page with only an empty bullet is not worth a file
            if current.is_none() && text.trim().trim_start_matches('-').trim().is_empty() {
                return Ok(SaveRes { ok: true, hash: String::new(), conflict: false, merged: None, unsettled: false });
            }
            let mut text = keep_shape(current.as_deref(), text, doc.crlf);
            // (only a `title::` line of its own counts: not `subtitle::`, not words that mention it)
            let has_title = doc.preamble.lines().any(|l| crate::parse::property(l.trim()).is_some_and(|(k, _)| k == "title"));
            if current.is_none() && info.journal.is_none() && !has_title {
                // like Logseq: a name the file name can't hold exactly gets a title:: property,
                // with the page's properties (after a YAML header, never above its `---`)
                let stem = rel.rsplit('/').next().unwrap_or(&rel).trim_end_matches(".md");
                if self.vault.title_from_path(&format!("{}/{stem}.md", self.vault.config.pages_dir)).0 != info.name {
                    text = add_title_prop(&text, &info.name);
                }
            }
            // the file already holds exactly these words (a letter typed and deleted again, a note
            // folded and opened): nothing is written, so no sync app uploads it and no watcher wakes
            // (review claim 8, Nov 22). What the app keeps in memory is brought up to date if needed.
            if current.as_deref() == Some(text.as_str()) {
                if self.contents.get(&rel) != Some(&text) {
                    self.record_write(&rel, &text); // only memory is updated here, never the file
                }
                let merged = merged.map(|_| split_doc(&text)); // a merge that came to the same words
                return Ok(SaveRes { ok: true, hash: content_hash(&text), conflict: false, merged, unsettled: false });
            }
            match &current {
                // a new page: its own file (Vault::free_rel), written only where no file is yet; one
                // that turned up meanwhile is a clash like any change made elsewhere
                None if !write_atomic_checked(&path, &text, Expect::Missing)? => {
                    return Ok(SaveRes { ok: false, hash: hash_now(&path), conflict: true, merged: None, unsettled: false });
                }
                Some(c) if !write_atomic_checked(&path, &text, Expect::Bytes(c.as_bytes()))? => continue,
                _ => {}
            }
            self.record_write(&rel, &text);
            let merged = merged.map(|_| split_doc(&text));
            return Ok(SaveRes { ok: true, hash: content_hash(&text), conflict: false, merged, unsettled: false });
        }
        // saved elsewhere at every try: nothing written, tried again later
        Ok(SaveRes { ok: false, hash: hash_now(&path), conflict: true, merged: None, unsettled: true })
    }

    /// The page as this device last read it (`hash`): the text in memory when it is that version (its
    /// exact bytes), else rebuilt from the notes the editor started from, without a last line break
    /// that the file didn't have.
    fn last_read(&self, rel: &str, hash: &str, base: Option<&Doc>) -> Option<String> {
        if let Some(t) = self.contents.get(rel).filter(|t| content_hash(t) == hash) {
            return Some(t.clone());
        }
        let text = join_doc(base?);
        let bare = text.trim_end_matches(['\r', '\n']);
        Some(if content_hash(bare) == hash { bare.to_string() } else { text })
    }

    /// A page's backup folder, `.thinky/bak/<its file without .md>` (Logseq's place for its backups).
    fn bak_dir(&self, rel: &str) -> PathBuf {
        self.root.join(own_dir(&self.root)).join("bak").join(rel.trim_end_matches(".md"))
    }

    /// Keep a copy of a page's text in `.thinky/bak/<file>/<UTC time>.md` (Logseq's backup place); a
    /// second copy within the same second gets "-2", "-3"… (never overwrites one). Returns where it
    /// went (".thinky/bak/pages/Note/2026-10-27_01_32_00.md").
    fn backup(&self, rel: &str, text: &str) -> Result<String, String> {
        let stamp = crate::log::now_utc().replace([' ', ':'], "_").replace("_UTC", "");
        let dir = self.bak_dir(rel);
        let mut name = format!("{stamp}.md");
        let mut n = 2;
        while dir.join(&name).exists() {
            name = format!("{stamp}-{n}.md");
            n += 1;
        }
        write_atomic(&dir.join(&name), text).map_err(|e| format!("Couldn't keep a backup copy, so nothing was saved: {e}"))?;
        Ok(format!("{}/bak/{}/{name}", own_dir(&self.root), rel.trim_end_matches(".md")))
    }

    /// A page changed here (`mine`) and in its file (by another app) since `base`, in the same
    /// places: the file's version and the page in parts, for choosing note by note (the clash
    /// screen). `parts` is None when the page is too big to compare; `preamble` is set when both
    /// changed the page properties differently (base, mine, theirs). `path`: the file the editor
    /// opened (as for `save`: never another file's version); `base_hash`: the version it opened.
    pub fn clash(&self, name: &str, mine: &Doc, base: &Doc, base_hash: &str, path: Option<&str>) -> Result<Clash, String> {
        let rel = self.vault.page_info(name).path.ok_or("page has no path")?;
        if path.is_some_and(|p| p != rel) {
            return Err("This page's file changed (it was renamed or moved), so the two versions can't be compared.".into());
        }
        let current = read_text(&self.root.join(&rel)).map_err(|e| e.say("this page's file"))?;
        let gone = current.is_none(); // (deleted elsewhere, not cut off)
        let current = current.unwrap_or_default();
        let theirs = split_doc(&current);
        let cut = !gone && self.last_read(&rel, base_hash, Some(base)).is_some_and(|t| cut_off(&current, &theirs, &t, base));
        let parts = crate::merge::parts_cut(&base.blocks, &mine.blocks, &theirs.blocks, cut);
        let (b, m, t) = (&base.preamble, &mine.preamble, &theirs.preamble);
        let preamble = ((m != b && t != b && m != t) || crate::merge::props_cut(cut, base, mine, &theirs)).then(|| [b.clone(), m.clone(), t.clone()]);
        Ok(Clash { hash: content_hash(&current), theirs, parts, preamble, cut })
    }

    /// A sync app's conflict copy compared with its page (Build 43, he asked Nov 10; "Check this
    /// folder" → Compare and merge): the two lined up note by note (`merge::lcs`), each stretch where
    /// they differ one choice for the clash screen (this page's notes, the copy's, or both), the notes
    /// both have as they are. There's no "before" here (neither is older), so a stretch only one has
    /// is a choice too: nothing is taken in or left out unseen. Read only.
    pub fn compare_copy(&self, copy: &str) -> Result<CopyCompare, String> {
        if !self.files.contains_key(copy) || !conflict_copy_of(copy, &self.files, &self.vault) {
            return Err("That isn't a conflict copy in this notes folder.".into());
        }
        let orig = self.copy_original(copy).ok_or("The page this is a copy of isn't there (renamed or deleted?), so there's nothing to compare it with.")?;
        let read = |rel: &str| read_text(&self.root.join(rel)).map_err(|e| e.say(rel))?.ok_or_else(|| format!("{rel} is gone."));
        let (mine_text, theirs_text) = (read(&orig)?, read(copy)?);
        let (mine, theirs) = (split_doc(&mine_text), split_doc(&theirs_text));
        // notes match when their words do: spaces at line ends and Logseq's fold mark (collapsed::)
        // aren't differences anyone can see or wants to choose between (the page's own is kept)
        let norm = |b: &[DocBlock]| -> Vec<(usize, String)> { b.iter().map(|x| (x.depth, same_words(&x.text))).collect() };
        let (nm, nt) = (norm(&mine.blocks), norm(&theirs.blocks));
        let (km, kt): (Vec<(usize, &str)>, Vec<(usize, &str)>) = (nm.iter().map(|(d, t)| (*d, t.as_str())).collect(), nt.iter().map(|(d, t)| (*d, t.as_str())).collect());
        let parts = crate::merge::lcs(&km, &kt).map(|pairs| {
            let mut parts: Vec<crate::merge::Part> = vec![];
            let (mut i, mut j) = (0, 0);
            let mut same: Vec<DocBlock> = vec![];
            for (a, b) in pairs.into_iter().chain(std::iter::once((mine.blocks.len(), theirs.blocks.len()))) {
                if a > i || b > j {
                    if !same.is_empty() {
                        parts.push(crate::merge::Part::Same { blocks: std::mem::take(&mut same) });
                    }
                    parts.push(crate::merge::Part::Clash { base: vec![], mine: mine.blocks[i..a].to_vec(), theirs: theirs.blocks[j..b].to_vec() });
                }
                if a < mine.blocks.len() {
                    same.push(mine.blocks[a].clone());
                }
                (i, j) = (a + 1, b + 1);
            }
            if !same.is_empty() {
                parts.push(crate::merge::Part::Same { blocks: same });
            }
            parts
        });
        let preamble = (mine.preamble.trim() != theirs.preamble.trim()).then(|| [String::new(), mine.preamble.clone(), theirs.preamble.clone()]);
        let differ = preamble.is_some() || parts.as_ref().is_none_or(|p| p.iter().any(|x| matches!(x, crate::merge::Part::Clash { .. })));
        Ok(CopyCompare {
            name: self.vault.title_from_path(&orig).0,
            path: orig,
            copy: copy.to_string(),
            copy_name: self.vault.title_from_path(copy).0,
            hash: content_hash(&mine_text),
            mine,
            theirs,
            parts,
            preamble,
            differ,
        })
    }

    /// The page a conflict copy is a copy of: the file of that name next to it, else the page of that
    /// name (a journal day's copy is often named by the day's title, not by its file's name).
    fn copy_original(&self, copy: &str) -> Option<String> {
        original_of(copy, &self.files).or_else(|| {
            copy_stems(copy).into_iter().find_map(|stem| {
                let name = stem.rsplit('/').next().unwrap_or(&stem);
                let info = self.vault.page_info(name);
                info.path.filter(|p| info.exists && p != copy && !conflict_copy_of(p, &self.files, &self.vault))
            })
        })
    }

    /// The conflict copy goes to the bin once its page has what was wanted from it (Compare and
    /// merge). Only a conflict copy whose page is there.
    pub fn bin_copy(&mut self, copy: &str) -> Result<(), String> {
        if !self.files.contains_key(copy) || !conflict_copy_of(copy, &self.files, &self.vault) || self.copy_original(copy).is_none() {
            return Err("That isn't a conflict copy in this notes folder.".into());
        }
        self.bin_file(copy).map_err(|e| format!("The copy couldn't be moved to the bin: {e}"))?;
        self.forget(copy);
        self.write_cache();
        Ok(())
    }

    /// Keep a copy of the editor's version before it's thrown away ("Load the new version"). Returns
    /// where it went (`backup`).
    pub fn backup_doc(&self, name: &str, doc: &Doc) -> Result<String, String> {
        let rel = self.vault.page_info(name).path.ok_or("page has no path")?;
        self.backup(&rel, &join_doc(doc))
    }

    /// Replace one block's text, found by its line, if it still reads `base` on disk.
    /// Used by lists that edit pages which aren't open (to-dos, unlinked references).
    pub fn save_block(&mut self, name: &str, line: usize, base: &str, text: &str) -> Result<SaveRes, String> {
        let info = self.vault.page_info(name);
        let rel = info.path.filter(|_| info.exists).ok_or("That page has no file.")?;
        let path = self.root.join(&rel);
        // (a version saved elsewhere meanwhile: read again, and changed there if the note is still there)
        let r = rewrite(&path, "that page's file", 3, |cur| {
            let cur = cur.ok_or("That page's file is gone.")?;
            let mut doc = split_doc(cur);
            let lines = crate::block_lines(&doc);
            let Some(i) = lines.iter().position(|&l| l == line).filter(|&i| doc.blocks[i].text == base) else { return Ok(None) };
            doc.blocks[i].text = text.to_string();
            Ok(Some(keep_shape(Some(cur), join_doc(&doc), doc.crlf)))
        })?;
        match r {
            Rewrite::Done(_, out) => {
                self.record_write(&rel, &out);
                Ok(SaveRes { ok: true, hash: content_hash(&out), conflict: false, merged: None, unsettled: false })
            }
            Rewrite::Left(cur) => Ok(SaveRes { ok: false, hash: cur.as_deref().map(content_hash).unwrap_or_default(), conflict: true, merged: None, unsettled: false }),
            Rewrite::Busy => Ok(SaveRes { ok: false, hash: hash_now(&path), conflict: true, merged: None, unsettled: false }),
        }
    }

    /// Turn the first plain mention of `target` (or an alias) in a block into a `[[link]]`.
    pub fn link_mention(&mut self, page: &str, line: usize, base: &str, target: &str) -> Result<SaveRes, String> {
        let names = self.vault.mention_names(target);
        let new = crate::text::link_first_mention(base, &names).ok_or("That mention is no longer there.")?;
        self.save_block(page, line, base, &new)
    }

    /// Whether a journal day has something written in it (an empty file, or one holding just
    /// "-", doesn't count). A day whose text isn't loaded counts as written.
    fn journal_has_text(&self, d: Date) -> bool {
        let rel = self.vault.config.journal_rel_path(d);
        self.contents.get(&rel).map_or(true, |t| !t.trim().trim_start_matches('-').trim().is_empty())
    }

    /// Journal days with something written in them, oldest first (the dots in "Go to date").
    pub fn journal_days(&self) -> Vec<Date> {
        self.vault.journal_dates().into_iter().filter(|d| self.journal_has_text(*d)).collect()
    }

    pub fn journal_name(&self, d: Date) -> String {
        self.vault.config.journal_title(d)
    }

    /// The `count` journal days ending at `end` (inclusive), newest first. Today is always
    /// included even without a file; other days when they have notes, or when other pages link to
    /// them (linked references), as in Logseq.
    pub fn journals(&self, end: Date, count: usize, include_end: bool) -> Vec<JournalDay> {
        // like Logseq: past days whose file is empty (auto-created, or just "-") are skipped, unless linked to
        let linked = self.vault.linked_journal_dates();
        let mut days: Vec<Date> = self.vault.journal_dates().into_iter().filter(|d| *d <= end).filter(|d| *d == end || self.journal_has_text(*d)).collect();
        days.extend(linked.into_iter().filter(|d| *d <= end));
        if include_end && !days.contains(&end) {
            days.push(end);
        }
        days.sort();
        days.dedup();
        days.reverse();
        days.truncate(count);
        days.into_iter()
            .map(|d| {
                let name = self.journal_name(d);
                let exists = self.vault.page_info(&name).exists;
                JournalDay { name, date: d, exists }
            })
            .collect()
    }

    /// The pages a note can be added to (the capture box's list): every page with a file or with
    /// links to it, not journal days, with its file's change time in seconds (0: no file yet).
    pub fn page_list(&self) -> Vec<(String, u64)> {
        self.vault
            .all_pages()
            .into_iter()
            .filter(|p| p.journal.is_none())
            .map(|p| {
                let secs = self.vault.page_info(&p.name).path.and_then(|r| self.files.get(&r).map(|s| s.mtime_ns / 1_000_000_000)).unwrap_or(0);
                (p.name, secs)
            })
            .collect()
    }

    /// Where a note for the page named `name` would go, as everywhere in the app (its file, read
    /// from `title::` too; an alias's page; the first file of a name two files share; a journal
    /// day for a journal title), or why a new page can't have that name. A new page gets a file of
    /// its own, as in the editor (`Vault::free_rel`: when its file name already holds another page,
    /// one named by its `title::`, the next free one, `<name> (2).md`…, with `title::`).
    pub fn page_target(&self, name: &str) -> Result<PageTarget, String> {
        let name = clean_name(name)?;
        let info = self.vault.page_info(&name);
        let rel = info.path.ok_or("That page has no file name.")?;
        let file = rel.rsplit('/').next().unwrap_or(&rel);
        if !info.exists && (file == ".md" || file.starts_with('.') || !file.ends_with(".md")) {
            return Err(format!("“{name}” can't be the name of a page (its file name would be empty or hidden)."));
        }
        // like a new page saved by the editor: a name the file name can't hold exactly gets title::
        let title = (!info.exists && info.journal.is_none() && self.vault.title_from_path(&rel).0 != info.name).then(|| info.name.clone());
        Ok(PageTarget { name: info.name, rel, exists: info.exists, journal: info.journal.is_some(), title })
    }

    /// A new page's first note (`t` from `page_target`): a file of its own, starting with
    /// `title::` when its file name can't hold its name, written only where no file is yet.
    /// Some(text written); None: a file turned up there meanwhile (look again).
    fn create_page(&self, t: &PageTarget, line: &str) -> Result<Option<String>, String> {
        let start = t.title.as_ref().map(|n| format!("title:: {n}\n")).unwrap_or_default();
        let text = crate::append_bullet(&start, line);
        let path = self.root.join(&t.rel);
        if write_atomic_checked(&path, &text, Expect::Missing)? {
            return Ok(Some(text));
        }
        // something is there now: a file saved meanwhile, or one that can't be read
        if let Err(e) = std::fs::read(&path) {
            if e.kind() != std::io::ErrorKind::NotFound {
                return Err(format!("Couldn't read {} ({e}), so nothing was added. If it's on Google Drive, check it's available offline.", t.rel));
            }
        }
        Ok(None)
    }

    /// The capture box: add a note to the page named `page`. Changes made elsewhere are taken in
    /// first, then the page is found as everywhere in the app (`page_target`); the note is added at
    /// its end, safely (`capture::append_note`), in the quick capture template, as a to-do if asked.
    /// A page that doesn't exist yet gets a new file, only if no file appeared there meanwhile
    /// (then it looks again: it may be this page now, or another page's file). Done as soon as the
    /// note is written: nothing after it can turn that into a failure. Returns the path written.
    #[allow(clippy::too_many_arguments)]
    pub fn capture_to_page(&mut self, page: &str, text: &str, url: &str, todo: bool, today: Date, time: &str) -> Result<String, String> {
        self.capture_line_to_page(page, &|cfg| crate::capture::note_line(cfg, text, url, todo, today, time))
    }

    /// `capture_to_page` with the note's text made by `line` from the settings as they are when
    /// it's added (the quick capture template; Android's shared pictures use the media one).
    pub fn capture_line_to_page(&mut self, page: &str, line: &dyn Fn(&crate::config::Config) -> Result<String, String>) -> Result<String, String> {
        for _ in 0..3 {
            self.rescan();
            let t = self.page_target(page)?;
            let line = line(&self.vault.config)?;
            if t.exists || t.journal {
                // its own file (a journal day's file that appears meanwhile is still that day)
                crate::capture::append_note(&self.root.join(&t.rel), &t.rel, "", &line)?;
                return Ok(t.rel);
            }
            if self.create_page(&t, &line)?.is_some() {
                return Ok(t.rel);
            }
        }
        Err(format!("Files named like “{page}” kept appearing while the note was being added, so nothing was added. Try again in a moment."))
    }

    pub fn search(&self, q: &str) -> Vec<SearchHit> {
        self.vault.search(q, 40)
    }

    /// Template blocks with `<% today %>`, `<% yesterday %>`, `<% tomorrow %>`,
    /// `<% time %>` and `<% current page %>` filled in.
    pub fn template(&self, name: &str, page: &str, today: Date, time: &str) -> Option<Vec<DocBlock>> {
        let blocks = self.vault.template_blocks(name)?;
        let cfg = &self.vault.config;
        let link = |d: Date| format!("[[{}]]", cfg.journal_title(d));
        let fill = |t: &str| -> String {
            let mut out = String::new();
            let mut rest = t;
            while let Some(i) = rest.find("<%") {
                out.push_str(&rest[..i]);
                // the closing "%>" is looked for after the opening "<%": in "<%>" the two share the
                // "%", and the mark's inside would be cut backwards, a crash that kept a new journal
                // day from opening (Ponytail audit finding 5, Nov 23). j counts from i, as before.
                let Some(j) = rest[i + 2..].find("%>").map(|j| j + 2) else {
                    out.push_str(&rest[i..]);
                    rest = "";
                    break;
                };
                let var = rest[i + 2..i + j].trim().to_lowercase();
                let val = match var.as_str() {
                    "today" => Some(link(today)),
                    "yesterday" => Some(link(crate::date::add_days(today, -1))),
                    "tomorrow" => Some(link(crate::date::add_days(today, 1))),
                    "time" if !time.is_empty() => Some(time.to_string()),
                    "current page" => Some(format!("[[{page}]]")),
                    _ => None,
                };
                match val {
                    Some(v) => out.push_str(&v),
                    None => out.push_str(&rest[i..i + j + 2]),
                }
                rest = &rest[i + j + 2..];
            }
            out.push_str(rest);
            out
        };
        Some(blocks.into_iter().map(|(depth, text)| DocBlock { depth, text: fill(&text), raw: None, plain: false }).collect())
    }

    /// The files of the pages that link to `name`, each once, in the pages' order, without `but`
    /// (the page's own file, or a merge's target): what a rename or a merge rewrites.
    fn link_files(&self, name: &str, but: Option<&str>) -> Vec<String> {
        let mut seen = HashSet::new();
        self.vault.linking_pages(name).iter().filter_map(|src| self.vault.path_of_key(src)).filter(|rel| Some(rel.as_str()) != but && seen.insert(rel.clone())).collect()
    }

    /// Rename a page: its file, its `title::` (if any) and every link to it in other files.
    pub fn rename(&mut self, old: &str, new: &str) -> Result<RenameRes, String> {
        let new = clean_name(new)?;
        let info = self.vault.page_info(old);
        if info.journal.is_some() {
            return Err("Journal pages are named after their date, so they can't be renamed.".into());
        }
        if self.vault.config.journal_from_title(&new).is_some() {
            return Err("That name looks like a journal date. Pick another name.".into());
        }
        let old_key = crate::key(&info.name);
        let new_key = crate::key(&new);
        if new_key != old_key {
            let other = self.vault.page_info(&new);
            if other.exists || self.vault.resolve(&new) != new_key {
                return Err(format!("There's already a page called “{}”. Pick another name.", other.name));
            }
        }
        let olds = vec![old_key.clone()];
        let comma = self.vault.config.comma_props.clone();
        let own_rel = info.path.clone().filter(|_| info.exists);
        // the new file name, next to the old one
        // (a file of its own, as for a new page: never another page's, `Vault::free_rel`)
        let new_rel = own_rel.as_ref().map(|rel| {
            let dir = rel.rsplit_once('/').map_or(self.vault.config.pages_dir.as_str(), |(d, _)| d).to_string();
            self.vault.free_rel(&format!("{dir}/{}.md", crate::file_stem_for(&new)), Some(rel))
        });
        if let (Some(r), Some(n)) = (&own_rel, &new_rel) {
            if r != n && crate::key(r) != crate::key(n) && self.root.join(n).exists() {
                return Err(format!("A file named “{}” already exists in your notes folder.", n));
            }
        }
        // which other files link to it (read before its own file changes)
        let rels = self.link_files(&info.name, own_rel.as_deref());
        // 1. the page's own file first: its self-links and title::, then the file name
        if let (Some(rel), Some(nrel)) = (own_rel, new_rel) {
            let path = self.root.join(&rel);
            // (looked at again: a file synced in meanwhile is never replaced)
            if crate::key(&nrel) != crate::key(&rel) && self.root.join(&nrel).exists() {
                return Err(format!("A file named “{nrel}” turned up in your notes folder just now, so “{}” wasn't renamed and links to it weren't changed. Rename that file, then rename this page again.", info.name));
            }
            let own = |cur: Option<&str>| {
                let cur = cur.unwrap_or("");
                let text = rename_in_text(cur, &olds, &new, &comma).unwrap_or_else(|| cur.to_string());
                let text = if crate::parse::parse_page(&text, &comma).title.is_some() {
                    set_title_prop(&text, &new)
                } else if self.vault.title_from_path(&nrel).0 != new {
                    // like a new page: a name the file name can't hold exactly (con, a trailing dot…)
                    add_title_prop(&text, &new)
                } else {
                    text
                };
                Ok((text != cur).then_some(text))
            };
            let (was_text, text) = match rewrite(&path, "this page's file", 3, own)? {
                Rewrite::Done(c, t) => (Some(c), t),
                Rewrite::Left(cur) => (None, cur.unwrap_or_default()),
                Rewrite::Busy => return Err(format!("“{}” kept being saved somewhere else just now, so it wasn't renamed. Try again in a moment.", info.name)),
            };
            if nrel != rel {
                // its words go back as they were if the file can't take its new name
                let put_back = |app: &mut App| {
                    if let Some(c) = &was_text {
                        if write_atomic_checked(&path, c, Expect::Bytes(text.as_bytes())).unwrap_or(false) {
                            app.record_write(&rel, c);
                        }
                    }
                };
                let to = self.root.join(&nrel);
                if crate::key(&nrel) == crate::key(&rel) {
                    // only the capitals change: go through a temporary name, which also works
                    // where file names ignore case (Windows, Android)
                    let tmp = path.with_file_name(format!(".rename-{}.tmp", crate::process_id()));
                    if let Err(e) = std::fs::rename(&path, &tmp) {
                        put_back(self);
                        return Err(format!("Couldn't rename the file: {e}"));
                    }
                    if let Err(e) = std::fs::rename(&tmp, &to) {
                        let _ = std::fs::rename(&tmp, &path);
                        put_back(self);
                        return Err(format!("Couldn't rename the file: {e}"));
                    }
                } else {
                    // (and looked at once more right before: a file synced in while its words
                    // changed is never replaced)
                    if to.exists() {
                        put_back(self);
                        return Err(format!("A file named “{nrel}” turned up in your notes folder just now, so “{}” wasn't renamed and links to it weren't changed. Rename that file, then rename this page again.", info.name));
                    }
                    if let Err(e) = std::fs::rename(&path, &to) {
                        put_back(self);
                        return Err(format!("Couldn't rename the file: {e}"));
                    }
                }
                let was = self.born.get(&rel).copied(); // (when the page was made: it's the same page)
                self.forget(&rel);
                self.record_write(&nrel, &text);
                if let Some(w) = was {
                    let b = self.born.get(&nrel).map_or(w, |&n| n.min(w));
                    self.born.insert(nrel.clone(), b);
                }
            } else {
                self.record_write(&nrel, &text);
            }
        }
        // 2. links in other files, once its own file has its new name (a rename that fails
        // leaves every link as it was)
        let mut changed = 0;
        let mut skipped = vec![];
        let done = each_file(&self.root, &rels, |r| r.as_str(), |path, _| link_rewrite(path, &olds, &new, &comma));
        for (rel, (r, md)) in rels.into_iter().zip(done) {
            match r {
                Some(Rewrite::Done(_, t)) => {
                    self.record_written(&rel, &t, md);
                    changed += 1;
                }
                Some(Rewrite::Left(_)) => {}
                _ => skipped.push(rel),
            }
        }
        self.write_cache();
        self.rename_favorite(&info.name, &new);
        Ok(RenameRes { favorites: self.vault.config.favorites.clone(), name: new, files_changed: changed, skipped })
    }

    /// Rename property `old` to `new` in every file that has it (Build 36, he asked: author/authors),
    /// as Merge into… in Properties. A note that has both keeps one `new::` line with both values.
    /// Each file is changed safely (`rewrite`: a version saved elsewhere meanwhile is read again);
    /// files that can't be are listed. Logseq's own bookkeeping names (id, collapsed…) are refused.
    pub fn rename_property(&mut self, old: &str, new: &str) -> Result<PropRenameRes, String> {
        let old = old.trim().to_lowercase();
        let new = new.trim().to_string();
        let ok = |k: &str| !k.is_empty() && k.chars().all(|c| c.is_alphanumeric() || "-_./".contains(c));
        if !ok(&old) || !ok(&new) {
            return Err("A property name has only letters, digits and - _ . / (no spaces).".into());
        }
        if old == new.to_lowercase() {
            return Err("That's the same name.".into());
        }
        const KEPT: [&str; 6] = ["id", "collapsed", "title", "alias", "heading", "background-color"];
        if KEPT.contains(&old.as_str()) || KEPT.contains(&new.to_lowercase().as_str()) {
            return Err(format!("“{}” is a property thinky and Logseq use themselves, so it can't be renamed or merged.", if KEPT.contains(&old.as_str()) { old.clone() } else { new.clone() }));
        }
        let (mut files, mut lines, mut skipped) = (0, 0, vec![]);
        let rels = self.vault.files_with_property(&old);
        let done = each_file(&self.root, &rels, |r| r.as_str(), |path, _| {
            let mut k = 0; // how many lines changed in this file
            let r = rewrite(path, "", 3, |cur| Ok(cur.and_then(|c| rename_prop_in_text(c, &old, &new)).map(|(t, n)| { k = n; t })));
            (r, k)
        });
        for (rel, ((r, k), md)) in rels.into_iter().zip(done) {
            match r {
                Ok(Rewrite::Done(_, t)) => {
                    self.record_written(&rel, &t, md);
                    files += 1;
                    lines += k;
                }
                Ok(Rewrite::Left(_)) => {}
                _ => skipped.push(rel),
            }
        }
        self.write_cache();
        Ok(PropRenameRes { files_changed: files, lines, skipped })
    }

    /// Before renaming page `old` to `new`: Ok(None) when `new` is free (a plain rename), Ok(Some(its
    /// name)) when another page already has that name (or alias: then that page): the two can be
    /// merged (`merge_pages`); Err when the name can't be used (says why).
    pub fn rename_target(&self, old: &str, new: &str) -> Result<Option<String>, String> {
        let new = clean_name(new)?;
        let info = self.vault.page_info(old);
        if info.journal.is_some() {
            return Err("Journal pages are named after their date, so they can't be renamed.".into());
        }
        if self.vault.config.journal_from_title(&new).is_some() {
            return Err("That name looks like a journal date. Pick another name.".into());
        }
        let old_key = crate::key(&info.name);
        if crate::key(&new) == old_key {
            return Ok(None); // only its capitals change
        }
        if self.vault.resolve(&new) == old_key {
            return Err(format!("“{new}” is already another name of this page (its alias)."));
        }
        let other = self.vault.page_info(&new);
        if other.exists && other.journal.is_some() {
            return Err(format!("“{new}” is another name of the journal day “{}”, and a page can't be merged into a journal day. Pick another name.", other.name));
        }
        if other.exists && self.vault.has_duplicate(&info.name) {
            return Err(format!("Another file also says it is “{}” (Settings → Notes → Check this folder), so it can't be merged safely. Rename or remove that file first.", info.name));
        }
        Ok(other.exists.then_some(other.name))
    }

    /// Merge page `old` into the page `into` (renaming a page to the name of one that exists), as
    /// Logseq does: `old`'s notes are added at the end of `into` (its properties, except `title::`,
    /// as the first of them: nothing is lost, and the notes `into` has keep their place), links to
    /// `old` everywhere point at `into` (in `into`'s own notes too), and `old`'s file goes to the bin
    /// (`.thinky/.recycle`). `into`'s file is changed only by those: every other byte stays, its line
    /// endings, byte-order mark, indentation and missing last line break too; it's written only if
    /// nobody saved it meanwhile. `undo_merge(res.undo)` puts it all back while nothing changed since.
    pub fn merge_pages(&mut self, old: &str, into: &str) -> Result<MergeRes, String> {
        let info = self.vault.page_info(old);
        if info.journal.is_some() {
            return Err("Journal pages are named after their date, so they can't be merged into another page.".into());
        }
        let target = self.vault.page_info(&clean_name(into)?);
        if !target.exists {
            return Err(format!("There's no page called “{}” now, so nothing was merged.", target.name));
        }
        if target.journal.is_some() {
            return Err("A page can't be merged into a journal day.".into());
        }
        if crate::key(&target.name) == crate::key(&info.name) {
            return Err("That's this page.".into());
        }
        if self.vault.has_duplicate(&info.name) {
            // (its file going to the bin would hand the name to the other file, links already moved)
            return Err(format!("Another file also says it is “{}” (Settings → Notes → Check this folder), so it can't be merged safely. Rename or remove that file first.", info.name));
        }
        let (name, t_rel) = (target.name.clone(), target.path.clone().unwrap_or_default());
        let t_path = self.root.join(&t_rel);
        let olds = vec![crate::key(&info.name)];
        let comma = self.vault.config.comma_props.clone();
        let from_rel = info.path.clone().filter(|_| info.exists);
        let from_text = match &from_rel {
            Some(r) => Some(read_text(&self.root.join(r)).map_err(|e| e.say(&format!("the file of “{}”", info.name)))?.ok_or_else(|| format!("The file of “{}” is gone.", info.name))?),
            None => None,
        };
        if from_text.as_deref().is_some_and(|t| !yaml_header_simple(t)) {
            return Err(format!("“{}” starts with a YAML header that can't all become properties (a value over several lines, nested ones, or a name of several words), so the pages weren't merged and nothing was changed. Move those lines into a note first.", info.name));
        }
        let before = read_text(&t_path).map_err(|e| e.say(&format!("the file of “{name}”")))?.ok_or_else(|| format!("The file of “{name}” is gone."))?;
        // the page's own links to the old name, then the notes that come over
        let mut doc = split_doc(&before);
        rename_doc(&mut doc, &olds, &name, &comma);
        let (moved, props) = from_text.as_deref().map(|t| moved_notes(t, &olds, &name, &comma)).unwrap_or_default();
        let notes = moved.len();
        doc.blocks.extend(moved);
        let after = keep_shape(Some(&before), join_doc(&doc), doc.crlf);
        // its aliases become the other page's, so links to them still lead to its notes
        let aliases = from_text.as_deref().map(|t| crate::parse::parse_page(t, &comma).aliases).unwrap_or_default();
        let after = add_aliases(&after, &name, &aliases, &comma);
        let mut files = vec![];
        if after != before {
            if !write_atomic_checked(&t_path, &after, Expect::Bytes(before.as_bytes()))? {
                return Err(format!("“{name}” was saved somewhere else just now, so nothing was merged. Try again."));
            }
            self.record_write(&t_rel, &after);
            files.push((t_rel.clone(), before.clone(), after.clone()));
        }
        // the old page's file to the bin; if it can't go, the other page is put back as it was
        let mut binned = None;
        if let (Some(rel), Some(text)) = (from_rel, from_text) {
            // (read again: words saved to it since it was read would go to the bin unmerged)
            let now = read_text(&self.root.join(&rel)).ok().flatten();
            let moved_on = if now.as_deref() == Some(text.as_str()) { Ok(()) } else { Err("it was changed somewhere else just now".to_string()) };
            match moved_on.and_then(|_| self.bin_file(&rel)) {
                Ok(dest) => {
                    self.forget(&rel);
                    binned = Some((rel, dest, text));
                }
                Err(e) => {
                    if after != before && write_atomic_checked(&t_path, &before, Expect::Bytes(after.as_bytes())).unwrap_or(false) {
                        self.record_write(&t_rel, &before);
                    }
                    return Err(format!("Couldn't move “{}” to the bin ({e}), so nothing was merged.", info.name));
                }
            }
        }
        // links in other files
        let mut skipped = vec![];
        let mut changed = 0;
        let rels = self.link_files(&info.name, Some(&t_rel));
        let done = each_file(&self.root, &rels, |r| r.as_str(), |path, _| link_rewrite(path, &olds, &name, &comma));
        for (rel, (r, md)) in rels.into_iter().zip(done) {
            // (one that can't be read or written, or keeps changing elsewhere, is listed, and the
            // merge still finishes: its Undo, favourites and the index stay right)
            match r {
                Some(Rewrite::Done(cur, t)) => {
                    self.record_written(&rel, &t, md);
                    files.push((rel, cur, t));
                    changed += 1;
                }
                Some(Rewrite::Left(_)) => {}
                _ => skipped.push(rel),
            }
        }
        self.write_cache();
        static N: AtomicUsize = AtomicUsize::new(1);
        let id = N.fetch_add(1, Ordering::Relaxed) as u64;
        let config = self.rename_favorite(&info.name, &name);
        self.last_merge = Some(MergeUndo { id, from: info.name, files, binned, config });
        Ok(MergeRes { favorites: self.vault.config.favorites.clone(), name, notes, props, files_changed: changed, skipped, undo: id })
    }

    /// Undo merge `id` (the last one): the merged page back from the bin, every file the merge
    /// changed back as it was. Only while nothing changed since (else it says so, and nothing is
    /// done: the old page is still in the bin). Returns the merged page's name.
    pub fn undo_merge(&mut self, id: u64) -> Result<String, String> {
        if self.last_merge.as_ref().map(|u| u.id) != Some(id) {
            return Err("That merge can't be undone any more.".into());
        }
        let Some(u) = self.last_merge.take() else { return Err("That merge can't be undone any more.".into()) };
        let later = |what: &str| format!("{what} changed since the merge, so it can't be undone from here. “{}” is in the bin (Settings → Safety → Deleted pages).", u.from);
        for (rel, _, after) in &u.files {
            if !matches!(read_text(&self.root.join(rel)), Ok(Some(t)) if t == *after) {
                return Err(later(&format!("“{}”", self.vault.title_from_path(rel).0)));
            }
        }
        if let Some((rel, dest, text)) = &u.binned {
            if !matches!(read_text(dest), Ok(Some(t)) if t == *text) {
                return Err(later("The file in the bin"));
            }
            if self.root.join(rel).exists() || self.vault.page_info(&u.from).exists {
                return Err(format!("There's a page called “{}” again, so the merge can't be undone from here.", u.from));
            }
            std::fs::rename(dest, self.root.join(rel)).map_err(|e| format!("Couldn't take “{}” out of the bin: {e}", u.from))?;
            self.record_write(rel, text);
        }
        let mut failed = vec![];
        let done = each_file(&self.root, &u.files, |f| f.0.as_str(), |path, (_, before, after)| write_atomic_checked(path, before, Expect::Bytes(after.as_bytes())));
        for ((rel, before, _), (r, md)) in u.files.iter().zip(done) {
            match r {
                Ok(true) => self.record_written(rel, before, md),
                _ => failed.push(self.vault.title_from_path(rel).0),
            }
        }
        self.write_cache();
        // the favourite back too (unless config.edn was changed since: then it's left as it is)
        if let Some((before, after)) = &u.config {
            let path = self.root.join(config_rel(&self.root));
            if let Ok(true) = write_atomic_checked(&path, before, Expect::Bytes(after.as_bytes())) {
                self.vault.config.favorites = Config::from_edn(before).favorites;
                self.own_config_written(before);
            }
        }
        if !failed.is_empty() {
            return Err(format!("“{}” is back, but these pages changed meanwhile and were left as they are: {}", u.from, failed.join(", ")));
        }
        Ok(self.vault.page_info(&u.from).name)
    }

    /// A page's file (to show it in Explorer).
    pub fn page_file(&self, name: &str) -> Result<PathBuf, String> {
        let info = self.vault.page_info(name);
        let rel = info.path.filter(|_| info.exists).ok_or("This page has no file yet: it gets one when something is written in it.")?;
        let p = self.root.join(rel);
        if !p.is_file() {
            return Err("This page's file isn't there any more.".into());
        }
        Ok(p)
    }

    /// The to-dos (`Vault::tasks`), each with its page file's change time (the list sorts by it).
    pub fn tasks(&self, done: bool) -> Vec<crate::vault::TaskHit> {
        let mut v = self.vault.tasks(done);
        for t in &mut v {
            t.changed = self.files.get(&t.path).map(|s| s.mtime_ns / 1_000_000_000);
        }
        v
    }

    /// All pages (and names only linked to), each with its file's change time and when it was made
    /// (seconds; none without a file).
    pub fn pages(&self) -> Vec<crate::vault::PageEntry> {
        let mut v = self.vault.all_pages();
        for e in &mut v {
            if let Some(rel) = e.path.as_deref().filter(|_| e.exists) {
                e.changed = self.files.get(rel).map(|s| s.mtime_ns / 1_000_000_000);
                e.created = self.born.get(rel).copied();
            }
        }
        v
    }

    fn recycle_dir(&self) -> PathBuf {
        self.root.join(own_dir(&self.root)).join(".recycle")
    }

    /// Where the pages this app put in the bin came from, by their bin names (`BIN_INDEX`, hidden in
    /// the bin): "pages_sub_a.md" → "pages/sub/a.md", "pages_Notes (2).md" → "pages/Notes.md". A bin
    /// name alone can't say whether "_" was a folder or " (2)" the bin's own (the review's medium row:
    /// "pages/sub/a.md" came back as "pages/sub_a.md", a real "X (2)" as "X"). A missing or broken
    /// index is empty: `restore_rel` then works it out from the name, as before.
    fn bin_index(&self) -> HashMap<String, String> {
        std::fs::read_to_string(self.recycle_dir().join(BIN_INDEX)).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default()
    }

    /// Change the bin's index (best effort: without it a page still goes back by its name).
    fn edit_bin_index(&self, f: impl Fn(&mut HashMap<String, String>)) {
        let p = self.recycle_dir().join(BIN_INDEX);
        let _ = rewrite(&p, "the bin's list", 3, |cur| {
            let mut m: HashMap<String, String> = cur.and_then(|t| serde_json::from_str(t).ok()).unwrap_or_default();
            f(&mut m);
            // (only names still in the bin: the list never grows past what the bin holds)
            m.retain(|k, _| self.recycle_dir().join(k).is_file());
            Ok(Some(serde_json::to_string_pretty(&m).map_err(|e| e.to_string())? + "\n"))
        });
    }

    /// Move a page's file to `.thinky/.recycle` (Logseq's bin), named by its path ("/" → "_", as
    /// Logseq names them; " (2)"… when the bin has that name), and noted in the bin's index
    /// (`bin_index`) with the path it came from. Returns where it went.
    fn bin_file(&self, rel: &str) -> Result<PathBuf, String> {
        let bin = self.recycle_dir();
        std::fs::create_dir_all(&bin).map_err(|e| format!("Couldn't make the bin folder: {e}"))?;
        let flat = rel.replace('/', "_");
        let stem = flat.strip_suffix(".md").unwrap_or(&flat).to_string();
        let mut dest = bin.join(&flat);
        let mut k = 2;
        while dest.symlink_metadata().is_ok() {
            dest = bin.join(format!("{stem} ({k}).md"));
            k += 1;
        }
        let src = self.root.join(rel);
        let moved = std::fs::rename(&src, &dest).is_ok() || (std::fs::copy(&src, &dest).is_ok() && std::fs::remove_file(&src).is_ok());
        if moved {
            if let Some(name) = dest.file_name().map(|n| n.to_string_lossy().into_owned()) {
                self.edit_bin_index(|m| {
                    m.insert(name.clone(), rel.to_string());
                });
            }
            Ok(dest)
        } else {
            Err("the file couldn't be moved".into())
        }
    }

    /// A file right in the bin, by the name the page sends (review claim 5): one plain name (no
    /// folder, no `\`, no drive or stream `:`, no NUL, not hidden), checked before the disk is
    /// touched; then a real file (not a link) whose real path is inside the bin. On Windows
    /// `recycle_dir().join("C:secret.md")` would otherwise leave the bin.
    fn bin_entry(&self, file: &str) -> Result<PathBuf, String> {
        let plain = !file.is_empty()
            && !file.starts_with('.')
            && !file.contains(['/', '\\', ':', '\0'])
            && matches!(Path::new(file).components().collect::<Vec<_>>().as_slice(), [std::path::Component::Normal(_)]);
        if !plain {
            return Err("Not a file in the bin.".into());
        }
        let bin = self.recycle_dir();
        let p = bin.join(file);
        if !std::fs::symlink_metadata(&p).is_ok_and(|m| m.is_file()) {
            return Err("That file is gone from the bin.".into());
        }
        let inside = crate::real_path(&p).ok().zip(crate::real_path(&bin).ok()).is_some_and(|(f, b)| f.parent() == Some(b.as_path()));
        if !inside {
            return Err("Not a file in the bin.".into());
        }
        Ok(p)
    }

    /// Move pages' files to `.thinky/.recycle` (Logseq's bin). Returns how many were moved.
    pub fn delete_pages(&mut self, names: &[String]) -> Result<usize, String> {
        let mut n = 0;
        let mut errors = vec![];
        for name in names {
            let info = self.vault.page_info(name);
            let Some(rel) = info.path.filter(|_| info.exists) else { continue };
            if self.bin_file(&rel).is_ok() {
                self.forget(&rel);
                n += 1;
            } else {
                errors.push(info.name);
            }
        }
        self.write_cache();
        if !errors.is_empty() {
            return Err(format!("Couldn't delete: {}", errors.join(", ")));
        }
        Ok(n)
    }

    /// Pages and pictures in the bin, newest first.
    pub fn recycled(&self) -> Vec<Recycled> {
        let mut v = vec![];
        let Ok(rd) = std::fs::read_dir(self.recycle_dir()) else { return v };
        for e in rd.flatten() {
            let file = e.file_name().to_string_lossy().into_owned();
            if file.starts_with('.') {
                continue;
            }
            let when = e.metadata().ok().and_then(|m| m.modified().ok()).and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map_or(0, |d| d.as_secs());
            if file.ends_with(".md") {
                let rel = self.restore_rel(&file);
                let name = self.vault.title_from_path(&rel).0;
                v.push(Recycled { file, name, when, picture: None });
            } else if let Some(rel) = self.picture_home(&file) {
                let name = rel.rsplit('/').next().unwrap_or(&rel).to_string();
                v.push(Recycled { file, name, when, picture: Some(rel) });
            }
        }
        v.sort_by(|a, b| b.when.cmp(&a.when));
        v
    }

    /// Where a file from the bin goes back to: where the bin's index says it came from (a page file in
    /// the pages or journals folder, plain parts only), else worked out from its name.
    fn restore_rel(&self, file: &str) -> String {
        let cfg = &self.vault.config;
        if let Some(rel) = self.bin_index().remove(file) {
            let ok = rel.ends_with(".md")
                && [&cfg.pages_dir, &cfg.journals_dir].iter().any(|d| rel.starts_with(&format!("{d}/")))
                && rel.split('/').all(|p| !p.is_empty() && p != "." && p != ".." && !p.contains(['\\', ':', '\0']));
            if ok {
                return rel;
            }
        }
        // drop a " (2)"-style suffix added when the bin already had that name
        let stem = file.strip_suffix(".md").unwrap_or(file);
        let stem = match stem.rsplit_once(" (") {
            Some((s, n)) if n.strip_suffix(')').is_some_and(|d| !d.is_empty() && d.bytes().all(|b| b.is_ascii_digit())) => s,
            _ => stem,
        };
        for dir in [&cfg.journals_dir, &cfg.pages_dir] {
            if let Some(rest) = stem.strip_prefix(&format!("{}_", dir.replace('/', "_"))) {
                return format!("{dir}/{rest}.md");
            }
        }
        format!("{}/{stem}.md", cfg.pages_dir)
    }

    /// Put a page (or a picture) from the bin back. Returns its name (a picture: where it went in the
    /// notes folder, "assets/sub/x.png").
    /// A deleted page as it is in the bin (Settings → "Deleted pages and pictures": a click shows it
    /// before restoring): its name, its notes as the editor reads a page, and its page properties.
    /// Only a plain `.md` file right in the bin; nothing is changed.
    pub fn recycled_page(&self, file: &str) -> Result<serde_json::Value, String> {
        if !file.ends_with(".md") {
            return Err("Not a page in the bin.".into());
        }
        let path = self.bin_entry(file)?;
        let text = read_text(&path).ok().flatten().ok_or("That file is gone or isn't plain text.")?;
        let name = self.vault.title_from_path(&self.restore_rel(file)).0;
        let props = crate::parse_page(&text, &self.vault.config.comma_props).props;
        Ok(serde_json::json!({ "name": name, "doc": split_doc(&text), "props": props }))
    }

    pub fn restore(&mut self, file: &str) -> Result<String, String> {
        let src = self.bin_entry(file)?;
        if pictures::is_picture(file) {
            return self.restore_picture(file);
        }
        let rel = self.restore_rel(file);
        let (name, _) = self.vault.title_from_path(&rel);
        let to = self.root.join(&rel);
        if to.exists() || self.vault.page_info(&name).exists {
            return Err(format!("There's already a page called “{name}”. Rename or delete it first."));
        }
        let text = read_text(&src).ok().flatten().ok_or("That file is gone or isn't plain text.")?;
        if let Some(dir) = to.parent() {
            std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
        }
        std::fs::rename(&src, &to).map_err(|e| format!("Couldn't restore: {e}"))?;
        self.edit_bin_index(|m| {
            m.remove(file);
        });
        self.record_write(&rel, &text);
        self.write_cache();
        Ok(self.vault.page_info(&name).name)
    }

    /// Save an image or file into `assets/` and return the link path Logseq uses
    /// from a page (`../assets/name_123.png`).
    pub fn save_asset(&mut self, name: &str, data: &str) -> Result<String, String> {
        save_asset_file(&self.root, name, &b64_decode(data)?)
    }

    /// Change `:favorites` in config.edn (add or remove one page).
    pub fn set_favorite(&mut self, name: &str, on: bool) -> Result<Vec<String>, String> {
        let mut favs = self.vault.config.favorites.clone();
        favs.retain(|f| crate::key(f) != crate::key(name));
        if on {
            favs.push(name.trim().to_string());
        }
        let value = format!("[{}]", favs.iter().map(|f| crate::edn::quote(f)).collect::<Vec<_>>().join(" "));
        self.edit_config(&[("favorites", value)])?;
        Ok(self.vault.config.favorites.clone())
    }

    /// After a rename or merge: a favourite naming `old` (any capitals) now names `new`, in the same
    /// place; when `new` is a favourite already (or `old` is listed twice), the extra entry goes, with
    /// the spaces before it. Only those entries' own texts change in config.edn: every other byte, the
    /// comments and the rest of the list too, stays. A config that can't be read or changed is left as
    /// it is (the rename itself is done; the problems log says why). Returns the file's text before
    /// and after, when it was changed (for `undo_merge`).
    fn rename_favorite(&mut self, old: &str, new: &str) -> Option<(String, String)> {
        let (ko, kn) = (crate::key(old), crate::key(new));
        if !self.vault.config.favorites.iter().any(|f| crate::key(f) == ko) {
            return None;
        }
        let path = self.root.join(config_rel(&self.root));
        // (`rewrite`: a version saved elsewhere meanwhile is read again and changed instead)
        let edit = |text: Option<&str>| -> Result<Option<String>, String> {
            let Some(text) = text else { return Ok(None) };
            let Some(root) = crate::edn::parse(text) else { return Ok(None) };
            let items = root.get("favorites").map(|n| n.items()).unwrap_or_default();
            let is = |n: &crate::edn::Node, k: &str| n.as_str().is_some_and(|s| crate::key(s) == k);
            let mut keep = kn == ko || !items.iter().any(|i| is(i, &kn)); // (one entry may take the new name)
            let mut out = String::with_capacity(text.len());
            let mut at = 0;
            for item in items.iter().filter(|i| is(i, &ko)) {
                if keep {
                    out.push_str(&text[at..item.start]);
                    out.push_str(&crate::edn::quote(new));
                    at = item.end;
                    keep = false;
                } else {
                    // dropped, with the spaces (and commas) before it on its line; first on its line or in
                    // the list: the ones after it instead (line breaks stay: a ;; comment ends at one)
                    let b = text.as_bytes();
                    let gap = |c: u8| c == b' ' || c == b'\t' || c == b',';
                    let mut cut = item.start;
                    while cut > at && gap(b[cut - 1]) {
                        cut -= 1;
                    }
                    if cut == 0 || matches!(b[cut - 1], b'\n' | b'\r' | b'[' | b'(' | b'{') {
                        out.push_str(&text[at..item.start]);
                        at = item.end;
                        while at < b.len() && gap(b[at]) {
                            at += 1;
                        }
                    } else {
                        out.push_str(&text[at..cut]);
                        at = item.end;
                    }
                }
            }
            out.push_str(&text[at..]);
            if out == text {
                return Ok(None);
            }
            if crate::edn::parse(&out).is_none() {
                return Err("Renaming a favourite would break config.edn, so it wasn't changed.".into());
            }
            Ok(Some(out))
        };
        match rewrite(&path, &config_rel(&self.root), 2, edit) {
            Ok(Rewrite::Done(text, out)) => {
                self.vault.config.favorites = Config::from_edn(&out).favorites;
                self.own_config_written(&out);
                Some((text, out))
            }
            Ok(Rewrite::Left(_)) => None,
            Ok(Rewrite::Busy) => {
                crate::log::record("config.edn kept changing elsewhere just then, so a renamed favourite wasn't renamed there.");
                None
            }
            Err(e) => {
                crate::log::record(&e);
                None
            }
        }
    }

    /// Put `:favorites` in config.edn in the order of `names` (the sidebar's, after dragging one):
    /// only the favourites' own texts move (`edn::reorder_items`), so everything else in the file,
    /// the spaces and comments between them too, stays byte for byte. Favourites added or removed
    /// elsewhere meanwhile stay as the file has them: the ones named take the places they hold, in
    /// the order asked; any other keeps its own place. Returns the favourites as the file has them.
    pub fn reorder_favorites(&mut self, names: &[String]) -> Result<Vec<String>, String> {
        let path = self.root.join(config_rel(&self.root));
        const BAD: &str = "Couldn't understand your settings file (config.edn), so it wasn't changed.";
        let wanted: Vec<String> = names.iter().map(|n| crate::key(n)).collect();
        // (`rewrite`: a version saved elsewhere meanwhile is read again and changed instead)
        let edit = |text: Option<&str>| -> Result<Option<String>, String> {
            let Some(text) = text else { return Ok(None) };
            let root = crate::edn::parse(text).ok_or(BAD)?;
            let items = root.get("favorites").map(|n| n.items()).unwrap_or_default();
            let rank = |i: usize| items[i].as_str().and_then(|s| wanted.iter().position(|w| *w == crate::key(s)));
            let slots: Vec<usize> = (0..items.len()).filter(|&i| rank(i).is_some()).collect();
            let mut moved = slots.clone();
            moved.sort_by_key(|&i| rank(i)); // (stable: a name written twice keeps its two in order)
            let mut order: Vec<usize> = (0..items.len()).collect();
            for (&s, &m) in slots.iter().zip(&moved) {
                order[s] = m;
            }
            if !order.iter().enumerate().any(|(k, &m)| k != m) {
                return Ok(None);
            }
            let out = crate::edn::reorder_items(text, "favorites", &order).ok_or(BAD)?;
            if crate::edn::parse(&out).is_none() {
                return Err("The change would break config.edn, so it wasn't saved.".into());
            }
            Ok(Some(out))
        };
        let text = match rewrite(&path, &config_rel(&self.root), 2, edit)? {
            Rewrite::Done(_, out) => {
                self.vault.config.favorites = Config::from_edn(&out).favorites;
                self.own_config_written(&out);
                out
            }
            Rewrite::Left(Some(out)) => out,
            Rewrite::Left(None) => return Ok(vec![]),
            Rewrite::Busy => return Err(CONFIG_BUSY.into()),
        };
        self.vault.config.favorites = Config::from_edn(&text).favorites;
        Ok(self.vault.config.favorites.clone())
    }

    /// Change one action's keys in config.edn's `:shortcuts` (Build 48, Settings → Typing & keys →
    /// Change): `Some(keys)` sets them (`"key"`, or `["a" "b"]` for more than one, as Logseq writes
    /// them; none = `false`, which Logseq reads as turned off), `None` takes the action's entry out
    /// (back to the app's default). Only that entry's text changes; the rest of the file stays byte for
    /// byte. Returns the shortcuts as the file now has them.
    pub fn set_shortcut(&mut self, action: &str, keys: Option<&[String]>) -> Result<Vec<(String, Vec<String>)>, String> {
        let ok = |s: &str| !s.is_empty() && s.chars().all(|c| c.is_ascii_alphanumeric() || "-/_.?!*".contains(c));
        if !ok(action) || !action.contains('/') {
            return Err(format!("“{action}” isn’t an action’s name."));
        }
        let value = keys.map(|ks| {
            let ks: Vec<&str> = ks.iter().map(|k| k.trim()).filter(|k| !k.is_empty()).collect();
            match ks.as_slice() {
                [] => "false".to_string(),
                [one] => crate::edn::quote(one),
                many => format!("[{}]", many.iter().map(|k| crate::edn::quote(k)).collect::<Vec<_>>().join(" ")),
            }
        });
        let path = self.root.join(config_rel(&self.root));
        let edit = |cur: Option<&str>| -> Result<Option<String>, String> {
            let text = cur.unwrap_or("{}\n");
            let out = crate::edn::set_entry(text, "shortcuts", action, value.as_deref()).ok_or("Couldn't understand your settings file (config.edn), so it wasn't changed.")?;
            if crate::edn::parse(&out).is_none() {
                return Err("The change would break config.edn, so it wasn't saved.".into());
            }
            Ok((out != text).then_some(out))
        };
        match rewrite(&path, &config_rel(&self.root), 2, edit)? {
            Rewrite::Done(_, text) => {
                self.vault.config.shortcuts = Config::from_edn(&text).shortcuts;
                self.own_config_written(&text);
            }
            // nothing to change: already so
            Rewrite::Left(cur) => self.vault.config.shortcuts = Config::from_edn(cur.as_deref().unwrap_or("{}")).shortcuts,
            Rewrite::Busy => return Err(CONFIG_BUSY.into()),
        }
        Ok(self.vault.config.shortcuts.clone())
    }

    /// Change the quick capture templates and options in config.edn.
    pub fn set_capture(&mut self, text: &str, media: &str, today: bool, page: &str) -> Result<(), String> {
        let page = if page.trim().is_empty() { "quick capture" } else { page.trim() };
        self.edit_config(&[
            ("quick-capture-templates", format!("{{:text {} :media {}}}", crate::edn::quote(text), crate::edn::quote(media))),
            ("quick-capture-options", format!("{{:insert-today? {today} :redirect-page? {} :default-page {}}}", self.vault.config.capture_redirect, crate::edn::quote(page))),
        ])
    }

    /// Rewrite top-level config.edn keys in place, then re-read the settings that don't
    /// change how files are indexed.
    fn edit_config(&mut self, edits: &[(&str, String)]) -> Result<(), String> {
        let path = self.root.join(config_rel(&self.root));
        // (`rewrite`: a version saved elsewhere meanwhile is read again and changed instead)
        let edit = |cur: Option<&str>| -> Result<Option<String>, String> {
            let mut text = cur.unwrap_or("{}\n").to_string();
            for (k, v) in edits {
                text = crate::edn::set_path(&text, &[*k], v).ok_or("Couldn't understand your settings file (config.edn), so it wasn't changed.")?;
            }
            if crate::edn::parse(&text).is_none() {
                return Err("The change would break config.edn, so it wasn't saved.".into());
            }
            Ok(Some(text))
        };
        let Rewrite::Done(_, text) = rewrite(&path, &config_rel(&self.root), 2, edit)? else { return Err(CONFIG_BUSY.into()) };
        let fresh = Config::from_edn(&text);
        let c = &mut self.vault.config;
        c.favorites = fresh.favorites;
        c.capture_text = fresh.capture_text;
        c.capture_media = fresh.capture_media;
        c.capture_today = fresh.capture_today;
        c.capture_redirect = fresh.capture_redirect;
        c.capture_page = fresh.capture_page;
        self.own_config_written(&text);
        Ok(())
    }

    /// Is `p` (relative to the vault, e.g. "assets/x.png") a file inside the vault?
    pub fn asset_file(&self, p: &str) -> Option<PathBuf> {
        asset_file(&self.root, p)
    }
}

/// The bin's index of where this app's binned pages came from (`App::bin_index`), hidden in the bin.
const BIN_INDEX: &str = ".thinky-bin.json";

/// The largest picture or file added to `assets/` (the app's editor says so before reading one).
pub const MAX_ASSET_BYTES: usize = 25_000_000;

/// What the shells send in place of a picture in the notes folder bigger than `MAX_ASSET_BYTES`
/// (synced from elsewhere: the app itself never adds one). A plain broken picture would leave you
/// guessing why, so the note shows this small picture instead, which says it (he asked, Nov 23).
/// An SVG with no script or link in it, drawn in the page's own light or dark look; Tauri's
/// vault:// (src-tauri/src/lib.rs) and the dev server (dev/src/main.rs) both send it.
pub fn too_big_picture() -> String {
    // the limit in whole megabytes, as the editor's own message says it ("25 MB")
    let mb = MAX_ASSET_BYTES / 1_000_000;
    let say = format!("Picture not shown: it is over thinky's {mb} MB limit");
    format!(
        concat!(
            // a 440×56 picture: a soft box with the words in the middle, the system font
            "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"440\" height=\"56\" viewBox=\"0 0 440 56\" role=\"img\" aria-label=\"{say}\">",
            "<title>{say}</title>",
            // light look first; the dark look when the screen is dark
            "<style>rect{{fill:#f0efec;stroke:#c9c6bf}}text{{fill:#3b3a36;font:14px system-ui,sans-serif}}",
            "@media (prefers-color-scheme: dark){{rect{{fill:#2a2b30;stroke:#4a4b52}}text{{fill:#d8d8dc}}}}</style>",
            "<rect x=\"1\" y=\"1\" width=\"438\" height=\"54\" rx=\"8\"/>",
            "<text x=\"220\" y=\"33\" text-anchor=\"middle\">{say}</text></svg>"
        ),
        say = say
    )
}

/// Whether a file in the notes folder is too big for the app to show (more than `MAX_ASSET_BYTES`).
/// False when it can't be read: that is a missing picture, not a big one.
pub fn too_big_to_show(path: &Path) -> bool {
    std::fs::metadata(path).is_ok_and(|m| m.len() > MAX_ASSET_BYTES as u64)
}

/// Pictures the app shows in a note (by file name).
pub fn is_picture(name: &str) -> bool {
    let ext = name.rsplit_once('.').map(|(_, e)| e.to_ascii_lowercase()).unwrap_or_default();
    matches!(ext.as_str(), "png" | "jpg" | "jpeg" | "gif" | "webp" | "svg" | "bmp" | "ico" | "avif")
}

/// The name a file gets in `assets/`, the way Logseq names them: `<name, only letters, digits, -
/// and _>_<milliseconds>.<ext>` (e.g. `My_Photo__1_1761487200000.png`). Its own extension
/// (lower case, at most 10 letters or digits; a longer "extension" is part of the name), or none.
pub fn asset_file_name(name: &str, ms: u128) -> String {
    let name = name.rsplit(['/', '\\']).next().unwrap_or(name);
    let clean = |s: &str| -> String {
        s.chars().map(|c| if c.is_alphanumeric() || "-_".contains(c) { c } else { '_' }).collect::<String>().trim_matches('_').to_string()
    };
    let (stem, ext) = match name.rsplit_once('.') {
        Some((s, e)) if !s.is_empty() && !e.is_empty() && e.chars().count() <= 10 && e.chars().all(|c| c.is_ascii_alphanumeric()) => (s, e.to_ascii_lowercase()),
        _ => (name, String::new()),
    };
    let mut stem = clean(stem);
    if stem.is_empty() {
        stem = "image".into();
    }
    let stem: String = stem.chars().take(60).collect();
    if ext.is_empty() {
        format!("{stem}_{ms}")
    } else {
        format!("{stem}_{ms}.{ext}")
    }
}

/// Copy a picture or file into the notes folder's `assets/` folder (named by `asset_file_name`).
/// Never over another file: a name already taken moves to the next millisecond. Shared by the
/// app's editor and the Windows capture box. Returns the link target, "../assets/<file>".
pub fn save_asset_file(root: &Path, name: &str, bytes: &[u8]) -> Result<String, String> {
    save_asset_file_at(root, name, bytes, std::time::SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis()))
}

/// `save_asset_file` with the name worked out for millisecond `ms` (the capture box names a file
/// when it's added to the note and copies it when the note is added): that name if it's free.
pub fn save_asset_file_at(root: &Path, name: &str, bytes: &[u8], ms: u128) -> Result<String, String> {
    if bytes.is_empty() {
        return Err("The file is empty.".into());
    }
    if bytes.len() > MAX_ASSET_BYTES {
        return Err("That file is over 25 MB; pick a smaller one.".into());
    }
    let dir = root.join("assets");
    std::fs::create_dir_all(&dir).map_err(|e| format!("Couldn't make the assets folder: {e}"))?;
    let mut ms = ms;
    for _ in 0..1000 {
        let file = asset_file_name(name, ms);
        let path = dir.join(&file);
        match std::fs::OpenOptions::new().write(true).create_new(true).open(&path) {
            Ok(mut f) => {
                use std::io::Write;
                if let Err(e) = f.write_all(bytes).and_then(|_| f.flush()) {
                    drop(f);
                    let _ = std::fs::remove_file(&path); // never leave half a file behind
                    return Err(format!("Couldn't save the file: {e}"));
                }
                return Ok(format!("../assets/{file}"));
            }
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => ms += 1,
            Err(e) => return Err(format!("Couldn't save the file: {e}")),
        }
    }
    Err("Couldn't find a free file name in assets.".into())
}

/// The Markdown for a file added to a note: a picture shows in the note (`![name](…)`, the name
/// without its extension, as the app's editor writes it), anything else is a link (`[name.ext](…)`).
pub fn asset_markdown(name: &str, rel: &str) -> String {
    let name = name.rsplit(['/', '\\']).next().unwrap_or(name);
    let label: String = name.chars().filter(|c| !matches!(c, '[' | ']' | '\n' | '\r')).collect();
    if is_picture(name) {
        let alt = label.rsplit_once('.').map_or(label.as_str(), |(s, _)| s);
        format!("![{alt}]({rel})")
    } else {
        format!("[{label}]({rel})")
    }
}

/// A file dropped on the app's window (its full path on this computer, from Explorer; ui/filedrop.js):
/// copied into `assets/` (`save_asset_file`, Logseq's name), or, when it's in `assets/` already, linked
/// where it is (no second copy). Returns (the link target "../assets/…", its Markdown,
/// `asset_markdown`). Folders, empty files and files over 25 MB are refused (the size is checked
/// before reading it).
pub fn save_dropped_file(root: &Path, path: &Path) -> Result<(String, String), String> {
    let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).filter(|n| !n.is_empty()).ok_or("that isn't a file")?;
    let md = std::fs::metadata(path).map_err(|e| format!("couldn't read it ({e})"))?;
    if md.is_dir() {
        return Err("it's a folder: drop the files in it instead".into());
    }
    if !md.is_file() {
        return Err("that isn't a file".into());
    }
    if let (Ok(full), Ok(assets)) = (crate::real_path(path), crate::real_path(&root.join("assets"))) {
        if let Ok(rest) = full.strip_prefix(&assets) {
            // (a name with spaces or brackets, given by another app: written so the link still reads)
            let parts: Vec<String> = rest.components().map(|c| c.as_os_str().to_string_lossy().replace('%', "%25").replace(' ', "%20").replace('(', "%28").replace(')', "%29")).collect();
            let rel = format!("../assets/{}", parts.join("/"));
            return Ok((rel.clone(), asset_markdown(&name, &rel)));
        }
    }
    if md.len() > MAX_ASSET_BYTES as u64 {
        return Err("it's over 25 MB; pick a smaller one".into());
    }
    // (at most the limit and one byte: a file growing meanwhile is caught by save_asset_file's check)
    let mut bytes = vec![];
    std::io::Read::read_to_end(&mut std::io::Read::take(std::fs::File::open(path).map_err(|e| format!("couldn't read it ({e})"))?, MAX_ASSET_BYTES as u64 + 1), &mut bytes)
        .map_err(|e| format!("couldn't read it ({e})"))?;
    let rel = save_asset_file(root, &name, &bytes)?;
    Ok((rel.clone(), asset_markdown(&name, &rel)))
}

/// Resolve a vault-relative path for showing a file (images), refusing anything outside the vault.
pub fn asset_file(root: &Path, p: &str) -> Option<PathBuf> {
    let p = p.trim_start_matches('/');
    let p = p.strip_prefix("../").unwrap_or(p);
    // Only plain names, joined one by one, so the path can never leave the notes folder before
    // the disk is touched: no "..", no drive ("C:"), no \\server\share address (on Windows, opening
    // one connects to that computer and offers the user's sign-in), no folder separator inside a part.
    if p.starts_with('\\') || p.contains(':') {
        return None;
    }
    let mut rel = PathBuf::new();
    for part in p.split(['/', '\\']).filter(|c| !c.is_empty() && *c != ".") {
        if part == ".." || part.contains('\0') {
            return None;
        }
        match Path::new(part).components().collect::<Vec<_>>().as_slice() {
            [std::path::Component::Normal(_)] => rel.push(part),
            _ => return None,
        }
    }
    if rel.as_os_str().is_empty() {
        return None;
    }
    let full = crate::real_path(&root.join(rel)).ok()?;
    let base = crate::real_path(root).ok()?;
    (full.starts_with(&base) && full.is_file()).then_some(full)
}

/// One entry point for every UI request: `cmd` + JSON args → JSON result.
/// Both the Tauri app and the dev server call this, so features are added in one place.
pub fn dispatch(state: &mut Option<App>, cmd: &str, args: serde_json::Value) -> Result<serde_json::Value, String> {
    let r = run(state, cmd, &args);
    if let Err(e) = &r {
        if cmd != "log" {
            crate::log::record(&format!("{cmd}: {e}"));
        }
    }
    r
}

fn run(state: &mut Option<App>, cmd: &str, args: &serde_json::Value) -> Result<serde_json::Value, String> {
    use serde_json::{json, to_value, Value};
    let s = |k: &str| args.get(k).and_then(Value::as_str).unwrap_or("").to_string();
    let b = |k: &str| args.get(k).and_then(Value::as_bool).unwrap_or(false);
    let n = |k: &str| args.get(k).and_then(Value::as_u64).unwrap_or(0) as usize;
    // a day from the page: a real one (month 1-12, a day that month has, years 1-9999), never
    // passed on to be worked with as it came (review claim 9c)
    let date = |k: &str| -> Result<Date, String> {
        let d: Date = serde_json::from_value(args.get(k).cloned().unwrap_or(Value::Null)).map_err(|e| format!("bad date: {e}"))?;
        if !crate::date::valid(d) || !(1..=9999).contains(&d.0) {
            return Err(format!("bad date: {d:?} isn't a day"));
        }
        Ok(d)
    };
    // commands that work without an open vault
    match cmd {
        "roots" => return Ok(json!(roots())),
        "list_dir" => return to_value(list_dir(&s("path"))?).map_err(|e| e.to_string()),
        // starting from scratch (start.rs): a new folder in the picker, a new notes folder set up
        "new_folder" => return Ok(json!(crate::start::new_folder(Path::new(&s("path")), &s("name"))?.display().to_string())),
        "start_notes" => {
            let today = if args.get("today").is_some_and(|v| !v.is_null()) { Some(date("today")?) } else { None };
            let demo = args.get("demo").and_then(Value::as_bool).unwrap_or(true);
            return to_value(crate::start::start_notes(Path::new(&s("path")), today, demo)?).map_err(|e| e.to_string());
        }
        "check" => {
            let p = s("path");
            let root = if p.is_empty() { state.as_ref().map(|a| a.root.clone()).ok_or("no vault open")? } else { p.into() };
            return to_value(check_vault(&root)?).map_err(|e| e.to_string());
        }
        "log" => {
            crate::log::record(&s("msg"));
            return Ok(json!(true));
        }
        "errors" => return Ok(json!(crate::log::read())),
        "clear_errors" => {
            crate::log::clear();
            return Ok(json!(true));
        }
        // optional AI features (ai.rs, Build 51): the requests, built here; the shells send them with the key
        "ai_providers" => return Ok(json!(crate::ai::PROVIDERS)),
        "ai_check_base" => return Ok(json!(crate::ai::check_base(&s("base"))?.0)),
        "ai_models_request" => {
            let setup: crate::ai::Setup = serde_json::from_value(args.get("setup").cloned().unwrap_or_default()).map_err(|e| e.to_string())?;
            return to_value(crate::ai::models_request(&setup)?).map_err(|e| e.to_string());
        }
        "ai_models_read" => {
            let setup: crate::ai::Setup = serde_json::from_value(args.get("setup").cloned().unwrap_or_default()).map_err(|e| e.to_string())?;
            return Ok(json!(crate::ai::read_models(&setup, n("status") as u16, &s("body"))?));
        }
        "task_done" => return Ok(json!(crate::task::complete(&s("text"), date("today")?))),
        // what a leanoutliner:// link asks for (link.rs): {kind: page|note|capture|app, …}, or null
        "link" => return to_value(crate::link::parse(&s("link"))).map_err(|e| e.to_string()),
        // the look's colours for the Windows capture box (it draws itself without the web page)
        "save_look" => return Ok(json!(crate::capture_box::save_look(cache_dir().as_deref(), &s("look"), args.get("colors").unwrap_or(&Value::Null))?)),
        // saving the index when the app hides: nothing to do before a folder is open
        "persist" if state.is_none() => return Ok(json!(false)),
        _ => {}
    }
    if cmd == "open" {
        if let Some(old) = state.as_mut() {
            old.persist(); // its index cache, and earlier texts not yet in a safety copy
        }
        let mut app = App::open(Path::new(&s("path")))?;
        remember_vault(&app.root);
        app.start_safety_copy(); // earlier texts right away, then the cache; the rest in the background (safety.rs)
        let sum = to_value(app.summary()).unwrap();
        *state = Some(app);
        return Ok(sum);
    }
    let app = state.as_mut().ok_or("no vault open")?;
    let v = match cmd {
        "summary" => to_value(app.summary()),
        "page" => {
            let now = date("today").ok().map(|d| (d, s("time")));
            to_value(app.page(&s("name"), now))
        }
        "save" => {
            let req: SaveReq = serde_json::from_value(args.clone()).map_err(|e| e.to_string())?;
            to_value(app.save(req)?)
        }
        "save_block" => to_value(app.save_block(&s("name"), n("line"), &s("base"), &s("text"))?),
        "journals" => {
            let count = args.get("count").and_then(Value::as_u64).unwrap_or(7) as usize;
            let inc = args.get("include_end").and_then(Value::as_bool).unwrap_or(true);
            to_value(app.journals(date("end")?, count, inc))
        }
        "journal_days" => to_value(app.journal_days()),
        "journal_name" => Ok(json!(app.journal_name(date("date")?))),
        "search" => to_value(app.search(&s("q"))),
        // pages only, for the [[ and # list (the same rules as the search box's pages)
        "search_pages" => to_value(app.vault.search_pages(&s("q"), n("limit").clamp(1, crate::vault::SEARCH_PAGES))),
        // block references: notes to pick one from (the editor's "((" and / menu), and the notes named by ids
        "search_blocks" => to_value(app.vault.search_blocks(&s("q"), 12)),
        "blocks_by_id" => {
            let ids: Vec<String> = serde_json::from_value(args.get("ids").cloned().unwrap_or(Value::Null)).map_err(|e| e.to_string())?;
            to_value(app.vault.blocks_by_id(&ids))
        }
        // with each file's change time and when it was made (All pages' Changed and Created)
        "pages" => to_value(app.pages()),
        "tags" => to_value(app.vault.all_tags()),
        "props" => to_value(app.vault.all_property_keys()),
        "prop_values" => to_value(app.vault.prop_values(&s("key"))),
        "with_property" => {
            let val = s("value");
            to_value(app.vault.with_property_as(&s("key"), (!val.is_empty()).then_some(val.as_str()), b("exact")))
        }
        "tasks" => to_value(app.tasks(b("done"))),
        "unlinked" => {
            let (groups, more) = app.vault.unlinked_refs(&s("name"), 300);
            Ok(json!({ "groups": groups, "more": more }))
        }
        "unlinked_any" => {
            let names: Vec<String> = serde_json::from_value(args.get("names").cloned().unwrap_or(Value::Null)).map_err(|e| e.to_string())?;
            to_value(app.vault.has_unlinked(&names))
        }
        "link_mention" => to_value(app.link_mention(&s("page"), n("line"), &s("base"), &s("target"))?),
        "rename" => to_value(app.rename(&s("name"), &s("new_name"))?),
        // renaming to a name a page already has: merge the two (as Logseq does), with an Undo
        "rename_target" => to_value(app.rename_target(&s("name"), &s("new_name"))?),
        "merge_pages" => to_value(app.merge_pages(&s("name"), &s("into"))?),
        "rename_property" => to_value(app.rename_property(&s("key"), &s("new_key"))?),
        // Build 37: settings kept in the notes folder (.thinky/thinky.json), shared by every device
        "folder_settings" => Ok(app.folder_settings()),
        "own_looks" => to_value(app.own_looks()?),
        "new_own_look" => Ok(json!(app.new_own_look(&s("text"))?)),
        // Build 37: backups (Settings → Backups; app/backup.rs)
        // Polish note (ai.rs): the question (with the pages and tags it may use), then its answer checked
        "ai_polish_request" => {
            let setup: crate::ai::Setup = serde_json::from_value(args.get("setup").cloned().unwrap_or_default()).map_err(|e| e.to_string())?;
            let (system, user) = crate::ai::polish_question(&app.vault, &s("text"), date("today")?, &s("extra"));
            to_value(crate::ai::chat_request(&setup, &system, &user, 1024)?)
        }
        "ai_polish_read" => {
            let setup: crate::ai::Setup = serde_json::from_value(args.get("setup").cloned().unwrap_or_default()).map_err(|e| e.to_string())?;
            let words = crate::ai::read_chat(&setup, n("status") as u16, &s("body"))?;
            Ok(crate::ai::polish_answer(&app.vault, &s("text"), &words, b("mark"))?)
        }
        // Build 52: the other AI features (ai.rs); each request built here and sent by the shell, its
        // answer read and checked here. Nothing is saved by these: the page saves what is kept.
        // what link_mention would make of a note (Suggest links' Undo puts the note back from it)
        "mention_linked" => {
            let names = app.vault.mention_names(&s("target"));
            Ok(json!(crate::text::link_first_mention(&s("base"), &names)))
        }
        "ai_picture_request" => {
            let setup: crate::ai::Setup = serde_json::from_value(args.get("setup").cloned().unwrap_or_default()).map_err(|e| e.to_string())?;
            let text = s("text");
            let names = pictures::asset_links(&text);
            let Some((name, kind)) = names.iter().find_map(|n| crate::ai::picture_type(n).map(|k| (n, k))) else {
                return Err(if names.iter().any(|n| is_picture(n)) {
                    "The AI can read PNG, JPEG, GIF and WebP pictures; this one is another kind.".into()
                } else {
                    "This note has no picture saved in your notes folder (a picture from the web can't be read).".into()
                });
            };
            let path = app.asset_file(&format!("assets/{name}")).ok_or_else(|| format!("The picture “{name}” isn't in the assets folder."))?;
            // (its size is looked at before it is read, and no more than the limit is ever read)
            let bytes = read_at_most(&path, crate::ai::MAX_PICTURE_BYTES)
                .map_err(|e| format!("The picture couldn't be read: {e}"))?
                .map_err(|len| format!("The picture is {:.1} MB; the AI services take at most 5 MB.", len as f64 / 1_048_576.0))?;
            let pic = crate::ai::Picture { media_type: kind, data: crate::ai::base64(&bytes) };
            let (system, user) = crate::ai::picture_question(&app.vault, &text);
            to_value(crate::ai::chat_request_with(&setup, &system, &user, Some(&pic), 2048)?)
        }
        "ai_picture_read" => {
            let setup: crate::ai::Setup = serde_json::from_value(args.get("setup").cloned().unwrap_or_default()).map_err(|e| e.to_string())?;
            let words = crate::ai::read_chat(&setup, n("status") as u16, &s("body"))?;
            Ok(crate::ai::picture_answer(&app.vault, &s("text"), &words, b("mark"))?)
        }
        "ai_ask_request" => {
            let setup: crate::ai::Setup = serde_json::from_value(args.get("setup").cloned().unwrap_or_default()).map_err(|e| e.to_string())?;
            let (system, user, sources) = crate::ai::ask_question(&app.vault, &s("page"), &s("question"))?;
            Ok(json!({ "req": crate::ai::chat_request(&setup, &system, &user, 1500)?, "sources": sources }))
        }
        "ai_ask_read" => {
            let setup: crate::ai::Setup = serde_json::from_value(args.get("setup").cloned().unwrap_or_default()).map_err(|e| e.to_string())?;
            let words = crate::ai::read_chat(&setup, n("status") as u16, &s("body"))?;
            let sources: Vec<String> = serde_json::from_value(args.get("sources").cloned().unwrap_or(Value::Null)).unwrap_or_default();
            Ok(crate::ai::ask_answer(&app.vault, &words, &sources)?)
        }
        "ai_links_request" => {
            let setup: crate::ai::Setup = serde_json::from_value(args.get("setup").cloned().unwrap_or_default()).map_err(|e| e.to_string())?;
            let mentions = crate::ai::link_mentions(&app.vault, &s("page"));
            let (system, user) = crate::ai::links_question(&app.vault, &s("page"), &mentions)?;
            Ok(json!({ "req": crate::ai::chat_request(&setup, &system, &user, 1500)?, "mentions": mentions }))
        }
        "ai_links_read" => {
            let setup: crate::ai::Setup = serde_json::from_value(args.get("setup").cloned().unwrap_or_default()).map_err(|e| e.to_string())?;
            let words = crate::ai::read_chat(&setup, n("status") as u16, &s("body"))?;
            Ok(crate::ai::links_answer(&words, n("count"))?)
        }
        "ai_names_request" => {
            let setup: crate::ai::Setup = serde_json::from_value(args.get("setup").cloned().unwrap_or_default()).map_err(|e| e.to_string())?;
            let (system, user) = crate::ai::names_question(&app.vault, &s("page"));
            to_value(crate::ai::chat_request(&setup, &system, &user, 600)?)
        }
        "ai_names_read" => {
            let setup: crate::ai::Setup = serde_json::from_value(args.get("setup").cloned().unwrap_or_default()).map_err(|e| e.to_string())?;
            let words = crate::ai::read_chat(&setup, n("status") as u16, &s("body"))?;
            Ok(crate::ai::names_answer(&app.vault, &s("page"), &words)?)
        }
        // Suggest places (File quick captures): what would be sent, shown first; the answer, checked
        "ai_places_request" | "ai_places_read" => {
            let setup: crate::ai::Setup = serde_json::from_value(args.get("setup").cloned().unwrap_or_default()).map_err(|e| e.to_string())?;
            let list = |k: &str| serde_json::from_value::<Vec<String>>(args.get(k).cloned().unwrap_or(json!([]))).map_err(|e| e.to_string());
            // (the pages go by all of them, so that keeping one back leaves the list he saw as it was)
            let (ids, all) = (list("ids")?, list("all")?);
            let words = app.captures_to_place(date("today")?, &all).into_iter().map(|c| c.1).collect::<Vec<_>>().join("\n");
            // (the answer may name only the pages that were sent)
            let pages = if cmd == "ai_places_read" { serde_json::from_value(args.get("pages").cloned().unwrap_or(json!([]))).map_err(|e| e.to_string())? } else { crate::ai::place_pages(&app.vault, &words) };
            let captures = app.captures_to_place(date("today")?, &ids);
            if cmd == "ai_places_read" {
                let words = crate::ai::read_chat(&setup, n("status") as u16, &s("body"))?;
                return Ok(crate::ai::places_answer(&words, &pages, &captures)?);
            }
            if captures.is_empty() || pages.is_empty() {
                return Err(if pages.is_empty() { "There are no pages to suggest yet." } else { "Those captures changed since you looked." }.into());
            }
            let (system, user) = crate::ai::places_question(&pages, &captures);
            Ok(json!({ "req": crate::ai::chat_request(&setup, &system, &user, 1500)?, "pages": pages, "captures": captures.into_iter().map(|c| (&ids[c.0 - 1], crate::ai::place_words(&c.1))).collect::<Vec<_>>() }))
        }
        "backup_now" => to_value(app.backup_now(&s("kind"), &s("dest"), args.get("keep").and_then(Value::as_u64).unwrap_or(4) as usize, args.get("push").and_then(Value::as_bool).unwrap_or(true), &s("stamp"))),
        "backup_find" => Ok(json!(backup::find_in_backup(&s("kind"), std::path::Path::new(s("dest").trim()), &s("rel")))),
        "backup_restore" => Ok(json!(app.restore_from_backup(&s("kind"), &s("dest"), &s("rel"))?)),
        "set_folder_setting" => Ok(app.set_folder_setting(&s("key"), args.get("value").cloned().unwrap_or(Value::Null))?),
        // File quick captures (app/captures.rs): the plan, filing the ticked ones, and its Undo
        "captures" => to_value(app.captures(date("today")?)),
        "file_captures" => {
            let ids: Vec<String> = serde_json::from_value(args.get("ids").cloned().unwrap_or(Value::Null)).map_err(|e| e.to_string())?;
            let places = serde_json::from_value(args.get("places").cloned().unwrap_or(json!({}))).map_err(|e| e.to_string())?;
            to_value(app.file_captures(date("today")?, &ids, &places))
        }
        "undo_captures" => Ok(json!(app.undo_captures(args.get("undo").and_then(Value::as_u64).unwrap_or(0))?)),
        "undo_merge" => Ok(json!(app.undo_merge(args.get("undo").and_then(Value::as_u64).unwrap_or(0))?)),
        // a page's file (the Windows app shows it in Explorer)
        "page_file" => Ok(json!(app.page_file(&s("name"))?.display().to_string())),
        "delete" => {
            let names: Vec<String> = serde_json::from_value(args.get("names").cloned().unwrap_or(Value::Null)).map_err(|e| e.to_string())?;
            Ok(json!(app.delete_pages(&names)?))
        }
        "recycled" => to_value(app.recycled()),
        "restore" => Ok(json!(app.restore(&s("file"))?)),
        "recycled_page" => Ok(app.recycled_page(&s("file"))?),
        "templates" => to_value(app.vault.templates()),
        "template" => {
            let blocks = app.template(&s("name"), &s("page"), date("today")?, &s("time")).ok_or("No template with that name.")?;
            to_value(blocks)
        }
        "save_asset" => Ok(json!(app.save_asset(&s("name"), &s("data"))?)),
        "set_favorite" => to_value(app.set_favorite(&s("name"), b("on"))?),
        "reorder_favorites" => {
            let names: Vec<String> = serde_json::from_value(args.get("names").cloned().unwrap_or(Value::Null)).map_err(|e| e.to_string())?;
            to_value(app.reorder_favorites(&names)?)
        }
        "set_shortcut" => {
            // keys: a list (an empty one turns it off), or null / missing: back to the default
            let keys: Option<Vec<String>> = match args.get("keys") {
                None | Some(Value::Null) => None,
                Some(v) => Some(serde_json::from_value(v.clone()).map_err(|e| e.to_string())?),
            };
            to_value(app.set_shortcut(&s("action"), keys.as_deref())?)
        }
        "set_capture" => {
            app.set_capture(&s("text"), &s("media"), b("today"), &s("page"))?;
            to_value(app.summary())
        }
        "rescan" => to_value(app.rescan()),
        "tour" => Ok(json!(crate::start::add_tour(app)?)),
        "persist" => {
            app.persist();
            Ok(json!(true))
        }
        "backup" => {
            let doc: Doc = serde_json::from_value(args.get("doc").cloned().unwrap_or(Value::Null)).map_err(|e| e.to_string())?;
            Ok(json!(app.backup_doc(&s("name"), &doc)?))
        }
        // a sync app's conflict copy next to its page (Check this folder → Compare and merge)
        "compare_copy" => to_value(app.compare_copy(&s("copy"))?),
        "bin_copy" => Ok(json!(app.bin_copy(&s("copy"))?)),
        "clash" => {
            let doc = |k: &str| serde_json::from_value::<Doc>(args.get(k).cloned().unwrap_or(Value::Null)).map_err(|e| e.to_string());
            to_value(app.clash(&s("name"), &doc("doc")?, &doc("base")?, &s("base_hash"), args.get("path").and_then(Value::as_str))?)
        }
        // pictures nothing uses → the bin (pictures.rs); safety copies (safety.rs)
        // Build 48: "Show attachments on this page": the files in assets/ each text links to
        "asset_links" => {
            let texts: Vec<String> = serde_json::from_value(args.get("texts").cloned().unwrap_or(Value::Null)).map_err(|e| e.to_string())?;
            to_value(texts.iter().map(|t| pictures::asset_links(t)).collect::<Vec<_>>())
        }
        "bin_pictures" => {
            let paths: Vec<String> = serde_json::from_value(args.get("paths").cloned().unwrap_or(Value::Null)).map_err(|e| e.to_string())?;
            to_value(app.bin_pictures(&paths)?)
        }
        "safety_copies" => to_value(data_dir().map(|d| app.safety_copies(&d)).unwrap_or_default()),
        "safety_copy" => to_value(app.safety_copy(&safety::folder()?, &s("id"))?),
        // "before": 0 (or none) the note as copied, 1, 2… one of its earlier texts
        "safety_note" => to_value(app.safety_note(&safety::folder()?, &s("id"), &s("path"), n("before") as u32)?),
        "safety_restore" => to_value(app.safety_restore(&safety::folder()?, &s("id"), &s("path"), n("before") as u32)?),
        // a page's earlier versions (history.rs); "path": the file the editor opened, as for save
        // where a picture nothing uses now was used before (older.rs; read only)
        "picture_in_older" => {
            let (kind, dest) = (s("kind"), s("dest"));
            let backup = (!kind.is_empty() && !dest.trim().is_empty()).then_some((kind.as_str(), dest.as_str()));
            to_value(app.picture_in_older(data_dir().as_deref(), &s("picture"), backup)?)
        }
        "history" => to_value(app.history(data_dir().as_deref(), &s("name"), args.get("path").and_then(Value::as_str))?),
        "history_version" => to_value(app.history_version(data_dir().as_deref(), &s("name"), args.get("path").and_then(Value::as_str), &s("id"))?),
        "history_keep" => to_value(app.history_keep(data_dir().as_deref(), &s("name"), args.get("path").and_then(Value::as_str), &s("id"))?),
        _ => return Err(format!("unknown command: {cmd}")),
    };
    v.map_err(|e| e.to_string())
}

#[derive(Serialize)]
pub struct DirEntry {
    pub name: String,
    pub path: String,
    /// Looks like a Logseq vault (has .thinky/config.edn or a pages folder).
    pub vault: bool,
}

#[derive(Serialize)]
pub struct DirList {
    pub path: String,
    pub parent: Option<String>,
    pub dirs: Vec<DirEntry>,
    pub vault: bool,
    /// How many files are right in it (not hidden ones): a folder of other things gets a warning
    /// before a notes folder is started there (start.rs).
    pub files: usize,
    /// The notes folder it is inside, if any (not itself: `vault` says that).
    pub inside: Option<String>,
    /// It holds a `.git` (a git clone): the backups' folder picker says so (settings.js `backupCard`).
    pub git: bool,
    /// Markdown notes kept in a way thinky can't read (it isn't a notes folder): "obsidian" (it holds
    /// Obsidian's settings folder), "markdown" (`.md` files right in it), or "".
    pub other_notes: &'static str,
}

/// A notes folder: Logseq's settings file, or a pages folder.
pub fn is_vault(p: &Path) -> bool {
    p.join(OWN_DIR).join("config.edn").is_file() || p.join(OLD_DIR).join("config.edn").is_file() || p.join("pages").is_dir()
}

/// Where the folder picker starts: shared storage on Android, home + drives on Windows.
pub fn roots() -> Vec<String> {
    if cfg!(target_os = "android") {
        return vec!["/storage/emulated/0".into()];
    }
    let mut v = vec![];
    if let Ok(h) = std::env::var("USERPROFILE").or_else(|_| std::env::var("HOME")) {
        v.push(h);
    }
    if cfg!(windows) {
        v.extend((b'C'..=b'Z').map(|c| format!("{}:\\", c as char)).filter(|p| Path::new(p).exists()));
    }
    v
}

pub fn list_dir(path: &str) -> Result<DirList, String> {
    let p = Path::new(path);
    let rd = std::fs::read_dir(p).map_err(|e| format!("Can't open {path}: {e}"))?;
    let mut dirs: Vec<DirEntry> = vec![];
    let mut files = 0;
    let mut md = false;
    for e in rd.flatten() {
        if e.file_name().to_string_lossy().starts_with('.') {
            continue;
        }
        let pp = e.path();
        if pp.is_dir() {
            dirs.push(DirEntry { name: e.file_name().to_string_lossy().into(), vault: is_vault(&pp), path: pp.display().to_string() });
        } else {
            files += 1;
            md |= pp.extension().is_some_and(|x| x.eq_ignore_ascii_case("md"));
        }
    }
    let other_notes = if is_vault(p) { "" } else if p.join(".obsidian").is_dir() { "obsidian" } else if md { "markdown" } else { "" };
    dirs.sort_by_key(|d| d.name.to_lowercase());
    let inside = p.parent().and_then(crate::start::notes_folder_of).map(|v| v.display().to_string());
    Ok(DirList { path: p.display().to_string(), parent: p.parent().map(|x| x.display().to_string()), dirs, vault: is_vault(p), files, inside, git: p.join(".git").exists(), other_notes })
}

#[derive(Serialize)]
pub struct CheckReport {
    pub files: usize,
    pub pages: usize,
    pub load_ms: u128,
    /// Files that would not be written back byte-for-byte if opened and saved untouched.
    pub roundtrip_failures: Vec<String>,
    /// Page names claimed by more than one file (the first file is the one shown).
    pub duplicates: Vec<(String, Vec<String>)>,
    /// Files that aren't UTF-8 text (shown, never saved over).
    pub non_utf8: Vec<String>,
    /// Copies made by a sync conflict, e.g. "Page (1).md" next to "Page.md".
    pub conflict_copies: Vec<String>,
    /// Pages with the most blocks: (name, blocks).
    pub biggest: Vec<(String, usize)>,
    /// Pages with the most linked references: (name, references).
    pub most_linked: Vec<(String, usize)>,
    /// How many pictures `assets/` holds.
    pub pictures: usize,
    /// Pictures in `assets/` that nothing in the folder mentions: (path, bytes). See pictures.rs.
    pub unused_pictures: Vec<(String, u64)>,
    pub unused_pictures_bytes: u64,
    /// Text files that couldn't be read: while there are any, no picture is called unused.
    pub pictures_unreadable: Vec<String>,
    /// Pictures changed in the last 3 days, left out (a note using one may still be on its way).
    pub pictures_recent: usize,
    /// Notes linking to a picture (any file) in assets/ that isn't there: (page, file). See pictures.rs.
    pub missing_pictures: Vec<(String, String)>,
    /// Build 38: pages at the same place under a page and one of its aliases ("thnki/x" and
    /// "thinky/x" when thnki has `alias:: thinky`): (the page, [those pages' names]). Both are listed
    /// under the page; renaming one to the other merges them. See `alias_clashes`.
    pub alias_clashes: Vec<(String, Vec<String>)>,
}

/// Pages that land at the same place under a page and its aliases (Build 38): the page's "Pages in …"
/// lists pages named under any of its names, so "thnki/x" and "thinky/x" would be the same "x". Only
/// pages with a file or links (what that list shows); journal days left out; capitals ignored.
pub fn alias_clashes(pages: &[crate::vault::PageEntry]) -> Vec<(String, Vec<String>)> {
    let mut out = vec![];
    for p in pages.iter().filter(|p| !p.aliases.is_empty() && p.journal.is_none()) {
        let prefixes: Vec<String> = std::iter::once(&p.name).chain(p.aliases.iter()).map(|a| a.to_lowercase() + "/").collect();
        let mut at: std::collections::BTreeMap<String, Vec<String>> = Default::default();
        for q in pages.iter().filter(|q| (q.exists || q.refs > 0) && q.journal.is_none()) {
            let low = q.name.to_lowercase();
            if let Some(pre) = prefixes.iter().find(|x| low.starts_with(x.as_str())) {
                at.entry(low[pre.len()..].to_string()).or_default().push(q.name.clone());
            }
        }
        for (_, names) in at.into_iter().filter(|(_, n)| n.len() > 1) {
            out.push((p.name.clone(), names));
        }
    }
    out
}

/// A note's words for comparing a page with its conflict copy (`compare_copy`): spaces at line ends
/// dropped, and the fold mark `collapsed:: true/false`, which only says whether it was folded.
fn same_words(text: &str) -> String {
    text.lines()
        .map(str::trim_end)
        .filter(|l| !l.trim_start().strip_prefix("collapsed::").is_some_and(|v| matches!(v.trim(), "true" | "false")))
        .collect::<Vec<_>>()
        .join("\n")
        .trim_end()
        .to_string()
}

/// The page a conflict copy is a copy of, when its file is there: "X (conflict 2026-11-08-13-18-30).md",
/// "X.sync-conflict-20261108-131830-ABCDEFG.md" (Syncthing), "X (Sam's conflicted copy 2026-11-08).md"
/// (Dropbox), "X (1).md" → "X.md".
fn original_of(rel: &str, all: &HashMap<String, Stamp>) -> Option<String> {
    copy_stems(rel).into_iter().map(|c| format!("{c}.md")).find(|c| c != rel && all.contains_key(c))
}

/// The marks sync apps put in a conflict copy's file name, in small letters: Google Drive and
/// Nextcloud (" (conflict…", " (conflicted copy…"), Syncthing (".sync-conflict-…"), and the form
/// some apps write in brackets (" (sync-conflict…"). A name that only holds the word "conflict"
/// ("Team conflict.md", a real page) has none of them (Ponytail audit finding 1, Nov 23).
const COPY_MARKS: [&str; 3] = [" (conflict", ".sync-conflict", " (sync-conflict"];

/// What a conflict copy's file name is a copy of, without the sync app's mark: "Daily/X" for
/// "Daily/X (conflict …).md" (folder kept), the likeliest first.
fn copy_stems(rel: &str) -> Vec<String> {
    let Some(stem) = rel.strip_suffix(".md") else { return vec![] }; // only Markdown files
    // ASCII capitals only: the marks are ASCII, and the places found must be the stem's own (a full
    // lowercase changes lengths: "İ" is 2 bytes, "i̇" 3; review claim 9b)
    let lower = stem.to_ascii_lowercase();
    let mut cands = vec![]; // the names it may be a copy of, likeliest first
    for mark in COPY_MARKS {
        if let Some(k) = lower.rfind(mark) {
            cands.push(stem[..k].to_string()); // the name before the sync app's mark
        }
    }
    // Dropbox: "X (Sam's conflicted copy 2026-11-08)": the name ends at the " (" that opens the mark
    if let Some(k) = lower.rfind("'s conflicted copy") {
        if let Some(open) = lower[..k].rfind(" (") {
            cands.push(stem[..open].to_string()); // the name before " (Sam's conflicted copy …)"
        }
    }
    // "X (1)": Google Drive and OneDrive's numbered copy
    if let Some((base, _)) = numbered(stem) {
        cands.push(base.to_string()); // the name before " (1)"
    }
    cands.into_iter().map(|c| c.trim_end().to_string()).filter(|c| !c.is_empty() && !c.ends_with('/')).collect()
}

/// "X (2)" → ("X", "2"): a file name ending in a number in brackets, the shape a numbered copy has.
fn numbered(stem: &str) -> Option<(&str, &str)> {
    let (base, tail) = stem.rsplit_once(" (")?; // the part before the last " (" and after it
    let n = tail.strip_suffix(')')?; // what is between the brackets
    // one or two digits: sync apps count copies from (1) and the app's own names from (2); a year in
    // brackets ("Budget (2027)") is a page's real name, not a copy number
    (!n.is_empty() && n.len() <= 2 && n.bytes().all(|b| b.is_ascii_digit())).then_some((base, n))
}

/// Is file `rel` a sync app's conflict copy? Only a name with a sync app's mark (`COPY_MARKS`,
/// Dropbox's "'s conflicted copy"), or a numbered "X (N).md" next to "X.md" that claims the same
/// page as "X.md" or no page name of its own. The app makes "X (2).md" itself for a new page whose
/// file name is taken (`Vault::free_rel`), with a `title::` naming another page: that is a real page,
/// never offered for the bin (Ponytail audit finding 1, Nov 23: "Team conflict.md" and such pages
/// were listed as copies, and Compare and merge moved them to the bin).
fn conflict_copy_of(rel: &str, all: &HashMap<String, Stamp>, vault: &crate::vault::Vault) -> bool {
    let Some(stem) = rel.strip_suffix(".md") else { return false }; // only Markdown files
    let lower = stem.to_ascii_lowercase(); // the marks in any capitals
    if COPY_MARKS.iter().any(|m| lower.contains(m)) || lower.contains("'s conflicted copy") {
        return true; // a sync app's own mark
    }
    let Some((base, _)) = numbered(stem) else { return false }; // not "X (N)" either
    let original = format!("{base}.md"); // the file it would be a copy of
    if !all.contains_key(&original) {
        return false; // no "X.md" next to it: a page of its own
    }
    let mine = vault.key_of_file(rel); // the page this file claims
    let theirs = vault.key_of_file(&original); // the page "X.md" claims
    let by_name = crate::key(&vault.title_from_path(rel).0); // the page its file name alone would give
    // a copy claims what "X.md" claims (same title:: line), or has no title:: line of its own
    mine.is_none() || mine == theirs || mine == Some(by_name.as_str())
}

/// Read-only health check of a vault: load time and round-trip safety of every file.
pub fn check_vault(root: &Path) -> Result<CheckReport, String> {
    check_vault_at(root, now_secs())
}

/// `check_vault` with pictures judged as at `now` (seconds since 1970): for tests (the dev server's
/// too), whose pictures are all new. Reads only: not even the index cache is written.
pub fn check_vault_at(root: &Path, now: u64) -> Result<CheckReport, String> {
    let t = std::time::Instant::now();
    let app = App::open_read_only(root)?;
    let load_ms = t.elapsed().as_millis();
    let mut fails = vec![];
    for (rel, text) in &app.contents {
        let d = split_doc(text);
        if keep_shape(Some(text), join_doc(&d), d.crlf) != *text {
            fails.push(rel.clone());
        }
    }
    fails.sort();
    let mut non_utf8: Vec<String> = app.non_utf8.iter().cloned().collect();
    non_utf8.sort();
    let mut conflict_copies: Vec<String> = app.files.keys().filter(|r| conflict_copy_of(r, &app.files, &app.vault)).cloned().collect();
    conflict_copies.sort();
    let mut biggest: Vec<(String, usize)> = app
        .contents
        .iter()
        .map(|(rel, text)| (app.vault.title_from_path(rel).0, split_doc(text).blocks.len()))
        .collect();
    biggest.sort_by(|a, b| b.1.cmp(&a.1));
    biggest.truncate(5);
    let mut most_linked: Vec<(String, usize)> = app.vault.all_pages().into_iter().map(|p| (p.name, p.refs)).collect();
    most_linked.sort_by(|a, b| b.1.cmp(&a.1));
    most_linked.truncate(5);
    let pics = app.picture_check_at(now);
    Ok(CheckReport {
        pictures: pics.pictures,
        unused_pictures: pics.unused,
        unused_pictures_bytes: pics.bytes,
        pictures_unreadable: pics.unreadable,
        pictures_recent: pics.recent,
        missing_pictures: app.missing_pictures(),
        alias_clashes: alias_clashes(&app.vault.all_pages()),
        files: app.files.len(),
        pages: app.vault.page_count(),
        load_ms,
        roundtrip_failures: fails,
        duplicates: app.vault.duplicates(),
        non_utf8,
        conflict_copies,
        biggest,
        most_linked,
    })
}

#[cfg(test)]
mod tests {
    use super::{b64_decode, b64_decode_max, copy_stems, read_at_most};

    /// Review: a file's data was decoded (and a picture read whole) before its size was checked.
    #[test]
    fn base64_is_measured_before_it_is_decoded() {
        // normal: padding, whitespace and data: URLs as before
        assert_eq!(b64_decode("aGk=").unwrap(), b"hi");
        assert_eq!(b64_decode("data:text/plain;base64,aGVs\nbG8=").unwrap(), b"hello");
        assert_eq!(b64_decode("").unwrap(), b"");
        assert!(b64_decode("a*b").is_err());
        // at the limit, and one byte past it (counted from the letters, padding or not)
        assert_eq!(b64_decode_max("AAAA", 3).unwrap().len(), 3);
        assert_eq!(b64_decode_max("AAAAAA==", 4).unwrap().len(), 4);
        assert!(b64_decode_max("AAAAAA==", 3).unwrap_err().contains("over"));
        assert!(b64_decode_max("AAAAAAA", 4).is_err(), "3 letters past a group are 2 more bytes");
        assert_eq!(b64_decode_max("AAAAAAA", 5).unwrap().len(), 5);
        assert!(b64_decode_max("A A\nA\rA====", 3).is_ok(), "spaces and = aren't counted");
        // the app's own limit: one byte over 25 MB is refused with the usual words
        let over = "A".repeat((super::MAX_ASSET_BYTES + 1).div_ceil(3) * 4);
        assert_eq!(b64_decode(&over).unwrap_err(), "That file is over 25 MB; pick a smaller one.");
        let at = "A".repeat(super::MAX_ASSET_BYTES / 3 * 4);
        assert_eq!(b64_decode(&at).unwrap().len(), super::MAX_ASSET_BYTES / 3 * 3);
    }

    #[test]
    fn a_file_is_read_only_up_to_its_limit() {
        let dir = std::env::temp_dir().join(format!("thinky-read-at-most-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let p = dir.join("f.bin");
        std::fs::write(&p, vec![7u8; 10]).unwrap();
        assert_eq!(read_at_most(&p, 10).unwrap().unwrap().len(), 10);
        assert_eq!(read_at_most(&p, 11).unwrap().unwrap().len(), 10);
        assert_eq!(read_at_most(&p, 9).unwrap().unwrap_err(), 10);
        assert_eq!(read_at_most(&p, 0).unwrap().unwrap_err(), 10);
        std::fs::write(&p, b"").unwrap();
        assert_eq!(read_at_most(&p, 0).unwrap().unwrap(), b"");
        assert!(read_at_most(&dir.join("missing"), 5).is_err());
        std::fs::remove_dir_all(&dir).ok();
    }

    /// Review claim 9b: the conflict marks were found in `to_lowercase()` of the name and cut from
    /// the name itself; a capital İ (2 bytes) lowers to 3, Kelvin's K (3) to 1, so the cut fell in
    /// the wrong place or inside a character (a panic).
    #[test]
    fn conflict_copy_names_with_any_letters() {
        assert_eq!(copy_stems("pages/İstanbul İzmir (conflict 2026-11-08).md"), vec!["pages/İstanbul İzmir"]);
        assert_eq!(copy_stems("pages/\u{212A}\u{65E5} (conflict 2026-11-08).md"), vec!["pages/\u{212A}\u{65E5}"]);
        assert_eq!(copy_stems("pages/İİİİx (1).md"), vec!["pages/İİİİx"]);
        assert_eq!(copy_stems("pages/aİ (conflict x).md"), vec!["pages/aİ"]);
        assert_eq!(copy_stems("pages/ẞig ẞ.sync-conflict-20261108.md")[0], "pages/ẞig ẞ", "the likeliest first");
        assert_eq!(copy_stems("pages/Ünïcödé (Conflict 2026).md"), vec!["pages/Ünïcödé"], "the mark in any capitals");
        assert_eq!(copy_stems("pages/A (CONFLICT).md"), vec!["pages/A"]);
        // the usual ones still work, and plain pages are no copies
        assert_eq!(copy_stems("Daily/2026_11_07 (conflict 2026-11-09-07-19-54).md"), vec!["Daily/2026_11_07"]);
        assert_eq!(copy_stems("pages/Same (1).md"), vec!["pages/Same"]);
        assert!(copy_stems("pages/İstanbul.md").is_empty());
        assert!(copy_stems("pages/x (a1).md").is_empty());
        assert!(copy_stems("pages/ (conflict).md").is_empty(), "nothing left: no page");
        assert!(copy_stems("pages/x.txt").is_empty());
        // every char boundary is safe, whatever comes before the mark
        for name in ["İ", "\u{212A}", "ß", "ǅ", "ﬃ", "😀", "Σ"] {
            for n in 1..5 {
                let rel = format!("pages/{} (conflict 1).md", name.repeat(n));
                assert_eq!(copy_stems(&rel), vec![format!("pages/{}", name.repeat(n))], "{rel}");
            }
        }
    }
}
