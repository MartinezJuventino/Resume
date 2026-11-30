import * as THREE from 'three';
import {
  PRESIDENT_MAP,
  PresidentHairStyle,
  PresidentId,
  presidentPortraitUrl,
} from '../../data/presidents';
import { getMat } from './models3d';

export interface PresidentFigureParts {
  skinMeshes: THREE.Mesh[];
  suitMeshes: THREE.Mesh[];
  shirtMesh: THREE.Mesh;
  tieMesh: THREE.Mesh;
  headMesh: THREE.Mesh;
  hairGroup: THREE.Group;
  faceMat: THREE.MeshStandardMaterial;
}

const portraitCache = new Map<PresidentId, THREE.Texture>();
const loader = new THREE.TextureLoader();
let appliedLookId: PresidentId | null = null;

function unusedPresident(x: never): never {
  throw new Error(`Unhandled president hair style: ${String(x)}`);
}

function clearGroup(group: THREE.Group): void {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    if ((child as THREE.Mesh).isMesh) {
      (child as THREE.Mesh).geometry.dispose();
    }
  }
}

function addHairMesh(
  group: THREE.Group,
  geo: THREE.BufferGeometry,
  color: string,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): void {
  const mesh = new THREE.Mesh(geo, getMat(color, 0.78, 0.04));
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  group.add(mesh);
}

function buildHair(style: PresidentHairStyle, color: string, group: THREE.Group): void {
  clearGroup(group);
  switch (style) {
    case 'trump':
      addHairMesh(group, new THREE.SphereGeometry(0.125, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), color, 0.01, 0.62, 0.01);
      addHairMesh(group, new THREE.BoxGeometry(0.2, 0.07, 0.18), color, 0.02, 0.64, 0.02, 0.15, 0, 0.12);
      addHairMesh(group, new THREE.BoxGeometry(0.08, 0.06, 0.16), color, 0.04, 0.61, 0.08, 0.1, 0.35, 0);
      return;
    case 'biden':
      addHairMesh(group, new THREE.SphereGeometry(0.12, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), color, 0.01, 0.61, 0);
      addHairMesh(group, new THREE.BoxGeometry(0.05, 0.1, 0.08), color, 0.02, 0.57, -0.1);
      addHairMesh(group, new THREE.BoxGeometry(0.05, 0.1, 0.08), color, 0.02, 0.57, 0.1);
      addHairMesh(group, new THREE.BoxGeometry(0.16, 0.04, 0.14), color, 0.03, 0.645, 0);
      return;
    case 'obama':
      addHairMesh(group, new THREE.SphereGeometry(0.118, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), color, 0, 0.605, 0);
      return;
    case 'bush':
      addHairMesh(group, new THREE.SphereGeometry(0.12, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), color, 0, 0.608, 0);
      addHairMesh(group, new THREE.BoxGeometry(0.055, 0.08, 0.07), color, 0.02, 0.56, -0.1);
      addHairMesh(group, new THREE.BoxGeometry(0.055, 0.08, 0.07), color, 0.02, 0.56, 0.1);
      return;
    default:
      return unusedPresident(style);
  }
}

function configurePortraitTexture(id: PresidentId, tex: THREE.Texture): void {
  const cfg = PRESIDENT_MAP[id];
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(cfg.faceRepeat[0], cfg.faceRepeat[1]);
  tex.offset.set(cfg.faceOffset[0], cfg.faceOffset[1]);
  tex.needsUpdate = true;
}

function applyPortrait(id: PresidentId, faceMat: THREE.MeshStandardMaterial): void {
  const cached = portraitCache.get(id);
  if (cached) {
    faceMat.map = cached;
    faceMat.needsUpdate = true;
    return;
  }
  loader.load(
    presidentPortraitUrl(id),
    (tex) => {
      configurePortraitTexture(id, tex);
      portraitCache.set(id, tex);
      if (appliedLookId !== id) return;
      faceMat.map = tex;
      faceMat.needsUpdate = true;
    }
  );
}

export function applyPresidentLook(rig: PresidentFigureParts, id: PresidentId): void {
  appliedLookId = id;
  const cfg = PRESIDENT_MAP[id];
  const skinMat = getMat(cfg.skin, 0.68, 0.05);
  const suitMat = getMat(cfg.suit, 0.58, 0.15);
  const shirtMat = getMat(cfg.shirt, 0.5, 0.05);
  const tieMat = getMat(cfg.tie, 0.45, 0.1);

  for (const mesh of rig.skinMeshes) {
    mesh.material = skinMat;
  }
  for (const mesh of rig.suitMeshes) {
    mesh.material = suitMat;
  }
  rig.shirtMesh.material = shirtMat;
  rig.tieMesh.material = tieMat;
  rig.headMesh.material = skinMat;

  buildHair(cfg.hairStyle, cfg.hair, rig.hairGroup);
  applyPortrait(id, rig.faceMat);
}
