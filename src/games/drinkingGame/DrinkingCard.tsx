import React from 'react';
import { motion } from 'framer-motion';

interface Props {
  card: any;
  index?: number;
  isLarge?: boolean;
}

export const DrinkingCard: React.FC<Props> = ({ card, index = 0, isLarge = false }) => {
  if (!card) return null;
  const isRed = card.s === 'hearts' || card.s === 'diamonds';
  const color = isRed
    ? 'text-neon-pink drop-shadow-[0_0_10px_rgba(255,20,147,0.8)]'
    : 'text-neon-blue drop-shadow-[0_0_10px_rgba(0,240,255,0.8)]';
  const borderColor = isRed ? 'border-neon-pink shadow-neon-pink' : 'border-neon-blue shadow-neon-blue';
  const Icon = { hearts: '♥️', diamonds: '♦️', clubs: '♣️', spades: '♠️' }[card.s as keyof Record<string, string>] || '';

  return (
    <motion.div
      key={card.id || index}
      initial={isLarge ? { scale: 0.5, rotateY: 180, opacity: 0 } : { y: 20, opacity: 0 }}
      animate={{ scale: 1, rotateY: 0, opacity: 1, y: 0 }}
      className={`${
        isLarge ? 'w-56 h-80' : 'w-24 h-36 shrink-0'
      } bg-slate-900 rounded-3xl ${borderColor} border-2 flex flex-col items-center justify-between p-4 relative overflow-hidden`}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent pointer-events-none" />

      <div className={`absolute top-2 left-2 flex flex-col items-center leading-none ${color}`}>
        <span className={`${isLarge ? 'text-3xl' : 'text-lg'} font-display font-black`}>{card.v}</span>
        <span className={isLarge ? 'text-xl' : 'text-sm'}>{Icon}</span>
      </div>

      <div className={`${isLarge ? 'text-9xl' : 'text-5xl'} ${color} relative z-10`}>{Icon}</div>

      <div className={`absolute bottom-2 right-2 flex flex-col items-center rotate-180 leading-none ${color}`}>
        <span className={`${isLarge ? 'text-3xl' : 'text-lg'} font-display font-black`}>{card.v}</span>
        <span className={isLarge ? 'text-xl' : 'text-sm'}>{Icon}</span>
      </div>
    </motion.div>
  );
};
