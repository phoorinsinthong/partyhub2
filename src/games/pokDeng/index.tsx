import React, { useState, useRef } from 'react';
import { ref, update, runTransaction } from 'firebase/database';
import { db } from '@/firebase';
import { useGameLeave } from '@/hooks';
import { useGame } from '@/contexts/GameContext';
import { useGameUpdate } from '@/hooks';
import { createDeck, shuffleDeck, calculatePokDeng } from '@/utils/cards';
import { LeaveConfirmModal } from '@/components/ui';
import { recordWin } from '@/components/features';
import { GiantButton } from '@/components/ui';
import { WaitingPhase } from './WaitingPhase';
import { PokDengPlayerCard } from './PokDengPlayerCard';

const PokDeng: React.FC = () => {
  const { roomId, roomData, userNickname, isHost } = useGame();
  const { safeUpdate, errorMsg } = useGameUpdate(roomId);
  const { confirmLeave, cancelLeave, showConfirm, requestLeave } = useGameLeave(roomId, userNickname || '');

  const [showSettings, setShowSettings] = useState(false);
  const [localSettings, setLocalSettings] = useState({ startingChips: 1000 });
  const advancingRef = useRef(false);

  const gameData = roomData?.gameData || {};

  if (!roomData) return null;

  // Derived variables
  const phase = gameData.phase || 'waiting'; // waiting, playing, dealer_action, result
  const deck = gameData.deck || [];
  const playersData = gameData.players || {};
  const playerNames = Object.keys(roomData?.players || {});

  const renderErrorToast = () => {
    if (!errorMsg) return null;
    return (
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] w-[90%] max-w-md animate-in fade-in slide-in-from-top-4">
        <div className="bg-red-500 text-white px-4 py-3 rounded-2xl shadow-lg flex items-center gap-3">
          <div className="p-1 bg-white/20 rounded-lg">
            <span className="text-white">⚠️</span>
          </div>
          <p className="text-[14px] font-bold">{errorMsg}</p>
        </div>
      </div>
    );
  };

  const startGame = async () => {
    if (!isHost) return;
    const newDeck = shuffleDeck(createDeck());
    const playersInit: Record<string, any> = {};
    const startChips = gameData.settings?.startingChips || localSettings.startingChips || 1000;

    playerNames.forEach((name) => {
      const c1 = newDeck.pop();
      const c2 = newDeck.pop();
      playersInit[name] = {
        hand: [c1, c2],
        status: 'playing', // playing, stand, draw
        // Keep existing chips across rounds — but only when truly set, since
        // `|| startChips` would re-endow a player who hit exactly 0.
        chips: typeof playersData[name]?.chips === 'number' ? playersData[name].chips : startChips,
        bet: name === roomData.host ? 0 : 50, // Dealer doesn't bet against himself
        isPok: false,
      };

      const stats = calculatePokDeng([c1, c2]);
      if (stats.weight >= 8) {
        playersInit[name].isPok = true;
        playersInit[name].status = 'stand'; // Pok forces stand
      }
    });

    await safeUpdate({
      phase: 'playing',
      deck: newDeck,
      players: playersInit,
      settings: localSettings,
      roundSettled: false,
    });
  };

  const drawCard = async (playerName: string) => {
    const pData = playersData[playerName];
    if (!pData || pData.hand.length >= 3 || pData.status !== 'playing') return;
    if (advancingRef.current) return;
    advancingRef.current = true;

    // PokDeng has no turn order — two players tapping จั่ว at once both popped
    // from their own stale copy of the deck and the last write won, resurrecting
    // a card that was already dealt. A transaction makes pop-and-deal atomic.
    try {
      await runTransaction(ref(db, `rooms/${roomId}/gameData`), (gd: any) => {
        if (!gd || !Array.isArray(gd.deck) || gd.deck.length === 0) return gd; // nothing left to draw
        const me = gd.players?.[playerName];
        if (!me || me.status !== 'playing' || (me.hand?.length || 0) >= 3) return; // abort
        const card = gd.deck[gd.deck.length - 1];
        return {
          ...gd,
          deck: gd.deck.slice(0, -1),
          players: { ...gd.players, [playerName]: { ...me, hand: [...(me.hand || []), card], status: 'stand' } },
        };
      });
    } finally {
      advancingRef.current = false;
    }
  };

  const setStand = async (playerName: string) => {
    await safeUpdate({
      [`players/${playerName}/status`]: 'stand',
    });
  };

  const finishPhase = async () => {
    if (!isHost) return;
    if (advancingRef.current) return;
    advancingRef.current = true;
    try {
      if (phase === 'playing') {
        await safeUpdate({ phase: 'dealer_action' });
      } else if (phase === 'dealer_action') {
        // Settlement must run at most once — a double-tap here used to credit
        // recordWin twice and double-adjust every chip total.
        if (gameData.roundSettled) return;
        // Calculate winnings
        const dealerName = roomData.host;
        const dealer = playersData[dealerName];
        const dStats = calculatePokDeng(dealer.hand);

        const updates: Record<string, any> = { phase: 'result', roundSettled: true };
        const winners: string[] = [];

        Object.entries(playersData).forEach(([name, p]: [string, any]) => {
          if (name === dealerName) return; // Skip dealer

          const pStats = calculatePokDeng(p.hand);
          let winAmount = 0;

          if (pStats.weight > dStats.weight) {
            winAmount = p.bet * pStats.deng;
            winners.push(name);
          } else if (pStats.weight < dStats.weight) {
            winAmount = -(p.bet * dStats.deng);
            winners.push(dealerName);
          } else if (pStats.deng > dStats.deng) {
            winAmount = p.bet * pStats.deng;
            winners.push(name);
          } else if (pStats.deng < dStats.deng) {
            winAmount = -(p.bet * dStats.deng);
            winners.push(dealerName);
          }

          // typeof check keeps a 0-chip player at 0 instead of the fallback.
          updates[`players/${name}/chips`] = (typeof p.chips === 'number' ? p.chips : 1000) + winAmount;
          updates[`players/${name}/lastResult`] = winAmount;

          // Host balance tracking (Host plays against everyone)
          const hostCurrent =
            updates[`players/${dealerName}/chips`] !== undefined
              ? updates[`players/${dealerName}/chips`]
              : (typeof dealer?.chips === 'number' ? dealer.chips : 1000);
          updates[`players/${dealerName}/chips`] = hostCurrent - winAmount;
        });

        const writeOk = await safeUpdate(updates);
        // Credit scoreboard only after settlement persisted — a failed write
        // plus retry would otherwise count each win twice.
        if (writeOk) winners.forEach((n) => recordWin(roomId!, n, 'pokdeng'));
      }
    } finally {
      advancingRef.current = false;
    }
  };

  const handleBackToLobby = async () => {
    if (!isHost) return;
    await update(ref(db, `rooms/${roomId}`), { status: 'waiting', currentGame: null, gameData: null });
  };

  if (phase === 'waiting') {
    return (
      <WaitingPhase
        renderErrorToast={renderErrorToast}
        showConfirm={showConfirm}
        confirmLeave={confirmLeave}
        cancelLeave={cancelLeave}
        showSettings={showSettings}
        setShowSettings={setShowSettings}
        isHost={isHost}
        localSettings={localSettings}
        setLocalSettings={setLocalSettings}
        startGame={startGame}
      />
    );
  }

  return (
    <div className="flex-1 flex flex-col py-2 animate-fade-in relative h-full bg-slate-950 text-slate-200">
      {renderErrorToast()}
      {showConfirm && <LeaveConfirmModal onConfirm={confirmLeave} onCancel={cancelLeave} />}

      {/* Header Info */}
      <div className="px-4 py-2 flex justify-between items-center mb-2">
        <h2 className="text-[14px] font-black uppercase tracking-widest text-slate-400">
          ป๊อก<span className="text-amber-500">เด้ง</span>
        </h2>
        <button
          onClick={requestLeave}
          className="text-[10px] font-black uppercase tracking-widest text-red-500 px-3 py-1.5 bg-red-500/10 rounded-lg hover:bg-red-500/20 transition-all"
        >
          ออก
        </button>
      </div>

      {/* Players List */}
      <div className="flex-1 overflow-y-auto space-y-4 pb-32 hide-scrollbar px-2">
        {Object.entries(playersData).map(([name, data]: [string, any]) => (
          <PokDengPlayerCard
            key={name}
            name={name}
            data={data}
            userNickname={userNickname}
            hostName={roomData.host}
            phase={phase}
            avatar={roomData.players[name]?.avatar}
            drawCard={drawCard}
            setStand={setStand}
          />
        ))}
      </div>

      {/* Host Controls */}
      <div className="absolute bottom-4 left-0 w-full px-4 z-50">
        {isHost && phase === 'playing' && (
          <GiantButton color="amber" onClick={finishPhase} className="w-full shadow-[0_-10px_30px_rgba(0,0,0,0.5)]">
            เจ้ามือเล่นต่อ
          </GiantButton>
        )}
        {isHost && phase === 'dealer_action' && (
          <div className="flex flex-col gap-3 bg-slate-900 p-4 rounded-3xl border border-slate-800 shadow-[0_-10px_30px_rgba(0,0,0,0.8)]">
            <div className="bg-amber-500/10 p-3 rounded-2xl border border-amber-500/30 text-center">
              <p className="text-[11px] font-black text-amber-500 uppercase tracking-widest mb-1 animate-pulse">
                ตาเจ้ามือแล้ว!
              </p>
              <p className="text-xs font-bold text-slate-300">เลือกว่าจะจั่วเพิ่มหรือวัดแต้มเลย</p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => drawCard(userNickname!)}
                disabled={playersData[userNickname!].hand.length >= 3}
                className="flex-1 py-4 text-[12px] font-black uppercase tracking-widest bg-slate-800 text-slate-300 rounded-xl border border-slate-700 active:scale-95 transition-all disabled:opacity-50 disabled:grayscale"
              >
                จั่วไพ่
              </button>
              <button
                onClick={finishPhase}
                className="flex-1 py-4 text-[12px] font-black uppercase tracking-widest bg-amber-500 text-slate-900 rounded-xl border border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.5)] active:scale-95 transition-all"
              >
                วัดแต้มทั้งหมด
              </button>
            </div>
          </div>
        )}
        {isHost && phase === 'result' && (
          <div className="flex gap-3 bg-slate-900 p-4 rounded-3xl border border-slate-800 shadow-[0_-10px_30px_rgba(0,0,0,0.8)]">
            <GiantButton color="amber" onClick={startGame} className="flex-1">
              เล่นรอบใหม่
            </GiantButton>
            <button
              onClick={handleBackToLobby}
              className="flex-1 py-3 text-[12px] font-black uppercase tracking-widest border border-slate-700 bg-slate-800 text-slate-400 rounded-2xl active:scale-95 transition-all"
            >
              กลับ Lobby
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default PokDeng;
