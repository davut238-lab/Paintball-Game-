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
  createBirchBarkTexture,
  createBrushwoodCamoTexture,
  createCableSpoolTexture,
  createCarbonFiberTexture,
  createConcreteBlockTexture,
  createCorrugatedMetalTexture,
  createFabricBumpMap,
  createForestFernTexture,
  createForestFloorBumpMap,
  createGrassBladeTexture,
  createHeadwrapTexture,
  createLeafCanopyVolumeTexture,
  createLogEndTexture,
  createMarkerBodyTexture,
  createMossyRockTexture,
  createMountainSlopeTexture,
  createNaturalSkyTexture,
  createNettingTexture,
  createOperatorFaceTexture,
  createPaintballArmPadTexture,
  createPaintballJerseyTexture,
  createPaintballPantsTexture,
  createPaintSplatteredWoodTexture,
  createParkBannerTexture,
  createPineBoughTexture,
  createRockBumpMap,
  createRustyBarrelTexture,
  createSunbeamTexture,
  createTerrainDetailTexture,
  createTreeBarkBumpMap,
  createTreeBarkTexture,
  createVinylBunkerTexture,
  createWhitewashedPineBarkTexture,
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
  if (b.kind === 'hut') return 2.58;
  if (b.kind === 'shield') return 1.78;
  if (b.kind === 'spool') return 1.18;
  if (b.kind === 'tires') return 1.18;
  if (b.kind === 'tree') return 6.0;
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
  pelvisGroup: THREE.Group;
  upperBody: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftFoot: THREE.Group;
  rightFoot: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  weaponPivot: THREE.Group;
  weaponGripRight: THREE.Vector3;
  weaponGripLeft: THREE.Vector3;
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
  // 1. ORGANICALLY SCULPTED ANATOMICAL LEGS, SEAMLESS JOINTS & CURVED CLEATS
  //    Exact IK bone lengths: L1 (hip->knee) = 0.42m, L2 (knee->ankle) = 0.40m, sole = -0.088m
  // =========================================================================
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.118, 0.91, 0);

    // Organically curved 10-ring anatomical thigh (glute-hip dome -> sculpted quadriceps/hamstring S-curve -> rounded knee condyle)
    const thighGeo = trackGeo(
      createSculptedLoftGeometry(
        [
          { y: -0.455, rx: 0.056, rz: 0.058, cz: 0.002 },
          { y: -0.42, rx: 0.068, rz: 0.072, cz: -0.002, foldAmp: 0.025, foldFreq: 4 },
          { y: -0.35, rx: 0.077, rz: 0.082, cz: -0.008, foldAmp: 0.032, foldFreq: 4 },
          { y: -0.26, rx: 0.09, rz: 0.098, cz: -0.013, flatFront: 0.06, foldAmp: 0.026, foldFreq: 3 },
          { y: -0.16, rx: 0.102, rz: 0.109, cz: -0.006, foldAmp: 0.02, foldFreq: 3 },
          { y: -0.07, rx: 0.108, rz: 0.114, cz: 0.007, foldAmp: 0.015, foldFreq: 3 },
          { y: 0.01, rx: 0.101, rz: 0.106, cz: 0.014 },
          { y: 0.055, rx: 0.076, rz: 0.082, cz: 0.01 },
          { y: 0.082, rx: 0.036, rz: 0.04, cz: 0.004 },
        ],
        16
      )
    );
    const thighMesh = new THREE.Mesh(thighGeo, pantsMat);
    thighMesh.castShadow = true;
    hip.add(thighMesh);

    // Articulated Organic Knee Joint & Curvilinear Calf/Shin
    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    // Seamless rounded knee joint capsule bridging thigh & calf continuously even during deep 120° bends
    const kneeJointGeo = trackGeo(
      createSculptedLoftGeometry(
        [
          { y: -0.062, rx: 0.062, rz: 0.066, cz: 0.004 },
          { y: -0.025, rx: 0.068, rz: 0.074, cz: -0.004 },
          { y: 0.014, rx: 0.069, rz: 0.073, cz: -0.006 },
          { y: 0.052, rx: 0.056, rz: 0.058, cz: 0.002 },
        ],
        14
      )
    );
    const kneeJointMesh = new THREE.Mesh(kneeJointGeo, pantsMat);
    knee.add(kneeJointMesh);

    // Organically curved 9-ring anatomical calf (gastrocnemius muscle swell -> curved shin -> slim Achilles taper -> ankle ball)
    const calfGeo = trackGeo(
      createSculptedLoftGeometry(
        [
          { y: -0.408, rx: 0.042, rz: 0.045, cz: 0.002 },
          { y: -0.37, rx: 0.047, rz: 0.052, cz: 0.003, foldAmp: 0.028, foldFreq: 5 }, // Snug jogger ankle cuff
          { y: -0.31, rx: 0.055, rz: 0.062, cz: 0.009, foldAmp: 0.038, foldFreq: 5 }, // Achilles tendon curve
          { y: -0.22, rx: 0.071, rz: 0.082, cz: 0.019, foldAmp: 0.024, foldFreq: 4 }, // Full gastrocnemius calf belly
          { y: -0.14, rx: 0.077, rz: 0.088, cz: 0.021, flatFront: 0.08 },             // Upper calf peak
          { y: -0.07, rx: 0.072, rz: 0.078, cz: 0.011 },
          { y: 0.005, rx: 0.067, rz: 0.071, cz: -0.002 },
          { y: 0.048, rx: 0.046, rz: 0.049, cz: 0.0 },
        ],
        16
      )
    );
    const calfMesh = new THREE.Mesh(calfGeo, pantsMat);
    calfMesh.castShadow = true;
    knee.add(calfMesh);

    // Articulated hard-shell tactical polymer knee pad + twin wrap-around retention straps
    const kneePadParts: THREE.BufferGeometry[] = [
      // Outer padded neoprene base
      bakeTransform(
        createSculptedLoftGeometry(
          [
            { y: -0.078, rx: 0.048, rz: 0.028, cz: -0.004 },
            { y: -0.03, rx: 0.068, rz: 0.04, cz: -0.012 },
            { y: 0.018, rx: 0.066, rz: 0.038, cz: -0.01 },
            { y: 0.06, rx: 0.045, rz: 0.024, cz: -0.002 },
          ],
          12
        ),
        [0, -0.015, -0.05]
      ),
      // Molded hard-shell X-cap polymer knee shield
      bakeTransform(new THREE.BoxGeometry(0.088, 0.092, 0.024), [0, -0.014, -0.082], [0.1, 0, 0]),
      // Upper & lower elastic retention straps wrapping cleanly around the calf/knee
      bakeTransform(new THREE.CylinderGeometry(0.074, 0.074, 0.018, 14, 1, true), [0, 0.032, 0.004]),
      bakeTransform(new THREE.CylinderGeometry(0.072, 0.072, 0.018, 14, 1, true), [0, -0.062, 0.008]),
    ];
    const kneePadMesh = new THREE.Mesh(trackGeo(mergePartGeos(kneePadParts)), rigBlackMat);
    kneePadMesh.castShadow = true;
    knee.add(kneePadMesh);

    // Organically Sculpted Ankle Joint & Curvilinear Low-Profile Paintball Cleat grounded at y = -0.088
    const foot = new THREE.Group();
    foot.position.set(0, -0.4, 0);
    knee.add(foot);

    const cleatParts: THREE.BufferGeometry[] = [
      // Rounded anatomical ankle malleolus collar bridging jogger cuff into cleat smoothly
      createSculptedLoftGeometry(
        [
          { y: -0.058, rx: 0.053, rz: 0.064, cz: 0.004 },
          { y: -0.012, rx: 0.048, rz: 0.057, cz: 0.004 },
          { y: 0.032, rx: 0.048, rz: 0.054, cz: 0.003 },
          { y: 0.062, rx: 0.036, rz: 0.04, cz: 0.002 },
        ],
        14
      ),
      // Streamlined ergonomic athletic cleat upper & rounded curved toe box extending forward (-Z)
      bakeTransform(
        createSculptedLoftGeometry(
          [
            { y: -0.125, rx: 0.036, rz: 0.025, cz: 0.008 }, // Curved athletic toe tip
            { y: -0.075, rx: 0.052, rz: 0.038, cz: 0.002 }, // Forefoot flex zone
            { y: 0.005, rx: 0.054, rz: 0.048, cz: -0.006 }, // Midfoot arch
            { y: 0.085, rx: 0.053, rz: 0.047, cz: -0.003 }, // Rounded heel counter
            { y: 0.118, rx: 0.038, rz: 0.034, cz: 0.002 },
          ],
          14
        ),
        [0, -0.048, -0.046],
        [Math.PI * 0.5, 0, 0]
      ),
      // Organically contoured arched athletic turf outsole (flat contact tread at y = -0.088)
      bakeTransform(
        createSculptedLoftGeometry(
          [
            { y: -0.128, rx: 0.04, rz: 0.012 },
            { y: -0.06, rx: 0.055, rz: 0.015 },
            { y: 0.015, rx: 0.048, rz: 0.014, cz: 0.003 }, // Subtle ergonomic arch curve
            { y: 0.095, rx: 0.054, rz: 0.016 },
            { y: 0.122, rx: 0.038, rz: 0.012 },
          ],
          12
        ),
        [0, -0.075, -0.046],
        [Math.PI * 0.5, 0, 0]
      ),
    ];
    const cleatMesh = new THREE.Mesh(trackGeo(mergePartGeos(cleatParts)), cleatMat);
    cleatMesh.castShadow = true;
    foot.add(cleatMesh);

    // Curved team-colored heel stabilizer wrap & aerodynamic side trim
    const cleatAccent = new THREE.Mesh(
      trackGeo(
        bakeTransform(
          createSculptedLoftGeometry(
            [
              { y: -0.068, rx: 0.057, rz: 0.014 },
              { y: 0.02, rx: 0.058, rz: 0.016 },
              { y: 0.098, rx: 0.056, rz: 0.018 },
            ],
            12
          ),
          [0, -0.062, -0.025],
          [Math.PI * 0.5, 0, 0]
        )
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
  // 2. INDEPENDENT PELVIS GROUP (HIP SWAY/TWIST/SPRING) -> COUNTER-ROTATING UPPER SPINE
  // =========================================================================
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.9, 0);
  root.add(pelvisGroup);

  // Organically sculpted anatomical pelvis & glute bridge (rotates independently with hip gait!)
  const pelvisGeo = trackGeo(
    createSculptedLoftGeometry(
      [
        { y: -0.095, rx: 0.126, rz: 0.092, cz: 0.012 },
        { y: -0.04, rx: 0.178, rz: 0.126, cz: 0.02, foldAmp: 0.02, foldFreq: 5 },
        { y: 0.03, rx: 0.188, rz: 0.134, cz: 0.016, flatFront: 0.12 },
        { y: 0.095, rx: 0.178, rz: 0.125, cz: 0.008 },
        { y: 0.145, rx: 0.165, rz: 0.115, cz: 0.004 },
      ],
      18
    )
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvisMesh.castShadow = true;
  pelvisGroup.add(pelvisMesh);

  // Athletic waist belt & rear 4-pod speedball harness attached to pelvis so pods sway naturally with hips!
  const hipBeltParts: THREE.BufferGeometry[] = [
    createSculptedLoftGeometry(
      [
        { y: 0.088, rx: 0.188, rz: 0.136, cz: 0.006 },
        { y: 0.162, rx: 0.184, rz: 0.132, cz: 0.004 },
      ],
      16
    ),
    bakeTransform(new THREE.BoxGeometry(0.058, 0.044, 0.022), [0, 0.126, -0.136]),
    bakeTransform(new THREE.CapsuleGeometry(0.026, 0.165, 5, 10), [-0.084, 0.155, 0.172], [0.12, 0, 0]),
    bakeTransform(new THREE.CapsuleGeometry(0.026, 0.165, 5, 10), [-0.028, 0.155, 0.178], [0.12, 0, 0]),
    bakeTransform(new THREE.CapsuleGeometry(0.026, 0.165, 5, 10), [0.028, 0.155, 0.178], [0.12, 0, 0]),
    bakeTransform(new THREE.CapsuleGeometry(0.026, 0.165, 5, 10), [0.084, 0.155, 0.172], [0.12, 0, 0]),
  ];
  pelvisGroup.add(new THREE.Mesh(trackGeo(mergePartGeos(hipBeltParts)), rigBlackMat));

  const podCapParts: THREE.BufferGeometry[] = [
    bakeTransform(new THREE.SphereGeometry(0.027, 10, 8), [-0.084, 0.252, 0.184], [0.12, 0, 0], [1, 0.55, 1]),
    bakeTransform(new THREE.SphereGeometry(0.027, 10, 8), [-0.028, 0.252, 0.19], [0.12, 0, 0], [1, 0.55, 1]),
    bakeTransform(new THREE.SphereGeometry(0.027, 10, 8), [0.028, 0.252, 0.19], [0.12, 0, 0], [1, 0.55, 1]),
    bakeTransform(new THREE.SphereGeometry(0.027, 10, 8), [0.084, 0.252, 0.184], [0.12, 0, 0], [1, 0.55, 1]),
  ];
  pelvisGroup.add(new THREE.Mesh(trackGeo(mergePartGeos(podCapParts)), maskAccentMat));

  // Upper Torso & Shoulder Spine Group (pivots at lumbar/waist inside pelvisGroup for true Hip/Shoulder Counter-Rotation!)
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0, 0);
  pelvisGroup.add(upperBody);

  // Athletic human S-curved upper torso wearing vibrant sublimated pro paintball jersey
  const torsoGeo = trackGeo(
    createSculptedLoftGeometry(
      [
        { y: 0.085, rx: 0.168, rz: 0.118, cz: 0.006, foldAmp: 0.024, foldFreq: 6 },
        { y: 0.195, rx: 0.173, rz: 0.124, cz: 0.002, flatFront: 0.14, foldAmp: 0.022, foldFreq: 5 },
        { y: 0.33, rx: 0.202, rz: 0.139, cz: -0.008, flatFront: 0.15, flatBack: 0.1 },
        { y: 0.46, rx: 0.232, rz: 0.147, cz: -0.012, flatFront: 0.17, flatBack: 0.12 },
        { y: 0.545, rx: 0.234, rz: 0.134, cz: -0.006, flatFront: 0.14 },
        { y: 0.602, rx: 0.172, rz: 0.104, cz: 0.0 },
        { y: 0.638, rx: 0.094, rz: 0.088, cz: 0.002 },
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
  const neckProtectorMesh = new THREE.Mesh(neckProtectorGeo, headwrapMat);
  upperBody.add(neckProtectorMesh);

  // Detailed Tactical Plate-Carrier Assault Vest (Hücum Yeleği) — Ballistic Plates, MOLLE Rows, Side Cummerbund & Radio
  const vestMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: team === 'blue' ? 0x2c332d : 0x353028,
      roughness: 0.84,
      metalness: 0.08,
    })
  );
  const plateCarrierParts: THREE.BufferGeometry[] = [
    // Front contoured ballistic SAPI plate panel
    bakeTransform(new THREE.BoxGeometry(0.285, 0.34, 0.048), [0, 0.385, -0.145], [0.05, 0, 0]),
    // Upper tapered chest bib over sternum
    bakeTransform(new THREE.BoxGeometry(0.215, 0.095, 0.042), [0, 0.525, -0.132], [0.16, 0, 0]),
    // Rear ballistic backplate panel + hydration/drag handle bar
    bakeTransform(new THREE.BoxGeometry(0.28, 0.35, 0.048), [0, 0.395, 0.142], [-0.04, 0, 0]),
    bakeTransform(new THREE.BoxGeometry(0.11, 0.024, 0.028), [0, 0.555, 0.155]),
    // Padded assault-vest shoulder yokes wrapping over trapezius
    bakeTransform(new THREE.BoxGeometry(0.072, 0.032, 0.275), [0.125, 0.576, -0.004], [0.04, 0, -0.2]),
    bakeTransform(new THREE.BoxGeometry(0.072, 0.032, 0.275), [-0.125, 0.576, -0.004], [0.04, 0, 0.2]),
    // Wrap-around MOLLE side cummerbund panels
    bakeTransform(new THREE.BoxGeometry(0.034, 0.17, 0.275), [0.195, 0.305, -0.002]),
    bakeTransform(new THREE.BoxGeometry(0.034, 0.17, 0.275), [-0.195, 0.305, -0.002]),
    // Side utility / medical IFAK pouch on right hip cummerbund
    bakeTransform(new THREE.BoxGeometry(0.056, 0.125, 0.092), [0.214, 0.295, 0.03]),
    // Left-chest tactical PRC comms radio + whip antenna
    bakeTransform(new THREE.BoxGeometry(0.058, 0.125, 0.046), [-0.155, 0.395, -0.132], [0, 0.28, 0]),
  ];
  const plateCarrierMesh = new THREE.Mesh(trackGeo(mergePartGeos(plateCarrierParts)), vestMat);
  plateCarrierMesh.castShadow = true;
  upperBody.add(plateCarrierMesh);

  // Dark MOLLE webbing straps, triple mag pouches, quick-release buckles & radio whip antenna
  const chestRigParts: THREE.BufferGeometry[] = [
    // Front MOLLE horizontal PALS webbing rows
    bakeTransform(new THREE.BoxGeometry(0.27, 0.02, 0.016), [0, 0.445, -0.171], [0.05, 0, 0]),
    bakeTransform(new THREE.BoxGeometry(0.27, 0.02, 0.016), [0, 0.395, -0.173], [0.05, 0, 0]),
    // Upper chest Velcro admin pouch
    bakeTransform(new THREE.BoxGeometry(0.165, 0.068, 0.026), [0, 0.485, -0.162], [0.1, 0, 0]),
    // Quick-release polymer shoulder buckles
    bakeTransform(new THREE.BoxGeometry(0.052, 0.054, 0.032), [0.116, 0.495, -0.146], [-0.06, 0.12, 0.04]),
    bakeTransform(new THREE.BoxGeometry(0.052, 0.054, 0.032), [-0.116, 0.495, -0.146], [-0.06, -0.12, -0.04]),
    // Triple front MOLLE magazine pouches
    bakeTransform(new THREE.BoxGeometry(0.258, 0.142, 0.054), [0, 0.282, -0.172], [0.06, 0, 0]),
    bakeTransform(new THREE.BoxGeometry(0.264, 0.022, 0.06), [0, 0.318, -0.176], [0.06, 0, 0]),
    bakeTransform(new THREE.BoxGeometry(0.264, 0.022, 0.06), [0, 0.246, -0.168], [0.06, 0, 0]),
    // Flexible tactical radio whip antenna rising past left shoulder
    bakeTransform(new THREE.CylinderGeometry(0.004, 0.006, 0.28, 6), [-0.158, 0.575, -0.122], [-0.12, 0, 0.08]),
  ];
  const chestRigMesh = new THREE.Mesh(trackGeo(mergePartGeos(chestRigParts)), rigBlackMat);
  chestRigMesh.castShadow = true;
  upperBody.add(chestRigMesh);

  // 3 Exposed Magfed Magazines sticking up from the front plate-carrier pouches
  const magBodyParts: THREE.BufferGeometry[] = [
    bakeTransform(new THREE.BoxGeometry(0.046, 0.125, 0.032), [-0.074, 0.368, -0.176], [0.09, 0.06, 0.08]),
    bakeTransform(new THREE.BoxGeometry(0.046, 0.125, 0.032), [0.0, 0.371, -0.18], [0.09, 0, 0]),
    bakeTransform(new THREE.BoxGeometry(0.046, 0.125, 0.032), [0.074, 0.368, -0.176], [0.09, -0.06, -0.08]),
  ];
  const magBodyMesh = new THREE.Mesh(trackGeo(mergePartGeos(magBodyParts)), magBodyMat);
  upperBody.add(magBodyMesh);

  // High-visibility team identification Velcro chest patch + magazine pull tabs + rear backplate patch
  const rigAccentParts: THREE.BufferGeometry[] = [
    bakeTransform(new THREE.BoxGeometry(0.115, 0.036, 0.012), [0, 0.488, -0.177], [0.1, 0, 0]),
    bakeTransform(new THREE.BoxGeometry(0.125, 0.042, 0.012), [0, 0.475, 0.168], [-0.04, 0, 0]),
    bakeTransform(new THREE.BoxGeometry(0.048, 0.022, 0.034), [-0.077, 0.408, -0.179], [0.09, 0.06, 0.08]),
    bakeTransform(new THREE.BoxGeometry(0.048, 0.022, 0.034), [0.0, 0.411, -0.183], [0.09, 0, 0]),
    bakeTransform(new THREE.BoxGeometry(0.048, 0.022, 0.034), [0.077, 0.408, -0.179], [0.09, -0.06, -0.08]),
  ];
  upperBody.add(new THREE.Mesh(trackGeo(mergePartGeos(rigAccentParts)), maskAccentMat));

  // =========================================================================
  // 3. HUMAN HEAD, TACTICAL FAST HELMET SHELL & PROTECTIVE THERMAL PAINTBALL MASK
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

  // Matte-Olive / Charcoal Tactical FAST Ballistic Helmet Shell + Side ARC Rails + NVG Shroud Mount
  const helmetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: team === 'blue' ? 0x2b342c : 0x363128,
      roughness: 0.62,
      metalness: 0.16,
    })
  );
  const helmetShellParts: THREE.BufferGeometry[] = [
    // Contoured high-cut ballistic helmet dome
    bakeTransform(
      new THREE.SphereGeometry(0.116, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      [0, 0.038, 0.006],
      [-0.08, 0, 0],
      [0.94, 1.0, 1.08]
    ),
    // Swept helmet brow brim shading the thermal goggles
    bakeTransform(
      new THREE.TorusGeometry(0.106, 0.013, 8, 18),
      [0, 0.056, 0.002],
      [Math.PI * 0.46, 0, 0],
      [0.95, 1.08, 1.0]
    ),
    // Lower occipital nape shell protecting back of skull
    bakeTransform(
      new THREE.CylinderGeometry(0.106, 0.098, 0.078, 14, 1, false, -Math.PI * 0.44, Math.PI * 0.88),
      [0, 0.012, 0.014],
      [0, 0, 0],
      [0.95, 1.0, 1.08]
    ),
    // Front NVG mounting shroud on forehead of helmet
    bakeTransform(new THREE.BoxGeometry(0.044, 0.048, 0.018), [0, 0.094, -0.112], [-0.26, 0, 0]),
    // Left & right tactical ARC accessory side rails
    bakeTransform(new THREE.BoxGeometry(0.016, 0.026, 0.115), [0.108, 0.048, -0.006], [0, -0.06, 0]),
    bakeTransform(new THREE.BoxGeometry(0.016, 0.026, 0.115), [-0.108, 0.048, -0.006], [0, 0.06, 0]),
    // Rear helmet battery / counterweight pouch
    bakeTransform(new THREE.BoxGeometry(0.076, 0.048, 0.03), [0, 0.028, 0.124], [0.12, 0, 0]),
  ];
  const helmetMesh = new THREE.Mesh(trackGeo(mergePartGeos(helmetShellParts)), helmetMat);
  helmetMesh.castShadow = true;
  headGroup.add(helmetMesh);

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
  // 4. ARTICULATED ORGANIC 2-BONE IK ARMS (DELTOIDS, SHORT SLEEVES, PADDED ELBOWS & GLOVES) + MARKER
  //    Exact IK arm bone lengths: U (shoulder->elbow) = 0.275m, F (elbow->wrist/grip) = 0.265m
  // =========================================================================
  const buildArticulatedArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.228, 0.515, -0.008);

    // Organically sculpted deltoid cap & curved short-sleeve jersey upper arm (biceps/triceps contour, -Y axis)
    const upperArmGeo = trackGeo(
      createSculptedLoftGeometry(
        [
          { y: -0.255, rx: 0.048, rz: 0.051, cz: 0.003, foldAmp: 0.032, foldFreq: 4 }, // Short-sleeve jersey cuff above elbow
          { y: -0.18, rx: 0.056, rz: 0.06, cz: -0.005, foldAmp: 0.025, foldFreq: 4 },  // Biceps/triceps contour
          { y: -0.1, rx: 0.064, rz: 0.068, cz: -0.003 },
          { y: -0.025, rx: 0.072, rz: 0.074, cz: 0.002 },                              // Full sculpted deltoid shoulder cap
          { y: 0.032, rx: 0.064, rz: 0.066, cz: 0.002 },
          { y: 0.068, rx: 0.034, rz: 0.036, cz: 0.0 },
        ],
        14
      )
    );
    const upperArmMesh = new THREE.Mesh(upperArmGeo, jerseyMat);
    upperArmMesh.castShadow = true;
    shoulder.add(upperArmMesh);

    // Articulated Organic Elbow Joint & Padded "X" Compression Forearm
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.275, 0);
    shoulder.add(elbow);

    // Organically contoured black padded elbow joint & curved forearm compression sleeve (-Y axis down to wrist)
    const forearmGeo = trackGeo(
      createSculptedLoftGeometry(
        [
          { y: -0.268, rx: 0.034, rz: 0.037, cz: 0.001 },                              // Tapered athletic wrist
          { y: -0.21, rx: 0.041, rz: 0.045, cz: -0.003, foldAmp: 0.02, foldFreq: 4 },
          { y: -0.125, rx: 0.051, rz: 0.055, cz: -0.006, foldAmp: 0.022, foldFreq: 4 }, // Brachioradialis forearm swell
          { y: -0.045, rx: 0.055, rz: 0.058, cz: 0.003 },                              // Padded elbow guard
          { y: 0.022, rx: 0.054, rz: 0.056, cz: 0.005 },                               // Seamless rounded olecranon elbow joint
          { y: 0.062, rx: 0.044, rz: 0.046, cz: 0.002 },                               // Tucks cleanly inside jersey short sleeve!
        ],
        14
      )
    );
    const forearmMesh = new THREE.Mesh(forearmGeo, armPadMat);
    forearmMesh.castShadow = true;
    elbow.add(forearmMesh);

    // Organically contoured matte-black padded paintball glove gripping at wrist (-0.265)
    const gloveGeo = trackGeo(
      mergePartGeos([
        bakeTransform(
          createSculptedLoftGeometry(
            [
              { y: -0.045, rx: 0.032, rz: 0.024, cz: -0.006 }, // Curled fingers around grip
              { y: -0.01, rx: 0.038, rz: 0.031, cz: -0.004 },  // Knuckle guard
              { y: 0.028, rx: 0.036, rz: 0.032, cz: 0.0 },     // Palm & wrist cuff
              { y: 0.052, rx: 0.031, rz: 0.03, cz: 0.0 },
            ],
            12
          ),
          [0, -0.275, -0.008]
        ),
        bakeTransform(
          new THREE.CapsuleGeometry(0.013, 0.032, 4, 8),
          [-side * 0.024, -0.285, -0.022],
          [0.45, 0, side * 0.45]
        ),
      ])
    );
    const gloveMesh = new THREE.Mesh(gloveGeo, rigBlackMat);
    elbow.add(gloveMesh);

    return { shoulder, elbow };
  };

  const leftArmBuilt = buildArticulatedArm(-1);
  const rightArmBuilt = buildArticulatedArm(1);
  upperBody.add(leftArmBuilt.shoulder, rightArmBuilt.shoulder);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, 0.51, -0.03);
  upperBody.add(weaponPivot);

  // Merged Tactical 3D Paintball Marker (Receiver + Foregrip + Barrel(s) + Electronic Hopper + HPA Tank)
  const barrelLen = weaponId === 'sniper' ? 0.56 : 0.42;
  const gx = 0.13;
  const gy = -0.018;
  const gz = -0.37;
  const weaponGripRight = new THREE.Vector3(gx, gy - 0.078, gz + 0.052);
  const weaponGripLeft = new THREE.Vector3(gx - 0.012, gy - 0.072, gz - 0.092);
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
    pelvisGroup,
    upperBody,
    headGroup,
    leftLeg: leftLegBuilt.hip,
    rightLeg: rightLegBuilt.hip,
    leftKnee: leftLegBuilt.knee,
    rightKnee: rightLegBuilt.knee,
    leftFoot: leftLegBuilt.foot,
    rightFoot: rightLegBuilt.foot,
    leftShoulder: leftArmBuilt.shoulder,
    rightShoulder: rightArmBuilt.shoulder,
    leftElbow: leftArmBuilt.elbow,
    rightElbow: rightArmBuilt.elbow,
    weaponPivot,
    weaponGripRight,
    weaponGripLeft,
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
  radialSegs = 12
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(topR, bottomR, height, radialSegs, 3, true);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const hNorm = Math.max(0, Math.min(1, (y + height * 0.5) / height));
    const skirtWeight = Math.max(0, 1 - hNorm);
    const scallop =
      1 +
      Math.sin(ang * 7 + height * 1.4) * 0.16 * skirtWeight +
      Math.cos(ang * 11 - topR * 3.1) * 0.08 * skirtWeight;
    const droop = -Math.pow(Math.max(0, skirtWeight), 1.8) * (0.3 + Math.abs(Math.sin(ang * 5)) * 0.24);
    pos.setX(i, x * scallop);
    pos.setZ(i, z * scallop);
    pos.setY(i, y + droop);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper: Builds a sculpted multi-lobe 3D volumetric broadleaf canopy cluster
 * (eliminates flat paper-card edges while keeping draw calls ultra-low via InstancedMesh!).
 */
function createOrganicCanopyClusterGeo(seed: number, baseScale = 1.0): THREE.BufferGeometry {
  const lobes: Array<{ pos: [number, number, number]; rad: number; scl: [number, number, number] }> = [
    { pos: [0.0, 0.25, 0.0], rad: 1.85 * baseScale, scl: [1.18, 0.86, 1.12] },
    { pos: [1.25 * baseScale, -0.05, 0.55 * baseScale], rad: 1.38 * baseScale, scl: [1.08, 0.82, 1.05] },
    { pos: [-1.18 * baseScale, 0.05, 0.65 * baseScale], rad: 1.32 * baseScale, scl: [1.05, 0.85, 1.08] },
    { pos: [0.25 * baseScale, 0.0, -1.2 * baseScale], rad: 1.35 * baseScale, scl: [1.12, 0.82, 1.0] },
    { pos: [-0.35 * baseScale, 0.92 * baseScale, -0.18 * baseScale], rad: 1.18 * baseScale, scl: [1.06, 0.88, 1.06] },
  ];

  const parts: THREE.BufferGeometry[] = [];
  for (let l = 0; l < lobes.length; l++) {
    const lb = lobes[l];
    const g = new THREE.IcosahedronGeometry(lb.rad, 1);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n =
        1 +
        Math.sin(vx * 2.1 + seed + l * 1.7) * 0.12 +
        Math.cos(vz * 2.3 - vy * 1.9 + l) * 0.1;
      pos.setXYZ(i, vx * n * lb.scl[0] + lb.pos[0], vy * n * lb.scl[1] + lb.pos[1], vz * n * lb.scl[2] + lb.pos[2]);
    }
    g.computeVertexNormals();
    parts.push(g);
  }
  const merged = mergePartGeos(parts);
  merged.computeBoundingSphere();
  return merged;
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

  // Realistic asymmetric mountain-valley terrain height function:
  // Keeps playable field + outer paintball park staging apron (~9m) flat and grounded,
  // then rolls naturally into asymmetric multi-octave forested hills & rocky ridges (zero artificial bowl!)
  const apronHalfX = fieldW * 0.5 + 8.5;
  const apronHalfZ = fieldD * 0.5 + 8.5;
  const getValleyHeight = (x: number, z: number): number => {
    const ox = Math.max(0, Math.abs(x) - apronHalfX);
    const oz = Math.max(0, Math.abs(z) - apronHalfZ);
    const edgeDist = Math.hypot(ox, oz);
    if (edgeDist <= 0.01) return 0;

    // Smooth S-curve transition out of the graded paintball park staging pad
    const t = Math.min(1, edgeDist / 78);
    const smooth = t * t * (3 - 2 * t);
    const nearBlend = Math.min(1, edgeDist / 16);

    // Asymmetric directional slope (taller pine hills to North/West, gentler forested valley to South/East)
    const dirWeight = 0.78 + 0.34 * Math.sin(Math.atan2(z, x) + phaseSeed * 0.6);

    // Multi-octave rotated FBM + ridged hill octaves for natural geological relief
    const ridge1 = 1 - Math.abs(Math.sin(x * 0.028 + z * 0.019 + phaseSeed));
    const ridge2 = 1 - Math.abs(Math.cos(x * 0.049 - z * 0.037 + phaseSeed * 1.3));
    const fbmMid =
      (Math.sin(x * 0.073 + z * 0.061 + phaseSeed) * 0.55 +
        Math.cos(x * 0.11 - z * 0.088 - phaseSeed * 0.5) * 0.45) *
      nearBlend *
      2.6;
    const micro =
      Math.sin(x * 0.19 + z * 0.14) * Math.cos(z * 0.21 - x * 0.13) * nearBlend * 0.55;

    const baseLift = smooth * (12.5 * dirWeight + ridge1 * 11.5 + ridge2 * 5.8);
    return Math.max(0, baseLift + fbmMid + micro);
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

  // Authentic Turkish pine-forest paintball park PBR materials (shared across outer grove & in-field bunkers)
  const whitewashedBarkTex = trackTex(createWhitewashedPineBarkTexture(anisotropy));
  const whitewashedBarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: whitewashedBarkTex,
      bumpMap: barkBump,
      bumpScale: 0.065,
      roughness: 0.93,
      metalness: 0.01,
    })
  );
  const splatWoodTex = trackTex(createPaintSplatteredWoodTexture(anisotropy, false));
  const splatWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: splatWoodTex,
      bumpMap: barkBump,
      bumpScale: 0.042,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const logWallTex = trackTex(createPaintSplatteredWoodTexture(anisotropy, true));
  const logWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: logWallTex,
      bumpMap: barkBump,
      bumpScale: 0.055,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const cableSpoolTex = trackTex(createCableSpoolTexture(anisotropy));
  const cableSpoolMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: cableSpoolTex,
      bumpMap: barkBump,
      bumpScale: 0.045,
      roughness: 0.9,
      metalness: 0.03,
    })
  );
  const brushwoodTex = trackTex(createBrushwoodCamoTexture(anisotropy));
  const brushwoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: brushwoodTex,
      bumpMap: floorBump,
      bumpScale: 0.085,
      roughness: 0.97,
      metalness: 0.0,
    })
  );
  const sharedTireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2024,
      bumpMap: rockBump,
      bumpScale: 0.025,
      roughness: 0.89,
      metalness: 0.06,
    })
  );
  const pineBoughTex = trackTex(createPineBoughTexture(anisotropy));
  const pineFoliageMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: pineBoughTex,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.9,
      metalness: 0.0,
    })
  );
  const sharedPineTierGeos = [
    trackGeo(createOrganicPineTierGeo(0.7, 2.85, 2.8, 12)),
    trackGeo(createOrganicPineTierGeo(0.55, 2.5, 2.7, 12)),
    trackGeo(createOrganicPineTierGeo(0.4, 2.05, 2.5, 10)),
    trackGeo(createOrganicPineTierGeo(0.24, 1.55, 2.3, 10)),
    trackGeo(createOrganicPineTierGeo(0.05, 1.0, 2.0, 10)),
  ];

  // 0. Natural Sun-Aligned 2K Sky Dome + Two Layered Textured Alpine Mountain Ranges (outdoor arenas)
  if (!isIndoor) {
    // Horizon colors matched 1:1 with engine.ts scene.fog so distant ranges melt seamlessly into sky haze
    const skyColors: [string, string, string, string, string] = isSunset
      ? ['#24375C', '#6E6185', '#DF986A', '#2B3325', '#FFE2A0']
      : arena.id === 'woodland_fort'
        ? ['#28598A', '#679BC0', '#C2D7DC', '#263622', '#FFF5D8']
        : arena.id === 'pro_speedball'
          ? ['#1B58A6', '#589BE0', '#CBE2F2', '#2E4A29', '#FFFCE8']
          : ['#215CA6', '#619FD8', '#CDDDE2', '#2D3B24', '#FFF5D6'];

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
    const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(290, 44, 26)), skyMat);
    group.add(skyDome);

    // Textured Stratified Mountain Slope Material for both parallax mountain ranges
    const mountainTex = trackTex(createMountainSlopeTexture(isSunset, anisotropy));
    const buildMountainRange = (
      innerRad: number,
      outerRad: number,
      maxHeight: number,
      seedOffset: number,
      tintHex: number,
      baseYOffset: number
    ) => {
      const segs = 96;
      const geo = trackGeo(new THREE.CylinderGeometry(innerRad, outerRad, maxHeight, segs, 6, true));
      const rPos = geo.attributes.position as THREE.BufferAttribute;
      const rColors = new Float32Array(rPos.count * 3);
      const baseTint = new THREE.Color(tintHex);
      const lowTint = baseTint.clone().multiplyScalar(0.76);
      const peakTint = baseTint.clone().multiplyScalar(1.12);
      const tmpRCol = new THREE.Color();

      for (let i = 0; i < rPos.count; i++) {
        const vx = rPos.getX(i);
        const vy = rPos.getY(i);
        const vz = rPos.getZ(i);
        const ang = Math.atan2(vz, vx);
        const hNorm = Math.max(0, Math.min(1, (vy + maxHeight * 0.5) / maxHeight));

        // Ridged multi-octave mountain silhouette (sharp natural crests, asymmetric saddles & valleys)
        const r1 = 1 - Math.abs(Math.sin(ang * 3 + phaseSeed + seedOffset));
        const r2 = 1 - Math.abs(Math.cos(ang * 7 - phaseSeed * 0.9 + seedOffset * 1.4));
        const r3 = 1 - Math.abs(Math.sin(ang * 13 + phaseSeed * 1.7 - seedOffset));
        const r4 = Math.sin(ang * 23 + seedOffset * 2.1) * 0.5 + 0.5;
        const peakProfile = 0.24 + r1 * 0.34 + r2 * 0.24 + r3 * 0.12 + r4 * 0.06;

        const worldY =
          hNorm <= 0.02
            ? baseYOffset - 6
            : baseYOffset + Math.pow(Math.max(0, hNorm), 1.08) * peakProfile * maxHeight;
        const radJitter = 1 + Math.sin(ang * 6 + hNorm * 2.4 + seedOffset) * 0.05;
        rPos.setXYZ(i, vx * radJitter, worldY, vz * radJitter);

        tmpRCol.copy(lowTint).lerp(peakTint, hNorm);
        rColors[i * 3] = tmpRCol.r;
        rColors[i * 3 + 1] = tmpRCol.g;
        rColors[i * 3 + 2] = tmpRCol.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(rColors, 3));
      geo.computeVertexNormals();

      const mat = trackMat(
        new THREE.MeshStandardMaterial({
          map: mountainTex,
          vertexColors: true,
          roughness: 0.98,
          metalness: 0.0,
          side: THREE.BackSide,
        })
      );
      const mesh = new THREE.Mesh(geo, mat);
      group.add(mesh);
    };

    // Range 1: Near Forested Foothills (deep pine-covered slopes right behind the outer woods)
    buildMountainRange(126, 146, 34, 0.4, isSunset ? 0x9c8e7c : 0x8ea48c, -1.5);
    // Range 2: Far Hazy Alpine Peaks (tall craggy ridges receding into atmospheric horizon fog)
    buildMountainRange(188, 212, 68, 2.35, isSunset ? 0xd0b09e : 0xb8cbd8, -2.5);
  }

  // 1. Extended Ground: High-Res Textured Mountain Valley Terrain (outdoor) or Industrial Floor Skirt (indoor)
  if (!isIndoor) {
    const terrainDetailTex = trackTex(createTerrainDetailTexture(anisotropy));
    const terrainGeo = trackGeo(new THREE.PlaneGeometry(320, 320, 112, 112));
    terrainGeo.rotateX(-Math.PI * 0.5);
    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);

    // Seamless transition from warm pine-needle clearing -> sunlit grass & pine-duff picnic grove -> pine forest slopes
    const arenaEdgeCol = new THREE.Color(
      arena.theme.surfaceType === 'turf' ? 0x5c5337 : 0x6b4f38
    );
    const gravelApronCol = new THREE.Color(
      isSunset ? 0x6e593e : arena.theme.surfaceType === 'turf' ? 0x5a683a : 0x67563c
    );
    const forestFloorCol = new THREE.Color(
      isSunset ? 0x524b33 : arena.theme.surfaceType === 'turf' ? 0x4f6436 : 0x515836
    );
    const pineDuffCol = new THREE.Color(isSunset ? 0x5b4632 : 0x58422f);
    const highRockCol = new THREE.Color(isSunset ? 0x82766b : 0x767e78);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const h = getValleyHeight(vx, vz);
      posAttr.setY(i, h - 0.042);

      const dx = Math.max(0, Math.abs(vx) - fieldW * 0.5);
      const dz = Math.max(0, Math.abs(vz) - fieldD * 0.5);
      const outDist = Math.hypot(dx, dz);

      const patchA = (Math.sin(vx * 0.13 + phaseSeed) * Math.cos(vz * 0.12) + 1) * 0.5;
      const patchB = (Math.sin(vx * 0.06 - vz * 0.07) + 1) * 0.5;

      // Smoothly blend clearing edge -> compacted park gravel apron (1.5..8.5m) -> dark pine-duff forest floor -> rocky upper hills
      if (outDist < 2.2) {
        tmpCol.copy(arenaEdgeCol).lerp(gravelApronCol, outDist / 2.2 * 0.55);
      } else if (outDist < 9.5) {
        const gt = (outDist - 2.2) / 7.3;
        tmpCol.copy(gravelApronCol).lerp(forestFloorCol, gt * gt);
        tmpCol.lerp(arenaEdgeCol, (1 - gt) * 0.35);
      } else {
        const slopeFactor = Math.min(1, h / 14);
        const rockFactor = Math.max(0, Math.min(1, (h - 9.5) / 14));
        tmpCol.copy(forestFloorCol).lerp(pineDuffCol, patchA * 0.42);
        tmpCol.lerp(highRockCol, rockFactor * 0.72 + slopeFactor * 0.16 * patchB);
      }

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
    // --- AUTHENTIC REAL-WORLD OUTDOOR PAINTBALL COMPLEX PERIMETER ---
    // Low weathered timber retaining curb + split-rail fence + taut steel-post safety netting & banners
    const curbLongGeo = trackGeo(new THREE.BoxGeometry(innerW + 0.6, 0.24, 0.34));
    const curbShortGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.24, innerD + 0.6));
    for (const sz of [-1, 1]) {
      const curb = new THREE.Mesh(curbLongGeo, barkMat);
      curb.position.set(0, 0.11, sz * (innerD * 0.5 + 0.22));
      curb.receiveShadow = true;
      group.add(curb);
    }
    for (const sx of [-1, 1]) {
      const curb = new THREE.Mesh(curbShortGeo, barkMat);
      curb.position.set(sx * (innerW * 0.5 + 0.22), 0.11, 0);
      curb.receiveShadow = true;
      group.add(curb);
    }

    // Rustic Split-Rail Timber Perimeter Fence aligned cleanly to innerW x innerD boundary
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.105, 1.44, 8));
    const railXGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.068, 3.65, 7));
    railXGeo.rotateZ(Math.PI * 0.5);
    const railZGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.068, 3.65, 7));
    railZGeo.rotateX(Math.PI * 0.5);

    const postPositions: Array<[number, number]> = [];
    const nxPosts = 15;
    for (let i = 0; i <= nxPosts; i++) {
      const px = -innerW * 0.5 + (i / nxPosts) * innerW;
      postPositions.push([px, -innerD * 0.5 - 0.18]);
      postPositions.push([px, innerD * 0.5 + 0.18]);
    }
    const nzPosts = 9;
    for (let i = 1; i < nzPosts; i++) {
      const pz = -innerD * 0.5 + (i / nzPosts) * innerD;
      postPositions.push([-innerW * 0.5 - 0.18, pz]);
      postPositions.push([innerW * 0.5 + 0.18, pz]);
    }

    const postInst = new THREE.InstancedMesh(postGeo, barkMat, postPositions.length);
    postInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < postPositions.length; i++) {
      const [px, pz] = postPositions[i];
      dummy.position.set(px, 0.68, pz);
      dummy.rotation.set((rand() - 0.5) * 0.04, rand() * Math.PI * 2, (rand() - 0.5) * 0.04);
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
      for (const sz of [-innerD * 0.5 - 0.18, innerD * 0.5 + 0.18]) {
        for (const ry of [0.58, 1.12]) {
          dummy.position.set(cx, ry, sz);
          dummy.rotation.set(0, 0, (rand() - 0.5) * 0.02);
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
      for (const sx of [-innerW * 0.5 - 0.18, innerW * 0.5 + 0.18]) {
        for (const ry of [0.58, 1.12]) {
          dummy.position.set(sx, ry, cz);
          dummy.rotation.set((rand() - 0.5) * 0.02, 0, 0);
          dummy.scale.set(1, 1, stepZ / 3.55);
          dummy.updateMatrix();
          railZInst.setMatrixAt(rzIdx++, dummy.matrix);
        }
      }
    }
    railZInst.instanceMatrix.needsUpdate = true;
    railZInst.computeBoundingSphere();
    group.add(railZInst);

    // Tall Perimeter Paintball Safety Netting Fence + Top Tension Cable + Park Banners
    const netTexX = trackTex(createNettingTexture(anisotropy));
    netTexX.repeat.set(Math.round(innerW * 0.45), 3);
    const netMatX = trackMat(
      new THREE.MeshBasicMaterial({
        map: netTexX,
        transparent: true,
        opacity: 0.48,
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
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const netHeight = 4.6;
    const netPostGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.075, netHeight + 0.35, 8));
    const galvSteelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x626b74,
        roughness: 0.52,
        metalness: 0.72,
      })
    );
    const darkSteelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x262b30,
        roughness: 0.62,
        metalness: 0.64,
      })
    );

    const netNorth = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(innerW, netHeight)), netMatX);
    netNorth.position.set(0, netHeight * 0.5, -innerD * 0.5 - 0.18);
    group.add(netNorth);

    const netSouth = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(innerW, netHeight)), netMatX);
    netSouth.position.set(0, netHeight * 0.5, innerD * 0.5 + 0.18);
    group.add(netSouth);

    const netWest = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(innerD, netHeight)), netMatZ);
    netWest.rotation.y = Math.PI * 0.5;
    netWest.position.set(-innerW * 0.5 - 0.18, netHeight * 0.5, 0);
    group.add(netWest);

    const netEast = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(innerD, netHeight)), netMatZ);
    netEast.rotation.y = Math.PI * 0.5;
    netEast.position.set(innerW * 0.5 + 0.18, netHeight * 0.5, 0);
    group.add(netEast);

    // Top perimeter steel tension cable running along the crown of the netting masts
    const topCableXGeo = trackGeo(new THREE.BoxGeometry(innerW + 0.4, 0.055, 0.055));
    const topCableZGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.055, innerD + 0.4));
    for (const sz of [-1, 1]) {
      const cable = new THREE.Mesh(topCableXGeo, galvSteelMat);
      cable.position.set(0, netHeight, sz * (innerD * 0.5 + 0.18));
      group.add(cable);
    }
    for (const sx of [-1, 1]) {
      const cable = new THREE.Mesh(topCableZGeo, galvSteelMat);
      cable.position.set(sx * (innerW * 0.5 + 0.18), netHeight, 0);
      group.add(cable);
    }

    const tallPostPositions: Array<[number, number]> = [];
    for (let i = 0; i <= 10; i++) {
      const px = -innerW * 0.5 + (i / 10) * innerW;
      tallPostPositions.push([px, -innerD * 0.5 - 0.2]);
      tallPostPositions.push([px, innerD * 0.5 + 0.2]);
    }
    for (let i = 1; i < 6; i++) {
      const pz = -innerD * 0.5 + (i / 6) * innerD;
      tallPostPositions.push([-innerW * 0.5 - 0.2, pz]);
      tallPostPositions.push([innerW * 0.5 + 0.2, pz]);
    }
    const tallPostInst = new THREE.InstancedMesh(netPostGeo, galvSteelMat, tallPostPositions.length);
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

    // Weathered Paintball Park Safety & Venue Banners hung along North & South netting
    const parkBannerTex = trackTex(createParkBannerTexture(anisotropy));
    const parkBannerMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: parkBannerTex,
        bumpMap: vinylBump,
        bumpScale: 0.012,
        roughness: 0.78,
        metalness: 0.04,
        side: THREE.DoubleSide,
      })
    );
    const parkBannerGeo = trackGeo(new THREE.PlaneGeometry(5.6, 1.28));
    for (const bx of [-13.5, 13.5]) {
      const bNorth = new THREE.Mesh(parkBannerGeo, parkBannerMat);
      bNorth.position.set(bx, 1.65, -innerD * 0.5 - 0.24);
      group.add(bNorth);

      const bSouth = new THREE.Mesh(parkBannerGeo, parkBannerMat);
      bSouth.position.set(bx, 1.65, innerD * 0.5 + 0.24);
      bSouth.rotation.y = Math.PI;
      group.add(bSouth);
    }

    // Instanced Weathered Rubber Tire Stacks along outer netting base & corners
    const tireGeo = trackGeo(new THREE.TorusGeometry(0.36, 0.145, 7, 14));
    tireGeo.rotateX(Math.PI * 0.5);
    const tireList: Array<{ x: number; y: number; z: number; rx: number; rz: number }> = [];
    const tireClusters: Array<[number, number, number]> = [
      [-innerW * 0.5 - 0.95, -innerD * 0.5 - 0.9, 3],
      [innerW * 0.5 + 0.95, -innerD * 0.5 - 0.9, 3],
      [-innerW * 0.5 - 0.95, innerD * 0.5 + 0.9, 2],
      [innerW * 0.5 + 0.95, innerD * 0.5 + 0.9, 3],
      [-18, -innerD * 0.5 - 1.15, 2],
      [18, -innerD * 0.5 - 1.15, 2],
      [-19, innerD * 0.5 + 1.15, 3],
      [17, innerD * 0.5 + 1.15, 2],
      [-innerW * 0.5 - 1.2, -7.5, 2],
      [innerW * 0.5 + 1.2, 7.5, 2],
    ];
    for (const [cx, cz, stackH] of tireClusters) {
      const baseY = getValleyHeight(cx, cz);
      for (let s = 0; s < stackH; s++) {
        tireList.push({
          x: cx + (rand() - 0.5) * 0.12,
          y: baseY + 0.14 + s * 0.26,
          z: cz + (rand() - 0.5) * 0.12,
          rx: (rand() - 0.5) * 0.07,
          rz: (rand() - 0.5) * 0.07,
        });
      }
      tireList.push({
        x: cx + 0.62,
        y: baseY + 0.34,
        z: cz + 0.15,
        rx: Math.PI * 0.44,
        rz: 0.25,
      });
    }
    const tireInst = new THREE.InstancedMesh(tireGeo, sharedTireMat, tireList.length);
    tireInst.receiveShadow = true;
    for (let i = 0; i < tireList.length; i++) {
      const t = tireList[i];
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(t.rx, rand() * Math.PI, t.rz);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      tireInst.setMatrixAt(i, dummy.matrix);
    }
    tireInst.instanceMatrix.needsUpdate = true;
    tireInst.computeBoundingSphere();
    group.add(tireInst);

    // Cinematic Volumetric Golden Sunbeams (God-Rays) filtering diagonally through pine tree crowns across the clearing
    const sunbeamTex = trackTex(createSunbeamTexture());
    const sunbeamMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: sunbeamTex,
        color: isSunset ? 0xffcc78 : 0xfff0c2,
        transparent: true,
        opacity: isSunset ? 0.19 : 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      })
    );
    const beamGeo = trackGeo(new THREE.PlaneGeometry(7.6, 26));
    const beamSpecs: Array<[number, number, number, number, number]> = [
      [-17, 9.6, -11, 0.24, 1.08],
      [-9, 9.2, -3, 0.14, 0.92],
      [-2, 10.2, -10, 0.06, 1.1],
      [5, 9.0, 4, -0.08, 0.86],
      [11, 9.8, -9, -0.14, 1.04],
      [18, 9.3, -6, -0.22, 0.96],
      [-13, 9.0, 8, 0.18, 0.88],
      [14, 9.1, 9, -0.18, 0.85],
    ];
    for (const [bx, by, bz, ry, sc] of beamSpecs) {
      // Crossed X-pair volumetric shafts so rays stay luminous from any player viewing angle!
      for (const crossOff of [0, Math.PI * 0.42]) {
        const shaft = new THREE.Mesh(beamGeo, sunbeamMat);
        shaft.position.set(bx, by, bz);
        shaft.rotation.set(0.26, ry + crossOff, -0.42);
        shaft.scale.set(sc, 1, 1);
        group.add(shaft);
      }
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

    // =========================================================================
    // AUTHENTIC REAL-WORLD PAINTBALL COMPLEX STRUCTURES (outside safety netting)
    // =========================================================================
    const roofMetalTex = trackTex(createCorrugatedMetalTexture('#5A646E', anisotropy));
    const roofMetalMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: roofMetalTex,
        roughness: 0.62,
        metalness: 0.58,
      })
    );

    // 1) Upgraded Two-Story Timber & Corrugated-Roof Referee Watchtower (North Sideline)
    const towerX = 0;
    const towerZ = -innerD * 0.5 - 4.8;
    const towerBaseY = getValleyHeight(towerX, towerZ) - 0.06;
    const towerGroup = new THREE.Group();
    towerGroup.position.set(towerX, towerBaseY, towerZ);

    const towerTimberParts: THREE.BufferGeometry[] = [];
    for (const [px, pz] of [
      [-1.45, -1.45],
      [1.45, -1.45],
      [-1.45, 1.45],
      [1.45, 1.45],
    ] as Array<[number, number]>) {
      towerTimberParts.push(
        bakeTransform(new THREE.CylinderGeometry(0.12, 0.15, 5.5, 8), [px, 2.75, pz])
      );
    }
    // Cross-bracing diagonal struts on lower watchtower bay
    towerTimberParts.push(
      bakeTransform(new THREE.BoxGeometry(0.11, 3.6, 0.11), [0, 1.35, -1.45], [0, 0, 0.78]),
      bakeTransform(new THREE.BoxGeometry(0.11, 3.6, 0.11), [0, 1.35, -1.45], [0, 0, -0.78]),
      bakeTransform(new THREE.BoxGeometry(0.11, 3.6, 0.11), [-1.45, 1.35, 0], [0.78, 0, 0]),
      bakeTransform(new THREE.BoxGeometry(0.11, 3.6, 0.11), [1.45, 1.35, 0], [-0.78, 0, 0])
    );
    const towerFrameMesh = new THREE.Mesh(trackGeo(mergePartGeos(towerTimberParts)), barkMat);
    towerFrameMesh.castShadow = true;
    towerFrameMesh.receiveShadow = true;
    towerGroup.add(towerFrameMesh);

    const towerDeckParts: THREE.BufferGeometry[] = [
      bakeTransform(new THREE.BoxGeometry(3.4, 0.2, 3.4), [0, 2.85, 0]),
      bakeTransform(new THREE.BoxGeometry(3.25, 0.1, 0.1), [0, 3.4, -1.52]),
      bakeTransform(new THREE.BoxGeometry(3.25, 0.1, 0.1), [0, 3.92, -1.52]),
      bakeTransform(new THREE.BoxGeometry(3.25, 0.1, 0.1), [0, 3.4, 1.52]),
      bakeTransform(new THREE.BoxGeometry(3.25, 0.1, 0.1), [0, 3.92, 1.52]),
      bakeTransform(new THREE.BoxGeometry(0.1, 0.1, 3.25), [-1.52, 3.4, 0]),
      bakeTransform(new THREE.BoxGeometry(0.1, 0.1, 3.25), [-1.52, 3.92, 0]),
      bakeTransform(new THREE.BoxGeometry(0.1, 0.1, 3.25), [1.52, 3.4, 0]),
      bakeTransform(new THREE.BoxGeometry(0.1, 0.1, 3.25), [1.52, 3.92, 0]),
      // Mid-height wooden windscreen siding panels
      bakeTransform(new THREE.BoxGeometry(3.15, 0.95, 0.08), [0, 3.38, -1.48]),
      bakeTransform(new THREE.BoxGeometry(0.08, 0.95, 3.15), [-1.48, 3.38, 0]),
    ];
    const towerDeckMesh = new THREE.Mesh(trackGeo(mergePartGeos(towerDeckParts)), crateMat);
    towerDeckMesh.castShadow = true;
    towerDeckMesh.receiveShadow = true;
    towerGroup.add(towerDeckMesh);

    // Corrugated steel pitched watchtower roof + access ladder
    const towerRoofParts: THREE.BufferGeometry[] = [
      bakeTransform(new THREE.BoxGeometry(4.1, 0.1, 2.35), [0, 5.45, 0.94], [0.28, 0, 0]),
      bakeTransform(new THREE.BoxGeometry(4.1, 0.1, 2.35), [0, 5.45, -0.94], [-0.28, 0, 0]),
    ];
    const towerRoofMesh = new THREE.Mesh(trackGeo(mergePartGeos(towerRoofParts)), roofMetalMat);
    towerRoofMesh.castShadow = true;
    towerGroup.add(towerRoofMesh);

    const ladderParts: THREE.BufferGeometry[] = [
      bakeTransform(new THREE.BoxGeometry(0.06, 3.0, 0.06), [1.62, 1.48, -0.34]),
      bakeTransform(new THREE.BoxGeometry(0.06, 3.0, 0.06), [1.62, 1.48, 0.34]),
    ];
    for (let r = 0; r < 8; r++) {
      ladderParts.push(
        bakeTransform(new THREE.CylinderGeometry(0.032, 0.032, 0.68, 6), [1.62, 0.34 + r * 0.35, 0], [Math.PI * 0.5, 0, 0])
      );
    }
    towerGroup.add(new THREE.Mesh(trackGeo(mergePartGeos(ladderParts)), darkSteelMat));
    group.add(towerGroup);

    // 2) Weathered Corrugated Steel 20ft Shipping Containers (4 iconic paintball park storage/staging units)
    const buildShippingContainer = (
      cx: number,
      cz: number,
      rotY: number,
      colorHex: string,
      length = 6.1,
      width = 2.48,
      height = 2.62
    ) => {
      const cy = getValleyHeight(cx, cz) - 0.04;
      const cGroup = new THREE.Group();
      cGroup.position.set(cx, cy, cz);
      cGroup.rotation.y = rotY;

      const cTex = trackTex(createCorrugatedMetalTexture(colorHex, anisotropy));
      const cMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: cTex,
          bumpMap: rockBump,
          bumpScale: 0.015,
          roughness: 0.72,
          metalness: 0.44,
        })
      );

      // Corrugated main cargo body
      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length, height, width)), cMat);
      body.position.y = height * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      cGroup.add(body);

      // Heavy structural steel corner posts, top/bottom rails & rear locking bars
      const frameParts: THREE.BufferGeometry[] = [];
      const hl = length * 0.5;
      const hw = width * 0.5;
      for (const sx of [-hl, hl]) {
        for (const sz of [-hw, hw]) {
          frameParts.push(bakeTransform(new THREE.BoxGeometry(0.18, height + 0.04, 0.18), [sx, height * 0.5, sz]));
        }
      }
      for (const sy of [0.09, height - 0.09]) {
        frameParts.push(
          bakeTransform(new THREE.BoxGeometry(length + 0.12, 0.16, 0.14), [0, sy, -hw]),
          bakeTransform(new THREE.BoxGeometry(length + 0.12, 0.16, 0.14), [0, sy, hw]),
          bakeTransform(new THREE.BoxGeometry(0.14, 0.16, width + 0.12), [-hl, sy, 0]),
          bakeTransform(new THREE.BoxGeometry(0.14, 0.16, width + 0.12), [hl, sy, 0])
        );
      }
      // Cargo door vertical steel locking rods on +X face
      for (const rz of [-0.52, -0.18, 0.18, 0.52]) {
        frameParts.push(bakeTransform(new THREE.CylinderGeometry(0.025, 0.025, height - 0.35, 6), [hl + 0.06, height * 0.5, rz]));
      }
      const frameMesh = new THREE.Mesh(trackGeo(mergePartGeos(frameParts)), darkSteelMat);
      cGroup.add(frameMesh);
      group.add(cGroup);
    };

    buildShippingContainer(-innerW * 0.5 + 7.5, -innerD * 0.5 - 5.2, 0.08, '#7A382C', 6.2);
    buildShippingContainer(innerW * 0.5 - 7.8, -innerD * 0.5 - 5.5, -0.14, '#324B61', 6.2);
    buildShippingContainer(innerW * 0.5 + 5.8, -4.5, Math.PI * 0.5 - 0.06, '#4B573F', 6.0);
    buildShippingContainer(-innerW * 0.5 - 6.0, 5.2, Math.PI * 0.5 + 0.1, '#685844', 5.8);

    // 3) Covered Player Staging Pavilion & Pressurized HPA Air-Fill Station (South Sideline)
    const pavX = -6.5;
    const pavZ = innerD * 0.5 + 5.6;
    const pavY = getValleyHeight(pavX, pavZ) - 0.04;
    const pavGroup = new THREE.Group();
    pavGroup.position.set(pavX, pavY, pavZ);

    const pavFrameParts: THREE.BufferGeometry[] = [];
    for (const px of [-4.2, 0, 4.2]) {
      for (const pz of [-1.75, 1.75]) {
        const h = pz < 0 ? 3.25 : 2.85;
        pavFrameParts.push(bakeTransform(new THREE.BoxGeometry(0.14, h, 0.14), [px, h * 0.5, pz]));
      }
    }
    pavFrameParts.push(
      bakeTransform(new THREE.BoxGeometry(8.8, 0.14, 0.14), [0, 3.22, -1.75]),
      bakeTransform(new THREE.BoxGeometry(8.8, 0.14, 0.14), [0, 2.82, 1.75])
    );
    const pavSteelMesh = new THREE.Mesh(trackGeo(mergePartGeos(pavFrameParts)), darkSteelMat);
    pavSteelMesh.castShadow = true;
    pavGroup.add(pavSteelMesh);

    const pavRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.4, 0.1, 4.2)), roofMetalMat);
    pavRoof.position.set(0, 3.1, 0);
    pavRoof.rotation.x = 0.11;
    pavRoof.castShadow = true;
    pavRoof.receiveShadow = true;
    pavGroup.add(pavRoof);

    // Wooden gear staging tables & benches inside the pavilion
    const pavWoodParts: THREE.BufferGeometry[] = [];
    for (const tx of [-2.1, 1.8]) {
      pavWoodParts.push(
        bakeTransform(new THREE.BoxGeometry(2.7, 0.09, 1.05), [tx, 0.78, 0]),
        bakeTransform(new THREE.BoxGeometry(2.7, 0.07, 0.36), [tx, 0.45, 0.82]),
        bakeTransform(new THREE.BoxGeometry(2.7, 0.07, 0.36), [tx, 0.45, -0.82]),
        bakeTransform(new THREE.BoxGeometry(0.1, 0.76, 1.8), [tx - 1.05, 0.38, 0]),
        bakeTransform(new THREE.BoxGeometry(0.1, 0.76, 1.8), [tx + 1.05, 0.38, 0])
      );
    }
    const pavTablesMesh = new THREE.Mesh(trackGeo(mergePartGeos(pavWoodParts)), crateMat);
    pavTablesMesh.receiveShadow = true;
    pavGroup.add(pavTablesMesh);

    // Pressurized Scuba / HPA Bulk Air-Fill Station Rack beside staging pavilion
    const tankMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.36, metalness: 0.42 })
    );
    const hpaParts: THREE.BufferGeometry[] = [];
    for (let t = 0; t < 4; t++) {
      hpaParts.push(bakeTransform(new THREE.CapsuleGeometry(0.13, 0.92, 6, 10), [3.95, 0.62, -0.95 + t * 0.34]));
    }
    pavGroup.add(new THREE.Mesh(trackGeo(mergePartGeos(hpaParts)), tankMat));
    group.add(pavGroup);

    // 4) Wooden 3-Tier Spectator Bleachers (South-East Sideline)
    const blX = 9.5;
    const blZ = innerD * 0.5 + 5.1;
    const blGroup = new THREE.Group();
    blGroup.position.set(blX, getValleyHeight(blX, blZ) - 0.04, blZ);

    const blPlanks: THREE.BufferGeometry[] = [];
    const blSteel: THREE.BufferGeometry[] = [];
    for (let tier = 0; tier < 3; tier++) {
      const ty = 0.48 + tier * 0.48;
      const tz = -0.8 + tier * 0.78;
      blPlanks.push(bakeTransform(new THREE.BoxGeometry(6.4, 0.08, 0.38), [0, ty, tz]));
      for (const sx of [-2.8, 0, 2.8]) {
        blSteel.push(bakeTransform(new THREE.BoxGeometry(0.1, ty, 0.1), [sx, ty * 0.5, tz]));
      }
    }
    const blWoodMesh = new THREE.Mesh(trackGeo(mergePartGeos(blPlanks)), crateMat);
    blWoodMesh.castShadow = true;
    blWoodMesh.receiveShadow = true;
    blGroup.add(blWoodMesh);
    blGroup.add(new THREE.Mesh(trackGeo(mergePartGeos(blSteel)), galvSteelMat));
    group.add(blGroup);

    // 5) 4 Corner Galvanized Stadium Floodlight Masts (authentic outdoor tournament complex skyline!)
    const floodLensMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff8e6,
        emissive: isSunset ? 0xffd28a : 0xfff4d6,
        emissiveIntensity: isSunset ? 2.6 : 0.75,
        roughness: 0.2,
        metalness: 0.1,
        toneMapped: !isSunset,
      })
    );
    const mastPoleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.24, 11.4, 8));
    const mastBarGeo = trackGeo(new THREE.BoxGeometry(2.4, 0.16, 0.16));
    const floodBodyGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.34, 0.28));
    const floodLensGeo = trackGeo(new THREE.PlaneGeometry(0.48, 0.26));

    const cornerMasts: Array<[number, number]> = [
      [-innerW * 0.5 - 2.6, -innerD * 0.5 - 2.5],
      [innerW * 0.5 + 2.6, -innerD * 0.5 - 2.5],
      [-innerW * 0.5 - 2.6, innerD * 0.5 + 2.5],
      [innerW * 0.5 + 2.6, innerD * 0.5 + 2.5],
    ];
    for (const [mx, mz] of cornerMasts) {
      const mGroup = new THREE.Group();
      mGroup.position.set(mx, getValleyHeight(mx, mz) - 0.1, mz);
      mGroup.rotation.y = Math.atan2(-mx, -mz);

      const pole = new THREE.Mesh(mastPoleGeo, galvSteelMat);
      pole.position.y = 5.7;
      mGroup.add(pole);

      const bar = new THREE.Mesh(mastBarGeo, darkSteelMat);
      bar.position.set(0, 11.2, 0);
      mGroup.add(bar);

      for (const fx of [-0.78, 0, 0.78]) {
        const lampHead = new THREE.Mesh(floodBodyGeo, darkSteelMat);
        lampHead.position.set(fx, 11.35, 0.18);
        lampHead.rotation.x = 0.42;
        mGroup.add(lampHead);

        const lens = new THREE.Mesh(floodLensGeo, floodLensMat);
        lens.position.set(fx, 11.29, 0.33);
        lens.rotation.x = 0.42;
        mGroup.add(lens);
      }
      group.add(mGroup);
    }

    // 6) Authentic Turkish Pine-Grove Clubhouse Cabin, Picnic Tables, Painted Benches & Orange Park Bins (Photos 1–3!)
    const cabinWoodMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6d4228,
        map: crateTex,
        bumpMap: barkBump,
        bumpScale: 0.04,
        roughness: 0.84,
        metalness: 0.04,
      })
    );
    const cabinRoofMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x35393e,
        map: roofMetalTex,
        roughness: 0.72,
        metalness: 0.32,
      })
    );
    const cabinGlassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x263844,
        roughness: 0.22,
        metalness: 0.65,
      })
    );
    const buildWoodClubhouse = (cx: number, cz: number, w: number, d: number, h: number, rotY = 0) => {
      const ch = new THREE.Group();
      ch.position.set(cx, getValleyHeight(cx, cz) - 0.05, cz);
      ch.rotation.y = rotY;
      const walls = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), cabinWoodMat);
      walls.position.y = h * 0.5;
      walls.castShadow = true;
      walls.receiveShadow = true;
      ch.add(walls);

      // Front reception window & dark porch recess
      const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.62, h * 0.42, 0.08)), cabinGlassMat);
      win.position.set(0, h * 0.56, d * 0.5 + 0.02);
      ch.add(win);

      // Overhanging hipped/pitched wooden park clubhouse roof
      const roofCone = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(Math.hypot(w, d) * 0.62, h * 0.52, 4)),
        cabinRoofMat
      );
      roofCone.rotation.y = Math.PI * 0.25;
      roofCone.position.y = h + h * 0.24;
      roofCone.castShadow = true;
      ch.add(roofCone);
      group.add(ch);
    };
    // Main timber clubhouse behind North netting (Photos 1 & 2) + wooden check-in kiosk in South-West picnic grove (Photo 3)
    buildWoodClubhouse(-12.5, -innerD * 0.5 - 6.8, 10.6, 5.2, 3.1, 0.04);
    buildWoodClubhouse(-innerW * 0.5 - 8.2, innerD * 0.5 + 4.8, 5.4, 4.6, 2.8, 0.42);

    // Authentic Picnic Tables + Painted Park Benches (Teal, Green, Terracotta) + Bright Orange Municipal Trash Bins (Photo 3)
    const picnicTableParts: THREE.BufferGeometry[] = [];
    const buildPicnicTableLocal = (tx: number, ty: number, tz: number, ry: number) => {
      const cosR = Math.cos(ry);
      const sinR = Math.sin(ry);
      const addPart = (w: number, h: number, d: number, lx: number, ly: number, lz: number, rz = 0) => {
        const wx = tx + lx * cosR - lz * sinR;
        const wz = tz + lx * sinR + lz * cosR;
        picnicTableParts.push(
          bakeTransform(new THREE.BoxGeometry(w, h, d), [wx, ty + ly, wz], [0, ry, rz])
        );
      };
      addPart(2.1, 0.08, 0.88, 0, 0.76, 0);
      addPart(2.1, 0.07, 0.34, 0, 0.44, 0.72);
      addPart(2.1, 0.07, 0.34, 0, 0.44, -0.72);
      addPart(0.1, 0.78, 1.56, -0.78, 0.38, 0);
      addPart(0.1, 0.78, 1.56, 0.78, 0.38, 0);
    };
    const picnicSpots: Array<[number, number, number]> = [
      [-17.5, innerD * 0.5 + 4.4, 0.12],
      [-13.0, innerD * 0.5 + 5.8, -0.08],
      [1.2, innerD * 0.5 + 5.2, 0.06],
      [16.8, innerD * 0.5 + 4.6, -0.15],
      [-innerW * 0.5 - 4.4, -5.2, Math.PI * 0.5 + 0.08],
      [-innerW * 0.5 - 4.8, 1.8, Math.PI * 0.5 - 0.12],
      [innerW * 0.5 + 4.6, 4.8, Math.PI * 0.5 + 0.05],
    ];
    for (const [px, pz, pry] of picnicSpots) {
      buildPicnicTableLocal(px, getValleyHeight(px, pz) - 0.02, pz, pry);
    }
    const picnicMesh = new THREE.Mesh(trackGeo(mergePartGeos(picnicTableParts)), crateMat);
    picnicMesh.castShadow = true;
    picnicMesh.receiveShadow = true;
    group.add(picnicMesh);

    // Colorful Painted Wooden Park Benches (Teal #2B7A88, Park Green #3E7B48, Terracotta #A64732)
    const benchColors = [0x2b7a88, 0x3e7b48, 0xa64732];
    const benchMats = benchColors.map((hex) =>
      trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.72, metalness: 0.05 }))
    );
    const paintedBenchSpots: Array<[number, number, number, number]> = [
      [-15.2, innerD * 0.5 + 3.2, 0.04, 0],
      [-10.4, innerD * 0.5 + 3.6, -0.12, 1],
      [4.5, innerD * 0.5 + 3.8, 0.08, 2],
      [-innerW * 0.5 - 3.0, -8.5, Math.PI * 0.5, 0],
      [innerW * 0.5 + 3.0, -9.0, -Math.PI * 0.5, 1],
    ];
    for (const [bx, bz, bry, matIdx] of paintedBenchSpots) {
      const bGrp = new THREE.Group();
      bGrp.position.set(bx, getValleyHeight(bx, bz), bz);
      bGrp.rotation.y = bry;
      const woodParts = mergePartGeos([
        bakeTransform(new THREE.BoxGeometry(1.95, 0.07, 0.44), [0, 0.46, 0]),
        bakeTransform(new THREE.BoxGeometry(1.95, 0.34, 0.06), [0, 0.78, -0.22], [-0.14, 0, 0]),
      ]);
      const bWood = new THREE.Mesh(trackGeo(woodParts), benchMats[matIdx]);
      bWood.castShadow = true;
      bWood.receiveShadow = true;
      bGrp.add(bWood);
      const bLegs = mergePartGeos([
        bakeTransform(new THREE.BoxGeometry(0.08, 0.78, 0.44), [-0.78, 0.39, -0.02]),
        bakeTransform(new THREE.BoxGeometry(0.08, 0.78, 0.44), [0.78, 0.39, -0.02]),
      ]);
      bGrp.add(new THREE.Mesh(trackGeo(bLegs), benchMats[matIdx]));
      group.add(bGrp);
    }

    // Bright Orange Municipal Park Trash Bins planted beside outer pine trunks (Photo 3!)
    const orangeBinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe4541c, roughness: 0.48, metalness: 0.08 })
    );
    const binGeo = trackGeo(new THREE.BoxGeometry(0.54, 0.92, 0.46));
    const binSpots: Array<[number, number, number]> = [
      [-16.4, innerD * 0.5 + 3.0, 0.25],
      [-3.2, innerD * 0.5 + 3.3, -0.1],
      [13.4, innerD * 0.5 + 3.4, 0.18],
      [-innerW * 0.5 - 3.4, 4.4, 0.4],
      [innerW * 0.5 + 3.4, -2.5, -0.35],
    ];
    for (const [bx, bz, bry] of binSpots) {
      const bin = new THREE.Mesh(binGeo, orangeBinMat);
      bin.position.set(bx, getValleyHeight(bx, bz) + 0.45, bz);
      bin.rotation.y = bry;
      bin.castShadow = true;
      bin.receiveShadow = true;
      group.add(bin);
    }

    // 7) Weathered Mossy Tree Stumps & Fallen Forest Logs around the clearing edge
    const stumpGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.5, 0.78, 10));
    const stumpMats: THREE.Material[] = [barkMat, logEndMat, barkMat];
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + 0.25;
      const sx = Math.cos(ang) * (fieldW * 0.5 + 5.2 + rand() * 8.5);
      const sz = Math.sin(ang) * (fieldD * 0.5 + 5.2 + rand() * 7.5);
      if (Math.abs(sx) < fieldW * 0.5 + 2.5 && Math.abs(sz) < fieldD * 0.5 + 2.5) continue;
      const stump = new THREE.Mesh(stumpGeo, stumpMats);
      const sc = 0.75 + rand() * 0.55;
      stump.scale.set(sc, 0.7 + rand() * 0.55, sc);
      stump.position.set(sx, getValleyHeight(sx, sz) + 0.3 * sc, sz);
      stump.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      stump.receiveShadow = true;
      group.add(stump);
    }

    // =========================================================================
    // DENSE PHOTOREALISTIC MULTI-SPECIES INSTANCED FOREST (225+ TREES, LOW DRAW CALLS!)
    // =========================================================================
    const leafVolTex = trackTex(createLeafCanopyVolumeTexture(anisotropy));
    const birchBarkTex = trackTex(createBirchBarkTexture(anisotropy));
    const fernTex = trackTex(createForestFernTexture(anisotropy));

    const birchBarkMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: birchBarkTex,
        bumpMap: barkBump,
        bumpScale: 0.04,
        roughness: 0.88,
        metalness: 0.0,
      })
    );

    const pinePositions: Array<{
      x: number;
      y: number;
      z: number;
      scale: number;
      widthScale: number;
      rot: number;
      leanX: number;
      leanZ: number;
      tint: number;
      near: boolean;
    }> = [];
    const oakPositions: Array<{
      x: number;
      y: number;
      z: number;
      scale: number;
      rot: number;
      tint: number;
      near: boolean;
    }> = [];
    const birchPositions: Array<{
      x: number;
      y: number;
      z: number;
      scale: number;
      rot: number;
      tint: number;
    }> = [];

    // Exclusion footprints for our real-world park structures so trees frame them naturally without clipping through roofs
    const structureZones: Array<[number, number, number]> = [
      [towerX, towerZ, 3.8],
      [pavX, pavZ, 6.2],
      [blX, blZ, 4.8],
      [-12.5, -innerD * 0.5 - 6.8, 6.4],
      [-innerW * 0.5 - 8.2, innerD * 0.5 + 4.8, 4.2],
      [-innerW * 0.5 + 7.5, -innerD * 0.5 - 5.2, 4.8],
      [innerW * 0.5 - 7.8, -innerD * 0.5 - 5.5, 4.8],
      [innerW * 0.5 + 5.8, -4.5, 4.6],
      [-innerW * 0.5 - 6.0, 5.2, 4.6],
      ...cornerMasts.map(([mx, mz]): [number, number, number] => [mx, mz, 2.2]),
    ];

    const isClearForTree = (tx: number, tz: number): boolean => {
      if (Math.abs(tx) < fieldW * 0.5 + 2.6 && Math.abs(tz) < fieldD * 0.5 + 2.6) return false;
      if (Math.abs(tx) > 142 || Math.abs(tz) > 142) return false;
      for (const [sx, sz, rad] of structureZones) {
        if (Math.hypot(tx - sx, tz - sz) < rad) return false;
      }
      return true;
    };

    const sampleRingTreePos = (ringIndex: number, totalInRing: number, minPad: number, maxPad: number): [number, number] | null => {
      for (let attempt = 0; attempt < 14; attempt++) {
        // Even angular distribution with organic jitter guarantees an unbroken 360° forest wall with zero bald gaps!
        const baseAng = ((ringIndex + rand() * 0.92) / totalInRing) * Math.PI * 2;
        const pad = minPad + Math.pow(rand(), 0.82) * (maxPad - minPad);
        const rx = fieldW * 0.5 + pad;
        const rz = fieldD * 0.5 + pad * 0.94;
        const tx = Math.cos(baseAng) * rx + (rand() - 0.5) * 6.5;
        const tz = Math.sin(baseAng) * rz + (rand() - 0.5) * 6.5;
        if (isClearForTree(tx, tz)) return [tx, tz];
      }
      return null;
    };

    // Natural photorealistic conifer & deciduous palettes (earthy spruce/fir/oak/birch, zero cartoon neon!)
    const pinePalette = isSunset
      ? [0xbfa882, 0xa89e7a, 0xc9b084, 0x969b7a, 0xb0a47e]
      : [0xb4c8ac, 0x9eb898, 0xc2d4b4, 0x8ea88c, 0xa9be9f];
    const oakPalette = isSunset
      ? [0xc68f56, 0xb08a52, 0xd4a466, 0x9a8252]
      : arena.id === 'woodland_fort'
        ? [0x9eb884, 0xb2c48c, 0x8aa874, 0xa4b87c]
        : [0xa6c486, 0xb8cf92, 0x92b278, 0xaec282];
    const birchPalette = isSunset
      ? [0xdca864, 0xc89a58, 0xe0b672]
      : [0xc6d688, 0xb4ca7e, 0xd2dc92];

    // Ring 1 (Dense foreground treeline 4.5m–22m) + Ring 2 (Deep continuous forest wall 20m–84m)
    const totalPines = 148;
    for (let i = 0; i < totalPines; i++) {
      const isNear = i < 52;
      const pos = sampleRingTreePos(
        isNear ? i : i - 52,
        isNear ? 52 : totalPines - 52,
        isNear ? 5.0 : 20.0,
        isNear ? 22.0 : 86.0
      );
      if (!pos) continue;
      const [tx, tz] = pos;
      pinePositions.push({
        x: tx,
        y: getValleyHeight(tx, tz) - 0.35,
        z: tz,
        scale: isNear ? 0.9 + rand() * 0.72 : 1.05 + rand() * 0.95,
        widthScale: 0.86 + rand() * 0.34,
        rot: rand() * Math.PI * 2,
        leanX: (rand() - 0.5) * 0.06,
        leanZ: (rand() - 0.5) * 0.06,
        tint: pinePalette[Math.floor(rand() * pinePalette.length)],
        near: isNear,
      });
    }

    const totalOaks = 52;
    for (let i = 0; i < totalOaks; i++) {
      const isNear = i < 20;
      const pos = sampleRingTreePos(
        isNear ? i : i - 20,
        isNear ? 20 : totalOaks - 20,
        isNear ? 6.5 : 22.0,
        isNear ? 24.0 : 72.0
      );
      if (!pos) continue;
      const [tx, tz] = pos;
      oakPositions.push({
        x: tx,
        y: getValleyHeight(tx, tz) - 0.3,
        z: tz,
        scale: 0.88 + rand() * 0.74,
        rot: rand() * Math.PI * 2,
        tint: oakPalette[Math.floor(rand() * oakPalette.length)],
        near: isNear,
      });
    }

    const totalBirches = 28;
    for (let i = 0; i < totalBirches; i++) {
      const pos = sampleRingTreePos(i, totalBirches, 7.5, 42.0);
      if (!pos) continue;
      const [tx, tz] = pos;
      birchPositions.push({
        x: tx,
        y: getValleyHeight(tx, tz) - 0.25,
        z: tz,
        scale: 0.88 + rand() * 0.62,
        rot: rand() * Math.PI * 2,
        tint: birchPalette[Math.floor(rand() * birchPalette.length)],
      });
    }

    // Tall slender Turkish pine grove trunks with whitewashed lower bark on foreground trees (Photos 1–3!)
    const pineTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.26, 8.8, 8));
    const pineTierHeights = [3.95, 5.55, 7.1, 8.55, 9.85];

    const buildPineBatch = (batch: typeof pinePositions, castTreeShadows: boolean, useWhitewash: boolean) => {
      if (batch.length === 0) return;
      const trunkInst = new THREE.InstancedMesh(
        pineTrunkGeo,
        useWhitewash ? whitewashedBarkMat : barkMat,
        batch.length
      );
      trunkInst.castShadow = castTreeShadows;
      trunkInst.receiveShadow = false;

      const tierInsts = sharedPineTierGeos.map((g) => {
        const im = new THREE.InstancedMesh(g, pineFoliageMat, batch.length);
        im.castShadow = false;
        im.receiveShadow = false;
        return im;
      });

      const tmpC = new THREE.Color();
      for (let i = 0; i < batch.length; i++) {
        const t = batch[i];
        dummy.position.set(t.x, t.y + 4.35 * t.scale, t.z);
        dummy.rotation.set(t.leanX, t.rot, t.leanZ);
        dummy.scale.set(t.scale * t.widthScale, t.scale, t.scale * t.widthScale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        tmpC.setHex(t.tint);
        for (let k = 0; k < tierInsts.length; k++) {
          dummy.position.set(t.x, t.y + pineTierHeights[k] * t.scale, t.z);
          dummy.rotation.set(t.leanX * 0.6, t.rot + k * 0.82, t.leanZ * 0.6);
          dummy.scale.set(t.scale * t.widthScale, t.scale, t.scale * t.widthScale);
          dummy.updateMatrix();
          tierInsts[k].setMatrixAt(i, dummy.matrix);
          tierInsts[k].setColorAt(i, tmpC.clone().multiplyScalar(0.74 + k * 0.09));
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

    buildPineBatch(pinePositions.filter((p) => p.near), true, true);
    buildPineBatch(pinePositions.filter((p) => !p.near), false, false);

    // Build Sculpted 3D Volumetric Broadleaf Oaks & Beeches (zero flat intersecting squares!)
    const oakTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.52, 4.6, 8));
    const oakLimbGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.19, 2.7, 6));
    const oakCanopyGeo = trackGeo(createOrganicCanopyClusterGeo(phaseSeed + 1.4, 1.15));
    const volFoliageMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: leafVolTex,
        bumpMap: floorBump,
        bumpScale: 0.06,
        roughness: 0.92,
        metalness: 0.0,
      })
    );

    const buildOakBatch = (batch: typeof oakPositions, castTreeShadows: boolean) => {
      if (batch.length === 0) return;
      const trunkInst = new THREE.InstancedMesh(oakTrunkGeo, barkMat, batch.length);
      trunkInst.castShadow = castTreeShadows;
      trunkInst.receiveShadow = false;

      const limbInst = new THREE.InstancedMesh(oakLimbGeo, barkMat, batch.length * 2);
      limbInst.castShadow = false;

      const canopyInst = new THREE.InstancedMesh(oakCanopyGeo, volFoliageMat, batch.length);
      canopyInst.castShadow = false;
      canopyInst.receiveShadow = false;

      const tmpC = new THREE.Color();
      let limbIdx = 0;
      for (let i = 0; i < batch.length; i++) {
        const o = batch[i];
        dummy.position.set(o.x, o.y + 2.25 * o.scale, o.z);
        dummy.rotation.set(0, o.rot, 0);
        dummy.scale.setScalar(o.scale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        const cosR = Math.cos(o.rot);
        const sinR = Math.sin(o.rot);
        for (const side of [-1, 1]) {
          const lx = side * 0.62 * o.scale;
          const lz = side * 0.22 * o.scale;
          dummy.position.set(
            o.x + lx * cosR - lz * sinR,
            o.y + 4.4 * o.scale,
            o.z + lx * sinR + lz * cosR
          );
          dummy.rotation.set(side * 0.24, o.rot, -side * 0.52);
          dummy.scale.setScalar(o.scale);
          dummy.updateMatrix();
          limbInst.setMatrixAt(limbIdx++, dummy.matrix);
        }

        tmpC.setHex(o.tint);
        dummy.position.set(o.x, o.y + 5.75 * o.scale, o.z);
        dummy.rotation.set(0, o.rot, 0);
        dummy.scale.set(o.scale * 1.15, o.scale * 1.05, o.scale * 1.15);
        dummy.updateMatrix();
        canopyInst.setMatrixAt(i, dummy.matrix);
        canopyInst.setColorAt(i, tmpC);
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

    // Build Slender Silver Birches / Highland Poplars for authentic mixed-woodland realism
    if (birchPositions.length > 0) {
      const birchTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.22, 6.2, 7));
      const birchCrownGeo = trackGeo(createOrganicCanopyClusterGeo(phaseSeed + 5.8, 0.85));
      const birchTrunkInst = new THREE.InstancedMesh(birchTrunkGeo, birchBarkMat, birchPositions.length);
      const birchCrownInst = new THREE.InstancedMesh(birchCrownGeo, volFoliageMat, birchPositions.length);
      const tmpC = new THREE.Color();
      for (let i = 0; i < birchPositions.length; i++) {
        const b = birchPositions[i];
        dummy.position.set(b.x, b.y + 3.05 * b.scale, b.z);
        dummy.rotation.set((rand() - 0.5) * 0.08, b.rot, (rand() - 0.5) * 0.08);
        dummy.scale.setScalar(b.scale);
        dummy.updateMatrix();
        birchTrunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(b.x, b.y + 6.45 * b.scale, b.z);
        dummy.rotation.set(0, b.rot * 1.3, 0);
        dummy.scale.set(b.scale * 0.92, b.scale * 1.24, b.scale * 0.92);
        dummy.updateMatrix();
        birchCrownInst.setMatrixAt(i, dummy.matrix);
        tmpC.setHex(b.tint);
        birchCrownInst.setColorAt(i, tmpC);
      }
      birchTrunkInst.instanceMatrix.needsUpdate = true;
      birchTrunkInst.computeBoundingSphere();
      group.add(birchTrunkInst);

      birchCrownInst.instanceMatrix.needsUpdate = true;
      if (birchCrownInst.instanceColor) birchCrownInst.instanceColor.needsUpdate = true;
      birchCrownInst.computeBoundingSphere();
      group.add(birchCrownInst);
    }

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
      ? [0x8b9b4e, 0x74853e, 0x9e914c, 0x627738]
      : [0x789e48, 0x628a3a, 0x8aaf52, 0x527834];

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

    for (let i = 0; i < 86; i++) {
      let gx: number;
      let gz: number;
      if (i < 58) {
        const side = i % 4;
        if (side < 2) {
          gx = (rand() - 0.5) * (innerW + 14);
          gz = (side === 0 ? -1 : 1) * (innerD * 0.5 + 0.4 + rand() * 8.5);
        } else {
          gx = (side === 2 ? -1 : 1) * (innerW * 0.5 + 0.4 + rand() * 8.5);
          gz = (rand() - 0.5) * (innerD + 14);
        }
      } else {
        gx = (rand() - 0.5) * (innerW - startW * 2.1);
        gz = (rand() - 0.5) * (innerD - 1.5);
      }
      grassSpots.push({
        x: gx,
        y: getValleyHeight(gx, gz),
        z: gz,
        scale: 0.65 + rand() * 0.65,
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

    // --- LUSH WOODLAND UNDERSTORY: ALPHA-CUTOUT FERNS + 3D VOLUMETRIC BRAMBLE SHRUBS ---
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

    const fernClusters = 52;
    const fernInst = new THREE.InstancedMesh(fernCardGeo, fernMat, fernClusters * 2);
    const tmpC = new THREE.Color();
    let fIdx = 0;
    for (let i = 0; i < fernClusters; i++) {
      const side = i % 4;
      let fx: number;
      let fz: number;
      if (side < 2) {
        fx = (rand() - 0.5) * (fieldW + 20);
        fz = (side === 0 ? -1 : 1) * (innerD * 0.5 + 1.2 + rand() * 11.5);
      } else {
        fx = (side === 2 ? -1 : 1) * (innerW * 0.5 + 1.2 + rand() * 11.5);
        fz = (rand() - 0.5) * (fieldD + 20);
      }
      const fy = getValleyHeight(fx, fz);
      const sc = 0.78 + rand() * 0.82;
      const rot = rand() * Math.PI * 2;
      tmpC.setHex(oakPalette[Math.floor(rand() * oakPalette.length)]).multiplyScalar(0.92);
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

    // 3D Sculpted Multi-Lobe Forest Shrubs & Underbrush Thickets hugging the treeline (zero flat paper squares!)
    const shrubGeo = trackGeo(createOrganicCanopyClusterGeo(phaseSeed + 8.3, 0.48));
    const shrubSpots: Array<{ x: number; y: number; z: number; sc: number; rot: number; tint: number }> = [];
    for (let i = 0; i < 64; i++) {
      const pos = sampleRingTreePos(i, 64, 3.2, 22.0);
      if (!pos) continue;
      const [sx, sz] = pos;
      shrubSpots.push({
        x: sx,
        y: getValleyHeight(sx, sz),
        z: sz,
        sc: 0.72 + rand() * 0.95,
        rot: rand() * Math.PI * 2,
        tint: pinePalette[Math.floor(rand() * pinePalette.length)],
      });
    }
    if (shrubSpots.length > 0) {
      const shrubInst = new THREE.InstancedMesh(shrubGeo, volFoliageMat, shrubSpots.length);
      for (let i = 0; i < shrubSpots.length; i++) {
        const s = shrubSpots[i];
        dummy.position.set(s.x, s.y + 0.55 * s.sc, s.z);
        dummy.rotation.set(0, s.rot, 0);
        dummy.scale.set(s.sc * 1.25, s.sc * 0.82, s.sc * 1.2);
        dummy.updateMatrix();
        shrubInst.setMatrixAt(i, dummy.matrix);
        tmpC.setHex(s.tint).multiplyScalar(0.92);
        shrubInst.setColorAt(i, tmpC);
      }
      shrubInst.instanceMatrix.needsUpdate = true;
      if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
      shrubInst.computeBoundingSphere();
      group.add(shrubInst);
    }

    // Scattered jagged natural mossy granite outcrops along embankments & forest edge
    const stoneGeo = trackGeo(createOrganicGraniteGeo(0.46, 1, phaseSeed + 4.1));
    const stoneCount = 54;
    const stoneInst = new THREE.InstancedMesh(stoneGeo, mossyRockMat, stoneCount);
    stoneInst.receiveShadow = true;
    for (let i = 0; i < stoneCount; i++) {
      let rx: number;
      let rz: number;
      let sc: number;
      if (i < 42) {
        const side = i % 4;
        if (side < 2) {
          rx = (rand() - 0.5) * (fieldW + 16);
          rz = (side === 0 ? -1 : 1) * (innerD * 0.5 + 1.4 + rand() * 11.0);
        } else {
          rx = (side === 2 ? -1 : 1) * (innerW * 0.5 + 1.4 + rand() * 11.0);
          rz = (rand() - 0.5) * (fieldD + 16);
        }
        sc = 1.15 + rand() * 1.85;
      } else {
        rx = (rand() - 0.5) * (innerW - 2);
        rz = (rand() - 0.5) * (innerD - 2);
        sc = 0.28 + rand() * 0.36;
      }
      const ry = getValleyHeight(rx, rz);
      dummy.position.set(rx, ry + sc * 0.12, rz);
      dummy.rotation.set(rand() * 0.6, rand() * Math.PI * 2, rand() * 0.6);
      dummy.scale.set(sc * (0.9 + rand() * 0.45), sc * 0.66, sc * (0.85 + rand() * 0.4));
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

    // Ground contact AO shadow patch so every bunker sits heavily planted in the pine needles
    const isRoundBase =
      b.kind === 'rock' ||
      b.kind === 'barrel' ||
      b.kind === 'circle' ||
      b.kind === 'dorito' ||
      b.kind === 'tree' ||
      b.kind === 'spool';
    const aoPatch = new THREE.Mesh(isRoundBase ? contactDiscGeo : contactRectGeo, contactShadowMat);
    aoPatch.position.y = 0.008;
    aoPatch.scale.set(bw, 1, bd);
    bGroup.add(aoPatch);

    if (b.kind === 'hut') {
      // Photo 1 & 2 Authentic Gabled Wooden Half-Log Sentry Hut coated in pale yellow-green paint residue
      const wallH = 1.62;
      const eaveH = 1.98;
      const roofPeakH = bh;
      const hw = bw * 0.48;
      const hd = bd * 0.48;
      const wallT = 0.14;
      // Open side faces own team spawn (left side for Blue half, right side for Red half)
      const openFaceSign = wx <= 0 ? -1 : 1;

      // Wooden pallet floor base + corner framing posts
      const frameParts: THREE.BufferGeometry[] = [
        bakeTransform(new THREE.BoxGeometry(bw * 0.96, 0.12, bd * 0.96), [0, 0.06, 0]),
      ];
      for (const sx of [-hw, hw]) {
        for (const sz of [-hd, hd]) {
          frameParts.push(
            bakeTransform(new THREE.BoxGeometry(0.11, eaveH, 0.11), [sx, eaveH * 0.5, sz])
          );
        }
      }
      // Top eave beam connecting the posts around the viewing gap
      frameParts.push(
        bakeTransform(new THREE.BoxGeometry(bw, 0.09, 0.09), [0, eaveH - 0.04, -hd]),
        bakeTransform(new THREE.BoxGeometry(bw, 0.09, 0.09), [0, eaveH - 0.04, hd]),
        bakeTransform(new THREE.BoxGeometry(0.09, 0.09, bd), [-hw, eaveH - 0.04, 0]),
        bakeTransform(new THREE.BoxGeometry(0.09, 0.09, bd), [hw, eaveH - 0.04, 0])
      );
      const frameMesh = new THREE.Mesh(trackGeo(mergePartGeos(frameParts)), crateMat);
      frameMesh.castShadow = true;
      frameMesh.receiveShadow = true;
      bGroup.add(frameMesh);

      // 3 Half-Log Paint-Splattered Walls (front + left + right, leaving rear entry open!)
      const wallParts: THREE.BufferGeometry[] = [
        bakeTransform(new THREE.BoxGeometry(bw, wallH, wallT), [0, 0.12 + wallH * 0.5, -hd]),
        bakeTransform(new THREE.BoxGeometry(bw, wallH, wallT), [0, 0.12 + wallH * 0.5, hd]),
        bakeTransform(new THREE.BoxGeometry(wallT, wallH, bd), [-openFaceSign * hw, 0.12 + wallH * 0.5, 0]),
      ];
      const wallMesh = new THREE.Mesh(trackGeo(mergePartGeos(wallParts)), logWallMat);
      wallMesh.castShadow = true;
      wallMesh.receiveShadow = true;
      bGroup.add(wallMesh);

      // Open-Gable Pitched Wooden A-Frame Roof (exact silhouette of Photos 1 & 2!)
      const slopeRise = roofPeakH - eaveH;
      const slopeRun = hd + 0.16;
      const slopeLen = Math.hypot(slopeRise, slopeRun);
      const slopeAng = Math.atan2(slopeRise, slopeRun);
      const roofParts: THREE.BufferGeometry[] = [
        bakeTransform(
          new THREE.BoxGeometry(bw + 0.24, 0.075, slopeLen),
          [0, eaveH + slopeRise * 0.5, -slopeRun * 0.5],
          [-slopeAng, 0, 0]
        ),
        bakeTransform(
          new THREE.BoxGeometry(bw + 0.24, 0.075, slopeLen),
          [0, eaveH + slopeRise * 0.5, slopeRun * 0.5],
          [slopeAng, 0, 0]
        ),
        // Ridge beam
        bakeTransform(new THREE.BoxGeometry(bw + 0.26, 0.09, 0.09), [0, roofPeakH, 0]),
      ];
      const roofMesh = new THREE.Mesh(trackGeo(mergePartGeos(roofParts)), splatWoodMat);
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      bGroup.add(roofMesh);
    } else if (b.kind === 'shield') {
      // Photo 1 Authentic Freestanding Slatted Wooden A-Frame Paintball Barricade Shield
      const alongX = bw >= bd;
      const span = Math.max(1.25, alongX ? bw : bd);
      const depth = Math.max(0.55, alongX ? bd : bw);
      const shieldGrp = new THREE.Group();
      if (!alongX) shieldGrp.rotation.y = Math.PI * 0.5;

      // 6 slightly gapped horizontal weathered planks coated in yellow-green paintball residue
      const plankParts: THREE.BufferGeometry[] = [];
      const plankCount = 6;
      const plankH = (bh * 0.92) / plankCount;
      for (let i = 0; i < plankCount; i++) {
        const py = 0.08 + (i + 0.5) * plankH;
        plankParts.push(
          bakeTransform(new THREE.BoxGeometry(span, plankH * 0.86, 0.07), [0, py, 0])
        );
      }
      const plankMesh = new THREE.Mesh(trackGeo(mergePartGeos(plankParts)), splatWoodMat);
      plankMesh.castShadow = true;
      plankMesh.receiveShadow = true;
      shieldGrp.add(plankMesh);

      // Left & right upright timber posts + diagonal rear A-frame support braces + base skids
      const braceParts: THREE.BufferGeometry[] = [];
      const braceLen = Math.hypot(bh * 0.76, depth * 0.88);
      const braceAng = Math.atan2(depth * 0.88, bh * 0.76);
      for (const sx of [-span * 0.44, span * 0.44]) {
        braceParts.push(
          bakeTransform(new THREE.BoxGeometry(0.11, bh, 0.11), [sx, bh * 0.5, 0.04]),
          bakeTransform(
            new THREE.BoxGeometry(0.08, braceLen, 0.08),
            [sx, bh * 0.38, -depth * 0.44],
            [braceAng, 0, 0]
          ),
          bakeTransform(
            new THREE.BoxGeometry(0.08, braceLen, 0.08),
            [sx, bh * 0.38, depth * 0.44],
            [-braceAng, 0, 0]
          ),
          bakeTransform(new THREE.BoxGeometry(0.09, 0.07, depth * 1.05), [sx, 0.035, 0])
        );
      }
      const braceMesh = new THREE.Mesh(trackGeo(mergePartGeos(braceParts)), crateMat);
      braceMesh.castShadow = true;
      braceMesh.receiveShadow = true;
      shieldGrp.add(braceMesh);
      bGroup.add(shieldGrp);
    } else if (b.kind === 'spool') {
      // Photo 1 & 2 Iconic Weathered Wooden Cable Spools (standing/clustered + optional dry brushwood camo pile!)
      const reelR = Math.max(0.56, Math.min(0.68, bh * 0.54));
      const reelW = 0.62;
      const flangeGeo = trackGeo(new THREE.CylinderGeometry(reelR, reelR, 0.07, 20));
      flangeGeo.rotateZ(Math.PI * 0.5);
      const coreGeo = trackGeo(new THREE.CylinderGeometry(reelR * 0.52, reelR * 0.52, reelW - 0.12, 16));
      coreGeo.rotateZ(Math.PI * 0.5);
      const hubGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.09, reelW + 0.02, 10));
      hubGeo.rotateZ(Math.PI * 0.5);
      const spoolFlangeMats: THREE.Material[] = [crateMat, cableSpoolMat, cableSpoolMat];
      const darkHubMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x181512, roughness: 0.95 }));

      const buildOneSpool = (ox: number, oz: number, ry: number, tiltZ = 0) => {
        const sp = new THREE.Group();
        sp.position.set(ox, reelR * 0.96, oz);
        sp.rotation.set(0, ry, tiltZ);
        const fL = new THREE.Mesh(flangeGeo, spoolFlangeMats);
        fL.position.x = -reelW * 0.5;
        fL.castShadow = true;
        fL.receiveShadow = true;
        sp.add(fL);
        const fR = new THREE.Mesh(flangeGeo, spoolFlangeMats);
        fR.position.x = reelW * 0.5;
        fR.castShadow = true;
        fR.receiveShadow = true;
        sp.add(fR);
        const core = new THREE.Mesh(coreGeo, crateMat);
        core.castShadow = true;
        core.receiveShadow = true;
        sp.add(core);
        sp.add(new THREE.Mesh(hubGeo, darkHubMat));
        bGroup.add(sp);
      };

      const alongX = bw >= bd;
      const spread = Math.max(0.58, (alongX ? bw : bd) * 0.28);
      if (alongX) {
        buildOneSpool(-spread, -0.14, 0.34, 0.04);
        buildOneSpool(spread, 0.16, -0.42, -0.05);
      } else {
        buildOneSpool(-0.15, -spread, 1.28, 0.04);
        buildOneSpool(0.16, spread, 1.88, -0.04);
      }

      // Authentic draped dry pine brushwood mound (exact center-field feature of Photos 1 & 2!)
      if (Math.max(bw, bd) >= 2.2 || bunkerIdx % 2 === 1) {
        const brushGeo = trackGeo(createOrganicGraniteGeo(0.76, 1, bunkerIdx * 2.7));
        const brush = new THREE.Mesh(brushGeo, brushwoodMat);
        brush.scale.set(alongX ? bw * 0.56 : 0.85, 0.72, alongX ? 0.85 : bd * 0.56);
        brush.position.set(0, 0.58, 0);
        brush.castShadow = true;
        brush.receiveShadow = true;
        bGroup.add(brush);
      }
    } else if (b.kind === 'tires') {
      // Photo 2 Background: Dense Staggered Stacked Black Rubber Tire Barricade
      const alongX = bw >= bd;
      const span = alongX ? bw : bd;
      const tireR = 0.36;
      const tireTube = 0.145;
      const cols = Math.max(2, Math.round(span / (tireR * 1.92)));
      const rows = 4;
      const inFieldTireGeo = trackGeo(new THREE.TorusGeometry(tireR, tireTube, 7, 14));
      inFieldTireGeo.rotateX(Math.PI * 0.5);

      const tirePositions: Array<[number, number, number, number, number]> = [];
      for (let c = 0; c < cols; c++) {
        const alongPos = cols === 1 ? 0 : -span * 0.5 + tireR + (c / (cols - 1)) * Math.max(0.1, span - tireR * 2);
        const colRows = c === 0 || c === cols - 1 ? rows - 1 : rows;
        for (let r = 0; r < colRows; r++) {
          const tx = alongX ? alongPos + (rand() - 0.5) * 0.08 : (rand() - 0.5) * 0.1;
          const tz = alongX ? (rand() - 0.5) * 0.1 : alongPos + (rand() - 0.5) * 0.08;
          tirePositions.push([
            tx,
            0.14 + r * 0.275,
            tz,
            (rand() - 0.5) * 0.08,
            (rand() - 0.5) * 0.08,
          ]);
        }
      }
      // One leaning spare tire propped against the stack edge
      tirePositions.push([
        alongX ? span * 0.5 - 0.12 : 0.34,
        0.35,
        alongX ? 0.34 : span * 0.5 - 0.12,
        Math.PI * 0.42,
        0.24,
      ]);

      const tInst = new THREE.InstancedMesh(inFieldTireGeo, sharedTireMat, tirePositions.length);
      tInst.castShadow = true;
      tInst.receiveShadow = true;
      const tDummy = new THREE.Object3D();
      for (let i = 0; i < tirePositions.length; i++) {
        const [tx, ty, tz, rx, rz] = tirePositions[i];
        tDummy.position.set(tx, ty, tz);
        tDummy.rotation.set(rx, rand() * Math.PI, rz);
        tDummy.scale.setScalar(1);
        tDummy.updateMatrix();
        tInst.setMatrixAt(i, tDummy.matrix);
      }
      tInst.instanceMatrix.needsUpdate = true;
      tInst.computeBoundingSphere();
      bGroup.add(tInst);
    } else if (b.kind === 'tree') {
      // Photos 1 & 2: Live Tall Slender Whitewashed Turkish Pine Tree Growing Right Inside the Arena!
      const trunkR = Math.max(0.24, Math.min(0.42, bw * 0.45));
      const trunkH = 9.4 + (bunkerIdx % 3) * 0.9;
      const leanX = ((bunkerIdx % 5) - 2) * 0.015;
      const leanZ = (((bunkerIdx * 3) % 5) - 2) * 0.015;

      const trunk = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(trunkR * 0.46, trunkR, trunkH, 9)),
        whitewashedBarkMat
      );
      trunk.position.set(0, trunkH * 0.5 - 0.05, 0);
      trunk.rotation.set(leanX, bunkerIdx * 1.1, leanZ);
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      bGroup.add(trunk);

      // Subtle upper limb stubs above player sightline (3.9m+) so trunks read like living forest pines
      for (let br = 0; br < 2; br++) {
        const bAng = bunkerIdx * 2.1 + br * 2.6;
        const limb = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.04, 0.085, 1.5, 6)),
          barkMat
        );
        limb.position.set(Math.cos(bAng) * 0.55, 4.1 + br * 1.1, Math.sin(bAng) * 0.55);
        limb.rotation.set(Math.sin(bAng) * 0.72, bAng, -Math.cos(bAng) * 0.72);
        bGroup.add(limb);
      }

      // High overarching pine canopy (starting at 4.5m so combat sightlines stay crystal clear!)
      const canopyScale = 0.85 + (bunkerIdx % 3) * 0.1;
      const canopyYs = [4.65, 6.2, 7.65, 8.95];
      for (let k = 0; k < canopyYs.length; k++) {
        const tier = new THREE.Mesh(sharedPineTierGeos[k + 1], pineFoliageMat);
        tier.position.set(leanZ * -canopyYs[k], canopyYs[k], leanX * canopyYs[k]);
        tier.rotation.y = bunkerIdx * 0.7 + k * 0.95;
        tier.scale.set(canopyScale, canopyScale * 0.92, canopyScale);
        tier.castShadow = k < 2;
        bGroup.add(tier);
      }
    } else if (b.kind === 'rock') {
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

