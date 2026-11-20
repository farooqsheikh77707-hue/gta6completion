import {
  BACKUP_KEY,
  createProgress,
  parseStoredProgress,
  STORAGE_KEY,
} from "./progress";
import type { Progress } from "./types";

/**
 * Where guest progress lives.
 *
 * IndexedDB is the primary store; localStorage is the fallback and the place
 * everything used to live. On first load the localStorage record is copied
 * across and then DELIBERATELY LEFT IN PLACE: migrating must not be able to
 * lose anything, so the old copy stays as a safety net until the user clears
 * it themselves.
 */

export const IDB_NAME = "gta6-tracker";
export const IDB_STORE = "progress";
/** Key used inside whichever store is active. */
export const CURRENT_KEY = STORAGE_KEY;
/** Automatic backup taken before a destructive import. */
export const REPLACE_BACKUP_KEY = "gta6-progress-replaced";

export type Backend = "indexeddb" | "localstorage" | "none";

/** The small surface both backends provide. */
export type KeyValueStore = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
};

/* -------------------------------------------------------------------------- */
/* Backends                                                                   */
/* -------------------------------------------------------------------------- */

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(IDB_STORE)) {
        request.result.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("indexeddb blocked"));
  });
}

function runTransaction<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(IDB_STORE, mode);
        const request = action(transaction.objectStore(IDB_STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        transaction.oncomplete = () => db.close();
      }),
  );
}

export function indexedDbStore(): KeyValueStore {
  return {
    async get(key) {
      const value = await runTransaction<unknown>("readonly", (store) =>
        store.get(key),
      );
      return typeof value === "string" ? value : null;
    },
    async set(key, value) {
      await runTransaction("readwrite", (store) => store.put(value, key));
    },
    async remove(key) {
      await runTransaction("readwrite", (store) => store.delete(key));
    },
  };
}

export function localStorageStore(storage: Storage): KeyValueStore {
  return {
    async get(key) {
      return storage.getItem(key);
    },
    async set(key, value) {
      storage.setItem(key, value);
    },
    async remove(key) {
      storage.removeItem(key);
    },
  };
}

/** IndexedDB exists and actually works, which it does not in some private modes. */
export async function detectIndexedDb(): Promise<KeyValueStore | null> {
  try {
    if (typeof indexedDB === "undefined") return null;
    const store = indexedDbStore();
    await store.get("__probe__");
    return store;
  } catch {
    return null;
  }
}

export function detectLocalStorage(): KeyValueStore | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return localStorageStore(window.localStorage);
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* Load, migrate, save                                                        */
/* -------------------------------------------------------------------------- */

export type StoreLoadResult = {
  progress: Progress;
  backend: Backend;
  /** Whether a localStorage record was copied into IndexedDB on this load. */
  migrated: boolean;
  /** Stored data existed but could not be read; the raw string was kept. */
  recovered: boolean;
  canPersist: boolean;
};

/**
 * Read progress, preferring IndexedDB and migrating a localStorage record into
 * it exactly once. Pure in its inputs so it can be tested with fake stores.
 */
export async function loadFromStores(
  contentVersion: number,
  primary: KeyValueStore | null,
  fallback: KeyValueStore | null,
): Promise<StoreLoadResult> {
  const fresh = () => createProgress(contentVersion);

  if (!primary && !fallback) {
    return {
      progress: fresh(),
      backend: "none",
      migrated: false,
      recovered: false,
      canPersist: false,
    };
  }

  const backend: Backend = primary ? "indexeddb" : "localstorage";
  const active = primary ?? (fallback as KeyValueStore);

  // 1. Whatever the primary store already holds wins.
  const own = await readSafely(active, CURRENT_KEY);
  if (own !== null) {
    const parsed = parseStoredProgress(own);
    if (parsed.ok) {
      return {
        progress: parsed.progress,
        backend,
        migrated: false,
        recovered: false,
        canPersist: true,
      };
    }
    await backupUnreadable(active, own);
    return {
      progress: fresh(),
      backend,
      migrated: false,
      recovered: true,
      canPersist: true,
    };
  }

  // 2. Nothing there yet. Adopt the older localStorage record if one exists.
  if (primary && fallback) {
    const legacy = await readSafely(fallback, CURRENT_KEY);
    if (legacy !== null) {
      const parsed = parseStoredProgress(legacy);
      if (parsed.ok) {
        // Copy across, and leave the original where it is.
        await writeSafely(primary, CURRENT_KEY, JSON.stringify(parsed.progress));
        return {
          progress: parsed.progress,
          backend,
          migrated: true,
          recovered: false,
          canPersist: true,
        };
      }
      await backupUnreadable(fallback, legacy);
      return {
        progress: fresh(),
        backend,
        migrated: false,
        recovered: true,
        canPersist: true,
      };
    }
  }

  return {
    progress: fresh(),
    backend,
    migrated: false,
    recovered: false,
    canPersist: true,
  };
}

export async function saveToStore(
  store: KeyValueStore | null,
  progress: Progress,
): Promise<{ ok: boolean; error?: string }> {
  if (!store) return { ok: false, error: "storage-unavailable" };
  try {
    await store.set(CURRENT_KEY, JSON.stringify(progress));
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.name : "write-failed",
    };
  }
}

/**
 * Taken automatically before a Replace import, so the thing it overwrites is
 * always recoverable even though the action itself is not undoable.
 */
export async function backupBeforeReplace(
  store: KeyValueStore | null,
  progress: Progress,
): Promise<boolean> {
  if (!store) return false;
  try {
    await store.set(REPLACE_BACKUP_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export async function readReplaceBackup(
  store: KeyValueStore | null,
): Promise<Progress | null> {
  if (!store) return null;
  const raw = await readSafely(store, REPLACE_BACKUP_KEY);
  if (raw === null) return null;
  const parsed = parseStoredProgress(raw);
  return parsed.ok ? parsed.progress : null;
}

async function readSafely(
  store: KeyValueStore,
  key: string,
): Promise<string | null> {
  try {
    return await store.get(key);
  } catch {
    return null;
  }
}

async function writeSafely(
  store: KeyValueStore,
  key: string,
  value: string,
): Promise<void> {
  try {
    await store.set(key, value);
  } catch {
    // A failed copy is not fatal: the original record is still where it was.
  }
}

async function backupUnreadable(
  store: KeyValueStore,
  raw: string,
): Promise<void> {
  try {
    await store.set(BACKUP_KEY, raw);
  } catch {
    // Best effort, exactly as in the localStorage path.
  }
}
