import React from 'react';
import { motion } from 'framer-motion';
import { Heart, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LeaveConfirmModal } from '@/components/ui';

interface Props {
  renderErrorToast: () => React.ReactNode;
  showConfirm: boolean;
  confirmLeave: () => void;
  cancelLeave: () => void;
  isMyTurn: boolean;
  currentTarget: string;
  drawCard: (type: 'truth' | 'dare') => void;
}

export const WaitingPhase: React.FC<Props> = ({
  renderErrorToast,
  showConfirm,
  confirmLeave,
  cancelLeave,
  isMyTurn,
  currentTarget,
  drawCard,
}) => {
  const { t } = useTranslation();

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-6 py-8 animate-fade-in bg-slate-950 text-slate-200 px-4">
      {renderErrorToast()}
      {showConfirm && <LeaveConfirmModal onConfirm={confirmLeave} onCancel={cancelLeave} />}

      <div className="text-center space-y-4">
        <motion.div
          className="text-7xl drop-shadow-[0_0_20px_rgba(244,63,94,0.5)]"
          animate={{ scale: isMyTurn ? [1, 1.1, 1] : 1 }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        >
          {isMyTurn ? '🤔' : '👀'}
        </motion.div>
        <h2 className="font-black text-[28px] uppercase tracking-widest text-white drop-shadow-md leading-tight">
          {isMyTurn
            ? t('truthOrDare.yourTurn') || 'ตาของคุณแล้ว!'
            : t('truthOrDare.waitTurn', { name: currentTarget }) || `ตาของ ${currentTarget}`}
        </h2>
        <p className="text-slate-400 font-black text-[14px] uppercase tracking-widest bg-slate-900 border border-slate-800 px-4 py-2 rounded-xl inline-block">
          {isMyTurn
            ? t('truthOrDare.chooseOne') || 'เลือกมาหนึ่งอย่าง...'
            : t('truthOrDare.waitingChoice') || 'กำลังเลือก...'}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 w-full max-w-[280px] mt-4">
        <motion.button
          whileTap={isMyTurn ? { scale: 0.95 } : {}}
          onClick={() => isMyTurn && drawCard('truth')}
          disabled={!isMyTurn}
          className={`group relative overflow-hidden p-6 rounded-[32px] border-2 transition-all flex flex-col items-center gap-3 ${
            isMyTurn
              ? 'bg-blue-950/30 border-blue-500/50 hover:bg-blue-900/40 hover:border-blue-400 shadow-[0_0_20px_rgba(59,130,246,0.15)]'
              : 'bg-slate-900 border-slate-800 opacity-60'
          }`}
        >
          <div
            className={`w-16 h-16 rounded-2xl flex-center transition-transform group-active:scale-90 ${
              isMyTurn
                ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30 shadow-[0_0_15px_rgba(59,130,246,0.3)]'
                : 'bg-slate-800 text-slate-500'
            }`}
          >
            <Zap size={36} fill="currentColor" />
          </div>
          <div className="text-center">
            <span
              className={`block font-black text-[24px] uppercase tracking-widest mb-1 ${
                isMyTurn ? 'text-blue-400 drop-shadow-[0_0_10px_rgba(59,130,246,0.5)]' : 'text-slate-400'
              }`}
            >
              {t('truthOrDare.truth') || 'TRUTH'}
            </span>
            <span className={`text-[12px] font-bold ${isMyTurn ? 'text-blue-300/70' : 'text-slate-600'}`}>
              {t('truthOrDare.truthDesc') || 'ตอบความจริง'}
            </span>
          </div>
        </motion.button>

        <motion.button
          whileTap={isMyTurn ? { scale: 0.95 } : {}}
          onClick={() => isMyTurn && drawCard('dare')}
          disabled={!isMyTurn}
          className={`group relative overflow-hidden p-6 rounded-[32px] border-2 transition-all flex flex-col items-center gap-3 ${
            isMyTurn
              ? 'bg-rose-950/30 border-rose-500/50 hover:bg-rose-900/40 hover:border-rose-400 shadow-[0_0_20px_rgba(225,29,72,0.15)]'
              : 'bg-slate-900 border-slate-800 opacity-60'
          }`}
        >
          <div
            className={`w-16 h-16 rounded-2xl flex-center transition-transform group-active:scale-90 ${
              isMyTurn
                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30 shadow-[0_0_15px_rgba(225,29,72,0.3)]'
                : 'bg-slate-800 text-slate-500'
            }`}
          >
            <Heart size={36} fill="currentColor" />
          </div>
          <div className="text-center">
            <span
              className={`block font-black text-[24px] uppercase tracking-widest mb-1 ${
                isMyTurn ? 'text-rose-400 drop-shadow-[0_0_10px_rgba(225,29,72,0.5)]' : 'text-slate-400'
              }`}
            >
              {t('truthOrDare.dare') || 'DARE'}
            </span>
            <span className={`text-[12px] font-bold ${isMyTurn ? 'text-rose-300/70' : 'text-slate-600'}`}>
              {t('truthOrDare.dareDesc') || 'รับคำท้า'}
            </span>
          </div>
        </motion.button>
      </div>
    </div>
  );
};
