import * as THREE from 'three';

function makeSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural AstroTurf / Woodland / Concrete arena ground texture.
 */
export function createArenaFloorTexture(
  surfaceType: 'turf' | 'woodland' | 'concrete',
  primary: string,
  stripe: string,
  anisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(surfaceType === 'turf' ? 101 : surfaceType === 'woodland' ? 202 : 303);

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, size, size);

  if (surfaceType === 'turf') {
    // Natural alpine meadow grass with subtle sunlit/shaded patches, clover & compacted trail dirt
    for (let i = 0; i < 64; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 22 + rand() * 68;
      const grad = ctx.createRadialGradient(x, y, 2, x, y, rad);
      const tone =
        i % 4 === 0
          ? 'rgba(98, 78, 48, 0.34)'
          : i % 4 === 1
            ? 'rgba(84, 118, 52, 0.28)'
            : i % 4 === 2
              ? 'rgba(42, 72, 34, 0.26)'
              : 'rgba(116, 134, 62, 0.2)';
      grad.addColorStop(0, tone);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine wild meadow grass blades, pebbles, dried thatch & tiny clover flowers
    for (let i = 0; i < 9200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = rand();
      if (r < 0.2) {
        ctx.fillStyle = 'rgba(34, 26, 16, 0.26)';
        ctx.fillRect(x, y, 2, 2);
      } else if (r < 0.34) {
        ctx.fillStyle = 'rgba(136, 112, 74, 0.2)';
        ctx.fillRect(x, y, 2.2, 2);
      } else if (r < 0.72) {
        ctx.fillStyle = 'rgba(132, 178, 86, 0.2)';
        ctx.fillRect(x, y, 1.5, 4.5);
      } else if (r < 0.985) {
        ctx.fillStyle = 'rgba(28, 54, 24, 0.24)';
        ctx.fillRect(x, y, 1.8, 3.5);
      } else {
        // Subtle wild meadow daisy/buttercup specks
        ctx.fillStyle = rand() > 0.5 ? 'rgba(246, 242, 212, 0.45)' : 'rgba(238, 204, 88, 0.42)';
        ctx.fillRect(x, y, 2.2, 2.2);
      }
    }
  } else if (surfaceType === 'woodland') {
    // Sunlit dusty woodland paintball park clearing: warm tan-ochre compacted dirt dappled with trampled meadow grass & pebbles
    for (let i = 0; i < 125; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 20 + rand() * 72;
      const grad = ctx.createRadialGradient(x, y, 2, x, y, rad);
      const tone =
        i % 4 === 0
          ? 'rgba(84, 106, 48, 0.42)' // patchy trampled woodland grass
          : i % 4 === 1
            ? 'rgba(166, 142, 102, 0.42)' // sunlit dusty dry dirt clearing
            : i % 4 === 2
              ? 'rgba(92, 76, 52, 0.34)' // damp darker soil footprints
              : 'rgba(120, 126, 68, 0.28)'; // olive dry grass & thatch
      grad.addColorStop(0, tone);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Scattered dry grass blades, fine gravel grit, twigs & fallen leaves
    for (let i = 0; i < 7200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = rand();
      if (r < 0.28) {
        ctx.fillStyle = 'rgba(192, 168, 126, 0.26)'; // sunlit dust & light sand specks
        ctx.fillRect(x, y, 2.8, 2);
      } else if (r < 0.56) {
        ctx.fillStyle = 'rgba(58, 46, 30, 0.26)'; // soil grit & dark pebbles
        ctx.fillRect(x, y, 2.5, 2.2);
      } else if (r < 0.84) {
        ctx.fillStyle = 'rgba(98, 128, 52, 0.26)'; // patchy woodland grass blades
        ctx.fillRect(x, y, 1.8, 4.2);
      } else if (r < 0.96) {
        ctx.fillStyle = 'rgba(136, 114, 78, 0.28)'; // dry twigs & wood chips
        ctx.fillRect(x, y, 4.5, 1.3);
      } else {
        ctx.fillStyle = 'rgba(154, 104, 52, 0.28)'; // scattered dry leaves
        ctx.fillRect(x, y, 3.6, 2.5);
      }
    }
  } else {
    // Concrete industrial hangar floor slabs & aggregate speckle
    ctx.strokeStyle = 'rgba(10, 14, 20, 0.42)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
    ctx.beginPath();
    ctx.moveTo(size * 0.5, 0);
    ctx.lineTo(size * 0.5, size);
    ctx.moveTo(0, size * 0.5);
    ctx.lineTo(size, size * 0.5);
    ctx.stroke();

    for (let i = 0; i < 5000; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, y, 2, 2);
    }
  }

  return finalizeTexture(canvas, anisotropy, 12, 7, true);
}

/**
 * Procedural weathered gray-brown shipping pallet timber texture with aged grain, knots & nail heads.
 */
export function createWoodCrateTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(444);

  // Sun-bleached weathered gray-brown pallet lumber
  ctx.fillStyle = '#7C6C58';
  ctx.fillRect(0, 0, size, size);

  const planks = 5;
  const plankH = size / planks;
  for (let p = 0; p < planks; p++) {
    const shade = (rand() - 0.5) * 24;
    ctx.fillStyle = `rgb(${124 + shade}, ${108 + shade * 0.85}, ${88 + shade * 0.72})`;
    ctx.fillRect(0, p * plankH, size, plankH - 2);

    // Aged splintered grain streaks
    for (let g = 0; g < 32; g++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(42, 34, 24, 0.24)' : 'rgba(196, 182, 160, 0.14)';
      const gy = p * plankH + rand() * (plankH - 3);
      ctx.fillRect(0, gy, size, 1 + rand() * 2.2);
    }

    // Weathering grime blotches
    for (let m = 0; m < 4; m++) {
      const mx = rand() * size;
      const my = p * plankH + rand() * plankH;
      const g = ctx.createRadialGradient(mx, my, 2, mx, my, 18 + rand() * 22);
      g.addColorStop(0, 'rgba(38, 32, 24, 0.26)');
      g.addColorStop(1, 'rgba(38, 32, 24, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, p * plankH, size, plankH);
    }

    // Dark plank seam
    ctx.fillStyle = '#2E251B';
    ctx.fillRect(0, (p + 1) * plankH - 2.5, size, 2.5);
  }

  // Rusted pallet nails along stringer lines
  ctx.fillStyle = '#2B241E';
  for (const nx of [18, size * 0.5, size - 18]) {
    for (let p = 0; p < planks; p++) {
      ctx.beginPath();
      ctx.arc(nx, p * plankH + plankH * 0.35, 2.8, 0, Math.PI * 2);
      ctx.arc(nx, p * plankH + plankH * 0.68, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Heavy-duty two-tone PVC inflatable tournament speedball bunker vinyl texture:
 * Bright slightly-weathered yellow front/center with bold royal-blue side panels,
 * realistic PVC creases, welded seams, and field dust near the base.
 */
export function createVinylBunkerTexture(
  baseColor: string,
  accentColor: string,
  anisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(baseColor.length * 91 + 77);

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  // Two-tone tournament vertical blue side panels wrapping around edges
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, size * 0.2, size);
  ctx.fillRect(size * 0.8, 0, size * 0.2, size);

  // Welded seam dark lines between yellow & blue vinyl panels
  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.fillRect(size * 0.2 - 2, 0, 4, size);
  ctx.fillRect(size * 0.8 - 2, 0, 4, size);

  // Subtle inflated tension highlights & vinyl wrinkles
  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0.22)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.12)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.18)');
  grad.addColorStop(0.72, 'rgba(255,255,255,0.08)');
  grad.addColorStop(1, 'rgba(0,0,0,0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Organic horizontal tension folds in the inflated vinyl
  for (let i = 0; i < 12; i++) {
    const fy = 22 + rand() * (size - 44);
    const fg = ctx.createLinearGradient(0, fy, 0, fy + 14);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(0.45, 'rgba(0,0,0,0.11)');
    fg.addColorStop(0.7, 'rgba(255,255,255,0.08)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, fy, size, 14);
  }

  // Realistic outdoor dirt/dust wear along lower ground skirt
  const dirt = ctx.createLinearGradient(0, size * 0.68, 0, size);
  dirt.addColorStop(0, 'rgba(98, 82, 56, 0)');
  dirt.addColorStop(1, 'rgba(84, 70, 46, 0.55)');
  ctx.fillStyle = dirt;
  ctx.fillRect(0, size * 0.68, size, size * 0.32);

  // Scuff marks from matches
  for (let i = 0; i < 52; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(62, 52, 38, 0.14)' : 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 2 + rand() * 9, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * High-tension speedball arena perimeter safety netting texture (alpha).
 */
export function createNettingTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(28, 36, 44, 0.82)';
  ctx.lineWidth = 2.5;

  const step = 16;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  return finalizeTexture(canvas, anisotropy, 24, 3, true);
}

/**
 * Generates realistic organic paint splatter alpha-mapped textures with radial burst spikes
 * AND downward gravity paint drips (white base tinted via material color).
 */
export function createSplatterTextures(): THREE.CanvasTexture[] {
  const variants: THREE.CanvasTexture[] = [];

  for (let v = 0; v < 3; v++) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = makeSeededRandom(9001 + v * 317);

    ctx.clearRect(0, 0, size, size);
    const cx = size * 0.5;
    const cy = size * 0.42;

    // Main irregular burst core
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    const lobes = 18;
    for (let i = 0; i <= lobes; i++) {
      const a = (i / lobes) * Math.PI * 2;
      const wave = 0.62 + 0.38 * Math.sin(a * 3 + v) + (rand() - 0.5) * 0.42;
      const r = 46 * wave;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Sharp energetic radial burst rays & satellite droplets
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + (rand() - 0.5) * 0.34;
      const len = 52 + rand() * 64;
      const width = 3.5 + rand() * 7.5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(18, -width * 0.5);
      ctx.quadraticCurveTo(len * 0.65, -width * 0.2, len, 0);
      ctx.quadraticCurveTo(len * 0.65, width * 0.2, 18, width * 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.arc(len + 6 + rand() * 14, (rand() - 0.5) * 9, 2.5 + rand() * 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Realistic vertical paint drips running down the surface (+Y in canvas)
    const dripCount = 4 + (v % 3);
    for (let d = 0; d < dripCount; d++) {
      const dx = cx + (d / Math.max(1, dripCount - 1) - 0.5) * 58 + (rand() - 0.5) * 10;
      const dripLen = 48 + rand() * 76;
      const dripW = 3.2 + rand() * 4.2;
      ctx.beginPath();
      ctx.moveTo(dx - dripW * 0.6, cy + 16);
      ctx.lineTo(dx - dripW * 0.32, cy + 16 + dripLen);
      ctx.arc(dx, cy + 16 + dripLen, dripW * 0.55, Math.PI, 0, true);
      ctx.lineTo(dx + dripW * 0.6, cy + 16);
      ctx.closePath();
      ctx.fill();
    }

    // Glossy wet paint highlight baked lightly into white channel
    const gloss = ctx.createRadialGradient(cx - 10, cy - 10, 2, cx, cy, 46);
    gloss.addColorStop(0, 'rgba(255,255,255,1)');
    gloss.addColorStop(0.55, 'rgba(244,244,244,0.94)');
    gloss.addColorStop(1, 'rgba(205,205,205,0.88)');
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = gloss;
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'source-over';

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    variants.push(tex);
  }

  return variants;
}

/**
 * Procedural full-coverage tactical paintball coverall torso texture (weathered crimson red or tactical blue)
 * with realistic fabric creases, stitched seams, zip placket, subtle field dust & squad number.
 */
export function createJerseyTexture(
  primaryHex: string,
  accentHex: string,
  anisotropy: number,
  jerseyNumber?: string
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom((jerseyNumber ? jerseyNumber.charCodeAt(0) : 7) * 193 + primaryHex.length * 41);

  // Full-body dyed tactical coverall fabric in rich team color
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, w, h);

  // Realistic outdoor fabric shading & subtle field weathering mottling
  for (let i = 0; i < 46; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(12, 10, 10, 0.2)' : 'rgba(255, 245, 235, 0.06)';
    ctx.beginPath();
    ctx.ellipse(
      rand() * w,
      rand() * h,
      18 + rand() * 38,
      10 + rand() * 22,
      rand() * Math.PI,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Dark reinforced side ribs & collar trim
  ctx.fillStyle = '#181A1C';
  ctx.fillRect(0, 0, w, 16);
  ctx.fillRect(w * 0.22, 16, w * 0.06, h - 16);
  ctx.fillRect(w * 0.72, 16, w * 0.06, h - 16);

  // Front heavy-duty coverall zipper seam
  ctx.fillStyle = 'rgba(10, 12, 14, 0.65)';
  ctx.fillRect(w * 0.494, 0, w * 0.012, h);

  // Subtle accent shoulder piping
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(0, 18, w, 6);
  ctx.globalAlpha = 1;

  // Deep organic cloth drape folds & creases
  for (let i = 0; i < 28; i++) {
    const fx = rand() * w;
    const fy = 22 + rand() * 198;
    const fw = 12 + rand() * 28;
    const fh = 48 + rand() * 96;
    const grad = ctx.createLinearGradient(fx, fy, fx + fw, fy + 16);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.45, 'rgba(0,0,0,0.28)');
    grad.addColorStop(0.72, 'rgba(255,255,255,0.08)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(fx, fy, fw, fh);
  }

  // Fine woven ripstop micro-grain
  ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
  for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 1);
  for (let x = 0; x < w; x += 6) ctx.fillRect(x, 0, 1, h);

  for (let i = 0; i < 2800; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  if (jerseyNumber) {
    ctx.save();
    ctx.font = '800 58px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(12, 14, 18, 0.72)';
    ctx.fillStyle = 'rgba(241, 245, 249, 0.86)';
    ctx.strokeText(jerseyNumber, 0, 96);
    ctx.fillText(jerseyNumber, 0, 96);
    ctx.strokeText(jerseyNumber, w, 96);
    ctx.fillText(jerseyNumber, w, 96);
    ctx.restore();
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Procedural matching tactical paintball coverall pants texture with heavy cloth folds,
 * reinforced cargo pocket seams, and dusty sunlit field dirt near boots.
 */
export function createTacticalPantsTexture(
  anisotropy: number,
  teamHex = '#383E32'
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(7331 + teamHex.charCodeAt(1) * 19);

  // Matching team coverall fabric base
  ctx.fillStyle = teamHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle fabric tonal mottling
  for (let i = 0; i < 28; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(10, 10, 12, 0.2)' : 'rgba(255, 245, 235, 0.06)';
    ctx.beginPath();
    ctx.ellipse(rand() * size, rand() * size, 16 + rand() * 34, 10 + rand() * 20, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ripstop crosshatch weave
  ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
  for (let i = 0; i < size; i += 5) {
    ctx.fillRect(i, 0, 1, size);
    ctx.fillRect(0, i, size, 1);
  }

  // Deep realistic trouser leg folds & knee creases
  for (let i = 0; i < 22; i++) {
    const y = rand() * size;
    const h = 10 + rand() * 22;
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.26)');
    grad.addColorStop(0.8, 'rgba(255,255,255,0.06)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, size, h);
  }

  // Stitched thigh cargo pocket outlines
  ctx.strokeStyle = 'rgba(12, 14, 16, 0.56)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(20, 26, size - 40, 88);
  ctx.strokeRect(20, 134, size - 40, 96);

  // Outdoor dusty soil wear near boot cuffs
  const mudGrad = ctx.createLinearGradient(0, size * 0.68, 0, size);
  mudGrad.addColorStop(0, 'rgba(116, 98, 68, 0)');
  mudGrad.addColorStop(1, 'rgba(116, 98, 68, 0.52)');
  ctx.fillStyle = mudGrad;
  ctx.fillRect(0, size * 0.68, size, size * 0.32);

  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Procedural lifelike human head/face texture with natural complexion, anatomical cheek/brow/nose
 * shading, realistic irises & eyelashes, optional beard stubble, and textured hairline.
 */
export function createHumanFaceTexture(
  skinHex: string,
  hairHex: string,
  anisotropy: number,
  hasStubble = false
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(skinHex.charCodeAt(1) * 73 + hairHex.charCodeAt(1) * 31);

  // Base warm human skin tone
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, w, h);

  // Natural facial skin subsurface warmth (cheeks & nose bridge slightly warmer, jawline shaded)
  const faceShade = ctx.createRadialGradient(w * 0.5, h * 0.52, 10, w * 0.5, h * 0.52, 105);
  faceShade.addColorStop(0, 'rgba(255, 224, 200, 0.18)');
  faceShade.addColorStop(0.55, 'rgba(210, 128, 102, 0.09)');
  faceShade.addColorStop(1, 'rgba(32, 16, 10, 0.28)');
  ctx.fillStyle = faceShade;
  ctx.fillRect(0, 0, w, h);

  // Subtle cheek blush & cheekbone contour
  for (const cx of [w * 0.4, w * 0.6]) {
    const blush = ctx.createRadialGradient(cx, h * 0.57, 2, cx, h * 0.57, 18);
    blush.addColorStop(0, 'rgba(186, 86, 68, 0.14)');
    blush.addColorStop(1, 'rgba(186, 86, 68, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(cx, h * 0.57, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine natural skin pore/complexion micro-variation
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,235,220,0.05)' : 'rgba(68,36,20,0.06)';
    ctx.fillRect(rand() * w, h * 0.32 + rand() * h * 0.68, 2, 2);
  }

  // Realistic hair cap covering top & back of skull + natural sideburns
  ctx.fillStyle = hairHex;
  ctx.fillRect(0, 0, w, h * 0.33);
  ctx.fillRect(0, h * 0.28, w * 0.27, h * 0.46);
  ctx.fillRect(w * 0.73, h * 0.28, w * 0.27, h * 0.46);

  // Tapered hairline & sideburns at temples
  ctx.fillStyle = hairHex;
  ctx.beginPath();
  ctx.moveTo(w * 0.26, h * 0.31);
  ctx.quadraticCurveTo(w * 0.35, h * 0.38, w * 0.27, h * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w * 0.74, h * 0.31);
  ctx.quadraticCurveTo(w * 0.65, h * 0.38, w * 0.73, h * 0.56);
  ctx.closePath();
  ctx.fill();

  // Layered hair strand highlights
  ctx.strokeStyle = 'rgba(255,255,255,0.11)';
  ctx.lineWidth = 1.4;
  for (let x = 3; x < w; x += 5) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rand() - 0.5) * 4, h * 0.33);
    ctx.stroke();
  }

  // Optional realistic short beard / jawline stubble
  if (hasStubble) {
    const stubbleGrad = ctx.createRadialGradient(w * 0.5, h * 0.74, 6, w * 0.5, h * 0.72, 46);
    stubbleGrad.addColorStop(0, 'rgba(30, 22, 16, 0.32)');
    stubbleGrad.addColorStop(0.7, 'rgba(30, 22, 16, 0.16)');
    stubbleGrad.addColorStop(1, 'rgba(30, 22, 16, 0)');
    ctx.fillStyle = stubbleGrad;
    ctx.fillRect(w * 0.3, h * 0.6, w * 0.4, h * 0.3);
    for (let i = 0; i < 420; i++) {
      const sx = w * 0.36 + rand() * w * 0.28;
      const sy = h * 0.64 + rand() * h * 0.22;
      ctx.fillStyle = 'rgba(24, 18, 14, 0.22)';
      ctx.fillRect(sx, sy, 1.4, 1.8);
    }
  }

  // Lifelike focused human eyes, upper lid creases & expressive eyebrows (clearly visible through clear-smoked goggles!)
  const eyeY = h * 0.49;
  const leftEyeX = w * 0.43;
  const rightEyeX = w * 0.57;

  // Brow ridge shadow
  ctx.fillStyle = 'rgba(42, 22, 12, 0.22)';
  ctx.beginPath();
  ctx.ellipse(leftEyeX, eyeY - 4, 13, 8, 0, 0, Math.PI * 2);
  ctx.ellipse(rightEyeX, eyeY - 4, 13, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Natural textured eyebrows
  ctx.strokeStyle = hairHex;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(leftEyeX - 12, eyeY - 11);
  ctx.quadraticCurveTo(leftEyeX, eyeY - 15, leftEyeX + 10, eyeY - 9.5);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(rightEyeX + 12, eyeY - 11);
  ctx.quadraticCurveTo(rightEyeX, eyeY - 15, rightEyeX - 10, eyeY - 9.5);
  ctx.stroke();

  // Sclera, detailed iris, pupil, upper lash line & catchlight
  for (const ex of [leftEyeX, rightEyeX]) {
    ctx.fillStyle = '#F3F1ED';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, 8.8, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hazel-brown natural iris
    ctx.fillStyle = '#4B3222';
    ctx.beginPath();
    ctx.arc(ex, eyeY, 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#6E4B32';
    ctx.beginPath();
    ctx.arc(ex, eyeY + 0.5, 2.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0D131C';
    ctx.beginPath();
    ctx.arc(ex, eyeY, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Upper eyelash arc
    ctx.strokeStyle = 'rgba(20, 14, 12, 0.85)';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(ex, eyeY - 0.5, 8.8, 4.2, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();

    // Natural daylight catchlight
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex - 1.3, eyeY - 1.2, 1.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nose bridge highlight & subtle shadow + nostrils
  ctx.fillStyle = 'rgba(255, 232, 214, 0.18)';
  ctx.fillRect(w * 0.492, eyeY + 2, w * 0.016, 20);
  ctx.fillStyle = 'rgba(54, 26, 14, 0.16)';
  ctx.fillRect(w * 0.478, eyeY + 3, w * 0.012, 20);
  ctx.fillRect(w * 0.51, eyeY + 3, w * 0.012, 20);

  // Subtle realistic mouth/lip line (below goggles, partly visible at chin gap)
  ctx.strokeStyle = 'rgba(130, 62, 50, 0.55)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(w * 0.455, h * 0.7);
  ctx.quadraticCurveTo(w * 0.5, h * 0.71, w * 0.545, h * 0.7);
  ctx.stroke();

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Procedural atmospheric outdoor sky dome gradient (zenith -> daylight blue -> warm hazy horizon -> ground).
 */
export function createSkyGradientTexture(
  zenithHex: string,
  midHex: string,
  horizonHex: string,
  groundHex: string
): THREE.CanvasTexture {
  const w = 64;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, zenithHex);
  grad.addColorStop(0.32, midHex);
  grad.addColorStop(0.5, horizonHex);
  grad.addColorStop(0.56, groundHex);
  grad.addColorStop(1.0, groundHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft sunlit cirrus haze band near upper horizon
  const glow = ctx.createLinearGradient(0, h * 0.38, 0, h * 0.52);
  glow.addColorStop(0, 'rgba(255, 250, 238, 0)');
  glow.addColorStop(0.55, 'rgba(255, 248, 232, 0.24)');
  glow.addColorStop(1, 'rgba(255, 248, 232, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, h * 0.38, w, h * 0.14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural weathered 55-gallon paintball cover oil drum texture ('rust' heavily oxidized brown OR 'blue' faded slate-blue steel).
 */
export function createRustyBarrelTexture(
  anisotropy: number,
  variant: 'rust' | 'blue' = 'rust'
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(variant === 'blue' ? 6623 : 5519);

  if (variant === 'blue') {
    // Weathered faded slate-blue painted 55-gallon steel drum with subtle rust patches
    ctx.fillStyle = '#3B526B';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#2F4359';
    ctx.fillRect(0, size * 0.34, size, size * 0.32);
  } else {
    // Heavily weathered oxidized brown-rust steel drum
    ctx.fillStyle = '#5F3B27';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#7A4225';
    ctx.fillRect(0, size * 0.34, size, size * 0.32);
  }

  // Rust corrosion blotches & weathered iron oxidation patches
  const blotchCount = variant === 'blue' ? 42 : 76;
  for (let i = 0; i < blotchCount; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 34;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    const tone =
      variant === 'blue'
        ? rand() > 0.45
          ? 'rgba(128, 66, 32, 0.38)'
          : 'rgba(34, 48, 64, 0.42)'
        : rand() > 0.45
          ? 'rgba(148, 68, 26, 0.56)'
          : 'rgba(68, 34, 18, 0.52)';
    g.addColorStop(0, tone);
    g.addColorStop(0.65, 'rgba(110, 52, 22, 0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vertical rain-rust drip streaks
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size * 0.65;
    const len = 24 + rand() * 75;
    ctx.fillStyle = variant === 'blue' ? 'rgba(94, 46, 20, 0.22)' : 'rgba(84, 34, 14, 0.32)';
    ctx.fillRect(x, y, 2 + rand() * 3, len);
  }

  // Corrugated steel drum rolling rib shadow lines
  for (const ry of [0.28, 0.33, 0.66, 0.71]) {
    ctx.fillStyle = 'rgba(12, 16, 20, 0.52)';
    ctx.fillRect(0, size * ry, size, 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(0, size * ry + 4, size, 2);
  }

  // Fine metal scuff speckles
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Procedural weathered poured concrete Jersey barrier / tactical block texture.
 */
export function createConcreteBlockTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(8241);

  ctx.fillStyle = '#8C9298';
  ctx.fillRect(0, 0, size, size);

  // Concrete aggregate tonal mottling
  for (let i = 0; i < 55; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 44;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(220, 224, 228, 0.18)' : 'rgba(54, 60, 66, 0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Formwork seam lines & tie-rod dimples
  ctx.strokeStyle = 'rgba(42, 48, 54, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(3, 3, size - 6, size - 6);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.stroke();

  ctx.fillStyle = 'rgba(30, 36, 42, 0.52)';
  for (const [hx, hy] of [
    [size * 0.25, size * 0.26],
    [size * 0.75, size * 0.26],
    [size * 0.25, size * 0.74],
    [size * 0.75, size * 0.74],
  ]) {
    ctx.beginPath();
    ctx.arc(hx, hy, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Base mud/turf splash along lower concrete edge
  const dirt = ctx.createLinearGradient(0, size * 0.72, 0, size);
  dirt.addColorStop(0, 'rgba(68, 56, 38, 0)');
  dirt.addColorStop(1, 'rgba(58, 48, 32, 0.38)');
  ctx.fillStyle = dirt;
  ctx.fillRect(0, size * 0.72, size, size * 0.28);

  // Fine pitted cement grain
  for (let i = 0; i < 2800; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(20,24,28,0.14)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Photorealistic outdoor mountain/forest sky dome with soft cumulus clouds,
 * golden sun glow disk, azure zenith, and gentle valley mist horizon.
 */
export function createNaturalSkyTexture(
  zenithHex: string,
  midHex: string,
  horizonHex: string,
  groundHex: string,
  sunHex = '#FFF7DC'
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(314159);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, zenithHex);
  grad.addColorStop(0.28, midHex);
  grad.addColorStop(0.49, horizonHex);
  grad.addColorStop(0.55, groundHex);
  grad.addColorStop(1.0, groundHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft sunlit atmospheric scattering band above horizon
  const haze = ctx.createLinearGradient(0, h * 0.36, 0, h * 0.52);
  haze.addColorStop(0, 'rgba(255, 250, 232, 0)');
  haze.addColorStop(0.62, 'rgba(255, 246, 222, 0.34)');
  haze.addColorStop(1, 'rgba(255, 246, 222, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, h * 0.36, w, h * 0.16);

  // Warm sun disk + halo
  const sunX = w * 0.64;
  const sunY = h * 0.25;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  sunGlow.addColorStop(0, sunHex);
  sunGlow.addColorStop(0.14, 'rgba(255, 246, 214, 0.72)');
  sunGlow.addColorStop(0.42, 'rgba(255, 238, 194, 0.22)');
  sunGlow.addColorStop(1, 'rgba(255, 238, 194, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 130, 0, Math.PI * 2);
  ctx.fill();

  // Layered drifting natural cumulus cloud banks across the upper hemisphere
  for (let c = 0; c < 26; c++) {
    const cx = rand() * w;
    const cy = h * (0.17 + rand() * 0.24);
    const span = 55 + rand() * 110;
    const puffs = 5 + Math.floor(rand() * 5);

    for (let p = 0; p < puffs; p++) {
      const px = cx + (p / puffs - 0.5) * span;
      const py = cy + (rand() - 0.5) * 18;
      const pr = 16 + rand() * 34;

      const under = ctx.createRadialGradient(px, py + pr * 0.25, 2, px, py + pr * 0.25, pr);
      under.addColorStop(0, 'rgba(150, 172, 194, 0.24)');
      under.addColorStop(1, 'rgba(150, 172, 194, 0)');
      ctx.fillStyle = under;
      ctx.beginPath();
      ctx.arc(px, py + pr * 0.25, pr, 0, Math.PI * 2);
      ctx.fill();

      const puff = ctx.createRadialGradient(px - pr * 0.15, py - pr * 0.2, 2, px, py, pr);
      puff.addColorStop(0, 'rgba(255, 253, 248, 0.62)');
      puff.addColorStop(0.55, 'rgba(244, 248, 252, 0.32)');
      puff.addColorStop(1, 'rgba(244, 248, 252, 0)');
      ctx.fillStyle = puff;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Linear grayscale micro-relief bump map for forest soil, moss tufts, and pebbles.
 */
export function createForestFloorBumpMap(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(6123);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 34;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    const val = rand() > 0.5 ? 195 : 65;
    g.addColorStop(0, `rgba(${val},${val},${val},0.45)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 3200; i++) {
    const v = Math.floor(75 + rand() * 125);
    ctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return finalizeTexture(canvas, anisotropy, 12, 7, false);
}

/**
 * Procedural furrowed conifer/oak tree bark albedo + matching linear grayscale bump map.
 */
export function createTreeBarkTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(4919);

  ctx.fillStyle = '#4B3829';
  ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 6) {
    const shade = (rand() - 0.5) * 26;
    ctx.fillStyle = `rgb(${78 + shade}, ${58 + shade * 0.75}, ${42 + shade * 0.6})`;
    ctx.fillRect(x, 0, 4 + rand() * 4, size);

    ctx.fillStyle = 'rgba(24, 16, 10, 0.62)';
    ctx.fillRect(x + 4, rand() * 18, 2, size * (0.45 + rand() * 0.5));
  }

  for (let i = 0; i < 36; i++) {
    const mx = rand() * size;
    const my = rand() * size;
    const r = 6 + rand() * 16;
    const g = ctx.createRadialGradient(mx, my, 1, mx, my, r);
    g.addColorStop(0, 'rgba(84, 114, 58, 0.36)');
    g.addColorStop(1, 'rgba(84, 114, 58, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(mx, my, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(20,12,8,0.22)' : 'rgba(138,112,86,0.14)';
    ctx.fillRect(rand() * size, rand() * size, 2, 4);
  }

  return finalizeTexture(canvas, anisotropy, 1, 2, true);
}

export function createTreeBarkBumpMap(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(4921);

  ctx.fillStyle = '#909090';
  ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 6) {
    ctx.fillStyle = 'rgba(220, 220, 220, 0.5)';
    ctx.fillRect(x, 0, 3, size);
    ctx.fillStyle = 'rgba(28, 28, 28, 0.72)';
    ctx.fillRect(x + 3, rand() * 16, 2.5, size);
  }

  return finalizeTexture(canvas, anisotropy, 1, 2, false);
}

/**
 * Cut fallen pine log end-grain texture with concentric annual rings and dark bark perimeter.
 */
export function createLogEndTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.fillStyle = '#4A3626';
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.44);
  grad.addColorStop(0, '#A3774B');
  grad.addColorStop(0.55, '#C89E6E');
  grad.addColorStop(0.92, '#B68958');
  grad.addColorStop(1, '#4C3726');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(92, 58, 28, 0.42)';
  ctx.lineWidth = 2;
  for (let r = 10; r < size * 0.43; r += 8) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(54, 32, 14, 0.65)';
  ctx.lineWidth = 2.5;
  for (const ang of [0.4, 2.3, 4.1]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * size * 0.34, cy + Math.sin(ang) * size * 0.34);
    ctx.stroke();
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Procedural mossy granite woodland boulder texture + matching linear bump map.
 */
export function createMossyRockTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(9187);

  ctx.fillStyle = '#6B7068';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 44;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const col =
      i % 3 === 0
        ? 'rgba(138, 142, 134, 0.32)'
        : i % 3 === 1
          ? 'rgba(58, 62, 56, 0.38)'
          : 'rgba(104, 96, 84, 0.26)';
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 34; i++) {
    const x = rand() * size;
    const y = rand() * size * 0.65;
    const r = 10 + rand() * 32;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(72, 108, 46, 0.62)' : 'rgba(94, 128, 56, 0.45)');
    g.addColorStop(1, 'rgba(72, 108, 46, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(235,238,230,0.09)' : 'rgba(22,26,22,0.18)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

export function createRockBumpMap(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(9193);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 70; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 36;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const v = rand() > 0.5 ? 215 : 42;
    g.addColorStop(0, `rgba(${v},${v},${v},0.55)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, false);
}

/**
 * Alpha-cutout wild meadow grass & forest fern cluster card texture (tinted per-instance via setColorAt).
 */
export function createGrassBladeTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(2026);

  ctx.clearRect(0, 0, size, size);

  for (let i = 0; i < 19; i++) {
    const baseX = 28 + (i / 18) * (size - 56) + (rand() - 0.5) * 14;
    const height = 105 + rand() * 130;
    const lean = (baseX - size * 0.5) * 0.42 + (rand() - 0.5) * 44;
    const width = 9 + rand() * 8;

    const grad = ctx.createLinearGradient(baseX, size, baseX + lean, size - height);
    grad.addColorStop(0, '#3C5427');
    grad.addColorStop(0.55, '#6B8F42');
    grad.addColorStop(1, '#A4C86A');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(baseX - width * 0.5, size);
    ctx.quadraticCurveTo(
      baseX + lean * 0.45 - width * 0.25,
      size - height * 0.55,
      baseX + lean,
      size - height
    );
    ctx.quadraticCurveTo(
      baseX + lean * 0.45 + width * 0.25,
      size - height * 0.55,
      baseX + width * 0.5,
      size
    );
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Fine woven tactical ripstop fabric bump map (linear grayscale) for realistic human clothing.
 */
export function createFabricBumpMap(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(3307);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(210,210,210,0.45)' : 'rgba(155,155,155,0.28)';
    ctx.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(210,210,210,0.45)' : 'rgba(155,155,155,0.28)';
    ctx.fillRect(x, 0, 1, size);
  }
  for (let i = 0; i < 600; i++) {
    const v = Math.floor(96 + rand() * 64);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return finalizeTexture(canvas, anisotropy, 3, 3, false);
}

/**
 * High-detail woven twill carbon-fiber texture for the first-person HPA compressed air tank.
 */
export function createCarbonFiberTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181B20';
  ctx.fillRect(0, 0, size, size);

  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const diag = ((x / cell) + (y / cell)) % 2 === 0;
      const g = ctx.createLinearGradient(x, y, x + cell, y + cell);
      if (diag) {
        g.addColorStop(0, '#3C424C');
        g.addColorStop(0.5, '#242830');
        g.addColorStop(1, '#12151A');
      } else {
        g.addColorStop(0, '#14171D');
        g.addColorStop(0.5, '#2E343E');
        g.addColorStop(1, '#1A1E25');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x, y, cell - 1, cell - 1);
    }
  }

  return finalizeTexture(canvas, anisotropy, 5, 4, true);
}

/**
 * Weathered indigo-blue tactical work/denim jacket sleeve texture for first-person forearms.
 */
export function createDenimSleeveTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(4421);

  ctx.fillStyle = '#38475C';
  ctx.fillRect(0, 0, size, size);

  // Diagonal indigo denim twill weave
  ctx.strokeStyle = 'rgba(215, 228, 244, 0.08)';
  ctx.lineWidth = 1.2;
  for (let i = -size; i < size * 2; i += 5) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
  }

  // Organic fabric wrinkles & cuff seam
  for (let i = 0; i < 16; i++) {
    const y = rand() * size;
    const g = ctx.createLinearGradient(0, y, 0, y + 18);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(12,18,28,0.32)');
    g.addColorStop(0.8, 'rgba(220,235,250,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, size, 18);
  }

  // Double-stitched cuff seam
  ctx.strokeStyle = 'rgba(168, 146, 114, 0.55)';
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.lineTo(size, 26);
  ctx.moveTo(0, 34);
  ctx.lineTo(size, 34);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(10,16,24,0.14)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Weathered matte-black machined aluminum paintball marker receiver texture with white tactical stencil markings.
 */
export function createMarkerBodyTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(8842);

  ctx.fillStyle = '#1E2125';
  ctx.fillRect(0, 0, w, h);

  // Subtle weathered gunmetal scuffing along milled receiver edges
  ctx.fillStyle = 'rgba(160, 172, 184, 0.14)';
  ctx.fillRect(0, 0, w, 5);
  ctx.fillRect(0, h - 5, w, 5);

  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.18)';
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  // Crisp tactical receiver stencil engraving
  ctx.save();
  ctx.font = '700 20px "Barlow Condensed", sans-serif';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.textAlign = 'center';
  ctx.fillText('EMEK · TAC 68', w * 0.52, h * 0.62);
  ctx.restore();

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Soft additive volumetric golden sunbeam / god-ray shaft gradient texture.
 */
export function createSunbeamTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, 'rgba(255, 238, 192, 0.0)');
  vGrad.addColorStop(0.18, 'rgba(255, 236, 184, 0.42)');
  vGrad.addColorStop(0.65, 'rgba(255, 224, 162, 0.22)');
  vGrad.addColorStop(1.0, 'rgba(255, 220, 152, 0.0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  // Soft horizontal radial falloff so edges of the light cone are completely feathered
  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.28, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
  hGrad.addColorStop(0.72, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export type TacticalCamoStyle = 'coyote' | 'urban' | 'multicam' | 'ranger';

/**
 * Procedural photorealistic military/tactical combat fatigue fabric texture
 * modeled after modern tactical operators (coyote tan, urban charcoal grey,
 * desert multicam, ranger olive) with deep realistic cloth drape folds,
 * ripstop micro-grid, stitched seams, and dusty lower field weathering.
 */
export function createTacticalCamoTexture(
  style: TacticalCamoStyle,
  anisotropy: number,
  isPants = false,
  teamTint?: 'blue' | 'red'
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const seed =
    style.charCodeAt(0) * 131 +
    (isPants ? 719 : 211) +
    (teamTint === 'red' ? 47 : teamTint === 'blue' ? 93 : 0);
  const rand = makeSeededRandom(seed);

  const bluePalettes: Record<TacticalCamoStyle, [string, string, string, string]> = {
    coyote: ['#234E82', '#17345C', '#3469A6', '#5D92CC'],
    urban: ['#1D416E', '#122A4A', '#2B5B94', '#4B82BE'],
    multicam: ['#27578F', '#193B66', '#3A73B5', '#6AA2DB'],
    ranger: ['#1F4878', '#153154', '#2F629E', '#528BC9'],
  };
  const redPalettes: Record<TacticalCamoStyle, [string, string, string, string]> = {
    coyote: ['#9E2622', '#6E1715', '#BF3830', '#D95D4E'],
    urban: ['#8A1F1E', '#591212', '#AD2E2B', '#C94D44'],
    multicam: ['#A62B20', '#731A14', '#C73F2E', '#E06852'],
    ranger: ['#8F2121', '#5E1314', '#B5302E', '#CF524A'],
  };
  const neutralPalettes: Record<TacticalCamoStyle, [string, string, string, string]> = {
    coyote: ['#9E8C72', '#7B6950', '#4A4338', '#BDB099'],
    urban: ['#474C52', '#2D3136', '#676E76', '#1F2328'],
    multicam: ['#9B7A54', '#6E5233', '#494230', '#C3A47B'],
    ranger: ['#4F5644', '#394030', '#272C22', '#6B725D'],
  };

  const paletteSet =
    teamTint === 'blue'
      ? bluePalettes
      : teamTint === 'red'
        ? redPalettes
        : neutralPalettes;
  const [baseCol, blotchA, blotchB, highlightCol] = paletteSet[style];
  ctx.fillStyle = baseCol;
  ctx.fillRect(0, 0, size, size);

  // Subtle dark tactical contrast on pants so shirt & trousers read with natural military layering
  if (isPants && teamTint) {
    ctx.fillStyle = 'rgba(10, 12, 16, 0.16)';
    ctx.fillRect(0, 0, size, size);
  }

  // Organic multi-scale military camouflage blotches
  for (let i = 0; i < 48; i++) {
    ctx.fillStyle = i % 3 === 0 ? blotchA : i % 3 === 1 ? blotchB : highlightCol;
    ctx.globalAlpha = i % 3 === 2 ? 0.28 : 0.48;
    ctx.beginPath();
    const cx = rand() * size;
    const cy = rand() * size;
    const rx = 14 + rand() * 34;
    const ry = 8 + rand() * 22;
    ctx.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Fine tactical ripstop crosshatch weave
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let i = 0; i < size; i += 4) {
    ctx.fillRect(i, 0, 1, size);
    ctx.fillRect(0, i, size, 1);
  }

  // Prominent realistic cloth drape folds & compression wrinkles (essential for authentic human clothing!)
  const foldCount = isPants ? 28 : 22;
  for (let i = 0; i < foldCount; i++) {
    const fy = rand() * size;
    const fx = rand() * size * 0.4;
    const fw = size * (0.45 + rand() * 0.65);
    const fh = 8 + rand() * 18;
    const ang = (rand() - 0.5) * 0.36;
    ctx.save();
    ctx.translate(fx + fw * 0.5, fy);
    ctx.rotate(ang);
    const fg = ctx.createLinearGradient(0, -fh * 0.5, 0, fh * 0.5);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(0.42, 'rgba(8,10,12,0.34)');
    fg.addColorStop(0.68, 'rgba(255,250,242,0.12)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(-fw * 0.5, -fh * 0.5, fw, fh);
    ctx.restore();
  }

  // Double-stitched combat uniform seams & thigh cargo pocket outlines
  ctx.strokeStyle = 'rgba(14, 16, 18, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size * 0.25, 0);
  ctx.lineTo(size * 0.25, size);
  ctx.moveTo(size * 0.75, 0);
  ctx.lineTo(size * 0.75, size);
  ctx.stroke();

  if (isPants) {
    ctx.strokeStyle = 'rgba(16, 18, 20, 0.52)';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(22, 30, size - 44, 78);
    ctx.strokeRect(22, 134, size - 44, 86);

    // Subtle field dust near combat boot cuffs
    const dust = ctx.createLinearGradient(0, size * 0.72, 0, size);
    dust.addColorStop(0, 'rgba(116, 98, 74, 0)');
    dust.addColorStop(1, 'rgba(112, 96, 72, 0.46)');
    ctx.fillStyle = dust;
    ctx.fillRect(0, size * 0.72, size, size * 0.28);
  }

  // Micro textile fiber grain
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Procedural 1000D Cordura tactical plate carrier & MOLLE/PALS webbing texture
 * with horizontal webbing straps, vertical bar-tack stitching, and pouch seam AO.
 */
export function createPlateCarrierTexture(
  vestHex: string,
  anisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(vestHex.charCodeAt(1) * 239 + 55);

  ctx.fillStyle = vestHex;
  ctx.fillRect(0, 0, size, size);

  // Heavy 1000D Cordura nylon basket weave
  for (let y = 0; y < size; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, size, 1.5);
  }
  for (let x = 0; x < size; x += 3) {
    ctx.fillStyle = x % 6 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(x, 0, 1.5, size);
  }

  // Horizontal MOLLE/PALS nylon webbing channels with crisp drop shadows
  const rowStep = 32;
  for (let y = 14; y < size - 10; y += rowStep) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fillRect(0, y + 14, size, 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.fillRect(0, y, size, 13);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, y, size, 2);

    // Vertical stitched bar-tacks dividing MOLLE loops
    ctx.fillStyle = 'rgba(12, 14, 16, 0.52)';
    for (let x = 22; x < size; x += 32) {
      ctx.fillRect(x, y - 1, 3, 16);
    }
  }

  // Subtle field dust & edge wear
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(220,208,186,0.045)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Procedural rugged nubuck/leather lace-up tactical combat boot texture
 * with front lacing ladder, padded collar, stitched panels, and dusty sole edge.
 */
export function createCombatBootTexture(
  bootHex: string,
  anisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(bootHex.charCodeAt(1) * 89 + 412);

  ctx.fillStyle = bootHex;
  ctx.fillRect(0, 0, size, size);

  // Suede / rugged leather scuffing & tonal depth
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(rand() * size, rand() * size, 2.5, 2.5);
  }

  // Stitched heel counter & side reinforcement seams
  ctx.strokeStyle = 'rgba(225, 215, 198, 0.25)';
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 24, size - 36, size - 80);
  ctx.setLineDash([]);

  // Front lace-up eyelets & crossed bootlaces down the center band
  const cx = size * 0.5;
  ctx.fillStyle = 'rgba(10, 12, 14, 0.45)';
  ctx.fillRect(cx - 24, 18, 48, size * 0.62);
  ctx.strokeStyle = 'rgba(18, 20, 22, 0.85)';
  ctx.lineWidth = 4;
  for (let ly = 30; ly < size * 0.72; ly += 20) {
    ctx.beginPath();
    ctx.moveTo(cx - 18, ly);
    ctx.lineTo(cx + 18, ly + 10);
    ctx.moveTo(cx + 18, ly);
    ctx.lineTo(cx - 18, ly + 10);
    ctx.stroke();

    ctx.fillStyle = '#4B525C';
    ctx.beginPath();
    ctx.arc(cx - 20, ly, 3.2, 0, Math.PI * 2);
    ctx.arc(cx + 20, ly, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Thick dark treaded rubber outsole along bottom edge
  ctx.fillStyle = '#141618';
  ctx.fillRect(0, size * 0.82, size, size * 0.18);
  ctx.fillStyle = 'rgba(130, 114, 88, 0.32)';
  ctx.fillRect(0, size * 0.76, size, size * 0.08);

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

export type OperatorFaceMode = 'open' | 'halfmask' | 'balaclava';

/**
 * High-detail procedural human operator head/face texture supporting:
 * - 'open': Exposed realistic human face (skin shading, eyebrows, irises, nose, lips, stubble)
 * - 'halfmask': Realistic human eyes/forehead + vented matte tactical lower half-face mask
 * - 'balaclava': Tactical knit balaclava hood with realistic eye opening & contoured breath vents
 */
export function createOperatorFaceTexture(
  skinHex: string,
  hairHex: string,
  faceMode: OperatorFaceMode,
  balaclavaHex: string,
  anisotropy: number
): THREE.CanvasTexture {
  // Start from the lifelike human face canvas so skin, eyes, brow, hairline & ears are authentic
  const baseTex = createHumanFaceTexture(skinHex, hairHex, anisotropy, faceMode !== 'balaclava');
  if (faceMode === 'open') return baseTex;

  const canvas = baseTex.image as HTMLCanvasElement;
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(balaclavaHex.charCodeAt(1) * 53 + faceMode.length * 19);

  if (faceMode === 'halfmask') {
    // Contoured tactical lower half-face ballistic mesh / neoprene mask from nose bridge down to neck
    ctx.fillStyle = balaclavaHex;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.56);
    ctx.quadraticCurveTo(w * 0.34, h * 0.55, w * 0.5, h * 0.51);
    ctx.quadraticCurveTo(w * 0.66, h * 0.55, w, h * 0.56);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Subtle molded nose-bridge ridge & matte micro-perforated mouth vent grid
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    for (let y = Math.floor(h * 0.61); y < h * 0.84; y += 5) {
      for (let x = Math.floor(w * 0.36); x < w * 0.64; x += 5) {
        ctx.fillRect(x, y, 2.4, 2.4);
      }
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.34, h * 0.58);
    ctx.quadraticCurveTo(w * 0.5, h * 0.53, w * 0.66, h * 0.58);
    ctx.stroke();
  } else {
    // Full tactical knit balaclava covering skull, jaw & neck with realistic oval eye slot showing human eyes!
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    // Cut out oval eye opening around eyeY = h * 0.49
    ctx.ellipse(w * 0.5, h * 0.49, w * 0.165, h * 0.068, 0, 0, Math.PI * 2, true);
    ctx.fillStyle = balaclavaHex;
    ctx.fill('evenodd');
    ctx.restore();

    // Knit balaclava fabric micro-rib texture & stitched eye-slot hem
    ctx.strokeStyle = 'rgba(12, 14, 16, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.49, w * 0.165, h * 0.068, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Molded breathing slits over mouth/nose
    ctx.fillStyle = 'rgba(8, 10, 12, 0.48)';
    for (let s = -2; s <= 2; s++) {
      ctx.fillRect(w * 0.5 + s * 9 - 2, h * 0.65, 4, 18);
    }

    for (let i = 0; i < 900; i++) {
      const rx = rand() * w;
      const ry = rand() * h;
      // Avoid painting over eye slot
      const dx = (rx - w * 0.5) / (w * 0.17);
      const dy = (ry - h * 0.49) / (h * 0.072);
      if (dx * dx + dy * dy < 1) continue;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(rx, ry, 2, 2);
    }
  }

  baseTex.needsUpdate = true;
  return baseTex;
}

/**
 * Procedural heather-grey / charcoal ribbed knit paintball headwrap & bandana texture
 * matching real pro tournament/woodsball headwear.
 */
export function createHeadwrapTexture(
  baseHex: string,
  anisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(baseHex.charCodeAt(1) * 173 + 911);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Horizontal ribbed heather knit wrap ridges & cloth folds
  for (let y = 0; y < size; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, y, size, 2.5);
  }

  // Soft diagonal folded fabric creases across the wrap
  for (let i = 0; i < 14; i++) {
    const fy = rand() * size;
    const g = ctx.createLinearGradient(0, fy, 0, fy + 22);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.45, 'rgba(0,0,0,0.32)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, fy, size, 22);
  }

  // Heather knit yarn speckle
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(235,240,245,0.11)' : 'rgba(12,14,16,0.2)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Procedural sublimated athletic pro paintball jersey texture:
 * Matte charcoal-black athletic base with vivid sublimated smoke/nebula/splatter
 * shoulder & upper-chest graphic panels (Electric Cyan/Blue-Emerald for Blue Team;
 * Vibrant Crimson-Red/Flame-Orange for Red Team) + moisture-wicking micro-mesh & cloth folds.
 */
export function createPaintballJerseyTexture(
  team: 'blue' | 'red',
  variantIndex: number,
  anisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom((team === 'blue' ? 401 : 809) + variantIndex * 97);

  // Sleek athletic matte-black base jersey
  ctx.fillStyle = '#14171B';
  ctx.fillRect(0, 0, w, h);

  // Vivid sublimated pro paintball graphic smoke & energy clouds across upper torso & shoulders
  const colors =
    team === 'blue'
      ? variantIndex % 2 === 0
        ? ['rgba(0, 212, 255, 0.88)', 'rgba(16, 185, 129, 0.78)', 'rgba(37, 99, 235, 0.85)', 'rgba(165, 243, 252, 0.72)']
        : ['rgba(14, 165, 233, 0.9)', 'rgba(6, 182, 212, 0.82)', 'rgba(29, 78, 216, 0.84)', 'rgba(186, 230, 253, 0.7)']
      : variantIndex % 2 === 0
        ? ['rgba(239, 35, 35, 0.92)', 'rgba(249, 115, 22, 0.82)', 'rgba(185, 28, 28, 0.88)', 'rgba(254, 202, 202, 0.65)']
        : ['rgba(220, 38, 38, 0.92)', 'rgba(234, 88, 12, 0.8)', 'rgba(153, 27, 27, 0.88)', 'rgba(253, 186, 116, 0.68)'];

  // Concentrated luminous graphic clouds across shoulders/chest/back (top 68% of UV height)
  for (let i = 0; i < 62; i++) {
    const cx = rand() * w;
    const cy = h * (0.04 + rand() * 0.72);
    const rad = 18 + rand() * 54;
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
    grad.addColorStop(0, colors[i % colors.length]);
    grad.addColorStop(0.55, colors[(i + 1) % colors.length].replace(/0\.\d+\)/, '0.35)'));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sharp athletic pro-jersey diagonal speed slashes & geometric honeycomb mesh accents
  ctx.strokeStyle = team === 'blue' ? 'rgba(103, 232, 249, 0.55)' : 'rgba(252, 165, 165, 0.55)';
  ctx.lineWidth = 3;
  for (let s = 0; s < 5; s++) {
    const sx = w * (0.1 + s * 0.2);
    ctx.beginPath();
    ctx.moveTo(sx, 14);
    ctx.lineTo(sx + 48, h * 0.78);
    ctx.stroke();
  }

  // Moisture-wicking athletic jersey micro-mesh pore pattern
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  for (let y = 0; y < h; y += 4) {
    for (let x = (y % 8 === 0 ? 0 : 2); x < w; x += 6) {
      ctx.fillRect(x, y, 2, 1.5);
    }
  }

  // Organic jersey drape folds & shadow creases
  for (let i = 0; i < 24; i++) {
    const fx = rand() * w;
    const fy = rand() * h;
    const fw = 18 + rand() * 44;
    const fh = 32 + rand() * 88;
    const g = ctx.createLinearGradient(fx, fy, fx + fw, fy + 16);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.45, 'rgba(0,0,0,0.34)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx, fy, fw, fh);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Procedural black HK-Army-style padded paintball elbow & forearm compression sleeve texture
 * featuring the crisp white geometric "X" elbow pad emblem and sleek white forearm stripe.
 */
export function createPaintballArmPadTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(5507);

  // Matte-black neoprene & stretch compression fabric
  ctx.fillStyle = '#171A1F';
  ctx.fillRect(0, 0, size, size);

  // Padded elbow panel stitching & quilted foam texture
  ctx.fillStyle = '#20242B';
  ctx.fillRect(size * 0.16, size * 0.12, size * 0.68, size * 0.36);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(size * 0.16, size * 0.12, size * 0.68, size * 0.36);

  // Sleek vertical white athletic speed stripe along lower forearm
  ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.fillRect(size * 0.485, size * 0.54, size * 0.03, size * 0.4);
  ctx.fillRect(size * 0.24, size * 0.54, size * 0.018, size * 0.36);
  ctx.fillRect(size * 0.742, size * 0.54, size * 0.018, size * 0.36);

  // Iconic bold white pro paintball "X" chevron emblem on the elbow pad (repeated around outer faces so always visible!)
  const drawXLogo = (cx: number, cy: number, s: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#F1F5F9';
    ctx.strokeStyle = '#0F1115';
    ctx.lineWidth = 2;
    for (const ang of [Math.PI * 0.25, -Math.PI * 0.25]) {
      ctx.save();
      ctx.rotate(ang);
      ctx.fillRect(-s * 0.22, -s, s * 0.44, s * 2);
      ctx.restore();
    }
    ctx.restore();
  };
  drawXLogo(size * 0.5, size * 0.3, 26);
  drawXLogo(size * 0.12, size * 0.3, 22);
  drawXLogo(size * 0.88, size * 0.3, 22);

  // Compression fabric wrinkle shading & micro grain
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Procedural athletic pro paintball jogger pants texture:
 * Matte charcoal-black technical stretch fabric with vivid team-colored sublimated
 * side panels/stripes, articulated knee flex ribbing, and realistic outdoor dust.
 */
export function createPaintballPantsTexture(
  team: 'blue' | 'red',
  anisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(team === 'blue' ? 9127 : 9643);

  ctx.fillStyle = '#181B20';
  ctx.fillRect(0, 0, size, size);

  // Vibrant team-colored sublimated athletic side stripes & splatter accents down outer legs
  const accentA = team === 'blue' ? '#0EA5E9' : '#E52421';
  const accentB = team === 'blue' ? '#10B981' : '#F97316';
  ctx.fillStyle = accentA;
  ctx.fillRect(size * 0.2, 0, size * 0.14, size * 0.82);
  ctx.fillRect(size * 0.66, 0, size * 0.14, size * 0.82);

  // Dynamic athletic splatter overlay on the team side panels
  for (let i = 0; i < 24; i++) {
    const px = (i % 2 === 0 ? 0.27 : 0.73) * size + (rand() - 0.5) * 28;
    const py = rand() * size * 0.78;
    const r = 8 + rand() * 20;
    const g = ctx.createRadialGradient(px, py, 1, px, py, r);
    g.addColorStop(0, i % 2 === 0 ? accentB : accentA);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deep realistic athletic jogger creases & knee flex seams
  for (let i = 0; i < 22; i++) {
    const y = rand() * size;
    const h = 10 + rand() * 18;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.34)');
    g.addColorStop(0.8, 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, size, h);
  }

  // Subtle field dust near ankles
  const dust = ctx.createLinearGradient(0, size * 0.76, 0, size);
  dust.addColorStop(0, 'rgba(116, 98, 74, 0)');
  dust.addColorStop(1, 'rgba(116, 98, 74, 0.44)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, size * 0.76, size, size * 0.24);

  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.15)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}
