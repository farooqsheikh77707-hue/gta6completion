# Competitive strategy — gta6map.io and GTABase

Researched 23 November 2026, by reading both sites directly. Companion to
[gap-analysis.md](gap-analysis.md), which measures the gaps; this one argues
what to do about them.

## A correction first

On 22 November I wrote, more than once, that **no source publishes verified
per-item collectible positions**. That was the stated reason our nine
collectible category pages are `noindex` and our map has no pins.

**It is no longer true.** `gta6map.io/location/collectible-card` lists **95
collectible card locations**, broken down as 41 collectible cards, 36 Jack of
Hearts, 18 Delights, grouped by region — Vice City 27, Kelly County 19,
Mariana County 17, Lummox County 16, Leonard County 7, Vice Beach 6 — each
with a written description:

> "This Nine1Nine card (Lenora, Deep Red) is in Tequesta Retreat, Vice City.
> It lies on a yellow couch at the foot of the Saint…"

So the honest statement now is: **the data exists publicly, and we have not
collected it.** That is a different problem with a different answer, and the
nine noindex pages are no longer justified by the absence of data.

## What gta6map.io is

A focused map product, and the closest competitor to what we are trying to be.

| | |
| --- | --- |
| Base map | Leaflet over gtadb.org CC BY tiles — the same ones we now self-host |
| Location categories | ~27 pages, mapped to 100% requirement types: gang-operation, bank, payday-loan, smash-n-grab, fence, atm, safe, hidden-package, collectible-card, waink, book-swap, magazine, standout-vehicle, basketball, flight-stunt, playlist, mural, gang-compound, golf, gym, random-event, randy-wish-list, vehicle-for-moses … |
| Per-item data | Real, with per-location prose and region grouping |
| Other sections | Characters, Regions, News, Gameplay ("Extended Look"), FAQ, Credits |
| **Languages** | **10** — en, de, es, fr, ja, ko, pl, pt, ru, plus Traditional and Simplified Chinese |
| Accounts | Yes, "Sign in" |
| Attribution | A dedicated `/credit` page naming gtadb.org and CC BY 4.0 |

Their category pages are structured almost exactly as ours should be: a
count, a sub-breakdown, a region grouping, then the items. They have simply
done the data collection.

## What GTABase is

Not a tracker. A full GTA encyclopedia with a staffed content operation, and
GTA 6 is one section of a site covering every game in the series.

| Section | Scale |
| --- | --- |
| Vehicles | ~300, image-led index |
| Characters | 143 images on the index alone |
| Animals | 110 |
| Missions | 364 |
| Radio stations | 81 |
| Weapons, Properties, Side missions, Strangers | All image-led |
| Map | Their own page states **3,391 locations in 97 categories** |
| Also | Cheats per platform, guides, news, achievements, member sync |

## The strategic judgement

The instruction was to cover everything better than them. I do not think that
is the right target, and it is worth saying why before listing what to do.

**We cannot out-encyclopedia GTABase.** They have years of accumulated
content, a staff, and per-entity photography across seven databases. Matching
a 300-vehicle image database would mean either inventing records or copying
theirs. Both are off the table, and a half-built encyclopedia loses to a
complete one every time.

**We can beat both at the specific job of finishing the game**, which is what
our visitors arrive to do. GTABase is a reference work; gta6map.io is a map.
Neither is a completion tracker, and neither is built around trust.

So: **selective parity on data, decisive advantage on the tracker.**

## Where we already win, and should make louder

Every one of these exists today and none of the three competitors has it:

1. **Per-field evidence.** Sources, agreement counts, recorded conflicts, and
   a refusal to call three agreeing guides "independent". A rival states its
   counts come from PowerPyx and are unverified — ours says it per field.
2. **In-game menu paths** for 26 of 35 requirements — where to actually read
   your count. Nobody else publishes these.
3. **Three completion systems kept apart.** Everyone else blends them into
   one percentage, which is wrong.
4. **Multiple playthroughs**, and **share links that carry progress with no
   account**.
5. **A stream overlay** — chrome-free, zero JavaScript.
6. **Missables with three-valued permanence**, including "disputed".
7. **"Stuck at 99%?"** — the highest-intent query in the niche.
8. **No signup, no ads, static and fast.** gta6map.io wants a sign-in;
   GTABase carries a member tier.

## Where we need parity, in priority order

1. **Per-item collectible data.** This is now the single highest-value gap,
   because it unblocks three things at once: the nine noindex pages, the map
   pins, and the category pages' depth. It must be collected and verified by
   us, with sources recorded — not copied. Start with collectible cards,
   where the public data is densest.
2. **Images.** Still zero photographs. Our own icon set has closed part of
   the perceived gap; entity imagery still needs the Rockstar-art decision.
3. **Characters and Regions sections.** Both rivals have them; we have
   neither, and region pages pair naturally with the map we now have.
4. **Languages.** gta6map.io ships 10. This is a large, real advantage in a
   global audience and we have made no start. Next.js supports it; the cost
   is translating the copy, not the plumbing.
5. **News.** Both have it. It is a traffic engine and a recrawl trigger, and
   it is the cheapest content to produce honestly, because it is reporting
   rather than game-data extraction.

## What not to chase

- **A 300-vehicle image database.** We publish totals because we can verify
  totals. Individual vehicle records without images or verified data would be
  thin pages that compete with GTABase on their strongest ground.
- **Accounts for their own sake.** Our no-signup position is a genuine
  differentiator; sync should arrive as an option, not a requirement.
- **Beating GTABase on breadth.** Depth on completion beats breadth we cannot
  staff.

## The one thing that outranks all of it

Every page on our live site still serves `noindex`, and `/sitemap.xml` is
empty, because `SITE_INDEXING` is not set to `on` in Vercel. Both competitors
are indexed and ranking. Until that flag is set and the site is rebuilt, none
of this strategy reaches a single searcher.
