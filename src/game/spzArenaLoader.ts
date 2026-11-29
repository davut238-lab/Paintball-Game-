import { SplatFileType, SplatMesh } from '@sparkjsdev/spark';
import * as THREE from 'three';
import { WORLD_WIDTH } from './arenas';
import { GlbAlignedTransform } from './glbArenaCollider';
import { WORLD_SCALE } from './threeModels';

export interface SpzArenaLoadResult {
  rootGroup: THREE.Group;
  innerGroup: THREE.Group;
  splatMesh: SplatMesh;
  center: THREE.Vector3;
  size: THREE.Vector3;
  syncTransform: (transform: GlbAlignedTransform) => void;
  dispose: () => void;
}

/**
 * Concatenates multiple Uint8Array parts into a single contiguous Uint8Array.
 */
export function concatUint8Arrays(parts: readonly Uint8Array[]): Uint8Array {
  let totalLength = 0;
  for (let i = 0; i < parts.length; i++) {
    totalLength += parts[i].byteLength;
  }
  const merged = new Uint8Array(totalLength);
  let offset = 0;
  for (let i = 0; i < parts.length; i++) {
    merged.set(parts[i], offset);
    offset += parts[i].byteLength;
  }
  return merged;
}

/**
 * Guards against dev-server / SPA HTML fallback pages masquerading as 200 OK binary files.
 */
function isHtmlFallbackPayload(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 16) return true;
  // Trim leading ASCII whitespace
  let i = 0;
  while (
    i < Math.min(bytes.byteLength, 32) &&
    (bytes[i] === 0x20 || bytes[i] === 0x09 || bytes[i] === 0x0a || bytes[i] === 0x0d)
  ) {
    i++;
  }
  if (i >= bytes.byteLength) return true;
  // '<' (0x3c) followed by '!' or 'h'/'H' indicates HTML (<!DOCTYPE or <html)
  if (bytes[i] === 0x3c) {
    const next = bytes[i + 1];
    if (next === 0x21 || next === 0x68 || next === 0x48) {
      return true;
    }
  }
  return false;
}

/**
 * Sequentially fetches split .spz part files (part1, part2, part3) and merges them
 * into a single contiguous Uint8Array ready for Spark.js SplatMesh.
 */
export async function fetchAndMergeSpzParts(urls: readonly string[]): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  for (let i = 0; i < urls.length; i++) {
    const url = urls[i];
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`SPZ parçası okunamadı (${response.status}): ${url}`);
    }
    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) {
      throw new Error(`SPZ parçası bulunamadı (HTML fallback): ${url}`);
    }
    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (bytes.byteLength === 0 || (i === 0 && isHtmlFallbackPayload(bytes))) {
      throw new Error(`Geçersiz SPZ ikili verisi: ${url}`);
    }
    chunks.push(bytes);
  }
  return concatUint8Arrays(chunks);
}

/**
 * Sorts user-selected local .spz part files naturally (part1 -> part2 -> part3)
 * and merges them into a single Uint8Array.
 */
export async function mergeLocalSpzFiles(files: File[]): Promise<Uint8Array> {
  if (files.length === 0) {
    throw new Error('En az bir .spz dosyası veya parçası seçilmelidir.');
  }
  const sorted = [...files].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
  );
  const chunks: Uint8Array[] = [];
  for (const file of sorted) {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (bytes.byteLength > 0) {
      chunks.push(bytes);
    }
  }
  if (chunks.length === 0) {
    throw new Error('Seçilen SPZ dosyaları boş.');
  }
  return concatUint8Arrays(chunks);
}

/**
 * Creates a crystal-clear Spark.js SplatMesh from merged SPZ bytes and aligns it
 * identically to the invisible mesh.glb collision layer (exact position, rotation, and scale).
 */
export async function createSpzArenaVisual(
  mergedBytes: Uint8Array,
  alignTo?: GlbAlignedTransform | null
): Promise<SpzArenaLoadResult> {
  // Pass a fresh copy slice so Spark worker transfer/decoding never invalidates cached bytes
  const bytesForSpark = mergedBytes.slice();

  const splatMesh = new SplatMesh({
    fileBytes: bytesForSpark,
    fileType: SplatFileType.SPZ,
    fileName: 'kar_arenasi.spz',
    raycastable: false,
    lod: false,
    nonLod: true,
  });

  await splatMesh.initialized;

  const innerGroup = new THREE.Group();
  innerGroup.name = 'UludagSpzInner';
  innerGroup.add(splatMesh);

  const rootGroup = new THREE.Group();
  rootGroup.name = 'UludagSpzVisualRoot';
  rootGroup.add(innerGroup);

  const applyTransform = (transform: GlbAlignedTransform) => {
    innerGroup.rotation.set(0, transform.rotationY, 0);
    rootGroup.scale.setScalar(transform.uniformScale);
    rootGroup.position.copy(transform.position);
    rootGroup.updateMatrixWorld(true);
  };

  if (alignTo) {
    applyTransform(alignTo);
  } else {
    // Standalone 4x alignment preserving native Atlas orientation (rotationY = 0)
    // and estimating central snow floor Y via an instant (<0.5ms) 256-splat strided sample
    const rawBox = splatMesh.getBoundingBox(true);
    const rawSize = new THREE.Vector3();
    const rawCenter = new THREE.Vector3();
    rawBox.getSize(rawSize);
    rawBox.getCenter(rawCenter);

    const rotY = 0;
    const maxHoriz = Math.max(rawSize.x, rawSize.z, 0.001);
    const targetHorizMeters = WORLD_WIDTH * WORLD_SCALE * 0.96 * 1.5 * 4.0;
    const uniformScale = targetHorizMeters / maxHoriz;

    let floorRawY = rawBox.min.y + rawSize.y * 0.25;
    try {
      const packed = (
        splatMesh as unknown as {
          packedSplats?: {
            numSplats?: number;
            getSplat?: (idx: number) => { center?: { x: number; y: number; z: number } };
          };
        }
      ).packedSplats;
      const numSplats = packed?.numSplats ?? 0;
      if (packed?.getSplat && numSplats > 64) {
        const sampleCount = Math.min(256, numSplats);
        const stride = Math.max(1, Math.floor(numSplats / sampleCount));
        const halfCoreX = rawSize.x * 0.28;
        const halfCoreZ = rawSize.z * 0.28;
        const ySamples: number[] = [];
        for (let i = 0; i < numSplats; i += stride) {
          const sp = packed.getSplat(i);
          const c = sp?.center;
          if (!c || !Number.isFinite(c.y)) continue;
          if (Math.abs(c.x - rawCenter.x) <= halfCoreX && Math.abs(c.z - rawCenter.z) <= halfCoreZ) {
            ySamples.push(c.y);
          }
        }
        if (ySamples.length >= 12) {
          ySamples.sort((a, bVal) => a - bVal);
          floorRawY = ySamples[Math.floor(ySamples.length * 0.2)];
        }
      }
    } catch {
      // Fall back safely to bounding-box floor estimate
    }

    const fallbackPos = new THREE.Vector3(
      -rawCenter.x * uniformScale,
      -floorRawY * uniformScale,
      -rawCenter.z * uniformScale
    );
    applyTransform({
      position: fallbackPos,
      rotationY: rotY,
      uniformScale,
    });
  }

  const finalBox = splatMesh.getBoundingBox(true);
  finalBox.applyMatrix4(splatMesh.matrixWorld);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  finalBox.getCenter(center);
  finalBox.getSize(size);

  const syncTransform = (transform: GlbAlignedTransform) => {
    applyTransform(transform);
    const updatedBox = splatMesh.getBoundingBox(true);
    updatedBox.applyMatrix4(splatMesh.matrixWorld);
    updatedBox.getCenter(center);
    updatedBox.getSize(size);
  };

  const dispose = () => {
    splatMesh.dispose();
    innerGroup.clear();
    rootGroup.clear();
  };

  return {
    rootGroup,
    innerGroup,
    splatMesh,
    center,
    size,
    syncTransform,
    dispose,
  };
}
