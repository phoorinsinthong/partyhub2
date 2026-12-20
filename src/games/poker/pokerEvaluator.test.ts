import { describe, it, expect } from 'vitest';
import { evaluatePokerHand, calculateSidePots } from './pokerEvaluator';

const c = (value: string, suit: string) => ({ value, suit });

describe('Poker Evaluator & Side Pots', () => {
  it('picks the highest remaining kicker for Four of a Kind even when a lower pair exists', () => {
    const holeWithKing = [c('A', 'spades'), c('K', 'hearts')];
    const holeWithQueen = [c('A', 'spades'), c('Q', 'hearts')];
    const board = [c('A', 'hearts'), c('A', 'diamonds'), c('A', 'clubs'), c('2', 'spades'), c('2', 'clubs')];

    const evalK = evaluatePokerHand(holeWithKing, board);
    const evalQ = evaluatePokerHand(holeWithQueen, board);

    expect(evalK.name).toBe('Four of a Kind');
    expect(evalQ.name).toBe('Four of a Kind');
    expect(evalK.score).toBeGreaterThan(evalQ.score);
  });

  it('detects wheel straight (A-2-3-4-5)', () => {
    const res = evaluatePokerHand([c('A', 'spades'), c('2', 'hearts')], [c('3', 'clubs'), c('4', 'diamonds'), c('5', 'spades')]);
    expect(res.name).toBe('Straight');
  });

  it('splits main and side pots accurately for short-stack all-ins', () => {
    const pots = calculateSidePots(
      { Shorty: 100, Alice: 300, Bob: 300, Folder: 50 },
      ['Folder']
    );
    // Main pot: 50 (Folder) + 100*3 = 350 eligible [Shorty, Alice, Bob]
    // Side pot: 200*2 = 400 eligible [Alice, Bob]
    expect(pots).toEqual([
      { amount: 350, eligiblePlayers: ['Shorty', 'Alice', 'Bob'] },
      { amount: 400, eligiblePlayers: ['Alice', 'Bob'] },
    ]);
  });
});
