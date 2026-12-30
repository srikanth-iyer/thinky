# Looks, text sizes, the first start and the phone's chrome

One of the guides listed in `AGENTS.md`; read that first. "Above" and "below" can mean another guide:
search `docs/guide/`.

- Looks (skins): a look is ONLY token values on `[data-skin="id"]` in `ui/skins.css` (colours, fonts,
  sheet border/shadow/band image, bullet shape, tag decorations, weekday prefix…); `app.css` reads tokens
  and never names a skin. Tokens inherit, so a sample with `data-skin` shows that look anywhere: the
  sidebar's Look button opens a list with small samples, Settings shows large previews. Add a look:
  token block + entry in `SKINS` (app.js: id, name, note, `dark: true` for a night look, `pair` = the other half of its family). Images live in `ui/skins/`. Looks: Plain, Plain night (near-black), Plain teal (Logseq's dark blue-green),
  Night, Paper, Sticker, Sticker night (from the first mockups), thinky night (Build 39),
  Calm (no cards, a white page, a hairline between days; called Calm plain until 0.7.1, when he asked, Dec 25, for the first Calm,
  the mockups' with cards, to go and this one to take its name: a saved one of either opens as it); Azulejo went in Build 44, Automaton in 0.7.1 (he asked, Dec 22; both open as thinky). thinky (Build 32: the logo's
  colours laid out like Calm (the maintainer asked: a white page, no cards, a hairline between days; the menu a hint of
  cream #F4F2EE; the cream page was "too creamy"), ink #1D1A2E, its in-app icon an ink tile, accent #C2331A (a deeper red from the spark, so
  words in it read ≥4.5:1; the spark's own red stays `--spark`), ink-blue links with a red line, Inter; the scribble
  faint low in the sidebar, `ui/skins/thinky-corner.svg` as `--side-art` (Build 44: in room of its own, `.side-art`; no `--` in SVG comments: XML
  refuses it); its name is drawn as the wordmark where looks are listed (`SKINS` `word: true`, `lookName`)). Grimoire was
  taken out (Build 32, the maintainer asked): a saved "grimoire" opens as Calm (`setSkin`'s fallback, and boot.js's
  small map of removed looks before the first paint). Plain is
  Logseq 0.10.9's default light theme (its "logseq" colours: page #FCFCFC, words #171717, links
  #1B6898 with no underline, dots rgba(199,199,199,.8) 6px, guide rgba(46,27,5,.08), hairline #DBDBDB,
  properties #F3F3F3, sidebar #F8F8F8, date 36px weight 500), Plain teal its default dark one (#002B36,
  words #A4B5B6, links #9BD3D4), Plain night the same in near-black (#141414, links #8AB4F8); font
  Inter, bundled in fonts.css (one upright variable file, 48 KB; italics slanted by the browser, as
  IBM Plex Sans' since Build 32: its italic file, 24 KB, is gone). Plain's
  accent (Build 32, the maintainer found it too black and white) is its links' blue, `--accent: var(--link)` (so a
  link colour picked in Settings carries it along): ticked boxes, the sidebar's current place
  (`--accent-tint`, a pale mix), pressed buttons, selections; quotes' bar (`--quote-bar`, default
  `--line`) and the sidebar's and strips' icons (`--icon-ink`, default currentColor; app.css `.nav svg,
  .hb-app button svg, .hb-nav svg, #topbar > button svg`) a softer share of it. Plain night the same in
  its soft blue; Plain teal keeps its teal accent, quotes and icons in its links' teal. No look colours "today" differently (`--today-bg` = the sheet's; Sticker and Sticker night
  had their own). Page links: `--link-deco` (the line under them; Plain/Plain night 0 = colour only),
  `--link-open/-close` ("[[" "]]" in `--link-bracket`; never for `[words]([[Page]])`, class `lbl`);
  Settings → Look → Page links (Look's own / Underlined / Colour only / Show [[ ]], localStorage
  `linkStyle`) sets `html[data-links]` (boot.js before paint, `App.applyTextStyle`), whose token rules
  at the end of skins.css win over every look and its samples; tags stay as they are. The Android widget gets the
  look's colours via `LeanAndroid.setWidgetColors`. Boxes and section headings (today's "Scheduled &
  deadline", references) read `--sec-font`, `--box-bg/-border/-radius`, `--refgrp-*`. Paper's notes sit
  on plain grained paper (round 2: the dot grid there distracted the maintainer); the first mockups' dot grid is on the
  sidebar, faint (`--side-image` + `--side-image-size`, a pattern on `#side` and the phone's menu); no ruled
  lines, no red margin (the maintainer asked); Sticker's today is no longer yellow (the maintainer asked). Plain/Plain night have their own link colour
  (Logseq's); the colour picked in Settings overrides every look's. Looks and the Logseq feel are
  tested by t15_looks (every look's today and done line, Plain's numbers, hover, cursors, properties,
  Page links, sidebar, phone) and t16_looks (Build 32: thread-line gaps in pixels, Plain's accent, no
  Grimoire, the phone's even sides in every look) and t16_looks2 (round 2: soft raised
  shadows, round 1's reference wells, Paper's grid on the sidebar, the room between days, lines under wrapped
  notes).
- Glass looks (Dew, Dew night): only what floats over the notes is glass (menus, search, small dialogs, the phone's
  bars, +, the drawer, a peeking sidebar), never what is read. `--glass` is the whole `backdrop-filter`: a blur, then
  `contrast()` and `brightness()` that draw what's behind together, so words stay readable over a black, white, red or
  striped picture (worst spot measured 4.53:1; measure again after any change to `--glass`, `--pop-bg` or the inks).
  The light behind the page is one fixed layer (`--backdrop` on `body::before`); the sidebar has only that behind it, so it
  needs no blur. A fading parent drops the blur of what's inside it, so these looks draw the dimming as a layer
  of its own (`::before`) that fades beside it. `html[data-clear="off"]`, `prefers-reduced-transparency` and `prefers-contrast: more` make them solid;
  `forced-colors` gives edges back as lines. Every other look has the plain values at the top of skins.css, and must look
  exactly as before.
- The glass looks are liquid (`--liquid: 1`, ui/liquid.js): drops within 15 px of each other join into one outline, and what
  opens uses one spring (0.55 s, bounce 0.3: `SOFT` there, `--soft` for what the stylesheet moves; change both together).
  Windows and pop-ups (menus, the calendar, search, the commands, dialogs) open with a lighter one (0.37 s, bounce 0.24: `OPEN` there, `--pop-soft` in skins.css; Dec 30); the side menu, the dots and the "+" keep `SOFT`.
  Search's and the commands' glass is a piece of its own behind their words (`.sb-glass`, search.js): going from the one to the other it alone changes size.
  A window grows with its words in it, as one picture (`will-change: scale`: letters drawn anew in each frame shimmer): search out of its button or the menu's search bar (`leap`), one with no
  button (the commands, a dialog) out of its own middle, from half its size (`lq-mid`). The dimming, and on a phone the notes, keep a layer of their own (`will-change: opacity`, `#app::before`):
  one that changed hands as a window came to rest made the notes behind it blink on a phone, which no film shows (t50_liquid asks the browser for its layers).
  With a mouse one sheet of glass is cut to the joined outline each frame, because two blurred sheets show a seam and an SVG "goo" filter
  on their parent switches the blur off. While a sheet is there the pop-up (`.lq-own`), the drawer and the bar
  (`body.lq-drawer`, `.lq-joined`) have no glass of their own. Less motion: the joined shape only, at once. More contrast and
  forced colours: `--liquid: 0`, plain boxes.
  On a touch screen (`whole()`) cutting it each frame is too much work and flickered: the phone's menu is cut once and slides in whole
  (`DrawerSheet.draw`), and pop-ups swell by their size alone (`leap`, bounce of about 14 px), then join a bar they touch. The other looks never make a sheet (t50_liquid.mjs).
- Small drops in the page (same looks, end of ui/liquid.js): `drops()` draws them over a mark's middle while the real
  marks wait (`.lq-held`): `bud` (Enter), `sink` (Backspace), `melt` (the "+"s), `fan` (a fold, the quiet days), `tick` (a
  to-do's box, app.css `.lq-tick`). They measure where marks land, so call them once the change is on the page and before
  anything glides (what runs out of or into a folding note stays behind the edge of what follows, `fan`'s `edge`, never over its words): `Outline.glide` runs `change()`, then moves the rows, and in these looks `reflow` goes through it, with
  what follows the notes on the page (`after()`). `dom.js lively(timing, px)` is the slow spring for anything else that opens
  or arrives; it gives the timing back unchanged in every other look, unless something is turned back part way (`v0`: a spring in every look). `--switch: 1` draws Settings' boxes as switches.
  A fold moves every dot that shows under it, however deep (Dec 28, he asked: only the first 8 did). None goes further than `FAR`:
  each comes out of the note it is under, or on a long list out of a neighbour above it, and shutting it melts into that one. `fanned` remembers
  how far each is, so a fold turned back part way goes on from there; a folded note's ring swells once its dot has landed. `drops()` looks
  only at the drops near each line of its picture, or a screen full of dots would be too slow for a phone.
- Starling and Starling night (Dec 25, he asked for a look in the manner of Google's Gemini app): the page is a rounded
  white (or near-black) sheet on a tinted window, everything pressed is a pill, light large titles, Google Sans Flex (OFL).
  Its light is a band of colour with a sharp front and a soft tail (`--sky`), seen only through small dots (`--sky-dots`,
  `--sky-fade`) at the top of a page (`.pane::before`), beside its name or above a long one, short of the page's buttons and never behind words: a dot grid there distracted him. A list screen has none. It runs once as a
  page opens (dom.js `light`, `--arrive-ms`) and rests with its warm end at the right of the words' column (dom.js `room`); one already under way is not begun again. The movement tokens
  (`--open-ms/-ease`, `--close-…`, `--slide-…`, `--shut-ms`) are read by app.css and, through `wearMotion()`, by what dom.js
  moves. They were Starling's own at first; since Dec 26 (he asked) they stand at the top of skins.css for every look, his own
  colours too, and Dew and Dew night keep the earlier ones in their block (t51_relaxed_pace). `--ring-ms`, `--title-ms`, `--halo`, `--press` and
  `--pill-on` are off (0s, none, 1) in every other look. No name, logo, spark or artwork of Google's, and none of its code.
  The pages are plain, white or near-black, and only what surrounds them has a colour: no wash of blue at the top, by day ("too blue throughout … the main
  pages should be whiter", Dec 26) or at night ("the blue tinge … is too strong … just leave the dots", Dec 28); the boxes and the note being written are a plain light grey.
  The foot of the window is plain, by day too: a strip of lit dots there (Build 70) went again when he asked ("remove the dots … Make it like it is in starling night", Dec 27).
  `--bar-page: 1`: what is held at the top of the page (the phone's bar, the pinned parents) has the page's own colour, so nothing changes colour as the
  page scrolls ("some discoloration when scrolling down", Dec 27). A bar with a tint of its own (`--bar-lift`) did. The light scrolls away uncovered: the
  bar comes (`.lifted`) only once the page's first words (its name, or the day or path above that) are up to it (`App.barScroll`).
  Tested by t50_starling.
- Looks of the user's own (0.7.1, he asked Dec 22, "make sure it doesn't clutter up the settings page"): small text
  files `<own folder>/looks/*.txt` in the notes folder (core `app/own_looks.rs`: `own_looks` reads at most 12 of 8 KB,
  never through a link; `new_own_look` makes "my-colours.txt", never over a file; the Windows shell's `reveal_look`).
  `ui/own-looks.js` reads them: `name:`, `kind: day|night`, and ten named colours (`NAMES`), each a plain #rgb or
  #rrggbb; nothing else in the file ever reaches a style. A look is thinky's tokens (night: thinky night's) with those
  over them, its id `own-<file name, URL-encoded>`, in `SKINS` after the built-in ones (`takeOwnLooks`). What was last
  read is kept in localStorage `ownLooks`, so boot.js paints it first. `App.loadOwnLooks` reads again when the folder
  opens, on Refresh, when he comes back to the app and when Settings → Look opens. A file that's gone, or now says the
  other kind: thinky / thinky night shows in that slot (`lookState`). Settings gets one line under the cards
  ("Start from this look"); a mistake is named on the look's own card. The website's demo only says the app has it. Tested by
  t45_own_looks and core/tests/own_looks.rs.
- Starting fresh (Build 32; `ui/welcome.js`, settings.js `folderPicker`, core `start.rs`; t16_start):
  with no notes folder ever chosen (localStorage `vault` empty) the app opens at `#/welcome` (tabs.js
  `start`, and `App.draw` sends other places there; a chosen folder that can't be opened still goes to
  Settings, saying why). It's loaded only then (dynamic import); `html.welcome` puts the sidebar and the
  bars' buttons away (a Windows window keeps its own buttons and drag strip). Logo, "Welcome to
  thinky" (`BRAND.word`), one line, two choices:
  Open an existing notes folder → `folderPicker(…, {mode: 'open'})`; Create a new notes folder →
  `{mode: 'new'}` (starts in Documents when home has one; a name, "Notes" or the next free "Notes 2";
  the tour ticked; `new_folder` + `start_notes`, then `useVault(app, path, place)` at "Start here").
  × or Esc → Settings. Android: the access card first, as before (android_test.sh taps "Open an
  existing notes folder" first). The picker in either place: any folder can be used: a notes folder
  opens; one inside a notes folder offers that one; any other → `useHere` asks "Start a new notes folder
  here?" (empty) or warns "among other things" (what's there counted; Cancel changes nothing), with a
  tour tick box; "New folder" (`newFolder`: asks again with the reason when a name can't be used).
  Tine's welcome was the idea only (AGPL): our own layout and words.
- Phone chrome (Build 32, the maintainer asked for it quieter; t16_phone; laptop menus as before). On `(pointer:
  coarse)`: pop-up menus are compact and stay by what opened them. Round 2 (the maintainer's words: "one column,
  much smaller gaps between lines, not just cut smaller"): the note menu (popups.js `noteMenu`), the
  "/" list (`#ac`) and the toolbar's date menu (`.tb-menu`) are one column with 32px rows (shorter
  than 44 because the maintainer asked; keep ≥32 and the whole row tappable); the note menu 272px wide with 20px
  colour dots whose buttons reach 6px past them (`.nm-sw::before`; on a phone the colours and headings wait behind the small ○H
  button `.nm-style-btn` by the filter, Nov 27, so the whole menu shows at once with nothing to scroll); `#ac` 280px tall (8½ rows, the
  rest scrolls). The toolbar's ⋯ opens the note menu by its button (`at`); other `menu()`s (a page's ⋯)
  ≤280px wide, ≤62vh, rows 44px (`{head}` items are small headings: the date menu's); the look list ≤60vh.
  The search box (`(pointer: coarse), (max-width: 640px)`): where it always was (10vh down, over the
  28% darkening; the maintainer didn't want it at the top), compact: 44px input, 36px rows, results ≤42vh; on a
  touch screen 6 and 22 hundredths of the height without the keyboard (`--sb-vh`, set by search.js) so it stays whole above it. The phone bar: `--topbar-h` 42px (was 55, then 45; 44px buttons, no padding; the find
  bar and scroll-padding follow it); the editing toolbar 45px (was 51). The drawer: `min(70vw, 280px)`, starting under the top bar, which
  stays usable above the dimming (`body.drawer #topbar` z 46; the menu button lit, `aria-expanded` kept
  by a MutationObserver on body's class); a tap beside it, the button again, a swipe left or Back close
  it. The "+": 46px, a see-through disc in the page's colour with a hairline and soft shadow, the logo's pen line
  in the ink and its spark red (tokens `--fab-bg/-ink/-border/-shadow`); `App.fabScroll` (in the scroll handler's frame)
  adds `.away` while a finger scrolls down (`touchedAt`, within 1 s of a touchmove: the app's own
  scrolling never hides it) and drops it scrolling up, near the top, on another page or when typing
  stops.
- Text sizes and roundings (Build 44): one scale (skins.css `--fs-tiny/small/sub/ui/read/big/head/top` = 11–16, 18, 22px and
  `--r-line/s/m/l/xl/pill` = 2, 4, 6, 8, 12px, 999px): every fixed text size and rounding in app.css is one of them
  (17 sizes and 13 roundings before; halves went up, except `.chip`, `.chip-find input`, `.crumbs`, `.sec-h .n`, `.pg-col`
  and `#side`, a step down: he wanted filter buttons small, and the sidebar's menu now matches its lists); t26 fails on a
  fixed px size or rounding in app.css, so new rules take a step. The looks' own tokens (`--body-size`, `--title-size`,
  `--props-size`, `--btn-radius`…) and em sizes are as they were.
