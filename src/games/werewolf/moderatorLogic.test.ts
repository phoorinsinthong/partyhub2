import { describe, it, expect } from 'vitest';
import {
  type ModeratorPlayer,
  buildModeratorNightSteps,
  inspectTargetForRole,
  resolveModeratorNight,
  applyModeratorElimination,
} from './moderatorLogic';

function makePlayer(id: string, name: string, role: string, overrides: Partial<ModeratorPlayer> = {}): ModeratorPlayer {
  return {
    id,
    name,
    role,
    isAlive: true,
    isLovers: false,
    isSilenced: false,
    isProtected: false,
    notes: '',
    ...overrides,
  };
}

describe('WerewolfModerator logic', () => {
  it('builds night steps dynamically: Cupid only on Night 1, never wakes Hunter, splits unused Witch potions', () => {
    const players = [
      makePlayer('p1', 'Wolf', 'werewolf'),
      makePlayer('p2', 'Cupid', 'cupid'),
      makePlayer('p3', 'Witch', 'witch'),
      makePlayer('p4', 'Hunter', 'hunter'),
      makePlayer('p5', 'Seer', 'seer'),
      makePlayer('p6', 'BG', 'bodyguard'),
    ];

    const night1 = buildModeratorNightSteps(players, 1, { healUsed: false, poisonUsed: false });
    expect(night1).toEqual(['cupid', 'bodyguard', 'werewolf', 'witch_heal', 'witch_poison', 'seer']);
    expect(night1).not.toContain('hunter');

    const night2 = buildModeratorNightSteps(players, 2, { healUsed: true, poisonUsed: false });
    expect(night2).toEqual(['bodyguard', 'werewolf', 'witch_poison', 'seer']);
    expect(night2).not.toContain('cupid');
    expect(night2).not.toContain('witch_heal');
  });

  it('applies Werewolf kill at morning and respects Bodyguard protection', () => {
    const players = [
      makePlayer('p1', 'Wolf', 'werewolf'),
      makePlayer('p2', 'BG', 'bodyguard'),
      makePlayer('p3', 'Alice', 'villager'),
      makePlayer('p4', 'Bob', 'villager'),
      makePlayer('p5', 'Cara', 'seer'),
    ];

    // Unprotected kill -> Alice dies
    const killed = resolveModeratorNight({
      players,
      nightActions: { werewolf: 'p3' },
      dayNumber: 1,
      lovers: null,
      witchPotions: { healUsed: false, poisonUsed: false },
    });
    expect(killed.players.find((p) => p.id === 'p3')?.isAlive).toBe(false);
    expect(killed.morningSummary.eliminatedNames).toEqual(['Alice']);
    expect(killed.winnerTeam).toBeNull();

    // Protected by Bodyguard -> Alice survives
    const saved = resolveModeratorNight({
      players,
      nightActions: { werewolf: 'p3', bodyguard: 'p3' },
      dayNumber: 1,
      lovers: null,
      witchPotions: { healUsed: false, poisonUsed: false },
    });
    expect(saved.players.find((p) => p.id === 'p3')?.isAlive).toBe(true);
    expect(saved.players.find((p) => p.id === 'p3')?.isProtected).toBe(true);
    expect(saved.morningSummary.eliminatedNames).toEqual([]);
    expect(saved.morningSummary.savedNotice).toBe(true);
  });

  it('handles Cupid lovers chain death, Witch heal/poison consumption, and Seer inspect', () => {
    const players = [
      makePlayer('p1', 'Wolf', 'werewolf'),
      makePlayer('p2', 'Witch', 'witch'),
      makePlayer('p3', 'Alice', 'villager'),
      makePlayer('p4', 'Bob', 'villager'),
      makePlayer('p5', 'Cara', 'seer'),
    ];

    // Seer inspects Wolf vs Villager
    expect(inspectTargetForRole('seer', players[0])?.positive).toBe(true);
    expect(inspectTargetForRole('seer', players[2])?.positive).toBe(false);

    // Cupid binds Alice+Bob, Wolf kills Alice -> both Alice & Bob die; Witch poisons Cara -> Cara dies too
    const res = resolveModeratorNight({
      players,
      nightActions: { cupid: 'p3,p4', werewolf: 'p3', witch_poison: 'p5' },
      dayNumber: 1,
      lovers: null,
      witchPotions: { healUsed: false, poisonUsed: false },
    });
    expect(res.lovers).toEqual({ player1: 'p3', player2: 'p4' });
    expect(res.witchPotions).toEqual({ healUsed: false, poisonUsed: true });
    expect(res.morningSummary.eliminatedNames).toEqual(expect.arrayContaining(['Alice', 'Bob', 'Cara']));
    expect(res.players.find((p) => p.id === 'p4')?.isAlive).toBe(false);
    expect(res.winnerTeam).toBe('werewolf');
  });

  it('defers win check when Hunter dies until Hunter revenge resolves, and resolves Day Vote win', () => {
    const players = [
      makePlayer('p1', 'Wolf', 'werewolf'),
      makePlayer('p2', 'Hunter', 'hunter'),
      makePlayer('p3', 'Alice', 'villager'),
    ];

    // Wolf kills Hunter -> 1 wolf vs 1 villager, but Hunter gets revenge shot first!
    const nightRes = resolveModeratorNight({
      players,
      nightActions: { werewolf: 'p2' },
      dayNumber: 1,
      lovers: null,
      witchPotions: { healUsed: false, poisonUsed: false },
    });
    expect(nightRes.hunterPending).toBe('p2');
    expect(nightRes.winnerTeam).toBeNull();

    // Hunter shoots Wolf -> Villagers win!
    const revengeRes = applyModeratorElimination({
      players: nightRes.players,
      targetId: 'p1',
      lovers: null,
      currentHunterPending: nightRes.hunterPending,
    });
    expect(revengeRes.hunterPending).toBeNull();
    expect(revengeRes.winnerTeam).toBe('villager');
  });
});
