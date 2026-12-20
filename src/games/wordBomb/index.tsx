import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { getRandomCategories } from './wordBombData';
import { useGameLeave, useTurnNotification, useGameUpdate, useGameTimer, useActionGuard, usePersonalOutcome } from '@/hooks';
import { useGame } from '@/contexts/GameContext';
import { roomStore } from '@/store';
import { completeGameRound } from '@/store/gameOutcome';
import { feedback } from '@/utils/feedback';
import { WaitingPhase } from './WaitingPhase';
import { PlayingPhase } from './PlayingPhase';
import { FinishedPhase } from './FinishedPhase';

const MAX_LIVES = 3;
const MIN_PLAYERS_WARNING = 'ต้องการผู้เล่นอย่างน้อย 2 คน (ไม่รวม Host กรรมการ)';

function randomBombTime() {
  return Math.floor(Math.random() * 16) + 10; // 10–25
}

function shuffle(arr: any[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function getNextTurnIndex(
  currentIndex: number,
  turnOrder: string[],
  eliminated: string[],
  roomPlayers?: Record<string, { online?: boolean }>
) {
  const total = turnOrder.length;
  if (total === 0) return 0;
  let next = (currentIndex + 1) % total;
  // Prefer online, non-eliminated players first
  for (let i = 0; i < total; i++) {
    const cand = turnOrder[next];
    const isOnline = !roomPlayers || (roomPlayers[cand] && roomPlayers[cand].online !== false);
    if (!eliminated.includes(cand) && isOnline) return next;
    next = (next + 1) % total;
  }
  // Fallback to any non-eliminated player
  next = (currentIndex + 1) % total;
  for (let i = 0; i < total; i++) {
    if (!eliminated.includes(turnOrder[next])) return next;
    next = (next + 1) % total;
  }
  return next;
}

const WordBomb: React.FC = () => {
  const { t } = useTranslation();
  const { roomId, roomData, userNickname, isHost } = useGame();
  const { safeUpdate, errorMsg, setErrorMsg } = useGameUpdate(roomId);
  
  const gameData = roomData?.gameData || {};
  const players = Object.keys(roomData?.players || {});

  const phase = gameData.phase || 'waiting';
  const category = gameData.category || '';
  const categoryExamples = gameData.categoryExamples || '';
  const currentTurnIndex = gameData.currentTurnIndex ?? 0;
  const turnOrder = React.useMemo(() => gameData.turnOrder || [], [gameData.turnOrder]);
  const lives = gameData.lives || {};
  const bombTime = gameData.bombTime || 15;
  const eliminated = React.useMemo(() => gameData.eliminated || [], [gameData.eliminated]);
  const roundNumber = gameData.roundNumber || 1;

  const activePlayer = turnOrder[currentTurnIndex] || '';
  const isMyTurn = activePlayer === userNickname;

  const { confirmLeave, cancelLeave, showConfirm } = useGameLeave(roomId, userNickname || '');
  useTurnNotification(isMyTurn, phase);

  const [exploding, setExploding] = useState(false);
  const [mysteryFuse, setMysteryFuse] = useState(true);
  const [hostPlays, setHostPlays] = useState(false);
  const explodedRef = useRef(false);
  const { runGuarded: runAdvance } = useActionGuard(`${currentTurnIndex}:${phase}`);

  const survivors = turnOrder.filter((p: string) => !eliminated.includes(p));
  const activeHostPlays = Boolean(gameData.hostPlays);
  usePersonalOutcome({
    gameId: 'wordbomb',
    isFinished: phase === 'finished' && (!isHost || activeHostPlays),
    didWin: survivors[0] === userNickname,
    roundKey: roundNumber,
  });

  const handleBombExplode = useCallback(async () => {
    if (!isHost || phase !== 'playing' || !roomId) return;
    await runAdvance(async () => {
      const currentPlayer = turnOrder[currentTurnIndex] || '';
      const currentLives = lives[currentPlayer] ?? MAX_LIVES;
      const newLives = Math.max(0, currentLives - 1);
      const newLivesMap = { ...lives, [currentPlayer]: newLives };

      const newEliminated = [...eliminated];
      let newPhase = 'playing';

      if (newLives <= 0 && !newEliminated.includes(currentPlayer)) {
        newEliminated.push(currentPlayer);
      }

      const nextSurvivors = turnOrder.filter((p: string) => !newEliminated.includes(p));
      if (nextSurvivors.length <= 1) {
        newPhase = 'finished';
      }

      const nextTurnIndex = getNextTurnIndex(currentTurnIndex, turnOrder, newEliminated, roomData?.players);
      const newDuration = randomBombTime();
      const usedCats: string[] = Array.isArray(gameData.usedCategories) ? gameData.usedCategories : [];
      const catObj = getRandomCategories(1, usedCats)[0];
      const nextUsedCats = usedCats.includes(catObj.category) ? [catObj.category] : [...usedCats, catObj.category];
      const updates = {
        lives: newLivesMap,
        eliminated: newEliminated,
        phase: newPhase,
        currentTurnIndex: nextTurnIndex,
        bombTime: newDuration,
        timerEnd: Date.now() + (newDuration * 1000),
        category: catObj.category,
        categoryExamples: catObj.examples,
        usedCategories: nextUsedCats,
      };

      if (newPhase === 'finished') {
        const winner = nextSurvivors[0];
        await completeGameRound(roomStore, roomId, 'wordbomb', updates, winner ? [winner] : []);
      } else {
        await safeUpdate(`rooms/${roomId}/gameData`, updates);
      }
    });
  }, [isHost, phase, lives, turnOrder, currentTurnIndex, eliminated, roomId, safeUpdate, runAdvance]);

  const { timeLeft } = useGameTimer(gameData.timerEnd, isHost ? handleBombExplode : null);

  useEffect(() => {
    if (phase !== 'playing') {
      if (exploding) setTimeout(() => setExploding(false), 0);
      explodedRef.current = false;
      return;
    }

    if (timeLeft <= 5 && timeLeft > 0) {
      feedback('countdown');
    }

    if (timeLeft > 0) {
      explodedRef.current = false;
      if (exploding) setTimeout(() => setExploding(false), 400);
    }

    if (timeLeft === 0 && gameData.timerEnd && !explodedRef.current) {
      explodedRef.current = true;
      setExploding(true);
      feedback('timeUp');
    }
  }, [timeLeft, phase, exploding, gameData.timerEnd]);

  if (!roomData) return null;

  const handleCorrectAnswer = async () => {
    if (!isHost) return;
    await runAdvance(async () => {
      const nextIdx = getNextTurnIndex(currentTurnIndex, turnOrder, eliminated, roomData?.players);
      const newDuration = randomBombTime();
      await safeUpdate(`rooms/${roomId}/gameData`, {
        currentTurnIndex: nextIdx,
        bombTime: newDuration,
        timerEnd: Date.now() + (newDuration * 1000),
      });
    });
  };

  const eligiblePlayers = hostPlays ? players : players.filter(p => p !== roomData?.host);

  const handleStartGame = async () => {
    if (!isHost) return;
    if (eligiblePlayers.length < 2) {
      setErrorMsg(hostPlays ? 'ต้องการผู้เล่นอย่างน้อย 2 คน' : MIN_PLAYERS_WARNING);
      return;
    }
    await runAdvance(async () => {
      feedback('gameStart');

      const shuffled = shuffle(eligiblePlayers);
      const livesMap: Record<string, number> = {};
      shuffled.forEach(p => { livesMap[p] = MAX_LIVES; });

      const catObj = getRandomCategories(1, [])[0];
      const newDuration = randomBombTime();

      await safeUpdate(`rooms/${roomId}/gameData`, {
        phase: 'playing',
        category: catObj.category,
        categoryExamples: catObj.examples,
        currentTurnIndex: 0,
        turnOrder: shuffled,
        lives: livesMap,
        bombTime: newDuration,
        timerEnd: Date.now() + (newDuration * 1000),
        usedCategories: [catObj.category],
        roundNumber: 1,
        eliminated: [],
        mysteryFuse,
        hostPlays,
      });
    });
  };

  const handleNextCategory = async () => {
    if (!isHost) return;
    await runAdvance(async () => {
      feedback('newRound');

      const usedCats: string[] = Array.isArray(gameData.usedCategories) ? gameData.usedCategories : [];
      const catObj = getRandomCategories(1, usedCats)[0];
      const nextUsedCats = usedCats.includes(catObj.category) ? [catObj.category] : [...usedCats, catObj.category];
      const newDuration = randomBombTime();
      const firstIdx = turnOrder.findIndex((p: string) => survivors.includes(p));

      await safeUpdate(`rooms/${roomId}/gameData`, {
        phase: 'playing',
        category: catObj.category,
        categoryExamples: catObj.examples,
        currentTurnIndex: firstIdx >= 0 ? firstIdx : 0,
        bombTime: newDuration,
        timerEnd: Date.now() + (newDuration * 1000),
        usedCategories: nextUsedCats,
        roundNumber: (roundNumber || 1) + 1,
      });
    });
  };

  const handleBackToLobby = async () => {
    if (!isHost || !roomId) return;
    await roomStore.returnToLobby(roomId);
  };

  const renderErrorToast = () => errorMsg ? (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-red-500 text-white px-4 py-2 rounded-2xl font-bold text-sm shadow-xl animate-fade-in">
      {errorMsg}
    </div>
  ) : null;

  return (
    <>
      {renderErrorToast()}
      {phase === 'waiting' && (
        <WaitingPhase
          isHost={isHost}
          canStart={eligiblePlayers.length >= 2}
          minPlayersWarning={hostPlays ? 'ต้องการผู้เล่นอย่างน้อย 2 คน' : MIN_PLAYERS_WARNING}
          mysteryFuse={mysteryFuse}
          setMysteryFuse={setMysteryFuse}
          hostPlays={hostPlays}
          setHostPlays={setHostPlays}
          showConfirm={showConfirm}
          confirmLeave={confirmLeave}
          cancelLeave={cancelLeave}
          handleStartGame={handleStartGame}
          t={t}
        />
      )}
      {phase === 'finished' && (
        <FinishedPhase
          isHost={isHost}
          winner={turnOrder.filter((p: string) => !eliminated.includes(p))[0] || '???'}
          handleStartGame={handleStartGame}
          handleBackToLobby={handleBackToLobby}
          t={t}
        />
      )}
      {phase === 'playing' && (
        <PlayingPhase
          isHost={isHost}
          showConfirm={showConfirm}
          confirmLeave={confirmLeave}
          cancelLeave={cancelLeave}
          roundNumber={roundNumber}
          category={category}
          timeLeft={timeLeft}
          bombTime={bombTime}
          mysteryFuse={gameData.mysteryFuse !== false}
          exploding={exploding}
          isMyTurn={isMyTurn}
          activePlayer={activePlayer}
          categoryExamples={categoryExamples}
          handleCorrectAnswer={handleCorrectAnswer}
          handleNextCategory={handleNextCategory}
          turnOrder={turnOrder}
          eliminated={eliminated}
          userNickname={userNickname || ''}
          lives={lives}
          handleBackToLobby={handleBackToLobby}
          t={t}
        />
      )}
    </>
  );
};

export default WordBomb;
