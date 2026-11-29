import * as THREE from 'three';
import { publicAsset } from '../../platform/publicAsset';

function rand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function makeCanvasTex(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repeat = 1,
  isColor = true
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface PBRMaterialPack {
  concretePad: THREE.MeshStandardMaterial;
  sandbagBurlap: THREE.MeshStandardMaterial;
  desertArmor: THREE.MeshStandardMaterial;
  desertDark: THREE.MeshStandardMaterial;
  oliveArmor: THREE.MeshStandardMaterial;
  gunmetal: THREE.MeshStandardMaterial;
  lightSteel: THREE.MeshStandardMaterial;
  navalWhite: THREE.MeshStandardMaterial;
  navyHull: THREE.MeshStandardMaterial;
  samBlue: THREE.MeshStandardMaterial;
  rusCamo: THREE.MeshStandardMaterial;
  rusDarkCamo: THREE.MeshStandardMaterial;
  stealthCarbon: THREE.MeshStandardMaterial;
  tankTread: THREE.MeshStandardMaterial;
  whiteHouseLimestone: THREE.MeshStandardMaterial;
  whiteHouseFacade: THREE.MeshStandardMaterial;
  whiteHouseLawn: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  pineNeedles: THREE.MeshStandardMaterial;
  snowyPine: THREE.MeshStandardMaterial;
  oakFoliage: THREE.MeshStandardMaterial;
  autumnFoliage: THREE.MeshStandardMaterial;
  rockGranite: THREE.MeshStandardMaterial;
  rockDesert: THREE.MeshStandardMaterial;
  ruinConcrete: THREE.MeshStandardMaterial;
  obamaFace: THREE.MeshStandardMaterial;
  waterSurfaceSteppe: THREE.MeshPhysicalMaterial;
  waterSurfaceWinter: THREE.MeshPhysicalMaterial;
  waterSurfaceDesert: THREE.MeshPhysicalMaterial;
  waterTextures: THREE.CanvasTexture[];
  waterNormalMap: THREE.CanvasTexture;
  fireSpriteTex: THREE.CanvasTexture;
  smokeSpriteTex: THREE.CanvasTexture;
  glowSpriteTex: THREE.CanvasTexture;
  scorchDecalTex: THREE.CanvasTexture;
  cloudShadowTex: THREE.CanvasTexture;
  contactShadowMat: THREE.MeshBasicMaterial;
}

let cachedPack: PBRMaterialPack | null = null;

function drawMilitaryPanel(
  ctx: CanvasRenderingContext2D,
  s: number,
  base: string,
  dark: string,
  light: string,
  camoBlobs?: string[]
): void {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, s, s);

  // Multi-layered weathering & dust mottling
  for (let i = 0; i < 1600; i++) {
    const x = rand(i * 3 + 1) * s;
    const y = rand(i * 3 + 2) * s;
    const sz = 1.5 + rand(i * 5) * 2.5;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(0,0,0,0.09)' : i % 3 === 1 ? 'rgba(255,255,255,0.06)' : 'rgba(92,74,50,0.07)';
    ctx.fillRect(x, y, sz, sz);
  }

  if (camoBlobs) {
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = camoBlobs[i % camoBlobs.length];
      ctx.beginPath();
      ctx.ellipse(
        rand(i * 7 + 3) * s,
        rand(i * 7 + 5) * s,
        22 + rand(i * 9) * 44,
        14 + rand(i * 11) * 28,
        rand(i * 13) * Math.PI,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }

  // Subtle vertical rain/grime streaks & metallic scratches
  for (let i = 0; i < 28; i++) {
    const sx = rand(i * 17 + 2) * s;
    const sy = rand(i * 17 + 5) * s;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (rand(i * 19) - 0.5) * 16, sy + 10 + rand(i * 23) * 18);
    ctx.stroke();
  }

  // Welded armor plate seams, beveled edge highlights & louvered vent grille
  ctx.strokeStyle = dark;
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 5, s - 10, s - 10);
  ctx.beginPath();
  ctx.moveTo(5, s / 2);
  ctx.lineTo(s - 5, s / 2);
  ctx.moveTo(s / 2, 5);
  ctx.lineTo(s / 2, s - 5);
  ctx.stroke();

  // Inspection vent slats in one quadrant
  ctx.fillStyle = 'rgba(12, 14, 16, 0.38)';
  for (let vy = 24; vy < 76; vy += 9) {
    ctx.fillRect(s * 0.58, vy, s * 0.3, 4);
  }

  ctx.strokeStyle = light;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(8, 8, s - 16, s - 16);

  // Crisp 3D-shaded rivet heads along plate perimeters
  for (let p = 18; p < s - 14; p += 22) {
    for (const [rx, ry] of [
      [p, 12],
      [p, s - 12],
      [12, p],
      [s - 12, p],
    ]) {
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(rx + 1.2, ry + 1.2, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(rx, ry, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function getPBRMaterials(): PBRMaterialPack {
  if (cachedPack) return cachedPack;

  // 1. Weathered 256px Military Concrete Foundation Pad (hairline cracks, oil stains & worn hazard stripes)
  const concreteTex = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#7e7d75';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(26,26,24,0.16)' : 'rgba(226,224,214,0.11)';
      ctx.fillRect(rand(i * 3) * s, rand(i * 3 + 1) * s, 3, 3);
    }
    // Weathered oil & blast stains near center
    const oil = ctx.createRadialGradient(s * 0.5, s * 0.5, 10, s * 0.5, s * 0.5, s * 0.36);
    oil.addColorStop(0, 'rgba(24, 22, 18, 0.32)');
    oil.addColorStop(1, 'rgba(24, 22, 18, 0)');
    ctx.fillStyle = oil;
    ctx.fillRect(0, 0, s, s);

    // Expansion seams & hairline concrete fractures
    ctx.strokeStyle = '#474742';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, s - 12, s - 12);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(24, 28);
    ctx.lineTo(54, 46);
    ctx.lineTo(72, 38);
    ctx.moveTo(s - 30, s - 45);
    ctx.lineTo(s - 66, s - 62);
    ctx.stroke();

    // Worn yellow/black hazard border stripes
    ctx.fillStyle = '#ca9a12';
    for (let x = 18; x < s - 22; x += 32) {
      ctx.fillRect(x, 10, 16, 7);
      ctx.fillRect(x, s - 17, 16, 7);
    }
    ctx.fillStyle = '#1c1c1e';
    for (let x = 34; x < s - 22; x += 32) {
      ctx.fillRect(x, 10, 16, 7);
      ctx.fillRect(x, s - 17, 16, 7);
    }
  });

  // 2. Woven Sandbag Burlap
  const burlapTex = makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#92805d';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(54, 42, 24, 0.28)';
    ctx.lineWidth = 1.6;
    for (let p = 0; p < s; p += 6) {
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(s, p);
      ctx.moveTo(p, 0);
      ctx.lineTo(p, s);
      ctx.stroke();
    }
  });

  // 3. 256px Armor Panel Bump Map
  const armorBump = makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#1a1a1a';
      ctx.lineWidth = 4;
      ctx.strokeRect(6, 6, s - 12, s - 12);
      ctx.beginPath();
      ctx.moveTo(0, s / 2);
      ctx.lineTo(s, s / 2);
      ctx.moveTo(s / 2, 0);
      ctx.lineTo(s / 2, s);
      ctx.stroke();
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#9c9c9c' : '#646464';
        ctx.fillRect(rand(i * 5) * s, rand(i * 5 + 1) * s, 2.5, 2.5);
      }
    },
    1,
    false
  );

  // 4. 256px US Desert Tan Armor (M1A2 Abrams, THAAD)
  const desertTex = makeCanvasTex(256, (ctx, s) =>
    drawMilitaryPanel(ctx, s, '#b39c6d', '#6e5c3b', '#d4c49c', ['rgba(146, 124, 82, 0.36)', 'rgba(205, 184, 138, 0.25)'])
  );

  // 5. 256px US Olive Armor (Howitzer, Javelin, MG Nest, Supply)
  const oliveTex = makeCanvasTex(256, (ctx, s) =>
    drawMilitaryPanel(ctx, s, '#485936', '#25301a', '#6b8054', ['rgba(50, 64, 36, 0.42)', 'rgba(96, 108, 66, 0.3)'])
  );

  // 6. 256px Brushed Gunmetal Steel
  const gunmetalTex = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#242931';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) {
      ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(0, y, s, 1);
    }
    ctx.strokeStyle = '#12151a';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, s - 8, s - 8);
  });

  // 7. 256px Naval Composite Matte White (Phalanx CIWS, HELIOS — toned so it never blooms!)
  const navalWhiteTex = makeCanvasTex(256, (ctx, s) =>
    drawMilitaryPanel(ctx, s, '#cfd6de', '#7c8a99', '#e5ebf2')
  );

  // 8. 256px Russian Woodland Camo Armor
  const rusCamoTex = makeCanvasTex(256, (ctx, s) =>
    drawMilitaryPanel(ctx, s, '#4c5c40', '#242e1c', '#6e805f', [
      'rgba(30, 42, 24, 0.58)',
      'rgba(102, 90, 56, 0.42)',
      'rgba(22, 26, 20, 0.48)',
    ])
  );

  const rusDarkTex = makeCanvasTex(256, (ctx, s) =>
    drawMilitaryPanel(ctx, s, '#36422e', '#182014', '#546349', [
      'rgba(20, 26, 17, 0.62)',
      'rgba(74, 66, 44, 0.38)',
    ])
  );

  // 9. 256px Futuristic Obsidian Carbon-Hex Armor
  const stealthTex = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#19202d';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.28)';
    ctx.lineWidth = 1.4;
    for (let y = 0; y < s; y += 18) {
      for (let x = 0; x < s; x += 18) {
        const ox = (y / 18) % 2 === 0 ? 0 : 9;
        ctx.strokeRect(x + ox, y, 13, 13);
      }
    }
    ctx.strokeStyle = '#070b12';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, s - 8, s - 8);
  });

  // 10. Tank Tread Cleats
  const treadTex = makeCanvasTex(
    64,
    (ctx, s) => {
      ctx.fillStyle = '#151619';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 8) {
        ctx.fillStyle = '#383d45';
        ctx.fillRect(x + 1, 2, 5, s - 4);
        ctx.fillStyle = '#0f1012';
        ctx.fillRect(x + 3, 2, 1.5, s - 4);
      }
    },
    3
  );

  // 11. White House Dressed Warm Limestone Masonry & Georgian Window Facade (toned realistically — NO glowing white blowout!)
  const limestoneTex = makeCanvasTex(
    192,
    (ctx, s) => {
      ctx.fillStyle = '#cac5b9';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.04)';
        ctx.fillRect(rand(i * 3) * s, rand(i * 3 + 1) * s, 3, 3);
      }
      ctx.strokeStyle = 'rgba(110, 106, 98, 0.42)';
      ctx.lineWidth = 1.4;
      for (let y = 0; y < s; y += 16) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
        const shift = (y / 16) % 2 === 0 ? 0 : 16;
        for (let x = shift; x < s; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 16);
          ctx.stroke();
        }
      }
    },
    2
  );

  const whFacadeTex = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#ccc7bc';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.035)';
      ctx.fillRect(rand(i * 5) * s, rand(i * 5 + 2) * s, 2.5, 2.5);
    }
    // Classical recessed stone cornice molding & stringcourse shadows
    ctx.fillStyle = '#9e998e';
    ctx.fillRect(0, 0, s, 20);
    ctx.fillStyle = '#b4afa4';
    ctx.fillRect(0, s / 2 - 5, s, 10);
    ctx.fillRect(0, s - 16, s, 16);
    // Crisp Georgian multi-pane windows with stone lintels, sills & deep blue-slate glass
    const cols = 6;
    const rows = 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = 14 + c * 40;
        const wy = r === 0 ? 34 : 146;
        ctx.fillStyle = '#9a968b';
        ctx.fillRect(wx - 4, wy - 7, 28, 7);
        ctx.fillRect(wx - 2, wy + 54, 24, 5);
        ctx.fillStyle = '#1b2738';
        ctx.fillRect(wx, wy, 20, 54);
        ctx.strokeStyle = '#d4d0c5';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(wx, wy, 20, 54);
        ctx.beginPath();
        ctx.moveTo(wx + 10, wy);
        ctx.lineTo(wx + 10, wy + 54);
        ctx.moveTo(wx, wy + 18);
        ctx.lineTo(wx + 20, wy + 18);
        ctx.moveTo(wx, wy + 36);
        ctx.lineTo(wx + 20, wy + 36);
        ctx.stroke();
      }
    }
  });

  // 12. Manicured White House Lawn
  const whLawnTex = makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#2d6a27';
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 16) {
      ctx.fillStyle = x % 32 === 0 ? 'rgba(134, 239, 172, 0.14)' : 'rgba(10, 34, 12, 0.14)';
      ctx.fillRect(x, 0, 16, s);
    }
    // Gravel curved driveway loop
    ctx.strokeStyle = '#d6d3c8';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(s * 0.5, s * 0.5, s * 0.39, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 13. Tree Bark & Foliage & Rock Textures
  const barkTex = makeCanvasTex(96, (ctx, s) => {
    ctx.fillStyle = '#47311d';
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 5) {
      ctx.fillStyle = x % 10 === 0 ? '#2e1f11' : '#5e4228';
      ctx.fillRect(x, 0, 2.5, s);
    }
  });

  const makeFoliageTex = (base: string, dark: string, light: string) =>
    makeCanvasTex(128, (ctx, s) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = i % 3 === 0 ? dark : i % 3 === 1 ? light : base;
        ctx.beginPath();
        ctx.arc(rand(i * 5) * s, rand(i * 5 + 1) * s, 2.5 + rand(i * 7) * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    });

  const rockTex = (c1: string, c2: string, c3: string) =>
    makeCanvasTex(128, (ctx, s) => {
      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = i % 2 === 0 ? c2 : c3;
        ctx.beginPath();
        ctx.ellipse(
          rand(i * 4) * s,
          rand(i * 4 + 1) * s,
          5 + rand(i * 6) * 14,
          3 + rand(i * 8) * 7,
          rand(i * 9) * 0.5,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 12; i++) {
        const x = rand(i * 11) * s;
        const y = rand(i * 13) * s;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 18, y + 8);
        ctx.stroke();
      }
    });

  // 14. Animated Caustic Water Texture (3 biome tints)
  const makeWaterTex = (deep: string, mid: string, caustic: string) =>
    makeCanvasTex(
      128,
      (ctx, s) => {
        ctx.fillStyle = deep;
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 48; i++) {
          const x = rand(i * 7) * s;
          const y = rand(i * 7 + 2) * s;
          const r = 8 + rand(i * 9) * 16;
          ctx.strokeStyle = i % 3 === 0 ? caustic : mid;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      },
      2
    );

  const wSteppe = makeWaterTex('#124659', 'rgba(56, 189, 248, 0.25)', 'rgba(224, 242, 254, 0.42)');
  const wWinter = makeWaterTex('#2d5e78', 'rgba(186, 230, 253, 0.32)', 'rgba(255, 255, 255, 0.5)');
  const wDesert = makeWaterTex('#125459', 'rgba(45, 212, 191, 0.28)', 'rgba(204, 251, 241, 0.4)');

  // 14b. True Seamless RGB Tangent-Space Water Wave Normal Map!
  const waterNormalMap = makeCanvasTex(
    256,
    (ctx, s) => {
      const img = ctx.createImageData(s, s);
      const d = img.data;
      const heightAt = (x: number, y: number) => {
        const u = (x / s) * Math.PI * 2;
        const v = (y / s) * Math.PI * 2;
        return (
          Math.sin(u * 3 + Math.cos(v * 2)) * 0.4 +
          Math.cos(v * 4 - u * 2) * 0.3 +
          Math.sin((u + v) * 6) * 0.18 +
          Math.cos((u - v * 2) * 9) * 0.12
        );
      };
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const dx = (heightAt(x + 1, y) - heightAt(x - 1, y)) * 2.2;
          const dy = (heightAt(x, y + 1) - heightAt(x, y - 1)) * 2.2;
          const dz = 1.0;
          const invLen = 1 / Math.hypot(dx, dy, dz);
          const idx = (y * s + x) * 4;
          d[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
          d[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
          d[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
          d[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    2,
    false
  );

  // 14c. Soft Alpha-Blended Billboard Textures for Volumetric Explosions, Smoke, Glow Flares & Scorch Decals!
  const fireSpriteTex = makeCanvasTex(128, (ctx, s) => {
    const cx = s / 2;
    const g = ctx.createRadialGradient(cx, cx, 2, cx, cx, cx);
    g.addColorStop(0, 'rgba(255, 255, 240, 1)');
    g.addColorStop(0.22, 'rgba(254, 240, 138, 0.95)');
    g.addColorStop(0.5, 'rgba(249, 115, 22, 0.78)');
    g.addColorStop(0.76, 'rgba(185, 28, 28, 0.35)');
    g.addColorStop(1, 'rgba(120, 20, 10, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    // Add wispy turbulent flame tongues around core
    for (let i = 0; i < 14; i++) {
      const a = rand(i * 5) * Math.PI * 2;
      const dist = 10 + rand(i * 7) * 24;
      const r = 10 + rand(i * 9) * 18;
      const fg = ctx.createRadialGradient(cx + Math.cos(a) * dist, cx + Math.sin(a) * dist, 1, cx + Math.cos(a) * dist, cx + Math.sin(a) * dist, r);
      fg.addColorStop(0, 'rgba(253, 224, 71, 0.45)');
      fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * dist, cx + Math.sin(a) * dist, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  fireSpriteTex.wrapS = THREE.ClampToEdgeWrapping;
  fireSpriteTex.wrapT = THREE.ClampToEdgeWrapping;

  const smokeSpriteTex = makeCanvasTex(128, (ctx, s) => {
    const cx = s / 2;
    for (let i = 0; i < 18; i++) {
      const a = rand(i * 11) * Math.PI * 2;
      const dist = rand(i * 13) * 22;
      const r = 18 + rand(i * 17) * 26;
      const px = cx + Math.cos(a) * dist;
      const py = cx + Math.sin(a) * dist;
      const sg = ctx.createRadialGradient(px, py, 2, px, py, r);
      sg.addColorStop(0, 'rgba(42, 40, 38, 0.36)');
      sg.addColorStop(0.6, 'rgba(28, 28, 30, 0.18)');
      sg.addColorStop(1, 'rgba(20, 20, 22, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  smokeSpriteTex.wrapS = THREE.ClampToEdgeWrapping;
  smokeSpriteTex.wrapT = THREE.ClampToEdgeWrapping;

  const glowSpriteTex = makeCanvasTex(128, (ctx, s) => {
    const cx = s / 2;
    const g = ctx.createRadialGradient(cx, cx, 1, cx, cx, cx);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.28, 'rgba(255, 255, 255, 0.72)');
    g.addColorStop(0.6, 'rgba(255, 255, 255, 0.22)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
  glowSpriteTex.wrapS = THREE.ClampToEdgeWrapping;
  glowSpriteTex.wrapT = THREE.ClampToEdgeWrapping;

  const scorchDecalTex = makeCanvasTex(128, (ctx, s) => {
    const cx = s / 2;
    const g = ctx.createRadialGradient(cx, cx, 3, cx, cx, cx * 0.92);
    g.addColorStop(0, 'rgba(10, 9, 8, 0.85)');
    g.addColorStop(0.45, 'rgba(28, 22, 18, 0.58)');
    g.addColorStop(0.78, 'rgba(48, 36, 26, 0.22)');
    g.addColorStop(1, 'rgba(30, 24, 18, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    // Radial blast soot rays
    ctx.strokeStyle = 'rgba(15, 12, 10, 0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + rand(i) * 0.3;
      ctx.beginPath();
      ctx.moveTo(cx, cx);
      ctx.lineTo(cx + Math.cos(a) * (32 + rand(i * 3) * 26), cx + Math.sin(a) * (32 + rand(i * 3) * 26));
      ctx.stroke();
    }
  });
  scorchDecalTex.wrapS = THREE.ClampToEdgeWrapping;
  scorchDecalTex.wrapT = THREE.ClampToEdgeWrapping;

  // Soft Drifting Overhead Cumulus Cloud Shadow Texture!
  const cloudShadowTex = makeCanvasTex(256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    for (let i = 0; i < 16; i++) {
      const px = rand(i * 19 + 3) * s;
      const py = rand(i * 23 + 7) * s;
      const rx = 28 + rand(i * 29) * 48;
      const ry = 20 + rand(i * 31) * 34;
      const g = ctx.createRadialGradient(px, py, 2, px, py, rx);
      g.addColorStop(0, 'rgba(8, 16, 26, 0.28)');
      g.addColorStop(0.55, 'rgba(8, 16, 26, 0.14)');
      g.addColorStop(1, 'rgba(8, 16, 26, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, rand(i) * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 1, false);

  // 15. Stylized Portrait Texture for 3D President Obama
  const obamaFaceTex = makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#9c6234';
    ctx.fillRect(0, 0, s, s);
    // Hairline across top
    ctx.fillStyle = '#27272a';
    ctx.fillRect(0, 0, s, 38);
    // Salt & pepper temples
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(18, 28, 14, 14);
    ctx.fillRect(s - 32, 28, 14, 14);
    // Eyebrows & eyes centered on front (-X UV center at x = 64)
    ctx.fillStyle = '#18181b';
    ctx.fillRect(42, 50, 14, 4);
    ctx.fillRect(72, 50, 14, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(45, 58, 9, 6);
    ctx.fillRect(74, 58, 9, 6);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(48, 59, 4, 5);
    ctx.fillRect(77, 59, 4, 5);
    // Signature confident bright smile!
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(64, 82, 13, 0.1, Math.PI - 0.1);
    ctx.fill();
  });

  // Soft Grounded Ambient Occlusion Contact Shadow Disc
  const contactShadowTex = makeCanvasTex(64, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, 4, c, c, c);
    g.addColorStop(0, 'rgba(6, 10, 6, 0.56)');
    g.addColorStop(0.6, 'rgba(6, 10, 6, 0.28)');
    g.addColorStop(1, 'rgba(6, 10, 6, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
  contactShadowTex.wrapS = THREE.ClampToEdgeWrapping;
  contactShadowTex.wrapT = THREE.ClampToEdgeWrapping;

  cachedPack = {
    concretePad: new THREE.MeshStandardMaterial({ map: concreteTex, bumpMap: armorBump, bumpScale: 0.05, roughness: 0.9, metalness: 0.05 }),
    sandbagBurlap: new THREE.MeshStandardMaterial({ map: burlapTex, roughness: 0.95, metalness: 0.02 }),
    desertArmor: new THREE.MeshStandardMaterial({ map: desertTex, bumpMap: armorBump, bumpScale: 0.06, roughness: 0.62, metalness: 0.24 }),
    desertDark: new THREE.MeshStandardMaterial({ map: desertTex, color: '#9c8b64', bumpMap: armorBump, bumpScale: 0.06, roughness: 0.68, metalness: 0.24 }),
    oliveArmor: new THREE.MeshStandardMaterial({ map: oliveTex, bumpMap: armorBump, bumpScale: 0.06, roughness: 0.66, metalness: 0.22 }),
    gunmetal: new THREE.MeshStandardMaterial({ map: gunmetalTex, bumpMap: armorBump, bumpScale: 0.04, roughness: 0.36, metalness: 0.72 }),
    lightSteel: new THREE.MeshStandardMaterial({ map: navalWhiteTex, color: '#b4bec9', bumpMap: armorBump, bumpScale: 0.04, roughness: 0.38, metalness: 0.58 }),
    navalWhite: new THREE.MeshStandardMaterial({ map: navalWhiteTex, bumpMap: armorBump, bumpScale: 0.04, roughness: 0.52, metalness: 0.16, envMapIntensity: 0.55 }),
    navyHull: new THREE.MeshStandardMaterial({ map: gunmetalTex, color: '#455161', bumpMap: armorBump, bumpScale: 0.05, roughness: 0.46, metalness: 0.48 }),
    samBlue: new THREE.MeshStandardMaterial({ map: oliveTex, color: '#0ea5e9', bumpMap: armorBump, bumpScale: 0.05, roughness: 0.44, metalness: 0.36 }),
    rusCamo: new THREE.MeshStandardMaterial({ map: rusCamoTex, bumpMap: armorBump, bumpScale: 0.06, roughness: 0.66, metalness: 0.26 }),
    rusDarkCamo: new THREE.MeshStandardMaterial({ map: rusDarkTex, bumpMap: armorBump, bumpScale: 0.06, roughness: 0.62, metalness: 0.32 }),
    stealthCarbon: new THREE.MeshStandardMaterial({ map: stealthTex, bumpMap: armorBump, bumpScale: 0.06, roughness: 0.36, metalness: 0.68 }),
    tankTread: new THREE.MeshStandardMaterial({ map: treadTex, roughness: 0.9, metalness: 0.18 }),
    whiteHouseLimestone: new THREE.MeshStandardMaterial({
      map: limestoneTex,
      bumpMap: armorBump,
      bumpScale: 0.03,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.3,
    }),
    whiteHouseFacade: new THREE.MeshStandardMaterial({
      map: whFacadeTex,
      bumpMap: armorBump,
      bumpScale: 0.025,
      roughness: 0.84,
      metalness: 0.04,
      envMapIntensity: 0.32,
    }),
    whiteHouseLawn: new THREE.MeshStandardMaterial({ map: whLawnTex, roughness: 0.94, metalness: 0.01, envMapIntensity: 0.25 }),
    bark: new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.94, metalness: 0.02 }),
    pineNeedles: new THREE.MeshStandardMaterial({ map: makeFoliageTex('#2f5720', '#1a3611', '#548a34'), roughness: 0.88, metalness: 0.02 }),
    snowyPine: new THREE.MeshStandardMaterial({ map: makeFoliageTex('#84a69b', '#3a574d', '#f1f5f9'), roughness: 0.82, metalness: 0.04 }),
    oakFoliage: new THREE.MeshStandardMaterial({ map: makeFoliageTex('#3d7026', '#214215', '#76b041'), roughness: 0.86, metalness: 0.02 }),
    autumnFoliage: new THREE.MeshStandardMaterial({ map: makeFoliageTex('#b57722', '#704411', '#eab308'), roughness: 0.85, metalness: 0.02 }),
    rockGranite: new THREE.MeshStandardMaterial({ map: rockTex('#7a7770', '#524f49', '#a6a298'), roughness: 0.9, metalness: 0.06 }),
    rockDesert: new THREE.MeshStandardMaterial({ map: rockTex('#b5643b', '#7a3d20', '#de9062'), roughness: 0.9, metalness: 0.04 }),
    ruinConcrete: new THREE.MeshStandardMaterial({ map: rockTex('#827e76', '#4a4742', '#aba69c'), roughness: 0.92, metalness: 0.05 }),
    obamaFace: new THREE.MeshStandardMaterial({ map: obamaFaceTex, roughness: 0.62, metalness: 0.04 }),
    waterSurfaceSteppe: new THREE.MeshPhysicalMaterial({
      map: wSteppe,
      normalMap: waterNormalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.85,
      transparent: true,
      opacity: 0.86,
    }),
    waterSurfaceWinter: new THREE.MeshPhysicalMaterial({
      map: wWinter,
      normalMap: waterNormalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.12,
      metalness: 0.18,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.65,
      transparent: true,
      opacity: 0.88,
    }),
    waterSurfaceDesert: new THREE.MeshPhysicalMaterial({
      map: wDesert,
      normalMap: waterNormalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.08,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.85,
      transparent: true,
      opacity: 0.86,
    }),
    waterTextures: [wSteppe, wWinter, wDesert],
    waterNormalMap,
    fireSpriteTex,
    smokeSpriteTex,
    glowSpriteTex,
    scorchDecalTex,
    cloudShadowTex,
    contactShadowMat: new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
    }),
  };

  // Upgrade foliage & boulders asynchronously with real photorealistic PBR textures from /textures/
  const photoLoader = new THREE.TextureLoader();
  const bindPhotoTex = (
    url: string,
    repeat: number,
    targets: { mat: THREE.MeshStandardMaterial; tint?: string }[]
  ) => {
    photoLoader.load(
      url,
      (tex) => {
        tex.wrapS = THREE.MirroredRepeatWrapping;
        tex.wrapT = THREE.MirroredRepeatWrapping;
        tex.repeat.set(repeat, repeat);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        for (const t of targets) {
          t.mat.map = tex;
          if (t.tint) t.mat.color.set(t.tint);
          t.mat.needsUpdate = true;
        }
      },
      undefined,
      () => {
        // Keep procedural fallback silently if image is absent
      }
    );
  };

  bindPhotoTex(publicAsset('textures/pine_foliage.jpg'), 2, [
    { mat: cachedPack.pineNeedles, tint: '#b8ccaa' },
    { mat: cachedPack.snowyPine, tint: '#cbdce6' },
    { mat: cachedPack.oakFoliage, tint: '#d4e2b8' },
    { mat: cachedPack.autumnFoliage, tint: '#e0a54f' },
  ]);
  bindPhotoTex(publicAsset('textures/cliff_rock.jpg'), 1.5, [
    { mat: cachedPack.rockGranite, tint: '#b5afa6' },
    { mat: cachedPack.rockDesert, tint: '#d98a5b' },
    { mat: cachedPack.ruinConcrete, tint: '#9a9790' },
  ]);

  return cachedPack;
}

/**
 * Generates an outdoor HDR Sky Environment Map (Equirectangular gradient with sunlit zenith,
 * bright horizon scatter & rich ground bounce) so metallic armor, glass canopies & water reflect real sky light!
 */
export function createOutdoorEnvMap(renderer: THREE.WebGLRenderer, biome: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, 256);
  if (biome === 'winter') {
    g.addColorStop(0, '#5a82ad');
    g.addColorStop(0.42, '#c8e0f5');
    g.addColorStop(0.52, '#f1f5f9');
    g.addColorStop(0.65, '#64748b');
    g.addColorStop(1, '#334155');
  } else if (biome === 'desert') {
    g.addColorStop(0, '#3b7bb8');
    g.addColorStop(0.4, '#f5c782');
    g.addColorStop(0.52, '#ffe8b5');
    g.addColorStop(0.64, '#a66d3e');
    g.addColorStop(1, '#4f2c16');
  } else if (biome === 'urban') {
    g.addColorStop(0, '#334863');
    g.addColorStop(0.44, '#94a3b8');
    g.addColorStop(0.53, '#cbd5e1');
    g.addColorStop(0.66, '#475569');
    g.addColorStop(1, '#1e293b');
  } else {
    // Rich sunlit European steppe golden-hour sky!
    g.addColorStop(0, '#2c6eb5');
    g.addColorStop(0.38, '#8ec5ed');
    g.addColorStop(0.5, '#fef3c7');
    g.addColorStop(0.58, '#687d44');
    g.addColorStop(1, '#263619');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Blazing sun disc specular source in the upper NW sky!
  const sun = ctx.createRadialGradient(140, 62, 4, 140, 62, 58);
  sun.addColorStop(0, 'rgba(255, 255, 245, 1)');
  sun.addColorStop(0.28, 'rgba(255, 244, 200, 0.85)');
  sun.addColorStop(1, 'rgba(255, 230, 170, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(70, 0, 150, 130);

  // Soft sunlit sky clouds for water & glass reflections
  for (let i = 0; i < 14; i++) {
    const cx = rand(i * 13) * 512;
    const cy = 48 + rand(i * 17) * 65;
    const rx = 22 + rand(i * 19) * 44;
    const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    cg.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    cg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, rx * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const equirect = new THREE.CanvasTexture(c);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  pmrem.dispose();
  return envRT.texture;
}
