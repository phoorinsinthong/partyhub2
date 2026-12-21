import { describe, it, expect } from 'vitest';
import {
  checkWinCondition,
  handleDeathSideEffects,
  resolveNightActions,
  nightActionKey
} from './werewolfLogic';

describe('nightActionKey', () => {
  it('should map wolf variants onto the shared pack kill slot', () => {
    expect(nightActionKey('wolf_cub')).toBe('werewolf');
    expect(nightActionKey('alpha_wolf')).toBe('werewolf');
    expect(nightActionKey('lone_wolf')).toBe('werewolf');
  });

  it('should keep mystic_wolf separate (its nightly action is an inspection)', () => {
    expect(nightActionKey('mystic_wolf')).toBe('mystic_wolf');
  });

  it('should leave non-wolf roles untouched', () => {
    expect(nightActionKey('seer')).toBe('seer');
    expect(nightActionKey('werewolf')).toBe('werewolf');
  });
});

describe('Werewolf Win Conditions', () => {
  it('should award victory to Villagers when all Wolves are dead', () => {
    const players = {
      'Alice': { role: 'villager', isAlive: true },
      'Bob': { role: 'werewolf', isAlive: false },
      'Charlie': { role: 'seer', isAlive: true }
    };
    expect(checkWinCondition(players)).toBe('villager');
  });

  it('should award victory to Wolves when they outnumber Villagers', () => {
    const players = {
      'Alice': { role: 'villager', isAlive: true },
      'Bob': { role: 'werewolf', isAlive: true },
      'Charlie': { role: 'werewolf', isAlive: true }
    };
    expect(checkWinCondition(players)).toBe('werewolf');
  });

  it('should award victory to Serial Killer when they are the last one alive', () => {
    const players = {
      'Alice': { role: 'serial_killer', isAlive: true },
      'Bob': { role: 'villager', isAlive: false },
      'Charlie': { role: 'werewolf', isAlive: false }
    };
    expect(checkWinCondition(players)).toBe('independent');
  });
});

describe('Werewolf Role Abilities (TDD)', () => {
  describe('Cupid & Lovers', () => {
    it('should kill the other lover when one dies', () => {
      const players = {
        'Alice': { role: 'villager', isAlive: true },
        'Bob': { role: 'villager', isAlive: true },
        'Charlie': { role: 'villager', isAlive: true }
      };
      const gameState = {
        players,
        lovers: { player1: 'Alice', player2: 'Bob' }
      };

      const result = handleDeathSideEffects('Alice', gameState);
      expect(result.players['Alice'].isAlive).toBe(false);
      expect(result.players['Bob'].isAlive).toBe(false); 
    });
  });

  describe('Bodyguard', () => {
    it('should protect a target from being killed by werewolves', () => {
      const players = {
        'Alice': { role: 'villager', isAlive: true },
        'Bob': { role: 'bodyguard', isAlive: true }
      };
      const nightActions = {
        werewolfTarget: 'Alice',
        bodyguardTarget: 'Alice'
      };
      const gameState = { players };

      const result = resolveNightActions(nightActions, gameState);
      expect(result.players['Alice'].isAlive).toBe(true); 
      expect(result.finalEliminated).toBe(null);
    });
  });

  describe('Witch', () => {
    it('should heal a target targeted by werewolves', () => {
      const players = {
        'Alice': { role: 'villager', isAlive: true },
        'Wolf': { role: 'werewolf', isAlive: true }
      };
      const nightActions = {
        werewolfTarget: 'Alice',
        witchHealTarget: 'Alice'
      };
      const gameState = { players };

      const result = resolveNightActions(nightActions, gameState);
      expect(result.players['Alice'].isAlive).toBe(true);
    });

    it('should poison a target', () => {
      const players = {
        'Alice': { role: 'villager', isAlive: true },
        'Bob': { role: 'villager', isAlive: true }
      };
      const nightActions = {
        witchPoisonTarget: 'Bob'
      };
      const gameState = { players };

      const result = resolveNightActions(nightActions, gameState);
      expect(result.players['Bob'].isAlive).toBe(false);
      expect(result.finalEliminated).toContain('Bob');
    });
  });

  describe('Spellcaster', () => {
    it('should silence a target', () => {
      const players = {
        'Alice': { role: 'villager', isAlive: true }
      };
      const nightActions = {
        spellcasterTarget: 'Alice'
      };
      const gameState = { players };

      const result = resolveNightActions(nightActions, gameState);
      expect(result.players['Alice'].status.silenced).toBe(true);
    });
  });

  describe('Hunter & Lovers Night Resolution', () => {
    it('should set hunterPending when hunter dies', () => {
      const players = {
        'Alice': { role: 'hunter', isAlive: true },
        'Bob': { role: 'villager', isAlive: true }
      };
      const gameState = { players };

      const result = handleDeathSideEffects('Alice', gameState);
      expect(result.players['Alice'].isAlive).toBe(false);
      expect(result.hunterPending).toBe('Alice');
    });

    it('includes chained Lover deaths in finalEliminated during resolveNightActions', () => {
      const players = {
        'Alice': { role: 'villager', isAlive: true },
        'Bob': { role: 'seer', isAlive: true },
        'Wolf': { role: 'werewolf', isAlive: true },
      };
      const result = resolveNightActions(
        { werewolfTarget: 'Alice' },
        { players, lovers: { player1: 'Alice', player2: 'Bob' } }
      );
      expect(result.players['Alice'].isAlive).toBe(false);
      expect(result.players['Bob'].isAlive).toBe(false);
      expect(result.finalEliminated).toContain('Alice');
      expect(result.finalEliminated).toContain('Bob');
    });
  });
});
