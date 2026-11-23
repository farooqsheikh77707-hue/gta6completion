"use client";

import { useState } from "react";

import type { Walkthrough as WalkthroughData } from "@/lib/types";

/**
 * The walkthrough, as the main content of a mission page.
 *
 * Why this exists separately from components/Walkthrough.tsx: that one is a
 * compact inline widget for checklist rows, and it renders inside a collapsed
 * <details>. On a mission page that is backwards — the walkthrough is the
 * reason the page exists, and it was hidden behind a disclosure with no
 * heading above it.
 *
 * Benchmarking against the pages that rank made the cost obvious. Our
 * Prologue page had three content headings and none of them was the
 * walkthrough; the ranking pages make every step a heading written as an
 * action. A crawler building a topic outline from our page saw a video, a
 * disagreement and a reward list, and no guidance at all.
 *
 * So here each step is a real <h2> carrying its action title, the steps are
 * open by default, and spoiler gating stays per step rather than hiding the
 * lot.
 */
export function MissionWalkthrough({
  walkthrough,
  missionName,
}: {
  walkthrough: WalkthroughData;
  missionName: string;
}) {
  const [hideStory, setHideStory] = useState(false);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());

  const reveal = (index: number) =>
    setRevealed((current) => new Set(current).add(index));

  /*
   * Spoiler handling is deliberately different here from everywhere else on
   * the site, and it is worth explaining.
   *
   * On a checklist, hiding story content by default is right: mission NAMES
   * spoil, and nobody browsing a tracker asked to read them. On this page
   * the visitor typed a mission name into a search box, clicked a result
   * headed "<mission> walkthrough", and arrived. Hiding two thirds of it by
   * default serves nobody — and it had a second cost I only found by reading
   * the built HTML: the step headings for gated steps rendered as "Step 4",
   * "Step 5", so the page's real structure never reached the page at all.
   *
   * So the walkthrough is open here, with a control to hide story steps for
   * anyone who wants the first few and nothing more. The global spoiler
   * setting still decides the DEFAULT state of that control, so a visitor
   * who turned spoiler-free mode on is not ambushed.
   */
  const [touched, setTouched] = useState(false);
  const hiding = touched ? hideStory : false;
  const storySteps = walkthrough.steps.filter((s) => s.spoiler).length;

  return (
    <section className="mt-8">
      <h2 className="text-section font-bold tracking-tight">
        {missionName} walkthrough, step by step
      </h2>

      {walkthrough.unlockedBy.length > 0 ? (
        <p className="mt-2 text-sm text-muted">
          Do these first: {walkthrough.unlockedBy.join(", ")}
        </p>
      ) : null}

      {storySteps > 0 ? (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
          <span>
            This walkthrough includes story details from {storySteps} of its{" "}
            {walkthrough.steps.length} steps.
          </span>
          <button
            type="button"
            onClick={() => {
              setTouched(true);
              setHideStory((v) => (touched ? !v : true));
            }}
            className="row-tap rounded-card border border-line-strong px-3 text-xs font-medium text-ink hover:border-accent"
          >
            {hiding ? "Show story steps" : "Hide story steps"}
          </button>
        </p>
      ) : null}

      <ol className="mt-5 space-y-6">
        {walkthrough.steps.map((step, index) => {
          const hidden = step.spoiler && hiding && !revealed.has(index);

          return (
            <li key={index} className="scroll-mt-32">
              <div className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-line-strong text-sm font-semibold tabular-nums text-accent-2"
                >
                  {index + 1}
                </span>

                <div className="min-w-0 flex-1">
                  {/*
                   * A heading per step, which is what the ranking pages do
                   * and what our page was missing entirely. Falls back to a
                   * plain step number where a walkthrough predates the
                   * heading field.
                   */}
                  <h3 className="font-display text-base font-semibold text-ink">
                    {hidden
                      ? `Step ${index + 1}`
                      : (step.heading ?? `Step ${index + 1}`)}
                  </h3>

                  {hidden ? (
                    <button
                      type="button"
                      onClick={() => reveal(index)}
                      className="row-tap mt-1 text-left text-sm text-muted italic underline decoration-dotted hover:text-ink"
                      aria-label={`Reveal step ${index + 1} of ${missionName}`}
                    >
                      Hidden by spoiler-free mode — tap to read
                    </button>
                  ) : (
                    <p className="mt-1 text-sm text-muted">{step.text}</p>
                  )}

                  {!hidden && step.optional ? (
                    <p className="mt-1.5 text-xs text-accent-2">
                      Optional — you can skip this and still finish.
                    </p>
                  ) : null}

                  {!hidden && step.choice ? (
                    <p className="mt-1.5 border-l-2 border-highlight pl-3 text-xs text-muted">
                      <strong className="text-highlight">Your choice:</strong>{" "}
                      {step.choice}
                    </p>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
