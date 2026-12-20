import { describe, it, expect } from 'vitest';
import {
  calculatePokDeng,
  comparePokDengHands,
  calculateBlackjackScore,
  evaluateBlackjackHand,
  compareBlackjackHands,
  analyzePlay,
  validatePlay,
  Card,
  TableState,
  Suit,
  CardValue,
} from './cards';

const makeCard = (value: CardValue, suit: Suit, valueRank = 1, suitRank = 1): Card => ({
  id: `${value}_of_${suit}`,
  value,
  suit,
  valueRank,
  suitRank,
});

describe('PokDeng Logic (Thai Standard — ADR-0002)', () => {
  it('calculates simple score', () => {
    const hand = [makeCard('3', 'spades'), makeCard('4', 'hearts')];
    const result = calculatePokDeng(hand);
    expect(result.score).toBe(7);
    expect(result.deng).toBe(1);
    expect(result.type).toBe('Normal');
    expect(result.isPok).toBe(false);
  });

  it('detects Pok 9 and Pok 8 with 2 cards', () => {
    const pok9 = calculatePokDeng([makeCard('4', 'spades'), makeCard('5', 'hearts')]);
    const pok8 = calculatePokDeng([makeCard('3', 'spades'), makeCard('5', 'hearts')]);
    expect(pok9.type).toBe('ป๊อก 9');
    expect(pok9.isPok).toBe(true);
    expect(pok8.type).toBe('ป๊อก 8');
    expect(pok9.weight).toBeGreaterThan(pok8.weight);
  });

  it('detects 2-deng with same suit or pair on 2 cards', () => {
    expect(calculatePokDeng([makeCard('A', 'hearts'), makeCard('4', 'hearts')]).deng).toBe(2);
    expect(calculatePokDeng([makeCard('4', 'hearts'), makeCard('4', 'spades')]).deng).toBe(2);
  });

  it('treats 3-card non-straight same suit as normal score with 3 เด้ง (loses to Pok)', () => {
    const flush3 = [makeCard('A', 'hearts'), makeCard('4', 'hearts'), makeCard('10', 'hearts')];
    const pok8 = [makeCard('3', 'spades'), makeCard('5', 'clubs')];
    const res = calculatePokDeng(flush3);
    expect(res.score).toBe(5);
    expect(res.deng).toBe(3);
    expect(res.type).toBe('Normal');
    expect(comparePokDengHands(flush3, pok8)).toBe('lose');
  });

  it('ranks Pok 9 > Pok 8 > Tong > Straight Flush > Straight > Sam Lueng > Normal', () => {
    const pok9 = [makeCard('4', 'spades'), makeCard('5', 'hearts')];
    const pok8 = [makeCard('3', 'spades'), makeCard('5', 'hearts')];
    const tong = [makeCard('7', 'spades'), makeCard('7', 'hearts'), makeCard('7', 'clubs')];
    const straightFlush = [makeCard('5', 'hearts'), makeCard('6', 'hearts'), makeCard('7', 'hearts')];
    const straight = [makeCard('5', 'hearts'), makeCard('6', 'spades'), makeCard('7', 'clubs')];
    const samLueng = [makeCard('J', 'spades'), makeCard('J', 'hearts'), makeCard('K', 'clubs')];
    const normal9 = [makeCard('2', 'spades'), makeCard('3', 'hearts'), makeCard('4', 'clubs')]; // 2-3-4 is straight, use 2-2-5 instead
    const plain9 = [makeCard('2', 'spades'), makeCard('2', 'hearts'), makeCard('5', 'clubs')];

    const w = (h: Card[]) => calculatePokDeng(h).weight;
    expect(w(pok9)).toBeGreaterThan(w(pok8));
    expect(w(pok8)).toBeGreaterThan(w(tong));
    expect(w(tong)).toBeGreaterThan(w(straightFlush));
    expect(w(straightFlush)).toBeGreaterThan(w(straight));
    expect(w(straight)).toBeGreaterThan(w(samLueng));
    expect(w(samLueng)).toBeGreaterThan(w(plain9));
    expect(w(normal9)).toBe(w(straight));
  });

  it('pushes (เจ๊า) when scores are equal regardless of deng', () => {
    const pair2Deng = [makeCard('A', 'hearts'), makeCard('A', 'spades')]; // 2 pts, 2 deng
    const normal1Deng = [makeCard('K', 'spades'), makeCard('2', 'clubs')]; // 2 pts, 1 deng
    expect(comparePokDengHands(pair2Deng, normal1Deng)).toBe('push');
  });
});

describe('Blackjack Logic', () => {
  it('calculates simple and soft Ace hands', () => {
    expect(calculateBlackjackScore([makeCard('10', 'spades'), makeCard('7', 'hearts')])).toBe(17);
    const soft17 = evaluateBlackjackHand([makeCard('A', 'spades'), makeCard('6', 'hearts')]);
    expect(soft17).toEqual({ score: 17, isSoft: true, isBlackjack: false, isBust: false });
    const hard15 = evaluateBlackjackHand([makeCard('A', 'spades'), makeCard('9', 'hearts'), makeCard('5', 'clubs')]);
    expect(hard15).toEqual({ score: 15, isSoft: false, isBlackjack: false, isBust: false });
  });

  it('prioritizes Natural Blackjack (2 cards) over 3-card 21 and pushes double Natural', () => {
    const natural = [makeCard('A', 'spades'), makeCard('K', 'hearts')];
    const threeCard21 = [makeCard('7', 'spades'), makeCard('7', 'hearts'), makeCard('7', 'clubs')];
    expect(compareBlackjackHands(natural, threeCard21)).toBe('blackjack');
    expect(compareBlackjackHands(threeCard21, natural)).toBe('lose');
    expect(compareBlackjackHands(natural, natural)).toBe('push');
  });
});

describe('Slaves Logic (Thai Classic — ADR-0002)', () => {
  const thaiSettings = { enableBomb: true, allowStraight: false };

  it('rejects K-A-2 as a straight even if allowStraight is true', () => {
    const ka2 = [
      makeCard('K', 'clubs', 11, 1),
      makeCard('A', 'hearts', 12, 3),
      makeCard('2', 'spades', 13, 4),
    ];
    expect(analyzePlay(ka2)).toBeNull();
  });

  it('allows Triple (ตอง) to cut a Single (ใบเดี่ยว) including 2♠', () => {
    const twoSpades = makeCard('2', 'spades', 13, 4);
    const table: TableState = {
      cards: [twoSpades],
      type: { type: 'single', highestCard: twoSpades, count: 1 },
      highestCard: twoSpades,
    };
    const triple3 = [
      makeCard('3', 'clubs', 1, 1),
      makeCard('3', 'diamonds', 1, 2),
      makeCard('3', 'hearts', 1, 3),
    ];
    expect(validatePlay(triple3, table, thaiSettings)).toBe(true);
  });

  it('allows Quad (โฟร์) to cut a Pair (คู่) but NOT a Triple', () => {
    const pair2 = [makeCard('2', 'hearts', 13, 3), makeCard('2', 'spades', 13, 4)];
    const pairTable: TableState = {
      cards: pair2,
      type: { type: 'pair', highestCard: pair2[1], count: 2 },
      highestCard: pair2[1],
    };
    const quad3 = [
      makeCard('3', 'clubs', 1, 1),
      makeCard('3', 'diamonds', 1, 2),
      makeCard('3', 'hearts', 1, 3),
      makeCard('3', 'spades', 1, 4),
    ];
    expect(validatePlay(quad3, pairTable, thaiSettings)).toBe(true);

    const tripleK = [
      makeCard('K', 'clubs', 11, 1),
      makeCard('K', 'diamonds', 11, 2),
      makeCard('K', 'hearts', 11, 3),
    ];
    const tripleTable: TableState = {
      cards: tripleK,
      type: { type: 'triple', highestCard: tripleK[2], count: 3 },
      highestCard: tripleK[2],
    };
    expect(validatePlay(quad3, tripleTable, thaiSettings)).toBe(false);
  });

  it('rejects straights under classic Thai settings', () => {
    const straight345 = [
      makeCard('3', 'clubs', 1, 1),
      makeCard('4', 'hearts', 2, 3),
      makeCard('5', 'spades', 3, 4),
    ];
    expect(validatePlay(straight345, null, thaiSettings)).toBe(false);
  });
});
