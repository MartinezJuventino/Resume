import * as THREE from 'three';
import { publicAsset } from '../../platform/publicAsset';
import { GameEngine } from '../engine/GameEngine';
import { MapBiome } from '../types';

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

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

function fbm(nx: number, ny: number, baseFreq: number, seedOffset = 0): number {
  let sum = 0;
  let amp = 0.5;
  let freq = baseFreq;
  let norm = 0;
  for (let o = 0; o < 4; o++) {
    sum += tileNoise2D(nx * freq, ny * freq, freq, seedOffset + o * 19.7) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

export interface PhotorealTextureBank {
  grassSteppe: THREE.Texture;
  dirtRoad: THREE.Texture;
  cliffRock: THREE.Texture;
  desertSand: THREE.Texture;
  snowTundra: THREE.Texture;
  asphaltUrban: THREE.Texture;
  pineFoliage: THREE.Texture | null;
}

let cachedBank: PhotorealTextureBank | null = null;
const texLoader = new THREE.TextureLoader();

function loadPBRColorTex(url: string, fallbackHex: string): THREE.Texture {
  const tex = texLoader.load(url);
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.wrapT = THREE.MirroredRepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  // Store fallback color on userData just in case
  tex.userData.fallbackHex = fallbackHex;
  return tex;
}

export function getPhotorealTextureBank(): PhotorealTextureBank {
  if (cachedBank) return cachedBank;
  cachedBank = {
    grassSteppe: loadPBRColorTex(publicAsset('textures/grass_steppe.jpg'), '#547330'),
    dirtRoad: loadPBRColorTex(publicAsset('textures/dirt_road.jpg'), '#8a6f4d'),
    cliffRock: loadPBRColorTex(publicAsset('textures/cliff_rock.jpg'), '#5e5347'),
    desertSand: loadPBRColorTex(publicAsset('textures/desert_sand.jpg'), '#c08c54'),
    snowTundra: loadPBRColorTex(publicAsset('textures/snow_tundra.jpg'), '#c5d4e2'),
    asphaltUrban: loadPBRColorTex(publicAsset('textures/asphalt_urban.jpg'), '#464a4f'),
    pineFoliage: null,
  };
  return cachedBank;
}

/**
 * Generates an organic high-res RGBA Terrain Splatmap + matching Tangent-Space Normal Map:
 * - R: Feathered organic Road / Dirt / Asphalt weight (soft noise-broken shoulders, zero boxy edges)
 * - G: Canyon Cliff Rock embankment weight (amplified automatically in GLSL by 3D vertex slope!)
 * - B: Wet Mud / Armored Tank Tread Ruts / Shoreline dampness (darkens soil + lowers roughness for wet sheen)
 * - A: Baked Grounding Ambient Occlusion (soft shadows under forests, boulders, ruins, cliff bases)
 */
export function createTerrainSplatAndNormal(engine: GameEngine): {
  splatTex: THREE.CanvasTexture;
  normalTex: THREE.CanvasTexture;
} {
  const { cols, rows, biome, obstacles } = engine.map;
  const W = 1024;
  const H = Math.round((W * rows) / cols);

  // Separate crisp channel canvases then pack cleanly into a single RGBA ImageData!
  const makeCh = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return { c, ctx: c.getContext('2d')! };
  };

  const roadCh = makeCh();
  const cliffCh = makeCh();
  const wetCh = makeCh();
  const aoCh = makeCh();
  const bumpCh = makeCh();

  // Fill channel defaults
  roadCh.ctx.fillStyle = '#000000';
  roadCh.ctx.fillRect(0, 0, W, H);
  cliffCh.ctx.fillStyle = '#000000';
  cliffCh.ctx.fillRect(0, 0, W, H);
  wetCh.ctx.fillStyle = '#000000';
  wetCh.ctx.fillRect(0, 0, W, H);
  aoCh.ctx.fillStyle = '#ffffff';
  aoCh.ctx.fillRect(0, 0, W, H);
  bumpCh.ctx.fillStyle = '#808080';
  bumpCh.ctx.fillRect(0, 0, W, H);

  const tileW = W / cols;
  const tileH = H / rows;
  const isRoad = (c: number, r: number) =>
    c >= 0 &&
    c < cols &&
    r >= 0 &&
    r < rows &&
    (engine.grid[r][c] === 'road' || engine.grid[r][c] === 'spawn' || engine.grid[r][c] === 'hq');

  // 1. Paint Cliff Rock Embankment Mask (G) & Canyon Rim AO (A) around every road tile
  cliffCh.ctx.fillStyle = '#ffffff';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!isRoad(c, r)) continue;
      // Soft feathered cliff rock collar around road canyon
      const cx = (c + 0.5) * tileW;
      const cy = (r + 0.5) * tileH;
      const gCliff = cliffCh.ctx.createRadialGradient(cx, cy, tileW * 0.34, cx, cy, tileW * 0.88);
      gCliff.addColorStop(0, 'rgba(255,255,255,0.95)');
      gCliff.addColorStop(0.68, 'rgba(255,255,255,0.85)');
      gCliff.addColorStop(1, 'rgba(255,255,255,0)');
      cliffCh.ctx.fillStyle = gCliff;
      cliffCh.ctx.beginPath();
      cliffCh.ctx.arc(cx, cy, tileW * 0.88, 0, Math.PI * 2);
      cliffCh.ctx.fill();

      // Subtle cliff-base AO darkening
      const gAO = aoCh.ctx.createRadialGradient(cx, cy, tileW * 0.3, cx, cy, tileW * 0.72);
      gAO.addColorStop(0, 'rgba(220,220,220,0)');
      gAO.addColorStop(0.75, 'rgba(95,95,95,0.48)');
      gAO.addColorStop(1, 'rgba(255,255,255,0)');
      aoCh.ctx.fillStyle = gAO;
      aoCh.ctx.beginPath();
      aoCh.ctx.arc(cx, cy, tileW * 0.72, 0, Math.PI * 2);
      aoCh.ctx.fill();
    }
  }

  // 2. Paint Organic Feathered Road Mask (R) along the spline + road tiles (zero sharp rectangles!)
  const ts = engine.map.tileSize;
  const sx = W / (cols * ts);
  const sy = H / (rows * ts);
  const pts = engine.roadPathPixels;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!isRoad(c, r)) continue;
      const cx = (c + 0.5) * tileW;
      const cy = (r + 0.5) * tileH;
      const gr = roadCh.ctx.createRadialGradient(cx, cy, tileW * 0.25, cx, cy, tileW * 0.64);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.74, 'rgba(255,255,255,0.95)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      roadCh.ctx.fillStyle = gr;
      roadCh.ctx.beginPath();
      roadCh.ctx.arc(cx, cy, tileW * 0.64, 0, Math.PI * 2);
      roadCh.ctx.fill();
    }
  }

  if (pts.length >= 2) {
    // Smooth wide road spine fill
    roadCh.ctx.save();
    roadCh.ctx.lineCap = 'round';
    roadCh.ctx.lineJoin = 'round';
    roadCh.ctx.strokeStyle = 'rgba(255,255,255,0.98)';
    roadCh.ctx.lineWidth = tileW * 0.78;
    roadCh.ctx.beginPath();
    roadCh.ctx.moveTo(pts[0].x * sx, pts[0].y * sy);
    for (let i = 1; i < pts.length; i++) roadCh.ctx.lineTo(pts[i].x * sx, pts[i].y * sy);
    roadCh.ctx.stroke();

    // Soft feathered dusty shoulder
    roadCh.ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    roadCh.ctx.lineWidth = tileW * 0.96;
    roadCh.ctx.stroke();
    roadCh.ctx.restore();

    // 3. Sculpt Dual Armored Tank-Tread / Wheel Ruts into BOTH Wet/Rut Mask (B) and Bump/Normal Map!
    for (const off of [-tileW * 0.19, tileW * 0.19]) {
      wetCh.ctx.save();
      wetCh.ctx.lineCap = 'round';
      wetCh.ctx.lineJoin = 'round';
      wetCh.ctx.strokeStyle = 'rgba(215,215,215,0.72)';
      wetCh.ctx.lineWidth = tileW * 0.16;
      wetCh.ctx.beginPath();
      wetCh.ctx.moveTo(pts[0].x * sx, pts[0].y * sy + off);
      for (let i = 1; i < pts.length; i++) {
        wetCh.ctx.lineTo(pts[i].x * sx + off * 0.35, pts[i].y * sy + off);
      }
      wetCh.ctx.stroke();

      // Inner deep cleat tracks
      wetCh.ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      wetCh.ctx.lineWidth = tileW * 0.08;
      wetCh.ctx.setLineDash([4, 6]);
      wetCh.ctx.stroke();
      wetCh.ctx.restore();

      // Carve ruts directly into bump/height map for physical directional lighting on the track grooves!
      bumpCh.ctx.save();
      bumpCh.ctx.lineCap = 'round';
      bumpCh.ctx.lineJoin = 'round';
      bumpCh.ctx.strokeStyle = 'rgba(28,28,28,0.8)';
      bumpCh.ctx.lineWidth = tileW * 0.16;
      bumpCh.ctx.beginPath();
      bumpCh.ctx.moveTo(pts[0].x * sx, pts[0].y * sy + off);
      for (let i = 1; i < pts.length; i++) {
        bumpCh.ctx.lineTo(pts[i].x * sx + off * 0.35, pts[i].y * sy + off);
      }
      bumpCh.ctx.stroke();
      bumpCh.ctx.restore();
    }

    // Raised dusty gravel center crown between the two ruts
    bumpCh.ctx.save();
    bumpCh.ctx.lineCap = 'round';
    bumpCh.ctx.lineJoin = 'round';
    bumpCh.ctx.strokeStyle = 'rgba(210,210,210,0.45)';
    bumpCh.ctx.lineWidth = tileW * 0.14;
    bumpCh.ctx.beginPath();
    bumpCh.ctx.moveTo(pts[0].x * sx, pts[0].y * sy);
    for (let i = 1; i < pts.length; i++) bumpCh.ctx.lineTo(pts[i].x * sx, pts[i].y * sy);
    bumpCh.ctx.stroke();
    bumpCh.ctx.restore();
  }

  // Random damp mud puddles / compressed earth pockets scattered organically on the road
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!isRoad(c, r)) continue;
      const seed = c * 59 + r * 103;
      for (let k = 0; k < 3; k++) {
        const mx = (c + 0.2 + seededRand(seed + k * 7) * 0.6) * tileW;
        const my = (r + 0.2 + seededRand(seed + k * 7 + 1) * 0.6) * tileH;
        const rad = tileW * (0.14 + seededRand(seed + k * 7 + 2) * 0.22);
        const mg = wetCh.ctx.createRadialGradient(mx, my, 1, mx, my, rad);
        mg.addColorStop(0, biome === 'desert' ? 'rgba(130,130,130,0.45)' : 'rgba(220,220,220,0.52)');
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        wetCh.ctx.fillStyle = mg;
        wetCh.ctx.beginPath();
        wetCh.ctx.arc(mx, my, rad, 0, Math.PI * 2);
        wetCh.ctx.fill();
      }
    }
  }

  // 4. Baked Grounding AO under Forest Trees, Boulders & Ruins + Wet Mud Shorelines under Water
  for (const obs of obstacles) {
    const ox = (obs.col + 0.5) * tileW;
    const oy = (obs.row + 0.5) * tileH;
    if (obs.kind === 'water') {
      // Wet shoreline mud ring
      const wg = wetCh.ctx.createRadialGradient(ox, oy, tileW * 0.28, ox, oy, tileW * 0.78);
      wg.addColorStop(0, 'rgba(255,255,255,0.95)');
      wg.addColorStop(0.65, 'rgba(215,215,215,0.75)');
      wg.addColorStop(1, 'rgba(0,0,0,0)');
      wetCh.ctx.fillStyle = wg;
      wetCh.ctx.beginPath();
      wetCh.ctx.arc(ox, oy, tileW * 0.78, 0, Math.PI * 2);
      wetCh.ctx.fill();

      // Riverbed depression in AO
      const wag = aoCh.ctx.createRadialGradient(ox, oy, tileW * 0.1, ox, oy, tileW * 0.62);
      wag.addColorStop(0, 'rgba(40,40,40,0.78)');
      wag.addColorStop(1, 'rgba(255,255,255,0)');
      aoCh.ctx.fillStyle = wag;
      aoCh.ctx.beginPath();
      aoCh.ctx.arc(ox, oy, tileW * 0.62, 0, Math.PI * 2);
      aoCh.ctx.fill();
    } else {
      // Soft grounding woodland / boulder / ruin AO shadow
      const rad = obs.kind === 'forest' ? tileW * 0.75 : tileW * 0.58;
      const gAO = aoCh.ctx.createRadialGradient(ox, oy, tileW * 0.08, ox, oy, rad);
      gAO.addColorStop(0, 'rgba(35,35,35,0.68)');
      gAO.addColorStop(0.58, 'rgba(90,90,90,0.34)');
      gAO.addColorStop(1, 'rgba(255,255,255,0)');
      aoCh.ctx.fillStyle = gAO;
      aoCh.ctx.beginPath();
      aoCh.ctx.arc(ox, oy, rad, 0, Math.PI * 2);
      aoCh.ctx.fill();
    }
  }

  // Pack all 4 channels into a single high-precision RGBA Splatmap with organic noise edge breakup!
  const rData = roadCh.ctx.getImageData(0, 0, W, H).data;
  const gData = cliffCh.ctx.getImageData(0, 0, W, H).data;
  const bData = wetCh.ctx.getImageData(0, 0, W, H).data;
  const aData = aoCh.ctx.getImageData(0, 0, W, H).data;
  const bumpData = bumpCh.ctx.getImageData(0, 0, W, H).data;

  const splatCanvas = document.createElement('canvas');
  splatCanvas.width = W;
  splatCanvas.height = H;
  const sctx = splatCanvas.getContext('2d')!;
  const sImg = sctx.createImageData(W, H);
  const sd = sImg.data;

  // Build RGB Tangent-Space Normal Map from bump + micro fBM grain
  const nCanvas = document.createElement('canvas');
  nCanvas.width = W;
  nCanvas.height = H;
  const nctx = nCanvas.getContext('2d')!;
  const nImg = nctx.createImageData(W, H);
  const nd = nImg.data;

  const heights = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const ny = y / H;
    for (let x = 0; x < W; x++) {
      const nx = x / W;
      const i4 = (y * W + x) * 4;
      const edgeNoise = (fbm(nx, ny, 16, 17.3) - 0.5) * 0.34;
      const fineGrain = (seededRand(x * 1.9 + y * 53.7) - 0.5) * 0.08;

      const rawRoad = rData[i4] / 255;
      const rawCliff = gData[i4] / 255;
      const rawWet = bData[i4] / 255;
      const rawAO = aData[i4] / 255;

      // Apply noise breakup strictly on transition bands (0 < v < 1) so road edges look naturally eroded!
      const roadW =
        rawRoad > 0.01 && rawRoad < 0.99
          ? Math.max(0, Math.min(1, rawRoad + edgeNoise * 1.15))
          : rawRoad;
      const cliffW =
        rawCliff > 0.01 && rawCliff < 0.99
          ? Math.max(0, Math.min(1, rawCliff + edgeNoise * 1.35))
          : rawCliff;

      sd[i4] = Math.round(roadW * 255);
      sd[i4 + 1] = Math.round(cliffW * 255);
      sd[i4 + 2] = Math.round(Math.max(0, Math.min(1, rawWet)) * 255);
      sd[i4 + 3] = Math.round(Math.max(0.28, Math.min(1, rawAO)) * 255);

      const hVal = bumpData[i4] / 255 + edgeNoise * 0.45 + fineGrain;
      heights[y * W + x] = hVal;
    }
  }
  sctx.putImageData(sImg, 0, 0);

  // Sobel gradient -> RGB Normal Map
  const sampleH = (x: number, y: number) => {
    const cx = Math.max(0, Math.min(W - 1, x));
    const cy = Math.max(0, Math.min(H - 1, y));
    return heights[cy * W + cx];
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (sampleH(x + 1, y) - sampleH(x - 1, y)) * 2.4;
      const dy = (sampleH(x, y + 1) - sampleH(x, y - 1)) * 2.4;
      const dz = 1.0;
      const inv = 1 / Math.hypot(dx, dy, dz);
      const i4 = (y * W + x) * 4;
      nd[i4] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      nd[i4 + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      nd[i4 + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
      nd[i4 + 3] = 255;
    }
  }
  nctx.putImageData(nImg, 0, 0);

  const splatTex = new THREE.CanvasTexture(splatCanvas);
  splatTex.colorSpace = THREE.NoColorSpace;
  splatTex.wrapS = THREE.ClampToEdgeWrapping;
  splatTex.wrapT = THREE.ClampToEdgeWrapping;
  splatTex.minFilter = THREE.LinearFilter;
  splatTex.magFilter = THREE.LinearFilter;

  const normalTex = new THREE.CanvasTexture(nCanvas);
  normalTex.anisotropy = 4;

  return { splatTex, normalTex };
}

/**
 * Custom AAA GLSL Terrain Splatmap Material!
 * Blends photorealistic seamless PBR textures (Base Ground, Dirt/Asphalt Road, Stratified Cliff Rock)
 * using dual-octave anti-tiling stochastic sampling, height-contrast edge interlocking,
 * automatic 3D slope cliff texturing, wet mud sheen, baked AO, and micro-relief shading —
 * while keeping 100% of Three.js real-time PCF shadows, HDRI reflections, and atmospheric fog!
 */
export function createSplatmapTerrainMaterial(
  biome: MapBiome,
  splatTex: THREE.Texture,
  normalTex: THREE.Texture
): THREE.MeshStandardMaterial {
  const bank = getPhotorealTextureBank();

  const baseTex =
    biome === 'winter'
      ? bank.snowTundra
      : biome === 'desert'
        ? bank.desertSand
        : biome === 'urban'
          ? bank.asphaltUrban
          : bank.grassSteppe;

  const roadTex = biome === 'urban' ? bank.asphaltUrban : bank.dirtRoad;
  const cliffTex = bank.cliffRock;

  // Biome-harmonized color balance multipliers so snow/sand/grass sit naturally under ACES Filmic tone mapping
  const baseTint =
    biome === 'winter'
      ? new THREE.Color('#c8d4e0')
      : biome === 'desert'
        ? new THREE.Color('#d2b494')
        : biome === 'urban'
          ? new THREE.Color('#8c928e')
          : new THREE.Color('#9fb580');

  const roadTint =
    biome === 'winter'
      ? new THREE.Color('#9fa8b2')
      : biome === 'desert'
        ? new THREE.Color('#cfad82')
        : biome === 'urban'
          ? new THREE.Color('#787d85')
          : new THREE.Color('#b69e7c');

  const cliffTint =
    biome === 'winter'
      ? new THREE.Color('#8fa0b5')
      : biome === 'desert'
        ? new THREE.Color('#b8744e')
        : biome === 'urban'
          ? new THREE.Color('#767a80')
          : new THREE.Color('#8c7e6e');

  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    normalMap: normalTex,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughness: biome === 'winter' ? 0.72 : 0.88,
    metalness: 0.03,
    envMapIntensity: 0.45,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSplatMap = { value: splatTex };
    shader.uniforms.uBaseTex = { value: baseTex };
    shader.uniforms.uRoadTex = { value: roadTex };
    shader.uniforms.uCliffTex = { value: cliffTex };
    shader.uniforms.uBaseTint = { value: baseTint };
    shader.uniforms.uRoadTint = { value: roadTint };
    shader.uniforms.uCliffTint = { value: cliffTint };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vTerrainUv;
        varying vec3 vTerrainWorldPos;
        varying float vTerrainSlope;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTerrainUv = uv;
        vTerrainWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        vTerrainSlope = 1.0 - clamp(normal.y, 0.0, 1.0);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uSplatMap;
        uniform sampler2D uBaseTex;
        uniform sampler2D uRoadTex;
        uniform sampler2D uCliffTex;
        uniform vec3 uBaseTint;
        uniform vec3 uRoadTint;
        uniform vec3 uCliffTint;
        varying vec2 vTerrainUv;
        varying vec3 vTerrainWorldPos;
        varying float vTerrainSlope;

        float tHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float tNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(tHash(i), tHash(i + vec2(1.0, 0.0)), u.x),
            mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        // Dual-octave rotated anti-tiling sampler: completely eliminates tiling repetition & edge seams!
        vec3 sampleNoTile(sampler2D tex, vec2 worldXZ, float scale) {
          vec2 uvA = worldXZ * scale;
          mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
          vec2 uvB = (rot * worldXZ) * (scale * 0.57) + vec2(3.17, 1.93);
          float blend = smoothstep(0.25, 0.75, tNoise(worldXZ * (scale * 0.42)));
          vec3 colA = texture2D(tex, uvA).rgb;
          vec3 colB = texture2D(tex, uvB).rgb;
          return mix(colA, colB, blend * 0.52);
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec4 splat = texture2D(uSplatMap, vTerrainUv);
        vec2 wxz = vTerrainWorldPos.xz;

        // Sample photorealistic tiled textures with zero repetitive grid artifacts
        vec3 baseCol = sampleNoTile(uBaseTex, wxz, 0.24) * uBaseTint;
        vec3 roadCol = sampleNoTile(uRoadTex, wxz, 0.34) * uRoadTint;
        vec3 cliffCol = sampleNoTile(uCliffTex, wxz, 0.32) * uCliffTint;

        // Macro sunlit / shaded organic meadow & soil variation across the whole battlefield
        float macroN = tNoise(wxz * 0.16) * 0.6 + tNoise(wxz * 0.38 + 4.1) * 0.4;
        baseCol *= mix(0.84, 1.14, macroN);
        roadCol *= mix(0.86, 1.12, tNoise(wxz * 0.48 + 7.2));

        // Height-aware interlocking blend (pebbles & grass interlock naturally instead of blurry alpha fade!)
        float baseH = dot(baseCol, vec3(0.3, 0.59, 0.11));
        float roadH = dot(roadCol, vec3(0.3, 0.59, 0.11));
        float cliffH = dot(cliffCol, vec3(0.3, 0.59, 0.11));

        float roadMask = smoothstep(0.18, 0.78, splat.r + (roadH - baseH) * 0.32);
        vec3 groundMix = mix(baseCol, roadCol, roadMask);

        // Automatic 3D canyon slope cliff rock + splatmap cliff rim
        float slopeCliff = smoothstep(0.08, 0.34, vTerrainSlope);
        float cliffMask = clamp(max(slopeCliff * 1.15, splat.g * (1.0 - roadMask) * 0.92), 0.0, 1.0);
        cliffMask = smoothstep(0.18, 0.74, cliffMask + (cliffH - 0.42) * 0.28);
        vec3 finalTerrain = mix(groundMix, cliffCol, cliffMask);

        // Wet mud / compressed tank tread ruts / damp shoreline darkening
        float wetMask = splat.b;
        finalTerrain = mix(finalTerrain, finalTerrain * vec3(0.54, 0.48, 0.42), wetMask * 0.72);

        // Micro-relief contrast from photographic texture luminance
        float lum = dot(finalTerrain, vec3(0.299, 0.587, 0.114));
        float microShade = clamp(0.92 + (lum - 0.35) * 0.24, 0.82, 1.12);
        finalTerrain *= microShade;

        // Subtle crisp tactical placement grid overlay only on buildable plateau (very faint)
        vec2 gridCell = abs(fract(wxz - 0.5) - 0.5) / fwidth(wxz);
        float gridLine = 1.0 - min(min(gridCell.x, gridCell.y), 1.0);
        finalTerrain = mix(finalTerrain, finalTerrain * 1.12 + vec3(0.025), gridLine * 0.14 * (1.0 - roadMask));

        // Apply baked Grounding Ambient Occlusion (trees, rocks, ruins, canyon bases)
        finalTerrain *= mix(0.46, 1.03, splat.a);

        diffuseColor.rgb *= finalTerrain;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Damp mud & tank track hollows gleam subtly in sunlight
        float wetRough = texture2D(uSplatMap, vTerrainUv).b;
        roughnessFactor *= mix(1.0, 0.48, wetRough);`
      );
  };

  mat.customProgramCacheKey = () => `iron_corridor_splat_v1_${biome}`;
  return mat;
}

/**
 * Builds a sweeping 3D distant surrounding military valley & alpine mountain ring outside
 * the 24x14 playable battlefield so the theater sits inside a real vast world instead of a floating box!
 */
export function createSurroundingValleyMesh(
  cols: number,
  rows: number,
  biome: MapBiome
): THREE.Mesh {
  const bank = getPhotorealTextureBank();
  const baseTex =
    biome === 'winter'
      ? bank.snowTundra
      : biome === 'desert'
        ? bank.desertSand
        : biome === 'urban'
          ? bank.asphaltUrban
          : bank.grassSteppe;
  const cliffTex = bank.cliffRock;

  const outerSize = 156;
  const segs = 128;
  const geo = new THREE.PlaneGeometry(outerSize, outerSize, segs, segs);
  geo.rotateX(-Math.PI / 2);
  geo.translate(cols * 0.5, 0, rows * 0.5);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);

    // Signed distance outside the playable [0..cols, 0..rows] rectangle
    const dx = Math.max(0, -vx, vx - cols);
    const dz = Math.max(0, -vz, vz - rows);
    const distOut = Math.hypot(dx, dz);

    let y = -1.6;
    if (distOut <= 0.15) {
      // Tuck cleanly below the playable terrain plateau so there is zero Z-fighting!
      y = -1.85;
    } else {
      // Smooth earth shoulder rising into sweeping hills and majestic distant mountain peaks!
      const ramp = Math.min(1, (distOut - 0.15) / 2.2);
      const ridgeWave = fbm((vx + 80) / 160, (vz + 80) / 160, 5, 11.4);
      const sharpPeak = Math.pow(Math.max(0, fbm((vx + 80) / 160, (vz + 80) / 160, 8, 29.7) - 0.35) * 1.6, 1.7);

      // Keep front-south side slightly lower so the angled 3D camera never gets obstructed!
      const southMask = vz > rows + 1.5 ? 0.38 : 1.0;
      const hillDist = Math.max(0, distOut - 2.5);
      const foothills = Math.min(1, hillDist / 16) * (ridgeWave * 3.8);
      const mountains = Math.pow(Math.min(1, Math.max(0, distOut - 10) / 42), 1.45) * (6.0 + sharpPeak * 15.5) * southMask;

      y = -0.35 * (1 - ramp) + (foothills * southMask + mountains) * ramp;
    }
    pos.setY(i, y);
  }
  geo.computeVertexNormals();

  const baseTint =
    biome === 'winter'
      ? new THREE.Color('#b6c5d4')
      : biome === 'desert'
        ? new THREE.Color('#c29972')
        : biome === 'urban'
          ? new THREE.Color('#6f7770')
          : new THREE.Color('#7f9966');

  const cliffTint =
    biome === 'winter'
      ? new THREE.Color('#7b8fa6')
      : biome === 'desert'
        ? new THREE.Color('#a6633f')
        : new THREE.Color('#746c64');

  const snowCapColor =
    biome === 'desert'
      ? new THREE.Color('#d9b186')
      : biome === 'urban'
        ? new THREE.Color('#9ea7b0')
        : new THREE.Color('#dde7f0');

  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.35,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBaseTex = { value: baseTex };
    shader.uniforms.uCliffTex = { value: cliffTex };
    shader.uniforms.uBaseTint = { value: baseTint };
    shader.uniforms.uCliffTint = { value: cliffTint };
    shader.uniforms.uSnowCap = { value: snowCapColor };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vValWorldPos;
        varying float vValSlope;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vValWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        vValSlope = 1.0 - clamp(normal.y, 0.0, 1.0);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uBaseTex;
        uniform sampler2D uCliffTex;
        uniform vec3 uBaseTint;
        uniform vec3 uCliffTint;
        uniform vec3 uSnowCap;
        varying vec3 vValWorldPos;
        varying float vValSlope;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 wxz = vValWorldPos.xz;
        vec3 baseCol = texture2D(uBaseTex, wxz * 0.14).rgb * uBaseTint;
        vec3 rockCol = texture2D(uCliffTex, wxz * 0.16).rgb * uCliffTint;
        float rockMask = smoothstep(0.14, 0.42, vValSlope + max(0.0, vValWorldPos.y - 2.2) * 0.055);
        vec3 col = mix(baseCol, rockCol, rockMask);
        // High alpine ridge snow / sunlit limestone dusting on tallest distant peaks
        float peakDust = smoothstep(7.5, 13.5, vValWorldPos.y) * (1.0 - smoothstep(0.32, 0.65, vValSlope));
        col = mix(col, uSnowCap, peakDust * 0.72);
        diffuseColor.rgb *= col;`
      );
  };
  mat.customProgramCacheKey = () => `iron_corridor_valley_v1_${biome}`;

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

let cachedSkyTex: THREE.Texture | null = null;

/**
 * Giant 360-degree seamless panoramic sky & alpine horizon dome mapped with `/textures/sky_panorama.jpg`.
 * Uses horizontal MirroredRepeatWrapping (2x) so 360° orbit has zero vertical seam, and disables fog
 * so the dramatic sunlit clouds and distant mountain peaks stay luminous on the horizon.
 */
export function createSkyboxDome(cols: number, rows: number, biome: MapBiome): THREE.Mesh {
  if (!cachedSkyTex) {
    cachedSkyTex = texLoader.load(publicAsset('textures/sky_panorama.jpg'));
    cachedSkyTex.wrapS = THREE.MirroredRepeatWrapping;
    cachedSkyTex.wrapT = THREE.ClampToEdgeWrapping;
    cachedSkyTex.repeat.set(2, 1);
    cachedSkyTex.colorSpace = THREE.SRGBColorSpace;
  }

  const skyTint =
    biome === 'winter'
      ? '#c8ddf2'
      : biome === 'desert'
        ? '#f2d9b8'
        : biome === 'urban'
          ? '#b2bcc7'
          : '#e4eef7';

  // Upper hemisphere + extended horizon skirt so low angles never show empty space
  const domeGeo = new THREE.SphereGeometry(142, 42, 24, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const domeMat = new THREE.MeshBasicMaterial({
    map: cachedSkyTex,
    color: skyTint,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });

  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.position.set(cols * 0.5, -16, rows * 0.5);
  dome.renderOrder = -10;
  return dome;
}

/**
 * Asynchronously builds a real HDR-style PMREM reflection map from `/textures/sky_panorama.jpg`
 * so metallic armor, glass canopies, and water reflect the actual panoramic clouds & mountains!
 */
export function loadSkyboxEnvMap(
  renderer: THREE.WebGLRenderer,
  onReady: (envTex: THREE.Texture) => void
): void {
  texLoader.load(
    publicAsset('textures/sky_panorama.jpg'),
    (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const rt = pmrem.fromEquirectangular(tex);
      tex.dispose();
      pmrem.dispose();
      onReady(rt.texture);
    },
    undefined,
    () => {
      // Keep procedural outdoor env map if skybox file is unavailable
    }
  );
}

