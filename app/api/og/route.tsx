import { ImageResponse } from "next/og";

import { COMPLETION_LABEL_TEXT, computeCompletion } from "@/lib/completion";
import {
  getAllGroups,
  getRegistry,
  getRequirementGroups,
  toSlimGroups,
} from "@/lib/content";
import { findRequirement, requirementSpare } from "@/lib/requirements";
import type { Requirement } from "@/lib/requirements";
import { decodeSharePayload } from "@/lib/share";
import { parseVersion } from "@/lib/share-params";
import { siteConfig } from "@/lib/site-config";

/**
 * The preview image for a share link.
 *
 * `ImageResponse` comes from `next/og`, which is built into Next — the separate
 * `@vercel/og` package is the Next 13 way of doing this and is not needed.
 * There is deliberately no `runtime = "edge"` export: the Edge runtime is
 * deprecated in this version of Next, so this runs on the default Node runtime.
 */

const SIZE = { width: 1200, height: 630 };

const COLORS = {
  bg: "#0a0d12",
  surface: "#121722",
  line: "#262f3f",
  ink: "#e8edf5",
  muted: "#93a1b5",
  accent: "#34d399",
  warn: "#fbbf24",
};

// Payload-keyed and deterministic, so it can be cached hard.
const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=31536000, immutable, no-transform",
};

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;

    /**
     * A per-requirement card: `?r=<slug>` and optionally `&n=<count>`.
     *
     * Checked before the share payload and keyed on a parameter old links
     * never carried, so every existing `?v=1&p=…` link renders exactly the
     * card it did before.
     */
    const slug = params.get("r");
    if (slug !== null) {
      const found = findRequirement(getRequirementGroups(), slug);

      if (found) {
        const count = parseCount(params.get("n"), found.requirement.required);

        return new ImageResponse(
          <RequirementCard requirement={found.requirement} value={count} />,
          { ...SIZE, headers: CACHE_HEADERS },
        );
      }

      return new ImageResponse(<FallbackCard />, {
        ...SIZE,
        headers: CACHE_HEADERS,
      });
    }

    const decoded = decodeSharePayload(
      params.get("p"),
      parseVersion(params.get("v")),
      getRegistry(),
    );

    if (!decoded.ok) {
      return new ImageResponse(<FallbackCard />, {
        ...SIZE,
        headers: CACHE_HEADERS,
      });
    }

    const overall = computeCompletion(
      toSlimGroups(getAllGroups()),
      new Set(decoded.checked),
    );

    return new ImageResponse(
      (
        <ProgressCard
          percent={overall.percent}
          completed={overall.requiredCompleted}
          total={overall.requiredEffectiveTotal}
          label={COMPLETION_LABEL_TEXT[overall.label]}
          provisional={overall.provisional}
        />
      ),
      { ...SIZE, headers: CACHE_HEADERS },
    );
  } catch {
    // A preview image must never take a share link down.
    return new Response("Could not generate the preview image", {
      status: 500,
    });
  }
}

/* Satori supports flexbox and a subset of CSS — no grid, and every element
 * needs an explicit display. Styles are inline for that reason. */

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: COLORS.bg,
        padding: "64px 72px",
      }}
    >
      {children}
    </div>
  );
}

function Brand() {
  return (
    <div style={{ display: "flex", fontSize: 30, color: COLORS.muted }}>
      {siteConfig.brand}
    </div>
  );
}

function Disclaimer() {
  return (
    <div style={{ display: "flex", fontSize: 22, color: COLORS.muted }}>
      Unofficial fan-made tracker · not affiliated with Rockstar Games
    </div>
  );
}

function ProgressCard({
  percent,
  completed,
  total,
  label,
  provisional,
}: {
  percent: number;
  completed: number;
  total: number;
  label: string;
  provisional: boolean;
}) {
  return (
    <Shell>
      <Brand />

      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "baseline" }}>
          <div
            style={{
              display: "flex",
              fontSize: 180,
              fontWeight: 700,
              color: COLORS.ink,
              lineHeight: 1,
            }}
          >
            {percent}%
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 36,
              color: COLORS.muted,
              marginLeft: 24,
            }}
          >
            of known items
          </div>
        </div>

        <div
          style={{
            display: "flex",
            width: "100%",
            height: 24,
            backgroundColor: COLORS.surface,
            borderRadius: 12,
            marginTop: 32,
            border: `2px solid ${COLORS.line}`,
          }}
        >
          <div
            style={{
              display: "flex",
              width: `${Math.max(percent, 1)}%`,
              height: "100%",
              backgroundColor: COLORS.accent,
              borderRadius: 12,
            }}
          />
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            marginTop: 28,
            fontSize: 32,
            color: COLORS.muted,
          }}
        >
          <div style={{ display: "flex" }}>
            {completed} of {total} required items
          </div>
          <div
            style={{
              display: "flex",
              marginLeft: 24,
              padding: "6px 18px",
              borderRadius: 8,
              fontSize: 26,
              color: provisional ? COLORS.warn : COLORS.accent,
              border: `2px solid ${provisional ? COLORS.warn : COLORS.accent}`,
            }}
          >
            {label}
          </div>
        </div>
      </div>

      <Disclaimer />
    </Shell>
  );
}

/**
 * A count from an untrusted query string. Clamped to the requirement, and a
 * missing or junk value falls back to the full amount — the card then reads
 * as "what this requirement needs" rather than claiming someone's progress.
 */
function parseCount(raw: string | null, required: number): number {
  if (raw === null || !/^\d+$/.test(raw.trim())) return required;
  return Math.min(Number(raw), required);
}

function RequirementCard({
  requirement,
  value,
}: {
  requirement: Requirement;
  value: number;
}) {
  const format = (amount: number) =>
    requirement.type === "currency"
      ? `$${amount.toLocaleString("en-US")}`
      : String(amount);

  const percent = Math.min(
    100,
    Math.floor((value / requirement.required) * 100),
  );
  const met = value >= requirement.required;
  const spare = requirementSpare(requirement);

  return (
    <Shell>
      <Brand />

      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            display: "flex",
            fontSize: 40,
            color: COLORS.muted,
          }}
        >
          {requirement.name}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            marginTop: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 140,
              fontWeight: 700,
              color: COLORS.ink,
              lineHeight: 1,
            }}
          >
            {format(value)}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 48,
              color: COLORS.muted,
              marginLeft: 20,
            }}
          >
            of {format(requirement.required)}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            width: "100%",
            height: 22,
            backgroundColor: COLORS.surface,
            borderRadius: 11,
            marginTop: 30,
            border: `2px solid ${COLORS.line}`,
          }}
        >
          <div
            style={{
              display: "flex",
              width: `${Math.max(percent, 1)}%`,
              height: "100%",
              backgroundColor: met ? COLORS.accent : COLORS.warn,
              borderRadius: 11,
            }}
          />
        </div>

        <div
          style={{
            display: "flex",
            marginTop: 26,
            fontSize: 30,
            color: COLORS.muted,
          }}
        >
          {met
            ? "Requirement met"
            : `${format(requirement.required - value)} to go` +
              (spare !== null && spare > 0
                ? ` · ${format(spare)} spare in the game`
                : "")}
        </div>
      </div>

      <Disclaimer />
    </Shell>
  );
}

function FallbackCard() {
  return (
    <Shell>
      <Brand />

      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            display: "flex",
            fontSize: 72,
            fontWeight: 700,
            color: COLORS.ink,
          }}
        >
          GTA 6 Completion Tracker
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 34,
            color: COLORS.muted,
            marginTop: 20,
          }}
        >
          Track every mission, collectible and activity. No signup.
        </div>
      </div>

      <Disclaimer />
    </Shell>
  );
}
