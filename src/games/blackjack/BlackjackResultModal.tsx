import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { NeonCard, GiantButton } from '@/components/ui';
import { calculateBlackjackScore } from '@/utils/cards';

interface Props {
  phase: string;
  playersData: Record<string, any>;
  dealerScore: number;
  isHost: boolean;
  startGame: () => void;
  handleBackToLobby: () => void;
}

export const BlackjackResultModal: React.FC<Props> = ({
  phase,
  playersData,
  dealerScore,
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
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 blur-3xl rounded-full" />
          <div className="absolute bottom-0 left-0 w-32 h-32 bg-sky-500/10 blur-3xl rounded-full" />

          <h3 className="text-center font-black text-[20px] text-amber-500 uppercase tracking-widest mb-6 drop-shadow-md">
            {t('blackjack.roundOver') || 'จบตา! ผลการเล่น'}
          </h3>

          <div className="space-y-3 mb-6 max-h-[30vh] overflow-y-auto pr-2 custom-scrollbar relative z-10">
            {Object.entries(playersData).map(([name, data]: [string, any]) => {
              let result = 'LOSE';
              let color = 'text-red-400 bg-red-950/30 border-red-500/30';
              const score = calculateBlackjackScore(data.hand || []);

              if (score > 21) {
                result = 'BUST';
                color = 'text-red-500 bg-red-950/50 border-red-500/50 shadow-[0_0_10px_rgba(239,68,68,0.2)]';
              } else if (dealerScore > 21 || score > dealerScore) {
                result = 'WIN! 🏆';
                color = 'text-emerald-400 bg-emerald-950/50 border-emerald-500/50 shadow-[0_0_10px_rgba(16,185,129,0.2)]';
              } else if (score === dealerScore) {
                result = 'PUSH';
                color = 'text-sky-400 bg-sky-950/50 border-sky-500/30';
              }

              return (
                <div key={name} className="flex-between bg-slate-950/50 p-3 rounded-xl border border-slate-800">
                  <span className="font-black text-[12px] uppercase tracking-widest text-slate-300">{name}</span>
                  <span className={`text-[10px] font-black px-2 py-1 rounded-md uppercase tracking-widest border ${color}`}>
                    {result}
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
                onClick={handleBackToLobby}
                className="flex-1 py-4 text-[11px] font-black uppercase tracking-widest border border-slate-700 bg-slate-800 text-slate-400 rounded-2xl active:scale-95 transition-all hover:border-slate-500 hover:text-white"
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
