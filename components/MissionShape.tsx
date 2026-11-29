import shapes from "@/lib/mission-shapes.json";

/**
 * The shape of a mission that has nowhere to photograph.
 *
 * Eight mission pages have no visual and cannot honestly be given one. Their
 * `region` is null, their walkthroughs name no place the landmark dataset
 * holds, and the reason is the missions themselves: a flashback indoors, a
 * lab hunt spread across the map, a mission on a cruise ship, two that end on
 * an unnamed bridge. Picking a photograph for any of them would mean deciding
 * where it happens, which is exactly the kind of invention this site does not
 * do.
 *
 * So this draws what we can actually support: how long the mission is, what
 * each step asks of you, where it can be failed, and where a choice sticks.
 * For a completionist that last pair is the useful part — a point of no
 * return is worth seeing before you walk into it, not after.
 *
 * Honesty boundary. The step count and the text come from our sourced
 * walkthrough. Sorting each step into "travel" or "stealth" is our reading of
 * that text, not something a source states, and the caption says so rather
 * than letting a tidy diagram imply more authority than it has.
 */

const KINDS = shapes.kinds as Record<string, string>;
const MISSIONS = shapes.missions as Record<string, Shape>;

type Step = {
  kind: string;
  /** This step can fail the mission outright. */
  canFail?: boolean;
  /** What happens here cannot be undone later. */
  sticks?: boolean;
};

type Shape = {
  summary: string;
  steps: Step[];
  /**
   * Why this page has a strip rather than a picture.
   *
   * "moves" is the original case: the mission has no single place to
   * photograph. "no-photo" is a different and more awkward one — the mission
   * has a perfectly good location and we have no photograph of it we can
   * stand behind. Saying "this mission moves between places" about Tourist
   * Trap, which has a visitor centre and a boat, would be a lie told to
   * cover a gap in our own library.
   */
  reason: "moves" | "no-photo";
};

/**
 * Colour per kind.
 *
 * Only tokens that are redefined for the light theme are used. `--spoiler`
 * is not one of them: it is declared once on the dark root, so a light-theme
 * reader would get pale lilac on near-white. That restriction is also why
 * there are five kinds rather than six — the palette has one grey, one teal
 * and three warm tones, and a fourth warm tone would have been a colour
 * nobody could tell from the others.
 */
const COLOUR: Record<string, string> = {
  prepare: "var(--unverified)",
  talk: "var(--accent-2)",
  travel: "var(--warn)",
  action: "var(--accent)",
  choice: "var(--danger)",
};

export function missionShape(missionId: string): Shape | null {
  return MISSIONS[missionId] ?? null;
}

/** Mission ids this can draw, for coverage reporting in tests. */
export function missionsWithShapes(): string[] {
  return Object.keys(MISSIONS);
}

export function MissionShape({
  missionId,
  stepHeadings,
}: {
  missionId: string;
  stepHeadings: readonly (string | null)[];
}) {
  const shape = MISSIONS[missionId];
  if (!shape) return null;

  const used = [...new Set(shape.steps.map((step) => step.kind))];
  const failures = shape.steps.filter((step) => step.canFail).length;
  const sticking = shape.steps.filter((step) => step.sticks).length;

  return (
    <figure className="mt-6 rounded-card border border-line bg-surface p-4">
      <figcaption className="text-sm font-semibold text-ink">
        {shape.summary}
      </figcaption>

      <p className="mt-1 text-xs text-muted">
        {shape.steps.length} steps
        {failures > 0 ? (
          <> · {failures === 1 ? "one step can" : `${failures} steps can`} fail it</>
        ) : null}
        {sticking > 0 ? (
          <>
            {" "}
            · {sticking === 1 ? "one choice sticks" : `${sticking} choices stick`}
          </>
        ) : null}
      </p>

      {/* The strip. One block per step, in order, widths equal so the
          mission's length reads at a glance. */}
      <ol className="mt-3 flex gap-1" aria-label="Mission steps in order">
        {shape.steps.map((step, index) => {
          const heading = stepHeadings[index];
          const label = `Step ${index + 1}${heading ? `: ${heading}` : ""} — ${
            KINDS[step.kind] ?? step.kind
          }${step.canFail ? ". Can fail the mission" : ""}${
            step.sticks ? ". This one cannot be undone" : ""
          }`;

          return (
            <li
              key={index}
              title={label}
              className="group relative min-w-0 flex-1"
            >
              <span className="sr-only">{label}</span>
              <span
                aria-hidden="true"
                className="block h-2.5 rounded-sm"
                style={{ background: COLOUR[step.kind] ?? "var(--muted)" }}
              />
              {/* A step that can end the run, or change it for good, gets a
                  mark under the block rather than a different colour — the
                  colour is already saying what kind of step it is. */}
              <span
                aria-hidden="true"
                className="mt-1 block text-center text-[10px] leading-none text-muted"
              >
                {step.canFail ? "✕" : step.sticks ? "•" : " "}
              </span>
            </li>
          );
        })}
      </ol>

      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
        {used.map((kind) => (
          <li key={kind} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="block size-2 rounded-sm"
              style={{ background: COLOUR[kind] ?? "var(--muted)" }}
            />
            {KINDS[kind] ?? kind}
          </li>
        ))}
        {failures > 0 ? <li>✕ can fail the mission</li> : null}
        {sticking > 0 ? <li>• cannot be undone</li> : null}
      </ul>

      <p className="mt-3 border-t border-line pt-2 text-[11px] text-muted">
        {shape.reason === "moves" ? (
          <>
            This mission moves between places, so there is no one spot to show
            you.{" "}
          </>
        ) : (
          <>
            We have no photograph of this area that we can stand behind, so
            there is a shape here instead of a picture.{" "}
          </>
        )}
        The step count and what happens in each come from the walkthrough above;
        sorting them into these kinds is our reading of it, not something a
        source states.
      </p>
    </figure>
  );
}
