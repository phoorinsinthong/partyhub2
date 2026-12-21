// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import PwaUpdateBanner from './PwaUpdateBanner';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe('PwaUpdateBanner', () => {
  let container: HTMLDivElement;
  let root: Root;
  const originalServiceWorker = navigator.serviceWorker;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    Object.defineProperty(navigator, 'serviceWorker', {
      value: originalServiceWorker,
      configurable: true,
    });
  });

  function mockServiceWorker(hasController: boolean) {
    const target = new EventTarget();
    Object.defineProperty(target, 'controller', {
      value: hasController ? {} : null,
      configurable: true,
    });
    Object.defineProperty(navigator, 'serviceWorker', {
      value: target,
      configurable: true,
    });
    return target;
  }

  it('stays hidden on a fresh visit with no active controller', () => {
    const sw = mockServiceWorker(false);

    act(() => {
      root.render(<PwaUpdateBanner />);
    });
    act(() => {
      sw.dispatchEvent(new Event('controllerchange'));
    });

    expect(container.textContent).toBe('');
  });

  it('shows Thai update banner on controllerchange and supports dismiss', () => {
    const sw = mockServiceWorker(true);

    act(() => {
      root.render(<PwaUpdateBanner />);
    });
    expect(container.textContent).toBe('');

    act(() => {
      sw.dispatchEvent(new Event('controllerchange'));
    });
    expect(container.textContent).toContain('มีเวอร์ชันใหม่พร้อมใช้งาน');
    expect(container.textContent).toContain('รีเฟรช');

    const dismissBtn = container.querySelector('button[aria-label="ปิดการแจ้งเตือนเวอร์ชันใหม่"]') as HTMLButtonElement;
    expect(dismissBtn).toBeTruthy();
    act(() => {
      dismissBtn.click();
    });
    expect(container.textContent).toBe('');
  });
});
