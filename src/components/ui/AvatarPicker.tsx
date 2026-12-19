import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  generateRandomSeed,
  getAvatarUrl,
  AVATAR_GRADIENTS,
  FAIRYTALE_PRESETS,
  getRandomGradient,
  saveAvatar,
  loadAvatar,
} from '@/utils/avatars';
import { Shuffle, Check, Sparkles, Palette, Crown } from 'lucide-react';
import { useHaptics } from '@/hooks';

interface AvatarPickerProps {
  onSelect: (seed: string, gradient: string) => void;
  currentSeed?: string;
  currentGradient?: string;
}

const AvatarPicker: React.FC<AvatarPickerProps> = ({
  onSelect,
  currentSeed,
  currentGradient,
}) => {
  const loaded = loadAvatar();
  const [tab, setTab] = useState<'character' | 'color'>('character');
  const { vibrateLight, vibrateMedium } = useHaptics();

  const [selectedSeed, setSelectedSeed] = useState(
    currentSeed || loaded.seed || FAIRYTALE_PRESETS[0].seed
  );
  const [selectedGradient, setSelectedGradient] = useState(
    currentGradient || loaded.gradient || AVATAR_GRADIENTS[0]
  );

  const applySelection = (seed: string, gradient: string) => {
    setSelectedSeed(seed);
    setSelectedGradient(gradient);
    saveAvatar(seed, gradient);
    onSelect(seed, gradient);
  };

  const handleRandom = () => {
    vibrateMedium();
    applySelection(generateRandomSeed(), getRandomGradient());
  };

  const avatarUrl = getAvatarUrl(selectedSeed);

  return (
    <div className="flex flex-col gap-4">
      {/* Live Fairytale Portrait Preview */}
      <div className="flex flex-col items-center justify-center py-1">
        <div className="relative">
          <motion.div
            key={selectedSeed + selectedGradient}
            initial={{ scale: 0.9, opacity: 0.7 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 360, damping: 20 }}
            className="w-24 h-24 rounded-full shadow-gold border-[3px] border-kingdom-gold/80 flex items-center justify-center overflow-hidden p-1"
            style={{ background: selectedGradient }}
          >
            <img
              src={avatarUrl}
              alt="ภาพโปรไฟล์ตัวละครแฟนตาซี"
              className="w-full h-full object-cover rounded-full"
            />
          </motion.div>
          <div className="absolute -bottom-1.5 -right-1.5 bg-kingdom-deep text-kingdom-gold text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-kingdom-gold/70 shadow-gold inline-flex items-center gap-1">
            <Crown size={10} strokeWidth={2.5} /> ราชวงศ์
          </div>
        </div>
        <button
          type="button"
          onClick={handleRandom}
          className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-full bg-kingdom-midnight/85 border border-kingdom-gold/40 text-kingdom-gold text-[12px] font-bold hover:bg-kingdom-royal/70 active:scale-95 transition-all"
        >
          <Shuffle size={13} strokeWidth={2.2} /> สุ่มตัวละครใหม่
        </button>
      </div>

      {/* Tab Switcher */}
      <div className="flex bg-kingdom-deep/80 rounded-2xl p-1 gap-1 border border-kingdom-lavender/20">
        <button
          type="button"
          className={`flex-1 py-2.5 min-h-[42px] rounded-xl text-[13px] font-bold transition-all inline-flex items-center justify-center gap-1.5 ${
            tab === 'character'
              ? 'bg-kingdom-royal text-kingdom-gold border border-kingdom-gold/40 shadow-soft'
              : 'text-kingdom-lavender hover:text-kingdom-cream'
          }`}
          onClick={() => {
            vibrateLight();
            setTab('character');
          }}
        >
          <Sparkles size={15} strokeWidth={2} /> ตัวละครแฟนตาซี
        </button>
        <button
          type="button"
          className={`flex-1 py-2.5 min-h-[42px] rounded-xl text-[13px] font-bold transition-all inline-flex items-center justify-center gap-1.5 ${
            tab === 'color'
              ? 'bg-kingdom-royal text-kingdom-pink border border-kingdom-pink/40 shadow-soft'
              : 'text-kingdom-lavender hover:text-kingdom-cream'
          }`}
          onClick={() => {
            vibrateLight();
            setTab('color');
          }}
        >
          <Palette size={15} strokeWidth={2} /> พื้นหลังอาณาจักร
        </button>
      </div>

      <div className="min-h-[156px]">
        <AnimatePresence mode="wait">
          {tab === 'character' && (
            <motion.div
              key="character"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={{ duration: 0.18 }}
              className="grid grid-cols-4 gap-2.5"
            >
              {FAIRYTALE_PRESETS.map((preset) => {
                const isSelected = selectedSeed === preset.seed;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      vibrateLight();
                      applySelection(preset.seed, preset.gradient);
                    }}
                    className={`flex flex-col items-center gap-1 p-1.5 rounded-2xl border transition-all active:scale-95 ${
                      isSelected
                        ? 'bg-kingdom-royal/70 border-kingdom-gold shadow-gold'
                        : 'bg-kingdom-deep/50 border-kingdom-lavender/15 hover:border-kingdom-gold/45'
                    }`}
                  >
                    <div
                      className="w-12 h-12 rounded-full overflow-hidden border border-kingdom-cream/30 p-0.5"
                      style={{ background: preset.gradient }}
                    >
                      <img
                        src={getAvatarUrl(preset.seed)}
                        alt={preset.label}
                        className="w-full h-full object-cover rounded-full"
                        loading="lazy"
                      />
                    </div>
                    <span className="text-[10px] font-bold text-kingdom-cream truncate w-full text-center">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </motion.div>
          )}

          {tab === 'color' && (
            <motion.div
              key="color"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.18 }}
              className="grid grid-cols-3 gap-3 pt-2"
            >
              {AVATAR_GRADIENTS.map((grad, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`เลือกพื้นหลังแบบที่ ${idx + 1}`}
                  className={`w-full h-12 rounded-2xl transition-all active:scale-95 flex-center shadow-soft border ${
                    selectedGradient === grad
                      ? 'border-kingdom-gold ring-2 ring-kingdom-gold/60 scale-[1.03]'
                      : 'border-kingdom-lavender/20 opacity-80 hover:opacity-100'
                  }`}
                  style={{ background: grad }}
                  onClick={() => {
                    vibrateLight();
                    applySelection(selectedSeed, grad);
                  }}
                >
                  {selectedGradient === grad && (
                    <Check size={18} className="text-kingdom-cream drop-shadow" strokeWidth={3} />
                  )}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default AvatarPicker;
