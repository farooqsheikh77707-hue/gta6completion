"use client";

import { useCallback, useEffect, useState } from "react";

import {
  CARD_STORAGE_KEY,
  emptyCardProgress,
  parseCardProgress,
  serialiseCardProgress,
  setManyCards,
  toggleCard,
} from "@/lib/card-progress";
import type { CardProgress } from "@/lib/card-progress";

/**
 * Card ticks, read from and written to this browser.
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
 */
export type UseCardProgress = {
  progress: CardProgress;
  /** False until storage has been read, so the UI can hold off. */
  ready: boolean;
  /** False when this browser will not keep the ticks. */
  canSave: boolean;
  toggle: (key: string) => void;
  setMany: (keys: readonly string[], found: boolean) => void;
  clear: () => void;
};

function readStorage(): { progress: CardProgress; canSave: boolean } {
  try {
    const raw = window.localStorage.getItem(CARD_STORAGE_KEY);
    return { progress: parseCardProgress(raw), canSave: true };
  } catch {
    return { progress: emptyCardProgress(), canSave: false };
  }
}

function writeStorage(progress: CardProgress): boolean {
  try {
    window.localStorage.setItem(
      CARD_STORAGE_KEY,
      serialiseCardProgress(progress),
    );
    return true;
  } catch {
    return false;
  }
}

export function useCardProgress(): UseCardProgress {
  const [progress, setProgress] = useState<CardProgress>(emptyCardProgress);
  const [ready, setReady] = useState(false);
  const [canSave, setCanSave] = useState(true);

  /*
   * The read is deferred rather than run in the effect body.
   *
   * Setting state synchronously inside an effect triggers a cascading render,
   * which the lint rules reject and which ProgressProvider avoids the same way
   * — its storage read happens inside an async function with a cancellation
   * flag. `localStorage` is synchronous, so there is nothing to await; the
   * microtask is purely to get the write out of the effect body, and the
   * `cancelled` guard stops a state update after an unmount in StrictMode's
   * double-invoked effects.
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

  /**
   * Saves as part of the same update rather than in an effect on `progress`.
   *
   * An effect would also fire for the initial load, writing back what was just
   * read — harmless here, but it also means a failed write could not be
   * reported against the action that caused it.
   */
  const commit = useCallback((next: CardProgress) => {
    setProgress(next);
    if (!writeStorage(next)) setCanSave(false);
  }, []);

  const toggle = useCallback(
    (key: string) => {
      setProgress((current) => {
        const next = toggleCard(current, key);
        if (!writeStorage(next)) setCanSave(false);
        return next;
      });
    },
    [],
  );

  const setMany = useCallback(
    (keys: readonly string[], found: boolean) => {
      setProgress((current) => {
        const next = setManyCards(current, keys, found);
        if (!writeStorage(next)) setCanSave(false);
        return next;
      });
    },
    [],
  );

  const clear = useCallback(() => {
    commit(emptyCardProgress());
  }, [commit]);

  return { progress, ready, canSave, toggle, setMany, clear };
}
