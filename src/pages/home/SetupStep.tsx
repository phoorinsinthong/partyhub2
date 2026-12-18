import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Sparkles, AlertTriangle, User } from 'lucide-react';
import AvatarPicker from '@/components/ui/AvatarPicker';

interface SetupStepProps {
  nickname: string;
  setNickname: (name: string) => void;
  error: string;
  setError: (error: string) => void;
  avatarSeed: string;
  avatarGradient: string;
  handleAvatarSelect: (seed: string, gradient: string) => void;
  proceedToAction: () => void;
}

const SetupStep: React.FC<SetupStepProps> = ({
  nickname,
  setNickname,
  error,
  setError,
  avatarSeed,
  avatarGradient,
  handleAvatarSelect,
  proceedToAction,
}) => {
  return (
    <motion.section
      key="step-setup"
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 16 }}
      transition={{ duration: 0.25 }}
      className="flex-1 flex flex-col pb-4"
    >
      <div className="card-glass p-5 sm:p-6 mb-4 flex-1 flex flex-col relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-kingdom-gold/60 to-transparent pointer-events-none"
        />

        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-kingdom-gold/15 border border-kingdom-gold/35 text-kingdom-gold text-[11px] font-bold tracking-wider uppercase mb-2">
            <Sparkles size={12} strokeWidth={2} /> โปรไฟล์นักผจญภัย
          </div>
          <h2 className="font-display font-extrabold text-2xl text-kingdom-cream tracking-wide mb-1">
            สร้างตัวละครของคุณ
          </h2>
          <p className="text-kingdom-lavender text-xs font-medium">
            ตั้งชื่อเล่นและเลือกอวตารก่อนเข้าสู่อาณาจักร
          </p>
        </div>

        <div className="mb-6 flex flex-col items-center">
          <div className="w-full max-w-[280px]">
            <label
              htmlFor="partyhub-nickname-input"
              className="text-[12px] font-bold text-kingdom-lavender mb-2 flex items-center justify-center gap-1.5"
            >
              <User size={14} strokeWidth={2} className="text-kingdom-gold" />
              1. ชื่อเล่น (Nickname)
            </label>
            <input
              id="partyhub-nickname-input"
              type="text"
              className="input-field text-center text-lg font-bold h-14"
              placeholder="ใส่ชื่อเล่นของคุณ..."
              value={nickname}
              onChange={(e) => {
                setNickname(e.target.value);
                setError('');
              }}
              enterKeyHint="done"
              autoComplete="nickname"
            />
          </div>
        </div>

        <div className="flex-1 min-h-0">
          <span className="text-[12px] font-bold text-kingdom-lavender mb-2 block text-center">
            2. เลือกอวตารประจำตัว
          </span>
          <div className="bg-kingdom-deep/60 p-4 rounded-3xl border border-kingdom-lavender/20 shadow-inner">
            <AvatarPicker
              onSelect={handleAvatarSelect}
              currentSeed={avatarSeed}
              currentGradient={avatarGradient}
            />
          </div>
        </div>
      </div>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-4 overflow-hidden"
            role="alert"
          >
            <div className="p-3.5 bg-pink-950/70 border border-kingdom-pink/50 rounded-2xl flex items-center justify-center gap-2.5">
              <AlertTriangle size={18} strokeWidth={2} className="text-kingdom-pink shrink-0" />
              <p className="text-kingdom-cream text-[13px] font-bold text-center">{error}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        className="btn btn-gold py-4 text-[16px] font-extrabold mt-auto"
        onClick={proceedToAction}
      >
        <span>เข้าสู่อาณาจักร</span>
        <ArrowRight size={20} strokeWidth={2.5} />
      </button>
    </motion.section>
  );
};

export default SetupStep;
