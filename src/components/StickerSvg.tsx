import React from 'react';
import type { StickerIconId, StickerTemplate } from '../types/cad';

export function renderStickerIconPaths(icon: StickerIconId, color: string) {
  switch (icon) {
    case 'lamp':
      return (
        <g stroke={color} strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 14h4M9.5 16.5h3" />
          <path d="M8.5 12c0-1.2-1.5-2-1.5-4a4 4 0 1 1 8 0c0 2-1.5 2.8-1.5 4H8.5z" />
        </g>
      );
    case 'plug':
      return (
        <g stroke={color} strokeWidth={1.6} fill="none" strokeLinecap="round">
          <path d="M9 4v3M13 4v3" />
          <path d="M7.5 7h7v3.5a3.5 3.5 0 0 1-7 0V7z" />
          <path d="M11 14v3.5" />
        </g>
      );
    case 'kitchen':
      return (
        <g stroke={color} strokeWidth={1.5} fill="none" strokeLinecap="round">
          <rect x="5" y="5" width="12" height="12" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.4" />
          <circle cx="13.5" cy="8.5" r="1.4" />
          <circle cx="8.5" cy="13.5" r="1.4" />
          <circle cx="13.5" cy="13.5" r="1.4" />
        </g>
      );
    case 'flame':
      return (
        <path
          d="M11.5 4c1 2.2 3.5 3.6 3.5 6.8a4 4 0 1 1-8 0c0-1.9 1-3.3 2.2-4.6.2 1.3.9 2 1.8 2-.5-1.5-.3-3 .5-4.2z"
          stroke={color}
          strokeWidth={1.5}
          fill="none"
          strokeLinejoin="round"
        />
      );
    case 'snowflake':
      return (
        <g stroke={color} strokeWidth={1.4} fill="none" strokeLinecap="round">
          <path d="M11 4v14M4.9 7.5l12.2 7M17.1 7.5L4.9 14.5" />
        </g>
      );
    case 'droplets':
      return (
        <path
          d="M11 4.5s4.5 5 4.5 8a4.5 4.5 0 1 1-9 0c0-3 4.5-8 4.5-8z"
          stroke={color}
          strokeWidth={1.6}
          fill="none"
        />
      );
    case 'car':
      return (
        <g stroke={color} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12l1.5-4h9L17 12v4H5v-4z" />
          <circle cx="7.5" cy="14" r="1" fill={color} />
          <circle cx="14.5" cy="14" r="1" fill={color} />
        </g>
      );
    case 'wifi':
      return (
        <g stroke={color} strokeWidth={1.5} fill="none" strokeLinecap="round">
          <path d="M5.5 9a8 8 0 0 1 11 0" />
          <path d="M7.8 11.5a4.8 4.8 0 0 1 6.4 0" />
          <circle cx="11" cy="14.8" r="1.1" fill={color} />
        </g>
      );
    case 'gate':
      return (
        <g stroke={color} strokeWidth={1.5} fill="none" strokeLinecap="round">
          <path d="M5 16V7h12v9M8 7v9M11 7v9M14 7v9" />
        </g>
      );
    case 'fan':
      return (
        <g stroke={color} strokeWidth={1.4} fill="none">
          <circle cx="11" cy="11" r="2" />
          <path d="M11 9C11 5.5 14.5 5.5 14 8.5M13 11c3.5 0 3.5 3.5.5 3M11 13c0 3.5-3.5 3.5-3 .5M9 11c-3.5 0-3.5-3.5-.5-3" />
        </g>
      );
    case 'cpu':
      return (
        <g stroke={color} strokeWidth={1.4} fill="none" strokeLinecap="round">
          <rect x="7" y="7" width="8" height="8" rx="1" />
          <path d="M9 4v3M13 4v3M9 15v3M13 15v3M4 9h3M4 13h3M15 9h3M15 13h3" />
        </g>
      );
    case 'zap':
      return (
        <path
          d="M12 4L6.5 12h4.5l-1 6 5.5-8H11l1-6z"
          stroke={color}
          strokeWidth={1.5}
          fill={color}
          fillOpacity={0.2}
          strokeLinejoin="round"
        />
      );
    case 'earth':
      return (
        <g stroke={color} strokeWidth={1.6} fill="none" strokeLinecap="round">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M11 6.5v4.5M7 11h8M8.3 13.2h5.4M9.6 15.2h2.8" />
        </g>
      );
    case 'lock':
      return (
        <g stroke={color} strokeWidth={1.5} fill="none" strokeLinecap="round">
          <rect x="6.5" y="10" width="9" height="6.5" rx="1.2" />
          <path d="M8.5 10V7.8a2.5 2.5 0 0 1 5 0V10" />
        </g>
      );
    case 'shield':
      return (
        <path
          d="M11 4.5l5.5 2v4.5c0 3.4-2.3 5.5-5.5 6.5-3.2-1-5.5-3.1-5.5-6.5V6.5l5.5-2z"
          stroke={color}
          strokeWidth={1.5}
          fill="none"
        />
      );
    case 'award':
    default:
      return (
        <g stroke={color} strokeWidth={1.5} fill="none">
          <circle cx="11" cy="9.5" r="4" />
          <path d="M9 13l-1 4.5 3-1.5 3 1.5-1-4.5" strokeLinejoin="round" />
        </g>
      );
  }
}

interface BrandMarkProps {
  brandKey?: string;
  title: string;
  subtitle?: string;
  color: string;
  bg: string;
}

const BrandLogoGraphic: React.FC<BrandMarkProps> = ({
  brandKey,
  title,
  subtitle,
  color,
  bg,
}) => {
  const w = 116;
  const h = 34;

  return (
    <g>
      <rect
        x={0}
        y={0}
        width={w}
        height={h}
        rx={4}
        fill={bg}
        stroke={color}
        strokeWidth={1.3}
      />
      {/* Brand-distinct geometric emblem */}
      {brandKey === 'abb' ? (
        <g transform="translate(8, 7)">
          <text
            x={0}
            y={15}
            fill="#EF4444"
            fontSize={16}
            fontWeight={900}
            letterSpacing={1.2}
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            ABB
          </text>
          <line x1={0} y1={18} x2={36} y2={18} stroke="#EF4444" strokeWidth={1.4} />
        </g>
      ) : brandKey === 'sch' ? (
        <g transform="translate(8, 7)">
          <rect x={0} y={2} width={16} height={16} rx={3} fill="#22C55E" />
          <text x={8} y={14} textAnchor="middle" fill="#0B140E" fontSize={11} fontWeight={900}>
            S
          </text>
          <text
            x={22}
            y={13}
            fill="#EDF0F3"
            fontSize={11}
            fontWeight={700}
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            Schneider
          </text>
        </g>
      ) : brandKey === 'lg' ? (
        <g transform="translate(8, 7)">
          <rect x={0} y={2} width={15} height={15} fill="#F97316" rx={2} />
          <path d="M4 6v7h7" stroke="#111418" strokeWidth={2.2} fill="none" />
          <text
            x={21}
            y={13}
            fill="#EDF0F3"
            fontSize={11.5}
            fontWeight={700}
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            legrand
          </text>
        </g>
      ) : brandKey === 'hager' ? (
        <g transform="translate(8, 7)">
          <text
            x={0}
            y={14}
            fill="#38BDF8"
            fontSize={14}
            fontWeight={800}
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            :hager
          </text>
        </g>
      ) : brandKey === 'se' ? (
        <g transform="translate(8, 7)">
          <polygon points="8,1 16,5 16,13 8,17 0,13 0,5" fill="#22C55E" />
          <text x={8} y={12} textAnchor="middle" fill="#0B140E" fontSize={8} fontWeight={900}>
            SE
          </text>
          <text
            x={21}
            y={12}
            fill="#EDF0F3"
            fontSize={9.5}
            fontWeight={700}
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            Systeme
          </text>
        </g>
      ) : brandKey === 'iek' ? (
        <g transform="translate(8, 7)">
          <rect x={0} y={1} width={34} height={17} rx={2} fill="#FACC15" />
          <text x={17} y={13} textAnchor="middle" fill="#111418" fontSize={12} fontWeight={900}>
            IEK
          </text>
        </g>
      ) : brandKey === 'ekf' ? (
        <g transform="translate(8, 7)">
          <rect x={0} y={1} width={36} height={17} rx={2} fill="#FB7185" />
          <text x={18} y={13} textAnchor="middle" fill="#111418" fontSize={11.5} fontWeight={900}>
            EKF
          </text>
        </g>
      ) : (
        <g transform="translate(6, 6)">
          {renderStickerIconPaths('award', color)}
          <text
            x={22}
            y={14}
            fill="#EDF0F3"
            fontSize={10.5}
            fontWeight={700}
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            {title.slice(0, 12)}
          </text>
        </g>
      )}
      {subtitle && (
        <text
          x={w - 7}
          y={28}
          textAnchor="end"
          fill="#9BA4AE"
          fontSize={7.5}
          fontFamily="JetBrains Mono, monospace"
        >
          {subtitle.slice(0, 16)}
        </text>
      )}
    </g>
  );
};

interface StickerSvgContentProps {
  sticker: Pick<
    StickerTemplate,
    'category' | 'title' | 'subtitle' | 'icon' | 'color' | 'bg' | 'brandKey' | 'shape'
  >;
}

export const StickerSvgContent: React.FC<StickerSvgContentProps> = ({ sticker }) => {
  if (sticker.category === 'brand') {
    return (
      <BrandLogoGraphic
        brandKey={sticker.brandKey}
        title={sticker.title}
        subtitle={sticker.subtitle}
        color={sticker.color}
        bg={sticker.bg}
      />
    );
  }

  if (sticker.shape === 'hazard') {
    return (
      <g>
        <rect
          x={0}
          y={0}
          width={98}
          height={34}
          rx={4}
          fill="#1F1B0B"
          stroke="#FACC15"
          strokeWidth={1.3}
        />
        <polygon
          points="17,5 29,28 5,28"
          fill="#FACC15"
          stroke="#111418"
          strokeWidth={1}
          strokeLinejoin="round"
        />
        <path d="M18 12l-3.5 6h3l-1 5 4-6.5h-3l.5-4.5z" fill="#111418" />
        <text
          x={35}
          y={15}
          fill="#FACC15"
          fontSize={9}
          fontWeight={800}
          fontFamily="JetBrains Mono, monospace"
        >
          {sticker.title.slice(0, 12)}
        </text>
        {sticker.subtitle && (
          <text
            x={35}
            y={26}
            fill="#FDE047"
            fontSize={7.5}
            fontWeight={600}
            fontFamily="JetBrains Mono, monospace"
          >
            {sticker.subtitle.slice(0, 12)}
          </text>
        )}
      </g>
    );
  }

  if (sticker.shape === 'round') {
    return (
      <g>
        <circle
          cx={22}
          cy={22}
          r={21}
          fill={sticker.bg}
          stroke={sticker.color}
          strokeWidth={1.6}
        />
        <circle
          cx={22}
          cy={22}
          r={17}
          fill="none"
          stroke={sticker.color}
          strokeWidth={0.7}
          strokeDasharray="2 2"
        />
        <g transform="translate(11, 5)">
          {renderStickerIconPaths(sticker.icon, sticker.color)}
        </g>
        <text
          x={22}
          y={33}
          textAnchor="middle"
          fill="#EDF0F3"
          fontSize={5.8}
          fontWeight={800}
          fontFamily="JetBrains Mono, monospace"
        >
          {sticker.title.slice(0, 9)}
        </text>
      </g>
    );
  }

  // Default: Industrial Consumer / Special Plaque
  const w = 104;
  const h = 30;
  return (
    <g>
      <rect
        x={0}
        y={0}
        width={w}
        height={h}
        rx={4}
        fill={sticker.bg}
        stroke={sticker.color}
        strokeWidth={1.2}
      />
      <rect x={1} y={1} width={4} height={h - 2} rx={1.5} fill={sticker.color} />
      <g transform="translate(7, 4)">
        {renderStickerIconPaths(sticker.icon, sticker.color)}
      </g>
      <text
        x={30}
        y={13.5}
        fill="#EDF0F3"
        fontSize={9}
        fontWeight={700}
        fontFamily="Manrope, sans-serif"
      >
        {sticker.title.slice(0, 13)}
      </text>
      {sticker.subtitle && (
        <text
          x={30}
          y={23.5}
          fill="#9BA4AE"
          fontSize={7.2}
          fontFamily="JetBrains Mono, monospace"
        >
          {sticker.subtitle.slice(0, 15)}
        </text>
      )}
    </g>
  );
};
