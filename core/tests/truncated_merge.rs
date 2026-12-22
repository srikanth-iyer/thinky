//! Review claim 2 ("dropped notes", Nov 22, 2026): a page file cut short on disk by another program
//! (a sync app caught mid-write) at the moment the app saves. The merge can't tell a file cut after a
//! note from notes deleted on another device, so the page as it was goes to logseq/bak first; a file
//! cut in the middle of a line is a clash. Before the fix, notes 3-5 were gone with no copy anywhere.
//! A test program of its own: the data folder (safety copies) is set once per program.
use outline_core::app::{set_data_dir, App, SaveReq};
use std::path::{Path, PathBuf};

fn setup(tag: &str) -> PathBuf {
    static BASE: std::sync::OnceLock<PathBuf> = std::sync::OnceLock::new();
    let base = BASE.get_or_init(|| {
        let b = std::env::temp_dir().join(format!("outline_trunc_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&b);
        b
    });
    set_data_dir(base.join("data"));
    let v = base.join(tag);
    let _ = std::fs::remove_dir_all(&v);
    for d in ["pages", "journals", "logseq", "assets"] {
        std::fs::create_dir_all(v.join(d)).unwrap();
    }
    v
}

fn put(v: &Path, rel: &str, text: &str) {
    std::fs::write(v.join(rel), text).unwrap();
}

/// The copies in logseq/bak (the page's backups, listed by History).
fn bak_copies(v: &Path) -> Vec<String> {
    all_files(&v.join("logseq").join("bak")).into_iter().map(|(_, t)| t).collect()
}

/// Every file under `dir` (recursive) and its text, lossily.
fn all_files(dir: &Path) -> Vec<(PathBuf, String)> {
    let mut out = vec![];
    let Ok(rd) = std::fs::read_dir(dir) else { return out };
    for e in rd.flatten() {
        let p = e.path();
        if p.is_dir() {
            out.extend(all_files(&p));
        } else {
            out.push((p.clone(), String::from_utf8_lossy(&std::fs::read(&p).unwrap()).into_owned()));
        }
    }
    out
}

const FULL: &str = "- note one\n- note two\n- note three\n- note four\n- note five\n";
const REL: &str = "pages/Note.md";

/// Open, read the page, then `disk` replaces the file (cut short), optionally taken in by a rescan
/// first, then the app saves an edit to note 1. Returns (ok, conflict, file after, any kept copy
/// holding "note five").
fn run(tag: &str, disk: &str, rescan_first: bool) -> (bool, bool, String, Vec<PathBuf>) {
    let v = setup(tag);
    put(&v, REL, FULL);
    let mut app = App::open(&v).unwrap();
    let pv = app.page("Note", None);
    let (hash, base) = (pv.hash.clone(), pv.doc.clone());
    let mut mine = base.clone();
    mine.blocks[0].text = "note one, edited here".into();
    put(&v, REL, disk); // the half-written file
    if rescan_first {
        app.rescan();
    }
    let r = app
        .save(SaveReq { name: "Note".into(), doc: mine, base_hash: hash, force: false, path: Some(REL.into()), base: Some(base) })
        .unwrap();
    app.persist(); // index cache and any safety copy of replaced texts
    let after = std::fs::read_to_string(v.join(REL)).unwrap();
    let mut kept: Vec<PathBuf> = all_files(&v.join("logseq")).into_iter().filter(|(_, t)| t.contains("note five")).map(|(p, _)| p).collect();
    // the device-local safety copies too (only used when the notes folder can't be written)
    kept.extend(all_files(&std::env::temp_dir().join(format!("outline_trunc_{}", std::process::id())).join("data")).into_iter().filter(|(_, t)| t.contains("note five")).map(|(p, _)| p));
    println!("--- {tag}\nok={} conflict={}\nsaved file:\n{after}kept copies holding note five: {kept:?}", r.ok, r.conflict);
    (r.ok, r.conflict, after, kept)
}

#[test]
fn cut_at_a_note_boundary_keeps_a_copy_in_bak() {
    // saved like a deletion made elsewhere (it can't be told apart), but the full page is kept
    let (ok, conflict, after, kept) = run("boundary", "- note one\n- note two\n", false);
    assert!(ok && !conflict, "saved without a clash");
    assert_eq!(after, "- note one, edited here\n- note two\n");
    assert!(kept.iter().any(|p| p.to_string_lossy().contains("bak")), "a logseq/bak copy holds note five: {kept:?}");
}

#[test]
fn the_bak_copy_is_the_page_as_it_was() {
    let (_, _, _, _) = run("exact", "- note one\n- note two\n", false);
    let base = std::env::temp_dir().join(format!("outline_trunc_{}", std::process::id())).join("exact");
    assert_eq!(bak_copies(&base), vec![FULL.to_string()], "one copy, the exact bytes last read");
}

#[test]
fn cut_mid_line_is_a_clash() {
    let (ok, conflict, after, _) = run("midline", "- note one\n- note two\n- note th", false);
    assert!(!ok && conflict, "a file cut off in the middle of a line is never merged");
    assert_eq!(after, "- note one\n- note two\n- note th", "the file is left as it is");
}

#[test]
fn cut_short_taken_in_by_a_rescan_first() {
    // the file watcher saw the cut file before the save: still a copy in logseq/bak
    let (ok, conflict, after, kept) = run("rescan", "- note one\n- note two\n", true);
    assert!(ok && !conflict);
    assert_eq!(after, "- note one, edited here\n- note two\n");
    assert!(kept.iter().any(|p| p.to_string_lossy().contains("bak")), "{kept:?}");
}

#[test]
fn cut_to_empty_is_a_clash() {
    let (ok, conflict, after, _) = run("empty", "", false);
    assert!(!ok && conflict, "an empty file vs an edit is a clash");
    assert_eq!(after, "");
}

#[test]
fn edit_in_the_cut_tail_is_a_clash() {
    let v = setup("tailedit");
    put(&v, REL, FULL);
    let mut app = App::open(&v).unwrap();
    let pv = app.page("Note", None);
    let mut mine = pv.doc.clone();
    mine.blocks[4].text = "note five, edited here".into();
    put(&v, REL, "- note one\n- note two\n");
    let r = app.save(SaveReq { name: "Note".into(), doc: mine, base_hash: pv.hash, force: false, path: Some(REL.into()), base: Some(pv.doc) }).unwrap();
    assert!(!r.ok && r.conflict);
}

#[test]
fn a_merge_that_removes_nothing_keeps_no_copy() {
    // the usual case (a note added elsewhere) stays quiet: no clutter in logseq/bak; one edited there keeps
    // a copy (Dec 22: a file cut short can look like that: "note five" gone, one new note in its place)
    for (tag, disk, copies) in [("added", "- note one\n- note two\n- note three\n- note four\n- note five\n- note six\n", 0), ("edited", "- note one\n- note two\n- note three\n- note four\n- note five, phone\n", 1)] {
        let (ok, conflict, _, _) = run(tag, disk, false);
        assert!(ok && !conflict, "{tag}: merged");
        let base = std::env::temp_dir().join(format!("outline_trunc_{}", std::process::id())).join(tag);
        assert_eq!(bak_copies(&base).len(), copies, "{tag}");
    }
}

#[test]
fn removed_on_my_side_only_keeps_no_copy() {
    // this device deleted note 5 and the other side added one: nothing the other side removed
    let v = setup("minedel");
    put(&v, REL, FULL);
    let mut app = App::open(&v).unwrap();
    let pv = app.page("Note", None);
    let mut mine = pv.doc.clone();
    mine.blocks.pop();
    put(&v, REL, "- note zero\n- note one\n- note two\n- note three\n- note four\n- note five\n");
    let r = app.save(SaveReq { name: "Note".into(), doc: mine, base_hash: pv.hash, force: false, path: Some(REL.into()), base: Some(pv.doc) }).unwrap();
    assert!(r.ok && !r.conflict);
    assert_eq!(std::fs::read_to_string(v.join(REL)).unwrap(), "- note zero\n- note one\n- note two\n- note three\n- note four\n");
    assert!(bak_copies(&v).is_empty());
}

#[test]
fn an_edit_elsewhere_plus_a_cut_tail_still_keeps_a_copy() {
    // the other version changed note 2 and lost notes 4-5: more notes gone than new ones
    let (ok, conflict, after, kept) = run("editcut", "- note one\n- note two, phone\n- note three\n", false);
    assert!(ok && !conflict);
    assert_eq!(after, "- note one, edited here\n- note two, phone\n- note three\n");
    assert!(kept.iter().any(|p| p.to_string_lossy().contains("bak")), "{kept:?}");
}

/// Like `run`, for a page whose file is `full` (Logseq writes no line break at the end).
fn run_with(tag: &str, full: &str, disk: &str) -> (bool, bool, String, usize) {
    let v = setup(tag);
    put(&v, REL, full);
    let mut app = App::open(&v).unwrap();
    let pv = app.page("Note", None);
    let mut mine = pv.doc.clone();
    mine.blocks[0].text = "note one, edited here".into();
    put(&v, REL, disk);
    let r = app.save(SaveReq { name: "Note".into(), doc: mine, base_hash: pv.hash, force: false, path: Some(REL.into()), base: Some(pv.doc) }).unwrap();
    (r.ok, r.conflict, std::fs::read_to_string(v.join(REL)).unwrap(), bak_copies(&v).len())
}

#[test]
fn the_last_note_deleted_elsewhere_in_a_file_with_no_final_line_break_merges() {
    // a real deletion, not a cut: merged as before (no clash), with a copy of the page as it was
    let (ok, conflict, after, copies) = run_with("nolf", "- note one\n- note two\n- note three", "- note one\n- note two");
    assert!(ok && !conflict, "merged, not a clash");
    assert_eq!(after, "- note one, edited here\n- note two");
    assert_eq!(copies, 1);
    // (Dec 22: when the file did end with a line break and lost it with its last notes, it may be cut
    // off: asked about, not merged. Nothing is lost either way, and an unneeded question is rare.)
    let (ok, conflict, _, _) = run_with("lf", "- note one\n- note two\n- note three\n", "- note one\n- note two");
    assert!(!ok && conflict);
}

#[test]
fn a_copy_that_cant_be_made_never_stops_the_save() {
    // logseq/bak can't be made (a file stands in its place): the merge is still saved
    let v = setup("nobak");
    put(&v, REL, FULL);
    std::fs::write(v.join("logseq").join("bak"), "not a folder").unwrap();
    let mut app = App::open(&v).unwrap();
    let pv = app.page("Note", None);
    let mut mine = pv.doc.clone();
    mine.blocks[0].text = "note one, edited here".into();
    put(&v, REL, "- note one\n- note two\n");
    let r = app.save(SaveReq { name: "Note".into(), doc: mine, base_hash: pv.hash, force: false, path: Some(REL.into()), base: Some(pv.doc) }).unwrap();
    assert!(r.ok && !r.conflict);
    assert_eq!(std::fs::read_to_string(v.join(REL)).unwrap(), "- note one, edited here\n- note two\n");
}

/// The page `full` is open and its note `at` edited here while its file becomes `cut`; taken in by a
/// rescan first, or not. The save's answer, with the clash screen's parts for it.
fn save_over(tag: &str, full: &str, at: usize, cut: &str, rescan: bool) -> (outline_core::app::SaveRes, outline_core::app::Clash, PathBuf) {
    let v = setup(tag);
    put(&v, REL, full);
    let mut app = App::open(&v).unwrap();
    let pv = app.page("Note", None);
    let mut mine = pv.doc.clone();
    mine.blocks[at].text += ", edited here";
    put(&v, REL, cut);
    if rescan {
        app.rescan();
    }
    let r = app.save(SaveReq { name: "Note".into(), doc: mine.clone(), base_hash: pv.hash.clone(), force: false, path: Some(REL.into()), base: Some(pv.doc.clone()) }).unwrap();
    let c = app.clash("Note", &mine, &pv.doc, &pv.hash, Some(REL)).unwrap();
    (r, c, v)
}

/// Dec 22: a file cut off in the middle of a line, of the version last read or of a newer one, is never
/// merged, and what it lacks is a choice on the clash screen even where only the file differs. Before,
/// the clash screen found nothing to choose and saved the cut-off page, and a newer version cut off
/// was merged at once.
#[test]
fn what_a_cut_off_file_lacks_is_never_taken_as_deleted() {
    use outline_core::merge::Part;
    for (tag, full, cut, lacks) in [
        ("cut-same", FULL, "- note one\n- note two\n- note th", "note three"),
        ("cut-crlf", "- note one\r\n- note two\r\n- note three\r\n- note four\r\n", "- note one\r\n- note two\r\n- note th", "note three"),
        ("cut-newer", FULL, "- note one\n- note two\n- note three, phone\n- note fo", "note four"),
        ("cut-newer-crlf", "- note one\r\n- note two\r\n- note three\r\n- note four\r\n- note five", "- note one\r\n- note two\r\n- new, phone\r\n- note th", "note three"),
        ("cut-under", "- note one\n- note two\n\t- note three\n\t  more of it\n- note four\n", "- note one\n- note two\n\t- note three\n\t  mor", "note three\nmore of it"),
        ("cut-dash", "- note one\n- note two\n- note three\n", "- note one\n- note two\n-", "note three"),
        ("cut-to-nothing", FULL, "", "note three"),
        ("cut-in-break", "- note one\r\n- note two\r\n- note three\r\n", "- note one\r\n- note two\r", "note three"),
        ("cut-edited", FULL, "- note one\n- note two, and the pho", "note three"),
        ("cut-added", FULL, "- note one\n- note two\n- something new from the ph", "note three"),
        ("cut-line-end", FULL, "- note one\n- note two", "note three"),
        ("cut-empty-later", "- a\n- buy milk\n- eggs\n- \n", "- a\n-", "buy milk"),
        ("cut-same-later", "- a\n- call mum again\n- b\n- call mum", "- a\n- call mum", "call mum again"),
        ("cut-last", "- note one\n- note two\n- note three", "- note one\n- note two\n- note", "note three"),
    ] {
        for rescan in [false, true] {
            let (r, c, v) = save_over(tag, full, 0, cut, rescan);
            assert!(!r.ok && r.conflict && r.unsettled, "{tag}: tried again later");
            assert_eq!(std::fs::read_to_string(v.join(REL)).unwrap(), cut, "{tag}: the file is left alone");
            assert!(c.cut, "{tag}");
            let parts = c.parts.unwrap();
            let Some(Part::Clash { mine, .. }) = parts.last() else { panic!("{tag}: nothing to choose: {parts:?}") };
            assert!(mine.iter().any(|b| b.text == lacks), "{tag}: {mine:?}");
        }
    }
}

#[test]
fn a_file_cut_off_in_its_page_properties_is_a_choice() {
    let (r, c, _) = save_over("cut-props", "tags:: garden, kitchen\n\n- note one\n- note two\n", 0, "tags:: garden, ki", false);
    assert!(r.conflict && r.unsettled && c.cut);
    let p = c.preamble.expect("the page properties are a choice");
    assert_eq!((p[1].trim(), p[2].trim()), ("tags:: garden, kitchen", "tags:: garden, ki"));
}

#[test]
fn once_the_file_is_whole_the_same_edit_is_merged() {
    // what the editor does: the same save again once the sync app has written the rest
    let v = setup("whole");
    put(&v, REL, FULL);
    let mut app = App::open(&v).unwrap();
    let pv = app.page("Note", None);
    let mut mine = pv.doc.clone();
    mine.blocks[0].text = "note one, edited here".into();
    let save = |app: &mut App| app.save(SaveReq { name: "Note".into(), doc: mine.clone(), base_hash: pv.hash.clone(), force: false, path: Some(REL.into()), base: Some(pv.doc.clone()) }).unwrap();
    put(&v, REL, "- note one\n- note two\n- note three, phone\n- note fo");
    assert!(save(&mut app).unsettled);
    put(&v, REL, "- note one\n- note two\n- note three, phone\n- note four\n- note five\n");
    let r = save(&mut app);
    assert!(r.ok && !r.conflict && !r.unsettled);
    assert_eq!(std::fs::read_to_string(v.join(REL)).unwrap(), "- note one, edited here\n- note two\n- note three, phone\n- note four\n- note five\n");
}

#[test]
fn ordinary_changes_in_a_file_with_no_final_line_break_still_merge() {
    // Logseq's files end so: none of these is a file cut off part way
    let full = "- note one\n- note two\n- note three\n- note four";
    for (tag, theirs) in [
        ("a note added", "- note one\n- note two\n- note three\n- note four\n- note five"),
        ("an empty note added", "- note one\n- note two\n- note three\n- note four\n- "),
        ("the last note edited", "- note one\n- note two\n- note three\n- note 4"),
        ("notes deleted", "- note one\n- note two"),
        ("the last note longer", "- note one\n- note two\n- note three\n- note four, and more"),
        ("one edited, one deleted", "- note one\n- note two\n- note 3"),
        ("a note added, starting like another", "- note one\n- note two\n- note three\n- note four\n- note"),
    ] {
        let (r, _, v) = save_over("ordinary", full, 0, theirs, false);
        assert!(r.ok && !r.unsettled, "{tag}");
        assert_eq!(std::fs::read_to_string(v.join(REL)).unwrap(), theirs.replacen("note one", "note one, edited here", 1), "{tag}");
    }
}

#[test]
fn a_real_clash_is_asked_at_once() {
    let (r, c, _) = save_over("real", FULL, 1, "- note one\n- note two, phone\n- note three\n- note four\n- note five\n", false);
    assert!(r.conflict && !r.unsettled && !c.cut);
}

#[test]
fn whatever_a_file_cut_anywhere_lacks_is_asked_about_or_kept() {
    // a newer version (a note edited, one added) cut at every byte, in a file with and without a line
    // break at its end: written over only as a merge that lost nothing, or with the page as it was in bak
    for (tag, end) in [("every-lf", "\n"), ("every-nolf", "")] {
        let full = format!("- note one\n- stays\n- note two\n- note three\n- note four{end}");
        let newer = format!("- note one\n- stays\n- note two, and the phone\n- new from the phone\n- note three\n- note four{end}");
        for k in 1..newer.len() {
            let cut = &newer[..k];
            let (r, _, v) = save_over(tag, &full, 0, cut, false);
            let after = std::fs::read_to_string(v.join(REL)).unwrap();
            if !r.ok {
                assert_eq!(after, cut, "left alone");
                continue;
            }
            let lost = ["note three", "note four"].iter().any(|n| !after.lines().any(|l| l == format!("- {n}")));
            assert!(!lost || end.is_empty() || cut.ends_with('\n'), "a cut inside a line was merged: {cut:?}");
            assert!(!lost || bak_copies(&v).contains(&full), "{cut:?} -> {after:?}");
        }
    }
}

#[test]
fn a_page_deleted_elsewhere_isnt_called_cut_off() {
    let v = setup("deleted");
    put(&v, REL, FULL);
    let mut app = App::open(&v).unwrap();
    let pv = app.page("Note", None);
    let mut mine = pv.doc.clone();
    mine.blocks[0].text += ", edited here";
    std::fs::remove_file(v.join(REL)).unwrap();
    let r = app.save(SaveReq { name: "Note".into(), doc: mine.clone(), base_hash: pv.hash.clone(), force: false, path: Some(REL.into()), base: Some(pv.doc.clone()) }).unwrap();
    assert!(r.conflict && !r.unsettled);
    assert!(!app.clash("Note", &mine, &pv.doc, &pv.hash, Some(REL)).unwrap().cut);
}

#[test]
fn a_cut_at_a_line_end_that_looks_like_an_edit_keeps_a_copy() {
    // as many new notes as the file lacks, or a last note without its later lines
    for (tag, full, cut) in [
        ("added-then-cut", "- note one\n- note two\n", "- note one\n- added on the phone\n"),
        ("empty-last", "- note one\n- eggs\n- ", "- note one\n- new\n- "),
        ("empty-last-lf", "- note one\n- x\n- eggs\n- \n", "- note one\n- x\n- new\n- \n"),
        ("props", "tags:: x\nk:: v\n- note one\n", "tags:: x\n- note one\n"),
        ("starts-alike", "- note one\n- two\n- call\n", "- note one\n- two\n- call mum\n"),
        ("alike-elsewhere", "- note one\n- list\n\t- milk\n- milk\n", "- note one\n- new\n- list\n\t- milk\n"),
        ("lines-cut", "- note one\n- TODO pay\n  SCHEDULED: <2026-12-24 Thu>\n  the details\n", "- note one\n- TODO pay\n"),
    ] {
        let (r, _, v) = save_over(tag, full, 0, cut, false);
        assert!(r.ok && bak_copies(&v).contains(&full.to_string()), "{tag}: {:?}", bak_copies(&v));
    }
}

#[test]
fn a_file_that_never_ended_with_a_line_break_isnt_said_to_have_lost_it() {
    // its last note edited and saved here, then deleted elsewhere: merged, also after a rescan
    let v = setup("never-lf");
    put(&v, REL, "- note one\n- note two\n- note three");
    let mut app = App::open(&v).unwrap();
    let pv = app.page("Note", None);
    let mut sent = pv.doc.clone();
    sent.blocks[2].text += ", saved here";
    let r = app.save(SaveReq { name: "Note".into(), doc: sent.clone(), base_hash: pv.hash, force: false, path: Some(REL.into()), base: Some(pv.doc) }).unwrap();
    assert!(r.ok);
    let mut mine = sent.clone();
    mine.blocks[0].text += ", edited here";
    put(&v, REL, "- note one\n- note two");
    app.rescan();
    assert!(app.save(SaveReq { name: "Note".into(), doc: mine, base_hash: r.hash, force: false, path: Some(REL.into()), base: Some(sent) }).unwrap().ok);
}

#[test]
fn the_same_copy_is_kept_once() {
    // a page that is merged again and again from the same version (its file changing at every try)
    let v = setup("once");
    put(&v, REL, FULL);
    let mut app = App::open(&v).unwrap();
    let pv = app.page("Note", None);
    let mut mine = pv.doc.clone();
    mine.blocks[0].text += ", edited here";
    let (file, mut k) = (v.join(REL), 0);
    outline_core::app::set_write_hook(Some(Box::new(move |p| {
        if p == file {
            k += 1;
            std::fs::write(p, format!("- note one\n- note two, phone {k}\n- note three\n- note four\n- note five\n")).unwrap();
        }
    })));
    put(&v, REL, "- note one\n- note two, phone\n- note three\n- note four\n- note five\n");
    for _ in 0..2 {
        assert!(app.save(SaveReq { name: "Note".into(), doc: mine.clone(), base_hash: pv.hash.clone(), force: false, path: Some(REL.into()), base: Some(pv.doc.clone()) }).unwrap().unsettled);
    }
    outline_core::app::set_write_hook(None);
    assert_eq!(bak_copies(&v), vec![FULL.to_string()]);
}
