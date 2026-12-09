import { useState } from 'react';
import { assetUrl } from '../api/client';
import { getCategoryLabel } from '../constants/eventCategories';

// Shows the organizer's banner image, or — when there isn't one, or it fails to load —
// a banner generated from the event's name and category. Generation is deterministic:
// the same title always produces the same colours and layout.

// Base look per category: two hues for the gradient and a background motif.
const THEMES = {
  birthday: { hues: [330, 25], motif: 'confetti' },
  anniversary: { hues: [345, 15], motif: 'rings' },
  wedding: { hues: [340, 40], motif: 'hearts' },
  concert: { hues: [275, 320], motif: 'equalizer' },
  virtual: { hues: [190, 225], motif: 'grid' },
  hybrid: { hues: [230, 180], motif: 'overlap' },
  other: { hues: [228, 250], motif: 'frame' },
};

function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Small seeded random generator so motif placement is stable per title.
function seeded(seed) {
  let s = seed || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function Motif({ type, rand, color }) {
  const common = { fill: 'none', stroke: color, strokeWidth: 2 };
  switch (type) {
    case 'confetti':
      return Array.from({ length: 26 }, (_, i) => {
        const x = rand() * 400;
        const y = rand() * 200;
        return i % 3 === 0 ? (
          <circle key={i} cx={x} cy={y} r={2 + rand() * 4} fill={color} />
        ) : (
          <rect key={i} x={x} y={y} width="8" height="3" rx="1.5" fill={color} transform={`rotate(${rand() * 180} ${x} ${y})`} />
        );
      });
    case 'rings': {
      const x = 260 + rand() * 80;
      return (
        <g {...common} strokeWidth="5">
          <circle cx={x} cy="100" r="48" />
          <circle cx={x + 50} cy="100" r="48" />
          <circle cx={60 + rand() * 40} cy={40 + rand() * 20} r="14" strokeWidth="2" />
        </g>
      );
    }
    case 'hearts':
      return Array.from({ length: 9 }, (_, i) => {
        const x = rand() * 380;
        const y = rand() * 180;
        const s = 0.5 + rand() * 1.1;
        return (
          <path
            key={i}
            d="M0 6 C0 -2 12 -2 12 6 C12 -2 24 -2 24 6 C24 14 12 20 12 24 C12 20 0 14 0 6 Z"
            fill={color}
            transform={`translate(${x} ${y}) scale(${s}) rotate(${rand() * 40 - 20} 12 12)`}
          />
        );
      });
    case 'equalizer':
      return Array.from({ length: 34 }, (_, i) => {
        const h = 20 + rand() * 120;
        return <rect key={i} x={i * 12 + 2} y={200 - h} width="7" height={h} rx="3" fill={color} />;
      });
    case 'grid':
      return (
        <g>
          {Array.from({ length: 11 * 21 }, (_, i) => (
            <circle key={i} cx={(i % 21) * 20 + 2} cy={Math.floor(i / 21) * 20 + 2} r="1.6" fill={color} />
          ))}
          <rect x={250 + rand() * 60} y="40" width="110" height="72" rx="8" {...common} strokeWidth="4" />
          <path d={`M${290 + rand() * 30} 130 h40`} {...common} strokeWidth="4" />
        </g>
      );
    case 'overlap': {
      const x = 240 + rand() * 60;
      return (
        <g {...common} strokeWidth="4">
          <circle cx={x} cy="100" r="58" />
          <rect x={x + 10} y="45" width="110" height="110" rx="12" />
        </g>
      );
    }
    default: // brand "frame" corners
      return (
        <g {...common} strokeWidth="4" strokeLinecap="round">
          <path d="M24 64 V24 H64 M336 24 H376 V64 M376 136 V176 H336 M64 176 H24 V136" />
          <circle cx={300 + rand() * 50} cy={60 + rand() * 80} r={30 + rand() * 20} strokeWidth="2" />
        </g>
      );
  }
}

function GeneratedBanner({ event, size, className }) {
  const title = event.title?.trim() || 'Untitled event';
  const theme = THEMES[event.category] || THEMES.other;
  const h = hashString(title);
  const rand = seeded(h);

  const shift = (h % 31) - 15; // nudge hues ±15° so each title gets its own shade
  const [a, b] = theme.hues.map((hue) => (hue + shift + 360) % 360);
  const angle = 110 + (h % 70);
  const background = `linear-gradient(${angle}deg, hsl(${a} 62% 30%) 0%, hsl(${b} 66% 46%) 100%)`;

  const titleClass = {
    sm: 'text-xl sm:text-2xl line-clamp-2',
    md: 'text-2xl line-clamp-2',
    lg: 'text-3xl sm:text-5xl line-clamp-2',
  }[size];

  return (
    <div className={`relative w-full h-full overflow-hidden ${className}`} style={{ background }} role="img" aria-label={`${title} banner`}>
      <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full opacity-25" aria-hidden="true">
        <Motif type={theme.motif} rand={rand} color={`hsl(${b} 90% 88%)`} />
      </svg>
      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />
      <div className={`relative h-full flex flex-col justify-end ${size === 'lg' ? 'p-6 sm:p-8' : 'p-4'}`}>
        <span className="text-[10px] sm:text-xs uppercase tracking-[0.3em] text-white/75 mb-1">
          {getCategoryLabel(event.category || 'other')}
        </span>
        <span className={`font-serif font-semibold leading-tight text-white drop-shadow ${titleClass}`}>{title}</span>
      </div>
    </div>
  );
}

export default function EventBanner({ event, size = 'md', className = '', imgClassName = '' }) {
  const [failed, setFailed] = useState(false);

  if (event.bannerImage && !failed) {
    return (
      <img
        src={assetUrl(event.bannerImage)}
        alt={event.title}
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${imgClassName} ${className}`}
      />
    );
  }
  return <GeneratedBanner event={event} size={size} className={className} />;
}
