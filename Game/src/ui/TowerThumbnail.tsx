import React from 'react';
import { TowerId } from '../game/types';
import { publicAsset } from '../platform/publicAsset';

interface TowerThumbnailProps {
  towerId: TowerId;
  className?: string;
}

const WEAPON_IMAGE_MAP: Partial<Record<TowerId, { src: string; alt: string; objectPos?: string }>> = {
  mg_nest: { src: publicAsset('weapons/mg_nest.avif'), alt: 'M2 MG Nest' },
  anti_tank: { src: publicAsset('weapons/anti_tank.jpg'), alt: 'Javelin AT' },
  abrams_turret: { src: publicAsset('weapons/abrams_turret.jpg'), alt: 'M1A2 Abrams' },
  artillery: { src: publicAsset('weapons/artillery.jpg'), alt: 'M777 Howitzer' },
  switchblade: { src: publicAsset('weapons/switchblade.jpg'), alt: 'Switchblade Drone' },
  sam_launcher: { src: publicAsset('weapons/sam_launcher.jpg'), alt: 'Avenger SAM' },
  helios_laser: { src: publicAsset('weapons/helios_laser.jpg'), alt: 'THAAD / SHORAD' },
  ciws: { src: publicAsset('weapons/ciws.jpg'), alt: 'Phalanx CIWS' },
  laser_turret: { src: publicAsset('weapons/laser_turret.jpg'), alt: 'HELIOS Laser' },
  reaper_pad: { src: publicAsset('weapons/reaper_pad.jpg'), alt: 'MQ-9 Reaper' },
};

/**
 * Weapon icon thumbnail for the Arsenal HUD and Inspector.
 * Uses user-supplied real weapon photos for combat systems and crisp SVG icons for support units.
 */
export const TowerThumbnail: React.FC<TowerThumbnailProps> = ({ towerId, className = 'w-9 h-9' }) => {
  const photo = WEAPON_IMAGE_MAP[towerId];

  if (photo) {
    return (
      <div
        className={`${className} shrink-0 relative rounded-md overflow-hidden border border-stone-600/80 bg-[#121712] shadow-inner`}
      >
        <img
          src={photo.src}
          alt={photo.alt}
          loading="lazy"
          draggable={false}
          className="w-full h-full object-cover object-center"
        />
        <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/25" />
      </div>
    );
  }

  return (
    <svg viewBox="0 0 48 48" className={`${className} shrink-0`} aria-hidden="true">
      <rect x="2" y="2" width="44" height="44" rx="6" fill="#1c231c" stroke="#3c463a" strokeWidth="1.5" />

      {towerId === 'ew_radar' && (
        <g transform="translate(24 24)">
          <circle r="15" fill="rgba(16, 185, 129, 0.14)" stroke="#10b981" strokeWidth="1.2" strokeDasharray="3 2" />
          <path d="M0,0 L12,-8 A14,14 0 0,1 14,4 Z" fill="rgba(52, 211, 153, 0.35)" />
          <circle r="6" fill="#1e293b" stroke="#34d399" strokeWidth="1.5" />
          <path d="M2,-8 A9,9 0 0,1 2,8" fill="none" stroke="#6ee7b7" strokeWidth="2.4" strokeLinecap="round" />
          <circle r="2.2" fill="#34d399" />
        </g>
      )}

      {towerId === 'supply_depot' && (
        <g transform="translate(24 24)">
          <rect x="-14" y="-12" width="17" height="10" rx="1.5" fill="#3f5930" stroke="#182412" strokeWidth="1.2" />
          <rect x="-14" y="2" width="14" height="9" rx="1.5" fill="#9c8656" stroke="#2e2618" strokeWidth="1.2" />
          <circle cx="9" cy="-6" r="4" fill="#b91c1c" />
          <circle cx="9" cy="5" r="4" fill="#eab308" />
          <circle cx="-1" cy="0" r="7.5" fill="#14532d" stroke="#a3e635" strokeWidth="1.4" />
          <text x="-1" y="3.5" textAnchor="middle" fill="#bef264" fontSize="11" fontWeight="bold" fontFamily="monospace">
            $
          </text>
        </g>
      )}
    </svg>
  );
};
