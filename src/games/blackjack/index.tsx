import React, { useEffect, useRef } from 'react';
import { useGameLeave, useGameUpdate, useDisconnectWatchdog } from '@/hooks';
import { useGame } from '@/contexts/GameContext';
import { roomStore } from '@/store';
import { useTranslation } from 'react-i18next';
import { PlayingCard } from '@/components/ui';
import { createDeck, shuffleDeck, calculateBlackjackScore } from '@/utils/cards';
import { LeaveConfirmModal } from '@/components/ui';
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

    const activePlayers = playerNames.filter((name) => name !== roomData.host);
    activePlayers.forEach((name) => {
      const hand = [newDeck.pop(), newDeck.pop()];
      const score = calculateBlackjackScore(hand);
      playersInit[name] = {
        hand,
        status: score === 21 ? 'stand' : 'playing', // playing, stand, bust
      };
    });

    if (activePlayers.length === 0) {
      setErrorMsg(t('blackjack.minPlayers') || 'ต้องมีผู้เล่นอื่นอย่างน้อย 1 คน');
      return;
    }

    // Determine the first playing turn
    let startingTurn = null;
    let initialPhase = 'playing';
    for (const name of activePlayers) {
      if (playersInit[name].status === 'playing') {
        startingTurn = name;
        break;
      }
    }

    if (!startingTurn) {
      initialPhase = 'dealerTurn';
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

  const handleStand = async () => {
    if (currentTurn !== userNickname) return;
    if (actionRef.current) return;
    actionRef.current = true;

    const nextTurn = getNextTurn(currentTurn);
    const updates: Record<string, any> = {
      [`players/${userNickname}/status`]: 'stand',
      currentTurn: nextTurn,
    };

    if (!nextTurn) {
      updates.phase = 'dealerTurn';
    }

    await safeUpdate(updates);
    actionRef.current = false;
  };

  // Host Disconnect Watchdog: auto-stand if active player leaves or stays offline > 15s (ADR-0001).
  useDisconnectWatchdog({
    enabled: isHost && phase === 'playing',
    subject: currentTurn,
    players: roomData?.players,
    onTrigger: async () => {
      if (!currentTurn) return;
      const nextTurn = getNextTurn(currentTurn);
      const updates: Record<string, any> = {
        [`players/${currentTurn}/status`]: 'stand',
        currentTurn: nextTurn,
      };
      if (!nextTurn) {
        updates.phase = 'dealerTurn';
      }
      setErrorMsg(`${currentTurn} หลุดการเชื่อมต่อ — สั่งอยู่ (Stand) อัตโนมัติ`);
      await safeUpdate(updates);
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

      let score = calculateBlackjackScore(currentHand);
      while (score < 17 && currentDeck.length > 0) {
        const card = currentDeck.pop();
        currentHand.push(card);
        score = calculateBlackjackScore(currentHand);
      }

      await new Promise((r) => setTimeout(r, 1500));

      await safeUpdate({
        phase: 'result',
        deck: currentDeck,
        dealer: { hand: currentHand },
      });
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

      {/* Dealer Area */}
      <div className="flex flex-col items-center gap-2 mb-8 mt-4">
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-black text-sky-400 uppercase tracking-widest bg-sky-500/10 border border-sky-500/30 px-3 py-1 rounded-lg shadow-[0_0_10px_rgba(56,189,248,0.2)]">
            {t('blackjack.dealer') || 'DEALER'}
          </span>
          {phase === 'result' && (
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
            handleHit={handleHit}
            handleStand={handleStand}
          />
        ))}
      </div>

      {/* Result Layer */}
      <BlackjackResultModal
        phase={phase}
        playersData={playersData}
        dealerScore={dealerScore}
        isHost={isHost}
        startGame={startGame}
        handleBackToLobby={handleBackToLobby}
      />
    </div>
  );
};

export default Blackjack;
