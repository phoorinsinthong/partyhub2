import React from 'react';
import {
  Wine,
  Eye,
  Target,
  Moon,
  Flame,
  Brain,
  Palette,
  Scale,
  Bomb,
  Hand,
  MessageSquareOff,
  Calculator,
  Search,
  Brush,
  Coins,
  Spade,
  Crown,
  Club,
  Disc3,
  Flag,
  Gift,
  PartyPopper,
  Gamepad2,
  type LucideIcon,
} from 'lucide-react';

export const ICON_SIZES = {
  sm: 16,
  md: 20,
  lg: 24,
  feature: 32,
  hero: 44,
} as const;

export type IconSizeKey = keyof typeof ICON_SIZES;

interface GameIconMeta {
  Icon: LucideIcon;
  colorClass: string;
  bgClass: string;
}

const GAME_ICON_MAP: Record<string, GameIconMeta> = {
  drinking: { Icon: Wine, colorClass: 'text-kingdom-gold', bgClass: 'bg-kingdom-gold/15 border-kingdom-gold/35' },
  spyfall: { Icon: Eye, colorClass: 'text-kingdom-lavender', bgClass: 'bg-kingdom-purple/25 border-kingdom-lavender/35' },
  target: { Icon: Target, colorClass: 'text-kingdom-pink', bgClass: 'bg-kingdom-pink/15 border-kingdom-pink/35' },
  werewolf: { Icon: Moon, colorClass: 'text-kingdom-lavender', bgClass: 'bg-kingdom-purple/30 border-kingdom-lavender/40' },
  truthordare: { Icon: Flame, colorClass: 'text-kingdom-pink', bgClass: 'bg-kingdom-pink/15 border-kingdom-pink/35' },
  quiz: { Icon: Brain, colorClass: 'text-kingdom-gold', bgClass: 'bg-kingdom-gold/15 border-kingdom-gold/35' },
  drawing: { Icon: Palette, colorClass: 'text-kingdom-pink', bgClass: 'bg-kingdom-pink/15 border-kingdom-pink/35' },
  wouldyourather: { Icon: Scale, colorClass: 'text-kingdom-lavender', bgClass: 'bg-kingdom-royal/40 border-kingdom-lavender/35' },
  wordbomb: { Icon: Bomb, colorClass: 'text-kingdom-gold', bgClass: 'bg-kingdom-gold/15 border-kingdom-gold/35' },
  neverhaveiever: { Icon: Hand, colorClass: 'text-kingdom-pink', bgClass: 'bg-kingdom-pink/15 border-kingdom-pink/35' },
  taboo: { Icon: MessageSquareOff, colorClass: 'text-kingdom-lavender', bgClass: 'bg-kingdom-purple/25 border-kingdom-lavender/35' },
  mathrace: { Icon: Calculator, colorClass: 'text-kingdom-gold', bgClass: 'bg-kingdom-gold/15 border-kingdom-gold/35' },
  twentyquestions: { Icon: Search, colorClass: 'text-kingdom-lavender', bgClass: 'bg-kingdom-royal/40 border-kingdom-lavender/35' },
  fakeartist: { Icon: Brush, colorClass: 'text-kingdom-pink', bgClass: 'bg-kingdom-pink/15 border-kingdom-pink/35' },
  pokdeng: { Icon: Coins, colorClass: 'text-kingdom-gold', bgClass: 'bg-kingdom-gold/15 border-kingdom-gold/35' },
  poker: { Icon: Spade, colorClass: 'text-kingdom-cream', bgClass: 'bg-kingdom-royal/45 border-kingdom-gold/35' },
  slaves: { Icon: Crown, colorClass: 'text-kingdom-gold', bgClass: 'bg-kingdom-gold/15 border-kingdom-gold/40' },
  blackjack: { Icon: Club, colorClass: 'text-kingdom-lavender', bgClass: 'bg-kingdom-royal/40 border-kingdom-lavender/35' },
  luckywheel: { Icon: Disc3, colorClass: 'text-kingdom-gold', bgClass: 'bg-kingdom-gold/15 border-kingdom-gold/40' },
  duckrace: { Icon: Flag, colorClass: 'text-emerald-400', bgClass: 'bg-emerald-500/15 border-emerald-400/35' },
  giftdraw: { Icon: Gift, colorClass: 'text-kingdom-pink', bgClass: 'bg-kingdom-pink/15 border-kingdom-pink/40' },
  partydraw: { Icon: PartyPopper, colorClass: 'text-amber-300', bgClass: 'bg-amber-500/20 border-amber-400/45' },
};

const DEFAULT_META: GameIconMeta = {
  Icon: Gamepad2,
  colorClass: 'text-kingdom-gold',
  bgClass: 'bg-kingdom-royal/40 border-kingdom-gold/30',
};

interface GameIconProps {
  gameId: string;
  size?: IconSizeKey | number;
  framed?: boolean;
  className?: string;
}

export const GameIcon: React.FC<GameIconProps> = ({
  gameId,
  size = 'lg',
  framed = false,
  className = '',
}) => {
  const meta = GAME_ICON_MAP[gameId] || DEFAULT_META;
  const px = typeof size === 'number' ? size : ICON_SIZES[size];
  const IconComp = meta.Icon;

  if (!framed) {
    return (
      <IconComp
        size={px}
        strokeWidth={2}
        aria-hidden="true"
        className={`${meta.colorClass} shrink-0 ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-2xl border p-2.5 shadow-soft ${meta.bgClass} ${className}`}
    >
      <IconComp size={px} strokeWidth={2} className={meta.colorClass} />
    </span>
  );
};
