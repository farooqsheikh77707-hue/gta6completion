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
 * all have one. This is drawn by us from the Leonida Night tokens, so there is
 * no question about where the artwork came from.
 *
 * Sitting at `app/` means it applies to every route that does not define its
 * own, so one file covers all 64 pages.
 */

export const alt = "Completion Atlas — the GTA 6 100% completion tracker";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Mirrors app/globals.css. Hardcoded because ImageResponse resolves no CSS
// variables. tests/contrast.test.ts asserts these equal the tokens, so a
// palette change that misses this file fails the suite rather than shipping
// a social card in last season's colours.
const BG = "#10131d";
const SURFACE_2 = "#222839";
const TEXT = "#f1f3f8";
const MUTED = "#a1a9b9";
const CORAL = "#ff4fa3";
const TEAL = "#36d6cf";
const GOLD = "#f5c95d";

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
          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: 26,
              letterSpacing: 6,
              color: TEAL,
              textTransform: "uppercase",
            }}
          >
            {siteConfig.brand}
          </div>

          <div
            style={{
              marginTop: 28,
              fontSize: 76,
              lineHeight: 1.05,
              fontWeight: 700,
              color: TEXT,
              maxWidth: 940,
            }}
          >
            The complete GTA 6 100% completion tracker
          </div>

          <div style={{ marginTop: 24, fontSize: 32, color: MUTED }}>
            Explore Leonida. Discover everything.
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
              label="100% requirements"
              accent={CORAL}
            />
            <Stat
              value={String(items)}
              label="tracked items"
              accent={TEAL}
            />
            <Stat
              value={String(trophies)}
              label="trophies"
              accent={GOLD}
            />
          </div>

          <div style={{ display: "flex", fontSize: 24, color: MUTED }}>
            Free · no signup · spoiler-safe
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
      <div style={{ fontSize: 54, fontWeight: 700, color: accent }}>
        {value}
      </div>
      <div style={{ fontSize: 22, color: MUTED }}>{label}</div>
    </div>
  );
}
