import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createInMemoryRoomAdapter } from './inMemoryRoomAdapter';
import {
  createPresenceController,
  createPlayerCleanupController,
  GRACE_PERIOD_MS,
  HOST_TAKEOVER_RECHECK_MS,
  VISIBILITY_OFFLINE_DELAY_MS,
} from './presenceController';

const rulesJson = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-rules.json'), 'utf8')
);

describe('RoomPresenceController (pure Node, multi-client)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('elects exactly one Host when two online Players race after Host disconnects', async () => {
    const now = Date.now();
    const adapter = createInMemoryRoomAdapter({
      rooms: {
        ABCD: {
          host: 'Alice',
          status: 'waiting',
          createdAt: now,
          currentGame: 'spyfall',
          hostDisconnectedAt: now - GRACE_PERIOD_MS - 1,
          players: {
            Alice: { name: 'Alice', isHost: true, online: false, lastSeen: now - GRACE_PERIOD_MS - 1 },
            Bob: { name: 'Bob', isHost: false, online: true, lastSeen: now },
            Cara: { name: 'Cara', isHost: false, online: true, lastSeen: now },
          },
        },
      },
    });

    const promoted: string[] = [];
    const bob = createPresenceController({
      adapter,
      roomId: 'ABCD',
      nickname: 'Bob',
      isHost: false,
      onHostPromoted: () => promoted.push('Bob'),
    });
    const cara = createPresenceController({
      adapter,
      roomId: 'ABCD',
      nickname: 'Cara',
      isHost: false,
      onHostPromoted: () => promoted.push('Cara'),
    });

    bob.start();
    cara.start();
    await vi.advanceTimersByTimeAsync(100);

    expect(adapter.writeErrors).toEqual([]);
    expect(promoted).toHaveLength(1);
    const winner = promoted[0];
    expect(adapter.data.rooms.ABCD.host).toBe(winner);
    expect(adapter.data.rooms.ABCD.players[winner].isHost).toBe(true);
    expect(adapter.data.rooms.ABCD.players.Alice.isHost).toBe(false);
    expect(adapter.data.rooms.ABCD.hostDisconnectedAt).toBeUndefined();

    bob.stop();
    cara.stop();
  });

  it('retries Host takeover cleanly after a transient transaction error', async () => {
    const now = Date.now();
    const adapter = createInMemoryRoomAdapter({
      rooms: {
        ABCD: {
          host: 'Alice',
          status: 'waiting',
          createdAt: now,
          currentGame: 'spyfall',
          hostDisconnectedAt: now - GRACE_PERIOD_MS - 1,
          players: {
            Alice: { name: 'Alice', isHost: true, online: false, lastSeen: now - GRACE_PERIOD_MS - 1 },
            Bob: { name: 'Bob', isHost: false, online: true, lastSeen: now },
          },
        },
      },
    });
    adapter.failNextTransaction = true;

    const bob = createPresenceController({
      adapter,
      roomId: 'ABCD',
      nickname: 'Bob',
      isHost: false,
    });
    bob.start();

    await vi.advanceTimersByTimeAsync(HOST_TAKEOVER_RECHECK_MS + 1000);
    expect(adapter.data.rooms.ABCD.host).toBe('Bob');
    bob.stop();
  });

  it('preserves GM Host during playing werewolf instead of transferring', async () => {
    const now = Date.now();
    const adapter = createInMemoryRoomAdapter({
      rooms: {
        WOLF: {
          host: 'Alice',
          status: 'playing',
          createdAt: now,
          currentGame: 'werewolf',
          hostDisconnectedAt: now - GRACE_PERIOD_MS - 1,
          players: {
            Alice: { name: 'Alice', isHost: true, online: false, lastSeen: now - GRACE_PERIOD_MS - 1 },
            Bob: { name: 'Bob', isHost: false, online: true, lastSeen: now },
          },
        },
      },
    });

    const bob = createPresenceController({ adapter, roomId: 'WOLF', nickname: 'Bob', isHost: false });
    bob.start();
    await vi.advanceTimersByTimeAsync(100);

    expect(adapter.data.rooms.WOLF.host).toBe('Alice');
    expect(adapter.data.rooms.WOLF.hostDisconnectedAt).toBeUndefined();
    bob.stop();
  });

  it('marks player offline after visibility hidden grace and restores on foreground', async () => {
    const now = Date.now();
    const adapter = createInMemoryRoomAdapter({
      rooms: {
        ABCD: {
          host: 'Bob',
          status: 'playing',
          createdAt: now,
          currentGame: 'spyfall',
          players: { Bob: { name: 'Bob', isHost: true, online: true, lastSeen: now } },
        },
      },
    });

    let emitHidden: ((hidden: boolean) => void) | null = null;
    const ctrl = createPresenceController({
      adapter,
      roomId: 'ABCD',
      nickname: 'Bob',
      isHost: true,
      visibility: {
        subscribe(cb) {
          emitHidden = cb;
          return () => { emitHidden = null; };
        },
      },
    });

    ctrl.start();
    await vi.advanceTimersByTimeAsync(50);

    emitHidden!(true);
    await vi.advanceTimersByTimeAsync(VISIBILITY_OFFLINE_DELAY_MS + 50);
    expect(adapter.data.rooms.ABCD.players.Bob.online).toBe(false);
    expect(typeof adapter.data.rooms.ABCD.hostDisconnectedAt).toBe('number');

    emitHidden!(false);
    await vi.advanceTimersByTimeAsync(50);
    expect(adapter.data.rooms.ABCD.players.Bob.online).toBe(true);
    expect(adapter.data.rooms.ABCD.hostDisconnectedAt).toBeUndefined();

    ctrl.stop();
  });

  it('removes stale offline players after grace period via cleanup controller', async () => {
    const now = Date.now();
    const adapter = createInMemoryRoomAdapter({
      rooms: {
        ABCD: {
          host: 'Alice',
          status: 'waiting',
          createdAt: now,
          players: {
            Alice: { name: 'Alice', isHost: true, online: true, lastSeen: now },
            Bob: { name: 'Bob', isHost: false, online: false, lastSeen: now },
          },
        },
      },
    });

    const cleanup = createPlayerCleanupController({ adapter, roomId: 'ABCD' });
    cleanup.start();

    await vi.advanceTimersByTimeAsync(GRACE_PERIOD_MS + 100);
    expect(adapter.data.rooms.ABCD.players.Bob).toBeUndefined();
    expect(adapter.data.rooms.ABCD.players.Alice).toBeDefined();
    cleanup.stop();
  });

  it('firebase-rules.json matches hostDisconnectedAt claim and joinedAt clock-skew contracts', () => {
    const hostRule: string = rulesJson.rules.rooms.$roomId.hostDisconnectedAt['.validate'];
    const joinedAtRule: string = rulesJson.rules.rooms.$roomId.players.$playerName.joinedAt['.validate'];
    expect(hostRule).toContain("beginsWith('claim:')");
    expect(joinedAtRule).toContain('now + 60000');
  });
});
