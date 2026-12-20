// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import GameSelector from './GameSelector';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe('GameSelector — Game Library Search, Filter & Empty State', () => {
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

  function renderSelector(props: Partial<React.ComponentProps<typeof GameSelector>> = {}) {
    const onSelect = vi.fn();
    const onStart = vi.fn();
    const onTutorial = vi.fn();
    act(() => {
      root.render(
        <MemoryRouter>
          <GameSelector
            selectedGame="pokdeng"
            setSelectedGame={onSelect}
            setShowTutorial={onTutorial}
            handleStartGame={onStart}
            playersCount={4}
            vibrateLight={vi.fn()}
            {...props}
          />
        </MemoryRouter>
      );
    });
    return { onSelect, onStart, onTutorial };
  }

  it('filters games by Thai or English search query and shows an empty state with reset', () => {
    renderSelector();
    const input = container.querySelector('#game-library-search') as HTMLInputElement;
    expect(input).toBeTruthy();

    // Filter to ป๊อกเด้ง
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(input, 'ป๊อก');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(container.textContent).toContain('ป๊อกเด้ง');
    expect(container.textContent).not.toContain('คำนวณเร็ว');

    // Non-matching query -> empty state
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(input, 'ไม่มีเกมนี้แน่นอน');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(container.textContent).toContain('ไม่พบเกมที่ตรงกับ');

    const resetBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('แสดงเกมทั้งหมด')
    );
    expect(resetBtn).toBeDefined();
    act(() => {
      resetBtn!.click();
    });
    expect(container.textContent).toContain('คำนวณเร็ว');
  });

  it('filters by category tab and disables start when online players < minPlayers', () => {
    renderSelector({ selectedGame: 'werewolf', playersCount: 2 });

    const startBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('เริ่มเกม หมาป่า')
    ) as HTMLButtonElement | undefined;
    expect(startBtn).toBeDefined();
    expect(startBtn!.disabled).toBe(true);
    expect(container.textContent).toContain('อย่างน้อย 4 คน');

    // Click Casino & Cards category tab
    const casinoTab = Array.from(container.querySelectorAll('button[role="tab"]')).find((b) =>
      b.textContent?.includes('คาสิโน')
    );
    expect(casinoTab).toBeDefined();
    act(() => {
      casinoTab!.click();
    });
    expect(container.textContent).toContain('โป๊กเกอร์');
    expect(container.textContent).not.toContain('สปายฟอล');
  });
});
