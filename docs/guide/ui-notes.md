# The page: notes on screen (drawing, references, menus, dragging, writing, pages)

One of the guides listed in `AGENTS.md`; read that first. "Above" and "below" can mean another guide:
search `docs/guide/`.

- Outline drawing (app.css): each level steps in by `--ind` (= the look's `--indent`, 24px, Plain 29px
  like Logseq; 20 on narrow screens). Pale lines
  (`--guide`) only: `.blk::before` draws the lines of the levels above through a row, `.blk::after` a
  note's own line (when its children show). A line leaves room by the dots (the maintainer asked, Build 32): it starts
  `--guide-gap` (8px) under the parent's dot, the same when its words wrap onto more lines or it's a
  heading (round 2: not under its last line) and stops at its last note's words (`--guide-end` above the end of that row):
  `editor.js` `blockEl` sets `--e` on the last row of a branch (the depth of the next shown row; the
  levels from `--e` to `--d` end there, a second, shorter background layer); `showThread` (the line
  under the mouse) reads the same tokens. t16_looks measures the gaps in the drawn pixels. Phones and
  narrow windows: even sides, the outline reaches out `6.5px + --bullet-w / 2` on the right, so the
  words end as far from the right edge as the dots start from the left in every look (a note with an
  arrow keeps its words 18px + that short of it). Nothing sits on a line: the fold
  arrow is left of the dot on a laptop (hover), at the right end of the first line on phones and narrow
  windows. `--bul-h` = height of the first line (headings: `editor.viewEl` sets `--hf`; `--h-grow` 0 in
  looks with a fixed line height). `--room` = the room above a heading (0.7.1, the maintainer asked): (0.35 + 1.4 × `--hf`) em,
  inside the heading's row, none on the first row; `editor.js` `lineLook` works it out, `easeRooms` sets and eases it after
  every `render()`. The website uses the same rule × 2.4 (`site/style.css` `--room`). Past the first 300 notes a long page is
  drawn 400 at a time (`drawMore`; 1,500 froze it for 0.2 s). No `:has()` in per-block rules (it slowed 3,000-block pages).
  `--bc-pad-y` (3px; Plain 2px) = the room above and below each
  note's words; with `--lh`/`--line-box` (1.5; Paper 1.65) a one-line note is 29.3px
  (Plain = Logseq: 16px words, 24px lines, 28px; Paper 34px, its own rhythm; Build 29 tightened them all
  from 34.8px). A folded note's dot is ringed in `--bullet-ring`. Dots on a laptop: hovering one shows
  a soft round patch (`--bullet-hover-bg` = the ring's colour, `--bullet-hover-size`,
  a `::before` made only while hovered) and scales it 1.2 (no animation with reduced motion; not on
  touch, not number lists). Done/cancelled to-dos: words at `--done-fade` of their colour (links too),
  line-through in that same colour (`--done-line`, currentcolor), as Logseq; a heading gets it too, the
  properties box doesn't (inline-block). Properties (`.props`, a note's and a page's): a pale rounded
  box, one `.prop` per line, tokens `--props-bg/-border/-radius/-pad/-gap/-size/-key-*/-val-ink`
  (Paper: a dashed pencilled box). The hand cursor: one `:where(...)` rule (zero weight) in app.css
  ("the hand") for links, buttons, tabs, selects, choices; a note's words keep the text cursor, the
  window buttons the arrow. Sidebar: the pages under Favourites/Recent step in 21px from their headings. Page properties sit in `.page-head` under the title; a page without any shows nothing
  there (the maintainer wanted it minimal): the ⋯ menu's "Add properties" opens the box (`renderPageProps` sets
  `box.edit`/`box.has`, `pageMenu` reads them). Properties written as the page's first note (only
  `key::` lines: Logseq's way, `parse.rs` takes them as the page's) show in that note, not again under
  the title. Journal days: `.day-head` (a small faint weekday above the date; no icon; in the Journals list a
  fold arrow, `.day-fold`). Journals list
  days are `.sheet.day` (the maintainer asked for room, like Logseq; roomier again Build 32): its padding + 30px above,
  + 32px below (18/20 on phones), `.day-body` 28px under the date (20), a day's references 36px under its
  notes (28), `--day-gap` between days (72px between cards; 32px in the looks with a hairline, Calm and Plain; on phones at
  most `--day-gap-phone`, 48px,
  ~48px each on a laptop: kept over Logseq's 48px above and 24px below, t8_phone and t16_refs check it),
  and a least height, 250px (today 400; phones 200/300; Logseq: 250/500), so short days don't crowd
  together. A day with no notes yet (`daySheet`: one empty note; often a day only other pages link to):
  `.day-body.blank`, 140px (116 on phones) under its empty note ("Click to write…", "Tap to write…" with
  `pointer: coarse`, editor.js `viewEl`), a click there edits that note, so it's plain nothing is written and
  its references sit well below. Dates are page-title size on a laptop (`--title-size`), `clamp(26px, 8vw, 34px)` on
  phones (the longest, "September 30th, 2026", fits one line in most looks). No "On this day" (the maintainer
  removed it). Go to date: a calendar button after Back and Forward in each side's strip, sharing one spot with Home
  (Build 41: the calendar on today's journal, Home elsewhere, `.at-today`; `sideNav`; the right side's
  calendar hides in a two-sided window under 940px with the sidebar showing, else the window buttons get
  pushed off), and the same shared spot beside Search in the phone bar; g d opens it under the active side's. Sheet spacing: `--sheet-pad-top`/
  `--sheet-pad-bottom`/`--sheet-gap` (Plain: no cards, equal space around the hairline between days).
  Filter rows (`.chips`, `fitChips` in views.js) stay on one line, scrolling sideways only if they must.
  The phone bar (`#topbar`) has back/forward like `#histbar`; on the Journals list, already at today,
  Home's spot shows the calendar (Go to date) instead (`App.updateHome` sets `.at-today`, also while scrolling; since
  Build 41 the laptop strip's sides too), so the buttons beside it never move. The editing toolbar (icons for every button, Italics = `*…*` as
  Ctrl+I) keeps "close keyboard" (`.tb-pin`) at its end.
  Undo/Redo follow the page's changes in order across its outlines (the Journals list has one per
  day): `Outline.snap` → `App.stepped(o)`; `App.undo/redo(from)` take the newest step of an outline
  on the active side (keys, the phone bar), `App.unstep` when an outline undid one itself (a message's
  Undo, find's replace). A listed step its outline no longer has (`forgetUndo`: the page was merged or read again; or
  more than 200 back) is never skipped without a word: that press only says which page, why, and which day an
  older change is in (`stop` in `App.step`); the next press goes on to it. Redo the same; so too a change made inside a
  reference whose list was drawn again (`refIn`). A step undone in its file, or whose link just said it can't be, leaves the list (`App.unlist`; t56_review_dec31).
  Flashcards (reviewed elsewhere, e.g. in Anki through a Logseq plugin; no review mode here): `{{cloze X}}`
  shows X, marked (`.cloze`); find matches X, never `{{cloze`.
- Reading and writing (Build 18): `render.js` turns `#+BEGIN_NOTE…#+END_NOTE` (TIP, IMPORTANT, WARNING,
  CAUTION, PINNED) and `> [!KIND] title` quotes into `.callout` boxes (`--c-note`… colours in skins.css;
  `--callout-gap`/`--callout-pad` 0 in Paper so the words stay on its lines), other `>` lines and
  `#+BEGIN_QUOTE` into quotes, `#+BEGIN_SRC/EXAMPLE/QUERY` into code. A note starting with a box or quote
  gets `--lead` (editor.viewEl) so its dot moves down to the first line of words. A `#+BEGIN_` is a box
  only when its `#+END_` follows (`hasEnd`, also used by find); code fences inside a box stay code;
  VERSE keeps its spaces. Page icons: `icon::` (`PageEntry.icon`, `App.icon(name)`, `.pg-ic`; a save
  that touches `icon::` refreshes the names). Long pages: `.pins` (sticky, `Outline.pinParents`, called
  once a frame while scrolling by `App.pinSoon`; the row at the top is found by `rowAt`, a binary search
  over `Outline.divs`, the drawn rows by note, which also makes `blockDiv` a lookup) shows the parents
  of the note at the top; `#main`'s scroll-padding-top grows by the pinned rows (and `Outline.edit`
  sets it for the edited note's own parents first) so scrolling a note into view keeps it below them;
  hidden while typing on a phone. Phones: `Preview` takes a
  press and hold on a link (450ms; the click after it is swallowed, and so is the tap that closes it;
  "Open" button); a sideways swipe on a note's words moves it in/out a level (`Outline.shiftLevel`, no
  keyboard; cancelled when the finger drifts > 24px up or down or the page scrolls, or on touchcancel;
  the message offers Undo), a swipe in from the left edge (< `EDGE` = 48px) opens the menu, a swipe left
  closes it. Editing: `[` with words selected wraps them (twice = page link), a web address pasted over
  words makes `[words](address)` (not over an address, nor inside a link's `(…)`). The find keys give
  way to a note's own use of them (`:editor/highlight "ctrl+h"`).
- Pictures (Build 20): `render.js` `image()` wraps each in `.pic` (`data-md` = its link as written) and
  reads Logseq's size right after the link, `{:height 200, :width 300}` (Logseq writes it so: height
  first, ", ", whole pixels; it reads EDN, so any order, commas, decimals, one key): that width, own
  shape. Without one: at most `--pic-max-h` tall (app.css, 320px; 260 on phones). Editor: a corner handle
  `.pic-h` (hover on a laptop, always on touch; at most a third of the picture, so a small one still
  opens; none when read-only): `dragPicture` (pointer events), then `sizePicture` → `withPictureSize`
  through `setText` (Undo); double-click = no size. Touch: `touch-action: pan-y`, so an up-down swipe
  from a corner scrolls and a sideways drag resizes. Refused (with the reason) when the same picture is
  also written as code or as a property value in that note. `text.rs` `pieces()` keeps the size with
  its picture (never linked as words); the clash screen suggests the other copy when this device only
  changed a picture's size. The widget's `clean()` drops the size too.
- Linked references (Build 28, as Logseq shows them): `Vault::linked_refs` gives each referencing note
  with what's around it (`RefHit::with_context`): `parents` (the notes it sits under, first lines only:
  the faint path `.refpath` above it) and `kids` (its sub-notes, ≤ `REF_KIDS` = 50: over that, whole
  levels nearest it first; `more` = how many left out, "… N more" opens it zoomed in); a note already
  among an earlier one's sub-notes isn't listed again. Unlinked references and property matches stay one
  row each (no context fields in their JSON). UI: `App.refTree` (`groupsEl(…, {tree: true})`: a page's
  and a journal day's linked references; clicks `refClick`, one listener per list, a row or a path part
  goes to that note in its page): the reference row as in other lists, sub-notes `.kid` with the look's
  dot (`--d` = its column, `data-d` = levels below the reference), folded from
  `:ref/default-open-blocks-level` on (`Config::ref_open_level`, default 2: the note and its children
  open) or by their own `collapsed:: true`, with the outline's `.fold` arrow and ring (`--fold-x`). Rows are
  made only when they show (`drawRefs`), and a page's references are drawn after its notes, in ~12 ms
  slices (`fillRefs`): a page linked from hundreds of notes opens as fast as any (t5_long checks it). The
  hover preview shows only a count. A page shows "Linked references" only when there are some, and the
  folded "Unlinked references" only when `unlinked_any` finds a mention, asked after the page shows
  (`App.addUnlinked`, as for the Journals list's days; worst case = the bench's `day_unlinked_ms`).
  Each page's group folds from its heading (Build 29, above).
  How they look (Build 32, the maintainer asked: they read as one document): each page's
  references (linked, unlinked, a day's) in a box of its own, `.refgrp`, sunken into the page like a well
  (tokens `--refgrp-bg/-border/-radius/-shadow/-line/-gap` per look: by default a white well with a firm inner
  shade at the top and a light edge below (round 1's; the maintainer tried a softer one in round 2 and asked for this
  back, round 3); raised sheets' `--sheet-shadow` only blurred layers, no hard offset (round 2, the maintainer kept
  it), except Sticker/Sticker night's drawn ones); Plain/Plain night/teal Logseq's flat grey box; Paper a pencilled slip; Night a dark
  well), headed (`refGroup`) by its `icon::` emoji, or a small calendar (`.grp-day`) for a journal day,
  the name (16px, 600) and "N notes" (`.grp-n`); a faint line (`--refgrp-line`) between its notes. Linked references (a page's, and a
  day's in the Journals list) get `App.refTools(sec, groups, host, fill)`: from one page Fold all alone (he asked, Dec 1),
  from 2+ pages three small quiet icon buttons
  at the right end of the heading (`.sec-h.has-acts`: its words in `.sec-t` on the left, `.ref-acts` on the
  right; the maintainer asked, Oct 29 round 3, no row of tools): Filter (`.ref-f`; a click opens the filter box under the
  heading, `.ref-tools`, focused; again, or Esc in the empty box, closes it and empties it), Sort (`.ref-s`,
  Last changed ↔ Name, `data-sort`, its icon `ICON.sortChanged`/`sortName` and tooltip say the order now)
  and Fold all (`.ref-fa`, `ICON.foldAll`/`openAll` and the tooltip say which it does). Each `.ref-tbtn`
  has an aria-label and title; on phones 30px, 40px to a finger by `::after`, the heading no taller. Kept per page (`refPrefs`/`setRefPrefs`, localStorage
  `refTools` = [[page in small letters, open 0/1, sort]…], newest last, ≤200, a page back to closed + Last
  changed leaves it; never the words typed; t16_reftools). The filter box (every word, in the note, its
  sub-notes, its path or its page's name; capitals/accents ignored; the heading's count says "N of M
  match"; the words lit by a CSS highlight `ref-filter`, `litWords`, as `fillRefs` draws each reference),
  Sort (`sortRefs(groups, host)`, that page's or day's own: "changed" = `RefGroup.changed`,
  the page's file time that `App::page` adds from the times the app keeps (`files`), newest first; "name" =
  pages A to Z, then days newest first) and Fold all / Open all (`refFolds`, the session's; since Dec 9 also every
  level inside each reference, `refLevels`/`refShutSet`, kept for the session per page; Unlinked references have their own
  Fold all for their page groups, shown once the mentions are there; t43_dec12). Each change
  draws the list again with `fillRefs` (still a slice at a time). Phones: the filter box across (16px, 44px
  tall). Tested by t16_refs.
  The Journals list also shows past days with no notes that other pages link to (`App::journals` +
  `Vault::linked_journal_dates`, as Logseq; bench `journals_ms`; t9_journals).
- Note menu, moving notes by their dot (Build 28; editor.js `openMenu`/`menuPick`, popups.js `noteMenu`):
  Logseq's block menu from a right-click on a dot (on a selected one: for the selection), the context-menu
  key / Shift+F10, a phone's hold-and-let-go on a dot, or the phone toolbar's ⋯. Colours as Logseq writes
  them (`background-color:: yellow|red|pink|green|blue|purple|gray`; a pale tint, tokens `--hl-*`/`--hl-tint`;
  an old "#978626" as is), H1–H6 (`withHeading`, "#"s after a to-do word as the / menu does), auto heading
  (`heading:: true`, drawn one size below its level), Select, Cut / Delete (Undo message), Copy, Copy as text
  (no hidden properties), Numbered list (`logseq.order-list-type:: number`, drawn 1./a./I. by `listMarks`;
  Enter continues it, Enter on an empty one or Backspace at its start ends it; a note moved or added next to a
  numbered one joins it, `joinList`), Next to-do state, Expand/Collapse all. Properties go where Logseq puts
  them (`withProp`); these are hidden in the editing box (HIDE). Dragging (`pressDot`/`dropAt`/`dropNotes`,
  pointer events): mouse press-and-move; phone hold 450 ms (buzz), then move (a non-passive touchmove on each
  dot only, so scrolling elsewhere never waits for it). The line: the gap nearest the pointer, the level from
  how far right (at most a child of the note above, not into a folded one, never shallower than the note
  below); in its own place any level out = Shift+Tab repeated. Edges scroll (the side under the pointer);
  Esc cancels; one Undo step. Tested by t14_blockmenu (laptop) and t8_phone. Elsewhere: next item.
- Dragging notes anywhere (Build 30; editor.js `dropTarget`/`dropRows`/`dropAt(x, y, D)`, `ui/move.js`;
  t15_drag). The target under the pointer: these notes first (as above), else the outline whose `.sheet`
  is under it (another Journals day, the other side; its rows `dropRows`, once per drag; the level from
  its own left edge, a dot 9.5px in; anywhere on its sheet counts), else a `#favs`/`#recent` sidebar link
  (lit `.drop-to`: to the end of that page, level 0). The copy says where (`.dg-to` "→ Page"). Alt held
  (Logseq's way; mouse only, also pressed/let go mid-drag): `((id))` references there instead (`dropRefs`;
  a note without `id::` gets one, `withProp`), the notes stay (not faded, `.drag-ref`). The same page (its
  own sidebar link, or open on the other side with the same `docKey`): a move within it (`dropNotes` with
  that side's place: `t.B`/`t.end` are indices of the same doc). Another page: `move.js` `transfer`, in
  this order: (1) both pages `settle`d (typing saved the usual way; a clash or failed save: nothing
  moves); (2) into the other page (an empty page's empty note makes way; `raw` dropped, so the notes are
  written in its indent and line ends; `id::` kept), saved at once (`saveNow`: one try, `o.quiet` = no
  clash screen); (3) only then out of this page, saved at once. A step that can't be saved goes back to
  what its file has (`putBack`: an error → as before, a clash → `reload(true)`); if (3) fails, (2) is
  taken back (`unstep`; by words if a merge dropped its step); if even that fails the message says the
  notes are in both pages (never lost). Alt: the ids first, then the references. While it runs both
  outlines are `locked` (no edit, drag, undo; `reload` waits) and `app.moving` refuses a second one. A page
  not on screen (sidebar): its file read and saved with `base_hash` (`addToPage`/`takeFromPage`). Undo:
  a `Link` on both outlines' undo steps (`step.link`); `Outline.undo()`/`redo()` hand a linked step to
  `link.go`, which does both in the same safe order (the page getting the notes back first; `one(p)` =
  `undo(true)`/`redo(true)`, plain = this outline only) and keeps `App.steps`/`redoSteps` itself
  (`App.step`: `act(o)` true = handled). Never one page alone: a link whose page closed or was read again
  is `drop`ped (that step and older ones on its pages go, each would bring notes back or take them away in
  one page alone); a newer change on the other side: "First undo the newer changes in …". The message
  after a move has Undo (none when a merge with a change made elsewhere dropped the steps). Phones: hold a
  dot and drag it to another day in the Journals list (the same code; no sidebar or two sides there).
- File quick captures (he picked it, Dec 30; `ui/captures.js`, core `app/captures.rs`, tests/captures.rs, t54_captures, t55_captures_more): opened from today's ⋯
  menu in Journals (with how many wait, `App.countCaptures`, also after a `rescan` that found changes and a save that merged some in; with Suggest places on, the ones the AI may be asked about count too; no line when none do) and from the command list, never shown on the page itself (he asked). The captures of the last 90 days,
  sorted by plain rules (the "filing rules" page, a page one names, a highlight's article); the same rules as the notes connector's `captures.ts` (another
  repository): change both together. Nothing moves until File. The page is written first, then the journal, so a stop half-way leaves a capture twice, never lost.
  `App.filed`/`undoFiling`: a filing is one step of the ordinary Undo, after every later change (`App.step`); it goes back only while none of its files changed since, byte for byte, and
  has no Redo. The Undo steps from before it are dropped. While it or its Undo runs no note opens for typing (`App.holdEdits`), as the pages are drawn anew after it.
  Suggest places (`placesOn`, off at first, Settings → AI): asks the AI where the ones no rule covers belong. What would go is shown whole first, any can be kept back, and ones that look
  personal are never sent (`PERSONAL` in core ai.rs: a short English list that misses much). An answer may only name a page that was sent, and its suggestions start unticked.
- A cut pasted on another page is one Undo step with its cut (he asked, Dec 30; `move.js` `joinCut`; t55_undo_cut, t55_undo_cut2).
  Before, Undo took the paste out and a page left meanwhile had forgotten its cut: the notes were on neither page. `Outline.wasCut`
  keeps the page as it was before and after the cut (whole notes, `cutNotes`; words, `deleteByCut` in `beforeInput`/`onInput`, a step of
  their own) in `copied`, marked on the step (`step.cut`; `out` false once undone). The first paste of it (`onPaste`; `used` after that, or
  once something is copied) makes a `Link` whose two parts have `ed` (`change`: the notes that differ, where, and the notes next to them). A
  part whose page is on screen is undone there (`o`); one left, or read again since, in its file (`swap`): only between the same
  two notes as before (`spot`), else `'changed'`: nothing is undone, the paste stays, and the step is dropped with the second page's older ones (each
  would take the paste away alone); but when the second page hasn't got the notes as they were any more (gone, or one of them changed, or the page renamed), the first keeps them and the message says so (`take`). The first page gets its notes back, saved, before the second loses them. The same page left and
  opened again: no link; the notes go back into every step made since the cut (`step.blocks`), and a step where their place was
  changed goes, with the older ones. Notes moved off the first page after the cut: its part is done in its file (two links would wait for
  each other), and its own steps up to the cut go, the rest too once the paste is undone. Newer changes on the first page in the same list (Journals) are undone first; on the other side: "First
  undo the newer changes in …". The note being written in stays open (`settle(o, true)`, `locked` off while `one` puts it back): what's typed while it saves is kept; on Redo it opens again
  only once both are saved (`reopen`, found by its words, unless he is somewhere else by then), as it does when Undo fails.
  Not joined: a second paste, and a paste after the cut was undone. With both pages left, no Undo reaches them, as for any change.
- Files from outside (Build 30; `ui/filedrop.js`, t15_drag; `app::save_dropped_file`, core/tests/dropped.rs):
  dropped on a note → copied into assets/ (Logseq's name, `save_asset_file`; one in assets/ already is
  linked where it is, spaces as %20) and linked under its words, a line each (`fileLink`: pictures
  `![name](…)`, files `[name.ext](…)`, as "Upload a file"); on the note being typed in: at the caret;
  on a page/day's sheet but not on a note: a new note at its end each; elsewhere: nothing copied, a
  message. Lit while over it (`.blk.file-over`, `.outline.file-end`). One Undo step. Windows app: Tauri's
  file drop stays on (the default), its `tauri://drag-enter/over/drop/leave` events (position in window
  pixels ÷ devicePixelRatio) and the `save_asset_path` command in src-tauri lib.rs (not in `dispatch`, so
  the dev server can't copy arbitrary paths; only paths of the window's last `WindowEvent::DragDrop`
  (`DROPPED`), so the page can't ask for any other file; folders, non-files, empty and >25 MB files
  refused, read with a limit). Browser/dev server and Android: HTML5 `dragover`/`drop` with File objects →
  `save_asset`; a file dropped anywhere is kept from opening in place of the app.
- Writing (Build 29, as Logseq 0.10.9; tested by t15_edit). `/` menu: `SLASH` in popups.js ([label, hint,
  id, more words it's found by]; all shown, the list scrolls; names starting with the query first; the query
  may have spaces, "/block ref"). Block references: `((` (or / Block reference) → `Suggest.blocks` →
  `search_blocks` (vault.rs: every word, as the search box finds notes; only `- ` notes, `Block::dash`: adding an id
  to a plain paragraph or a `* ` bullet would rewrite it as `- `); `((` opens it only when not right after
  a letter or digit (`f((x`), notes from 2 letters on; picking one → `noteId` (editor.js): its `id::` if
  it has one (never replaced: one that isn't a UUID, which Logseq can't use, is refused with a message;
  `cantRefer` also refuses paragraphs and `* ` bullets), else a new UUID written with `withProp` (its page
  on screen: through that outline, Undo + its save; else `page` + `save` with base_hash, a clash adds
  nothing); `referTo` gives up if the note typed in closed or moved meanwhile, and takes in the one or two
  ")" the "((" brought. `((id))` renders as
  `span.bref[data-ref]` (render.js); `App.blockRefs` fills in the note's first line from `blocks_by_id`
  (one pass, batched per drawing, `refCache` cleared on any save/rescan; also in reference lists, `refRow`,
  and the hover preview); a click zooms to it. Link…
  (`formBox` in popups.js), Upload a file… (`addFile`: pictures `![name]`, other files `[name.ext]`, as
  `app::asset_markdown`), Underline (`<ins>…</ins>`; render.js shows `<ins>`/`<u>`), H4–H6, CANCELED,
  Number list / Number children (`numberList`). Markers and headings from the menu put the caret at the end.
  Ctrl+A (`editor/select-parent`): the words, then the note (`select`), then its parent (`selectParent`),
  then all; Ctrl+Shift+A (`editor/select-all-blocks`) all (`selectAll`); with nothing selected too (app.js
  onKey: the active outline if it shows, else the first that shows; never a folded day's). Typing pairs (`beforeInput`, Logseq's autopair): `PAIRS` ( [ { ` close themselves ("(" only after
  a space/start/"]"/"("; "`" not where a line starts with backticks: ``` keeps its code-block rule); with
  words selected those and `MARKS` * _ ~ ^ = go round them, the words staying selected (twice = **bold**);
  ) ] } ` step over the same one; Backspace between a pair (`UNPAIR`) takes both; `"` and a lone `~` aren't
  paired (Logseq pairs ~; the maintainer didn't ask). Only `insertText` outside a composition (`composing`): IME and
  AltGr typing go through untouched. Paste (`onPaste`): pictures; an address over words; Ctrl+Shift+V
  (`plainAt`) = the plain words in this note; text/html that `RICH` says carries links/bold/lists/headings/
  code → `paste.js` (`htmlToNotes`, loaded on first use: DOMParser + a small walker; styles, scripts,
  comments, hidden and Word's `mso-list:Ignore` dropped; Google Docs' style-only bold/italic, its
  `<b style="font-weight:normal">` wrapper and lists nested as `<ul>` in `<ul>`; Word's list paragraphs by
  `mso-list: lN levelK`; a code editor's box, `white-space: pre` in a fixed-width font, `codeBox`: one
  code block): one paragraph → at the caret, else notes (`pasteNotes`, as the "- " paste does; `<ol>`
  items numbered; into the zoomed-in note itself: its last sub-notes); else the old plain paste. A copy
  that starts with such a code box (VS Code: `codeCopy`) is plain words, as before. Page ⋯ → "Copy page as text…" (`export.js`, loaded on
  first use): Text (tabs / spaces / none), OPML, HTML; properties (hidden ones never), [[links]] as plain
  words; Copy (HTML as text/html too), Save as file… (`showSaveFilePicker`, else a download; not on
  Android); options remembered (`exportOpts`). Phones: the "+" (`#addnote`, small and quiet since Build 32, below; `App.addNote` →
  `Outline.addAtEnd`: today's journal on the Journals list, unfolded first; an empty last note is reused;
  hidden while the toolbar shows, and where there are no notes, `here()`; shown under 860px with
  `any-pointer: coarse`, and always on Android, `.android`: its emulator may not report a touch screen); the toolbar's "/" (`openCommands`: types "/" and
  opens the list, `Suggest.slashAt`) and date button (`dateMenu`: under a small "Link to a day" heading
  Today / Tomorrow / Yesterday / Another day…, then under "To-do date" Scheduled… / Deadline…, one column,
  `{head}` items, the maintainer picked it Oct 29; `menu(…, {keep})` leaves the keyboard up). The "/" list offers
  only TODO, DOING, DONE and CANCELED as to-do words (the maintainer asked, Oct 29): popups.js `NOT_IN_SLASH` leaves
  LATER/NOW/WAITING out of it, but they stay in `SLASH` for the command list (Ctrl+Shift+P, commands.js),
  and notes with them show and cycle as before (t15_edit).
- Pages (Build 30; core `tests/pages.rs`, UI `t15_pages.mjs`):
  - All pages (views.js `pagesView`, as Logseq's table): column heads Name / Links / Created / Changed
    (`.pg-cols`, buttons; `SORTS`: a click sorts, again the other way; localStorage `pagesOpts`: sort, desc and the filters
    journals/ghosts/orphans/tree); pages with no file (no times) last; Namespaces on: only pages in a namespace (and their parents), each level sorted by the column. Rows are one grid
    (`--pg-cols`, px widths); a narrow side or phone (`@container`, `.pg-table` < 560px) shows only the
    sorted column (`data-sort`). Times come with the `pages` command (`App::pages`: `PageEntry.changed`
    = the file's change time, `.created`, seconds). "Created" = `App::born`: the earliest of the
    system's creation time (`made_of`; Windows' folder listing has it, so `scan` costs nothing more;
    Linux statx; Android none), the change time, and what the app noted before (index cache `born`,
    `born_from`): a save writes a new file under the old name (new creation time) and never makes a
    page look new; a rename carries it over; a removed file forgets it. Android without creation times:
    the change time when the app first saw the file. (Logseq's own Created/Updated are its database's:
    first parse and last edit in Logseq, reset by a re-index.)
  - Rename by clicking the title (app.js `editTitle`, `h1.renamable` > `.pt-name`, contenteditable
    plaintext-only; not journal days, read-only or unreadable pages): the caret where clicked; Enter or
    leaving renames (`renamePage(name, to)`), Esc / Android's Back (`closeTop`) puts it back; switching
    windows keeps it editable (`document.hasFocus()`); its keys don't reach the app's. A namespaced
    page edits its last part, the parents stay.
  - Merge (`App::rename_target` says whether the name is free, else which page has it (or its
    alias); `renamePage` asks "“X” already exists — Merge pages", then `App::merge_pages`, as Logseq's
    merge-pages!): the old page's notes go at the end of the target (raw None, the target's indent and
    line ends; paragraphs become bullets; depth at most one below the note before), its page
    properties first as a note of their own (`moved_notes`: Logseq lines as written, YAML as `k:: v`,
    `title::` dropped, `alias::` too: its names join the target's own `alias::` (`add_aliases`: at the
    end of its line, else a new line after its last page property), so links to them still lead to
    its notes; or its properties-only first note; a YAML header with values over several lines
    or nested keys is refused, `yaml_header_simple`; so is a name another file also claims,
    `Vault::has_duplicate`, and a journal day's alias as the target), links to the old name in every file (the
    target's own notes too, `rename_doc`) point at the target's name, the old file to the bin
    (`bin_file`, as `delete_pages`; read again first: one changed meanwhile isn't binned, and the
    target is put back). The target is written with `Expect::Bytes` (nobody saved it
    meanwhile), before the old file moves (if that fails, it's put back): its other bytes, BOM, CRLF,
    no final newline stay. A link file that can't be written is listed (`skipped`), the merge still
    finishes. A favourite follows a rename or merge (`rename_favorite`: only its entry's text changes in
    config.edn; dropped when the target is a favourite already; a merge's Undo puts config.edn back).
    `undo_merge(id)` (the toast's Undo; only the last merge, in memory): every
    file back only if each still holds what the merge wrote, the old file out of the bin; else it
    says so and changes nothing. Refused while a clash waits (`readyToRename`, shared with rename);
    tabs on the old page follow to the target (`Tabs.renamed(…, merged)`: zoomed places → the page).
  - Links (core `link.rs`, the only parser): `leanoutliner://page/<encodeURIComponent name>`,
    `…/note/<id>`, anything else a capture link, which the app ignores (`Link::{Page, Note, App, Capture}`; the
    `link` command). Page ⋯ "Copy link" (`pageLinkUrl`, api.js) and the note menu's "Copy link to this
    note" (`Outline.copyNoteLink`: an `id::` the Logseq way if it has none, one Undo step). `App.openLink`
    opens a page, or a note zoomed in (`blocks_by_id`); used by `openUrl` (links in notes: render.js
    autolinks `leanoutliner://`), the `lean-link` event and `start_link` (Windows), `openShortcut`
    (Android). Windows (src-tauri `links.rs`): main.rs hands a page/note link to the open app
    (`send_to_running`: WM_COPYDATA, tag "LNK1", to its message-only window `LeanOutlinerLinks`, made by
    `listen` for the main window only; it brings the window forward and emits `lean-link`), else starts
    the app with it (`set_start`). Android: a VIEW filter for the scheme on MainActivity
    (android_overlay.py), `takeIntent` keeps it like a shortcut's pick; android_test.sh step 13d.
  - Page ⋯ "Show file in Explorer" (the Windows app only: `isApp && !isAndroid`, a page with a file):
    `reveal_file` (lib.rs) = `App::page_file` + tauri-plugin-opener's `reveal_item_in_dir` (already in
    the build: SHOpenFolderAndSelectItems).
- Drawing only what changed (Build 44): `Outline.render` hands the drawn rows to `keepRows`, which keeps the rows at the start and the end
  of the page whose `rowSig` (the note's words, depth, the level its line ends at, has-kids/folded, list number, placeholder,
  and render.js `drawStamp`: the Property display rules' count + the day) is what they were drawn from (`div.sig`) and whose
  words weren't drawn again in place since (`bc.from`), makes the rows between, renumbers `data-i`, and sets hidden/selected
  on kept rows; a row being typed in, one with a ((reference)) (`bc.noKeep`: its words are fetched) or with any passing class
  is made again; more than `CHUNK` new rows, or nothing kept, falls back to the old way (all rows, in parts). `shownStart`/
  `shownEnd`: what the last render showed. t26 compares the page after each kind of change with the same page drawn from
  scratch (`o.shownEnd = -1; o.render()`): keep that check when touching `blockEl`/`viewEl`, and put anything new a row is
  made from into `rowSig`. The filter boxes of All pages, Tags and To-dos find what the search box finds (`hasWords`: its `fold` and
  `queryWords`; a page's aliases too), each item's words folded once. Long lists: views.js `drawInParts(host, items, html, {first, each, done})` (an invisible
  `.more-tail` over the last 700px; an IntersectionObserver draws the next 300), used by `todosView` (group after group;
  `draw(keep)` draws at least as many rows as were showing, so ticking one far down keeps the place), by All pages
  (`pagesView`: its ticks are put on the rows there by `marks`, never by drawing the list again) and by today's
  `scheduledBox` (a group's rows only once it shows). Journals: `journalsView`'s `list.farObs` marks a `.sheet.day` that is off
  the screen (where the whole page scrolls, phones: more than 1.5 screens away; an IntersectionObserver's margin doesn't
  reach past a scrolling pane) `far` = `content-visibility: auto` (only far days, so the containment never clips a day on
  screen; its notes stay in the page: find, Undo and saving as before); every day has `contain-intrinsic-size: auto 400px`,
  so the browser notes its height while it is drawn and holds a far day at it; `textSize` takes `far` off every day and
  watches it again, so each is measured at the new text size (t26; t3_pages' "end of the notes can still be reached").
