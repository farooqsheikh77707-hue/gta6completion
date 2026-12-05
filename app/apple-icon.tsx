import { ImageResponse } from "next/og";

/**
 * The home-screen icon, for anyone who saves the tracker to a phone.
 *
 * Separate from app/icon.svg for one reason: iOS does not honour transparency
 * in a touch icon, it composites onto black. The favicon is deliberately
 * transparent so one file suits light and dark browser chrome, so a touch icon
 * needs its own version with the ink plate painted in.
 *
 * Drawn rather than photographed, like everything else here, and from the same
 * geometry as components/Logo.tsx. tests/logo.test.ts fails if the paths drift
 * apart.
 */

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Mirrors --bg and --accent in app/globals.css. Hardcoded because
// ImageResponse resolves no CSS variables; tests/contrast.test.ts asserts
// these equal the tokens.
const INK = "#0d0d10";
const GOLD = "#e3a84a";

/*
 * The mark is handed over as an <img> holding an SVG data URI rather than as
 * JSX <svg>. Satori, which renders this, supports only a subset of SVG as
 * elements but will rasterise a complete SVG document in an image source — and
 * `fill-rule: evenodd`, which is what punches the tick out of the pin, is in
 * the part it does not handle as JSX.
 */
const MARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="116" height="116"><path fill="${GOLD}" fill-rule="evenodd" d="M16 2.667 C10.84 2.667, 6.667 6.84, 6.667 12 c0 7, 9.333 17.333, 9.333 17.333 s9.333-10.333, 9.333-17.333 c0-5.16, -4.173-9.333, -9.333-9.333 z M10.13 12.88 L14.39 17.13 L22.16 9.36 L20.25 7.45 L14.39 13.32 L12.04 10.97 z"/></svg>`;

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: INK,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          width={116}
          height={116}
          alt=""
          src={`data:image/svg+xml;base64,${Buffer.from(MARK).toString("base64")}`}
        />
      </div>
    ),
    size,
  );
}
