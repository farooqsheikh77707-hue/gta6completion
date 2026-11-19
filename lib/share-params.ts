/**
 * Shared helpers for reading share-link query parameters, used by /share and
 * /api/og so both interpret a link identically.
 */

export function firstParam(
  value: string | string[] | undefined | null,
): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

/** A missing or non-numeric version must fail as "bad-version", not as NaN. */
export function parseVersion(
  value: string | string[] | undefined | null,
): number | null {
  const raw = firstParam(value);
  if (raw === null || raw.trim() === "") return null;

  const parsed = Number(raw);
  return Number.isInteger(parsed) ? parsed : null;
}
