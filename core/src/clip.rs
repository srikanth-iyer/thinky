//! Highlights from the browser extension, filed on the article's own page (Build 32).
//!
//! The extension (`browser/`) collects passages highlighted on a web page and sends them in one go
//! through Edge's native messaging (src-tauri `native_host.rs`). Here they're filed, the way he
//! files his quick captures by hand: one page per article, found again by its `source::`,
//!
//! ```text
//! tags:: [[quick capture]]
//! source:: [How Bread Rises · Kitchen Weekly](https://www.kitchenweekly.org/…)
//!
//! - [[October 29th, 2026]]
//!     - First highlighted passage… [↗](https://…#:~:text=First%20highlighted)
//!     - Second highlighted passage… [↗](…)
//! ```
//!
//! Each day he sends highlights gets one date bullet (in the journal's title format, so the day's
//! journal lists the page under its linked references); a second batch the same day joins that
//! day's bullet. A passage already on the page isn't added again. The page's other notes are
//! written back byte for byte (`doc.rs`), and the file is replaced only if nobody saved it
//! meanwhile (`write_atomic_checked`; else read again and redone, 3 tries).

use crate::app::{write_atomic_checked, App, Expect};
use crate::date::Date;
use crate::{join_doc, split_doc, DocBlock};
use serde::{Deserialize, Serialize};

/// What the extension sends: the article and its highlights, in reading order.
#[derive(Debug, Clone, Deserialize)]
pub struct Clip {
    /// the article's address (its canonical one when the page names it)
    pub url: String,
    #[serde(default)]
    pub title: String,
    /// the site's own name (`og:site_name`), when the page gives one
    #[serde(default)]
    pub site: String,
    pub highlights: Vec<Highlight>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Highlight {
    /// the passage as Markdown (the extension turns links, bold, maths… into Markdown)
    pub text: String,
    /// an address that opens the article at this passage (`#:~:text=…`), if any
    #[serde(default)]
    pub link: String,
}

/// What filing did, for the extension's message.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Filed {
    /// the article's page, as the app names it
    pub page: String,
    /// its file, vault-relative
    pub rel: String,
    /// highlights added, and ones left out because the page has them already
    pub added: usize,
    pub skipped: usize,
    /// the page was made now
    pub new_page: bool,
}

/// The same article's address however it's written: no `#…`, no tracking parameters (utm_…,
/// fbclid, gclid…), no `www.`, no default port, no final "/", the site's name in small letters.
pub fn normalize_url(u: &str) -> String {
    let u = u.trim();
    let u = u.split('#').next().unwrap_or(u);
    let (scheme, rest) = match u.split_once("://") {
        Some((s, r)) => (s.to_lowercase(), r),
        None => return u.to_string(),
    };
    let (hostport, after) = match rest.find(['/', '?']) {
        Some(i) => (&rest[..i], &rest[i..]),
        None => (rest, ""),
    };
    let mut host = hostport.to_lowercase();
    if let Some(h) = host.strip_prefix("www.") {
        host = h.to_string();
    }
    for port in [":80", ":443"] {
        if let Some(h) = host.strip_suffix(port) {
            host = h.to_string();
        }
    }
    let (path, query) = after.split_once('?').unwrap_or((after, ""));
    let path = path.trim_end_matches('/');
    let keep: Vec<&str> = query
        .split('&')
        .filter(|p| {
            let k = p.split('=').next().unwrap_or("").to_lowercase();
            !p.is_empty() && !k.starts_with("utm_") && !["fbclid", "gclid", "dclid", "msclkid", "mc_cid", "mc_eid", "igshid", "ref_src", "_hsenc", "_hsmi", "mkt_tok"].contains(&k.as_str())
        })
        .collect();
    let scheme = if scheme == "http" { "https".to_string() } else { scheme };
    if keep.is_empty() {
        format!("{scheme}://{host}{path}")
    } else {
        format!("{scheme}://{host}{path}?{}", keep.join("&"))
    }
}

/// The web address in a `source::` value: a Markdown link's, or a bare one.
pub fn source_url(value: &str) -> Option<String> {
    let (_, u) = crate::capture::split_url(value);
    if u.is_empty() {
        return None;
    }
    let u = match u.rfind("](") {
        Some(i) if u.starts_with('[') && u.ends_with(')') => u[i + 2..u.len() - 1].to_string(),
        _ => u,
    };
    Some(u.replace("%28", "(").replace("%29", ")").replace("%20", " "))
}

/// Words from a web page, made inert inline: a zero-width space inside `[[`, `]]`, `((`, `{{` and
/// `::`, `@@` (Logseq's `@@html: …@@`), after a `#` that starts a tag and after a `<` that could start HTML, so a page's text can never become a link, a block
/// reference, a macro (`{{query}}`, `{{embed}}`), a property or a tag in the notes. The extension
/// does the same (page.js `safe`); doing it here too means the notes never rely on it.
pub fn defuse(text: &str) -> String {
    const ZW: char = '\u{200b}';
    let mut out = String::with_capacity(text.len() + 8);
    let mut prev: Option<char> = None;
    let mut chars = text.chars().peekable();
    while let Some(c) = chars.next() {
        let pair = matches!((prev, c), (Some('['), '[') | (Some(']'), ']') | (Some('('), '(') | (Some('{'), '{') | (Some(':'), ':') | (Some('@'), '@'));
        if pair {
            out.push(ZW);
        }
        out.push(c);
        // a # at the start or after a space, "(" or "," starts a tag in Logseq: break it
        // (not twice: words the extension already made safe come with one)
        if c == '#' && prev.is_none_or(|p| p.is_whitespace() || p == '(' || p == ',') && chars.peek() != Some(&ZW) {
            out.push(ZW);
        }
        // a "<" before a letter, "/" or "!" could start HTML (Logseq draws some): keep it words
        if prev == Some('<') && (c.is_ascii_alphabetic() || c == '/' || c == '!') {
            out.insert(out.len() - c.len_utf8(), ZW);
        }
        prev = Some(c);
    }
    out
}

/// A web address made safe to write inside `(...)` of a Markdown link: spaces, brackets and any
/// control character (a line break could split the note) percent-encoded.
pub fn safe_url(url: &str) -> String {
    let mut out = String::with_capacity(url.len());
    for c in url.trim().chars() {
        match c {
            ' ' => out.push_str("%20"),
            '(' => out.push_str("%28"),
            ')' => out.push_str("%29"),
            c if (c as u32) < 0x20 || c == '\u{7f}' => out.push_str(&format!("%{:02X}", c as u32)),
            c => out.push(c),
        }
    }
    out
}

/// A passage's words, safe to put in a note: no line can start a new note, a property, a code
/// block, a box, a Logseq hiccup line (`[:div …]`), a SCHEDULED/DEADLINE line or a drawer (`:LOGBOOK:`), and the first line can't
/// start with a to-do word or a priority (an invisible zero-width space goes in front); at most
/// one empty line in a row, no spaces at line ends.
pub fn guard(text: &str) -> String {
    let mut out: Vec<String> = vec![];
    for line in text.replace("\r\n", "\n").replace('\r', "\n").split('\n') {
        let l = line.trim_end();
        if l.trim().is_empty() {
            if out.last().is_some_and(|p| !p.is_empty()) {
                out.push(String::new());
            }
            continue;
        }
        let t = l.trim_start();
        let first = out.iter().all(|l| l.is_empty());
        let risky = crate::doc::bullet(t).is_some()
            || t.starts_with("```")
            || t.starts_with("#+")
            || t.starts_with("[:")
            || crate::parse::property(t).is_some()
            || t.starts_with("SCHEDULED:")
            || t.starts_with("DEADLINE:")
            || is_drawer_line(t)
            || (first && starts_like_task(t));
        out.push(if risky { format!("\u{200b}{t}") } else { t.to_string() });
    }
    while out.last().is_some_and(|l| l.is_empty()) {
        out.pop();
    }
    out.join("\n")
}

/// `:LOGBOOK:`, `:END:` and the like: a line Logseq reads as a drawer's edge (it hides what's inside).
fn is_drawer_line(t: &str) -> bool {
    t.len() > 2 && t.starts_with(':') && t.ends_with(':') && t[1..t.len() - 1].chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
}

/// Would this line, as a note's first line, make the note a to-do or give it a priority?
fn starts_like_task(t: &str) -> bool {
    const WORDS: [&str; 9] = ["TODO", "DOING", "DONE", "LATER", "NOW", "WAITING", "WAIT", "CANCELED", "CANCELLED"];
    let word = t.split_whitespace().next().unwrap_or("");
    WORDS.contains(&word) || t.starts_with("[#")
}

/// The note for one highlight: its words, then a small link to the passage in the article.
pub fn highlight_note(h: &Highlight) -> String {
    let text = guard(&defuse(&h.text));
    let link = h.link.trim();
    if link.is_empty() || !(link.starts_with("https://") || link.starts_with("http://")) {
        return text;
    }
    format!("{text} [↗]({})", safe_url(link))
}

/// The words of a highlight note without its link, to tell whether a passage is on the page.
fn words_of(note: &str) -> String {
    let t = note.trim();
    let t = match t.rfind(" [↗](") {
        Some(i) if t.ends_with(')') => &t[..i],
        _ => t,
    };
    t.replace('\u{200b}', "").split_whitespace().collect::<Vec<_>>().join(" ").to_lowercase()
}

/// The article's page name: its cleaned title (no site name at the end), without what can't be in
/// a page name; the site's address when there's no title.
fn page_name(clip: &Clip) -> String {
    let site = if clip.site.trim().is_empty() { crate::capture::host(&clip.url) } else { clip.site.trim().to_string() };
    let t = crate::capture::clean_title(&clip.title, &site, &clip.url);
    let t = t.replace("[[", "(").replace("]]", ")").replace(['[', ']'], "").replace('#', "").replace(['\n', '\r'], " ");
    let t = t.trim().trim_end_matches('.').trim().to_string();
    if t.is_empty() {
        crate::capture::host(&clip.url)
    } else {
        t
    }
}

/// File the highlights of `clip` on its article's page in the notes folder `app` has open; `today`
/// names the date bullet. The page: the one whose `source::` is this article (however its
/// address is written, `normalize_url`), else the page named like the article if it has no
/// `source::` of another article (he may have filed it by hand), else a new page (named with the
/// site after it, "Title (Kitchen Weekly)", when another article has the name).
pub fn file_clip(app: &mut App, clip: &Clip, today: Date) -> Result<Filed, String> {
    let notes: Vec<String> = clip.highlights.iter().map(highlight_note).filter(|n| !n.trim().is_empty()).collect();
    if notes.is_empty() {
        return Err("No highlights to add.".into());
    }
    if !(clip.url.starts_with("https://") || clip.url.starts_with("http://")) {
        return Err("Only highlights from web pages (http or https) can be added.".into());
    }
    let want = normalize_url(&clip.url);
    for _ in 0..3 {
        app.rescan();
        let day = format!("[[{}]]", app.vault.config.journal_title(today));
        let (name, rel, exists, title) = find_page(app, clip, &want)?;
        let path = app.root.join(&rel);
        if !exists {
            let mut start = String::new();
            if let Some(t) = &title {
                start.push_str(&format!("title:: {t}\n"));
            }
            start.push_str("tags:: [[quick capture]]\n");
            start.push_str(&format!("source:: {}\n", crate::capture::md_link(&clip.url, &clip.title, &clip.site)));
            let mut doc = split_doc(&start);
            doc.preamble.push('\n');
            let added = add_under_day(&mut doc.blocks, &day, &notes);
            let text = join_doc(&doc);
            if write_atomic_checked(&path, &text, Expect::Missing)? {
                app.rescan();
                return Ok(Filed { page: name, rel, added, skipped: notes.len() - added, new_page: true });
            }
            continue; // a file turned up there meanwhile: look again
        }
        let before = std::fs::read(&path).map_err(|e| format!("Couldn't read {rel} ({e}), so nothing was added. If it's on Google Drive, check it's available offline."))?;
        let cur = std::str::from_utf8(&before).map_err(|_| format!("{rel} isn't plain UTF-8 text, so nothing was added."))?;
        let mut doc = split_doc(cur);
        let added = add_under_day(&mut doc.blocks, &day, &notes);
        if added == 0 {
            return Ok(Filed { page: name, rel, added: 0, skipped: notes.len(), new_page: false });
        }
        let mut text = join_doc(&doc);
        if cur.starts_with('\u{feff}') {
            text.insert(0, '\u{feff}');
        }
        if write_atomic_checked(&path, &text, Expect::Bytes(&before))? {
            app.rescan();
            return Ok(Filed { page: name, rel, added, skipped: notes.len() - added, new_page: false });
        }
    }
    Err("The article's page kept changing while the highlights were being added (another program is saving it), so nothing was added. Try again in a moment.".into())
}

/// (page name, file, file there?, a `title::` its new file needs)
fn find_page(app: &App, clip: &Clip, want: &str) -> Result<(String, String, bool, Option<String>), String> {
    // 1. the page whose source:: is this article
    let mut by_source: Vec<String> = app
        .vault
        .pages_with_page_prop("source")
        .into_iter()
        .filter(|(_, v)| source_url(v).is_some_and(|u| normalize_url(&u) == want))
        .map(|(n, _)| n)
        .collect();
    by_source.sort_by_key(|n| n.to_lowercase());
    if let Some(n) = by_source.first() {
        let t = app.page_target(n)?;
        if !t.journal {
            return Ok((t.name, t.rel, t.exists, t.title));
        }
    }
    // 2. the page named like the article, unless it's another article's (or a journal day)
    let base = page_name(clip);
    let site = if clip.site.trim().is_empty() { crate::capture::host(&clip.url) } else { clip.site.trim().to_string() };
    let mut names = vec![base.clone(), format!("{base} ({site})")];
    for i in 2..=9 {
        names.push(format!("{base} ({site}) ({i})"));
    }
    for n in names {
        let t = match app.page_target(&n) {
            Ok(t) => t,
            Err(_) => continue,
        };
        if t.journal {
            continue;
        }
        if !t.exists {
            return Ok((t.name, t.rel, false, t.title));
        }
        let other = app
            .vault
            .pages_with_page_prop("source")
            .into_iter()
            .find(|(p, _)| p.eq_ignore_ascii_case(&t.name))
            .and_then(|(_, v)| source_url(&v))
            .is_some_and(|u| normalize_url(&u) != want);
        if !other {
            return Ok((t.name, t.rel, true, t.title));
        }
    }
    Err(format!("Couldn't find a free page name for “{base}”, so nothing was added."))
}

/// Put `notes` under the top-level `day` bullet (made at the page's end if it isn't there), after
/// what that bullet already holds. Passages the page has anywhere already are left out. Returns
/// how many were added.
fn add_under_day(blocks: &mut Vec<DocBlock>, day: &str, notes: &[String]) -> usize {
    let mut seen: std::collections::HashSet<String> = blocks.iter().map(|b| words_of(&b.text)).collect();
    let fresh: Vec<&String> = notes.iter().filter(|n| seen.insert(words_of(n))).collect();
    if fresh.is_empty() {
        return 0;
    }
    let at = blocks.iter().position(|b| b.depth == 0 && !b.plain && b.text.trim().eq_ignore_ascii_case(day));
    let (insert, depth) = match at {
        Some(i) => {
            // after the date bullet's last sub-note
            let mut end = i + 1;
            while end < blocks.len() && blocks[end].depth > 0 {
                end += 1;
            }
            (end, 1)
        }
        None => {
            // a fresh journal-style empty last bullet ("-") makes way
            if blocks.last().is_some_and(|b| b.depth == 0 && b.text.trim().is_empty()) {
                blocks.pop();
            }
            blocks.push(DocBlock { depth: 0, text: day.to_string(), raw: None, plain: false });
            (blocks.len(), 1)
        }
    };
    let n = fresh.len();
    for (k, note) in fresh.into_iter().enumerate() {
        blocks.insert(insert + k, DocBlock { depth, text: note.clone(), raw: None, plain: false });
    }
    n
}

// ---------------------------------------------------------------- highlights already in the notes
// (Build 46, he asked: "Can't I just also see what is already highlighted?") The extension marks
// again, on the article itself, the passages his notes already hold for it, and the phone's share
// pop-up lists them. Read only: nothing here writes.

/// One passage already in the notes: its plain words (as the page shows them, to be found again)
/// and the link to its spot, when the note has one.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct KeptHighlight {
    pub plain: String,
    pub link: String,
}

/// The article's page in the notes ("" when there's none) and the passages on it, in its order.
#[derive(Debug, Clone, Serialize, PartialEq, Default)]
pub struct Kept {
    pub page: String,
    pub highlights: Vec<KeptHighlight>,
}

/// The most passages handed back for one article.
pub const MAX_KEPT: usize = 500;
/// The most article addresses handed back (the extension keeps the list to know, without asking
/// thinky on every page he opens, which pages have highlights).
pub const MAX_ARTICLES: usize = 20_000;
/// The most bytes the article list takes as JSON: the browser takes at most 1 MB in one message
/// from thinky, so the list stops well before it, with room for the rest of the answer.
pub const MAX_ARTICLES_BYTES: usize = 900_000;

/// Every article the notes have a page for (a `source::` web address), as `normalize_url` writes
/// them, sorted, each once.
pub fn article_urls(app: &App) -> Vec<String> {
    let mut v: Vec<String> = app
        .vault
        .pages_with_page_prop("source")
        .into_iter()
        .filter_map(|(_, v)| source_url(&v))
        .filter(|u| u.starts_with("https://") || u.starts_with("http://"))
        .map(|u| normalize_url(&u))
        .collect();
    // and the articles of quick captures still waiting in the journal
    let template = &app.vault.config.capture_text;
    for (_, note) in app.vault.capture_notes(&capture_page(app)) {
        if capture_rest(template, note).is_some() {
            v.extend(web_addresses(note).iter().map(|u| normalize_url(u)));
        }
    }
    v.sort();
    v.dedup();
    v.truncate(MAX_ARTICLES);
    // (each address as JSON text, with its comma)
    let mut bytes = 2;
    let fits = v
        .iter()
        .take_while(|u| {
            bytes += serde_json::to_string(u).map_or(usize::MAX / 2, |j| j.len()) + 1;
            bytes <= MAX_ARTICLES_BYTES
        })
        .count();
    v.truncate(fits);
    v
}

/// The passages kept for the article at `url`: the notes on each page whose `source::` is that
/// article (the page made by `file_clip`, or one he filed by hand), except date bullets, and each
/// as plain words. Pages that can't be read are passed over.
pub fn kept_highlights(app: &App, url: &str) -> Kept {
    let want = normalize_url(url);
    let mut out = Kept::default();
    if !(want.starts_with("https://") || want.starts_with("http://")) {
        return out;
    }
    let mut pages: Vec<String> = app
        .vault
        .pages_with_page_prop("source")
        .into_iter()
        .filter(|(_, v)| source_url(v).is_some_and(|u| normalize_url(&u) == want))
        .map(|(n, _)| n)
        .collect();
    pages.sort_by_key(|n| n.to_lowercase());
    let mut seen = std::collections::HashSet::new();
    for name in pages {
        let t = match app.page_target(&name) {
            Ok(t) if t.exists && !t.journal => t,
            _ => continue,
        };
        let text = match std::fs::read_to_string(app.root.join(&t.rel)) {
            Ok(s) => s,
            Err(_) => continue,
        };
        if out.page.is_empty() {
            out.page = t.name.clone();
        }
        for b in split_doc(&text).blocks {
            let line = b.text.trim();
            // a date bullet ("[[November 12th, 2026]]") holds passages; it isn't one
            if line.starts_with("[[") && line.ends_with("]]") && !line[2..line.len() - 2].contains("]]") {
                continue;
            }
            let (plain, link) = plain_words(&b.text, &want);
            if plain.chars().count() < 3 || !seen.insert(plain.to_lowercase()) {
                continue;
            }
            out.highlights.push(KeptHighlight { plain, link });
            if out.highlights.len() >= MAX_KEPT {
                return out;
            }
        }
    }
    // (he asked, Nov 12: "is it possible to check the quick captures on the journal as well?")
    // Quick captures not yet filed onto the article's page: a journal note written the capture way
    // (`capture_rest`) that links to this article. Its words, without the capture's own parts.
    let template = &app.vault.config.capture_text;
    for (day, note) in app.vault.capture_notes(&capture_page(app)) {
        let Some(rest) = capture_rest(template, note) else { continue };
        let Some(spot) = web_addresses(note).into_iter().find(|u| normalize_url(u) == want) else { continue };
        let (plain, link) = plain_words(rest, &want);
        if plain.chars().count() < 3 || !seen.insert(plain.to_lowercase()) {
            continue;
        }
        if out.page.is_empty() {
            out.page = day.to_string();
        }
        let link = if link.is_empty() && spot.contains("#:~:text=") { spot } else { link };
        out.highlights.push(KeptHighlight { plain, link });
        if out.highlights.len() >= MAX_KEPT {
            return out;
        }
    }
    out
}

/// The page quick captures go to when they don't go to today's journal ("" when they do).
fn capture_page(app: &App) -> String {
    let c = &app.vault.config;
    if c.capture_today { String::new() } else { c.capture_page.clone() }
}

/// A journal note written by quick capture: its words after the capture's own beginning, or None
/// when it isn't one. The beginning is the quick capture template's part before `{text}` (his own:
/// "**{time}** [[quick capture]]: #inbox "), with any time and date in it; when the template has
/// changed since, a beginning of only a bold time, page links ("[[quick capture]]") and tags
/// ("#inbox"), with a ":" after them, also counts.
pub fn capture_rest<'a>(template: &str, note: &'a str) -> Option<&'a str> {
    if let Some(rest) = template_rest(template, note) {
        return Some(rest);
    }
    // the fallback: at least one page link and the rest of that beginning
    let mut s = note.trim_start();
    let mut links = 0;
    loop {
        let t = s.trim_start();
        let t = t.strip_prefix(':').unwrap_or(t).trim_start();
        if let Some(inner) = t.strip_prefix("[[") {
            match inner.find("]]") {
                Some(e) if !inner[..e].contains('[') => {
                    links += 1;
                    s = &inner[e + 2..];
                    continue;
                }
                _ => {}
            }
        }
        if t.starts_with("**") {
            let after = strip_capture_time(t);
            let after = if after.len() == t.len() { strip_capture_time_colon(t) } else { after };
            if after.len() < t.len() {
                s = after;
                continue;
            }
        }
        if let Some(tag) = t.strip_prefix('#') {
            let n = tag.find(|c: char| c.is_whitespace() || c == ':').unwrap_or(tag.len());
            if n > 0 && !tag.starts_with('[') {
                s = &tag[n..];
                continue;
            }
        }
        s = t;
        break;
    }
    (links > 0).then_some(s)
}

/// "**17:50**: words" (the default template's "[[quick capture]] **{time}**: {text}") → "words".
fn strip_capture_time_colon(t: &str) -> &str {
    let Some(i) = t.find("**:") else { return t };
    let fixed = format!("{} {}", &t[..i + 2], &t[i + 3..]);
    let r = strip_capture_time(&fixed);
    if r.len() == fixed.len() {
        return t;
    }
    // the same words, found again in `t`
    &t[t.len() - r.len()..]
}

/// The template's beginning (before `{text}`) matched against the note: literal parts as written,
/// `{time}` as digits and colons (and "am"/"pm"), `{date}` as anything up to the next literal part.
pub(crate) fn template_rest<'a>(template: &str, note: &'a str) -> Option<&'a str> {
    let head = &template[..template.find("{text}")?];
    let mut s = note.trim_start();
    let mut rest = head.trim_start();
    while !rest.is_empty() {
        if let Some(r) = rest.strip_prefix("{time}") {
            let n = s.find(|c: char| !(c.is_ascii_digit() || c == ':')).unwrap_or(s.len());
            if n == 0 {
                return None;
            }
            s = &s[n..];
            for ampm in [" am", " pm", " AM", " PM", "am", "pm", "AM", "PM"] {
                if let Some(t) = s.strip_prefix(ampm) {
                    s = t;
                    break;
                }
            }
            rest = r;
        } else if let Some(r) = rest.strip_prefix("{date}") {
            let lit_end = r.find('{').unwrap_or(r.len());
            let lit = &r[..lit_end];
            if lit.trim().is_empty() {
                return None;
            }
            let at = s.find(lit)?;
            s = &s[at..];
            rest = r;
        } else if rest.starts_with("{url}") {
            return None;
        } else {
            // (past the first character, whatever its size: a template may start with "📌"; review claim 9a)
            let first = rest.chars().next().map_or(1, char::len_utf8);
            let n = rest[first..].find('{').map_or(rest.len(), |k| k + first);
            let lit = &rest[..n];
            // spaces in the template stand for any spaces in the note
            let want = lit.trim_end();
            s = s.strip_prefix(want)?;
            if lit.len() > want.len() {
                if !(s.is_empty() || s.starts_with(char::is_whitespace)) {
                    return None;
                }
                s = s.trim_start();
            }
            rest = &rest[n..];
        }
    }
    Some(s.trim_start())
}

/// The web addresses in a note: Markdown links' and bare ones, as written (a text fragment kept).
pub fn web_addresses(note: &str) -> Vec<String> {
    let mut out = vec![];
    let mut rest = note;
    while let Some(i) = rest.find("http") {
        let tail = &rest[i..];
        if !(tail.starts_with("https://") || tail.starts_with("http://")) {
            rest = &tail[4..];
            continue;
        }
        let inside_link = rest[..i].ends_with("](");
        // a link's address ends at its own ")" (it may hold "(…)" pairs, as text fragments do)
        let mut depth = 0i32;
        let mut end = tail.len();
        for (k, c) in tail.char_indices() {
            match c {
                c if c.is_whitespace() => {
                    end = k;
                    break;
                }
                '(' => depth += 1,
                ')' if depth == 0 => {
                    end = k;
                    break;
                }
                ')' => depth -= 1,
                ']' | '>' | '"' if !inside_link => {
                    end = k;
                    break;
                }
                _ => {}
            }
        }
        let u = tail[..end].trim_end_matches(['.', ',', ';']);
        out.push(u.to_string());
        rest = &tail[end..];
    }
    out
}

/// A note's text without a quick capture's bold time at its start: "**22:19** words" → "words"
/// (also "**9:05**", "**22:19:05**", and "**22:19**" with nothing after it → ""). Anything else is
/// handed back as it is.
fn strip_capture_time(t: &str) -> &str {
    let s = t.trim_start();
    let Some(rest) = s.strip_prefix("**") else { return t };
    let Some(end) = rest.find("**") else { return t };
    let time = &rest[..end];
    let parts: Vec<&str> = time.split(':').collect();
    let ok = (parts.len() == 2 || parts.len() == 3)
        && (1..=2).contains(&parts[0].len())
        && parts[1..].iter().all(|p| p.len() == 2)
        && parts.iter().all(|p| p.chars().all(|c| c.is_ascii_digit()));
    if !ok {
        return t;
    }
    let after = &rest[end + 2..];
    // only when the time stands alone: "**22:19**" followed by a space or nothing
    if !(after.is_empty() || after.starts_with(char::is_whitespace)) {
        return t;
    }
    after.trim_start()
}

/// A note's words as a web page shows them: no property lines, invisible spaces, Markdown marks or
/// pictures; a link as its words, except one to the article itself (a hand-filed note's "from
/// [Title](address)"), which goes; the " [↗](spot)" link given back on its own.
fn plain_words(note: &str, want: &str) -> (String, String) {
    let is_prop = |l: &str| {
        let l = l.trim();
        l.split_once(":: ").or_else(|| l.strip_suffix("::").map(|k| (k, ""))).is_some_and(|(k, _)| !k.is_empty() && k.chars().all(|c| c.is_alphanumeric() || c == '-' || c == '_'))
    };
    let body: Vec<&str> = note.lines().filter(|l| !is_prop(l)).collect();
    // (invisible spaces go last: "[\u{200b}[words]\u{200b}]" is words in brackets on the page, not a link)
    let mut t = body.join(" ");
    // a quick capture's time at the start ("**22:19** words", the capture template's {time}) isn't
    // on the web page, so it goes; time-like words without the bold ("10:30 the bell rang") stay
    t = strip_capture_time(&t).to_string();
    let mut link = String::new();
    if let Some(i) = t.rfind(" [↗](") {
        if t.trim_end().ends_with(')') {
            let l = t[i + " [↗](".len()..].trim_end();
            link = l[..l.len() - 1].to_string();
            if !(link.starts_with("https://") || link.starts_with("http://")) {
                link.clear();
            }
            t.truncate(i);
        }
    }
    // links and pictures, from the left: ![..](..) goes, [words](address) → words (or nothing,
    // when the address is the article's), [[page]] → page
    let mut out = String::new();
    let mut rest = t.as_str();
    while let Some(i) = rest.find('[') {
        let pic = i > 0 && rest[..i].ends_with('!');
        out.push_str(&rest[..if pic { i - 1 } else { i }]);
        let r = &rest[i..];
        if let Some(inner) = r.strip_prefix("[[") {
            if let Some(e) = inner.find("]]") {
                out.push_str(&inner[..e]);
                rest = &inner[e + 2..];
                continue;
            }
        }
        // [words](address): the first "]" after the "[" is followed by "(", and a ")" closes it
        if let Some(close) = r[1..].find(['[', ']']).map(|k| k + 1).filter(|&k| r[k..].starts_with("](")) {
            if let Some(end) = r[close..].find(')') {
                let words = &r[1..close];
                let addr = &r[close + 2..close + end];
                if !pic && !(addr.starts_with("http") && normalize_url(addr) == want) {
                    out.push_str(words);
                }
                rest = &r[close + end + 1..];
                continue;
            }
        }
        out.push('[');
        rest = &r[1..];
    }
    out.push_str(rest);
    let out = out.replace('\u{200b}', "").replace("**", "").replace("__", "").replace("==", "").replace("^^", "").replace("~~", "").replace(['*', '`'], "");
    let mut words = out.split_whitespace().collect::<Vec<_>>().join(" ");
    // a quote's "> " and a dangling " from" (a hand-filed note's "words from [Title](address)")
    if let Some(w) = words.strip_prefix("> ") {
        words = w.to_string();
    }
    if let Some(w) = words.strip_suffix(" from") {
        words = w.to_string();
    }
    (words.trim().to_string(), link)
}

// ---------------------------------------------------------------- talking to the extension

/// The name the browser knows the receiver by (its native messaging host), and the only extensions
/// it answers: the one in `browser/` loaded unpacked (its fixed id comes from the public key in its
/// manifest), and the same extension installed from the Edge Add-ons store and the Chrome Web Store
/// (each store gives it an id of its own).
pub const HOST_NAME: &str = "com.srikanth.leanoutliner";
pub const EXTENSION_ID: &str = "fjgdgmpheeihnlbpmbajkmoapjfieggg";
pub const EDGE_STORE_ID: &str = "cpdmmmcipjfebaemgdnbamipolboaokn";
pub const CHROME_STORE_ID: &str = "ggainimehhgjmblabbjkiemfhhlhcgnk";
pub const EXTENSION_IDS: [&str; 3] = [EXTENSION_ID, EDGE_STORE_ID, CHROME_STORE_ID];
/// The extension's pages in the two stores (they open once it is published there).
pub const EDGE_STORE_URL: &str = "https://microsoftedge.microsoft.com/addons/detail/cpdmmmcipjfebaemgdnbamipolboaokn";
pub const CHROME_STORE_URL: &str = "https://chromewebstore.google.com/detail/ggainimehhgjmblabbjkiemfhhlhcgnk";

/// Is this caller's origin (`chrome-extension://<id>/`, as the browser passes it) one of ours?
pub fn is_our_origin(origin: &str) -> bool {
    origin
        .trim_end_matches('/')
        .strip_prefix("chrome-extension://")
        .is_some_and(|id| EXTENSION_IDS.contains(&id))
}

/// The host manifest the browser reads (named in the registry): this program, for our extensions only.
pub fn host_manifest(exe: &str) -> String {
    serde_json::to_string_pretty(&serde_json::json!({
        "name": HOST_NAME,
        "description": "thinky: adds highlights from the browser to your notes",
        "path": exe,
        "type": "stdio",
        "allowed_origins": EXTENSION_IDS.iter().map(|id| format!("chrome-extension://{id}/")).collect::<Vec<_>>(),
    }))
    .unwrap_or_default()
}

/// Largest message read from the extension (Edge allows 64 MB; highlights are far smaller).
pub const MAX_MESSAGE: usize = 8 * 1024 * 1024;

/// One message as Edge sends it: 4 bytes of length (this computer's byte order), then that much
/// JSON. None: nothing (more) to read, or a length over MAX_MESSAGE. A message that isn't JSON
/// comes back as JSON null (answered "not understood").
pub fn read_message(r: &mut impl std::io::Read) -> Option<serde_json::Value> {
    let mut len = [0u8; 4];
    r.read_exact(&mut len).ok()?;
    let n = u32::from_ne_bytes(len) as usize;
    if n > MAX_MESSAGE {
        return None;
    }
    let mut buf = vec![0u8; n];
    r.read_exact(&mut buf).ok()?;
    Some(serde_json::from_slice(&buf).unwrap_or(serde_json::Value::Null))
}

/// One answer, framed the same way.
pub fn message_bytes(v: &serde_json::Value) -> Vec<u8> {
    let body = serde_json::to_vec(v).unwrap_or_default();
    let mut out = (body.len() as u32).to_ne_bytes().to_vec();
    out.extend(body);
    out
}

/// The answer to one message from the extension. `root`: the notes folder (the one last opened in
/// the app), or why there's none; `today`/`time`: this computer's clock.
///   {"cmd":"hello"}                                   → {ok, folder}
///   {"cmd":"clip", url, title, site, highlights:[{text, link}]}  → {ok, page, rel, added, skipped, new_page}
///   {"cmd":"journal", text, url, title, site}         → {ok, rel}  (the usual quick capture)
///   {"cmd":"articles"}                                → {ok, urls}  (every article with a page)
///   {"cmd":"kept", url}                               → {ok, page, highlights:[{plain, link}]}
/// Errors: {ok: false, error: words for him}.
pub fn answer(msg: &serde_json::Value, root: Result<std::path::PathBuf, String>, today: Date, time: &str) -> serde_json::Value {
    use serde_json::json;
    let res = (|| -> Result<serde_json::Value, String> {
        // (never a folder's path in an answer: the extension may show it inside the web page)
        let root = root.map_err(|e| if e.contains("can’t be reached") { "Your notes folder can’t be reached right now. If it’s on Google Drive, check that Drive is running.".to_string() } else { e })?;
        let s = |k: &str| msg.get(k).and_then(|v| v.as_str()).unwrap_or("").to_string();
        match msg.get("cmd").and_then(|v| v.as_str()).unwrap_or("") {
            "hello" => Ok(json!({ "folder": root.file_name().map(|f| f.to_string_lossy().into_owned()).unwrap_or_default() })),
            "clip" => {
                let clip: Clip = serde_json::from_value(msg.clone()).map_err(|_| "The extension sent something this version doesn't understand. Update thinky or the extension.".to_string())?;
                let mut app = App::open_read_only(&root).map_err(|e| format!("{e} So nothing was added."))?;
                Ok(serde_json::to_value(file_clip(&mut app, &clip, today)?).unwrap_or_default())
            }
            "journal" => {
                let url = s("url");
                let link = if url.starts_with("https://") || url.starts_with("http://") { crate::capture::md_link(&url, &s("title"), &s("site")) } else { String::new() };
                let text = guard(&defuse(&s("text")));
                let rel = crate::capture::capture_to_usual(&root, &text, &link, false, today, time)?;
                Ok(json!({ "rel": rel }))
            }
            "articles" => {
                let app = App::open_read_only(&root)?;
                Ok(json!({ "urls": article_urls(&app) }))
            }
            "kept" => {
                let app = App::open_read_only(&root)?;
                Ok(serde_json::to_value(kept_highlights(&app, &s("url"))).unwrap_or_default())
            }
            other => Err(format!("Unknown request “{other}”.")),
        }
    })();
    match res {
        Ok(mut v) => {
            if let Some(o) = v.as_object_mut() {
                o.insert("ok".into(), json!(true));
            }
            v
        }
        Err(e) => json!({ "ok": false, "error": e }),
    }
}

/// The receiver's whole conversation with Edge: answer each message until Edge closes the pipe
/// (a one-off `sendNativeMessage` sends one). `root` and `now` are asked per message, so each
/// answer uses the notes folder and the clock as they are then.
pub fn serve(r: &mut impl std::io::Read, w: &mut impl std::io::Write, root: impl Fn() -> Result<std::path::PathBuf, String>, now: impl Fn() -> (Date, String)) {
    while let Some(msg) = read_message(r) {
        let (today, time) = now();
        let a = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| answer(&msg, root(), today, &time)))
            .unwrap_or_else(|_| serde_json::json!({ "ok": false, "error": "thinky ran into a problem; nothing was added." }));
        if w.write_all(&message_bytes(&a)).and_then(|_| w.flush()).is_err() {
            return;
        }
    }
}
