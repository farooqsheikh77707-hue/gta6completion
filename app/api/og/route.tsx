import { ImageResponse } from "next/og";

/*
 * The share cards, under `ui.og`.
 *
 * These were the last English on the finished routes and the hardest to see:
 * the text is drawn into a PNG, so neither a scan of the built HTML nor one of
 * JSX text can find it. They were found by reading this file after the
 * vehicles phase had already been called done.
 *
 * It matters more than its size suggests. This image is what appears when
 * somebody pastes a /vehiculos or /coches-raros link into WhatsApp or Twitter,
 * so for a lot of readers it is the first Spanish on the site they ever see.
 */
import { availabilityLabel, fill, ui } from "@/lib/ui";

import { COMPLETION_LABEL_TEXT, computeCompletion } from "@/lib/completion";
import {
  getAllGroups,
  getRegistry,
  getRequirementGroups,
  getVehicles,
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

// Mirrors the dark theme in app/globals.css. Hardcoded because ImageResponse
// resolves no CSS variables; tests/contrast.test.ts asserts these equal the
// tokens, which is how this file was caught two palettes behind.
const COLORS = {
  bg: "#0d0d10",
  surface: "#201f26",
  line: "#2c2b34",
  ink: "#f5f2ec",
  muted: "#aaa6a0",
  accent: "#e3a84a",
  warn: "#e8d479",
};

// Payload-keyed and deterministic, so it can be cached hard.
const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=31536000, immutable, no-transform",
};

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;

    /**
     * A per-vehicle card: `?vehicle=base/<slug>` or `?vehicle=standout/<slug>`.
     *
     * There is no photograph of the car here and the card does not imply one.
     * We have no licence to republish Rockstar's artwork, taking another
     * site's screenshots is the thing our own footer promises we do not do,
     * and we have not played the game. What the card does carry is the thing
     * somebody sharing the link is actually sharing: which vehicle, what it
     * is, and whether anybody has said where it is.
     */
    const vehicle = params.get("vehicle");
    if (vehicle !== null) {
      const card = vehicleCard(vehicle);

      return new ImageResponse(card ?? <FallbackCard />, {
        ...SIZE,
        headers: CACHE_HEADERS,
      });
    }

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
    return new Response(ui.og.failed, {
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
            {fill(ui.og.ofTotal, { total: format(requirement.required) })}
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
            ? ui.og.requirementMet
            : fill(ui.og.toGo, {
                count: format(requirement.required - value),
              }) +
              (spare !== null && spare > 0
                ? fill(ui.og.spareInGame, { count: format(spare) })
                : "")}
        </div>
      </div>

      <Disclaimer />
    </Shell>
  );
}

/**
 * Looks up `base/<slug>` or `standout/<slug>` and draws its card.
 *
 * The parameter comes off a query string, so nothing is trusted: anything
 * that does not resolve to a vehicle we publish returns null and the caller
 * falls back to the generic card, rather than rendering a card for a name
 * somebody typed into the URL.
 */
function vehicleCard(raw: string): React.ReactElement | null {
  const slash = raw.indexOf("/");
  if (slash < 1) return null;

  const kind = raw.slice(0, slash);
  const slug = raw.slice(slash + 1);
  if (slug === "") return null;

  const data = getVehicles();

  if (kind === "base") {
    const found = data.base.find((entry) => entry.slug === slug);
    if (!found) return null;

    const tab = data.classes.find((entry) => entry.slug === found.tab);

    return (
      <VehicleCard
        name={found.name}
        kind={[found.manufacturer, found.gameClass].filter(Boolean).join(" · ")}
        where={found.whereFound}
        /* The same sentence the vehicle pages use, from the same key. */
        fallbackWhere={ui.vehicles.noSpawn}
        counts={
          /*
           * Compared against the stored English, like everywhere else; only
           * the printed label goes through availabilityLabel.
           */
          found.availability === "Base game"
            ? fill(ui.og.oneOfTab, {
                total: String(tab?.total ?? data.base.length),
                tab: tab?.name ?? "vehículos",
              })
            : fill(ui.og.countsToward, {
                availability: availabilityLabel(found.availability),
              })
        }
      />
    );
  }

  if (kind === "standout") {
    const found = data.standout.find((entry) => entry.slug === slug);
    if (!found) return null;

    return (
      <VehicleCard
        name={found.name}
        kind={[found.manufacturer, found.gameClass].filter(Boolean).join(" · ")}
        where={found.location ?? found.area}
        fallbackWhere={ui.og.exactSpotUnknown}
        counts={
          found.baseModel
            ? fill(ui.og.standoutOn, { base: found.baseModel })
            : ui.og.standout
        }
      />
    );
  }

  return null;
}

/**
 * Satori has no text-overflow, so anything that could be long is cut here.
 * A name that ran past the edge would be worse than one that ends in an
 * ellipsis, because the card is a fixed 1200px and nobody can scroll it.
 */
function clip(text: string, limit: number): string {
  return text.length <= limit ? text : `${text.slice(0, limit - 1).trimEnd()}…`;
}

function VehicleCard({
  name,
  kind,
  where,
  fallbackWhere,
  counts,
}: {
  name: string;
  kind: string;
  where: string | null;
  fallbackWhere: string;
  counts: string;
}) {
  const located = where !== null && where !== "";

  return (
    <Shell>
      <Brand />

      <div style={{ display: "flex", flexDirection: "column" }}>
        {kind ? (
          <div style={{ display: "flex", fontSize: 32, color: COLORS.muted }}>
            {clip(kind, 60)}
          </div>
        ) : null}

        <div
          style={{
            display: "flex",
            fontSize: name.length > 24 ? 86 : 110,
            fontWeight: 700,
            color: COLORS.ink,
            lineHeight: 1.05,
            marginTop: 10,
          }}
        >
          {clip(name, 40)}
        </div>

        <div
          style={{
            display: "flex",
            marginTop: 30,
            padding: "20px 26px",
            borderRadius: 14,
            backgroundColor: COLORS.surface,
            border: `2px solid ${COLORS.line}`,
            fontSize: 34,
            color: located ? COLORS.ink : COLORS.muted,
          }}
        >
          {clip(located ? (where as string) : fallbackWhere, 86)}
        </div>

        <div
          style={{
            display: "flex",
            marginTop: 22,
            fontSize: 26,
            color: COLORS.muted,
          }}
        >
          {clip(counts, 96)}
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
