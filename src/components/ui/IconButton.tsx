import React from 'react';

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: 'default' | 'gold' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
  children: React.ReactNode;
}

/**
 * Standardized accessible icon button (>= 44x44px touch target on mobile,
 * tooltip via `title`, screen-reader `aria-label`, visible focus ring).
 */
const IconButton: React.FC<IconButtonProps> = ({
  label,
  variant = 'default',
  size = 'md',
  className = '',
  children,
  ...props
}) => {
  const sizeClass = size === 'sm' ? 'min-w-[36px] min-h-[36px] w-9 h-9 rounded-xl' : 'min-w-[44px] min-h-[44px] w-11 h-11 rounded-2xl';
  const variantClass =
    variant === 'gold'
      ? 'bg-kingdom-gold/15 border border-kingdom-gold/50 text-kingdom-gold hover:bg-kingdom-gold/25 hover:border-kingdom-gold'
      : variant === 'danger'
        ? 'bg-kingdom-deep/85 border border-pink-400/50 text-kingdom-pink hover:bg-pink-950/60 hover:border-kingdom-pink'
        : variant === 'ghost'
          ? 'bg-transparent border border-transparent text-kingdom-lavender hover:bg-kingdom-midnight/70 hover:text-kingdom-cream'
          : 'bg-kingdom-midnight/85 border border-kingdom-lavender/25 text-kingdom-cream hover:border-kingdom-gold/55 hover:text-kingdom-gold';

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${sizeClass} ${variantClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export default IconButton;
