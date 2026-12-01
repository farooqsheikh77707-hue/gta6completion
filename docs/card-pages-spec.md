# Completion Atlas — Collectible Card Pages: Build Spec

Paste this file into Claude Code together with the three CSVs:
`gta6_card_locations.csv` (480 rows), `gta6_card_spawns.csv` (cards with 2+ spots), `gta6_set_videos.csv` (one video per set).

Stack: Next.js (App Router) + Supabase + Vercel + Cloudflare R2. Languages: `en` at `/`, `es` at `/es/`.

---

## 1. Goal

Be the card page players keep open on their phone while playing. Beat gtabase/Game8/PowerPyx on three things they don't do:

1. **Trust** – every card shows how well its location is confirmed, and conflicts are shown openly.
2. **Planning** – "which 15 sets are fastest", "what's left near me", "what sells for the most".
3. **Spanish** – full parity at `/es/`.

Match them on what they already do: a map with every pin, a visual for each card, and a checklist that remembers progress.

---

## 2. Database (Supabase)

```
card_sets     id, slug, name_en, name_es, total_cards, theme, video_url_en, video_url_es
cards         id, set_id, menu_order (nullable), card_name, variant, region,
              location_en, location_es, status, notes,
              sell_price (nullable int), price_note,
              access_tags text[], safe_code, chapter_note,
              updated_at
card_spawns   id, card_id, spawn_no, location_en, location_es, spawn_status,
              map_x (nullable), map_y (nullable), pin_status ('approx'|'confirmed')
card_sources  id, card_id, url, source_type ('guide'|'video'|'player')
submissions   id, card_id, type ('confirm'|'wrong_location'|'new_spot'|'photo'|'price'),
              message, image_r2_key, map_x, map_y, created_at, approved bool
card_images   id, card_id, spawn_id, r2_key, credit, license_ok bool
```

Import rules:
- One `cards` row per CSV row. `source_urls` splits on ` | ` into `card_sources`.
- Every card gets at least one `card_spawns` row (spawn 1 = `location_en`). Cards listed in `gta6_card_spawns.csv` get one row per spawn instead.
- `status` values: `verified_3plus` → badge "Confirmed (3+ sources)", `two_sources` → "Confirmed (2 sources)", `one_source` → "Reported — help us verify", `conflict` → "Sources disagree" (show both spots from `notes`).
- Approved `submissions` of type `confirm` raise confidence. 2 player confirmations with a photo upgrade any card to Confirmed.

---

## 3. The map (the #1 gap vs competitors)

**Base layer**: one Leaflet map with `CRS.Simple` (an image map, not a world map). Keep the base image swappable via env var so it can be changed without touching pins.
- Option A: Rockstar's official Leonida map — the most familiar for players, but it's Rockstar artwork (takedown risk is the owner's call).
- Option B: own vector map of regions, roads and landmarks — legally clean, less polished.
- Do NOT use the fan-made State of Leonida map or any competitor's tiles or pins.

**Pins**: we don't copy anyone's coordinates. Build an **admin pin editor** (`/admin/pins`, Supabase auth, owner only):
- Left: list of spawns without `map_x`, sorted by region. Shows the location text, region and the set video.
- Right: the map. Click to drop the pin, which saves `map_x/map_y` with `pin_status='approx'`.
- Keyboard: Enter to save, then the next card loads. Target: about 20 seconds per pin, roughly 3 hours for all of them.
- Player submissions with coordinates (from the report form's "drop a pin" step) show up here for one-click approval, which sets `pin_status='confirmed'`.

**Public map UI**:
- Pin colour = set. Pin icon shape = variant tier. Hollow pin = approx, solid = confirmed.
- Filters: set, variant, region, "missing only", "time-limited", "needs boat", "has safe".
- Clicking a pin opens a card sheet (section 5).
- The URL keeps the current filters (`?set=vice-city-flamingos&missing=1`), so every view can be shared.

---

## 4. Images (without competitor screenshots)

Order of rollout:
1. **Set video, embedded** (`gta6_set_videos.csv`) with the YouTube player at the card's timestamp (`?start=SECONDS`). Add a `video_start` per card by reading the timestamps in the video description. Embed only; never download. Verify each embed and its timestamps before publishing. Sets marked "fallback" use the all-sets video until a set video is found.
2. **Player photos** via the report form: upload to R2 with the checkbox "I took this screenshot and allow Completion Atlas to publish it". The owner approves. Show the credit under each photo.
3. **Paid capture run** (optional): commission a player to screenshot each card spot. Same R2 pipeline, `credit='Completion Atlas'`.

Until a card has a photo, show the video embed. If there's no video, show a clean placeholder that says "No photo yet — add one" (this drives submissions).

---

## 5. Pages

### `/cards` — hub ("gta 6 collectible cards", "gta 6 card locations")
- Summary at the top: 480 cards, 18 sets, 15 needed for 100%, 3 for the trophy "Don't Touch My Deck".
- **Progress panel** (localStorage; optional account sync later): overall %, sets complete, cards found.
- **"Fastest route to 100%"** widget: ranks sets by remaining cards × difficulty (access tags + regions) and recommends which 3 to skip. This is the planning feature no competitor has.
- Set grid: name, card count, your progress, confirmation %, 1-line description.
- Full map, collapsed by default on mobile.
- FAQ (schema `FAQPage`): Can I sell cards without losing progress? Which cards are missable? Safe codes? How many sets for 100%?

### `/cards/[set]` — one per set ("gta 6 vice city flamingos card locations")
- H1 + a summary line: "24 cards · 21 confirmed · 0 missable · est. value $X".
- Set video embed + the set map (pins filtered to this set).
- **Checklist table** (the core): checkbox, # (menu order when known), card, variant chip, region, location, badges (Confirmed / Reported / Conflict / Time-limited / Safe code / Boat), price.
  - Tap a row to expand: full location, alternate spots, photo/video at the timestamp, "Report wrong / Confirm / Add photo" buttons, sources ("Checked against: theclick.gg, showgamer…").
- Toggles: "Hide found", "Sort by region (route order)", "Sort by value".
- Callouts: missable cards, safe codes, and look-alike cards (e.g. Ed Comics "Ratface" vs The Legends of Ratface).
- Internal links: other sets in the same region, the 100% guide, the safe codes page.

### `/cards/[set]/[card-variant]` — one per card (480 pages, long tail)
- e.g. `/cards/vice-city-narcos/leroy-rook-gold` → "Leroy Rook Gold card location (GTA 6)".
- Includes: map zoomed to the pin, location steps, access notes, price, safe code, video at the timestamp, other variants of the same card, nearby cards (by map distance once pins exist).
- Keep these `noindex` until the card has a confirmed pin **or** a photo, so Google doesn't see 480 thin pages. Index them as they fill in.

### `/cards/safe-codes`, `/cards/missable`, `/cards/most-valuable`
Small, high-intent pages generated from the same data:
- Safe codes: 44017, 7869, 4242 (reported).
- Missable: Victor Maravilla, Ichiro Yamada (Silver).
- Most valuable: sort by `sell_price`, and show "price not yet reported" honestly for the rest.

---

## 6. Trust features (our moat; show them everywhere)

- Status badge on every card. Clicking it explains "Checked against N independent guides" and lists the sources.
- Conflict cards show **both** spots with "Players report both — tell us which is right".
- "Last verified" date per card (`updated_at`).
- A public changelog (`/cards/updates`): "Nov 30 — 12 cards confirmed by players, Reggie Pierce location resolved". Gives Google fresh content and gives players a reason to return.
- Never claim "100% accurate". Say "480/480 located · X confirmed by players".

---

## 7. SEO

- Titles: `GTA 6 {Set} Card Locations ({found}/{total} Confirmed) — Map & Checklist`
- `ItemList` schema for each set's cards, `FAQPage` on the hub, `dateModified` = latest `updated_at`.
- Sitemap `lastmod` from the DB; IndexNow ping on every approved submission.
- `hreflang` between `/cards/...` and `/es/cartas/...`.
- ISR `revalidate = 3600`, plus on-demand `revalidatePath` after approvals.

## 8. Spanish (`/es/`)

- Route base: `/es/cartas/[set]`. Keep set and card names in English (players see them in English in-game). Translate locations, UI and help text.
- Use the Spanish video when one exists (`video_es`).
- Spanish keywords: "GTA 6 cartas coleccionables ubicaciones", "GTA 6 cromos {set}", "GTA 6 100% cartas".

## 9. Build order

1. Import CSVs → tables (seed script, idempotent upsert on `set + card_name + variant`).
2. `/cards/[set]` checklist pages + video embed + badges (shippable without pins).
3. Admin pin editor → place pins → public map.
4. Report/confirm/photo form + moderation queue.
5. Hub planner ("fastest route to 100%") + utility pages.
6. `/es/` parity.
7. Per-card pages (noindex until filled).

## 10. Data notes for the implementer

- `menu_order` is filled only for Vice City Flamingos (in-game order verified by 3 independent guides/videos). Leave others null and sort them by name; fill them in from player reports.
- `sell_price`: 92 cards have reported prices (Nine1Nine uses a fixed per-colour table). Leave others null and show "not yet reported". Never invent prices.
- `access_tags`: climb, boat_or_islands, safe, time_limited, restricted_area, break_in, alarm, tool_needed (keyword-derived; let admins edit them).
- Six open conflicts (status `conflict`): Reggie Pierce, Ayokunumi Kasimu, Ricardo Zamudio, Chastity, Right Wing (Red), Captain Kreuks (Blue).
