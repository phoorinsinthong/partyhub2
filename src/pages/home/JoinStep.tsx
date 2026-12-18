import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { UserPlus, ArrowLeft, AlertTriangle, Loader2 } from 'lucide-react';
import OtpInput from '@/components/ui/OtpInput';
import { useHaptics } from '@/hooks';

interface JoinStepProps {
  error: string;
  setError: (error: string) => void;
  isSubmitting: boolean;
  handleJoinRoom: (roomCode: string) => void;
  setStep: (step: 'setup' | 'action' | 'join') => void;
}

const JoinStep: React.FC<JoinStepProps> = ({
  error,
  setError,
  isSubmitting,
  handleJoinRoom,
  setStep,
}) => {
  const { vibrateLight } = useHaptics();

  return (
    <motion.section
      key="step-join"
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -16 }}
      transition={{ duration: 0.25 }}
      className="flex-1 flex flex-col pt-4 sm:pt-8"
    >
      <button
        type="button"
        onClick={() => {
          vibrateLight();
          setStep('action');
          setError('');
        }}
        className="inline-flex items-center gap-2 text-kingdom-lavender font-bold text-[14px] hover:text-kingdom-gold transition-colors mb-6 w-fit min-h-[44px] px-2 -ml-2"
      >
        <ArrowLeft size={18} strokeWidth={2} /> ย้อนกลับ
      </button>

      <div className="card-glass p-7 sm:p-8 text-center border-kingdom-gold/40 shadow-gold relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-kingdom-gold/65 to-transparent pointer-events-none"
        />

        <div className="w-16 h-16 rounded-2xl bg-kingdom-gold/15 border border-kingdom-gold/50 flex-center mx-auto mb-5 shadow-gold">
          <UserPlus size={28} strokeWidth={2} className="text-kingdom-gold" />
        </div>

        <h2 className="font-display font-extrabold text-2xl text-kingdom-cream tracking-wide mb-2">
          เข้าร่วมห้อง
        </h2>
        <p className="text-kingdom-lavender text-sm font-medium mb-7">
          กรอกรหัสห้อง 4 หลักจากหน้าจอ Host
        </p>

        {/* key remounts on every error transition so a failed join clears the
            boxes — OtpInput owns its digits internally and had no other way
            to reset between attempts. */}
        <OtpInput
          key={error}
          length={4}
          onComplete={handleJoinRoom}
          disabled={isSubmitting}
        />

        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-6 overflow-hidden"
              role="alert"
            >
              <div className="p-3.5 bg-pink-950/70 border border-kingdom-pink/50 rounded-2xl flex items-center justify-center gap-2.5">
                <AlertTriangle size={18} strokeWidth={2} className="text-kingdom-pink shrink-0" />
                <p className="text-kingdom-cream text-[13px] font-bold">{error}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {isSubmitting && (
          <div className="mt-6 text-kingdom-gold text-sm font-bold inline-flex items-center justify-center gap-2">
            <Loader2 size={16} className="animate-spin" />
            กำลังเข้าร่วมห้อง...
          </div>
        )}
      </div>
    </motion.section>
  );
};

export default JoinStep;
