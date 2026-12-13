"use client";

import Link from "next/link";

import { useProgress } from "@/components/ProgressProvider";
import type { ItemBrief, VersionChanges } from "@/lib/content-core";

/**
 * "What's new since your last visit".
 *
 * Compares the content version the visitor last saw with the versions in the
 * change list, and splits the result into newly added and newly verified.
 * Nothing shows on a first visit, because a fresh record is created already
 * marked as having seen the current version.
 */
export function WhatsNew({
  changes,
  contentVersion,
}: {
  changes: VersionChanges[];
  contentVersion: number;
}) {
  const { ready, lastSeenContentVersion, markContentSeen, settings } =
    useProgress();

  if (!ready || lastSeenContentVersion >= contentVersion) return null;

  const unseen = changes.filter(
    (change) => change.contentVersion > lastSeenContentVersion,
  );
  if (unseen.length === 0) return null;

  const added = unseen.flatMap((change) => change.added);
  const verified = unseen.flatMap((change) => change.verified);
  if (added.length === 0 && verified.length === 0) return null;

  return (
    <section className="mb-4 rounded-lg border border-accent/40 bg-accent/5 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">Desde tu última visita</h2>
        <button
          type="button"
          onClick={markContentSeen}
          className="row-tap rounded border border-line px-2.5 text-xs text-muted transition-colors hover:text-ink"
        >
          Marcar como leído
        </button>
      </div>

      {added.length > 0 ? (
        <ItemGroup
          heading={`${added.length} ${added.length === 1 ? "recién añadido" : "recién añadidos"}`}
          items={added}
          spoilersOn={settings.spoilers}
        />
      ) : null}

      {verified.length > 0 ? (
        <ItemGroup
          heading={`${verified.length} ${verified.length === 1 ? "recién confirmado" : "recién confirmados"}`}
          items={verified}
          spoilersOn={settings.spoilers}
        />
      ) : null}
    </section>
  );
}

function ItemGroup({
  heading,
  items,
  spoilersOn,
}: {
  heading: string;
  items: ItemBrief[];
  spoilersOn: boolean;
}) {
  const shown = items.slice(0, 8);

  return (
    <div className="mt-2">
      <h3 className="text-xs font-medium text-muted uppercase">{heading}</h3>
      <ul className="mt-1 space-y-0.5 text-sm">
        {shown.map((item) => (
          <li key={`${heading}-${item.id}`} className="truncate">
            <Link href={item.href} className="hover:text-accent">
              {/* A spoiler name stays hidden here too. */}
              <span className={spoilersOn && item.spoiler ? "italic" : ""}>
                {spoilersOn && item.spoiler ? item.placeholder : item.name}
              </span>
              <span className="text-muted"> · {item.groupName}</span>
            </Link>
          </li>
        ))}
      </ul>

      {items.length > shown.length ? (
        <p className="mt-1 text-xs text-muted">
          y {items.length - shown.length} más
        </p>
      ) : null}
    </div>
  );
}
