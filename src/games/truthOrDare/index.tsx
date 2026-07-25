import React, { useEffect, useRef } from 'react';
import { recordPersonalGame } from '@/components/features';
import { useGameLeave } from '@/hooks';
import { useGame } from '@/contexts/GameContext';
import { useGameUpdate } from '@/hooks';
import { TRUTHS, DARES } from './truthData';
import { WaitingPhase } from './WaitingPhase';
import { PlayingPhase } from './PlayingPhase';

const TruthOrDare: React.FC = () => {
  const { roomId, roomData, userNickname, isHost } = useGame();
  const { safeUpdate, errorMsg } = useGameUpdate(roomId);

  const advancingRef = useRef(false);
  const drawingRef = useRef(false);

  const { requestLeave, confirmLeave, cancelLeave, showConfirm } = useGameLeave(roomId, userNickname || '');

  const renderErrorToast = () => {
    if (!errorMsg) return null;
    return (
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-red-600 border border-red-500 text-white px-4 py-2 rounded-2xl font-bold text-sm shadow-[0_0_15px_rgba(220,38,38,0.5)] animate-fade-in">
        {errorMsg}
      </div>
    );
  };

  useEffect(() => {
    recordPersonalGame('truthordare');
  }, []);

  if (!roomData) return null;

  const gameData = roomData?.gameData || {};
  const players = Object.keys(roomData?.players || {});
  const phase = gameData.phase || 'waiting';
  const currentTurnIndex = gameData.currentTurnIndex ?? 0;
  const currentTarget = players[currentTurnIndex % players.length] || '';
  const currentCard = gameData.currentCard || null;
  const cardType = gameData.cardType || '';

  const isMyTurn = userNickname === currentTarget;

  const handleBackToLobby = async () => {
    if (!isHost) return;
    await safeUpdate(`rooms/${roomId}`, { status: 'waiting', currentGame: null, gameData: null });
  };

  const nextTurn = async () => {
    if (advancingRef.current) return;
    advancingRef.current = true;
    try {
      await safeUpdate(`rooms/${roomId}/gameData`, {
        currentTurnIndex: currentTurnIndex + 1,
        phase: 'waiting',
        currentCard: null,
        cardType: null,
      });
    } finally {
      advancingRef.current = false;
    }
  };

  const drawCard = async (type: 'truth' | 'dare') => {
    if (drawingRef.current) return;
    drawingRef.current = true;
    const pool = type === 'truth' ? TRUTHS : DARES;
    const card = pool[Math.floor(Math.random() * pool.length)];
    try {
      await safeUpdate(`rooms/${roomId}/gameData`, {
        phase: 'playing',
        currentCard: card,
        cardType: type,
      });
    } finally {
      drawingRef.current = false;
    }
  };

  if (phase === 'waiting') {
    return (
      <WaitingPhase
        renderErrorToast={renderErrorToast}
        showConfirm={showConfirm}
        confirmLeave={confirmLeave}
        cancelLeave={cancelLeave}
        isMyTurn={isMyTurn}
        currentTarget={currentTarget}
        drawCard={drawCard}
      />
    );
  }

  return (
    <PlayingPhase
      renderErrorToast={renderErrorToast}
      showConfirm={showConfirm}
      confirmLeave={confirmLeave}
      cancelLeave={cancelLeave}
      cardType={cardType}
      currentCard={currentCard}
      currentTarget={currentTarget}
      isHost={isHost}
      nextTurn={nextTurn}
      handleBackToLobby={handleBackToLobby}
    />
  );
};

export default TruthOrDare;
