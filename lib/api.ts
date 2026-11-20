/**
 * One contract for every API route.
 *
 * Every response is `{ data, meta }` or `{ error }` — never a bare array, so
 * a later addition of pagination or a warning does not break callers. `meta`
 * always carries the content version the answer was built from, which is the
 * only way a client can tell a stale cached response from a current one.
 *
 * Public routes serve published content only. The data they return is the
 * same data the pages render, with one exception enforced upstream in
 * `toPublicGroups`: locations the map would not show never reach a response.
 */

export type ApiMeta = {
  contentVersion: number;
  updatedAt: string;
  /** Total matching rows on a list response, before paging. */
  count?: number;
  /** Present when a list response was paged, so a caller knows there is more. */
  limit?: number;
  offset?: number;
};

export type ApiErrorCode =
  | "bad-request"
  | "not-found"
  | "not-implemented"
  | "method-not-allowed";

const STATUS_FOR: Record<ApiErrorCode, number> = {
  "bad-request": 400,
  "not-found": 404,
  "not-implemented": 501,
  "method-not-allowed": 405,
};

/**
 * How long a CDN may serve a response, and for how long after that it may
 * serve a stale one while refetching. Content changes on deploy, not on a
 * timer, so these are generous: a deploy invalidates them anyway.
 */
const CACHE_CONTROL = "public, s-maxage=3600, stale-while-revalidate=86400";

export function apiOk<T>(
  data: T,
  meta: ApiMeta,
  init: ResponseInit = {},
): Response {
  return new Response(JSON.stringify({ data, meta }), {
    ...init,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": CACHE_CONTROL,
      ...init.headers,
    },
  });
}

export function apiError(
  code: ApiErrorCode,
  message: string,
  extra: Record<string, unknown> = {},
): Response {
  return new Response(
    JSON.stringify({ error: { code, message, ...extra } }),
    {
      status: STATUS_FOR[code],
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        // An error must never be cached as though it were the answer.
        "Cache-Control": "no-store",
      },
    },
  );
}

/**
 * For an endpoint in the specification that cannot work yet.
 *
 * A 501 that explains itself and names the working alternative is far better
 * than a 404 that looks like a bug, or a stub that returns empty data and
 * lets a caller believe there is none.
 */
export function apiNotImplemented(
  because: string,
  instead: string,
): Response {
  return apiError("not-implemented", because, { instead });
}

/* -------------------------------------------------------------------------- */
/* Parameters                                                                 */
/* -------------------------------------------------------------------------- */

export type ParamResult<T> =
  | { ok: true; value: T }
  | { ok: false; message: string };

/** A repeated or comma-separated parameter: `?kind=a,b` or `?kind=a&kind=b`. */
export function listParam(
  params: URLSearchParams,
  name: string,
): string[] {
  return params
    .getAll(name)
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter((value) => value !== "");
}

export function intParam(
  params: URLSearchParams,
  name: string,
  options: { min: number; max: number; fallback: number },
): ParamResult<number> {
  const raw = params.get(name);
  if (raw === null || raw.trim() === "") {
    return { ok: true, value: options.fallback };
  }

  // Number() would accept "1e3" and "  12  "; neither is a limit anyone meant.
  if (!/^\d+$/.test(raw.trim())) {
    return { ok: false, message: `${name} must be a whole number` };
  }

  const value = Number(raw);
  if (value < options.min || value > options.max) {
    return {
      ok: false,
      message: `${name} must be between ${options.min} and ${options.max}`,
    };
  }

  return { ok: true, value };
}

export type Bbox = { minX: number; minY: number; maxX: number; maxY: number };

/**
 * `?bbox=minX,minY,maxX,maxY` in atlas coordinates — normalised 0–1, not
 * geographic. Absent means the whole map.
 */
export function bboxParam(params: URLSearchParams): ParamResult<Bbox | null> {
  const raw = params.get("bbox");
  if (raw === null || raw.trim() === "") return { ok: true, value: null };

  const parts = raw.split(",").map((part) => part.trim());
  if (parts.length !== 4) {
    return { ok: false, message: "bbox must be minX,minY,maxX,maxY" };
  }

  const numbers: number[] = [];
  for (const part of parts) {
    if (!/^-?\d+(\.\d+)?$/.test(part)) {
      return { ok: false, message: "bbox values must be numbers" };
    }

    const value = Number(part);
    if (value < 0 || value > 1) {
      return {
        ok: false,
        message:
          "bbox values must be between 0 and 1: atlas coordinates are normalised, not geographic",
      };
    }
    numbers.push(value);
  }

  const [minX, minY, maxX, maxY] = numbers;
  if (minX >= maxX || minY >= maxY) {
    return { ok: false, message: "bbox min must be less than max" };
  }

  return { ok: true, value: { minX, minY, maxX, maxY } };
}

/**
 * Checks that every supplied value is one we recognise, so a typo is an
 * error rather than a silently empty result.
 */
export function enumParam<T extends string>(
  values: readonly string[],
  allowed: readonly T[],
  name: string,
): ParamResult<T[]> {
  const unknown = values.filter(
    (value) => !(allowed as readonly string[]).includes(value),
  );

  if (unknown.length > 0) {
    return {
      ok: false,
      message: `unknown ${name}: ${unknown.join(", ")}. Allowed: ${allowed.join(", ")}`,
    };
  }

  return { ok: true, value: values as T[] };
}
