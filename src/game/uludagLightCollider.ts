import * as THREE from 'three';
import { WORLD_HEIGHT, WORLD_WIDTH } from './arenas';
import { WORLD_SCALE, to2DX, to2DY } from './threeModels';
import { BunkerDef, Vec2 } from './types';

export interface LightweightRaycastHit {
  t: number;
  distance: number;
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
}

export interface LightweightPlayableBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface CylinderColliderDef {
  id: string;
  cx: number;
  cz: number;
  radius: number;
  minY: number;
  maxY: number;
}

interface BoxColliderDef {
  id: string;
  box: THREE.Box3;
}

export interface LightweightUludagArenaResult {
  model: THREE.Group;
  collider: UludagLightweightCollider;
  bunkers: BunkerDef[];
  blueSpawns: Vec2[];
  redSpawns: Vec2[];
  powerUpSpawns: Vec2[];
  playerStartYaw: number;
  playableBounds: LightweightPlayableBounds;
  center: THREE.Vector3;
  size: THREE.Vector3;
  dispose: () => void;
}

/**
 * Ultra-lightweight, instantaneous (<0.5ms) physics collider for Uludağ 3D (SPZ).
 * Uses a gentle invisible snow ground Plane + simple invisible Box3 & Cylinder cover colliders
 * and 4 invisible perimeter walls — zero triangle/BVH/Octree overhead on mobile & tablet CPUs.
 */
export class UludagLightweightCollider {
  public readonly minX: number;
  public readonly maxX: number;
  public readonly minY: number;
  public readonly maxY: number;
  public readonly minZ: number;
  public readonly maxZ: number;
  public playableBounds: LightweightPlayableBounds;

  private readonly boxes: BoxColliderDef[];
  private readonly cylinders: CylinderColliderDef[];

  constructor(
    playableBounds: LightweightPlayableBounds,
    boxes: BoxColliderDef[],
    cylinders: CylinderColliderDef[]
  ) {
    this.playableBounds = { ...playableBounds };
    this.minX = playableBounds.minX;
    this.maxX = playableBounds.maxX;
    this.minZ = playableBounds.minZ;
    this.maxZ = playableBounds.maxZ;
    this.minY = -2.0;
    this.maxY = 24.0;
    this.boxes = boxes;
    this.cylinders = cylinders;
  }

  /**
   * Smooth, subtle snow-field ground Plane height (O(1), zero raycast cost).
   * Keeps central combat corridor nearly flat around y = 0 with natural alpine snow contour.
   */
  public getPlaneGroundY(wx: number, wz: number): number {
    const gentleSlope = Math.sin(wx * 0.045) * Math.cos(wz * 0.045) * 0.14;
    const rearSlope = Math.max(0, (wz - 14) * 0.012);
    return gentleSlope + rearSlope;
  }

  public raycastTopGroundY(wx: number, wz: number): number | null {
    return this.getPlaneGroundY(wx, wz);
  }

  public raycastGroundContinuous(wx: number, wz: number, _curFeetY: number): number | null {
    return this.getPlaneGroundY(wx, wz);
  }

  /**
   * Resolves player/bot horizontal cylinder collision smoothly against all invisible Box3
   * and Cylinder snow bunkers (instant O(N) over ~14 lightweight primitives).
   */
  public resolveCylinderCollision(
    wx: number,
    wz: number,
    feetY: number,
    radius: number,
    height: number
  ): { x: number; z: number; hit: boolean } {
    let x = wx;
    let z = wz;
    let anyHit = false;
    const minBodyY = feetY + 0.18;
    const maxBodyY = feetY + height;

    for (let iter = 0; iter < 3; iter++) {
      let iterHit = false;

      // 1. Box3 colliders (snow berms, wooden barricades, cover walls)
      for (let i = 0; i < this.boxes.length; i++) {
        const b = this.boxes[i].box;
        if (maxBodyY <= b.min.y || minBodyY >= b.max.y) continue;

        const closestX = Math.max(b.min.x, Math.min(x, b.max.x));
        const closestZ = Math.max(b.min.z, Math.min(z, b.max.z));
        const dx = x - closestX;
        const dz = z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist + 0.002;
            x += (dx / dist) * push;
            z += (dz / dist) * push;
          } else {
            // Center is inside Box3 XZ footprint — push out along shallowest face
            const penLeft = Math.abs(x - b.min.x);
            const penRight = Math.abs(b.max.x - x);
            const penBack = Math.abs(z - b.min.z);
            const penFront = Math.abs(b.max.z - z);
            const m = Math.min(penLeft, penRight, penBack, penFront);
            if (m === penLeft) x = b.min.x - radius - 0.002;
            else if (m === penRight) x = b.max.x + radius + 0.002;
            else if (m === penBack) z = b.min.z - radius - 0.002;
            else z = b.max.z + radius + 0.002;
          }
          iterHit = true;
          anyHit = true;
        }
      }

      // 2. Cylinder colliders (snow drums, rounded snow piles, pines/posts)
      for (let i = 0; i < this.cylinders.length; i++) {
        const cyl = this.cylinders[i];
        if (maxBodyY <= cyl.minY || minBodyY >= cyl.maxY) continue;

        const dx = x - cyl.cx;
        const dz = z - cyl.cz;
        const minDist = radius + cyl.radius;
        const distSq = dx * dx + dz * dz;

        if (distSq < minDist * minDist) {
          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            const push = minDist - dist + 0.002;
            x += (dx / dist) * push;
            z += (dz / dist) * push;
          } else {
            x += minDist + 0.002;
          }
          iterHit = true;
          anyHit = true;
        }
      }

      if (!iterHit) break;
    }

    return { x, z, hit: anyHit };
  }

  /**
   * Clamps players & bots smoothly inside the invisible perimeter boundary walls
   * and returns exact ground Plane height at the resolved position.
   */
  public enforceBoundaryWalls(
    _prevWx: number,
    _prevWz: number,
    nextWx: number,
    nextWz: number,
    _curFeetY: number,
    radius: number
  ): { x: number; z: number; groundY: number | null; hitBoundary: boolean } {
    const pb = this.playableBounds;
    const minX = pb.minX + radius;
    const maxX = pb.maxX - radius;
    const minZ = pb.minZ + radius;
    const maxZ = pb.maxZ - radius;

    const x = Math.max(minX, Math.min(maxX, nextWx));
    const z = Math.max(minZ, Math.min(maxZ, nextWz));
    const hitBoundary = x !== nextWx || z !== nextWz;

    return {
      x,
      z,
      groundY: this.getPlaneGroundY(x, z),
      hitBoundary,
    };
  }

  public clamp2DPoint(x2D: number, y2D: number, radius2D: number): Vec2 {
    const radW = radius2D * WORLD_SCALE;
    const pb = this.playableBounds;
    const wx = Math.max(pb.minX + radW, Math.min(pb.maxX - radW, (x2D - WORLD_WIDTH * 0.5) * WORLD_SCALE));
    const wz = Math.max(pb.minZ + radW, Math.min(pb.maxZ - radW, (y2D - WORLD_HEIGHT * 0.5) * WORLD_SCALE));
    return { x: to2DX(wx), y: to2DY(wz) };
  }

  /**
   * Fast analytical ray-segment intersection against all Box3 colliders, Cylinder colliders,
   * and the invisible snow ground Plane for crisp paintball impacts & line-of-sight checks.
   */
  public raycastSegment(
    p0x: number,
    p0y: number,
    p0z: number,
    p1x: number,
    p1y: number,
    p1z: number
  ): LightweightRaycastHit | null {
    const dx = p1x - p0x;
    const dy = p1y - p0y;
    const dz = p1z - p0z;
    const segLen = Math.hypot(dx, dy, dz);
    if (segLen < 1e-6) return null;

    let bestT = 1.0001;
    let bestNx = 0;
    let bestNy = 1;
    let bestNz = 0;
    let hitFound = false;

    // 1. Test against invisible snow ground Plane
    const g0 = this.getPlaneGroundY(p0x, p0z);
    const g1 = this.getPlaneGroundY(p1x, p1z);
    const h0 = p0y - g0;
    const h1 = p1y - g1;
    if (h0 >= 0 && h1 <= 0 && h0 - h1 > 1e-6) {
      const t = Math.max(0, Math.min(1, h0 / (h0 - h1)));
      if (t < bestT) {
        bestT = t;
        bestNx = 0;
        bestNy = 1;
        bestNz = 0;
        hitFound = true;
      }
    }

    // 2. Slab intersection against Box3 colliders
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i].box;
      let tmin = 0;
      let tmax = bestT;
      let nx = 0;
      let ny = 0;
      let nz = 0;

      // X slab
      if (Math.abs(dx) < 1e-8) {
        if (p0x < b.min.x || p0x > b.max.x) continue;
      } else {
        const inv = 1 / dx;
        let t1 = (b.min.x - p0x) * inv;
        let t2 = (b.max.x - p0x) * inv;
        let sign = -1;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
          sign = 1;
        }
        if (t1 > tmin) {
          tmin = t1;
          nx = sign;
          ny = 0;
          nz = 0;
        }
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) continue;
      }

      // Y slab
      if (Math.abs(dy) < 1e-8) {
        if (p0y < b.min.y || p0y > b.max.y) continue;
      } else {
        const inv = 1 / dy;
        let t1 = (b.min.y - p0y) * inv;
        let t2 = (b.max.y - p0y) * inv;
        let sign = -1;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
          sign = 1;
        }
        if (t1 > tmin) {
          tmin = t1;
          nx = 0;
          ny = sign;
          nz = 0;
        }
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) continue;
      }

      // Z slab
      if (Math.abs(dz) < 1e-8) {
        if (p0z < b.min.z || p0z > b.max.z) continue;
      } else {
        const inv = 1 / dz;
        let t1 = (b.min.z - p0z) * inv;
        let t2 = (b.max.z - p0z) * inv;
        let sign = -1;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
          sign = 1;
        }
        if (t1 > tmin) {
          tmin = t1;
          nx = 0;
          ny = 0;
          nz = sign;
        }
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) continue;
      }

      if (tmin >= 0 && tmin < bestT) {
        bestT = tmin;
        bestNx = nx;
        bestNy = ny;
        bestNz = nz;
        hitFound = true;
      }
    }

    // 3. Analytical intersection against Cylinder colliders
    for (let i = 0; i < this.cylinders.length; i++) {
      const cyl = this.cylinders[i];
      const ox = p0x - cyl.cx;
      const oz = p0z - cyl.cz;
      const a = dx * dx + dz * dz;
      if (a > 1e-8) {
        const bCoef = 2 * (ox * dx + oz * dz);
        const cCoef = ox * ox + oz * oz - cyl.radius * cyl.radius;
        const disc = bCoef * bCoef - 4 * a * cCoef;
        if (disc >= 0) {
          const sqrtD = Math.sqrt(disc);
          const tHit = (-bCoef - sqrtD) / (2 * a);
          if (tHit >= 0 && tHit < bestT) {
            const hy = p0y + dy * tHit;
            if (hy >= cyl.minY && hy <= cyl.maxY) {
              const hx = p0x + dx * tHit - cyl.cx;
              const hz = p0z + dz * tHit - cyl.cz;
              const len = Math.hypot(hx, hz) || 1;
              bestT = tHit;
              bestNx = hx / len;
              bestNy = 0;
              bestNz = hz / len;
              hitFound = true;
            }
          }
        }
      }
      // Top cap test
      if (Math.abs(dy) > 1e-6) {
        const tCap = (cyl.maxY - p0y) / dy;
        if (tCap >= 0 && tCap < bestT) {
          const hx = p0x + dx * tCap - cyl.cx;
          const hz = p0z + dz * tCap - cyl.cz;
          if (hx * hx + hz * hz <= cyl.radius * cyl.radius) {
            bestT = tCap;
            bestNx = 0;
            bestNy = 1;
            bestNz = 0;
            hitFound = true;
          }
        }
      }
    }

    if (!hitFound || bestT > 1.0) return null;

    return {
      t: bestT,
      distance: bestT * segLen,
      x: p0x + dx * bestT,
      y: p0y + dy * bestT,
      z: p0z + dz * bestT,
      nx: bestNx,
      ny: bestNy,
      nz: bestNz,
    };
  }

  public hasLineOfSight3D(
    p0x: number,
    p0y: number,
    p0z: number,
    p1x: number,
    p1y: number,
    p1z: number
  ): boolean {
    const hit = this.raycastSegment(p0x, p0y, p0z, p1x, p1y, p1z);
    if (!hit) return true;
    const totalDist = Math.hypot(p1x - p0x, p1y - p0y, p1z - p0z);
    return hit.distance >= totalDist - 0.35;
  }
}

/**
 * Instantiates the lightweight invisible Box3/Cylinder + Ground Plane physics arena
 * for Uludağ 3D (SPZ) instantaneously (<0.5ms) with zero heavy mesh decoding.
 *
 * Layout preserves the native Atlas orientation (rotationY = 0):
 * - Open rear (+Z) spawn area behind the snow bunkers where the player starts looking down -Z
 * - Tactical midfield Box3 & Cylinder cover zones matching natural paintball lanes
 * - Opposite (-Z) Red Team spawn area across the central snow bunkers
 */
export function createLightweightUludagArena(): LightweightUludagArenaResult {
  const halfX = 38;
  const halfZ = 34;
  const playableBounds: LightweightPlayableBounds = {
    minX: -halfX,
    maxX: halfX,
    minZ: -halfZ,
    maxZ: halfZ,
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = 'UludagLightColliderRoot';

  const invisibleMat = new THREE.MeshBasicMaterial({
    visible: false,
    depthWrite: false,
  });

  // 1. Invisible Snow Ground Plane (PlaneGeometry) covering the entire playable arena
  const groundPlaneGeo = new THREE.PlaneGeometry(halfX * 2 + 12, halfZ * 2 + 12);
  const groundPlaneMesh = new THREE.Mesh(groundPlaneGeo, invisibleMat);
  groundPlaneMesh.name = 'UludagInvisibleGroundPlane';
  groundPlaneMesh.rotation.x = -Math.PI * 0.5;
  groundPlaneMesh.position.set(0, 0, 0);
  groundPlaneMesh.visible = false;
  rootGroup.add(groundPlaneMesh);

  // 2. Invisible Perimeter Boundary Walls (4 lightweight boxes framing playableBounds)
  const wallH = 26;
  const wallThick = 1.0;
  const wallSpecs: Array<[string, number, number, number, number, number]> = [
    ['North', 0, wallH * 0.5 - 2, playableBounds.minZ - wallThick * 0.5, halfX * 2 + 2, wallThick],
    ['South', 0, wallH * 0.5 - 2, playableBounds.maxZ + wallThick * 0.5, halfX * 2 + 2, wallThick],
    ['West', playableBounds.minX - wallThick * 0.5, wallH * 0.5 - 2, 0, wallThick, halfZ * 2 + 2],
    ['East', playableBounds.maxX + wallThick * 0.5, wallH * 0.5 - 2, 0, wallThick, halfZ * 2 + 2],
  ];
  for (const [label, wx, wy, wz, sx, sz] of wallSpecs) {
    const wMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, wallH, sz), invisibleMat);
    wMesh.name = `UludagLightBoundary_${label}`;
    wMesh.position.set(wx, wy, wz);
    wMesh.visible = false;
    rootGroup.add(wMesh);
  }

  // 3. Lightweight Invisible Box3 & Cylinder Cover Colliders in Midfield (leaving rear +Z player area wide open!)
  const boxSpecs: Array<{ id: string; cx: number; cz: number; w: number; d: number; h: number }> = [
    // Forward Blue-side cover bunkers (in front of the open rear +Z spawn vista)
    { id: 'ul_box_b_left', cx: -11.5, cz: 10.5, w: 4.8, d: 2.2, h: 1.75 },
    { id: 'ul_box_b_right', cx: 11.5, cz: 10.5, w: 4.8, d: 2.2, h: 1.75 },
    { id: 'ul_box_b_mid', cx: 0, cz: 6.5, w: 4.2, d: 2.0, h: 1.45 },

    // Central snow arena cover structures
    { id: 'ul_box_c_west', cx: -17.5, cz: 0, w: 3.6, d: 5.4, h: 2.2 },
    { id: 'ul_box_c_east', cx: 17.5, cz: 0, w: 3.6, d: 5.4, h: 2.2 },
    { id: 'ul_box_c_left', cx: -6.8, cz: -1.5, w: 3.8, d: 2.4, h: 1.9 },
    { id: 'ul_box_c_right', cx: 6.8, cz: -1.5, w: 3.8, d: 2.4, h: 1.9 },

    // Red-side defensive cover bunkers
    { id: 'ul_box_r_mid', cx: 0, cz: -9.5, w: 4.6, d: 2.1, h: 1.55 },
    { id: 'ul_box_r_left', cx: -12.0, cz: -13.5, w: 4.8, d: 2.2, h: 1.8 },
    { id: 'ul_box_r_right', cx: 12.0, cz: -13.5, w: 4.8, d: 2.2, h: 1.8 },
  ];

  const cylSpecs: Array<{ id: string; cx: number; cz: number; r: number; h: number }> = [
    { id: 'ul_cyl_bl', cx: -21.0, cz: 12.0, r: 1.85, h: 2.1 },
    { id: 'ul_cyl_br', cx: 21.0, cz: 12.0, r: 1.85, h: 2.1 },
    { id: 'ul_cyl_rl', cx: -21.0, cz: -12.0, r: 1.85, h: 2.1 },
    { id: 'ul_cyl_rr', cx: 21.0, cz: -12.0, r: 1.85, h: 2.1 },
  ];

  const boxes: BoxColliderDef[] = [];
  const cylinders: CylinderColliderDef[] = [];
  const bunkers: BunkerDef[] = [];

  for (const spec of boxSpecs) {
    const box = new THREE.Box3(
      new THREE.Vector3(spec.cx - spec.w * 0.5, -0.5, spec.cz - spec.d * 0.5),
      new THREE.Vector3(spec.cx + spec.w * 0.5, spec.h, spec.cz + spec.d * 0.5)
    );
    boxes.push({ id: spec.id, box });

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(spec.w, spec.h + 0.5, spec.d), invisibleMat);
    mesh.name = spec.id;
    mesh.position.set(spec.cx, (spec.h - 0.5) * 0.5, spec.cz);
    mesh.visible = false;
    rootGroup.add(mesh);

    bunkers.push({
      id: spec.id,
      kind: 'rock',
      x: to2DX(spec.cx),
      y: to2DY(spec.cz),
      w: spec.w / WORLD_SCALE,
      h: spec.d / WORLD_SCALE,
      heightFactor: Math.round(spec.h * 14),
      tall: spec.h >= 1.6,
      invisible: true,
    });
  }

  for (const spec of cylSpecs) {
    cylinders.push({
      id: spec.id,
      cx: spec.cx,
      cz: spec.cz,
      radius: spec.r,
      minY: -0.5,
      maxY: spec.h,
    });

    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(spec.r, spec.r, spec.h + 0.5, 10),
      invisibleMat
    );
    mesh.name = spec.id;
    mesh.position.set(spec.cx, (spec.h - 0.5) * 0.5, spec.cz);
    mesh.visible = false;
    rootGroup.add(mesh);

    bunkers.push({
      id: spec.id,
      kind: 'barrel',
      x: to2DX(spec.cx),
      y: to2DY(spec.cz),
      w: (spec.r * 2) / WORLD_SCALE,
      h: (spec.r * 2) / WORLD_SCALE,
      heightFactor: Math.round(spec.h * 14),
      tall: spec.h >= 1.6,
      invisible: true,
    });
  }

  rootGroup.updateMatrixWorld(true);

  const collider = new UludagLightweightCollider(playableBounds, boxes, cylinders);

  // Blue Team spawns in open rear (+Z) zone behind bunkers facing straight down -Z (Atlas front vista)
  const blueSpawns: Vec2[] = [
    { x: to2DX(0), y: to2DY(24) }, // Human player: open center-rear vantage facing Atlas front vista
    { x: to2DX(-10), y: to2DY(22) },
    { x: to2DX(10), y: to2DY(22) },
    { x: to2DX(-4.5), y: to2DY(26) },
  ];

  // Red Team spawns on the opposite (-Z) side across the snow bunkers
  const redSpawns: Vec2[] = [
    { x: to2DX(0), y: to2DY(-24) },
    { x: to2DX(10), y: to2DY(-22) },
    { x: to2DX(-10), y: to2DY(-22) },
    { x: to2DX(4.5), y: to2DY(-26) },
  ];

  // Power-ups along central snow lanes
  const powerUpSpawns: Vec2[] = [
    { x: to2DX(-11), y: to2DY(0) },
    { x: to2DX(11), y: to2DY(0) },
    { x: to2DX(0), y: to2DY(0) },
    { x: to2DX(0), y: to2DY(-4.5) },
  ];

  const dispose = () => {
    const geos = new Set<THREE.BufferGeometry>();
    rootGroup.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) geos.add(m.geometry);
    });
    for (const g of geos) g.dispose();
    invisibleMat.dispose();
    rootGroup.clear();
  };

  return {
    model: rootGroup,
    collider,
    bunkers,
    blueSpawns,
    redSpawns,
    powerUpSpawns,
    playerStartYaw: 0, // Straight down -Z looking at the Atlas front vista!
    playableBounds,
    center: new THREE.Vector3(0, 1.5, 0),
    size: new THREE.Vector3(halfX * 2, 12, halfZ * 2),
    dispose,
  };
}
