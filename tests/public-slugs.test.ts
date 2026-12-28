import { describe, expect, it } from "vitest";

import table from "../content/es/slugs.json";
import missionNames from "../content/es/mission-names.json";
import { RENAMED } from "../lib/paths";
import {
  catalogueIdForSlug,
  collectibleIdForSlug,
  missionIdForSlug,
  publicCatalogueSlug,
  publicCollectibleSlug,
  publicMissionSlug,
} from "../lib/public-slugs";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

describe("the Spanish URL slugs", () => {
  it("are ASCII, hyphenated and unique within each table", () => {
    for (const map of [table.missions, table.collectibles, table.catalogue]) {
      const slugs = Object.values(map);
      for (const slug of slugs) expect(slug, slug).toMatch(SLUG);
      expect(new Set(slugs).size).toBe(slugs.length);
    }
  });

  it("give a mission a Spanish slug only once its Spanish name is agreed", () => {
    for (const id of Object.keys(table.missions)) {
      expect(missionNames.missions, id).toHaveProperty(id);
    }
  });

  it("round-trip between id and public slug", () => {
    for (const id of Object.keys(table.missions)) {
      expect(missionIdForSlug(publicMissionSlug(id))).toBe(id);
    }
    for (const id of Object.keys(table.collectibles)) {
      expect(collectibleIdForSlug(publicCollectibleSlug(id))).toBe(id);
    }
    for (const id of Object.keys(table.catalogue)) {
      expect(catalogueIdForSlug(publicCatalogueSlug(id))).toBe(id);
    }
  });

  it("leave a mission without an agreed name on its old slug", () => {
    expect(publicMissionSlug("m-daily-driver")).toBe("daily-driver");
    expect(missionIdForSlug("daily-driver")).toBe("m-daily-driver");
  });

  it("redirect every old slug in one hop, ahead of the general patterns", () => {
    expect(
      RENAMED.find((entry) => entry.from === "/misiones/gone-fishing")?.to,
    ).toBe("/misiones/dia-de-pesca");
    const general = RENAMED.findIndex((entry) => entry.to === "/misiones/:slug");
    const specific = RENAMED.findIndex(
      (entry) => entry.to === "/misiones/dia-de-pesca",
    );
    expect(specific).toBeGreaterThanOrEqual(0);
    expect(specific).toBeLessThan(general);
  });
});
