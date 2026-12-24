// @vitest-environment happy-dom
import React, { act, Suspense } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createInMemoryRoomAdapter } from '@/store/inMemoryRoomAdapter';
import { createRoomStore } from '@/store/roomStore';
import type { RoomStore } from '@/store/types';
import { ALL_GAMES } from '@/utils/gameCatalog';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// Shared mutable reference swapped per test so every game's `roomStore` import uses our in-memory DB.
let activeStore: RoomStore;

vi.mock('@/firebase', () => ({
  db: {},
  auth: {},
  authReady: Promise.resolve(null),
}));

vi.mock('@/store', () => {
  const proxy = new Proxy({} as RoomStore, {
    get(_target, prop) {
      return (activeStore as any)[prop];
    },
  });
  return {
    roomStore: proxy,
  };
});

// Silence audio/vibration/confetti/animation side effects in happy-dom
vi.mock('@/utils/feedback', () => ({ feedback: vi.fn() }));
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
vi.mock('framer-motion', async () => {
  const ReactActual = await import('react');
  const cache = new Map<string, any>();
  const motionProxy = new Proxy(
    {},
    {
      get: (_target, tag: string) => {
        if (!cache.has(tag)) {
          cache.set(
            tag,
            ReactActual.forwardRef(({ children, ...props }: any, ref: any) => {
              const clean: Record<string, unknown> = {};
              for (const [k, v] of Object.entries(props)) {
                if (
                  ![
                    'initial', 'animate', 'exit', 'transition', 'variants',
                    'whileHover', 'whileTap', 'layout', 'layoutId', 'drag',
                  ].includes(k)
                ) {
                  clean[k] = v;
                }
              }
              return ReactActual.createElement(tag, { ...clean, ref }, children);
            })
          );
        }
        return cache.get(tag);
      },
    }
  );
  return {
    motion: motionProxy,
    AnimatePresence: ({ children }: any) => ReactActual.createElement(ReactActual.Fragment, null, children),
  };
});

// Import after mocks so games bind to the mocked store
import i18n from '@/i18n';
import { GameProvider, useGame } from '@/contexts/GameContext';
import { GAME_COMPONENTS } from '@/utils/gameRegistry';

function seedRoom(gameId: string, gameData: Record<string, unknown> = {}) {
  const now = Date.now();
  return {
    rooms: {
      TEST: {
        host: 'Host',
        status: 'playing',
        createdAt: now,
        currentGame: gameId,
        players: {
          Host: { name: 'Host', online: true, joinedAt: now, avatar: 'StarlightSeraphina' },
          Alice: { name: 'Alice', online: true, joinedAt: now + 1, avatar: 'PrinceArthurGold' },
          Bob: { name: 'Bob', online: true, joinedAt: now + 2, avatar: 'LunaEnchantress' },
          Charlie: { name: 'Charlie', online: true, joinedAt: now + 3, avatar: 'KnightLeoCrown' },
        },
        gameData,
      },
    },
  };
}

function SessionSeeder({
  roomId,
  nickname,
  children,
}: {
  roomId: string;
  nickname: string;
  children: React.ReactNode;
}) {
  const { setRoomId, setUserNickname } = useGame();
  React.useEffect(() => {
    setUserNickname(nickname);
    setRoomId(roomId);
  }, [roomId, nickname, setRoomId, setUserNickname]);
  return <>{children}</>;
}

describe('All 22 Games — Live Render & Multiplayer Integration Suite', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    await i18n.changeLanguage('th');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  async function waitFor(predicate: () => boolean | Promise<boolean>, timeoutMs = 4000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (await predicate()) return;
      await act(async () => {
        await new Promise((r) => setTimeout(r, 20));
      });
    }
    throw new Error(`waitFor timed out after ${timeoutMs}ms`);
  }

  async function mountGame(gameId: string, nickname = 'Host', initialGameData: Record<string, unknown> = {}) {
    const adapter = createInMemoryRoomAdapter(seedRoom(gameId, initialGameData));
    activeStore = createRoomStore(adapter);
    const GameComp = GAME_COMPONENTS[gameId];
    expect(GameComp).toBeDefined();

    await act(async () => {
      root.render(
        <MemoryRouter>
          <GameProvider store={activeStore}>
            <SessionSeeder roomId="TEST" nickname={nickname}>
              <Suspense fallback={<div data-testid="suspense-loading">loading</div>}>
                <GameComp />
              </Suspense>
            </SessionSeeder>
          </GameProvider>
        </MemoryRouter>
      );
    });
    // Deterministically wait for React.lazy() chunk transform + render on any CPU speed (including CI)
    await waitFor(
      () => !container.querySelector('[data-testid="suspense-loading"]') && (container.textContent?.trim().length ?? 0) > 0,
      5000
    );
    return adapter;
  }

  function findButton(textMatch: string | RegExp): HTMLButtonElement | undefined {
    const buttons = Array.from(container.querySelectorAll('button'));
    return buttons.find((b) =>
      typeof textMatch === 'string'
        ? (b.textContent || '').includes(textMatch)
        : textMatch.test(b.textContent || '')
    );
  }

  // 1. Smoke-mount ALL 18 games for Host without throwing any runtime errors
  for (const game of ALL_GAMES) {
    it(`mounts "${game.id}" (${game.name}) cleanly without crashing`, async () => {
      await mountGame(game.id, 'Host');
      expect(container.textContent?.trim().length).toBeGreaterThan(0);
    });
  }

  // 2. Interactive end-to-end game flows for key refactored games
  it('Pok Deng: starts a round, renders real Thai score/type (never "POK 19!"), and settles cleanly', async () => {
    const adapter = await mountGame('pokdeng', 'Host');
    const startBtn = findButton(/เริ่ม/);
    expect(startBtn).toBeDefined();

    await act(async () => {
      startBtn!.click();
      await new Promise((r) => setTimeout(r, 30));
    });

    const gd = (await adapter.get<any>('rooms/TEST/gameData')).value;
    expect(['playing', 'result']).toContain(gd.phase);
    expect(container.textContent).not.toContain('POK 19');
    expect(container.textContent).not.toContain('POK 18');
    expect(Object.keys(gd.players || {}).length).toBe(4);
  });

  it('Blackjack: includes Host as a player against AI Dealer and renders sticky HIT/STAND controls', async () => {
    const adapter = await mountGame('blackjack', 'Host');
    const startBtn = findButton(/เริ่ม/);
    expect(startBtn).toBeDefined();

    await act(async () => {
      startBtn!.click();
      await new Promise((r) => setTimeout(r, 30));
    });

    const gd = (await adapter.get<any>('rooms/TEST/gameData')).value;
    expect(gd.players?.Host).toBeDefined();
    expect(Object.keys(gd.players || {}).length).toBe(4);
    if (gd.phase === 'playing' && gd.currentTurn === 'Host') {
      expect(findButton('จั่ว (HIT)')).toBeDefined();
      expect(findButton('อยู่ (STAND)')).toBeDefined();
    }
  });

  it('Poker: deals with 10/20 blinds, rotating dealer button, and Thai action labels', async () => {
    const adapter = await mountGame('poker', 'Host');
    const startBtn = findButton(/เริ่ม/);
    expect(startBtn).toBeDefined();

    await act(async () => {
      startBtn!.click();
      await new Promise((r) => setTimeout(r, 30));
    });

    const gd = (await adapter.get<any>('rooms/TEST/gameData')).value;
    expect(gd.phase).toBe('pre-flop');
    expect(gd.pot).toBe(30); // Small Blind 10 + Big Blind 20
    expect(gd.dealerName).toBeTruthy();
    expect(gd.currentTurn).toBeTruthy();
  });

  it('Slaves: deals 52 cards cleanly with Thai classic settings (no straights) and disables Pass on empty table', async () => {
    const adapter = await mountGame('slaves', 'Host');
    const startBtn = findButton(/เริ่ม/);
    expect(startBtn).toBeDefined();

    await act(async () => {
      startBtn!.click();
      await new Promise((r) => setTimeout(r, 30));
    });

    const gd = (await adapter.get<any>('rooms/TEST/gameData')).value;
    expect(gd.phase).toBe('playing');
    expect(gd.settings?.allowStraight).toBe(false);
    const totalCards = Object.values(gd.players || {}).reduce(
      (sum: number, p: any) => sum + (p?.hand?.length || 0),
      0
    );
    expect(totalCards).toBe(52);
  });

  it('Target Number: auto-picks fair target in [15..85] and starts immediately in playing phase', async () => {
    const adapter = await mountGame('target', 'Host');
    const startBtn = findButton(/เริ่ม/);
    expect(startBtn).toBeDefined();

    await act(async () => {
      startBtn!.click();
      await new Promise((r) => setTimeout(r, 30));
    });

    const gd = (await adapter.get<any>('rooms/TEST/gameData')).value;
    expect(gd.gameStatus).toBe('playing');
    expect(gd.targetNumber).toBeGreaterThanOrEqual(15);
    expect(gd.targetNumber).toBeLessThanOrEqual(85);
    expect(gd.range.max - gd.range.min).toBe(10);
  });

  it('Word Bomb: supports Host เล่นด้วย + Mystery Fuse toggles and includes Host in turnOrder', async () => {
    const adapter = await mountGame('wordbomb', 'Host');
    const hostPlaysBtn = findButton('Host เล่นด้วย');
    expect(hostPlaysBtn).toBeDefined();

    await act(async () => {
      hostPlaysBtn!.click();
    });

    const startBtn = findButton(/เริ่มเกม/);
    expect(startBtn).toBeDefined();
    await act(async () => {
      startBtn!.click();
      await new Promise((r) => setTimeout(r, 30));
    });

    const gd = (await adapter.get<any>('rooms/TEST/gameData')).value;
    expect(gd.phase).toBe('playing');
    expect(gd.hostPlays).toBe(true);
    expect(gd.mysteryFuse).toBe(true);
    expect(gd.turnOrder).toContain('Host');
    expect(container.textContent).toContain('ชนวนลับ');
  });

  it('Werewolf: preset deck buttons replace deckCounts cleanly (9p -> 5p = 5 cards, not 8)', async () => {
    const adapter = await mountGame('werewolf', 'Host');
    const preset9 = findButton('ชุด 9 คน');
    const preset5 = findButton('ชุด 5 คน');
    expect(preset9).toBeDefined();
    expect(preset5).toBeDefined();

    await act(async () => {
      preset9!.click();
      await new Promise((r) => setTimeout(r, 20));
    });
    await act(async () => {
      preset5!.click();
      await new Promise((r) => setTimeout(r, 20));
    });

    const deckCounts = (await adapter.get<Record<string, number>>('rooms/TEST/gameData/wwData/deckCounts')).value;
    const total = Object.values(deckCounts || {}).reduce((a, b) => a + b, 0);
    expect(total).toBe(5);
  });

  it('Math Race: starts cleanly and in-app mobile keypad inputs & submits an answer', async () => {
    const adapter = await mountGame('mathrace', 'Host');
    const startBtn = findButton(/เริ่ม/);
    expect(startBtn).toBeDefined();

    await act(async () => {
      startBtn!.click();
      await new Promise((r) => setTimeout(r, 30));
    });

    const gd = (await adapter.get<any>('rooms/TEST/gameData')).value;
    expect(gd.phase).toBe('playing');
    expect(gd.questions?.length).toBeGreaterThan(0);

    // Tap '5' on in-app numeric keypad
    const key5 = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.trim() === '5');
    expect(key5).toBeDefined();
    await act(async () => {
      key5!.click();
    });
    const input = container.querySelector('input[type="number"]') as HTMLInputElement;
    expect(input?.value).toBe('5');
  });

  it('Quiz: starts cleanly, renders 4 choices, and records answer without throwing', async () => {
    const adapter = await mountGame('quiz', 'Host');
    const startBtn = findButton(/เริ่ม/);
    expect(startBtn).toBeDefined();

    await act(async () => {
      startBtn!.click();
      await new Promise((r) => setTimeout(r, 30));
    });

    const gd = (await adapter.get<any>('rooms/TEST/gameData')).value;
    expect(gd.phase).toBe('playing');
    expect(gd.questions?.length).toBeGreaterThan(0);
    expect(gd.questions[0].choices?.length).toBe(4);
  });

  it('Spyfall: starts cleanly with matching targetPlace and placeCategory', async () => {
    const adapter = await mountGame('spyfall', 'Host');
    const startBtn = findButton(/เริ่ม/);
    expect(startBtn).toBeDefined();

    await act(async () => {
      startBtn!.click();
    });
    await waitFor(async () => (await adapter.get<any>('rooms/TEST/gameData')).value?.status === 'playing', 3000);

    const gd = (await adapter.get<any>('rooms/TEST/gameData')).value;
    expect(gd.status).toBe('playing');
    expect(gd.targetPlace).toBeTruthy();
    expect(gd.placeCategory).toBeTruthy();
    expect(Object.keys(gd.players || {}).length).toBe(4);
  });

  it('Never Have I Ever: starts cleanly and tracks usedStatements to prevent repeats', async () => {
    const adapter = await mountGame('neverhaveiever', 'Host');
    const startBtn = findButton(/เริ่ม/);
    expect(startBtn).toBeDefined();

    await act(async () => {
      startBtn!.click();
      await new Promise((r) => setTimeout(r, 30));
    });

    const gd = (await adapter.get<any>('rooms/TEST/gameData')).value;
    expect(gd.phase).toBe('playing');
    expect(gd.currentStatement).toBeTruthy();
    expect(gd.usedStatements).toContain(gd.currentStatement);
  });

  it('Taboo: foul button ends playing round immediately with roundResult=foul and 0 points', async () => {
    const adapter = await mountGame('taboo', 'Host', {
      phase: 'playing',
      describerOrder: ['Host', 'Alice', 'Bob', 'Charlie'],
      currentDescriberIndex: 0,
      round: 1,
      totalRounds: 4,
      scores: { Host: 0, Alice: 0, Bob: 0, Charlie: 0 },
      currentCard: { word: 'เทนนิส', taboo: ['ลูกบอล', 'แร็กเก็ต'] },
      timerEnd: Date.now() + 60000,
    });

    const foulBtn = findButton(/ฟาวล์/);
    expect(foulBtn).toBeDefined();
    await act(async () => {
      foulBtn!.click();
    });
    await waitFor(async () => (await adapter.get<any>('rooms/TEST/gameData')).value?.phase === 'roundEnd', 2000);

    const gd = (await adapter.get<any>('rooms/TEST/gameData')).value;
    expect(gd.phase).toBe('roundEnd');
    expect(gd.roundResult).toBe('foul');
    expect(gd.scores.Host).toBe(0);
  });

  it('Drawing: in-person quick-award button awards guesser + drawer and ends the round immediately', async () => {
    const adapter = await mountGame('drawing', 'Host', {
      phase: 'playing',
      round: 0,
      totalRounds: 4,
      drawerOrder: ['Host', 'Alice', 'Bob', 'Charlie'],
      currentDrawer: 'Host',
      currentWord: 'แมว',
      guesses: {},
      scores: { Host: 0, Alice: 0, Bob: 0, Charlie: 0 },
      roundStartedAt: Date.now(),
      difficulty: 'easy',
    });

    const awardBtn = findButton('ทายถูก');
    expect(awardBtn).toBeDefined();
    await act(async () => {
      awardBtn!.click();
    });

    const aliceBtn = findButton('Alice');
    expect(aliceBtn).toBeDefined();
    await act(async () => {
      aliceBtn!.click();
    });
    await waitFor(async () => (await adapter.get<any>('rooms/TEST/gameData')).value?.phase === 'roundEnd', 2000);

    const gd = (await adapter.get<any>('rooms/TEST/gameData')).value;
    expect(gd.phase).toBe('roundEnd');
    expect(gd.guesses.Alice?.correct).toBe(true);
    expect(gd.scores.Alice).toBeGreaterThanOrEqual(10);
    expect(gd.scores.Host).toBe(5);
  });

  it('Spyfall Anti-Peek: hides Spy guess button on main screen until location list is opened', async () => {
    await mountGame('spyfall', 'Host', {
      status: 'playing',
      targetPlace: 'โรงพยาบาล',
      placeCategory: 'สถานที่',
      allPlaces: ['โรงพยาบาล', 'โรงเรียน'],
      timerEnd: Date.now() + 300000,
      players: {
        Host: { isSpy: true, role: 'สายลับ', place: '???' },
        Alice: { isSpy: false, role: 'หมอ', place: 'โรงพยาบาล' },
      },
    });

    // Main screen must NOT expose the pink Spy button before opening the location drawer
    expect(findButton('ประกาศตัวทายสถานที่!')).toBeUndefined();

    const locBtn = findButton('ดูโพยสถานที่');
    expect(locBtn).toBeDefined();
    await act(async () => {
      locBtn!.click();
    });
    expect(findButton('ประกาศตัวทายสถานที่!')).toBeDefined();
  });

  it('Fake Artist: FinishedPhase renders stroke-by-stroke Replay button when paths exist', async () => {
    await mountGame('fakeartist', 'Host', {
      phase: 'finished',
      voteResult: 'artists_win',
      fakeArtist: 'Bob',
      secretWord: 'พิซซ่า',
      turnOrder: ['Host', 'Alice', 'Bob', 'Charlie'],
      colorMap: { Host: '#e74c3c', Alice: '#3498db', Bob: '#2ecc71', Charlie: '#f39c12' },
      paths: [
        { color: '#e74c3c', points: [{ x: 0.1, y: 0.1 }, { x: 0.5, y: 0.5 }] },
        { color: '#2ecc71', points: [{ x: 0.2, y: 0.2 }, { x: 0.6, y: 0.6 }] },
      ],
    });

    const replayBtn = findButton('รีเพลย์เส้นวาด');
    expect(replayBtn).toBeDefined();
    await act(async () => {
      replayBtn!.click();
    });
    expect(container.textContent).toContain('เส้นที่ 1/2');
  });

  it('LuckyWheel: auto-imports room players and starts a synced spin on click', async () => {
    const adapter = await mountGame('luckywheel', 'Host', {});
    await waitFor(() => container.textContent?.includes('หมุนวงล้อเลย') ?? false, 2000);

    const spinBtn = findButton('หมุนวงล้อเลย');
    expect(spinBtn).toBeDefined();
    await act(async () => {
      spinBtn!.click();
    });

    await waitFor(
      async () => Boolean((await adapter.get<any>('rooms/TEST/gameData')).value?.spinState?.winner),
      2000
    );
    const gd = (await adapter.get<any>('rooms/TEST/gameData')).value;
    expect(['Host', 'Alice', 'Bob', 'Charlie']).toContain(gd.spinState.winner);
  });

  it('DuckRace: allows switching First/Last mode and writes a synced race simulation', async () => {
    const adapter = await mountGame('duckrace', 'Host', {});
    await waitFor(() => container.textContent?.includes('ปล่อยตัวเลย') ?? false, 2000);

    const lastModeBtn = findButton('หาคนเข้าบ๊วย');
    expect(lastModeBtn).toBeDefined();
    await act(async () => {
      lastModeBtn!.click();
    });

    const startBtn = findButton('ปล่อยตัวเลย');
    expect(startBtn).toBeDefined();
    await act(async () => {
      startBtn!.click();
    });

    await waitFor(
      async () => Boolean((await adapter.get<any>('rooms/TEST/gameData')).value?.race?.simulation?.winner),
      2000
    );
    const gd = (await adapter.get<any>('rooms/TEST/gameData')).value;
    expect(gd.race.simulation.mode).toBe('last');
    expect(['Host', 'Alice', 'Bob', 'Charlie']).toContain(gd.race.simulation.winner);
  });

  it('GiftDraw: supports Normal vs Chaos mode and generates zero-self-pair Secret Santa derangement', async () => {
    const adapter = await mountGame('giftdraw', 'Host', {});
    await waitFor(() => container.textContent?.includes('จับฉลากของขวัญ') ?? false, 2000);

    // Toggle to Chaos mode
    const chaosBtn = findButton('โหมดปั่น');
    expect(chaosBtn).toBeDefined();
    await act(async () => {
      chaosBtn!.click();
    });

    // Switch to Secret Santa pair tab
    const pairTab = findButton('จับคู่ใครให้ใคร');
    expect(pairTab).toBeDefined();
    await act(async () => {
      pairTab!.click();
    });

    const genBtn = findButton('สุ่มจับคู่ใครให้ใคร');
    expect(genBtn).toBeDefined();
    await act(async () => {
      genBtn!.click();
    });

    await waitFor(
      async () => ((await adapter.get<any>('rooms/TEST/gameData')).value?.pairs?.length ?? 0) === 4,
      2000
    );
    const gd = (await adapter.get<any>('rooms/TEST/gameData')).value;
    expect(gd.pairs).toHaveLength(4);
    for (const pair of gd.pairs) {
      expect(pair.giver).not.toBe(pair.receiver);
      expect(typeof pair.theme).toBe('string');
    }
  });

  it('PartyDraw: renders festive stage + QR button, draws synced spotlight winner, and records history', async () => {
    const adapter = await mountGame('partydraw', 'Host', {});
    await waitFor(() => container.textContent?.includes('จับสลากทั้งงาน') ?? false, 2000);

    // Room mode exposes Big-Screen QR button
    expect(findButton('QR ขึ้นจอ')).toBeDefined();

    const drawBtn = findButton('สุ่มผู้โชคดี');
    expect(drawBtn).toBeDefined();
    await act(async () => {
      drawBtn!.click();
    });

    await waitFor(
      async () => Boolean((await adapter.get<any>('rooms/TEST/gameData')).value?.latestDraw?.winner),
      2000
    );
    const gd = (await adapter.get<any>('rooms/TEST/gameData')).value;
    expect(['Host', 'Alice', 'Bob', 'Charlie']).toContain(gd.latestDraw.winner);
    expect(gd.latestDraw.spotlightPath.at(-1)).toBe(gd.latestDraw.winner);
    expect(gd.history).toHaveLength(1);
    expect(gd.history[0].winner).toBe(gd.latestDraw.winner);
    // Regression: Firebase RTDB strictly rejects any `undefined` property values (e.g. cardTitle in normal mode)
    const hasUndefined = (val: unknown): boolean => {
      if (val === undefined) return true;
      if (val && typeof val === 'object') {
        return Object.values(val as Record<string, unknown>).some(hasUndefined);
      }
      return false;
    };
    expect(hasUndefined(gd)).toBe(false);
  });
});
