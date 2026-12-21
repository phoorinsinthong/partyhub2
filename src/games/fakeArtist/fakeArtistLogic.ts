import { WORD_CATEGORIES, ALL_WORDS } from './fakeArtistData';

export const shuffle = <T>(arr: T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export const findCategoryLabel = (word: string): string => {
  if (!word) return '';
  for (const cat of Object.values(WORD_CATEGORIES)) {
    if (cat.words.includes(word)) return cat.label;
  }
  return '';
};

export const countSyllables = (text: string): number => {
  if (!text) return 0;
  const words = text.split(/[\s-]+/).filter(Boolean);
  let total = 0;
  for (const w of words) {
    if (/^[a-zA-Z]+$/.test(w)) {
      const engVowels = w.match(/[aeiouyAEIOUY]+/g);
      total += engVowels ? engVowels.length : 1;
      continue;
    }

    let temp = w;
    // 1. Group Thai vowel clusters that count as 1 syllable
    temp = temp.replace(/เ[ก-ฮ]{1,2}ีย/g, 'A');
    temp = temp.replace(/เ[ก-ฮ]{1,2}ือ/g, 'A');
    temp = temp.replace(/เ[ก-ฮ]{1,2}า/g, 'A');
    temp = temp.replace(/[ก-ฮ]{1,2}ัว/g, 'A');
    // Tone-marked implicit-vowel syllable (e.g. ส้ม, ต้ม, ร่ม)
    temp = temp.replace(/(?<![เแโใไ])[ก-ฮ][่-๋][ก-ฮ](?![ะ-ู])/g, 'A');

    // 2. Count visible Thai vowels + grouped markers (A) + ฤ
    const vowels = temp.match(/(?:A|\u0E30|\u0E31|\u0E32|\u0E33|\u0E34|\u0E35|\u0E36|\u0E37|\u0E38|\u0E39|\u0E40|\u0E41|\u0E42|\u0E43|\u0E44|\u0E45|\u0E47|\u0E4D|\u0E24)/g) || [];
    let count = vowels.length;

    // 3. Handle implicit vowels (no visible vowels)
    if (count === 0 && w.length > 0) {
      const clean = w.replace(/[ก-ฮ]์/g, '').replace(/[\u0E01-\u0E2E](?:\u0E30|\u0E31|\u0E32|\u0E33|\u0E34|\u0E35|\u0E36|\u0E37|\u0E38|\u0E39|\u0E40|\u0E41|\u0E42|\u0E43|\u0E44|\u0E47|\u0E4D)์/g, '');
      count = Math.max(1, clean.length - 1);
    }
    total += count;
  }
  return total;
};

export const getRandomWord = (category: string, usedWords: string[] = []): string => {
  let pool = category === 'random' ? ALL_WORDS : WORD_CATEGORIES[category as keyof typeof WORD_CATEGORIES]?.words || ALL_WORDS;
  
  // Filter out used words if possible
  const availableWords = pool.filter(w => !usedWords.includes(w));
  if (availableWords.length > 0) {
    pool = availableWords;
  }
  
  return pool[Math.floor(Math.random() * pool.length)];
};
