export type DraftNamespace = 'service_intake' | 'pos_cart' | 'device_intake';

export interface OfflineDraftRecord<T = unknown> {
  key: string;
  namespace: DraftNamespace;
  ownerId: string;
  payload: T;
  updatedAt: string;
}

export type SyncOperationType = 'service_intake' | 'pos_sale';
export type SyncItemStatus = 'pending' | 'syncing' | 'synced' | 'conflict' | 'failed';

export interface SyncQueueItem<T = unknown> {
  id: string;
  idempotencyKey: string;
  operation: SyncOperationType;
  ownerId: string;
  summary: string;
  payload: T;
  stockSnapshot?: Array<{ productId: string; expectedMinStock: number }>;
  status: SyncItemStatus;
  retryCount: number;
  maxRetries: number;
  lastError?: string;
  conflictDetails?: string;
  createdAt: string;
  lastAttemptAt?: string;
}

const DB_NAME = 'smarttech_offline_db';
const DB_VERSION = 1;
const STORE_DRAFTS = 'drafts';
const STORE_SYNC_QUEUE = 'sync_queue';
const FALLBACK_PREFIX = 'smarttech_idb_fallback_v1_';

function isIndexedDbAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function readFallbackMap<T>(storeName: string): Record<string, T> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`${FALLBACK_PREFIX}${storeName}`);
    return raw ? (JSON.parse(raw) as Record<string, T>) : {};
  } catch {
    return {};
  }
}

function writeFallbackMap<T>(storeName: string, map: Record<string, T>): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(`${FALLBACK_PREFIX}${storeName}`, JSON.stringify(map));
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DRAFTS)) {
        db.createObjectStore(STORE_DRAFTS, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_SYNC_QUEUE)) {
        db.createObjectStore(STORE_SYNC_QUEUE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut<T>(storeName: string, keyValue: string, record: T): Promise<void> {
  if (!isIndexedDbAvailable()) {
    const map = readFallbackMap<T>(storeName);
    map[keyValue] = record;
    writeFallbackMap(storeName, map);
    return;
  }

  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    const map = readFallbackMap<T>(storeName);
    map[keyValue] = record;
    writeFallbackMap(storeName, map);
  }
}

async function idbGet<T>(storeName: string, keyValue: string): Promise<T | null> {
  if (!isIndexedDbAvailable()) {
    const map = readFallbackMap<T>(storeName);
    return map[keyValue] ?? null;
  }

  try {
    const db = await openOfflineDb();
    const res = await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(keyValue);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return res;
  } catch {
    const map = readFallbackMap<T>(storeName);
    return map[keyValue] ?? null;
  }
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  if (!isIndexedDbAvailable()) {
    return Object.values(readFallbackMap<T>(storeName));
  }

  try {
    const db = await openOfflineDb();
    const res = await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return res;
  } catch {
    return Object.values(readFallbackMap<T>(storeName));
  }
}

async function idbDelete(storeName: string, keyValue: string): Promise<void> {
  if (!isIndexedDbAvailable()) {
    const map = readFallbackMap<unknown>(storeName);
    delete map[keyValue];
    writeFallbackMap(storeName, map);
    return;
  }

  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(keyValue);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    const map = readFallbackMap<unknown>(storeName);
    delete map[keyValue];
    writeFallbackMap(storeName, map);
  }
}

export const offlineDb = {
  async saveDraft<T>(
    namespace: DraftNamespace,
    ownerId: string,
    payload: T
  ): Promise<OfflineDraftRecord<T>> {
    const key = `${namespace}:${ownerId}`;
    const record: OfflineDraftRecord<T> = {
      key,
      namespace,
      ownerId,
      payload,
      updatedAt: new Date().toISOString(),
    };
    await idbPut(STORE_DRAFTS, key, record);
    return record;
  },

  async loadDraft<T>(
    namespace: DraftNamespace,
    ownerId: string
  ): Promise<OfflineDraftRecord<T> | null> {
    return idbGet<OfflineDraftRecord<T>>(STORE_DRAFTS, `${namespace}:${ownerId}`);
  },

  async deleteDraft(namespace: DraftNamespace, ownerId: string): Promise<void> {
    await idbDelete(STORE_DRAFTS, `${namespace}:${ownerId}`);
  },

  async listDrafts(ownerId?: string): Promise<OfflineDraftRecord[]> {
    const all = await idbGetAll<OfflineDraftRecord>(STORE_DRAFTS);
    return ownerId ? all.filter((d) => d.ownerId === ownerId) : all;
  },

  async clearDraftsForOwner(ownerId: string): Promise<void> {
    const all = await this.listDrafts(ownerId);
    for (const d of all) {
      await idbDelete(STORE_DRAFTS, d.key);
    }
  },

  async putSyncItem<T>(item: SyncQueueItem<T>): Promise<void> {
    await idbPut(STORE_SYNC_QUEUE, item.id, item);
  },

  async listSyncItems(): Promise<SyncQueueItem[]> {
    const items = await idbGetAll<SyncQueueItem>(STORE_SYNC_QUEUE);
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async deleteSyncItem(id: string): Promise<void> {
    await idbDelete(STORE_SYNC_QUEUE, id);
  },
};
