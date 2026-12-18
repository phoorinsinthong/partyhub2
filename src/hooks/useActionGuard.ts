import { useRef, useState, useCallback, useEffect } from 'react';

/**
 * In-flight double-tap guard for async game actions.
 * Guarantees lock release in `finally` (even on rejection) and resets
 * automatically whenever `resetKey` (e.g. Phase or round) changes.
 */
export function useActionGuard(resetKey?: unknown) {
  const inFlightRef = useRef(false);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    inFlightRef.current = false;
    setIsRunning(false);
  }, [resetKey]);

  const runGuarded = useCallback(async <T>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (inFlightRef.current) return undefined;
    inFlightRef.current = true;
    setIsRunning(true);
    try {
      return await fn();
    } finally {
      inFlightRef.current = false;
      setIsRunning(false);
    }
  }, []);

  const reset = useCallback(() => {
    inFlightRef.current = false;
    setIsRunning(false);
  }, []);

  return { runGuarded, isRunning, reset };
}
