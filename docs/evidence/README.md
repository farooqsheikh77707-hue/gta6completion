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

All tested on 21 November 2026. Re-test before assuming any of this changed.

| Source | Status |
| --- | --- |
| Reddit | **Blocked.** Does not allow our crawler |
| Imgur | **Blocked.** Same |
| PSNProfiles | **403 Forbidden** to automated fetches |
| TrueAchievements / TrueTrophies | **403 Forbidden** |
| Steam community | **Not applicable.** GTA 6 has no PC release, so there is no GTA 6 Steam app. The nearest app id is GTA V Enhanced |
| YouTube | Returns an empty shell to automated clients. And frames may not be extracted, so video can only ever yield text |
| X | Requires a login for most content |
| Guide pages | **Fetchable, and the best source available.** Two general guides carried only banners, but per-collectible guides publish their own in-game captures — PowerPyx gives three per location. Images from these can be fetched and read |
| Rockstar, PSN, Xbox | The only route to `officially-confirmed` |

### Correction, 22 November 2026: reading images works

Run 1 concluded this task was structurally blocked. That was too pessimistic,
and the error was never testing the thing that actually mattered.

**Images can be fetched and read directly.** Verified end to end: a guide's
in-game capture was fetched, saved locally and read — an in-game map screen
whose top navigation reads `JASON & LUCIA | MAP | BRIEF | PROGRESS`, with the
money HUD and control hints legible.

So the blocker was never the reading. It was the three specific hosts tried
first. **Guide sites that embed their own in-game captures are both fetchable
and readable**, and some carry several captures per entry. PowerPyx's
collectible pages, for instance, publish three in-game images per location.

That makes guide pages a first-class source for this task rather than a
fallback, and it is where runs should start.

### Why the screenshot-sharing sites are still hard

**GTA 6 launched on PS5 and Xbox Series only.** There is no PC version, so
there is no Steam screenshot gallery and no local screenshot folder anyone can
upload from. Console captures reach the web through the PS App, Xbox app or a
share-to-social flow — which lands them on Reddit, Imgur or X, all three of
which are closed to us.

So the shortage is not a search problem. The places console screenshots end up
are exactly the places that refuse automated access, and the task's own rules
forbid the workarounds: no logging in, no bypassing blocks, no extracting
frames from video.

**What this means in practice:** autonomous runs will keep returning nothing
until either a PC version ships or the access situation changes. The workflow
that does work is a person handing over a link or a file — see below.

### The route that works

Someone pastes a link to a post, or saves a screenshot to a folder. Image
bytes can then be read directly and the value read off the frame, which is
the standard this task actually requires. A capture the maintainer took in
their own game is stronger still: that is `confirmed-in-game`, not
`gameplay-verified`.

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
