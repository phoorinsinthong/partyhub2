import React, { useState, useEffect, useRef, useCallback } from 'react';
import { WaitingPhase } from './WaitingPhase';
import { PlayingPhase } from './PlayingPhase';
import { VotingPhase } from './VotingPhase';
import { FinishedPhase } from './FinishedPhase';
import { generateInitialState, checkVoteResult } from './spyfallLogic';
import { useGameTimer } from '@/hooks';
import { recordWin } from '@/components/features';
import { recordPersonalWin, recordPersonalGame } from '@/components/features';
import { useGameLeave } from '@/hooks';
import { useGame } from '@/contexts/GameContext';
import { useGameUpdate } from '@/hooks';
import { useHaptics } from '@/hooks';

// How long the losing-vote spy may ponder their bonus guess before the room
// resolves without them.
const SPY_GUESS_WINDOW_MS = 30000;

// ─── Main Component ──────────────────────────────────────────────────────────

const Spyfall: React.FC = () => {
  const { roomId, roomData, userNickname, isHost } = useGame();
  const { safeUpdate, errorMsg } = useGameUpdate(roomId);
  const { vibrateLight, vibrateMedium, vibrateSuccess } = useHaptics();

  const nickname = userNickname || '';
  const { requestLeave } = useGameLeave(roomId, nickname);
  const players = roomData?.players || {};
  const gameData = roomData?.gameData || {};
  const isHostActually = isHost;

  const myGameData = (gameData.players && gameData.players[nickname]) || {};

  // State
  const [showLocations, setShowLocations] = useState(false);
  const [showGuessModal, setShowGuessModal] = useState(false);
  const [selectedGuess, setSelectedGuess] = useState('');
  const [selectedCats, setSelectedCats] = useState(['food', 'travel', 'health', 'funny']);
  // No lobby toggles expose these packs yet; startGame still honours them.
  const [useDefaultPack] = useState(false);
  const [useNonStandardPack] = useState(false);
  const [enableAccomplice, setEnableAccomplice] = useState(true);
  const [voteTarget, setVoteTarget] = useState('');
  const [timerMinutes, setTimerMinutes] = useState(8);

    const personalRecordedRef = useRef(false);
  const advancingRef = useRef(false);
  const guessRef = useRef(false);
  const submitVoteRef = useRef(false);
  const voteResultRef = useRef(false);

  const playerList = Object.keys(players);
  const playerCount = playerList.length;
  const gamePlayerList = Object.keys(gameData.players || {});
  const gamePlayerCount = gamePlayerList.length;

  useEffect(() => {
    if (roomData?.status === 'waiting' || gameData.status === 'waiting') {
      personalRecordedRef.current = false;
      advancingRef.current = false;
      guessRef.current = false;
      submitVoteRef.current = false;
      voteResultRef.current = false;
    }
  }, [roomData?.status, gameData.status]);

  useEffect(() => {
    const isFinished = roomData?.status === 'finished' || gameData.status === 'finished';
    if (!isFinished || personalRecordedRef.current) return;
    personalRecordedRef.current = true;
    const gamePlayers = gameData.players || {};
    const myData = gamePlayers[nickname] || {};
    const iSpy = myData.isSpy || myData.isAccomplice;
    const iWon = (gameData.winner === 'Spy' && iSpy) || (gameData.winner === 'Civilians' && !iSpy);
    recordPersonalGame('spyfall');
    if (iWon) recordPersonalWin('spyfall');
  }, [roomData?.status, gameData.status, nickname, gameData.players, gameData.winner]);

  // ─── Timer ───────────────────────────────────────────────────────────────────

  // Window the losing-vote spy gets for their bonus guess before the room
  // resolves without them (see the watchdog effect below).
  const finishCiviliansWin = useCallback(async (winners: string[]): Promise<boolean> => {
    // Gate on the write landing — a failed save must not credit anyone, and
    // callers reset their latches so the resolution can be retried.
    const ok = await safeUpdate(`rooms/${roomId}/gameData`, { status: 'finished', winner: 'Civilians' });
    if (!ok) return false;
    await safeUpdate(`rooms/${roomId}`, { status: 'finished' });
    winners.forEach((w) => recordWin(roomId || '', w, 'spyfall'));
    return true;
  }, [roomId, safeUpdate]);

  // Round countdown. Previously timeLeft was never set, so every client sat at
  // 0:00 and expiry did nothing. House rule on expiry: civilians failed to
  // identify the spy in time — spy wins.
  const handleTimeExpired = useCallback(async () => {
    if (!isHostActually || gameData.status !== 'playing') return;
    await safeUpdate(`rooms/${roomId}/gameData`, { status: 'finished', winner: 'Spy' });
    await safeUpdate(`rooms/${roomId}`, { status: 'finished' });
  }, [isHostActually, gameData.status, roomId, safeUpdate]);

  const { timeLeft } = useGameTimer(
    gameData.status === 'playing' ? gameData.timerEnd ?? null : null,
    isHostActually ? handleTimeExpired : null
  );

  // Failed vote: the spy gets one guess at the location. Only PlayingPhase
  // receives handleReveal, so without this effect the spy could never open
  // the guess modal from VotingPhase and the game deadlocked.
  useEffect(() => {
    if (gameData.spyForced && gameData.spyRevealing === nickname && myGameData.isSpy) {
      const open = setTimeout(() => setShowGuessModal(true), 0);
      return () => clearTimeout(open);
    }
  }, [gameData.spyForced, gameData.spyRevealing, nickname, myGameData.isSpy]);

  // ─── Check vote request threshold ───────────────────────────────────────────

  useEffect(() => {
    if (!isHostActually || gameData.status !== 'playing') return;

    const gamePlayers = gameData.players || {};
    const wantsCount = gamePlayerList.filter(p => gamePlayers[p]?.wantsToVote).length;
    const threshold = Math.ceil(gamePlayerCount * 2 / 3);

    if (wantsCount >= threshold && gamePlayerCount > 0) {
      setTimeout(() => {
        safeUpdate(`rooms/${roomId}/gameData`, {
          status: 'voting',
          timerEnd: null
        });
      }, 0);
    }
  }, [gameData.players, gameData.status, isHostActually, gamePlayerCount, gamePlayerList, roomId, safeUpdate]);

  // ─── Evaluate vote result once every player has voted ───────────────────────
  // (host-only; prevents the game from being stuck on the voting screen)
  useEffect(() => {
    if (!isHostActually || gameData.status !== 'voting') return;
    if (gamePlayerCount === 0 || voteResultRef.current) return;

    const gamePlayers = gameData.players || {};
    const votedCount = gamePlayerList.filter(p => gamePlayers[p]?.votedFor).length;
    if (votedCount < gamePlayerCount) return;

    // Everyone voted — evaluate exactly once.
    voteResultRef.current = true;

    const result = checkVoteResult(gamePlayers, gamePlayerCount);
    if (!result) { voteResultRef.current = false; return; }

    if (result.forcedSpy) {
      // Citizens failed to catch the spy — the spy gets one bounded guess at
      // the place. timerEnd arms the watchdog below so a gone/AFK spy can't
      // hold the room on this screen forever.
      const spyName = gamePlayerList.find(p => gamePlayers[p]?.isSpy);
      if (spyName) {
        safeUpdate(`rooms/${roomId}/gameData`, {
          spyForced: true,
          spyRevealing: spyName,
          timerEnd: Date.now() + SPY_GUESS_WINDOW_MS,
        });
      }
      return;
    }

    // Citizens caught the spy — end the game. Every civilian shares the win
    // (previously only the first non-spy in key order was credited).
    (async () => {
      const civilians = gamePlayerList.filter(p => !gamePlayers[p]?.isSpy);
      const ok = await finishCiviliansWin(civilians);
      if (!ok) voteResultRef.current = false;
    })();
  }, [gameData.players, gameData.status, isHostActually, gamePlayerCount, gamePlayerList, roomId, roomData.host, safeUpdate, finishCiviliansWin]);

  // Watchdog for the post-vote spy guess. handleGuess is the only way out of
  // the forced-guess state and it lives on the spy's client alone — a spy who
  // left the room (or never taps) used to strand every player on the voting
  // screen forever. Seat gone or window expired ⇒ civilians win.
  const spyStallRef = useRef(false);
  useEffect(() => {
    if (!isHostActually || gameData.status !== 'voting' || !gameData.spyForced) {
      spyStallRef.current = false;
      return;
    }
    if (spyStallRef.current) return;

    const spyName = gameData.spyRevealing;
    let cancelled = false;

    const resolveIfDue = async () => {
      if (cancelled || spyStallRef.current) return;
      const seatGone = !!spyName && !gameData.players?.[spyName];
      const windowOver = typeof gameData.timerEnd === 'number' && Date.now() >= gameData.timerEnd;
      if (!seatGone && !windowOver) return;
      spyStallRef.current = true;
      const civilians = gamePlayerList.filter((p) => !gameData.players?.[p]?.isSpy);
      const ok = await finishCiviliansWin(civilians);
      if (!ok) spyStallRef.current = false; // failed write — retry next tick
    };

    resolveIfDue();
    const iv = setInterval(resolveIfDue, 1000);
    return () => {
      cancelled = true;
      clearInterval(iv);
    };
  }, [gameData.status, gameData.spyForced, gameData.spyRevealing, gameData.players, gameData.timerEnd, gamePlayerList, isHostActually, finishCiviliansWin]);

  const renderErrorToast = () => errorMsg ? (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-red-600 border border-red-500 text-white px-4 py-2 rounded-2xl font-bold text-sm shadow-[0_0_15px_rgba(220,38,38,0.5)] animate-fade-in">
      {errorMsg}
    </div>
  ) : null;

  if (!roomData) return null;

  // ─── Game Actions ────────────────────────────────────────────────────────────

  const startGame = async () => {
    if (!isHostActually) return;
    if (playerCount < 3) return;
    if (advancingRef.current) return;
    advancingRef.current = true;
    vibrateSuccess();

    const { CATS, DEFAULT_LOCATIONS, NON_STANDARD_LOCATIONS } = await import('./spyfallData');

    let pool = [];

    selectedCats.forEach(catId => {
      const cat = CATS.find(c => c.id === catId);
      if (cat) pool.push(...cat.places.map(p => ({ n: p.n, r: p.r })));
    });

    if (useDefaultPack) {
      Object.entries(DEFAULT_LOCATIONS).forEach(([name, roles]) => {
        pool.push({ n: name, r: roles });
      });
    }

    if (useNonStandardPack) {
      Object.entries(NON_STANDARD_LOCATIONS).forEach(([name, roles]) => {
        pool.push({ n: name, r: roles });
      });
    }

    if (pool.length === 0) pool = CATS[0].places.map(p => ({ n: p.n, r: p.r }));

    let placeCategory = '';
    const targetIdx = Math.floor(Math.random() * pool.length);
    const targetPlace = pool[targetIdx];
    for (const cat of CATS) {
      if (cat.places.some(p => p.n === targetPlace.n)) {
        placeCategory = cat.name;
        break;
      }
    }
    if (!placeCategory) {
      if (Object.keys(DEFAULT_LOCATIONS).includes(targetPlace.n)) placeCategory = 'ทั่วไป';
      else if (Object.keys(NON_STANDARD_LOCATIONS).includes(targetPlace.n)) placeCategory = 'พิเศษ';
    }

    const newGameData = generateInitialState(
      playerList,
      pool,
      placeCategory,
      timerMinutes,
      enableAccomplice
    );

    try {
      await safeUpdate(`rooms/${roomId}`, {
        status: 'playing',
        gameData: newGameData
      });
    } finally {
      advancingRef.current = false;
    }
  };

  const handleReveal = () => {
    if (!myGameData.isSpy) return;
    vibrateLight();
    setShowGuessModal(true);
  };

  const handleCancelReveal = () => {
    if (gameData.spyForced) return;
    vibrateLight();
    setShowGuessModal(false);
    setSelectedGuess('');
  };

  const handleGuess = async () => {
    if (!selectedGuess) return;
    if (guessRef.current) return;
    guessRef.current = true;
    vibrateMedium();

    const isCorrect = selectedGuess === gameData.targetPlace;
    const gamePlayers = gameData.players || {};
    // A wrong guess means every civilian wins, not just one arbitrary player.
    const winners = isCorrect
      ? [nickname]
      : gamePlayerList.filter(p => !gamePlayers[p]?.isSpy);
    try {
      const writeOk = await safeUpdate(`rooms/${roomId}/gameData`, {
        spyRevealing: nickname,
        winner: isCorrect ? 'Spy' : 'Civilians',
        status: 'finished',
        guess: selectedGuess
      });
      if (!writeOk) return; // latch resets below — the guess can be retried
      await safeUpdate(`rooms/${roomId}`, { status: 'finished' });
      winners.forEach(w => recordWin(roomId || '', w, 'spyfall'));
      setShowGuessModal(false);
    } finally {
      guessRef.current = false;
    }
  };

  const requestVote = async () => {
    vibrateLight();
    await safeUpdate(`rooms/${roomId}/gameData/players/${nickname}`, { wantsToVote: true });
  };

  const cancelVoteRequest = async () => {
    vibrateLight();
    await safeUpdate(`rooms/${roomId}/gameData/players/${nickname}`, { wantsToVote: false });
  };

  const submitVote = async () => {
    if (!voteTarget) return;
    if (submitVoteRef.current) return;
    submitVoteRef.current = true;
    vibrateMedium();
    try {
      await safeUpdate(`rooms/${roomId}/gameData/players/${nickname}`, { votedFor: voteTarget });
    } finally {
      submitVoteRef.current = false;
    }
  };

  const toggleCategory = (id: string) => {
    vibrateLight();
    if (selectedCats.includes(id)) {
      if (selectedCats.length > 1 || useDefaultPack || useNonStandardPack) {
        setSelectedCats(selectedCats.filter(c => c !== id));
      }
    } else {
      setSelectedCats([...selectedCats, id]);
    }
  };

  const resetToLobby = () => {
    vibrateMedium();
    personalRecordedRef.current = false;
    safeUpdate(`rooms/${roomId}`, { status: 'waiting', gameData: null });
  };

  const handlePlayAgain = async () => {
    if (!isHostActually || advancingRef.current) return;
    advancingRef.current = true;
    vibrateMedium();
    personalRecordedRef.current = false;
    try {
      await safeUpdate(`rooms/${roomId}/gameData`, { status: 'waiting' });
    } finally {
      advancingRef.current = false;
    }
  };

  const getVoteRequestInfo = () => {
    const gamePlayers = gameData.players || {};
    const wantsCount = gamePlayerList.filter(p => gamePlayers[p]?.wantsToVote).length;
    const threshold = Math.ceil(gamePlayerCount * 2 / 3);
    return { wantsCount, threshold };
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // RENDER: WAITING / LOBBY
  // ═══════════════════════════════════════════════════════════════════════════════

  if (roomData.status === 'waiting' || gameData.status === 'waiting') {
    return (
      <WaitingPhase
        renderErrorToast={renderErrorToast}
        requestLeave={requestLeave}
        selectedCats={selectedCats}
        isHostActually={isHostActually}
        toggleCategory={toggleCategory}
        timerMinutes={timerMinutes}
        setTimerMinutes={setTimerMinutes}
        enableAccomplice={enableAccomplice}
        setEnableAccomplice={setEnableAccomplice}
        startGame={startGame}
        playerCount={playerCount}
        vibrateLight={vibrateLight}
      />
    );
  }
  // ═══════════════════════════════════════════════════════════════════════════════
  // RENDER: PLAYING
  // ═══════════════════════════════════════════════════════════════════════════════

  if (roomData.status === 'playing' && gameData.status === 'playing') {
    return (
      <PlayingPhase
        renderErrorToast={renderErrorToast}
        gameData={gameData}
        myGameData={myGameData}
        nickname={nickname}
        timeLeft={timeLeft}
        showLocations={showLocations}
        setShowLocations={setShowLocations}
        showGuessModal={showGuessModal}
        setShowGuessModal={setShowGuessModal}
        selectedGuess={selectedGuess}
        setSelectedGuess={setSelectedGuess}
        handleReveal={handleReveal}
        handleCancelReveal={handleCancelReveal}
        handleGuess={handleGuess}
        getVoteRequestInfo={getVoteRequestInfo}
        requestVote={requestVote}
        cancelVoteRequest={cancelVoteRequest}
      />
    );
  }
  // ═══════════════════════════════════════════════════════════════════════════════
  // RENDER: VOTING
  // ═══════════════════════════════════════════════════════════════════════════════

  if (roomData.status === 'playing' && gameData.status === 'voting') {
    const gamePlayers = gameData.players || {};
    const myVote = gamePlayers[nickname]?.votedFor;
    const votedCount = gamePlayerList.filter(p => gamePlayers[p]?.votedFor).length;

    return (
      <VotingPhase
        renderErrorToast={renderErrorToast}
        gameData={gameData}
        myGameData={myGameData}
        nickname={nickname}
        gamePlayerList={gamePlayerList}
        gamePlayerCount={gamePlayerCount}
        myVote={myVote}
        votedCount={votedCount}
        voteTarget={voteTarget}
        setVoteTarget={setVoteTarget}
        submitVote={submitVote}
        showGuessModal={showGuessModal}
        selectedGuess={selectedGuess}
        setSelectedGuess={setSelectedGuess}
        handleGuess={handleGuess}
        vibrateLight={vibrateLight}
      />
    );
  }
  // ═══════════════════════════════════════════════════════════════════════════════
  // RENDER: FINISHED
  // ═══════════════════════════════════════════════════════════════════════════════

  if (roomData.status === 'finished' || gameData.status === 'finished') {
    return (
      <FinishedPhase
        renderErrorToast={renderErrorToast}
        gameData={gameData}
        gamePlayerList={gamePlayerList}
        isHostActually={isHostActually}
        handlePlayAgain={handlePlayAgain}
        resetToLobby={resetToLobby}
        requestLeave={requestLeave}
      />
    );
  }
  // ═══════════════════════════════════════════════════════════════════════════════
  // RENDER: FALLBACK
  // ═══════════════════════════════════════════════════════════════════════════════

  return (
    <div className="w-full flex-center flex-1">
      {renderErrorToast()}
      <div className="w-8 h-8 border-[3px] border-neon-blue/30 border-t-neon-blue rounded-full animate-spin"></div>
    </div>
  );
};

export default Spyfall;
