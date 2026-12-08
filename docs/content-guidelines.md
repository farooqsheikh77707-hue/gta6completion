# Content guidelines

How copy on this site gets written. These are rules, not preferences: the ones
with numbers in them are checked by `npm run audit:content`, and the ones
about honesty are checked by tests.

Audited and written 8 December 2026 against the 774-page build. Where a figure
appears below it was measured, not estimated — rerun the audit rather than
trusting a number in a document that has aged.

---

## 1. Who is reading

A person playing GTA 6 who stopped playing to look something up, usually on a
phone, usually mid-session. They want one fact. They did not come to read.

Two consequences that decide almost every wording question:

- **Answer in the first sentence.** Not after a paragraph setting up the
  answer. If the page is "where is this car", the location goes first.
- **The page is a reference, not an essay.** Nobody reads it top to bottom.
  Every section has to make sense opened cold.

## 2. Reading level: eighth grade, measured

Target: a 13-year-old reads it without stopping.

**Measure with Fernández Huerta**, the standard Spanish adaptation of Flesch.
Do not use English Flesch-Kincaid: Spanish words carry more syllables, so an
English formula reports ordinary Spanish prose as difficult and sends you off
shortening words that were fine.

| Fernández Huerta | Reads as |
| --- | --- |
| 90–100 | very easy |
| 80–90 | easy |
| 70–80 | fairly easy |
| 60–70 | normal |
| below 60 | **too hard — fix it** |

### Thin content: two thresholds, and only one is a bug

`audit:content` measures how many of a page's sentences are its own rather
than shared with its siblings, and treats the result two ways.

- **Under 3 sentences of its own → a defect.** The audit fails. A page with
  nothing to say about its entity should not have been generated.
- **3 to 8 → a watchlist, reported but passing.** Short honest records read
  this way. The thinnest rare-car pages say the name, the base model, the
  area, the class, the one guide that reported it, and that the car is in a
  hangar — because a hangar is all anybody published. Fifty-three of the 281
  share a location string with four or more siblings.

**Do not pad a record page to clear a threshold.** Padding is worse than
being short: it costs the reader time and it is what the scaled-content policy
is actually about. The two honest moves are to find more that is true about
the entity, or to stop indexing the page. Both are decisions a person makes,
which is why the script reports and does not fix.

`npm run audit:content` fails any page below 60. As of 8 December 2026 the
whole site passes, with the lowest family at 68 (`/vehiculos/<class>` hubs).

The two things that actually move the score, in order:

1. **Sentence length.** The site's median is 5–13 words a sentence. One idea
   per sentence. A sentence with a subordinate clause in the middle is two
   sentences.
2. **Word length.** Prefer the short word: *coche* over *vehículo
   automotor*, *sitio* over *ubicación* where either works.

What the score does **not** measure, and you still have to:

- **Unexplained terms.** "VCIA", "standout", "Smash 'N' Grab" score fine and
  mean nothing to a reader who has not met them. Gloss on first use, or route
  the term through `content/es/glossary.json` so the gloss is written once.
- **Lists.** A page built of table cells scores above 100 because the formula
  sees very short sentences. Read it as "this page is a list", not as "this
  prose is perfect".

## 3. Research before writing, in Spanish

**Never write a page before reading the SERP for its query.** Not to copy
anything — to find out what the question actually is and what wording people
use to ask it.

Required, every time:

1. Search the query **in Spanish**, and note the date. The English SERP for
   the same topic has a different competitive set and often a different
   dominant intent.
2. Note which results are Spanish and which are English ranking in Spanish.
   An English page ranking for a Spanish query is an open door.
3. Read the top three. Write down what they answer and what they skip.
4. Write the FAQ questions **in the wording the SERP uses**, not in the
   wording that reads most elegantly.

Record findings in `docs/competitor-research/` with the date. Research
without a date cannot be told from research that has gone stale.

### The Spanish competitive picture, 8 December 2026

Measured per cluster, because it differs sharply between them. Note that
`docs/competitor-research/gap-analysis.md` predates the Spanish conversion and
describes the **English** set (PowerPyx, GTABase, TimeSaver, GTABoss); it is
still useful for feature comparison and wrong about competition.

| Cluster | Spanish competition | Read |
| --- | --- | --- |
| 100% requirements | **Almost none.** One Spanish result (3DJuegos), thin — says finish the story, then check the stats menu. Everything else ranking is English. | Wide open. Highest-value writing on the site. |
| Rare cars / vehicles | **Almost none.** One low-quality Spanish aggregator. | Wide open, and the site has 281 records against competitors' 22–89. |
| Collectible cards | **Real.** Solo Jugadores (84 cards by neighbourhood, with a landmark each), Retrobroker (18 sets with pawn values). | Competitors publish per-card locations; this site does not. Compete on the angles they lack, not on location lists. |
| Trophies | **Crowded.** Eurogamer.es, Solo Jugadores, Playnius, Gamex, Moyens. | Authority sites. Do not try to out-list them; win on what they get wrong. |
| Map | **Contested.** GTABase has a Spanish map (3,391 locations, 97 categories), Vandal covers the map editorially. | The site's 4,102 points are competitive on volume. |

## 4. Never invent. Translation is not invention.

The standing rule: **never invent GTA 6 information. An unknown value is
`null`, not a guess.** A page may say "nobody has published this"; it may not
fill the gap.

The line that matters in practice, because it is easy to get backwards:

- **Translating a published fact is not inventing.** "Car wash" → *"Un túnel
  de lavado"* asserts nothing new. Leaving it in English because translating
  it feels like editing the data is the **wrong** call — it hands the reader a
  fact they cannot read.
- **Expanding a published fact is inventing.** "Car wash" → *"el túnel de
  lavado de Washington Beach"* adds a location nobody published. Not allowed,
  however likely it is.
- **Expanding an abbreviation is inventing** unless a source expands it.
  "VCIA" probably means Vice City International Airport. Probably is not a
  source. Gloss it as the guides' own abbreviation, or leave it.

Corollary for generated data: `content/cards.json` and
`content/vehicles.json` are **built from `data/*.csv`** by
`scripts/build-cards.ts` and `scripts/build-vehicles.ts`. Editing the JSON is
silently discarded. Translations of dataset values belong in a dictionary —
`content/es/ui.json` or `content/es/glossary.json` — not in either file.

### Where each kind of string lives

| File | Holds | Changed by |
| --- | --- | --- |
| `content/*.json` | facts about the game, schema-validated | an evidence run |
| `content/es/ui.json` | interface copy, our writing | freely |
| `content/es/glossary.json` | our Spanish for an in-game menu term, every entry unconfirmed | freely, but `confirmed` needs a screenshot |
| `content/es/requirements.json` | the 35 requirements' Spanish names and our strategy writing | freely |

The last one is the pattern to copy when a page family needs per-entity
writing: keyed by the entity's id, held beside the dictionary rather than
inside the validated dataset, and covered by a test that every live entity has
an entry. See `lib/requirement-copy.ts` and `tests/requirement-copy.test.ts`.

## 5. Write for the reader, which means in their language

A Spanish page that answers in English has not answered.

As of this audit the vehicle cluster is 435 of the site's 465 indexable URLs,
and it fails this rule: 65% of the 281 rare-car locations read as English, and
71% are three words or fewer. A reader looking up a car is shown `VCIA /
Lockup` where competitors write a sentence they can act on.

The rule this produces: **the one field a reader came for is in Spanish, in
full, or the page does not ship.** Supporting fields can lag. The headline
fact cannot.

## 6. Semantic SEO: write about an entity, not around a keyword

The site is a database about one entity, *Grand Theft Auto VI*, and its pages
are about entities inside it. Write that way.

- **One page, one intent.** If a page answers two questions, it is two pages
  or one page with the second as a section a reader can link to.
- **Name the entity, then its relations.** A rare car page says what it is, the
  base model it is built on, where it is, who reported that, and what it does
  *not* count toward. Those relations are the content.
- **Answer the negative.** "This does not count toward the 100%" is often the
  most valuable sentence on the page, because it is the thing the reader got
  wrong. Competitors blend the three completion systems into one percentage;
  keeping them apart is the differentiator, so say so on the page.
- **Headings are questions, in the reader's words.** `¿Dónde está el X?`
  beats `Ubicación`.
- **Structured data mirrors the visible text.** `lib/structured-data.ts` owns
  the graph. Never put a claim in the markup that is not on the page.

Things that are not semantic SEO and should not be mistaken for it: keyword
density, synonym stuffing, and writing the entity's name more often than a
human would. All three make a page worse to read, which costs more than they
could return.

## 7. Google's content guidance, and what it means here

Written for the policies as they stand; recheck when they change.

- **People-first content.** The test Google publishes is whether the page
  would be worth reading if search engines did not exist. The honest-provenance
  labelling on this site passes that test easily, and is the reason to keep it
  prominent rather than tuck it into a methodology page.
- **Experience is the one E this site cannot claim.** Nobody here has played
  the game. So pages say so — "no lo hemos probado nosotros en el juego" —
  and claim only what they are: careful compilation of published guides, with
  the disagreements shown. That is a real and defensible position. Pretending
  to first-hand experience would be the one thing that could sink the site.
- **Scaled content abuse** is the live risk, not a hypothetical one. 435 of
  465 indexable URLs come from one dataset. What keeps them legitimate is that
  each carries facts about its own entity plus provenance for them. What would
  make them abuse is generating pages for entities there is nothing to say
  about. The existing indexability gate already holds 130 of 277 base-vehicle
  pages back for exactly this reason — **do not weaken it to grow the page
  count.**
- **Hidden text and doorway pages**: not applicable, and must stay that way.
  The spoiler system hides names from readers by design; it must never hide
  text from readers while showing it to crawlers. The server-rendered HTML and
  the rendered page say the same thing.

## 8. On ranking patents

Treat patents as **direction, not mechanism**. A granted patent shows what a
search company considered; it is not evidence that the thing ships, or ships
that way. Anyone who tells you a patent is a ranking factor is selling
something. Two ideas from that literature are genuinely useful here because
they are good writing advice regardless:

- **Information gain.** A page that repeats what the top results already say
  adds nothing, however well written. Before publishing, be able to name the
  sentence on the page that exists nowhere in the top three results. On this
  site that sentence is usually about provenance or disagreement — *which*
  guides say a thing, how many, and where they contradict each other. No
  competitor publishes that. It is the asset; lead with it.
- **Query deserves freshness.** For a game three weeks old, facts move. The
  `updatedAt` manifest date, the changelog and the per-field verification
  status are how the site shows its work. Bump them honestly; never bump a
  date to look fresh.

A worked example of information gain available right now and taken by nobody:
guides report the collectible-card total as 149, 484 and 526. A page that
explains **why the three numbers differ** would be the only one, and it needs
no new data — only the disagreement the site already records.

## 9. The two vocabularies that must never merge

This is a correctness rule, not a style rule, and tests enforce it.

- `lib/agreement.ts` counts **how many guides say the same thing**. It must
  never imply anybody checked. Three guides repeating each other is not
  corroboration.
- `components/Badge.tsx` says **who checked, in the game**.

In Spanish *verificado* and *confirmado* are everyday synonyms, so nothing in
the language keeps these apart — only the tests do. Never reach for one of
those words to describe an agreement count.

## 10. Before you publish

```bash
npm run validate        # content schema gate
npm run build
npm run audit:content   # readability, depth, originality
npm run audit:html      # titles, headings, accessibility, outbound links
npm run editorial       # what is missing, and why a page is not indexed
```

And by hand, because no script catches these:

- [ ] Read it on a phone-width window. Is the answer visible without scrolling?
- [ ] Dated SERP research exists for this page's query.
- [ ] Name the one sentence here that is in no competing result.
- [ ] Every term a newcomer would not know is glossed on first use.
- [ ] Nothing is asserted that no source states. Unknowns say so.
- [ ] No agreement count is described with a verification word.
- [ ] Titles 65 characters or fewer (`audit:html` warns past that).
