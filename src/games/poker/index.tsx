import React, { useState, useRef, useEffect } from 'react';
import { useGameLeave, useGameUpdate } from '@/hooks';
import { useGame } from '@/contexts/GameContext';
import { createDeck, shuffleDeck } from '@/utils/cards';
import { roomStore } from '@/store';
import { completeGameRound } from '@/store/gameOutcome';
import { evaluatePokerHand, calculateSidePots } from './pokerEvaluator';
import { LeaveConfirmModal } from '@/components/ui';
import { NeonCard } from '@/components/ui';
import { SwipeableHand } from '@/components/ui/SwipeableHand';
import { WaitingPhase } from './WaitingPhase';
import { PokerPlayerBadge } from './PokerPlayerBadge';
import { PokerActionPanel } from './PokerActionPanel';

const STARTING_CHIPS = 1000;
const SMALL_BLIND = 10;
const BIG_BLIND = 20;

const Poker: React.FC = () => {
  const { roomId, roomData, userNickname, isHost } = useGame();
  const { safeUpdate, errorMsg } = useGameUpdate(roomId);
  const { requestLeave, confirmLeave, cancelLeave, showConfirm } = useGameLeave(roomId, userNickname);

  const [raiseAmount, setRaiseAmount] = useState(10);
  const [localSettings] = useState({ startingChips: 1000 });
  const advancingRef = useRef(false);

  const gameData = roomData?.gameData || {};

  // Derived variables
  const phase = gameData.phase || 'waiting'; // waiting, pre-flop, flop, turn, river, showdown
  const deck = gameData.deck || [];
  const communityCards = gameData.communityCards || [];
  const pot = gameData.pot || 0;
  const currentBet = gameData.currentBet || 0;
  const playersData = gameData.players || {};
  const currentTurn = gameData.currentTurn || null;
  const playerNames = Object.keys(roomData?.players || {});
  const myData = playersData[userNickname!] || { hand: [], chips: 0, currentRoundBet: 0 };
  const callAmount = currentBet - myData.currentRoundBet;

  // Award the pot at showdown. Nothing ever paid it out before, so chips
  // leaked out of the economy every hand. The host settles once per hand;
  // ties split the pot evenly (remainder one chip at a time).
  const potAwardLatchRef = useRef(false);
  // A failed write changes no deps, so the effect would never re-fire on its
  // own — bumping this counter schedules the retry.
  const [potAwardRetry, setPotAwardRetry] = useState(0);
  useEffect(() => {
    if (phase !== 'showdown') {
      potAwardLatchRef.current = false;
      return;
    }
    if (!isHost || potAwardLatchRef.current || pot <= 0) return;

    // Only players still in the room can win — a departed player's stale
    // seat would otherwise take down the whole pot.
    const contenders = Object.entries(playersData).filter(
      ([name, p]: [string, any]) =>
        !!roomData?.players?.[name] && !p.folded && Array.isArray(p.hand) && p.hand.length >= 2
    );
    if (contenders.length === 0) return;

    potAwardLatchRef.current = true;
    const contributions: Record<string, number> = {};
    const foldedSet = new Set<string>();
    Object.entries(playersData).forEach(([name, p]: [string, any]) => {
      contributions[name] = p?.totalBet || 0;
      if (p?.folded || !roomData?.players?.[name]) foldedSet.add(name);
    });

    const pots = calculateSidePots(contributions, foldedSet);
    const chipGains: Record<string, number> = {};
    const allWinners = new Set<string>();
    let bestHandName = '';

    const evalFor = (name: string) => {
      const p = playersData[name];
      if (!p?.hand || communityCards.length < 3) return { score: 1, name: 'ชนะ (คู่แข่งหมอบ)' };
      return evaluatePokerHand(p.hand, communityCards);
    };

    if (pots.length === 0) {
      const sole = contenders[0][0];
      chipGains[sole] = pot;
      allWinners.add(sole);
      bestHandName = evalFor(sole).name;
    } else {
      pots.forEach((sp) => {
        const eligibleContenders = sp.eligiblePlayers.filter((n) => !foldedSet.has(n));
        if (eligibleContenders.length === 0) return;
        const scored = eligibleContenders
          .map((playerName) => {
            const evalRes = evalFor(playerName);
            return { playerName, handName: evalRes.name, score: evalRes.score };
          })
          .sort((a, b) => b.score - a.score);
        const topScore = scored[0].score;
        if (!bestHandName) bestHandName = scored[0].handName;
        const potWinners = scored.filter((s) => s.score === topScore).map((s) => s.playerName);
        const share = Math.floor(sp.amount / potWinners.length);
        let rem = sp.amount - share * potWinners.length;
        potWinners.forEach((w) => {
          chipGains[w] = (chipGains[w] || 0) + share + (rem > 0 ? 1 : 0);
          rem -= 1;
          allWinners.add(w);
        });
      });
    }

    const winnerList = [...allWinners];
    const updates: Record<string, any> = {
      pot: 0,
      lastWinners: winnerList,
      lastWinningHand: bestHandName,
    };
    Object.entries(chipGains).forEach(([w, gain]) => {
      updates[`players/${w}/chips`] = (playersData[w]?.chips || 0) + gain;
    });

    completeGameRound(roomStore, roomId || '', 'poker', updates, winnerList).then((ok) => {
      if (!ok) {
        potAwardLatchRef.current = false;
        setPotAwardRetry((t) => t + 1);
      }
    });
  }, [isHost, phase, pot, playersData, communityCards, roomData, roomId, potAwardRetry]);

  if (!roomData) return null;

  const renderErrorToast = () => {
    if (!errorMsg) return null;
    return (
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] w-[90%] max-w-md animate-in fade-in slide-in-from-top-4">
        <div className="bg-red-500 text-white px-4 py-3 rounded-2xl shadow-lg flex items-center gap-3">
          <div className="p-1 bg-white/20 rounded-lg">
            <span className="text-white">⚠️</span>
          </div>
          <p className="text-[14px] font-bold">{errorMsg}</p>
        </div>
      </div>
    );
  };

  const startGame = async () => {
    if (!isHost || advancingRef.current) return;
    advancingRef.current = true;
    try {
      // First time init chips
      const playersInit: Record<string, any> = {};
      const startChips = gameData.settings?.startingChips || localSettings.startingChips || STARTING_CHIPS;

      playerNames.forEach((name) => {
        const chips = playersData[name]?.chips !== undefined ? playersData[name].chips : startChips;
        playersInit[name] = {
          chips: chips, // Keep existing chips if playing next round
          hand: [],
          folded: chips <= 0, // Auto fold if out of chips
          currentRoundBet: 0,
          totalBet: 0,
          hasActed: false,
        };
      });

      const newDeck = shuffleDeck(createDeck());

      // Deal 2 cards each
      playerNames.forEach((name) => {
        playersInit[name].hand = [newDeck.pop(), newDeck.pop()];
      });

      // Rotating Dealer Button + Small/Big Blinds (10 / 20)
      const activeNames = playerNames.filter((n) => (playersInit[n]?.chips || 0) > 0);
      const prevDealerIdx = typeof gameData.dealerIndex === 'number' ? gameData.dealerIndex : -1;
      const dealerIdx = activeNames.length > 0 ? (prevDealerIdx + 1) % activeNames.length : 0;
      const dealerName = activeNames[dealerIdx] || playerNames[0];

      let initialPot = 0;
      let initialCurrentBet = 0;
      let firstActor = dealerName;

      if (activeNames.length >= 2) {
        const sbIdx = activeNames.length === 2 ? dealerIdx : (dealerIdx + 1) % activeNames.length;
        const bbIdx = (sbIdx + 1) % activeNames.length;
        const sbName = activeNames[sbIdx];
        const bbName = activeNames[bbIdx];

        const sbPaid = Math.min(SMALL_BLIND, playersInit[sbName].chips);
        playersInit[sbName].chips -= sbPaid;
        playersInit[sbName].currentRoundBet = sbPaid;
        playersInit[sbName].totalBet = sbPaid;

        const bbPaid = Math.min(BIG_BLIND, playersInit[bbName].chips);
        playersInit[bbName].chips -= bbPaid;
        playersInit[bbName].currentRoundBet = bbPaid;
        playersInit[bbName].totalBet = bbPaid;

        initialPot = sbPaid + bbPaid;
        initialCurrentBet = Math.max(sbPaid, bbPaid);
        firstActor = activeNames[(bbIdx + 1) % activeNames.length];
      }

      await safeUpdate({
        phase: 'pre-flop',
        deck: newDeck,
        communityCards: [],
        pot: initialPot,
        currentBet: initialCurrentBet,
        players: playersInit,
        settings: localSettings,
        dealerIndex: dealerIdx,
        dealerName,
        lastWinners: [],
        lastWinningHand: '',
        currentTurn: firstActor,
      });
    } finally {
      // Unlatched here, so an unstarted deal can be retried — but a double-tap
      // within the echo window can't deal a second, different deck.
      advancingRef.current = false;
    }
  };

  const getNextTurn = (current: string, currentPlayers: Record<string, any>) => {
    // Only seat players still connected — a departed player's stale gameData
    // entry would otherwise swallow the turn and stall the hand.
    const names = Object.keys(currentPlayers).filter((n) => roomData?.players?.[n]?.online !== false);
    let idx = names.indexOf(current);
    for (let i = 0; i < names.length; i++) {
      idx = (idx + 1) % names.length;
      const nextPlayer = names[idx];
      // Skip folded players and all-in players
      if (!currentPlayers[nextPlayer].folded && currentPlayers[nextPlayer].chips > 0) {
        return nextPlayer;
      }
    }
    return null;
  };

  const advancePhase = async (updates: Record<string, any>, currentPlayers: Record<string, any>) => {
    const active = Object.values(currentPlayers).filter((p: any) => !p.folded);
    const activeNonAllIn = active.filter((p: any) => p.chips > 0);

    if (active.length <= 1 || activeNonAllIn.length <= 1) {
      // Refund unmatched bets for the lone non-all-in player
      if (activeNonAllIn.length === 1 && active.length > 1) {
        const lonePlayer: any = activeNonAllIn[0];
        const lonePlayerName = Object.keys(currentPlayers).find((n) => currentPlayers[n] === lonePlayer);
        const otherActive = active.filter((p) => p !== lonePlayer);
        const maxOtherBet = Math.max(...otherActive.map((p: any) => p.currentRoundBet));

        if (lonePlayer.currentRoundBet > maxOtherBet && lonePlayerName) {
          const refund = lonePlayer.currentRoundBet - maxOtherBet;
          // Deduct refund from totalBet too so calculateSidePots never double-pays the refunded amount.
          currentPlayers[lonePlayerName] = {
            ...lonePlayer,
            chips: lonePlayer.chips + refund,
            currentRoundBet: lonePlayer.currentRoundBet - refund,
            totalBet: Math.max(0, (lonePlayer.totalBet || 0) - refund),
          };
          updates.pot = (updates.pot !== undefined ? updates.pot : pot) - refund;
        }
      }

      // Fast-forward to showdown
      if (active.length > 1) {
        const newDeck = updates.deck || [...deck];
        const newCommunity = updates.communityCards || [...communityCards];
        while (newCommunity.length < 5) {
          newCommunity.push(newDeck.pop());
        }
        updates.deck = newDeck;
        updates.communityCards = newCommunity;
      }

      updates.phase = 'showdown';
      return updates;
    }

    // Reset currentRoundBet and hasActed for all players — mutate the players
    // object (updates.players references it); path-style keys here would
    // collide with the whole-object key and Firebase rejects the merge.
    Object.keys(currentPlayers).forEach((n) => {
      currentPlayers[n] = { ...currentPlayers[n], currentRoundBet: 0, hasActed: false };
    });
    updates.currentBet = 0;

    const newDeck = updates.deck || [...deck];
    const newCommunity = updates.communityCards || [...communityCards];

    switch (phase) {
      case 'pre-flop':
        updates.phase = 'flop';
        updates.communityCards = [newDeck.pop(), newDeck.pop(), newDeck.pop()];
        break;
      case 'flop':
        updates.phase = 'turn';
        updates.communityCards = [...newCommunity, newDeck.pop()];
        break;
      case 'turn':
        updates.phase = 'river';
        updates.communityCards = [...newCommunity, newDeck.pop()];
        break;
      case 'river':
        updates.phase = 'showdown';
        break;
    }
    updates.deck = newDeck;
    return updates;
  };

  const handleAction = async (type: 'fold' | 'call' | 'raise', overrideRaise?: number) => {
    if (currentTurn !== userNickname) return;
    if (advancingRef.current) return;
    advancingRef.current = true;

    try {
      const myDataLocal = playersData[userNickname!];
      const updates: Record<string, any> = {};
      const newPlayersData = JSON.parse(JSON.stringify(playersData));
      // A stale client whose seat already vanished from gameData must bail
      // here rather than half-apply an action.
      if (!myDataLocal || !newPlayersData[userNickname!]) return;

      if (type === 'fold') {
        newPlayersData[userNickname!].folded = true;
      } else if (type === 'call') {
        const amountToCall = currentBet - myDataLocal.currentRoundBet;
        const callAmountLocal = Math.min(myDataLocal.chips, amountToCall);
        newPlayersData[userNickname!].chips -= callAmountLocal;
        newPlayersData[userNickname!].currentRoundBet += callAmountLocal;
        newPlayersData[userNickname!].totalBet += callAmountLocal;
        updates.pot = pot + callAmountLocal;
        newPlayersData[userNickname!].hasActed = true;
      } else if (type === 'raise') {
        const chosenRaise = typeof overrideRaise === 'number' ? overrideRaise : raiseAmount;
        const totalRaise = currentBet - myDataLocal.currentRoundBet + chosenRaise;
        const actualRaise = Math.min(myDataLocal.chips, totalRaise);
        newPlayersData[userNickname!].chips -= actualRaise;
        newPlayersData[userNickname!].currentRoundBet += actualRaise;
        newPlayersData[userNickname!].totalBet += actualRaise;
        updates.pot = pot + actualRaise;
        updates.currentBet = Math.max(currentBet, newPlayersData[userNickname!].currentRoundBet);

        // When raising, everyone else needs to act again
        Object.keys(newPlayersData).forEach((n) => {
          if (n !== userNickname) newPlayersData[n].hasActed = false;
        });
        newPlayersData[userNickname!].hasActed = true;
      }

      updates.players = newPlayersData;

      // Check if round is over
      const active = Object.values(newPlayersData).filter((p: any) => !p.folded);
      const activeNonAllIn = active.filter((p: any) => p.chips > 0);
      const roundComplete =
        active.length <= 1 ||
        activeNonAllIn.every((p: any) => p.hasActed && p.currentRoundBet === (updates.currentBet || currentBet));

      if (roundComplete) {
        await advancePhase(updates, newPlayersData);
        const dealerAnchor = gameData.dealerName || userNickname!;
        updates.currentTurn = activeNonAllIn.length > 0 ? getNextTurn(dealerAnchor, newPlayersData) : null;
      } else {
        updates.currentTurn = getNextTurn(userNickname!, newPlayersData);
      }

      await safeUpdate(updates);
    } finally {
      advancingRef.current = false;
    }
  };

  const handleRebuy = async () => {
    if (!userNickname || (myData?.chips || 0) > 0 || advancingRef.current) return;
    advancingRef.current = true;
    try {
      await safeUpdate({ [`players/${userNickname}/chips`]: STARTING_CHIPS });
    } finally {
      advancingRef.current = false;
    }
  };

  if (phase === 'waiting') {
    return (
      <WaitingPhase
        renderErrorToast={renderErrorToast}
        showConfirm={showConfirm}
        confirmLeave={confirmLeave}
        cancelLeave={cancelLeave}
        isHost={isHost}
        startGame={startGame}
      />
    );
  }

  return (
    <div className="flex-1 flex flex-col py-2 animate-fade-in relative h-full bg-slate-950 text-slate-200">
      {renderErrorToast()}
      {showConfirm && <LeaveConfirmModal onConfirm={confirmLeave} onCancel={cancelLeave} />}

      {/* Header Info */}
      <div className="px-4 py-2 flex justify-between items-center mb-2">
        <h2 className="text-[12px] font-black uppercase tracking-widest text-slate-400">
          <span className="text-emerald-500">♠️ Texas</span> Hold'em
        </h2>
        <button
          onClick={requestLeave}
          className="text-[10px] font-black uppercase tracking-widest text-red-500 px-3 py-1.5 bg-red-500/10 rounded-lg hover:bg-red-500/20 transition-all"
        >
          ออก
        </button>
      </div>

      {/* Community Cards Area */}
      <NeonCard
        color="emerald"
        className="mx-4 flex flex-col items-center gap-3 py-6 bg-emerald-900/10 mb-4 min-h-[140px] border-emerald-500/30"
      >
        <div className="flex items-center gap-4 mb-2">
          <div className="flex items-center gap-1.5 bg-amber-500/20 px-4 py-1.5 rounded-full border border-amber-500/50">
            <span className="text-[14px] font-black text-amber-500 drop-shadow-[0_0_10px_rgba(245,158,11,0.5)]">
              POT: {pot}
            </span>
          </div>
          <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">{phase}</span>
        </div>
        <div className="flex items-center justify-center gap-1.5 sm:gap-2 min-h-[104px] sm:min-h-[120px] w-full overflow-x-auto px-1">
          <SwipeableHand cards={communityCards || []} fanAngle={0} cardClassName="scale-75 sm:scale-90" />
          {Array.from({ length: Math.max(0, 5 - (communityCards?.length || 0)) }).map((_, i) => (
            <div
              key={i}
              className="w-12 h-16 sm:w-16 sm:h-24 shrink-0 rounded-lg bg-slate-900/50 border-2 border-slate-700 border-dashed flex-center text-slate-600"
            >
              ?
            </div>
          ))}
        </div>
      </NeonCard>

      {/* Players Area */}
      <div className="flex gap-2 overflow-x-auto pb-4 px-4 hide-scrollbar">
        {playerNames.map((name) => (
          <PokerPlayerBadge
            key={name}
            name={name}
            data={playersData[name]}
            isTurn={currentTurn === name}
            isDealer={gameData.dealerName === name}
            isWinner={Array.isArray(gameData.lastWinners) && gameData.lastWinners.includes(name)}
            showCards={phase === 'showdown'}
            avatar={roomData.players[name]?.avatar}
            avatarColor={roomData.players[name]?.avatarColor}
          />
        ))}
      </div>

      {/* Hand & Actions */}
      <PokerActionPanel
        myData={myData}
        phase={phase}
        pot={pot}
        communityCards={communityCards}
        currentTurn={currentTurn}
        userNickname={userNickname}
        callAmount={callAmount}
        raiseAmount={raiseAmount}
        setRaiseAmount={setRaiseAmount}
        handleAction={handleAction}
        onRebuy={handleRebuy}
        lastWinners={gameData.lastWinners || []}
        lastWinningHand={gameData.lastWinningHand || ''}
        isHost={isHost}
        startGame={startGame}
      />
    </div>
  );
};

export default Poker;
