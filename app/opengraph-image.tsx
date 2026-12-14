import { ImageResponse } from "next/og";

import {
  getAllGroups,
  getRequirementGroups,
  getTrophies,
} from "@/lib/content";
import { siteConfig } from "@/lib/site-config";

/**
 * The social share card.
 *
 * Until now every shared link — Discord, Reddit, X, WhatsApp — rendered as
 * bare text, because there was no `og:image` anywhere on the site. Competitors
 * all have one. This is drawn by us from the Leonida Neon tokens, so there is
 * no question about where the artwork came from.
 *
 * Sitting at `app/` means it applies to every route that does not define its
 * own, so one file covers all 64 pages.
 */

export const alt = "Completion Atlas, el seguimiento del 100% de GTA 6";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Mirrors app/globals.css. Hardcoded because ImageResponse resolves no CSS
// variables. tests/contrast.test.ts asserts these equal the tokens, so a
// palette change that misses this file fails the suite rather than shipping
// a social card in last season's colours.
const BG = "#0a0612";
const SURFACE_2 = "#1e142e";
const TEXT = "#faf3ff";
const MUTED = "#b8aacc";
const ACCENT = "#ff3d9a";
const SAGE = "#2fe6e0";
const WARN = "#ffe066";

/* The mark, as a data URI: see app/apple-icon.tsx for why it is an <img>. */
const MARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="44" height="44"><path fill="${ACCENT}" fill-rule="evenodd" d="M16 2.667 C10.84 2.667, 6.667 6.84, 6.667 12 c0 7, 9.333 17.333, 9.333 17.333 s9.333-10.333, 9.333-17.333 c0-5.16, -4.173-9.333, -9.333-9.333 z M10.13 12.88 L14.39 17.13 L22.16 9.36 L20.25 7.45 L14.39 13.32 L12.04 10.97 z"/></svg>`;

export default function OpengraphImage() {
  // Read from the content bundle, like every other figure on the site. The
  // image is generated at build time, so this costs nothing at request time —
  // and a share card advertising a stale count is worse than no card.
  const requirements = getRequirementGroups()
    .flatMap((group) => group.requirements)
    .filter((entry) => entry.status === "active").length;

  const trophies = getTrophies().filter(
    (trophy) => trophy.status === "active",
  ).length;

  const items = getAllGroups().reduce(
    (total, group) =>
      total + group.items.filter((item) => item.status === "active").length,
    0,
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: BG,
          padding: "64px 72px",
          // One restrained wash, matching the hero rather than inventing a
          // second visual language.
          backgroundImage: `radial-gradient(60% 50% at 10% 0%, ${SURFACE_2} 0%, transparent 60%)`,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          {/* The mark earns its place here: a share card is the one surface
              where the brand has to identify itself without a header. */}
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              width={44}
              height={44}
              alt=""
              src={`data:image/svg+xml;base64,${Buffer.from(MARK).toString("base64")}`}
            />
            <div
              style={{
                display: "flex",
                fontSize: 26,
                letterSpacing: 5,
                color: ACCENT,
                textTransform: "uppercase",
              }}
            >
              {siteConfig.brand}
            </div>
          </div>

          <div
            style={{
              marginTop: 28,
              fontSize: 76,
              lineHeight: 1.05,
              color: TEXT,
              maxWidth: 940,
            }}
          >
            Todo lo que necesitas para el 100% de GTA 6
          </div>

          <div style={{ marginTop: 24, fontSize: 32, color: MUTED }}>
            Explora Leonida. Descúbrelo todo.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          {/* The three systems, which is the site's actual position. */}
          <div style={{ display: "flex", gap: 44 }}>
            <Stat
              value={String(requirements)}
              label="requisitos del 100%"
              accent={ACCENT}
            />
            <Stat
              value={String(items)}
              label="elementos seguidos"
              accent={SAGE}
            />
            <Stat
              value={String(trophies)}
              label="trofeos"
              accent={WARN}
            />
          </div>

          <div style={{ display: "flex", fontSize: 24, color: MUTED }}>
            Gratis · sin registro · sin spoilers
          </div>
        </div>
      </div>
    ),
    size,
  );
}

function Stat({
  value,
  label,
  accent,
}: {
  value: string;
  label: string;
  accent: string;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ fontSize: 54, fontWeight: 600, color: accent }}>
        {value}
      </div>
      <div style={{ fontSize: 22, color: MUTED }}>{label}</div>
    </div>
  );
}
