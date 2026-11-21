import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  START_BOX_WIDTH,
  TEAM_PALETTE,
  WALL_THICKNESS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './arenas';
import {
  createArenaFloorTexture,
  createBroadleafClusterTexture,
  createCarbonFiberTexture,
  createConcreteBlockTexture,
  createFabricBumpMap,
  createForestFernTexture,
  createForestFloorBumpMap,
  createGrassBladeTexture,
  createHeadwrapTexture,
  createLogEndTexture,
  createMarkerBodyTexture,
  createMossyRockTexture,
  createNaturalSkyTexture,
  createNettingTexture,
  createOperatorFaceTexture,
  createPaintballArmPadTexture,
  createPaintballJerseyTexture,
  createPaintballPantsTexture,
  createPineBoughTexture,
  createRockBumpMap,
  createRustyBarrelTexture,
  createSunbeamTexture,
  createTerrainDetailTexture,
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
  paintLight: string,
  anisotropy = 8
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

  const markerBodyTex = trackTex(createMarkerBodyTexture(anisotropy));
  const carbonTex = trackTex(createCarbonFiberTexture(anisotropy));
  const armPadSleeveTex = trackTex(createPaintballArmPadTexture(anisotropy));
  const fabricBump = trackTex(createFabricBumpMap(anisotropy));

  const receiverMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: markerBodyTex,
      bumpMap: fabricBump,
      bumpScale: 0.004,
      roughness: 0.42,
      metalness: 0.7,
      envMapIntensity: 1.15,
    })
  );
  const gunMetalDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1d21,
      roughness: 0.38,
      metalness: 0.76,
      envMapIntensity: 1.15,
    })
  );
  const gunMetalSilver = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa4acb8,
      roughness: 0.2,
      metalness: 0.94,
      envMapIntensity: 1.35,
    })
  );
  const accentAnodized = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(paintColor),
      roughness: 0.32,
      metalness: 0.58,
      envMapIntensity: 1.2,
    })
  );
  const polymerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16181b,
      roughness: 0.6,
      metalness: 0.14,
    })
  );
  const carbonTankMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: carbonTex,
      bumpMap: fabricBump,
      bumpScale: 0.007,
      roughness: 0.24,
      metalness: 0.34,
      envMapIntensity: 1.35,
    })
  );
  const armPadSleeveMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: armPadSleeveTex,
      bumpMap: fabricBump,
      bumpScale: 0.012,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const gloveLeatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d2024,
      bumpMap: fabricBump,
      bumpScale: 0.012,
      roughness: 0.76,
      metalness: 0.06,
    })
  );
  const glovePadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111316,
      roughness: 0.48,
      metalness: 0.2,
    })
  );
  const paintBallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      emissive: new THREE.Color(paintColor),
      emissiveIntensity: 0.2,
      roughness: 0.18,
      metalness: 0.1,
    })
  );
  const hopperLidMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe8eff8,
      roughness: 0.14,
      metalness: 0.08,
      envMapIntensity: 1.35,
      transparent: true,
      opacity: 0.42,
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

  const rightForearm = new THREE.Mesh(fpSleeveGeo, armPadSleeveMat);
  rightForearm.position.set(0.095, -0.175, 0.23);
  rightForearm.rotation.set(1.18, 0.0, 0.34);
  root.add(rightForearm);

  // Left support hand gripping vertical foregrip + padded black compression arm sleeve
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

  const leftForearm = new THREE.Mesh(fpSleeveGeo, armPadSleeveMat);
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

interface SculptRing {
  y: number;
  rx: number;
  rz: number;
  cx?: number;
  cz?: number;
  flatFront?: number;
  flatBack?: number;
  foldAmp?: number;
  foldFreq?: number;
  foldPhase?: number;
}

/**
 * Builds an asymmetric anatomically sculpted organic loft BufferGeometry
 * with proper outward normals and UV alignment centered at u = 0.5 on the front (-Z) axis.
 */
function createSculptedLoftGeometry(
  rings: SculptRing[],
  radialSegments = 16,
  capBottom = true,
  capTop = true
): THREE.BufferGeometry {
  const rowCount = rings.length;
  const cols = radialSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < rowCount; i++) {
    const r = rings[i];
    const v = rowCount > 1 ? i / (rowCount - 1) : 0;
    const cx = r.cx ?? 0;
    const cz = r.cz ?? 0;
    const foldAmp = r.foldAmp ?? 0;
    const foldFreq = r.foldFreq ?? 4;
    const foldPhase = r.foldPhase ?? i * 0.9;

    for (let j = 0; j < cols; j++) {
      const u = j / radialSegments;
      const phi = (u - 0.5) * Math.PI * 2; // u=0.5 -> phi=0 -> front (-Z)
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      const crease =
        foldAmp > 0 ? 1 + Math.sin(phi * foldFreq + foldPhase) * foldAmp : 1;

      let localX = sinP * r.rx * crease;
      let localZ = -cosP * r.rz * crease;

      if (r.flatFront && cosP > 0.25) {
        const f = Math.min(1, (cosP - 0.25) / 0.75);
        localZ += f * r.flatFront * r.rz;
      }
      if (r.flatBack && cosP < -0.25) {
        const b = Math.min(1, (-cosP - 0.25) / 0.75);
        localZ -= b * r.flatBack * r.rz;
      }

      positions.push(cx + localX, r.y, cz + localZ);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < rowCount - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      // Outward-facing counter-clockwise winding
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  if (capBottom && rowCount > 0) {
    const r0 = rings[0];
    const centerIdx = positions.length / 3;
    positions.push(r0.cx ?? 0, r0.y, r0.cz ?? 0);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(centerIdx, j, j + 1);
    }
  }

  if (capTop && rowCount > 0) {
    const rn = rings[rowCount - 1];
    const base = (rowCount - 1) * cols;
    const centerIdx = positions.length / 3;
    positions.push(rn.cx ?? 0, rn.y, rn.cz ?? 0);
    uvs.push(0.5, 1);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(centerIdx, base + j + 1, base + j);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const _tmpMat4 = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpPos = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();

function bakeTransform(
  geo: THREE.BufferGeometry,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scl: [number, number, number] = [1, 1, 1]
): THREE.BufferGeometry {
  _tmpPos.set(pos[0], pos[1], pos[2]);
  _tmpEuler.set(rot[0], rot[1], rot[2]);
  _tmpQuat.setFromEuler(_tmpEuler);
  _tmpScale.set(scl[0], scl[1], scl[2]);
  _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
  geo.applyMatrix4(_tmpMat4);
  return geo;
}

/**
 * Safely normalizes and merges an array of static sub-geometries into a single draw call,
 * disposing all intermediate source geometries.
 */
function mergePartGeos(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (const raw of parts) {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    if (!g.getAttribute('uv')) {
      const count = g.getAttribute('position').count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        g.deleteAttribute(key);
      }
    }
    normalized.push(g);
    raw.dispose();
  }
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) {
    return new THREE.BoxGeometry(0.05, 0.05, 0.05);
  }
  return merged;
}

interface PaintballAthleteVariantSpec {
  headwrapHex: string;
  skinHex: string;
  hairHex: string;
  magBodyHex: string;
}

const PAINTBALL_ATHLETE_VARIANTS: PaintballAthleteVariantSpec[] = [
  {
    // Variant 0: Heather-grey knit headwrap & tied bandana, warm tan magfed mags (classic pro athlete look)
    headwrapHex: '#6D737C',
    skinHex: '#DDA682',
    hairHex: '#261C15',
    magBodyHex: '#8A6F56',
  },
  {
    // Variant 1: Charcoal knit headwrap, medium skin tone, dark bronze magfed mags
    headwrapHex: '#484E57',
    skinHex: '#C68C66',
    hairHex: '#1C1714',
    magBodyHex: '#7A634E',
  },
  {
    // Variant 2: Light silver-heather knit headwrap, fair warm skin tone, coyote magfed mags
    headwrapHex: '#7B818B',
    skinHex: '#E5B494',
    hairHex: '#38291E',
    magBodyHex: '#92785E',
  },
  {
    // Variant 3: Slate-graphite knit headwrap, deeper tan skin tone, gunmetal-tan magfed mags
    headwrapHex: '#3A4049',
    skinHex: '#B67B56',
    hairHex: '#181412',
    magBodyHex: '#736050',
  },
];

/**
 * Authentic, anatomically sculpted 1.80m real-world Pro Paintball Athlete grounded at y = 0.
 * Features heather-grey ribbed knit headwrap + tied rear bandana tail, aggressive two-tone
 * thermal paintball mask with clear-tinted panoramic lens showing real human eyes behind it,
 * thick black padded neck protector, sublimated short-sleeve pro paintball jersey,
 * black padded "X" elbow/forearm compression sleeves, lightweight strapped magfed chest rig
 * with exposed team-striped magazines, rear 4-pod speedball harness, athletic jogger
 * paintball pants with sleek sliding knee panels, and low-profile athletic cleats.
 */
export function createCharacterModel(
  team: TeamId,
  weaponId: WeaponId,
  paintColor: string,
  variantIndex = 0,
  anisotropy = 8
): CharacterModelRig {
  const root = new THREE.Group();
  const variant =
    PAINTBALL_ATHLETE_VARIANTS[Math.abs(variantIndex) % PAINTBALL_ATHLETE_VARIANTS.length];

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

  // Distinct team colors: Red Team (Crimson-Red) vs Blue Team (Electric Cyan-Blue)
  const teamAccentHex = team === 'blue' ? '#0EA5E9' : '#E52421';
  const teamEmissiveHex = team === 'blue' ? '#0369A1' : '#7A100E';

  // Procedural HD PBR pro paintball athlete textures
  const jerseyTex = trackTex(createPaintballJerseyTexture(team, variantIndex, anisotropy));
  const pantsTex = trackTex(createPaintballPantsTexture(team, anisotropy));
  const armPadTex = trackTex(createPaintballArmPadTexture(anisotropy));
  const headwrapTex = trackTex(createHeadwrapTexture(variant.headwrapHex, anisotropy));
  const faceTex = trackTex(
    createOperatorFaceTexture(variant.skinHex, variant.hairHex, 'open', '#1a1c20', anisotropy)
  );
  const fabricBump = trackTex(createFabricBumpMap(anisotropy));

  // Soft contact shadow disc directly beneath cleats
  const groundShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x0b1008,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
  );
  const groundShadow = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.44, 18)), groundShadowMat);
  groundShadow.rotation.x = -Math.PI * 0.5;
  groundShadow.position.y = 0.012;
  root.add(groundShadow);

  // Calibrated PBR materials separating matte micro-mesh cloth, neoprene padding, molded polymer mask & clearcoat thermal lens
  const jerseyMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: jerseyTex,
      bumpMap: fabricBump,
      bumpScale: 0.015,
      roughness: 0.85,
      metalness: 0.0,
    })
  );
  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: pantsTex,
      bumpMap: fabricBump,
      bumpScale: 0.017,
      roughness: 0.87,
      metalness: 0.0,
    })
  );
  const armPadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: armPadTex,
      bumpMap: fabricBump,
      bumpScale: 0.014,
      roughness: 0.74,
      metalness: 0.04,
    })
  );
  const headwrapMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: headwrapTex,
      bumpMap: fabricBump,
      bumpScale: 0.018,
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  const neckGaiterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x17191d,
      bumpMap: fabricBump,
      bumpScale: 0.016,
      roughness: 0.84,
      metalness: 0.02,
    })
  );
  const rigBlackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1e23,
      bumpMap: fabricBump,
      bumpScale: 0.014,
      roughness: 0.72,
      metalness: 0.1,
    })
  );
  const maskBlackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16181c,
      roughness: 0.42,
      metalness: 0.16,
      envMapIntensity: 1.15,
    })
  );
  const maskAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(teamAccentHex),
      emissive: new THREE.Color(teamEmissiveHex),
      emissiveIntensity: 0.22,
      roughness: 0.28,
      metalness: 0.16,
      envMapIntensity: 1.25,
    })
  );
  const clearLensMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdceeff,
      roughness: 0.06,
      metalness: 0.2,
      envMapIntensity: 1.6,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const magBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(variant.magBodyHex),
      roughness: 0.56,
      metalness: 0.12,
    })
  );
  const cleatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x181b20,
      bumpMap: fabricBump,
      bumpScale: 0.01,
      roughness: 0.66,
      metalness: 0.08,
    })
  );
  const faceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.62,
      metalness: 0.0,
    })
  );
  const gunMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1e24,
      roughness: 0.36,
      metalness: 0.74,
      envMapIntensity: 1.2,
    })
  );

  // =========================================================================
  // 1. ATHLETIC PRO PAINTBALL JOGGER PANTS, SLIDING KNEE PADS & CLEATS
  // =========================================================================
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.118, 0.91, 0);

    // Athletic tapered jogger thigh (clean silhouette showcasing team side stripes)
    const thighGeo = trackGeo(
      createSculptedLoftGeometry(
        [
          { y: -0.43, rx: 0.07, rz: 0.072, cz: 0.004, foldAmp: 0.045, foldFreq: 5 },
          { y: -0.34, rx: 0.082, rz: 0.084, cz: -0.004, foldAmp: 0.032, foldFreq: 4 },
          { y: -0.22, rx: 0.095, rz: 0.101, cz: -0.008, foldAmp: 0.026, foldFreq: 3 },
          { y: -0.08, rx: 0.106, rz: 0.11, cz: 0.006, foldAmp: 0.018, foldFreq: 3 },
          { y: 0.03, rx: 0.098, rz: 0.104, cz: 0.012 },
          { y: 0.065, rx: 0.055, rz: 0.06, cz: 0.006 },
        ],
        14
      )
    );
    const thighMesh = new THREE.Mesh(thighGeo, pantsMat);
    thighMesh.castShadow = true;
    hip.add(thighMesh);

    // Articulated Knee & Tapered Jogger Lower Leg
    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    // Tapered athletic jogger calf narrowing cleanly into ribbed ankle cuff above cleats
    const calfGeo = trackGeo(
      createSculptedLoftGeometry(
        [
          { y: -0.365, rx: 0.048, rz: 0.052, cz: 0.003, foldAmp: 0.03, foldFreq: 5 }, // Snug jogger ankle cuff
          { y: -0.3, rx: 0.058, rz: 0.064, cz: 0.006, foldAmp: 0.042, foldFreq: 5 },
          { y: -0.19, rx: 0.075, rz: 0.084, cz: 0.015, foldAmp: 0.03, foldFreq: 4 }, // Athletic calf contour
          { y: -0.08, rx: 0.072, rz: 0.078, cz: 0.008, foldAmp: 0.025, foldFreq: 4 },
          { y: 0.015, rx: 0.068, rz: 0.07, cz: 0.0 },
          { y: 0.045, rx: 0.042, rz: 0.046, cz: 0.0 },
        ],
        14
      )
    );
    const calfMesh = new THREE.Mesh(calfGeo, pantsMat);
    knee.add(calfMesh);

    // Sleek built-in padded sliding knee panel (low-profile ergonomic paintball pant padding)
    const kneePadParts: THREE.BufferGeometry[] = [
      bakeTransform(
        new THREE.SphereGeometry(0.058, 12, 10, 0, Math.PI * 2, 0, Math.PI),
        [0, -0.014, -0.052],
        [0, 0, 0],
        [1.04, 1.24, 0.44]
      ),
      bakeTransform(
        new THREE.SphereGeometry(0.05, 10, 8, 0, Math.PI * 2, 0, Math.PI),
        [0, -0.068, -0.054],
        [0, 0, 0],
        [0.92, 0.72, 0.36]
      ),
    ];
    const kneePadMesh = new THREE.Mesh(trackGeo(mergePartGeos(kneePadParts)), rigBlackMat);
    knee.add(kneePadMesh);

    // Low-Profile Athletic Paintball Cleats grounded flat at y = 0
    const foot = new THREE.Group();
    foot.position.set(0, -0.4, 0);
    knee.add(foot);

    const cleatParts: THREE.BufferGeometry[] = [
      // Low athletic ankle collar
      createSculptedLoftGeometry(
        [
          { y: -0.052, rx: 0.052, rz: 0.062, cz: 0.002 },
          { y: 0.008, rx: 0.049, rz: 0.056, cz: 0.004 },
          { y: 0.058, rx: 0.052, rz: 0.057, cz: 0.004 },
        ],
        12
      ),
      // Sleek streamlined athletic cleat upper & rounded toe box extending forward (-Z)
      bakeTransform(
        createSculptedLoftGeometry(
          [
            { y: -0.115, rx: 0.042, rz: 0.032, cz: 0.004 },
            { y: -0.05, rx: 0.053, rz: 0.04, cz: 0.0 },
            { y: 0.03, rx: 0.055, rz: 0.048, cz: -0.006 },
            { y: 0.105, rx: 0.051, rz: 0.046, cz: -0.004 },
          ],
          12
        ),
        [0, -0.048, -0.044],
        [Math.PI * 0.5, 0, 0]
      ),
      // Athletic turf cleat outsole flat on ground
      bakeTransform(new THREE.BoxGeometry(0.106, 0.026, 0.248), [0, -0.077, -0.046]),
    ];
    const cleatMesh = new THREE.Mesh(trackGeo(mergePartGeos(cleatParts)), cleatMat);
    foot.add(cleatMesh);

    // Subtle team-colored heel stabilizer & side stripe on cleats
    const cleatAccent = new THREE.Mesh(
      trackGeo(
        mergePartGeos([
          bakeTransform(new THREE.BoxGeometry(0.11, 0.022, 0.048), [0, -0.056, 0.046]),
          bakeTransform(new THREE.BoxGeometry(0.11, 0.012, 0.11), [0, -0.066, -0.045]),
        ])
      ),
      maskAccentMat
    );
    foot.add(cleatAccent);

    return { hip, knee, foot };
  };

  const leftLegBuilt = buildLeg(-1);
  const rightLegBuilt = buildLeg(1);
  root.add(leftLegBuilt.hip, rightLegBuilt.hip);

  // =========================================================================
  // 2. SUBLIMATED PRO PAINTBALL JERSEY, PADDED NECK GAITER & STRAPPED MAGFED CHEST RIG
  // =========================================================================
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.9, 0);
  root.add(upperBody);

  // Seamless sculpted pelvis bridging athletic pants cleanly into torso
  const pelvisGeo = trackGeo(
    createSculptedLoftGeometry(
      [
        { y: -0.09, rx: 0.132, rz: 0.095, cz: 0.012 },
        { y: -0.02, rx: 0.184, rz: 0.128, cz: 0.016, foldAmp: 0.024, foldFreq: 5 },
        { y: 0.06, rx: 0.188, rz: 0.132, cz: 0.012, flatFront: 0.12 },
        { y: 0.135, rx: 0.174, rz: 0.122, cz: 0.006 },
      ],
      16
    )
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, pantsMat);
  upperBody.add(pelvisMesh);

  // Athletic human S-curved upper torso wearing vibrant sublimated pro paintball jersey
  const torsoGeo = trackGeo(
    createSculptedLoftGeometry(
      [
        { y: 0.095, rx: 0.17, rz: 0.118, cz: 0.006, foldAmp: 0.026, foldFreq: 6 },
        { y: 0.2, rx: 0.174, rz: 0.124, cz: 0.002, flatFront: 0.14, foldAmp: 0.024, foldFreq: 5 },
        { y: 0.33, rx: 0.2, rz: 0.138, cz: -0.008, flatFront: 0.15, flatBack: 0.1 },
        { y: 0.46, rx: 0.23, rz: 0.146, cz: -0.012, flatFront: 0.17, flatBack: 0.12 },
        { y: 0.545, rx: 0.232, rz: 0.134, cz: -0.006, flatFront: 0.14 },
        { y: 0.6, rx: 0.172, rz: 0.104, cz: 0.0 },
        { y: 0.635, rx: 0.094, rz: 0.088, cz: 0.002 },
      ],
      18
    )
  );
  const torsoMesh = new THREE.Mesh(torsoGeo, jerseyMat);
  torsoMesh.castShadow = true;
  upperBody.add(torsoMesh);

  // Thick black padded neoprene neck protector / neck gaiter wrapped snugly around neck!
  const neckProtectorGeo = trackGeo(
    createSculptedLoftGeometry(
      [
        { y: 0.605, rx: 0.118, rz: 0.11, cz: -0.004, foldAmp: 0.025, foldFreq: 6 },
        { y: 0.645, rx: 0.092, rz: 0.094, cz: -0.004, foldAmp: 0.02, foldFreq: 5 },
        { y: 0.695, rx: 0.084, rz: 0.088, cz: -0.004 },
        { y: 0.725, rx: 0.078, rz: 0.082, cz: -0.004 },
      ],
      16
    )
  );
  const neckProtectorMesh = new THREE.Mesh(neckProtectorGeo, neckGaiterMat);
  upperBody.add(neckProtectorMesh);

  // Lightweight Strapped Low-Profile Black Magfed Chest Rig (leaves colorful sublimated jersey chest & shoulders boldly visible!)
  const chestRigParts: THREE.BufferGeometry[] = [
    // Thin black nylon shoulder harness straps with chest quick-release buckles (right & left)
    bakeTransform(new THREE.BoxGeometry(0.04, 0.018, 0.26), [0.118, 0.57, -0.006], [0.08, 0, -0.22]),
    bakeTransform(new THREE.BoxGeometry(0.04, 0.018, 0.26), [-0.118, 0.57, -0.006], [0.08, 0, 0.22]),
    bakeTransform(new THREE.BoxGeometry(0.038, 0.24, 0.016), [0.106, 0.445, -0.144], [-0.08, 0.12, 0.04]),
    bakeTransform(new THREE.BoxGeometry(0.038, 0.24, 0.016), [-0.106, 0.445, -0.144], [-0.08, -0.12, -0.04]),
    // Quick-release polymer chest buckles on upper straps
    bakeTransform(new THREE.BoxGeometry(0.048, 0.052, 0.026), [0.104, 0.465, -0.15], [-0.08, 0.12, 0.04]),
    bakeTransform(new THREE.BoxGeometry(0.048, 0.052, 0.026), [-0.104, 0.465, -0.15], [-0.08, -0.12, -0.04]),
    // Rear X-harness cross straps over upper back
    bakeTransform(new THREE.BoxGeometry(0.038, 0.34, 0.014), [0, 0.415, 0.144], [0.04, 0, 0.48]),
    bakeTransform(new THREE.BoxGeometry(0.038, 0.34, 0.014), [0, 0.415, 0.144], [0.04, 0, -0.48]),
    // Horizontal rib/waist retention straps & side buckles
    bakeTransform(new THREE.BoxGeometry(0.018, 0.042, 0.275), [0.194, 0.28, -0.002]),
    bakeTransform(new THREE.BoxGeometry(0.018, 0.042, 0.275), [-0.194, 0.28, -0.002]),
    // Compact angled lower-chest 3-cell magfed chest pouch carrier
    bakeTransform(new THREE.BoxGeometry(0.25, 0.135, 0.048), [0, 0.278, -0.158], [0.06, 0, 0]),
    bakeTransform(new THREE.BoxGeometry(0.258, 0.024, 0.054), [0, 0.312, -0.162], [0.06, 0, 0]),
    bakeTransform(new THREE.BoxGeometry(0.258, 0.024, 0.054), [0, 0.244, -0.154], [0.06, 0, 0]),
    // Sleek athletic waist belt + rear 4-pod speedball harness pack
    bakeTransform(
      createSculptedLoftGeometry(
        [
          { y: 0.095, rx: 0.188, rz: 0.136, cz: 0.004 },
          { y: 0.168, rx: 0.186, rz: 0.134, cz: 0.004 },
        ],
        16
      ),
      [0, 0, 0]
    ),
    bakeTransform(new THREE.BoxGeometry(0.058, 0.046, 0.022), [0, 0.132, -0.138]),
    // Rear 4-pod speedball paintball tube holders
    bakeTransform(new THREE.CapsuleGeometry(0.026, 0.165, 4, 8), [-0.084, 0.16, 0.172], [0.12, 0, 0]),
    bakeTransform(new THREE.CapsuleGeometry(0.026, 0.165, 4, 8), [-0.028, 0.16, 0.178], [0.12, 0, 0]),
    bakeTransform(new THREE.CapsuleGeometry(0.026, 0.165, 4, 8), [0.028, 0.16, 0.178], [0.12, 0, 0]),
    bakeTransform(new THREE.CapsuleGeometry(0.026, 0.165, 4, 8), [0.084, 0.16, 0.172], [0.12, 0, 0]),
  ];
  const chestRigMesh = new THREE.Mesh(trackGeo(mergePartGeos(chestRigParts)), rigBlackMat);
  upperBody.add(chestRigMesh);

  // 3 Exposed Magfed Magazines sticking up from the front chest rig pouches (warm tan/bronze mag bodies!)
  const magBodyParts: THREE.BufferGeometry[] = [
    bakeTransform(new THREE.BoxGeometry(0.046, 0.125, 0.032), [-0.072, 0.365, -0.164], [0.09, 0.06, 0.08]),
    bakeTransform(new THREE.BoxGeometry(0.046, 0.125, 0.032), [0.0, 0.368, -0.168], [0.09, 0, 0]),
    bakeTransform(new THREE.BoxGeometry(0.046, 0.125, 0.032), [0.072, 0.365, -0.164], [0.09, -0.06, -0.08]),
  ];
  const magBodyMesh = new THREE.Mesh(trackGeo(mergePartGeos(magBodyParts)), magBodyMat);
  upperBody.add(magBodyMesh);

  // Bright team-colored magazine top bands + rear speedball pod flip-lids (unmistakable team colors from front & back!)
  const rigAccentParts: THREE.BufferGeometry[] = [
    // Team-colored witness/top stripe bands on the 3 exposed magfed magazines
    bakeTransform(new THREE.BoxGeometry(0.048, 0.022, 0.034), [-0.075, 0.405, -0.167], [0.09, 0.06, 0.08]),
    bakeTransform(new THREE.BoxGeometry(0.048, 0.022, 0.034), [0.0, 0.408, -0.171], [0.09, 0, 0]),
    bakeTransform(new THREE.BoxGeometry(0.048, 0.022, 0.034), [0.075, 0.405, -0.167], [0.09, -0.06, -0.08]),
    // Team-colored speedball pod flip-lids on the back harness
    bakeTransform(new THREE.CylinderGeometry(0.028, 0.028, 0.022, 10), [-0.084, 0.258, 0.184], [0.12, 0, 0]),
    bakeTransform(new THREE.CylinderGeometry(0.028, 0.028, 0.022, 10), [-0.028, 0.258, 0.19], [0.12, 0, 0]),
    bakeTransform(new THREE.CylinderGeometry(0.028, 0.028, 0.022, 10), [0.028, 0.258, 0.19], [0.12, 0, 0]),
    bakeTransform(new THREE.CylinderGeometry(0.028, 0.028, 0.022, 10), [0.084, 0.258, 0.184], [0.12, 0, 0]),
  ];
  upperBody.add(new THREE.Mesh(trackGeo(mergePartGeos(rigAccentParts)), maskAccentMat));

  // =========================================================================
  // 3. HUMAN HEAD, HEATHER KNIT HEADWRAP + BANDANA TAIL & TWO-TONE THERMAL PAINTBALL MASK
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.785, -0.008);

  // Anatomically sculpted human head & realistic eyes visible behind the clear thermal mask lens!
  const headParts: THREE.BufferGeometry[] = [
    createSculptedLoftGeometry(
      [
        { y: -0.135, rx: 0.06, rz: 0.06, cz: 0.008 },
        { y: -0.095, rx: 0.056, rz: 0.058, cz: 0.006 },
        { y: -0.066, rx: 0.062, rz: 0.072, cz: -0.012 },
        { y: -0.032, rx: 0.074, rz: 0.088, cz: -0.011, flatFront: 0.08 },
        { y: 0.006, rx: 0.082, rz: 0.096, cz: -0.006, flatFront: 0.08 },
        { y: 0.044, rx: 0.085, rz: 0.099, cz: -0.004, flatFront: 0.08 },
        { y: 0.086, rx: 0.085, rz: 0.102, cz: 0.004 },
        { y: 0.118, rx: 0.062, rz: 0.076, cz: 0.008 },
        { y: 0.132, rx: 0.02, rz: 0.024, cz: 0.008 },
      ],
      18
    ),
    // Sculpted human nose bridge cleanly tucked inside the panoramic thermal lens
    bakeTransform(new THREE.ConeGeometry(0.015, 0.03, 6), [0, -0.002, -0.094], [-1.18, 0, 0]),
  ];
  const headMesh = new THREE.Mesh(trackGeo(mergePartGeos(headParts)), faceMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Heather-Grey / Charcoal Ribbed Knit Headwrap Dome + Folded Forehead Band + Tied Rear Bandana Knot & Fluttering Tails!
  const headwrapParts: THREE.BufferGeometry[] = [
    // Snug knit dome covering upper skull & crown
    bakeTransform(
      new THREE.SphereGeometry(0.104, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.57),
      [0, 0.036, 0.005],
      [-0.08, 0, 0],
      [0.92, 1.0, 1.05]
    ),
    // Thick folded knit headband ridge resting above brow/goggle line
    bakeTransform(
      new THREE.TorusGeometry(0.095, 0.018, 8, 18),
      [0, 0.064, 0.002],
      [Math.PI * 0.46, 0, 0],
      [0.94, 1.07, 1.0]
    ),
    // Rear occipital wrap hugging back of head
    bakeTransform(
      new THREE.CylinderGeometry(0.096, 0.088, 0.076, 14, 1, false, -Math.PI * 0.44, Math.PI * 0.88),
      [0, 0.012, 0.012],
      [0, 0, 0],
      [0.94, 1.0, 1.06]
    ),
    // Tied rear bandana knot at back of skull
    bakeTransform(new THREE.SphereGeometry(0.028, 10, 8), [0.004, 0.012, 0.118], [0, 0, 0], [1.15, 0.9, 0.85]),
    // Two draped / fluttering bandana cloth tails behind the knot!
    bakeTransform(new THREE.BoxGeometry(0.056, 0.115, 0.012), [-0.018, -0.038, 0.142], [0.36, -0.18, -0.2]),
    bakeTransform(new THREE.BoxGeometry(0.048, 0.098, 0.012), [0.024, -0.034, 0.146], [0.42, 0.22, 0.24]),
  ];
  const headwrapMesh = new THREE.Mesh(trackGeo(mergePartGeos(headwrapParts)), headwrapMat);
  headGroup.add(headwrapMesh);

  // Aggressive Pro Thermal Paintball Mask — Matte-Black Sculpted V-Cheek / Jaw Faceplate, Ear Guards & Strap
  const maskBlackParts: THREE.BufferGeometry[] = [
    // Swept angled V-shaped lower jaw & chin faceplate (matte black)
    bakeTransform(
      new THREE.CylinderGeometry(0.106, 0.088, 0.086, 16, 1, false, Math.PI * 0.64, Math.PI * 0.72),
      [0, -0.044, -0.018],
      [0.14, 0, 0],
      [0.96, 1.0, 1.08]
    ),
    // Aggressive angled V-prow chin guard jutting slightly forward
    bakeTransform(new THREE.BoxGeometry(0.078, 0.074, 0.044), [0, -0.056, -0.106], [0.24, 0, 0]),
    // Sculpted left & right matte-black cheek armor wings
    bakeTransform(new THREE.BoxGeometry(0.048, 0.068, 0.092), [0.078, -0.034, -0.068], [0.08, -0.44, -0.12]),
    bakeTransform(new THREE.BoxGeometry(0.048, 0.068, 0.092), [-0.078, -0.034, -0.068], [0.08, 0.44, 0.12]),
    // Sculpted side ear protection shields
    bakeTransform(new THREE.BoxGeometry(0.022, 0.076, 0.066), [0.098, -0.008, -0.006], [0, -0.08, 0.06]),
    bakeTransform(new THREE.BoxGeometry(0.022, 0.076, 0.066), [-0.098, -0.008, -0.006], [0, 0.08, -0.06]),
    // Low-profile matte-black forehead vent clip / cam brow ridge
    bakeTransform(new THREE.BoxGeometry(0.042, 0.022, 0.024), [0, 0.068, -0.11], [-0.18, 0, 0]),
    // Wide elastic black goggle strap wrapping around back of knit headwrap
    bakeTransform(
      new THREE.CylinderGeometry(0.105, 0.105, 0.036, 16, 1, true, -Math.PI * 0.45, Math.PI * 0.9),
      [0, 0.022, 0.008],
      [0, 0, 0],
      [0.96, 1.0, 1.07]
    ),
  ];
  const maskBlackMesh = new THREE.Mesh(trackGeo(mergePartGeos(maskBlackParts)), maskBlackMat);
  headGroup.add(maskBlackMesh);

  // Bold Team-Colored Thermal Goggle Frame Rim, Center V-Nose Bridge & Vertical Chin Vent Ribs!
  const maskAccentParts: THREE.BufferGeometry[] = [
    // Upper brow goggle frame rim
    bakeTransform(
      new THREE.CylinderGeometry(0.114, 0.115, 0.015, 18, 1, true, Math.PI * 0.67, Math.PI * 0.66),
      [0, 0.056, -0.014],
      [0, 0, 0],
      [1.0, 1.0, 1.02]
    ),
    // Lower cheekbone goggle frame rim
    bakeTransform(
      new THREE.CylinderGeometry(0.115, 0.112, 0.015, 18, 1, true, Math.PI * 0.67, Math.PI * 0.66),
      [0, -0.006, -0.014],
      [0, 0, 0],
      [1.0, 1.0, 1.02]
    ),
    // Thick sculpted temple frame pillars framing the panoramic thermal lens
    bakeTransform(new THREE.BoxGeometry(0.02, 0.068, 0.028), [0.095, 0.024, -0.068], [0, -0.42, 0]),
    bakeTransform(new THREE.BoxGeometry(0.02, 0.068, 0.028), [-0.095, 0.024, -0.068], [0, 0.42, 0]),
    // Sculpted team-colored V-nose bridge right under center of goggle lens
    bakeTransform(new THREE.BoxGeometry(0.034, 0.022, 0.02), [0, -0.006, -0.12], [0.22, 0, 0]),
    // 4 Vertical team-colored center chin vent slats (signature look from the reference mask!)
    bakeTransform(new THREE.BoxGeometry(0.008, 0.062, 0.018), [-0.021, -0.048, -0.123], [0.22, 0.16, 0]),
    bakeTransform(new THREE.BoxGeometry(0.008, 0.066, 0.018), [-0.007, -0.05, -0.126], [0.22, 0.05, 0]),
    bakeTransform(new THREE.BoxGeometry(0.008, 0.066, 0.018), [0.007, -0.05, -0.126], [0.22, -0.05, 0]),
    bakeTransform(new THREE.BoxGeometry(0.008, 0.062, 0.018), [0.021, -0.048, -0.123], [0.22, -0.16, 0]),
    // Subtle cheek vent trim accents flanking the chin ribs
    bakeTransform(new THREE.BoxGeometry(0.036, 0.012, 0.016), [0.058, -0.036, -0.104], [0.16, -0.42, -0.18]),
    bakeTransform(new THREE.BoxGeometry(0.036, 0.012, 0.016), [-0.058, -0.036, -0.104], [0.16, 0.42, 0.18]),
  ];
  const maskAccentMesh = new THREE.Mesh(trackGeo(mergePartGeos(maskAccentParts)), maskAccentMat);
  headGroup.add(maskAccentMesh);

  // Clear-Tinted Glossy Curved Panoramic Thermal Lens (lets player's real sculpted eyes shine through!)
  const thermalLens = new THREE.Mesh(
    trackGeo(
      bakeTransform(
        new THREE.CylinderGeometry(0.112, 0.111, 0.054, 18, 1, true, Math.PI * 0.69, Math.PI * 0.62),
        [0, 0.025, -0.014]
      )
    ),
    clearLensMat
  );
  headGroup.add(thermalLens);

  upperBody.add(headGroup);

  // =========================================================================
  // 4. SHORT-SLEEVE PRO JERSEY + BLACK "X" COMPRESSION ARM PADS + GLOVED HANDS & MARKER
  // =========================================================================
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, 0.52, -0.03);
  upperBody.add(weaponPivot);

  const upperArmSculpt = () =>
    createSculptedLoftGeometry(
      [
        { y: -0.135, rx: 0.05, rz: 0.052, foldAmp: 0.035, foldFreq: 4 }, // Short-sleeve jersey cuff above elbow
        { y: -0.04, rx: 0.059, rz: 0.063, foldAmp: 0.028, foldFreq: 4 },
        { y: 0.065, rx: 0.068, rz: 0.072 }, // Deltoid fullness
        { y: 0.13, rx: 0.056, rz: 0.058 },
        { y: 0.155, rx: 0.024, rz: 0.024 },
      ],
      12
    );

  const forearmCompressionSculpt = () =>
    createSculptedLoftGeometry(
      [
        { y: -0.145, rx: 0.037, rz: 0.039, foldAmp: 0.02, foldFreq: 4 }, // Sleek wrist compression fit
        { y: -0.04, rx: 0.048, rz: 0.05, foldAmp: 0.022, foldFreq: 4 }, // Padded forearm guard
        { y: 0.068, rx: 0.056, rz: 0.058 }, // Padded elbow sleeve
        { y: 0.148, rx: 0.051, rz: 0.053 }, // Tucks cleanly into short-sleeve jersey cuff!
      ],
      12
    );

  // Short-sleeve sublimated jersey deltoids & upper arms (matching vibrant graphic short sleeves in reference photo!)
  const shortSleeveParts: THREE.BufferGeometry[] = [
    bakeTransform(new THREE.SphereGeometry(0.077, 12, 10), [0.228, 0.008, -0.004], [0, 0, 0], [0.95, 1.06, 0.95]),
    bakeTransform(new THREE.SphereGeometry(0.077, 12, 10), [-0.224, 0.008, -0.01], [0, 0, 0], [0.95, 1.06, 0.95]),
    bakeTransform(upperArmSculpt(), [0.226, -0.082, -0.052], [0.58, 0, 0.16]),
    bakeTransform(upperArmSculpt(), [-0.22, -0.08, -0.084], [0.85, 0, -0.26]),
  ];
  const shortSleevesMesh = new THREE.Mesh(trackGeo(mergePartGeos(shortSleeveParts)), jerseyMat);
  weaponPivot.add(shortSleevesMesh);

  // Black HK-Army-Style Padded Elbow & Forearm Compression Sleeves (with crisp white "X" elbow print & stripes!)
  const compressionArmParts: THREE.BufferGeometry[] = [
    // Cushioned elbow sleeves bridging upper arm cuff into forearms
    bakeTransform(new THREE.SphereGeometry(0.055, 12, 10), [0.22, -0.148, -0.114], [0, 0, 0], [0.96, 1.04, 0.96]),
    bakeTransform(new THREE.SphereGeometry(0.055, 12, 10), [-0.168, -0.14, -0.205], [0, 0, 0], [0.96, 1.04, 0.96]),
    // Right & Left padded compression forearms
    bakeTransform(forearmCompressionSculpt(), [0.184, -0.152, -0.222], [1.38, 0, 0.32]),
    bakeTransform(forearmCompressionSculpt(), [-0.048, -0.138, -0.322], [1.44, 0, -0.84]),
  ];
  const compressionArmsMesh = new THREE.Mesh(trackGeo(mergePartGeos(compressionArmParts)), armPadMat);
  weaponPivot.add(compressionArmsMesh);

  // Matte-Black Padded Paintball Gloves gripping marker grip & foregrip
  const gloveParts: THREE.BufferGeometry[] = [
    bakeTransform(new THREE.BoxGeometry(0.052, 0.068, 0.062), [0.134, -0.088, -0.302], [0.2, 0, 0]),
    bakeTransform(new THREE.CapsuleGeometry(0.016, 0.036, 4, 6), [0.112, -0.082, -0.332], [0, 0, Math.PI * 0.5]),
    bakeTransform(new THREE.CapsuleGeometry(0.012, 0.028, 4, 6), [0.114, -0.058, -0.295], [0.5, 0, -0.5]),
    bakeTransform(new THREE.BoxGeometry(0.05, 0.066, 0.06), [0.112, -0.088, -0.462], [0.15, 0.25, 0]),
    bakeTransform(new THREE.CapsuleGeometry(0.016, 0.036, 4, 6), [0.134, -0.086, -0.478], [0, 0, Math.PI * 0.5]),
    bakeTransform(new THREE.CapsuleGeometry(0.012, 0.028, 4, 6), [0.11, -0.056, -0.455], [0.4, 0, 0.6]),
  ];
  const glovesMesh = new THREE.Mesh(trackGeo(mergePartGeos(gloveParts)), rigBlackMat);
  weaponPivot.add(glovesMesh);

  // Merged Tactical 3D Paintball Marker (Receiver + Foregrip + Barrel(s) + Electronic Hopper + HPA Tank)
  const barrelLen = weaponId === 'sniper' ? 0.56 : 0.42;
  const gx = 0.13;
  const gy = -0.018;
  const gz = -0.37;
  const gunParts: THREE.BufferGeometry[] = [
    bakeTransform(new THREE.BoxGeometry(0.05, 0.066, 0.27), [gx, gy, gz]),
    bakeTransform(new THREE.BoxGeometry(0.036, 0.11, 0.048), [gx, gy - 0.072, gz + 0.055], [0.2, 0, 0]),
    bakeTransform(new THREE.CylinderGeometry(0.016, 0.014, 0.11, 8), [gx, gy - 0.066, gz - 0.09]),
    bakeTransform(new THREE.CylinderGeometry(0.015, 0.015, 0.05, 8), [gx + 0.008, gy + 0.054, gz - 0.03]),
    bakeTransform(
      new THREE.SphereGeometry(0.064, 12, 10),
      [gx + 0.01, gy + 0.102, gz - 0.045],
      [0, 0, 0],
      [0.82, 0.72, 1.44]
    ),
    bakeTransform(
      new THREE.CapsuleGeometry(0.044, 0.145, 5, 10),
      [gx, gy - 0.062, gz + 0.195],
      [Math.PI * 0.5, 0, 0]
    ),
  ];

  if (weaponId === 'dual') {
    for (const sx of [-0.022, 0.022]) {
      gunParts.push(
        bakeTransform(
          new THREE.CylinderGeometry(0.013, 0.016, barrelLen, 10),
          [gx + sx, gy + 0.008, gz - 0.14 - barrelLen * 0.5],
          [Math.PI * 0.5, 0, 0]
        )
      );
    }
  } else {
    gunParts.push(
      bakeTransform(
        new THREE.CylinderGeometry(0.013, 0.017, barrelLen, 10),
        [gx, gy + 0.008, gz - 0.14 - barrelLen * 0.5],
        [Math.PI * 0.5, 0, 0]
      )
    );
  }
  const gunMesh = new THREE.Mesh(trackGeo(mergePartGeos(gunParts)), gunMat);
  weaponPivot.add(gunMesh);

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
  muzzleFlash.position.set(gx, gy + 0.008, gz - 0.18 - barrelLen);
  muzzleFlash.visible = false;
  weaponPivot.add(muzzleFlash);

  // Dynamic 3D glossy paint hit stains stuck directly onto struck region (mask, jersey, chest rig, shoulder)
  const stainGroup = new THREE.Group();
  upperBody.add(stainGroup);
  const stainMeshes: THREE.Mesh[] = [];
  const stainGeo = trackGeo(new THREE.SphereGeometry(0.09, 8, 8));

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
      const relY = localHit.y - 0.9;
      if (relY > 0.62) {
        const ang = Math.atan2(localHit.x, localHit.z);
        const r = 0.118;
        stain.position.set(
          Math.sin(ang) * r,
          THREE.MathUtils.clamp(relY, 0.72, 0.9),
          Math.cos(ang) * r
        );
        stain.scale.set(0.85, 0.78, 0.85);
      } else {
        const ang = Math.atan2(localHit.x, localHit.z);
        const rx = 0.225;
        const rz = 0.178;
        stain.position.set(
          Math.sin(ang) * rx,
          THREE.MathUtils.clamp(relY, 0.0, 0.56),
          Math.cos(ang) * rz
        );
        stain.scale.set(1.1, 0.95, 0.52);
        stain.rotation.y = ang;
      }
    } else {
      const idx = stainMeshes.length;
      if (idx === 0) {
        stain.position.set(0.065, 0.42, -0.175);
        stain.scale.set(1.1, 1.0, 0.26);
      } else if (idx === 1) {
        stain.position.set(-0.075, 0.3, -0.18);
        stain.scale.set(1.2, 0.92, 0.26);
      } else {
        stain.position.set(0.01, 0.82, -0.12);
        stain.scale.set(0.9, 0.82, 0.26);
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
    hitFlashMaterials: [jerseyMat, armPadMat],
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
  skyTexture?: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Helper: Builds a drooping, organically ruffled conifer pine bough skirt geometry
 * so pine trees read as real layered evergreen boughs instead of geometric cones.
 */
function createOrganicPineTierGeo(
  topR: number,
  bottomR: number,
  height: number,
  radialSegs = 14
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(topR, bottomR, height, radialSegs, 3, true);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const hNorm = Math.max(0, Math.min(1, (y + height * 0.5) / height)); // 0 at bottom skirt, 1 at top crown
    const skirtWeight = Math.max(0, 1 - hNorm);
    const scallop =
      1 +
      Math.sin(ang * 7 + height * 1.4) * 0.14 * skirtWeight +
      Math.cos(ang * 11 - topR * 3.1) * 0.07 * skirtWeight;
    const droop = -Math.pow(skirtWeight, 1.8) * (0.28 + Math.abs(Math.sin(ang * 5)) * 0.22);
    pos.setX(i, x * scallop);
    pos.setZ(i, z * scallop);
    pos.setY(i, y + droop);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper: Jitters a subdivided rock geometry deterministically for jagged natural granite outcrops.
 */
function createOrganicGraniteGeo(radius: number, detail: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(radius, detail);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n1 = Math.sin(vx * 3.1 + seed) * Math.cos(vy * 2.7 - seed * 0.7);
    const n2 = Math.cos(vz * 3.6 + vx * 1.9 + seed * 1.3);
    const disp = 1 + n1 * 0.14 + n2 * 0.09;
    // Slightly flatten bottom face so rocks plant firmly into soil
    const flatY = vy < -radius * 0.35 ? vy * 0.72 : vy;
    pos.setXYZ(i, vx * disp, flatY * disp, vz * disp);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the full photorealistic 3D environment for any of the 5 arenas:
 * - Outdoor wilderness paintball parks: sun-aligned 2K cumulus sky dome, distant alpine mountain
 *   ridge silhouettes, 96x96 textured valley terrain, layered alpha-cutout feathered conifer pines
 *   (with real clearing-edge shadows), multi-card broadleaf oak canopies, woodland ferns & berry
 *   bushes, timber referee watchtower, staging benches, mossy stumps, and safety netting.
 * - Indoor CQB warehouse: enclosed concrete depot with roof trusses & overhead lighting.
 * - Tactical 3D cover matching exact physics bounds with ground contact shadows & PBR bump maps.
 */
export function createArenaEnvironment(
  arena: ArenaDef,
  anisotropy: number,
  sunPos?: [number, number, number]
): ArenaEnvironmentRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  let skyTexture: THREE.CanvasTexture | undefined;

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
    const baseSlope = smooth * 22.5 + Math.min(1.85, edgeDist * 0.13);
    const mountainWave =
      (Math.sin(x * 0.044 + z * 0.028 + phaseSeed) * 0.55 +
        Math.cos(x * 0.024 - z * 0.048 + phaseSeed * 0.7) * 0.45) *
      smooth *
      12.2;
    const midHills =
      Math.sin(x * 0.11 - z * 0.09 + phaseSeed) * Math.min(1, edgeDist / 18) * 1.95;
    const micro =
      Math.sin(x * 0.22) * Math.cos(z * 0.19) * Math.min(1, edgeDist / 10) * 0.48;
    return Math.max(0, baseSlope + mountainWave + midHills + micro);
  };

  // Shared outdoor natural textures & PBR materials
  const barkTex = trackTex(createTreeBarkTexture(anisotropy));
  const barkBump = trackTex(createTreeBarkBumpMap(anisotropy));
  const logEndTex = trackTex(createLogEndTexture(anisotropy));
  const mossyRockTex = trackTex(createMossyRockTexture(anisotropy));
  const rockBump = trackTex(createRockBumpMap(anisotropy));
  const floorBump = !isIndoor ? trackTex(createForestFloorBumpMap(anisotropy)) : null;
  const vinylBump = trackTex(createFabricBumpMap(anisotropy));

  const barkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: barkTex,
      bumpMap: barkBump,
      bumpScale: 0.085,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  const logEndMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: logEndTex,
      bumpMap: barkBump,
      bumpScale: 0.03,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const mossyRockMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: mossyRockTex,
      bumpMap: rockBump,
      bumpScale: 0.09,
      roughness: 0.9,
      metalness: 0.04,
    })
  );

  // 0. Natural Sun-Aligned 2K Sky Dome with Layered Cumulus Clouds (outdoor arenas)
  if (!isIndoor) {
    const skyColors: [string, string, string, string, string] = isSunset
      ? ['#24375C', '#6C5F84', '#EB9A62', '#293424', '#FFE2A0']
      : arena.id === 'woodland_fort'
        ? ['#295D8F', '#6AA0C7', '#CADFE3', '#273A23', '#FFF5D8']
        : arena.id === 'pro_speedball'
          ? ['#1B58A6', '#569AE0', '#CCE6F8', '#2E4D29', '#FFFCE8']
          : ['#205CA8', '#62A3E0', '#D4E6F0', '#2D3E25', '#FFF5D6'];

    const skyTex = trackTex(
      createNaturalSkyTexture(
        skyColors[0],
        skyColors[1],
        skyColors[2],
        skyColors[3],
        skyColors[4],
        sunPos
      )
    );
    skyTexture = skyTex;
    const skyMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: skyTex,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    );
    const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(225, 44, 26)), skyMat);
    group.add(skyDome);

    // Distant 360° Alpine Mountain Ridge Backdrop Ring (soft aerial haze perspective)
    const ridgeSegs = 80;
    const ridgeGeo = trackGeo(new THREE.CylinderGeometry(142, 166, 46, ridgeSegs, 5, true));
    const rPos = ridgeGeo.attributes.position as THREE.BufferAttribute;
    const rColors = new Float32Array(rPos.count * 3);
    const ridgeBaseCol = new THREE.Color(isSunset ? 0x524658 : 0x4b626e);
    const ridgePeakCol = new THREE.Color(isSunset ? 0x8c7078 : 0x8ea4b5);
    const ridgeSnowCol = new THREE.Color(isSunset ? 0xe5b89a : 0xcfdde6);
    const tmpRCol = new THREE.Color();

    for (let i = 0; i < rPos.count; i++) {
      const vx = rPos.getX(i);
      const vy = rPos.getY(i);
      const vz = rPos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const hNorm = Math.max(0, Math.min(1, (vy + 23) / 46)); // 0 bottom -> 1 top
      const peakProfile =
        0.54 +
        Math.sin(ang * 5 + phaseSeed) * 0.22 +
        Math.cos(ang * 11 - phaseSeed * 0.8) * 0.14 +
        Math.sin(ang * 19 + phaseSeed * 1.6) * 0.08 +
        Math.cos(ang * 31) * 0.03;
      const worldY = hNorm <= 0.02 ? -4 : -2 + Math.pow(hNorm, 1.15) * peakProfile * 48;
      const radJitter = 1 + Math.sin(ang * 9 + hNorm * 3) * 0.04;
      rPos.setXYZ(i, vx * radJitter, worldY, vz * radJitter);

      tmpRCol.copy(ridgeBaseCol).lerp(ridgePeakCol, Math.min(1, hNorm * 1.15));
      if (hNorm > 0.72) {
        tmpRCol.lerp(ridgeSnowCol, (hNorm - 0.72) / 0.28 * 0.45);
      }
      rColors[i * 3] = tmpRCol.r;
      rColors[i * 3 + 1] = tmpRCol.g;
      rColors[i * 3 + 2] = tmpRCol.b;
    }
    ridgeGeo.setAttribute('color', new THREE.BufferAttribute(rColors, 3));
    ridgeGeo.computeVertexNormals();

    const ridgeMat = trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.98,
        metalness: 0.0,
        side: THREE.BackSide,
      })
    );
    const ridgeMesh = new THREE.Mesh(ridgeGeo, ridgeMat);
    group.add(ridgeMesh);
  }

  // 1. Extended Ground: High-Res Textured Mountain Valley Terrain (outdoor) or Industrial Floor Skirt (indoor)
  if (!isIndoor) {
    const terrainDetailTex = trackTex(createTerrainDetailTexture(anisotropy));
    const terrainGeo = trackGeo(new THREE.PlaneGeometry(280, 280, 96, 96));
    terrainGeo.rotateX(-Math.PI * 0.5);
    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);

    // Brighter biome tint colors designed to multiply cleanly with terrainDetailTex
    const lowCol = new THREE.Color(
      arena.theme.surfaceType === 'turf' ? 0xb7d49a : 0xb2be96
    );
    const midCol = new THREE.Color(isSunset ? 0xa3ad82 : 0x8fad7f);
    const highRockCol = new THREE.Color(isSunset ? 0xc8b5a6 : 0xb9c2be);
    const soilAccent = new THREE.Color(0xbda987);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const h = getValleyHeight(vx, vz);
      posAttr.setY(i, h - 0.045);

      const slopeFactor = Math.min(1, h / 12);
      const rockFactor = Math.max(0, Math.min(1, (h - 11.5) / 13.5));
      const patch = (Math.sin(vx * 0.14) * Math.cos(vz * 0.14) + 1) * 0.5;

      tmpCol.copy(lowCol).lerp(midCol, slopeFactor);
      tmpCol.lerp(soilAccent, patch * 0.18 * (1 - rockFactor));
      tmpCol.lerp(highRockCol, rockFactor);
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: terrainDetailTex,
        bumpMap: floorBump,
        bumpScale: 0.095,
        vertexColors: true,
        roughness: 0.96,
        metalness: 0.01,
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

  // 2. Playable Paintball Clearing Floor with 1024px procedural PBR texture & forest micro-relief bump map
  const floorTex = trackTex(
    createArenaFloorTexture(
      arena.theme.surfaceType,
      arena.theme.floorPrimary,
      arena.theme.floorStripe,
      anisotropy
    )
  );
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      bumpMap: floorBump,
      bumpScale: isIndoor ? 0 : 0.075,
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

  // Shared obstacle materials defined early so outdoor park props can reuse them cleanly
  const crateTex = trackTex(createWoodCrateTexture(anisotropy));
  const crateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: crateTex,
      bumpMap: barkBump,
      bumpScale: 0.045,
      roughness: 0.86,
      metalness: 0.04,
    })
  );
  const crateIronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.46,
      metalness: 0.74,
    })
  );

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

    // HDR Emissive Overhead Industrial Fluorescent Fixtures + Volumetric Light Cones for UnrealBloomPass
    const lampMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff8dc,
        emissive: new THREE.Color(0xffe9b0),
        emissiveIntensity: 3.1,
        roughness: 0.15,
        metalness: 0.0,
        toneMapped: false,
      })
    );
    const hoodMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.45,
        metalness: 0.78,
      })
    );
    const indoorBeamTex = trackTex(createSunbeamTexture());
    const indoorConeMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: indoorBeamTex,
        color: 0xffecc0,
        transparent: true,
        opacity: 0.11,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const lampHoodGeo = trackGeo(new THREE.BoxGeometry(2.65, 0.14, 0.82));
    const lampTubeGeo = trackGeo(new THREE.BoxGeometry(2.38, 0.1, 0.48));
    const lampConeGeo = trackGeo(new THREE.PlaneGeometry(3.6, 5.4));

    for (let lx = -20; lx <= 20; lx += 10) {
      const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.5, fieldD)), trussMat);
      beam.position.set(lx, 7.1, 0);
      group.add(beam);

      for (const lz of [-8, 8]) {
        const hood = new THREE.Mesh(lampHoodGeo, hoodMat);
        hood.position.set(lx, 6.9, lz);
        group.add(hood);

        const lamp = new THREE.Mesh(lampTubeGeo, lampMat);
        lamp.position.set(lx, 6.8, lz);
        group.add(lamp);

        // Crossed volumetric light haze sheets descending from each glowing warehouse lamp
        const coneA = new THREE.Mesh(lampConeGeo, indoorConeMat);
        coneA.position.set(lx, 4.1, lz);
        group.add(coneA);

        const coneB = new THREE.Mesh(lampConeGeo, indoorConeMat);
        coneB.position.set(lx, 4.1, lz);
        coneB.rotation.y = Math.PI * 0.5;
        group.add(coneB);
      }
    }

    // Slanted warehouse high-window daylight shafts streaming across the industrial depot
    const skylightShaftGeo = trackGeo(new THREE.PlaneGeometry(5.5, 13.5));
    const skylightShaftMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: indoorBeamTex,
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.13,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    for (const sx of [-15, 0, 15]) {
      const shaft = new THREE.Mesh(skylightShaftGeo, skylightShaftMat);
      shaft.position.set(sx, 4.4, -innerD * 0.34);
      shaft.rotation.set(0.46, 0.08, -0.22);
      group.add(shaft);
    }
  } else {
    // --- AUTHENTIC WILDERNESS PERIMETER: GRASSY EARTH BERMS + SPLIT-RAIL TIMBER FENCE + SAFETY NETTING ---
    const bermMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: arena.theme.surfaceType === 'turf' ? 0x3f5e2e : 0x445131,
        bumpMap: floorBump,
        bumpScale: 0.06,
        roughness: 0.96,
        metalness: 0.02,
      })
    );

    const bermLongGeo = trackGeo(new THREE.CylinderGeometry(0.7, 1.85, fieldW + 2.4, 8));
    bermLongGeo.rotateZ(Math.PI * 0.5);
    bermLongGeo.scale(1, 0.55, 1.05);
    for (const sz of [-1, 1]) {
      const berm = new THREE.Mesh(bermLongGeo, bermMat);
      berm.position.set(0, 0.18, sz * (innerD * 0.5 + wallT * 0.72));
      berm.receiveShadow = true;
      group.add(berm);
    }

    const bermShortGeo = trackGeo(new THREE.CylinderGeometry(0.7, 1.85, fieldD + 1.8, 8));
    bermShortGeo.rotateX(Math.PI * 0.5);
    bermShortGeo.scale(1.05, 0.55, 1);
    for (const sx of [-1, 1]) {
      const berm = new THREE.Mesh(bermShortGeo, bermMat);
      berm.position.set(sx * (innerW * 0.5 + wallT * 0.72), 0.18, 0);
      berm.receiveShadow = true;
      group.add(berm);
    }

    // Rustic Split-Rail Timber Perimeter Fence aligned cleanly to innerW x innerD boundary
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.115, 1.48, 8));
    const railXGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.072, 3.65, 7));
    railXGeo.rotateZ(Math.PI * 0.5);
    const railZGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.072, 3.65, 7));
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

    // Tall Perimeter Paintball Safety Netting Fence
    const netTexX = trackTex(createNettingTexture(anisotropy));
    netTexX.repeat.set(Math.round(innerW * 0.45), 3);
    const netMatX = trackMat(
      new THREE.MeshBasicMaterial({
        map: netTexX,
        transparent: true,
        opacity: 0.58,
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
        opacity: 0.58,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const netHeight = 4.6;
    const netPostGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.068, netHeight + 0.3, 8));
    const netPostMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2a2926, roughness: 0.85, metalness: 0.35 })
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

    // Volumetric Golden Sunbeams (God-Rays) slanting diagonally through the upper forest canopy (bloom-ready!)
    const sunbeamTex = trackTex(createSunbeamTexture());
    const sunbeamMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: sunbeamTex,
        color: isSunset ? 0xffd088 : 0xffedc0,
        transparent: true,
        opacity: isSunset ? 0.19 : 0.15,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      })
    );
    const beamGeo = trackGeo(new THREE.PlaneGeometry(9.2, 26));
    const beamSpecs: Array<[number, number, number, number]> = [
      [-15, 9.6, -10, 0.24],
      [-3, 10.4, -11, 0.08],
      [10, 9.9, -10, -0.14],
      [20, 9.4, -9, -0.22],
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
          bumpMap: vinylBump,
          bumpScale: 0.014,
          roughness: 0.85,
          metalness: 0.02,
          side: THREE.DoubleSide,
        })
      );
      const poleG = trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 3.8, 8));
      for (const pz of [-3.4, 3.4]) {
        const pMesh = new THREE.Mesh(poleG, barkMat);
        pMesh.position.set(xPos, 1.9, pz);
        pMesh.castShadow = true;
        group.add(pMesh);
      }
      const crossBeam = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 7.2, 8)),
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

    // --- AUTHENTIC REAL-WORLD OUTDOOR PAINTBALL PARK PROPS (outside playable clearing bounds) ---
    // 1) Elevated Timber Referee / Spotter Watchtower beyond the North safety netting
    const towerX = 0;
    const towerZ = -innerD * 0.5 - 4.4;
    const towerBaseY = getValleyHeight(towerX, towerZ) - 0.1;
    const towerGroup = new THREE.Group();
    towerGroup.position.set(towerX, towerBaseY, towerZ);

    const towerPostGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 8));
    for (const [px, pz] of [
      [-1.35, -1.35],
      [1.35, -1.35],
      [-1.35, 1.35],
      [1.35, 1.35],
    ] as Array<[number, number]>) {
      const post = new THREE.Mesh(towerPostGeo, barkMat);
      post.position.set(px, 2.55, pz);
      post.castShadow = true;
      post.receiveShadow = true;
      towerGroup.add(post);
    }
    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.18, 3.2)), crateMat);
    deck.position.set(0, 2.7, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    towerGroup.add(deck);

    // Watchtower wooden guardrails
    const railLong = trackGeo(new THREE.BoxGeometry(3.05, 0.1, 0.1));
    const railSide = trackGeo(new THREE.BoxGeometry(0.1, 0.1, 3.05));
    for (const ry of [3.2, 3.72]) {
      for (const rz of [-1.42, 1.42]) {
        const r = new THREE.Mesh(railLong, crateMat);
        r.position.set(0, ry, rz);
        towerGroup.add(r);
      }
      for (const rx of [-1.42, 1.42]) {
        const r = new THREE.Mesh(railSide, crateMat);
        r.position.set(rx, ry, 0);
        towerGroup.add(r);
      }
    }
    // Pitched weathered timber roof
    const roofSlopeGeo = trackGeo(new THREE.BoxGeometry(3.8, 0.12, 2.15));
    const roofFront = new THREE.Mesh(roofSlopeGeo, crateMat);
    roofFront.position.set(0, 5.15, 0.88);
    roofFront.rotation.x = 0.28;
    roofFront.castShadow = true;
    towerGroup.add(roofFront);

    const roofBack = new THREE.Mesh(roofSlopeGeo, crateMat);
    roofBack.position.set(0, 5.15, -0.88);
    roofBack.rotation.x = -0.28;
    roofBack.castShadow = true;
    towerGroup.add(roofBack);

    // Side access ladder rungs
    const rungGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 6));
    rungGeo.rotateX(Math.PI * 0.5);
    for (let r = 0; r < 7; r++) {
      const rung = new THREE.Mesh(rungGeo, crateIronMat);
      rung.position.set(1.52, 0.4 + r * 0.36, 0);
      towerGroup.add(rung);
    }
    group.add(towerGroup);

    // 2) Staging Area Wooden Player Benches outside Blue & Red camp sidelines
    const benchTopGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.08, 3.6));
    const benchLegGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.46, 0.12));
    for (const bx of [-innerW * 0.5 - 2.6, innerW * 0.5 + 2.6]) {
      for (const bz of [-6.5, 6.5]) {
        const by = getValleyHeight(bx, bz);
        const bench = new THREE.Group();
        bench.position.set(bx, by, bz);
        const seat = new THREE.Mesh(benchTopGeo, crateMat);
        seat.position.y = 0.48;
        seat.castShadow = true;
        seat.receiveShadow = true;
        bench.add(seat);
        for (const lz of [-1.25, 1.25]) {
          const leg = new THREE.Mesh(benchLegGeo, crateIronMat);
          leg.position.set(0, 0.23, lz);
          bench.add(leg);
        }
        group.add(bench);
      }
    }

    // 3) Weathered Mossy Tree Stumps along the forest clearing perimeter
    const stumpGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.5, 0.78, 10));
    const stumpMats: THREE.Material[] = [barkMat, logEndMat, barkMat];
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + 0.25;
      const sx = Math.cos(ang) * (fieldW * 0.5 + 2.5 + rand() * 5.0);
      const sz = Math.sin(ang) * (fieldD * 0.5 + 2.5 + rand() * 4.5);
      if (Math.abs(sx) < fieldW * 0.5 + 1.2 && Math.abs(sz) < fieldD * 0.5 + 1.2) continue;
      const stump = new THREE.Mesh(stumpGeo, stumpMats);
      const sc = 0.75 + rand() * 0.55;
      stump.scale.set(sc, 0.7 + rand() * 0.55, sc);
      stump.position.set(sx, getValleyHeight(sx, sz) + 0.32 * sc, sz);
      stump.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      stump.castShadow = true;
      stump.receiveShadow = true;
      group.add(stump);
    }

    // --- PHOTOREALISTIC MULTI-SPECIES INSTANCED FOREST (FEATHERED PINES + ORGANIC BROADLEAF OAKS) ---
    const pineBoughTex = trackTex(createPineBoughTexture(anisotropy));
    const broadleafTex = trackTex(createBroadleafClusterTexture(anisotropy));
    const fernTex = trackTex(createForestFernTexture(anisotropy));

    const pinePositions: Array<{ x: number; y: number; z: number; scale: number; rot: number; tint: number; near: boolean }> = [];
    const oakPositions: Array<{ x: number; y: number; z: number; scale: number; rot: number; tint: number; near: boolean }> = [];

    const trySampleForestPos = (minEdge: number, maxEdge: number): [number, number] | null => {
      for (let attempt = 0; attempt < 12; attempt++) {
        const ang = rand() * Math.PI * 2;
        const distPad = minEdge + Math.pow(rand(), 0.72) * (maxEdge - minEdge);
        const rx = fieldW * 0.5 + distPad;
        const rz = fieldD * 0.5 + distPad * 0.92;
        const tx = Math.cos(ang) * rx + (rand() - 0.5) * 8.5;
        const tz = Math.sin(ang) * rz + (rand() - 0.5) * 8.5;
        // Keep strictly outside playable arena clearing & watchtower footprint
        if (Math.abs(tx) < fieldW * 0.5 + 1.5 && Math.abs(tz) < fieldD * 0.5 + 1.5) continue;
        if (Math.hypot(tx - towerX, tz - towerZ) < 3.4) continue;
        if (Math.abs(tx) > 124 || Math.abs(tz) > 124) continue;
        return [tx, tz];
      }
      return null;
    };

    // Brighter foliage instance multipliers because pineBoughTex & broadleafTex carry rich deep organic needle/leaf colors
    const pinePalette = isSunset
      ? [0xc8b58a, 0xb5af84, 0xd4b986, 0x9fa884]
      : [0xcce0c4, 0xbad4b4, 0xd6e8c8, 0xa8c8a8, 0xc2d8b6];
    const oakPalette = isSunset
      ? [0xdca86e, 0xc8a464, 0xddb678, 0xbfa06a]
      : arena.id === 'woodland_fort'
        ? [0xc6dea8, 0xd6e6b0, 0xb4d29a, 0xd2dc9e]
        : [0xc8e4a8, 0xd8ecac, 0xb4d698, 0xc4dc9c];

    for (let i = 0; i < 60; i++) {
      const isNear = i < 20;
      const pos = trySampleForestPos(isNear ? 2.1 : 10.5, isNear ? 12.5 : 64);
      if (!pos) continue;
      const [tx, tz] = pos;
      pinePositions.push({
        x: tx,
        y: getValleyHeight(tx, tz) - 0.25,
        z: tz,
        scale: 0.92 + rand() * 0.82,
        rot: rand() * Math.PI * 2,
        tint: pinePalette[Math.floor(rand() * pinePalette.length)],
        near: isNear,
      });
    }

    for (let i = 0; i < 22; i++) {
      const isNear = i < 8;
      const pos = trySampleForestPos(isNear ? 2.6 : 12.0, isNear ? 15.0 : 56);
      if (!pos) continue;
      const [tx, tz] = pos;
      oakPositions.push({
        x: tx,
        y: getValleyHeight(tx, tz) - 0.25,
        z: tz,
        scale: 0.94 + rand() * 0.68,
        rot: rand() * Math.PI * 2,
        tint: oakPalette[Math.floor(rand() * oakPalette.length)],
        near: isNear,
      });
    }

    // Build organic feathered Conifer Pines (furrowed bark trunk + 4 ruffled alpha-cutout pine bough tiers)
    const pineTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.36, 6.4, 8));
    const pineTierGeos = [
      trackGeo(createOrganicPineTierGeo(0.55, 2.75, 3.2, 12)),
      trackGeo(createOrganicPineTierGeo(0.45, 2.35, 3.0, 12)),
      trackGeo(createOrganicPineTierGeo(0.32, 1.85, 2.7, 10)),
      trackGeo(createOrganicPineTierGeo(0.06, 1.25, 2.4, 10)),
    ];
    const pineTierHeights = [3.6, 5.65, 7.5, 9.25];

    const pineFoliageMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: pineBoughTex,
        alphaTest: 0.36,
        side: THREE.DoubleSide,
        roughness: 0.88,
        metalness: 0.0,
      })
    );

    const buildPineBatch = (
      batch: typeof pinePositions,
      castTreeShadows: boolean
    ) => {
      if (batch.length === 0) return;
      const trunkInst = new THREE.InstancedMesh(pineTrunkGeo, barkMat, batch.length);
      trunkInst.castShadow = castTreeShadows;
      trunkInst.receiveShadow = false;

      // Skip alpha-tested shadow depth passes on needle foliage (huge GPU Early-Z win!)
      const tierInsts = pineTierGeos.map((g) => {
        const im = new THREE.InstancedMesh(g, pineFoliageMat, batch.length);
        im.castShadow = false;
        im.receiveShadow = false;
        return im;
      });

      const tmpC = new THREE.Color();
      for (let i = 0; i < batch.length; i++) {
        const t = batch[i];
        dummy.position.set(t.x, t.y + 3.1 * t.scale, t.z);
        dummy.rotation.set(0, t.rot, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        tmpC.setHex(t.tint);
        for (let k = 0; k < tierInsts.length; k++) {
          dummy.position.set(t.x, t.y + pineTierHeights[k] * t.scale, t.z);
          dummy.rotation.set(0, t.rot + k * 0.78, 0);
          dummy.scale.setScalar(t.scale);
          dummy.updateMatrix();
          tierInsts[k].setMatrixAt(i, dummy.matrix);
          tierInsts[k].setColorAt(i, tmpC.clone().multiplyScalar(0.84 + k * 0.08));
        }
      }

      trunkInst.instanceMatrix.needsUpdate = true;
      trunkInst.computeBoundingSphere();
      group.add(trunkInst);

      for (const im of tierInsts) {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        group.add(im);
      }
    };

    buildPineBatch(pinePositions.filter((p) => p.near), true);
    buildPineBatch(pinePositions.filter((p) => !p.near), false);

    // Build organic Broadleaf Oak & Maple Trees (gnarled trunk + forked limbs + 3 lush crossed crown cards)
    const oakTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.48, 4.4, 8));
    const oakLimbGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.18, 2.5, 6));
    const oakLeafCardGeo = trackGeo(new THREE.PlaneGeometry(4.5, 3.9));
    const oakFoliageMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: broadleafTex,
        alphaTest: 0.4,
        side: THREE.DoubleSide,
        roughness: 0.86,
        metalness: 0.0,
      })
    );

    const buildOakBatch = (
      batch: typeof oakPositions,
      castTreeShadows: boolean
    ) => {
      if (batch.length === 0) return;
      const trunkInst = new THREE.InstancedMesh(oakTrunkGeo, barkMat, batch.length);
      trunkInst.castShadow = castTreeShadows;
      trunkInst.receiveShadow = false;

      const limbInst = new THREE.InstancedMesh(oakLimbGeo, barkMat, batch.length * 2);
      limbInst.castShadow = false;

      const cardsPerOak = 3;
      const canopyInst = new THREE.InstancedMesh(
        oakLeafCardGeo,
        oakFoliageMat,
        batch.length * cardsPerOak
      );
      canopyInst.castShadow = false;
      canopyInst.receiveShadow = false;

      // 3 intersecting 3D canopy cards oriented at varied yaw & tilt (rich crown with 40% less alpha overdraw)
      const cardSpecs: Array<{ ox: number; oy: number; oz: number; rx: number; ry: number; sc: number; shade: number }> = [
        { ox: 0.0, oy: 6.0, oz: 0.0, rx: 0.16, ry: 0.0, sc: 1.22, shade: 1.05 },
        { ox: 0.1, oy: 5.9, oz: 0.0, rx: -0.14, ry: Math.PI * 0.5, sc: 1.18, shade: 0.98 },
        { ox: 0.0, oy: 6.75, oz: 0.0, rx: 1.18, ry: 0.35, sc: 1.12, shade: 1.12 },
      ];

      const tmpC = new THREE.Color();
      let limbIdx = 0;
      let cardIdx = 0;
      for (let i = 0; i < batch.length; i++) {
        const o = batch[i];
        dummy.position.set(o.x, o.y + 2.15 * o.scale, o.z);
        dummy.rotation.set(0, o.rot, 0);
        dummy.scale.setScalar(o.scale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        const cosR = Math.cos(o.rot);
        const sinR = Math.sin(o.rot);

        // Two forked upper limbs inside crown
        for (const side of [-1, 1]) {
          const lx = side * 0.58 * o.scale;
          const lz = side * 0.24 * o.scale;
          dummy.position.set(
            o.x + lx * cosR - lz * sinR,
            o.y + 4.35 * o.scale,
            o.z + lx * sinR + lz * cosR
          );
          dummy.rotation.set(side * 0.24, o.rot, -side * 0.52);
          dummy.scale.setScalar(o.scale);
          dummy.updateMatrix();
          limbInst.setMatrixAt(limbIdx++, dummy.matrix);
        }

        tmpC.setHex(o.tint);
        for (let c = 0; c < cardSpecs.length; c++) {
          const sp = cardSpecs[c];
          const wx = o.x + (sp.ox * cosR - sp.oz * sinR) * o.scale;
          const wz = o.z + (sp.ox * sinR + sp.oz * cosR) * o.scale;
          dummy.position.set(wx, o.y + sp.oy * o.scale, wz);
          dummy.rotation.set(sp.rx, o.rot + sp.ry, 0);
          dummy.scale.setScalar(o.scale * sp.sc);
          dummy.updateMatrix();
          canopyInst.setMatrixAt(cardIdx, dummy.matrix);
          canopyInst.setColorAt(cardIdx, tmpC.clone().multiplyScalar(sp.shade));
          cardIdx++;
        }
      }

      trunkInst.instanceMatrix.needsUpdate = true;
      trunkInst.computeBoundingSphere();
      group.add(trunkInst);

      limbInst.instanceMatrix.needsUpdate = true;
      limbInst.computeBoundingSphere();
      group.add(limbInst);

      canopyInst.instanceMatrix.needsUpdate = true;
      if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
      canopyInst.computeBoundingSphere();
      group.add(canopyInst);
    };

    buildOakBatch(oakPositions.filter((o) => o.near), true);
    buildOakBatch(oakPositions.filter((o) => !o.near), false);

    // --- INSTANCED WILD GRASS TUFTS (crossed alpha-cutout cards) ---
    const grassTex = trackTex(createGrassBladeTexture(anisotropy));
    const grassMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: grassTex,
        alphaTest: 0.44,
        side: THREE.DoubleSide,
        roughness: 0.92,
        metalness: 0.0,
      })
    );
    const grassCardGeo = trackGeo(new THREE.PlaneGeometry(1.0, 0.68));
    grassCardGeo.translate(0, 0.33, 0);

    const grassSpots: Array<{ x: number; y: number; z: number; scale: number; rot: number; tint: number }> = [];
    const grassPalette = isSunset
      ? [0x92a452, 0x7c8e42, 0xa89b50, 0x6a803c]
      : [0x86ae50, 0x6c9640, 0x98be5c, 0x5c8438];

    for (const b of arena.bunkers) {
      const bx = toWorldX(b.x);
      const bz = toWorldZ(b.y);
      const br = Math.max(b.w, b.h) * WORLD_SCALE * 0.54;
      for (let g = 0; g < 2; g++) {
        const a = rand() * Math.PI * 2;
        const d = br + 0.14 + rand() * 0.68;
        const gx = bx + Math.cos(a) * d;
        const gz = bz + Math.sin(a) * d;
        if (Math.abs(gx) > innerW * 0.5 - 0.4 || Math.abs(gz) > innerD * 0.5 - 0.4) continue;
        grassSpots.push({
          x: gx,
          y: 0,
          z: gz,
          scale: 0.65 + rand() * 0.48,
          rot: rand() * Math.PI,
          tint: grassPalette[Math.floor(rand() * grassPalette.length)],
        });
      }
    }

    for (let i = 0; i < 64; i++) {
      let gx: number;
      let gz: number;
      if (i < 38) {
        const side = i % 4;
        if (side < 2) {
          gx = (rand() - 0.5) * (innerW + 4);
          gz = (side === 0 ? -1 : 1) * (innerD * 0.5 - 1.2 + rand() * 4.2);
        } else {
          gx = (side === 2 ? -1 : 1) * (innerW * 0.5 - 1.2 + rand() * 4.2);
          gz = (rand() - 0.5) * (innerD + 4);
        }
      } else {
        gx = (rand() - 0.5) * (innerW - startW * 2.1);
        gz = (rand() - 0.5) * (innerD - 1.5);
      }
      grassSpots.push({
        x: gx,
        y: getValleyHeight(gx, gz),
        z: gz,
        scale: 0.6 + rand() * 0.58,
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

    // --- LUSH WOODLAND UNDERSTORY: ALPHA-CUTOUT FERNS & LEAFY BERRY BUSHES (replaces low-poly dodecahedrons!) ---
    const fernMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: fernTex,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.9,
        metalness: 0.0,
      })
    );
    const fernCardGeo = trackGeo(new THREE.PlaneGeometry(1.45, 1.05));
    fernCardGeo.translate(0, 0.46, 0);

    const fernClusters = 36;
    const fernInst = new THREE.InstancedMesh(fernCardGeo, fernMat, fernClusters * 2);
    const tmpC = new THREE.Color();
    let fIdx = 0;
    for (let i = 0; i < fernClusters; i++) {
      const side = i % 4;
      let fx: number;
      let fz: number;
      if (side < 2) {
        fx = (rand() - 0.5) * (fieldW + 12);
        fz = (side === 0 ? -1 : 1) * (innerD * 0.5 + 0.75 + rand() * 7.5);
      } else {
        fx = (side === 2 ? -1 : 1) * (innerW * 0.5 + 0.75 + rand() * 7.5);
        fz = (rand() - 0.5) * (fieldD + 12);
      }
      const fy = getValleyHeight(fx, fz);
      const sc = 0.75 + rand() * 0.75;
      const rot = rand() * Math.PI * 2;
      tmpC.setHex(oakPalette[Math.floor(rand() * oakPalette.length)]).multiplyScalar(0.95);
      for (let k = 0; k < 2; k++) {
        dummy.position.set(fx, fy - 0.04, fz);
        dummy.rotation.set(0.18, rot + k * 1.45, 0);
        dummy.scale.set(sc, sc * (0.9 + k * 0.14), sc);
        dummy.updateMatrix();
        fernInst.setMatrixAt(fIdx, dummy.matrix);
        fernInst.setColorAt(fIdx, tmpC);
        fIdx++;
      }
    }
    fernInst.instanceMatrix.needsUpdate = true;
    if (fernInst.instanceColor) fernInst.instanceColor.needsUpdate = true;
    fernInst.computeBoundingSphere();
    group.add(fernInst);

    // Organic Multi-Card Broadleaf Forest Shrubs along treeline & embankments
    const bushCardGeo = trackGeo(new THREE.PlaneGeometry(1.9, 1.45));
    bushCardGeo.translate(0, 0.62, 0);
    const bushCount = 26;
    const bushInst = new THREE.InstancedMesh(bushCardGeo, oakFoliageMat, bushCount * 2);
    let bIdx = 0;
    for (let i = 0; i < bushCount; i++) {
      const side = i % 4;
      let sx: number;
      let sz: number;
      if (side < 2) {
        sx = (rand() - 0.5) * (fieldW + 14);
        sz = (side === 0 ? -1 : 1) * (innerD * 0.5 + 1.4 + rand() * 9.5);
      } else {
        sx = (side === 2 ? -1 : 1) * (innerW * 0.5 + 1.4 + rand() * 9.5);
        sz = (rand() - 0.5) * (fieldD + 14);
      }
      const sy = getValleyHeight(sx, sz);
      const sc = 0.8 + rand() * 0.85;
      const rot = rand() * Math.PI * 2;
      tmpC.setHex(pinePalette[Math.floor(rand() * pinePalette.length)]).multiplyScalar(0.96);
      for (let k = 0; k < 2; k++) {
        dummy.position.set(sx, sy - 0.06, sz);
        dummy.rotation.set(0.12, rot + k * 1.38, 0);
        dummy.scale.set(sc * 1.15, sc * 0.88, sc * 1.15);
        dummy.updateMatrix();
        bushInst.setMatrixAt(bIdx, dummy.matrix);
        bushInst.setColorAt(bIdx, tmpC);
        bIdx++;
      }
    }
    bushInst.instanceMatrix.needsUpdate = true;
    if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
    bushInst.computeBoundingSphere();
    group.add(bushInst);

    // Scattered jagged natural mossy granite outcrops along embankments
    const stoneGeo = trackGeo(createOrganicGraniteGeo(0.46, 1, phaseSeed + 4.1));
    const stoneCount = 42;
    const stoneInst = new THREE.InstancedMesh(stoneGeo, mossyRockMat, stoneCount);
    stoneInst.receiveShadow = true;
    for (let i = 0; i < stoneCount; i++) {
      let rx: number;
      let rz: number;
      let sc: number;
      if (i < 30) {
        const side = i % 4;
        if (side < 2) {
          rx = (rand() - 0.5) * (fieldW + 5);
          rz = (side === 0 ? -1 : 1) * (innerD * 0.5 + 0.9 + rand() * 3.2);
        } else {
          rx = (side === 2 ? -1 : 1) * (innerW * 0.5 + 0.9 + rand() * 3.2);
          rz = (rand() - 0.5) * (fieldD + 5);
        }
        sc = 1.15 + rand() * 1.65;
      } else {
        rx = (rand() - 0.5) * (innerW - 2);
        rz = (rand() - 0.5) * (innerD - 2);
        sc = 0.28 + rand() * 0.36;
      }
      const ry = getValleyHeight(rx, rz);
      dummy.position.set(rx, ry + sc * 0.14, rz);
      dummy.rotation.set(rand() * 0.6, rand() * Math.PI * 2, rand() * 0.6);
      dummy.scale.set(sc * (0.9 + rand() * 0.45), sc * 0.68, sc * (0.85 + rand() * 0.4));
      dummy.updateMatrix();
      stoneInst.setMatrixAt(i, dummy.matrix);
    }
    stoneInst.instanceMatrix.needsUpdate = true;
    stoneInst.computeBoundingSphere();
    group.add(stoneInst);
  }

  // 5. Multi-Part PBR 3D Obstacles with Bump Maps, Physical Clearcoat & Ground Contact Shadows
  const barrelRustTex = trackTex(createRustyBarrelTexture(anisotropy, 'rust'));
  const barrelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: barrelRustTex,
      bumpMap: rockBump,
      bumpScale: 0.04,
      roughness: 0.7,
      metalness: 0.5,
      envMapIntensity: 1.15,
    })
  );
  const barrelBlueTex = trackTex(createRustyBarrelTexture(anisotropy, 'blue'));
  const barrelBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: barrelBlueTex,
      bumpMap: rockBump,
      bumpScale: 0.036,
      roughness: 0.64,
      metalness: 0.54,
      envMapIntensity: 1.15,
    })
  );
  const barrelRimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b2a22,
      roughness: 0.56,
      metalness: 0.68,
    })
  );
  const barrelBlueRimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b3e54,
      roughness: 0.56,
      metalness: 0.66,
    })
  );

  const concreteTex = trackTex(createConcreteBlockTexture(anisotropy));
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: concreteTex,
      bumpMap: rockBump,
      bumpScale: 0.05,
      roughness: 0.92,
      metalness: 0.04,
    })
  );

  const mossAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b7034,
      bumpMap: floorBump,
      bumpScale: 0.04,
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
      bumpMap: vinylBump,
      bumpScale: 0.014,
      roughness: 0.36,
      metalness: 0.08,
      envMapIntensity: 1.15,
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
          bumpMap: vinylBump,
          bumpScale: 0.014,
          roughness: 0.36,
          metalness: 0.08,
          envMapIntensity: 1.15,
        })
      );
      vinylAccentCache.set(accent, m);
    }
    return m;
  };

  // Soft dark-earth ambient occlusion contact shadow mat grounded beneath every cover piece
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x0b0f08,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  const contactDiscGeo = trackGeo(new THREE.CircleGeometry(0.56, 18));
  contactDiscGeo.rotateX(-Math.PI * 0.5);
  const contactRectGeo = trackGeo(new THREE.PlaneGeometry(1.08, 1.08));
  contactRectGeo.rotateX(-Math.PI * 0.5);

  const logMaterials: THREE.Material[] = [barkMat, logEndMat, logEndMat];

  let bunkerIdx = 0;
  for (const b of arena.bunkers) {
    bunkerIdx++;
    const wx = toWorldX(b.x);
    const wz = toWorldZ(b.y);
    const bw = b.w * WORLD_SCALE;
    const bd = b.h * WORLD_SCALE;
    const bh = getBunker3DHeight(b);
    const rotY = -(b.rotation ?? 0);

    const bGroup = new THREE.Group();
    bGroup.position.set(wx, 0, wz);
    bGroup.rotation.y = rotY;

    // Ground contact AO shadow patch so every bunker sits heavily planted in the dirt
    const isRoundBase = b.kind === 'rock' || b.kind === 'barrel' || b.kind === 'circle' || b.kind === 'dorito';
    const aoPatch = new THREE.Mesh(isRoundBase ? contactDiscGeo : contactRectGeo, contactShadowMat);
    aoPatch.position.y = 0.008;
    aoPatch.scale.set(bw, 1, bd);
    bGroup.add(aoPatch);

    if (b.kind === 'rock') {
      // Natural Multi-Lobe Fractured Mossy Granite Boulder Cluster matching circular collision radius bw * 0.5
      const r = bw * 0.5;
      const mainGeo = trackGeo(createOrganicGraniteGeo(r * 0.96, 1, bunkerIdx * 1.9));
      const mainBoulder = new THREE.Mesh(mainGeo, mossyRockMat);
      mainBoulder.scale.set(1.02, (bh * 0.62) / Math.max(0.4, r), 0.94);
      mainBoulder.position.set(0, bh * 0.46, 0);
      mainBoulder.rotation.set(0.16, rand() * Math.PI, 0.12);
      mainBoulder.castShadow = true;
      mainBoulder.receiveShadow = true;
      bGroup.add(mainBoulder);

      const subGeo = trackGeo(createOrganicGraniteGeo(r * 0.54, 1, bunkerIdx * 3.1));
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

      const logGeo = trackGeo(new THREE.CylinderGeometry(logR * 0.94, logR, logLen, 14));
      if (alongX) {
        logGeo.rotateZ(Math.PI * 0.5);
      } else {
        logGeo.rotateX(Math.PI * 0.5);
      }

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

      const stakeH = bh * 0.92;
      const stakeGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.075, stakeH, 7));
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
      // GPU-Instanced Open-Slatted Weathered Wooden Shipping Pallets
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
      // Tactical Cluster of Weathered Rusty Brown & Faded Slate-Blue 55-Gallon Oil Drums
      const clusterR = bw * 0.5;
      const drumR = Math.min(0.46, clusterR * 0.52);
      const drumOffsets: Array<[number, number, number, boolean]> = [
        [-drumR * 0.9, -drumR * 0.45, 1.0, false],
        [drumR * 0.9, -drumR * 0.4, 0.98, true],
        [0, drumR * 0.85, 1.03, rand() > 0.45],
      ];
      const drumGeo = trackGeo(new THREE.CylinderGeometry(drumR, drumR, bh, 18));
      const hoopGeo = trackGeo(new THREE.TorusGeometry(drumR + 0.015, 0.02, 6, 18));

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
      // Heavy Raw Poured Concrete Slab / Fortification Wall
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
        trackGeo(new THREE.CylinderGeometry(radius * 0.88, radius, cylH, 22)),
        vMat
      );
      body.position.y = cylH * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      bGroup.add(body);

      const dome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(radius * 0.88, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
        vMat
      );
      dome.scale.y = 0.45;
      dome.position.y = cylH;
      dome.castShadow = true;
      dome.receiveShadow = true;
      bGroup.add(dome);
    } else if (b.kind === 'dorito') {
      // Two-Tone Yellow & Royal-Blue Tapered Inflatable Tournament Pillow / Dorito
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
        trackGeo(new THREE.SphereGeometry(r * 0.42, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
        vMat
      );
      pillowCap.scale.set(1.0, 0.55, 1.0);
      pillowCap.position.y = bh * 0.86;
      pillowCap.castShadow = true;
      pillowCap.receiveShadow = true;
      bGroup.add(pillowCap);
    } else if (b.kind === 'snake') {
      // Lying Horizontal Yellow & Royal-Blue Inflatable Tube Bunker
      const vMat = getVinylMat(b.accentColor);
      const alongX = bw >= bd;
      const len = Math.max(0.9, (alongX ? bw : bd) - 0.55);
      const tubeR = Math.min(0.56, bh * 0.48);

      const tube = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(tubeR, len, 10, 18)),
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
      // Tapered Two-Tone Yellow & Royal-Blue Standing Inflatable Tournament Pillow Bunker
      const vMat = getVinylMat(b.accentColor);
      const bodyGeo = trackGeo(new THREE.BoxGeometry(bw, bh * 0.86, bd, 3, 5, 3));
      const pos = bodyGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const py = pos.getY(i);
        const hNorm = (py + bh * 0.43) / (bh * 0.86);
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
        trackGeo(new THREE.CylinderGeometry(bd * 0.42, bd * 0.46, bw * 0.72, 16)),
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
    skyTexture,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}

