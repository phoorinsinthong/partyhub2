import React from 'react';
import { NeonCard } from '@/components/ui';
import { SwipeableHand } from '@/components/ui/SwipeableHand';
import { calculatePokDeng } from '@/utils/cards';

interface Props {
  name: string;
  data: any;
  userNickname: string | null;
  hostName: string;
  phase: string;
  avatar?: string;
  drawCard: (playerName: string) => void;
  setStand: (playerName: string) => void;
}

export const PokDengPlayerCard: React.FC<Props> = ({
  name,
  data,
  userNickname,
  hostName,
  phase,
  avatar,
  drawCard,
  setStand,
}) => {
  const isMe = name === userNickname;
  const isDealer = name === hostName;
  const stats = calculatePokDeng(data.hand);
  const isStanding = data.status === 'stand';
  const showCards = isMe || phase === 'result' || (phase === 'dealer_action' && isDealer);

  return (
    <NeonCard
      color={isDealer ? 'amber' : 'slate'}
      className={`p-4 mx-2 transition-all ${
        isDealer ? 'bg-amber-900/20 border-amber-500/50' : 'bg-slate-900/50 border-slate-800'
      }`}
    >
      <div className="flex-between mb-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex-center text-lg shadow-sm border ${
              isDealer ? 'bg-amber-500/20 border-amber-500/50' : 'bg-slate-800 border-slate-700'
            }`}
          >
            {isDealer ? '🏦' : avatar || '👤'}
          </div>
          <div className="flex flex-col">
            <span className={`font-bold text-[13px] ${isMe ? 'text-emerald-400' : 'text-slate-300'}`}>
              {name}{' '}
              {isDealer ? (
                <span className="text-[10px] text-amber-500 ml-1 uppercase tracking-widest">(เจ้ามือ)</span>
              ) : (
                ''
              )}
            </span>
            <span className="text-[11px] font-black text-amber-500">{data.chips} 🪙</span>
          </div>
        </div>
        {phase === 'result' && (
          <div className="text-right flex flex-col">
            {data.isPok && (
              <span className="text-[10px] font-black text-red-500 uppercase tracking-widest drop-shadow-[0_0_5px_rgba(239,68,68,0.5)]">
                POK {stats.weight}!
              </span>
            )}
            <span className={`text-lg font-black ${stats.weight >= 8 ? 'text-red-500' : 'text-slate-200'}`}>
              {stats.weight} แต้ม{' '}
              {stats.deng > 1 ? <span className="text-amber-500 text-sm">{stats.deng} เด้ง</span> : ''}
            </span>
            {data.lastResult !== undefined && (
              <span
                className={`text-[12px] font-black ${
                  data.lastResult > 0 ? 'text-emerald-400' : data.lastResult < 0 ? 'text-red-500' : 'text-slate-500'
                }`}
              >
                {data.lastResult > 0 ? `+${data.lastResult}` : data.lastResult}
              </span>
            )}
          </div>
        )}
        {phase === 'playing' && !isDealer && (
          <span
            className={`text-[10px] font-black px-2 py-1 rounded-lg uppercase tracking-widest border ${
              isStanding
                ? 'bg-slate-800/50 text-slate-500 border-slate-700'
                : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50 animate-pulse shadow-[0_0_10px_rgba(16,185,129,0.3)]'
            }`}
          >
            {isStanding ? 'READY' : 'PLAYING'}
          </span>
        )}
      </div>

      <div className="flex justify-center sm:justify-start -mt-6 -mb-6 relative z-10">
        <div className="w-full max-w-[200px] h-[120px] relative flex justify-center">
          <SwipeableHand
            cards={showCards ? data.hand : data.hand.map(() => ({ value: '?', suit: '?' }))}
            hidden={!showCards}
            fanAngle={15}
            cardClassName="scale-75"
          />
        </div>
      </div>

      <div className="flex justify-center mt-2 relative z-20">
        {data.hand.length < 3 && isMe && phase === 'playing' && !data.isPok && !isDealer && !isStanding && (
          <button
            onClick={() => drawCard(name)}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-500/20 border border-emerald-500/50 text-emerald-400 rounded-xl font-black uppercase tracking-widest text-xs shadow-[0_0_15px_rgba(16,185,129,0.3)] active:scale-95 transition-all"
          >
            <span className="text-lg leading-none">+</span> จั่วเพิ่ม
          </button>
        )}
      </div>

      {isMe && phase === 'playing' && !isStanding && !data.isPok && !isDealer && (
        <button
          onClick={() => setStand(name)}
          className="w-full mt-4 py-3 text-[12px] font-black uppercase tracking-widest border border-slate-700 bg-slate-800 text-slate-400 rounded-xl active:scale-95 transition-all"
        >
          ไม่จั่ว (อยู่)
        </button>
      )}
    </NeonCard>
  );
};
