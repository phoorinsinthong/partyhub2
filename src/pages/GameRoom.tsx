import React, { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { roomStore } from '@/store';
import { RefreshCw, LogOut, Crown, ArrowLeftRight } from 'lucide-react';
import { useRoomMembership, useHostPromotedToast } from '@/hooks';
import { GameGuide } from '@/components/features';
import { Scoreboard } from '@/components/features';
import { ConnectionIndicator } from '@/components/core';
import { clearSession } from '@/store/sessionStore';
import { GAME_NAMES, GAME_ICONS } from '@/utils/gameData';
import { GameIcon } from '@/utils/kingdomIcons';
import { fireConfetti } from '@/utils/confetti';
import { GAME_COMPONENTS } from '@/utils/gameRegistry';
import { ErrorBoundary } from '@/components/core';

const PARTY_GAMES = ['drinking', 'truthordare', 'neverhaveiever', 'target', 'wouldyourather', 'wordbomb', 'mathrace'];

// Lazy-load game components

const GameLoadingFallback = () => (
  <div className="flex items-center justify-center flex-1 flex-col gap-3 py-20">
    <div className="w-7 h-7 border-[3px] border-slate-700 border-t-neon-blue rounded-full animate-spin"></div>
    <p className="text-slate-400 text-[13px] font-semibold">กำลังโหลดเกม...</p>
  </div>
);

interface ConfirmModalProps {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}

const ConfirmModal: React.FC<ConfirmModalProps> = ({ message, onConfirm, onCancel }) => (
  <motion.div
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-sm"
    onClick={onCancel}
  >
    <motion.div
      initial={{ scale: 0.92 }} animate={{ scale: 1 }} exit={{ scale: 0.92 }}
      transition={{ duration: 0.15 }}
      className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-[300px] flex flex-col gap-4"
      onClick={e => e.stopPropagation()}
    >
      <p className="font-bold text-[15px] text-white text-center leading-relaxed">{message}</p>
      <div className="flex gap-3">
        <button className="bg-slate-800 border border-slate-700 text-slate-300 font-bold rounded-xl py-3 flex-1 text-[14px]" onClick={onCancel}>ยกเลิก</button>
        <button className="bg-neon-pink text-white font-bold rounded-xl py-3 shadow-[0_0_15px_rgba(255,0,128,0.3)] border border-neon-pink flex-1 text-[14px]" onClick={onConfirm}>ยืนยัน</button>
      </div>
    </motion.div>
  </motion.div>
);

const GameRoom: React.FC = () => {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { roomData, userNickname, isHost } = useRoomMembership({ roomId });
  
  const [restartingOverlay, setRestartingOverlay] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{ message: string; onConfirm: () => void } | null>(null);
  const [actionError, setActionError] = useState('');
  const [showGameSwitcher, setShowGameSwitcher] = useState(false);
  const prevPhaseRef = useRef<string | null>(null);
  const showHostPromotedToast = useHostPromotedToast();

  useEffect(() => {
    if (roomData?.status === 'waiting') {
      navigate(`/lobby/${roomId}`);
    }
  }, [roomData?.status, roomId, navigate]);

  // Show "restarting" overlay + confetti on game finish
  useEffect(() => {
    if (!roomData?.gameData) return;
    const phase = roomData.gameData.phase;
    const gameStatus = roomData.gameData.status;
    const currentState = phase || gameStatus || '';
    const prev = prevPhaseRef.current;
    
    if (prev === 'finished' && currentState === 'waiting') {
      setRestartingOverlay(true);
      const t = setTimeout(() => setRestartingOverlay(false), 2000);
      prevPhaseRef.current = currentState;
      return () => clearTimeout(t);
    }
    
    if (currentState === 'finished' && prev && prev !== 'finished') {
      fireConfetti();
    }
    prevPhaseRef.current = currentState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomData?.gameData?.phase, roomData?.gameData?.status]);

  const showActionError = useCallback((msg: string) => {
    setActionError(msg);
    setTimeout(() => setActionError(''), 3000);
  }, []);

  const handleBack = () => {
    if (!isHost) return;
    setConfirmAction({
      message: 'จบเกมและกลับ Lobby? ข้อมูลเกมจะหายทั้งหมด',
      onConfirm: async () => {
        setConfirmAction(null);
        try {
          if (roomId) await roomStore.returnToLobby(roomId);
          navigate(`/lobby/${roomId}`);
        } catch {
          showActionError('เกิดข้อผิดพลาด ลองอีกครั้ง');
        }
      },
    });
  };

  const handleLeaveGame = () => {
    setConfirmAction({
      message: 'ออกจากเกมกลางคัน?',
      onConfirm: async () => {
        setConfirmAction(null);
        try {
          if (roomId && userNickname) await roomStore.leaveSeat(roomId, userNickname, false);
          // Clear only after the seat is really gone — clearing first meant a
          // failed remove left us in the room with no reconnect option.
          clearSession();
          navigate('/');
        } catch {
          showActionError('เกิดข้อผิดพลาด ลองอีกครั้ง');
        }
      },
    });
  };

  const handleSwitchGame = useCallback(async (gameId: string) => {
    if (!isHost) return;
    setShowGameSwitcher(false);
    try {
      if (roomId) await roomStore.switchGame(roomId, gameId);
    } catch {
      showActionError('เปลี่ยนเกมไม่สำเร็จ');
    }
  }, [isHost, roomId, showActionError]);

  if (!roomData) return (
    <div className="flex items-center justify-center flex-1 flex-col gap-3">
      <div className="w-7 h-7 border-[3px] border-slate-700 border-t-neon-blue rounded-full animate-spin"></div>
      <p className="text-slate-400 text-[13px]">กำลังโหลด...</p>
    </div>
  );

  const meta = {
    icon: GAME_ICONS[roomData.currentGame as keyof typeof GAME_ICONS] || '🎮',
    name: GAME_NAMES[roomData.currentGame as keyof typeof GAME_NAMES] || roomData.currentGame,
  };

  const renderGame = () => {
    const GameComponent = GAME_COMPONENTS[roomData.currentGame as keyof typeof GAME_COMPONENTS];
    if (GameComponent) {
      return <GameComponent />;
    }
    return (
      <div className="bg-slate-900 border border-slate-700 rounded-2xl flex items-center justify-center flex-col p-8 text-center flex-1 gap-3">
        <span className="text-4xl">🔨</span>
        <p className="font-bold text-slate-200">กำลังรอสักครู่...</p>
        <p className="text-slate-400 text-sm">รอหัวห้องเลือกเกม!</p>
      </div>
    );
  };

  return (
    <div className="animate-fade-in flex flex-col flex-1 w-full max-w-3xl mx-auto">
      {actionError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-red-500 text-white px-4 py-2 rounded-2xl font-bold text-sm shadow-xl">
          {actionError}
        </div>
      )}
      <AnimatePresence>
        {showHostPromotedToast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.2 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-neon-green text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-[13px] font-bold"
          >
            <Crown size={16} /> คุณเป็น Host ห้องนี้แล้ว!
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmAction && (
          <ConfirmModal
            message={confirmAction.message}
            onConfirm={confirmAction.onConfirm}
            onCancel={() => setConfirmAction(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {restartingOverlay && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center flex-col gap-3 bg-slate-900/80 backdrop-blur-sm"
          >
            <div className="w-8 h-8 border-[3px] border-slate-700 border-t-neon-blue rounded-full animate-spin" />
            <p className="font-bold text-[15px] text-slate-200">กำลังเริ่มเกมใหม่...</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game Switcher Modal (party games only) */}
      <AnimatePresence>
        {showGameSwitcher && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center p-0 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setShowGameSwitcher(false)}
          >
            <motion.div
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
              className="bg-slate-900 rounded-t-3xl border-t border-slate-700 w-full max-w-[460px] p-5"
              onClick={e => e.stopPropagation()}
            >
              <h3 className="font-display font-bold text-[14px] text-slate-200 mb-3">เปลี่ยนเกม</h3>
              <div className="grid grid-cols-2 gap-2.5">
                {PARTY_GAMES.filter(id => id !== roomData.currentGame).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSwitchGame(id)}
                    className="flex items-center gap-2.5 p-3 min-h-[48px] rounded-2xl bg-kingdom-deep/70 border border-kingdom-lavender/25 hover:border-kingdom-gold/60 active:scale-95 transition-all"
                  >
                    <GameIcon gameId={id} size="md" />
                    <span className="font-bold text-[13px] text-kingdom-cream truncate">{GAME_NAMES[id as keyof typeof GAME_NAMES]}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex justify-between items-center py-2.5 px-3 mb-4 rounded-2xl bg-kingdom-midnight/80 border border-kingdom-gold/25 backdrop-blur-md shadow-soft gap-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          <GameIcon gameId={roomData.currentGame} size="md" framed className="!p-2 !rounded-xl" />
          <span className="font-display font-bold text-[15px] text-kingdom-cream">{meta.name}</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Scoreboard roomId={roomId || ''} isHost={isHost} />
          <ConnectionIndicator />
          {isHost && PARTY_GAMES.includes(roomData.currentGame) && (
            <button
              className="bg-kingdom-deep/75 border border-kingdom-gold/30 text-kingdom-cream font-bold rounded-xl py-2 px-3 text-[12px] min-h-[44px] inline-flex items-center gap-1.5 hover:border-kingdom-gold/60 active:scale-95 transition-all"
              onClick={() => setShowGameSwitcher(true)}
            >
              <ArrowLeftRight size={14} className="text-kingdom-gold" /> เปลี่ยน
            </button>
          )}
          <GameGuide gameId={roomData.currentGame} />
          {isHost ? (
            <button
              className="bg-kingdom-deep/75 border border-kingdom-gold/30 text-kingdom-cream font-bold rounded-xl py-2 px-3 text-[12px] min-h-[44px] inline-flex items-center gap-1.5 hover:border-kingdom-gold/60 active:scale-95 transition-all"
              onClick={handleBack}
            >
              <RefreshCw size={14} className="text-kingdom-gold" /> จบเกม
            </button>
          ) : (
            <button
              className="bg-kingdom-deep/75 border border-kingdom-pink/35 text-kingdom-pink font-bold rounded-xl py-2 px-3 text-[12px] min-h-[44px] inline-flex items-center gap-1.5 hover:border-kingdom-pink/70 active:scale-95 transition-all"
              onClick={handleLeaveGame}
            >
              <LogOut size={14} /> ออก
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col min-h-0 relative">
        {/* Keyed by game id: without it a tripped boundary stays tripped
            forever, so "เลือกเกมอื่น" swaps the game but still shows the error. */}
        <ErrorBoundary
          key={roomData.currentGame}
          fallback={
            <div className="bg-slate-900/80 border border-red-500/30 rounded-3xl p-8 flex flex-col items-center justify-center text-center m-4 shadow-xl">
              <span className="text-5xl mb-4">💥</span>
              <h3 className="text-xl font-bold text-red-400 mb-2">เกมนี้เกิดข้อผิดพลาด</h3>
              <p className="text-slate-400 text-sm mb-6 max-w-[280px]">อาจจะบั๊กหรือเน็ตหลุด ลองเปลี่ยนเกมหรือเริ่มเกมใหม่</p>
              {isHost ? (
                <button 
                  onClick={() => setShowGameSwitcher(true)}
                  className="bg-red-500/20 text-red-400 hover:bg-red-500/30 font-bold py-3 px-6 rounded-xl transition-colors"
                >
                  เลือกเกมอื่น
                </button>
              ) : (
                <p className="text-slate-500 text-xs italic">รอโฮสต์เปลี่ยนเกม...</p>
              )}
            </div>
          }
        >
          <Suspense fallback={<GameLoadingFallback />}>
            {renderGame()}
          </Suspense>
        </ErrorBoundary>
      </div>

    </div>
  );
};

export default GameRoom;
