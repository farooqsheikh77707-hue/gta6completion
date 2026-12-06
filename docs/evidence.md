# The evidence model

This site publishes things it has not personally verified. That is defensible
only if it is honest about which is which, every time, on the page itself. The
evidence model is how that happens.

## The claim each level makes

| `verification.status` | What it claims | On screen (Spanish) |
| --- | --- | --- |
| `confirmed-in-game` | We did this ourselves and saw it | *(no row badge)* — "Confirmado en el juego" in the legend |
| `officially-confirmed` | An official source states it | Confirmado oficialmente |
| `gameplay-verified` | Public footage shows it, and we read the value off that footage | Comprobado en vídeo |
| `community-reported` | Players report it; not verified, may be wrong | Según los jugadores |
| `unverified` | A lead, not a fact | Sin verificar |
| `disputed` | Public footage contradicts what we publish | En disputa |

The on-screen column is Spanish because the site is. The wording lives in
`content/es/ui.json` under `badge`, and `components/Badge.tsx` only reads it.

Two translation choices carry the model, and `tests/locale.test.ts` pins both:

- **`gameplay-verified` is "Comprobado en vídeo", not "Verificado".** Spanish
  uses *verificado* and *confirmado* as everyday synonyms, so the plain
  "Verificado" would assert the first-hand check this status exists to deny.
  Naming the video says where the value came from.
- **Cross-checking is "Contrastado ×N", never "Verificado ×N".** *Contrastar*
  is what Spanish calls checking a claim against other published sources, and
  it implies nothing about anyone having tested it.

Everything except our own in-game check is **labelled on screen**. That label
is the product: the large guide sites do not show it, and it is the reason to
trust this one.

### `gameplay-verified` is not `confirmed-in-game`

These are deliberately separate statuses with separate labels. "We played it"
and "we read it off someone else's public screenshot" are different claims,
and collapsing them would have the site assert first-hand verification it does
not have — the one thing this project cannot do.

`gameplay-verified` **does** count as confirmed for the indexing threshold: an
unambiguous in-game screen we read the value off is stronger than three guides
agreeing, which already qualifies. It still carries its own badge, so a reader
is never told we played something we did not.

Both `gameplay-verified` and `disputed` are set by the evidence hunter, not by
hand — see [evidence/README.md](evidence/README.md). `npm run add` does not
accept either, because both require a claim with a link that a flat TSV row
has nowhere to put.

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

## Evidence claims

Separate from `sources` and `agreement`: a claim is one piece of public
footage we read a value off ourselves.

```jsonc
"claims": [{
  "field": "total",
  "value": "0 / 15",
  "type": "public_screenshot",
  "url": "https://...",        // the original post. Never re-hosted
  "timestamp": null,            // or a video position
  "capturedBy": "someone",      // public handle, as credit
  "checkedAt": "2026-11-21",
  "agentNote": "Progress > Stats reads COLLECTIBLE CARD SETS FOUND 0 / 15.",
  "contradicts": false
}]
```

`claims` and `agreement` are **never added together**. Agreement counts guides
that say a thing; a claim records footage that shows it. One unambiguous
screenshot outweighs three agreeing guides, so adding them would produce a
number that means nothing.

`agentNote` must say what is **visible in the frame**, not what it proves.
That is what makes a claim auditable by someone who did not make it.

### Enforced at build time

`npm run validate` fails when:

- an entity is `gameplay-verified` with no supporting claim
- its only claim is one that *contradicts* it
- an entity is `disputed` with nothing recorded that contradicts it

So neither status can be asserted by hand. Full procedure, including what
does **not** count as footage, in [evidence/README.md](evidence/README.md).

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
