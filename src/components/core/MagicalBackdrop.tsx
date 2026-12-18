import React from 'react';

const STARS = [
  { left: '8%', top: '12%', size: 3, dur: '3.6s', delay: '0s' },
  { left: '19%', top: '24%', size: 2, dur: '4.4s', delay: '1.1s' },
  { left: '34%', top: '9%', size: 3, dur: '3.9s', delay: '0.6s' },
  { left: '52%', top: '16%', size: 2.5, dur: '5.1s', delay: '1.8s' },
  { left: '68%', top: '10%', size: 3.5, dur: '4.2s', delay: '0.4s' },
  { left: '84%', top: '20%', size: 2.5, dur: '3.8s', delay: '2.2s' },
  { left: '92%', top: '11%', size: 3, dur: '4.8s', delay: '0.9s' },
  { left: '14%', top: '42%', size: 2, dur: '5.3s', delay: '1.4s' },
  { left: '78%', top: '38%', size: 2.5, dur: '4.6s', delay: '2.6s' },
];

const PARTICLES = [
  { left: '15%', top: '76%', dur: '9s', delay: '0s' },
  { left: '32%', top: '82%', dur: '11s', delay: '2.1s' },
  { left: '54%', top: '78%', dur: '10s', delay: '4.2s' },
  { left: '74%', top: '84%', dur: '12s', delay: '1.3s' },
  { left: '88%', top: '74%', dur: '9.5s', delay: '3.5s' },
];

/**
 * Lightweight, GPU-accelerated Enchanted Fairytale Kingdom atmosphere:
 * starry sky, subtle floating golden particles, and an original fairytale castle
 * silhouette along the horizon. Zero JS animation loops; respects reduced motion.
 */
const MagicalBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden select-none z-0"
    >
      {/* Soft ambient starlight glow */}
      <div
        className="absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[420px] rounded-full opacity-35 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(245,196,81,0.22) 0%, rgba(102,51,153,0.28) 45%, transparent 72%)',
        }}
      />

      {/* Twinkling starlight */}
      {STARS.map((s, idx) => (
        <span
          key={idx}
          className="magic-star absolute rounded-full bg-kingdom-gold"
          style={
            {
              left: s.left,
              top: s.top,
              width: `${s.size}px`,
              height: `${s.size}px`,
              boxShadow: '0 0 8px rgba(245, 196, 81, 0.85)',
              '--twinkle-dur': s.dur,
              '--twinkle-delay': s.delay,
            } as React.CSSProperties
          }
        />
      ))}

      {/* Gentle rising golden dust particles */}
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className="magic-particle absolute w-1.5 h-1.5 rounded-full bg-kingdom-gold/80"
          style={
            {
              left: p.left,
              top: p.top,
              boxShadow: '0 0 10px rgba(245, 196, 81, 0.7)',
              '--float-dur': p.dur,
              '--float-delay': p.delay,
            } as React.CSSProperties
          }
        />
      ))}

      {/* Original fairytale castle silhouette on the bottom horizon */}
      <svg
        viewBox="0 0 1440 260"
        preserveAspectRatio="xMidYMax slice"
        className="absolute bottom-0 left-0 w-full h-[180px] sm:h-[220px] lg:h-[260px] opacity-25"
        fill="none"
      >
        <defs>
          <linearGradient id="castleGlow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#263B80" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#10172F" stopOpacity="1" />
          </linearGradient>
          <linearGradient id="spireGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F5C451" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#663399" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        {/* Distant hills */}
        <path
          d="M0 220 Q280 165 560 205 T1120 190 T1440 215 L1440 260 L0 260 Z"
          fill="#172554"
          opacity="0.7"
        />
        {/* Original enchanted castle spires */}
        <g fill="url(#castleGlow)">
          {/* Center main spire */}
          <polygon points="720,28 702,92 738,92" fill="url(#spireGold)" />
          <rect x="702" y="92" width="36" height="128" />
          {/* Left twin spire */}
          <polygon points="658,64 644,112 672,112" fill="url(#spireGold)" />
          <rect x="644" y="112" width="28" height="108" />
          {/* Right twin spire */}
          <polygon points="782,64 768,112 796,112" fill="url(#spireGold)" />
          <rect x="768" y="112" width="28" height="108" />
          {/* Outer turrets */}
          <polygon points="598,96 586,136 610,136" fill="url(#spireGold)" />
          <rect x="586" y="136" width="24" height="84" />
          <polygon points="842,96 830,136 854,136" fill="url(#spireGold)" />
          <rect x="830" y="136" width="24" height="84" />
          {/* Castle base walls */}
          <rect x="572" y="160" width="296" height="100" rx="6" />
        </g>
        {/* Warm glowing castle windows */}
        <g fill="#F5C451" opacity="0.65">
          <rect x="716" y="114" width="8" height="14" rx="4" />
          <rect x="655" y="132" width="6" height="11" rx="3" />
          <rect x="779" y="132" width="6" height="11" rx="3" />
          <rect x="690" y="178" width="8" height="14" rx="4" />
          <rect x="742" y="178" width="8" height="14" rx="4" />
        </g>
      </svg>
    </div>
  );
};

export default MagicalBackdrop;
