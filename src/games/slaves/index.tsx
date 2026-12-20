import React, { useState, useRef } from 'react';
import { useGameLeave, useGameUpdate } from '@/hooks';
import { useGame } from '@/contexts/GameContext';
import { roomStore } from '@/store';
import { completeGameRound } from '@/store/gameOutcome';
import { useTranslation } from 'react-i18next';
import { PlayingCard, LeaveConfirmModal, NeonCard, GiantButton, PlayerAvatar } from '@/components/ui';
import { createDeck, shuffleDeck, sortCardsSlaves, analyzePlay, validatePlay } from '@/utils/cards';
import { motion, AnimatePresence } from 'framer-motion';
import { LogOut, RotateCcw } from 'lucide-react';

const Slaves: React.FC = () => {
  const { t } = useTranslation();
  const { roomId, roomData, userNickname, isHost } = useGame();
  const { safeUpdate, errorMsg, setErrorMsg } = useGameUpdate(roomId);
  
  const [selectedCards, setSelectedCards] = useState<any[]>([]);
  // Classic Thai Slaves rules (ADR-0002): Triple cuts Single, Quad cuts Pair, no straights.
  const [localSettings] = useState({ enableBomb: true, allowStraight: false });
  const advancingRef = useRef(false);

  const { requestLeave, confirmLeave, cancelLeave, showConfirm } = useGameLeave(roomId, userNickname || '');

  const renderErrorToast = () => {
    if (!errorMsg) return null;
    return (
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-red-600 border border-red-500 text-white px-4 py-2 rounded-2xl font-bold text-sm shadow-[0_0_15px_rgba(220,38,38,0.5)] animate-fade-in">
        {errorMsg}
      </div>
    );
  };

  if (!roomData || !userNickname) return null;

  const gameData = roomData?.gameData || {};
  const phase = gameData.phase || 'waiting'; // waiting, playing, result
  const playersData = gameData.players || {};
  const currentTurn = gameData.currentTurn || null;
  const table = gameData.table || { cards: [] };
  const roundCount = gameData.roundCount || 1;
  const ranks = gameData.ranks || []; // Ordered list of nicknames who finished
  const playerNames = Object.keys(roomData?.players || {});

  
  const startGame = async () => {
    if (!isHost) return;
    if (playerNames.length < 2) {
      setErrorMsg(t('slaves.minPlayers') || 'ต้องมีผู้เล่นอย่างน้อย 2 คน');
      return;
    }

    const deck = shuffleDeck(createDeck());
    const playersInit: Record<string, any> = {};
    let firstTurn = playerNames[0];

    // Deal cards
    playerNames.forEach(name => { playersInit[name] = { hand: [], isPass: false }; });
    let i = 0;
    while (deck.length > 0) {
      const card = deck.pop();
      playersInit[playerNames[i % playerNames.length]].hand.push(card);
      // In round 1, person with 3♣️ goes first
      if (roundCount === 1 && card.id === '3_of_clubs') {
        firstTurn = playerNames[i % playerNames.length];
      }
      i++;
    }

    // Sort hands
    playerNames.forEach(name => {
      playersInit[name].hand = sortCardsSlaves(playersInit[name].hand);
    });

    // Replay ("เล่นอีกรอบ" from the result modal) bumps the session round so
    // the King leads instead of the 3♣️ rule. A fresh start is always round 1.
    const nextRound = phase === 'result' ? roundCount + 1 : 1;

    // Round 2+ King ↔ Slave 2-card swap (ADR-0002): Slave gives 2 highest cards, King returns 2 lowest.
    let swapNotice = '';
    if (nextRound > 1 && ranks.length >= 2) {
      const king = ranks[0];
      const slave = ranks[ranks.length - 1];
      if (king && slave && king !== slave && playerNames.includes(king) && playerNames.includes(slave)) {
        const kingHand = playersInit[king].hand;
        const slaveHand = playersInit[slave].hand;
        if (kingHand.length >= 2 && slaveHand.length >= 2) {
          const kingLowest = kingHand.splice(0, 2);
          const slaveHighest = slaveHand.splice(slaveHand.length - 2, 2);
          playersInit[king].hand = sortCardsSlaves([...kingHand, ...slaveHighest]);
          playersInit[slave].hand = sortCardsSlaves([...slaveHand, ...kingLowest]);
          swapNotice = `แลกไพ่รอบ ${nextRound}: ${slave} (สลาฟ) มอบไพ่ใหญ่สุด 2 ใบให้ ${king} (คิง)`;
        }
      }
      if (playerNames.includes(king)) {
        firstTurn = king;
      }
    }

    await safeUpdate({
      phase: 'playing',
      players: playersInit,
      settings: localSettings,
      currentTurn: firstTurn,
      table: { cards: [] },
      ranks: [],
      roundCount: nextRound,
      swapNotice,
    });
  };

  const getNextTurn = (current: string | null, currentPlayers: Record<string, any>) => {
    // Only seat players still connected — a departed player keeps their stale
    // gameData entry (with cards) forever, which would swallow the turn.
    const names = Object.keys(currentPlayers).filter((n) => !!roomData?.players?.[n]);
    let idx = current ? names.indexOf(current) : -1;
    for (let i = 0; i < names.length; i++) {
      idx = (idx + 1) % names.length;
      const nextPlayer = names[idx];
      // Skip players who have finished (hand empty) or passed
      if (currentPlayers[nextPlayer].hand && currentPlayers[nextPlayer].hand.length > 0 && !currentPlayers[nextPlayer].isPass) {
        return nextPlayer;
      }
    }
    return null;
  };

  const toggleCardSelection = (card: any) => {
    if (selectedCards.some(c => c.id === card.id)) {
      setSelectedCards(selectedCards.filter(c => c.id !== card.id));
    } else {
      setSelectedCards([...selectedCards, card]);
    }
  };

  const handlePlayCards = async () => {
    if (currentTurn !== userNickname) return;
    if (advancingRef.current) return;
    advancingRef.current = true;
    
    // In round 1, first play MUST include 3♣️ if table is empty
    if (roundCount === 1 && (!table || table.cards.length === 0)) {
      const has3Clubs = selectedCards.some(c => c.id === '3_of_clubs');
      const myHandHas3Clubs = playersData[userNickname].hand.some((c: any) => c.id === '3_of_clubs');
      if (myHandHas3Clubs && !has3Clubs) {
        setErrorMsg(t('slaves.mustPlay3Clubs') || 'ตาแรกต้องลง 3 ดอกจิก');
        setTimeout(() => setErrorMsg(''), 2000);
        advancingRef.current = false;
        return;
      }
    }

    const play = analyzePlay(selectedCards);
    if (!play) {
      setErrorMsg(t('slaves.invalidPlay') || 'รูปแบบไพ่ไม่ถูกต้อง');
      setTimeout(() => setErrorMsg(''), 2000);
      advancingRef.current = false;
      return;
    }

    const currentSettings = gameData.settings || { enableBomb: true, allowStraight: false };

    if (!validatePlay(selectedCards, table, currentSettings)) {
      setErrorMsg(t('slaves.tooSmall') || 'ไพ่เล็กกว่าบนโต๊ะ หรือรูปแบบไม่ตรงกัน');
      setTimeout(() => setErrorMsg(''), 2000);
      advancingRef.current = false;
      return;
    }

    // Remove cards from hand
    const myHand = playersData[userNickname].hand || [];
    const newHand = myHand.filter((c: any) => !selectedCards.some(sc => sc.id === c.id));
    
    const updates: Record<string, any> = {
      table: {
        cards: selectedCards,
        playedBy: userNickname,
        type: play,
        highestCard: play.highestCard
      },
      [`players/${userNickname}/hand`]: newHand,
    };

    const updatedPlayers: Record<string, any> = {
      ...playersData,
      [userNickname]: { ...playersData[userNickname], hand: newHand },
    };

    const nextTurn = getNextTurn(userNickname, updatedPlayers);
    if (nextTurn && nextTurn !== userNickname) {
      updates.currentTurn = nextTurn;
    } else {
      // Everyone else passed or finished -> table clears immediately!
      updates.table = { cards: [] };
      const fallbackLeader =
        newHand.length > 0
          ? userNickname
          : playerNames.find((n) => n !== userNickname && (updatedPlayers[n]?.hand?.length || 0) > 0) || null;
      updates.currentTurn = fallbackLeader;
      playerNames.forEach((name) => {
        updates[`players/${name}/isPass`] = false;
      });
    }

    // Check if finished
    let kingToRecord: string | null = null;
    if (newHand.length === 0) {
      const newRanks = [...ranks, userNickname];
      updates.ranks = newRanks;

      const survivors = playerNames.filter(name => ((playersData[name]?.hand?.length || 0) > 0 && name !== userNickname));
      if (survivors.length <= 1) {
        if (survivors.length === 1) newRanks.push(survivors[0]);
        updates.phase = 'result';
        updates.ranks = newRanks;
        kingToRecord = newRanks.length > 0 ? newRanks[0] : null;
      }
    }

    if (kingToRecord && roomId) {
      await completeGameRound(roomStore, roomId, 'slaves', updates, [kingToRecord]);
    } else {
      await safeUpdate(updates);
    }
    setSelectedCards([]);
    advancingRef.current = false;
  };

  const handlePass = async () => {
    if (currentTurn !== userNickname) return;
    // Passing only makes sense against a combo already on the table. On an
    // empty table the leader must play — passing here would also compute the
    // next lead from a nonexistent table.playedBy.
    if (!table.cards || table.cards.length === 0) return;

    const updates: Record<string, any> = {
      [`players/${userNickname}/isPass`]: true,
    };

    const updatedPlayers: Record<string, any> = {
      ...playersData,
      [userNickname]: { ...playersData[userNickname], isPass: true },
    };

    const nextTurn = getNextTurn(userNickname, updatedPlayers);
    const tableOwner = table.playedBy;
    // If turn loops back to the player who owns the table combo (or nobody left), clear the table!
    if (nextTurn && nextTurn !== tableOwner) {
      updates.currentTurn = nextTurn;
    } else {
      updates.table = { cards: [] };
      const ownerHasCards = (updatedPlayers[tableOwner]?.hand?.length || 0) > 0;
      let starter = ownerHasCards ? tableOwner : getNextTurn(tableOwner, {
        ...updatedPlayers,
        ...Object.fromEntries(playerNames.map((n) => [n, { ...updatedPlayers[n], isPass: false }])),
      });
      if (!starter) {
        starter = playerNames.find((n) => (updatedPlayers[n]?.hand?.length || 0) > 0) || tableOwner;
      }
      updates.currentTurn = starter;
      playerNames.forEach((name) => {
        updates[`players/${name}/isPass`] = false;
      });
    }

    await safeUpdate(updates);
    setSelectedCards([]);
  };

  const handleBackToLobby = async () => {
    if (!isHost) return;
    if (roomId) await roomStore.returnToLobby(roomId);
  };

  if (phase === 'waiting') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-6 py-8 animate-fade-in relative z-10 px-4">
        {renderErrorToast()}
        {showConfirm && <LeaveConfirmModal onConfirm={confirmLeave} onCancel={cancelLeave} />}
        
        <NeonCard color="amber" className="p-8 flex flex-col items-center text-center max-w-sm w-full mx-auto">
          <div className="text-6xl animate-pulse mb-6 drop-shadow-[0_0_15px_rgba(255,255,255,0.5)]">👑</div>
          <h2 className="font-display font-black text-2xl text-white mb-2 uppercase tracking-widest">{t('slaves.title') || 'Slave'}</h2>
          <p className="text-slate-400 text-sm mb-8 leading-relaxed">{t('slaves.description') || 'ใครไพ่หมดมือคนแรกคือ King! ใครคนสุดท้ายคือ Slave'}</p>
          
          {isHost ? (
            <GiantButton color="amber" onClick={startGame} className="w-full">
              {t('slaves.startGame') || 'เริ่มแจกไพ่!'}
            </GiantButton>
          ) : (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 font-bold animate-pulse w-full">
              {t('slaves.waitingHost') || 'รอ Host เริ่มเกม...'}
            </div>
          )}
        </NeonCard>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col py-2 animate-fade-in relative h-full z-10">
      {renderErrorToast()}
      {showConfirm && <LeaveConfirmModal onConfirm={confirmLeave} onCancel={cancelLeave} />}

      {/* Header */}
      <div className="px-3 pb-2 flex items-center justify-between">
        <span className="text-xs font-black text-amber-400 uppercase tracking-widest">
          สลาฟ • รอบ {roundCount}
        </span>
        <button
          type="button"
          onClick={requestLeave}
          aria-label="ออกจากเกม"
          className="inline-flex items-center gap-1 text-xs font-bold text-rose-400 bg-rose-500/10 border border-rose-500/30 px-3 py-1.5 rounded-xl active:scale-95 transition-all"
        >
          <LogOut size={13} /> ออก
        </button>
      </div>

      {gameData.swapNotice && (
        <div className="mx-2 mb-2 px-3 py-2 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-bold text-center">
          👑 {gameData.swapNotice}
        </div>
      )}

      {/* Table Area */}
      <div className="flex flex-col items-center justify-center gap-3 py-6 bg-slate-900/60 rounded-3xl mb-4 min-h-[160px] border border-slate-700 shadow-inner mx-2">
        {table.cards && table.cards.length > 0 ? (
          <>
            <div className="flex gap-[-20px]">
              {table.cards.map((c: any, i: number) => (
                <div key={i} className={i > 0 ? '-ml-8' : ''}>
                  <PlayingCard card={c} />
                </div>
              ))}
            </div>
            <p className="text-[11px] font-black text-amber-400 uppercase tracking-widest px-3 py-1 bg-amber-500/10 rounded-full border border-amber-500/30">
              {t('slaves.playedBy', { name: table.playedBy })}
            </p>
          </>
        ) : (
          <span className="text-slate-500 font-bold text-sm italic uppercase tracking-widest">{t('slaves.emptyTable') || 'โต๊ะว่าง'}</span>
        )}
      </div>

      {/* Players List (Status Only) */}
      <div className="flex gap-2 overflow-x-auto pb-4 no-scrollbar px-2">
        {playerNames.map(name => {
          const data = playersData[name];
          if (!data) return null;
          const isTurn = currentTurn === name;
          const isFinished = !data.hand || data.hand.length === 0;
          return (
            <div key={name} className={`flex flex-col items-center gap-1.5 p-2 rounded-2xl border transition-all shrink-0 min-w-[70px] ${isTurn ? 'bg-amber-500/20 border-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.3)]' : 'bg-slate-900 border-slate-700 opacity-80'}`}>
              <div className="relative">
                {isFinished ? (
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm shadow-sm bg-amber-500/20 border border-amber-500/30">
                    🏆
                  </div>
                ) : (
                  <PlayerAvatar
                    seed={roomData.players[name]?.avatar}
                    gradient={roomData.players[name]?.avatarColor}
                    name={name}
                    size="xs"
                    ring={isTurn ? 'gold' : 'lavender'}
                    className="w-8 h-8"
                  />
                )}
                {isTurn && <div className="absolute -top-1 -right-1 w-3 h-3 bg-neon-green rounded-full border border-slate-900 animate-pulse shadow-[0_0_8px_rgba(0,255,0,0.8)]" />}
              </div>
              <span className={`text-[10px] font-bold truncate max-w-[60px] ${isTurn ? 'text-amber-400' : 'text-slate-300'}`}>{name}</span>
              {data.isPass && <span className="text-[9px] font-black text-red-500 uppercase">PASS</span>}
              {!isFinished && <span className="text-[9px] font-black text-slate-400">🎴 {data.hand?.length}</span>}
            </div>
          );
        })}
      </div>

      {/* My Hand Area */}
      <div className="mt-auto bg-slate-900/80 backdrop-blur-md rounded-t-[40px] p-6 shadow-[0_-10px_30px_rgba(0,0,0,0.5)] border-t border-slate-700 pb-8 relative z-20">
        <div className="flex justify-between items-center mb-4">
            <span className="text-[12px] font-black text-amber-400 uppercase tracking-widest drop-shadow-md">{t('slaves.yourHand') || 'ไพ่ของคุณ'}</span>
            <span className="text-[11px] font-bold text-slate-400">{playersData[userNickname]?.hand?.length} {t('common.cards') || 'ใบ'}</span>
        </div>
        
        <div className="flex flex-wrap gap-2 justify-center mb-8 pt-5 max-h-[180px] overflow-y-auto pr-2 custom-scrollbar">
          {(playersData[userNickname]?.hand || []).map((card: any) => {
            const isSelected = selectedCards.some(sc => sc.id === card.id);
            return (
              <div key={card.id} onClick={() => toggleCardSelection(card)} className={`transition-transform active:scale-95 cursor-pointer ${isSelected ? '-translate-y-4 shadow-lg shadow-neon-green/30 rounded-lg' : ''}`}>
                <PlayingCard card={card} selected={isSelected} />
              </div>
            );
          })}
        </div>

        {currentTurn === userNickname && phase === 'playing' && (() => {
          const activeSettings = gameData.settings || { enableBomb: true, allowStraight: false };
          const selectedPlay = selectedCards.length > 0 ? analyzePlay(selectedCards) : null;
          const canPlaySelected = selectedCards.length > 0 && validatePlay(selectedCards, table, activeSettings);
          const tableEmpty = !table?.cards || table.cards.length === 0;
          const isDisallowedStraight =
            !activeSettings.allowStraight &&
            selectedPlay &&
            (selectedPlay.type === 'straight' || selectedPlay.type === 'straight_flush');
          const comboLabel =
            selectedPlay && !isDisallowedStraight
              ? ({ single: 'ใบเดี่ยว', pair: 'คู่', triple: 'ตอง (ตัดใบเดี่ยว)', quad: 'โฟร์ (ตัดคู่)' }[selectedPlay.type] || selectedPlay.type) + ` ${selectedPlay.highestCard.value}`
              : null;

          return (
            <div className="space-y-2.5">
              {selectedCards.length > 0 && (
                <div className="flex items-center justify-between text-xs px-1">
                  <span className={canPlaySelected ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                    {comboLabel ? `${comboLabel}${canPlaySelected ? ' ✓' : ' (เล็กกว่าบนโต๊ะ)'}` : 'รูปแบบไพ่ไม่ถูกต้อง'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedCards([])}
                    className="text-slate-400 hover:text-white font-bold underline"
                  >
                    ล้างที่เลือก
                  </button>
                </div>
              )}
              <div className="flex gap-3">
                <GiantButton color="slate" onClick={handlePass} disabled={tableEmpty} className="flex-1 py-3 text-sm">
                  {t('slaves.pass') || 'ผ่าน'}
                </GiantButton>
                <GiantButton
                  color="amber"
                  onClick={handlePlayCards}
                  disabled={!canPlaySelected}
                  className="flex-1 py-3 text-sm shadow-[0_0_15px_rgba(245,158,11,0.3)]"
                >
                  {t('slaves.play') || 'ลงไพ่'}
                </GiantButton>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Result Modal */}
      <AnimatePresence>
        {phase === 'result' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          >
            <NeonCard color="amber" className="w-full max-w-sm p-8 text-center flex flex-col items-center">
              <h3 className="text-3xl font-black text-amber-400 mb-6 uppercase tracking-widest drop-shadow-md">{t('common.finished') || 'จบเกม!'}</h3>
              <div className="space-y-3 mb-8 w-full">
                  {ranks.map((name: string, i: number) => (
                      <div key={name} className="flex justify-between items-center p-3 rounded-xl bg-slate-900/50 border border-slate-700 shadow-inner">
                          <div className="flex items-center gap-3">
                              <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shadow-sm ${i === 0 ? 'bg-amber-400 text-amber-900 shadow-amber-400/50' : 'bg-slate-800 text-slate-300 border border-slate-600'}`}>{i+1}</span>
                              <span className="font-bold text-white">{name}</span>
                          </div>
                          <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-lg border ${
                            i === 0 ? 'text-amber-400 border-amber-500/30 bg-amber-500/10' : 
                            i === ranks.length - 1 ? 'text-red-400 border-red-500/30 bg-red-500/10' : 
                            'text-slate-400 border-slate-600 bg-slate-800'
                          }`}>
                              {i === 0 ? 'KING 👑' : i === ranks.length - 1 ? 'SLAVE ⛓️' : 'CITIZEN'}
                          </span>
                      </div>
                  ))}
              </div>
              {isHost && (
                  <div className="flex gap-3 w-full">
                      <GiantButton color="amber" onClick={startGame} className="flex-1 py-3 text-sm">
                        <RotateCcw size={16} className="inline mr-1" /> {t('common.playAgain') || 'เล่นอีกรอบ'}
                      </GiantButton>
                      <GiantButton color="slate" onClick={handleBackToLobby} className="flex-1 py-3 text-sm">
                        <LogOut size={16} className="inline mr-1" /> {t('common.backToLobby') || 'Lobby'}
                      </GiantButton>
                  </div>
              )}
            </NeonCard>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Slaves;
