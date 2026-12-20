import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, ChevronRight, LogOut, Settings, Layers } from 'lucide-react';
import { recordPersonalGame } from '@/store/gameOutcome';
import { useGameLeave, useGameUpdate, useHaptics } from '@/hooks';
import { useGame } from '@/contexts/GameContext';
import { roomStore } from '@/store';
import { NeonCard, GiantButton, EpicPopup, LeaveConfirmModal, PlayerAvatar } from '@/components/ui';
import { DrinkingCard } from './DrinkingCard';
import { RuleEditorModal } from './RuleEditorModal';

const DEFAULT_RULES: Record<string, string> = {
  'A': 'ดื่มคนเดียว',
  '2': 'เลือกเพื่อนดื่ม 1 คน',
  '3': 'เลือกเพื่อนดื่ม 2 คน',
  '4': 'คนทางซ้ายดื่ม',
  '5': 'ดื่มทุกคน!',
  '6': 'Thumb Master — คนช้าสุดดื่ม',
  '7': 'Heaven — ชูมือ คนช้าดื่ม',
  '8': 'Mate — เลือกคู่ดื่มจนจบ',
  '9': 'Rhyme — คล้องจอง',
  '10': 'Categories — เลือกหมวด',
  'J': 'Rule Maker — ตั้งกฎ',
  'Q': 'Question Master',
  'K': "King's Cup — ดื่มทั้งแก้ว!",
};

const DrinkingGame: React.FC = () => {
  const { roomId, roomData, userNickname, isHost } = useGame();
  const { safeUpdate, errorMsg } = useGameUpdate(roomId);
  const { vibrateLight, vibrateMedium, vibrateSuccess } = useHaptics();
  const { requestLeave, confirmLeave, cancelLeave, showConfirm } = useGameLeave(roomId, userNickname || '');

  const [isDrawing, setIsDrawing] = useState(false);
  const [showRuleEditor, setShowRuleEditor] = useState(false);
  const [editingRules, setEditingRules] = useState<Record<string, string>>({});
  const [rulePopup, setRulePopup] = useState<{ show: boolean; card: any }>({ show: false, card: null });

  const gameRecordedRef = useRef(false);
  const drawingCardRef = useRef(false);

  // Derived variables
  const gameData = roomData?.gameData || {};
  const deck = gameData.deck || [];
  const drawnCards = gameData.drawnCards || [];
  const currentCard = gameData.currentCard || null;
  const playerNames = roomData?.players ? Object.keys(roomData.players).sort() : [];
  const turnIndex = gameData.turnIndex ?? 0;
  const currentTurnPlayer = playerNames[turnIndex % playerNames.length] || '';
  const isMyTurn = currentTurnPlayer === userNickname;
  const customRules = gameData.customRules || {};
  const rules = { ...DEFAULT_RULES, ...customRules };

  useEffect(() => {
    if (!gameRecordedRef.current) {
      gameRecordedRef.current = true;
      recordPersonalGame('drinking');
    }
  }, []);

  const buildShuffledDeck = () => {
    const suits = ['hearts', 'diamonds', 'clubs', 'spades'];
    const vals = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    const d: any[] = [];
    suits.forEach((s) => vals.forEach((v) => d.push({ s, v, id: `${v}-${s}-${Math.random()}` })));
    for (let i = d.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [d[i], d[j]] = [d[j], d[i]];
    }
    return d;
  };

  useEffect(() => {
    if (isHost && roomId && deck.length === 0 && drawnCards.length === 0) {
      roomStore.patchGameData(roomId, {
        deck: buildShuffledDeck(),
        drawnCards: [],
        currentCard: null,
        turnIndex: 0,
        lastAction: { type: 'init', by: userNickname, time: Date.now() },
      });
    }
  }, [isHost, roomId, deck.length, drawnCards.length, userNickname]);

  const resetGame = async () => {
    if (!isHost || !roomId) return;
    vibrateMedium();
    await safeUpdate(`rooms/${roomId}/gameData`, {
      deck: buildShuffledDeck(),
      drawnCards: [],
      currentCard: null,
      turnIndex: 0,
      lastAction: { type: 'reset', by: userNickname, time: Date.now() },
    });
  };

  // Show the rule popup to everyone except the drawer when a NEW card lands in
  // gameData. Tracked by card id — the old Date.now()-window compared the
  // drawer's clock against each viewer's, so a device >3s off either never saw
  // the popup or replayed a stale one on reload. Seeding the ref with the card
  // present at mount keeps reload/join from replaying history.
  const seenCardIdRef = useRef(currentCard ? String(currentCard.id) : '');

  useEffect(() => {
    if (!currentCard) return;
    if (gameData.lastAction?.by === userNickname) return;
    const cardId = String(currentCard.id);
    if (cardId === seenCardIdRef.current) return;
    seenCardIdRef.current = cardId;
    setRulePopup({ show: true, card: currentCard });
    vibrateMedium();
  }, [currentCard, gameData.lastAction, userNickname, vibrateMedium]);

  if (!roomData) return null;

  const handleBackToLobby = async () => {
    if (!isHost) return;
    vibrateMedium();
    await safeUpdate(`rooms/${roomId}`, { status: 'waiting', currentGame: null, gameData: null });
  };

  const getRule = (v: string) => rules[v] || '';

  const openRuleEditor = () => {
    vibrateLight();
    setEditingRules({ ...rules });
    setShowRuleEditor(true);
  };

  const saveCustomRules = async () => {
    vibrateSuccess();
    const changed: Record<string, string> = {};
    Object.keys(editingRules).forEach((k) => {
      if (editingRules[k] !== DEFAULT_RULES[k]) changed[k] = editingRules[k];
    });
    await safeUpdate(`rooms/${roomId}/gameData`, {
      customRules: Object.keys(changed).length > 0 ? changed : null,
    });
    setShowRuleEditor(false);
  };

  const drawCard = async () => {
    if (isDrawing || deck.length === 0 || !isMyTurn) return;
    if (drawingCardRef.current) return;
    drawingCardRef.current = true;
    setIsDrawing(true);
    vibrateLight();

    const newDeck = [...deck];
    const card = newDeck.pop();
    const nextTurnIndex = (turnIndex + 1) % playerNames.length;

    await safeUpdate(`rooms/${roomId}/gameData`, {
      deck: newDeck,
      currentCard: card,
      drawnCards: [card, ...drawnCards],
      turnIndex: nextTurnIndex,
      lastAction: { type: 'draw', by: userNickname, card, time: Date.now() },
    });

    vibrateSuccess();
    setTimeout(() => {
      setIsDrawing(false);
      drawingCardRef.current = false;
      setRulePopup({ show: true, card });
    }, 600);
  };

  return (
    <div className="flex-1 flex flex-col py-2 animate-fade-in relative z-10">
      {errorMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-red-600 border border-red-500 text-white px-4 py-2 rounded-2xl font-bold text-sm shadow-[0_0_15px_rgba(220,38,38,0.5)]">
          {errorMsg}
        </div>
      )}
      {showConfirm && <LeaveConfirmModal onConfirm={confirmLeave} onCancel={cancelLeave} />}

      <EpicPopup
        isOpen={rulePopup.show}
        title={`ไพ่ ${rulePopup.card?.v}`}
        subtitle={getRule(rulePopup.card?.v || '')}
        type={rulePopup.card?.s === 'hearts' || rulePopup.card?.s === 'diamonds' ? 'warning' : 'info'}
        onClose={() => setRulePopup({ show: false, card: null })}
      >
        <div className="flex justify-center mt-4 mb-6">
          <DrinkingCard card={rulePopup.card} isLarge={true} />
        </div>
        <GiantButton color="slate" onClick={() => setRulePopup({ show: false, card: null })}>
          ลุยต่อ!
        </GiantButton>
      </EpicPopup>

      <RuleEditorModal
        showRuleEditor={showRuleEditor}
        setShowRuleEditor={setShowRuleEditor}
        defaultRules={DEFAULT_RULES}
        editingRules={editingRules}
        setEditingRules={setEditingRules}
        saveCustomRules={saveCustomRules}
      />

      <div className="flex-between px-2 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-slate-800 flex-center text-xl shadow-neon-blue border border-neon-blue">
            🍺
          </div>
          <div>
            <h2 className="font-display font-black text-white text-lg leading-none uppercase tracking-widest">
              Drinking Game
            </h2>
            <p className="text-[10px] font-bold text-neon-pink mt-1 uppercase tracking-widest">
              ไพ่เหลือ {deck.length} ใบ
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isHost && (
            <button
              onClick={openRuleEditor}
              className="w-10 h-10 rounded-xl bg-slate-800 flex-center text-slate-400 hover:text-white active:scale-95 transition-transform border border-slate-700"
            >
              <Settings size={18} />
            </button>
          )}
          <button
            onClick={requestLeave}
            className="w-10 h-10 rounded-xl bg-slate-800 flex-center text-slate-400 hover:text-white active:scale-95 transition-transform border border-slate-700"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-6 py-4 px-4">
        <NeonCard color={isMyTurn ? 'amber' : 'slate'} glow={isMyTurn} className="w-full max-w-sm text-center py-6">
          <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">Current Turn</p>
          <div className="flex-center gap-3">
            <PlayerAvatar
              seed={roomData.players[currentTurnPlayer]?.avatar}
              gradient={roomData.players[currentTurnPlayer]?.avatarColor}
              name={currentTurnPlayer}
              size="md"
              ring={isMyTurn ? 'gold' : 'lavender'}
              className="w-12 h-12"
            />
            <span
              className={`font-display text-2xl font-black ${
                isMyTurn ? 'text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.8)]' : 'text-white'
              }`}
            >
              {isMyTurn ? 'ตาของคุณ' : currentTurnPlayer}
            </span>
            {isMyTurn && (
              <motion.div animate={{ x: [0, 5, 0] }} transition={{ repeat: Infinity }}>
                <ChevronRight className="text-amber-400" size={24} />
              </motion.div>
            )}
          </div>
        </NeonCard>

        <div className="relative w-full max-w-sm flex-center perspective-1000 my-8">
          <AnimatePresence mode="wait">
            {isDrawing ? (
              <motion.div
                key="drawing"
                initial={{ y: 50, rotateY: 90, opacity: 0 }}
                animate={{ y: 0, rotateY: 0, opacity: 1 }}
                exit={{ scale: 1.1, opacity: 0 }}
                className="w-56 h-80 bg-slate-800 rounded-3xl border-4 border-neon-blue shadow-neon-blue flex-center"
              >
                <div className="w-12 h-12 border-4 border-neon-blue border-t-transparent rounded-full animate-spin" />
              </motion.div>
            ) : deck.length > 0 ? (
              <div
                onClick={isMyTurn ? drawCard : undefined}
                className={`w-56 h-80 rounded-3xl border-4 flex-center flex-col gap-4 transition-all duration-300 ${
                  isMyTurn
                    ? 'border-neon-pink bg-slate-900 shadow-[0_0_30px_rgba(255,20,147,0.5)] cursor-pointer hover:scale-105 active:scale-95'
                    : 'border-slate-700 bg-slate-900/50 opacity-60 cursor-not-allowed'
                }`}
              >
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-20 rounded-3xl pointer-events-none"></div>
                <Layers
                  size={64}
                  className={isMyTurn ? 'text-neon-pink animate-pulse' : 'text-slate-600'}
                  strokeWidth={1}
                />
                <span
                  className={`font-display font-black text-xl tracking-widest uppercase ${
                    isMyTurn ? 'text-white' : 'text-slate-500'
                  }`}
                >
                  {isMyTurn ? 'TAP TO DRAW' : 'WAITING'}
                </span>
              </div>
            ) : (
              <div className="w-56 h-80 rounded-3xl border-4 border-slate-700 bg-slate-900/50 flex-center flex-col gap-4 p-4 text-center">
                <span className="text-6xl text-slate-600">🏁</span>
                <span className="font-display font-black text-xl text-slate-300 tracking-widest uppercase">
                  ไพ่หมดแล้ว!
                </span>
                {isHost && (
                  <GiantButton color="pink" onClick={resetGame} className="w-full py-3 text-sm">
                    สับไพ่เล่นต่อ
                  </GiantButton>
                )}
              </div>
            )}
          </AnimatePresence>
        </div>

        {currentCard && (
          <div className="w-full max-w-sm px-4 py-3 rounded-2xl bg-slate-900/80 border border-amber-500/30 text-center">
            <span className="text-xs font-black text-amber-400">
              ไพ่ล่าสุด ({currentCard.v}):{' '}
            </span>
            <span className="text-xs font-bold text-slate-200">
              {rules[currentCard.v] || DEFAULT_RULES[currentCard.v] || 'ทำตามกฎ!'}
            </span>
          </div>
        )}
      </div>

      <div className="mt-auto pt-2 pb-4">
        <div className="flex gap-4 overflow-x-auto px-4 pb-4 snap-x no-scrollbar">
          {drawnCards.slice(0, 8).map((c: any, i: number) => (
            <div key={c.id || i} className="snap-start opacity-70 hover:opacity-100 transition-opacity">
              <DrinkingCard card={c} index={i} isLarge={false} />
            </div>
          ))}
        </div>
      </div>

      {isHost && (
        <div className="mt-auto py-2 px-4 flex-center">
          <button
            onClick={handleBackToLobby}
            className="flex items-center gap-2 text-[12px] font-bold text-slate-400 hover:text-white transition-colors border border-slate-700 rounded-xl px-4 py-2 bg-slate-800"
          >
            <RotateCcw size={14} /> ปิดวง (กลับ Lobby)
          </button>
        </div>
      )}
    </div>
  );
};

export default DrinkingGame;
