import {
  get,
  onDisconnect,
  onValue,
  ref,
  remove,
  set,
  update,
} from "firebase/database";
import { firebaseReady, getDb, isFirebaseEnabled } from "./firebase.js";

/*
 * A tiny wrapper around Realtime Database. Every call is a no-op when Firebase
 * is not configured, so the rest of the site never has to branch on it.
 */
export function isSyncEnabled() {
  return isFirebaseEnabled;
}

export function syncLabel() {
  return isFirebaseEnabled ? "shared" : "this device";
}

function logSyncError(action, error) {
  console.warn(`[Deux au Lac] Could not ${action}.`, error?.code || error?.message || error);
}

export function onRemote(path, callback, { onError } = {}) {
  if (!isFirebaseEnabled) return () => {};
  let cancelled = false;
  let unsubscribe = () => {};

  firebaseReady.then(() => {
    if (cancelled) return;
    const database = getDb();
    if (!database) return;
    unsubscribe = onValue(
      ref(database, path),
      (snapshot) => {
        try {
          callback(snapshot.val());
        } catch (error) {
          console.warn("[Deux au Lac] A sync listener failed.", error);
        }
      },
      (error) => {
        logSyncError(`listen to ${path}`, error);
        onError?.(error);
      }
    );
  });

  return () => {
    cancelled = true;
    unsubscribe();
  };
}

export async function setRemote(path, value) {
  if (!isFirebaseEnabled) return false;
  await firebaseReady;
  const database = getDb();
  if (!database) return false;
  try {
    await set(ref(database, path), value);
    return true;
  } catch (error) {
    logSyncError(`save ${path}`, error);
    return false;
  }
}

export async function updateRemote(path, value) {
  if (!isFirebaseEnabled) return false;
  await firebaseReady;
  const database = getDb();
  if (!database) return false;
  try {
    await update(ref(database, path), value);
    return true;
  } catch (error) {
    logSyncError(`update ${path}`, error);
    return false;
  }
}

export async function removeRemote(path) {
  if (!isFirebaseEnabled) return false;
  await firebaseReady;
  const database = getDb();
  if (!database) return false;
  try {
    await remove(ref(database, path));
    return true;
  } catch (error) {
    logSyncError(`remove ${path}`, error);
    return false;
  }
}

export async function getRemote(path) {
  if (!isFirebaseEnabled) return null;
  await firebaseReady;
  const database = getDb();
  if (!database) return null;
  try {
    const snapshot = await get(ref(database, path));
    return snapshot.val();
  } catch (error) {
    logSyncError(`read ${path}`, error);
    return null;
  }
}

/**
 * Ask Firebase to turn something off when this browser disconnects. This is
 * how the lighthouse goes dark when a phone closes unexpectedly.
 */
export async function registerDisconnect(path, value) {
  if (!isFirebaseEnabled) return false;
  await firebaseReady;
  const database = getDb();
  if (!database) return false;
  try {
    await onDisconnect(ref(database, path)).set(value);
    return true;
  } catch (error) {
    logSyncError(`watch ${path}`, error);
    return false;
  }
}

export function onSyncReady(callback) {
  if (!isFirebaseEnabled) {
    callback(false);
    return () => {};
  }
  let cancelled = false;
  firebaseReady.then(() => {
    if (!cancelled) callback(true);
  });
  return () => {
    cancelled = true;
  };
}

if (typeof document !== "undefined") {
  document.documentElement.dataset.sync = isFirebaseEnabled ? "shared" : "local";
}
