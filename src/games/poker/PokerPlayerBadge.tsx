import React from 'react';

interface Props {
  name: string;
  data: any;
  isTurn: boolean;
  avatar?: string;
}

export const PokerPlayerBadge: React.FC<Props> = ({ name, data, isTurn, avatar }) => {
  if (!data) return null;
  return (
    <div
      className={`flex flex-col items-center gap-1.5 p-3 rounded-2xl border transition-all shrink-0 min-w-[90px] ${
        isTurn
          ? 'bg-emerald-500/20 border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.3)]'
          : 'bg-slate-900 border-slate-800'
      } ${data.folded ? 'opacity-40 grayscale' : ''}`}
    >
      <div className="relative">
        <div className="w-10 h-10 rounded-xl bg-slate-800 flex-center text-lg shadow-sm border border-slate-700">
          {avatar || '👤'}
        </div>
        {isTurn && (
          <div className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 rounded-full border-2 border-slate-900 animate-pulse shadow-[0_0_10px_rgba(16,185,129,1)]" />
        )}
      </div>
      <span className={`text-[11px] font-bold truncate max-w-[75px] ${isTurn ? 'text-emerald-400' : 'text-slate-400'}`}>
        {name}
      </span>
      <span className="text-[11px] font-black text-amber-500">{data.chips} 🪙</span>
      {data.currentRoundBet > 0 && (
        <span className="text-[10px] font-bold text-slate-300">
          Bet: <span className="text-emerald-400">{data.currentRoundBet}</span>
        </span>
      )}
      {data.folded && <span className="text-[9px] font-black text-red-500 uppercase">FOLD</span>}
    </div>
  );
};
