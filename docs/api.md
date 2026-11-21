# API reference

`GET /api` returns this list at runtime, including what is not implemented and
why.

## The contract

Every response is one of:

```jsonc
{ "data": ..., "meta": { "contentVersion": 7, "updatedAt": "2026-11-21", "count": 117 } }
{ "error": { "code": "bad-request", "message": "..." } }
```

Never a bare array, so adding pagination or a warning later cannot break
callers.

`meta.contentVersion` is on **every** success. It is the only way a caller can
tell a stale cached response from a current one.

| Code | Status |
| --- | --- |
| `bad-request` | 400 |
| `not-found` | 404 |
| `method-not-allowed` | 405 |
| `not-implemented` | 501 |

Successes carry `Cache-Control: public, s-maxage=3600,
stale-while-revalidate=86400`. Errors carry `no-store` — an error must never
be cached as though it were the answer.

**An unrecognised filter value is a 400, not an empty list.** A typo should be
visible, not look like "nothing matches".

## Endpoints

### `GET /api/entities`

Published, active entities. Removed ones are tombstones in the content files
and are not served: a caller asking what is there should not get back things
that are not.

| Param | Values |
| --- | --- |
| `kind` | `mission`, `collectible`, `activity`, `catalogue` |
| `category` | category id |
| `region` | region name |
| `verification` | `confirmed-in-game`, `officially-confirmed`, `community-reported`, `unverified` |
| `required` | `true`, `false` |
| `limit` | 1–500, default 100 |
| `offset` | 0+, default 0 |

Repeated and comma-separated forms both work: `?kind=a&kind=b` or `?kind=a,b`.

`meta.count` is the total match; `meta.limit` and `meta.offset` say which
slice of it you have.

### `GET /api/entities/:id`

One entity, with its `walkthrough` if it has one.

A **removed** entity answers 404 with its status named, rather than
pretending it never existed — a caller holding a saved id deserves to know
the difference between a wrong id and something we withdrew.

### `GET /api/categories`

Every category, chapter and catalogue domain, in page order. `?kind=` as
above.

### `GET /api/map/markers`

| Param | Meaning |
| --- | --- |
| `bbox` | `minX,minY,maxX,maxY`, each 0–1 — see [map.md](map.md) |
| `layers` | category ids |

Only publicly visible markers are reachable, with or without a bbox. Values
outside 0–1 are a 400: these coordinates are normalised, not geographic.

### `GET /api/map/regions`

Schematic outlines. The response names its coordinate system and states in
words that these are not real geography.

### `GET /api/completion/requirements`

The 35 official requirements with the amount each needs.

No percentage. A percentage needs a player's progress, which lives in their
browser, and the per-requirement weights the game uses are not published.

### `GET /api/completion/summary`

What there is to complete in each of the three systems — not how far anyone
is through them. The three are reported separately and never combined; see
[completion.md](completion.md).

### `GET /api/sources/:id`

One source, with everything that cites it.

### `GET /api/search`

| Param | Values |
| --- | --- |
| `q` | required, 1–200 chars |
| `kind` | as above, plus `requirement`, `trophy` |
| `region` | region name |
| `limit` | 1–100, default 25 |

**Spoilers are not applied here and cannot be.** Spoiler mode is a per-device
setting that lives in the browser and never reaches a server. Every result
carries `spoiler` and `placeholder`, and a caller offering a spoiler-free
mode must show the placeholder instead of the name. The response says this in
a `spoilerNote` field so it is hard to get wrong by accident.

There is no completion filter for the same reason: the server does not have
anyone's progress.

## Not implemented

These are in the specification and answer **501 with a reason and a working
alternative** — never 404, which would read as a bad URL, and never 200 with
empty data, which would let a caller believe there is none.

| Endpoint | Why |
| --- | --- |
| `GET /api/progress` | Progress lives in the browser; there are no accounts |
| `POST /api/progress/events` | Cross-device merge needs accounts and a database |
| `POST /api/progress/import` | See below |
| `GET /api/progress/export` | No server-side copy exists |
| `POST /api/submissions` | Needs a review queue and private screenshot storage |

`POST /api/progress/import` is refused on **privacy** grounds as much as on
missing infrastructure. Importing already happens entirely in the browser:
the file is parsed and validated there, every change is previewed, and a
backup is taken before Replace. Adding a server step would mean uploading a
record of everything someone has done in a game to a server with no use for
it.

## Rate limiting

Not implemented in application code, deliberately. Every working endpoint is
a cacheable `GET` over published content with `s-maxage` set, so limiting
belongs at the edge (Vercel or Cloudflare), where it can act before a
function starts. The POST endpoints that would need it accept nothing.

If `POST /api/submissions` is ever implemented, it needs a limiter **before**
it ships, not after.

## Checking it

```bash
npm run build && npm start
npm run probe:api                 # 29 checks against a running server
```

The probe covers what unit tests cannot: that the routes are wired to those
URLs, return the right statuses, carry the envelope, and keep the completion
systems separate.
