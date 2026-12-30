import * as THREE from 'three';

/**
 * High-detail procedural PBR textures:
 * - Human face & skin maps + woven military ripstop fabric normal map
 * - Biome-specific Highway Asphalt (Albedo + Normal + Roughness)
 * - Biome-specific Wide Roadside Terrain Ground (Albedo + Normal)
 * - Detailed Architectural Building Facades (Day & Night, Brick/Concrete/Glass)
 * - Stratified Canyon Rock & Alpine Cliff PBR Textures (Albedo + Normal)
 * - Weathered Concrete, Blood Splatter Decals, Scorch Craters & Volumetric Clouds
 */

function heightCanvasToNormalTexture(heightCanvas, strength = 2.2) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d');
  const src = hCtx.getImageData(0, 0, w, h).data;

  const nCanvas = document.createElement('canvas');
  nCanvas.width = w;
  nCanvas.height = h;
  const nCtx = nCanvas.getContext('2d');
  const dst = nCtx.createImageData(w, h);
  const out = dst.data;

  const sample = (x, y) => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      out[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
  nCtx.putImageData(dst, 0, 0);

  const tex = new THREE.CanvasTexture(nCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates a realistic painted human face UV texture (face centered at u=0.5 for clean head mapping).
 * Shows natural skin shading, eyes, eyebrows, nose shadow, lips, optional stubble/beard, and hair fade!
 */
export function createHumanFaceTexture({
  skinBase = '#dca987',
  skinShadow = '#b87f5c',
  hairColor = '#2a1f18',
  stubble = false,
  warPaint = false,
  angryBrows = false
} = {}) {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Base warm human skin tone
  ctx.fillStyle = skinBase;
  ctx.fillRect(0, 0, w, h);

  // Subtle natural skin tonal variation & cheek warmth
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,235,215,0.06)' : 'rgba(110,60,35,0.05)';
    ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
  }

  // Hair covering back/top of head (edges u < 0.34 and u > 0.66, and crown y < 86)
  ctx.fillStyle = hairColor;
  ctx.fillRect(0, 0, w, 78);
  // Sides & back of head hairline (natural military fade)
  ctx.fillRect(0, 74, 86, 118);
  ctx.fillRect(w - 86, 74, 86, 118);

  // Soft fade into neck skin at bottom
  const fadeGrad = ctx.createLinearGradient(0, 178, 0, 212);
  fadeGrad.addColorStop(0, hairColor);
  fadeGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fadeGrad;
  ctx.fillRect(0, 178, 86, 34);
  ctx.fillRect(w - 86, 178, 86, 34);

  // Sideburns
  ctx.fillStyle = hairColor;
  ctx.fillRect(84, 96, 8, 42);
  ctx.fillRect(w - 92, 96, 8, 42);

  // Face center at x = 128
  const cx = 128;

  // Under-brow eye socket & cheekbone soft shading
  ctx.fillStyle = skinShadow;
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.ellipse(cx - 17, 128, 12, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 17, 128, 12, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Jawline shadow
  ctx.beginPath();
  ctx.ellipse(cx, 198, 34, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1.0;

  // Subtle beard stubble / goatee on some soldiers
  if (stubble) {
    ctx.fillStyle = hairColor;
    ctx.globalAlpha = 0.32;
    ctx.beginPath();
    ctx.ellipse(cx, 176, 26, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1.0;
  }

  // Optional subtle tactical eye-black camo streaks under eyes
  if (warPaint) {
    ctx.fillStyle = 'rgba(26, 32, 24, 0.55)';
    ctx.fillRect(cx - 28, 138, 20, 6);
    ctx.fillRect(cx + 8, 138, 20, 6);
  }

  // Human Eyes (sclera + dark iris + subtle eyelid crease)
  for (const dir of [-1, 1]) {
    const ex = cx + dir * 16;
    const ey = 128;

    // Sclera (white of eye)
    ctx.fillStyle = '#f3efe8';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 7.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iris & Pupil
    ctx.fillStyle = '#3b2c20';
    ctx.beginPath();
    ctx.arc(ex, ey, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0e0c0a';
    ctx.beginPath();
    ctx.arc(ex, ey, 1.9, 0, Math.PI * 2);
    ctx.fill();
    // Tiny specular catchlight
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ex - 1.5, ey - 1.5, 1.3, 1.3);

    // Upper lash line
    ctx.strokeStyle = '#231914';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(ex - 8, ey - 1);
    ctx.quadraticCurveTo(ex, ey - 5.5, ex + 8, ey - 1);
    ctx.stroke();

    // Eyebrows (determined for players, furrowed for enemies)
    ctx.strokeStyle = hairColor;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (angryBrows) {
      ctx.moveTo(ex - dir * 9, ey - 10);
      ctx.lineTo(ex + dir * 8, ey - 15);
    } else {
      ctx.moveTo(ex - dir * 8, ey - 12);
      ctx.lineTo(ex + dir * 9, ey - 13);
    }
    ctx.stroke();
  }

  // Nose bridge & nostril shadow
  ctx.fillStyle = skinShadow;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(cx - 3, 128);
  ctx.lineTo(cx - 6, 151);
  ctx.lineTo(cx + 6, 151);
  ctx.lineTo(cx + 3, 128);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = '#4a2b1c';
  ctx.beginPath();
  ctx.arc(cx - 3.5, 152, 2.0, 0, Math.PI * 2);
  ctx.arc(cx + 3.5, 152, 2.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1.0;

  // Natural Human Mouth / Lips
  ctx.fillStyle = '#a36455';
  ctx.beginPath();
  ctx.ellipse(cx, 169, 11, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5c3128';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - 11, 169);
  ctx.lineTo(cx + 11, 169);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Woven military ripstop fabric normal map so cloth uniforms & vests read like real fabric, NOT plastic/metal.
 */
export function createFabricNormalTexture() {
  const size = 128;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const ctx = hCanvas.getContext('2d');

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Ripstop crosshatch weave + fabric folds
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const check = ((x + y) % 4 === 0) ? 142 : 112;
      const noise = Math.floor((Math.random() - 0.5) * 18);
      const v = Math.max(0, Math.min(255, check + noise));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  // Subtle cloth seam lines
  ctx.strokeStyle = '#505050';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(size, 64);
  ctx.stroke();

  const normal = heightCanvasToNormalTexture(hCanvas, 1.35);
  normal.repeat.set(3, 3);
  return normal;
}

/**
 * Generates full PBR Albedo + Normal + Roughness maps for the highway asphalt tailored per biome!
 * Biomes: 'urban' | 'night_rain' | 'desert' | 'snow'
 */
export function createAsphaltTextures(biome = 'urban') {
  const size = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rCtx = roughCanvas.getContext('2d');

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = 256;
  heightCanvas.height = 256;
  const hCtx = heightCanvas.getContext('2d');

  const baseColor =
    biome === 'night_rain'
      ? '#1b2028'
      : biome === 'desert'
        ? '#494139'
        : biome === 'snow'
          ? '#3a424d'
          : '#2f343c';

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  rCtx.fillStyle = biome === 'night_rain' ? '#b0b0b0' : biome === 'snow' ? '#c2c2c2' : '#dadada';
  rCtx.fillRect(0, 0, 256, 256);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, 256, 256);

  // Asphalt aggregate pebble grain + height detail
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v =
      biome === 'night_rain'
        ? 20 + Math.floor(Math.random() * 28)
        : biome === 'desert'
          ? 56 + Math.floor(Math.random() * 38)
          : 36 + Math.floor(Math.random() * 38);
    ctx.fillStyle = `rgb(${v}, ${v + (biome === 'desert' ? -4 : 2)}, ${v + (biome === 'desert' ? -10 : 6)})`;
    ctx.fillRect(x, y, 2, 2);

    if (i < 11000) {
      const hv = 80 + Math.floor(Math.random() * 100);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect((x / size) * 256, (y / size) * 256, 2, 2);
    }
  }

  // Patched weathered asphalt rectangles for realism
  for (let p = 0; p < 4; p++) {
    const px = 44 + Math.random() * (size - 160);
    const py = Math.random() * (size - 90);
    const pw = 52 + Math.random() * 75;
    const ph = 42 + Math.random() * 68;
    ctx.fillStyle = 'rgba(18, 20, 25, 0.26)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = 'rgba(10, 11, 14, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(px, py, pw, ph);
  }

  // Dark tire wear tracks in both lanes
  for (const laneX of [132, 380]) {
    const grad = ctx.createLinearGradient(laneX - 58, 0, laneX + 58, 0);
    grad.addColorStop(0, 'rgba(12, 14, 18, 0)');
    grad.addColorStop(0.5, 'rgba(10, 12, 16, 0.34)');
    grad.addColorStop(1, 'rgba(12, 14, 18, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(laneX - 58, 0, 116, size);
  }

  // Subtle asphalt expansion joint seam
  ctx.fillStyle = 'rgba(8, 10, 12, 0.45)';
  ctx.fillRect(0, 254, size, 3);
  hCtx.fillStyle = '#383838';
  hCtx.fillRect(0, 127, 256, 2);

  // Biome-specific surface weathering
  if (biome === 'night_rain') {
    for (let p = 0; p < 14; p++) {
      const px = 38 + Math.random() * 180;
      const py = Math.random() * 256;
      const rx = 14 + Math.random() * 32;
      const ry = 22 + Math.random() * 44;

      const rGrad = rCtx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
      rGrad.addColorStop(0, '#141414');
      rGrad.addColorStop(0.7, '#323232');
      rGrad.addColorStop(1, 'rgba(176,176,176,0)');
      rCtx.fillStyle = rGrad;
      rCtx.beginPath();
      rCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      rCtx.fill();

      ctx.fillStyle = 'rgba(10, 16, 28, 0.42)';
      ctx.beginPath();
      ctx.ellipse(px * 2, py * 2, rx * 2, ry * 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (biome === 'desert') {
    for (const sx of [0, size - 88]) {
      const sGrad = ctx.createLinearGradient(sx, 0, sx + 88, 0);
      sGrad.addColorStop(sx === 0 ? 0 : 1, 'rgba(202, 158, 106, 0.65)');
      sGrad.addColorStop(sx === 0 ? 1 : 0, 'rgba(202, 158, 106, 0)');
      ctx.fillStyle = sGrad;
      ctx.fillRect(sx, 0, 88, size);
    }
  } else if (biome === 'snow') {
    for (const sx of [0, size - 96]) {
      const sGrad = ctx.createLinearGradient(sx, 0, sx + 96, 0);
      sGrad.addColorStop(sx === 0 ? 0 : 1, 'rgba(232, 242, 250, 0.78)');
      sGrad.addColorStop(sx === 0 ? 1 : 0, 'rgba(232, 242, 250, 0)');
      ctx.fillStyle = sGrad;
      ctx.fillRect(sx, 0, 96, size);
    }
    for (let p = 0; p < 10; p++) {
      const px = 45 + Math.random() * 165;
      const py = Math.random() * 256;
      rCtx.fillStyle = '#303030';
      rCtx.beginPath();
      rCtx.ellipse(px, py, 16, 30, 0, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  // Tar-sealed cracks
  ctx.strokeStyle = 'rgba(10, 12, 16, 0.65)';
  ctx.lineWidth = 2.0;
  for (let c = 0; c < 12; c++) {
    let cx = Math.random() * size;
    let cy = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 7; s++) {
      cx += (Math.random() - 0.5) * 34;
      cy += (Math.random() - 0.5) * 34;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Shoulder rumble strips + crisp outer white stripes
  for (let y = 0; y < size; y += 24) {
    ctx.fillStyle = 'rgba(18, 20, 24, 0.55)';
    ctx.fillRect(6, y, 12, 10);
    ctx.fillRect(size - 18, y, 12, 10);
    hCtx.fillStyle = '#454545';
    hCtx.fillRect(3, y / 2, 6, 5);
    hCtx.fillRect(256 - 9, y / 2, 6, 5);
  }
  ctx.fillStyle = 'rgba(240, 244, 248, 0.78)';
  ctx.fillRect(22, 0, 11, size);
  ctx.fillRect(size - 33, 0, 11, size);

  // Center highway dashed yellow divider
  ctx.fillStyle = biome === 'night_rain' ? 'rgba(250, 204, 21, 0.94)' : 'rgba(234, 179, 8, 0.88)';
  ctx.fillRect(250, 22, 12, 134);
  ctx.fillRect(250, 278, 12, 134);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  const normalMap = heightCanvasToNormalTexture(heightCanvas, 2.3);

  return { map, roughnessMap, normalMap };
}

/**
 * Wide scrolling roadside terrain ground textures (Albedo + Normal) per biome!
 * Eliminates empty void beside the highway and creates grounded, richly textured surroundings.
 */
export function createTerrainGroundTextures(biome = 'urban') {
  const size = 512;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const ctx = aCanvas.getContext('2d');

  const hCanvas = document.createElement('canvas');
  hCanvas.width = 256;
  hCanvas.height = 256;
  const hCtx = hCanvas.getContext('2d');
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, 256, 256);

  if (biome === 'desert') {
    ctx.fillStyle = '#b98356';
    ctx.fillRect(0, 0, size, size);
    // Wind-rippled sand dunes & desert scrub patches
    for (let y = 0; y < size; y += 16) {
      ctx.fillStyle = 'rgba(148, 92, 52, 0.28)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= size; x += 32) {
        ctx.lineTo(x, y + Math.sin(x * 0.04 + y * 0.02) * 5);
      }
      ctx.lineTo(size, y + 8);
      ctx.lineTo(0, y + 8);
      ctx.closePath();
      ctx.fill();

      hCtx.fillStyle = '#9e9e9e';
      hCtx.fillRect(0, y / 2, 256, 3);
    }
    for (let i = 0; i < 9000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(232,196,154,0.35)' : 'rgba(118,74,42,0.32)';
      ctx.fillRect(x, y, 3, 3);
    }
  } else if (biome === 'snow') {
    ctx.fillStyle = '#cfdce8';
    ctx.fillRect(0, 0, size, size);
    // Wind-swept drifts + exposed dark alpine gravel patches
    for (let p = 0; p < 24; p++) {
      const px = Math.random() * size;
      const py = Math.random() * size;
      const rx = 20 + Math.random() * 55;
      const ry = 10 + Math.random() * 32;
      ctx.fillStyle = p % 3 === 0 ? 'rgba(92, 108, 126, 0.42)' : 'rgba(246, 250, 255, 0.65)';
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, Math.random() * 0.5, 0, Math.PI * 2);
      ctx.fill();

      hCtx.fillStyle = p % 3 === 0 ? '#555555' : '#b2b2b2';
      hCtx.beginPath();
      hCtx.ellipse(px / 2, py / 2, rx / 2, ry / 2, 0, 0, Math.PI * 2);
      hCtx.fill();
    }
    for (let i = 0; i < 6500; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(148,168,188,0.32)';
      ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }
  } else if (biome === 'night_rain') {
    ctx.fillStyle = '#141923';
    ctx.fillRect(0, 0, size, size);
    // Wet city pavement grid, sidewalks & rain sheen patches
    ctx.strokeStyle = 'rgba(42, 54, 72, 0.55)';
    ctx.lineWidth = 2;
    for (let g = 0; g < size; g += 64) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, size);
      ctx.moveTo(0, g);
      ctx.lineTo(size, g);
      ctx.stroke();
      hCtx.fillStyle = '#505050';
      hCtx.fillRect(g / 2, 0, 1, 256);
      hCtx.fillRect(0, g / 2, 256, 1);
    }
    for (let i = 0; i < 7000; i++) {
      const v = 18 + Math.floor(Math.random() * 24);
      ctx.fillStyle = `rgb(${v},${v + 4},${v + 12})`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }
  } else {
    // Urban: realistic grass/dirt highway embankment + concrete service strips
    ctx.fillStyle = '#4e5b42';
    ctx.fillRect(0, 0, size, size);

    // Earth & gravel variation patches
    for (let p = 0; p < 46; p++) {
      const px = Math.random() * size;
      const py = Math.random() * size;
      const r = 16 + Math.random() * 44;
      ctx.fillStyle =
        p % 3 === 0
          ? 'rgba(104, 94, 76, 0.42)'
          : p % 3 === 1
            ? 'rgba(62, 78, 48, 0.45)'
            : 'rgba(128, 126, 118, 0.3)';
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * 0.7, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();

      hCtx.fillStyle = p % 2 === 0 ? '#9c9c9c' : '#686868';
      hCtx.beginPath();
      hCtx.arc(px / 2, py / 2, r / 2.2, 0, Math.PI * 2);
      hCtx.fill();
    }

    // Fine grass blades & gravel pebbles
    for (let i = 0; i < 12000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(110, 126, 84, 0.45)'
          : i % 3 === 1
            ? 'rgba(54, 66, 40, 0.48)'
            : 'rgba(136, 124, 102, 0.32)';
      ctx.fillRect(x, y, 2, 3);
    }
  }

  const map = new THREE.CanvasTexture(aCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 6;
  map.colorSpace = THREE.SRGBColorSpace;

  const normalMap = heightCanvasToNormalTexture(hCanvas, 1.85);
  return { map, normalMap };
}

/**
 * Detailed multi-story architectural facade textures (concrete, brick, glass towers, day & night)!
 */
export function createBuildingFacadeTexture(style = 'concrete_day') {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const isNight = style.includes('night');
  const isBrick = style.includes('brick');
  const isGlass = style.includes('glass');

  // Base architectural wall tone
  ctx.fillStyle = isNight
    ? isBrick ? '#1e191a' : '#131b2b'
    : isBrick
      ? '#7c5345'
      : isGlass
        ? '#455a70'
        : '#6c727a';
  ctx.fillRect(0, 0, w, h);

  // Wall weathering / concrete noise / brick courses
  if (isBrick) {
    ctx.fillStyle = isNight ? 'rgba(0,0,0,0.35)' : 'rgba(58, 34, 26, 0.25)';
    for (let y = 0; y < h; y += 8) {
      ctx.fillRect(0, y, w, 1);
      for (let x = (y % 16 === 0 ? 0 : 8); x < w; x += 16) {
        ctx.fillRect(x, y, 1, 8);
      }
    }
  } else {
    for (let i = 0; i < 3200; i++) {
      const v = isNight ? 18 + Math.floor(Math.random() * 20) : 85 + Math.floor(Math.random() * 48);
      ctx.fillStyle = `rgba(${v},${v},${v + 4},0.22)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 3, 2);
    }
  }

  // Vertical structural pilasters & horizontal floor ledges
  ctx.fillStyle = isNight ? '#0c121e' : isBrick ? '#5c3c31' : '#50565e';
  for (let x = 0; x < w; x += 64) {
    ctx.fillRect(x, 0, 8, h);
  }
  for (let y = 0; y < h; y += 32) {
    ctx.fillStyle = isNight ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.16)';
    ctx.fillRect(0, y, w, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, y + 3, w, 3);
  }

  // Recessed Architectural Windows with Frames & Interior Blinds/Lights
  for (let y = 10; y < h - 24; y += 32) {
    for (let x = 14; x < w - 16; x += 32) {
      // Window frame recess
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - 2, y - 2, 22, 20);

      const lit = Math.random() < (isNight ? 0.52 : 0.2);
      if (isNight) {
        if (lit) {
          ctx.fillStyle = Math.random() < 0.68 ? '#fde68a' : Math.random() < 0.6 ? '#7dd3fc' : '#fed7aa';
        } else {
          ctx.fillStyle = '#182438';
        }
      } else {
        if (isGlass) {
          ctx.fillStyle = lit ? '#bae6fd' : '#6485a3';
        } else {
          ctx.fillStyle = lit ? '#d8e6f2' : '#263242';
        }
      }
      ctx.fillRect(x, y, 18, 16);

      // Window sill & cross-mullion
      ctx.fillStyle = isNight ? '#1e293b' : '#94a3b8';
      ctx.fillRect(x - 2, y + 16, 22, 3);
      ctx.fillStyle = 'rgba(15,23,42,0.45)';
      ctx.fillRect(x + 8, y, 2, 16);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Stratified textured Canyon Rock / Alpine Mountain Cliff Albedo + Normal maps!
 */
export function createRockCliffTextures(biome = 'desert') {
  const size = 256;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const ctx = aCanvas.getContext('2d');

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d');

  const palette =
    biome === 'desert'
      ? ['#9d5837', '#b86f46', '#7a3f24', '#c9885b', '#66341d']
      : ['#546170', '#697788', '#3e4a57', '#d8e6f2', '#8291a3'];

  ctx.fillStyle = palette[0];
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  // Horizontal geological strata bands
  for (let y = 0; y < size; y += 10) {
    const col = palette[Math.floor((y / 10 + Math.random() * 2)) % palette.length];
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.65;
    ctx.fillRect(0, y, size, 8 + Math.random() * 6);
    const hv = 70 + Math.floor(Math.random() * 110);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(0, y, size, 6);
  }
  ctx.globalAlpha = 1.0;

  // Craggy fissures & rock grain
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y, 3, 2);
  }

  // Snow dust cap near top of texture for alpine mountains
  if (biome === 'snow') {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, 'rgba(244, 249, 255, 0.96)');
    grad.addColorStop(0.55, 'rgba(232, 242, 252, 0.65)');
    grad.addColorStop(1, 'rgba(232, 242, 252, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, 128);
  }

  const map = new THREE.CanvasTexture(aCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const normalMap = heightCanvasToNormalTexture(hCanvas, 2.5);
  return { map, normalMap };
}

export function createCamoTexture(palette = ['#3f4f33', '#2b3622', '#526342', '#3a3328']) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = palette[0];
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 72; i++) {
    ctx.fillStyle = palette[1 + (i % (palette.length - 1))];
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 16 + Math.random() * 44;
    const h = 12 + Math.random() * 34;
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, h * 0.5, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Woven ripstop fabric threads
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 256; i += 4) {
    ctx.fillRect(i, 0, 1, 256);
    ctx.fillRect(0, i, 256, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createConcreteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#8b9098';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const v = 108 + Math.floor(Math.random() * 58);
    ctx.fillStyle = `rgb(${v},${v},${v - 2})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Grime & water drip streaks
  ctx.fillStyle = 'rgba(25,28,34,0.32)';
  ctx.fillRect(0, 204, 256, 52);
  for (let x = 12; x < 256; x += 28) {
    ctx.fillStyle = 'rgba(28,32,38,0.18)';
    ctx.fillRect(x, 0, 4, 90 + Math.random() * 120);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBloodSplatterTextures() {
  const variants = [];
  for (let v = 0; v < 3; v++) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    const cx = 128;
    const cy = 128;
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 80);
    grad.addColorStop(0, 'rgba(68, 3, 6, 0.97)');
    grad.addColorStop(0.55, 'rgba(135, 10, 16, 0.92)');
    grad.addColorStop(0.86, 'rgba(165, 16, 22, 0.56)');
    grad.addColorStop(1, 'rgba(165, 16, 22, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    const lobes = 12 + v * 2;
    for (let i = 0; i <= lobes; i++) {
      const a = (i / lobes) * Math.PI * 2;
      const r = 44 + Math.sin(a * 3 + v * 2.1) * 16 + Math.random() * 22;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    for (let d = 0; d < 32; d++) {
      const a = Math.random() * Math.PI * 2;
      const dist = 36 + Math.random() * 82;
      const dx = cx + Math.cos(a) * dist;
      const dy = cy + Math.sin(a) * dist;
      const rx = 3 + Math.random() * 11;
      const ry = 2 + Math.random() * 5;
      ctx.fillStyle =
        Math.random() < 0.5 ? 'rgba(110, 8, 12, 0.9)' : 'rgba(155, 14, 20, 0.84)';
      ctx.beginPath();
      ctx.ellipse(dx, dy, rx, ry, a, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    variants.push(tex);
  }
  return variants;
}

export function createScorchDecalTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 118);
  grad.addColorStop(0, 'rgba(8, 8, 10, 0.94)');
  grad.addColorStop(0.42, 'rgba(20, 18, 18, 0.78)');
  grad.addColorStop(0.75, 'rgba(42, 32, 24, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(12, 12, 14, 0.45)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + Math.random() * 0.2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 28, 128 + Math.sin(a) * 28);
    ctx.lineTo(128 + Math.cos(a) * (88 + Math.random() * 28), 128 + Math.sin(a) * (88 + Math.random() * 28));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftCloudSpriteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.38, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.72, 'rgba(255, 255, 255, 0.22)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
