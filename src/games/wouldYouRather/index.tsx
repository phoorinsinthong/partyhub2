import React, { useEffect, useRef } from 'react';
import { recordPersonalGame } from '@/components/features';
import { useGameLeave } from '@/hooks';
import { useGame } from '@/contexts/GameContext';
import { useGameUpdate } from '@/hooks';
import { getShuffledWyrQuestions } from './wyrData';
import { WaitingPhase } from './WaitingPhase';
import { PlayingPhase } from './PlayingPhase';
import { FinishedPhase } from './FinishedPhase';

const WouldYouRather: React.FC = () => {
  const { roomId, roomData, userNickname, isHost } = useGame();
  const { safeUpdate, errorMsg } = useGameUpdate(roomId);
  const { requestLeave, confirmLeave, cancelLeave, showConfirm } = useGameLeave(roomId, userNickname || '');

  const advancingRef = useRef(false);

  useEffect(() => {
    recordPersonalGame('wouldyourather');
  }, []);

  const gameData = roomData?.gameData || {};
  const players = Object.keys(roomData?.players || {});

  if (!roomData) return null;

  const phase = gameData.phase || 'waiting';
  const currentQIndex = gameData.currentQuestionIndex ?? 0;
  const questions = gameData.questions || [];
  const currentQuestion = questions[currentQIndex];
  const votes = gameData.votes?.[currentQIndex] || {};

  const myVote = userNickname ? votes[userNickname] : null;
  const totalVotes = Object.keys(votes).length;

  const handleStart = async () => {
    if (!isHost) return;
    const qs = getShuffledWyrQuestions(15);
    await safeUpdate(`rooms/${roomId}/gameData`, {
      phase: 'playing',
      questions: qs,
      currentQuestionIndex: 0,
      votes: {},
    });
  };

  const handleVote = async (option: 'a' | 'b') => {
    if (!userNickname || myVote) return;
    await safeUpdate(`rooms/${roomId}/gameData/votes/${currentQIndex}`, {
      [userNickname]: option,
    });
  };

  const nextQuestion = async () => {
    if (!isHost || advancingRef.current) return;
    advancingRef.current = true;
    try {
      if (currentQIndex + 1 >= questions.length) {
        await safeUpdate(`rooms/${roomId}/gameData`, { phase: 'finished' });
      } else {
        await safeUpdate(`rooms/${roomId}/gameData`, {
          currentQuestionIndex: currentQIndex + 1,
        });
      }
    } finally {
      advancingRef.current = false;
    }
  };

  const handleBackToLobby = async () => {
    if (!isHost) return;
    await safeUpdate(`rooms/${roomId}`, { status: 'waiting', currentGame: null, gameData: null });
  };

  const renderErrorToast = () => {
    if (!errorMsg) return null;
    return (
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-red-600 border border-red-500 text-white px-4 py-2 rounded-2xl font-bold text-sm shadow-[0_0_15px_rgba(220,38,38,0.5)] animate-fade-in">
        {errorMsg}
      </div>
    );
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

  if (phase === 'finished') {
    return (
      <FinishedPhase
        renderErrorToast={renderErrorToast}
        showConfirm={showConfirm}
        confirmLeave={confirmLeave}
        cancelLeave={cancelLeave}
        isHost={isHost}
        handleStart={handleStart}
        handleBackToLobby={handleBackToLobby}
      />
    );
  }

  const voteA = Object.values(votes).filter((v) => v === 'a').length;
  const voteB = Object.values(votes).filter((v) => v === 'b').length;
  const percentA = totalVotes > 0 ? Math.round((voteA / totalVotes) * 100) : 50;
  const percentB = totalVotes > 0 ? 100 - percentA : 50;

  return (
    <PlayingPhase
      renderErrorToast={renderErrorToast}
      showConfirm={showConfirm}
      confirmLeave={confirmLeave}
      cancelLeave={cancelLeave}
      currentQIndex={currentQIndex}
      questions={questions}
      totalVotes={totalVotes}
      players={players}
      myVote={myVote}
      handleVote={handleVote}
      percentA={percentA}
      percentB={percentB}
      currentQuestion={currentQuestion}
      isHost={isHost}
      nextQuestion={nextQuestion}
    />
  );
};

export default WouldYouRather;
