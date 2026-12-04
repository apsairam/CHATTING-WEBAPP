import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously } from "firebase/auth";
import { getDatabase } from "firebase/database";

/*
 * Firebase is optional. When the VITE_FIREBASE_* variables are present the
 * lake becomes shared between phones. Without them, everything still works
 * on this device using localStorage + IndexedDB.
 *
 * See HOSTING.md for the five-minute setup.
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

export const isFirebaseEnabled = requiredKeys.every((key) => Boolean(config[key]));

export const firebaseConfig = { ...config };

let app = null;
let db = null;
let auth = null;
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

if (isFirebaseEnabled) {
  try {
    app = initializeApp(config);
    db = getDatabase(app);
    auth = getAuth(app);

    // Anonymous auth lets the database rules require a signed-in user while
    // keeping the front door simple. If Anonymous sign-in is not enabled yet,
    // the database may still work in test mode.
    signInAnonymously(auth)
      .catch((error) => {
        console.warn(
          "[Deux au Lac] Firebase anonymous sign-in is unavailable. Enable Anonymous auth in the Firebase console, or use Realtime Database test mode.",
          error?.code || error?.message || error
        );
      })
      .finally(finishReady);
  } catch (error) {
    console.warn("[Deux au Lac] Firebase could not start. Continuing on this device.", error);
    finishReady();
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
