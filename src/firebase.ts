import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";
import { getAuth, signInAnonymously, onAuthStateChanged } from "firebase/auth";

// All values come from the environment (.env locally, GitHub Secrets in CI —
// see deploy.yml). Nothing is hardcoded here on purpose: a missing value must
// be loud at startup, not silently point somewhere unexpected.
const env = import.meta.env;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: env.VITE_FIREBASE_DATABASE_URL,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

// The fields Firebase cannot function without. measurementId (analytics) and
// storageBucket are optional at runtime.
const REQUIRED_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_DATABASE_URL',
  'VITE_FIREBASE_PROJECT_ID',
] as const;

const missingKeys = REQUIRED_ENV_KEYS.filter((k) => !env[k]);

if (missingKeys.length > 0) {
  console.error(
    `Missing Firebase config vars: ${missingKeys.join(', ')}. ` +
    'Set them in .env (local dev) or GitHub repo Secrets (CI build).'
  );
}

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);

const authReady = new Promise((resolve) => {
  let resolved = false;
  const trySignIn = () => signInAnonymously(auth).catch(() => {});

  const done = (user) => {
    if (resolved) return;
    resolved = true;
    resolve(user);
    if (user) {
      // Signed in for real — stand down the retry paths. signInAnonymously on
      // an already-signed-in session is a no-op, but no reason to keep polling.
      window.removeEventListener('online', trySignIn);
      clearInterval(retryTimer);
    }
  };

  // Listen continuously — resolves as soon as any sign-in succeeds, even if
  // the first attempt failed due to being offline. Deliberately NOT torn down
  // on the 10s timeout: a late sign-in should still reach authReady.then()
  // callbacks registered afterwards (e.g. the reconnect banner).
  const unsub = onAuthStateChanged(auth, (user) => {
    if (user) { unsub(); done(user); }
  });

  trySignIn();

  // Retry whenever the network comes back — not just the first time; a phone
  // can bounce between wifi/cellular several times before Firebase accepts us.
  window.addEventListener('online', trySignIn);

  // Also poll periodically: 'online' alone misses the case where the device
  // has connectivity but Firebase itself is unreachable.
  const retryTimer = setInterval(trySignIn, 15000);

  // Hard timeout — allow app to proceed even if auth never resolves
  setTimeout(() => done(null), 10000);
});

export { db, auth, authReady };
