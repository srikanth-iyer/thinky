# thinky

A small, fast, Markdown-based outliner for Windows and Android, inspired by Logseq and Obsidian.

Journals, `[[links]]`, `#tags`, `key:: value` properties, linked references, to-dos and quick
capture, on the same plain Markdown files Logseq uses. Your notes stay ordinary files in a folder
you choose; thinky has no accounts, no servers and no tracking.

**Website:** https://srikanthiyer.com/thinky/ ·
**Download:** https://github.com/srikanth-iyer/thinky/releases/latest

(Until Build 32 the app was called Lean Outliner. Since Build 35 the downloads are named thinky
(`thinky-setup.exe`, `thinky-portable.exe`, `thinky.apk`). The program's
file name and its hidden id keep the old name, so updates install over older versions.)

## Use it with your Logseq notes

thinky opens an existing Logseq folder as it is: point it at the folder that holds `pages/`,
`journals/` and `logseq/config.edn`. Nothing is imported or converted, and there is no database of
its own.

- It follows that folder's `config.edn`: where journals and pages live, the journal date and file
  name formats, favourites, the to-do workflow, quick-capture templates and shortcuts.
- It writes Logseq's own Markdown: `- ` bullets, `key:: value` properties, `[[links]]`, `#tags`,
  `((block references))`, TODO/DOING/DONE, SCHEDULED and DEADLINE. In notes written as
  bullets, lines you didn't touch are written back byte for byte, so Logseq opens every file it saves.
- Logseq can keep using the same folder, on the desktop or the phone, even while thinky has it open.
  When both change a page, thinky merges the two, or shows both for you to choose. It checks the file
  again right before each save, but a change that lands at that very moment can still be missed.
- Its safety copies sit in a hidden `.safety-…` folder inside `logseq/`, which Logseq ignores.
- A new notes folder made by thinky keeps the app's settings, backups and bin in a hidden `.thinky`
  folder, with the same files Logseq keeps in `logseq/`. To open it in Logseq too, rename `.thinky` to
  `logseq`; thinky follows the rename.

It works with Logseq's Markdown folders (Logseq 0.10 and its file-based graphs). It doesn't read
Org-mode (`.org`) files, whiteboards or Logseq's newer database version, `{{query …}}` shows as plain
text, and an Obsidian vault can't be opened where it is: a copy of its notes in `pages` and `journals`
works, with some of Obsidian's own marks shown as plain text, and editing changes a note's layout.

## What it does

- Journals, pages, `[[links]]`, `#tags`, properties, linked and unlinked references (editable in
  place), to-dos, and typo-tolerant search (Ctrl+K). Skipped journal days sit as a faint `+` that
  slides open when you want to write on one—no file is created until you type.
- Calm, smooth motion for folding notes, references, and menus, while typing and opening pages stay
  instant (with an Animations off switch in Settings).
- Safe alongside sync apps (Google Drive, with Autosync for Google Drive, or Drivesync, on the phone):
  untouched bullets write back byte for byte, changes made elsewhere merge or highlight just the
  differing words side by side, failed saves retry, and per-device safety copies feed each page's History.
- Quick capture: an instant native Windows box on a shortcut key (its helper waits in about 52 KB of memory), formatted Android
  widgets and share sheet, and an Edge/Chrome extension that sends highlights and marks passages
  already in your notes when you revisit an article.
- Optional AI, completely out of sight until you choose a provider (Claude, OpenAI, Gemini,
  OpenRouter, or offline Ollama/LM Studio) in Settings › AI. Keys stay in Windows or Android, never
  in your notes; suggestions preview in place and save nothing until you accept them.
- Tabs, two pages side by side, zip or git backups, 10 looks (light and dark), and signed updates—
  all from one small Rust core (~3 MB Windows installer).

## Building

You need Rust (stable), Node.js and, for the apps, the Tauri 2 prerequisites.

```
cargo test -p outline_core                 # the core's tests
cargo run -p devserver -- <notes folder>   # the app in a browser at http://127.0.0.1:8765 (CONTRIBUTING.md has sample notes)
dev/ui-tests/run.sh                        # the browser tests (Playwright)
npm ci && npx tauri build --bundles nsis  # the Windows installer
```

The Android app is built by CI (`.github/workflows/build.yml`). Want to change something? Start with
`CONTRIBUTING.md`; `AGENTS.md` has the rules (for people and AI assistants alike), `docs/ARCHITECTURE.md`
is the map and `docs/guide/` the details. Publishing your own version: `docs/FORKING.md`.

## Feedback and problems

Use **Settings › Help › Send feedback** in the app, or open an issue:
https://github.com/srikanth-iyer/thinky/issues. Security problems: please see `SECURITY.md`.

## Licence

thinky is free software under the GNU Affero General Public License, version 3 (`LICENSE`).
Copyright (C) 2026 Srikanth Iyer. Bundled fonts and libraries keep their own licences
(`THIRD-PARTY-NOTICES.md`).
