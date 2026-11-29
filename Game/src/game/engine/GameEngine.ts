import { ENEMY_MAP } from '../../data/enemies';
import { buildMapGrid, EASTERN_PLAINS_MAP } from '../../data/maps';
import { ACTIVE_STRIKE_MAP } from '../../data/strikes';
import { TOWER_MAP } from '../../data/towers';
import { WAVES } from '../../data/waves';
import { platformStorage } from '../../platform/storage';
import {
  ActiveEnemy,
  ActiveStrikeId,
  ActiveStrikeInstance,
  BossDeathEffect,
  EnemyId,
  EnemyProjectile,
  ExplosionGlow,
  FloatingText,
  GameHUDState,
  GameStatus,
  KimMood,
  LaserBeamEffect,
  MapConfig,
  MushroomCloud,
  Particle,
  PlacedTower,
  Projectile,
  RadiationZone,
  ScorchMark,
  SoundEvent,
  TargetingMode,
  TileType,
  TowerId,
  Vec2,
  WeatherType,
  WhiteHouseBullet,
  WhiteHouseMissile,
} from '../types';

interface PendingSpawn {
  enemyId: EnemyId;
  spawnTime: number;
  airCorridorIndex: number;
  isWaveBoss?: boolean;
  bossTitle?: string;
  bossAbilityKind?: 'emp_pulse' | 'armor_shield' | 'missile_barrage';
}

const STARTING_FUNDS = 1410;
const STARTING_HQ_HEALTH = 25;
const SELL_REFUND_RATIO = 0.75;
const TOWER_REPAIR_TIME = 11.0;
export const FIXED_DT = 1 / 60;

let uidCounter = 1;
function nextUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${uidCounter}`;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export class GameEngine {
  public map: MapConfig;
  public grid: TileType[][];
  public roadPathPixels: Vec2[];
  public airPathsPixels: Vec2[][];

  public hqHealth = STARTING_HQ_HEALTH;
  public readonly maxHqHealth = STARTING_HQ_HEALTH;
  public funds = STARTING_FUNDS;
  public wave = 0;
  public waveActive = false;
  public speed: 1 | 2 = 1;
  public paused = false;
  public status: GameStatus = 'playing';
  public kills = 0;
  public bestWave = platformStorage.getBestWave();

  public towers: PlacedTower[] = [];
  public enemies: ActiveEnemy[] = [];
  public projectiles: Projectile[] = [];
  public enemyProjectiles: EnemyProjectile[] = [];
  public laserBeams: LaserBeamEffect[] = [];
  public whiteHouseMissiles: WhiteHouseMissile[] = [];
  public whBullets: WhiteHouseBullet[] = [];
  public activeStrikes: ActiveStrikeInstance[] = [];
  public radiationZones: RadiationZone[] = [];
  public mushroomClouds: MushroomCloud[] = [];
  public bossDeaths: BossDeathEffect[] = [];
  public particles: Particle[] = [];
  public scorchMarks: ScorchMark[] = [];
  public explosionGlows: ExplosionGlow[] = [];
  public floatingTexts: FloatingText[] = [];
  public selectedTowerUid: string | null = null;

  // Shared Global White House Strike Cooldown (1 heavy strike at a time; WH Roof Gun is ALWAYS available!)
  public selectedStrike: ActiveStrikeId = 'wh_gun';
  public globalStrikeCooldown = 0;
  public globalStrikeMaxCooldown = 6;
  public nukeUsedThisWave = false;
  public nukeFlash = 0;

  // White House Manual Roof Autocannon State (always ready, physical projectiles require shot-leading!)
  public whGunCooldown = 0;
  public whGunAngle = Math.PI;
  public whGunRecoil = 0;
  public whGunMuzzleFlash = 0;

  // White House Destruction Cinematic State (plays full 3D White House explosion before Defeat modal!)
  public whiteHouseDestroyed = false;
  public whExplosionAge = 0;
  public readonly whExplosionDuration = 2.7;

  public whLaunchFlash = 0;
  public obamaSaluteTimer = 0;
  public obamaSpeech: string | null = null;
  public obamaSpeechTimer = 0;

  // Kim Jong Un Live Battlefield Narrator State
  public kimMood: KimMood = 'smug';
  public kimLine = 'Build your little toys. My armored divisions are rolling out!';
  public kimEventId = 1;
  private kimLineCooldown = 0;

  public weather: WeatherType = 'rain';
  public lightningFlash = 0;
  private lightningCooldown = 6.5;

  public elapsedTime = 0;
  public hqFlash = 0;
  public screenShake = 0;

  private waveElapsed = 0;
  private pendingSpawns: PendingSpawn[] = [];
  private onHUDChange: ((state: GameHUDState) => void) | null = null;
  private onSound: ((event: SoundEvent) => void) | null = null;
  private hudDirty = true;
  private hudThrottle = 0;

  constructor(map: MapConfig = EASTERN_PLAINS_MAP) {
    this.map = map;
    this.weather = map.defaultWeather;
    const built = buildMapGrid(map);
    this.grid = built.grid;
    this.roadPathPixels = built.roadPathPixels;
    this.airPathsPixels = built.airPathsPixels;
  }

  public loadMap(map: MapConfig): void {
    this.map = map;
    this.weather = map.defaultWeather;
    const built = buildMapGrid(map);
    this.grid = built.grid;
    this.roadPathPixels = built.roadPathPixels;
    this.airPathsPixels = built.airPathsPixels;
    this.reset();
  }

  public bindCallbacks(
    onHUDChange: (state: GameHUDState) => void,
    onSound: (event: SoundEvent) => void
  ): void {
    this.onHUDChange = onHUDChange;
    this.onSound = onSound;
    this.emitHUD(true);
  }

  public reset(): void {
    this.hqHealth = STARTING_HQ_HEALTH;
    this.funds = STARTING_FUNDS;
    this.wave = 0;
    this.waveActive = false;
    this.speed = 1;
    this.paused = false;
    this.status = 'playing';
    this.kills = 0;
    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.laserBeams = [];
    this.whiteHouseMissiles = [];
    this.whBullets = [];
    this.activeStrikes = [];
    this.radiationZones = [];
    this.mushroomClouds = [];
    this.bossDeaths = [];
    this.particles = [];
    this.scorchMarks = [];
    this.explosionGlows = [];
    this.floatingTexts = [];
    this.selectedTowerUid = null;
    this.pendingSpawns = [];
    this.waveElapsed = 0;
    this.hqFlash = 0;
    this.screenShake = 0;
    this.lightningFlash = 0;
    this.nukeFlash = 0;
    this.whLaunchFlash = 0;
    this.whGunCooldown = 0;
    this.whGunAngle = Math.PI;
    this.whGunRecoil = 0;
    this.whGunMuzzleFlash = 0;
    this.whiteHouseDestroyed = false;
    this.whExplosionAge = 0;
    this.obamaSaluteTimer = 0;
    this.obamaSpeech = null;
    this.obamaSpeechTimer = 0;
    this.globalStrikeCooldown = 0;
    this.globalStrikeMaxCooldown = 6;
    this.nukeUsedThisWave = false;
    this.kimMood = 'smug';
    this.kimLine = `Welcome to ${this.map.name}! Your puny defenses will crumble!`;
    this.kimEventId += 1;
    this.kimLineCooldown = 0;
    this.emitHUD(true);
  }

  public getHUDState(): GameHUDState {
    return {
      mapId: this.map.id,
      mapName: this.map.name,
      mapSector: this.map.sector,
      hqHealth: this.hqHealth,
      maxHqHealth: this.maxHqHealth,
      funds: this.funds,
      wave: this.wave,
      totalWaves: WAVES.length,
      waveActive: this.waveActive,
      speed: this.speed,
      paused: this.paused,
      status: this.status,
      kills: this.kills,
      activeEnemiesCount: this.enemies.length + this.pendingSpawns.length,
      towers: this.towers.map((t) => ({ ...t })),
      selectedTowerUid: this.selectedTowerUid,
      bestWave: this.bestWave,
      weather: this.weather,
      selectedStrike: this.selectedStrike,
      globalStrikeCooldown: this.globalStrikeCooldown,
      globalStrikeMaxCooldown: this.globalStrikeMaxCooldown,
      nukeUsedThisWave: this.nukeUsedThisWave,
      kimMood: this.kimMood,
      kimLine: this.kimLine,
      kimEventId: this.kimEventId,
    };
  }

  public selectStrike(strikeId: ActiveStrikeId): void {
    this.selectedStrike = strikeId;
    this.emitHUD(true);
  }

  public cycleWeather(): void {
    const order: WeatherType[] = ['rain', 'clear', 'snow', 'sandstorm'];
    const idx = order.indexOf(this.weather);
    this.weather = order[(idx + 1) % order.length];
    this.lightningFlash = 0;
    this.emitHUD(true);
  }

  private emitHUD(force = false): void {
    if (!this.onHUDChange) return;
    if (force || this.hudDirty) {
      this.hudDirty = false;
      this.onHUDChange(this.getHUDState());
    }
  }

  private playSound(event: SoundEvent): void {
    this.onSound?.(event);
  }

  private setObamaCallout(text: string): void {
    this.obamaSpeech = text;
    this.obamaSpeechTimer = 2.3;
    this.obamaSaluteTimer = 2.1;
  }

  private setKimReaction(mood: KimMood, line: string, priority = false): void {
    if (!priority && this.kimLineCooldown > 0) return;
    this.kimMood = mood;
    this.kimLine = line;
    this.kimEventId += 1;
    this.kimLineCooldown = priority ? 2.6 : 4.2;
    this.hudDirty = true;
  }

  public canPlaceTower(col: number, row: number): boolean {
    if (col < 0 || col >= this.map.cols || row < 0 || row >= this.map.rows) return false;
    if (this.grid[row][col] !== 'build_zone') return false;
    return !this.towers.some((t) => t.col === col && t.row === row);
  }

  public getTowerAt(col: number, row: number): PlacedTower | undefined {
    return this.towers.find((t) => t.col === col && t.row === row);
  }

  public selectTower(uid: string | null): void {
    this.selectedTowerUid = uid;
    this.emitHUD(true);
  }

  public placeTower(towerId: TowerId, col: number, row: number): PlacedTower | null {
    if (this.status !== 'playing') return null;
    const cfg = TOWER_MAP[towerId];
    if (!cfg) return null;
    if (this.funds < cfg.cost) return null;
    if (!this.canPlaceTower(col, row)) return null;

    this.funds -= cfg.cost;
    const ts = this.map.tileSize;
    const tower: PlacedTower = {
      uid: nextUid('twr'),
      towerId,
      col,
      row,
      x: col * ts + ts / 2,
      y: row * ts + ts / 2,
      tier: 1,
      totalSpent: cfg.cost,
      targetingMode:
        towerId === 'anti_tank' || towerId === 'abrams_turret' || towerId === 'helios_laser'
          ? 'strong'
          : 'first',
      angle: -Math.PI / 2,
      cooldown: 0,
      recoil: 0,
      muzzleFlash: 0,
      spinPhase: 0,
      chargeGlow: 0,
      hp: cfg.baseMaxHp,
      maxHp: cfg.baseMaxHp,
      repairTimer: 0,
      maxRepairTime: TOWER_REPAIR_TIME,
      damageFlash: 0,
      empSlowTimer: 0,
      kills: 0,
      damageDealt: 0,
      buffedFireRateMult: 1,
      buffedRangeMult: 1,
      buffedStealthDetect: false,
    };

    this.towers.push(tower);
    this.selectedTowerUid = tower.uid;
    this.spawnRing(tower.x, tower.y, ts * 0.78, '#4ade80', 0.25);
    this.playSound('build');
    this.recomputeTowerBuffs();
    this.emitHUD(true);
    return tower;
  }

  public upgradeTower(uid: string): boolean {
    if (this.status !== 'playing') return false;
    const tower = this.towers.find((t) => t.uid === uid);
    if (!tower || tower.tier >= 4) return false;

    const cfg = TOWER_MAP[tower.towerId];
    const nextTier = cfg.tiers[tower.tier];
    if (!nextTier || this.funds < nextTier.upgradeCost) return false;

    this.funds -= nextTier.upgradeCost;
    tower.tier += 1;
    tower.totalSpent += nextTier.upgradeCost;
    tower.maxHp = Math.round(cfg.baseMaxHp * (1 + (tower.tier - 1) * 0.42));
    tower.hp = tower.maxHp;
    tower.repairTimer = 0;

    this.spawnRing(tower.x, tower.y, this.map.tileSize * 0.95, '#fbbf24', 0.32);
    this.spawnFloatingText(tower.x, tower.y - 20, `TIER ${tower.tier}`, '#fde047');
    this.playSound('upgrade');
    this.recomputeTowerBuffs();
    this.emitHUD(true);
    return true;
  }

  public sellTower(uid: string): boolean {
    if (this.status !== 'playing') return false;
    const idx = this.towers.findIndex((t) => t.uid === uid);
    if (idx === -1) return false;

    const tower = this.towers[idx];
    const refund = Math.round(tower.totalSpent * SELL_REFUND_RATIO);
    this.funds += refund;
    this.towers.splice(idx, 1);

    if (this.selectedTowerUid === uid) this.selectedTowerUid = null;

    this.spawnFloatingText(tower.x, tower.y - 12, `+$${refund}`, '#86efac');
    this.spawnRing(tower.x, tower.y, this.map.tileSize * 0.7, '#94a3b8', 0.22);
    this.playSound('sell');
    this.recomputeTowerBuffs();
    this.emitHUD(true);
    return true;
  }

  public getRepairCost(tower: PlacedTower): number {
    return Math.round(TOWER_MAP[tower.towerId].cost * 0.5);
  }

  public repairTowerNow(uid: string): boolean {
    if (this.status !== 'playing') return false;
    const tower = this.towers.find((t) => t.uid === uid);
    if (!tower) return false;
    if (tower.repairTimer <= 0 && tower.hp >= tower.maxHp) return false;

    const cost = this.getRepairCost(tower);
    if (this.funds < cost) {
      this.spawnFloatingText(tower.x, tower.y - 16, `NEED $${cost}`, '#f87171');
      return false;
    }

    this.funds -= cost;
    tower.hp = tower.maxHp;
    tower.repairTimer = 0;
    tower.empSlowTimer = 0;
    tower.damageFlash = 0;

    const ts = this.map.tileSize;
    this.spawnRing(tower.x, tower.y, ts * 0.88, '#4ade80', 0.34);
    this.spawnRing(tower.x, tower.y, ts * 0.55, '#fde047', 0.24);
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12 + Math.random() * 0.3;
      const spd = 30 + Math.random() * 48;
      this.particles.push({
        x: tower.x,
        y: tower.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.32 + Math.random() * 0.16,
        maxLife: 0.48,
        size: 2.5 + Math.random() * 1.8,
        color: i % 2 === 0 ? '#4ade80' : '#fde047',
        kind: 'spark',
      });
    }
    this.spawnFloatingText(tower.x, tower.y - 18, `REPAIRED -$${cost}`, '#4ade80');
    this.playSound('tower_repaired');
    this.recomputeTowerBuffs();
    this.emitHUD(true);
    return true;
  }

  public setTargetingMode(uid: string, mode: TargetingMode): void {
    const tower = this.towers.find((t) => t.uid === uid);
    if (!tower) return;
    tower.targetingMode = mode;
    this.emitHUD(true);
  }

  public toggleSpeed(): void {
    this.speed = this.speed === 1 ? 2 : 1;
    this.emitHUD(true);
  }

  public togglePause(): void {
    if (this.status !== 'playing') return;
    this.paused = !this.paused;
    this.emitHUD(true);
  }

  public startNextWave(): boolean {
    if (this.status !== 'playing' || this.waveActive) return false;
    if (this.wave >= WAVES.length) return false;

    this.wave += 1;
    const waveCfg = WAVES[this.wave - 1];
    this.waveActive = true;
    this.waveElapsed = 0;
    this.pendingSpawns = [];

    // Reset wave-locked nuke & strike cooldowns at fresh wave launch
    this.nukeUsedThisWave = false;
    this.globalStrikeCooldown = 0;

    let maxSpawnTime = 0;
    for (const group of waveCfg.groups) {
      for (let i = 0; i < group.count; i++) {
        const st = group.startDelay + i * group.interval;
        if (st > maxSpawnTime) maxSpawnTime = st;
        this.pendingSpawns.push({
          enemyId: group.enemyId,
          spawnTime: st,
          airCorridorIndex: group.airCorridorIndex ?? i % this.airPathsPixels.length,
        });
      }
    }

    // Append a powerful, escalating Wave Boss as the FINAL enemy of every wave!
    const bossSpec = this.getWaveBossSpec(this.wave);
    this.pendingSpawns.push({
      enemyId: bossSpec.enemyId,
      spawnTime: maxSpawnTime + 2.4,
      airCorridorIndex: 0,
      isWaveBoss: true,
      bossTitle: bossSpec.title,
      bossAbilityKind: bossSpec.ability,
    });

    this.pendingSpawns.sort((a, b) => a.spawnTime - b.spawnTime);

    this.setObamaCallout(`WAVE ${this.wave} — HOLD!`);

    // Expressive Kim wave-start banter!
    const hasFuturistic = waveCfg.groups.some((g) =>
      ['emp_walker', 'plasma_tank', 'cryo_drone', 'goliath_airship'].includes(g.enemyId)
    );
    const hasBoss = waveCfg.groups.some((g) => ENEMY_MAP[g.enemyId].traits.includes('boss'));

    if (hasBoss) {
      this.setKimReaction(
        'excited',
        `BEHOLD WAVE ${this.wave}: ${waveCfg.title}! Say goodbye to your White House!`,
        true
      );
    } else if (hasFuturistic) {
      this.setKimReaction(
        'excited',
        `Unleashing futuristic EMP & Rail weaponry! Watch your turrets freeze!`,
        true
      );
    } else {
      this.setKimReaction(
        'smug',
        pickRandom([
          `Wave ${this.wave} advancing! Your hybrid guns won't scratch my armor!`,
          `Send in ${waveCfg.title}! Let's see how long those turrets survive!`,
          `Forward comrades! Flatten their little concrete pads!`,
        ]),
        true
      );
    }

    this.playSound('wave_start');
    this.emitHUD(true);
    return true;
  }

  /**
   * Fires a rapid manual ballistic projectile from the White House roof autocannon!
   * ALWAYS available during waves (zero global cooldown, not locked by Nuke).
   * Non-homing physical projectile: player must lead shots ahead of distant moving targets!
   */
  public fireWhiteHouseGun(targetX: number, targetY: number): boolean {
    if (this.status !== 'playing' || !this.waveActive || this.paused || this.whiteHouseDestroyed) return false;
    if (this.whGunCooldown > 0) return false;

    const ts = this.map.tileSize;
    const hqWp = this.map.roadWaypoints[this.map.roadWaypoints.length - 1];
    const startX = hqWp.col * ts + ts * 0.2;
    const startY = hqWp.row * ts + ts * 0.5;
    const ang = Math.atan2(targetY - startY, targetX - startX);

    this.whGunAngle = ang;
    this.whGunCooldown = 0.17;
    this.whGunRecoil = 1.0;
    this.whGunMuzzleFlash = 1.0;

    // Deliberate ballistic travel speed (~8.1 tiles/sec) so distant moving enemies require real shot-leading!
    const bulletSpeed = 390;
    const cfg = ACTIVE_STRIKE_MAP.wh_gun;
    const dmg = Math.round(cfg.baseDamage + this.wave * cfg.waveScaling);

    this.whBullets.push({
      uid: nextUid('whb'),
      x: startX + Math.cos(ang) * 20,
      y: startY + Math.sin(ang) * 20,
      vx: Math.cos(ang) * bulletSpeed,
      vy: Math.sin(ang) * bulletSpeed,
      angle: ang,
      damage: dmg,
      armorPierce: 0.35,
      life: 3.4,
      maxLife: 3.4,
      trail: [{ x: startX + Math.cos(ang) * 14, y: startY + Math.sin(ang) * 14 }],
    });

    this.playSound('mg_fire');
    return true;
  }

  /**
   * Triggers the selected Presidential Strike — ONE heavy strike at a time on a shared global cooldown!
   * WH Roof Gun (`wh_gun`) is ALWAYS ready and fires physical projectiles directly toward cursor.
   * Tactical Nuke locks the heavy WH strike system for the rest of the current wave.
   */
  public triggerSelectedStrike(targetX: number, targetY: number): boolean {
    if (this.status !== 'playing' || !this.waveActive || this.paused || this.whiteHouseDestroyed) return false;

    if (this.selectedStrike === 'wh_gun') {
      return this.fireWhiteHouseGun(targetX, targetY);
    }

    if (this.nukeUsedThisWave) {
      this.spawnFloatingText(targetX, targetY - 10, 'NUKE LOCKED UNTIL NEXT WAVE', '#bef264');
      return false;
    }

    if (this.globalStrikeCooldown > 0) {
      this.spawnFloatingText(
        targetX,
        targetY - 10,
        `WH STRIKES REARMING ${this.globalStrikeCooldown.toFixed(1)}s`,
        '#fca5a5'
      );
      return false;
    }

    const strikeId = this.selectedStrike;
    const cfg = ACTIVE_STRIKE_MAP[strikeId];
    const ts = this.map.tileSize;
    const damage = cfg.baseDamage + this.wave * cfg.waveScaling;
    const blastRadius = cfg.blastRadiusTiles * ts;

    if (strikeId === 'nuke') {
      this.nukeUsedThisWave = true;
      this.globalStrikeCooldown = 999;
      this.globalStrikeMaxCooldown = 999;

      const hqWp = this.map.roadWaypoints[this.map.roadWaypoints.length - 1];
      const startX = hqWp.col * ts + ts * 0.5;
      const startY = hqWp.row * ts + ts * 0.2;
      const dist = Math.max(50, Math.hypot(targetX - startX, targetY - startY));
      const duration = Math.min(1.85, Math.max(0.9, dist / 460));

      this.whiteHouseMissiles.push({
        uid: nextUid('nuke'),
        isNuke: true,
        startX,
        startY,
        targetX,
        targetY,
        x: startX,
        y: startY,
        lift: 0,
        angle: Math.atan2(targetY - startY, targetX - startX),
        progress: 0,
        duration,
        blastRadius,
        damage,
        trail: [{ x: startX, y: startY, lift: 0 }],
        smokeTimer: 0,
      });

      this.whLaunchFlash = 1.4;
      this.screenShake = Math.max(this.screenShake, 8);
      this.setObamaCallout('NUCLEAR LAUNCH!');
      this.setKimReaction('panicked', 'WAIT—IS THAT A NUKE?! EVACUATE THE BUNKER RIGHT NOW!!', true);
      this.playSound('tomahawk_launch');
      this.emitHUD(true);
      return true;
    }

    // Set shared global cooldown for all strikes!
    this.globalStrikeCooldown = cfg.cooldown;
    this.globalStrikeMaxCooldown = cfg.cooldown;

    if (strikeId === 'tomahawk') {
      const hqWp = this.map.roadWaypoints[this.map.roadWaypoints.length - 1];
      const startX = hqWp.col * ts + ts * 0.5;
      const startY = hqWp.row * ts + ts * 0.25;
      const dist = Math.max(40, Math.hypot(targetX - startX, targetY - startY));
      const duration = Math.min(1.5, Math.max(0.6, dist / 620));

      this.whiteHouseMissiles.push({
        uid: nextUid('whm'),
        isNuke: false,
        startX,
        startY,
        targetX,
        targetY,
        x: startX,
        y: startY,
        lift: 0,
        angle: Math.atan2(targetY - startY, targetX - startX),
        progress: 0,
        duration,
        blastRadius,
        damage,
        trail: [{ x: startX, y: startY, lift: 0 }],
        smokeTimer: 0,
      });

      this.whLaunchFlash = 1;
      this.screenShake = Math.max(this.screenShake, 4.5);
      this.spawnRing(startX, startY, 32, '#fde047', 0.34);
      this.setObamaCallout('TOMAHAWK AWAY!');
      this.setKimReaction('angry', 'HEY! Stop shooting missiles from the White House lawn!!', true);
      this.playSound('tomahawk_launch');
    } else if (strikeId === 'a10_strafe') {
      this.activeStrikes.push({
        uid: nextUid('str'),
        strikeId: 'a10_strafe',
        targetX,
        targetY,
        progress: 0,
        duration: 1.35,
        damage,
        blastRadius,
        triggeredSteps: 0,
        planeX: -90,
        planeY: targetY - 120,
        angle: 0.22,
      });
      this.setObamaCallout('A-10 BRRRT RUN!');
      this.setKimReaction('angry', 'UGH! I HATE THAT BRRRT PLANE! SHOOT IT OUT OF THE SKY!', true);
      this.playSound('a10_brrrt');
    } else if (strikeId === 'b2_carpet') {
      this.activeStrikes.push({
        uid: nextUid('str'),
        strikeId: 'b2_carpet',
        targetX,
        targetY,
        progress: 0,
        duration: 1.85,
        damage,
        blastRadius,
        triggeredSteps: 0,
        planeX: -110,
        planeY: targetY,
        angle: 0,
      });
      this.setObamaCallout('B-2 PAYLOAD INBOUND!');
      this.setKimReaction('panicked', 'A STEALTH B-2 BOMBER?! WHERE IS MY AIR DEFENSE?!', true);
      this.playSound('tomahawk_launch');
    } else {
      this.activeStrikes.push({
        uid: nextUid('str'),
        strikeId: 'orbital_laser',
        targetX,
        targetY,
        progress: 0,
        duration: 1.55,
        damage,
        blastRadius,
        triggeredSteps: 0,
        planeX: targetX,
        planeY: 0,
        angle: Math.PI / 2,
      });
      this.setObamaCallout('ORBITAL BEAM LOCK!');
      this.setKimReaction('panicked', 'SPACE LASERS?! THAT IS COMPLETELY UNFAIR!!', true);
      this.playSound('orbital_beam');
    }

    this.emitHUD(true);
    return true;
  }

  public step(dt: number): void {
    if (this.paused || this.status !== 'playing') return;

    this.elapsedTime += dt;
    this.hqFlash = Math.max(0, this.hqFlash - dt * 2.5);
    this.whLaunchFlash = Math.max(0, this.whLaunchFlash - dt * 3.0);
    this.whGunCooldown = Math.max(0, this.whGunCooldown - dt);
    this.whGunRecoil = Math.max(0, this.whGunRecoil - dt * 8.0);
    this.whGunMuzzleFlash = Math.max(0, this.whGunMuzzleFlash - dt * 16);
    this.nukeFlash = Math.max(0, this.nukeFlash - dt * 1.45);
    this.screenShake = Math.max(0, this.screenShake - dt * 14);
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    this.obamaSaluteTimer = Math.max(0, this.obamaSaluteTimer - dt);
    this.kimLineCooldown = Math.max(0, this.kimLineCooldown - dt);

    // Dramatic White House Destruction Cinematic (plays for 2.7s before Defeat Modal appears!)
    if (this.whiteHouseDestroyed) {
      this.whExplosionAge += dt;
      // Secondary chain explosions ripping across the collapsing White House!
      const hqPt = this.roadPathPixels[this.roadPathPixels.length - 1];
      if (this.whExplosionAge < 1.9 && Math.random() < dt * 9) {
        const ox = (Math.random() - 0.5) * 78;
        const oy = (Math.random() - 0.5) * 64;
        this.spawnExplosion(hqPt.x + ox, hqPt.y + oy, 28 + Math.random() * 22, '#f97316', false);
        this.screenShake = Math.max(this.screenShake, 12);
      }
      this.updateEffects(dt);
      if (this.whExplosionAge >= this.whExplosionDuration) {
        this.status = 'defeat';
        this.playSound('defeat');
        this.emitHUD(true);
      }
      return;
    }

    if (this.obamaSpeechTimer > 0) {
      this.obamaSpeechTimer = Math.max(0, this.obamaSpeechTimer - dt);
      if (this.obamaSpeechTimer === 0) this.obamaSpeech = null;
    }

    // Tick global WH Strike cooldown (unless wave-locked by Nuke!)
    if (!this.nukeUsedThisWave && this.globalStrikeCooldown > 0) {
      this.globalStrikeCooldown = Math.max(0, this.globalStrikeCooldown - dt);
    }

    if (this.weather === 'rain') {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningFlash = 0.85;
        this.lightningCooldown = 9 + Math.random() * 14;
        this.playSound('thunder');
      }
    }

    // 1. Spawn scheduled enemies
    if (this.waveActive) {
      this.waveElapsed += dt;
      while (this.pendingSpawns.length > 0 && this.pendingSpawns[0].spawnTime <= this.waveElapsed) {
        const next = this.pendingSpawns.shift()!;
        this.spawnEnemy(next.enemyId, next.airCorridorIndex, undefined, next.isWaveBoss
          ? { title: next.bossTitle ?? 'WAVE BOSS', ability: next.bossAbilityKind ?? 'emp_pulse' }
          : undefined);
      }
    }

    // 2. Tower repairs, EMP aura slowdown, EW/Radar buffs
    this.updateTowerDurabilityAndBuffs(dt);
    this.applyRadarAuras(dt);

    // 3. Lingering Nuclear Radiation Fallout damage over time!
    this.updateRadiationZones(dt);

    // 4. Move enemies & enemy return fire (guns, missiles, rails, EMP missiles)
    this.updateEnemies(dt);
    this.updateEnemyProjectiles(dt);

    // 5. Update towers & firing
    this.updateTowers(dt);

    // 6. Update projectiles, White House Roof Gun bullets, Tomahawks/Nukes & Active Strikes
    this.updateProjectiles(dt);
    this.updateWhiteHouseBullets(dt);
    this.updateWhiteHouseMissiles(dt);
    this.updateActiveStrikes(dt);

    // 7. Particles, mushroom clouds, lasers & text
    this.updateEffects(dt);

    // 8. Check wave clear / victory
    if (this.waveActive && this.pendingSpawns.length === 0 && this.enemies.length === 0) {
      const waveCfg = WAVES[this.wave - 1];
      this.waveActive = false;
      this.nukeUsedThisWave = false;
      this.globalStrikeCooldown = 0;
      this.funds += waveCfg.clearBonus;

      let totalRepair = 0;
      for (const tower of this.towers) {
        if (tower.towerId !== 'supply_depot' || tower.repairTimer > 0) continue;
        const tierCfg = TOWER_MAP.supply_depot.tiers[tower.tier - 1];
        const inc = tierCfg.waveIncome ?? 0;
        const rep = tierCfg.hqRepair ?? 0;
        if (inc > 0) {
          this.funds += inc;
          this.spawnFloatingText(tower.x, tower.y - 20, `+$${inc} SUPPLY`, '#bef264');
        }
        if (rep > 0) totalRepair += rep;
      }
      if (totalRepair > 0 && this.hqHealth < this.maxHqHealth) {
        const before = this.hqHealth;
        this.hqHealth = Math.min(this.maxHqHealth, this.hqHealth + totalRepair);
        const healed = this.hqHealth - before;
        if (healed > 0) {
          const hqPt = this.roadPathPixels[this.roadPathPixels.length - 1];
          this.spawnFloatingText(hqPt.x - 36, hqPt.y - 46, `+${healed} WH REPAIR`, '#34d399');
        }
      }

      // Surviving towers (not fully destroyed) auto-repair to 100% HP at wave clear;
      // fully destroyed towers stay offline/paused until the next wave starts or Field Repair is used!
      for (const tower of this.towers) {
        tower.empSlowTimer = 0;
        if (tower.repairTimer <= 0 && tower.hp < tower.maxHp) {
          tower.hp = tower.maxHp;
          this.spawnRing(tower.x, tower.y, this.map.tileSize * 0.62, '#4ade80', 0.28);
        }
      }

      if (this.wave > this.bestWave) {
        this.bestWave = this.wave;
        platformStorage.setBestWave(this.bestWave);
      }

      const hqCenter = this.roadPathPixels[this.roadPathPixels.length - 1];
      this.spawnFloatingText(hqCenter.x - 42, hqCenter.y - 30, `WAVE CLEAR +$${waveCfg.clearBonus}`, '#4ade80');
      this.setObamaCallout('GREAT WORK!');

      if (this.wave >= WAVES.length) {
        this.status = 'victory';
        this.setKimReaction('panicked', 'IMPOSSIBLE!! MY ENTIRE ARMADA DEFEATED?! RETREAT!!', true);
        this.playSound('victory');
      } else {
        this.setKimReaction(
          'angry',
          pickRandom([
            'Lucky defense! My generals will pay for this—next wave will crush you!',
            'Grr! You survived THAT?! Wait till you see what I send next!',
            'Impossible! Upgrade faster, because heavier armor is already on the road!',
          ]),
          true
        );
        this.playSound('wave_clear');
      }
      this.hudDirty = true;
    }

    this.hudThrottle += dt;
    if (this.hudDirty || this.hudThrottle >= 0.2) {
      this.hudThrottle = 0;
      this.emitHUD(true);
    }
  }

  private getWaveBossSpec(wave: number): {
    enemyId: EnemyId;
    title: string;
    ability: 'emp_pulse' | 'armor_shield' | 'missile_barrage';
    hpTarget: number;
    armorOverride: number;
    abilityCooldown: number;
  } {
    // Smooth, fair progressive Boss curve from Wave 1 (Scout Commander) all the way to Wave 20!
    if (wave === 1) {
      return { enemyId: 'tigr', title: 'WAVE 1 SCOUT COMMANDER', ability: 'armor_shield', hpTarget: 260, armorOverride: 0.12, abilityCooldown: 6.8 };
    }
    if (wave === 2) {
      return { enemyId: 'btr82', title: 'WAVE 2 ASSAULT COMMANDER', ability: 'missile_barrage', hpTarget: 450, armorOverride: 0.2, abilityCooldown: 6.4 };
    }
    if (wave === 3) {
      return { enemyId: 'bmp3', title: 'WAVE 3 IRON CAPTAIN', ability: 'armor_shield', hpTarget: 720, armorOverride: 0.28, abilityCooldown: 6.0 };
    }
    if (wave === 4) {
      return { enemyId: 't90m', title: 'WAVE 4 IRON COMMANDER', ability: 'missile_barrage', hpTarget: 1080, armorOverride: 0.36, abilityCooldown: 5.8 };
    }
    if (wave <= 6) {
      return {
        enemyId: wave === 5 ? 'ka52' : 't14_armata',
        title: wave === 5 ? 'WAVE 5 SKY PREDATOR' : 'WAVE 6 ARMATA WARLORD',
        ability: wave === 5 ? 'emp_pulse' : 'armor_shield',
        hpTarget: Math.round(1480 + (wave - 5) * 480),
        armorOverride: 0.42,
        abilityCooldown: 5.6,
      };
    }
    if (wave <= 9) {
      return {
        enemyId: wave === 7 ? 'mi28_havoc' : 'emp_walker',
        title: wave === 7 ? 'WAVE 7 HAVOC REAPER' : `WAVE ${wave} KODIAK OVERLORD`,
        ability: 'emp_pulse',
        hpTarget: Math.round(2350 + (wave - 7) * 680),
        armorOverride: 0.48,
        abilityCooldown: 5.2,
      };
    }
    if (wave <= 13) {
      return {
        enemyId: wave % 2 === 0 ? 'plasma_tank' : 'su57_felon',
        title: wave % 2 === 0 ? `WAVE ${wave} RAILGUN TITAN` : `WAVE ${wave} FELON ACE BOSS`,
        ability: 'missile_barrage',
        hpTarget: Math.round(4200 + (wave - 10) * 1150),
        armorOverride: 0.54,
        abilityCooldown: 4.9,
      };
    }
    if (wave <= 16) {
      return {
        enemyId: 'tos1a',
        title: `WAVE ${wave} INFERNO EMPEROR`,
        ability: 'armor_shield',
        hpTarget: Math.round(8800 + (wave - 14) * 2400),
        armorOverride: 0.58,
        abilityCooldown: 4.6,
      };
    }
    return {
      enemyId: 'goliath_airship',
      title: `WAVE ${wave} VALKYRIE FLAGSHIP`,
      ability: 'emp_pulse',
      hpTarget: Math.round(15500 + (wave - 17) * 4200),
      armorOverride: 0.62,
      abilityCooldown: 4.2,
    };
  }

  private spawnEnemy(
    enemyId: EnemyId,
    airCorridorIndex: number,
    customPos?: { x: number; y: number; waypointIndex: number; pathProgress: number },
    waveBoss?: { title: string; ability: 'emp_pulse' | 'armor_shield' | 'missile_barrage' }
  ): void {
    const cfg = ENEMY_MAP[enemyId];
    const pathPoints =
      cfg.domain === 'air'
        ? this.airPathsPixels[airCorridorIndex % this.airPathsPixels.length]
        : this.roadPathPixels;

    const startPt = customPos ? { x: customPos.x, y: customPos.y } : pathPoints[0];
    const nextPt = pathPoints[Math.min(customPos ? customPos.waypointIndex : 1, pathPoints.length - 1)];
    const angle = Math.atan2(nextPt.y - startPt.y, nextPt.x - startPt.x);

    const isWaveBoss = Boolean(waveBoss);
    const bossSpec = isWaveBoss ? this.getWaveBossSpec(this.wave) : null;
    const finalHp = bossSpec ? bossSpec.hpTarget : cfg.maxHp;

    this.enemies.push({
      uid: nextUid('enm'),
      enemyId,
      domain: cfg.domain,
      x: startPt.x,
      y: startPt.y,
      angle,
      turretAngle: angle,
      muzzleFlash: 0,
      hp: finalHp,
      maxHp: finalHp,
      armor: bossSpec ? bossSpec.armorOverride : cfg.armor,
      baseSpeed: cfg.speed * this.map.tileSize * (isWaveBoss ? 0.76 : 1),
      slowFactor: 0,
      slowTimer: 0,
      revealedTimer: 0,
      attackTimer: 0.4 + Math.random() * 0.6,
      waypointIndex: customPos ? customPos.waypointIndex : 1,
      pathProgress: customPos ? customPos.pathProgress : 0,
      pathPoints,
      hitFlash: 0,
      rotorPhase: Math.random() * Math.PI * 2,
      alive: true,
      isWaveBoss,
      bossTitle: waveBoss?.title,
      bossAbilityKind: waveBoss?.ability,
      bossAbilityTimer: bossSpec ? bossSpec.abilityCooldown : 0,
      bossShieldTimer: 0,
      bossDamageMult: isWaveBoss ? 1.15 + this.wave * 0.05 : 1,
    });

    if (isWaveBoss && waveBoss) {
      this.spawnRing(startPt.x, startPt.y, this.map.tileSize * 1.6, '#facc15', 0.55);
      this.spawnFloatingText(startPt.x + 28, startPt.y - 24, `⚠ ${waveBoss.title}!`, '#fde047');
      this.setObamaCallout('BOSS INBOUND!');
      this.setKimReaction(
        'excited',
        `WITNESS MY ${waveBoss.title}!! NOTHING CAN STOP THIS MONSTER!!`,
        true
      );
      this.playSound('wave_start');
    }

    this.hudDirty = true;
  }

  private recomputeTowerBuffs(): void {
    const ts = this.map.tileSize;
    for (const tower of this.towers) {
      tower.buffedFireRateMult = 1;
      tower.buffedRangeMult = 1;
      tower.buffedStealthDetect = false;
    }

    for (const support of this.towers) {
      if (support.towerId !== 'ew_radar' || support.repairTimer > 0) continue;
      const tierCfg = TOWER_MAP.ew_radar.tiers[support.tier - 1];
      const auraSq = (tierCfg.range * ts) ** 2;

      for (const ally of this.towers) {
        if (ally.uid === support.uid || ally.towerId === 'ew_radar' || ally.towerId === 'supply_depot') continue;
        const dx = ally.x - support.x;
        const dy = ally.y - support.y;
        if (dx * dx + dy * dy <= auraSq) {
          ally.buffedFireRateMult = Math.max(ally.buffedFireRateMult, 1 + tierCfg.buffFireRate);
          ally.buffedRangeMult = Math.max(ally.buffedRangeMult, 1 + tierCfg.buffRange);
          if (tierCfg.detectsStealth) ally.buffedStealthDetect = true;
        }
      }
    }
  }

  private updateTowerDurabilityAndBuffs(dt: number): void {
    const ts = this.map.tileSize;
    this.recomputeTowerBuffs();

    // Futuristic enemy EMP auras slow nearby US towers!
    const empAuraSq = (ts * 3.1) ** 2;
    for (const tower of this.towers) {
      tower.damageFlash = Math.max(0, tower.damageFlash - dt * 5);
      tower.empSlowTimer = Math.max(0, tower.empSlowTimer - dt);

      if (tower.repairTimer <= 0) {
        for (const enemy of this.enemies) {
          if (!enemy.alive || !ENEMY_MAP[enemy.enemyId].traits.includes('emp_aura')) continue;
          if ((enemy.x - tower.x) ** 2 + (enemy.y - tower.y) ** 2 <= empAuraSq) {
            tower.empSlowTimer = Math.max(tower.empSlowTimer, 0.55);
          }
        }
      }

      let repairRate = 0;
      for (const depot of this.towers) {
        if (depot.towerId !== 'supply_depot' || depot.repairTimer > 0 || depot.uid === tower.uid) continue;
        const dCfg = TOWER_MAP.supply_depot.tiers[depot.tier - 1];
        if ((depot.x - tower.x) ** 2 + (depot.y - tower.y) ** 2 <= (dCfg.range * ts) ** 2) {
          repairRate = Math.max(repairRate, dCfg.towerRepairRate ?? 0);
        }
      }

      if (tower.repairTimer > 0) {
        // Progressive wave-only repair: repair timer ONLY ticks down during an active wave!
        if (this.waveActive) {
          const speedMult = repairRate > 0 ? 1.75 : 1.0;
          tower.repairTimer = Math.max(0, tower.repairTimer - dt * speedMult);
        }

        if (Math.random() < dt * (this.waveActive ? 5.5 : 2.2)) {
          this.particles.push({
            x: tower.x + (Math.random() - 0.5) * 14,
            y: tower.y + (Math.random() - 0.5) * 10,
            vx: (Math.random() - 0.5) * 20,
            vy: -14 - Math.random() * 14,
            life: 0.45,
            maxLife: 0.45,
            size: 3.5,
            color: this.waveActive && Math.random() < 0.35 ? '#fbbf24' : 'rgba(38, 40, 44, 0.58)',
            kind: this.waveActive && Math.random() < 0.35 ? 'spark' : 'smoke',
          });
        }

        if (tower.repairTimer === 0) {
          tower.hp = tower.maxHp;
          this.spawnRing(tower.x, tower.y, ts * 0.72, '#4ade80', 0.32);
          this.spawnFloatingText(tower.x, tower.y - 16, 'ONLINE!', '#4ade80');
          this.playSound('tower_repaired');
          this.hudDirty = true;
        }
      } else if (this.waveActive && tower.hp < tower.maxHp && repairRate > 0) {
        tower.hp = Math.min(tower.maxHp, tower.hp + repairRate * dt);
      }
    }
  }

  private applyRadarAuras(dt: number): void {
    const ts = this.map.tileSize;
    for (const enemy of this.enemies) {
      if (enemy.slowTimer > 0) {
        enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
        if (enemy.slowTimer === 0) enemy.slowFactor = 0;
      }
      if (enemy.revealedTimer > 0) {
        enemy.revealedTimer = Math.max(0, enemy.revealedTimer - dt);
      }
    }

    for (const support of this.towers) {
      if (support.towerId !== 'ew_radar' || support.repairTimer > 0) continue;
      const tierCfg = TOWER_MAP.ew_radar.tiers[support.tier - 1];
      const radiusSq = (tierCfg.range * ts) ** 2;

      for (const enemy of this.enemies) {
        if (!enemy.alive) continue;
        if ((enemy.x - support.x) ** 2 + (enemy.y - support.y) ** 2 <= radiusSq) {
          enemy.slowFactor = Math.max(enemy.slowFactor, tierCfg.slowFactor);
          enemy.slowTimer = 0.35;
          if (tierCfg.detectsStealth) enemy.revealedTimer = 0.6;
        }
      }
    }
  }

  /**
   * Applies lingering nuclear fallout damage over time & 35% speed reduction to ALL enemies inside radiation zones!
   */
  private updateRadiationZones(dt: number): void {
    if (this.radiationZones.length === 0) return;

    for (const rz of this.radiationZones) {
      rz.life -= dt;
      const rSq = rz.radius * rz.radius;

      // Ambient drifting green radioactive fallout sparkles
      if (Math.random() < dt * 16) {
        const a = Math.random() * Math.PI * 2;
        const d = Math.sqrt(Math.random()) * rz.radius;
        this.particles.push({
          x: rz.x + Math.cos(a) * d,
          y: rz.y + Math.sin(a) * d,
          vx: (Math.random() - 0.5) * 14,
          vy: -12 - Math.random() * 14,
          life: 0.6,
          maxLife: 0.6,
          size: 2.5 + Math.random() * 2.5,
          color: Math.random() < 0.5 ? '#a3e635' : '#4ade80',
          kind: 'spark',
        });
      }

      for (const enemy of this.enemies) {
        if (!enemy.alive) continue;
        const dSq = (enemy.x - rz.x) ** 2 + (enemy.y - rz.y) ** 2;
        if (dSq <= rSq) {
          this.applyDamage(enemy, rz.dps * dt, 1.0);
          enemy.slowFactor = Math.max(enemy.slowFactor, 0.35);
          enemy.slowTimer = Math.max(enemy.slowTimer, 0.35);
          enemy.revealedTimer = Math.max(enemy.revealedTimer, 0.4);
        }
      }
    }

    this.radiationZones = this.radiationZones.filter((rz) => rz.life > 0);
  }

  private updateEnemies(dt: number): void {
    const ts = this.map.tileSize;

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 6);
      enemy.muzzleFlash = Math.max(0, enemy.muzzleFlash - dt * 8);
      enemy.rotorPhase += dt * 22;

      const currentSpeed = enemy.baseSpeed * (1 - enemy.slowFactor);
      let remaining = currentSpeed * dt;

      while (remaining > 0 && enemy.waypointIndex < enemy.pathPoints.length) {
        const target = enemy.pathPoints[enemy.waypointIndex];
        const dx = target.x - enemy.x;
        const dy = target.y - enemy.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= remaining) {
          enemy.x = target.x;
          enemy.y = target.y;
          enemy.pathProgress += dist;
          remaining -= dist;
          enemy.waypointIndex += 1;
        } else {
          enemy.x += (dx / dist) * remaining;
          enemy.y += (dy / dist) * remaining;
          enemy.angle = Math.atan2(dy, dx);
          enemy.pathProgress += remaining;
          remaining = 0;
        }
      }

      // Live movement ambience: ground vehicles kick up road dust, fast jets leave contrails!
      if (enemy.domain === 'ground' && enemy.enemyId !== 'infantry' && Math.random() < dt * 7.5) {
        const dustColor =
          this.map.biome === 'winter'
            ? 'rgba(226, 232, 240, 0.32)'
            : this.map.biome === 'desert'
              ? 'rgba(217, 179, 130, 0.36)'
              : 'rgba(184, 158, 120, 0.32)';
        const backX = enemy.x - Math.cos(enemy.angle) * 11 + (Math.random() - 0.5) * 6;
        const backY = enemy.y - Math.sin(enemy.angle) * 11 + (Math.random() - 0.5) * 6;
        this.particles.push({
          x: backX,
          y: backY,
          vx: -Math.cos(enemy.angle) * 10 + (Math.random() - 0.5) * 8,
          vy: -Math.sin(enemy.angle) * 10 - 4,
          life: 0.42,
          maxLife: 0.42,
          size: 3.4 + Math.random() * 2.5,
          color: dustColor,
          kind: 'smoke',
        });
      } else if (
        enemy.domain === 'air' &&
        (enemy.enemyId === 'su25' || enemy.enemyId === 'su57_felon' || enemy.enemyId === 'goliath_airship') &&
        Math.random() < dt * 15
      ) {
        const backX = enemy.x - Math.cos(enemy.angle) * 15;
        const backY = enemy.y - Math.sin(enemy.angle) * 15;
        this.particles.push({
          x: backX,
          y: backY - 12,
          vx: -Math.cos(enemy.angle) * 14,
          vy: -Math.sin(enemy.angle) * 14,
          life: 0.36,
          maxLife: 0.36,
          size: enemy.enemyId === 'goliath_airship' ? 5.2 : 2.8,
          color:
            enemy.enemyId === 'goliath_airship'
              ? 'rgba(56, 189, 248, 0.35)'
              : 'rgba(241, 245, 249, 0.38)',
          kind: 'smoke',
        });
      }

      if (enemy.hp < enemy.maxHp * 0.52 && enemy.enemyId !== 'infantry' && Math.random() < dt * 7) {
        this.particles.push({
          x: enemy.x + (Math.random() - 0.5) * 6,
          y: enemy.y + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 14,
          vy: -14 - Math.random() * 14,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          size: 3 + Math.random() * 2.5,
          color: enemy.hp < enemy.maxHp * 0.25 ? 'rgba(234, 88, 12, 0.55)' : 'rgba(30, 32, 34, 0.52)',
          kind: 'smoke',
        });
      }

      // Wave Boss Special Abilities (EMP Shockwave, Energy Armor Shield, or Triple Siege Barrage!)
      if (enemy.isWaveBoss) {
        if ((enemy.bossShieldTimer ?? 0) > 0) {
          enemy.bossShieldTimer = Math.max(0, (enemy.bossShieldTimer ?? 0) - dt);
        }
        enemy.bossAbilityTimer = (enemy.bossAbilityTimer ?? 4.5) - dt;
        if (enemy.bossAbilityTimer <= 0) {
          enemy.bossAbilityTimer = 5.6;
          if (enemy.bossAbilityKind === 'emp_pulse') {
            const pulseR = ts * 4.4;
            this.spawnRing(enemy.x, enemy.y, pulseR, '#c084fc', 0.55);
            this.spawnFloatingText(enemy.x, enemy.y - 26, '⚡ BOSS EMP PULSE!', '#e879f9');
            for (const tw of this.towers) {
              if (tw.repairTimer > 0) continue;
              if ((tw.x - enemy.x) ** 2 + (tw.y - enemy.y) ** 2 <= pulseR * pulseR) {
                tw.empSlowTimer = Math.max(tw.empSlowTimer, 2.8);
                tw.hp = Math.max(1, tw.hp - 22);
                tw.damageFlash = 1;
              }
            }
            this.playSound('orbital_beam');
          } else if (enemy.bossAbilityKind === 'armor_shield') {
            enemy.bossShieldTimer = 3.2;
            const heal = Math.round(enemy.maxHp * 0.08);
            enemy.hp = Math.min(enemy.maxHp, enemy.hp + heal);
            this.spawnRing(enemy.x, enemy.y, ts * 1.4, '#38bdf8', 0.45);
            this.spawnFloatingText(enemy.x, enemy.y - 26, `🛡 SHIELD +${heal} HP`, '#7dd3fc');
            this.playSound('upgrade');
          } else if (enemy.bossAbilityKind === 'missile_barrage') {
            const rangeSq = (ts * 5.2) ** 2;
            const targets = this.towers
              .filter((tw) => tw.repairTimer <= 0 && (tw.x - enemy.x) ** 2 + (tw.y - enemy.y) ** 2 <= rangeSq)
              .slice(0, 3);
            if (targets.length > 0) {
              enemy.muzzleFlash = 1;
              this.spawnFloatingText(enemy.x, enemy.y - 26, '🚀 BOSS SALVO!', '#fb923c');
              for (const tw of targets) {
                const ang = Math.atan2(tw.y - enemy.y, tw.x - enemy.x);
                this.enemyProjectiles.push({
                  uid: nextUid('eprj'),
                  weaponKind: 'missile',
                  x: enemy.x,
                  y: enemy.y,
                  vx: Math.cos(ang) * 280,
                  vy: Math.sin(ang) * 280,
                  angle: ang,
                  targetTowerUid: tw.uid,
                  targetX: tw.x,
                  targetY: tw.y,
                  damage: Math.round(32 + this.wave * 3.5),
                  towerSlowDuration: 0,
                  color: '#fb923c',
                  trail: [{ x: enemy.x, y: enemy.y }],
                  alive: true,
                });
              }
              this.playSound('missile_launch');
            }
          }
        }
      }

      // Armed enemies fire guns, missiles, railgun bolts, or cryo-EMP missiles at US towers!
      const cfg = ENEMY_MAP[enemy.enemyId];
      if (cfg.attackDamage > 0 && cfg.attackRange > 0 && cfg.weaponKind !== 'none') {
        const rangeSq = (cfg.attackRange * ts) ** 2;
        let nearestTower: PlacedTower | null = null;
        let nearestDistSq = rangeSq;

        for (const tower of this.towers) {
          if (tower.repairTimer > 0) continue;
          const dSq = (tower.x - enemy.x) ** 2 + (tower.y - enemy.y) ** 2;
          if (dSq <= nearestDistSq) {
            nearestDistSq = dSq;
            nearestTower = tower;
          }
        }

        // Smoothly slew ground enemy turrets toward their target (or forward if none)
        const desiredTurret = nearestTower
          ? Math.atan2(nearestTower.y - enemy.y, nearestTower.x - enemy.x)
          : enemy.angle;
        const diff = Math.atan2(Math.sin(desiredTurret - enemy.turretAngle), Math.cos(desiredTurret - enemy.turretAngle));
        enemy.turretAngle += diff * Math.min(1, dt * 8);

        enemy.attackTimer -= dt;
        if (enemy.attackTimer <= 0) {
          if (nearestTower) {
            enemy.attackTimer = cfg.attackCooldown;
            enemy.muzzleFlash = 1;
            const ang = Math.atan2(nearestTower.y - enemy.y, nearestTower.x - enemy.x);
            enemy.turretAngle = ang;
            const dmg = Math.round(cfg.attackDamage * (enemy.bossDamageMult ?? 1));

            // Special Instant / Multi-Target Enemy Weapons (Chain Lightning Tesla, SpecOps Sniper Laser, Napalm Flame!)
            if (cfg.weaponKind === 'tesla') {
              // Volta Tesla Mech chains cyan electric lightning across up to 3 nearby US towers!
              const chainTargets = this.towers
                .filter((t) => t.repairTimer <= 0 && (t.x - enemy.x) ** 2 + (t.y - enemy.y) ** 2 <= rangeSq)
                .sort(
                  (a, b) =>
                    (a.x - enemy.x) ** 2 + (a.y - enemy.y) ** 2 - ((b.x - enemy.x) ** 2 + (b.y - enemy.y) ** 2)
                )
                .slice(0, 3);
              let prevX = enemy.x;
              let prevY = enemy.y;
              for (const ct of chainTargets) {
                this.laserBeams.push({
                  x1: prevX,
                  y1: prevY,
                  x2: ct.x,
                  y2: ct.y,
                  color: '#38bdf8',
                  coreColor: '#ffffff',
                  width: 5.2,
                  life: 0.24,
                  maxLife: 0.24,
                });
                this.damageTowerDirect(ct, dmg, cfg.towerSlowDuration ?? 1.8, '#38bdf8');
                prevX = ct.x;
                prevY = ct.y;
              }
              this.playSound('laser_fire');
            } else if (cfg.weaponKind === 'sniper') {
              // SpecOps Anti-Materiel Sniper fires a vivid long-range crimson laser-tracer beam!
              this.laserBeams.push({
                x1: enemy.x,
                y1: enemy.y,
                x2: nearestTower.x,
                y2: nearestTower.y,
                color: '#ef4444',
                coreColor: '#fee2e2',
                width: 3.4,
                life: 0.18,
                maxLife: 0.18,
              });
              this.damageTowerDirect(nearestTower, dmg, 0, '#ef4444');
              this.playSound('enemy_fire');
            } else if (cfg.weaponKind === 'flame') {
              // Pyro Assault Squad jets a blazing orange-red napalm flame stream toward frontline tower!
              for (let f = 0; f < 5; f++) {
                const frac = (f + 1) / 5;
                this.particles.push({
                  x: enemy.x + (nearestTower.x - enemy.x) * frac + (Math.random() - 0.5) * 10,
                  y: enemy.y + (nearestTower.y - enemy.y) * frac + (Math.random() - 0.5) * 10,
                  vx: Math.cos(ang) * 55 + (Math.random() - 0.5) * 20,
                  vy: Math.sin(ang) * 55 + (Math.random() - 0.5) * 20,
                  life: 0.28 + Math.random() * 0.12,
                  maxLife: 0.4,
                  size: 6 + f * 1.4,
                  color: f % 2 === 0 ? '#f97316' : '#facc15',
                  kind: 'fire',
                });
              }
              this.damageTowerDirect(nearestTower, dmg, 0, '#f97316');
              this.playSound('mg_fire');
            } else {
              const spd =
                cfg.weaponKind === 'rail'
                  ? 520
                  : cfg.weaponKind === 'gun'
                    ? 410
                    : cfg.weaponKind === 'bomb'
                      ? 220
                      : 270;
              const color =
                cfg.weaponKind === 'emp_missile'
                  ? '#c084fc'
                  : cfg.weaponKind === 'rail'
                    ? '#f43f5e'
                    : cfg.weaponKind === 'bomb'
                      ? '#f59e0b'
                      : cfg.weaponKind === 'missile'
                        ? '#fb923c'
                        : '#ef4444';

              this.enemyProjectiles.push({
                uid: nextUid('eprj'),
                weaponKind: cfg.weaponKind,
                x: enemy.x + Math.cos(ang) * 10,
                y: enemy.y + Math.sin(ang) * 10,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                angle: ang,
                targetTowerUid: nearestTower.uid,
                targetX: nearestTower.x,
                targetY: nearestTower.y,
                damage: dmg,
                towerSlowDuration: cfg.towerSlowDuration ?? 0,
                color,
                trail: [{ x: enemy.x, y: enemy.y }],
                alive: true,
              });
              this.playSound(
                cfg.weaponKind === 'missile' || cfg.weaponKind === 'emp_missile' || cfg.weaponKind === 'bomb'
                  ? 'missile_launch'
                  : 'enemy_fire'
              );
            }
          } else {
            enemy.attackTimer = 0.22;
          }
        }
      } else {
        enemy.turretAngle = enemy.angle;
      }

      // Check White House breach — If a BOSS makes it all the way, it IMMEDIATELY destroys the White House!
      if (enemy.waypointIndex >= enemy.pathPoints.length) {
        enemy.alive = false;
        const isBossBreach = Boolean(enemy.isWaveBoss || cfg.traits.includes('boss'));
        const dmg = isBossBreach ? this.hqHealth : cfg.hqDamage;
        this.hqHealth = Math.max(0, this.hqHealth - dmg);
        this.hqFlash = 1;
        this.screenShake = Math.max(this.screenShake, isBossBreach ? 26 : 8);

        if (this.hqHealth <= 0) {
          this.triggerWhiteHouseDestruction(enemy.x, enemy.y, isBossBreach);
          return;
        }

        this.spawnFloatingText(enemy.x - 16, enemy.y - 24, `-${dmg} WH`, '#f87171');
        this.spawnExplosion(enemy.x, enemy.y, 26, '#ef4444');
        this.setKimReaction(
          'excited',
          pickRandom([
            'YES!! Direct strike on the White House! Keep pushing!',
            'HAHAHA! Obama is sweating on that roof now!',
            'Break right through their front lawn! Victory is close!',
          ]),
          true
        );
        this.playSound('hq_hit');
        this.hudDirty = true;
      }
    }

    this.enemies = this.enemies.filter((e) => e.alive);

    // Krasukha-4 ECM Repair Trucks heal nearby ground allies
    const healRadiusSq = (ts * 2.6) ** 2;
    for (const healer of this.enemies) {
      if (!healer.alive || !ENEMY_MAP[healer.enemyId].traits.includes('healer')) continue;
      for (const ally of this.enemies) {
        if (!ally.alive || ally.domain !== 'ground' || ally.hp >= ally.maxHp) continue;
        if ((ally.x - healer.x) ** 2 + (ally.y - healer.y) ** 2 <= healRadiusSq) {
          ally.hp = Math.min(ally.maxHp, ally.hp + 34 * dt);
        }
      }
    }
  }

  private damageTowerDirect(tower: PlacedTower, damage: number, slowDuration: number, fxColor: string): void {
    if (tower.repairTimer > 0) return;
    tower.hp = Math.max(0, tower.hp - damage);
    tower.damageFlash = 1;
    if (slowDuration > 0) {
      tower.empSlowTimer = Math.max(tower.empSlowTimer, slowDuration);
      this.spawnRing(tower.x, tower.y, 26, fxColor, 0.28);
    }
    this.particles.push({
      x: tower.x + (Math.random() - 0.5) * 10,
      y: tower.y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 65,
      vy: (Math.random() - 0.5) * 65,
      life: 0.2,
      maxLife: 0.2,
      size: 3.4,
      color: fxColor,
      kind: 'spark',
    });
    if (tower.hp <= 0) {
      tower.repairTimer = tower.maxRepairTime;
      this.spawnExplosion(tower.x, tower.y, 24, '#ef4444', false);
      this.spawnFloatingText(tower.x, tower.y - 18, 'OFFLINE — REPAIRING', '#f87171');
      this.playSound('tower_down');
      this.hudDirty = true;
    }
  }

  private updateEnemyProjectiles(dt: number): void {
    for (const ep of this.enemyProjectiles) {
      if (!ep.alive) continue;
      ep.x += ep.vx * dt;
      ep.y += ep.vy * dt;

      ep.trail.push({ x: ep.x, y: ep.y });
      if (ep.trail.length > 10) ep.trail.shift();

      if ((ep.weaponKind === 'missile' || ep.weaponKind === 'emp_missile') && Math.random() < 0.5) {
        this.particles.push({
          x: ep.x,
          y: ep.y,
          vx: (Math.random() - 0.5) * 14,
          vy: (Math.random() - 0.5) * 14,
          life: 0.28,
          maxLife: 0.28,
          size: 3.2,
          color: ep.weaponKind === 'emp_missile' ? 'rgba(192, 132, 252, 0.55)' : 'rgba(200, 195, 195, 0.55)',
          kind: 'smoke',
        });
      }

      const dist = Math.hypot(ep.targetX - ep.x, ep.targetY - ep.y);
      if (dist <= 16) {
        ep.alive = false;
        const tower = this.towers.find((t) => t.uid === ep.targetTowerUid);
        if (tower && tower.repairTimer <= 0) {
          tower.hp = Math.max(0, tower.hp - ep.damage);
          tower.damageFlash = 1;

          if (ep.towerSlowDuration > 0) {
            tower.empSlowTimer = Math.max(tower.empSlowTimer, ep.towerSlowDuration);
            this.spawnRing(tower.x, tower.y, 26, '#c084fc', 0.3);
            this.setKimReaction('excited', 'EMP HIT! Their weapons are crawling in slow motion!');
          }

          if (ep.weaponKind === 'missile' || ep.weaponKind === 'rail') {
            this.spawnExplosion(tower.x, tower.y, 16, ep.color, false);
          } else {
            this.particles.push({
              x: tower.x + (Math.random() - 0.5) * 12,
              y: tower.y + (Math.random() - 0.5) * 12,
              vx: (Math.random() - 0.5) * 70,
              vy: (Math.random() - 0.5) * 70,
              life: 0.18,
              maxLife: 0.18,
              size: 3.2,
              color: '#fca5a5',
              kind: 'spark',
            });
          }

          if (tower.hp <= 0) {
            tower.repairTimer = tower.maxRepairTime;
            this.spawnExplosion(tower.x, tower.y, 24, '#ef4444', false);
            this.spawnFloatingText(tower.x, tower.y - 18, 'OFFLINE — REPAIRING', '#f87171');
            this.setKimReaction(
              'excited',
              pickRandom([
                'HAHAHA! Another American turret knocked offline!',
                'Boom! Enjoy your repair timer while my forces march past!',
                'Direct hit on their defense battery! Keep firing!',
              ])
            );
            this.playSound('tower_down');
            this.hudDirty = true;
          }
        }
      }
    }

    this.enemyProjectiles = this.enemyProjectiles.filter((ep) => ep.alive);
  }

  private updateTowers(dt: number): void {
    const ts = this.map.tileSize;

    for (const tower of this.towers) {
      tower.recoil = Math.max(0, tower.recoil - dt * 5.5);
      tower.muzzleFlash = Math.max(0, tower.muzzleFlash - dt * 14);
      tower.chargeGlow = Math.max(0, tower.chargeGlow - dt * 3.5);

      if (tower.repairTimer > 0) continue;

      if (tower.towerId === 'ew_radar') {
        tower.angle += dt * 1.65;
        continue;
      }
      if (tower.towerId === 'supply_depot') {
        tower.spinPhase += dt * 3.2;
        continue;
      }
      if (tower.towerId === 'reaper_pad') {
        tower.spinPhase += dt * 16;
      }

      const empMult = tower.empSlowTimer > 0 ? 0.52 : 1.0; // EMP cuts fire rate nearly in half!

      if (tower.cooldown > 0) {
        tower.cooldown = Math.max(0, tower.cooldown - dt * empMult);
      }

      const cfg = TOWER_MAP[tower.towerId];
      const tierCfg = cfg.tiers[tower.tier - 1];
      const effectiveRangePx = tierCfg.range * tower.buffedRangeMult * ts;
      const canSeeStealth = tierCfg.detectsStealth || tower.buffedStealthDetect;

      const target = this.acquireTarget(tower, cfg.domain, effectiveRangePx, canSeeStealth);
      if (!target) continue;

      const desiredAngle = Math.atan2(target.y - tower.y, target.x - tower.x);
      let diff = desiredAngle - tower.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turnRate = 13 * dt * empMult;
      tower.angle += Math.abs(diff) <= turnRate ? diff : Math.sign(diff) * turnRate;

      if (tower.towerId === 'mg_nest' || tower.towerId === 'ciws') {
        tower.spinPhase += dt * 26 * empMult;
      }
      if (tower.towerId === 'laser_turret') {
        tower.chargeGlow = Math.min(1, tower.chargeGlow + dt * 5);
      }

      if (tower.cooldown <= 0 && Math.abs(diff) < 0.45) {
        const effectiveFireRate = tierCfg.fireRate * tower.buffedFireRateMult;
        tower.cooldown = 1 / effectiveFireRate;
        tower.recoil = cfg.projectileKind === 'laser' ? 0.35 : 1;
        tower.muzzleFlash = 1;
        tower.chargeGlow = 1;

        if (cfg.projectileKind === 'laser') {
          this.fireLaserBeam(tower, target);
        } else {
          this.fireProjectile(tower, target);
        }
      }
    }
  }

  private acquireTarget(
    tower: PlacedTower,
    domain: 'ground' | 'air' | 'both' | 'support',
    rangePx: number,
    canSeeStealth: boolean
  ): ActiveEnemy | null {
    const rangeSq = rangePx * rangePx;
    let best: ActiveEnemy | null = null;
    let bestScore = -Infinity;

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      if (domain === 'ground' && enemy.domain !== 'ground') continue;
      if (domain === 'air' && enemy.domain !== 'air') continue;

      const enemyCfg = ENEMY_MAP[enemy.enemyId];
      if (enemyCfg.traits.includes('stealth') && !canSeeStealth && enemy.revealedTimer <= 0) continue;

      const dx = enemy.x - tower.x;
      const dy = enemy.y - tower.y;
      const distSq = dx * dx + dy * dy;
      if (distSq > rangeSq) continue;

      let score = 0;
      switch (tower.targetingMode) {
        case 'first':
          score = enemy.pathProgress;
          break;
        case 'last':
          score = -enemy.pathProgress;
          break;
        case 'strong':
          score = enemy.hp * 1000 + enemy.maxHp * 10 + enemy.pathProgress * 0.01;
          break;
        case 'close':
          score = -distSq;
          break;
      }

      if (score > bestScore) {
        bestScore = score;
        best = enemy;
      }
    }

    return best;
  }

  private fireLaserBeam(tower: PlacedTower, target: ActiveEnemy): void {
    const cfg = TOWER_MAP[tower.towerId];
    const tCfg = cfg.tiers[tower.tier - 1];
    const ts = this.map.tileSize;
    const startX = tower.x + Math.cos(tower.angle) * 16;
    const startY = tower.y - 5 + Math.sin(tower.angle) * 16;

    // All tiers of HELIOS Laser fire a vivid crimson-RED energy beam (thicker & hotter per tier!)
    const beamColors: Record<number, { outer: string; core: string; width: number }> = {
      1: { outer: '#ef4444', core: '#fee2e2', width: 4.8 },
      2: { outer: '#dc2626', core: '#fecaca', width: 6.2 },
      3: { outer: '#ff1e38', core: '#fff1f2', width: 7.6 },
      4: { outer: '#ff0022', core: '#ffffff', width: 9.2 },
    };
    const style = beamColors[tower.tier] ?? beamColors[1];

    this.laserBeams.push({
      x1: startX,
      y1: startY,
      x2: target.x,
      y2: target.y,
      color: style.outer,
      coreColor: style.core,
      width: style.width,
      life: 0.21,
      maxLife: 0.21,
    });

    this.applyDamage(target, tCfg.damage, tCfg.armorPierce, tower);
    if (tCfg.splashRadius > 0) {
      const rSq = (tCfg.splashRadius * ts) ** 2;
      for (const other of this.enemies) {
        if (!other.alive || other.uid === target.uid) continue;
        if ((other.x - target.x) ** 2 + (other.y - target.y) ** 2 <= rSq) {
          this.applyDamage(other, tCfg.damage * 0.52, tCfg.armorPierce, tower);
        }
      }
    }

    this.explosionGlows.push({
      x: target.x,
      y: target.y,
      radius: 18 + tower.tier * 4.5,
      life: 0.2,
      maxLife: 0.2,
      color: style.outer,
    });
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2;
      this.particles.push({
        x: target.x,
        y: target.y,
        vx: Math.cos(a) * 75,
        vy: Math.sin(a) * 75,
        life: 0.2,
        maxLife: 0.2,
        size: 2.6,
        color: style.outer,
        kind: 'spark',
      });
    }

    this.playSound('laser_fire');
  }

  private fireProjectile(tower: PlacedTower, target: ActiveEnemy): void {
    const cfg = TOWER_MAP[tower.towerId];
    const tCfg = cfg.tiers[tower.tier - 1];
    const ts = this.map.tileSize;
    const muzzleDist = 17;
    const startX = tower.x + Math.cos(tower.angle) * muzzleDist;
    const startY = tower.y + Math.sin(tower.angle) * muzzleDist;
    const speedPx = tCfg.projectileSpeed * ts * (cfg.projectileKind === 'bullet' ? 0.78 : 0.94);

    const aimX = target.x;
    const aimY = target.y;
    const directAngle = Math.atan2(aimY - startY, aimX - startX);

    const curveKick =
      cfg.projectileKind === 'missile' || cfg.projectileKind === 'shell'
        ? (Math.random() < 0.5 ? -1 : 1) * (0.24 + Math.random() * 0.22)
        : (Math.random() - 0.5) * 0.2;
    const launchAngle = directAngle + curveKick;
    const turnRate =
      cfg.projectileKind === 'missile' ? 10.5 : cfg.projectileKind === 'shell' ? 7.8 : 15.0;
    const totalDist = Math.max(1, Math.hypot(aimX - startX, aimY - startY));

    this.projectiles.push({
      uid: nextUid('prj'),
      kind: cfg.projectileKind,
      sourceTowerUid: tower.uid,
      x: startX,
      y: startY,
      startX,
      startY,
      totalDist,
      vx: Math.cos(launchAngle) * speedPx,
      vy: Math.sin(launchAngle) * speedPx,
      angle: launchAngle,
      speed: speedPx,
      turnRate,
      damage: tCfg.damage,
      armorPierce: tCfg.armorPierce,
      splashRadius: tCfg.splashRadius * ts,
      color: cfg.projectileColor,
      trailColor: cfg.trailColor,
      targetUid: target.uid,
      targetX: aimX,
      targetY: aimY,
      domain: cfg.domain,
      homing: true,
      alive: true,
      trailTimer: 0,
      age: 0,
      trail: [{ x: startX, y: startY }],
    });

    this.particles.push({
      x: startX,
      y: startY,
      vx: Math.cos(launchAngle) * 58 + (Math.random() - 0.5) * 28,
      vy: Math.sin(launchAngle) * 58 + (Math.random() - 0.5) * 28,
      life: 0.13,
      maxLife: 0.13,
      size: cfg.projectileKind === 'shell' || cfg.projectileKind === 'missile' ? 6.5 : 4.2,
      color: cfg.projectileColor,
      kind: 'spark',
    });

    if (cfg.projectileKind === 'bullet' || cfg.projectileKind === 'flak') {
      const ejectAngle = tower.angle + Math.PI / 2 + (Math.random() - 0.5) * 0.45;
      this.particles.push({
        x: tower.x + Math.cos(tower.angle) * 3,
        y: tower.y + Math.sin(tower.angle) * 3,
        vx: Math.cos(ejectAngle) * (32 + Math.random() * 22),
        vy: Math.sin(ejectAngle) * (32 + Math.random() * 22),
        life: 0.3,
        maxLife: 0.3,
        size: 2,
        color: '#facc15',
        kind: 'casing',
        rotation: Math.random() * Math.PI,
      });
    }

    if (cfg.id === 'mg_nest') this.playSound('mg_fire');
    else if (cfg.id === 'ciws') this.playSound('ciws_fire');
    else if (cfg.id === 'artillery' || cfg.id === 'abrams_turret') this.playSound('artillery_fire');
    else this.playSound('missile_launch');
  }

  private updateProjectiles(dt: number): void {
    const maxW = this.map.cols * this.map.tileSize + 140;
    const maxH = this.map.rows * this.map.tileSize + 140;

    for (const p of this.projectiles) {
      if (!p.alive) continue;
      p.age += dt;

      let lockedTarget: ActiveEnemy | undefined;
      if (p.targetUid) {
        lockedTarget = this.enemies.find((e) => e.uid === p.targetUid && e.alive);
      }
      if (!lockedTarget) {
        let bestDistSq = 180 * 180;
        for (const candidate of this.enemies) {
          if (!candidate.alive) continue;
          if (p.domain === 'ground' && candidate.domain !== 'ground') continue;
          if (p.domain === 'air' && candidate.domain !== 'air') continue;
          const dSq = (candidate.x - p.x) ** 2 + (candidate.y - p.y) ** 2;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            lockedTarget = candidate;
            p.targetUid = candidate.uid;
          }
        }
      }

      if (lockedTarget) {
        p.targetX = lockedTarget.x;
        p.targetY = lockedTarget.y;
      }

      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const dist = Math.hypot(dx, dy);

      const hitRadius = lockedTarget ? ENEMY_MAP[lockedTarget.enemyId].radius + 9 : 11;
      if (dist <= p.speed * dt + hitRadius * 0.65 || p.age > 4.2) {
        p.x = p.targetX;
        p.y = p.targetY;
        this.detonateProjectile(p, lockedTarget);
        p.alive = false;
        continue;
      }

      const desiredAngle = Math.atan2(dy, dx);
      let diff = desiredAngle - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      const closeBoost = dist < 90 ? 2.4 : 1.0;
      const maxTurn = p.turnRate * closeBoost * dt;
      p.angle += Math.abs(diff) <= maxTurn ? diff : Math.sign(diff) * maxTurn;

      p.vx = Math.cos(p.angle) * p.speed;
      p.vy = Math.sin(p.angle) * p.speed;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      p.trail.push({ x: p.x, y: p.y });
      const maxTrailPts = p.kind === 'missile' || p.kind === 'shell' ? 20 : 12;
      if (p.trail.length > maxTrailPts) p.trail.shift();

      p.trailTimer += dt;
      const smokeInterval = p.kind === 'missile' || p.kind === 'shell' ? 0.02 : 0.038;
      if (p.trailTimer >= smokeInterval) {
        p.trailTimer = 0;
        const isHeavy = p.kind === 'missile' || p.kind === 'shell';
        this.particles.push({
          x: p.x - Math.cos(p.angle) * 6,
          y: p.y - Math.sin(p.angle) * 6,
          vx: (Math.random() - 0.5) * 16 - Math.cos(p.angle) * 12,
          vy: (Math.random() - 0.5) * 16 - Math.sin(p.angle) * 12 - 4,
          life: isHeavy ? 0.44 : 0.24,
          maxLife: isHeavy ? 0.44 : 0.24,
          size: isHeavy ? 5.2 : 3.0,
          color: p.trailColor,
          kind: 'smoke',
        });
      }

      if (p.x < -140 || p.x > maxW || p.y < -140 || p.y > maxH) p.alive = false;
    }

    this.projectiles = this.projectiles.filter((p) => p.alive);
  }

  private triggerWhiteHouseDestruction(x: number, y: number, byBoss: boolean): void {
    this.whiteHouseDestroyed = true;
    this.whExplosionAge = 0.001;
    this.waveActive = false;
    this.nukeFlash = 0.88;
    this.screenShake = 26;

    const hqPt = this.roadPathPixels[this.roadPathPixels.length - 1];
    this.spawnRing(hqPt.x, hqPt.y, 260, '#ffffff', 0.8);
    this.spawnRing(hqPt.x, hqPt.y, 210, '#facc15', 0.95);
    this.spawnRing(hqPt.x, hqPt.y, 160, '#ef4444', 1.05);
    this.spawnExplosion(hqPt.x, hqPt.y, 82, '#f97316', true);
    this.spawnExplosion(x, y, 52, '#ef4444', false);
    this.spawnFloatingText(
      hqPt.x - 36,
      hqPt.y - 42,
      byBoss ? '💥 BOSS DESTROYED THE WHITE HOUSE!' : '💥 WHITE HOUSE DESTROYED!',
      '#f87171'
    );
    this.setKimReaction(
      'excited',
      byBoss
        ? 'MY BOSS JUST BLEW THE WHITE HOUSE TO SMITHERS!! TOTAL VICTORY!! HAHAHA!'
        : 'THE WHITE HOUSE HAS EXPLODED!! VICTORY IS MINE!! HAHAHA!',
      true
    );
    this.playSound('nuke_boom');
    this.emitHUD(true);
  }

  /**
   * Advances manual non-homing White House Roof Autocannon rounds.
   * Requires real player aim & shot-leading against distant moving Ground & Air targets!
   */
  private updateWhiteHouseBullets(dt: number): void {
    if (this.whBullets.length === 0) return;
    const maxW = this.map.cols * this.map.tileSize + 40;
    const maxH = this.map.rows * this.map.tileSize + 40;
    const remaining: WhiteHouseBullet[] = [];

    for (const b of this.whBullets) {
      b.life -= dt;
      if (b.life <= 0) continue;

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 6) b.trail.shift();

      if (b.x < -40 || b.x > maxW || b.y < -40 || b.y > maxH) continue;

      let hit = false;
      for (const enemy of this.enemies) {
        if (!enemy.alive) continue;
        const hitRadius = ENEMY_MAP[enemy.enemyId].radius * (enemy.isWaveBoss ? 1.45 : 1.0) + 15;
        const dSq = (enemy.x - b.x) ** 2 + (enemy.y - b.y) ** 2;
        if (dSq <= hitRadius * hitRadius) {
          this.applyDamage(enemy, b.damage, b.armorPierce);
          // Crisp golden bullet impact spark!
          for (let i = 0; i < 4; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = 35 + Math.random() * 55;
            this.particles.push({
              x: b.x,
              y: b.y,
              vx: Math.cos(a) * s,
              vy: Math.sin(a) * s,
              life: 0.16,
              maxLife: 0.16,
              size: 2.6,
              color: i % 2 === 0 ? '#fde047' : '#fb923c',
              kind: 'spark',
            });
          }
          hit = true;
          break;
        }
      }

      if (!hit) remaining.push(b);
    }

    this.whBullets = remaining;
  }

  private updateWhiteHouseMissiles(dt: number): void {
    if (this.whiteHouseMissiles.length === 0) return;

    const remaining: WhiteHouseMissile[] = [];
    for (const m of this.whiteHouseMissiles) {
      const prevVisX = m.x;
      const prevVisY = m.y - m.lift;

      m.progress = Math.min(1, m.progress + dt / m.duration);
      const t = m.progress;
      const dist = Math.hypot(m.targetX - m.startX, m.targetY - m.startY);
      const peakLift = m.isNuke ? Math.min(220, 115 + dist * 0.2) : Math.min(135, 58 + dist * 0.14);

      m.x = m.startX + (m.targetX - m.startX) * t;
      m.y = m.startY + (m.targetY - m.startY) * t;
      m.lift = Math.sin(t * Math.PI) * peakLift;

      const curVisX = m.x;
      const curVisY = m.y - m.lift;
      m.angle = Math.atan2(curVisY - prevVisY, curVisX - prevVisX);

      m.trail.push({ x: m.x, y: m.y, lift: m.lift });
      if (m.trail.length > (m.isNuke ? 46 : 36)) m.trail.shift();

      m.smokeTimer += dt;
      if (m.smokeTimer >= 0.013) {
        m.smokeTimer = 0;
        const tailX = curVisX - Math.cos(m.angle) * 15;
        const tailY = curVisY - Math.sin(m.angle) * 15;
        this.particles.push({
          x: tailX,
          y: tailY,
          vx: (Math.random() - 0.5) * 24 - Math.cos(m.angle) * 18,
          vy: (Math.random() - 0.5) * 24 - Math.sin(m.angle) * 18,
          life: m.isNuke ? 1.1 : 0.75,
          maxLife: m.isNuke ? 1.1 : 0.75,
          size: m.isNuke ? 9 : 6,
          color: m.isNuke ? 'rgba(254, 240, 138, 0.75)' : 'rgba(232, 236, 240, 0.78)',
          kind: 'smoke',
        });
      }

      if (m.progress >= 1) {
        if (m.isNuke) {
          this.detonateTacticalNuke(m);
        } else {
          this.detonateAreaStrike(m.targetX, m.targetY, m.blastRadius, m.damage, '#f97316', true);
          this.playSound('tomahawk_boom');
        }
      } else {
        remaining.push(m);
      }
    }

    this.whiteHouseMissiles = remaining;
  }

  /**
   * EPIC TACTICAL NUKE DETONATION:
   * - Full-screen blinding thermonuclear flash + huge shockwave across the ENTIRE map
   * - Vaporizes enemies across the battlefield (colossal damage to bosses!)
   * - Rising animated 2.5D Mushroom Cloud
   * - Spawns a lingering Radioactive Fallout Zone damaging & slowing all future enemies!
   */
  private detonateTacticalNuke(m: WhiteHouseMissile): void {
    this.nukeFlash = 1.0;
    this.screenShake = 24;

    // Massive map-wide nuclear blast destroys everything (or deals 4800+ to super-bosses!)
    let vaporized = 0;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      this.applyDamage(enemy, m.damage, 1.0);
      vaporized += 1;
    }

    // Colossal expanding nuclear shockwaves
    this.spawnRing(m.targetX, m.targetY, 560, '#ffffff', 0.95);
    this.spawnRing(m.targetX, m.targetY, 420, '#fef08a', 0.85);
    this.spawnRing(m.targetX, m.targetY, 260, '#f97316', 0.75);

    this.explosionGlows.push({
      x: m.targetX,
      y: m.targetY,
      radius: 260,
      life: 1.1,
      maxLife: 1.1,
      color: '#facc15',
    });

    // Huge permanent ground-zero scorch crater
    this.scorchMarks.push({
      x: m.targetX,
      y: m.targetY,
      radius: 68,
      alpha: 0.72,
    });

    // Towering Animated Mushroom Cloud!
    this.mushroomClouds.push({
      x: m.targetX,
      y: m.targetY,
      age: 0,
      duration: 4.5,
      scale: 1.0,
    });

    // Lingering Radioactive Fallout Zone (16s of continuous radiation DPS & 35% slow!)
    this.radiationZones.push({
      uid: nextUid('rad'),
      x: m.targetX,
      y: m.targetY,
      radius: this.map.tileSize * 4.4,
      life: 16.0,
      maxLife: 16.0,
      dps: 95 + this.wave * 15,
    });

    // Massive fiery debris burst
    for (let i = 0; i < 36; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 220;
      this.particles.push({
        x: m.targetX + (Math.random() - 0.5) * 24,
        y: m.targetY + (Math.random() - 0.5) * 24,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        life: 0.9 + Math.random() * 0.7,
        maxLife: 1.6,
        size: 8 + Math.random() * 12,
        color: i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#f97316' : 'rgba(40, 38, 36, 0.75)',
        kind: i % 3 === 2 ? 'smoke' : 'fire',
      });
    }

    this.spawnFloatingText(m.targetX, m.targetY - 38, `☢ GROUND ZERO (${vaporized} HIT)`, '#bef264');
    this.setKimReaction('panicked', 'MY ENTIRE ARMY... VAPORIZED!! AND NOW THERE IS RADIATION?!', true);
    this.playSound('nuke_boom');
    this.hudDirty = true;
  }

  private updateActiveStrikes(dt: number): void {
    if (this.activeStrikes.length === 0) return;

    const mapW = this.map.cols * this.map.tileSize;
    const remaining: ActiveStrikeInstance[] = [];

    for (const s of this.activeStrikes) {
      s.progress = Math.min(1, s.progress + dt / s.duration);
      const t = s.progress;

      if (s.strikeId === 'a10_strafe') {
        s.planeX = -120 + (mapW + 240) * t;
        const slope = 0.22;
        s.planeY = s.targetY + (s.planeX - s.targetX) * slope;
        s.angle = Math.atan2(slope, 1);

        const totalBursts = 6;
        if (t >= 0.22 && t <= 0.76) {
          const stepIndex = Math.min(totalBursts, Math.floor(((t - 0.22) / 0.54) * totalBursts) + 1);
          while (s.triggeredSteps < stepIndex) {
            const frac = s.triggeredSteps / (totalBursts - 1) - 0.5;
            const ix = s.targetX + frac * 240;
            const iy = s.targetY + frac * 240 * slope;
            this.detonateAreaStrike(ix, iy, s.blastRadius, s.damage, '#facc15', false);
            this.playSound('explosion');
            s.triggeredSteps += 1;
          }
        }
      } else if (s.strikeId === 'b2_carpet') {
        s.planeX = -140 + (mapW + 280) * t;
        s.planeY = s.targetY;
        s.angle = 0;

        const totalBombs = 6;
        if (t >= 0.24 && t <= 0.82) {
          const stepIndex = Math.min(totalBombs, Math.floor(((t - 0.24) / 0.58) * totalBombs) + 1);
          while (s.triggeredSteps < stepIndex) {
            const frac = s.triggeredSteps / (totalBombs - 1) - 0.5;
            const ix = s.targetX + frac * 290;
            const iy = s.targetY + (Math.random() - 0.5) * 26;
            this.detonateAreaStrike(ix, iy, s.blastRadius, s.damage, '#ef4444', true);
            this.playSound('tomahawk_boom');
            s.triggeredSteps += 1;
          }
        }
      } else if (s.strikeId === 'orbital_laser') {
        if (t >= 0.3 && t <= 0.96) {
          const totalTicks = 5;
          const stepIndex = Math.min(totalTicks, Math.floor(((t - 0.3) / 0.65) * totalTicks) + 1);
          while (s.triggeredSteps < stepIndex) {
            this.screenShake = Math.max(this.screenShake, 11);
            this.spawnRing(s.targetX, s.targetY, s.blastRadius * 1.1, '#38bdf8', 0.34);
            this.explosionGlows.push({
              x: s.targetX,
              y: s.targetY,
              radius: s.blastRadius * 1.35,
              life: 0.3,
              maxLife: 0.3,
              color: '#38bdf8',
            });

            const rSq = s.blastRadius * s.blastRadius;
            for (const enemy of this.enemies) {
              if (!enemy.alive) continue;
              if ((enemy.x - s.targetX) ** 2 + (enemy.y - s.targetY) ** 2 <= rSq) {
                this.applyDamage(enemy, s.damage / totalTicks, 1.0);
                enemy.slowFactor = Math.max(enemy.slowFactor, 0.55);
                enemy.slowTimer = Math.max(enemy.slowTimer, 4.0);
                enemy.revealedTimer = Math.max(enemy.revealedTimer, 4.0);
              }
            }
            s.triggeredSteps += 1;
          }
        }
      }

      if (s.progress < 1) remaining.push(s);
    }

    this.activeStrikes = remaining;
  }

  private detonateAreaStrike(
    x: number,
    y: number,
    blastRadius: number,
    damage: number,
    color: string,
    heavy: boolean
  ): void {
    const rSq = blastRadius * blastRadius;
    let hits = 0;

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const distSq = (enemy.x - x) ** 2 + (enemy.y - y) ** 2;
      if (distSq <= rSq) {
        const falloff = distSq <= rSq * 0.45 ? 1.0 : 0.78;
        this.applyDamage(enemy, damage * falloff, 1.0);
        hits += 1;
      }
    }

    this.screenShake = Math.max(this.screenShake, heavy ? 13 : 6);
    this.spawnRing(x, y, blastRadius * 1.12, '#e0f2fe', 0.38);
    this.spawnRing(x, y, blastRadius * 0.9, color, 0.44);
    this.spawnExplosion(x, y, blastRadius * (heavy ? 0.65 : 0.48), color, true);

    this.explosionGlows.push({
      x,
      y,
      radius: blastRadius * (heavy ? 1.4 : 1.0),
      life: heavy ? 0.5 : 0.3,
      maxLife: heavy ? 0.5 : 0.3,
      color,
    });

    if (heavy && hits > 0) {
      this.spawnFloatingText(x, y - 22, `DIRECT HIT (${hits})`, '#fde047');
    }
    this.hudDirty = true;
  }

  private detonateProjectile(p: Projectile, directTarget?: ActiveEnemy): void {
    const sourceTower = this.towers.find((t) => t.uid === p.sourceTowerUid);

    if (p.splashRadius > 0) {
      const rSq = p.splashRadius * p.splashRadius;
      for (const enemy of this.enemies) {
        if (!enemy.alive) continue;
        if (p.domain === 'ground' && enemy.domain !== 'ground') continue;
        if (p.domain === 'air' && enemy.domain !== 'air') continue;

        const distSq = (enemy.x - p.x) ** 2 + (enemy.y - p.y) ** 2;
        if (distSq <= rSq) {
          const falloff = distSq <= rSq * 0.35 ? 1 : 0.75;
          this.applyDamage(enemy, p.damage * falloff, p.armorPierce, sourceTower);
        }
      }

      const blastRadius =
        p.kind === 'shell'
          ? Math.max(30, p.splashRadius * 0.85)
          : p.kind === 'missile'
            ? Math.max(24, p.splashRadius * 0.9)
            : Math.max(16, p.splashRadius * 0.72);

      this.spawnExplosion(p.x, p.y, blastRadius, p.color, p.domain !== 'air' && p.kind !== 'flak');
      if (p.kind === 'shell' || p.kind === 'missile') this.playSound('explosion');
    } else if (directTarget && directTarget.alive) {
      this.applyDamage(directTarget, p.damage, p.armorPierce, sourceTower);
      this.spawnExplosion(p.x, p.y, 13, p.color, false);
    } else {
      this.spawnExplosion(p.x, p.y, 12, p.color, false);
    }
  }

  private applyDamage(
    enemy: ActiveEnemy,
    rawDamage: number,
    armorPierce: number,
    sourceTower?: PlacedTower
  ): void {
    if (!enemy.alive) return;

    const effectiveArmor = enemy.armor * (1 - Math.min(1, Math.max(0, armorPierce)));
    const bossShieldMult = (enemy.bossShieldTimer ?? 0) > 0 ? 0.5 : 1.0;

    // Aegis Shield APC Aura: nearby ground Russian units receive 40% damage reduction!
    let auraShieldMult = 1.0;
    if (enemy.domain === 'ground' && enemy.enemyId !== 'shield_apc') {
      const auraSq = (this.map.tileSize * 2.9) ** 2;
      for (const other of this.enemies) {
        if (!other.alive || other.enemyId !== 'shield_apc') continue;
        if ((other.x - enemy.x) ** 2 + (other.y - enemy.y) ** 2 <= auraSq) {
          auraShieldMult = 0.6;
          break;
        }
      }
    }

    const finalDamage = Math.max(1, rawDamage * (1 - effectiveArmor) * bossShieldMult * auraShieldMult);
    enemy.hp -= finalDamage;
    enemy.hitFlash = 1;

    if (effectiveArmor >= 0.45) this.playSound('hit_armor');
    if (sourceTower) sourceTower.damageDealt += Math.round(finalDamage);

    if (enemy.hp <= 0) {
      enemy.alive = false;
      const cfg = ENEMY_MAP[enemy.enemyId];
      const isBoss = Boolean(enemy.isWaveBoss || cfg.traits.includes('boss'));
      const totalBounty = isBoss ? cfg.bounty + 85 + this.wave * 24 : cfg.bounty;
      this.funds += totalBounty;
      this.kills += 1;
      if (sourceTower) sourceTower.kills += 1;

      if (isBoss) {
        // EPIC MULTI-STAGE ANIMATED BOSS DESTRUCTION EFFECT!
        this.bossDeaths.push({
          x: enemy.x,
          y: enemy.y,
          isAir: enemy.domain === 'air',
          age: 0,
          duration: 2.35,
          color: enemy.isWaveBoss ? '#facc15' : cfg.accentColor,
        });
        this.screenShake = Math.max(this.screenShake, 18);
        this.spawnRing(enemy.x, enemy.y, 165, '#ffffff', 0.65);
        this.spawnRing(enemy.x, enemy.y, 130, '#facc15', 0.78);
        this.spawnRing(enemy.x, enemy.y, 95, '#ef4444', 0.85);
        this.spawnExplosion(enemy.x, enemy.y, 64, '#f97316', enemy.domain === 'ground');
        this.spawnExplosion(enemy.x + 18, enemy.y - 12, 38, '#facc15', false);
        this.spawnExplosion(enemy.x - 16, enemy.y + 14, 38, '#ef4444', false);
        this.spawnFloatingText(enemy.x, enemy.y - 26, `★ BOSS DESTROYED! +$${totalBounty} ★`, '#fde047');
        this.setObamaCallout('BOSS DOWN!!');
        this.setKimReaction(
          'panicked',
          `NOOO!! MY ${(enemy.bossTitle ?? cfg.shortName).toUpperCase()} EXPLODED INTO A MILLION PIECES!!`,
          true
        );
        this.playSound('tomahawk_boom');
      } else {
        this.spawnFloatingText(enemy.x, enemy.y - 12, `+$${totalBounty}`, '#fde047');
        this.spawnExplosion(enemy.x, enemy.y, 20, cfg.accentColor, cfg.domain === 'ground');
        if (cfg.domain === 'air' || cfg.armor >= 0.35) {
          this.playSound('explosion');
        }
      }

      // Explosive Demolition Truck detonates on death, damaging nearby frontline US towers!
      if (cfg.traits.includes('explosive')) {
        const blastR = this.map.tileSize * 2.25;
        this.spawnRing(enemy.x, enemy.y, blastR, '#facc15', 0.45);
        this.spawnExplosion(enemy.x, enemy.y, 44, '#f97316', true);
        this.spawnFloatingText(enemy.x, enemy.y - 24, '💥 DEMO BLAST!', '#fb923c');
        this.screenShake = Math.max(this.screenShake, 9);
        for (const tw of this.towers) {
          if (tw.repairTimer > 0) continue;
          if ((tw.x - enemy.x) ** 2 + (tw.y - enemy.y) ** 2 <= blastR * blastR) {
            this.damageTowerDirect(tw, 68, 0, '#f97316');
          }
        }
        this.playSound('tomahawk_boom');
      }

      if (cfg.spawnOnDeath) {
        for (let i = 0; i < cfg.spawnOnDeath.count; i++) {
          const jitter = (i - (cfg.spawnOnDeath.count - 1) / 2) * 12;
          this.spawnEnemy(cfg.spawnOnDeath.enemyId, 0, {
            x: enemy.x - Math.cos(enemy.angle) * jitter,
            y: enemy.y - Math.sin(enemy.angle) * jitter,
            waypointIndex: enemy.waypointIndex,
            pathProgress: Math.max(0, enemy.pathProgress - Math.abs(jitter)),
          });
        }
      }

      this.hudDirty = true;
    }
  }

  private spawnExplosion(x: number, y: number, radius: number, color: string, addScorch = true): void {
    this.spawnRing(x, y, radius * 1.2, '#ffffff', 0.22);
    this.spawnRing(x, y, radius * 0.95, color, 0.34);

    this.explosionGlows.push({
      x,
      y,
      radius: Math.max(22, radius * 1.9),
      life: radius >= 22 ? 0.36 : 0.2,
      maxLife: radius >= 22 ? 0.36 : 0.2,
      color,
    });
    if (this.explosionGlows.length > 32) this.explosionGlows.shift();

    if (addScorch && radius >= 16) {
      this.scorchMarks.push({
        x,
        y,
        radius: Math.min(26, radius * 0.65),
        alpha: 0.48,
      });
      if (this.scorchMarks.length > 60) this.scorchMarks.shift();
    }

    const fireCount = Math.min(8, Math.max(3, Math.floor(radius / 4.5)));
    for (let i = 0; i < fireCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 14 + Math.random() * (radius * 1.2);
      this.particles.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.22 + Math.random() * 0.16,
        maxLife: 0.38,
        size: 5 + Math.random() * (radius * 0.24),
        color: i % 2 === 0 ? color : '#fef08a',
        kind: 'fire',
      });
    }

    const smokeCount = Math.min(7, Math.max(3, Math.floor(radius / 5.5)));
    for (let i = 0; i < smokeCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 10 + Math.random() * (radius * 0.95);
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 12,
        life: 0.5 + Math.random() * 0.35,
        maxLife: 0.85,
        size: 5.5 + Math.random() * (radius * 0.26),
        color: 'rgba(28, 28, 30, 0.62)',
        kind: 'smoke',
      });
    }

    const debrisCount = Math.min(12, Math.max(5, Math.floor(radius / 2.8)));
    for (let i = 0; i < debrisCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 42 + Math.random() * (radius * 3.0);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.24 + Math.random() * 0.24,
        maxLife: 0.48,
        size: 2 + Math.random() * 2.4,
        color: i % 2 === 0 ? color : '#fef08a',
        kind: 'debris',
        rotation: Math.random() * Math.PI,
      });
    }
  }

  private spawnRing(x: number, y: number, radius: number, color: string, duration: number): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      life: duration,
      maxLife: duration,
      size: radius,
      color,
      kind: 'ring',
    });
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -24,
      text,
      color,
      life: 0.92,
      maxLife: 0.92,
    });
  }

  private updateEffects(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt;
      if (p.kind !== 'ring') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
      }
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const lb of this.laserBeams) lb.life -= dt;
    this.laserBeams = this.laserBeams.filter((lb) => lb.life > 0);

    for (const mc of this.mushroomClouds) mc.age += dt;
    this.mushroomClouds = this.mushroomClouds.filter((mc) => mc.age < mc.duration);

    for (const bd of this.bossDeaths) bd.age += dt;
    this.bossDeaths = this.bossDeaths.filter((bd) => bd.age < bd.duration);

    for (const ft of this.floatingTexts) {
      ft.life -= dt;
      ft.y += ft.vy * dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);

    for (const g of this.explosionGlows) g.life -= dt;
    this.explosionGlows = this.explosionGlows.filter((g) => g.life > 0);
  }
}
