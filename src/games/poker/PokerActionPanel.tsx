import React from 'react';
import { GiantButton } from '@/components/ui';
import { SwipeableHand } from '@/components/ui/SwipeableHand';
import { evaluatePokerHand } from './pokerEvaluator';

interface Props {
  myData: any;
  phase: string;
  pot: number;
  communityCards: any[];
  currentTurn: string | null;
  userNickname: string | null;
  callAmount: number;
  raiseAmount: number;
  setRaiseAmount: (amount: number) => void;
  handleAction: (type: 'fold' | 'call' | 'raise', overrideRaise?: number) => void;
  onRebuy: () => void;
  lastWinners: string[];
  lastWinningHand: string;
  isHost: boolean;
  startGame: () => void;
}

export const PokerActionPanel: React.FC<Props> = ({
  myData,
  phase,
  pot,
  communityCards,
  currentTurn,
  userNickname,
  callAmount,
  raiseAmount,
  setRaiseAmount,
  handleAction,
  onRebuy,
  lastWinners,
  lastWinningHand,
  isHost,
  startGame,
}) => {
  const maxRaise = Math.max(0, (myData?.chips || 0) - callAmount);
  const effectiveRaise = Math.min(Math.max(raiseAmount, Math.min(10, maxRaise)), maxRaise);
  const canEvaluate = !myData.folded && Array.isArray(myData.hand) && myData.hand.length >= 2 && (communityCards?.length || 0) >= 3;
  const liveHand = canEvaluate ? evaluatePokerHand(myData.hand, communityCards) : null;

  const presets = [
    { label: 'ขั้นต่ำ', value: Math.min(20, maxRaise) },
    { label: '½ กอง', value: Math.min(Math.max(10, Math.floor(pot / 2)), maxRaise) },
    { label: 'เต็มกอง', value: Math.min(Math.max(10, pot), maxRaise) },
    { label: 'เทหมด', value: maxRaise },
  ].filter((p) => p.value > 0);

  return (
    <div className="mt-auto bg-slate-900 rounded-t-[40px] p-5 shadow-[0_-10px_30px_rgba(0,0,0,0.5)] border-t border-slate-800 pb-7 relative z-10">
      <div className="flex-between mb-3">
        <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">ไพ่ของคุณ</span>
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-black text-amber-500">{myData.chips} 🪙</span>
          {liveHand && liveHand.name !== 'Invalid' && (
            <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/20 px-2 py-1 rounded-lg border border-emerald-500/50">
              {liveHand.name}
            </span>
          )}
        </div>
      </div>

      {phase === 'showdown' && lastWinners.length > 0 && (
        <div className="mb-3 px-3 py-2 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-center">
          <p className="text-xs font-black text-amber-300">
            🏆 ผู้ชนะ: {lastWinners.join(', ')} {lastWinningHand ? `(${lastWinningHand})` : ''}
          </p>
        </div>
      )}

      <div className="mb-6 -mt-3">
        <SwipeableHand cards={myData.hand || []} />
        {(!myData.hand || myData.hand.length === 0) && (
          <div className="text-slate-600 font-bold uppercase tracking-widest text-[11px] text-center mt-8">
            ยังไม่มีไพ่
          </div>
        )}
      </div>

      {currentTurn === userNickname && !myData.folded && phase !== 'showdown' && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleAction('fold')}
              className="flex-1 min-h-[44px] py-3 text-[12px] font-black uppercase tracking-widest rounded-xl border border-red-500/50 bg-red-500/10 text-red-400 active:scale-95 transition-all"
            >
              หมอบ
            </button>
            <button
              type="button"
              onClick={() => handleAction('call')}
              className="flex-1 min-h-[44px] py-3 text-[12px] font-black uppercase tracking-widest rounded-xl border border-blue-500/50 bg-blue-500/10 text-blue-400 active:scale-95 transition-all"
            >
              {callAmount === 0 ? 'ผ่าน' : `ตาม ${Math.min(callAmount, myData.chips)}`}
            </button>
            <button
              type="button"
              onClick={() => {
                if (effectiveRaise !== raiseAmount) setRaiseAmount(effectiveRaise);
                handleAction('raise', effectiveRaise);
              }}
              disabled={maxRaise <= 0}
              className="flex-1 min-h-[44px] py-3 text-[12px] font-black uppercase tracking-widest rounded-xl border border-emerald-500 bg-emerald-500 text-slate-900 shadow-[0_0_15px_rgba(16,185,129,0.4)] active:scale-95 transition-all disabled:opacity-40 disabled:grayscale"
            >
              {effectiveRaise >= maxRaise && maxRaise > 0 ? 'เทหมดหน้าตัก' : `เกทับ ${effectiveRaise}`}
            </button>
          </div>

          {maxRaise > 0 && (
            <div className="space-y-2">
              <div className="flex gap-1.5">
                {presets.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setRaiseAmount(p.value)}
                    className={`flex-1 py-1.5 rounded-lg text-[11px] font-black border transition-all active:scale-95 ${
                      effectiveRaise === p.value
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                        : 'bg-slate-800 border-slate-700 text-slate-300'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {maxRaise > 10 && (
                <div className="flex items-center gap-3 px-1">
                  <span className="text-[10px] font-black text-slate-400">
                    เกทับ: <span className="text-emerald-400">{effectiveRaise}</span>
                  </span>
                  <input
                    type="range"
                    min={Math.min(10, maxRaise)}
                    max={maxRaise}
                    step={maxRaise >= 10 ? 10 : 1}
                    value={effectiveRaise}
                    onChange={(e) => setRaiseAmount(parseInt(e.target.value, 10))}
                    className="flex-1 accent-emerald-500 h-1.5 bg-slate-800 rounded-full appearance-none"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {phase === 'showdown' && (
        <div className="flex gap-2 mt-3">
          {(myData?.chips || 0) <= 0 && (
            <button
              type="button"
              onClick={onRebuy}
              className="flex-1 min-h-[48px] rounded-2xl bg-amber-500/20 border border-amber-400 text-amber-300 font-black text-xs active:scale-95 transition-all"
            >
              เติมชิป (1,000 🪙)
            </button>
          )}
          {isHost && (
            <GiantButton color="emerald" onClick={startGame} className="flex-1">
              เริ่มตาถัดไป
            </GiantButton>
          )}
        </div>
      )}
    </div>
  );
};
