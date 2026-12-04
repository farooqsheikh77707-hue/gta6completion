"use client";

import { useCallback, useEffect, useState } from "react";

import {
  VEHICLE_STORAGE_KEY,
  emptyVehicleProgress,
  parseVehicleProgress,
  serialiseVehicleProgress,
  setManyVehicles,
  toggleVehicle,
} from "@/lib/vehicle-progress";
import type { VehicleProgress } from "@/lib/vehicle-progress";

/**
 * Vehicle ticks, read from and written to this browser.
 *
 * Starts empty on the server and on the first client render, then loads from
 * storage in an effect. That ordering is not an accident: these pages are
 * statically rendered, so reading storage during render would make the markup
 * depend on the visitor and hydrate to a mismatch. `ready` tells the UI when
 * the real answer has arrived, so a checklist can avoid flashing every box
 * from unticked to ticked.
 *
 * Every read and write is wrapped. In a private window, with site data
 * blocked, or during a thumbnail capture, `localStorage` can be missing or
 * throw on access — and a checklist that cannot save is still a useful
 * checklist for one sitting, so it carries on with `canSave` false rather
 * than breaking.
 *
 * Writes are also broadcast within the tab. A vehicle page has one tick
 * button and the class page has 157 checkboxes plus a counter, and more than
 * one of these hooks can be mounted at once — the standout index has a
 * counter above a list, for instance. Without the broadcast, ticking a box
 * would update one of them and leave the other showing a stale number until
 * the next navigation. The `storage` event does not help here: browsers fire
 * it in *other* tabs, never the one that wrote. So both are listened for —
 * the custom event for this tab, `storage` for the others.
 */

const SYNC_EVENT = "gta6-vehicles-changed";

export type UseVehicleProgress = {
  progress: VehicleProgress;
  /** False until storage has been read, so the UI can hold off. */
  ready: boolean;
  /** False when this browser will not keep the ticks. */
  canSave: boolean;
  toggle: (key: string) => void;
  setMany: (keys: readonly string[], scanned: boolean) => void;
  clear: () => void;
};

function readStorage(): { progress: VehicleProgress; canSave: boolean } {
  try {
    const raw = window.localStorage.getItem(VEHICLE_STORAGE_KEY);
    return { progress: parseVehicleProgress(raw), canSave: true };
  } catch {
    return { progress: emptyVehicleProgress(), canSave: false };
  }
}

function writeStorage(progress: VehicleProgress): boolean {
  try {
    window.localStorage.setItem(
      VEHICLE_STORAGE_KEY,
      serialiseVehicleProgress(progress),
    );
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function useVehicleProgress(): UseVehicleProgress {
  const [progress, setProgress] = useState<VehicleProgress>(
    emptyVehicleProgress,
  );
  const [ready, setReady] = useState(false);
  const [canSave, setCanSave] = useState(true);

  /*
   * The read is deferred rather than run in the effect body.
   *
   * Setting state synchronously inside an effect triggers a cascading render,
   * which the lint rules reject and which ProgressProvider avoids the same
   * way — its storage read happens inside an async function with a
   * cancellation flag. `localStorage` is synchronous, so there is nothing to
   * await; the microtask is purely to get the write out of the effect body,
   * and the `cancelled` guard stops a state update after an unmount in
   * StrictMode's double-invoked effects.
   */
  useEffect(() => {
    let cancelled = false;

    void Promise.resolve().then(() => {
      if (cancelled) return;
      const loaded = readStorage();
      setProgress(loaded.progress);
      setCanSave(loaded.canSave);
      setReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const resync = () => {
      setProgress(readStorage().progress);
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== VEHICLE_STORAGE_KEY) return;
      resync();
    };

    window.addEventListener(SYNC_EVENT, resync);
    window.addEventListener("storage", onStorage);

    return () => {
      window.removeEventListener(SYNC_EVENT, resync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  /**
   * Saves as part of the same update rather than in an effect on `progress`.
   *
   * An effect would also fire for the initial load, writing back what was
   * just read — harmless here, but it also means a failed write could not be
   * reported against the action that caused it.
   */
  const commit = useCallback((next: VehicleProgress) => {
    setProgress(next);
    if (!writeStorage(next)) setCanSave(false);
  }, []);

  const toggle = useCallback((key: string) => {
    setProgress((current) => {
      const next = toggleVehicle(current, key);
      if (!writeStorage(next)) setCanSave(false);
      return next;
    });
  }, []);

  const setMany = useCallback((keys: readonly string[], scanned: boolean) => {
    setProgress((current) => {
      const next = setManyVehicles(current, keys, scanned);
      if (!writeStorage(next)) setCanSave(false);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    commit(emptyVehicleProgress());
  }, [commit]);

  return { progress, ready, canSave, toggle, setMany, clear };
}
