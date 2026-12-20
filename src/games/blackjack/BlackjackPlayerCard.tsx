import React from 'react';
import { useTranslation } from 'react-i18next';
import { NeonCard, PlayingCard, PlayerAvatar } from '@/components/ui';
import { evaluateBlackjackHand } from '@/utils/cards';

interface Props {
  name: string;
  data: any;
  userNickname: string | null;
  currentTurn: string | null;
  phase: string;
  avatar?: string;
  avatarColor?: string;
  handleHit: () => void;
  handleStand: () => void;
}

export const BlackjackPlayerCard: React.FC<Props> = ({
  name,
  data,
  userNickname,
  currentTurn,
  avatar,
  avatarColor,
}) => {
  const { t } = useTranslation();
  const evalHand = evaluateBlackjackHand(data.hand || []);
  const isMyArea = name === userNickname;
  const isHisTurn = currentTurn === name;
  const isBust = data.status === 'bust' || evalHand.isBust;

  const scoreLabel =
    evalHand.isSoft && evalHand.score < 21
      ? `${evalHand.score - 10} / ${evalHand.score}`
      : `${evalHand.score}`;

  return (
    <NeonCard
      color={isHisTurn ? 'sky' : 'slate'}
      className={`p-4 transition-all relative ${
        isHisTurn ? 'shadow-[0_0_15px_rgba(56,189,248,0.25)]' : 'opacity-85'
      }`}
    >
      <div className="flex-between mb-4">
        <div className="flex items-center gap-3">
          <PlayerAvatar
            seed={avatar}
            gradient={avatarColor}
            name={name}
            size="xs"
            ring={isHisTurn ? 'gold' : 'lavender'}
          />
          <span
            className={`font-black text-[13px] ${
              isMyArea ? 'text-emerald-400' : 'text-slate-300'
            }`}
          >
            {name === userNickname ? `${name} (${t('common.you') || 'คุณ'})` : name}
          </span>
          {isHisTurn && (
            <span className="text-[10px] font-black bg-sky-500/20 text-sky-400 border border-sky-500/50 px-2 py-0.5 rounded-md animate-pulse">
              ถึงตาแล้ว
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {evalHand.isBlackjack ? (
            <span className="text-[10px] font-black bg-amber-500/20 border border-amber-400 text-amber-300 px-2 py-1 rounded-md">
              BLACKJACK!
            </span>
          ) : isBust ? (
            <span className="text-[10px] font-black bg-red-950/50 border border-red-500/30 text-red-400 px-2 py-1 rounded-md">
              เกิน 21 (BUST)
            </span>
          ) : data.status === 'stand' ? (
            <span className="text-[10px] font-black bg-sky-950/50 border border-sky-500/30 text-sky-400 px-2 py-1 rounded-md">
              อยู่แล้ว
            </span>
          ) : null}
          <span className={`text-[16px] font-black ml-1 ${isBust ? 'text-red-400' : 'text-white'}`}>
            {scoreLabel}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap justify-center mt-2">
        {(data.hand || []).map((card: any, i: number) => (
          <div key={i} className={i > 0 ? '-ml-8' : ''}>
            <PlayingCard card={card} size="sm" />
          </div>
        ))}
      </div>
    </NeonCard>
  );
};
