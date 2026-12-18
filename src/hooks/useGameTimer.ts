import { useState, useEffect, useRef, useCallback } from 'react';

function computeRemainingSeconds(timerEnd: number | null): number {
  if (!timerEnd) return 0;
  return Math.max(0, Math.floor((timerEnd - Date.now()) / 1000));
}

/**
 * Deepened game timer hook.
 * Reads `timerEnd` from Room gameData and counts down synchronously on
 * `timerEnd` transitions (zero stale-0 frames across Phase/turn changes),
 * latching `onExpire` once per `timerEnd` with deferred handoff across
 * Host-migration gaps.
 */
export function useGameTimer(timerEnd: number | null, onExpire: (() => void) | null = null) {
  const [snapshot, setSnapshot] = useState<{ end: number | null; seconds: number }>(() => ({
    end: timerEnd,
    seconds: computeRemainingSeconds(timerEnd),
  }));

  // Derive synchronously when `timerEnd` changes so callers never observe a
  // stale `0` frame from the previous Phase/turn.
  const timeLeft =
    snapshot.end === timerEnd ? snapshot.seconds : computeRemainingSeconds(timerEnd);

  const expiredForRef = useRef<number | null>(null);
  const onExpireRef = useRef(onExpire);
  // Expiry reached while no callback existed (host migration gap); holds the
  // timerEnd it belongs to so a stale pending can't fire into a new timer.
  const pendingExpireRef = useRef<number | null>(null);

  // Runs every render: refreshes the callback and delivers any deferred
  // expiry the moment one appears.
  useEffect(() => {
    onExpireRef.current = onExpire;
    if (pendingExpireRef.current === null || !onExpire) return;
    if (pendingExpireRef.current !== timerEnd) {
      pendingExpireRef.current = null;
      return;
    }
    pendingExpireRef.current = null;
    onExpire();
  });

  useEffect(() => {
    pendingExpireRef.current = null;

    if (!timerEnd) {
      expiredForRef.current = null;
      return;
    }

    const triggerExpiryOnce = () => {
      if (expiredForRef.current === timerEnd) return;
      expiredForRef.current = timerEnd;
      if (!onExpireRef.current) {
        pendingExpireRef.current = timerEnd;
        return;
      }
      onExpireRef.current();
    };

    const initialDiff = computeRemainingSeconds(timerEnd);
    if (initialDiff === 0) {
      triggerExpiryOnce();
      return;
    }

    const interval = setInterval(() => {
      const diff = computeRemainingSeconds(timerEnd);
      setSnapshot((prev) =>
        prev.end === timerEnd && prev.seconds === diff ? prev : { end: timerEnd, seconds: diff }
      );

      if (diff === 0) {
        clearInterval(interval);
        triggerExpiryOnce();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [timerEnd]);

  const formatTime = useCallback(
    (seconds = timeLeft) => {
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    },
    [timeLeft]
  );

  return {
    timeLeft,
    formatTime,
    isUrgent: timeLeft > 0 && timeLeft < 60,
    isExpired: timerEnd !== null && timeLeft === 0,
  };
}

/**
 * Timer duration presets for game settings.
 */
export const TIMER_PRESETS = {
  spyfall: [
    { label: '3 นาที', value: 3 },
    { label: '5 นาที', value: 5 },
    { label: '8 นาที', value: 8 },
    { label: '10 นาที', value: 10 },
    { label: '15 นาที', value: 15 },
  ],
  werewolf: {
    night: [
      { label: '1 นาที', value: 1 },
      { label: '2 นาที', value: 2 },
      { label: '3 นาที', value: 3 },
    ],
    day: [
      { label: '2 นาที', value: 2 },
      { label: '3 นาที', value: 3 },
      { label: '5 นาที', value: 5 },
    ],
  },
};
