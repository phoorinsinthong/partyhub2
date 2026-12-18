import React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import { useHaptics } from '@/hooks';

interface GiantButtonProps extends HTMLMotionProps<'button'> {
  children: React.ReactNode;
  color?: 'blue' | 'pink' | 'green' | 'amber' | 'slate';
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
}

const GiantButton: React.FC<GiantButtonProps> = ({
  children,
  color = 'blue',
  onClick,
  disabled = false,
  className = '',
  ...props
}) => {
  const { vibrateMedium } = useHaptics();

  let bgClass =
    'bg-gradient-to-r from-kingdom-royal via-kingdom-purple to-kingdom-royal text-kingdom-cream border border-kingdom-gold/50';
  let shadowClass = 'shadow-royal';

  if (disabled) {
    bgClass = 'bg-kingdom-midnight/60 text-kingdom-lavender/40 border border-kingdom-lavender/15 cursor-not-allowed';
    shadowClass = 'shadow-none';
  } else {
    switch (color) {
      case 'pink':
        bgClass = 'bg-gradient-to-r from-pink-600 to-kingdom-purple text-kingdom-cream border border-kingdom-pink/50';
        shadowClass = 'shadow-neon-pink';
        break;
      case 'green':
        bgClass = 'bg-gradient-to-r from-emerald-500 to-teal-500 text-kingdom-deep border border-emerald-200/40';
        shadowClass = 'shadow-[0_6px_22px_rgba(74,222,128,0.32)]';
        break;
      case 'amber':
        bgClass = 'bg-gradient-to-r from-kingdom-gold to-amber-400 text-kingdom-deep border border-kingdom-cream/55';
        shadowClass = 'shadow-gold';
        break;
      case 'slate':
        bgClass = 'bg-kingdom-midnight/85 text-kingdom-cream border border-kingdom-lavender/30';
        shadowClass = 'shadow-soft';
        break;
    }
  }

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    vibrateMedium();
    if (onClick) onClick(e);
  };

  return (
    <motion.button
      whileHover={disabled ? {} : { scale: 1.015 }}
      whileTap={disabled ? {} : { scale: 0.97 }}
      onClick={handleClick}
      disabled={disabled}
      className={`w-full min-h-[54px] py-4 px-5 rounded-2xl font-display font-bold text-lg sm:text-xl tracking-wide transition-all relative overflow-hidden group cursor-pointer ${bgClass} ${shadowClass} ${className}`}
      {...props}
    >
      {!disabled && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none"
        />
      )}
      <span className="relative z-10 flex items-center justify-center gap-2">
        {children}
      </span>
    </motion.button>
  );
};

export default GiantButton;
