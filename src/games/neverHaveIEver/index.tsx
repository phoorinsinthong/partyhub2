import React, { useEffect, useRef } from 'react';
import { recordPersonalGame } from '@/components/features';
import { useGameLeave } from '@/hooks';
import { useGame } from '@/contexts/GameContext';
import { useGameUpdate } from '@/hooks';
import { getRandomStatement } from './neverData';
import { WaitingPhase } from './WaitingPhase';
import { PlayingPhase } from './PlayingPhase';

const NeverHaveIEver: React.FC = () => {
  const { roomId, roomData, userNickname, isHost } = useGame();
  const { safeUpdate, errorMsg } = useGameUpdate(roomId);
  const { requestLeave, confirmLeave, cancelLeave, showConfirm } = useGameLeave(roomId, userNickname || '');

  const advancingRef = useRef(false);

  useEffect(() => {
    recordPersonalGame('neverhaveiever');
  }, []);

  const gameData = roomData?.gameData || {};
  const players = Object.keys(roomData?.players || {});

  if (!roomData) return null;

  // Derived variables
  const phase = gameData.phase || 'waiting';
  const currentQIndex = gameData.currentQuestionIndex ?? 0;
  const currentStatement = gameData.currentStatement || '';
  const responses = gameData.responses?.[currentQIndex] || {};
  const myResponse = responses[userNickname || ''];
  const hasRespondedCount = Object.keys(responses).length;
  const everCount = Object.values(responses).filter((v) => v === true).length;
  const neverCount = Object.values(responses).filter((v) => v === false).length;

  const renderErrorToast = () => {
    if (!errorMsg) return null;
    return (
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-red-600 border border-red-500 text-white px-4 py-2 rounded-2xl font-bold text-sm shadow-[0_0_15px_rgba(220,38,38,0.5)] animate-fade-in">
        {errorMsg}
      </div>
    );
  };

  const handleStart = async () => {
    if (!isHost) return;
    const stmt = getRandomStatement([]);
    await safeUpdate(`rooms/${roomId}/gameData`, {
      phase: 'playing',
      currentQuestionIndex: 0,
      currentStatement: stmt,
      usedStatements: [stmt],
      responses: {},
    });
  };

  const handleResponse = async (val: boolean) => {
    if (myResponse !== undefined) return;
    await safeUpdate(`rooms/${roomId}/gameData/responses/${currentQIndex}`, {
      [userNickname!]: val,
    });
  };

  const nextQuestion = async () => {
    if (!isHost || advancingRef.current) return;
    advancingRef.current = true;
    try {
      const used: string[] = Array.isArray(gameData.usedStatements) ? gameData.usedStatements : [];
      const stmt = getRandomStatement(used);
      const nextUsed = used.includes(stmt) ? [stmt] : [...used, stmt];
      await safeUpdate(`rooms/${roomId}/gameData`, {
        currentQuestionIndex: currentQIndex + 1,
        currentStatement: stmt,
        usedStatements: nextUsed,
      });
    } finally {
      advancingRef.current = false;
    }
  };

  const handleBackToLobby = async () => {
    if (!isHost) return;
    await safeUpdate(`rooms/${roomId}`, { status: 'waiting', currentGame: null, gameData: null });
  };

  if (phase === 'waiting') {
    return (
      <WaitingPhase
        renderErrorToast={renderErrorToast}
        showConfirm={showConfirm}
        confirmLeave={confirmLeave}
        cancelLeave={cancelLeave}
        isHost={isHost}
        handleStart={handleStart}
      />
    );
  }

  return (
    <PlayingPhase
      renderErrorToast={renderErrorToast}
      showConfirm={showConfirm}
      confirmLeave={confirmLeave}
      cancelLeave={cancelLeave}
      currentQIndex={currentQIndex}
      hasRespondedCount={hasRespondedCount}
      players={players}
      currentStatement={currentStatement}
      myResponse={myResponse}
      handleResponse={handleResponse}
      everCount={everCount}
      neverCount={neverCount}
      responses={responses}
      userNickname={userNickname}
      isHost={isHost}
      nextQuestion={nextQuestion}
      handleBackToLobby={handleBackToLobby}
    />
  );
};

export default NeverHaveIEver;
