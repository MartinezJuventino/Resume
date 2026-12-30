// Persistent Tactical Armory: spend earned Credits on permanent perks & operator camo skins!

const ARMORY_KEY = 'math_squad_3d_armory_v1';

export const ARMORY_UPGRADES = [
  {
    id: 'startSquad',
    name: 'Squad Reinforcements',
    desc: '+1 starting operator each run',
    maxLevel: 4,
    baseCost: 120,
    costStep: 140
  },
  {
    id: 'damage',
    name: 'Hollow-Point Rounds',
    desc: '+15% base bullet damage',
    maxLevel: 4,
    baseCost: 140,
    costStep: 160
  },
  {
    id: 'crit',
    name: 'Holographic Optics',
    desc: '+10% chance for 2× Critical hits',
    maxLevel: 4,
    baseCost: 130,
    costStep: 150
  },
  {
    id: 'airstrike',
    name: 'Air Support Comms',
    desc: '+25% faster Airstrike charge & higher jump',
    maxLevel: 3,
    baseCost: 160,
    costStep: 180
  }
];

export const OPERATOR_SKINS = [
  { id: 'navy', name: 'NATO Navy', cost: 0, swatch: '#2a3a4c' },
  { id: 'woodland', name: 'Woodland Ops', cost: 180, swatch: '#3f4f33' },
  { id: 'desert', name: 'Desert Delta', cost: 260, swatch: '#9c8566' },
  { id: 'ghost', name: 'Shadow Ghost', cost: 420, swatch: '#1e2228' }
];

function defaultState() {
  return {
    credits: 0,
    levels: {
      startSquad: 0,
      damage: 0,
      crit: 0,
      airstrike: 0
    },
    unlockedSkins: ['navy'],
    equippedSkin: 'navy'
  };
}

export function loadArmory() {
  try {
    const raw = localStorage.getItem(ARMORY_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    return {
      credits: Math.max(0, Number(parsed.credits) || 0),
      levels: { ...base.levels, ...(parsed.levels || {}) },
      unlockedSkins: Array.isArray(parsed.unlockedSkins) ? parsed.unlockedSkins : ['navy'],
      equippedSkin: parsed.equippedSkin || 'navy'
    };
  } catch {
    return defaultState();
  }
}

export function saveArmory(state) {
  try {
    localStorage.setItem(ARMORY_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function addCredits(amount) {
  const s = loadArmory();
  s.credits += Math.max(0, Math.round(amount));
  saveArmory(s);
  return s;
}

export function getUpgradeCost(upgradeDef, currentLevel) {
  return upgradeDef.baseCost + currentLevel * upgradeDef.costStep;
}

export function purchaseUpgrade(upgradeId) {
  const def = ARMORY_UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return null;
  const s = loadArmory();
  const lvl = s.levels[upgradeId] || 0;
  if (lvl >= def.maxLevel) return null;
  const cost = getUpgradeCost(def, lvl);
  if (s.credits < cost) return null;
  s.credits -= cost;
  s.levels[upgradeId] = lvl + 1;
  saveArmory(s);
  return s;
}

export function selectOrBuySkin(skinId) {
  const skin = OPERATOR_SKINS.find((sk) => sk.id === skinId);
  if (!skin) return null;
  const s = loadArmory();
  if (s.unlockedSkins.includes(skinId)) {
    s.equippedSkin = skinId;
    saveArmory(s);
    return s;
  }
  if (s.credits < skin.cost) return null;
  s.credits -= skin.cost;
  s.unlockedSkins.push(skinId);
  s.equippedSkin = skinId;
  saveArmory(s);
  return s;
}

export function getArmoryBonuses() {
  const s = loadArmory();
  return {
    startSquadBonus: s.levels.startSquad || 0,
    baseDamageMul: 1 + (s.levels.damage || 0) * 0.15,
    critChance: (s.levels.crit || 0) * 0.1,
    airstrikeChargeMul: 1 + (s.levels.airstrike || 0) * 0.25,
    jumpBonus: (s.levels.airstrike || 0) * 0.65,
    equippedSkin: s.equippedSkin || 'navy',
    credits: s.credits
  };
}
