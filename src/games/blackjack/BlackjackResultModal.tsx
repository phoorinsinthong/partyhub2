import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { NeonCard, GiantButton } from '@/components/ui';
import { compareBlackjackHands, evaluateBlackjackHand, Card } from '@/utils/cards';

interface Props {
  phase: string;
  playersData: Record<string, any>;
  dealerHand: Card[];
  isHost: boolean;
  startGame: () => void;
  handleBackToLobby: () => void;
}

export const BlackjackResultModal: React.FC<Props> = ({
  phase,
  playersData,
  dealerHand,
  isHost,
  startGame,
  handleBackToLobby,
}) => {
  const { t } = useTranslation();

  if (phase !== 'result') return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="absolute bottom-4 left-0 w-full px-4 z-20"
      >
        <NeonCard
          color="amber"
          className="p-6 shadow-[0_0_40px_rgba(0,0,0,0.8)] border-amber-500/50 bg-slate-900/95 backdrop-blur-xl relative overflow-hidden"
        >
          <h3 className="text-center font-black text-[20px] text-amber-400 mb-5 drop-shadow-md">
            {t('blackjack.roundOver') || 'จบตา! ผลการเล่น'}
          </h3>

          <div className="space-y-2.5 mb-6 max-h-[30vh] overflow-y-auto pr-1 custom-scrollbar relative z-10">
            {Object.entries(playersData).map(([name, data]: [string, any]) => {
              const hand = data.hand || [];
              const evalHand = evaluateBlackjackHand(hand);
              const outcome = compareBlackjackHands(hand, dealerHand);

              let label: string;
              let badgeClass = 'text-red-400 bg-red-950/30 border-red-500/30';
              if (evalHand.isBust) {
                label = `เกิน 21 (${evalHand.score})`;
                badgeClass = 'text-red-400 bg-red-950/50 border-red-500/50';
              } else if (outcome === 'blackjack') {
                label = 'แบล็คแจ็ค! 👑';
                badgeClass = 'text-amber-300 bg-amber-500/20 border-amber-400';
              } else if (outcome === 'win') {
                label = `ชนะ! (${evalHand.score}) 🏆`;
                badgeClass = 'text-emerald-400 bg-emerald-950/50 border-emerald-500/50';
              } else if (outcome === 'push') {
                label = `เจ๊า (${evalHand.score})`;
                badgeClass = 'text-sky-400 bg-sky-950/50 border-sky-500/30';
              } else {
                label = `แพ้ (${evalHand.score})`;
              }

              return (
                <div key={name} className="flex-between bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                  <span className="font-bold text-[13px] text-slate-200">{name}</span>
                  <span className={`text-[11px] font-black px-2.5 py-1 rounded-md border ${badgeClass}`}>
                    {label}
                  </span>
                </div>
              );
            })}
          </div>

          {isHost && (
            <div className="flex gap-3 relative z-10">
              <GiantButton color="emerald" onClick={startGame} className="flex-[2]">
                {t('common.playAgain') || 'เล่นอีกรอบ'}
              </GiantButton>
              <button
                type="button"
                onClick={handleBackToLobby}
                className="flex-1 py-4 text-[12px] font-black border border-slate-700 bg-slate-800 text-slate-300 rounded-2xl active:scale-95 transition-all hover:border-slate-500 hover:text-white"
              >
                {t('common.backToLobby') || 'Lobby'}
              </button>
            </div>
          )}
        </NeonCard>
      </motion.div>
    </AnimatePresence>
  );
};
