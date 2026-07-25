import React from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { GiantButton, LeaveConfirmModal } from '@/components/ui';

interface Props {
  renderErrorToast: () => React.ReactNode;
  showConfirm: boolean;
  confirmLeave: () => void;
  cancelLeave: () => void;
  isHost: boolean;
  startGame: () => void;
}

export const WaitingPhase: React.FC<Props> = ({
  renderErrorToast,
  showConfirm,
  confirmLeave,
  cancelLeave,
  isHost,
  startGame,
}) => {
  const { t } = useTranslation();

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-6 py-8 animate-fade-in bg-slate-950 text-slate-200">
      {renderErrorToast()}
      {showConfirm && <LeaveConfirmModal onConfirm={confirmLeave} onCancel={cancelLeave} />}
      <motion.div
        className="text-8xl drop-shadow-[0_0_20px_rgba(56,189,248,0.5)]"
        animate={{ y: [0, -10, 0] }}
        transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
      >
        🃏
      </motion.div>
      <div className="text-center px-4">
        <h2 className="font-black text-[32px] uppercase tracking-widest text-white mb-2 drop-shadow-md">
          {t('blackjack.title') || 'Blackjack'}
        </h2>
        <p className="text-slate-400 text-[12px] font-bold leading-relaxed max-w-xs mx-auto">
          {t('blackjack.description') || 'สู้กับ Dealer! ใครแต้มใกล้ 21 ที่สุดชนะ (แต่ห้ามเกิน 21)'}
        </p>
      </div>
      {isHost ? (
        <GiantButton color="sky" onClick={startGame} className="px-12 w-full max-w-xs mt-4">
          {t('blackjack.startGame') || 'เริ่มแจกไพ่!'}
        </GiantButton>
      ) : (
        <div className="flex flex-col items-center gap-4 mt-8">
          <div className="w-8 h-8 border-4 border-slate-800 border-t-sky-500 rounded-full animate-spin shadow-[0_0_15px_rgba(56,189,248,0.5)]" />
          <span className="text-[11px] font-black uppercase tracking-widest text-slate-500 animate-pulse">
            {t('blackjack.waitingHost') || 'รอ Host เริ่มเกม...'}
          </span>
        </div>
      )}
    </div>
  );
};
