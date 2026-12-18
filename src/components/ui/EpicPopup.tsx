import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Crown, Sparkles, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useHaptics } from '@/hooks';

interface EpicPopupProps {
  isOpen: boolean;
  onClose?: () => void;
  title: string;
  subtitle?: string;
  icon?: string | React.ReactNode;
  autoCloseMs?: number;
  type?: 'success' | 'warning' | 'danger' | 'info';
  children?: React.ReactNode;
}

const EpicPopup: React.FC<EpicPopupProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  autoCloseMs,
  type = 'info',
  children,
}) => {
  const { vibrateHeavy, vibrateSuccess } = useHaptics();

  useEffect(() => {
    if (isOpen) {
      if (type === 'danger' || type === 'warning') {
        vibrateHeavy();
      } else {
        vibrateSuccess();
      }

      if (autoCloseMs && onClose) {
        const timer = setTimeout(onClose, autoCloseMs);
        return () => clearTimeout(timer);
      }
    }
  }, [isOpen, autoCloseMs, onClose, type, vibrateHeavy, vibrateSuccess]);

  if (!isOpen) return null;

  let borderColor = 'border-kingdom-gold/60';
  let shadowColor = 'shadow-gold';
  let titleColor = 'text-kingdom-gold';
  let DefaultIcon = Sparkles;

  if (type === 'danger') {
    borderColor = 'border-kingdom-pink/70';
    shadowColor = 'shadow-neon-pink';
    titleColor = 'text-kingdom-pink';
    DefaultIcon = AlertTriangle;
  } else if (type === 'warning') {
    borderColor = 'border-kingdom-gold/75';
    shadowColor = 'shadow-gold';
    titleColor = 'text-kingdom-gold';
    DefaultIcon = Crown;
  } else if (type === 'success') {
    borderColor = 'border-emerald-400/65';
    shadowColor = 'shadow-[0_0_28px_rgba(74,222,128,0.35)]';
    titleColor = 'text-emerald-300';
    DefaultIcon = CheckCircle2;
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-kingdom-deep/80 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.86, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.94, opacity: 0 }}
          transition={{ type: 'spring', damping: 18, stiffness: 300 }}
          role="dialog"
          aria-modal="true"
          className={`card-glass p-7 sm:p-8 w-full max-w-sm flex flex-col items-center text-center border-2 ${borderColor} ${shadowColor} relative overflow-hidden`}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-kingdom-gold/70 to-transparent pointer-events-none"
          />

          <motion.div
            initial={{ scale: 0.6 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.1, type: 'spring' }}
            className="w-16 h-16 rounded-2xl bg-kingdom-deep/75 border border-kingdom-gold/40 flex-center mb-4 relative z-10 shadow-gold"
          >
            {icon && typeof icon !== 'string' ? (
              icon
            ) : (
              <DefaultIcon size={32} strokeWidth={2} className={titleColor} />
            )}
          </motion.div>

          <motion.h2
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.08 }}
            className={`font-display font-extrabold text-2xl sm:text-3xl tracking-wide ${titleColor} mb-2 relative z-10`}
          >
            {title}
          </motion.h2>

          {subtitle && (
            <motion.p
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.14 }}
              className="text-kingdom-cream font-medium text-[15px] relative z-10 leading-relaxed"
            >
              {subtitle}
            </motion.p>
          )}

          {children && (
            <motion.div
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="mt-6 w-full relative z-10"
            >
              {children}
            </motion.div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default EpicPopup;
