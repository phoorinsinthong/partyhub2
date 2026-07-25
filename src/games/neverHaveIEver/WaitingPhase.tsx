import React from 'react';
import { useTranslation } from 'react-i18next';
import { NeonCard, GiantButton, LeaveConfirmModal } from '@/components/ui';

interface Props {
  renderErrorToast: () => React.ReactNode;
  showConfirm: boolean;
  confirmLeave: () => void;
  cancelLeave: () => void;
  isHost: boolean;
  handleStart: () => void;
}

export const WaitingPhase: React.FC<Props> = ({
  renderErrorToast,
  showConfirm,
  confirmLeave,
  cancelLeave,
  isHost,
  handleStart,
}) => {
  const { t } = useTranslation();

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-6 py-8 animate-fade-in relative z-10 px-4">
      {renderErrorToast()}
      {showConfirm && <LeaveConfirmModal onConfirm={confirmLeave} onCancel={cancelLeave} />}

      <NeonCard color="pink" className="p-8 flex flex-col items-center text-center max-w-sm w-full mx-auto">
        <div className="text-6xl animate-pulse mb-6 drop-shadow-[0_0_15px_rgba(255,255,255,0.5)]">🙋</div>
        <h2 className="font-display font-black text-2xl text-white mb-2 uppercase tracking-widest">
          {t('neverHaveIEver.title') || 'ไม่เคย... (Never Have I Ever)'}
        </h2>
        <p className="text-slate-400 text-sm mb-8 leading-relaxed">
          {t('neverHaveIEver.description') || 'ใครเคยทำสิ่งนี้... ต้องยอมรับมาซะดีๆ!'}
        </p>

        {isHost ? (
          <GiantButton color="pink" onClick={handleStart} className="w-full">
            {t('neverHaveIEver.startGame') || 'เริ่มเกมเลย!'}
          </GiantButton>
        ) : (
          <div className="p-4 rounded-2xl bg-pink-500/10 border border-pink-500/30 text-pink-400 font-bold animate-pulse w-full">
            {t('neverHaveIEver.waitingHost') || 'รอ Host เริ่มเกม...'}
          </div>
        )}
      </NeonCard>
    </div>
  );
};
