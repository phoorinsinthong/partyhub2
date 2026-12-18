import { safeGetItem, safeSetItem } from '@/utils/safeStorage';
import type { StorageLike } from './sessionStore';
import type { RoomStore } from './types';

export const PERSONAL_STATS_KEY = 'partyhub_personal_stats';

export interface PersonalStatsData {
  totalWins: number;
  totalGames: number;
  games: Record<string, number>;
  gamesPlayed: Record<string, number>;
  lastPlayed?: number;
}

const defaultStorage: Pick<StorageLike, 'getItem' | 'setItem'> = {
  getItem: safeGetItem,
  setItem: safeSetItem,
};

export function getPersonalStats(
  storage: Pick<StorageLike, 'getItem'> = defaultStorage
): PersonalStatsData {
  try {
    const raw = storage.getItem(PERSONAL_STATS_KEY);
    if (!raw) return { totalWins: 0, totalGames: 0, games: {}, gamesPlayed: {} };
    const parsed = JSON.parse(raw);
    return {
      totalWins: parsed?.totalWins || 0,
      totalGames: parsed?.totalGames || 0,
      games: parsed?.games || {},
      gamesPlayed: parsed?.gamesPlayed || {},
      lastPlayed: parsed?.lastPlayed,
    };
  } catch {
    return { totalWins: 0, totalGames: 0, games: {}, gamesPlayed: {} };
  }
}

export function recordPersonalWin(
  gameId: string,
  storage: Pick<StorageLike, 'getItem' | 'setItem'> = defaultStorage
): void {
  const stats = getPersonalStats(storage);
  stats.totalWins += 1;
  stats.games[gameId] = (stats.games[gameId] || 0) + 1;
  stats.lastPlayed = Date.now();
  storage.setItem(PERSONAL_STATS_KEY, JSON.stringify(stats));
}

export function recordPersonalGame(
  gameId: string,
  storage: Pick<StorageLike, 'getItem' | 'setItem'> = defaultStorage
): void {
  const stats = getPersonalStats(storage);
  stats.totalGames += 1;
  stats.gamesPlayed[gameId] = (stats.gamesPlayed[gameId] || 0) + 1;
  stats.lastPlayed = Date.now();
  storage.setItem(PERSONAL_STATS_KEY, JSON.stringify(stats));
}

/**
 * Atomically gate Room Score credits on the `finished` Phase write landing.
 * If the write fails, no wins are credited (preventing double-counting on retry).
 */
export async function completeGameRound(
  store: RoomStore,
  roomId: string,
  gameId: string,
  phaseUpdates: Record<string, unknown>,
  winnerNames: string[]
): Promise<boolean> {
  const ok = await store.patchGameData(roomId, phaseUpdates);
  if (!ok) return false;
  for (const winner of winnerNames) {
    if (winner) {
      await store.recordWin(roomId, winner, gameId);
    }
  }
  return true;
}
