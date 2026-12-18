// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useGameTimer } from './useGameTimer';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe('useGameTimer (deepened)', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  it('never emits a stale timeLeft=0 frame when transitioning from null/expired to a new timerEnd', async () => {
    const observed: Array<{ end: number | null; timeLeft: number; isExpired: boolean }> = [];
    const onExpire = vi.fn();

    function Probe({ timerEnd }: { timerEnd: number | null }) {
      const { timeLeft, isExpired } = useGameTimer(timerEnd, onExpire);
      observed.push({ end: timerEnd, timeLeft, isExpired });
      return null;
    }

    await act(async () => {
      root.render(<Probe timerEnd={null} />);
    });
    expect(observed[observed.length - 1]).toEqual({ end: null, timeLeft: 0, isExpired: false });

    // Switch immediately to a 60s timer — first render MUST already report 60, never 0!
    const nextEnd = Date.now() + 60000;
    await act(async () => {
      root.render(<Probe timerEnd={nextEnd} />);
    });

    const framesForNextEnd = observed.filter((o) => o.end === nextEnd);
    expect(framesForNextEnd.length).toBeGreaterThan(0);
    expect(framesForNextEnd[0].timeLeft).toBe(60);
    expect(framesForNextEnd[0].isExpired).toBe(false);
    expect(onExpire).not.toHaveBeenCalled();
  });

  it('latches onExpire to fire once per timerEnd and hands off across Host migration', async () => {
    const onExpire = vi.fn();
    const end = Date.now() + 2000;

    function Probe({ isHost }: { isHost: boolean }) {
      useGameTimer(end, isHost ? onExpire : null);
      return null;
    }

    await act(async () => {
      root.render(<Probe isHost={false} />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(onExpire).not.toHaveBeenCalled();

    // Becomes host after expiry -> deferred expiry fires exactly once
    await act(async () => {
      root.render(<Probe isHost={true} />);
    });
    expect(onExpire).toHaveBeenCalledTimes(1);

    // Extra re-render does not double-fire
    await act(async () => {
      root.render(<Probe isHost={true} />);
    });
    expect(onExpire).toHaveBeenCalledTimes(1);
  });
});
