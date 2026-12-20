import React from 'react';
import { NeonCard, PlayerAvatar } from '@/components/ui';
import { SwipeableHand } from '@/components/ui/SwipeableHand';
import { calculatePokDeng } from '@/utils/cards';

interface Props {
  name: string;
  data: any;
  userNickname: string | null;
  hostName: string;
  phase: string;
  avatar?: string;
  avatarColor?: string;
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
  avatarColor,
  drawCard,
  setStand,
}) => {
  const isMe = name === userNickname;
  const isDealer = name === hostName;
  const stats = calculatePokDeng(data.hand);
  const isStanding = data.status === 'stand';
  const showCards = isMe || phase === 'result' || (phase === 'dealer_action' && isDealer);

  const handLabel = stats.isPok
    ? `ป๊อก ${stats.score}!`
    : stats.type !== 'Normal'
      ? stats.type
      : `${stats.score} แต้ม`;

  return (
    <NeonCard
      color={isDealer ? 'amber' : 'slate'}
      className={`p-4 mx-2 transition-all ${
        isDealer ? 'bg-amber-900/20 border-amber-500/50' : 'bg-slate-900/50 border-slate-800'
      }`}
    >
      <div className="flex-between mb-4">
        <div className="flex items-center gap-3">
          <PlayerAvatar
            seed={avatar}
            gradient={avatarColor}
            name={name}
            size="sm"
            ring={isDealer ? 'gold' : 'lavender'}
          />
          <div className="flex flex-col">
            <span className={`font-bold text-[13px] ${isMe ? 'text-emerald-400' : 'text-slate-300'}`}>
              {name}{' '}
              {isDealer && (
                <span className="text-[10px] text-amber-500 ml-1 uppercase tracking-widest">(เจ้ามือ)</span>
              )}
            </span>
            <span className="text-[11px] font-black text-amber-500">
              {data.chips} 🪙 {!isDealer && data.bet > 0 ? `• ลง ${data.bet}` : ''}
            </span>
          </div>
        </div>

        {(phase === 'result' || showCards) && (
          <div className="text-right flex flex-col">
            <span className={`text-base font-black ${stats.isPok || stats.type !== 'Normal' ? 'text-amber-400' : 'text-slate-200'}`}>
              {handLabel}{' '}
              {stats.deng > 1 && <span className="text-emerald-400 text-xs">{stats.deng} เด้ง</span>}
            </span>
            {phase === 'result' && typeof data.lastResult === 'number' && (
              <span
                className={`text-[12px] font-black ${
                  data.lastResult > 0 ? 'text-emerald-400' : data.lastResult < 0 ? 'text-red-400' : 'text-slate-400'
                }`}
              >
                {data.lastResult > 0 ? `+${data.lastResult}` : data.lastResult === 0 ? 'เจ๊า (0)' : data.lastResult}
              </span>
            )}
          </div>
        )}

        {phase === 'playing' && !isDealer && !showCards && (
          <span
            className={`text-[10px] font-black px-2 py-1 rounded-lg uppercase tracking-widest border ${
              isStanding
                ? 'bg-slate-800/50 text-slate-400 border-slate-700'
                : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50 animate-pulse'
            }`}
          >
            {isStanding ? 'อยู่แล้ว' : 'กำลังคิด'}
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

      <div className="flex justify-center gap-2 mt-3 relative z-20">
        {data.hand.length < 3 && isMe && phase === 'playing' && !data.isPok && !isDealer && !isStanding && (
          <button
            type="button"
            onClick={() => drawCard(name)}
            className="flex-1 flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 bg-emerald-500/20 border border-emerald-500/50 text-emerald-400 rounded-xl font-black text-xs shadow-[0_0_15px_rgba(16,185,129,0.25)] active:scale-95 transition-all"
          >
            <span className="text-lg leading-none">+</span> จั่วเพิ่ม (ใบที่ 3)
          </button>
        )}
        {isMe && phase === 'playing' && !isStanding && !data.isPok && !isDealer && (
          <button
            type="button"
            onClick={() => setStand(name)}
            className="flex-1 min-h-[44px] py-2.5 text-xs font-black border border-slate-700 bg-slate-800 text-slate-300 rounded-xl active:scale-95 transition-all"
          >
            ไม่จั่ว (อยู่)
          </button>
        )}
      </div>
    </NeonCard>
  );
};
