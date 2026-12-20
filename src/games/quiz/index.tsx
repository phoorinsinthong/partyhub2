import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useGame } from '@/contexts/GameContext';
import { useGameUpdate, useGameTimer, useGameLeave, useActionGuard } from '@/hooks';
import { roomStore } from '@/store';
import { completeGameRound } from '@/store/gameOutcome';
import { getShuffledQuestions, QUIZ_QUESTIONS } from './quizData';
import { feedback } from '@/utils/feedback';
import { LogOut } from 'lucide-react';

import WaitingPhase from './WaitingPhase';
import PlayingPhase from './PlayingPhase';
import FinishedPhase from './FinishedPhase';

const QUESTION_TIME = 15;
const TOTAL_QUESTIONS = 10;

const Quiz: React.FC = () => {
  const { t } = useTranslation();
  const { roomId, roomData, userNickname, isHost } = useGame();
  const { safeUpdate, errorMsg } = useGameUpdate(roomId);
  const { requestLeave, confirmLeave, cancelLeave, showConfirm } = useGameLeave(roomId, userNickname || '');
  
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);

  const gameData = roomData?.gameData || {};
  const { timeLeft } = useGameTimer(gameData.timerEnd);

  // Derived variables
  const players = Object.keys(roomData?.players || {});
  const currentQ = gameData.currentQuestion || 0;
  const questions = gameData.questions || [];
  const scores = gameData.scores || {};
  const answers = gameData.answers || {};
  const phase = gameData.phase || 'waiting';
  const question = questions[currentQ];
  const usedQuestionIds = gameData.usedQuestionIds || [];

  const { runGuarded: runSubmitAnswer } = useActionGuard(`${phase}:${currentQ}`);
  const { runGuarded: runAdvance } = useActionGuard(`${phase}:${currentQ}`);
  const { runGuarded: runStartQuiz } = useActionGuard(phase);
  const { runGuarded: runPlayAgain } = useActionGuard(phase);

  const prevQRef = useRef(currentQ);
  useEffect(() => {
    if (prevQRef.current !== currentQ) {
      prevQRef.current = currentQ;
      setSelectedAnswer(null);
      setShowResult(false);
    }
  }, [currentQ]);

  const renderErrorToast = () => {
    if (!errorMsg) return null;
    return (
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] w-[90%] max-w-md animate-in fade-in slide-in-from-top-4">
        <div className="bg-red-500 text-white px-4 py-3 rounded-2xl shadow-lg flex items-center gap-3">
          <div className="p-1 bg-white/20 rounded-lg">
            <LogOut size={18} className="rotate-90" />
          </div>
          <p className="text-[14px] font-bold">{errorMsg}</p>
        </div>
      </div>
    );
  };

  if (!roomData) return null;

  const handleStartQuiz = async () => {
    if (!isHost) return;
    await runStartQuiz(async () => {
      feedback('gameStart');
      const qs = getShuffledQuestions(TOTAL_QUESTIONS, usedQuestionIds);
      const pickedIds = qs.map(q => q._idx).filter(i => i !== undefined);
      const newUsedIds = usedQuestionIds.length + pickedIds.length >= QUIZ_QUESTIONS.length ? pickedIds : [...usedQuestionIds, ...pickedIds];
      const initScores: Record<string, number> = {};
      players.forEach((p) => { initScores[p] = 0; });

      await safeUpdate(`rooms/${roomId}/gameData`, {
        phase: 'playing',
        questions: qs,
        currentQuestion: 0,
        scores: initScores,
        answers: {},
        timerEnd: Date.now() + (QUESTION_TIME * 1000),
        usedQuestionIds: newUsedIds,
      });
    });
  };

  const handleAnswer = async (choiceIdx: number) => {
    if (selectedAnswer !== null || answers?.[currentQ]?.[userNickname || ''] || phase !== 'playing' || timeLeft <= 0 || !roomId) return;
    await runSubmitAnswer(async () => {
      setSelectedAnswer(choiceIdx);
      const isCorrect = choiceIdx === question.answer;
      feedback('tap');

      const points = isCorrect ? 10 + timeLeft : 0;
      await roomStore.patchGameData(roomId, {
        [`answers/${currentQ}/${userNickname}`]: { choice: choiceIdx, correct: isCorrect, points },
        ...(isCorrect ? { [`scores/${userNickname}`]: roomStore.adapter.increment(points) } : {}),
      });
    });
  };

  const handleNextQuestion = async () => {
    if (!isHost || !roomId) return;
    await runAdvance(async () => {
      if (currentQ + 1 >= questions.length) {
        const sortedScores = Object.entries(scores).sort((a, b) => (b[1] as number) - (a[1] as number));
        const maxScore = sortedScores.length > 0 ? Number(sortedScores[0][1]) : 0;
        const winners = maxScore > 0 ? sortedScores.filter(([, s]) => Number(s) === maxScore).map(([n]) => n) : [];
        await completeGameRound(roomStore, roomId, 'quiz', { phase: 'finished', timerEnd: null }, winners);
      } else {
        await safeUpdate(`rooms/${roomId}/gameData`, {
          currentQuestion: currentQ + 1,
          timerEnd: Date.now() + (QUESTION_TIME * 1000),
          [`answers/${currentQ + 1}`]: null,
        });
      }
    });
  };

  const handlePlayAgain = async () => {
    if (!isHost) return;
    await runPlayAgain(async () => {
      const qs = getShuffledQuestions(TOTAL_QUESTIONS, usedQuestionIds);
      const pickedIds = qs.map(q => q._idx).filter(i => i !== undefined);
      const newUsedIds = usedQuestionIds.length + pickedIds.length >= QUIZ_QUESTIONS.length ? pickedIds : [...usedQuestionIds, ...pickedIds];
      const initScores: Record<string, number> = {};
      players.forEach((p) => { initScores[p] = 0; });

      await safeUpdate(`rooms/${roomId}/gameData`, {
        phase: 'playing',
        questions: qs,
        currentQuestion: 0,
        scores: initScores,
        answers: {},
        timerEnd: Date.now() + (QUESTION_TIME * 1000),
        usedQuestionIds: newUsedIds,
      });
    });
  };

  const handleBackToLobby = async () => {
    if (!isHost || !roomId) return;
    await roomStore.returnToLobby(roomId);
  };

  if (phase === 'waiting') {
    return (
      <WaitingPhase
        players={players}
        isHost={isHost}
        totalQuestions={TOTAL_QUESTIONS}
        questionTime={QUESTION_TIME}
        handleStartQuiz={handleStartQuiz}
        renderErrorToast={renderErrorToast}
      />
    );
  }

  if (phase === 'finished') {
    return (
      <FinishedPhase
        scores={scores}
        showConfirm={showConfirm}
        confirmLeave={confirmLeave}
        cancelLeave={cancelLeave}
        userNickname={userNickname}
        isHost={isHost}
        handlePlayAgain={handlePlayAgain}
        handleBackToLobby={handleBackToLobby}
        requestLeave={requestLeave}
        renderErrorToast={renderErrorToast}
      />
    );
  }

  return (
    <PlayingPhase
      question={question}
      currentQ={currentQ}
      questionsCount={questions.length}
      timeLeft={timeLeft}
      questionTime={QUESTION_TIME}
      selectedAnswer={selectedAnswer}
      answers={answers}
      userNickname={userNickname}
      showResult={showResult}
      setShowResult={setShowResult}
      handleAnswer={handleAnswer}
      players={players}
      isHost={isHost}
      handleNextQuestion={handleNextQuestion}
      scores={scores}
      renderErrorToast={renderErrorToast}
    />
  );
};

export default Quiz;
