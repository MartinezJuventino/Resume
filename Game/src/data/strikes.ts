import { ActiveStrikeConfig, ActiveStrikeId } from '../game/types';

/**
 * Presidential Active Strikes — share ONE global launcher cooldown so you must choose strategically!
 * Tactical Nuke locks out the strike system for the ENTIRE rest of the active wave.
 */
export const ACTIVE_STRIKES: ActiveStrikeConfig[] = [
  {
    id: 'wh_gun',
    name: 'White House Roof Autocannon',
    shortName: 'WH Gun',
    hotkey: 'G',
    cooldown: 0,
    baseDamage: 15,
    waveScaling: 2.5,
    blastRadiusTiles: 0,
    accentColor: '#fbbf24',
    alwaysReady: true,
    description:
      'Rapid-fire ballistic roof gun — ALWAYS READY (no cooldown!). Click or hold to fire manual rounds; lead distant moving targets!',
  },
  {
    id: 'tomahawk',
    name: 'White House Tomahawk',
    shortName: 'Tomahawk',
    hotkey: 'Q',
    cooldown: 6,
    baseDamage: 260,
    waveScaling: 30,
    blastRadiusTiles: 2.3,
    accentColor: '#f97316',
    description: 'High-arc cruise missile launched from the White House. Hits Ground & Air. (6s global CD)',
  },
  {
    id: 'a10_strafe',
    name: 'A-10 Warthog BRRRT Run',
    shortName: 'A-10 Strafe',
    hotkey: 'E',
    cooldown: 9,
    baseDamage: 165,
    waveScaling: 22,
    blastRadiusTiles: 1.5,
    accentColor: '#eab308',
    description: 'A-10 Thunderbolt swoops across ripping a 6-burst 30mm DU barrage. (9s global CD)',
  },
  {
    id: 'b2_carpet',
    name: 'B-2 Spirit Carpet Bomb',
    shortName: 'B-2 Bomber',
    hotkey: 'R',
    cooldown: 12,
    baseDamage: 290,
    waveScaling: 36,
    blastRadiusTiles: 2.1,
    accentColor: '#ef4444',
    description: 'Stealth flying wing drops a rolling chain of 6 heavy JDAM blasts. (12s global CD)',
  },
  {
    id: 'orbital_laser',
    name: 'Orbital Satellite Beam',
    shortName: 'Orbital Beam',
    hotkey: 'T',
    cooldown: 15,
    baseDamage: 560,
    waveScaling: 65,
    blastRadiusTiles: 2.0,
    accentColor: '#38bdf8',
    description: 'Searing orbital plasma pillar vaporizes bosses & EMP-slows survivors. (15s global CD)',
  },
  {
    id: 'nuke',
    name: 'Tactical Nuclear Strike',
    shortName: 'NUKE',
    hotkey: 'N',
    cooldown: 999,
    baseDamage: 4800,
    waveScaling: 280,
    blastRadiusTiles: 5.2,
    accentColor: '#a3e635',
    waveLocked: true,
    description:
      'Obliterates the battlefield with a mushroom cloud & leaves lingering radiation fallout. Locks WH strikes for the rest of the wave!',
  },
];

export const ACTIVE_STRIKE_MAP: Record<ActiveStrikeId, ActiveStrikeConfig> = ACTIVE_STRIKES.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<ActiveStrikeId, ActiveStrikeConfig>
);
