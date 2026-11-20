import * as THREE from 'three';
import {
  START_BOX_WIDTH,
  TEAM_PALETTE,
  WALL_THICKNESS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './arenas';
import {
  createArenaFloorTexture,
  createCarbonFiberTexture,
  createConcreteBlockTexture,
  createDenimSleeveTexture,
  createFabricBumpMap,
  createForestFloorBumpMap,
  createGrassBladeTexture,
  createJerseyTexture,
  createLogEndTexture,
  createMarkerBodyTexture,
  createMossyRockTexture,
  createNaturalSkyTexture,
  createNettingTexture,
  createRockBumpMap,
  createRustyBarrelTexture,
  createSunbeamTexture,
  createTacticalPantsTexture,
  createTreeBarkBumpMap,
  createTreeBarkTexture,
  createVinylBunkerTexture,
  createWoodCrateTexture,
} from './threeTextures';
import { ArenaDef, BunkerDef, PowerUpKind, TeamId, WeaponId } from './types';

export const WORLD_SCALE = 1 / 25; // 1400x840 -> 56.0m x 33.6m authentic outdoor paintball scale

export function toWorldX(px: number): number {
  return (px - WORLD_WIDTH * 0.5) * WORLD_SCALE;
}

export function toWorldZ(py: number): number {
  return (py - WORLD_HEIGHT * 0.5) * WORLD_SCALE;
}

export function to2DX(wx: number): number {
  return wx / WORLD_SCALE + WORLD_WIDTH * 0.5;
}

export function to2DY(wz: number): number {
  return wz / WORLD_SCALE + WORLD_HEIGHT * 0.5;
}

export function getBunker3DHeight(b: BunkerDef): number {
  if (b.kind === 'snake') return 1.12;
  if (b.kind === 'barrel') return 1.24;
  if (b.kind === 'concrete') return 1.46;
  if (b.kind === 'log') return b.tall ? 1.62 : 1.16;
  if (b.kind === 'rock') return b.tall ? Math.max(1.72, b.heightFactor * 0.072) : 1.28;
  if (!b.tall) return 1.2;
  if (b.kind === 'crate') return Math.max(1.75, b.heightFactor * 0.078);
  return Math.max(2.05, b.heightFactor * 0.084);
}

export interface FirstPersonWeaponRig {
  root: THREE.Group;
  muzzleFlash: THREE.Mesh;
  muzzleFlash2?: THREE.Mesh;
  hopperBalls: THREE.Mesh[];
  opticDot: THREE.Mesh;
  paintMaterial: THREE.MeshStandardMaterial;
  dispose: () => void;
}

/**
 * Detailed First-Person Paintball Marker held by two tactical gloved hands,
 * complete with electronic hopper, visible paintballs, HPA air tank,
 * anodized barrel(s), and a glowing 3D Reflex Red-Dot Sight for Aim Down Sights (ADS)!
 */
export function createFirstPersonMarker(
  weaponId: WeaponId,
  paintColor: string,
  paintLight: string
): FirstPersonWeaponRig {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const markerBodyTex = trackTex(createMarkerBodyTexture(4));
  const carbonTex = trackTex(createCarbonFiberTexture(4));
  const denimSleeveTex = trackTex(createDenimSleeveTexture(4));
  const fabricBump = trackTex(createFabricBumpMap(4));

  const receiverMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: markerBodyTex,
      roughness: 0.44,
      metalness: 0.68,
    })
  );
  const gunMetalDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1d21,
      roughness: 0.42,
      metalness: 0.72,
    })
  );
  const gunMetalSilver = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.22,
      metalness: 0.92,
    })
  );
  const accentAnodized = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(paintColor),
      roughness: 0.34,
      metalness: 0.56,
    })
  );
  const polymerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16181b,
      roughness: 0.62,
      metalness: 0.14,
    })
  );
  const carbonTankMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: carbonTex,
      bumpMap: fabricBump,
      bumpScale: 0.008,
      roughness: 0.32,
      metalness: 0.28,
    })
  );
  const denimSleeveMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: denimSleeveTex,
      bumpMap: fabricBump,
      bumpScale: 0.014,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  const gloveLeatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d2024,
      bumpMap: fabricBump,
      bumpScale: 0.012,
      roughness: 0.78,
      metalness: 0.06,
    })
  );
  const glovePadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111316,
      roughness: 0.52,
      metalness: 0.18,
    })
  );
  const paintBallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      emissive: new THREE.Color(paintColor),
      emissiveIntensity: 0.18,
      roughness: 0.22,
      metalness: 0.08,
    })
  );
  const hopperLidMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.24,
      metalness: 0.05,
      transparent: true,
      opacity: 0.44,
    })
  );

  // Main weathered machined matte-black receiver (aligned along -Z forward)
  const receiver = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.054, 0.072, 0.25)),
    receiverMat
  );
  receiver.position.set(0, 0, -0.02);
  root.add(receiver);

  // Rounded upper bolt tube along top of marker
  const boltTube = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.26, 14)),
    gunMetalDark
  );
  boltTube.rotation.x = Math.PI * 0.5;
  boltTube.position.set(0, 0.026, -0.025);
  root.add(boltTube);

  // Rear machined silver bolt cap + hex pins
  const boltCap = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.018, 12)),
    gunMetalSilver
  );
  boltCap.rotation.x = Math.PI * 0.5;
  boltCap.position.set(0, 0.026, 0.108);
  root.add(boltCap);

  // Milled trigger frame & rear ergonomic grip
  const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.125, 0.056)), polymerMat);
  grip.position.set(0, -0.08, 0.055);
  grip.rotation.x = 0.22;
  root.add(grip);

  // Trigger guard loop & silver trigger blade
  const triggerGuard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.026, 0.012, 0.095)),
    gunMetalDark
  );
  triggerGuard.position.set(0, -0.085, -0.025);
  root.add(triggerGuard);

  const triggerBlade = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.008, 0.044, 0.014)),
    gunMetalSilver
  );
  triggerBlade.position.set(0, -0.056, -0.005);
  triggerBlade.rotation.x = 0.18;
  root.add(triggerBlade);

  // Vertical air regulator foregrip
  const foregrip = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.02, 0.018, 0.135, 14)),
    gunMetalDark
  );
  foregrip.position.set(0, -0.082, -0.092);
  foregrip.rotation.x = -0.1;
  root.add(foregrip);

  // Bottom ASA + Gleaming Chrome Regulator Collar + Prominent Woven Carbon-Fiber HPA Air Tank
  const asa = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.026, 0.095)), gunMetalDark);
  asa.position.set(0, -0.138, 0.072);
  root.add(asa);

  const regCollar = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.026, 0.024, 0.055, 14)),
    gunMetalSilver
  );
  regCollar.rotation.set(Math.PI * 0.45, 0, -0.22);
  regCollar.position.set(0.018, -0.138, 0.125);
  root.add(regCollar);

  const hpaTank = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.058, 0.165, 10, 18)),
    carbonTankMat
  );
  hpaTank.rotation.set(Math.PI * 0.45, 0, -0.22);
  hpaTank.position.set(0.058, -0.148, 0.245);
  root.add(hpaTank);

  // Micro pressure gauge on side of regulator
  const gauge = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.014, 12)),
    gunMetalSilver
  );
  gauge.rotation.z = Math.PI * 0.5;
  gauge.position.set(-0.004, -0.134, 0.13);
  root.add(gauge);

  // Barrels per weapon type (matte black tactical ported barrels)
  let muzzleZ = -0.46;
  let muzzleFlash2: THREE.Mesh | undefined;

  if (weaponId === 'dual') {
    muzzleZ = -0.46;
    const bGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.35, 14));
    const tipGeo = trackGeo(new THREE.CylinderGeometry(0.017, 0.015, 0.055, 14));
    for (const sx of [-0.024, 0.024]) {
      const b = new THREE.Mesh(bGeo, gunMetalDark);
      b.rotation.x = Math.PI * 0.5;
      b.position.set(sx, 0.02, -0.29);
      root.add(b);

      const tip = new THREE.Mesh(tipGeo, accentAnodized);
      tip.rotation.x = Math.PI * 0.5;
      tip.position.set(sx, 0.02, -0.45);
      root.add(tip);
    }
    const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.032, 0.04)), gunMetalSilver);
    bridge.position.set(0, 0.02, -0.34);
    root.add(bridge);
  } else if (weaponId === 'sniper') {
    muzzleZ = -0.62;
    const barrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.014, 0.019, 0.48, 16)),
      gunMetalDark
    );
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.02, -0.36);
    root.add(barrel);

    const shroud = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.18, 12)),
      polymerMat
    );
    shroud.rotation.x = Math.PI * 0.5;
    shroud.position.set(0, 0.02, -0.23);
    root.add(shroud);

    const brake = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.021, 0.016, 0.06, 12)),
      gunMetalSilver
    );
    brake.rotation.x = Math.PI * 0.5;
    brake.position.set(0, 0.02, -0.59);
    root.add(brake);
  } else if (weaponId === 'scatter') {
    muzzleZ = -0.44;
    const barrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.023, 0.025, 0.31, 14)),
      gunMetalDark
    );
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.02, -0.28);
    root.add(barrel);

    const pump = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.029, 0.029, 0.14, 12)),
      polymerMat
    );
    pump.rotation.x = Math.PI * 0.5;
    pump.position.set(0, -0.018, -0.25);
    root.add(pump);
  } else {
    muzzleZ = -0.47;
    const barrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.014, 0.017, 0.36, 16)),
      gunMetalDark
    );
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.02, -0.3);
    root.add(barrel);

    // Machined barrel back ring & ported muzzle tip
    const barrelCollar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.019, 0.019, 0.04, 14)),
      gunMetalSilver
    );
    barrelCollar.rotation.x = Math.PI * 0.5;
    barrelCollar.position.set(0, 0.02, -0.17);
    root.add(barrelCollar);
  }

  // Prominent Matte-Black Teardrop Electronic Paintball Hopper with Frosted Translucent Speed-Feed Lid
  const hopperGroup = new THREE.Group();
  hopperGroup.position.set(0.036, 0.118, -0.095);
  hopperGroup.rotation.z = -0.14;

  const feedNeck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.017, 0.019, 0.068, 12)),
    gunMetalDark
  );
  feedNeck.position.set(-0.018, -0.052, 0.008);
  feedNeck.rotation.z = 0.22;
  hopperGroup.add(feedNeck);

  const feedClamp = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.016, 12)),
    gunMetalSilver
  );
  feedClamp.position.set(-0.022, -0.072, 0.008);
  feedClamp.rotation.z = 0.22;
  hopperGroup.add(feedClamp);

  // Matte-black sculpted teardrop loader shell
  const hopperLower = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.068, 18, 14)),
    polymerMat
  );
  hopperLower.scale.set(0.86, 0.78, 1.56);
  hopperGroup.add(hopperLower);

  // Subtle side rib seam on loader
  const hopperSeam = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.067, 0.004, 6, 18)),
    gunMetalDark
  );
  hopperSeam.rotation.x = Math.PI * 0.5;
  hopperSeam.scale.set(0.86, 1.55, 1.0);
  hopperSeam.position.set(0, 0.012, 0);
  hopperGroup.add(hopperSeam);

  // Frosted clear translucent top speed-feed lid showing packed paintballs inside!
  const lidRim = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.044, 0.048, 0.018, 16)),
    hopperLidMat
  );
  lidRim.scale.set(0.95, 1.0, 1.24);
  lidRim.position.set(0, 0.052, 0.018);
  lidRim.rotation.x = -0.12;
  hopperGroup.add(lidRim);

  const lidDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.044, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48)),
    hopperLidMat
  );
  lidDome.scale.set(0.95, 0.42, 1.24);
  lidDome.position.set(0, 0.06, 0.018);
  lidDome.rotation.x = -0.12;
  hopperGroup.add(lidDome);

  // Visible spherical paintballs packed directly beneath the frosted translucent lid!
  const hopperBalls: THREE.Mesh[] = [];
  const pbGeo = trackGeo(new THREE.SphereGeometry(0.0125, 8, 8));
  const ballOffsets: Array<[number, number, number]> = [
    [-0.018, 0.045, 0.004],
    [0.016, 0.045, 0.006],
    [0.0, 0.048, 0.026],
    [-0.017, 0.044, 0.036],
    [0.017, 0.044, 0.036],
    [0.0, 0.049, -0.012],
    [-0.022, 0.041, 0.02],
    [0.022, 0.041, 0.02],
  ];
  for (const [bx, by, bz] of ballOffsets) {
    const ball = new THREE.Mesh(pbGeo, paintBallMat);
    ball.position.set(bx, by, bz);
    hopperGroup.add(ball);
    hopperBalls.push(ball);
  }
  root.add(hopperGroup);

  // Compact Low-Profile Reflex Aiming Dot (subtle so hopper silhouette stays authentic)
  const opticDotMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.92,
    })
  );
  const opticDot = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.002, 10)), opticDotMat);
  opticDot.position.set(0, 0.068, -0.01);
  root.add(opticDot);

  // Realistic Full-Finger Matte-Black Padded Tactical Gloves + Weathered Blue-Denim Jacket Sleeves
  const fpSleeveGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.038, -0.17),
        new THREE.Vector2(0.046, -0.11),
        new THREE.Vector2(0.052, 0.0),
        new THREE.Vector2(0.058, 0.12),
        new THREE.Vector2(0.06, 0.19),
      ],
      14
    )
  );
  const fingerGeo = trackGeo(new THREE.CapsuleGeometry(0.0105, 0.028, 5, 8));

  // Right trigger hand (black padded tactical glove with molded carbon knuckle guard)
  const rightPalm = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.034, 0.046, 6, 12)),
    gloveLeatherMat
  );
  rightPalm.scale.set(1.08, 0.92, 1.0);
  rightPalm.position.set(0.016, -0.082, 0.062);
  rightPalm.rotation.set(0.24, 0, 0.12);
  root.add(rightPalm);

  const rightKnuckle = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.046, 0.022, 0.026)),
    glovePadMat
  );
  rightKnuckle.position.set(0.026, -0.072, 0.045);
  rightKnuckle.rotation.set(0.2, 0.25, 0.15);
  root.add(rightKnuckle);

  const rightThumb = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.013, 0.034, 5, 8)),
    gloveLeatherMat
  );
  rightThumb.position.set(-0.016, -0.056, 0.058);
  rightThumb.rotation.set(0.45, 0.25, -0.7);
  root.add(rightThumb);

  for (let f = 0; f < 3; f++) {
    const finger = new THREE.Mesh(fingerGeo, gloveLeatherMat);
    finger.position.set(-0.008, -0.068 - f * 0.018, 0.034 + f * 0.006);
    finger.rotation.set(0.1, 0.2, Math.PI * 0.48);
    root.add(finger);
  }

  const rightWrist = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.037, 0.04, 0.036, 14)),
    glovePadMat
  );
  rightWrist.position.set(0.04, -0.114, 0.112);
  rightWrist.rotation.set(1.18, 0, 0.34);
  root.add(rightWrist);

  const rightForearm = new THREE.Mesh(fpSleeveGeo, denimSleeveMat);
  rightForearm.position.set(0.095, -0.175, 0.23);
  rightForearm.rotation.set(1.18, 0.0, 0.34);
  root.add(rightForearm);

  // Left support hand gripping vertical foregrip + weathered blue-denim cuff & sleeve
  const leftPalm = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.033, 0.045, 6, 12)),
    gloveLeatherMat
  );
  leftPalm.scale.set(1.06, 0.92, 1.0);
  leftPalm.position.set(-0.018, -0.088, -0.092);
  leftPalm.rotation.set(0.16, 0.24, -0.16);
  root.add(leftPalm);

  const leftKnuckle = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.044, 0.022, 0.024)),
    glovePadMat
  );
  leftKnuckle.position.set(-0.036, -0.082, -0.098);
  leftKnuckle.rotation.set(0.15, -0.3, -0.15);
  root.add(leftKnuckle);

  const leftThumb = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.0125, 0.032, 5, 8)),
    gloveLeatherMat
  );
  leftThumb.position.set(-0.022, -0.056, -0.088);
  leftThumb.rotation.set(0.32, -0.2, 0.85);
  root.add(leftThumb);

  for (let f = 0; f < 3; f++) {
    const finger = new THREE.Mesh(fingerGeo, gloveLeatherMat);
    finger.position.set(0.01, -0.072 - f * 0.017, -0.11 + f * 0.004);
    finger.rotation.set(0.12, -0.25, -Math.PI * 0.45);
    root.add(finger);
  }

  const leftWrist = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.036, 0.039, 0.036, 14)),
    glovePadMat
  );
  leftWrist.position.set(-0.058, -0.122, -0.048);
  leftWrist.rotation.set(1.12, 0, -0.56);
  root.add(leftWrist);

  const leftForearm = new THREE.Mesh(fpSleeveGeo, denimSleeveMat);
  leftForearm.position.set(-0.145, -0.185, 0.065);
  leftForearm.rotation.set(1.12, 0.0, -0.56);
  root.add(leftForearm);

  // Compressed HPA air / paint mist flash at muzzle
  const flashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(paintLight),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  const muzzleFlash = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.05, 8, 8)), flashMat);
  muzzleFlash.scale.set(0.75, 0.75, 1.85);
  muzzleFlash.position.set(weaponId === 'dual' ? -0.024 : 0, 0.02, muzzleZ - 0.035);
  muzzleFlash.visible = false;
  root.add(muzzleFlash);

  if (weaponId === 'dual') {
    muzzleFlash2 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.05, 8, 8)), flashMat);
    muzzleFlash2.scale.set(0.75, 0.75, 1.85);
    muzzleFlash2.position.set(0.024, 0.02, muzzleZ - 0.035);
    muzzleFlash2.visible = false;
    root.add(muzzleFlash2);
  }

  return {
    root,
    muzzleFlash,
    muzzleFlash2,
    hopperBalls,
    opticDot,
    paintMaterial: paintBallMat,
    dispose: () => {
      for (const t of textures) t.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}

export interface CharacterModelRig {
  root: THREE.Group;
  upperBody: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftFoot: THREE.Group;
  rightFoot: THREE.Group;
  weaponPivot: THREE.Group;
  muzzleFlash: THREE.Mesh;
  stainGroup: THREE.Group;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  addPaintStain: (colorHex: string, localHit?: { x: number; y: number; z: number }) => void;
  clearPaintStains: () => void;
  dispose: () => void;
}

const HUMAN_VARIANTS = [
  {
    skin: '#E0AC88',
    hair: '#231812',
    headwear: 'boonie' as const,
    stubble: true,
    rolledSleeves: true,
    blueNum: '07',
    redNum: '09',
  },
  {
    skin: '#C68B63',
    hair: '#1A1412',
    headwear: 'cap' as const,
    stubble: true,
    rolledSleeves: false,
    blueNum: '14',
    redNum: '21',
  },
  {
    skin: '#F0C4A5',
    hair: '#4A3423',
    headwear: 'beanie' as const,
    stubble: false,
    rolledSleeves: true,
    blueNum: '23',
    redNum: '33',
  },
  {
    skin: '#D49A74',
    hair: '#2A2018',
    headwear: 'headband' as const,
    stubble: false,
    rolledSleeves: false,
    blueNum: '44',
    redNum: '58',
  },
];

/**
 * Lifelike, anatomically sculpted human outdoor woodland paintball player grounded at y = 0.
 * Features sculpted LatheGeometry human proportions, woven ripstop fabric bump maps,
 * realistic human face with 3D nose bridge & jawline + visible eyes behind clear-smoked goggles,
 * woodland boonie hat / tactical cap / beanie / natural hair, rolled-up sleeves showing human
 * forearm skin + wristwatch, high-readability team armbands & vest trim, and rugged hiking boots.
 */
export function createCharacterModel(
  team: TeamId,
  weaponId: WeaponId,
  paintColor: string,
  variantIndex = 0
): CharacterModelRig {
  const root = new THREE.Group();
  const palette = TEAM_PALETTE[team];
  const variant = HUMAN_VARIANTS[Math.abs(variantIndex) % HUMAN_VARIANTS.length];
  const jerseyNumber = team === 'blue' ? variant.blueNum : variant.redNum;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const jerseyTex = trackTex(
    createJerseyTexture(palette.jersey, palette.jerseyAccent, 4, jerseyNumber)
  );
  // Full matching weathered Red or Blue paintball coverall pants!
  const pantsTex = trackTex(createTacticalPantsTexture(4, palette.jersey));
  const fabricBump = trackTex(createFabricBumpMap(4));

  // Soft grounded contact shadow disc beneath player's boots
  const groundShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x0b1008,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
  );
  const groundShadow = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.46, 20)), groundShadowMat);
  groundShadow.rotation.x = -Math.PI * 0.5;
  groundShadow.position.y = 0.012;
  root.add(groundShadow);

  // Full matching Crimson-Red or Tactical-Blue Paintball Coveralls + Matte-Black Tactical Gear
  const jerseyMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: jerseyTex,
      bumpMap: fabricBump,
      bumpScale: 0.014,
      roughness: 0.91,
      metalness: 0.0,
    })
  );
  const sleeveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.jersey),
      bumpMap: fabricBump,
      bumpScale: 0.014,
      roughness: 0.91,
      metalness: 0.0,
    })
  );
  const accentClothMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.jerseyAccent),
      bumpMap: fabricBump,
      bumpScale: 0.008,
      roughness: 0.84,
      metalness: 0.0,
    })
  );
  const blackGearMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x17191c, // Heavy matte-black cordura vest, belt, pouches & holster
      bumpMap: fabricBump,
      bumpScale: 0.016,
      roughness: 0.84,
      metalness: 0.06,
    })
  );
  const vestPlateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d2025, // Tactical matte-black plate carrier
      bumpMap: fabricBump,
      bumpScale: 0.015,
      roughness: 0.78,
      metalness: 0.1,
    })
  );
  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: pantsTex,
      bumpMap: fabricBump,
      bumpScale: 0.016,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  const bootLeatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x191b1e,
      roughness: 0.82,
      metalness: 0.05,
    })
  );
  const bootSoleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x101214,
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  const helmetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x15171a, // Matte-black tactical paintball helmet & full-face mask shell
      roughness: 0.56,
      metalness: 0.14,
    })
  );
  const maskTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.jerseyAccent),
      roughness: 0.5,
      metalness: 0.12,
    })
  );
  // Dark smoked glossy anti-fog thermal paintball goggle visor (matches screenshot!)
  const goggleLensMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0a0e14,
      roughness: 0.12,
      metalness: 0.45,
      side: THREE.DoubleSide,
    })
  );
  const gunMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x181b20,
      roughness: 0.38,
      metalness: 0.72,
    })
  );
  const gunSilverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8a939e,
      roughness: 0.28,
      metalness: 0.86,
    })
  );
  const podShellMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1e23,
      roughness: 0.5,
      metalness: 0.12,
    })
  );

  // ---- Organic Sculpted Shared Limb Geometries ----
  const thighGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.072, -0.43),
        new THREE.Vector2(0.084, -0.34),
        new THREE.Vector2(0.102, -0.2),
        new THREE.Vector2(0.112, -0.07),
        new THREE.Vector2(0.098, 0.02),
        new THREE.Vector2(0.01, 0.05),
      ],
      16
    )
  );

  const calfGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.054, -0.39),
        new THREE.Vector2(0.064, -0.32),
        new THREE.Vector2(0.082, -0.16),
        new THREE.Vector2(0.08, -0.05),
        new THREE.Vector2(0.074, 0.02),
        new THREE.Vector2(0.02, 0.045),
      ],
      16
    )
  );

  // 1. Articulated Legs (Matching Team Coverall Pants + Drop-Leg Holster + Hard-Shell Black Knee Pads + Black Combat Boots)
  const buildLeg = (sideX: number) => {
    const hip = new THREE.Group();
    hip.position.set(sideX, 0.91, 0);

    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.scale.set(0.96, 1, 1.06);
    thigh.castShadow = true;
    hip.add(thigh);

    // Side cargo pocket / tactical drop-leg holster on right thigh (like reference screenshot!)
    if (sideX > 0) {
      const thighStrap = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.104, 0.096, 0.04, 14)),
        blackGearMat
      );
      thighStrap.position.set(0, -0.19, 0);
      hip.add(thighStrap);

      const holster = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.048, 0.16, 0.11)),
        vestPlateMat
      );
      holster.position.set(0.1, -0.19, -0.01);
      holster.castShadow = true;
      hip.add(holster);
    } else {
      const pocket = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.032, 0.14, 0.11)),
        pantsMat
      );
      pocket.position.set(-0.088, -0.2, 0.0);
      hip.add(pocket);
    }

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    // Hard-shell matte-black tactical knee pad
    const kneePad = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.06, 0.068, 6, 12)),
      blackGearMat
    );
    kneePad.scale.set(1.06, 1.0, 0.48);
    kneePad.position.set(0, -0.012, -0.06);
    knee.add(kneePad);

    const calf = new THREE.Mesh(calfGeo, pantsMat);
    calf.scale.set(0.96, 1, 1.04);
    calf.castShadow = true;
    knee.add(calf);

    // Matte-Black Combat Boot grounded cleanly at y = 0
    const foot = new THREE.Group();
    foot.position.set(0, -0.4, 0.0);
    knee.add(foot);

    const bootShaft = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.056, 0.06, 0.115, 12)),
      bootLeatherMat
    );
    bootShaft.position.set(0, 0.01, 0.0);
    bootShaft.castShadow = true;
    foot.add(bootShaft);

    const bootUpper = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.056, 0.14, 8, 14)),
      bootLeatherMat
    );
    bootUpper.rotation.x = Math.PI * 0.5;
    bootUpper.scale.set(1.05, 1.0, 0.8);
    bootUpper.position.set(0, -0.04, -0.052);
    bootUpper.castShadow = true;
    foot.add(bootUpper);

    const bootSole = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.059, 0.148, 6, 12)),
      bootSoleMat
    );
    bootSole.rotation.x = Math.PI * 0.5;
    bootSole.scale.set(1.08, 1.02, 0.42);
    bootSole.position.set(0, -0.072, -0.052);
    foot.add(bootSole);

    return { hip, knee, foot };
  };

  const leftLegBuilt = buildLeg(-0.125);
  const rightLegBuilt = buildLeg(0.125);
  root.add(leftLegBuilt.hip, rightLegBuilt.hip);

  // 2. Sculpted Upper Body (Full Matching Coverall Torso + Heavy Matte-Black Tactical Plate Carrier + Utility Belt + Hip Pouches)
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.9, 0);
  root.add(upperBody);

  const hipsGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.02, -0.08),
        new THREE.Vector2(0.165, -0.04),
        new THREE.Vector2(0.178, 0.04),
        new THREE.Vector2(0.17, 0.12),
        new THREE.Vector2(0.04, 0.15),
      ],
      18
    )
  );
  const hips = new THREE.Mesh(hipsGeo, pantsMat);
  hips.scale.set(1.14, 1.0, 0.74);
  hips.castShadow = true;
  upperBody.add(hips);

  const torsoGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.156, 0.05),
        new THREE.Vector2(0.174, 0.08),
        new THREE.Vector2(0.168, 0.19),
        new THREE.Vector2(0.188, 0.31),
        new THREE.Vector2(0.216, 0.44),
        new THREE.Vector2(0.226, 0.53),
        new THREE.Vector2(0.184, 0.585),
        new THREE.Vector2(0.104, 0.62),
        new THREE.Vector2(0.074, 0.625),
      ],
      22
    )
  );
  const torso = new THREE.Mesh(torsoGeo, jerseyMat);
  torso.scale.set(1.16, 1.0, 0.72);
  torso.castShadow = true;
  upperBody.add(torso);

  // High-collar neck gaiter / coverall collar
  const collar = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.074, 0.088, 0.13, 16)),
    blackGearMat
  );
  collar.position.set(0, 0.655, -0.005);
  upperBody.add(collar);

  // Heavy Matte-Black Tactical Plate Carrier / Chest Rig Vest (matches the red players in screenshot!)
  const chestVest = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.212, 0.198, 0.31, 18)),
    vestPlateMat
  );
  chestVest.scale.set(1.06, 1.0, 0.8);
  chestVest.position.set(0, 0.385, -0.006);
  chestVest.castShadow = true;
  chestVest.receiveShadow = true;
  upperBody.add(chestVest);

  // Matte-black tactical shoulder straps over coverall shoulders
  const strapGeo = trackGeo(new THREE.BoxGeometry(0.056, 0.14, 0.21));
  for (const sx of [-0.118, 0.118]) {
    const strap = new THREE.Mesh(strapGeo, blackGearMat);
    strap.position.set(sx, 0.555, -0.006);
    strap.rotation.z = sx > 0 ? -0.18 : 0.18;
    upperBody.add(strap);
  }

  // Front MOLLE mag/pod pouches on lower chest rig
  const pouchGeo = trackGeo(new THREE.BoxGeometry(0.068, 0.115, 0.048));
  for (const px of [-0.086, 0, 0.086]) {
    const pouch = new THREE.Mesh(pouchGeo, blackGearMat);
    pouch.position.set(px, 0.305, -0.166);
    pouch.castShadow = true;
    upperBody.add(pouch);
  }

  // Subtle upper chest utility admin pouch + thin team ID stripe
  const adminPouch = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.17, 0.07, 0.036)),
    blackGearMat
  );
  adminPouch.position.set(0, 0.455, -0.162);
  upperBody.add(adminPouch);

  // Tactical Black Waist Utility Belt + Side Dump Pouch + Rear Pod Pack
  const waistBelt = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.182, 0.186, 0.09, 18)),
    blackGearMat
  );
  waistBelt.scale.set(1.15, 1.0, 0.78);
  waistBelt.position.set(0, 0.135, 0);
  upperBody.add(waistBelt);

  const hipPouch = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.075, 0.13, 0.1)),
    blackGearMat
  );
  hipPouch.position.set(0.215, 0.125, 0.01);
  hipPouch.castShadow = true;
  upperBody.add(hipPouch);

  const podGeo = trackGeo(new THREE.CapsuleGeometry(0.028, 0.17, 5, 10));
  for (const px of [-0.086, -0.029, 0.029, 0.086]) {
    const pod = new THREE.Mesh(podGeo, podShellMat);
    pod.position.set(px, 0.15, 0.172);
    pod.rotation.x = 0.1;
    upperBody.add(pod);
  }

  // 3. FULL-FACE MATTE-BLACK TACTICAL PAINTBALL HELMET & THERMAL MASK (exact screenshot look!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.808, -0.012);

  // Contoured matte-black ballistic/paintball helmet shell
  const helmetShell = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.122, 20, 16)),
    helmetMat
  );
  helmetShell.scale.set(0.98, 1.12, 1.04);
  helmetShell.castShadow = true;
  headGroup.add(helmetShell);

  // Sculpted upper brow visor ridge on helmet
  const helmetBrow = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(0.128, 0.132, 0.024, 16, 1, false, Math.PI * 0.68, Math.PI * 0.64)
    ),
    helmetMat
  );
  helmetBrow.position.set(0, 0.048, -0.016);
  headGroup.add(helmetBrow);

  // Subtle team-colored accent stripe along helmet brow / cheek trim
  const helmetStripe = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(0.131, 0.131, 0.014, 16, 1, true, Math.PI * 0.65, Math.PI * 0.7)
    ),
    maskTrimMat
  );
  helmetStripe.position.set(0, 0.064, -0.012);
  headGroup.add(helmetStripe);

  // Glossy Dark Smoked Curved Thermal Paintball Goggle Visor
  const goggleLens = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(0.127, 0.125, 0.068, 18, 1, true, Math.PI * 0.66, Math.PI * 0.68)
    ),
    goggleLensMat
  );
  goggleLens.position.set(0, 0.008, -0.016);
  headGroup.add(goggleLens);

  // Aggressive Vented Matte-Black Full-Face Lower Jaw / Chin Guard
  const lowerMask = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(0.125, 0.078, 0.105, 16, 1, false, Math.PI * 0.66, Math.PI * 0.68)
    ),
    helmetMat
  );
  lowerMask.position.set(0, -0.072, -0.018);
  lowerMask.castShadow = true;
  headGroup.add(lowerMask);

  // Protective Ear Guards on sides of paintball mask
  const earGuardGeo = trackGeo(new THREE.CylinderGeometry(0.046, 0.042, 0.022, 10));
  for (const sx of [-1, 1]) {
    const eg = new THREE.Mesh(earGuardGeo, helmetMat);
    eg.rotation.z = Math.PI * 0.5;
    eg.position.set(sx * 0.118, -0.012, 0.005);
    headGroup.add(eg);
  }

  upperBody.add(headGroup);

  // 4. Full-Sleeve Team Coverall Arms + Matte-Black Tactical Gloves + Matte-Black Paintball Marker
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, 0.52, -0.03);
  upperBody.add(weaponPivot);

  const upperArmGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.048, -0.14),
        new THREE.Vector2(0.06, -0.04),
        new THREE.Vector2(0.07, 0.07),
        new THREE.Vector2(0.044, 0.13),
        new THREE.Vector2(0.01, 0.145),
      ],
      14
    )
  );
  const forearmGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.038, -0.135),
        new THREE.Vector2(0.046, -0.04),
        new THREE.Vector2(0.052, 0.07),
        new THREE.Vector2(0.044, 0.13),
      ],
      14
    )
  );

  // Full matching coverall sleeves (both upper arm and forearm!)
  const rightUpperArm = new THREE.Mesh(upperArmGeo, sleeveMat);
  rightUpperArm.position.set(0.228, -0.08, -0.055);
  rightUpperArm.rotation.set(0.58, 0, 0.18);
  rightUpperArm.castShadow = true;
  weaponPivot.add(rightUpperArm);

  const rightForearm = new THREE.Mesh(forearmGeo, sleeveMat);
  rightForearm.position.set(0.185, -0.15, -0.225);
  rightForearm.rotation.set(1.38, 0, 0.34);
  rightForearm.castShadow = true;
  weaponPivot.add(rightForearm);

  const leftUpperArm = new THREE.Mesh(upperArmGeo, sleeveMat);
  leftUpperArm.position.set(-0.222, -0.08, -0.09);
  leftUpperArm.rotation.set(0.85, 0, -0.28);
  leftUpperArm.castShadow = true;
  weaponPivot.add(leftUpperArm);

  const leftForearm = new THREE.Mesh(forearmGeo, sleeveMat);
  leftForearm.position.set(-0.045, -0.135, -0.325);
  leftForearm.rotation.set(1.44, 0, -0.86);
  leftForearm.castShadow = true;
  weaponPivot.add(leftForearm);

  // Matte-black elbow pads on sleeves
  const elbowPadGeo = trackGeo(new THREE.SphereGeometry(0.048, 8, 8));
  const rElbow = new THREE.Mesh(elbowPadGeo, blackGearMat);
  rElbow.scale.set(0.9, 1.0, 0.65);
  rElbow.position.set(0.22, -0.145, -0.11);
  weaponPivot.add(rElbow);

  const lElbow = new THREE.Mesh(elbowPadGeo, blackGearMat);
  lElbow.scale.set(0.9, 1.0, 0.65);
  lElbow.position.set(-0.165, -0.135, -0.21);
  weaponPivot.add(lElbow);

  // Full-Finger Matte-Black Tactical Gloves gripping the marker
  const gloveGeo = trackGeo(new THREE.CapsuleGeometry(0.032, 0.038, 6, 10));
  const rHand = new THREE.Mesh(gloveGeo, blackGearMat);
  rHand.position.set(0.135, -0.092, -0.305);

  const lHand = new THREE.Mesh(gloveGeo, blackGearMat);
  lHand.position.set(0.11, -0.092, -0.465);

  weaponPivot.add(rHand, lHand);

  // Detailed Matte-Black 3D Held Paintball Marker with Top Matte-Black Teardrop Hopper
  const gunGroup = new THREE.Group();
  gunGroup.position.set(0.13, -0.018, -0.37);

  const receiver = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.052, 0.068, 0.27)), gunMat);
  receiver.castShadow = true;
  gunGroup.add(receiver);

  const foregrip = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.017, 0.015, 0.11, 8)),
    gunMat
  );
  foregrip.position.set(0, -0.066, -0.09);
  gunGroup.add(foregrip);

  const barrelLen = weaponId === 'sniper' ? 0.56 : 0.42;
  if (weaponId === 'dual') {
    const bGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.016, barrelLen, 10));
    for (const sx of [-0.023, 0.023]) {
      const b = new THREE.Mesh(bGeo, gunMat);
      b.rotation.x = Math.PI * 0.5;
      b.position.set(sx, 0.008, -0.14 - barrelLen * 0.5);
      gunGroup.add(b);
    }
  } else {
    const barrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.014, 0.017, barrelLen, 10)),
      gunMat
    );
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.008, -0.14 - barrelLen * 0.5);
    gunGroup.add(barrel);
  }

  // Matte-black teardrop electronic hopper on top (matches reference image!)
  const feedNeck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.05, 8)),
    gunSilverMat
  );
  feedNeck.position.set(0.008, 0.054, -0.03);
  gunGroup.add(feedNeck);

  const hopper = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.066, 12, 10)), helmetMat);
  hopper.scale.set(0.84, 0.74, 1.46);
  hopper.position.set(0.01, 0.104, -0.045);
  hopper.castShadow = true;
  gunGroup.add(hopper);

  // Rear HPA Tank tucked into shoulder pocket
  const tank = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.046, 0.145, 6, 10)), helmetMat);
  tank.rotation.x = Math.PI * 0.5;
  tank.position.set(0, -0.072, 0.195);
  gunGroup.add(tank);

  // Muzzle flash mesh
  const flashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(paintColor),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  const muzzleFlash = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.082, 8, 8)), flashMat);
  muzzleFlash.scale.set(0.8, 0.8, 1.7);
  muzzleFlash.position.set(0, 0.008, -0.18 - barrelLen);
  muzzleFlash.visible = false;
  gunGroup.add(muzzleFlash);

  weaponPivot.add(gunGroup);

  // Dynamic 3D glossy paint hit stains stuck directly onto exact struck region (mask, chest, flank, back, hip)
  const stainGroup = new THREE.Group();
  upperBody.add(stainGroup);
  const stainMeshes: THREE.Mesh[] = [];
  const stainGeo = trackGeo(new THREE.SphereGeometry(0.095, 8, 8));

  const addPaintStain = (
    colorHex: string,
    localHit?: { x: number; y: number; z: number }
  ) => {
    const sMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      emissive: new THREE.Color(colorHex),
      emissiveIntensity: 0.2,
      roughness: 0.14,
      metalness: 0.04,
    });
    const stain = new THREE.Mesh(stainGeo, sMat);

    if (localHit) {
      // localHit.y is relative to character feet (0..1.85m); upperBody sits at ~0.9m
      const relY = localHit.y - 0.9;
      if (relY > 0.62) {
        // Helmet / thermal mask hit!
        const ang = Math.atan2(localHit.x, localHit.z);
        const r = 0.128;
        stain.position.set(
          Math.sin(ang) * r,
          THREE.MathUtils.clamp(relY, 0.7, 0.92),
          Math.cos(ang) * r
        );
        stain.scale.set(0.88, 0.8, 0.88);
      } else {
        // Chest, shoulder, torso, or side hit!
        const ang = Math.atan2(localHit.x, localHit.z);
        const rx = 0.235;
        const rz = 0.168;
        stain.position.set(
          Math.sin(ang) * rx,
          THREE.MathUtils.clamp(relY, -0.05, 0.56),
          Math.cos(ang) * rz
        );
        stain.scale.set(1.12, 0.98, 0.58);
        stain.rotation.y = ang;
      }
    } else {
      const idx = stainMeshes.length;
      if (idx === 0) {
        stain.position.set(0.07, 0.42, -0.168);
        stain.scale.set(1.15, 1.05, 0.28);
      } else if (idx === 1) {
        stain.position.set(-0.08, 0.31, -0.165);
        stain.scale.set(1.25, 0.95, 0.28);
      } else {
        stain.position.set(0.015, 0.78, -0.138);
        stain.scale.set(0.95, 0.85, 0.28);
      }
    }

    stainGroup.add(stain);
    stainMeshes.push(stain);
  };

  const clearPaintStains = () => {
    for (const m of stainMeshes) {
      stainGroup.remove(m);
      (m.material as THREE.Material).dispose();
    }
    stainMeshes.length = 0;
  };

  return {
    root,
    upperBody,
    headGroup,
    leftLeg: leftLegBuilt.hip,
    rightLeg: rightLegBuilt.hip,
    leftKnee: leftLegBuilt.knee,
    rightKnee: rightLegBuilt.knee,
    leftFoot: leftLegBuilt.foot,
    rightFoot: rightLegBuilt.foot,
    weaponPivot,
    muzzleFlash,
    stainGroup,
    hitFlashMaterials: [jerseyMat, sleeveMat],
    addPaintStain,
    clearPaintStains,
    dispose: () => {
      clearPaintStains();
      for (const t of textures) t.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}

export interface PowerUpRig {
  group: THREE.Group;
  core: THREE.Mesh;
  ring: THREE.Mesh;
  dispose: () => void;
}

/**
 * Floating 3D mid-field power-up station (Extra Ammo Pod, Speed Booster, Rapid-Fire Regulator).
 */
export function createPowerUpRig(kind: PowerUpKind): PowerUpRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const colorHex = kind === 'ammo' ? 0x38bdf8 : kind === 'speed' ? 0x22c55e : 0xf59e0b;

  const coreMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.6,
    roughness: 0.25,
    metalness: 0.45,
  });
  materials.push(coreMat);

  let coreGeo: THREE.BufferGeometry;
  if (kind === 'ammo') {
    coreGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.62, 14);
  } else if (kind === 'speed') {
    coreGeo = new THREE.OctahedronGeometry(0.38, 0);
  } else {
    coreGeo = new THREE.TorusKnotGeometry(0.25, 0.085, 36, 8);
  }
  geometries.push(coreGeo);

  const core = new THREE.Mesh(coreGeo, coreMat);
  core.position.y = 1.05;
  core.castShadow = true;
  group.add(core);

  const ringGeo = new THREE.RingGeometry(0.45, 0.62, 24);
  geometries.push(ringGeo);
  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  });
  materials.push(ringMat);
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI * 0.5;
  ring.position.y = 0.04;
  group.add(ring);

  return {
    group,
    core,
    ring,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}

export interface ArenaEnvironmentRig {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Builds the full 3D environment for any of the 5 arenas:
 * - Outdoor wilderness arenas: sculpted mountain-valley terrain, sunlit cumulus sky dome,
 *   multi-species instanced pine & oak forests, wild grass/fern tufts, woodland shrubs,
 *   rustic split-rail timber perimeter with earthen berms & team camp banners.
 * - Indoor CQB warehouse: enclosed concrete depot with roof trusses & overhead lighting.
 * - Natural & tactical 3D cover matching exact physics bounds: mossy granite boulders ('rock'),
 *   felled pine log barricades ('log'), wooden pallets ('crate'), rusty barrels ('barrel'),
 *   concrete barriers ('concrete'), and inflatable bunkers.
 */
export function createArenaEnvironment(
  arena: ArenaDef,
  anisotropy: number
): ArenaEnvironmentRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // Deterministic PRNG seeded per arena so wilderness placement is organic yet consistent
  let rngState = (arena.levelNumber * 1664525 + 1013904223) >>> 0;
  const rand = (): number => {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 4294967296;
  };

  const fieldW = WORLD_WIDTH * WORLD_SCALE; // 56m
  const fieldD = WORLD_HEIGHT * WORLD_SCALE; // 33.6m
  const wallT = WALL_THICKNESS * WORLD_SCALE; // 1.92m
  const innerW = fieldW - wallT * 2;
  const innerD = fieldD - wallT * 2;

  const isIndoor = arena.id === 'cqb_hangar';
  const isSunset = arena.id === 'champions_dome';
  const phaseSeed = arena.levelNumber * 1.73;

  // Sculpted valley height function: perfectly flat (0) across playable clearing, rising smoothly into rolling forested hills & mountain ridges outside
  const clearHalfX = fieldW * 0.5 + 0.9;
  const clearHalfZ = fieldD * 0.5 + 0.9;
  const getValleyHeight = (x: number, z: number): number => {
    const ox = Math.max(0, Math.abs(x) - clearHalfX);
    const oz = Math.max(0, Math.abs(z) - clearHalfZ);
    const edgeDist = Math.hypot(ox, oz);
    if (edgeDist <= 0.01) return 0;

    const t = Math.min(1, edgeDist / 68);
    const smooth = t * t * (3 - 2 * t);
    const baseSlope = smooth * 21.5 + Math.min(1.8, edgeDist * 0.13);
    const mountainWave =
      (Math.sin(x * 0.044 + z * 0.028 + phaseSeed) * 0.55 +
        Math.cos(x * 0.024 - z * 0.048 + phaseSeed * 0.7) * 0.45) *
      smooth *
      11.5;
    const midHills =
      Math.sin(x * 0.11 - z * 0.09 + phaseSeed) * Math.min(1, edgeDist / 18) * 1.85;
    const micro =
      Math.sin(x * 0.22) * Math.cos(z * 0.19) * Math.min(1, edgeDist / 10) * 0.45;
    return Math.max(0, baseSlope + mountainWave + midHills + micro);
  };

  // Shared outdoor natural textures & PBR materials
  const barkTex = trackTex(createTreeBarkTexture(anisotropy));
  const barkBump = trackTex(createTreeBarkBumpMap(anisotropy));
  const logEndTex = trackTex(createLogEndTexture(anisotropy));
  const mossyRockTex = trackTex(createMossyRockTexture(anisotropy));
  const rockBump = trackTex(createRockBumpMap(anisotropy));

  const barkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: barkTex,
      bumpMap: barkBump,
      bumpScale: 0.08,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  const logEndMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: logEndTex,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const mossyRockMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: mossyRockTex,
      bumpMap: rockBump,
      bumpScale: 0.085,
      roughness: 0.92,
      metalness: 0.04,
    })
  );

  // 0. Natural Sunlit Sky Dome with Cumulus Clouds (outdoor arenas)
  if (!isIndoor) {
    const skyColors: [string, string, string, string, string] = isSunset
      ? ['#26385C', '#6A6185', '#EB9A62', '#293424', '#FFE2A0']
      : arena.id === 'woodland_fort'
        ? ['#2E6494', '#6CA2C8', '#CADFE3', '#273A23', '#FFF5D8']
        : arena.id === 'pro_speedball'
          ? ['#1E5DAA', '#5A9FE2', '#CCE6F8', '#2E4D29', '#FFFCE8']
          : ['#2262AE', '#64A5E2', '#D2E8F5', '#2A4224', '#FFF9DF'];

    const skyTex = trackTex(
      createNaturalSkyTexture(
        skyColors[0],
        skyColors[1],
        skyColors[2],
        skyColors[3],
        skyColors[4]
      )
    );
    const skyMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: skyTex,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    );
    const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(210, 28, 18)), skyMat);
    group.add(skyDome);
  }

  // 1. Extended Ground: Sculpted Mountain Valley Terrain (outdoor) or Industrial Floor Skirt (indoor)
  if (!isIndoor) {
    const terrainGeo = trackGeo(new THREE.PlaneGeometry(280, 280, 36, 36));
    terrainGeo.rotateX(-Math.PI * 0.5);
    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);

    const lowCol = new THREE.Color(
      arena.theme.surfaceType === 'turf' ? 0x3b5c2c : 0x38492a
    );
    const midCol = new THREE.Color(isSunset ? 0x3a482a : 0x2c4726);
    const highRockCol = new THREE.Color(isSunset ? 0x736962 : 0x626b64);
    const soilAccent = new THREE.Color(0x4b422f);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const h = getValleyHeight(vx, vz);
      posAttr.setY(i, h - 0.045);

      const slopeFactor = Math.min(1, h / 11);
      const rockFactor = Math.max(0, Math.min(1, (h - 11.5) / 13));
      const patch = (Math.sin(vx * 0.14) * Math.cos(vz * 0.14) + 1) * 0.5;

      tmpCol.copy(lowCol).lerp(midCol, slopeFactor);
      tmpCol.lerp(soilAccent, patch * 0.16 * (1 - rockFactor));
      tmpCol.lerp(highRockCol, rockFactor);
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.96,
        metalness: 0.02,
      })
    );
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    group.add(terrainMesh);
  } else {
    const outerGroundMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1d232b,
        roughness: 0.96,
        metalness: 0.02,
      })
    );
    const outerGround = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(160, 160)), outerGroundMat);
    outerGround.rotation.x = -Math.PI * 0.5;
    outerGround.position.y = -0.04;
    outerGround.receiveShadow = true;
    group.add(outerGround);
  }

  // 2. Playable Paintball Clearing Floor with procedural PBR texture & forest micro-relief bump map
  const floorTex = trackTex(
    createArenaFloorTexture(
      arena.theme.surfaceType,
      arena.theme.floorPrimary,
      arena.theme.floorStripe,
      anisotropy
    )
  );
  const floorBump = !isIndoor ? trackTex(createForestFloorBumpMap(anisotropy)) : null;
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      bumpMap: floorBump,
      bumpScale: isIndoor ? 0 : 0.065,
      roughness: arena.theme.surfaceType === 'concrete' ? 0.86 : 0.94,
      metalness: 0.02,
    })
  );
  const floorMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(fieldW, fieldD)), floorMat);
  floorMesh.rotation.x = -Math.PI * 0.5;
  floorMesh.position.y = 0;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // 3. Field Markings & Team Base Indicators (tactical indoor lines vs subtle outdoor camp markers)
  const startW = START_BOX_WIDTH * WORLD_SCALE;
  if (isIndoor) {
    const chalkMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    const midLine = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.18, innerD)), chalkMat);
    midLine.rotation.x = -Math.PI * 0.5;
    midLine.position.y = 0.015;
    group.add(midLine);

    const centerRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(2.6, 2.78, 32)), chalkMat);
    centerRing.rotation.x = -Math.PI * 0.5;
    centerRing.position.y = 0.016;
    group.add(centerRing);
  } else {
    // Subtle natural wood-chip/chalk center boundary line only on alpine meadow; faint earth line on forest
    const trailMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: arena.theme.surfaceType === 'turf' ? 0xeef2e6 : 0xc8b896,
        transparent: true,
        opacity: arena.theme.surfaceType === 'turf' ? 0.24 : 0.14,
        depthWrite: false,
      })
    );
    const midLine = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.14, innerD)), trailMat);
    midLine.rotation.x = -Math.PI * 0.5;
    midLine.position.y = 0.014;
    group.add(midLine);
  }

  const blueZoneMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: isIndoor ? 0.16 : 0.09,
      depthWrite: false,
    })
  );
  const redZoneMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: isIndoor ? 0.16 : 0.09,
      depthWrite: false,
    })
  );

  const blueStart = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(startW, innerD)), blueZoneMat);
  blueStart.rotation.x = -Math.PI * 0.5;
  blueStart.position.set(-innerW * 0.5 + startW * 0.5, 0.013, 0);
  group.add(blueStart);

  const redStart = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(startW, innerD)), redZoneMat);
  redStart.rotation.x = -Math.PI * 0.5;
  redStart.position.set(innerW * 0.5 - startW * 0.5, 0.013, 0);
  group.add(redStart);

  // 4. Perimeter Boundary & Surrounding Environment
  if (isIndoor) {
    // Enclosed industrial warehouse walls, roof trusses & overhead lamps
    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(arena.theme.wallColor),
        roughness: 0.78,
        metalness: 0.25,
      })
    );
    const baseWallH = 7.5;
    const wallSpecs = [
      { x: 0, z: -innerD * 0.5 - wallT * 0.5, w: fieldW, d: wallT },
      { x: 0, z: innerD * 0.5 + wallT * 0.5, w: fieldW, d: wallT },
      { x: -innerW * 0.5 - wallT * 0.5, z: 0, w: wallT, d: innerD },
      { x: innerW * 0.5 + wallT * 0.5, z: 0, w: wallT, d: innerD },
    ];
    for (const ws of wallSpecs) {
      const wallMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(ws.w, baseWallH, ws.d)),
        wallMat
      );
      wallMesh.position.set(ws.x, baseWallH * 0.5, ws.z);
      wallMesh.receiveShadow = true;
      wallMesh.castShadow = true;
      group.add(wallMesh);
    }

    const buildIndoorBanner = (xPos: number, teamColor: number) => {
      const bannerMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: teamColor,
          emissive: teamColor,
          emissiveIntensity: 0.28,
          roughness: 0.45,
          metalness: 0.2,
        })
      );
      const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.65, 10)), bannerMat);
      bar.position.set(xPos, 2.35, 0);
      group.add(bar);
    };
    buildIndoorBanner(-innerW * 0.5 - 0.15, 0x0ea5e9);
    buildIndoorBanner(innerW * 0.5 + 0.15, 0xef4444);

    const trussMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x263140, roughness: 0.55, metalness: 0.65 })
    );
    const roof = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(fieldW, fieldD)), trussMat);
    roof.rotation.x = Math.PI * 0.5;
    roof.position.y = 7.5;
    group.add(roof);

    const lampMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
    for (let lx = -20; lx <= 20; lx += 10) {
      const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.5, fieldD)), trussMat);
      beam.position.set(lx, 7.1, 0);
      group.add(beam);

      for (const lz of [-8, 8]) {
        const lamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.14, 0.6)), lampMat);
        lamp.position.set(lx, 6.82, lz);
        group.add(lamp);
      }
    }
  } else {
    // --- AUTHENTIC WILDERNESS PERIMETER: GRASSY EARTH BERMS + SPLIT-RAIL TIMBER FENCE + CAMP BANNERS ---
    const bermMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: arena.theme.surfaceType === 'turf' ? 0x3b582c : 0x3e4b2c,
        bumpMap: floorBump,
        bumpScale: 0.05,
        roughness: 0.96,
        metalness: 0.02,
      })
    );

    // 4 contoured low earthen embankments just outside inner playable bounds
    const bermLongGeo = trackGeo(new THREE.CylinderGeometry(0.7, 1.8, fieldW + 2.4, 6));
    bermLongGeo.rotateZ(Math.PI * 0.5);
    bermLongGeo.scale(1, 0.55, 1.05);
    for (const sz of [-1, 1]) {
      const berm = new THREE.Mesh(bermLongGeo, bermMat);
      berm.position.set(0, 0.18, sz * (innerD * 0.5 + wallT * 0.72));
      berm.receiveShadow = true;
      group.add(berm);
    }

    const bermShortGeo = trackGeo(new THREE.CylinderGeometry(0.7, 1.8, fieldD + 1.8, 6));
    bermShortGeo.rotateX(Math.PI * 0.5);
    bermShortGeo.scale(1.05, 0.55, 1);
    for (const sx of [-1, 1]) {
      const berm = new THREE.Mesh(bermShortGeo, bermMat);
      berm.position.set(sx * (innerW * 0.5 + wallT * 0.72), 0.18, 0);
      berm.receiveShadow = true;
      group.add(berm);
    }

    // Rustic Split-Rail Timber Perimeter Fence aligned cleanly to innerW x innerD boundary
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.115, 1.48, 7));
    const railXGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.072, 3.65, 6));
    railXGeo.rotateZ(Math.PI * 0.5);
    const railZGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.072, 3.65, 6));
    railZGeo.rotateX(Math.PI * 0.5);

    const postPositions: Array<[number, number]> = [];
    const nxPosts = 15;
    for (let i = 0; i <= nxPosts; i++) {
      const px = -innerW * 0.5 + (i / nxPosts) * innerW;
      postPositions.push([px, -innerD * 0.5 - 0.16]);
      postPositions.push([px, innerD * 0.5 + 0.16]);
    }
    const nzPosts = 9;
    for (let i = 1; i < nzPosts; i++) {
      const pz = -innerD * 0.5 + (i / nzPosts) * innerD;
      postPositions.push([-innerW * 0.5 - 0.16, pz]);
      postPositions.push([innerW * 0.5 + 0.16, pz]);
    }

    const postInst = new THREE.InstancedMesh(postGeo, barkMat, postPositions.length);
    postInst.castShadow = true;
    postInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < postPositions.length; i++) {
      const [px, pz] = postPositions[i];
      dummy.position.set(px, 0.68, pz);
      dummy.rotation.set((rand() - 0.5) * 0.06, rand() * Math.PI * 2, (rand() - 0.5) * 0.06);
      dummy.scale.set(1, 0.94 + rand() * 0.12, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);
    }
    postInst.instanceMatrix.needsUpdate = true;
    postInst.computeBoundingSphere();
    group.add(postInst);

    // Horizontal timber rails (2 tiers high)
    const railXCount = nxPosts * 2 * 2;
    const railXInst = new THREE.InstancedMesh(railXGeo, barkMat, railXCount);
    railXInst.castShadow = true;
    railXInst.receiveShadow = true;
    let rxIdx = 0;
    const stepX = innerW / nxPosts;
    for (let i = 0; i < nxPosts; i++) {
      const cx = -innerW * 0.5 + (i + 0.5) * stepX;
      for (const sz of [-innerD * 0.5 - 0.16, innerD * 0.5 + 0.16]) {
        for (const ry of [0.58, 1.12]) {
          dummy.position.set(cx, ry, sz);
          dummy.rotation.set(0, 0, (rand() - 0.5) * 0.025);
          dummy.scale.set(stepX / 3.55, 1, 1);
          dummy.updateMatrix();
          railXInst.setMatrixAt(rxIdx++, dummy.matrix);
        }
      }
    }
    railXInst.instanceMatrix.needsUpdate = true;
    railXInst.computeBoundingSphere();
    group.add(railXInst);

    const railZCount = nzPosts * 2 * 2;
    const railZInst = new THREE.InstancedMesh(railZGeo, barkMat, railZCount);
    railZInst.castShadow = true;
    railZInst.receiveShadow = true;
    let rzIdx = 0;
    const stepZ = innerD / nzPosts;
    for (let i = 0; i < nzPosts; i++) {
      const cz = -innerD * 0.5 + (i + 0.5) * stepZ;
      for (const sx of [-innerW * 0.5 - 0.16, innerW * 0.5 + 0.16]) {
        for (const ry of [0.58, 1.12]) {
          dummy.position.set(sx, ry, cz);
          dummy.rotation.set((rand() - 0.5) * 0.025, 0, 0);
          dummy.scale.set(1, 1, stepZ / 3.55);
          dummy.updateMatrix();
          railZInst.setMatrixAt(rzIdx++, dummy.matrix);
        }
      }
    }
    railZInst.instanceMatrix.needsUpdate = true;
    railZInst.computeBoundingSphere();
    group.add(railZInst);

    // Tall Perimeter Paintball Safety Netting Fence (authentic outdoor paintball park mesh!)
    const netTexX = trackTex(createNettingTexture(anisotropy));
    netTexX.repeat.set(Math.round(innerW * 0.45), 3);
    const netMatX = trackMat(
      new THREE.MeshBasicMaterial({
        map: netTexX,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const netTexZ = trackTex(createNettingTexture(anisotropy));
    netTexZ.repeat.set(Math.round(innerD * 0.45), 3);
    const netMatZ = trackMat(
      new THREE.MeshBasicMaterial({
        map: netTexZ,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const netHeight = 4.6;
    const netPostGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.068, netHeight + 0.3, 6));
    const netPostMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2a2926, roughness: 0.88, metalness: 0.3 })
    );

    const netNorth = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(innerW, netHeight)), netMatX);
    netNorth.position.set(0, netHeight * 0.5, -innerD * 0.5 - 0.16);
    group.add(netNorth);

    const netSouth = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(innerW, netHeight)), netMatX);
    netSouth.position.set(0, netHeight * 0.5, innerD * 0.5 + 0.16);
    group.add(netSouth);

    const netWest = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(innerD, netHeight)), netMatZ);
    netWest.rotation.y = Math.PI * 0.5;
    netWest.position.set(-innerW * 0.5 - 0.16, netHeight * 0.5, 0);
    group.add(netWest);

    const netEast = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(innerD, netHeight)), netMatZ);
    netEast.rotation.y = Math.PI * 0.5;
    netEast.position.set(innerW * 0.5 + 0.16, netHeight * 0.5, 0);
    group.add(netEast);

    const tallPostPositions: Array<[number, number]> = [];
    for (let i = 0; i <= 10; i++) {
      const px = -innerW * 0.5 + (i / 10) * innerW;
      tallPostPositions.push([px, -innerD * 0.5 - 0.18]);
      tallPostPositions.push([px, innerD * 0.5 + 0.18]);
    }
    for (let i = 1; i < 6; i++) {
      const pz = -innerD * 0.5 + (i / 6) * innerD;
      tallPostPositions.push([-innerW * 0.5 - 0.18, pz]);
      tallPostPositions.push([innerW * 0.5 + 0.18, pz]);
    }
    const tallPostInst = new THREE.InstancedMesh(netPostGeo, netPostMat, tallPostPositions.length);
    tallPostInst.castShadow = true;
    for (let i = 0; i < tallPostPositions.length; i++) {
      const [px, pz] = tallPostPositions[i];
      dummy.position.set(px, netHeight * 0.5, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tallPostInst.setMatrixAt(i, dummy.matrix);
    }
    tallPostInst.instanceMatrix.needsUpdate = true;
    tallPostInst.computeBoundingSphere();
    group.add(tallPostInst);

    // Volumetric Golden Sunbeams (God-Rays) slanting diagonally through the upper-left forest canopy!
    const sunbeamTex = trackTex(createSunbeamTexture());
    const sunbeamMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: sunbeamTex,
        color: isSunset ? 0xffcb82 : 0xffe8b5,
        transparent: true,
        opacity: isSunset ? 0.16 : 0.13,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      })
    );
    const beamGeo = trackGeo(new THREE.PlaneGeometry(8.5, 24));
    const beamSpecs: Array<[number, number, number, number]> = [
      [-14, 9.5, -10, 0.24],
      [-2, 10.2, -11, 0.08],
      [11, 9.8, -10, -0.14],
    ];
    for (const [bx, by, bz, ry] of beamSpecs) {
      const shaft = new THREE.Mesh(beamGeo, sunbeamMat);
      shaft.position.set(bx, by, bz);
      shaft.rotation.set(0.28, ry, -0.44);
      group.add(shaft);
    }

    // Rustic Timber Base Flagpoles + Cloth Team Banners at Blue (-X) and Red (+X) camps
    const buildCampBanner = (xPos: number, teamHex: number) => {
      const bannerClothMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: teamHex,
          roughness: 0.85,
          metalness: 0.02,
          side: THREE.DoubleSide,
        })
      );
      const poleG = trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 3.8, 7));
      for (const pz of [-3.4, 3.4]) {
        const pMesh = new THREE.Mesh(poleG, barkMat);
        pMesh.position.set(xPos, 1.9, pz);
        pMesh.castShadow = true;
        group.add(pMesh);
      }
      const crossBeam = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 7.2, 7)),
        barkMat
      );
      crossBeam.rotation.x = Math.PI * 0.5;
      crossBeam.position.set(xPos, 3.5, 0);
      crossBeam.castShadow = true;
      group.add(crossBeam);

      const cloth = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(6.4, 1.05, 8, 2)),
        bannerClothMat
      );
      cloth.rotation.y = xPos < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      cloth.position.set(xPos + (xPos < 0 ? 0.08 : -0.08), 2.9, 0);
      cloth.castShadow = true;
      group.add(cloth);
    };
    buildCampBanner(-innerW * 0.5 - 0.55, 0x0284c7);
    buildCampBanner(innerW * 0.5 + 0.55, 0xdc2626);

    // --- MULTI-SPECIES INSTANCED FOREST (CONIFER PINES + BROADLEAF OAKS/BEECHES) ---
    const pinePositions: Array<{ x: number; y: number; z: number; scale: number; rot: number; tint: number }> = [];
    const oakPositions: Array<{ x: number; y: number; z: number; scale: number; rot: number; tint: number }> = [];

    const trySampleForestPos = (minEdge: number, maxEdge: number): [number, number] | null => {
      for (let attempt = 0; attempt < 10; attempt++) {
        const ang = rand() * Math.PI * 2;
        const distPad = minEdge + Math.pow(rand(), 0.72) * (maxEdge - minEdge);
        const rx = fieldW * 0.5 + distPad;
        const rz = fieldD * 0.5 + distPad * 0.92;
        const tx = Math.cos(ang) * rx + (rand() - 0.5) * 9;
        const tz = Math.sin(ang) * rz + (rand() - 0.5) * 9;
        // Keep strictly outside playable arena clearing + small breathing margin
        if (Math.abs(tx) < fieldW * 0.5 + 1.4 && Math.abs(tz) < fieldD * 0.5 + 1.4) continue;
        if (Math.abs(tx) > 122 || Math.abs(tz) > 122) continue;
        return [tx, tz];
      }
      return null;
    };

    const pinePalette = isSunset
      ? [0x1f3a24, 0x2a4829, 0x344c26, 0x243f2c]
      : [0x1d4226, 0x254f2c, 0x2e5a2e, 0x1a3822, 0x355c31];
    const oakPalette = isSunset
      ? [0x586b2c, 0x76642b, 0x425b29, 0x895c2d]
      : arena.id === 'woodland_fort'
        ? [0x3c622c, 0x4b7232, 0x5d7c34, 0x325228]
        : [0x3b6c30, 0x4c7e36, 0x5c8c3a, 0x2f5a2b];

    // Dense inner tree ring framing the clearing + expansive valley hillside forest (optimized count, no shadow-map waste)
    for (let i = 0; i < 76; i++) {
      const pos = trySampleForestPos(i < 34 ? 1.8 : 8.5, i < 34 ? 14 : 64);
      if (!pos) continue;
      const [tx, tz] = pos;
      pinePositions.push({
        x: tx,
        y: getValleyHeight(tx, tz) - 0.2,
        z: tz,
        scale: 0.85 + rand() * 0.78,
        rot: rand() * Math.PI * 2,
        tint: pinePalette[Math.floor(rand() * pinePalette.length)],
      });
    }

    for (let i = 0; i < 28; i++) {
      const pos = trySampleForestPos(i < 14 ? 2.4 : 10, i < 14 ? 16 : 56);
      if (!pos) continue;
      const [tx, tz] = pos;
      oakPositions.push({
        x: tx,
        y: getValleyHeight(tx, tz) - 0.2,
        z: tz,
        scale: 0.85 + rand() * 0.65,
        rot: rand() * Math.PI * 2,
        tint: oakPalette[Math.floor(rand() * oakPalette.length)],
      });
    }

    // Build instanced Conifer Pines (bark trunk + 3 lush tapered pine bough cones)
    const pineTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.34, 4.6, 6));
    const pineTierGeos = [
      trackGeo(new THREE.ConeGeometry(2.6, 4.6, 6)),
      trackGeo(new THREE.ConeGeometry(1.95, 4.0, 6)),
      trackGeo(new THREE.ConeGeometry(1.25, 3.2, 6)),
    ];
    const pineTierHeights = [4.1, 6.7, 9.0];

    const pineFoliageMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.91,
        metalness: 0.02,
      })
    );

    const pCount = pinePositions.length;
    if (pCount > 0) {
      const pineTrunkInst = new THREE.InstancedMesh(pineTrunkGeo, barkMat, pCount);
      const pineTierInsts = pineTierGeos.map(
        (g) => new THREE.InstancedMesh(g, pineFoliageMat, pCount)
      );

      const tmpC = new THREE.Color();
      for (let i = 0; i < pCount; i++) {
        const t = pinePositions[i];
        dummy.position.set(t.x, t.y + 2.3 * t.scale, t.z);
        dummy.rotation.set(0, t.rot, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        pineTrunkInst.setMatrixAt(i, dummy.matrix);

        tmpC.setHex(t.tint);
        for (let k = 0; k < pineTierInsts.length; k++) {
          dummy.position.set(t.x, t.y + pineTierHeights[k] * t.scale, t.z);
          dummy.rotation.set(0, t.rot + k * 0.52, 0);
          dummy.scale.setScalar(t.scale);
          dummy.updateMatrix();
          pineTierInsts[k].setMatrixAt(i, dummy.matrix);
          const litC = tmpC.clone().multiplyScalar(0.88 + k * 0.1);
          pineTierInsts[k].setColorAt(i, litC);
        }
      }

      pineTrunkInst.instanceMatrix.needsUpdate = true;
      pineTrunkInst.computeBoundingSphere();
      group.add(pineTrunkInst);

      for (const im of pineTierInsts) {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        group.add(im);
      }
    }

    // Build instanced Broadleaf Oak & Beech Trees (sturdy trunk + 2-lobe organic leafy crown)
    const oakTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.44, 4.2, 6));
    const oakCrownGeo = trackGeo(new THREE.DodecahedronGeometry(2.5, 0));
    const oakFoliageMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.9,
        metalness: 0.02,
      })
    );

    const oCount = oakPositions.length;
    if (oCount > 0) {
      const oakTrunkInst = new THREE.InstancedMesh(oakTrunkGeo, barkMat, oCount);
      const oakLobeInst = new THREE.InstancedMesh(oakCrownGeo, oakFoliageMat, oCount * 2);

      const lobeOffsets: Array<[number, number, number, number]> = [
        [0, 5.8, 0, 1.1],
        [-1.15, 5.05, 0.65, 0.84],
      ];

      const tmpC = new THREE.Color();
      let lobeIdx = 0;
      for (let i = 0; i < oCount; i++) {
        const o = oakPositions[i];
        dummy.position.set(o.x, o.y + 2.1 * o.scale, o.z);
        dummy.rotation.set(0, o.rot, 0);
        dummy.scale.setScalar(o.scale);
        dummy.updateMatrix();
        oakTrunkInst.setMatrixAt(i, dummy.matrix);

        const cosR = Math.cos(o.rot);
        const sinR = Math.sin(o.rot);
        tmpC.setHex(o.tint);

        for (let l = 0; l < 2; l++) {
          const [ox, oy, oz, sc] = lobeOffsets[l];
          const wx = o.x + (ox * cosR - oz * sinR) * o.scale;
          const wz = o.z + (ox * sinR + oz * cosR) * o.scale;
          dummy.position.set(wx, o.y + oy * o.scale, wz);
          dummy.rotation.set(l * 0.4, o.rot + l * 1.1, 0);
          dummy.scale.set(o.scale * sc * 1.15, o.scale * sc * 0.86, o.scale * sc);
          dummy.updateMatrix();
          oakLobeInst.setMatrixAt(lobeIdx, dummy.matrix);
          oakLobeInst.setColorAt(lobeIdx, tmpC.clone().multiplyScalar(0.94 + l * 0.08));
          lobeIdx++;
        }
      }

      oakTrunkInst.instanceMatrix.needsUpdate = true;
      oakTrunkInst.computeBoundingSphere();
      group.add(oakTrunkInst);

      oakLobeInst.instanceMatrix.needsUpdate = true;
      if (oakLobeInst.instanceColor) oakLobeInst.instanceColor.needsUpdate = true;
      oakLobeInst.computeBoundingSphere();
      group.add(oakLobeInst);
    }

    // --- INSTANCED WILD GRASS TUFTS & FOREST FERNS (lightweight crossed alpha-cutout cards) ---
    const grassTex = trackTex(createGrassBladeTexture(anisotropy));
    const grassMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: grassTex,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
        roughness: 0.92,
        metalness: 0.0,
      })
    );
    const grassCardGeo = trackGeo(new THREE.PlaneGeometry(0.95, 0.65));
    grassCardGeo.translate(0, 0.32, 0);

    const grassSpots: Array<{ x: number; y: number; z: number; scale: number; rot: number; tint: number }> = [];
    const grassPalette = isSunset
      ? [0x829448, 0x6c803b, 0x998e46, 0x5c7236]
      : [0x7aa246, 0x628c3a, 0x8bb452, 0x537a32];

    for (const b of arena.bunkers) {
      const bx = toWorldX(b.x);
      const bz = toWorldZ(b.y);
      const br = Math.max(b.w, b.h) * WORLD_SCALE * 0.54;
      for (let g = 0; g < 2; g++) {
        const a = rand() * Math.PI * 2;
        const d = br + 0.15 + rand() * 0.65;
        const gx = bx + Math.cos(a) * d;
        const gz = bz + Math.sin(a) * d;
        if (Math.abs(gx) > innerW * 0.5 - 0.4 || Math.abs(gz) > innerD * 0.5 - 0.4) continue;
        grassSpots.push({
          x: gx,
          y: 0,
          z: gz,
          scale: 0.7 + rand() * 0.45,
          rot: rand() * Math.PI,
          tint: grassPalette[Math.floor(rand() * grassPalette.length)],
        });
      }
    }

    for (let i = 0; i < 88; i++) {
      let gx: number;
      let gz: number;
      if (i < 48) {
        const side = i % 4;
        if (side < 2) {
          gx = (rand() - 0.5) * innerW;
          gz = (side === 0 ? -1 : 1) * (innerD * 0.5 - 1.2 + rand() * 3.0);
        } else {
          gx = (side === 2 ? -1 : 1) * (innerW * 0.5 - 1.2 + rand() * 3.0);
          gz = (rand() - 0.5) * innerD;
        }
      } else {
        gx = (rand() - 0.5) * (innerW - startW * 2.2);
        gz = (rand() - 0.5) * (innerD - 1.5);
      }
      grassSpots.push({
        x: gx,
        y: getValleyHeight(gx, gz),
        z: gz,
        scale: 0.6 + rand() * 0.55,
        rot: rand() * Math.PI,
        tint: grassPalette[Math.floor(rand() * grassPalette.length)],
      });
    }

    const totalGrassCards = grassSpots.length * 2;
    if (totalGrassCards > 0) {
      const grassInst = new THREE.InstancedMesh(grassCardGeo, grassMat, totalGrassCards);
      const tmpC = new THREE.Color();
      let gIdx = 0;
      for (const gs of grassSpots) {
        tmpC.setHex(gs.tint);
        for (let k = 0; k < 2; k++) {
          dummy.position.set(gs.x, gs.y - 0.02, gs.z);
          dummy.rotation.set(0, gs.rot + k * 1.25, 0);
          dummy.scale.set(gs.scale, gs.scale * (0.85 + k * 0.12), gs.scale);
          dummy.updateMatrix();
          grassInst.setMatrixAt(gIdx, dummy.matrix);
          grassInst.setColorAt(gIdx, tmpC);
          gIdx++;
        }
      }
      grassInst.instanceMatrix.needsUpdate = true;
      if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
      grassInst.computeBoundingSphere();
      group.add(grassInst);
    }

    // --- INSTANCED WOODLAND EVERGREEN SHRUBS & PERIMETER MOSSY STONES (no shadow-pass cost) ---
    const shrubGeo = trackGeo(new THREE.DodecahedronGeometry(0.88, 0));
    const shrubMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.94,
        metalness: 0.02,
      })
    );
    const shrubCount = 44;
    const shrubInst = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubCount);
    const tmpC = new THREE.Color();
    for (let i = 0; i < shrubCount; i++) {
      const side = i % 4;
      let sx: number;
      let sz: number;
      if (side < 2) {
        sx = (rand() - 0.5) * (fieldW + 10);
        sz = (side === 0 ? -1 : 1) * (innerD * 0.5 + 1.3 + rand() * 7.5);
      } else {
        sx = (side === 2 ? -1 : 1) * (innerW * 0.5 + 1.3 + rand() * 7.5);
        sz = (rand() - 0.5) * (fieldD + 10);
      }
      const sc = 0.72 + rand() * 0.9;
      dummy.position.set(sx, getValleyHeight(sx, sz) + 0.32 * sc, sz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(sc * 1.25, sc * 0.72, sc * 1.15);
      dummy.updateMatrix();
      shrubInst.setMatrixAt(i, dummy.matrix);
      tmpC.setHex(pinePalette[Math.floor(rand() * pinePalette.length)]).multiplyScalar(1.18);
      shrubInst.setColorAt(i, tmpC);
    }
    shrubInst.instanceMatrix.needsUpdate = true;
    if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
    shrubInst.computeBoundingSphere();
    group.add(shrubInst);

    // Scattered mossy field pebbles & perimeter boulders
    const stoneGeo = trackGeo(new THREE.DodecahedronGeometry(0.42, 0));
    const stoneCount = 36;
    const stoneInst = new THREE.InstancedMesh(stoneGeo, mossyRockMat, stoneCount);
    for (let i = 0; i < stoneCount; i++) {
      let rx: number;
      let rz: number;
      let sc: number;
      if (i < 42) {
        // Larger perimeter outcrop boulders along earthen embankments
        const side = i % 4;
        if (side < 2) {
          rx = (rand() - 0.5) * (fieldW + 4);
          rz = (side === 0 ? -1 : 1) * (innerD * 0.5 + 0.9 + rand() * 2.8);
        } else {
          rx = (side === 2 ? -1 : 1) * (innerW * 0.5 + 0.9 + rand() * 2.8);
          rz = (rand() - 0.5) * (fieldD + 4);
        }
        sc = 1.2 + rand() * 1.65;
      } else {
        // Smaller field stones near clearing edges
        rx = (rand() - 0.5) * (innerW - 2);
        rz = (rand() - 0.5) * (innerD - 2);
        sc = 0.32 + rand() * 0.42;
      }
      const ry = getValleyHeight(rx, rz);
      dummy.position.set(rx, ry + sc * 0.16, rz);
      dummy.rotation.set(rand() * 0.7, rand() * Math.PI * 2, rand() * 0.7);
      dummy.scale.set(sc * (0.9 + rand() * 0.45), sc * 0.68, sc * (0.85 + rand() * 0.4));
      dummy.updateMatrix();
      stoneInst.setMatrixAt(i, dummy.matrix);
    }
    stoneInst.instanceMatrix.needsUpdate = true;
    stoneInst.computeBoundingSphere();
    group.add(stoneInst);
  }

  // 5. Multi-Part PBR 3D Obstacles: Mossy Granite Boulders, Felled Pine Logs, Wooden Pallets, Rusty Barrels, Concrete & Inflatable Bunkers
  const crateTex = trackTex(createWoodCrateTexture(anisotropy));
  const crateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: crateTex,
      roughness: 0.86,
      metalness: 0.04,
    })
  );
  const crateIronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.48,
      metalness: 0.72,
    })
  );

  const barrelRustTex = trackTex(createRustyBarrelTexture(anisotropy, 'rust'));
  const barrelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: barrelRustTex,
      roughness: 0.72,
      metalness: 0.48,
    })
  );
  const barrelBlueTex = trackTex(createRustyBarrelTexture(anisotropy, 'blue'));
  const barrelBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: barrelBlueTex,
      roughness: 0.66,
      metalness: 0.52,
    })
  );
  const barrelRimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b2a22,
      roughness: 0.58,
      metalness: 0.66,
    })
  );
  const barrelBlueRimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b3e54,
      roughness: 0.58,
      metalness: 0.64,
    })
  );

  const concreteTex = trackTex(createConcreteBlockTexture(anisotropy));
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.92,
      metalness: 0.04,
    })
  );

  const mossAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b7034,
      roughness: 0.96,
      metalness: 0.0,
    })
  );

  const vinylTexDefault = trackTex(
    createVinylBunkerTexture(arena.theme.bunkerFill, arena.theme.bunkerAccent, anisotropy)
  );
  const vinylMatDefault = trackMat(
    new THREE.MeshStandardMaterial({
      map: vinylTexDefault,
      roughness: 0.46,
      metalness: 0.06,
    })
  );

  const vinylAccentCache = new Map<string, THREE.MeshStandardMaterial>();
  const getVinylMat = (accent?: string) => {
    if (!accent || accent === arena.theme.bunkerAccent) return vinylMatDefault;
    let m = vinylAccentCache.get(accent);
    if (!m) {
      const tex = trackTex(createVinylBunkerTexture(arena.theme.bunkerFill, accent, anisotropy));
      m = trackMat(
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.46,
          metalness: 0.06,
        })
      );
      vinylAccentCache.set(accent, m);
    }
    return m;
  };

  const strapMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.1 })
  );

  const logMaterials: THREE.Material[] = [barkMat, logEndMat, logEndMat];

  for (const b of arena.bunkers) {
    const wx = toWorldX(b.x);
    const wz = toWorldZ(b.y);
    const bw = b.w * WORLD_SCALE;
    const bd = b.h * WORLD_SCALE;
    const bh = getBunker3DHeight(b);
    const rotY = -(b.rotation ?? 0);

    const bGroup = new THREE.Group();
    bGroup.position.set(wx, 0, wz);
    bGroup.rotation.y = rotY;

    if (b.kind === 'rock') {
      // Natural Multi-Lobe Mossy Granite Boulder Cluster matching circular collision radius bw * 0.5
      const r = bw * 0.5;
      const mainGeo = trackGeo(new THREE.DodecahedronGeometry(r * 0.96, 1));
      const mainBoulder = new THREE.Mesh(mainGeo, mossyRockMat);
      mainBoulder.scale.set(1.02, (bh * 0.62) / Math.max(0.4, r), 0.94);
      mainBoulder.position.set(0, bh * 0.46, 0);
      mainBoulder.rotation.set(0.18, rand() * Math.PI, 0.12);
      mainBoulder.castShadow = true;
      mainBoulder.receiveShadow = true;
      bGroup.add(mainBoulder);

      // Leaning secondary rock shoulder & mossy cap for authentic woodland geology
      const subGeo = trackGeo(new THREE.DodecahedronGeometry(r * 0.54, 1));
      const sub1 = new THREE.Mesh(subGeo, mossyRockMat);
      sub1.scale.set(1.1, 0.78, 0.95);
      sub1.position.set(r * 0.46, bh * 0.28, r * 0.26);
      sub1.rotation.set(0.35, 1.1, -0.2);
      sub1.castShadow = true;
      sub1.receiveShadow = true;
      bGroup.add(sub1);

      const sub2 = new THREE.Mesh(subGeo, mossyRockMat);
      sub2.scale.set(0.9, 0.64, 1.05);
      sub2.position.set(-r * 0.44, bh * 0.22, -r * 0.3);
      sub2.rotation.set(-0.22, 2.4, 0.3);
      sub2.castShadow = true;
      sub2.receiveShadow = true;
      bGroup.add(sub2);

      // Soft forest moss patch clinging to upper ridge
      const mossCap = new THREE.Mesh(
        trackGeo(new THREE.DodecahedronGeometry(r * 0.48, 1)),
        mossAccentMat
      );
      mossCap.scale.set(1.15, 0.24, 0.95);
      mossCap.position.set(-0.08, bh * 0.89, 0.05);
      mossCap.receiveShadow = true;
      bGroup.add(mossCap);
    } else if (b.kind === 'log') {
      // Stacked Felled Pine Timber Log Barricade oriented cleanly along the longer of bw / bd
      const alongX = bw >= bd;
      const logLen = alongX ? bw : bd;
      const crossSpan = alongX ? bd : bw;
      const logR = Math.max(0.24, Math.min(0.42, crossSpan * 0.32));

      const logGeo = trackGeo(new THREE.CylinderGeometry(logR * 0.94, logR, logLen, 12));
      if (alongX) {
        logGeo.rotateZ(Math.PI * 0.5);
      } else {
        logGeo.rotateX(Math.PI * 0.5);
      }

      // 3-log stacked woodland fortification (2 base logs + 1 top ridge log)
      const offsets: Array<[number, number]> = [
        [-logR * 0.85, logR * 0.88],
        [logR * 0.85, logR * 0.88],
        [0, Math.min(bh - logR * 0.82, logR * 2.38)],
      ];
      for (const [lat, ly] of offsets) {
        const logMesh = new THREE.Mesh(logGeo, logMaterials);
        if (alongX) {
          logMesh.position.set(0, ly, lat);
        } else {
          logMesh.position.set(lat, ly, 0);
        }
        logMesh.castShadow = true;
        logMesh.receiveShadow = true;
        bGroup.add(logMesh);
      }

      // Driven vertical wooden bracing stakes anchoring the felled logs
      const stakeH = bh * 0.92;
      const stakeGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.075, stakeH, 6));
      for (const endSign of [-0.36, 0.36]) {
        for (const sideSign of [-1, 1]) {
          const stake = new THREE.Mesh(stakeGeo, barkMat);
          const posAlong = endSign * logLen;
          const posCross = sideSign * (logR * 1.85);
          if (alongX) {
            stake.position.set(posAlong, stakeH * 0.5, posCross);
          } else {
            stake.position.set(posCross, stakeH * 0.5, posAlong);
          }
          stake.castShadow = true;
          stake.receiveShadow = true;
          bGroup.add(stake);
        }
      }
    } else if (b.kind === 'crate') {
      // GPU-Instanced Open-Slatted Weathered Wooden Shipping Pallets (1 single draw call per pallet bunker!)
      const palletPieces: Array<{ pos: [number, number, number]; scale: [number, number, number]; rotY?: number }> = [];
      if (b.tall) {
        const layers = 4;
        const layerH = bh / layers;
        for (let l = 0; l < layers; l++) {
          const baseY = l * layerH;
          const jRot = (rand() - 0.5) * 0.04;
          for (const sx of [-bw * 0.42, 0, bw * 0.42]) {
            palletPieces.push({
              pos: [sx, baseY + layerH * 0.34, 0],
              scale: [0.11, layerH * 0.62, bd * 0.94],
              rotY: jRot,
            });
          }
          for (let s = 0; s < 3; s++) {
            const sz = -bd * 0.36 + (s / 2) * (bd * 0.72);
            palletPieces.push({
              pos: [0, baseY + layerH * 0.78, sz],
              scale: [bw, 0.06, bd * 0.24],
              rotY: jRot,
            });
          }
        }
      } else {
        const alongX = bw >= bd;
        const span = alongX ? bw : bd;
        const depth = Math.max(0.32, alongX ? bd : bw);
        const slatCount = 5;
        const slatH = (bh / slatCount) * 0.72;
        const rOff = alongX ? 0 : Math.PI * 0.5;
        const cosR = Math.cos(rOff);
        const sinR = Math.sin(rOff);
        const pushLocal = (lx: number, ly: number, lz: number, sx: number, sy: number, sz: number) => {
          palletPieces.push({
            pos: [lx * cosR + lz * sinR, ly, -lx * sinR + lz * cosR],
            scale: [sx, sy, sz],
            rotY: rOff,
          });
        };
        for (const sx of [-span * 0.42, 0, span * 0.42]) {
          pushLocal(sx, bh * 0.5, 0, 0.11, bh, Math.min(0.18, depth * 0.5));
        }
        for (let s = 0; s < slatCount; s++) {
          const sy = (s + 0.5) * (bh / slatCount);
          for (const faceZ of [-depth * 0.28, depth * 0.28]) {
            pushLocal(0, sy, faceZ, span, slatH, 0.045);
          }
        }
      }

      const unitBoxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
      const pInst = new THREE.InstancedMesh(unitBoxGeo, crateMat, palletPieces.length);
      pInst.castShadow = true;
      pInst.receiveShadow = true;
      const pDummy = new THREE.Object3D();
      for (let i = 0; i < palletPieces.length; i++) {
        const pc = palletPieces[i];
        pDummy.position.set(pc.pos[0], pc.pos[1], pc.pos[2]);
        pDummy.rotation.set(0, pc.rotY ?? 0, 0);
        pDummy.scale.set(pc.scale[0], pc.scale[1], pc.scale[2]);
        pDummy.updateMatrix();
        pInst.setMatrixAt(i, pDummy.matrix);
      }
      pInst.instanceMatrix.needsUpdate = true;
      pInst.computeBoundingSphere();
      bGroup.add(pInst);
    } else if (b.kind === 'barrel') {
      // Tactical Cluster of Weathered Rusty Brown & Faded Slate-Blue 55-Gallon Oil Drums (lightweight shadow pass)
      const clusterR = bw * 0.5;
      const drumR = Math.min(0.46, clusterR * 0.52);
      const drumOffsets: Array<[number, number, number, boolean]> = [
        [-drumR * 0.9, -drumR * 0.45, 1.0, false],
        [drumR * 0.9, -drumR * 0.4, 0.98, true],
        [0, drumR * 0.85, 1.03, rand() > 0.45],
      ];
      const drumGeo = trackGeo(new THREE.CylinderGeometry(drumR, drumR, bh, 14));
      const hoopGeo = trackGeo(new THREE.TorusGeometry(drumR + 0.015, 0.02, 5, 14));

      for (const [ox, oz, hScale, useBlue] of drumOffsets) {
        const dH = bh * hScale;
        const dMat = useBlue ? barrelBlueMat : barrelMat;
        const rMat = useBlue ? barrelBlueRimMat : barrelRimMat;

        const drum = new THREE.Mesh(drumGeo, dMat);
        drum.scale.y = hScale;
        drum.position.set(ox, dH * 0.5, oz);
        drum.castShadow = true;
        drum.receiveShadow = true;
        bGroup.add(drum);

        for (const hy of [0.32, 0.68]) {
          const hoop = new THREE.Mesh(hoopGeo, rMat);
          hoop.rotation.x = Math.PI * 0.5;
          hoop.position.set(ox, dH * hy, oz);
          bGroup.add(hoop);
        }
      }
    } else if (b.kind === 'concrete') {
      // Heavy Raw Poured Concrete Slab / Fortification Wall (like center-left of screenshot!)
      const mainH = bh * 0.92;
      const wallMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(bw, mainH, bd)),
        concreteMat
      );
      wallMesh.position.y = mainH * 0.5;
      wallMesh.castShadow = true;
      wallMesh.receiveShadow = true;
      bGroup.add(wallMesh);

      const capH = bh * 0.08;
      const capMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(bw * 0.96, capH, bd * 0.92)),
        concreteMat
      );
      capMesh.position.y = mainH + capH * 0.5;
      capMesh.castShadow = true;
      capMesh.receiveShadow = true;
      bGroup.add(capMesh);
    } else if (b.kind === 'circle') {
      // Two-Tone Yellow & Royal-Blue Inflatable "Can" Bunker with rounded pillow dome
      const radius = bw * 0.5;
      const vMat = getVinylMat(b.accentColor);
      const cylH = Math.max(0.85, bh - radius * 0.35);

      const body = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(radius * 0.88, radius, cylH, 18)),
        vMat
      );
      body.position.y = cylH * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      bGroup.add(body);

      const dome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(radius * 0.88, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
        vMat
      );
      dome.scale.y = 0.45;
      dome.position.y = cylH;
      dome.castShadow = true;
      dome.receiveShadow = true;
      bGroup.add(dome);
    } else if (b.kind === 'dorito') {
      // Two-Tone Yellow & Royal-Blue Tapered Inflatable Tournament Pillow / Dorito (matches center-right of screenshot!)
      const vMat = getVinylMat(b.accentColor);
      const r = bw * 0.58;
      const pyramid = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(r * 0.42, r * 0.96, bh * 0.88, 4)),
        vMat
      );
      pyramid.rotation.y = Math.PI * 0.25;
      pyramid.position.y = bh * 0.44;
      pyramid.castShadow = true;
      pyramid.receiveShadow = true;
      bGroup.add(pyramid);

      const pillowCap = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(r * 0.42, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
        vMat
      );
      pillowCap.scale.set(1.0, 0.55, 1.0);
      pillowCap.position.y = bh * 0.86;
      pillowCap.castShadow = true;
      pillowCap.receiveShadow = true;
      bGroup.add(pillowCap);
    } else if (b.kind === 'snake') {
      // Lying Horizontal Yellow & Royal-Blue Inflatable Tube Bunker (matches background tubes in screenshot!)
      const vMat = getVinylMat(b.accentColor);
      const alongX = bw >= bd;
      const len = Math.max(0.9, (alongX ? bw : bd) - 0.55);
      const tubeR = Math.min(0.56, bh * 0.48);

      const tube = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(tubeR, len, 8, 14)),
        vMat
      );
      if (alongX) {
        tube.rotation.z = Math.PI * 0.5;
      } else {
        tube.rotation.x = Math.PI * 0.5;
      }
      tube.position.y = tubeR * 0.92;
      tube.castShadow = true;
      tube.receiveShadow = true;
      bGroup.add(tube);
    } else {
      // Tapered Two-Tone Yellow & Royal-Blue Standing Inflatable Tournament Pillow Bunker (exact screenshot silhouette!)
      const vMat = getVinylMat(b.accentColor);
      const bodyGeo = trackGeo(new THREE.BoxGeometry(bw, bh * 0.86, bd, 2, 4, 2));
      // Taper top vertices inward for authentic inflated pillow taper!
      const pos = bodyGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const py = pos.getY(i);
        const hNorm = (py + bh * 0.43) / (bh * 0.86); // 0 at base -> 1 at top
        const taper = 1 - Math.pow(Math.max(0, hNorm), 1.5) * 0.28;
        pos.setX(i, pos.getX(i) * taper);
        pos.setZ(i, pos.getZ(i) * (0.88 + 0.12 * taper));
      }
      bodyGeo.computeVertexNormals();

      const body = new THREE.Mesh(bodyGeo, vMat);
      body.position.y = bh * 0.43;
      body.castShadow = true;
      body.receiveShadow = true;
      bGroup.add(body);

      const topPillow = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(bd * 0.42, bd * 0.46, bw * 0.72, 12)),
        vMat
      );
      topPillow.rotation.z = Math.PI * 0.5;
      topPillow.position.y = bh * 0.84;
      topPillow.castShadow = true;
      topPillow.receiveShadow = true;
      bGroup.add(topPillow);
    }

    group.add(bGroup);
  }

  return {
    group,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}

