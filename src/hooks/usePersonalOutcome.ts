import { useEffect, useRef } from 'react';
import { recordPersonalGame, recordPersonalWin } from '@/store/gameOutcome';

interface UsePersonalOutcomeOptions {
  gameId: string;
  isFinished: boolean;
  didWin: boolean;
  roundKey?: unknown;
}

/**
 * Records Personal Stats once per finished round, preventing duplicate credits
 * across re-renders during the `finished` Phase.
 */
export function usePersonalOutcome({
  gameId,
  isFinished,
  didWin,
  roundKey,
}: UsePersonalOutcomeOptions): void {
  const recordedRef = useRef(false);

  useEffect(() => {
    if (!isFinished) {
      recordedRef.current = false;
      return;
    }
    if (recordedRef.current) return;
    recordedRef.current = true;
    recordPersonalGame(gameId);
    if (didWin) {
      recordPersonalWin(gameId);
    }
  }, [gameId, isFinished, didWin, roundKey]);
}
