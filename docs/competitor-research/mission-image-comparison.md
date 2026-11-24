# Mission images: where we stand, and the options

Prepared 24 November 2026, before launch. Written to answer one question: how
do our mission pages compare with the competition on images, and what should we
do about it.

## The short version

On a per-mission basis the competition has **5 to 18 step-by-step screenshots**
and we have **one photograph of the surrounding area**. That gap is real and it
matters for the commonest thing a reader wants — *is this the right door?*

Everything else on the page we already win: they have no captions, no videos, no
sources, and no diagrams.

The obvious fix — copy their screenshots — does not survive contact with where
those images come from. Details below.

## The sample, measured

Three missions, read off the live pages on 24 November. Counts are of
article-body images, excluding logos, avatars, adverts and related-article
thumbnails.

| Mission | GTABase | PowerPyx | Beebom | VGC | Ours |
|---|---|---|---|---|---|
| Coming Home | 7 | 18 | 13 | — | 1 |
| Checking Out | 5 | — | — | blocked | 1 |
| Tourist Trap | 6 | — | — | — | 1 |
| Hey Arnold! | — | — | 10 | — | 1 |
| Gear Up | — | — | 6 | — | 1 |
| Swamped | — | — | 5 | — | 1 |
| Feng Shui | — | — | 5 | — | 1 |
| Home Sweet Home | — | — | 4 | — | 1 |

VGC returns 403 to any automated request. That is worth noting on its own: the
sites with the most images are also the ones actively blocking automated
collection.

Our own figures across all 101 mission pages:

| | Count |
|---|---|
| Pages with an in-game photograph | 84 of 101 |
| Pages with a diagram | 3 |
| Pages with a video walkthrough | 1 |
| Pages with no visual at all | 17 |

The 17 with nothing are listed at the end of this document. Every one of them
is a mission with no single location — a smuggling flight with drops across the
map, a night out moving between three places, a lab hunt that is map-wide by
design. A region photograph there would mean naming one place as where the
mission happens, and the page prints that as "Starts in". An empty space is
better than a wrong statement of fact.

## Why we cannot simply take theirs

A tool was built to download images from nine competitor sites and file them
against our page sections. Reading what those images actually are stops the
idea:

**Beebom credits every image on its mission pages to Rockstar Games.** Measured
across six of their mission pages:

| Beebom page | Body images | Credited to Rockstar |
|---|---|---|
| Coming Home | 13 | 13 |
| Hey Arnold! | 10 | 10 |
| Gear Up | 6 | 6 |
| Swamped | 5 | 5 |
| Feng Shui | 5 | 5 |
| Home Sweet Home | 4 | 4 |

**43 of 43 carry a Rockstar Games credit. None credits anyone else, and none is
uncredited.** Four to thirteen per page.

One page is worth reading closely: Home Sweet Home credits "Rockstar Games
(screenshot by Beebom)". That is the honest description of what all of these
are — Beebom pressed the capture button, and what the capture contains is
Rockstar's audiovisual work. The person taking a screenshot of a game does not
thereby own the game's artwork.

So copying from Beebom would not be taking a competitor's photography. It would
be taking **Rockstar's artwork**, with a competitor as the middleman. Our media
policy already classes that as link-only for commercial use, which is the
category this site falls into, and routing it through a third party changes
nothing.

GTABase and PowerPyx carry no credit line at all, which means their provenance
is unstated rather than cleared. Their images are the same kind of thing —
captures of Rockstar's game — they simply do not say so. Taking images whose
rights-holder is unstated is not safer than taking images whose rights-holder
is named; it only makes the position harder to check.

Two further points of fact about the tool, for completeness:

- It sends a custom User-Agent and Referer in order to get past sites that
  block automated collection. The "blocked" column in its own report measures
  which blocks it defeated.
- Its companion script stamps `gta6completion.app` into a footer on the copies,
  which presents another party's image as ours.

## What the competition does not have

Measured on the same pages:

- **Captions: none.** Not one of the seven pages captions its images. The
  reader is shown a corridor and left to work out which step it belongs to.
- **Videos: none.** No embedded walkthrough video on any page read.
- **Sources: none.** No page cites where a claim came from.
- **Diagrams: none.** Nobody draws the relationships — which is why our heist
  chain, missable timelines and margin charts have no equivalent anywhere.
- **Freshness: inconsistent.** GTABase shows no date at all. PowerPyx shows a
  publish date and no last-updated.

## The options

**1. Finish the licensed photo set.** The gtadb.org project publishes in-game
photographs under CC BY 4.0, which permits commercial reuse with credit. We
host 80 and credit every one.

How many more are actually available, measured against our own cached index
rather than estimated: **209 landmarks carry a photograph across the 17 regions
we have indexed, and we hold 49 of those** (plus 31 region and place files,
making the 80). So the realistic upside is around **160 further photographs in
the regions our missions actually use** — not the four-figure number quoted
earlier in this project, which came from a count of the whole photo directory
across all of Leonida and has not been re-verified.

Why we only hold 49 of the 209: the first pass sampled three per region. Taking
the rest needs the index that maps a photo id to its subject and district,
because without it there is no way to know what a photograph shows, and an
uncaptioned photograph placed on a guess is worse than none. That index returns
403 to automated clients. A person opening
`map.gtadb.org/data/landmarks.json` in a browser and saving it into the
repository unblocks it. *Cost: an hour, once the file exists. Risk: none.*

**2. Ask for permission.** Nine sites, a short email each. Two or three yeses
would cover a lot of pages, and a credited licence is a normal thing to grant.
*Cost: an afternoon. Risk: none. Likely partial success.*

**3. Player submissions.** The submission form already exists. Screenshots sent
in with permission and credit fill the same slots and strengthen the
verification story rather than weakening it. *Cost: already built; needs
promotion. Risk: none. Slow to accumulate.*

**4. Rockstar's press assets.** Worth reading the current terms rather than
assuming. Some publishers license screenshots for editorial use; whether this
site counts as editorial is the question to answer before relying on it.
*Cost: a reading of the terms. Risk: depends on the answer.*

**5. Buy or commission captures.** Someone who owns the game captures the
shots we specify and licenses them to us. *Cost: real money. Risk: none. Fully
ours afterwards.*

**6. Do nothing on photographs and lean on what we have.** 81 of 101 pages
carry a licensed photograph; the gap is specificity, not absence. Our
advantages — sources, captions, diagrams, conflict reporting, freshness — are
things no competitor has and cannot cheaply copy.

## Recommendation

Options 1 and 2 in parallel, then 5 for the missions that still matter after
those land. They are cheap, they are safe, and option 1 is one file away from
being done.

What I would not do is option 7, the tool. The images are substantially
Rockstar's, the collection defeats deliberate blocks, and the output would be
branded as ours. For a site whose entire argument is that it shows its sources,
that is the one shortcut that costs more than it buys.

## The 17 mission pages with no visual

Lab Fees · Clean Up After Donnie · Down to Earth · Day Release · Kitty Litter
Labs · Yasmani's Jewelry Jobs · Another Life · Heavy Lifting · Making Gainz ·
Child's Play · Team Building · Tie Up Loose Ends · Blood Sweat and Gear ·
Starting From Zero · Doggie Bag · Operation Savage Glory · The End of the Road

All 17 have no region recorded, because the mission has no single place. Four of
them — Heavy Lifting, Making Gainz, Team Building and Blood Sweat and Gear —
share Ajax Gym, so one lookup would cover four pages; guides place that gym in
Washington Beach, in Vice Beach and in Rialto Islands, so it is left unset
rather than settled on a majority.

Option 1 would fix most of the remainder, because a photograph of the specific
building a mission starts at does not depend on the mission having one region.
