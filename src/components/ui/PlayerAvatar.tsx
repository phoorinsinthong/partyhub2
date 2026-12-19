import React from 'react';
import { AVATAR_GRADIENTS, getAvatarUrl } from '@/utils/avatars';

export type PlayerAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface PlayerAvatarProps {
  seed?: string;
  gradient?: string;
  name?: string;
  size?: PlayerAvatarSize;
  ring?: 'gold' | 'lavender' | 'none';
  className?: string;
}

const SIZE_CLASSES: Record<PlayerAvatarSize, string> = {
  xs: 'w-7 h-7 p-0.5',
  sm: 'w-9 h-9 p-0.5',
  md: 'w-11 h-11 p-0.5',
  lg: 'w-16 h-16 p-1',
  xl: 'w-24 h-24 p-1',
};

const RING_CLASSES: Record<'gold' | 'lavender' | 'none', string> = {
  gold: 'border-2 border-kingdom-gold/80 shadow-gold',
  lavender: 'border border-kingdom-lavender/40 shadow-soft',
  none: '',
};

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  seed,
  gradient,
  name,
  size = 'md',
  ring = 'gold',
  className = '',
}) => {
  const effectiveSeed = seed || name || 'StarlightSeraphina';
  const effectiveGradient = gradient || AVATAR_GRADIENTS[0];

  return (
    <div
      className={`rounded-full overflow-hidden flex items-center justify-center shrink-0 ${SIZE_CLASSES[size]} ${RING_CLASSES[ring]} ${className}`}
      style={{ background: effectiveGradient }}
    >
      <img
        src={getAvatarUrl(effectiveSeed)}
        alt={name ? `โปรไฟล์ของ ${name}` : 'ภาพโปรไฟล์ตัวละครแฟนตาซี'}
        className="w-full h-full object-cover rounded-full"
        loading="lazy"
      />
    </div>
  );
};

export default PlayerAvatar;
