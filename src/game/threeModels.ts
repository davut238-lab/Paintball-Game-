import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  AKDAMAR_PHOTO_SKYBOX_URL,
  START_BOX_WIDTH,
  TEAM_PALETTE,
  WALL_THICKNESS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './arenas';
import {
  HUT_DOOR_HALF_RATIO,
  HUT_DOOR_TOP_M,
  HUT_EAVE_HEIGHT_M,
  HUT_WALL_THICKNESS_2D,
  HUT_WINDOW_HALF_RATIO,
  HUT_WINDOW_SILL_M,
  HUT_WINDOW_TOP_M,
} from './physics';
import {
  createAlpineHotelFacadeTexture,
  createArenaFloorTexture,
  createBirchBarkTexture,
  createBrushwoodCamoTexture,
  createCableSpoolTexture,
  createCarbonFiberTexture,
  createChainLinkFenceTexture,
  createConcreteBlockTexture,
  createCorrugatedMetalTexture,
  createFabricBumpMap,
  createForestFernTexture,
  createForestFloorBumpMap,
  createFrostedFuelDrumTexture,
  createGoggleStrapTexture,
  createGrassBladeTexture,
  createIcyFrostSideMaps,
  createLeafCanopyVolumeTexture,
  createLogEndTexture,
  createMarkerBodyTexture,
  createMossyRockTexture,
  createMountainSlopeTexture,
  createMuzzleFlashTexture,
  createNaturalSkyTexture,
  createNettingTexture,
  createOperatorFaceTexture,
  createPaintballJerseyTexture,
  createPaintballPantsTexture,
  createPaintSplatteredWoodTexture,
  createParkBannerTexture,
  createPineBoughTexture,
  createRockBumpMap,
  createRustyBarrelTexture,
  createSkiCrateTexture,
  createSkiSafetyNetTexture,
  createSnowplowHazardBarrierTexture,
  createSnowSparklePBRMaps,
  createSnowyMountainTexture,
  createSnowyPineBoughTexture,
  createSoftContactShadowTexture,
  createSunbeamTexture,
  createTerrainDetailTexture,
  createTreeBarkBumpMap,
  createTreeBarkTexture,
  createUludagPhotoBackdropTexture,
  createUludagSignTexture,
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
  if (b.id.startsWith('ak_')) {
    if (b.invisible) {
      if (b.kind === 'tree') return 5.2;
      return 2.6;
    }
    // Authentic human-scale outdoor paintball cover heights on Akdamar (full crouch cover + peek/lean gameplay)
    if (b.kind === 'concrete') return 1.32;
    if (b.kind === 'shield') return 1.56;
    if (b.kind === 'log') return 1.18;
    if (b.kind === 'crate') return 1.34;
    if (b.kind === 'barrel') return 1.22;
    if (b.kind === 'rock') return 1.25;
  }
  if (b.kind === 'church') return 12.0;
  if (b.kind === 'hut') return 3.15;
  if (b.kind === 'shield') return b.tall ? 1.78 : 1.38;
  if (b.kind === 'spool') return 1.18;
  if (b.kind === 'tires') return b.tall ? 1.54 : 1.24;
  if (b.kind === 'tree') return 6.0;
  if (b.kind === 'snake') return 1.12;
  if (b.kind === 'barrel') return 1.26;
  if (b.kind === 'concrete') return 1.46;
  if (b.kind === 'log') return b.tall ? 1.62 : 1.22;
  if (b.kind === 'rock') return b.tall ? Math.max(1.72, b.heightFactor * 0.072) : 1.32;
  if (b.kind === 'crate') return b.tall ? Math.max(1.75, b.heightFactor * 0.078) : 1.32;
  if (!b.tall) return 1.2;
  return Math.max(2.05, b.heightFactor * 0.084);
}

export interface FirstPersonWeaponRig {
  root: THREE.Group;
  leftArmGroup: THREE.Group;
  rightArmGroup: THREE.Group;
  magGroup: THREE.Group;
  boltCarrier: THREE.Mesh;
  chargingHandle: THREE.Mesh;
  muzzleFlash: THREE.Object3D;
  muzzleFlash2?: THREE.Object3D;
  hopperBalls: THREE.Mesh[];
  opticDot: THREE.Mesh;
  paintMaterial: THREE.MeshStandardMaterial;
  dispose: () => void;
}

/**
 * Heavy Real-Steel MilSim Tactical Rifle (HK416 / M4A1 SOPMOD inspired)
 * held by two articulated tactical gloved hands, complete with forged upper/lower receiver,
 * reciprocating brushed-steel bolt carrier, milled Picatinny top rail, ventilated M-LOK
 * handguard, curved 30-round tactical box magazine with translucent witness window,
 * collapsible SOPMOD buttstock, armored EOTech holographic sight / sniper scope,
 * and class-specific heavy fluted barrels & ported muzzle brakes.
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
  const camoSleeveTex = trackTex(createPaintballJerseyTexture('blue', 0, anisotropy));
  const fabricBump = trackTex(createFabricBumpMap(anisotropy));

  // Forged Parkerized / Cerakote gunmetal steel receiver
  const receiverMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: markerBodyTex,
      bumpMap: fabricBump,
      bumpScale: 0.0035,
      roughness: 0.34,
      metalness: 0.82,
      envMapIntensity: 1.32,
    })
  );
  // Deep matte anodized military steel (rails, gas block, optic hood, muzzle brake)
  const gunMetalDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1d22,
      roughness: 0.36,
      metalness: 0.8,
      envMapIntensity: 1.25,
    })
  );
  // Titanium-graphite anodized aluminum (M-LOK handguard, scope body, barrel shroud)
  const railGunmetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262b33,
      roughness: 0.38,
      metalness: 0.74,
      envMapIntensity: 1.22,
    })
  );
  // Brushed CNC stainless steel (reciprocating bolt carrier, barrel flutes, pins, trigger)
  const gunMetalSilver = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb5beca,
      roughness: 0.18,
      metalness: 0.94,
      envMapIntensity: 1.48,
    })
  );
  // Blued heavy barrel steel
  const barrelSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x20252d,
      roughness: 0.28,
      metalness: 0.88,
      envMapIntensity: 1.38,
    })
  );
  // Matte stippled military nylon polymer (grip, collapsible stock, magazine shell, AFG)
  const polymerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16181c,
      bumpMap: fabricBump,
      bumpScale: 0.012,
      roughness: 0.74,
      metalness: 0.08,
      envMapIntensity: 0.85,
    })
  );
  // Tactical Flat Dark Earth (FDE) coyote rail covers & stock hardware for authentic MilSim two-tone contrast
  const fdeAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c5240,
      bumpMap: fabricBump,
      bumpScale: 0.009,
      roughness: 0.66,
      metalness: 0.14,
      envMapIntensity: 0.9,
    })
  );
  // Subtle team-anodized accent strip (keeps team paint identity sleek & realistic)
  const accentAnodized = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(paintColor),
      roughness: 0.3,
      metalness: 0.65,
      envMapIntensity: 1.2,
    })
  );
  const carbonStockMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: carbonTex,
      bumpMap: fabricBump,
      bumpScale: 0.006,
      roughness: 0.28,
      metalness: 0.38,
      envMapIntensity: 1.25,
    })
  );
  const armPadSleeveMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: camoSleeveTex,
      bumpMap: fabricBump,
      bumpScale: 0.016,
      roughness: 0.86,
      metalness: 0.02,
    })
  );
  const gloveLeatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2228,
      bumpMap: fabricBump,
      bumpScale: 0.014,
      roughness: 0.74,
      metalness: 0.08,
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
      emissiveIntensity: 0.24,
      roughness: 0.16,
      metalness: 0.12,
    })
  );
  const magWindowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbe6f4,
      roughness: 0.14,
      metalness: 0.08,
      envMapIntensity: 1.35,
      transparent: true,
      opacity: 0.34,
    })
  );

  // =========================================================================
  // 1. FORGED UPPER & LOWER RECEIVER + RECIPROCATING STEEL BOLT CARRIER
  // =========================================================================
  // Upper forged steel receiver (aligned along -Z forward)
  const upperReceiver = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.048, 0.042, 0.236)),
    receiverMat
  );
  upperReceiver.position.set(0, 0.016, -0.018);
  root.add(upperReceiver);

  // Chamfered upper receiver shoulders for real CNC-machined bevels
  const bevelGeo = trackGeo(new THREE.BoxGeometry(0.008, 0.011, 0.232));
  for (const sx of [-1, 1]) {
    const bevel = new THREE.Mesh(bevelGeo, gunMetalDark);
    bevel.position.set(sx * 0.022, 0.035, -0.018);
    bevel.rotation.z = sx * 0.68;
    root.add(bevel);
  }

  // Lower forged receiver + sculpted trigger housing
  const lowerReceiver = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.045, 0.042, 0.21)),
    receiverMat
  );
  lowerReceiver.position.set(0, -0.024, -0.012);
  root.add(lowerReceiver);

  // Flared beveled tactical magwell at front of lower receiver
  const magwell = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.052, 0.052, 0.074)),
    gunMetalDark
  );
  magwell.position.set(0, -0.036, -0.082);
  root.add(magwell);

  const magwellFlare = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.057, 0.012, 0.08)),
    railGunmetalMat
  );
  magwellFlare.position.set(0, -0.061, -0.082);
  root.add(magwellFlare);

  // Right-side Ejection Port recess + Brushed Steel Reciprocating Bolt Carrier (animates on every shot!)
  const portRecess = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.006, 0.022, 0.078)),
    polymerMat
  );
  portRecess.position.set(0.022, 0.016, -0.034);
  root.add(portRecess);

  const boltCarrier = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.008, 0.019, 0.068)),
    gunMetalSilver
  );
  boltCarrier.position.set(0.0235, 0.016, -0.034);
  root.add(boltCarrier);

  // Hinged Dust Cover flap below ejection port + angled Brass Deflector wedge + Forward Assist
  const dustCover = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.006, 0.005, 0.074)),
    gunMetalDark
  );
  dustCover.position.set(0.026, 0.002, -0.034);
  dustCover.rotation.z = -0.35;
  root.add(dustCover);

  const brassDeflector = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.014, 0.018, 0.02)),
    gunMetalDark
  );
  brassDeflector.position.set(0.027, 0.015, 0.016);
  brassDeflector.rotation.y = 0.42;
  root.add(brassDeflector);

  const forwardAssist = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.007, 0.0085, 0.024, 10)),
    gunMetalDark
  );
  forwardAssist.rotation.set(Math.PI * 0.5, 0, -0.25);
  forwardAssist.position.set(0.028, 0.008, 0.054);
  root.add(forwardAssist);

  // Left-side Fire Selector Switch, Bolt Catch Paddle & Steel Takedown Pins (clearly visible in FP!)
  const selectorHub = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0075, 0.0075, 0.007, 10)),
    gunMetalSilver
  );
  selectorHub.rotation.z = Math.PI * 0.5;
  selectorHub.position.set(-0.025, -0.022, 0.036);
  root.add(selectorHub);

  const selectorLever = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.006, 0.006, 0.024)),
    gunMetalDark
  );
  selectorLever.position.set(-0.027, -0.024, 0.026);
  selectorLever.rotation.x = 0.28;
  root.add(selectorLever);

  const boltCatch = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.007, 0.022, 0.014)),
    gunMetalDark
  );
  boltCatch.position.set(-0.026, -0.012, -0.056);
  root.add(boltCatch);

  const pinGeo = trackGeo(new THREE.CylinderGeometry(0.0042, 0.0042, 0.052, 8));
  for (const pz of [-0.048, 0.068]) {
    const pin = new THREE.Mesh(pinGeo, gunMetalSilver);
    pin.rotation.z = Math.PI * 0.5;
    pin.position.set(0, -0.018, pz);
    root.add(pin);
  }

  // Subtle metallic team-color accent bar milled into receiver flank
  const teamAccentBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.05, 0.0045, 0.088)),
    accentAnodized
  );
  teamAccentBar.position.set(0, -0.004, -0.024);
  root.add(teamAccentBar);

  // Ambidextrous Rear T-Handle Charging Handle (racks backward at end of reload!)
  const chargingHandle = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.052, 0.01, 0.02)),
    gunMetalDark
  );
  chargingHandle.position.set(0, 0.032, 0.106);
  root.add(chargingHandle);

  // =========================================================================
  // 2. ERGONOMIC PISTOL GRIP, WINTER TRIGGER GUARD & MATCH TRIGGER
  // =========================================================================
  const grip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.035, 0.122, 0.052)),
    polymerMat
  );
  grip.position.set(0, -0.086, 0.056);
  grip.rotation.x = 0.28;
  root.add(grip);

  // Beavertail backstrap & textured grip baseplate
  const gripBackstrap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.032, 0.032, 0.028)),
    fdeAccentMat
  );
  gripBackstrap.position.set(0, -0.045, 0.074);
  gripBackstrap.rotation.x = 0.42;
  root.add(gripBackstrap);

  const gripCap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.038, 0.012, 0.056)),
    gunMetalDark
  );
  gripCap.position.set(0, -0.145, 0.073);
  gripCap.rotation.x = 0.28;
  root.add(gripCap);

  // Enlarged tactical trigger guard + curved brushed-steel match trigger
  const triggerGuardBottom = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.022, 0.008, 0.078)),
    gunMetalDark
  );
  triggerGuardBottom.position.set(0, -0.078, -0.008);
  triggerGuardBottom.rotation.x = -0.08;
  root.add(triggerGuardBottom);

  const triggerBlade = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.006, 0.036, 0.01)),
    gunMetalSilver
  );
  triggerBlade.position.set(0, -0.056, 0.004);
  triggerBlade.rotation.x = 0.24;
  root.add(triggerBlade);

  // =========================================================================
  // 3. HEAVY COLLAPSIBLE SOPMOD TACTICAL BUTTSTOCK (Buffer Tube + Cheek Weld)
  // =========================================================================
  const castleNut = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.016, 12)),
    gunMetalSilver
  );
  castleNut.rotation.x = Math.PI * 0.5;
  castleNut.position.set(0, 0.008, 0.106);
  root.add(castleNut);

  const bufferTube = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0185, 0.0185, 0.22, 14)),
    gunMetalDark
  );
  bufferTube.rotation.x = Math.PI * 0.5;
  bufferTube.position.set(0, 0.008, 0.21);
  root.add(bufferTube);

  // Sloped SOPMOD cheek-weld stock saddle (houses compact rear HPA pressure line cleanly)
  const stockBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.052, 0.088, 0.17)),
    polymerMat
  );
  stockBody.position.set(0, -0.016, 0.26);
  root.add(stockBody);

  const stockCheekTube = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.025, 0.027, 0.165, 12)),
    carbonStockMat
  );
  stockCheekTube.rotation.x = Math.PI * 0.5;
  stockCheekTube.position.set(0, 0.014, 0.258);
  root.add(stockCheekTube);

  const stockLatch = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.026, 0.022, 0.068)),
    fdeAccentMat
  );
  stockLatch.position.set(0, -0.064, 0.245);
  root.add(stockLatch);

  // Micro HPA pressure gauge neatly recessed into left side of stock receiver block
  const gaugeBezel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 12)),
    gunMetalSilver
  );
  gaugeBezel.rotation.z = Math.PI * 0.5;
  gaugeBezel.position.set(-0.025, -0.012, 0.19);
  root.add(gaugeBezel);

  // =========================================================================
  // 4. FULL-LENGTH MILLED PICATINNY TOP RAIL & VENTILATED M-LOK HANDGUARD
  // =========================================================================
  const handguardLen =
    weaponId === 'sniper' || weaponId === 'rail'
      ? 0.3
      : weaponId === 'lmg'
        ? 0.28
        : weaponId === 'smg'
          ? 0.165
          : weaponId === 'scatter'
            ? 0.21
            : 0.245;
  const handguardZ = -0.136 - handguardLen * 0.5;

  // Main upper Picatinny rail spine running continuously across receiver + handguard
  const totalRailLen = 0.232 + handguardLen;
  const railCenterZ = 0.098 - totalRailLen * 0.5;
  const topRailSpine = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.026, 0.01, totalRailLen)),
    gunMetalDark
  );
  topRailSpine.position.set(0, 0.041, railCenterZ);
  root.add(topRailSpine);

  // Individual milled Picatinny cross-lugs along top rail (catches dynamic directional sunlight!)
  const lugGeo = trackGeo(new THREE.BoxGeometry(0.029, 0.0045, 0.0075));
  const numLugs = Math.floor(totalRailLen / 0.018);
  for (let i = 0; i < numLugs; i++) {
    const lz = 0.088 - i * 0.018;
    const lug = new THREE.Mesh(lugGeo, railGunmetalMat);
    lug.position.set(0, 0.0465, lz);
    root.add(lug);
  }

  // Heavy Free-Float Octagonal M-LOK Handguard
  const handguardCore = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0275, 0.0285, handguardLen, 8)),
    railGunmetalMat
  );
  handguardCore.rotation.x = Math.PI * 0.5;
  handguardCore.rotation.y = Math.PI / 8;
  handguardCore.position.set(0, 0.012, handguardZ);
  root.add(handguardCore);

  // Barrel nut locking collar joining upper receiver & M-LOK handguard
  const barrelNut = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.051, 0.052, 0.028)),
    gunMetalDark
  );
  barrelNut.position.set(0, 0.011, -0.144);
  root.add(barrelNut);

  // Dark recessed M-LOK ventilation slots along both flanks of the handguard
  const slotGeo = trackGeo(new THREE.BoxGeometry(0.004, 0.008, 0.028));
  const numSlots = Math.max(3, Math.floor((handguardLen - 0.04) / 0.045));
  for (let s = 0; s < numSlots; s++) {
    const sz = -0.175 - s * 0.045;
    for (const sx of [-1, 1]) {
      const slot = new THREE.Mesh(slotGeo, polymerMat);
      slot.position.set(sx * 0.027, 0.012, sz);
      root.add(slot);
    }
  }

  // FDE Tactical Rail Grip Panels along left/right M-LOK flanks
  const railPanelGeo = trackGeo(new THREE.BoxGeometry(0.006, 0.017, 0.115));
  for (const sx of [-1, 1]) {
    const panel = new THREE.Mesh(railPanelGeo, fdeAccentMat);
    panel.position.set(sx * 0.0285, 0.004, -0.24);
    root.add(panel);
  }

  // Side-mounted PEQ-15 Tactical Laser/Illuminator Module near front of handguard
  const peqBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.036, 0.022, 0.072)),
    fdeAccentMat
  );
  peqBody.position.set(0.026, 0.034, -0.305);
  root.add(peqBody);

  const peqLensMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0xef4444,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.4,
    })
  );
  const peqEmitter = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 10)),
    peqLensMat
  );
  peqEmitter.rotation.x = Math.PI * 0.5;
  peqEmitter.position.set(0.032, 0.035, -0.343);
  root.add(peqEmitter);

  // Low-profile Flip-Up Front Iron Sight Post at tip of handguard
  const frontSightBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.022, 0.014, 0.024)),
    gunMetalDark
  );
  frontSightBase.position.set(0, 0.052, -0.138 - handguardLen + 0.018);
  root.add(frontSightBase);

  // Ergonomic Angled Tactical Foregrip (AFG) bolted under M-LOK handguard
  if (weaponId !== 'scatter') {
    const afgBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.032, 0.028, 0.115)),
      polymerMat
    );
    afgBody.position.set(0, -0.026, -0.238);
    afgBody.rotation.x = 0.18;
    root.add(afgBody);

    const afgStop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.034, 0.038, 0.024)),
      polymerMat
    );
    afgStop.position.set(0, -0.038, -0.285);
    afgStop.rotation.x = -0.25;
    root.add(afgStop);
  }

  // =========================================================================
  // 5. CURVED 30-ROUND TACTICAL BOX MAGAZINE WITH TRANSLUCENT WITNESS WINDOW
  // =========================================================================
  const magGroup = new THREE.Group();
  magGroup.position.set(0, -0.062, -0.082);
  root.add(magGroup);

  // Upper straight magazine body seating cleanly inside magwell
  const magUpper = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.032, 0.086, 0.064)),
    polymerMat
  );
  magUpper.position.set(0, -0.038, 0);
  magGroup.add(magUpper);

  // Lower curved magazine extension (authentic STANAG / PMAG curve forward)
  const magLower = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.032, 0.088, 0.064)),
    polymerMat
  );
  magLower.position.set(0, -0.114, -0.012);
  magLower.rotation.x = -0.24;
  magGroup.add(magLower);

  // Horizontal polymer grip ribs along magazine spine
  const magRibGeo = trackGeo(new THREE.BoxGeometry(0.035, 0.0055, 0.066));
  for (let r = 0; r < 4; r++) {
    const rib = new THREE.Mesh(magRibGeo, gunMetalDark);
    rib.position.set(0, -0.032 - r * 0.024, -r * 0.003);
    rib.rotation.x = r >= 2 ? -0.22 : 0;
    magGroup.add(rib);
  }

  // Flared steel floorplate & FDE tactical ranger pull-tab at bottom of magazine
  const magFloorplate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.038, 0.013, 0.072)),
    fdeAccentMat
  );
  magFloorplate.position.set(0, -0.158, -0.022);
  magFloorplate.rotation.x = -0.24;
  magGroup.add(magFloorplate);

  // Translucent smoked side witness windows showing remaining paint rounds cleanly stacked!
  const windowGeo = trackGeo(new THREE.BoxGeometry(0.0345, 0.072, 0.022));
  const magWindow = new THREE.Mesh(windowGeo, magWindowMat);
  magWindow.position.set(0, -0.082, -0.005);
  magWindow.rotation.x = -0.12;
  magGroup.add(magWindow);

  const hopperBalls: THREE.Mesh[] = [];
  const pbGeo = trackGeo(new THREE.SphereGeometry(0.0085, 8, 8));
  for (let i = 0; i < 8; i++) {
    const row = Math.floor(i / 2);
    const col = i % 2;
    const ball = new THREE.Mesh(pbGeo, paintBallMat);
    ball.position.set(
      (col === 0 ? -0.011 : 0.011),
      -0.052 - row * 0.018,
      -0.003 - row * 0.003
    );
    magGroup.add(ball);
    hopperBalls.push(ball);
  }

  // =========================================================================
  // 6. CLASS-SPECIFIC HEAVY STEEL BARRELS & PORTED MUZZLE BRAKES
  // =========================================================================
  let muzzleZ = -0.52;
  let muzzleFlash2: THREE.Object3D | undefined;

  if (weaponId === 'dual') {
    muzzleZ = -0.5;
    const bGeo = trackGeo(new THREE.CylinderGeometry(0.0125, 0.0145, 0.34, 14));
    const brakeGeo = trackGeo(new THREE.CylinderGeometry(0.0165, 0.015, 0.056, 10));
    for (const sx of [-0.021, 0.021]) {
      const b = new THREE.Mesh(bGeo, barrelSteelMat);
      b.rotation.x = Math.PI * 0.5;
      b.position.set(sx, 0.016, -0.31);
      root.add(b);

      const brake = new THREE.Mesh(brakeGeo, gunMetalDark);
      brake.rotation.x = Math.PI * 0.5;
      brake.position.set(sx, 0.016, -0.485);
      root.add(brake);

      const crown = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.0135, 0.0028, 6, 12)),
        gunMetalSilver
      );
      crown.position.set(sx, 0.016, -0.512);
      root.add(crown);
    }
    const twinClamp = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.072, 0.032, 0.044)),
      gunMetalSilver
    );
    twinClamp.position.set(0, 0.016, -0.41);
    root.add(twinClamp);
  } else if (weaponId === 'sniper') {
    muzzleZ = -0.68;
    // Heavy Match-Grade Fluted Steel Precision Barrel
    const barrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.014, 0.0185, 0.52, 16)),
      barrelSteelMat
    );
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.016, -0.38);
    root.add(barrel);

    // Fluted silver barrel ribs catching glint along extended match barrel
    const fluteGeo = trackGeo(new THREE.CylinderGeometry(0.0026, 0.0026, 0.2, 6));
    for (let f = 0; f < 4; f++) {
      const a = (f * Math.PI) / 2 + Math.PI / 4;
      const flute = new THREE.Mesh(fluteGeo, gunMetalSilver);
      flute.rotation.x = Math.PI * 0.5;
      flute.position.set(Math.cos(a) * 0.0145, 0.016 + Math.sin(a) * 0.0145, -0.51);
      root.add(flute);
    }

    // Folded heavy under-rail tactical bipod legs
    const bipodHub = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.034, 0.022, 0.036)),
      gunMetalDark
    );
    bipodHub.position.set(0, -0.022, -0.41);
    root.add(bipodHub);

    const legGeo = trackGeo(new THREE.CylinderGeometry(0.007, 0.008, 0.165, 8));
    for (const sx of [-0.024, 0.024]) {
      const leg = new THREE.Mesh(legGeo, railGunmetalMat);
      leg.rotation.x = Math.PI * 0.5;
      leg.position.set(sx, -0.026, -0.49);
      root.add(leg);
    }

    // Massive Barrett-style Twin-Baffle Steel Muzzle Brake
    const brakeCore = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.044, 0.03, 0.072)),
      gunMetalDark
    );
    brakeCore.position.set(0, 0.016, -0.655);
    root.add(brakeCore);
    for (const bz of [-0.635, -0.665]) {
      const baffle = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.048, 0.032, 0.009)),
        gunMetalSilver
      );
      baffle.position.set(0, 0.016, bz);
      root.add(baffle);
    }
  } else if (weaponId === 'scatter') {
    muzzleZ = -0.49;
    // Heavy Tactical Combat Shotgun Barrel + Perforated Steel Heat Shield + Under-Barrel Mag Tube + Pump
    const barrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.02, 0.022, 0.36, 16)),
      barrelSteelMat
    );
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.022, -0.3);
    root.add(barrel);

    // Steel heat shield shrouding upper half of barrel
    const heatShield = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.0245, 0.0245, 0.24, 14, 1, true, -Math.PI * 0.5, Math.PI)),
      railGunmetalMat
    );
    heatShield.rotation.x = Math.PI * 0.5;
    heatShield.position.set(0, 0.024, -0.26);
    root.add(heatShield);

    // Under-barrel steel tubular magazine & heavy clamp
    const magTube = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.0155, 0.0155, 0.32, 14)),
      gunMetalDark
    );
    magTube.rotation.x = Math.PI * 0.5;
    magTube.position.set(0, -0.014, -0.28);
    root.add(magTube);

    const barrelClamp = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.036, 0.056, 0.026)),
      gunMetalSilver
    );
    barrelClamp.position.set(0, 0.005, -0.42);
    root.add(barrelClamp);

    // Heavy ribbed combat pump-action forend
    const pump = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.027, 0.028, 0.145, 14)),
      polymerMat
    );
    pump.rotation.x = Math.PI * 0.5;
    pump.position.set(0, -0.014, -0.24);
    root.add(pump);

    // Breacher tactical standoff muzzle crown
    const breacher = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.025, 0.022, 0.048, 12)),
      gunMetalDark
    );
    breacher.rotation.x = Math.PI * 0.5;
    breacher.position.set(0, 0.022, -0.478);
    root.add(breacher);
  } else if (weaponId === 'smg') {
    // Compact Integrally Suppressed Tactical SMG (MP-9 Style) + Angled Foregrip
    muzzleZ = -0.45;
    const suppressor = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.021, 0.021, 0.22, 16)),
      gunMetalDark
    );
    suppressor.rotation.x = Math.PI * 0.5;
    suppressor.position.set(0, 0.016, -0.33);
    root.add(suppressor);

    // Subtle machined cooling rings along suppressor body
    for (const sz of [-0.26, -0.32, -0.38]) {
      const ring = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.0215, 0.0022, 6, 16)),
        gunMetalSilver
      );
      ring.position.set(0, 0.016, sz);
      root.add(ring);
    }

    // Compact vertical-angled stub foregrip
    const stubGrip = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.088, 10)),
      polymerMat
    );
    stubGrip.position.set(0, -0.044, -0.22);
    stubGrip.rotation.x = -0.22;
    root.add(stubGrip);
  } else if (weaponId === 'burst') {
    // Valkyrie 3-Round Burst Tactical Carbine: Heavy Fluted Barrel + Triple-Port Compensator + Laser Module
    muzzleZ = -0.57;
    const barrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.014, 0.017, 0.4, 16)),
      barrelSteelMat
    );
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.016, -0.35);
    root.add(barrel);

    // Side-mounted PEQ tactical target designator module
    const peqBox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.026, 0.024, 0.088)),
      fdeAccentMat
    );
    peqBox.position.set(0.032, 0.024, -0.29);
    root.add(peqBox);

    // Triple-chamber rectangular tactical compensator
    const comp = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.032, 0.028, 0.082)),
      gunMetalDark
    );
    comp.position.set(0, 0.016, -0.535);
    root.add(comp);

    for (const cz of [-0.51, -0.535, -0.56]) {
      const slot = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.036, 0.018, 0.007)),
        gunMetalSilver
      );
      slot.position.set(0, 0.016, cz);
      root.add(slot);
    }
  } else if (weaponId === 'lmg') {
    // Titan M249 Heavy Support LMG: Heavy Perforated Barrel Shroud + Twin-Drum Rotary Mag + Heavy Bipod
    muzzleZ = -0.6;
    const heavyBarrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.018, 0.021, 0.44, 16)),
      barrelSteelMat
    );
    heavyBarrel.rotation.x = Math.PI * 0.5;
    heavyBarrel.position.set(0, 0.016, -0.36);
    root.add(heavyBarrel);

    // Ventilated upper steel cooling jacket
    const jacket = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.027, 0.028, 0.25, 14, 1, true, -Math.PI * 0.55, Math.PI * 1.1)),
      railGunmetalMat
    );
    jacket.rotation.x = Math.PI * 0.5;
    jacket.position.set(0, 0.022, -0.3);
    root.add(jacket);

    // Twin high-capacity rotary drums under the magwell!
    const drumGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.072, 18));
    for (const dx of [-0.058, 0.058]) {
      const drum = new THREE.Mesh(drumGeo, polymerMat);
      drum.rotation.x = Math.PI * 0.5;
      drum.position.set(dx, -0.095, -0.055);
      root.add(drum);
      const drumCap = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.076, 14)),
        gunMetalDark
      );
      drumCap.rotation.x = Math.PI * 0.5;
      drumCap.position.set(dx, -0.095, -0.055);
      root.add(drumCap);
    }

    // Folded heavy under-rail bipod legs
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.008, 0.009, 0.19, 8));
    for (const sx of [-0.028, 0.028]) {
      const leg = new THREE.Mesh(legGeo, gunMetalDark);
      leg.rotation.x = Math.PI * 0.5;
      leg.position.set(sx, -0.028, -0.45);
      root.add(leg);
    }

    // Flared heavy flash hider
    const hider = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.024, 0.019, 0.068, 12)),
      gunMetalDark
    );
    hider.rotation.x = Math.PI * 0.5;
    hider.position.set(0, 0.016, -0.575);
    root.add(hider);
  } else if (weaponId === 'rail') {
    // Apex MK-II Magnetic Accelerator DMR: Twin Parallel Steel Rails + Illuminated Induction Core & Coils
    muzzleZ = -0.65;
    const railGlowMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.88,
      })
    );

    // Upper and lower parallel electromagnetic guide rails
    const railBarGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.014, 0.46));
    const upperRail = new THREE.Mesh(railBarGeo, railGunmetalMat);
    upperRail.position.set(0, 0.034, -0.41);
    root.add(upperRail);

    const lowerRail = new THREE.Mesh(railBarGeo, railGunmetalMat);
    lowerRail.position.set(0, -0.002, -0.41);
    root.add(lowerRail);

    // Glowing magnetic accelerator core channel between rails
    const coreStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.011, 0.014, 0.44)),
      railGlowMat
    );
    coreStrip.position.set(0, 0.016, -0.405);
    root.add(coreStrip);

    // 4 Machined titanium capacitor coil collars around the rails
    const coilGeo = trackGeo(new THREE.BoxGeometry(0.038, 0.048, 0.016));
    for (const cz of [-0.26, -0.36, -0.46, -0.56]) {
      const coil = new THREE.Mesh(coilGeo, gunMetalSilver);
      coil.position.set(0, 0.016, cz);
      root.add(coil);
    }

    // Split magnetic muzzle prongs
    for (const py of [0.034, -0.002]) {
      const prong = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.028, 0.012, 0.046)),
        gunMetalDark
      );
      prong.position.set(0, py, -0.635);
      root.add(prong);
    }
  } else {
    // Heavy Fluted MilSim Tactical Carbine Barrel + Low-Profile Gas Block + 3-Chamber Ported Compensator
    muzzleZ = -0.535;
    const barrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.0135, 0.016, 0.36, 16)),
      barrelSteelMat
    );
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.016, -0.335);
    root.add(barrel);

    // Mid-length steel gas block
    const gasBlock = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.024, 0.032, 0.036)),
      gunMetalDark
    );
    gasBlock.position.set(0, 0.021, -0.405);
    root.add(gasBlock);

    // 3-Chamber Ported Tactical Compensator / Muzzle Brake
    const compBody = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.0165, 0.0155, 0.068, 14)),
      gunMetalDark
    );
    compBody.rotation.x = Math.PI * 0.5;
    compBody.position.set(0, 0.016, -0.505);
    root.add(compBody);

    for (const cz of [-0.486, -0.505, -0.522]) {
      const portRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.0165, 0.0022, 6, 14)),
        gunMetalSilver
      );
      portRing.position.set(0, 0.016, cz);
      root.add(portRing);
    }
  }

  // =========================================================================
  // 7. ARMORED HOLOGRAPHIC SIGHT (OR 3D MAGNIFIED SNIPER SCOPE) — ALIGNED AT Y = 0.082
  // =========================================================================
  const opticGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      roughness: 0.06,
      metalness: 0.18,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const opticDotMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: weaponId === 'rail' ? 0x38bdf8 : weaponId === 'burst' ? 0x34d399 : 0xff3b30,
      transparent: true,
      opacity: 0.98,
    })
  );

  const opticDot = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.0021, 14)), opticDotMat);
  // Exact eye-level ADS center height (matched by baseY = -0.082 in engine.ts!)
  opticDot.position.set(0, 0.082, -0.018);

  if (weaponId === 'sniper' || weaponId === 'rail') {
    // 3D Magnified Tactical DMR Scope with Cantilever Rings & Elevation/Windage Turrets
    const scopeGroup = new THREE.Group();
    scopeGroup.position.set(0, 0.082, -0.02);
    root.add(scopeGroup);

    // Dual cantilever scope rings mounted onto top Picatinny rail
    const ringGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 16));
    const mountPostGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.028, 0.018));
    for (const rz of [-0.06, 0.032]) {
      const ring = new THREE.Mesh(ringGeo, gunMetalDark);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(0, 0, rz);
      scopeGroup.add(ring);

      const post = new THREE.Mesh(mountPostGeo, gunMetalDark);
      post.position.set(0, -0.022, rz);
      scopeGroup.add(post);
    }

    // Hollow-ended scope tube + objective bell + eyepiece bell
    const mainTube = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.0185, 0.0185, 0.175, 18, 1, true)),
      railGunmetalMat
    );
    mainTube.rotation.x = Math.PI * 0.5;
    scopeGroup.add(mainTube);

    const objBell = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.026, 0.019, 0.072, 18, 1, true)),
      gunMetalDark
    );
    objBell.rotation.x = Math.PI * 0.5;
    objBell.position.z = -0.118;
    scopeGroup.add(objBell);

    const eyeBell = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.019, 0.0225, 0.056, 18, 1, true)),
      gunMetalDark
    );
    eyeBell.rotation.x = Math.PI * 0.5;
    eyeBell.position.z = 0.105;
    scopeGroup.add(eyeBell);

    // Elevation (top) & Windage (right) micrometer turrets with silver knurled caps
    const elevTurret = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.011, 0.012, 0.018, 14)),
      gunMetalDark
    );
    elevTurret.position.set(0, 0.024, -0.014);
    scopeGroup.add(elevTurret);

    const windTurret = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.01, 0.011, 0.016, 14)),
      gunMetalDark
    );
    windTurret.rotation.z = Math.PI * 0.5;
    windTurret.position.set(0.023, 0, -0.014);
    scopeGroup.add(windTurret);

    const scopeLens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.018, 18)), opticGlassMat);
    scopeLens.position.set(0, 0, 0.06);
    scopeGroup.add(scopeLens);

    // Fine crosshair hairlines inside eyepiece
    const crossH = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.032, 0.0007, 0.0007)),
      gunMetalDark
    );
    crossH.position.set(0, 0, 0.058);
    scopeGroup.add(crossH);
    const crossV = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.0007, 0.032, 0.0007)),
      gunMetalDark
    );
    crossV.position.set(0, 0, 0.058);
    scopeGroup.add(crossV);

    opticDot.position.set(0, 0.082, 0.037);
    root.add(opticDot);
  } else {
    // Armored EOTech EXPS3-Style Military Holographic Weapon Sight
    const holoGroup = new THREE.Group();
    holoGroup.position.set(0, 0.052, -0.024);
    root.add(holoGroup);

    // Heavy quick-detach riser base
    const holoBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.042, 0.016, 0.094)),
      gunMetalDark
    );
    holoGroup.add(holoBase);

    // Forward battery housing compartment (iconic EOTech silhouette)
    const batteryPod = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.038, 0.022, 0.042)),
      fdeAccentMat
    );
    batteryPod.position.set(0, 0.016, -0.032);
    holoGroup.add(batteryPod);

    // Thick armored protective U-hood around holographic window
    const sideWallGeo = trackGeo(new THREE.BoxGeometry(0.0055, 0.04, 0.048));
    for (const sx of [-1, 1]) {
      const wall = new THREE.Mesh(sideWallGeo, railGunmetalMat);
      wall.position.set(sx * 0.021, 0.028, 0.006);
      holoGroup.add(wall);
    }
    const topArmor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.048, 0.0055, 0.05)),
      railGunmetalMat
    );
    topArmor.position.set(0, 0.0485, 0.006);
    holoGroup.add(topArmor);

    // Quick-detach side throw lever
    const qdLever = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.006, 0.01, 0.03)),
      gunMetalSilver
    );
    qdLever.position.set(-0.024, 0.0, 0.01);
    holoGroup.add(qdLever);

    // Anti-glare holographic window pane
    const holoGlass = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.034, 0.033)),
      opticGlassMat
    );
    holoGlass.position.set(0, 0.03, 0.006);
    holoGroup.add(holoGlass);

    // Subtle holographic outer ring attached directly to opticDot so it scales cleanly in ADS
    const holoRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.0065, 0.0078, 20)),
      opticDotMat
    );
    opticDot.add(holoRing);
    root.add(opticDot);
  }

  // =========================================================================
  // 8. ARTICULATED FIRST-PERSON TACTICAL GLOVED HANDS, FINGERS & CAMO BDU ARMS
  // =========================================================================
  const fpSleeveGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.037, -0.18),
        new THREE.Vector2(0.044, -0.11),
        new THREE.Vector2(0.052, 0.0),
        new THREE.Vector2(0.059, 0.13),
        new THREE.Vector2(0.064, 0.24),
      ],
      16
    )
  );
  const knuckleAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c323b,
      roughness: 0.42,
      metalness: 0.28,
      envMapIntensity: 1.1,
    })
  );
  const watchDialMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b1218,
      emissive: 0x16a34a,
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.3,
    })
  );
  const fingerProxGeo = trackGeo(new THREE.CapsuleGeometry(0.0094, 0.022, 5, 8));
  const fingerDistGeo = trackGeo(new THREE.CapsuleGeometry(0.0084, 0.018, 5, 8));
  const knuckleRidgeGeo = trackGeo(new THREE.SphereGeometry(0.0092, 8, 6));

  const addArticulatedFinger = (
    parent: THREE.Group,
    px: number,
    py: number,
    pz: number,
    rx: number,
    ry: number,
    rz: number,
    tipOffsetX: number,
    tipOffsetZ: number
  ) => {
    const prox = new THREE.Mesh(fingerProxGeo, gloveLeatherMat);
    prox.position.set(px, py, pz);
    prox.rotation.set(rx, ry, rz);
    parent.add(prox);

    const kPad = new THREE.Mesh(knuckleRidgeGeo, knuckleAccentMat);
    kPad.scale.set(1.1, 0.78, 0.95);
    kPad.position.set(px + tipOffsetX * 0.48, py + 0.003, pz + tipOffsetZ * 0.45);
    parent.add(kPad);

    const dist = new THREE.Mesh(fingerDistGeo, gloveLeatherMat);
    dist.position.set(px + tipOffsetX, py - 0.003, pz + tipOffsetZ);
    dist.rotation.set(rx + 0.12, ry * 1.25, rz * 1.05);
    parent.add(dist);
  };

  // --- RIGHT TRIGGER HAND & CAMO COMBAT SLEEVE ---
  const rightArmGroup = new THREE.Group();
  root.add(rightArmGroup);

  const rightPalm = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.031, 0.044, 6, 12)),
    gloveLeatherMat
  );
  rightPalm.scale.set(1.06, 0.94, 1.02);
  rightPalm.position.set(0.017, -0.076, 0.066);
  rightPalm.rotation.set(0.32, 0.06, 0.14);
  rightArmGroup.add(rightPalm);

  const rightKnuckleBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.045, 0.018, 0.024)),
    knuckleAccentMat
  );
  rightKnuckleBar.position.set(0.026, -0.066, 0.05);
  rightKnuckleBar.rotation.set(0.26, 0.22, 0.15);
  rightArmGroup.add(rightKnuckleBar);

  const rightThumb = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.0115, 0.032, 5, 8)),
    gloveLeatherMat
  );
  rightThumb.position.set(-0.015, -0.052, 0.058);
  rightThumb.rotation.set(0.58, 0.24, -0.68);
  rightArmGroup.add(rightThumb);

  // Trigger index finger resting cleanly onto the curved steel match trigger
  const triggerFingerProx = new THREE.Mesh(fingerProxGeo, gloveLeatherMat);
  triggerFingerProx.position.set(0.024, -0.054, 0.024);
  triggerFingerProx.rotation.set(Math.PI * 0.48, -0.22, 0.1);
  rightArmGroup.add(triggerFingerProx);
  const triggerFingerTip = new THREE.Mesh(fingerDistGeo, gloveLeatherMat);
  triggerFingerTip.position.set(0.009, -0.056, 0.003);
  triggerFingerTip.rotation.set(Math.PI * 0.44, -0.88, 0.18);
  rightArmGroup.add(triggerFingerTip);

  for (let f = 0; f < 3; f++) {
    addArticulatedFinger(
      rightArmGroup,
      0.009,
      -0.078 - f * 0.0175,
      0.038 + f * 0.006,
      0.2,
      0.24,
      Math.PI * 0.48,
      -0.018,
      -0.005
    );
  }

  const rightWrist = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.034, 0.038, 0.038, 14)),
    glovePadMat
  );
  rightWrist.position.set(0.044, -0.108, 0.116);
  rightWrist.rotation.set(1.18, 0, 0.34);
  rightArmGroup.add(rightWrist);

  const rightStrap = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.036, 0.0045, 6, 16)),
    knuckleAccentMat
  );
  rightStrap.position.set(0.042, -0.105, 0.11);
  rightStrap.rotation.set(0.42, 0.16, 0.25);
  rightArmGroup.add(rightStrap);

  const rightForearm = new THREE.Mesh(fpSleeveGeo, armPadSleeveMat);
  rightForearm.position.set(0.104, -0.168, 0.244);
  rightForearm.rotation.set(1.18, 0.0, 0.34);
  rightArmGroup.add(rightForearm);

  // --- LEFT SUPPORT HAND CRADLING M-LOK HANDGUARD / ANGLED FOREGRIP ---
  const leftArmGroup = new THREE.Group();
  root.add(leftArmGroup);

  const leftPalm = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.031, 0.046, 6, 12)),
    gloveLeatherMat
  );
  leftPalm.scale.set(1.06, 0.88, 1.06);
  leftPalm.position.set(-0.022, -0.038, -0.232);
  leftPalm.rotation.set(0.38, 0.24, -0.34);
  leftArmGroup.add(leftPalm);

  const leftKnuckleBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.044, 0.016, 0.024)),
    knuckleAccentMat
  );
  leftKnuckleBar.position.set(-0.037, -0.034, -0.238);
  leftKnuckleBar.rotation.set(0.24, -0.32, -0.28);
  leftArmGroup.add(leftKnuckleBar);

  // Left thumb braced forward in modern tactical C-clamp hold along left M-LOK rail!
  const leftThumb = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.0115, 0.038, 5, 8)),
    gloveLeatherMat
  );
  leftThumb.position.set(-0.031, 0.008, -0.236);
  leftThumb.rotation.set(1.42, -0.12, 0.22);
  leftArmGroup.add(leftThumb);

  // 4 sculpted articulated support fingers cradling underneath & around the angled foregrip
  for (let f = 0; f < 4; f++) {
    addArticulatedFinger(
      leftArmGroup,
      -0.006,
      -0.046 - f * 0.003,
      -0.214 - f * 0.017,
      0.16,
      -0.18,
      -Math.PI * 0.44,
      0.022,
      -0.004
    );
  }

  // Left Velcro wrist cuff + Tactical Field Watch + Camo BDU forearm sleeve
  const leftWrist = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.034, 0.038, 0.038, 14)),
    glovePadMat
  );
  leftWrist.position.set(-0.064, -0.078, -0.172);
  leftWrist.rotation.set(1.16, 0.08, -0.52);
  leftArmGroup.add(leftWrist);

  const watchCase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.014, 0.015, 0.007, 12)),
    gunMetalDark
  );
  watchCase.position.set(-0.072, -0.056, -0.152);
  watchCase.rotation.set(0.32, 0.22, 0.56);
  leftArmGroup.add(watchCase);
  const watchFace = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.011, 12)),
    watchDialMat
  );
  watchFace.position.set(-0.074, -0.053, -0.151);
  watchFace.rotation.set(-Math.PI * 0.5 + 0.32, 0.22, 0.56);
  leftArmGroup.add(watchFace);

  const leftForearm = new THREE.Mesh(fpSleeveGeo, armPadSleeveMat);
  leftForearm.position.set(-0.156, -0.146, -0.048);
  leftForearm.rotation.set(1.16, 0.08, -0.52);
  leftArmGroup.add(leftForearm);

  // =========================================================================
  // 9. HIGH-PRESSURE MUZZLE BLAST FLASH (COMPRESSED AIR + NEON PAINT MIST)
  // =========================================================================
  const flashStarTex = trackTex(createMuzzleFlashTexture());
  const flashCoreMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const flashStarMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: flashStarTex,
      color: new THREE.Color(paintLight).lerp(new THREE.Color(0xffffff), 0.35),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    })
  );
  const flashRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(paintColor).lerp(new THREE.Color(0xdbeafe), 0.45),
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    })
  );
  const flashCoreGeo = trackGeo(new THREE.SphereGeometry(0.032, 8, 8));
  const flashStarGeo = trackGeo(new THREE.PlaneGeometry(0.21, 0.21));
  const flashJetGeo = trackGeo(new THREE.PlaneGeometry(0.11, 0.25));
  const flashRingGeo = trackGeo(new THREE.RingGeometry(0.032, 0.082, 14));

  const buildMuzzleFlashGroup = (xOff: number): THREE.Group => {
    const fg = new THREE.Group();
    fg.position.set(xOff, 0.016, muzzleZ - 0.036);

    const core = new THREE.Mesh(flashCoreGeo, flashCoreMat);
    core.scale.set(0.85, 0.85, 2.2);
    core.position.z = -0.025;
    fg.add(core);

    // Front radial starburst facing the player
    const frontStar = new THREE.Mesh(flashStarGeo, flashStarMat);
    frontStar.position.z = -0.018;
    fg.add(frontStar);

    // Crossed forward gas-jet plumes streaming along barrel axis
    const jetH = new THREE.Mesh(flashJetGeo, flashStarMat);
    jetH.rotation.x = Math.PI * 0.5;
    jetH.position.z = -0.115;
    fg.add(jetH);

    const jetV = new THREE.Mesh(flashJetGeo, flashStarMat);
    jetV.rotation.x = Math.PI * 0.5;
    jetV.rotation.y = Math.PI * 0.5;
    jetV.position.z = -0.115;
    fg.add(jetV);

    // Crisp compressed-air + paint mist shock ring
    const ring = new THREE.Mesh(flashRingGeo, flashRingMat);
    ring.position.z = -0.055;
    fg.add(ring);

    fg.visible = false;
    return fg;
  };

  const muzzleFlash = buildMuzzleFlashGroup(weaponId === 'dual' ? -0.021 : 0);
  root.add(muzzleFlash);

  if (weaponId === 'dual') {
    muzzleFlash2 = buildMuzzleFlashGroup(0.021);
    root.add(muzzleFlash2);
  }

  return {
    root,
    leftArmGroup,
    rightArmGroup,
    magGroup,
    boltCarrier,
    chargingHandle,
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
  const goggleStrapTex = trackTex(createGoggleStrapTexture(team, anisotropy));
  const carbonTankTex = trackTex(createCarbonFiberTexture(anisotropy));
  const faceTex = trackTex(
    createOperatorFaceTexture(variant.skinHex, variant.hairHex, 'open', '#1a1c20', anisotropy)
  );
  const fabricBump = trackTex(createFabricBumpMap(anisotropy));

  // Deep, soft-feathered radial contact shadow directly beneath athlete cleats (zero floating look!)
  const charContactTex = trackTex(createSoftContactShadowTexture(false));
  const groundShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: charContactTex,
      color: 0x0e0a06,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const groundShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.26, 1.26)), groundShadowMat);
  groundShadow.rotation.x = -Math.PI * 0.5;
  groundShadow.position.y = 0.015;
  groundShadow.renderOrder = 1;
  root.add(groundShadow);

  // Tight dark boot-sole occlusion core grounding both feet flush onto stone/earth surfaces
  const bootCoreMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: charContactTex,
      color: 0x050402,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const bootCoreShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.68, 0.52)), bootCoreMat);
  bootCoreShadow.rotation.x = -Math.PI * 0.5;
  bootCoreShadow.position.y = 0.017;
  bootCoreShadow.renderOrder = 2;
  root.add(bootCoreShadow);

  // Calibrated PBR materials separating breathable micro-mesh jersey, ballistic pants, natural hair,
  // matte polymer mask, clearcoat thermal lens, glossy electronic hopper, CNC gunmetal & carbon HPA tank
  const jerseyMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: jerseyTex,
      bumpMap: fabricBump,
      bumpScale: 0.016,
      roughness: 0.84,
      metalness: 0.02,
    })
  );
  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: pantsTex,
      bumpMap: fabricBump,
      bumpScale: 0.018,
      roughness: 0.86,
      metalness: 0.02,
    })
  );
  const goggleStrapMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: goggleStrapTex,
      bumpMap: fabricBump,
      bumpScale: 0.012,
      roughness: 0.82,
      metalness: 0.02,
    })
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(variant.hairHex),
      bumpMap: fabricBump,
      bumpScale: 0.022,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const rigBlackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x171a20,
      bumpMap: fabricBump,
      bumpScale: 0.014,
      roughness: 0.66,
      metalness: 0.12,
    })
  );
  const maskBlackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x14171c,
      roughness: 0.44,
      metalness: 0.18,
      envMapIntensity: 1.2,
    })
  );
  const maskRimGunmetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b424d,
      roughness: 0.34,
      metalness: 0.62,
      envMapIntensity: 1.35,
    })
  );
  const maskAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(teamAccentHex),
      emissive: new THREE.Color(teamEmissiveHex),
      emissiveIntensity: 0.24,
      roughness: 0.28,
      metalness: 0.18,
      envMapIntensity: 1.28,
    })
  );
  const clearLensMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe2f1ff,
      roughness: 0.05,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.85,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const cleatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16191f,
      bumpMap: fabricBump,
      bumpScale: 0.01,
      roughness: 0.64,
      metalness: 0.08,
    })
  );
  const faceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.58,
      metalness: 0.0,
    })
  );
  const gunMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262d36,
      roughness: 0.28,
      metalness: 0.84,
      envMapIntensity: 1.38,
    })
  );
  const barrelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x15181e,
      roughness: 0.38,
      metalness: 0.48,
      envMapIntensity: 1.2,
    })
  );
  const hopperMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x111419,
      roughness: 0.14,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.65,
    })
  );
  const carbonTankMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: carbonTankTex,
      color: 0x2a2f38,
      roughness: 0.2,
      metalness: 0.24,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.5,
    })
  );
  const steelAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xaab4c2,
      roughness: 0.2,
      metalness: 0.92,
      envMapIntensity: 1.45,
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

  // Sleek dark padded neoprene neck collar protecting throat cleanly beneath the paintball mask
  const neckProtectorGeo = trackGeo(
    createSculptedLoftGeometry(
      [
        { y: 0.605, rx: 0.118, rz: 0.108, cz: -0.004, foldAmp: 0.025, foldFreq: 6 },
        { y: 0.648, rx: 0.09, rz: 0.092, cz: -0.004, foldAmp: 0.02, foldFreq: 5 },
        { y: 0.695, rx: 0.082, rz: 0.086, cz: -0.004 },
        { y: 0.722, rx: 0.076, rz: 0.08, cz: -0.004 },
      ],
      16
    )
  );
  upperBody.add(new THREE.Mesh(neckProtectorGeo, rigBlackMat));

  // Sleek low-profile pro paintball jersey collarbone/shoulder bounce pads & breathable back lumbar trim
  // (No bulky military plate-carrier vest — preserves athletic speedball silhouette from reference video!)
  const jerseyPadParts: THREE.BufferGeometry[] = [
    bakeTransform(new THREE.BoxGeometry(0.11, 0.022, 0.16), [0.155, 0.558, -0.006], [0.06, 0, -0.26]),
    bakeTransform(new THREE.BoxGeometry(0.11, 0.022, 0.16), [-0.155, 0.558, -0.006], [0.06, 0, 0.26]),
    // Low-profile athletic sternum bounce-pad trim tucked flush against jersey
    bakeTransform(new THREE.BoxGeometry(0.17, 0.075, 0.016), [0, 0.455, -0.145], [0.12, 0, 0]),
    // Subtle athletic lower-back speedball harness lumbar pad
    bakeTransform(new THREE.BoxGeometry(0.24, 0.13, 0.024), [0, 0.21, 0.132], [-0.04, 0, 0]),
  ];
  const jerseyPadMesh = new THREE.Mesh(trackGeo(mergePartGeos(jerseyPadParts)), rigBlackMat);
  jerseyPadMesh.castShadow = true;
  upperBody.add(jerseyPadMesh);

  // Subtle crisp team chest/back jersey badge stripes for clear Blue vs Red combat identification
  const rigAccentParts: THREE.BufferGeometry[] = [
    bakeTransform(new THREE.BoxGeometry(0.13, 0.024, 0.01), [0, 0.462, -0.154], [0.12, 0, 0]),
    bakeTransform(new THREE.BoxGeometry(0.16, 0.032, 0.01), [0, 0.47, 0.145], [-0.06, 0, 0]),
  ];
  upperBody.add(new THREE.Mesh(trackGeo(mergePartGeos(rigAccentParts)), maskAccentMat));

  // =========================================================================
  // 3. HUMAN HEAD, EXPOSED SCULPTED ATHLETIC HAIR & CLEAR-LENS PRO PAINTBALL GOGGLES
  //    (No military helmet — natural messy/spiky hair above wide graphic goggle strap & vented mask!)
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.785, -0.008);

  // Anatomically sculpted human head & nose bridge visible behind the crystal-clear panoramic lens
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
    bakeTransform(new THREE.ConeGeometry(0.014, 0.028, 6), [0, -0.002, -0.094], [-1.18, 0, 0]),
  ];
  const headMesh = new THREE.Mesh(trackGeo(mergePartGeos(headParts)), faceMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Sculpted Layered Natural Short Athletic Hair (wind-swept crown locks rising above goggle strap!)
  const hairParts: THREE.BufferGeometry[] = [
    // Natural scalp hair cap covering crown, sides above temples, and rear occipital hair
    bakeTransform(
      new THREE.SphereGeometry(0.098, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      [0, 0.058, 0.009],
      [-0.14, 0, 0],
      [0.94, 0.96, 1.07]
    ),
    bakeTransform(
      new THREE.CylinderGeometry(0.091, 0.076, 0.078, 14, 1, false, -Math.PI * 0.44, Math.PI * 0.88),
      [0, 0.016, 0.02],
      [0.08, 0, 0],
      [0.95, 1.0, 1.02]
    ),
    // Swept messy/spiky front-crown hair tufts (matching reference video silhouette!)
    bakeTransform(new THREE.ConeGeometry(0.024, 0.076, 6), [-0.046, 0.128, -0.042], [-0.55, 0.25, 0.32]),
    bakeTransform(new THREE.ConeGeometry(0.026, 0.084, 6), [-0.018, 0.142, -0.052], [-0.48, 0.1, 0.12]),
    bakeTransform(new THREE.ConeGeometry(0.027, 0.088, 6), [0.014, 0.144, -0.048], [-0.42, -0.12, -0.14]),
    bakeTransform(new THREE.ConeGeometry(0.024, 0.078, 6), [0.048, 0.128, -0.036], [-0.52, -0.28, -0.34]),
    // Mid-crown layered volume locks
    bakeTransform(new THREE.ConeGeometry(0.028, 0.082, 6), [-0.058, 0.126, 0.006], [-0.18, 0.15, 0.52]),
    bakeTransform(new THREE.ConeGeometry(0.03, 0.088, 6), [-0.022, 0.148, 0.004], [-0.12, 0.08, 0.18]),
    bakeTransform(new THREE.ConeGeometry(0.03, 0.086, 6), [0.024, 0.146, 0.008], [-0.1, -0.08, -0.2]),
    bakeTransform(new THREE.ConeGeometry(0.028, 0.08, 6), [0.06, 0.124, 0.01], [-0.16, -0.15, -0.52]),
    // Rear crown & swept temple locks
    bakeTransform(new THREE.ConeGeometry(0.028, 0.084, 6), [-0.038, 0.128, 0.058], [0.42, 0.18, 0.28]),
    bakeTransform(new THREE.ConeGeometry(0.03, 0.086, 6), [0.0, 0.136, 0.064], [0.48, 0, 0]),
    bakeTransform(new THREE.ConeGeometry(0.028, 0.082, 6), [0.04, 0.126, 0.056], [0.42, -0.18, -0.28]),
    bakeTransform(new THREE.ConeGeometry(0.02, 0.06, 6), [-0.078, 0.095, -0.012], [-0.15, 0, 0.82]),
    bakeTransform(new THREE.ConeGeometry(0.02, 0.06, 6), [0.078, 0.095, -0.012], [-0.15, 0, -0.82]),
    bakeTransform(new THREE.ConeGeometry(0.022, 0.065, 6), [-0.072, 0.096, 0.044], [0.25, 0, 0.78]),
    bakeTransform(new THREE.ConeGeometry(0.022, 0.065, 6), [0.072, 0.096, 0.044], [0.25, 0, -0.78]),
  ];
  const hairMesh = new THREE.Mesh(trackGeo(mergePartGeos(hairParts)), hairMat);
  hairMesh.castShadow = true;
  headGroup.add(hairMesh);

  // Wide Graphic Elastic Paintball Goggle Strap wrapping around temples & back of skull below hair
  const goggleStrapMesh = new THREE.Mesh(
    trackGeo(
      bakeTransform(
        new THREE.CylinderGeometry(0.102, 0.101, 0.042, 20, 1, true, -Math.PI * 0.62, Math.PI * 1.24),
        [0, 0.046, 0.008],
        [-0.08, 0, 0],
        [0.95, 1.0, 1.07]
      )
    ),
    goggleStrapMat
  );
  headGroup.add(goggleStrapMesh);

  // Pro Thermal Paintball Goggle Mask (JT Proflex / Empire E-Flex style) — Matte-Black Vented Faceplate & Ear Guards
  const maskBlackParts: THREE.BufferGeometry[] = [
    // Thick contoured matte-black goggle upper brow & inner foam frame
    bakeTransform(
      new THREE.CylinderGeometry(0.114, 0.115, 0.019, 20, 1, false, Math.PI * 0.65, Math.PI * 0.7),
      [0, 0.062, -0.016],
      [-0.06, 0, 0],
      [0.98, 1.0, 1.04]
    ),
    // Lower cheekbone goggle gasket frame
    bakeTransform(
      new THREE.CylinderGeometry(0.114, 0.111, 0.016, 20, 1, false, Math.PI * 0.65, Math.PI * 0.7),
      [0, -0.006, -0.016],
      [0.06, 0, 0],
      [0.98, 1.0, 1.04]
    ),
    // Sculpted side goggle strap clips & temple hinge housings
    bakeTransform(new THREE.BoxGeometry(0.022, 0.068, 0.036), [0.095, 0.03, -0.056], [0, -0.34, 0]),
    bakeTransform(new THREE.BoxGeometry(0.022, 0.068, 0.036), [-0.095, 0.03, -0.056], [0, 0.34, 0]),
    // Swept angular matte-black lower jaw & vented mouth faceplate
    bakeTransform(
      new THREE.CylinderGeometry(0.106, 0.086, 0.09, 18, 1, false, Math.PI * 0.64, Math.PI * 0.72),
      [0, -0.048, -0.018],
      [0.16, 0, 0],
      [0.95, 1.0, 1.09]
    ),
    // Sharp V-angled central respirator chin prow
    bakeTransform(new THREE.BoxGeometry(0.072, 0.078, 0.048), [0, -0.058, -0.106], [0.26, 0, 0]),
    // Sculpted cheek guard wings with subtle bevels
    bakeTransform(new THREE.BoxGeometry(0.048, 0.068, 0.096), [0.076, -0.038, -0.066], [0.08, -0.44, -0.14]),
    bakeTransform(new THREE.BoxGeometry(0.048, 0.068, 0.096), [-0.076, -0.038, -0.066], [0.08, 0.44, 0.14]),
    // Low-profile molded acoustic ear guards
    bakeTransform(new THREE.BoxGeometry(0.022, 0.074, 0.064), [0.096, -0.004, -0.004], [0, -0.06, 0.06]),
    bakeTransform(new THREE.BoxGeometry(0.022, 0.074, 0.064), [-0.096, -0.004, -0.004], [0, 0.06, -0.06]),
  ];
  const maskBlackMesh = new THREE.Mesh(trackGeo(mergePartGeos(maskBlackParts)), maskBlackMat);
  maskBlackMesh.castShadow = true;
  headGroup.add(maskBlackMesh);

  // Machined metallic gunmetal outer goggle lens bezel, nose bridge & recessed breathing vent slats
  const maskGunmetalParts: THREE.BufferGeometry[] = [
    bakeTransform(
      new THREE.CylinderGeometry(0.117, 0.117, 0.008, 20, 1, true, Math.PI * 0.67, Math.PI * 0.66),
      [0, 0.056, -0.017],
      [0, 0, 0],
      [0.99, 1.0, 1.04]
    ),
    bakeTransform(
      new THREE.CylinderGeometry(0.117, 0.115, 0.008, 20, 1, true, Math.PI * 0.67, Math.PI * 0.66),
      [0, -0.003, -0.017],
      [0, 0, 0],
      [0.99, 1.0, 1.04]
    ),
    bakeTransform(new THREE.BoxGeometry(0.03, 0.02, 0.018), [0, -0.006, -0.12], [0.22, 0, 0]),
    // Precision vertical chin breathing vent ribs
    bakeTransform(new THREE.BoxGeometry(0.007, 0.058, 0.016), [-0.02, -0.052, -0.124], [0.26, 0.16, 0]),
    bakeTransform(new THREE.BoxGeometry(0.007, 0.062, 0.016), [-0.007, -0.054, -0.127], [0.26, 0.05, 0]),
    bakeTransform(new THREE.BoxGeometry(0.007, 0.062, 0.016), [0.007, -0.054, -0.127], [0.26, -0.05, 0]),
    bakeTransform(new THREE.BoxGeometry(0.007, 0.058, 0.016), [0.02, -0.052, -0.124], [0.26, -0.16, 0]),
  ];
  headGroup.add(new THREE.Mesh(trackGeo(mergePartGeos(maskGunmetalParts)), maskRimGunmetalMat));

  // Subtle team-color goggle temple pivot clips & side cheek accent bars (instant team clarity)
  const maskAccentParts: THREE.BufferGeometry[] = [
    bakeTransform(new THREE.BoxGeometry(0.012, 0.038, 0.02), [0.104, 0.032, -0.056], [0, -0.34, 0]),
    bakeTransform(new THREE.BoxGeometry(0.012, 0.038, 0.02), [-0.104, 0.032, -0.056], [0, 0.34, 0]),
    bakeTransform(new THREE.BoxGeometry(0.036, 0.01, 0.014), [0.058, -0.038, -0.105], [0.16, -0.44, -0.18]),
    bakeTransform(new THREE.BoxGeometry(0.036, 0.01, 0.014), [-0.058, -0.038, -0.105], [0.16, 0.44, 0.18]),
  ];
  headGroup.add(new THREE.Mesh(trackGeo(mergePartGeos(maskAccentParts)), maskAccentMat));

  // Crystal-Clear Glossy Curved Panoramic Thermal Goggle Lens (eyes & brow clearly visible inside!)
  const thermalLens = new THREE.Mesh(
    trackGeo(
      bakeTransform(
        new THREE.CylinderGeometry(0.114, 0.113, 0.055, 20, 1, true, Math.PI * 0.68, Math.PI * 0.64),
        [0, 0.027, -0.016]
      )
    ),
    clearLensMat
  );
  thermalLens.renderOrder = 3;
  headGroup.add(thermalLens);

  upperBody.add(headGroup);

  // =========================================================================
  // 4. ARTICULATED ORGANIC 2-BONE IK ARMS (FULL LONG-SLEEVE JERSEY, ELBOW PADS & ARMORED GLOVES)
  //    Exact IK arm bone lengths: U (shoulder->elbow) = 0.275m, F (elbow->wrist/grip) = 0.265m
  // =========================================================================
  const buildArticulatedArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.228, 0.515, -0.008);

    // Organically sculpted deltoid cap & athletic long-sleeve jersey upper arm (-Y axis)
    const upperArmGeo = trackGeo(
      createSculptedLoftGeometry(
        [
          { y: -0.272, rx: 0.05, rz: 0.053, cz: 0.003, foldAmp: 0.035, foldFreq: 5 },
          { y: -0.185, rx: 0.058, rz: 0.062, cz: -0.005, foldAmp: 0.028, foldFreq: 4 },
          { y: -0.1, rx: 0.066, rz: 0.07, cz: -0.003, foldAmp: 0.018, foldFreq: 4 },
          { y: -0.025, rx: 0.074, rz: 0.076, cz: 0.002 },
          { y: 0.032, rx: 0.065, rz: 0.067, cz: 0.002 },
          { y: 0.068, rx: 0.034, rz: 0.036, cz: 0.0 },
        ],
        14
      )
    );
    const upperArmMesh = new THREE.Mesh(upperArmGeo, jerseyMat);
    upperArmMesh.castShadow = true;
    shoulder.add(upperArmMesh);

    // Articulated Organic Elbow Joint & Continuous Long-Sleeve Jersey Forearm
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.275, 0);
    shoulder.add(elbow);

    const forearmGeo = trackGeo(
      createSculptedLoftGeometry(
        [
          { y: -0.268, rx: 0.036, rz: 0.039, cz: 0.001, foldAmp: 0.024, foldFreq: 5 },
          { y: -0.205, rx: 0.044, rz: 0.048, cz: -0.003, foldAmp: 0.026, foldFreq: 4 },
          { y: -0.12, rx: 0.053, rz: 0.057, cz: -0.006, foldAmp: 0.024, foldFreq: 4 },
          { y: -0.042, rx: 0.056, rz: 0.059, cz: 0.003 },
          { y: 0.022, rx: 0.055, rz: 0.057, cz: 0.005 },
          { y: 0.064, rx: 0.046, rz: 0.048, cz: 0.002 },
        ],
        14
      )
    );
    const forearmMesh = new THREE.Mesh(forearmGeo, jerseyMat);
    forearmMesh.castShadow = true;
    elbow.add(forearmMesh);

    // Low-profile molded matte-black ergonomic elbow bounce pad over the sleeve elbow
    const elbowPadGeo = trackGeo(
      bakeTransform(
        new THREE.SphereGeometry(0.054, 12, 10),
        [0, -0.015, 0.022],
        [0.18, 0, 0],
        [0.88, 1.35, 0.56]
      )
    );
    elbow.add(new THREE.Mesh(elbowPadGeo, rigBlackMat));

    // Armored matte-black tactical paintball glove (molded knuckle armor, wrist strap & gripping fingers)
    const gloveGeo = trackGeo(
      mergePartGeos([
        bakeTransform(
          createSculptedLoftGeometry(
            [
              { y: -0.048, rx: 0.033, rz: 0.025, cz: -0.006 },
              { y: -0.01, rx: 0.04, rz: 0.033, cz: -0.004 },
              { y: 0.028, rx: 0.038, rz: 0.034, cz: 0.0 },
              { y: 0.056, rx: 0.037, rz: 0.036, cz: 0.0 },
            ],
            12
          ),
          [0, -0.275, -0.008]
        ),
        // Raised molded knuckle armor guard
        bakeTransform(new THREE.BoxGeometry(0.062, 0.026, 0.018), [0, -0.285, -0.034]),
        // Tactical Velcro wrist cuff strap
        bakeTransform(new THREE.CylinderGeometry(0.041, 0.041, 0.024, 12), [0, -0.228, -0.004]),
        // Thumb wrapping cleanly around marker grip / foregrip
        bakeTransform(
          new THREE.CapsuleGeometry(0.013, 0.034, 4, 8),
          [-side * 0.024, -0.285, -0.022],
          [0.45, 0, side * 0.45]
        ),
      ])
    );
    const gloveMesh = new THREE.Mesh(gloveGeo, rigBlackMat);
    gloveMesh.castShadow = true;
    elbow.add(gloveMesh);

    return { shoulder, elbow };
  };

  const leftArmBuilt = buildArticulatedArm(-1);
  const rightArmBuilt = buildArticulatedArm(1);
  upperBody.add(leftArmBuilt.shoulder, rightArmBuilt.shoulder);

  // =========================================================================
  // 5. AUTHENTIC PRO TOURNAMENT PAINTBALL MARKER (Matching Reference Video!)
  //    CNC gunmetal body + prominent glossy black electronic hopper loader +
  //    long matte ported barrel + vertical front regulator foregrip + rear carbon HPA air bottle!
  // =========================================================================
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, 0.51, -0.03);
  upperBody.add(weaponPivot);

  const barrelLen =
    weaponId === 'sniper' || weaponId === 'rail'
      ? 0.56
      : weaponId === 'lmg'
        ? 0.5
        : weaponId === 'smg'
          ? 0.32
          : 0.46;
  const gx = 0.13;
  const gy = -0.018;
  const gz = -0.37;
  const weaponGripRight = new THREE.Vector3(gx, gy - 0.078, gz + 0.052);
  const weaponGripLeft = new THREE.Vector3(gx - 0.012, gy - 0.044, gz - 0.175);

  // 5A. CNC-Milled Anodized Gunmetal Marker Body, Clamping Feedneck, Trigger Guard & ASA Mount
  const markerBodyParts: THREE.BufferGeometry[] = [
    // Sleek milled upper breech cylinder & compact rectangular lower spool receiver
    bakeTransform(
      new THREE.CylinderGeometry(0.021, 0.021, 0.25, 14),
      [gx, gy + 0.016, gz - 0.015],
      [Math.PI * 0.5, 0, 0]
    ),
    bakeTransform(new THREE.BoxGeometry(0.036, 0.046, 0.24), [gx, gy - 0.002, gz - 0.015]),
    // Machined rear bolt cap
    bakeTransform(
      new THREE.CylinderGeometry(0.018, 0.02, 0.032, 12),
      [gx, gy + 0.016, gz + 0.118],
      [Math.PI * 0.5, 0, 0]
    ),
    // Vertical clamping feedneck collar linking marker breech directly to the top hopper
    bakeTransform(new THREE.CylinderGeometry(0.022, 0.024, 0.058, 12), [gx, gy + 0.052, gz - 0.032]),
    // Ergonomic angled rear grip frame
    bakeTransform(new THREE.BoxGeometry(0.032, 0.118, 0.048), [gx, gy - 0.074, gz + 0.056], [0.22, 0, 0]),
    // Swept double-trigger guard loop
    bakeTransform(new THREE.BoxGeometry(0.022, 0.012, 0.088), [gx, gy - 0.088, gz - 0.006]),
    bakeTransform(new THREE.BoxGeometry(0.022, 0.068, 0.014), [gx, gy - 0.054, gz - 0.048], [-0.14, 0, 0]),
    // Bottomline ASA (Air Source Adapter) rail under pistol grip linking to rear HPA air tank
    bakeTransform(new THREE.BoxGeometry(0.03, 0.032, 0.098), [gx, gy - 0.128, gz + 0.065]),
    // Front vertical high-pressure inline air regulator (left-hand foregrip!)
    bakeTransform(new THREE.CylinderGeometry(0.022, 0.02, 0.125, 12), [gx, gy - 0.062, gz - 0.142], [-0.12, 0, 0]),
    // Sleek air-transfer macroline elbow from front regulator to rear ASA
    bakeTransform(
      new THREE.CylinderGeometry(0.006, 0.006, 0.18, 8),
      [gx + 0.014, gy - 0.116, gz - 0.042],
      [Math.PI * 0.5, 0, 0]
    ),
  ];
  const gunMesh = new THREE.Mesh(trackGeo(mergePartGeos(markerBodyParts)), gunMat);
  gunMesh.castShadow = true;
  weaponPivot.add(gunMesh);

  // 5B. Long Matte-Black Ported Tournament Paintball Barrel (signature clean silhouette from video!)
  const barrelParts: THREE.BufferGeometry[] = [];
  if (weaponId === 'dual') {
    for (const sx of [-0.019, 0.019]) {
      barrelParts.push(
        bakeTransform(
          new THREE.CylinderGeometry(0.013, 0.015, barrelLen, 12),
          [gx + sx, gy + 0.016, gz - 0.135 - barrelLen * 0.5],
          [Math.PI * 0.5, 0, 0]
        )
      );
    }
  } else {
    const bRad = weaponId === 'lmg' ? 0.017 : weaponId === 'smg' ? 0.019 : 0.0145;
    barrelParts.push(
      // Rear threaded barrel back sleeve
      bakeTransform(
        new THREE.CylinderGeometry(bRad * 1.18, bRad * 1.2, 0.14, 14),
        [gx, gy + 0.016, gz - 0.19],
        [Math.PI * 0.5, 0, 0]
      ),
      // Main straight ported carbon/aluminum tournament barrel tip
      bakeTransform(
        new THREE.CylinderGeometry(bRad, bRad * 1.04, barrelLen, 14),
        [gx, gy + 0.016, gz - 0.135 - barrelLen * 0.5],
        [Math.PI * 0.5, 0, 0]
      )
    );
  }
  // Matte rubber grip panels on front regulator & rear pistol grip
  barrelParts.push(
    bakeTransform(new THREE.CylinderGeometry(0.024, 0.023, 0.075, 12), [gx, gy - 0.068, gz - 0.144], [-0.12, 0, 0]),
    bakeTransform(new THREE.BoxGeometry(0.036, 0.088, 0.042), [gx, gy - 0.076, gz + 0.058], [0.22, 0, 0])
  );
  const barrelMesh = new THREE.Mesh(trackGeo(mergePartGeos(barrelParts)), barrelMat);
  barrelMesh.castShadow = true;
  weaponPivot.add(barrelMesh);

  // 5C. Prominent Glossy Black Contoured Electronic Paintball Hopper Loader (iconic silhouette!)
  const hopperScaleX = weaponId === 'lmg' ? 1.32 : weaponId === 'smg' ? 0.86 : 1.02;
  const hopperScaleZ = weaponId === 'lmg' ? 1.16 : weaponId === 'smg' ? 0.88 : 1.0;
  const hopperShellGeo = bakeTransform(
    createSculptedLoftGeometry(
      [
        { y: -0.135, rx: 0.022, rz: 0.018, cz: 0.008 }, // Rounded aerodynamic rear nose
        { y: -0.095, rx: 0.052, rz: 0.046, cz: 0.004 },
        { y: -0.03, rx: 0.064, rz: 0.058, cz: -0.002 }, // Full wide contoured electronic hopper belly
        { y: 0.04, rx: 0.061, rz: 0.054, cz: -0.004 },
        { y: 0.095, rx: 0.048, rz: 0.042, cz: 0.002 },  // Sloped front shell
        { y: 0.132, rx: 0.02, rz: 0.018, cz: 0.006 },
      ],
      16
    ),
    [gx, gy + 0.132, gz - 0.032],
    [Math.PI * 0.5 + 0.12, 0, 0],
    [hopperScaleX, hopperScaleZ, 1.05]
  );
  const hopperParts: THREE.BufferGeometry[] = [
    hopperShellGeo,
    // Lower hopper feed funnel collar mating cleanly into clamping feedneck
    bakeTransform(new THREE.CylinderGeometry(0.03, 0.02, 0.045, 12), [gx, gy + 0.078, gz - 0.032]),
    // Molded top speed-feed flip-lid cap
    bakeTransform(
      new THREE.CylinderGeometry(0.038, 0.042, 0.014, 14),
      [gx, gy + 0.188, gz - 0.008],
      [-0.14, 0, 0]
    ),
  ];
  const hopperMesh = new THREE.Mesh(trackGeo(mergePartGeos(hopperParts)), hopperMat);
  hopperMesh.castShadow = true;
  weaponPivot.add(hopperMesh);

  // 5D. Rear Glossy Carbon-Fiber HPA Compressed-Air Tank braced into the player's right shoulder!
  const hpaTankGeo = trackGeo(
    mergePartGeos([
      // Main rounded 68ci carbon-fiber HPA air bottle extending back from bottom ASA
      bakeTransform(
        new THREE.CapsuleGeometry(0.048, 0.145, 8, 16),
        [gx, gy - 0.118, gz + 0.245],
        [Math.PI * 0.5 + 0.05, 0, 0]
      ),
      // Rubber butt-grip tank cover at rear shoulder contact point
      bakeTransform(
        new THREE.SphereGeometry(0.05, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        [gx, gy - 0.113, gz + 0.318],
        [Math.PI * 0.5 + 0.05, 0, 0]
      ),
    ])
  );
  const hpaTankMesh = new THREE.Mesh(hpaTankGeo, carbonTankMat);
  hpaTankMesh.castShadow = true;
  weaponPivot.add(hpaTankMesh);

  // 5E. Brushed Stainless Steel Accents (double trigger, HPA regulator bonnet + pressure gauge, barrel ring)
  const steelParts: THREE.BufferGeometry[] = [
    // Curved CNC double trigger
    bakeTransform(new THREE.BoxGeometry(0.008, 0.048, 0.014), [gx, gy - 0.054, gz - 0.004], [0.18, 0, 0]),
    // Metallic HPA tank regulator neck & mini round pressure gauge
    bakeTransform(
      new THREE.CylinderGeometry(0.018, 0.022, 0.052, 12),
      [gx, gy - 0.124, gz + 0.132],
      [Math.PI * 0.5, 0, 0]
    ),
    bakeTransform(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 10), [gx + 0.022, gy - 0.118, gz + 0.136], [0, 0, Math.PI * 0.5]),
    // Precision barrel collar ring
    bakeTransform(
      new THREE.CylinderGeometry(0.0185, 0.0185, 0.016, 14),
      [gx, gy + 0.016, gz - 0.26],
      [Math.PI * 0.5, 0, 0]
    ),
  ];
  weaponPivot.add(new THREE.Mesh(trackGeo(mergePartGeos(steelParts)), steelAccentMat));

  // Subtle team-anodized accent band on marker breech & hopper nose
  const markerTeamAccent = new THREE.Mesh(
    trackGeo(
      mergePartGeos([
        bakeTransform(new THREE.BoxGeometry(0.04, 0.012, 0.14), [gx, gy + 0.012, gz - 0.02]),
        bakeTransform(
          new THREE.CylinderGeometry(0.025, 0.025, 0.012, 12),
          [gx, gy + 0.058, gz - 0.032]
        ),
      ])
    ),
    maskAccentMat
  );
  weaponPivot.add(markerTeamAccent);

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
  muzzleFlash.position.set(gx, gy + 0.016, gz - 0.15 - barrelLen);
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
    hitFlashMaterials: [jerseyMat, rigBlackMat],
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
  skyGroup?: THREE.Group;
  skyTexture?: THREE.CanvasTexture;
  update?: (elapsedTime: number) => void;
  dispose: () => void;
}

/**
 * Helper: Builds a genuinely organic, multi-branched 3D conifer pine bough whorl
 * using radiating curved cross-layered needle sprays (ZERO geometric cones or straight edges!).
 */
function createOrganicPineTierGeo(
  topR: number,
  bottomR: number,
  height: number,
  branchCount = 9
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const isCrownTip = topR < 0.14;
  const count = Math.max(6, Math.min(11, branchCount));

  // Build an arched, gently drooping pine bough card whose stem attaches at local origin (0,0,0)
  // and extends outward along +Z (len) with natural upward tip curl & organic camber
  const buildBoughSprig = (
    bLen: number,
    bWidth: number,
    yaw: number,
    pitch: number,
    roll: number,
    yOff: number,
    isVerticalCross: boolean
  ): THREE.BufferGeometry => {
    const g = new THREE.PlaneGeometry(bWidth, bLen, 2, 3);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      // t = 0 at trunk attachment (bottom UV v=0), t = 1 at outer feathery bough tip (top UV v=1)
      const t = (y + bLen * 0.5) / bLen;
      const arch = Math.sin(t * Math.PI) * bLen * 0.11 - t * t * bLen * 0.14;
      const cup = -Math.abs(x / (bWidth * 0.5 + 1e-4)) * bWidth * 0.14;
      if (isVerticalCross) {
        pos.setXYZ(i, x * 0.45, t * bLen * 0.45 + arch, t * bLen);
      } else {
        // Horizontal slightly cupped radiating bough extending along +Z
        pos.setXYZ(i, x, arch + cup, t * bLen);
      }
    }
    if (isVerticalCross) {
      g.rotateZ(Math.PI * 0.36);
    }
    g.rotateX(pitch);
    g.rotateZ(roll);
    g.rotateY(yaw);
    g.translate(0, yOff, 0);
    g.computeVertexNormals();
    return g;
  };

  for (let i = 0; i < count; i++) {
    const seed = i * 2.39996 + bottomR * 1.7 + height * 0.9;
    const jitter = Math.sin(seed * 3.7) * 0.24;
    const yaw = (i / count) * Math.PI * 2 + jitter;
    const lenVar = 0.84 + (Math.cos(seed * 2.3) * 0.5 + 0.5) * 0.36;
    const bLen = bottomR * 1.18 * lenVar;
    const bWidth = bLen * (isCrownTip ? 0.88 : 0.78);
    // Lower branches sweep slightly downward/outward; upper crown boughs reach organically upward
    const basePitch = isCrownTip ? -0.48 - (i % 3) * 0.16 : 0.14 + Math.sin(seed * 1.9) * 0.16;
    const roll = Math.cos(seed * 4.1) * 0.28;
    const yOff = (Math.sin(seed * 2.9) * 0.5) * height * 0.34;

    parts.push(buildBoughSprig(bLen, bWidth, yaw, basePitch, roll, yOff, false));
    // Secondary angled cross-spray gives thick 3D parallax from ground level as well as overhead
    parts.push(
      buildBoughSprig(
        bLen * 0.86,
        bWidth * 0.76,
        yaw + 0.18,
        basePitch - 0.16,
        roll - 0.32,
        yOff + 0.12,
        true
      )
    );
  }

  // Irregular rounded Scots/Turkish pine crown leader tufts at the apex (eliminates pointy triangle tip!)
  if (isCrownTip) {
    for (let c = 0; c < 4; c++) {
      const ang = c * (Math.PI * 0.5) + 0.35;
      parts.push(
        buildBoughSprig(
          bottomR * 1.05,
          bottomR * 0.92,
          ang,
          -0.96 + (c % 2) * 0.14,
          0.18,
          height * 0.16,
          false
        )
      );
    }
  }

  const merged = mergePartGeos(parts);
  merged.computeBoundingSphere();
  return merged;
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
 * Procedural Anatolian red-brown volcanic tuff cut-stone ashlar texture for Akdamar Church & stone walls.
 */
function createAkdamarTuffStoneTexture(
  anisotropy: number,
  withPaintSplatters = false
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Warm recessed mortar base
  ctx.fillStyle = '#5f4335';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, size, size);

  let seed = 41827;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Authentic Akdamar cut red-brown / warm ochre tuff ashlar brick courses
  const palette = [
    [164, 102, 74],
    [152, 92, 66],
    [176, 118, 86],
    [140, 84, 62],
    [168, 112, 80],
    [146, 95, 71],
  ];
  const rows = 8;
  const rowH = size / rows;
  const mortar = 3;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = 4 + (r % 2);
    const offset = (r % 2) * (size / cols) * 0.45;
    for (let c = -1; c <= cols; c++) {
      const w = size / cols;
      const x = c * w + offset;
      const base = palette[Math.floor(nextRand() * palette.length)];
      const shade = 0.9 + nextRand() * 0.2;
      const cr = Math.min(255, Math.round(base[0] * shade));
      const cg = Math.min(255, Math.round(base[1] * shade));
      const cb = Math.min(255, Math.round(base[2] * shade));

      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(x + mortar, y + mortar, w - mortar * 2, rowH - mortar * 2);

      // Subtle stone highlight on upper bevel + weathered dark shadow on lower bevel
      ctx.fillStyle = 'rgba(255, 224, 192, 0.14)';
      ctx.fillRect(x + mortar, y + mortar, w - mortar * 2, 4);
      ctx.fillStyle = 'rgba(42, 24, 16, 0.16)';
      ctx.fillRect(x + mortar, y + rowH - mortar - 4, w - mortar * 2, 4);

      const bVal = 175 + Math.floor(nextRand() * 55);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x + mortar + 1, y + mortar + 1, w - mortar * 2 - 2, rowH - mortar * 2 - 2);
    }
  }

  // Fine volcanic tuff pores & hand-chiseled grain
  for (let i = 0; i < 2400; i++) {
    const px = nextRand() * size;
    const py = nextRand() * size;
    const pr = 1 + nextRand() * 2.2;
    const dark = nextRand() > 0.42;
    ctx.fillStyle = dark ? 'rgba(54, 30, 18, 0.12)' : 'rgba(232, 194, 162, 0.1)';
    ctx.fillRect(px, py, pr, pr);
    bCtx.fillStyle = dark ? 'rgba(60, 60, 60, 0.22)' : 'rgba(245, 245, 245, 0.16)';
    bCtx.fillRect(px, py, pr, pr);
  }

  // Vibrant tournament paintball splatters, radial bursts & glossy drip trails on combat brick covers
  if (withPaintSplatters) {
    const splatColors = [
      { main: '#06b6d4', hi: '#a5f3fc' }, // Electric Cyan
      { main: '#facc15', hi: '#fef08a' }, // Neon Yellow
      { main: '#f43f5e', hi: '#fda4af' }, // Hot Magenta / Pink
      { main: '#84cc16', hi: '#d9f99d' }, // Vivid Lime
      { main: '#fb923c', hi: '#fed7aa' }, // Bright Tangerine
      { main: '#3b82f6', hi: '#93c5fd' }, // Tournament Cobalt Blue
    ];

    const drawSplatAt = (cx: number, cy: number, radius: number, col: { main: string; hi: string }) => {
      ctx.save();
      ctx.fillStyle = col.main;
      ctx.globalAlpha = 0.92;

      // Core irregular splat polygon
      const lobes = 12 + Math.floor(nextRand() * 7);
      ctx.beginPath();
      for (let k = 0; k <= lobes; k++) {
        const ang = (k / lobes) * Math.PI * 2;
        const jitter = 0.62 + nextRand() * 0.72;
        const rr = radius * jitter;
        const vx = cx + Math.cos(ang) * rr;
        const vy = cy + Math.sin(ang) * rr;
        if (k === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fill();

      // Radial impact spikes & flying micro-droplets
      const rays = 8 + Math.floor(nextRand() * 6);
      for (let j = 0; j < rays; j++) {
        const ang = (j / rays) * Math.PI * 2 + (nextRand() - 0.5) * 0.45;
        const len = radius * (1.15 + nextRand() * 1.45);
        const w0 = Math.max(1.4, radius * (0.12 + nextRand() * 0.14));
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang - 0.18) * (radius * 0.55), cy + Math.sin(ang - 0.18) * (radius * 0.55));
        ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
        ctx.lineTo(cx + Math.cos(ang + 0.18) * (radius * 0.55), cy + Math.sin(ang + 0.18) * (radius * 0.55));
        ctx.closePath();
        ctx.fill();

        const dropDist = len + 3 + nextRand() * (radius * 0.9);
        const dropR = Math.max(1.2, w0 * (0.45 + nextRand() * 0.55));
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * dropDist, cy + Math.sin(ang) * dropDist, dropR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Gravity paint drip streaks running down the brick face
      const drips = 1 + Math.floor(nextRand() * 3);
      for (let d = 0; d < drips; d++) {
        const dx = cx + (nextRand() - 0.5) * radius * 0.9;
        const dripLen = radius * (1.2 + nextRand() * 2.1);
        const dripW = 1.6 + nextRand() * 2.2;
        ctx.beginPath();
        ctx.moveTo(dx - dripW * 0.5, cy + radius * 0.3);
        ctx.lineTo(dx + dripW * 0.5, cy + radius * 0.3);
        ctx.lineTo(dx + dripW * 0.32, cy + radius * 0.3 + dripLen);
        ctx.arc(dx, cy + radius * 0.3 + dripLen, dripW * 0.48, 0, Math.PI, false);
        ctx.closePath();
        ctx.fill();
      }

      // Glossy wet-paint specular glint near upper-left of impact core
      ctx.fillStyle = col.hi;
      ctx.globalAlpha = 0.62;
      ctx.beginPath();
      ctx.ellipse(cx - radius * 0.22, cy - radius * 0.22, radius * 0.3, radius * 0.17, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Smooth raised wet-paint sheen in bump map
      bCtx.fillStyle = 'rgba(235, 235, 235, 0.35)';
      bCtx.beginPath();
      bCtx.arc(cx, cy, radius * 0.95, 0, Math.PI * 2);
      bCtx.fill();
    };

    for (let s = 0; s < 16; s++) {
      const col = splatColors[s % splatColors.length];
      const cx = 36 + nextRand() * (size - 72);
      const cy = 36 + nextRand() * (size - 88);
      const radius = 10 + nextRand() * 14;
      drawSplatAt(cx, cy, radius, col);
    }
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(withPaintSplatters ? 1.45 : 2, withPaintSplatters ? 1.25 : 2);
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(withPaintSplatters ? 1.45 : 2, withPaintSplatters ? 1.25 : 2);
  bumpMap.anisotropy = anisotropy;

  return { map, bumpMap };
}

/**
 * Shared alpha-masked high-impact paintball splatter decal texture tinted per bunker cover.
 */
function createAkdamarPaintSplatDecalTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  let seed = 77319;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const cx = size * 0.5;
  const cy = size * 0.44;
  const baseR = size * 0.2;

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  const pts = 20;
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const rr = baseR * (0.68 + nextRand() * 0.65);
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (nextRand() - 0.5) * 0.35;
    const len = baseR * (1.2 + nextRand() * 1.15);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a - 0.16) * baseR * 0.5, cy + Math.sin(a - 0.16) * baseR * 0.5);
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    ctx.lineTo(cx + Math.cos(a + 0.16) * baseR * 0.5, cy + Math.sin(a + 0.16) * baseR * 0.5);
    ctx.closePath();
    ctx.fill();

    const dDist = len + 5 + nextRand() * 24;
    const dR = 2.5 + nextRand() * 5.2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * dDist, cy + Math.sin(a) * dDist, dR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gravity paint drips
  for (let d = 0; d < 3; d++) {
    const dx = cx + (d - 1) * 18 + (nextRand() - 0.5) * 8;
    const dLen = 42 + nextRand() * 54;
    const dW = 4.5 + nextRand() * 3.5;
    ctx.beginPath();
    ctx.moveTo(dx - dW * 0.5, cy + baseR * 0.35);
    ctx.lineTo(dx + dW * 0.5, cy + baseR * 0.35);
    ctx.lineTo(dx + dW * 0.32, cy + baseR * 0.35 + dLen);
    ctx.arc(dx, cy + baseR * 0.35 + dLen, dW * 0.5, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Authentic Akdamar Church Courtyard Stone Paving:
 * Seamless tileable reddish-brown volcanic tuff flagstones (exact color match to Akdamar Church's cut stones)
 * blended with warm light Anatolian earth/limestone flagstones, recessed sandy-earth mortar joints, and bump relief.
 */
function createAkdamarCourtyardTexture(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  let seed = 90521;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // 1. Warm light Anatolian earth & recessed lime-sand mortar bed between courtyard stones
  ctx.fillStyle = '#8b6d55';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#2c2c2c';
  bCtx.fillRect(0, 0, size, size);

  // Subtle warm earth dust variations in mortar seams
  for (let i = 0; i < 160; i++) {
    const px = nextRand() * size;
    const py = nextRand() * size;
    ctx.fillStyle =
      nextRand() > 0.5 ? 'rgba(182, 152, 120, 0.34)' : 'rgba(112, 82, 62, 0.28)';
    ctx.beginPath();
    ctx.ellipse(px, py, 22 + nextRand() * 54, 14 + nextRand() * 38, nextRand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Cut-Stone Courtyard Flagstones matching Akdamar Church's reddish-brown tuff + warm light earth tones
  const stonePalette: Array<[number, number, number]> = [
    [168, 108, 78], // Akdamar church warm red-brown tuff
    [156, 98, 70],  // Deep terracotta-ochre church stone
    [182, 128, 94], // Sun-warmed cinnamon tuff
    [176, 134, 102], // Ochre-earth sandstone
    [192, 156, 122], // Warm light Anatolian earth stone
    [186, 144, 110], // Sun-baked buff courtyard flagstone
    [148, 94, 68],  // Rich weathered red-brown stone
    [198, 166, 134], // Pale sun-washed terracotta-sandstone
    [164, 116, 86], // Classic Akdamar wall masonry tone
  ];

  const rows = 10;
  const rowH = size / rows;
  const joint = 5;

  const drawWrappedStone = (
    x: number,
    y: number,
    w: number,
    h: number,
    cr: number,
    cg: number,
    cb: number,
    bVal: number
  ) => {
    const drawAt = (ox: number) => {
      const rx = x + ox + joint * 0.5;
      const ry = y + joint * 0.5;
      const rw = w - joint;
      const rh = h - joint;

      // Stone base body
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(rx, ry, rw, rh);

      // Subtle directional stone patina gradient across each slab
      const grad = ctx.createLinearGradient(rx, ry, rx + rw, ry + rh);
      grad.addColorStop(0, 'rgba(248, 226, 200, 0.14)');
      grad.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(1, 'rgba(62, 34, 20, 0.16)');
      ctx.fillStyle = grad;
      ctx.fillRect(rx, ry, rw, rh);

      // Crisp upper-left sunlit stone bevel + lower-right shadow bevel
      ctx.fillStyle = 'rgba(255, 232, 204, 0.22)';
      ctx.fillRect(rx, ry, rw, 3.5);
      ctx.fillRect(rx, ry, 3, rh);
      ctx.fillStyle = 'rgba(54, 32, 20, 0.28)';
      ctx.fillRect(rx, ry + rh - 3.5, rw, 3.5);
      ctx.fillRect(rx + rw - 3, ry, 3, rh);

      // Matching bump elevation slab (raised stones, recessed mortar)
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(rx + 1.5, ry + 1.5, rw - 3, rh - 3);
      bCtx.strokeStyle = 'rgba(120, 120, 120, 0.65)';
      bCtx.lineWidth = 2;
      bCtx.strokeRect(rx + 1.5, ry + 1.5, rw - 3, rh - 3);
    };

    drawAt(0);
    if (x < 0) drawAt(size);
    if (x + w > size) drawAt(-size);
  };

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = r % 3 === 0 ? 6 : r % 2 === 0 ? 7 : 8;
    const baseW = size / cols;
    const rowShift = ((r * 0.37) % 1) * baseW;

    // Generate organic varying stone widths that sum cleanly to `size` for seamless wrapping
    const rawWidths: number[] = [];
    let total = 0;
    for (let c = 0; c < cols; c++) {
      const w = baseW * (0.76 + nextRand() * 0.48);
      rawWidths.push(w);
      total += w;
    }
    const norm = size / total;
    let cursorX = -rowShift;
    for (let c = 0; c < cols; c++) {
      const sw = rawWidths[c] * norm;
      const base = stonePalette[Math.floor(nextRand() * stonePalette.length)];
      const shade = 0.9 + nextRand() * 0.19;
      const cr = Math.min(240, Math.round(base[0] * shade));
      const cg = Math.min(225, Math.round(base[1] * shade));
      const cb = Math.min(205, Math.round(base[2] * shade));
      const bVal = 172 + Math.floor(nextRand() * 58);
      drawWrappedStone(cursorX, y, sw, rowH, cr, cg, cb, bVal);
      cursorX += sw;
    }
  }

  // 3. Natural Anatolian dusty earth wind-swept patina & volcanic tuff pores across the flagstones
  for (let i = 0; i < 180; i++) {
    const px = nextRand() * size;
    const py = nextRand() * size;
    const rx = 24 + nextRand() * 72;
    const ry = 16 + nextRand() * 48;
    ctx.fillStyle =
      nextRand() > 0.45
        ? `rgba(196, 166, 132, ${(0.06 + nextRand() * 0.08).toFixed(2)})`
        : `rgba(128, 86, 62, ${(0.05 + nextRand() * 0.07).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, nextRand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine chiseled volcanic tuff grain & stone grit
  for (let i = 0; i < 5400; i++) {
    const px = nextRand() * size;
    const py = nextRand() * size;
    const pr = 1 + nextRand() * 2.2;
    const dark = nextRand() > 0.46;
    ctx.fillStyle = dark ? 'rgba(64, 38, 24, 0.14)' : 'rgba(238, 212, 184, 0.13)';
    ctx.fillRect(px, py, pr, pr);
    bCtx.fillStyle = dark ? 'rgba(55, 55, 55, 0.24)' : 'rgba(248, 248, 248, 0.18)';
    bCtx.fillRect(px, py, pr, pr);
  }

  // Subtle fallen spring almond petals resting in stone crevices
  for (let i = 0; i < 240; i++) {
    const px = nextRand() * size;
    const py = nextRand() * size;
    ctx.fillStyle = nextRand() > 0.44 ? 'rgba(248, 216, 228, 0.44)' : 'rgba(255, 246, 250, 0.42)';
    ctx.beginPath();
    ctx.ellipse(px, py, 1.7 + nextRand() * 1.1, 1.0 + nextRand() * 0.8, nextRand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(11, 8.2);
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(11, 8.2);
  bumpMap.anisotropy = anisotropy;

  return { map, bumpMap };
}

/**
 * High-detail transparent alpha-cutout Spring Almond Blossom Bough texture:
 * Fine dark branching almond twigs woven through lush, dense 5-petal pink & white spring flowers,
 * rose-pink buds, golden pollen centers, and delicate spring leaf tips (zero simple blob look!).
 */
function createAlmondBlossomClusterTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  let seed = 41893;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const cx = size * 0.5;
  const cy = size * 0.52;

  // 1. Organic branching dark-brown almond twigs radiating from the center so branches show clearly through blossoms
  const twigTips: Array<[number, number]> = [];
  ctx.lineCap = 'round';
  for (let t = 0; t < 7; t++) {
    const ang = (t / 7) * Math.PI * 2 + (nextRand() - 0.5) * 0.35;
    const len = 72 + nextRand() * 34;
    const midX = cx + Math.cos(ang + 0.14) * (len * 0.52);
    const midY = cy + Math.sin(ang + 0.14) * (len * 0.52);
    const endX = cx + Math.cos(ang) * len;
    const endY = cy + Math.sin(ang) * len;

    ctx.strokeStyle = '#4a3225';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(midX, midY, endX, endY);
    ctx.stroke();

    twigTips.push([midX, midY], [endX, endY]);

    // Sub-twigs for crisp natural tree detail
    for (const side of [-1, 1]) {
      const sAng = ang + side * (0.42 + nextRand() * 0.25);
      const sLen = 28 + nextRand() * 24;
      const sx = midX + Math.cos(sAng) * sLen;
      const sy = midY + Math.sin(sAng) * sLen;
      ctx.strokeStyle = '#5a3d2d';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(midX, midY);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      twigTips.push([sx, sy]);
    }
  }

  // 2. Tiny fresh spring leaf accents tucked along a few twigs
  for (let i = 0; i < 24; i++) {
    const [tx, ty] = twigTips[Math.floor(nextRand() * twigTips.length)];
    const lx = tx + (nextRand() - 0.5) * 26;
    const ly = ty + (nextRand() - 0.5) * 26;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(nextRand() * Math.PI * 2);
    ctx.fillStyle = nextRand() > 0.5 ? '#72994a' : '#85ab59';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3. Dense 5-petal Pink & White Almond Flowers (layered soft shadow petals -> bright sunlit petals -> rose centers)
  const petalPalettes = [
    ['#f7bfd4', '#fde4ee', '#d86c96'], // Classic blush pink Akdamar almond blossom
    ['#f2a8c4', '#fbd4e3', '#cc5a86'], // Rich spring rose-pink blossom
    ['#fff4f8', '#ffffff', '#e68fb0'], // Crisp sunlit white-blush almond blossom
    ['#f9cedf', '#fff0f5', '#de7aa2'], // Soft pastel pink blossom
  ];

  const drawFlower = (fx: number, fy: number, rad: number, palette: string[]) => {
    const rot = nextRand() * Math.PI * 2;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(rot);

    // 5 individual rounded almond petals
    for (let p = 0; p < 5; p++) {
      const pAng = (p / 5) * Math.PI * 2;
      const px = Math.cos(pAng) * (rad * 0.54);
      const py = Math.sin(pAng) * (rad * 0.54);
      ctx.fillStyle = p % 2 === 0 ? palette[0] : palette[1];
      ctx.beginPath();
      ctx.ellipse(px, py, rad * 0.56, rad * 0.42, pAng, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rose calyx heart + sunlit warm stamen dot
    ctx.fillStyle = palette[2];
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.11, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  // Back blossom clusters anchored around twigs (gives rich organic silhouette with airy light gaps!)
  for (let i = 0; i < 95; i++) {
    const [tx, ty] = twigTips[i % twigTips.length];
    const jitter = 12 + nextRand() * 28;
    const jAng = nextRand() * Math.PI * 2;
    const fx = tx + Math.cos(jAng) * jitter;
    const fy = ty + Math.sin(jAng) * jitter;
    if (Math.hypot(fx - cx, fy - cy) > size * 0.44) continue;
    const rad = 7.5 + nextRand() * 6.5;
    const pal = petalPalettes[Math.floor(nextRand() * petalPalettes.length)];
    drawFlower(fx, fy, rad, pal);
  }

  // Deep pink unopened spring buds scattered near outer branch tips
  for (let i = 0; i < 36; i++) {
    const [tx, ty] = twigTips[Math.floor(nextRand() * twigTips.length)];
    const bx = tx + (nextRand() - 0.5) * 32;
    const by = ty + (nextRand() - 0.5) * 32;
    if (Math.hypot(bx - cx, by - cy) > size * 0.45) continue;
    ctx.fillStyle = nextRand() > 0.5 ? '#df7ca4' : '#f29cbd';
    ctx.beginPath();
    ctx.arc(bx, by, 3.2 + nextRand() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Seamless shimmering Lake Van turquoise water surface texture & ripple bump map.
 */
function createLakeVanWaterTexture(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#207ea8';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let seed = 73129;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 480; i++) {
    const x = nextRand() * size;
    const y = nextRand() * size;
    const rw = 22 + nextRand() * 58;
    const rh = 3 + nextRand() * 6;
    const bright = nextRand() > 0.45;
    ctx.fillStyle = bright ? 'rgba(98, 198, 232, 0.22)' : 'rgba(18, 92, 134, 0.24)';
    bCtx.fillStyle = bright ? 'rgba(225, 225, 225, 0.28)' : 'rgba(55, 55, 55, 0.28)';
    for (const ox of [-size, 0, size]) {
      ctx.beginPath();
      ctx.ellipse(x + ox, y, rw * 0.5, rh * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      bCtx.beginPath();
      bCtx.ellipse(x + ox, y, rw * 0.5, rh * 0.5, 0, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(24, 24);
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(24, 24);
  bumpMap.anisotropy = anisotropy;

  return { map, bumpMap };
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
  let skyGroup: THREE.Group | undefined;
  let skyTexture: THREE.CanvasTexture | undefined;
  let arenaUpdate: ((elapsedTime: number) => void) | undefined;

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
  const isSnow = arena.id === 'bursa_uludag';
  const isAkdamar = arena.id === 'akdamar_van';
  const phaseSeed = arena.levelNumber * 1.73;

  // Realistic asymmetric mountain-valley terrain height function:
  // Keeps playable field + outer paintball park staging apron (~8.5m) flat and grounded,
  // then rolls naturally into asymmetric multi-octave forested hills & alpine ski slopes!
  const apronHalfX = fieldW * 0.5 + 8.5;
  const apronHalfZ = fieldD * 0.5 + 8.5;
  const getValleyHeight = (x: number, z: number): number => {
    // Keep Akdamar 360° photo ground completely flat at y = 0
    if (isAkdamar) return 0;

    const ox = Math.max(0, Math.abs(x) - apronHalfX);
    const oz = Math.max(0, Math.abs(z) - apronHalfZ);
    const edgeDist = Math.hypot(ox, oz);
    if (edgeDist <= 0.01) return 0;

    if (isSnow) {
      // Uludağ ski-resort topography: broad flat piste apron, smooth climbing ski slope to the north (-Z)
      // supporting Oteller Bölgesi & ski-lift pylons, and rolling snow-blanketed alpine ridges on flanks
      const northClimb = Math.max(0, -z - (fieldD * 0.5 + 10));
      const northSlope =
        northClimb > 0
          ? Math.pow(northClimb / 78, 1.18) * 23.5 +
            Math.sin(x * 0.042 + 0.6) * Math.min(1, northClimb / 28) * 1.4
          : 0;
      const flankT = Math.min(1, edgeDist / 84);
      const flankSmooth = flankT * flankT * (3 - 2 * flankT);
      const ridgeA = 1 - Math.abs(Math.sin(x * 0.025 + z * 0.02 + 1.1));
      const ridgeB = 1 - Math.abs(Math.cos(x * 0.045 - z * 0.032 + 2.4));
      const southDamp = z > apronHalfZ ? 0.52 : 1.0;
      const sideLift = flankSmooth * (9.5 + ridgeA * 8.5 + ridgeB * 4.2) * southDamp;
      const micro =
        Math.sin(x * 0.14 + z * 0.11) * Math.cos(z * 0.16 - x * 0.09) * Math.min(1, edgeDist / 18) * 0.42;
      return Math.max(0, Math.max(northSlope, sideLift * 0.85) + northSlope * 0.18 + micro);
    }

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
  const pineBoughTex = trackTex(
    isSnow ? createSnowyPineBoughTexture(anisotropy) : createPineBoughTexture(anisotropy)
  );
  const pineFoliageMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: pineBoughTex,
      alphaTest: 0.34,
      side: THREE.DoubleSide,
      roughness: isSnow ? 0.78 : 0.88,
      metalness: 0.0,
    })
  );
  const snowSparkleMaps = isSnow ? createSnowSparklePBRMaps(anisotropy) : null;
  if (snowSparkleMaps) {
    trackTex(snowSparkleMaps.map);
    trackTex(snowSparkleMaps.bumpMap);
    trackTex(snowSparkleMaps.roughnessMap);
  }
  // Zero-texture-fetch procedural view-dependent specular snow crystal glints for Uludağ winter sunlight
  const sunDirNorm = new THREE.Vector3(
    sunPos?.[0] ?? -38,
    sunPos?.[1] ?? 22,
    sunPos?.[2] ?? 16
  ).normalize();
  const applySnowCrystalSparkle = (mat: THREE.MeshStandardMaterial, strength: number, scale: number) => {
    mat.customProgramCacheKey = () => `uludag_snow_sparkle_${strength.toFixed(2)}_${scale.toFixed(1)}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uSnowSunDir = { value: sunDirNorm };
      shader.uniforms.uSparkleStrength = { value: strength };
      shader.uniforms.uSparkleScale = { value: scale };
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vSnowWorldPos;`
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vec4 snowWp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            snowWp = instanceMatrix * snowWp;
          #endif
          snowWp = modelMatrix * snowWp;
          vSnowWorldPos = snowWp.xyz;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vSnowWorldPos;
          uniform vec3 uSnowSunDir;
          uniform float uSparkleStrength;
          uniform float uSparkleScale;
          vec3 snowHash3(vec3 p) {
            p = fract(p * vec3(443.8975, 397.2973, 491.1871));
            p += dot(p, p.yxz + 19.19);
            return fract((p.xxy + p.yxx) * p.zyx);
          }`
        )
        .replace(
          '#include <dithering_fragment>',
          `{
            vec3 viewVec = cameraPosition - vSnowWorldPos;
            float camDist = length(viewVec);
            float distMask = 1.0 - smoothstep(2.5, 28.0, camDist);
            if (distMask > 0.01) {
              vec3 cell = floor(vSnowWorldPos * uSparkleScale);
              vec3 h = snowHash3(cell);
              vec3 microN = normalize(vec3((h.x - 0.5) * 0.95, 1.0, (h.y - 0.5) * 0.95));
              vec3 halfVec = normalize(uSnowSunDir + viewVec / max(camDist, 0.001));
              float spec = pow(max(dot(microN, halfVec), 0.0), 42.0);
              float glint = step(0.86, h.z) * spec * distMask * uSparkleStrength;
              gl_FragColor.rgb += vec3(0.84, 0.91, 0.96) * glint;
            }
          }
          #include <dithering_fragment>`
        );
    };
  };

  const snowCapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6eef6,
      map: snowSparkleMaps ? snowSparkleMaps.map : null,
      bumpMap: snowSparkleMaps ? snowSparkleMaps.bumpMap : floorBump,
      bumpScale: 0.026,
      roughnessMap: snowSparkleMaps ? snowSparkleMaps.roughnessMap : null,
      roughness: isSnow ? 0.93 : 0.76,
      metalness: 0.03,
      envMapIntensity: 0.68,
    })
  );
  if (isSnow) {
    applySnowCrystalSparkle(snowCapMat, 0.09, 18.0);
  }
  const sharedPineTierGeos = [
    trackGeo(createOrganicPineTierGeo(0.7, 2.95, 2.6, 10)),
    trackGeo(createOrganicPineTierGeo(0.55, 2.65, 2.5, 9)),
    trackGeo(createOrganicPineTierGeo(0.4, 2.25, 2.4, 8)),
    trackGeo(createOrganicPineTierGeo(0.24, 1.85, 2.2, 8)),
    trackGeo(createOrganicPineTierGeo(0.05, 1.45, 2.0, 7)),
  ];

  // Shared reference so the world-locked y=0 photo-grass disc receives the exact rocky-grass pixels once loaded
  let akdamarPhotoGroundMat: THREE.MeshBasicMaterial | null = null;

  // 0. Natural Sun-Aligned 2K Sky Dome + Two Layered Textured Alpine Mountain Ranges (outdoor arenas)
  if (!isIndoor) {
    // Horizon colors matched 1:1 with engine.ts scene.fog — softly desaturated & eye-comfortable
    const skyColors: [string, string, string, string, string] = isSnow
      ? ['#547EB0', '#8AB4DC', '#DAE6F2', '#CEDEEB', '#F7FAFD']
      : isAkdamar
        ? ['#487BB8', '#7FAFD9', '#CDE0F0', '#4A89A8', '#FBF8EF']
        : isSunset
          ? ['#3A4A68', '#7A6F8C', '#D69E7A', '#3B4236', '#F5DCAC']
          : ['#3D6BA4', '#72A2CC', '#CDD9DE', '#3A4633', '#F7F0DB'];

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
    // On Akdamar, the original photo is rendered directly via scene.background (NO 3D skyDome, cylinder, sphere, or lake covering it!)
    if (!isAkdamar) {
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
    }

    if (isAkdamar) {
      // =========================================================================
      // AKDAMAR ADASI (VAN) — RAZOR-SHARP 360° PHOTO SKY SPHERE (ZERO BLUR / ZERO STRETCH)
      // Rendered directly on a high-segment BackSide SphereGeometry inside camera-locked
      // skyGroup (bypassing scene.background CubeMap downsampling & PMREMGenerator blur).
      // Enforces LinearFilter, generateMipmaps = false, max anisotropy, and seamless
      // MirroredRepeatWrapping + repeat(2, 1) rear-hemisphere completion when image is not exact 2:1.
      // =========================================================================
      skyGroup = new THREE.Group();
      const akSkyGeo = trackGeo(new THREE.SphereGeometry(360, 72, 48));
      const akSkyUv = akSkyGeo.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < akSkyUv.count; i++) {
        akSkyUv.setX(i, 1 - akSkyUv.getX(i));
      }
      akSkyUv.needsUpdate = true;

      const configureCrisp360Texture = (tex: THREE.Texture, img?: HTMLImageElement) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        tex.anisotropy = anisotropy;
        tex.wrapT = THREE.ClampToEdgeWrapping;

        const isExactFull360 =
          !!img && img.width > 0 && img.height > 0 && Math.abs(img.width / img.height - 2) < 0.005;
        if (!isExactFull360) {
          // Seamlessly mirror the crisp photo across the rear 180° instead of stretching/blurring edges
          tex.wrapS = THREE.MirroredRepeatWrapping;
          tex.repeat.set(2, 1);
          tex.offset.set(-0.5, 0);
        } else {
          tex.wrapS = THREE.RepeatWrapping;
          tex.repeat.set(1, 1);
          tex.offset.set(0, 0);
        }
        tex.needsUpdate = true;
      };

      const featherCanvas = document.createElement('canvas');
      featherCanvas.width = 256;
      featherCanvas.height = 256;
      const fCtx = featherCanvas.getContext('2d');
      if (fCtx) {
        // Wide smooth cosine-like falloff: solid across core combat zone, dissolving invisibly before horizon
        const grad = fCtx.createRadialGradient(128, 128, 42, 128, 128, 126);
        grad.addColorStop(0.0, '#ffffff');
        grad.addColorStop(0.38, '#ffffff');
        grad.addColorStop(0.62, '#c8c8c8');
        grad.addColorStop(0.82, '#5a5a5a');
        grad.addColorStop(0.94, '#181818');
        grad.addColorStop(1.0, '#000000');
        fCtx.fillStyle = grad;
        fCtx.fillRect(0, 0, 256, 256);
      }
      const featherAlphaTex = trackTex(new THREE.CanvasTexture(featherCanvas));
      featherAlphaTex.needsUpdate = true;

      // Gentle NeutralToneMapping & soft tint keeps Akdamar photo ground crisp while lowering harsh glare/contrast
      akdamarPhotoGroundMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf2f1ee,
          alphaMap: featherAlphaTex,
          transparent: true,
          opacity: 0,
          depthWrite: true,
          fog: false,
          toneMapped: true,
        })
      );

      const akSkyLoader = new THREE.TextureLoader();
      const akSkyTex = trackTex(
        akSkyLoader.load(AKDAMAR_PHOTO_SKYBOX_URL, (loadedTex) => {
          const img = loadedTex.image as HTMLImageElement | undefined;
          configureCrisp360Texture(loadedTex, img);

          // Sample crisp rocky-dirt & spring-grass terrain directly from lower foreground of the photo
          if (!img || !img.width || !img.height || !akdamarPhotoGroundMat) return;
          const tileSize = 1024;
          const half = tileSize / 2;
          const gCanvas = document.createElement('canvas');
          gCanvas.width = tileSize;
          gCanvas.height = tileSize;
          const gCtx = gCanvas.getContext('2d');
          if (!gCtx) return;

          const sx = Math.floor(img.width * 0.30);
          const sy = Math.floor(img.height * 0.62);
          const sw = Math.floor(img.width * 0.40);
          const sh = Math.floor(img.height * 0.25);

          gCtx.drawImage(img, sx, sy, sw, sh, 0, 0, half, half);
          gCtx.save();
          gCtx.translate(tileSize, 0);
          gCtx.scale(-1, 1);
          gCtx.drawImage(img, sx, sy, sw, sh, 0, 0, half, half);
          gCtx.restore();
          gCtx.save();
          gCtx.translate(0, tileSize);
          gCtx.scale(1, -1);
          gCtx.drawImage(img, sx, sy, sw, sh, 0, 0, half, half);
          gCtx.restore();
          gCtx.save();
          gCtx.translate(tileSize, tileSize);
          gCtx.scale(-1, -1);
          gCtx.drawImage(img, sx, sy, sw, sh, 0, 0, half, half);
          gCtx.restore();

          const photoGroundTex = trackTex(new THREE.CanvasTexture(gCanvas));
          photoGroundTex.colorSpace = THREE.SRGBColorSpace;
          photoGroundTex.wrapS = THREE.RepeatWrapping;
          photoGroundTex.wrapT = THREE.RepeatWrapping;
          photoGroundTex.repeat.set(8, 8);
          photoGroundTex.minFilter = THREE.LinearFilter;
          photoGroundTex.magFilter = THREE.LinearFilter;
          photoGroundTex.generateMipmaps = false;
          photoGroundTex.anisotropy = anisotropy;
          photoGroundTex.needsUpdate = true;

          akdamarPhotoGroundMat.map = photoGroundTex;
          akdamarPhotoGroundMat.opacity = 1;
          akdamarPhotoGroundMat.needsUpdate = true;
        })
      );
      configureCrisp360Texture(akSkyTex);

      const akSkyMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf2f1ee,
          map: akSkyTex,
          side: THREE.BackSide,
          depthWrite: false,
          fog: false,
          toneMapped: true,
        })
      );
      const akSkyDome = new THREE.Mesh(akSkyGeo, akSkyMat);
      akSkyDome.renderOrder = -1000;
      akSkyDome.frustumCulled = false;
      skyGroup.add(akSkyDome);
      group.add(skyGroup);
    } else if (isSnow) {
      // =========================================================================
      // BURSA / ULUDAĞ — 360° 3D SNOW-BLANKETED ALPINE MOUNTAIN RANGES
      // + FEATHERED CURVED ULUDAĞ MASSIF PHOTO BACKDROP (NO 4x REPEATING WALL!)
      // =========================================================================
      const snowyMountainTex = trackTex(createSnowyMountainTexture(anisotropy));
      const buildSnowMountainRange = (
        innerRad: number,
        outerRad: number,
        maxHeight: number,
        seedOffset: number,
        tintHex: number,
        baseYOffset: number,
        dipNorthView: boolean
      ) => {
        const segs = 96;
        const geo = trackGeo(new THREE.CylinderGeometry(innerRad, outerRad, maxHeight, segs, 6, true));
        const rPos = geo.attributes.position as THREE.BufferAttribute;
        const rColors = new Float32Array(rPos.count * 3);
        const baseTint = new THREE.Color(tintHex);
        const lowTint = baseTint.clone().multiplyScalar(0.84);
        const peakTint = new THREE.Color(0xf8fbff);
        const tmpRCol = new THREE.Color();

        for (let i = 0; i < rPos.count; i++) {
          const vx = rPos.getX(i);
          const vy = rPos.getY(i);
          const vz = rPos.getZ(i);
          const ang = Math.atan2(vz, vx);
          const hNorm = Math.max(0, Math.min(1, (vy + maxHeight * 0.5) / maxHeight));

          const r1 = 1 - Math.abs(Math.sin(ang * 3 + 0.9 + seedOffset));
          const r2 = 1 - Math.abs(Math.cos(ang * 6 - 0.6 + seedOffset * 1.4));
          const r3 = 1 - Math.abs(Math.sin(ang * 11 + 1.4 - seedOffset));
          const r4 = Math.sin(ang * 19 + seedOffset * 2.1) * 0.5 + 0.5;
          let peakProfile = 0.28 + r1 * 0.34 + r2 * 0.22 + r3 * 0.1 + r4 * 0.06;

          // Gently dip the near mountain ring directly north (-Z) so the hero Uludağ snow massif backdrop shines cleanly!
          if (dipNorthView) {
            const northAlign = Math.max(0, -vz / Math.max(1, Math.hypot(vx, vz)));
            const dip = Math.pow(northAlign, 3.0) * 0.55;
            peakProfile *= 1 - dip;
          }

          const worldY =
            hNorm <= 0.02
              ? baseYOffset - 8
              : baseYOffset + Math.pow(Math.max(0, hNorm), 1.04) * peakProfile * maxHeight;
          const radJitter = 1 + Math.sin(ang * 5 + hNorm * 2.2 + seedOffset) * 0.045;
          rPos.setXYZ(i, vx * radJitter, worldY, vz * radJitter);

          tmpRCol.copy(lowTint).lerp(peakTint, Math.pow(hNorm, 0.85));
          rColors[i * 3] = tmpRCol.r;
          rColors[i * 3 + 1] = tmpRCol.g;
          rColors[i * 3 + 2] = tmpRCol.b;
        }
        geo.setAttribute('color', new THREE.BufferAttribute(rColors, 3));
        geo.computeVertexNormals();

        const mat = trackMat(
          new THREE.MeshStandardMaterial({
            map: snowyMountainTex,
            vertexColors: true,
            roughness: 0.92,
            metalness: 0.02,
            side: THREE.BackSide,
          })
        );
        const mesh = new THREE.Mesh(geo, mat);
        group.add(mesh);
      };

      // Near snowy alpine foothills ring & far majestic Uludağ summit range
      buildSnowMountainRange(132, 152, 36, 0.5, 0xd8e6f6, -1.0, true);
      buildSnowMountainRange(190, 214, 72, 2.2, 0xe8f1fb, -2.0, false);

      // Sweeping feathered curved northern Uludağ massif & winter sky backdrop (crops upper 54% of uludag_sahne.jpg)
      const uludagMassifTex = trackTex(
        createUludagPhotoBackdropTexture('/assets/aistudio/uludag_sahne.jpg', anisotropy)
      );
      const massifArc = Math.PI * 0.64; // ~115° wide panoramic northern massif
      const massifGeo = trackGeo(
        new THREE.CylinderGeometry(122, 122, 62, 64, 1, true, Math.PI - massifArc * 0.5, massifArc)
      );
      // Flip U so left-to-right of the Uludağ photo matches left-to-right when viewed from inside (BackSide)
      const mUv = massifGeo.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < mUv.count; i++) {
        mUv.setX(i, 1 - mUv.getX(i));
      }
      mUv.needsUpdate = true;

      const massifMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: uludagMassifTex,
          transparent: true,
          depthWrite: false,
          side: THREE.BackSide,
          fog: true,
          toneMapped: true,
        })
      );
      const massifMesh = new THREE.Mesh(massifGeo, massifMat);
      massifMesh.position.set(0, 26.5, -2);
      group.add(massifMesh);
    } else {
      const mountainTex = trackTex(createMountainSlopeTexture(isSunset, anisotropy));
      const buildMountainRange = (
        innerRad: number,
        outerRad: number,
        maxHeight: number,
        seedOffset: number,
        tintHex: number,
        baseYOffset: number
      ) => {
        const segs = isSunset ? 56 : 96;
        const heightSegs = isSunset ? 4 : 6;
        const geo = trackGeo(new THREE.CylinderGeometry(innerRad, outerRad, maxHeight, segs, heightSegs, true));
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
          isSunset
            ? new THREE.MeshLambertMaterial({
                map: mountainTex,
                vertexColors: true,
                side: THREE.BackSide,
              })
            : new THREE.MeshStandardMaterial({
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
  }

  // 1. Extended Ground: High-Res Textured Mountain Valley Terrain (outdoor) or Industrial Floor Skirt (indoor)
  // On Akdamar, skip the 320m outer terrain completely so ONLY the flat playable PlaneGeometry occupies the lower half!
  if (!isIndoor && !isAkdamar) {
    const terrainDetailTex = isSnow ? null : trackTex(createTerrainDetailTexture(anisotropy));
    const terrainSegs = isSunset ? 64 : 112;
    const terrainGeo = trackGeo(new THREE.PlaneGeometry(320, 320, terrainSegs, terrainSegs));
    terrainGeo.rotateX(-Math.PI * 0.5);
    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);

    // Seamless transition from clearing -> outer staging apron -> surrounding slopes
    const arenaEdgeCol = new THREE.Color(
      isSnow
        ? 0xeaf2fa
        : arena.theme.surfaceType === 'turf'
          ? 0x5c5337
          : 0x6b4f38
    );
    const gravelApronCol = new THREE.Color(
      isSnow
        ? 0xe2edf8
        : isSunset
          ? 0x6e593e
          : arena.theme.surfaceType === 'turf'
            ? 0x5a683a
            : 0x67563c
    );
    const forestFloorCol = new THREE.Color(
      isSnow
        ? 0xd6e5f5
        : isSunset
          ? 0x524b33
          : arena.theme.surfaceType === 'turf'
            ? 0x4f6436
            : 0x515836
    );
    const pineDuffCol = new THREE.Color(
      isSnow ? 0xc2d7ee : isSunset ? 0x5b4632 : 0x58422f
    );
    const highRockCol = new THREE.Color(isSnow ? 0xf4f9ff : isSunset ? 0x82766b : 0x767e78);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const h = getValleyHeight(vx, vz);

      const dx = Math.max(0, Math.abs(vx) - fieldW * 0.5);
      const dz = Math.max(0, Math.abs(vz) - fieldD * 0.5);
      const outDist = Math.hypot(dx, dz);

      posAttr.setY(i, h - 0.042);

      const patchA = (Math.sin(vx * 0.13 + phaseSeed) * Math.cos(vz * 0.12) + 1) * 0.5;
      const patchB = (Math.sin(vx * 0.06 - vz * 0.07) + 1) * 0.5;

      // Smoothly blend clearing edge -> staging apron -> alpine snow slopes / forest slopes
      if (outDist < 2.2) {
        tmpCol.copy(arenaEdgeCol).lerp(gravelApronCol, (outDist / 2.2) * 0.55);
      } else if (outDist < 9.5) {
        const gt = (outDist - 2.2) / 7.3;
        tmpCol.copy(gravelApronCol).lerp(forestFloorCol, gt * gt);
        tmpCol.lerp(arenaEdgeCol, (1 - gt) * 0.35);
      } else {
        const slopeFactor = Math.min(1, h / 14);
        const rockFactor = Math.max(0, Math.min(1, (h - 9.5) / 14));
        tmpCol.copy(forestFloorCol).lerp(pineDuffCol, patchA * (isSnow ? 0.32 : 0.42));
        tmpCol.lerp(highRockCol, rockFactor * (isSnow ? 0.82 : 0.72) + slopeFactor * 0.16 * patchB);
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
        bumpMap: isSunset ? null : floorBump,
        bumpScale: isSnow ? 0.025 : 0.095,
        vertexColors: true,
        roughness: isSnow ? 0.78 : 0.96,
        metalness: isSnow ? 0.04 : 0.01,
      })
    );
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    group.add(terrainMesh);
  } else if (isIndoor) {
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

  // 2. Playable Floor: Smooth Horizon-Feathered Photo-Ground Disc + THREE.ShadowMaterial on Akdamar
  if (isAkdamar) {
    if (akdamarPhotoGroundMat) {
      const photoGroundMesh = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(48, 64)),
        akdamarPhotoGroundMat
      );
      photoGroundMesh.rotation.x = -Math.PI * 0.5;
      photoGroundMesh.position.set(0, -0.006, 0);
      photoGroundMesh.renderOrder = -8;
      group.add(photoGroundMesh);
    }
    const shadowFloorMat = trackMat(
      new THREE.ShadowMaterial({
        color: 0x161d12,
        opacity: 0.48,
        transparent: true,
      })
    );
    const shadowFloorMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(96, 96)),
      shadowFloorMat
    );
    shadowFloorMesh.rotation.x = -Math.PI * 0.5;
    shadowFloorMesh.position.set(0, 0.003, 0);
    shadowFloorMesh.receiveShadow = true;
    shadowFloorMesh.renderOrder = -4;
    group.add(shadowFloorMesh);
  } else {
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
        bumpScale: isIndoor ? 0 : isSnow ? 0.024 : 0.075,
        roughness: arena.theme.surfaceType === 'snow' ? 0.9 : arena.theme.surfaceType === 'concrete' ? 0.88 : 0.95,
        metalness: isSnow ? 0.02 : 0.02,
        envMapIntensity: isSnow ? 0.52 : 0.72,
      })
    );
    if (isSnow) {
      applySnowCrystalSparkle(floorMat, 0.1, 24.0);
    }
    const floorMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(fieldW, fieldD)), floorMat);
    floorMesh.rotation.x = -Math.PI * 0.5;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    group.add(floorMesh);
  }

  // 3. Field Markings & Team Base Indicators (skipped on Akdamar so zero artificial lines float over the real photo)
  const startW = START_BOX_WIDTH * WORLD_SCALE;
  if (!isAkdamar) {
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
  }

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
  } else if (isSnow) {
    // =========================================================================
    // BURSA / ULUDAĞ — FULL 3D ALPINE SKI RESORT ENVIRONMENT
    // Snow-banked piste perimeter, slalom poles, Oteller Bölgesi 3D alpine hotels,
    // 'ULUDAĞ · TELESKİ & KAFE' station pavilion, twin yellow T-bar ski-lift lines
    // with live animated overhead hangers (arenaUpdate), and dense snow-laden spruce groves!
    // =========================================================================
    const dummy = new THREE.Object3D();
    const skiBlueMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c96c2,
        roughness: 0.56,
        metalness: 0.08,
      })
    );
    const skiRedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcc7878,
        roughness: 0.56,
        metalness: 0.08,
      })
    );

    // 1. Playable Ski-Piste Natural Snowbanks & Blue/Red Slalom Boundary Poles
    const snowBermLongGeo = trackGeo(new THREE.CapsuleGeometry(0.42, innerW + 0.8, 5, 10));
    snowBermLongGeo.rotateZ(Math.PI * 0.5);
    const snowBermShortGeo = trackGeo(new THREE.CapsuleGeometry(0.42, innerD + 0.8, 5, 10));
    snowBermShortGeo.rotateX(Math.PI * 0.5);
    for (const sz of [-1, 1]) {
      const berm = new THREE.Mesh(snowBermLongGeo, snowCapMat);
      berm.scale.set(1, 0.36, 1.5);
      berm.position.set(0, 0.08, sz * (innerD * 0.5 + 0.45));
      berm.receiveShadow = true;
      group.add(berm);
    }
    for (const sx of [-1, 1]) {
      const berm = new THREE.Mesh(snowBermShortGeo, snowCapMat);
      berm.scale.set(1.5, 0.36, 1);
      berm.position.set(sx * (innerW * 0.5 + 0.45), 0.08, 0);
      berm.receiveShadow = true;
      group.add(berm);
    }

    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.036, 1.35, 7));
    const bluePoles: Array<[number, number]> = [];
    const redPoles: Array<[number, number]> = [];
    for (let i = 0; i <= 8; i++) {
      const px = -innerW * 0.5 + (i / 8) * innerW;
      (i % 2 === 0 ? bluePoles : redPoles).push([px, -innerD * 0.5 - 0.35], [px, innerD * 0.5 + 0.35]);
    }
    for (let i = 1; i < 5; i++) {
      const pz = -innerD * 0.5 + (i / 5) * innerD;
      bluePoles.push([-innerW * 0.5 - 0.35, pz]);
      redPoles.push([innerW * 0.5 + 0.35, pz]);
    }
    for (const [list, mat] of [
      [bluePoles, skiBlueMat],
      [redPoles, skiRedMat],
    ] as Array<[Array<[number, number]>, THREE.Material]>) {
      const inst = new THREE.InstancedMesh(poleGeo, mat, list.length);
      inst.castShadow = true;
      for (let i = 0; i < list.length; i++) {
        dummy.position.set(list[i][0], 0.68, list[i][1]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);
    }

    // 2. Shared Uludağ Ski-Resort Architectural & Mechanical PBR Materials
    const roofSlateMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c6e82,
        roughness: 0.8,
        metalness: 0.1,
      })
    );
    const roofRustMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x946458,
        roughness: 0.78,
        metalness: 0.08,
      })
    );
    const alpinePlinthMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8692a0,
        roughness: 0.92,
        metalness: 0.03,
      })
    );
    const alpineTimberMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x967c63,
        map: barkTex,
        roughness: 0.88,
        metalness: 0.03,
      })
    );
    const liftYellowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe3c368,
        roughness: 0.46,
        metalness: 0.25,
        envMapIntensity: 0.85,
      })
    );
    const liftDarkSteelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5d6b7a,
        roughness: 0.56,
        metalness: 0.42,
      })
    );
    const cableMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x566270,
        roughness: 0.5,
        metalness: 0.48,
      })
    );
    const snowTrunkMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: barkTex,
        bumpMap: barkBump,
        bumpScale: 0.06,
        color: 0xbac6d4,
        roughness: 0.92,
        metalness: 0.02,
      })
    );

    // 3. 3D Uludağ Oteller Bölgesi Alpine Hotels (grounded cleanly into snow slope via getValleyHeight)
    const cedarFacadeTex = trackTex(createAlpineHotelFacadeTexture('#A97B55', '#5C402A', anisotropy, true));
    const slateFacadeTex = trackTex(createAlpineHotelFacadeTexture('#7F8A96', '#45505E', anisotropy, false));
    const creamFacadeTex = trackTex(createAlpineHotelFacadeTexture('#DAD2C4', '#69523D', anisotropy, false));
    const ochreFacadeTex = trackTex(createAlpineHotelFacadeTexture('#B98E68', '#543C2A', anisotropy, false));

    const cedarHotelMat = trackMat(
      new THREE.MeshStandardMaterial({ map: cedarFacadeTex, roughness: 0.84, metalness: 0.04 })
    );
    const slateHotelMat = trackMat(
      new THREE.MeshStandardMaterial({ map: slateFacadeTex, roughness: 0.82, metalness: 0.06 })
    );
    const creamHotelMat = trackMat(
      new THREE.MeshStandardMaterial({ map: creamFacadeTex, roughness: 0.85, metalness: 0.04 })
    );
    const ochreHotelMat = trackMat(
      new THREE.MeshStandardMaterial({ map: ochreFacadeTex, roughness: 0.84, metalness: 0.04 })
    );

    const addAlpineHotel = (opts: {
      x: number;
      z: number;
      w: number;
      h: number;
      d: number;
      rotY: number;
      wallMat: THREE.Material;
      roofMat: THREE.Material;
      wing?: { dx: number; dz: number; w: number; h: number; d: number };
    }) => {
      const hGroup = new THREE.Group();
      const baseY = getValleyHeight(opts.x, opts.z);
      // Embed stone plinth 1.8m into the hillside so sloped snow never exposes a gap under the hotel
      hGroup.position.set(opts.x, baseY - 0.5, opts.z);
      hGroup.rotation.y = opts.rotY;

      const plinth = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(opts.w + 0.6, 2.8, opts.d + 0.6)),
        alpinePlinthMat
      );
      plinth.position.y = -0.35;
      plinth.receiveShadow = true;
      hGroup.add(plinth);

      const body = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(opts.w, opts.h, opts.d)),
        opts.wallMat
      );
      body.position.y = opts.h * 0.5 + 0.9;
      body.castShadow = true;
      body.receiveShadow = true;
      hGroup.add(body);

      // Pitched chalet gable roof + thick snow blanket
      const roofH = Math.max(2.6, Math.min(4.8, opts.d * 0.34));
      const roofGeo = trackGeo(new THREE.CylinderGeometry(0.08, Math.SQRT1_2, 1, 4, 1));
      roofGeo.rotateY(Math.PI * 0.25);
      const roof = new THREE.Mesh(roofGeo, opts.roofMat);
      roof.scale.set(opts.w + 1.1, roofH, opts.d + 1.1);
      roof.position.y = opts.h + 0.9 + roofH * 0.5 - 0.06;
      roof.castShadow = true;
      roof.receiveShadow = true;
      hGroup.add(roof);

      const snowRoof = new THREE.Mesh(roofGeo, snowCapMat);
      snowRoof.scale.set(opts.w + 1.24, roofH * 0.92, opts.d + 1.24);
      snowRoof.position.y = opts.h + 0.9 + roofH * 0.5 + 0.28;
      snowRoof.receiveShadow = true;
      hGroup.add(snowRoof);

      // Alpine stone chimney + snow crown
      const chim = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.95, roofH * 0.95, 0.95)),
        alpinePlinthMat
      );
      chim.position.set(opts.w * 0.26, opts.h + 0.9 + roofH * 0.62, -opts.d * 0.14);
      hGroup.add(chim);

      // Optional architectural hotel side wing
      if (opts.wing) {
        const wSpec = opts.wing;
        const wingBody = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(wSpec.w, wSpec.h, wSpec.d)),
          opts.wallMat
        );
        wingBody.position.set(wSpec.dx, wSpec.h * 0.5 + 0.8, wSpec.dz);
        wingBody.castShadow = true;
        wingBody.receiveShadow = true;
        hGroup.add(wingBody);

        const wRoofH = Math.max(2.1, wSpec.d * 0.32);
        const wRoof = new THREE.Mesh(roofGeo, opts.roofMat);
        wRoof.scale.set(wSpec.w + 0.9, wRoofH, wSpec.d + 0.9);
        wRoof.position.set(wSpec.dx, wSpec.h + 0.8 + wRoofH * 0.5 - 0.05, wSpec.dz);
        hGroup.add(wRoof);

        const wSnow = new THREE.Mesh(roofGeo, snowCapMat);
        wSnow.scale.set(wSpec.w + 1.02, wRoofH * 0.92, wSpec.d + 1.02);
        wSnow.position.set(wSpec.dx, wSpec.h + 0.8 + wRoofH * 0.5 + 0.24, wSpec.dz);
        hGroup.add(wSnow);
      }

      group.add(hGroup);
    };

    // Iconic Uludağ Oteller Bölgesi skyline arrangement along the northern & flank ski slopes
    // Left Cedar Grand Hotel (matching the warm vertical-clad left hotel in uludag_sahne.jpg)
    addAlpineHotel({
      x: -31,
      z: -36,
      w: 16.5,
      h: 9.8,
      d: 10.5,
      rotY: 0.28,
      wallMat: cedarHotelMat,
      roofMat: roofSlateMat,
      wing: { dx: -7.5, dz: 3.4, w: 9.2, h: 7.4, d: 8.6 },
    });
    // Upper-Center Cream Alpine Lodge
    addAlpineHotel({
      x: -2,
      z: -48,
      w: 13.5,
      h: 8.8,
      d: 9.2,
      rotY: 0.06,
      wallMat: creamHotelMat,
      roofMat: roofRustMat,
    });
    // Center-Right Classic Slate Stone Uludağ Resort Hotel
    addAlpineHotel({
      x: 15,
      z: -44,
      w: 15.8,
      h: 10.6,
      d: 10.0,
      rotY: -0.1,
      wallMat: slateHotelMat,
      roofMat: roofSlateMat,
      wing: { dx: 8.6, dz: -2.2, w: 8.8, h: 7.8, d: 8.0 },
    });
    // Far-Right Ochre & Timber Chalet Hotel
    addAlpineHotel({
      x: 34,
      z: -42,
      w: 12.2,
      h: 8.4,
      d: 8.8,
      rotY: -0.26,
      wallMat: ochreHotelMat,
      roofMat: roofRustMat,
    });
    // Eastern & Western Valley Flanking Chalets
    addAlpineHotel({
      x: 47,
      z: -24,
      w: 11.4,
      h: 7.4,
      d: 8.4,
      rotY: -0.92,
      wallMat: creamHotelMat,
      roofMat: roofSlateMat,
    });
    addAlpineHotel({
      x: -47,
      z: -19,
      w: 11.0,
      h: 7.2,
      d: 8.2,
      rotY: 0.96,
      wallMat: cedarHotelMat,
      roofMat: roofRustMat,
    });

    // 4. Iconic 'ULUDAĞ · TELESKİ & KAFE' Ski-Lift Base Station & Café Pavilion
    const stationX = -11.5;
    const stationZ = -30.5;
    const stationBaseY = getValleyHeight(stationX, stationZ);
    const stationGrp = new THREE.Group();
    stationGrp.position.set(stationX, stationBaseY, stationZ);
    stationGrp.rotation.y = 0.08;

    const stDeck = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(11.6, 1.4, 7.6)),
      alpinePlinthMat
    );
    stDeck.position.y = -0.15;
    stDeck.receiveShadow = true;
    stationGrp.add(stDeck);

    const stBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(10.2, 4.1, 6.2)),
      alpineTimberMat
    );
    stBody.position.y = 2.45;
    stBody.castShadow = true;
    stBody.receiveShadow = true;
    stationGrp.add(stBody);

    // Warm sunlit alpine café panoramic windows along front facade
    const cafeGlassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b4d63,
        emissive: 0xd99b4e,
        emissiveIntensity: 0.34,
        roughness: 0.22,
        metalness: 0.55,
      })
    );
    const cafeWindow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.8, 1.75, 0.14)), cafeGlassMat);
    cafeWindow.position.set(0, 2.2, 3.12);
    stationGrp.add(cafeWindow);

    // Overhanging chalet roof + thick snowpack
    const stRoofGeo = trackGeo(new THREE.CylinderGeometry(0.08, Math.SQRT1_2, 1, 4, 1));
    stRoofGeo.rotateY(Math.PI * 0.25);
    const stRoof = new THREE.Mesh(stRoofGeo, roofRustMat);
    stRoof.scale.set(11.8, 2.5, 8.0);
    stRoof.position.y = 5.65;
    stRoof.castShadow = true;
    stationGrp.add(stRoof);

    const stSnow = new THREE.Mesh(stRoofGeo, snowCapMat);
    stSnow.scale.set(12.0, 2.35, 8.2);
    stSnow.position.y = 5.92;
    stSnow.receiveShadow = true;
    stationGrp.add(stSnow);

    // Crisp Red/White/Yellow 'ULUDAĞ · TELESKİ & KAFE' Signboard mounted on front fascia
    const uludagSignTex = trackTex(createUludagSignTexture(anisotropy));
    const uludagSignMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: uludagSignTex,
        roughness: 0.42,
        metalness: 0.08,
      })
    );
    const signBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 1.55, 0.16)), uludagSignMat);
    signBoard.position.set(0, 4.18, 3.24);
    stationGrp.add(signBoard);

    group.add(stationGrp);

    // 5. Twin Iconic Yellow T-Bar Ski-Lift Lines + Animated Overhead Hangers (arenaUpdate)
    interface SkiLiftHangerSpec {
      cablePts: THREE.Vector3[];
      phase: number;
      speed: number;
      dir: 1 | -1;
      swaySeed: number;
    }
    const liftHangers: SkiLiftHangerSpec[] = [];

    const buildSkiLiftLine = (
      startX: number,
      startZ: number,
      endX: number,
      endZ: number,
      pylonCount: number,
      cableHeight: number,
      hangerPairs: number,
      speed: number
    ) => {
      const dx = endX - startX;
      const dz = endZ - startZ;
      const horizLen = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      const halfGauge = 1.65;

      const cablePtsL: THREE.Vector3[] = [];
      const cablePtsR: THREE.Vector3[] = [];

      const pylonLegGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.21, 1, 8));
      const crossArmGeo = trackGeo(new THREE.BoxGeometry(halfGauge * 2 + 1.2, 0.24, 0.26));
      const sheaveGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 12));
      sheaveGeo.rotateZ(Math.PI * 0.5);

      for (let i = 0; i < pylonCount; i++) {
        const frac = i / (pylonCount - 1);
        const px = startX + dx * frac;
        const pz = startZ + dz * frac;
        const groundY = getValleyHeight(px, pz);
        const h = cableHeight + (i === 0 ? -0.6 : Math.sin(frac * Math.PI) * 1.1);
        const topY = groundY + h;

        const pylonGrp = new THREE.Group();
        pylonGrp.position.set(px, groundY - 0.5, pz);
        pylonGrp.rotation.y = yaw;

        // Concrete snow footing
        const footing = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(i === 0 ? 4.4 : 1.7, 1.3, 1.5)),
          alpinePlinthMat
        );
        footing.position.y = 0.4;
        pylonGrp.add(footing);

        if (i === 0) {
          // Iconic yellow A-frame ski-lift base portal & horizontal drive bullwheel
          for (const side of [-1, 1]) {
            const leg = new THREE.Mesh(pylonLegGeo, liftYellowMat);
            leg.scale.set(1.25, h + 0.6, 1.25);
            leg.position.set(side * halfGauge, (h + 0.6) * 0.5, 0);
            leg.rotation.z = side * 0.08;
            leg.castShadow = true;
            pylonGrp.add(leg);
          }
          const topBeam = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(halfGauge * 2 + 0.9, 0.36, 0.42)),
            liftYellowMat
          );
          topBeam.position.set(0, h + 0.45, 0);
          pylonGrp.add(topBeam);

          const bullwheel = new THREE.Mesh(
            trackGeo(new THREE.TorusGeometry(halfGauge * 0.94, 0.13, 8, 20)),
            liftDarkSteelMat
          );
          bullwheel.rotation.x = Math.PI * 0.5;
          bullwheel.position.set(0, h + 0.15, 0);
          pylonGrp.add(bullwheel);
        } else {
          // Tall yellow alpine ski-lift pylon mast + crossarm + sheave wheels
          const mast = new THREE.Mesh(pylonLegGeo, liftYellowMat);
          mast.scale.set(1.15, h + 0.6, 1.15);
          mast.position.set(0, (h + 0.6) * 0.5, 0);
          mast.castShadow = i <= 3;
          pylonGrp.add(mast);

          const cross = new THREE.Mesh(crossArmGeo, liftDarkSteelMat);
          cross.position.set(0, h + 0.35, 0);
          pylonGrp.add(cross);

          for (const side of [-1, 1]) {
            const sheave = new THREE.Mesh(sheaveGeo, liftDarkSteelMat);
            sheave.position.set(side * halfGauge, h + 0.25, 0);
            pylonGrp.add(sheave);
          }
        }
        group.add(pylonGrp);

        cablePtsL.push(new THREE.Vector3(px - rightX * halfGauge, topY - 0.12, pz - rightZ * halfGauge));
        cablePtsR.push(new THREE.Vector3(px + rightX * halfGauge, topY - 0.12, pz + rightZ * halfGauge));
      }

      // Continuous overhead steel haul cables spanning pylon-to-pylon
      const addCableRun = (pts: THREE.Vector3[]) => {
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          const segLen = a.distanceTo(b);
          const segGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, segLen, 5));
          const segMesh = new THREE.Mesh(segGeo, cableMat);
          segMesh.position.copy(a).add(b).multiplyScalar(0.5);
          segMesh.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            b.clone().sub(a).normalize()
          );
          group.add(segMesh);
        }
      };
      addCableRun(cablePtsL);
      addCableRun(cablePtsR);

      // Register moving T-bar hangers locked 1:1 onto the exact uphill (right) & downhill (left) haul cables
      const normSpeed = speed / Math.max(10, horizLen);
      for (let hIdx = 0; hIdx < hangerPairs; hIdx++) {
        const phase = hIdx / hangerPairs;
        liftHangers.push({
          cablePts: cablePtsR,
          phase,
          speed: normSpeed,
          dir: 1,
          swaySeed: hIdx * 1.7 + startX * 0.1,
        });
        liftHangers.push({
          cablePts: cablePtsL,
          phase: (phase + 0.5 / hangerPairs) % 1,
          speed: normSpeed,
          dir: -1,
          swaySeed: hIdx * 2.3 + endZ * 0.1,
        });
      }
    };

    // Hero Center-Left Yellow Ski-Lift climbing from near 'ULUDAĞ · TELESKİ & KAFE' up the northern snow slope
    buildSkiLiftLine(-4.2, -25.5, 16.5, -104, 6, 7.4, 7, 3.8);
    // Secondary Right-Slope Yellow Ski-Lift framing the eastern slope (matching uludag_sahne.jpg right pylons)
    buildSkiLiftLine(24.5, -26.5, 40.0, -86, 4, 6.6, 4, 3.4);

    // Instanced Animated T-Bar Hanger Mesh (vertical steel stem + horizontal T-bar + cable clamp)
    if (liftHangers.length > 0) {
      const tBarParts: THREE.BufferGeometry[] = [
        bakeTransform(new THREE.CylinderGeometry(0.09, 0.09, 0.24, 7), [0, -0.06, 0]),
        bakeTransform(new THREE.CylinderGeometry(0.028, 0.028, 2.35, 6), [0, -1.24, 0]),
        bakeTransform(new THREE.CylinderGeometry(0.048, 0.048, 1.18, 7), [0, -2.4, 0], [0, 0, Math.PI * 0.5]),
      ];
      const tBarGeo = trackGeo(mergePartGeos(tBarParts));
      const tBarInst = new THREE.InstancedMesh(tBarGeo, liftDarkSteelMat, liftHangers.length);
      tBarInst.frustumCulled = false;
      group.add(tBarInst);

      const liftDummy = new THREE.Object3D();
      const liftPos = new THREE.Vector3();
      const updateSkiLiftHangers = (elapsedTime: number) => {
        for (let i = 0; i < liftHangers.length; i++) {
          const sp = liftHangers[i];
          const raw = (sp.phase + elapsedTime * sp.speed * sp.dir) % 1;
          const u = raw < 0 ? raw + 1 : raw;
          const segCount = sp.cablePts.length - 1;
          const scaled = u * segCount;
          const segIdx = Math.min(segCount - 1, Math.floor(scaled));
          const segT = scaled - segIdx;
          liftPos.lerpVectors(sp.cablePts[segIdx], sp.cablePts[segIdx + 1], segT);

          liftDummy.position.copy(liftPos);
          liftDummy.rotation.set(
            Math.sin(elapsedTime * 1.45 + sp.swaySeed) * 0.045,
            0.18,
            Math.cos(elapsedTime * 1.85 + sp.swaySeed) * 0.07
          );
          liftDummy.scale.setScalar(1);
          liftDummy.updateMatrix();
          tBarInst.setMatrixAt(i, liftDummy.matrix);
        }
        tBarInst.instanceMatrix.needsUpdate = true;
      };
      updateSkiLiftHangers(0);
      arenaUpdate = updateSkiLiftHangers;
    }

    // 6. Dense 3D Snow-Laden Uludağ Alpine Fir & Spruce Forest Groves (InstancedMesh)
    // Placed naturally along the left, right, southern & upper northern mountain slopes while
    // keeping the central vista toward Oteller Bölgesi, ski lift & massif completely open!
    const pineSpecs: Array<{ x: number; z: number; scale: number; rotY: number; tint: number }> = [
      // Signature foreground left snow-laden spruce framing the cedar Grand Hotel (exact match to uludag_sahne.jpg!)
      { x: -34.5, z: -20.5, scale: 1.38, rotY: 0.4, tint: 0.96 },
      { x: -37.2, z: -24.0, scale: 1.18, rotY: 1.7, tint: 0.92 },
      { x: -23.5, z: -27.5, scale: 0.92, rotY: 2.3, tint: 1.0 },
      { x: 5.5, z: -32.0, scale: 0.88, rotY: 0.9, tint: 0.98 },
      { x: 35.5, z: -21.5, scale: 1.24, rotY: 1.2, tint: 0.95 },
    ];

    // Procedural outer alpine spruce ring & upper hillside pine belts
    for (let i = 0; i < 135; i++) {
      const ang = (i / 135) * Math.PI * 2 + (rand() - 0.5) * 0.09;
      const dist = 36 + rand() * 58;
      const px = Math.cos(ang) * dist * 1.18;
      const pz = Math.sin(ang) * dist * 0.94;

      // Stay well outside the playable snow piste + staging apron
      if (Math.abs(px) < fieldW * 0.5 + 6.5 && Math.abs(pz) < fieldD * 0.5 + 6.5) continue;
      // Keep the northern hotel & ski-lift foreground corridor open (allow dense pine belts further up behind hotels)
      if (pz < -17 && pz > -54 && px > -38 && px < 42) continue;
      // Avoid clipping directly onto the hero ski-lift line
      if (pz < -24 && Math.abs(px - (-4.2 + ((-pz - 25.5) / 78.5) * 20.7)) < 6.5) continue;

      pineSpecs.push({
        x: px,
        z: pz,
        scale: 0.82 + rand() * 0.68,
        rotY: rand() * Math.PI * 2,
        tint: 0.88 + rand() * 0.16,
      });
    }

    if (pineSpecs.length > 0) {
      const snowPineTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.34, 8.8, 7));
      const trunkInst = new THREE.InstancedMesh(snowPineTrunkGeo, snowTrunkMat, pineSpecs.length);
      trunkInst.castShadow = false;
      trunkInst.receiveShadow = true;

      const tierYOffsets = [3.1, 4.7, 6.2, 7.6];
      const tierInsts = tierYOffsets.map((_, k) => {
        const im = new THREE.InstancedMesh(sharedPineTierGeos[k + 1], pineFoliageMat, pineSpecs.length);
        im.receiveShadow = true;
        return im;
      });
      const tmpPineCol = new THREE.Color();

      for (let i = 0; i < pineSpecs.length; i++) {
        const p = pineSpecs[i];
        const gy = getValleyHeight(p.x, p.z);
        dummy.position.set(p.x, gy + 4.0 * p.scale - 0.55, p.z);
        dummy.rotation.set(0, p.rotY, 0);
        dummy.scale.set(p.scale, p.scale, p.scale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        tmpPineCol.setRGB(p.tint, p.tint * 1.01, p.tint * 1.03);
        for (let k = 0; k < tierInsts.length; k++) {
          dummy.position.set(p.x, gy + tierYOffsets[k] * p.scale - 0.45, p.z);
          dummy.rotation.set(0, p.rotY + k * 0.85, 0);
          dummy.scale.set(p.scale * 1.08, p.scale * 0.96, p.scale * 1.08);
          dummy.updateMatrix();
          tierInsts[k].setMatrixAt(i, dummy.matrix);
          tierInsts[k].setColorAt(i, tmpPineCol);
        }
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      trunkInst.computeBoundingSphere();
      group.add(trunkInst);
      for (const ti of tierInsts) {
        ti.instanceMatrix.needsUpdate = true;
        if (ti.instanceColor) ti.instanceColor.needsUpdate = true;
        ti.computeBoundingSphere();
        group.add(ti);
      }
    }
  } else if (isAkdamar) {
    // =========================================================================
    // AKDAMAR ADASI (VAN) — REALISTIC 3D GALVANIZED CHAIN-LINK WIRE PERIMETER FENCE
    // Encloses the exact playable boundary (innerW x innerD) with grounded steel posts,
    // tension rails, diagonal corner struts, angled top safety-wire arms & crisp
    // transparent diamond chain-link wire mesh so the 360° Akdamar panorama stays crystal clear!
    // =========================================================================
    const fenceHalfW = innerW * 0.5 + 0.18;
    const fenceHalfD = innerD * 0.5 + 0.18;
    const fenceW = fenceHalfW * 2;
    const fenceD = fenceHalfD * 2;
    const fenceH = 2.75;
    const armLen = 0.52;
    const armAngle = 0.58; // ~33° inward-angled top wire extension arm
    const armRise = Math.cos(armAngle) * armLen;
    const armIn = Math.sin(armAngle) * armLen;

    const galvSteelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb7c2cc,
        roughness: 0.38,
        metalness: 0.76,
        envMapIntensity: 1.25,
      })
    );
    const galvWireMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5df,
        roughness: 0.34,
        metalness: 0.72,
        envMapIntensity: 1.2,
      })
    );
    const footingConcreteMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8d897f,
        roughness: 0.92,
        metalness: 0.04,
      })
    );

    // Base chain-link texture cloned with exact aspect-matched UV repeats for north/south vs east/west walls
    const baseWireTex = trackTex(createChainLinkFenceTexture(anisotropy));
    const buildWireWallMat = (wallLen: number) => {
      const tex = trackTex(baseWireTex.clone());
      tex.needsUpdate = true;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(Math.max(4, Math.round(wallLen / 0.52)), Math.max(2, Math.round(fenceH / 0.52)));
      return trackMat(
        new THREE.MeshStandardMaterial({
          map: tex,
          color: 0xdbe5ee,
          roughness: 0.36,
          metalness: 0.64,
          alphaTest: 0.24,
          transparent: true,
          side: THREE.DoubleSide,
          envMapIntensity: 1.18,
        })
      );
    };

    const wireMatLong = buildWireWallMat(fenceW);
    const wireMatShort = buildWireWallMat(fenceD);

    // 4-Sided Stretched Transparent Diamond Chain-Link Wire Mesh Panels
    const northMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(fenceW, fenceH)), wireMatLong);
    northMesh.position.set(0, fenceH * 0.5, -fenceHalfD);
    group.add(northMesh);

    const southMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(fenceW, fenceH)), wireMatLong);
    southMesh.position.set(0, fenceH * 0.5, fenceHalfD);
    southMesh.rotation.y = Math.PI;
    group.add(southMesh);

    const westMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(fenceD, fenceH)), wireMatShort);
    westMesh.position.set(-fenceHalfW, fenceH * 0.5, 0);
    westMesh.rotation.y = Math.PI * 0.5;
    group.add(westMesh);

    const eastMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(fenceD, fenceH)), wireMatShort);
    eastMesh.position.set(fenceHalfW, fenceH * 0.5, 0);
    eastMesh.rotation.y = -Math.PI * 0.5;
    group.add(eastMesh);

    // Collect galvanized steel post positions around the entire 4-sided perimeter (~3.8m spacing)
    const postsXCount = Math.max(8, Math.round(fenceW / 3.8));
    const postsZCount = Math.max(6, Math.round(fenceD / 3.8));
    const linePostCoords: Array<{ x: number; z: number; nx: number; nz: number; isCorner: boolean }> = [];

    for (let i = 0; i <= postsXCount; i++) {
      const px = -fenceHalfW + (i / postsXCount) * fenceW;
      const isCorner = i === 0 || i === postsXCount;
      linePostCoords.push({ x: px, z: -fenceHalfD, nx: 0, nz: 1, isCorner });
      linePostCoords.push({ x: px, z: fenceHalfD, nx: 0, nz: -1, isCorner });
    }
    for (let i = 1; i < postsZCount; i++) {
      const pz = -fenceHalfD + (i / postsZCount) * fenceD;
      linePostCoords.push({ x: -fenceHalfW, z: pz, nx: 1, nz: 0, isCorner: false });
      linePostCoords.push({ x: fenceHalfW, z: pz, nx: -1, nz: 0, isCorner: false });
    }

    // Instanced vertical galvanized steel posts, concrete ground footings, top caps & inward angled arms
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.038, fenceH + 0.08, 8));
    const capGeo = trackGeo(new THREE.SphereGeometry(0.044, 8, 6));
    const footingGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.125, 0.14, 8));
    const armGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.024, armLen, 7));

    const postInst = new THREE.InstancedMesh(postGeo, galvSteelMat, linePostCoords.length);
    const capInst = new THREE.InstancedMesh(capGeo, galvSteelMat, linePostCoords.length);
    const footingInst = new THREE.InstancedMesh(footingGeo, footingConcreteMat, linePostCoords.length);
    const armInst = new THREE.InstancedMesh(armGeo, galvSteelMat, linePostCoords.length);
    postInst.castShadow = true;
    footingInst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < linePostCoords.length; i++) {
      const p = linePostCoords[i];
      const radScale = p.isCorner ? 1.42 : 1.0;

      // Vertical post rooted cleanly into the ground (y = -0.04 .. fenceH + 0.04)
      dummy.position.set(p.x, fenceH * 0.5, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(radScale, 1, radScale);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);

      // Dome post cap
      dummy.position.set(p.x, fenceH + 0.04, p.z);
      dummy.scale.setScalar(radScale);
      dummy.updateMatrix();
      capInst.setMatrixAt(i, dummy.matrix);

      // Weathered concrete post footing flush on Akdamar ground
      dummy.position.set(p.x, 0.055, p.z);
      dummy.scale.set(radScale, 1, radScale);
      dummy.updateMatrix();
      footingInst.setMatrixAt(i, dummy.matrix);

      // Inward-angled top security wire extension arm
      let inX = p.nx;
      let inZ = p.nz;
      if (p.isCorner) {
        inX = p.x < 0 ? 0.707 : -0.707;
        inZ = p.z < 0 ? 0.707 : -0.707;
      }
      const midX = p.x + inX * (armIn * 0.5);
      const midY = fenceH + armRise * 0.5 - 0.02;
      const midZ = p.z + inZ * (armIn * 0.5);
      dummy.position.set(midX, midY, midZ);
      dummy.rotation.set(0, 0, 0);
      dummy.lookAt(midX + inX, midY + armRise, midZ + inZ);
      dummy.rotateX(Math.PI * 0.5);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      armInst.setMatrixAt(i, dummy.matrix);
    }

    for (const inst of [postInst, capInst, footingInst, armInst]) {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);
    }

    // Horizontal galvanized top rail, mid tension rail, bottom ground cable & 3 overhead security wires
    const railLongGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.024, fenceW, 8));
    railLongGeo.rotateZ(Math.PI * 0.5);
    const railShortGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.024, fenceD, 8));
    railShortGeo.rotateX(Math.PI * 0.5);

    const thinLongGeo = trackGeo(new THREE.CylinderGeometry(0.008, 0.008, fenceW, 6));
    thinLongGeo.rotateZ(Math.PI * 0.5);
    const thinShortGeo = trackGeo(new THREE.CylinderGeometry(0.008, 0.008, fenceD, 6));
    thinShortGeo.rotateX(Math.PI * 0.5);

    // Top & mid structural steel pipes along all 4 sides
    for (const railY of [fenceH - 0.02, fenceH * 0.5]) {
      for (const sz of [-1, 1]) {
        const rail = new THREE.Mesh(railLongGeo, galvSteelMat);
        rail.position.set(0, railY, sz * fenceHalfD);
        group.add(rail);
      }
      for (const sx of [-1, 1]) {
        const rail = new THREE.Mesh(railShortGeo, galvSteelMat);
        rail.position.set(sx * fenceHalfW, railY, 0);
        group.add(rail);
      }
    }

    // Bottom ground tension wire (keeps wire mesh tightly anchored to earth)
    for (const sz of [-1, 1]) {
      const botWire = new THREE.Mesh(thinLongGeo, galvWireMat);
      botWire.position.set(0, 0.08, sz * fenceHalfD);
      group.add(botWire);
    }
    for (const sx of [-1, 1]) {
      const botWire = new THREE.Mesh(thinShortGeo, galvWireMat);
      botWire.position.set(sx * fenceHalfW, 0.08, 0);
      group.add(botWire);
    }

    // 3 parallel overhead tension wire strands stretched along the inward-angled top arms
    for (const frac of [0.38, 0.68, 0.96]) {
      const wy = fenceH + armRise * frac - 0.02;
      const inset = armIn * frac;
      const topWireLong = trackGeo(new THREE.CylinderGeometry(0.006, 0.006, fenceW - inset * 2, 6));
      topWireLong.rotateZ(Math.PI * 0.5);
      const topWireShort = trackGeo(new THREE.CylinderGeometry(0.006, 0.006, fenceD - inset * 2, 6));
      topWireShort.rotateX(Math.PI * 0.5);

      for (const sz of [-1, 1]) {
        const strand = new THREE.Mesh(topWireLong, galvWireMat);
        strand.position.set(0, wy, sz * (fenceHalfD - inset));
        group.add(strand);
      }
      for (const sx of [-1, 1]) {
        const strand = new THREE.Mesh(topWireShort, galvWireMat);
        strand.position.set(sx * (fenceHalfW - inset), wy, 0);
        group.add(strand);
      }
    }

    // Diagonal galvanized corner tension strut braces at all 4 field corners
    const braceLen = 2.65;
    const braceGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, braceLen, 7));
    const cornerSigns: Array<[number, number]> = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    for (const [sx, sz] of cornerSigns) {
      const cx = sx * fenceHalfW;
      const cz = sz * fenceHalfD;
      // Brace along X wall
      const b1 = new THREE.Mesh(braceGeo, galvSteelMat);
      b1.position.set(cx - sx * 1.15, 0.95, cz);
      b1.rotation.z = sx * 0.88;
      group.add(b1);
      // Brace along Z wall
      const b2 = new THREE.Mesh(braceGeo, galvSteelMat);
      b2.position.set(cx, 0.95, cz - sz * 1.15);
      b2.rotation.x = -sz * 0.88;
      group.add(b2);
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

    // Cinematic Volumetric Golden Sunbeams (God-Rays) filtering diagonally through organic pine crowns onto wooden bunkers
    const sunbeamTex = trackTex(createSunbeamTexture());
    const sunbeamMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: sunbeamTex,
        color: isSunset ? 0xffcc78 : 0xfff1c4,
        transparent: true,
        opacity: isSunset ? 0.22 : 0.165,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      })
    );
    const beamGeo = trackGeo(new THREE.PlaneGeometry(7.8, 27));
    const beamSpecs: Array<[number, number, number, number, number]> = isSunset
      ? [
          [-15, 9.6, -10, 0.22, 1.04],
          [-2, 10.0, -9, 0.06, 1.06],
          [12, 9.6, -8, -0.14, 1.02],
          [4, 9.2, 6, -0.08, 0.92],
        ]
      : [
          [-17, 9.6, -11, 0.24, 1.08],
          [-9, 9.2, -3, 0.14, 0.94],
          [-2, 10.2, -10, 0.06, 1.12],
          [0, 9.4, 1, 0.02, 0.96],
          [5, 9.0, 4, -0.08, 0.88],
          [11, 9.8, -9, -0.14, 1.06],
          [18, 9.3, -6, -0.22, 0.98],
          [-13, 9.0, 8, 0.18, 0.9],
          [14, 9.1, 9, -0.18, 0.88],
          [-5, 9.5, 6, 0.1, 0.86],
        ];
    const crossOffsets = isSunset ? [0] : [0, Math.PI * 0.44];
    for (const [bx, by, bz, ry, sc] of beamSpecs) {
      for (const crossOff of crossOffsets) {
        const shaft = new THREE.Mesh(beamGeo, sunbeamMat);
        shaft.position.set(bx, by, bz);
        shaft.rotation.set(0.26, ry + crossOff, -0.42);
        shaft.scale.set(sc, 1, 1);
        group.add(shaft);
      }
    }

    // Only cast real-time shadows from outer-perimeter background park props on lighter arenas;
    // on champions_dome (which has 6 enterable huts + 6 in-field pines), reserve shadow map budget for combat cover & players!
    const castOuterPropShadows = !isSunset;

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
        pMesh.castShadow = castOuterPropShadows;
        group.add(pMesh);
      }
      const crossBeam = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 7.2, 8)),
        barkMat
      );
      crossBeam.rotation.x = Math.PI * 0.5;
      crossBeam.position.set(xPos, 3.5, 0);
      crossBeam.castShadow = castOuterPropShadows;
      group.add(crossBeam);

      const cloth = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(6.4, 1.05, 8, 2)),
        bannerClothMat
      );
      cloth.rotation.y = xPos < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      cloth.position.set(xPos + (xPos < 0 ? 0.08 : -0.08), 2.9, 0);
      cloth.castShadow = castOuterPropShadows;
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
    towerFrameMesh.castShadow = castOuterPropShadows;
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
    towerDeckMesh.castShadow = castOuterPropShadows;
    towerDeckMesh.receiveShadow = true;
    towerGroup.add(towerDeckMesh);

    // Corrugated steel pitched watchtower roof + access ladder
    const towerRoofParts: THREE.BufferGeometry[] = [
      bakeTransform(new THREE.BoxGeometry(4.1, 0.1, 2.35), [0, 5.45, 0.94], [0.28, 0, 0]),
      bakeTransform(new THREE.BoxGeometry(4.1, 0.1, 2.35), [0, 5.45, -0.94], [-0.28, 0, 0]),
    ];
    const towerRoofMesh = new THREE.Mesh(trackGeo(mergePartGeos(towerRoofParts)), roofMetalMat);
    towerRoofMesh.castShadow = castOuterPropShadows;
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
      body.castShadow = castOuterPropShadows;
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
    pavSteelMesh.castShadow = castOuterPropShadows;
    pavGroup.add(pavSteelMesh);

    const pavRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.4, 0.1, 4.2)), roofMetalMat);
    pavRoof.position.set(0, 3.1, 0);
    pavRoof.rotation.x = 0.11;
    pavRoof.castShadow = castOuterPropShadows;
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
    blWoodMesh.castShadow = castOuterPropShadows;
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
      walls.castShadow = castOuterPropShadows;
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
      roofCone.castShadow = castOuterPropShadows;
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
    picnicMesh.castShadow = castOuterPropShadows;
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
      bWood.castShadow = castOuterPropShadows;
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
      bin.castShadow = castOuterPropShadows;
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
      : [0xa6c486, 0xb8cf92, 0x92b278, 0xaec282];
    const birchPalette = isSunset
      ? [0xdca864, 0xc89a58, 0xe0b672]
      : [0xc6d688, 0xb4ca7e, 0xd2dc92];

    // Ring 1 (Dense foreground treeline 4.5m–22m) + Ring 2 (Deep continuous forest wall 20m–84m)
    const totalPines = isSunset ? 76 : 148;
    const nearPineCount = isSunset ? 28 : 52;
    for (let i = 0; i < totalPines; i++) {
      const isNear = i < nearPineCount;
      const pos = sampleRingTreePos(
        isNear ? i : i - nearPineCount,
        isNear ? nearPineCount : totalPines - nearPineCount,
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

    const totalOaks = isSunset ? 22 : 52;
    const nearOakCount = isSunset ? 10 : 20;
    for (let i = 0; i < totalOaks; i++) {
      const isNear = i < nearOakCount;
      const pos = sampleRingTreePos(
        isNear ? i : i - nearOakCount,
        isNear ? nearOakCount : totalOaks - nearOakCount,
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

    const totalBirches = isSunset ? 12 : 28;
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

    // Tall slender Turkish pine grove trunks with crooked woody upper branches & layered bough canopies!
    const pineTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.26, 9.4, 8));
    const pineBranchLimbGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.075, 2.2, 6));
    const pineTierHeights = [4.15, 5.6, 7.0, 8.35, 9.55];

    const buildPineBatch = (batch: typeof pinePositions, castTreeShadows: boolean, useWhitewash: boolean, isFarRing = false) => {
      if (batch.length === 0) return;
      const trunkInst = new THREE.InstancedMesh(
        pineTrunkGeo,
        useWhitewash ? whitewashedBarkMat : barkMat,
        batch.length
      );
      trunkInst.castShadow = castTreeShadows;
      trunkInst.receiveShadow = false;

      const limbInst =
        useWhitewash && !isSunset
          ? new THREE.InstancedMesh(pineBranchLimbGeo, barkMat, batch.length * 3)
          : null;
      if (limbInst) {
        limbInst.castShadow = false;
        limbInst.receiveShadow = false;
      }

      const activeTierIndices = isSunset && isFarRing ? [0, 2, 4] : [0, 1, 2, 3, 4];
      const tierInsts = activeTierIndices.map((tierIdx) => {
        const im = new THREE.InstancedMesh(sharedPineTierGeos[tierIdx], pineFoliageMat, batch.length);
        // Never shadow-map alpha-tested foliage cards on heavy twilight map (major GPU win!)
        im.castShadow = !isSunset && castTreeShadows && tierIdx < 3;
        im.receiveShadow = false;
        return { im, tierIdx };
      });

      const tmpC = new THREE.Color();
      for (let i = 0; i < batch.length; i++) {
        const t = batch[i];
        dummy.position.set(t.x, t.y + 4.65 * t.scale, t.z);
        dummy.rotation.set(t.leanX, t.rot, t.leanZ);
        dummy.scale.set(t.scale * t.widthScale, t.scale, t.scale * t.widthScale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        if (limbInst) {
          for (let br = 0; br < 3; br++) {
            const bAng = t.rot + br * 2.18 + i * 0.41;
            const bY = t.y + (4.55 + br * 1.45) * t.scale;
            const bRad = 0.72 * t.scale * t.widthScale;
            dummy.position.set(t.x + Math.cos(bAng) * bRad, bY, t.z + Math.sin(bAng) * bRad);
            dummy.rotation.set(Math.sin(bAng) * 0.92, bAng, -Math.cos(bAng) * 0.92);
            dummy.scale.set(t.scale * 0.9, t.scale * (0.85 + br * 0.08), t.scale * 0.9);
            dummy.updateMatrix();
            limbInst.setMatrixAt(i * 3 + br, dummy.matrix);
          }
        }

        tmpC.setHex(t.tint);
        for (let k = 0; k < tierInsts.length; k++) {
          const { im, tierIdx } = tierInsts[k];
          dummy.position.set(t.x, t.y + pineTierHeights[tierIdx] * t.scale, t.z);
          dummy.rotation.set(t.leanX * 0.7, t.rot + tierIdx * 1.14, t.leanZ * 0.7);
          dummy.scale.set(t.scale * t.widthScale, t.scale, t.scale * t.widthScale);
          dummy.updateMatrix();
          im.setMatrixAt(i, dummy.matrix);
          im.setColorAt(i, tmpC.clone().multiplyScalar(0.76 + tierIdx * 0.085));
        }
      }

      trunkInst.instanceMatrix.needsUpdate = true;
      trunkInst.computeBoundingSphere();
      group.add(trunkInst);

      if (limbInst) {
        limbInst.instanceMatrix.needsUpdate = true;
        limbInst.computeBoundingSphere();
        group.add(limbInst);
      }

      for (const { im } of tierInsts) {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        group.add(im);
      }
    };

    buildPineBatch(pinePositions.filter((p) => p.near), !isSunset, true, false);
    buildPineBatch(pinePositions.filter((p) => !p.near), false, false, true);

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

    buildOakBatch(oakPositions.filter((o) => o.near), !isSunset);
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

    const bunkerGrassCount = isSunset ? 1 : 2;
    for (const b of arena.bunkers) {
      const bx = toWorldX(b.x);
      const bz = toWorldZ(b.y);
      const br = Math.max(b.w, b.h) * WORLD_SCALE * 0.54;
      for (let g = 0; g < bunkerGrassCount; g++) {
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

    const wildGrassCount = isSunset ? 38 : 86;
    const outerGrassSplit = isSunset ? 26 : 58;
    for (let i = 0; i < wildGrassCount; i++) {
      let gx: number;
      let gz: number;
      if (i < outerGrassSplit) {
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

    const fernClusters = isSunset ? 22 : 52;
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
    const shrubCount = isSunset ? 28 : 64;
    for (let i = 0; i < shrubCount; i++) {
      const pos = sampleRingTreePos(i, shrubCount, 3.2, 22.0);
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
    const stoneCount = isSunset ? 26 : 54;
    const stoneOuterSplit = isSunset ? 20 : 42;
    const stoneInst = new THREE.InstancedMesh(stoneGeo, mossyRockMat, stoneCount);
    stoneInst.receiveShadow = true;
    for (let i = 0; i < stoneCount; i++) {
      let rx: number;
      let rz: number;
      let sc: number;
      if (i < stoneOuterSplit) {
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

  // Soft feathered ambient occlusion contact shadow (cool blue-gray on snow, rich dark grounding AO on Akdamar)
  const softContactShadowTex = trackTex(createSoftContactShadowTexture(isSnow));
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: softContactShadowTex,
      color: isAkdamar ? 0x100b07 : 0xffffff,
      transparent: true,
      opacity: isSnow ? 0.56 : isAkdamar ? 0.95 : 0.84,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const akdamarBaseRimMat = isAkdamar
    ? trackMat(
        new THREE.MeshBasicMaterial({
          map: softContactShadowTex,
          color: 0x050302,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      )
    : null;

  // Dedicated high-detail procedural PBR materials for realistic Akdamar 3D paintball cover
  let akInflatableMat: THREE.MeshPhysicalMaterial | null = null;
  let akInflatableTrimMat: THREE.MeshStandardMaterial | null = null;
  let akAmmoCrateMat: THREE.MeshStandardMaterial | null = null;
  let akTimberBarricadeMat: THREE.MeshStandardMaterial | null = null;
  if (isAkdamar) {
    // 1. Matte-black heavy ripstop PVC inflatable bunker texture with heat-welded seams, dust skirt & realistic paintball splatters
    const invCanvas = document.createElement('canvas');
    invCanvas.width = 512;
    invCanvas.height = 512;
    const iCtx = invCanvas.getContext('2d');
    if (iCtx) {
      const bgGrad = iCtx.createLinearGradient(0, 0, 0, 512);
      bgGrad.addColorStop(0.0, '#2a3038');
      bgGrad.addColorStop(0.28, '#1e232a');
      bgGrad.addColorStop(0.76, '#171b21');
      bgGrad.addColorStop(1.0, '#302b22');
      iCtx.fillStyle = bgGrad;
      iCtx.fillRect(0, 0, 512, 512);

      // Subtle ripstop tarpaulin weave
      iCtx.strokeStyle = 'rgba(255,255,255,0.032)';
      iCtx.lineWidth = 1;
      for (let g = 0; g < 512; g += 8) {
        iCtx.beginPath();
        iCtx.moveTo(g, 0);
        iCtx.lineTo(g, 512);
        iCtx.stroke();
        iCtx.beginPath();
        iCtx.moveTo(0, g);
        iCtx.lineTo(512, g);
        iCtx.stroke();
      }
      // Heat-welded vertical vinyl panel seams & subtle air-pressure crease highlights
      for (const sx of [128, 256, 384]) {
        iCtx.fillStyle = 'rgba(0,0,0,0.42)';
        iCtx.fillRect(sx - 3, 0, 6, 512);
        iCtx.fillStyle = 'rgba(255,255,255,0.07)';
        iCtx.fillRect(sx + 3, 0, 2, 512);
      }
      // Subtle sunlit dry Akdamar dust along the lower rubber skirt
      const dustGrad = iCtx.createLinearGradient(0, 415, 0, 512);
      dustGrad.addColorStop(0, 'rgba(138, 124, 92, 0)');
      dustGrad.addColorStop(1, 'rgba(138, 124, 92, 0.44)');
      iCtx.fillStyle = dustGrad;
      iCtx.fillRect(0, 415, 512, 97);

      // Authentic battle-worn dried neon paintball splatters & gravity drips
      const splats: Array<[number, number, number, string]> = [
        [118, 196, 26, 'rgba(218, 252, 42, 0.88)'],
        [152, 238, 18, 'rgba(56, 189, 248, 0.84)'],
        [278, 178, 28, 'rgba(236, 72, 153, 0.84)'],
        [312, 232, 16, 'rgba(218, 252, 42, 0.82)'],
        [406, 206, 22, 'rgba(250, 204, 21, 0.82)'],
        [204, 292, 15, 'rgba(236, 72, 153, 0.78)'],
      ];
      for (const [cx, cy, rad, col] of splats) {
        iCtx.fillStyle = col;
        iCtx.beginPath();
        iCtx.arc(cx, cy, rad * 0.72, 0, Math.PI * 2);
        iCtx.fill();
        for (let k = 0; k < 14; k++) {
          const ang = (k / 14) * Math.PI * 2 + (cx * 0.03);
          const dist = rad * (0.65 + ((k * 7) % 5) * 0.24);
          const dr = 2 + ((k * 3) % 5);
          iCtx.beginPath();
          iCtx.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, dr, 0, Math.PI * 2);
          iCtx.fill();
        }
        // Thin gravity paint drip running downward
        iCtx.fillRect(cx - 2, cy + rad * 0.5, 4, rad * 2.1);
        iCtx.fillRect(cx + rad * 0.3, cy + rad * 0.4, 2.5, rad * 1.4);
      }
    }
    const invTex = trackTex(new THREE.CanvasTexture(invCanvas));
    invTex.colorSpace = THREE.SRGBColorSpace;
    invTex.anisotropy = anisotropy;
    invTex.needsUpdate = true;

    akInflatableMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: invTex,
        bumpMap: vinylBump,
        bumpScale: 0.022,
        roughness: 0.44,
        metalness: 0.04,
        clearcoat: 0.26,
        clearcoatRoughness: 0.46,
        envMapIntensity: 0.95,
      })
    );
    akInflatableTrimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1a1d22,
        bumpMap: rockBump,
        bumpScale: 0.015,
        roughness: 0.82,
        metalness: 0.14,
      })
    );

    // 2. Olive-drab weathered military wooden ammo crate texture with wood grain & stenciled markings
    const amCanvas = document.createElement('canvas');
    amCanvas.width = 512;
    amCanvas.height = 512;
    const aCtx = amCanvas.getContext('2d');
    if (aCtx) {
      aCtx.fillStyle = '#475238';
      aCtx.fillRect(0, 0, 512, 512);
      // 4 weathered horizontal olive-drab timber planks
      for (let p = 0; p < 4; p++) {
        const py = p * 128;
        aCtx.fillStyle = p % 2 === 0 ? '#4d583d' : '#414c33';
        aCtx.fillRect(0, py, 512, 126);
        for (let g = 0; g < 24; g++) {
          aCtx.fillStyle = g % 2 === 0 ? 'rgba(20, 26, 14, 0.14)' : 'rgba(130, 142, 106, 0.1)';
          aCtx.fillRect(0, py + (g * 5.2), 512, 2);
        }
        aCtx.fillStyle = 'rgba(16, 20, 12, 0.72)';
        aCtx.fillRect(0, py + 124, 512, 4);
      }
      // Worn edges & sunlit dirt scuffs
      aCtx.strokeStyle = 'rgba(155, 145, 112, 0.28)';
      aCtx.lineWidth = 10;
      aCtx.strokeRect(6, 6, 500, 500);
      // Stenciled military markings
      aCtx.fillStyle = 'rgba(226, 218, 178, 0.72)';
      aCtx.font = 'bold 34px monospace';
      aCtx.fillText('PB-68 CAL', 54, 102);
      aCtx.font = 'bold 26px monospace';
      aCtx.fillText('AKDAMAR · 04', 54, 348);
      aCtx.fillRect(54, 362, 210, 5);
      // Subtle yellow/green dried paint smudge
      aCtx.fillStyle = 'rgba(190, 232, 48, 0.58)';
      aCtx.beginPath();
      aCtx.arc(392, 210, 14, 0, Math.PI * 2);
      aCtx.fill();
    }
    const amTex = trackTex(new THREE.CanvasTexture(amCanvas));
    amTex.colorSpace = THREE.SRGBColorSpace;
    amTex.anisotropy = anisotropy;
    amTex.needsUpdate = true;

    akAmmoCrateMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: amTex,
        bumpMap: barkBump,
        bumpScale: 0.038,
        roughness: 0.86,
        metalness: 0.06,
      })
    );

    akTimberBarricadeMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: crateTex,
        color: 0xbcae92,
        bumpMap: barkBump,
        bumpScale: 0.052,
        roughness: 0.92,
        metalness: 0.04,
      })
    );
  }
  const contactDiscGeo = trackGeo(new THREE.PlaneGeometry(1.44, 1.44));
  contactDiscGeo.rotateX(-Math.PI * 0.5);
  const contactRectGeo = trackGeo(new THREE.PlaneGeometry(1.42, 1.42));
  contactRectGeo.rotateX(-Math.PI * 0.5);

  // Wet/Icy Frost Side PBR Maps for Uludağ winter cover materials
  const icyFrostMaps = isSnow ? createIcyFrostSideMaps(anisotropy) : null;
  if (icyFrostMaps) {
    trackTex(icyFrostMaps.bumpMap);
    trackTex(icyFrostMaps.roughnessMap);
  }

  // Realistic forged iron, burlap sandbag, weathered timber, glass, glacial ice & soft light Uludağ winter materials
  const forgedSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isSnow ? 0x90a1b2 : 0x262d36,
      bumpMap: icyFrostMaps ? icyFrostMaps.bumpMap : rockBump,
      bumpScale: 0.016,
      roughnessMap: icyFrostMaps ? icyFrostMaps.roughnessMap : null,
      roughness: isSnow ? 0.6 : 0.44,
      metalness: isSnow ? 0.38 : 0.82,
      envMapIntensity: isSnow ? 0.85 : 1.25,
    })
  );
  const sandbagMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isSnow ? 0xc2b6a2 : 0x8a795d,
      bumpMap: vinylBump,
      bumpScale: 0.03,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  const darkTimberTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isSnow ? 0xac957d : 0x3b2d20,
      map: barkTex,
      bumpMap: barkBump,
      bumpScale: 0.032,
      roughnessMap: icyFrostMaps ? icyFrostMaps.roughnessMap : null,
      roughness: isSnow ? 0.88 : 0.86,
      metalness: 0.03,
    })
  );
  const cabinWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: isSnow ? crateTex : logWallTex,
      color: isSnow ? 0xe4d9ca : 0xffffff,
      bumpMap: barkBump,
      bumpScale: 0.034,
      roughnessMap: icyFrostMaps ? icyFrostMaps.roughnessMap : null,
      roughness: isSnow ? 0.86 : 0.86,
      metalness: 0.03,
    })
  );
  const cabinFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: crateTex,
      color: isSnow ? 0xb8a38c : 0x6f5741,
      bumpMap: barkBump,
      bumpScale: 0.022,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const alpineGraniteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: mossyRockTex,
      color: isSnow ? 0xc2cdd8 : 0xffffff,
      bumpMap: rockBump,
      bumpScale: 0.056,
      roughnessMap: icyFrostMaps ? icyFrostMaps.roughnessMap : null,
      roughness: isSnow ? 0.86 : 0.9,
      metalness: 0.05,
      envMapIntensity: isSnow ? 0.82 : 0.85,
    })
  );
  // High-FPS glossy semi-transparent glacial ice material (zero extra transmission render pass!)
  const glacialIceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbeeff,
      emissive: 0x2b6ea3,
      emissiveIntensity: 0.22,
      bumpMap: icyFrostMaps ? icyFrostMaps.bumpMap : rockBump,
      bumpScale: 0.032,
      roughnessMap: icyFrostMaps ? icyFrostMaps.roughnessMap : null,
      roughness: 0.16,
      metalness: 0.18,
      transparent: true,
      opacity: 0.78,
      envMapIntensity: 1.48,
    })
  );

  // Akdamar Island dedicated Anatolian red-brown cut tuff stone (with vibrant paintball splatters), relief frieze & spring materials
  const akdamarTuffMaps = isAkdamar ? createAkdamarTuffStoneTexture(anisotropy, true) : null;
  if (akdamarTuffMaps) {
    trackTex(akdamarTuffMaps.map);
    trackTex(akdamarTuffMaps.bumpMap);
  }
  const akdamarSplatDecalTex = isAkdamar ? trackTex(createAkdamarPaintSplatDecalTexture(anisotropy)) : null;
  const akdamarSplatPalette = [0x06b6d4, 0xfacc15, 0xf43f5e, 0x84cc16, 0xfb923c, 0x3b82f6, 0xd946ef];
  const akdamarSplatMats = isAkdamar
    ? akdamarSplatPalette.map((hex) =>
        trackMat(
          new THREE.MeshStandardMaterial({
            map: akdamarSplatDecalTex,
            color: hex,
            emissive: hex,
            emissiveIntensity: 0.14,
            roughness: 0.28,
            metalness: 0.04,
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
          })
        )
      )
    : [];
  const akdamarSplatPlaneGeo = isAkdamar ? trackGeo(new THREE.PlaneGeometry(1, 1)) : null;
  const addAkdamarCoverPaintSplatters = (
    targetGroup: THREE.Group,
    wallW: number,
    wallH: number,
    wallD: number,
    seedIdx: number
  ) => {
    if (!akdamarSplatPlaneGeo || akdamarSplatMats.length === 0) return;
    const alongX = wallW >= wallD;
    const longSpan = alongX ? wallW : wallD;
    const halfThick = (alongX ? wallD : wallW) * 0.5 + 0.012;
    const splatCount = Math.max(3, Math.min(6, Math.round(longSpan * 1.4)));
    for (let si = 0; si < splatCount; si++) {
      const h1 = Math.sin((seedIdx * 17.3 + si * 31.7) * 1.37) * 43758.5453;
      const r1 = h1 - Math.floor(h1);
      const h2 = Math.sin((seedIdx * 29.1 + si * 19.3) * 2.13) * 24634.6345;
      const r2 = h2 - Math.floor(h2);
      const h3 = Math.sin((seedIdx * 11.9 + si * 43.1) * 1.71) * 15973.3467;
      const r3 = h3 - Math.floor(h3);

      const sideSign = si % 2 === 0 ? 1 : -1;
      const uPos = (r1 - 0.5) * Math.max(0.25, longSpan * 0.72);
      const maxSz = Math.min(0.68, wallH * 0.62);
      const sz = Math.min(maxSz, 0.28 + r3 * 0.34);
      const minV = 0.16 + sz * 0.42;
      const maxV = Math.max(minV + 0.04, wallH - sz * 0.42);
      const vPos = minV + r2 * (maxV - minV);
      const mat = akdamarSplatMats[(seedIdx * 3 + si * 2) % akdamarSplatMats.length];

      const splat = new THREE.Mesh(akdamarSplatPlaneGeo, mat);
      splat.scale.set(sz, sz, 1);
      if (alongX) {
        splat.position.set(uPos, vPos, sideSign * halfThick);
        splat.rotation.y = sideSign > 0 ? 0 : Math.PI;
      } else {
        splat.position.set(sideSign * halfThick, vPos, uPos);
        splat.rotation.y = sideSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      }
      splat.rotation.z = (r3 - 0.5) * 0.75;
      targetGroup.add(splat);
    }
  };
  const akdamarCleanTuffMaps = isAkdamar ? createAkdamarTuffStoneTexture(anisotropy, false) : null;
  if (akdamarCleanTuffMaps) {
    trackTex(akdamarCleanTuffMaps.map);
    trackTex(akdamarCleanTuffMaps.bumpMap);
  }
  const akdamarChurchStoneMat = isAkdamar
    ? trackMat(
        new THREE.MeshStandardMaterial({
          map: akdamarCleanTuffMaps!.map,
          bumpMap: akdamarCleanTuffMaps!.bumpMap,
          bumpScale: 0.07,
          color: 0xf4e4d6,
          roughness: 0.85,
          metalness: 0.03,
          envMapIntensity: 0.78,
        })
      )
    : concreteMat;
  const akdamarStoneMat = isAkdamar
    ? trackMat(
        new THREE.MeshStandardMaterial({
          map: akdamarTuffMaps!.map,
          bumpMap: akdamarTuffMaps!.bumpMap,
          bumpScale: 0.065,
          color: 0xf4e4d6,
          roughness: 0.86,
          metalness: 0.03,
          envMapIntensity: 0.75,
        })
      )
    : concreteMat;
  const akdamarFriezeMat = isAkdamar
    ? trackMat(
        new THREE.MeshStandardMaterial({
          map: akdamarCleanTuffMaps!.map,
          bumpMap: akdamarCleanTuffMaps!.bumpMap,
          bumpScale: 0.048,
          color: 0xe6c8a4,
          roughness: 0.82,
          metalness: 0.04,
        })
      )
    : concreteMat;
  const akdamarDomeMat = isAkdamar
    ? trackMat(
        new THREE.MeshStandardMaterial({
          map: akdamarCleanTuffMaps!.map,
          bumpMap: akdamarCleanTuffMaps!.bumpMap,
          bumpScale: 0.058,
          color: 0xc47d58,
          roughness: 0.84,
          metalness: 0.05,
        })
      )
    : concreteMat;
  const akdamarRecessMat = isAkdamar
    ? trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x261a14,
          roughness: 0.96,
          metalness: 0.02,
        })
      )
    : concreteMat;
  const akdamarOakDoorMat = isAkdamar
    ? trackMat(
        new THREE.MeshStandardMaterial({
          map: barkTex,
          bumpMap: barkBump,
          bumpScale: 0.04,
          color: 0x4b2f1e,
          roughness: 0.9,
          metalness: 0.06,
        })
      )
    : barkMat;
  const akdamarAlmondClusterTex = isAkdamar ? trackTex(createAlmondBlossomClusterTexture(anisotropy)) : null;
  const akdamarBlossomMats = isAkdamar
    ? [0xffffff, 0xffeef4, 0xfde2ec].map((hex) =>
        trackMat(
          new THREE.MeshStandardMaterial({
            map: akdamarAlmondClusterTex,
            color: hex,
            alphaTest: 0.32,
            side: THREE.DoubleSide,
            roughness: 0.82,
            metalness: 0.0,
          })
        )
      )
    : [];

  // Akdamar Island almond trees & landscape come 100% unaltered from the 360° photo skybox.
  // Ski-Resort Orange-Black Safety Netting & Equipment Materials (Uludağ)
  const skiSafetyNetTex = isSnow ? trackTex(createSkiSafetyNetTexture(anisotropy)) : null;
  const skiSafetyNetMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: skiSafetyNetTex,
      color: 0xffffff,
      alphaTest: 0.32,
      side: THREE.DoubleSide,
      roughness: 0.64,
      metalness: 0.06,
    })
  );
  const snowplowBarrierTex = isSnow ? trackTex(createSnowplowHazardBarrierTexture(anisotropy)) : null;
  const snowplowBarrierMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: snowplowBarrierTex,
      bumpMap: icyFrostMaps ? icyFrostMaps.bumpMap : rockBump,
      bumpScale: 0.018,
      roughnessMap: icyFrostMaps ? icyFrostMaps.roughnessMap : null,
      roughness: 0.72,
      metalness: 0.18,
      envMapIntensity: 0.85,
    })
  );
  const skiCrateTex = isSnow ? trackTex(createSkiCrateTexture(anisotropy)) : null;
  const skiCrateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: skiCrateTex ?? crateTex,
      bumpMap: barkBump,
      bumpScale: 0.032,
      roughnessMap: icyFrostMaps ? icyFrostMaps.roughnessMap : null,
      roughness: isSnow ? 0.86 : 0.86,
      metalness: 0.03,
    })
  );
  const frostedFuelRedTex = isSnow ? trackTex(createFrostedFuelDrumTexture(anisotropy, 'red')) : null;
  const frostedFuelYellowTex = isSnow
    ? trackTex(createFrostedFuelDrumTexture(anisotropy, 'yellow'))
    : null;
  const frostedFuelBlueTex = isSnow
    ? trackTex(createFrostedFuelDrumTexture(anisotropy, 'blue'))
    : null;
  const frostedFuelMats = [
    trackMat(
      new THREE.MeshStandardMaterial({
        map: frostedFuelRedTex ?? barrelRustTex,
        bumpMap: icyFrostMaps ? icyFrostMaps.bumpMap : rockBump,
        bumpScale: 0.02,
        roughnessMap: icyFrostMaps ? icyFrostMaps.roughnessMap : null,
        roughness: 0.7,
        metalness: 0.24,
        envMapIntensity: 0.88,
      })
    ),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: frostedFuelYellowTex ?? barrelRustTex,
        bumpMap: icyFrostMaps ? icyFrostMaps.bumpMap : rockBump,
        bumpScale: 0.02,
        roughnessMap: icyFrostMaps ? icyFrostMaps.roughnessMap : null,
        roughness: 0.7,
        metalness: 0.22,
        envMapIntensity: 0.88,
      })
    ),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: frostedFuelBlueTex ?? barrelBlueTex,
        bumpMap: icyFrostMaps ? icyFrostMaps.bumpMap : rockBump,
        bumpScale: 0.02,
        roughnessMap: icyFrostMaps ? icyFrostMaps.roughnessMap : null,
        roughness: 0.7,
        metalness: 0.24,
        envMapIntensity: 0.88,
      })
    ),
  ];
  const frostedBarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: barkTex,
      color: isSnow ? 0xe8eff6 : 0xffffff,
      bumpMap: barkBump,
      bumpScale: 0.048,
      roughnessMap: icyFrostMaps ? icyFrostMaps.roughnessMap : null,
      roughness: isSnow ? 0.88 : 0.94,
      metalness: 0.03,
    })
  );
  const skiPoleCapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd98c64,
      roughness: 0.48,
      metalness: 0.08,
    })
  );
  const alpineSkiMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6eaad0,
      roughness: 0.34,
      metalness: 0.14,
      envMapIntensity: 0.9,
    })
  );
  const brokenGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.08,
      metalness: 0.15,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const warmLanternMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.65,
      roughness: 0.2,
      metalness: 0.05,
    })
  );
  const icicleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdcf4ff,
      roughness: 0.1,
      metalness: 0.12,
      transparent: true,
      opacity: 0.78,
      envMapIntensity: 1.35,
    })
  );
  const unitSandbagGeo = trackGeo(new THREE.CapsuleGeometry(0.145, 0.34, 5, 10));
  unitSandbagGeo.rotateZ(Math.PI * 0.5);
  unitSandbagGeo.scale(1.0, 0.62, 0.88);
  const unitSnowBermGeo = trackGeo(createOrganicGraniteGeo(0.55, 1, 11.7));
  const unitIcicleGeo = trackGeo(new THREE.ConeGeometry(0.024, 0.24, 4));
  unitIcicleGeo.rotateX(Math.PI);

  // Helper: sculpt organic wind-drifted snow tepecikleri tucked around the base of any winter cover so nothing floats!
  const addSnowBaseDrift = (
    target: THREE.Group,
    w: number,
    d: number,
    isRound: boolean,
    seed: number,
    skipNegX = false
  ) => {
    if (!isSnow) return;
    const moundCount = isRound ? 4 : 5;
    const mInst = new THREE.InstancedMesh(unitSnowBermGeo, snowCapMat, moundCount);
    mInst.receiveShadow = true;
    mInst.castShadow = false;
    const dummy = new THREE.Object3D();
    let placed = 0;
    for (let m = 0; m < moundCount; m++) {
      const ang = (m / moundCount) * Math.PI * 2 + seed * 0.63;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      let mx: number;
      let mz: number;
      if (isRound) {
        const rad = w * 0.44;
        mx = cosA * rad;
        mz = sinA * rad;
      } else {
        mx = cosA * (w * 0.46);
        mz = sinA * (d * 0.46);
      }
      if (skipNegX && mx < -w * 0.25 && Math.abs(mz) < d * 0.36) {
        // Keep enterable cabin doorway threshold unobstructed
        mx = w * 0.44;
        mz = (m % 2 === 0 ? 1 : -1) * d * 0.38;
      }
      const sx = (isRound ? w * 0.44 : Math.max(0.45, Math.min(1.15, w * 0.34))) * (0.82 + ((m * 7) % 5) * 0.08);
      const sz = (isRound ? d * 0.44 : Math.max(0.42, Math.min(1.05, d * 0.42))) * (0.82 + ((m * 5) % 4) * 0.09);
      const sy = 0.2 + ((m * 3) % 4) * 0.055;
      dummy.position.set(mx, sy * 0.16 - 0.02, mz);
      dummy.rotation.set(0, ang + 0.4, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      mInst.setMatrixAt(placed++, dummy.matrix);
    }
    mInst.instanceMatrix.needsUpdate = true;
    target.add(mInst);
  };

  const logMaterials: THREE.Material[] = [
    isSnow ? frostedBarkMat : barkMat,
    logEndMat,
    logEndMat,
  ];

  let bunkerIdx = 0;
  for (const b of arena.bunkers) {
    bunkerIdx++;
    // Invisible Colliders: participate 100% in physics collision & receive live paint decals without obscuring the photo!
    if (b.invisible) continue;
    const wx = toWorldX(b.x);
    const wz = toWorldZ(b.y);
    const bw = b.w * WORLD_SCALE;
    const bd = b.h * WORLD_SCALE;
    const bh = getBunker3DHeight(b);
    const rotY = -(b.rotation ?? 0);

    const bGroup = new THREE.Group();
    bGroup.position.set(wx, 0, wz);
    bGroup.rotation.y = rotY;

    // Soft feathered ground contact shadow patch (cool alpine blue-gray on Uludağ snow)
    const isRoundBase =
      b.kind === 'rock' ||
      b.kind === 'barrel' ||
      b.kind === 'circle' ||
      b.kind === 'dorito' ||
      b.kind === 'tree' ||
      b.kind === 'spool';
    const aoPatch = new THREE.Mesh(isRoundBase ? contactDiscGeo : contactRectGeo, contactShadowMat);
    aoPatch.position.y = 0.01;
    aoPatch.scale.set(
      bw * (isSnow ? 1.08 : isAkdamar ? 1.2 : 0.94),
      1,
      bd * (isSnow ? 1.08 : isAkdamar ? 1.22 : 0.94)
    );
    bGroup.add(aoPatch);

    if (isAkdamar && akdamarBaseRimMat) {
      // Deep inner masonry-to-ground contact shadow anchoring every cover solidly onto the real stone terrace photo
      const baseRim = new THREE.Mesh(isRoundBase ? contactDiscGeo : contactRectGeo, akdamarBaseRimMat);
      baseRim.position.y = 0.013;
      baseRim.scale.set(bw * 1.02, 1, bd * 1.02);
      bGroup.add(baseRim);
    }

    if (b.kind === 'church') {
      // =========================================================================
      // AKDAMAR KİLİSESİ (SURP HAÇ) — CENTERPIECE SOLID NON-ENTERABLE 3D MONUMENT
      // Authentic Anatolian cut red-brown tuff stone cruciform cathedral with:
      //  - Stepped stone terrace plinth (flush on courtyard stones, zero floating!)
      //  - 4 gabled cruciform arms, carved ochre relief frieze bands & vertical V-niches
      //  - Sealed western Jamatun stone vestibule with recessed arched oak portal
      //  - Tall 16-sided polygonal drum (kasnak) with blind arcading & narrow arched slit windows
      //  - Steep 16-faceted ribbed conical stone dome (konik kubbe / külah) & wrought-iron cross finial
      // =========================================================================
      const stoneParts: THREE.BufferGeometry[] = [];
      const friezeParts: THREE.BufferGeometry[] = [];
      const roofParts: THREE.BufferGeometry[] = [];
      const recessParts: THREE.BufferGeometry[] = [];

      const plinthH = 0.56;
      const bodyH = 4.65;
      const drumBaseY = plinthH + bodyH;
      const drumH = 3.15;
      const domeBaseY = drumBaseY + drumH;
      const domeH = 3.35;

      // 1. Two-tier stepped stone terrace foundation matching exact hitbox footprint (bw x bd)
      friezeParts.push(
        bakeTransform(new THREE.BoxGeometry(bw * 1.0, 0.28, bd * 1.0), [0, 0.14, 0]),
        bakeTransform(new THREE.BoxGeometry(bw * 0.94, 0.28, bd * 0.94), [0, 0.42, 0])
      );

      // 2. Central cruciform stone core + 4 projecting cross-arms (East/West & North/South)
      const coreW = bw * 0.58;
      const coreD = bd * 0.66;
      const armSpanX = bw * 0.86;
      const armWidthZ = bd * 0.44;
      const armSpanZ = bd * 0.88;
      const armWidthX = bw * 0.42;

      stoneParts.push(
        bakeTransform(new THREE.BoxGeometry(coreW, bodyH, coreD), [0, plinthH + bodyH * 0.5, 0]),
        bakeTransform(new THREE.BoxGeometry(armSpanX, bodyH * 0.94, armWidthZ), [0, plinthH + bodyH * 0.47, 0]),
        bakeTransform(new THREE.BoxGeometry(armWidthX, bodyH * 0.94, armSpanZ), [0, plinthH + bodyH * 0.47, 0])
      );

      // Western Jamatun / stone entrance narthex vestibule (solid, sealed arched oak door!)
      const porchW = bw * 0.16;
      const porchD = bd * 0.54;
      const porchH = 3.1;
      const porchX = -bw * 0.41;
      stoneParts.push(
        bakeTransform(new THREE.BoxGeometry(porchW, porchH, porchD), [porchX, plinthH + porchH * 0.5, 0])
      );
      roofParts.push(
        bakeTransform(
          new THREE.BoxGeometry(porchW + 0.34, 0.16, porchD + 0.3),
          [porchX - 0.04, plinthH + porchH + 0.08, 0],
          [0, 0, 0.14]
        )
      );
      // Recessed stone entrance arch & heavy sealed studded oak double-door
      recessParts.push(
        bakeTransform(new THREE.BoxGeometry(0.18, 2.05, 1.32), [porchX - porchW * 0.48, plinthH + 1.02, 0])
      );
      friezeParts.push(
        bakeTransform(new THREE.BoxGeometry(0.24, 0.22, 1.62), [porchX - porchW * 0.49, plinthH + 2.12, 0]),
        bakeTransform(new THREE.BoxGeometry(0.22, 2.15, 0.18), [porchX - porchW * 0.49, plinthH + 1.08, -0.74]),
        bakeTransform(new THREE.BoxGeometry(0.22, 2.15, 0.18), [porchX - porchW * 0.49, plinthH + 1.08, 0.74])
      );
      const sealedDoor = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.14, 1.92, 1.16)),
        akdamarOakDoorMat
      );
      sealedDoor.position.set(porchX - porchW * 0.51, plinthH + 0.96, 0);
      sealedDoor.castShadow = true;
      sealedDoor.receiveShadow = true;
      bGroup.add(sealedDoor);

      // 3. Signature Akdamar Carved Relief Frieze Bands & Molded Stone Cornices wrapping the nave & arms
      for (const fy of [plinthH + 1.9, plinthH + 3.45, plinthH + bodyH * 0.93]) {
        friezeParts.push(
          bakeTransform(new THREE.BoxGeometry(armSpanX + 0.14, 0.2, armWidthZ + 0.14), [0, fy, 0]),
          bakeTransform(new THREE.BoxGeometry(armWidthX + 0.14, 0.2, armSpanZ + 0.14), [0, fy, 0]),
          bakeTransform(new THREE.BoxGeometry(coreW + 0.14, 0.18, coreD + 0.14), [0, fy + 0.08, 0])
        );
      }

      // 4. Vertical Recessed Triangular Wall Niches & Narrow Arched Slit Windows on all 4 facades
      for (const sx of [-1, 1]) {
        // East & West gable facade narrow arched windows + vertical pilaster ribs
        recessParts.push(
          bakeTransform(new THREE.BoxGeometry(0.16, 1.15, 0.34), [sx * (armSpanX * 0.5 + 0.02), plinthH + 2.75, 0])
        );
        for (const nz of [-armWidthZ * 0.34, armWidthZ * 0.34]) {
          recessParts.push(
            bakeTransform(
              new THREE.BoxGeometry(0.22, bodyH * 0.76, 0.22),
              [sx * (armSpanX * 0.5 - 0.02), plinthH + bodyH * 0.44, nz],
              [0, Math.PI * 0.25, 0]
            )
          );
        }
      }
      for (const sz of [-1, 1]) {
        // North & South gable facade windows + twin recessed triangular V-niches
        recessParts.push(
          bakeTransform(new THREE.BoxGeometry(0.34, 1.15, 0.16), [0, plinthH + 2.75, sz * (armSpanZ * 0.5 + 0.02)])
        );
        for (const nx of [-armWidthX * 0.34, armWidthX * 0.34]) {
          recessParts.push(
            bakeTransform(
              new THREE.BoxGeometry(0.22, bodyH * 0.76, 0.22),
              [nx, plinthH + bodyH * 0.44, sz * (armSpanZ * 0.5 - 0.02)],
              [0, Math.PI * 0.25, 0]
            )
          );
        }
      }

      // 5. Pitched Stone Gable Roofs on all 4 Cruciform Arms + Core Crossing Roof
      const gableRise = 1.15;
      const eaveY = plinthH + bodyH * 0.94;
      // East/West arm pitched roof slopes
      const ewRun = armWidthZ * 0.5 + 0.22;
      const ewLen = Math.hypot(gableRise, ewRun);
      const ewAng = Math.atan2(gableRise, ewRun);
      roofParts.push(
        bakeTransform(
          new THREE.BoxGeometry(armSpanX + 0.38, 0.18, ewLen),
          [0, eaveY + gableRise * 0.5, -ewRun * 0.5],
          [-ewAng, 0, 0]
        ),
        bakeTransform(
          new THREE.BoxGeometry(armSpanX + 0.38, 0.18, ewLen),
          [0, eaveY + gableRise * 0.5, ewRun * 0.5],
          [ewAng, 0, 0]
        )
      );
      // North/South arm pitched roof slopes
      const nsRun = armWidthX * 0.5 + 0.22;
      const nsLen = Math.hypot(gableRise, nsRun);
      const nsAng = Math.atan2(gableRise, nsRun);
      roofParts.push(
        bakeTransform(
          new THREE.BoxGeometry(nsLen, 0.18, armSpanZ + 0.38),
          [-nsRun * 0.5, eaveY + gableRise * 0.5, 0],
          [0, 0, nsAng]
        ),
        bakeTransform(
          new THREE.BoxGeometry(nsLen, 0.18, armSpanZ + 0.38),
          [nsRun * 0.5, eaveY + gableRise * 0.5, 0],
          [0, 0, -nsAng]
        )
      );
      // Triangular stone gable pediments closing the 4 cross-arm eaves
      const createPedimentGeo = (halfBase: number, height: number, depth: number) => {
        const s = new THREE.Shape();
        s.moveTo(-halfBase, 0);
        s.lineTo(halfBase, 0);
        s.lineTo(0, height);
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
        g.translate(0, 0, -depth * 0.5);
        return g;
      };
      const ewPedA = createPedimentGeo(armWidthZ * 0.5, gableRise, 0.3);
      ewPedA.rotateY(Math.PI * 0.5);
      stoneParts.push(
        bakeTransform(ewPedA.clone(), [-armSpanX * 0.5 + 0.14, eaveY - 0.02, 0]),
        bakeTransform(ewPedA, [armSpanX * 0.5 - 0.14, eaveY - 0.02, 0])
      );
      const nsPedA = createPedimentGeo(armWidthX * 0.5, gableRise, 0.3);
      stoneParts.push(
        bakeTransform(nsPedA.clone(), [0, eaveY - 0.02, -armSpanZ * 0.5 + 0.14]),
        bakeTransform(nsPedA, [0, eaveY - 0.02, armSpanZ * 0.5 - 0.14])
      );
      // Flat sloped roof cap over central core corners
      roofParts.push(
        bakeTransform(new THREE.BoxGeometry(coreW + 0.25, 0.24, coreD + 0.25), [0, plinthH + bodyH + 0.04, 0])
      );

      // 6. Tall 16-Sided Polygonal Drum (Kasnak) with Stone Cornice, Pilaster Ribs & 8 Arched Drum Windows
      const drumR = Math.min(bw, bd) * 0.295;
      stoneParts.push(
        bakeTransform(new THREE.CylinderGeometry(drumR, drumR * 1.03, drumH, 16), [0, drumBaseY + drumH * 0.5, 0])
      );
      friezeParts.push(
        bakeTransform(new THREE.CylinderGeometry(drumR * 1.08, drumR * 1.05, 0.26, 16), [0, drumBaseY + 0.14, 0]),
        bakeTransform(new THREE.CylinderGeometry(drumR * 1.1, drumR * 1.04, 0.28, 16), [0, domeBaseY - 0.12, 0])
      );
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        const wx = Math.cos(ang) * (drumR + 0.01);
        const wz = Math.sin(ang) * (drumR + 0.01);
        recessParts.push(
          bakeTransform(
            new THREE.BoxGeometry(0.14, 1.08, 0.28),
            [wx, drumBaseY + drumH * 0.52, wz],
            [0, -ang, 0]
          )
        );
        // Sculpted stone colonnette pilasters between drum windows
        const pAng = ang + Math.PI / 8;
        friezeParts.push(
          bakeTransform(
            new THREE.CylinderGeometry(0.06, 0.065, drumH - 0.4, 6),
            [Math.cos(pAng) * (drumR + 0.03), drumBaseY + drumH * 0.5, Math.sin(pAng) * (drumR + 0.03)]
          )
        );
      }

      // 7. Iconic Steep 16-Faceted Conical Stone Dome (Konik Kubbe / Külah) with Radial Stone Roof Ribs
      const coneR = drumR * 1.15;
      roofParts.push(
        bakeTransform(new THREE.ConeGeometry(coneR, domeH, 16), [0, domeBaseY + domeH * 0.5, 0])
      );
      const ribLen = Math.hypot(coneR, domeH);
      const ribTilt = Math.atan2(coneR, domeH);
      for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * Math.PI * 2;
        const rMidX = Math.cos(ang) * (coneR * 0.51);
        const rMidZ = Math.sin(ang) * (coneR * 0.51);
        friezeParts.push(
          bakeTransform(
            new THREE.BoxGeometry(0.065, ribLen, 0.065),
            [rMidX, domeBaseY + domeH * 0.5, rMidZ],
            [0, -ang, ribTilt]
          )
        );
      }

      // 8. Carved Stone Apex Finial & Traditional Forged-Iron Cross at Summit (y ~ 12.2m)
      const peakY = domeBaseY + domeH;
      friezeParts.push(
        bakeTransform(new THREE.SphereGeometry(0.18, 10, 8), [0, peakY + 0.06, 0])
      );
      const crossParts: THREE.BufferGeometry[] = [
        bakeTransform(new THREE.CylinderGeometry(0.035, 0.045, 1.02, 8), [0, peakY + 0.62, 0]),
        bakeTransform(new THREE.BoxGeometry(0.56, 0.065, 0.065), [0, peakY + 0.84, 0]),
        bakeTransform(new THREE.BoxGeometry(0.065, 0.065, 0.56), [0, peakY + 0.84, 0]),
      ];

      // Assemble merged draw-call-optimized church submeshes (only 5 draw calls for the entire cathedral!)
      const churchStoneMesh = new THREE.Mesh(trackGeo(mergePartGeos(stoneParts)), akdamarChurchStoneMat);
      churchStoneMesh.castShadow = true;
      churchStoneMesh.receiveShadow = true;
      bGroup.add(churchStoneMesh);

      const churchFriezeMesh = new THREE.Mesh(trackGeo(mergePartGeos(friezeParts)), akdamarFriezeMat);
      churchFriezeMesh.castShadow = true;
      churchFriezeMesh.receiveShadow = true;
      bGroup.add(churchFriezeMesh);

      const churchRoofMesh = new THREE.Mesh(trackGeo(mergePartGeos(roofParts)), akdamarDomeMat);
      churchRoofMesh.castShadow = true;
      churchRoofMesh.receiveShadow = true;
      bGroup.add(churchRoofMesh);

      const churchRecessMesh = new THREE.Mesh(trackGeo(mergePartGeos(recessParts)), akdamarRecessMat);
      bGroup.add(churchRecessMesh);

      const churchCrossMesh = new THREE.Mesh(trackGeo(mergePartGeos(crossParts)), forgedSteelMat);
      churchCrossMesh.castShadow = true;
      bGroup.add(churchCrossMesh);
    } else if (b.kind === 'hut') {
      // =========================================================================
      // REALISTIC ENTERABLE TIMBER CABIN / ALPINE GUARD HOUSE WITH SHOOT-THROUGH WINDOWS
      // Exact 1:1 geometric match to physics.ts:
      //  - Rear Wall (-X): Wide Enterable Doorway (62% width, 2.22m tall) + open hinged plank door leaf
      //  - Front (+X), Left (-Z), Right (+Z) Walls: Large Open Battle Windows (56% width, sill 1.06m .. top 1.92m)
      //  - Hollow walkable timber plank floor, overhead rafters, warm corner lantern & heavy pitched roof!
      // =========================================================================
      const hw = bw * 0.5;
      const hd = bd * 0.5;
      const wallT = Math.min(HUT_WALL_THICKNESS_2D * WORLD_SCALE, Math.min(hw, hd) * 0.35);
      const sillH = HUT_WINDOW_SILL_M;
      const winTopH = HUT_WINDOW_TOP_M;
      const doorTopH = HUT_DOOR_TOP_M;
      const eaveH = HUT_EAVE_HEIGHT_M;
      const roofPeakH = bh;
      const floorH = 0.06;

      const doorHalf = hd * HUT_DOOR_HALF_RATIO;
      const winHalfX = hw * HUT_WINDOW_HALF_RATIO;
      const winHalfZ = hd * HUT_WINDOW_HALF_RATIO;

      // 1. Stone Foundation Plinth + Walkable Interior Wooden Plank Floor
      const plinth = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(bw + 0.08, floorH, bd + 0.08)),
        concreteMat
      );
      plinth.position.set(0, floorH * 0.5, 0);
      plinth.receiveShadow = true;
      bGroup.add(plinth);

      const interiorFloor = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(bw - wallT * 1.4, 0.025, bd - wallT * 1.4)),
        cabinFloorMat
      );
      interiorFloor.position.set(0, floorH + 0.01, 0);
      interiorFloor.receiveShadow = true;
      bGroup.add(interiorFloor);

      // 2. Solid Structural Timber Walls Built Around Exact Doorway & Window Openings
      const wallParts: THREE.BufferGeometry[] = [];
      const addWallBox = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
        const sx = x1 - x0;
        const sy = y1 - y0;
        const sz = z1 - z0;
        if (sx <= 0.01 || sy <= 0.01 || sz <= 0.01) return;
        wallParts.push(
          bakeTransform(new THREE.BoxGeometry(sx, sy, sz), [
            (x0 + x1) * 0.5,
            (y0 + y1) * 0.5,
            (z0 + z1) * 0.5,
          ])
        );
      };

      // Rear Wall (-X): Left & right jamb piers + header above 2.22m doorway (doorway centered in [-doorHalf, +doorHalf])
      addWallBox(-hw, -hw + wallT, floorH, doorTopH, -hd, -doorHalf);
      addWallBox(-hw, -hw + wallT, floorH, doorTopH, doorHalf, hd);
      addWallBox(-hw, -hw + wallT, doorTopH, eaveH, -hd, hd);

      // Front Battle Wall (+X): Lower wall below sill (1.06m), left/right piers around window, header above 1.92m
      addWallBox(hw - wallT, hw, floorH, sillH, -hd, hd);
      addWallBox(hw - wallT, hw, sillH, winTopH, -hd, -winHalfZ);
      addWallBox(hw - wallT, hw, sillH, winTopH, winHalfZ, hd);
      addWallBox(hw - wallT, hw, winTopH, eaveH, -hd, hd);

      // Left / North Side Wall (-Z): Lower wall, piers around window, upper lintel
      addWallBox(-hw + wallT, hw - wallT, floorH, sillH, -hd, -hd + wallT);
      addWallBox(-hw + wallT, -winHalfX, sillH, winTopH, -hd, -hd + wallT);
      addWallBox(winHalfX, hw - wallT, sillH, winTopH, -hd, -hd + wallT);
      addWallBox(-hw + wallT, hw - wallT, winTopH, eaveH, -hd, -hd + wallT);

      // Right / South Side Wall (+Z): Lower wall, piers around window, upper lintel
      addWallBox(-hw + wallT, hw - wallT, floorH, sillH, hd - wallT, hd);
      addWallBox(-hw + wallT, -winHalfX, sillH, winTopH, hd - wallT, hd);
      addWallBox(winHalfX, hw - wallT, sillH, winTopH, hd - wallT, hd);
      addWallBox(-hw + wallT, hw - wallT, winTopH, eaveH, hd - wallT, hd);

      const wallMesh = new THREE.Mesh(trackGeo(mergePartGeos(wallParts)), cabinWallMat);
      wallMesh.castShadow = true;
      wallMesh.receiveShadow = true;
      bGroup.add(wallMesh);

      // 3. Heavy Timber Framing: Corner Posts, Interlocking Log Joints, Window Sills/Frames, Door Frame, Ceiling Rafters & Open Shutters
      const trimParts: THREE.BufferGeometry[] = [];
      const addTrim = (
        sx: number,
        sy: number,
        sz: number,
        px: number,
        py: number,
        pz: number,
        rx = 0,
        ry = 0,
        rz = 0
      ) => {
        trimParts.push(
          bakeTransform(new THREE.BoxGeometry(sx, sy, sz), [px, py, pz], [rx, ry, rz])
        );
      };

      // Corner structural vertical timber columns + notched chalet corner log stubs
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addTrim(0.18, eaveH, 0.18, sx * (hw - 0.04), eaveH * 0.5, sz * (hd - 0.04));
          // Stacked horizontal log corner projections (skipped on 6-hut twilight summit to cut triangle count)
          if (!isSunset) {
            for (let ly = 0.24; ly < eaveH - 0.15; ly += 0.3) {
              addTrim(0.28, 0.11, 0.11, sx * (hw + 0.03), ly, sz * (hd - 0.08));
              addTrim(0.11, 0.11, 0.28, sx * (hw - 0.08), ly + 0.15, sz * (hd + 0.03));
            }
          }
        }
      }

      // Exposed interior ceiling tie-beams & top wall plates (visible when standing inside looking up!)
      addTrim(bw + 0.06, 0.11, 0.12, 0, eaveH - 0.04, -hd + wallT * 0.5);
      addTrim(bw + 0.06, 0.11, 0.12, 0, eaveH - 0.04, hd - wallT * 0.5);
      addTrim(0.12, 0.11, bd + 0.06, -hw + wallT * 0.5, eaveH - 0.04, 0);
      addTrim(0.12, 0.11, bd + 0.06, hw - wallT * 0.5, eaveH - 0.04, 0);
      for (const bx of [-hw * 0.45, 0, hw * 0.45]) {
        addTrim(0.09, 0.11, bd - wallT, bx, eaveH - 0.06, 0);
      }

      // Rear Doorway (-X) Heavy Timber Jambs, Header, Threshold Step & Propped-Open Plank Door Leaf
      addTrim(wallT + 0.06, doorTopH - floorH, 0.09, -hw + wallT * 0.5, (floorH + doorTopH) * 0.5, -doorHalf);
      addTrim(wallT + 0.06, doorTopH - floorH, 0.09, -hw + wallT * 0.5, (floorH + doorTopH) * 0.5, doorHalf);
      addTrim(wallT + 0.08, 0.11, doorHalf * 2 + 0.18, -hw + wallT * 0.5, doorTopH, 0);
      addTrim(0.32, 0.05, doorHalf * 2 + 0.12, -hw - 0.06, 0.025, 0);
      // Swung-open heavy wooden door leaf folded safely outward against outer rear wall (never blocks walking in!)
      const doorLeafW = Math.min(0.88, doorHalf * 1.15);
      addTrim(
        0.06,
        doorTopH - floorH - 0.08,
        doorLeafW,
        -hw - 0.12,
        (floorH + doorTopH) * 0.5,
        -doorHalf - doorLeafW * 0.48,
        0,
        -0.22,
        0
      );

      // Front Window (+X) Chunky Sill Ledge, Side Jambs, Top Lintel & Open Exterior Wooden Shutters
      const winH = winTopH - sillH;
      const winMidY = (sillH + winTopH) * 0.5;
      addTrim(wallT + 0.14, 0.075, winHalfZ * 2 + 0.22, hw - wallT * 0.5 + 0.02, sillH - 0.015, 0);
      addTrim(wallT + 0.1, 0.09, winHalfZ * 2 + 0.2, hw - wallT * 0.5, winTopH + 0.02, 0);
      addTrim(wallT + 0.06, winH, 0.075, hw - wallT * 0.5, winMidY, -winHalfZ);
      addTrim(wallT + 0.06, winH, 0.075, hw - wallT * 0.5, winMidY, winHalfZ);
      // Swung-open rustic shutters flanking front window
      const shutterW = Math.min(0.42, (hd - winHalfZ) * 0.72);
      addTrim(0.045, winH - 0.04, shutterW, hw + 0.04, winMidY, -winHalfZ - shutterW * 0.56);
      addTrim(0.045, winH - 0.04, shutterW, hw + 0.04, winMidY, winHalfZ + shutterW * 0.56);

      // Left (-Z) & Right (+Z) Side Windows: Chunky Sills, Jambs, Lintels & Open Shutters
      for (const sideSign of [-1, 1]) {
        const wzCenter = sideSign * (hd - wallT * 0.5);
        addTrim(winHalfX * 2 + 0.22, 0.075, wallT + 0.14, 0, sillH - 0.015, wzCenter + sideSign * 0.02);
        addTrim(winHalfX * 2 + 0.2, 0.09, wallT + 0.1, 0, winTopH + 0.02, wzCenter);
        addTrim(0.075, winH, wallT + 0.06, -winHalfX, winMidY, wzCenter);
        addTrim(0.075, winH, wallT + 0.06, winHalfX, winMidY, wzCenter);
        const sideShutW = Math.min(0.42, (hw - winHalfX) * 0.72);
        addTrim(sideShutW, winH - 0.04, 0.045, -winHalfX - sideShutW * 0.56, winMidY, sideSign * (hd + 0.04));
        addTrim(sideShutW, winH - 0.04, 0.045, winHalfX + sideShutW * 0.56, winMidY, sideSign * (hd + 0.04));
      }

      const trimMesh = new THREE.Mesh(trackGeo(mergePartGeos(trimParts)), darkTimberTrimMat);
      trimMesh.castShadow = !isSunset;
      trimMesh.receiveShadow = true;
      bGroup.add(trimMesh);

      // 4. Non-Blocking Corner Broken-Glass Shards in Window Upper Corners (tactical realism without blocking sight/shots!)
      if (!isSunset) {
        const shardGeo = trackGeo(new THREE.BufferGeometry());
        shardGeo.setAttribute(
          'position',
          new THREE.Float32BufferAttribute([0, 0, 0, 0.22, 0, 0, 0, -0.2, 0], 3)
        );
        shardGeo.computeVertexNormals();
        for (const sz of [-1, 1]) {
          const frontShard = new THREE.Mesh(shardGeo, brokenGlassMat);
          frontShard.position.set(hw - wallT * 0.5, winTopH - 0.02, sz * (winHalfZ - 0.03));
          frontShard.rotation.y = sz > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
          bGroup.add(frontShard);
        }
      }

      // 5. Interior Warm Cabin Wall Lantern (mounted high on rear-left timber beam for atmospheric depth)
      const lanternHousing = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.075, 0.09, 0.18, 8)),
        forgedSteelMat
      );
      lanternHousing.position.set(-hw + wallT + 0.12, eaveH - 0.24, -doorHalf - 0.16);
      bGroup.add(lanternHousing);
      const lanternBulb = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.11, 8)),
        warmLanternMat
      );
      lanternBulb.position.set(-hw + wallT + 0.12, eaveH - 0.24, -doorHalf - 0.16);
      bGroup.add(lanternBulb);

      // 6. Pitched A-Frame Timber Shingle Roof + Gable End Triangles + Alpine Snow Cap & Icicles
      const slopeRise = roofPeakH - eaveH;
      const slopeRun = hd + 0.28;
      const slopeLen = Math.hypot(slopeRise, slopeRun);
      const slopeAng = Math.atan2(slopeRise, slopeRun);
      const roofParts: THREE.BufferGeometry[] = [
        bakeTransform(
          new THREE.BoxGeometry(bw + 0.44, 0.09, slopeLen),
          [0, eaveH + slopeRise * 0.5, -slopeRun * 0.5],
          [-slopeAng, 0, 0]
        ),
        bakeTransform(
          new THREE.BoxGeometry(bw + 0.44, 0.09, slopeLen),
          [0, eaveH + slopeRise * 0.5, slopeRun * 0.5],
          [slopeAng, 0, 0]
        ),
        bakeTransform(new THREE.BoxGeometry(bw + 0.48, 0.12, 0.12), [0, roofPeakH + 0.02, 0]),
      ];
      const roofMesh = new THREE.Mesh(
        trackGeo(mergePartGeos(roofParts)),
        isSnow ? darkTimberTrimMat : splatWoodMat
      );
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      bGroup.add(roofMesh);

      // Front & rear triangular gable infill walls closing the attic neatly under the roof peak
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-hd, 0);
      gableShape.lineTo(hd, 0);
      gableShape.lineTo(0, slopeRise);
      gableShape.closePath();
      const gableGeo = trackGeo(
        new THREE.ExtrudeGeometry(gableShape, { depth: wallT * 0.85, bevelEnabled: false })
      );
      gableGeo.rotateY(Math.PI * 0.5);
      for (const gx of [-hw, hw - wallT * 0.85]) {
        const gable = new THREE.Mesh(gableGeo, cabinWallMat);
        gable.position.set(gx, eaveH - 0.02, 0);
        gable.castShadow = !isSunset;
        gable.receiveShadow = true;
        bGroup.add(gable);
      }

      if (isSnow) {
        // Thick wind-packed Uludağ snow blanket overhanging chalet eaves + crystalline hanging icicles
        const snowEaveParts: THREE.BufferGeometry[] = [
          bakeTransform(
            new THREE.BoxGeometry(bw + 0.52, 0.16, slopeLen * 1.03),
            [0, eaveH + slopeRise * 0.5 + 0.1, -slopeRun * 0.5],
            [-slopeAng, 0, 0]
          ),
          bakeTransform(
            new THREE.BoxGeometry(bw + 0.52, 0.16, slopeLen * 1.03),
            [0, eaveH + slopeRise * 0.5 + 0.1, slopeRun * 0.5],
            [slopeAng, 0, 0]
          ),
        ];
        const snowRoof = new THREE.Mesh(trackGeo(mergePartGeos(snowEaveParts)), snowCapMat);
        snowRoof.castShadow = true;
        snowRoof.receiveShadow = true;
        bGroup.add(snowRoof);

        const icicleGeo = trackGeo(new THREE.ConeGeometry(0.024, 0.22, 5));
        icicleGeo.rotateX(Math.PI);
        const icicleCount = 12;
        const icInst = new THREE.InstancedMesh(icicleGeo, icicleMat, icicleCount);
        const icDummy = new THREE.Object3D();
        for (let k = 0; k < icicleCount; k++) {
          const side = k < 6 ? -1 : 1;
          const t = (k % 6) / 5;
          icDummy.position.set(
            -hw - 0.05 + t * (bw + 0.1),
            eaveH - 0.14 - (k % 3) * 0.03,
            side * (hd + 0.22)
          );
          icDummy.scale.set(0.8 + (k % 3) * 0.25, 0.75 + ((k * 7) % 5) * 0.16, 0.8 + (k % 3) * 0.25);
          icDummy.updateMatrix();
          icInst.setMatrixAt(k, icDummy.matrix);
        }
        icInst.instanceMatrix.needsUpdate = true;
        bGroup.add(icInst);
        // Embed cabin foundation snugly into drifted snow berms (keeping rear -X doorway clear!)
        addSnowBaseDrift(bGroup, bw, bd, false, bunkerIdx, true);
      }
    } else if (b.kind === 'shield') {
      const alongX = bw >= bd;
      const span = Math.max(1.25, alongX ? bw : bd);
      const depth = Math.max(0.55, alongX ? bd : bw);
      const shieldGrp = new THREE.Group();
      if (!alongX) shieldGrp.rotation.y = Math.PI * 0.5;

      if (isSnow) {
        // =========================================================================
        // ULUDAĞ MODEL 2A: KAYAK MERKEZİ GÜVENLİK AĞI & AHŞAP KAR ÇİTİ
        // Orange-black ski-resort safety netting stretched on steel poles + heavy wooden snow fence slats
        // =========================================================================
        const embedY = 0.14;
        const postCount = Math.max(3, Math.round(span / 0.92) + 1);
        const steelParts: THREE.BufferGeometry[] = [];
        for (let p = 0; p < postCount; p++) {
          const px = -span * 0.47 + (p / (postCount - 1)) * (span * 0.94);
          // Main vertical galvanized steel ski-piste pole driven deep into snow
          steelParts.push(
            bakeTransform(
              new THREE.CylinderGeometry(0.036, 0.042, bh + embedY, 8),
              [px, (bh - embedY) * 0.5, 0]
            )
          );
          // Diagonal steel support struts on end & center poles (staying strictly inside hitbox depth)
          if (p === 0 || p === postCount - 1 || p === Math.floor(postCount / 2)) {
            const braceD = Math.min(depth * 0.42, 0.48);
            const braceLen = Math.hypot(bh * 0.55, braceD);
            const braceAng = Math.atan2(braceD, bh * 0.55);
            steelParts.push(
              bakeTransform(
                new THREE.BoxGeometry(0.045, braceLen, 0.045),
                [px, bh * 0.25, -braceD * 0.5],
                [braceAng, 0, 0]
              ),
              bakeTransform(
                new THREE.BoxGeometry(0.045, braceLen, 0.045),
                [px, bh * 0.25, braceD * 0.5],
                [-braceAng, 0, 0]
              )
            );
          }
          // Bright orange ski-piste safety cap atop each metal pole
          const cap = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.048, 0.042, 0.09, 8)),
            skiPoleCapMat
          );
          cap.position.set(px, bh + 0.02, 0);
          cap.castShadow = true;
          shieldGrp.add(cap);
        }
        // Horizontal steel tension rails binding the snow fence
        steelParts.push(
          bakeTransform(new THREE.BoxGeometry(span * 0.98, 0.04, 0.06), [0, bh * 0.24, 0]),
          bakeTransform(new THREE.BoxGeometry(span * 0.98, 0.04, 0.06), [0, bh * 0.62, 0]),
          bakeTransform(new THREE.BoxGeometry(span * 0.98, 0.035, 0.05), [0, bh * 0.95, 0])
        );
        const steelMesh = new THREE.Mesh(trackGeo(mergePartGeos(steelParts)), forgedSteelMat);
        steelMesh.castShadow = true;
        steelMesh.receiveShadow = true;
        shieldGrp.add(steelMesh);

        // Wooden Alpine Snow-Fence Slats (dense lower-to-mid timber palings embedded in snow)
        const slatCount = Math.max(8, Math.round(span / 0.22));
        const slatH = bh * 0.72 + embedY;
        const slatParts: THREE.BufferGeometry[] = [];
        for (let i = 0; i < slatCount; i++) {
          const sx = -span * 0.45 + (i / (slatCount - 1)) * (span * 0.9);
          const tiltZ = ((i % 3) - 1) * 0.025;
          slatParts.push(
            bakeTransform(
              new THREE.BoxGeometry(0.145, slatH, 0.045),
              [sx, (bh * 0.72 - embedY) * 0.5, (i % 2 === 0 ? 1 : -1) * 0.045],
              [0, 0, tiltZ]
            )
          );
        }
        // Heavy timber crossbeam backing
        slatParts.push(
          bakeTransform(new THREE.BoxGeometry(span * 0.96, 0.09, 0.09), [0, bh * 0.44, 0]),
          bakeTransform(new THREE.BoxGeometry(span * 0.96, 0.1, 0.11), [0, bh * 0.71, 0])
        );
        const slatMesh = new THREE.Mesh(trackGeo(mergePartGeos(slatParts)), cabinWallMat);
        slatMesh.castShadow = true;
        slatMesh.receiveShadow = true;
        shieldGrp.add(slatMesh);

        // Taut Orange-and-Black Ski-Resort Safety Netting Panels on Both Faces (no double shadow cost; slats + poles cast shadow)
        const netH = bh * 0.94;
        const netGeo = trackGeo(new THREE.PlaneGeometry(span * 0.96, netH));
        for (const zOff of [-0.085, 0.085]) {
          const netMesh = new THREE.Mesh(netGeo, skiSafetyNetMat);
          netMesh.position.set(0, netH * 0.5 + 0.02, zOff);
          netMesh.castShadow = false;
          netMesh.receiveShadow = true;
          shieldGrp.add(netMesh);
        }

        // Thick Sparkling Wind-Packed Snow Cap Along Wooden Snow-Fence Rail & Base Snow Drifts
        const railSnow = new THREE.Mesh(
          trackGeo(new THREE.CapsuleGeometry(0.11, Math.max(0.2, span * 0.88), 5, 10)),
          snowCapMat
        );
        railSnow.rotation.z = Math.PI * 0.5;
        railSnow.scale.set(1.0, 0.72, 1.35);
        railSnow.position.set(0, bh * 0.75, 0);
        railSnow.receiveShadow = true;
        shieldGrp.add(railSnow);

        bGroup.add(shieldGrp);
        addSnowBaseDrift(bGroup, bw, bd, false, bunkerIdx);
      } else if (isAkdamar) {
        const isTimberPalletBarricade = b.id.endsWith('_shield_b');
        if (isTimberPalletBarricade) {
          // =========================================================================
          // AKDAMAR 3D COVER A: WEATHERED ROUGH-SAWN TIMBER PALLET PAINTBALL BARRICADE
          // Hand-built outdoor wooden plank barricade with realistic board gaps,
          // buried timber posts, rear diagonal kick-braces, iron brackets & sandbag weights!
          // =========================================================================
          const woodParts: THREE.BufferGeometry[] = [];
          const ironParts: THREE.BufferGeometry[] = [];
          const plankCount = 7;
          const usableH = bh - 0.08;
          const slotH = usableH / plankCount;
          const plankH = slotH * 0.84;

          for (let i = 0; i < plankCount; i++) {
            const py = 0.06 + i * slotH + plankH * 0.5;
            const lenJit = span * (0.97 + ((i * 7 + bunkerIdx) % 3) * 0.015);
            const zJit = ((i % 2 === 0 ? 1 : -1) * 0.008);
            woodParts.push(
              bakeTransform(
                new THREE.BoxGeometry(lenJit, plankH, 0.065),
                [0, py, zJit],
                [0, 0, ((i % 3) - 1) * 0.006]
              )
            );
          }

          // 3 heavy squared timber posts driven cleanly into the rocky earth + rear diagonal kick-braces
          const postXs = [-span * 0.44, 0, span * 0.44];
          const braceD = Math.min(depth * 0.44, 0.52);
          for (const px of postXs) {
            woodParts.push(
              bakeTransform(new THREE.BoxGeometry(0.11, bh + 0.08, 0.11), [px, bh * 0.5 - 0.02, -0.06])
            );
            // Diagonal wooden support strut behind each post
            const bLen = Math.hypot(bh * 0.62, braceD);
            const bAng = Math.atan2(braceD, bh * 0.62);
            woodParts.push(
              bakeTransform(
                new THREE.BoxGeometry(0.085, bLen, 0.085),
                [px, bh * 0.31, -0.06 - braceD * 0.5],
                [bAng, 0, 0]
              ),
              bakeTransform(
                new THREE.BoxGeometry(0.11, 0.08, braceD + 0.24),
                [px, 0.02, -braceD * 0.48]
              )
            );
            // Forged iron corner straps & ground anchor stakes
            ironParts.push(
              bakeTransform(new THREE.BoxGeometry(0.13, 0.11, 0.15), [px, bh * 0.82, -0.03]),
              bakeTransform(new THREE.BoxGeometry(0.13, 0.11, 0.15), [px, bh * 0.22, -0.03]),
              bakeTransform(new THREE.CylinderGeometry(0.022, 0.018, 0.34, 6), [px, 0.11, -braceD - 0.04], [0.22, 0, 0])
            );
          }

          const palletMesh = new THREE.Mesh(
            trackGeo(mergePartGeos(woodParts)),
            akTimberBarricadeMat ?? crateMat
          );
          palletMesh.castShadow = true;
          palletMesh.receiveShadow = true;
          shieldGrp.add(palletMesh);

          const bracketMesh = new THREE.Mesh(trackGeo(mergePartGeos(ironParts)), forgedSteelMat);
          bracketMesh.castShadow = true;
          bracketMesh.receiveShadow = true;
          shieldGrp.add(bracketMesh);

          // 3 woven burlap sandbags weighing down the timber feet on the ground
          const sbInst = new THREE.InstancedMesh(unitSandbagGeo, sandbagMat, 3);
          sbInst.castShadow = true;
          sbInst.receiveShadow = true;
          const sbD = new THREE.Object3D();
          for (let s = 0; s < 3; s++) {
            sbD.position.set(postXs[s], 0.075, -braceD * 0.55);
            sbD.rotation.set(0, (s - 1) * 0.18, 0);
            sbD.scale.set(1.15, 1.05, 1.15);
            sbD.updateMatrix();
            sbInst.setMatrixAt(s, sbD.matrix);
          }
          sbInst.instanceMatrix.needsUpdate = true;
          shieldGrp.add(sbInst);
        } else {
          // =========================================================================
          // AKDAMAR 3D COVER B: REALISTIC HEAVY-DUTY INFLATABLE PAINTBALL BUNKER
          // Smooth pillowed matte-black PVC vinyl chambers, heat-welded vertical ribs,
          // heavy rubber ground skirt, corner D-rings, steel tent stakes & taut guy-lines!
          // =========================================================================
          const bodyMat = akInflatableMat ?? vinylMatDefault;
          const trimMat = akInflatableTrimMat ?? forgedSteelMat;
          const bodyParts: THREE.BufferGeometry[] = [];
          const trimParts: THREE.BufferGeometry[] = [];

          // Sculpt smooth pillowed 3D inflatable wall using a 3-tier rounded horizontal tube stack
          // capped by domed vertical end bolsters (zero harsh square box edges!)
          const rTube = Math.min(depth * 0.46, bh * 0.32);
          const coreLen = Math.max(0.35, span - rTube * 2.05);
          const tierYs = [rTube * 0.86, bh * 0.52, bh - rTube * 0.94];
          const tierScales: Array<[number, number]> = [
            [1.06, 1.04],
            [1.02, 1.0],
            [0.95, 0.92],
          ];
          for (let t = 0; t < tierYs.length; t++) {
            const cap = new THREE.CapsuleGeometry(rTube, coreLen, 8, 18);
            cap.rotateZ(Math.PI * 0.5);
            cap.scale(1.0, tierScales[t][1], tierScales[t][0]);
            bodyParts.push(bakeTransform(cap, [0, tierYs[t], 0]));
          }

          // Vertical rounded end columns & center baffle pillow tying the chambers smoothly together
          const colXs = span > 2.6 ? [-coreLen * 0.48, 0, coreLen * 0.48] : [-coreLen * 0.46, coreLen * 0.46];
          for (const cx of colXs) {
            const colGeo = new THREE.CapsuleGeometry(rTube * 0.88, Math.max(0.25, bh - rTube * 1.85), 7, 14);
            colGeo.scale(0.92, 1.0, 1.02);
            bodyParts.push(bakeTransform(colGeo, [cx, bh * 0.5, 0]));
          }

          const inflatableMesh = new THREE.Mesh(trackGeo(mergePartGeos(bodyParts)), bodyMat);
          inflatableMesh.castShadow = true;
          inflatableMesh.receiveShadow = true;
          shieldGrp.add(inflatableMesh);

          // Heavy vulcanized rubber ground skirt embedded -0.025m into rocky grass + side inflation valve
          trimParts.push(
            bakeTransform(
              new THREE.BoxGeometry(span * 0.98, 0.11, depth * 0.92),
              [0, 0.03, 0]
            ),
            // Air-valve cap on the right end bolster
            bakeTransform(
              new THREE.CylinderGeometry(0.055, 0.062, 0.06, 10),
              [span * 0.48, 0.24, depth * 0.2],
              [0, 0, Math.PI * 0.5]
            )
          );

          // 4 corner steel D-ring anchor loops, taut guy-ropes & angled steel stakes pinned into the soil
          const stakeOffsetZ = depth * 0.58 + 0.28;
          for (const sx of [-span * 0.42, span * 0.42]) {
            for (const szSign of [-1, 1]) {
              const ringZ = szSign * (depth * 0.44);
              const stakeZ = szSign * stakeOffsetZ;
              // Base D-ring lug
              trimParts.push(
                bakeTransform(new THREE.TorusGeometry(0.038, 0.011, 5, 10), [sx, 0.08, ringZ], [0, Math.PI * 0.5, 0])
              );
              // Angled steel tent peg driven into dirt
              trimParts.push(
                bakeTransform(
                  new THREE.CylinderGeometry(0.014, 0.01, 0.28, 6),
                  [sx, 0.09, stakeZ],
                  [szSign * 0.35, 0, 0]
                )
              );
              // Taut guy-line connecting mid-bunker loop to ground stake
              const dy = bh * 0.46 - 0.08;
              const dz = stakeZ - ringZ;
              const ropeLen = Math.hypot(dy, dz);
              const ropeAng = Math.atan2(dz, dy);
              trimParts.push(
                bakeTransform(
                  new THREE.CylinderGeometry(0.008, 0.008, ropeLen, 4),
                  [sx, 0.08 + dy * 0.5, ringZ + dz * 0.5],
                  [ropeAng, 0, 0]
                )
              );
            }
          }

          const trimMesh = new THREE.Mesh(trackGeo(mergePartGeos(trimParts)), trimMat);
          trimMesh.castShadow = true;
          trimMesh.receiveShadow = true;
          shieldGrp.add(trimMesh);
        }

        bGroup.add(shieldGrp);
      } else {

      // Realistic Heavy Weathered Timber & Bolted Steel Tactical Barricade with Sandbag Anchor Base
      const plankParts: THREE.BufferGeometry[] = [];
      const plankCount = 6;
      const plankH = (bh * 0.9) / plankCount;
      for (let i = 0; i < plankCount; i++) {
        const py = 0.08 + (i + 0.5) * plankH;
        plankParts.push(
          bakeTransform(new THREE.BoxGeometry(span, plankH * 0.84, 0.08), [0, py, 0])
        );
      }
      const plankMesh = new THREE.Mesh(
        trackGeo(mergePartGeos(plankParts)),
        isSnow ? cabinWallMat : splatWoodMat
      );
      plankMesh.castShadow = true;
      plankMesh.receiveShadow = true;
      shieldGrp.add(plankMesh);

      // Galvanized Dark Forged Steel A-Frame Uprights, Diagonal Braces & Ground Anchor Skids
      const steelParts: THREE.BufferGeometry[] = [];
      const braceLen = Math.hypot(bh * 0.76, depth * 0.88);
      const braceAng = Math.atan2(depth * 0.88, bh * 0.76);
      for (const sx of [-span * 0.44, 0, span * 0.44]) {
        steelParts.push(
          bakeTransform(new THREE.BoxGeometry(0.095, bh, 0.11), [sx, bh * 0.5, 0.04])
        );
        if (sx !== 0) {
          steelParts.push(
            bakeTransform(
              new THREE.BoxGeometry(0.07, braceLen, 0.07),
              [sx, bh * 0.38, -depth * 0.44],
              [braceAng, 0, 0]
            ),
            bakeTransform(
              new THREE.BoxGeometry(0.07, braceLen, 0.07),
              [sx, bh * 0.38, depth * 0.44],
              [-braceAng, 0, 0]
            ),
            bakeTransform(new THREE.BoxGeometry(0.11, 0.06, depth * 1.08), [sx, 0.03, 0])
          );
        }
      }
      // Horizontal bolted iron reinforcement straps across front & back
      steelParts.push(
        bakeTransform(new THREE.BoxGeometry(span + 0.04, 0.065, 0.13), [0, bh * 0.25, 0]),
        bakeTransform(new THREE.BoxGeometry(span + 0.04, 0.065, 0.13), [0, bh * 0.78, 0])
      );
      const steelMesh = new THREE.Mesh(trackGeo(mergePartGeos(steelParts)), forgedSteelMat);
      steelMesh.castShadow = true;
      steelMesh.receiveShadow = true;
      shieldGrp.add(steelMesh);

      // Stacked Realistic Burlap Sandbags Anchoring Both Faces of the Base
      const bagCols = Math.max(2, Math.floor(span / 0.55));
      const bagInst = new THREE.InstancedMesh(unitSandbagGeo, sandbagMat, bagCols * 2);
      bagInst.castShadow = true;
      bagInst.receiveShadow = true;
      const bDummy = new THREE.Object3D();
      let bi = 0;
      for (const sideZ of [-0.18, 0.18]) {
        for (let c = 0; c < bagCols; c++) {
          const bx = bagCols === 1 ? 0 : -span * 0.36 + (c / (bagCols - 1)) * (span * 0.72);
          bDummy.position.set(bx, 0.09 + (c % 2) * 0.02, sideZ);
          bDummy.rotation.set(0, (c % 2 === 0 ? 1 : -1) * 0.08, 0);
          bDummy.scale.set(1.05, 1.0, 1.05);
          bDummy.updateMatrix();
          bagInst.setMatrixAt(bi++, bDummy.matrix);
        }
      }
      bagInst.instanceMatrix.needsUpdate = true;
      shieldGrp.add(bagInst);

        bGroup.add(shieldGrp);
      }
    } else if (b.kind === 'spool') {
      // Iconic Weathered Wooden Cable Spools with dry brushwood camo pile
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
      if (isSnow) {
        // =========================================================================
        // ULUDAĞ MODEL 4B: TURUNCU/SARI İKAZ ŞERİTLİ KAR KÜREME BARİYERİ + DAĞ EKİPMAN VARİLİ
        // Heavy angled warning-striped snowplow roadblock barrier embedded in snow + frosted fuel barrel
        // =========================================================================
        const alongX = bw >= bd;
        const span = Math.max(1.3, alongX ? bw : bd);
        const depth = Math.max(0.65, alongX ? bd : bw);
        const barGrp = new THREE.Group();
        if (!alongX) barGrp.rotation.y = Math.PI * 0.5;

        const embedY = 0.14;
        const bladeH = bh * 0.76;
        // Main heavy warning-striped snowplow blade / ski-slope hazard barrier panel (sunk into snow)
        const mainBlade = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(span * 0.96, bladeH + embedY, 0.16)),
          snowplowBarrierMat
        );
        mainBlade.position.set(0, (bladeH - embedY) * 0.5 + 0.08, 0.04);
        mainBlade.rotation.x = -0.14; // Authentic angled snowplow deflection rake!
        mainBlade.castShadow = true;
        mainBlade.receiveShadow = true;
        barGrp.add(mainBlade);

        // Secondary upper hazard reflector rail
        const topRail = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(span * 0.92, 0.22, 0.11)),
          snowplowBarrierMat
        );
        topRail.position.set(0, bh * 0.82, 0.02);
        topRail.castShadow = true;
        topRail.receiveShadow = true;
        barGrp.add(topRail);

        // Heavy forged-steel A-frame legs, plow ribs & ground skids embedded into snow
        const steelParts: THREE.BufferGeometry[] = [];
        const legD = Math.min(depth * 0.86, 0.96);
        for (const sx of [-span * 0.36, 0, span * 0.36]) {
          steelParts.push(
            bakeTransform(new THREE.BoxGeometry(0.09, bh + embedY * 0.5, 0.12), [
              sx,
              (bh - embedY) * 0.5,
              -0.06,
            ]),
            bakeTransform(new THREE.BoxGeometry(0.11, 0.09, legD), [sx, -0.02, 0]),
            bakeTransform(
              new THREE.BoxGeometry(0.075, bh * 0.82, 0.075),
              [sx, bh * 0.34, -legD * 0.32],
              [0.48, 0, 0]
            ),
            bakeTransform(
              new THREE.BoxGeometry(0.075, bh * 0.54, 0.075),
              [sx, bh * 0.22, legD * 0.28],
              [-0.55, 0, 0]
            )
          );
        }
        // Steel snowplow scraper cutting edge along the bottom
        steelParts.push(
          bakeTransform(new THREE.BoxGeometry(span * 0.98, 0.11, 0.22), [0, 0.03, 0.12])
        );
        const steelMesh = new THREE.Mesh(trackGeo(mergePartGeos(steelParts)), forgedSteelMat);
        steelMesh.castShadow = true;
        steelMesh.receiveShadow = true;
        barGrp.add(steelMesh);

        // Compact frosted mountain fuel drum braced snugly behind one end (within hitbox envelope)
        const miniDrumR = Math.min(0.28, depth * 0.36);
        const miniDrumH = bh * 0.78;
        const miniDrum = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(miniDrumR, miniDrumR, miniDrumH + embedY, 16)),
          frostedFuelMats[bunkerIdx % frostedFuelMats.length]
        );
        miniDrum.position.set(span * 0.32, (miniDrumH - embedY) * 0.5, -depth * 0.22);
        miniDrum.castShadow = true;
        miniDrum.receiveShadow = true;
        barGrp.add(miniDrum);

        const miniDrumSnow = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(miniDrumR * 0.92, miniDrumR * 1.0, 0.09, 14)),
          snowCapMat
        );
        miniDrumSnow.position.set(span * 0.32, miniDrumH + 0.02, -depth * 0.22);
        miniDrumSnow.receiveShadow = true;
        barGrp.add(miniDrumSnow);

        // Thick wind-packed sparkling snow ridge capping the snowplow top rail + hanging icicles
        const topSnow = new THREE.Mesh(
          trackGeo(new THREE.CapsuleGeometry(0.12, Math.max(0.2, span * 0.84), 4, 8)),
          snowCapMat
        );
        topSnow.rotation.z = Math.PI * 0.5;
        topSnow.scale.set(1.0, 0.68, 1.38);
        topSnow.position.set(0, bh * 0.96, 0.02);
        topSnow.receiveShadow = true;
        barGrp.add(topSnow);

        const icCount = 6;
        const icInst = new THREE.InstancedMesh(unitIcicleGeo, icicleMat, icCount);
        const icD = new THREE.Object3D();
        for (let k = 0; k < icCount; k++) {
          const t = k / (icCount - 1);
          icD.position.set(-span * 0.4 + t * span * 0.8, bh * 0.85 - (k % 2) * 0.03, 0.12);
          icD.scale.set(0.85, 0.7 + ((k * 3) % 4) * 0.16, 0.85);
          icD.updateMatrix();
          icInst.setMatrixAt(k, icD.matrix);
        }
        icInst.instanceMatrix.needsUpdate = true;
        barGrp.add(icInst);

        bGroup.add(barGrp);
        addSnowBaseDrift(bGroup, bw, bd, false, bunkerIdx);
      } else {
        // Realistic Staggered Stacked Heavy Off-Road Rubber Tires + Flanking Burlap Sandbags
        const alongX = bw >= bd;
        const span = alongX ? bw : bd;
        const tireR = 0.36;
        const tireTube = 0.145;
        const cols = Math.max(2, Math.round(span / (tireR * 1.92)));
        const rows = 4;
        const inFieldTireGeo = trackGeo(new THREE.TorusGeometry(tireR, tireTube, 8, 16));
        inFieldTireGeo.rotateX(Math.PI * 0.5);

        const tirePositions: Array<[number, number, number, number, number]> = [];
        for (let c = 0; c < cols; c++) {
          const alongPos =
            cols === 1
              ? 0
              : -span * 0.5 + tireR + (c / (cols - 1)) * Math.max(0.1, span - tireR * 2);
          const colRows = c === 0 || c === cols - 1 ? rows - 1 : rows;
          for (let r = 0; r < colRows; r++) {
            const tx = alongX ? alongPos + (rand() - 0.5) * 0.07 : (rand() - 0.5) * 0.08;
            const tz = alongX ? (rand() - 0.5) * 0.08 : alongPos + (rand() - 0.5) * 0.07;
            const ty = 0.14 + r * 0.275;
            tirePositions.push([tx, ty, tz, (rand() - 0.5) * 0.07, (rand() - 0.5) * 0.07]);
          }
        }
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

        const sbCount = Math.max(3, cols + 1);
        const sbInst = new THREE.InstancedMesh(unitSandbagGeo, sandbagMat, sbCount);
        sbInst.castShadow = true;
        sbInst.receiveShadow = true;
        for (let s = 0; s < sbCount; s++) {
          const alongS = -span * 0.38 + (s / Math.max(1, sbCount - 1)) * (span * 0.76);
          const sideOff = (s % 2 === 0 ? 1 : -1) * 0.42;
          tDummy.position.set(alongX ? alongS : sideOff, 0.095, alongX ? sideOff : alongS);
          tDummy.rotation.set(
            0,
            alongX ? (s % 2 === 0 ? 0.12 : -0.1) : Math.PI * 0.5 + 0.1,
            0
          );
          tDummy.scale.set(1.08, 1.0, 1.08);
          tDummy.updateMatrix();
          sbInst.setMatrixAt(s, tDummy.matrix);
        }
        sbInst.instanceMatrix.needsUpdate = true;
        bGroup.add(sbInst);
      }
    } else if (b.kind === 'tree') {
      if (isAkdamar) {
        // =========================================================================
        // AKDAMAR MODEL 3: DALLARI BELİRGİN, YOĞUN PEMBE-BEYAZ ÇİÇEKLİ BAHAR BADEM AĞACI
        // Gnarled dark-bark trunk + visible primary & secondary wooden branches + dense alpha-cutout
        // 5-petal pink-and-white almond blossom bough cards (ZERO simple white cloud blobs!)
        // =========================================================================
        const trunkR = Math.max(0.34, Math.min(0.48, bw * 0.44));
        const trunkH = 2.85 + (bunkerIdx % 3) * 0.22;
        const leanX = ((bunkerIdx % 5) - 2) * 0.03;
        const leanZ = (((bunkerIdx * 3) % 5) - 2) * 0.03;

        const woodParts: THREE.BufferGeometry[] = [];
        // Flared root buttresses & main gnarled dark almond trunk
        woodParts.push(
          bakeTransform(
            new THREE.CylinderGeometry(trunkR * 0.68, trunkR * 1.1, trunkH, 10),
            [0, trunkH * 0.5 - 0.12, 0],
            [leanX, bunkerIdx * 0.9, leanZ]
          )
        );
        for (let r = 0; r < 4; r++) {
          const rAng = (r / 4) * Math.PI * 2 + bunkerIdx * 0.5;
          woodParts.push(
            bakeTransform(
              new THREE.CylinderGeometry(trunkR * 0.18, trunkR * 0.34, 0.88, 6),
              [Math.cos(rAng) * trunkR * 0.62, 0.24, Math.sin(rAng) * trunkR * 0.62],
              [Math.sin(rAng) * 0.48, rAng, -Math.cos(rAng) * 0.48]
            )
          );
        }

        // 5 prominent crooked primary branches + 10 visible secondary limbs splaying overhead above player eye level
        const blossomAnchors: Array<[number, number, number, number]> = [
          [0, trunkH + 1.72, 0, 1.32],
        ];
        for (let br = 0; br < 5; br++) {
          const bAng = (br / 5) * Math.PI * 2 + bunkerIdx * 0.85;
          const bLen = 1.95 + (br % 2) * 0.42;
          const tilt = 0.66 + (br % 2) * 0.08;
          const bx = Math.cos(bAng) * (bLen * 0.46);
          const bz = Math.sin(bAng) * (bLen * 0.46);
          const by = trunkH - 0.18 + bLen * 0.34;
          woodParts.push(
            bakeTransform(
              new THREE.CylinderGeometry(trunkR * 0.18, trunkR * 0.42, bLen, 7),
              [bx, by, bz],
              [Math.sin(bAng) * tilt, bAng, -Math.cos(bAng) * tilt]
            )
          );
          const tipX = Math.cos(bAng) * (bLen * 0.88);
          const tipY = trunkH + bLen * 0.58;
          const tipZ = Math.sin(bAng) * (bLen * 0.88);
          blossomAnchors.push([tipX, tipY, tipZ, 1.15]);

          for (const side of [-1, 1]) {
            const sAng = bAng + side * 0.52;
            const sLen = 1.05;
            const sx = tipX * 0.68 + Math.cos(sAng) * (sLen * 0.48);
            const sy = tipY - 0.12 + 0.38;
            const sz = tipZ * 0.68 + Math.sin(sAng) * (sLen * 0.48);
            woodParts.push(
              bakeTransform(
                new THREE.CylinderGeometry(trunkR * 0.08, trunkR * 0.18, sLen, 5),
                [sx, sy, sz],
                [Math.sin(sAng) * 0.78, sAng, -Math.cos(sAng) * 0.78]
              )
            );
            blossomAnchors.push([
              sx + Math.cos(sAng) * (sLen * 0.4),
              sy + 0.28,
              sz + Math.sin(sAng) * (sLen * 0.4),
              0.88,
            ]);
          }
        }
        const almondWood = new THREE.Mesh(trackGeo(mergePartGeos(woodParts)), barkMat);
        almondWood.castShadow = true;
        almondWood.receiveShadow = true;
        bGroup.add(almondWood);

        // Multi-layered crossed alpha-cutout pink & white almond blossom boughs hugging every branch tip
        const foliageCards: THREE.BufferGeometry[] = [];
        for (let ci = 0; ci < blossomAnchors.length; ci++) {
          const [cx, cy, cz, csc] = blossomAnchors[ci];
          const sz = 1.65 * csc;
          foliageCards.push(
            bakeTransform(new THREE.PlaneGeometry(sz, sz), [cx, cy, cz], [0.22, ci * 0.75 + bunkerIdx, 0.12]),
            bakeTransform(new THREE.PlaneGeometry(sz, sz), [cx, cy + 0.08, cz], [-0.25, ci * 0.75 + bunkerIdx + Math.PI * 0.5, -0.14]),
            bakeTransform(new THREE.PlaneGeometry(sz * 0.9, sz * 0.9), [cx, cy + 0.16, cz], [1.14, ci * 1.1, 0.2])
          );
        }
        const bMat = akdamarBlossomMats[bunkerIdx % akdamarBlossomMats.length] ?? barkMat;
        const almondCanopy = new THREE.Mesh(trackGeo(mergePartGeos(foliageCards)), bMat);
        almondCanopy.castShadow = true;
        almondCanopy.receiveShadow = true;
        bGroup.add(almondCanopy);
      } else {
        // Live Tall Slender Pine Tree Growing Inside the Arena
        const trunkR = Math.max(0.24, Math.min(0.42, bw * 0.45));
        const trunkH = 9.4 + (bunkerIdx % 3) * 0.9;
        const leanX = ((bunkerIdx % 5) - 2) * 0.015;
        const leanZ = (((bunkerIdx * 3) % 5) - 2) * 0.015;

        const trunk = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(trunkR * 0.46, trunkR, trunkH, 9)),
          isSnow ? frostedBarkMat : whitewashedBarkMat
        );
        trunk.position.set(0, trunkH * 0.5 - 0.14, 0);
        trunk.rotation.set(leanX, bunkerIdx * 1.1, leanZ);
        trunk.castShadow = true;
        trunk.receiveShadow = true;
        bGroup.add(trunk);

        if (!isSunset) {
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
        }

        const canopyScale = 0.85 + (bunkerIdx % 3) * 0.1;
        const canopySpecs: Array<[number, number]> = isSunset
          ? [
              [4.8, 1],
              [6.65, 2],
              [8.45, 4],
            ]
          : [
              [4.65, 1],
              [6.2, 2],
              [7.65, 3],
              [8.95, 4],
            ];
        for (let k = 0; k < canopySpecs.length; k++) {
          const [cy, geoIdx] = canopySpecs[k];
          const tier = new THREE.Mesh(sharedPineTierGeos[geoIdx], pineFoliageMat);
          tier.position.set(leanZ * -cy, cy, leanX * cy);
          tier.rotation.y = bunkerIdx * 0.7 + k * 0.95;
          tier.scale.set(canopyScale, canopyScale * 0.92, canopyScale);
          tier.castShadow = !isSunset && k < 2;
          bGroup.add(tier);
        }
        if (isSnow) addSnowBaseDrift(bGroup, bw * 1.4, bd * 1.4, true, bunkerIdx);
      }
    } else if (b.kind === 'rock') {
      const r = bw * 0.5;
      if (isSnow) {
        // =========================================================================
        // ULUDAĞ MODEL 1: KAR SİPERLERİ VE BUZ BLOKLARI
        // Wind-sculpted snow mound + partially buried rough gray granite boulders + translucent glacial ice blocks
        // =========================================================================
        const embedY = 0.15;

        // 1. Sculpted Wind-Packed Natural Snow Mound Base (detail=1 for ~6x fewer triangles, smooth shaded)
        const driftGeo = trackGeo(createOrganicGraniteGeo(r * 0.94, 1, bunkerIdx * 2.1));
        const snowMound = new THREE.Mesh(driftGeo, snowCapMat);
        snowMound.scale.set(1.02, (bh * 0.56) / Math.max(0.45, r), 0.98);
        snowMound.position.set(0, bh * 0.24 - embedY, 0);
        snowMound.rotation.set(0.08, bunkerIdx * 0.9, -0.06);
        snowMound.receiveShadow = true;
        bGroup.add(snowMound);

        // 2. Partially Snow-Buried Rugged Gray Granite Boulders with Wet/Icy Side Roughness
        const mainRockGeo = trackGeo(createOrganicGraniteGeo(r * 0.72, 1, bunkerIdx * 1.7));
        const mainBoulder = new THREE.Mesh(mainRockGeo, alpineGraniteMat);
        mainBoulder.scale.set(1.04, (bh * 0.62) / Math.max(0.4, r), 0.92);
        mainBoulder.position.set(-r * 0.16, bh * 0.44 - embedY * 0.4, -r * 0.1);
        mainBoulder.rotation.set(0.18, bunkerIdx * 1.3, 0.12);
        mainBoulder.castShadow = true;
        mainBoulder.receiveShadow = true;
        bGroup.add(mainBoulder);

        const sideRockGeo = trackGeo(createOrganicGraniteGeo(r * 0.46, 1, bunkerIdx * 3.3));
        const sideBoulder = new THREE.Mesh(sideRockGeo, alpineGraniteMat);
        sideBoulder.scale.set(1.12, 0.74, 0.95);
        sideBoulder.position.set(r * 0.34, bh * 0.24 - embedY * 0.5, r * 0.28);
        sideBoulder.rotation.set(-0.22, 1.4, 0.2);
        sideBoulder.receiveShadow = true;
        bGroup.add(sideBoulder);

        // 3. Semi-Transparent Faceted Glacial Ice Blocks (batched into 1 draw call!)
        const iceBlockSpecs: Array<[number, number, number, number, number, number, number, number, number]> = [
          [r * 0.32, bh * 0.52, -r * 0.22, r * 0.56, bh * 0.74, r * 0.44, 0.12, 0.42, -0.18],
          [-r * 0.36, bh * 0.34, r * 0.28, r * 0.44, bh * 0.56, r * 0.38, -0.16, 1.15, 0.22],
          [r * 0.08, bh * 0.62, r * 0.24, r * 0.38, bh * 0.52, r * 0.34, 0.22, -0.65, 0.1],
        ];
        const iceParts: THREE.BufferGeometry[] = [];
        for (const [ix, iy, iz, sx, sy, sz, rx, ry, rz] of iceBlockSpecs) {
          const g = new THREE.CylinderGeometry(0.42, 0.54, 1.0, 6);
          g.scale(sx, sy, sz);
          iceParts.push(bakeTransform(g, [ix, iy - embedY * 0.3, iz], [rx, ry + bunkerIdx * 0.5, rz]));
        }
        const iceMesh = new THREE.Mesh(trackGeo(mergePartGeos(iceParts)), glacialIceMat);
        iceMesh.castShadow = true;
        iceMesh.receiveShadow = true;
        bGroup.add(iceMesh);

        // 4. Wind-Sculpted Sparkling Snow Cap Crowning the Granite & Ice Crest
        const crestSnowGeo = trackGeo(createOrganicGraniteGeo(r * 0.66, 1, bunkerIdx * 4.9));
        const crestSnow = new THREE.Mesh(crestSnowGeo, snowCapMat);
        crestSnow.scale.set(1.06, 0.3, 0.94);
        crestSnow.position.set(-r * 0.12, bh * 0.84, -r * 0.08);
        crestSnow.receiveShadow = true;
        bGroup.add(crestSnow);

        addSnowBaseDrift(bGroup, bw, bd, true, bunkerIdx);
      } else if (isAkdamar) {
        // =========================================================================
        // AKDAMAR MODEL 4: YONTMA TAŞ KALINTI BLOKLARI & ADA VOLKANİK KAYALARI
        // Weathered Anatolian carved tuff stone column drums & volcanic rock cluster
        // =========================================================================
        const stoneRuinParts: THREE.BufferGeometry[] = [];
        const trimRuinParts: THREE.BufferGeometry[] = [];
        const baseGeo = createOrganicGraniteGeo(r * 0.86, 1, bunkerIdx * 2.3);
        baseGeo.scale(1.06, (bh * 0.56) / Math.max(0.45, r), 0.96);
        stoneRuinParts.push(bakeTransform(baseGeo, [-r * 0.1, bh * 0.36, -r * 0.08], [0.12, bunkerIdx * 0.8, 0.08]));

        // Ancient carved cylindrical stone column drum resting against the rock cluster
        trimRuinParts.push(
          bakeTransform(
            new THREE.CylinderGeometry(r * 0.42, r * 0.44, bh * 0.88, 12),
            [r * 0.28, bh * 0.44, r * 0.22],
            [0.06, bunkerIdx * 0.7, -0.05]
          ),
          bakeTransform(
            new THREE.BoxGeometry(r * 0.86, bh * 0.34, r * 0.78),
            [-r * 0.22, bh * 0.74, r * 0.14],
            [0.05, 0.42 + bunkerIdx, -0.04]
          )
        );

        const ruinRockMesh = new THREE.Mesh(trackGeo(mergePartGeos(stoneRuinParts)), akdamarStoneMat);
        ruinRockMesh.castShadow = true;
        ruinRockMesh.receiveShadow = true;
        bGroup.add(ruinRockMesh);

        const ruinTrimMesh = new THREE.Mesh(trackGeo(mergePartGeos(trimRuinParts)), akdamarFriezeMat);
        ruinTrimMesh.castShadow = true;
        ruinTrimMesh.receiveShadow = true;
        bGroup.add(ruinTrimMesh);
      } else {
        // Woodland Mossy Granite Boulder Outcrop
        const mainGeo = trackGeo(createOrganicGraniteGeo(r * 0.96, 2, bunkerIdx * 1.9));
        const mainBoulder = new THREE.Mesh(mainGeo, mossyRockMat);
        mainBoulder.scale.set(1.08, (bh * 0.6) / Math.max(0.4, r), 0.95);
        mainBoulder.position.set(0, bh * 0.44, 0);
        mainBoulder.rotation.set(0.14, rand() * Math.PI, 0.1);
        mainBoulder.castShadow = true;
        mainBoulder.receiveShadow = true;
        bGroup.add(mainBoulder);

        const subGeo = trackGeo(createOrganicGraniteGeo(r * 0.56, 2, bunkerIdx * 3.1));
        const sub1 = new THREE.Mesh(subGeo, mossyRockMat);
        sub1.scale.set(1.18, 0.72, 0.96);
        sub1.position.set(r * 0.48, bh * 0.25, r * 0.26);
        sub1.rotation.set(0.32, 1.1, -0.18);
        sub1.castShadow = true;
        sub1.receiveShadow = true;
        bGroup.add(sub1);

        const sub2 = new THREE.Mesh(subGeo, mossyRockMat);
        sub2.scale.set(0.96, 0.62, 1.1);
        sub2.position.set(-r * 0.45, bh * 0.21, -r * 0.3);
        sub2.rotation.set(-0.2, 2.4, 0.28);
        sub2.castShadow = true;
        sub2.receiveShadow = true;
        bGroup.add(sub2);

        const mossCap = new THREE.Mesh(
          trackGeo(new THREE.DodecahedronGeometry(r * 0.52, 2)),
          mossAccentMat
        );
        mossCap.scale.set(1.15, 0.24, 0.95);
        mossCap.position.set(-0.04, bh * 0.88, 0.04);
        mossCap.receiveShadow = true;
        bGroup.add(mossCap);
      }
    } else if (b.kind === 'log') {
      if (isAkdamar) {
        // =========================================================================
        // AKDAMAR MODEL 5: GERÇEKÇİ 3D KUM TORBASI SİPERİ (Stacked Woven-Burlap Sandbags)
        // Multi-tier staggered sandbag fortification anchored with timber stakes & vibrant paintball splatters!
        // =========================================================================
        const alongX = bw >= bd;
        const span = alongX ? bw : bd;
        const depth = Math.max(0.68, alongX ? bd : bw);
        const sandbagGrp = new THREE.Group();
        if (!alongX) sandbagGrp.rotation.y = Math.PI * 0.5;

        const layers = 6;
        const colsBase = Math.max(3, Math.round(span / 0.5));
        const bagPositions: Array<[number, number, number, number, number, number]> = [];
        const bagStepY = Math.min(0.21, (bh * 0.96) / layers);

        for (let row = 0; row < layers; row++) {
          const isStagger = row % 2 === 1;
          const cols = Math.max(2, colsBase - (row >= layers - 1 ? 1 : 0));
          const rowSpan = Math.max(0.6, span - 0.34 - (isStagger ? 0.2 : 0));
          const rowY = 0.072 + row * bagStepY;
          const depthRows = row < 3 ? [-depth * 0.22, depth * 0.22] : [0];

          for (const rz of depthRows) {
            for (let c = 0; c < cols; c++) {
              const frac = cols === 1 ? 0.5 : c / (cols - 1);
              const bx = -rowSpan * 0.5 + frac * rowSpan;
              const curveZ = (Math.abs(frac - 0.5) * 2) * 0.14 * (row < 3 ? 1 : 0.6);
              const yawJit = ((row * 7 + c * 13 + bunkerIdx) % 5 - 2) * 0.048;
              const sx = 1.14 + ((row + c) % 3) * 0.05;
              const sy = 1.06 + (row === 0 ? 0.08 : 0);
              bagPositions.push([bx, rowY, rz + curveZ, yawJit, sx, sy]);
            }
          }
        }

        const bagInst = new THREE.InstancedMesh(unitSandbagGeo, sandbagMat, bagPositions.length);
        bagInst.castShadow = true;
        bagInst.receiveShadow = true;
        const sbDummy = new THREE.Object3D();
        const sbTint = new THREE.Color();
        const bagShades = [0xffffff, 0xf2e7d2, 0xe5d8be, 0xdccfba, 0xefe3cb];
        for (let i = 0; i < bagPositions.length; i++) {
          const [bx, by, bz, ry, sx, sy] = bagPositions[i];
          sbDummy.position.set(bx, by, bz);
          sbDummy.rotation.set(0, ry, 0);
          sbDummy.scale.set(sx, sy, 1.18);
          sbDummy.updateMatrix();
          bagInst.setMatrixAt(i, sbDummy.matrix);
          sbTint.setHex(bagShades[(i * 3 + bunkerIdx) % bagShades.length]);
          bagInst.setColorAt(i, sbTint);
        }
        bagInst.instanceMatrix.needsUpdate = true;
        if (bagInst.instanceColor) bagInst.instanceColor.needsUpdate = true;
        bagInst.computeBoundingSphere();
        sandbagGrp.add(bagInst);

        // Grounded Anatolian limestone boulders wedged along the base so the fortification blends into Akdamar's rocky soil
        const rockSkirtParts: THREE.BufferGeometry[] = [];
        for (let rk = 0; rk < 4; rk++) {
          const rFrac = (rk + 0.5) / 4;
          const rx = -span * 0.44 + rFrac * span * 0.88;
          const rz = (rk % 2 === 0 ? 1 : -1) * (depth * 0.46);
          const rockG = createOrganicGraniteGeo(0.2 + (rk % 2) * 0.05, 1, bunkerIdx * 2.1 + rk * 1.7);
          rockG.scale(1.25, 0.56, 0.95);
          rockSkirtParts.push(bakeTransform(rockG, [rx, 0.06, rz], [0.1, rk * 1.3, -0.08]));
        }
        const rockSkirtMesh = new THREE.Mesh(
          trackGeo(mergePartGeos(rockSkirtParts)),
          akdamarStoneMat ?? mossyRockMat
        );
        rockSkirtMesh.castShadow = true;
        rockSkirtMesh.receiveShadow = true;
        sandbagGrp.add(rockSkirtMesh);

        // Weathered wooden reinforcement stakes & top plank bracing the sandbag wall
        const stakeParts: THREE.BufferGeometry[] = [];
        for (const sx of [-span * 0.44, 0, span * 0.44]) {
          stakeParts.push(
            bakeTransform(
              new THREE.CylinderGeometry(0.055, 0.068, bh * 0.96, 7),
              [sx, bh * 0.48, -depth * 0.36],
              [0.08, 0, 0]
            ),
            bakeTransform(
              new THREE.CylinderGeometry(0.055, 0.068, bh * 0.96, 7),
              [sx, bh * 0.48, depth * 0.36],
              [-0.08, 0, 0]
            )
          );
        }
        const stakeMesh = new THREE.Mesh(trackGeo(mergePartGeos(stakeParts)), barkMat);
        stakeMesh.castShadow = true;
        stakeMesh.receiveShadow = true;
        sandbagGrp.add(stakeMesh);

        bGroup.add(sandbagGrp);
      } else {
      // =========================================================================
      // ULUDAĞ MODEL 3 (when isSnow): KÜTÜK BARİKATLAR VE ÇAM KÜTÜKLERİ
      // Bark-textured fallen pine trunks & stacked cut logs + heavy snow drifts + crystalline hanging icicles
      // =========================================================================
      const alongX = bw >= bd;
      const logLen = alongX ? bw : bd;
      const crossSpan = alongX ? bd : bw;
      const logR = Math.max(0.24, Math.min(0.4, crossSpan * 0.31));
      const embedY = isSnow ? 0.12 : 0;

      const logGeo = trackGeo(new THREE.CylinderGeometry(logR * 0.92, logR, logLen * 0.98, 16));
      if (alongX) {
        logGeo.rotateZ(Math.PI * 0.5);
      } else {
        logGeo.rotateX(Math.PI * 0.5);
      }

      const offsets: Array<[number, number, number]> = [
        [-logR * 0.86, logR * 0.88 - embedY, 0.015],
        [logR * 0.86, logR * 0.88 - embedY, -0.012],
        [0, Math.min(bh - logR * 0.85, logR * 2.34) - embedY * 0.6, 0.02],
      ];
      for (const [lat, ly, yawJit] of offsets) {
        const logMesh = new THREE.Mesh(logGeo, logMaterials);
        if (alongX) {
          logMesh.position.set(0, ly, lat);
        } else {
          logMesh.position.set(lat, ly, 0);
        }
        logMesh.rotation.y = yawJit;
        logMesh.castShadow = true;
        logMesh.receiveShadow = true;
        bGroup.add(logMesh);
      }

      if (isSnow) {
        // Cut shorter firewood/pine log end-stack tucked cleanly into the flank of the fallen trunk
        const cutLogGeo = trackGeo(new THREE.CylinderGeometry(logR * 0.58, logR * 0.62, logLen * 0.42, 12));
        if (alongX) cutLogGeo.rotateZ(Math.PI * 0.5);
        else cutLogGeo.rotateX(Math.PI * 0.5);
        for (const [endSign, latSign] of [
          [-0.24, 1],
          [0.24, -1],
        ]) {
          const cutLog = new THREE.Mesh(cutLogGeo, logMaterials);
          const posA = endSign * logLen;
          const posC = latSign * logR * 1.15;
          cutLog.position.set(alongX ? posA : posC, logR * 1.48 - embedY * 0.5, alongX ? posC : posA);
          cutLog.rotation.y = endSign * 0.16;
          cutLog.castShadow = true;
          cutLog.receiveShadow = true;
          bGroup.add(cutLog);
        }
      }

      const stakeH = bh * 0.94 + embedY;
      const stakeGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.078, stakeH, 8));
      const bandGeo = trackGeo(new THREE.TorusGeometry(logR * 1.15, 0.022, 6, 14));
      if (alongX) bandGeo.rotateY(Math.PI * 0.5);

      for (const endSign of [-0.36, 0.36]) {
        const posAlong = endSign * logLen;
        const band = new THREE.Mesh(bandGeo, forgedSteelMat);
        band.position.set(alongX ? posAlong : 0, logR * 1.4 - embedY * 0.5, alongX ? 0 : posAlong);
        band.scale.set(1.0, 1.35, 1.45);
        bGroup.add(band);

        for (const sideSign of [-1, 1]) {
          const stake = new THREE.Mesh(stakeGeo, isSnow ? frostedBarkMat : barkMat);
          const posCross = sideSign * Math.min(crossSpan * 0.46, logR * 1.72);
          if (alongX) {
            stake.position.set(posAlong, (stakeH - embedY * 2) * 0.5, posCross);
          } else {
            stake.position.set(posCross, (stakeH - embedY * 2) * 0.5, posAlong);
          }
          stake.castShadow = true;
          stake.receiveShadow = true;
          bGroup.add(stake);
        }
      }

      if (isSnow) {
        // Thick undulating wind-packed snow pillow heaped atop the pine logs + crystalline hanging icicles!
        const snowY = Math.min(bh - 0.06, logR * 2.95 - embedY * 0.4);
        const snowTop = new THREE.Mesh(
          trackGeo(new THREE.CapsuleGeometry(logR * 0.84, Math.max(0.2, logLen * 0.84), 6, 12)),
          snowCapMat
        );
        if (alongX) snowTop.rotation.z = Math.PI * 0.5;
        else snowTop.rotation.x = Math.PI * 0.5;
        snowTop.scale.set(1, 0.52, 1.08);
        snowTop.position.set(0, snowY, 0);
        snowTop.castShadow = true;
        snowTop.receiveShadow = true;
        bGroup.add(snowTop);

        // Hanging crystalline icicles along both edges of the snow-laden pine trunk
        const icCount = 12;
        const icInst = new THREE.InstancedMesh(unitIcicleGeo, icicleMat, icCount);
        const icDummy = new THREE.Object3D();
        for (let k = 0; k < icCount; k++) {
          const side = k < 6 ? -1 : 1;
          const t = (k % 6) / 5;
          const posA = -logLen * 0.42 + t * logLen * 0.84;
          const posC = side * (logR * 0.82);
          icDummy.position.set(
            alongX ? posA : posC,
            snowY - 0.14 - (k % 3) * 0.025,
            alongX ? posC : posA
          );
          icDummy.scale.set(0.85 + (k % 2) * 0.25, 0.78 + ((k * 5) % 4) * 0.18, 0.85);
          icDummy.updateMatrix();
          icInst.setMatrixAt(k, icDummy.matrix);
        }
        icInst.instanceMatrix.needsUpdate = true;
        bGroup.add(icInst);

        addSnowBaseDrift(bGroup, bw, bd, false, bunkerIdx);
      }
      }
    } else if (b.kind === 'crate') {
      if (isAkdamar) {
        // =========================================================================
        // AKDAMAR 3D COVER C: 3-TIER STACKED SOLID OLIVE-DRAB MILITARY AMMO CRATES
        // Recessed stenciled olive wood panels, mitered timber cleats, forged steel
        // corner guards, hinged lid latches & folded steel carry handles grounded at y = 0!
        // =========================================================================
        const crateCoreParts: THREE.BufferGeometry[] = [];
        const crateCleatParts: THREE.BufferGeometry[] = [];
        const crateMetalParts: THREE.BufferGeometry[] = [];

        const tierCount = 3;
        const tierH = bh / tierCount;
        const tierSpecs: Array<[number, number, number, number, number]> = [
          [0, 0, 0.0, 1.0, 1.0],
          [0.03, -0.02, 0.055, 0.96, 0.95],
          [-0.02, 0.02, -0.075, 0.92, 0.9],
        ];

        for (let t = 0; t < tierCount; t++) {
          const [ox, oz, ry, sw, sd] = tierSpecs[t];
          const cw = bw * sw;
          const cd = bd * sd;
          const ch = tierH * 0.96;
          const cy = (t + 0.5) * tierH - 0.018;

          const cosR = Math.cos(ry);
          const sinR = Math.sin(ry);
          const place = (g: THREE.BufferGeometry, lx: number, ly: number, lz: number) =>
            bakeTransform(
              g,
              [ox + lx * cosR - lz * sinR, cy + ly, oz + lx * sinR + lz * cosR],
              [0, ry, 0]
            );

          // Main olive-drab stenciled wood body
          crateCoreParts.push(place(new THREE.BoxGeometry(cw * 0.94, ch * 0.88, cd * 0.94), 0, 0, 0));

          // Raised overhanging lid & bottom cleats (authentic military crate silhouette!)
          crateCleatParts.push(
            place(new THREE.BoxGeometry(cw, 0.048, cd), 0, ch * 0.45, 0),
            place(new THREE.BoxGeometry(cw * 0.98, 0.045, cd * 0.98), 0, -ch * 0.45, 0),
            // Raised vertical end battens
            place(new THREE.BoxGeometry(0.065, ch * 0.92, cd * 0.98), -cw * 0.46, 0, 0),
            place(new THREE.BoxGeometry(0.065, ch * 0.92, cd * 0.98), cw * 0.46, 0, 0)
          );

          // Forged steel corner reinforcement plates, front hinged lid clasps & side carry handles
          for (const sx of [-cw * 0.48, cw * 0.48]) {
            for (const sz of [-cd * 0.48, cd * 0.48]) {
              crateMetalParts.push(
                place(new THREE.BoxGeometry(0.075, 0.07, 0.075), sx, ch * 0.45, sz),
                place(new THREE.BoxGeometry(0.075, 0.07, 0.075), sx, -ch * 0.45, sz)
              );
            }
            // Side carry handle bar
            crateMetalParts.push(
              place(new THREE.BoxGeometry(0.04, 0.032, cd * 0.34), sx * 1.03, 0.02, 0)
            );
          }
          // Front & back steel lid latch clasps
          for (const sz of [-cd * 0.49, cd * 0.49]) {
            for (const lx of [-cw * 0.24, cw * 0.24]) {
              crateMetalParts.push(place(new THREE.BoxGeometry(0.055, 0.11, 0.035), lx, ch * 0.3, sz));
            }
          }
        }

        const coreMesh = new THREE.Mesh(
          trackGeo(mergePartGeos(crateCoreParts)),
          akAmmoCrateMat ?? crateMat
        );
        coreMesh.castShadow = true;
        coreMesh.receiveShadow = true;
        bGroup.add(coreMesh);

        const cleatMesh = new THREE.Mesh(
          trackGeo(mergePartGeos(crateCleatParts)),
          akAmmoCrateMat ?? crateMat
        );
        cleatMesh.castShadow = true;
        cleatMesh.receiveShadow = true;
        bGroup.add(cleatMesh);

        const metalMesh = new THREE.Mesh(trackGeo(mergePartGeos(crateMetalParts)), forgedSteelMat);
        metalMesh.castShadow = true;
        metalMesh.receiveShadow = true;
        bGroup.add(metalMesh);
      } else {
      // =========================================================================
      // ULUDAĞ MODEL 2B (when isSnow): ÜST ÜSTE YIĞILMIŞ AHŞAP KAYAK SANDIKLARI
      // Stacked alpine wooden ski-equipment crates with icy roughness, neon paint splatters, strapped skis & snow caps
      // =========================================================================
      const alongX = bw >= bd;
      const span = alongX ? bw : bd;
      const depth = Math.max(0.55, alongX ? bd : bw);
      const crateGrp = new THREE.Group();
      if (!alongX) crateGrp.rotation.y = Math.PI * 0.5;
      const embedY = isSnow ? 0.1 : 0;

      const buildRealisticCrate = (
        cx: number,
        cy: number,
        cz: number,
        cw: number,
        ch: number,
        cd: number,
        ry = 0,
        addSnowCap = true
      ) => {
        const cg = new THREE.Group();
        cg.position.set(cx, cy, cz);
        cg.rotation.y = ry;

        const core = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(cw - 0.06, ch - 0.08, cd - 0.06)),
          isSnow ? skiCrateMat : crateMat
        );
        core.castShadow = true;
        core.receiveShadow = true;
        cg.add(core);

        const frameParts: THREE.BufferGeometry[] = [];
        const bT = 0.06;
        for (const sy of [-ch * 0.46, ch * 0.46]) {
          frameParts.push(
            bakeTransform(new THREE.BoxGeometry(cw, bT, bT), [0, sy, cd * 0.47]),
            bakeTransform(new THREE.BoxGeometry(cw, bT, bT), [0, sy, -cd * 0.47]),
            bakeTransform(new THREE.BoxGeometry(bT, bT, cd), [cw * 0.47, sy, 0]),
            bakeTransform(new THREE.BoxGeometry(bT, bT, cd), [-cw * 0.47, sy, 0])
          );
        }
        for (const sx of [-cw * 0.47, cw * 0.47]) {
          for (const sz of [-cd * 0.47, cd * 0.47]) {
            frameParts.push(bakeTransform(new THREE.BoxGeometry(bT, ch, bT), [sx, 0, sz]));
          }
        }
        const diagLen = Math.hypot(cw * 0.82, ch * 0.78);
        const diagAng = Math.atan2(ch * 0.78, cw * 0.82);
        frameParts.push(
          bakeTransform(new THREE.BoxGeometry(diagLen, 0.055, 0.03), [0, 0, cd * 0.48], [0, 0, diagAng]),
          bakeTransform(new THREE.BoxGeometry(diagLen, 0.055, 0.03), [0, 0, -cd * 0.48], [0, 0, -diagAng])
        );
        const frameMesh = new THREE.Mesh(trackGeo(mergePartGeos(frameParts)), darkTimberTrimMat);
        frameMesh.castShadow = true;
        frameMesh.receiveShadow = true;
        cg.add(frameMesh);

        const metalParts: THREE.BufferGeometry[] = [];
        for (const sx of [-cw * 0.48, cw * 0.48]) {
          for (const sy of [-ch * 0.46, ch * 0.46]) {
            for (const sz of [-cd * 0.48, cd * 0.48]) {
              metalParts.push(bakeTransform(new THREE.BoxGeometry(0.11, 0.11, 0.11), [sx, sy, sz]));
            }
          }
        }
        for (const sz of [-cd * 0.495, cd * 0.495]) {
          metalParts.push(
            bakeTransform(new THREE.BoxGeometry(0.06, 0.14, 0.03), [-cw * 0.22, ch * 0.36, sz]),
            bakeTransform(new THREE.BoxGeometry(0.06, 0.14, 0.03), [cw * 0.22, ch * 0.36, sz])
          );
        }
        const metalMesh = new THREE.Mesh(trackGeo(mergePartGeos(metalParts)), forgedSteelMat);
        cg.add(metalMesh);

        if (isSnow && addSnowCap) {
          // Sculpted rounded snow drift cap crowning the wooden ski crate lid
          const snowLid = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(cw * 0.97, 0.11, cd * 0.97)),
            snowCapMat
          );
          snowLid.position.y = ch * 0.5 + 0.045;
          snowLid.receiveShadow = true;
          cg.add(snowLid);

          const snowCrest = new THREE.Mesh(
            trackGeo(new THREE.CapsuleGeometry(Math.min(cw, cd) * 0.24, Math.max(0.12, cw * 0.44), 4, 8)),
            snowCapMat
          );
          snowCrest.rotation.z = Math.PI * 0.5;
          snowCrest.scale.set(1.0, 0.42, 1.15);
          snowCrest.position.set(0, ch * 0.5 + 0.08, 0);
          snowCrest.receiveShadow = true;
          cg.add(snowCrest);
        }
        crateGrp.add(cg);
      };

      const skidH = 0.11;
      for (const sx of [-span * 0.38, 0, span * 0.38]) {
        const skid = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.12, skidH + embedY, depth * 0.92)),
          darkTimberTrimMat
        );
        skid.position.set(sx, (skidH - embedY) * 0.5, 0);
        skid.receiveShadow = true;
        crateGrp.add(skid);
      }

      if (b.tall || isSnow) {
        // Multi-tier stacked wooden ski-equipment crates fitting exact hitbox (span x depth x bh)
        const lowerH = (bh - skidH) * 0.56;
        const upperH = (bh - skidH) * 0.44;
        buildRealisticCrate(
          -span * 0.24,
          skidH - embedY * 0.4 + lowerH * 0.5,
          0,
          span * 0.48,
          lowerH,
          depth * 0.92,
          0.02,
          !isSnow
        );
        buildRealisticCrate(
          span * 0.24,
          skidH - embedY * 0.4 + lowerH * 0.5,
          0.02,
          span * 0.48,
          lowerH,
          depth * 0.9,
          -0.03,
          true
        );
        buildRealisticCrate(
          -span * 0.08,
          skidH - embedY * 0.4 + lowerH + upperH * 0.5,
          -0.02,
          span * 0.62,
          upperH,
          depth * 0.84,
          0.05,
          true
        );

        if (isSnow) {
          // Pair of carved alpine skis strapped snugly against the stacked ski crate side (inside hitbox!)
          const skiH = bh * 0.98;
          const skiGeo = trackGeo(new THREE.BoxGeometry(0.1, skiH, 0.022));
          for (let sk = 0; sk < 2; sk++) {
            const ski = new THREE.Mesh(skiGeo, sk === 0 ? alpineSkiMat : skiPoleCapMat);
            ski.position.set(span * 0.36 + sk * 0.11, skiH * 0.5 - 0.06, depth * 0.45);
            ski.rotation.set(-0.08, 0, sk === 0 ? 0.04 : -0.05);
            ski.castShadow = true;
            crateGrp.add(ski);
          }
        }
      } else {
        const crateH = bh - skidH;
        buildRealisticCrate(
          -span * 0.24,
          skidH + crateH * 0.5,
          0.02,
          span * 0.52,
          crateH,
          depth * 0.94,
          0.03
        );
        buildRealisticCrate(
          span * 0.26,
          skidH + crateH * 0.44,
          -0.03,
          span * 0.46,
          crateH * 0.88,
          depth * 0.88,
          -0.05
        );
      }
      bGroup.add(crateGrp);
      if (isSnow) addSnowBaseDrift(bGroup, bw, bd, false, bunkerIdx);
      }
    } else if (b.kind === 'barrel') {
      // =========================================================================
      // ULUDAĞ MODEL 4A (when isSnow): DAĞ EKİPMAN VARİLLERİ (DONMUŞ KARLI METAL YAKIT VARİLLERİ)
      // Cluster of 3 frosted snow-covered fuel drums packed tightly within exact circular hitbox r = bw * 0.5
      // =========================================================================
      const clusterR = bw * 0.5;
      const drumR = Math.min(0.45, clusterR * 0.46);
      const offsetDist = Math.min(clusterR - drumR * 1.02, drumR * 1.06);
      const embedY = isSnow ? 0.13 : isAkdamar ? 0.035 : 0;
      const drumOffsets: Array<[number, number, number, number]> = [
        [-offsetDist * 0.86, -offsetDist * 0.52, 1.0, 0],
        [offsetDist * 0.86, -offsetDist * 0.48, 0.96, 1],
        [0, offsetDist * 0.92, 1.02, 2],
      ];
      const drumGeo = trackGeo(new THREE.CylinderGeometry(drumR, drumR, bh + embedY, 14));
      const steelRimParts: THREE.BufferGeometry[] = [];
      const snowCapParts: THREE.BufferGeometry[] = [];
      const icicleParts: THREE.BufferGeometry[] = [];

      for (const [ox, oz, hScale, matIdx] of drumOffsets) {
        const dH = bh * hScale;
        const dMat = isSnow
          ? frostedFuelMats[(matIdx + bunkerIdx) % frostedFuelMats.length]
          : matIdx === 1
            ? barrelBlueMat
            : barrelMat;

        const drum = new THREE.Mesh(drumGeo, dMat);
        drum.scale.y = (dH + embedY) / (bh + embedY);
        drum.position.set(ox, (dH - embedY) * 0.5, oz);
        drum.rotation.y = (matIdx * 1.9 + bunkerIdx) * 0.7;
        drum.castShadow = true;
        drum.receiveShadow = true;
        bGroup.add(drum);

        for (const hy of [0.32, 0.68]) {
          steelRimParts.push(
            bakeTransform(
              new THREE.TorusGeometry(drumR + 0.015, 0.02, 5, 14),
              [ox, dH * hy - embedY * 0.35, oz],
              [Math.PI * 0.5, 0, 0]
            )
          );
        }
        steelRimParts.push(
          bakeTransform(
            new THREE.TorusGeometry(drumR, 0.024, 5, 14),
            [ox, dH - embedY * 0.15, oz],
            [Math.PI * 0.5, 0, 0]
          ),
          bakeTransform(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 6), [
            ox + drumR * 0.4,
            dH - embedY * 0.15 + 0.01,
            oz + drumR * 0.16,
          ])
        );

        if (isSnow) {
          snowCapParts.push(
            bakeTransform(new THREE.CylinderGeometry(drumR * 0.88, drumR * 1.03, 0.11, 12), [
              ox,
              dH - embedY * 0.15 + 0.045,
              oz,
            ])
          );
          const domeG = new THREE.SphereGeometry(drumR * 0.88, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
          domeG.scale(1.0, 0.34, 1.0);
          snowCapParts.push(bakeTransform(domeG, [ox, dH - embedY * 0.15 + 0.09, oz]));

          for (let ic = 0; ic < 3; ic++) {
            const icAng = ic * 2.1 + matIdx * 1.1;
            const icG = new THREE.ConeGeometry(0.018, 0.18 + (ic % 2) * 0.05, 4);
            icG.rotateX(Math.PI);
            icicleParts.push(
              bakeTransform(icG, [
                ox + Math.cos(icAng) * (drumR + 0.01),
                dH - embedY * 0.15 - 0.09,
                oz + Math.sin(icAng) * (drumR + 0.01),
              ])
            );
          }
        }
      }
      if (steelRimParts.length > 0) {
        const rimMesh = new THREE.Mesh(
          trackGeo(mergePartGeos(steelRimParts)),
          isSnow ? forgedSteelMat : barrelRimMat
        );
        bGroup.add(rimMesh);
      }
      if (snowCapParts.length > 0) {
        const snowMesh = new THREE.Mesh(trackGeo(mergePartGeos(snowCapParts)), snowCapMat);
        snowMesh.receiveShadow = true;
        bGroup.add(snowMesh);
      }
      if (icicleParts.length > 0) {
        bGroup.add(new THREE.Mesh(trackGeo(mergePartGeos(icicleParts)), icicleMat));
      }
      if (isSnow) addSnowBaseDrift(bGroup, bw, bd, true, bunkerIdx);
      if (isAkdamar) {
        // Leaning weathered wooden shipping pallet resting cleanly against the outdoor steel oil drums
        const leanPalletParts: THREE.BufferGeometry[] = [];
        const pW = Math.min(1.12, bw * 0.72);
        const pH = bh * 0.88;
        const pZ = clusterR * 0.72;
        for (let sl = 0; sl < 5; sl++) {
          const sy = 0.09 + sl * ((pH - 0.14) / 4);
          leanPalletParts.push(
            bakeTransform(new THREE.BoxGeometry(pW, 0.11, 0.032), [0, sy, pZ - sy * 0.24], [-0.24, 0, 0])
          );
        }
        for (const sx of [-pW * 0.42, 0, pW * 0.42]) {
          leanPalletParts.push(
            bakeTransform(new THREE.BoxGeometry(0.065, pH, 0.055), [sx, pH * 0.48, pZ - pH * 0.12 - 0.035], [-0.24, 0, 0])
          );
        }
        const leanPalletMesh = new THREE.Mesh(
          trackGeo(mergePartGeos(leanPalletParts)),
          akTimberBarricadeMat ?? crateMat
        );
        leanPalletMesh.castShadow = true;
        leanPalletMesh.receiveShadow = true;
        bGroup.add(leanPalletMesh);
      }
    } else if (b.kind === 'concrete') {
      if (isAkdamar) {
        // =========================================================================
        // AKDAMAR MODEL 1: KIZIL-KAHVE YONTMA TAŞ DUVAR (Carved Red-Brown Anatolian Tuff Stone Wall)
        // Stepped stone plinth, multi-course ashlar tuff wall, corner quoins & bevelled stone coping cap
        // =========================================================================
        const wallParts: THREE.BufferGeometry[] = [];
        const trimParts: THREE.BufferGeometry[] = [];
        const mainH = bh * 0.86;
        // Projecting weathered base plinth
        trimParts.push(
          bakeTransform(new THREE.BoxGeometry(bw * 1.03, 0.18, bd * 1.08), [0, 0.09, 0])
        );
        // Main red-brown cut tuff stone masonry wall
        wallParts.push(
          bakeTransform(new THREE.BoxGeometry(bw * 0.98, mainH, bd * 0.96), [0, 0.12 + mainH * 0.5, 0])
        );
        // Sculpted corner stone pilasters / quoins & horizontal ochre frieze trim
        const alongX = bw >= bd;
        const endOff = (alongX ? bw : bd) * 0.46;
        for (const s of [-1, 1]) {
          trimParts.push(
            bakeTransform(
              new THREE.BoxGeometry(alongX ? 0.24 : bw * 1.04, mainH * 0.94, alongX ? bd * 1.04 : 0.24),
              [alongX ? s * endOff : 0, 0.12 + mainH * 0.47, alongX ? 0 : s * endOff]
            )
          );
        }
        // Bevelled stone coping slab capping the wall
        trimParts.push(
          bakeTransform(new THREE.BoxGeometry(bw * 1.04, bh * 0.12, bd * 1.08), [0, mainH + 0.14, 0])
        );

        const wallMesh = new THREE.Mesh(trackGeo(mergePartGeos(wallParts)), akdamarStoneMat);
        wallMesh.castShadow = true;
        wallMesh.receiveShadow = true;
        bGroup.add(wallMesh);

        const trimMesh = new THREE.Mesh(trackGeo(mergePartGeos(trimParts)), akdamarFriezeMat);
        trimMesh.castShadow = true;
        trimMesh.receiveShadow = true;
        bGroup.add(trimMesh);

        // Vibrant multi-colored paintball splatter bursts across foreground brick/stone bunker faces
        addAkdamarCoverPaintSplatters(bGroup, bw * 0.98, mainH, bd * 0.96, bunkerIdx + 3);
      } else {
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
      }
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
    skyGroup,
    skyTexture,
    update: arenaUpdate,
    dispose: () => {
      const geoSet = new Set<THREE.BufferGeometry>(geometries);
      const matSet = new Set<THREE.Material>(materials);
      const texSet = new Set<THREE.Texture>(textures);

      // Traverse scene graph to catch every InstancedMesh buffer & any untracked geometry/material/texture
      group.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) {
          obj.dispose();
        }
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) {
          geoSet.add(mesh.geometry);
        }
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            matSet.add(m);
            const std = m as THREE.MeshStandardMaterial;
            if (std.map) texSet.add(std.map);
            if (std.bumpMap) texSet.add(std.bumpMap);
            if (std.roughnessMap) texSet.add(std.roughnessMap);
            if (std.normalMap) texSet.add(std.normalMap);
            if (std.alphaMap) texSet.add(std.alphaMap);
            if (std.emissiveMap) texSet.add(std.emissiveMap);
            if (std.aoMap) texSet.add(std.aoMap);
          }
        }
      });

      for (const g of geoSet) g.dispose();
      for (const m of matSet) m.dispose();
      for (const t of texSet) t.dispose();
      group.clear();
    },
  };
}

