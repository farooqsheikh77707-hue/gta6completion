# What competitors have that we do not

Measured 22 November 2026 against the live deployment at
`gta6completion.vercel.app`. Figures are counted from the served HTML, not
estimated, and competitor claims are quoted as their claims.

## The headline numbers

| | Images | YouTube refs | Approx. words |
| --- | --- | --- | --- |
| **Completion Atlas homepage** | **0** | **0** | 1,462 |
| **Completion Atlas collectible page** | **0** | **0** | 492 |
| PowerPyx 100% checklist | 39 | 5 | 6,123 |
| GTABase 100% guide | 43 | 2 (+1 iframe) | 3,741 |
| TimeSaver completion tool | 33 | 0 | 3,189 |
| GTABoss checklist | 32 | 0 | 1,773 |

We have **no images at all** on any page. The only `<svg>` elements are my
own search and theme-toggle icons. Every competitor runs 32–43 images per
page. This is the most visible difference and the first thing a visitor
notices.

## Gap 1 — Images, and the decision behind it

The 32–43 images competitors carry are not all the same thing, and the
distinction decides what we can do about it.

**(a) Rockstar promotional art used as section and region headers.**
TimeSaver serves `/cdn/tools/gta-6/art/` files named `vice-city-towers`,
`leonida-keys`, `grassrivers`, `port-gellhorn`, `ambrosia`, `mount-kalaga`,
`vice-city-harbor`, `kalaga-heli`. GTABoss leads with
`gta-6-pc-jason-lucia-red-muscle-car-sunset-1200x675.webp`. These are
Rockstar's own screenshots, re-hosted on their CDNs and used as decorative
region art.

This is where almost all of their visual richness comes from, and **it is a
policy decision, not an engineering one.** Our footer currently states no
Rockstar branding, logos or official art, and that was a deliberate choice.
Fan sites widely re-host press-kit screenshots and Rockstar generally
tolerates it, but "widely done" is not the same as "permitted", and I am not
in a position to give a legal opinion. **This one needs the owner's
decision.**

**(b) Site and navigation icons.** GTABoss's `/nav/marks/` game logos,
TimeSaver's SVG logo, menu, dropdown and social icons. Ordinary interface
furniture.

**(c) In-game location captures.** PowerPyx publishes roughly three per
collectible location. These are their own captures. We already read them as
evidence and link rather than re-host, which is the right policy and should
not change.

### What we can do with no legal risk at all

- **Our own icon set.** One SVG per collectible category, activity type,
  trophy grade and evidence status. Drawn by us, so no provenance question.
  This alone would close most of the *perceived* gap, because a large share of
  competitor images are small icons rather than photography.
- **Original region illustrations** for the nine or so Leonida regions —
  commissioned or generated, and ours. This is the same approval item already
  blocking the map.
- **Open Graph images** so shared links are not bare text. We currently have
  none, which hurts every share on Discord, Reddit and X.

## Gap 2 — The interactive map, and it is a chasm

GTABase's map page states, in its own words, that it "currently lists 3391
locations" across "97 categories", with found-tracking free for guests in the
browser and synced across devices for signed-in "MyBase" members.

Ours renders **zero markers**, because no location has been positioned from
footage we have read, and eyeballing a coordinate would be inventing data.

Two honest observations about closing it:

1. **We cannot copy their data.** That is their compiled database. Copying it
   would be both a rights problem and a breach of our own rule against
   restating other people's work as ours.
2. **The only scalable source is players.** Community submissions with
   review — which is Phase 2 and currently blocked on the Supabase budget.
   Without that, the map stays sparse no matter how good the interface is.

So the map gap is not a design problem and not a coding problem. It is a data
pipeline that needs either a budget or a different free backend.

Worth noting for calibration: not every competitor is ahead here. A
launch-week Italian companion site ships a map with only 20 demonstration
markers, and several fan maps are built from trailers and are explicitly
speculative. Sparse-but-honest is a defensible position; **silent** sparseness
is not, which is why the map page says so.

## Gap 3 — Content depth per page

PowerPyx's single checklist page runs ~6,123 words. Our homepage is 1,462 and
our flamingo collectible page is 492. Thin pages rank poorly and convert
poorly, and this is the gap that needs **no new data and no permission** —
only writing.

The cheapest real wins, in order:

1. **Per-requirement detail.** We now hold menu paths for 26 of the 35
   requirements. Each requirement page could carry how the counter behaves,
   what the common mistake is, and whether progress during the story counts.
   That is our own writing about facts we already have.
2. **The nine remaining requirements with no menu path**, which are mostly
   value-based totals.
3. **Per-collectible-category guidance** even without per-item locations:
   what the category is, how the counter appears, what order to do it in.

## Gap 4 — Video

PowerPyx references YouTube five times on one page; GTABase embeds an iframe.
We have none. Embedding someone else's video is low effort and legitimate
(YouTube's player is built for it), and it adds dwell time. The caution is
that an embed is third-party JavaScript on a site whose pages already carry
178 KB — so link thumbnails rather than auto-embedding, or load the player on
click.

## Gap 5 — Accounts and cross-device sync

GTABase syncs found-state across devices for signed-in members. Our progress
is browser-local by design, with share links and export as the escape hatch.
This is a real gap for anyone playing on a console and browsing on a phone,
and it is the same Phase 2 blocker as the map.

## Gap 6 — Things we deliberately do not have

Recording these so they are not mistaken for oversights:

- **Per-mission detail pages.** 91 missions hold five fields each; 91 stub
  pages would be the thin-page generation the content spec forbids.
- **Vehicle, character, weapon and animal databases.** Totals only, because no
  source publishes verified per-item lists. Inventing 277 vehicle records is
  the one thing the design brief and the content rules both forbid.

## What we have that none of them do

The differentiator is not volume, and it is worth being clear about, because
the right strategy follows from it.

- **Per-field evidence labelling** with sources, agreement counts, recorded
  conflicts, and an explicit refusal to call three agreeing publications
  "independent". At least one rival states its counts come from PowerPyx and
  are unverified; none of them label *per field*.
- **In-game menu paths** for 26 of 35 requirements — where to actually read
  your count — each marked when it is single-sourced.
- **Three completion systems kept apart.** Every competitor blends them into
  one percentage.
- **Multiple playthroughs**, and **share links that encode progress with no
  account**.
- **A stream overlay** that renders as a chrome-free, zero-JavaScript page.
- **Ctrl+K search that redacts spoiler names by construction.**
- **Missables with three-valued permanence**, including "disputed" where
  sources contradict.
- **A "Stuck at 99%?" diagnostic**, which is the highest-intent query in this
  niche.
- **No signup and no tracking.**

## How the interactive maps are actually built — 22 November 2026

Investigated after a prompt to look at `promptowy.com/en/gta-6/gta-6-interactive-map/`.
This is the most important finding in this document, because it removes the
blocker I had recorded as needing commissioned artwork.

**Promptowy's map is Leaflet, and its base tiles are not its own.** They are
hotlinked from a public GitHub repository:

```
raw.githubusercontent.com/rolux/gtadb.org/<sha>/maps/tiles/6/day/{z}/{z},{y},{x}.jpg
```

### What that repository licenses

`rolux/gtadb.org` carries two licence files, and the second is the one that
matters:

- `LICENSE` — **MIT**, for the code.
- `LICENSE-DATA` — **Creative Commons Attribution 4.0**, and it names the
  assets explicitly: *"all data and image files in this repository (e.g.
  map/data/\*/landmarks.json, map/photos/\*\*.jpg, map/tiles/\*\*.jpg, etc.)
  are licensed under CC BY 4.0."*

Required attribution, as the file states it:

> "GTA VI Map Tiles (CC BY 4.0) — https://map.gtadb.org"
> "GTA VI Landmarks Data (CC BY 4.0) — https://map.gtadb.org"

### What it contains

`map/data/6/landmarks.json`, 709 KB, inspected directly:

| | |
| --- | --- |
| Landmark records | **3,754** |
| Named, rather than "?" | 1,022 |
| With a real-world address | 1,996 |
| Coordinates | In-game map x/y per record |
| Regions | Vice City 1,151 · Vice Beach 531 · Key Lento 256 · Port Gellhorn 242 · Capri 196 · Hamlet 175 · Mariana County 109 · Ambrosia 96 … |

Each record pairs an in-game landmark with the **real Miami building it is
based on**, including street address and real-world latitude and longitude —
for example the in-game "Vice Regal" in Washington Beach against *The
Ritz-Carlton Bal Harbour, 10295 Collins Ave*.

The region names match ours, which means positions can be reconciled with
`content/regions.json` rather than guessed.

### What this does and does not solve

**Solves:** the base map. We no longer need artwork commissioned before a map
can exist, and the tile set gives the full-map reference that coordinate
derivation needs. That was the hard blocker.

**Does not solve:** collectible positions. This is a landmark and building
database, not a 100%-completion dataset. There are no flamingo positions in
it. Tracking collectibles on a map still needs per-item data, which still
comes from guides filling in or from player submissions.

**Opens something new:** 1,996 in-game landmarks paired with their real
Miami counterparts is a genuinely strong page that none of the completion
competitors publish. It is also CC BY, so it is usable with credit.

### Three honest caveats

1. **CC BY covers their work, not Rockstar's.** The tiles are presumably
   derived from the in-game map, and the repository cannot license Rockstar's
   underlying rights. This is the same underlying question as re-hosting
   Rockstar screenshots. What is different is that here there is an explicit,
   documented grant with clear attribution terms from the people who made the
   tile set — a materially better position than scraping a competitor, and
   it is what other sites are relying on.
2. **Do not hotlink `raw.githubusercontent.com`.** That is what Promptowy
   does, but GitHub's terms discourage using raw as a CDN, and a repository
   rename or a rate limit breaks the map silently. CC BY permits
   redistribution, so the tiles should be copied and served from our own
   origin. The repository is 3.6 GB in total, so only the GTA VI tile
   pyramid at the zoom levels we need.
3. **Attribution is not optional.** It must be visible on the map itself, not
   buried in a methodology page.

## Query research — what people actually type

From SERP research, 22 November 2026. These phrasings now drive the
requirement-page FAQ wording, rather than wording that merely reads well.

| Intent | How people phrase it | Covered? |
| --- | --- | --- |
| Can I skip some | "do I need all of them", "how much can you skip" | Yes — answer varies by the record's spare count |
| Where to look | "where do I check my progress", "where is the checklist" | Yes — uses the menu path, on 26 of 35 pages |
| When it unlocks | "when does the 100% checklist unlock" | Yes |
| Losing access | "is anything missable", "points of no return" | Yes, and links to `/missables` |
| Why no percentage | "gta 6 completion percentage" | Yes |
| How long | "how long to 100%", "how long to platinum" | **No — we hold no time data** |
| Per character | "does it count for Jason and Lucia" | **No — unestablished except for meditation spots** |

Two were deliberately left unanswered rather than guessed. Trophy guides put
the platinum near 200 hours, but that is the platinum and not the 100% list,
and conflating them would be wrong. Only one character-specific detail turned
up anywhere — meditation spots are said to count once for Jason and once for
Lucia — and nothing states whether the checklist is shared or per character.

### Facts found in research, not yet entered

Each is single-sourced or loosely sourced, so none has been added to the
dataset. Listed here so the next evidence run can cross-check them rather
than rediscover them:

- Meditation spots reportedly count **once per protagonist**, so each spot
  counts twice. If true this changes how the requirement should be explained.
- Animals are **studied with binoculars, not hunted** — unlike RDR2. A
  genuinely useful clarification if confirmed.
- PowerPyx estimates **200–300+ optional tasks exist** against the 100
  required.
- One guide puts the whole 100% list at roughly **60% of everything the game
  offers**.
- Stick-ups given as **50 of 91** by one guide; worth checking against ours.
- "A Long Road" is worth **100 Gamerscore** on Xbox.

## What has been closed so far

- **Share card.** The site had no `og:image` at all; every shared link was
  bare text. Now generated at build time from our own tokens, with counts
  read from the content bundle.
- **Our own icon set.** 24 line icons in `components/Icon.tsx`, mapped to all
  25 real category slugs, applied to every tracker group header and the
  homepage database grid. A hub page went from 2 SVGs to 11. No third-party
  artwork, so no rights question.
- **FAQ depth and structured data.** Requirement pages now answer six
  questions in the wording people search, with `FAQPage` markup built from
  the same array as the visible text so the two cannot drift apart.

## Recommended order

1. **Turn on indexing.** `SITE_INDEXING=on` in Vercel and redeploy. Nothing
   else on this list matters while every page says `noindex` — and it is
   currently the only thing standing between all of the above and a visitor.
2. **Decide the Rockstar-art policy.** It gates the single most visible gap.
   If the answer is no, commission the icon set and region art instead.
3. **Add Open Graph images.** Cheap, and every shared link is currently bare
   text.
4. **Write the per-requirement depth.** No permission and no new data needed.
5. **Draw our own icon set.** Closes most of the perceived image gap with zero
   rights risk.
6. **Decide on a free backend** for submissions and sync, since the map and
   accounts both depend on it and Supabase is out on cost.
