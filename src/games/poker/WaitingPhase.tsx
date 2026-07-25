import React from 'react';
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
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-6 py-8 animate-fade-in bg-slate-950 text-slate-200">
      {renderErrorToast()}
      {showConfirm && <LeaveConfirmModal onConfirm={confirmLeave} onCancel={cancelLeave} />}
      <div className="text-6xl animate-bounce-soft drop-shadow-[0_0_15px_rgba(16,185,129,0.5)]">🃏</div>
      <div className="text-center">
        <h2 className="font-black text-[24px] uppercase tracking-widest text-slate-300 mb-1 drop-shadow-md">
          <span className="text-emerald-500">♠️ Texas</span> Hold'em
        </h2>
        <p className="text-slate-400 text-[11px] font-bold mt-2">ใครจะเป็นเจ้าของ Pot ทั้งหมด?</p>
      </div>
      {isHost ? (
        <GiantButton color="emerald" onClick={startGame} className="mt-8 px-10">
          เริ่มเกมเลย!
        </GiantButton>
      ) : (
        <p className="text-slate-500 font-black uppercase tracking-widest text-xs mt-8 animate-pulse">
          รอ Host เริ่มเกม...
        </p>
      )}
    </div>
  );
};
