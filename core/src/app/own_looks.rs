//! Looks of his own (0.7.1, he asked, Dec 22, 2026): small text files of colours in the notes folder,
//! `<thinky's own folder>/looks/*.txt`, so they come along to every device that has the folder. Here only
//! the files: read, with limits, and a new one made. What their words mean is the page's part
//! (ui/own-looks.js, which takes ten named plain colours and nothing else).

use super::safety::real_chain;
use super::{own_dir, write_atomic_checked, App, Expect};
use serde::Serialize;
use std::io::Read;
use std::path::PathBuf;

/// At most this many are offered (by name, A to Z).
const MOST: usize = 12;
/// A colours file is a few hundred bytes; a bigger one isn't one.
const MAX_BYTES: u64 = 8 * 1024;

#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct OwnLook {
    /// The file's name, "my-colours.txt".
    pub file: String,
    pub text: String,
}

impl App {
    /// The folder they are in, when it's there: a real folder, never a link to somewhere else.
    fn looks_dir(&self, make: bool) -> Result<PathBuf, String> {
        real_chain(&self.root, &[own_dir(&self.root), "looks"], make)
    }

    /// The colours files. One that is too big, isn't text or is a link is left out; one that can't be
    /// read just now (a synced drive offline) is an error, so the page keeps the looks it has.
    pub fn own_looks(&self) -> Result<Vec<OwnLook>, String> {
        if !self.root.is_dir() {
            return Err("The notes folder can't be reached just now.".into());
        }
        let gone = |e: &std::io::Error| e.kind() == std::io::ErrorKind::NotFound;
        if std::fs::symlink_metadata(self.root.join(own_dir(&self.root)).join("looks")).is_err_and(|e| gone(&e)) {
            return Ok(Vec::new());
        }
        let entries = std::fs::read_dir(self.looks_dir(false)?).map_err(|e| e.to_string())?;
        let mut names: Vec<(String, PathBuf)> = entries
            .flatten()
            .filter(|e| e.file_type().is_ok_and(|t| t.is_file()))
            .filter_map(|e| Some((e.file_name().into_string().ok()?, e.path())))
            .filter(|(n, _)| !n.starts_with('.') && n.to_ascii_lowercase().ends_with(".txt"))
            .collect();
        names.sort();
        let mut looks = Vec::new();
        for (file, p) in names {
            let mut bytes = Vec::new();
            match std::fs::File::open(p).and_then(|f| f.take(MAX_BYTES + 1).read_to_end(&mut bytes)) {
                Err(e) if gone(&e) => continue,
                r => r.map_err(|e| e.to_string())?,
            };
            if let Some(text) = String::from_utf8(bytes).ok().filter(|t| t.len() as u64 <= MAX_BYTES) {
                looks.push(OwnLook { file, text: text.trim_start_matches('\u{feff}').to_string() });
            }
        }
        looks.truncate(MOST);
        Ok(looks)
    }

    /// A new colours file holding `text`, never over one that's there: "my-colours.txt", else
    /// "my-colours-2.txt"… Returns its name.
    pub fn new_own_look(&self, text: &str) -> Result<String, String> {
        if text.len() as u64 > MAX_BYTES {
            return Err("That's too long for a colours file.".into());
        }
        if self.own_looks()?.len() >= MOST {
            return Err(format!("There are already {MOST} looks of your own."));
        }
        let dir = self.looks_dir(true)?;
        for n in 1..100 {
            let file = if n == 1 { "my-colours.txt".to_string() } else { format!("my-colours-{n}.txt") };
            if write_atomic_checked(&dir.join(&file), text, Expect::Missing)? {
                return Ok(file);
            }
        }
        Err("Couldn't find a free name for the colours file.".into())
    }

    /// Where a colours file is (to show it in Explorer): only one `own_looks` lists.
    pub fn own_look_file(&self, file: &str) -> Result<PathBuf, String> {
        self.own_looks()?.iter().find(|l| l.file == file).ok_or("That colours file isn't there any more.")?;
        Ok(self.looks_dir(false)?.join(file))
    }
}
