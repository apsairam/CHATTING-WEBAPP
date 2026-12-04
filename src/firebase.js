import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

/*
 * Firebase is optional. When the VITE_FIREBASE_* variables are present the
 * lake becomes shared between phones. There is deliberately no Firebase
 * Authentication: the username/password gate in auth.js is a client-side
 * curtain, and database.rules.json allows public access under deux-au-lac.
 *
 * Keep the deployed URL private. Anyone who gets the URL can open dev tools,
 * read the Firebase config, and read or write the shared database directly.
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
  } catch (error) {
    console.warn("[Deux au Lac] Firebase could not start. Continuing on this device.", error);
  }
}

finishReady();

export function getFirebaseApp() {
  return app;
}

export function getDb() {
  return db;
}
