import * as THREE from 'three';
import {
  createCamoTexture,
  createConcreteTexture,
  createFabricNormalTexture,
  createHumanFaceTexture,
  createBuildingFacadeTexture,
  createRockCliffTextures
} from './textures.js';

// Ripstop cloth normal map so military uniforms look like real matte fabric, NOT plastic/robot armor!
const fabricNormalTex = createFabricNormalTexture();
const concreteTex = createConcreteTexture();

// Authentic military uniform textures
const playerCamoTex = createCamoTexture(['#2d4154', '#1f2f3f', '#3d556b', '#22303c']);
const playerPantsTex = createCamoTexture(['#3b4636', '#2c3528', '#4b5744', '#262d22']);
const enemyCamoTex = createCamoTexture(['#5a4a3f', '#42362d', '#6e5c4e', '#332922']);
const enemyUrbanTex = createCamoTexture(['#2e3138', '#1e2026', '#3d414a', '#16181d']);
const winterCamoTex = createCamoTexture(['#cfdbe6', '#94a3b8', '#e2e8f0', '#64748b']);
const sniperGhillieTex = createCamoTexture(['#3c4a2e', '#29331f', '#4f5e3b', '#362e22']);

// Diverse realistic human skin & painted face palettes (no robots, no balaclavas hiding faces!)
const HUMAN_SKIN_PALETTES = [
  { skin: 0xe3b494, base: '#e3b494', shadow: '#ba8462', hair: '#2c1e16' },
  { skin: 0xd49c78, base: '#d49c78', shadow: '#a9704e', hair: '#1d1612' },
  { skin: 0xb87e58, base: '#b87e58', shadow: '#8c5737', hair: '#171210' },
  { skin: 0x8a583b, base: '#8a583b', shadow: '#613a24', hair: '#141110' },
  { skin: 0xebc2a4, base: '#ebc2a4', shadow: '#c49372', hair: '#5a3d24' }
];

const playerFaceMats = HUMAN_SKIN_PALETTES.map((p, idx) =>
  new THREE.MeshStandardMaterial({
    map: createHumanFaceTexture({
      skinBase: p.base,
      skinShadow: p.shadow,
      hairColor: p.hair,
      stubble: idx % 2 === 1,
      warPaint: idx === 2,
      angryBrows: false
    }),
    roughness: 0.68,
    metalness: 0.02
  })
);

const enemyFaceMats = HUMAN_SKIN_PALETTES.map((p, idx) =>
  new THREE.MeshStandardMaterial({
    map: createHumanFaceTexture({
      skinBase: p.base,
      skinShadow: p.shadow,
      hairColor: p.hair,
      stubble: true,
      warPaint: idx % 2 === 0,
      angryBrows: true
    }),
    roughness: 0.7,
    metalness: 0.02
  })
);

const skinMats = HUMAN_SKIN_PALETTES.map(
  (p) =>
    new THREE.MeshStandardMaterial({
      color: p.skin,
      roughness: 0.68,
      metalness: 0.02
    })
);

const hairMats = HUMAN_SKIN_PALETTES.map(
  (p) =>
    new THREE.MeshStandardMaterial({
      color: p.hair,
      roughness: 0.9,
      metalness: 0.02
    })
);

// Smooth Lathe-sculpted anatomical human torso (natural taper from waist -> broad athletic chest -> shoulders)
const sculptedTorsoPts = [
  new THREE.Vector2(0.115, -0.22),
  new THREE.Vector2(0.145, -0.1),
  new THREE.Vector2(0.175, 0.05),
  new THREE.Vector2(0.195, 0.16),
  new THREE.Vector2(0.155, 0.22),
  new THREE.Vector2(0.068, 0.24)
];
const sculptedChestGeo = new THREE.LatheGeometry(sculptedTorsoPts, 14);
sculptedChestGeo.scale(1.06, 1.0, 0.68);

// Anatomically tapered human head sphere (ovoid cranium + subtle jaw elongation)
const humanHeadGeo = new THREE.SphereGeometry(0.118, 20, 16);
humanHeadGeo.scale(0.88, 1.12, 0.96);

const shared = {
  // Anatomically proportioned 3D human meshes (~1.82m tall realistic proportions!)
  headGeo: humanHeadGeo,
  noseGeo: new THREE.ConeGeometry(0.018, 0.044, 6),
  earGeo: new THREE.SphereGeometry(0.026, 8, 8),
  neckGeo: new THREE.CylinderGeometry(0.052, 0.062, 0.11, 10),
  // Open-face ACH/MICH military combat helmet (sits high on brow so entire human face is clearly visible!)
  tacHelmetGeo: new THREE.SphereGeometry(0.132, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
  helmetRimGeo: new THREE.TorusGeometry(0.126, 0.012, 6, 18),
  earCupGeo: new THREE.CylinderGeometry(0.036, 0.036, 0.026, 10),
  chinStrapGeo: new THREE.TorusGeometry(0.095, 0.009, 6, 14, Math.PI),
  beretGeo: new THREE.CylinderGeometry(0.118, 0.112, 0.055, 14),
  boonieBrimGeo: new THREE.CylinderGeometry(0.185, 0.2, 0.018, 16),
  headbandGeo: new THREE.CylinderGeometry(0.116, 0.116, 0.038, 16, 1, true),

  chestGeo: sculptedChestGeo,
  collarGeo: new THREE.CylinderGeometry(0.072, 0.088, 0.05, 12),
  pelvisGeo: new THREE.BoxGeometry(0.31, 0.18, 0.19),
  plateCarrierGeo: new THREE.BoxGeometry(0.31, 0.33, 0.24),
  magPouchGeo: new THREE.BoxGeometry(0.072, 0.115, 0.052),
  backpackGeo: new THREE.BoxGeometry(0.26, 0.34, 0.14),
  antennaGeo: new THREE.CylinderGeometry(0.005, 0.007, 0.42, 6),
  beltGeo: new THREE.BoxGeometry(0.34, 0.062, 0.215),
  bandolierGeo: new THREE.BoxGeometry(0.08, 0.42, 0.25),

  // Articulated 2-segment human limbs (natural upper/lower proportions)
  thighGeo: new THREE.CapsuleGeometry(0.072, 0.29, 8, 10),
  shinGeo: new THREE.CapsuleGeometry(0.056, 0.29, 8, 10),
  kneePadGeo: new THREE.BoxGeometry(0.095, 0.105, 0.065),
  bootGeo: new THREE.BoxGeometry(0.11, 0.115, 0.245),
  bootSoleGeo: new THREE.BoxGeometry(0.116, 0.032, 0.258),

  upperArmGeo: new THREE.CapsuleGeometry(0.054, 0.19, 8, 10),
  forearmGeo: new THREE.CapsuleGeometry(0.044, 0.2, 8, 10),
  handGeo: new THREE.SphereGeometry(0.042, 8, 8),
  shoulderPadGeo: new THREE.BoxGeometry(0.135, 0.13, 0.155),

  muzzleGeo: new THREE.ConeGeometry(0.14, 0.46, 6),
  shieldGeo: new THREE.BoxGeometry(0.72, 1.2, 0.075),

  // Realistic Matte Cloth & Military Gear PBR Materials (zero metallic robot sheen!)
  playerUniformMat: new THREE.MeshStandardMaterial({
    map: playerCamoTex,
    normalMap: fabricNormalTex,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.88,
    metalness: 0.02
  }),
  playerPantsMat: new THREE.MeshStandardMaterial({
    map: playerPantsTex,
    normalMap: fabricNormalTex,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.9,
    metalness: 0.02
  }),
  playerVestMat: new THREE.MeshStandardMaterial({
    color: 0x263242,
    normalMap: fabricNormalTex,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.84,
    metalness: 0.05
  }),
  playerHelmetMat: new THREE.MeshStandardMaterial({
    color: 0x324659,
    roughness: 0.62,
    metalness: 0.08
  }),
  playerEliteHelmetMat: new THREE.MeshStandardMaterial({
    color: 0x9c7b2c,
    roughness: 0.48,
    metalness: 0.25
  }),
  playerPatchMat: new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    roughness: 0.5
  }),

  enemyUniformMat: new THREE.MeshStandardMaterial({
    map: enemyCamoTex,
    normalMap: fabricNormalTex,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.9,
    metalness: 0.02
  }),
  enemyVestMat: new THREE.MeshStandardMaterial({
    color: 0x3a2824,
    normalMap: fabricNormalTex,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.85,
    metalness: 0.05
  }),
  enemyBandMat: new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.78,
    metalness: 0.02
  }),
  enemyHelmetMat: new THREE.MeshStandardMaterial({
    color: 0x453b34,
    roughness: 0.65,
    metalness: 0.1
  }),

  runnerUniformMat: new THREE.MeshStandardMaterial({
    map: enemyUrbanTex,
    normalMap: fabricNormalTex,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.86,
    metalness: 0.02
  }),
  shieldArmorMat: new THREE.MeshStandardMaterial({
    color: 0x242830,
    normalMap: fabricNormalTex,
    roughness: 0.7,
    metalness: 0.16
  }),
  shieldPlateMat: new THREE.MeshStandardMaterial({
    color: 0x2a3038,
    roughness: 0.48,
    metalness: 0.55
  }),
  shieldGlassMat: new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.15,
    metalness: 0.65
  }),

  gunnerUniformMat: new THREE.MeshStandardMaterial({
    color: 0x424739,
    normalMap: fabricNormalTex,
    roughness: 0.88,
    metalness: 0.03
  }),
  sniperUniformMat: new THREE.MeshStandardMaterial({
    map: sniperGhillieTex,
    normalMap: fabricNormalTex,
    roughness: 0.92,
    metalness: 0.02
  }),

  bomberVestMat: new THREE.MeshStandardMaterial({
    color: 0xb45309,
    normalMap: fabricNormalTex,
    roughness: 0.78,
    metalness: 0.05
  }),
  bombGlowMat: new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.4,
    roughness: 0.3
  }),

  cryoUniformMat: new THREE.MeshStandardMaterial({
    map: winterCamoTex,
    normalMap: fabricNormalTex,
    roughness: 0.82,
    metalness: 0.03
  }),
  cryoGlowMat: new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.25,
    roughness: 0.2
  }),

  bruteArmorMat: new THREE.MeshStandardMaterial({
    color: 0x3d2a26,
    normalMap: fabricNormalTex,
    roughness: 0.72,
    metalness: 0.18
  }),

  tankHullMat: new THREE.MeshStandardMaterial({
    color: 0x4a5244,
    roughness: 0.55,
    metalness: 0.58
  }),
  tankAccentMat: new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.45,
    metalness: 0.4
  }),
  droneHullMat: new THREE.MeshStandardMaterial({
    color: 0x1e232a,
    roughness: 0.35,
    metalness: 0.72
  }),

  // Boss Human Commander Tactical Uniforms
  bossWarlordMat: new THREE.MeshStandardMaterial({
    color: 0x6b1d1d,
    normalMap: fabricNormalTex,
    roughness: 0.65,
    metalness: 0.2
  }),
  bossMechMat: new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.42,
    metalness: 0.58
  }),
  bossCyberMat: new THREE.MeshStandardMaterial({
    color: 0x262d3d,
    normalMap: fabricNormalTex,
    roughness: 0.52,
    metalness: 0.35
  }),
  bossInfernoMat: new THREE.MeshStandardMaterial({
    color: 0x8a3415,
    normalMap: fabricNormalTex,
    roughness: 0.62,
    metalness: 0.22
  }),
  bossFrostMat: new THREE.MeshStandardMaterial({
    color: 0x3b637d,
    normalMap: fabricNormalTex,
    roughness: 0.58,
    metalness: 0.18
  }),
  bossOverlordMat: new THREE.MeshStandardMaterial({
    color: 0x262b33,
    roughness: 0.32,
    metalness: 0.82
  }),

  bootMat: new THREE.MeshStandardMaterial({
    color: 0x26221e,
    roughness: 0.82,
    metalness: 0.08
  }),
  tanBootMat: new THREE.MeshStandardMaterial({
    color: 0x6b563e,
    roughness: 0.88,
    metalness: 0.04
  }),
  gloveMat: new THREE.MeshStandardMaterial({
    color: 0x25282e,
    roughness: 0.82,
    metalness: 0.05
  }),
  gogglesDarkMat: new THREE.MeshStandardMaterial({
    color: 0x0b1018,
    roughness: 0.14,
    metalness: 0.75
  }),
  visorRedMat: new THREE.MeshStandardMaterial({
    color: 0xff2a3c,
    emissive: 0xdc2626,
    emissiveIntensity: 1.35,
    roughness: 0.2
  }),
  visorAmberMat: new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 1.25,
    roughness: 0.2
  }),
  gunMetalMat: new THREE.MeshStandardMaterial({
    color: 0x1f242b,
    roughness: 0.4,
    metalness: 0.78
  }),
  gunSteelMat: new THREE.MeshStandardMaterial({
    color: 0x6b7280,
    roughness: 0.32,
    metalness: 0.85
  }),
  gunPolymerMat: new THREE.MeshStandardMaterial({
    color: 0x3b3832,
    roughness: 0.65,
    metalness: 0.15
  }),
  gunAccentCyanMat: new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.2,
    roughness: 0.25
  }),
  gunAccentOrangeMat: new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.9,
    roughness: 0.3
  }),
  gunAccentPlasmaMat: new THREE.MeshStandardMaterial({
    color: 0xe879f9,
    emissive: 0xc026d3,
    emissiveIntensity: 1.4,
    roughness: 0.2
  }),
  goldMat: new THREE.MeshStandardMaterial({
    color: 0xd4a437,
    roughness: 0.32,
    metalness: 0.78
  }),
  muzzleFlashMat: new THREE.MeshBasicMaterial({
    color: 0xffdf85,
    transparent: true,
    opacity: 0.95
  }),
  hitFlashMat: new THREE.MeshBasicMaterial({
    color: 0xffd5d5
  }),
  concreteMat: new THREE.MeshStandardMaterial({
    map: concreteTex,
    roughness: 0.88,
    metalness: 0.05
  })
};

// Cached rich environment PBR materials
const buildingMatsDay = [
  new THREE.MeshStandardMaterial({ map: createBuildingFacadeTexture('concrete_day'), roughness: 0.82, metalness: 0.08 }),
  new THREE.MeshStandardMaterial({ map: createBuildingFacadeTexture('brick_day'), roughness: 0.88, metalness: 0.04 }),
  new THREE.MeshStandardMaterial({ map: createBuildingFacadeTexture('glass_day'), roughness: 0.35, metalness: 0.45 })
];
const buildingMatsNight = [
  createBuildingFacadeTexture('concrete_night'),
  createBuildingFacadeTexture('brick_night'),
  createBuildingFacadeTexture('glass_night')
].map(
  (tex) =>
    new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.65,
      roughness: 0.72,
      metalness: 0.18
    })
);

const desertRockTex = createRockCliffTextures('desert');
const desertCliffMat = new THREE.MeshStandardMaterial({
  map: desertRockTex.map,
  normalMap: desertRockTex.normalMap,
  normalScale: new THREE.Vector2(1.1, 1.1),
  roughness: 0.94,
  metalness: 0.02
});

const snowRockTex = createRockCliffTextures('snow');
const snowPeakMat = new THREE.MeshStandardMaterial({
  map: snowRockTex.map,
  normalMap: snowRockTex.normalMap,
  normalScale: new THREE.Vector2(1.0, 1.0),
  roughness: 0.82,
  metalness: 0.04
});

const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.94 });
const pineMat = new THREE.MeshStandardMaterial({ color: 0x2d4a2b, roughness: 0.9 });
const pineDarkMat = new THREE.MeshStandardMaterial({ color: 0x1f361e, roughness: 0.92 });
const snowPineMat = new THREE.MeshStandardMaterial({ color: 0xbfd4e0, roughness: 0.82 });
const cactusMat = new THREE.MeshStandardMaterial({ color: 0x4a6b3d, roughness: 0.88 });
const sandbagMat = new THREE.MeshStandardMaterial({ color: 0x9b8a6b, normalMap: fabricNormalTex, roughness: 0.92 });

/**
 * Fallback sky PMREM environment if overpass.hdr is still loading.
 */
export function createSkyEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const skyGeo = new THREE.SphereGeometry(40, 18, 14);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      void main() {
        float y = vPos.y;
        vec3 ground = vec3(0.22, 0.23, 0.25);
        vec3 horizon = vec3(0.86, 0.78, 0.68);
        vec3 zenith = vec3(0.24, 0.45, 0.76);
        vec3 col = y < 0.0 ? mix(horizon, ground, clamp(-y * 3.0, 0.0, 1.0))
                           : mix(horizon, zenith, smoothstep(0.0, 0.75, y));
        float sun = pow(max(dot(vPos, normalize(vec3(0.45, 0.58, 0.65))), 0.0), 28.0);
        col += vec3(1.0, 0.92, 0.78) * sun * 1.8;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  skyGeo.dispose();
  skyMat.dispose();
  return rt.texture;
}

/**
 * Realistic detailed tactical firearm meshes oriented along -Z (forward).
 */
export function createWeaponMesh(weaponId = 'rifle') {
  const group = new THREE.Group();

  if (weaponId === 'smg') {
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.42), shared.gunMetalMat);
    rec.position.set(0, 0.01, -0.14);
    group.add(rec);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.26), shared.gunAccentCyanMat);
    rail.position.set(0, 0.068, -0.18);
    group.add(rail);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.18, 0.065), shared.gunPolymerMat);
    mag.position.set(0, -0.11, -0.14);
    mag.rotation.x = 0.22;
    group.add(mag);

    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.24, 10), shared.gunSteelMat);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.015, -0.44);
    group.add(suppressor);
    group.userData.muzzleZ = -0.58;
  } else if (weaponId === 'shotgun') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.11, 0.34), shared.gunPolymerMat);
    stock.position.set(0, -0.01, 0.04);
    group.add(stock);

    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.32), shared.gunMetalMat);
    rec.position.set(0, 0.01, -0.2);
    group.add(rec);

    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.08, 0.24), shared.gunAccentOrangeMat);
    pump.position.set(0, -0.02, -0.46);
    group.add(pump);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.5, 10), shared.gunSteelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.035, -0.5);
    group.add(barrel);
    group.userData.muzzleZ = -0.76;
  } else if (weaponId === 'plasma') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.64), shared.gunMetalMat);
    body.position.set(0, 0.01, -0.24);
    group.add(body);

    const railCore = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.44), shared.gunAccentPlasmaMat);
    railCore.position.set(0, 0.035, -0.44);
    group.add(railCore);

    const shroudL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.08, 0.42), shared.gunSteelMat);
    shroudL.position.set(-0.055, 0.03, -0.44);
    group.add(shroudL);
    const shroudR = shroudL.clone();
    shroudR.position.x = 0.055;
    group.add(shroudR);
    group.userData.muzzleZ = -0.72;
  } else if (weaponId === 'minigun') {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.36), shared.gunMetalMat);
    housing.position.set(0, 0, -0.14);
    group.add(housing);

    const ammoBox = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.2), shared.gunPolymerMat);
    ammoBox.position.set(0, -0.14, -0.14);
    group.add(ammoBox);

    const barrels = new THREE.Group();
    barrels.position.set(0, 0.01, -0.56);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.56, 6), shared.gunSteelMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(Math.cos(a) * 0.045, Math.sin(a) * 0.045, 0);
      barrels.add(b);
    }
    const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.045, 12), shared.goldMat);
    clamp.rotation.x = Math.PI / 2;
    clamp.position.z = -0.16;
    barrels.add(clamp);

    group.add(barrels);
    group.userData.rotaryBarrels = barrels;
    group.userData.muzzleZ = -0.88;
  } else if (weaponId === 'enemy_blaster') {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 10), shared.gunMetalMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.02, -0.22);
    group.add(tube);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.045, 0.14, 10), shared.visorRedMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0.02, -0.58);
    group.add(tip);
    group.userData.muzzleZ = -0.66;
  } else if (weaponId === 'sniper') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.34), shared.gunPolymerMat);
    stock.position.set(0, -0.01, 0.08);
    group.add(stock);
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.42), shared.gunMetalMat);
    rec.position.set(0, 0.01, -0.22);
    group.add(rec);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.72, 8), shared.gunSteelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.74);
    group.add(barrel);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.32, 10), shared.gunMetalMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.1, -0.24);
    group.add(scope);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), shared.visorRedMat);
    lens.position.set(0, 0.1, -0.4);
    group.add(lens);
    group.userData.muzzleZ = -1.1;
  } else if (weaponId === 'cryo_cannon') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.58), shared.gunSteelMat);
    body.position.set(0, 0.01, -0.22);
    group.add(body);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.36, 10), shared.cryoGlowMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, 0.06, -0.34);
    group.add(tank);
    group.userData.muzzleZ = -0.6;
  } else {
    // M4A1 / SCAR Tactical Carbine
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.1, 0.24), shared.gunPolymerMat);
    stock.position.set(0, -0.01, 0.06);
    group.add(stock);

    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.36), shared.gunMetalMat);
    rec.position.set(0, 0.01, -0.2);
    group.add(rec);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.07), shared.gunPolymerMat);
    mag.position.set(0, -0.1, -0.22);
    mag.rotation.x = -0.22;
    group.add(mag);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.34, 8), shared.gunSteelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.52);
    group.add(barrel);

    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.11), shared.gunMetalMat);
    optic.position.set(0, 0.085, -0.18);
    group.add(optic);
    group.userData.muzzleZ = -0.72;
  }

  const muzzle = new THREE.Mesh(shared.muzzleGeo, shared.muzzleFlashMat);
  muzzle.rotation.x = -Math.PI / 2;
  muzzle.position.set(0, 0.02, (group.userData.muzzleZ || -0.72) - 0.18);
  muzzle.visible = false;
  group.add(muzzle);
  group.userData.muzzle = muzzle;

  group.traverse((obj) => {
    if (obj.isMesh && obj !== muzzle) obj.castShadow = true;
  });

  return group;
}

/**
 * Creates a realistic, anatomically proportioned 3D HUMAN soldier (player or enemy)
 * with visible human face, natural skin tones, hair/open-face military headgear,
 * rolled-sleeve bare forearms, matte woven camo uniforms, and smooth articulated limbs!
 * (Non-humanoid military hardware—drones, tanks, VTOL gunship—remain authentic military vehicles.)
 */
export function createSoldierMesh({
  team = 'player',
  variant = 'normal',
  bossType = 'warlord',
  weaponId = 'rifle',
  elite = false
} = {}) {
  // 1. Military UCAV Quad-Rotor Combat Drone
  if (team === 'enemy' && variant === 'drone') {
    const root = new THREE.Group();
    const bodyRoot = new THREE.Group();
    bodyRoot.position.y = 1.75;
    root.add(bodyRoot);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.18, 0.62), shared.droneHullMat);
    chassis.castShadow = true;
    bodyRoot.add(chassis);

    const cameraPod = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), shared.gunSteelMat);
    cameraPod.position.set(0, -0.14, 0.16);
    bodyRoot.add(cameraPod);

    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), shared.visorRedMat);
    lens.position.set(0, -0.14, 0.27);
    bodyRoot.add(lens);

    const rotors = [];
    const offsets = [
      [-0.52, 0.12, -0.48],
      [0.52, 0.12, -0.48],
      [-0.52, 0.12, 0.48],
      [0.52, 0.12, 0.48]
    ];
    for (const [ox, oy, oz] of offsets) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.68), shared.gunSteelMat);
      arm.position.set(ox * 0.5, oy - 0.05, oz * 0.5);
      arm.rotation.y = Math.atan2(ox, oz);
      bodyRoot.add(arm);

      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.02, 6, 14), shared.gunMetalMat);
      guard.rotation.x = Math.PI / 2;
      guard.position.set(ox, oy, oz);
      bodyRoot.add(guard);

      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.018, 0.05), shared.gunAccentCyanMat);
      blade.position.set(ox, oy + 0.02, oz);
      bodyRoot.add(blade);
      rotors.push(blade);
    }

    const hpBar = createHealthBarMesh(1.1, 0.14);
    hpBar.position.y = 2.6;
    root.add(hpBar);

    root.userData = {
      bodyRoot,
      rotors,
      hpBar,
      helmet: chassis,
      torso: chassis,
      origHelmetMat: shared.droneHullMat,
      origTunicMat: shared.droneHullMat
    };
    return root;
  }

  // 2. Armored Military Combat Tank / APC
  if (team === 'enemy' && variant === 'tank') {
    const root = new THREE.Group();
    const bodyRoot = new THREE.Group();
    root.add(bodyRoot);

    const treadGeo = new THREE.BoxGeometry(0.42, 0.48, 2.2);
    const treadL = new THREE.Mesh(treadGeo, shared.bootMat);
    treadL.position.set(-0.78, 0.24, 0);
    treadL.castShadow = true;
    bodyRoot.add(treadL);
    const treadR = treadL.clone();
    treadR.position.x = 0.78;
    bodyRoot.add(treadR);

    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.56, 1.98), shared.tankHullMat);
    hull.position.set(0, 0.52, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;
    bodyRoot.add(hull);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.12, 0.35), shared.tankAccentMat);
    stripe.position.set(0, 0.62, 0.78);
    bodyRoot.add(stripe);

    const turret = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.44, 1.08), shared.tankHullMat);
    turret.position.set(0, 0.98, -0.08);
    turret.castShadow = true;
    bodyRoot.add(turret);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 1.38, 12), shared.gunSteelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 1.0, 0.96);
    barrel.castShadow = true;
    bodyRoot.add(barrel);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.1), shared.visorRedMat);
    visor.position.set(0, 1.02, 0.48);
    bodyRoot.add(visor);

    const hpBar = createHealthBarMesh(1.8, 0.18);
    hpBar.position.y = 1.9;
    root.add(hpBar);

    root.userData = {
      bodyRoot,
      hpBar,
      helmet: turret,
      torso: hull,
      origHelmetMat: shared.tankHullMat,
      origTunicMat: shared.tankHullMat
    };
    return root;
  }

  // 3. Boss: REAPER VTOL ATTACK GUNSHIP
  if (team === 'enemy' && variant === 'boss' && bossType === 'overlord') {
    const root = new THREE.Group();
    const bodyRoot = new THREE.Group();
    bodyRoot.position.y = 2.7;
    root.add(bodyRoot);

    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.05, 3.2), shared.bossOverlordMat);
    fuselage.castShadow = true;
    bodyRoot.add(fuselage);

    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.56, 1.1), shared.visorRedMat);
    cockpit.position.set(0, 0.1, 1.25);
    bodyRoot.add(cockpit);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.22, 1.05), shared.bossMechMat);
    wing.position.set(0, 0.18, -0.1);
    wing.castShadow = true;
    bodyRoot.add(wing);

    const rotors = [];
    for (const wx of [-2.2, 2.2]) {
      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.34, 16), shared.gunMetalMat);
      nacelle.position.set(wx, 0.28, -0.1);
      bodyRoot.add(nacelle);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.04, 0.14), shared.visorAmberMat);
      blade.position.set(wx, 0.48, -0.1);
      bodyRoot.add(blade);
      rotors.push(blade);
    }

    const noseGun = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.15, 10), shared.gunSteelMat);
    noseGun.rotation.x = Math.PI / 2;
    noseGun.position.set(0, -0.45, 1.65);
    bodyRoot.add(noseGun);

    const hpBar = createHealthBarMesh(3.8, 0.34);
    hpBar.position.y = 4.9;
    root.add(hpBar);

    root.userData = {
      bodyRoot,
      rotors,
      hpBar,
      helmet: fuselage,
      torso: fuselage,
      origHelmetMat: shared.bossOverlordMat,
      origTunicMat: shared.bossOverlordMat
    };
    return root;
  }

  // 4. REALISTIC ANATOMICAL 3D HUMAN SOLDIER (Players, All Infantry Enemies, and Human Boss Commanders!)
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  const isPlayer = team === 'player';
  const isBoss = variant === 'boss';
  const isBrute = variant === 'brute';
  const isRunner = variant === 'runner';
  const isShield = variant === 'shield';
  const isGunner = variant === 'gunner';
  const isBomber = variant === 'bomber';
  const isCryo = variant === 'cryo';
  const isSniper = variant === 'sniper';

  // Pick a natural human skin & face tone for diverse real human soldiers!
  const skinIdx = Math.floor(Math.random() * HUMAN_SKIN_PALETTES.length);
  const skinMat = skinMats[skinIdx];
  const faceMat = isPlayer ? playerFaceMats[skinIdx] : enemyFaceMats[skinIdx];
  const hairMat = hairMats[skinIdx];

  let uniformMat = shared.playerUniformMat;
  let pantsMat = shared.playerPantsMat;
  let vestMat = shared.playerVestMat;
  let helmetMat = shared.playerHelmetMat;
  let bootMat = shared.tanBootMat;
  let rolledSleeves = true; // Shows real human forearms so they read immediately as humans!
  let headgear = 'helmet'; // 'helmet' | 'beret' | 'boonie' | 'headband'

  if (isPlayer) {
    helmetMat = elite ? shared.playerEliteHelmetMat : shared.playerHelmetMat;
    headgear = Math.random() < 0.18 && !elite ? 'boonie' : 'helmet';
    rolledSleeves = true;
  } else if (isBoss) {
    bootMat = shared.bootMat;
    rolledSleeves = bossType === 'warlord' || bossType === 'inferno';
    headgear = bossType === 'warlord' ? 'beret' : 'helmet';
    if (bossType === 'mech') {
      uniformMat = shared.bossMechMat;
      pantsMat = shared.bossMechMat;
      vestMat = shared.shieldArmorMat;
      helmetMat = shared.bossMechMat;
    } else if (bossType === 'cyber') {
      uniformMat = shared.bossCyberMat;
      pantsMat = shared.runnerUniformMat;
      vestMat = shared.shieldArmorMat;
      helmetMat = shared.bossCyberMat;
    } else if (bossType === 'inferno') {
      uniformMat = shared.bossInfernoMat;
      pantsMat = shared.enemyUniformMat;
      vestMat = shared.bootMat;
      helmetMat = shared.bossInfernoMat;
    } else if (bossType === 'frost') {
      uniformMat = shared.cryoUniformMat;
      pantsMat = shared.cryoUniformMat;
      vestMat = shared.bossFrostMat;
      helmetMat = shared.bossFrostMat;
    } else {
      uniformMat = shared.bossWarlordMat;
      pantsMat = shared.runnerUniformMat;
      vestMat = shared.bruteArmorMat;
      helmetMat = shared.enemyBandMat;
    }
  } else if (isRunner) {
    uniformMat = shared.runnerUniformMat;
    pantsMat = shared.runnerUniformMat;
    vestMat = shared.enemyBandMat;
    helmetMat = shared.enemyBandMat;
    bootMat = shared.bootMat;
    headgear = 'headband';
    rolledSleeves = true;
  } else if (isShield) {
    uniformMat = shared.runnerUniformMat;
    pantsMat = shared.runnerUniformMat;
    vestMat = shared.shieldArmorMat;
    helmetMat = shared.shieldArmorMat;
    bootMat = shared.bootMat;
    rolledSleeves = false;
    headgear = 'helmet';
  } else if (isGunner) {
    uniformMat = shared.gunnerUniformMat;
    pantsMat = shared.enemyUniformMat;
    vestMat = shared.enemyVestMat;
    helmetMat = shared.enemyBandMat;
    bootMat = shared.bootMat;
    headgear = 'beret';
    rolledSleeves = true;
  } else if (isBomber) {
    uniformMat = shared.runnerUniformMat;
    pantsMat = shared.enemyUniformMat;
    vestMat = shared.bomberVestMat;
    helmetMat = shared.enemyHelmetMat;
    bootMat = shared.bootMat;
    headgear = 'headband';
    rolledSleeves = true;
  } else if (isCryo) {
    uniformMat = shared.cryoUniformMat;
    pantsMat = shared.cryoUniformMat;
    vestMat = shared.shieldArmorMat;
    helmetMat = shared.cryoUniformMat;
    bootMat = shared.bootMat;
    rolledSleeves = false;
    headgear = 'helmet';
  } else if (isSniper) {
    uniformMat = shared.sniperUniformMat;
    pantsMat = shared.sniperUniformMat;
    vestMat = shared.enemyVestMat;
    helmetMat = shared.sniperUniformMat;
    bootMat = shared.bootMat;
    headgear = 'boonie';
    rolledSleeves = true;
  } else if (isBrute) {
    uniformMat = shared.bruteArmorMat;
    pantsMat = shared.runnerUniformMat;
    vestMat = shared.shieldArmorMat;
    helmetMat = shared.bruteArmorMat;
    bootMat = shared.bootMat;
    headgear = 'helmet';
    rolledSleeves = true;
  } else {
    // Hostile Mercenary Rifleman (human!)
    uniformMat = shared.enemyUniformMat;
    pantsMat = shared.runnerUniformMat;
    vestMat = shared.enemyVestMat;
    helmetMat = shared.enemyHelmetMat;
    bootMat = shared.bootMat;
    headgear = Math.random() < 0.45 ? 'headband' : 'helmet';
    rolledSleeves = true;
  }

  // Pelvis & Tactical Belt (height ~0.92m)
  const pelvis = new THREE.Mesh(shared.pelvisGeo, pantsMat);
  pelvis.position.y = 0.92;
  pelvis.castShadow = true;
  bodyRoot.add(pelvis);

  const belt = new THREE.Mesh(shared.beltGeo, shared.bootMat);
  belt.position.y = 0.98;
  bodyRoot.add(belt);

  // Upper Torso & Fabric Plate Carrier Vest (height ~1.22m)
  const torso = new THREE.Mesh(shared.chestGeo, uniformMat);
  torso.position.y = 1.22;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyRoot.add(torso);

  const collar = new THREE.Mesh(shared.collarGeo, uniformMat);
  collar.position.y = 1.43;
  bodyRoot.add(collar);

  const plateCarrier = new THREE.Mesh(shared.plateCarrierGeo, vestMat);
  plateCarrier.position.set(0, 1.23, 0);
  plateCarrier.castShadow = true;
  bodyRoot.add(plateCarrier);

  // Front magazine pouches on plate carrier
  for (const mx of [-0.095, 0, 0.095]) {
    const pouch = new THREE.Mesh(shared.magPouchGeo, shared.bootMat);
    pouch.position.set(mx, 1.15, -0.135);
    bodyRoot.add(pouch);
  }

  // Team readability gear (natural military kit, not neon cyborg parts!)
  if (isPlayer) {
    const pack = new THREE.Mesh(shared.backpackGeo, shared.playerVestMat);
    pack.position.set(0, 1.24, 0.17);
    pack.castShadow = true;
    bodyRoot.add(pack);

    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.048, 0.02), shared.playerPatchMat);
    patch.position.set(0, 1.32, 0.245);
    bodyRoot.add(patch);

    const ant = new THREE.Mesh(shared.antennaGeo, shared.gunSteelMat);
    ant.position.set(-0.1, 1.56, 0.17);
    bodyRoot.add(ant);
  } else if (isCryo) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.38, 10), shared.cryoGlowMat);
    tank.position.set(0, 1.26, 0.18);
    bodyRoot.add(tank);
  } else if (isGunner) {
    const bandolier = new THREE.Mesh(shared.bandolierGeo, shared.goldMat);
    bandolier.position.set(0, 1.24, 0);
    bandolier.rotation.z = 0.55;
    bodyRoot.add(bandolier);
  } else if (isBoss && bossType === 'mech') {
    for (const sx of [-0.32, 0.32]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.28), shared.bossWarlordMat);
      pod.position.set(sx, 1.56, 0.04);
      bodyRoot.add(pod);
    }
  } else if (isBoss && bossType === 'inferno') {
    for (const sx of [-0.11, 0.11]) {
      const ftank = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.42, 10), shared.bombGlowMat);
      ftank.position.set(sx, 1.28, 0.2);
      bodyRoot.add(ftank);
    }
  } else {
    // Crimson mercenary chest/back strap so hostile troops pop unmistakably against asphalt
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.325, 0.072, 0.255), shared.enemyBandMat);
    band.position.set(0, 1.32, 0);
    bodyRoot.add(band);
  }

  // Exposed Human Neck & Anatomically Sculpted Human Head with Painted Realistic Face!
  const neck = new THREE.Mesh(shared.neckGeo, skinMat);
  neck.position.y = 1.48;
  bodyRoot.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.62;
  bodyRoot.add(headGroup);

  // Rotate head +PI/2 on Y so u=0.5 (painted human face) looks straight along -Z!
  const head = new THREE.Mesh(shared.headGeo, faceMat);
  head.rotation.y = Math.PI / 2;
  head.castShadow = true;
  headGroup.add(head);

  // Subtle 3D sculpted nose & ears for crisp realistic human silhouette from every angle
  const nose = new THREE.Mesh(shared.noseGeo, skinMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, -0.01, -0.118);
  headGroup.add(nose);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(shared.earGeo, skinMat);
    ear.scale.set(0.48, 1.15, 0.72);
    ear.position.set(side * 0.105, -0.005, 0.0);
    headGroup.add(ear);
  }

  // Open-face military headgear (NEVER covers the human face!)
  let helmet = null;
  if (headgear === 'helmet') {
    helmet = new THREE.Mesh(shared.tacHelmetGeo, helmetMat);
    helmet.position.set(0, 0.025, 0.008);
    helmet.scale.set(0.95, 1.0, 1.04);
    helmet.castShadow = true;
    headGroup.add(helmet);

    const rim = new THREE.Mesh(shared.helmetRimGeo, helmetMat);
    rim.rotation.x = Math.PI / 2 + 0.08;
    rim.position.set(0, 0.032, 0.01);
    headGroup.add(rim);

    // Side tactical comms ear-cups & chinstrap
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(shared.earCupGeo, shared.gloveMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(side * 0.118, 0.002, 0.005);
      headGroup.add(cup);
    }
    const strap = new THREE.Mesh(shared.chinStrapGeo, shared.bootMat);
    strap.rotation.z = Math.PI;
    strap.position.set(0, -0.03, -0.015);
    headGroup.add(strap);

    if (isPlayer) {
      const strobe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.02), shared.playerPatchMat);
      strobe.position.set(0, 0.075, 0.132);
      headGroup.add(strobe);
    }
  } else if (headgear === 'beret') {
    helmet = new THREE.Mesh(shared.beretGeo, helmetMat);
    helmet.position.set(0.015, 0.1, 0.0);
    helmet.rotation.z = -0.22;
    helmet.castShadow = true;
    headGroup.add(helmet);
  } else if (headgear === 'boonie') {
    helmet = new THREE.Mesh(shared.beretGeo, helmetMat);
    helmet.position.set(0, 0.095, 0);
    helmet.castShadow = true;
    headGroup.add(helmet);
    const brim = new THREE.Mesh(shared.boonieBrimGeo, helmetMat);
    brim.position.set(0, 0.068, 0);
    brim.castShadow = true;
    headGroup.add(brim);
  } else {
    // Tactical crimson headband + natural short 3D hair crown (completely human!)
    const hairCrown = new THREE.Mesh(shared.tacHelmetGeo, hairMat);
    hairCrown.position.set(0, 0.015, 0.005);
    hairCrown.scale.set(0.88, 0.96, 0.96);
    headGroup.add(hairCrown);

    helmet = new THREE.Mesh(shared.headbandGeo, shared.enemyBandMat);
    helmet.position.set(0, 0.048, 0);
    headGroup.add(helmet);
  }

  // Articulated 2-Segment Legs (Hip -> Thigh -> Knee -> Shin -> Lace-up Combat Boot)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.1, 0.86, 0);
  bodyRoot.add(leftLegPivot);

  const leftThigh = new THREE.Mesh(shared.thighGeo, pantsMat);
  leftThigh.position.y = -0.2;
  leftThigh.castShadow = true;
  leftLegPivot.add(leftThigh);

  const leftKneePivot = new THREE.Group();
  leftKneePivot.position.set(0, -0.41, 0);
  leftLegPivot.add(leftKneePivot);

  const leftKneePad = new THREE.Mesh(shared.kneePadGeo, shared.bootMat);
  leftKneePad.position.set(0, 0, -0.052);
  leftKneePivot.add(leftKneePad);

  const leftShin = new THREE.Mesh(shared.shinGeo, pantsMat);
  leftShin.position.y = -0.2;
  leftShin.castShadow = true;
  leftKneePivot.add(leftShin);

  const leftBoot = new THREE.Mesh(shared.bootGeo, bootMat);
  leftBoot.position.set(0, -0.39, -0.045);
  leftBoot.castShadow = true;
  leftKneePivot.add(leftBoot);
  const leftSole = new THREE.Mesh(shared.bootSoleGeo, shared.bootMat);
  leftSole.position.set(0, -0.445, -0.045);
  leftKneePivot.add(leftSole);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.1, 0.86, 0);
  bodyRoot.add(rightLegPivot);

  const rightThigh = new THREE.Mesh(shared.thighGeo, pantsMat);
  rightThigh.position.y = -0.2;
  rightThigh.castShadow = true;
  rightLegPivot.add(rightThigh);

  const rightKneePivot = new THREE.Group();
  rightKneePivot.position.set(0, -0.41, 0);
  rightLegPivot.add(rightKneePivot);

  const rightKneePad = new THREE.Mesh(shared.kneePadGeo, shared.bootMat);
  rightKneePad.position.set(0, 0, -0.052);
  rightKneePivot.add(rightKneePad);

  const rightShin = new THREE.Mesh(shared.shinGeo, pantsMat);
  rightShin.position.y = -0.2;
  rightShin.castShadow = true;
  rightKneePivot.add(rightShin);

  const rightBoot = new THREE.Mesh(shared.bootGeo, bootMat);
  rightBoot.position.set(0, -0.39, -0.045);
  rightBoot.castShadow = true;
  rightKneePivot.add(rightBoot);
  const rightSole = new THREE.Mesh(shared.bootSoleGeo, shared.bootMat);
  rightSole.position.set(0, -0.445, -0.045);
  rightKneePivot.add(rightSole);

  // Articulated 2-Segment Human Arms (Rolled sleeves show real human skin forearms & hands!)
  const forearmMat = rolledSleeves ? skinMat : uniformMat;
  const handMat = rolledSleeves ? skinMat : shared.gloveMat;

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.225, 1.37, 0);
  bodyRoot.add(leftArmPivot);

  if (isBoss || isBrute || isShield) {
    const padL = new THREE.Mesh(shared.shoulderPadGeo, vestMat);
    leftArmPivot.add(padL);
  }
  const leftUpperArm = new THREE.Mesh(shared.upperArmGeo, uniformMat);
  leftUpperArm.position.y = -0.14;
  leftUpperArm.castShadow = true;
  leftArmPivot.add(leftUpperArm);

  const leftElbow = new THREE.Group();
  leftElbow.position.set(0, -0.28, 0);
  leftArmPivot.add(leftElbow);

  const leftForearm = new THREE.Mesh(shared.forearmGeo, forearmMat);
  leftForearm.position.y = -0.13;
  leftForearm.castShadow = true;
  leftElbow.add(leftForearm);

  const leftHand = new THREE.Mesh(shared.handGeo, handMat);
  leftHand.position.y = -0.255;
  leftElbow.add(leftHand);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.225, 1.37, 0);
  bodyRoot.add(rightArmPivot);

  if (isBoss || isBrute || isShield) {
    const padR = new THREE.Mesh(shared.shoulderPadGeo, vestMat);
    rightArmPivot.add(padR);
  }
  const rightUpperArm = new THREE.Mesh(shared.upperArmGeo, uniformMat);
  rightUpperArm.position.y = -0.14;
  rightUpperArm.castShadow = true;
  rightArmPivot.add(rightUpperArm);

  const rightElbow = new THREE.Group();
  rightElbow.position.set(0, -0.28, 0);
  rightArmPivot.add(rightElbow);

  const rightForearm = new THREE.Mesh(shared.forearmGeo, forearmMat);
  rightForearm.position.y = -0.13;
  rightForearm.castShadow = true;
  rightElbow.add(rightForearm);

  const rightHand = new THREE.Mesh(shared.handGeo, handMat);
  rightHand.position.y = -0.255;
  rightElbow.add(rightHand);

  let weaponHolder = null;
  let weaponMesh = null;
  let bombMesh = null;
  let laserBeam = null;

  if (isPlayer) {
    // Realistic two-handed combat rifle aim stance!
    rightArmPivot.rotation.set(0.76, 0, -0.14);
    rightElbow.rotation.set(0.65, 0, 0);
    leftArmPivot.rotation.set(0.88, 0.35, 0.16);
    leftElbow.rotation.set(0.55, 0, 0);

    weaponHolder = new THREE.Group();
    weaponHolder.position.set(0.11, 1.24, -0.28);
    bodyRoot.add(weaponHolder);
    weaponMesh = createWeaponMesh(weaponId);
    weaponHolder.add(weaponMesh);
  } else {
    // Enemies charge toward player (+Z)
    bodyRoot.rotation.y = Math.PI;

    if (isShield) {
      const shieldGroup = new THREE.Group();
      shieldGroup.position.set(0, 1.02, -0.38);
      const plate = new THREE.Mesh(shared.shieldGeo, shared.shieldPlateMat);
      plate.castShadow = true;
      shieldGroup.add(plate);

      const viewport = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.095), shared.shieldGlassMat);
      viewport.position.y = 0.36;
      shieldGroup.add(viewport);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.73, 0.1, 0.09), shared.enemyBandMat);
      stripe.position.y = -0.22;
      shieldGroup.add(stripe);
      bodyRoot.add(shieldGroup);
    } else if (isGunner || isCryo || variant === 'normal' || isSniper) {
      rightArmPivot.rotation.set(0.74, 0, -0.12);
      rightElbow.rotation.set(0.6, 0, 0);
      leftArmPivot.rotation.set(0.82, 0.3, 0.15);
      leftElbow.rotation.set(0.5, 0, 0);

      weaponHolder = new THREE.Group();
      weaponHolder.position.set(0.11, 1.24, -0.28);
      bodyRoot.add(weaponHolder);
      weaponMesh = createWeaponMesh(
        isSniper ? 'sniper' : isCryo ? 'cryo_cannon' : isGunner ? 'enemy_blaster' : 'rifle'
      );
      weaponHolder.add(weaponMesh);
    } else if (isBomber) {
      leftArmPivot.rotation.x = 2.4;
      rightArmPivot.rotation.x = 2.4;
      const bombGroup = new THREE.Group();
      bombGroup.position.set(0, 1.98, 0);
      const c4 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.26), shared.gunPolymerMat);
      c4.castShadow = true;
      bombGroup.add(c4);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), shared.bombGlowMat);
      led.position.set(0, 0.15, -0.05);
      bombGroup.add(led);
      bodyRoot.add(bombGroup);
      bombMesh = bombGroup;
    }

    // Glowing red 3D Laser Sight Beam for Enemy Snipers (projects along +Z in world space!)
    if (isSniper) {
      const beamLen = 58;
      const beamGeo = new THREE.CylinderGeometry(0.032, 0.032, beamLen, 8);
      beamGeo.rotateX(Math.PI / 2);
      beamGeo.translate(0, 0, beamLen / 2);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xff1e38,
        transparent: true,
        opacity: 0.72
      });
      laserBeam = new THREE.Mesh(beamGeo, beamMat);
      laserBeam.position.set(-0.14, 1.28, 1.1);
      laserBeam.visible = false;
      root.add(laserBeam);
    }

    if (isBoss) {
      if (bossType === 'warlord') {
        const hammer = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.15, 8), shared.gunSteelMat);
        shaft.position.set(0, -0.45, -0.25);
        shaft.rotation.x = 0.7;
        hammer.add(shaft);
        const headH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.26), shared.gunMetalMat);
        headH.position.set(0, -0.82, -0.6);
        hammer.add(headH);
        rightArmPivot.add(hammer);
      } else if (bossType === 'cyber') {
        weaponHolder = new THREE.Group();
        weaponHolder.position.set(0.2, 1.24, -0.34);
        bodyRoot.add(weaponHolder);
        weaponMesh = createWeaponMesh('minigun');
        weaponHolder.add(weaponMesh);
        rightArmPivot.rotation.set(0.75, 0, -0.1);
      } else if (bossType === 'frost') {
        const lance = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.28, 6), shared.cryoGlowMat);
        lance.position.set(0, -0.35, -0.45);
        lance.rotation.x = -Math.PI * 0.45;
        rightArmPivot.rotation.x = 0.9;
        rightArmPivot.add(lance);
      }
    }
  }

  // Realistic Human Scale Multipliers
  if (isBoss) {
    bodyRoot.scale.setScalar(2.25);
  } else if (isBrute) {
    bodyRoot.scale.setScalar(1.3);
  } else if (isShield) {
    bodyRoot.scale.setScalar(1.1);
  } else if (isRunner) {
    bodyRoot.scale.setScalar(0.95);
  } else {
    bodyRoot.scale.setScalar(1.04);
  }

  let hpBar = null;
  if (isBoss || isBrute || isShield || isCryo || isSniper) {
    hpBar = createHealthBarMesh(isBoss ? 3.4 : 1.28, isBoss ? 0.32 : 0.16);
    hpBar.position.y = isBoss ? 4.65 : isBrute ? 2.65 : 2.3;
    root.add(hpBar);
  }

  root.userData = {
    isElite: elite,
    bodyRoot,
    headGroup,
    leftLegPivot,
    rightLegPivot,
    leftKneePivot,
    rightKneePivot,
    leftArmPivot,
    rightArmPivot,
    weaponHolder,
    weaponMesh,
    bombMesh,
    laserBeam,
    hpBar,
    helmet: helmet || head,
    torso: plateCarrier,
    origHelmetMat: helmet ? helmet.material : faceMat,
    origTunicMat: vestMat
  };

  return root;
}

export function swapSoldierWeapon(soldierMesh, weaponId) {
  const { weaponHolder, weaponMesh } = soldierMesh.userData;
  if (!weaponHolder) return;
  if (weaponMesh) weaponHolder.remove(weaponMesh);
  const next = createWeaponMesh(weaponId);
  weaponHolder.add(next);
  soldierMesh.userData.weaponMesh = next;
}

export function setSoldierHitFlash(soldierMesh, flashing) {
  const { helmet, torso, origHelmetMat, origTunicMat } = soldierMesh.userData;
  if (!helmet || !torso) return;
  helmet.material = flashing ? shared.hitFlashMat : origHelmetMat;
  torso.material = flashing ? shared.hitFlashMat : origTunicMat;
}

export function createHealthBarMesh(width = 1.6, height = 0.2) {
  const group = new THREE.Group();

  const bgGeo = new THREE.PlaneGeometry(width + 0.1, height + 0.1);
  const bgMat = new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide });
  const bg = new THREE.Mesh(bgGeo, bgMat);
  group.add(bg);

  const fillGeo = new THREE.PlaneGeometry(width, height);
  fillGeo.translate(width / 2, 0, 0);
  const fillMat = new THREE.MeshBasicMaterial({ color: 0xdc2626, side: THREE.DoubleSide });
  const fill = new THREE.Mesh(fillGeo, fillMat);
  fill.position.set(-width / 2, 0, 0.01);
  group.add(fill);

  group.userData.fill = fill;
  group.userData.width = width;
  return group;
}

export function updateHealthBar(hpBar, ratio) {
  if (!hpBar || !hpBar.userData.fill) return;
  const clamped = Math.max(0.001, Math.min(1, ratio));
  hpBar.userData.fill.scale.x = clamped;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Gritty industrial steel circular Sawblade sliding along a recessed steel highway channel.
 */
export function createSawbladeObstacleMesh(trackWidth = 11.4) {
  const group = new THREE.Group();

  const slot = new THREE.Mesh(
    new THREE.BoxGeometry(trackWidth - 0.8, 0.07, 0.42),
    shared.gunMetalMat
  );
  slot.position.y = 0.025;
  group.add(slot);

  const railLine = new THREE.Mesh(
    new THREE.BoxGeometry(trackWidth - 1.1, 0.09, 0.12),
    shared.bootMat
  );
  railLine.position.y = 0.035;
  group.add(railLine);

  const bladeGroup = new THREE.Group();
  bladeGroup.position.y = 0.65;
  group.add(bladeGroup);

  const steelDiscMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.28,
    metalness: 0.88
  });
  const bloodEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.35,
    metalness: 0.55
  });

  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.12, 24), steelDiscMat);
  disc.rotation.x = Math.PI / 2;
  disc.castShadow = true;
  bladeGroup.add(disc);

  const toothGeo = new THREE.ConeGeometry(0.18, 0.4, 4);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const tooth = new THREE.Mesh(toothGeo, i % 3 === 0 ? bloodEdgeMat : steelDiscMat);
    tooth.position.set(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0);
    tooth.rotation.z = a - Math.PI / 2 + 0.28;
    tooth.castShadow = true;
    bladeGroup.add(tooth);
  }

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 14), shared.visorAmberMat);
  hub.rotation.x = Math.PI / 2;
  bladeGroup.add(hub);

  group.userData = { bladeGroup };
  return group;
}

/**
 * Gritty military concrete & hazard-striped steel roadblock barricade (jumpable!).
 */
export function createJumpHurdleMesh(width = 7.6) {
  const group = new THREE.Group();

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#18181b';
  for (let x = -128; x < 640; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 30, 0);
    ctx.lineTo(x + 94, 128);
    ctx.lineTo(x + 64, 128);
    ctx.closePath();
    ctx.fill();
  }
  ctx.font = '900 54px "Fredoka", "Nunito", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#09090b';
  ctx.strokeText('▲ JUMP ▲', 256, 66);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('▲ JUMP ▲', 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const baseBlock = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.94, 0.56),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, metalness: 0.18 })
  );
  baseBlock.position.y = 0.48;
  baseBlock.castShadow = true;
  baseBlock.receiveShadow = true;
  group.add(baseBlock);

  for (const sx of [-width / 2 - 0.12, width / 2 + 0.12]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.18, 0.6), shared.gunMetalMat);
    post.position.set(sx, 0.59, 0);
    post.castShadow = true;
    group.add(post);

    const light = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), shared.visorAmberMat);
    light.position.set(sx, 1.25, 0);
    group.add(light);
  }

  group.userData = { disposeTexture: () => tex.dispose() };
  return group;
}

/**
 * Gritty rotating steel spiked crusher pillar (must steer around!).
 */
export function createSpikePillarMesh() {
  const group = new THREE.Group();

  const spinner = new THREE.Group();
  group.add(spinner);

  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, 2.75, 16), shared.gunMetalMat);
  col.position.y = 1.38;
  col.castShadow = true;
  spinner.add(col);

  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.34, 16), shared.tankAccentMat);
  stripe.position.y = 1.38;
  spinner.add(stripe);

  const spikeGeo = new THREE.ConeGeometry(0.15, 0.52, 6);
  for (const y of [0.72, 1.98]) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(spikeGeo, shared.gunSteelMat);
      spike.position.set(Math.cos(a) * 0.94, y, Math.sin(a) * 0.94);
      spike.rotation.z = -Math.PI / 2;
      spike.rotation.y = -a;
      spike.castShadow = true;
      spinner.add(spike);
    }
  }

  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 0.24, 16), shared.concreteMat);
  base.position.y = 0.12;
  group.add(base);

  group.userData = { spinner };
  return group;
}

export function createShockwaveRingMesh(colorHex = 0xff3b3b) {
  const geo = new THREE.TorusGeometry(1.0, 0.18, 10, 32);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.92
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.y = 0.24;
  return mesh;
}

/**
 * Tactical translucent holographic glass panel texture for math gates.
 */
function createGatePanelTexture(answerText, rewardBadge, theme = 'neutral') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  if (theme === 'correct') {
    grad.addColorStop(0, 'rgba(16, 185, 129, 0.82)');
    grad.addColorStop(1, 'rgba(5, 150, 105, 0.72)');
  } else if (theme === 'wrong') {
    grad.addColorStop(0, 'rgba(220, 38, 38, 0.85)');
    grad.addColorStop(1, 'rgba(153, 27, 27, 0.76)');
  } else {
    grad.addColorStop(0, 'rgba(14, 165, 233, 0.65)');
    grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.52)');
    grad.addColorStop(1, 'rgba(2, 132, 199, 0.68)');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let y = 0; y < canvas.height; y += 12) {
    ctx.fillRect(0, y, canvas.width, 3);
  }

  ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, canvas.width - 14, canvas.height - 14);

  ctx.font = '900 184px "Fredoka", "Nunito", "Arial Rounded MT Bold", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 24;
  ctx.strokeStyle =
    theme === 'correct' ? '#064e3b' : theme === 'wrong' ? '#450a0a' : '#0c2340';
  ctx.strokeText(String(answerText), canvas.width / 2, canvas.height * 0.44);

  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(answerText), canvas.width / 2, canvas.height * 0.44);

  if (rewardBadge) {
    const pillW = 390;
    const pillH = 66;
    const px = (canvas.width - pillW) / 2;
    const py = canvas.height - pillH - 22;
    ctx.fillStyle = 'rgba(10, 18, 34, 0.72)';
    roundRect(ctx, px, py, pillW, pillH, 16);
    ctx.fill();

    ctx.font = '800 34px "Fredoka", "Nunito", Arial, sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(rewardBadge, canvas.width / 2, py + pillH / 2 + 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createOverheadEquationTexture(expression, rewardLabel, isWeapon) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 250;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0f172a';
  roundRect(ctx, 16, 14, canvas.width - 32, canvas.height - 28, 26);
  ctx.fill();

  ctx.lineWidth = 14;
  ctx.strokeStyle = isWeapon ? '#f59e0b' : '#38bdf8';
  roundRect(ctx, 16, 14, canvas.width - 32, canvas.height - 28, 26);
  ctx.stroke();

  ctx.fillStyle = isWeapon ? '#f59e0b' : '#0284c7';
  roundRect(ctx, 250, 26, 524, 48, 14);
  ctx.fill();

  ctx.font = '900 30px "Fredoka", "Nunito", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`REWARD: ${rewardLabel}`, canvas.width / 2, 51);

  ctx.font = '900 128px "Fredoka", "Nunito", "Arial Rounded MT Bold", Arial, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#020617';
  ctx.strokeText(expression, canvas.width / 2, 162);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(expression, canvas.width / 2, 162);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const gantryPillarGeo = new THREE.BoxGeometry(0.36, 3.6, 0.36);

/**
 * Clean, sleek sightline-friendly Math Gate (2-Lane OR 3-Lane Triple-Choice!)
 */
export function createMathGateMesh(problem, reward, trackWidth = 11.4) {
  const group = new THREE.Group();
  const halfTrack = trackWidth / 2;
  const lanes = problem.lanes === 3 ? 3 : 2;
  const panelHeight = 3.1;

  const pillarXs =
    lanes === 3
      ? [-halfTrack + 0.2, -trackWidth / 6, trackWidth / 6, halfTrack - 0.2]
      : [-halfTrack + 0.22, 0, halfTrack - 0.22];

  for (const px of pillarXs) {
    const pillar = new THREE.Mesh(gantryPillarGeo, shared.gunMetalMat);
    pillar.position.set(px, 1.8, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.4), shared.gunAccentCyanMat);
    beacon.position.set(px, 3.65, 0);
    group.add(beacon);
  }

  const panelWidth = lanes === 3 ? trackWidth / 3 - 0.48 : halfTrack - 0.5;
  const panelGeo = new THREE.BoxGeometry(panelWidth, panelHeight, 0.1);

  const makePanel = (val, posX) => {
    const tex = createGatePanelTexture(val, reward.shortBadge, 'neutral');
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      opacity: 0.78,
      roughness: 0.2,
      metalness: 0.1,
      emissive: 0x0284c7,
      emissiveIntensity: 0.25
    });
    const mesh = new THREE.Mesh(panelGeo, mat);
    mesh.position.set(posX, 1.65, 0);
    group.add(mesh);
    return mesh;
  };

  let leftPanel, centerPanel = null, rightPanel;
  if (lanes === 3) {
    leftPanel = makePanel(problem.leftValue, -trackWidth / 3);
    centerPanel = makePanel(problem.centerValue, 0);
    rightPanel = makePanel(problem.rightValue, trackWidth / 3);
  } else {
    leftPanel = makePanel(problem.leftValue, -halfTrack / 2);
    rightPanel = makePanel(problem.rightValue, halfTrack / 2);
  }

  const isWeapon = reward.type === 'weapon' || reward.type === 'overcharge';
  const headerTex = createOverheadEquationTexture(problem.expression, reward.label, isWeapon);
  const header = new THREE.Mesh(
    new THREE.BoxGeometry(trackWidth * 0.86, 2.05, 0.28),
    new THREE.MeshStandardMaterial({
      map: headerTex,
      roughness: 0.35,
      metalness: 0.2,
      emissive: isWeapon ? 0x78350f : 0x0c4a6e,
      emissiveIntensity: 0.25
    })
  );
  header.position.set(0, 4.75, 0);
  header.castShadow = true;
  group.add(header);

  const panelsBySide = { left: leftPanel, center: centerPanel, right: rightPanel };
  const valsBySide = { left: problem.leftValue, center: problem.centerValue, right: problem.rightValue };

  group.userData = {
    lanes,
    leftPanel,
    centerPanel,
    rightPanel,
    panelsBySide,
    header,
    headerBaseY: 4.75,
    problem,
    reward,
    setPanelOutcome(side, isCorrect) {
      const targetPanel = panelsBySide[side];
      if (!targetPanel) return;
      const newTex = createGatePanelTexture(
        valsBySide[side],
        isCorrect ? reward.shortBadge : 'PENALTY!',
        isCorrect ? 'correct' : 'wrong'
      );
      if (targetPanel.material.map) targetPanel.material.map.dispose();
      targetPanel.material.map = newTex;
      targetPanel.material.emissive.setHex(isCorrect ? 0x10b981 : 0xdc2626);
      targetPanel.material.emissiveIntensity = 0.65;
      targetPanel.material.needsUpdate = true;
    },
    disposeTextures() {
      if (leftPanel?.material?.map) leftPanel.material.map.dispose();
      if (centerPanel?.material?.map) centerPanel.material.map.dispose();
      if (rightPanel?.material?.map) rightPanel.material.map.dispose();
      if (header?.material?.map) header.material.map.dispose();
    }
  };

  return group;
}

/**
 * Corrugated Crimson Explosive Fuel Barrel (shoot to detonate nearby enemies in a chain blast!)
 */
export function createFuelBarrelMesh() {
  const group = new THREE.Group();

  const drumMat = new THREE.MeshStandardMaterial({
    color: 0xc81e1e,
    roughness: 0.42,
    metalness: 0.55
  });
  const hoopMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.35,
    metalness: 0.45
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.32, 16), drumMat);
  body.position.y = 0.66;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  for (const ry of [0.28, 0.66, 1.04]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.045, 8, 18), hoopMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = ry;
    group.add(hoop);
  }

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 10), shared.bombGlowMat);
  cap.position.y = 1.36;
  group.add(cap);

  group.userData = { body, origMat: drumMat };
  return group;
}

/**
 * Armored Hostile Supply Convoy Truck for Mid-Run Convoy Raid Events!
 */
export function createConvoyTruckMesh() {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x3b4238,
    roughness: 0.55,
    metalness: 0.5
  });
  const cargoMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    roughness: 0.65,
    metalness: 0.25
  });

  const trailer = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.05, 4.4), cargoMat);
  trailer.position.set(0, 1.55, 0.55);
  trailer.castShadow = true;
  group.add(trailer);

  const lootStripe = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.28, 4.45), shared.goldMat);
  lootStripe.position.set(0, 2.42, 0.55);
  group.add(lootStripe);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), shared.visorAmberMat);
  beacon.position.set(0, 2.75, 0.55);
  group.add(beacon);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.65, 1.9), hullMat);
  cab.position.set(0, 1.35, -2.6);
  cab.castShadow = true;
  group.add(cab);

  for (const tx of [-0.95, 0.95]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.1), shared.visorRedMat);
    tail.position.set(tx, 0.95, 2.78);
    group.add(tail);
  }

  const wheelGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.36, 12);
  for (const wz of [-2.4, 0.2, 1.85]) {
    for (const wx of [-1.28, 1.28]) {
      const w = new THREE.Mesh(wheelGeo, shared.bootMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.5, wz);
      w.castShadow = true;
      group.add(w);
    }
  }

  const hpBar = createHealthBarMesh(3.2, 0.3);
  hpBar.position.set(0, 3.6, 0.5);
  group.add(hpBar);

  group.userData = { trailer, origMat: cargoMat, hpBar };
  return group;
}

/**
 * Blinking crimson Proximity Road Mine dropped by the Convoy Truck (jump over or dodge!)
 */
export function createProximityMineMesh() {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.54, 0.22, 14), shared.gunMetalMat);
  base.position.y = 0.11;
  base.castShadow = true;
  group.add(base);

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), shared.bombGlowMat);
  core.position.y = 0.24;
  group.add(core);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 6, 20), shared.visorRedMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  group.add(ring);

  group.userData = { core, ring };
  return group;
}

/**
 * Multi-biome atmospheric sky dome!
 */
export function createSkyDome() {
  const geo = new THREE.SphereGeometry(330, 28, 18);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x1f4f94) },
      midColor: { value: new THREE.Color(0x6495c9) },
      horizonColor: { value: new THREE.Color(0xdfcbb6) },
      groundColor: { value: new THREE.Color(0x464e58) },
      sunColor: { value: new THREE.Color(0xffe0a6) },
      sunStrength: { value: 0.75 }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 groundColor;
      uniform vec3 sunColor;
      uniform float sunStrength;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        vec3 col = h < 0.0
          ? mix(horizonColor, groundColor, smoothstep(0.0, -0.35, h))
          : mix(horizonColor, midColor, smoothstep(0.0, 0.25, h));
        if (h > 0.0) {
          col = mix(col, topColor, smoothstep(0.22, 0.85, h));
        }
        float sun = pow(max(dot(dir, normalize(vec3(0.4, 0.35, -0.85))), 0.0), 42.0);
        col += sunColor * sun * sunStrength;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(geo, mat);
}

export function applySkyBiome(skyDome, biome = 'urban') {
  const u = skyDome.material.uniforms;
  if (biome === 'night_rain') {
    u.topColor.value.setHex(0x060b18);
    u.midColor.value.setHex(0x111c33);
    u.horizonColor.value.setHex(0x1e2c44);
    u.groundColor.value.setHex(0x090d14);
    u.sunColor.value.setHex(0x93c5fd);
    u.sunStrength.value = 0.25;
  } else if (biome === 'desert') {
    u.topColor.value.setHex(0x3a6494);
    u.midColor.value.setHex(0xc48b63);
    u.horizonColor.value.setHex(0xf0be8a);
    u.groundColor.value.setHex(0x7c5334);
    u.sunColor.value.setHex(0xffd280);
    u.sunStrength.value = 1.05;
  } else if (biome === 'snow') {
    u.topColor.value.setHex(0x476a8c);
    u.midColor.value.setHex(0x9cb4c9);
    u.horizonColor.value.setHex(0xd8e4ee);
    u.groundColor.value.setHex(0x6e7f8f);
    u.sunColor.value.setHex(0xffffff);
    u.sunStrength.value = 0.45;
  } else {
    u.topColor.value.setHex(0x1f4f94);
    u.midColor.value.setHex(0x6495c9);
    u.horizonColor.value.setHex(0xdfcbb6);
    u.groundColor.value.setHex(0x464e58);
    u.sunColor.value.setHex(0xffe0a6);
    u.sunStrength.value = 0.75;
  }
}

/**
 * Abandoned / wrecked roadside car or armored Humvee parked safely outside the barrier!
 */
export function createWreckedVehicleMesh() {
  const group = new THREE.Group();
  const isHumvee = Math.random() < 0.5;
  const bodyMat = new THREE.MeshStandardMaterial({
    color: isHumvee ? 0x4b5340 : [0x52525b, 0x6b2c2c, 0x334155][Math.floor(Math.random() * 3)],
    roughness: 0.72,
    metalness: 0.35
  });

  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(isHumvee ? 2.1 : 1.85, 0.72, isHumvee ? 4.3 : 3.9),
    bodyMat
  );
  chassis.position.y = 0.62;
  chassis.castShadow = true;
  group.add(chassis);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(isHumvee ? 1.95 : 1.65, 0.68, isHumvee ? 2.3 : 1.95),
    bodyMat
  );
  cabin.position.set(0, 1.24, isHumvee ? -0.15 : -0.1);
  cabin.castShadow = true;
  group.add(cabin);

  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(isHumvee ? 1.98 : 1.68, 0.46, isHumvee ? 2.0 : 1.75),
    shared.gogglesDarkMat
  );
  glass.position.set(0, 1.24, -0.12);
  group.add(glass);

  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12);
  for (const [wx, wz] of [
    [-0.95, 1.25],
    [0.95, 1.25],
    [-0.95, -1.25],
    [0.95, -1.25]
  ]) {
    const w = new THREE.Mesh(wheelGeo, shared.bootMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.38, wz);
    group.add(w);
  }

  const hazard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), shared.visorRedMat);
  hazard.position.set(-0.65, 0.68, 1.98);
  group.add(hazard);

  return group;
}

/**
 * Helper: Layered evergreen pine tree, snow-laden spruce, or desert saguaro cactus!
 */
function createBiomeTreeMesh(biome) {
  const group = new THREE.Group();
  if (biome === 'desert') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 3.6, 8), cactusMat);
    stem.position.y = 1.8;
    stem.castShadow = true;
    group.add(stem);
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.4, 7), cactusMat);
    armL.position.set(-0.55, 2.2, 0);
    armL.rotation.z = 0.55;
    group.add(armL);
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.2, 7), cactusMat);
    armR.position.set(0.5, 2.6, 0);
    armR.rotation.z = -0.5;
    group.add(armR);
    return group;
  }

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.2, 8), trunkMat);
  trunk.position.y = 1.1;
  trunk.castShadow = true;
  group.add(trunk);

  const leafMat = biome === 'snow' ? snowPineMat : Math.random() < 0.5 ? pineMat : pineDarkMat;
  const tiers = [
    { y: 2.8, r: 1.9, h: 2.6 },
    { y: 4.3, r: 1.45, h: 2.3 },
    { y: 5.6, r: 0.95, h: 1.9 }
  ];
  for (const t of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 8), leafMat);
    cone.position.y = t.y;
    cone.castShadow = true;
    group.add(cone);
  }
  return group;
}

/**
 * Helper: Detailed multi-tier architectural building with roof parapet, AC units & antennas!
 */
function createDetailedBuildingMesh(isNight, idx) {
  const group = new THREE.Group();
  const mats = isNight ? buildingMatsNight : buildingMatsDay;
  const mat = mats[idx % mats.length];

  const bw = 7.5 + Math.random() * 8.5;
  const bh = 16 + Math.random() * 28;
  const bd = 7.5 + Math.random() * 8.5;

  const main = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
  main.position.y = bh / 2;
  main.receiveShadow = true;
  group.add(main);

  // Concrete roof parapet rim
  const rim = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.5, 0.75, bd + 0.5), shared.concreteMat);
  rim.position.y = bh + 0.35;
  group.add(rim);

  // Stepped upper penthouse / mechanical room + rooftop AC units & antenna
  if (idx % 2 === 0) {
    const pent = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.56, 3.6, bd * 0.56), shared.concreteMat);
    pent.position.set(0, bh + 2.2, 0);
    group.add(pent);
  }
  const ac = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 1.5), shared.gunSteelMat);
  ac.position.set(bw * 0.24, bh + 1.2, bd * 0.2);
  group.add(ac);

  if (idx % 3 === 0) {
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 6.5, 6), shared.gunSteelMat);
    spire.position.set(-bw * 0.2, bh + 3.8, -bd * 0.15);
    group.add(spire);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), shared.visorRedMat);
    beacon.position.set(-bw * 0.2, bh + 7.1, -bd * 0.15);
    group.add(beacon);
  }

  return group;
}

/**
 * Sightline-Clear, Richly Textured Multi-Layer Highway Scenery Prop!
 * ZERO tall poles or overhanging street signs near the road — all structures sit cleanly outside the track
 * with layered near-road details, mid-ground buildings/cliffs, and far horizon silhouettes!
 */
export function createHighwaySceneryProp(side = -1, biome = 'urban', index = 0) {
  const group = new THREE.Group();

  // 1. Low-profile tactical reflector bollard mounted on the outer barrier (y <= 1.2m — NEVER blocks camera!)
  const bollard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.65, 0.22), shared.gunMetalMat);
  bollard.position.set(side * 6.28, 1.12, 0);
  group.add(bollard);

  const reflector = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.16, 0.26),
    biome === 'night_rain' ? shared.visorAmberMat : shared.gunAccentOrangeMat
  );
  reflector.position.set(side * 6.28, 1.38, 0);
  group.add(reflector);

  // Occasional roadside glowing red tactical road flare on shoulder
  if (index % 3 === 1) {
    const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.24, 8), shared.visorRedMat);
    flare.position.set(side * 5.4, 0.12, 3.2);
    group.add(flare);
  }

  // 2. Near-Road Ground Details (safely outside the concrete barrier at |x| = 8.8 .. 14.5)
  if (index % 4 === 0) {
    const wreck = createWreckedVehicleMesh();
    wreck.position.set(side * 9.4, -0.75, -2.0);
    wreck.rotation.y = (Math.random() - 0.5) * 0.5;
    group.add(wreck);
  } else if (index % 4 === 1) {
    // Tactical sandbag bunker + wooden crates on embankment
    for (let r = 0; r < 3; r++) {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 0.55), sandbagMat);
      bag.position.set(side * (9.2 + r * 0.7), -0.58 + (r % 2) * 0.36, (r - 1) * 0.65);
      bag.castShadow = true;
      group.add(bag);
    }
    const tree = createBiomeTreeMesh(biome);
    tree.position.set(side * 12.6, -0.8, 2.5);
    tree.scale.setScalar(0.85 + Math.random() * 0.45);
    group.add(tree);
  } else {
    // Roadside foliage / rock boulder cluster
    const tree1 = createBiomeTreeMesh(biome);
    tree1.position.set(side * (10.2 + Math.random() * 3.5), -0.8, -1.8);
    tree1.scale.setScalar(0.9 + Math.random() * 0.55);
    group.add(tree1);

    if (index % 2 === 0) {
      const boulderMat = biome === 'desert' ? desertCliffMat : snowPeakMat;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35 + Math.random() * 0.8, 0), boulderMat);
      rock.position.set(side * (9.0 + Math.random() * 2.4), -0.25, 3.2);
      rock.scale.set(1.2, 0.65, 1.0);
      group.add(rock);
    }
  }

  // 3. Mid-Ground Monumental Textured Architecture / Canyon Mesas / Alpine Peaks (|x| = 19 .. 36)
  if (biome === 'desert') {
    const h = 15 + Math.random() * 22;
    const radTop = 4.2 + Math.random() * 4.5;
    const radBot = radTop + 5.5 + Math.random() * 4;
    const mesa = new THREE.Mesh(new THREE.CylinderGeometry(radTop, radBot, h, 7), desertCliffMat);
    mesa.position.set(side * (23 + Math.random() * 14), h / 2 - 2.0, (Math.random() - 0.5) * 6);
    mesa.rotation.y = Math.random() * Math.PI;
    group.add(mesa);

    // Far stratified desert ridge
    const farH = 26 + Math.random() * 24;
    const farMesa = new THREE.Mesh(new THREE.CylinderGeometry(7, 16, farH, 6), desertCliffMat);
    farMesa.position.set(side * (52 + Math.random() * 22), farH / 2 - 3.0, (Math.random() - 0.5) * 10);
    group.add(farMesa);
  } else if (biome === 'snow') {
    const h = 22 + Math.random() * 26;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(11 + Math.random() * 7, h, 6), snowPeakMat);
    peak.position.set(side * (24 + Math.random() * 14), h / 2 - 2.2, (Math.random() - 0.5) * 6);
    peak.rotation.y = Math.random() * Math.PI;
    group.add(peak);

    // Secondary alpine ridge behind
    const farH = 34 + Math.random() * 28;
    const farPeak = new THREE.Mesh(new THREE.ConeGeometry(16 + Math.random() * 8, farH, 5), snowPeakMat);
    farPeak.position.set(side * (56 + Math.random() * 20), farH / 2 - 3.5, (Math.random() - 0.5) * 10);
    group.add(farPeak);
  } else {
    const isNight = biome === 'night_rain';
    const midBldg = createDetailedBuildingMesh(isNight, index);
    midBldg.position.set(side * (21 + Math.random() * 11), -1.0, (Math.random() - 0.5) * 5);
    group.add(midBldg);

    // Far towering skyline skyscraper for true urban city depth!
    const farBldg = createDetailedBuildingMesh(isNight, index + 2);
    farBldg.scale.set(1.25, 1.45, 1.25);
    farBldg.position.set(side * (44 + Math.random() * 22), -1.5, (Math.random() - 0.5) * 8);
    group.add(farBldg);
  }

  return group;
}

/**
 * Destructible 3D Gift / Present Upgrade Box!
 * Shoot and destroy it before passing to unwrap a squad or weapon upgrade!
 */
export function createPresentBoxMesh(rewardLabel = 'WEAPON UP', wrapHex = '#dc2626') {
  const group = new THREE.Group();
  const giftRoot = new THREE.Group();
  group.add(giftRoot);

  // Festive wrapped gift texture with golden ribbon cross + crisp upgrade badge
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = wrapHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle diagonal shimmer stripes on wrapping paper
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  for (let x = -256; x < 512; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 14, 0);
    ctx.lineTo(x + 142, 256);
    ctx.lineTo(x + 128, 256);
    ctx.closePath();
    ctx.fill();
  }

  // Vertical & horizontal golden satin ribbon bands
  ctx.fillStyle = '#facc15';
  ctx.fillRect(108, 0, 40, 256);
  ctx.fillRect(0, 108, 256, 40);
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 4;
  ctx.strokeRect(108, 0, 40, 256);
  ctx.strokeRect(0, 108, 256, 40);

  // High-contrast upgrade label tag centered on the front face
  ctx.fillStyle = '#0f172a';
  roundRect(ctx, 18, 92, 220, 72, 16);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 6;
  roundRect(ctx, 18, 92, 220, 72, 16);
  ctx.stroke();

  ctx.font = '900 32px "Fredoka", "Nunito", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(rewardLabel, 128, 129);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const boxMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.36,
    metalness: 0.14
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.45
  });

  // Main gift box body
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.32, 1.58), boxMat);
  box.position.y = 0.68;
  box.castShadow = true;
  box.receiveShadow = true;
  giftRoot.add(box);

  // Distinct slightly wider 3D gift lid on top
  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(1.72, 0.28, 1.72),
    new THREE.MeshStandardMaterial({ color: wrapHex, roughness: 0.35, metalness: 0.12 })
  );
  lid.position.y = 1.42;
  lid.castShadow = true;
  giftRoot.add(lid);

  // Raised golden ribbon bands crossing over the lid
  const lidRibX = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.31, 0.28), ribbonMat);
  lidRibX.position.y = 1.42;
  giftRoot.add(lidRibX);
  const lidRibZ = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.31, 1.76), ribbonMat);
  lidRibZ.position.y = 1.42;
  giftRoot.add(lidRibZ);

  // 3D Ribbon Bow Loops + Center Knot on top of the present!
  const bowGeo = new THREE.TorusGeometry(0.26, 0.08, 8, 16);
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * Math.PI * 2 + Math.PI / 4;
    const loop = new THREE.Mesh(bowGeo, ribbonMat);
    loop.position.set(Math.cos(a) * 0.22, 1.72, Math.sin(a) * 0.22);
    loop.rotation.y = -a;
    loop.rotation.x = 0.45;
    loop.castShadow = true;
    giftRoot.add(loop);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), ribbonMat);
  knot.position.y = 1.66;
  giftRoot.add(knot);

  const hpBar = createHealthBarMesh(1.6, 0.18);
  hpBar.position.y = 2.25;
  group.add(hpBar);

  group.userData = {
    giftRoot,
    box,
    hpBar,
    origMat: boxMat,
    disposeTexture: () => tex.dispose()
  };
  return group;
}

/**
 * Twin-Afterburner Fighter Jet for the Tactical Air Support Ability!
 */
export function createFighterJetMesh() {
  const group = new THREE.Group();

  const fuselage = new THREE.Mesh(new THREE.ConeGeometry(0.48, 5.2, 8), shared.bossMechMat);
  fuselage.rotation.x = -Math.PI / 2;
  fuselage.castShadow = true;
  group.add(fuselage);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 1.15), shared.gunAccentCyanMat);
  canopy.position.set(0, 0.32, -0.65);
  group.add(canopy);

  const wings = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.12, 1.65), shared.gunSteelMat);
  wings.position.set(0, 0, 0.55);
  wings.castShadow = true;
  group.add(wings);

  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.85), shared.gunMetalMat);
  tailL.position.set(-0.55, 0.45, 2.05);
  tailL.rotation.z = 0.25;
  group.add(tailL);
  const tailR = tailL.clone();
  tailR.position.x = 0.55;
  tailR.rotation.z = -0.25;
  group.add(tailR);

  for (const ax of [-0.26, 0.26]) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.6, 8), shared.visorAmberMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(ax, 0, 3.35);
    group.add(flame);
  }

  return group;
}

export function createCloudCluster() {
  const group = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee6,
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72
  });

  const puffs = [
    [0, 0, 0, 2.8],
    [-2.4, -0.35, 0.3, 1.9],
    [2.5, -0.28, -0.2, 2.1],
    [0.6, 0.65, 0.4, 1.8]
  ];
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
    m.position.set(x, y, z);
    m.scale.y = 0.58;
    group.add(m);
  }
  return group;
}

export { shared as sharedMaterials };
