'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { TEHRAN_REGIONS, type TehranRegionKey, type TehranRegionTone } from '@/lib/data/tehran-injection-areas';
import { cn } from '@/lib/utils';

/**
 * نقشه شماتیک و مینیمال تهران برای انتخاب سریع منطقه.
 * این نقشه، مرز رسمی مناطق جغرافیایی نیست و صرفاً یک نمایش نمادین از
 * تقسیم شهر به چهار محدوده شمال، جنوب، شرق و غرب است.
 */

const RADIUS = 118;
const CENTER = 150;

const SECTOR_ANGLES: Record<TehranRegionKey, { start: number; end: number; mid: number }> = {
  north: { start: -131, end: -49, mid: -90 },
  east: { start: -41, end: 41, mid: 0 },
  south: { start: 49, end: 131, mid: 90 },
  west: { start: 139, end: 221, mid: 180 },
};

const TONE_STYLE: Record<TehranRegionTone, { base: string; baseStroke: string; active: string; activeStroke: string; text: string }> = {
  teal: { base: '#ccfbf1', baseStroke: '#5eead4', active: '#0d9488', activeStroke: '#0f766e', text: '#0f766e' },
  sky: { base: '#e0f2fe', baseStroke: '#7dd3fc', active: '#0284c7', activeStroke: '#0369a1', text: '#0369a1' },
  amber: { base: '#fef3c7', baseStroke: '#fcd34d', active: '#d97706', activeStroke: '#b45309', text: '#b45309' },
  rose: { base: '#ffe4e6', baseStroke: '#fda4af', active: '#e11d48', activeStroke: '#be123c', text: '#be123c' },
};

function polar(radius: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: CENTER + radius * Math.cos(rad),
    y: CENTER + radius * Math.sin(rad),
  };
}

function sectorPath(startDeg: number, endDeg: number, radius: number) {
  const start = polar(radius, startDeg);
  const end = polar(radius, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${CENTER} ${CENTER}`,
    `L ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
    `A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export interface TehranRegionMapProps {
  selectedRegion: TehranRegionKey | null;
  onSelect: (regionKey: TehranRegionKey, via: 'map') => void;
  className?: string;
}

export default function TehranRegionMap({ selectedRegion, onSelect, className }: TehranRegionMapProps) {
  const [hovered, setHovered] = useState<TehranRegionKey | null>(null);

  const sectors = useMemo(
    () =>
      TEHRAN_REGIONS.map((region) => ({
        region,
        path: sectorPath(SECTOR_ANGLES[region.key].start, SECTOR_ANGLES[region.key].end, RADIUS),
        label: polar(RADIUS * 0.58, SECTOR_ANGLES[region.key].mid),
      })),
    [],
  );

  return (
    <div className={cn('relative', className)} dir="ltr">
      <svg
        viewBox="0 0 300 300"
        className="w-full h-auto max-w-[380px] mx-auto drop-shadow-[0_18px_45px_-25px_rgba(15,118,110,0.45)]"
        role="group"
        aria-label="نقشه شماتیک مناطق تهران"
      >
        <defs>
          <radialGradient id="tehran-map-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f0fdfa" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#f8fafc" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx={CENTER} cy={CENTER} r={RADIUS + 26} fill="url(#tehran-map-glow)" />

        {sectors.map(({ region, path, label }) => {
          const style = TONE_STYLE[region.tone];
          const isActive = selectedRegion === region.key;
          const isHovered = hovered === region.key;
          return (
            <motion.g
              key={region.key}
              role="button"
              tabIndex={0}
              aria-pressed={isActive}
              aria-label={`انتخاب ${region.label}`}
              style={{ cursor: 'pointer', outline: 'none', transformOrigin: '150px 150px' }}
              onMouseEnter={() => setHovered(region.key)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(region.key)}
              onBlur={() => setHovered(null)}
              onClick={() => onSelect(region.key, 'map')}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelect(region.key, 'map');
                }
              }}
              animate={{ scale: isHovered && !isActive ? 1.015 : 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            >
              <path
                d={path}
                fill={isActive ? style.active : style.base}
                stroke={isActive ? style.activeStroke : style.baseStroke}
                strokeWidth={isActive ? 3 : 2}
                style={{ transition: 'fill 220ms ease, stroke 220ms ease' }}
              />
              <text
                x={label.x}
                y={label.y}
                textAnchor="middle"
                dominantBaseline="middle"
                style={{
                  fontSize: 15,
                  fontWeight: 900,
                  fill: isActive ? '#ffffff' : style.text,
                  transition: 'fill 220ms ease',
                  pointerEvents: 'none',
                  fontFamily: 'inherit',
                }}
              >
                {region.label.replace(' تهران', '')}
              </text>
              <text
                x={label.x}
                y={label.y + 17}
                textAnchor="middle"
                dominantBaseline="middle"
                style={{
                  fontSize: 9,
                  fontWeight: 700,
                  fill: isActive ? 'rgba(255,255,255,0.85)' : 'rgba(100,116,139,0.85)',
                  pointerEvents: 'none',
                  fontFamily: 'inherit',
                }}
              >
                تهران
              </text>
            </motion.g>
          );
        })}

        <circle cx={CENTER} cy={CENTER} r={30} fill="#ffffff" stroke="#e2e8f0" strokeWidth={1.5} />
        <text
          x={CENTER}
          y={CENTER - 4}
          textAnchor="middle"
          dominantBaseline="middle"
          style={{ fontSize: 12, fontWeight: 900, fill: '#0f766e', fontFamily: 'inherit' }}
        >
          تهران
        </text>
        <text
          x={CENTER}
          y={CENTER + 11}
          textAnchor="middle"
          dominantBaseline="middle"
          style={{ fontSize: 8, fontWeight: 700, fill: '#94a3b8', fontFamily: 'inherit' }}
        >
          انتخاب منطقه
        </text>
      </svg>

      <p className="mt-3 text-center text-[11px] leading-5 text-slate-400 max-w-md mx-auto" dir="rtl">
        نقشه شماتیک؛ مرز رسمی مناطق نیست و فقط برای انتخاب سریع محدوده طراحی شده است.
      </p>
    </div>
  );
}
