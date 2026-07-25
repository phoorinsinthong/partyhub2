import React from 'react';
import { NeonCard, GiantButton, LeaveConfirmModal } from '@/components/ui';

interface Props {
  renderErrorToast: () => React.ReactNode;
  showConfirm: boolean;
  confirmLeave: () => void;
  cancelLeave: () => void;
  showSettings: boolean;
  setShowSettings: (show: boolean) => void;
  isHost: boolean;
  localSettings: { startingChips: number };
  setLocalSettings: React.Dispatch<React.SetStateAction<{ startingChips: number }>>;
  startGame: () => void;
}

export const WaitingPhase: React.FC<Props> = ({
  renderErrorToast,
  showConfirm,
  confirmLeave,
  cancelLeave,
  showSettings,
  setShowSettings,
  isHost,
  localSettings,
  setLocalSettings,
  startGame,
}) => {
  return (
    <div className="flex-center flex-col gap-6 flex-1 text-center p-4 animate-fade-in bg-slate-950 text-slate-200">
      {renderErrorToast()}
      {showConfirm && <LeaveConfirmModal onConfirm={confirmLeave} onCancel={cancelLeave} />}
      {showSettings && isHost && (
        <div
          className="fixed inset-0 z-50 flex-center p-6 bg-slate-950/80 backdrop-blur-sm"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="p-6 w-full max-w-[320px] bg-slate-900 border border-slate-700 rounded-3xl flex flex-col gap-4 text-left shadow-[0_0_30px_rgba(0,0,0,0.8)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-black text-lg text-slate-200 tracking-widest uppercase">⚙️ ตั้งค่ากติกา</h3>
            <label className="flex flex-col gap-2 mt-2">
              <span className="font-bold text-xs text-slate-400 uppercase tracking-widest">ชิปเริ่มต้น</span>
              <input
                type="number"
                value={localSettings.startingChips}
                onChange={(e) =>
                  setLocalSettings({ ...localSettings, startingChips: Number(e.target.value) })
                }
                className="py-3 px-4 bg-slate-800 border border-slate-700 rounded-xl font-bold text-white focus:border-amber-500 focus:outline-none transition-colors"
              />
            </label>
            <GiantButton color="amber" onClick={() => setShowSettings(false)} className="mt-4">
              บันทึกการตั้งค่า
            </GiantButton>
          </div>
        </div>
      )}
      <div className="text-6xl animate-bounce-soft drop-shadow-[0_0_15px_rgba(245,158,11,0.5)]">💰</div>
      <div>
        <h2 className="font-black text-[28px] uppercase tracking-widest text-slate-200 mb-2 drop-shadow-md">
          ป๊อก<span className="text-amber-500">เด้ง</span>
        </h2>
        <p className="text-slate-400 text-xs font-bold">ป๊อก 8 ป๊อก 9 กินรอบวง! เกมไพ่ยอดฮิตของชาวไทย</p>
      </div>
      {isHost ? (
        <div className="flex flex-col gap-3 w-full max-w-xs mt-8">
          <GiantButton color="amber" onClick={startGame}>
            เริ่มแจกไพ่!
          </GiantButton>
          <button
            onClick={() => setShowSettings(true)}
            className="py-3 text-xs font-black uppercase tracking-widest text-slate-400 hover:text-white transition-colors"
          >
            ⚙️ ตั้งค่ากติกา
          </button>
        </div>
      ) : (
        <p className="text-slate-500 font-black uppercase tracking-widest text-xs mt-8 animate-pulse">
          รอ Host เริ่มเกม...
        </p>
      )}
    </div>
  );
};
