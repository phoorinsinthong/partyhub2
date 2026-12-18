export interface GameOption {
  id: string;
  name: string;
  icon: string;
  minPlayers: number;
  maxPlayers?: number;
}

/**
 * Picks a random Game eligible for the current online Player count,
 * avoiding repeating `currentGameId` when more than one Game is eligible.
 */
export function pickRandomEligibleGame(
  games: GameOption[],
  playerCount: number,
  currentGameId?: string,
  rng: () => number = Math.random
): GameOption | null {
  const eligible = games.filter(
    (g) => g.minPlayers <= playerCount && (g.maxPlayers === undefined || g.maxPlayers >= playerCount)
  );
  if (eligible.length === 0) return null;

  const pool =
    eligible.length > 1 && currentGameId
      ? eligible.filter((g) => g.id !== currentGameId)
      : eligible;
  const idx = Math.floor(rng() * pool.length);
  return pool[Math.min(idx, pool.length - 1)];
}
