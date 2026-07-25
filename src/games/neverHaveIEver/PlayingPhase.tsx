import React from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, RotateCcw, Sparkles, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GiantButton, LeaveConfirmModal } from '@/components/ui';

interface Props {
  renderErrorToast: () => React.ReactNode;
  showConfirm: boolean;
  confirmLeave: () => void;
  cancelLeave: () => void;
  currentQIndex: number;
  hasRespondedCount: number;
  players: string[];
  currentStatement: string;
  myResponse?: boolean;
  handleResponse: (val: boolean) => void;
  everCount: number;
  neverCount: number;
  responses: Record<string, boolean>;
  userNickname: string | null;
  isHost: boolean;
  nextQuestion: () => void;
  handleBackToLobby: () => void;
}

export const PlayingPhase: React.FC<Props> = ({
  renderErrorToast,
  showConfirm,
  confirmLeave,
  cancelLeave,
  currentQIndex,
  hasRespondedCount,
  players,
  currentStatement,
  myResponse,
  handleResponse,
  everCount,
  neverCount,
  responses,
  userNickname,
  isHost,
  nextQuestion,
  handleBackToLobby,
}) => {
  const { t } = useTranslation();

  return (
    <div className="flex-1 flex flex-col py-4 animate-fade-in relative z-10 px-2 max-w-lg mx-auto w-full">
      {renderErrorToast()}
      {showConfirm && <LeaveConfirmModal onConfirm={confirmLeave} onCancel={cancelLeave} />}

      <div className="flex justify-between items-center mb-6 bg-slate-900/50 p-3 rounded-2xl border border-slate-800">
        <span className="text-[11px] font-black text-pink-400 uppercase tracking-widest px-3 py-1 bg-pink-500/10 rounded-full border border-pink-500/30">
          {t('neverHaveIEver.round') || 'รอบที่'} {currentQIndex + 1}
        </span>
        <div className="flex items-center gap-1.5 text-slate-300 font-bold text-xs bg-slate-800/80 px-3 py-1 rounded-full border border-slate-700">
          <Users size={14} className="text-neon-green" />
          {hasRespondedCount}/{players.length} {t('neverHaveIEver.responded') || 'ตอบแล้ว'}
        </div>
      </div>

      <div className="flex-1 flex flex-col gap-6">
        <motion.div
          key={currentQIndex}
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="p-8 flex flex-col items-center justify-center text-center gap-4 bg-slate-900/80 rounded-[32px] border border-pink-500/30 shadow-[0_0_30px_rgba(236,72,153,0.15)] min-h-[220px] relative overflow-hidden backdrop-blur-md"
        >
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-pink-500 to-purple-500" />
          <Sparkles className="text-pink-400 absolute top-4 right-4 opacity-50" size={24} />

          <p className="text-[14px] font-black text-pink-400 uppercase tracking-widest drop-shadow-md">
            NEVER HAVE I EVER
          </p>
          <p className="text-[22px] font-black text-white leading-tight drop-shadow-md">
            {currentStatement}
          </p>
        </motion.div>

        <div className="grid grid-cols-2 gap-4">
          <motion.button
            whileTap={myResponse === undefined ? { scale: 0.95 } : {}}
            onClick={() => handleResponse(true)}
            className={`p-6 rounded-[24px] border-2 transition-all flex flex-col items-center gap-3 relative overflow-hidden ${
              myResponse === true
                ? 'bg-pink-900/40 border-pink-500 shadow-[0_0_20px_rgba(236,72,153,0.3)]'
                : myResponse !== undefined
                  ? 'bg-slate-900 border-slate-800 opacity-50'
                  : 'bg-slate-800/50 border-pink-500/30 hover:border-pink-400/50 shadow-sm'
            }`}
          >
            {myResponse === true && <div className="absolute inset-0 bg-pink-500/10 pointer-events-none" />}
            <span className="text-4xl drop-shadow-md z-10">🙋‍♂️</span>
            <span className={`font-black text-lg z-10 ${myResponse === true ? 'text-pink-300' : 'text-slate-200'}`}>
              {t('neverHaveIEver.ever') || 'เคยทำ'}
            </span>
            {myResponse !== undefined && (
              <span className="text-3xl font-black text-pink-400 z-10 mt-1">{everCount}</span>
            )}
          </motion.button>

          <motion.button
            whileTap={myResponse === undefined ? { scale: 0.95 } : {}}
            onClick={() => handleResponse(false)}
            className={`p-6 rounded-[24px] border-2 transition-all flex flex-col items-center gap-3 relative overflow-hidden ${
              myResponse === false
                ? 'bg-neon-green/10 border-neon-green shadow-[0_0_20px_rgba(0,255,0,0.2)]'
                : myResponse !== undefined
                  ? 'bg-slate-900 border-slate-800 opacity-50'
                  : 'bg-slate-800/50 border-neon-green/30 hover:border-neon-green/50 shadow-sm'
            }`}
          >
            {myResponse === false && <div className="absolute inset-0 bg-neon-green/10 pointer-events-none" />}
            <span className="text-4xl drop-shadow-md z-10">🙅‍♀️</span>
            <span className={`font-black text-lg z-10 ${myResponse === false ? 'text-neon-green' : 'text-slate-200'}`}>
              {t('neverHaveIEver.never') || 'ไม่เคย'}
            </span>
            {myResponse !== undefined && (
              <span className="text-3xl font-black text-neon-green z-10 mt-1">{neverCount}</span>
            )}
          </motion.button>
        </div>

        {myResponse !== undefined && (
          <div className="flex flex-wrap justify-center gap-2 mt-4 bg-slate-900/50 p-4 rounded-2xl border border-slate-800">
            {players.map((p) => {
              const res = responses[p];
              if (res === undefined) return null;
              return (
                <div
                  key={p}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border shadow-sm ${
                    res
                      ? 'bg-pink-500/10 text-pink-400 border-pink-500/30'
                      : 'bg-neon-green/10 text-neon-green border-neon-green/30'
                  }`}
                >
                  {p === userNickname ? t('common.you') || 'คุณ' : p}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-8 pb-10">
        {isHost && hasRespondedCount >= 1 && (
          <GiantButton color="pink" onClick={nextQuestion} className="w-full">
            {t('common.next') || 'ข้อถัดไป'}
            <ChevronRight size={20} strokeWidth={3} className="inline ml-1" />
          </GiantButton>
        )}
        {!isHost && myResponse !== undefined && (
          <div className="text-center p-4 rounded-xl bg-slate-900 border border-slate-800">
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest animate-pulse">
              {t('neverHaveIEver.waitingHostNext') || 'รอ Host ไปข้อถัดไป...'}
            </p>
          </div>
        )}
      </div>

      {isHost && (
        <div className="mt-auto pt-4 pb-8 flex justify-center border-t border-slate-800/50">
          <button
            onClick={handleBackToLobby}
            className="flex items-center gap-2 text-[12px] font-bold text-slate-400 hover:text-white transition-colors bg-slate-800/50 px-4 py-2 rounded-full border border-slate-700"
          >
            <RotateCcw size={14} /> {t('common.backToLobby') || 'กลับ Lobby'}
          </button>
        </div>
      )}
    </div>
  );
};
