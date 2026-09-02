import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";
import { getAuth, signInAnonymously, onAuthStateChanged } from "firebase/auth";

// Firebase web config for project spyfall-6bd7a. These values are public-by-
// design (Firebase ships them in every web client bundle) — keeping them
// hardcoded here so the deployed bundle works without per-repo GitHub Secrets.
// Override any value at build time with the matching VITE_FIREBASE_* env var.
const env = import.meta.env;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY ?? 'AIzaSyDpzdHsuRZ6yElziVO6HBCzW33oS3_DgIc',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? 'spyfall-6bd7a.firebaseapp.com',
  databaseURL: env.VITE_FIREBASE_DATABASE_URL ?? 'https://spyfall-6bd7a-default-rtdb.asia-southeast1.firebasedatabase.app/',
  projectId: env.VITE_FIREBASE_PROJECT_ID ?? 'spyfall-6bd7a',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET ?? 'spyfall-6bd7a.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '406017837152',
  appId: env.VITE_FIREBASE_APP_ID ?? '1:406017837152:web:d89ade5398f922af6c5b05',
};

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
