// Named imports: pako's ESM build has no default export, and this lets the
// bundler drop the gzip/stream parts we never touch.
import { deflateRaw, inflateRaw } from "pako";

import { buildRegistryIndex } from "./item-registry";

/**
 * Share-link encoding.
 *
 * A link carries the checked set as a bitset over ITEM_REGISTRY order, which is
 * why that array is append-only: bit `i` means "the item at registry position
 * i". The bitset is deflated and base64url-encoded, so a link needs no server
 * and no database.
 *
 * Ids that are not in the registry cannot be encoded — share links only carry
 * registry items — so the caller is told how many were left out.
 */

export const SHARE_VERSION = 1;

/** Above this, offer the export file instead of a link. */
export const MAX_SHARE_PAYLOAD_CHARS = 2000;

export type ShareEncodeResult =
  | {
      ok: true;
      payload: string;
      encodedCount: number;
      omittedCount: number;
    }
  | {
      ok: false;
      reason: "too-large";
      chars: number;
      encodedCount: number;
      omittedCount: number;
    };

export type ShareDecodeReason =
  | "bad-version"
  | "too-large"
  | "bad-encoding"
  | "bad-compression"
  | "out-of-range";

export type ShareDecodeResult =
  | { ok: true; checked: string[] }
  | { ok: false; reason: ShareDecodeReason };

/* -------------------------------------------------------------------------- */
/* base64url                                                                  */
/* -------------------------------------------------------------------------- */

// btoa/atob are present in browsers and in Node 16+, so one code path covers
// both and nothing pulls a Buffer polyfill into the client bundle.

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlToBytes(payload: string): Uint8Array {
  const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);

  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/* -------------------------------------------------------------------------- */
/* Encode                                                                     */
/* -------------------------------------------------------------------------- */

export function encodeSharePayload(
  checked: Iterable<string>,
  registry: readonly string[],
): ShareEncodeResult {
  const index = buildRegistryIndex(registry);
  const bytes = new Uint8Array(Math.ceil(registry.length / 8));

  let encodedCount = 0;
  let omittedCount = 0;

  for (const id of checked) {
    const position = index.get(id);
    if (position === undefined) {
      // An id from a newer deploy, or a hand-edited import. Not encodable.
      omittedCount += 1;
      continue;
    }
    bytes[position >> 3] |= 1 << (position & 7);
    encodedCount += 1;
  }

  const payload = bytesToBase64Url(deflateRaw(bytes, { level: 9 }));

  if (payload.length > MAX_SHARE_PAYLOAD_CHARS) {
    return {
      ok: false,
      reason: "too-large",
      chars: payload.length,
      encodedCount,
      omittedCount,
    };
  }

  return { ok: true, payload, encodedCount, omittedCount };
}

export function buildSharePath(payload: string): string {
  return `/share?v=${SHARE_VERSION}&p=${payload}`;
}

/* -------------------------------------------------------------------------- */
/* Decode                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Strict on purpose: a link that cannot be fully trusted shows "This link is
 * damaged" rather than a plausible but wrong percentage.
 */
export function decodeSharePayload(
  payload: string | null | undefined,
  version: number | null | undefined,
  registry: readonly string[],
): ShareDecodeResult {
  if (version !== SHARE_VERSION) return { ok: false, reason: "bad-version" };
  if (!payload) return { ok: false, reason: "bad-encoding" };

  if (payload.length > MAX_SHARE_PAYLOAD_CHARS) {
    return { ok: false, reason: "too-large" };
  }
  if (!/^[A-Za-z0-9_-]+$/.test(payload)) {
    return { ok: false, reason: "bad-encoding" };
  }

  let compressed: Uint8Array;
  try {
    compressed = base64UrlToBytes(payload);
  } catch {
    return { ok: false, reason: "bad-encoding" };
  }

  // The payload is capped at ~2,000 chars, so the most this can inflate to is
  // a couple of megabytes even at deflate's best ratio.
  let raw: Uint8Array;
  try {
    const inflated = inflateRaw(compressed);
    if (!(inflated instanceof Uint8Array)) {
      return { ok: false, reason: "bad-compression" };
    }
    raw = inflated;
  } catch {
    return { ok: false, reason: "bad-compression" };
  }

  // A payload longer than the registry was written against a newer deploy, so
  // some of its bits cannot be mapped to an item.
  if (raw.length > Math.ceil(registry.length / 8)) {
    return { ok: false, reason: "out-of-range" };
  }

  const checked: string[] = [];
  for (let byteIndex = 0; byteIndex < raw.length; byteIndex += 1) {
    const byte = raw[byteIndex];
    if (byte === 0) continue;

    for (let bit = 0; bit < 8; bit += 1) {
      if ((byte & (1 << bit)) === 0) continue;

      const position = byteIndex * 8 + bit;
      // Includes the padding bits of the final byte: a set bit there points at
      // no registry entry, so the link is not trustworthy.
      if (position >= registry.length) {
        return { ok: false, reason: "out-of-range" };
      }
      checked.push(registry[position]);
    }
  }

  return { ok: true, checked };
}

export function shareErrorMessage(reason: ShareDecodeReason): string {
  switch (reason) {
    case "too-large":
      return "Este enlace está dañado: es más largo de lo que puede ser un enlace de progreso.";
    case "bad-version":
      return "Este enlace está dañado: usa un formato para compartir que este sitio ya no lee.";
    case "out-of-range":
      return "Este enlace está dañado: hace referencia a elementos que este sitio no conoce. Puede que lo haya creado una versión más reciente.";
    default:
      return "Este enlace está dañado: no se ha podido leer el progreso que contiene.";
  }
}
