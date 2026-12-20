// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createInMemoryRoomAdapter } from '@/store/inMemoryRoomAdapter';
import { createRoomStore } from '@/store/roomStore';

vi.mock('@/firebase', () => ({
  db: {},
  auth: {},
  authReady: Promise.resolve(null),
}));

vi.mock('@/store', () => ({
  roomStore: {},
}));

import { GameProvider, useGame } from './GameContext';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe('GameContext room switching regression', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('does not carry stale roomMissing=true from a previous missing room into a valid room', async () => {
    const adapter = createInMemoryRoomAdapter({
      rooms: {
        ROOM2: {
          host: 'Bob',
          status: 'playing',
          createdAt: Date.now(),
          currentGame: 'quiz',
          players: { Bob: { name: 'Bob', online: true } },
        },
      },
    });
    const store = createRoomStore(adapter);

    let latest: ReturnType<typeof useGame> | null = null;
    function Probe() {
      latest = useGame();
      return null;
    }

    await act(async () => {
      root.render(
        <GameProvider store={store}>
          <Probe />
        </GameProvider>
      );
    });

    await act(async () => {
      latest!.setRoomId('NOPE');
    });
    await act(async () => {
      latest!.setRoomId('ROOM2');
    });

    expect(latest!.roomId).toBe('ROOM2');
    expect(latest!.roomMissing).toBe(false);
    expect(latest!.roomData?.currentGame).toBe('quiz');
  });

  it('does not wipe new roomData when transitioning ROOM1 -> null -> ROOM2 rapidly', async () => {
    const now = Date.now();
    const adapter = createInMemoryRoomAdapter({
      rooms: {
        ROOM1: { host: 'Alice', status: 'waiting', createdAt: now, currentGame: 'spyfall', players: {} },
        ROOM2: { host: 'Bob', status: 'playing', createdAt: now, currentGame: 'quiz', players: {} },
      },
    });
    const store = createRoomStore(adapter);

    let latest: ReturnType<typeof useGame> | null = null;
    function Probe() {
      latest = useGame();
      return null;
    }

    await act(async () => {
      root.render(
        <GameProvider store={store}>
          <Probe />
        </GameProvider>
      );
    });

    await act(async () => {
      latest!.setRoomId('ROOM1');
    });
    expect(latest!.roomData?.currentGame).toBe('spyfall');

    await act(async () => {
      latest!.setRoomId(null);
    });
    await act(async () => {
      latest!.setRoomId('ROOM2');
    });

    expect(latest!.roomId).toBe('ROOM2');
    expect(latest!.roomMissing).toBe(false);
    expect(latest!.roomData?.currentGame).toBe('quiz');
  });
});
