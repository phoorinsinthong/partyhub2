import { describe, it, expect } from 'vitest';
import {
  parseNamesInput,
  pickRandomItem,
  createDerangement,
  generateRaceSimulation,
  buildSpotlightPath,
} from './randomizerLogic';

describe('randomizerLogic — Pure Domain Rules', () => {
  it('parseNamesInput splits newlines and commas, trims whitespace, and deduplicates', () => {
    const result = parseNamesInput('บีม, พลอย\nต้น,  บีม \n\n ฟ้า, , เจมส์');
    expect(result).toEqual(['บีม', 'พลอย', 'ต้น', 'ฟ้า', 'เจมส์']);
  });

  it('pickRandomItem returns null on empty array and deterministic item with seeded rng', () => {
    expect(pickRandomItem([])).toBeNull();
    expect(pickRandomItem(['A', 'B', 'C'], () => 0.5)).toBe('B');
  });

  it('createDerangement guarantees zero self-assignments and covers every participant', () => {
    const names = ['บีม', 'พลอย', 'ต้น', 'ฟ้า', 'เจมส์'];
    for (let trial = 0; trial < 30; trial++) {
      const pairs = createDerangement(names, { chaosMode: false });
      expect(pairs).toHaveLength(names.length);
      const givers = new Set(pairs.map((p) => p.giver));
      const receivers = new Set(pairs.map((p) => p.receiver));
      expect(givers.size).toBe(names.length);
      expect(receivers.size).toBe(names.length);
      for (const p of pairs) {
        expect(p.giver).not.toBe(p.receiver);
        expect(p.theme).toBeUndefined();
      }
    }
  });

  it('createDerangement attaches funny gift theme only when chaosMode is true', () => {
    const pairs = createDerangement(['A', 'B', 'C'], { chaosMode: true, rng: () => 0.25 });
    expect(pairs).toHaveLength(3);
    for (const p of pairs) {
      expect(p.giver).not.toBe(p.receiver);
      expect(typeof p.theme).toBe('string');
      expect(p.theme!.length).toBeGreaterThan(5);
    }
  });

  it('createDerangement returns empty array when fewer than 2 unique names', () => {
    expect(createDerangement(['คนเดียว'])).toEqual([]);
    expect(createDerangement(['ซ้ำ', 'ซ้ำ'])).toEqual([]);
  });

  it('generateRaceSimulation finishes all racers and honors first vs last winner mode', () => {
    const names = ['บีม', 'พลอย', 'ต้น', 'ฟ้า'];
    let seed = 0.13;
    const fakeRng = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    const simFirst = generateRaceSimulation(names, 'first', fakeRng);
    expect(simFirst.racers).toHaveLength(4);
    expect(simFirst.finishOrder).toHaveLength(4);
    expect(simFirst.winner).toBe(simFirst.finishOrder[0]);
    expect(simFirst.frames.length).toBeGreaterThan(3);
    expect(simFirst.frames.some((f) => Boolean(f.eventText))).toBe(true);

    const simLast = generateRaceSimulation(names, 'last', fakeRng);
    expect(simLast.finishOrder).toHaveLength(4);
    expect(simLast.winner).toBe(simLast.finishOrder[simLast.finishOrder.length - 1]);
  });

  it('buildSpotlightPath always ends on the winner and handles 0/1/many participants', () => {
    expect(buildSpotlightPath([], 'A')).toEqual([]);
    expect(buildSpotlightPath(['A'], 'A')).toEqual(['A']);

    const pool = ['บีม', 'พลอย', 'ต้น', 'ฟ้า'];
    const path = buildSpotlightPath(pool, 'ต้น', 14, () => 0.3);
    expect(path).toHaveLength(14);
    expect(path[path.length - 1]).toBe('ต้น');
    for (let i = 1; i < path.length - 1; i++) {
      expect(path[i]).not.toBe(path[i - 1]);
    }
  });
});
