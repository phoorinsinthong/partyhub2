import { describe, it, expect } from 'vitest';
import { createInMemoryRoomAdapter } from './inMemoryRoomAdapter';
import { createRoomStore } from './roomStore';
import {
  saveSession,
  loadSession,
  clearSession,
  verifySession,
  SESSION_KEY,
  SESSION_TTL_MS,
  type StorageLike,
} from './sessionStore';

function createMemoryStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v); },
    removeItem: (k) => { map.delete(k); },
  };
}

describe('sessionStore', () => {
  it('saves, loads, expires after 2h TTL, and clears legacy keys', () => {
    const storage = createMemoryStorage();
    storage.setItem('lastRoomId', 'OLD1');
    storage.setItem('lastPath', '/game/OLD1');
    storage.setItem('lastActiveTime', '123');

    saveSession('ABCD', 'Bob', 'uid-bob', storage);
    const loaded = loadSession(Date.now(), storage);
    expect(loaded?.roomId).toBe('ABCD');
    expect(loaded?.nickname).toBe('Bob');
    expect(loaded?.uid).toBe('uid-bob');

    // Past 2h TTL -> returns null and clears storage
    const expired = loadSession(Date.now() + SESSION_TTL_MS + 1, storage);
    expect(expired).toBeNull();
    expect(storage.getItem(SESSION_KEY)).toBeNull();
    expect(storage.getItem('lastRoomId')).toBeNull();
  });

  it('verifySession rejects hijacked seats with mismatched UID and clears session', async () => {
    const storage = createMemoryStorage();
    const adapter = createInMemoryRoomAdapter({
      rooms: {
        ABCD: {
          host: 'Alice',
          status: 'waiting',
          createdAt: Date.now(),
          currentGame: 'spyfall',
          players: {
            Bob: { name: 'Bob', uid: 'uid-other-phone', online: true },
          },
        },
      },
    });
    const store = createRoomStore(adapter);

    saveSession('ABCD', 'Bob', 'uid-my-phone', storage);
    const result = await verifySession(store, storage);
    expect(result).toBeNull();
    expect(storage.getItem(SESSION_KEY)).toBeNull();
  });

  it('verifySession returns session + room when seat and UID match', async () => {
    const storage = createMemoryStorage();
    const adapter = createInMemoryRoomAdapter({
      rooms: {
        ABCD: {
          host: 'Alice',
          status: 'playing',
          createdAt: Date.now(),
          currentGame: 'quiz',
          players: {
            Bob: { name: 'Bob', uid: 'uid-bob', online: true },
          },
        },
      },
    });
    const store = createRoomStore(adapter);

    saveSession('ABCD', 'Bob', 'uid-bob', storage);
    const result = await verifySession(store, storage);
    expect(result?.session.roomId).toBe('ABCD');
    expect(result?.room.currentGame).toBe('quiz');

    clearSession(storage);
    expect(storage.getItem(SESSION_KEY)).toBeNull();
  });
});
