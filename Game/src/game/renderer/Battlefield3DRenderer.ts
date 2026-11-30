import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ENEMY_MAP } from '../../data/enemies';
import { DEFAULT_PRESIDENT_ID, PresidentId } from '../../data/presidents';
import { TOWER_MAP } from '../../data/towers';
import { GameEngine } from '../engine/GameEngine';
import { GridCoord, TowerId } from '../types';
import { applyPresidentLook } from './presidentRig';
import {
  createEnemy3D,
  createScenery3D,
  createStrikePlane3D,
  createTower3D,
  createWhiteHouse3D,
  EnemyMeshRig,
  getMat,
  TowerMeshRig,
  WhiteHouse3DRig,
} from './models3d';
import { modelLibrary } from './ModelLibrary';
import {
  createSkyboxDome,
  createSplatmapTerrainMaterial,
  createSurroundingValleyMesh,
  createTerrainSplatAndNormal,
  loadSkyboxEnvMap,
} from './terrainShader3d';
import { createOutdoorEnvMap, getPBRMaterials } from './textures3d';

export type CameraPreset = 'tactical' | 'cinematic' | 'topdown';

export interface Render3DInteractionState {
  placingTowerId: TowerId | null;
  repairMode: boolean;
  hoverTile: GridCoord | null;
  highlightAirCorridors: boolean;
}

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

const CANYON_Y = -0.36;
const WATER_Y = -0.18;
const AIR_Y = 2.05;

export class Battlefield3DRenderer {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTexture: THREE.Texture | null = null;
  private grassWindUniform = { value: 0 };
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  // Camera state â€” starts fully zoomed out showing 100% of the entire 24x14 battlefield!
  public cameraPreset: CameraPreset = 'tactical';
  private zoomLevel = 1.0; // 0.45 (close-up) to 1.45 (extra wide)
  private orbitYaw = 0; // radians left/right subtle orbit
  private camCurrentPos = new THREE.Vector3(12, 21.5, 22.8);
  private camCurrentLook = new THREE.Vector3(12, -0.1, 7.1);
  private camInitialized = false;

  // Lighting
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private ambientLight: THREE.AmbientLight;
  private flashLight: THREE.PointLight;

  // Map-scoped static scene group
  private cachedMapId: string | null = null;
  private mapGroup = new THREE.Group();
  private waterMeshes: THREE.Mesh[] = [];
  private forestGroups: { group: THREE.Group; phase: number }[] = [];
  private whiteHouseRig: WhiteHouse3DRig | null = null;
  private presidentId: PresidentId = DEFAULT_PRESIDENT_ID;
  private roadChevrons: { mesh: THREE.Mesh; segIdx: number; frac: number }[] = [];
  private turnBeacons: THREE.Mesh[] = [];
  private airCorridorGroup = new THREE.Group();

  // Dynamic entity pools
  private towerRigs = new Map<string, TowerMeshRig>();
  private enemyRigs = new Map<string, EnemyMeshRig>();
  private strikePlaneRigs = new Map<string, THREE.Group>();
  private dynamicVfxGroup = new THREE.Group();

  // Placement & Selection overlays
  private placementTilesGroup = new THREE.Group();
  private placementTileMeshes: THREE.Mesh[] = [];
  private ghostRig: TowerMeshRig | null = null;
  private ghostTowerId: TowerId | null = null;
  private rangeRingMesh: THREE.Mesh;
  private rangeFillMesh: THREE.Mesh;
  private selectedRingMesh: THREE.Mesh;
  private repairRingsGroup = new THREE.Group();

    // Shared fast pooled geometries for particles, scorch decals & projectiles
  private unitSphere = new THREE.SphereGeometry(1, 8, 8);
  private unitBox = new THREE.BoxGeometry(1, 1, 1);
  private unitCyl = new THREE.CylinderGeometry(1, 1, 1, 8);
  private unitCone = new THREE.ConeGeometry(1, 2.4, 7);
  private unitRing = new THREE.RingGeometry(0.84, 1.0, 28);
  private unitPlane = new THREE.PlaneGeometry(1, 1);

  // Reusable Sprite Materials (avoid re-allocating GPU materials every frame!)
  private fireSpriteMat: THREE.SpriteMaterial;
  private smokeSpriteMat: THREE.SpriteMaterial;
  private scorchDecalMat: THREE.MeshBasicMaterial;
  private cloudShadowMesh: THREE.Mesh | null = null;

  // 3D Weather points
  private weatherPoints: THREE.Points | null = null;
  private weatherPositions: Float32Array | null = null;
  private weatherTypeCached = '';

  // Reusable math temporaries
  private tmpVec = new THREE.Vector3();
  private tmpVec2 = new THREE.Vector3();
  private tmpUp = new THREE.Vector3(0, 1, 0);
  private tmpQuat = new THREE.Quaternion();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#6f8aa3');
    this.scene.fog = new THREE.FogExp2('#88a2b8', 0.0056);

    this.camera = new THREE.PerspectiveCamera(42, 12 / 7, 0.5, 260);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);

    // Cinematic Post-Processing Pipeline: threshold 1.08 ensures ONLY HDR emissives (lasers, fire, muzzle flashes) bloom â€”
    // NEVER sunlit buildings like the White House!
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(960, 560), 0.36, 0.34, 1.08);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Reusable Textured VFX Sprite & Decal Materials
    const pbr = getPBRMaterials();
    this.fireSpriteMat = new THREE.SpriteMaterial({
      map: pbr.fireSpriteTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.smokeSpriteMat = new THREE.SpriteMaterial({
      map: pbr.smokeSpriteTex,
      transparent: true,
      depthWrite: false,
    });
    this.scorchDecalMat = new THREE.MeshBasicMaterial({
      map: pbr.scorchDecalTex,
      transparent: true,
      depthWrite: false,
    });

    // Rich 3-point outdoor military sunlight setup (balanced so stone/White House never blow out!)
    this.hemiLight = new THREE.HemisphereLight('#cfe8ff', '#3a4a2b', 0.65);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight('#ffffff', 0.22);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight('#fff6df', 1.65);
    this.sunLight.position.set(5, 22, 16);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 55;
    this.sunLight.shadow.camera.left = -18;
    this.sunLight.shadow.camera.right = 18;
    this.sunLight.shadow.camera.top = 14;
    this.sunLight.shadow.camera.bottom = -14;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.target.position.set(12, 0, 7);
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.flashLight = new THREE.PointLight('#ffedd5', 0, 22);
    this.flashLight.position.set(12, 4, 7);
    this.scene.add(this.flashLight);

    this.scene.add(this.mapGroup);
    this.scene.add(this.airCorridorGroup);
    this.scene.add(this.placementTilesGroup);
    this.scene.add(this.repairRingsGroup);
    this.scene.add(this.dynamicVfxGroup);

    // Range Ring + Translucent Fill Disc
    this.rangeRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.96, 1.0, 64),
      new THREE.MeshBasicMaterial({ color: '#86efac', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    this.rangeRingMesh.rotation.x = -Math.PI / 2;
    this.rangeRingMesh.visible = false;
    this.scene.add(this.rangeRingMesh);

    this.rangeFillMesh = new THREE.Mesh(
      new THREE.CircleGeometry(1.0, 64),
      new THREE.MeshBasicMaterial({ color: '#4ade80', side: THREE.DoubleSide, transparent: true, opacity: 0.14 })
    );
    this.rangeFillMesh.rotation.x = -Math.PI / 2;
    this.rangeFillMesh.visible = false;
    this.scene.add(this.rangeFillMesh);

    this.selectedRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.56, 32),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
    );
    this.selectedRingMesh.rotation.x = -Math.PI / 2;
    this.selectedRingMesh.visible = false;
    this.scene.add(this.selectedRingMesh);

    // Preload any drop-in sculpted .glb models from public/models/manifest.json
    void modelLibrary.loadManifest(() => this.invalidateCustomModels());
  }

  /**
   * Rebuilds cached 3D towers, enemies & landmarks seamlessly when drop-in .glb assets finish loading.
   */
  private invalidateCustomModels(): void {
    for (const rig of this.towerRigs.values()) this.scene.remove(rig.root);
    this.towerRigs.clear();
    for (const rig of this.enemyRigs.values()) this.scene.remove(rig.root);
    this.enemyRigs.clear();
    if (this.ghostRig) {
      this.scene.remove(this.ghostRig.root);
      this.ghostRig = null;
      this.ghostTowerId = null;
    }
    this.cachedMapId = null;
  }

  public dispose(): void {
    this.envTexture?.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }

  public resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    this.renderer.setSize(width, height, false);
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  public cycleCameraPreset(): CameraPreset {
    const order: CameraPreset[] = ['tactical', 'cinematic', 'topdown'];
    this.cameraPreset = order[(order.indexOf(this.cameraPreset) + 1) % order.length];
    return this.cameraPreset;
  }

  public adjustZoom(delta: number): void {
    this.zoomLevel = Math.max(0.45, Math.min(1.45, this.zoomLevel + delta));
  }

  public adjustOrbit(deltaYaw: number): void {
    this.orbitYaw = Math.max(-0.52, Math.min(0.52, this.orbitYaw + deltaYaw));
  }

  public resetCamera(): void {
    this.zoomLevel = 1.0;
    this.orbitYaw = 0;
  }

  public setPresident(id: PresidentId): void {
    this.presidentId = id;
    if (this.whiteHouseRig) {
      applyPresidentLook(this.whiteHouseRig, id);
    }
  }

  /**
   * Raycasts a screen pointer coordinate onto the 3D battlefield plateau (y = 0),
   * returning exact logical 2D engine pixel coordinates { x, y }!
   */
  public screenToLogical(
    clientX: number,
    clientY: number,
    rect: DOMRect,
    engine: GameEngine
  ): { x: number; y: number } | null {
    if (rect.width === 0 || rect.height === 0) return null;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, hit)) return null;

    const ts = engine.map.tileSize;
    const px = hit.x * ts;
    const py = hit.z * ts;
    const maxW = engine.map.cols * ts;
    const maxH = engine.map.rows * ts;
    if (px < 0 || px > maxW || py < 0 || py > maxH) return null;
    return { x: px, y: py };
  }

  private buildMapScene(engine: GameEngine): void {
    // Clear old map group
    while (this.mapGroup.children.length > 0) {
      this.mapGroup.remove(this.mapGroup.children[0]);
    }
    while (this.airCorridorGroup.children.length > 0) {
      this.airCorridorGroup.remove(this.airCorridorGroup.children[0]);
    }
    this.waterMeshes = [];
    this.forestGroups = [];
    this.roadChevrons = [];
    this.turnBeacons = [];

    const { cols, rows, biome, obstacles, roadWaypoints } = engine.map;

    // Bind procedural HDR outdoor sky environment map immediately, then upgrade to panoramic photo skybox PMREM!
    this.envTexture?.dispose();
    this.envTexture = createOutdoorEnvMap(this.renderer, biome);
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = biome === 'winter' ? 0.62 : biome === 'desert' ? 0.68 : 0.62;
    loadSkyboxEnvMap(this.renderer, (skyEnv) => {
      this.envTexture?.dispose();
      this.envTexture = skyEnv;
      this.scene.environment = skyEnv;
    });

    // Biome atmospheric horizon lighting & aerial-perspective fog (matched to panoramic skybox & distant mountains!)
    if (biome === 'winter') {
      this.scene.background = new THREE.Color('#7f9db8');
      this.scene.fog = new THREE.FogExp2('#96b2c9', 0.0062);
      this.hemiLight.color.set('#e0f2fe');
      this.hemiLight.groundColor.set('#64748b');
      this.sunLight.color.set('#f1f5f9');
      this.sunLight.intensity = 1.55;
    } else if (biome === 'desert') {
      this.scene.background = new THREE.Color('#b8946e');
      this.scene.fog = new THREE.FogExp2('#c29e78', 0.006);
      this.hemiLight.color.set('#fef08a');
      this.hemiLight.groundColor.set('#7c4a26');
      this.sunLight.color.set('#ffedd5');
      this.sunLight.intensity = 1.72;
    } else if (biome === 'urban') {
      this.scene.background = new THREE.Color('#6a7682');
      this.scene.fog = new THREE.FogExp2('#7c8791', 0.0064);
      this.hemiLight.color.set('#cbd5e1');
      this.hemiLight.groundColor.set('#3f3f46');
      this.sunLight.color.set('#f1f5f9');
      this.sunLight.intensity = 1.55;
    } else {
      this.scene.background = new THREE.Color('#7a9cb8');
      this.scene.fog = new THREE.FogExp2('#8eabbf', 0.0054);
      this.hemiLight.color.set('#d8f0ff');
      this.hemiLight.groundColor.set('#3a4f25');
      this.sunLight.color.set('#fff5d6');
      this.sunLight.intensity = 1.68;
    }

    // 0. 360-Degree Panoramic Daylight Mountain & Cloud Skybox Dome + Sweeping Distant 3D Valley!
    this.mapGroup.add(createSkyboxDome(cols, rows, biome));
    this.mapGroup.add(createSurroundingValleyMesh(cols, rows, biome));

    // 1. Custom GLSL Photorealistic Terrain Splatmap Shader + Sculpted 3D Canyon Heightmap!
    const { splatTex, normalTex } = createTerrainSplatAndNormal(engine);
    const segX = cols * 6;
    const segZ = rows * 6;
    const geo = new THREE.PlaneGeometry(cols, rows, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    geo.translate(cols / 2, 0, rows / 2);

    const waterSet = new Set(obstacles.filter((o) => o.kind === 'water').map((o) => `${o.col},${o.row}`));
    const isRoad = (c: number, r: number) =>
      c >= 0 &&
      c < cols &&
      r >= 0 &&
      r < rows &&
      (engine.grid[r][c] === 'road' || engine.grid[r][c] === 'spawn' || engine.grid[r][c] === 'hq');

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);

      // Smooth 5-sample kernel around (vx, vz) so canyon cliff walls slope organically!
      let roadWeight = 0;
      let waterWeight = 0;
      const samples = [
        [0, 0, 2],
        [-0.22, 0, 1],
        [0.22, 0, 1],
        [0, -0.22, 1],
        [0, 0.22, 1],
      ];
      let wSum = 0;
      for (const [ox, oz, w] of samples) {
        const tc = Math.max(0, Math.min(cols - 1, Math.floor(vx + ox)));
        const tr = Math.max(0, Math.min(rows - 1, Math.floor(vz + oz)));
        if (isRoad(tc, tr)) roadWeight += w;
        if (waterSet.has(`${tc},${tr}`)) waterWeight += w;
        wSum += w;
      }
      roadWeight /= wSum;
      waterWeight /= wSum;

      let y = 0;
      if (waterWeight > 0.01) {
        y = -0.58 * waterWeight;
      } else if (roadWeight > 0.01) {
        y = CANYON_Y * roadWeight;
        // Slight rocky crag jitter strictly on cliff slopes
        if (roadWeight > 0.1 && roadWeight < 0.9) {
          y += (seededRand(vx * 13.7 + vz * 29.3) - 0.5) * 0.06;
        }
      } else {
        // Keep buildable plateau crisp near y = 0 with very gentle micro-relief
        const tc = Math.max(0, Math.min(cols - 1, Math.floor(vx)));
        const tr = Math.max(0, Math.min(rows - 1, Math.floor(vz)));
        if (engine.grid[tr][tc] === 'terrain') {
          y = (fbm(vx / cols, vz / rows, 6, 3.1) - 0.45) * 0.22;
        }
      }
      pos.setY(i, y);
    }
    geo.computeVertexNormals();

    const terrainMat = createSplatmapTerrainMaterial(biome, splatTex, normalTex);
    const terrainMesh = new THREE.Mesh(geo, terrainMat);
    terrainMesh.receiveShadow = true;
    this.mapGroup.add(terrainMesh);

    // 1b. GPU-Instanced 3D Swaying Grass Blades (4,500+ Crossed Tufts = 9,000+ Blades!) & 3D Scattered Pebbles!
    this.buildInstancedFoliageAndRocks(engine, waterSet, isRoad);

    // 1c. Drifting Overhead Cumulus Cloud Shadows sweeping across the 3D battlefield!
    const cloudMat = new THREE.MeshBasicMaterial({
      map: getPBRMaterials().cloudShadowTex,
      transparent: true,
      opacity: biome === 'desert' ? 0.25 : 0.45,
      depthWrite: false,
    });
    this.cloudShadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(cols + 2, rows + 2), cloudMat);
    this.cloudShadowMesh.rotation.x = -Math.PI / 2;
    this.cloudShadowMesh.position.set(cols / 2, 0.04, rows / 2);
    this.mapGroup.add(this.cloudShadowMesh);

    // Subtle grounded earthen/stone rim seamlessly anchoring the playable 24x14 plateau into the surrounding valley!
    const borderMat = biome === 'desert' ? getPBRMaterials().rockDesert : getPBRMaterials().rockGranite;
    const rimSpecs: [number, number, number, number, number][] = [
      [cols / 2, -0.18, -0.14, cols + 0.4, 0.28],
      [cols / 2, -0.18, rows + 0.14, cols + 0.4, 0.28],
      [-0.14, -0.18, rows / 2, 0.28, rows + 0.4],
      [cols + 0.14, -0.18, rows / 2, 0.28, rows + 0.4],
    ];
    for (const [rx, ry, rz, rw, rd] of rimSpecs) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.42, rd), borderMat);
      curb.position.set(rx, ry, rz);
      curb.receiveShadow = true;
      this.mapGroup.add(curb);
    }

    // 2. 3D Glossy Animated Caustic Water Surface + 3D Lily Pads / Ice Floes
    const pbr = getPBRMaterials();
    const waterMat =
      biome === 'winter'
        ? pbr.waterSurfaceWinter
        : biome === 'desert'
          ? pbr.waterSurfaceDesert
          : pbr.waterSurfaceSteppe;

    for (const obs of obstacles) {
      if (obs.kind !== 'water') continue;
      const wPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.06, 4, 4), waterMat);
      wPlane.rotation.x = -Math.PI / 2;
      wPlane.position.set(obs.col + 0.5, WATER_Y, obs.row + 0.5);
      wPlane.receiveShadow = true;
      this.mapGroup.add(wPlane);
      this.waterMeshes.push(wPlane);

      const s = obs.col * 37 + obs.row * 91;
      if (biome === 'winter' && seededRand(s) > 0.45) {
        const ice = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.28), getMat('#e2f1fc', 0.4, 0.1));
        ice.position.set(obs.col + 0.48, WATER_Y + 0.02, obs.row + 0.52);
        ice.rotation.y = seededRand(s + 3) * Math.PI;
        this.mapGroup.add(ice);
      } else if (biome === 'steppe' && seededRand(s) > 0.42) {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 10), pbr.oakFoliage);
        pad.position.set(obs.col + 0.35 + seededRand(s + 2) * 0.3, WATER_Y + 0.015, obs.row + 0.35 + seededRand(s + 5) * 0.3);
        this.mapGroup.add(pad);
      }
    }

    // 3. 3D Forest Trees (with live wind sway!), Multi-Faceted Boulders & Shelled Ruins!
    for (const obs of obstacles) {
      if (obs.kind === 'water') continue;
      const scenery = createScenery3D(obs.kind, biome, obs.col * 73 + obs.row * 139);
      scenery.position.set(obs.col + 0.5, 0, obs.row + 0.5);
      this.mapGroup.add(scenery);
      if (obs.kind === 'forest') {
        this.forestGroups.push({ group: scenery, phase: obs.col * 0.8 + obs.row * 1.1 });
      }
    }

    // 4. Roadside 3D Military Props (Sandbags, Concrete Jersey Barriers & Turn Hazard Poles!)
    const barrierMat = getMat('#9ca3af', 0.85, 0.05);
    const poleMat = getMat('#334155', 0.5, 0.5);
    const beaconMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });

    for (let i = 1; i < roadWaypoints.length - 1; i++) {
      const wp = roadWaypoints[i];
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.55, 6), poleMat);
      pole.position.set(wp.col + 0.5, CANYON_Y + 0.28, wp.row + 0.12);
      pole.castShadow = true;
      this.mapGroup.add(pole);

      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), beaconMat.clone());
      lamp.position.set(wp.col + 0.5, CANYON_Y + 0.58, wp.row + 0.12);
      this.mapGroup.add(lamp);
      this.turnBeacons.push(lamp);
    }

    // Scattered 3D Realistic Military Roadside Props (Jersey barriers, wooden fence/telegraph posts & Czech hedgehogs!)
    const woodMat = pbr.bark;
    const ironMat = pbr.gunmetal;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (engine.grid[r][c] !== 'build_zone') continue;
        const nearRoad = isRoad(c - 1, r) || isRoad(c + 1, r) || isRoad(c, r - 1) || isRoad(c, r + 1);
        const roll = seededRand(c * 43 + r * 89);
        if (nearRoad && roll > 0.8) {
          if (roll > 0.93) {
            // Steel Czech Hedgehog Anti-Tank Barricade beside the canyon edge!
            const hh = new THREE.Group();
            hh.position.set(c + 0.18, 0.14, r + 0.84);
            for (const [rx, rz] of [
              [0.7, 0.7],
              [-0.7, 0.7],
              [0.7, -0.7],
            ]) {
              const beam = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.34, 0.038), ironMat);
              beam.rotation.set(rx, 0, rz);
              beam.castShadow = true;
              hh.add(beam);
            }
            this.mapGroup.add(hh);
          } else if (roll > 0.87) {
            // Concrete Jersey barrier
            const bar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.11), barrierMat);
            bar.position.set(c + 0.22, 0.07, r + 0.86);
            bar.castShadow = true;
            bar.receiveShadow = true;
            this.mapGroup.add(bar);
          } else {
            // Weathered wooden roadside telegraph / milepost pole
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.52, 6), woodMat);
            post.position.set(c + 0.14, 0.26, r + 0.14);
            post.castShadow = true;
            this.mapGroup.add(post);
            const cross = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.028, 0.028), woodMat);
            cross.position.set(c + 0.14, 0.46, r + 0.14);
            this.mapGroup.add(cross);
          }
        }
      }
    }

    // Road chevrons removed for grounded, non-cartoony realistic dirt road visuals!
    const ts = engine.map.tileSize;

    // 6. Hostile Staging Entry Gate (Red Flashing Portal)
    const sp = roadWaypoints[0];
    for (const pz of [0.16, 0.84]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.65, 0.14), getMat('#7f1d1d', 0.5, 0.4));
      post.position.set(sp.col + 0.15, CANYON_Y + 0.32, sp.row + pz);
      post.castShadow = true;
      this.mapGroup.add(post);

      const redBulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#ef4444' })
      );
      redBulb.position.set(sp.col + 0.15, CANYON_Y + 0.7, sp.row + pz);
      this.mapGroup.add(redBulb);
      this.turnBeacons.push(redBulb);
    }

    // 7. 3D Architectural White House + selectable rooftop president
    const hq = roadWaypoints[roadWaypoints.length - 1];
    this.whiteHouseRig = createWhiteHouse3D();
    applyPresidentLook(this.whiteHouseRig, this.presidentId);
    this.whiteHouseRig.root.position.set(hq.col + 0.25, 0.0, hq.row + 0.5);
    this.mapGroup.add(this.whiteHouseRig.root);

    // 8. Elevated 3D Sky-Blue Air Corridors at y = AIR_Y
    for (const airPath of engine.airPathsPixels) {
      if (airPath.length < 2) continue;
      const curvePts = airPath.map((p) => new THREE.Vector3(p.x / ts, AIR_Y - 0.15, p.y / ts));
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.055, 6, false);
      const tube = new THREE.Mesh(
        tubeGeo,
        new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.45 })
      );
      this.airCorridorGroup.add(tube);
    }

    // 9. Build Reusable Placement Grid Highlight Tiles
    while (this.placementTilesGroup.children.length > 0) {
      this.placementTilesGroup.remove(this.placementTilesGroup.children[0]);
    }
    this.placementTileMeshes = [];
    const tileGeo = new THREE.PlaneGeometry(0.92, 0.92);
    tileGeo.rotateX(-Math.PI / 2);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (engine.grid[r][c] !== 'build_zone') continue;
        const m = new THREE.Mesh(
          tileGeo,
          new THREE.MeshBasicMaterial({
            color: '#4ade80',
            transparent: true,
            opacity: 0.12,
            depthWrite: false,
          })
        );
        m.position.set(c + 0.5, 0.02, r + 0.5);
        m.userData = { col: c, row: r };
        this.placementTilesGroup.add(m);
        this.placementTileMeshes.push(m);
      }
    }
  }

  /**
   * Scatters 4,500+ GPU-instanced crossed 3D grass tufts (= 9,000+ blades with live vertex wind-sway!)
   * and 420+ 3D stones/pebbles in only 2 draw calls so the terrain feels genuinely lush & physical!
   */
  private buildInstancedFoliageAndRocks(
    engine: GameEngine,
    waterSet: Set<string>,
    isRoad: (c: number, r: number) => boolean
  ): void {
    const { cols, rows, biome } = engine.map;
    const pbr = getPBRMaterials();

    // Crossed 2-plane tapered 3D grass tuft geometry (4 triangles per tuft!)
    const positions = new Float32Array([
      // Plane 1 (X)
      -0.055, 0, 0, 0.055, 0, 0, 0, 0.24, 0,
      // Plane 2 (Z)
      0, 0, -0.055, 0, 0, 0.055, 0, 0.24, 0,
    ]);
    const normals = new Float32Array([
      0, 0.5, 0.86, 0, 0.5, 0.86, 0, 1, 0,
      0.86, 0.5, 0, 0.86, 0.5, 0, 0, 1, 0,
    ]);
    const tuftGeo = new THREE.BufferGeometry();
    tuftGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    tuftGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));

    const grassMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.86,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });

    // Inject GPU vertex wind-sway wave into the grass material!
    const windUniform = this.grassWindUniform;
    grassMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float tipMask = smoothstep(0.0, 0.24, position.y);
          vec4 instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float gust = sin(uWindTime * 2.2 + instWorld.x * 0.55 + instWorld.z * 0.42) * 0.065;
          transformed.x += gust * tipMask;
          transformed.z += gust * 0.45 * tipMask;`
        );
    };

    const tuftCount = biome === 'steppe' ? 4200 : biome === 'desert' ? 1400 : biome === 'winter' ? 1600 : 1200;
    const validMats: THREE.Matrix4[] = [];
    const validColors: THREE.Color[] = [];
    const dummy = new THREE.Object3D();
    const colTmp = new THREE.Color();

    const palette =
      biome === 'winter'
        ? ['#94a3b8', '#cbd5e1', '#64748b', '#e2e8f0']
        : biome === 'desert'
          ? ['#8a7c42', '#a8924f', '#6b6e35', '#c2a25d']
          : biome === 'urban'
            ? ['#4d613b', '#63754d', '#737568', '#526640']
            : ['#3f6e24', '#548c2d', '#6ba638', '#89b842', '#31591c', '#d4c353'];

    for (let i = 0; i < tuftCount; i++) {
      const gx = seededRand(i * 11 + 3) * cols;
      const gz = seededRand(i * 11 + 7) * rows;
      const tc = Math.min(cols - 1, Math.floor(gx));
      const tr = Math.min(rows - 1, Math.floor(gz));
      if (isRoad(tc, tr) || waterSet.has(`${tc},${tr}`)) continue;
      // Avoid immediate edge of road cliff slope
      if (
        isRoad(tc - 1, tr) && gx - tc < 0.22 ||
        isRoad(tc + 1, tr) && tc + 1 - gx < 0.22 ||
        isRoad(tc, tr - 1) && gz - tr < 0.22 ||
        isRoad(tc, tr + 1) && tr + 1 - gz < 0.22
      ) {
        continue;
      }

      dummy.position.set(gx, 0.0, gz);
      dummy.rotation.set(0, seededRand(i * 13) * Math.PI * 2, 0);
      const sc = 0.68 + seededRand(i * 17) * 0.85;
      dummy.scale.set(sc, sc * (0.85 + seededRand(i * 19) * 0.55), sc);
      dummy.updateMatrix();
      validMats.push(dummy.matrix.clone());

      colTmp.set(palette[i % palette.length]);
      validColors.push(colTmp.clone());
    }

    if (validMats.length > 0) {
      const grassInst = new THREE.InstancedMesh(tuftGeo, grassMat, validMats.length);
      for (let i = 0; i < validMats.length; i++) {
        grassInst.setMatrixAt(i, validMats[i]);
        grassInst.setColorAt(i, validColors[i]);
      }
      grassInst.instanceMatrix.needsUpdate = true;
      if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
      grassInst.receiveShadow = true;
      this.mapGroup.add(grassInst);
    }

    // Scattered 3D Micro-Boulders & Pebbles along cliffs, shores & fields!
    const rockGeo = new THREE.DodecahedronGeometry(0.065, 0);
    const rockMat = biome === 'desert' ? pbr.rockDesert : pbr.rockGranite;
    const rockMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 420; i++) {
      const rx = seededRand(i * 29 + 5) * cols;
      const rz = seededRand(i * 29 + 11) * rows;
      const tc = Math.min(cols - 1, Math.floor(rx));
      const tr = Math.min(rows - 1, Math.floor(rz));
      if (waterSet.has(`${tc},${tr}`)) continue;
      const onRoad = isRoad(tc, tr);
      if (onRoad && seededRand(i * 31) > 0.22) continue;

      dummy.position.set(rx, onRoad ? CANYON_Y + 0.02 : 0.02, rz);
      dummy.rotation.set(seededRand(i) * 3, seededRand(i + 1) * 3, seededRand(i + 2) * 3);
      const rs = 0.65 + seededRand(i * 37) * 1.1;
      dummy.scale.set(rs * 1.2, rs * 0.65, rs);
      dummy.updateMatrix();
      rockMats.push(dummy.matrix.clone());
    }
    if (rockMats.length > 0) {
      const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockMats.length);
      for (let i = 0; i < rockMats.length; i++) rockInst.setMatrixAt(i, rockMats[i]);
      rockInst.instanceMatrix.needsUpdate = true;
      rockInst.castShadow = true;
      rockInst.receiveShadow = true;
      this.mapGroup.add(rockInst);
    }
  }


  private ensureWeatherPoints(engine: GameEngine): void {
    if (this.weatherPoints && this.weatherTypeCached === engine.weather) return;
    if (this.weatherPoints) {
      this.scene.remove(this.weatherPoints);
      this.weatherPoints.geometry.dispose();
      (this.weatherPoints.material as THREE.Material).dispose();
      this.weatherPoints = null;
    }
    this.weatherTypeCached = engine.weather;
    if (engine.weather === 'clear') return;

    const count = engine.weather === 'rain' ? 700 : engine.weather === 'snow' ? 500 : 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = Math.random() * engine.map.cols;
      positions[i * 3 + 1] = Math.random() * 10;
      positions[i * 3 + 2] = Math.random() * engine.map.rows;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color:
        engine.weather === 'rain'
          ? '#bae6fd'
          : engine.weather === 'snow'
            ? '#ffffff'
            : '#e6b87d',
      size: engine.weather === 'rain' ? 0.14 : engine.weather === 'snow' ? 0.18 : 0.28,
      transparent: true,
      opacity: engine.weather === 'rain' ? 0.55 : engine.weather === 'snow' ? 0.8 : 0.42,
      depthWrite: false,
    });

    this.weatherPositions = positions;
    this.weatherPoints = new THREE.Points(geo, mat);
    this.scene.add(this.weatherPoints);
  }

  public render(
    engine: GameEngine,
    interaction: Render3DInteractionState,
    hudCtx: CanvasRenderingContext2D | null,
    overlayW: number,
    overlayH: number
  ): void {
    const ts = engine.map.tileSize;
    const t = engine.elapsedTime;
    const { cols, rows } = engine.map;

    if (this.cachedMapId !== engine.map.id) {
      this.buildMapScene(engine);
      this.cachedMapId = engine.map.id;
    }

    // 1. Dynamic Aspect-Fit Full-Map Zoomed-Out Camera!
    // Automatically computes the exact distance so ALL 24x14 tiles fit cleanly at zoomLevel = 1.0!
    const center = new THREE.Vector3(cols * 0.5, -0.1, rows * 0.5 + 0.35);
    const aspect = Math.max(0.9, this.camera.aspect);
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

    // Required distance to frame full width (25.6 units with margin) & height (15.8 units with margin)
    const distW = 26.2 / (2 * Math.tan(hFovRad / 2));
    const distH = 16.5 / (2 * Math.tan(vFovRad / 2));
    const fitDist = Math.max(distW, distH) * this.zoomLevel;

    // Elevation angle per camera preset (high enough for clean tactical clicking, tilted enough for awesome 3D depth!)
    let elevAngle = THREE.MathUtils.degToRad(52); // Tactical 3D default showing full map!
    if (this.cameraPreset === 'cinematic') {
      elevAngle = THREE.MathUtils.degToRad(36);
    } else if (this.cameraPreset === 'topdown') {
      elevAngle = THREE.MathUtils.degToRad(82);
    }

    const horizDist = Math.cos(elevAngle) * fitDist;
    const heightY = Math.sin(elevAngle) * fitDist;

    const targetPos = new THREE.Vector3(
      center.x + Math.sin(this.orbitYaw) * horizDist,
      heightY,
      center.z + Math.cos(this.orbitYaw) * horizDist
    );

    if (!this.camInitialized) {
      this.camCurrentPos.copy(targetPos);
      this.camCurrentLook.copy(center);
      this.camInitialized = true;
    } else {
      this.camCurrentPos.lerp(targetPos, 0.14);
      this.camCurrentLook.lerp(center, 0.14);
    }

    if (engine.screenShake > 0.2) {
      const m = engine.screenShake * 0.032;
      this.camera.position.set(
        this.camCurrentPos.x + (Math.random() - 0.5) * m,
        this.camCurrentPos.y + (Math.random() - 0.5) * m,
        this.camCurrentPos.z + (Math.random() - 0.5) * m
      );
    } else {
      this.camera.position.copy(this.camCurrentPos);
    }
    this.camera.lookAt(this.camCurrentLook);

    // 2. Animate Water Normal/Caustics, 9,000+ GPU Grass Wind Wave, Cloud Shadows, Trees & White House!
    const pbr = getPBRMaterials();
    this.grassWindUniform.value = t;
    pbr.waterNormalMap.offset.x = (t * 0.055) % 1;
    pbr.waterNormalMap.offset.y = (t * 0.038) % 1;
    pbr.cloudShadowTex.offset.x = (t * 0.012) % 1;
    pbr.cloudShadowTex.offset.y = (t * 0.006) % 1;
    for (const wt of pbr.waterTextures) {
      wt.offset.x = (t * 0.06) % 1;
      wt.offset.y = (Math.sin(t * 0.5) * 0.06 + t * 0.03) % 1;
    }
    for (let i = 0; i < this.waterMeshes.length; i++) {
      this.waterMeshes[i].position.y = WATER_Y + Math.sin(t * 2.2 + i * 1.1) * 0.018;
    }
    for (const fg of this.forestGroups) {
      fg.group.rotation.z = Math.sin(t * 1.7 + fg.phase) * 0.028;
      fg.group.rotation.x = Math.cos(t * 1.3 + fg.phase) * 0.018;
    }

    const pts = engine.roadPathPixels;
    const chevSpeed = engine.waveActive ? 0.42 : 0.18;
    for (const rc of this.roadChevrons) {
      const a = pts[rc.segIdx];
      const b = pts[rc.segIdx + 1];
      if (!a || !b) continue;
      const f = (rc.frac + t * chevSpeed) % 1;
      rc.mesh.position.set((a.x + (b.x - a.x) * f) / ts, CANYON_Y + 0.035, (a.y + (b.y - a.y) * f) / ts);
    }

    const beaconGlow = 0.55 + Math.sin(t * 6) * 0.45;
    for (const tb of this.turnBeacons) {
      tb.scale.setScalar(0.85 + beaconGlow * 0.4);
    }

    if (this.whiteHouseRig) {
      const wh = this.whiteHouseRig;
      wh.flagMesh.rotation.y = Math.sin(t * 6.5) * 0.22;
      wh.launchLight.intensity = engine.whiteHouseDestroyed ? 16 : engine.whLaunchFlash * 9;

      // Sync rotating White House Roof Autocannon toward player aim!
      wh.roofGunTurret.rotation.y = -engine.whGunAngle;
      wh.roofGunBarrel.position.x = -engine.whGunRecoil * 0.085;
      wh.roofGunMuzzle.visible = engine.whGunMuzzleFlash > 0.15;
      if (wh.roofGunMuzzle.visible) {
        wh.roofGunMuzzle.scale.setScalar(0.75 + engine.whGunMuzzleFlash * 0.8);
      }

      if (engine.whiteHouseDestroyed) {
        // Dramatic collapsing / sinking White House destruction animation!
        const collapse = Math.min(1, engine.whExplosionAge / 1.35);
        wh.buildingGroup.scale.set(1 + collapse * 0.14, Math.max(0.08, 1 - collapse * 0.92), 1 + collapse * 0.14);
        wh.buildingGroup.position.set(
          (Math.random() - 0.5) * (1 - collapse) * 0.16,
          -collapse * 0.35,
          (Math.random() - 0.5) * (1 - collapse) * 0.16
        );
        wh.buildingGroup.rotation.z = collapse * 0.24;
      } else {
        wh.buildingGroup.scale.set(1, 1, 1);
        wh.buildingGroup.position.set(0, 0, 0);
        wh.buildingGroup.rotation.z = 0;

        const active = engine.waveActive;
        const saluting = engine.obamaSaluteTimer > 0;
        const bounce = active ? Math.abs(Math.sin(t * 7.5)) * 0.11 : Math.sin(t * 2.4) * 0.02;
        wh.obamaRoot.position.y = 0.95 + bounce;
        wh.obamaLeftArm.rotation.z = saluting
          ? 2.2
          : active
            ? 1.5 + Math.sin(t * 10) * 0.85
            : 0.25 + Math.sin(t * 2.4) * 0.12;
        wh.obamaRightArm.rotation.z = saluting
          ? -2.3
          : active
            ? -1.2 + Math.cos(t * 9) * 0.75
            : -0.45 + Math.sin(t * 3.5) * 0.25;
      }
    }

    // 3. Air Corridor Visibility
    const hasAirEnemies = engine.enemies.some((e) => e.domain === 'air');
    const placingAA =
      interaction.placingTowerId === 'sam_launcher' ||
      interaction.placingTowerId === 'helios_laser' ||
      interaction.placingTowerId === 'ciws' ||
      interaction.placingTowerId === 'laser_turret' ||
      interaction.placingTowerId === 'reaper_pad' ||
      interaction.placingTowerId === 'mg_nest' ||
      interaction.placingTowerId === 'ew_radar';
    this.airCorridorGroup.visible = hasAirEnemies || placingAA || interaction.highlightAirCorridors;

    // 4. Sync 3D Towers with Recoil, Dedicated Rotary Barrels & Banked Orbiting Reaper UCAV!
    const activeTowerUids = new Set<string>();
    for (const tower of engine.towers) {
      activeTowerUids.add(tower.uid);
      let rig = this.towerRigs.get(tower.uid);
      if (!rig || rig.tierBuilt !== tower.tier) {
        if (rig) this.scene.remove(rig.root);
        rig = createTower3D(tower.towerId, tower.tier);
        this.scene.add(rig.root);
        this.towerRigs.set(tower.uid, rig);
      }

      rig.root.position.set(tower.x / ts, 0, tower.y / ts);
      rig.turret.rotation.y = -tower.angle;
      rig.recoilGroup.position.x = -tower.recoil * 0.095;
      rig.muzzleLight.visible = tower.muzzleFlash > 0.15;
      if (rig.muzzleLight.visible) {
        rig.muzzleLight.scale.setScalar(0.65 + tower.muzzleFlash * 1.15);
        rig.muzzleLight.rotation.z = t * 18;
      }

      if (rig.spinPart) {
        if (rig.spinAxis === 'x') {
          rig.spinPart.rotation.x = tower.spinPhase;
        } else {
          rig.spinPart.rotation.y = t * (tower.repairTimer > 0 ? 0.2 : 2.8);
        }
      }

      // Live Banked 3D Circular Patrol Flight for MQ-9 Reaper UCAV!
      if (rig.orbitDrone) {
        const oa = t * 1.65 + tower.col * 0.9 + tower.row;
        const orbitR = tower.repairTimer > 0 ? 0.05 : 0.42;
        rig.orbitDrone.position.set(
          Math.cos(oa) * orbitR,
          tower.repairTimer > 0 ? 0.22 : 1.32 + Math.sin(t * 2.8 + tower.col) * 0.08,
          Math.sin(oa) * orbitR
        );
        // Point nose tangent to orbit + realistic bank inward!
        rig.orbitDrone.rotation.y = -oa - Math.PI / 2;
        rig.orbitDrone.rotation.x = tower.repairTimer > 0 ? 0 : 0.26;
        if (rig.droneProp) {
          rig.droneProp.rotation.x = t * (tower.repairTimer > 0 ? 0 : 32);
        }
      }

      rig.empRing.visible = tower.empSlowTimer > 0;
      if (rig.empRing.visible) {
        rig.empRing.scale.setScalar(0.92 + Math.sin(t * 10) * 0.08);
      }

      if (tower.repairTimer > 0) {
        rig.turret.rotation.z = 0.22;
        rig.turret.position.y = Math.max(0.05, rig.baseTurretY - 0.06);
      } else {
        rig.turret.rotation.z = 0;
        rig.turret.position.y = rig.baseTurretY;
      }
    }
    for (const [uid, rig] of this.towerRigs.entries()) {
      if (!activeTowerUids.has(uid)) {
        this.scene.remove(rig.root);
        this.towerRigs.delete(uid);
      }
    }

    // 5. Sync 3D Enemies + Wave Boss Aura & Energy Shield Dome!
    const activeEnemyUids = new Set<string>();
    for (const enemy of engine.enemies) {
      activeEnemyUids.add(enemy.uid);
      let rig = this.enemyRigs.get(enemy.uid);
      if (!rig) {
        rig = createEnemy3D(enemy.enemyId, Boolean(enemy.isWaveBoss));
        this.scene.add(rig.root);
        this.enemyRigs.set(enemy.uid, rig);
      }

      const wx = enemy.x / ts;
      const wz = enemy.y / ts;
      const wy =
        enemy.domain === 'air'
          ? AIR_Y + Math.sin(t * 3.2 + enemy.rotorPhase * 0.1) * 0.12
          : CANYON_Y;
      rig.root.position.set(wx, wy, wz);
      rig.hull.rotation.y = -enemy.angle;

      if (rig.turret) {
        rig.turret.rotation.y = -(enemy.turretAngle - enemy.angle);
      }
      for (const r of rig.rotors) {
        r.rotation.y = enemy.rotorPhase;
      }
      for (const ab of rig.afterburners) {
        ab.scale.set(1, 0.8 + Math.sin(enemy.rotorPhase * 3.5) * 0.35, 1);
      }
      if (enemy.enemyId === 'emp_walker' || enemy.enemyId === 'tesla_mech') {
        rig.legs.forEach((leg, idx) => {
          leg.rotation.z = Math.sin(enemy.pathProgress * 0.22 + idx * 1.4) * 0.26;
        });
      } else if (
        enemy.enemyId === 'infantry' ||
        enemy.enemyId === 'flamethrower_troop' ||
        enemy.enemyId === 'sniper_team'
      ) {
        rig.legs.forEach((s, idx) => {
          s.position.y = Math.abs(Math.sin(enemy.pathProgress * 0.32 + idx * 1.6)) * 0.055;
        });
      }

      if (enemy.isWaveBoss) {
        rig.bossAura.visible = true;
        rig.bossAura.scale.setScalar(0.95 + Math.sin(t * 6) * 0.12);
        rig.bossAura.rotation.z = t * 2.2;
        const shielded = (enemy.bossShieldTimer ?? 0) > 0;
        rig.bossShield.visible = shielded;
        if (shielded) {
          rig.bossShield.rotation.y = t * 2.6;
          rig.bossShield.scale.setScalar(1.0 + Math.sin(t * 10) * 0.06);
        }
      }

      rig.muzzleLight.visible = enemy.muzzleFlash > 0.15;
    }
    for (const [uid, rig] of this.enemyRigs.entries()) {
      if (!activeEnemyUids.has(uid)) {
        this.scene.remove(rig.root);
        this.enemyRigs.delete(uid);
      }
    }

    // 6. Placement Tiles, Ghost Preview, Selected Tower Range Ring & Repair Mode Rings!
    this.placementTilesGroup.visible = Boolean(interaction.placingTowerId);
    if (interaction.placingTowerId) {
      for (const tm of this.placementTileMeshes) {
        const { col, row } = tm.userData as { col: number; row: number };
        const can = engine.canPlaceTower(col, row);
        tm.visible = can;
        const hovered = interaction.hoverTile?.col === col && interaction.hoverTile?.row === row;
        (tm.material as THREE.MeshBasicMaterial).opacity = hovered ? 0.42 : 0.1;
      }
    }

    // Placement Ghost + Range Ring
    let showRange = false;
    let rangeX = 0;
    let rangeZ = 0;
    let rangeRadius = 1;
    let rangeColor = '#4ade80';

    if (interaction.placingTowerId && interaction.hoverTile) {
      const { col, row } = interaction.hoverTile;
      const cfg = TOWER_MAP[interaction.placingTowerId];
      const canPlace = engine.canPlaceTower(col, row) && engine.funds >= cfg.cost;
      if (!this.ghostRig || this.ghostTowerId !== interaction.placingTowerId) {
        if (this.ghostRig) this.scene.remove(this.ghostRig.root);
        this.ghostRig = createTower3D(interaction.placingTowerId, 1);
        this.ghostTowerId = interaction.placingTowerId;
        this.scene.add(this.ghostRig.root);
      }
      this.ghostRig.root.visible = true;
      this.ghostRig.root.position.set(col + 0.5, 0.02, row + 0.5);
      showRange = true;
      rangeX = col + 0.5;
      rangeZ = row + 0.5;
      rangeRadius = cfg.tiers[0].range;
      rangeColor = canPlace ? '#4ade80' : '#ef4444';
    } else if (this.ghostRig) {
      this.ghostRig.root.visible = false;
    }

    // Selected tower range & golden ring
    const selTower =
      engine.selectedTowerUid && !interaction.placingTowerId
        ? engine.towers.find((tw) => tw.uid === engine.selectedTowerUid)
        : undefined;
    if (selTower) {
      const tierCfg = TOWER_MAP[selTower.towerId].tiers[selTower.tier - 1];
      showRange = true;
      rangeX = selTower.x / ts;
      rangeZ = selTower.y / ts;
      rangeRadius = tierCfg.range * selTower.buffedRangeMult;
      rangeColor = '#fbbf24';
      this.selectedRingMesh.visible = true;
      this.selectedRingMesh.position.set(rangeX, 0.04, rangeZ);
    } else {
      this.selectedRingMesh.visible = false;
    }

    this.rangeRingMesh.visible = showRange;
    this.rangeFillMesh.visible = showRange;
    if (showRange) {
      this.rangeRingMesh.position.set(rangeX, 0.045, rangeZ);
      this.rangeRingMesh.scale.setScalar(rangeRadius);
      (this.rangeRingMesh.material as THREE.MeshBasicMaterial).color.set(rangeColor);

      this.rangeFillMesh.position.set(rangeX, 0.035, rangeZ);
      this.rangeFillMesh.scale.setScalar(rangeRadius);
      (this.rangeFillMesh.material as THREE.MeshBasicMaterial).color.set(rangeColor);
    }

    // Repair Mode 3D Pulsing Rings on Damaged/Offline Towers
    while (this.repairRingsGroup.children.length > 0) {
      this.repairRingsGroup.remove(this.repairRingsGroup.children[0]);
    }
    if (interaction.repairMode) {
      const pulse = 0.55 + Math.sin(t * 7) * 0.1;
      for (const tw of engine.towers) {
        if (tw.repairTimer <= 0 && tw.hp >= tw.maxHp) continue;
        const canAfford = engine.funds >= engine.getRepairCost(tw);
        const hovered = interaction.hoverTile?.col === tw.col && interaction.hoverTile?.row === tw.row;
        const rMesh = new THREE.Mesh(
          this.unitRing,
          new THREE.MeshBasicMaterial({
            color: canAfford ? (hovered ? '#d9f99d' : '#a3e635') : '#f87171',
            side: THREE.DoubleSide,
            transparent: true,
            opacity: hovered ? 0.95 : 0.72,
          })
        );
        rMesh.rotation.x = -Math.PI / 2;
        rMesh.position.set(tw.x / ts, 0.08, tw.y / ts);
        rMesh.scale.setScalar(hovered ? 0.68 : pulse);
        this.repairRingsGroup.add(rMesh);
      }
    }

    // 7. Rebuild Lightweight 3D Dynamic Combat VFX (Projectiles, Lasers, Missiles, Strikes, Explosions, Fallout!)
    this.renderDynamicCombat3D(engine, ts, t);

    // 8. 3D Weather Particles & Dynamic Lighting Flashes
    this.ensureWeatherPoints(engine);
    if (this.weatherPoints && this.weatherPositions) {
      const posArr = this.weatherPositions;
      const count = posArr.length / 3;
      for (let i = 0; i < count; i++) {
        let px = posArr[i * 3];
        let py = posArr[i * 3 + 1];
        let pz = posArr[i * 3 + 2];
        if (engine.weather === 'rain') {
          py -= 0.36;
          px += 0.05;
        } else if (engine.weather === 'snow') {
          py -= 0.045;
          px += Math.sin(t * 1.6 + i) * 0.015;
        } else {
          px += 0.22;
          py -= 0.025;
        }
        if (py < -0.3) {
          py = 9.5;
          px = Math.random() * cols;
          pz = Math.random() * rows;
        }
        if (px > cols) px -= cols;
        if (px < 0) px += cols;
        posArr[i * 3] = px;
        posArr[i * 3 + 1] = py;
        posArr[i * 3 + 2] = pz;
      }
      this.weatherPoints.geometry.attributes.position.needsUpdate = true;
    }

    // Dynamic point-light explosion / lightning flash
    let maxGlow = 0;
    let gx = cols / 2;
    let gz = rows / 2;
    for (const eg of engine.explosionGlows) {
      const intensity = (eg.life / eg.maxLife) * (eg.radius / 20);
      if (intensity > maxGlow) {
        maxGlow = intensity;
        gx = eg.x / ts;
        gz = eg.y / ts;
      }
    }
    this.flashLight.position.set(gx, 1.8, gz);
    this.flashLight.intensity = maxGlow * 6 + engine.lightningFlash * 5;
    this.flashLight.color.set(engine.lightningFlash > 0.2 ? '#e0f2fe' : '#ffedd5');

    // Render 3D WebGL Scene through Cinematic Post-Processing (Bloom + ACES Output)!
    this.composer.render();

    // 9. Render Crisp Screen-Projected 2D Tactical Overlay (HP Bars, Floating Damage/Cash, Obama Speech, Nuke Flash!)
    if (hudCtx && overlayW > 0 && overlayH > 0) {
      this.renderProjectedOverlay2D(hudCtx, engine, interaction, overlayW, overlayH);
    }
  }

  private renderDynamicCombat3D(engine: GameEngine, ts: number, t: number): void {
    // Clear ephemeral frame VFX meshes (geometries are shared so zero GC thrash!)
    while (this.dynamicVfxGroup.children.length > 0) {
      this.dynamicVfxGroup.remove(this.dynamicVfxGroup.children[0]);
    }

    // Helper: add 3D beam cylinder between two 3D points
    const addBeam3D = (p1: THREE.Vector3, p2: THREE.Vector3, radius: number, color: string, opacity: number) => {
      const dir = this.tmpVec.subVectors(p2, p1);
      const len = dir.length();
      if (len < 0.01) return;
      const mid = this.tmpVec2.addVectors(p1, p2).multiplyScalar(0.5);
      const mesh = new THREE.Mesh(
        this.unitCyl,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity })
      );
      mesh.position.copy(mid);
      mesh.scale.set(radius, len, radius);
      this.tmpQuat.setFromUnitVectors(this.tmpUp, dir.normalize());
      mesh.quaternion.copy(this.tmpQuat);
      this.dynamicVfxGroup.add(mesh);
    };

    // 0. Persistent Textured Blast Scorch Crater Decals on Terrain!
    for (const s of engine.scorchMarks) {
      const sx = s.x / ts;
      const sz = s.y / ts;
      const tc = Math.max(0, Math.min(engine.map.cols - 1, Math.floor(sx)));
      const tr = Math.max(0, Math.min(engine.map.rows - 1, Math.floor(sz)));
      const isR = engine.grid[tr]?.[tc] === 'road' || engine.grid[tr]?.[tc] === 'spawn' || engine.grid[tr]?.[tc] === 'hq';
      const decal = new THREE.Mesh(this.unitPlane, this.scorchDecalMat);
      decal.rotation.x = -Math.PI / 2;
      decal.position.set(sx, isR ? CANYON_Y + 0.025 : 0.025, sz);
      decal.scale.setScalar((s.radius / ts) * 2.1);
      this.dynamicVfxGroup.add(decal);
    }

    // 1. Lingering Nuclear Radiation Fallout Zones (Pulsing Glowing Green 3D Ground Discs!)
    for (const rz of engine.radiationZones) {
      const alpha = Math.min(1, rz.life / 3) * (0.24 + Math.sin(t * 4.5) * 0.07);
      const radTiles = rz.radius / ts;
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(radTiles, 32),
        new THREE.MeshBasicMaterial({
          color: '#84cc16',
          transparent: true,
          opacity: alpha,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(rz.x / ts, 0.06, rz.y / ts);
      this.dynamicVfxGroup.add(disc);

      const border = new THREE.Mesh(
        this.unitRing,
        new THREE.MeshBasicMaterial({ color: '#bef264', transparent: true, opacity: alpha * 2.2, side: THREE.DoubleSide })
      );
      border.rotation.x = -Math.PI / 2;
      border.position.set(rz.x / ts, 0.08, rz.y / ts);
      border.scale.setScalar(radTiles);
      this.dynamicVfxGroup.add(border);
    }

    // 2. Friendly 3D Projectiles (Bullets, Homing Missiles, Parabolic Artillery Shells!)
    for (const p of engine.projectiles) {
      const px = p.x / ts;
      const pz = p.y / ts;
      let py = p.domain === 'air' ? AIR_Y : 0.42;
      if (p.kind === 'shell') {
        const traveled = Math.hypot(p.x - p.startX, p.y - p.startY);
        const frac = Math.min(1, Math.max(0, traveled / Math.max(1, p.totalDist)));
        py = 0.35 + Math.sin(frac * Math.PI) * 1.9;
      } else if (p.kind === 'missile') {
        py = p.domain === 'air' ? AIR_Y * 0.85 : 0.65;
      }

      if (p.kind === 'missile') {
        const m = new THREE.Mesh(this.unitCone, new THREE.MeshBasicMaterial({ color: p.color }));
        m.position.set(px, py, pz);
        m.scale.set(0.065, 0.14, 0.065);
        m.rotation.z = -Math.PI / 2;
        m.rotation.y = -p.angle;
        this.dynamicVfxGroup.add(m);
      } else {
        const b = new THREE.Mesh(this.unitSphere, new THREE.MeshBasicMaterial({ color: p.color }));
        b.position.set(px, py, pz);
        b.scale.setScalar(p.kind === 'shell' ? 0.11 : 0.065);
        this.dynamicVfxGroup.add(b);
      }

      // Luminous 3D projectile ribbon trail
      if (p.trail.length >= 2) {
        const prev = p.trail[0];
        addBeam3D(
          new THREE.Vector3(prev.x / ts, py * 0.9, prev.y / ts),
          new THREE.Vector3(px, py, pz),
          p.kind === 'missile' || p.kind === 'shell' ? 0.04 : 0.022,
          p.color,
          0.55
        );
      }
    }

    // 3. Hostile Enemy Return Fire Bolts & Missiles
    for (const ep of engine.enemyProjectiles) {
      const px = ep.x / ts;
      const pz = ep.y / ts;
      const py = 0.55;
      const m = new THREE.Mesh(this.unitSphere, new THREE.MeshBasicMaterial({ color: ep.color }));
      m.position.set(px, py, pz);
      m.scale.setScalar(ep.weaponKind === 'rail' ? 0.095 : 0.075);
      this.dynamicVfxGroup.add(m);
      if (ep.trail.length >= 2) {
        const prev = ep.trail[0];
        addBeam3D(
          new THREE.Vector3(prev.x / ts, py, prev.y / ts),
          new THREE.Vector3(px, py, pz),
          ep.weaponKind === 'rail' ? 0.045 : 0.025,
          ep.color,
          0.65
        );
      }
    }

    // 4. Instant Volumetric 3D HELIOS Laser Beams!
    for (const lb of engine.laserBeams) {
      const alpha = Math.max(0, lb.life / lb.maxLife);
      const p1 = new THREE.Vector3(lb.x1 / ts, 0.45, lb.y1 / ts);
      const p2 = new THREE.Vector3(lb.x2 / ts, 0.45, lb.y2 / ts);
      addBeam3D(p1, p2, 0.075, lb.color, alpha * 0.5);
      addBeam3D(p1, p2, 0.028, lb.coreColor, alpha);
    }

    // 4b. Manual White House Roof Autocannon Ballistic Tracer Rounds (requires leading shots!)
    for (const b of engine.whBullets) {
      const bx = b.x / ts;
      const bz = b.y / ts;
      const by = 0.85;
      const slug = new THREE.Mesh(this.unitSphere, new THREE.MeshBasicMaterial({ color: '#fef08a' }));
      slug.position.set(bx, by, bz);
      slug.scale.setScalar(0.085);
      this.dynamicVfxGroup.add(slug);
      if (b.trail.length >= 2) {
        const prev = b.trail[0];
        addBeam3D(
          new THREE.Vector3(prev.x / ts, by, prev.y / ts),
          new THREE.Vector3(bx, by, bz),
          0.032,
          '#f59e0b',
          0.85
        );
      }
    }

    // 5. White House High-Arc 3D Tomahawk & Nuclear ICBM Missiles!
    for (const m of engine.whiteHouseMissiles) {
      const mx = m.x / ts;
      const mz = m.y / ts;
      const my = 0.7 + m.lift / ts;
      const body = new THREE.Mesh(
        this.unitCone,
        new THREE.MeshBasicMaterial({ color: m.isNuke ? '#a3e635' : '#f97316' })
      );
      body.position.set(mx, my, mz);
      body.scale.setScalar(m.isNuke ? 0.2 : 0.13);
      body.rotation.z = -Math.PI / 2;
      body.rotation.y = -m.angle;
      this.dynamicVfxGroup.add(body);

      // Glowing exhaust flame + target reticle on ground
      const flame = new THREE.Mesh(
        this.unitSphere,
        new THREE.MeshBasicMaterial({ color: m.isNuke ? '#fef08a' : '#fb923c' })
      );
      flame.position.set(mx, my, mz);
      flame.scale.setScalar(m.isNuke ? 0.28 : 0.16);
      this.dynamicVfxGroup.add(flame);

      const reticle = new THREE.Mesh(
        this.unitRing,
        new THREE.MeshBasicMaterial({
          color: m.isNuke ? '#a3e635' : '#ef4444',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.75,
        })
      );
      reticle.rotation.x = -Math.PI / 2;
      reticle.position.set(m.targetX / ts, 0.07, m.targetY / ts);
      reticle.scale.setScalar((m.blastRadius / ts) * (0.85 + Math.sin(t * 14) * 0.1));
      this.dynamicVfxGroup.add(reticle);
    }

    // 6. Presidential Active Strikes (3D A-10 Warthog, B-2 Spirit Stealth Bomber, & Towering Orbital Plasma Pillar!)
    const activeStrikeUids = new Set<string>();
    for (const st of engine.activeStrikes) {
      activeStrikeUids.add(st.uid);
      if (st.strikeId === 'orbital_laser') {
        const ox = st.targetX / ts;
        const oz = st.targetY / ts;
        const p1 = new THREE.Vector3(ox, 16, oz);
        const p2 = new THREE.Vector3(ox, CANYON_Y, oz);
        const pulse = 0.65 + Math.sin(t * 36) * 0.35;
        addBeam3D(p1, p2, 0.45 * pulse, '#38bdf8', 0.48);
        addBeam3D(p1, p2, 0.18 * pulse, '#ffffff', 0.95);
      } else {
        let rig = this.strikePlaneRigs.get(st.uid);
        if (!rig) {
          rig = createStrikePlane3D(st.strikeId);
          this.scene.add(rig);
          this.strikePlaneRigs.set(st.uid, rig);
        }
        rig.position.set(st.planeX / ts, st.strikeId === 'b2_carpet' ? 4.2 : 3.1, st.planeY / ts);
        rig.rotation.y = -st.angle;
      }
    }
    for (const [uid, rig] of this.strikePlaneRigs.entries()) {
      if (!activeStrikeUids.has(uid)) {
        this.scene.remove(rig);
        this.strikePlaneRigs.delete(uid);
      }
    }

    // 7. Towering 3D Nuclear Mushroom Clouds!
    for (const mc of engine.mushroomClouds) {
      const f = Math.min(1, mc.age / mc.duration);
      const fade = f < 0.72 ? 1 : Math.max(0, 1 - (f - 0.72) / 0.28);
      const rise = Math.pow(Math.min(1, f * 2.1), 0.6);
      const mx = mc.x / ts;
      const mz = mc.y / ts;

      // Expanding ground shockwave ring
      const shock = new THREE.Mesh(
        this.unitRing,
        new THREE.MeshBasicMaterial({
          color: '#fef08a',
          transparent: true,
          opacity: fade * 0.75,
          side: THREE.DoubleSide,
        })
      );
      shock.rotation.x = -Math.PI / 2;
      shock.position.set(mx, 0.12, mz);
      shock.scale.setScalar(0.5 + f * 5.8);
      this.dynamicVfxGroup.add(shock);

      // Rising stem column
      const stemH = 0.8 + rise * 4.2;
      const stem = new THREE.Mesh(
        this.unitCyl,
        new THREE.MeshStandardMaterial({
          color: '#78716c',
          emissive: '#f97316',
          emissiveIntensity: fade * 0.9,
          transparent: true,
          opacity: fade * 0.9,
        })
      );
      stem.position.set(mx, stemH * 0.5, mz);
      stem.scale.set(0.55 + f * 0.25, stemH, 0.55 + f * 0.25);
      this.dynamicVfxGroup.add(stem);

      // Iconic glowing mushroom cap dome!
      const cap = new THREE.Mesh(
        this.unitSphere,
        new THREE.MeshStandardMaterial({
          color: '#fb923c',
          emissive: '#fde047',
          emissiveIntensity: fade * 1.4,
          transparent: true,
          opacity: fade * 0.94,
        })
      );
      cap.position.set(mx, stemH + 0.4, mz);
      cap.scale.set(1.6 + rise * 1.5, 0.95 + rise * 0.55, 1.6 + rise * 1.5);
      this.dynamicVfxGroup.add(cap);
    }

    // 7b. EPIC MULTI-STAGE 3D BOSS DESTRUCTION DETONATION (Shockwave Rings, Plasma Pillar & Tumbling Flaming Debris!)
    for (const bd of engine.bossDeaths) {
      const f = Math.min(1, bd.age / bd.duration);
      const fade = f < 0.7 ? 1 : Math.max(0, 1 - (f - 0.7) / 0.3);
      const bx = bd.x / ts;
      const bz = bd.y / ts;
      const baseY = bd.isAir ? AIR_Y : CANYON_Y + 0.15;

      // 3 Staggered Expanding 3D Shockwave Rings
      const ringColors = ['#ffffff', '#facc15', '#ef4444'];
      for (let ri = 0; ri < 3; ri++) {
        const rf = Math.max(0, f - ri * 0.12);
        if (rf <= 0) continue;
        const rAlpha = Math.max(0, (1 - rf * 1.15) * 0.9);
        const shock = new THREE.Mesh(
          this.unitRing,
          new THREE.MeshBasicMaterial({
            color: ringColors[ri],
            side: THREE.DoubleSide,
            transparent: true,
            opacity: rAlpha,
          })
        );
        shock.rotation.x = -Math.PI / 2;
        shock.position.set(bx, baseY + 0.1 + ri * 0.18, bz);
        shock.scale.setScalar(0.5 + rf * (4.8 - ri * 0.6));
        this.dynamicVfxGroup.add(shock);
      }

      // Blinding Core Implosion -> Expanding Fiery Plasma Sphere
      if (f < 0.55) {
        const cf = f / 0.55;
        const core = new THREE.Mesh(
          this.unitSphere,
          new THREE.MeshBasicMaterial({
            color: cf < 0.25 ? '#ffffff' : cf < 0.6 ? '#fde047' : '#f97316',
            transparent: true,
            opacity: (1 - cf) * 0.95,
          })
        );
        core.position.set(bx, baseY + 0.45 + cf * 0.9, bz);
        core.scale.setScalar(0.45 + Math.sin(cf * Math.PI) * 1.9);
        this.dynamicVfxGroup.add(core);
      }

      // Towering Vertical Energy/Fire Pillar
      const pillarH = 0.6 + Math.sin(Math.min(1, f * 1.4) * Math.PI) * 3.8;
      if (pillarH > 0.2) {
        const pillar = new THREE.Mesh(
          this.unitCyl,
          new THREE.MeshBasicMaterial({
            color: '#fb923c',
            transparent: true,
            opacity: fade * 0.55,
          })
        );
        pillar.position.set(bx, baseY + pillarH * 0.5, bz);
        pillar.scale.set(0.35 + f * 0.55, pillarH, 0.35 + f * 0.55);
        this.dynamicVfxGroup.add(pillar);
      }

      // 14 Tumbling Flaming Armored 3D Debris Chunks flying outward in parabolic gravity arcs!
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + seededRand(i * 19) * 0.5;
        const spd = 1.6 + seededRand(i * 23) * 2.6;
        const vy0 = 2.4 + seededRand(i * 29) * 2.8;
        const dx = Math.cos(ang) * spd * bd.age;
        const dz = Math.sin(ang) * spd * bd.age;
        const dy = Math.max(0.06, vy0 * bd.age - 3.6 * bd.age * bd.age);

        const chunk = new THREE.Mesh(
          this.unitBox,
          new THREE.MeshBasicMaterial({
            color: i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#f97316' : '#3f3f46',
            transparent: true,
            opacity: fade,
          })
        );
        chunk.position.set(bx + dx, baseY + dy, bz + dz);
        chunk.scale.set(0.16, 0.09, 0.14);
        chunk.rotation.set(bd.age * 7 + i, bd.age * 9 + i * 2, bd.age * 5);
        this.dynamicVfxGroup.add(chunk);
      }
    }

    // 7c. DRAMATIC 3D WHITE HOUSE EXPLOSION ANIMATION (Blazing Fireball, Shockwaves & Flying White Limestone Columns/Rubble!)
    if (engine.whiteHouseDestroyed && engine.whExplosionAge > 0) {
      const hq = engine.map.roadWaypoints[engine.map.roadWaypoints.length - 1];
      const wx = hq.col + 0.25;
      const wz = hq.row + 0.5;
      const age = engine.whExplosionAge;
      const f = Math.min(1, age / engine.whExplosionDuration);
      const fade = f < 0.72 ? 1 : Math.max(0, 1 - (f - 0.72) / 0.28);

      // 3 Huge Staggered Expanding Shockwave Rings across the South Lawn
      const ringCols = ['#ffffff', '#fde047', '#ef4444'];
      for (let ri = 0; ri < 3; ri++) {
        const rf = Math.max(0, f - ri * 0.1);
        if (rf <= 0) continue;
        const sh = new THREE.Mesh(
          this.unitRing,
          new THREE.MeshBasicMaterial({
            color: ringCols[ri],
            side: THREE.DoubleSide,
            transparent: true,
            opacity: Math.max(0, (1 - rf * 1.1) * 0.92),
          })
        );
        sh.rotation.x = -Math.PI / 2;
        sh.position.set(wx, 0.16 + ri * 0.2, wz);
        sh.scale.setScalar(0.8 + rf * (6.2 - ri * 0.8));
        this.dynamicVfxGroup.add(sh);
      }

      // Colossal Rising White House Fireball & Smoke Plume
      const dome = new THREE.Mesh(
        this.unitSphere,
        new THREE.MeshStandardMaterial({
          color: '#fb923c',
          emissive: '#fef08a',
          emissiveIntensity: fade * 1.6,
          transparent: true,
          opacity: fade * 0.92,
        })
      );
      dome.position.set(wx, 0.6 + f * 2.8, wz);
      dome.scale.set(1.2 + f * 2.2, 1.0 + f * 1.6, 1.2 + f * 2.2);
      this.dynamicVfxGroup.add(dome);

      // 24 Tumbling White House Limestone Masonry Blocks, Broken White Columns & Flaming Roof Beams!
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2 + seededRand(i * 17) * 0.4;
        const spd = 1.4 + seededRand(i * 23) * 3.1;
        const vy0 = 2.8 + seededRand(i * 31) * 3.6;
        const dx = Math.cos(ang) * spd * age;
        const dz = Math.sin(ang) * spd * age;
        const dy = Math.max(0.08, 0.5 + vy0 * age - 3.8 * age * age);

        const isColumn = i % 4 === 0;
        const isFire = i % 3 === 0;
        const piece = new THREE.Mesh(
          isColumn ? this.unitCyl : this.unitBox,
          new THREE.MeshStandardMaterial({
            color: isFire ? '#f97316' : '#f1f5f9',
            emissive: isFire ? '#ef4444' : '#000000',
            emissiveIntensity: isFire ? 1.2 : 0,
            roughness: 0.7,
          })
        );
        piece.position.set(wx + dx, dy, wz + dz);
        if (isColumn) {
          piece.scale.set(0.06, 0.42, 0.06);
        } else {
          piece.scale.set(0.22, 0.16, 0.18);
        }
        piece.rotation.set(age * 6 + i, age * 8 + i * 2, age * 5);
        this.dynamicVfxGroup.add(piece);
      }
    }

    // 8. Soft Alpha-Blended Billboard Fire, Billowing Smoke & Spark Sprites (looks 10x better than solid spheres!)
    const maxParticles = Math.min(engine.particles.length, 240);
    for (let i = 0; i < maxParticles; i++) {
      const pt = engine.particles[i];
      const frac = Math.max(0, pt.life / pt.maxLife);
      const px = pt.x / ts;
      const pz = pt.y / ts;
      const py = pt.kind === 'smoke' ? 0.32 + (1 - frac) * 1.25 : 0.25 + (1 - frac) * 0.72;

      if (pt.kind === 'ring') {
        const ring = new THREE.Mesh(
          this.unitRing,
          new THREE.MeshBasicMaterial({
            color: pt.color,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: frac * 0.85,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(px, 0.08, pz);
        ring.scale.setScalar((pt.size * (1 - frac * 0.7)) / ts);
        this.dynamicVfxGroup.add(ring);
      } else if (pt.kind === 'smoke') {
        const sp = new THREE.Sprite(this.smokeSpriteMat);
        sp.position.set(px, py, pz);
        const s = Math.max(0.24, (pt.size / ts) * (3.6 - frac * 1.2));
        sp.scale.set(s, s, 1);
        this.dynamicVfxGroup.add(sp);
      } else if (pt.kind === 'fire') {
        const sp = new THREE.Sprite(this.fireSpriteMat);
        sp.position.set(px, py, pz);
        const s = Math.max(0.26, (pt.size / ts) * (2.6 + (1 - frac) * 1.1));
        sp.scale.set(s, s, 1);
        this.dynamicVfxGroup.add(sp);
      } else {
        const m = new THREE.Mesh(
          pt.kind === 'debris' || pt.kind === 'casing' ? this.unitBox : this.unitSphere,
          new THREE.MeshBasicMaterial({
            color: pt.color.startsWith('rgba') ? '#57534e' : pt.color,
            transparent: true,
            opacity: frac * 0.95,
          })
        );
        m.position.set(px, py, pz);
        const s = Math.max(0.038, (pt.size / ts) * 1.05);
        m.scale.setScalar(s);
        this.dynamicVfxGroup.add(m);
      }
    }

    // Layered Additive Fiery Starburst Explosion Billboards (triggers real UnrealBloom glow!)
    for (const eg of engine.explosionGlows) {
      const f = Math.max(0, eg.life / eg.maxLife);
      const fireSp = new THREE.Sprite(this.fireSpriteMat);
      fireSp.position.set(eg.x / ts, 0.48 + (1 - f) * 0.35, eg.y / ts);
      const sz = (eg.radius / ts) * (2.2 - f * 0.5);
      fireSp.scale.set(sz, sz, 1);
      this.dynamicVfxGroup.add(fireSp);

      const smokeSp = new THREE.Sprite(this.smokeSpriteMat);
      smokeSp.position.set(eg.x / ts, 0.65 + (1 - f) * 0.65, eg.y / ts);
      smokeSp.scale.set(sz * 0.85, sz * 0.85, 1);
      this.dynamicVfxGroup.add(smokeSp);
    }
  }

  private projectTo2D(wx: number, wy: number, wz: number, w: number, h: number): { x: number; y: number; visible: boolean } {
    this.tmpVec.set(wx, wy, wz);
    this.tmpVec.project(this.camera);
    return {
      x: (this.tmpVec.x * 0.5 + 0.5) * w,
      y: (-this.tmpVec.y * 0.5 + 0.5) * h,
      visible: this.tmpVec.z >= -1 && this.tmpVec.z <= 1,
    };
  }

  /**
   * Renders crisp 2D screen-projected tactical HUD elements over the 3D WebGL scene:
   * - Enemy HP bars & Air badges
   * - Tower HP bars, Offline Repair/Paused rings & Repair Mode $XX price tags
   * - White House HP bar & President Obama's speech bubble
   * - Floating combat text (+$25, REPAIRED!, WAVE CLEAR)
   * - Full-screen Nuke / Lightning flash
   */
  private renderProjectedOverlay2D(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    interaction: Render3DInteractionState,
    w: number,
    h: number
  ): void {
    ctx.clearRect(0, 0, w, h);
    const ts = engine.map.tileSize;

    // 1. Enemy HP Bars (with prominent Gold/Crimson Wave Boss Header & Shield Indicator!)
    for (const enemy of engine.enemies) {
      const cfg = ENEMY_MAP[enemy.enemyId];
      const isBoss = Boolean(enemy.isWaveBoss || cfg.traits.includes('boss'));
      const ey = enemy.domain === 'air' ? AIR_Y + (isBoss ? 0.95 : 0.55) : CANYON_Y + (isBoss ? 1.15 : 0.72);
      const p = this.projectTo2D(enemy.x / ts, ey, enemy.y / ts, w, h);
      if (!p.visible) continue;

      const bw = isBoss ? 68 : 28;
      const bh = isBoss ? 7 : 4;
      const ratio = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));

      if (enemy.isWaveBoss && enemy.bossTitle) {
        ctx.font = 'bold 9.5px monospace';
        const tw = ctx.measureText(`â˜… ${enemy.bossTitle} â˜…`).width + 10;
        ctx.fillStyle = 'rgba(69, 10, 10, 0.92)';
        ctx.strokeStyle = (enemy.bossShieldTimer ?? 0) > 0 ? '#38bdf8' : '#facc15';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(p.x - tw / 2, p.y - bh - 18, tw, 14, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = (enemy.bossShieldTimer ?? 0) > 0 ? '#7dd3fc' : '#fde047';
        ctx.textAlign = 'center';
        ctx.fillText(`â˜… ${enemy.bossTitle} â˜…`, p.x, p.y - bh - 7.5);
      }

      ctx.fillStyle = 'rgba(9, 11, 10, 0.88)';
      ctx.fillRect(p.x - bw / 2 - 1, p.y - bh - 1, bw + 2, bh + 2);
      ctx.fillStyle =
        (enemy.bossShieldTimer ?? 0) > 0
          ? '#38bdf8'
          : isBoss
            ? '#ef4444'
            : ratio > 0.55
              ? '#22c55e'
              : ratio > 0.28
                ? '#f59e0b'
                : '#ef4444';
      ctx.fillRect(p.x - bw / 2, p.y - bh, bw * ratio, bh);

      if (enemy.domain === 'air') {
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('âœˆ', p.x + bw / 2 + 2, p.y + 1);
      }
    }

    // 2. Tower Integrity Bars, Offline Repair Countdown & Field Repair Price Badges
    for (const tw of engine.towers) {
      const isOffline = tw.repairTimer > 0;
      const needsRepair = isOffline || tw.hp < tw.maxHp;

      if (isOffline) {
        const p = this.projectTo2D(tw.x / ts, 0.75, tw.y / ts, w, h);
        if (p.visible) {
          const prog = 1 - tw.repairTimer / tw.maxRepairTime;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
          ctx.stroke();
          ctx.fillStyle = '#fde68a';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`${Math.ceil(tw.repairTimer)}s`, p.x, p.y + 3.5);

          ctx.fillStyle = engine.waveActive ? 'rgba(127, 29, 29, 0.92)' : 'rgba(120, 53, 15, 0.95)';
          ctx.beginPath();
          ctx.roundRect(p.x - 24, p.y + 16, 48, 13, 3);
          ctx.fill();
          ctx.fillStyle = engine.waveActive ? '#fecaca' : '#fde68a';
          ctx.font = 'bold 8.5px monospace';
          ctx.fillText(engine.waveActive ? 'REPAIR' : 'PAUSED', p.x, p.y + 25);
        }
      } else if (tw.hp < tw.maxHp) {
        const p = this.projectTo2D(tw.x / ts, 0.85, tw.y / ts, w, h);
        if (p.visible) {
          const ratio = Math.max(0, Math.min(1, tw.hp / tw.maxHp));
          const bw = 34;
          ctx.fillStyle = 'rgba(10, 12, 10, 0.88)';
          ctx.fillRect(p.x - bw / 2 - 1, p.y - 5, bw + 2, 6);
          ctx.fillStyle = ratio > 0.5 ? '#4ade80' : ratio > 0.25 ? '#facc15' : '#ef4444';
          ctx.fillRect(p.x - bw / 2, p.y - 4, bw * ratio, 4);
        }
      }

      if (interaction.repairMode && needsRepair) {
        const cost = engine.getRepairCost(tw);
        const canAfford = engine.funds >= cost;
        const p = this.projectTo2D(tw.x / ts, 1.25, tw.y / ts, w, h);
        if (p.visible) {
          const txt = `ðŸ”§ $${cost}`;
          ctx.font = 'bold 11px monospace';
          const twid = ctx.measureText(txt).width + 12;
          ctx.fillStyle = canAfford ? 'rgba(20, 54, 14, 0.94)' : 'rgba(69, 10, 10, 0.94)';
          ctx.strokeStyle = canAfford ? '#a3e635' : '#f87171';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(p.x - twid / 2, p.y - 14, twid, 17, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = canAfford ? '#d9f99d' : '#fecaca';
          ctx.textAlign = 'center';
          ctx.fillText(txt, p.x, p.y - 2);
        }
      }
    }

    // 3. White House HP Bar + President Obama Callout Bubble!
    const hq = engine.map.roadWaypoints[engine.map.roadWaypoints.length - 1];
    const whBarPos = this.projectTo2D(hq.col + 0.25, 1.95, hq.row + 0.5, w, h);
    if (whBarPos.visible) {
      const bw = 64;
      const ratio = Math.max(0, Math.min(1, engine.hqHealth / engine.maxHqHealth));
      ctx.fillStyle = 'rgba(10, 14, 12, 0.88)';
      ctx.beginPath();
      ctx.roundRect(whBarPos.x - bw / 2 - 2, whBarPos.y - 6, bw + 4, 9, 3);
      ctx.fill();
      ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#eab308' : '#ef4444';
      ctx.fillRect(whBarPos.x - bw / 2, whBarPos.y - 4, bw * ratio, 5);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.beginPath();
      ctx.roundRect(whBarPos.x - 36, whBarPos.y + 5, 72, 13, 3);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 8.5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('WHITE HOUSE', whBarPos.x, whBarPos.y + 14.5);

      if (engine.obamaSpeech) {
        const txt = engine.obamaSpeech;
        ctx.font = 'bold 10px monospace';
        const sw = ctx.measureText(txt).width + 14;
        const bx = Math.min(w - sw - 8, whBarPos.x - sw / 2);
        const by = whBarPos.y - 30;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(bx, by, sw, 18, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'center';
        ctx.fillText(txt, bx + sw / 2, by + 12.5);
      }
    }

    // 4. Floating Combat Text (+$25, REPAIRED, TIER UP, WAVE CLEAR)
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    for (const ft of engine.floatingTexts) {
      const p = this.projectTo2D(ft.x / ts, 0.9 + (1 - ft.life / ft.maxLife) * 0.9, ft.y / ts, w, h);
      if (!p.visible) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.fillStyle = 'rgba(0,0,0,0.8)';
      ctx.fillText(ft.text, p.x + 1, p.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;

    // 5. Full-screen Nuke Blinding Flash or Lightning Flash
    if (engine.nukeFlash > 0.01) {
      ctx.fillStyle = `rgba(255, 252, 224, ${Math.min(0.92, engine.nukeFlash * 0.92)})`;
      ctx.fillRect(0, 0, w, h);
    } else if (engine.lightningFlash > 0.05) {
      ctx.fillStyle = `rgba(224, 242, 254, ${engine.lightningFlash * 0.25})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
