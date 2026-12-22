# Contributing

Thanks for wanting to help. A few things keep thinky what it is:

- **Lean first.** It stays small and fast: no frameworks, few dependencies, no build step for the
  page. A change that adds a library, bundled files or start-up work needs a good reason; say what
  it costs (size, memory, time) in the pull request.
- **Never lose a note.** Saves keep untouched lines byte for byte, merge changes made elsewhere, and
  never write over a file unseen. Read `docs/guide/notes-safety.md` before touching how notes are saved.
- **Ask before a big one.** For a new feature, open an issue first, so you don't build something that doesn't fit.
  thinky has no accounts, server or plug-ins, and works on plain Markdown files only.

## Try it with sample notes

You need Rust (stable) and Python 3 with Pillow (`python3 -m pip install pillow`). No Windows, no phone.

```
python3 dev/ui-tests/make_vault.py /tmp/thinky-sample    # makes sample notes (it empties that folder first)
cargo run -p devserver -- /tmp/thinky-sample             # then open http://127.0.0.1:8765
```

This is the real page and the real core, so most changes can be made and seen this way: reload after a change in
`ui/`, start it again after one in `core/`. Never point it, or a test, at a real notes folder.

## Tests

Run the ones for what you changed, and add a test for it:

| You changed | Run |
|---|---|
| `core/` | `cargo test -p outline_core -p devserver` |
| `ui/` | `node dev/ui-tests/unit.mjs`, `npm ci --ignore-scripts && npm run typecheck`, and the browser tests below |
| `src-tauri/` | `sh src-tauri/pure_tests.sh` (no Windows needed); on Windows also `cargo test -p lean-outliner --lib` |
| `android/` | `bash android/test/run.sh` (Java 17, and `kotlinc` or Gradle) and `python3 android/test/overlay_test.py` |
| `scripts/` | `python3 scripts/<name>_test.py` |

**Browser tests:** `dev/ui-tests/run.sh` runs all of them, `dev/ui-tests/run.sh t3_pages` one. They need bash (Git Bash on
Windows), Pillow, and Playwright in the folder `/opt/npm-tools`:

```
sudo mkdir -p /opt/npm-tools && sudo chown "$USER" /opt/npm-tools
npm install --prefix /opt/npm-tools playwright@1.63.0
/opt/npm-tools/node_modules/.bin/playwright install chromium
```

On Windows that folder is `C:\opt\npm-tools`; run the last two lines in PowerShell, with that path.

The check on a pull request (`.github/workflows/pr.yml`) runs all of this and Clippy, but not the
browser tests or the Windows-only one, so please run those yourself and say so.

## Your pull request

- `AGENTS.md` has the rules and says which guide in `docs/guide/` to read for each part. AI assistants are welcome; the
  same rules hold for what they write, and you answer for it.
- Leave `ui/version.js`, `CHANGELOG.md` and `site/changelog.html` alone. The maintainer changes them with each release, and
  a push to `main` that passes every test is a release.
- By contributing you agree that your work is released under the AGPL-3.0 like the rest of the project.
