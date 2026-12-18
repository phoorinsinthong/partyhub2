import React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';

interface NeonCardProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  color?: 'blue' | 'pink' | 'green' | 'amber' | 'slate';
  glow?: boolean;
}

const NeonCard: React.FC<NeonCardProps> = ({
  children,
  color = 'blue',
  glow = true,
  className = '',
  ...props
}) => {
  let borderColor = 'border-kingdom-gold/45';
  let shadowClass = 'shadow-gold';

  switch (color) {
    case 'pink':
      borderColor = 'border-kingdom-pink/50';
      shadowClass = 'shadow-neon-pink';
      break;
    case 'green':
      borderColor = 'border-emerald-400/50';
      shadowClass = 'shadow-[0_0_18px_rgba(74,222,128,0.28)]';
      break;
    case 'amber':
      borderColor = 'border-kingdom-gold/65';
      shadowClass = 'shadow-gold';
      break;
    case 'slate':
      borderColor = 'border-kingdom-lavender/20';
      shadowClass = 'shadow-soft';
      break;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.25 }}
      className={`glass-panel border ${borderColor} ${glow ? shadowClass : ''} p-5 sm:p-6 relative overflow-hidden ${className}`}
      {...props}
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-kingdom-gold/55 to-transparent pointer-events-none"
      />
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
};

export default NeonCard;
