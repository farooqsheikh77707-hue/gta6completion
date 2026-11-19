import { deflateRaw } from "pako";
import { describe, expect, it } from "vitest";

import {
  buildSharePath,
  decodeSharePayload,
  encodeSharePayload,
  MAX_SHARE_PAYLOAD_CHARS,
  shareErrorMessage,
  SHARE_VERSION,
} from "../lib/share";

const registry = (count: number, prefix = "id"): string[] =>
  Array.from({ length: count }, (_, i) => `${prefix}-${i}`);

function roundTrip(checked: string[], reg: readonly string[]): string[] {
  const encoded = encodeSharePayload(checked, reg);
  if (!encoded.ok) throw new Error(`encoding failed: ${encoded.reason}`);

  const decoded = decodeSharePayload(encoded.payload, SHARE_VERSION, reg);
  if (!decoded.ok) throw new Error(`decoding failed: ${decoded.reason}`);

  return decoded.checked;
}

describe("round trip", () => {
  it("returns exactly the ids that were checked", () => {
    const reg = registry(50);
    const checked = ["id-0", "id-7", "id-8", "id-31", "id-49"];

    expect(roundTrip(checked, reg).sort()).toEqual([...checked].sort());
  });

  it("handles nothing checked", () => {
    expect(roundTrip([], registry(50))).toEqual([]);
  });

  it("handles everything checked", () => {
    const reg = registry(200);

    expect(roundTrip([...reg], reg)).toHaveLength(200);
  });

  it("handles a registry that is not a multiple of 8", () => {
    const reg = registry(13);

    expect(roundTrip(["id-0", "id-12"], reg).sort()).toEqual([
      "id-0",
      "id-12",
    ]);
  });

  it("handles a single-item registry", () => {
    expect(roundTrip(["id-0"], registry(1))).toEqual(["id-0"]);
  });

  it("handles an empty registry", () => {
    expect(roundTrip([], [])).toEqual([]);
  });

  it("ignores duplicates in the input", () => {
    const reg = registry(10);

    expect(roundTrip(["id-3", "id-3"], reg)).toEqual(["id-3"]);
  });

  it("builds the documented path", () => {
    expect(buildSharePath("abc")).toBe(`/share?v=${SHARE_VERSION}&p=abc`);
  });
});

describe("ids outside the registry", () => {
  it("are reported rather than encoded", () => {
    const reg = registry(10);

    const encoded = encodeSharePayload(
      ["id-1", "from-a-newer-deploy", "also-unknown"],
      reg,
    );
    if (!encoded.ok) throw new Error("expected success");

    expect(encoded.encodedCount).toBe(1);
    expect(encoded.omittedCount).toBe(2);

    const decoded = decodeSharePayload(encoded.payload, SHARE_VERSION, reg);
    if (!decoded.ok) throw new Error("expected success");
    expect(decoded.checked).toEqual(["id-1"]);
  });
});

describe("old links stay valid after the registry grows", () => {
  it("decodes a link made before new ids were appended", () => {
    const before = registry(20);
    const checked = ["id-0", "id-5", "id-19"];

    const encoded = encodeSharePayload(checked, before);
    if (!encoded.ok) throw new Error("expected success");

    // A content update appends ids. Positions 0..19 must not move.
    const after = [...before, ...registry(30, "new")];

    const decoded = decodeSharePayload(encoded.payload, SHARE_VERSION, after);
    if (!decoded.ok) throw new Error(`expected success, got ${decoded.reason}`);
    expect(decoded.checked.sort()).toEqual([...checked].sort());
  });

  it("still decodes after several rounds of appending", () => {
    let reg = registry(8);
    const encoded = encodeSharePayload(["id-0", "id-7"], reg);
    if (!encoded.ok) throw new Error("expected success");

    for (let round = 0; round < 5; round += 1) {
      reg = [...reg, ...registry(9, `r${round}`)];
      const decoded = decodeSharePayload(encoded.payload, SHARE_VERSION, reg);
      if (!decoded.ok) throw new Error(`round ${round}: ${decoded.reason}`);
      expect(decoded.checked.sort()).toEqual(["id-0", "id-7"]);
    }
  });

  it("maps a position to its id, so a renamed item keeps working", () => {
    // Correcting an item changes its fields, never its id or position.
    const before = registry(5);
    const encoded = encodeSharePayload(["id-2"], before);
    if (!encoded.ok) throw new Error("expected success");

    const decoded = decodeSharePayload(encoded.payload, SHARE_VERSION, before);
    if (!decoded.ok) throw new Error("expected success");
    expect(decoded.checked).toEqual(["id-2"]);
  });
});

describe("rejects links it cannot fully trust", () => {
  const reg = registry(20);

  it("rejects a wrong or missing version", () => {
    const encoded = encodeSharePayload(["id-1"], reg);
    if (!encoded.ok) throw new Error("expected success");

    expect(decodeSharePayload(encoded.payload, 2, reg)).toEqual({
      ok: false,
      reason: "bad-version",
    });
    expect(decodeSharePayload(encoded.payload, null, reg)).toEqual({
      ok: false,
      reason: "bad-version",
    });
  });

  it("rejects a missing or empty payload", () => {
    expect(decodeSharePayload(null, SHARE_VERSION, reg).ok).toBe(false);
    expect(decodeSharePayload("", SHARE_VERSION, reg).ok).toBe(false);
  });

  it("rejects characters outside the base64url alphabet", () => {
    expect(decodeSharePayload("abc$%^", SHARE_VERSION, reg)).toEqual({
      ok: false,
      reason: "bad-encoding",
    });
    expect(decodeSharePayload("abc def", SHARE_VERSION, reg)).toEqual({
      ok: false,
      reason: "bad-encoding",
    });
  });

  it("rejects an oversized payload", () => {
    const huge = "A".repeat(MAX_SHARE_PAYLOAD_CHARS + 1);

    expect(decodeSharePayload(huge, SHARE_VERSION, reg)).toEqual({
      ok: false,
      reason: "too-large",
    });
  });

  it("rejects valid base64url that is not deflate data", () => {
    expect(
      decodeSharePayload("bm90LWRlZmxhdGUtZGF0YQ", SHARE_VERSION, reg).ok,
    ).toBe(false);
  });

  it("rejects a corrupted payload rather than guessing", () => {
    const encoded = encodeSharePayload(["id-1", "id-2", "id-3"], reg);
    if (!encoded.ok) throw new Error("expected success");

    let rejected = 0;
    for (let i = 0; i < encoded.payload.length; i += 1) {
      const char = encoded.payload[i] === "A" ? "B" : "A";
      const mutated =
        encoded.payload.slice(0, i) + char + encoded.payload.slice(i + 1);

      const decoded = decodeSharePayload(mutated, SHARE_VERSION, reg);
      // It must never throw, and must never report ids outside the registry.
      if (!decoded.ok) rejected += 1;
      else {
        for (const id of decoded.checked) expect(reg).toContain(id);
      }
    }

    // Deflate is checksummed loosely, so some mutations stay decodable; the
    // point is that nothing crashes and nothing escapes the registry.
    expect(rejected).toBeGreaterThan(0);
  });

  it("rejects a payload written against a bigger registry", () => {
    const big = registry(400);
    const encoded = encodeSharePayload([big[399]], big);
    if (!encoded.ok) throw new Error("expected success");

    // Same link opened against an older, smaller deploy.
    expect(decodeSharePayload(encoded.payload, SHARE_VERSION, reg)).toEqual({
      ok: false,
      reason: "out-of-range",
    });
  });

  it("rejects a set padding bit that points at no item", () => {
    // 5 ids fit in one byte; set bit 7, which is past the end of the registry.
    const bytes = new Uint8Array([0b1000_0000]);
    const payload = btoa(
      String.fromCharCode(...deflateRaw(bytes, { level: 9 })),
    )
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    expect(decodeSharePayload(payload, SHARE_VERSION, registry(5))).toEqual({
      ok: false,
      reason: "out-of-range",
    });
  });
});

/**
 * A periodic pattern (every 3rd item) deflates almost to nothing, which would
 * flatter the cap. Real progress is scattered, so these use a deterministic
 * pseudo-random pattern: high entropy, and the same every run.
 */
function scatteredChecked(reg: readonly string[], seed = 12_345): string[] {
  let state = seed;
  const checked: string[] = [];

  for (const id of reg) {
    state = (state * 1_103_515_245 + 12_345) & 0x7fff_ffff;
    if (((state >> 16) & 1) === 1) checked.push(id);
  }

  return checked;
}

describe("the payload cap", () => {
  it("refuses to build a link beyond the cap and reports the size", () => {
    const reg = registry(40_000);
    const checked = scatteredChecked(reg);

    const encoded = encodeSharePayload(checked, reg);

    expect(encoded.ok).toBe(false);
    if (encoded.ok) return;
    expect(encoded.reason).toBe("too-large");
    expect(encoded.chars).toBeGreaterThan(MAX_SHARE_PAYLOAD_CHARS);
    expect(encoded.encodedCount).toBe(checked.length);
  });

  it("stays inside the cap for a realistic scattered save", () => {
    // ~1,200 trackable items, about half of them checked at random.
    const reg = registry(1200);

    const encoded = encodeSharePayload(scatteredChecked(reg), reg);

    expect(encoded.ok).toBe(true);
    if (!encoded.ok) return;
    expect(encoded.payload.length).toBeLessThan(MAX_SHARE_PAYLOAD_CHARS);
  });

  it("still fits a scattered save across several thousand items", () => {
    const reg = registry(9000);

    const encoded = encodeSharePayload(scatteredChecked(reg), reg);

    expect(encoded.ok).toBe(true);
    if (!encoded.ok) return;
    expect(encoded.payload.length).toBeLessThan(MAX_SHARE_PAYLOAD_CHARS);
  });

  it("round-trips a scattered save exactly", () => {
    const reg = registry(1200);
    const checked = scatteredChecked(reg);

    expect(roundTrip(checked, reg).sort()).toEqual([...checked].sort());
  });
});

describe("error messages", () => {
  it("always say the link is damaged", () => {
    for (const reason of [
      "bad-version",
      "too-large",
      "bad-encoding",
      "bad-compression",
      "out-of-range",
    ] as const) {
      expect(shareErrorMessage(reason)).toMatch(/damaged/i);
    }
  });
});
