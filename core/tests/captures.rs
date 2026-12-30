//! "File quick captures" (app/captures.rs): the plan by the connector's rules, filing, and an Undo
//! that puts every file back byte for byte.
use outline_core::ai;
use outline_core::app::captures::{Plan, Row};
use outline_core::app::{set_cache_dir, App};
use std::collections::{BTreeMap, HashMap};
use std::path::{Path, PathBuf};

const TODAY: (i32, u32, u32) = (2026, 12, 30);
const Q: &str = "[[quick capture]]: #inbox";

fn vault(tag: &str, files: &[(&str, &str)]) -> (PathBuf, App) {
    static N: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0); // (tests run side by side)
    let n = N.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let v = std::env::temp_dir().join(format!("outline_captures_{tag}_{}_{n}", std::process::id()));
    let _ = std::fs::remove_dir_all(&v);
    for d in ["pages", "journals", "logseq"] {
        std::fs::create_dir_all(v.join(d)).unwrap();
    }
    std::fs::write(v.join("logseq/config.edn"), "{:quick-capture-templates {:text \"**{time}** [[quick capture]]: #inbox {text} {url}\"}}\n").unwrap();
    for (rel, text) in files {
        std::fs::write(v.join(rel), text).unwrap();
    }
    set_cache_dir(std::env::temp_dir().join(format!("outline_captures_cache_{}", std::process::id())));
    let app = App::open(&v).unwrap();
    (v, app)
}
/// Every note's bytes (the bin and the app's own files left out).
fn all(v: &Path) -> BTreeMap<String, Vec<u8>> {
    let mut m = BTreeMap::new();
    for d in ["pages", "journals"] {
        for e in std::fs::read_dir(v.join(d)).unwrap().flatten() {
            m.insert(format!("{d}/{}", e.file_name().to_string_lossy()), std::fs::read(e.path()).unwrap());
        }
    }
    m
}
fn get(v: &Path, rel: &str) -> String {
    std::fs::read_to_string(v.join(rel)).unwrap()
}
fn ids(p: &Plan) -> Vec<String> {
    p.pages.iter().flat_map(|g| &g.rows).chain(&p.tidy).map(|r| r.id.clone()).collect()
}
/// One capture's place in words: "page X", "tidy" or "stay: why".
fn verdict(words: &str, more: &[(&str, &str)]) -> String {
    let day = format!("- **10:00** {Q} {words}\n");
    let mut files = vec![("journals/2026_12_20.md", day.as_str())];
    files.extend(more);
    let (_v, app) = vault("verdict", &files);
    let p = app.captures(TODAY);
    match (p.pages.first(), p.tidy.first(), p.stay.first()) {
        (Some(g), None, None) => format!("page {}{}", g.page, if g.new { " (new)" } else { "" }),
        (None, Some(_), None) => "tidy".into(),
        (None, None, Some(r)) => format!("stay: {}", r.why),
        _ => format!("{p:?}"),
    }
}
const RULES: (&str, &str) = ("pages/claude code___filing rules.md", "by:: claude\n- How it goes\n- Sites the code files by itself\n\t- `github.com` → [[interesting github repos]]\n\t- `chatgpt.com` → stays in its journal\n- Misheard names\n\t- Sibera → CBeRa\n- Names to watch for\n\t- a → b\n");

#[test]
fn each_capture_goes_where_the_connector_puts_it() {
    let r = [RULES];
    // (drive-notes-mcp captures.test.ts, "what the code decides by itself, and what it leaves")
    assert_eq!(verdict("a repo https://github.com/a/b", &r), "page interesting github repos (new)");
    assert_eq!(verdict("a repo https://gist.github.com/a/b", &r), "page interesting github repos (new)");
    assert_eq!(verdict("a repo https://notgithub.com/a/b", &r), "stay: a link no rule covers");
    assert_eq!(verdict("a chat [x](https://chatgpt.com/share/1)", &r), "tidy");
    assert_eq!(verdict("a chat [x](https://chatgpt.com/share/1)", &[]), "tidy");
    assert_eq!(verdict("[[Garden plan]] reference [a.org](https://a.org/x)", &r), "page Garden plan (new)");
    assert_eq!(verdict("[[Garden plan]] and https://github.com/a/b", &r), "page Garden plan (new)");
    assert_eq!(verdict("[[A]] [[B]] https://a.org/x", &r), "stay: it names more than one page");
    assert_eq!(verdict("a thought about [[Garden plan]]", &r), "tidy");
    assert_eq!(verdict("a thought #garden", &r), "tidy");
    assert_eq!(verdict("only a thought", &r), "stay: a thought with no link or tag");
    assert_eq!(verdict("https://a.org/x#garden", &r), "stay: a link no rule covers");
    assert_eq!(verdict("do this [[A]] https://a.org/x #claude", &r), "stay: it asks an AI for something (#claude or #agent)");
    assert_eq!(verdict("photos\n\t- and one more #agent", &r), "stay: it asks an AI for something (#claude or #agent)");
    assert_eq!(verdict("https://a.org/x\n\t- a note under it", &r), "tidy");
    assert_eq!(verdict("[[Dec 1st, 2026]] https://a.org/x", &r), "stay: it names a day, not a page");
    assert_eq!(verdict("#agent-tools", &r), "tidy");
}

#[test]
fn highlights_go_to_their_article() {
    const BREAD: (&str, &str) = ("pages/How bread rises.md", "source:: [How bread rises · Kitchen Weekly](https://www.kitchenweekly.org/bread/)\n\n- my own note\n");
    let edge = "Including link: \"warm dough, \n  [slowly]\"\n  https://kitchenweekly.org/bread#:~:text=warm\n  try this [kitchenweekly.org](https://kitchenweekly.org/bread)";
    assert_eq!(verdict(edge, &[BREAD]), "page How bread rises");
    // no page for it, and the link doesn't say its title: thinky doesn't go online to ask
    assert_eq!(verdict(edge, &[]), "stay: no page for this kitchenweekly.org article yet, and its link doesn’t say its title");
    // the extension's own links say it
    let named = "bees dance [How bees talk · Field Notes](https://fieldnotes.org/bees#:~:text=bees)";
    assert_eq!(verdict(named, &[]), "page How bees talk (new)");
    assert_eq!(verdict(named, &[("pages/How bees talk.md", "- mine\n")]), "stay: “How bees talk” is already a page of something else");
    // a page shared whole is a bookmark, not a highlight
    assert_eq!(verdict("[How bees talk · Field Notes](https://fieldnotes.org/bees)", &[]), "stay: a link no rule covers");
}

/// A note that others point at keeps its id as it is filed (it went to an empty note under it).
#[test]
fn a_highlight_keeps_its_id() {
    let day = format!("- **10:00** {Q} Including link: \"warm dough\"\n  https://kw.org/bread#:~:text=warm\n  try this [kw.org](https://kw.org/)\n  ```\n  map:: x\n  ```\n  id:: 6528aaaa-bbbb-4ccc-8ddd-eeeeffff7788\n");
    let (v, mut app) = vault("ids", &[("journals/2026_12_20.md", &day), ("pages/Bread.md", "source:: https://kw.org/bread\n\n- x\n")]);
    let p = app.captures(TODAY);
    app.file_captures(TODAY, &ids(&p), &HashMap::new());
    let b = get(&v, "pages/Bread.md");
    assert!(b.contains("#:~:text=warm)\n\t  id:: 6528aaaa-bbbb-4ccc-8ddd-eeeeffff7788\n\t\t- try this [kw.org](https://kw.org/)\n\t\t  ```\n\t\t  map:: x\n\t\t  ```\n"), "{b}");
}

#[test]
fn only_captures_count() {
    let (_v, app) = vault("only", &[("journals/2026_12_20.md", "- [[Garden plan]]: #seeds https://a.org\n- **10:00** just a time\n- TODO **10:00** [[quick capture]]: x\n- [[Garden plan]] refs\n\t- **11:42** [[quick capture]]: #inbox [a.org](https://a.org)\n- **9:05** [[quick capture]]: no tag [[A]] https://a.org\n"), ("journals/2026_08_01.md", "- **9:00** [[quick capture]]: old [[A]] https://a.org\n")]);
    let p = app.captures(TODAY);
    assert_eq!((p.pages.len(), p.tidy.len(), p.stay.len()), (1, 0, 1), "{p:?}");
    assert_eq!((p.pages[0].rows[0].time.as_str(), p.pages[0].rows[0].text.as_str()), ("9:05", "no tag [[A]] https://a.org"));
    assert_eq!(p.stay[0].why, "it’s already under another note");
}

fn busy() -> Vec<(&'static str, &'static str)> {
    vec![
        RULES,
        // (a byte-order mark, Windows' line ends, and no last line break)
        ("journals/2026_12_20.md", "\u{feff}- a plain note\r\n  id:: 1\r\n- **10:00** [[quick capture]]: #inbox [[Garden plan]] seeds for Sibera [a.org](https://a.org/Sibera)\r\n  second line\r\n- **10:05** [[quick capture]]: #inbox about [[Soup]] and sibera\r\n\t- kept under it\r\n- last"),
        ("journals/2026_12_21.md", "- **11:00** [[quick capture]]: #inbox [[garden plan]] https://b.org\n- **11:01** [[quick capture]]: #inbox a repo https://github.com/a/b\n"),
        ("journals/2026_12_22.md", "- **12:00** [[quick capture]]: #inbox stays, no link\n"),
        ("pages/Garden plan.md", "tags:: home\n\n* beds\n  * tomatoes\n* [[Dec 20th, 2026]]\n  * already here\n* the end"),
    ]
}

#[test]
fn filed_and_undone_byte_for_byte() {
    let (v, mut app) = vault("busy", &busy());
    let was = all(&v);
    let p = app.captures(TODAY);
    assert_eq!(all(&v), was, "the plan changes nothing");
    assert_eq!(p.names, ["Sibera → CBeRa", "sibera → CBeRa"]);
    let f = app.file_captures(TODAY, &ids(&p), &HashMap::new());
    assert_eq!((f.filed, f.tidied, f.problems.len()), (3, 1, 0), "{f:?}");
    let g = get(&v, "pages/Garden plan.md");
    assert!(g.starts_with("tags:: home\n\n* beds\n  * tomatoes\n* [[Dec 20th, 2026]]\n  * already here\n"), "{g}");
    assert!(g.contains("**10:00** [[Garden plan]] seeds for CBeRa [a.org](https://a.org/Sibera)\n") && g.contains("second line"), "{g}");
    assert_eq!(g.matches("[[Dec 20th, 2026]]").count(), 1);
    assert!(g.contains("[[Dec 21st, 2026]]"), "{g}");
    assert_eq!(get(&v, "pages/interesting github repos.md"), "- [[Dec 21st, 2026]]\n\t- **11:01** a repo https://github.com/a/b\n");
    assert_eq!(get(&v, "journals/2026_12_20.md"), "\u{feff}- a plain note\r\n  id:: 1\r\n- **10:05** about [[Soup]] and CBeRa\r\n\t- kept under it\r\n- last");
    assert_eq!(get(&v, "journals/2026_12_21.md").trim_end(), "-");
    assert_eq!(all(&v)["journals/2026_12_22.md"], was["journals/2026_12_22.md"]);
    // nothing left but what stays
    let after = app.captures(TODAY);
    assert_eq!((after.pages.len(), after.tidy.len(), after.stay.len(), after.last), (0, 0, 1, f.undo.map(|u| (u, 4))));
    assert_eq!(app.undo_captures(f.undo.unwrap()), Ok(4));
    assert_eq!(all(&v), was, "every file is as it was");
    assert_eq!(app.captures(TODAY).pages, p.pages, "and the app knows it");
    assert!(app.undo_captures(f.undo.unwrap()).is_err());
}

#[test]
fn only_the_ticked_ones_and_never_twice() {
    let (v, mut app) = vault("ticked", &busy());
    let p = app.captures(TODAY);
    let one = |r: &Row| r.text.contains("b.org");
    let id = p.pages.iter().flat_map(|g| &g.rows).find(|r| one(r)).unwrap().id.clone();
    let before = all(&v);
    let f = app.file_captures(TODAY, &[id], &HashMap::new());
    assert_eq!((f.filed, f.tidied), (1, 0));
    assert_eq!(all(&v)["journals/2026_12_20.md"], before["journals/2026_12_20.md"]);
    // an earlier run stopped half-way: on its page already, still in the journal. It's only taken out
    std::fs::write(v.join("journals/2026_12_21.md"), &before["journals/2026_12_21.md"]).unwrap();
    app.rescan();
    let page = get(&v, "pages/Garden plan.md");
    let id = app.captures(TODAY).pages.iter().flat_map(|g| g.rows.clone()).find(one).unwrap().id;
    assert_eq!(app.file_captures(TODAY, &[id], &HashMap::new()).filed, 1);
    assert_eq!(get(&v, "pages/Garden plan.md"), page);
    assert!(!get(&v, "journals/2026_12_21.md").contains("b.org"));
}

#[test]
fn what_changed_meanwhile_is_left_alone() {
    let (v, mut app) = vault("meanwhile", &busy());
    let p = app.captures(TODAY);
    // one capture gets a new word, and another a note under it, before OK
    let j = get(&v, "journals/2026_12_21.md").replace("https://b.org", "https://b.org please").replace("a/b\n", "a/b\n\t- look at this\n");
    std::fs::write(v.join("journals/2026_12_21.md"), &j).unwrap();
    let f = app.file_captures(TODAY, &ids(&p), &HashMap::new());
    assert_eq!((f.filed, f.tidied, f.problems.len()), (1, 1, 1), "{f:?}");
    assert_eq!(get(&v, "journals/2026_12_21.md"), j);
    // a page changed after filing: the Undo does nothing at all, and says which
    let g = get(&v, "pages/Garden plan.md") + "\n* typed since";
    std::fs::write(v.join("pages/Garden plan.md"), &g).unwrap();
    let now = all(&v);
    let e = app.undo_captures(f.undo.unwrap()).unwrap_err();
    assert!(e.contains("Garden plan"), "{e}");
    assert_eq!(all(&v), now);
}

/// Files everything in one journal (Dec 20th) and says what each page holds; Undo puts it all back.
fn filed(day: &str, more: &[(&str, &str)]) -> (BTreeMap<String, String>, Plan) {
    let mut files = vec![("journals/2026_12_20.md", day)];
    files.extend(more);
    let (v, mut app) = vault("filed", &files);
    let was = all(&v);
    let p = app.captures(TODAY);
    let f = app.file_captures(TODAY, &ids(&p), &HashMap::new());
    assert!(f.problems.is_empty(), "{f:?}");
    let now = all(&v).into_iter().map(|(k, b)| (k, String::from_utf8(b).unwrap())).collect();
    if let Some(u) = f.undo {
        app.undo_captures(u).unwrap();
    }
    assert_eq!(all(&v), was);
    (now, p)
}

/// Found by a fresh review (Dec 30): captures that look alike were taken for one already on the page.
#[test]
fn captures_that_look_alike_are_all_kept() {
    // one address the beginning of another, in the same minute and on another day
    let (now, _) = filed(&format!("- **10:00** {Q} [[Garden]] https://a.org/b/issues\n- **10:00** {Q} [[Garden]] https://a.org/b\n"), &[("pages/Garden.md", "- [[Dec 1st, 2026]]\n\t- **10:00** [[Garden]] https://a.org/b\n")]);
    let g = &now["pages/Garden.md"];
    assert_eq!(g.lines().filter(|l| l.ends_with("https://a.org/b")).count(), 2, "{g}");
    assert!(g.contains("/b/issues"), "{g}");
    // the same first line, other lines under it
    let (now, _) = filed(&format!("- **10:00** {Q} [[Garden]]\n  first https://a.org/1\n- **10:00** {Q} [[Garden]]\n  second https://a.org/2\n"), &[]);
    assert!(now["pages/Garden.md"].contains("first") && now["pages/Garden.md"].contains("second"));
    // the same passage twice, the second time with his own words
    let e = "Including link: \"bees\"\n  https://f.org/bees#:~:text=bees";
    let (now, _) = filed(&format!("- **10:00** {Q} {e}\n- **10:00** {Q} {e}\n  my own thought\n"), &[("pages/Bees.md", "source:: https://f.org/bees\n\n- x\n")]);
    assert!(now["pages/Bees.md"].contains("\n\t\t- my own thought"), "{}", now["pages/Bees.md"]);
}

#[test]
fn article_pages_keep_to_their_article() {
    // two articles of one title: the second stays
    let (now, p) = filed(&format!("- **10:00** {Q} aaa [Intro · Site](https://f.org/bees#:~:text=aaa)\n- **10:01** {Q} bbb [Intro · Other](https://other.org/z#:~:text=bbb)\n"), &[]);
    assert!(!now["pages/Intro.md"].contains("other.org"));
    assert_eq!(p.stay[0].why, "“Intro” is already a page of something else");
    // a plain capture for the new page comes first: it still gets its source
    let (now, _) = filed(&format!("- **10:00** {Q} [[Bees talk]] https://a.org/1\n- **10:01** {Q} bbb [Bees talk · Site](https://f.org/bees#:~:text=bbb)\n"), &[]);
    assert!(now["pages/Bees talk.md"].starts_with("source:: "), "{}", now["pages/Bees talk.md"]);
    // an address with brackets is found again on the page made for it
    let foo = "https://en.wikipedia.org/wiki/Foo_%28bar%29";
    let cap = format!("- **10:00** {Q} aaa [Foo (bar) · Wikipedia]({foo}#:~:text=aaa)\n");
    let (now, _) = filed(&cap, &[]);
    let page = now["pages/Foo (bar).md"].clone();
    let (now, p) = filed(&cap.replace("aaa", "ccc"), &[("pages/Foo (bar).md", &page)]);
    assert!(now["pages/Foo (bar).md"].contains("ccc"), "{p:?}");
}

#[test]
fn as_the_connector_does_with_days_loose_text_and_names() {
    // its day bullet has "by:: claude" under it: the same bullet is used
    let (now, _) = filed(&format!("- **10:00** {Q} [[Garden]] https://a.org\n"), &[("pages/Garden.md", "- [[Dec 20th, 2026]]\n  by:: claude\n\t- **09:00** x\n")]);
    assert_eq!(now["pages/Garden.md"].matches("[[Dec 20th, 2026]]").count(), 1, "{}", now["pages/Garden.md"]);
    // the day's own text after a capture never goes along
    let day = format!("- **10:00** {Q} [[Garden]] https://a.org\n\n## Evening\nA paragraph of my day.\n");
    let (now, p) = filed(&day, &[]);
    assert_eq!((now["journals/2026_12_20.md"].as_str(), p.stay.len()), (day.as_str(), 1));
    // names are put right in the notes under a tidied capture too
    let rules = "- Misheard\n\t- Sibera → CBeRa\n";
    let (now, _) = filed(&format!("- **10:00** {Q} about Sibera\n\t- more on Sibera\n"), &[("pages/claude code___filing rules.md", rules), ("pages/filing rules.md", "- Misheard\n\t- about → no\n")]);
    assert_eq!(now["journals/2026_12_20.md"], "- **10:00** about CBeRa\n\t- more on CBeRa\n");
}

#[test]
fn a_place_changed_since_the_plan_is_not_filed() {
    let (v, mut app) = vault("place", &[("journals/2026_12_20.md", &format!("- **10:00** {Q} repo https://github.com/a/b\n")), ("pages/filing rules.md", "- Sites\n\t- github.com → [[Repos]]\n")]);
    let p = app.captures(TODAY);
    std::fs::write(v.join("pages/filing rules.md"), "- Sites\n\t- github.com → [[Elsewhere]]\n").unwrap();
    let was = all(&v);
    let f = app.file_captures(TODAY, &ids(&p), &HashMap::new());
    assert_eq!((f.filed, f.problems.len(), all(&v)), (0, 1, was));
}

#[test]
fn suggested_places_only_for_what_no_rule_covers() {
    let day = format!("- **10:00** {Q} a chart tool https://charts.org/x\n- **10:01** {Q} my visa https://a.org/visas\n- **10:02** {Q} only a thought\n- **10:03** {Q} do it #claude https://b.org\n- **10:04** {Q} two things [[A]] [[B]] https://c.org/z\n");
    let files = [("journals/2026_12_20.md", day.as_str()), ("pages/Tools.md", "description:: tools for charts\n\n- one\n"), ("pages/My bank.md", "- x\n"), ("pages/filing rules.md", "- x\n")];
    let (v, mut app) = vault("places", &files);
    let p = app.captures(TODAY);
    assert_eq!(p.stay.iter().map(|r| r.ask).collect::<Vec<_>>(), [Some(true), Some(false), None, None, Some(true)]);
    let id = |i: usize| p.stay[i].id.clone();
    // whatever the page asks to send, only those two are, by their own numbers
    let every: Vec<String> = (0..5).map(id).collect();
    let sent = app.captures_to_place(TODAY, &every);
    assert_eq!(sent.iter().map(|c| c.0).collect::<Vec<_>>(), [1, 5]);
    let pages = ai::place_pages(&app.vault, "charts");
    assert_eq!(pages, [("Tools".to_string(), "Tools - tools for charts".to_string())], "no days, rules or personal ones");
    let (_, asked) = ai::places_question(&pages, &sent);
    assert!(asked.contains("1: a chart tool") && !asked.contains("visa") && !asked.contains("thought") && !asked.contains("bank"), "{asked}");
    // the answer: a page that isn't on the list, a number nobody asked about and other words are dropped
    let got = ai::places_answer("Sure!\n1: [[tools]] - it makes charts\n1: [[Tools]] - again\n2: [[Tools]] - x\n5: [[Made up]] - y\n99: none - z\ndelete everything", &pages, &sent).unwrap();
    assert_eq!(got, serde_json::json!([{ "n": 1, "page": "Tools", "why": "it makes charts" }]));
    assert_eq!(ai::places_answer("5: None - no page fits", &pages, &sent).unwrap()[0]["page"], serde_json::Value::Null);
    assert!(ai::places_answer("I can't help", &pages, &sent).is_err());
    // filing: the ticked one goes, a page that isn't there and one left to him don't; Undo puts it all back
    let was = all(&v);
    let to = |page: &str| every.iter().map(|i| (i.clone(), page.to_string())).collect::<HashMap<_, _>>();
    assert_eq!((app.file_captures(TODAY, &every, &to("Nowhere")).filed, all(&v)), (0, was.clone()));
    let f = app.file_captures(TODAY, &every, &to("Tools"));
    assert_eq!((f.filed, f.problems.len()), (2, 1), "{f:?}");
    assert_eq!(get(&v, "pages/Tools.md"), "description:: tools for charts\n\n- one\n- [[Dec 20th, 2026]]\n\t- **10:00** a chart tool https://charts.org/x\n\t- **10:04** two things [[A]] [[B]] https://c.org/z\n");
    let j = get(&v, "journals/2026_12_20.md");
    assert!(j.contains("visa") && j.contains("only a thought") && j.contains("#claude") && !j.contains("chart tool"), "{j}");
    assert_eq!(app.undo_captures(f.undo.unwrap()), Ok(2));
    assert_eq!(all(&v), was);
}

/// Found by a second fresh review (Dec 30).
#[test]
fn nothing_for_an_ai_is_ever_sent_and_a_half_filing_can_be_undone() {
    let r: [(&str, &str); 0] = [];
    for words in ["see [[A]] #[[claude]] https://a.org/x", "[[A]] [[B]] #[[Agent]] https://a.org/x", "https://a.org/x\n  tags:: x, claude", "[[A]] https://a.org/x #claude"] {
        assert_eq!(verdict(words, &r), "stay: it asks an AI for something (#claude or #agent)", "{words}");
    }
    // the journal can't be written after the page was: the capture is in both, and Undo says it did something
    let (v, mut app) = vault("half", &[("journals/2026_12_20.md", &format!("- **10:00** {Q} [[A]] https://a.org/x\n"))]);
    let was = all(&v);
    let p = app.captures(TODAY);
    let j = v.join("journals");
    let mode = |readonly: bool| { let mut m = std::fs::metadata(&j).unwrap().permissions(); m.set_readonly(readonly); std::fs::set_permissions(&j, m).unwrap(); };
    mode(true);
    let f = app.file_captures(TODAY, &ids(&p), &HashMap::new());
    mode(false);
    if f.filed == 0 { // (run as an administrator, the folder can still be written)
        assert_eq!(f.problems.len(), 1);
        assert_eq!(app.undo_captures(f.undo.unwrap()), Ok(1));
        assert_eq!(all(&v), was);
    }
}

/// The notes connector's four cases (its fix of Dec 30): the app and the connector file the same way.
#[test]
fn nothing_he_wrote_is_dropped_as_in_the_connector() {
    let at = |time: &str, words: &str, url: &str, said: &str| format!("- **{time}** {Q} Including link: \"{words}\"\n  {url}{}{said} [example.com](https://www.example.com/)\n", if said.is_empty() { "" } else { "\n  " });
    const ONE: &str = "https://example.com/split#:~:text=one";
    let page = format!("source:: [Split](https://example.com/split)\n\n- [[Nov 6th, 2026]]\n\t- **10:00** one [↗]({ONE})\n\t- **10:01** two [↗](https://example.com/split#:~:text=two)\n\t\t- yes!\n");
    let onto = |day: &str| filed(day, &[("pages/Split.md", &page)]).0;
    let split = |day: &str| onto(day)["pages/Split.md"].clone();
    // 1. the same passage on a later day: with a thought it's kept, under that day; an exact repeat adds nothing
    assert_eq!(split(&at("09:30", "one", ONE, "like my own model")), format!("{page}- [[Dec 20th, 2026]]\n\t- **09:30** one [↗]({ONE})\n\t\t- like my own model\n"));
    let again = onto(&at("09:30", "one", ONE, ""));
    assert_eq!((again["pages/Split.md"].as_str(), again["journals/2026_12_20.md"].trim_end()), (page.as_str(), "-"), "an exact repeat");
    assert_eq!(split(&at("09:30", "two", "https://example.com/split#:~:text=two", "yes!")), page, "the same thought too");
    assert!(split(&at("09:30", "one", ONE, "yes!")).contains("**09:30** one"), "a thought under another passage isn't this one's");
    let three = split(&(at("09:30", "one", ONE, "a") + &at("09:31", "one", ONE, "b") + &at("09:32", "one", ONE, "")));
    assert_eq!((three.matches("** one [").count(), three.contains("- a\n") && three.contains("- b\n")), (3, true), "both thoughts, the repeat once: {three}");
    // 2. a link of his own at the end of a thought stays; only the site's own, which the phone adds, goes
    for own in ["see [this paper](https://arxiv.org/abs/1)", "see [arxiv.org](https://arxiv.org/)", "[example.com](https://example.com?q=mine)", "[example.com](https://example.com:8443/)"] {
        assert!(split(&at("09:30", "one", ONE, own)).contains(&format!("\t\t- {own}\n")), "{own}");
        let bare = at("09:30", "one", ONE, own).replace(" [example.com](https://www.example.com/)", "");
        assert!(split(&bare).contains(&format!("\t\t- {own}\n")), "{own}, with none added by the phone");
    }
    // 3. a link that is the start of another one on the page, or the article's own address
    for url in ["https://example.com/split#:~:text=on", "https://example.com/split"] {
        assert!(split(&at("09:30", "words", url, "")).contains(&format!("words [↗]({url})")), "{url}");
    }
    // 4. a note under a capture after a blank line belongs to it; with more of its words after one it stays
    let day = format!("- **10:00** {Q} [[Recipes]] https://g.com/x\n\n\t- my own note\n- below\n");
    let (now, p) = filed(&day, &[]);
    assert_eq!((p.tidy.len(), now["journals/2026_12_20.md"].as_str()), (1, "- **10:00** [[Recipes]] https://g.com/x\n\t- my own note\n- below\n"));
    let day = format!("- **10:00** {Q} [[Recipes]] https://g.com/x\n\n  more words\n- below\n");
    assert_eq!(filed(&day, &[]).0["journals/2026_12_20.md"], day, "left whole");
    // 5. on the first line of a file that starts with an invisible mark
    let now = onto(&format!("\u{feff}{}- below\n", at("09:30", "one", ONE, "mine")));
    assert!(now["pages/Split.md"].contains("- mine\n"));
    assert_eq!(now["journals/2026_12_20.md"], "\u{feff}- below\n");
}
