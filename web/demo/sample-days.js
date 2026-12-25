// The website demo's made-up notes: a journal that goes back about two years, and the pages it links to,
// so the Journals list scrolls on and on as it does in the app with a real notes folder.
// Nothing here is anyone's real note. No season, weather or weekday is named, because the days are
// counted back from whatever day a visitor opens the demo.
//
// In the texts: {day N} becomes the name of the journal day N days ago ("Dec 7th, 2026"), and {on N} a
// to-do's date N days from today ("<2026-12-27 Sun>").

/** How far back the made-up days go. */
const DAYS_BACK = 730;

/** The days a visitor meets first, newest first: how many days before the one above it, and its notes.
 *  A step of more than 1 leaves "quiet days" between two days, where the list shows its faint +. */
const RECENT = [
  [3, `- Cut back, and the rest grows stronger. [[Pruning the roses]], [[Editing my novel]]
- Took the long way home along the canal #walks
\t- a heron on the lock gate, not bothered by anyone
- TODO ask Theo for the ladder back`],
  [1, `- Tea with Mia, she had good ideas for editing my novel
\t- start where the letter arrives, not a week before
\t- the aunt can go
- DONE return the library books`],
  [2, `- Made the leek and potato one from [[Soup recipes]]
\t- half the cream was plenty
\t- ==add the leek tops to the stock next time==
- Reading [[The Quiet Orchard]] by [[Mara Ellison]] #reading
\t- > Patience is a garden tool too.`],
  [1, `- Read chapter 4 aloud. The slow part is the train, see [[Editing my novel]]
- Idea: a shelf by the back door, for boots and seed trays`],
  [1, `- **Book club** at Ana’s
\t- next book: [[The Quiet Orchard]]
\t- TODO bring something sweet next time
- Slept badly, so an easy evening`],
  [4, `- Moved the pots to the bright end of the kitchen, see [[Garden plan]]
- Guitar: the slow song, all the way through for the first time #music`],
  [1, `- Three things that went well
\t- the first page is finally short
\t- the dough rose
\t- nobody needed anything before nine`],
  [1, `- Long walk to the old mill #walks
\t- the path by the weir is open again
- DONE fix the squeaky door`],
  [2, `- ### Kitchen shelf
\t- measured twice: 82 cm
\t- DOING sand the boards
\t- TODO buy four brackets
- Call with Grandma, she remembers the recipe differently: [[Soup recipes]]`],
  [1, `- Cut 600 words and missed none of them [[Editing my novel]]`],
  [5, `- Back from the coast
\t- found the café with the blue door again
\t- wrote two pages on the train
- More seeds arrived: basil and parsley. [[Garden plan]]`],
  [1, `- Packing list
\t- DONE rain jacket
\t- DONE book
\t- DONE notebook and two pens`],
  [1, `- Read about pruning in the library: cut above a bud that faces out [[Pruning the roses]]
- Lentil soup for Theo, second helpings all round [[Soup recipes]]`],
  [2, `- What if the novel is told backwards?
\t- no
\t- but one chapter could be [[Editing my novel]]`],
  [1, `- Quiet day. Cleaned the bike and rode it round the block`],
  [3, `- Finished a notebook, started a new one
- Looking for something to read next. Mia keeps mentioning [[The Quiet Orchard]] #reading`],
  [1, `- TODO find the other half of the picnic set
- Guitar: changed the strings, sounds like a new one #music`],
  [2, `- Mia’s birthday dinner
\t- the lemon cake worked
\t- keep the recipe: 3 eggs, 180 g sugar, 2 lemons`],
  [1, `- Walked to the market the back way #walks
\t- bought far too many leeks: [[Soup recipes]]`],
  [6, `- First day at the new desk. It wobbles less than the old one`],
  [1, `- Notes from the writing evening
\t- say what the person wants on page one
\t- read it aloud before you cut
\t- both are for [[Editing my novel]]`],
  [1, `- The chives came up. [[Garden plan]] has the dates`],
  [2, `- Swapped the phone for a paper book in the evening. Slept better #reading`],
  [1, `- Theo came round to look at the shelf
\t- brackets, not dowels`],
  [3, `- Finished the first draft! [[Editing my novel]]
\t- 61,000 words, about 20,000 too many
\t- put it in a drawer for two weeks`],
];

/** The pages the days link to. */
const PAGES = {
  'Garden plan': `tags:: projects
status:: growing

- ## Pots
\t- Pot 1: chives, came up on [[{day 42}]]
\t- Pot 2: basil, by the window
\t- Pot 3: parsley, slow as ever
- ## To do
\t- TODO water the basil
\t  SCHEDULED: <{on 1}>
\t- DOING wash the old pots
\t- DONE order seeds
- ## Notes
\t- Turn the pots a little every few days, so they grow straight
`,
  'Soup recipes': `- ## Leek and potato
\t- 3 leeks, 4 potatoes, 1 onion, a litre of stock
\t- soften the leeks slowly, twenty minutes at least
\t- a little cream at the end
- ## Lentil
\t- red lentils, cumin, a tin of tomatoes, lemon at the end
- ## Grandma’s
\t- she says no garlic, my notes say two cloves
\t- TODO ask again, and write it down this time
`,
  'Editing my novel': `status:: second draft

- Start where the letter arrives
- ## Chapters to look at
\t- DONE Chapter 1: shorter
\t- DOING Chapter 4: the train is too slow
\t- TODO Chapter 7: does the aunt need to be there?
- Read each chapter aloud before cutting
`,
  'Pruning the roses': `- Cut above a bud that faces out
- Take out what is dead first, then what crosses
- Less than you think, then look again
`,
  'The Quiet Orchard': `author:: [[Mara Ellison]]
type:: book

- For the book club at Ana’s
- A gardener, a village and one very long letter
`,
};

// The older days are put together from these lists, a pair for each kind of note. The second list of a pair has
// 13 entries and the first a number of its own, with no common factor: so a note comes round again only after
// 13 × 9 of its kind or more, which is over two years, and the kinds don't come round together. (Chores do repeat.)
const PLACES = ['to the old mill', 'along the canal', 'round the reservoir', 'to the market and back', 'through the allotments', 'up to the chapel', 'to the station the long way', 'along the railway path', 'to the library', 'through the woods', 'across the common'];
const SEEN = ['met a very polite dog', 'left the phone at home and didn’t miss it', 'found a glove and put it on a post', 'got lost once, on purpose', 'counted nine herons', 'stopped for coffee halfway', 'thought about nothing much', 'someone was playing the trumpet by the bridge', 'took the steps instead of the hill', 'came back with an idea for the shelf', 'the new bench is a good one', 'talked to the man with the kites', 'home before dark'];
const DISHES = ['mushroom risotto', 'a big pot of chilli', 'flatbreads', 'tomato soup', 'dumplings', 'a potato omelette', 'noodles with greens', 'bean stew', 'pancakes for dinner', 'a rice salad'];
const VERDICTS = ['Needs more salt', 'Enough for two days', 'Everyone wanted seconds', 'Better than last time', 'A lower heat next time', 'Took twice as long as it said', 'Worth writing down', 'A bit plain, lemon would help', 'The pan was too small', 'Good cold, too', 'Theo asked for the recipe', 'Not again', 'Simple and right'];
const BOOKS = ['the lighthouse book', 'the history of maps', 'the short stories', 'the one about bees', 'the bread book', 'the book about rivers', 'the essays Mia lent me', 'the travel diary', 'the book about sleep'];
const THOUGHTS = ['one more chapter before bed', 'read twenty pages without looking up', 'copied out one sentence to keep', 'laughed out loud once', 'slow, but I like the voice', 'skipped a bit, went back', 'made me want to write', 'fell asleep over it, not the book’s fault', 'the notes at the back help', 'would lend this to Ana', 'one good idea per page', 'hard to put down', 'read a page aloud in the kitchen'];
const PEOPLE = ['Tea with Mia', 'Call with Grandma', 'Lunch with Theo', 'Coffee with Ana', 'Call with Jonas', 'Dinner at Priya’s', 'Bumped into Sam', 'Long call with Lena', 'Helped Omar move a sofa', 'Walk with Ines', 'Breakfast with the neighbours', 'Supper with Noor'];
const TOPICS = ['we planned a trip to the coast', 'swapped recipes', 'good news all round', 'talked about the old house', 'laughed a lot', 'promised to send the photos', 'an idea for the garden wall', 'agreed to do this more often', 'heard the story about the boat again', 'came away with three things to try', 'mostly listened', 'made a list of films to watch', 'decided nothing, which was fine'];
const PARTS = ['the kitchen scene', 'the letter', 'the train', 'the first meeting', 'the argument', 'the storm', 'the aunt’s house', 'the phone call', 'the harbour'];
const WROTE = ['300 words, all usable', 'an hour, one good line', 'moved it to an earlier chapter', 'better in fewer words', 'read it aloud, fixed the rhythm', 'stuck, went for a walk, unstuck', 'two versions, kept the plain one', 'threw it out and started again', 'quiet, but it works', 'needs a smell or a sound', '500 words before breakfast', 'cut the clever bit', 'it finally feels alive'];
const TUNES = ['the quiet one', 'scales', 'the one from the film', 'the waltz', 'the new chords', 'finger picking', 'the song for Mia', 'the blues in E', 'the duet part', 'an old favourite', 'the hard bar', 'the lullaby', 'the two-chord one', 'the intro'];
const PLAYED = ['ten minutes, still counts', 'slower and cleaner', 'the change to F is getting there', 'played it for Theo', 'sore fingers', 'by heart now', 'recorded it, not bad', 'with the metronome this time', 'better in the morning', 'one mistake, always the same one', 'twice through', 'more fun than practice', 'an hour went by'];
const CHORES = ['pay the water bill', 'take the bottles back', 'book the dentist', 'mend the blue shirt', 'clean the windows', 'send the parcel', 'back up the photos', 'change the light in the hall', 'renew the library card', 'sort the drawer', 'oil the bike chain', 'descale the kettle', 'answer Jonas', 'sharpen the knives', 'fix the shelf bracket', 'water the pots', 'cancel the old phone plan'];

/** The older days' notes in turn: (how many notes of this kind came before) → a note. */
const KINDS = [
  (k) => `- Walked ${at(PLACES, k)}\n\t- ${at(SEEN, k)}`,
  (k) => `- Made ${at(DISHES, k)}. ${at(VERDICTS, k)}`,
  (k) => `- DONE ${at(CHORES, k)}`,
  (k) => `- Reading ${at(BOOKS, k)}: ${at(THOUGHTS, k)}`,
  (k) => `- ${at(PEOPLE, k)}\n\t- ${at(TOPICS, k)}`,
  (k) => `- Wrote ${at(PARTS, k)}: ${at(WROTE, k)}`,
  (k) => `- Guitar, ${at(TUNES, k)}: ${at(PLAYED, k)}`,
];
const at = (list, k) => list[k % list.length];
/** Days between one older day and the next, and how many notes a day has: uneven, as in a real journal. */
const STEPS = [1, 1, 2, 1, 3, 1, 1, 5, 1, 2, 1, 1, 4];
const NOTES = [2, 1, 3, 2, 2, 1, 4, 2, 3, 1, 2];

/** Every made-up note for `today` (a Date), as files { "journals/2026_12_07.md": text, "pages/Garden plan.md":
 *  text }, when each was last changed (times, in ms: To-dos and All pages sort by it) and made. Today has none: its notes are
 *  the welcome (web-core.js). */
export function sampleNotes(today) {
  // (noon, so that a change to or from summer time can't move a day)
  const ago = (n) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - n, 12);
  const two = (n) => String(n).padStart(2, '0');
  const name = (d) => { // the journal's own way of naming a day: "Dec 7th, 2026"
    const n = d.getDate(), th = (n > 10 && n < 14) ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
    return `${d.toLocaleDateString('en-US', { month: 'short' })} ${n}${th}, ${d.getFullYear()}`;
  };
  const fill = (text) => text
    .replace(/\{day (\d+)\}/g, (_, n) => name(ago(+n)))
    .replace(/\{on (\d+)\}/g, (_, n) => { const d = ago(-n); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${d.toLocaleDateString('en-US', { weekday: 'short' })}`; });

  const files = {}, times = {}, made = {};
  const add = (n, text) => { const d = ago(n); const f = `journals/${d.getFullYear()}_${two(d.getMonth() + 1)}_${two(d.getDate())}.md`; files[f] = fill(text) + '\n'; times[f] = made[f] = +d; };
  let n = 0;
  for (const [step, text] of RECENT) add(n += step, text);
  // the older days: the next kinds of note in turn, one after another
  let note = 0;
  for (let i = 0; (n += at(STEPS, i)) <= DAYS_BACK; i++) {
    const day = new Map(); // (kind → its note: one of a kind a day)
    while (day.size < at(NOTES, i)) {
      // (all seven kinds once, then all again in another order: 7 is prime, so p * step visits each)
      const round = Math.floor(note / KINDS.length), p = note++ % KINDS.length, kind = at(KINDS, p * (round % 6 + 1) + round);
      if (!day.has(kind)) day.set(kind, kind(round));
    }
    add(n, [...day.values()].join('\n'));
  }
  Object.entries(PAGES).forEach(([page, text], i) => { const f = `pages/${page}.md`; files[f] = fill(text); times[f] = +ago(3 * i + 2); made[f] = +ago(60 + 7 * i); });
  return { files, times, made };
}

/** The tour's page `text` for one kind of device ("Computer" or "Phone"): the lines for the other kind go,
 *  and those for this one no longer need their label. */
export function onlyFor(device, text) {
  const other = device === 'Phone' ? 'Computer' : 'Phone';
  return (device === 'Computer' ? text.replace(/[.;] on a phone, [^.\n]*\./gi, '.') : text)
    .replace(/, on a computer or a phone\. Where the two work differently[^\n]*/, '.')
    .replace(new RegExp(`^\\t*- \\*\\*${other}:\\*\\*.*\\n`, 'gm'), '')
    .replace(new RegExp(`^(\\t*- )\\*\\*${device}:\\*\\* (.)`, 'gm'), (_, dot, c) => dot + c.toUpperCase())
    .replace(device === 'Computer' ? /^- ## .*\(phone\)\n(?:\t.*\n)*/gm : / \(phone\)$/gm, '');
}
