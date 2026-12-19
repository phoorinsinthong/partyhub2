/**
 * Fairytale Portrait Avatar System — Magical Kingdom Edition.
 * Uses illustrated storybook character portraits (DiceBear Adventurer vector style)
 * paired with royal fairytale presets and enchanted castle gradients.
 */

export interface FairytalePreset {
  id: string;
  label: string;
  seed: string;
  gradient: string;
}

export const AVATAR_GRADIENTS = [
  'linear-gradient(135deg, #263B80 0%, #663399 100%)', // Enchanted Royal Blue -> Magical Purple
  'linear-gradient(135deg, #663399 0%, #F9A8D4 100%)', // Magical Purple -> Fairytale Pink
  'linear-gradient(135deg, #172554 0%, #F5C451 100%)', // Royal Midnight -> Royal Gold
  'linear-gradient(135deg, #4C1D95 0%, #C4B5FD 100%)', // Starlight Violet -> Lavender Dream
  'linear-gradient(135deg, #1E3A8A 0%, #38BDF8 100%)', // Frozen Sapphire -> Sky Crystal
  'linear-gradient(135deg, #9D174D 0%, #F5C451 100%)', // Rose Royal -> Golden Crown
];

export const FAIRYTALE_PRESETS: FairytalePreset[] = [
  { id: 'seraphina', label: 'เจ้าหญิงดารา', seed: 'StarlightSeraphina', gradient: AVATAR_GRADIENTS[1] },
  { id: 'arthur', label: 'เจ้าชายอัศวิน', seed: 'PrinceArthurGold', gradient: AVATAR_GRADIENTS[2] },
  { id: 'luna', label: 'แม่มดจันทรา', seed: 'LunaEnchantress', gradient: AVATAR_GRADIENTS[0] },
  { id: 'flora', label: 'ภูตบุปผา', seed: 'FairyFloraBloom', gradient: AVATAR_GRADIENTS[5] },
  { id: 'elric', label: 'นักเวทแห่งแสง', seed: 'WizardElricLight', gradient: AVATAR_GRADIENTS[3] },
  { id: 'celeste', label: 'นางฟ้าหิมะ', seed: 'SnowCelesteCrystal', gradient: AVATAR_GRADIENTS[4] },
  { id: 'leo', label: 'อัศวินทอง', seed: 'KnightLeoCrown', gradient: AVATAR_GRADIENTS[2] },
  { id: 'aurelia', label: 'นักอ่านมนตรา', seed: 'GoldenAurelia', gradient: AVATAR_GRADIENTS[1] },
];

export const generateRandomSeed = (): string => {
  return 'Royal' + Math.random().toString(36).substring(2, 7).toUpperCase();
};

/**
 * Illustrated fairytale character portrait (smooth vector art — no pixel art).
 */
export const getAvatarUrl = (seed: string): string => {
  if (!seed) return '';
  return `https://api.dicebear.com/9.x/adventurer/svg?seed=${encodeURIComponent(seed)}&backgroundColor=transparent&scale=105`;
};

export const getRandomGradient = (): string => {
  return AVATAR_GRADIENTS[Math.floor(Math.random() * AVATAR_GRADIENTS.length)];
};

export const saveAvatar = (seed: string, gradient: string): void => {
  try {
    localStorage.setItem('avatarSeed', seed);
    localStorage.setItem('avatarGradient', gradient);
    localStorage.setItem('avatar', seed);
  } catch {
    /* storage blocked — avatar just won't persist */
  }
};

export const loadAvatar = () => {
  try {
    const seed = localStorage.getItem('avatarSeed') || localStorage.getItem('avatar');
    return {
      seed: seed || null,
      gradient: localStorage.getItem('avatarGradient') || '',
    };
  } catch {
    return { seed: null, gradient: '' };
  }
};
