import React from 'react';
import { useTranslation } from 'react-i18next';
import { LogOut, RotateCcw } from 'lucide-react';
import { NeonCard, GiantButton, LeaveConfirmModal } from '@/components/ui';

interface Props {
  renderErrorToast: () => React.ReactNode;
  showConfirm: boolean;
  confirmLeave: () => void;
  cancelLeave: () => void;
  isHost: boolean;
  handleStart: () => void;
  handleBackToLobby: () => void;
}

export const FinishedPhase: React.FC<Props> = ({
  renderErrorToast,
  showConfirm,
  confirmLeave,
  cancelLeave,
  isHost,
  handleStart,
  handleBackToLobby,
}) => {
  const { t } = useTranslation();

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-6 animate-fade-in relative z-10 p-4">
      {renderErrorToast()}
      {showConfirm && <LeaveConfirmModal onConfirm={confirmLeave} onCancel={cancelLeave} />}

      <NeonCard color="pink" className="p-8 text-center max-w-sm w-full">
        <div className="text-6xl mb-6 drop-shadow-[0_0_15px_rgba(255,255,255,0.5)]">🏁</div>
        <h2 className="font-display font-black text-3xl text-white mb-6 uppercase tracking-widest">
          {t('common.finished') || 'จบเกม!'}
        </h2>
        {isHost ? (
          <div className="flex flex-col gap-3">
            <GiantButton color="pink" onClick={handleStart}>
              <RotateCcw size={18} /> {t('common.playAgain') || 'เล่นอีกรอบ'}
            </GiantButton>
            <GiantButton color="slate" onClick={handleBackToLobby}>
              <LogOut size={18} /> {t('common.backToLobby') || 'กลับ Lobby'}
            </GiantButton>
          </div>
        ) : (
          <p className="text-slate-400 font-bold">{t('common.waitingHostPlayAgain') || 'รอ Host เริ่มเกมใหม่...'}</p>
        )}
      </NeonCard>
    </div>
  );
};
