/* ============================================================
   التخزين على الجهاز (IndexedDB) — ملفات + ضمانات
   ============================================================ */

const DB_NAME = 'takhlees';
const DB_VERSION = 4;
export const STORES = ['files', 'guarantees', 'settlements', 'attachments'];

let dbPromise = null;

export function isSupported() {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch (e) {
    return false;
  }
}

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(storeName, mode) {
  return open().then((db) => db.transaction(storeName, mode).objectStore(storeName));
}

function wrap(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function all(storeName = 'files') {
  const store = await tx(storeName, 'readonly');
  return wrap(store.getAll());
}

export async function put(item, storeName = 'files') {
  const store = await tx(storeName, 'readwrite');
  await wrap(store.put(item));
  return item;
}

export async function del(id, storeName = 'files') {
  const store = await tx(storeName, 'readwrite');
  return wrap(store.delete(id));
}

export async function clear(storeName = 'files') {
  const store = await tx(storeName, 'readwrite');
  return wrap(store.clear());
}

export async function bulkPut(items, storeName = 'files') {
  const store = await tx(storeName, 'readwrite');
  await Promise.all(items.map((i) => wrap(store.put(i))));
  return items.length;
}
