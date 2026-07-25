import React from 'react';
import { useTranslation } from 'react-i18next';
import { NeonCard, GiantButton, PlayingCard } from '@/components/ui';
import { calculateBlackjackScore } from '@/utils/cards';

interface Props {
  name: string;
  data: any;
  userNickname: string | null;
  currentTurn: string | null;
  phase: string;
  avatar?: string;
  handleHit: () => void;
  handleStand: () => void;
}

export const BlackjackPlayerCard: React.FC<Props> = ({
  name,
  data,
  userNickname,
  currentTurn,
  phase,
  avatar,
  handleHit,
  handleStand,
}) => {
  const { t } = useTranslation();
  const score = calculateBlackjackScore(data.hand || []);
  const isMyArea = name === userNickname;
  const isHisTurn = currentTurn === name;
  const isBust = data.status === 'bust' || score > 21;

  return (
    <NeonCard
      color={isHisTurn ? 'sky' : 'slate'}
      className={`p-4 transition-all relative ${
        isHisTurn ? 'shadow-[0_0_15px_rgba(56,189,248,0.2)]' : 'opacity-80'
      }`}
    >
      <div className="flex-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-slate-800 flex-center text-sm border border-slate-600 shadow-md">
            {avatar || '👤'}
          </div>
          <span
            className={`font-black text-[13px] uppercase tracking-widest ${
              isMyArea ? 'text-emerald-400' : 'text-slate-300'
            }`}
          >
            {name === userNickname ? t('common.you') || 'คุณ' : name}
          </span>
          {isHisTurn && (
            <span className="text-[9px] font-black bg-sky-500/20 text-sky-400 border border-sky-500/50 px-2 py-1 rounded-md animate-pulse uppercase tracking-widest shadow-[0_0_10px_rgba(56,189,248,0.3)]">
              Turn
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isBust ? (
            <span className="text-[10px] font-black bg-red-950/50 border border-red-500/30 text-red-500 px-2 py-1 rounded-md uppercase tracking-widest shadow-[0_0_10px_rgba(239,68,68,0.2)]">
              BUST
            </span>
          ) : data.status === 'stand' ? (
            <span className="text-[10px] font-black bg-sky-950/50 border border-sky-500/30 text-sky-400 px-2 py-1 rounded-md uppercase tracking-widest">
              STAND
            </span>
          ) : null}
          <span className={`text-[16px] font-black ml-2 ${isBust ? 'text-red-500' : 'text-white drop-shadow-md'}`}>
            {score}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap gap-[-10px] justify-center mt-2">
        {(data.hand || []).map((card: any, i: number) => (
          <div key={i} className={i > 0 ? '-ml-8' : ''}>
            <PlayingCard card={card} size="sm" />
          </div>
        ))}
      </div>

      {isMyArea && isHisTurn && phase === 'playing' && (
        <div className="flex gap-3 mt-6">
          <GiantButton color="sky" onClick={handleHit} className="flex-1">
            HIT
          </GiantButton>
          <button
            onClick={handleStand}
            className="flex-1 py-4 text-[12px] font-black uppercase tracking-widest border border-slate-700 bg-slate-800 text-slate-300 rounded-2xl active:scale-95 transition-all hover:border-slate-500"
          >
            STAND
          </button>
        </div>
      )}
    </NeonCard>
  );
};
