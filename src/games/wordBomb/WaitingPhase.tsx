import React from 'react';
import { motion } from 'framer-motion';
import { LeaveConfirmModal, GiantButton } from '@/components/ui';

interface WaitingPhaseProps {
  isHost: boolean;
  canStart: boolean;
  minPlayersWarning: string;
  mysteryFuse: boolean;
  setMysteryFuse: (v: boolean) => void;
  hostPlays: boolean;
  setHostPlays: (v: boolean) => void;
  showConfirm: boolean;
  confirmLeave: () => void;
  cancelLeave: () => void;
  handleStartGame: () => void;
  t: (key: string, options?: any) => string;
}

export const WaitingPhase: React.FC<WaitingPhaseProps> = ({
  isHost,
  canStart,
  minPlayersWarning,
  mysteryFuse,
  setMysteryFuse,
  hostPlays,
  setHostPlays,
  showConfirm,
  confirmLeave,
  cancelLeave,
  handleStartGame,
  t,
}) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-6 py-8 animate-fade-in bg-slate-950 px-4">
      {showConfirm && <LeaveConfirmModal onConfirm={confirmLeave} onCancel={cancelLeave} />}
      <motion.div
        animate={{ y: [0, -10, 0] }}
        transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        className="text-8xl select-none drop-shadow-[0_0_20px_rgba(239,68,68,0.5)]"
      >
        💣
      </motion.div>

      <div className="text-center px-4">
        <h2 className="font-black text-[32px] uppercase tracking-widest text-slate-200 mb-2 drop-shadow-md">
          {t('wordBomb.title') || 'บอมบ์คำ'}
        </h2>
        <p className="text-slate-400 text-[12px] font-bold leading-relaxed px-4 max-w-[290px] mx-auto">
          {t('wordBomb.description') || 'พูดคำตามหมวดก่อนบอมบ์ระเบิด! Host กดส่งต่อเมื่อตอบถูก'}
        </p>
      </div>

      {isHost ? (
        <div className="w-full max-w-xs flex flex-col items-center gap-3">
          <div className="w-full grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMysteryFuse(!mysteryFuse)}
              className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                mysteryFuse
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              💣 ชนวนลับ: {mysteryFuse ? 'เปิด' : 'ปิด'}
            </button>
            <button
              type="button"
              onClick={() => setHostPlays(!hostPlays)}
              className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                hostPlays
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              🙋 Host เล่นด้วย: {hostPlays ? 'เปิด' : 'ปิด'}
            </button>
          </div>
          <GiantButton color="amber" onClick={handleStartGame} disabled={!canStart} className="w-full">
            {t('wordBomb.startGame') || 'เริ่มเกมเลย!'}
          </GiantButton>
          {!canStart && (
            <p className="text-amber-400/90 text-xs font-bold text-center">
              {minPlayersWarning}
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 mt-8">
          <div className="w-8 h-8 border-4 border-slate-800 border-t-amber-500 rounded-full animate-spin shadow-[0_0_15px_rgba(245,158,11,0.5)]" />
          <p className="text-slate-500 font-black uppercase tracking-widest text-xs animate-pulse">
            {t('wordBomb.waitingHost') || 'รอ Host เริ่มเกม...'}
          </p>
        </div>
      )}
    </div>
  );
};
