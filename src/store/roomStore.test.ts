import { describe, it, expect } from 'vitest';
import { createInMemoryRoomAdapter } from './inMemoryRoomAdapter';
import { createRoomStore } from './roomStore';

describe('RoomStore (via InMemoryRoomAdapter)', () => {
  it('creates a room, retries colliding codes, and validates against rules', async () => {
    const adapter = createInMemoryRoomAdapter({
      rooms: {
        TAKEN: { host: 'Old', status: 'waiting', createdAt: Date.now(), players: {} },
      },
    });
    adapter.authUid = 'uid-alice';
    const store = createRoomStore(adapter);

    const codes = ['TAKEN', 'ABCD'];
    let idx = 0;
    const res = await store.createRoom({
      nickname: 'Alice',
      avatar: 'seed1',
      avatarColor: 'grad1',
      codeGenerator: () => codes[idx++],
    });

    expect(res).toEqual({ ok: true, roomId: 'ABCD', uid: 'uid-alice' });
    expect(adapter.writeErrors).toEqual([]);
    expect(adapter.data.rooms.ABCD.host).toBe('Alice');
    expect(adapter.data.rooms.ABCD.players.Alice.isHost).toBe(true);
    expect(adapter.data.rooms.ABCD.players.Alice.uid).toBe('uid-alice');
  });

  it('joins a seat, blocks hijacking another UID seat, and preserves host on rejoin', async () => {
    const adapter = createInMemoryRoomAdapter();
    adapter.authUid = 'uid-alice';
    const store = createRoomStore(adapter);

    await store.createRoom({
      nickname: 'Alice',
      avatar: 's1',
      avatarColor: 'g1',
      codeGenerator: () => 'ROOM',
    });

    // Bob joins with his own UID
    adapter.authUid = 'uid-bob';
    const bobJoin = await store.joinSeat({
      roomId: 'ROOM',
      nickname: 'Bob',
      avatar: 's2',
      avatarColor: 'g2',
    });
    expect(bobJoin).toEqual({ ok: true, uid: 'uid-bob', isHost: false });

    // Eve tries to steal Alice's nickname
    adapter.authUid = 'uid-eve';
    const hijack = await store.joinSeat({
      roomId: 'ROOM',
      nickname: 'Alice',
      avatar: 's3',
      avatarColor: 'g3',
    });
    expect(hijack).toEqual({ ok: false, reason: 'name_taken' });

    // Alice rejoins with her own UID — preserves isHost: true!
    adapter.authUid = 'uid-alice';
    const aliceRejoin = await store.joinSeat({
      roomId: 'ROOM',
      nickname: 'Alice',
      avatar: 's1',
      avatarColor: 'g1',
    });
    expect(aliceRejoin).toEqual({ ok: true, uid: 'uid-alice', isHost: true });
    expect(adapter.data.rooms.ROOM.players.Alice.isHost).toBe(true);
  });

  it('transitions room lifecycle: startGame -> recordWin -> switchGame -> returnToLobby -> leaveSeat', async () => {
    const adapter = createInMemoryRoomAdapter();
    adapter.authUid = 'uid-alice';
    const store = createRoomStore(adapter);

    await store.createRoom({
      nickname: 'Alice',
      avatar: 's1',
      avatarColor: 'g1',
      codeGenerator: () => 'PLAY',
    });

    await store.startGame('PLAY', 'spyfall');
    expect(adapter.data.rooms.PLAY.status).toBe('playing');
    expect(adapter.data.rooms.PLAY.currentGame).toBe('spyfall');

    const ok = await store.recordWin('PLAY', 'Alice', 'spyfall');
    expect(ok).toBe(true);
    expect(adapter.data.rooms.PLAY.scoreboard.Alice.wins).toBe(1);
    expect(adapter.data.rooms.PLAY.scoreboard.Alice.games.spyfall).toBe(1);

    await store.switchGame('PLAY', 'quiz');
    expect(adapter.data.rooms.PLAY.currentGame).toBe('quiz');

    await store.returnToLobby('PLAY');
    expect(adapter.data.rooms.PLAY.status).toBe('waiting');
    expect(adapter.data.rooms.PLAY.gameData).toBeUndefined();

    await store.leaveSeat('PLAY', 'Alice', true);
    expect(adapter.data.rooms.PLAY).toBeUndefined();
  });

  it('transferHost hands Host to an online Player atomically and rejects invalid transfers', async () => {
    const now = Date.now();
    const adapter = createInMemoryRoomAdapter({
      rooms: {
        HOST: {
          host: 'Alice',
          status: 'waiting',
          createdAt: now,
          currentGame: 'spyfall',
          hostDisconnectedAt: now - 5000,
          players: {
            Alice: { name: 'Alice', isHost: true, online: true, uid: 'uid-alice' },
            Bob: { name: 'Bob', isHost: false, online: true, uid: 'uid-bob' },
            Cara: { name: 'Cara', isHost: false, online: false, uid: 'uid-cara' },
          },
        },
        WOLF: {
          host: 'Alice',
          status: 'playing',
          createdAt: now,
          currentGame: 'werewolf',
          players: {
            Alice: { name: 'Alice', isHost: true, online: true, uid: 'uid-alice' },
            Bob: { name: 'Bob', isHost: false, online: true, uid: 'uid-bob' },
          },
        },
      },
    });
    const store = createRoomStore(adapter);

    // Non-host cannot transfer
    expect(await store.transferHost('HOST', 'Bob', 'Cara')).toEqual({ ok: false, reason: 'not_host' });

    // Cannot transfer to an offline player
    expect(await store.transferHost('HOST', 'Alice', 'Cara')).toEqual({ ok: false, reason: 'target_offline' });

    // Cannot transfer mid-game during GM games
    expect(await store.transferHost('WOLF', 'Alice', 'Bob')).toEqual({ ok: false, reason: 'gm_game_locked' });

    // Valid transfer to online player succeeds atomically
    expect(await store.transferHost('HOST', 'Alice', 'Bob')).toEqual({ ok: true });
    expect(adapter.writeErrors).toEqual([]);
    expect(adapter.data.rooms.HOST.host).toBe('Bob');
    expect(adapter.data.rooms.HOST.hostDisconnectedAt).toBeUndefined();
    expect(adapter.data.rooms.HOST.players.Bob.isHost).toBe(true);
    expect(adapter.data.rooms.HOST.players.Alice.isHost).toBe(false);
  });

  it('leaveSeat hands Host to the next online Player instead of deleting the room, and deletes only when the last Player leaves', async () => {
    const now = Date.now();
    const adapter = createInMemoryRoomAdapter({
      rooms: {
        KEEP: {
          host: 'Alice',
          status: 'waiting',
          createdAt: now,
          players: {
            Alice: { name: 'Alice', isHost: true, online: true, joinedAt: now, uid: 'uid-alice' },
            Offline: { name: 'Offline', isHost: false, online: false, joinedAt: now + 1, uid: 'uid-off' },
            Bob: { name: 'Bob', isHost: false, online: true, joinedAt: now + 2, uid: 'uid-bob' },
          },
        },
        SOLO: {
          host: 'Solo',
          status: 'playing',
          createdAt: now,
          currentGame: 'drinking',
          players: {
            Solo: { name: 'Solo', isHost: true, online: true, joinedAt: now, uid: 'uid-solo' },
          },
        },
      },
    });
    const store = createRoomStore(adapter);

    // Host leaves while Bob is online -> Bob becomes Host, Alice's seat is removed, room survives
    await store.leaveSeat('KEEP', 'Alice', true);
    expect(adapter.data.rooms.KEEP).toBeDefined();
    expect(adapter.data.rooms.KEEP.host).toBe('Bob');
    expect(adapter.data.rooms.KEEP.players.Alice).toBeUndefined();
    expect(adapter.data.rooms.KEEP.players.Bob.isHost).toBe(true);

    // Non-host flag passed (e.g., from useGameLeave) when last player leaves -> room is deleted cleanly
    await store.leaveSeat('SOLO', 'Solo', false);
    expect(adapter.data.rooms.SOLO).toBeUndefined();
  });

  it('leaveSeat returns GM_GAMES to Lobby when Host leaves mid-game and deletes ghost-only rooms', async () => {
    const now = Date.now();
    const adapter = createInMemoryRoomAdapter({
      rooms: {
        WOLF: {
          host: 'GM',
          status: 'playing',
          createdAt: now,
          currentGame: 'werewolf',
          gameData: { wwData: { players: { Bob: { role: 'werewolf' } } } },
          players: {
            GM: { name: 'GM', isHost: true, online: true, joinedAt: now, uid: 'uid-gm' },
            Bob: { name: 'Bob', isHost: false, online: true, joinedAt: now + 1, uid: 'uid-bob' },
          },
        },
        GHOST: {
          host: 'Host',
          status: 'waiting',
          createdAt: now,
          players: {
            Host: { name: 'Host', isHost: true, online: true, joinedAt: now, uid: 'uid-host' },
            Stale: { name: 'Stale', isHost: false, online: false, joinedAt: now + 1, uid: 'uid-stale' },
          },
        },
      },
    });
    const store = createRoomStore(adapter);

    // GM leaves mid-round -> Bob becomes Host, room resets to waiting & clears secret gameData
    await store.leaveSeat('WOLF', 'GM', false);
    expect(adapter.data.rooms.WOLF.host).toBe('Bob');
    expect(adapter.data.rooms.WOLF.status).toBe('waiting');
    expect(adapter.data.rooms.WOLF.gameData).toBeUndefined();
    expect(adapter.data.rooms.WOLF.players.GM).toBeUndefined();

    // Host leaves when only offline ghosts remain -> room is deleted cleanly
    await store.leaveSeat('GHOST', 'Host', true);
    expect(adapter.data.rooms.GHOST).toBeUndefined();

    // InMemoryRoomAdapter mirrors firebase-rules.json: rejects avatar > 64 and uid overwrite
    adapter.authUid = 'uid-eve';
    await expect(
      adapter.update('rooms/WOLF/players/Bob', { uid: 'uid-eve' })
    ).rejects.toThrow(/uid cannot be overwritten/);
    await expect(
      adapter.update('rooms/WOLF/players/Bob', { avatar: 'x'.repeat(65) })
    ).rejects.toThrow(/invalid avatar length/);
  });
});
