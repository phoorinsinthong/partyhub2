import React from 'react';
import { PlayerAvatar, PlayingCard } from '@/components/ui';

interface Props {
  name: string;
  data: any;
  isTurn: boolean;
  isDealer?: boolean;
  isWinner?: boolean;
  showCards?: boolean;
  avatar?: string;
  avatarColor?: string;
}

export const PokerPlayerBadge: React.FC<Props> = ({
  name,
  data,
  isTurn,
  isDealer = false,
  isWinner = false,
  showCards = false,
  avatar,
  avatarColor,
}) => {
  if (!data) return null;
  const revealHand = showCards && !data.folded && Array.isArray(data.hand) && data.hand.length >= 2;

  return (
    <div
      className={`flex flex-col items-center gap-1.5 p-3 rounded-2xl border transition-all shrink-0 min-w-[96px] ${
        isWinner
          ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_15px_rgba(245,196,81,0.35)]'
          : isTurn
            ? 'bg-emerald-500/20 border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.3)]'
            : 'bg-slate-900 border-slate-800'
      } ${data.folded ? 'opacity-40 grayscale' : ''}`}
    >
      <div className="relative">
        <PlayerAvatar
          seed={avatar}
          gradient={avatarColor}
          name={name}
          size="sm"
          ring={isWinner || isDealer ? 'gold' : 'lavender'}
        />
        {isTurn && (
          <div className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 rounded-full border-2 border-slate-900 animate-pulse" />
        )}
        {isDealer && (
          <span
            title="ปุ่มเจ้ามือ (Dealer)"
            className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black flex items-center justify-center border border-slate-950"
          >
            D
          </span>
        )}
      </div>
      <span className={`text-[11px] font-bold truncate max-w-[80px] ${isWinner ? 'text-amber-300' : isTurn ? 'text-emerald-400' : 'text-slate-300'}`}>
        {isWinner ? `🏆 ${name}` : name}
      </span>
      <span className="text-[11px] font-black text-amber-500">{data.chips} 🪙</span>
      {data.currentRoundBet > 0 && (
        <span className="text-[10px] font-bold text-slate-300">
          ลง: <span className="text-emerald-400">{data.currentRoundBet}</span>
        </span>
      )}
      {data.folded && <span className="text-[9px] font-black text-red-500 uppercase">หมอบ</span>}
      {revealHand && (
        <div className="flex -space-x-4 mt-1 scale-[0.55] origin-top h-12">
          {data.hand.map((card: any, idx: number) => (
            <PlayingCard key={idx} card={card} size="sm" />
          ))}
        </div>
      )}
    </div>
  );
};
