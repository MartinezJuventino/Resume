import * as THREE from 'three';
import { EnemyId, MapBiome, TowerId } from '../types';
import { modelLibrary } from './ModelLibrary';
import { getPBRMaterials } from './textures3d';

const solidMatCache = new Map<string, THREE.MeshStandardMaterial>();

export function getMat(
  color: number | string,
  roughness = 0.6,
  metalness = 0.25,
  emissive?: number | string,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  const key = `${color}_${roughness}_${metalness}_${emissive ?? 'none'}_${emissiveIntensity}`;
  let m = solidMatCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      ...(emissive !== undefined
        ? { emissive: new THREE.Color(emissive), emissiveIntensity }
        : {}),
    });
    solidMatCache.set(key, m);
  }
  return m;
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

export interface TowerMeshRig {
  root: THREE.Group;
  turret: THREE.Group;
  recoilGroup: THREE.Group;
  muzzleLight: THREE.Mesh;
  spinPart?: THREE.Object3D;
  spinAxis?: 'x' | 'y';
  orbitDrone?: THREE.Group;
  droneProp?: THREE.Object3D;
  empRing: THREE.Mesh;
  tierBuilt: number;
  baseTurretY: number;
}

/**
 * High-detail textured & articulated 3D models for all 12 US Defense Weapon Systems.
 * Convention: weapon barrels ALWAYS point cleanly along +X in turret local space.
 * Pitching upward uses positive rotation.z on a dedicated sub-group so barrels & cones stay 100% aligned!
 */
export function createTower3D(towerId: TowerId, tier: number): TowerMeshRig {
  const pbr = getPBRMaterials();
  const root = new THREE.Group();
  const turret = new THREE.Group();
  const recoilGroup = new THREE.Group();
  turret.add(recoilGroup);

  // Soft Grounded Ambient Occlusion Contact Shadow beneath every tower
  const cShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), pbr.contactShadowMat);
  cShadow.rotation.x = -Math.PI / 2;
  cShadow.position.y = 0.008;
  root.add(cShadow);

  // Textured concrete foundation slab with yellow/black tactical striping & anchor bolts
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.12, 0.88), pbr.concretePad);
  pad.position.y = 0.06;
  root.add(pad);

  for (const [cx, cz] of [
    [-0.38, -0.38],
    [0.38, -0.38],
    [-0.38, 0.38],
    [0.38, 0.38],
  ]) {
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.08), pbr.gunmetal);
    bolt.position.set(cx, 0.13, cz);
    root.add(bolt);
  }

  // Tier upgrade golden rank bars along front pad rim
  for (let i = 0; i < 3; i++) {
    const unlocked = tier >= i + 2;
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.036, 0.055),
      getMat(unlocked ? '#facc15' : '#27272a', 0.32, 0.55, unlocked ? '#ca8a04' : '#000000', unlocked ? 0.5 : 0)
    );
    bar.position.set(-0.2 + i * 0.2, 0.13, 0.42);
    bar.visible = unlocked;
    root.add(bar);
  }

  let spinPart: THREE.Object3D | undefined;
  let spinAxis: 'x' | 'y' = 'y';
  let orbitDrone: THREE.Group | undefined;
  let droneProp: THREE.Object3D | undefined;
  let baseTurretY = 0.12;
  let muzzlePos = new THREE.Vector3(0.58, 0.26, 0);
  let muzzleColor = '#fde047';

  turret.position.y = baseTurretY;
  root.add(turret);

  // Drop-in Sculpted .GLB Override: if the user dropped a custom model into public/models/manifest.json,
  // mount it inside recoilGroup while keeping pad, bolts, upgrade bars, rotation, recoil & muzzle flash!
  const customTowerGlb = modelLibrary.clone(`tower:${towerId}`);
  if (customTowerGlb) {
    recoilGroup.add(customTowerGlb);
    muzzlePos.set(0.56, 0.34, 0);
  } else switch (towerId) {
    case 'mg_nest': {
      // Woven burlap 2-tier sandbag bunker ring
      for (let layer = 0; layer < 2; layer++) {
        const count = 10;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + layer * 0.31;
          const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.12, 4, 6), pbr.sandbagBurlap);
          bag.rotation.z = Math.PI / 2;
          bag.rotation.y = a + Math.PI / 2;
          bag.position.set(Math.cos(a) * 0.35, 0.16 + layer * 0.09, Math.sin(a) * 0.35);
          root.add(bag);
        }
      }
      // Tripod pedestal & gun shield
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 0.24, 8), pbr.oliveArmor);
      ped.position.y = 0.12;
      turret.add(ped);

      const shield = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.34), pbr.oliveArmor);
      shield.position.set(0.14, 0.27, 0);
      turret.add(shield);

      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.13, 0.16), pbr.gunmetal);
      receiver.position.set(0.02, 0.26, 0);
      recoilGroup.add(receiver);

      const ammo = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.09), pbr.oliveArmor);
      ammo.position.set(0.0, 0.24, 0.13);
      recoilGroup.add(ammo);

      if (tier >= 3) {
        // Dedicated spinning 6-barrel rotary M134 / GAU-19 minigun cluster!
        const rotary = new THREE.Group();
        rotary.position.set(0.38, 0.26, 0);
        for (let b = 0; b < 6; b++) {
          const a = (b / 6) * Math.PI * 2;
          const br = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.48, 6), pbr.gunmetal);
          br.rotation.z = -Math.PI / 2;
          br.position.set(0, Math.cos(a) * 0.042, Math.sin(a) * 0.042);
          rotary.add(br);
        }
        const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.05, 10), pbr.lightSteel);
        clamp.rotation.z = -Math.PI / 2;
        clamp.position.set(0.14, 0, 0);
        rotary.add(clamp);
        recoilGroup.add(rotary);
        spinPart = rotary;
        spinAxis = 'x';
        muzzlePos.set(0.66, 0.26, 0);
      } else {
        const count = tier >= 2 ? 2 : 1;
        for (let b = 0; b < count; b++) {
          const oz = count === 1 ? 0 : (b - 0.5) * 0.08;
          const br = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.48, 8), pbr.gunmetal);
          br.rotation.z = -Math.PI / 2;
          br.position.set(0.36, 0.27, oz);
          recoilGroup.add(br);
          const flashHider = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.06, 8), pbr.lightSteel);
          flashHider.rotation.z = -Math.PI / 2;
          flashHider.position.set(0.61, 0.27, oz);
          recoilGroup.add(flashHider);
        }
        muzzlePos.set(0.66, 0.27, 0);
      }
      muzzleColor = '#facc15';
      break;
    }

    case 'anti_tank': {
      // Armored TOW / Javelin / Hellfire Turret with properly pitched missile launch pods!
      const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.16, 10), pbr.oliveArmor);
      baseRing.position.y = 0.08;
      turret.add(baseRing);

      const coreHousing = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.26), pbr.oliveArmor);
      coreHousing.position.set(-0.02, 0.24, 0);
      turret.add(coreHousing);

      // Thermal CLU targeting sight on top
      const clu = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.13), pbr.gunmetal);
      clu.position.set(0.06, 0.4, 0);
      turret.add(clu);
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 0.03, 10),
        getMat('#38bdf8', 0.1, 0.4, '#0284c7', 0.8)
      );
      lens.rotation.z = -Math.PI / 2;
      lens.position.set(0.14, 0.4, 0);
      turret.add(lens);

      // Pitched launcher frame (+Z tilts +X upward cleanly!)
      const pitchGroup = new THREE.Group();
      pitchGroup.position.set(0.04, 0.28, 0);
      pitchGroup.rotation.z = 0.22;
      recoilGroup.add(pitchGroup);

      const zs = tier >= 3 ? [-0.22, -0.13, 0.13, 0.22] : [-0.18, 0.18];
      for (const tz of zs) {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.56, 10), pbr.oliveArmor);
        tube.rotation.z = -Math.PI / 2;
        tube.position.set(0.06, 0, tz);
        pitchGroup.add(tube);

        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.07, 10), pbr.gunmetal);
        collar.rotation.z = -Math.PI / 2;
        collar.position.set(0.28, 0, tz);
        pitchGroup.add(collar);

        const warhead = new THREE.Mesh(
          new THREE.ConeGeometry(0.042, 0.11, 8),
          getMat('#f97316', 0.32, 0.35, '#ea580c', 0.45)
        );
        warhead.rotation.z = -Math.PI / 2;
        warhead.position.set(0.36, 0, tz);
        pitchGroup.add(warhead);
      }

      muzzlePos.set(0.46, 0.4, 0);
      muzzleColor = '#fb923c';
      break;
    }

    case 'abrams_turret': {
      // Ultra-Detailed 3D M1A2 Abrams Tank Emplacement!
      // Treads + armored side skirts + visible road wheels
      for (const tz of [-0.33, 0.33]) {
        const track = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.15, 0.14), pbr.tankTread);
        track.position.set(0, 0.18, tz);
        root.add(track);
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.1, 0.04), pbr.desertArmor);
        skirt.position.set(0, 0.23, tz + (tz > 0 ? 0.06 : -0.06));
        root.add(skirt);
        for (let wx = -0.3; wx <= 0.3; wx += 0.15) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10), pbr.desertDark);
          wheel.rotation.x = Math.PI / 2;
          wheel.position.set(wx, 0.16, tz + (tz > 0 ? 0.06 : -0.06));
          root.add(wheel);
        }
      }
      // Sloped armored main hull + front glacis plate + rear engine deck louvers
      const hull = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.56), pbr.desertArmor);
      hull.position.set(-0.02, 0.22, 0);
      root.add(hull);
      const glacis = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.54), pbr.desertArmor);
      glacis.position.set(0.36, 0.19, 0);
      glacis.rotation.z = -0.32;
      root.add(glacis);
      const exhaust = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.44), pbr.gunmetal);
      exhaust.position.set(-0.32, 0.31, 0);
      root.add(exhaust);

      baseTurretY = 0.3;
      turret.position.y = baseTurretY;

      // Sculpted angular M1A2 turret + side ERA armor blocks + bustle rack
      const turMain = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.19, 0.42), pbr.desertArmor);
      turMain.position.set(-0.06, 0.1, 0);
      turret.add(turMain);
      const turNose = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 0.185, 4), pbr.desertArmor);
      turNose.rotation.y = Math.PI / 4;
      turNose.scale.set(0.85, 1, 1.15);
      turNose.position.set(0.16, 0.1, 0);
      turret.add(turNose);
      const bustle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.38), pbr.gunmetal);
      bustle.position.set(-0.35, 0.12, 0);
      turret.add(bustle);

      // Smoke grenade dischargers on turret cheeks + Commander cupola & CITV thermal sight
      for (const sz of [-0.23, 0.23]) {
        const smoke = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.05), pbr.gunmetal);
        smoke.position.set(0.12, 0.14, sz);
        turret.add(smoke);
      }
      const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.06, 10), pbr.desertDark);
      cupola.position.set(-0.08, 0.22, -0.09);
      turret.add(cupola);
      const citv = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.09, 8), pbr.gunmetal);
      citv.position.set(0.06, 0.23, 0.11);
      turret.add(citv);
      // Whip comms antenna
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.42, 4), pbr.gunmetal);
      ant.position.set(-0.28, 0.38, -0.14);
      turret.add(ant);

      // Recoiling 120mm M256 Smoothbore Cannon + Bore Evacuator + Thermal Shroud!
      const mantlet = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.16), pbr.desertDark);
      mantlet.position.set(0.24, 0.1, 0);
      recoilGroup.add(mantlet);
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.72, 10), pbr.desertDark);
      cannon.rotation.z = -Math.PI / 2;
      cannon.position.set(0.56, 0.1, 0);
      recoilGroup.add(cannon);
      const evac = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.16, 10), pbr.desertArmor);
      evac.rotation.z = -Math.PI / 2;
      evac.position.set(0.5, 0.1, 0);
      recoilGroup.add(evac);
      const muzzleTip = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.06, 10), pbr.gunmetal);
      muzzleTip.rotation.z = -Math.PI / 2;
      muzzleTip.position.set(0.92, 0.1, 0);
      recoilGroup.add(muzzleTip);

      muzzlePos.set(0.98, 0.1, 0);
      muzzleColor = '#fef08a';
      break;
    }

    case 'artillery': {
      // M777 155mm Howitzer (or M142 HIMARS Armored Rocket Pod at Tier 4!)
      const turnTable = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.09, 14), pbr.gunmetal);
      turnTable.position.y = 0.045;
      turret.add(turnTable);

      // Split stabilizer trails with recoil spades + tires
      for (const sz of [-0.22, 0.22]) {
        const trail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.07), pbr.oliveArmor);
        trail.position.set(-0.24, 0.08, sz);
        trail.rotation.y = sz > 0 ? -0.35 : 0.35;
        turret.add(trail);
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 12), pbr.tankTread);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(0.08, 0.11, sz * 1.35);
        turret.add(wheel);
      }

      const breech = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.28), pbr.oliveArmor);
      breech.position.set(-0.02, 0.2, 0);
      turret.add(breech);

      const pitchGroup = new THREE.Group();
      pitchGroup.position.set(0.06, 0.26, 0);
      pitchGroup.rotation.z = 0.34;
      recoilGroup.add(pitchGroup);

      if (tier >= 4) {
        // M142 HIMARS 6-Tube GPS Rocket Pod!
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 0.38), pbr.oliveArmor);
        pod.position.set(0.12, 0.06, 0);
        pitchGroup.add(pod);
        for (const rz of [-0.11, 0, 0.11]) {
          for (const ry of [0.0, 0.11]) {
            const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.08, 8), getMat('#ef4444', 0.35, 0.3, '#b91c1c', 0.4));
            tube.rotation.z = -Math.PI / 2;
            tube.position.set(0.41, ry, rz);
            pitchGroup.add(tube);
          }
        }
        muzzlePos.set(0.54, 0.48, 0);
      } else {
        const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.14), pbr.oliveArmor);
        cradle.position.set(0.16, 0, 0);
        pitchGroup.add(cradle);
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.056, 0.76, 12), pbr.gunmetal);
        barrel.rotation.z = -Math.PI / 2;
        barrel.position.set(0.42, 0.03, 0);
        pitchGroup.add(barrel);
        const brake = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.13), getMat('#dc2626', 0.35, 0.45));
        brake.position.set(0.81, 0.03, 0);
        pitchGroup.add(brake);
        muzzlePos.set(0.84, 0.56, 0);
      }
      muzzleColor = '#ef4444';
      break;
    }

    case 'switchblade': {
      // Carbon-fiber multi-tube autonomous loitering drone launcher
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.16, 8), pbr.stealthCarbon);
      base.position.y = 0.08;
      turret.add(base);

      const pitchGroup = new THREE.Group();
      pitchGroup.position.set(0.0, 0.24, 0);
      pitchGroup.rotation.z = 0.48;
      recoilGroup.add(pitchGroup);

      const box = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.42), pbr.stealthCarbon);
      pitchGroup.add(box);

      for (const rz of [-0.13, 0, 0.13]) {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.5, 10), pbr.oliveArmor);
        tube.rotation.z = -Math.PI / 2;
        tube.position.set(0.06, 0.03, rz);
        pitchGroup.add(tube);
        const nose = new THREE.Mesh(
          new THREE.ConeGeometry(0.04, 0.09, 8),
          getMat('#fb7185', 0.25, 0.3, '#f43f5e', 0.7)
        );
        nose.rotation.z = -Math.PI / 2;
        nose.position.set(0.34, 0.03, rz);
        pitchGroup.add(nose);
      }

      muzzlePos.set(0.38, 0.46, 0);
      muzzleColor = '#fb7185';
      break;
    }

    case 'sam_launcher': {
      // AN/TWQ-1 Avenger / Patriot SAM Sky-Blue Battery!
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.16, 10), pbr.navyHull);
      ped.position.y = 0.08;
      turret.add(ped);

      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.26), pbr.oliveArmor);
      cab.position.set(-0.02, 0.24, 0);
      turret.add(cab);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.2), getMat('#0ea5e9', 0.15, 0.5, '#0284c7', 0.35));
      canopy.position.set(0.1, 0.27, 0);
      turret.add(canopy);

      const pitchGroup = new THREE.Group();
      pitchGroup.position.set(0.02, 0.3, 0);
      pitchGroup.rotation.z = 0.34;
      recoilGroup.add(pitchGroup);

      for (const sz of [-0.24, 0.24]) {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.18), pbr.samBlue);
        pod.position.set(0.06, 0, sz);
        pitchGroup.add(pod);
        for (const my of [-0.045, 0.045]) {
          const cap = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.08, 8), pbr.navalWhite);
          cap.rotation.z = -Math.PI / 2;
          cap.position.set(0.34, my, sz);
          pitchGroup.add(cap);
        }
      }

      // Spinning top Sentinel Radar Array
      const radarMast = new THREE.Group();
      radarMast.position.set(-0.04, 0.45, 0);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.38), getMat('#38bdf8', 0.25, 0.4, '#0284c7', 0.65));
      radarMast.add(bar);
      turret.add(radarMast);
      spinPart = radarMast;
      spinAxis = 'y';

      muzzlePos.set(0.42, 0.46, 0);
      muzzleColor = '#38bdf8';
      break;
    }

    case 'helios_laser': {
      // THAAD / SHORAD Heavy 8x8 Desert Transporter-Erector Missile Launcher!
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.15, 0.44), pbr.desertArmor);
      chassis.position.set(-0.02, 0.19, 0);
      root.add(chassis);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.19, 0.4), pbr.desertArmor);
      cab.position.set(0.28, 0.26, 0);
      root.add(cab);
      const wind = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.34), getMat('#0f172a', 0.15, 0.5));
      wind.position.set(0.38, 0.29, 0);
      root.add(wind);

      for (const wx of [-0.28, -0.1, 0.12, 0.3]) {
        for (const wz of [-0.24, 0.24]) {
          const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10), pbr.tankTread);
          tire.rotation.x = Math.PI / 2;
          tire.position.set(wx, 0.14, wz);
          root.add(tire);
        }
      }

      baseTurretY = 0.26;
      turret.position.y = baseTurretY;

      const pitchGroup = new THREE.Group();
      pitchGroup.position.set(-0.1, 0.1, 0);
      pitchGroup.rotation.z = 0.72; // Iconic steep THAAD launch elevation!
      recoilGroup.add(pitchGroup);

      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.44), pbr.desertDark);
      rack.position.set(0, 0, 0);
      pitchGroup.add(rack);

      const zs = tier >= 3 ? [-0.16, -0.055, 0.055, 0.16] : [-0.12, 0, 0.12];
      for (const tz of zs) {
        const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.055, 0.68, 10), pbr.desertArmor);
        canister.rotation.z = -Math.PI / 2;
        canister.position.set(0.26, 0.04, tz);
        pitchGroup.add(canister);
        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(0.046, 0.1, 8),
          getMat('#c084fc', 0.2, 0.3, '#a855f7', 0.9)
        );
        cap.rotation.z = -Math.PI / 2;
        cap.position.set(0.64, 0.04, tz);
        pitchGroup.add(cap);
      }

      muzzlePos.set(0.36, 0.56, 0);
      muzzleColor = '#c084fc';
      break;
    }

    case 'ciws': {
      // Iconic US Navy Phalanx CIWS (White R2-D2 Radome + FLIR Pod + Spinning 6-Barrel 20mm Vulcan!)
      const oct = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.16, 8), pbr.navyHull);
      oct.position.y = 0.08;
      turret.add(oct);

      const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.34), pbr.lightSteel);
      yoke.position.set(-0.04, 0.27, 0);
      turret.add(yoke);

      // Iconic White Phalanx Radome Cylinder + Dome
      const radomeCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.155, 0.36, 16), pbr.navalWhite);
      radomeCyl.position.set(-0.04, 0.54, 0);
      turret.add(radomeCyl);
      const radomeCap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), pbr.navalWhite);
      radomeCap.position.set(-0.04, 0.72, 0);
      turret.add(radomeCap);

      // Side FLIR optical tracking camera box
      const flir = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.12), pbr.gunmetal);
      flir.position.set(0.06, 0.56, 0.18);
      turret.add(flir);

      // Spinning 6-barrel 20mm Vulcan Rotary Cannon!
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.18, 12), pbr.gunmetal);
      drum.rotation.z = -Math.PI / 2;
      drum.position.set(0.14, 0.24, 0);
      recoilGroup.add(drum);

      const vulcanCluster = new THREE.Group();
      vulcanCluster.position.set(0.42, 0.26, 0);
      for (let b = 0; b < 6; b++) {
        const a = (b / 6) * Math.PI * 2;
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.46, 6), pbr.gunmetal);
        br.rotation.z = -Math.PI / 2;
        br.position.set(0, Math.cos(a) * 0.044, Math.sin(a) * 0.044);
        vulcanCluster.add(br);
      }
      const cyanRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12),
        getMat('#22d3ee', 0.25, 0.4, '#06b6d4', 0.85)
      );
      cyanRing.rotation.z = -Math.PI / 2;
      cyanRing.position.set(0.14, 0, 0);
      vulcanCluster.add(cyanRing);
      recoilGroup.add(vulcanCluster);

      spinPart = vulcanCluster;
      spinAxis = 'x';
      muzzlePos.set(0.68, 0.26, 0);
      muzzleColor = '#22d3ee';
      break;
    }

    case 'laser_turret': {
      // HELIOS Directed-Energy Naval Laser Turret!
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.16, 12), pbr.navalWhite);
      ped.position.y = 0.08;
      turret.add(ped);

      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.38), pbr.navyHull);
      housing.position.set(-0.02, 0.28, 0);
      turret.add(housing);

      const beamColor = tier >= 4 ? '#ff0022' : tier >= 3 ? '#ff1e38' : tier >= 2 ? '#dc2626' : '#ef4444';
      const glowMat = getMat(beamColor, 0.18, 0.35, beamColor, 1.15);
      for (const sz of [-0.21, 0.21]) {
        for (let fx = -0.14; fx <= 0.1; fx += 0.12) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.06), glowMat);
          fin.position.set(fx, 0.29, sz);
          turret.add(fin);
        }
      }

      const emitterTube = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.12, 0.36, 14), pbr.gunmetal);
      emitterTube.rotation.z = -Math.PI / 2;
      emitterTube.position.set(0.32, 0.28, 0);
      recoilGroup.add(emitterTube);

      const crystal = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 12), getMat('#ffffff', 0.08, 0.1, beamColor, 1.8));
      crystal.position.set(0.48, 0.28, 0);
      recoilGroup.add(crystal);

      muzzlePos.set(0.52, 0.28, 0);
      muzzleColor = beamColor;
      break;
    }

    case 'reaper_pad': {
      // Lighted Tactical Helipad + Live Orbiting 3D MQ-9 Reaper UCAV with Spinning Prop & Hellfires!
      const hRing = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.34, 24),
        getMat('#06b6d4', 0.35, 0.25, '#0891b2', 0.7)
      );
      hRing.rotation.x = -Math.PI / 2;
      hRing.position.y = 0.13;
      root.add(hRing);

      // Ground control sat-dish next to pad corner
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.04, 0.1, 10), pbr.navalWhite);
      dish.position.set(-0.3, 0.2, -0.3);
      root.add(dish);

      // Full 3D Orbiting MQ-9 Reaper UCAV!
      orbitDrone = new THREE.Group();
      orbitDrone.position.y = 1.25;

      const fuse = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.44, 6, 10), pbr.navalWhite);
      fuse.rotation.z = -Math.PI / 2;
      orbitDrone.add(fuse);
      const noseBulb = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), pbr.navalWhite);
      noseBulb.scale.set(1.3, 0.9, 0.9);
      noseBulb.position.set(0.2, 0.02, 0);
      orbitDrone.add(noseBulb);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.98), pbr.lightSteel);
      wing.position.set(0.02, 0, 0);
      orbitDrone.add(wing);
      // V-Tail
      for (const s of [-1, 1]) {
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.15, 0.018), pbr.navyHull);
        tail.position.set(-0.26, 0.06, s * 0.055);
        tail.rotation.x = s * 0.48;
        orbitDrone.add(tail);
        // Underwing Hellfire missiles
        const msl = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 6), pbr.gunmetal);
        msl.rotation.z = -Math.PI / 2;
        msl.position.set(0.04, -0.035, s * 0.2);
        orbitDrone.add(msl);
      }
      const sensorBall = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), getMat('#14b8a6', 0.15, 0.4, '#14b8a6', 0.9));
      sensorBall.position.set(0.18, -0.045, 0);
      orbitDrone.add(sensorBall);

      // Spinning rear pusher propeller
      droneProp = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.22, 0.025), pbr.gunmetal);
      droneProp.position.set(-0.31, 0, 0);
      orbitDrone.add(droneProp);

      root.add(orbitDrone);
      muzzlePos.set(0.3, 1.25, 0);
      muzzleColor = '#2dd4bf';
      break;
    }

    case 'ew_radar': {
      // Tactical Satellite EW Radar Array
      const towerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 0.44, 6), pbr.navyHull);
      towerBase.position.y = 0.22;
      turret.add(towerBase);

      const dishGroup = new THREE.Group();
      dishGroup.position.y = 0.52;
      const dish = new THREE.Mesh(
        new THREE.SphereGeometry(0.27, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.46),
        pbr.navalWhite
      );
      dish.rotation.z = -Math.PI / 2.2;
      dishGroup.add(dish);
      const feed = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 10, 10),
        getMat('#34d399', 0.15, 0.2, '#10b981', 1.4)
      );
      feed.position.set(0.2, 0.04, 0);
      dishGroup.add(feed);
      turret.add(dishGroup);
      spinPart = dishGroup;
      spinAxis = 'y';
      muzzleColor = '#34d399';
      break;
    }

    case 'supply_depot': {
      // Armored Field Logistics Depot (Ammo Crates, Fuel Drums, Generator, Spinning Beacon!)
      const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.26), pbr.oliveArmor);
      crate1.position.set(-0.16, 0.24, -0.16);
      root.add(crate1);
      const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.24), pbr.desertArmor);
      crate2.position.set(-0.14, 0.22, 0.16);
      root.add(crate2);
      const drum1 = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.26, 12), getMat('#b91c1c', 0.4, 0.45));
      drum1.position.set(0.2, 0.25, -0.14);
      root.add(drum1);
      const drum2 = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.26, 12), getMat('#eab308', 0.4, 0.45));
      drum2.position.set(0.2, 0.25, 0.14);
      root.add(drum2);

      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        getMat('#a3e635', 0.2, 0.25, '#65a30d', 1.2)
      );
      beacon.position.set(0, 0.56, 0);
      root.add(beacon);
      spinPart = beacon;
      spinAxis = 'y';
      muzzleColor = '#a3e635';
      break;
    }
  }

  // Luminous Starburst Muzzle Flash
  const muzzleLight = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.15, 0),
    new THREE.MeshBasicMaterial({ color: muzzleColor, transparent: true, opacity: 0.95 })
  );
  muzzleLight.position.copy(muzzlePos);
  muzzleLight.visible = false;
  turret.add(muzzleLight);

  // EMP Slowdown status halo ring
  const empRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.032, 8, 24),
    new THREE.MeshBasicMaterial({ color: '#c084fc', transparent: true, opacity: 0.88 })
  );
  empRing.rotation.x = Math.PI / 2;
  empRing.position.y = 0.28;
  empRing.visible = false;
  root.add(empRing);

  enableShadows(root, true, true);

  return {
    root,
    turret,
    recoilGroup,
    muzzleLight,
    spinPart,
    spinAxis,
    orbitDrone,
    droneProp,
    empRing,
    tierBuilt: tier,
    baseTurretY,
  };
}

export interface EnemyMeshRig {
  root: THREE.Group;
  hull: THREE.Group;
  turret?: THREE.Group;
  rotors: THREE.Object3D[];
  afterburners: THREE.Mesh[];
  muzzleLight: THREE.Mesh;
  legs: THREE.Object3D[];
  bossAura: THREE.Mesh;
  bossShield: THREE.Mesh;
  isAir: boolean;
}

/**
 * High-detail PBR-textured 3D models for all 19 Russian & Futuristic Enemies + Wave Bosses!
 */
export function createEnemy3D(enemyId: EnemyId, isWaveBoss = false): EnemyMeshRig {
  const pbr = getPBRMaterials();
  const root = new THREE.Group();
  const hull = new THREE.Group();
  root.add(hull);

  const rotors: THREE.Object3D[] = [];
  const afterburners: THREE.Mesh[] = [];
  const legs: THREE.Object3D[] = [];
  let turret: THREE.Group | undefined;
  let isAir = false;

  const redGlow = getMat('#ef4444', 0.3, 0.3, '#dc2626', 0.7);
  const orangeGlow = getMat('#f97316', 0.3, 0.35, '#ea580c', 0.6);
  const canopyBlue = getMat('#38bdf8', 0.12, 0.55, '#0284c7', 0.5);
  const purpleGlow = getMat('#e879f9', 0.18, 0.2, '#a855f7', 1.4);
  const crimsonGlow = getMat('#fb7185', 0.18, 0.2, '#f43f5e', 1.4);
  const cyanGlow = getMat('#67e8f9', 0.18, 0.2, '#06b6d4', 1.3);
  const headlightMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });

  const addHeadlights = (hx: number, hz: number, hy = 0.18) => {
    for (const s of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.05), headlightMat);
      hl.position.set(hx, hy, s * hz);
      hull.add(hl);
    }
  };

  // Drop-in Sculpted .GLB Override for enemies (preserves boss scaling, aura, shield & contact shadow!)
  const AIR_ENEMY_IDS = new Set<EnemyId>([
    'shahed_drone',
    'lancet_drone',
    'orlan_stealth',
    'ka52',
    'mi28_havoc',
    'cryo_drone',
    'stealth_bomber',
    'su25',
    'su57_felon',
    'goliath_airship',
  ]);
  const customEnemyGlb = modelLibrary.clone(`enemy:${enemyId}`);
  if (customEnemyGlb) {
    isAir = AIR_ENEMY_IDS.has(enemyId);
    hull.add(customEnemyGlb);
  } else switch (enemyId) {
    case 'infantry': {
      for (const [sx, sz] of [
        [0.15, -0.15],
        [-0.15, -0.13],
        [0.15, 0.15],
        [-0.15, 0.13],
      ]) {
        const soldier = new THREE.Group();
        soldier.position.set(sx, 0, sz);
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.18, 8), pbr.rusCamo);
        torso.position.y = 0.1;
        soldier.add(torso);
        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.09), pbr.rusDarkCamo);
        pack.position.set(-0.06, 0.12, 0);
        soldier.add(pack);
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), pbr.rusDarkCamo);
        helmet.position.y = 0.23;
        soldier.add(helmet);
        const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.025), pbr.gunmetal);
        rifle.position.set(0.08, 0.13, 0.04);
        soldier.add(rifle);
        hull.add(soldier);
        legs.push(soldier);
      }
      break;
    }

    case 'flamethrower_troop': {
      // Pyro Assault Flamethrower Squad: 3 armored fire-suit troopers with twin pressurized fuel tanks!
      const fuelTankMat = getMat('#ea580c', 0.35, 0.45, '#c2410c', 0.35);
      const flameTipMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
      for (const [sx, sz] of [
        [0.14, 0],
        [-0.12, -0.15],
        [-0.12, 0.15],
      ]) {
        const pyro = new THREE.Group();
        pyro.position.set(sx, 0, sz);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.08, 0.21, 8), pbr.stealthCarbon);
        body.position.y = 0.11;
        pyro.add(body);
        for (const tz of [-0.036, 0.036]) {
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 8), fuelTankMat);
          tank.position.set(-0.075, 0.14, tz);
          pyro.add(tank);
        }
        const visor = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), orangeGlow);
        visor.position.y = 0.25;
        pyro.add(visor);
        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.24, 6), pbr.gunmetal);
        nozzle.rotation.z = -Math.PI / 2;
        nozzle.position.set(0.13, 0.13, 0.04);
        pyro.add(nozzle);
        const pilot = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), flameTipMat);
        pilot.position.set(0.26, 0.13, 0.04);
        pyro.add(pilot);
        hull.add(pyro);
        legs.push(pyro);
      }
      break;
    }

    case 'sniper_team': {
      // SpecOps Stealth Anti-Materiel Snipers (crouched ghillie cloaks + long rifles + glowing red laser sight!)
      for (const [sx, sz] of [
        [0.08, -0.14],
        [-0.08, 0.14],
      ]) {
        const snp = new THREE.Group();
        snp.position.set(sx, 0, sz);
        const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 7), pbr.oakFoliage);
        cloak.position.y = 0.11;
        snp.add(cloak);
        const hood = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), pbr.rusDarkCamo);
        hood.position.y = 0.22;
        snp.add(hood);
        const rifle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.34, 6), pbr.gunmetal);
        rifle.rotation.z = -Math.PI / 2;
        rifle.position.set(0.16, 0.13, 0.03);
        snp.add(rifle);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), redGlow);
        dot.position.set(0.34, 0.13, 0.03);
        snp.add(dot);
        hull.add(snp);
        legs.push(snp);
      }
      break;
    }

    case 'kamikaze_truck': {
      // Volatile Armored VBIED Demolition Ram Truck (spiked ram bumper + glowing C4 explosive barrels!)
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.18, 0.36), getMat('#7f1d1d', 0.6, 0.3));
      chassis.position.y = 0.15;
      hull.add(chassis);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.34), pbr.rusDarkCamo);
      cab.position.set(0.18, 0.28, 0);
      hull.add(cab);
      // Heavy steel ram plow on nose
      const ram = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.44), pbr.gunmetal);
      ram.position.set(0.39, 0.15, 0);
      ram.rotation.z = -0.3;
      hull.add(ram);
      addHeadlights(0.35, 0.12, 0.22);
      // Glowing volatile C4 barrels packed in flatbed!
      const c4Mat = getMat('#facc15', 0.3, 0.25, '#f97316', 1.15);
      for (const [bx, bz] of [
        [-0.1, -0.09],
        [-0.1, 0.09],
        [-0.25, -0.09],
        [-0.25, 0.09],
      ]) {
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.17, 8), c4Mat);
        drum.position.set(bx, 0.3, bz);
        hull.add(drum);
      }
      for (const [wx, wz] of [
        [0.2, -0.2],
        [-0.2, -0.2],
        [0.2, 0.2],
        [-0.2, 0.2],
      ]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.065, 10), pbr.tankTread);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, 0.088, wz);
        hull.add(w);
      }
      break;
    }

    case 'shield_apc': {
      // Aegis Bastion Shield Carrier (heavy blue-steel 8x8 + huge translucent cyan protective dome!)
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 0.46), pbr.navyHull);
      body.position.y = 0.2;
      hull.add(body);
      addHeadlights(0.44, 0.14, 0.2);
      for (const wx of [-0.3, -0.1, 0.1, 0.3]) {
        for (const wz of [-0.25, 0.25]) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.065, 10), pbr.tankTread);
          w.rotation.x = Math.PI / 2;
          w.position.set(wx, 0.09, wz);
          hull.add(w);
        }
      }
      // Spinning Cyan Shield Emitter Pylon
      const emitter = new THREE.Group();
      emitter.position.set(-0.04, 0.42, 0);
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.22, 8), pbr.samBlue);
      emitter.add(pylon);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), cyanGlow);
      orb.position.y = 0.18;
      emitter.add(orb);
      hull.add(emitter);
      rotors.push(emitter);

      // Visible 3D Translucent Protective Shield Aura Dome around the APC!
      const auraDome = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.16,
          wireframe: true,
        })
      );
      auraDome.position.y = 0.04;
      hull.add(auraDome);
      break;
    }

    case 'tesla_mech': {
      // Futuristic Volta Chain-Lightning Tripod Walker with Twin Glowing Copper-Cyan Tesla Coils!
      const chassis = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.26, 8), pbr.stealthCarbon);
      chassis.position.y = 0.42;
      hull.add(chassis);
      // 3 Heavy Articulated Tripod Mech Legs
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = new THREE.Group();
        leg.position.set(Math.cos(a) * 0.22, 0.38, Math.sin(a) * 0.22);
        leg.rotation.y = -a;
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.08), pbr.gunmetal);
        strut.position.set(0.18, -0.18, 0);
        strut.rotation.z = -0.84;
        leg.add(strut);
        hull.add(leg);
        legs.push(leg);
      }
      // Twin Towering Tesla Coils with Electric Cyan Spheres!
      const copperMat = getMat('#d97706', 0.32, 0.78);
      for (const tz of [-0.18, 0.18]) {
        const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.44, 10), copperMat);
        coil.position.set(0.04, 0.72, tz);
        hull.add(coil);
        for (const ry of [0.62, 0.74, 0.86]) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 6, 14), cyanGlow);
          ring.rotation.x = Math.PI / 2;
          ring.position.set(0.04, ry, tz);
          hull.add(ring);
        }
        const tipSphere = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), cyanGlow);
        tipSphere.position.set(0.04, 0.96, tz);
        hull.add(tipSphere);
      }
      break;
    }

    case 'stealth_bomber': {
      // Pak-DA Night Stealth Flying-Wing Bomber!
      isAir = true;
      const shape = new THREE.Shape();
      shape.moveTo(0.68, 0);
      shape.lineTo(-0.24, -1.05);
      shape.lineTo(-0.56, -0.82);
      shape.lineTo(-0.3, -0.3);
      shape.lineTo(-0.52, 0);
      shape.lineTo(-0.3, 0.3);
      shape.lineTo(-0.56, 0.82);
      shape.lineTo(-0.24, 1.05);
      shape.closePath();
      const geom = new THREE.ExtrudeGeometry(shape, { depth: 0.11, bevelEnabled: false });
      geom.rotateX(Math.PI / 2);
      const wingMesh = new THREE.Mesh(geom, pbr.stealthCarbon);
      wingMesh.position.y = 0.05;
      hull.add(wingMesh);
      const canopy = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.14, 6, 8), orangeGlow);
      canopy.rotation.z = -Math.PI / 2;
      canopy.position.set(0.28, 0.08, 0);
      hull.add(canopy);
      for (const ez of [-0.14, 0.14]) {
        const fl = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 6), new THREE.MeshBasicMaterial({ color: '#f59e0b' }));
        fl.rotation.z = Math.PI / 2;
        fl.position.set(-0.56, 0, ez);
        hull.add(fl);
        afterburners.push(fl);
      }
      break;
    }

    case 'tigr': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 0.34), pbr.rusCamo);
      body.position.y = 0.17;
      hull.add(body);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.3), pbr.rusDarkCamo);
      cabin.position.set(-0.04, 0.31, 0);
      hull.add(cabin);
      const wind = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.26), canopyBlue);
      wind.position.set(0.14, 0.3, 0);
      hull.add(wind);
      addHeadlights(0.31, 0.11, 0.18);
      for (const [wx, wz] of [
        [0.2, -0.18],
        [-0.2, -0.18],
        [0.2, 0.18],
        [-0.2, 0.18],
      ]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.065, 10), pbr.tankTread);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, 0.085, wz);
        hull.add(w);
      }
      break;
    }

    case 'btr82': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.22, 0.4), pbr.rusCamo);
      body.position.y = 0.18;
      hull.add(body);
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.36), pbr.rusCamo);
      nose.position.set(0.42, 0.16, 0);
      nose.rotation.z = -0.35;
      hull.add(nose);
      addHeadlights(0.49, 0.12, 0.16);
      for (const wx of [-0.27, -0.09, 0.09, 0.27]) {
        for (const wz of [-0.22, 0.22]) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10), pbr.tankTread);
          w.rotation.x = Math.PI / 2;
          w.position.set(wx, 0.085, wz);
          hull.add(w);
        }
      }
      turret = new THREE.Group();
      turret.position.set(0.06, 0.3, 0);
      const tDom = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.13, 10), pbr.rusDarkCamo);
      tDom.position.y = 0.065;
      turret.add(tDom);
      const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.42, 8), pbr.gunmetal);
      gun.rotation.z = -Math.PI / 2;
      gun.position.set(0.26, 0.075, 0);
      turret.add(gun);
      hull.add(turret);
      break;
    }

    case 'bmp3':
    case 't90m':
    case 't14_armata': {
      const sc = enemyId === 't14_armata' ? 1.18 : enemyId === 't90m' ? 1.08 : 0.95;
      hull.scale.setScalar(sc);

      for (const tz of [-0.25, 0.25]) {
        const track = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 0.14), pbr.tankTread);
        track.position.set(0, 0.08, tz);
        hull.add(track);
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.09, 0.04), pbr.rusDarkCamo);
        skirt.position.set(0, 0.14, tz + (tz > 0 ? 0.06 : -0.06));
        hull.add(skirt);
      }
      const chassis = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.18, 0.44),
        enemyId === 't14_armata' ? pbr.stealthCarbon : pbr.rusCamo
      );
      chassis.position.y = 0.17;
      hull.add(chassis);
      addHeadlights(0.41, 0.14, 0.2);

      if (enemyId === 't14_armata') {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.04, 0.47), orangeGlow);
        trim.position.y = 0.25;
        hull.add(trim);
      }

      turret = new THREE.Group();
      turret.position.set(0.02, 0.27, 0);
      const turBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.16, 0.34),
        enemyId === 't14_armata' ? pbr.stealthCarbon : pbr.rusDarkCamo
      );
      turBody.position.y = 0.08;
      turret.add(turBody);

      const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.038, 0.62, 10), pbr.gunmetal);
      gun.rotation.z = -Math.PI / 2;
      gun.position.set(0.42, 0.09, 0);
      turret.add(gun);

      const evac = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.12, 10), pbr.rusDarkCamo);
      evac.rotation.z = -Math.PI / 2;
      evac.position.set(0.38, 0.09, 0);
      turret.add(evac);

      if (enemyId === 't90m') {
        for (const ez of [-0.11, 0.11]) {
          const eye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), redGlow);
          eye.position.set(0.21, 0.09, ez);
          turret.add(eye);
        }
      }
      hull.add(turret);
      break;
    }

    case 'krasukha_ew': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.42), pbr.navyHull);
      body.position.y = 0.19;
      hull.add(body);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.38), pbr.rusDarkCamo);
      cab.position.set(0.3, 0.34, 0);
      hull.add(cab);
      addHeadlights(0.43, 0.13, 0.19);
      for (const wx of [-0.28, -0.09, 0.1, 0.29]) {
        for (const wz of [-0.22, 0.22]) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10), pbr.tankTread);
          w.rotation.x = Math.PI / 2;
          w.position.set(wx, 0.085, wz);
          hull.add(w);
        }
      }
      for (const dx of [-0.2, 0.05]) {
        const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.06, 0.1, 12), pbr.navalWhite);
        dish.position.set(dx, 0.38, 0);
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), crimsonGlow);
        core.position.y = 0.06;
        dish.add(core);
        hull.add(dish);
        rotors.push(dish);
      }
      break;
    }

    case 'tos1a': {
      for (const tz of [-0.33, 0.33]) {
        const track = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.17), pbr.tankTread);
        track.position.set(0, 0.11, tz);
        hull.add(track);
      }
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.24, 0.58), pbr.stealthCarbon);
      body.position.y = 0.21;
      hull.add(body);
      addHeadlights(0.52, 0.18, 0.22);

      turret = new THREE.Group();
      turret.position.set(0.02, 0.34, 0);
      const rackGroup = new THREE.Group();
      rackGroup.rotation.z = 0.24;
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.32, 0.52), getMat('#7f1d1d', 0.45, 0.35));
      rack.position.y = 0.16;
      rackGroup.add(rack);
      const frontGlow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.25, 0.46), orangeGlow);
      frontGlow.position.set(0.34, 0.16, 0);
      rackGroup.add(frontGlow);
      turret.add(rackGroup);
      hull.add(turret);
      break;
    }

    case 'emp_walker': {
      const chassis = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.24, 6), pbr.stealthCarbon);
      chassis.position.y = 0.38;
      hull.add(chassis);
      const ringTrim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 8, 18), purpleGlow);
      ringTrim.rotation.x = Math.PI / 2;
      ringTrim.position.y = 0.46;
      hull.add(ringTrim);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), purpleGlow);
      core.position.y = 0.52;
      hull.add(core);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const leg = new THREE.Group();
        leg.position.set(Math.cos(a) * 0.24, 0.34, Math.sin(a) * 0.24);
        leg.rotation.y = -a;
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.07), pbr.gunmetal);
        strut.position.set(0.16, -0.15, 0);
        strut.rotation.z = -0.82;
        leg.add(strut);
        const knee = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), purpleGlow);
        knee.position.set(0.18, -0.06, 0);
        leg.add(knee);
        hull.add(leg);
        legs.push(leg);
      }
      break;
    }

    case 'plasma_tank': {
      for (const tz of [-0.29, 0.29]) {
        const track = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.19, 0.16), pbr.tankTread);
        track.position.set(0, 0.095, tz);
        hull.add(track);
      }
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.21, 0.52), pbr.stealthCarbon);
      body.position.y = 0.19;
      hull.add(body);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.04, 0.54), crimsonGlow);
      trim.position.y = 0.28;
      hull.add(trim);
      addHeadlights(0.49, 0.16, 0.2);

      turret = new THREE.Group();
      turret.position.set(-0.02, 0.3, 0);
      const turBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.4), pbr.stealthCarbon);
      turBox.position.y = 0.09;
      turret.add(turBox);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), crimsonGlow);
      core.position.set(-0.06, 0.19, 0);
      turret.add(core);
      for (const rz of [-0.11, 0.11]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.065, 0.065), pbr.gunmetal);
        rail.position.set(0.4, 0.1, rz);
        turret.add(rail);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.025, 0.025), crimsonGlow);
        strip.position.set(0.42, 0.128, rz);
        turret.add(strip);
      }
      hull.add(turret);
      break;
    }

    case 'shahed_drone':
    case 'lancet_drone':
    case 'orlan_stealth': {
      isAir = true;
      const mat = enemyId === 'orlan_stealth' ? pbr.stealthCarbon : pbr.navalWhite;
      const fuse = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.62, 8), mat);
      fuse.rotation.z = -Math.PI / 2;
      hull.add(fuse);
      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(enemyId === 'lancet_drone' ? 0.12 : 0.28, 0.026, enemyId === 'orlan_stealth' ? 0.78 : 0.58),
        mat
      );
      wing.position.set(-0.04, 0, 0);
      hull.add(wing);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), redGlow);
      tip.position.set(0.28, 0, 0);
      hull.add(tip);
      break;
    }

    case 'ka52':
    case 'mi28_havoc': {
      isAir = true;
      const isHavoc = enemyId === 'mi28_havoc';
      const bodyMat = isHavoc ? pbr.stealthCarbon : pbr.navyHull;
      const fuse = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.44, 6, 12), bodyMat);
      fuse.rotation.z = -Math.PI / 2;
      hull.add(fuse);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.075, 0.075), bodyMat);
      tail.position.set(-0.38, 0.02, 0);
      hull.add(tail);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.03), bodyMat);
      fin.position.set(-0.56, 0.08, 0);
      hull.add(fin);
      const stubWing = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.04, 0.74), bodyMat);
      stubWing.position.set(0.02, -0.02, 0);
      hull.add(stubWing);
      for (const pz of [-0.28, 0.28]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 8), orangeGlow);
        pod.rotation.z = -Math.PI / 2;
        pod.position.set(0.05, -0.07, pz);
        hull.add(pod);
      }
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), canopyBlue);
      canopy.position.set(0.22, 0.05, 0);
      hull.add(canopy);

      const rotorHub = new THREE.Group();
      rotorHub.position.y = 0.18;
      const bladeCount = isHavoc ? 4 : 3;
      for (let i = 0; i < bladeCount; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.015, 0.05), pbr.lightSteel);
        b.rotation.y = (i / bladeCount) * Math.PI;
        rotorHub.add(b);
      }
      hull.add(rotorHub);
      rotors.push(rotorHub);
      break;
    }

    case 'su25':
    case 'su57_felon': {
      isAir = true;
      const isFelon = enemyId === 'su57_felon';
      const jetMat = isFelon ? pbr.stealthCarbon : pbr.navyHull;
      const fuse = new THREE.Mesh(new THREE.ConeGeometry(0.13, 1.12, 8), jetMat);
      fuse.rotation.z = -Math.PI / 2;
      hull.add(fuse);
      const wings = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.032, 1.16), jetMat);
      wings.position.set(-0.08, 0, 0);
      hull.add(wings);
      const tailWings = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.54), jetMat);
      tailWings.position.set(-0.42, 0.02, 0);
      hull.add(tailWings);
      for (const s of [-1, 1]) {
        const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.022), jetMat);
        vFin.position.set(-0.42, 0.1, s * 0.12);
        vFin.rotation.x = s * 0.35;
        hull.add(vFin);
      }
      const canopy = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.062, 0.18, 6, 8),
        isFelon ? getMat('#fbbf24', 0.15, 0.65, '#d97706', 0.6) : canopyBlue
      );
      canopy.rotation.z = -Math.PI / 2;
      canopy.position.set(0.22, 0.08, 0);
      hull.add(canopy);

      for (const ez of [-0.08, 0.08]) {
        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.058, 0.32, 8),
          new THREE.MeshBasicMaterial({ color: isFelon ? '#c084fc' : '#f97316' })
        );
        flame.rotation.z = Math.PI / 2;
        flame.position.set(-0.66, 0, ez);
        hull.add(flame);
        afterburners.push(flame);
      }
      break;
    }

    case 'cryo_drone': {
      isAir = true;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.16, 0.46), pbr.samBlue);
      hull.add(body);
      const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), cyanGlow);
      cockpit.position.set(0.26, 0.06, 0);
      hull.add(cockpit);
      for (const dz of [-0.3, 0.3]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.032, 8, 16), cyanGlow);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(-0.04, 0, dz);
        hull.add(ring);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.045), pbr.navalWhite);
        blade.position.set(-0.04, 0, dz);
        hull.add(blade);
        rotors.push(blade);
      }
      break;
    }

    case 'goliath_airship': {
      isAir = true;
      const hullMesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 0.72), pbr.stealthCarbon);
      hull.add(hullMesh);
      const coreStrip = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.38, 0.28), crimsonGlow);
      hull.add(coreStrip);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.28), getMat('#fef08a', 0.2, 0.35, '#eab308', 0.9));
      bridge.position.set(0.48, 0.24, 0);
      hull.add(bridge);

      for (const [rx, rz] of [
        [0.34, -0.58],
        [-0.38, -0.56],
        [0.34, 0.58],
        [-0.38, 0.56],
      ]) {
        const podRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.038, 8, 18), crimsonGlow);
        podRing.rotation.x = Math.PI / 2;
        podRing.position.set(rx, 0, rz);
        hull.add(podRing);
        const fan = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.06), pbr.navalWhite);
        fan.position.set(rx, 0, rz);
        hull.add(fan);
        rotors.push(fan);
      }
      break;
    }
  }

  // Grounded Ambient Occlusion Contact Shadow beneath ground enemies
  if (!isAir) {
    const cShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.9), pbr.contactShadowMat);
    cShadow.rotation.x = -Math.PI / 2;
    cShadow.position.y = 0.015;
    hull.add(cShadow);
  }

  // Wave Boss Visual Empowerment: 1.45× imposing scale + glowing golden-crimson Boss Aura + Energy Shield Dome!
  if (isWaveBoss) {
    hull.scale.multiplyScalar(1.42);
  }

  const bossAura = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.045, 8, 28),
    new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.9 })
  );
  bossAura.rotation.x = Math.PI / 2;
  bossAura.position.y = 0.08;
  bossAura.visible = isWaveBoss;
  root.add(bossAura);

  const bossShield = new THREE.Mesh(
    new THREE.SphereGeometry(0.88, 18, 14),
    new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.28, wireframe: true })
  );
  bossShield.position.y = 0.32;
  bossShield.visible = false;
  root.add(bossShield);

  const muzzleLight = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.13, 0),
    new THREE.MeshBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0.92 })
  );
  muzzleLight.position.set(0.55, 0.22, 0);
  muzzleLight.visible = false;
  (turret ?? hull).add(muzzleLight);

  enableShadows(root, true, true);

  return {
    root,
    hull,
    turret,
    rotors,
    afterburners,
    muzzleLight,
    legs,
    bossAura,
    bossShield,
    isAir,
  };
}

export interface WhiteHouse3DRig {
  root: THREE.Group;
  buildingGroup: THREE.Group;
  flagMesh: THREE.Mesh;
  obamaRoot: THREE.Group;
  obamaLeftArm: THREE.Group;
  obamaRightArm: THREE.Group;
  roofGunTurret: THREE.Group;
  roofGunBarrel: THREE.Group;
  roofGunMuzzle: THREE.Mesh;
  launchLight: THREE.PointLight;
  hairGroup: THREE.Group;
  headMesh: THREE.Mesh;
  shirtMesh: THREE.Mesh;
  tieMesh: THREE.Mesh;
  suitMeshes: THREE.Mesh[];
  skinMeshes: THREE.Mesh[];
  faceMat: THREE.MeshStandardMaterial;
}

/**
 * Iconic Architectural 3D White House with Georgian Windows, Fluted Portico Columns,
 * Manicured Striped Lawn, Rotating Roof Autocannon, & Animated 3D rooftop president.
 */
export function createWhiteHouse3D(): WhiteHouse3DRig {
  const pbr = getPBRMaterials();
  const root = new THREE.Group();
  const buildingGroup = new THREE.Group();
  root.add(buildingGroup);

  // Manicured Striped South Lawn + Curved Gravel Driveway (stays intact under rubble!)
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 2.0), pbr.whiteHouseLawn);
  lawn.position.y = 0.06;
  root.add(lawn);

  // Ornamental iron fence corners + sculpted green hedges
  const hedgeMat = pbr.oakFoliage;
  for (const hz of [-0.88, 0.88]) {
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.14), hedgeMat);
    hedge.position.set(0, 0.18, hz);
    root.add(hedge);
  }
  for (const [px, pz] of [
    [-0.9, -0.94],
    [-0.9, 0.94],
    [0.9, -0.94],
    [0.9, 0.94],
  ]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.1), pbr.whiteHouseLimestone);
    pillar.position.set(px, 0.22, pz);
    root.add(pillar);
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 8, 8),
      getMat('#fef08a', 0.2, 0.2, '#facc15', 1.1)
    );
    lantern.position.set(px, 0.36, pz);
    root.add(lantern);
  }

  // Drop-in Sculpted .GLB Override for the White House building (keeps lawn, roof gun, flag & Obama!)
  const customWhiteHouseGlb = modelLibrary.clone('landmark:white_house');
  if (customWhiteHouseGlb) {
    customWhiteHouseGlb.position.set(0, 0.12, 0);
    buildingGroup.add(customWhiteHouseGlb);
  } else {
    // East & West Wings with Georgian Window Facade
    const wings = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.44, 1.56), pbr.whiteHouseFacade);
    wings.position.set(0.1, 0.34, 0);
    buildingGroup.add(wings);

    // Central Executive Residence Mansion
    const mainHouse = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.72, 0.96), pbr.whiteHouseFacade);
    mainHouse.position.set(0.06, 0.48, 0);
    buildingGroup.add(mainHouse);

    // Classical Roof Balustrade & Slate Roof Deck
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.1, 1.04), pbr.whiteHouseLimestone);
    parapet.position.set(0.06, 0.88, 0);
    buildingGroup.add(parapet);
    const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.88), pbr.navyHull);
    roofDeck.position.set(0.06, 0.92, 0);
    buildingGroup.add(roofDeck);

    // Grand Front Portico Facing Battlefield (-X) with Steps, 6 Ionic Columns & Triangular Pediment!
    const steps = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.72), pbr.whiteHouseLimestone);
    steps.position.set(-0.56, 0.16, 0);
    buildingGroup.add(steps);

    for (let i = 0; i < 6; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.56, 10), pbr.whiteHouseLimestone);
      col.position.set(-0.6, 0.48, -0.26 + i * 0.104);
      buildingGroup.add(col);
    }

    const pediment = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.26, 4), pbr.whiteHouseLimestone);
    pediment.rotation.y = Math.PI / 4;
    pediment.scale.set(0.55, 1, 1.32);
    pediment.position.set(-0.54, 0.86, 0);
    buildingGroup.add(pediment);
  }

  // ---- MANUAL WHITE HOUSE ROOF AUTOCANNON TURRET (Tracks player aim & fires rapid rounds!) ----
  const roofGunTurret = new THREE.Group();
  roofGunTurret.position.set(-0.34, 0.95, -0.22);
  buildingGroup.add(roofGunTurret);

  const gunBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.1, 10), pbr.gunmetal);
  gunBase.position.y = 0.05;
  roofGunTurret.add(gunBase);

  const roofGunBarrel = new THREE.Group();
  roofGunTurret.add(roofGunBarrel);

  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.14), pbr.navyHull);
  gunBody.position.set(0, 0.13, 0);
  roofGunBarrel.add(gunBody);
  for (const bz of [-0.036, 0.036]) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.34, 8), pbr.gunmetal);
    br.rotation.z = -Math.PI / 2;
    br.position.set(0.24, 0.13, bz);
    roofGunBarrel.add(br);
  }
  const roofGunMuzzle = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 0),
    new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.95 })
  );
  roofGunMuzzle.position.set(0.44, 0.13, 0);
  roofGunMuzzle.visible = false;
  roofGunBarrel.add(roofGunMuzzle);

  // Waving US Flag on Roof
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.64, 6), pbr.lightSteel);
  pole.position.set(0.2, 1.22, -0.28);
  buildingGroup.add(pole);

  const flagCanvas = document.createElement('canvas');
  flagCanvas.width = 64;
  flagCanvas.height = 40;
  const fctx = flagCanvas.getContext('2d')!;
  fctx.fillStyle = '#ffffff';
  fctx.fillRect(0, 0, 64, 40);
  fctx.fillStyle = '#dc2626';
  for (let s = 0; s < 7; s++) fctx.fillRect(0, s * 6, 64, 3);
  fctx.fillStyle = '#1d4ed8';
  fctx.fillRect(0, 0, 28, 21);
  const flagTex = new THREE.CanvasTexture(flagCanvas);
  flagTex.colorSpace = THREE.SRGBColorSpace;
  const flagMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.4, 0.24, 6, 2),
    new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.6 })
  );
  flagMesh.position.set(0.4, 1.4, -0.28);
  buildingGroup.add(flagMesh);

  // ---- ANIMATED 3D PRESIDENT ON THE WHITE HOUSE ROOF (likeness swapped at runtime) ----
  const obamaRoot = new THREE.Group();
  obamaRoot.position.set(0.02, 0.95, 0.08);
  obamaRoot.scale.setScalar(1.42);
  // Face southwest so the portrait reads from the default south camera and the west approach road.
  obamaRoot.rotation.y = Math.PI / 4;
  buildingGroup.add(obamaRoot);

  const suitMat = getMat('#1e293b', 0.58, 0.15);
  const skinMat = getMat('#9c6234', 0.68, 0.05);

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.19, 0.075), getMat('#0f172a', 0.65, 0.1));
  legL.position.set(0, 0.095, -0.055);
  obamaRoot.add(legL);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.19, 0.075), getMat('#0f172a', 0.65, 0.1));
  legR.position.set(0, 0.095, 0.055);
  obamaRoot.add(legR);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.26, 0.22), suitMat);
  torso.position.y = 0.31;
  obamaRoot.add(torso);
  const shirtMesh = new THREE.Mesh(new THREE.BoxGeometry(0.158, 0.16, 0.075), getMat('#f8fafc', 0.5, 0.05));
  shirtMesh.position.set(-0.006, 0.35, 0);
  obamaRoot.add(shirtMesh);
  const tieMesh = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.15, 0.03), getMat('#dc2626', 0.45, 0.1));
  tieMesh.position.set(-0.01, 0.33, 0);
  obamaRoot.add(tieMesh);
  const lapelPin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 0.03), getMat('#facc15', 0.3, 0.6));
  lapelPin.position.set(-0.08, 0.38, 0.06);
  obamaRoot.add(lapelPin);

  const obamaLeftArm = new THREE.Group();
  obamaLeftArm.position.set(0, 0.41, -0.14);
  const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.21, 0.065), suitMat);
  lSleeve.position.y = -0.085;
  obamaLeftArm.add(lSleeve);
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), skinMat);
  lHand.position.y = -0.2;
  obamaLeftArm.add(lHand);
  obamaRoot.add(obamaLeftArm);

  const obamaRightArm = new THREE.Group();
  obamaRightArm.position.set(0, 0.41, 0.14);
  const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.21, 0.065), suitMat);
  rSleeve.position.y = -0.085;
  obamaRightArm.add(rSleeve);
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), skinMat);
  rHand.position.y = -0.2;
  obamaRightArm.add(rHand);
  obamaRoot.add(obamaRightArm);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 14), skinMat);
  headMesh.position.y = 0.55;
  obamaRoot.add(headMesh);
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
  earL.position.set(0, 0.54, -0.11);
  obamaRoot.add(earL);
  const earR = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
  earR.position.set(0, 0.54, 0.11);
  obamaRoot.add(earR);

  const faceMat = new THREE.MeshStandardMaterial({
    map: pbr.obamaFace.map,
    roughness: 0.55,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const faceMesh = new THREE.Mesh(new THREE.CircleGeometry(0.108, 24), faceMat);
  faceMesh.position.set(-0.1, 0.555, 0);
  faceMesh.rotation.y = -Math.PI / 2;
  obamaRoot.add(faceMesh);

  const hairGroup = new THREE.Group();
  obamaRoot.add(hairGroup);

  const launchLight = new THREE.PointLight('#fb923c', 0, 7);
  launchLight.position.set(0, 1.3, 0);
  root.add(launchLight);

  enableShadows(root, true, true);

  return {
    root,
    buildingGroup,
    flagMesh,
    obamaRoot,
    obamaLeftArm,
    obamaRightArm,
    roofGunTurret,
    roofGunBarrel,
    roofGunMuzzle,
    launchLight,
    hairGroup,
    headMesh,
    shirtMesh,
    tieMesh,
    suitMeshes: [torso, lSleeve, rSleeve],
    skinMeshes: [lHand, rHand, earL, earR],
    faceMat,
  };
}

/**
 * Rich PBR-Textured 3D Trees, Boulders & Shelled Ruins!
 */
export function createScenery3D(
  kind: 'forest' | 'crater' | 'ruins',
  biome: MapBiome,
  seed: number
): THREE.Group {
  const pbr = getPBRMaterials();
  const g = new THREE.Group();
  const rand = (o: number) => {
    const x = Math.sin((seed + o) * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  if (kind === 'crater') {
    const customBoulder = modelLibrary.clone('landmark:boulder');
    if (customBoulder) {
      customBoulder.rotation.y = rand(3) * Math.PI * 2;
      g.add(customBoulder);
      enableShadows(g, true, true);
      return g;
    }
    const rockMat = biome === 'desert' ? pbr.rockDesert : pbr.rockGranite;
    const main = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 1), rockMat);
    main.scale.set(1.18, 0.8 + rand(1) * 0.35, 1.0);
    main.position.y = 0.22;
    main.rotation.set(rand(2), rand(3), rand(4));
    g.add(main);

    const sub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), rockMat);
    sub.position.set(-0.27, 0.12, 0.22);
    sub.rotation.set(rand(5), rand(6), 0);
    g.add(sub);

    if (biome === 'winter') {
      const snowCap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), getMat('#f1f5f9', 0.85, 0.02));
      snowCap.scale.set(1.1, 0.35, 0.95);
      snowCap.position.y = 0.46;
      g.add(snowCap);
    }
    enableShadows(g, true, true);
    return g;
  }

  if (kind === 'ruins') {
    const floor = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 0.68), getMat('#24221f', 0.95, 0.02));
    floor.position.y = 0.03;
    g.add(floor);
    const wallN = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.48, 0.11), pbr.ruinConcrete);
    wallN.position.set(0, 0.25, -0.28);
    g.add(wallN);
    const wallW = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.4, 0.64), pbr.ruinConcrete);
    wallW.position.set(-0.34, 0.21, 0);
    g.add(wallW);
    const wallE = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.38), pbr.ruinConcrete);
    wallE.position.set(0.34, 0.13, 0.12);
    g.add(wallE);
    // Scattered rubble chunks
    for (let i = 0; i < 4; i++) {
      const rub = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.1), pbr.ruinConcrete);
      rub.position.set(-0.18 + rand(i * 3) * 0.36, 0.08, -0.1 + rand(i * 5) * 0.28);
      rub.rotation.y = rand(i * 7) * 3;
      g.add(rub);
    }
    enableShadows(g, true, true);
    return g;
  }

  // Multi-Species PBR-Textured Woodland Cluster
  const treeOffsets = [
    { x: -0.25, z: -0.2, s: 0.86 },
    { x: 0.23, z: -0.15, s: 0.92 },
    { x: -0.04, z: 0.18, s: 1.08 },
    { x: 0.22, z: 0.24, s: 0.72 },
  ];

  for (let i = 0; i < treeOffsets.length; i++) {
    const to = treeOffsets[i];
    const tGroup = new THREE.Group();
    tGroup.position.set(to.x, 0, to.z);
    tGroup.scale.setScalar(to.s);

    const isBroadleaf = biome !== 'winter' && rand(i * 11 + 3) > 0.45;
    const customTree = modelLibrary.clone(isBroadleaf ? 'landmark:oak_tree' : 'landmark:pine_tree');
    if (customTree) {
      customTree.rotation.y = rand(i * 7 + 1) * Math.PI * 2;
      tGroup.add(customTree);
      g.add(tGroup);
      continue;
    }

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.068, 0.42, 7), pbr.bark);
    trunk.position.y = 0.21;
    tGroup.add(trunk);

    if (biome === 'desert') {
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 1), pbr.oakFoliage);
      canopy.scale.set(1.25, 0.5, 1.15);
      canopy.position.y = 0.38;
      tGroup.add(canopy);
    } else if (isBroadleaf) {
      const mat = rand(i * 17 + 9) > 0.8 ? pbr.autumnFoliage : pbr.oakFoliage;
      const boughs: [number, number, number, number][] = [
        [0, 0.48, 0, 0.23],
        [-0.12, 0.56, -0.07, 0.18],
        [0.13, 0.52, 0.08, 0.17],
        [0.05, 0.65, -0.04, 0.15],
        [-0.08, 0.44, 0.11, 0.14],
      ];
      for (const [bx, by, bz, br] of boughs) {
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(br, 1), mat);
        crown.position.set(bx, by, bz);
        crown.rotation.set(rand(bx * 17), rand(by * 13), rand(bz * 19));
        crown.scale.set(1.08, 0.86, 1.04);
        tGroup.add(crown);
      }
    } else {
      const coneMat = biome === 'winter' ? pbr.snowyPine : pbr.pineNeedles;
      for (let tier = 0; tier < 5; tier++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3 - tier * 0.048, 0.28 - tier * 0.02, 9), coneMat);
        cone.position.y = 0.28 + tier * 0.155;
        cone.rotation.y = tier * 0.72 + rand(i * 5) * 1.2;
        tGroup.add(cone);
      }
    }

    g.add(tGroup);
  }

  enableShadows(g, true, true);
  return g;
}

/**
 * 3D Strike Aircraft Models (A-10 Warthog & B-2 Spirit Stealth Bomber!)
 */
export function createStrikePlane3D(kind: 'a10_strafe' | 'b2_carpet'): THREE.Group {
  const pbr = getPBRMaterials();
  const g = new THREE.Group();
  if (kind === 'b2_carpet') {
    const shape = new THREE.Shape();
    shape.moveTo(0.85, 0);
    shape.lineTo(-0.35, -1.75);
    shape.lineTo(-0.78, -1.4);
    shape.lineTo(-0.42, -0.5);
    shape.lineTo(-0.7, 0);
    shape.lineTo(-0.42, 0.5);
    shape.lineTo(-0.78, 1.4);
    shape.lineTo(-0.35, 1.75);
    shape.closePath();
    const geom = new THREE.ExtrudeGeometry(shape, { depth: 0.15, bevelEnabled: false });
    geom.rotateX(Math.PI / 2);
    const body = new THREE.Mesh(geom, pbr.stealthCarbon);
    g.add(body);
  } else {
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 1.25, 10), pbr.navyHull);
    fuse.rotation.z = -Math.PI / 2;
    g.add(fuse);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.045, 1.48), pbr.lightSteel);
    wing.position.set(0.05, 0, 0);
    g.add(wing);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.58), pbr.lightSteel);
    tail.position.set(-0.52, 0.04, 0);
    g.add(tail);
    for (const ez of [-0.19, 0.19]) {
      const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.36, 10), pbr.gunmetal);
      eng.rotation.z = -Math.PI / 2;
      eng.position.set(-0.26, 0.1, ez);
      g.add(eng);
    }
  }
  enableShadows(g, true, false);
  return g;
}
