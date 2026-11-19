"use client";

import { useEffect } from "react";

import { track } from "@/lib/analytics";

/**
 * Fires share_viewed once. Deliberately the only client code on /share: it
 * holds no state and never touches storage, so a visitor's own progress is
 * safe even while they are looking at someone else's.
 */
export function ShareViewTracker({
  outcome,
}: {
  outcome: "ok" | "damaged";
}) {
  useEffect(() => {
    track("share_viewed", { outcome });
  }, [outcome]);

  return null;
}
