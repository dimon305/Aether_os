const DB_NAME = 'aether-os';
const DB_VERSION = 1;
export const STORES = ['files', 'notes', 'events', 'gallery', 'scripts', 'scores', 'kv', 'browser'];

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const store of STORES) {
        if (!db.objectStoreNames.contains(store)) {
          db.createObjectStore(store, { keyPath: 'id' });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

function runTransaction(storeName, mode, operation) {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const request = operation(store);
    tx.oncomplete = () => resolve(request ? request.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  }));
}

export function idbPut(storeName, record) {
  return runTransaction(storeName, 'readwrite', (store) => store.put(record));
}

export function idbGet(storeName, id) {
  return runTransaction(storeName, 'readonly', (store) => store.get(id));
}

export function idbDelete(storeName, id) {
  return runTransaction(storeName, 'readwrite', (store) => store.delete(id));
}

export function idbGetAll(storeName) {
  return runTransaction(storeName, 'readonly', (store) => store.getAll());
}

export function idbClear(storeName) {
  return runTransaction(storeName, 'readwrite', (store) => store.clear());
}

export function idbKeys(storeName) {
  return runTransaction(storeName, 'readonly', (store) => store.getAllKeys());
}

export async function storageEstimate() {
  if (navigator.storage && navigator.storage.estimate) {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    return { usage, quota };
  }
  return { usage: 0, quota: 0 };
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 Б';
  const units = ['Б', 'КБ', 'МБ', 'ГБ'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export const localStorageSafe = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
  remove(key) {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  }
};
