# The three completion systems

There are three, they measure different things, and they are **never
combined**. This is the single most load-bearing decision in the codebase.

| System | Denominator | Where |
| --- | --- | --- |
| Official 100% | 35 requirements | `lib/requirements.ts` |
| Atlas catalogue | Trackable items | `lib/completion.ts` |
| Trophies | 55 | `lib/trophies.ts` |

## Why there is no single percentage

Producing one would mean deciding how much a mission is worth against a
collectible against a trophy. The game does not publish those weights, and no
source has them. Any blended number would therefore be invented, and it would
be the number people quoted.

So the site shows three figures and explains each. `scripts/probe-api.ts`
asserts that no field named `percent`, `combined` or `overall` appears
anywhere in `/api/completion/summary`, and `scripts/audit.ts` checks that
ticking all 35 requirements does not move the Atlas percentage by a single
point.

## Official 100%

The game's own checklist. Three requirement types:

- `boolean` — done or not
- `count` — "scan 200 vehicles"
- `currency` — "launder $250,000"

A count or currency requirement only counts as met at the **full target**,
the way the game's own counter behaves, but the running total and the
remainder are both shown, because that is the part a player actually wants
while grinding.

`r-story` is **derived**: it is satisfied when every mission marked
`requiredFor100` is checked. It can also be ticked by hand, and when both
apply the UI says so rather than silently preferring one.

Some requirements have an unconfirmed `totalAvailable` — nobody knows how many
exist in total. Those are still met at their required amount: not knowing the
ceiling does not stop you reaching the target.

## Atlas catalogue

**Checked items out of trackable items.** The engine sums effective totals; it
never averages percentages and never invents a weight.

Two rules that took a bug each to learn:

1. A category with a published total but nothing tickable contributes nothing
   to the denominator. Otherwise 277 untickable vehicles cap the bar at 22%
   forever. This is `totalConfirmed: false`.
2. With no required items anywhere, the result is *provisional*, never
   "requirements confirmed" — knowing nothing is not the same as having
   confirmed that nothing is required.

An item with `requiredFor100: null` is excluded from the percentage and
flagged, which makes the whole result provisional with a stated reason.

## Trophies

Out of 55. A trophy never contributes to either other system. The platinum is
derived from the other 54 rather than ticked.

28 are hidden in game. They are treated as story spoilers and stay covered
until revealed, and the summary reports hidden progress as a count without
naming any of them.

Six trophies have **no stated unlock condition anywhere**. They say so rather
than guessing. One trophy asks for eight Strangers & Freaks strands and every
guide we read identifies only four that definitely count; the page states that
gap instead of filling it.

## Where progress lives

In the visitor's browser, in IndexedDB with a localStorage fallback. It is
never transmitted. See [progress.md](progress.md).
