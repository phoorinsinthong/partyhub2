// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useActionGuard } from './useActionGuard';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe('useActionGuard', () => {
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

  it('blocks concurrent double-taps and always releases even when the action throws', async () => {
    let guard!: ReturnType<typeof useActionGuard>;
    function Probe() {
      guard = useActionGuard('round-1');
      return null;
    }

    await act(async () => {
      root.render(<Probe />);
    });

    let resolveFirst!: () => void;
    const fn = vi.fn(() => new Promise<void>((r) => { resolveFirst = r; }));

    let p1!: Promise<void | undefined>;
    let p2!: Promise<void | undefined>;
    await act(async () => {
      p1 = guard.runGuarded(fn);
      p2 = guard.runGuarded(fn); // dropped while in-flight
    });

    expect(fn).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveFirst();
      await Promise.all([p1, p2]);
    });

    // Rejecting action still releases the lock so subsequent taps succeed
    const failing = vi.fn(async () => { throw new Error('network'); });
    await act(async () => {
      await expect(guard.runGuarded(failing)).rejects.toThrow('network');
    });

    const after = vi.fn(async () => 'ok');
    let res: string | undefined;
    await act(async () => {
      res = await guard.runGuarded(after);
    });
    expect(res).toBe('ok');
  });
});
