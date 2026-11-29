import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { publicAsset } from '../../platform/publicAsset';

export interface CustomModelEntry {
  /** Path under /models/, e.g. "abrams_turret.glb" */
  file: string;
  /** Target world size (largest horizontal dimension in tile units, default ~0.85 for towers/ground, ~1.1 for air) */
  targetSize?: number;
  /** Extra Y rotation offset in degrees if the source GLB faces +Z or -Z instead of +X */
  rotationYDeg?: number;
  /** Vertical Y offset adjustment in tile units */
  offsetY?: number;
}

export interface CustomModelManifest {
  towers?: Record<string, CustomModelEntry>;
  enemies?: Record<string, CustomModelEntry>;
  landmarks?: {
    white_house?: CustomModelEntry;
    pine_tree?: CustomModelEntry;
    oak_tree?: CustomModelEntry;
    boulder?: CustomModelEntry;
  };
}

/**
 * Drop-in GLTF / GLB 3D Asset Loader for Iron Corridor.
 * Reads `/models/manifest.json` on startup and preloads any sculpted `.glb` models you drop
 * into `public/models/`, automatically normalizing scale, ground pivot, orientation, and shadows!
 */
export class ModelLibrary {
  private loader = new GLTFLoader();
  private templates = new Map<string, { scene: THREE.Group; meta: CustomModelEntry }>();
  private loaded = false;
  private onUpdated: (() => void) | null = null;

  public async loadManifest(onUpdated?: () => void): Promise<void> {
    if (onUpdated) this.onUpdated = onUpdated;
    if (this.loaded) return;
    this.loaded = true;

    try {
      const res = await fetch(publicAsset('models/manifest.json'), { cache: 'no-cache' });
      if (!res.ok) return;
      const manifest = (await res.json()) as CustomModelManifest;

      const jobs: Promise<void>[] = [];
      const enqueue = (key: string, entry: CustomModelEntry, defaultSize: number) => {
        if (!entry?.file) return;
        const url = entry.file.startsWith('/')
          ? publicAsset(entry.file)
          : publicAsset(`models/${entry.file}`);
        jobs.push(
          this.loader
            .loadAsync(url)
            .then((gltf) => {
              const normalized = this.normalizeModel(gltf.scene, {
                ...entry,
                targetSize: entry.targetSize ?? defaultSize,
              });
              this.templates.set(key, { scene: normalized, meta: entry });
              this.onUpdated?.();
            })
            .catch(() => {
              // Gracefully fall back to procedural model if a listed file is missing
            })
        );
      };

      if (manifest.towers) {
        for (const [id, entry] of Object.entries(manifest.towers)) {
          enqueue(`tower:${id}`, entry, 0.85);
        }
      }
      if (manifest.enemies) {
        for (const [id, entry] of Object.entries(manifest.enemies)) {
          enqueue(`enemy:${id}`, entry, 0.92);
        }
      }
      if (manifest.landmarks) {
        for (const [id, entry] of Object.entries(manifest.landmarks)) {
          if (entry) enqueue(`landmark:${id}`, entry, id === 'white_house' ? 1.85 : 0.95);
        }
      }

      await Promise.allSettled(jobs);
    } catch {
      // No manifest yet — procedural fallback active
    }
  }

  public has(key: string): boolean {
    return this.templates.has(key);
  }

  public clone(key: string): THREE.Group | null {
    const entry = this.templates.get(key);
    if (!entry) return null;
    return entry.scene.clone(true);
  }

  private normalizeModel(raw: THREE.Group, meta: CustomModelEntry): THREE.Group {
    const wrapper = new THREE.Group();
    const inner = raw;

    // Optional Y rotation alignment so forward faces +X
    if (meta.rotationYDeg) {
      inner.rotation.y = THREE.MathUtils.degToRad(meta.rotationYDeg);
    }
    inner.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(inner);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxHoriz = Math.max(size.x, size.z, 0.001);
    const scale = (meta.targetSize ?? 0.9) / maxHoriz;
    inner.scale.multiplyScalar(scale);

    // Recompute bounds after scaling to place bottom cleanly at y = 0 and centered in X/Z
    inner.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(inner);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);

    inner.position.x -= scaledCenter.x;
    inner.position.z -= scaledCenter.z;
    inner.position.y -= scaledBox.min.y - (meta.offsetY ?? 0);

    inner.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    wrapper.add(inner);
    return wrapper;
  }
}

export const modelLibrary = new ModelLibrary();
