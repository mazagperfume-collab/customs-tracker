/* ============================================================
   التخزين على الجهاز (IndexedDB)
   ============================================================ */

const DB_NAME = 'takhlees';
const DB_VERSION = 1;
const STORE = 'files';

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
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(mode) {
  return open().then((db) => db.transaction(STORE, mode).objectStore(STORE));
}

function wrap(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function all() {
  const store = await tx('readonly');
  return wrap(store.getAll());
}

export async function put(item) {
  const store = await tx('readwrite');
  await wrap(store.put(item));
  return item;
}

export async function del(id) {
  const store = await tx('readwrite');
  return wrap(store.delete(id));
}

export async function clear() {
  const store = await tx('readwrite');
  return wrap(store.clear());
}

export async function bulkPut(items) {
  const store = await tx('readwrite');
  await Promise.all(items.map((i) => wrap(store.put(i))));
  return items.length;
}
