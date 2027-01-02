// @ts-check
// Zero-dependency IndexedDB Key-Value Store (`5etools-uni` -> `kv`)
// Dedicated IndexedDB namespace for Encounter Builder and Statgen.

/** @typedef {import("../types/uni.js").KvStoreHandle} KvStoreHandle */

const DB_NAME = "5etools-uni";
const STORE_NAME = "kv";

/** @type {Promise<KvStoreHandle> | null} */
let storePromise = null;

/** @returns {Promise<IDBDatabase>} */
function openIdb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IndexedDB open failed"));
  });
}

/** @returns {KvStoreHandle} */
function memoryFallback() {
  /** @type {Map<string, unknown>} */
  const mem = new Map();
  return {
    async getItem(key) {
      try {
        const raw = localStorage.getItem(`5etools-uni.kv.${key}`);
        if (raw != null) return JSON.parse(raw);
      } catch {}
      return mem.get(key) ?? null;
    },
    async setItem(key, value) {
      mem.set(key, value);
      try {
        localStorage.setItem(`5etools-uni.kv.${key}`, JSON.stringify(value));
      } catch {}
      return value;
    },
    async removeItem(key) {
      mem.delete(key);
      try {
        localStorage.removeItem(`5etools-uni.kv.${key}`);
      } catch {}
    },
  };
}

/** @returns {Promise<KvStoreHandle>} */
export function kvStore() {
  if (!storePromise) {
    storePromise = openIdb()
      .then(db => ({
        /** @param {string} key */
        getItem(key) {
          return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readonly");
            const r = tx.objectStore(STORE_NAME).get(key);
            r.onsuccess = () => resolve(r.result ?? null);
            r.onerror = () => reject(r.error);
          });
        },
        /**
         * @template T
         * @param {string} key
         * @param {T} value
         * @returns {Promise<T>}
         */
        setItem(key, value) {
          return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readwrite");
            const r = tx.objectStore(STORE_NAME).put(value, key);
            r.onsuccess = () => resolve(value);
            r.onerror = () => reject(r.error);
          });
        },
        /**
         * @param {string} key
         * @returns {Promise<void>}
         */
        removeItem(key) {
          return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readwrite");
            const r = tx.objectStore(STORE_NAME).delete(key);
            r.onsuccess = () => resolve(undefined);
            r.onerror = () => reject(r.error);
          });
        },
      }))
      .catch(() => memoryFallback());
  }
  return storePromise;
}
