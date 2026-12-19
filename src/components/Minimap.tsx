import React from 'react';
import { MinimapEntity } from '../game/types';

interface MinimapProps {
  entities: MinimapEntity[];
  protocolActive: boolean;
  visitedZafarwal: boolean;
}

// World bounds mapped to 120x120 SVG viewBox
const mapX = (x: number) => 60 + x * 0.62;
const mapZ = (z: number) => 52 + z * 0.48;

export const Minimap: React.FC<MinimapProps> = ({ entities, protocolActive, visitedZafarwal }) => {
  return (
    <div
      className="pointer-events-none select-none overflow-hidden rounded-xl border border-[#dca834]/35 bg-[#0e131d]/90 shadow-lg w-[84px] h-[84px] sm:w-[112px] sm:h-[112px]"
      aria-label="Zafarwal Map"
    >
      <svg viewBox="0 0 120 120" className="h-full w-full">
        {/* Terrain base */}
        <rect x="0" y="0" width="120" height="120" fill="#1b2a1e" />

        {/* Palace forecourt */}
        <rect x={mapX(-34)} y={mapZ(-72)} width={68 * 0.62} height={46 * 0.48} fill="#403a2d" rx="2" />

        {/* Main North-South Avenue */}
        <rect x={mapX(-7)} y={mapZ(-32)} width={14 * 0.62} height={158 * 0.48} fill="#363c46" />
        {/* East-West Zafarwal Road */}
        <rect x={mapX(-75)} y={mapZ(65)} width={150 * 0.62} height={14 * 0.48} fill="#363c46" />
        {/* Roundabout */}
        <circle cx={mapX(0)} cy={mapZ(72)} r={11} fill="#363c46" />
        <circle cx={mapX(0)} cy={mapZ(72)} r={4.2} fill="#2d5a31" />

        {/* Park */}
        <rect x={mapX(-52)} y={mapZ(90)} width={36 * 0.62} height={24 * 0.48} fill="#264d2b" rx="2" />

        {/* Static Labels */}
        <text x={mapX(0)} y={mapZ(-58)} textAnchor="middle" fill="#e8c366" fontSize="6.5" fontWeight="600">
          Palace
        </text>
        <text x={mapX(0)} y={mapZ(92)} textAnchor="middle" fill={visitedZafarwal ? '#cbd5e1' : '#f5c542'} fontSize="6.5" fontWeight="600">
          Zafarwal
        </text>

        {/* Entities */}
        {entities.map((ent, idx) => {
          const cx = mapX(ent.x);
          const cy = mapZ(ent.z);
          if (ent.kind === 'protocol') {
            return (
              <circle
                key={`p-${idx}`}
                cx={cx}
                cy={cy}
                r={2.4}
                fill={protocolActive ? (idx % 2 === 0 ? '#ef4444' : '#3b82f6') : '#64748b'}
              />
            );
          }
          if (ent.kind === 'lambo') {
            return (
              <rect
                key="lambo"
                x={cx - 2.6}
                y={cy - 2.6}
                width={5.2}
                height={5.2}
                rx={1}
                fill="#f0ae18"
                stroke="#0f172a"
                strokeWidth={0.8}
              />
            );
          }
          if (ent.kind === 'beta') {
            return <circle key="beta" cx={cx} cy={cy} r={2.2} fill="#38bdf8" />;
          }
          if (ent.kind === 'player') {
            return (
              <g key="player" transform={`translate(${cx}, ${cy})`}>
                <circle r={3.6} fill="#ffffff" stroke="#0d1118" strokeWidth={1.2} />
              </g>
            );
          }
          return null;
        })}
      </svg>
    </div>
  );
};
