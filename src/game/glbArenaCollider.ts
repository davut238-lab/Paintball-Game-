import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { WORLD_HEIGHT, WORLD_WIDTH } from './arenas';
import { WORLD_SCALE, to2DX, to2DY } from './threeModels';
import { BunkerDef, Vec2 } from './types';

export interface GlbRaycastHit {
  t: number;
  distance: number;
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
}

export interface GlbPlayableBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface GlbAlignedTransform {
  position: THREE.Vector3;
  rotationY: number;
  uniformScale: number;
}

export interface GlbArenaLoadResult {
  model: THREE.Group;
  collider: GlbSpatialCollider;
  bunkers: BunkerDef[];
  blueSpawns: Vec2[];
  redSpawns: Vec2[];
  powerUpSpawns: Vec2[];
  playerStartYaw: number;
  playableBounds: GlbPlayableBounds;
  alignedTransform: GlbAlignedTransform;
  setMeshVisibility: (visible: boolean) => void;
  center: THREE.Vector3;
  size: THREE.Vector3;
  triangleCount: number;
  dispose: () => void;
}

const EPS = 1e-6;

/**
 * Closest point on 3D triangle ABC to query point P (Ericson, Real-Time Collision Detection).
 * Writes result into out[0..2] with zero heap allocations.
 */
function closestPointOnTriangle(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
  out: Float64Array
): void {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const acx = cx - ax;
  const acy = cy - ay;
  const acz = cz - az;
  const apx = px - ax;
  const apy = py - ay;
  const apz = pz - az;

  const d1 = abx * apx + aby * apy + abz * apz;
  const d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) {
    out[0] = ax;
    out[1] = ay;
    out[2] = az;
    return;
  }

  const bpx = px - bx;
  const bpy = py - by;
  const bpz = pz - bz;
  const d3 = abx * bpx + aby * bpy + abz * bpz;
  const d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) {
    out[0] = bx;
    out[1] = by;
    out[2] = bz;
    return;
  }

  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const v = d1 / (d1 - d3);
    out[0] = ax + v * abx;
    out[1] = ay + v * aby;
    out[2] = az + v * abz;
    return;
  }

  const cpx = px - cx;
  const cpy = py - cy;
  const cpz = pz - cz;
  const d5 = abx * cpx + aby * cpy + abz * cpz;
  const d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) {
    out[0] = cx;
    out[1] = cy;
    out[2] = cz;
    return;
  }

  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const w = d2 / (d2 - d6);
    out[0] = ax + w * acx;
    out[1] = ay + w * acy;
    out[2] = az + w * acz;
    return;
  }

  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
    out[0] = bx + w * (cx - bx);
    out[1] = by + w * (cy - by);
    out[2] = bz + w * (cz - bz);
    return;
  }

  const denom = 1 / (va + vb + vc);
  const v = vb * denom;
  const w = vc * denom;
  out[0] = ax + abx * v + acx * w;
  out[1] = ay + aby * v + acy * w;
  out[2] = az + abz * v + acz * w;
}

/**
 * High-performance spatial-hash full-surface triangle collider for arbitrary GLB scenes.
 * Supports smooth snow-terrain ground sampling, sliding cylinder collision against every
 * bunker/wall/berm surface, and exact double-sided Möller-Trumbore paintball raycasting.
 */
export class GlbSpatialCollider {
  public readonly triCount: number;
  public readonly minX: number;
  public readonly maxX: number;
  public readonly minY: number;
  public readonly maxY: number;
  public readonly minZ: number;
  public readonly maxZ: number;
  public playableBounds: GlbPlayableBounds;

  private readonly verts: Float32Array; // 9 floats per triangle (ax,ay,az, bx,by,bz, cx,cy,cz)
  private readonly normals: Float32Array; // 3 floats per triangle (nx,ny,nz)
  private readonly triMinY: Float32Array;
  private readonly triMaxY: Float32Array;

  private readonly cellSize: number;
  private readonly invCellSize: number;
  private readonly gridW: number;
  private readonly gridD: number;
  private readonly gridOriginX: number;
  private readonly gridOriginZ: number;
  private readonly cellOffsets: Int32Array;
  private readonly cellTriIndices: Int32Array;

  private readonly visitedStamp: Uint32Array;
  private currentStamp = 1;
  private readonly tmpClosest = new Float64Array(3);
  private readonly sourceMeshes: THREE.Mesh[];
  private readonly downRaycaster = new THREE.Raycaster();
  private readonly rayOrigin = new THREE.Vector3();
  private readonly rayDown = new THREE.Vector3(0, -1, 0);
  private readonly tmpNormalMat = new THREE.Matrix3();
  private readonly tmpFaceNormal = new THREE.Vector3();

  constructor(root: THREE.Object3D, cellSize = 1.25) {
    root.updateMatrixWorld(true);

    // Pass 1: count triangles across all meshes
    let totalTris = 0;
    const meshes: THREE.Mesh[] = [];
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const geo = mesh.geometry;
        if (!geo) return;
        const pos = geo.getAttribute('position');
        if (!pos || pos.count < 3) return;
        const idx = geo.getIndex();
        const count = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
        if (count > 0) {
          meshes.push(mesh);
          totalTris += count;
        }
      }
    });
    this.sourceMeshes = meshes;

    const verts = new Float32Array(totalTris * 9);
    const normals = new Float32Array(totalTris * 3);
    const triMinY = new Float32Array(totalTris);
    const triMaxY = new Float32Array(totalTris);
    const triMinX = new Float32Array(totalTris);
    const triMaxX = new Float32Array(totalTris);
    const triMinZ = new Float32Array(totalTris);
    const triMaxZ = new Float32Array(totalTris);

    let gMinX = Infinity;
    let gMaxX = -Infinity;
    let gMinY = Infinity;
    let gMaxY = -Infinity;
    let gMinZ = Infinity;
    let gMaxZ = -Infinity;

    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vC = new THREE.Vector3();

    let tWrite = 0;
    for (const mesh of meshes) {
      const geo = mesh.geometry;
      const pos = geo.getAttribute('position');
      const idx = geo.getIndex();
      const mat = mesh.matrixWorld;
      const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);

      for (let i = 0; i < triCount; i++) {
        const i0 = idx ? idx.getX(i * 3) : i * 3;
        const i1 = idx ? idx.getX(i * 3 + 1) : i * 3 + 1;
        const i2 = idx ? idx.getX(i * 3 + 2) : i * 3 + 2;

        vA.fromBufferAttribute(pos, i0).applyMatrix4(mat);
        vB.fromBufferAttribute(pos, i1).applyMatrix4(mat);
        vC.fromBufferAttribute(pos, i2).applyMatrix4(mat);

        const e1x = vB.x - vA.x;
        const e1y = vB.y - vA.y;
        const e1z = vB.z - vA.z;
        const e2x = vC.x - vA.x;
        const e2y = vC.y - vA.y;
        const e2z = vC.z - vA.z;

        const nx = e1y * e2z - e1z * e2y;
        const ny = e1z * e2x - e1x * e2z;
        const nz = e1x * e2y - e1y * e2x;
        const nLen = Math.hypot(nx, ny, nz);
        if (nLen < 1e-7) continue; // skip degenerate zero-area triangles

        const o9 = tWrite * 9;
        verts[o9] = vA.x;
        verts[o9 + 1] = vA.y;
        verts[o9 + 2] = vA.z;
        verts[o9 + 3] = vB.x;
        verts[o9 + 4] = vB.y;
        verts[o9 + 5] = vB.z;
        verts[o9 + 6] = vC.x;
        verts[o9 + 7] = vC.y;
        verts[o9 + 8] = vC.z;

        const invN = 1 / nLen;
        const o3 = tWrite * 3;
        normals[o3] = nx * invN;
        normals[o3 + 1] = ny * invN;
        normals[o3 + 2] = nz * invN;

        const minX = Math.min(vA.x, vB.x, vC.x);
        const maxX = Math.max(vA.x, vB.x, vC.x);
        const minY = Math.min(vA.y, vB.y, vC.y);
        const maxY = Math.max(vA.y, vB.y, vC.y);
        const minZ = Math.min(vA.z, vB.z, vC.z);
        const maxZ = Math.max(vA.z, vB.z, vC.z);

        triMinX[tWrite] = minX;
        triMaxX[tWrite] = maxX;
        triMinY[tWrite] = minY;
        triMaxY[tWrite] = maxY;
        triMinZ[tWrite] = minZ;
        triMaxZ[tWrite] = maxZ;

        if (minX < gMinX) gMinX = minX;
        if (maxX > gMaxX) gMaxX = maxX;
        if (minY < gMinY) gMinY = minY;
        if (maxY > gMaxY) gMaxY = maxY;
        if (minZ < gMinZ) gMinZ = minZ;
        if (maxZ > gMaxZ) gMaxZ = maxZ;

        tWrite++;
      }
    }

    this.triCount = tWrite;
    this.verts = verts;
    this.normals = normals;
    this.triMinY = triMinY;
    this.triMaxY = triMaxY;
    this.visitedStamp = new Uint32Array(Math.max(1, tWrite));

    if (tWrite === 0) {
      this.minX = -26;
      this.maxX = 26;
      this.minY = 0;
      this.maxY = 5;
      this.minZ = -15;
      this.maxZ = 15;
    } else {
      this.minX = gMinX;
      this.maxX = gMaxX;
      this.minY = gMinY;
      this.maxY = gMaxY;
      this.minZ = gMinZ;
      this.maxZ = gMaxZ;
    }

    // Compute full-size inset playable bounds directly from the scaled mesh footprint
    // (no artificial clamp to default 56m world size so 1.5x enlarged maps stay fully explorable)
    const spanX = this.maxX - this.minX;
    const spanZ = this.maxZ - this.minZ;
    const padX = Math.min(2.6, Math.max(1.1, spanX * 0.035));
    const padZ = Math.min(2.6, Math.max(1.1, spanZ * 0.035));
    this.playableBounds = {
      minX: this.minX + padX,
      maxX: this.maxX - padX,
      minZ: this.minZ + padZ,
      maxZ: this.maxZ - padZ,
    };

    // Build flat CSR 2D XZ uniform spatial hash grid
    this.cellSize = cellSize;
    this.invCellSize = 1 / cellSize;
    this.gridOriginX = this.minX - 0.1;
    this.gridOriginZ = this.minZ - 0.1;
    this.gridW = Math.max(1, Math.min(256, Math.ceil((this.maxX - this.minX + 0.2) / cellSize)));
    this.gridD = Math.max(1, Math.min(256, Math.ceil((this.maxZ - this.minZ + 0.2) / cellSize)));
    const totalCells = this.gridW * this.gridD;

    const counts = new Int32Array(totalCells);
    for (let t = 0; t < tWrite; t++) {
      const c0x = Math.max(0, Math.min(this.gridW - 1, Math.floor((triMinX[t] - this.gridOriginX) * this.invCellSize)));
      const c1x = Math.max(0, Math.min(this.gridW - 1, Math.floor((triMaxX[t] - this.gridOriginX) * this.invCellSize)));
      const c0z = Math.max(0, Math.min(this.gridD - 1, Math.floor((triMinZ[t] - this.gridOriginZ) * this.invCellSize)));
      const c1z = Math.max(0, Math.min(this.gridD - 1, Math.floor((triMaxZ[t] - this.gridOriginZ) * this.invCellSize)));
      for (let cz = c0z; cz <= c1z; cz++) {
        const row = cz * this.gridW;
        for (let cx = c0x; cx <= c1x; cx++) {
          counts[row + cx]++;
        }
      }
    }

    const offsets = new Int32Array(totalCells + 1);
    let running = 0;
    for (let c = 0; c < totalCells; c++) {
      offsets[c] = running;
      running += counts[c];
    }
    offsets[totalCells] = running;

    const indices = new Int32Array(running);
    const writePtr = new Int32Array(offsets.subarray(0, totalCells));
    for (let t = 0; t < tWrite; t++) {
      const c0x = Math.max(0, Math.min(this.gridW - 1, Math.floor((triMinX[t] - this.gridOriginX) * this.invCellSize)));
      const c1x = Math.max(0, Math.min(this.gridW - 1, Math.floor((triMaxX[t] - this.gridOriginX) * this.invCellSize)));
      const c0z = Math.max(0, Math.min(this.gridD - 1, Math.floor((triMinZ[t] - this.gridOriginZ) * this.invCellSize)));
      const c1z = Math.max(0, Math.min(this.gridD - 1, Math.floor((triMaxZ[t] - this.gridOriginZ) * this.invCellSize)));
      for (let cz = c0z; cz <= c1z; cz++) {
        const row = cz * this.gridW;
        for (let cx = c0x; cx <= c1x; cx++) {
          const cell = row + cx;
          indices[writePtr[cell]++] = t;
        }
      }
    }

    this.cellOffsets = offsets;
    this.cellTriIndices = indices;
  }

  private nextStamp(): number {
    this.currentStamp++;
    if (this.currentStamp >= 0xfffffffe) {
      this.visitedStamp.fill(0);
      this.currentStamp = 1;
    }
    return this.currentStamp;
  }

  /**
   * Casts a Three.js Raycaster straight down from above the map to find the exact
   * top exterior snow surface Y at (wx, wz). Never hits underside faces thanks to FrontSide.
   */
  public raycastTopGroundY(wx: number, wz: number): number | null {
    if (this.sourceMeshes.length === 0) return null;
    const startY = this.maxY + 30;
    this.rayOrigin.set(wx, startY, wz);
    this.downRaycaster.set(this.rayOrigin, this.rayDown);
    this.downRaycaster.near = 0;
    this.downRaycaster.far = startY - this.minY + 40;

    const hits = this.downRaycaster.intersectObjects(this.sourceMeshes, false);
    if (hits.length === 0) return null;

    // Prefer first upward-facing exterior surface from the top
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      if (h.face) {
        this.tmpNormalMat.getNormalMatrix(h.object.matrixWorld);
        this.tmpFaceNormal.copy(h.face.normal).applyMatrix3(this.tmpNormalMat).normalize();
        if (this.tmpFaceNormal.y > 0.35) {
          return h.point.y;
        }
      } else {
        return h.point.y;
      }
    }
    return hits[0].point.y;
  }

  /**
   * Continuous per-frame ground raycast using Three.js Raycaster.
   * Casts downward from slightly above the character's feet; if nothing is found below
   * (e.g. if character ever slipped beneath terrain), immediately casts from sky downward
   * to lift them safely back onto the top snow surface.
   */
  public raycastGroundContinuous(wx: number, wz: number, curFeetY: number): number | null {
    if (this.sourceMeshes.length === 0) return null;

    // Cast from chest/head height downward to follow snow slopes smoothly without snapping onto high roofs
    const localStartY = curFeetY + 1.85;
    this.rayOrigin.set(wx, localStartY, wz);
    this.downRaycaster.set(this.rayOrigin, this.rayDown);
    this.downRaycaster.near = 0;
    this.downRaycaster.far = Math.max(12, localStartY - this.minY + 10);

    const hits = this.downRaycaster.intersectObjects(this.sourceMeshes, false);
    const maxStepY = curFeetY + 0.95;
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      if (h.point.y > maxStepY) continue;
      if (h.face) {
        this.tmpNormalMat.getNormalMatrix(h.object.matrixWorld);
        this.tmpFaceNormal.copy(h.face.normal).applyMatrix3(this.tmpNormalMat).normalize();
        if (this.tmpFaceNormal.y > 0.35) {
          return h.point.y;
        }
      } else {
        return h.point.y;
      }
    }

    // Anti-fall-through safety fallback: cast from above the entire map so nobody can ever stay under snow!
    return this.raycastTopGroundY(wx, wz);
  }

  /**
   * Samples exact top-facing ground surface Y at world (wx, wz).
   * Ignores underside/downward-facing triangles (ny <= 0.42) so players never snap under the mesh.
   */
  public sampleGroundHeight(
    wx: number,
    wz: number,
    currentFeetY = 0,
    maxStepUp = 0.85
  ): number | null {
    if (this.triCount === 0) return 0;
    const cx = Math.floor((wx - this.gridOriginX) * this.invCellSize);
    const cz = Math.floor((wz - this.gridOriginZ) * this.invCellSize);
    if (cx < 0 || cx >= this.gridW || cz < 0 || cz >= this.gridD) return null;

    const cell = cz * this.gridW + cx;
    const start = this.cellOffsets[cell];
    const end = this.cellOffsets[cell + 1];
    if (start === end) return null;

    const verts = this.verts;
    const normals = this.normals;
    const ceilY = currentFeetY + maxStepUp;

    let bestBelow = -Infinity;
    let highestAny = -Infinity;

    for (let i = start; i < end; i++) {
      const t = this.cellTriIndices[i];
      const ny = normals[t * 3 + 1];
      // Strictly upward-facing exterior ground surfaces only (never underside triangles!)
      if (ny < 0.42) continue;

      const o = t * 9;
      const ax = verts[o];
      const az = verts[o + 2];
      const bx = verts[o + 3];
      const bz = verts[o + 5];
      const cxV = verts[o + 6];
      const czV = verts[o + 8];

      // 2D barycentric test in XZ plane
      const v0x = cxV - ax;
      const v0z = czV - az;
      const v1x = bx - ax;
      const v1z = bz - az;
      const v2x = wx - ax;
      const v2z = wz - az;

      const dot00 = v0x * v0x + v0z * v0z;
      const dot01 = v0x * v1x + v0z * v1z;
      const dot02 = v0x * v2x + v0z * v2z;
      const dot11 = v1x * v1x + v1z * v1z;
      const dot12 = v1x * v2x + v1z * v2z;
      const denom = dot00 * dot11 - dot01 * dot01;
      if (Math.abs(denom) < 1e-9) continue;

      const invD = 1 / denom;
      const u = (dot11 * dot02 - dot01 * dot12) * invD;
      const v = (dot00 * dot12 - dot01 * dot02) * invD;
      if (u < -0.002 || v < -0.002 || u + v > 1.002) continue;

      const ay = verts[o + 1];
      const by = verts[o + 4];
      const cyV = verts[o + 7];
      const hitY = ay + u * (cyV - ay) + v * (by - ay);

      if (hitY <= ceilY && hitY > bestBelow) {
        bestBelow = hitY;
      }
      if (hitY > highestAny) {
        highestAny = hitY;
      }
    }

    if (bestBelow > -Infinity) return bestBelow;
    if (highestAny > -Infinity) return highestAny;
    return null;
  }

  /**
   * Samples the highest solid surface hit from directly above (used for cover heightmap analysis).
   */
  public sampleHighestSurfaceY(wx: number, wz: number): number | null {
    if (this.triCount === 0) return null;
    const cx = Math.floor((wx - this.gridOriginX) * this.invCellSize);
    const cz = Math.floor((wz - this.gridOriginZ) * this.invCellSize);
    if (cx < 0 || cx >= this.gridW || cz < 0 || cz >= this.gridD) return null;

    const cell = cz * this.gridW + cx;
    const start = this.cellOffsets[cell];
    const end = this.cellOffsets[cell + 1];
    if (start === end) return null;

    const verts = this.verts;
    let highest = -Infinity;

    for (let i = start; i < end; i++) {
      const t = this.cellTriIndices[i];
      const o = t * 9;
      const ax = verts[o];
      const az = verts[o + 2];
      const bx = verts[o + 3];
      const bz = verts[o + 5];
      const cxV = verts[o + 6];
      const czV = verts[o + 8];

      const v0x = cxV - ax;
      const v0z = czV - az;
      const v1x = bx - ax;
      const v1z = bz - az;
      const v2x = wx - ax;
      const v2z = wz - az;

      const dot00 = v0x * v0x + v0z * v0z;
      const dot01 = v0x * v1x + v0z * v1z;
      const dot02 = v0x * v2x + v0z * v2z;
      const dot11 = v1x * v1x + v1z * v1z;
      const dot12 = v1x * v2x + v1z * v2z;
      const denom = dot00 * dot11 - dot01 * dot01;
      if (Math.abs(denom) < 1e-9) continue;

      const invD = 1 / denom;
      const u = (dot11 * dot02 - dot01 * dot12) * invD;
      const v = (dot00 * dot12 - dot01 * dot02) * invD;
      if (u < -0.002 || v < -0.002 || u + v > 1.002) continue;

      const ay = verts[o + 1];
      const by = verts[o + 4];
      const cyV = verts[o + 7];
      const hitY = ay + u * (cyV - ay) + v * (by - ay);
      if (hitY > highest) highest = hitY;
    }

    return highest > -Infinity ? highest : null;
  }

  /**
   * Resolves sliding 3D cylinder collision against ALL non-walkable mesh surfaces
   * (bunkers, walls, snow berms, rocks, trees, crates) so characters never clip through anything.
   */
  public resolveCylinderCollision(
    wx: number,
    wz: number,
    feetY: number,
    radius: number,
    height: number
  ): { x: number; z: number; hit: boolean } {
    if (this.triCount === 0) return { x: wx, z: wz, hit: false };

    let x = wx;
    let z = wz;
    let anyHit = false;

    const stepHeight = 0.42; // walkable step/slope clearance
    const minBodyY = feetY + stepHeight;
    const maxBodyY = feetY + height;
    const midY1 = feetY + Math.min(height * 0.45, 0.72);
    const midY2 = feetY + Math.min(height * 0.8, 1.32);
    const radSq = radius * radius;
    const verts = this.verts;
    const normals = this.normals;
    const triMinY = this.triMinY;
    const triMaxY = this.triMaxY;
    const out = this.tmpClosest;

    for (let iter = 0; iter < 4; iter++) {
      let iterHit = false;
      const stamp = this.nextStamp();
      const c0x = Math.max(0, Math.min(this.gridW - 1, Math.floor((x - radius - this.gridOriginX) * this.invCellSize)));
      const c1x = Math.max(0, Math.min(this.gridW - 1, Math.floor((x + radius - this.gridOriginX) * this.invCellSize)));
      const c0z = Math.max(0, Math.min(this.gridD - 1, Math.floor((z - radius - this.gridOriginZ) * this.invCellSize)));
      const c1z = Math.max(0, Math.min(this.gridD - 1, Math.floor((z + radius - this.gridOriginZ) * this.invCellSize)));

      for (let cz = c0z; cz <= c1z; cz++) {
        const row = cz * this.gridW;
        for (let cx = c0x; cx <= c1x; cx++) {
          const cell = row + cx;
          const start = this.cellOffsets[cell];
          const end = this.cellOffsets[cell + 1];

          for (let i = start; i < end; i++) {
            const t = this.cellTriIndices[i];
            if (this.visitedStamp[t] === stamp) continue;
            this.visitedStamp[t] = stamp;

            // Vertical overlap check with character torso/head
            if (triMaxY[t] < minBodyY || triMinY[t] > maxBodyY) continue;

            // Skip walkable flat/gentle ground triangles (|ny| > 0.72 => slope < ~44 deg)
            const ny = normals[t * 3 + 1];
            if (Math.abs(ny) > 0.72) continue;

            const o = t * 9;
            const ax = verts[o];
            const ay = verts[o + 1];
            const az = verts[o + 2];
            const bx = verts[o + 3];
            const by = verts[o + 4];
            const bz = verts[o + 5];
            const cxV = verts[o + 6];
            const cyV = verts[o + 7];
            const czV = verts[o + 8];

            // Test two body-height samples (hip & chest) against triangle for accurate cylinder depenetration
            for (let sIdx = 0; sIdx < 2; sIdx++) {
              const sampleY = sIdx === 0 ? midY1 : midY2;
              if (sampleY > maxBodyY) continue;
              closestPointOnTriangle(x, sampleY, z, ax, ay, az, bx, by, bz, cxV, cyV, czV, out);
              const qx = out[0];
              const qy = out[1];
              const qz = out[2];

              // Ignore contact points strictly below step-up threshold or above head
              if (qy < minBodyY || qy > maxBodyY) continue;

              const dx = x - qx;
              const dz = z - qz;
              const dSq = dx * dx + dz * dz;
              if (dSq < radSq) {
                const dist = Math.sqrt(dSq);
                let pushX: number;
                let pushZ: number;
                if (dist > 1e-5) {
                  const pen = radius - dist + 0.004;
                  pushX = (dx / dist) * pen;
                  pushZ = (dz / dist) * pen;
                } else {
                  const nx = normals[t * 3];
                  const nz = normals[t * 3 + 2];
                  const nLen = Math.hypot(nx, nz) || 1;
                  pushX = (nx / nLen) * (radius * 0.5);
                  pushZ = (nz / nLen) * (radius * 0.5);
                }
                x += pushX;
                z += pushZ;
                iterHit = true;
                anyHit = true;
              }
            }
          }
        }
      }

      if (!iterHit) break;
    }

    return { x, z, hit: anyHit };
  }

  /**
   * Checks whether a character footprint at (wx, wz) has solid ground underneath
   * and is not stepping off an open outer edge into empty void.
   */
  public hasSafeGroundFootprint(
    wx: number,
    wz: number,
    refFeetY: number,
    radius: number
  ): { safe: boolean; groundY: number | null } {
    const centerY = this.sampleGroundHeight(wx, wz, refFeetY, 0.95);
    if (centerY === null || centerY < refFeetY - 2.2) {
      return { safe: false, groundY: null };
    }
    const probeR = Math.max(0.28, radius * 0.72);
    const probes: Array<[number, number]> = [
      [wx + probeR, wz],
      [wx - probeR, wz],
      [wx, wz + probeR],
      [wx, wz - probeR],
    ];
    for (let i = 0; i < probes.length; i++) {
      const py = this.sampleGroundHeight(probes[i][0], probes[i][1], centerY, 1.35);
      if (py === null || py < centerY - 2.2) {
        return { safe: false, groundY: centerY };
      }
    }
    return { safe: true, groundY: centerY };
  }

  /**
   * Enforces invisible boundary walls around all outer edges of the GLB map plus
   * automatic void-edge sliding so players & bots can never fall off into empty space.
   */
  public enforceBoundaryWalls(
    prevWx: number,
    prevWz: number,
    nextWx: number,
    nextWz: number,
    curFeetY: number,
    radius: number
  ): { x: number; z: number; groundY: number | null; hitBoundary: boolean } {
    const pb = this.playableBounds;
    const minX = pb.minX + radius;
    const maxX = pb.maxX - radius;
    const minZ = pb.minZ + radius;
    const maxZ = pb.maxZ - radius;

    let x = Math.max(minX, Math.min(maxX, nextWx));
    let z = Math.max(minZ, Math.min(maxZ, nextWz));
    let hitBoundary = x !== nextWx || z !== nextWz;

    const fullCheck = this.hasSafeGroundFootprint(x, z, curFeetY, radius);
    if (fullCheck.safe) {
      return { x, z, groundY: fullCheck.groundY, hitBoundary };
    }

    // Smooth wall-sliding along organic/curved outer map edges so players glide without falling into void
    hitBoundary = true;
    const clampedPrevX = Math.max(minX, Math.min(maxX, prevWx));
    const clampedPrevZ = Math.max(minZ, Math.min(maxZ, prevWz));

    const tryX = this.hasSafeGroundFootprint(x, clampedPrevZ, curFeetY, radius);
    if (tryX.safe) {
      return { x, z: clampedPrevZ, groundY: tryX.groundY, hitBoundary: true };
    }
    const tryZ = this.hasSafeGroundFootprint(clampedPrevX, z, curFeetY, radius);
    if (tryZ.safe) {
      return { x: clampedPrevX, z, groundY: tryZ.groundY, hitBoundary: true };
    }

    const fallbackY = this.raycastGroundContinuous(clampedPrevX, clampedPrevZ, curFeetY);
    return { x: clampedPrevX, z: clampedPrevZ, groundY: fallbackY, hitBoundary: true };
  }

  /**
   * Clamps a 2D arena coordinate cleanly inside the GLB invisible boundary walls.
   */
  public clamp2DPoint(x2D: number, y2D: number, radius2D: number): Vec2 {
    const radW = radius2D * WORLD_SCALE;
    const pb = this.playableBounds;
    const wx = Math.max(pb.minX + radW, Math.min(pb.maxX - radW, (x2D - WORLD_WIDTH * 0.5) * WORLD_SCALE));
    const wz = Math.max(pb.minZ + radW, Math.min(pb.maxZ - radW, (y2D - WORLD_HEIGHT * 0.5) * WORLD_SCALE));
    return { x: to2DX(wx), y: to2DY(wz) };
  }

  /**
   * Exact double-sided Möller–Trumbore ray-segment test against all GLB triangles
   * along the 2D XZ grid cells crossed by [p0, p1].
   */
  public raycastSegment(
    p0x: number,
    p0y: number,
    p0z: number,
    p1x: number,
    p1y: number,
    p1z: number
  ): GlbRaycastHit | null {
    if (this.triCount === 0) return null;

    const dx = p1x - p0x;
    const dy = p1y - p0y;
    const dz = p1z - p0z;
    const segLen = Math.hypot(dx, dy, dz);
    if (segLen < 1e-6) return null;

    const invLen = 1 / segLen;
    const dirX = dx * invLen;
    const dirY = dy * invLen;
    const dirZ = dz * invLen;

    const segMinY = Math.min(p0y, p1y) - 0.02;
    const segMaxY = Math.max(p0y, p1y) + 0.02;
    const segMinX = Math.min(p0x, p1x);
    const segMaxX = Math.max(p0x, p1x);
    const segMinZ = Math.min(p0z, p1z);
    const segMaxZ = Math.max(p0z, p1z);

    if (
      segMaxX < this.minX ||
      segMinX > this.maxX ||
      segMaxY < this.minY ||
      segMinY > this.maxY ||
      segMaxZ < this.minZ ||
      segMinZ > this.maxZ
    ) {
      return null;
    }

    const stamp = this.nextStamp();
    const verts = this.verts;
    const normals = this.normals;
    const triMinY = this.triMinY;
    const triMaxY = this.triMaxY;

    let bestDist = segLen + 1e-4;
    let bestTri = -1;

    // 2D grid cell traversal (DDA for long rays, direct AABB for short sub-steps)
    const c0x = Math.max(0, Math.min(this.gridW - 1, Math.floor((segMinX - this.gridOriginX) * this.invCellSize)));
    const c1x = Math.max(0, Math.min(this.gridW - 1, Math.floor((segMaxX - this.gridOriginX) * this.invCellSize)));
    const c0z = Math.max(0, Math.min(this.gridD - 1, Math.floor((segMinZ - this.gridOriginZ) * this.invCellSize)));
    const c1z = Math.max(0, Math.min(this.gridD - 1, Math.floor((segMaxZ - this.gridOriginZ) * this.invCellSize)));

    const testCell = (cx: number, cz: number): void => {
      const cell = cz * this.gridW + cx;
      const start = this.cellOffsets[cell];
      const end = this.cellOffsets[cell + 1];
      for (let i = start; i < end; i++) {
        const t = this.cellTriIndices[i];
        if (this.visitedStamp[t] === stamp) continue;
        this.visitedStamp[t] = stamp;

        if (triMaxY[t] < segMinY || triMinY[t] > segMaxY) continue;

        const o = t * 9;
        const ax = verts[o];
        const ay = verts[o + 1];
        const az = verts[o + 2];
        const e1x = verts[o + 3] - ax;
        const e1y = verts[o + 4] - ay;
        const e1z = verts[o + 5] - az;
        const e2x = verts[o + 6] - ax;
        const e2y = verts[o + 7] - ay;
        const e2z = verts[o + 8] - az;

        const hx = dirY * e2z - dirZ * e2y;
        const hy = dirZ * e2x - dirX * e2z;
        const hz = dirX * e2y - dirY * e2x;
        const a = e1x * hx + e1y * hy + e1z * hz;
        if (Math.abs(a) < EPS) continue;

        const f = 1 / a;
        const sx = p0x - ax;
        const sy = p0y - ay;
        const sz = p0z - az;
        const u = f * (sx * hx + sy * hy + sz * hz);
        if (u < 0 || u > 1) continue;

        const qx = sy * e1z - sz * e1y;
        const qy = sz * e1x - sx * e1z;
        const qz = sx * e1y - sy * e1x;
        const v = f * (dirX * qx + dirY * qy + dirZ * qz);
        if (v < 0 || u + v > 1) continue;

        const dist = f * (e2x * qx + e2y * qy + e2z * qz);
        if (dist >= 0 && dist < bestDist) {
          bestDist = dist;
          bestTri = t;
        }
      }
    };

    if ((c1x - c0x + 1) * (c1z - c0z + 1) <= 16) {
      for (let cz = c0z; cz <= c1z; cz++) {
        for (let cx = c0x; cx <= c1x; cx++) {
          testCell(cx, cz);
        }
      }
    } else {
      // Amanatides-Woo 2D DDA step along XZ projection
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (this.cellSize * 0.45)));
      let prevCx = -1;
      let prevCz = -1;
      for (let s = 0; s <= steps; s++) {
        const frac = s / steps;
        if (frac * segLen > bestDist) break;
        const sx = p0x + dx * frac;
        const sz = p0z + dz * frac;
        const cx = Math.floor((sx - this.gridOriginX) * this.invCellSize);
        const cz = Math.floor((sz - this.gridOriginZ) * this.invCellSize);
        if (cx === prevCx && cz === prevCz) continue;
        prevCx = cx;
        prevCz = cz;
        if (cx >= 0 && cx < this.gridW && cz >= 0 && cz < this.gridD) {
          testCell(cx, cz);
        }
      }
    }

    if (bestTri < 0) return null;

    let nx = normals[bestTri * 3];
    let ny = normals[bestTri * 3 + 1];
    let nz = normals[bestTri * 3 + 2];
    // Orient hit normal back toward incoming ray so decals & droplets face outward
    if (nx * dirX + ny * dirY + nz * dirZ > 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }

    return {
      t: bestDist * invLen,
      distance: bestDist,
      x: p0x + dirX * bestDist,
      y: p0y + dirY * bestDist,
      z: p0z + dirZ * bestDist,
      nx,
      ny,
      nz,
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
    return hit === null;
  }
}

/**
 * Extracts tactical cover bunkers (for Bot AI cover-seeking & peeking), guaranteed-walkable
 * Blue/Red team spawns (Blue in the open rear +Z area behind bunkers facing the Atlas -Z front vista),
 * power-up coordinates, and exact initial player camera yaw from the loaded GLB collider.
 */
function analyzeGlbBattlefieldLayout(collider: GlbSpatialCollider): {
  bunkers: BunkerDef[];
  blueSpawns: Vec2[];
  redSpawns: Vec2[];
  powerUpSpawns: Vec2[];
  playerStartYaw: number;
} {
  const b = collider.playableBounds;
  const spanX = Math.max(8, b.maxX - b.minX);
  const spanZ = Math.max(8, b.maxZ - b.minZ);
  const centerX = (b.minX + b.maxX) * 0.5;
  const centerZ = (b.minZ + b.maxZ) * 0.5;
  const step = Math.max(1.4, Math.min(3.5, Math.max(spanX, spanZ) / 56));
  const cols = Math.max(10, Math.min(64, Math.floor(spanX / step)));
  const rows = Math.max(10, Math.min(56, Math.floor(spanZ / step)));
  const dx = spanX / cols;
  const dz = spanZ / rows;

  const floorGrid = new Float32Array(cols * rows);
  const coverHeightGrid = new Float32Array(cols * rows);
  const walkableGrid = new Uint8Array(cols * rows);
  const coverGrid = new Uint8Array(cols * rows);

  // Sample top snow ground height and obstruction height across the 4x-scaled arena
  const validFloors: number[] = [];
  for (let r = 0; r < rows; r++) {
    const wz = b.minZ + (r + 0.5) * dz;
    for (let c = 0; c < cols; c++) {
      const wx = b.minX + (c + 0.5) * dx;
      const idx = r * cols + c;
      const gY = collider.raycastTopGroundY(wx, wz);
      const topY = collider.sampleHighestSurfaceY(wx, wz);

      if (gY === null) {
        floorGrid[idx] = NaN;
        continue;
      }
      floorGrid[idx] = gY;
      validFloors.push(gY);

      const colCheck = collider.resolveCylinderCollision(wx, wz, gY, 0.55, 1.8);
      const relH = topY !== null ? topY - gY : 0;

      // Detect elevated bunker/rock/crate/berm cover cells above local ground
      if ((relH >= 0.7 && relH <= 6.0) || (colCheck.hit && relH >= 0.45)) {
        coverGrid[idx] = 1;
        coverHeightGrid[idx] = Math.max(1.1, Math.min(3.6, relH));
      } else if (!colCheck.hit && Math.abs(gY) < 12.0) {
        walkableGrid[idx] = 1;
      }
    }
  }

  validFloors.sort((a, bVal) => a - bVal);
  const medianFloor = validFloors.length > 0 ? validFloors[Math.floor(validFloors.length * 0.45)] : 0;

  // Also detect solid convex hills/mounds/bunkers whose top surface rises above the surrounding snow floor
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      const idx = r * cols + c;
      if (coverGrid[idx]) continue;
      const y = floorGrid[idx];
      if (!Number.isFinite(y)) continue;
      const n1 = floorGrid[(r - 1) * cols + c];
      const n2 = floorGrid[(r + 1) * cols + c];
      const n3 = floorGrid[r * cols + (c - 1)];
      const n4 = floorGrid[r * cols + (c + 1)];
      const minNeighbor = Math.min(
        Number.isFinite(n1) ? n1 : y,
        Number.isFinite(n2) ? n2 : y,
        Number.isFinite(n3) ? n3 : y,
        Number.isFinite(n4) ? n4 : y
      );
      const localJump = y - minNeighbor;
      const aboveFloor = y - medianFloor;
      if (localJump > 0.65 || (aboveFloor > 1.0 && aboveFloor < 5.0 && walkableGrid[idx] === 0)) {
        coverGrid[idx] = 1;
        coverHeightGrid[idx] = Math.max(1.15, Math.min(3.2, Math.max(localJump, aboveFloor)));
        walkableGrid[idx] = 0;
      }
    }
  }

  // Flood-fill connected cover cells into merged invisible tactical BunkerDefs for Bot AI
  const visited = new Uint8Array(cols * rows);
  const bunkers: BunkerDef[] = [];
  const queue: number[] = [];

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      const startIdx = r * cols + c;
      if (!coverGrid[startIdx] || visited[startIdx]) continue;

      let minC = c;
      let maxC = c;
      let minR = r;
      let maxR = r;
      let cellCount = 0;
      let maxH = 1.2;

      queue.length = 0;
      queue.push(startIdx);
      visited[startIdx] = 1;

      while (queue.length > 0) {
        const cur = queue.pop()!;
        const cr = Math.floor(cur / cols);
        const cc = cur % cols;
        cellCount++;
        if (cc < minC) minC = cc;
        if (cc > maxC) maxC = cc;
        if (cr < minR) minR = cr;
        if (cr > maxR) maxR = cr;
        if (coverHeightGrid[cur] > maxH) maxH = coverHeightGrid[cur];

        if (maxC - minC > 6 || maxR - minR > 6) continue;

        const dirs = [
          [cr - 1, cc],
          [cr + 1, cc],
          [cr, cc - 1],
          [cr, cc + 1],
        ];
        for (const [nr, nc] of dirs) {
          if (nr <= 0 || nr >= rows - 1 || nc <= 0 || nc >= cols - 1) continue;
          const nIdx = nr * cols + nc;
          if (coverGrid[nIdx] && !visited[nIdx]) {
            visited[nIdx] = 1;
            queue.push(nIdx);
          }
        }
      }

      if (cellCount < 2) continue;
      const wMeters = (maxC - minC + 1) * dx;
      const dMeters = (maxR - minR + 1) * dz;
      // Ignore massive outer terrain cliffs so bots only use true arena cover bunkers
      if (wMeters > 18 || dMeters > 18) continue;

      const centerWx = b.minX + ((minC + maxC + 1) * 0.5) * dx;
      const centerWz = b.minZ + ((minR + maxR + 1) * 0.5) * dz;

      // Skip bunkers right on extreme North/South spawn strips so spawns stay wide open
      if (centerWz < b.minZ + spanZ * 0.14 || centerWz > b.maxZ - spanZ * 0.14) continue;

      bunkers.push({
        id: `glb_cov_${bunkers.length}`,
        kind: 'rock',
        x: to2DX(centerWx),
        y: to2DY(centerWz),
        w: Math.max(36, Math.min(180, wMeters / WORLD_SCALE)),
        h: Math.max(36, Math.min(180, dMeters / WORLD_SCALE)),
        heightFactor: Math.round(Math.max(18, Math.min(36, maxH * 14))),
        tall: maxH >= 1.55,
        invisible: true,
      });

      if (bunkers.length >= 24) break;
    }
    if (bunkers.length >= 24) break;
  }

  // Helper: pick 4 well-spaced open-area walkable team spawns in a target Z band (facing along Z axis)
  // Blue spawns sit in the open rear (+Z) zone behind bunkers looking straight down -Z toward the Atlas front vista!
  const pickTeamSpawnsZ = (
    zMinFrac: number,
    zMaxFrac: number,
    desiredZFrac: number,
    xLaneFracs: readonly number[],
    fallbackWz: number
  ): { spawns: Vec2[]; primaryWorld: { wx: number; wz: number } } => {
    const candidates: Array<{ wx: number; wz: number; score: number; openNeighbors: number }> = [];
    const zLo = b.minZ + spanZ * zMinFrac;
    const zHi = b.minZ + spanZ * zMaxFrac;
    const xLo = b.minX + spanX * 0.18;
    const xHi = b.maxX - spanX * 0.18;

    for (let r = 1; r < rows - 1; r++) {
      const wz = b.minZ + (r + 0.5) * dz;
      if (wz < zLo || wz > zHi) continue;
      for (let c = 1; c < cols - 1; c++) {
        const wx = b.minX + (c + 0.5) * dx;
        if (wx < xLo || wx > xHi) continue;
        const idx = r * cols + c;
        if (!walkableGrid[idx]) continue;

        let openNeighbors = 0;
        let nearbyCover = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nIdx = (r + dr) * cols + (c + dc);
            if (walkableGrid[nIdx]) openNeighbors++;
            if (coverGrid[nIdx]) nearbyCover++;
          }
        }
        if (openNeighbors < 5) continue;

        const gY = floorGrid[idx];
        // Verify wide open body clearance (1.15m radius) so player/bots NEVER spawn snug against a bunker
        const wideClear = collider.resolveCylinderCollision(wx, wz, gY, 1.15, 1.8);
        if (wideClear.hit) continue;

        const flatness = Math.abs(gY - medianFloor);
        const score = openNeighbors * 14 - nearbyCover * 16 - flatness * 3.5;
        candidates.push({ wx, wz, score, openNeighbors });
      }
    }

    const chosen: Vec2[] = [];
    let primaryWorld = { wx: centerX, wz: fallbackWz };
    const desiredWz = b.minZ + spanZ * desiredZFrac;
    const minSpacing = Math.max(4.2, Math.min(12, spanX * 0.06));

    xLaneFracs.forEach((xf, laneIdx) => {
      const desiredWx = b.minX + spanX * xf;
      let best: { wx: number; wz: number } | null = null;
      let bestCost = Infinity;

      for (const cand of candidates) {
        const xDist = Math.abs(cand.wx - desiredWx);
        const zDist = Math.abs(cand.wz - desiredWz);
        let tooClose = false;
        for (const ex of chosen) {
          const exWx = (ex.x - WORLD_WIDTH * 0.5) * WORLD_SCALE;
          const exWz = (ex.y - WORLD_HEIGHT * 0.5) * WORLD_SCALE;
          if (Math.hypot(cand.wx - exWx, cand.wz - exWz) < minSpacing) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;
        // For index 0 (human player), heavily reward wide-open flat snow behind the bunkers facing the front vista
        const openBias = laneIdx === 0 ? cand.score * 0.28 : cand.score * 0.14;
        const cost = xDist * 1.8 + zDist * 1.6 - openBias;
        if (cost < bestCost) {
          bestCost = cost;
          best = cand;
        }
      }

      if (best) {
        if (laneIdx === 0) primaryWorld = { wx: best.wx, wz: best.wz };
        chosen.push({ x: to2DX(best.wx), y: to2DY(best.wz) });
      } else {
        if (laneIdx === 0) primaryWorld = { wx: desiredWx, wz: fallbackWz };
        chosen.push({ x: to2DX(desiredWx), y: to2DY(fallbackWz) });
      }
    });

    return { spawns: chosen, primaryWorld };
  };

  // Blue Team (index 0 = Human player): open rear (+Z) area behind the central bunkers looking straight at Atlas front vista (-Z)
  const bluePick = pickTeamSpawnsZ(
    0.62,
    0.84,
    0.72,
    [0.5, 0.36, 0.64, 0.44],
    b.minZ + spanZ * 0.72
  );
  // Red Team: opposite (-Z) side across the snow bunkers
  const redPick = pickTeamSpawnsZ(
    0.16,
    0.38,
    0.27,
    [0.5, 0.64, 0.36, 0.56],
    b.minZ + spanZ * 0.27
  );
  // Power-ups: central snow corridor between Blue & Red
  const powerUpPick = pickTeamSpawnsZ(
    0.42,
    0.58,
    0.5,
    [0.34, 0.5, 0.66, 0.42],
    centerZ
  );

  // Aim initial player camera cleanly from open rear spawn straight across bunkers toward the Atlas front vista (-Z)
  const vistaTargetX = centerX;
  const vistaTargetZ = centerZ - spanZ * 0.14;
  const lookDx = vistaTargetX - bluePick.primaryWorld.wx;
  const lookDz = vistaTargetZ - bluePick.primaryWorld.wz;
  const playerStartYaw = Math.hypot(lookDx, lookDz) > 0.5 ? Math.atan2(-lookDx, -lookDz) : 0;

  return {
    bunkers,
    blueSpawns: bluePick.spawns,
    redSpawns: redPick.spawns,
    powerUpSpawns: powerUpPick.spawns,
    playerStartYaw,
  };
}

/**
 * Loads `mesh.glb` using Three.js GLTFLoader WITHOUT altering its textures, materials, or geometry,
 * auto-scales it to match 1.82m paintball operators, aligns the snow floor to y=0, and builds
 * full-surface automatic collision + tactical bot cover & spawns.
 */
export async function loadGlbArena(
  url: string,
  anisotropy: number
): Promise<GlbArenaLoadResult> {
  const loader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  loader.setDRACOLoader(dracoLoader);

  try {
    const gltf = await loader.loadAsync(url);
    const glbScene = gltf.scene;

    // Enforce solid opaque FrontSide rendering on every material so snow ground and bunkers
    // render completely solid, crisp, and opaque (never semi-transparent or see-through),
    // while keeping original geometry and texture maps intact.
    glbScene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          if (!mat) continue;
          mat.side = THREE.FrontSide;
          mat.transparent = false;
          mat.opacity = 1;
          mat.depthWrite = true;
          mat.depthTest = true;
          mat.alphaTest = 0;
          mat.blending = THREE.NormalBlending;
          if ('transmission' in mat) {
            (mat as THREE.MeshPhysicalMaterial).transmission = 0;
          }
          mat.needsUpdate = true;

          const std = mat as THREE.MeshStandardMaterial;
          if (std.map) {
            std.map.anisotropy = Math.max(std.map.anisotropy || 1, anisotropy);
          }
          if (std.normalMap) {
            std.normalMap.anisotropy = Math.max(std.normalMap.anisotropy || 1, anisotropy);
          }
        }
      }
    });

    // Wrap glbScene in a root group so alignment & character-proportion scaling never mutate vertex buffers
    const rootGroup = new THREE.Group();
    rootGroup.name = 'UludagGlbArenaRoot';
    rootGroup.add(glbScene);
    rootGroup.updateMatrixWorld(true);

    // 1. Preserve original Atlas orientation (rotationY = 0) so front-facing vista looks straight down -Z!
    glbScene.rotation.set(0, 0, 0);
    rootGroup.updateMatrixWorld(true);

    // 2. Uniformly scale 4x larger so SPZ splat points stay ultra-crisp without close-range separation/blur
    // and players have generous open space around every snow bunker (1:1 synced with SPZ via alignedTransform).
    const orientedBox = new THREE.Box3().setFromObject(glbScene);
    const orientedSize = new THREE.Vector3();
    const orientedCenter = new THREE.Vector3();
    orientedBox.getSize(orientedSize);
    orientedBox.getCenter(orientedCenter);

    const maxHoriz = Math.max(orientedSize.x, orientedSize.z, 0.001);
    const ULUDAG_SPZ_SCALE_MULT = 4.0;
    const targetHorizMeters = WORLD_WIDTH * WORLD_SCALE * 0.96 * 1.5 * ULUDAG_SPZ_SCALE_MULT; // 4x scale (~322.5m)
    const uniformScale = targetHorizMeters / maxHoriz;

    rootGroup.scale.setScalar(uniformScale);
    rootGroup.position.set(
      -orientedCenter.x * uniformScale,
      -orientedBox.min.y * uniformScale,
      -orientedCenter.z * uniformScale
    );
    rootGroup.updateMatrixWorld(true);

    // 3. Build spatial collider sized cleanly for 4x world span & align central snow floor to y = 0
    const cellSize = Math.max(1.8, Math.min(4.5, targetHorizMeters / 72));
    let collider = new GlbSpatialCollider(rootGroup, cellSize);

    const floorSamples: number[] = [];
    const sampleMinX = collider.minX + (collider.maxX - collider.minX) * 0.25;
    const sampleMaxX = collider.maxX - (collider.maxX - collider.minX) * 0.25;
    const sampleMinZ = collider.minZ + (collider.maxZ - collider.minZ) * 0.25;
    const sampleMaxZ = collider.maxZ - (collider.maxZ - collider.minZ) * 0.25;

    for (let ix = 0; ix <= 12; ix++) {
      const wx = sampleMinX + ((sampleMaxX - sampleMinX) * ix) / 12;
      for (let iz = 0; iz <= 12; iz++) {
        const wz = sampleMinZ + ((sampleMaxZ - sampleMinZ) * iz) / 12;
        const h = collider.raycastTopGroundY(wx, wz);
        if (h !== null) floorSamples.push(h);
      }
    }

    if (floorSamples.length > 8) {
      floorSamples.sort((a, bVal) => a - bVal);
      // 25th-percentile height reliably targets the central playable snow floor
      const floorY = floorSamples[Math.floor(floorSamples.length * 0.25)];
      if (Math.abs(floorY) > 0.05) {
        rootGroup.position.y -= floorY;
        rootGroup.updateMatrixWorld(true);
        collider = new GlbSpatialCollider(rootGroup, cellSize);
      }
    }

    // 4. Tighten playableBounds to the solid snow-ground perimeter & mount invisible perimeter boundary walls
    let groundMinX = Infinity;
    let groundMaxX = -Infinity;
    let groundMinZ = Infinity;
    let groundMaxZ = -Infinity;
    const scanSteps = 28;
    for (let ix = 0; ix <= scanSteps; ix++) {
      const wx = collider.minX + ((collider.maxX - collider.minX) * ix) / scanSteps;
      for (let iz = 0; iz <= scanSteps; iz++) {
        const wz = collider.minZ + ((collider.maxZ - collider.minZ) * iz) / scanSteps;
        const h = collider.raycastTopGroundY(wx, wz);
        if (h !== null && Math.abs(h) < 16.0) {
          if (wx < groundMinX) groundMinX = wx;
          if (wx > groundMaxX) groundMaxX = wx;
          if (wz < groundMinZ) groundMinZ = wz;
          if (wz > groundMaxZ) groundMaxZ = wz;
        }
      }
    }
    if (groundMaxX - groundMinX > 16 && groundMaxZ - groundMinZ > 16) {
      const edgeInset = 2.0;
      collider.playableBounds = {
        minX: Math.max(collider.playableBounds.minX, groundMinX + edgeInset),
        maxX: Math.min(collider.playableBounds.maxX, groundMaxX - edgeInset),
        minZ: Math.max(collider.playableBounds.minZ, groundMinZ + edgeInset),
        maxZ: Math.min(collider.playableBounds.maxZ, groundMaxZ - edgeInset),
      };
    }

    // Add 4 invisible boundary wall meshes synced to playableBounds (never alters glbScene geometry)
    const pb = collider.playableBounds;
    const wallSpanX = Math.max(4, pb.maxX - pb.minX);
    const wallSpanZ = Math.max(4, pb.maxZ - pb.minZ);
    const wallCx = (pb.minX + pb.maxX) * 0.5;
    const wallCz = (pb.minZ + pb.maxZ) * 0.5;
    const wallH = 48;
    const wallThick = 1.0;
    const invWallMat = new THREE.MeshBasicMaterial({
      visible: false,
      depthWrite: false,
    });
    const invWallGroup = new THREE.Group();
    invWallGroup.name = 'GlbInvisibleBoundaryWalls';
    const wallSpecs: Array<[string, number, number, number, number, number]> = [
      ['North', wallCx, wallH * 0.5 - 6, pb.minZ - wallThick * 0.5, wallSpanX + wallThick * 2, wallThick],
      ['South', wallCx, wallH * 0.5 - 6, pb.maxZ + wallThick * 0.5, wallSpanX + wallThick * 2, wallThick],
      ['West', pb.minX - wallThick * 0.5, wallH * 0.5 - 6, wallCz, wallThick, wallSpanZ + wallThick * 2],
      ['East', pb.maxX + wallThick * 0.5, wallH * 0.5 - 6, wallCz, wallThick, wallSpanZ + wallThick * 2],
    ];
    for (const [label, wx, wy, wz, sx, sz] of wallSpecs) {
      const wMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, wallH, sz), invWallMat);
      wMesh.name = `GlbInvisibleBoundaryWall_${label}`;
      wMesh.position.set(wx, wy, wz);
      wMesh.castShadow = false;
      wMesh.receiveShadow = false;
      wMesh.visible = false;
      invWallGroup.add(wMesh);
    }

    const arenaWrapper = new THREE.Group();
    arenaWrapper.name = 'UludagGlbArenaContainer';
    arenaWrapper.add(rootGroup);
    arenaWrapper.add(invWallGroup);
    arenaWrapper.updateMatrixWorld(true);

    const finalBox = new THREE.Box3().setFromObject(rootGroup);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    finalBox.getCenter(center);
    finalBox.getSize(size);

    const { bunkers, blueSpawns, redSpawns, powerUpSpawns, playerStartYaw } =
      analyzeGlbBattlefieldLayout(collider);

    const dispose = () => {
      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      const texs = new Set<THREE.Texture>();

      arenaWrapper.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) geos.add(mesh.geometry);
        if (mesh.material) {
          const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of list) {
            mats.add(m);
            const std = m as THREE.MeshStandardMaterial;
            if (std.map) texs.add(std.map);
            if (std.normalMap) texs.add(std.normalMap);
            if (std.roughnessMap) texs.add(std.roughnessMap);
            if (std.metalnessMap) texs.add(std.metalnessMap);
            if (std.aoMap) texs.add(std.aoMap);
            if (std.emissiveMap) texs.add(std.emissiveMap);
            if (std.bumpMap) texs.add(std.bumpMap);
            if (std.alphaMap) texs.add(std.alphaMap);
          }
        }
      });

      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
      arenaWrapper.clear();
    };

    const alignedTransform: GlbAlignedTransform = {
      position: rootGroup.position.clone(),
      rotationY: glbScene.rotation.y,
      uniformScale,
    };

    const setMeshVisibility = (visible: boolean) => {
      glbScene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.visible = visible;
        }
      });
      // Keep world matrices updated so Three.js Raycaster hits invisible collision meshes accurately
      arenaWrapper.updateMatrixWorld(true);
    };

    return {
      model: arenaWrapper,
      collider,
      bunkers,
      blueSpawns,
      redSpawns,
      powerUpSpawns,
      playerStartYaw,
      playableBounds: collider.playableBounds,
      alignedTransform,
      setMeshVisibility,
      center,
      size,
      triangleCount: collider.triCount,
      dispose,
    };
  } finally {
    dracoLoader.dispose();
  }
}

/**
 * Loads a GLB collision arena directly from an in-memory/IndexedDB Uint8Array via an ephemeral Blob URL.
 */
export async function loadGlbArenaFromBytes(
  bytes: Uint8Array,
  anisotropy: number
): Promise<GlbArenaLoadResult> {
  const blobUrl = URL.createObjectURL(new Blob([bytes.slice().buffer], { type: 'model/gltf-binary' }));
  try {
    return await loadGlbArena(blobUrl, anisotropy);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

