// localStorage throws SecurityError in browsers that block site data (strict
// privacy settings, some webviews). Any unguarded touch during module init or
// render white-screens the app, so every storage access goes through these
// no-throw wrappers: failed writes are silently dropped (stats/theme simply
// don't persist), failed reads return null just like a missing key.
export function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeSetItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable — non-fatal */
  }
}

export function safeRemoveItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* storage unavailable — non-fatal */
  }
}
