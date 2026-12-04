# Vehicles dataset — notes for the pipeline

## Files
| File | Rows | One row per |
|---|---|---|
| `gta6_vehicles_base.csv` | 277 | base model in Progress → Vehicles (Cars 157, Bikes 29, Watercraft 28, Aircraft 16, Service 47) |
| `gta6_vehicles_standout.csv` | 281 | Standout one-off, linked to its base model |

Counts match the in-game totals exactly. There are no duplicate names.

## Status columns (same logic as `data/cards/`)
- `name_status` (base): how many independent lists include the name. allthings.how is built from the in-game menu. gameta and gta6gang are independent lists.
  - 127 rows are verified_3plus, 140 are two_sources and 10 are one_source.
  - The one-source rows are Aphid, Aerobike, Crusher, Bottcher 020, Swift, Crake, Taco Van, Brigade, Dump and CR5013. Check their spelling in-game.
- `where_status`: 62 base models have a reported spawn. The other 215 are left blank instead of guessed. Most of them are common traffic cars.
- `location_status` (standouts): every standout has a location line.
  - 13 lines are confirmed by a second guide.
  - 1 is a conflict: Vanessa's Growler has three different garages reported.
  - The other 267 are one_source. Promote them as players confirm.
- 37 standouts have a base model that could be either year variant, for example Gauntlet Custom or Hellfire. `base_model` is blank for those, and the options are in `notes`.
- `standout_category` (Ultra-Luxe, Patriot and so on) is empty for now. The guides disagree on it, so it needs one more pass.

## Competitors and where we can win
- **gtabase** (311–319 vehicles, 238-pin map): has the best spawn map, but its data is legally off-limits for copying. It has no confidence flags and no Spanish version.
- **gameta** (558 entries, stats, compare tool): the biggest site. It has no completion tracking, no verification and no conflict flags.
- **gta6gang / eklipse / leonidabay**: lists of 104–315 vehicles. Only eklipse shows a "listed by 2+ guides" column, so that kind of trust signal works.
- **Rare-car guides** (raiddex, gamebrief, alcasthq, conquestcapped): show the tracker or tool needed and the chapter. None of them links a one-off to its base model or to the official tab counts.
- **Counts vary from 130 to 558 across sites.** Our structure follows the official tab counts (277 + 281). That ends the "how many vehicles" confusion and gives a clear page angle.

### Features none of them have
1. A per-vehicle checklist that mirrors the Progress menu (Cars 157 / … / Standout 281) and saves progress.
2. A "where to find it" status badge plus a "report a spawn" form that feeds `submissions`.
3. Randy's Wish List (13 cars every guide agrees on, plus extras flagged as one-guide) and Moses request lists as filters.
4. Edition filters (Ultimate Edition / Vintage pack / GTA+) so standard players can hide cars they can't get.
5. A conflict callout on disputed entries, like the card pages.
6. Spanish pages at `/es/vehiculos/`. Nobody ranks there yet.
