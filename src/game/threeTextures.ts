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
  tex.anisotropy = Math.min(16, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural AstroTurf / Woodland / Concrete arena ground texture.
 */
export function createArenaFloorTexture(
  surfaceType: 'turf' | 'woodland' | 'concrete' | 'snow',
  primary: string,
  stripe: string,
  anisotropy: number
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(
    surfaceType === 'turf'
      ? 101
      : surfaceType === 'woodland'
        ? 202
        : surfaceType === 'snow'
          ? 404
          : 303
  );

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, size, size);

  if (surfaceType === 'turf') {
    // Authentic sunlit pine-grove floor (Photo 3): warm brown pine needles interleaved with sunlit clover grass patches!
    for (let i = 0; i < 180; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 38 + rand() * 140;
      const grad = ctx.createRadialGradient(x, y, 4, x, y, rad);
      const tone =
        i % 5 === 0
          ? 'rgba(116, 82, 52, 0.44)' // fallen russet pine needles
          : i % 5 === 1
            ? 'rgba(84, 114, 44, 0.42)' // sunlit grove grass patch
            : i % 5 === 2
              ? 'rgba(62, 46, 30, 0.36)' // damp shaded forest humus
              : i % 5 === 3
                ? 'rgba(122, 136, 56, 0.3)' // warm olive grass
                : 'rgba(98, 70, 44, 0.36)'; // reddish pine duff
      grad.addColorStop(0, tone);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp individual pine needles, grass blades, soil clods & tiny fallen yellow paintball shells
    for (let i = 0; i < 28000; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = rand();
      if (r < 0.34) {
        // Crisscrossed fallen brown pine needles
        ctx.fillStyle = r < 0.17 ? 'rgba(138, 94, 58, 0.34)' : 'rgba(96, 66, 40, 0.34)';
        if (i % 2 === 0) ctx.fillRect(x, y, 6.5, 1.4);
        else ctx.fillRect(x, y, 1.4, 6.5);
      } else if (r < 0.72) {
        ctx.fillStyle = r < 0.52 ? 'rgba(104, 138, 52, 0.28)' : 'rgba(68, 98, 36, 0.28)';
        ctx.fillRect(x, y, 1.8, 5.2);
      } else if (r < 0.985) {
        ctx.fillStyle = 'rgba(42, 30, 20, 0.3)';
        ctx.fillRect(x, y, 2.8, 2.4);
      } else {
        // Tiny fallen dried yellow/lime paintballs scattered on forest ground (like Photo 2!)
        ctx.fillStyle = rand() > 0.35 ? 'rgba(212, 224, 92, 0.62)' : 'rgba(182, 174, 152, 0.45)';
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (surfaceType === 'woodland') {
    // Photorealistic Turkish Pine-Forest Paintball Floor (Photos 1 & 2):
    // Deep warm russet-brown fallen pine-needle carpet, dark damp loam humus, scattered pine cones & tiny paintball shells!
    for (let i = 0; i < 240; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 34 + rand() * 145;
      const grad = ctx.createRadialGradient(x, y, 4, x, y, rad);
      const tone =
        i % 5 === 0
          ? 'rgba(128, 86, 52, 0.46)' // warm reddish-brown pine needle mat
          : i % 5 === 1
            ? 'rgba(72, 48, 32, 0.44)' // dark damp forest earth
            : i % 5 === 2
              ? 'rgba(148, 108, 70, 0.34)' // sunlit dry pine needles
              : i % 5 === 3
                ? 'rgba(54, 38, 26, 0.38)' // deep shadow humus under pines
                : 'rgba(84, 78, 46, 0.22)'; // sparse woodland moss speckles
      grad.addColorStop(0, tone);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle organic foot-worn forest paths between bunkers
    ctx.strokeStyle = 'rgba(56, 38, 24, 0.16)';
    for (let t = 0; t < 24; t++) {
      ctx.lineWidth = 8 + rand() * 18;
      ctx.beginPath();
      const sx = rand() * size;
      const sy = rand() * size;
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(
        sx + (rand() - 0.5) * 180,
        sy + (rand() - 0.5) * 180,
        sx + (rand() - 0.5) * 260,
        sy + (rand() - 0.5) * 260
      );
      ctx.stroke();
    }

    // Lush woodland grass tufts, wild clover patches & sunlit moss rings dappled across the pine floor
    for (let i = 0; i < 115; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      const gradR = 16 + rand() * 54;
      const gg = ctx.createRadialGradient(gx, gy, 2, gx, gy, gradR);
      gg.addColorStop(
        0,
        i % 3 === 0
          ? 'rgba(72, 108, 42, 0.42)'
          : i % 3 === 1
            ? 'rgba(92, 122, 48, 0.34)'
            : 'rgba(54, 84, 34, 0.38)'
      );
      gg.addColorStop(1, 'rgba(54, 84, 34, 0)');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(gx, gy, gradR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dense micro-carpet of crisscrossed brown pine needles, green grass blades, pine cones, twigs & paintball specks
    for (let i = 0; i < 35000; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = rand();
      if (r < 0.36) {
        // Warm russet fallen pine needles
        ctx.fillStyle = r < 0.18 ? 'rgba(154, 106, 66, 0.36)' : 'rgba(118, 78, 46, 0.36)';
        const horiz = i % 3 !== 0;
        ctx.fillRect(x, y, horiz ? 6.5 : 1.5, horiz ? 1.5 : 6.5);
      } else if (r < 0.56) {
        // Fine forest grass blades & sprouting clover tufts
        ctx.fillStyle = r < 0.46 ? 'rgba(84, 124, 44, 0.38)' : 'rgba(108, 144, 54, 0.32)';
        ctx.fillRect(x, y, 1.7, 5.4);
      } else if (r < 0.8) {
        // Darker decomposing pine duff & rich moist soil
        ctx.fillStyle = r < 0.68 ? 'rgba(52, 34, 22, 0.35)' : 'rgba(82, 56, 36, 0.32)';
        ctx.fillRect(x, y, 4.2, 2.2);
      } else if (r < 0.93) {
        // Dry pale twigs & pine bark chips
        ctx.fillStyle = 'rgba(176, 146, 112, 0.28)';
        ctx.fillRect(x, y, 5.5, 1.8);
      } else if (r < 0.984) {
        // Fallen dark pine cones & forest pebbles
        ctx.fillStyle = 'rgba(44, 28, 18, 0.52)';
        ctx.beginPath();
        ctx.ellipse(x, y, 3.6, 2.2, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Authentic tiny yellow-green paintball shells & splats speckling the pine floor (exact detail from Photo 2!)
        ctx.fillStyle = rand() > 0.3 ? 'rgba(218, 228, 96, 0.72)' : 'rgba(232, 236, 218, 0.55)';
        ctx.beginPath();
        ctx.arc(x, y, 2.3 + rand() * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (surfaceType === 'snow') {
    // 1:1 Bursa/Uludağ Groomed Ski-Piste Snow (crisp sunlit white-lavender snow, cool periwinkle ski-track ruts & soft powder drifts!)
    ctx.fillStyle = '#EDF3FA';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 190; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 38 + rand() * 155;
      const grad = ctx.createRadialGradient(x, y, 4, x, y, rad);
      const tone =
        i % 4 === 0
          ? 'rgba(176, 198, 228, 0.34)' // cool cobalt-lavender alpine snow hollow (exact photo snow shade)
          : i % 4 === 1
            ? 'rgba(255, 255, 255, 0.62)' // bright sunlit powder snow ridge
            : i % 4 === 2
              ? 'rgba(196, 214, 238, 0.28)' // soft winter slope contour
              : 'rgba(236, 244, 254, 0.36)';
      grad.addColorStop(0, tone);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sweeping criss-crossed twin ski & snowboard carve tracks matching the Uludağ foreground slope
    for (let t = 0; t < 44; t++) {
      const sx = rand() * size;
      const sy = rand() * size;
      const dx = (rand() - 0.5) * 480;
      const dy = 180 + rand() * 340;
      const cx = sx + dx * 0.5 + (rand() - 0.5) * 140;
      const cy = sy + dy * 0.5;
      const ex = sx + dx;
      const ey = sy + dy;
      ctx.strokeStyle = t % 3 === 0 ? 'rgba(148, 174, 214, 0.32)' : 'rgba(168, 192, 226, 0.24)';
      ctx.lineWidth = 2.0 + rand() * 2.2;
      for (const off of [-4.5, 4.5]) {
        ctx.beginPath();
        ctx.moveTo(sx + off, sy);
        ctx.quadraticCurveTo(cx + off, cy, ex + off, ey);
        ctx.stroke();
      }
    }

    // Fine sparkling alpine snow-crystal micro-grain & subtle packed ski-boot texture
    for (let i = 0; i < 14000; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle =
        rand() > 0.42 ? 'rgba(255, 255, 255, 0.42)' : 'rgba(154, 180, 218, 0.2)';
      ctx.fillRect(x, y, 2.2, 2.2);
    }
  } else {
    // High-res concrete industrial hangar floor slabs, expansion joints, oil stains & aggregate speckle
    ctx.strokeStyle = 'rgba(10, 14, 20, 0.48)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, size - 4, size - 4);
    ctx.beginPath();
    ctx.moveTo(size * 0.5, 0);
    ctx.lineTo(size * 0.5, size);
    ctx.moveTo(0, size * 0.5);
    ctx.lineTo(size, size * 0.5);
    ctx.stroke();

    for (let i = 0; i < 42; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 24 + rand() * 88;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(15, 20, 28, 0.16)' : 'rgba(220, 228, 236, 0.08)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 16000; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.13)';
      ctx.fillRect(x, y, 2.4, 2.4);
    }
  }

  return finalizeTexture(canvas, anisotropy, 10, 6, true);
}

/**
 * Procedural weathered gray-brown shipping pallet timber texture (512x512 HD) with aged grain, knots & nail heads.
 */
export function createWoodCrateTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(444);

  ctx.fillStyle = '#7C6C58';
  ctx.fillRect(0, 0, size, size);

  const planks = 5;
  const plankH = size / planks;
  for (let p = 0; p < planks; p++) {
    const shade = (rand() - 0.5) * 26;
    ctx.fillStyle = `rgb(${124 + shade}, ${108 + shade * 0.85}, ${88 + shade * 0.72})`;
    ctx.fillRect(0, p * plankH, size, plankH - 3);

    // Rich aged splintered wood fibers & growth streaks
    for (let g = 0; g < 68; g++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(40, 32, 22, 0.24)' : 'rgba(202, 188, 164, 0.15)';
      const gy = p * plankH + rand() * (plankH - 4);
      ctx.fillRect(0, gy, size, 1.2 + rand() * 3.0);
    }

    // Natural timber knot rings
    for (let k = 0; k < 2; k++) {
      const kx = 48 + rand() * (size - 96);
      const ky = p * plankH + 18 + rand() * (plankH - 36);
      const kg = ctx.createRadialGradient(kx, ky, 1, kx, ky, 12 + rand() * 10);
      kg.addColorStop(0, 'rgba(36, 24, 14, 0.65)');
      kg.addColorStop(0.55, 'rgba(72, 54, 36, 0.35)');
      kg.addColorStop(1, 'rgba(72, 54, 36, 0)');
      ctx.fillStyle = kg;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Weathering grime & damp moss blotches
    for (let m = 0; m < 6; m++) {
      const mx = rand() * size;
      const my = p * plankH + rand() * plankH;
      const g = ctx.createRadialGradient(mx, my, 2, mx, my, 24 + rand() * 44);
      g.addColorStop(0, m % 3 === 0 ? 'rgba(58, 76, 36, 0.22)' : 'rgba(38, 32, 24, 0.28)');
      g.addColorStop(1, 'rgba(38, 32, 24, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, p * plankH, size, plankH);
    }

    ctx.fillStyle = '#2A2118';
    ctx.fillRect(0, (p + 1) * plankH - 4, size, 4);
  }

  // Rusted pallet nails with subtle rust halos along stringer lines
  for (const nx of [36, size * 0.5, size - 36]) {
    for (let p = 0; p < planks; p++) {
      for (const frac of [0.34, 0.68]) {
        const ny = p * plankH + plankH * frac;
        ctx.fillStyle = 'rgba(104, 52, 24, 0.35)';
        ctx.beginPath();
        ctx.arc(nx, ny, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#241E19';
        ctx.beginPath();
        ctx.arc(nx, ny, 4.4, 0, Math.PI * 2);
        ctx.fill();
      }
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

    // Glossy wet paint highlight + specular meniscus rim baked into white channel
    const gloss = ctx.createRadialGradient(cx - 12, cy - 12, 2, cx, cy, 52);
    gloss.addColorStop(0, 'rgba(255,255,255,1)');
    gloss.addColorStop(0.45, 'rgba(248,248,248,0.96)');
    gloss.addColorStop(0.85, 'rgba(218,218,218,0.92)');
    gloss.addColorStop(1, 'rgba(186,186,186,0.9)');
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = gloss;
    ctx.fillRect(0, 0, size, size);

    // Crisp wet specular glint crescents on the paint mound so splatters look freshly wet
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.beginPath();
    ctx.ellipse(cx - 13, cy - 12, 12, 5.5, -0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 11, cy + 6, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    variants.push(tex);
  }

  return variants;
}

/**
 * Procedural radial compressed-air & bright neon paint-mist starburst texture for first-person muzzle blast.
 */
export function createMuzzleFlashTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  // Hot white-blue air pressure core
  const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, size * 0.48);
  core.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  core.addColorStop(0.22, 'rgba(235, 248, 255, 0.92)');
  core.addColorStop(0.5, 'rgba(215, 238, 255, 0.35)');
  core.addColorStop(1.0, 'rgba(200, 230, 255, 0.0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  // Sharp compensator port gas-jet rays
  const rayCount = 8;
  for (let i = 0; i < rayCount; i++) {
    const ang = (i / rayCount) * Math.PI * 2 + (i % 2 === 0 ? 0.04 : -0.04);
    const rayLen = i % 2 === 0 ? size * 0.48 : size * 0.34;
    const rayW = i % 2 === 0 ? 9 : 6;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    const rg = ctx.createLinearGradient(0, 0, rayLen, 0);
    rg.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
    rg.addColorStop(0.45, 'rgba(240, 250, 255, 0.52)');
    rg.addColorStop(1.0, 'rgba(220, 242, 255, 0.0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(0, -rayW * 0.55);
    ctx.quadraticCurveTo(rayLen * 0.45, -rayW * 0.2, rayLen, 0);
    ctx.quadraticCurveTo(rayLen * 0.45, rayW * 0.2, 0, rayW * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(variant === 'blue' ? 6623 : 5519);

  if (variant === 'blue') {
    ctx.fillStyle = '#3B526B';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#2F4359';
    ctx.fillRect(0, size * 0.34, size, size * 0.32);
  } else {
    ctx.fillStyle = '#5F3B27';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#7A4225';
    ctx.fillRect(0, size * 0.34, size, size * 0.32);
  }

  const blotchCount = variant === 'blue' ? 75 : 130;
  for (let i = 0; i < blotchCount; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 58;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const tone =
      variant === 'blue'
        ? rand() > 0.45
          ? 'rgba(136, 70, 34, 0.42)'
          : 'rgba(32, 46, 62, 0.44)'
        : rand() > 0.45
          ? 'rgba(154, 70, 26, 0.58)'
          : 'rgba(66, 32, 16, 0.54)';
    g.addColorStop(0, tone);
    g.addColorStop(0.65, 'rgba(110, 52, 22, 0.24)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vertical rain-rust drip streaks
  for (let i = 0; i < 72; i++) {
    const x = rand() * size;
    const y = rand() * size * 0.65;
    const len = 40 + rand() * 140;
    ctx.fillStyle = variant === 'blue' ? 'rgba(94, 46, 20, 0.24)' : 'rgba(84, 34, 14, 0.34)';
    ctx.fillRect(x, y, 2.5 + rand() * 4.5, len);
  }

  // Corrugated steel drum rolling rib shadow lines
  for (const ry of [0.28, 0.33, 0.66, 0.71]) {
    ctx.fillStyle = 'rgba(12, 16, 20, 0.56)';
    ctx.fillRect(0, size * ry, size, 7);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(0, size * ry + 7, size, 3);
  }

  // Dried yellow-green paintball impact splatters & grime streaks on field barrels (like Photo 2!)
  for (let i = 0; i < 22; i++) {
    const px = rand() * size;
    const py = 28 + rand() * (size - 56);
    const pr = 6 + rand() * 18;
    const pg = ctx.createRadialGradient(px, py, 1, px, py, pr);
    pg.addColorStop(0, 'rgba(194, 210, 106, 0.56)');
    pg.addColorStop(0.6, 'rgba(164, 184, 88, 0.28)');
    pg.addColorStop(1, 'rgba(164, 184, 88, 0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    if (rand() > 0.55) {
      ctx.fillStyle = 'rgba(182, 198, 96, 0.34)';
      ctx.fillRect(px - 2, py, 3.5, 22 + rand() * 52);
    }
  }

  // Fine pitted rust & chipped paint speckles
  for (let i = 0; i < 5200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.065)' : 'rgba(0,0,0,0.18)';
    ctx.fillRect(rand() * size, rand() * size, 2.5, 2.5);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Procedural weathered poured concrete Jersey barrier / tactical block texture (512x512 HD).
 */
export function createConcreteBlockTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(8241);

  ctx.fillStyle = '#8C9298';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 105; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 24 + rand() * 82;
    const g = ctx.createRadialGradient(x, y, 3, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(224, 228, 232, 0.2)' : 'rgba(52, 58, 64, 0.24)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hairline weathering concrete cracks & rain mineral streaks
  ctx.strokeStyle = 'rgba(34, 40, 46, 0.36)';
  ctx.lineWidth = 1.6;
  for (let c = 0; c < 10; c++) {
    let cx = rand() * size;
    let cy = rand() * size;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 44;
      cy += 12 + rand() * 34;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Formwork seams & tie-rod dimples
  ctx.strokeStyle = 'rgba(42, 48, 54, 0.38)';
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 5, size - 10, size - 10);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.stroke();

  ctx.fillStyle = 'rgba(28, 34, 40, 0.56)';
  for (const [hx, hy] of [
    [size * 0.25, size * 0.26],
    [size * 0.75, size * 0.26],
    [size * 0.25, size * 0.74],
    [size * 0.75, size * 0.74],
  ]) {
    ctx.beginPath();
    ctx.arc(hx, hy, 7.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Damp soil & forest moss creeping up the bottom concrete edge
  const dirt = ctx.createLinearGradient(0, size * 0.72, 0, size);
  dirt.addColorStop(0, 'rgba(64, 56, 36, 0)');
  dirt.addColorStop(0.6, 'rgba(62, 74, 38, 0.28)');
  dirt.addColorStop(1, 'rgba(54, 46, 30, 0.48)');
  ctx.fillStyle = dirt;
  ctx.fillRect(0, size * 0.72, size, size * 0.28);

  for (let i = 0; i < 8200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(20,24,28,0.15)';
    ctx.fillRect(rand() * size, rand() * size, 2.5, 2.5);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Photorealistic 2048x1024 HD Equirectangular Natural Sky Dome & Outdoor IBL Environment Map.
 * Aligns the solar disk and warm atmospheric Mie scattering halo directly with the scene's sun direction!
 */
export function createNaturalSkyTexture(
  zenithHex: string,
  midHex: string,
  horizonHex: string,
  groundHex: string,
  sunHex = '#FFF7DC',
  sunPos?: [number, number, number]
): THREE.CanvasTexture {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(314159);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, zenithHex);
  grad.addColorStop(0.24, midHex);
  grad.addColorStop(0.47, horizonHex);
  grad.addColorStop(0.515, groundHex);
  grad.addColorStop(1.0, groundHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft sunlit atmospheric Rayleigh/Mie scattering glow band above horizon
  const haze = ctx.createLinearGradient(0, h * 0.34, 0, h * 0.52);
  haze.addColorStop(0, 'rgba(255, 250, 232, 0)');
  haze.addColorStop(0.68, 'rgba(255, 246, 222, 0.38)');
  haze.addColorStop(1, 'rgba(255, 246, 222, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, h * 0.34, w, h * 0.18);

  // Compute exact equirectangular UV coordinates matching Three.js SphereGeometry(BackSide) & PMREMGenerator
  let sunX = w * 0.64;
  let sunY = h * 0.25;
  if (sunPos) {
    const [sx, sy, sz] = sunPos;
    const len = Math.hypot(sx, sy, sz) || 1;
    const nx = sx / len;
    const ny = sy / len;
    const nz = sz / len;
    const phi = Math.atan2(nz, nx);
    const u = ((0.5 - phi / (Math.PI * 2)) % 1 + 1) % 1;
    const v = Math.acos(Math.max(-1, Math.min(1, ny))) / Math.PI;
    sunX = u * w;
    sunY = v * h;
  }

  // Broad warm solar atmospheric bloom + bright solar photosphere core (wrapped horizontally for seamless equirectangular)
  for (const offsetX of [-w, 0, w]) {
    const gx = sunX + offsetX;
    const wideHalo = ctx.createRadialGradient(gx, sunY, 12, gx, sunY, 360);
    wideHalo.addColorStop(0, 'rgba(255, 250, 230, 0.85)');
    wideHalo.addColorStop(0.12, 'rgba(255, 242, 206, 0.42)');
    wideHalo.addColorStop(0.45, 'rgba(255, 234, 186, 0.14)');
    wideHalo.addColorStop(1, 'rgba(255, 234, 186, 0)');
    ctx.fillStyle = wideHalo;
    ctx.beginPath();
    ctx.arc(gx, sunY, 360, 0, Math.PI * 2);
    ctx.fill();

    const sunDisk = ctx.createRadialGradient(gx, sunY, 4, gx, sunY, 54);
    sunDisk.addColorStop(0, '#FFFFFF');
    sunDisk.addColorStop(0.32, sunHex);
    sunDisk.addColorStop(0.75, 'rgba(255, 245, 210, 0.45)');
    sunDisk.addColorStop(1, 'rgba(255, 245, 210, 0)');
    ctx.fillStyle = sunDisk;
    ctx.beginPath();
    ctx.arc(gx, sunY, 54, 0, Math.PI * 2);
    ctx.fill();
  }

  // High-altitude wispy sunlit cirrus streaks sweeping across the upper dome
  for (let i = 0; i < 48; i++) {
    const cx = rand() * w;
    const cy = h * (0.07 + rand() * 0.24);
    const cw = 150 + rand() * 320;
    const ch = 12 + rand() * 26;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, cw * 0.5);
    g.addColorStop(0, 'rgba(255, 253, 246, 0.30)');
    g.addColorStop(0.55, 'rgba(246, 250, 255, 0.14)');
    g.addColorStop(1, 'rgba(246, 250, 255, 0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((rand() - 0.5) * 0.14);
    ctx.scale(1, ch / cw);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, cw * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Dramatic multi-layered volumetric cumulus & stratocumulus cloud banks
  // (warm sun-kissed silver-gold tops, sculpted pearl bodies, cool blue-slate shaded bases)
  for (let c = 0; c < 46; c++) {
    const cx = rand() * w;
    const cy = h * (0.14 + rand() * 0.28);
    const span = 135 + rand() * 290;
    const puffs = 8 + Math.floor(rand() * 8);
    const distToSun = Math.min(Math.abs(cx - sunX), w - Math.abs(cx - sunX));
    const sunRimWarmth = Math.max(0, 1 - distToSun / (w * 0.32));

    for (let p = 0; p < puffs; p++) {
      const frac = p / Math.max(1, puffs - 1);
      const domeArch = Math.sin(frac * Math.PI);
      const px = cx + (frac - 0.5) * span + (rand() - 0.5) * 26;
      const py = cy - domeArch * (18 + rand() * 34) + (rand() - 0.5) * 20;
      const pr = (26 + rand() * 58) * (0.65 + domeArch * 0.58);

      for (const ox of [0, -w, w]) {
        const rx = px + ox;
        if (rx < -pr || rx > w + pr) continue;

        // Cool atmospheric flat shaded cloud base
        const under = ctx.createRadialGradient(rx, py + pr * 0.34, 4, rx, py + pr * 0.28, pr * 1.05);
        under.addColorStop(0, 'rgba(116, 138, 166, 0.36)');
        under.addColorStop(0.58, 'rgba(136, 156, 180, 0.18)');
        under.addColorStop(1, 'rgba(136, 156, 180, 0)');
        ctx.fillStyle = under;
        ctx.beginPath();
        ctx.ellipse(rx, py + pr * 0.26, pr * 1.12, pr * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();

        // Main sunlit billowing cumulus puff
        const puff = ctx.createRadialGradient(rx - pr * 0.18, py - pr * 0.26, 3, rx, py, pr);
        const rimR = 255;
        const rimG = Math.round(252 - sunRimWarmth * 6);
        const rimB = Math.round(248 - sunRimWarmth * 24);
        puff.addColorStop(0, `rgba(${rimR}, ${rimG}, ${rimB}, ${(0.76 + sunRimWarmth * 0.14).toFixed(2)})`);
        puff.addColorStop(0.48, 'rgba(244, 248, 252, 0.44)');
        puff.addColorStop(0.8, 'rgba(232, 240, 248, 0.16)');
        puff.addColorStop(1, 'rgba(232, 240, 248, 0)');
        ctx.fillStyle = puff;
        ctx.beginPath();
        ctx.arc(rx, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Linear grayscale micro-relief bump map (512x512 HD) for forest soil, moss tufts, and pebbles.
 */
export function createForestFloorBumpMap(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(6123);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 130; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 16 + rand() * 58;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const val = rand() > 0.5 ? 205 : 55;
    g.addColorStop(0, `rgba(${val},${val},${val},0.48)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 9500; i++) {
    const v = Math.floor(68 + rand() * 140);
    ctx.fillStyle = `rgba(${v},${v},${v},0.46)`;
    ctx.fillRect(rand() * size, rand() * size, 2.5, 2.5);
  }

  return finalizeTexture(canvas, anisotropy, 10, 6, false);
}

/**
 * Procedural mountain-valley meadow, pine-duff & rocky slope surface texture (512x512 HD)
 * multiplied with terrain vertex colors so the entire surrounding valley looks genuinely photographed!
 */
export function createTerrainDetailTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(7331);

  ctx.fillStyle = '#B8B6AC';
  ctx.fillRect(0, 0, size, size);

  // Broad organic forest-floor mottling (moss tufts, pine-needle humus, gravel patches, soil loam)
  for (let i = 0; i < 220; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 16 + rand() * 78;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const tone =
      i % 4 === 0
        ? 'rgba(222, 226, 208, 0.36)'
        : i % 4 === 1
          ? 'rgba(98, 108, 86, 0.38)'
          : i % 4 === 2
            ? 'rgba(138, 118, 92, 0.34)'
            : 'rgba(66, 74, 54, 0.32)';
    g.addColorStop(0, tone);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine fallen pine needles, gravel stones, clover blades & soil micro-grain
  for (let i = 0; i < 16000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = rand();
    if (r < 0.32) {
      ctx.fillStyle = 'rgba(42, 46, 34, 0.24)';
      ctx.fillRect(x, y, 2.2, 4.4);
    } else if (r < 0.65) {
      ctx.fillStyle = 'rgba(235, 232, 218, 0.16)';
      ctx.fillRect(x, y, 2.6, 2.2);
    } else {
      ctx.fillStyle = 'rgba(116, 94, 66, 0.22)';
      ctx.fillRect(x, y, 4.8, 1.5);
    }
  }

  return finalizeTexture(canvas, anisotropy, 28, 28, true);
}

/**
 * Procedural furrowed conifer/oak tree bark albedo (512x512 HD) + matching linear grayscale bump map.
 */
export function createTreeBarkTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(4919);

  ctx.fillStyle = '#4B3829';
  ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 10) {
    const shade = (rand() - 0.5) * 30;
    ctx.fillStyle = `rgb(${80 + shade}, ${60 + shade * 0.75}, ${44 + shade * 0.6})`;
    ctx.fillRect(x, 0, 7 + rand() * 6, size);

    ctx.fillStyle = 'rgba(20, 13, 8, 0.68)';
    ctx.fillRect(x + 7, rand() * 32, 3.2, size * (0.48 + rand() * 0.5));
  }

  // Organic forest lichen & moss creeping up shaded bark furrows
  for (let i = 0; i < 72; i++) {
    const mx = rand() * size;
    const my = rand() * size;
    const r = 10 + rand() * 30;
    const g = ctx.createRadialGradient(mx, my, 2, mx, my, r);
    g.addColorStop(0, i % 3 === 0 ? 'rgba(136, 152, 114, 0.34)' : 'rgba(78, 108, 52, 0.4)');
    g.addColorStop(1, 'rgba(78, 108, 52, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(mx, my, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 4800; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(18,10,6,0.24)' : 'rgba(144,118,90,0.16)';
    ctx.fillRect(rand() * size, rand() * size, 2.5, 6);
  }

  return finalizeTexture(canvas, anisotropy, 1, 2, true);
}

export function createTreeBarkBumpMap(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(4921);

  ctx.fillStyle = '#909090';
  ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 10) {
    ctx.fillStyle = 'rgba(232, 232, 232, 0.56)';
    ctx.fillRect(x, 0, 5.5, size);
    ctx.fillStyle = 'rgba(22, 22, 22, 0.78)';
    ctx.fillRect(x + 5.5, rand() * 28, 4.2, size);
  }

  for (let i = 0; i < 2400; i++) {
    const v = Math.floor(60 + rand() * 140);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(rand() * size, rand() * size, 3, 7);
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
 * Procedural mossy granite woodland boulder texture (512x512 HD) + matching linear bump map.
 */
export function createMossyRockTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(9187);

  ctx.fillStyle = '#6B7068';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 120; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 24 + rand() * 78;
    const g = ctx.createRadialGradient(x, y, 3, x, y, r);
    const col =
      i % 3 === 0
        ? 'rgba(142, 146, 138, 0.34)'
        : i % 3 === 1
          ? 'rgba(52, 56, 50, 0.4)'
          : 'rgba(104, 96, 84, 0.28)';
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Granite fissures & fractures
  ctx.strokeStyle = 'rgba(26, 30, 26, 0.45)';
  ctx.lineWidth = 2;
  for (let f = 0; f < 14; f++) {
    let fx = rand() * size;
    let fy = rand() * size;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    for (let s = 0; s < 4; s++) {
      fx += (rand() - 0.5) * 65;
      fy += (rand() - 0.5) * 65;
      ctx.lineTo(fx, fy);
    }
    ctx.stroke();
  }

  // Thick forest velvet moss patches & pale lichen
  for (let i = 0; i < 64; i++) {
    const x = rand() * size;
    const y = rand() * size * 0.68;
    const r = 16 + rand() * 54;
    const g = ctx.createRadialGradient(x, y, 3, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(68, 106, 44, 0.65)' : 'rgba(94, 128, 56, 0.48)');
    g.addColorStop(1, 'rgba(72, 108, 46, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 7200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(235,238,230,0.1)' : 'rgba(20,24,20,0.19)';
    ctx.fillRect(rand() * size, rand() * size, 2.5, 2.5);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

export function createRockBumpMap(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(9193);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 135; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 16 + rand() * 64;
    const g = ctx.createRadialGradient(x, y, 3, x, y, r);
    const v = rand() > 0.5 ? 222 : 36;
    g.addColorStop(0, `rgba(${v},${v},${v},0.58)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, false);
}

/**
 * Photorealistic alpha-cutout feathered conifer pine needle bough texture (512x512 HD).
 * Gives every spruce/pine tree organic feathery needle silhouettes instead of flat geometric cones!
 */
export function createPineBoughTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(7741);

  ctx.clearRect(0, 0, size, size);

  // Organic radiating Turkish Scots/Red Pine branch spray (bottom-center stem -> feathery sub-branches -> scalloped needle tufts)
  // Zero solid rectangular fill so real sky & golden sunbeams filter cleanly between natural pine needles!
  const drawNeedleFan = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    widthStart: number,
    widthEnd: number,
    sunBias: number
  ) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const px = -uy;
    const py = ux;

    // Woody reddish-brown pine twig core
    ctx.strokeStyle = 'rgba(72, 49, 32, 0.94)';
    ctx.lineWidth = Math.max(2.2, widthStart * 0.16);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Dense layered fascicles of individual radiating pine needles along both sides of the twig
    const steps = Math.max(12, Math.round(len / 5.5));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const bx = x0 + dx * t;
      const by = y0 + dy * t;
      const spread = (widthStart * (1 - t) + widthEnd * t) * (0.72 + Math.sin(t * Math.PI) * 0.45);
      const tipLight = 0.68 + t * 0.36 + sunBias * 0.16;

      // Dark deep-needle underlayer for rich 3D volume
      for (const side of [-1, 1]) {
        const needleCount = 3;
        for (let n = 0; n < needleCount; n++) {
          const forwardJitter = 0.25 + rand() * 0.55;
          const latLen = spread * (0.42 + rand() * 0.72);
          const nx = bx + px * side * latLen + ux * latLen * forwardJitter;
          const ny = by + py * side * latLen + uy * latLen * forwardJitter;

          const dryChance = rand();
          let rC: number;
          let gC: number;
          let bC: number;
          if (dryChance < 0.09 && t < 0.45) {
            // Subtle natural amber-brown inner needles near woody stem
            rC = Math.round((88 + rand() * 24) * tipLight);
            gC = Math.round((68 + rand() * 18) * tipLight);
            bC = Math.round((36 + rand() * 12) * tipLight);
          } else {
            rC = Math.round((34 + rand() * 24) * tipLight);
            gC = Math.round((66 + rand() * 34) * tipLight);
            bC = Math.round((30 + rand() * 18) * tipLight);
          }

          ctx.strokeStyle = `rgb(${Math.min(255, rC)}, ${Math.min(255, gC)}, ${Math.min(255, bC)})`;
          ctx.lineWidth = 2.0 + rand() * 2.2;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(nx, ny);
          ctx.stroke();
        }
      }
    }

    // Feathery terminal needle rosette at branch tip
    for (let r = 0; r < 14; r++) {
      const ang = Math.atan2(uy, ux) + (rand() - 0.5) * 1.45;
      const nLen = widthEnd * (0.55 + rand() * 0.75);
      const tipLight = 0.92 + sunBias * 0.22;
      ctx.strokeStyle = `rgb(${Math.round((46 + rand() * 24) * tipLight)}, ${Math.round(
        (86 + rand() * 32) * tipLight
      )}, ${Math.round((36 + rand() * 16) * tipLight)})`;
      ctx.lineWidth = 2.1 + rand() * 1.6;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + Math.cos(ang) * nLen, y1 + Math.sin(ang) * nLen);
      ctx.stroke();
    }
  };

  // Main woody pine bough spine growing from bottom-center (size*0.5, size*0.95) upward/outward
  const stemX = size * 0.5;
  const stemY = size * 0.96;
  ctx.strokeStyle = '#4B321F';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(stemX, stemY);
  ctx.quadraticCurveTo(stemX + 8, size * 0.52, stemX - 4, size * 0.12);
  ctx.stroke();

  // Layered organic lateral pine sub-branches radiating symmetrically with natural irregularity
  const subBranches: Array<[number, number, number, number, number, number, number]> = [
    // Lower wide boughs
    [stemX, size * 0.84, size * 0.14, size * 0.66, 36, 26, -0.15],
    [stemX, size * 0.82, size * 0.86, size * 0.63, 36, 26, -0.1],
    [size * 0.28, size * 0.74, size * 0.11, size * 0.48, 28, 22, 0.0],
    [size * 0.72, size * 0.72, size * 0.89, size * 0.46, 28, 22, 0.05],
    // Mid-level feathery boughs
    [stemX + 3, size * 0.64, size * 0.16, size * 0.38, 34, 25, 0.05],
    [stemX + 2, size * 0.61, size * 0.84, size * 0.35, 34, 25, 0.12],
    [size * 0.32, size * 0.5, size * 0.24, size * 0.24, 26, 20, 0.14],
    [size * 0.68, size * 0.48, size * 0.76, size * 0.22, 26, 20, 0.18],
    // Upper sunlit bough shoots
    [stemX + 1, size * 0.42, size * 0.24, size * 0.17, 30, 22, 0.18],
    [stemX, size * 0.4, size * 0.76, size * 0.16, 30, 22, 0.22],
    [stemX - 2, size * 0.26, size * 0.35, size * 0.08, 24, 18, 0.24],
    [stemX - 2, size * 0.25, size * 0.66, size * 0.08, 24, 18, 0.26],
    // Central apical leader shoot
    [stemX, size * 0.86, stemX - 3, size * 0.07, 40, 26, 0.22],
  ];

  for (const [x0, y0, x1, y1, ws, we, sb] of subBranches) {
    drawNeedleFan(x0, y0, x1, y1, ws, we, sb);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(1, 1);
  tex.anisotropy = Math.min(16, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Photorealistic alpha-cutout broadleaf oak/maple leaf cluster card texture (512x512 HD).
 * Builds lush organic sunlit tree canopies with real individual leaves instead of geometric dodecahedrons!
 */
export function createBroadleafClusterTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(8837);

  ctx.clearRect(0, 0, size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Inner dark branching twigs holding the leaf cluster
  ctx.strokeStyle = 'rgba(62, 46, 30, 0.85)';
  ctx.lineWidth = 5;
  for (let b = 0; b < 7; b++) {
    const ang = (b / 7) * Math.PI * 2 + rand() * 0.4;
    const len = 85 + rand() * 85;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 28);
    ctx.quadraticCurveTo(
      cx + Math.cos(ang) * len * 0.5,
      cy + Math.sin(ang) * len * 0.4,
      cx + Math.cos(ang) * len,
      cy + Math.sin(ang) * len
    );
    ctx.stroke();
  }

  // 220 individually shaded organic oak/beech leaves (darker interior AO core -> bright sunlit outer crown!)
  for (let i = 0; i < 220; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 0.62) * (size * 0.41);
    const lx = cx + Math.cos(ang) * dist;
    const ly = cy + Math.sin(ang) * dist * 0.92;
    const leafRot = ang + (rand() - 0.5) * 1.4;
    const leafLen = 22 + rand() * 24;
    const leafWid = 12 + rand() * 12;

    // Natural lighting gradient: brighter toward upper sunlit rim, deeper green in core
    const topLight = Math.max(0, 1 - ly / size);
    const rimLight = dist / (size * 0.42);
    const lum = 0.62 + topLight * 0.34 + rimLight * 0.24 + (rand() - 0.5) * 0.14;

    const rC = Math.min(255, Math.round(126 * lum));
    const gC = Math.min(255, Math.round(176 * lum));
    const bC = Math.min(255, Math.round(88 * lum));

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(leafRot);
    ctx.fillStyle = `rgb(${rC}, ${gC}, ${bC})`;
    ctx.beginPath();
    ctx.moveTo(-leafLen * 0.5, 0);
    ctx.quadraticCurveTo(0, -leafWid * 0.72, leafLen * 0.5, 0);
    ctx.quadraticCurveTo(0, leafWid * 0.72, -leafLen * 0.5, 0);
    ctx.closePath();
    ctx.fill();

    // Delicate center leaf midrib vein
    ctx.strokeStyle = `rgba(220, 238, 172, 0.22)`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-leafLen * 0.4, 0);
    ctx.lineTo(leafLen * 0.42, 0);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Photorealistic alpha-cutout woodland fern & forest understory shrub texture (512x512 HD).
 */
export function createForestFernTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(5109);

  ctx.clearRect(0, 0, size, size);
  const baseX = size * 0.5;
  const baseY = size;

  const fronds = 9;
  for (let f = 0; f < fronds; f++) {
    const spreadAng = ((f / (fronds - 1)) - 0.5) * 1.48 + (rand() - 0.5) * 0.1;
    const len = size * (0.64 + rand() * 0.28);
    const tipX = baseX + Math.sin(spreadAng) * len;
    const tipY = baseY - Math.cos(spreadAng) * len;

    ctx.strokeStyle = '#3E5E24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.quadraticCurveTo(
      (baseX + tipX) * 0.5,
      (baseY + tipY) * 0.5 - 32,
      tipX,
      tipY
    );
    ctx.stroke();

    const leaflets = 18;
    for (let l = 2; l < leaflets; l++) {
      const t = l / leaflets;
      const omt = 1 - t;
      const px = omt * omt * baseX + 2 * omt * t * ((baseX + tipX) * 0.5) + t * t * tipX;
      const py = omt * omt * baseY + 2 * omt * t * ((baseY + tipY) * 0.5 - 32) + t * t * tipY;
      const pinnaLen = (1 - t * 0.72) * 34;

      const shade = 0.76 + t * 0.36;
      ctx.fillStyle = `rgb(${Math.round(92 * shade)}, ${Math.round(146 * shade)}, ${Math.round(58 * shade)})`;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(spreadAng + side * 1.12);
        ctx.beginPath();
        ctx.ellipse(pinnaLen * 0.48, 0, pinnaLen * 0.52, 6.2 * (1 - t * 0.5), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Alpha-cutout wild meadow grass & forest herb cluster card texture (512x512 HD).
 */
export function createGrassBladeTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(2026);

  ctx.clearRect(0, 0, size, size);

  for (let i = 0; i < 32; i++) {
    const baseX = 48 + (i / 31) * (size - 96) + (rand() - 0.5) * 24;
    const height = 190 + rand() * 275;
    const lean = (baseX - size * 0.5) * 0.45 + (rand() - 0.5) * 86;
    const width = 13 + rand() * 14;

    const grad = ctx.createLinearGradient(baseX, size, baseX + lean, size - height);
    grad.addColorStop(0, '#364F22');
    grad.addColorStop(0.5, '#688D3E');
    grad.addColorStop(1, '#AED270');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(baseX - width * 0.5, size);
    ctx.quadraticCurveTo(
      baseX + lean * 0.45 - width * 0.24,
      size - height * 0.55,
      baseX + lean,
      size - height
    );
    ctx.quadraticCurveTo(
      baseX + lean * 0.45 + width * 0.24,
      size - height * 0.55,
      baseX + width * 0.5,
      size
    );
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, Math.max(1, anisotropy));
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
 * HD 512x256 Parkerized / Cerakote Forged Gunmetal Steel Tactical Rifle Receiver Texture
 * with CNC chamfer wear, receiver takedown pins, SAFE/SEMI/AUTO selector engravings, and brushed metallic micro-grain.
 */
export function createMarkerBodyTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(8842);

  // Satin matte-charcoal parkerized steel gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, '#262B32');
  baseGrad.addColorStop(0.35, '#1D2127');
  baseGrad.addColorStop(0.7, '#191C22');
  baseGrad.addColorStop(1, '#232830');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Fine horizontal CNC brushed-metal grain
  for (let y = 0; y < h; y += 2) {
    const alpha = 0.025 + rand() * 0.035;
    ctx.fillStyle = rand() > 0.5 ? `rgba(215, 225, 238, ${alpha.toFixed(3)})` : `rgba(6, 8, 12, ${(alpha * 1.4).toFixed(3)})`;
    ctx.fillRect(0, y, w, 1);
  }

  // Subtle metallic bead-blasted micro-speckle
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(220,230,242,0.045)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  // Machined upper/lower receiver split seam & brushed titanium chamfer edge wear
  ctx.fillStyle = 'rgba(186, 198, 214, 0.22)';
  ctx.fillRect(0, 0, w, 4);
  ctx.fillRect(0, h - 4, w, 4);
  ctx.fillStyle = 'rgba(8, 10, 14, 0.72)';
  ctx.fillRect(0, h * 0.48, w, 4);
  ctx.fillStyle = 'rgba(195, 208, 224, 0.16)';
  ctx.fillRect(0, h * 0.48 + 4, w, 2);

  // Recessed machined steel takedown pins & trigger pins
  const drawPin = (px: number, py: number, r: number) => {
    ctx.fillStyle = '#0D1014';
    ctx.beginPath();
    ctx.arc(px, py, r + 2, 0, Math.PI * 2);
    ctx.fill();
    const pg = ctx.createRadialGradient(px - r * 0.3, py - r * 0.3, 1, px, py, r);
    pg.addColorStop(0, '#647080');
    pg.addColorStop(0.6, '#2D343E');
    pg.addColorStop(1, '#14181E');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  };
  drawPin(w * 0.22, h * 0.66, 8);
  drawPin(w * 0.78, h * 0.66, 8);
  drawPin(w * 0.48, h * 0.78, 5);
  drawPin(w * 0.58, h * 0.78, 5);

  // Crisp laser-etched MIL-SPEC rifle markings & SAFE / SEMI / AUTO selector icons
  ctx.save();
  ctx.font = '700 22px "Barlow Condensed", sans-serif';
  ctx.fillStyle = 'rgba(218, 226, 236, 0.56)';
  ctx.textAlign = 'left';
  ctx.fillText('TAC-416  CAL .68', w * 0.14, h * 0.32);
  ctx.font = '600 14px "Barlow Condensed", sans-serif';
  ctx.fillStyle = 'rgba(186, 198, 214, 0.42)';
  ctx.fillText('SN 0482-MIL', w * 0.14, h * 0.42);
  ctx.fillText('SAFE   SEMI', w * 0.56, h * 0.72);
  ctx.fillStyle = 'rgba(239, 68, 68, 0.78)';
  ctx.fillText('AUTO', w * 0.71, h * 0.72);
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
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(baseHex.charCodeAt(1) * 173 + 911);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 10) {
    ctx.fillStyle = y % 20 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, y, size, 4);
  }

  for (let i = 0; i < 22; i++) {
    const fy = rand() * size;
    const g = ctx.createLinearGradient(0, fy, 0, fy + 38);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.45, 'rgba(0,0,0,0.34)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.13)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, fy, size, 38);
  }

  for (let i = 0; i < 7200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(235,240,245,0.12)' : 'rgba(12,14,16,0.22)';
    ctx.fillRect(rand() * size, rand() * size, 2.5, 2.5);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Procedural Cinematic Pro-Tournament Paintball Jersey Texture (1024x512 HD):
 * Deep charcoal-black athletic micro-mesh base layered with bold distressed team-color
 * camo-splash graphics (cobalt/electric blue or crimson/scarlet red), carbon rib panels,
 * flatlock athletic seam piping, natural cloth creases, and battle-worn dried paint splatters.
 */
export function createPaintballJerseyTexture(
  team: 'blue' | 'red',
  variantIndex: number,
  anisotropy: number
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom((team === 'blue' ? 401 : 809) + variantIndex * 97);

  // Deep charcoal-black athletic base fabric
  ctx.fillStyle = team === 'blue' ? '#10141C' : '#171113';
  ctx.fillRect(0, 0, w, h);

  // High-contrast distressed team splash & speedball camo graphics
  const primaryPalette =
    team === 'blue'
      ? ['#0C2A5A', '#1754B8', '#1F73E8', '#2F95FF', '#0A1C3A', '#153F82']
      : ['#540E14', '#9E1B20', '#D92626', '#EF4444', '#330A0E', '#78141A'];

  const drawSplashStreak = (cx: number, cy: number, rx: number, ry: number, col: string, alpha: number) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.rotate(-0.42 + (rand() - 0.5) * 0.9);
    ctx.fillStyle = col;
    ctx.beginPath();
    const pts = 9;
    for (let p = 0; p < pts; p++) {
      const a = (p / pts) * Math.PI * 2;
      const rr = 0.52 + rand() * 0.72;
      const px = Math.cos(a) * rx * rr;
      const py = Math.sin(a) * ry * rr;
      if (p === 0) ctx.moveTo(px, py);
      else ctx.quadraticCurveTo(px * 1.15, py * 0.88, px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // Bold diagonal sublimated team graphic streaks across torso & sleeves
  for (let i = 0; i < 155; i++) {
    const cx = rand() * w;
    const cy = rand() * h;
    const rx = 28 + rand() * 88;
    const ry = 10 + rand() * 34;
    drawSplashStreak(cx, cy, rx, ry, primaryPalette[i % primaryPalette.length], 0.72 + rand() * 0.25);
  }

  // Sharp charcoal/obsidian fracture cutouts over team graphics for gritty speedball look
  for (let i = 0; i < 85; i++) {
    drawSplashStreak(
      rand() * w,
      rand() * h,
      16 + rand() * 48,
      6 + rand() * 20,
      '#0C0F14',
      0.78
    );
  }

  // Crisp bright accent micro-stripes & weathered white/ice distressed brush flecks
  const accentHighlight = team === 'blue' ? '#7DD3FC' : '#FCA5A5';
  for (let i = 0; i < 60; i++) {
    drawSplashStreak(
      rand() * w,
      rand() * h,
      10 + rand() * 26,
      3 + rand() * 8,
      accentHighlight,
      0.42 + rand() * 0.28
    );
  }

  // Athletic reinforced dark side-rib & underarm breathable mesh panels
  ctx.fillStyle = 'rgba(12, 15, 20, 0.76)';
  ctx.fillRect(w * 0.21, 0, w * 0.08, h);
  ctx.fillRect(w * 0.71, 0, w * 0.08, h);

  // Subtle geometric athletic chest V-piping & collar yoke seams
  ctx.strokeStyle = team === 'blue' ? 'rgba(56, 189, 248, 0.55)' : 'rgba(248, 113, 113, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.22);
  ctx.lineTo(w * 0.25, h * 0.28);
  ctx.lineTo(w * 0.5, h * 0.22);
  ctx.lineTo(w * 0.75, h * 0.28);
  ctx.lineTo(w, h * 0.22);
  ctx.stroke();

  // Micro-perforated pro sports jersey honeycomb mesh weave
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (let y = 0; y < h; y += 5) {
    const offset = (y / 5) % 2 === 0 ? 0 : 2.5;
    for (let x = offset; x < w; x += 5) {
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  // Realistic battle-worn paintball splatters & dried paint mist from intense matches
  const splatColors =
    team === 'blue'
      ? ['rgba(245, 158, 11, 0.58)', 'rgba(234, 88, 12, 0.5)', 'rgba(250, 204, 21, 0.42)']
      : ['rgba(56, 189, 248, 0.52)', 'rgba(250, 204, 21, 0.45)', 'rgba(163, 230, 53, 0.42)'];
  for (let s = 0; s < 14; s++) {
    const sx = rand() * w;
    const sy = rand() * h;
    const col = splatColors[s % splatColors.length];
    ctx.fillStyle = col;
    const baseR = 4 + rand() * 8;
    ctx.beginPath();
    ctx.arc(sx, sy, baseR, 0, Math.PI * 2);
    ctx.fill();
    for (let d = 0; d < 7; d++) {
      const ang = rand() * Math.PI * 2;
      const dist = baseR + 3 + rand() * 18;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(ang) * dist, sy + Math.sin(ang) * dist, 1.2 + rand() * 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Flatlock double-stitched seam lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(w * 0.21, 0);
  ctx.lineTo(w * 0.21, h);
  ctx.moveTo(w * 0.29, 0);
  ctx.lineTo(w * 0.29, h);
  ctx.moveTo(w * 0.71, 0);
  ctx.lineTo(w * 0.71, h);
  ctx.moveTo(w * 0.79, 0);
  ctx.lineTo(w * 0.79, h);
  ctx.stroke();
  ctx.setLineDash([]);

  // Soft natural dynamic cloth folds & tension creases
  for (let i = 0; i < 38; i++) {
    const fx = rand() * w;
    const fy = rand() * h;
    const fw = 30 + rand() * 76;
    const fh = 58 + rand() * 155;
    const g = ctx.createLinearGradient(fx, fy, fx + fw, fy + 26);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.45, 'rgba(0,0,0,0.38)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx, fy, fw, fh);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Procedural black HK-Army-style padded paintball elbow & forearm compression sleeve texture (512x512 HD)
 * featuring the crisp white geometric "X" elbow pad emblem and sleek white forearm stripe.
 */
export function createPaintballArmPadTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(5507);

  ctx.fillStyle = '#171A1F';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#20242B';
  ctx.fillRect(size * 0.16, size * 0.12, size * 0.68, size * 0.36);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 3;
  ctx.strokeRect(size * 0.16, size * 0.12, size * 0.68, size * 0.36);

  ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
  ctx.fillRect(size * 0.485, size * 0.54, size * 0.03, size * 0.4);
  ctx.fillRect(size * 0.24, size * 0.54, size * 0.018, size * 0.36);
  ctx.fillRect(size * 0.742, size * 0.54, size * 0.018, size * 0.36);

  const drawXLogo = (cx: number, cy: number, s: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#F1F5F9';
    ctx.strokeStyle = '#0F1115';
    ctx.lineWidth = 4;
    for (const ang of [Math.PI * 0.25, -Math.PI * 0.25]) {
      ctx.save();
      ctx.rotate(ang);
      ctx.fillRect(-s * 0.22, -s, s * 0.44, s * 2);
      ctx.restore();
    }
    ctx.restore();
  };
  drawXLogo(size * 0.5, size * 0.3, 52);
  drawXLogo(size * 0.12, size * 0.3, 44);
  drawXLogo(size * 0.88, size * 0.3, 44);

  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(rand() * size, rand() * size, 2.5, 2.5);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Procedural Cinematic Matte-Black & Charcoal Athletic Paintball Slider Pants Texture (512x512 HD):
 * Heavy ballistic nylon charcoal fabric with quilted hip/thigh flex zones, subtle team side-stripe
 * trim, knee-slide scuffs, arena earth dusting near ankle cuffs, and faint battle paint specks.
 */
export function createPaintballPantsTexture(
  team: 'blue' | 'red',
  anisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(team === 'blue' ? 9127 : 9643);

  // Sleek matte charcoal-black athletic paintball pants base
  ctx.fillStyle = '#15181F';
  ctx.fillRect(0, 0, size, size);

  // Subtle tonal ballistic nylon panels
  const panelColors = ['#1B2029', '#11141A', '#222833', '#171B22'];
  for (let i = 0; i < 45; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rx = 24 + rand() * 54;
    const ry = 18 + rand() * 44;
    ctx.fillStyle = panelColors[i % panelColors.length];
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Quilted Kevlar/cordura slide reinforcement panels & zippered thigh swab pocket
  ctx.fillStyle = '#1F252F';
  ctx.fillRect(size * 0.12, size * 0.2, size * 0.25, size * 0.34);
  ctx.fillRect(size * 0.63, size * 0.2, size * 0.25, size * 0.34);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 2;
  ctx.strokeRect(size * 0.12, size * 0.2, size * 0.25, size * 0.34);
  ctx.strokeRect(size * 0.63, size * 0.2, size * 0.25, size * 0.34);

  // Crisp subtle team-color athletic vertical side stripe & diagonal slash
  const teamStripe = team === 'blue' ? 'rgba(37, 140, 245, 0.78)' : 'rgba(225, 38, 38, 0.8)';
  ctx.fillStyle = teamStripe;
  ctx.fillRect(size * 0.04, 0, size * 0.026, size);
  ctx.fillRect(size * 0.934, 0, size * 0.026, size);
  ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
  ctx.fillRect(size * 0.068, 0, size * 0.008, size);
  ctx.fillRect(size * 0.924, 0, size * 0.008, size);

  // Ballistic ripstop micro-weave
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  for (let p = 0; p < size; p += 5) {
    ctx.fillRect(0, p, size, 1);
    ctx.fillRect(p, 0, 1, size);
  }

  // Natural cloth creases & athletic slide folds
  for (let i = 0; i < 34; i++) {
    const y = rand() * size;
    const h = 16 + rand() * 34;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.4)');
    g.addColorStop(0.8, 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, size, h);
  }

  // Faint dried paint specks & battle dust near knees and ankles
  for (let s = 0; s < 10; s++) {
    ctx.fillStyle = s % 2 === 0 ? 'rgba(245, 158, 11, 0.36)' : 'rgba(203, 213, 225, 0.22)';
    ctx.beginPath();
    ctx.arc(rand() * size, size * (0.35 + rand() * 0.55), 2 + rand() * 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const dust = ctx.createLinearGradient(0, size * 0.72, 0, size);
  dust.addColorStop(0, 'rgba(116, 98, 76, 0)');
  dust.addColorStop(1, 'rgba(116, 98, 76, 0.52)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, size * 0.72, size, size * 0.28);

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Procedural Wide Graphic Elastic Paintball Goggle Strap Texture (512x128 HD):
 * Woven matte-black elastic strap with crisp white/silver graphic stripes, chevrons & team trim.
 */
export function createGoggleStrapTexture(
  team: 'blue' | 'red',
  anisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#12151B';
  ctx.fillRect(0, 0, w, h);

  // Subtle woven elastic rib lines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1.5);
  }

  // Top & bottom trim piping
  const trimCol = team === 'blue' ? '#38BDF8' : '#F87171';
  ctx.fillStyle = trimCol;
  ctx.fillRect(0, 8, w, 6);
  ctx.fillRect(0, h - 14, w, 6);

  // Bold white/silver pro goggle strap graphic stripes & geometric blocks
  ctx.fillStyle = '#E2E8F0';
  for (let x = 24; x < w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 30);
    ctx.lineTo(x + 28, 30);
    ctx.lineTo(x + 16, h - 30);
    ctx.lineTo(x - 12, h - 30);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(x + 34, 42, 16, h - 84);
    ctx.fillStyle = '#E2E8F0';
  }

  // Subtle grime & wear overlay
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(0,0,0,0.28)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.04)');
  grad.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Procedural Tileable Galvanized Steel Diamond Chain-Link Wire Fence Texture (256x256 RGBA):
 * Crisp alpha-cutout metallic wire diamonds with specular top-edge sheen, underside shadow,
 * and twisted wire knuckles so outdoor panoramas remain crystal-clear through the mesh.
 */
export function createChainLinkFenceTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cells = 4; // 4x4 diamonds per tile for crisp detail without moire
  const step = size / cells;

  const drawWireLine = (x1: number, y1: number, x2: number, y2: number) => {
    // Dark underside shadow for metallic 3D cylindrical wire depth
    ctx.strokeStyle = 'rgba(42, 50, 58, 0.96)';
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(x1 + 1.2, y1 + 1.4);
    ctx.lineTo(x2 + 1.2, y2 + 1.4);
    ctx.stroke();

    // Galvanized zinc mid-steel wire core
    ctx.strokeStyle = 'rgba(154, 168, 180, 0.98)';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Sunlit silver-galvanized specular wire highlight
    ctx.strokeStyle = 'rgba(232, 240, 246, 0.96)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x1 - 0.8, y1 - 0.8);
    ctx.lineTo(x2 - 0.8, y2 - 0.8);
    ctx.stroke();
  };

  // Draw seamless repeating diagonal diamond grid (covers wrap boundaries)
  for (let i = -cells; i <= cells * 2; i++) {
    const startX = i * step;
    drawWireLine(startX, 0, startX + size, size);
    drawWireLine(startX, 0, startX - size, size);
  }

  // Twisted metallic wire knuckles at every diamond crossing
  for (let gy = 0; gy <= cells * 2; gy++) {
    for (let gx = 0; gx <= cells * 2; gx++) {
      if ((gx + gy) % 2 !== 0) continue;
      const kx = gx * (step * 0.5);
      const ky = gy * (step * 0.5);
      ctx.fillStyle = '#38434E';
      ctx.beginPath();
      ctx.arc(kx + 0.8, ky + 0.8, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#DCE5EE';
      ctx.beginPath();
      ctx.arc(kx - 0.5, ky - 0.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.max(anisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Tileable dense 3D broadleaf oak/beech foliage texture for sculpted volumetric tree canopies
 * (rich layered organic leaves + dark interior shadow crevices -> zero flat-card edges!).
 */
export function createLeafCanopyVolumeTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(6789);

  // Deep shadowed interior canopy base
  ctx.fillStyle = '#20331A';
  ctx.fillRect(0, 0, size, size);

  // Layered multi-scale organic leaves (wrapped around edges for seamless tiling)
  for (let i = 0; i < 620; i++) {
    const lx = rand() * size;
    const ly = rand() * size;
    const rot = rand() * Math.PI * 2;
    const len = 16 + rand() * 22;
    const wid = 9 + rand() * 11;
    const layer = i / 620; // 0 = deep shadow leaves, 1 = sunlit outer leaves
    const lum = 0.42 + layer * 0.68 + (rand() - 0.5) * 0.16;
    const rC = Math.min(255, Math.round((62 + rand() * 26) * lum));
    const gC = Math.min(255, Math.round((102 + rand() * 34) * lum));
    const bC = Math.min(255, Math.round((44 + rand() * 18) * lum));

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = lx + ox;
        const py = ly + oy;
        if (px < -30 || px > size + 30 || py < -30 || py > size + 30) continue;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.fillStyle = `rgb(${rC}, ${gC}, ${bC})`;
        ctx.beginPath();
        ctx.moveTo(-len * 0.5, 0);
        ctx.quadraticCurveTo(0, -wid * 0.72, len * 0.5, 0);
        ctx.quadraticCurveTo(0, wid * 0.72, -len * 0.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  return finalizeTexture(canvas, anisotropy, 2, 2, true);
}

/**
 * Procedural pale silver-birch / highland poplar bark texture with dark horizontal lenticels & mossy base.
 */
export function createBirchBarkTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(3109);

  ctx.fillStyle = '#C9C4B8';
  ctx.fillRect(0, 0, size, size);

  // Subtle vertical peeling cream-grey bark bands
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(155, 148, 134, 0.28)' : 'rgba(236, 232, 222, 0.25)';
    ctx.fillRect(x, 0, 4 + rand() * 12, size);
  }

  // Characteristic dark horizontal birch lenticels & bark scars
  for (let i = 0; i < 95; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 10 + rand() * 38;
    const h = 1.6 + rand() * 4.2;
    ctx.fillStyle = rand() > 0.25 ? 'rgba(38, 34, 30, 0.78)' : 'rgba(72, 58, 44, 0.55)';
    ctx.fillRect(x, y, w, h);
  }

  // Dark fissured corky bark & moss near lower trunk base
  const baseGrad = ctx.createLinearGradient(0, size * 0.72, 0, size);
  baseGrad.addColorStop(0, 'rgba(42, 36, 30, 0)');
  baseGrad.addColorStop(1, 'rgba(36, 34, 26, 0.85)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, size * 0.72, size, size * 0.28);

  return finalizeTexture(canvas, anisotropy, 1, 2, true);
}

/**
 * Weathered corrugated steel panel texture for shipping containers, staging pavilion roofs & park sheds.
 */
export function createCorrugatedMetalTexture(
  baseHex: string,
  anisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(baseHex.charCodeAt(1) * 257 + baseHex.charCodeAt(3) * 61);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Crisp vertical corrugated steel rib shading (lit ridge + deep trough shadow)
  const ribs = 16;
  const ribW = size / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;
    const g = ctx.createLinearGradient(x, 0, x + ribW, 0);
    g.addColorStop(0.0, 'rgba(0, 0, 0, 0.34)');
    g.addColorStop(0.22, 'rgba(255, 255, 255, 0.14)');
    g.addColorStop(0.5, 'rgba(255, 255, 255, 0.05)');
    g.addColorStop(0.74, 'rgba(0, 0, 0, 0.28)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0.36)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, ribW, size);
  }

  // Sun-faded weathering streaks & oxidized rust patches
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 54;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(
      0,
      i % 3 === 0 ? 'rgba(132, 62, 26, 0.32)' : i % 3 === 1 ? 'rgba(22, 26, 30, 0.22)' : 'rgba(235, 238, 240, 0.1)'
    );
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lower muddy splash grime along container bottom
  const mud = ctx.createLinearGradient(0, size * 0.78, 0, size);
  mud.addColorStop(0, 'rgba(72, 58, 40, 0)');
  mud.addColorStop(1, 'rgba(64, 52, 36, 0.56)');
  ctx.fillStyle = mud;
  ctx.fillRect(0, size * 0.78, size, size * 0.22);

  // Subtle horizontal structural weld seam
  ctx.fillStyle = 'rgba(12, 16, 20, 0.42)';
  ctx.fillRect(0, size * 0.06, size, 4);
  ctx.fillRect(0, size * 0.94, size, 4);

  return finalizeTexture(canvas, anisotropy, 2, 1, true);
}

/**
 * Photorealistic stratified alpine mountain slope & forested foothill horizon texture
 * (replaces flat vertex-colored mountain cylinders with craggy rock strata, gullies & dark pine bands!).
 */
export function createMountainSlopeTexture(
  isSunset: boolean,
  anisotropy: number
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(isSunset ? 4219 : 7127);

  // Vertical elevation gradient: dark forested base -> rocky slate cliff band -> sunlit granite/alpine crest
  const baseGrad = ctx.createLinearGradient(0, h, 0, 0);
  if (isSunset) {
    baseGrad.addColorStop(0.0, '#2C3328');
    baseGrad.addColorStop(0.35, '#46443F');
    baseGrad.addColorStop(0.68, '#7A6862');
    baseGrad.addColorStop(1.0, '#C8A692');
  } else {
    baseGrad.addColorStop(0.0, '#2A3F2B');
    baseGrad.addColorStop(0.34, '#3D4F46');
    baseGrad.addColorStop(0.66, '#677882');
    baseGrad.addColorStop(1.0, '#BAC9D4');
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Diagonal eroded granite ravines, ridge shadow faces & sunlit cliff facets
  for (let i = 0; i < 190; i++) {
    const x = rand() * w;
    const y = rand() * h * 0.85;
    const len = 60 + rand() * 165;
    const dir = rand() > 0.5 ? 1 : -1;
    const isShadow = rand() > 0.46;
    ctx.strokeStyle = isShadow
      ? isSunset
        ? 'rgba(28, 22, 34, 0.34)'
        : 'rgba(24, 36, 48, 0.34)'
      : isSunset
        ? 'rgba(242, 186, 146, 0.24)'
        : 'rgba(218, 232, 242, 0.22)';
    ctx.lineWidth = 4 + rand() * 16;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dir * (30 + rand() * 70), y + len);
    ctx.stroke();
  }

  // Dense lower-slope alpine pine forest stippling across bottom 48%
  for (let i = 0; i < 6500; i++) {
    const x = rand() * w;
    const y = h * (0.46 + Math.pow(rand(), 0.72) * 0.54);
    const dark = rand() > 0.4;
    ctx.fillStyle = dark
      ? isSunset
        ? 'rgba(24, 30, 22, 0.42)'
        : 'rgba(22, 38, 24, 0.45)'
      : isSunset
        ? 'rgba(54, 60, 42, 0.3)'
        : 'rgba(46, 70, 44, 0.34)';
    ctx.fillRect(x, y, 2.5 + rand() * 3.5, 4 + rand() * 7);
  }

  // Subtle rocky scree & snow-dusted upper gullies near top 26%
  for (let i = 0; i < 48; i++) {
    const x = rand() * w;
    const y = rand() * h * 0.28;
    const rx = 18 + rand() * 52;
    const ry = 8 + rand() * 24;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, isSunset ? 'rgba(245, 212, 188, 0.36)' : 'rgba(236, 244, 250, 0.42)');
    g.addColorStop(1, 'rgba(236, 244, 250, 0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return finalizeTexture(canvas, anisotropy, 6, 1, true);
}

/**
 * Weathered outdoor paintball park perimeter safety & venue banner texture hung along safety netting.
 */
export function createParkBannerTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(5417);

  ctx.fillStyle = '#182128';
  ctx.fillRect(0, 0, w, h);

  // Subtle hazard stripe edges
  ctx.fillStyle = '#EAB308';
  ctx.fillRect(0, 0, w, 10);
  ctx.fillRect(0, h - 10, w, 10);

  // Diagonal tactical graphic slash
  ctx.fillStyle = 'rgba(14, 165, 233, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.lineTo(118, 10);
  ctx.lineTo(86, h - 10);
  ctx.lineTo(0, h - 10);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
  ctx.beginPath();
  ctx.moveTo(w, 10);
  ctx.lineTo(w - 118, 10);
  ctx.lineTo(w - 86, h - 10);
  ctx.lineTo(w, h - 10);
  ctx.closePath();
  ctx.fill();

  // Crisp stenciled park text
  ctx.fillStyle = '#F1F5F9';
  ctx.font = '800 34px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAINTBALL ARENA · PRO FIELD', w * 0.5, h * 0.44);

  ctx.fillStyle = '#FACC15';
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('MASKE ZORUNLU · GÜVENLİ BÖLGE', w * 0.5, h * 0.74);

  // Subtle outdoor dust & weathered PVC fold wear
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(120, 106, 84, 0.16)' : 'rgba(0, 0, 0, 0.16)';
    ctx.fillRect(rand() * w, rand() * h, 3, 2);
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Photorealistic weathered rough wooden planks/logs heavily layered with dried yellow-green paintball splatters
 * (signature look of the wooden shields & gabled log huts in Photos 1 & 2!).
 */
export function createPaintSplatteredWoodTexture(
  anisotropy: number,
  isLogWall = false
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(isLogWall ? 6113 : 4871);

  ctx.fillStyle = '#8F876F';
  ctx.fillRect(0, 0, size, size);

  const planks = isLogWall ? 8 : 6;
  const plankH = size / planks;
  for (let p = 0; p < planks; p++) {
    const py = p * plankH;
    const toneShift = (rand() - 0.5) * 22;

    if (isLogWall) {
      // Rounded horizontal half-log cylindrical shading
      const lg = ctx.createLinearGradient(0, py, 0, py + plankH);
      lg.addColorStop(0.0, `rgb(${78 + toneShift}, ${74 + toneShift}, ${56 + toneShift})`);
      lg.addColorStop(0.28, `rgb(${156 + toneShift}, ${158 + toneShift}, ${118 + toneShift})`);
      lg.addColorStop(0.55, `rgb(${146 + toneShift}, ${152 + toneShift}, ${106 + toneShift})`);
      lg.addColorStop(0.88, `rgb(${84 + toneShift}, ${80 + toneShift}, ${60 + toneShift})`);
      lg.addColorStop(1.0, 'rgb(34, 30, 22)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, py, size, plankH);
    } else {
      ctx.fillStyle = `rgb(${146 + toneShift}, ${142 + toneShift}, ${108 + toneShift})`;
      ctx.fillRect(0, py, size, plankH - 3);
      ctx.fillStyle = '#2B241B';
      ctx.fillRect(0, py + plankH - 3, size, 3);
    }

    // Rough sawed wood grain lines & weathering cracks
    for (let g = 0; g < 54; g++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(50, 42, 28, 0.2)' : 'rgba(218, 212, 184, 0.14)';
      ctx.fillRect(0, py + rand() * (plankH - 3), size, 1.2 + rand() * 2.5);
    }
  }

  // Heavy battle-worn pale yellow-green paintball residue wash & overlapping dried splatters (Photos 1 & 2!)
  for (let i = 0; i < 62; i++) {
    const sx = rand() * size;
    const sy = rand() * size;
    const sr = 16 + rand() * 54;
    const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, sr);
    const col =
      i % 3 === 0
        ? 'rgba(196, 216, 114, 0.55)'
        : i % 3 === 1
          ? 'rgba(176, 200, 102, 0.45)'
          : 'rgba(222, 232, 144, 0.42)';
    sg.addColorStop(0, col);
    sg.addColorStop(0.65, 'rgba(174, 194, 98, 0.18)');
    sg.addColorStop(1, 'rgba(174, 194, 98, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distinct bright yellow/lime paintball impact bursts & vertical gravity drips
  for (let i = 0; i < 28; i++) {
    const bx = 18 + rand() * (size - 36);
    const by = 18 + rand() * (size - 48);
    const br = 5 + rand() * 11;
    ctx.fillStyle = rand() > 0.3 ? 'rgba(208, 224, 94, 0.68)' : 'rgba(154, 186, 78, 0.62)';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    if (rand() > 0.4) {
      ctx.fillRect(bx - 2.2, by, 3.8, 18 + rand() * 44);
    }
  }

  // Lower damp pine-soil splash grime near ground base
  const grime = ctx.createLinearGradient(0, size * 0.78, 0, size);
  grime.addColorStop(0, 'rgba(62, 44, 28, 0)');
  grime.addColorStop(1, 'rgba(54, 38, 24, 0.52)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, size * 0.78, size, size * 0.22);

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Photorealistic weathered circular wooden industrial cable spool / reel flange texture
 * (exact match to foreground cable spools in Photo 2: weathered silver-grey boards, axle hole, bolt cutouts & paint drips!).
 */
export function createCableSpoolTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(3917);
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.fillStyle = '#8C887E';
  ctx.fillRect(0, 0, size, size);

  // Parallel weathered grey-silver wooden flange planks
  const boardCount = 7;
  const bw = size / boardCount;
  for (let b = 0; b < boardCount; b++) {
    const bx = b * bw;
    const shift = (rand() - 0.5) * 24;
    ctx.fillStyle = `rgb(${138 + shift}, ${134 + shift * 0.92}, ${122 + shift * 0.85})`;
    ctx.fillRect(bx, 0, bw - 2.5, size);

    // Longitudinal weathered wood grain
    for (let g = 0; g < 65; g++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(54, 48, 38, 0.22)' : 'rgba(218, 214, 204, 0.14)';
      ctx.fillRect(bx + rand() * (bw - 3), 0, 1.4 + rand() * 2.2, size);
    }

    // Dark plank seam crack
    ctx.fillStyle = '#2E2A24';
    ctx.fillRect(bx + bw - 2.5, 0, 2.5, size);
  }

  // Outer rim weathering bevel ring & inner bolted core circle
  ctx.strokeStyle = 'rgba(38, 34, 28, 0.42)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.485, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(54, 48, 38, 0.34)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.26, 0, Math.PI * 2);
  ctx.stroke();

  // Dark recessed center steel-lined cable axle hole + 4 tie-rod bolt holes around it (exact Photo 2 detail!)
  ctx.fillStyle = '#181614';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.088, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#52493D';
  ctx.lineWidth = 5;
  ctx.stroke();

  for (let k = 0; k < 4; k++) {
    const ang = (k / 4) * Math.PI * 2 + 0.42;
    const hx = cx + Math.cos(ang) * size * 0.21;
    const hy = cy + Math.sin(ang) * size * 0.21;
    ctx.fillStyle = '#24201B';
    ctx.beginPath();
    ctx.arc(hx, hy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(130, 82, 46, 0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Faded black industrial wood stencil letters along upper curve
  ctx.save();
  ctx.fillStyle = 'rgba(28, 28, 26, 0.46)';
  ctx.font = '700 32px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ÖZ-KABLO 120', cx, cy - size * 0.32);
  ctx.restore();

  // Vivid yellow-green paintball splatter & gravity drips running across the weathered reel face (Photo 2!)
  for (let i = 0; i < 18; i++) {
    const sx = cx + (rand() - 0.5) * size * 0.65;
    const sy = cy + (rand() - 0.5) * size * 0.65;
    const sr = 6 + rand() * 14;
    ctx.fillStyle = rand() > 0.35 ? 'rgba(182, 206, 78, 0.74)' : 'rgba(128, 174, 72, 0.66)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    if (rand() > 0.45) {
      ctx.fillRect(sx - 2.5, sy, 4.2, 24 + rand() * 68);
    }
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Classic Turkish woodland park pine bark texture with authentic chalky whitewashed lower trunk
 * ("badanalı çam gövdesi" — exact iconic detail from Photos 1 & 3!).
 */
export function createWhitewashedPineBarkTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(8849);

  // Base rough grey-brown Turkish black pine bark
  ctx.fillStyle = '#584B40';
  ctx.fillRect(0, 0, w, h);

  // Deep vertical bark plates & fissures
  for (let x = 0; x < w; x += 6) {
    const shade = (rand() - 0.5) * 32;
    ctx.fillStyle = `rgb(${84 + shade}, ${72 + shade * 0.9}, ${62 + shade * 0.85})`;
    ctx.fillRect(x, 0, 5, h);
  }
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = rand() > 0.45 ? 'rgba(28, 22, 18, 0.55)' : 'rgba(148, 134, 118, 0.22)';
    ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 4, 24 + rand() * 96);
  }

  // Authentic weathered chalky whitewash lime coat across lower 32% of trunk (y = 0.68..1.0 in canvas -> base of cylinder!)
  const washStart = h * 0.67;
  const washGrad = ctx.createLinearGradient(0, washStart - 22, 0, washStart + 26);
  washGrad.addColorStop(0, 'rgba(218, 214, 204, 0)');
  washGrad.addColorStop(0.5, 'rgba(218, 214, 204, 0.55)');
  washGrad.addColorStop(1, 'rgba(216, 212, 202, 0.82)');
  ctx.fillStyle = washGrad;
  ctx.fillRect(0, washStart - 22, w, 48);

  ctx.fillStyle = 'rgba(214, 210, 200, 0.82)';
  ctx.fillRect(0, washStart + 24, w, h - (washStart + 24));

  // Bark crevices poking darkly through the chalky lime wash + muddy root base
  for (let i = 0; i < 110; i++) {
    ctx.fillStyle = 'rgba(62, 54, 46, 0.48)';
    ctx.fillRect(rand() * w, washStart + rand() * (h - washStart), 2 + rand() * 3.5, 16 + rand() * 52);
  }
  const rootMud = ctx.createLinearGradient(0, h * 0.92, 0, h);
  rootMud.addColorStop(0, 'rgba(72, 50, 32, 0)');
  rootMud.addColorStop(1, 'rgba(68, 46, 28, 0.68)');
  ctx.fillStyle = rootMud;
  ctx.fillRect(0, h * 0.92, w, h * 0.08);

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Dry tangled pine brushwood & woodland camo texture draped over cable spool barricades (Photos 1 & 2).
 */
export function createBrushwoodCamoTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(5527);

  ctx.fillStyle = '#52402C';
  ctx.fillRect(0, 0, size, size);

  // Tangled dry twigs, pine needles & weathered olive camo burlap fibers
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 14 + rand() * 44;
    const ang = rand() * Math.PI * 2;
    ctx.strokeStyle =
      i % 4 === 0
        ? 'rgba(132, 102, 66, 0.65)'
        : i % 4 === 1
          ? 'rgba(76, 58, 36, 0.72)'
          : i % 4 === 2
            ? 'rgba(92, 96, 54, 0.55)'
            : 'rgba(38, 28, 18, 0.65)';
    ctx.lineWidth = 1.4 + rand() * 2.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  return finalizeTexture(canvas, anisotropy, 2, 2, true);
}

/**
 * Soft organic feathered smoke/dust puff sprite texture (128x128) used for
 * HPA compressed-air muzzle vapor puffs and sunlit boot-kick forest dust clouds.
 */
export function createSoftPuffTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(7331);

  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 7; i++) {
    const cx = size * 0.5 + (rand() - 0.5) * 26;
    const cy = size * 0.5 + (rand() - 0.5) * 26;
    const r = 28 + rand() * 26;
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
    grad.addColorStop(0.5, 'rgba(248, 248, 245, 0.16)');
    grad.addColorStop(1, 'rgba(245, 245, 240, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const core = ctx.createRadialGradient(size * 0.5, size * 0.5, 4, size * 0.5, size * 0.5, size * 0.46);
  core.addColorStop(0, 'rgba(255, 255, 255, 0.54)');
  core.addColorStop(0.55, 'rgba(255, 255, 255, 0.2)');
  core.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.46, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Bursa/Uludağ Snow-Blanketed Alpine Mountain Ridge Texture (1024x512):
 * Bright sunlit snowfields, cool cobalt shadow valleys, ski runs & dark evergreen fir clusters along lower slopes.
 */
export function createSnowyMountainTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(8816);

  const grad = ctx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0.0, '#C5D8EC');
  grad.addColorStop(0.28, '#DCE8F6');
  grad.addColorStop(0.65, '#EDF4FC');
  grad.addColorStop(1.0, '#F8FBFF');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Sculpted diagonal alpine snow gullies, blue-violet mountain shadows & sunlit snow cornices
  for (let i = 0; i < 140; i++) {
    const x = rand() * w;
    const y = rand() * h * 0.85;
    const len = 60 + rand() * 185;
    const dir = rand() > 0.45 ? 1 : -1;
    const isShadow = rand() > 0.44;
    ctx.strokeStyle = isShadow
      ? 'rgba(130, 162, 202, 0.34)'
      : 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 6 + rand() * 24;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dir * (40 + rand() * 95), y + len);
    ctx.stroke();
  }

  // Exposed dark alpine granite cliff streaks high up the Uludağ ridge
  for (let i = 0; i < 54; i++) {
    const x = rand() * w;
    const y = h * (0.14 + rand() * 0.42);
    ctx.strokeStyle = 'rgba(78, 96, 118, 0.36)';
    ctx.lineWidth = 3 + rand() * 9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 48, y + 14 + rand() * 34);
    ctx.stroke();
  }

  // Dark snow-dusted pine forest belts clinging to the lower/mid Uludağ slopes (exact match to Uludağ photo!)
  for (let cluster = 0; cluster < 26; cluster++) {
    const cx = rand() * w;
    const cy = h * (0.58 + rand() * 0.36);
    const cw = 36 + rand() * 95;
    const ch = 18 + rand() * 52;
    for (let t = 0; t < 160; t++) {
      const tx = cx + (rand() - 0.5) * cw;
      const ty = cy + (rand() - 0.5) * ch;
      ctx.fillStyle = rand() > 0.32 ? 'rgba(32, 54, 48, 0.58)' : 'rgba(54, 82, 70, 0.45)';
      ctx.fillRect(tx, ty, 2.6 + rand() * 3.2, 4.5 + rand() * 7.5);
      if (rand() > 0.58) {
        ctx.fillStyle = 'rgba(238, 246, 255, 0.52)';
        ctx.fillRect(tx, ty, 2.2, 2.2);
      }
    }
  }

  return finalizeTexture(canvas, anisotropy, 4, 1, true);
}

/**
 * Heavy Snow-Laden Uludağ Alpine Fir / Spruce Bough Alpha-Cutout Texture (512x512).
 */
export function createSnowyPineBoughTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(5519);

  ctx.clearRect(0, 0, size, size);

  // Dark woody central bough stem
  ctx.strokeStyle = '#33261E';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.96);
  ctx.lineTo(size * 0.5, size * 0.16);
  ctx.stroke();

  // Deep winter alpine spruce needle sprays
  const branches = 26;
  for (let b = 0; b < branches; b++) {
    const frac = b / (branches - 1);
    const by = size * (0.9 - frac * 0.74);
    const span = size * (0.44 * (1 - frac * 0.68) + 0.08);
    for (const side of [-1, 1]) {
      const tipX = size * 0.5 + side * span * (0.85 + rand() * 0.22);
      const tipY = by - span * (0.24 + rand() * 0.22);

      ctx.strokeStyle = rand() > 0.4 ? '#1B3A2C' : '#244A39';
      ctx.lineWidth = 6 + (1 - frac) * 5;
      ctx.beginPath();
      ctx.moveTo(size * 0.5, by);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      // Fine radiating dark evergreen needles
      for (let n = 0; n < 18; n++) {
        const nf = n / 17;
        const nx = size * 0.5 + (tipX - size * 0.5) * nf;
        const ny = by + (tipY - by) * nf;
        const nLen = 14 + rand() * 18;
        const nAng = (side > 0 ? -0.55 : Math.PI + 0.55) + (rand() - 0.5) * 1.1;
        ctx.strokeStyle = rand() > 0.5 ? '#163125' : '#295340';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(nx, ny);
        ctx.lineTo(nx + Math.cos(nAng) * nLen, ny + Math.sin(nAng) * nLen);
        ctx.stroke();
      }

      // Crisp clumps of fresh white alpine snow resting along the upper edge of every pine bough!
      for (let s = 0; s < 5; s++) {
        const sf = 0.2 + s * 0.18;
        const sx = size * 0.5 + (tipX - size * 0.5) * sf;
        const sy = by + (tipY - by) * sf - 5;
        const sr = 10 + rand() * 11 * (1 - frac * 0.45);
        const sg = ctx.createRadialGradient(sx, sy - 2, 1, sx, sy, sr);
        sg.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
        sg.addColorStop(0.65, 'rgba(226, 239, 252, 0.88)');
        sg.addColorStop(1, 'rgba(210, 228, 248, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.ellipse(sx, sy, sr * 1.18, sr * 0.72, side * -0.18, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, false);
}

/**
 * Uludağ Oteller Bölgesi Ski-Resort Alpine Hotel Facade Texture (512x512):
 * Crisp daytime Uludağ hotel exterior (cedar timber, slate stone, cream stucco) with neat recessed dark alpine windows & snow-banked plinth.
 */
export function createAlpineHotelFacadeTexture(
  wallColor: string,
  trimColor: string,
  anisotropy: number,
  verticalCladding = false
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(wallColor.charCodeAt(1) * 131 + (verticalCladding ? 97 : 47));

  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, size, size);

  // Subtle vertical timber/panel ribbing (iconic left cedar hotel in Uludağ photo) or fine masonry texture
  if (verticalCladding) {
    for (let x = 0; x < size; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? 'rgba(30, 18, 10, 0.14)' : 'rgba(255, 245, 232, 0.06)';
      ctx.fillRect(x, 0, 2, size);
    }
  } else {
    for (let i = 0; i < 3600; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(20,28,40,0.055)';
      ctx.fillRect(rand() * size, rand() * size, 3, 3);
    }
  }

  const rows = 5;
  const cols = 9;
  const rowH = (size - 52) / rows;
  const colW = size / cols;

  // Ground-floor stone alpine plinth & bright snow drift banked against hotel base
  ctx.fillStyle = '#4E5866';
  ctx.fillRect(0, size - 52, size, 52);
  const snowGrad = ctx.createLinearGradient(0, size - 24, 0, size);
  snowGrad.addColorStop(0, 'rgba(240, 246, 255, 0)');
  snowGrad.addColorStop(1, 'rgba(240, 246, 255, 0.94)');
  ctx.fillStyle = snowGrad;
  ctx.fillRect(0, size - 24, size, 24);

  for (let r = 0; r < rows; r++) {
    const ry = 14 + r * rowH;
    ctx.fillStyle = trimColor;
    ctx.fillRect(0, ry + rowH - 7, size, 4);

    for (let c = 0; c < cols; c++) {
      const wx = c * colW + 10;
      const wy = ry + 10;
      const ww = colW - 20;
      const wh = rowH - 25;

      // Crisp recessed dark window frame
      ctx.fillStyle = '#1E2733';
      ctx.fillRect(wx - 1.5, wy - 1.5, ww + 3, wh + 3);

      // Authentic daytime Uludağ blue-sky glass reflection (rare subtle warm room interior)
      const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      if (rand() < 0.08) {
        wg.addColorStop(0, '#9E8568');
        wg.addColorStop(1, '#584839');
      } else {
        wg.addColorStop(0, '#5A799C');
        wg.addColorStop(0.5, '#2C3F56');
        wg.addColorStop(1, '#192434');
      }
      ctx.fillStyle = wg;
      ctx.fillRect(wx, wy, ww, wh);

      // Crisp white/silver window mullion divider
      ctx.fillStyle = 'rgba(222, 232, 244, 0.65)';
      ctx.fillRect(wx + ww * 0.5 - 0.8, wy, 1.6, wh);
      ctx.fillRect(wx, wy + wh * 0.56, ww, 1.4);
    }
  }

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Red/white/yellow Uludağ Ski-Lift Station & Café Pavilion signage texture (exact center-left landmark in photo!).
 */
export function createUludagSignTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 12, w, 12);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 50px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ULUDAĞ · TELESKİ & KAFE', w * 0.5, h * 0.52);

  return finalizeTexture(canvas, anisotropy, 1, 1, false);
}

/**
 * 1:1 Photo-Matched Curved Uludağ Mountain Massif & Winter Sky Backdrop Texture (2048x1024).
 * Renders an immediate matching alpine snow-ridge fallback, then seamlessly composites the actual
 * uploaded Uludağ photo's sky, snow massif, left pine forest hillside & right alpine slope with
 * feathered transparent edges so it blends invisibly into the 3D sky dome and 3D snow valley!
 */
export function createUludagPhotoBackdropTexture(
  photoUrl: string,
  anisotropy: number
): THREE.CanvasTexture {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const drawFeatherMask = () => {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';

    // Top-to-bottom vertical feather (smoothly merges into cobalt winter sky above and snow below)
    const vMask = ctx.createLinearGradient(0, 0, 0, h);
    vMask.addColorStop(0.0, 'rgba(255,255,255,0)');
    vMask.addColorStop(0.14, 'rgba(255,255,255,1)');
    vMask.addColorStop(0.86, 'rgba(255,255,255,1)');
    vMask.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = vMask;
    ctx.fillRect(0, 0, w, h);

    // Left-to-right horizontal edge feather (melts invisibly into the surrounding 3D snowy mountain ring)
    const hMask = ctx.createLinearGradient(0, 0, w, 0);
    hMask.addColorStop(0.0, 'rgba(255,255,255,0)');
    hMask.addColorStop(0.09, 'rgba(255,255,255,1)');
    hMask.addColorStop(0.91, 'rgba(255,255,255,1)');
    hMask.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = hMask;
    ctx.fillRect(0, 0, w, h);

    ctx.restore();
  };

  // Instant clean winter fallback while the local Uludağ photo decodes (typically <10ms)
  const fallbackSky = ctx.createLinearGradient(0, 0, 0, h);
  fallbackSky.addColorStop(0, '#5A8FD0');
  fallbackSky.addColorStop(0.42, '#C8DEF4');
  fallbackSky.addColorStop(0.55, '#F3F7FD');
  fallbackSky.addColorStop(1, '#DCE8F6');
  ctx.fillStyle = fallbackSky;
  ctx.fillRect(0, 0, w, h);
  drawFeatherMask();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;

  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.clearRect(0, 0, w, h);
      // Crop the iconic upper sky + full sweeping Uludağ snow mountain massif + forest hillsides (top 54% of photo)
      // so the real 3D hotels, yellow lift station & playable 3D ski slope sit cleanly in front with true 3D depth!
      const srcH = Math.round(img.naturalHeight * 0.54);
      ctx.drawImage(img, 0, 0, img.naturalWidth, srcH, 0, 0, w, h);

      // Gently harmonize the lower 16% into clean snow-white so hotel rooftops sit cleanly against snowy foothills
      const snowBlend = ctx.createLinearGradient(0, h * 0.82, 0, h);
      snowBlend.addColorStop(0, 'rgba(232, 240, 250, 0)');
      snowBlend.addColorStop(1, 'rgba(232, 240, 250, 0.85)');
      ctx.fillStyle = snowBlend;
      ctx.fillRect(0, h * 0.82, w, h * 0.18);

      drawFeatherMask();
      tex.needsUpdate = true;
    };
    img.src = photoUrl;
  }

  return tex;
}

/**
 * Helper to splash vivid neon paintball hits + gravity drips onto a 2D canvas texture.
 */
function paintNeonSplatters(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  seedOffset = 0
): void {
  const neonColors = ['#00F0FF', '#FF2A85', '#B8FF00', '#FF6B00', '#38BDF8', '#E879F9'];
  let s = 4817 + seedOffset * 913;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    const cx = (0.1 + rnd() * 0.8) * w;
    const cy = (0.14 + rnd() * 0.72) * h;
    const r = (0.028 + rnd() * 0.048) * Math.min(w, h);
    const col = neonColors[Math.floor(rnd() * neonColors.length)];

    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Radial impact spikes & satellite droplets
    const lobes = 7 + Math.floor(rnd() * 6);
    for (let k = 0; k < lobes; k++) {
      const ang = (k / lobes) * Math.PI * 2 + rnd() * 0.5;
      const dist = r * (0.75 + rnd() * 1.1);
      const lr = r * (0.14 + rnd() * 0.34);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, lr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Frozen paint drip running downward
    const dripLen = r * (1.2 + rnd() * 2.2);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.28, cy + r * 0.4);
    ctx.lineTo(cx + r * 0.28, cy + r * 0.4);
    ctx.lineTo(cx + r * 0.09, cy + dripLen);
    ctx.arc(cx, cy + dripLen, r * 0.14, 0, Math.PI * 2);
    ctx.fill();

    // Glossy specular highlight dot on wet frozen paint
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx - r * 0.25, cy - r * 0.25, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Sparkling Alpine Snow Cap PBR Texture Set (diffuse map + wind-drift bumpMap + crystal-glint roughnessMap).
 */
export function createSnowSparklePBRMaps(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;

  // 1. Snow albedo with soft wind-sculpted blue-white sastrugi drifts
  const mapC = document.createElement('canvas');
  mapC.width = size;
  mapC.height = size;
  const mCtx = mapC.getContext('2d')!;
  mCtx.fillStyle = '#F2F7FD';
  mCtx.fillRect(0, 0, size, size);

  let s = 1337;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 65; i++) {
    const y = rnd() * size;
    const h = 10 + rnd() * 34;
    const grad = mCtx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, 'rgba(205, 224, 245, 0)');
    grad.addColorStop(0.5, `rgba(196, 218, 242, ${0.14 + rnd() * 0.16})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    mCtx.fillStyle = grad;
    mCtx.fillRect(0, y, size, h);
  }
  for (let i = 0; i < 900; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    mCtx.fillStyle = rnd() > 0.35 ? 'rgba(255,255,255,0.92)' : 'rgba(186,214,242,0.45)';
    mCtx.fillRect(x, y, 1.5, 1.5);
  }

  // 2. Wind-ripple snow bumpMap
  const bumpC = document.createElement('canvas');
  bumpC.width = size;
  bumpC.height = size;
  const bCtx = bumpC.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 80; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const rx = 28 + rnd() * 90;
    const ry = 8 + rnd() * 24;
    const v = Math.floor(110 + rnd() * 55);
    const g = bCtx.createRadialGradient(x, y, 1, x, y, rx);
    g.addColorStop(0, `rgba(${v},${v},${v},0.45)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.save();
    bCtx.translate(x, y);
    bCtx.scale(1, ry / rx);
    bCtx.fillStyle = g;
    bCtx.beginPath();
    bCtx.arc(0, 0, rx, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.restore();
  }
  for (let i = 0; i < 3200; i++) {
    const v = 100 + Math.floor(rnd() * 65);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(rnd() * size, rnd() * size, 2, 2);
  }

  // 3. RoughnessMap: matte packed snow (~0.83) speckled with crisp low-roughness ice-crystal glints (~0.14)
  const roughC = document.createElement('canvas');
  roughC.width = size;
  roughC.height = size;
  const rCtx = roughC.getContext('2d')!;
  rCtx.fillStyle = 'rgb(212,212,212)';
  rCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 48; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const rad = 18 + rnd() * 52;
    const g = rCtx.createRadialGradient(x, y, 1, x, y, rad);
    g.addColorStop(0, 'rgba(125,125,125,0.45)');
    g.addColorStop(1, 'rgba(212,212,212,0)');
    rCtx.fillStyle = g;
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();
  }
  for (let i = 0; i < 1600; i++) {
    const v = 24 + Math.floor(rnd() * 38);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(rnd() * size, rnd() * size, 2, 2);
  }

  const map = finalizeTexture(mapC, anisotropy, 2, 2, true);
  const bumpMap = finalizeTexture(bumpC, anisotropy, 2, 2, true);
  bumpMap.colorSpace = THREE.NoColorSpace;
  const roughnessMap = finalizeTexture(roughC, anisotropy, 2, 2, true);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  return { map, bumpMap, roughnessMap };
}

/**
 * Wet / Frozen Icy Frost PBR Side Maps (bumpMap + roughnessMap) for winter cover vertical surfaces.
 * Mixes matte hoarfrost crust with glossy wet-ice freeze-thaw glaze streaks.
 */
export function createIcyFrostSideMaps(anisotropy: number): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  let s = 9021;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const bumpC = document.createElement('canvas');
  bumpC.width = size;
  bumpC.height = size;
  const bCtx = bumpC.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const roughC = document.createElement('canvas');
  roughC.width = size;
  roughC.height = size;
  const rCtx = roughC.getContext('2d')!;
  rCtx.fillStyle = 'rgb(208,208,208)';
  rCtx.fillRect(0, 0, size, size);

  // Glossy wet-ice melt streaks running down from top snow cap
  for (let i = 0; i < 75; i++) {
    const x = rnd() * size;
    const w = 4 + rnd() * 18;
    const len = 90 + rnd() * 340;
    const rGrad = rCtx.createLinearGradient(0, 0, 0, len);
    rGrad.addColorStop(0, 'rgba(32,32,32,0.88)');
    rGrad.addColorStop(0.55, 'rgba(68,68,68,0.62)');
    rGrad.addColorStop(1, 'rgba(208,208,208,0)');
    rCtx.fillStyle = rGrad;
    rCtx.fillRect(x, 0, w, len);

    const bGrad = bCtx.createLinearGradient(0, 0, 0, len);
    bGrad.addColorStop(0, 'rgba(200,200,200,0.55)');
    bGrad.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(x, 0, w * 0.75, len);
  }

  // Hoarfrost & pitted ice roughness patches
  for (let i = 0; i < 65; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const rad = 16 + rnd() * 44;
    const glossy = rnd() > 0.48;
    const rv = glossy ? 48 : 235;
    const g = rCtx.createRadialGradient(x, y, 2, x, y, rad);
    g.addColorStop(0, `rgba(${rv},${rv},${rv},0.65)`);
    g.addColorStop(1, 'rgba(180,180,180,0)');
    rCtx.fillStyle = g;
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  for (let i = 0; i < 2800; i++) {
    const v = 90 + Math.floor(rnd() * 90);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(rnd() * size, rnd() * size, 2, 2);
  }

  const bumpMap = finalizeTexture(bumpC, anisotropy, 1, 1, true);
  bumpMap.colorSpace = THREE.NoColorSpace;
  const roughnessMap = finalizeTexture(roughC, anisotropy, 1, 1, true);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  return { bumpMap, roughnessMap };
}

/**
 * Alpine Ski-Resort Orange-and-Black Safety Netting Texture (diamond mesh + black reinforced border straps).
 */
export function createSkiSafetyNetTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // High-visibility alpine safety orange diamond weave
  ctx.strokeStyle = '#FF5500';
  ctx.lineWidth = 7;
  const step = 32;
  for (let i = -size; i <= size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, size);
    ctx.lineTo(i + size, 0);
    ctx.stroke();
  }

  // Secondary interwoven dark charcoal reinforcement cords
  ctx.strokeStyle = '#181C22';
  ctx.lineWidth = 4;
  for (let i = -size + step * 0.5; i <= size * 2; i += step * 2) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, size);
    ctx.lineTo(i + size, 0);
    ctx.stroke();
  }

  // Heavy matte-black ski-resort safety top/mid/bottom webbing bands
  ctx.fillStyle = '#171A20';
  ctx.fillRect(0, 0, size, 32);
  ctx.fillRect(0, size - 32, size, 32);
  ctx.fillRect(0, size * 0.47, size, 22);

  // Orange hazard stripe down center of webbing
  ctx.fillStyle = '#FF6A00';
  ctx.fillRect(0, 10, size, 10);
  ctx.fillRect(0, size - 20, size, 10);

  // Metal grommet rings along top & bottom border
  for (let gx = 32; gx < size; gx += 64) {
    for (const gy of [16, size - 16]) {
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(gx, gy, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  paintNeonSplatters(ctx, size, size, 4, 21);

  return finalizeTexture(canvas, anisotropy, 2, 1, true);
}

/**
 * Heavy Orange/Yellow & Black Warning-Striped Snowplow / Ski-Slope Hazard Barrier Texture
 * complete with frost crust, metallic scratches & vibrant neon paintball splatters.
 */
export function createSnowplowHazardBarrierTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 0, w, h);

  const stripeW = 42;
  for (let x = -h; x < w + h; x += stripeW * 2) {
    ctx.fillStyle = '#181C22';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + stripeW, 0);
    ctx.lineTo(x + stripeW - h * 0.72, h);
    ctx.lineTo(x - h * 0.72, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FF5E00';
    ctx.beginPath();
    ctx.moveTo(x + stripeW, 0);
    ctx.lineTo(x + stripeW + 14, 0);
    ctx.lineTo(x + stripeW + 14 - h * 0.72, h);
    ctx.lineTo(x + stripeW - h * 0.72, h);
    ctx.closePath();
    ctx.fill();
  }

  // Heavy top & bottom dark iron rail flanges with rivet bolts
  ctx.fillStyle = '#252B33';
  ctx.fillRect(0, 0, w, 24);
  ctx.fillRect(0, h - 26, w, 26);
  for (let rx = 24; rx < w; rx += 48) {
    ctx.fillStyle = '#64748B';
    ctx.beginPath();
    ctx.arc(rx, 12, 4, 0, Math.PI * 2);
    ctx.arc(rx, h - 13, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Winter salt & frost crust along top & bottom rims
  const topFrost = ctx.createLinearGradient(0, 0, 0, 58);
  topFrost.addColorStop(0, 'rgba(235, 246, 255, 0.72)');
  topFrost.addColorStop(1, 'rgba(235, 246, 255, 0)');
  ctx.fillStyle = topFrost;
  ctx.fillRect(0, 0, w, 58);

  const botFrost = ctx.createLinearGradient(0, h - 70, 0, h);
  botFrost.addColorStop(0, 'rgba(220, 236, 252, 0)');
  botFrost.addColorStop(1, 'rgba(225, 240, 255, 0.78)');
  ctx.fillStyle = botFrost;
  ctx.fillRect(0, h - 70, w, 70);

  paintNeonSplatters(ctx, w, h, 7, 44);

  return finalizeTexture(canvas, anisotropy, 1, 1, false);
}

/**
 * Weathered Alpine Wooden Ski-Resort Equipment Crate Texture with frost rim, stenciled markings & neon paint splatters.
 */
export function createSkiCrateTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8C6B4A';
  ctx.fillRect(0, 0, size, size);

  let s = 3311;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const planks = 6;
  const ph = size / planks;
  for (let i = 0; i < planks; i++) {
    const shade = Math.floor((rnd() - 0.5) * 24);
    ctx.fillStyle = `rgb(${138 + shade}, ${105 + shade}, ${72 + shade})`;
    ctx.fillRect(0, i * ph + 2, size, ph - 4);
    ctx.strokeStyle = 'rgba(42, 28, 16, 0.22)';
    ctx.lineWidth = 1.5;
    for (let g = 0; g < 9; g++) {
      const gy = i * ph + 5 + rnd() * (ph - 10);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(size, gy + (rnd() - 0.5) * 5);
      ctx.stroke();
    }
    ctx.fillStyle = '#3B2818';
    ctx.fillRect(0, i * ph, size, 4);
  }

  ctx.fillStyle = '#EA580C';
  ctx.fillRect(18, 18, 84, 18);
  ctx.fillRect(size - 102, size - 36, 84, 18);
  ctx.fillStyle = 'rgba(24, 28, 34, 0.82)';
  ctx.font = '800 44px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ULUDAĞ · SKI', size * 0.5, size * 0.46);
  ctx.font = '700 24px monospace';
  ctx.fillText('PİST EKİPMAN · #04', size * 0.5, size * 0.58);

  const frostTop = ctx.createLinearGradient(0, 0, 0, 56);
  frostTop.addColorStop(0, 'rgba(232, 244, 255, 0.65)');
  frostTop.addColorStop(1, 'rgba(232, 244, 255, 0)');
  ctx.fillStyle = frostTop;
  ctx.fillRect(0, 0, size, 56);

  paintNeonSplatters(ctx, size, size, 6, 77);

  return finalizeTexture(canvas, anisotropy, 1, 1, false);
}

/**
 * Frosted Snow-Dusted Mountain Fuel Barrel Texture with hazard band, ice drips & vibrant neon paintball splatters.
 */
export function createFrostedFuelDrumTexture(
  anisotropy: number,
  variant: 'red' | 'yellow' | 'blue'
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const baseHex =
    variant === 'red' ? '#B93326' : variant === 'yellow' ? '#D99116' : '#2C5982';
  const bandHex =
    variant === 'red' ? '#FACC15' : variant === 'yellow' ? '#1E242B' : '#F97316';

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  let s = variant === 'red' ? 701 : variant === 'yellow' ? 1409 : 2113;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle =
      rnd() > 0.5 ? 'rgba(20, 26, 34, 0.14)' : 'rgba(220, 236, 252, 0.12)';
    ctx.fillRect(rnd() * size, rnd() * size, 2 + rnd() * 6, 30 + rnd() * 140);
  }

  ctx.fillStyle = bandHex;
  ctx.fillRect(0, size * 0.42, size, size * 0.16);
  ctx.fillStyle = '#181C22';
  ctx.fillRect(0, size * 0.42, size, 5);
  ctx.fillRect(0, size * 0.58 - 5, size, 5);

  const topIce = ctx.createLinearGradient(0, 0, 0, 128);
  topIce.addColorStop(0, 'rgba(240, 248, 255, 0.92)');
  topIce.addColorStop(0.45, 'rgba(214, 234, 252, 0.48)');
  topIce.addColorStop(1, 'rgba(214, 234, 252, 0)');
  ctx.fillStyle = topIce;
  ctx.fillRect(0, 0, size, 128);

  for (let d = 0; d < 28; d++) {
    const dx = rnd() * size;
    const dl = 45 + rnd() * 145;
    const dw = 5 + rnd() * 12;
    ctx.fillStyle = 'rgba(226, 242, 255, 0.62)';
    ctx.beginPath();
    ctx.moveTo(dx - dw * 0.5, 0);
    ctx.lineTo(dx + dw * 0.5, 0);
    ctx.lineTo(dx, dl);
    ctx.closePath();
    ctx.fill();
  }

  const botIce = ctx.createLinearGradient(0, size - 90, 0, size);
  botIce.addColorStop(0, 'rgba(232, 244, 255, 0)');
  botIce.addColorStop(1, 'rgba(236, 246, 255, 0.85)');
  ctx.fillStyle = botIce;
  ctx.fillRect(0, size - 90, size, 90);

  paintNeonSplatters(ctx, size, size, 6, variant === 'red' ? 11 : variant === 'yellow' ? 33 : 55);

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

/**
 * Soft Feathered Contact AO Shadow Texture (cool alpine blue-gray on snow, dark earth on woodland).
 */
export function createSoftContactShadowTexture(isSnow: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const g = ctx.createRadialGradient(cx, cy, size * 0.1, cx, cy, size * 0.5);
  if (isSnow) {
    // Rich alpine blue-slate crevice ambient occlusion under winter covers
    g.addColorStop(0.0, 'rgba(24, 48, 86, 0.72)');
    g.addColorStop(0.42, 'rgba(42, 72, 118, 0.46)');
    g.addColorStop(0.76, 'rgba(72, 104, 150, 0.18)');
    g.addColorStop(1.0, 'rgba(98, 128, 170, 0.0)');
  } else {
    g.addColorStop(0.0, 'rgba(8, 12, 6, 0.58)');
    g.addColorStop(0.52, 'rgba(11, 15, 8, 0.3)');
    g.addColorStop(1.0, 'rgba(11, 15, 8, 0.0)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Seamless 2048x1024 (2:1) 360° Equirectangular Panorama CanvasTexture for Akdamar Island & Lake Van:
 * - Aligns the Lake Van shoreline / far mountain base strictly to the vertical equator (cy = 512px -> world y = 0).
 * - Smoothly blends the uploaded Akdamar & Lake Van photograph's snowy peaks, spring clouds, and turquoise water
 *   into the spring azure zenith sky above and deep Lake Van turquoise water below (seamless 360° mirrored tiling).
 * - Configured with THREE.EquirectangularReflectionMapping for both scene.background and PMREM scene.environment.
 */
export function createAkdamarEquirectangularPanorama(
  photoUrl: string,
  onLoaded?: (tex: THREE.CanvasTexture) => void
): THREE.CanvasTexture {
  const w = 2048;
  const h = 1024;
  const horizonY = h * 0.5; // Exact equator -> world y = 0 horizon
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(65065);

  const paintSkyAndLakeBase = () => {
    // Upper hemisphere: vibrant Anatolian spring sky zenith -> luminous horizon
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0.0, '#2269b6');
    skyGrad.addColorStop(0.32, '#4a94dc');
    skyGrad.addColorStop(0.72, '#96c9ef');
    skyGrad.addColorStop(1.0, '#cfe5f6');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, horizonY + 2);

    // Lower hemisphere: authentic Lake Van turquoise-cobalt water descending to nadir
    const lakeGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    lakeGrad.addColorStop(0.0, '#62b3ce');
    lakeGrad.addColorStop(0.1, '#2b88ae');
    lakeGrad.addColorStop(0.35, '#19668e');
    lakeGrad.addColorStop(0.7, '#0f476b');
    lakeGrad.addColorStop(1.0, '#092d47');
    ctx.fillStyle = lakeGrad;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Warm spring sun glow upper-right in equirectangular sky (matching directional sunPos [22, 36, 24])
    const sunX = w * 0.36;
    const sunY = h * 0.24;
    const sunHalo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 340);
    sunHalo.addColorStop(0.0, 'rgba(255, 252, 236, 0.92)');
    sunHalo.addColorStop(0.14, 'rgba(255, 246, 218, 0.45)');
    sunHalo.addColorStop(0.5, 'rgba(255, 240, 206, 0.14)');
    sunHalo.addColorStop(1.0, 'rgba(255, 240, 206, 0.0)');
    ctx.fillStyle = sunHalo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 340, 0, Math.PI * 2);
    ctx.fill();

    // Soft distant spring cumulus wisps in upper sky (wrapped seamlessly across x=0/w)
    for (let i = 0; i < 38; i++) {
      const cx = rand() * w;
      const cy = h * (0.12 + rand() * 0.22);
      const rx = 55 + rand() * 145;
      const ry = 14 + rand() * 30;
      const alpha = 0.16 + rand() * 0.24;
      for (const ox of [-w, 0, w]) {
        const cg = ctx.createRadialGradient(cx + ox, cy, 4, cx + ox, cy, rx);
        cg.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(2)})`);
        cg.addColorStop(0.65, `rgba(240, 248, 255, ${(alpha * 0.45).toFixed(2)})`);
        cg.addColorStop(1, 'rgba(240, 248, 255, 0)');
        ctx.fillStyle = cg;
        ctx.save();
        ctx.translate(cx + ox, cy);
        ctx.scale(1, ry / rx);
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Subtle sunlit shimmer streaks across the Lake Van lower hemisphere
    for (let i = 0; i < 120; i++) {
      const lx = rand() * w;
      const ly = horizonY + 12 + rand() * (h * 0.42);
      const lw = 28 + rand() * 110;
      const lh = 2 + rand() * 4;
      ctx.fillStyle =
        rand() > 0.45 ? 'rgba(146, 220, 242, 0.14)' : 'rgba(12, 62, 96, 0.16)';
      for (const ox of [-w, 0, w]) {
        ctx.beginPath();
        ctx.ellipse(lx + ox, ly, lw * 0.5, lh * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  // Immediate fallback mountain silhouette before photo loads so frame 1 is seamless & bright
  paintSkyAndLakeBase();
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 4);
  for (let x = 0; x <= w; x += 16) {
    const t = (x / w) * Math.PI * 2;
    const ridge =
      Math.sin(t * 2 + 0.6) * 48 +
      Math.cos(t * 5 - 0.3) * 28 +
      Math.sin(t * 9 + 1.2) * 14 +
      68;
    ctx.lineTo(x, horizonY - Math.max(12, ridge));
  }
  ctx.lineTo(w, horizonY + 4);
  ctx.closePath();
  const fallbackMtn = ctx.createLinearGradient(0, horizonY - 140, 0, horizonY);
  fallbackMtn.addColorStop(0, '#f3f8fc');
  fallbackMtn.addColorStop(0.55, '#b8cde0');
  fallbackMtn.addColorStop(1, '#798da3');
  ctx.fillStyle = fallbackMtn;
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;

  // Asynchronously blend the authentic uploaded Akdamar & Lake Van photo's sky, snow-capped mountains,
  // and turquoise Lake Van water band seamlessly into the 360° equirectangular panorama aligned to y = 0!
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (iw <= 0 || ih <= 0) return;

    paintSkyAndLakeBase();

    // Extract the authentic photo's complete scenic upper panorama (0..51.5%):
    // crisp spring sky, monumental snow-capped Artos Dağı, Akdamar Church, blooming almond ridge & Lake Van shoreline!
    const srcTop = 0;
    const srcH = Math.round(ih * 0.515);
    const tileW = w * 0.5; // 1024px per mirrored half -> seamless 360° wrap
    const bandH = 448;
    // Lake Van far shoreline sits around 36.5% of image height -> 36.5 / 51.5 = 70.9% down bandH.
    // Aligning that exact line to horizonY (512px -> world y = 0) locks mountains above horizon and lake below!
    const bandTop = Math.round(horizonY - bandH * 0.709);

    // Prepare feathered tile on offscreen canvas so top melts into zenith sky & bottom melts into Lake Van water
    const tileCanvas = document.createElement('canvas');
    tileCanvas.width = tileW;
    tileCanvas.height = bandH;
    const tCtx = tileCanvas.getContext('2d')!;
    tCtx.imageSmoothingEnabled = true;
    tCtx.imageSmoothingQuality = 'high';
    tCtx.drawImage(img, 0, srcTop, iw, srcH, 0, 0, tileW, bandH);

    // Gentle vertical alpha feather only at extreme top 15% & bottom 14% so Church & Artos Dağı stay 100% crisp!
    tCtx.globalCompositeOperation = 'destination-in';
    const vMask = tCtx.createLinearGradient(0, 0, 0, bandH);
    vMask.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
    vMask.addColorStop(0.15, 'rgba(0, 0, 0, 0.96)');
    vMask.addColorStop(0.55, 'rgba(0, 0, 0, 1)');
    vMask.addColorStop(0.86, 'rgba(0, 0, 0, 0.95)');
    vMask.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    tCtx.fillStyle = vMask;
    tCtx.fillRect(0, 0, tileW, bandH);
    tCtx.globalCompositeOperation = 'source-over';

    // Draw tile 1 (0..1024 normal -> faces -Z & +X seamlessly) and tile 2 (1024..2048 mirrored -> seamless 360° wrap)
    ctx.drawImage(tileCanvas, 0, bandTop);
    ctx.save();
    ctx.translate(w, bandTop);
    ctx.scale(-1, 1);
    ctx.drawImage(tileCanvas, 0, 0);
    ctx.restore();

    // Very subtle atmospheric horizon haze right along y = 512 (world y = 0) to blend 3D Lake Van seamlessly
    const mistGrad = ctx.createLinearGradient(0, horizonY - 26, 0, horizonY + 38);
    mistGrad.addColorStop(0.0, 'rgba(202, 228, 246, 0)');
    mistGrad.addColorStop(0.5, 'rgba(202, 228, 246, 0.15)');
    mistGrad.addColorStop(0.7, 'rgba(130, 198, 222, 0.12)');
    mistGrad.addColorStop(1.0, 'rgba(42, 134, 174, 0)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, horizonY - 26, w, 64);

    tex.needsUpdate = true;
    onLoaded?.(tex);
  };
  img.src = photoUrl;

  return tex;
}




