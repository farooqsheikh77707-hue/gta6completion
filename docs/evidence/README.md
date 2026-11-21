# The evidence hunter

A standing task: upgrade published facts from "guides say so" to "footage
shows it", using public material only.

- [spot-check.md](spot-check.md) — upgrades awaiting human review
- [runs/](runs/) — one report per run

For what each verification level claims, see [../evidence.md](../evidence.md).

## What counts as an upgrade

One clear screenshot or video frame of an **in-game screen** where the exact
value is legible, read by us, matching what we publish.

That is a narrow definition on purpose. These do **not** count:

- a guide's own graphic, chart or table, however accurate
- an edited, annotated or upscaled image
- a cropped frame where the value is partly cut off
- a guide's text restating a number
- a video thumbnail
- anything where we are inferring the value rather than reading it

If the value is not plainly legible, the outcome is **inconclusive**, not a
judgement call in our favour.

## Where to look

| Source | Status |
| --- | --- |
| Reddit | **Blocked.** Reddit does not allow our crawler |
| Imgur | **Blocked.** Same |
| X | Requires a login for most content |
| Steam and PlayStation community posts | Available, worth checking |
| Guide pages that embed real in-game captures | Available; the capture counts, the guide's own graphics do not |
| Rockstar, PSN, Xbox | Available, and the only route to `officially-confirmed` |

Never log in, bypass a paywall or a block, or use private Discords. If a site
blocks us, skip it — that is the rule, not a problem to work around.

## Priority order

1. The in-game 100% Completion screen — confirms all 35 requirements, and
   possibly their weights
2. Progress → Collections / Stats screens — category totals
3. Platform trophy list screens
4. Missable warnings
5. Individual collectible locations

## Recording a claim

A claim goes in the entity's `evidence.claims[]`:

```jsonc
{
  "field": "total",
  "value": "0 / 15",
  "type": "public_screenshot",
  "url": "https://...",              // the original post. Never re-hosted
  "timestamp": null,                  // or "12:04" for a video
  "capturedBy": "someone",            // public handle, as credit
  "checkedAt": "2026-11-21",
  "agentNote": "Progress > Stats reads COLLECTIBLE CARD SETS FOUND 0 / 15.",
  "contradicts": false
}
```

`agentNote` is the field that makes a claim auditable. It must say what is
**visible in the frame**, not what it proves. "The Stats page reads
COLLECTIBLE CARD SETS FOUND 0 / 15" can be checked by anyone opening the
link; "confirms the card total" cannot.

`claims` is a **separate axis** from `agreement`. Agreement counts guides that
say a thing; claims record footage that shows it. One unambiguous screenshot
outweighs three agreeing guides, so the two are never added together.

## What a match does

| Outcome | Action |
| --- | --- |
| Clear footage matching what we publish | `verification.status` → `gameplay-verified`, add the claim, bump `verifiedIn`, set `verifiedAt` |
| Clear footage **contradicting** us | **Never overwrite.** Add the claim with `contradicts: true`, set status → `disputed`, report it |
| Unclear or cropped | Log as inconclusive in the run report. Change nothing |

`gameplay-verified` is **not** `confirmed-in-game`. The first means we read
someone else's footage; the second means we played it. The site labels them
differently — "Verified from gameplay footage" against "Confirmed in game" —
because they are different claims and collapsing them would have the site
assert first-hand verification it does not have.

Both are enforced at build time. `npm run validate` fails if an entity is
marked `gameplay-verified` without a supporting claim, or `disputed` without
something that contradicts it. You cannot assert either by hand.

## Never

- Re-host anyone's screenshot. Link to it.
- Copy guide text.
- Mark anything `officially-confirmed` unless it was read from Rockstar, PSN
  or Xbox itself.
- Resolve a dispute by picking the answer we already published.

## Spot checks

Every run, 10% of that run's upgrades are picked **at random** and added to
[spot-check.md](spot-check.md) for human review. Rejections get downgraded,
and the pattern behind the mistake goes in the run report — the point is to
find the systematic error, not just fix the one row.

Selection must be random, not "the ones I am least sure about". Picking the
doubtful ones would measure the wrong thing: the risk is the upgrades that
felt certain and were not.
