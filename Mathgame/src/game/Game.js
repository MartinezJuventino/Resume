import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  createSkyEnvironment,
  createSoldierMesh,
  swapSoldierWeapon,
  setSoldierHitFlash,
  updateHealthBar,
  createMathGateMesh,
  createFuelBarrelMesh,
  createConvoyTruckMesh,
  createProximityMineMesh,
  createSkyDome,
  applySkyBiome,
  createHighwaySceneryProp,
  createPresentBoxMesh,
  createFighterJetMesh,
  createCloudCluster,
  createSawbladeObstacleMesh,
  createJumpHurdleMesh,
  createSpikePillarMesh,
  createShockwaveRingMesh,
  sharedMaterials
} from './models.js';
import {
  createAsphaltTextures,
  createTerrainGroundTextures,
  createBloodSplatterTextures,
  createScorchDecalTexture,
  createSoftCloudSpriteTexture
} from './textures.js';
import { WEAPON_TIERS, getWeaponByLevel } from './weapons.js';
import { generateMathProblem, generateGateReward } from './mathGen.js';
import { preloadGameAssets, getHdrEnvironment } from './assets.js';
import { soundFX } from './audio.js';

const TRACK_WIDTH = 11.4;
const HALF_TRACK = TRACK_WIDTH / 2;
const MAX_VISUAL_SOLDIERS = 26;
const MAX_BULLETS = 440;
const MAX_ENEMY_BULLETS = 54;
const MAX_PARTICLES = 420;
const MAX_SPRITE_VFX = 120;
const MAX_BLOOD_DECALS = 150;
const MAX_SCORCH_DECALS = 45;
const BIOME_CYCLE = ['urban', 'night_rain', 'desert', 'snow'];

const BOSS_PROFILES = [
  { type: 'warlord', name: 'WARLORD JUGGERNAUT', hint: 'JUMP OVER SEISMIC SHOCKWAVES!' },
  { type: 'mech', name: 'ATLAS SIEGE MECH', hint: 'DODGE TWIN MISSILE SALVOS!' },
  { type: 'cyber', name: 'STRIKER DREADNOUGHT', hint: 'JUMP RINGS & DODGE ORB FANS!' },
  { type: 'inferno', name: 'PYRO INCINERATOR', hint: 'DODGE INCENDIARY MORTARS & SAPPERS!' },
  { type: 'frost', name: 'CRYO WARDEN', hint: 'JUMP ICE RINGS & DODGE CRYO WAVES!' },
  { type: 'overlord', name: 'REAPER VTOL GUNSHIP', hint: 'SHOOT DRONES & DODGE CANNON BARRAGES!' }
];

function isMechanicalEnemy(e) {
  return (
    e.variant === 'drone' ||
    e.variant === 'tank' ||
    (e.variant === 'boss' && (e.bossType === 'mech' || e.bossType === 'overlord'))
  );
}

export class MathSquadGame {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.state = 'menu';
    this.difficulty = 'medium';
    this.mode = 'endless';
    this.quality = 'high'; // 'high' | 'medium' | 'low'
    this.currentBiome = 'urban';
    this.stage = 1;

    // Player movement & jump state
    this.playerZ = 0;
    this.squadX = 0;
    this.targetX = 0;
    this.jumpY = 0;
    this.jumpVy = 0;
    this.isGrounded = true;
    this.jumpBufferTimer = 0;
    this.forwardSpeed = 10.62;
    this.squadCount = 3;
    this.weaponLevel = 1;
    this.damageMultiplier = 1.0;

    // Overdrive & Air Support
    this.overdriveTimer = 0;
    this.airstrikeCharge = 0; // 0 to 100

    // Scoring & telemetry
    this.score = 0;
    this.kills = 0;
    this.correctAnswers = 0;
    this.totalAnswers = 0;
    this.streak = 0;

    // Endless Rush layout
    this.nextEndlessSpawnZ = -42;
    this.endlessGateCount = 0;

    // Entities
    this.soldiers = [];
    this.enemies = [];
    this.corpses = [];
    this.crates = [];
    this.gates = [];
    this.barrels = [];
    this.mines = [];
    this.convoyTruck = null;
    this.obstacles = [];
    this.shockwaves = [];
    this.airstrikeEvents = [];
    this.activeEvent = null;
    this.gatesCrossedThisRun = 0;
    this.eventCycle = 0;
    this.savedBiomeLighting = null;
    this.bullets = [];
    this.enemyBullets = [];
    this.particles = [];
    this.spriteVfx = [];
    this.bloodDecals = [];
    this.bloodDecalCursor = 0;
    this.scorchDecals = [];
    this.scorchDecalCursor = 0;
    this.dynLights = [];
    this.sceneryProps = [];
    this.clouds = [];
    this.weatherPoints = null;

    this.keys = { left: false, right: false };

    // Camera & timing
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.currentFov = 46;
    this.elapsedTime = 0;
    this.lastFrameTime = performance.now();
    this.hudSyncAccum = 0;
    this.lastEmittedProblemExpr = '';

    this._initScene();
    this._initPools();
    this._initWeather();
    this._applyBiome('urban');
    this._initInput();
    this._setupMenuPreview();

    // Preload Poly Haven overpass.hdr IBL environment for realistic outdoor lighting!
    preloadGameAssets(this.renderer)
      .then(() => {
        const hdr = getHdrEnvironment();
        if (hdr) {
          this.scene.environment = hdr;
        }
      })
      .catch((err) => {
        console.warn('HDRI preload fallback active:', err);
      });

    this._onResize = this._onResize.bind(this);
    window.addEventListener('resize', this._onResize);

    this._loop = this._loop.bind(this);
    this.rafId = requestAnimationFrame(this._loop);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xc6beb4, 82, 235);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.4, 460);
    this.camera.position.set(0, 10.8, 13.5);
    this.camera.lookAt(0, 1.5, -12);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.container.appendChild(this.renderer.domElement);

    // Post-processing: Render -> Subtle Bloom -> SMAA Anti-Aliasing -> Output
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.35, 0.92);
    this.composer.addPass(this.bloomPass);
    this.smaaPass = new SMAAPass(w * this.renderer.getPixelRatio(), h * this.renderer.getPixelRatio());
    this.composer.addPass(this.smaaPass);
    this.composer.addPass(new OutputPass());

    this.envTex = createSkyEnvironment(this.renderer);
    this.scene.environment = this.envTex;

    this.skyDome = createSkyDome();
    this.scene.add(this.skyDome);

    this.hemiLight = new THREE.HemisphereLight(0xa8c5e6, 0x3f3b38, 0.88);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0d8, 2.0);
    this.sunLight.position.set(18, 30, 16);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 120;
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x88b4e6, 0.55);
    this.rimLight.position.set(-18, 12, -22);
    this.scene.add(this.rimLight);

    // Pooled dynamic PointLights for muzzle flashes, explosions & boss slams!
    for (let i = 0; i < 3; i++) {
      const pl = new THREE.PointLight(0xffaa44, 0, 14, 1.8);
      pl.visible = false;
      this.scene.add(pl);
      this.dynLights.push({ light: pl, timer: 0, maxTime: 0.15, maxIntensity: 6 });
    }

    // Sweeping Helicopter Searchlight for Blackout Ambush Events!
    this.searchLight = new THREE.SpotLight(0xfff5d6, 0, 82, Math.PI * 0.24, 0.52, 0.9);
    this.searchLight.visible = false;
    this.scene.add(this.searchLight);
    this.scene.add(this.searchLight.target);

    // Highway Overpass Deck + Concrete Jersey Barriers
    this.runwayGroup = new THREE.Group();
    this.scene.add(this.runwayGroup);

    this.runwayLen = 300;
    const asphalt = createAsphaltTextures('urban');
    this.runwayTex = asphalt.map;
    this.runwayNormal = asphalt.normalMap;
    this.runwayRough = asphalt.roughnessMap;
    this.runwayTex.repeat.set(1, this.runwayLen / 11);
    this.runwayNormal.repeat.set(1, this.runwayLen / 11);
    this.runwayRough.repeat.set(1, this.runwayLen / 11);

    this.deckTopMat = new THREE.MeshStandardMaterial({
      map: this.runwayTex,
      normalMap: this.runwayNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: this.runwayRough,
      roughness: 0.9,
      metalness: 0.08
    });

    const deckGeo = new THREE.BoxGeometry(TRACK_WIDTH, 1.8, this.runwayLen);
    const deck = new THREE.Mesh(deckGeo, [
      sharedMaterials.concreteMat,
      sharedMaterials.concreteMat,
      this.deckTopMat,
      sharedMaterials.concreteMat,
      sharedMaterials.concreteMat,
      sharedMaterials.concreteMat
    ]);
    deck.position.set(0, -0.9, -this.runwayLen / 2 + 26);
    deck.receiveShadow = true;
    this.runwayGroup.add(deck);

    const barrierGeo = new THREE.BoxGeometry(0.68, 0.92, this.runwayLen);
    const leftBarrier = new THREE.Mesh(barrierGeo, sharedMaterials.concreteMat);
    leftBarrier.position.set(-HALF_TRACK - 0.3, 0.44, -this.runwayLen / 2 + 26);
    leftBarrier.castShadow = true;
    leftBarrier.receiveShadow = true;
    this.runwayGroup.add(leftBarrier);
    const rightBarrier = leftBarrier.clone();
    rightBarrier.position.x = HALF_TRACK + 0.3;
    this.runwayGroup.add(rightBarrier);

    const railGeo = new THREE.BoxGeometry(0.14, 0.16, this.runwayLen);
    const leftRail = new THREE.Mesh(railGeo, sharedMaterials.gunSteelMat);
    leftRail.position.set(-HALF_TRACK - 0.02, 0.98, -this.runwayLen / 2 + 26);
    this.runwayGroup.add(leftRail);
    const rightRail = leftRail.clone();
    rightRail.position.x = HALF_TRACK + 0.02;
    this.runwayGroup.add(rightRail);

    // Wide Textured PBR Roadside Ground Terrain (scrolls smoothly with the highway!)
    const terrainTex = createTerrainGroundTextures('urban');
    this.terrainMap = terrainTex.map;
    this.terrainNormal = terrainTex.normalMap;
    this.terrainMap.repeat.set(22, this.runwayLen / 16);
    this.terrainNormal.repeat.set(22, this.runwayLen / 16);
    this.terrainMat = new THREE.MeshStandardMaterial({
      map: this.terrainMap,
      normalMap: this.terrainNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.94,
      metalness: 0.02
    });
    const terrainGeo = new THREE.PlaneGeometry(280, this.runwayLen);
    this.terrainMesh = new THREE.Mesh(terrainGeo, this.terrainMat);
    this.terrainMesh.rotation.x = -Math.PI / 2;
    this.terrainMesh.position.set(0, -0.82, -this.runwayLen / 2 + 26);
    this.terrainMesh.receiveShadow = true;
    this.runwayGroup.add(this.terrainMesh);

    this.sceneryGroup = new THREE.Group();
    this.scene.add(this.sceneryGroup);

    // High atmospheric clouds (kept well above road sightlines!)
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const cloud = createCloudCluster();
      cloud.position.set(side * (24 + Math.random() * 40), 22 + Math.random() * 14, 10 - i * 22);
      cloud.scale.setScalar(1.2 + Math.random() * 1.2);
      this.scene.add(cloud);
      this.clouds.push(cloud);
    }

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
  }

  _initWeather() {
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 34;
      positions[i * 3 + 1] = Math.random() * 20;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 85;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.24,
      transparent: true,
      opacity: 0.65,
      depthWrite: false
    });
    this.weatherPoints = new THREE.Points(geo, mat);
    this.weatherPoints.visible = false;
    this.scene.add(this.weatherPoints);
  }

  _applyBiome(biome = 'urban') {
    this.currentBiome = biome;
    applySkyBiome(this.skyDome, biome);

    // Swap PBR Asphalt Albedo + Normal + Roughness maps!
    if (this.runwayTex) this.runwayTex.dispose();
    if (this.runwayNormal) this.runwayNormal.dispose();
    if (this.runwayRough) this.runwayRough.dispose();

    const asphalt = createAsphaltTextures(biome);
    this.runwayTex = asphalt.map;
    this.runwayNormal = asphalt.normalMap;
    this.runwayRough = asphalt.roughnessMap;
    const repY = this.runwayLen / 11;
    this.runwayTex.repeat.set(1, repY);
    this.runwayNormal.repeat.set(1, repY);
    this.runwayRough.repeat.set(1, repY);

    this.deckTopMat.map = this.runwayTex;
    this.deckTopMat.normalMap = this.runwayNormal;
    this.deckTopMat.roughnessMap = this.runwayRough;
    this.deckTopMat.roughness = biome === 'night_rain' ? 0.72 : 0.92;
    this.deckTopMat.needsUpdate = true;

    // Swap PBR Roadside Ground Terrain Albedo + Normal maps!
    if (this.terrainMap) this.terrainMap.dispose();
    if (this.terrainNormal) this.terrainNormal.dispose();
    const terrainTex = createTerrainGroundTextures(biome);
    this.terrainMap = terrainTex.map;
    this.terrainNormal = terrainTex.normalMap;
    this.terrainMap.repeat.set(22, this.runwayLen / 16);
    this.terrainNormal.repeat.set(22, this.runwayLen / 16);
    this.terrainMat.map = this.terrainMap;
    this.terrainMat.normalMap = this.terrainNormal;
    this.terrainMat.roughness = biome === 'night_rain' ? 0.65 : 0.94;
    this.terrainMat.needsUpdate = true;

    // Biome lighting & atmospheric haze
    if (biome === 'night_rain') {
      this.scene.fog.color.setHex(0x162238);
      this.hemiLight.color.setHex(0x4b74a8);
      this.hemiLight.groundColor.setHex(0x141821);
      this.hemiLight.intensity = 0.75;
      this.sunLight.color.setHex(0x9ec5ff);
      this.sunLight.intensity = 1.25;
      this.rimLight.color.setHex(0xf59e0b);
      this.rimLight.intensity = 0.75;
      this.weatherPoints.visible = this.quality !== 'low';
      this.weatherPoints.material.color.setHex(0x93c5fd);
      this.weatherPoints.material.size = 0.22;
      this.weatherPoints.material.opacity = 0.55;
    } else if (biome === 'desert') {
      this.scene.fog.color.setHex(0xdcb48c);
      this.hemiLight.color.setHex(0xffe0b8);
      this.hemiLight.groundColor.setHex(0x7c5334);
      this.hemiLight.intensity = 0.95;
      this.sunLight.color.setHex(0xffd79e);
      this.sunLight.intensity = 2.25;
      this.rimLight.color.setHex(0xf59e0b);
      this.rimLight.intensity = 0.55;
      this.weatherPoints.visible = this.quality !== 'low';
      this.weatherPoints.material.color.setHex(0xe8c399);
      this.weatherPoints.material.size = 0.18;
      this.weatherPoints.material.opacity = 0.35;
    } else if (biome === 'snow') {
      this.scene.fog.color.setHex(0xc8d6e2);
      this.hemiLight.color.setHex(0xe2f0ff);
      this.hemiLight.groundColor.setHex(0x64748b);
      this.hemiLight.intensity = 1.05;
      this.sunLight.color.setHex(0xffffff);
      this.sunLight.intensity = 1.75;
      this.rimLight.color.setHex(0x7dd3fc);
      this.rimLight.intensity = 0.6;
      this.weatherPoints.visible = this.quality !== 'low';
      this.weatherPoints.material.color.setHex(0xffffff);
      this.weatherPoints.material.size = 0.34;
      this.weatherPoints.material.opacity = 0.78;
    } else {
      this.scene.fog.color.setHex(0xc6beb4);
      this.hemiLight.color.setHex(0xa8c5e6);
      this.hemiLight.groundColor.setHex(0x3f3b38);
      this.hemiLight.intensity = 0.88;
      this.sunLight.color.setHex(0xfff0d8);
      this.sunLight.intensity = 2.0;
      this.rimLight.color.setHex(0x88b4e6);
      this.rimLight.intensity = 0.55;
      this.weatherPoints.visible = false;
    }

    // Rebuild roadside biome scenery props cleanly
    for (const p of this.sceneryProps) this.sceneryGroup.remove(p);
    this.sceneryProps = [];
    for (let i = 0; i < 20; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const prop = createHighwaySceneryProp(side, biome, i);
      prop.position.set(0, 0, this.playerZ + 14 - i * 16);
      this.sceneryGroup.add(prop);
      this.sceneryProps.push(prop);
    }
  }

  setQuality(quality = 'high') {
    this.quality = quality;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    if (quality === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.bloomPass.enabled = false;
      this.smaaPass.enabled = false;
      if (this.weatherPoints) this.weatherPoints.visible = false;
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.bloomPass.enabled = true;
      this.smaaPass.enabled = false;
      if (this.weatherPoints) this.weatherPoints.visible = this.currentBiome !== 'urban';
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.bloomPass.enabled = true;
      this.smaaPass.enabled = true;
      if (this.weatherPoints) this.weatherPoints.visible = this.currentBiome !== 'urban';
    }

    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.smaaPass.setSize(w * this.renderer.getPixelRatio(), h * this.renderer.getPixelRatio());
  }

  _initPools() {
    const bulletGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < MAX_BULLETS; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
      const mesh = new THREE.Mesh(bulletGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.bullets.push({
        active: false,
        mesh,
        x: 0,
        y: 1.25,
        z: 0,
        vx: 0,
        vz: -55,
        damage: 1,
        isCrit: false,
        life: 0
      });
    }

    const orbGeo = new THREE.SphereGeometry(0.32, 10, 8);
    for (let i = 0; i < MAX_ENEMY_BULLETS; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xff2a3c });
      const mesh = new THREE.Mesh(orbGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.enemyBullets.push({
        active: false,
        mesh,
        x: 0,
        y: 0.95,
        z: 0,
        vx: 0,
        vz: 16,
        radius: 0.36,
        life: 0
      });
    }

    const partGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.1 });
      const mesh = new THREE.Mesh(partGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        active: false,
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        rotSpeed: 0,
        life: 0,
        maxLife: 0.5,
        baseScale: 1,
        bounces: false,
        isShell: false
      });
    }

    // Volumetric soft billboard sprite pool (smoke, fireballs, gunsmoke, fine blood mist!)
    this.cloudSpriteTex = createSoftCloudSpriteTexture();
    for (let i = 0; i < MAX_SPRITE_VFX; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.cloudSpriteTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.8,
        depthWrite: false
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      this.spriteVfx.push({
        active: false,
        sprite,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.6,
        startScale: 0.6,
        endScale: 2.2,
        baseOpacity: 0.75
      });
    }

    // Blood splatter decals
    this.bloodTextures = createBloodSplatterTextures();
    const decalGeo = new THREE.PlaneGeometry(1.85, 1.85);
    for (let i = 0; i < MAX_BLOOD_DECALS; i++) {
      const tex = this.bloodTextures[i % this.bloodTextures.length];
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        roughness: 0.2,
        metalness: 0.08
      });
      const mesh = new THREE.Mesh(decalGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.bloodDecals.push({ active: false, mesh, z: 9999 });
    }

    // Blast crater / scorch decals
    this.scorchTex = createScorchDecalTexture();
    const scorchGeo = new THREE.PlaneGeometry(3.2, 3.2);
    for (let i = 0; i < MAX_SCORCH_DECALS; i++) {
      const mat = new THREE.MeshStandardMaterial({
        map: this.scorchTex,
        transparent: true,
        depthWrite: false,
        roughness: 0.92
      });
      const mesh = new THREE.Mesh(scorchGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.scorchDecals.push({ active: false, mesh, z: 9999 });
    }
  }

  _flashLight(x, y, z, colorHex = 0xffaa44, intensity = 6.5, duration = 0.14) {
    if (this.quality === 'low') return;
    // Reuse inactive light or shortest remaining timer
    let chosen = this.dynLights[0];
    for (const dl of this.dynLights) {
      if (dl.timer <= 0) {
        chosen = dl;
        break;
      }
      if (dl.timer < chosen.timer) chosen = dl;
    }
    chosen.light.color.setHex(colorHex);
    chosen.light.position.set(x, y, z);
    chosen.light.intensity = intensity;
    chosen.light.visible = true;
    chosen.maxIntensity = intensity;
    chosen.maxTime = duration;
    chosen.timer = duration;
  }

  _spawnCloudVFX({
    x,
    y,
    z,
    colorHex = 0x555555,
    count = 4,
    startScale = 0.6,
    endScale = 2.4,
    life = 0.55,
    rise = 2.2,
    spread = 1.4,
    opacity = 0.72
  }) {
    const cap = this.quality === 'low' ? Math.max(1, Math.ceil(count * 0.4)) : count;
    let spawned = 0;
    for (let i = 0; i < this.spriteVfx.length && spawned < cap; i++) {
      const v = this.spriteVfx[i];
      if (!v.active) {
        v.active = true;
        v.sprite.material.color.setHex(colorHex);
        v.sprite.material.opacity = opacity;
        v.sprite.position.set(
          x + (Math.random() - 0.5) * spread * 0.6,
          y + Math.random() * 0.4,
          z + (Math.random() - 0.5) * spread * 0.6
        );
        v.sprite.scale.setScalar(startScale);
        v.sprite.visible = true;
        v.vx = (Math.random() - 0.5) * spread * 2.2;
        v.vy = rise * (0.65 + Math.random() * 0.65);
        v.vz = (Math.random() - 0.5) * spread * 2.2;
        v.startScale = startScale;
        v.endScale = endScale * (0.8 + Math.random() * 0.45);
        v.maxLife = life * (0.8 + Math.random() * 0.4);
        v.life = v.maxLife;
        v.baseOpacity = opacity;
        spawned++;
      }
    }
  }

  _spawnBloodDecal(x, z, scale = 1.0) {
    const slot = this.bloodDecals[this.bloodDecalCursor];
    this.bloodDecalCursor = (this.bloodDecalCursor + 1) % MAX_BLOOD_DECALS;
    slot.active = true;
    slot.z = z;
    const yOff = 0.024 + (this.bloodDecalCursor % 10) * 0.002;
    slot.mesh.position.set(x, yOff, z);
    slot.mesh.rotation.z = Math.random() * Math.PI * 2;
    const s = scale * (0.78 + Math.random() * 0.6);
    slot.mesh.scale.set(s, s * (0.85 + Math.random() * 0.35), 1);
    slot.mesh.visible = true;
  }

  _spawnScorchDecal(x, z, scale = 1.0) {
    const slot = this.scorchDecals[this.scorchDecalCursor];
    this.scorchDecalCursor = (this.scorchDecalCursor + 1) % MAX_SCORCH_DECALS;
    slot.active = true;
    slot.z = z;
    slot.mesh.position.set(x, 0.018 + (this.scorchDecalCursor % 5) * 0.001, z);
    slot.mesh.rotation.z = Math.random() * Math.PI * 2;
    slot.mesh.scale.setScalar(scale * (0.85 + Math.random() * 0.4));
    slot.mesh.visible = true;
  }

  _spawnBloodSpray(x, y, z, count = 14, speedScale = 1.0) {
    const colors = [0x8b080d, 0xb91016, 0x5c0408, 0xd41c24];
    for (let c = 0; c < count; c++) {
      this._spawnSingleParticle({
        x: x + (Math.random() - 0.5) * 0.3,
        y: y + (Math.random() - 0.5) * 0.35,
        z: z + (Math.random() - 0.5) * 0.3,
        colorHex: colors[c % colors.length],
        speed: (2.6 + Math.random() * 5.8) * speedScale,
        upSpeed: (2.4 + Math.random() * 5.2) * speedScale,
        scale: 0.45 + Math.random() * 0.65,
        life: 0.45 + Math.random() * 0.35,
        bounces: false
      });
    }
    // Soft fine crimson arterial blood mist cloud!
    this._spawnCloudVFX({
      x,
      y,
      z,
      colorHex: 0x990a10,
      count: Math.max(1, Math.min(4, Math.floor(count / 5))),
      startScale: 0.45,
      endScale: 1.55 * speedScale,
      life: 0.4,
      rise: 0.9,
      spread: 0.6,
      opacity: 0.58
    });
  }

  _spawnGoreChunks(x, y, z, count = 5, speedScale = 1.0) {
    const chunkColors = [0x6e080c, 0x450608, 0x262930, 0x8f1216];
    for (let c = 0; c < count; c++) {
      this._spawnSingleParticle({
        x: x + (Math.random() - 0.5) * 0.35,
        y: y + Math.random() * 0.45,
        z: z + (Math.random() - 0.5) * 0.35,
        colorHex: chunkColors[c % chunkColors.length],
        speed: (2.2 + Math.random() * 4.5) * speedScale,
        upSpeed: (3.8 + Math.random() * 4.8) * speedScale,
        scale: 0.95 + Math.random() * 0.85,
        life: 0.75 + Math.random() * 0.45,
        bounces: true
      });
    }
  }

  _spawnExplosion(x, y, z, scale = 1.0) {
    this._flashLight(x, y + 1.2, z, 0xff7b22, 11 * scale, 0.24);
    this._spawnScorchDecal(x, z, scale * 1.15);
    this._spawnCloudVFX({
      x,
      y,
      z,
      colorHex: 0xff6b00,
      count: Math.round(5 * scale),
      startScale: 0.8 * scale,
      endScale: 3.4 * scale,
      life: 0.45,
      rise: 3.0,
      spread: 1.4 * scale,
      opacity: 0.92
    });
    this._spawnCloudVFX({
      x,
      y: y + 0.5,
      z,
      colorHex: 0x2a2a2e,
      count: Math.round(6 * scale),
      startScale: 1.1 * scale,
      endScale: 4.5 * scale,
      life: 0.85,
      rise: 3.6,
      spread: 1.8 * scale,
      opacity: 0.62
    });
    this._spawnBurst(x, y, z, 0xfde047, Math.round(12 * scale), 1.4 * scale);
  }

  _spawnShellCasing(x, y, z) {
    if (this.quality === 'low' || Math.random() > 0.3) return;
    this._spawnSingleParticle({
      x: x + 0.18,
      y,
      z,
      colorHex: 0xd9a74a,
      vxOverride: 1.8 + Math.random() * 1.4,
      vyOverride: 2.2 + Math.random() * 1.2,
      vzOverride: 0.8 + Math.random() * 1.2,
      scale: 0.28,
      life: 0.45,
      bounces: true,
      isShell: true
    });
  }

  _spawnSingleParticle({
    x,
    y,
    z,
    colorHex,
    speed = 4,
    upSpeed = 4,
    vxOverride = null,
    vyOverride = null,
    vzOverride = null,
    scale = 0.8,
    life = 0.45,
    bounces = false,
    isShell = false
  }) {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.mesh.position.set(x, y, z);
        p.mesh.material.color.setHex(colorHex);
        p.mesh.material.metalness = isShell ? 0.85 : 0.1;
        p.baseScale = scale;
        p.mesh.scale.set(scale, isShell ? scale * 0.5 : scale, isShell ? scale * 1.6 : scale);
        p.mesh.visible = true;
        if (vxOverride !== null) {
          p.vx = vxOverride;
          p.vy = vyOverride;
          p.vz = vzOverride;
        } else {
          const angle = Math.random() * Math.PI * 2;
          p.vx = Math.cos(angle) * speed;
          p.vy = upSpeed;
          p.vz = Math.sin(angle) * speed;
        }
        p.rotSpeed = (Math.random() - 0.5) * 16;
        p.maxLife = life;
        p.life = life;
        p.bounces = bounces;
        p.isShell = isShell;
        return;
      }
    }
  }

  _spawnBurst(x, y, z, colorHex, count = 8, speedScale = 1) {
    for (let c = 0; c < count; c++) {
      this._spawnSingleParticle({
        x,
        y,
        z,
        colorHex,
        speed: (2.4 + Math.random() * 5.0) * speedScale,
        upSpeed: (3.0 + Math.random() * 5.2) * speedScale,
        scale: 0.65 + Math.random() * 0.65,
        life: 0.34 + Math.random() * 0.28,
        bounces: false
      });
    }
  }

  /**
   * Turns a dying human mesh into a collapsed corpse pitching backward onto the asphalt!
   */
  _spawnFallenCorpse(mesh, x, z, isPlayer = false) {
    // Cap active fallen bodies for crisp 60fps
    if (this.corpses.length >= 26) {
      const oldest = this.corpses.shift();
      this.worldGroup.remove(oldest.mesh);
    }

    if (mesh.userData.hpBar) {
      mesh.userData.hpBar.visible = false;
    }
    setSoldierHitFlash(mesh, false);
    mesh.position.set(x, 0, z);

    this.corpses.push({
      mesh,
      x,
      z,
      progress: 0,
      fallSign: isPlayer ? 1 : -1, // pitch backward relative to facing direction!
      yawTwist: (Math.random() - 0.5) * 0.9,
      life: 3.0
    });
  }

  _setTargetFromScreenX(clientX) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0) return;
    const norm = ((clientX - rect.left) / rect.width) * 2 - 1;
    const mapped = norm * (HALF_TRACK * 1.18);
    this.targetX = mapped;
    this._clampTargetX();
  }

  _initInput() {
    const dom = this.renderer.domElement;

    window.addEventListener('pointermove', (e) => {
      if (this.state !== 'playing') return;
      if (e.target && e.target.closest && e.target.closest('button')) return;
      if (e.pointerType === 'mouse' || e.pointerType === 'pen' || e.pointerType === 'touch') {
        this._setTargetFromScreenX(e.clientX);
      }
    });

    dom.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing') return;
      soundFX.ensureContext();
      if (e.pointerType === 'touch') {
        this._setTargetFromScreenX(e.clientX);
      } else if (e.button === 0) {
        this.triggerJump();
      } else if (e.button === 2) {
        this.triggerAirstrike();
      }
    });

    dom.addEventListener('contextmenu', (e) => {
      if (this.state === 'playing') e.preventDefault();
    });

    dom.addEventListener(
      'touchstart',
      (e) => {
        if (this.state !== 'playing') return;
        soundFX.ensureContext();
        if (e.touches.length > 0) this._setTargetFromScreenX(e.touches[0].clientX);
      },
      { passive: true }
    );

    dom.addEventListener(
      'touchmove',
      (e) => {
        if (this.state !== 'playing') return;
        if (e.touches.length > 0) this._setTargetFromScreenX(e.touches[0].clientX);
      },
      { passive: true }
    );

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keys.right = true;
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        if (this.state === 'playing') {
          e.preventDefault();
          soundFX.ensureContext();
          this.triggerJump();
        }
      }
      if (e.key === 'e' || e.key === 'E' || e.key === 'Shift') {
        if (this.state === 'playing') {
          soundFX.ensureContext();
          this.triggerAirstrike();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keys.right = false;
    });
  }

  triggerJump() {
    if (this.state !== 'playing') return;
    if (this.isGrounded) {
      this._executeJump();
    } else {
      this.jumpBufferTimer = 0.16;
    }
  }

  _executeJump() {
    this.isGrounded = false;
    this.jumpVy = 13.0;
    this.jumpBufferTimer = 0;
    soundFX.playJump();
    this._spawnCloudVFX({
      x: this.squadX,
      y: 0.2,
      z: this.playerZ,
      colorHex: 0xb8b2a8,
      count: 4,
      startScale: 0.5,
      endScale: 1.7,
      life: 0.35,
      rise: 0.8,
      spread: 0.9,
      opacity: 0.45
    });
  }

  /**
   * Unleashes twin 3D Fighter Jets dropping rolling carpet bombs across the active gate section!
   */
  triggerAirstrike() {
    if (this.state !== 'playing' || this.airstrikeCharge < 100) return;

    this.airstrikeCharge = 0;
    soundFX.playAirstrike();
    this._triggerShake(0.42, 0.35);

    const activeGate = this._getNextUpcomingGate();
    const sectionFrontZ = activeGate ? activeGate.z : this.playerZ - 75;

    const jetL = createFighterJetMesh();
    const jetR = createFighterJetMesh();
    const startZ = this.playerZ + 38;
    jetL.position.set(-2.9, 9.2, startZ);
    jetR.position.set(2.9, 9.2, startZ + 4);
    this.worldGroup.add(jetL);
    this.worldGroup.add(jetR);

    this.airstrikeEvents.push({
      jets: [jetL, jetR],
      z: startZ,
      speed: 88,
      sectionFrontZ,
      bombPoints: [this.playerZ - 14, this.playerZ - 28, this.playerZ - 42, this.playerZ - 56],
      nextBombIdx: 0
    });

    if (this.callbacks.onGateFeedback) {
      this.callbacks.onGateFeedback({
        correct: true,
        text: '✈️ AIR SUPPORT INBOUND!',
        streak: this.streak
      });
    }
    this._emitHudState(true);
  }

  _addAirstrikeCharge(baseAmount) {
    this.airstrikeCharge = Math.min(100, this.airstrikeCharge + baseAmount);
  }

  _clampTargetX() {
    const squadRadius = Math.min(2.0, Math.sqrt(Math.max(1, this.squadCount)) * 0.34);
    const limit = Math.max(2.8, HALF_TRACK - 0.72 - squadRadius * 0.45);
    this.targetX = Math.max(-limit, Math.min(limit, this.targetX));
  }

  _clearWorld() {
    for (const s of this.soldiers) this.worldGroup.remove(s.mesh);
    this.soldiers = [];

    for (const e of this.enemies) this.worldGroup.remove(e.mesh);
    this.enemies = [];

    for (const c of this.corpses) this.worldGroup.remove(c.mesh);
    this.corpses = [];

    for (const cr of this.crates) {
      if (cr.mesh.userData.disposeTexture) cr.mesh.userData.disposeTexture();
      this.worldGroup.remove(cr.mesh);
    }
    this.crates = [];

    for (const g of this.gates) {
      if (g.mesh.userData.disposeTextures) g.mesh.userData.disposeTextures();
      this.worldGroup.remove(g.mesh);
    }
    this.gates = [];

    for (const br of this.barrels) this.worldGroup.remove(br.mesh);
    this.barrels = [];

    for (const mn of this.mines) this.worldGroup.remove(mn.mesh);
    this.mines = [];

    if (this.convoyTruck) {
      this.worldGroup.remove(this.convoyTruck.mesh);
      this.convoyTruck = null;
    }

    this._endActiveEvent(true);

    for (const obs of this.obstacles) {
      if (obs.mesh.userData.disposeTexture) obs.mesh.userData.disposeTexture();
      this.worldGroup.remove(obs.mesh);
    }
    this.obstacles = [];

    for (const sw of this.shockwaves) this.worldGroup.remove(sw.mesh);
    this.shockwaves = [];

    for (const as of this.airstrikeEvents) {
      for (const j of as.jets) this.worldGroup.remove(j);
    }
    this.airstrikeEvents = [];

    for (const b of this.bullets) {
      b.active = false;
      b.mesh.visible = false;
    }
    for (const eb of this.enemyBullets) {
      eb.active = false;
      eb.mesh.visible = false;
    }
    for (const p of this.particles) {
      p.active = false;
      p.mesh.visible = false;
    }
    for (const v of this.spriteVfx) {
      v.active = false;
      v.sprite.visible = false;
    }
    for (const d of this.bloodDecals) {
      d.active = false;
      d.mesh.visible = false;
    }
    for (const s of this.scorchDecals) {
      s.active = false;
      s.mesh.visible = false;
    }
  }

  _setupMenuPreview() {
    this._clearWorld();
    this.state = 'menu';
    this.playerZ = 0;
    this.squadX = 0;
    this.targetX = 0;
    this.jumpY = 0;
    this.jumpVy = 0;
    this.isGrounded = true;
    this.weaponLevel = 1;
    this.squadCount = 5;
    this._syncVisualSoldiers(true);

    const previewProb = generateMathProblem(this.difficulty, 1);
    const previewReward = {
      type: 'troops',
      amount: 4,
      label: '+4 TROOPS',
      shortBadge: '👥 +4 TROOPS',
      popupText: '+4 TROOPS!'
    };
    const gateMesh = createMathGateMesh(previewProb, previewReward, TRACK_WIDTH);
    gateMesh.position.set(0, 0, -24);
    this.worldGroup.add(gateMesh);
    this.gates.push({
      mesh: gateMesh,
      z: -24,
      problem: previewProb,
      reward: previewReward,
      triggered: false,
      chosenSide: null,
      fadeTimer: 0
    });

    this._spawnSawblade(-13);
    this._spawnEnemyCluster(-38, 0, 1, 1);
  }

  setDifficulty(diff) {
    this.difficulty = diff;
  }

  startNewGame({ difficulty } = {}) {
    if (difficulty) this.difficulty = difficulty;
    this.mode = 'endless';

    soundFX.ensureContext();
    this.stage = 1;
    this.score = 0;
    this.kills = 0;
    this.correctAnswers = 0;
    this.totalAnswers = 0;
    this.streak = 0;
    this.overdriveTimer = 0;
    this.airstrikeCharge = 35;
    this.weaponLevel = 1;
    this.damageMultiplier = 1.0;
    this.gatesCrossedThisRun = 0;
    this.eventCycle = 0;

    this._startEndlessRun(3);
  }

  retryStage() {
    this.startNewGame();
  }

  _startEndlessRun(initialSquad = 3) {
    this._clearWorld();
    this.state = 'playing';
    this.playerZ = 0;
    this.squadX = 0;
    this.targetX = 0;
    this.jumpY = 0;
    this.jumpVy = 0;
    this.isGrounded = true;
    this.jumpBufferTimer = 0;
    this.overdriveTimer = 0;
    this.squadCount = initialSquad;
    this.forwardSpeed = 10.62;
    this.lastEmittedProblemExpr = '';

    this._applyBiome('urban');
    this._syncVisualSoldiers(true);

    this.endlessGateCount = 0;
    this.nextEndlessSpawnZ = -42;
    for (let i = 0; i < 4; i++) {
      this._spawnNextEndlessSegment();
    }

    this._emitHudState(true);
  }

  _spawnPresentBox(z, x, stageNum = 1) {
    const canUpWeapon = this.weaponLevel < WEAPON_TIERS.length;
    const pool = [
      { kind: 'troops', amount: 3, label: '+3 TROOPS', wrap: '#059669' },
      { kind: 'damage', amount: 0.2, label: '+20% DMG', wrap: '#d97706' },
      { kind: 'airstrike', amount: 50, label: '+50% JET', wrap: '#2563eb' }
    ];
    if (canUpWeapon) {
      pool.push({ kind: 'weapon', amount: 1, label: 'WEAPON UP', wrap: '#dc2626' });
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];

    const mesh = createPresentBoxMesh(pick.label, pick.wrap);
    mesh.position.set(x, 0, z);
    this.worldGroup.add(mesh);

    const maxHp = 6.5 + stageNum * 2.2;
    this.crates.push({
      mesh,
      x,
      z,
      hp: maxHp,
      maxHp,
      kind: pick.kind,
      amount: pick.amount,
      label: pick.label,
      phase: Math.random() * Math.PI * 2,
      flashTimer: 0,
      alive: true
    });
  }

  _spawnFuelBarrel(z, x) {
    const mesh = createFuelBarrelMesh();
    mesh.position.set(x, 0, z);
    this.worldGroup.add(mesh);
    this.barrels.push({
      mesh,
      x,
      z,
      hp: 3.0,
      flashTimer: 0,
      alive: true
    });
  }

  _spawnProximityMine(z, x) {
    const mesh = createProximityMineMesh();
    mesh.position.set(x, 0, z);
    this.worldGroup.add(mesh);
    this.mines.push({
      mesh,
      x,
      z,
      alive: true
    });
  }

  _triggerMidRunEvent() {
    if (this.activeEvent) return;
    const types = ['blackout', 'convoy', 'blitz'];
    const eventType = types[this.eventCycle % types.length];
    this.eventCycle += 1;

    soundFX.playEventAlert();

    if (eventType === 'blackout') {
      this.savedBiomeLighting = {
        hemi: this.hemiLight.intensity,
        sun: this.sunLight.intensity,
        fogHex: this.scene.fog.color.getHex()
      };
      this.hemiLight.intensity = 0.16;
      this.sunLight.intensity = 0.14;
      this.scene.fog.color.setHex(0x050812);
      if (this.searchLight) {
        this.searchLight.visible = true;
        this.searchLight.intensity = 65;
      }

      // Spawn a Sniper + Fuel Barrel ambush in the darkness!
      const ambZ = this.playerZ - 36;
      const activeGate = this._getNextUpcomingGate();
      if (!activeGate || ambZ > activeGate.z + 5) {
        this._spawnCustomWave(ambZ, 0, [
          { variant: 'sniper', count: 1, hp: 3.0 + this.stage * 0.6 },
          { variant: 'runner', count: 3, hp: 1.8 }
        ]);
        this._spawnFuelBarrel(ambZ + 4, (Math.random() < 0.5 ? -1 : 1) * 1.6);
      }

      this.activeEvent = {
        type: 'blackout',
        label: '🔦 BLACKOUT AMBUSH!',
        hint: 'SPOTLIGHT ACTIVE · +50% KILL SCORE!',
        timer: 11.0,
        duration: 11.0
      };
    } else if (eventType === 'convoy') {
      // Spawn Armored Loot Convoy Truck ahead of the player!
      const truckMesh = createConvoyTruckMesh();
      const tz = this.playerZ - 20;
      truckMesh.position.set(0, 0, tz);
      this.worldGroup.add(truckMesh);

      const truckHp = 32 + this.stage * 14 + Math.min(35, this.squadCount * 1.8);
      this.convoyTruck = {
        mesh: truckMesh,
        x: 0,
        z: tz,
        hp: truckHp,
        maxHp: truckHp,
        mineTimer: 1.4,
        flashTimer: 0,
        weavePhase: 0,
        alive: true
      };

      this.activeEvent = {
        type: 'convoy',
        label: '🚚 ARMORED CONVOY RAID!',
        hint: 'DESTROY THE LOOT TRUCK · JUMP MINES!',
        timer: 10.5,
        duration: 10.5
      };
    } else {
      // MATH BLITZ! Rapid-fire speed surge with bonus quick gates!
      const activeGate = this._getNextUpcomingGate();
      const limitZ = activeGate ? activeGate.z + 8 : this.playerZ - 95;
      for (let b = 0; b < 2; b++) {
        const bz = this.playerZ - 24 - b * 24;
        if (bz > limitZ) {
          const prob = generateMathProblem(this.difficulty, this.stage, 2, { blitz: true });
          const rew =
            b === 0
              ? { type: 'troops', amount: 3, label: '+3 TROOPS', shortBadge: '⚡ +3 TROOPS', popupText: 'BLITZ! +3 TROOPS!' }
              : { type: 'airstrike', amount: 40, label: '+40% JET', shortBadge: '✈️ +40% JET', popupText: 'BLITZ! +40% JET!' };
          const gMesh = createMathGateMesh(prob, rew, TRACK_WIDTH);
          gMesh.position.set(0, 0, bz);
          this.worldGroup.add(gMesh);
          this.gates.push({
            mesh: gMesh,
            z: bz,
            problem: prob,
            reward: rew,
            isBlitz: true,
            triggered: false,
            chosenSide: null,
            fadeTimer: 0
          });
        }
      }

      this.activeEvent = {
        type: 'blitz',
        label: '⚡ MATH BLITZ!',
        hint: '+25% SPEED · RAPID BONUS GATES!',
        timer: 6.5,
        duration: 6.5
      };
    }

    this._emitHudState(true);
  }

  _endActiveEvent(silent = false) {
    if (!this.activeEvent) return;
    if (this.activeEvent.type === 'blackout') {
      if (this.savedBiomeLighting) {
        this.hemiLight.intensity = this.savedBiomeLighting.hemi;
        this.sunLight.intensity = this.savedBiomeLighting.sun;
        this.scene.fog.color.setHex(this.savedBiomeLighting.fogHex);
        this.savedBiomeLighting = null;
      }
      if (this.searchLight) {
        this.searchLight.visible = false;
        this.searchLight.intensity = 0;
      }
    }
    if (this.activeEvent.type === 'convoy' && this.convoyTruck) {
      if (!silent && this.convoyTruck.alive && this.callbacks.onGateFeedback) {
        this.callbacks.onGateFeedback({ correct: false, text: 'CONVOY ESCAPED!', streak: this.streak });
      }
      this.worldGroup.remove(this.convoyTruck.mesh);
      this.convoyTruck = null;
    }
    this.activeEvent = null;
  }

  _detonateFuelBarrel(barrel, sectionFrontZ = -9999999) {
    if (!barrel.alive) return;
    barrel.alive = false;
    this.worldGroup.remove(barrel.mesh);

    soundFX.playBarrelBoom();
    this._triggerShake(0.42, 0.24);
    this._spawnExplosion(barrel.x, 0.7, barrel.z, 1.8);

    // Massive chain-reaction AoE blast on nearby enemies & barrels!
    for (const e of this.enemies) {
      if (!e.alive || e.z < sectionFrontZ) continue;
      const dist = Math.hypot(e.x - barrel.x, e.z - barrel.z);
      if (dist < 6.0) {
        e.hp -= 18;
        e.flashTimer = 0.1;
        setSoldierHitFlash(e.mesh, true);
        if (e.mesh.userData.hpBar) updateHealthBar(e.mesh.userData.hpBar, e.hp / e.maxHp);
        if (e.hp <= 0) this._killEnemy(e, sectionFrontZ);
      }
    }

    for (const other of this.barrels) {
      if (other.alive && other !== barrel && Math.hypot(other.x - barrel.x, other.z - barrel.z) < 6.2) {
        this._detonateFuelBarrel(other, sectionFrontZ);
      }
    }
  }

  _spawnNextEndlessSegment() {
    const idx = this.endlessGateCount++;
    const z = this.nextEndlessSpawnZ;
    const pseudoStage = 1 + Math.floor(idx / 3);

    // Alternate 2-lane and 3-lane gates in Endless Rush!
    const lanes = idx >= 1 && idx % 2 === 1 ? 3 : 2;
    const problem = generateMathProblem(this.difficulty, pseudoStage, lanes);
    const reward = generateGateReward(idx, this.weaponLevel, this.squadCount);

    const gateMesh = createMathGateMesh(problem, reward, TRACK_WIDTH);
    gateMesh.position.set(0, 0, z);
    this.worldGroup.add(gateMesh);

    this.gates.push({
      mesh: gateMesh,
      z,
      problem,
      reward,
      triggered: false,
      chosenSide: null,
      fadeTimer: 0
    });

    // Clean, unobstructed highway segment: obstacle + shootable Present Upgrade Box + enemy wave/boss!
    const obsZ = z - 20;
    const rObs = idx % 3;
    if (rObs === 0) this._spawnJumpHurdle(obsZ, 8.6);
    else if (rObs === 1) this._spawnSawblade(obsZ);
    else this._spawnSpikePillar(obsZ, (idx % 2 === 0 ? -1 : 1) * 2.5);

    // Shoot-to-destroy Present Upgrade Box on one side of the road!
    const presentSide = idx % 2 === 0 ? -3.3 : 3.3;
    this._spawnPresentBox(z - 33, presentSide, pseudoStage);

    const waveZ = z - 50;
    if (idx > 0 && idx % 4 === 3) {
      const profile = BOSS_PROFILES[Math.floor(idx / 4) % BOSS_PROFILES.length];
      this._spawnBoss(waveZ, 44 + idx * 14, profile, false);
      this._spawnFuelBarrel(waveZ + 6, -2.4);
      this._spawnFuelBarrel(waveZ + 6, 2.4);
    } else {
      const offsetX = (Math.random() - 0.5) * 3.0;
      this._spawnEnemyCluster(waveZ, offsetX, pseudoStage, idx);
      this._spawnFuelBarrel(waveZ + 2.5, offsetX + (idx % 2 === 0 ? 1.6 : -1.6));
    }

    this.nextEndlessSpawnZ -= 81;
  }

  _spawnSawblade(z) {
    const mesh = createSawbladeObstacleMesh(TRACK_WIDTH);
    mesh.position.set(0, 0, z);
    this.worldGroup.add(mesh);
    this.obstacles.push({
      type: 'sawblade',
      mesh,
      z,
      x: 0,
      phase: Math.random() * Math.PI * 2,
      speed: 2.0 + Math.random() * 0.7,
      range: HALF_TRACK - 1.5,
      jumpClearY: 1.05
    });
  }

  _spawnJumpHurdle(z, width = 8.4) {
    const mesh = createJumpHurdleMesh(width);
    const offsetX = width >= 9 ? 0 : (Math.random() < 0.5 ? -1 : 1) * 1.1;
    mesh.position.set(offsetX, 0, z);
    this.worldGroup.add(mesh);
    this.obstacles.push({
      type: 'hurdle',
      mesh,
      z,
      x: offsetX,
      halfW: width / 2,
      jumpClearY: 0.95
    });
  }

  _spawnSpikePillar(z, x = 0) {
    const mesh = createSpikePillarMesh();
    mesh.position.set(x, 0, z);
    this.worldGroup.add(mesh);
    this.obstacles.push({
      type: 'pillar',
      mesh,
      z,
      x,
      radius: 1.12,
      jumpClearY: 99
    });
  }

  _spawnEnemyCluster(centerZ, centerX, stageNum, waveIdx) {
    const baseHp = 2.0 + stageNum * 0.45 + waveIdx * 0.28;
    const composition = [];

    const trooperCount = 3 + Math.min(8, Math.floor(waveIdx * 1.3) + stageNum);
    composition.push({ variant: 'normal', count: trooperCount, hp: baseHp });

    if (waveIdx % 2 === 0) {
      composition.push({
        variant: 'runner',
        count: 1 + Math.min(3, Math.floor((waveIdx + stageNum) / 2)),
        hp: baseHp * 0.75
      });
    } else {
      composition.push({
        variant: 'bomber',
        count: 1 + Math.min(2, Math.floor((waveIdx + stageNum) / 2)),
        hp: baseHp * 1.05
      });
    }

    if (waveIdx >= 1 || stageNum >= 2) {
      composition.push({
        variant: 'drone',
        count: 1 + Math.min(3, Math.floor((waveIdx + stageNum) / 2)),
        hp: baseHp * 1.3
      });
    }

    if (waveIdx >= 1) {
      if (waveIdx % 2 === 1) {
        composition.push({
          variant: 'shield',
          count: 1 + Math.min(3, Math.floor((waveIdx + stageNum - 1) / 2)),
          hp: baseHp * 2.65
        });
      } else {
        composition.push({
          variant: 'cryo',
          count: 1 + Math.min(2, Math.floor((waveIdx + stageNum) / 2)),
          hp: baseHp * 1.9
        });
      }
    }

    if (waveIdx >= 2 || stageNum >= 2) {
      composition.push({
        variant: 'gunner',
        count: 1 + Math.min(2, Math.floor(waveIdx / 2)),
        hp: baseHp * 1.35
      });
    }

    // Enemy Laser Snipers lock lanes starting wave 1+!
    if (waveIdx >= 1 || stageNum >= 2) {
      composition.push({
        variant: 'sniper',
        count: 1,
        hp: baseHp * 1.4
      });
    }

    if (waveIdx >= 2 || stageNum >= 2) {
      if ((waveIdx + stageNum) % 2 === 0) {
        composition.push({ variant: 'tank', count: 1, hp: baseHp * 5.2 });
      } else {
        composition.push({
          variant: 'brute',
          count: 1 + Math.min(2, Math.floor(stageNum / 2)),
          hp: baseHp * 3.8
        });
      }
    }

    this._spawnCustomWave(centerZ, centerX, composition);
  }

  _spawnCustomWave(centerZ, centerX, composition) {
    const units = [];
    for (const entry of composition) {
      for (let k = 0; k < entry.count; k++) {
        units.push({ variant: entry.variant, hp: entry.hp });
      }
    }

    const orderRank = {
      shield: 0,
      tank: 0,
      brute: 1,
      bomber: 2,
      runner: 2,
      normal: 3,
      cryo: 4,
      gunner: 4,
      drone: 5,
      sniper: 6
    };
    units.sort((a, b) => (orderRank[a.variant] ?? 3) - (orderRank[b.variant] ?? 3));

    const goldenAngle = 2.39996;
    for (let i = 0; i < units.length; i++) {
      const { variant, hp } = units[i];
      const radius = i === 0 ? 0 : Math.sqrt(i) * 1.05;
      const angle = i * goldenAngle;
      let ex = centerX + Math.cos(angle) * radius;
      let ez = centerZ + Math.sin(angle) * radius * 0.92;
      if (variant === 'shield' || variant === 'tank') ez += 1.8;
      if (variant === 'gunner' || variant === 'cryo' || variant === 'drone') ez -= 1.8;
      if (variant === 'sniper') ez -= 3.2;
      ex = Math.max(-HALF_TRACK + 1.0, Math.min(HALF_TRACK - 1.0, ex));

      const mesh = createSoldierMesh({ team: 'enemy', variant });
      mesh.position.set(ex, 0, ez);
      this.worldGroup.add(mesh);

      const speedMap = {
        normal: 4.1 + Math.random() * 0.7,
        runner: 7.2 + Math.random() * 1.0,
        bomber: 5.4 + Math.random() * 0.6,
        shield: 2.8,
        gunner: 2.4,
        cryo: 2.6,
        drone: 3.4,
        sniper: 1.4,
        brute: 3.0,
        tank: 2.0
      };
      const radiusMap = {
        normal: 0.48,
        runner: 0.44,
        bomber: 0.54,
        shield: 0.65,
        gunner: 0.5,
        cryo: 0.56,
        drone: 0.68,
        sniper: 0.52,
        brute: 0.74,
        tank: 1.1
      };

      this.enemies.push({
        mesh,
        variant,
        x: ex,
        z: ez,
        hp,
        maxHp: hp,
        radius: radiusMap[variant] || 0.5,
        speed: speedMap[variant] || 4.0,
        weavePhase: Math.random() * Math.PI * 2,
        runPhase: Math.random() * Math.PI * 2,
        fireCooldown: 1.3 + Math.random() * 1.1,
        sniperState: 'cooldown',
        sniperTimer: 0.7 + Math.random() * 0.7,
        lockedX: ex,
        flashTimer: 0,
        clashCooldown: 0,
        alive: true
      });
    }
  }

  _spawnBoss(z, maxHp, profile, isMini = false) {
    const mesh = createSoldierMesh({
      team: 'enemy',
      variant: 'boss',
      bossType: profile.type
    });
    if (isMini) mesh.scale.setScalar(0.76);
    mesh.position.set(0, 0, z);
    this.worldGroup.add(mesh);

    this.enemies.push({
      mesh,
      variant: 'boss',
      bossType: profile.type,
      bossName: isMini ? `MINI ${profile.name}` : profile.name,
      bossHint: profile.hint,
      isMini,
      x: 0,
      z,
      hp: maxHp,
      maxHp,
      radius: isMini ? 1.3 : profile.type === 'overlord' ? 2.1 : 1.65,
      speed: isMini ? 2.5 : profile.type === 'overlord' ? 1.6 : 2.0,
      runPhase: 0,
      attackCooldown: 2.0,
      attackCycle: 0,
      flashTimer: 0,
      clashCooldown: 0,
      alive: true
    });
  }

  _spawnEnemyOrb(x, y, z, vx, vz, colorHex = 0xff2a3c) {
    for (let i = 0; i < this.enemyBullets.length; i++) {
      const eb = this.enemyBullets[i];
      if (!eb.active) {
        eb.active = true;
        eb.x = x;
        eb.y = y;
        eb.z = z;
        eb.vx = vx;
        eb.vz = vz;
        eb.life = 3.2;
        eb.mesh.material.color.setHex(colorHex);
        eb.mesh.position.set(x, y, z);
        eb.mesh.visible = true;
        return;
      }
    }
  }

  _spawnBossShockwave(x, z, colorHex = 0xff3b3b) {
    const mesh = createShockwaveRingMesh(colorHex);
    mesh.position.set(x, 0.25, z);
    this.worldGroup.add(mesh);
    soundFX.playBossShockwave();
    this._triggerShake(0.28, 0.2);
    this._flashLight(x, 1.4, z, colorHex, 8, 0.2);

    this.shockwaves.push({
      mesh,
      x,
      z,
      radius: 1.2,
      maxRadius: 20,
      speed: 14.2,
      hitDone: false
    });
  }

  _syncVisualSoldiers(instant = false) {
    const weapon = getWeaponByLevel(this.weaponLevel);
    const desiredVisual = Math.min(MAX_VISUAL_SOLDIERS, Math.max(0, this.squadCount));
    const eliteCount = Math.max(0, this.squadCount - MAX_VISUAL_SOLDIERS);

    while (this.soldiers.length < desiredVisual) {
      const idx = this.soldiers.length;
      const mesh = createSoldierMesh({
        team: 'player',
        weaponId: weapon.id,
        elite: idx < eliteCount
      });
      const offset = this._formationOffset(idx);
      const sx = this.squadX + offset.x;
      const sz = this.playerZ + offset.z;
      mesh.position.set(sx, this.jumpY, sz);
      if (!instant) mesh.scale.setScalar(0.2);
      this.worldGroup.add(mesh);

      this.soldiers.push({
        mesh,
        x: sx,
        z: sz,
        scale: instant ? 1 : 0.2,
        runPhase: Math.random() * Math.PI * 2,
        fireCooldown: Math.random() * (1 / weapon.fireRate),
        muzzleTimer: 0,
        recoil: 0
      });
    }

    while (this.soldiers.length > desiredVisual) {
      const removed = this.soldiers.pop();
      this._spawnBloodSpray(removed.x, 1.0 + this.jumpY, removed.z, 10, 0.9);
      this._spawnBloodDecal(removed.x, removed.z, 0.95);
      this._spawnFallenCorpse(removed.mesh, removed.x, removed.z, true);
    }

    this._clampTargetX();
  }

  _formationOffset(index) {
    if (index === 0) return { x: 0, z: 0 };
    const goldenAngle = 2.39996323;
    const r = Math.sqrt(index) * 0.72;
    const theta = index * goldenAngle;
    return {
      x: Math.cos(theta) * r * 1.12,
      z: Math.sin(theta) * r * 0.95
    };
  }

  _setAllWeapons(level) {
    this.weaponLevel = Math.max(1, Math.min(WEAPON_TIERS.length, level));
    const weapon = getWeaponByLevel(this.weaponLevel);
    for (const s of this.soldiers) {
      swapSoldierWeapon(s.mesh, weapon.id);
      s.scale = 1.22;
    }
  }

  _spawnBullet(x, y, z, vx, vz, damage, weapon, isOverdrive, isCrit) {
    for (let i = 0; i < this.bullets.length; i++) {
      const b = this.bullets[i];
      if (!b.active) {
        b.active = true;
        b.x = x;
        b.y = y;
        b.z = z;
        b.vx = vx;
        b.vz = vz;
        b.damage = damage;
        b.isCrit = isCrit;
        b.life = 1.25;
        b.mesh.position.set(x, y, z);
        const sMul = isOverdrive || isCrit ? 1.35 : 1.0;
        b.mesh.scale.set(
          weapon.bulletScale[0] * sMul,
          weapon.bulletScale[1] * sMul,
          weapon.bulletScale[2] * (isOverdrive ? 1.45 : 1.0)
        );
        b.mesh.material.color.setHex(isOverdrive ? 0xffea00 : isCrit ? 0xff5500 : weapon.bulletColor);
        b.mesh.visible = true;
        return;
      }
    }
  }

  _triggerShake(intensity = 0.25, duration = 0.16) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  _killSpecificSoldier(soldierIndex) {
    const s = this.soldiers[soldierIndex];
    if (!s) return;

    const unitWeight = Math.max(1, Math.round(this.squadCount / Math.max(1, this.soldiers.length)));
    this.squadCount = Math.max(0, this.squadCount - unitWeight);

    this._spawnBloodDecal(s.x, s.z, 1.15);
    this._spawnBloodSpray(s.x, 1.0 + this.jumpY, s.z, 14, 1.1);
    this._spawnGoreChunks(s.x, 1.0 + this.jumpY, s.z, 4, 1.0);
    this._spawnFallenCorpse(s.mesh, s.x, s.z, true);

    this.soldiers.splice(soldierIndex, 1);

    if (this.callbacks.onDamageFlash) this.callbacks.onDamageFlash();

    if (this.squadCount < this.soldiers.length) {
      this._syncVisualSoldiers(true);
    }
  }

  _damageSquad(amount, hitX, hitZ, feedbackMsg = null) {
    soundFX.playSquadHit();
    this._triggerShake(0.28, 0.18);
    this._spawnBloodSpray(hitX, 1.0 + this.jumpY, hitZ, 12, 1.0);
    this._spawnBloodDecal(hitX, hitZ, 1.05);
    if (this.callbacks.onDamageFlash) this.callbacks.onDamageFlash();

    this.squadCount = Math.max(0, this.squadCount - amount);
    this._syncVisualSoldiers(true);

    if (feedbackMsg && this.callbacks.onGateFeedback) {
      this.callbacks.onGateFeedback({ correct: false, text: feedbackMsg, streak: 0 });
    }

    this._emitHudState(true);
    if (this.squadCount <= 0) {
      this._triggerGameOver();
    }
  }

  _getLaneSide(lanes = 2) {
    if (lanes === 3) {
      if (this.squadX < -TRACK_WIDTH / 6) return 'left';
      if (this.squadX > TRACK_WIDTH / 6) return 'right';
      return 'center';
    }
    return this.squadX < 0 ? 'left' : 'right';
  }

  _handleGateCross(gate) {
    gate.triggered = true;
    const chosenSide = this._getLaneSide(gate.problem.lanes || 2);
    gate.chosenSide = chosenSide;
    const isCorrect = chosenSide === gate.problem.correctSide;

    this.totalAnswers += 1;
    gate.mesh.userData.setPanelOutcome(chosenSide, isCorrect);

    const burstX =
      gate.problem.lanes === 3
        ? chosenSide === 'left'
          ? -TRACK_WIDTH / 3
          : chosenSide === 'right'
            ? TRACK_WIDTH / 3
            : 0
        : chosenSide === 'left'
          ? -HALF_TRACK / 2
          : HALF_TRACK / 2;

    if (isCorrect) {
      this.correctAnswers += 1;
      this.streak += 1;
      const scoreMul = this.overdriveTimer > 0 ? 2 : 1;
      this.score += (100 + this.streak * 25) * scoreMul;
      this._addAirstrikeCharge(18);
      this._flashLight(burstX, 2.2, gate.z, 0x22c55e, 7, 0.22);

      let triggeredOverdrive = false;
      if (this.streak >= 3) {
        this.overdriveTimer = 6.5;
        triggeredOverdrive = true;
        soundFX.playOverdrive();
      }

      const reward = gate.reward;
      if (reward.type === 'weapon') {
        this._setAllWeapons(reward.nextLevel);
        if (!triggeredOverdrive) soundFX.playCorrectGate(true);
      } else if (reward.type === 'overcharge') {
        this.damageMultiplier += reward.amount;
        if (!triggeredOverdrive) soundFX.playCorrectGate(true);
      } else if (reward.type === 'airstrike') {
        this._addAirstrikeCharge(reward.amount || 40);
        if (!triggeredOverdrive) soundFX.playCorrectGate(true);
      } else if (reward.type === 'multiply') {
        this.squadCount = Math.min(150, this.squadCount * reward.factor);
        this._syncVisualSoldiers(false);
        if (!triggeredOverdrive) soundFX.playCorrectGate(false);
      } else {
        this.squadCount = Math.min(150, this.squadCount + reward.amount);
        this._syncVisualSoldiers(false);
        if (!triggeredOverdrive) soundFX.playCorrectGate(false);
      }

      this._spawnBurst(burstX, 1.9, gate.z, 0x22c55e, 18, 1.35);
      this._spawnBurst(burstX, 2.3, gate.z, 0xfde047, 16, 1.45);

      if (this.callbacks.onGateFeedback) {
        this.callbacks.onGateFeedback({
          correct: true,
          text: triggeredOverdrive ? `⚡ OVERDRIVE! ${reward.popupText}` : reward.popupText,
          streak: this.streak
        });
      }
    } else {
      this.streak = 0;
      this.overdriveTimer = 0;
      soundFX.playWrongGate();
      soundFX.playSquadHit();
      this._triggerShake(0.38, 0.24);
      this._flashLight(burstX, 2.2, gate.z, 0xdc2626, 8, 0.25);
      this._spawnBurst(burstX, 1.8, gate.z, 0xdc2626, 20, 1.3);
      if (this.callbacks.onDamageFlash) this.callbacks.onDamageFlash();

      const troopLoss = Math.max(2, Math.ceil(this.squadCount * 0.35));
      const actualLoss = Math.min(this.squadCount, troopLoss);
      this.squadCount = Math.max(0, this.squadCount - actualLoss);

      let weaponPenaltyMsg = '';
      if (this.weaponLevel > 1) {
        this._setAllWeapons(this.weaponLevel - 1);
        weaponPenaltyMsg = ' & WEAPON DOWN!';
      } else if (this.damageMultiplier > 1.0) {
        this.damageMultiplier = Math.max(1.0, this.damageMultiplier - 0.2);
        weaponPenaltyMsg = ' & POWER -20%!';
      }

      this._syncVisualSoldiers(true);

      if (this.callbacks.onGateFeedback) {
        this.callbacks.onGateFeedback({
          correct: false,
          text: `WRONG! (${gate.problem.correctAnswer}) · -${actualLoss} TROOPS${weaponPenaltyMsg}`,
          streak: 0
        });
      }

      if (this.squadCount <= 0) {
        this._triggerGameOver();
        return;
      }
    }

    // Trigger exciting Mid-Run Events (Blackout Ambush / Convoy Raid / Math Blitz) every 3rd main gate!
    if (!gate.isBlitz) {
      this.gatesCrossedThisRun += 1;
      if (this.gatesCrossedThisRun >= 2 && this.gatesCrossedThisRun % 3 === 2 && !this.activeEvent) {
        this._triggerMidRunEvent();
      }
    }

    this._emitHudState(true);
  }

  _animateHumanRun(ud, phase, speedMul = 1, keepArmsAiming = false) {
    if (!ud.leftLegPivot || !ud.rightLegPivot) return;
    const swing = Math.sin(phase) * 0.78 * speedMul;
    ud.leftLegPivot.rotation.x = swing;
    ud.rightLegPivot.rotation.x = -swing;

    if (ud.leftKneePivot && ud.rightKneePivot) {
      ud.leftKneePivot.rotation.x = Math.max(0, -Math.sin(phase - 0.45)) * 1.05;
      ud.rightKneePivot.rotation.x = Math.max(0, Math.sin(phase - 0.45)) * 1.05;
    }

    if (!keepArmsAiming && ud.leftArmPivot && ud.rightArmPivot) {
      ud.leftArmPivot.rotation.x = -swing * 0.7;
      ud.rightArmPivot.rotation.x = swing * 0.7;
    }

    // Natural athletic sprint bounce + slight forward lean
    ud.bodyRoot.position.y = Math.abs(Math.sin(phase)) * 0.095;
    ud.bodyRoot.rotation.x = -0.07 * speedMul;
    if (ud.headGroup) {
      ud.headGroup.rotation.x = 0.06 * speedMul; // Keep human eyes locked straight ahead!
    }
  }

  _updatePlaying(dt) {
    if (this.overdriveTimer > 0) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    }
    const isOverdrive = this.overdriveTimer > 0;

    // 1. Lateral steering
    const keySpeed = 13.5;
    if (this.keys.left) this.targetX -= keySpeed * dt;
    if (this.keys.right) this.targetX += keySpeed * dt;
    this._clampTargetX();

    this.squadX += (this.targetX - this.squadX) * Math.min(1, dt * 16);

    // 2. Jump physics
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (!this.isGrounded) {
      this.jumpVy -= 33.5 * dt;
      this.jumpY += this.jumpVy * dt;
      if (this.jumpY <= 0) {
        this.jumpY = 0;
        this.jumpVy = 0;
        this.isGrounded = true;
        this._spawnCloudVFX({
          x: this.squadX,
          y: 0.15,
          z: this.playerZ,
          colorHex: 0xb8b2a8,
          count: 3,
          startScale: 0.4,
          endScale: 1.4,
          life: 0.3,
          rise: 0.5,
          spread: 0.7,
          opacity: 0.38
        });
        if (this.jumpBufferTimer > 0) this._executeJump();
      }
    }

    // 3. Forward movement + Mid-Run Event updates (Blitz speed, Blackout spotlight, Convoy Truck!)
    let eventSpeedMul = 1.0;
    if (this.activeEvent) {
      this.activeEvent.timer -= dt;
      if (this.activeEvent.type === 'blitz') {
        eventSpeedMul = 1.26;
      } else if (this.activeEvent.type === 'blackout' && this.searchLight) {
        const sweepX = Math.sin(this.elapsedTime * 1.45) * 4.8;
        this.searchLight.position.set(sweepX * 0.4, 19, this.playerZ - 16);
        this.searchLight.target.position.set(sweepX, 0.5, this.playerZ - 26);
        this.searchLight.target.updateMatrixWorld();
      }
      if (this.activeEvent.timer <= 0) {
        this._endActiveEvent(false);
      }
    }

    const speedFactor = Math.min(1.42, 1 + Math.abs(this.playerZ) / 980);
    this.playerZ -= this.forwardSpeed * speedFactor * eventSpeedMul * dt;

    // Update Armored Convoy Loot Truck!
    if (this.convoyTruck && this.convoyTruck.alive) {
      const ct = this.convoyTruck;
      ct.z = this.playerZ - 19;
      ct.weavePhase += dt * 1.35;
      ct.x = Math.sin(ct.weavePhase) * 3.3;
      ct.mesh.position.set(ct.x, 0, ct.z);
      if (ct.flashTimer > 0) {
        ct.flashTimer -= dt;
        if (ct.flashTimer <= 0) ct.mesh.userData.trailer.material = ct.mesh.userData.origMat;
      }
      ct.mineTimer -= dt;
      if (ct.mineTimer <= 0) {
        ct.mineTimer = 1.45;
        this._spawnProximityMine(ct.z + 2.6, ct.x);
      }
    }

    while (this.nextEndlessSpawnZ > this.playerZ - 260) {
      this._spawnNextEndlessSegment();
    }
    // Rotate Endless biome smoothly every 320 units!
    const biomeIdx = Math.floor(Math.abs(this.playerZ) / 320) % BIOME_CYCLE.length;
    const targetBiome = BIOME_CYCLE[biomeIdx];
    if (targetBiome !== this.currentBiome) {
      this._applyBiome(targetBiome);
    }

    // 4. Update player soldiers: formation, realistic human run animation, Overdrive auto-fire
    const weapon = getWeaponByLevel(this.weaponLevel);
    const effectiveFireRate = weapon.fireRate * (isOverdrive ? 1.35 : 1.0);
    const dpsMultiplier =
      (this.soldiers.length > 0 ? this.squadCount / this.soldiers.length : 1) *
      this.damageMultiplier;

    let firedAnyShot = false;
    for (let i = 0; i < this.soldiers.length; i++) {
      const s = this.soldiers[i];
      const offset = this._formationOffset(i);
      const goalX = Math.max(-HALF_TRACK + 0.65, Math.min(HALF_TRACK - 0.65, this.squadX + offset.x));
      const goalZ = this.playerZ + offset.z;

      s.x += (goalX - s.x) * Math.min(1, dt * 12);
      s.z += (goalZ - s.z) * Math.min(1, dt * 15);

      s.scale += (1 - s.scale) * Math.min(1, dt * 10);
      s.mesh.scale.setScalar(s.scale);

      const ud = s.mesh.userData;
      if (ud.isRiggedGltf && ud.mixer) {
        // Real Mixamo skeletal Run animation (slows slightly mid-jump for realistic hangtime!)
        ud.mixer.update(dt * (this.isGrounded ? 1.28 : 0.32));
        ud.bodyRoot.position.y = 0;
      } else if (!this.isGrounded) {
        if (ud.leftLegPivot && ud.rightLegPivot) {
          ud.leftLegPivot.rotation.x = 0.68;
          ud.rightLegPivot.rotation.x = -0.3;
        }
        if (ud.leftKneePivot && ud.rightKneePivot) {
          ud.leftKneePivot.rotation.x = 0.85;
          ud.rightKneePivot.rotation.x = 0.55;
        }
        ud.bodyRoot.position.y = 0;
      } else {
        s.runPhase += dt * 14.5;
        this._animateHumanRun(ud, s.runPhase, 1.0, true);
      }

      const lean = Math.max(-0.2, Math.min(0.2, (this.targetX - this.squadX) * 0.12));
      ud.bodyRoot.rotation.z = -lean;

      if (ud.weaponMesh && ud.weaponMesh.userData.rotaryBarrels) {
        ud.weaponMesh.userData.rotaryBarrels.rotation.z += dt * 26;
      }

      if (s.recoil > 0) s.recoil = Math.max(0, s.recoil - dt * 5.0);
      if (ud.weaponHolder) ud.weaponHolder.position.z = (ud.isRiggedGltf ? -0.34 : -0.28) + s.recoil * 0.09;
      if (s.muzzleTimer > 0) {
        s.muzzleTimer -= dt;
        if (s.muzzleTimer <= 0 && ud.weaponMesh && ud.weaponMesh.userData.muzzle) {
          ud.weaponMesh.userData.muzzle.visible = false;
        }
      }

      s.mesh.position.set(s.x, this.jumpY, s.z);

      s.fireCooldown -= dt;
      if (s.fireCooldown <= 0) {
        s.fireCooldown = 1 / effectiveFireRate;
        s.recoil = 1;
        s.muzzleTimer = 0.045;
        firedAnyShot = true;
        if (ud.weaponMesh && ud.weaponMesh.userData.muzzle) {
          ud.weaponMesh.userData.muzzle.visible = true;
          ud.weaponMesh.userData.muzzle.rotation.y = Math.random() * Math.PI * 2;
        }

        this._spawnShellCasing(s.x, 1.26 + this.jumpY, s.z - 0.25);

        const isCrit = false;
        const dmg = weapon.damage * dpsMultiplier * (isOverdrive ? 1.25 : 1.0);

        const pellets = weapon.pellets;
        for (let p = 0; p < pellets; p++) {
          const frac = pellets === 1 ? 0 : p / (pellets - 1) - 0.5;
          const angle = frac * weapon.spread * 2 + (Math.random() - 0.5) * weapon.spread * 0.4;
          const vx = Math.sin(angle) * weapon.bulletSpeed;
          const vz = -Math.cos(angle) * weapon.bulletSpeed;
          this._spawnBullet(
            s.x + 0.12,
            1.26 + this.jumpY * 0.45,
            s.z - 0.85,
            vx,
            vz,
            dmg,
            weapon,
            isOverdrive,
            isCrit
          );
        }
        soundFX.playShot(weapon.id);
      }
    }

    // Dynamic muzzle light flash + subtle gunsmoke wisps when squad is firing!
    if (firedAnyShot && this.soldiers.length > 0 && Math.random() < 0.35) {
      this._flashLight(this.squadX, 1.5 + this.jumpY, this.playerZ - 1.4, isOverdrive ? 0xffd700 : 0xffaa44, 4.5, 0.08);
      if (Math.random() < 0.25) {
        this._spawnCloudVFX({
          x: this.squadX + (Math.random() - 0.5) * 1.4,
          y: 1.35 + this.jumpY,
          z: this.playerZ - 1.1,
          colorHex: 0xd4d4d8,
          count: 1,
          startScale: 0.25,
          endScale: 0.95,
          life: 0.32,
          rise: 1.0,
          spread: 0.3,
          opacity: 0.26
        });
      }
    }

    // 5. Update Math Gates
    for (let i = this.gates.length - 1; i >= 0; i--) {
      const g = this.gates[i];
      if (g.mesh.userData.header) {
        g.mesh.userData.header.position.y =
          g.mesh.userData.headerBaseY + Math.sin(this.elapsedTime * 3.2 + i) * 0.14;
      }

      if (!g.triggered && this.playerZ <= g.z + 0.35) {
        this._handleGateCross(g);
        if (this.state !== 'playing') return;
      }

      if (g.triggered) {
        g.fadeTimer += dt;
        const panel = g.mesh.userData.panelsBySide
          ? g.mesh.userData.panelsBySide[g.chosenSide]
          : g.chosenSide === 'left'
            ? g.mesh.userData.leftPanel
            : g.mesh.userData.rightPanel;
        if (panel) {
          panel.position.y += dt * 4.8;
          panel.scale.multiplyScalar(Math.max(0.01, 1 - dt * 3.5));
        }
      }

      if (g.z > this.playerZ + 28) {
        if (g.mesh.userData.disposeTextures) g.mesh.userData.disposeTextures();
        this.worldGroup.remove(g.mesh);
        this.gates.splice(i, 1);
      }
    }

    // 6. Update Obstacles — EVERY INDIVIDUAL TROOP THAT HITS AN OBSTACLE DIES!
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];

      if (obs.type === 'sawblade') {
        obs.phase += dt * obs.speed;
        obs.x = Math.sin(obs.phase) * obs.range;
        obs.mesh.userData.bladeGroup.position.x = obs.x;
        obs.mesh.userData.bladeGroup.rotation.z -= dt * 12;
      } else if (obs.type === 'pillar') {
        obs.mesh.userData.spinner.rotation.y += dt * 4.0;
      }

      if (Math.abs(obs.z - this.playerZ) < 6.5 && this.jumpY < obs.jumpClearY) {
        let killedThisFrame = 0;

        for (let sIdx = this.soldiers.length - 1; sIdx >= 0; sIdx--) {
          const s = this.soldiers[sIdx];
          if (Math.abs(s.z - obs.z) > 0.72) continue;

          let hit = false;
          if (obs.type === 'sawblade') hit = Math.abs(s.x - obs.x) < 1.18;
          else if (obs.type === 'hurdle') hit = Math.abs(s.x - obs.x) < obs.halfW + 0.25;
          else if (obs.type === 'pillar') {
            const dx = s.x - obs.x;
            const dz = s.z - obs.z;
            hit = dx * dx + dz * dz < (obs.radius + 0.36) ** 2;
          }

          if (hit) {
            this._killSpecificSoldier(sIdx);
            killedThisFrame++;
          }
        }

        if (killedThisFrame > 0) {
          soundFX.playSquadHit();
          this._triggerShake(0.32, 0.18);
          this._emitHudState(true);
          if (this.squadCount <= 0) {
            this._triggerGameOver();
            return;
          }
        }
      }

      if (obs.z > this.playerZ + 22) {
        if (obs.mesh.userData.disposeTexture) obs.mesh.userData.disposeTexture();
        this.worldGroup.remove(obs.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // 7. Update Airstrike Jet Flybys & Carpet Bombs!
    for (let i = this.airstrikeEvents.length - 1; i >= 0; i--) {
      const as = this.airstrikeEvents[i];
      as.z -= as.speed * dt;
      as.jets[0].position.z = as.z;
      as.jets[1].position.z = as.z + 4;

      while (as.nextBombIdx < as.bombPoints.length && as.z <= as.bombPoints[as.nextBombIdx]) {
        const bz = as.bombPoints[as.nextBombIdx++];
        if (bz >= as.sectionFrontZ - 2) {
          for (const bx of [-2.8, 0, 2.8]) {
            this._spawnExplosion(bx, 0.4, bz, 1.35);
          }
          this._triggerShake(0.45, 0.22);

          // Blast all enemies inside the current section near this carpet bomb line!
          for (const e of this.enemies) {
            if (!e.alive || e.z < as.sectionFrontZ) continue;
            if (Math.abs(e.z - bz) < 11) {
              e.hp -= e.variant === 'boss' ? 24 : 30;
              e.flashTimer = 0.1;
              setSoldierHitFlash(e.mesh, true);
              if (e.mesh.userData.hpBar) updateHealthBar(e.mesh.userData.hpBar, e.hp / e.maxHp);
              if (e.hp <= 0) this._killEnemy(e, as.sectionFrontZ);
            }
          }
        }
      }

      if (as.z < this.playerZ - 140) {
        for (const j of as.jets) this.worldGroup.remove(j);
        this.airstrikeEvents.splice(i, 1);
      }
    }

    // 8. Update Boss Shockwave Rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += sw.speed * dt;
      sw.mesh.scale.set(sw.radius, sw.radius, 1);
      sw.mesh.material.opacity = Math.max(0, 1 - sw.radius / sw.maxRadius);

      if (!sw.hitDone && this.jumpY < 0.75) {
        const dist = Math.hypot(this.squadX - sw.x, this.playerZ - sw.z);
        if (Math.abs(dist - sw.radius) < 0.7) {
          sw.hitDone = true;
          const loss = Math.min(2, Math.max(1, Math.floor(this.squadCount * 0.18)));
          this._damageSquad(loss, this.squadX, this.playerZ, 'JUMP OVER SHOCKWAVE!');
          if (this.state !== 'playing') return;
        }
      }

      if (sw.radius >= sw.maxRadius) {
        this.worldGroup.remove(sw.mesh);
        this.shockwaves.splice(i, 1);
      }
    }

    // 9. Update Enemy Projectiles
    for (let i = 0; i < this.enemyBullets.length; i++) {
      const eb = this.enemyBullets[i];
      if (!eb.active) continue;
      eb.x += eb.vx * dt;
      eb.z += eb.vz * dt;
      eb.life -= dt;
      eb.mesh.position.set(eb.x, eb.y, eb.z);
      eb.mesh.rotation.y += dt * 8;

      if (eb.life <= 0 || eb.z > this.playerZ + 12 || Math.abs(eb.x) > HALF_TRACK + 2) {
        eb.active = false;
        eb.mesh.visible = false;
        continue;
      }

      if (this.jumpY < 1.1 && Math.abs(eb.z - this.playerZ) < 4.5) {
        for (let sIdx = this.soldiers.length - 1; sIdx >= 0; sIdx--) {
          const s = this.soldiers[sIdx];
          const dx = eb.x - s.x;
          const dz = eb.z - s.z;
          if (dx * dx + dz * dz < 0.72 * 0.72) {
            eb.active = false;
            eb.mesh.visible = false;
            this._killSpecificSoldier(sIdx);
            soundFX.playSquadHit();
            this._triggerShake(0.22, 0.14);
            this._emitHudState(true);
            if (this.squadCount <= 0) {
              this._triggerGameOver();
              return;
            }
            break;
          }
        }
      }
    }

    // Nearest untriggered gate separates combat sections!
    const activeGate = this._getNextUpcomingGate();
    const sectionFrontZ = activeGate ? activeGate.z : -9999999;

    // 10. Update Present Upgrade Boxes, Explosive Fuel Barrels & Proximity Mines
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const cr = this.crates[i];
      if (!cr.alive || cr.z > this.playerZ + 18) {
        if (cr.mesh.userData.disposeTexture) cr.mesh.userData.disposeTexture();
        this.worldGroup.remove(cr.mesh);
        this.crates.splice(i, 1);
        continue;
      }
      if (cr.mesh.userData.giftRoot) {
        cr.mesh.userData.giftRoot.position.y = Math.sin(this.elapsedTime * 3.8 + cr.phase) * 0.1;
        cr.mesh.userData.giftRoot.rotation.y = Math.sin(this.elapsedTime * 1.8 + cr.phase) * 0.2;
      }
      if (cr.flashTimer > 0) {
        cr.flashTimer -= dt;
        if (cr.flashTimer <= 0) cr.mesh.userData.box.material = cr.mesh.userData.origMat;
      }
    }

    // Explosive Fuel Barrels (flash recovery + player collision!)
    for (let i = this.barrels.length - 1; i >= 0; i--) {
      const br = this.barrels[i];
      if (!br.alive || br.z > this.playerZ + 18) {
        if (br.alive) this.worldGroup.remove(br.mesh);
        this.barrels.splice(i, 1);
        continue;
      }
      if (br.flashTimer > 0) {
        br.flashTimer -= dt;
        if (br.flashTimer <= 0) br.mesh.userData.body.material = br.mesh.userData.origMat;
      }
      if (this.jumpY < 1.15 && Math.abs(br.z - this.playerZ) < 4.5) {
        for (let sIdx = this.soldiers.length - 1; sIdx >= 0; sIdx--) {
          const s = this.soldiers[sIdx];
          if (Math.hypot(s.x - br.x, s.z - br.z) < 0.92) {
            this._detonateFuelBarrel(br, sectionFrontZ);
            this._killSpecificSoldier(sIdx);
            this._emitHudState(true);
            if (this.squadCount <= 0) {
              this._triggerGameOver();
              return;
            }
            break;
          }
        }
      }
    }

    // Blinking Proximity Road Mines (jump over or dodge!)
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const mn = this.mines[i];
      const pulse = 1 + Math.sin(this.elapsedTime * 16 + i) * 0.25;
      if (mn.mesh.userData.core) mn.mesh.userData.core.scale.setScalar(pulse);
      if (this.jumpY < 0.75 && Math.abs(mn.z - this.playerZ) < 4.0) {
        let blew = false;
        for (let sIdx = this.soldiers.length - 1; sIdx >= 0; sIdx--) {
          const s = this.soldiers[sIdx];
          if (Math.hypot(s.x - mn.x, s.z - mn.z) < 0.85) {
            blew = true;
            this._killSpecificSoldier(sIdx);
          }
        }
        if (blew) {
          mn.alive = false;
          soundFX.playBarrelBoom();
          this._spawnExplosion(mn.x, 0.4, mn.z, 1.0);
          this._triggerShake(0.32, 0.18);
          this._emitHudState(true);
          if (this.squadCount <= 0) {
            this._triggerGameOver();
            return;
          }
        }
      }
      if (!mn.alive || mn.z > this.playerZ + 18) {
        this.worldGroup.remove(mn.mesh);
        this.mines.splice(i, 1);
      }
    }

    // 11. Update Player Bullets (ONLY affects current gate section: Convoy, Barrels, Present Boxes & Enemies!)
    for (let i = 0; i < this.bullets.length; i++) {
      const b = this.bullets[i];
      if (!b.active) continue;

      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.life -= dt;

      if (activeGate && b.z <= sectionFrontZ + 0.18) {
        b.active = false;
        b.mesh.visible = false;
        if (Math.random() < 0.25) {
          this._spawnBurst(b.x, b.y, sectionFrontZ + 0.16, 0x38bdf8, 2, 0.32);
        }
        continue;
      }

      if (b.life <= 0 || Math.abs(b.x) > HALF_TRACK + 2 || b.z < this.playerZ - 82) {
        b.active = false;
        b.mesh.visible = false;
        continue;
      }

      b.mesh.position.set(b.x, b.y, b.z);

      let consumed = false;

      // 11a. Check Convoy Loot Truck!
      if (this.convoyTruck && this.convoyTruck.alive) {
        const ct = this.convoyTruck;
        if (Math.abs(b.z - ct.z) < 2.6 && Math.abs(b.x - ct.x) < 1.65) {
          b.active = false;
          b.mesh.visible = false;
          consumed = true;
          ct.hp -= b.damage;
          ct.flashTimer = 0.06;
          ct.mesh.userData.trailer.material = sharedMaterials.hitFlashMat;
          updateHealthBar(ct.mesh.userData.hpBar, ct.hp / ct.maxHp);
          this._spawnBurst(b.x, b.y, b.z, 0xfacc15, 3, 0.7);
          if (ct.hp <= 0) {
            ct.alive = false;
            soundFX.playBarrelBoom();
            soundFX.playCorrectGate(true);
            this._spawnExplosion(ct.x, 1.4, ct.z, 2.2);
            this._triggerShake(0.55, 0.35);
            this.score += 500;
            this.squadCount = Math.min(150, this.squadCount + 4);
            this._syncVisualSoldiers(false);
            this._addAirstrikeCharge(50);
            this.worldGroup.remove(ct.mesh);
            this.convoyTruck = null;
            this._endActiveEvent(true);
            if (this.callbacks.onGateFeedback) {
              this.callbacks.onGateFeedback({
                correct: true,
                text: '🚚 CONVOY DESTROYED! +4 TROOPS & +500!',
                streak: this.streak
              });
            }
          }
        }
      }
      if (consumed) continue;

      // 11b. Check Explosive Red Fuel Barrels!
      for (let bIdx = 0; bIdx < this.barrels.length; bIdx++) {
        const br = this.barrels[bIdx];
        if (!br.alive || (activeGate && br.z < sectionFrontZ)) continue;
        if (Math.abs(b.z - br.z) < 0.72 && Math.abs(b.x - br.x) < 0.72) {
          b.active = false;
          b.mesh.visible = false;
          consumed = true;
          br.hp -= b.damage;
          br.flashTimer = 0.06;
          br.mesh.userData.body.material = sharedMaterials.hitFlashMat;
          this._spawnBurst(b.x, b.y, b.z, 0xff7b00, 4, 0.7);
          if (br.hp <= 0) {
            this._detonateFuelBarrel(br, sectionFrontZ);
          }
          break;
        }
      }
      if (consumed) continue;

      // 11c. Check Shoot-to-Open Present Upgrade Boxes!
      for (let cIdx = 0; cIdx < this.crates.length; cIdx++) {
        const cr = this.crates[cIdx];
        if (!cr.alive || (activeGate && cr.z < sectionFrontZ)) continue;
        if (Math.abs(b.z - cr.z) < 0.98 && Math.abs(b.x - cr.x) < 0.98) {
          b.active = false;
          b.mesh.visible = false;
          consumed = true;
          cr.hp -= b.damage;
          cr.flashTimer = 0.06;
          cr.mesh.userData.box.material = sharedMaterials.hitFlashMat;
          updateHealthBar(cr.mesh.userData.hpBar, cr.hp / cr.maxHp);
          this._spawnBurst(b.x, b.y, b.z, 0xfacc15, 3, 0.65);

          if (cr.hp <= 0) {
            cr.alive = false;
            soundFX.playCorrectGate(cr.kind === 'weapon' || cr.kind === 'damage');
            this._spawnBurst(cr.x, 0.9, cr.z, 0xfacc15, 18, 1.35);
            this._spawnBurst(cr.x, 1.2, cr.z, 0x22c55e, 14, 1.25);
            this._flashLight(cr.x, 1.5, cr.z, 0xfacc15, 7, 0.2);

            let rewardMsg = cr.label;
            if (cr.kind === 'troops') {
              this.squadCount = Math.min(150, this.squadCount + (cr.amount || 3));
              this._syncVisualSoldiers(false);
            } else if (cr.kind === 'weapon') {
              if (this.weaponLevel < WEAPON_TIERS.length) {
                this._setAllWeapons(this.weaponLevel + 1);
                rewardMsg = `${getWeaponByLevel(this.weaponLevel).name.toUpperCase()}!`;
              } else {
                this.damageMultiplier += 0.2;
                rewardMsg = '+20% DAMAGE!';
              }
            } else if (cr.kind === 'damage') {
              this.damageMultiplier += cr.amount || 0.2;
            } else {
              this._addAirstrikeCharge(cr.amount || 50);
            }

            if (this.callbacks.onGateFeedback) {
              this.callbacks.onGateFeedback({ correct: true, text: `🎁 PRESENT! ${rewardMsg}`, streak: this.streak });
            }
            this._emitHudState(true);
          }
          break;
        }
      }
      if (consumed) continue;

      // Check Enemies
      for (let j = 0; j < this.enemies.length; j++) {
        const e = this.enemies[j];
        if (!e.alive) continue;
        if (activeGate && e.z < sectionFrontZ) continue;

        const dz = b.z - e.z;
        const hitR = e.radius + 0.34;
        if (dz > hitR + 1.2 || dz < -hitR - 1.2) continue;

        const dx = b.x - e.x;
        if (dx * dx + dz * dz <= hitR * hitR) {
          b.active = false;
          b.mesh.visible = false;

          e.hp -= b.damage;
          e.flashTimer = 0.065;
          setSoldierHitFlash(e.mesh, true);
          e.z -= e.variant === 'boss' || e.variant === 'tank' ? 0.025 : e.variant === 'shield' ? 0.07 : 0.16;

          if (e.mesh.userData.hpBar) {
            updateHealthBar(e.mesh.userData.hpBar, e.hp / e.maxHp);
          }

          if (e.hp <= 0) {
            this._killEnemy(e, sectionFrontZ);
          } else if (e.variant === 'shield' || isMechanicalEnemy(e)) {
            soundFX.playShieldPing();
            this._spawnBurst(b.x, b.y, b.z, b.isCrit ? 0xff5500 : 0xfacc15, 4, 0.72);
          } else {
            this._spawnBloodSpray(b.x, b.y, b.z, b.isCrit ? 7 : 4, 0.65);
          }
          break;
        }
      }
    }

    // 12. Update Enemies & 6 Heavy Boss Archetypes
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        // Biological enemies became corpses; mechanical ones are removed directly!
        if (isMechanicalEnemy(e)) {
          this.worldGroup.remove(e.mesh);
        }
        this.enemies.splice(i, 1);
        continue;
      }

      if (e.flashTimer > 0) {
        e.flashTimer -= dt;
        if (e.flashTimer <= 0) setSoldierHitFlash(e.mesh, false);
      }
      if (e.clashCooldown > 0) e.clashCooldown -= dt;

      const ud = e.mesh.userData;

      if (ud.rotors) {
        for (const r of ud.rotors) r.rotation.y += dt * 28;
        const baseH = e.variant === 'boss' ? 2.7 : 1.75;
        ud.bodyRoot.position.y = baseH + Math.sin(this.elapsedTime * 3.8 + e.weavePhase) * 0.25;
      }
      if (ud.bombMesh) {
        const pulse = 1 + Math.sin(this.elapsedTime * 14 + e.weavePhase) * 0.12;
        ud.bombMesh.scale.setScalar(pulse);
      }

      const inCurrentSection = !activeGate || e.z >= sectionFrontZ;
      const distAhead = this.playerZ - e.z;

      if (inCurrentSection && distAhead < 68 && distAhead > -8) {
        // Enemy Laser Sniper holds back to aim and paint a red 3D laser beam down the lane!
        if (e.variant === 'sniper') {
          if (distAhead > 28) e.z += e.speed * dt;
          const beam = ud.laserBeam;
          if (distAhead > 10 && distAhead < 60) {
            e.sniperTimer -= dt;
            if (e.sniperState === 'cooldown') {
              if (beam) beam.visible = false;
              if (e.sniperTimer <= 0) {
                e.sniperState = 'tracking';
                e.sniperTimer = 0.65;
              }
            } else if (e.sniperState === 'tracking') {
              // Track player X gently with thin red beam
              e.x += Math.sign(this.squadX - e.x) * Math.min(Math.abs(this.squadX - e.x), 3.6 * dt);
              e.x = Math.max(-HALF_TRACK + 0.9, Math.min(HALF_TRACK - 0.9, e.x));
              if (beam) {
                beam.visible = true;
                beam.scale.set(1.0, 1.0, 1.0);
                beam.material.color.setHex(0xff1e38);
                beam.material.opacity = 0.65;
              }
              if (e.sniperTimer <= 0) {
                e.sniperState = 'locked';
                e.sniperTimer = 0.85;
                e.lockedX = e.x;
                soundFX.playSniperLock();
              }
            } else if (e.sniperState === 'locked') {
              // Locked lane warning flash before high-velocity shot!
              if (beam) {
                beam.visible = true;
                const flash = Math.sin(this.elapsedTime * 38) > 0;
                beam.scale.set(2.4, 2.4, 1.0);
                beam.material.color.setHex(flash ? 0xffffff : 0xff0022);
                beam.material.opacity = 0.95;
              }
              if (e.sniperTimer <= 0) {
                if (beam) beam.visible = false;
                soundFX.playSniperCrack();
                this._flashLight(e.x, 1.35, e.z + 1.0, 0xff2a3c, 7, 0.12);
                this._spawnEnemyOrb(e.x, 1.15, e.z + 1.2, 0, 42.0, 0xff1e38);
                e.sniperState = 'cooldown';
                e.sniperTimer = 2.3;
              }
            }
          } else if (beam) {
            beam.visible = false;
          }
        } else {
          e.z += e.speed * dt;
        }

        if (e.variant === 'runner' || e.variant === 'drone') {
          e.weavePhase += dt * (e.variant === 'drone' ? 2.8 : 4.2);
          const desiredX = this.squadX + Math.sin(e.weavePhase) * (e.variant === 'drone' ? 2.8 : 1.9);
          e.x += Math.sign(desiredX - e.x) * Math.min(Math.abs(desiredX - e.x), 3.2 * dt);
        } else if (distAhead < 34) {
          const pull =
            e.variant === 'boss'
              ? 1.5
              : e.variant === 'tank'
                ? 0.9
                : e.variant === 'shield'
                  ? 1.2
                  : 1.75;
          e.x += Math.sign(this.squadX - e.x) * Math.min(Math.abs(this.squadX - e.x), pull * dt);
        }
        e.x = Math.max(-HALF_TRACK + 0.9, Math.min(HALF_TRACK - 0.9, e.x));

        if (
          (e.variant === 'gunner' || e.variant === 'cryo' || e.variant === 'drone' || e.variant === 'tank') &&
          distAhead > 8 &&
          distAhead < 50
        ) {
          e.fireCooldown -= dt;
          if (e.fireCooldown <= 0) {
            const aimDx = this.squadX - e.x;
            const vx = Math.max(-4.2, Math.min(4.2, aimDx * 0.35));
            if (e.variant === 'cryo') {
              e.fireCooldown = 2.6 + Math.random() * 0.8;
              this._spawnEnemyOrb(e.x, 1.1, e.z + 0.8, vx - 1.4, 14.8, 0x38f2ff);
              this._spawnEnemyOrb(e.x, 1.1, e.z + 0.8, vx + 1.4, 14.8, 0x38f2ff);
            } else if (e.variant === 'drone') {
              e.fireCooldown = 2.1 + Math.random() * 0.7;
              this._spawnEnemyOrb(e.x, 1.1, e.z + 0.7, vx, 17.0, 0x22d3ee);
            } else if (e.variant === 'tank') {
              e.fireCooldown = 2.9 + Math.random() * 0.6;
              this._spawnEnemyOrb(e.x, 1.0, e.z + 1.3, vx * 0.6, 14.0, 0xff7b00);
              this._flashLight(e.x, 1.2, e.z + 1.4, 0xff7b00, 6, 0.14);
            } else {
              e.fireCooldown = 2.4 + Math.random() * 0.9;
              this._spawnEnemyOrb(e.x, 1.1, e.z + 0.8, vx, 15.5, 0xff2a3c);
            }
          }
        }

        if (e.variant === 'boss' && distAhead > 7 && distAhead < 56) {
          e.attackCooldown -= dt;
          if (e.attackCooldown <= 0) {
            e.attackCycle += 1;
            e.attackCooldown = e.isMini ? 3.2 : 2.55;

            if (e.bossType === 'warlord') {
              this._spawnBossShockwave(e.x, e.z, 0xff3b3b);
            } else if (e.bossType === 'mech') {
              const vxBase = Math.max(-4.5, Math.min(4.5, (this.squadX - e.x) * 0.4));
              this._spawnEnemyOrb(e.x - 1.0, 1.1, e.z + 1.2, vxBase - 1.2, 16.5, 0xff2a3c);
              this._spawnEnemyOrb(e.x + 1.0, 1.1, e.z + 1.2, vxBase + 1.2, 16.5, 0xff2a3c);
              soundFX.playBossShockwave();
            } else if (e.bossType === 'cyber') {
              if (e.attackCycle % 2 === 1) {
                this._spawnBossShockwave(e.x, e.z, 0xf43f5e);
              } else {
                for (const spread of [-2.8, 0, 2.8]) {
                  this._spawnEnemyOrb(e.x, 1.1, e.z + 1.2, spread, 16.0, 0xf065ff);
                }
                soundFX.playBossShockwave();
              }
            } else if (e.bossType === 'inferno') {
              if (e.attackCycle % 2 === 1) {
                this._spawnBossShockwave(e.x, e.z, 0xff7b00);
                for (const spread of [-2.2, 2.2]) {
                  this._spawnEnemyOrb(e.x, 1.1, e.z + 1.2, spread, 15.2, 0xff6b00);
                }
              } else {
                this._spawnCustomWave(e.z + 3.2, e.x, [{ variant: 'bomber', count: 2, hp: 2.2 }]);
                soundFX.playBossShockwave();
              }
            } else if (e.bossType === 'frost') {
              if (e.attackCycle % 2 === 1) {
                for (const spread of [-3.6, -1.2, 1.2, 3.6]) {
                  this._spawnEnemyOrb(e.x, 1.05, e.z + 1.2, spread, 15.5, 0x38f2ff);
                }
                soundFX.playBossShockwave();
              } else {
                this._spawnBossShockwave(e.x, e.z, 0x38f2ff);
              }
            } else if (e.bossType === 'overlord') {
              if (e.attackCycle % 2 === 1) {
                for (const spread of [-4.2, -2.1, 0, 2.1, 4.2]) {
                  this._spawnEnemyOrb(e.x, 1.1, e.z + 1.4, spread, 16.2, 0xfacc15);
                }
                soundFX.playBossShockwave();
              } else {
                this._spawnCustomWave(e.z + 3.5, e.x, [{ variant: 'drone', count: 2, hp: 2.8 }]);
                soundFX.playBossShockwave();
              }
            }
          }
        }

        e.runPhase += dt * (e.variant === 'boss' ? 8.0 : e.variant === 'runner' ? 16.5 : 12.5);
        const keepArms =
          e.variant === 'normal' ||
          e.variant === 'gunner' ||
          e.variant === 'cryo' ||
          e.variant === 'sniper' ||
          e.variant === 'bomber' ||
          (e.variant === 'boss' && (e.bossType === 'cyber' || e.bossType === 'frost'));
        this._animateHumanRun(ud, e.runPhase, 1.0, keepArms);
      }

      e.mesh.position.set(e.x, 0, e.z);

      if (inCurrentSection && e.clashCooldown <= 0 && Math.abs(e.z - this.playerZ) < 6.5) {
        const jumpHeightClear = e.variant === 'boss' ? 3.5 : e.variant === 'drone' ? 2.6 : 1.55;
        if (this.jumpY < jumpHeightClear) {
          for (let sIdx = this.soldiers.length - 1; sIdx >= 0; sIdx--) {
            const s = this.soldiers[sIdx];
            const dx = e.x - s.x;
            const dz = e.z - s.z;
            const clashR = e.radius + 0.42;
            if (dx * dx + dz * dz < clashR * clashR) {
              this._onEnemyClash(e, sIdx);
              if (this.state !== 'playing') return;
              break;
            }
          }
        }
      }

      if (e.z > this.playerZ + 18) {
        this.worldGroup.remove(e.mesh);
        this.enemies.splice(i, 1);
      }
    }
  }

  _killEnemy(e, sectionFrontZ = -9999999) {
    if (!e.alive) return;
    e.alive = false;
    const isBoss = e.variant === 'boss';
    const isBrute = e.variant === 'brute';
    const isTank = e.variant === 'tank';
    const isShield = e.variant === 'shield';
    const isBomber = e.variant === 'bomber';
    const mech = isMechanicalEnemy(e);
    const blackoutBonus = this.activeEvent && this.activeEvent.type === 'blackout' ? 1.5 : 1.0;
    const scoreMul = (this.overdriveTimer > 0 ? 2 : 1) * blackoutBonus;

    if (e.mesh.userData.laserBeam) {
      e.mesh.userData.laserBeam.visible = false;
    }

    this.kills += 1;
    const basePts = isBoss ? (e.isMini ? 300 : 600) : isTank ? 90 : isBrute ? 70 : isShield ? 45 : e.variant === 'sniper' ? 50 : 25;
    this.score += Math.round(basePts * scoreMul);
    this._addAirstrikeCharge(isBoss ? 28 : isTank || isBrute ? 8 : 3.5);

    soundFX.playEnemyPop(isBoss || isBomber || isTank);

    if (mech) {
      this._spawnExplosion(e.x, isBoss ? 1.8 : 0.8, e.z, isBoss ? 1.7 : isTank ? 1.25 : 0.85);
      this._spawnGoreChunks(e.x, 1.0, e.z, isBoss ? 12 : 5, 1.2);
    } else {
      // Visceral Blood & Gore + Fallen Collapsing Body on the asphalt!
      const decalScale = isBoss ? 2.5 : isBrute ? 1.65 : 1.15;
      this._spawnBloodDecal(e.x, e.z, decalScale);
      if (isBoss || isBrute) {
        this._spawnBloodDecal(e.x + (Math.random() - 0.5) * 1.4, e.z + (Math.random() - 0.5) * 1.4, decalScale * 0.75);
      }
      this._spawnBloodSpray(e.x, isBoss ? 2.1 : 1.1, e.z, isBoss ? 40 : isBrute ? 22 : 14, isBoss ? 1.65 : 1.1);
      this._spawnGoreChunks(e.x, isBoss ? 2.0 : 1.05, e.z, isBoss ? 12 : isBrute ? 6 : 4, isBoss ? 1.4 : 1.0);
      this._spawnFallenCorpse(e.mesh, e.x, e.z, false);
    }

    if (isBomber) {
      this._triggerShake(0.32, 0.18);
      this._spawnExplosion(e.x, 0.8, e.z, 1.2);
      for (const other of this.enemies) {
        if (!other.alive || other === e) continue;
        if (other.z < sectionFrontZ) continue;
        const d = Math.hypot(other.x - e.x, other.z - e.z);
        if (d < 3.9) {
          other.hp -= 4.0;
          other.flashTimer = 0.08;
          setSoldierHitFlash(other.mesh, true);
          if (other.mesh.userData.hpBar) updateHealthBar(other.mesh.userData.hpBar, other.hp / other.maxHp);
          if (other.hp <= 0) this._killEnemy(other, sectionFrontZ);
        }
      }
    }

    if (isBoss) {
      this._triggerShake(0.55, 0.36);
      if (this.callbacks.onGateFeedback) {
        this.callbacks.onGateFeedback({
          correct: true,
          text: `${e.bossName} ELIMINATED! +${basePts * scoreMul}`,
          streak: this.streak
        });
      }
    }
  }

  _onEnemyClash(enemy, soldierIdx) {
    const soldier = this.soldiers[soldierIdx];
    if (!soldier) return;

    if (enemy.variant === 'bomber') {
      this._killEnemy(enemy);
      this._killSpecificSoldier(soldierIdx);
      if (this.squadCount > 0) this._damageSquad(1, soldier.x, soldier.z);
      return;
    } else if (
      enemy.variant === 'normal' ||
      enemy.variant === 'runner' ||
      enemy.variant === 'gunner' ||
      enemy.variant === 'cryo' ||
      enemy.variant === 'drone' ||
      enemy.variant === 'sniper'
    ) {
      this._killEnemy(enemy);
    } else {
      enemy.hp -= enemy.variant === 'boss' ? 8 : 5;
      enemy.z -= 1.6;
      enemy.clashCooldown = 0.3;
      if (enemy.mesh.userData.hpBar) updateHealthBar(enemy.mesh.userData.hpBar, enemy.hp / enemy.maxHp);
      if (enemy.hp <= 0) this._killEnemy(enemy);
    }

    this._killSpecificSoldier(soldierIdx);
    soundFX.playSquadHit();
    this._triggerShake(0.26, 0.16);
    this._emitHudState(true);
    if (this.squadCount <= 0) {
      this._triggerGameOver();
    }
  }

  _triggerGameOver() {
    this.state = 'gameover';
    soundFX.playGameOver();
    if (this.callbacks.onGameOver) this.callbacks.onGameOver(this._getSummaryStats());
    this._emitHudState(true);
  }

  _getSummaryStats() {
    const accuracy =
      this.totalAnswers > 0 ? Math.round((this.correctAnswers / this.totalAnswers) * 100) : 100;
    return {
      mode: 'endless',
      difficulty: this.difficulty,
      score: this.score,
      kills: this.kills,
      squadCount: this.squadCount,
      weaponName: getWeaponByLevel(this.weaponLevel).name,
      correctAnswers: this.correctAnswers,
      totalAnswers: this.totalAnswers,
      accuracy
    };
  }

  _updateParticlesAndCorpses(dt) {
    // 1. Dynamic point lights decay
    for (const dl of this.dynLights) {
      if (dl.timer > 0) {
        dl.timer -= dt;
        if (dl.timer <= 0) {
          dl.light.visible = false;
          dl.light.intensity = 0;
        } else {
          dl.light.intensity = (dl.timer / dl.maxTime) * dl.maxIntensity;
        }
      }
    }

    // 2. Fallen collapsing corpses!
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      c.life -= dt;
      if (c.progress < 1) {
        c.progress = Math.min(1, c.progress + dt * 4.4);
        const eased = 1 - (1 - c.progress) * (1 - c.progress);
        const br = c.mesh.userData.bodyRoot;
        if (br) {
          br.rotation.x = eased * (Math.PI / 2) * c.fallSign;
          br.rotation.z = eased * c.yawTwist * 0.4;
          br.position.y = (1 - eased) * 0.12 + 0.14;
        }
      }
      if (c.life <= 0 || c.z > this.playerZ + 18) {
        this.worldGroup.remove(c.mesh);
        this.corpses.splice(i, 1);
      }
    }

    // 3. Soft billboard smoke / fire / blood mist sprites
    for (let i = 0; i < this.spriteVfx.length; i++) {
      const v = this.spriteVfx[i];
      if (!v.active) continue;
      v.life -= dt;
      if (v.life <= 0) {
        v.active = false;
        v.sprite.visible = false;
        continue;
      }
      const t = 1 - v.life / v.maxLife;
      v.sprite.position.x += v.vx * dt;
      v.sprite.position.y += v.vy * dt;
      v.sprite.position.z += v.vz * dt;
      v.vx *= 0.96;
      v.vz *= 0.96;
      const sc = v.startScale + (v.endScale - v.startScale) * t;
      v.sprite.scale.setScalar(sc);
      v.sprite.material.opacity = v.baseOpacity * (1 - t);
    }

    // 4. Solid 3D particles (blood droplets, gore chunks, sparks, shell casings)
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 20 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;

      if (p.mesh.position.y <= 0.08) {
        p.mesh.position.y = 0.08;
        if (p.bounces && Math.abs(p.vy) > 1.2) {
          p.vy = -p.vy * 0.42;
          p.vx *= 0.65;
          p.vz *= 0.65;
        } else {
          p.vy = 0;
          p.vx *= 0.8;
          p.vz *= 0.8;
        }
      }

      p.mesh.rotation.x += p.rotSpeed * dt;
      p.mesh.rotation.y += p.rotSpeed * dt;
      const ratio = Math.min(1, (p.life / p.maxLife) * 1.4);
      const sc = p.baseScale * ratio;
      p.mesh.scale.set(sc, p.isShell ? sc * 0.5 : sc, p.isShell ? sc * 1.6 : sc);
    }

    for (let i = 0; i < this.bloodDecals.length; i++) {
      const d = this.bloodDecals[i];
      if (d.active && d.z > this.playerZ + 22) {
        d.active = false;
        d.mesh.visible = false;
      }
    }
    for (let i = 0; i < this.scorchDecals.length; i++) {
      const s = this.scorchDecals[i];
      if (s.active && s.z > this.playerZ + 22) {
        s.active = false;
        s.mesh.visible = false;
      }
    }
  }

  _updateEnvironment(dt) {
    this.runwayGroup.position.z = this.playerZ;
    this.runwayTex.offset.y = -this.playerZ / 11;
    this.runwayNormal.offset.y = -this.playerZ / 11;
    this.runwayRough.offset.y = -this.playerZ / 11;
    if (this.terrainMap) this.terrainMap.offset.y = -this.playerZ / 16;
    if (this.terrainNormal) this.terrainNormal.offset.y = -this.playerZ / 16;
    this.skyDome.position.set(0, 0, this.playerZ);

    this.sunLight.position.set(18, 30, this.playerZ + 16);
    this.sunLight.target.position.set(0, 0, this.playerZ - 14);
    this.sunLight.target.updateMatrixWorld();

    for (const prop of this.sceneryProps) {
      if (prop.position.z > this.playerZ + 26) {
        prop.position.z -= 20 * 16;
      }
    }

    for (const cloud of this.clouds) {
      cloud.position.x += Math.sin(this.elapsedTime * 0.12 + cloud.position.z) * dt * 0.25;
      if (cloud.position.z > this.playerZ + 34) {
        cloud.position.z -= 14 * 22;
      }
    }

    // Dynamic 3D Rain / Snow / Desert Dust Weather!
    if (this.weatherPoints && this.weatherPoints.visible) {
      this.weatherPoints.position.z = this.playerZ - 18;
      const posAttr = this.weatherPoints.geometry.attributes.position;
      const arr = posAttr.array;
      const fallSpd = this.currentBiome === 'night_rain' ? 28 : this.currentBiome === 'snow' ? 4.2 : 1.5;
      const driftX = this.currentBiome === 'desert' ? 9.0 : this.currentBiome === 'snow' ? 1.8 : -2.2;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += driftX * dt;
        arr[i + 1] -= fallSpd * dt;
        if (arr[i + 1] < 0) {
          arr[i + 1] = 20;
          arr[i] = (Math.random() - 0.5) * 34;
        }
        if (arr[i] > 17) arr[i] = -17;
        if (arr[i] < -17) arr[i] = 17;
      }
      posAttr.needsUpdate = true;
    }
  }

  _updateCamera(dt) {
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      shakeX = (Math.random() - 0.5) * this.shakeIntensity * 2;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity * 2;
    }

    // Dynamic cinematic FOV punch during Overdrive!
    const targetFov = this.overdriveTimer > 0 ? 51.5 : 46;
    if (Math.abs(targetFov - this.currentFov) > 0.05) {
      this.currentFov += (targetFov - this.currentFov) * Math.min(1, dt * 5);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    const desiredCamX = this.squadX * 0.34 + shakeX;
    const desiredCamY = (this.state === 'victory' ? 9.0 : 10.8 + this.jumpY * 0.22) + shakeY;
    const desiredCamZ = this.playerZ + (this.state === 'victory' ? 11.2 : 13.5);

    this.camera.position.x += (desiredCamX - this.camera.position.x) * Math.min(1, dt * 8);
    this.camera.position.y += (desiredCamY - this.camera.position.y) * Math.min(1, dt * 8);
    this.camera.position.z = desiredCamZ;

    this.camera.lookAt(this.squadX * 0.24, 1.55 + this.jumpY * 0.12, this.playerZ - 11.5);
  }

  _updateIdleAnimations(dt) {
    for (let i = 0; i < this.soldiers.length; i++) {
      const s = this.soldiers[i];
      const ud = s.mesh.userData;
      if (ud.isRiggedGltf && ud.mixer) {
        ud.mixer.update(dt * (this.state === 'victory' ? 0.5 : 0.78));
        if (this.state === 'victory') {
          s.runPhase += dt * 9;
          ud.bodyRoot.position.y = Math.abs(Math.sin(s.runPhase)) * 0.35;
        }
      } else if (this.state === 'victory') {
        s.runPhase += dt * 10;
        ud.bodyRoot.position.y = Math.abs(Math.sin(s.runPhase)) * 0.45;
      } else if (this.state === 'menu') {
        s.runPhase += dt * 9;
        this._animateHumanRun(ud, s.runPhase, 0.5, true);
      }
    }

    if (this.state === 'menu') {
      for (const obs of this.obstacles) {
        if (obs.type === 'sawblade') {
          obs.phase += dt * obs.speed;
          obs.x = Math.sin(obs.phase) * obs.range;
          obs.mesh.userData.bladeGroup.position.x = obs.x;
          obs.mesh.userData.bladeGroup.rotation.z -= dt * 10;
        }
      }
    }
  }

  _getNextUpcomingGate() {
    let best = null;
    for (const g of this.gates) {
      if (!g.triggered && g.z <= this.playerZ + 1) {
        if (!best || g.z > best.z) best = g;
      }
    }
    return best;
  }

  _getActiveBoss(nextGate = null) {
    for (const e of this.enemies) {
      if (e.alive && e.variant === 'boss') {
        if (nextGate && e.z < nextGate.z) continue;
        const dist = this.playerZ - e.z;
        if (dist > -4 && dist < 72) {
          return {
            name: e.bossName,
            hint: e.bossHint,
            hp: Math.max(0, Math.ceil(e.hp)),
            maxHp: Math.ceil(e.maxHp),
            ratio: Math.max(0, Math.min(1, e.hp / e.maxHp))
          };
        }
      }
    }
    return null;
  }

  _emitHudState(force = false) {
    if (!this.callbacks.onHudUpdate) return;
    if (!force && this.hudSyncAccum < 0.06) return;
    this.hudSyncAccum = 0;

    const nextGate = this._getNextUpcomingGate();
    const activeBoss = this._getActiveBoss(nextGate);
    const weapon = getWeaponByLevel(this.weaponLevel);

    let badgeScreen = null;
    if (this.squadCount > 0 && this.state === 'playing') {
      const worldPos = new THREE.Vector3(this.squadX, 2.35 + this.jumpY, this.playerZ);
      worldPos.project(this.camera);
      badgeScreen = {
        x: (worldPos.x * 0.5 + 0.5) * this.renderer.domElement.clientWidth,
        y: (-worldPos.y * 0.5 + 0.5) * this.renderer.domElement.clientHeight
      };
    }

    const expr = nextGate ? nextGate.problem.expression : '';
    const problemChanged = expr && expr !== this.lastEmittedProblemExpr;
    if (expr) this.lastEmittedProblemExpr = expr;

    let gateProximity = 0;
    if (nextGate) {
      const dist = Math.max(0, this.playerZ - nextGate.z);
      gateProximity = Math.max(0, Math.min(1, 1 - dist / 81));
    }

    const lanes = nextGate ? nextGate.problem.lanes || 2 : 2;
    const aimSide = this._getLaneSide(lanes);

    this.callbacks.onHudUpdate({
      state: this.state,
      biome: this.currentBiome,
      squadCount: this.squadCount,
      weapon,
      damageMultiplier: this.damageMultiplier,
      score: this.score,
      kills: this.kills,
      streak: this.streak,
      overdriveTimer: this.overdriveTimer,
      airstrikeCharge: this.airstrikeCharge,
      badgeScreen,
      aimSide,
      activeBoss,
      activeEvent: this.activeEvent
        ? {
            type: this.activeEvent.type,
            label: this.activeEvent.label,
            hint: this.activeEvent.hint,
            timer: this.activeEvent.timer
          }
        : null,
      problemChanged,
      activeProblem: nextGate
        ? {
            lanes,
            expression: nextGate.problem.expression,
            rewardLabel: nextGate.reward.label,
            isWeaponReward:
              nextGate.reward.type === 'weapon' || nextGate.reward.type === 'overcharge',
            leftValue: nextGate.problem.leftValue,
            centerValue: nextGate.problem.centerValue ?? null,
            rightValue: nextGate.problem.rightValue,
            proximity: gateProximity
          }
        : null
    });
  }

  _loop(now) {
    this.rafId = requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;
    this.elapsedTime += dt;
    this.hudSyncAccum += dt;

    if (this.state === 'playing') {
      this._updatePlaying(dt);
    } else {
      this._updateIdleAnimations(dt);
    }

    this._updateParticlesAndCorpses(dt);
    this._updateEnvironment(dt);
    this._updateCamera(dt);
    this._emitHudState(false);

    if (this.quality === 'low') {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }

  _onResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
    this.smaaPass.setSize(w * this.renderer.getPixelRatio(), h * this.renderer.getPixelRatio());
  }

  dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    this._clearWorld();
    if (this.envTex) this.envTex.dispose();
    this.renderer.dispose();
  }
}
