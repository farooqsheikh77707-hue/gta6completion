# Feature matrix — re-checked rows only

Re-checked **21 November 2026**. Per spec section 3 this is a time-boxed
re-check of Appendix A, not a fresh audit. Only rows actually re-tested
against live pages appear here.

`not established` means we could not confirm it from what the page showed. It
does **not** mean the feature is absent. Spec 3.2: never claim a competitor
lacks a feature just because it is not visible.

## Rows re-checked

### GTABase — completion weighting

| Field | Value |
| --- | --- |
| Feature | 100% completion guide with an interactive checklist and percentage weighting |
| Working status | **Tested** — page loaded in full |
| Finding | Publishes four categories: Story Completion 50%, Tasks 27%, Exploration & Activities 20%, Discovery 3%. Sub-weights given: Main Story 50%, Optional Missions 6%, Gang Operations 3%, all other requirements 1–2%. States its checklist "uses the same weights" |
| Strength | Only competitor found publishing an explicit, internally consistent weighting with sub-weights |
| Weakness | No gameplay evidence shown for the figures. The split is asserted, not demonstrated |
| User value | Lets a player estimate which requirements move the number most |
| Opportunity | We cannot match this without inventing weights. Instead, publish the dispute itself and explain why no one can currently prove a split — that is a page nobody else has |
| Evidence | `gtabase.com/articles/gta-6/gta-6-100-completion-guide-interactive-checklist`, HTTP 200, 21 Nov 2026 |

### GTATracker.GG — weighting and accounts

| Field | Value |
| --- | --- |
| Feature | Completion tracker, database, weapon and vehicle tools |
| Working status | **Tested** (homepage only) |
| Finding, weighting | **not established.** Describes "the GTA 6 100% checklist in its three weighted groups" but names no percentages. The only figure shown is a counter reading "0% toward 100%" |
| Finding, accounts | **Partly established.** FAQ says to sign in with Discord to track collectibles, save items and build tier lists; the tracker says "progress follows your account"; a counter is labelled "On this device". Whether progress saves without signing in is not established |
| Strength | Discord login suits the audience |
| Weakness | A login requirement is a real barrier; our tracker needs no account at all |
| User value | Cross-device progress for signed-in users |
| Opportunity | Keep no-account as the default and make export/import the cross-device story |
| Evidence | `gtatracker.gg`, HTTP 200, 21 Nov 2026 |

**Correction to Appendix A.** A.3 attributes a 45/45/10 split to
GTATracker.GG. That could not be confirmed on the live homepage — no
percentages are published there. The site's "three weighted groups" wording
is consistent with a three-way split, and our own data also has three
requirement groups, but the numbers are not stated. Treat 45/45/10 as
**not established** rather than as a competing published claim.

This changes the shape of the conflict: it is probably a three-group model
against GTABase's four-category model — different concepts, not two readings
of one figure. See [../product-audit.md](../product-audit.md).

### Game Checklists — account requirement and spoilers

| Field | Value |
| --- | --- |
| Feature | GTA 6 checklist tracker with a combined completion percentage |
| Working status | **Tested** (page text) |
| Finding, accounts | The page **contradicts itself**: "Create a free account. It is required to store your progress and power this tracker" alongside "Every item you check in the GTA 6 checklists saves automatically in your browser." The page does not resolve this |
| Finding, spoilers | No spoiler warning or control appears in the page text. Not established as absent |
| Finding, percentage | Says it "combines every GTA 6 checklist into one completion percentage". No weighting formula stated, so what the percentage weights is **not established** |
| Strength | Broad checklist coverage in one place |
| Weakness | A combined percentage across unlike checklists with no stated formula is the exact thing our spec forbids. The account messaging is confusing |
| User value | One page for everything |
| Opportunity | Our separation of the three systems, and refusing to blend them, is the direct answer. Say plainly why there is no single number |
| Evidence | `game-checklists.com/trackers/gta6/`, HTTP 200, 21 Nov 2026 |

### PowerPyx — collectible and optional-task totals

| Field | Value |
| --- | --- |
| Working status | **Unavailable** — HTTP 404 at the Appendix A URL |
| Finding | **not established.** No Optional Tasks total and no WAiNK total could be read |
| Evidence | `powerpyx.com/gta-6-100-percent-completion-checklist/`, HTTP 404, 21 Nov 2026 |

Appendix A's PowerPyx claims (a page per card set, incomplete location lists,
an Optional Tasks estimate of 200–300+) could not be re-verified. They remain
**unverified leads**. Our data keeps the WAiNK total null and Optional Tasks
at its published required figure without a total, which is unaffected either
way.

## Rows not re-checked

Not re-tested in this time box. Appendix A entries stand as unverified leads:

IGN, GTA6Tracker, GTA6Intel, GTACodex, GTAGeo, GTADB, FullSweep,
Leonida Waypoint, Vice Game Tracker, Mobalytics, Neoncoast, Lostgamer,
Full Clear, CollectPin, GameMappers, gta6collectiblesmap.com, ProgressBar,
Timesaver, Endgame Tools.

## Sources that refuse automated access

Recorded so future runs do not retry. Spec 3: a blocked site is
`not established`, not something to work around.

| Site | Result, 21 Nov 2026 |
| --- | --- |
| Reddit | Crawler not permitted |
| Imgur | Crawler not permitted |
| PSNProfiles (incl. its forum) | HTTP 403 |
| TrueAchievements / TrueTrophies | HTTP 403 |
| YouTube | Returns an empty shell |
| Steam community | No GTA 6 app exists — the game is console-only |

## The gap that matters most

Across every row re-checked, nothing offers a **"what am I missing?"
diagnostic**. Competitors offer checklists you tick and maps you browse.

GTA 6 is console-only, so the PC-era save-file checkers that answered "why am
I stuck at 99%?" have no equivalent. A player near the end has no way to find
the gap. That is spec 10B.4, and it is the clearest unmet need found in this
re-check.

Second: GTABase publishes weights with no evidence, Game Checklists blends
unlike checklists with no stated formula, and GTATracker publishes no formula
at all. An honest page explaining that **nobody can currently prove a
weighting**, with the competing claims laid out, is a page none of them has an
incentive to write.
