import React from 'react';
import { ChevronRight, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NeonCard, GiantButton, LeaveConfirmModal } from '@/components/ui';

interface Props {
  renderErrorToast: () => React.ReactNode;
  showConfirm: boolean;
  confirmLeave: () => void;
  cancelLeave: () => void;
  cardType: string;
  currentCard: string | null;
  currentTarget: string;
  isHost: boolean;
  nextTurn: () => void;
  handleBackToLobby: () => void;
}

export const PlayingPhase: React.FC<Props> = ({
  renderErrorToast,
  showConfirm,
  confirmLeave,
  cancelLeave,
  cardType,
  currentCard,
  currentTarget,
  isHost,
  nextTurn,
  handleBackToLobby,
}) => {
  const { t } = useTranslation();

  return (
    <div className="flex-1 flex flex-col py-4 animate-fade-in bg-slate-950 text-slate-200 px-4">
      {renderErrorToast()}
      {showConfirm && <LeaveConfirmModal onConfirm={confirmLeave} onCancel={cancelLeave} />}

      <div className="flex-center flex-col gap-6 flex-1">
        <NeonCard
          color={cardType === 'truth' ? 'blue' : 'rose'}
          className={`w-full max-w-sm p-8 flex flex-col items-center text-center gap-6 shadow-[0_0_40px_rgba(0,0,0,0.5)] ${
            cardType === 'truth' ? 'border-blue-500/50 bg-blue-950/20' : 'border-rose-500/50 bg-rose-950/20'
          }`}
        >
          <div
            className={`absolute -top-10 -right-10 w-48 h-48 rounded-full blur-3xl opacity-20 ${
              cardType === 'truth' ? 'bg-blue-500' : 'bg-rose-500'
            }`}
          />
          <div
            className={`absolute -bottom-10 -left-10 w-48 h-48 rounded-full blur-3xl opacity-20 ${
              cardType === 'truth' ? 'bg-blue-500' : 'bg-rose-500'
            }`}
          />

          <div
            className={`relative px-4 py-2 rounded-xl text-[12px] font-black uppercase tracking-widest border ${
              cardType === 'truth'
                ? 'bg-blue-500/10 text-blue-400 border-blue-500/30 shadow-[0_0_10px_rgba(59,130,246,0.3)]'
                : 'bg-rose-500/10 text-rose-400 border-rose-500/30 shadow-[0_0_10px_rgba(225,29,72,0.3)]'
            }`}
          >
            {cardType === 'truth' ? 'TRUTH' : 'DARE'}
          </div>

          <p className="relative text-[24px] font-black text-white leading-tight drop-shadow-md">
            {currentCard}
          </p>

          <div
            className={`relative w-16 h-1.5 rounded-full ${
              cardType === 'truth'
                ? 'bg-blue-500/50 shadow-[0_0_10px_rgba(59,130,246,0.5)]'
                : 'bg-rose-500/50 shadow-[0_0_10px_rgba(225,29,72,0.5)]'
            }`}
          />

          <p className="relative text-[14px] font-black text-slate-300 uppercase tracking-widest bg-slate-900/50 px-4 py-2 rounded-xl border border-slate-700">
            <span
              className={
                cardType === 'truth'
                  ? 'text-blue-400 drop-shadow-[0_0_5px_rgba(59,130,246,0.5)]'
                  : 'text-rose-400 drop-shadow-[0_0_5px_rgba(225,29,72,0.5)]'
              }
            >
              {currentTarget}
            </span>{' '}
            <br />
            <span className="text-[10px] text-slate-500">{t('truthOrDare.mustDoIt') || 'ต้องทำสิ่งนี้!'}</span>
          </p>
        </NeonCard>

        {isHost && (
          <GiantButton
            color={cardType === 'truth' ? 'blue' : 'rose'}
            onClick={nextTurn}
            className="w-full max-w-sm mt-4"
          >
            {t('truthOrDare.done') || 'เรียบร้อย! คนถัดไป'}
            <ChevronRight size={20} strokeWidth={3} className="ml-2 inline-block mb-1" />
          </GiantButton>
        )}

        {!isHost && (
          <div className="mt-8 flex flex-col items-center gap-4 p-6 bg-slate-900/50 border border-slate-800 rounded-3xl w-full max-w-sm">
            <div
              className="w-8 h-8 border-4 border-slate-800 rounded-full animate-spin shadow-[0_0_15px_rgba(0,0,0,0.5)]"
              style={{ borderTopColor: cardType === 'truth' ? '#3b82f6' : '#e11d48' }}
            />
            <p className="text-[11px] font-black uppercase tracking-widest text-slate-500 animate-pulse">
              {t('truthOrDare.waitingHostNext') || 'รอ Host เปลี่ยนคน...'}
            </p>
          </div>
        )}
      </div>

      {isHost && (
        <div className="mt-auto pt-8 pb-4 flex-center">
          <button
            onClick={handleBackToLobby}
            className="flex items-center justify-center gap-2 text-[12px] font-black uppercase tracking-widest text-slate-500 hover:text-white transition-colors bg-slate-900 px-6 py-3 rounded-2xl border border-slate-800 hover:border-slate-600 active:scale-95"
          >
            <RotateCcw size={16} /> {t('common.backToLobby') || 'กลับ Lobby'}
          </button>
        </div>
      )}
    </div>
  );
};
