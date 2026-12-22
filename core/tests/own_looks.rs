//! Looks of his own: colours files in the notes folder (app/own_looks.rs).
use outline_core::app::App;
use std::fs;
use std::path::PathBuf;

fn folder(name: &str, own: &str) -> PathBuf {
    let d = std::env::temp_dir().join(format!("thinky-own-looks-{}-{name}", std::process::id()));
    let _ = fs::remove_dir_all(&d);
    fs::create_dir_all(d.join("pages")).unwrap();
    fs::create_dir_all(d.join(own)).unwrap();
    fs::write(d.join(own).join("config.edn"), "{}").unwrap();
    d
}

#[test]
fn colours_files_are_listed_with_limits() {
    let d = folder("list", ".thinky");
    let app = App::open(&d).unwrap();
    assert!(app.own_looks().unwrap().is_empty(), "no looks folder: none");
    assert!(!d.join(".thinky/looks").exists(), "and looking makes none");
    let l = d.join(".thinky/looks");
    fs::create_dir_all(l.join("folder.txt")).unwrap();
    fs::write(l.join("b.TXT"), "\u{feff}name: B").unwrap();
    fs::write(l.join("a.txt"), "name: A").unwrap();
    fs::write(l.join("notes.md"), "- not one").unwrap();
    fs::write(l.join(".hidden.txt"), "name: no").unwrap();
    fs::write(l.join("big.txt"), "x".repeat(8 * 1024 + 1)).unwrap();
    fs::write(l.join("bytes.txt"), [0xff, 0xfe, 0x00]).unwrap();
    let got: Vec<(String, String)> = app.own_looks().unwrap().into_iter().map(|x| (x.file, x.text)).collect();
    assert_eq!(got, [("a.txt".into(), "name: A".into()), ("b.TXT".into(), "name: B".into())]);
    assert!(app.own_look_file("a.txt").unwrap().is_file());
    for bad in ["../config.edn", "big.txt", "notes.md", "gone.txt", ""] {
        assert!(app.own_look_file(bad).is_err(), "{bad}");
    }
    let _ = fs::remove_dir_all(&d);
    assert!(app.own_looks().is_err(), "the notes folder itself away: not the same as no looks");
}

#[test]
fn a_new_one_never_takes_anothers_place() {
    // (an older notes folder: thinky's own folder there is "logseq")
    let d = folder("new", "logseq");
    let app = App::open(&d).unwrap();
    assert_eq!(app.new_own_look("name: One").unwrap(), "my-colours.txt");
    assert_eq!(app.new_own_look("name: Two").unwrap(), "my-colours-2.txt");
    assert_eq!(fs::read_to_string(d.join("logseq/looks/my-colours.txt")).unwrap(), "name: One");
    assert!(!d.join(".thinky").exists());
    assert!(app.new_own_look(&"x".repeat(9000)).is_err());
    for n in 3..=12 {
        app.new_own_look(&format!("name: {n}")).unwrap();
    }
    assert!(app.new_own_look("name: 13").is_err(), "12 at most");
    assert_eq!(app.own_looks().unwrap().len(), 12);
    let _ = fs::remove_dir_all(&d);
}

#[cfg(unix)]
#[test]
fn never_through_a_link() {
    let d = folder("link", ".thinky");
    let out = folder("outside", ".thinky");
    fs::write(out.join("pages/secret.txt"), "name: secret").unwrap();
    let app = App::open(&d).unwrap();
    std::os::unix::fs::symlink(out.join("pages"), d.join(".thinky/looks")).unwrap();
    assert!(app.own_looks().is_err());
    assert!(app.new_own_look("name: x").is_err());
    fs::remove_file(d.join(".thinky/looks")).unwrap();
    fs::create_dir(d.join(".thinky/looks")).unwrap();
    std::os::unix::fs::symlink(out.join("pages/secret.txt"), d.join(".thinky/looks/a.txt")).unwrap();
    assert!(app.own_looks().unwrap().is_empty());
    let _ = fs::remove_dir_all(&d);
    let _ = fs::remove_dir_all(&out);
}
