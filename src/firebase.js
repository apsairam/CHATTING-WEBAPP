import { initializeApp } from "firebase/app";
import {
  browserSessionPersistence,
  getAuth,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { getDatabase } from "firebase/database";

/*
 * Firebase is optional. Without it the lake works on this device with the
 * local gate in auth.js. With it, the gate becomes a real Firebase
 * email/password login and the database accepts only the UIDs listed in
 * VITE_ALLOWED_UIDS.
 */
const env = import.meta.env;

const config = {
  apiKey: String(env.VITE_FIREBASE_API_KEY || "").trim(),
  authDomain: String(env.VITE_FIREBASE_AUTH_DOMAIN || "").trim(),
  databaseURL: String(env.VITE_FIREBASE_DATABASE_URL || "").trim(),
  projectId: String(env.VITE_FIREBASE_PROJECT_ID || "").trim(),
  storageBucket: String(env.VITE_FIREBASE_STORAGE_BUCKET || "").trim(),
  messagingSenderId: String(env.VITE_FIREBASE_MESSAGING_SENDER_ID || "").trim(),
  appId: String(env.VITE_FIREBASE_APP_ID || "").trim(),
};

const requiredKeys = ["apiKey", "databaseURL", "projectId"];

function splitList(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export const allowedUids = splitList(env.VITE_ALLOWED_UIDS);

const hasConfig = requiredKeys.every((key) => Boolean(config[key]));

/*
 * Safe default: a half-configured Firebase project never silently becomes a
 * shared database. Without an explicit allowlist the app stays local-only.
 */
export const isFirebaseEnabled = hasConfig && allowedUids.length > 0;

if (hasConfig && !allowedUids.length) {
  console.warn(
    "[Deux au Lac] Firebase is configured but VITE_ALLOWED_UIDS is empty. Running on this device only. Add the UID(s) from Firebase Authentication → Users."
  );
}

export const firebaseConfig = { ...config };

let app = null;
let db = null;
let auth = null;
let persistenceReady = Promise.resolve();
let resolveReady;
let readyResolved = false;

export const firebaseReady = new Promise((resolve) => {
  resolveReady = resolve;
});

function finishReady() {
  if (readyResolved) return;
  readyResolved = true;
  resolveReady();
}

export function isAllowedFirebaseUser(user) {
  return Boolean(user) && allowedUids.includes(user.uid);
}

if (isFirebaseEnabled) {
  try {
    app = initializeApp(config);
    db = getDatabase(app);
    auth = getAuth(app);

    // Keep the gate locked when the browser session ends, matching the old
    // sessionStorage behavior. Register the auth listener only after this
    // settles so a previous persistent login cannot be restored first.
    persistenceReady = setPersistence(auth, browserSessionPersistence).catch((error) => {
      console.warn(
        "[Deux au Lac] Firebase could not use session persistence.",
        error?.code || error?.message || error
      );
    });

    persistenceReady
      .then(() => {
        onAuthStateChanged(
          auth,
          (user) => {
            if (isAllowedFirebaseUser(user)) finishReady();
          },
          (error) => {
            console.warn(
              "[Deux au Lac] Firebase Authentication could not start.",
              error?.code || error?.message || error
            );
          }
        );
      })
      .catch((error) => {
        console.warn(
          "[Deux au Lac] Firebase Authentication could not start.",
          error?.code || error?.message || error
        );
      });
  } catch (error) {
    console.warn(
      "[Deux au Lac] Firebase could not start. Check the VITE_FIREBASE_* values and reload.",
      error
    );
  }
} else {
  finishReady();
}

export function getFirebaseApp() {
  return app;
}

export function getDb() {
  return db;
}

export function getFirebaseAuth() {
  return auth;
}

export function onFirebaseUser(callback) {
  if (!auth) {
    callback(null);
    return () => {};
  }
  let cancelled = false;
  let unsubscribe = () => {};
  persistenceReady.then(() => {
    if (cancelled) return;
    unsubscribe = onAuthStateChanged(auth, callback);
  });
  return () => {
    cancelled = true;
    unsubscribe();
  };
}

export async function signInToFirebase(email, password) {
  if (!auth) {
    const error = new Error("Firebase is not configured.");
    error.code = "auth/not-configured";
    throw error;
  }
  await persistenceReady;
  return signInWithEmailAndPassword(auth, email, password);
}

export async function signOutOfFirebase() {
  if (!auth) return;
  try {
    await signOut(auth);
  } catch (error) {
    console.warn(
      "[Deux au Lac] Firebase sign-out failed.",
      error?.code || error?.message || error
    );
  }
}
