import { WaveConfig } from '../game/types';

export const WAVES: WaveConfig[] = [
  {
    waveNumber: 1,
    title: 'Forward Recon',
    clearBonus: 65,
    groups: [
      { enemyId: 'infantry', count: 10, interval: 0.85, startDelay: 0.2 },
      { enemyId: 'tigr', count: 2, interval: 1.6, startDelay: 4.5 },
    ],
  },
  {
    waveNumber: 2,
    title: 'Motorized Patrol & Pyro Squads',
    clearBonus: 75,
    groups: [
      { enemyId: 'infantry', count: 8, interval: 0.75, startDelay: 0.2 },
      { enemyId: 'flamethrower_troop', count: 4, interval: 1.3, startDelay: 2.0 },
      { enemyId: 'tigr', count: 5, interval: 1.1, startDelay: 3.2 },
    ],
  },
  {
    waveNumber: 3,
    title: 'Demolition Trucks & First APC',
    clearBonus: 90,
    groups: [
      { enemyId: 'btr82', count: 2, interval: 3.0, startDelay: 0.4 },
      { enemyId: 'kamikaze_truck', count: 3, interval: 2.2, startDelay: 1.8 },
      { enemyId: 'flamethrower_troop', count: 5, interval: 1.0, startDelay: 2.8 },
      { enemyId: 'infantry', count: 8, interval: 0.55, startDelay: 4.0 },
    ],
  },
  {
    waveNumber: 4,
    title: 'Airspace Breach — Drones & Snipers',
    clearBonus: 105,
    groups: [
      { enemyId: 'btr82', count: 3, interval: 2.5, startDelay: 0.3 },
      { enemyId: 'sniper_team', count: 3, interval: 2.0, startDelay: 1.2 },
      { enemyId: 'shahed_drone', count: 8, interval: 0.95, startDelay: 1.5, airCorridorIndex: 0 },
      { enemyId: 'lancet_drone', count: 4, interval: 1.0, startDelay: 4.5, airCorridorIndex: 1 },
    ],
  },
  {
    waveNumber: 5,
    title: 'Shielded Mechanized Push',
    clearBonus: 120,
    groups: [
      { enemyId: 'shield_apc', count: 2, interval: 3.4, startDelay: 0.4 },
      { enemyId: 'bmp3', count: 3, interval: 2.4, startDelay: 1.2 },
      { enemyId: 'flamethrower_troop', count: 6, interval: 0.85, startDelay: 2.2 },
      { enemyId: 'shahed_drone', count: 8, interval: 0.8, startDelay: 4.0, airCorridorIndex: 1 },
    ],
  },
  {
    waveNumber: 6,
    title: 'Heavy Armor & Demo Rush',
    clearBonus: 140,
    groups: [
      { enemyId: 't90m', count: 4, interval: 2.8, startDelay: 0.4 },
      { enemyId: 'shield_apc', count: 2, interval: 3.2, startDelay: 1.4 },
      { enemyId: 'kamikaze_truck', count: 4, interval: 1.8, startDelay: 2.6 },
      { enemyId: 'sniper_team', count: 4, interval: 1.6, startDelay: 3.5 },
      { enemyId: 'lancet_drone', count: 6, interval: 0.75, startDelay: 4.0, airCorridorIndex: 0 },
    ],
  },
  {
    waveNumber: 7,
    title: 'Alligator Gunships & Lancets',
    clearBonus: 155,
    groups: [
      { enemyId: 'ka52', count: 4, interval: 2.2, startDelay: 0.4, airCorridorIndex: 0 },
      { enemyId: 'lancet_drone', count: 10, interval: 0.65, startDelay: 2.2, airCorridorIndex: 1 },
      { enemyId: 't90m', count: 3, interval: 2.5, startDelay: 2.0 },
    ],
  },
  {
    waveNumber: 8,
    title: 'Stealth UAV & ECM Support',
    clearBonus: 175,
    groups: [
      { enemyId: 'orlan_stealth', count: 6, interval: 1.4, startDelay: 0.4, airCorridorIndex: 0 },
      { enemyId: 'krasukha_ew', count: 2, interval: 3.4, startDelay: 1.0 },
      { enemyId: 't90m', count: 4, interval: 2.2, startDelay: 2.2 },
      { enemyId: 'orlan_stealth', count: 6, interval: 1.4, startDelay: 4.5, airCorridorIndex: 1 },
    ],
  },
  {
    waveNumber: 9,
    title: 'FUTURISTIC: EMP Walkers & Night Bombers',
    clearBonus: 205,
    groups: [
      { enemyId: 'emp_walker', count: 2, interval: 3.4, startDelay: 0.5 },
      { enemyId: 'stealth_bomber', count: 2, interval: 3.5, startDelay: 1.5, airCorridorIndex: 0 },
      { enemyId: 'shield_apc', count: 2, interval: 3.2, startDelay: 2.0 },
      { enemyId: 't90m', count: 4, interval: 2.1, startDelay: 2.5 },
      { enemyId: 'ka52', count: 3, interval: 2.0, startDelay: 3.5, airCorridorIndex: 1 },
    ],
  },
  {
    waveNumber: 10,
    title: 'BOSS: TOS-1A & Volta Tesla Walkers',
    clearBonus: 270,
    groups: [
      { enemyId: 'tos1a', count: 1, interval: 1, startDelay: 0.8 },
      { enemyId: 'tesla_mech', count: 2, interval: 3.6, startDelay: 1.8 },
      { enemyId: 'krasukha_ew', count: 2, interval: 3.6, startDelay: 2.8 },
      { enemyId: 'mi28_havoc', count: 3, interval: 2.4, startDelay: 3.8, airCorridorIndex: 0 },
    ],
  },
  {
    waveNumber: 11,
    title: 'FUTURISTIC: Cryo-EMP Air Raid',
    clearBonus: 245,
    groups: [
      { enemyId: 'cryo_drone', count: 4, interval: 2.3, startDelay: 0.4, airCorridorIndex: 0 },
      { enemyId: 'mi28_havoc', count: 4, interval: 2.1, startDelay: 2.0, airCorridorIndex: 1 },
      { enemyId: 'lancet_drone', count: 14, interval: 0.45, startDelay: 3.0, airCorridorIndex: 0 },
      { enemyId: 'bmp3', count: 6, interval: 1.5, startDelay: 1.5 },
    ],
  },
  {
    waveNumber: 12,
    title: 'Su-25 Strike Wing & Armatas',
    clearBonus: 275,
    groups: [
      { enemyId: 'su25', count: 3, interval: 3.4, startDelay: 0.6, airCorridorIndex: 0 },
      { enemyId: 't14_armata', count: 4, interval: 2.6, startDelay: 1.0 },
      { enemyId: 'cryo_drone', count: 3, interval: 2.4, startDelay: 3.0, airCorridorIndex: 1 },
    ],
  },
  {
    waveNumber: 13,
    title: 'FUTURISTIC: T-99 Rail-Tank Siege',
    clearBonus: 310,
    groups: [
      { enemyId: 'plasma_tank', count: 3, interval: 3.4, startDelay: 0.5 },
      { enemyId: 'emp_walker', count: 3, interval: 3.0, startDelay: 2.0 },
      { enemyId: 'krasukha_ew', count: 3, interval: 3.0, startDelay: 2.5 },
      { enemyId: 'orlan_stealth', count: 10, interval: 0.85, startDelay: 3.5, airCorridorIndex: 0 },
    ],
  },
  {
    waveNumber: 14,
    title: 'Tesla Walkers, Bombers & Cryo Raid',
    clearBonus: 330,
    groups: [
      { enemyId: 'tesla_mech', count: 3, interval: 2.8, startDelay: 0.5 },
      { enemyId: 'stealth_bomber', count: 3, interval: 2.8, startDelay: 1.2, airCorridorIndex: 0 },
      { enemyId: 'cryo_drone', count: 4, interval: 1.8, startDelay: 2.0, airCorridorIndex: 1 },
      { enemyId: 'shield_apc', count: 3, interval: 2.5, startDelay: 1.8 },
      { enemyId: 't14_armata', count: 5, interval: 2.1, startDelay: 2.5 },
    ],
  },
  {
    waveNumber: 15,
    title: 'BOSS: Double Siege & Rail Division',
    clearBonus: 400,
    groups: [
      { enemyId: 'tos1a', count: 2, interval: 5.5, startDelay: 0.5 },
      { enemyId: 'plasma_tank', count: 3, interval: 2.8, startDelay: 2.0 },
      { enemyId: 'su25', count: 3, interval: 2.8, startDelay: 3.0, airCorridorIndex: 0 },
      { enemyId: 'mi28_havoc', count: 5, interval: 1.7, startDelay: 4.5, airCorridorIndex: 1 },
    ],
  },
  {
    waveNumber: 16,
    title: 'AIR BOSS: Valkyrie Dreadnought',
    clearBonus: 440,
    groups: [
      { enemyId: 'goliath_airship', count: 1, interval: 1, startDelay: 0.8, airCorridorIndex: 0 },
      { enemyId: 'cryo_drone', count: 4, interval: 2.0, startDelay: 2.2, airCorridorIndex: 1 },
      { enemyId: 'emp_walker', count: 4, interval: 2.6, startDelay: 1.5 },
      { enemyId: 't14_armata', count: 6, interval: 1.9, startDelay: 3.5 },
    ],
  },
  {
    waveNumber: 17,
    title: 'Red Sky Supremacy',
    clearBonus: 410,
    groups: [
      { enemyId: 'su25', count: 4, interval: 2.4, startDelay: 0.4, airCorridorIndex: 0 },
      { enemyId: 'mi28_havoc', count: 6, interval: 1.5, startDelay: 1.5, airCorridorIndex: 1 },
      { enemyId: 'cryo_drone', count: 5, interval: 1.8, startDelay: 2.0, airCorridorIndex: 2 },
      { enemyId: 'orlan_stealth', count: 12, interval: 0.7, startDelay: 3.2, airCorridorIndex: 0 },
    ],
  },
  {
    waveNumber: 18,
    title: 'Futuristic Steel Onslaught',
    clearBonus: 450,
    groups: [
      { enemyId: 'tos1a', count: 2, interval: 5.0, startDelay: 0.5 },
      { enemyId: 'plasma_tank', count: 5, interval: 2.2, startDelay: 1.8 },
      { enemyId: 'emp_walker', count: 5, interval: 2.3, startDelay: 2.8 },
      { enemyId: 'su25', count: 4, interval: 2.5, startDelay: 4.0, airCorridorIndex: 1 },
    ],
  },
  {
    waveNumber: 19,
    title: 'Ghost Fighter & Dreadnought',
    clearBonus: 500,
    groups: [
      { enemyId: 'su57_felon', count: 2, interval: 4.5, startDelay: 0.8, airCorridorIndex: 0 },
      { enemyId: 'goliath_airship', count: 1, interval: 1, startDelay: 3.5, airCorridorIndex: 1 },
      { enemyId: 'plasma_tank', count: 5, interval: 2.0, startDelay: 1.2 },
      { enemyId: 'krasukha_ew', count: 4, interval: 2.6, startDelay: 2.5 },
    ],
  },
  {
    waveNumber: 20,
    title: 'FINAL BOSS: Armageddon Wave',
    clearBonus: 900,
    groups: [
      { enemyId: 'goliath_airship', count: 2, interval: 7.0, startDelay: 0.8, airCorridorIndex: 0 },
      { enemyId: 'su57_felon', count: 2, interval: 5.0, startDelay: 2.0, airCorridorIndex: 1 },
      { enemyId: 'tos1a', count: 2, interval: 5.5, startDelay: 0.5 },
      { enemyId: 'plasma_tank', count: 6, interval: 1.9, startDelay: 2.2 },
      { enemyId: 'emp_walker', count: 5, interval: 2.1, startDelay: 3.5 },
      { enemyId: 'cryo_drone', count: 6, interval: 1.6, startDelay: 4.8, airCorridorIndex: 2 },
    ],
  },
];
