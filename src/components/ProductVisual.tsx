import React from 'react';

interface ProductVisualProps {
  productId: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const PALETTES: Record<
  string,
  { bg: string; bottle: string; cap: string; accent: string; code: string; unit: string }
> = {
  prod_b_complex: {
    bg: '#F4F5F2',
    bottle: '#FFFFFF',
    cap: '#1B4332',
    accent: '#D97706',
    code: 'B-01',
    unit: '60 CAPS',
  },
  prod_lutein_eye: {
    bg: '#F6F4EF',
    bottle: '#FFFFFF',
    cap: '#2D3A3A',
    accent: '#CA8A04',
    code: 'EY-02',
    unit: '30 SOFTGELS',
  },
  prod_probiotics: {
    bg: '#F1F5F4',
    bottle: '#FFFFFF',
    cap: '#14532D',
    accent: '#0D9488',
    code: 'PB-10B',
    unit: '30 STICKS',
  },
  prod_magnesium_sleep: {
    bg: '#F2F3F7',
    bottle: '#FFFFFF',
    cap: '#1E293B',
    accent: '#475569',
    code: 'MG-PM',
    unit: '60 TABS',
  },
  prod_omega3: {
    bg: '#F7F5F0',
    bottle: '#FFFFFF',
    cap: '#292524',
    accent: '#B45309',
    code: 'OM-3',
    unit: '60 SOFTGELS',
  },
  prod_vitamin_d: {
    bg: '#F5F6F2',
    bottle: '#FFFFFF',
    cap: '#14532D',
    accent: '#65A30D',
    code: 'VD-2K',
    unit: '90 TABS',
  },
};

export function ProductVisual({ productId, size = 'md', className = '' }: ProductVisualProps) {
  const palette = PALETTES[productId] ?? PALETTES.prod_b_complex;
  const dims =
    size === 'sm'
      ? 'h-20 w-20 rounded-xl'
      : size === 'lg'
        ? 'aspect-[4/4.2] w-full rounded-3xl'
        : 'aspect-[4/3.6] w-full rounded-2xl';

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden select-none ${dims} ${className}`}
      style={{ backgroundColor: palette.bg }}
    >
      {/* Subtle studio light highlight */}
      <div
        className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full opacity-40 blur-2xl"
        style={{ backgroundColor: '#FFFFFF' }}
      />
      <svg
        viewBox="0 0 180 210"
        className={size === 'sm' ? 'h-16 w-16' : size === 'lg' ? 'h-72 w-72' : 'h-44 w-44'}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Soft studio floor shadow */}
        <ellipse cx="90" cy="189" rx="44" ry="7" fill="#191F28" fillOpacity="0.08" />

        {/* Bottle cap */}
        <rect x="61" y="24" width="58" height="24" rx="6" fill={palette.cap} />
        <rect x="65" y="48" width="50" height="8" rx="2" fill="#D5DADF" />

        {/* Bottle shoulder & body */}
        <path
          d="M52 74C52 63 60 56 70 56H110C120 56 128 63 128 74V172C128 180.837 120.837 188 112 188H68C59.1634 188 52 180.837 52 172V74Z"
          fill={palette.bottle}
          stroke="#E5E8EB"
          strokeWidth="1.5"
        />

        {/* Minimalist label */}
        <rect x="57" y="84" width="66" height="80" rx="4" fill="#FAFBF9" stroke="#EEF0F2" />

        {/* Brand mark on bottle */}
        <text
          x="90"
          y="102"
          textAnchor="middle"
          fill="#191F28"
          fontSize="10"
          fontWeight="700"
          letterSpacing="0.08em"
        >
          TOYAK
        </text>

        {/* Accent stripe */}
        <rect x="74" y="109" width="32" height="2.5" rx="1.25" fill={palette.accent} />

        {/* Formula code */}
        <text
          x="90"
          y="132"
          textAnchor="middle"
          fill="#191F28"
          fontSize="15"
          fontWeight="700"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        >
          {palette.code}
        </text>

        {/* Unit spec */}
        <text
          x="90"
          y="151"
          textAnchor="middle"
          fill="#8B95A1"
          fontSize="7.5"
          fontWeight="600"
          letterSpacing="0.1em"
        >
          {palette.unit}
        </text>

        {/* Specular highlight */}
        <rect x="58" y="66" width="4" height="106" rx="2" fill="#FFFFFF" fillOpacity="0.65" />
      </svg>
    </div>
  );
}
