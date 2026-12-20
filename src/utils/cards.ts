// src/utils/cards.ts

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type CardValue = '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A' | '2';

export interface Card {
  id: string;
  suit: Suit;
  value: CardValue;
  suitRank: number;
  valueRank: number;
}

export interface PlayResult {
  type: string;
  highestCard: Card;
  count: number;
}

export interface TableState {
  cards: Card[];
  type: PlayResult;
  highestCard: Card;
}

export interface GameSettings {
  allowStraight: boolean;
  enableBomb: boolean;
}

export const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
export const VALUES: CardValue[] = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];

// Slaves rankings: Spades > Hearts > Diamonds > Clubs
// Actually, in Thai Slaves (สลาฟ): โพดำ > โพแดง > ข้าวหลามตัด > ดอกจิก
export const SUIT_RANKS: Record<Suit, number> = {
  'spades': 4,
  'hearts': 3,
  'diamonds': 2,
  'clubs': 1,
};

// Slaves values: 2 is highest, 3 is lowest
export const VALUE_RANKS: Record<CardValue, number> = {
  '3': 1, '4': 2, '5': 3, '6': 4, '7': 5, '8': 6, '9': 7, '10': 8,
  'J': 9, 'Q': 10, 'K': 11, 'A': 12, '2': 13
};

// Generate a standard 52-card deck
export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const value of VALUES) {
      deck.push({
        id: `${value}_of_${suit}`,
        suit,
        value,
        suitRank: SUIT_RANKS[suit],
        valueRank: VALUE_RANKS[value],
      });
    }
  }
  return deck;
}

// Shuffle deck using Fisher-Yates algorithm
export function shuffleDeck(deck: Card[]): Card[] {
  const newDeck = [...deck];
  for (let i = newDeck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newDeck[i], newDeck[j]] = [newDeck[j], newDeck[i]];
  }
  return newDeck;
}

// Sort cards for Slaves (from lowest to highest)
export function sortCardsSlaves(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => {
    if (a.valueRank !== b.valueRank) {
      return a.valueRank - b.valueRank;
    }
    return a.suitRank - b.suitRank;
  });
}

// Calculate Blackjack score
export function calculateBlackjackScore(hand: Card[]): number {
  return evaluateBlackjackHand(hand).score;
}

export interface BlackjackHandEval {
  score: number;
  isSoft: boolean;
  isBlackjack: boolean;
  isBust: boolean;
}

export function evaluateBlackjackHand(hand: Card[]): BlackjackHandEval {
  if (!hand || hand.length === 0) {
    return { score: 0, isSoft: false, isBlackjack: false, isBust: false };
  }
  let score = 0;
  let aces = 0;

  for (const card of hand) {
    if (['J', 'Q', 'K'].includes(card.value)) {
      score += 10;
    } else if (card.value === 'A') {
      aces += 1;
      score += 11;
    } else {
      score += parseInt(card.value, 10);
    }
  }

  // Demote Aces from 11 to 1 while busted
  while (score > 21 && aces > 0) {
    score -= 10;
    aces -= 1;
  }

  return {
    score,
    isSoft: aces > 0 && score <= 21,
    isBlackjack: hand.length === 2 && score === 21,
    isBust: score > 21,
  };
}

export type BlackjackOutcome = 'blackjack' | 'win' | 'lose' | 'push';

export function compareBlackjackHands(playerHand: Card[], dealerHand: Card[]): BlackjackOutcome {
  const player = evaluateBlackjackHand(playerHand);
  const dealer = evaluateBlackjackHand(dealerHand);

  if (player.isBust) return 'lose';
  if (player.isBlackjack && dealer.isBlackjack) return 'push';
  if (player.isBlackjack) return 'blackjack';
  if (dealer.isBlackjack) return 'lose';
  if (dealer.isBust) return 'win';
  if (player.score > dealer.score) return 'win';
  if (player.score < dealer.score) return 'lose';
  return 'push';
}

// --- PokDeng Logic (Thai standard, see ADR-0002) ---
// Order: Pok 9 > Pok 8 > Tong (ตอง) > Straight Flush (สเตรทฟลัช) >
//        Straight (เรียง) > Sam Lueng (เซียน) > Normal points (0–9).
// Three cards of the same suit (non-straight) = normal points x 3 เด้ง.
// Equal weight = Push (เจ๊า); deng multiplies payout only, never breaks ties.
export const calculatePokDeng = (cards: Card[]) => {
  if (!cards || cards.length === 0) return { score: 0, deng: 1, type: 'Normal', weight: 0, isPok: false };

  const valueOrder: Record<string, number> = {
    'A': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13,
  };

  const getVal = (c: Card): number => {
    if (['10', 'J', 'Q', 'K'].includes(c.value)) return 0;
    if (c.value === 'A') return 1;
    return parseInt(c.value, 10);
  };

  const total = cards.reduce((sum: number, c: Card) => sum + getVal(c), 0);
  const score = total % 10;

  let deng = 1;
  let type = 'Normal';
  let weight = score;
  let isPok = false;

  // 2 Cards
  if (cards.length === 2) {
    const isSameSuit = cards[0].suit === cards[1].suit;
    const isSameVal = cards[0].value === cards[1].value;
    if (isSameSuit || isSameVal) deng = 2;

    if (score >= 8) {
      type = `ป๊อก ${score}`;
      weight = score === 9 ? 100 : 90;
      isPok = true;
    }
  }
  // 3 Cards
  else if (cards.length === 3) {
    const isSameSuit = cards[0].suit === cards[1].suit && cards[1].suit === cards[2].suit;
    const isTong = cards[0].value === cards[1].value && cards[1].value === cards[2].value;
    const isFace = ['J', 'Q', 'K'].includes(cards[0].value)
      && ['J', 'Q', 'K'].includes(cards[1].value)
      && ['J', 'Q', 'K'].includes(cards[2].value);

    const sortedValues = cards.map(c => valueOrder[c.value]).sort((a, b) => a - b);
    const isStraight =
      (sortedValues[0] + 1 === sortedValues[1] && sortedValues[1] + 1 === sortedValues[2]) ||
      (sortedValues[0] === 1 && sortedValues[1] === 12 && sortedValues[2] === 13);

    if (isTong) {
      return { score, deng: 5, type: 'ตอง', weight: 80, isPok: false };
    }
    if (isStraight && isSameSuit) {
      return { score, deng: 5, type: 'สเตรทฟลัช', weight: 70, isPok: false };
    }
    if (isStraight) {
      return { score, deng: 3, type: 'เรียง', weight: 60, isPok: false };
    }
    if (isFace) {
      return { score, deng: 3, type: 'เซียน (สามเหลือง)', weight: 50, isPok: false };
    }
    if (isSameSuit) {
      deng = 3;
    }
  }

  return { score, deng, type, weight, isPok };
};

export function comparePokDengHands(playerCards: Card[], dealerCards: Card[]): 'win' | 'lose' | 'push' {
  const player = calculatePokDeng(playerCards);
  const dealer = calculatePokDeng(dealerCards);
  if (player.weight > dealer.weight) return 'win';
  if (player.weight < dealer.weight) return 'lose';
  return 'push';
}

// --- Slaves Logic ---
export const analyzePlay = (cards: Card[]): PlayResult | null => {
  if (!cards || cards.length === 0) return null;
  const sorted = sortCardsSlaves(cards);
  const highestCard = sorted[sorted.length - 1];

  const isSameValue = sorted.every(c => c.valueRank === sorted[0].valueRank);
  
  if (isSameValue) {
    if (cards.length === 1) return { type: 'single', highestCard, count: 1 };
    if (cards.length === 2) return { type: 'pair', highestCard, count: 2 };
    if (cards.length === 3) return { type: 'triple', highestCard, count: 3 };
    if (cards.length === 4) return { type: 'quad', highestCard, count: 4 };
  }

  if (cards.length >= 3) {
    // '2' (valueRank 13) is never part of a straight
    const containsTwo = sorted.some(c => c.value === '2');
    let isStraight = !containsTwo;
    for (let i = 0; isStraight && i < sorted.length - 1; i++) {
      if (sorted[i].valueRank + 1 !== sorted[i + 1].valueRank) {
        isStraight = false;
      }
    }
    const isFlush = sorted.every(c => c.suit === sorted[0].suit);
    if (isStraight) {
      return {
        type: isFlush ? 'straight_flush' : 'straight',
        highestCard,
        count: cards.length,
      };
    }
  }

  return null;
};

export const validatePlay = (selectedCards: Card[], table: TableState | null, settings: GameSettings): boolean => {
  const play = analyzePlay(selectedCards);
  if (!play) return false;

  if (!settings.allowStraight && (play.type === 'straight' || play.type === 'straight_flush')) {
    return false;
  }

  if (!table || table.cards.length === 0) return true;

  // Classic Thai Slaves cuts (ADR-0002):
  // - Triple (ตอง) cuts Single (ใบเดี่ยว)
  // - Quad (โฟร์) cuts Pair (คู่)
  if (settings.enableBomb) {
    if (play.type === 'triple' && table.type.type === 'single') return true;
    if (play.type === 'quad' && table.type.type === 'pair') return true;
  }

  if (play.count !== table.type.count || play.type !== table.type.type) {
    return false;
  }

  if (play.highestCard.valueRank > table.highestCard.valueRank) return true;
  if (play.highestCard.valueRank === table.highestCard.valueRank) {
    return play.highestCard.suitRank > table.highestCard.suitRank;
  }

  return false;
};

// Get display symbol and color for suit
export function getSuitInfo(suit: Suit) {
  switch (suit) {
    case 'spades': return { symbol: '♠', color: 'text-stone-800', rawColor: '#292524' };
    case 'hearts': return { symbol: '♥', color: 'text-red-500', rawColor: '#ef4444' };
    case 'diamonds': return { symbol: '♦', color: 'text-red-500', rawColor: '#ef4444' };
    case 'clubs': return { symbol: '♣', color: 'text-stone-800', rawColor: '#292524' };
    default: return { symbol: '?', color: 'text-stone-500', rawColor: '#78716c' };
  }
}
