import {
  ARENAS,
  BASE_HOPPER_SIZE,
  PAINT_SKINS,
  WEAPONS,
  getUpgradedHopper,
} from './arenas';
import { paintballAudio } from './audio';
import {
  GameState,
  HudSnapshot,
  KillFeedItem,
  MatchSummary,
  PlayerProfile,
  TeamId,
  VisorPaintDrip,
} from './types';

export const AKDAMAR_PHOTO_URL =
  '/assets/aistudio/Gemini_Generated_Image_gyiqifgyiqifgyiq_697d3f39.jpeg';
export const AKDAMAR_FIGHTERS_URL =
  '/assets/aistudio/Gemini_Generated_Image_u5kehku5kehku5ke_4793cca5.jpeg';

// Strict 2D Horizontal Stage Zone Rules for AI BOTS (relative to stage/canvas width):
// Blue Bots strictly [10%..35%], Red Bots strictly [65%..92%], Center [35%..65%] strictly forbidden for bots!
const BLUE_ZONE_MIN_U = 0.10;
const BLUE_ZONE_MAX_U = 0.35;
const RED_ZONE_MIN_U = 0.65;
const RED_ZONE_MAX_U = 0.92;
const CENTER_BAN_MIN_U = 0.35;
const CENTER_BAN_MAX_U = 0.65;

// Screen-edge perspective scale curve (no movement lock — only visual scaling by Y depth!)
function computePerspectiveScale(footV: number): number {
  const t = Math.max(0, Math.min(1, (footV - 0.35) / (0.98 - 0.35)));
  return 0.55 + t * 0.48;
}

// Strictly bounded performance caps for locked 60 FPS on mobile, tablet & desktop
const MAX_SPLATTERS = 30;
const MAX_DYNAMIC_PARTICLES = 32;
const MAX_SMOKE_WISPS = 6;
const MAX_PETALS = 5;
const MAX_FIGHTER_STAINS = 4;

type Pt = [number, number]; // normalized [u, v] in 0..1

interface PhotoFighterSpec {
  id: 'L1' | 'L2' | 'R1' | 'R2';
  name: string;
  team: TeamId;
  facing: 1 | -1; // 1 = Blue faces right scaleX(1), -1 = Red faces left scaleX(-1)
  outerPoly: Pt[];
  innerPoly: Pt[];
  holePolys?: Pt[][];
  bbox: [number, number, number, number];
  footPivot: Pt;
  waistPivot: Pt;
  shoulderPivot: Pt;
  muzzleTip: Pt;
  waistY: number;
  weaponPoly: Pt[];
  spawnU: number; // Cover anchor X as fraction of canvas width
  peekU: number; // Tactical peek X as fraction of canvas width (strictly within own zone)
  zoneMinU: number; // Strictly clamped min X fraction of canvas width
  zoneMaxU: number; // Strictly clamped max X fraction of canvas width
  footTargetV: number; // Perspective-calibrated ground Y fraction (higher = further back toward church)
  renderScale: number; // Perspective scale (0.65-0.68 for distant back-row, ~1.0 for foreground)
  crouchDropFrac: number; // normalized fraction of stageH (scaled by renderScale)
  coverOccluderId: string | null;
  inpaintMode: 'l1' | 'l2' | 'r1' | 'r2';
  extendBottomFrac?: number;
}

interface PhotoOccluderSpec {
  id: string;
  surface: 'bunker' | 'crate' | 'barrel' | 'log';
  poly: Pt[];
  hitBox: [number, number, number, number];
  layer: 'mid' | 'front';
  sortV: number; // Ground baseline Y fraction for dynamic 2.5D back-to-front depth sorting
}

interface CroppedOccluder {
  spec: PhotoOccluderSpec;
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
}

interface StageSplatter {
  x: number;
  y: number;
  r: number;
  color: string;
  highlight: string;
  age: number;
  maxAge: number;
  rot: number;
  dripLen: number;
  dots: Array<[number, number, number]>;
}

interface FighterRuntime {
  spec: PhotoFighterSpec;
  legsCanvas: HTMLCanvasElement;
  torsoCanvas: HTMLCanvasElement;
  weaponCanvas: HTMLCanvasElement;
  footLocalX: number;
  footLocalY: number;
  waistLocalX: number;
  waistLocalY: number;
  shoulderLocalX: number;
  shoulderLocalY: number;
  originX: number;
  originY: number;
  x: number; // Direct stage pixel X position
  y: number; // Direct stage pixel Y position
  dx: number;
  footV: number;
  vx: number;
  vy: number;
  facingDir: 1 | -1;
  crouchAmt: number;
  crouching: boolean;
  aimAngle: number;
  targetAimAngle: number;
  recoil: number;
  muzzleFlash: number;
  hitFlash: number;
  flinch: number;
  walkPhase: number;
  breathPhase: number;
  dashTimer: number;
  dashCooldown: number;
  dashDir: number;
  dashDirY: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  spawnProtect: number;
  ammo: number;
  maxAmmo: number;
  reloadTimer: number;
  reloadDuration: number;
  fireCooldown: number;
  stains: Array<{
    lx: number;
    ly: number;
    r: number;
    color: string;
    highlight: string;
  }>;
  aiState: 'peek' | 'cover' | 'strafe' | 'reload';
  aiTimer: number;
  aiTargetDx: number;
  aiBurst: number;
  aiShotDelay: number;
}

interface StageProjectile {
  ownerId: string;
  team: TeamId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  prevX: number;
  prevY: number;
  radius: number;
  damage: number;
  color: string;
  highlight: string;
  life: number;
}

interface StageParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'drop' | 'mist' | 'smoke' | 'petal';
}

interface StageCallout {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

// ============================================================================
// EXACT LANDMARK CALIBRATION FOR Gemini_Generated_Image_u5kehku5kehku5ke_4793cca5.jpeg
// ============================================================================
const FIGHTER_SPECS: PhotoFighterSpec[] = [
  {
    id: 'L1',
    name: 'Selin (Arka Siper)',
    team: 'blue',
    facing: 1,
    bbox: [0.06, 0.514, 0.202, 0.96],
    footPivot: [0.114, 0.935],
    waistPivot: [0.104, 0.728],
    shoulderPivot: [0.114, 0.625],
    muzzleTip: [0.197, 0.616],
    waistY: 0.735,
    spawnU: 0.19,
    peekU: 0.212,
    zoneMinU: 0.15,
    zoneMaxU: 0.225,
    footTargetV: 0.735,
    renderScale: 0.66,
    crouchDropFrac: 0.22,
    coverOccluderId: 'leftBackInflatable',
    inpaintMode: 'l1',
    outerPoly: [
      [0.108, 0.516],
      [0.128, 0.524],
      [0.137, 0.556],
      [0.133, 0.586],
      [0.15, 0.596],
      [0.158, 0.57],
      [0.186, 0.574],
      [0.188, 0.606],
      [0.2, 0.611],
      [0.2, 0.627],
      [0.174, 0.633],
      [0.168, 0.654],
      [0.138, 0.664],
      [0.134, 0.73],
      [0.151, 0.794],
      [0.146, 0.875],
      [0.156, 0.912],
      [0.145, 0.927],
      [0.115, 0.922],
      [0.113, 0.954],
      [0.083, 0.955],
      [0.08, 0.915],
      [0.078, 0.84],
      [0.067, 0.758],
      [0.063, 0.665],
      [0.068, 0.592],
      [0.085, 0.535],
    ],
    innerPoly: [
      [0.11, 0.532],
      [0.124, 0.542],
      [0.127, 0.58],
      [0.122, 0.61],
      [0.175, 0.584],
      [0.188, 0.618],
      [0.156, 0.638],
      [0.125, 0.654],
      [0.124, 0.728],
      [0.138, 0.8],
      [0.134, 0.895],
      [0.114, 0.82],
      [0.098, 0.935],
      [0.088, 0.86],
      [0.076, 0.74],
      [0.075, 0.64],
      [0.088, 0.568],
    ],
    holePolys: [
      [
        [0.111, 0.822],
        [0.122, 0.896],
        [0.108, 0.916],
        [0.104, 0.865],
      ],
    ],
    weaponPoly: [
      [0.096, 0.595],
      [0.148, 0.59],
      [0.154, 0.568],
      [0.19, 0.57],
      [0.201, 0.608],
      [0.201, 0.632],
      [0.17, 0.662],
      [0.116, 0.676],
      [0.082, 0.668],
      [0.082, 0.625],
    ],
  },
  {
    id: 'L2',
    name: 'Sen (Ön Siper)',
    team: 'blue',
    facing: 1,
    bbox: [0.196, 0.572, 0.406, 0.974],
    footPivot: [0.278, 0.958],
    waistPivot: [0.274, 0.772],
    shoulderPivot: [0.305, 0.662],
    muzzleTip: [0.403, 0.646],
    waistY: 0.768,
    spawnU: 0.305,
    peekU: 0.325,
    zoneMinU: 0.26,
    zoneMaxU: 0.35,
    footTargetV: 0.935,
    renderScale: 1.0,
    crouchDropFrac: 0.165,
    coverOccluderId: 'bigInflatable',
    inpaintMode: 'l2',
    outerPoly: [
      [0.306, 0.574],
      [0.33, 0.584],
      [0.34, 0.606],
      [0.334, 0.642],
      [0.354, 0.634],
      [0.359, 0.597],
      [0.391, 0.599],
      [0.39, 0.633],
      [0.405, 0.64],
      [0.405, 0.656],
      [0.376, 0.662],
      [0.358, 0.695],
      [0.326, 0.73],
      [0.304, 0.778],
      [0.322, 0.84],
      [0.324, 0.93],
      [0.341, 0.955],
      [0.332, 0.971],
      [0.296, 0.967],
      [0.294, 0.932],
      [0.292, 0.855],
      [0.27, 0.818],
      [0.258, 0.878],
      [0.23, 0.94],
      [0.224, 0.971],
      [0.198, 0.954],
      [0.199, 0.916],
      [0.236, 0.845],
      [0.236, 0.764],
      [0.242, 0.71],
      [0.264, 0.634],
      [0.285, 0.585],
    ],
    innerPoly: [
      [0.309, 0.588],
      [0.33, 0.606],
      [0.325, 0.645],
      [0.374, 0.614],
      [0.392, 0.648],
      [0.35, 0.678],
      [0.312, 0.715],
      [0.294, 0.775],
      [0.312, 0.845],
      [0.312, 0.95],
      [0.298, 0.835],
      [0.27, 0.798],
      [0.248, 0.865],
      [0.212, 0.948],
      [0.248, 0.82],
      [0.254, 0.72],
      [0.278, 0.645],
    ],
    holePolys: [
      [
        [0.273, 0.822],
        [0.295, 0.892],
        [0.293, 0.958],
        [0.231, 0.958],
        [0.256, 0.885],
      ],
    ],
    weaponPoly: [
      [0.294, 0.632],
      [0.354, 0.625],
      [0.358, 0.594],
      [0.394, 0.597],
      [0.406, 0.638],
      [0.406, 0.662],
      [0.362, 0.7],
      [0.318, 0.734],
      [0.292, 0.708],
      [0.286, 0.66],
    ],
  },
  {
    id: 'R1',
    name: 'Volkan (Uzak Siper)',
    team: 'red',
    facing: -1,
    bbox: [0.562, 0.548, 0.714, 0.884],
    footPivot: [0.656, 0.872],
    waistPivot: [0.656, 0.716],
    shoulderPivot: [0.648, 0.62],
    muzzleTip: [0.566, 0.613],
    waistY: 0.718,
    spawnU: 0.715,
    peekU: 0.658,
    zoneMinU: 0.655,
    zoneMaxU: 0.735,
    footTargetV: 0.765,
    renderScale: 0.66,
    crouchDropFrac: 0.175,
    coverOccluderId: 'tallInflatable',
    inpaintMode: 'r1',
    outerPoly: [
      [0.632, 0.549],
      [0.653, 0.562],
      [0.668, 0.602],
      [0.678, 0.655],
      [0.684, 0.718],
      [0.682, 0.788],
      [0.71, 0.822],
      [0.711, 0.868],
      [0.692, 0.874],
      [0.672, 0.84],
      [0.671, 0.88],
      [0.634, 0.881],
      [0.635, 0.855],
      [0.646, 0.84],
      [0.63, 0.784],
      [0.633, 0.715],
      [0.622, 0.664],
      [0.59, 0.645],
      [0.585, 0.625],
      [0.564, 0.62],
      [0.564, 0.605],
      [0.58, 0.6],
      [0.58, 0.57],
      [0.608, 0.57],
      [0.615, 0.595],
      [0.614, 0.566],
    ],
    innerPoly: [
      [0.634, 0.562],
      [0.65, 0.582],
      [0.666, 0.63],
      [0.67, 0.715],
      [0.672, 0.79],
      [0.7, 0.848],
      [0.662, 0.82],
      [0.656, 0.866],
      [0.641, 0.785],
      [0.642, 0.7],
      [0.618, 0.636],
      [0.578, 0.613],
      [0.594, 0.584],
      [0.625, 0.605],
    ],
    holePolys: [
      [
        [0.664, 0.818],
        [0.686, 0.848],
        [0.674, 0.866],
        [0.664, 0.848],
      ],
    ],
    weaponPoly: [
      [0.655, 0.596],
      [0.615, 0.592],
      [0.61, 0.568],
      [0.578, 0.568],
      [0.563, 0.602],
      [0.563, 0.626],
      [0.59, 0.652],
      [0.638, 0.668],
      [0.666, 0.65],
      [0.665, 0.612],
    ],
  },
  {
    id: 'R2',
    name: 'Kartal (Kasa Siperi)',
    team: 'red',
    facing: -1,
    bbox: [0.795, 0.556, 0.985, 0.954],
    footPivot: [0.905, 0.93],
    waistPivot: [0.905, 0.735],
    shoulderPivot: [0.9, 0.635],
    muzzleTip: [0.799, 0.614],
    waistY: 0.738,
    spawnU: 0.875,
    peekU: 0.855,
    zoneMinU: 0.825,
    zoneMaxU: 0.92,
    footTargetV: 0.945,
    renderScale: 0.96,
    crouchDropFrac: 0.195,
    coverOccluderId: 'oliveCrates',
    inpaintMode: 'r2',
    extendBottomFrac: 0.04,
    outerPoly: [
      [0.882, 0.558],
      [0.904, 0.572],
      [0.922, 0.612],
      [0.946, 0.686],
      [0.948, 0.752],
      [0.96, 0.848],
      [0.984, 0.892],
      [0.972, 0.95],
      [0.95, 0.945],
      [0.944, 0.855],
      [0.882, 0.75],
      [0.856, 0.706],
      [0.834, 0.662],
      [0.822, 0.642],
      [0.818, 0.624],
      [0.797, 0.62],
      [0.797, 0.606],
      [0.816, 0.602],
      [0.816, 0.571],
      [0.849, 0.572],
      [0.853, 0.602],
      [0.863, 0.6],
      [0.862, 0.576],
    ],
    innerPoly: [
      [0.882, 0.572],
      [0.902, 0.588],
      [0.926, 0.648],
      [0.938, 0.738],
      [0.892, 0.736],
      [0.866, 0.685],
      [0.836, 0.632],
      [0.81, 0.614],
      [0.832, 0.586],
      [0.866, 0.614],
    ],
    weaponPoly: [
      [0.908, 0.608],
      [0.856, 0.602],
      [0.851, 0.569],
      [0.814, 0.569],
      [0.796, 0.603],
      [0.796, 0.626],
      [0.824, 0.654],
      [0.866, 0.712],
      [0.905, 0.706],
      [0.916, 0.645],
    ],
  },
];

const OCCLUDER_SPECS: PhotoOccluderSpec[] = [
  {
    id: 'leftCover',
    surface: 'log',
    layer: 'front',
    sortV: 0.752,
    hitBox: [0.0, 0.54, 0.128, 0.752],
    poly: [
      [0.0, 0.625],
      [0.036, 0.624],
      [0.048, 0.538],
      [0.06, 0.538],
      [0.056, 0.625],
      [0.112, 0.632],
      [0.118, 0.542],
      [0.13, 0.544],
      [0.122, 0.746],
      [0.036, 0.742],
      [0.0, 0.745],
    ],
  },
  {
    id: 'leftBackInflatable',
    surface: 'bunker',
    layer: 'front',
    sortV: 0.745,
    hitBox: [0.147, 0.514, 0.26, 0.658],
    poly: [
      [0.147, 0.58],
      [0.165, 0.576],
      [0.166, 0.532],
      [0.186, 0.514],
      [0.236, 0.514],
      [0.258, 0.534],
      [0.26, 0.654],
      [0.147, 0.658],
    ],
  },
  {
    id: 'bigInflatable',
    surface: 'bunker',
    layer: 'front',
    sortV: 0.962,
    hitBox: [0.145, 0.662, 0.49, 0.952],
    poly: [
      [0.141, 0.71],
      [0.165, 0.658],
      [0.24, 0.642],
      [0.37, 0.668],
      [0.455, 0.692],
      [0.494, 0.742],
      [0.495, 0.885],
      [0.478, 0.936],
      [0.422, 0.962],
      [0.325, 0.944],
      [0.185, 0.905],
      [0.14, 0.87],
    ],
  },
  {
    id: 'centerPallet',
    surface: 'log',
    layer: 'mid',
    sortV: 0.738,
    hitBox: [0.442, 0.548, 0.534, 0.738],
    poly: [
      [0.44, 0.542],
      [0.502, 0.548],
      [0.502, 0.634],
      [0.532, 0.636],
      [0.534, 0.736],
      [0.496, 0.742],
      [0.442, 0.715],
    ],
  },
  {
    id: 'rightPallet',
    surface: 'log',
    layer: 'mid',
    sortV: 0.788,
    hitBox: [0.558, 0.642, 0.645, 0.785],
    poly: [
      [0.558, 0.64],
      [0.645, 0.642],
      [0.646, 0.786],
      [0.558, 0.788],
    ],
  },
  {
    id: 'tallInflatable',
    surface: 'bunker',
    layer: 'front',
    sortV: 0.804,
    hitBox: [0.67, 0.506, 0.768, 0.798],
    poly: [
      [0.674, 0.538],
      [0.7, 0.505],
      [0.742, 0.505],
      [0.768, 0.542],
      [0.769, 0.778],
      [0.746, 0.804],
      [0.688, 0.802],
      [0.668, 0.772],
    ],
  },
  {
    id: 'rightBackInflatable',
    surface: 'bunker',
    layer: 'front',
    sortV: 0.736,
    hitBox: [0.765, 0.598, 0.848, 0.736],
    poly: [
      [0.765, 0.604],
      [0.834, 0.598],
      [0.848, 0.618],
      [0.844, 0.696],
      [0.794, 0.708],
      [0.792, 0.736],
      [0.765, 0.736],
    ],
  },
  {
    id: 'oliveCrates',
    surface: 'crate',
    layer: 'front',
    sortV: 0.988,
    hitBox: [0.774, 0.738, 0.952, 0.988],
    poly: [
      [0.772, 0.744],
      [0.808, 0.734],
      [0.95, 0.752],
      [0.953, 0.822],
      [0.945, 0.842],
      [0.948, 0.985],
      [0.776, 0.966],
      [0.771, 0.828],
    ],
  },
];

// ============================================================================
// GEOMETRY & FAST MATH HELPERS
// ============================================================================
function pointInPoly(px: number, py: number, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToPolyEdgesPx(px: number, py: number, polyPx: Pt[]): number {
  let minD2 = Infinity;
  for (let i = 0, j = polyPx.length - 1; i < polyPx.length; j = i++) {
    const ax = polyPx[j][0];
    const ay = polyPx[j][1];
    const bx = polyPx[i][0];
    const by = polyPx[i][1];
    const abx = bx - ax;
    const aby = by - ay;
    const len2 = abx * abx + aby * aby + 1e-6;
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / len2));
    const cx = ax + abx * t;
    const cy = ay + aby * t;
    const dx = px - cx;
    const dy = py - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

function tracePolyPath(ctx: CanvasRenderingContext2D, poly: Pt[], w: number, h: number): void {
  ctx.beginPath();
  for (let i = 0; i < poly.length; i++) {
    const x = poly[i][0] * w;
    const y = poly[i][1] * h;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function damp(a: number, b: number, lambda: number, dt: number): number {
  return lerp(a, b, 1 - Math.exp(-lambda * dt));
}

// ============================================================================
// AKDAMAR LIVE PHOTO-STAGE ENGINE (60 FPS MOBILE-OPTIMIZED, ZERO BLUR/SHADOWBLUR!)
// ============================================================================
export class AkdamarPhotoStage {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  // Device-tuned working buffer matching exact 2752x1536 aspect ratio (1.79167)
  private readonly isTouchOrCompact: boolean;
  private readonly stageW: number;
  private readonly stageH: number;

  private profile: PlayerProfile;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onMatchComplete: (summary: MatchSummary) => void;

  private rafId: number | null = null;
  private lastTime = 0;
  private elapsed = 0;
  private hudThrottle = 0;
  private destroyed = false;

  // Stage layer canvases (zero shadowBlur, zero ctx.filter, tightly cropped occluders!)
  private ready = false;
  private rawImg: HTMLImageElement | null = null;
  private bgCanvas: HTMLCanvasElement;
  private occluders: Map<string, CroppedOccluder> = new Map();

  // Game State
  private gameState: GameState = 'TITLE_MENU';
  private fighters: FighterRuntime[] = [];
  private activeBlueId: 'L1' | 'L2' = 'L2';
  private projectiles: StageProjectile[] = [];
  private splatters: StageSplatter[] = []; // Strictly capped at MAX_SPLATTERS (30) with smooth fade-out!
  private particles: StageParticle[] = []; // Strictly capped for silky 60 FPS!
  private callouts: StageCallout[] = [];
  private killFeed: KillFeedItem[] = [];
  private nextFeedId = 1;

  // Scores & Match Metrics
  private blueScore = 0;
  private redScore = 0;
  private targetScore = ARENAS.akdamar_van.targetScore;
  private matchClockSec = ARENAS.akdamar_van.matchDurationSec;
  private playerEliminations = 0;
  private playerHits = 0;
  private shotsFired = 0;
  private sessionGoldEarned = 0;
  private matchSummary: MatchSummary | null = null;
  private bannerText: string | null = null;
  private bannerSubtext: string | null = null;
  private bannerTimer = 0;

  // Feedback & Visor Effects
  private hitMarkerTimer = 0;
  private hitMarkerElim = false;
  private damageFlash = 0;
  private screenShake = 0;
  private hpaPsi = 3000;
  private visorDrips: VisorPaintDrip[] = [];
  private nextDripId = 1;

  // Input State (Mouse + Keyboard + Touch Fire + Tap-Anywhere Aim/Fire + Auto-Aim Nearest Enemy)
  private keys = new Set<string>();
  private mouseStageX: number;
  private mouseStageY: number;
  private manualAimTimer = 0; // > 0 when player manually aimed; <= 0 enables auto-aim on ATEŞ button!
  private mouseDown = false;
  private tapAimFiring = false;
  private queuedTapShot = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchCrouch = false;
  private touchFiring = false;
  private enemyUnderCrosshair = false;

  // Current viewport-to-stage cover transform
  private viewScale = 1;
  private viewOffsetX = 0;
  private viewOffsetY = 0;
  private viewW = 1280;
  private viewH = 720;

  // Lightweight parallax
  private parallaxX = 0;
  private parallaxY = 0;

  constructor(
    container: HTMLElement,
    profile: PlayerProfile,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onMatchComplete: (summary: MatchSummary) => void
  ) {
    this.container = container;
    this.profile = profile;
    this.onHudUpdate = onHudUpdate;
    this.onMatchComplete = onMatchComplete;

    this.isTouchOrCompact =
      typeof window !== 'undefined' &&
      (window.innerWidth <= 1024 || 'ontouchstart' in window || navigator.maxTouchPoints > 0);

    // Crisp 1280x714 on mobile/tablet (ultra-fast 60 FPS), 1600x893 on desktop
    this.stageW = this.isTouchOrCompact ? 1280 : 1600;
    this.stageH = this.isTouchOrCompact ? 714 : 893;
    this.mouseStageX = this.stageW * 0.65;
    this.mouseStageY = this.stageH * 0.64;

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'block h-full w-full touch-none';
    this.canvas.style.cursor = 'crosshair';
    this.container.appendChild(this.canvas);
    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D Canvas context unavailable');
    this.ctx = ctx;

    this.bgCanvas = document.createElement('canvas');
    this.bgCanvas.width = this.stageW;
    this.bgCanvas.height = this.stageH;

    this.seedAmbientParticles();
    this.bindEvents();
    this.handleResize();
    this.loadPhotoAndBuildLayers();

    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  // ============================================================================
  // PUBLIC API (Matches PaintballEngine + Touch Controls cleanly!)
  // ============================================================================
  public setProfile(profile: PlayerProfile): void {
    this.profile = profile;
    const active = this.getActiveHuman();
    if (active) {
      const hopper = getUpgradedHopper(this.profile.upgrades);
      const spec = WEAPONS[this.profile.equippedWeapon] ?? WEAPONS.standard;
      active.maxAmmo = Math.round(hopper * (spec.ammoMult ?? 1));
      active.ammo = Math.min(active.ammo, active.maxAmmo);
    }
  }

  public startMatch(): void {
    paintballAudio.unlock();
    paintballAudio.setAcousticSpace(false);
    paintballAudio.startNatureAmbience();
    paintballAudio.startActionMusic();
    paintballAudio.setActionMusicDucked(false);

    this.gameState = 'PLAYING';
    this.blueScore = 0;
    this.redScore = 0;
    this.matchClockSec = ARENAS.akdamar_van.matchDurationSec;
    this.playerEliminations = 0;
    this.playerHits = 0;
    this.shotsFired = 0;
    this.sessionGoldEarned = 0;
    this.matchSummary = null;
    this.projectiles = [];
    this.splatters = [];
    this.callouts = [];
    this.killFeed = [];
    this.visorDrips = [];
    this.hitMarkerTimer = 0;
    this.damageFlash = 0;
    this.screenShake = 0;
    this.hpaPsi = 3000;
    this.activeBlueId = 'L2';
    this.manualAimTimer = 0;
    this.mouseDown = false;
    this.touchFiring = false;
    this.tapAimFiring = false;
    this.queuedTapShot = false;

    this.resetFighters();
    this.bannerText = 'AKDAMAR ADASI · CANLI SAHA';
    this.bannerSubtext = this.isTouchOrCompact
      ? 'HAREKET: Her Yöne Serbest Yürü · Ekrana Dokun veya ATEŞ: Nişan & Ateş · EĞİL: Siper Al'
      : 'W/A/S/D veya Yön Tuşları: Serbest Hareket · C: Siper Al · Fare: Nişan & Ateş · Tab: Oyuncu Değiştir';
    this.bannerTimer = 3.5;
    this.emitHud();
  }

  public returnToTitle(): void {
    this.gameState = 'TITLE_MENU';
    this.matchSummary = null;
    this.bannerText = null;
    this.bannerSubtext = null;
    this.mouseDown = false;
    this.touchFiring = false;
    this.tapAimFiring = false;
    this.queuedTapShot = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchCrouch = false;
    this.keys.clear();
    paintballAudio.stopNatureAmbience();
    paintballAudio.stopActionMusic();
    this.resetFighters();
    this.emitHud();
  }

  public togglePause(): void {
    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.mouseDown = false;
      this.touchFiring = false;
      this.tapAimFiring = false;
      this.queuedTapShot = false;
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      this.keys.clear();
      paintballAudio.stopNatureAmbience();
      paintballAudio.setActionMusicDucked(true);
      this.emitHud();
    } else if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      paintballAudio.startNatureAmbience();
      paintballAudio.setActionMusicDucked(false);
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  public switchActivePlayer(target?: 'L1' | 'L2'): void {
    if (this.gameState !== 'PLAYING') return;
    const nextId: 'L1' | 'L2' = target ?? (this.activeBlueId === 'L2' ? 'L1' : 'L2');
    const candidate = this.fighters.find((f) => f.spec.id === nextId);
    if (candidate && candidate.alive) {
      this.activeBlueId = nextId;
      const [wx] = this.getWaistWorld(candidate);
      this.callouts.push({
        x: wx,
        y: this.getHeadTopY(candidate) - 18,
        vy: -32,
        text: candidate.spec.id === 'L2' ? 'ÖN SİPER AKTİF' : 'ARKA SİPER AKTİF',
        color: '#38BDF8',
        life: 0.9,
        maxLife: 0.9,
      });
      this.emitHud();
    }
  }

  public setMoveJoystick(dx: number, dy: number): void {
    this.touchMoveX = clamp(dx, -1, 1);
    this.touchMoveY = clamp(dy, -1, 1);
  }

  /**
   * Bottom-right ATEŞ button handler:
   * Fires continuously while pressed; if player hasn't aimed manually recently,
   * auto-locks onto the nearest alive opponent so touch players can fire immediately!
   */
  public setTouchFiring(firing: boolean): void {
    if (firing) {
      paintballAudio.unlock();
      this.queuedTapShot = true;
      // If user hasn't manually aimed in the last 1.4s, immediately snap aim to nearest enemy
      if (this.manualAimTimer <= 0) {
        this.aimAtNearestEnemy(true);
      }
    }
    this.touchFiring = firing;
  }

  /**
   * Fine aim adjustment while dragging thumb on the ATEŞ button.
   */
  public addAimDelta(dxPx: number, dyPx: number): void {
    if (this.gameState !== 'PLAYING') return;
    const scale = 1 / Math.max(0.25, this.viewScale);
    this.mouseStageX = clamp(this.mouseStageX + dxPx * scale * 1.15, 0, this.stageW);
    this.mouseStageY = clamp(this.mouseStageY + dyPx * scale * 1.15, 0, this.stageH);
    this.manualAimTimer = 2.4;
  }

  /**
   * Tap/Hold ANY empty area on the screen:
   * Immediately aims directly at the touched point and fires continuously while held!
   */
  public setTapAimFire(clientX: number, clientY: number, active: boolean): void {
    if (this.gameState !== 'PLAYING') {
      this.tapAimFiring = false;
      return;
    }

    if (!active) {
      this.tapAimFiring = false;
      return;
    }

    paintballAudio.unlock();
    const [sx, sy] = this.clientToStage(clientX, clientY);

    // On initial tap (not already firing), tapping the other alive Blue teammate switches to them
    if (!this.tapAimFiring) {
      const otherId: 'L1' | 'L2' = this.activeBlueId === 'L2' ? 'L1' : 'L2';
      const other = this.fighters.find((f) => f.spec.id === otherId);
      if (other && other.alive && this.isPointOnFighter(sx, sy, other)) {
        this.switchActivePlayer(otherId);
        return;
      }
      this.queuedTapShot = true;
    }

    this.mouseStageX = sx;
    this.mouseStageY = sy;
    this.manualAimTimer = 2.6;
    this.tapAimFiring = true;

    // Immediately orient marker toward tapped spot for zero-latency first shot!
    const activePlayer = this.getActiveHuman();
    if (activePlayer && activePlayer.alive) {
      this.orientFighterTowardPoint(activePlayer, sx, sy, true);
    }
  }

  public toggleCrouch(): void {
    const active = this.getActiveHuman();
    if (active && this.gameState === 'PLAYING') {
      active.crouching = !active.crouching;
      this.touchCrouch = active.crouching;
    }
  }

  public triggerTouchReload(): void {
    const active = this.getActiveHuman();
    if (active && this.gameState === 'PLAYING') {
      this.startReload(active, true);
    }
  }

  public triggerTouchSlide(): void {
    const active = this.getActiveHuman();
    if (active && this.gameState === 'PLAYING') {
      const mag = Math.hypot(this.touchMoveX, this.touchMoveY);
      if (mag > 0.15) {
        this.triggerDash(active, this.touchMoveX / mag, this.touchMoveY / mag);
      } else {
        this.triggerDash(active, active.vx < -10 ? -1 : active.facingDir, 0);
      }
    }
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    paintballAudio.stopNatureAmbience();
    paintballAudio.stopActionMusic();
    this.unbindEvents();
    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
  }

  // ============================================================================
  // UNALTERED CLEAN PLATE + CLEAN-PLATE DIFFERENCE MATTING FOR 4 FIGHTERS
  // ============================================================================
  private loadPhotoAndBuildLayers(): void {
    const cleanImg = new Image();
    cleanImg.crossOrigin = 'anonymous';

    const fightersImg = new Image();
    fightersImg.crossOrigin = 'anonymous';

    let cleanLoaded = false;
    let fightersLoaded = false;

    const tryBuild = () => {
      if (this.destroyed || !cleanLoaded || !fightersLoaded) return;
      this.buildPhotoLayers(cleanImg, fightersImg);
      this.resetFighters();
      this.ready = true;
      this.emitHud();
    };

    cleanImg.onload = () => {
      if (this.destroyed) return;
      this.rawImg = cleanImg;
      cleanLoaded = true;
      tryBuild();
    };

    fightersImg.onload = () => {
      if (this.destroyed) return;
      fightersLoaded = true;
      tryBuild();
    };

    cleanImg.src = AKDAMAR_PHOTO_URL;
    fightersImg.src = AKDAMAR_FIGHTERS_URL;
  }

  private buildPhotoLayers(cleanImg: HTMLImageElement, fightersImg: HTMLImageElement): void {
    const sw = this.stageW;
    const sh = this.stageH;

    // 1. Draw the user's clean Akdamar photo 100% UNALTERED onto the stage background plate!
    const bgCtx = this.bgCanvas.getContext('2d', { willReadFrequently: true });
    if (!bgCtx) return;
    bgCtx.imageSmoothingEnabled = true;
    bgCtx.imageSmoothingQuality = 'high';
    bgCtx.drawImage(cleanImg, 0, 0, sw, sh);
    const cleanData = bgCtx.getImageData(0, 0, sw, sh);

    // 2. Render the fighter source plate at exact matching stage resolution for clean-plate matting
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = sw;
    srcCanvas.height = sh;
    const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
    if (!srcCtx) return;
    srcCtx.imageSmoothingEnabled = true;
    srcCtx.imageSmoothingQuality = 'high';
    srcCtx.drawImage(fightersImg, 0, 0, sw, sh);
    const srcData = srcCtx.getImageData(0, 0, sw, sh);

    // 3. Extract the 4 Photorealistic Articulated Player Rigs using clean-plate difference matting
    this.fighters = FIGHTER_SPECS.map((spec) => this.extractFighterRig(srcData, cleanData, spec));

    // 4. Extract ALL tightly cropped photo bunkers so the player can walk behind OR in front of any bunker!
    this.occluders.clear();
    for (const occ of OCCLUDER_SPECS) {
      this.occluders.set(occ.id, this.extractCroppedOccluder(this.bgCanvas, occ));
    }
  }

  private extractFighterRig(
    srcData: ImageData,
    cleanData: ImageData,
    spec: PhotoFighterSpec
  ): FighterRuntime {
    const sw = this.stageW;
    const sh = this.stageH;
    const pad = 8;
    const x0 = Math.max(0, Math.floor(spec.bbox[0] * sw) - pad);
    const y0 = Math.max(0, Math.floor(spec.bbox[1] * sh) - pad);
    const x1 = Math.min(sw - 1, Math.ceil(spec.bbox[2] * sw) + pad);
    const extraBottom = Math.round((spec.extendBottomFrac ?? 0) * sh);
    const y1 = Math.min(sh - 1, Math.ceil(spec.bbox[3] * sh) + pad);
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1 + extraBottom;

    const outerPx: Pt[] = spec.outerPoly.map(([u, v]) => [u * sw, v * sh]);
    const innerPx: Pt[] = spec.innerPoly.map(([u, v]) => [u * sw, v * sh]);

    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = bw;
    fullCanvas.height = bh;
    const fCtx = fullCanvas.getContext('2d', { willReadFrequently: true })!;
    const outImg = fCtx.createImageData(bw, bh);
    const out = outImg.data;
    const src = srcData.data;
    const clean = cleanData.data;

    // Sample rim background colors right outside outer polygon as fallback where foreground bunkers match fighter shadows
    const rimBgSamples: Array<[number, number, number, number, number]> = [];
    const cx = spec.waistPivot[0] * sw;
    const cy = spec.waistPivot[1] * sh;
    for (let i = 0; i < outerPx.length; i++) {
      const [px, py] = outerPx[i];
      const dx = px - cx;
      const dy = py - cy;
      const len = Math.hypot(dx, dy) + 1e-4;
      const sx = clamp(Math.round(px + (dx / len) * 7), 0, sw - 1);
      const sy = clamp(Math.round(py + (dy / len) * 7), 0, sh - 1);
      const idx = (sy * sw + sx) * 4;
      rimBgSamples.push([px, py, src[idx], src[idx + 1], src[idx + 2]]);
    }

    const coreH = y1 - y0 + 1;
    for (let ry = 0; ry < coreH; ry++) {
      const gy = y0 + ry;
      const v = gy / sh;
      for (let rx = 0; rx < bw; rx++) {
        const gx = x0 + rx;
        const u = gx / sw;

        if (!pointInPoly(u, v, spec.outerPoly)) continue;

        let inHole = false;
        if (spec.holePolys) {
          for (const hole of spec.holePolys) {
            if (pointInPoly(u, v, hole)) {
              inHole = true;
              break;
            }
          }
        }
        if (inHole) continue;

        const sIdx = (gy * sw + gx) * 4;
        const r = src[sIdx];
        const g = src[sIdx + 1];
        const b = src[sIdx + 2];

        let alpha = 255;
        if (!pointInPoly(u, v, spec.innerPoly)) {
          const dOut = distToPolyEdgesPx(gx, gy, outerPx);
          const dIn = distToPolyEdgesPx(gx, gy, innerPx);

          // Exact pixel difference against the clean player-free background plate
          const cleanDiff = Math.hypot(
            r - clean[sIdx],
            g - clean[sIdx + 1],
            b - clean[sIdx + 2]
          );

          let bestDist = Infinity;
          let bgR = 160;
          let bgG = 160;
          let bgB = 150;
          for (let k = 0; k < rimBgSamples.length; k++) {
            const s = rimBgSamples[k];
            const dd = (gx - s[0]) * (gx - s[0]) + (gy - s[1]) * (gy - s[1]);
            if (dd < bestDist) {
              bestDist = dd;
              bgR = s[2];
              bgG = s[3];
              bgB = s[4];
            }
          }

          const rimDiff = Math.hypot(r - bgR, g - bgG, b - bgB);
          const effectiveDiff = Math.max(cleanDiff * 1.15, rimDiff * 0.92);
          const geoFade = clamp(dOut / 3.8, 0, 1);
          const coreProx = clamp(1 - dIn / 18.0, 0, 1);
          const colorKeep = clamp((effectiveDiff - 18) / 34, 0, 1);
          alpha = Math.round(clamp(geoFade * Math.max(coreProx * 0.9, colorKeep), 0, 1) * 255);
        }

        if (alpha > 4) {
          const dIdx = (ry * bw + rx) * 4;
          out[dIdx] = r;
          out[dIdx + 1] = g;
          out[dIdx + 2] = b;
          out[dIdx + 3] = alpha;
        }
      }
    }

    // Smooth downward vest extension behind crates for R2
    if (extraBottom > 0) {
      const refRow = Math.min(coreH - 1, Math.round(spec.waistY * sh) - y0 - 2);
      for (let ry = refRow; ry < Math.min(bh, refRow + extraBottom); ry++) {
        const fade = 1 - (ry - refRow) / extraBottom;
        for (let rx = 0; rx < bw; rx++) {
          const srcIdx = (refRow * bw + rx) * 4;
          const dstIdx = (ry * bw + rx) * 4;
          if (out[dstIdx + 3] < 20 && out[srcIdx + 3] > 140) {
            out[dstIdx] = Math.round(out[srcIdx] * (0.72 + 0.28 * fade));
            out[dstIdx + 1] = Math.round(out[srcIdx + 1] * (0.72 + 0.28 * fade));
            out[dstIdx + 2] = Math.round(out[srcIdx + 2] * (0.74 + 0.26 * fade));
            out[dstIdx + 3] = Math.round(out[srcIdx + 3] * clamp(fade * 1.4, 0, 1));
          }
        }
      }
    }

    fCtx.putImageData(outImg, 0, 0);

    // Split into 3 clean filter-free overlapping layers (legs / torso+head / arms+weapon)
    const waistLocalY = spec.waistY * sh - y0;

    const legsCanvas = document.createElement('canvas');
    legsCanvas.width = bw;
    legsCanvas.height = bh;
    const lCtx = legsCanvas.getContext('2d')!;
    lCtx.drawImage(fullCanvas, 0, 0);
    lCtx.globalCompositeOperation = 'destination-in';
    const legGrad = lCtx.createLinearGradient(0, waistLocalY - 18, 0, waistLocalY + 12);
    legGrad.addColorStop(0, 'rgba(0,0,0,0)');
    legGrad.addColorStop(1, 'rgba(0,0,0,1)');
    lCtx.fillStyle = legGrad;
    lCtx.fillRect(0, waistLocalY - 20, bw, bh - (waistLocalY - 20));

    const weaponCanvas = document.createElement('canvas');
    weaponCanvas.width = bw;
    weaponCanvas.height = bh;
    const wCtx = weaponCanvas.getContext('2d')!;
    wCtx.drawImage(fullCanvas, 0, 0);
    wCtx.globalCompositeOperation = 'destination-in';
    wCtx.save();
    wCtx.translate(-x0, -y0);
    wCtx.fillStyle = '#ffffff';
    tracePolyPath(wCtx, spec.weaponPoly, sw, sh);
    wCtx.fill();
    wCtx.restore();

    const torsoCanvas = document.createElement('canvas');
    torsoCanvas.width = bw;
    torsoCanvas.height = bh;
    const tCtx = torsoCanvas.getContext('2d')!;
    tCtx.drawImage(fullCanvas, 0, 0);
    tCtx.globalCompositeOperation = 'destination-in';
    const torsoGrad = tCtx.createLinearGradient(0, waistLocalY - 8, 0, waistLocalY + 20);
    torsoGrad.addColorStop(0, 'rgba(0,0,0,1)');
    torsoGrad.addColorStop(1, 'rgba(0,0,0,0)');
    tCtx.fillStyle = torsoGrad;
    tCtx.fillRect(0, 0, bw, waistLocalY + 22);
    tCtx.globalCompositeOperation = 'destination-out';
    const sx = spec.shoulderPivot[0] * sw - x0;
    const dir = spec.facing;
    tCtx.fillStyle = '#ffffff';
    const cutOffset = Math.round(sw * 0.018);
    if (dir > 0) {
      tCtx.fillRect(sx + cutOffset, 0, bw, waistLocalY - 8);
    } else {
      tCtx.fillRect(0, 0, Math.max(0, sx - cutOffset), waistLocalY - 8);
    }

    // Normalize Red source sprites (which face left in photo) into canonical right-facing space
    // so renderArticulatedFighter explicitly uses scaleX(1) for Blue and scaleX(-1) for Red!
    const flipCanvasH = (srcC: HTMLCanvasElement): HTMLCanvasElement => {
      const dstC = document.createElement('canvas');
      dstC.width = srcC.width;
      dstC.height = srcC.height;
      const dCtx = dstC.getContext('2d')!;
      dCtx.translate(srcC.width, 0);
      dCtx.scale(-1, 1);
      dCtx.drawImage(srcC, 0, 0);
      return dstC;
    };

    const isRed = spec.team === 'red';
    const finalLegs = isRed ? flipCanvasH(legsCanvas) : legsCanvas;
    const finalTorso = isRed ? flipCanvasH(torsoCanvas) : torsoCanvas;
    const finalWeapon = isRed ? flipCanvasH(weaponCanvas) : weaponCanvas;

    const rawFootX = spec.footPivot[0] * sw - x0;
    const rawWaistX = spec.waistPivot[0] * sw - x0;
    const rawShoulderX = spec.shoulderPivot[0] * sw - x0;

    const footLocalX = isRed ? bw - rawFootX : rawFootX;
    const footLocalY = spec.footPivot[1] * sh - y0;
    const waistLocalX = isRed ? bw - rawWaistX : rawWaistX;
    const waistLocalYOut = spec.waistPivot[1] * sh - y0;
    const shoulderLocalX = isRed ? bw - rawShoulderX : rawShoulderX;
    const shoulderLocalY = spec.shoulderPivot[1] * sh - y0;

    const hopper = getUpgradedHopper(this.profile.upgrades);
    const initialDx = (spec.spawnU - spec.footPivot[0]) * sw;
    return {
      spec,
      legsCanvas: finalLegs,
      torsoCanvas: finalTorso,
      weaponCanvas: finalWeapon,
      footLocalX,
      footLocalY,
      waistLocalX,
      waistLocalY: waistLocalYOut,
      shoulderLocalX,
      shoulderLocalY,
      originX: x0,
      originY: y0,
      x: spec.spawnU * sw,
      y: spec.footTargetV * sh,
      dx: initialDx,
      footV: spec.footTargetV,
      vx: 0,
      vy: 0,
      facingDir: spec.team === 'blue' ? 1 : -1,
      crouchAmt: 0,
      crouching: false,
      aimAngle: 0,
      targetAimAngle: 0,
      recoil: 0,
      muzzleFlash: 0,
      hitFlash: 0,
      flinch: 0,
      walkPhase: Math.random() * Math.PI * 2,
      breathPhase: Math.random() * Math.PI * 2,
      dashTimer: 0,
      dashCooldown: 0,
      dashDir: 1,
      dashDirY: 0,
      hp: 3,
      maxHp: 3,
      alive: true,
      respawnTimer: 0,
      spawnProtect: 0,
      ammo: hopper,
      maxAmmo: hopper,
      reloadTimer: 0,
      reloadDuration: 1.5,
      fireCooldown: 0,
      stains: [],
      aiState: 'peek',
      aiTimer: 0.9 + Math.random() * 1.4,
      aiTargetDx: 0,
      aiBurst: 3,
      aiShotDelay: 0.4 + Math.random() * 0.6,
    };
  }

  /**
   * Extracts a tightly cropped bunker cutout (only its exact bounding box, not full screen!)
   * so mobile/tablet GPUs blit >80% fewer pixels every frame.
   */
  private extractCroppedOccluder(
    srcCanvas: HTMLCanvasElement,
    occ: PhotoOccluderSpec
  ): CroppedOccluder {
    const sw = this.stageW;
    const sh = this.stageH;
    let minU = 1;
    let minV = 1;
    let maxU = 0;
    let maxV = 0;
    for (const [u, v] of occ.poly) {
      if (u < minU) minU = u;
      if (v < minV) minV = v;
      if (u > maxU) maxU = u;
      if (v > maxV) maxV = v;
    }
    const x0 = Math.max(0, Math.floor(minU * sw) - 2);
    const y0 = Math.max(0, Math.floor(minV * sh) - 2);
    const x1 = Math.min(sw, Math.ceil(maxU * sw) + 2);
    const y1 = Math.min(sh, Math.ceil(maxV * sh) + 2);
    const ow = Math.max(1, x1 - x0);
    const oh = Math.max(1, y1 - y0);

    const out = document.createElement('canvas');
    out.width = ow;
    out.height = oh;
    const ctx = out.getContext('2d')!;
    ctx.save();
    ctx.translate(-x0, -y0);
    tracePolyPath(ctx, occ.poly, sw, sh);
    ctx.clip();
    ctx.drawImage(srcCanvas, 0, 0);
    ctx.restore();

    return { spec: occ, canvas: out, x: x0, y: y0 };
  }

  /**
   * Hard 2D horizontal zone clamping:
   * - Blue Team strictly inside [10%..35%] of canvas width
   * - Red Team strictly inside [65%..92%] of canvas width
   * - Center zone [35%..65%] is strictly prohibited for ALL players
   */
  private getFighterDxBounds(f: FighterRuntime): [number, number] {
    const sw = this.stageW;
    const baseU = f.spec.footPivot[0];
    const teamMinU = f.spec.team === 'blue' ? BLUE_ZONE_MIN_U : RED_ZONE_MIN_U;
    const teamMaxU = f.spec.team === 'blue' ? BLUE_ZONE_MAX_U : RED_ZONE_MAX_U;
    const minU = Math.max(teamMinU, f.spec.zoneMinU);
    const maxU = Math.min(teamMaxU, f.spec.zoneMaxU);
    return [(minU - baseU) * sw, (maxU - baseU) * sw];
  }

  private clampFighterDx(f: FighterRuntime, candidateDx: number): number {
    const sw = this.stageW;
    const baseU = f.spec.footPivot[0];
    const [minDxPx, maxDxPx] = this.getFighterDxBounds(f);
    let clampedDx = clamp(candidateDx, minDxPx, maxDxPx);
    const resultU = baseU + clampedDx / sw;
    if (resultU > CENTER_BAN_MIN_U && resultU < CENTER_BAN_MAX_U) {
      const safeU = f.spec.team === 'blue' ? BLUE_ZONE_MAX_U : RED_ZONE_MIN_U;
      clampedDx = (safeU - baseU) * sw;
    }
    return clampedDx;
  }

  private resetFighters(): void {
    const hopper = getUpgradedHopper(this.profile.upgrades);
    const weaponSpec = WEAPONS[this.profile.equippedWeapon] ?? WEAPONS.standard;
    const playerMaxAmmo = Math.round(hopper * (weaponSpec.ammoMult ?? 1));

    const sw = this.stageW;
    for (let idx = 0; idx < this.fighters.length; idx++) {
      const f = this.fighters[idx];
      // Strictly spawn Blue in [10%..35%] and Red in [65%..92%], each behind their own distinct bunker
      const startDx = this.clampFighterDx(f, (f.spec.spawnU - f.spec.footPivot[0]) * sw);
      const isBot = f.spec.id !== this.activeBlueId;
      f.dx = startDx;
      f.footV = f.spec.footTargetV;
      f.x = f.spec.footPivot[0] * sw + startDx;
      f.y = f.footV * this.stageH;
      f.vx = 0;
      f.vy = 0;
      f.facingDir = f.spec.team === 'blue' ? 1 : -1;
      f.crouchAmt = isBot ? 1.0 : 0;
      f.crouching = isBot;
      f.aimAngle = 0;
      f.targetAimAngle = 0;
      f.recoil = 0;
      f.muzzleFlash = 0;
      f.hitFlash = 0;
      f.flinch = 0;
      f.dashTimer = 0;
      f.dashCooldown = 0;
      f.dashDir = 1;
      f.dashDirY = 0;
      f.hp = f.maxHp;
      f.alive = true;
      f.respawnTimer = 0;
      f.spawnProtect = 1.2;
      f.maxAmmo = f.spec.team === 'blue' ? playerMaxAmmo : BASE_HOPPER_SIZE;
      f.ammo = f.maxAmmo;
      f.reloadTimer = 0;
      f.fireCooldown = 0.25 + Math.random() * 0.35;
      f.stains = [];
      // Bots start tucked behind their own bunker and peek on staggered 2-3s intervals
      f.aiState = 'cover';
      f.aiTimer = 0.75 + idx * 0.62 + Math.random() * 0.45;
      f.aiTargetDx = startDx;
      f.aiBurst = 2 + Math.floor(Math.random() * 3);
      f.aiShotDelay = 0.35 + Math.random() * 0.35;
    }
  }

  private getActiveHuman(): FighterRuntime | undefined {
    const active = this.fighters.find((f) => f.spec.id === this.activeBlueId);
    if (active && active.alive) return active;
    return active ?? this.fighters[1];
  }

  /**
   * Finds the closest living opponent (strongly preferring an exposed/peeking enemy!)
   * and steers aim smoothly (or immediately) onto them when firing with ATEŞ without manual aim.
   */
  private aimAtNearestEnemy(snapImmediate: boolean): void {
    const active = this.getActiveHuman();
    if (!active || !active.alive) return;

    const [sx, sy] = this.getShoulderWorld(active);
    let best: FighterRuntime | null = null;
    let bestScore = Infinity;

    for (const f of this.fighters) {
      if (!f.alive || f.spec.team === active.spec.team) continue;
      const [tx, ty] = this.getTargetCenter(f);
      const dist = Math.hypot(tx - sx, ty - sy);
      // Strongly prefer peeking/exposed enemies over ones hidden behind cover
      const hiddenPenalty = (f.crouchAmt > 0.45 ? 0.38 : f.crouchAmt * 0.22) * this.stageW;
      const score = dist + hiddenPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = f;
      }
    }

    if (!best) return;
    const [tx, ty] = this.getTargetCenter(best);
    if (snapImmediate) {
      this.mouseStageX = tx;
      this.mouseStageY = ty;
    } else {
      this.mouseStageX = lerp(this.mouseStageX, tx, 0.35);
      this.mouseStageY = lerp(this.mouseStageY, ty, 0.35);
    }
    this.orientFighterTowardPoint(active, this.mouseStageX, this.mouseStageY, snapImmediate);
  }

  private orientFighterTowardPoint(
    f: FighterRuntime,
    tx: number,
    ty: number,
    snapImmediate: boolean
  ): void {
    const [sx, sy] = this.getShoulderWorld(f);
    const facingScaleX = f.facingDir;
    const aimForward = Math.max(42, (tx - sx) * facingScaleX);
    const aimDy = ty - sy;
    // Canonical elevation angle (negative = aim up, positive = aim down); scaleX(-1) mirrors cleanly!
    const angle = clamp(Math.atan2(aimDy, aimForward), -0.58, 0.52);
    f.targetAimAngle = angle;
    if (snapImmediate) {
      f.aimAngle = angle;
    }
  }

  // ============================================================================
  // INPUT & RESIZE BINDING
  // ============================================================================
  private handleResize = (): void => {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(320, rect.width || window.innerWidth);
    const h = Math.max(240, rect.height || window.innerHeight);
    // Strict DPR cap: 1.0 on touch/mobile/tablet for locked 60 FPS, up to 1.5 on desktop
    const dpr = this.isTouchOrCompact ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    this.viewW = w;
    this.viewH = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const scaleX = w / this.stageW;
    const scaleY = h / this.stageH;
    const aspect = w / h;
    // Keep the exact unaltered original photo completely uncropped on narrower screens (so all 4 players stay 100% visible)
    // and full-bleed on widescreen displays with exact original aspect ratio!
    this.viewScale = aspect < 1.55 ? Math.min(scaleX, scaleY) : Math.max(scaleX, scaleY);
    this.viewOffsetX = (w - this.stageW * this.viewScale) * 0.5;
    this.viewOffsetY = (h - this.stageH * this.viewScale) * 0.5;
  };

  private clientToStage(clientX: number, clientY: number): [number, number] {
    const rect = this.canvas.getBoundingClientRect();
    const lx = clientX - rect.left;
    const ly = clientY - rect.top;
    const sx = (lx - (this.viewOffsetX + this.parallaxX)) / this.viewScale;
    const sy = (ly - (this.viewOffsetY + this.parallaxY)) / this.viewScale;
    return [clamp(sx, 0, this.stageW), clamp(sy, 0, this.stageH)];
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.gameState !== 'PLAYING' && this.gameState !== 'PAUSED') return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      this.togglePause();
      return;
    }
    if (this.gameState !== 'PLAYING') return;

    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    this.keys.add(e.code);

    if (e.code === 'Tab') {
      e.preventDefault();
      this.switchActivePlayer();
    } else if (e.code === 'Digit1') {
      this.switchActivePlayer('L1');
    } else if (e.code === 'Digit2') {
      this.switchActivePlayer('L2');
    } else if (e.code === 'KeyR') {
      const active = this.getActiveHuman();
      if (active) this.startReload(active, true);
    } else if (e.code === 'Space') {
      e.preventDefault();
      const active = this.getActiveHuman();
      if (active) {
        let dx = 0;
        let dy = 0;
        if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
        if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
        if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
        if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
        const mag = Math.hypot(dx, dy);
        if (mag > 0.01) {
          this.triggerDash(active, dx / mag, dy / mag);
        } else {
          this.triggerDash(active, active.vx < -10 ? -1 : active.facingDir, 0);
        }
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerMove = (e: PointerEvent): void => {
    // Touch is routed cleanly through TouchControls.onStageTapAim so multi-touch never conflicts
    if (e.pointerType === 'touch') return;
    const [sx, sy] = this.clientToStage(e.clientX, e.clientY);
    this.mouseStageX = sx;
    this.mouseStageY = sy;
    this.manualAimTimer = 3.0;
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.gameState !== 'PLAYING') return;
    if (e.pointerType === 'touch') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    paintballAudio.unlock();

    const [sx, sy] = this.clientToStage(e.clientX, e.clientY);
    this.mouseStageX = sx;
    this.mouseStageY = sy;
    this.manualAimTimer = 3.0;

    // Clicking the other alive Blue teammate switches control to them
    const otherId: 'L1' | 'L2' = this.activeBlueId === 'L2' ? 'L1' : 'L2';
    const other = this.fighters.find((f) => f.spec.id === otherId);
    if (other && other.alive && this.isPointOnFighter(sx, sy, other)) {
      this.switchActivePlayer(otherId);
      return;
    }

    this.mouseDown = true;
    this.queuedTapShot = true;
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    this.mouseDown = false;
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.mouseDown = false;
    this.touchFiring = false;
    this.tapAimFiring = false;
    this.queuedTapShot = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('blur', this.onBlur);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('blur', this.onBlur);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
  }

  // ============================================================================
  // MAIN 60FPS SIMULATION & RENDER LOOP
  // ============================================================================
  private loop = (now: number): void => {
    if (this.destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.gameState !== 'PAUSED') {
      this.elapsed += dt;
      this.updateSimulation(dt);
    }

    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateSimulation(dt: number): void {
    if (!this.ready) return;

    const isTitleDemo = this.gameState === 'TITLE_MENU';
    const isPlaying = this.gameState === 'PLAYING';

    if (isPlaying) {
      this.matchClockSec = Math.max(0, this.matchClockSec - dt);
      if (this.matchClockSec <= 0) {
        this.finishMatch();
        return;
      }
      if (this.manualAimTimer > 0 && !this.tapAimFiring && !this.mouseDown) {
        this.manualAimTimer = Math.max(0, this.manualAimTimer - dt);
      }
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
        this.bannerSubtext = null;
      }
    }

    this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    this.screenShake = Math.max(0, this.screenShake - dt * 20);

    // Gradually fade out & evict old paint splatters (max 30 splatters enforced!)
    for (let i = this.splatters.length - 1; i >= 0; i--) {
      const sp = this.splatters[i];
      sp.age += dt;
      if (sp.age >= sp.maxAge) {
        this.splatters.splice(i, 1);
      }
    }

    // Update visor paint drips
    for (let i = this.visorDrips.length - 1; i >= 0; i--) {
      const d = this.visorDrips[i];
      d.dripProgress = Math.min(1, d.dripProgress + dt * 0.16);
      d.opacity = Math.max(0, d.opacity - dt * 0.1);
      if (d.opacity <= 0.01) this.visorDrips.splice(i, 1);
    }

    // Keep original photo locked 1:1 with zero distortion or edge shift
    this.parallaxX = 0;
    this.parallaxY = 0;

    // Check enemy lock-on under crosshair
    this.enemyUnderCrosshair = false;
    if (isPlaying) {
      for (const f of this.fighters) {
        if (f.spec.team === 'red' && f.alive && this.isPointOnFighter(this.mouseStageX, this.mouseStageY, f)) {
          this.enemyUnderCrosshair = true;
          break;
        }
      }
    }

    for (const f of this.fighters) {
      this.updateFighter(f, dt, isPlaying && f.spec.id === this.activeBlueId, isTitleDemo);
    }

    this.updateProjectiles(dt, isTitleDemo);
    this.updateParticles(dt);

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y += c.vy * dt;
      c.life -= dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }

    // Throttled HUD sync (12 Hz — zero React overhead during 60 FPS canvas loop!)
    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.085) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  private updateFighter(
    f: FighterRuntime,
    dt: number,
    isHumanControlled: boolean,
    isTitleDemo: boolean
  ): void {
    const sw = this.stageW;
    f.breathPhase += dt * (2.6 + (f.crouchAmt > 0.4 ? 0.5 : 0));
    f.recoil = Math.max(0, f.recoil - dt * 15);
    f.muzzleFlash = Math.max(0, f.muzzleFlash - dt * 18);
    f.hitFlash = Math.max(0, f.hitFlash - dt * 6);
    f.flinch = Math.max(0, f.flinch - dt * 7);
    f.fireCooldown = Math.max(0, f.fireCooldown - dt);
    f.spawnProtect = Math.max(0, f.spawnProtect - dt);
    f.dashCooldown = Math.max(0, f.dashCooldown - dt);
    f.dashTimer = Math.max(0, f.dashTimer - dt);

    if (!f.alive) {
      f.respawnTimer -= dt;
      if (f.respawnTimer <= 0) {
        f.alive = true;
        f.hp = f.maxHp;
        f.ammo = f.maxAmmo;
        f.reloadTimer = 0;
        f.stains = [];
        f.dx = this.clampFighterDx(f, (f.spec.spawnU - f.spec.footPivot[0]) * sw);
        f.footV = f.spec.footTargetV;
        f.x = f.spec.footPivot[0] * sw + f.dx;
        f.y = f.footV * this.stageH;
        f.vx = 0;
        f.vy = 0;
        f.facingDir = f.spec.team === 'blue' ? 1 : -1;
        f.aiTargetDx = f.dx;
        f.aiState = 'cover';
        f.aiTimer = 2.0 + Math.random() * 1.0;
        f.crouchAmt = 1.0;
        f.crouching = !isHumanControlled;
        f.spawnProtect = 1.6;
        if (isHumanControlled) {
          paintballAudio.playRespawn();
        }
      }
      return;
    }

    if (f.reloadTimer > 0) {
      f.reloadTimer -= dt;
      if (f.reloadTimer <= 0) {
        f.reloadTimer = 0;
        f.ammo = f.maxAmmo;
      }
    }

    const sh = this.stageH;
    const speedScale = sw / 1920;

    if (isHumanControlled) {
      // ======================================================================
      // CLEAN FROM-SCRATCH FREE MOVEMENT: Direct player.x & player.y updates!
      // ZERO cover lock, ZERO zone lock — only screen edge clamping!
      // ======================================================================
      let moveX = this.touchMoveX;
      let moveY = this.touchMoveY;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY += 1;

      const moveMag = Math.hypot(moveX, moveY);
      if (moveMag > 1) {
        moveX /= moveMag;
        moveY /= moveMag;
      }

      const speedMult =
        (WEAPONS[this.profile.equippedWeapon]?.moveSpeedMult ?? 1) *
        (1 + this.profile.upgrades.moveSpeed * 0.08);
      const baseSpeed = 420 * speedScale * speedMult;

      f.crouching =
        this.touchCrouch || this.keys.has('KeyC') || this.keys.has('ControlLeft');

      if (f.dashTimer > 0) {
        f.vx = f.dashDir * baseSpeed * 1.85;
        f.vy = f.dashDirY * baseSpeed * 1.85;
      } else {
        const activeSpeed = f.crouching ? baseSpeed * 0.65 : baseSpeed;
        f.vx = moveX * activeSpeed;
        f.vy = moveY * activeSpeed;
      }

      // Direct X and Y position update — clamped ONLY to keep player inside the screen!
      const marginX = 28 * speedScale;
      const marginTop = 64 * (sh / 1072);
      const marginBottom = 12 * (sh / 1072);
      f.x = clamp(f.x + f.vx * dt, marginX, sw - marginX);
      f.y = clamp(f.y + f.vy * dt, marginTop, sh - marginBottom);

      // Keep derived fields in sync
      f.dx = f.x - f.spec.footPivot[0] * sw;
      f.footV = f.y / sh;

      const wantsFire =
        this.mouseDown || this.touchFiring || this.tapAimFiring || this.queuedTapShot;

      if (this.touchFiring && this.manualAimTimer <= 0 && !this.tapAimFiring) {
        this.aimAtNearestEnemy(false);
      }

      // Turn player naturally left/right toward movement or aim direction
      const [shoulderX] = this.getShoulderWorld(f);
      if (this.mouseStageX < shoulderX - 20 * speedScale) {
        f.facingDir = -1;
      } else if (this.mouseStageX > shoulderX + 20 * speedScale) {
        f.facingDir = 1;
      }

      if (!(this.touchFiring && this.manualAimTimer <= 0 && !this.tapAimFiring)) {
        this.orientFighterTowardPoint(f, this.mouseStageX, this.mouseStageY, false);
      }

      if (wantsFire && f.fireCooldown <= 0 && f.reloadTimer <= 0) {
        if (f.ammo > 0) {
          this.fireFighter(f, true, false);
          this.queuedTapShot = false;
        } else {
          this.queuedTapShot = false;
          this.startReload(f, true);
        }
      }
    } else {
      // AI Bots hold their assigned bunker cover and peek every 2-3 seconds
      const coverAnchorDx = this.clampFighterDx(f, (f.spec.spawnU - f.spec.footPivot[0]) * sw);
      const peekAnchorDx = this.clampFighterDx(f, (f.spec.peekU - f.spec.footPivot[0]) * sw);
      f.facingDir = f.spec.team === 'blue' ? 1 : -1;
      f.footV = damp(f.footV, f.spec.footTargetV, 4.5, dt);
      f.vy = 0;

      f.aiTimer -= dt;
      f.aiShotDelay -= dt;

      if (f.ammo <= 0 && f.reloadTimer <= 0) {
        this.startReload(f, false);
        f.aiState = 'cover';
        f.aiTimer = 2.0 + Math.random() * 0.9;
        f.aiTargetDx = coverAnchorDx;
      }

      if (f.aiTimer <= 0) {
        if (f.reloadTimer > 0) {
          f.aiState = 'cover';
          f.aiTimer = 1.6;
          f.aiTargetDx = coverAnchorDx;
        } else if (f.aiState === 'cover') {
          f.aiState = 'peek';
          f.aiTimer = 1.35 + Math.random() * 0.55;
          f.aiBurst = 2 + Math.floor(Math.random() * 3);
          f.aiShotDelay = 0.28 + Math.random() * 0.16;
          const jitter = (Math.random() - 0.5) * sw * 0.022;
          f.aiTargetDx = this.clampFighterDx(f, peekAnchorDx + jitter);
        } else {
          f.aiState = 'cover';
          f.aiTimer = 2.0 + Math.random() * 1.0;
          f.aiTargetDx = coverAnchorDx;
        }
      }

      f.crouching = f.aiState === 'cover' || f.reloadTimer > 0;
      const diffX = f.aiTargetDx - f.dx;
      const maxBotV = 155 * speedScale;
      const desiredVx = Math.abs(diffX) > 3 ? clamp(diffX * 4.2, -maxBotV, maxBotV) : 0;

      f.vx = damp(f.vx, desiredVx, 10, dt);
      f.dx = this.clampFighterDx(f, f.dx + f.vx * dt);
      f.x = f.spec.footPivot[0] * sw + f.dx;
      f.y = f.footV * sh;

      const enemies = this.fighters.filter((o) => o.spec.team !== f.spec.team && o.alive);
      const target =
        enemies.length > 0
          ? enemies[Math.floor((f.breathPhase * 0.18) % enemies.length)]
          : null;

      if (target) {
        const [tx, ty] = this.getTargetCenter(target);
        const aimY = ty - this.stageH * 0.045;
        this.orientFighterTowardPoint(f, tx, aimY, false);

        const reachedPeekPos = Math.abs(f.dx - f.aiTargetDx) < sw * 0.032;
        if (
          f.aiState === 'peek' &&
          !f.crouching &&
          f.crouchAmt < 0.28 &&
          reachedPeekPos &&
          f.reloadTimer <= 0 &&
          f.fireCooldown <= 0 &&
          f.aiShotDelay <= 0 &&
          f.aiBurst > 0
        ) {
          this.fireFighter(f, false, isTitleDemo);
          f.aiBurst--;
          f.aiShotDelay = isTitleDemo
            ? 0.44 + Math.random() * 0.35
            : 0.24 + Math.random() * 0.24;
          if (f.aiBurst <= 0) {
            f.aiTimer = Math.min(f.aiTimer, 0.24);
          }
        }
      } else {
        f.targetAimAngle = 0;
      }
    }

    f.crouchAmt = damp(f.crouchAmt, f.crouching ? 1 : 0, 11, dt);
    f.aimAngle = damp(f.aimAngle, f.targetAimAngle, 16, dt);

    const spd = Math.hypot(f.vx, f.vy * 1.45);
    if (spd > 12 * speedScale) {
      const prevSin = Math.sin(f.walkPhase);
      f.walkPhase += dt * (4.6 + (spd / speedScale) * 0.032);
      if (isHumanControlled && prevSin < 0 && Math.sin(f.walkPhase) >= 0) {
        paintballAudio.playFootstep('turf', clamp(spd / (220 * speedScale), 0.4, 1.1), false);
      }
    }
  }

  private triggerDash(f: FighterRuntime, dirX: number, dirY = 0): void {
    if (f.dashCooldown > 0 || !f.alive) return;
    f.dashDir = dirX;
    f.dashDirY = dirY;
    f.dashTimer = 0.22;
    f.dashCooldown = 1.85;
    paintballAudio.playSlide();
  }

  private startReload(f: FighterRuntime, isHuman: boolean): void {
    if (f.reloadTimer > 0 || f.ammo >= f.maxAmmo) return;
    const wSpec = isHuman
      ? WEAPONS[this.profile.equippedWeapon] ?? WEAPONS.standard
      : WEAPONS.standard;
    f.reloadDuration = Math.max(0.85, wSpec.reloadTime * 0.85);
    f.reloadTimer = f.reloadDuration;
    if (isHuman) paintballAudio.playReload();
  }

  private fireFighter(f: FighterRuntime, isHuman: boolean, isTitleDemo: boolean): void {
    const wSpec = isHuman
      ? WEAPONS[this.profile.equippedWeapon] ?? WEAPONS.standard
      : WEAPONS.standard;
    const fireRateBonus = isHuman ? 1 + this.profile.upgrades.fireRate * 0.1 : 1;
    f.fireCooldown = isHuman
      ? Math.max(0.085, wSpec.fireInterval / fireRateBonus)
      : 0.26 + Math.random() * 0.16;

    f.ammo = Math.max(0, f.ammo - 1);
    f.recoil = 1.0;
    f.muzzleFlash = 1.0;

    if (isHuman) {
      this.shotsFired++;
      this.hpaPsi = Math.max(450, this.hpaPsi - 14);
      this.screenShake = Math.min(5, this.screenShake + 1.8);
      paintballAudio.playShot(wSpec.id, true);
    } else if (!isTitleDemo) {
      paintballAudio.playShot('standard', false);
    }

    const skin = PAINT_SKINS[this.profile.equippedSkin] ?? PAINT_SKINS.cobalt;
    const paintColor =
      f.spec.team === 'blue'
        ? isHuman
          ? skin.paint
          : '#38BDF8'
        : f.spec.id === 'R1'
          ? '#EF4444'
          : '#F97316';
    const paintLight =
      f.spec.team === 'blue'
        ? isHuman
          ? skin.paintLight
          : '#BAE6FD'
        : f.spec.id === 'R1'
          ? '#FCA5A5'
          : '#FDBA74';

    const scale = this.stageW / 1920;
    const facingScaleX = f.facingDir;
    const [mx, my] = this.getMuzzleWorld(f);
    const isBackSupport = !isHuman && (f.spec.id === 'L1' || f.spec.id === 'R2');
    const loftOffset = isBackSupport ? -0.07 : -0.025;
    const elevAngle = f.aimAngle + loftOffset;
    const baseAngle = facingScaleX > 0 ? elevAngle : Math.PI - elevAngle;
    const pellets = isHuman ? wSpec.pellets : 1;
    const speed = (isHuman ? 1620 * (wSpec.projectileSpeed / 920) : isBackSupport ? 1420 : 1320) * scale;

    for (let i = 0; i < pellets; i++) {
      const spread = isHuman
        ? (Math.random() - 0.5) * (wSpec.spreadRad * 1.05 + 0.02)
        : (Math.random() - 0.5) * 0.13;
      const a = baseAngle + spread;
      this.projectiles.push({
        ownerId: f.spec.id,
        team: f.spec.team,
        x: mx,
        y: my,
        prevX: mx,
        prevY: my,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: (isHuman ? Math.max(5, wSpec.ballRadius * 1.1) : 5.5) * scale,
        damage: isHuman ? Math.max(1, Math.round(wSpec.damage)) : 1,
        color: paintColor,
        highlight: paintLight,
        life: 1.9,
      });
    }

    // Crisp low-cost muzzle mist puff (strictly capped!)
    for (let k = 0; k < 3; k++) {
      const a = baseAngle + (Math.random() - 0.5) * 0.5;
      const sp = (70 + Math.random() * 110) * scale;
      this.pushDynamicParticle({
        x: mx,
        y: my,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 12 * scale,
        size: (6 + Math.random() * 6) * scale,
        color: k === 0 ? paintLight : '#F1F5F9',
        alpha: 0.55,
        life: 0.22,
        maxLife: 0.22,
        gravity: -20 * scale,
        kind: 'mist',
      });
    }
  }

  private updateProjectiles(dt: number, isTitleDemo: boolean): void {
    const sw = this.stageW;
    const sh = this.stageH;
    const grav = 225 * (sh / 1072);

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.prevX = p.x;
      p.prevY = p.y;
      p.vy += grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.life <= 0 || p.x < -24 || p.x > sw + 24 || p.y < -24 || p.y > sh + 24) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const u = p.x / sw;
      const v = p.y / sh;

      // 1. Check collision against bunkers in the photo
      let hitBunker: PhotoOccluderSpec | null = null;
      for (const occ of OCCLUDER_SPECS) {
        if (
          u >= occ.hitBox[0] &&
          u <= occ.hitBox[2] &&
          v >= occ.hitBox[1] &&
          v <= occ.hitBox[3]
        ) {
          // Allow standing peek shots to clear immediate cover lip cleanly right after firing
          const shooter = this.fighters.find((f) => f.spec.id === p.ownerId);
          const bunkerCenterU = (occ.hitBox[0] + occ.hitBox[2]) * 0.5;
          const shooterU = shooter ? shooter.spec.footPivot[0] + shooter.dx / sw : -1;
          const isImmediateCover =
            shooter &&
            p.life > 1.72 &&
            !shooter.crouching &&
            shooter.crouchAmt < 0.35 &&
            (Math.abs(shooterU - bunkerCenterU) < 0.18 || shooter.spec.coverOccluderId === occ.id);
          if (isImmediateCover) {
            continue;
          }
          if (pointInPoly(u, v, occ.poly)) {
            hitBunker = occ;
            break;
          }
        }
      }

      if (hitBunker) {
        this.addCappedSplatter(p.x, p.y, p.color, p.highlight, 1);
        this.spawnImpactSplash(p.x, p.y, p.color, p.highlight, 6);
        if (!isTitleDemo) {
          paintballAudio.playSplat(hitBunker.surface, p.ownerId === this.activeBlueId);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      // 2. Check collision against opposing fighters
      let hitVictim: FighterRuntime | null = null;
      for (const f of this.fighters) {
        if (!f.alive || f.spec.team === p.team) continue;
        if (this.isPointOnFighter(p.x, p.y, f)) {
          hitVictim = f;
          break;
        }
      }

      if (hitVictim) {
        this.handleFighterHit(hitVictim, p, isTitleDemo);
        this.projectiles.splice(i, 1);
        continue;
      }

      // 3. Foreground stony ground impact
      if (v > 0.968) {
        this.addCappedSplatter(p.x, p.y, p.color, p.highlight, 0.8);
        this.spawnImpactSplash(p.x, p.y, p.color, p.highlight, 4);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private handleFighterHit(
    victim: FighterRuntime,
    proj: StageProjectile,
    isTitleDemo: boolean
  ): void {
    const isHumanShooter = proj.ownerId === this.activeBlueId;
    const isHumanVictim = victim.spec.id === this.activeBlueId;
    const scale = this.stageW / 1920;

    this.spawnImpactSplash(proj.x, proj.y, proj.color, proj.highlight, 9);
    victim.hitFlash = 1.0;
    victim.flinch = 1.0;

    const [wx, wy] = this.getWaistWorld(victim);
    const facingScaleX = victim.facingDir;
    const S = this.getFighterScale(victim);
    victim.stains.push({
      lx: clamp(((proj.x - wx) * facingScaleX) / S, -52 * scale, 52 * scale),
      ly: clamp((proj.y - wy) / S, -105 * scale, 90 * scale),
      r: (11 + Math.random() * 9) * scale,
      color: proj.color,
      highlight: proj.highlight,
    });
    if (victim.stains.length > MAX_FIGHTER_STAINS) victim.stains.shift();

    if (isTitleDemo || victim.spawnProtect > 0) return;

    victim.hp = Math.max(0, victim.hp - proj.damage);
    // Tactical reaction: if a bot takes a hit while peeking and survives, duck right back behind cover!
    if (victim.hp > 0 && !isHumanVictim && victim.aiState === 'peek') {
      victim.aiState = 'cover';
      victim.aiTimer = 2.0 + Math.random() * 0.9;
      victim.crouching = true;
      victim.aiTargetDx = this.clampFighterDx(
        victim,
        (victim.spec.spawnU - victim.spec.footPivot[0]) * this.stageW
      );
    }

    if (isHumanShooter) {
      this.playerHits++;
      this.hitMarkerTimer = 0.2;
      this.hitMarkerElim = victim.hp <= 0;
    }

    if (isHumanVictim) {
      this.damageFlash = Math.min(1, this.damageFlash + 0.6);
      this.screenShake = Math.min(9, this.screenShake + 5);
      this.visorDrips.push({
        id: this.nextDripId++,
        xPct: 16 + Math.random() * 68,
        yPct: 16 + Math.random() * 54,
        size: 24 + Math.random() * 20,
        color: proj.color,
        highlight: proj.highlight,
        dripProgress: 0,
        opacity: 0.85,
        seed: Math.random(),
      });
      if (this.visorDrips.length > 3) this.visorDrips.shift();
    }

    if (victim.hp <= 0) {
      victim.alive = false;
      victim.respawnTimer = 3.5;
      this.spawnImpactSplash(proj.x, proj.y, proj.color, proj.highlight, 14);
      paintballAudio.playSplat('elim', isHumanShooter || isHumanVictim);

      const attacker = this.fighters.find((f) => f.spec.id === proj.ownerId);
      const attackerName =
        proj.ownerId === this.activeBlueId ? 'Sen' : attacker?.spec.name ?? 'Oyuncu';
      const victimName = isHumanVictim ? 'Sen' : victim.spec.name;

      if (proj.team === 'blue') {
        this.blueScore++;
        if (isHumanShooter) {
          this.playerEliminations++;
          this.sessionGoldEarned += 14;
        }
      } else {
        this.redScore++;
      }

      this.killFeed.unshift({
        id: this.nextFeedId++,
        attackerName,
        attackerTeam: proj.team,
        victimName,
        victimTeam: victim.spec.team,
        timestamp: performance.now(),
      });
      if (this.killFeed.length > 4) this.killFeed.pop();

      this.callouts.push({
        x: proj.x,
        y: proj.y - 24 * scale,
        vy: -48 * scale,
        text: isHumanShooter ? 'ELİMİNE! +14 ALTIN' : 'ELİMİNE!',
        color: proj.team === 'blue' ? '#38BDF8' : '#F87171',
        life: 1.15,
        maxLife: 1.15,
      });

      if (this.blueScore >= this.targetScore || this.redScore >= this.targetScore) {
        this.finishMatch();
      }
      this.emitHud();
    } else {
      paintballAudio.playSplat('hit', isHumanShooter || isHumanVictim);
    }
  }

  private finishMatch(): void {
    if (this.gameState === 'GAME_OVER') return;
    this.gameState = 'GAME_OVER';
    this.mouseDown = false;
    this.touchFiring = false;
    this.tapAimFiring = false;
    this.queuedTapShot = false;
    this.keys.clear();

    const winner: TeamId | 'draw' =
      this.blueScore > this.redScore
        ? 'blue'
        : this.redScore > this.blueScore
          ? 'red'
          : 'draw';
    const matchBonusGold =
      winner === 'blue' ? ARENAS.akdamar_van.winGoldBonus : winner === 'draw' ? 70 : 45;
    const totalGold = this.sessionGoldEarned + matchBonusGold;

    const summary = {
      winner,
      blueScore: this.blueScore,
      redScore: this.redScore,
      playerEliminations: this.playerEliminations,
      playerHits: this.playerHits,
      shotsFired: this.shotsFired,
      goldEarned: totalGold,
      elimGold: this.sessionGoldEarned,
      matchBonusGold,
      arenaId: 'akdamar_van' as const,
      gameMode: 'quick' as const,
      botDifficulty: 'amateur' as const,
      playerTeam: 'blue' as const,
    };
    this.matchSummary = summary;

    paintballAudio.stopNatureAmbience();
    paintballAudio.stopActionMusic();
    paintballAudio.playMatchEnd(winner === 'blue');
    this.onMatchComplete(summary);
    this.emitHud();
  }

  // ============================================================================
  // GEOMETRY QUERIES (DYNAMIC 2.5D PERSPECTIVE SCALING BY footV)
  // ============================================================================
  private getFighterScale(f: FighterRuntime): number {
    if (f.spec.id === this.activeBlueId || Math.abs(f.footV - f.spec.footTargetV) > 0.004) {
      return computePerspectiveScale(f.footV);
    }
    return f.spec.renderScale;
  }

  private getFootWorld(f: FighterRuntime): [number, number] {
    return [f.x, f.y];
  }

  private getCrouchOffsetY(f: FighterRuntime): number {
    return f.crouchAmt * f.spec.crouchDropFrac * this.stageH * this.getFighterScale(f);
  }

  private getWaistWorld(f: FighterRuntime): [number, number] {
    const scale = this.stageW / 1920;
    const S = this.getFighterScale(f);
    const flipSign = f.spec.facing * f.facingDir;
    const [footX, footY] = this.getFootWorld(f);
    const moveSpd = Math.min(1, Math.hypot(f.vx, f.vy * 1.4) / (140 * scale));
    const bob = Math.abs(Math.sin(f.walkPhase)) * moveSpd * 5 * scale * S;
    return [
      footX + (f.spec.waistPivot[0] - f.spec.footPivot[0]) * this.stageW * S * flipSign,
      footY + (f.spec.waistPivot[1] - f.spec.footPivot[1]) * this.stageH * S + this.getCrouchOffsetY(f) - bob,
    ];
  }

  private getShoulderWorld(f: FighterRuntime): [number, number] {
    const scale = this.stageW / 1920;
    const S = this.getFighterScale(f);
    const flipSign = f.spec.facing * f.facingDir;
    const [footX, footY] = this.getFootWorld(f);
    const moveSpd = Math.min(1, Math.hypot(f.vx, f.vy * 1.4) / (140 * scale));
    const bob = Math.abs(Math.sin(f.walkPhase)) * moveSpd * 5 * scale * S;
    const breath = Math.sin(f.breathPhase) * 2 * scale * S;
    return [
      footX + (f.spec.shoulderPivot[0] - f.spec.footPivot[0]) * this.stageW * S * flipSign,
      footY +
        (f.spec.shoulderPivot[1] - f.spec.footPivot[1]) * this.stageH * S +
        this.getCrouchOffsetY(f) -
        bob +
        breath,
    ];
  }

  private getHeadTopY(f: FighterRuntime): number {
    const scale = this.stageW / 1920;
    const S = this.getFighterScale(f);
    const [, footY] = this.getFootWorld(f);
    const moveSpd = Math.min(1, Math.hypot(f.vx, f.vy * 1.4) / (160 * scale));
    const stepBob = Math.abs(Math.cos(f.walkPhase)) * moveSpd * 6 * scale * S;
    return (
      footY +
      (f.spec.bbox[1] - f.spec.footPivot[1]) * this.stageH * S +
      this.getCrouchOffsetY(f) -
      stepBob
    );
  }

  private getMuzzleWorld(f: FighterRuntime): [number, number] {
    const scale = this.stageW / 1920;
    const S = this.getFighterScale(f);
    const facingScaleX = f.facingDir;
    const [sx, sy] = this.getShoulderWorld(f);
    const localDx = Math.abs(f.spec.muzzleTip[0] - f.spec.shoulderPivot[0]) * this.stageW * S;
    const localDy = (f.spec.muzzleTip[1] - f.spec.shoulderPivot[1]) * this.stageH * S;
    const cos = Math.cos(f.aimAngle);
    const sin = Math.sin(f.aimAngle);
    const rx = localDx * cos - localDy * sin;
    const ry = localDx * sin + localDy * cos;
    return [sx + (rx - f.recoil * 10 * scale * S) * facingScaleX, sy + ry];
  }

  private getTargetCenter(f: FighterRuntime): [number, number] {
    const [sx, sy] = this.getShoulderWorld(f);
    return [sx, sy + 14 * (this.stageH / 1072) * this.getFighterScale(f)];
  }

  private isPointOnFighter(sx: number, sy: number, f: FighterRuntime): boolean {
    if (!f.alive) return false;
    const S = this.getFighterScale(f);
    const flipSign = f.spec.facing * f.facingDir;
    const [footX, footY] = this.getFootWorld(f);
    const dropY = this.getCrouchOffsetY(f);
    const padX = 14 * (this.stageW / 1920) * S;
    const rawX0 = footX + (f.spec.bbox[0] - f.spec.footPivot[0]) * this.stageW * S * flipSign;
    const rawX1 = footX + (f.spec.bbox[2] - f.spec.footPivot[0]) * this.stageW * S * flipSign;
    const x0 = Math.min(rawX0, rawX1) + padX;
    const x1 = Math.max(rawX0, rawX1) - padX;
    const y0 = footY + (f.spec.bbox[1] - f.spec.footPivot[1]) * this.stageH * S + dropY + 4 * S;
    const y1 = footY + (f.spec.bbox[3] - f.spec.footPivot[1]) * this.stageH * S + dropY * 0.45 - 6 * S;
    return sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1;
  }

  // ============================================================================
  // BOUNDED SPLATTERS (MAX 30 WITH SMOOTH FADE-OUT) & CAPPED PARTICLES
  // ============================================================================
  private addCappedSplatter(
    x: number,
    y: number,
    color: string,
    highlight: string,
    scale = 1
  ): void {
    const s = (this.stageW / 1920) * scale;
    const r = (10 + Math.random() * 11) * s;
    const dots: Array<[number, number, number]> = [];
    for (let k = 0; k < 4; k++) {
      const a = Math.random() * Math.PI * 2;
      const d = r * (0.95 + Math.random() * 0.9);
      dots.push([Math.cos(a) * d, Math.sin(a) * d, (2 + Math.random() * 3) * s]);
    }

    this.splatters.push({
      x,
      y,
      r,
      color,
      highlight,
      age: 0,
      maxAge: 14,
      rot: Math.random() * Math.PI * 2,
      dripLen: r * (0.9 + Math.random() * 0.9),
      dots,
    });

    // Enforce strict max 30 splatters: accelerate fade on oldest and cap length at 30!
    while (this.splatters.length > MAX_SPLATTERS) {
      this.splatters.shift();
    }
    if (this.splatters.length > MAX_SPLATTERS - 6) {
      for (let i = 0; i < 4 && i < this.splatters.length; i++) {
        this.splatters[i].age = Math.max(this.splatters[i].age, this.splatters[i].maxAge - 3.2);
      }
    }
  }

  private pushDynamicParticle(p: StageParticle): void {
    let dynCount = 0;
    let firstDynIdx = -1;
    for (let i = 0; i < this.particles.length; i++) {
      const k = this.particles[i].kind;
      if (k === 'drop' || k === 'mist') {
        if (firstDynIdx === -1) firstDynIdx = i;
        dynCount++;
      }
    }
    if (dynCount >= MAX_DYNAMIC_PARTICLES && firstDynIdx !== -1) {
      this.particles[firstDynIdx] = p;
    } else {
      this.particles.push(p);
    }
  }

  private spawnImpactSplash(
    x: number,
    y: number,
    color: string,
    highlight: string,
    count: number
  ): void {
    const scale = this.stageW / 1920;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (80 + Math.random() * 240) * scale;
      const maxLife = 0.22 + Math.random() * 0.24;
      this.pushDynamicParticle({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 55 * scale,
        size: (2.8 + Math.random() * 4.5) * scale,
        color: i % 3 === 0 ? highlight : color,
        alpha: 0.92,
        life: maxLife,
        maxLife,
        gravity: 640 * scale,
        kind: 'drop',
      });
    }
  }

  private seedAmbientParticles(): void {
    const sw = this.stageW;
    const sh = this.stageH;
    const scale = sw / 1920;
    for (let i = 0; i < MAX_SMOKE_WISPS; i++) {
      this.particles.push({
        x: sw * (0.3 + Math.random() * 0.34),
        y: sh * (0.56 + Math.random() * 0.16),
        vx: (8 + Math.random() * 14) * scale,
        vy: (-3 - Math.random() * 6) * scale,
        size: (48 + Math.random() * 64) * scale,
        color: '#DCE4A8',
        alpha: 0.085,
        life: 4 + Math.random() * 6,
        maxLife: 10,
        gravity: 0,
        kind: 'smoke',
      });
    }
    for (let i = 0; i < MAX_PETALS; i++) {
      this.particles.push({
        x: Math.random() * sw,
        y: Math.random() * sh * 0.68,
        vx: (16 + Math.random() * 20) * scale,
        vy: (10 + Math.random() * 14) * scale,
        size: (3 + Math.random() * 2.4) * scale,
        color: '#FBCFE8',
        alpha: 0.55,
        life: 8 + Math.random() * 8,
        maxLife: 16,
        gravity: 0,
        kind: 'petal',
      });
    }
  }

  private updateParticles(dt: number): void {
    const sw = this.stageW;
    const sh = this.stageH;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;

      if (p.kind === 'smoke') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life <= 0 || p.x > sw * 0.72) {
          p.x = sw * (0.26 + Math.random() * 0.24);
          p.y = sh * (0.58 + Math.random() * 0.14);
          p.life = p.maxLife;
        }
        continue;
      }

      if (p.kind === 'petal') {
        p.x += (p.vx + Math.sin(this.elapsed * 2 + i) * 10) * dt;
        p.y += p.vy * dt;
        if (p.x > sw + 16 || p.y > sh + 16 || p.life <= 0) {
          p.x = Math.random() * sw * 0.85;
          p.y = sh * (0.18 + Math.random() * 0.28);
          p.life = p.maxLife;
        }
        continue;
      }

      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  // ============================================================================
  // FAST 60 FPS COMPOSITING RENDERER (ZERO shadowBlur / ZERO GRADIENTS IN LOOP!)
  // ============================================================================
  private render(): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#091118';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    if (!this.ready) {
      if (this.rawImg) {
        ctx.drawImage(
          this.rawImg,
          this.viewOffsetX,
          this.viewOffsetY,
          this.stageW * this.viewScale,
          this.stageH * this.viewScale
        );
      }
      return;
    }

    const shakeX =
      this.screenShake > 0.1 ? (Math.random() - 0.5) * this.screenShake * 1.4 : 0;
    const shakeY =
      this.screenShake > 0.1 ? (Math.random() - 0.5) * this.screenShake * 1.2 : 0;

    ctx.save();
    ctx.translate(
      this.viewOffsetX + this.parallaxX + shakeX,
      this.viewOffsetY + this.parallaxY + shakeY
    );
    ctx.scale(this.viewScale, this.viewScale);
    ctx.imageSmoothingEnabled = true;

    // 1. Clean high-res Akdamar stage plate
    ctx.drawImage(this.bgCanvas, 0, 0);

    // 2. Soft low-cost ambient smoke circles (zero gradients, zero blur!)
    this.renderAmbientParticles(ctx, 'smoke');

    // 3. Dynamic 2.5D back-to-front depth sorting of ALL fighters & photo bunkers!
    // Human player can freely walk behind OR in front of ANY bunker across the entire arena!
    const drawItems: Array<
      | { kind: 'fighter'; depthV: number; fighter: FighterRuntime }
      | { kind: 'occluder'; depthV: number; occ: CroppedOccluder }
    > = [];

    for (let i = 0; i < this.fighters.length; i++) {
      const f = this.fighters[i];
      if (f.alive) {
        drawItems.push({ kind: 'fighter', depthV: f.footV, fighter: f });
      }
    }
    this.occluders.forEach((occ) => {
      drawItems.push({ kind: 'occluder', depthV: occ.spec.sortV, occ });
    });

    drawItems.sort((a, b) => a.depthV - b.depthV);

    for (let i = 0; i < drawItems.length; i++) {
      const item = drawItems[i];
      if (item.kind === 'fighter') {
        this.renderArticulatedFighter(ctx, item.fighter);
      } else {
        ctx.drawImage(item.occ.canvas, item.occ.x, item.occ.y);
      }
    }

    // Bounded max-30 fading glossy paint splatters over bunkers
    this.renderSplatters(ctx);

    // Minimalist HP pips & team tags (always readable above cover)
    if (this.gameState === 'PLAYING') {
      for (const f of this.fighters) {
        this.renderFighterHudTag(ctx, f);
      }
    }

    // 4. High-speed paintball projectiles
    this.renderProjectiles(ctx);

    // 5. Capped splash droplets & petals
    this.renderAmbientParticles(ctx, 'fg');

    // 6. Floating combat callouts (no shadowBlur!)
    const fontScale = this.stageW / 1920;
    for (const c of this.callouts) {
      const a = clamp(c.life / c.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = `800 ${Math.round(22 * fontScale)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4 * fontScale;
      ctx.strokeStyle = 'rgba(6, 12, 18, 0.88)';
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
    }
    ctx.globalAlpha = 1;

    // 7. Crisp tactical aim reticle
    if (this.gameState === 'PLAYING') {
      this.renderAimReticle(ctx);
    }

    ctx.restore();

    // 8. Live Player X / Y Coordinate Test Display (Top-Left Corner)
    if (this.gameState === 'PLAYING') {
      const active = this.getActiveHuman();
      if (active) {
        const coordText = `X: ${Math.round(active.x)}, Y: ${Math.round(active.y)}`;
        ctx.save();
        ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
        const tw = ctx.measureText(coordText).width;
        const bx = 12;
        const by = 10;
        const bw = tw + 18;
        const bh = 26;
        ctx.fillStyle = 'rgba(8, 15, 22, 0.82)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, by, bw, bh);
        ctx.fillStyle = '#38BDF8';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(coordText, bx + 9, by + bh * 0.5);
        ctx.restore();
      }
    }
  }

  private renderSplatters(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < this.splatters.length; i++) {
      const sp = this.splatters[i];
      const rem = sp.maxAge - sp.age;
      const alpha = rem < 3.5 ? clamp(rem / 3.5, 0, 1) * 0.86 : 0.86;
      if (alpha <= 0.02) continue;

      ctx.globalAlpha = alpha;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();

      // Short drip streak
      ctx.fillRect(sp.x - sp.r * 0.14, sp.y, sp.r * 0.28, sp.dripLen);

      // Satellite droplets
      for (let k = 0; k < sp.dots.length; k++) {
        const d = sp.dots[k];
        ctx.beginPath();
        ctx.arc(sp.x + d[0], sp.y + d[1], d[2], 0, Math.PI * 2);
        ctx.fill();
      }

      // Gloss highlight dot
      ctx.fillStyle = sp.highlight;
      ctx.globalAlpha = alpha * 0.68;
      ctx.beginPath();
      ctx.arc(sp.x - sp.r * 0.25, sp.y - sp.r * 0.25, sp.r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private renderArticulatedFighter(ctx: CanvasRenderingContext2D, f: FighterRuntime): void {
    if (!f.alive) return;

    const sw = this.stageW;
    const sh = this.stageH;
    const scale = sw / 1920;
    const spec = f.spec;
    const S = this.getFighterScale(f);
    const totalSpd = Math.hypot(f.vx, f.vy * 1.4);
    const moveSpd = Math.min(1, totalSpd / (160 * scale));
    const stride = Math.sin(f.walkPhase) * moveSpd;
    const stepBob = Math.abs(Math.cos(f.walkPhase)) * moveSpd * 6 * scale * S;
    const breath = Math.sin(f.breathPhase) * 2 * scale * S;
    const dropY = this.getCrouchOffsetY(f);
    const facingScaleX = f.facingDir;
    const flipSign = spec.facing * f.facingDir;
    const localLeanRad =
      clamp(f.vx / (260 * scale), -1, 1) * 0.06 * facingScaleX +
      f.crouchAmt * 0.07 -
      f.flinch * 0.075;

    const [footX, footY] = this.getFootWorld(f);
    const waistX = footX + (spec.waistPivot[0] - spec.footPivot[0]) * sw * S * flipSign;
    const waistY = footY + (spec.waistPivot[1] - spec.footPivot[1]) * sh * S + dropY - stepBob;
    const shoulderX = footX + (spec.shoulderPivot[0] - spec.footPivot[0]) * sw * S * flipSign;
    const shoulderY =
      footY + (spec.shoulderPivot[1] - spec.footPivot[1]) * sh * S + dropY - stepBob + breath;

    // 1. Flat fast elliptical contact shadow scaled by perspective (no shadowBlur!)
    if (spec.id !== 'R2') {
      ctx.fillStyle = 'rgba(18, 22, 16, 0.32)';
      ctx.beginPath();
      ctx.ellipse(
        footX,
        footY - 3 * scale * S,
        (spec.id === 'L2' ? 92 : 60) * scale * S * (1 + f.crouchAmt * 0.1),
        14 * scale * S,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // 2. Legs (scaled by perspective S & facingScaleX)
    ctx.save();
    ctx.translate(footX, footY);
    ctx.scale(facingScaleX * S, S);
    ctx.transform(
      1 + f.crouchAmt * 0.05,
      0,
      stride * 0.05 * facingScaleX,
      1 - f.crouchAmt * 0.24,
      0,
      (-stepBob * 0.38) / S
    );
    ctx.drawImage(f.legsCanvas, -f.footLocalX, -f.footLocalY);
    ctx.restore();

    // 3. Torso + Head + Body Paint Stains
    ctx.save();
    ctx.translate(waistX, waistY);
    ctx.scale(facingScaleX * S, S);
    ctx.rotate(localLeanRad);
    ctx.drawImage(f.torsoCanvas, -f.waistLocalX, -f.waistLocalY);
    for (let i = 0; i < f.stains.length; i++) {
      const s = f.stains[i];
      ctx.fillStyle = s.color;
      ctx.globalAlpha = 0.86;
      ctx.beginPath();
      ctx.arc(s.lx, s.ly, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = s.highlight;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.arc(s.lx - s.r * 0.22, s.ly - s.r * 0.22, s.r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // 4. Arms + Paintball Marker + Hopper
    ctx.save();
    ctx.translate(
      shoulderX - f.recoil * 10 * scale * S * facingScaleX,
      shoulderY - f.recoil * 2.5 * scale * S
    );
    ctx.scale(facingScaleX * S, S);
    ctx.rotate(f.aimAngle + localLeanRad * 0.45 - f.recoil * 0.06);
    ctx.drawImage(f.weaponCanvas, -f.shoulderLocalX, -f.shoulderLocalY);
    ctx.restore();

    // 5. Fast layered muzzle flash (zero radial gradients!)
    if (f.muzzleFlash > 0.05) {
      const [mx, my] = this.getMuzzleWorld(f);
      const r = (12 + f.muzzleFlash * 16) * scale * S;
      ctx.fillStyle = 'rgba(253, 224, 71, 0.42)';
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 240, 0.92)';
      ctx.beginPath();
      ctx.arc(mx, my, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderFighterHudTag(ctx: CanvasRenderingContext2D, f: FighterRuntime): void {
    if (!f.alive) return;
    const sw = this.stageW;
    const scale = sw / 1920;
    const spec = f.spec;
    const S = this.getFighterScale(f);
    const isPlayer = spec.id === this.activeBlueId;

    // Dim enemy tags while they are fully tucked behind cover so peeking stands out clearly
    const tagAlpha = !isPlayer && spec.team === 'red' && f.crouchAmt > 0.65 ? 0.36 : 1;
    const [centerX] = this.getWaistWorld(f);
    const headTopY = this.getHeadTopY(f) - 18 * scale * Math.max(0.8, S);

    const tagScale = Math.max(0.82, S);
    const pipW = 13 * scale * tagScale;
    const pipGap = 3.5 * scale * tagScale;
    const totalW = f.maxHp * pipW + (f.maxHp - 1) * pipGap;
    const startX = centerX - totalW * 0.5;

    ctx.save();
    ctx.globalAlpha = tagAlpha;

    if (isPlayer) {
      ctx.font = `800 ${Math.round(15 * scale)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5 * scale;
      ctx.strokeStyle = 'rgba(6, 12, 18, 0.88)';
      ctx.strokeText('MAVİ · SEN', centerX, headTopY - 10 * scale);
      ctx.fillStyle = '#38BDF8';
      ctx.fillText('MAVİ · SEN', centerX, headTopY - 10 * scale);
    } else if (spec.team === 'blue') {
      ctx.font = `700 ${Math.round(13 * scale * tagScale)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3 * scale;
      ctx.strokeStyle = 'rgba(6, 12, 18, 0.85)';
      ctx.strokeText('MAVİ TAKIM', centerX, headTopY - 9 * scale);
      ctx.fillStyle = '#7DD3FC';
      ctx.fillText('MAVİ TAKIM', centerX, headTopY - 9 * scale);
    } else {
      ctx.font = `700 ${Math.round(13 * scale * tagScale)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3 * scale;
      ctx.strokeStyle = 'rgba(6, 12, 18, 0.85)';
      ctx.strokeText('KIRMIZI', centerX, headTopY - 9 * scale);
      ctx.fillStyle = '#F87171';
      ctx.fillText('KIRMIZI', centerX, headTopY - 9 * scale);
    }

    for (let i = 0; i < f.maxHp; i++) {
      const px = startX + i * (pipW + pipGap);
      ctx.fillStyle = 'rgba(8, 14, 20, 0.72)';
      ctx.fillRect(px - 1, headTopY - 1, pipW + 2, 6.5 * scale * tagScale);
      ctx.fillStyle =
        i < f.hp
          ? spec.team === 'blue'
            ? '#38BDF8'
            : '#F87171'
          : 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(px, headTopY, pipW, 4.5 * scale * tagScale);
    }

    if (f.reloadTimer > 0) {
      ctx.font = `700 ${Math.round(12 * scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FCD34D';
      ctx.fillText('DOLUYOR...', centerX, headTopY - 24 * scale);
    }

    ctx.restore();
  }

  private renderProjectiles(ctx: CanvasRenderingContext2D): void {
    ctx.lineCap = 'round';
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      // Fast flat streak line (zero gradient allocations!)
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.radius * 1.4;
      ctx.beginPath();
      ctx.moveTo(p.prevX - p.vx * 0.014, p.prevY - p.vy * 0.014);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = p.highlight;
      ctx.beginPath();
      ctx.arc(p.x - p.radius * 0.25, p.y - p.radius * 0.25, p.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderAmbientParticles(
    ctx: CanvasRenderingContext2D,
    pass: 'smoke' | 'fg'
  ): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (pass === 'smoke' && p.kind !== 'smoke') continue;
      if (pass === 'fg' && p.kind === 'smoke') continue;

      const lifeRatio = clamp(p.life / p.maxLife, 0, 1);
      if (p.kind === 'smoke') {
        ctx.globalAlpha = Math.sin(lifeRatio * Math.PI) * p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'petal') {
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size * 1.25, p.size * 0.65, this.elapsed + i, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = p.alpha * lifeRatio;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.45 + 0.55 * lifeRatio), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  private renderAimReticle(ctx: CanvasRenderingContext2D): void {
    const scale = this.stageW / 1920;
    const active = this.getActiveHuman();
    const x = this.mouseStageX;
    const y = this.mouseStageY;
    const locked = this.enemyUnderCrosshair;

    if (active && active.alive) {
      const [mx, my] = this.getMuzzleWorld(active);
      ctx.strokeStyle = locked
        ? 'rgba(248, 113, 113, 0.3)'
        : 'rgba(186, 230, 253, 0.22)';
      ctx.lineWidth = 2 * scale;
      ctx.setLineDash([7 * scale, 9 * scale]);
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const col = locked ? '#EF4444' : '#FFFFFF';
    const r = (locked ? 18 : 15) * scale;

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.lineWidth = 4.5 * scale;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    const gap = 7 * scale;
    const len = 9 * scale;
    ctx.beginPath();
    ctx.moveTo(x - gap - len, y);
    ctx.lineTo(x - gap, y);
    ctx.moveTo(x + gap, y);
    ctx.lineTo(x + gap + len, y);
    ctx.moveTo(x, y - gap - len);
    ctx.lineTo(x, y - gap);
    ctx.moveTo(x, y + gap);
    ctx.lineTo(x, y + gap + len);
    ctx.stroke();

    ctx.fillStyle = locked ? '#EF4444' : '#38BDF8';
    ctx.beginPath();
    ctx.arc(x, y, 2.8 * scale, 0, Math.PI * 2);
    ctx.fill();

    if (this.hitMarkerTimer > 0) {
      const hs = 12 * scale;
      const hi = 5.5 * scale;
      ctx.strokeStyle = this.hitMarkerElim ? '#EF4444' : '#FFFFFF';
      ctx.lineWidth = (this.hitMarkerElim ? 3.8 : 2.8) * scale;
      ctx.beginPath();
      ctx.moveTo(x - hs, y - hs);
      ctx.lineTo(x - hi, y - hi);
      ctx.moveTo(x + hs, y - hs);
      ctx.lineTo(x + hi, y - hi);
      ctx.moveTo(x - hs, y + hs);
      ctx.lineTo(x - hi, y + hi);
      ctx.moveTo(x + hs, y + hs);
      ctx.lineTo(x + hi, y + hi);
      ctx.stroke();
    }
  }

  private emitHud(): void {
    const active = this.getActiveHuman();
    const blueFighters = this.fighters.filter((f) => f.spec.team === 'blue');
    const redFighters = this.fighters.filter((f) => f.spec.team === 'red');

    this.onHudUpdate({
      gameState: this.gameState,
      arenaId: 'akdamar_van',
      gameMode: 'quick',
      botDifficulty: 'amateur',
      activeWeaponId: this.profile.equippedWeapon,
      playerTeam: 'blue',
      onlineHumanCount: 1,
      onlineBotCount: 7,
      tournamentRoundLabel: null,
      backfillNotice: null,
      blueScore: this.blueScore,
      redScore: this.redScore,
      targetScore: this.targetScore,
      matchClockSec: Math.ceil(this.matchClockSec),
      blueAlive: blueFighters.length > 0 ? blueFighters.map((f) => f.alive) : [true, true],
      redAlive: redFighters.length > 0 ? redFighters.map((f) => f.alive) : [true, true],
      playerAlive: active ? active.alive : true,
      playerRespawnSec: active && !active.alive ? Math.ceil(active.respawnTimer) : 0,
      playerHp: active ? active.hp : 3,
      playerMaxHp: active ? active.maxHp : 3,
      playerAmmo: active ? active.ammo : BASE_HOPPER_SIZE,
      playerMaxAmmo: active ? active.maxAmmo : BASE_HOPPER_SIZE,
      playerHpaPsi: Math.round(this.hpaPsi),
      playerMaxHpaPsi: 3000,
      playerReloadProgress:
        active && active.reloadTimer > 0
          ? clamp(1 - active.reloadTimer / active.reloadDuration, 0, 1)
          : 0,
      playerSlideReady: active ? clamp(1 - active.dashCooldown / 1.85, 0, 1) : 1,
      playerStainLevel: active ? Math.max(0, active.maxHp - active.hp) : 0,
      maskFog: 0,
      breathPulse: 0,
      suppression: 0,
      adrenaline: 0,
      crosshairSpread: 0.12,
      visorDrips: [...this.visorDrips],
      visorWipeProgress: 0,
      visorWipeDir: 1,
      isSprinting: false,
      leanDir: 0,
      isAiming: false,
      isCrouching: active ? active.crouching : false,
      enemyOnCrosshair: this.enemyUnderCrosshair,
      hitMarkerActive: this.hitMarkerTimer > 0,
      hitMarkerElim: this.hitMarkerElim,
      damageFlash: this.damageFlash,
      speedBoostSec: 0,
      rapidFireSec: 0,
      sessionGoldEarned: this.sessionGoldEarned,
      playerEliminations: this.playerEliminations,
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      killFeed: [...this.killFeed],
      matchSummary: this.matchSummary,
    });
  }
}
