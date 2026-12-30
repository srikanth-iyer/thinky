//! "File quick captures": the captures waiting in the journals ("**18:34** [[quick capture]]: #inbox
//! words") sorted by plain rules, shown as a plan first (`captures`), then filed (`file_captures`)
//! with one Undo for all of it (`undo_captures`).
//!
//! The rules are the notes connector's (drive-notes-mcp, src/notes/captures.ts `decide`), in the same
//! order, so the two never disagree: change both. One rule is thinky's own: a highlight whose link
//! already names its article ("words [Title · Site](address#:~:text=…)", as the browser extension
//! writes it) can start that article's page, since its title needn't be read from the web.
//!
//! In the safe order: the page a capture goes to is saved first, and only then is it taken out of its
//! journal. Undo goes the other way: the journals get theirs back first. So a capture is never lost,
//! and if a journal can't be saved it's in two places, which the answer says.

use super::{keep_shape, read_text, write_atomic_checked, App, Expect};
use crate::capture::{host, md_link};
use crate::clip::{normalize_url, safe_url, source_url, template_rest, web_addresses};
use crate::date::{self, Date};
use crate::doc::DocBlock;
use crate::{join_doc, key, split_doc};
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicU64, Ordering};

/// How far back it looks: a folder brought over from Logseq can hold captures from years ago, left there on purpose.
pub const DAYS_BACK: i64 = 90;
/// The capture's beginning when the template has changed since (the usual one, with and without its tag).
const USUAL: [&str; 2] = ["**{time}** [[quick capture]]: #inbox {text}", "**{time}** [[quick capture]]: {text}"];

/// One capture as the plan shows it.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Row {
    /// Names it for `file_captures`: made from its words and its place, so when either changed since the plan it isn't filed.
    pub id: String,
    /// The journal page it's in.
    pub day: String,
    pub time: String,
    /// Its words, without the capture's own beginning.
    pub text: String,
    pub why: String,
    /// No rule says where its link goes: "Suggest places" may ask an AI (Some(true)). Some(false): it
    /// looks personal, so it is never sent. None: the rules leave it to him.
    pub ask: Option<bool>,
}
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct ToPage {
    pub page: String,
    pub new: bool,
    pub rows: Vec<Row>,
}
#[derive(Debug, Default, Serialize)]
pub struct Plan {
    pub pages: Vec<ToPage>,
    /// These stay in their journal and only lose the capture's marks.
    pub tidy: Vec<Row>,
    /// These stay exactly as they are.
    pub stay: Vec<Row>,
    /// Names speech-to-text got wrong, put right on the way ("Sibera → CBeRa").
    pub names: Vec<String>,
    pub days_back: i64,
    /// The last filing, when it can still be undone: (its number, how many captures).
    pub last: Option<(u64, usize)>,
}
#[derive(Debug, Default, Serialize)]
pub struct Filed {
    pub filed: usize,
    pub tidied: usize,
    pub pages: Vec<String>,
    /// What couldn't be done, in words.
    pub problems: Vec<String>,
    pub undo: Option<u64>,
}
/// What `undo_captures` needs: every file changed (path, text before: None = a new page, text after),
/// the pages first, then the journals (from `journals` on).
pub(super) struct Filing {
    id: u64,
    count: usize,
    files: Vec<(String, Option<String>, String)>,
    journals: usize,
}

/// A capture found in a journal.
struct Found {
    rel: String,
    day: String,
    time: String,
    /// Its whole text in the journal, and without the capture's beginning.
    text: String,
    rest: String,
    kids: bool,
    nested: bool,
    /// Text without a bullet comes after it, which the note's text holds too.
    loose: bool,
    /// Its words and those under it (what links and tags are looked for in).
    whole: String,
}
/// A capture's place, and (for a page) the notes that go there under its day. `front`: a new article page's
/// first lines; `source`: the article's address (empty: not a highlight).
enum Go {
    Page { page: String, front: String, notes: Vec<(usize, String)>, source: String },
    Tidy,
    /// true: only because no rule fits its link.
    Stay(bool),
}
struct Sorted {
    row: Row,
    rel: String,
    text: String,
    clean: String,
    go: Go,
}

/// The lists on the page "filing rules" (also "…/filing rules"), which the connector goes by too.
#[derive(Default)]
struct Rules {
    /// A site and the page its links go to (None: they stay in their journal).
    sites: Vec<(String, Option<String>)>,
    names: Vec<(String, String)>,
}

/// A top-level note starting "Sites" holds "`github.com` → [[a page]]" or "`chatgpt.com` → stays …"; one
/// starting "Misheard" holds "Sibera → CBeRa". Lines that don't fit are for people, and skipped.
fn read_rules(text: Option<&str>) -> Rules {
    let mut r = Rules::default();
    let mut section = String::new();
    for b in text.map(|t| split_doc(t).blocks).unwrap_or_default() {
        if b.depth == 0 {
            section = b.text.split(|c: char| !c.is_alphanumeric()).next().unwrap_or("").to_lowercase();
            continue;
        }
        let line = b.text.lines().next().unwrap_or("");
        let Some((left, right)) = ["→", "->", "=>"].iter().find_map(|a| line.split_once(a)) else { continue };
        let (left, right) = (left.replace('`', "").trim().to_string(), right.replace('`', "").trim().to_string());
        if section == "sites" {
            let site = host(&left);
            let page = right.split_once("[[").and_then(|(_, r)| r.split_once("]]")).map(|(p, _)| p.trim().to_string());
            let stays = right.to_lowercase().split(|c: char| !c.is_alphanumeric()).any(|w| w == "stay" || w == "stays");
            if site.contains('.') && !site.contains(char::is_whitespace) && (page.is_some() || stays) {
                r.sites.push((site, page));
            }
        } else if section == "misheard" && !left.is_empty() && !right.is_empty() && left.chars().count() <= 60 {
            r.names.push((left, right));
        }
    }
    if r.sites.is_empty() {
        r.sites = ["chatgpt.com", "chat.openai.com", "claude.ai"].map(|s| (s.to_string(), None)).to_vec();
    }
    r
}

/// `text` with the misheard names put right: whole words, any capitals, never inside a web address.
fn right_names(text: &str, names: &[(String, String)], made: &mut Vec<String>) -> String {
    let low = |c: char| c.to_lowercase().next().unwrap_or(c);
    let mut out = text.to_string();
    for (heard, right) in names {
        let want: Vec<char> = heard.chars().map(low).collect();
        let c: Vec<char> = out.chars().collect();
        let mut next = String::new();
        let mut i = 0;
        while i < c.len() {
            let start = i == 0 || !c[i - 1].is_alphanumeric();
            if start && (c[i..].starts_with(&['h', 't', 't', 'p', ':', '/', '/']) || c[i..].starts_with(&['h', 't', 't', 'p', 's', ':', '/', '/'])) {
                while i < c.len() && !c[i].is_whitespace() && c[i] != ')' && c[i] != ']' {
                    next.push(c[i]);
                    i += 1;
                }
                continue;
            }
            let end = i + want.len();
            if start && end <= c.len() && c[i..end].iter().map(|x| low(*x)).eq(want.iter().copied()) && c.get(end).is_none_or(|x| !x.is_alphanumeric()) {
                let was: String = c[i..end].iter().collect();
                let said = format!("{was} → {right}");
                if was != *right && !made.contains(&said) {
                    made.push(said);
                }
                next.push_str(right);
                i = end;
                continue;
            }
            next.push(c[i]);
            i += 1;
        }
        out = next;
    }
    out
}

/// A note that is a quick capture: its time, and its words. By the capture template as it is, or the
/// usual ones; only a beginning with a page link in it counts (else every note would).
fn capture_of(template: &str, note: &str) -> Option<(String, String)> {
    let head = template.split("{text}").next().unwrap_or("");
    let bare = format!("{} {{text}}", head.split_whitespace().filter(|w| !w.starts_with('#')).collect::<Vec<_>>().join(" "));
    let templates = [template, &bare, USUAL[0], USUAL[1]];
    templates.iter().filter(|t| t.split("{text}").next().is_some_and(|h| h.contains("[["))).find_map(|t| {
        let rest = template_rest(t, note)?;
        let start = &note[..note.len() - rest.len()];
        // the time in it: digits, a ":", two digits
        let time = start.split(|c: char| !(c.is_ascii_digit() || c == ':')).find(|w| w.split_once(':').is_some_and(|(h, m)| (1..=2).contains(&h.len()) && m.len() == 2))?;
        Some((time.to_string(), rest.trim_end().to_string()))
    })
}

/// A tag that asks an AI for something (written #claude, #[[claude]] or tags:: claude).
fn for_an_ai(tag: &str) -> bool {
    ["claude", "agent"].contains(&key(tag.trim().trim_start_matches('#').trim_start_matches("[[").trim_end_matches("]]")).as_str())
}

/// The [[pages]] (not the capture's own) and #tags in `whole`, web addresses left out.
fn names_in(whole: &str) -> (Vec<String>, Vec<String>) {
    let mut t = whole.to_string();
    for u in web_addresses(whole) {
        t = t.replace(&u, " ");
    }
    let mut pages: Vec<String> = vec![];
    let mut plain = String::new();
    let mut s = t.as_str();
    while let Some((before, r)) = s.split_once("[[") {
        plain.push_str(before);
        let Some((name, after)) = r.split_once("]]") else { s = r; break };
        let name = name.trim();
        if !name.is_empty() && key(name) != "quick capture" && !pages.iter().any(|p| key(p) == key(name)) {
            pages.push(name.to_string());
        }
        plain.push(' ');
        s = after;
    }
    plain.push_str(s);
    let tags = plain.split(|c: char| c.is_whitespace() || c == '(').filter_map(|w| w.strip_prefix('#'));
    let tags = tags.map(|w| w.split(['#', ',', '.', ';', ':', '!', '?', ')', ']']).next().unwrap_or("").to_string()).filter(|w| !w.is_empty() && key(w) != "inbox").collect();
    (pages, tags)
}

/// A highlight: (its words, its link, his own words after it, its article's title and site when the link names them, its own property lines: an `id::` that other notes point at stays on it).
struct Passage {
    words: String,
    link: String,
    said: String,
    title: Option<(String, String)>,
    props: String,
}
/// Edge's share on a phone: `Including link: "words"`, then the address on a line of its own.
fn edge_passage(rest: &str) -> Option<Passage> {
    let t = rest.strip_prefix("Including link:")?.trim_start().strip_prefix('"')?;
    let i = t.match_indices("\"\n").map(|(i, _)| i).filter(|i| t[i + 2..].trim_start().starts_with("http")).last()?;
    let after = t[i + 2..].trim_start();
    let link = after.split_whitespace().next()?;
    // (the "[site](https://site/)" the phone adds at its end isn't his; any other link is)
    let mut code = false; // (a line like one between ``` marks is his text)
    let (props, said): (Vec<&str>, Vec<&str>) = after[link.len()..].lines().partition(|l| {
        code ^= l.trim().starts_with("```");
        !code && crate::parse::property(l.trim()).is_some()
    });
    let (props, said) = (props.iter().map(|l| format!("\n{}", l.trim())).collect(), said.join("\n"));
    let mut said = said.trim();
    let site = host(link);
    let theirs = |tail: &str| {
        let Some((name, url)) = tail[1..].strip_suffix(')').and_then(|t| t.split_once("](")) else { return false };
        let name = name.to_lowercase();
        let bare = url.strip_prefix("https://").or_else(|| url.strip_prefix("http://")).map_or("", |u| u.strip_suffix('/').unwrap_or(u));
        name.strip_prefix("www.").unwrap_or(&name) == site && !bare.contains(['/', '?', '#', ':', '@']) && host(url) == site
    };
    if let Some(k) = said.rfind('[').filter(|k| theirs(&said[*k..])) {
        said = said[..k].trim();
    }
    host(link).contains('.').then(|| Passage { words: t[..i].to_string(), link: link.to_string(), said: said.to_string(), title: None, props })
}
/// The extension's and the capture box's: "words [Title · Site](address#:~:text=…)".
fn named_passage(rest: &str) -> Option<Passage> {
    let t = rest.trim_end().strip_suffix(')')?;
    let i = t.rfind("](http")?;
    let link = &t[i + 2..];
    let k = t[..i].rfind('[')?;
    let words = t[..k].trim_end();
    if words.is_empty() || !link.contains("#:~:text=") || link.contains(char::is_whitespace) {
        return None;
    }
    let (title, site) = t[k + 1..i].rsplit_once(" · ")?;
    Some(Passage { words: words.to_string(), link: link.to_string(), said: String::new(), title: Some((title.trim().to_string(), site.trim().to_string())), props: String::new() })
}

/// Whether `bs` has the first of `notes` with the others under it. `any_time`: whatever the time in front of it.
fn holds(bs: &[DocBlock], notes: &[(usize, String)], any_time: bool) -> bool {
    let words = |t: &str| {
        let t = t.trim_end();
        let timed = t.strip_prefix("**").and_then(|r| r.split_once("** ")).filter(|(time, _)| any_time && time.contains(':') && time.chars().all(|c| c.is_ascii_digit() || c == ':'));
        timed.map_or(t, |(_, r)| r).to_string()
    };
    let (first, rest) = (words(&notes[0].1), &notes[1..]);
    bs.iter().enumerate().filter(|(_, b)| words(&b.text) == first).any(|(i, b)| {
        let under = bs[i + 1..].iter().take_while(|k| k.depth > b.depth).count();
        rest.is_empty() || bs[i + 1..i + 1 + under].windows(rest.len()).any(|w| w.iter().zip(rest).all(|(k, (_, t))| k.text.trim_end() == t.trim_end()))
    })
}

/// An article's address as it is compared: the same with its brackets and spaces written either way.
fn article(link: &str) -> String {
    normalize_url(&source_url(link).unwrap_or_default())
}

impl App {
    /// Every capture in the journals of the last `DAYS_BACK` days, oldest first.
    fn find_captures(&self, today: Date) -> Vec<Found> {
        let first = date::add_days(today, -DAYS_BACK);
        let mut days: Vec<Date> = self.vault.journal_dates().into_iter().filter(|d| *d >= first && *d <= today).collect();
        days.sort();
        let mut out = vec![];
        for d in days {
            let info = self.vault.page_info(&self.vault.config.journal_title(d));
            let Some(rel) = info.path.filter(|_| info.exists) else { continue };
            let Some(text) = self.contents.get(&rel) else { continue };
            let blocks = split_doc(text).blocks;
            for (i, b) in blocks.iter().enumerate() {
                let Some((time, rest)) = capture_of(&self.vault.config.capture_text, &b.text) else { continue };
                let under: Vec<&str> = blocks[i + 1..].iter().take_while(|k| k.depth > b.depth).map(|k| k.text.as_str()).collect();
                let whole = std::iter::once(rest.as_str()).chain(under.iter().copied()).collect::<Vec<_>>().join("\n");
                let loose = b.raw.as_deref().is_some_and(|r| r.trim_end().lines().skip(1).any(|l| !l.starts_with([' ', '\t']) || l.trim().is_empty()));
                out.push(Found { rel: rel.clone(), day: info.name.clone(), time, text: b.text.clone(), rest, kids: !under.is_empty(), nested: b.depth > 0, loose, whole });
            }
        }
        out
    }

    /// The article's page: the one whose `source::` it is, else a new one when its title is known.
    /// Ok: (page, a new page's first lines); Err: why not.
    fn article_page(&self, p: &Passage) -> Result<(String, String), String> {
        let want = article(&p.link);
        let mut own: Vec<String> = self.vault.pages_with_page_prop("source").into_iter().filter(|(_, v)| article(v) == want).map(|(n, _)| n).collect();
        own.sort_by_key(|n| key(n));
        if let Some(n) = own.into_iter().next() {
            return Ok((n, String::new()));
        }
        let Some((title, site)) = &p.title else {
            return Err(format!("no page for this {} article yet, and its link doesn’t say its title", host(&p.link)));
        };
        let name = title.replace(['[', ']', '#'], "").trim().trim_end_matches('.').trim().to_string();
        let t = self.page_target(&name)?;
        if t.exists || t.journal {
            return Err(format!("“{}” is already a page of something else", t.name));
        }
        let article = p.link.split('#').next().unwrap_or(&p.link);
        Ok((t.name, format!("source:: {}\ntags:: [[quick capture]]\n\n", md_link(article, title, site))))
    }

    /// A capture's words onto `page`, under its day.
    fn onto(&self, page: &str, time: &str, rest: &str, names: &[(String, String)], made: &mut Vec<String>) -> Result<Go, String> {
        let t = self.page_target(page)?;
        if t.journal {
            return Err("it names a day, not a page".to_string());
        }
        let words = format!("**{time}** {}", right_names(rest, names, made));
        Ok(Go::Page { page: t.name, front: String::new(), notes: vec![(1, words.trim_end().to_string())], source: String::new() })
    }

    /// The captures "Suggest places" may send, as `ids` numbers them (from 1): never one the rules leave
    /// to him, or that looks personal, whatever the page asks for.
    pub fn captures_to_place(&self, today: Date, ids: &[String]) -> Vec<(usize, String)> {
        let stay = self.captures(today).stay;
        ids.iter().take(crate::ai::MAX_MENTIONS).enumerate().filter_map(|(i, id)| stay.iter().find(|r| r.id == *id && r.ask == Some(true)).map(|r| (i + 1, r.text.clone()))).collect()
    }

    /// Where one capture goes, by the first rule that fits (captures.ts `decide`), and why.
    fn place(&self, f: &Found, rules: &Rules, made: &mut Vec<String>) -> (Go, String) {
        let stay = |why: &str| (Go::Stay(false), why.to_string());
        let no_rule = |why: &str| (Go::Stay(true), why.to_string());
        if f.nested {
            return stay("it’s already under another note");
        }
        if f.loose {
            return stay("text without a bullet follows it");
        }
        let (pages, tags) = names_in(&f.whole);
        if tags.iter().any(|t| for_an_ai(t)) || f.whole.lines().any(|l| l.split("#[[").skip(1).any(|r| for_an_ai(r.split("]]").next().unwrap_or(""))) || crate::parse::property(l).is_some_and(|(k, v)| k == "tags" && v.split(',').any(for_an_ai))) {
            return stay("it asks an AI for something (#claude or #agent)");
        }
        let highlight = |p: Passage, made: &mut Vec<String>| match self.article_page(&p) {
            Err(why) => (Go::Stay(false), why),
            Ok((page, front)) => {
                let mut notes = vec![(1, format!("**{}** {} [↗]({}){}", f.time, p.words, safe_url(&p.link), p.props))];
                if !p.said.is_empty() {
                    notes.push((2, right_names(&p.said, &rules.names, made)));
                }
                (Go::Page { page, front, notes, source: article(&p.link) }, "a highlight from this article".to_string())
            }
        };
        if !f.kids {
            if let Some(p) = edge_passage(&f.rest) {
                return highlight(p, made);
            }
        }
        let tidy = |why: &str| (Go::Tidy, why.to_string());
        if f.kids {
            return tidy("it has notes under it");
        }
        let to = |page: &str, why: String, made: &mut Vec<String>| match self.onto(page, &f.time, &f.rest, &rules.names, made) {
            Err(e) => (Go::Stay(false), e),
            Ok(go) => (go, why),
        };
        let urls = web_addresses(&f.whole);
        let sites: Vec<&(String, Option<String>)> = urls.iter().filter_map(|u| { let h = host(u); rules.sites.iter().find(|(s, _)| h == *s || h.ends_with(&format!(".{s}"))) }).collect();
        if sites.iter().any(|(_, p)| p.is_none()) {
            return tidy("links from this site stay in their day");
        }
        if urls.is_empty() {
            return if pages.is_empty() && tags.is_empty() { stay("a thought with no link or tag") } else { tidy("its link or tag already shows it on that page") };
        }
        match pages.len() {
            1 => return to(&pages[0], "it names this page".into(), made),
            0 => {}
            _ => return no_rule("it names more than one page"),
        }
        let targets: HashSet<&String> = sites.iter().filter_map(|(_, p)| p.as_ref()).collect();
        match (targets.len(), sites.first()) {
            (1, Some((s, Some(p)))) => return to(p, format!("your rule for {s}"), made),
            (0, _) => {}
            _ => return no_rule("its links belong on different pages"),
        }
        match named_passage(&f.rest) {
            Some(p) if urls.len() == 1 && tags.is_empty() => highlight(p, made),
            _ => no_rule("a link no rule covers"),
        }
    }

    /// Every capture with its place, the names put right in them, and the names to put right.
    #[allow(clippy::type_complexity)]
    fn sort_captures(&self, today: Date) -> (Vec<Sorted>, Vec<String>, Vec<(String, String)>) {
        let mut pages: Vec<String> = self.vault.all_pages().into_iter().filter(|p| p.exists && (key(&p.name) == "filing rules" || key(&p.name).ends_with("/filing rules"))).map(|p| p.name).collect();
        pages.sort_by_key(|n| (key(n) != "claude code/filing rules", n.len(), key(n))); // (the connector's own page first)
        let rules = read_rules(pages.first().and_then(|n| self.vault.page_info(n).path).and_then(|r| self.contents.get(&r)).map(String::as_str));
        let mut made = vec![];
        let mut seen: HashMap<String, usize> = HashMap::new();
        let mut fresh: HashMap<String, String> = HashMap::new(); // (new article pages in this plan → their article)
        let all = self.find_captures(today).into_iter().map(|f| {
            let (mut go, mut why) = self.place(&f, &rules, &mut made);
            if let Go::Page { page, front, source, .. } = &go {
                if !front.is_empty() && fresh.entry(key(page)).or_insert_with(|| source.clone()) != source {
                    why = format!("“{page}” is already a page of something else");
                    go = Go::Stay(false);
                }
            }
            let n = seen.entry(format!("{}\n{}", f.rel, f.text)).or_insert(0); // (the same capture twice in a day: two ids)
            *n += 1;
            let id = crate::doc::content_hash(&format!("{}\n{n}\n{}\n{}", f.rel, match &go { Go::Page { page, .. } => page.as_str(), Go::Tidy => "/", Go::Stay(_) => "" }, f.whole));
            let clean = right_names(format!("**{}** {}", f.time, f.rest).trim_end(), &rules.names, &mut vec![]);
            if matches!(go, Go::Tidy) {
                right_names(&f.whole, &rules.names, &mut made);
            }
            let ask = matches!(go, Go::Stay(true)).then(|| !crate::ai::looks_personal(&f.whole));
            Sorted { row: Row { id, day: f.day, time: f.time, text: f.rest, why, ask }, rel: f.rel, text: f.text, clean, go }
        });
        let all = all.collect();
        (all, made, rules.names)
    }

    /// The plan: what `file_captures` would do now. Changes nothing.
    pub fn captures(&self, today: Date) -> Plan {
        let (all, names, _) = self.sort_captures(today);
        let mut plan = Plan { names, days_back: DAYS_BACK, last: self.last_filing.as_ref().map(|f| (f.id, f.count)), ..Plan::default() };
        for s in all {
            match s.go {
                Go::Tidy => plan.tidy.push(s.row),
                Go::Stay(_) => plan.stay.push(s.row),
                Go::Page { page, .. } => match plan.pages.iter_mut().find(|p| key(&p.page) == key(&page)) {
                    Some(p) => p.rows.push(s.row),
                    None => plan.pages.push(ToPage { new: !self.vault.page_info(&page).exists, page, rows: vec![s.row] }),
                },
            }
        }
        plan
    }

    /// File the captures `ids` (from the plan) as the plan says. One changed since then isn't touched.
    /// `places`: the suggested pages he ticked (id → page), only for captures no rule covers and pages that are there.
    pub fn file_captures(&mut self, today: Date, ids: &[String], places: &HashMap<String, String>) -> Filed {
        self.rescan();
        let chosen: HashSet<&String> = ids.iter().collect();
        let (all, _, names) = self.sort_captures(today);
        let mut all: Vec<Sorted> = all.into_iter().filter(|s| chosen.contains(&s.row.id)).collect();
        for s in all.iter_mut().filter(|s| s.row.ask == Some(true)) {
            let page = places.get(&s.row.id).filter(|p| self.vault.page_info(p).exists);
            if let Some(Ok(go)) = page.map(|p| self.onto(p, &s.row.time, &s.row.text, &names, &mut vec![])) {
                s.go = go;
            }
        }
        all.retain(|s| !matches!(s.go, Go::Stay(_)));
        let mut out = Filed::default();
        if all.len() < chosen.len() {
            out.problems.push(format!("{} changed since you looked, so nothing was done with {}.", chosen.len() - all.len(), if chosen.len() - all.len() == 1 { "it" } else { "them" }));
        }
        let mut files = vec![];
        // 1. the pages
        let mut order: Vec<String> = vec![];
        for s in &all {
            if let Go::Page { page, .. } = &s.go {
                if !order.iter().any(|p| key(p) == key(page)) {
                    order.push(page.clone());
                }
            }
        }
        let mut ready: HashSet<String> = all.iter().filter(|s| matches!(s.go, Go::Tidy)).map(|s| s.row.id.clone()).collect();
        for page in order {
            let mine: Vec<&Sorted> = all.iter().filter(|s| matches!(&s.go, Go::Page { page: p, .. } if key(p) == key(&page))).collect();
            match self.add_captures(&page, &mine) {
                Ok(changed) => {
                    files.extend(changed);
                    out.pages.push(page);
                    ready.extend(mine.iter().map(|s| s.row.id.clone()));
                }
                Err(e) => out.problems.push(format!("“{page}”: {e} Its captures stay in their journal.")),
            }
        }
        let journals = files.len();
        // 2. their journals
        let mut rels: Vec<&String> = all.iter().filter(|s| ready.contains(&s.row.id)).map(|s| &s.rel).collect();
        rels.dedup(); // (they come day by day)
        for rel in rels {
            let mine: Vec<&Sorted> = all.iter().filter(|s| s.rel == *rel && ready.contains(&s.row.id)).collect();
            match self.clear_captures(rel, &mine, &names) {
                Ok((change, done)) => {
                    files.extend(change);
                    out.tidied += mine.iter().filter(|s| done.contains(&s.row.id) && matches!(s.go, Go::Tidy)).count();
                    out.filed += mine.iter().filter(|s| done.contains(&s.row.id) && matches!(s.go, Go::Page { .. })).count();
                }
                Err(e) => out.problems.push(format!("“{}”: {e} What was filed from it is on its page and in the journal too.", mine[0].row.day)),
            }
        }
        self.write_cache();
        if !files.is_empty() {
            static N: AtomicU64 = AtomicU64::new(1);
            let id = N.fetch_add(1, Ordering::Relaxed);
            self.last_filing = Some(Filing { id, count: ready.len(), files, journals });
            out.undo = Some(id);
        }
        out
    }

    /// Put captures on `page`, each under its day ("- [[day]]", made at the end when it isn't there).
    /// One the page already holds isn't added again. The file's change, or None when it had them all.
    #[allow(clippy::type_complexity)]
    fn add_captures(&mut self, page: &str, mine: &[&Sorted]) -> Result<Option<(String, Option<String>, String)>, String> {
        for _ in 0..3 {
            let t = self.page_target(page)?;
            let path = self.root.join(&t.rel);
            let before = read_text(&path).map_err(|e| e.say(&format!("the file of “{page}”")))?;
            let front = mine.iter().find_map(|s| match &s.go {
                Go::Page { front, .. } if before.is_none() && !front.is_empty() => Some(front.clone()),
                _ => None,
            }).unwrap_or_default();
            let title = t.title.as_ref().filter(|_| before.is_none()).map(|n| format!("title:: {n}\n")).unwrap_or_default();
            let mut doc = split_doc(&before.clone().unwrap_or_else(|| format!("{title}{front}")));
            // (each day's bullet, which may have properties under its first line, and where its notes end)
            let day_at = |bs: &[DocBlock], s: &Sorted| {
                let day = format!("[[{}]]", s.row.day);
                let i = bs.iter().position(|b| b.depth == 0 && !b.plain && b.text.lines().next().unwrap_or("").trim().eq_ignore_ascii_case(&day))?;
                Some((i, (i + 1..bs.len()).find(|k| bs[*k].depth == 0).unwrap_or(bs.len())))
            };
            let mut added = false;
            for s in mine {
                let Go::Page { notes, source, .. } = &s.go else { continue };
                // there already with every word of it: a filing that stopped half-way (under its day), or the same
                // passage highlighted twice (any day and time; his words about it under that same passage)
                let held = if source.is_empty() { day_at(&doc.blocks, s).is_some_and(|(i, end)| holds(&doc.blocks[i..end], notes, false)) } else { holds(&doc.blocks, notes, true) };
                if held {
                    continue;
                }
                added = true;
                let day = format!("[[{}]]", s.row.day);
                let bs = &mut doc.blocks;
                let at = match day_at(bs, s) {
                    Some((_, end)) => end,
                    None => {
                        if bs.last().is_some_and(|b| b.depth == 0 && b.text.trim().is_empty()) {
                            bs.pop(); // (an empty last note makes way)
                        }
                        bs.push(DocBlock { depth: 0, text: day, raw: None, plain: false });
                        bs.len()
                    }
                };
                for (k, (depth, text)) in notes.iter().enumerate() {
                    bs.insert(at + k, DocBlock { depth: *depth, text: text.clone(), raw: None, plain: false });
                }
            }
            if !added {
                return Ok(None);
            }
            let after = keep_shape(before.as_deref(), join_doc(&doc), doc.crlf);
            let expect = before.as_ref().map_or(Expect::Missing, |b| Expect::Bytes(b.as_bytes()));
            if write_atomic_checked(&path, &after, expect)? {
                self.record_write(&t.rel, &after);
                return Ok(Some((t.rel, before, after)));
            }
            self.rescan();
        }
        Err("it kept changing while the captures were being added.".into())
    }

    /// Take filed captures out of a journal, and the marks off the ones that stay. The file's change,
    /// and which were done (one changed meanwhile is left).
    #[allow(clippy::type_complexity)]
    fn clear_captures(&mut self, rel: &str, mine: &[&Sorted], names: &[(String, String)]) -> Result<(Option<(String, Option<String>, String)>, HashSet<String>), String> {
        let path = self.root.join(rel);
        for _ in 0..3 {
            let before = read_text(&path).map_err(|e| e.say("this day’s file"))?.ok_or("its file is gone.")?;
            let mut doc = split_doc(&before);
            let mut done = HashSet::new();
            for s in mine {
                let out = matches!(s.go, Go::Page { .. });
                let bs = &mut doc.blocks;
                // (a filed one has nothing under it: with a note added there since, it stays)
                let Some(i) = (0..bs.len()).find(|&i| bs[i].depth == 0 && bs[i].text == s.text && !(out && bs.get(i + 1).is_some_and(|k| k.depth > 0))) else { continue };
                if out {
                    bs.remove(i);
                } else {
                    bs[i].text = s.clean.clone();
                    bs[i].raw = None;
                    for k in bs[i + 1..].iter_mut().take_while(|k| k.depth > 0) {
                        let t = right_names(&k.text, names, &mut vec![]);
                        if t != k.text {
                            (k.text, k.raw) = (t, None);
                        }
                    }
                }
                done.insert(s.row.id.clone());
            }
            if done.is_empty() {
                return Ok((None, done));
            }
            if doc.blocks.is_empty() {
                doc.blocks.push(DocBlock { depth: 0, text: String::new(), raw: None, plain: false }); // (a day left empty keeps an empty note, as Logseq has)
            }
            let after = keep_shape(Some(&before), join_doc(&doc), doc.crlf);
            if write_atomic_checked(&path, &after, Expect::Bytes(before.as_bytes()))? {
                self.record_write(rel, &after);
                return Ok((Some((rel.to_string(), Some(before), after)), done));
            }
        }
        Err("it kept changing meanwhile, so it was left as it is.".into())
    }

    /// Undo filing `id` (the last one): every file as it was, a page it made to the bin. Only while
    /// none of them changed since (else it says which, and nothing is done). How many captures came back.
    pub fn undo_captures(&mut self, id: u64) -> Result<usize, String> {
        let gone = || "That filing can’t be undone any more.".to_string();
        let f = self.last_filing.take_if(|f| f.id == id).ok_or_else(gone)?;
        let name = |rel: &str| self.vault.title_from_path(rel).0;
        if let Some((rel, ..)) = f.files.iter().find(|(rel, _, after)| !matches!(read_text(&self.root.join(rel)), Ok(Some(t)) if t == *after)) {
            let e = format!("“{}” changed since, so nothing was undone. The captures are on the pages they were filed on.", name(rel));
            self.last_filing = Some(f); // (that change may be undone, and then this can be)
            return Err(e);
        }
        // the journals first, then the pages
        for (rel, before, after) in f.files[f.journals..].iter().chain(&f.files[..f.journals]) {
            let ok = match before {
                Some(b) => write_atomic_checked(&self.root.join(rel), b, Expect::Bytes(after.as_bytes())).unwrap_or(false),
                None => self.bin_file(rel).is_ok(),
            };
            if !ok {
                self.write_cache();
                return Err(format!("“{}” couldn’t be put back, so the undo stopped there. Nothing is lost: a capture may be in its journal and on its page.", self.vault.title_from_path(rel).0));
            }
            match before {
                Some(b) => self.record_write(rel, b),
                None => self.forget(rel),
            }
        }
        self.write_cache();
        Ok(f.count)
    }
}
