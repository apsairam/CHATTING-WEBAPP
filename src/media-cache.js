/*
 * Photos and voice notes are cached in IndexedDB so they are available
 * instantly on the next visit. Firebase only needs to send each one once.
 *
 * The in-memory Map is the first layer: once a room has rendered a photo,
 * opening it again in the same visit is instant.
 */
const DB_NAME = "deux-au-lac-cache-v1";
const DB_VERSION = 1;
const STORE = "media";
const FALLBACK_PREFIX = "deux-au-lac-media-";
const MEMORIES_KEY = "deux-au-lac-memories-v1";

const memory = new Map();
let dbPromise = null;
let warmed = false;

function announce(id) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("deux:media-updated", { detail: { id } }));
}

function openDb() {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    let request;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (error) {
      console.warn("[Deux au Lac] IndexedDB is unavailable.", error);
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      console.warn("[Deux au Lac] IndexedDB could not open.", request.error);
      resolve(null);
    };
  });
  return dbPromise;
}

function requestAsPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function fallbackKey(id) {
  return `${FALLBACK_PREFIX}${id}`;
}

function writeFallback(id, record) {
  try {
    localStorage.setItem(fallbackKey(id), JSON.stringify(record));
  } catch {
    // localStorage is only a safety net. The in-memory copy still works.
  }
}

function readFallback(id) {
  try {
    const raw = localStorage.getItem(fallbackKey(id));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function removeFallback(id) {
  try {
    localStorage.removeItem(fallbackKey(id));
  } catch {
    // Ignore.
  }
}

export async function putMedia(id, dataUrl, meta = {}) {
  if (!id || typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) return null;
  const record = {
    dataUrl,
    kind: meta.kind || "photo",
    updatedAt: Number(meta.updatedAt) || Date.now(),
  };
  memory.set(id, record);

  const db = await openDb();
  if (db) {
    try {
      const store = db.transaction(STORE, "readwrite").objectStore(STORE);
      await requestAsPromise(store.put(record, id));
    } catch (error) {
      console.warn("[Deux au Lac] Media could not be cached in IndexedDB.", error);
      writeFallback(id, record);
    }
  } else {
    writeFallback(id, record);
  }

  announce(id);
  return record;
}

export async function getMediaRecord(id) {
  if (!id) return null;
  if (memory.has(id)) return memory.get(id);

  const db = await openDb();
  if (db) {
    try {
      const store = db.transaction(STORE, "readonly").objectStore(STORE);
      const record = await requestAsPromise(store.get(id));
      if (record?.dataUrl) {
        memory.set(id, record);
        return record;
      }
    } catch (error) {
      console.warn("[Deux au Lac] Media could not be read from IndexedDB.", error);
    }
  }

  const fallback = readFallback(id);
  if (fallback?.dataUrl) {
    memory.set(id, fallback);
    return fallback;
  }
  return null;
}

export function getMedia(id) {
  return memory.get(id)?.dataUrl || null;
}

export function hasMedia(id) {
  return memory.has(id);
}

export async function deleteMedia(id) {
  if (!id) return;
  memory.delete(id);
  removeFallback(id);
  const db = await openDb();
  if (db) {
    try {
      const store = db.transaction(STORE, "readwrite").objectStore(STORE);
      await requestAsPromise(store.delete(id));
    } catch (error) {
      console.warn("[Deux au Lac] Media could not be removed from IndexedDB.", error);
    }
  }
  announce(id);
}

export async function warmMediaCache() {
  if (warmed) return memory.size;
  warmed = true;
  const db = await openDb();
  if (!db) return 0;
  try {
    const store = db.transaction(STORE, "readonly").objectStore(STORE);
    const records = await requestAsPromise(store.getAll());
    const keys = await requestAsPromise(store.getAllKeys());
    keys.forEach((key, index) => {
      const record = records[index];
      if (record?.dataUrl) memory.set(String(key), record);
    });
  } catch (error) {
    console.warn("[Deux au Lac] Media cache could not be warmed.", error);
  }
  return memory.size;
}

/**
 * Older versions saved full base64 photos inside the memories JSON. Move every
 * one into IndexedDB and strip the heavy strings from localStorage.
 */
export async function migrateLegacyMemories() {
  let list;
  try {
    const raw = localStorage.getItem(MEMORIES_KEY);
    if (!raw) return 0;
    list = JSON.parse(raw);
  } catch {
    return 0;
  }
  if (!Array.isArray(list)) return 0;

  let moved = 0;
  for (const memoryItem of list) {
    if (!memoryItem || typeof memoryItem.photo !== "string" || !memoryItem.photo.startsWith("data:image/")) continue;
    const id = `memory-${memoryItem.id}`;
    const updatedAt = Number(memoryItem.photoAt) || Date.now();
    await putMedia(id, memoryItem.photo, { kind: "memory", updatedAt });
    delete memoryItem.photo;
    memoryItem.mediaId = id;
    memoryItem.photoAt = updatedAt;
    moved += 1;
  }

  if (moved) {
    try {
      localStorage.setItem(MEMORIES_KEY, JSON.stringify(list));
    } catch (error) {
      console.warn("[Deux au Lac] Legacy memories could not be rewritten.", error);
    }
  }
  return moved;
}
