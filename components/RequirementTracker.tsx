"use client";

import { useProgress } from "@/components/ProgressProvider";
import { cx } from "@/lib/cx";
import { formatCount } from "@/lib/locale";
import { requirementName } from "@/lib/requirement-copy";
import type { Requirement } from "@/lib/requirements";
import { fill, ui } from "@/lib/ui";

const COPY = ui.requirementPage;

/**
 * One requirement's counter, for its own page.
 *
 * Bound to the same canonical requirement record as the main tracker, through
 * the same provider, so a number entered here is the same number there. There
 * is no second copy of this state.
 */
export function RequirementTracker({
  requirement,
  requiredMissionIds,
}: {
  requirement: Requirement;
  /** Ids the derived story requirement depends on, passed from the server. */
  requiredMissionIds: readonly string[];
}) {
  const { counts, setRequirementCount, isChecked, toggle, ready, checked } =
    useProgress();

  const ticked = isChecked(requirement.id);

  // Computed here rather than on the server: it depends on this browser's
  // progress, which the server does not have.
  const storyComplete =
    requiredMissionIds.length > 0 &&
    requiredMissionIds.every((id) => checked.has(id));

  if (requirement.derivedFrom === "missions") {
    const met = storyComplete || ticked;

    return (
      <section className="rounded-lg border border-line bg-surface p-4">
        <p className="text-sm text-muted">{COPY.trackerFromMissions}</p>
        <p className="mt-3 figure text-2xl font-bold">
          {ready ? (met ? COPY.trackerMet : COPY.trackerNotMet) : "—"}
        </p>
        {ready && ticked && !storyComplete ? (
          <p className="mt-1 text-xs text-warn">{COPY.trackerTickedByHand}</p>
        ) : null}
        <button
          type="button"
          onClick={() => toggle(requirement.id, requirementName(requirement), null)}
          className="row-tap mt-3 rounded border border-line px-3 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-ink"
        >
          {ticked ? COPY.trackerClearManual : COPY.trackerTickByHand}
        </button>
      </section>
    );
  }

  if (requirement.type === "boolean") {
    return (
      <section className="rounded-lg border border-line bg-surface p-4">
        <label className="row-tap flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={ticked}
            onChange={() =>
              toggle(requirement.id, requirementName(requirement), null)
            }
            style={{ accentColor: "var(--accent)" }}
            className="size-5 cursor-pointer"
          />
          <span className="text-sm">
            {ticked ? COPY.trackerDone : COPY.trackerMarkDone}
          </span>
        </label>
      </section>
    );
  }

  const value = counts[requirement.id] ?? (ticked ? requirement.required : 0);
  const remaining = Math.max(0, requirement.required - value);
  const percent = Math.min(
    100,
    Math.floor((value / requirement.required) * 100),
  );
  const isCurrency = requirement.type === "currency";

  const step = isCurrency ? 1000 : 1;
  const format = (amount: number) =>
    isCurrency ? `$${amount.toLocaleString("en-US")}` : formatCount(amount);

  return (
    <section className="rounded-lg border border-line bg-surface p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="figure text-2xl font-bold">
          {ready ? format(value) : "—"}
          <span className="ml-1 text-sm font-normal text-muted">
            {fill(COPY.trackerOutOf, {
              required: format(requirement.required),
            })}
          </span>
        </p>
        <p
          className={cx(
            "shrink-0 text-sm tabular-nums",
            remaining === 0 ? "text-accent" : "text-muted",
          )}
        >
          {!ready
            ? ""
            : remaining === 0
              ? COPY.trackerMet
              : `${remaining === 1 ? "Falta" : "Faltan"} ${format(remaining)}`}
        </p>
      </div>

      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div
          className="h-full rounded-full bg-accent transition-[width]"
          style={{ width: `${ready ? percent : 0}%` }}
        />
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() =>
            setRequirementCount(requirement.id, Math.max(0, value - step))
          }
          disabled={value <= 0}
          aria-label={`Menos en ${requirementName(requirement)}`}
          className="row-tap w-11 rounded border border-line text-sm transition-colors hover:bg-surface-2 disabled:opacity-40"
        >
          <span aria-hidden="true">−</span>
        </button>

        <label className="min-w-0 flex-1">
          <span className="sr-only">
            {fill(COPY.trackerYourCount, {
              name: requirementName(requirement),
              required: formatCount(requirement.required),
            })}
          </span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={value}
            onChange={(event) =>
              setRequirementCount(requirement.id, Number(event.target.value))
            }
            className="w-full rounded border border-line bg-surface-2/40 px-2 py-1.5 text-center text-[16px] tabular-nums outline-none focus:border-accent/60"
          />
        </label>

        <button
          type="button"
          onClick={() => setRequirementCount(requirement.id, value + step)}
          aria-label={`Más en ${requirementName(requirement)}`}
          className="row-tap w-11 rounded border border-line text-sm transition-colors hover:bg-surface-2"
        >
          <span aria-hidden="true">+</span>
        </button>
      </div>

      {/* Unbounded above on purpose: a player can exceed what is required, and
          clamping would throw away a real number they entered. */}
      {value > requirement.required ? (
        <p className="mt-2 text-xs text-muted">
          Por encima de lo que pide este requisito. Igualmente cuenta como
          cumplido una sola vez.
        </p>
      ) : null}

      <p className="mt-2 text-xs text-muted/80">{COPY.trackerSavedHere}</p>
    </section>
  );
}
