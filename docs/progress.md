# Progress, import/export and share links

## Where it lives

In the visitor's browser. IndexedDB where available, localStorage as a
fallback. It is **never transmitted** — there is no account, no database and
no analytics event carrying it.

That is a feature, and it has a consequence worth stating plainly on the site:
clearing browser data loses progress. Export exists because of that.

## The saved record

```jsonc
{
  "storageSchema": 2,
  "lastSeenContentVersion": 7,
  "lastCategory": "cocaine-flamingos",
  "checked": ["m-001", "r-story"],      // the authoritative "done" set
  "counts": { "r-stunts": 120 },        // partial progress on quantity items
  "updatedAt": "2026-11-21T...",
  "settings": { "spoilers": true, "hideCompleted": false }
}
```

`checked` is what the completion engine reads, and it includes quantity items
that have reached their target. `counts` is **display and resume only**: an
entry there never makes an item count as done on its own, and `lib/progress.ts`
keeps the two in lockstep.

### Schema migration

`storageSchema` is migrated through `migrate()` in `lib/progress.ts`. 1 → 2
added `counts`.

**Unknown ids are always preserved.** A content update must never change
whether an existing id is checked. If an item is later removed, it stays
checked, is shown in a "removed since you checked them" section, and does not
count — the correction is visible rather than silent.

A corrupt record is recovered from rather than thrown away, and the attempt is
reported in the UI instead of failing quietly.

### Storage failures

If saves will not stick — private mode, blocked storage, a full quota — the
UI shows a quiet banner saying so. Every read and write is wrapped, because
a storage accessor can throw rather than return null.

## Export and import

Export writes:

```jsonc
{
  "storageSchema": 2,
  "contentVersion": 7,
  "checked": [...],
  "counts": {...},
  "exportedAt": "2026-11-21T..."
}
```

Import is validated with Zod (loaded on demand, so it stays off the critical
path), then **previewed**: how many ids would be added, how many are unknown
to this version, what changes. Then:

- **Merge** (the default) — the union. Nothing is lost.
- **Replace** — overwrites, and takes an automatic backup first, under
  `gta6-progress-backup`.

Replace is the only action that can destroy progress, so it is the only one
with a safety net. Reset gets the same net.

## Share links

`lib/share.ts`. A share link encodes the checked set as **bit positions in the
append-only item registry**, deflated (pako, loaded on demand) and base64url
encoded.

This is why `lib/item-registry.ts` is append-only and why
`lib/registry-snapshot.json` is committed and checked at build time:

- Appending an id is safe. Old links decode unchanged.
- Reordering or removing one shifts every position after it, and every link
  already shared starts decoding into the wrong items.

`scripts/audit.ts` tests exactly this: that a link made against the empty
registry still decodes, that a round trip returns what went in, and that
today's link still decodes after 50 more ids are appended.

The registry is passed from the server to `ProgressProvider`, so links encode
against exactly the registry that deploy serves — including fixtures in
development, which are appended after the real ids so local links work
without ever writing fixture ids into the committed list.

`/share` is read-only, noindexed, and rendered dynamically. It never writes to
the viewer's own progress.
