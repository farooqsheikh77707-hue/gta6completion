/**
 * Exercises every API route against a running server.
 *
 * Unit tests cover the parameter parsing and the shapes; this covers the part
 * they cannot — that the routes are actually wired to those URLs, return the
 * status they should, and carry the envelope. It caught nothing on the first
 * run, which is the point of writing it down rather than typing the requests
 * by hand each time.
 *
 *   npm run build && npm start
 *   npm run probe:api                       (defaults to localhost:3000)
 *   npm run probe:api -- https://example.com
 */

type Check = {
  method: "GET" | "POST";
  path: string;
  want: number;
  /** Extra assertions on a successful body. */
  expect?: (payload: {
    data: unknown;
    meta: { contentVersion: number; count?: number };
  }) => string | null;
};

const CHECKS: Check[] = [
  {
    method: "GET",
    path: "/api",
    want: 200,
    expect: (payload) => {
      const data = payload.data as { available?: unknown[] };
      return Array.isArray(data.available) && data.available.length > 0
        ? null
        : "no endpoints listed";
    },
  },

  // Entities
  {
    method: "GET",
    path: "/api/entities?limit=3",
    want: 200,
    expect: (payload) =>
      Array.isArray(payload.data) && payload.data.length <= 3
        ? null
        : "limit not applied",
  },
  { method: "GET", path: "/api/entities?kind=mission&limit=2", want: 200 },
  { method: "GET", path: "/api/entities?kind=nope", want: 400 },
  { method: "GET", path: "/api/entities?limit=0", want: 400 },
  { method: "GET", path: "/api/entities?limit=1e3", want: 400 },
  { method: "GET", path: "/api/entities?offset=-1", want: 400 },
  { method: "GET", path: "/api/entities?required=maybe", want: 400 },
  { method: "GET", path: "/api/entities/nope", want: 404 },

  // Taxonomy
  { method: "GET", path: "/api/categories", want: 200 },
  { method: "GET", path: "/api/categories?kind=catalogue", want: 200 },
  { method: "GET", path: "/api/categories?kind=nope", want: 400 },

  // Map. Coordinates are normalised, so a geographic bbox must be refused.
  { method: "GET", path: "/api/map/markers", want: 200 },
  { method: "GET", path: "/api/map/markers?bbox=0,0,0.5,0.5", want: 200 },
  { method: "GET", path: "/api/map/markers?bbox=-80,25,-79,26", want: 400 },
  { method: "GET", path: "/api/map/markers?bbox=0,0,1", want: 400 },
  {
    method: "GET",
    path: "/api/map/regions",
    want: 200,
    expect: (payload) => {
      const data = payload.data as { coordinateSystem?: string };
      return data.coordinateSystem === "atlas_map_v1"
        ? null
        : "coordinate system not named";
    },
  },

  // Completion
  {
    method: "GET",
    path: "/api/completion/requirements",
    want: 200,
    expect: (payload) =>
      (payload.meta.count ?? 0) > 0 ? null : "no requirements returned",
  },
  {
    method: "GET",
    path: "/api/completion/summary",
    want: 200,
    expect: (payload) => {
      const data = payload.data as Record<string, unknown>;
      // The three systems must stay separate, and there must be no blended
      // number anywhere in the response.
      const hasAll =
        "official100" in data && "atlas" in data && "trophies" in data;
      if (!hasAll) return "a completion system is missing";

      const text = JSON.stringify(data);
      return /"percent"|"combined"|"overall"/.test(text)
        ? "a blended completion figure appeared"
        : null;
    },
  },

  // Search
  {
    method: "GET",
    path: "/api/search?q=vehicles&limit=3",
    want: 200,
    expect: (payload) => {
      const data = payload.data as { results?: { spoiler?: boolean }[] };
      return Array.isArray(data.results) ? null : "no results array";
    },
  },
  { method: "GET", path: "/api/search", want: 400 },
  { method: "GET", path: "/api/search?q=x&kind=nope", want: 400 },
  { method: "GET", path: "/api/search?q=x&limit=999", want: 400 },

  // Sources
  { method: "GET", path: "/api/sources/nope", want: 404 },

  // Specified but not implemented. These must be 501 with a way forward,
  // never 404 (which reads as a bad URL) and never 200 with empty data.
  { method: "GET", path: "/api/progress", want: 501 },
  { method: "POST", path: "/api/progress/events", want: 501 },
  { method: "POST", path: "/api/progress/import", want: 501 },
  { method: "GET", path: "/api/progress/export", want: 501 },
  { method: "POST", path: "/api/submissions", want: 501 },
];

async function main(): Promise<void> {
  const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/+$/, "");
  let failures = 0;

  console.log(`\nProbing ${base}\n`);

  for (const check of CHECKS) {
    let status = 0;
    let note = "";

    try {
      const response = await fetch(`${base}${check.path}`, {
        method: check.method,
      });
      status = response.status;

      const text = await response.text();
      let payload: Record<string, unknown> | null = null;
      try {
        payload = JSON.parse(text) as Record<string, unknown>;
      } catch {
        note = "response was not JSON";
      }

      if (payload) {
        if (status >= 400) {
          const error = payload.error as { code?: string; instead?: string };
          note = error?.code ?? "no error code";
          if (status === 501 && !error?.instead) {
            note = "501 without an alternative";
            failures += 1;
          }
        } else {
          const meta = payload.meta as { contentVersion?: number };
          if (typeof meta?.contentVersion !== "number") {
            note = "meta.contentVersion missing";
            failures += 1;
          } else {
            note = `cv=${meta.contentVersion}`;
            const problem = check.expect?.(
              payload as unknown as Parameters<
                NonNullable<Check["expect"]>
              >[0],
            );
            if (problem) {
              note = problem;
              failures += 1;
            }
          }
        }
      }
    } catch (error) {
      note = error instanceof Error ? error.message : String(error);
    }

    const ok = status === check.want;
    if (!ok) failures += 1;

    console.log(
      `  ${ok ? "PASS" : "FAIL"} ${check.method.padEnd(4)} ` +
        `${check.path.padEnd(44)} ${String(status).padEnd(4)} want ${check.want}  ${note}`,
    );
  }

  console.log("");
  if (failures > 0) {
    console.log(`${failures} problem(s) across ${CHECKS.length} checks\n`);
    process.exitCode = 1;
    return;
  }
  console.log(`All ${CHECKS.length} checks passed.\n`);
}

void main();
