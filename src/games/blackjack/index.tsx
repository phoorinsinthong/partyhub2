import React, { useEffect, useRef } from 'react';
import { useGameLeave, useGameUpdate, useDisconnectWatchdog } from '@/hooks';
import { useGame } from '@/contexts/GameContext';
import { roomStore } from '@/store';
import { useTranslation } from 'react-i18next';
import { PlayingCard } from '@/components/ui';
import { createDeck, shuffleDeck, calculateBlackjackScore, evaluateBlackjackHand, compareBlackjackHands } from '@/utils/cards';
import { completeGameRound } from '@/store/gameOutcome';
import { GiantButton, LeaveConfirmModal } from '@/components/ui';
import { LogOut } from 'lucide-react';
import { WaitingPhase } from './WaitingPhase';
import { BlackjackPlayerCard } from './BlackjackPlayerCard';
import { BlackjackResultModal } from './BlackjackResultModal';

const Blackjack: React.FC = () => {
  const { t } = useTranslation();
  const { roomId, roomData, userNickname, isHost } = useGame();
  const { safeUpdate, errorMsg, setErrorMsg } = useGameUpdate(roomId);

  const gameData = roomData?.gameData || {};
  const phase = gameData.phase || 'waiting'; // waiting, playing, dealerTurn, result
  const deck = gameData.deck || [];
  const dealer = gameData.dealer || { hand: [] };
  const playersData = gameData.players || {};
  const currentTurn = gameData.currentTurn || null;
  const advancingRef = useRef(false);

  const { requestLeave, confirmLeave, cancelLeave, showConfirm } = useGameLeave(roomId, userNickname);
  const playerNames = Object.keys(roomData?.players || {});

  const startGame = async () => {
    if (!isHost) return;

    const newDeck = shuffleDeck(createDeck());
    const playersInit: Record<string, any> = {};
    const dealerInit = { hand: [newDeck.pop(), newDeck.pop()] };

    // Host plays alongside everyone against the AI Dealer!
    const activePlayers = playerNames;
    activePlayers.forEach((name) => {
      const hand = [newDeck.pop()!, newDeck.pop()!];
      const evalHand = evaluateBlackjackHand(hand);
      playersInit[name] = {
        hand,
        status: evalHand.isBlackjack ? 'stand' : 'playing',
      };
    });

    if (activePlayers.length === 0) {
      setErrorMsg(t('blackjack.minPlayers') || 'ต้องมีผู้เล่นอย่างน้อย 1 คน');
      return;
    }

    const dealerEval = evaluateBlackjackHand(dealerInit.hand);
    let startingTurn: string | null = null;
    let initialPhase = 'playing';

    if (dealerEval.isBlackjack) {
      // Dealer Natural Blackjack ends round immediately
      initialPhase = 'result';
    } else {
      for (const name of activePlayers) {
        if (playersInit[name].status === 'playing') {
          startingTurn = name;
          break;
        }
      }
      if (!startingTurn) {
        initialPhase = 'dealerTurn';
      }
    }

    await safeUpdate({
      phase: initialPhase,
      deck: newDeck,
      dealer: dealerInit,
      players: playersInit,
      currentTurn: startingTurn,
    });
  };

  const getNextTurn = (current: string | null) => {
    // Only seat players still connected — a departed player's stale entry
    // would otherwise keep status 'playing' and stall the table forever.
    // Only seat players still connected — a departed player's stale gameData
    // entry would otherwise swallow the turn and stall the hand.
    const names = Object.keys(playersData).filter((n) => roomData?.players?.[n]?.online !== false);
    const idx = current ? names.indexOf(current) : -1;
    for (let i = idx + 1; i < names.length; i++) {
      if (playersData[names[i]]?.status === 'playing') return names[i];
    }
    return null;
  };

  // Serializes hit/stand — a double-tap inside one DB round-trip would pop the
  // same card twice from the stale render-closure deck.
  const actionRef = useRef(false);

  const handleHit = async () => {
    if (currentTurn !== userNickname) return;
    if (actionRef.current) return;

    // Bail BEFORE latching — an early return below the latch would leave it
    // stuck true and brick both Hit and Stand for the rest of the hand.
    const newDeck = [...deck];
    if (newDeck.length === 0) return;

    actionRef.current = true;

    const card = newDeck.pop();
    const myHand = [...(playersData[userNickname]?.hand || []), card];
    const score = calculateBlackjackScore(myHand);

    let nextStatus = 'playing';
    let nextTurn = currentTurn;

    if (score > 21) {
      nextStatus = 'bust';
      nextTurn = getNextTurn(currentTurn);
    } else if (score === 21) {
      nextStatus = 'stand';
      nextTurn = getNextTurn(currentTurn);
    }

    const updates: Record<string, any> = {
      deck: newDeck,
      [`players/${userNickname}/hand`]: myHand,
      [`players/${userNickname}/status`]: nextStatus,
    };

    if (nextTurn !== currentTurn) {
      updates.currentTurn = nextTurn;
      if (!nextTurn) updates.phase = 'dealerTurn';
    }

    await safeUpdate(updates);
    actionRef.current = false;
  };

  const standPlayer = async (targetName: string, notice?: string) => {
    if (!targetName || actionRef.current) return;
    actionRef.current = true;
    try {
      const nextTurn = getNextTurn(targetName);
      const updates: Record<string, any> = {
        [`players/${targetName}/status`]: 'stand',
        currentTurn: nextTurn,
      };
      if (!nextTurn) {
        updates.phase = 'dealerTurn';
      }
      if (notice) setErrorMsg(notice);
      await safeUpdate(updates);
    } finally {
      actionRef.current = false;
    }
  };

  const handleStand = async () => {
    if (currentTurn !== userNickname || !userNickname) return;
    await standPlayer(userNickname);
  };

  // Host Disconnect Watchdog: auto-stand if active player leaves or stays offline > 15s (ADR-0001).
  useDisconnectWatchdog({
    enabled: isHost && phase === 'playing',
    subject: currentTurn,
    players: roomData?.players,
    onTrigger: () => {
      if (!currentTurn) return;
      void standPlayer(currentTurn, `${currentTurn} หลุดการเชื่อมต่อ — สั่งอยู่ (Stand) อัตโนมัติ`);
    },
  });

  // Dealer Auto Play
  useEffect(() => {
    if (!isHost || phase !== 'dealerTurn') return;
    if (advancingRef.current) return;
    advancingRef.current = true;

    const playDealer = async () => {
      const currentHand = [...(dealer.hand || [])];
      const currentDeck = [...deck];

      // Skip dealer drawing if every player already busted!
      const anyPlayerAlive = Object.values(playersData).some(
        (p: any) => !evaluateBlackjackHand(p?.hand || []).isBust
      );

      if (anyPlayerAlive) {
        let score = calculateBlackjackScore(currentHand);
        while (score < 17 && currentDeck.length > 0) {
          const card = currentDeck.pop();
          currentHand.push(card);
          score = calculateBlackjackScore(currentHand);
        }
      }

      await new Promise((r) => setTimeout(r, 1000));

      const winners = Object.entries(playersData)
        .filter(([, p]: [string, any]) => {
          const res = compareBlackjackHands(p?.hand || [], currentHand);
          return res === 'win' || res === 'blackjack';
        })
        .map(([name]) => name);

      await completeGameRound(
        roomStore,
        roomId || '',
        'blackjack',
        {
          phase: 'result',
          deck: currentDeck,
          dealer: { hand: currentHand },
        },
        winners
      );
      advancingRef.current = false;
    };

    playDealer();
  }, [phase, isHost]);

  const handleBackToLobby = async () => {
    if (!isHost) return;
    if (roomId) await roomStore.returnToLobby(roomId);
  };

  const renderErrorToast = () => {
    if (!errorMsg) return null;
    return (
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-red-600 border border-red-500 text-white px-4 py-2 rounded-2xl font-bold text-sm shadow-[0_0_15px_rgba(220,38,38,0.5)] animate-fade-in">
        {errorMsg}
      </div>
    );
  };

  if (!roomData) return null;

  const dealerScore = calculateBlackjackScore(dealer.hand || []);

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
    <div className="flex-1 flex flex-col py-2 animate-fade-in relative bg-slate-950 text-slate-200">
      {renderErrorToast()}
      {showConfirm && <LeaveConfirmModal onConfirm={confirmLeave} onCancel={cancelLeave} />}

      {/* Top Bar */}
      <div className="px-4 py-1 flex items-center justify-between">
        <span className="text-xs font-black text-sky-400 uppercase tracking-widest">🃏 แบล็คแจ็ค</span>
        <button
          type="button"
          onClick={requestLeave}
          aria-label="ออกจากเกม"
          className="inline-flex items-center gap-1 text-xs font-bold text-rose-400 bg-rose-500/10 border border-rose-500/30 px-3 py-1.5 rounded-xl active:scale-95 transition-all"
        >
          <LogOut size={13} /> ออก
        </button>
      </div>

      {/* Dealer Area */}
      <div className="flex flex-col items-center gap-2 mb-6 mt-2">
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-black text-sky-400 uppercase tracking-widest bg-sky-500/10 border border-sky-500/30 px-3 py-1 rounded-lg shadow-[0_0_10px_rgba(56,189,248,0.2)]">
            {t('blackjack.dealer') || 'เจ้ามือ (AI)'}
          </span>
          {phase === 'playing' && dealer.hand?.[0] && (
            <span className="text-[12px] font-black px-3 py-1 rounded-lg border bg-slate-900 text-slate-300 border-slate-700">
              {calculateBlackjackScore([dealer.hand[0]])} + ?
            </span>
          )}
          {phase !== 'playing' && (
            <span
              className={`text-[12px] font-black px-3 py-1 rounded-lg border uppercase tracking-widest ${
                dealerScore > 21
                  ? 'bg-red-950/50 text-red-500 border-red-500/30 shadow-[0_0_10px_rgba(239,68,68,0.3)]'
                  : 'bg-slate-900 text-slate-300 border-slate-700'
              }`}
            >
              {dealerScore}
            </span>
          )}
        </div>
        <div className="flex gap-[-20px] mt-2 scale-110">
          {(dealer.hand || []).map((card: any, i: number) => (
            <div key={i} className={i > 0 ? '-ml-12' : ''}>
              <PlayingCard card={card} hidden={phase === 'playing' && i === 1} size="sm" />
            </div>
          ))}
        </div>
      </div>

      {/* Players Area */}
      <div className="flex-1 overflow-y-auto space-y-4 pb-28 custom-scrollbar px-2">
        {Object.entries(playersData).map(([name, data]: [string, any]) => (
          <BlackjackPlayerCard
            key={name}
            name={name}
            data={data}
            userNickname={userNickname}
            currentTurn={currentTurn}
            phase={phase}
            avatar={roomData.players[name]?.avatar}
            avatarColor={roomData.players[name]?.avatarColor}
            handleHit={handleHit}
            handleStand={handleStand}
          />
        ))}
      </div>

      {/* Sticky Bottom Controls for Active Player */}
      {phase === 'playing' && currentTurn === userNickname && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-slate-950/95 backdrop-blur-md border-t border-sky-500/30 z-30">
          <div className="flex gap-3 max-w-md mx-auto">
            <GiantButton color="sky" onClick={handleHit} className="flex-1">
              จั่ว (HIT)
            </GiantButton>
            <button
              type="button"
              onClick={handleStand}
              className="flex-1 min-h-[52px] py-4 text-sm font-black uppercase tracking-widest border border-slate-600 bg-slate-800 text-slate-200 rounded-2xl active:scale-95 transition-all hover:border-slate-400"
            >
              อยู่ (STAND)
            </button>
          </div>
        </div>
      )}

      {/* Result Layer */}
      <BlackjackResultModal
        phase={phase}
        playersData={playersData}
        dealerHand={dealer.hand || []}
        isHost={isHost}
        startGame={startGame}
        handleBackToLobby={handleBackToLobby}
      />
    </div>
  );
};

export default Blackjack;
