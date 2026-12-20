import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, ChevronRight, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GiantButton, LeaveConfirmModal } from '@/components/ui';

interface Props {
  renderErrorToast: () => React.ReactNode;
  showConfirm: boolean;
  confirmLeave: () => void;
  cancelLeave: () => void;
  currentQIndex: number;
  questions: any[];
  totalVotes: number;
  players: string[];
  myVote: 'a' | 'b' | null;
  handleVote: (option: 'a' | 'b') => void;
  percentA: number;
  percentB: number;
  currentQuestion: any;
  isHost: boolean;
  nextQuestion: () => void;
}

export const PlayingPhase: React.FC<Props> = ({
  renderErrorToast,
  showConfirm,
  confirmLeave,
  cancelLeave,
  currentQIndex,
  questions,
  totalVotes,
  players,
  myVote,
  handleVote,
  percentA,
  percentB,
  currentQuestion,
  isHost,
  nextQuestion,
}) => {
  const { t } = useTranslation();

  return (
    <div className="flex-1 flex flex-col py-4 animate-fade-in relative z-10 px-2 max-w-lg mx-auto w-full">
      {renderErrorToast()}
      {showConfirm && <LeaveConfirmModal onConfirm={confirmLeave} onCancel={cancelLeave} />}

      <div className="flex justify-between items-center mb-6 bg-slate-900/50 p-3 rounded-2xl border border-slate-800">
        <span className="text-[11px] font-black text-indigo-400 uppercase tracking-widest px-3 py-1 bg-indigo-500/10 rounded-full border border-indigo-500/30">
          {t('wouldYouRather.question') || 'คำถามที่'} {currentQIndex + 1}/{questions.length}
        </span>
        <div className="flex items-center gap-1.5 text-slate-300 font-bold text-xs bg-slate-800/80 px-3 py-1 rounded-full border border-slate-700">
          <Users size={14} className="text-neon-green" />
          {Math.min(totalVotes, players.length)}/{players.length} {t('wouldYouRather.voted') || 'โหวตแล้ว'}
        </div>
      </div>

      <div className="flex-1 flex flex-col gap-4">
        {/* Option A (Indigo) */}
        <motion.button
          whileTap={!myVote ? { scale: 0.98 } : {}}
          onClick={() => handleVote('a')}
          className={`relative overflow-hidden p-6 rounded-[24px] border-2 transition-all flex flex-col items-center justify-center text-center gap-3 min-h-[160px] ${
            myVote === 'a'
              ? 'bg-indigo-900/40 border-indigo-500 shadow-[0_0_20px_rgba(99,102,241,0.2)]'
              : myVote
                ? 'bg-slate-900 border-slate-800 opacity-60'
                : 'bg-slate-800/50 border-indigo-500/30 hover:border-indigo-400/50 shadow-sm'
          }`}
        >
          {myVote && (
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${percentA}%` }}
              className="absolute left-0 top-0 bottom-0 bg-indigo-500/20 pointer-events-none"
            />
          )}
          <span
            className={`relative font-bold text-lg leading-relaxed z-10 ${
              myVote === 'a' ? 'text-indigo-100' : 'text-slate-200'
            }`}
          >
            {currentQuestion?.optionA ?? currentQuestion?.a}
          </span>
          {myVote && (
            <div className="relative z-10 flex flex-col items-center">
              <span className="text-3xl font-black text-indigo-400 drop-shadow-md">{percentA}%</span>
              {myVote === 'a' && (
                <div className="mt-2 flex items-center gap-1 bg-indigo-500/20 px-3 py-1 rounded-full border border-indigo-500/30">
                  <CheckCircle2 size={14} className="text-indigo-400" />
                  <span className="text-[10px] font-black text-indigo-300 uppercase tracking-widest">
                    คุณเลือกสิ่งนี้
                  </span>
                </div>
              )}
            </div>
          )}
        </motion.button>

        <div className="flex justify-center relative h-6 my-2">
          <div className="absolute w-full top-1/2 -translate-y-1/2 h-px bg-slate-800" />
          <span className="relative bg-slate-950 px-4 font-black text-slate-500 text-xs italic uppercase tracking-widest">
            OR
          </span>
        </div>

        {/* Option B (Rose/Pink) */}
        <motion.button
          whileTap={!myVote ? { scale: 0.98 } : {}}
          onClick={() => handleVote('b')}
          className={`relative overflow-hidden p-6 rounded-[24px] border-2 transition-all flex flex-col items-center justify-center text-center gap-3 min-h-[160px] ${
            myVote === 'b'
              ? 'bg-pink-900/40 border-pink-500 shadow-[0_0_20px_rgba(236,72,153,0.2)]'
              : myVote
                ? 'bg-slate-900 border-slate-800 opacity-60'
                : 'bg-slate-800/50 border-pink-500/30 hover:border-pink-400/50 shadow-sm'
          }`}
        >
          {myVote && (
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${percentB}%` }}
              className="absolute left-0 top-0 bottom-0 bg-pink-500/20 pointer-events-none"
            />
          )}
          <span
            className={`relative font-bold text-lg leading-relaxed z-10 ${
              myVote === 'b' ? 'text-pink-100' : 'text-slate-200'
            }`}
          >
            {currentQuestion?.optionB ?? currentQuestion?.b}
          </span>
          {myVote && (
            <div className="relative z-10 flex flex-col items-center">
              <span className="text-3xl font-black text-pink-400 drop-shadow-md">{percentB}%</span>
              {myVote === 'b' && (
                <div className="mt-2 flex items-center gap-1 bg-pink-500/20 px-3 py-1 rounded-full border border-pink-500/30">
                  <CheckCircle2 size={14} className="text-pink-400" />
                  <span className="text-[10px] font-black text-pink-300 uppercase tracking-widest">
                    คุณเลือกสิ่งนี้
                  </span>
                </div>
              )}
            </div>
          )}
        </motion.button>
      </div>

      <div className="mt-8 pb-20">
        {isHost && totalVotes >= 1 && (
          <GiantButton
            color={currentQIndex + 1 >= questions.length ? 'pink' : 'blue'}
            onClick={nextQuestion}
            className="w-full"
          >
            {currentQIndex + 1 >= questions.length
              ? t('common.viewResults') || 'ดูผลลัพธ์'
              : t('common.next') || 'ข้อถัดไป'}
            <ChevronRight size={20} strokeWidth={3} className="inline ml-1" />
          </GiantButton>
        )}
        {!isHost && myVote && (
          <div className="text-center p-4 rounded-xl bg-slate-900 border border-slate-800">
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest animate-pulse">
              {t('wouldYouRather.waitingHostNext') || 'รอ Host ไปข้อถัดไป...'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
