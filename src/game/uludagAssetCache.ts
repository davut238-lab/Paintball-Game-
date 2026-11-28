import { concatUint8Arrays } from './spzArenaLoader';

export const ULUDAG_LOCAL_BASE = './assets/aistudio';
export const ULUDAG_GITHUB_RAW_BASE =
  'https://raw.githubusercontent.com/davut238-lab/Paintball-Game-/main/public/assets/aistudio';

export const ULUDAG_SPZ_PART_NAMES = [
  'kar_arenasi.spz.part1',
  'kar_arenasi.spz.part2',
  'kar_arenasi.spz.part3',
] as const;

export const ULUDAG_GLB_FILE_NAME = 'mesh.glb';

export const CACHE_DB_NAME = 'Uludag3DAssetCacheDB';
export const CACHE_DB_VERSION = 1;
export const CACHE_STORE_NAME = 'binaries';
export const CACHE_KEY_SPZ = 'kar_arenasi_spz_merged_v1';
export const CACHE_KEY_GLB = 'uludag_mesh_glb_v1';

function openAssetCacheDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(CACHE_DB_NAME, CACHE_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(CACHE_STORE_NAME)) {
          db.createObjectStore(CACHE_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function readCachedAssetBytes(key: string): Promise<Uint8Array | null> {
  const db = await openAssetCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CACHE_STORE_NAME, 'readonly');
      const store = tx.objectStore(CACHE_STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const val = req.result;
        db.close();
        if (val instanceof Uint8Array) {
          resolve(val);
        } else if (val instanceof ArrayBuffer) {
          resolve(new Uint8Array(val));
        } else if (ArrayBuffer.isView(val)) {
          resolve(new Uint8Array(val.buffer, val.byteOffset, val.byteLength));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      try {
        db.close();
      } catch {
        // ignore
      }
      resolve(null);
    }
  });
}

export async function writeCachedAssetBytes(key: string, bytes: Uint8Array): Promise<void> {
  const db = await openAssetCacheDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CACHE_STORE_NAME, 'readwrite');
      const store = tx.objectStore(CACHE_STORE_NAME);
      // Store an owned ArrayBuffer copy so IndexedDB persists cleanly across reloads
      const copyBuffer = bytes.slice().buffer;
      store.put(copyBuffer, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      try {
        db.close();
      } catch {
        // ignore
      }
      resolve();
    }
  });
}

export function isHtmlFallbackBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 16) return true;
  let i = 0;
  while (
    i < Math.min(bytes.byteLength, 32) &&
    (bytes[i] === 0x20 || bytes[i] === 0x09 || bytes[i] === 0x0a || bytes[i] === 0x0d)
  ) {
    i++;
  }
  if (i >= bytes.byteLength) return true;
  if (bytes[i] === 0x3c) {
    const next = bytes[i + 1];
    if (next === 0x21 || next === 0x68 || next === 0x48) {
      return true;
    }
  }
  return false;
}

export function isValidGlbOrGltfBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12 || isHtmlFallbackBytes(bytes)) return false;
  // Standard binary GLB magic header: "glTF" (0x67 0x6C 0x54 0x46)
  if (bytes[0] === 0x67 && bytes[1] === 0x6c && bytes[2] === 0x54 && bytes[3] === 0x46) {
    return true;
  }
  // Also allow JSON .gltf starting with '{'
  let i = 0;
  while (
    i < Math.min(bytes.byteLength, 16) &&
    (bytes[i] === 0x20 || bytes[i] === 0x09 || bytes[i] === 0x0a || bytes[i] === 0x0d)
  ) {
    i++;
  }
  return bytes[i] === 0x7b;
}

async function fetchBinaryWithProgress(
  url: string,
  validate: (bytes: Uint8Array) => boolean,
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal
): Promise<Uint8Array> {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/html')) {
    throw new Error(`HTML fallback response for ${url}`);
  }

  const contentLengthHeader = response.headers.get('content-length');
  const totalBytes = contentLengthHeader ? Number(contentLengthHeader) : 0;

  if (response.body && typeof response.body.getReader === 'function') {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let loadedBytes = 0;
    let firstChunkChecked = false;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        if (!firstChunkChecked) {
          firstChunkChecked = true;
          if (isHtmlFallbackBytes(value)) {
            try {
              await reader.cancel();
            } catch {
              // ignore
            }
            throw new Error(`HTML fallback payload for ${url}`);
          }
        }
        chunks.push(value);
        loadedBytes += value.byteLength;
        if (onProgress) {
          const frac =
            totalBytes > 0
              ? Math.min(0.99, loadedBytes / totalBytes)
              : Math.min(0.95, 1 - Math.exp(-loadedBytes / (8 * 1024 * 1024)));
          onProgress(frac);
        }
      }
    }

    const merged = concatUint8Arrays(chunks);
    if (!validate(merged)) {
      throw new Error(`Invalid binary payload for ${url}`);
    }
    onProgress?.(1);
    return merged;
  }

  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (!validate(bytes)) {
    throw new Error(`Invalid binary payload for ${url}`);
  }
  onProgress?.(1);
  return bytes;
}

async function fetchLocalThenGithubRaw(
  fileName: string,
  validate: (bytes: Uint8Array) => boolean,
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal
): Promise<Uint8Array> {
  const localUrl = `${ULUDAG_LOCAL_BASE}/${fileName}`;
  const githubRawUrl = `${ULUDAG_GITHUB_RAW_BASE}/${fileName}`;

  try {
    return await fetchBinaryWithProgress(localUrl, validate, onProgress, signal);
  } catch (localErr) {
    if (signal?.aborted) throw localErr;
    onProgress?.(0);
    return await fetchBinaryWithProgress(githubRawUrl, validate, onProgress, signal);
  }
}

/**
 * Loads merged Uludağ 3D SPZ bytes from IndexedDB cache if available; otherwise tries local
 * ./assets/aistudio/ first and automatically falls back to GitHub Raw URLs for part1, part2, part3,
 * merges them into a single Uint8Array, and persists the result in IndexedDB.
 */
export async function loadCachedOrFetchSpzBytes(
  onProgress?: (pct: number, label: string) => void,
  signal?: AbortSignal
): Promise<Uint8Array> {
  onProgress?.(2, 'SPZ önbelleği kontrol ediliyor...');
  const cached = await readCachedAssetBytes(CACHE_KEY_SPZ);
  if (cached && cached.byteLength > 64 && !isHtmlFallbackBytes(cached)) {
    onProgress?.(100, 'SPZ önbellekten hazırlandı');
    return cached;
  }

  const parts: Uint8Array[] = [];
  const partCount = ULUDAG_SPZ_PART_NAMES.length;

  for (let i = 0; i < partCount; i++) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const fileName = ULUDAG_SPZ_PART_NAMES[i];
    const basePct = (i / partCount) * 92;
    const spanPct = 92 / partCount;
    const label = `SPZ Parça ${i + 1}/${partCount} indiriliyor...`;
    onProgress?.(Math.max(2, Math.round(basePct)), label);

    const validatePart = (bytes: Uint8Array) =>
      bytes.byteLength > 0 && (i > 0 || !isHtmlFallbackBytes(bytes));

    const chunk = await fetchLocalThenGithubRaw(
      fileName,
      validatePart,
      (frac) => {
        onProgress?.(Math.min(94, Math.round(basePct + frac * spanPct)), label);
      },
      signal
    );
    parts.push(chunk);
  }

  onProgress?.(95, 'SPZ parçaları birleştiriliyor...');
  const merged = concatUint8Arrays(parts);
  if (merged.byteLength < 64 || isHtmlFallbackBytes(merged)) {
    throw new Error('Birleştirilen SPZ verisi geçersiz.');
  }

  onProgress?.(98, 'SPZ önbelleğe kaydediliyor...');
  await writeCachedAssetBytes(CACHE_KEY_SPZ, merged);
  onProgress?.(100, 'SPZ görsel katmanı hazır');
  return merged;
}

/**
 * Loads Uludağ 3D collision mesh.glb bytes from IndexedDB cache if available; otherwise tries local
 * ./assets/aistudio/mesh.glb first and automatically falls back to GitHub Raw URL, then saves
 * the binary in IndexedDB so future reloads never re-download it.
 */
export async function loadCachedOrFetchGlbBytes(
  onProgress?: (pct: number, label: string) => void,
  signal?: AbortSignal
): Promise<Uint8Array> {
  onProgress?.(2, 'mesh.glb önbelleği kontrol ediliyor...');
  const cached = await readCachedAssetBytes(CACHE_KEY_GLB);
  if (cached && isValidGlbOrGltfBytes(cached)) {
    onProgress?.(100, 'mesh.glb önbellekten hazırlandı');
    return cached;
  }

  const label = 'mesh.glb çarpışma haritası indiriliyor...';
  onProgress?.(5, label);
  const bytes = await fetchLocalThenGithubRaw(
    ULUDAG_GLB_FILE_NAME,
    isValidGlbOrGltfBytes,
    (frac) => {
      onProgress?.(Math.min(95, Math.round(5 + frac * 90)), label);
    },
    signal
  );

  onProgress?.(98, 'mesh.glb önbelleğe kaydediliyor...');
  await writeCachedAssetBytes(CACHE_KEY_GLB, bytes);
  onProgress?.(100, 'mesh.glb çarpışma katmanı hazır');
  return bytes;
}
