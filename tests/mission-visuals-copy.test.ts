import { describe, expect, it } from "vitest";

import images from "@/lib/mission-images.json";
import locations from "@/lib/mission-locations.json";
import shapes from "@/lib/mission-shapes.json";
import { missionVisualsCopy as es } from "@/lib/mission-visuals-copy";

/*
 * The map, photo and shape panels sit on Spanish pages. Their English data
 * stays the record of facts; every word a reader sees has to have a Spanish
 * version, or the page shows English in the middle of a Spanish walkthrough.
 */

type Img = { shows: string; alt: string; caption: string };

const allImages = Object.values(
  images.missions as Record<string, { images: Img[] }>,
).flatMap((entry) => entry.images);

describe("Spanish wording for the mission panels", () => {
  it("covers every location note", () => {
    for (const [id, entry] of Object.entries(
      locations.missions as Record<string, { note: string | null }>,
    )) {
      if (entry.note) expect(es.locationNotes[id], id).toBeTruthy();
    }
  });

  it("covers every photo's name, description and caption", () => {
    for (const image of allImages) {
      expect(es.shows[image.shows], image.shows).toBeTruthy();
      expect(es.alt[image.alt], image.alt).toBeTruthy();
      expect(es.captions[image.caption], image.caption).toBeTruthy();
    }
  });

  it("keeps a photo's description apart from its caption", () => {
    for (const image of allImages) {
      expect(es.alt[image.alt]).not.toBe(es.captions[image.caption]);
    }
  });

  it("covers every step kind and every shape summary", () => {
    for (const kind of Object.keys(shapes.kinds)) {
      expect(es.kinds[kind], kind).toBeTruthy();
    }
    for (const id of Object.keys(shapes.missions)) {
      expect(es.summaries[id], id).toBeTruthy();
    }
  });

  it("keeps the money and step numbers the English gives", () => {
    const digits = (text: string) => text.match(/\d+/g)?.join(",") ?? "";
    for (const image of allImages) {
      expect(digits(es.captions[image.caption] ?? ""), image.caption).toBe(
        digits(image.caption),
      );
    }
    for (const [id, entry] of Object.entries(
      shapes.missions as Record<string, { summary: string }>,
    )) {
      expect(digits(es.summaries[id] ?? ""), id).toBe(digits(entry.summary));
    }
  });
});
