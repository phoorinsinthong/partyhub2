import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, UserPlus, ArrowLeft, AlertTriangle, ShieldAlert, Crown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getAvatarUrl } from '@/utils/avatars';
import { useHaptics } from '@/hooks';

interface ActionStepProps {
  nickname: string;
  error: string;
  setError: (error: string) => void;
  avatarSeed: string;
  avatarGradient: string;
  isSubmitting: boolean;
  handleCreateRoom: () => void;
  setStep: (step: 'setup' | 'action' | 'join') => void;
}

const ActionStep: React.FC<ActionStepProps> = ({
  nickname,
  error,
  setError,
  avatarSeed,
  avatarGradient,
  isSubmitting,
  handleCreateRoom,
  setStep,
}) => {
  const navigate = useNavigate();
  const { vibrateLight } = useHaptics();

  return (
    <motion.section
      key="step-action"
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 16 }}
      transition={{ duration: 0.25 }}
      className="flex-1 flex flex-col justify-center gap-4 py-4 sm:py-6"
    >
      <div className="flex items-center gap-4 mb-4 justify-center">
        <div className="relative">
          <div
            className="w-16 h-16 rounded-2xl shadow-gold border-2 border-kingdom-gold/60 flex items-center justify-center overflow-hidden"
            style={{ background: avatarGradient }}
          >
            <img
              src={getAvatarUrl(avatarSeed)}
              alt={`อวตารของ ${nickname}`}
              className="w-[120%] h-[120%] object-cover mt-[20%]"
              style={{ imageRendering: 'pixelated' }}
            />
          </div>
          <button
            type="button"
            aria-label="แก้ไขชื่อและอวตาร"
            title="แก้ไขชื่อและอวตาร"
            onClick={() => {
              vibrateLight();
              setStep('setup');
            }}
            className="absolute -bottom-2 -right-2 w-8 h-8 bg-kingdom-midnight text-kingdom-gold rounded-full flex-center shadow-soft border border-kingdom-gold/50 hover:bg-kingdom-royal transition-colors"
          >
            <ArrowLeft size={14} strokeWidth={2.5} />
          </button>
        </div>
        <div>
          <p className="text-[11px] font-bold text-kingdom-lavender uppercase tracking-widest">ยินดีต้อนรับ</p>
          <h2 className="font-display font-extrabold text-2xl text-kingdom-cream truncate max-w-[200px]">
            {nickname}
          </h2>
        </div>
      </div>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-2 overflow-hidden"
            role="alert"
          >
            <div className="p-3.5 bg-pink-950/70 border border-kingdom-pink/50 rounded-2xl flex items-center gap-2.5">
              <AlertTriangle size={18} strokeWidth={2} className="text-kingdom-pink shrink-0" />
              <p className="text-kingdom-cream text-[13px] font-bold">{error}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="card-glass p-6 flex flex-col gap-4 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-kingdom-gold/60 to-transparent pointer-events-none"
        />
        <div className="flex-center gap-2 mb-1">
          <Crown size={18} strokeWidth={2} className="text-kingdom-gold" />
          <h3 className="font-display font-extrabold text-lg text-kingdom-cream tracking-wide">
            เลือกโหมดการเล่น
          </h3>
        </div>

        <button
          type="button"
          className="btn btn-gold py-4 text-[16px] font-extrabold relative z-10"
          onClick={handleCreateRoom}
          disabled={isSubmitting}
        >
          <Plus size={20} strokeWidth={2.5} />
          {isSubmitting ? 'กำลังสร้างห้อง...' : 'สร้างห้องใหม่'}
        </button>

        <div className="flex items-center gap-3 my-1 relative z-10">
          <div className="h-px flex-1 bg-kingdom-lavender/20" />
          <span className="text-[11px] font-bold text-kingdom-lavender/70 uppercase tracking-widest">หรือ</span>
          <div className="h-px flex-1 bg-kingdom-lavender/20" />
        </div>

        <button
          type="button"
          className="btn btn-primary py-4 text-[16px] relative z-10"
          onClick={() => {
            vibrateLight();
            setStep('join');
            setError('');
          }}
        >
          <UserPlus size={20} strokeWidth={2.2} />
          เข้าร่วมห้องด้วยรหัส
        </button>
      </div>

      <button
        type="button"
        className="btn py-3.5 px-4 bg-kingdom-purple/25 border border-kingdom-lavender/35 hover:bg-kingdom-purple/40 hover:border-kingdom-gold/50 text-kingdom-cream text-[14px]"
        onClick={() => {
          vibrateLight();
          navigate('/werewolf-moderator');
        }}
      >
        <ShieldAlert size={18} strokeWidth={2} className="text-kingdom-gold" />
        ระบบผู้บรรยาย Werewolf (GM)
      </button>
    </motion.section>
  );
};

export default ActionStep;
