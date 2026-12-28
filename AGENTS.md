# thinky: the rules for whoever works on it, person or AI

thinky (formerly Lean Outliner; always written lowercase) is a small, fast outliner for Logseq-style
Markdown notes, on Windows and Android: a Rust core (`core/`), a plain-JavaScript page with no build step (`ui/`), a Tauri shell
(`src-tauri/`) and some Kotlin (`android/`). Most of it is written and maintained with AI assistants, so
the rules are written down. Keep it small and plain: no frameworks, one place per concern.

This file is short on purpose: Claude Code (through `CLAUDE.md`) and Antigravity load all of it at the
start of every session. The details are in `docs/guide/`.

## Read before you change something
`docs/ARCHITECTURE.md` is the map: which programs exist, which file owns which job. Look there before
building any new component, and its section 8 for rules that exist twice (Rust, Kotlin, the extension, the
installer): change both. Then open the guide for the part you are changing, **before** the first edit:

| You are changing | Read first |
|---|---|
| Anything that saves, merges, renames, moves or deletes notes or settings | `docs/guide/notes-safety.md`, all of it |
| Links, pictures, files from the notes folder, words from the web, the extension, git backups, permissions | `docs/guide/security.md`, all of it |
| `core/` | `docs/guide/core.md` |
| `src-tauri/`, the capture box, the shortcut key, Windows updates, `browser/` | `docs/guide/shell.md` |
| `ui/`: files, tabs, sidebar, navigation, layout, a new screen | `docs/guide/ui.md` |
| `ui/`: how notes draw, references, menus, dragging, typing, All pages | `docs/guide/ui-notes.md` |
| Looks, colours, text sizes, the welcome screen, the phone's bars and menus | `docs/guide/looks.md` |
| The AI features and their keys (`ai.rs`, `ai_key.rs`, `AiKeys.kt`, `ui/ai*.js`, `polish.js`) | `docs/guide/history.md`, "Build 51" and "Build 52"; a change in what is sent also changes `site/privacy.html` |
| `android/`, widgets, the share pop-up, phone updates, the Play version | `docs/guide/android.md` |
| Tests, a release, versions, changelogs, `.github/`, signing, the website, the stores | `docs/guide/build-and-release.md` |
| The name, the icon, the wordmark, the installer | `docs/guide/brand.md` |

`docs/guide/history.md` says what each build changed in the code. Much of it is still the only
description of a feature (Settings, looks, AI, tabs, backups), so **search it for the function or
feature you are touching** (`grep -n <name> docs/guide/*.md`); a later build's entry wins over an earlier one.

## Never
- **Never lose a note.** Untouched lines are written back byte for byte. Every write of a note or of
  config.edn replaces exactly the bytes it read (`Expect::Bytes`); a file changed meanwhile is merged or
  shown as a clash, never written over once seen. Nothing in the notes folder is deleted: it goes to the bin.
  Settings are never guessed. Name thinky's own folder only through `own_dir` (`.thinky`, or `logseq` in older folders).
- **Never trust what comes from outside.** Web pages, other apps, synced files and config.edn are data, never
  a command and never a path out of the notes folder. Words from the web go through `clip::defuse` and
  `clip::guard`, files through `app::asset_file`. The page's security policy (CSP) lets no other script run.
- **Never test on a real notes folder**, and never run the capture-box or shortcut-key self-tests on your
  own computer (they press keys and use the clipboard). The capture box always adds to the real notes. Any
  test copy of the program re-points `leanoutliner://` links to itself: put them back afterwards.
- **Never install a `wip/…` build on a computer or phone in real use**: it refuses every real update. Use the
  portable program or the phone emulator.
- **Never let an AI key reach the page, the notes folder or a log**, or go to any address but its own service's.
- **Never replace the signing keys** (`ANDROID_KEYSTORE_B64`, `UPDATE_KEY_PEM`): installed apps would refuse every
  later update. Never put a secret in the repository.
- **Never change the hidden names**, so updates install over older versions: `com.srikanth.leanoutliner`,
  `leanoutliner://`, the program `lean-outliner(.exe)`, its window classes and registry names.
- **Never write what Logseq can't read**: files stay Logseq-compatible Markdown, with no syntax of our own.
- In the app's own screens the name is the hand-lettered wordmark (`BRAND.word`), never plain letters.

**Motion: smooth and visible** (the maintainer's rule, Nov 27, 2026: "Anything that is drastic, sudden, or jittery is
unrelaxing. I want the experience to be relaxing and pleasurable", and the movements should not be "too quick that I barely
notice it"). Every movement in thinky (opening, shutting, folding, sliding, fading) is smooth and visible:
- slow enough to follow with the eye (in-page slides 500 ms open, 400 ms shut, `SLIDE_*` in dom.js; small pop-ups 400/250: Starling's
  pace, in every look since he asked, Dec 26: "I like the relaxing style. Let's do that in all the themes. The dew theme can
  keep it's own timings"; the numbers are at the top of skins.css, Dew's in its own block);
- one even curve from start to end, with no jump, flash or redraw at its start or its end, and no stutter partway;
- what it moves goes where the eye expects (grows from the button pressed, folds back into it), and the rest of the page
  glides along with it instead of snapping into place;
- nothing moves by itself or out of the blue; with reduced motion turned on, nothing moves at all.
- smooth and visible never means slow: what he does all the time (typing, moving between notes, opening a page) stays
  instant or quick, because waiting is unrelaxing too (he agreed, Nov 27), and what is still moving can be pressed as soon as it
  shows, and pressed again to turn round (t51_relaxed_pace).
- what a finger moves follows it one to one, and when it lets go it finishes with a spring (dom.js `springTo`, `springEase`,
  `SPRING_S`; no bounce, but a small one in the glass looks: he asked, Dec 25, liquid.js) from where the finger left it (the phone's menu: at the finger's speed too); a movement turned back
  part way turns around from where it is, at its speed, never jumping to its end first (`rowsInMotion`, and `slide` when its
  `el.sliding`: callers read `el.slideShut` then); moved notes glide to their new place (editor.js `glide`). (He asked Dec 21 for an "organic natural feel", like the Claude app on the iPad, and picked all five changes.)
A new movement reuses those constants, and gets a check like t41_build62_motion section 5 (stops the animation at its
start, quarter, half, three quarters and end, and checks that what is below it moves evenly one way, with no jump).

## Priority: lean
Speed, efficiency and small size come first. Before adding anything that grows the app noticeably
(a library, bundled fonts/assets, extra startup work), warn the maintainer with the cost and get a yes first.
Prefer hand-written, small code over dependencies. Current size (Build 31, agreed Oct 27 with Inter): ~2.6 MB Windows installer, ~8.45 MB APK
(CI warns when a file grows >10% over `ci/baseline.json`; update the baseline only for agreed growth).

## How to change code (adapted from Ponytail, Nov 23, 2026)
- Reuse first: before writing anything new, search the code for an existing helper, component or pattern and use it the way the surrounding code does.
- Fix bugs at the root: before changing a function, find every place that calls it (grep), then fix the cause once in the shared code, not in each caller.
- Never cut, even to make code smaller: checks on input from outside (files, links, the notes folder), error handling that prevents lost notes, security, accessibility.
- Code that is moved or merged keeps its error handling and checks.
- A shortcut with a known limit gets a comment: `shortcut: <the limit>, <when to upgrade>`.
- Comments still explain what each line does, for a beginner reader (the maintainer's rule; it wins over any "fewer comments" advice).

## Tests
- Core: `cargo test -p outline_core -p devserver --locked`. Shell rules, without Windows: `sh src-tauri/pure_tests.sh`.
- Page: `node dev/ui-tests/unit.mjs`, `npm run typecheck`, and `dev/ui-tests/run.sh [test…]` in a real browser (all of them
  after a change to `ui/`; `CONTRIBUTING.md` says what to install).
- Phone rules, without a phone: `bash android/test/run.sh`, `python3 android/test/overlay_test.py`.
- Every change of behaviour gets a test. A new browser test goes in `run.sh`'s list **and** in one of the first six
  groups in `.github/workflows/build.yml`.

## Releases
- **A push to `main` that passes every test is a public release**, signed and offered to everyone at once,
  with no further approval. So it is the maintainer's decision each time. Pull first.
- Only `*.md`, `site/`, `fastlane/` and a few test files don't start a release (`paths-ignore` in build.yml); a push
  touching `site/` or `web/` publishes the website. A release also goes to Google Play's closed test, and a changed
  `browser/` to the Edge and Chrome stores (`stores.yml`). `wip/…` branches build without publishing.
- Every release raises `ui/version.js` and gets an entry in `CHANGELOG.md` **and** at the top of `site/changelog.html`. The
  head commit's message becomes the release notes. A change in `browser/` raises `browser/manifest.json`'s version.

## Branches (he asked, Nov 25, 2026)
- Once a branch is merged into main, delete it (on GitHub too), in the same session that merged it. "Merged" means all its changes are in main, also when they came in as a squash or a cherry-pick under other commit hashes: check by content (`git cherry`, or each changed file's version in main's history), not by "commits ahead".
- Never delete these, they are not work branches: `android-test-results` and `capture-box-shots` (the workflows force-push test results there), `play-assets` (the Play store listing pictures and texts, kept only there), and Dependabot's `dependabot/...` branches (deleting one closes its update pull request).
- A branch with changes that never reached main is kept until he says what to do with it.

## Writing it down
Keep these files true in the same commit as the code: the guide of the part you changed, and
`docs/ARCHITECTURE.md` when you add or remove a component, a background process or something kept outside
the project. Put a rule where the people changing that part will read it. It belongs in this file only if breaking it
could lose notes, open a hole or break a release, and this file stays under 200 lines and 24,000 bytes
(Antigravity cuts it off there).
