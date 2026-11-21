# Product audit

Audited 21 November 2026 against the Phase 1 scope. Companion to
[technical-audit.md](technical-audit.md), which covers the code.

## Where the product stands

The site is a working, no-account GTA 6 completion tracker with honest
evidence labelling. Its genuine differentiator is already built: every
published figure carries a verification level, sources that disagree are shown
disagreeing, and pages that have not earned indexing are noindexed rather than
padded.

What it does **not** yet have is the set of tools Phase 1 identifies as the
fastest route to traffic. Those are the gap, not the data model.

## What works

| Feature | State |
| --- | --- |
| Official 100% tracker, 35 requirements | Live, indexable. Counters for quantity and currency requirements, derived story completion, no blended percentage |
| Three completion systems kept separate | Enforced by `scripts/audit.ts`; ticking all 35 requirements moves the Atlas figure by zero |
| Guest progress, no account | IndexedDB with localStorage fallback, non-destructive migration |
| Export and import | Zod-validated, previewed before applying, automatic backup before Replace |
| Share links | Append-only registry positions, deflated; old links provably still decode |
| Spoiler controls | Per item, per trophy, per walkthrough step, and in search |
| Missions list | 101 entries, 5 chapters with intros, character tags |
| Trophies | 55, hidden ones covered, never fed into any percentage |
| Collectibles and catalogue | 9 categories, 4 catalogue domains with breakdowns |
| Site search | 237 documents, fuzzy matching, spoiler-safe |
| Read API | 9 working endpoints, consistent envelope |
| Evidence hunter | Machinery built, run 1 logged |

## What is partially implemented

**The data layer.** `lib/content.ts` is the single read path and pages do not
touch JSON — but it returns file shapes, so a Phase 2 Supabase swap would
change every call site's types. Needs a real `lib/data/` boundary.

**Claim-level provenance.** `evidence.claims[]` exists with url, value,
agentNote, checkedAt, capturedBy and a contradicts flag. Spec 5.1 also wants
claim id, claim type, source publication date, reviewer, confidence
rationale, contradiction references and last-reviewed date.

**Missables.** `missable` exists on items with lockedAfter, permanent,
doBefore and an alternative, and two genuine warnings are published. There is
no missables page, no trophy-missability model, and no dependency graph.

**Trophy count.** Spec 7.3 says not to hardcode 55. The data is a list, which
is right, but some copy says "out of 55" as a constant.

## What is missing

Ranked by Phase 1 value.

1. **Per-requirement tracker pages** (10B.2). 35 requirements, zero pages.
   The single biggest traffic gap.
2. **"Stuck at 99%?" checker** (10B.4). Nothing like it exists anywhere for
   console-only GTA 6 — see the competitor matrix.
3. **`playthrough_id`** (12.3). Not in the progress model. Must land now.
4. **Two-numbers explainer** (10B.5).
5. **In-game menu paths** per requirement. The tracker cannot tell a player
   where to read their current count, which is what makes 10B.1 work.
6. **Missables pages** (10.1).
7. **Mission detail pages** (M3).
8. **Data quality report** (18.4).
9. **Source independence tracking** (5.2) — see below.

## Defect: the site overclaims source independence

Found during this audit and worth separating from the feature gaps, because
it is a correctness problem in shipped UI.

Spec 5.2 is explicit: three websites agreeing does not mean three independent
investigations, and the display must be honest about that.

The site currently says, in at least eight places:

> "Cross-checked across 3 independent sources that agree"
> "Listed by N independent sources that agree"

We never established independent origin for any of them. Several launch-week
checklists plausibly reproduce one another. The spec's wording is the honest
version:

> "Cross-checked against 3 publications; independent origin not established."

Affected: `components/Badge.tsx`, `components/CategoryDetail.tsx`,
`components/Requirements.tsx`, `app/(tracker)/gta-6-100-percent-completion/page.tsx`,
`content/sources.json`, `lib/types.ts`, `lib/indexable.ts`, `README.md`.

The underlying `agreement` field is fine — it counts publications that state
the same figure, which is a real and useful signal. Only the claim of
independence is unsupported. Fixing the labels does not change any data.

## The weighting conflict, re-checked

Spec 5.5 asks whether the two competing breakdowns describe different
concepts. Re-checking on 21 November 2026 suggests they do:

- **GTABase publishes four categories**: Story Completion 50%, Tasks 27%,
  Exploration & Activities 20%, Discovery 3%. It states its checklist uses
  those weights, and gives sub-weights (Main Story 50%, Optional Missions 6%,
  Gang Operations 3%, everything else 1–2%).
- **GTATracker.GG publishes no percentages at all** on its homepage. It
  describes "three weighted groups" without naming the weights. The 45/45/10
  figures attributed to it in Appendix A could not be confirmed live.

So the live evidence is: one site publishes a four-category split, the other
implies a three-group structure without numbers. Our own data has **three**
requirement groups, which matches the three-group shape rather than the
four-category one.

This does not settle anything. It does mean the "45/45/10 vs 50/27/20/3"
framing is probably comparing a three-group model against a four-category
model — different concepts, not two readings of one number.

`weightPercent` is already `null` on all three groups, as spec 5.5 and A.3
require. **Verified; no change needed.** The dispute is recorded rather than
resolved.

## Blockers

**1. `content-import/v3/` does not exist.** Phase 1 names it as the data
source. It has never appeared in this repository, and an earlier promised
dataset branch did not exist either. The data in `/content` was compiled here,
is schema-validated and is what the site serves.

Proceeding on `/content`. If `content-import/v3/` exists somewhere, it needs
to be added to the repository before it can be used, and merging it would be a
data migration with its own registry implications.

**2. Deployment cannot be verified.** Step 3 ends with "deploy to production
and report the live URLs". The repository returns 404 unauthenticated and
cloud agents are refused with `repo_access_denied`, so neither a push nor a
deploy can be confirmed from here. Local builds are green.

**3. No browser testing has ever happened.** Not a Phase 1 deliverable, but
it gates any honest claim that the tracker works on a phone.

## Recommended Phase 1 order

Unchanged from the phase document, with one note: do `playthrough_id` before
the new pages. The checker and the per-requirement pages both read progress,
so building them first means touching them again straight after.

1. Source independence labels — small, and a correctness fix
2. `lib/data/` boundary
3. `playthrough_id` through progress, exports and share links
4. Claim provenance fields, disagreement history, data quality report
5. Per-requirement pages, checker, explainer, dashboard
6. Missions pages, missables
