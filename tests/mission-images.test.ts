import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { parseContentBundle } from "../lib/content-core";
import {
  assertManifest,
  imageGrant,
  imageLicence,
  imageSource,
  missionImages,
  missionsWithImages,
} from "../lib/mission-images";
import { productionContent } from "./helpers";

const bundle = parseContentBundle(productionContent());
const missions = bundle.missions.flatMap((chapter) => chapter.items);
const ids = new Set(missions.map((mission) => mission.id));

const stepCountOf = (missionId: string) =>
  missions.find((mission) => mission.id === missionId)?.walkthrough?.steps
    .length ?? 0;

const publicFileExists = (publicPath: string) =>
  fs.existsSync(path.join("public", publicPath.replace(/^\//, "")));

/** Evidence lives in the repo, not under /public. */
const repoFileExists = (repoPath: string) => fs.existsSync(repoPath);

describe("the mission image manifest", () => {
  /*
   * One assertion covering everything that has to hold for an entry to be
   * publishable: the mission exists, the source and licence resolve, the
   * licence permits commercial use, the file is actually on disk, the caption
   * is not empty, and the step it claims to illustrate is within range.
   *
   * The step check is the one that will fire in practice. Walkthroughs get
   * edited; an image pinned to step 7 of what is now a five-step walkthrough
   * would otherwise render a reference to nothing.
   */
  it("passes every check needed to publish its images", () => {
    expect(
      assertManifest(ids, stepCountOf, publicFileExists, repoFileExists),
    ).toEqual([]);
  });

  it("covers at least one mission, so the checks above are not vacuous", () => {
    expect(missionsWithImages().length).toBeGreaterThan(0);
  });

  /* Credit has to be renderable, not just recorded. */
  it("can render credit for every image it holds", () => {
    for (const missionId of missionsWithImages()) {
      for (const image of missionImages(missionId)) {
        const source = imageSource(image.sourceId);

        expect(source?.name, `${missionId} source name`).toBeTruthy();
        expect(source?.url, `${missionId} source url`).toMatch(/^https?:\/\//);

        if (image.licenceId) {
          const licence = imageLicence(image.licenceId);
          expect(licence?.name, `${missionId} licence name`).toBeTruthy();
          expect(licence?.url, `${missionId} licence url`).toMatch(/^https?:\/\//);
        }
      }
    }
  });

  /*
   * The check that matters while permissions are outstanding.
   *
   * An image reaches the site by being committed, because a push to main
   * deploys. So "do not publish it yet" cannot be a thing anyone remembers —
   * it has to be a thing the build refuses. Every image needs either a
   * commercial-use licence or a recorded grant whose evidence is in the repo.
   */
  it("gives every image a provable right to be published", () => {
    for (const missionId of missionsWithImages()) {
      for (const image of missionImages(missionId)) {
        const hasLicence =
          Boolean(image.licenceId) &&
          imageLicence(image.licenceId as string)?.commercialUse === true;

        const grant = image.grantId ? imageGrant(image.grantId) : undefined;
        const hasGrant =
          Boolean(grant) &&
          grant!.coversUnderlyingArtwork &&
          Boolean(grant!.evidence) &&
          repoFileExists(grant!.evidence);

        expect(
          hasLicence || hasGrant,
          `${missionId} ${image.src}: neither a commercial-use licence nor a grant with evidence on disk`,
        ).toBe(true);
      }
    }
  });

  /*
   * The manifest must never quietly claim a mission we do not publish a
   * walkthrough for, because the step reference would be meaningless.
   */
  it("only maps missions that have a walkthrough", () => {
    for (const missionId of missionsWithImages()) {
      expect(stepCountOf(missionId), missionId).toBeGreaterThan(0);
    }
  });

  /*
   * Detects the failure mode the old hardcoded lookup had no way to catch:
   * a manifest entry and the legacy place lookup both firing, which would put
   * the same photograph on the page twice.
   */
  it("does not duplicate an image within one mission", () => {
    for (const missionId of missionsWithImages()) {
      const srcs = missionImages(missionId).map((image) => image.src);
      expect(new Set(srcs).size, missionId).toBe(srcs.length);
    }
  });
});
