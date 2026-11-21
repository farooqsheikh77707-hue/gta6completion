# The evidence model

This site publishes things it has not personally verified. That is defensible
only if it is honest about which is which, every time, on the page itself. The
evidence model is how that happens.

## The claim each level makes

| `verification.status` | What it claims |
| --- | --- |
| `confirmed-in-game` | We did this ourselves and saw it |
| `officially-confirmed` | An official source states it |
| `community-reported` | Players report it; not verified, may be wrong |
| `unverified` | A lead, not a fact |

Anything below "confirmed" is **labelled on screen**. That label is the
product: the large guide sites do not show it, and it is the reason to trust
this one.

## Evidence blocks

```jsonc
"evidence": {
  "sources": ["powerpyx", "endgametools", "game-checklists"],
  "agreement": 3,          // INDEPENDENT sources that agree
  "conflicts": ["..."],    // where sources disagree, in our words
  "trophyCorroborated": false
}
```

`agreement` counts **independent** sources and can be lower than
`sources.length`. Two guides that copied each other are one source. Judging
that is a human call; the number records the judgement.

## The cross-check threshold

Three independent sources that agree (`CROSS_CHECK_AGREEMENT = 3`) makes
something "cross-checked". A cross-checked claim:

- is labelled "cross-checked across N sources", never "verified"
- counts toward the indexing threshold
- is still not a claim we confirmed ourselves, and never says it is

This exists because a launch-week list compiled from several sources that
agree is real information, and pretending otherwise would mean publishing
nothing for weeks. It is not a substitute for playing the game.

## Conflicts are published, not resolved

Where sources disagree, both the disagreement and the number go on the page.
The temptation is to pick the most common figure and move on; that hides the
one piece of information a reader could act on.

Two real examples currently published:

- One guide's introduction says 557 vehicles where its own checklist says 277
  base models. Both numbers are published, with the contradiction named.
- A report of "over 160" animals was not reproduced by any checklist we read,
  so that is recorded as a conflict rather than averaged in.

## Sources

```jsonc
{
  "id": "powerpyx",
  "name": "PowerPyx",
  "url": "https://...",
  "accessedAt": "2026-11-20",   // when we read it
  "publishedAt": null           // the date the page states, or null
}
```

`publishedAt: null` means **the page states no date**. Recording the absence
is correct; inferring a date would be making it up. `npm run audit` passes on
a null and notes it, which is a change from an earlier version that failed —
failing was wrong, because the absence is the honest answer.

## What has no evidence block

An item we confirmed in game ourselves carries `evidence: null`. There is no
source to cite; we are the source, and `verification.status` says so.

## Where this is enforced

- `lib/schema.ts` — every evidence block is schema-checked
- `scripts/validate-content.ts` — every cited source id must resolve
- `scripts/audit.ts` — every requirement must carry evidence, every source
  must have a URL and an access date, and nothing may claim to be confirmed
  in game unless it is
- `lib/indexable.ts` — only well-evidenced content earns indexing
