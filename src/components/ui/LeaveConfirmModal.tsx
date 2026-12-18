import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LogOut } from 'lucide-react';

interface LeaveConfirmModalProps {
  onConfirm: () => void;
  onCancel: () => void;
}

const LeaveConfirmModal: React.FC<LeaveConfirmModalProps> = ({ onConfirm, onCancel }) => (
  <AnimatePresence>
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex-center p-6 bg-kingdom-deep/80 backdrop-blur-sm"
      onClick={onCancel}
    >
      <motion.div
        initial={{ scale: 0.94 }}
        animate={{ scale: 1 }}
        exit={{ scale: 0.94 }}
        transition={{ duration: 0.18 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="leave-confirm-title"
        className="card-glass border border-kingdom-gold/40 p-6 w-full max-w-[320px] flex flex-col items-center gap-4 shadow-lifted"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-12 rounded-2xl bg-kingdom-pink/15 border border-kingdom-pink/40 flex-center text-kingdom-pink">
          <LogOut size={22} strokeWidth={2} />
        </div>
        <p id="leave-confirm-title" className="font-display font-bold text-[16px] text-kingdom-cream text-center leading-relaxed">
          ออกจากเกมกลางคัน?
        </p>
        <div className="flex gap-3 w-full">
          <button
            type="button"
            className="btn py-3 flex-1 text-[14px] bg-kingdom-midnight/85 border border-kingdom-lavender/25 text-kingdom-cream"
            onClick={onCancel}
          >
            ยกเลิก
          </button>
          <button
            type="button"
            className="btn btn-danger py-3 flex-1 text-[14px]"
            onClick={onConfirm}
          >
            ออก
          </button>
        </div>
      </motion.div>
    </motion.div>
  </AnimatePresence>
);

export default LeaveConfirmModal;
