import { describe, it, expect } from 'vitest';
import { createInMemoryRoomAdapter } from './inMemoryRoomAdapter';
import { createRoomStore } from './roomStore';
import {
  getPersonalStats,
  recordPersonalGame,
  recordPersonalWin,
  completeGameRound,
} from './gameOutcome';

describe('gameOutcome', () => {
  it('tracks Personal Stats wins and games played cleanly', () => {
    const map = new Map<string, string>();
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => { map.set(k, v); },
    };

    expect(getPersonalStats(storage)).toEqual({
      totalWins: 0,
      totalGames: 0,
      games: {},
      gamesPlayed: {},
    });

    recordPersonalGame('spyfall', storage);
    recordPersonalWin('spyfall', storage);
    recordPersonalGame('quiz', storage);

    const stats = getPersonalStats(storage);
    expect(stats.totalGames).toBe(2);
    expect(stats.totalWins).toBe(1);
    expect(stats.gamesPlayed).toEqual({ spyfall: 1, quiz: 1 });
    expect(stats.games).toEqual({ spyfall: 1 });
  });

  it('completeGameRound credits winners only when the finished Phase write succeeds', async () => {
    const adapter = createInMemoryRoomAdapter({
      rooms: {
        ABCD: {
          host: 'Alice',
          status: 'playing',
          createdAt: Date.now(),
          currentGame: 'spyfall',
          gameData: { phase: 'playing' },
        },
      },
    });
    const store = createRoomStore(adapter);

    // Simulate unauthenticated write failure -> no score credited
    adapter.authUid = null;
    const failed = await completeGameRound(store, 'ABCD', 'spyfall', { phase: 'finished' }, ['Alice', 'Bob']);
    expect(failed).toBe(false);
    expect(adapter.data.rooms.ABCD.scoreboard).toBeUndefined();

    // Authenticated write succeeds -> both winners credited once
    adapter.authUid = 'uid-alice';
    const succeeded = await completeGameRound(store, 'ABCD', 'spyfall', { phase: 'finished' }, ['Alice', 'Bob']);
    expect(succeeded).toBe(true);
    expect(adapter.data.rooms.ABCD.gameData.phase).toBe('finished');
    expect(adapter.data.rooms.ABCD.scoreboard.Alice.wins).toBe(1);
    expect(adapter.data.rooms.ABCD.scoreboard.Bob.wins).toBe(1);
  });
});
