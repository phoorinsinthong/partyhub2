import { describe, it, expect } from 'vitest';
import { getSharedWinners, isSharedWinner } from './scoring';

describe('Shared Winners scoring utilities', () => {
  it('returns all players tied at the highest positive score', () => {
    const scores = { Alice: 30, Bob: 30, Charlie: 15 };
    expect(getSharedWinners(scores)).toEqual(['Alice', 'Bob']);
    expect(isSharedWinner(scores, 'Alice')).toBe(true);
    expect(isSharedWinner(scores, 'Bob')).toBe(true);
    expect(isSharedWinner(scores, 'Charlie')).toBe(false);
  });

  it('returns empty array when all scores are zero', () => {
    expect(getSharedWinners({ Alice: 0, Bob: 0 })).toEqual([]);
    expect(isSharedWinner({ Alice: 0, Bob: 0 }, 'Alice')).toBe(false);
  });
});
