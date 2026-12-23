//! Backups (Build 37, he asked Nov 6): optional, off unless turned on in Settings, laptop only. Two kinds:
//! - **Snapshot folder**: a dated zip of the notes folder in a folder he picks (outside the notes
//!   folder), keeping the last few. Files are stored as they are (no compression: pictures and PDFs
//!   are already compressed, and it keeps this small and fast); a zip any computer opens.
//! - **GitHub** (or any git repository): the notes folder copied into a separate folder that is a git
//!   repository, then a snapshot ("commit") and an upload ("push") with the `git` program, as his own
//!   weekly script does. Every earlier snapshot stays in the repository's history.
//!
//! Either way a backup is made only when something changed since the last one, never from a folder
//! that doesn't look like the notes folder (so an empty or half-synced folder can't look like
//! "everything was deleted"), and it says when an unusual number of files vanished.
//! A missing file can be looked for in the backups and put back (`find_in_backup`,
//! `restore_from_backup`), never over a file that is there.
//! What is left out: git's own folder, Logseq's backups (.thinky/bak), the bin (.thinky/.recycle),
//! the safety copies (.thinky/.safety-<device>, up to 100 MB each), Drive's temporary upload folder,
//! Windows' desktop.ini and temporary files.

use super::App;
use serde::Serialize;
use std::collections::BTreeMap;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};

/// What a backup did, for the app to say.
#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct BackupReport {
    /// "saved", "nochange" or "failed"
    pub status: String,
    /// Words to show.
    pub message: String,
    /// Files new or changed since the last backup, and files gone since then.
    pub changed: usize,
    pub deleted: usize,
    /// Many files vanished since the last backup (they are still in the earlier backups).
    pub warning: Option<String>,
    /// The zip written (snapshot folder) or the commit (git), if any.
    pub made: Option<String>,
    /// The git backup is only on this computer: the upload didn't go through (tried again next time).
    #[serde(default)]
    pub not_uploaded: bool,
}

/// More than this many files gone since the last backup (or a tenth of them) gets a warning.
const MANY_GONE: usize = 20;
const STATE: &str = "thinky-backups.json";
const PREFIX: &str = "thinky-backup-";

fn skip_dir(rel: &str) -> bool {
    let low = rel.to_ascii_lowercase();
    let name = low.rsplit('/').next().unwrap_or(&low);
    name == ".git" || name == ".tmp.driveupload" || ["logseq/", ".thinky/"].iter().any(|d| low.strip_prefix(d).is_some_and(|r| r == "bak" || r == ".recycle" || r.starts_with(".safety-")))
}
/// A name git treats as its own (any case; Windows' trailing dots/spaces and 8.3 `GIT~1`; macOS's
/// ignorable characters): `.git` (a gitfile there makes git use another repository, with its config),
/// `.gitmodules`, `.gitattributes`, `.gitignore`. Never copied into, or removed from, the backup repo.
pub fn git_special(name: &str) -> bool {
    let low: String = name.chars().filter(|c| !matches!(*c as u32, 0x200C..=0x200F | 0x202A..=0x202E | 0x206A..=0x206F | 0xFEFF)).collect::<String>().to_lowercase();
    let t = low.trim_end_matches(['.', ' ']);
    // Windows' short name for ".git…" is "GIT~1", "GIT~2"…
    let short = t.strip_prefix("git~").is_some_and(|n| !n.is_empty() && n.chars().all(|c| c.is_ascii_digit()));
    matches!(t, ".git" | ".gitmodules" | ".gitattributes" | ".gitignore") || short
}
/// The files for the git backup: `backup_files` without any path that has a part named like git's own
/// (`git_special`), file or folder, at any depth. (Zip backups keep them: a zip runs nothing.)
fn git_files(files: BTreeMap<String, (PathBuf, u64, u64)>) -> BTreeMap<String, (PathBuf, u64, u64)> {
    files.into_iter().filter(|(rel, _)| !rel.split('/').any(git_special)).collect()
}
fn skip_file(name: &str) -> bool {
    let low = name.to_ascii_lowercase();
    low == "desktop.ini" || low.ends_with(".tmp") || low.starts_with("~$") || low == ".ds_store" || low == "thumbs.db"
}

/// Every file to back up: vault-relative path ("/" separators) → (full path, size, modified secs).
pub fn backup_files(root: &Path) -> BTreeMap<String, (PathBuf, u64, u64)> {
    let mut out = BTreeMap::new();
    let mut stack = vec![(root.to_path_buf(), String::new())];
    while let Some((dir, rel)) = stack.pop() {
        let Ok(rd) = std::fs::read_dir(&dir) else { continue };
        for e in rd.flatten() {
            let name = e.file_name().to_string_lossy().into_owned();
            let r = if rel.is_empty() { name.clone() } else { format!("{rel}/{name}") };
            let Ok(ft) = e.file_type() else { continue };
            if ft.is_symlink() {
                continue; // (never follow a link out of the folder)
            }
            if ft.is_dir() {
                if !skip_dir(&r) {
                    stack.push((e.path(), r));
                }
            } else if ft.is_file() && !skip_file(&name) {
                let md = e.metadata().ok();
                let size = md.as_ref().map_or(0, |m| m.len());
                let mt = md.and_then(|m| m.modified().ok()).and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map_or(0, |d| d.as_secs());
                out.insert(r, (e.path(), size, mt));
            }
        }
    }
    out
}

/// The notes folder looks like one: a pages or journals folder with notes in it. A folder that
/// doesn't (Drive not running, half synced) is never backed up.
fn looks_like_notes(root: &Path, files: &BTreeMap<String, (PathBuf, u64, u64)>) -> Result<(), String> {
    let notes = files.keys().filter(|k| k.ends_with(".md") || k.ends_with(".org")).count();
    if !root.is_dir() || notes == 0 {
        return Err("The notes folder isn't there or has no notes just now (is it still syncing?), so no backup was made.".into());
    }
    Ok(())
}

/// A folder's real path, also for one not made yet: its nearest folder that is there, made real
/// (links followed; on Windows the `\\?\C:\…` form), with the rest of the path after it. So a backup
/// folder still to be made compares like the notes folder does (the review's medium row: a plain
/// `C:\vault\backups` never "started with" `\\?\C:\vault`).
pub fn real_path(p: &Path) -> PathBuf {
    let mut rest: Vec<&std::ffi::OsStr> = vec![];
    let mut at = p;
    loop {
        if let Ok(c) = std::fs::canonicalize(at) {
            let mut out = c;
            for r in rest.iter().rev() {
                out.push(r);
            }
            return out;
        }
        match (at.parent(), at.file_name()) {
            (Some(parent), Some(name)) => {
                rest.push(name);
                at = parent;
            }
            _ => return p.to_path_buf(),
        }
    }
}

/// Is `inner` the folder `outer` or inside it? Part by part, and in any capitals when `fold_case`
/// (Windows' and macOS's usual disks: `C:\Notes` and `c:\notes` are one folder).
pub fn holds(outer: &Path, inner: &Path, fold_case: bool) -> bool {
    let norm = |p: &Path| -> Vec<String> {
        p.components()
            .filter(|c| !matches!(c, std::path::Component::CurDir))
            .map(|c| {
                let s = c.as_os_str().to_string_lossy().into_owned();
                if fold_case { s.to_lowercase() } else { s }
            })
            .collect()
    };
    let (o, i) = (norm(outer), norm(inner));
    i.len() >= o.len() && i[..o.len()] == o[..]
}

/// The backup folder must be outside the notes folder (and not hold it).
fn check_place(root: &Path, dest: &Path) -> Result<PathBuf, String> {
    if dest.as_os_str().is_empty() {
        return Err("Choose where backups go first.".into());
    }
    if !dest.is_absolute() {
        return Err("The backup folder needs its full path (like C:\\Users\\you\\notes-backups).".into());
    }
    let (r, d) = (real_path(root), real_path(dest));
    let fold = cfg!(any(windows, target_os = "macos"));
    if holds(&r, &d, fold) || holds(&d, &r, fold) {
        return Err("Backups must go in a folder outside your notes folder (a backup inside it would be synced and backed up again).".into());
    }
    Ok(d)
}

/// One number for "what the folder holds now" (paths, sizes and times): equal means nothing changed.
fn fingerprint(files: &BTreeMap<String, (PathBuf, u64, u64)>) -> String {
    let mut h: u64 = 0xcbf2_9ce4_8422_2325;
    for (k, (_, size, mt)) in files {
        for b in k.as_bytes().iter().chain(&size.to_le_bytes()).chain(&mt.to_le_bytes()) {
            h ^= *b as u64;
            h = h.wrapping_mul(0x0100_0000_01b3);
        }
    }
    format!("{h:016x}")
}

fn gone_warning(deleted: usize, before: usize) -> Option<String> {
    (deleted >= MANY_GONE || (before >= 20 && deleted * 10 >= before)).then(|| {
        format!("{deleted} files are gone since the last backup. If you didn't remove them, they are still in the earlier backups.")
    })
}

// ------------------------------------------------------------------ zip (stored, no compression)

fn crc32(data: &[u8], mut crc: u32) -> u32 {
    crc = !crc;
    for &b in data {
        crc ^= b as u32;
        for _ in 0..8 {
            crc = if crc & 1 != 0 { (crc >> 1) ^ 0xEDB8_8320 } else { crc >> 1 };
        }
    }
    !crc
}
fn dos_time(secs: u64) -> (u16, u16) {
    // (days from 1970 → a civil date, as zip wants; UTC)
    let days = (secs / 86_400) as i64;
    let rem = secs % 86_400;
    let (h, m, s) = (rem / 3600, (rem % 3600) / 60, rem % 60);
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let mo = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = if mo <= 2 { y + 1 } else { y };
    let y = y.clamp(1980, 2107);
    let time = ((h as u16) << 11) | ((m as u16) << 5) | ((s / 2) as u16);
    let date = (((y - 1980) as u16) << 9) | ((mo as u16) << 5) | (d as u16);
    (time, date)
}

/// Write `files` into a new zip at `dest` (stored). Up to 4 GB in all (no ZIP64): a bigger folder
/// is refused with a clear reason rather than written wrong (also one that grew past it while being
/// written). Gives the files it couldn't read just then (vanished, held by another program): they
/// aren't in the zip, and the caller doesn't count them as backed up.
pub fn write_zip(dest: &Path, files: &BTreeMap<String, (PathBuf, u64, u64)>) -> Result<Vec<String>, String> {
    let total: u64 = files.values().map(|(_, s, _)| *s).sum();
    if total > 3_900_000_000 || files.len() > 65_000 {
        return Err("The notes folder is too big for a snapshot zip (over 4 GB or 65,000 files). Use the GitHub kind instead.".into());
    }
    let tmp = dest.with_extension("zip.part");
    let mut skipped = vec![];
    let res = (|| -> std::io::Result<()> {
        let mut out = std::io::BufWriter::new(std::fs::File::create(&tmp)?);
        let mut central: Vec<u8> = vec![];
        let mut offset: u64 = 0;
        let mut count = 0u16;
        for (rel, (path, _, mt)) in files {
            let mut data = vec![];
            if std::fs::File::open(path).and_then(|mut f| f.read_to_end(&mut data)).is_err() {
                skipped.push(rel.clone()); // (vanished or can't be read just now: the next backup tries again)
                continue;
            }
            let too_big = || std::io::Error::other("the notes folder grew past 4 GB while it was being backed up");
            if data.len() as u64 > u32::MAX as u64 || offset + 30 + rel.len() as u64 + data.len() as u64 > u32::MAX as u64 {
                return Err(too_big());
            }
            let crc = crc32(&data, 0);
            let (t, d) = dos_time(*mt);
            let name = rel.as_bytes();
            let size = data.len() as u32;
            let mut h = vec![];
            h.extend_from_slice(&0x0403_4b50u32.to_le_bytes());
            h.extend_from_slice(&20u16.to_le_bytes()); // version needed
            h.extend_from_slice(&0x0800u16.to_le_bytes()); // names in UTF-8
            h.extend_from_slice(&0u16.to_le_bytes()); // stored
            h.extend_from_slice(&t.to_le_bytes());
            h.extend_from_slice(&d.to_le_bytes());
            h.extend_from_slice(&crc.to_le_bytes());
            h.extend_from_slice(&size.to_le_bytes());
            h.extend_from_slice(&size.to_le_bytes());
            h.extend_from_slice(&(name.len() as u16).to_le_bytes());
            h.extend_from_slice(&0u16.to_le_bytes());
            h.extend_from_slice(name);
            out.write_all(&h)?;
            out.write_all(&data)?;
            let mut c = vec![];
            c.extend_from_slice(&0x0201_4b50u32.to_le_bytes());
            c.extend_from_slice(&20u16.to_le_bytes()); // made by
            c.extend_from_slice(&20u16.to_le_bytes());
            c.extend_from_slice(&0x0800u16.to_le_bytes());
            c.extend_from_slice(&0u16.to_le_bytes());
            c.extend_from_slice(&t.to_le_bytes());
            c.extend_from_slice(&d.to_le_bytes());
            c.extend_from_slice(&crc.to_le_bytes());
            c.extend_from_slice(&size.to_le_bytes());
            c.extend_from_slice(&size.to_le_bytes());
            c.extend_from_slice(&(name.len() as u16).to_le_bytes());
            c.extend_from_slice(&[0u8; 8]); // extra, comment, disk, internal attributes
            c.extend_from_slice(&0u32.to_le_bytes()); // external attributes
            c.extend_from_slice(&(offset as u32).to_le_bytes());
            c.extend_from_slice(name);
            central.extend_from_slice(&c);
            offset += h.len() as u64 + data.len() as u64;
            count += 1;
        }
        let mut e = vec![];
        e.extend_from_slice(&0x0605_4b50u32.to_le_bytes());
        e.extend_from_slice(&[0u8; 4]);
        e.extend_from_slice(&count.to_le_bytes());
        e.extend_from_slice(&count.to_le_bytes());
        e.extend_from_slice(&(central.len() as u32).to_le_bytes());
        e.extend_from_slice(&(offset as u32).to_le_bytes());
        e.extend_from_slice(&0u16.to_le_bytes());
        out.write_all(&central)?;
        out.write_all(&e)?;
        out.flush()?;
        Ok(())
    })();
    match res.and_then(|_| std::fs::rename(&tmp, dest)) {
        Ok(()) => Ok(skipped),
        Err(e) => {
            let _ = std::fs::remove_file(&tmp);
            Err(format!("Couldn't write the backup ({e})."))
        }
    }
}

/// One file's bytes from one of our zips (stored entries), by its vault-relative path.
pub fn read_from_zip(zip: &Path, want: &str) -> Option<Vec<u8>> {
    zip_files(zip, |name| name == want).pop().map(|(_, b)| b)
}

/// The stored files of one of our zips whose names `keep` says yes to: (name, bytes), in the zip's
/// order. A damaged zip gives what was read before the damage.
pub fn zip_files(zip: &Path, mut keep: impl FnMut(&str) -> bool) -> Vec<(String, Vec<u8>)> {
    let mut out = vec![];
    let _ = zip_walk(zip, &mut keep, &mut out);
    out
}

/// Every number read from the zip is checked against the file before it is used (review claim 8: a
/// damaged or made-up zip never reads past its end, panics, or makes the app set aside gigabytes):
/// the end record must be whole, the list of files and each file's bytes must lie inside the zip.
fn zip_walk(zip: &Path, keep: &mut impl FnMut(&str) -> bool, out: &mut Vec<(String, Vec<u8>)>) -> Option<()> {
    let mut f = std::fs::File::open(zip).ok()?;
    let len = f.metadata().ok()?.len();
    let tail = len.min(66_000);
    f.seek(SeekFrom::Start(len - tail)).ok()?;
    let mut buf = vec![0u8; tail as usize];
    f.read_exact(&mut buf).ok()?;
    // the end record is 22 bytes: the last signature with room for them
    let at = buf.windows(4).enumerate().rev().find(|(i, w)| *w == [0x50, 0x4b, 0x05, 0x06] && i + 22 <= buf.len()).map(|(i, _)| i)?;
    let u16_ = |b: &[u8], i: usize| u16::from_le_bytes([b[i], b[i + 1]]) as usize;
    let u32_ = |b: &[u8], i: usize| u32::from_le_bytes([b[i], b[i + 1], b[i + 2], b[i + 3]]) as u64;
    let (n, cd_size, cd_off) = (u16_(&buf, at + 10), u32_(&buf, at + 12), u32_(&buf, at + 16));
    if cd_off.checked_add(cd_size)? > len {
        return None;
    }
    f.seek(SeekFrom::Start(cd_off)).ok()?;
    let mut cd = vec![0u8; cd_size as usize];
    f.read_exact(&mut cd).ok()?;
    let mut i = 0;
    for _ in 0..n {
        if i + 46 > cd.len() || cd[i..i + 4] != [0x50, 0x4b, 0x01, 0x02] {
            return None;
        }
        let (method, size, name_len, extra, comment, off) = (u16_(&cd, i + 10), u32_(&cd, i + 20), u16_(&cd, i + 28), u16_(&cd, i + 30), u16_(&cd, i + 32), u32_(&cd, i + 42));
        let name = std::str::from_utf8(cd.get(i + 46..i + 46 + name_len)?).ok()?;
        if method == 0 && keep(name) {
            let mut lh = [0u8; 30];
            if off.checked_add(30)? > len {
                return None;
            }
            f.seek(SeekFrom::Start(off)).ok()?;
            f.read_exact(&mut lh).ok()?;
            if lh[..4] != [0x50, 0x4b, 0x03, 0x04] {
                return None;
            }
            let skip = 30 + u16_(&lh, 26) + u16_(&lh, 28);
            if off.checked_add(skip as u64)?.checked_add(size)? > len {
                return None;
            }
            f.seek(SeekFrom::Start(off + skip as u64)).ok()?;
            let mut data = vec![0u8; size as usize];
            f.read_exact(&mut data).ok()?;
            out.push((name.to_string(), data));
        }
        i += 46 + name_len + extra + comment;
    }
    Some(())
}

/// Our zips in a backup folder, newest first.
pub(super) fn our_zips(dest: &Path) -> Vec<PathBuf> {
    let mut v: Vec<PathBuf> = std::fs::read_dir(dest)
        .map(|rd| rd.flatten().map(|e| e.path()).filter(|p| p.file_name().is_some_and(|n| n.to_string_lossy().starts_with(PREFIX) && n.to_string_lossy().ends_with(".zip"))).collect())
        .unwrap_or_default();
    // newest first: by when each was written (a second one in the same minute is "…-2.zip")
    let when = |p: &PathBuf| p.metadata().and_then(|m| m.modified()).ok();
    v.sort_by(|a, b| when(b).cmp(&when(a)).then_with(|| b.cmp(a)));
    v
}

#[derive(serde::Deserialize, Serialize, Default)]
struct State {
    fingerprint: String,
    files: Vec<String>,
}
fn read_state(dest: &Path) -> State {
    std::fs::read_to_string(dest.join(STATE)).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default()
}

/// A snapshot zip, if anything changed since the last one; then only the newest `keep` zips are kept.
pub fn backup_zip(root: &Path, dest: &Path, keep: usize, stamp: &str) -> BackupReport {
    backup_zip_of(root, dest, keep, stamp, backup_files(root))
}

/// `backup_zip` of the files `backup_files` gave (tests pass a list with a file that can't be read).
#[doc(hidden)]
pub fn backup_zip_of(root: &Path, dest: &Path, keep: usize, stamp: &str, files: BTreeMap<String, (PathBuf, u64, u64)>) -> BackupReport {
    let fail = |m: String| BackupReport { status: "failed".into(), message: m, changed: 0, deleted: 0, warning: None, made: None, not_uploaded: false };
    let dest = match check_place(root, dest) {
        Ok(d) => d,
        Err(e) => return fail(e),
    };
    if let Err(e) = looks_like_notes(root, &files) {
        return fail(e);
    }
    if let Err(e) = std::fs::create_dir_all(&dest) {
        return fail(format!("Couldn't make the backup folder ({e})."));
    }
    let st = read_state(&dest);
    let fp = fingerprint(&files);
    if st.fingerprint == fp && !our_zips(&dest).is_empty() {
        return BackupReport { status: "nochange".into(), message: "Nothing changed since the last backup.".into(), changed: 0, deleted: 0, warning: None, made: None, not_uploaded: false };
    }
    let before: std::collections::HashSet<&String> = st.files.iter().collect();
    let deleted = st.files.iter().filter(|f| !files.contains_key(*f)).count();
    let changed = files.keys().filter(|k| !before.contains(k)).count().max(usize::from(!st.fingerprint.is_empty() && st.fingerprint != fp));
    // (the app's local date and time, "2026-11-06-2130": only digits and dashes in a file name)
    let stamp: String = stamp.chars().filter(|c| c.is_ascii_digit() || *c == '-').take(20).collect();
    let stamp = if stamp.is_empty() { fp[..8].to_string() } else { stamp };
    let mut name = format!("{PREFIX}{stamp}.zip");
    let mut k = 2;
    while dest.join(&name).exists() {
        name = format!("{PREFIX}{stamp}-{k}.zip");
        k += 1;
    }
    let zip = dest.join(&name);
    let skipped = match write_zip(&zip, &files) {
        Ok(s) => s,
        Err(e) => return fail(e),
    };
    // what this zip really holds: a file it couldn't read isn't counted as backed up, so the next
    // backup sees a change and tries it again (the review's medium row on write_zip)
    let mut held = files.clone();
    for rel in &skipped {
        held.remove(rel);
    }
    let state = State { fingerprint: fingerprint(&held), files: held.keys().cloned().collect() };
    let _ = std::fs::write(dest.join(STATE), serde_json::to_string(&state).unwrap_or_default());
    for old in our_zips(&dest).into_iter().skip(keep.max(1)) {
        let _ = std::fs::remove_file(old);
    }
    let warning = if st.files.is_empty() { None } else { gone_warning(deleted, st.files.len()) };
    let message = match skipped.len() {
        0 => format!("Backed up to {name}."),
        1 => format!("Backed up to {name}, but {} couldn't be read just now; the next backup tries it again.", skipped[0]),
        k => format!("Backed up to {name}, but {k} files couldn't be read just now; the next backup tries them again."),
    };
    BackupReport { status: "saved".into(), message, changed, deleted, warning, made: Some(name), not_uploaded: false }
}

// ------------------------------------------------------------------ git

/// git for the backup repo only: its own .git named outright (never found by walking up from a folder
/// whose .git went missing), no fsmonitor command, no descending into anything that looks like a
/// submodule.
fn git_cmd(repo: &Path) -> std::process::Command {
    let mut c = std::process::Command::new(git_program());
    c.arg("-C").arg(repo).arg("--git-dir").arg(repo.join(".git")).arg("--work-tree").arg(repo);
    c.args(["-c", "core.fsmonitor=false", "-c", "submodule.recurse=false", "-c", "push.recurseSubmodules=no", "-c", "diff.ignoreSubmodules=all", "-c", "status.submoduleSummary=false"]);
    for v in ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY", "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_CONFIG_PARAMETERS", "GIT_CONFIG_COUNT", "GIT_CEILING_DIRECTORIES"] {
        c.env_remove(v);
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        c.creation_flags(0x0800_0000); // (no console window flashing up)
    }
    c
}

/// The git program to run. On Windows, a bare "git" is looked for first in the folder the app itself
/// runs from: the portable copy run from Downloads would run a git.exe a web page once saved there,
/// as the person, at the next backup, with no click (Ponytail audit finding 7, Nov 23). So on Windows
/// git.exe is found in the PATH folders here and run by its full path, as the shell does for curl and
/// PowerShell; elsewhere the system's own search has no such first folder, and "git" is kept.
fn git_program() -> std::path::PathBuf {
    #[cfg(windows)]
    {
        let path = std::env::var_os("PATH").unwrap_or_default(); // the folders Windows searches
        let app_dir = std::env::current_exe().ok().and_then(|e| e.parent().map(Path::to_path_buf)); // the app's own folder
        if let Some(found) = find_on_path(&path, "git.exe", app_dir.as_deref(), &|p: &Path| p.is_file()) {
            return found; // git.exe by its full path
        }
    }
    std::path::PathBuf::from("git") // elsewhere, or no git.exe found: the plain name (its error says git is missing)
}

/// The first `exe` in the folders of a PATH value, by its full path: only folders written as full
/// paths (a "." or a relative folder would mean wherever the app happens to be), never `skip` (the
/// app's own folder). `is_file` says whether a file is there (a test gives its own).
#[cfg_attr(not(windows), allow(dead_code))] // (only Windows uses it; the tests run it everywhere)
pub(crate) fn find_on_path(path: &std::ffi::OsStr, exe: &str, skip: Option<&Path>, is_file: &dyn Fn(&Path) -> bool) -> Option<std::path::PathBuf> {
    std::env::split_paths(path) // each folder of the PATH value
        .filter(|dir| dir.is_absolute()) // only folders given by their full path
        .filter(|dir| skip.is_none_or(|s| !same_dir(dir, s))) // never the app's own folder
        .map(|dir| dir.join(exe)) // where the program would be in that folder
        .find(|p| is_file(p)) // the first folder that has it
}

/// Are two folders the same? Compared without a trailing slash and, as Windows does, in any capitals.
#[cfg_attr(not(windows), allow(dead_code))] // (only Windows uses it; the tests run it everywhere)
fn same_dir(a: &Path, b: &Path) -> bool {
    let norm = |p: &Path| p.to_string_lossy().trim_end_matches(['/', '\\']).to_lowercase(); // "C:\\X\\" and "c:\\x" alike
    norm(a) == norm(b)
}

pub(super) fn git(repo: &Path, args: &[&str]) -> Result<String, String> {
    let mut c = git_cmd(repo);
    c.args(args);
    let out = c.output().map_err(|e| format!("Couldn't run git ({e}). Is git installed?"))?;
    if out.status.success() {
        Ok(String::from_utf8_lossy(&out.stdout).into_owned())
    } else {
        // (git's reason is its first "fatal:" or "error:" line; the last one is often only advice)
        let err = String::from_utf8_lossy(&out.stderr);
        let mut lines = err.trim().lines();
        let why = lines.clone().find(|l| l.starts_with("fatal:") || l.starts_with("error:")).or(lines.next_back());
        Err(why.unwrap_or("git failed").trim_end_matches('.').to_string())
    }
}

/// The backup repository's own files, never removed by `mirror` (the review's medium row): its
/// `.gitignore`/`.gitattributes`, a README or LICENSE at its top (GitHub offers to make both with a new
/// repository), and GitHub's settings folder `.github/`.
pub fn repo_own(rel: &str) -> bool {
    let low = rel.to_ascii_lowercase();
    low == ".gitignore" || low == ".gitattributes" || low.starts_with(".github/") || (!low.contains('/') && (low.starts_with("readme") || low.starts_with("license")))
}

/// Files with git's own names (`git_special`) that backups before Build 57 copied from the notes folder
/// into the backup repo's subfolders (a `.git` file there points git at another repository and its
/// settings, which can run commands): removed, so they can't act any more. Only files, and only below
/// the repo's top (its own `.git`, `.gitignore` and `.gitattributes` stay); a top-level `.gitmodules`
/// goes too (the backup never has submodules). Symbolic links are never followed.
fn remove_planted(dir: &Path, repo: &Path) {
    let Ok(rd) = std::fs::read_dir(dir) else { return };
    for e in rd.flatten() {
        let Ok(ft) = e.file_type() else { continue };
        let name = e.file_name().to_string_lossy().into_owned();
        let top = dir == repo;
        if ft.is_dir() {
            // (the repo's own .git folder, and any folder git would treat as its own, are left alone)
            if !git_special(&name) {
                remove_planted(&e.path(), repo);
            }
        } else if ft.is_file() && git_special(&name) && (!top || name.eq_ignore_ascii_case(".gitmodules")) {
            let _ = std::fs::remove_file(e.path());
        }
    }
}

/// Is this git folder a copy of the notes, or still empty? A backup makes it match the notes, so in any
/// other folder (another project, picked by mistake) it would take that project's files out. Yes when it
/// holds nothing but its own files (`repo_own`), when thinky has backed up there before (its commit
/// message), when at least half its files are in the notes folder too, or when every one is, or is where a
/// notes folder keeps its own (a copy made some other way, long ago).
/// What its last snapshot holds counts too (a clone made without its files looks empty).
/// shortcut: a repository of nothing but pages/ and assets/ (another Logseq folder's, say) passes the last
/// one (git still has its files); compare words if that ever happens.
fn is_notes_copy(files: &BTreeMap<String, (PathBuf, u64, u64)>, repo: &Path) -> bool {
    let there: std::collections::BTreeSet<String> = git_files(backup_files(repo)).into_keys().chain(in_last_snapshot(repo)).filter(|k| !repo_own(k)).collect();
    let note = |k: &str| {
        let page = ["pages/", "journals/"].iter().any(|d| k.starts_with(d)) && (k.ends_with(".md") || k.ends_with(".org"));
        page || ["assets/", "logseq/", ".thinky/"].iter().any(|d| k.starts_with(d))
    };
    there.iter().filter(|k| files.contains_key(*k)).count() * 2 >= there.len()
        || there.iter().all(|k| files.contains_key(k) || note(k))
        || git(repo, &["log", "-1", "--format=%h", "-E", "--grep=^Backup .*\\([0-9]+ changed, [0-9]+ deleted\\)$"]).is_ok_and(|s| !s.trim().is_empty())
}

/// The files in the repo's last snapshot (none when it has no snapshot yet).
fn in_last_snapshot(repo: &Path) -> Vec<String> {
    git(repo, &["ls-tree", "-r", "-z", "--name-only", "HEAD"]).unwrap_or_default().split('\0').filter(|s| !s.is_empty()).map(str::to_string).collect()
}

/// Files in the repo that git hasn't saved as they are now (never added, or changed since), each with
/// whether it is only waiting for a snapshot (added to git as it is, as a backup does before it saves).
fn unsaved_there(repo: &Path) -> Result<Vec<(String, bool)>, String> {
    let out = git(repo, &["status", "--porcelain", "-z", "--no-renames", "--untracked-files=all", "--ignore-submodules=all"])?;
    Ok(out.split('\0').filter(|l| l.len() > 3 && repo.join(&l[3..]).is_file()).map(|l| (l[3..].to_string(), l.starts_with("A "))).collect())
}

/// Where a backup names the files it is copying in, until git has saved them: one that stops part way (git
/// has no name to sign with, the app is closed) leaves copies git doesn't have, and the next backup goes on
/// with those instead of stopping. By name only: they are saved first, never removed on that word.
fn copying(repo: &Path) -> PathBuf {
    repo.join(".git").join("thinky-copying")
}

/// Make `repo` (but its .git and its own files, `repo_own`) hold exactly the backed-up files: copy new
/// and changed ones, remove ones gone from the notes folder (only files git has saved, `tracked`: any other
/// can't be brought back). A file with the same size and time as
/// its copy is taken as unchanged without reading either (each copy gets its file's time); otherwise
/// both are read and compared. A file that can't be read just now keeps its earlier copy (none is
/// made if there was none) and is named in the second list. Returns how many were copied.
#[doc(hidden)] // (pub for tests)
pub fn mirror(files: &BTreeMap<String, (PathBuf, u64, u64)>, repo: &Path, tracked: &dyn Fn(&str) -> bool) -> Result<(usize, Vec<String>), String> {
    remove_planted(repo, repo);
    let there = git_files(backup_files(repo));
    let mut copied = 0;
    let mut unread = vec![];
    let modified = |p: &Path| std::fs::metadata(p).and_then(|m| m.modified()).ok();
    for (rel, (src, size, _)) in files {
        let dst = repo.join(rel);
        let had = there.get(rel);
        let when = modified(src);
        if had.is_some_and(|(_, s, _)| s == size) && when.is_some() && when == modified(&dst) {
            continue; // (same size and the same time to the nanosecond: unchanged, nothing read)
        }
        let Ok(bytes) = std::fs::read(src) else {
            unread.push(rel.clone());
            continue;
        };
        if had.is_none() || std::fs::read(&dst).ok().as_deref() != Some(&bytes[..]) {
            if let Some(p) = dst.parent() {
                std::fs::create_dir_all(p).map_err(|e| format!("Couldn't copy {rel} ({e})."))?;
            }
            std::fs::write(&dst, &bytes).map_err(|e| format!("Couldn't copy {rel} ({e})."))?;
            copied += 1;
        }
        // the copy takes the file's time, so next time size and time say "unchanged"
        if let (Some(t), Ok(f)) = (when, std::fs::File::options().write(true).open(&dst)) {
            let _ = f.set_modified(t);
        }
    }
    for rel in there.keys() {
        if !files.contains_key(rel) && !repo_own(rel) && tracked(rel) {
            let _ = std::fs::remove_file(repo.join(rel));
        }
    }
    Ok((copied, unread))
}

/// The notes folder into a git repository folder, a commit if anything changed, then a push (also of
/// an earlier commit a failed push left behind).
pub fn backup_git(root: &Path, repo: &Path, push: bool, stamp: &str) -> BackupReport {
    let fail = |m: String| BackupReport { status: "failed".into(), message: m, changed: 0, deleted: 0, warning: None, made: None, not_uploaded: false };
    let repo = match check_place(root, repo) {
        Ok(d) => d,
        Err(e) => return fail(e),
    };
    if !repo.join(".git").exists() {
        return fail(format!("{} isn't a git repository. Clone your backup repository there first (git clone …).", repo.display()));
    }
    let files = git_files(backup_files(root));
    if let Err(e) = looks_like_notes(root, &files) {
        return fail(e);
    }
    if !is_notes_copy(&files, &repo) {
        return fail(format!("{} holds other files, not a copy of your notes. A backup would take them out, so nothing was changed. Choose a folder cloned from a repository made only for these backups.", repo.display()));
    }
    let before = git_files(backup_files(&repo)).len();
    remove_planted(&repo, &repo); // (before git looks through the folder)
    let mut ours: std::collections::HashSet<String> = std::fs::read_to_string(copying(&repo)).unwrap_or_default().split('\0').map(str::to_string).collect();
    let unsaved = match unsaved_there(&repo) {
        Ok(v) => v,
        Err(e) => return fail(format!("git couldn't look through the backup folder ({e}).")),
    };
    // a file of his own dropped in there: he is asked to move it, not left to find it uploaded. (Not what
    // Windows and macOS leave in folders, nor copies an earlier backup made and couldn't save: those are saved now.)
    let left = |rel: &str| skip_file(rel.rsplit('/').next().unwrap_or(rel)) || rel.match_indices('/').any(|(i, _)| skip_dir(&rel[..i]));
    let his: Vec<&String> = unsaved.iter().filter(|(_, waiting)| !waiting).map(|(rel, _)| rel).filter(|rel| !files.contains_key(*rel) && !repo_own(rel) && !ours.contains(*rel) && !left(rel)).collect();
    if let Some(first) = his.first() {
        let more = if his.len() > 1 { format!(" and {} more", his.len() - 1) } else { String::new() };
        return fail(format!("the backup folder holds {first}{more}, which isn't in your notes and which git hasn't saved, so a backup could lose it. Move it out of {}, then back up again.", repo.display()));
    }
    // only what a snapshot holds, as it is now, is taken out; anything else is saved in this one first
    let mut saved: std::collections::HashSet<String> = in_last_snapshot(&repo).into_iter().collect();
    for (rel, _) in &unsaved {
        saved.remove(rel);
    }
    ours.extend(files.keys().cloned());
    let _ = std::fs::write(copying(&repo), ours.into_iter().collect::<Vec<_>>().join("\0"));
    let unread = match mirror(&files, &repo, &|rel| saved.contains(rel)) {
        Ok((_, unread)) => unread,
        Err(e) => return fail(e),
    };
    if let Err(e) = git(&repo, &["add", "-A"]) {
        return fail(format!("git couldn't take the changes ({e})."));
    }
    let status = match git(&repo, &["status", "--porcelain", "--ignore-submodules=all"]) {
        Ok(s) => s,
        Err(e) => return fail(format!("git couldn't list the changes ({e}).")),
    };
    let lines: Vec<&str> = status.lines().filter(|l| !l.trim().is_empty()).collect();
    let deleted = lines.iter().filter(|l| l.starts_with("D ")).count();
    let changed = lines.len() - deleted;
    // the upload; when it fails the report says so as a warning (the app shows those by itself) and as
    // `not_uploaded` (the app tries again sooner than the next backup)
    let origin = push && git(&repo, &["remote", "get-url", "origin"]).is_ok();
    let pushed = |r: BackupReport| -> BackupReport {
        if !origin {
            return if push { BackupReport { message: format!("{} It's only on this computer: the repository has no “origin” to upload to.", r.message), ..r } } else { r };
        }
        match git(&repo, &["push", "-q", "origin", "HEAD"]) {
            Ok(_) => r,
            Err(e) => {
                let said = format!("Your notes are backed up on this computer, but the upload didn't work ({e}).");
                BackupReport { message: format!("{} {said}", r.message), warning: Some([Some(said), r.warning].into_iter().flatten().collect::<Vec<_>>().join(" ")), not_uploaded: true, ..r }
            }
        }
    };
    if lines.is_empty() {
        let _ = std::fs::remove_file(copying(&repo));
        // (snapshots on none of the repository's uploaded branches: also when the very first upload failed)
        let waiting = git(&repo, &["rev-list", "--count", "HEAD", "--not", "--remotes=origin"]).ok().and_then(|s| s.trim().parse::<u32>().ok()).unwrap_or(0);
        let mut r = BackupReport { status: "nochange".into(), message: "Nothing changed since the last backup.".into(), changed: 0, deleted: 0, warning: None, made: None, not_uploaded: false };
        if origin && waiting > 0 {
            r = pushed(r);
            if !r.not_uploaded {
                r.message = format!("Nothing changed; an earlier backup was uploaded ({waiting}).");
            }
        }
        return r;
    }
    let msg = format!("Backup {stamp} ({changed} changed, {deleted} deleted)");
    if let Err(e) = git(&repo, &["commit", "-q", "-m", &msg]) {
        return fail(format!("git couldn't save the snapshot ({e})."));
    }
    let _ = std::fs::remove_file(copying(&repo)); // (git has them now)
    let made = git(&repo, &["rev-parse", "--short", "HEAD"]).ok().map(|s| s.trim().to_string());
    let note = match unread.len() {
        0 => String::new(),
        1 => format!(" {} couldn't be read just now; the next backup tries it again.", unread[0]),
        k => format!(" {k} files couldn't be read just now; the next backup tries them again."),
    };
    let r = BackupReport { status: "saved".into(), message: format!("{msg}.{note}"), changed, deleted, warning: gone_warning(deleted, before), made, not_uploaded: false };
    pushed(r)
}

// ------------------------------------------------------------------ finding a file in the backups

/// Which backup holds this file (vault-relative, e.g. "assets/x.png"): the newest zip's name, or the
/// git commit that last had it. None: in no backup.
pub fn find_in_backup(kind: &str, dest: &Path, rel: &str) -> Option<String> {
    if kind == "git" {
        let rev = git(dest, &["log", "-1", "--format=%h", "--all", "--", rel]).ok()?;
        let rev = rev.trim();
        if rev.is_empty() {
            return None;
        }
        // the commit that removed it doesn't hold it: its parent does
        let has = git(dest, &["cat-file", "-e", &format!("{rev}:{rel}")]).is_ok();
        return Some(if has { rev.to_string() } else { format!("{rev}^") });
    }
    our_zips(dest).into_iter().find(|z| read_from_zip(z, rel).is_some()).and_then(|z| z.file_name().map(|n| n.to_string_lossy().into_owned()))
}

/// "Back up now" for the notes folder at `root`: kind "zip" or "git". It needs only the folder's path,
/// so a shell can take that from the App and run this with the App's lock let go (A2: a backup reads
/// every file and may push to GitHub; saving and the file watcher shouldn't wait for it), as rescan
/// does its reading.
pub fn backup_now_at(root: &Path, kind: &str, dest: &str, keep: usize, push: bool, stamp: &str) -> BackupReport {
    let dest = Path::new(dest.trim());
    if kind == "git" {
        backup_git(root, dest, push, stamp)
    } else {
        backup_zip(root, dest, keep, stamp)
    }
}

impl App {
    /// "Back up now" (Settings → Backups, or the app's weekly check): kind "zip" or "git".
    pub fn backup_now(&self, kind: &str, dest: &str, keep: usize, push: bool, stamp: &str) -> BackupReport {
        backup_now_at(&self.root, kind, dest, keep, push, stamp)
    }

    /// Put a missing file back from the backups (only when it isn't there: never over a file).
    pub fn restore_from_backup(&self, kind: &str, dest: &str, rel: &str) -> Result<String, String> {
        let rel = rel.trim_start_matches('/');
        if rel.is_empty() || rel.split('/').any(|p| p == ".." || p.is_empty()) || rel.contains('\\') || rel.contains(':') {
            return Err("That isn't a file in the notes folder.".into());
        }
        let target = self.root.join(rel);
        if target.exists() {
            return Err(format!("{rel} is there already, so nothing was changed."));
        }
        let dest = Path::new(dest.trim());
        let found = find_in_backup(kind, dest, rel).ok_or_else(|| format!("{rel} isn't in your backups."))?;
        let bytes = if kind == "git" {
            let mut c = git_cmd(dest);
            c.args(["show", &format!("{found}:{rel}")]);
            let out = c.output().map_err(|e| format!("Couldn't run git ({e})."))?;
            if !out.status.success() {
                return Err(format!("git couldn't read {rel} from the backup."));
            }
            out.stdout
        } else {
            read_from_zip(&dest.join(&found), rel).ok_or_else(|| format!("Couldn't read {rel} from {found}."))?
        };
        if let Some(p) = target.parent() {
            std::fs::create_dir_all(p).map_err(|e| e.to_string())?;
        }
        // written as new only (create_new): never over a file that appeared meanwhile
        let mut f = std::fs::OpenOptions::new().write(true).create_new(true).open(&target).map_err(|e| format!("Couldn't put {rel} back ({e})."))?;
        f.write_all(&bytes).map_err(|e| format!("Couldn't put {rel} back ({e})."))?;
        Ok(found)
    }
}

#[cfg(test)]
mod git_path_tests {
    use super::find_on_path;
    use std::path::{Path, PathBuf};

    /// A PATH value of these folders, joined the way this system joins them (";" on Windows, ":" elsewhere).
    fn path_of(dirs: &[&str]) -> std::ffi::OsString {
        std::env::join_paths(dirs).unwrap()
    }

    /// Ponytail audit finding 7: git.exe is found in the PATH folders, by its full path, never in the
    /// app's own folder, a "." or a relative folder.
    #[test]
    fn git_is_found_by_its_full_path_and_never_beside_the_app() {
        let root = std::env::temp_dir().join(format!("outline_gitpath_{}", std::process::id())); // a folder for this test only
        let (app, tools, other) = (root.join("Downloads"), root.join("Git").join("cmd"), root.join("Empty")); // three folders
        for d in [&app, &tools, &other] {
            std::fs::create_dir_all(d).unwrap(); // made on disk
        }
        std::fs::write(app.join("git.exe"), "planted").unwrap(); // a file a web page saved beside the app
        std::fs::write(tools.join("git.exe"), "real").unwrap(); // the installed git
        let is_file = |p: &Path| p.is_file(); // a real look on disk
        let s = |p: &PathBuf| p.to_string_lossy().into_owned(); // a folder as text
        // the app's folder first in the PATH: skipped, the real one is found
        let path = path_of(&[&s(&app), &s(&other), &s(&tools)]);
        assert_eq!(find_on_path(&path, "git.exe", Some(&app), &is_file), Some(tools.join("git.exe")));
        // the app's folder written with a trailing slash and other capitals is still the app's folder
        let odd = format!("{}{}", s(&app).to_uppercase(), std::path::MAIN_SEPARATOR);
        let path = path_of(&[&odd, &s(&tools)]);
        if cfg!(windows) {
            assert_eq!(find_on_path(&path, "git.exe", Some(&app), &is_file), Some(tools.join("git.exe")));
        }
        // "." and relative folders are never searched, even when they'd hold a git.exe
        let path = path_of(&[".", "Downloads", &s(&other)]);
        assert_eq!(find_on_path(&path, "git.exe", None, &|_: &Path| true), Some(other.join("git.exe")));
        // no git anywhere: none found (the caller then names plain "git", whose error says it's missing)
        let path = path_of(&[&s(&other)]);
        assert_eq!(find_on_path(&path, "git.exe", Some(&app), &is_file), None);
        // an empty PATH: none
        assert_eq!(find_on_path(std::ffi::OsStr::new(""), "git.exe", None, &is_file), None);
        let _ = std::fs::remove_dir_all(&root); // tidy up
    }
}
