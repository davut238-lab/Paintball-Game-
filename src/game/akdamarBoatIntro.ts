import * as THREE from 'three';

export interface BoatIntroState {
  elapsed: number;
  duration: number;
  progress: number;
  throttle: number;
  title: string;
  subtitle: string;
  done: boolean;
}

const _camPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _quat = new THREE.Quaternion();
const _lookQuat = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
const _mat4 = new THREE.Matrix4();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function createPierWoodTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#7c5a3c';
  ctx.fillRect(0, 0, 512, 512);

  // Horizontal weathered Anatolian pier planks
  const plankCount = 12;
  const plankH = 512 / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const y = i * plankH;
    const shade = (i % 3) * 8 - 8;
    ctx.fillStyle = `rgb(${124 + shade}, ${92 + shade}, ${64 + shade})`;
    ctx.fillRect(0, y + 2, 512, plankH - 3);

    // Wood grain streaks
    ctx.strokeStyle = 'rgba(42, 28, 16, 0.24)';
    ctx.lineWidth = 1.4;
    for (let g = 0; g < 6; g++) {
      ctx.beginPath();
      const gy = y + 5 + g * ((plankH - 8) / 6);
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + ((i + g) % 2 ? 2.5 : -2.5), 340, gy - 2, 512, gy);
      ctx.stroke();
    }

    // Plank gap shadow & bolt heads
    ctx.fillStyle = 'rgba(22, 14, 8, 0.72)';
    ctx.fillRect(0, y, 512, 2.5);
    ctx.fillStyle = '#36302b';
    for (const bx of [24, 256, 488]) {
      ctx.beginPath();
      ctx.arc(bx, y + plankH * 0.5, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 5.5);
  tex.anisotropy = anisotropy;
  return tex;
}

function createPierSignTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  // Deep Lake Van nautical blue sign board with white trim
  ctx.fillStyle = '#0f3c5c';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 172);

  // Subtle turquoise wave accent
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(24, 142, 464, 8);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GEVAŞ İSKELESİ', 256, 68);

  ctx.fillStyle = '#bae6fd';
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('AKDAMAR ADASI · MOTOR SEFERLERİ', 256, 114);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createTurkishFlagTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 170;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#dc1420';
  ctx.fillRect(0, 0, 256, 170);

  // Crescent
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(98, 85, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dc1420';
  ctx.beginPath();
  ctx.arc(109, 85, 30.5, 0, Math.PI * 2);
  ctx.fill();

  // 5-pointed star
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  const cx = 148;
  const cy = 85;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 18 : 7.2;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createWakeFoamTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, 'rgba(240, 252, 255, 0.92)');
  grad.addColorStop(0.35, 'rgba(215, 245, 255, 0.56)');
  grad.addColorStop(0.75, 'rgba(180, 232, 248, 0.18)');
  grad.addColorStop(1.0, 'rgba(160, 224, 244, 0.0)');
  ctx.fillStyle = grad;

  // V-shaped frothy twin wake trails
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(128 + side * 10, 0);
    ctx.lineTo(128 + side * 26, 0);
    ctx.lineTo(128 + side * 124, 512);
    ctx.lineTo(128 + side * 62, 512);
    ctx.closePath();
    ctx.fill();
  }

  // Soft frothy bubbles along the wake
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  for (let i = 0; i < 120; i++) {
    const t = Math.random();
    const side = i % 2 === 0 ? -1 : 1;
    const spread = 14 + t * 92 + (Math.random() - 0.5) * 26;
    const r = 2 + Math.random() * 5 * (1 - t * 0.5);
    ctx.beginPath();
    ctx.arc(128 + side * spread, t * 490, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

interface SeagullRuntime {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  radius: number;
  speed: number;
  phase: number;
}

/**
 * Self-contained 3D First-Person Cinematic Sequence:
 * 1. Gevaş İskelesi'nde tekneye biniş
 * 2. Van Gölü üzerinde Akdamar Adası'na tekne yolculuğu
 * 3. Akdamar Adası iskelesine yanaşma ve 3D paintball sahasına çıkış
 *
 * Renders inside PaintballEngine's exact scene so it shares the 360° Akdamar + karlı Artos Dağı
 * panorama skybox, Lake Van turquoise water, lighting, and 3D Akdamar Island seamlessly!
 */
export class AkdamarBoatIntro {
  public readonly group = new THREE.Group();
  public readonly duration = 13.5;

  private readonly waterY = -2.35; // Exact match with Akdamar Lake Van water level in threeModels.ts
  private readonly startBoatZ = 104;
  private readonly dockBoatZ = 33.5;

  private elapsed = 0;
  private lookOffsetYaw = 0;
  private lookOffsetPitch = 0;

  private boatGroup = new THREE.Group();
  private wakeMesh: THREE.Mesh;
  private wakeMat: THREE.MeshBasicMaterial;
  private wakeTex: THREE.CanvasTexture;
  private sternFlag: THREE.Mesh;
  private pierFlag: THREE.Mesh;
  private seagulls: SeagullRuntime[] = [];

  private trackedGeos: THREE.BufferGeometry[] = [];
  private trackedMats: THREE.Material[] = [];
  private trackedTexs: THREE.Texture[] = [];

  constructor(anisotropy: number) {
    this.group.name = 'AkdamarBoatIntroGroup';

    const woodTex = this.trackTex(createPierWoodTexture(anisotropy));
    const signTex = this.trackTex(createPierSignTexture(anisotropy));
    const flagTex = this.trackTex(createTurkishFlagTexture(anisotropy));
    this.wakeTex = this.trackTex(createWakeFoamTexture(anisotropy));

    const pierDeckMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.88,
        metalness: 0.02,
      })
    );
    const darkTimberMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4b3523,
        roughness: 0.92,
        metalness: 0.04,
      })
    );
    const stoneQuayMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9b826d,
        roughness: 0.92,
        metalness: 0.02,
      })
    );
    const hullWhiteMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.34,
        metalness: 0.06,
      })
    );
    const hullBlueMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0e6b9c,
        roughness: 0.38,
        metalness: 0.12,
      })
    );
    const boatWoodMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8d5b34,
        roughness: 0.72,
        metalness: 0.04,
      })
    );
    const steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.32,
        metalness: 0.78,
      })
    );
    const canopyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f4c75,
        roughness: 0.78,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    );
    const glassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        roughness: 0.12,
        metalness: 0.25,
        transparent: true,
        opacity: 0.45,
      })
    );
    const ropeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc8ae7d,
        roughness: 0.95,
        metalness: 0.0,
      })
    );
    const flagMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: flagTex,
        roughness: 0.65,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    );

    // ------------------------------------------------------------------
    // 1. GEVAŞ İSKELESİ (South Shore Wooden Pier + Stone Quay + Signboard)
    // ------------------------------------------------------------------
    const pierGroup = new THREE.Group();
    const deckY = this.waterY + 1.05; // ~1.05m above Lake Van water
    const pierStartZ = 123;
    const pierEndZ = 100;
    const pierLen = pierStartZ - pierEndZ; // 23m
    const pierCenterZ = (pierStartZ + pierEndZ) * 0.5;
    const pierW = 4.6;

    // Stone coastal embankment at Gevaş shore behind the pier
    const quayStone = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(26, 3.2, 16)),
      stoneQuayMat
    );
    quayStone.position.set(0, this.waterY + 0.3, pierStartZ + 7.5);
    quayStone.receiveShadow = true;
    pierGroup.add(quayStone);

    // Main weathered wooden plank pier deck
    const deckMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(pierW, 0.24, pierLen)),
      pierDeckMat
    );
    deckMesh.position.set(0, deckY, pierCenterZ);
    deckMesh.receiveShadow = true;
    deckMesh.castShadow = true;
    pierGroup.add(deckMesh);

    // Side timber stringers + driven pilings + mooring bollards
    const pilingGeo = this.trackGeo(new THREE.CylinderGeometry(0.15, 0.17, 3.6, 10));
    const bollardGeo = this.trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.45, 10));
    const ropeCoilGeo = this.trackGeo(new THREE.TorusGeometry(0.24, 0.045, 8, 16));
    for (let pz = pierEndZ + 1; pz <= pierStartZ - 1; pz += 3.6) {
      for (const sx of [-pierW * 0.45, pierW * 0.45]) {
        const piling = new THREE.Mesh(pilingGeo, darkTimberMat);
        piling.position.set(sx, deckY - 1.2, pz);
        piling.castShadow = true;
        pierGroup.add(piling);
      }
      // Alternating bollards & guard posts
      const bollard = new THREE.Mesh(bollardGeo, steelMat);
      bollard.position.set(pierW * 0.42, deckY + 0.3, pz);
      pierGroup.add(bollard);
    }
    // Coiled mooring rope beside the boarding spot
    const ropeCoil = new THREE.Mesh(ropeCoilGeo, ropeMat);
    ropeCoil.rotation.x = Math.PI * 0.5;
    ropeCoil.position.set(1.55, deckY + 0.17, 106.5);
    pierGroup.add(ropeCoil);

    // Left railing posts & timber handrail along Gevaş Pier
    for (let pz = pierEndZ + 1.5; pz <= pierStartZ - 1; pz += 3.2) {
      const post = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.12, 1.05, 0.12)),
        darkTimberMat
      );
      post.position.set(-pierW * 0.46, deckY + 0.62, pz);
      pierGroup.add(post);
    }
    const leftRail = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.1, 0.08, pierLen - 1.5)),
      darkTimberMat
    );
    leftRail.position.set(-pierW * 0.46, deckY + 1.1, pierCenterZ);
    pierGroup.add(leftRail);

    // Painted "GEVAŞ İSKELESİ · AKDAMAR ADASI" Wooden Welcome Signboard
    const signPostGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 3.3, 8));
    for (const sx of [-1.85, 1.85]) {
      const sp = new THREE.Mesh(signPostGeo, darkTimberMat);
      sp.position.set(sx, deckY + 1.65, 114.2);
      pierGroup.add(sp);
    }
    const signBoard = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.85, 1.12, 0.12)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          map: signTex,
          roughness: 0.48,
          metalness: 0.08,
        })
      )
    );
    signBoard.position.set(0, deckY + 2.95, 114.2);
    pierGroup.add(signBoard);

    // Pier Turkish Flagpole on the left head of Gevaş Pier
    const poleMesh = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.05, 0.07, 5.2, 8)),
      steelMat
    );
    poleMesh.position.set(-2.1, deckY + 2.6, 102);
    pierGroup.add(poleMesh);

    this.pierFlag = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(1.5, 1.0, 8, 2)), flagMat);
    this.pierFlag.position.set(-1.32, deckY + 4.55, 102);
    pierGroup.add(this.pierFlag);

    this.group.add(pierGroup);

    // ------------------------------------------------------------------
    // 2. AKDAMAR ADASI VARIŞ İSKELESİ (Landing Dock on Island South Shore)
    // ------------------------------------------------------------------
    const islandDock = new THREE.Group();
    const dockDeck = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(5.2, 0.28, 11.5)),
      pierDeckMat
    );
    dockDeck.position.set(0, deckY + 0.05, 29.5);
    dockDeck.receiveShadow = true;
    islandDock.add(dockDeck);

    for (let dz = 24.5; dz <= 34.5; dz += 3.2) {
      for (const sx of [-2.2, 2.2]) {
        const dp = new THREE.Mesh(pilingGeo, darkTimberMat);
        dp.position.set(sx, deckY - 1.15, dz);
        islandDock.add(dp);
      }
    }
    // Stone stairs climbing from the Akdamar landing jetty up to the island courtyard
    for (let st = 0; st < 6; st++) {
      const step = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(4.4, 0.36, 1.4)),
        stoneQuayMat
      );
      step.position.set(0, deckY + 0.12 + st * 0.24, 23.6 - st * 1.15);
      step.receiveShadow = true;
      islandDock.add(step);
    }
    this.group.add(islandDock);

    // ------------------------------------------------------------------
    // 3. VAN GÖLÜ GEZİ TEKNESİ (12-Part Composite Procedural 3D Boat!)
    //    Faces -Z (bow pointing directly toward Akdamar Island!)
    // ------------------------------------------------------------------
    // Primary lower hull (beveled tapered boat body)
    const hullShape = new THREE.Shape();
    hullShape.moveTo(0, -4.4); // Sharp prow (will point toward -Z after rotation)
    hullShape.quadraticCurveTo(1.55, -2.5, 1.65, 0.8);
    hullShape.lineTo(1.48, 3.8);
    hullShape.lineTo(-1.48, 3.8);
    hullShape.lineTo(-1.65, 0.8);
    hullShape.quadraticCurveTo(-1.55, -2.5, 0, -4.4);

    const hullExtrudeGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(hullShape, {
        depth: 0.95,
        bevelEnabled: true,
        bevelThickness: 0.14,
        bevelSize: 0.12,
        bevelSegments: 2,
      })
    );
    hullExtrudeGeo.rotateX(Math.PI * 0.5);
    const hullMain = new THREE.Mesh(hullExtrudeGeo, hullWhiteMat);
    hullMain.position.set(0, 0.72, 0);
    hullMain.castShadow = true;
    hullMain.receiveShadow = true;
    this.boatGroup.add(hullMain);

    // Van Gölü turquoise-blue painted lower hull band
    const blueStripeGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(hullShape, {
        depth: 0.38,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.08,
        bevelSegments: 1,
      })
    );
    blueStripeGeo.rotateX(Math.PI * 0.5);
    const blueStripe = new THREE.Mesh(blueStripeGeo, hullBlueMat);
    blueStripe.position.set(0, 0.14, 0);
    blueStripe.scale.set(1.01, 1, 1.01);
    this.boatGroup.add(blueStripe);

    // Wooden interior deck floor
    const boatFloor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.65, 0.12, 6.4)),
      boatWoodMat
    );
    boatFloor.position.set(0, 0.52, 0.25);
    boatFloor.receiveShadow = true;
    this.boatGroup.add(boatFloor);

    // Raised wooden foredeck bow platform
    const bowDeck = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(1.42, 2.35, 4)),
      boatWoodMat
    );
    bowDeck.rotation.set(-Math.PI * 0.5, Math.PI * 0.25, 0);
    bowDeck.scale.set(1.05, 1.0, 0.14);
    bowDeck.position.set(0, 0.96, -2.85);
    this.boatGroup.add(bowDeck);

    // Side wooden passenger benches & gunwale trim rails
    for (const sx of [-1.18, 1.18]) {
      const bench = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.46, 0.1, 4.4)),
        boatWoodMat
      );
      bench.position.set(sx, 0.92, 0.55);
      this.boatGroup.add(bench);

      const gunwale = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.16, 0.32, 6.1)),
        darkTimberMat
      );
      gunwale.position.set(sx * 1.24, 1.06, 0.35);
      this.boatGroup.add(gunwale);
    }

    // Helm console + glazed windshield + brass steering wheel (positioned slightly aft of camera)
    const helmConsole = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.45, 0.95, 0.72)),
      hullWhiteMat
    );
    helmConsole.position.set(0, 1.02, -1.25);
    this.boatGroup.add(helmConsole);

    const windshield = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.65, 0.62, 0.06)),
      glassMat
    );
    windshield.position.set(0, 1.68, -1.48);
    windshield.rotation.x = 0.28;
    this.boatGroup.add(windshield);

    const steeringWheel = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.22, 0.025, 8, 18)),
      steelMat
    );
    steeringWheel.position.set(0.28, 1.38, -0.88);
    steeringWheel.rotation.x = -0.35;
    this.boatGroup.add(steeringWheel);

    // Sun Canopy overhead stanchions & canvas roof (tall enough so FPS camera has 100% open sky/mountain view!)
    const stanchionGeo = this.trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 2.05, 8));
    for (const sx of [-1.34, 1.34]) {
      for (const sz of [-0.6, 2.4]) {
        const pole = new THREE.Mesh(stanchionGeo, steelMat);
        pole.position.set(sx, 2.05, sz);
        this.boatGroup.add(pole);
      }
    }
    const canopyRoof = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.85, 0.08, 3.35)),
      canopyMat
    );
    canopyRoof.position.set(0, 3.08, 0.9);
    this.boatGroup.add(canopyRoof);

    // Red-and-white lifebuoy mounted on the starboard rail
    const lifebuoy = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.32, 0.09, 10, 20)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          roughness: 0.45,
          metalness: 0.05,
        })
      )
    );
    lifebuoy.rotation.y = Math.PI * 0.5;
    lifebuoy.position.set(1.52, 1.1, 1.25);
    this.boatGroup.add(lifebuoy);

    // Paintball gear crate & HPA tanks sitting in the bow (storytelling connection to the match!)
    const gearCrate = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.86, 0.48, 0.62)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x4d5d3f,
          roughness: 0.82,
          metalness: 0.08,
        })
      )
    );
    gearCrate.position.set(-0.52, 0.82, -2.05);
    gearCrate.rotation.y = 0.22;
    this.boatGroup.add(gearCrate);

    // Stern outboard motor housing + stern Turkish flag
    const outboard = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.46, 0.92, 0.56)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          roughness: 0.36,
          metalness: 0.65,
        })
      )
    );
    outboard.position.set(0, 0.72, 3.92);
    this.boatGroup.add(outboard);

    const sternPole = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.024, 0.03, 1.65, 6)),
      steelMat
    );
    sternPole.position.set(1.22, 1.85, 3.65);
    this.boatGroup.add(sternPole);

    this.sternFlag = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.85, 0.56, 6, 2)),
      flagMat
    );
    this.sternFlag.position.set(1.22, 2.38, 4.08);
    this.sternFlag.rotation.y = Math.PI * 0.5;
    this.boatGroup.add(this.sternFlag);

    // Animated V-shaped white foam wake trailing behind stern
    this.wakeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.wakeTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.wakeMesh = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(7.2, 22)),
      this.wakeMat
    );
    this.wakeMesh.rotation.x = -Math.PI * 0.5;
    this.wakeMesh.position.set(0, 0.06, 14.5);
    this.boatGroup.add(this.wakeMesh);

    this.boatGroup.position.set(3.8, this.waterY, this.startBoatZ);
    this.group.add(this.boatGroup);

    // ------------------------------------------------------------------
    // 4. GLIDING LAKE VAN SEAGULLS (5 articulated birds circling overhead!)
    // ------------------------------------------------------------------
    const birdWhiteMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.6,
        metalness: 0.02,
      })
    );
    const birdTipMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.65,
        metalness: 0.02,
      })
    );
    const bodyGeo = this.trackGeo(new THREE.ConeGeometry(0.11, 0.62, 6));
    bodyGeo.rotateX(Math.PI * 0.5);
    const wingGeo = this.trackGeo(new THREE.BoxGeometry(0.68, 0.04, 0.2));
    wingGeo.translate(0.34, 0, 0);

    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, birdWhiteMat);
      g.add(body);

      const leftWing = new THREE.Mesh(wingGeo, i % 2 === 0 ? birdWhiteMat : birdTipMat);
      leftWing.scale.x = -1;
      g.add(leftWing);

      const rightWing = new THREE.Mesh(wingGeo, birdWhiteMat);
      g.add(rightWing);

      this.group.add(g);
      this.seagulls.push({
        group: g,
        leftWing,
        rightWing,
        baseX: (i - 2) * 9,
        baseY: 7.5 + (i % 3) * 3.2,
        baseZ: 45 + i * 11,
        radius: 14 + i * 3.5,
        speed: 0.36 + i * 0.06,
        phase: i * 1.45,
      });
    }
  }

  public reset(): void {
    this.elapsed = 0;
    this.lookOffsetYaw = 0;
    this.lookOffsetPitch = 0;
    this.boatGroup.position.set(3.8, this.waterY, this.startBoatZ);
    this.boatGroup.rotation.set(0, 0, 0);
    this.wakeMat.opacity = 0;
  }

  public addLookOffset(dxPx: number, dyPx: number): void {
    this.lookOffsetYaw = THREE.MathUtils.clamp(this.lookOffsetYaw - dxPx * 0.0032, -1.25, 1.25);
    this.lookOffsetPitch = THREE.MathUtils.clamp(this.lookOffsetPitch - dyPx * 0.0024, -0.35, 0.45);
  }

  public update(dt: number, camera: THREE.PerspectiveCamera, sceneTime: number): BoatIntroState {
    this.elapsed = Math.min(this.duration, this.elapsed + dt);
    const t = this.elapsed;

    // Gentle decay of manual look offset back toward scenic forward view only very softly
    this.lookOffsetYaw = THREE.MathUtils.damp(this.lookOffsetYaw, 0, 0.35, dt);
    this.lookOffsetPitch = THREE.MathUtils.damp(this.lookOffsetPitch, 0, 0.45, dt);

    // Animate fluttering flags
    this.pierFlag.rotation.y = Math.sin(sceneTime * 5.2) * 0.16;
    this.sternFlag.rotation.y = Math.PI * 0.5 + Math.sin(sceneTime * 7.4) * 0.18;

    // Animate Lake Van seagulls
    for (let i = 0; i < this.seagulls.length; i++) {
      const sg = this.seagulls[i];
      const a = sceneTime * sg.speed + sg.phase;
      const nx = sg.baseX + Math.cos(a) * sg.radius;
      const nz = sg.baseZ + Math.sin(a) * sg.radius;
      const ny = sg.baseY + Math.sin(sceneTime * 1.4 + sg.phase) * 1.1;
      sg.group.position.set(nx, ny, nz);
      sg.group.rotation.y = -a;
      const flap = Math.sin(sceneTime * 6.5 + sg.phase) * 0.42;
      sg.leftWing.rotation.z = -flap;
      sg.rightWing.rotation.z = flap;
    }

    // ------------------------------------------------------------------
    // 3-ACT CAMERA & BOAT CHOREOGRAPHY
    // Act 1 (0.0s - 3.6s): Walk along Gevaş İskelesi & Board the Boat
    // Act 2 (3.6s - 10.6s): Sail across Lake Van toward Akdamar Island
    // Act 3 (10.6s - 13.5s): Dock at Akdamar Island & Step onto Courtyard
    // ------------------------------------------------------------------
    let title = 'GEVAŞ İSKELESİ';
    let subtitle = 'Tekneye biniliyor · Akdamar Adası seferi başlıyor';
    let throttle = 0.08;

    const waveBob = Math.sin(sceneTime * 2.3) * 0.12 + Math.cos(sceneTime * 1.35) * 0.06;
    const waveRoll = Math.sin(sceneTime * 1.85) * 0.032;
    const wavePitch = Math.cos(sceneTime * 2.15) * 0.022;

    if (t < 3.6) {
      // ACT 1: Gevaş Pier walk -> Step aboard the wooden Van Gölü motorboat
      const walkT = smoothstep(0.0, 2.4, t);
      const boardT = smoothstep(2.15, 3.6, t);

      this.boatGroup.position.set(3.8, this.waterY + waveBob * 0.7, this.startBoatZ);
      this.boatGroup.rotation.set(wavePitch * 0.6, 0, waveRoll * 0.9 - boardT * 0.045);
      this.wakeMat.opacity = 0;

      const deckEyeY = this.waterY + 1.05 + 1.62;
      const walkBob = (1 - boardT) * Math.abs(Math.sin(t * 7.8)) * 0.065;

      const pierX = THREE.MathUtils.lerp(0, 1.8, walkT);
      const pierZ = THREE.MathUtils.lerp(119.5, 105.2, walkT);
      const boatSeatX = 3.8;
      const boatSeatY = this.waterY + 1.98 + waveBob * 0.7;
      const boatSeatZ = this.startBoatZ - 0.15;

      _camPos.set(
        THREE.MathUtils.lerp(pierX, boatSeatX, boardT),
        THREE.MathUtils.lerp(deckEyeY + walkBob, boatSeatY, boardT),
        THREE.MathUtils.lerp(pierZ, boatSeatZ, boardT)
      );

      // Look first toward the pier signboard & waiting boat, then swing forward toward Akdamar Island
      const lookX = THREE.MathUtils.lerp(2.4, 2.6, boardT);
      const lookY = THREE.MathUtils.lerp(this.waterY + 1.6, 0.8, boardT);
      const lookZ = THREE.MathUtils.lerp(103.5, 12, boardT);
      _lookTarget.set(lookX, lookY, lookZ);
      throttle = 0.1 + boardT * 0.22;
    } else if (t < 10.6) {
      // ACT 2: Sailing across turquoise Lake Van toward Akdamar Island!
      title = 'VAN GÖLÜ · AKDAMAR SEFERİ';
      subtitle = 'Tekneyle Akdamar Adası’na yaklaşılıyor · Etrafa bakmak için sürükleyin';

      const sailT = smoothstep(3.6, 10.6, t);
      const speedCurve = Math.sin(sailT * Math.PI); // Smooth accel -> cruise -> gentle decel
      throttle = 0.35 + speedCurve * 0.65;

      const bx = THREE.MathUtils.lerp(3.8, 0.0, smoothstep(0.0, 0.45, sailT)) + Math.sin(sailT * Math.PI * 2) * 1.4;
      const bz = THREE.MathUtils.lerp(this.startBoatZ, this.dockBoatZ, sailT);
      const pitchBoost = speedCurve * 0.055; // Slight bow lift at cruising speed!

      this.boatGroup.position.set(bx, this.waterY + waveBob * (0.85 + speedCurve * 0.55), bz);
      this.boatGroup.rotation.set(
        wavePitch + pitchBoost,
        Math.cos(sailT * Math.PI * 2) * -0.045,
        waveRoll * (1.0 + speedCurve * 0.6)
      );

      this.wakeMat.opacity = Math.min(0.85, 0.18 + speedCurve * 0.72);
      this.wakeMesh.scale.set(0.85 + speedCurve * 0.45, 0.7 + speedCurve * 0.55, 1);

      // First-person seated near front-mid deck looking over the bow & windshield toward Akdamar Island & Artos Dağı
      _camPos.set(
        bx,
        this.boatGroup.position.y + 2.04,
        bz - 0.15
      );
      _lookTarget.set(bx * 0.25, 1.35 + sailT * 1.1, bz - 48);
    } else {
      // ACT 3: Docking at Akdamar Island Landing Jetty & Stepping up onto the 3D Arena Courtyard!
      title = 'AKDAMAR ADASI · VARIŞ';
      subtitle = 'Sahaya çıkılıyor · Çatışma başlamak üzere!';

      const landT = smoothstep(10.6, this.duration, t);
      throttle = Math.max(0.05, (1 - landT) * 0.35);

      this.boatGroup.position.set(0, this.waterY + waveBob * 0.6, this.dockBoatZ);
      this.boatGroup.rotation.set(wavePitch * 0.5, 0, waveRoll * 0.7);
      this.wakeMat.opacity = Math.max(0, (1 - landT * 2.2) * 0.3);

      // Camera glides smoothly off the boat, up the stone steps onto Blue Spawn courtyard overlooking the arena!
      const startX = 0;
      const startY = this.waterY + 2.04;
      const startZ = this.dockBoatZ - 0.15;
      const endX = -21.8; // Near Blue spawn (-X side) looking East (+X) across 3D cover toward Red team!
      const endY = 1.62;
      const endZ = 0;

      const archY = Math.sin(landT * Math.PI) * 1.8;
      _camPos.set(
        THREE.MathUtils.lerp(startX, endX, landT),
        THREE.MathUtils.lerp(startY, endY, landT) + archY,
        THREE.MathUtils.lerp(startZ, endZ, landT)
      );
      _lookTarget.set(
        THREE.MathUtils.lerp(0, 6, landT),
        THREE.MathUtils.lerp(2.2, 1.4, landT),
        THREE.MathUtils.lerp(-14, 0, landT)
      );
    }

    // Apply smooth camera transform + optional player free-look offset
    camera.fov = THREE.MathUtils.damp(camera.fov, 64, 5, dt);
    camera.updateProjectionMatrix();
    camera.position.copy(_camPos);

    _mat4.lookAt(_camPos, _lookTarget, _up);
    _lookQuat.setFromRotationMatrix(_mat4);
    _euler.setFromQuaternion(_lookQuat, 'YXZ');
    _euler.y += this.lookOffsetYaw;
    _euler.x = THREE.MathUtils.clamp(_euler.x + this.lookOffsetPitch, -0.55, 0.55);
    _euler.z = t >= 3.6 && t < 10.6 ? this.boatGroup.rotation.z * 0.55 : 0;
    _quat.setFromEuler(_euler);
    camera.quaternion.copy(_quat);

    return {
      elapsed: this.elapsed,
      duration: this.duration,
      progress: Math.min(1, this.elapsed / this.duration),
      throttle,
      title,
      subtitle,
      done: this.elapsed >= this.duration,
    };
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.trackedGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.trackedMats.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.trackedTexs.push(t);
    return t;
  }

  public dispose(): void {
    for (const g of this.trackedGeos) g.dispose();
    for (const m of this.trackedMats) m.dispose();
    for (const t of this.trackedTexs) t.dispose();
    this.trackedGeos.length = 0;
    this.trackedMats.length = 0;
    this.trackedTexs.length = 0;
  }
}
