/**
 * Streamer overlay configuration.
 *
 * The overlay is a browser source in OBS, which means it is a URL loaded with
 * no interaction and no storage. So it is built on the existing share-link
 * format: the progress travels in the URL, exactly as it does for /share.
 * Nothing new had to be invented, and an overlay URL works for anyone without
 * an account.
 *
 * It is read-only by construction — it renders a decoded payload and has no
 * write path at all.
 */

import { formatCount } from "./locale";

export const OVERLAY_THEMES = ["dark", "light", "transparent"] as const;
export type OverlayTheme = (typeof OVERLAY_THEMES)[number];

export const OVERLAY_THEME_LABEL: Record<OverlayTheme, string> = {
  dark: "Oscuro",
  light: "Claro",
  transparent: "Transparente (para OBS)",
};

export function parseTheme(value: string | null | undefined): OverlayTheme {
  return OVERLAY_THEMES.includes(value as OverlayTheme)
    ? (value as OverlayTheme)
    : "transparent";
}

export const OVERLAY_SIZES = ["s", "m", "l"] as const;
export type OverlaySize = (typeof OVERLAY_SIZES)[number];

export function parseSize(value: string | null | undefined): OverlaySize {
  return OVERLAY_SIZES.includes(value as OverlaySize)
    ? (value as OverlaySize)
    : "m";
}

/**
 * Scale factors, chosen against a 1080p canvas: at `m` the overlay reads
 * clearly in a corner without covering gameplay.
 */
export const SIZE_SCALE: Record<OverlaySize, number> = {
  s: 0.75,
  m: 1,
  l: 1.4,
};

export type OverlayColors = {
  bg: string;
  panel: string;
  ink: string;
  muted: string;
  accent: string;
  border: string;
};

/**
 * `transparent` is the default because that is what a browser source wants:
 * OBS composites the page over the capture, so a background would show up as
 * a box on the stream.
 */
export const THEME_COLORS: Record<OverlayTheme, OverlayColors> = {
  dark: {
    bg: "#0d0d10",
    panel: "rgba(32, 31, 38, 0.92)",
    ink: "#f5f2ec",
    muted: "#aaa6a0",
    accent: "#e3a84a",
    border: "rgba(44, 43, 52, 0.9)",
  },
  light: {
    bg: "#faf8f3",
    panel: "rgba(255, 255, 255, 0.92)",
    ink: "#14141a",
    muted: "#58544a",
    accent: "#8a5e0f",
    border: "rgba(20, 20, 26, 0.12)",
  },
  transparent: {
    bg: "transparent",
    // Still slightly opaque: white text over bright gameplay is unreadable
    // without something behind it.
    panel: "rgba(13, 13, 16, 0.72)",
    ink: "#ffffff",
    muted: "rgba(255, 255, 255, 0.72)",
    // The dark-theme gold rather than the light one: this panel is always
    // dark, whatever the stream behind it is doing.
    accent: "#e3a84a",
    border: "rgba(255, 255, 255, 0.18)",
  },
};

/** Which counters an overlay shows, from `?show=requirements,trophies`. */
export const OVERLAY_PANELS = ["requirements", "items", "trophies"] as const;
export type OverlayPanel = (typeof OVERLAY_PANELS)[number];

export function parsePanels(value: string | null | undefined): OverlayPanel[] {
  const requested = (value ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry): entry is OverlayPanel =>
      OVERLAY_PANELS.includes(entry as OverlayPanel),
    );

  // Default to the two numbers that are meaningful without an account.
  return requested.length > 0 ? requested : ["requirements", "items"];
}

export type OverlayRow = { label: string; value: string; sub: string };

export type OverlayCounts = {
  requirementsMet: number;
  requirementsTotal: number;
  itemsDone: number;
  itemsTotal: number;
  trophiesEarned: number;
  trophiesTotal: number;
};

/** The rows an overlay shows, in the order the URL asked for them. */
export function overlayRows(
  panels: readonly OverlayPanel[],
  counts: OverlayCounts,
): OverlayRow[] {
  return panels.map((panel) => {
    if (panel === "requirements") {
      return {
        label: "100% oficial",
        value: `${formatCount(counts.requirementsMet)}/${formatCount(counts.requirementsTotal)}`,
        sub: "requisitos cumplidos",
      };
    }
    if (panel === "items") {
      return {
        label: "Atlas",
        value: `${formatCount(counts.itemsDone)}/${formatCount(counts.itemsTotal)}`,
        sub: "elementos registrados",
      };
    }
    return {
      label: "Trofeos",
      value: `${formatCount(counts.trophiesEarned)}/${formatCount(counts.trophiesTotal)}`,
      sub: "conseguidos",
    };
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * A complete, self-contained HTML document for the overlay.
 *
 * Written out rather than rendered as a page on purpose. A browser source in
 * OBS wants the smallest possible document with no framework JavaScript: the
 * streamer's machine is already running the game and encoding video, so
 * hydrating React to display six numbers would be a waste of their CPU. It
 * also means the overlay cannot inherit the site's navigation and footer,
 * which would otherwise be composited over their gameplay.
 */
export function renderOverlayHtml(options: {
  rows: readonly OverlayRow[];
  theme: OverlayTheme;
  size: OverlaySize;
  /** False when the link carried no readable progress. */
  decoded: boolean;
}): string {
  const colors = THEME_COLORS[options.theme];
  const scale = SIZE_SCALE[options.size];
  const px = (value: number) => `${(value * scale).toFixed(1)}px`;

  const body = !options.decoded
    ? `<p class="none">Este enlace de overlay no lleva ningún progreso.</p>`
    : options.rows
        .map(
          (row) => `<div class="row">
      <span class="label">${escapeHtml(row.label)}</span>
      <span class="line"><span class="value">${escapeHtml(row.value)}</span><span class="sub">${escapeHtml(row.sub)}</span></span>
    </div>`,
        )
        .join("\n    ");

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Overlay</title>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    background: ${colors.bg};
    padding: ${px(16)};
    display: flex;
    align-items: flex-start;
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .panel {
    background: ${colors.panel};
    border: 1px solid ${colors.border};
    border-radius: ${px(12)};
    padding: ${px(14)} ${px(18)};
    display: flex;
    flex-direction: column;
    gap: ${px(10)};
    min-width: ${px(220)};
  }
  .row { display: flex; flex-direction: column; }
  .label {
    color: ${colors.muted};
    font-size: ${px(11)};
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .line { display: flex; align-items: baseline; gap: ${px(6)}; }
  .value {
    color: ${colors.ink};
    font-size: ${px(30)};
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    line-height: 1.1;
  }
  .sub { color: ${colors.muted}; font-size: ${px(12)}; }
  .none { margin: 0; color: ${colors.muted}; font-size: ${px(15)}; }
  .mark {
    margin: 0;
    color: ${colors.muted};
    font-size: ${px(11)};
    letter-spacing: 0.02em;
  }
</style>
</head>
<body>
  <div class="panel">
    ${body}
    <p class="mark">gta6completion.app</p>
  </div>
</body>
</html>
`;
}

export function buildOverlayPath(
  payload: string,
  version: number,
  options: {
    theme?: OverlayTheme;
    size?: OverlaySize;
    panels?: OverlayPanel[];
  } = {},
): string {
  const params = new URLSearchParams({ v: String(version), p: payload });

  if (options.theme) params.set("theme", options.theme);
  if (options.size) params.set("size", options.size);
  if (options.panels && options.panels.length > 0) {
    params.set("show", options.panels.join(","));
  }

  return `/overlay?${params.toString()}`;
}
