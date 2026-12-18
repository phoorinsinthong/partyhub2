import { useRef, useState, useCallback, useEffect } from 'react';

/**
 * In-flight double-tap guard for async game actions.
 * Guarantees lock release in `finally` (even on rejection) and resets
 * automatically whenever `resetKey` (e.g. Phase or round) changes.
 */
export function useActionGuard(resetKey?: unknown) {
  const inFlightRef = useRef(false);
  const [runningState, setRunningState] = useState<{ key: unknown; active: boolean }>({
    key: resetKey,
    active: false,
  });

  // Derive synchronously when `resetKey` changes instead of calling setState
  // inside an effect (satisfies react-hooks/set-state-in-effect).
  const isRunning = runningState.key === resetKey && runningState.active;

  useEffect(() => {
    inFlightRef.current = false;
  }, [resetKey]);

  const runGuarded = useCallback(
    async <T>(fn: () => Promise<T>): Promise<T | undefined> => {
      if (inFlightRef.current) return undefined;
      inFlightRef.current = true;
      setRunningState({ key: resetKey, active: true });
      try {
        return await fn();
      } finally {
        inFlightRef.current = false;
        setRunningState({ key: resetKey, active: false });
      }
    },
    [resetKey]
  );

  const reset = useCallback(() => {
    inFlightRef.current = false;
    setRunningState({ key: resetKey, active: false });
  }, [resetKey]);

  return { runGuarded, isRunning, reset };
}
