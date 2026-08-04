import { describe, it, expect } from 'vitest';
import { countSyllables, getRandomWord, getMultipleRandomWords, getWordChoicesFromDifficulty } from './drawingLogic';
import { DRAWING_WORDS_TYPED as DRAWING_WORDS } from './drawingData';

describe('Drawing Logic', () => {
  describe('countSyllables', () => {
    it('returns 0 for an empty string', () => {
      expect(countSyllables('')).toBe(0);
    });

    it('returns at least 1 for any non-empty word', () => {
      expect(countSyllables('คน')).toBeGreaterThanOrEqual(1);
      expect(countSyllables('โรงเรียน')).toBeGreaterThanOrEqual(1);
    });
  });

  describe('getRandomWord', () => {
    it('returns a word from the requested difficulty', () => {
      const { word, difficulty } = getRandomWord('easy');
      expect(difficulty).toBe('easy');
      expect(DRAWING_WORDS.easy).toContain(word);
    });

    it('returns a word of a valid difficulty when difficulty is random', () => {
      const { word, difficulty } = getRandomWord('random');
      expect(Object.keys(DRAWING_WORDS)).toContain(difficulty);
      expect(DRAWING_WORDS[difficulty as keyof typeof DRAWING_WORDS]).toContain(word);
    });

    it('falls back to the easy word pool for an unknown difficulty', () => {
      const { word } = getRandomWord('nonexistent');
      expect(DRAWING_WORDS.easy).toContain(word);
    });
  });

  describe('getWordChoicesFromDifficulty', () => {
    it('returns the requested number of words for that difficulty', () => {
      const choices = getWordChoicesFromDifficulty('easy', 3);
      expect(choices.every(c => c.difficulty === 'easy')).toBe(true);
      expect(choices.every(c => DRAWING_WORDS.easy.includes(c.word))).toBe(true);
    });
  });

  describe('getMultipleRandomWords', () => {
    it('returns one word per requested difficulty', () => {
      const words = getMultipleRandomWords(['easy', 'medium', 'hard']);
      expect(words).toHaveLength(3);
      const diffs = words.map(w => w.difficulty).sort();
      expect(diffs).toEqual(['easy', 'hard', 'medium']);
    });
  });
});
