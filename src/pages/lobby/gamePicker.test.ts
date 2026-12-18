import { describe, it, expect } from 'vitest';
import { pickRandomEligibleGame, type GameOption } from './gamePicker';

const SAMPLE_GAMES: GameOption[] = [
  { id: 'drinking', name: 'วงเหล้า', icon: '🍺', minPlayers: 1 },
  { id: 'drawing', name: 'วาดรูปทายคำ', icon: '🎨', minPlayers: 2 },
  { id: 'spyfall', name: 'สปายฟอล', icon: '🕵️‍♂️', minPlayers: 3 },
  { id: 'werewolf', name: 'หมาป่า', icon: '🐺', minPlayers: 4 },
];

describe('pickRandomEligibleGame', () => {
  it('filters strictly by minPlayers <= playerCount', () => {
    const picked = pickRandomEligibleGame(SAMPLE_GAMES, 2, undefined, () => 0.99);
    expect(picked?.id).toBe('drawing'); // never spyfall (3) or werewolf (4)
  });

  it('avoids repeating currentGameId when multiple eligible games exist', () => {
    const picked = pickRandomEligibleGame(SAMPLE_GAMES, 2, 'drinking', () => 0);
    expect(picked?.id).toBe('drawing');
  });

  it('returns the only eligible game even if it matches currentGameId', () => {
    const picked = pickRandomEligibleGame(SAMPLE_GAMES, 1, 'drinking', () => 0);
    expect(picked?.id).toBe('drinking');
  });

  it('returns null when no games are eligible', () => {
    expect(pickRandomEligibleGame(SAMPLE_GAMES, 0)).toBeNull();
  });
});
