import { useWerewolf } from './WerewolfContext';
import { useGame } from '@/contexts/GameContext';
import { roomStore } from '@/store';
import { handleDeathSideEffects, resolveNightActions, WOLF_ROLES, checkWinCondition, nightActionKey } from './werewolfLogic';

export const useWerewolfActions = () => {
  const { roomId, userNickname } = useGame();
  const { wwData, isGM, safeUpdate } = useWerewolf();

  const togglePlayerAlive = async (name: string, currentlyDead: boolean) => {
    if (!isGM) return;
    const toLive = currentlyDead;

    let updatedPlayers = { ...(wwData.players || {}) };
    let hunterPending = wwData.hunterPending || null;

    if (!toLive) {
      const result = handleDeathSideEffects(name, {
        players: updatedPlayers,
        lovers: wwData.lovers,
        hunterPending
      });
      updatedPlayers = result.players;
      hunterPending = result.hunterPending;

      const updates: Record<string, any> = {
        players: updatedPlayers,
        hunterPending,
        lastElimination: { playerName: name, reason: 'gm_kill' }
      };

      // A kill can end the game (e.g. wolves reach parity overnight) — check
      // immediately instead of waiting for the next vote to notice.
      const winTeam = checkWinCondition(updatedPlayers);
      if (winTeam) {
        updates.phase = 'result';
        updates.winnerTeam = winTeam;
        updates.timerEnd = null;
      }

      await safeUpdate(`rooms/${roomId}/gameData/wwData`, updates);
    } else {
      updatedPlayers[name].isAlive = true;
      updatedPlayers[name].status = {};
      await safeUpdate(`rooms/${roomId}/gameData/wwData/players`, updatedPlayers);
    }
  };

  const updatePlayerRole = async (name: string, newRole: string) => {
    if (!isGM) return;
    await safeUpdate(`rooms/${roomId}/gameData/wwData/players/${name}`, { role: newRole });
  };

  const clearSeerResults = async () => {
    if (!isGM) return;
    await safeUpdate(`rooms/${roomId}/gameData/wwData`, { lastSeerResult: null });
  };

  const resolveNightToDay = async () => {
    if (!isGM) return;
    const wwPlayers = wwData.players || {};
    const nightResult = resolveNightActions(wwData.nightActions || {}, {
      players: wwPlayers,
      lovers: wwData.lovers,
      hunterPending: wwData.hunterPending,
    });

    const eliminated = nightResult.finalEliminated || [];
    const updates: Record<string, any> = {
      players: nightResult.players,
      hunterPending: nightResult.hunterPending || null,
      nightActions: {},
      nightTurn: null,
      lastElimination:
        eliminated.length > 0
          ? { playerName: eliminated.join(', '), reason: 'night_kill' }
          : { playerName: '', reason: 'night_safe' },
    };

    // If a Hunter died overnight, let them take their revenge shot during Day
    // before declaring a winner (resolveHunterRevenge checks win condition after the shot).
    const winTeam = nightResult.hunterPending ? null : checkWinCondition(nightResult.players);
    if (winTeam) {
      updates.phase = 'result';
      updates.winnerTeam = winTeam;
      updates.timerEnd = null;
    } else {
      updates.phase = 'day';
      updates.timerEnd = Date.now() + 180000;
    }

    await safeUpdate(`rooms/${roomId}/gameData/wwData`, updates);
  };

  const gmSubmitForRole = async (actionKey: string, targetId: string) => {
    if (!isGM) return;
    const updates: Record<string, any> = {};

    // The witch's two potions are separate actions with separate storage keys
    // (resolveNightActions reads witchHealTarget/witchPoisonTarget). Skipping
    // keeps the potion available for later nights — only a real target spends it.
    if (actionKey === 'witch_heal' || actionKey === 'witch_poison') {
      const base = actionKey === 'witch_heal' ? 'witchHeal' : 'witchPoison';
      updates[`nightActions/${base}Target`] = targetId;
      updates[`nightActions/${base}TargetDone`] = true;
      if (targetId && targetId !== 'skip') {
        const prev = wwData.witchPotions || {};
        updates['witchPotions'] = {
          healUsed: !!prev.healUsed || actionKey === 'witch_heal',
          poisonUsed: !!prev.poisonUsed || actionKey === 'witch_poison',
        };
      }
    } else {
      const base = nightActionKey(actionKey);
      updates[`nightActions/${base}Target`] = targetId;
      updates[`nightActions/${base}TargetDone`] = true;
    }

    if (actionKey === 'spellcaster' && targetId && targetId !== 'skip') {
      updates[`players/${targetId}/status/silenced`] = true;
    }
    if (actionKey === 'old_hag' && targetId && targetId !== 'skip') {
      updates[`players/${targetId}/status/banned`] = true;
    }
    if (actionKey === 'cupid' && targetId && targetId !== 'skip') {
      const pts = targetId.split(',');
      if (pts.length === 2) {
        updates['lovers'] = { player1: pts[0], player2: pts[1] };
        updates[`players/${pts[0]}/status/lover`] = pts[1];
        updates[`players/${pts[1]}/status/lover`] = pts[0];
      }
    }

    if (['seer', 'apprentice_seer', 'mystic_wolf', 'aura_seer'].includes(actionKey) && targetId && targetId !== 'skip') {
      const targetRole = wwData.players?.[targetId]?.role;
      const isWolf = (WOLF_ROLES.includes(targetRole) && targetRole !== 'wolf_man') || targetRole === 'lycan';
      // Aura seer checks for any special role, not wolfhood specifically.
      const isSpecial = !!targetRole && targetRole !== 'villager' && targetRole !== 'gm';
      updates['lastSeerResult'] = {
        targetName: targetId,
        isWolf,
        mode: actionKey === 'aura_seer' ? 'aura' : 'wolf',
        isSpecial,
      };
    }

    await safeUpdate(`rooms/${roomId}/gameData/wwData`, updates);
  };

  const submitNightAction = async (role: string, targetId: string, extraData: any = null) => {
    const updates: Record<string, any> = {};

    if (role === 'witch' && extraData?.kind) {
      // Witch picks per potion; each lands in its own resolution key. Skipping
      // keeps the potion available for later nights.
      const base = extraData.kind === 'heal' ? 'witchHeal' : 'witchPoison';
      updates[`nightActions/${base}Target`] = targetId;
      updates[`nightActions/${base}TargetDone`] = true;
      if (targetId && targetId !== 'skip') {
        const prev = wwData.witchPotions || {};
        updates['witchPotions'] = {
          healUsed: !!prev.healUsed || extraData.kind === 'heal',
          poisonUsed: !!prev.poisonUsed || extraData.kind === 'poison',
        };
      }
    } else {
      // Wolf variants all write the pack's shared "werewolf" slot so their
      // done-flags match what the GM panel records.
      const base = nightActionKey(role);
      updates[`nightActions/${base}Target`] = targetId;
      updates[`nightActions/${base}TargetDone`] = true;
      if (extraData) updates[`nightActions/${base}Extra`] = extraData;
    }

    if (role === 'spellcaster' && targetId && targetId !== 'skip') {
      updates[`players/${targetId}/status/silenced`] = true;
    }
    if (role === 'old_hag' && targetId && targetId !== 'skip') {
      updates[`players/${targetId}/status/banned`] = true;
    }
    if (role === 'cupid' && targetId && targetId !== 'skip') {
      const cupidTargets = targetId.split(',');
      if (cupidTargets.length === 2) {
        updates['lovers'] = { player1: cupidTargets[0], player2: cupidTargets[1] };
        updates[`players/${cupidTargets[0]}/status/lover`] = cupidTargets[1];
        updates[`players/${cupidTargets[1]}/status/lover`] = cupidTargets[0];
      }
    }
    if (['seer', 'apprentice_seer', 'mystic_wolf', 'aura_seer'].includes(role) && targetId && targetId !== 'skip') {
      const targetRole = wwData.players?.[targetId]?.role;
      const isWolf = (WOLF_ROLES.includes(targetRole) && targetRole !== 'wolf_man') || targetRole === 'lycan';
      const isSpecial = !!targetRole && targetRole !== 'villager' && targetRole !== 'gm';
      const now = Date.now();
      updates[`privateData/${userNickname}/seerResult`] = {
        targetName: targetId,
        isWolf,
        mode: role === 'aura_seer' ? 'aura' : 'wolf',
        isSpecial,
        timestamp: now,
      };
    }

    await safeUpdate(`rooms/${roomId}/gameData/wwData`, updates);
  };

  // Hunter died and gets revenge: kill their chosen target, then clear the flag.
  const resolveHunterRevenge = async (targetName: string) => {
    if (!isGM) return;
    const pending = wwData.hunterPending;
    if (!pending || targetName === pending) return;

    let updatedPlayers = { ...(wwData.players || {}) };
    const result = handleDeathSideEffects(targetName, {
      players: updatedPlayers,
      lovers: wwData.lovers,
      hunterPending: pending,
    });
    updatedPlayers = result.players;
    const updatedHunterPending = result.hunterPending;

    // handleDeathSideEffects echoes the incoming hunterPending when this death
    // creates no new one, so only a genuinely NEW pending (the revenge target
    // was themselves a Hunter) may survive — otherwise the flag we just
    // resolved would never clear.
    const chainedPending =
      updatedHunterPending && updatedHunterPending !== pending ? updatedHunterPending : null;

    const updates: Record<string, any> = {
      players: updatedPlayers,
      hunterPending: chainedPending,
      lastElimination: { playerName: targetName, playerRole: wwData.players?.[targetName]?.role, reason: 'hunter_revenge' },
    };
    const winTeam = checkWinCondition(updatedPlayers);
    if (winTeam) {
      updates.phase = 'result';
      updates.winnerTeam = winTeam;
      updates.timerEnd = null;
    }
    await safeUpdate(`rooms/${roomId}/gameData/wwData`, updates);
  };

  const announceWinner = async (team: string) => {
    if (!isGM) return;
    await safeUpdate(`rooms/${roomId}/gameData/wwData`, { phase: 'result', winnerTeam: team });
  };

  const resetToLobby = async () => {
    if (!isGM || !roomId) return;
    await roomStore.returnToLobby(roomId);
  };

  const startNextNight = async () => {
    if (!isGM) return;
    await safeUpdate(`rooms/${roomId}/gameData/wwData`, {
      phase: 'night',
      dayCount: (wwData.dayCount || 1) + 1,
      nightActions: {},
      nightTurn: null,
      timerEnd: null
    });
  };

  const startVotingPhase = async () => {
    if (!isGM) return;
    const updates: Record<string, any> = { phase: 'voting', timerEnd: Date.now() + 180000 };
    const wwPlayers = wwData.players || {};
    for (const name of Object.keys(wwPlayers)) {
      updates[`players/${name}/vote`] = '';
    }
    await safeUpdate(`rooms/${roomId}/gameData/wwData`, updates);
  };

  const castVote = async (targetName: string) => {
    const wwPlayers = wwData.players || {};
    const me = wwPlayers[userNickname || ''];
    if (!me?.isAlive || me?.status?.silenced || me?.status?.banned) return;
    await safeUpdate(`rooms/${roomId}/gameData/wwData/players/${userNickname}`, { vote: targetName });
  };

  const resolveVotes = async () => {
    if (!isGM) return;
    const wwPlayers = wwData.players || {};
    const voteTally: Record<string, number> = {};
    Object.entries(wwPlayers).forEach(([name, p]: [string, any]) => {
      if (p.isAlive && p.role !== 'gm' && p.vote) {
        const weight = p.role === 'mayor' ? 2 : 1;
        voteTally[p.vote] = (voteTally[p.vote] || 0) + weight;
      }
    });

    let topName = null;
    let topVotes = 0;
    for (const [name, count] of Object.entries(voteTally)) {
      if (count > topVotes) { topVotes = count; topName = name; }
    }
    const topNames = Object.entries(voteTally).filter(([, c]) => c === topVotes).map(([n]) => n);
    if (topNames.length > 1) topName = null;

    const updates: Record<string, any> = {};
    if (topName) {
      const target = wwPlayers[topName];
      if (target?.role === 'prince' && !target?.status?.princeUsed) {
        updates[`players/${topName}/status/princeUsed`] = true;
        updates['lastElimination'] = { playerName: topName, playerRole: target.role, reason: 'prince_saved' };
      } else {
        // Apply the death through the shared pipeline so the lover chain also
        // triggers hunter revenge (previously a chained lover-hunter was skipped).
        const chainPlayers: Record<string, any> = {};
        for (const [n, p] of Object.entries(wwPlayers) as [string, any][]) chainPlayers[n] = { ...p };
        const deathResult = handleDeathSideEffects(topName, {
          players: chainPlayers,
          lovers: wwData.lovers,
          hunterPending: wwData.hunterPending || null,
        });
        for (const [n, p] of Object.entries(deathResult.players) as [string, any][]) {
          if (p.isAlive !== (wwPlayers[n] as any)?.isAlive) {
            updates[`players/${n}/isAlive`] = p.isAlive;
          }
        }
        if (deathResult.hunterPending) updates['hunterPending'] = deathResult.hunterPending;
        updates['lastElimination'] = { playerName: topName, playerRole: target?.role, reason: 'vote' };
      }
    } else {
      updates['lastElimination'] = { playerName: null, reason: 'tie' };
    }

    // Build the post-kill player state so we can evaluate win conditions.
    // (IsAlive changes for the lynched player and any dying lovers live in `updates`.)
    const finalPlayers: Record<string, any> = {};
    for (const [name, p] of Object.entries(wwPlayers) as [string, any][]) {
      finalPlayers[name] = { ...p };
    }
    for (const [key, value] of Object.entries(updates)) {
      const aliveMatch = /^players\/([^/]+)\/isAlive$/.exec(key);
      if (aliveMatch) finalPlayers[aliveMatch[1]].isAlive = value;
    }

    // If a team just satisfied a win condition, go straight to the result screen
    // instead of returning to standby (previously the winner was never announced).
    const winTeam = checkWinCondition(finalPlayers);

    updates['phase'] = winTeam ? 'result' : 'standby';
    updates['winnerTeam'] = winTeam || null;
    updates['timerEnd'] = null;
    Object.keys(wwPlayers).forEach(name => { updates[`players/${name}/vote`] = ''; });
    Object.keys(wwPlayers).forEach(name => {
      if (wwPlayers[name]?.status?.silenced) updates[`players/${name}/status/silenced`] = null;
      if (wwPlayers[name]?.status?.banned) updates[`players/${name}/status/banned`] = null;
    });

    await safeUpdate(`rooms/${roomId}/gameData/wwData`, updates);
  };

  const gmSkipVote = async () => {
    if (!isGM) return;
    const updates: Record<string, any> = { phase: 'standby', timerEnd: null, lastElimination: { playerName: null, reason: 'skipped' } };
    const wwPlayers = wwData.players || {};
    Object.keys(wwPlayers).forEach(name => { updates[`players/${name}/vote`] = ''; });
    // Daily statuses expire with the day even when the vote is skipped
    // (same clearing resolveVotes does).
    Object.keys(wwPlayers).forEach(name => {
      if ((wwPlayers[name] as any)?.status?.silenced) updates[`players/${name}/status/silenced`] = null;
      if ((wwPlayers[name] as any)?.status?.banned) updates[`players/${name}/status/banned`] = null;
    });
    await safeUpdate(`rooms/${roomId}/gameData/wwData`, updates);
  };

  return {
    togglePlayerAlive,
    updatePlayerRole,
    clearSeerResults,
    resolveNightToDay,
    gmSubmitForRole,
    submitNightAction,
    announceWinner,
    resetToLobby,
    startNextNight,
    startVotingPhase,
    castVote,
    resolveVotes,
    gmSkipVote,
    resolveHunterRevenge
  };
};
