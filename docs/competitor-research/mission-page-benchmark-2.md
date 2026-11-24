# Mission page benchmark, round two

Written 24 November 2026, after all 101 walkthroughs were published. The first
benchmark (`mission-page-benchmark.md`) measured us at 710 words, one image,
three content headings and no FAQPage, and concluded plainly that our pages
were not better and would not outrank. This re-measures.

## Where we stand

Measured from our own prerendered HTML, so these are what a crawler sees.

| Page | Words | H2 | H3 | Images | JSON-LD |
|---|---|---|---|---|---|
| `/missions/prologue` | 1,136 | 5 | 15 | 1 | FAQPage, BreadcrumbList |
| `/missions/checking-out` | 865 | 4 | 13 | 1 | FAQPage, BreadcrumbList |
| `/missions/tourist-trap` | 678 | 4 | 10 | 1 | FAQPage, BreadcrumbList |
| `/missions` | 16,582 | 8 | 5 | 0 | ItemList, BreadcrumbList |
| `/missables` | 2,107 | 23 | 5 | 0 | FAQPage, BreadcrumbList |

Competitors, read directly:

| | GTABase | PowerPyx |
|---|---|---|
| Words | ~600–700 | ~1,150–1,250 |
| Screenshots | 7, one per step | 18 |
| Headings | 5 H2, 7 H3 | 15 H2, no H3 |
| Metadata box | yes, with portraits | yes, as a bullet list |
| Jump links | yes (two are broken) | no |
| Prev/next | no | yes |
| Byline and date | neither | both |
| Video | no | no |
| Languages | 6 | 1 |

## What they do better than us

1. **Screenshots.** 7 and 18 against our 1. This is still the real gap and the
   one the owner has raised repeatedly. Ours is a licensed in-game photo of the
   region; theirs are captures of each step.
2. **Platform button prompts.** PowerPyx writes "L2 + Triangle", "Square / X".
   We have some of this inside step text but not consistently.
3. **A mini table of contents.** Both list the objectives up front. Ours has
   step headings but no jump list.
4. **Multilingual.** GTABase ships six languages. We ship one.

## What we already do better

- **Video walkthroughs.** Neither competitor embeds one. We do, click-to-load.
- **Published disagreements.** Nobody else shows where guides conflict. We put
  it on the page as "Where guides disagree".
- **Sources on every claim.** Neither page cites anything.
- **Freshness.** GTABase has no date at all; PowerPyx has a publish date but no
  "last updated". We carry a verified date and a content version.
- **Heading structure.** 10–15 action headings per page against GTABase's 7.
- **A real checklist** tied to the walkthroughs, which neither has.

## Gaps we closed in this pass

- **Missable warnings were in the data but not on the mission page.** Seventeen
  missions now carry a structured warning, rendered as a callout above the
  walkthrough — the same position GTABase uses, which is the right one.
  `/missables` doubled, from 1,054 words and 6 headings to 2,107 and 23.
- **Trophy per mission.** GTABase's contents link to a `#trophies` section that
  does not exist; PowerPyx has no trophy field. We now match the trophy off its
  own requirement text and show it in the facts box.
- **Prerequisites.** PowerPyx has "Requirement: finish X"; GTABase has none. We
  now show "Do first" as a link, taken from the sourced `unlockedBy` edges.
- **Prev and next.** PowerPyx has both, GTABase neither. We had next only. Now
  both — and because the lists are sorted by prerequisite, ours is genuinely
  play order rather than a guess.
- **Needed for 100%.** GTABase has this field and we did not.

## What nobody is doing

These came out of the forum research below, and are the openings.

1. **Mission troubleshooting.** No competitor mission page says what to do when
   a mission will not start or will not progress, which is one of the most
   common player problems and a high-intent search. We already document the
   waiting mechanics mission by mission; connecting them to the known
   softlocks and fixes would be unmatched.
2. **Patch awareness.** Rockstar shipped 01.002.002 (PS5) / 1.0.2.2 (Xbox)
   around 23 November, fixing a phone-call bug that blocked story progress.
   Not one competitor page mentions a game version. A "checked against patch X"
   line is both an honesty signal and genuinely useful while the game is being
   patched.
3. **Choice and outcome tables.** Both competitors describe choices in prose.
   We hold `choice` on individual steps and could show a compact table of
   choice, consequence and whether it is reversible. Nobody does this.
4. **Failure and recovery.** Neither page says what happens if you fail. We
   have some of it already (Child's Play fails if Andrés dies; Retry Checkpoint
   rather than restarting; the motorcycle section bug).
5. **Screenshot captions.** Both have images, neither captions them. If we
   expand our photo coverage, captioning is free differentiation.

## Forum and social research

English, Russian and Chinese sources. Reddit threads did not surface directly
in search results; what follows is from guide sites, forums and community
reporting.

**The dominant player problem is stuck missions, not strategy.**

- Rockstar's update 01.002.002 (PS5) / 1.0.2.2 (Xbox) fixes a bug that left
  players waiting for a story phone call that never arrived.
- A full console restart is needed, not rest mode or Quick Resume, which can
  restore the broken state.
- Reload a manual save from before the previous mission; an autosave can carry
  the broken state forward.
- Time-gated missions need in-game time to pass, so sleeping helps.
- Named softlocks: an early Lucia bank mission that will not progress after
  leaving the bank; Chapter 3 keeping control on Lucia after the Kelly County
  missing-persons case; Lucia remaining handcuffed after an arrest when the
  pair split onto separate bikes.

**Russian sources.** `gta6life.ru` runs a "Прохождение и помощь" board, and
`gamesisart.ru` has a 100% completion guide. The stuck-mission advice matches
the English sources. No Russian-language competitor appears to carry structured
missable data.

**Chinese sources.** 游民星空 (GamerSky) publishes an interactive全收集 map with
weapons, vehicles, collectibles and side-mission NPCs marked — the strongest
collectible-map work found anywhere in this research. 游侠网 (Ali213) organises
side missions one per page. 巴哈姆特 (Bahamut) has a Chapter 1 guide covering
rent collection, pipe fixing, the police chase and hidden cash. One useful
corroboration: 錯過支線不會導致無法白金或卡關 — missing side missions does not
block the platinum or soft-lock the game, which matches our own finding.

**What this tells us.** The competitive field is strong on screenshots and weak
on everything else: no sourcing, no conflict reporting, no freshness, no
troubleshooting, no patch awareness. Our structural advantages are real. The
image deficit is the one thing that is genuinely worse, and the honest route to
closing it is expanding the CC BY in-game photo set, not taking anyone's
captures.

## Measured photo coverage

The licensed photo set currently wires up 28 region photos and 4 place photos.
82 of 101 missions have a region, and 45 of those resolve to a photo. The 13
regions with no photo are all Vice City districts: Crosstown, La Perle,
Bayside, Salton, Waxman Island, Stockyard, Tequesta, Peacock Estates, Ocean
Beach, Downtown, Washington Beach, Starfish Island, Washington Island.

Expanding those 13 would take mission-page photo coverage from 45 to 101. That
is the single highest-value piece of image work available, and it uses imagery
we are already licensed to host.
