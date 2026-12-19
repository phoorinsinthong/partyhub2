// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useDisconnectWatchdog, DISCONNECT_WATCHDOG_GRACE_MS } from './useDisconnectWatchdog';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe('useDisconnectWatchdog', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  it('does nothing while the subject seat is online', async () => {
    const onTrigger = vi.fn();
    function Probe() {
      useDisconnectWatchdog({
        enabled: true,
        subject: 'Alice',
        players: { Alice: { online: true } },
        onTrigger,
      });
      return null;
    }

    await act(async () => {
      root.render(<Probe />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DISCONNECT_WATCHDOG_GRACE_MS * 2);
    });
    expect(onTrigger).not.toHaveBeenCalled();
  });

  it('triggers immediately when the subject seat has left the room', async () => {
    const onTrigger = vi.fn();
    function Probe() {
      useDisconnectWatchdog({
        enabled: true,
        subject: 'Alice',
        players: { Bob: { online: true } },
        onTrigger,
      });
      return null;
    }

    await act(async () => {
      root.render(<Probe />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(onTrigger).toHaveBeenCalledTimes(1);
  });

  it('waits the grace window for an offline seat and cancels if they reconnect', async () => {
    const onTrigger = vi.fn();
    function Probe({ online }: { online: boolean }) {
      useDisconnectWatchdog({
        enabled: true,
        subject: 'Alice',
        players: { Alice: { online } },
        onTrigger,
      });
      return null;
    }

    await act(async () => {
      root.render(<Probe online={false} />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DISCONNECT_WATCHDOG_GRACE_MS - 1000);
    });
    expect(onTrigger).not.toHaveBeenCalled();

    // Reconnect before grace window expires -> cancels timer
    await act(async () => {
      root.render(<Probe online={true} />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(onTrigger).not.toHaveBeenCalled();

    // Go offline again -> fires after full grace window
    await act(async () => {
      root.render(<Probe online={false} />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DISCONNECT_WATCHDOG_GRACE_MS);
    });
    expect(onTrigger).toHaveBeenCalledTimes(1);
  });
});
