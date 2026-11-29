export type TileType = 'terrain' | 'road' | 'build_zone' | 'spawn' | 'hq';

export type MapBiome = 'steppe' | 'winter' | 'desert' | 'urban';

export type TargetDomain = 'ground' | 'air' | 'both' | 'support';

export type TargetingMode = 'first' | 'strong' | 'close' | 'last';

export type TowerId =
  | 'mg_nest'
  | 'anti_tank'
  | 'artillery'
  | 'abrams_turret'
  | 'switchblade'
  | 'sam_launcher'
  | 'helios_laser'
  | 'ciws'
  | 'laser_turret'
  | 'reaper_pad'
  | 'ew_radar'
  | 'supply_depot';

export type EnemyId =
  | 'infantry'
  | 'flamethrower_troop'
  | 'sniper_team'
  | 'tigr'
  | 'kamikaze_truck'
  | 'btr82'
  | 'bmp3'
  | 'shield_apc'
  | 'krasukha_ew'
  | 't90m'
  | 't14_armata'
  | 'emp_walker'
  | 'tesla_mech'
  | 'plasma_tank'
  | 'tos1a'
  | 'shahed_drone'
  | 'lancet_drone'
  | 'orlan_stealth'
  | 'ka52'
  | 'mi28_havoc'
  | 'cryo_drone'
  | 'stealth_bomber'
  | 'su25'
  | 'su57_felon'
  | 'goliath_airship';

export type EnemyTrait =
  | 'armored'
  | 'airborne'
  | 'stealth'
  | 'transport'
  | 'boss'
  | 'healer'
  | 'emp_aura'
  | 'shield_aura'
  | 'explosive'
  | 'chain_lightning';

export type EnemyWeaponKind = 'none' | 'gun' | 'missile' | 'rail' | 'emp_missile' | 'flame' | 'sniper' | 'bomb' | 'tesla';

export type ProjectileKind = 'bullet' | 'missile' | 'shell' | 'flak' | 'laser';

export type WeatherType = 'rain' | 'clear' | 'snow' | 'sandstorm';

export type ActiveStrikeId = 'wh_gun' | 'tomahawk' | 'a10_strafe' | 'b2_carpet' | 'orbital_laser' | 'nuke';

export type KimMood = 'smug' | 'excited' | 'angry' | 'panicked';

export interface ActiveStrikeConfig {
  id: ActiveStrikeId;
  name: string;
  shortName: string;
  hotkey: string;
  cooldown: number; // global cooldown seconds triggered on use (0 for WH Roof Gun)
  baseDamage: number;
  waveScaling: number;
  blastRadiusTiles: number;
  accentColor: string;
  waveLocked?: boolean;
  alwaysReady?: boolean;
  description: string;
}

export interface WhiteHouseBullet {
  uid: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  damage: number;
  armorPierce: number;
  life: number;
  maxLife: number;
  trail: Vec2[];
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface GridCoord {
  col: number;
  row: number;
}

export interface TowerTierConfig {
  tier: number;
  name: string;
  upgradeCost: number;
  damage: number;
  range: number; // in tile units
  fireRate: number; // shots per second (0 for support)
  armorPierce: number; // 0..1
  splashRadius: number; // tile units
  detectsStealth: boolean;
  slowFactor: number;
  buffFireRate: number;
  buffRange: number;
  waveIncome?: number;
  hqRepair?: number;
  towerRepairRate?: number;
  projectileSpeed: number;
  description: string;
}

export interface TowerConfig {
  id: TowerId;
  shortName: string;
  roleLabel: string;
  cost: number;
  baseMaxHp: number;
  domain: TargetDomain;
  projectileKind: ProjectileKind;
  projectileColor: string;
  trailColor: string;
  accentColor: string;
  summary: string;
  tiers: [TowerTierConfig, TowerTierConfig, TowerTierConfig, TowerTierConfig];
}

export interface EnemyConfig {
  id: EnemyId;
  name: string;
  shortName: string;
  domain: 'ground' | 'air';
  maxHp: number;
  armor: number;
  speed: number; // tiles per second (reflects weapon loadout weight!)
  bounty: number;
  hqDamage: number;
  radius: number;
  traits: EnemyTrait[];
  weaponKind: EnemyWeaponKind;
  attackDamage: number;
  attackRange: number;
  attackCooldown: number;
  towerSlowDuration?: number; // seconds enemy hits slow tower fire rate
  spawnOnDeath?: {
    enemyId: EnemyId;
    count: number;
  };
  color: string;
  accentColor: string;
}

export interface WaveGroup {
  enemyId: EnemyId;
  count: number;
  interval: number;
  startDelay: number;
  airCorridorIndex?: number;
}

export interface WaveConfig {
  waveNumber: number;
  title: string;
  clearBonus: number;
  groups: WaveGroup[];
}

export interface MapObstacle {
  col: number;
  row: number;
  kind: 'forest' | 'crater' | 'ruins' | 'water';
}

export interface MapConfig {
  id: string;
  name: string;
  sector: string;
  difficulty: 'Standard' | 'Hard' | 'Extreme';
  biome: MapBiome;
  defaultWeather: WeatherType;
  description: string;
  cols: number;
  rows: number;
  tileSize: number;
  roadWaypoints: GridCoord[];
  airCorridors: Vec2[][];
  obstacles: MapObstacle[];
}

export interface PlacedTower {
  uid: string;
  towerId: TowerId;
  col: number;
  row: number;
  x: number;
  y: number;
  tier: number;
  totalSpent: number;
  targetingMode: TargetingMode;
  angle: number;
  cooldown: number;
  recoil: number;
  muzzleFlash: number;
  spinPhase: number;
  chargeGlow: number;
  hp: number;
  maxHp: number;
  repairTimer: number;
  maxRepairTime: number;
  damageFlash: number;
  empSlowTimer: number; // > 0 means slowed 45% by futuristic EMP / Cryo enemy!
  kills: number;
  damageDealt: number;
  buffedFireRateMult: number;
  buffedRangeMult: number;
  buffedStealthDetect: boolean;
}

export interface ActiveEnemy {
  uid: string;
  enemyId: EnemyId;
  domain: 'ground' | 'air';
  x: number;
  y: number;
  angle: number;
  turretAngle: number;
  muzzleFlash: number;
  hp: number;
  maxHp: number;
  armor: number;
  baseSpeed: number;
  slowFactor: number;
  slowTimer: number;
  revealedTimer: number;
  attackTimer: number;
  waypointIndex: number;
  pathProgress: number;
  pathPoints: Vec2[];
  hitFlash: number;
  rotorPhase: number;
  alive: boolean;
  isWaveBoss?: boolean;
  bossTitle?: string;
  bossAbilityKind?: 'emp_pulse' | 'armor_shield' | 'missile_barrage';
  bossAbilityTimer?: number;
  bossShieldTimer?: number;
  bossDamageMult?: number;
}

export interface BossDeathEffect {
  x: number;
  y: number;
  isAir: boolean;
  age: number;
  duration: number;
  color: string;
}

export interface Projectile {
  uid: string;
  kind: ProjectileKind;
  sourceTowerUid: string;
  x: number;
  y: number;
  startX: number;
  startY: number;
  totalDist: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  turnRate: number;
  damage: number;
  armorPierce: number;
  splashRadius: number;
  color: string;
  trailColor: string;
  targetUid: string | null;
  targetX: number;
  targetY: number;
  domain: TargetDomain;
  homing: boolean;
  alive: boolean;
  trailTimer: number;
  age: number;
  trail: Vec2[];
}

export interface EnemyProjectile {
  uid: string;
  weaponKind: EnemyWeaponKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  targetTowerUid: string;
  targetX: number;
  targetY: number;
  damage: number;
  towerSlowDuration: number;
  color: string;
  trail: Vec2[];
  alive: boolean;
}

export interface LaserBeamEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  coreColor: string;
  width: number;
  life: number;
  maxLife: number;
}

export interface ExplosionGlow {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface WhiteHouseMissile {
  uid: string;
  isNuke: boolean;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  lift: number;
  angle: number;
  progress: number;
  duration: number;
  blastRadius: number;
  damage: number;
  trail: { x: number; y: number; lift: number }[];
  smokeTimer: number;
}

export interface RadiationZone {
  uid: string;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  dps: number;
}

export interface MushroomCloud {
  x: number;
  y: number;
  age: number;
  duration: number;
  scale: number;
}

export interface ActiveStrikeInstance {
  uid: string;
  strikeId: 'a10_strafe' | 'b2_carpet' | 'orbital_laser';
  targetX: number;
  targetY: number;
  progress: number;
  duration: number;
  damage: number;
  blastRadius: number;
  triggeredSteps: number;
  planeX: number;
  planeY: number;
  angle: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'spark' | 'smoke' | 'ring' | 'debris' | 'casing' | 'fire';
  rotation?: number;
}

export interface ScorchMark {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export type GameStatus = 'playing' | 'victory' | 'defeat';

export interface GameHUDState {
  mapId: string;
  mapName: string;
  mapSector: string;
  hqHealth: number;
  maxHqHealth: number;
  funds: number;
  wave: number;
  totalWaves: number;
  waveActive: boolean;
  speed: 1 | 2;
  paused: boolean;
  status: GameStatus;
  kills: number;
  activeEnemiesCount: number;
  towers: PlacedTower[];
  selectedTowerUid: string | null;
  bestWave: number;
  weather: WeatherType;
  selectedStrike: ActiveStrikeId;
  globalStrikeCooldown: number;
  globalStrikeMaxCooldown: number;
  nukeUsedThisWave: boolean;
  kimMood: KimMood;
  kimLine: string;
  kimEventId: number;
}

export type SoundEvent =
  | 'mg_fire'
  | 'missile_launch'
  | 'artillery_fire'
  | 'ciws_fire'
  | 'laser_fire'
  | 'explosion'
  | 'hit_armor'
  | 'build'
  | 'upgrade'
  | 'sell'
  | 'hq_hit'
  | 'wave_start'
  | 'wave_clear'
  | 'victory'
  | 'defeat'
  | 'thunder'
  | 'tomahawk_launch'
  | 'tomahawk_boom'
  | 'a10_brrrt'
  | 'orbital_beam'
  | 'nuke_boom'
  | 'tower_down'
  | 'tower_repaired'
  | 'enemy_fire';
