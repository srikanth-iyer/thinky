//! thinky's own folder (Build 64, he asked Dec 12): a new notes folder keeps the app's settings,
//! backups and bin in the hidden folder `.thinky`, not in one named after Logseq. An older notes
//! folder that has `logseq/` keeps using it, nothing moves; renaming `.thinky` to `logseq` is all
//! Logseq needs, and the app follows the rename.
use outline_core::app::{config_rel, is_vault, own_dir, set_cache_dir, App};
use outline_core::start::start_notes;
use serde_json::json;
use std::path::{Path, PathBuf};

fn tmp(tag: &str) -> PathBuf {
    let v = std::env::temp_dir().join(format!("outline_own_{tag}_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&v);
    std::fs::create_dir_all(&v).unwrap();
    v
}
fn cache() {
    set_cache_dir(std::env::temp_dir().join(format!("outline_own_cache_{}", std::process::id())));
}
fn put(v: &Path, rel: &str, text: &str) {
    let p = v.join(rel);
    std::fs::create_dir_all(p.parent().unwrap()).unwrap();
    std::fs::write(p, text).unwrap();
}
fn get(v: &Path, rel: &str) -> String {
    std::fs::read_to_string(v.join(rel)).unwrap_or_default()
}

#[test]
fn a_new_folder_keeps_everything_in_dot_thinky() {
    cache();
    let v = tmp("new");
    start_notes(&v, Some((2026, 12, 12)), false).unwrap();
    assert_eq!(own_dir(&v), ".thinky");
    assert_eq!(config_rel(&v), ".thinky/config.edn");
    assert!(is_vault(&v));
    let mut app = App::open(&v).unwrap();
    assert_eq!(app.summary().own, ".thinky");
    // settings written by the app land in .thinky
    put(&v, "pages/A.md", "- a\n");
    app.rescan();
    app.set_favorite("A", true).unwrap();
    assert!(get(&v, ".thinky/config.edn").contains("\"A\""), "{}", get(&v, ".thinky/config.edn"));
    app.set_folder_setting("other", json!(true)).unwrap();
    assert!(v.join(".thinky/thinky.json").is_file());
    // the bin is .thinky/.recycle
    app.delete_pages(&["A".to_string()]).unwrap();
    assert!(std::fs::read_dir(v.join(".thinky/.recycle")).unwrap().flatten().any(|e| e.file_name().to_string_lossy().ends_with(".md")));
    assert!(!v.join("logseq").exists(), "nothing named after Logseq is made");
}

#[test]
fn an_older_folder_keeps_using_logseq() {
    cache();
    let v = tmp("old");
    put(&v, "logseq/config.edn", "{:favorites []}\n");
    put(&v, "pages/B.md", "- b\n");
    assert_eq!(own_dir(&v), "logseq");
    let mut app = App::open(&v).unwrap();
    assert_eq!(app.summary().own, "logseq");
    app.set_favorite("B", true).unwrap();
    assert!(get(&v, "logseq/config.edn").contains("\"B\""));
    assert!(!v.join(".thinky").join("config.edn").exists(), "nothing moves");
}

#[test]
fn with_both_folders_dot_thinky_wins_and_logseq_is_left_alone() {
    cache();
    let v = tmp("both");
    put(&v, ".thinky/config.edn", "{:favorites []}\n");
    put(&v, "logseq/config.edn", ";; Logseq's own\n{:favorites [\"x\"]}\n");
    put(&v, "pages/C.md", "- c\n");
    assert_eq!(own_dir(&v), ".thinky");
    let mut app = App::open(&v).unwrap();
    app.set_favorite("C", true).unwrap();
    assert!(get(&v, ".thinky/config.edn").contains("\"C\""));
    assert_eq!(get(&v, "logseq/config.edn"), ";; Logseq's own\n{:favorites [\"x\"]}\n");
}

#[test]
fn a_stray_dot_thinky_without_settings_does_not_take_over() {
    // a half-synced folder: only a safety copy arrived in .thinky, the settings are still in logseq/
    let v = tmp("stray");
    put(&v, "logseq/config.edn", "{}\n");
    std::fs::create_dir_all(v.join(".thinky/.safety-x")).unwrap();
    assert_eq!(own_dir(&v), "logseq");
}

#[test]
fn renaming_dot_thinky_to_logseq_is_followed() {
    cache();
    let v = tmp("rename");
    start_notes(&v, Some((2026, 12, 12)), false).unwrap();
    std::fs::rename(v.join(".thinky"), v.join("logseq")).unwrap();
    assert_eq!(own_dir(&v), "logseq");
    assert!(is_vault(&v));
    let mut app = App::open(&v).unwrap();
    put(&v, "pages/D.md", "- d\n");
    app.rescan();
    app.set_favorite("D", true).unwrap();
    assert!(get(&v, "logseq/config.edn").contains("\"D\""));
    assert!(!v.join(".thinky").exists());
}

#[test]
fn history_lists_backups_from_both_folders() {
    cache();
    let v = tmp("hist");
    put(&v, ".thinky/config.edn", "{}\n");
    put(&v, "pages/E.md", "- now\n");
    // Logseq's own backup (logseq/bak) and thinky's (.thinky/bak), each with a different text
    put(&v, "logseq/bak/pages/E/2026_12_01_10_00_00.Desktop.md", "- from Logseq\n");
    put(&v, ".thinky/bak/pages/E/2026_12_02_10_00_00.md", "- from thinky\n");
    let app = App::open(&v).unwrap();
    let ids: Vec<String> = app.history(None, "E", None).unwrap().into_iter().map(|h| h.id).collect();
    assert!(ids.iter().any(|i| i.starts_with("bak:logseq/")), "{ids:?}");
    assert!(ids.iter().any(|i| i.starts_with("bak:") && !i.starts_with("bak:logseq/")), "{ids:?}");
    // each can be opened by its id
    for id in &ids {
        app.history_version(None, "E", None, id).unwrap();
    }
}
