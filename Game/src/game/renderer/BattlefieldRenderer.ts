import { ENEMY_MAP } from '../../data/enemies';
import { TOWER_MAP } from '../../data/towers';
import { GameEngine } from '../engine/GameEngine';
import { ActiveEnemy, GridCoord, MapBiome, PlacedTower, TowerId, WeatherType } from '../types';

export interface RenderInteractionState {
  placingTowerId: TowerId | null;
  repairMode: boolean;
  hoverTile: GridCoord | null;
  highlightAirCorridors: boolean;
}

const TERRAIN_SUPERSAMPLE = 2;

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Smooth tileable 2D value noise for organic multi-octave terrain textures */
function tileNoise2D(x: number, y: number, period: number, seedOffset = 0): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const hash = (gx: number, gy: number) => {
    const px = ((gx % period) + period) % period;
    const py = ((gy % period) + period) % period;
    return seededRand(px * 37.3 + py * 91.7 + seedOffset);
  };

  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbmTileable(nx: number, ny: number, baseFreq: number, seedOffset = 0): number {
  let sum = 0;
  let amp = 0.5;
  let freq = baseFreq;
  let norm = 0;
  for (let o = 0; o < 4; o++) {
    sum += tileNoise2D(nx * freq, ny * freq, freq, seedOffset + o * 17.3) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

interface RainSplash {
  x: number;
  y: number;
  phase: number;
  speed: number;
}

interface WeatherParticle {
  x: number;
  y: number;
  speed: number;
  length: number;
  size: number;
  alpha: number;
  drift: number;
}

interface AmbientBird {
  x: number;
  y: number;
  vx: number;
  vy: number;
  wingPhase: number;
  scale: number;
}

export class BattlefieldRenderer {
  private terrainCache: HTMLCanvasElement | null = null;
  private cachedMapId: string | null = null;

  private grassPattern: CanvasPattern | null = null;
  private sandPattern: CanvasPattern | null = null;
  private rockPattern: CanvasPattern | null = null;
  private concretePattern: CanvasPattern | null = null;

  private weatherParticles: WeatherParticle[] = [];
  private rainSplashes: RainSplash[] = [];
  private birds: AmbientBird[] = [];
  private weatherInitialized = false;

  public render(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    interaction: RenderInteractionState
  ): void {
    const { cols, rows, tileSize } = engine.map;
    const width = cols * tileSize;
    const height = rows * tileSize;

    if (!this.weatherInitialized) {
      this.initAmbientAndWeather(width, height);
      this.weatherInitialized = true;
    }

    if (!this.terrainCache || this.cachedMapId !== engine.map.id) {
      this.initMaterialPatterns(engine.map.biome);
      this.terrainCache = this.buildTerrainCache(engine);
      this.cachedMapId = engine.map.id;
    }

    ctx.save();

    if (engine.screenShake > 0.2) {
      const mag = engine.screenShake * 0.7;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // 1. Supersampled zoomed-out 2.5D terrain, sunken canyon, scenery & White House
    ctx.drawImage(this.terrainCache, 0, 0, width, height);

    // 2. Alive environment: sparkling water, roadside beacons, birds & Animated President Obama on White House!
    this.drawAnimatedEnvironment(ctx, engine, width, height);

    // 3. Persistent battle scorch craters & lingering Nuclear Radiation Fallout Zones
    this.drawScorchMarks(ctx, engine);
    this.drawRadiationZones(ctx, engine);

    // 4. Open build zone highlights ONLY when actively placing a tower
    if (interaction.placingTowerId) {
      this.drawPlacementOverlay(ctx, engine, interaction.placingTowerId, interaction.hoverTile);
    }

    // 5. Direct aerial flight corridors
    const hasAirEnemies = engine.enemies.some((e) => e.domain === 'air');
    const placingAA =
      interaction.placingTowerId === 'sam_launcher' ||
      interaction.placingTowerId === 'helios_laser' ||
      interaction.placingTowerId === 'ciws' ||
      interaction.placingTowerId === 'laser_turret' ||
      interaction.placingTowerId === 'reaper_pad' ||
      interaction.placingTowerId === 'mg_nest' ||
      interaction.placingTowerId === 'ew_radar';
    if (hasAirEnemies || placingAA || interaction.highlightAirCorridors) {
      this.drawAirCorridors(ctx, engine, placingAA || interaction.highlightAirCorridors ? 0.78 : 0.34);
    }

    // 6. EW / Radar & Supply Depot engineering auras
    this.drawSupportAuras(ctx, engine);

    // 7. Selected tower range ring
    if (engine.selectedTowerUid && !interaction.placingTowerId) {
      const sel = engine.towers.find((t) => t.uid === engine.selectedTowerUid);
      if (sel) this.drawTowerRangeRing(ctx, engine, sel);
    }

    // 8. Ground enemies moving through the canyon
    for (const enemy of engine.enemies) {
      if (enemy.domain === 'ground') {
        this.drawEnemy(ctx, enemy);
      }
    }

    // 9. Distinct animated 2.5D US Defense Towers (with HP bars & repair overlays)
    for (const tower of engine.towers) {
      this.drawTower(ctx, engine, tower, tower.uid === engine.selectedTowerUid);
    }

    // 10. Hostile enemy return-fire bolts, friendly missiles & instant HELIOS laser beams!
    this.drawEnemyProjectiles(ctx, engine);
    this.drawProjectiles(ctx, engine);
    this.drawLaserBeams(ctx, engine);

    // 11. Air enemies flying overhead
    for (const enemy of engine.enemies) {
      if (enemy.domain === 'air') {
        this.drawEnemy(ctx, enemy);
      }
    }

    // 12. White House Tomahawk Cruise Missiles & Presidential Active Strikes (A-10, B-2, Orbital Beam!)
    this.drawWhiteHouseMissiles(ctx, engine);
    this.drawActiveStrikes(ctx, engine, height);

    // 13. Smoke, fireballs, shrapnel, rings & brass casings
    this.drawParticles(ctx, engine);

    // 14. Additive fiery starburst explosions & Towering 2.5D Nuclear Mushroom Clouds!
    this.drawExplosionGlows(ctx, engine);
    this.drawMushroomClouds(ctx, engine);

    // 15. Placement ghost preview OR Field Repair targeting overlay
    if (interaction.placingTowerId && interaction.hoverTile) {
      this.drawPlacementGhost(ctx, engine, interaction.placingTowerId, interaction.hoverTile);
    } else if (interaction.repairMode) {
      this.drawRepairModeOverlay(ctx, engine, interaction.hoverTile);
    }

    // 16. Dynamic Weather System
    this.drawWeather(ctx, engine, width, height);

    // 16b. Blinding full-screen thermonuclear flash!
    if (engine.nukeFlash > 0.01) {
      ctx.fillStyle = `rgba(255, 252, 224, ${Math.min(0.92, engine.nukeFlash * 0.92)})`;
      ctx.fillRect(0, 0, width, height);
    }

    // 17. Floating combat text (bounties, repairs, callouts)
    this.drawFloatingTexts(ctx, engine);

    // 18. Cinematic sunlit vignette
    const vig = ctx.createRadialGradient(
      width * 0.45,
      height * 0.42,
      Math.min(width, height) * 0.44,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.76
    );
    vig.addColorStop(0, 'rgba(255, 250, 225, 0.03)');
    vig.addColorStop(0.7, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(6, 10, 7, 0.4)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    ctx.restore();
  }

  private initAmbientAndWeather(width: number, height: number): void {
    this.weatherParticles = [];
    for (let i = 0; i < 190; i++) {
      const depth = 0.45 + Math.random() * 0.85;
      this.weatherParticles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        speed: 440 * depth,
        length: 12 + depth * 18,
        size: 1.1 + depth * 1.8,
        alpha: 0.22 + depth * 0.36,
        drift: 0.4 + Math.random() * 0.6,
      });
    }

    this.rainSplashes = [];
    for (let i = 0; i < 46; i++) {
      this.rainSplashes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        phase: Math.random(),
        speed: 1.6 + Math.random() * 1.6,
      });
    }

    // Ambient soaring flocks of tiny birds across the zoomed-out theater
    this.birds = [];
    for (let i = 0; i < 7; i++) {
      this.birds.push({
        x: Math.random() * width,
        y: 60 + Math.random() * (height - 120),
        vx: 24 + Math.random() * 18,
        vy: -5 + Math.random() * 10,
        wingPhase: Math.random() * Math.PI * 2,
        scale: 0.75 + Math.random() * 0.45,
      });
    }
  }

  private initMaterialPatterns(biome: MapBiome): void {
    const makeTexture = (
      size: number,
      pixelFn: (x: number, y: number, fbmA: number, fbmB: number, grain: number) => [number, number, number]
    ): CanvasPattern | null => {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d')!;
      const img = g.createImageData(size, size);
      const data = img.data;

      for (let y = 0; y < size; y++) {
        const ny = y / size;
        for (let x = 0; x < size; x++) {
          const nx = x / size;
          const idx = (y * size + x) * 4;
          const fbmA = fbmTileable(nx, ny, 4, 11.1);
          const fbmB = fbmTileable(nx, ny, 8, 73.7);
          const grain = seededRand(x * 1.91 + y * 63.7);
          const [r, gr, b] = pixelFn(x, y, fbmA, fbmB, grain);
          data[idx] = Math.max(0, Math.min(255, r));
          data[idx + 1] = Math.max(0, Math.min(255, gr));
          data[idx + 2] = Math.max(0, Math.min(255, b));
          data[idx + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
      return g.createPattern(c, 'repeat');
    };

    if (biome === 'winter') {
      this.grassPattern = makeTexture(192, (_x, _y, fA, fB, g) => {
        const drift = (fA - 0.5) * 42 + (fB - 0.5) * 20;
        const sparkle = g > 0.985 ? 28 : (g - 0.5) * 16;
        // Exposed slate-tundra rock showing through thin snow patches
        if (fA < 0.27) {
          const rock = (fB - 0.5) * 24 + (g - 0.5) * 20;
          return [112 + rock, 124 + rock, 138 + rock];
        }
        return [186 + drift + sparkle, 200 + drift + sparkle, 214 + drift * 0.9 + sparkle];
      });
      this.sandPattern = makeTexture(160, (_x, _y, fA, fB, g) => {
        const slush = (fA - 0.5) * 32 + (fB - 0.5) * 16 + (g - 0.5) * 22;
        return [116 + slush, 126 + slush, 138 + slush];
      });
      this.rockPattern = makeTexture(128, (_x, y, fA, fB, g) => {
        const strata = Math.sin(y * 0.45 + fA * 6.5) * 18 + (fB - 0.5) * 22;
        const grit = (g - 0.5) * 26;
        return [96 + strata + grit, 108 + strata + grit, 124 + strata + grit];
      });
    } else if (biome === 'desert') {
      this.grassPattern = makeTexture(192, (x, y, fA, fB, g) => {
        const ripple = Math.sin(x * 0.14 + y * 0.08 + fA * 7) * 10;
        const clay = (fA - 0.5) * 46 + (fB - 0.5) * 24 + (g - 0.5) * 22;
        return [178 + clay + ripple, 132 + clay * 0.82 + ripple * 0.8, 82 + clay * 0.55 + ripple * 0.45];
      });
      this.sandPattern = makeTexture(160, (x, y, fA, fB, g) => {
        const wave = Math.sin(x * 0.18 + y * 0.12 + fA * 5) * 8;
        const m = (fA - 0.5) * 36 + (fB - 0.5) * 18 + (g - 0.5) * 24;
        return [218 + m + wave, 182 + m * 0.9 + wave * 0.85, 124 + m * 0.65 + wave * 0.55];
      });
      this.rockPattern = makeTexture(128, (_x, y, fA, fB, g) => {
        const strata = Math.sin(y * 0.5 + fA * 6) * 24 + (fB - 0.5) * 26;
        const grit = (g - 0.5) * 28;
        return [150 + strata + grit, 84 + strata * 0.68 + grit * 0.7, 52 + strata * 0.45 + grit * 0.55];
      });
    } else if (biome === 'urban') {
      this.grassPattern = makeTexture(192, (_x, _y, fA, fB, g) => {
        const m = (fA - 0.5) * 30 + (fB - 0.5) * 18 + (g - 0.5) * 24;
        // Subtle moss / weed patches breaking through concrete
        const moss = fA > 0.66 ? (fA - 0.66) * 55 : 0;
        return [88 + m - moss * 0.35, 94 + m + moss * 0.55, 86 + m - moss * 0.45];
      });
      this.sandPattern = makeTexture(160, (_x, _y, fA, fB, g) => {
        const tarmac = (fA - 0.5) * 24 + (fB - 0.5) * 14 + (g - 0.5) * 20;
        return [62 + tarmac, 66 + tarmac, 72 + tarmac];
      });
      this.rockPattern = makeTexture(128, (_x, y, fA, fB, g) => {
        const strata = Math.sin(y * 0.55 + fA * 4) * 14 + (fB - 0.5) * 18;
        const grit = (g - 0.5) * 24;
        return [102 + strata + grit, 100 + strata + grit, 96 + strata + grit];
      });
    } else {
      // Lush realistic Eastern European steppe meadow with sunlit moss, soil mottling & grass depth
      this.grassPattern = makeTexture(192, (_x, _y, fA, fB, g) => {
        const patch = (fA - 0.5) * 46;
        const fine = (fB - 0.5) * 26;
        const blade = (g - 0.5) * 24;
        // Occasional warm earthy soil or clover undertone
        const earthMix = fA < 0.32 ? (0.32 - fA) * 70 : 0;
        return [
          82 + patch + fine * 0.8 + blade * 0.8 + earthMix * 0.85,
          114 + patch * 1.15 + fine * 1.1 + blade * 0.9 - earthMix * 0.25,
          44 + patch * 0.55 + fine * 0.55 + blade * 0.6 + earthMix * 0.25,
        ];
      });
      this.sandPattern = makeTexture(160, (_x, _y, fA, fB, g) => {
        const soil = (fA - 0.5) * 40 + (fB - 0.5) * 22;
        const pebble = g > 0.96 ? -36 : g > 0.92 ? 26 : (g - 0.5) * 26;
        return [196 + soil + pebble, 170 + soil * 0.92 + pebble * 0.9, 118 + soil * 0.72 + pebble * 0.75];
      });
      this.rockPattern = makeTexture(128, (_x, y, fA, fB, g) => {
        const strata = Math.sin(y * 0.52 + fA * 6.5) * 22 + (fB - 0.5) * 26;
        const grit = (g - 0.5) * 30;
        return [116 + strata + grit, 94 + strata * 0.82 + grit * 0.85, 66 + strata * 0.62 + grit * 0.7];
      });
    }

    this.concretePattern = makeTexture(96, (_x, _y, fA, fB, g) => {
      const grain = (fA - 0.5) * 22 + (fB - 0.5) * 14 + (g - 0.5) * 20;
      return [154 + grain, 152 + grain, 144 + grain];
    });
  }

  private buildTerrainCache(engine: GameEngine): HTMLCanvasElement {
    const { cols, rows, tileSize, obstacles, biome } = engine.map;
    const width = cols * tileSize;
    const height = rows * tileSize;

    const canvas = document.createElement('canvas');
    canvas.width = width * TERRAIN_SUPERSAMPLE;
    canvas.height = height * TERRAIN_SUPERSAMPLE;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(TERRAIN_SUPERSAMPLE, TERRAIN_SUPERSAMPLE);

    // 1. Textured elevated plateau with multi-octave fBM material
    ctx.fillStyle = this.grassPattern ?? '#556f32';
    ctx.fillRect(0, 0, width, height);

    // Subtle directional sun relief across entire theater (warm sun from NW, cool depth to SE)
    const sunGrad = ctx.createLinearGradient(0, 0, width, height);
    if (biome === 'winter') {
      sunGrad.addColorStop(0, 'rgba(255, 252, 240, 0.14)');
      sunGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
      sunGrad.addColorStop(1, 'rgba(30, 58, 95, 0.18)');
    } else if (biome === 'desert') {
      sunGrad.addColorStop(0, 'rgba(255, 232, 175, 0.16)');
      sunGrad.addColorStop(0.55, 'rgba(255, 220, 160, 0)');
      sunGrad.addColorStop(1, 'rgba(78, 36, 16, 0.2)');
    } else {
      sunGrad.addColorStop(0, 'rgba(254, 249, 195, 0.12)');
      sunGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
      sunGrad.addColorStop(1, 'rgba(12, 26, 14, 0.22)');
    }
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, width, height);

    // Organic hill plateaus, soil erosion veins & lush meadow mottling
    for (let i = 0; i < 240; i++) {
      const px = seededRand(i * 3 + 1) * width;
      const py = seededRand(i * 3 + 2) * height;
      const rx = 24 + seededRand(i * 3 + 3) * 72;
      const ry = 16 + seededRand(i * 5 + 7) * 48;
      const rot = seededRand(i * 7 + 11) * Math.PI;
      const tone = seededRand(i * 11 + 13);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      const rg = ctx.createRadialGradient(-rx * 0.2, -ry * 0.2, 2, 0, 0, rx);
      if (biome === 'winter') {
        rg.addColorStop(0, tone < 0.5 ? 'rgba(241, 245, 249, 0.22)' : 'rgba(100, 122, 148, 0.18)');
        rg.addColorStop(1, 'rgba(150, 170, 190, 0)');
      } else if (biome === 'desert') {
        rg.addColorStop(0, tone < 0.45 ? 'rgba(232, 184, 118, 0.22)' : 'rgba(126, 66, 36, 0.22)');
        rg.addColorStop(1, 'rgba(160, 100, 60, 0)');
      } else if (biome === 'urban') {
        rg.addColorStop(0, tone < 0.5 ? 'rgba(54, 62, 52, 0.2)' : 'rgba(148, 148, 140, 0.16)');
        rg.addColorStop(1, 'rgba(80, 82, 78, 0)');
      } else {
        rg.addColorStop(
          0,
          tone < 0.35
            ? 'rgba(154, 182, 74, 0.22)'
            : tone < 0.72
              ? 'rgba(26, 48, 16, 0.24)'
              : 'rgba(126, 102, 58, 0.19)'
        );
        rg.addColorStop(1, 'rgba(50, 72, 30, 0)');
      }
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Subtle shaded topographic ridges / contour hills
    ctx.save();
    for (let i = 0; i < 14; i++) {
      const cx = seededRand(i * 23 + 3) * width;
      const cy = seededRand(i * 23 + 7) * height;
      const r0 = 36 + seededRand(i * 29 + 1) * 74;
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = k === 0 ? 'rgba(255, 255, 240, 0.065)' : 'rgba(10, 18, 8, 0.065)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r0 + k * 20, (r0 + k * 20) * 0.62, i * 0.45, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Rich biome ground micro-life: dense shaded grass tufts, wildflowers, clover, pebbles, cracks, snow stones
    for (let i = 0; i < 1250; i++) {
      const gx = seededRand(i * 17 + 1) * width;
      const gy = seededRand(i * 17 + 2) * height;
      const roll = seededRand(i * 19 + 5);
      if (biome === 'steppe') {
        if (roll > 0.945) {
          // Tiny wildflower clusters (daisy / buttercup / lavender)
          ctx.fillStyle =
            i % 3 === 0
              ? 'rgba(254, 240, 138, 0.78)'
              : i % 3 === 1
                ? 'rgba(248, 250, 252, 0.72)'
                : 'rgba(216, 180, 254, 0.65)';
          ctx.beginPath();
          ctx.arc(gx, gy, 1.4, 0, Math.PI * 2);
          ctx.arc(gx + 2.5, gy + 1.2, 1.1, 0, Math.PI * 2);
          ctx.fill();
        } else if (roll > 0.87) {
          // Small moss-covered ground pebble with tiny drop shadow
          ctx.fillStyle = 'rgba(18, 26, 12, 0.35)';
          ctx.beginPath();
          ctx.ellipse(gx + 1, gy + 1, 2.3, 1.5, 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(138, 136, 124, 0.65)';
          ctx.beginPath();
          ctx.ellipse(gx, gy, 2.1, 1.3, 0.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // 3-blade organic grass tuft with shadow base & sunlit tips
          ctx.strokeStyle = i % 3 === 0 ? 'rgba(30, 52, 16, 0.58)' : 'rgba(156, 186, 82, 0.44)';
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx - 2.6, gy - 4.2);
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx + 0.4, gy - 4.8);
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx + 2.7, gy - 3.6);
          ctx.stroke();
        }
      } else if (biome === 'desert') {
        if (roll > 0.91) {
          // Dry sagebrush tuft
          ctx.strokeStyle = 'rgba(92, 108, 52, 0.65)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx - 3, gy - 3.2);
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx + 2.8, gy - 3.5);
          ctx.stroke();
        } else {
          // Terracotta gravel / wind-blown sandstone flakes
          ctx.fillStyle = roll > 0.45 ? 'rgba(116, 66, 36, 0.42)' : 'rgba(240, 202, 146, 0.38)';
          ctx.beginPath();
          ctx.ellipse(gx, gy, 2.4, 1.3, roll * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (biome === 'urban') {
        if (roll > 0.88) {
          // Hairline concrete crack
          ctx.strokeStyle = 'rgba(26, 28, 28, 0.45)';
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx + 4, gy + 2.5);
          ctx.lineTo(gx + 7, gy + 1);
          ctx.stroke();
        } else {
          ctx.fillStyle = roll > 0.5 ? 'rgba(46, 52, 46, 0.38)' : 'rgba(162, 160, 152, 0.28)';
          ctx.fillRect(gx, gy, 2.6, 2);
        }
      } else {
        // Winter frost ridges, exposed dark pebbles & crystalline snow specks
        if (roll > 0.88) {
          ctx.fillStyle = 'rgba(71, 85, 105, 0.48)';
          ctx.beginPath();
          ctx.ellipse(gx, gy, 2.6, 1.5, 0.3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = roll > 0.45 ? 'rgba(255, 255, 255, 0.46)' : 'rgba(116, 144, 174, 0.32)';
          ctx.fillRect(gx, gy, 3.2, 1.5);
        }
      }
    }

    // Very faint tactical coordinate grid lines (clean zoomed-out RTS readability)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.028)';
    ctx.lineWidth = 0.7;
    for (let c = 0; c <= cols; c++) {
      ctx.beginPath();
      ctx.moveTo(c * tileSize, 0);
      ctx.lineTo(c * tileSize, height);
      ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * tileSize);
      ctx.lineTo(width, r * tileSize);
      ctx.stroke();
    }

    // 2. Carve the 2.5D Sunken Canyon Road
    this.drawSunkenCanyonRoad(ctx, engine);

    // 3. 2.5D Scenic Obstacles — Draw connected water first, then trees/boulders/ruins sorted top-to-bottom!
    const waterSet = new Set(
      obstacles.filter((o) => o.kind === 'water').map((o) => `${o.col},${o.row}`)
    );
    for (const obs of obstacles) {
      if (obs.kind === 'water') {
        this.drawConnectedWaterTile(ctx, obs.col, obs.row, tileSize, biome, waterSet);
      }
    }
    const sortedLandObs = obstacles
      .filter((o) => o.kind !== 'water')
      .sort((a, b) => a.row - b.row);
    for (const obs of sortedLandObs) {
      this.drawObstacle25D(ctx, obs.col, obs.row, tileSize, obs.kind, biome);
    }

    // 3b. Rich Military Battlefield Props (trenches, sandbag checkpoints, wrecked hulls, concrete barriers, cacti/trees, crosswalks!)
    this.drawRichMilitaryMapProps(ctx, engine);

    // 4. Hostile Staging Area & Iconic 2.5D White House
    this.drawSpawnZone(ctx, engine);
    this.drawWhiteHouseStatic(ctx, engine);

    return canvas;
  }

  private drawSunkenCanyonRoad(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const { cols, rows, tileSize: ts, biome } = engine.map;
    const isRoadTile = (c: number, r: number): boolean => {
      if (c < 0 || c >= cols || r < 0 || r >= rows) return false;
      const t = engine.grid[r][c];
      return t === 'road' || t === 'spawn' || t === 'hq';
    };

    const cliffH = 13;
    const rimColor =
      biome === 'winter'
        ? '#cbd5e1'
        : biome === 'desert'
          ? '#a87d4b'
          : biome === 'urban'
            ? '#737570'
            : '#526b2f';
    const rimColorBright =
      biome === 'winter'
        ? '#e2e8f0'
        : biome === 'desert'
          ? '#bd8f58'
          : biome === 'urban'
            ? '#848680'
            : '#5d7a36';

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!isRoadTile(c, r)) continue;
        ctx.fillStyle = this.sandPattern ?? '#cbb280';
        ctx.fillRect(c * ts - 1, r * ts - 1, ts + 2, ts + 2);
      }
    }

    // Convoy tread tracks & detailed worn gravel / asphalt surface along the canyon floor
    const pts = engine.roadPathPixels;
    if (pts.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Center crown wear highlight
      ctx.strokeStyle =
        biome === 'urban'
          ? 'rgba(234, 179, 8, 0.52)'
          : biome === 'winter'
            ? 'rgba(186, 204, 224, 0.25)'
            : 'rgba(242, 222, 178, 0.34)';
      ctx.lineWidth = biome === 'urban' ? 2.2 : ts * 0.42;
      if (biome === 'urban') ctx.setLineDash([10, 9]);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y + 3);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y + 3);
      ctx.stroke();
      ctx.setLineDash([]);

      // Deep dual armored vehicle tread ruts + subtle tread cleats
      for (const offset of [-7.5, 7.5]) {
        ctx.strokeStyle = biome === 'urban' ? 'rgba(22, 24, 28, 0.35)' : 'rgba(72, 54, 32, 0.34)';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y + 3 + offset * 0.58);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x + offset * 0.32, pts[i].y + 3 + offset * 0.58);
        }
        ctx.stroke();

        ctx.strokeStyle = biome === 'urban' ? 'rgba(15, 18, 22, 0.25)' : 'rgba(54, 40, 22, 0.32)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([2.2, 4.2]);
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y + 3 + offset * 0.58);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x + offset * 0.32, pts[i].y + 3 + offset * 0.58);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // Carve 2.5D cliff edges with layered rock crevices, gravel scree & overhanging grass tufts
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!isRoadTile(c, r)) continue;
        const x = c * ts;
        const y = r * ts;
        const seed = r * 53 + c * 19;

        const openN = isRoadTile(c, r - 1);
        const openS = isRoadTile(c, r + 1);
        const openW = isRoadTile(c - 1, r);
        const openE = isRoadTile(c + 1, r);

        if (!openN) {
          // Cast canyon shadow onto roadbed
          const shGrad = ctx.createLinearGradient(0, y + cliffH - 2, 0, y + cliffH + 15);
          shGrad.addColorStop(0, 'rgba(26, 18, 10, 0.56)');
          shGrad.addColorStop(1, 'rgba(26, 18, 10, 0)');
          ctx.fillStyle = shGrad;
          ctx.fillRect(x, y + cliffH - 2, ts, 17);

          // Layered jagged cliff face
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(x, y - 2);
          ctx.lineTo(x + ts, y - 2);
          ctx.lineTo(x + ts, y + cliffH);
          for (let sx = ts; sx >= 0; sx -= 6) {
            ctx.lineTo(x + sx, y + cliffH + (seededRand(seed + sx) - 0.5) * 4.4);
          }
          ctx.closePath();
          ctx.fillStyle = this.rockPattern ?? '#755f43';
          ctx.fill();

          const cliffGrad = ctx.createLinearGradient(0, y, 0, y + cliffH + 2);
          cliffGrad.addColorStop(0, 'rgba(34, 24, 14, 0.55)');
          cliffGrad.addColorStop(0.38, 'rgba(196, 162, 114, 0.24)');
          cliffGrad.addColorStop(1, 'rgba(32, 22, 12, 0.68)');
          ctx.fillStyle = cliffGrad;
          ctx.fill();

          // Vertical rock fracture crevices & embedded scree pebbles
          ctx.strokeStyle = 'rgba(22, 16, 10, 0.45)';
          ctx.lineWidth = 1;
          for (let k = 0; k < 4; k++) {
            const fx = x + 6 + k * 11 + seededRand(seed + k * 7) * 5;
            ctx.beginPath();
            ctx.moveTo(fx, y + 2);
            ctx.lineTo(fx + (seededRand(seed + k * 9) - 0.5) * 4, y + cliffH);
            ctx.stroke();
          }
          ctx.restore();

          // Fallen gravel pebbles along foot of cliff
          for (let k = 0; k < 4; k++) {
            const px = x + 5 + seededRand(seed + k * 13) * (ts - 10);
            const py = y + cliffH + 1 + seededRand(seed + k * 17) * 4;
            ctx.fillStyle = k % 2 === 0 ? 'rgba(92, 74, 52, 0.65)' : 'rgba(148, 126, 94, 0.55)';
            ctx.beginPath();
            ctx.ellipse(px, py, 2.2, 1.3, 0.3, 0, Math.PI * 2);
            ctx.fill();
          }

          // Soft overhanging plateau turf lip + sunlit top bevel
          ctx.fillStyle = 'rgba(255, 252, 220, 0.14)';
          ctx.fillRect(x, y - 3.5, ts, 2);
          ctx.fillStyle = rimColor;
          ctx.beginPath();
          ctx.moveTo(x, y - 2.5);
          ctx.lineTo(x + ts, y - 2.5);
          for (let sx = ts; sx >= 0; sx -= 6) {
            ctx.lineTo(x + sx, y + 1.8 + seededRand(seed + sx + 31) * 3.2);
          }
          ctx.closePath();
          ctx.fill();
        }

        if (!openW) {
          const bankW = 8.5;
          ctx.fillStyle = this.rockPattern ?? '#6a553c';
          ctx.fillRect(x, y, bankW, ts);
          const wGrad = ctx.createLinearGradient(x, 0, x + bankW + 9, 0);
          wGrad.addColorStop(0, 'rgba(24, 18, 10, 0.65)');
          wGrad.addColorStop(1, 'rgba(54, 42, 24, 0)');
          ctx.fillStyle = wGrad;
          ctx.fillRect(x, y, bankW + 9, ts);
          ctx.fillStyle = rimColor;
          ctx.fillRect(x - 1, y, 3.2, ts);
        }

        if (!openE) {
          const bankW = 8;
          ctx.fillStyle = this.rockPattern ?? '#8a7250';
          ctx.fillRect(x + ts - bankW, y, bankW, ts);
          const eGrad = ctx.createLinearGradient(x + ts - bankW - 6, 0, x + ts, 0);
          eGrad.addColorStop(0, 'rgba(180, 152, 108, 0)');
          eGrad.addColorStop(1, 'rgba(40, 30, 18, 0.56)');
          ctx.fillStyle = eGrad;
          ctx.fillRect(x + ts - bankW - 6, y, bankW + 6, ts);
          ctx.fillStyle = rimColorBright;
          ctx.fillRect(x + ts - 2.5, y, 3.2, ts);
        }

        if (!openS) {
          const sGrad = ctx.createLinearGradient(0, y + ts - 11, 0, y + ts);
          sGrad.addColorStop(0, 'rgba(40, 30, 18, 0)');
          sGrad.addColorStop(1, 'rgba(28, 20, 12, 0.72)');
          ctx.fillStyle = sGrad;
          ctx.fillRect(x, y + ts - 11, ts, 11);

          ctx.fillStyle = rimColorBright;
          ctx.beginPath();
          ctx.moveTo(x, y + ts + 2);
          ctx.lineTo(x + ts, y + ts + 2);
          for (let sx = ts; sx >= 0; sx -= 6) {
            ctx.lineTo(x + sx, y + ts - 2.5 - seededRand(seed + sx + 71) * 3.0);
          }
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }

  /**
   * Seamless multi-depth water body with natural shoreline mud/sand, pebbles, reeds & translucent shallows!
   */
  private drawConnectedWaterTile(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    ts: number,
    biome: MapBiome,
    waterSet: Set<string>
  ): void {
    const x = col * ts;
    const y = row * ts;
    const seed = col * 67 + row * 113;

    const wN = waterSet.has(`${col},${row - 1}`);
    const wS = waterSet.has(`${col},${row + 1}`);
    const wW = waterSet.has(`${col - 1},${row}`);
    const wE = waterSet.has(`${col + 1},${row}`);

    const padN = wN ? 0 : 4;
    const padS = wS ? 0 : 4;
    const padW = wW ? 0 : 4;
    const padE = wE ? 0 : 4;

    const radTL = !wN && !wW ? 13 : 0;
    const radTR = !wN && !wE ? 13 : 0;
    const radBR = !wS && !wE ? 13 : 0;
    const radBL = !wS && !wW ? 13 : 0;

    // 1. Soft damp shoreline embankment (wet soil / pebbles / icy bank)
    ctx.fillStyle =
      biome === 'winter'
        ? '#8aa2b8'
        : biome === 'desert'
          ? '#a67b4d'
          : biome === 'urban'
            ? '#646b68'
            : '#6f6147';
    ctx.beginPath();
    ctx.roundRect(
      x + (wW ? -1 : 0.5),
      y + (wN ? -1 : 0.5),
      ts - (wW ? -1 : 0.5) - (wE ? -1 : 0.5),
      ts - (wN ? -1 : 0.5) - (wS ? -1 : 0.5),
      [radTL + 2, radTR + 2, radBR + 2, radBL + 2]
    );
    ctx.fill();

    // 2. Shallow translucent turquoise/aqua shelf
    const shallowGrad = ctx.createLinearGradient(x, y, x + ts, y + ts);
    if (biome === 'winter') {
      shallowGrad.addColorStop(0, '#7eb4cc');
      shallowGrad.addColorStop(1, '#4c809e');
    } else if (biome === 'desert') {
      shallowGrad.addColorStop(0, '#368a8e');
      shallowGrad.addColorStop(1, '#1d5b68');
    } else {
      shallowGrad.addColorStop(0, '#387e91');
      shallowGrad.addColorStop(1, '#1e546b');
    }
    ctx.fillStyle = shallowGrad;
    ctx.beginPath();
    ctx.roundRect(
      x + padW - (wW ? 1 : 0),
      y + padN - (wN ? 1 : 0),
      ts - padW - padE + (wW ? 1 : 0) + (wE ? 1 : 0),
      ts - padN - padS + (wN ? 1 : 0) + (wS ? 1 : 0),
      [radTL, radTR, radBR, radBL]
    );
    ctx.fill();

    // 3. Deep rich water basin core
    const dPadN = wN ? 0 : 9;
    const dPadS = wS ? 0 : 9;
    const dPadW = wW ? 0 : 9;
    const dPadE = wE ? 0 : 9;
    const deepGrad = ctx.createRadialGradient(
      x + ts * 0.45,
      y + ts * 0.45,
      4,
      x + ts * 0.5,
      y + ts * 0.5,
      ts * 0.72
    );
    if (biome === 'winter') {
      deepGrad.addColorStop(0, '#3b7391');
      deepGrad.addColorStop(1, '#1f455e');
    } else {
      deepGrad.addColorStop(0, '#1a4963');
      deepGrad.addColorStop(1, '#0c2738');
    }
    ctx.fillStyle = deepGrad;
    ctx.beginPath();
    ctx.roundRect(
      x + dPadW - (wW ? 1 : 0),
      y + dPadN - (wN ? 1 : 0),
      ts - dPadW - dPadE + (wW ? 1 : 0) + (wE ? 1 : 0),
      ts - dPadN - dPadS + (wN ? 1 : 0) + (wS ? 1 : 0),
      [Math.max(0, radTL - 4), Math.max(0, radTR - 4), Math.max(0, radBR - 4), Math.max(0, radBL - 4)]
    );
    ctx.fill();

    // 4. Submerged river pebbles & soft foam edge along exposed banks
    for (let i = 0; i < 6; i++) {
      const px = x + 6 + seededRand(seed + i * 11) * (ts - 12);
      const py = y + 6 + seededRand(seed + i * 17) * (ts - 12);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.1)';
      ctx.beginPath();
      ctx.ellipse(px, py, 2.5 + seededRand(seed + i) * 2.5, 1.5, i, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shoreline reeds, cattails & mossy stones on exposed outer banks
    if (!wN) {
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.25)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + (wW ? 0 : 9), y + 5.5);
      ctx.lineTo(x + ts - (wE ? 0 : 9), y + 5.5);
      ctx.stroke();

      if (biome !== 'urban' && seededRand(seed + 5) > 0.35) {
        const rx = x + 10 + seededRand(seed + 8) * (ts - 20);
        ctx.strokeStyle = biome === 'winter' ? '#64748b' : '#365314';
        ctx.lineWidth = 1.2;
        for (const ox of [-3, 0, 3]) {
          ctx.beginPath();
          ctx.moveTo(rx + ox, y + 6);
          ctx.lineTo(rx + ox * 1.4, y - 2);
          ctx.stroke();
        }
        if (biome === 'steppe') {
          ctx.fillStyle = '#713f12';
          ctx.fillRect(rx - 0.8, y - 3.5, 1.8, 3.2);
        }
      }
    }
    if (!wS) {
      // Smooth bank pebbles
      for (let i = 0; i < 3; i++) {
        const px = x + 8 + seededRand(seed + i * 29) * (ts - 16);
        ctx.fillStyle = i % 2 === 0 ? '#78716c' : '#a8a29e';
        ctx.beginPath();
        ctx.ellipse(px, y + ts - 2.8, 2.4, 1.4, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (biome === 'winter' && seededRand(seed + 44) > 0.45) {
      // Floating translucent cracked ice floe
      ctx.fillStyle = 'rgba(226, 240, 252, 0.42)';
      ctx.beginPath();
      ctx.moveTo(x + 14, y + 18);
      ctx.lineTo(x + 28, y + 14);
      ctx.lineTo(x + 34, y + 26);
      ctx.lineTo(x + 19, y + 31);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    } else if (biome === 'steppe' && seededRand(seed + 44) > 0.5) {
      // Floating green lily pads + tiny pink lotus blossom!
      const lx = x + 14 + seededRand(seed + 51) * 18;
      const ly = y + 14 + seededRand(seed + 53) * 18;
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(lx, ly, 4.2, 0.3, Math.PI * 1.9);
      ctx.lineTo(lx, ly);
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(lx + 6, ly + 4, 2.8, 0.8, Math.PI * 2.2);
      ctx.lineTo(lx + 6, ly + 4);
      ctx.fill();
      if (seededRand(seed + 57) > 0.5) {
        ctx.fillStyle = '#fbcfe8';
        ctx.beginPath();
        ctx.arc(lx, ly - 0.5, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawObstacle25D(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    ts: number,
    kind: 'forest' | 'crater' | 'ruins' | 'water',
    biome: MapBiome
  ): void {
    const cx = col * ts + ts / 2;
    const cy = row * ts + ts / 2;
    const seed = col * 41 + row * 97;

    if (kind === 'water') return;

    if (kind === 'crater') {
      // Multi-faceted weathered boulder / sandstone mesa with moss, cracks & directional lighting
      ctx.fillStyle = 'rgba(14, 18, 10, 0.48)';
      ctx.beginPath();
      ctx.ellipse(cx + 6, cy + 7, 19, 12, 0.16, 0, Math.PI * 2);
      ctx.fill();

      // Secondary smaller rock beside main outcrop
      ctx.fillStyle = biome === 'desert' ? '#9a5432' : '#64625b';
      ctx.beginPath();
      ctx.ellipse(cx - 13, cy + 8, 7, 5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      const bGrad = ctx.createLinearGradient(cx - 15, cy - 18, cx + 16, cy + 12);
      if (biome === 'desert') {
        bGrad.addColorStop(0, '#d98a5b');
        bGrad.addColorStop(0.55, '#9c5130');
        bGrad.addColorStop(1, '#4f2716');
      } else if (biome === 'winter') {
        bGrad.addColorStop(0, '#e2e8f0');
        bGrad.addColorStop(0.4, '#8b99ab');
        bGrad.addColorStop(1, '#334155');
      } else {
        bGrad.addColorStop(0, '#b5b0a4');
        bGrad.addColorStop(0.5, '#737067');
        bGrad.addColorStop(1, '#2e2c28');
      }
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.moveTo(cx - 17, cy + 6);
      ctx.lineTo(cx - 13, cy - 8);
      ctx.lineTo(cx - 2, cy - 18);
      ctx.lineTo(cx + 11, cy - 12);
      ctx.lineTo(cx + 17, cy + 4);
      ctx.lineTo(cx + 9, cy + 12);
      ctx.lineTo(cx - 9, cy + 11);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#24221e';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Sunlit upper ridge facet + dark fracture crease
      ctx.fillStyle = biome === 'winter' ? 'rgba(255,255,255,0.55)' : 'rgba(255,248,225,0.22)';
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 7);
      ctx.lineTo(cx - 2, cy - 17);
      ctx.lineTo(cx + 7, cy - 10);
      ctx.lineTo(cx - 2, cy - 5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(20, 18, 16, 0.52)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 2, cy - 5);
      ctx.lineTo(cx + 4, cy + 7);
      ctx.moveTo(cx - 2, cy - 5);
      ctx.lineTo(cx - 11, cy + 4);
      ctx.stroke();

      if (biome === 'steppe') {
        // Lush moss cap on north-west rock shoulder
        ctx.fillStyle = 'rgba(77, 124, 15, 0.55)';
        ctx.beginPath();
        ctx.ellipse(cx - 6, cy - 9, 5.5, 3, -0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (kind === 'ruins') {
      // Detailed shelled concrete bunker / ruined building with rebar, rubble & blast soot
      ctx.fillStyle = 'rgba(12, 16, 10, 0.5)';
      ctx.fillRect(cx - 13, cy - 8, 33, 25);
      ctx.fillStyle = '#4e4b45';
      ctx.fillRect(cx - 17, cy - 13, 32, 23);
      // Charred interior floor
      ctx.fillStyle = '#24221f';
      ctx.fillRect(cx - 13, cy - 9, 24, 15);
      // Exposed steel rebar rods
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + 12, cy - 11);
      ctx.lineTo(cx + 18, cy - 14);
      ctx.moveTo(cx + 12, cy - 8);
      ctx.lineTo(cx + 17, cy - 9);
      ctx.stroke();
      // Thick sunlit parapet walls
      ctx.fillStyle = '#a39e93';
      ctx.fillRect(cx - 17, cy - 16, 32, 4.8);
      ctx.fillRect(cx - 17, cy - 16, 4.8, 21);
      ctx.fillStyle = '#66625a';
      ctx.fillRect(cx + 10.5, cy - 4, 4.5, 14);
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(cx - 17, cy - 16, 32, 4.8);
      // Scattered brick & concrete chunks
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#9a5b44' : i % 2 === 0 ? '#857f74' : '#3f3b36';
        ctx.fillRect(
          cx - 12 + seededRand(seed + i) * 22,
          cy - 7 + seededRand(seed + i + 5) * 14,
          3.5,
          2.6
        );
      }
      return;
    }

    // ---- RICH MULTI-SPECIES WOODLAND CLUSTER (undergrowth, fallen logs, pines + broadleaf oaks/desert palms) ----
    // Soft woodland humus shadow & fallen pine needles / ferns on floor
    ctx.fillStyle =
      biome === 'winter'
        ? 'rgba(71, 85, 105, 0.25)'
        : biome === 'desert'
          ? 'rgba(92, 56, 28, 0.28)'
          : 'rgba(18, 34, 12, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx + 1, cy + 4, 21, 15, 0.1, 0, Math.PI * 2);
    ctx.fill();

    if (biome === 'desert') {
      // Desert dry scrub, red rock & sturdy oasis trees / saguaros
      this.drawDesertFoliage25D(ctx, cx - 10, cy - 2, 0.85, seed);
      this.drawDesertFoliage25D(ctx, cx + 10, cy + 3, 0.95, seed + 17);
      this.drawDesertFoliage25D(ctx, cx - 1, cy + 9, 0.8, seed + 33);
      return;
    }

    // Small mossy fern & fallen timber detail at base of woods
    if (biome !== 'winter') {
      ctx.fillStyle = '#4a3520';
      ctx.save();
      ctx.translate(cx - 8, cy + 12);
      ctx.rotate(-0.35);
      ctx.fillRect(-6, -1.6, 12, 3.2);
      ctx.restore();
    }

    const mixBroadleaf = biome !== 'winter' && seededRand(seed + 13) > 0.42;
    const trees = [
      { ox: -12, oy: -6, scale: 0.78, broadleaf: mixBroadleaf && seededRand(seed + 1) > 0.45 },
      { ox: 11, oy: -5, scale: 0.82, broadleaf: mixBroadleaf && seededRand(seed + 2) > 0.5 },
      { ox: -3, oy: 4, scale: 0.96, broadleaf: mixBroadleaf && seededRand(seed + 3) > 0.55 },
      { ox: 10, oy: 9, scale: 0.72, broadleaf: false },
    ];
    for (let i = 0; i < trees.length; i++) {
      const t = trees[i];
      if (t.broadleaf) {
        this.drawBroadleafTree25D(ctx, cx + t.ox, cy + t.oy, t.scale, seed + i * 29);
      } else {
        this.drawPineTree25D(ctx, cx + t.ox, cy + t.oy, t.scale, biome === 'winter', seed + i * 19);
      }
    }
  }

  private drawDesertFoliage25D(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    seed: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(40, 22, 10, 0.36)';
    ctx.beginPath();
    ctx.ellipse(6, 3, 10, 4.8, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Knotted dry desert acacia / mesquite crown
    ctx.fillStyle = '#5c4028';
    ctx.fillRect(-2, -9, 4, 11);
    const puffs = [
      [-6, -11, 6.5],
      [6, -10, 6],
      [0, -14, 7.2],
    ];
    for (const [px, py, pr] of puffs) {
      ctx.fillStyle = '#3f5426';
      ctx.beginPath();
      ctx.arc(px, py + 1.5, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = seededRand(seed + px) > 0.5 ? '#6d853d' : '#5b7232';
      ctx.beginPath();
      ctx.arc(px - 1, py - 0.5, pr * 0.78, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawBroadleafTree25D(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    seed: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Rich directional cast shadow
    ctx.fillStyle = 'rgba(10, 20, 8, 0.44)';
    ctx.beginPath();
    ctx.ellipse(9, 4, 14, 7, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Textured bark trunk with flared roots
    ctx.fillStyle = '#4a321d';
    ctx.beginPath();
    ctx.moveTo(-3.2, 4);
    ctx.lineTo(-2.2, -9);
    ctx.lineTo(2.2, -9);
    ctx.lineTo(3.4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6b4a2c';
    ctx.fillRect(-1.8, -8, 1.4, 11);

    // Layered leafy foliage clusters (deep underside -> rich midtone -> sunlit rim puffs!)
    const warmAutumnTint = seededRand(seed + 7) > 0.82;
    const cDark = warmAutumnTint ? '#5c4014' : '#1b3816';
    const cMid = warmAutumnTint ? '#8f651d' : '#356625';
    const cLit = warmAutumnTint ? '#d4a135' : '#659e38';
    const cSpec = warmAutumnTint ? '#f3cb5c' : '#8ec451';

    const clusters = [
      { cx: -7, cy: -11, r: 7.2 },
      { cx: 7.5, cy: -10.5, r: 6.8 },
      { cx: 0, cy: -8, r: 7.5 },
      { cx: -4.5, cy: -17.5, r: 7.2 },
      { cx: 5, cy: -16.5, r: 6.5 },
      { cx: -0.5, cy: -21, r: 6.6 },
    ];

    for (const cl of clusters) {
      ctx.fillStyle = cDark;
      ctx.beginPath();
      ctx.arc(cl.cx + 1.2, cl.cy + 1.8, cl.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const cl of clusters) {
      ctx.fillStyle = cMid;
      ctx.beginPath();
      ctx.arc(cl.cx, cl.cy, cl.r * 0.92, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const cl of clusters) {
      ctx.fillStyle = cLit;
      ctx.beginPath();
      ctx.arc(cl.cx - 1.5, cl.cy - 1.5, cl.r * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sunlit top-left leaf highlights
    ctx.fillStyle = cSpec;
    ctx.beginPath();
    ctx.arc(-5, -19, 3.2, 0, Math.PI * 2);
    ctx.arc(-1, -22.5, 2.8, 0, Math.PI * 2);
    ctx.arc(3.5, -18, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawPineTree25D(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    snowy: boolean,
    seed = 1
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(12, 20, 10, 0.44)';
    ctx.beginPath();
    ctx.ellipse(8, 4, 14.5, 6.8, 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Bark trunk + subtle highlight
    ctx.fillStyle = '#3f2c1b';
    ctx.fillRect(-2.6, -6, 5.2, 10);
    ctx.fillStyle = '#5e4229';
    ctx.fillRect(-2.2, -6, 1.8, 9.5);

    const tiers = [
      { ty: -4, w: 14.5, h: 11.5, cL: snowy ? '#698b7c' : '#3d6326', cR: snowy ? '#344c44' : '#1b3012' },
      { ty: -10.5, w: 12, h: 10.5, cL: snowy ? '#87a89c' : '#4a762d', cR: snowy ? '#425e55' : '#213a15' },
      { ty: -17, w: 9.2, h: 10, cL: snowy ? '#c5d7e3' : '#588a35', cR: snowy ? '#5b7285' : '#28451a' },
      { ty: -23, w: 6.2, h: 8.5, cL: snowy ? '#f1f5f9' : '#6ea142', cR: snowy ? '#8aa0b5' : '#315420' },
    ];

    for (let ti = 0; ti < tiers.length; ti++) {
      const tier = tiers[ti];
      const jitter = (seededRand(seed + ti * 7) - 0.5) * 1.4;

      // Left sunlit scalloped pine bough
      ctx.fillStyle = tier.cL;
      ctx.beginPath();
      ctx.moveTo(0, tier.ty - tier.h);
      ctx.lineTo(-tier.w * 0.52, tier.ty - tier.h * 0.28);
      ctx.lineTo(-tier.w + jitter, tier.ty + 2);
      ctx.lineTo(-tier.w * 0.48, tier.ty + 1);
      ctx.lineTo(-tier.w * 0.32, tier.ty + 4.2);
      ctx.lineTo(0, tier.ty + 3.2);
      ctx.closePath();
      ctx.fill();

      // Right shaded pine bough
      ctx.fillStyle = tier.cR;
      ctx.beginPath();
      ctx.moveTo(0, tier.ty - tier.h);
      ctx.lineTo(tier.w * 0.52, tier.ty - tier.h * 0.28);
      ctx.lineTo(tier.w + jitter, tier.ty + 2);
      ctx.lineTo(tier.w * 0.48, tier.ty + 1);
      ctx.lineTo(tier.w * 0.32, tier.ty + 4.2);
      ctx.lineTo(0, tier.ty + 3.2);
      ctx.closePath();
      ctx.fill();

      // Bright needle rim accent on sunlit NW edge
      ctx.strokeStyle = snowy ? 'rgba(255, 255, 255, 0.72)' : 'rgba(163, 214, 96, 0.34)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-0.5, tier.ty - tier.h + 1);
      ctx.lineTo(-tier.w + 1.5, tier.ty + 1);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawRichMilitaryMapProps(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const { cols, rows, tileSize: ts, biome } = engine.map;
    const isRoad = (c: number, r: number) =>
      c >= 0 &&
      c < cols &&
      r >= 0 &&
      r < rows &&
      (engine.grid[r][c] === 'road' || engine.grid[r][c] === 'spawn' || engine.grid[r][c] === 'hq');

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const seed = r * 89 + c * 43 + 7;
        const x = c * ts;
        const y = r * ts;
        const cx = x + ts / 2;
        const cy = y + ts / 2;

        // Road surface military details (crosswalks in urban, potholes, scattered debris, lane reflectors)
        if (engine.grid[r][c] === 'road') {
          if (biome === 'urban' && (c + r) % 4 === 0) {
            ctx.fillStyle = 'rgba(226, 224, 218, 0.25)';
            for (let k = -10; k <= 10; k += 6) {
              ctx.fillRect(cx - 2, cy + k, 4, 3);
            }
          } else if (seededRand(seed) > 0.62) {
            // Scattered canyon gravel pebbles & shell scorch flecks
            ctx.fillStyle = 'rgba(65, 52, 34, 0.45)';
            ctx.beginPath();
            ctx.arc(cx + (seededRand(seed + 1) - 0.5) * 20, cy + (seededRand(seed + 2) - 0.5) * 16, 2, 0, Math.PI * 2);
            ctx.fill();
          }
          continue;
        }

        if (engine.grid[r][c] !== 'build_zone') continue;

        const nearRoad = isRoad(c - 1, r) || isRoad(c + 1, r) || isRoad(c, r - 1) || isRoad(c, r + 1);
        const roll = seededRand(seed);

        if (nearRoad && roll > 0.78) {
          // Roadside concrete Jersey barriers, sandbag trenches, or abandoned rusted vehicle hulks!
          if (roll > 0.93) {
            // Burned rusted tank/truck wreck tucked in the corner of the tile
            ctx.save();
            ctx.translate(x + 11, y + 10);
            ctx.rotate(seededRand(seed + 4) * 1.4 - 0.7);
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.fillRect(-7, -4, 15, 9);
            ctx.fillStyle = '#5c3a28';
            ctx.fillRect(-7, -5, 14, 8);
            ctx.fillStyle = '#292524';
            ctx.fillRect(-3, -3, 6, 4);
            ctx.restore();
          } else if (roll > 0.85) {
            // Stacked concrete Jersey barriers + barbed wire posts along road edge
            ctx.fillStyle = 'rgba(0,0,0,0.32)';
            ctx.fillRect(x + 6, y + ts - 8, 16, 4.5);
            ctx.fillStyle = '#9ca3af';
            ctx.fillRect(x + 5, y + ts - 10, 15, 4);
            ctx.fillStyle = '#facc15';
            ctx.fillRect(x + 7, y + ts - 10, 3, 2);
            ctx.fillRect(x + 14, y + ts - 10, 3, 2);
          } else {
            // Dugout military foxhole / defensive trench line
            ctx.strokeStyle = 'rgba(42, 34, 22, 0.55)';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(x + 6, y + 8);
            ctx.lineTo(x + 18, y + 11);
            ctx.lineTo(x + 24, y + 7);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(138, 120, 88, 0.55)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(x + 6, y + 6);
            ctx.lineTo(x + 18, y + 9);
            ctx.stroke();
          }
        } else if (!nearRoad && roll < 0.24) {
          // Far-field lush ambient props (don't block building — pure visual depth!)
          if (biome === 'desert' && roll < 0.12) {
            // Desert saguaro cactus / dry rock cluster
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.beginPath();
            ctx.ellipse(x + 12, y + 14, 5, 2.5, 0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#4d6b34';
            ctx.fillRect(x + 9, y + 6, 3, 8);
            ctx.fillRect(x + 6.5, y + 8, 2.5, 3);
            ctx.fillRect(x + 12, y + 9, 2.5, 2.5);
          } else if (biome === 'steppe' && roll < 0.14) {
            // Small bushy steppe shrub / wildflowers
            ctx.fillStyle = 'rgba(26, 44, 18, 0.5)';
            ctx.beginPath();
            ctx.arc(x + 11, y + 11, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(66, 98, 38, 0.55)';
            ctx.beginPath();
            ctx.arc(x + 10, y + 10, 3.4, 0, Math.PI * 2);
            ctx.fill();
          } else if (biome === 'urban') {
            // Cracked sidewalk slabs & utility poles
            ctx.strokeStyle = 'rgba(30, 32, 30, 0.35)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 4, y + 4, 14, 12);
          } else {
            // Small rocky gravel outcrop
            ctx.fillStyle = 'rgba(72, 74, 70, 0.45)';
            ctx.beginPath();
            ctx.ellipse(x + 10, y + 10, 5.5, 3.5, 0.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  }

  private drawSpawnZone(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const wp = engine.map.roadWaypoints[0];
    const ts = engine.map.tileSize;
    const x = wp.col * ts;
    const y = wp.row * ts;
    const cx = x + ts / 2;
    const cy = y + ts / 2 + 4;

    const g = ctx.createLinearGradient(x, y, x + ts, y);
    g.addColorStop(0, 'rgba(220, 38, 38, 0.45)');
    g.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y + 10, ts, ts - 14);

    ctx.strokeStyle = 'rgba(252, 165, 165, 0.9)';
    ctx.lineWidth = 2.2;
    for (const ox of [-8, 3]) {
      ctx.beginPath();
      ctx.moveTo(cx + ox - 5, cy - 7);
      ctx.lineTo(cx + ox + 4, cy);
      ctx.lineTo(cx + ox - 5, cy + 7);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(24, 12, 12, 0.85)';
    ctx.beginPath();
    ctx.roundRect(x + 3, y + 1, ts - 6, 11, 2.5);
    ctx.fill();
    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 7.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('HOSTILE', cx, y + 9);
  }

  /**
   * 2.5D Architectural White House (oversized landmark on the right HQ tile!).
   */
  private drawWhiteHouseStatic(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const hq = engine.map.roadWaypoints[engine.map.roadWaypoints.length - 1];
    const ts = engine.map.tileSize;
    const x = hq.col * ts - 28;
    const y = hq.row * ts - 20;
    const w = ts + 28;
    const h = ts + 26;
    const cx = x + w / 2;

    ctx.fillStyle = 'rgba(10, 14, 8, 0.5)';
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 6, w, h, 6);
    ctx.fill();

    // Emerald South Lawn courtyard
    const lawnGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    lawnGrad.addColorStop(0, '#3e7a35');
    lawnGrad.addColorStop(1, '#265322');
    ctx.fillStyle = lawnGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 6);
    ctx.fill();

    // Curved driveway
    ctx.strokeStyle = '#d6d3c9';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, y + h - 8, 20, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();

    // Perimeter iron fence & piers
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 5);
    ctx.stroke();
    ctx.fillStyle = '#e5e7eb';
    for (const [px, py] of [
      [x + 1, y + 1],
      [x + w - 5, y + 1],
      [x + 1, y + h - 5],
      [x + w - 5, y + h - 5],
    ]) {
      ctx.fillRect(px, py, 4, 4);
    }

    // White House Neoclassical Mansion
    const bx = x + 6;
    const by = y + 14;
    const bw = w - 12;

    ctx.fillStyle = 'rgba(12, 24, 10, 0.45)';
    ctx.fillRect(bx + 3, by + 10, bw, 31);

    // Symmetrical East & West Wings
    ctx.fillStyle = '#d6d3cb';
    ctx.fillRect(bx, by + 12, bw, 20);
    ctx.fillStyle = '#f5f5f0';
    ctx.fillRect(bx, by + 9, bw, 10);
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(bx, by + 9, bw, 23);

    // Central Executive Residence
    const mainX = cx - 21;
    const mainW = 42;
    const wallGrad = ctx.createLinearGradient(mainX, by + 6, mainX, by + 37);
    wallGrad.addColorStop(0, '#fafaf8');
    wallGrad.addColorStop(1, '#d6d3cb');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(mainX, by + 6, mainW, 31);
    ctx.strokeStyle = '#78716c';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(mainX, by + 6, mainW, 31);

    // Roof Parapet
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(mainX - 1.5, by + 2, mainW + 3, 5.5);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(mainX + 2, by + 3.5, mainW - 4, 2.5);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(mainX - 1.5, by + 2, mainW + 3, 5);

    // Georgian Windows
    ctx.fillStyle = '#334155';
    for (const wx of [bx + 3, bx + 7, bx + bw - 9.5, bx + bw - 5.5]) {
      ctx.fillRect(wx, by + 16, 2.2, 4);
      ctx.fillRect(wx, by + 23, 2.2, 4);
    }
    for (const wx of [mainX + 3, mainX + 7.5, mainX + mainW - 10.5, mainX + mainW - 6]) {
      ctx.fillRect(wx, by + 12, 2.8, 4.5);
      ctx.fillRect(wx, by + 20, 2.8, 5);
      ctx.fillRect(wx, by + 29, 2.8, 4.5);
    }

    // Iconic Central Portico + 6 Ionic Columns + Triangular Pediment
    const portX = cx - 10;
    const portW = 20;
    ctx.fillStyle = '#475569';
    ctx.fillRect(portX + 1, by + 15, portW - 2, 21);

    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(portX + 1.5 + i * 3.2, by + 15, 1.7, 21);
    }

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx, by + 6);
    ctx.lineTo(portX - 2, by + 15);
    ctx.lineTo(portX + portW + 2, by + 15);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Label Plate
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(cx - 31, y + h - 11, 62, 10, 2.5);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 7.2px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('WHITE HOUSE', cx, y + h - 3.5);
  }

  /**
   * Draws living ambient world details + Animated President Obama on top of the White House!
   */
  private drawAnimatedEnvironment(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    width: number,
    height: number
  ): void {
    const ts = engine.map.tileSize;
    const t = engine.elapsedTime;
    const biome = engine.map.biome;

    // 1. Living Water: shimmering sunlight caustics, concentric ripples & darting underwater fish shadows!
    for (const obs of engine.map.obstacles) {
      if (obs.kind === 'water') {
        const cx = obs.col * ts + ts / 2;
        const cy = obs.row * ts + ts / 2;
        const phase = obs.col * 1.7 + obs.row * 2.3;
        const wave = Math.sin(t * 2.1 + phase) * 3.8;
        const glint = 0.22 + (Math.sin(t * 3.6 + phase * 1.4) * 0.5 + 0.5) * 0.28;

        // Shimmering surface caustic waves
        ctx.strokeStyle = `rgba(186, 230, 253, ${glint})`;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(cx - 10 + wave, cy - 5);
        ctx.quadraticCurveTo(cx - 2 + wave, cy - 7, cx + 7 + wave, cy - 5);
        ctx.moveTo(cx - 8 - wave * 0.8, cy + 6);
        ctx.quadraticCurveTo(cx + 1 - wave * 0.8, cy + 4, cx + 10 - wave * 0.8, cy + 6);
        ctx.stroke();

        // Expanding water ripple ring
        const rPhase = (t * 0.42 + obs.col * 0.27 + obs.row * 0.41) % 1;
        ctx.strokeStyle = `rgba(224, 242, 254, ${(1 - rPhase) * 0.28})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(
          cx + Math.sin(phase) * 5,
          cy + Math.cos(phase) * 4,
          3 + rPhase * 11,
          (3 + rPhase * 11) * 0.58,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();

        // Sun sparkle twinkle
        if (Math.sin(t * 5.2 + phase * 3) > 0.72) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
          ctx.beginPath();
          ctx.arc(cx + Math.cos(phase * 2) * 8, cy + Math.sin(phase) * 6, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Subtle dark fish shadow gliding lazily under clear water
        if (biome !== 'winter' && (obs.col + obs.row) % 2 === 0) {
          const fx = cx + Math.cos(t * 0.7 + phase) * 9;
          const fy = cy + Math.sin(t * 1.1 + phase) * 6;
          const fang = Math.atan2(Math.cos(t * 1.1 + phase) * 6.6, -Math.sin(t * 0.7 + phase) * 6.3);
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(fang);
          ctx.fillStyle = 'rgba(8, 22, 32, 0.42)';
          ctx.beginPath();
          ctx.ellipse(0, 0, 3.4, 1.3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (obs.kind === 'forest') {
        // Gentle sunlit wind-sway shimmer across woodland treetops
        const cx = obs.col * ts + ts / 2;
        const cy = obs.row * ts + ts / 2;
        const sway = Math.sin(t * 2.1 + obs.col * 0.9 + obs.row * 0.7) * 2.2;
        ctx.fillStyle =
          biome === 'winter'
            ? 'rgba(241, 245, 249, 0.14)'
            : biome === 'desert'
              ? 'rgba(217, 179, 108, 0.1)'
              : 'rgba(190, 242, 100, 0.1)';
        ctx.beginPath();
        ctx.arc(cx - 4 + sway, cy - 12, 5.5, 0, Math.PI * 2);
        ctx.arc(cx + 8 + sway * 0.7, cy - 10, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 1b. LIVING CANYON PATH: flowing directional convoy chevrons, pulsing corner beacons & drifting dust wisps!
    const roadPts = engine.roadPathPixels;
    if (roadPts.length >= 2) {
      ctx.save();
      const flowSpeed = engine.waveActive ? 34 : 16;
      const chevronSpacing = 54;
      const chevronAlpha = engine.waveActive ? 0.42 : 0.24;

      let accumLen = 0;
      const offset = (t * flowSpeed) % chevronSpacing;

      for (let i = 0; i < roadPts.length - 1; i++) {
        const a = roadPts[i];
        const b = roadPts[i + 1];
        const segLen = Math.hypot(b.x - a.x, b.y - a.y);
        if (segLen < 1) continue;
        const ang = Math.atan2(b.y - a.y, b.x - a.x);

        let d = chevronSpacing - ((accumLen - offset) % chevronSpacing + chevronSpacing) % chevronSpacing;
        if (d === chevronSpacing) d = 0;

        while (d < segLen) {
          const frac = d / segLen;
          const px = a.x + (b.x - a.x) * frac;
          const py = a.y + (b.y - a.y) * frac + 3;

          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(ang);
          ctx.strokeStyle = engine.waveActive
            ? `rgba(251, 191, 36, ${chevronAlpha})`
            : `rgba(248, 250, 252, ${chevronAlpha})`;
          ctx.lineWidth = 1.8;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(-4, -5);
          ctx.lineTo(3, 0);
          ctx.lineTo(-4, 5);
          ctx.stroke();
          ctx.restore();

          d += chevronSpacing;
        }
        accumLen += segLen;
      }

      // Pulsing amber tactical road-turn hazard beacons at interior waypoints
      const turnPulse = 0.35 + (Math.sin(t * 4.8) * 0.5 + 0.5) * 0.65;
      for (let i = 1; i < roadPts.length - 1; i++) {
        const wp = roadPts[i];
        ctx.fillStyle = `rgba(245, 158, 11, ${turnPulse * 0.25})`;
        ctx.beginPath();
        ctx.arc(wp.x, wp.y - 16, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(251, 191, 36, ${turnPulse})`;
        ctx.beginPath();
        ctx.arc(wp.x, wp.y - 16, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft ambient dust wisps blowing across road segments
      ctx.fillStyle =
        biome === 'winter'
          ? 'rgba(226, 232, 240, 0.14)'
          : biome === 'urban'
            ? 'rgba(148, 163, 184, 0.11)'
            : 'rgba(232, 206, 158, 0.16)';
      for (let i = 0; i < 8; i++) {
        const segIdx = i % (roadPts.length - 1);
        const a = roadPts[segIdx];
        const b = roadPts[segIdx + 1];
        const f = (t * 0.18 + i * 0.37) % 1;
        const wx = a.x + (b.x - a.x) * f + Math.sin(t * 1.5 + i) * 6;
        const wy = a.y + (b.y - a.y) * f + 3 + Math.cos(t * 1.3 + i) * 4;
        ctx.beginPath();
        ctx.ellipse(wx, wy, 10, 3.2, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Pulsing red tactical beacon lights at Enemy Spawn entry
    const sp = engine.map.roadWaypoints[0];
    const beaconPulse = 0.4 + Math.sin(t * 6) * 0.6;
    ctx.fillStyle = `rgba(239, 68, 68, ${beaconPulse})`;
    ctx.beginPath();
    ctx.arc(sp.col * ts + 6, sp.row * ts + 8, 3.2, 0, Math.PI * 2);
    ctx.arc(sp.col * ts + 6, sp.row * ts + ts - 6, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 3. Ambient soaring birds drifting gracefully across the theater
    ctx.strokeStyle = 'rgba(22, 28, 22, 0.55)';
    ctx.lineWidth = 1.4;
    for (const b of this.birds) {
      const bx = (b.x + t * b.vx) % (width + 80) - 40;
      const by = (b.y + Math.sin(t * 0.5 + b.wingPhase) * 32 + height) % height;
      const flap = Math.sin(t * 8.5 + b.wingPhase) * 3.2 * b.scale;
      ctx.beginPath();
      ctx.moveTo(bx - 5 * b.scale, by + flap);
      ctx.quadraticCurveTo(bx - 2 * b.scale, by - 2.5 * b.scale, bx, by);
      ctx.quadraticCurveTo(bx + 2 * b.scale, by - 2.5 * b.scale, bx + 5 * b.scale, by + flap);
      ctx.stroke();
    }

    // 4. White House Animated Waving Flag + Launch Silo Glow + ANIMATED PRESIDENT OBAMA ON ROOF!
    const hq = engine.map.roadWaypoints[engine.map.roadWaypoints.length - 1];
    const hx = hq.col * ts - 28;
    const hy = hq.row * ts - 20;
    const hw = ts + 28;
    const hh = ts + 26;
    const cx = hx + hw / 2;

    if (engine.whLaunchFlash > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const lg = ctx.createRadialGradient(cx, hy + 24, 2, cx, hy + 24, 42 * engine.whLaunchFlash);
      lg.addColorStop(0, `rgba(255, 252, 220, ${engine.whLaunchFlash})`);
      lg.addColorStop(0.5, `rgba(251, 146, 60, ${engine.whLaunchFlash * 0.7})`);
      lg.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(cx, hy + 24, 42 * engine.whLaunchFlash, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Waving US Flag slightly right of center on roof
    const poleX = cx + 14;
    const poleBaseY = hy + 16;
    const poleTopY = hy - 2;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(poleX, poleBaseY);
    ctx.lineTo(poleX, poleTopY);
    ctx.stroke();

    const flutter = Math.sin(t * 7.5) * 1.4;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(poleX + 1, poleTopY);
    ctx.lineTo(poleX + 14, poleTopY + flutter);
    ctx.lineTo(poleX + 14, poleTopY + 8 + flutter);
    ctx.lineTo(poleX + 1, poleTopY + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    for (let s = 0; s < 4; s++) {
      ctx.fillRect(poleX + 1, poleTopY + s * 2, 13, 1);
    }
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(poleX + 1, poleTopY, 6, 4.2);

    // ---- ANIMATED PRESIDENT OBAMA ON TOP OF THE WHITE HOUSE ROOF ----
    this.drawPresidentObamaOnRoof(ctx, engine, cx - 2, hy + 14);

    // White House Integrity Bar above roof
    const hpRatio = Math.max(0, Math.min(1, engine.hqHealth / engine.maxHqHealth));
    const barW = hw - 10;
    const barX = cx - barW / 2;
    const barY = hy - 26;
    ctx.fillStyle = 'rgba(10, 12, 10, 0.88)';
    ctx.beginPath();
    ctx.roundRect(barX - 1.5, barY - 1.5, barW + 3, 7, 2);
    ctx.fill();
    ctx.fillStyle = hpRatio > 0.5 ? '#22c55e' : hpRatio > 0.25 ? '#eab308' : '#ef4444';
    ctx.fillRect(barX, barY, barW * hpRatio, 4);

    if (engine.hqFlash > 0) {
      ctx.fillStyle = `rgba(239, 68, 68, ${engine.hqFlash * 0.52})`;
      ctx.beginPath();
      ctx.roundRect(hx, hy, hw, hh, 6);
      ctx.fill();
    }
  }

  /**
   * Draws an animated stylized President Obama standing proudly atop the White House roof:
   * Dark navy suit, white shirt, red/blue tie, warm brown skin, short salt-and-pepper hair,
   * animated fist-pump/pointing during active waves & command callout bubbles when firing strikes!
   */
  private drawPresidentObamaOnRoof(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    x: number,
    y: number
  ): void {
    const t = engine.elapsedTime;
    const active = engine.waveActive;
    const saluting = engine.obamaSaluteTimer > 0;

    // Energetic commanding bounce during waves, gentle idle breathing between waves
    const bounce = active ? Math.abs(Math.sin(t * 7.5)) * 3.2 : Math.sin(t * 2.4) * 0.7;
    const leftArmWave = saluting
      ? -1.15
      : active
        ? -0.75 + Math.sin(t * 10) * 0.55
        : 0.25 + Math.sin(t * 2.4) * 0.1;
    const rightArmWave = saluting
      ? -1.25
      : active
        ? -0.35 + Math.cos(t * 9) * 0.45
        : -0.45 + Math.sin(t * 3.5) * 0.25;

    ctx.save();
    ctx.translate(x, y - bounce);

    // Subtle heroic golden command aura during active waves
    if (active) {
      const aura = ctx.createRadialGradient(0, -10, 2, 0, -10, 17);
      aura.addColorStop(0, 'rgba(253, 224, 71, 0.35)');
      aura.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -10, 17, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shadow on White House roof
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 2 + bounce, 7, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Suit Trousers / Legs
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-3.6, -5, 2.8, 6.5);
    ctx.fillRect(0.8, -5, 2.8, 6.5);

    // Tailored Navy Presidential Suit Torso
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-5.2, -14.5, 10.4, 10.5, 2.2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Crisp White Dress Shirt V + Patriotic Red Tie + tiny Lapel Pin
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-2.4, -14.3);
    ctx.lineTo(2.4, -14.3);
    ctx.lineTo(0, -8.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-0.9, -13.8);
    ctx.lineTo(0.9, -13.8);
    ctx.lineTo(0.6, -8.2);
    ctx.lineTo(0, -7.2);
    ctx.lineTo(-0.6, -8.2);
    ctx.closePath();
    ctx.fill();

    // Tiny golden US flag lapel pin
    ctx.fillStyle = '#facc15';
    ctx.fillRect(2.2, -12.5, 1.6, 1.2);

    // Animated Left Arm (pointing toward battlefield during waves!)
    ctx.save();
    ctx.translate(-5.2, -13);
    ctx.rotate(leftArmWave);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-6.8, -1.5);
    ctx.stroke();
    ctx.fillStyle = '#8d5524';
    ctx.beginPath();
    ctx.arc(-7.4, -1.7, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Animated Right Arm (waving / saluting!)
    ctx.save();
    ctx.translate(5.2, -13);
    ctx.rotate(rightArmWave);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(6.5, -2);
    ctx.stroke();
    ctx.fillStyle = '#8d5524';
    ctx.beginPath();
    ctx.arc(7.1, -2.2, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Head & Distinct Obama Likeness (ears, warm brown complexion, bright smile, short salt-and-pepper hair)
    // Ears
    ctx.fillStyle = '#8d5524';
    ctx.beginPath();
    ctx.arc(-5.2, -18.5, 1.5, 0, Math.PI * 2);
    ctx.arc(5.2, -18.5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Face
    ctx.fillStyle = '#9c6234';
    ctx.beginPath();
    ctx.ellipse(0, -18.8, 4.9, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Short cropped dark/salt-and-pepper hair cap
    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.arc(0, -20.2, 4.8, Math.PI * 1.04, Math.PI * 1.96);
    ctx.closePath();
    ctx.fill();
    // Subtle silver temple highlights
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-4.5, -21, 1.4, 1.8);
    ctx.fillRect(3.1, -21, 1.4, 1.8);

    // Eyes & signature confident smile
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-2.2, -19.5, 1.2, 1.2);
    ctx.fillRect(1.0, -19.5, 1.2, 1.2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -16.8, 2.0, 0.15, Math.PI - 0.15);
    ctx.fill();

    // Tactical Speech Callout Bubble when issuing wave or strike orders!
    if (engine.obamaSpeech) {
      const txt = engine.obamaSpeech;
      ctx.font = 'bold 8px monospace';
      const tw = ctx.measureText(txt).width + 10;
      const bx = -tw + 10;
      const by = -42;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 14, 4);
      ctx.fill();
      ctx.stroke();

      // Bubble pointer tail
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-2, by + 13.5);
      ctx.lineTo(3, by + 13.5);
      ctx.lineTo(0, by + 18);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.fillText(txt, bx + tw / 2, by + 9.5);
    }

    ctx.restore();
  }

  private drawScorchMarks(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    for (const s of engine.scorchMarks) {
      const grad = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, s.radius);
      grad.addColorStop(0, `rgba(12, 10, 9, ${s.alpha})`);
      grad.addColorStop(0.55, `rgba(34, 28, 22, ${s.alpha * 0.6})`);
      grad.addColorStop(1, 'rgba(34, 28, 22, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawAirCorridors(ctx: CanvasRenderingContext2D, engine: GameEngine, alpha: number): void {
    ctx.save();
    const labels = ['AIR ALPHA', 'AIR BRAVO', 'AIR CHARLIE'];

    engine.airPathsPixels.forEach((path, idx) => {
      if (path.length < 2) return;

      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.12})`;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(path[0].x, path[0].y);
      for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
      ctx.stroke();

      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.85})`;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([8, 8]);
      ctx.lineDashOffset = -engine.elapsedTime * 42;
      ctx.beginPath();
      ctx.moveTo(path[0].x, path[0].y);
      for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
      ctx.stroke();
      ctx.setLineDash([]);

      const entryY = Math.max(18, Math.min(engine.map.rows * engine.map.tileSize - 12, path[0].y));
      ctx.fillStyle = `rgba(8, 51, 68, ${Math.min(0.9, alpha + 0.15)})`;
      ctx.beginPath();
      ctx.roundRect(6, entryY - 8, 76, 14, 3);
      ctx.fill();
      ctx.fillStyle = `rgba(224, 242, 254, ${Math.min(1, alpha + 0.2)})`;
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`✈ ${labels[idx] ?? 'AIR'}`, 10, entryY + 1.5);
    });

    ctx.restore();
  }

  private drawPlacementOverlay(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    _towerId: TowerId,
    hoverTile: GridCoord | null
  ): void {
    const { cols, rows, tileSize } = engine.map;
    const pulse = 0.55 + Math.sin(engine.elapsedTime * 5.2) * 0.18;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!engine.canPlaceTower(c, r)) continue;
        const x = c * tileSize;
        const y = r * tileSize;
        const isHovered = hoverTile?.col === c && hoverTile?.row === r;

        ctx.fillStyle = isHovered
          ? 'rgba(74, 222, 128, 0.38)'
          : `rgba(74, 222, 128, ${0.07 * pulse})`;
        ctx.fillRect(x + 1.5, y + 1.5, tileSize - 3, tileSize - 3);

        ctx.strokeStyle = isHovered
          ? 'rgba(134, 239, 172, 1)'
          : `rgba(74, 222, 128, ${0.24 * pulse})`;
        ctx.lineWidth = isHovered ? 2 : 0.75;
        ctx.strokeRect(x + 1.5, y + 1.5, tileSize - 3, tileSize - 3);
      }
    }
  }

  private drawPlacementGhost(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    towerId: TowerId,
    hoverTile: GridCoord
  ): void {
    const { col, row } = hoverTile;
    if (col < 0 || col >= engine.map.cols || row < 0 || row >= engine.map.rows) return;

    const ts = engine.map.tileSize;
    const cx = col * ts + ts / 2;
    const cy = row * ts + ts / 2;
    const cfg = TOWER_MAP[towerId];
    const tier1 = cfg.tiers[0];
    const canPlace = engine.canPlaceTower(col, row) && engine.funds >= cfg.cost;
    const rangePx = tier1.range * ts;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rangePx, 0, Math.PI * 2);
    ctx.fillStyle = canPlace ? 'rgba(74, 222, 128, 0.12)' : 'rgba(239, 68, 68, 0.15)';
    ctx.fill();
    ctx.strokeStyle = canPlace ? 'rgba(134, 239, 172, 0.9)' : 'rgba(248, 113, 113, 0.9)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    if (!canPlace) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.3)';
      ctx.fillRect(col * ts + 2, row * ts + 2, ts - 4, ts - 4);
    }

    ctx.globalAlpha = canPlace ? 0.88 : 0.45;
    const ghostTower: PlacedTower = {
      uid: 'ghost',
      towerId,
      col,
      row,
      x: cx,
      y: cy,
      tier: 1,
      totalSpent: cfg.cost,
      targetingMode: 'first',
      angle: -Math.PI / 2,
      cooldown: 0,
      recoil: 0,
      muzzleFlash: 0,
      spinPhase: 0,
      chargeGlow: 0,
      hp: cfg.baseMaxHp,
      maxHp: cfg.baseMaxHp,
      repairTimer: 0,
      maxRepairTime: 10,
      damageFlash: 0,
      kills: 0,
      damageDealt: 0,
      buffedFireRateMult: 1,
      buffedRangeMult: 1,
      buffedStealthDetect: false,
      empSlowTimer: 0,
    };
    this.drawTower(ctx, engine, ghostTower, false);
    ctx.restore();
  }

  /**
   * Highlights all damaged or offline towers when Field Repair Mode is active,
   * showing their exact 50% instant-repair cost!
   */
  private drawRepairModeOverlay(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    hoverTile: GridCoord | null
  ): void {
    const t = engine.elapsedTime;
    const pulse = 0.6 + Math.sin(t * 6.5) * 0.35;

    ctx.save();
    for (const tower of engine.towers) {
      const needsRepair = tower.repairTimer > 0 || tower.hp < tower.maxHp;
      if (!needsRepair) continue;

      const cost = engine.getRepairCost(tower);
      const canAfford = engine.funds >= cost;
      const isHovered = hoverTile?.col === tower.col && hoverTile?.row === tower.row;

      // Pulsing tactical repair targeting ring
      ctx.strokeStyle = canAfford
        ? isHovered
          ? '#bef264'
          : `rgba(132, 204, 22, ${pulse})`
        : `rgba(248, 113, 113, ${pulse})`;
      ctx.lineWidth = isHovered ? 3.2 : 2.1;
      ctx.beginPath();
      ctx.arc(tower.x, tower.y, isHovered ? 26 : 23, 0, Math.PI * 2);
      ctx.stroke();

      if (isHovered) {
        ctx.fillStyle = canAfford ? 'rgba(132, 204, 22, 0.22)' : 'rgba(239, 68, 68, 0.22)';
        ctx.beginPath();
        ctx.arc(tower.x, tower.y, 26, 0, Math.PI * 2);
        ctx.fill();
      }

      // Floating price tag badge above repairable tower
      const label = `🔧 $${cost}`;
      ctx.font = 'bold 9.5px monospace';
      const w = ctx.measureText(label).width + 10;
      const bx = tower.x - w / 2;
      const by = tower.y - 36;

      ctx.fillStyle = canAfford ? 'rgba(20, 48, 14, 0.94)' : 'rgba(69, 10, 10, 0.94)';
      ctx.strokeStyle = canAfford ? '#a3e635' : '#f87171';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, w, 14, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = canAfford ? '#d9f99d' : '#fecaca';
      ctx.textAlign = 'center';
      ctx.fillText(label, tower.x, by + 10);
    }
    ctx.restore();
  }

  private drawSupportAuras(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const ts = engine.map.tileSize;

    for (const support of engine.towers) {
      if (support.repairTimer > 0) continue;

      if (support.towerId === 'ew_radar') {
        const tierCfg = TOWER_MAP.ew_radar.tiers[support.tier - 1];
        const radius = tierCfg.range * ts;
        const radiusSq = radius * radius;

        ctx.save();
        const domeGrad = ctx.createRadialGradient(support.x, support.y, 10, support.x, support.y, radius);
        domeGrad.addColorStop(0, 'rgba(16, 185, 129, 0.09)');
        domeGrad.addColorStop(1, 'rgba(52, 211, 153, 0.13)');
        ctx.fillStyle = domeGrad;
        ctx.beginPath();
        ctx.arc(support.x, support.y, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(52, 211, 153, 0.28)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 6]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.moveTo(support.x, support.y);
        ctx.arc(support.x, support.y, radius, support.angle, support.angle + 0.55);
        ctx.closePath();
        ctx.fillStyle = 'rgba(52, 211, 153, 0.13)';
        ctx.fill();

        ctx.strokeStyle = 'rgba(52, 211, 153, 0.25)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 5]);
        for (const ally of engine.towers) {
          if (ally.uid === support.uid || ally.towerId === 'ew_radar' || ally.towerId === 'supply_depot') continue;
          if ((ally.x - support.x) ** 2 + (ally.y - support.y) ** 2 <= radiusSq) {
            ctx.beginPath();
            ctx.moveTo(support.x, support.y);
            ctx.lineTo(ally.x, ally.y);
            ctx.stroke();
          }
        }
        ctx.restore();
      } else if (support.towerId === 'supply_depot') {
        // Subtle green engineer repair beams to nearby damaged/repairing towers!
        const tierCfg = TOWER_MAP.supply_depot.tiers[support.tier - 1];
        const radiusSq = (tierCfg.range * ts) ** 2;
        ctx.save();
        ctx.strokeStyle = 'rgba(163, 230, 53, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = -engine.elapsedTime * 24;
        for (const ally of engine.towers) {
          if (ally.uid === support.uid) continue;
          if (ally.hp >= ally.maxHp && ally.repairTimer <= 0) continue;
          if ((ally.x - support.x) ** 2 + (ally.y - support.y) ** 2 <= radiusSq) {
            ctx.beginPath();
            ctx.moveTo(support.x, support.y);
            ctx.lineTo(ally.x, ally.y);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }
  }

  private drawTowerRangeRing(ctx: CanvasRenderingContext2D, engine: GameEngine, tower: PlacedTower): void {
    const cfg = TOWER_MAP[tower.towerId];
    const tierCfg = cfg.tiers[tower.tier - 1];
    const radius = tierCfg.range * tower.buffedRangeMult * engine.map.tileSize;

    ctx.save();
    ctx.beginPath();
    ctx.arc(tower.x, tower.y, radius, 0, Math.PI * 2);
    ctx.fillStyle =
      cfg.domain === 'air'
        ? 'rgba(56, 189, 248, 0.10)'
        : cfg.domain === 'support'
          ? 'rgba(52, 211, 153, 0.11)'
          : 'rgba(250, 204, 21, 0.08)';
    ctx.fill();
    ctx.strokeStyle = cfg.accentColor;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.restore();
  }

  private drawDistinctPedestal(ctx: CanvasRenderingContext2D, tower: PlacedTower, accentColor: string): void {
    // Cast ground shadow
    ctx.fillStyle = 'rgba(10, 14, 8, 0.46)';
    ctx.beginPath();
    ctx.roundRect(-20, -14, 46, 42, 5);
    ctx.fill();

    if (tower.towerId === 'mg_nest' || tower.towerId === 'anti_tank') {
      // Sandbagged dirt fortification bunker!
      ctx.fillStyle = '#333b2c';
      ctx.beginPath();
      ctx.arc(0, -1, 21, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.translate(19, 0);
        ctx.fillStyle = '#a39376';
        ctx.beginPath();
        ctx.roundRect(-4.5, -5.5, 8.5, 11, 3);
        ctx.fill();
        ctx.strokeStyle = '#473e2e';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    if (tower.towerId === 'laser_turret' || tower.towerId === 'helios_laser') {
      // Sleek High-Tech Octagonal White-Steel Optical Battery Pad
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const px = Math.cos(a) * 23;
        const py = Math.sin(a) * 22 + 3;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const px = Math.cos(a) * 23;
        const py = Math.sin(a) * 21 - 2;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      return;
    }

    if (tower.towerId === 'reaper_pad') {
      // Tactical Dark Asphalt UCAV Helipad with Yellow H/Runway Chevrons
      ctx.fillStyle = '#27272a';
      ctx.beginPath();
      ctx.roundRect(-24, -22, 48, 44, 4);
      ctx.fill();
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(-20, -18, 40, 36);
      ctx.setLineDash([]);
      return;
    }

    // Default 3D Beveled Concrete Pedestal Slab with Hazard Collar
    ctx.fillStyle = '#5e5d56';
    ctx.beginPath();
    ctx.roundRect(-23, -17, 46, 41, 4);
    ctx.fill();
    ctx.strokeStyle = '#262622';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = this.concretePattern ?? '#a4a198';
    ctx.beginPath();
    ctx.roundRect(-23, -22, 46, 39, 4);
    ctx.fill();
    ctx.strokeStyle = '#3b3a35';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 4 Corner steel anchor bolts
    ctx.fillStyle = '#27272a';
    for (const [bx, by] of [
      [-17, -16],
      [17, -16],
      [-17, 11],
      [17, 11],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Circular armored swivel ring + hazard collar
    const baseGrad = ctx.createRadialGradient(-4, -6, 2, 0, -2, 15);
    baseGrad.addColorStop(0, '#5a6354');
    baseGrad.addColorStop(1, '#2b3027');
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.ellipse(0, -2, 15, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#eab308';
    ctx.fillRect(-6, 4, 12, 4);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-3, 4, 2.5, 4);
    ctx.fillRect(2, 4, 2.5, 4);

    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.arc(16, -16, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawTower(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    tower: PlacedTower,
    selected: boolean
  ): void {
    const cfg = TOWER_MAP[tower.towerId];
    const recoil = tower.recoil * 5.2;
    const isOffline = tower.repairTimer > 0;
    const tileScale = engine.map.tileSize / 64; // 0.75 on zoomed-out 48px grid!

    ctx.save();
    ctx.translate(tower.x, tower.y);
    ctx.scale(tileScale, tileScale);

    if (selected) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.arc(0, -2, 31, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (tower.buffedFireRateMult > 1 && !isOffline) {
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -2, 28, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (isOffline) {
      ctx.globalAlpha = 0.55;
    }

    this.drawDistinctPedestal(ctx, tower, cfg.accentColor);

    // Elevated Turret Assembly
    ctx.save();
    ctx.translate(0, -5);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(3, 5, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(tower.angle);

    switch (tower.towerId) {
      case 'mg_nest': {
        const g = ctx.createLinearGradient(-10, -10, 10, 10);
        g.addColorStop(0, '#6a7852');
        g.addColorStop(1, '#39422b');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(-10, -9.5, 20, 19, 4);
        ctx.fill();
        ctx.strokeStyle = '#1b2015';
        ctx.lineWidth = 1.3;
        ctx.stroke();

        const spinShift = Math.sin(tower.spinPhase) * 1.4;
        if (tower.tier <= 2) {
          ctx.fillStyle = '#27272a';
          ctx.fillRect(6 - recoil, -5.5, 19, 3.6);
          ctx.fillRect(6 - recoil, 1.9, 19, 3.6);
          ctx.fillStyle = '#eab308';
          ctx.fillRect(21 - recoil, -5.5, 3.5, 3.6);
          ctx.fillRect(21 - recoil, 1.9, 3.5, 3.6);
        } else {
          // Animated Spinning Gatling Minigun / GAU-19!
          ctx.fillStyle = '#27272a';
          ctx.fillRect(5 - recoil * 0.7, -7.5, 11, 15);
          ctx.fillStyle = tower.tier === 4 ? '#facc15' : '#94a3b8';
          ctx.fillRect(14 - recoil, -5.2 + spinShift * 0.4, 15, 2.2);
          ctx.fillRect(14 - recoil, -1.1 - spinShift * 0.4, 15, 2.2);
          ctx.fillRect(14 - recoil, 3.0 + spinShift * 0.4, 15, 2.2);
          ctx.fillStyle = '#18181b';
          ctx.fillRect(22 - recoil, -6.5, 3, 13);
        }
        break;
      }

      case 'laser_turret': {
        // Brand-New HELIOS Tactical Laser Turret (Ground + Air Energy Beam!)
        const tierGlow =
          tower.tier === 1 ? '#34d399' : tower.tier === 2 ? '#38bdf8' : tower.tier === 3 ? '#a855f7' : '#facc15';
        const lGrad = ctx.createLinearGradient(-13, -12, 13, 12);
        lGrad.addColorStop(0, '#f1f5f9');
        lGrad.addColorStop(0.5, '#94a3b8');
        lGrad.addColorStop(1, '#334155');
        ctx.fillStyle = lGrad;
        ctx.beginPath();
        ctx.roundRect(-13, -11, 24, 22, 5);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Twin heat-sink side cooling rails pulsing with energy!
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-10, -13, 16, 4);
        ctx.fillRect(-10, 9, 16, 4);
        const pulse = 0.55 + Math.sin(engine.elapsedTime * 8) * 0.35 + tower.chargeGlow * 0.3;
        ctx.fillStyle = tierGlow;
        ctx.globalAlpha *= Math.min(1, pulse);
        ctx.fillRect(-8, -12, 12, 2);
        ctx.fillRect(-8, 10, 12, 2);
        ctx.globalAlpha = isOffline ? 0.55 : 1;

        // Forward focusing emitter barrel & glowing crystal lens
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(7 - recoil * 0.5, -5.5, 14, 11);
        ctx.fillStyle = tierGlow;
        ctx.beginPath();
        ctx.arc(20 - recoil * 0.5, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(21 - recoil * 0.5, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'anti_tank': {
        const hGrad = ctx.createLinearGradient(-11, -11, 11, 11);
        hGrad.addColorStop(0, '#787f68');
        hGrad.addColorStop(1, '#44493b');
        ctx.fillStyle = hGrad;
        ctx.beginPath();
        ctx.roundRect(-11, -10, 22, 20, 3);
        ctx.fill();
        ctx.strokeStyle = '#1f221b';
        ctx.lineWidth = 1.3;
        ctx.stroke();

        const pods = tower.tier >= 3 ? [-11, -3.5, 3.5, 11] : [-8, 8];
        for (const py of pods) {
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(-6 - recoil, py - 3.3, 24, 6.6);
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 1;
          ctx.strokeRect(-6 - recoil, py - 3.3, 24, 6.6);
          ctx.fillStyle = tower.tier === 4 ? '#dc2626' : '#f97316';
          ctx.fillRect(12 - recoil, py - 2.6, 5.5, 5.2);
        }
        break;
      }

      case 'abrams_turret': {
        // Hull-down M1A2 Abrams Tank Turret
        const abGrad = ctx.createLinearGradient(-16, -13, 14, 13);
        abGrad.addColorStop(0, '#c2b086');
        abGrad.addColorStop(0.5, '#9c8b62');
        abGrad.addColorStop(1, '#5e533a');
        ctx.fillStyle = abGrad;
        ctx.beginPath();
        ctx.moveTo(14, -5);
        ctx.lineTo(14, 5);
        ctx.lineTo(3, 13);
        ctx.lineTo(-16, 11);
        ctx.lineTo(-16, -11);
        ctx.lineTo(3, -13);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#292418';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#474030';
        ctx.fillRect(-17, -9, 5, 18);
        ctx.fillStyle = '#3f3b32';
        ctx.fillRect(10 - recoil, -2.8, 22 + tower.tier, 5.6);
        ctx.fillStyle = '#6b624d';
        ctx.fillRect(16 - recoil, -4, 7, 8);
        break;
      }

      case 'artillery': {
        const aGrad = ctx.createLinearGradient(-15, -13, 15, 13);
        aGrad.addColorStop(0, '#75825d');
        aGrad.addColorStop(1, '#424a34');
        ctx.fillStyle = aGrad;
        ctx.beginPath();
        ctx.roundRect(-14, -12, 27, 24, 4);
        ctx.fill();
        ctx.strokeStyle = '#1c2016';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        if (tower.tier >= 3) {
          ctx.fillStyle = '#7f1d1d';
          ctx.fillRect(-8 - recoil, -10, 27, 20);
          for (let py = -7; py <= 7; py += 7) {
            ctx.fillStyle = '#f97316';
            ctx.fillRect(15 - recoil, py - 2, 4.5, 4);
          }
        } else {
          ctx.fillStyle = '#27272a';
          ctx.fillRect(6 - recoil, -4, 24 + tower.tier * 2, 8);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(27 + tower.tier * 2 - recoil, -5.2, 4.5, 10.4);
        }
        break;
      }

      case 'switchblade': {
        const swGrad = ctx.createLinearGradient(-12, -12, 12, 12);
        swGrad.addColorStop(0, '#52525b');
        swGrad.addColorStop(1, '#27272a');
        ctx.fillStyle = swGrad;
        ctx.beginPath();
        ctx.roundRect(-12, -11, 24, 22, 3);
        ctx.fill();
        const tubes = tower.tier >= 3 ? [-8, -2.7, 2.7, 8] : [-6, 0, 6];
        for (const ty of tubes) {
          ctx.fillStyle = '#3f4738';
          ctx.fillRect(-7 - recoil * 0.6, ty - 2.1, 22, 4.2);
          ctx.fillStyle = '#fb7185';
          ctx.fillRect(12 - recoil * 0.6, ty - 1.5, 4, 3);
        }
        break;
      }

      case 'sam_launcher': {
        const sGrad = ctx.createLinearGradient(-12, -12, 12, 12);
        sGrad.addColorStop(0, '#64748b');
        sGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = sGrad;
        ctx.beginPath();
        ctx.roundRect(-12, -12, 24, 24, 4);
        ctx.fill();
        const pods = tower.tier === 4 ? [-11, -3.7, 3.7, 11] : [-8.5, 8.5];
        for (const py of pods) {
          ctx.fillStyle = tower.tier === 4 ? '#e2e8f0' : '#0284c7';
          ctx.fillRect(-7 - recoil, py - 3.4, 25 + (tower.tier === 4 ? 4 : 0), 6.8);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(15 + (tower.tier === 4 ? 4 : 0) - recoil, py - 2.2, 4, 4.4);
        }
        break;
      }

      case 'helios_laser': {
        const thGrad = ctx.createLinearGradient(-13, -12, 13, 12);
        thGrad.addColorStop(0, '#4f46e5');
        thGrad.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = thGrad;
        ctx.beginPath();
        ctx.roundRect(-13, -12, 26, 24, 5);
        ctx.fill();
        ctx.fillStyle = '#e0e7ff';
        ctx.fillRect(-6 - recoil, -10.5, 25, 5.5);
        ctx.fillRect(-6 - recoil, 5, 25, 5.5);
        const lGlow = 0.7 + Math.sin(engine.elapsedTime * 7) * 0.3;
        ctx.fillStyle = `rgba(129, 140, 248, ${lGlow})`;
        ctx.beginPath();
        ctx.arc(2, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'ciws': {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
        ctx.fill();
        const domeGrad = ctx.createRadialGradient(-4, -4, 1.5, -2, 0, 9.5);
        domeGrad.addColorStop(0, '#ffffff');
        domeGrad.addColorStop(1, '#475569');
        ctx.fillStyle = domeGrad;
        ctx.beginPath();
        ctx.arc(-2, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        const barrelVib = Math.sin(tower.spinPhase) * 0.8;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(6 - recoil, -3 + barrelVib, 21, 6);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(16 - recoil, -1.4 + barrelVib, 10, 2.8);
        break;
      }

      case 'reaper_pad': {
        const bob = Math.sin(engine.elapsedTime * 4) * 1.6;
        ctx.translate(0, bob);
        const rpGrad = ctx.createLinearGradient(-14, -20, 18, 20);
        rpGrad.addColorStop(0, '#cbd5e1');
        rpGrad.addColorStop(1, '#64748b');
        ctx.fillStyle = rpGrad;
        ctx.beginPath();
        ctx.moveTo(19, 0);
        ctx.lineTo(6, -3.5);
        ctx.lineTo(1, -21);
        ctx.lineTo(-4, -21);
        ctx.lineTo(-2, -3.2);
        ctx.lineTo(-14, -8);
        ctx.lineTo(-16, -6);
        ctx.lineTo(-12, 0);
        ctx.lineTo(-16, 6);
        ctx.lineTo(-14, 8);
        ctx.lineTo(-2, 3.2);
        ctx.lineTo(-4, 21);
        ctx.lineTo(1, 21);
        ctx.lineTo(6, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        // Spinning rear pusher propeller blur
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.7)';
        ctx.lineWidth = 2;
        const pSpan = 4 + Math.abs(Math.sin(tower.spinPhase)) * 4;
        ctx.beginPath();
        ctx.moveTo(-15, -pSpan);
        ctx.lineTo(-15, pSpan);
        ctx.stroke();
        break;
      }

      case 'ew_radar': {
        const dishGrad = ctx.createRadialGradient(-3, -3, 2, 0, 0, 15);
        dishGrad.addColorStop(0, '#e2e8f0');
        dishGrad.addColorStop(1, '#475569');
        ctx.fillStyle = dishGrad;
        ctx.beginPath();
        ctx.ellipse(-2, 0, 11, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        const pulse = 0.65 + Math.sin(engine.elapsedTime * 8) * 0.35;
        ctx.fillStyle = `rgba(52, 211, 153, ${pulse})`;
        ctx.beginPath();
        ctx.arc(10, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'supply_depot': {
        ctx.rotate(-tower.angle);
        ctx.fillStyle = '#3f5930';
        ctx.fillRect(-14, -11, 18, 10);
        ctx.strokeStyle = '#1b2914';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(-14, -11, 18, 10);
        ctx.fillStyle = '#9c8656';
        ctx.fillRect(-14, 2, 13, 9);
        ctx.strokeRect(-14, 2, 13, 9);
        ctx.fillStyle = '#b91c1c';
        ctx.beginPath();
        ctx.arc(9, -6, 4.2, 0, Math.PI * 2);
        ctx.fill();
        const blink = 0.6 + Math.sin(tower.spinPhase * 2) * 0.4;
        ctx.fillStyle = `rgba(163, 230, 53, ${blink})`;
        ctx.beginPath();
        ctx.arc(-2, -1, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#14532d';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('$', -2, 3);
        break;
      }
    }

    if (tower.muzzleFlash > 0.12 && cfg.projectileKind !== 'laser') {
      const flashR = 7 + tower.muzzleFlash * 7;
      const mf = ctx.createRadialGradient(25, 0, 1, 25, 0, flashR);
      mf.addColorStop(0, `rgba(255, 255, 255, ${tower.muzzleFlash})`);
      mf.addColorStop(0.45, `rgba(253, 224, 71, ${tower.muzzleFlash * 0.9})`);
      mf.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = mf;
      ctx.beginPath();
      ctx.arc(25, 0, flashR, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Red flash when hit by enemy fire
    if (tower.damageFlash > 0.1) {
      ctx.fillStyle = `rgba(239, 68, 68, ${tower.damageFlash * 0.45})`;
      ctx.beginPath();
      ctx.arc(0, -2, 23, 0, Math.PI * 2);
      ctx.fill();
    }

    // EMP / Cryo Slowdown static halo when jammed by futuristic enemies!
    if (tower.empSlowTimer > 0 && !isOffline) {
      const pulse = 0.55 + Math.sin(engine.elapsedTime * 14) * 0.35;
      ctx.strokeStyle = `rgba(192, 132, 252, ${pulse})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, -2, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#e9d5ff';
      ctx.font = 'bold 8.5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('⚡EMP', 0, -24);
    }

    // Gold Military Rank Chevrons
    ctx.globalAlpha = 1;
    for (let i = 0; i < tower.tier; i++) {
      const cy = -18 - i * 4.2;
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(9, cy + 2.5);
      ctx.lineTo(13, cy - 1);
      ctx.lineTo(17, cy + 2.5);
      ctx.stroke();

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(9, cy + 2.5);
      ctx.lineTo(13, cy - 1);
      ctx.lineTo(17, cy + 2.5);
      ctx.stroke();
    }

    // ---- TOWER HEALTH BAR & OFFLINE REPAIR COUNTDOWN OVERLAY ----
    if (isOffline) {
      const repairProgress = 1 - tower.repairTimer / tower.maxRepairTime;
      // Circular repair progress ring
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.beginPath();
      ctx.arc(0, -4, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -4, 12, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -4, 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * repairProgress);
      ctx.stroke();

      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 9.5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.ceil(tower.repairTimer)}s`, 0, -0.5);

      ctx.fillStyle = engine.waveActive ? 'rgba(127, 29, 29, 0.9)' : 'rgba(120, 53, 15, 0.94)';
      ctx.beginPath();
      ctx.roundRect(-24, 16, 48, 11, 2.5);
      ctx.fill();
      ctx.fillStyle = engine.waveActive ? '#fecaca' : '#fde68a';
      ctx.font = 'bold 7.5px monospace';
      ctx.fillText(engine.waveActive ? 'REPAIR' : 'PAUSED', 0, 24);
    } else if (tower.hp < tower.maxHp) {
      const hpRatio = Math.max(0, Math.min(1, tower.hp / tower.maxHp));
      const bw = 34;
      ctx.fillStyle = 'rgba(10, 12, 10, 0.85)';
      ctx.fillRect(-bw / 2 - 1, 20, bw + 2, 6);
      ctx.fillStyle = hpRatio > 0.5 ? '#4ade80' : hpRatio > 0.25 ? '#facc15' : '#ef4444';
      ctx.fillRect(-bw / 2, 21, bw * hpRatio, 4);
    }

    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, enemy: ActiveEnemy): void {
    const cfg = ENEMY_MAP[enemy.enemyId];
    const isStealth = cfg.traits.includes('stealth');
    const isStealthedVisual = isStealth && enemy.revealedTimer <= 0;

    ctx.save();
    ctx.translate(enemy.x, enemy.y);

    if (isStealthedVisual) ctx.globalAlpha = 0.4;

    // Ground shadow
    ctx.save();
    if (enemy.domain === 'air') {
      ctx.translate(12, 18);
      ctx.rotate(enemy.angle);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 0, cfg.radius * 1.15, cfg.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.translate(3, 4);
      ctx.rotate(enemy.angle);
      ctx.fillStyle = 'rgba(18, 14, 8, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 0, cfg.radius * 1.05, cfg.radius * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.rotate(enemy.angle);
    ctx.scale(0.86, 0.86); // Crisp detailed silhouette for zoomed-out 48px tiles!

    const relTurret = enemy.turretAngle - enemy.angle;
    const treadShift = (enemy.pathProgress * 0.45) % 5;
    const drawAnimatedTracks = (x: number, y: number, w: number, h: number) => {
      ctx.fillStyle = '#141518';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#3f444d';
      ctx.lineWidth = 1.1;
      for (let tx = x + treadShift; tx < x + w; tx += 5) {
        ctx.beginPath();
        ctx.moveTo(tx, y + 0.5);
        ctx.lineTo(tx, y + h - 0.5);
        ctx.stroke();
      }
    };
    const drawHeadlights = (hx: number, spreadY: number) => {
      ctx.save();
      const hl = ctx.createLinearGradient(hx, 0, hx + 18, 0);
      hl.addColorStop(0, 'rgba(254, 249, 195, 0.34)');
      hl.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = hl;
      ctx.beginPath();
      ctx.moveTo(hx, -spreadY - 1);
      ctx.lineTo(hx + 18, -spreadY - 5);
      ctx.lineTo(hx + 18, spreadY + 5);
      ctx.lineTo(hx, spreadY + 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(hx - 0.8, -spreadY - 1.2, 2, 2.2);
      ctx.fillRect(hx - 0.8, spreadY - 1, 2, 2.2);
      ctx.restore();
    };
    const drawEnemyMuzzle = (mx: number, my: number, color = '#fde047', r = 5.5) => {
      if (enemy.muzzleFlash <= 0.12) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const mg = ctx.createRadialGradient(mx, my, 0.5, mx, my, r * enemy.muzzleFlash);
      mg.addColorStop(0, '#ffffff');
      mg.addColorStop(0.45, color);
      mg.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mx, my, r * enemy.muzzleFlash, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    switch (enemy.enemyId) {
      case 'infantry': {
        const stride = Math.sin(enemy.pathProgress * 0.32) * 1.8;
        const squad: [number, number, number][] = [
          [6 + stride, -5.5, 1],
          [-5 - stride, -4.5, -1],
          [5 - stride, 5.5, -1],
          [-5 + stride, 5, 1],
        ];
        for (const [tx, ty, phase] of squad) {
          // Boots stepping
          ctx.fillStyle = '#18181b';
          ctx.fillRect(tx - 1.5 + stride * phase * 0.4, ty - 2.6, 2.5, 1.4);
          ctx.fillRect(tx - 1.5 - stride * phase * 0.4, ty + 1.2, 2.5, 1.4);
          // Backpack + tactical vest torso
          ctx.fillStyle = '#364129';
          ctx.fillRect(tx - 4.2, ty - 2.4, 2.6, 4.8);
          ctx.fillStyle = '#556343';
          ctx.beginPath();
          ctx.ellipse(tx, ty, 3.1, 4.4, 0, 0, Math.PI * 2);
          ctx.fill();
          // Rifle
          ctx.fillStyle = '#18181b';
          ctx.fillRect(tx + 1, ty + 1, 7, 1.5);
          // Helmet with specular glint + red squad armband
          ctx.fillStyle = '#2d3722';
          ctx.beginPath();
          ctx.arc(tx + 0.3, ty, 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#73855c';
          ctx.beginPath();
          ctx.arc(tx - 0.3, ty - 0.6, 1.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(tx - 1, ty - 3.6, 2.2, 1.4);
        }
        break;
      }
      case 'tigr': {
        drawHeadlights(14, 4.5);
        ctx.fillStyle = '#111317';
        for (const [wx, wy] of [
          [7, -9.5],
          [-8, -9.5],
          [7, 6.2],
          [-8, 6.2],
        ]) {
          ctx.fillRect(wx - 3.2, wy, 6.4, 3.2);
          ctx.fillStyle = '#475569';
          ctx.fillRect(wx - 1.5, wy + 0.8, 3, 1.6);
          ctx.fillStyle = '#111317';
        }
        const tGrad = ctx.createLinearGradient(0, -8, 0, 8);
        tGrad.addColorStop(0, '#7c8669');
        tGrad.addColorStop(0.5, '#646d54');
        tGrad.addColorStop(1, '#464d3b');
        ctx.fillStyle = tGrad;
        ctx.beginPath();
        ctx.roundRect(-14.5, -7.8, 29, 15.6, 2.8);
        ctx.fill();
        ctx.strokeStyle = '#262b20';
        ctx.lineWidth = 1;
        ctx.stroke();
        // Hood vents & armored windshield
        ctx.fillStyle = '#2f3528';
        ctx.fillRect(8.5, -4.5, 4, 9);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(2.8, -5.8, 4.8, 11.6);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.fillRect(3.2, -5.2, 1.4, 10.4);
        // Roof spare hatch & red stripe
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-12, -2, 4.5, 4);
        ctx.fillStyle = '#3f4736';
        ctx.beginPath();
        ctx.arc(-4, 0, 3.4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'btr82': {
        drawHeadlights(17, 5.2);
        for (const wx of [-13, -5, 4, 12]) {
          ctx.fillStyle = '#141518';
          ctx.fillRect(wx - 2.6, -11.4, 5.2, 2.8);
          ctx.fillRect(wx - 2.6, 8.6, 5.2, 2.8);
        }
        const bGrad = ctx.createLinearGradient(0, -10, 0, 10);
        bGrad.addColorStop(0, '#778566');
        bGrad.addColorStop(0.5, '#5d694f');
        bGrad.addColorStop(1, '#3e4735');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.lineTo(13, -9.8);
        ctx.lineTo(-16, -9.8);
        ctx.lineTo(-19.5, -6);
        ctx.lineTo(-19.5, 6);
        ctx.lineTo(-16, 9.8);
        ctx.lineTo(13, 9.8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#252b1f';
        ctx.lineWidth = 1;
        ctx.stroke();
        // Engine grilles + identification stripe
        ctx.fillStyle = '#2b3224';
        ctx.fillRect(-16, -6.5, 5, 13);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-10.5, -8.4, 3.2, 16.8);
        // Independently rotating 30mm autocannon turret
        ctx.save();
        ctx.translate(2.5, 0);
        ctx.rotate(relTurret);
        ctx.fillStyle = '#48543d';
        ctx.beginPath();
        ctx.arc(0, 0, 6.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1e2419';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.fillStyle = '#18181b';
        ctx.fillRect(3, -1.6, 15, 3.2);
        ctx.fillStyle = '#52525b';
        ctx.fillRect(15, -2.1, 3, 4.2);
        drawEnemyMuzzle(19, 0, '#fb923c', 6);
        ctx.restore();
        break;
      }
      case 'bmp3': {
        drawHeadlights(17, 5.5);
        drawAnimatedTracks(-18.5, -12.4, 37, 4.8);
        drawAnimatedTracks(-18.5, 7.6, 37, 4.8);
        const hGrad = ctx.createLinearGradient(0, -9.5, 0, 9.5);
        hGrad.addColorStop(0, '#6d825d');
        hGrad.addColorStop(0.5, '#556749');
        hGrad.addColorStop(1, '#394631');
        ctx.fillStyle = hGrad;
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.lineTo(13.5, -9.2);
        ctx.lineTo(-17.5, -9.2);
        ctx.lineTo(-17.5, 9.2);
        ctx.lineTo(13.5, 9.2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#20291c';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(-13.5, -7.8, 3.5, 15.6);
        // Independently rotating twin-barrel BMP-3 turret
        ctx.save();
        ctx.translate(1.5, 0);
        ctx.rotate(relTurret);
        ctx.fillStyle = '#435238';
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1c2417';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.fillStyle = '#18181b';
        ctx.fillRect(4, -2.8, 16, 2.5);
        ctx.fillRect(4, 0.8, 12, 1.7);
        ctx.fillStyle = '#657557';
        ctx.beginPath();
        ctx.arc(-2, -2, 2, 0, Math.PI * 2);
        ctx.fill();
        drawEnemyMuzzle(21, -1.5, '#fb923c', 6.5);
        ctx.restore();
        break;
      }
      case 'krasukha_ew': {
        drawHeadlights(18, 6);
        // Animated pulsing crimson ECM repair aura ring
        const pulse = 0.4 + Math.sin(enemy.rotorPhase * 0.25) * 0.25;
        ctx.save();
        ctx.strokeStyle = `rgba(244, 63, 94, ${pulse})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = -enemy.rotorPhase * 2;
        ctx.beginPath();
        ctx.arc(0, 0, 44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // 8x8 heavy truck wheels
        ctx.fillStyle = '#111317';
        for (const wx of [-13, -5, 4, 12]) {
          ctx.fillRect(wx - 2.5, -11.5, 5, 2.5);
          ctx.fillRect(wx - 2.5, 9, 5, 2.5);
        }
        const kGrad = ctx.createLinearGradient(0, -10, 0, 10);
        kGrad.addColorStop(0, '#64748b');
        kGrad.addColorStop(1, '#334155');
        ctx.fillStyle = kGrad;
        ctx.beginPath();
        ctx.roundRect(-18.5, -9.8, 37, 19.6, 2.5);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.stroke();
        // Cab windshield
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(11, -7, 4.5, 14);
        // Rotating dual parabolic ECM dishes!
        for (const [dx, rad, spd] of [
          [-8, 6, 0.2],
          [3, 4.8, -0.28],
        ]) {
          ctx.save();
          ctx.translate(dx, 0);
          ctx.rotate(enemy.rotorPhase * spd);
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.strokeStyle = '#e11d48';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(rad, 0);
          ctx.stroke();
          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        break;
      }
      case 't90m': {
        drawHeadlights(18, 6.5);
        drawAnimatedTracks(-20.5, -14.5, 41, 5.8);
        drawAnimatedTracks(-20.5, 8.7, 41, 5.8);
        const hullGrad = ctx.createLinearGradient(0, -10, 0, 10);
        hullGrad.addColorStop(0, '#6d7a5d');
        hullGrad.addColorStop(0.5, '#556148');
        hullGrad.addColorStop(1, '#394230');
        ctx.fillStyle = hullGrad;
        ctx.fillRect(-18.5, -9.8, 37, 19.6);
        ctx.strokeStyle = '#20261b';
        ctx.lineWidth = 1;
        ctx.strokeRect(-18.5, -9.8, 37, 19.6);
        // Side ERA reactive armor skirt bricks + rear engine vents
        ctx.fillStyle = '#47523c';
        for (let bx = -14; bx <= 12; bx += 6.5) {
          ctx.fillRect(bx, -11, 5, 2.2);
          ctx.fillRect(bx, 8.8, 5, 2.2);
        }
        ctx.fillStyle = '#293022';
        ctx.fillRect(-16, -6.5, 6.5, 13);

        // Rotating welded T-90M turret with glowing red Shtora IR dazzlers!
        ctx.save();
        ctx.translate(1, 0);
        ctx.rotate(relTurret);
        const turGrad = ctx.createLinearGradient(-10, -8, 10, 8);
        turGrad.addColorStop(0, '#5a664c');
        turGrad.addColorStop(1, '#333b2a');
        ctx.fillStyle = turGrad;
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(4.5, -9);
        ctx.lineTo(-9.5, -8);
        ctx.lineTo(-10.5, 8);
        ctx.lineTo(4.5, 9);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1b2116';
        ctx.lineWidth = 1;
        ctx.stroke();
        // Glowing Shtora-1 red eyes
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(5.2, -5.8, 2.8, 2.6);
        ctx.fillRect(5.2, 3.2, 2.8, 2.6);
        // Main 125mm smoothbore cannon + bore evacuator
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(7, -2, 22, 4);
        ctx.fillStyle = '#44403c';
        ctx.fillRect(15, -2.7, 5, 5.4);
        drawEnemyMuzzle(30, 0, '#fb923c', 8);
        ctx.restore();
        break;
      }
      case 't14_armata': {
        drawHeadlights(21, 6.5);
        drawAnimatedTracks(-22.5, -15.4, 45, 6.0);
        drawAnimatedTracks(-22.5, 9.4, 45, 6.0);
        const aGrad = ctx.createLinearGradient(0, -11, 0, 11);
        aGrad.addColorStop(0, '#5e6b56');
        aGrad.addColorStop(0.5, '#465240');
        aGrad.addColorStop(1, '#2b3327');
        ctx.fillStyle = aGrad;
        ctx.beginPath();
        ctx.moveTo(22.5, -7);
        ctx.lineTo(22.5, 7);
        ctx.lineTo(15, 11.2);
        ctx.lineTo(-21.5, 11.2);
        ctx.lineTo(-21.5, -11.2);
        ctx.lineTo(15, -11.2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 1.25;
        ctx.stroke();
        // Rear turbine vent slats
        ctx.fillStyle = '#1f241c';
        ctx.fillRect(-19, -7, 7, 14);
        // Rotating unmanned Armata angular turret
        ctx.save();
        ctx.translate(1, 0);
        ctx.rotate(relTurret);
        ctx.fillStyle = '#394234';
        ctx.beginPath();
        ctx.moveTo(13, -4);
        ctx.lineTo(13, 4);
        ctx.lineTo(4, 8.5);
        ctx.lineTo(-10, 7.5);
        ctx.lineTo(-10, -7.5);
        ctx.lineTo(4, -8.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.fillStyle = '#18181b';
        ctx.fillRect(10, -2.2, 24, 4.4);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(18, -2.8, 4.5, 5.6);
        drawEnemyMuzzle(35, 0, '#fb923c', 9);
        ctx.restore();
        break;
      }
      case 'tos1a': {
        drawHeadlights(23, 8);
        drawAnimatedTracks(-25.5, -18.5, 51, 6.8);
        drawAnimatedTracks(-25.5, 11.7, 51, 6.8);
        const bossGrad = ctx.createLinearGradient(0, -13, 0, 13);
        bossGrad.addColorStop(0, '#52525b');
        bossGrad.addColorStop(0.5, '#3f3f46');
        bossGrad.addColorStop(1, '#27272a');
        ctx.fillStyle = bossGrad;
        ctx.fillRect(-23.5, -13, 47, 26);
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-23.5, -13, 47, 26);
        // Rotating 24-tube thermobaric rocket rack
        ctx.save();
        ctx.translate(1, 0);
        ctx.rotate(relTurret);
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(-13, -11.5, 29, 23);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-13, -11.5, 29, 23);
        // 4 rows of glowing thermobaric warhead tubes
        for (let r = -8; r <= 8; r += 5.2) {
          ctx.fillStyle = '#18181b';
          ctx.fillRect(-10, r - 1.5, 23, 3);
          ctx.fillStyle = '#fb923c';
          ctx.fillRect(11, r - 1.1, 3.2, 2.2);
        }
        drawEnemyMuzzle(18, 0, '#f97316', 11);
        ctx.restore();
        break;
      }
      case 'shahed_drone': {
        const wingGrad = ctx.createLinearGradient(-10, -12, 14, 12);
        wingGrad.addColorStop(0, '#e2e8f0');
        wingGrad.addColorStop(1, '#94a3b8');
        ctx.fillStyle = wingGrad;
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(-10, -12.5);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-10, 12.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        // Wingtip stabilizers & red warhead nose
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-11, -13.5, 4, 2);
        ctx.fillRect(-11, 11.5, 4, 2);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(5.5, -1.8, 6.5, 3.6);
        // Spinning rear pusher prop blur
        const pH = 4 + Math.sin(enemy.rotorPhase * 3) * 2.5;
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-8, -pH);
        ctx.lineTo(-8, pH);
        ctx.stroke();
        break;
      }
      case 'lancet_drone': {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(4, -12.5);
        ctx.lineTo(4, 12.5);
        ctx.moveTo(-6, -9.5);
        ctx.lineTo(-6, 9.5);
        ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-11.5, -2.2, 23, 4.4);
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(9, -2.8);
        ctx.lineTo(9, 2.8);
        ctx.closePath();
        ctx.fill();
        // Glowing camera eye & rear prop
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(13.5, 0, 1.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'orlan_stealth': {
        const sGrad = ctx.createLinearGradient(-13, -15, 15, 15);
        sGrad.addColorStop(0, enemy.revealedTimer > 0 ? '#a855f7' : '#64748b');
        sGrad.addColorStop(1, enemy.revealedTimer > 0 ? '#581c87' : '#1e293b');
        ctx.fillStyle = sGrad;
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(2, -16);
        ctx.lineTo(-3.5, -15.5);
        ctx.lineTo(2, -2.5);
        ctx.lineTo(-14, -3.8);
        ctx.lineTo(-14, 3.8);
        ctx.lineTo(2, 2.5);
        ctx.lineTo(-3.5, 15.5);
        ctx.lineTo(2, 16);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = enemy.revealedTimer > 0 ? '#e879f9' : '#94a3b8';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        break;
      }
      case 'ka52':
      case 'mi28_havoc': {
        const isHavoc = enemy.enemyId === 'mi28_havoc';
        // Stub wings & missile pods
        ctx.fillStyle = isHavoc ? '#1e293b' : '#334155';
        ctx.fillRect(-3.5, -16, 7.5, 32);
        ctx.fillRect(-21, -2.6, 17, 5.2);
        // Tail stabilizer fin
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-22, -6.5, 4, 13);
        ctx.fillStyle = isHavoc ? '#ef4444' : '#f97316';
        ctx.fillRect(-1, -15, 5.5, 3.4);
        ctx.fillRect(-1, 11.6, 5.5, 3.4);
        // Shaded gunship fuselage + armored glass cockpit
        const fGrad = ctx.createLinearGradient(-12, -6, 16, 6);
        fGrad.addColorStop(0, isHavoc ? '#475569' : '#64748b');
        fGrad.addColorStop(1, isHavoc ? '#1e293b' : '#334155');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.ellipse(2, 0, 15, 5.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.stroke();
        // Tinted cockpit canopy
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.ellipse(9.5, 0, 4.8, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        // Blinking red/green navigation wingtip strobes
        if (Math.sin(enemy.rotorPhase * 0.45) > 0) {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(0, -16, 1.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.arc(0, 16, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        drawEnemyMuzzle(17, 0, '#fb923c', 7);
        // High-speed blurred rotor disc + spinning blades
        ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(241, 245, 249, 0.25)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.save();
        ctx.rotate(enemy.rotorPhase);
        ctx.strokeStyle = 'rgba(241, 245, 249, 0.88)';
        ctx.lineWidth = 2.1;
        const blades = isHavoc ? 5 : 3;
        for (let b = 0; b < blades; b++) {
          const a = (b / blades) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20);
          ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case 'su25':
      case 'su57_felon': {
        const isFelon = enemy.enemyId === 'su57_felon';
        // Flickering twin jet afterburner flames!
        const flameLen = 7.5 + Math.sin(enemy.rotorPhase * 3.5) * 2.5;
        ctx.fillStyle = isFelon ? '#c084fc' : '#f97316';
        ctx.beginPath();
        ctx.ellipse(-20 - flameLen * 0.25, -4, flameLen, 2.7, 0, 0, Math.PI * 2);
        ctx.ellipse(-20 - flameLen * 0.25, 4, flameLen, 2.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.ellipse(-18, -4, flameLen * 0.45, 1.3, 0, 0, Math.PI * 2);
        ctx.ellipse(-18, 4, flameLen * 0.45, 1.3, 0, 0, Math.PI * 2);
        ctx.fill();

        const jGrad = ctx.createLinearGradient(-22, -24, 24, 24);
        if (isFelon) {
          jGrad.addColorStop(0, '#334155');
          jGrad.addColorStop(0.5, '#1e293b');
          jGrad.addColorStop(1, '#0f172a');
        } else {
          jGrad.addColorStop(0, '#94a3b8');
          jGrad.addColorStop(0.5, '#64748b');
          jGrad.addColorStop(1, '#334155');
        }
        ctx.fillStyle = jGrad;
        ctx.beginPath();
        ctx.moveTo(26, 0);
        ctx.lineTo(7, -6);
        ctx.lineTo(-3, -25);
        ctx.lineTo(-11, -23);
        ctx.lineTo(-8, -6);
        ctx.lineTo(-20, -12.5);
        ctx.lineTo(-22, -8);
        ctx.lineTo(-15, 0);
        ctx.lineTo(-22, 8);
        ctx.lineTo(-20, 12.5);
        ctx.lineTo(-8, 6);
        ctx.lineTo(-11, 23);
        ctx.lineTo(-3, 25);
        ctx.lineTo(7, 6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = isFelon ? '#c084fc' : '#1e293b';
        ctx.lineWidth = 1.3;
        ctx.stroke();

        // Red wing stars / ordnance pylons + cockpit canopy
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-5, -16, 3.5, 2.2);
        ctx.fillRect(-5, 13.8, 3.5, 2.2);
        ctx.fillStyle = isFelon ? '#fbbf24' : '#38bdf8';
        ctx.beginPath();
        ctx.ellipse(10.5, 0, 5.8, 2.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.ellipse(11.5, -0.6, 2.5, 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        drawEnemyMuzzle(24, 0, isFelon ? '#c084fc' : '#fb923c', 7.5);
        break;
      }
      case 'emp_walker': {
        // Futuristic Kodiak EMP Hex-Walker (articulated knees + crackling rotating EMP ring!)
        const empPulse = 0.35 + Math.sin(enemy.rotorPhase * 0.3) * 0.25;
        ctx.save();
        ctx.strokeStyle = `rgba(192, 132, 252, ${empPulse})`;
        ctx.lineWidth = 2.1;
        ctx.setLineDash([6, 4]);
        ctx.lineDashOffset = -enemy.rotorPhase * 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 52, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // 6 Articulated Spider-Mech Legs with glowing violet knee joints
        const legSwing = Math.sin(enemy.pathProgress * 0.24) * 4.2;
        for (const [lx, ly, dir] of [
          [11, -15, 1],
          [0, -19, -1],
          [-11, -15, 1],
          [11, 15, -1],
          [0, 19, 1],
          [-11, 15, -1],
        ]) {
          const kx = lx * 0.65 + legSwing * dir * 0.5;
          const ky = ly * 0.65;
          ctx.strokeStyle = '#1e1b4b';
          ctx.lineWidth = 3.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(lx * 0.35, ly * 0.35);
          ctx.lineTo(kx, ky);
          ctx.lineTo(lx + legSwing * dir, ly);
          ctx.stroke();
          ctx.fillStyle = '#c084fc';
          ctx.beginPath();
          ctx.arc(kx, ky, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
        // Hexagonal armored mech chassis + pulsing reactor core
        const wGrad = ctx.createRadialGradient(-3, -3, 2, 0, 0, 16);
        wGrad.addColorStop(0, '#4c1d95');
        wGrad.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = wGrad;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const px = Math.cos(a) * 14.5;
          const py = Math.sin(a) * 13.5;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        const coreR = 5.2 + Math.sin(enemy.rotorPhase * 0.6) * 1.1;
        ctx.fillStyle = '#e879f9';
        ctx.beginPath();
        ctx.arc(0, 0, coreR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
        ctx.fill();
        drawEnemyMuzzle(14, 0, '#e879f9', 8);
        break;
      }
      case 'plasma_tank': {
        // Futuristic T-99 Twin Rail-Tank (animated treads + independent rotating twin crimson railgun turret!)
        drawHeadlights(22, 7.5);
        drawAnimatedTracks(-23.5, -16.5, 47, 6.2);
        drawAnimatedTracks(-23.5, 10.3, 47, 6.2);
        const pGrad = ctx.createLinearGradient(-22, -13, 23, 13);
        pGrad.addColorStop(0, '#334155');
        pGrad.addColorStop(0.5, '#1e293b');
        pGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.moveTo(23.5, -8);
        ctx.lineTo(23.5, 8);
        ctx.lineTo(14.5, 13.2);
        ctx.lineTo(-22.5, 12.2);
        ctx.lineTo(-22.5, -12.2);
        ctx.lineTo(14.5, -13.2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 1.45;
        ctx.stroke();

        // Rotating futuristic twin electromagnetic railgun turret!
        ctx.save();
        ctx.translate(-1, 0);
        ctx.rotate(relTurret);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(-11, -8.5, 20, 17, 3);
        ctx.fill();
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 1;
        ctx.stroke();
        // Twin glowing rail barrels
        ctx.fillStyle = '#334155';
        ctx.fillRect(6, -6.8, 26, 4.2);
        ctx.fillRect(6, 2.6, 26, 4.2);
        const glowAlpha = 0.65 + Math.sin(enemy.rotorPhase * 0.8) * 0.35;
        ctx.fillStyle = `rgba(251, 113, 133, ${glowAlpha})`;
        ctx.fillRect(10, -5.5, 21, 1.8);
        ctx.fillRect(10, 3.9, 21, 1.8);
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(-3, 0, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff1f2';
        ctx.beginPath();
        ctx.arc(-3, 0, 2, 0, Math.PI * 2);
        ctx.fill();
        drawEnemyMuzzle(33, -4.7, '#f43f5e', 7.5);
        drawEnemyMuzzle(33, 4.7, '#f43f5e', 7.5);
        ctx.restore();
        break;
      }
      case 'cryo_drone': {
        // Futuristic Buran Cryo-EMP Twin-Ducted VTOL with spinning cyan turbofans!
        const cGrad = ctx.createLinearGradient(-16, -15, 18, 15);
        cGrad.addColorStop(0, '#0891b2');
        cGrad.addColorStop(1, '#164e63');
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.moveTo(19, 0);
        ctx.lineTo(4, -15.5);
        ctx.lineTo(-14.5, -13.5);
        ctx.lineTo(-17.5, 0);
        ctx.lineTo(-14.5, 13.5);
        ctx.lineTo(4, 15.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        // Twin spinning cyan ducted lift fans
        for (const dy of [-9.5, 9.5]) {
          ctx.fillStyle = '#083344';
          ctx.beginPath();
          ctx.arc(-3, dy, 5.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.save();
          ctx.translate(-3, dy);
          ctx.rotate(enemy.rotorPhase * 1.3);
          ctx.strokeStyle = '#67e8f9';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-4.5, 0);
          ctx.lineTo(4.5, 0);
          ctx.moveTo(0, -4.5);
          ctx.lineTo(0, 4.5);
          ctx.stroke();
          ctx.restore();
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(-3, dy, 5.8, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.ellipse(9.5, 0, 4.8, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
        drawEnemyMuzzle(19, 0, '#67e8f9', 7);
        break;
      }
      case 'goliath_airship': {
        // Colossal Valkyrie Dreadnought Airship Boss!
        ctx.save();
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.42)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = -enemy.rotorPhase * 2;
        ctx.beginPath();
        ctx.arc(0, 0, 58, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Armored outrigger struts + Quad spinning lift turbines
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(12, -22);
        ctx.lineTo(12, 22);
        ctx.moveTo(-14, -20);
        ctx.lineTo(-14, 20);
        ctx.stroke();

        for (const [tx, ty] of [
          [12, -22],
          [-14, -20],
          [12, 22],
          [-14, 20],
        ]) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
          ctx.beginPath();
          ctx.arc(tx, ty, 11.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.save();
          ctx.translate(tx, ty);
          ctx.rotate(enemy.rotorPhase);
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-9.5, 0);
          ctx.lineTo(9.5, 0);
          ctx.moveTo(0, -9.5);
          ctx.lineTo(0, 9.5);
          ctx.stroke();
          ctx.restore();
        }

        // Massive armored dreadnought hull with beveled deck ribs
        const dGrad = ctx.createLinearGradient(-28, -16, 30, 16);
        dGrad.addColorStop(0, '#3730a3');
        dGrad.addColorStop(0.5, '#1e1b4b');
        dGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = dGrad;
        ctx.beginPath();
        ctx.moveTo(33, 0);
        ctx.lineTo(18, -14.5);
        ctx.lineTo(-24, -15.5);
        ctx.lineTo(-31, -7);
        ctx.lineTo(-31, 7);
        ctx.lineTo(-24, 15.5);
        ctx.lineTo(18, 14.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 1.9;
        ctx.stroke();

        // Glowing pulsing crimson reactor core + gold command bridge + rotating dorsal turret
        const corePulse = 0.7 + Math.sin(enemy.rotorPhase * 0.5) * 0.3;
        ctx.fillStyle = `rgba(244, 63, 94, ${corePulse})`;
        ctx.fillRect(-13, -5.5, 24, 11);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(14, -4, 8.5, 8);
        drawEnemyMuzzle(33, 0, '#f43f5e', 11);
        break;
      }
    }

    if (enemy.hitFlash > 0.1) {
      ctx.fillStyle = `rgba(255, 255, 255, ${enemy.hitFlash * 0.55})`;
      ctx.beginPath();
      ctx.arc(0, 0, cfg.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (enemy.slowTimer > 0) {
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.8)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, cfg.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (isStealth && enemy.revealedTimer > 0) {
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, cfg.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Crisp HP Bar
    ctx.globalAlpha = 1;
    const isBoss = cfg.traits.includes('boss');
    const barW = isBoss ? 42 : 26;
    const barH = isBoss ? 5 : 3.6;
    const barX = -barW / 2;
    const barY = -cfg.radius - 10;
    const hpRatio = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));

    ctx.fillStyle = 'rgba(9, 11, 10, 0.88)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
    ctx.fillStyle = hpRatio > 0.55 ? '#22c55e' : hpRatio > 0.28 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(barX, barY, barW * hpRatio, barH);

    if (enemy.domain === 'air') {
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 8.5px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('✈', barX + barW + 2, barY + barH + 1);
    }

    ctx.restore();
  }

  private drawEnemyProjectiles(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    if (engine.enemyProjectiles.length === 0) return;
    ctx.save();
    for (const ep of engine.enemyProjectiles) {
      // Trail ribbon for enemy missiles & railgun lances
      if ((ep.weaponKind === 'missile' || ep.weaponKind === 'emp_missile' || ep.weaponKind === 'rail') && ep.trail.length >= 2) {
        ctx.strokeStyle =
          ep.weaponKind === 'emp_missile'
            ? 'rgba(192, 132, 252, 0.55)'
            : ep.weaponKind === 'rail'
              ? 'rgba(244, 63, 94, 0.72)'
              : 'rgba(251, 146, 60, 0.45)';
        ctx.lineWidth = ep.weaponKind === 'rail' ? 3.2 : 2.5;
        ctx.beginPath();
        ctx.moveTo(ep.trail[0].x, ep.trail[0].y);
        for (let i = 1; i < ep.trail.length; i++) ctx.lineTo(ep.trail[i].x, ep.trail[i].y);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(ep.x, ep.y);
      ctx.rotate(ep.angle);
      if (ep.weaponKind === 'missile' || ep.weaponKind === 'emp_missile') {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-6, -2, 10, 4);
        ctx.fillStyle = ep.color;
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(4, -2.5);
        ctx.lineTo(4, 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(-7, 0, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (ep.weaponKind === 'rail') {
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(6, 0);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(6, 0);
        ctx.stroke();
      } else {
        ctx.strokeStyle = ep.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(4, 0);
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(4, 0, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawLaserBeams(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    if (engine.laserBeams.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    for (const lb of engine.laserBeams) {
      const alpha = Math.max(0, lb.life / lb.maxLife);
      // Outer plasma glow
      ctx.strokeStyle = lb.color;
      ctx.globalAlpha = alpha * 0.45;
      ctx.lineWidth = lb.width * 2.4;
      ctx.beginPath();
      ctx.moveTo(lb.x1, lb.y1);
      ctx.lineTo(lb.x2, lb.y2);
      ctx.stroke();

      // Intense colored laser beam
      ctx.globalAlpha = alpha * 0.92;
      ctx.lineWidth = lb.width;
      ctx.beginPath();
      ctx.moveTo(lb.x1, lb.y1);
      ctx.lineTo(lb.x2, lb.y2);
      ctx.stroke();

      // White-hot inner filament core
      ctx.strokeStyle = lb.coreColor;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(1.4, lb.width * 0.36);
      ctx.beginPath();
      ctx.moveTo(lb.x1, lb.y1);
      ctx.lineTo(lb.x2, lb.y2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    for (const p of engine.projectiles) {
      const isHeavy = p.kind === 'missile' || p.kind === 'shell';
      let liftY = 0;
      if (p.kind === 'shell') {
        const traveled = Math.hypot(p.x - p.startX, p.y - p.startY);
        const t = Math.min(1, Math.max(0, traveled / p.totalDist));
        liftY = Math.sin(t * Math.PI) * 24;
      }

      if (p.trail.length >= 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < p.trail.length; i++) {
          const frac = i / p.trail.length;
          const a = p.trail[i - 1];
          const b = p.trail[i];
          const width = isHeavy ? 1.5 + frac * 4.8 : 1.0 + frac * 2.4;
          ctx.globalAlpha = frac * (isHeavy ? 0.78 : 0.62);
          ctx.strokeStyle = p.trailColor;
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y - liftY * frac * 0.7);
          ctx.lineTo(b.x, b.y - liftY * frac * 0.7);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.translate(p.x, p.y - liftY);
      ctx.rotate(p.angle);
      const scale = p.kind === 'shell' ? 1.15 : p.kind === 'missile' ? 1.0 : 0.78;
      ctx.scale(scale, scale);

      const flameGrad = ctx.createRadialGradient(-8, 0, 0.5, -9, 0, 8.5);
      flameGrad.addColorStop(0, '#ffffff');
      flameGrad.addColorStop(0.45, p.color);
      flameGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.arc(-9, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-7, -2.1, 13, 4.2);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(5, -2.4);
      ctx.lineTo(5, 2.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawWhiteHouseMissiles(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    if (engine.whiteHouseMissiles.length === 0) return;

    for (const m of engine.whiteHouseMissiles) {
      const pulse = 0.65 + Math.sin(engine.elapsedTime * 16) * 0.35;

      // Target lock reticle (Nuclear ☢ ground-zero warning for Nuke!)
      ctx.save();
      ctx.translate(m.targetX, m.targetY);
      ctx.beginPath();
      ctx.arc(0, 0, m.blastRadius, 0, Math.PI * 2);
      ctx.fillStyle = m.isNuke
        ? `rgba(163, 230, 53, ${0.12 + m.progress * 0.14})`
        : `rgba(239, 68, 68, ${0.07 + m.progress * 0.1})`;
      ctx.fill();
      ctx.strokeStyle = m.isNuke
        ? `rgba(190, 242, 100, ${0.65 + m.progress * 0.35})`
        : `rgba(248, 113, 113, ${0.45 + m.progress * 0.45})`;
      ctx.lineWidth = m.isNuke ? 2.4 : 1.6;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -engine.elapsedTime * 45;
      ctx.stroke();
      ctx.setLineDash([]);

      if (m.isNuke) {
        ctx.fillStyle = `rgba(254, 240, 138, ${0.7 + pulse * 0.3})`;
        ctx.font = 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('☢', 0, 10);
      }

      const lockR = Math.max(10, (1 - m.progress) * 32 + 10);
      ctx.rotate(engine.elapsedTime * 3.5);
      ctx.strokeStyle = m.isNuke
        ? `rgba(254, 240, 138, ${0.8 + pulse * 0.2})`
        : `rgba(254, 202, 202, ${0.75 + pulse * 0.25})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(lockR - 5, -5);
        ctx.lineTo(lockR, -5);
        ctx.lineTo(lockR, 5);
        ctx.lineTo(lockR - 5, 5);
        ctx.stroke();
      }
      ctx.restore();

      // Shadow
      ctx.save();
      ctx.translate(m.x, m.y + 4);
      ctx.rotate(Math.atan2(m.targetY - m.startY, m.targetX - m.startX));
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Contrail smoke ribbon
      if (m.trail.length >= 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < m.trail.length; i++) {
          const frac = i / m.trail.length;
          const a = m.trail[i - 1];
          const b = m.trail[i];
          ctx.strokeStyle = `rgba(215, 222, 230, ${frac * 0.55})`;
          ctx.lineWidth = 3 + frac * 10;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y - a.lift);
          ctx.lineTo(b.x, b.y - b.lift);
          ctx.stroke();
          ctx.strokeStyle = `rgba(255, 250, 235, ${frac * 0.85})`;
          ctx.lineWidth = 1.2 + frac * 4;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y - a.lift);
          ctx.lineTo(b.x, b.y - b.lift);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Winged Tomahawk OR Giant Gold-Black Nuclear ICBM body!
      const altScale = (m.isNuke ? 1.55 : 1.0) + (m.lift / 135) * 0.45;
      ctx.save();
      ctx.translate(m.x, m.y - m.lift);
      ctx.rotate(m.angle);
      ctx.scale(altScale, altScale);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fLen = (m.isNuke ? 26 : 17) + Math.sin(engine.elapsedTime * 55) * 5;
      const flame = ctx.createRadialGradient(-13, 0, 1, -18, 0, fLen);
      flame.addColorStop(0, '#ffffff');
      flame.addColorStop(0.35, m.isNuke ? '#bef264' : '#fef08a');
      flame.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.ellipse(-16, 0, fLen, m.isNuke ? 9 : 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = m.isNuke ? '#18181b' : '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(3, -2.5);
      ctx.lineTo(-4, -13);
      ctx.lineTo(-8, -12);
      ctx.lineTo(-4, -2.5);
      ctx.lineTo(-4, 2.5);
      ctx.lineTo(-8, 12);
      ctx.lineTo(-4, 13);
      ctx.lineTo(3, 2.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = m.isNuke ? '#facc15' : '#f8fafc';
      ctx.fillRect(-13, -3.2, 24, 6.4);
      ctx.fillStyle = m.isNuke ? '#18181b' : '#dc2626';
      ctx.fillRect(4, -3.2, 4.5, 6.4);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(19, 0);
      ctx.lineTo(11, -3.2);
      ctx.lineTo(11, 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * Renders lingering Radioactive Fallout Zones from Nuclear strikes (pulsing toxic green mist + ☢ icon + timer).
   */
  private drawRadiationZones(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    if (engine.radiationZones.length === 0) return;

    for (const rz of engine.radiationZones) {
      const fade = Math.min(1, rz.life / 2.5);
      const pulse = 0.72 + Math.sin(engine.elapsedTime * 4.5) * 0.28;

      ctx.save();
      ctx.translate(rz.x, rz.y);
      ctx.globalAlpha = fade;

      const radGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, rz.radius);
      radGrad.addColorStop(0, `rgba(163, 230, 53, ${0.28 * pulse})`);
      radGrad.addColorStop(0.55, `rgba(74, 222, 128, ${0.18 * pulse})`);
      radGrad.addColorStop(1, 'rgba(34, 197, 94, 0)');
      ctx.fillStyle = radGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rz.radius, 0, Math.PI * 2);
      ctx.fill();

      // Rotating radioactive perimeter rings
      ctx.strokeStyle = `rgba(190, 242, 100, ${0.55 * pulse})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -engine.elapsedTime * 28;
      ctx.beginPath();
      ctx.arc(0, 0, rz.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Glowing ☢ emblem & remaining fallout countdown
      ctx.fillStyle = `rgba(217, 249, 157, ${0.82 * pulse})`;
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('☢', 0, 6);
      ctx.font = 'bold 9.5px monospace';
      ctx.fillStyle = '#ecfccb';
      ctx.fillText(`FALLOUT ${rz.life.toFixed(0)}s`, 0, 22);

      ctx.restore();
    }
  }

  /**
   * Renders towering animated 2.5D Nuclear Mushroom Clouds rising dramatically over ground zero!
   */
  private drawMushroomClouds(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    if (engine.mushroomClouds.length === 0) return;

    for (const mc of engine.mushroomClouds) {
      const p = Math.min(1, mc.age / mc.duration);
      const fade = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;
      const rise = Math.pow(Math.min(1, p * 2.2), 0.65);
      const stemH = 125 * rise;
      const capR = 38 + rise * 56;

      ctx.save();
      ctx.translate(mc.x, mc.y);
      ctx.globalAlpha = fade;

      // Ground dust skirt billowing outward
      const skirtGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, 85 * rise + 20);
      skirtGrad.addColorStop(0, 'rgba(251, 146, 60, 0.7)');
      skirtGrad.addColorStop(0.55, 'rgba(82, 76, 70, 0.6)');
      skirtGrad.addColorStop(1, 'rgba(52, 48, 44, 0)');
      ctx.fillStyle = skirtGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 88 * rise + 18, 38 * rise + 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glowing fiery nuclear stem rising up
      const stemGrad = ctx.createLinearGradient(-22, 0, 22, 0);
      stemGrad.addColorStop(0, 'rgba(68, 60, 54, 0.85)');
      stemGrad.addColorStop(0.5, 'rgba(253, 186, 116, 0.92)');
      stemGrad.addColorStop(1, 'rgba(68, 60, 54, 0.85)');
      ctx.fillStyle = stemGrad;
      ctx.beginPath();
      ctx.moveTo(-26, 2);
      ctx.quadraticCurveTo(-14, -stemH * 0.5, -18, -stemH);
      ctx.lineTo(18, -stemH);
      ctx.quadraticCurveTo(14, -stemH * 0.5, 26, 2);
      ctx.closePath();
      ctx.fill();

      // White Condensation Wilson Ring mid-stem!
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.58 * (1 - p * 0.5)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, -stemH * 0.58, 36 + p * 35, 11 + p * 8, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Colossal Glowing Fiery-Ash Mushroom Cap!
      const capY = -stemH - 12;
      const capGrad = ctx.createRadialGradient(0, capY + 12, 8, 0, capY, capR);
      capGrad.addColorStop(0, '#ffffff');
      capGrad.addColorStop(0.32, '#fde047');
      capGrad.addColorStop(0.62, '#f97316');
      capGrad.addColorStop(0.85, '#57534e');
      capGrad.addColorStop(1, 'rgba(41, 37, 36, 0.15)');
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.ellipse(0, capY, capR * 1.15, capR * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      // Secondary billowing crown clouds
      ctx.fillStyle = 'rgba(253, 186, 116, 0.45)';
      ctx.beginPath();
      ctx.arc(-capR * 0.55, capY + 6, capR * 0.42, 0, Math.PI * 2);
      ctx.arc(capR * 0.55, capY + 6, capR * 0.42, 0, Math.PI * 2);
      ctx.arc(0, capY - capR * 0.35, capR * 0.46, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  /**
   * Renders the 3 additional Presidential Active Strikes:
   * - A-10 Warthog Thunderbolt II swooping flyover + blazing 30mm GAU-8 tracer streams
   * - B-2 Spirit stealth flying wing bomber gliding across the valley
   * - Orbital Satellite Laser Beam blasting down from orbit with electric plasma rings!
   */
  private drawActiveStrikes(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    canvasHeight: number
  ): void {
    if (engine.activeStrikes.length === 0) return;

    for (const s of engine.activeStrikes) {
      if (s.strikeId === 'a10_strafe') {
        // Target strafe corridor markers
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(s.targetX - 130, s.targetY - 28);
        ctx.lineTo(s.targetX + 130, s.targetY + 28);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Blazing 30mm GAU-8 gun tracer stream ahead of nose during firing window!
        if (s.progress >= 0.18 && s.progress <= 0.78) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(s.planeX + 20, s.planeY + 4);
          ctx.lineTo(s.planeX + 140, s.planeY + 32);
          ctx.stroke();
          ctx.restore();
        }

        // Ground shadow + Detailed 2.5D A-10 Warthog
        ctx.save();
        ctx.translate(s.planeX + 26, s.planeY + 48);
        ctx.rotate(s.angle);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 32, 42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(s.planeX, s.planeY);
        ctx.rotate(s.angle);
        // Straight broad A-10 wings + twin rear engines + H-tail
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-10, -44, 16, 88);
        ctx.fillStyle = '#475569';
        ctx.fillRect(-34, -18, 9, 36);
        // Fuselage
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.moveTo(34, 0);
        ctx.lineTo(14, -6);
        ctx.lineTo(-32, -5);
        ctx.lineTo(-32, 5);
        ctx.lineTo(14, 6);
        ctx.closePath();
        ctx.fill();
        // Twin high-mounted engines
        ctx.fillStyle = '#334155';
        ctx.fillRect(-24, -12, 16, 6);
        ctx.fillRect(-24, 6, 16, 6);
        ctx.fillStyle = '#0ea5e9';
        ctx.beginPath();
        ctx.ellipse(14, 0, 7, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (s.strikeId === 'b2_carpet') {
        // Bombing corridor preview
        ctx.save();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(s.targetX - 155, s.targetY);
        ctx.lineTo(s.targetX + 155, s.targetY);
        ctx.stroke();
        ctx.restore();

        // Massive Stealth Shadow + Iconic Matte-Black B-2 Spirit Flying Wing!
        ctx.save();
        ctx.translate(s.planeX + 24, s.planeY + 56);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.beginPath();
        ctx.moveTo(38, 0);
        ctx.lineTo(-18, -62);
        ctx.lineTo(-36, -50);
        ctx.lineTo(-14, -22);
        ctx.lineTo(-28, 0);
        ctx.lineTo(-14, 22);
        ctx.lineTo(-36, 50);
        ctx.lineTo(-18, 62);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(s.planeX, s.planeY);
        const bGrad = ctx.createLinearGradient(-30, -64, 38, 64);
        bGrad.addColorStop(0, '#334155');
        bGrad.addColorStop(0.5, '#18181b');
        bGrad.addColorStop(1, '#09090b');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.moveTo(40, 0);
        ctx.lineTo(-16, -64);
        ctx.lineTo(-34, -52);
        ctx.lineTo(-12, -24);
        ctx.lineTo(-26, 0);
        ctx.lineTo(-12, 24);
        ctx.lineTo(-34, 52);
        ctx.lineTo(-16, 64);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        // Cockpit slit
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(16, -5, 5, 10);
        ctx.restore();
      } else if (s.strikeId === 'orbital_laser') {
        const t = s.progress;
        ctx.save();
        // Ground targeting lock-on circle
        ctx.translate(s.targetX, s.targetY);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, s.blastRadius, 0, Math.PI * 2);
        ctx.stroke();

        if (t < 0.3) {
          // Converging orbital charge-up lens!
          const chargeR = s.blastRadius * (1 - t / 0.3);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
          ctx.beginPath();
          ctx.arc(0, 0, chargeR, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Towering Blinding Vertical Orbital Plasma Beam shooting down from space!
          ctx.globalCompositeOperation = 'lighter';
          const beamAlpha = t > 0.88 ? (1 - t) / 0.12 : 1;
          const beamW = 36 + Math.sin(engine.elapsedTime * 60) * 8;

          const grad = ctx.createLinearGradient(-beamW, 0, beamW, 0);
          grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
          grad.addColorStop(0.25, `rgba(56, 189, 248, ${beamAlpha * 0.7})`);
          grad.addColorStop(0.5, `rgba(255, 255, 255, ${beamAlpha})`);
          grad.addColorStop(0.75, `rgba(56, 189, 248, ${beamAlpha * 0.7})`);
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = grad;
          ctx.fillRect(-beamW, -canvasHeight - 60, beamW * 2, canvasHeight + 65);

          // Ground plasma impact crater glow
          const gGlow = ctx.createRadialGradient(0, 0, 4, 0, 0, s.blastRadius * 1.15);
          gGlow.addColorStop(0, `rgba(255, 255, 255, ${beamAlpha})`);
          gGlow.addColorStop(0.45, `rgba(56, 189, 248, ${beamAlpha * 0.75})`);
          gGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = gGlow;
          ctx.beginPath();
          ctx.arc(0, 0, s.blastRadius * 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  private drawExplosionGlows(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    if (engine.explosionGlows.length === 0) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const g of engine.explosionGlows) {
      const t = Math.max(0, g.life / g.maxLife);
      const r = g.radius * (0.65 + (1 - t) * 0.55);

      const halo = ctx.createRadialGradient(g.x, g.y, 1, g.x, g.y, r * 1.4);
      halo.addColorStop(0, `rgba(255, 245, 200, ${t * 0.85})`);
      halo.addColorStop(0.32, `rgba(255, 145, 35, ${t * 0.55})`);
      halo.addColorStop(1, 'rgba(220, 58, 12, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(g.x, g.y, r * 1.4, 0, Math.PI * 2);
      ctx.fill();

      const spikes = 11;
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.x * 0.1 + (1 - t) * 0.4);
      ctx.fillStyle = `rgba(255, 210, 95, ${t * 0.78})`;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i / (spikes * 2)) * Math.PI * 2;
        const rad = i % 2 === 0 ? r * (0.68 + (i % 3) * 0.16) : r * 0.24;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = `rgba(255, 255, 240, ${t * 0.92})`;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    for (const p of engine.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;

      if (p.kind === 'ring') {
        const progress = 1 - alpha;
        const r = Math.max(2, p.size * (0.2 + progress * 0.88));
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, 3.2 * alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'casing') {
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation ?? 0) + (1 - alpha) * 8);
        ctx.fillStyle = p.color;
        ctx.fillRect(-2, -0.8, 4, 1.6);
      } else if (p.kind === 'fire') {
        const r = Math.max(1.5, p.size * (0.45 + alpha * 0.85));
        const fg = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, r);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(0.42, p.color);
        fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'debris') {
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation ?? 0) + (1 - alpha) * 6);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.6, -p.size * 0.4, p.size * 1.2, p.size * 0.8);
      } else {
        const rad = Math.max(1, p.size * (p.kind === 'smoke' ? 1.65 - alpha * 0.6 : alpha));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawWeather(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    width: number,
    height: number
  ): void {
    const weather: WeatherType = engine.weather;
    const t = engine.elapsedTime;

    ctx.save();

    if (weather === 'rain' || weather === 'clear') {
      const cloudAlpha = weather === 'rain' ? 0.14 : 0.08;
      for (let i = 0; i < 4; i++) {
        const cx = ((t * (18 + i * 5) + i * 360) % (width + 460)) - 230;
        const cy = 90 + i * 165 + Math.sin(t * 0.2 + i) * 24;
        const cg = ctx.createRadialGradient(cx, cy, 30, cx, cy, 210);
        cg.addColorStop(0, `rgba(10, 16, 22, ${cloudAlpha})`);
        cg.addColorStop(1, 'rgba(10, 16, 22, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 220, 125, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (weather === 'rain') {
      ctx.fillStyle = 'rgba(18, 32, 46, 0.13)';
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(195, 225, 245, 0.3)';
      ctx.lineWidth = 1;
      for (const sp of this.rainSplashes) {
        const phase = (sp.phase + t * sp.speed) % 1;
        ctx.globalAlpha = (1 - phase) * 0.42;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, 1.5 + phase * 6, 0.8 + phase * 3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.1;
      for (const wp of this.weatherParticles) {
        const y = (wp.y + t * wp.speed) % (height + 40) - 20;
        const x = (wp.x - t * wp.speed * 0.24 + width * 100) % (width + 40) - 20;
        ctx.strokeStyle = `rgba(205, 230, 248, ${wp.alpha * 0.72})`;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - wp.length * 0.24, y + wp.length);
        ctx.stroke();
      }

      if (engine.lightningFlash > 0.02) {
        ctx.fillStyle = `rgba(218, 236, 255, ${engine.lightningFlash * 0.34})`;
        ctx.fillRect(0, 0, width, height);
      }
    } else if (weather === 'snow') {
      ctx.fillStyle = 'rgba(180, 205, 230, 0.12)';
      ctx.fillRect(0, 0, width, height);
      for (const wp of this.weatherParticles) {
        const spd = wp.speed * 0.18;
        const y = (wp.y + t * spd) % (height + 20) - 10;
        const x =
          (wp.x + t * spd * 0.45 + Math.sin(t * 2 + wp.drift * 8) * 16 + width * 100) % (width + 20) - 10;
        ctx.fillStyle = `rgba(245, 250, 255, ${wp.alpha * 1.1})`;
        ctx.beginPath();
        ctx.arc(x, y, wp.size, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (weather === 'sandstorm') {
      ctx.fillStyle = 'rgba(186, 138, 68, 0.15)';
      ctx.fillRect(0, 0, width, height);
      ctx.lineWidth = 1.3;
      for (const wp of this.weatherParticles) {
        const spd = wp.speed * 0.72;
        const x = (wp.x + t * spd) % (width + 60) - 30;
        const y = (wp.y + t * spd * 0.12 + Math.sin(t * 3 + wp.drift * 6) * 8) % (height + 20) - 10;
        ctx.strokeStyle = `rgba(235, 198, 134, ${wp.alpha * 0.52})`;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + wp.length * 1.15, y + wp.length * 0.14);
        ctx.stroke();
      }
    } else {
      const sunGrad = ctx.createLinearGradient(0, 0, width * 0.7, height * 0.7);
      sunGrad.addColorStop(0, 'rgba(255, 244, 195, 0.08)');
      sunGrad.addColorStop(1, 'rgba(255, 244, 195, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.restore();
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    ctx.save();
    ctx.font = 'bold 11.5px monospace';
    ctx.textAlign = 'center';
    for (const ft of engine.floatingTexts) {
      const alpha = Math.min(1, ft.life / ft.maxLife + 0.25);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
      ctx.fillText(ft.text, ft.x + 1.2, ft.y + 1.2);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }
}
