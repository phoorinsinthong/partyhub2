import { ROLES } from './werewolfData';
import {
  WOLF_ROLES,
  checkWinCondition,
  handleDeathSideEffects,
  nightActionKey,
  resolveNightActions,
} from './werewolfLogic';

export interface ModeratorPlayer {
  id: string;
  name: string;
  role: string;
  isAlive: boolean;
  isLovers: boolean;
  isSilenced: boolean;
  isProtected: boolean;
  notes: string;
}

export interface WitchPotions {
  healUsed: boolean;
  poisonUsed: boolean;
}

export interface ModeratorLovers {
  player1: string;
  player2: string;
}

export interface MorningSummary {
  dayNumber: number;
  eliminatedIds: string[];
  eliminatedNames: string[];
  savedNotice: boolean;
}

export interface InspectResult {
  targetId: string;
  targetName: string;
  mode: 'wolf' | 'aura';
  positive: boolean;
}

const STEP_PRIORITY = [
  'cupid',
  'bodyguard',
  'werewolf',
  'witch_heal',
  'witch_poison',
  'seer',
  'apprentice_seer',
  'aura_seer',
  'mystic_wolf',
  'spellcaster',
  'old_hag',
  'serial_killer',
];

/**
 * Builds the ordered list of active night steps for the current night from alive players.
 * - Excludes roles without night actions (e.g. Hunter, Villager, Prince).
 * - Includes firstNight roles (e.g. Cupid) only on Night 1.
 * - Collapses wolf variants into a single "werewolf" pack step.
 * - Splits Witch into unused potion steps ("witch_heal", "witch_poison").
 */
export function buildModeratorNightSteps(
  players: ModeratorPlayer[],
  dayNumber: number,
  witchPotions: WitchPotions
): string[] {
  const stepSet = new Set<string>();

  for (const p of players) {
    if (!p.isAlive) continue;
    const cfg = ROLES[p.role];
    if (!cfg) continue;
    const activeTonight =
      cfg.actionPhase === 'nightly' || (cfg.actionPhase === 'firstNight' && dayNumber === 1);
    if (!activeTonight) continue;

    if (p.role === 'witch') {
      if (!witchPotions.healUsed) stepSet.add('witch_heal');
      if (!witchPotions.poisonUsed) stepSet.add('witch_poison');
    } else if (WOLF_ROLES.includes(p.role)) {
      stepSet.add('werewolf');
      if (p.role === 'mystic_wolf') stepSet.add('mystic_wolf');
    } else {
      stepSet.add(nightActionKey(p.role));
    }
  }

  return Array.from(stepSet).sort((a, b) => {
    const ia = STEP_PRIORITY.indexOf(a);
    const ib = STEP_PRIORITY.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });
}

export function inspectTargetForRole(
  stepKey: string,
  target: ModeratorPlayer
): InspectResult | null {
  if (!['seer', 'apprentice_seer', 'aura_seer', 'mystic_wolf'].includes(stepKey)) return null;
  const isAura = stepKey === 'aura_seer';
  const isWolf =
    (WOLF_ROLES.includes(target.role) && target.role !== 'wolf_man') || target.role === 'lycan';
  const isSpecial = target.role !== 'villager' && target.role !== 'gm';
  return {
    targetId: target.id,
    targetName: target.name,
    mode: isAura ? 'aura' : 'wolf',
    positive: isAura ? isSpecial : isWolf,
  };
}

function toLogicPlayers(players: ModeratorPlayer[]): Record<string, any> {
  const map: Record<string, any> = {};
  for (const p of players) {
    map[p.id] = {
      role: p.role,
      isAlive: p.isAlive,
      status: {
        silenced: p.isSilenced,
        protected: p.isProtected,
      },
    };
  }
  return map;
}

function applyLogicPlayers(
  players: ModeratorPlayer[],
  logicPlayers: Record<string, any>,
  protectedId?: string,
  lovers?: ModeratorLovers | null
): ModeratorPlayer[] {
  return players.map((p) => {
    const lp = logicPlayers[p.id];
    const isLover = Boolean(
      p.isLovers || (lovers && (lovers.player1 === p.id || lovers.player2 === p.id))
    );
    return {
      ...p,
      isAlive: lp ? lp.isAlive !== false : p.isAlive,
      isSilenced: Boolean(lp?.status?.silenced),
      isProtected: protectedId ? p.id === protectedId : false,
      isLovers: isLover,
    };
  });
}

/**
 * Resolves all recorded night actions using the shared werewolfLogic engine,
 * returning updated players, morning summary, pending Hunter revenge, and winner team.
 */
export function resolveModeratorNight(params: {
  players: ModeratorPlayer[];
  nightActions: Record<string, string>;
  dayNumber: number;
  lovers: ModeratorLovers | null;
  witchPotions: WitchPotions;
}): {
  players: ModeratorPlayer[];
  lovers: ModeratorLovers | null;
  witchPotions: WitchPotions;
  morningSummary: MorningSummary;
  hunterPending: string | null;
  winnerTeam: string | null;
} {
  const { players, nightActions, dayNumber } = params;
  let lovers = params.lovers;

  if (nightActions.cupid) {
    const pair = nightActions.cupid.split(',').filter(Boolean);
    if (pair.length === 2) {
      lovers = { player1: pair[0], player2: pair[1] };
    }
  }

  const witchPotions: WitchPotions = {
    healUsed: params.witchPotions.healUsed || Boolean(nightActions.witch_heal),
    poisonUsed: params.witchPotions.poisonUsed || Boolean(nightActions.witch_poison),
  };

  const logicNightActions: Record<string, string | undefined> = {
    werewolfTarget: nightActions.werewolf,
    bodyguardTarget: nightActions.bodyguard,
    witchHealTarget: nightActions.witch_heal,
    witchPoisonTarget: nightActions.witch_poison,
    spellcasterTarget: nightActions.spellcaster,
    old_hagTarget: nightActions.old_hag,
  };

  const logicPlayers = toLogicPlayers(players);
  const res = resolveNightActions(logicNightActions, {
    players: logicPlayers,
    lovers,
    hunterPending: null,
  });

  let updatedLogicPlayers = res.players;
  let hunterPending: string | null = res.hunterPending || null;
  const eliminatedSet = new Set<string>(res.finalEliminated || []);

  // Serial Killer (if active in deck) kills independently of wolf pack
  const skTarget = nightActions.serial_killer;
  if (skTarget && updatedLogicPlayers[skTarget]?.isAlive) {
    const beforeSkAlive = new Set(
      Object.entries(updatedLogicPlayers)
        .filter(([, p]: [string, any]) => p?.isAlive !== false)
        .map(([id]) => id)
    );
    const skRes = handleDeathSideEffects(skTarget, {
      players: updatedLogicPlayers,
      lovers,
      hunterPending,
    });
    updatedLogicPlayers = skRes.players;
    hunterPending = skRes.hunterPending || hunterPending;
    for (const id of beforeSkAlive) {
      if (updatedLogicPlayers[id]?.isAlive === false) eliminatedSet.add(id);
    }
  }

  const nextPlayers = applyLogicPlayers(
    players,
    updatedLogicPlayers,
    nightActions.bodyguard,
    lovers
  );
  const eliminatedIds = Array.from(eliminatedSet);
  const eliminatedNames = eliminatedIds
    .map((id) => nextPlayers.find((p) => p.id === id)?.name || id);

  const wolfTriedToKill = Boolean(nightActions.werewolf);
  const savedNotice = wolfTriedToKill && eliminatedIds.length === 0;

  // Wait for Hunter's revenge shot before declaring a winner
  const winnerTeam = hunterPending ? null : checkWinCondition(updatedLogicPlayers);

  return {
    players: nextPlayers,
    lovers,
    witchPotions,
    morningSummary: {
      dayNumber,
      eliminatedIds,
      eliminatedNames,
      savedNotice,
    },
    hunterPending,
    winnerTeam,
  };
}

/**
 * Applies a Day Vote execution or Hunter revenge elimination with full Lover/Hunter side effects
 * and returns any chained Hunter pending or winning team.
 */
export function applyModeratorElimination(params: {
  players: ModeratorPlayer[];
  targetId: string;
  lovers: ModeratorLovers | null;
  currentHunterPending?: string | null;
}): {
  players: ModeratorPlayer[];
  eliminatedIds: string[];
  eliminatedNames: string[];
  hunterPending: string | null;
  winnerTeam: string | null;
} {
  const { players, targetId, lovers, currentHunterPending = null } = params;
  const beforeAlive = new Set(players.filter((p) => p.isAlive).map((p) => p.id));

  const res = handleDeathSideEffects(targetId, {
    players: toLogicPlayers(players),
    lovers,
    hunterPending: currentHunterPending,
  });

  const nextPlayers = applyLogicPlayers(players, res.players, undefined, lovers);
  const eliminatedIds = Array.from(beforeAlive).filter((id) => res.players[id]?.isAlive === false);
  const eliminatedNames = eliminatedIds.map(
    (id) => nextPlayers.find((p) => p.id === id)?.name || id
  );

  // Only preserve a genuinely NEW chained hunterPending (not the one we just resolved)
  const nextHunterPending =
    res.hunterPending && res.hunterPending !== currentHunterPending ? res.hunterPending : null;

  const winnerTeam = nextHunterPending ? null : checkWinCondition(res.players);

  return {
    players: nextPlayers,
    eliminatedIds,
    eliminatedNames,
    hunterPending: nextHunterPending,
    winnerTeam,
  };
}
