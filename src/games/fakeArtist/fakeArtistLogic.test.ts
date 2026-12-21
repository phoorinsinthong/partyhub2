import { describe, it, expect } from 'vitest';
import { shuffle, countSyllables, findCategoryLabel, getRandomWord } from './fakeArtistLogic';
import { WORD_CATEGORIES, ALL_WORDS } from './fakeArtistData';

describe('FakeArtist Logic', () => {
  describe('shuffle', () => {
    it('returns the same elements (permutation)', () => {
      const input = ['a', 'b', 'c', 'd', 'e'];
      const out = shuffle(input);
      expect(out).toHaveLength(input.length);
      expect([...out].sort()).toEqual([...input].sort());
    });

    it('does not mutate the input array', () => {
      const input = ['x', 'y', 'z'];
      shuffle(input);
      expect(input).toEqual(['x', 'y', 'z']);
    });
  });

  describe('countSyllables', () => {
    it('returns 0 for an empty string', () => {
      expect(countSyllables('')).toBe(0);
    });

    it('returns at least 1 for any non-empty word and counts Thai tone-marked syllables accurately', () => {
      expect(countSyllables('แมว')).toBe(1);
      expect(countSyllables('ส้มตำ')).toBe(2);
      expect(countSyllables('พิซซ่า')).toBe(2);
    });
  });

  describe('findCategoryLabel', () => {
    it('finds Thai category label for catalog words and returns empty string for unknown words', () => {
      expect(findCategoryLabel('พิซซ่า')).toBe('อาหาร');
      expect(findCategoryLabel('ส้มตำ')).toBe('อาหาร');
      expect(findCategoryLabel('คำที่ไม่มีในระบบ')).toBe('');
    });
  });

  describe('getRandomWord', () => {
    it('returns a word from the requested category', () => {
      const word = getRandomWord('animals');
      expect(WORD_CATEGORIES.animals.words).toContain(word);
    });

    it('returns a word from the full pool when category is random', () => {
      const word = getRandomWord('random');
      expect(ALL_WORDS).toContain(word);
    });

    it('falls back to the full pool for an unknown category', () => {
      const word = getRandomWord('nonexistent');
      expect(ALL_WORDS).toContain(word);
    });

    it('avoids words already used when possible', () => {
      // Replace randomness so we can assert deterministically by using a pool
      // where all-but-one words are "used".
      const pool = WORD_CATEGORIES.places.words;
      const used = pool.slice(0, pool.length - 1);
      const word = getRandomWord('places', used);
      expect(pool).toContain(word);
      expect(used).not.toContain(word);
    });
  });
});
