import React from 'react';
import { PillarBalanceSummary } from '../types/goals';

interface CompassWheelProps {
  balances: PillarBalanceSummary[];
  selectedPillarId: string | null;
  onSelectPillar: (pillarId: string) => void;
}

export const CompassWheel: React.FC<CompassWheelProps> = ({
  balances,
  selectedPillarId,
  onSelectPillar,
}) => {
  const size = 300;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 96;
  const count = balances.length;

  if (count === 0) {
    return (
      <div className="flex items-center justify-center h-[280px] text-sm text-[#6B7785]">
        Add a Life Compass Pillar to visualize your balance.
      </div>
    );
  }

  const angleForIndex = (i: number) => (i / count) * Math.PI * 2 - Math.PI / 2;

  // Polygon points representing weekly roll-up engagement per pillar (minimum 18% radius so axis remains legible)
  const polygonPoints = balances
    .map((b, i) => {
      const angle = angleForIndex(i);
      const score = Math.max(0.18, b.weekRatio);
      const r = maxR * score;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const rings = [0.33, 0.66, 1];

  return (
    <div className="w-full flex items-center justify-center overflow-hidden">
      <svg
        viewBox={`-56 -16 ${size + 112} ${size + 32}`}
        className="w-full max-w-[340px] h-auto"
        role="img"
        aria-label="Life Compass Pillar Balance Chart"
      >
        {/* Concentric subtle compass rings */}
        {rings.map((ring) => (
          <circle
            key={ring}
            cx={cx}
            cy={cy}
            r={maxR * ring}
            fill="none"
            stroke="#E5E9EF"
            strokeWidth={ring === 1 ? '1.2' : '1'}
            strokeDasharray={ring < 1 ? '3 3' : undefined}
          />
        ))}

        {/* Radial spokes */}
        {balances.map((b, i) => {
          const angle = angleForIndex(i);
          const x2 = cx + Math.cos(angle) * maxR;
          const y2 = cy + Math.sin(angle) * maxR;
          const isSelected = b.pillar.id === selectedPillarId;
          return (
            <line
              key={`spoke-${b.pillar.id}`}
              x1={cx}
              y1={cy}
              x2={x2}
              y2={y2}
              stroke={isSelected ? b.pillar.colorHex : '#E2E7EE'}
              strokeWidth={isSelected ? 1.8 : 1}
              strokeOpacity={isSelected ? 0.7 : 1}
            />
          );
        })}

        {/* Filled balance polygon */}
        {count >= 3 && (
          <polygon
            points={polygonPoints}
            fill="#2F5E7A"
            fillOpacity={0.11}
            stroke="#2F5E7A"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
        )}

        {/* Center compass hub */}
        <circle cx={cx} cy={cy} r={3.5} fill="#18222F" />

        {/* Pillar data vertices & interactive labels */}
        {balances.map((b, i) => {
          const angle = angleForIndex(i);
          const score = Math.max(0.18, b.weekRatio);
          const px = cx + Math.cos(angle) * (maxR * score);
          const py = cy + Math.sin(angle) * (maxR * score);

          const labelR = maxR + 24;
          const lx = cx + Math.cos(angle) * labelR;
          const ly = cy + Math.sin(angle) * labelR;
          const isSelected = b.pillar.id === selectedPillarId;

          const cos = Math.cos(angle);
          const textAnchor =
            Math.abs(cos) < 0.25 ? 'middle' : cos > 0 ? 'start' : 'end';

          const shortLabel = b.pillar.name.split('&')[0].trim();

          return (
            <g
              key={b.pillar.id}
              onClick={() => onSelectPillar(b.pillar.id)}
              className="cursor-pointer group"
              role="button"
              tabIndex={0}
              aria-label={`Select ${b.pillar.name}, ${Math.round(b.weekRatio * 100)}% weekly progress`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectPillar(b.pillar.id);
                }
              }}
            >
              {/* Vertex dot */}
              <circle
                cx={px}
                cy={py}
                r={isSelected ? 6.5 : 4.5}
                fill={b.pillar.colorHex}
                stroke="#FFFFFF"
                strokeWidth={2}
              />

              {/* Label */}
              <text
                x={lx}
                y={ly}
                textAnchor={textAnchor}
                dominantBaseline="central"
                className={`text-[11px] transition-colors ${
                  isSelected ? 'font-semibold fill-[#17212B]' : 'font-medium fill-[#52606F]'
                }`}
              >
                {shortLabel}
              </text>
              <text
                x={lx}
                y={ly + 13}
                textAnchor={textAnchor}
                dominantBaseline="central"
                className="text-[10px] font-mono fill-[#7D8A97]"
              >
                {Math.round(b.weekRatio * 100)}%
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
