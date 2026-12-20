import React, { useState, useEffect, useRef, useCallback } from 'react';
import { WaitingPhase } from './WaitingPhase';
import { PlayingPhase } from './PlayingPhase';
import { VotingPhase } from './VotingPhase';
import { FinishedPhase } from './FinishedPhase';
import { generateInitialState, checkVoteResult } from './spyfallLogic';
import { useGameTimer, useGameLeave, useGameUpdate, useHaptics, useActionGuard, usePersonalOutcome, DISCONNECT_WATCHDOG_GRACE_MS } from '@/hooks';
import { useGame } from '@/contexts/GameContext';
import { roomStore } from '@/store';
import { completeGameRound } from '@/store/gameOutcome';

// How long the losing-vote spy may ponder their bonus guess before the room
// resolves without them.
const SPY_GUESS_WINDOW_MS = 30000;

// ─── Main Component ──────────────────────────────────────────────────────────

const Spyfall: React.FC = () => {
  const { roomId, roomData, userNickname, isHost } = useGame();
  const { safeUpdate, errorMsg, setErrorMsg } = useGameUpdate(roomId);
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

  const statusResetKey = `${roomData?.status}:${gameData.status}`;
  const { runGuarded: runAdvance } = useActionGuard(statusResetKey);
  const { runGuarded: runGuess } = useActionGuard(statusResetKey);
  const { runGuarded: runSubmitVote } = useActionGuard(statusResetKey);
  const voteResultRef = useRef(false);

  const playerList = Object.keys(players);
  const playerCount = playerList.length;
  const gamePlayerList = Object.keys(gameData.players || {});
  const gamePlayerCount = gamePlayerList.length;

  useEffect(() => {
    if (roomData?.status === 'waiting' || gameData.status === 'waiting') {
      voteResultRef.current = false;
    }
  }, [roomData?.status, gameData.status]);

  const isGameFinished = roomData?.status === 'finished' || gameData.status === 'finished';
  const iSpy = Boolean(myGameData.isSpy || myGameData.isAccomplice);
  const iWon = (gameData.winner === 'Spy' && iSpy) || (gameData.winner === 'Civilians' && !iSpy);
  usePersonalOutcome({
    gameId: 'spyfall',
    isFinished: isGameFinished,
    didWin: iWon,
  });

  // ─── Timer ───────────────────────────────────────────────────────────────────

  // Window the losing-vote spy gets for their bonus guess before the room
  // resolves without them (see the watchdog effect below).
  const finishCiviliansWin = useCallback(async (winners: string[]): Promise<boolean> => {
    if (!roomId) return false;
    const ok = await completeGameRound(
      roomStore,
      roomId,
      'spyfall',
      { status: 'finished', winner: 'Civilians' },
      winners
    );
    if (!ok) return false;
    await roomStore.patchRoom(roomId, { status: 'finished' });
    return true;
  }, [roomId]);

  // Round countdown. Previously timeLeft was never set, so every client sat at
  // 0:00 and expiry did nothing. House rule on expiry: civilians failed to
  // identify the spy in time — spy wins.
  const timeExpiredRef = useRef(false);
  useEffect(() => {
    if (gameData.status !== 'playing') timeExpiredRef.current = false;
  }, [gameData.status]);

  const handleTimeExpired = useCallback(async () => {
    if (!isHostActually || gameData.status !== 'playing' || !roomId || timeExpiredRef.current) return;
    timeExpiredRef.current = true;
    const gamePlayers = gameData.players || {};
    const spyTeam = gamePlayerList.filter((p) => gamePlayers[p]?.isSpy || gamePlayers[p]?.isAccomplice);
    const ok = await completeGameRound(roomStore, roomId, 'spyfall', { status: 'finished', winner: 'Spy' }, spyTeam);
    if (ok) await roomStore.patchRoom(roomId, { status: 'finished' });
    else timeExpiredRef.current = false;
  }, [isHostActually, gameData.status, gameData.players, gamePlayerList, roomId]);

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
    const onlinePlayers = gamePlayerList.filter((p) => roomData?.players?.[p]?.online !== false);
    const wantsCount = onlinePlayers.filter((p) => gamePlayers[p]?.wantsToVote).length;
    const threshold = Math.ceil(onlinePlayers.length * 2 / 3);

    if (wantsCount >= threshold && onlinePlayers.length > 0) {
      setTimeout(() => {
        safeUpdate(`rooms/${roomId}/gameData`, {
          status: 'voting',
          timerEnd: null
        });
      }, 0);
    }
  }, [gameData.players, gameData.status, isHostActually, gamePlayerCount, gamePlayerList, roomId, safeUpdate]);

  // ─── Evaluate vote result once every online player has voted ────────────────
  // (host-only; uses 15s Disconnect Watchdog for offline Seats per ADR-0001)
  useEffect(() => {
    if (!isHostActually || gameData.status !== 'voting') return;
    if (gamePlayerCount === 0 || voteResultRef.current) return;

    const gamePlayers = gameData.players || {};
    const roomPlayers = roomData?.players || {};
    const activeUnvoted = gamePlayerList.filter(
      (p) => !gamePlayers[p]?.votedFor && roomPlayers[p] && roomPlayers[p].online !== false
    );
    if (activeUnvoted.length > 0) return;

    const votedCount = gamePlayerList.filter((p) => gamePlayers[p]?.votedFor).length;
    if (votedCount === 0) return;

    const offlineUnvoted = gamePlayerList.filter(
      (p) => !gamePlayers[p]?.votedFor && roomPlayers[p] && roomPlayers[p].online === false
    );

    const evaluateVotes = (skippedOffline: boolean) => {
      if (voteResultRef.current) return;
      voteResultRef.current = true;

      const allowPartialVotes = votedCount < gamePlayerCount;
      if (skippedOffline || allowPartialVotes) {
        setErrorMsg('ข้ามโหวตผู้เล่นที่หลุดการเชื่อมต่อ — กำลังสรุปผลโหวต');
      }

      const result = checkVoteResult(gamePlayers, votedCount, { allowPartialVotes });
      if (!result) {
        voteResultRef.current = false;
        return;
      }

      if (result.forcedSpy) {
        const spyName = gamePlayerList.find((p) => gamePlayers[p]?.isSpy);
        if (spyName) {
          safeUpdate(`rooms/${roomId}/gameData`, {
            spyForced: true,
            spyRevealing: spyName,
            timerEnd: Date.now() + SPY_GUESS_WINDOW_MS,
          });
        }
        return;
      }

      if (result.winner === 'Spy') {
        (async () => {
          const spyTeam = gamePlayerList.filter((p) => gamePlayers[p]?.isSpy || gamePlayers[p]?.isAccomplice);
          const ok = await completeGameRound(roomStore, roomId || '', 'spyfall', { status: 'finished', winner: 'Spy' }, spyTeam);
          if (ok && roomId) {
            await roomStore.patchRoom(roomId, { status: 'finished' });
          } else {
            voteResultRef.current = false;
          }
        })();
        return;
      }

      (async () => {
        const civilians = gamePlayerList.filter((p) => !gamePlayers[p]?.isSpy && !gamePlayers[p]?.isAccomplice);
        const ok = await finishCiviliansWin(civilians);
        if (!ok) voteResultRef.current = false;
      })();
    };

    if (offlineUnvoted.length === 0) {
      evaluateVotes(false);
      return;
    }

    const timer = window.setTimeout(() => evaluateVotes(true), DISCONNECT_WATCHDOG_GRACE_MS);
    return () => window.clearTimeout(timer);
  }, [gameData.players, gameData.status, roomData?.players, isHostActually, gamePlayerCount, gamePlayerList, roomId, roomData?.host, safeUpdate, setErrorMsg, finishCiviliansWin]);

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
      const roomSeat = spyName ? roomData?.players?.[spyName] : undefined;
      const seatGone = !!spyName && (!gameData.players?.[spyName] || !roomSeat);
      const windowOver = typeof gameData.timerEnd === 'number' && Date.now() >= gameData.timerEnd;
      if (!seatGone && !windowOver) return;
      spyStallRef.current = true;
      if (seatGone && spyName) {
        setErrorMsg(`สปาย (${spyName}) ออกจากห้องแล้ว — ชาวบ้านชนะ!`);
      }
      const civilians = gamePlayerList.filter((p) => !gameData.players?.[p]?.isSpy && !gameData.players?.[p]?.isAccomplice);
      const ok = await finishCiviliansWin(civilians);
      if (!ok) spyStallRef.current = false; // failed write — retry next tick
    };

    resolveIfDue();
    const iv = setInterval(resolveIfDue, 1000);
    return () => {
      cancelled = true;
      clearInterval(iv);
    };
  }, [gameData.status, gameData.spyForced, gameData.spyRevealing, gameData.players, roomData?.players, gameData.timerEnd, gamePlayerList, isHostActually, setErrorMsg, finishCiviliansWin]);

  const renderErrorToast = () => errorMsg ? (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-red-600 border border-red-500 text-white px-4 py-2 rounded-2xl font-bold text-sm shadow-[0_0_15px_rgba(220,38,38,0.5)] animate-fade-in">
      {errorMsg}
    </div>
  ) : null;

  if (!roomData) return null;

  // ─── Game Actions ────────────────────────────────────────────────────────────

  const startGame = async () => {
    if (!isHostActually || playerCount < 3) return;
    await runAdvance(async () => {
      vibrateSuccess();

      const { CATS, DEFAULT_LOCATIONS, NON_STANDARD_LOCATIONS } = await import('./spyfallData');

      const pool: Array<{ n: string; r: string[] }> = [];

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

      const finalPool = pool.length === 0 ? CATS[0].places.map(p => ({ n: p.n, r: p.r })) : pool;

      let placeCategory = '';
      const targetIdx = Math.floor(Math.random() * finalPool.length);
      const targetPlace = finalPool[targetIdx];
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
        finalPool,
        placeCategory,
        timerMinutes,
        enableAccomplice,
        targetPlace
      );

      await safeUpdate(`rooms/${roomId}`, {
        status: 'playing',
        gameData: newGameData
      });
    });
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
    if (!selectedGuess || !roomId) return;
    await runGuess(async () => {
      vibrateMedium();
      const isCorrect = selectedGuess === gameData.targetPlace;
      const gamePlayers = gameData.players || {};
      const winners = isCorrect
        ? gamePlayerList.filter((p) => gamePlayers[p]?.isSpy || gamePlayers[p]?.isAccomplice)
        : gamePlayerList.filter((p) => !gamePlayers[p]?.isSpy && !gamePlayers[p]?.isAccomplice);
      const ok = await completeGameRound(
        roomStore,
        roomId,
        'spyfall',
        {
          spyRevealing: nickname,
          winner: isCorrect ? 'Spy' : 'Civilians',
          status: 'finished',
          guess: selectedGuess,
        },
        winners
      );
      if (!ok) return;
      await roomStore.patchRoom(roomId, { status: 'finished' });
      setShowGuessModal(false);
    });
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
    await runSubmitVote(async () => {
      vibrateMedium();
      await safeUpdate(`rooms/${roomId}/gameData/players/${nickname}`, { votedFor: voteTarget });
    });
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
    if (roomId) roomStore.returnToLobby(roomId);
  };

  const handlePlayAgain = async () => {
    if (!isHostActually) return;
    await runAdvance(async () => {
      vibrateMedium();
      await safeUpdate(`rooms/${roomId}/gameData`, { status: 'waiting' });
    });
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

  if (roomData.status === 'waiting' || !gameData.status || gameData.status === 'waiting') {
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
