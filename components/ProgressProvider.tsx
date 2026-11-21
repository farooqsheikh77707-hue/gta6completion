"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { track } from "@/lib/analytics";
import {
  backupBeforeReplace,
  detectIndexedDb,
  detectLocalStorage,
  loadFromStores,
  saveToStore,
} from "@/lib/progress-store";
import type { KeyValueStore } from "@/lib/progress-store";
import {
  activePlaythrough,
  applyImport,
  archivePlaythrough as archivePlaythroughIn,
  buildExport,
  countFor,
  createPlaythrough as createPlaythroughIn,
  createProgress,
  exportFilename,
  previewImport,
  renamePlaythrough as renamePlaythroughTo,
  resetPlaythrough as resetPlaythroughIn,
  switchPlaythrough as switchPlaythroughTo,
  setChecked as setCheckedId,
  setCount,
  setLastCategory,
  setLastSeenContentVersion,
  setRequirementAmount,
  toggleChecked,
  updateSettings,
} from "@/lib/progress";
import type { ImportMode, ImportPreview } from "@/lib/progress";
import type {
  Playthrough,
  Progress,
  ProgressExport,
  ProgressSettings,
} from "@/lib/types";

const UNDO_WINDOW_MS = 5000;

export type UndoState = {
  id: string;
  label: string;
  /** What the item became, so the toast can say "Checked" or "Unchecked". */
  nowChecked: boolean;
  /** Set for quantity requirements, so undo restores the count too. */
  target: number | null;
};

export type ImportCandidate = {
  data: ProgressExport;
  preview: ImportPreview;
};

export type ShareLinkState =
  | { status: "idle" }
  | { status: "building" }
  | { status: "ready"; url: string; omittedCount: number }
  | { status: "too-large"; chars: number }
  | { status: "nothing-to-share" };

type ProgressContextValue = {
  /** False until storage has been read, so the server and client first paint match. */
  ready: boolean;
  checked: ReadonlySet<string>;
  settings: ProgressSettings;
  /** False when saves will not stick; the UI shows a quiet banner. */
  canPersist: boolean;
  checkedCount: number;
  toggle: (id: string, label: string, target?: number | null) => void;
  isChecked: (id: string) => boolean;
  uncheck: (id: string) => void;
  /** Partial progress on a quantity requirement. */
  countOf: (id: string, target: number | null) => number;
  setItemCount: (id: string, value: number, target: number) => void;
  /** Raw amounts, for the 100% requirements checklist. */
  counts: Readonly<Record<string, number>>;
  /**
   * Set a requirement's amount. Unbounded above, because a requirement's total
   * available is often unknown and a player may exceed what is required.
   */
  setRequirementCount: (id: string, value: number) => void;
  setSetting: (patch: Partial<ProgressSettings>) => void;
  noteCategory: (groupId: string) => void;
  reset: () => void;
  exportNow: (contentVersion: number) => void;
  readImportFile: (
    text: string,
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  importCandidate: ImportCandidate | null;
  cancelImport: () => void;
  commitImport: (mode: ImportMode) => void;
  undo: UndoState | null;
  undoLast: () => void;
  dismissUndo: () => void;
  /** Newly added / newly verified item counts since the last visit. */
  lastSeenContentVersion: number;
  markContentSeen: () => void;
  lastCategory: string | null;
  /** Every playthrough, including archived ones. Always at least one. */
  playthroughs: Playthrough[];
  activePlaythroughId: string;
  /** Returns the new playthrough's id, so the caller can focus it. */
  addPlaythrough: (name?: string) => string;
  switchTo: (id: string) => void;
  rename: (id: string, name: string) => void;
  /** Archive never deletes, and never archives the last live playthrough. */
  setArchived: (id: string, archived: boolean) => void;
  /** Clears one playthrough's progress, keeping it and its name. */
  resetOne: (id: string) => void;
  shareLink: ShareLinkState;
  createShareLink: () => Promise<void>;
  resetShareLink: () => void;
};

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function useProgress(): ProgressContextValue {
  const context = useContext(ProgressContext);
  if (!context) {
    throw new Error("useProgress must be used inside <ProgressProvider>");
  }
  return context;
}

export function ProgressProvider({
  contentVersion,
  registry,
  children,
}: {
  contentVersion: number;
  /**
   * Append-only id order, passed from the server so share links encode against
   * exactly the registry this deploy serves (including fixtures in dev).
   */
  registry: string[];
  children: React.ReactNode;
}) {
  // First render must not touch storage: the server renders the same empty
  // state, so hydration matches and nothing shifts on screen.
  const [progress, setProgress] = useState<Progress>(() =>
    createProgress(contentVersion),
  );
  const [ready, setReady] = useState(false);
  const [canPersist, setCanPersist] = useState(true);
  const [undo, setUndo] = useState<UndoState | null>(null);
  const [importCandidate, setImportCandidate] =
    useState<ImportCandidate | null>(null);
  const [shareLink, setShareLink] = useState<ShareLinkState>({
    status: "idle",
  });

  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveFailedReported = useRef(false);
  /** The active backend: IndexedDB where available, localStorage otherwise. */
  const storeRef = useRef<KeyValueStore | null>(null);
  /** Kept separately so a Replace backup always lands somewhere durable. */
  const fallbackRef = useRef<KeyValueStore | null>(null);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const [primary, fallback] = [
        await detectIndexedDb(),
        detectLocalStorage(),
      ];
      storeRef.current = primary ?? fallback;
      fallbackRef.current = fallback;

      const result = await loadFromStores(contentVersion, primary, fallback);
      if (cancelled) return;

      setProgress(result.progress);
      setCanPersist(result.canPersist);
      setReady(true);

      track("tracker_opened", { backend: result.backend });
      const restored = activePlaythrough(result.progress).checked.length;
      if (restored > 0) {
        track("returning_visitor", { checked: restored });
      }
      if (result.migrated) track("progress_imported", { mode: "migrated" });
      if (!result.canPersist) track("save_failed", { reason: "unavailable" });
    })();

    return () => {
      cancelled = true;
    };
  }, [contentVersion]);

  /** Every mutation goes through here, so nothing can change state without saving. */
  const commit = useCallback(
    (next: Progress) => {
      // The UI updates immediately; the write settles behind it.
      setProgress(next);

      void saveToStore(storeRef.current, next).then((result) => {
        if (result.ok) {
          saveFailedReported.current = false;
          setCanPersist(true);
          return;
        }

        setCanPersist(false);
        if (!saveFailedReported.current) {
          saveFailedReported.current = true;
          track("save_failed", { reason: result.error ?? "unknown" });
        }
      });
    },
    [],
  );

  useEffect(
    () => () => {
      if (undoTimer.current) clearTimeout(undoTimer.current);
    },
    [],
  );

  const armUndo = useCallback((state: UndoState) => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo(state);
    undoTimer.current = setTimeout(() => setUndo(null), UNDO_WINDOW_MS);
  }, []);

  /**
   * Everything below reads the active playthrough. Progress belongs to a
   * playthrough, not to the browser, so there is no "current progress"
   * independent of which run you are in.
   */
  const active = useMemo(() => activePlaythrough(progress), [progress]);

  const checkedSet = useMemo<ReadonlySet<string>>(
    () => new Set(active.checked),
    [active.checked],
  );

  const toggle = useCallback(
    (id: string, label: string, target: number | null = null) => {
      const result = toggleChecked(progress, id, target);
      commit(result.progress);
      armUndo({ id, label, nowChecked: result.nowChecked, target });
      track(result.nowChecked ? "item_checked" : "item_unchecked");
    },
    [armUndo, commit, progress],
  );

  const countOf = useCallback(
    (id: string, target: number | null) => countFor(progress, id, target),
    [progress],
  );

  const setItemCount = useCallback(
    (id: string, value: number, target: number) => {
      const before = countFor(progress, id, target);
      const next = setCount(progress, id, value, target);
      commit(next);

      // Only report crossing the finish line, not every increment.
      const after = countFor(next, id, target);
      if (before < target && after >= target) track("item_checked");
      else if (before >= target && after < target) track("item_unchecked");
    },
    [commit, progress],
  );

  const uncheck = useCallback(
    (id: string) => {
      commit(setCheckedId(progress, id, false));
      track("item_unchecked");
    },
    [commit, progress],
  );

  const setRequirementCount = useCallback(
    (id: string, value: number) => {
      commit(setRequirementAmount(progress, id, value));
    },
    [commit, progress],
  );

  const undoLast = useCallback(() => {
    if (!undo) return;
    commit(setCheckedId(progress, undo.id, !undo.nowChecked, undo.target));
    setUndo(null);
    if (undoTimer.current) clearTimeout(undoTimer.current);
  }, [commit, progress, undo]);

  const setSetting = useCallback(
    (patch: Partial<ProgressSettings>) => {
      commit(updateSettings(progress, patch));
    },
    [commit, progress],
  );

  const noteCategory = useCallback(
    (groupId: string) => {
      const next = setLastCategory(progress, groupId);
      if (next !== progress) commit(next);
    },
    [commit, progress],
  );

  const reset = useCallback(() => {
    const fresh = createProgress(contentVersion);
    // Keep the user's display preferences; only the checklist is cleared.
    const next: Progress = { ...fresh, settings: progress.settings };

    void (async () => {
      // A reset is destructive too, so it gets the same safety net.
      await backupBeforeReplace(
        storeRef.current ?? fallbackRef.current,
        progress,
      );
      commit(next);
    })();
  }, [commit, contentVersion, progress]);

  const exportNow = useCallback(
    (version: number) => {
      const file = buildExport(progress, version);
      const blob = new Blob([JSON.stringify(file, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);

      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = exportFilename();
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);

      track("progress_exported", {
        checked: activePlaythrough(progress).checked.length,
      });
    },
    [progress],
  );

  const readImportFile = useCallback(
    async (text: string) => {
      // Loaded on demand so Zod stays out of the critical-path bundle.
      const { parseImportFile } = await import("@/lib/progress-import");

      const parsed = parseImportFile(text);
      if (!parsed.ok) return { ok: false as const, message: parsed.message };

      setImportCandidate({
        data: parsed.data,
        preview: previewImport(parsed.data, progress),
      });
      return { ok: true as const };
    },
    [progress],
  );

  const commitImport = useCallback(
    (mode: ImportMode) => {
      if (!importCandidate) return;

      void (async () => {
        // Replace is the one action that can destroy progress, so the state it
        // overwrites is copied aside first, automatically.
        if (mode === "replace") {
          await backupBeforeReplace(
            storeRef.current ?? fallbackRef.current,
            progress,
          );
        }
        commit(applyImport(importCandidate.data, progress, mode));
        setImportCandidate(null);
        track("progress_imported", { mode });
      })();
    },
    [commit, importCandidate, progress],
  );

  /**
   * Playthrough actions. All of them go through `commit`, so a switch or a
   * rename is saved the same way a tick is — nothing here is in-memory only.
   */
  const addPlaythrough = useCallback(
    (name?: string) => {
      const created = createPlaythroughIn(progress, name);
      commit(created.progress);
      track("playthrough_created", { total: created.progress.playthroughs.length });
      return created.id;
    },
    [commit, progress],
  );

  const switchTo = useCallback(
    (id: string) => {
      const next = switchPlaythroughTo(progress, id);
      if (next !== progress) commit(next);
    },
    [commit, progress],
  );

  const rename = useCallback(
    (id: string, name: string) => {
      const next = renamePlaythroughTo(progress, id, name);
      if (next !== progress) commit(next);
    },
    [commit, progress],
  );

  const setArchived = useCallback(
    (id: string, archived: boolean) => {
      const next = archivePlaythroughIn(progress, id, archived);
      if (next !== progress) commit(next);
    },
    [commit, progress],
  );

  const resetOne = useCallback(
    (id: string) => {
      // Destructive, so it gets the same safety net as Reset and Replace.
      void (async () => {
        await backupBeforeReplace(
          storeRef.current ?? fallbackRef.current,
          progress,
        );
        commit(resetPlaythroughIn(progress, id));
      })();
    },
    [commit, progress],
  );

  const markContentSeen = useCallback(() => {
    const next = setLastSeenContentVersion(progress, contentVersion);
    if (next !== progress) commit(next);
  }, [commit, contentVersion, progress]);

  const createShareLink = useCallback(async () => {
    if (active.checked.length === 0) {
      setShareLink({ status: "nothing-to-share" });
      return;
    }

    setShareLink({ status: "building" });

    // pako is loaded on demand, so it never lands in the bundle that every
    // checklist page downloads.
    const { buildSharePath, encodeSharePayload } = await import("@/lib/share");

    // A share link carries one playthrough's progress, never a blend of
    // several. The playthrough id itself is local and is not transmitted.
    const encoded = encodeSharePayload(active.checked, registry);
    if (!encoded.ok) {
      setShareLink({ status: "too-large", chars: encoded.chars });
      track("share_created", { outcome: "too-large" });
      return;
    }

    if (encoded.encodedCount === 0) {
      setShareLink({ status: "nothing-to-share" });
      return;
    }

    setShareLink({
      status: "ready",
      url: `${window.location.origin}${buildSharePath(encoded.payload)}`,
      omittedCount: encoded.omittedCount,
    });
    track("share_created", {
      outcome: "ok",
      items: encoded.encodedCount,
      chars: encoded.payload.length,
    });
  }, [active.checked, registry]);

  const value = useMemo<ProgressContextValue>(
    () => ({
      ready,
      checked: checkedSet,
      settings: progress.settings,
      canPersist,
      checkedCount: checkedSet.size,
      toggle,
      isChecked: (id: string) => checkedSet.has(id),
      uncheck,
      countOf,
      setItemCount,
      counts: active.counts,
      setRequirementCount,
      setSetting,
      noteCategory,
      reset,
      exportNow,
      readImportFile,
      importCandidate,
      cancelImport: () => setImportCandidate(null),
      commitImport,
      undo,
      undoLast,
      dismissUndo: () => setUndo(null),
      lastSeenContentVersion: progress.lastSeenContentVersion,
      markContentSeen,
      lastCategory: active.lastCategory,
      playthroughs: progress.playthroughs,
      activePlaythroughId: active.id,
      addPlaythrough,
      switchTo,
      rename,
      setArchived,
      resetOne,
      shareLink,
      createShareLink,
      resetShareLink: () => setShareLink({ status: "idle" }),
    }),
    [
      canPersist,
      checkedSet,
      commitImport,
      countOf,
      createShareLink,
      exportNow,
      setItemCount,
      importCandidate,
      markContentSeen,
      noteCategory,
      active,
      progress.playthroughs,
      addPlaythrough,
      switchTo,
      rename,
      setArchived,
      resetOne,
      setRequirementCount,
      progress.lastSeenContentVersion,
      progress.settings,
      ready,
      readImportFile,
      reset,
      setSetting,
      shareLink,
      toggle,
      uncheck,
      undo,
      undoLast,
    ],
  );

  return (
    <ProgressContext.Provider value={value}>
      {children}
    </ProgressContext.Provider>
  );
}
