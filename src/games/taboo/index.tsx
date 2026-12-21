import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useGame } from '@/contexts/GameContext';
import { useGameUpdate, useGameTimer, useGameLeave, useTurnNotification, useActionGuard, usePersonalOutcome, useDisconnectWatchdog } from '@/hooks';
import { roomStore } from '@/store';
import { completeGameRound } from '@/store/gameOutcome';
import { getRandomCards } from './tabooData';
import { feedback } from '@/utils/feedback';

import { WaitingPhase } from './WaitingPhase';
import { FinishedPhase } from './FinishedPhase';
import { ChoosingPhase } from './ChoosingPhase';
import { RoundEndPhase } from './RoundEndPhase';
import { PlayingPhase } from './PlayingPhase';

const ROUND_TIME = 60;
const MAX_SKIPS = 2;

function shuffle(arr: any[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const Taboo = () => {
  const { t } = useTranslation();
  const { roomId, roomData, userNickname, isHost } = useGame();
  const { safeUpdate, errorMsg, setErrorMsg } = useGameUpdate(roomId);
  
  const [showGuesserPicker, setShowGuesserPicker] = useState(false);
  const [cardMode, setCardMode] = useState('all');
  const lastCountdownRef = useRef<number | null>(null);
  const resetKey = `${roomData?.gameData?.round}:${roomData?.gameData?.phase}`;
  const { runGuarded: runAdvance } = useActionGuard(resetKey);
  const { runGuarded: runSkip } = useActionGuard(resetKey);
  const { runGuarded: runConfirm } = useActionGuard(resetKey);
  const { runGuarded: runRoundEnd } = useActionGuard(resetKey);
  const { runGuarded: runStartGame } = useActionGuard(resetKey);

  const { requestLeave, confirmLeave, cancelLeave, showConfirm } = useGameLeave(roomId, userNickname || '');

  const renderErrorToast = () => {
    if (!errorMsg) return null;
    return (
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-red-500 text-white px-4 py-2 rounded-2xl font-bold text-sm shadow-xl">
        {errorMsg}
      </div>
    );
  };

  
  const handleTimeUp = useCallback(async () => {
    if (!isHost) return;
    feedback('timeUp');

    await safeUpdate(`rooms/${roomId}/gameData`, {
      phase: 'roundEnd',
      roundResult: 'timeUp',
      roundEndedAt: Date.now(),
      timerEnd: null
    });
  }, [isHost, roomId, safeUpdate]);

  const { timeLeft } = useGameTimer(roomData?.gameData?.timerEnd, isHost ? handleTimeUp : null);

  const currentDescriber = roomData?.gameData?.describerOrder?.[roomData?.gameData?.currentDescriberIndex ?? 0] || '';
  const isDescriber = userNickname === currentDescriber;
  const phase = roomData?.gameData?.phase || 'waiting';

  useTurnNotification(isDescriber, phase);

  useEffect(() => {
    if (timeLeft <= 5 && timeLeft > 0 && timeLeft !== lastCountdownRef.current) {
      lastCountdownRef.current = timeLeft;
      feedback('countdown');
    }
  }, [timeLeft]);

  const rawScores = roomData?.gameData?.scores || {};
  const maxScoreVal = Math.max(0, ...Object.values(rawScores).map((v) => Number(v) || 0));
  usePersonalOutcome({
    gameId: 'taboo',
    isFinished: phase === 'finished',
    didWin: Boolean(maxScoreVal > 0 && userNickname && (Number(rawScores[userNickname]) || 0) === maxScoreVal),
    roundKey: roomData?.gameData?.round,
  });

  useEffect(() => {
    lastCountdownRef.current = null;
  }, [roomData?.gameData?.round, phase]);

  const handleNextRound = useCallback(async () => {
    if (!isHost || !roomId) return;
    await runAdvance(async () => {
      const gameData = roomData?.gameData || {};
      const currentDescriberIndex = gameData.currentDescriberIndex ?? 0;
      const describerOrder = gameData.describerOrder || [];
      const scores = gameData.scores || {};
      const currentCard = gameData.currentCard || null;
      const usedWords = gameData.usedWords || [];
      const round = gameData.round || 1;

      const nextIndex = currentDescriberIndex + 1;
      const newUsedWords = currentCard ? [...usedWords, currentCard.word] : usedWords;

      if (nextIndex >= describerOrder.length) {
        const sortedScores = Object.entries(scores).sort((a, b) => (b[1] as number) - (a[1] as number));
        const maxScore = sortedScores.length > 0 ? Number(sortedScores[0][1]) : 0;
        const winners = maxScore > 0 ? sortedScores.filter(([, s]) => Number(s) === maxScore).map(([n]) => n) : [];
        await completeGameRound(
          roomStore,
          roomId,
          'taboo',
          { phase: 'finished', usedWords: newUsedWords, timerEnd: null },
          winners
        );
      } else {
        feedback('newRound');
        const [nextCard] = getRandomCards(1, newUsedWords, gameData.cardMode || 'all');

        await safeUpdate(`rooms/${roomId}/gameData`, {
          phase: 'choosing',
          currentDescriberIndex: nextIndex,
          round: round + 1,
          currentCard: null,
          roundStartedAt: 0,
          timerEnd: null,
          skipsUsed: 0,
          usedWords: newUsedWords,
          previewCard: nextCard,
          roundResult: null,
          correctGuesser: null,
        });
      }
    });
  }, [isHost, roomId, safeUpdate, roomData?.gameData, runAdvance]);

  useEffect(() => {
    if (phase !== 'roundEnd' || !isHost) return;
    const t = setTimeout(handleNextRound, 3500);
    return () => clearTimeout(t);
  }, [phase, isHost, handleNextRound]);

  const choosingDescriber =
    roomData?.gameData?.describerOrder?.[roomData?.gameData?.currentDescriberIndex ?? 0] ?? null;
  useDisconnectWatchdog({
    enabled: isHost && (phase === 'choosing' || phase === 'playing'),
    subject: choosingDescriber,
    players: roomData?.players,
    onTrigger: () => {
      if (choosingDescriber) {
        setErrorMsg(`ข้ามตา ${choosingDescriber} (หลุดการเชื่อมต่อ)`);
      }
      handleNextRound();
    },
  });

  if (!roomData) return null;

  const gameData = roomData?.gameData || {};
  const players = Object.keys(roomData?.players || {});
  const currentDescriberIndex = gameData.currentDescriberIndex ?? 0;
  const describerOrder = gameData.describerOrder || [];
  const currentCard = gameData.currentCard || null;
  const scores = gameData.scores || {};
  const round = gameData.round || 1;
  const totalRounds = gameData.totalRounds || players.length;
  const usedWords = gameData.usedWords || [];
  const skipsUsed = gameData.skipsUsed || 0;

  // ─── Host: Start Game ───
  const handleStartGame = async () => {
    if (!isHost) return;
    await runStartGame(async () => {
      feedback('gameStart');
      const order = shuffle(players);
      const initScores: Record<string, number> = {};
      players.forEach((p) => { initScores[p] = 0; });
      const [firstCard] = getRandomCards(1, [], cardMode);

      await safeUpdate(`rooms/${roomId}/gameData`, {
        phase: 'choosing',
        describerOrder: order,
        currentDescriberIndex: 0,
        scores: initScores,
        round: 1,
        totalRounds: order.length,
        usedWords: [],
        currentCard: null,
        roundStartedAt: 0,
        timerEnd: null,
        skipsUsed: 0,
        previewCard: firstCard,
        correctGuesser: null,
        cardMode,
      });
    });
  };

  // ─── Describer: Skip card ───
  const handleSkip = async () => {
    if (!isDescriber || skipsUsed >= MAX_SKIPS || phase !== 'choosing' || !roomId) return;
    await runSkip(async () => {
      feedback('tap');
      const excludeWords = gameData.previewCard?.word ? [...usedWords, gameData.previewCard.word] : usedWords;
      const [newCard] = getRandomCards(1, excludeWords, gameData.cardMode || 'all');
      const result = await roomStore.adapter.runTransaction<number>(
        `rooms/${roomId}/gameData/skipsUsed`,
        (cur) => (typeof cur === 'number' && cur < MAX_SKIPS ? cur + 1 : undefined)
      );
      if (!result.committed) return;
      await safeUpdate(`rooms/${roomId}/gameData`, { previewCard: newCard });
    });
  };

  // ─── Describer: Confirm card, start round ───
  const handleConfirmCard = async () => {
    if (!isDescriber || phase !== 'choosing') return;
    const card = gameData.previewCard;
    if (!card) return;
    await runConfirm(async () => {
      feedback('gameStart');
      await safeUpdate(`rooms/${roomId}/gameData`, {
        phase: 'playing',
        currentCard: card,
        timerEnd: Date.now() + (ROUND_TIME * 1000),
      });
    });
  };

  // ─── Describer: Handle correct guess ───
  const handleCorrectGuess = async (guesserName: string) => {
    if (!isDescriber || !currentCard || phase !== 'playing' || !roomId) return;
    await runRoundEnd(async () => {
      const claim = await roomStore.adapter.runTransaction<string>(
        `rooms/${roomId}/gameData/phase`,
        (cur) => (cur === 'playing' ? 'roundEnd' : undefined)
      );
      if (!claim.committed) return;
      feedback('correctGuess');
      setShowGuesserPicker(false);
      await safeUpdate(`rooms/${roomId}/gameData`, {
        [`scores/${currentDescriber}`]: roomStore.adapter.increment(3),
        [`scores/${guesserName}`]: roomStore.adapter.increment(1),
        phase: 'roundEnd',
        roundResult: 'correct',
        roundEndedAt: Date.now(),
        correctGuesser: guesserName,
        timerEnd: null
      });
    });
  };

  // ─── Describer or Host: Taboo foul (spoke a forbidden word) ───
  const handleTabooFoul = async () => {
    if ((!isDescriber && !isHost) || !currentCard || phase !== 'playing' || !roomId) return;
    await runRoundEnd(async () => {
      const claim = await roomStore.adapter.runTransaction<string>(
        `rooms/${roomId}/gameData/phase`,
        (cur) => (cur === 'playing' ? 'roundEnd' : undefined)
      );
      if (!claim.committed) return;
      feedback('wrong');
      setShowGuesserPicker(false);
      await safeUpdate(`rooms/${roomId}/gameData`, {
        phase: 'roundEnd',
        roundResult: 'foul',
        roundEndedAt: Date.now(),
        correctGuesser: null,
        timerEnd: null,
      });
    });
  };

  // ─── Play Again ───
  const handlePlayAgain = async () => {
    if (!isHost) return;
    await runAdvance(async () => {
      feedback('gameStart');
      const order = shuffle(players);
      const initScores: Record<string, number> = {};
      players.forEach((p) => { initScores[p] = 0; });
      const [firstCard] = getRandomCards(1, [], cardMode);

      await safeUpdate(`rooms/${roomId}/gameData`, {
        phase: 'choosing',
        describerOrder: order,
        currentDescriberIndex: 0,
        scores: initScores,
        round: 1,
        totalRounds: order.length,
        usedWords: [],
        currentCard: null,
        roundStartedAt: 0,
        timerEnd: null,
        skipsUsed: 0,
        previewCard: firstCard,
        roundResult: null,
        correctGuesser: null,
        cardMode,
      });
    });
  };

  const handleBackToLobby = async () => {
    if (!isHost || !roomId) return;
    await roomStore.returnToLobby(roomId);
  };

  const sortedScores = Object.entries(scores).sort((a, b) => (b[1] as number) - (a[1] as number));
  const nonDescribers = players.filter((p) => p !== currentDescriber);

  if (phase === 'waiting') {
    return (
      <WaitingPhase
        renderErrorToast={renderErrorToast}
        t={t}
        players={players}
        ROUND_TIME={ROUND_TIME}
        MAX_SKIPS={MAX_SKIPS}
        isHost={isHost}
        cardMode={cardMode}
        setCardMode={setCardMode}
        handleStartGame={handleStartGame}
      />
    );
  }

  if (phase === 'finished') {
    return (
      <FinishedPhase
        renderErrorToast={renderErrorToast}
        t={t}
        showConfirm={showConfirm}
        confirmLeave={confirmLeave}
        cancelLeave={cancelLeave}
        sortedScores={sortedScores}
        userNickname={userNickname}
        isHost={isHost}
        handlePlayAgain={handlePlayAgain}
        handleBackToLobby={handleBackToLobby}
        requestLeave={requestLeave}
      />
    );
  }

  if (phase === 'choosing') {
    return (
      <ChoosingPhase
        renderErrorToast={renderErrorToast}
        t={t}
        round={round}
        totalRounds={totalRounds}
        isDescriber={isDescriber}
        skipsUsed={skipsUsed}
        MAX_SKIPS={MAX_SKIPS}
        card={gameData.previewCard}
        handleSkip={handleSkip}
        handleConfirmCard={handleConfirmCard}
        currentDescriber={currentDescriber}
        scores={scores}
        sortedScores={sortedScores}
      />
    );
  }

  if (phase === 'roundEnd') {
    return (
      <RoundEndPhase
        renderErrorToast={renderErrorToast}
        t={t}
        roundResult={gameData.roundResult}
        correctGuesser={gameData.correctGuesser}
        currentCard={currentCard}
        sortedScores={sortedScores}
        userNickname={userNickname}
        isHost={isHost}
        currentDescriberIndex={currentDescriberIndex}
        describerOrder={describerOrder}
        handleNextRound={handleNextRound}
      />
    );
  }

  if (phase === 'playing') {
    return (
      <PlayingPhase
        renderErrorToast={renderErrorToast}
        t={t}
        round={round}
        totalRounds={totalRounds}
        currentDescriber={currentDescriber}
        timeLeft={timeLeft}
        isDescriber={isDescriber}
        currentCard={currentCard}
        setShowGuesserPicker={setShowGuesserPicker}
        showGuesserPicker={showGuesserPicker}
        nonDescribers={nonDescribers}
        handleCorrectGuess={handleCorrectGuess}
        handleTabooFoul={handleTabooFoul}
        isHost={isHost}
        sortedScores={sortedScores}
      />
    );
  }

  return null;
};

export default Taboo;
