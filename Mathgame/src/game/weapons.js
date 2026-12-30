// Weapon tiers with distinct stats, visual projectiles, and 3D weapon styles

export const WEAPON_TIERS = [
  {
    id: 'rifle',
    name: 'Assault Rifle',
    shortName: 'RIFLE',
    level: 1,
    fireRate: 2.8,        // shots per second per soldier
    damage: 1.0,
    pellets: 1,
    spread: 0.02,
    bulletSpeed: 56,
    bulletColor: 0xffe14d,
    bulletGlow: 0xffaa00,
    bulletScale: [0.11, 0.11, 0.62],
    badgeColor: '#3b82f6'
  },
  {
    id: 'smg',
    name: 'Twin Rapid SMG',
    shortName: 'RAPID SMG',
    level: 2,
    fireRate: 4.8,
    damage: 0.95,
    pellets: 1,
    spread: 0.045,
    bulletSpeed: 64,
    bulletColor: 0x38f2ff,
    bulletGlow: 0x00b4ff,
    bulletScale: [0.1, 0.1, 0.56],
    badgeColor: '#06b6d4'
  },
  {
    id: 'shotgun',
    name: 'Spread Shotgun',
    shortName: 'SHOTGUN',
    level: 3,
    fireRate: 2.3,
    damage: 1.05,
    pellets: 3,
    spread: 0.16,
    bulletSpeed: 54,
    bulletColor: 0xff8c2b,
    bulletGlow: 0xff4d00,
    bulletScale: [0.13, 0.13, 0.44],
    badgeColor: '#f97316'
  },
  {
    id: 'plasma',
    name: 'Plasma Rifle',
    shortName: 'PLASMA',
    level: 4,
    fireRate: 3.6,
    damage: 1.9,
    pellets: 1,
    spread: 0.025,
    bulletSpeed: 68,
    bulletColor: 0xf065ff,
    bulletGlow: 0xa855f7,
    bulletScale: [0.18, 0.18, 0.72],
    badgeColor: '#a855f7'
  },
  {
    id: 'minigun',
    name: 'Hyper Minigun',
    shortName: 'MINIGUN',
    level: 5,
    fireRate: 6.4,
    damage: 1.45,
    pellets: 2,
    spread: 0.08,
    bulletSpeed: 74,
    bulletColor: 0xffe66d,
    bulletGlow: 0xff6b00,
    bulletScale: [0.13, 0.13, 0.78],
    badgeColor: '#eab308'
  }
];

export function getWeaponByLevel(level) {
  const idx = Math.max(0, Math.min(WEAPON_TIERS.length - 1, level - 1));
  return WEAPON_TIERS[idx];
}
