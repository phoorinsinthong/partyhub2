import React from 'react';
import { GiantButton } from '@/components/ui';
import { SwipeableHand } from '@/components/ui/SwipeableHand';
import { evaluatePokerHand } from './pokerEvaluator';

interface Props {
  myData: any;
  phase: string;
  communityCards: any[];
  currentTurn: string | null;
  userNickname: string | null;
  callAmount: number;
  raiseAmount: number;
  setRaiseAmount: (amount: number) => void;
  handleAction: (type: 'fold' | 'call' | 'raise') => void;
  isHost: boolean;
  startGame: () => void;
}

export const PokerActionPanel: React.FC<Props> = ({
  myData,
  phase,
  communityCards,
  currentTurn,
  userNickname,
  callAmount,
  raiseAmount,
  setRaiseAmount,
  handleAction,
  isHost,
  startGame,
}) => {
  return (
    <div className="mt-auto bg-slate-900 rounded-t-[40px] p-6 shadow-[0_-10px_30px_rgba(0,0,0,0.5)] border-t border-slate-800 pb-8 relative z-10">
      <div className="flex-between mb-4">
        <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">ไพ่ของคุณ</span>
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-black text-amber-500">{myData.chips} 🪙</span>
          {phase === 'showdown' && !myData.folded && (
            <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/20 px-2 py-1 rounded-lg border border-emerald-500/50">
              {evaluatePokerHand(myData.hand, communityCards).name}
            </span>
          )}
        </div>
      </div>

      <div className="mb-8 -mt-4">
        <SwipeableHand cards={myData.hand || []} />
        {(!myData.hand || myData.hand.length === 0) && (
          <div className="text-slate-600 font-bold uppercase tracking-widest text-[11px] text-center mt-8">
            ยังไม่มีไพ่
          </div>
        )}
      </div>

      {currentTurn === userNickname && !myData.folded && phase !== 'showdown' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <button
              onClick={() => handleAction('fold')}
              className="flex-1 py-3 text-[12px] font-black uppercase tracking-widest rounded-xl border border-red-500/50 bg-red-500/10 text-red-500 active:scale-95 transition-all"
            >
              FOLD
            </button>
            <button
              onClick={() => handleAction('call')}
              className="flex-1 py-3 text-[12px] font-black uppercase tracking-widest rounded-xl border border-blue-500/50 bg-blue-500/10 text-blue-400 active:scale-95 transition-all"
            >
              {callAmount === 0 ? 'CHECK' : `CALL ${callAmount}`}
            </button>
            <button
              onClick={() => handleAction('raise')}
              disabled={myData.chips < callAmount + raiseAmount}
              className="flex-1 py-3 text-[12px] font-black uppercase tracking-widest rounded-xl border border-emerald-500 bg-emerald-500 text-slate-900 shadow-[0_0_15px_rgba(16,185,129,0.5)] active:scale-95 transition-all disabled:opacity-50 disabled:grayscale"
            >
              RAISE
            </button>
          </div>

          {myData.chips > callAmount && (
            <div className="flex items-center gap-3 px-2 mt-4">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                RAISE: <span className="text-emerald-400">{raiseAmount}</span>
              </span>
              <input
                type="range"
                min="10"
                max={myData.chips - callAmount}
                step="10"
                value={raiseAmount}
                onChange={(e) => setRaiseAmount(parseInt(e.target.value))}
                className="flex-1 accent-emerald-500 h-1.5 bg-slate-800 rounded-full appearance-none"
              />
            </div>
          )}
        </div>
      )}

      {phase === 'showdown' && isHost && (
        <GiantButton color="emerald" onClick={startGame} className="w-full mt-4">
          เริ่มตาถัดไป
        </GiantButton>
      )}
    </div>
  );
};
