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
  '/assets/aistudio/Gemini_Generated_Image_u5kehku5kehku5ke_4793cca5.jpeg';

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
  facing: 1 | -1; // 1 = aims right, -1 = aims left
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
  minDx: number;
  maxDx: number;
  crouchDropFrac: number; // normalized fraction of stageH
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
  originX: number;
  originY: number;
  dx: number;
  vx: number;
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
    name: 'Selin (Sol Kanat)',
    team: 'blue',
    facing: 1,
    bbox: [0.06, 0.514, 0.202, 0.96],
    footPivot: [0.114, 0.935],
    waistPivot: [0.104, 0.728],
    shoulderPivot: [0.114, 0.625],
    muzzleTip: [0.197, 0.616],
    waistY: 0.735,
    minDx: -0.028,
    maxDx: 0.022,
    crouchDropFrac: 0.11,
    coverOccluderId: 'leftCover',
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
    minDx: -0.038,
    maxDx: 0.042,
    crouchDropFrac: 0.132,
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
    name: 'Volkan (Orta Hat)',
    team: 'red',
    facing: -1,
    bbox: [0.562, 0.548, 0.714, 0.884],
    footPivot: [0.656, 0.872],
    waistPivot: [0.656, 0.716],
    shoulderPivot: [0.648, 0.62],
    muzzleTip: [0.566, 0.613],
    waistY: 0.718,
    minDx: -0.032,
    maxDx: 0.044,
    crouchDropFrac: 0.1,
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
    minDx: -0.026,
    maxDx: 0.018,
    crouchDropFrac: 0.136,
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
    surface: 'barrel',
    layer: 'mid',
    hitBox: [0.0, 0.62, 0.068, 0.75],
    poly: [
      [0.0, 0.625],
      [0.044, 0.625],
      [0.046, 0.742],
      [0.0, 0.745],
    ],
  },
  {
    id: 'bigInflatable',
    surface: 'bunker',
    layer: 'front',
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
    id: 'oliveCrates',
    surface: 'crate',
    layer: 'front',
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

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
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
      ? 'Ekrana Dokun: Nişan & Ateş · ATEŞ: Otomatik Hedef · HAREKET: Yürü & Siper Al'
      : 'A/D: Hareket · S/C: Siper Al · Fare: Nişan & Ateş · Tab: Oyuncu Değiştir';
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
      this.callouts.push({
        x: candidate.spec.waistPivot[0] * this.stageW + candidate.dx,
        y: candidate.spec.bbox[1] * this.stageH - 14,
        vy: -32,
        text: candidate.spec.id === 'L2' ? 'ÖN SİPER AKTİF' : 'SOL KANAT AKTİF',
        color: '#38BDF8',
        life: 0.9,
        maxLife: 0.9,
      });
      this.emitHud();
    }
  }

  public setMoveJoystick(dx: number, dy: number): void {
    this.touchMoveX = clamp(dx, -1, 1);
    this.touchCrouch = dy > 0.55;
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
      this.triggerDash(active, active.vx >= 0 ? 1 : -1);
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
  // FAST NON-DESTRUCTIVE LAYER EXTRACTION (ZERO ctx.filter / ZERO shadowBlur!)
  // ============================================================================
  private loadPhotoAndBuildLayers(): void {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.destroyed) return;
      this.rawImg = img;
      this.buildPhotoLayers(img);
      this.resetFighters();
      this.ready = true;
      this.emitHud();
    };
    img.src = AKDAMAR_PHOTO_URL;
  }

  private buildPhotoLayers(img: HTMLImageElement): void {
    const sw = this.stageW;
    const sh = this.stageH;

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = sw;
    srcCanvas.height = sh;
    const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
    if (!srcCtx) return;
    srcCtx.imageSmoothingEnabled = true;
    srcCtx.imageSmoothingQuality = 'high';
    srcCtx.drawImage(img, 0, 0, sw, sh);
    const srcData = srcCtx.getImageData(0, 0, sw, sh);

    // 1. Clean Background Stage Plate (1:1 original photo with seamless neighbor patch fill behind the 4 players)
    const bgCtx = this.bgCanvas.getContext('2d', { willReadFrequently: true });
    if (!bgCtx) return;
    bgCtx.drawImage(srcCanvas, 0, 0);
    for (const spec of FIGHTER_SPECS) {
      this.inpaintFighterRegion(bgCtx, srcData, spec);
    }

    // 2. Extract the 4 Exact Photorealistic Articulated Player Rigs
    this.fighters = FIGHTER_SPECS.map((spec) => this.extractFighterRig(srcData, spec));

    // 3. Extract Tightly Cropped Foreground Bunker Occluders (huge mobile GPU fill-rate savings!)
    this.occluders.clear();
    for (const occ of OCCLUDER_SPECS) {
      if (occ.layer !== 'front') continue;
      this.occluders.set(occ.id, this.extractCroppedOccluder(srcCanvas, occ));
    }
  }

  private inpaintFighterRegion(
    bgCtx: CanvasRenderingContext2D,
    srcData: ImageData,
    spec: PhotoFighterSpec
  ): void {
    const sw = this.stageW;
    const sh = this.stageH;
    const x0 = Math.max(0, Math.floor(spec.bbox[0] * sw) - 8);
    const y0 = Math.max(0, Math.floor(spec.bbox[1] * sh) - 8);
    const x1 = Math.min(sw - 1, Math.ceil(spec.bbox[2] * sw) + 8);
    const y1 = Math.min(sh - 1, Math.ceil(spec.bbox[3] * sh) + 8);
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;

    // Fast filter-free polygon mask with smooth distance feathering
    const outerPx: Pt[] = spec.outerPoly.map(([u, v]) => [u * sw, v * sh]);
    const bgRegion = bgCtx.getImageData(x0, y0, bw, bh);
    const dst = bgRegion.data;
    const src = srcData.data;

    for (let ry = 0; ry < bh; ry++) {
      const gy = y0 + ry;
      const v = gy / sh;

      let leftEdge = -1;
      let rightEdge = -1;
      for (let rx = 0; rx < bw; rx++) {
        if (pointInPoly((x0 + rx) / sw, v, spec.outerPoly)) {
          if (leftEdge === -1) leftEdge = rx;
          rightEdge = rx;
        }
      }
      if (leftEdge === -1) continue;

      const padLeft = Math.max(0, leftEdge - 5);
      const padRight = Math.min(bw - 1, rightEdge + 5);
      const spanW = Math.max(1, padRight - padLeft);

      for (let rx = padLeft; rx <= padRight; rx++) {
        const gx = x0 + rx;
        const inside = pointInPoly(gx / sw, v, spec.outerPoly);
        const edgeDist = inside ? 5 : distToPolyEdgesPx(gx, gy, outerPx);
        if (!inside && edgeDist > 4.5) continue;

        const mAlpha = inside ? 1 : clamp(1 - edgeDist / 4.5, 0, 1);
        const t = (rx - padLeft) / spanW;

        let sampleAX = x0 + Math.max(0, padLeft - 8) - ((rx - padLeft) % 36);
        let sampleAY = gy;
        let sampleBX = x0 + Math.min(bw - 1, padRight + 8) + ((padRight - rx) % 36);
        let sampleBY = gy;
        let blendB = t * t * (3 - 2 * t);

        if (spec.inpaintMode === 'l2') {
          if (v >= 0.65 && v <= 0.915) {
            const donorBaseX = Math.round(0.398 * sw);
            const offset = ((rx - padLeft) % 72) - 36;
            sampleAX = clamp(donorBaseX + offset, 0, sw - 1);
            sampleAY = clamp(gy - Math.round((0.398 - gx / sw) * sh * 0.14), 0, sh - 1);
            sampleBX = clamp(Math.round(0.185 * sw) + ((rx * 7) % 30), 0, sw - 1);
            sampleBY = clamp(gy, 0, sh - 1);
            blendB = t < 0.25 ? (1 - t / 0.25) * 0.45 : 0.08;
          } else if (v > 0.915) {
            sampleAX = clamp(Math.round(0.165 * sw) + ((rx * 5) % 40), 0, sw - 1);
            sampleAY = clamp(gy, Math.round(0.92 * sh), sh - 1);
            sampleBX = clamp(Math.round(0.365 * sw) + ((rx * 3) % 48), 0, sw - 1);
            sampleBY = clamp(gy, Math.round(0.92 * sh), sh - 1);
          } else {
            sampleAX = clamp(Math.round(0.415 * sw) + (rx % 28), 0, sw - 1);
            sampleBX = clamp(Math.round(0.275 * sw) + (rx % 20), 0, sw - 1);
            sampleBY = clamp(gy - 10, 0, sh - 1);
            blendB = 0.25;
          }
        } else if (spec.inpaintMode === 'l1') {
          if (v > 0.74) {
            sampleAX = clamp(Math.round(0.032 * sw) + (rx % 34), 0, sw - 1);
            sampleBX = clamp(Math.round(0.168 * sw) + (rx % 30), 0, sw - 1);
            if (v < 0.9) blendB = clamp((t - 0.55) / 0.45, 0, 1);
          }
        } else if (spec.inpaintMode === 'r1') {
          if (v > 0.78) {
            sampleAX = clamp(Math.round(0.535 * sw) + (rx % 40), 0, sw - 1);
            sampleBX = clamp(Math.round(0.735 * sw) + (rx % 34), 0, sw - 1);
          } else if (v > 0.63) {
            sampleAX = clamp(Math.round(0.585 * sw) + (rx % 24), 0, sw - 1);
            sampleBX = clamp(Math.round(0.692 * sw) + (rx % 22), 0, sw - 1);
          }
        } else if (spec.inpaintMode === 'r2') {
          if (v < 0.75) {
            sampleAX = clamp(Math.round(0.785 * sw) - (rx % 26), 0, sw - 1);
            sampleBX = clamp(Math.round(0.962 * sw) + (rx % 20), 0, sw - 1);
          } else {
            sampleAX = clamp(Math.round(0.96 * sw) + (rx % 20), 0, sw - 1);
            sampleBX = clamp(Math.round(0.985 * sw) - (rx % 16), 0, sw - 1);
          }
        }

        sampleAX = clamp(Math.round(sampleAX), 0, sw - 1);
        sampleAY = clamp(Math.round(sampleAY), 0, sh - 1);
        sampleBX = clamp(Math.round(sampleBX), 0, sw - 1);
        sampleBY = clamp(Math.round(sampleBY), 0, sh - 1);

        const idxA = (sampleAY * sw + sampleAX) * 4;
        const idxB = (sampleBY * sw + sampleBX) * 4;
        const outIdx = (ry * bw + rx) * 4;
        const n = (hash2(gx * 0.7, gy * 0.7) - 0.5) * 6;

        const rFill = clamp(lerp(src[idxA], src[idxB], blendB) + n, 0, 255);
        const gFill = clamp(lerp(src[idxA + 1], src[idxB + 1], blendB) + n, 0, 255);
        const bFill = clamp(lerp(src[idxA + 2], src[idxB + 2], blendB) + n, 0, 255);

        dst[outIdx] = Math.round(lerp(dst[outIdx], rFill, mAlpha));
        dst[outIdx + 1] = Math.round(lerp(dst[outIdx + 1], gFill, mAlpha));
        dst[outIdx + 2] = Math.round(lerp(dst[outIdx + 2], bFill, mAlpha));
      }
    }

    bgCtx.putImageData(bgRegion, x0, y0);
  }

  private extractFighterRig(srcData: ImageData, spec: PhotoFighterSpec): FighterRuntime {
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

    // Sample rim background colors right outside outer polygon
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

          const colorDiff = Math.hypot(r - bgR, g - bgG, b - bgB);
          const geoFade = clamp(dOut / 4.5, 0, 1);
          const coreProx = clamp(1 - dIn / 20.0, 0, 1);
          const colorKeep = clamp((colorDiff - 20) / 38, 0, 1);
          alpha = Math.round(clamp(geoFade * Math.max(coreProx * 0.92, colorKeep), 0, 1) * 255);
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

    const hopper = getUpgradedHopper(this.profile.upgrades);
    return {
      spec,
      legsCanvas,
      torsoCanvas,
      weaponCanvas,
      originX: x0,
      originY: y0,
      dx: 0,
      vx: 0,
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

  private resetFighters(): void {
    const hopper = getUpgradedHopper(this.profile.upgrades);
    const weaponSpec = WEAPONS[this.profile.equippedWeapon] ?? WEAPONS.standard;
    const playerMaxAmmo = Math.round(hopper * (weaponSpec.ammoMult ?? 1));

    for (const f of this.fighters) {
      f.dx = 0;
      f.vx = 0;
      f.crouchAmt = 0;
      f.crouching = false;
      f.aimAngle = 0;
      f.targetAimAngle = 0;
      f.recoil = 0;
      f.muzzleFlash = 0;
      f.hitFlash = 0;
      f.flinch = 0;
      f.dashTimer = 0;
      f.dashCooldown = 0;
      f.hp = f.maxHp;
      f.alive = true;
      f.respawnTimer = 0;
      f.spawnProtect = 1.2;
      f.maxAmmo = f.spec.team === 'blue' ? playerMaxAmmo : BASE_HOPPER_SIZE;
      f.ammo = f.maxAmmo;
      f.reloadTimer = 0;
      f.fireCooldown = 0.2 + Math.random() * 0.3;
      f.stains = [];
      f.aiState = f.spec.id === 'R2' ? 'cover' : 'peek';
      f.aiTimer = 0.8 + Math.random() * 1.2;
      f.aiTargetDx = 0;
      f.aiBurst = 2 + Math.floor(Math.random() * 3);
      f.aiShotDelay = 0.5 + Math.random() * 0.6;
    }
  }

  private getActiveHuman(): FighterRuntime | undefined {
    const active = this.fighters.find((f) => f.spec.id === this.activeBlueId);
    if (active && active.alive) return active;
    return active ?? this.fighters[1];
  }

  /**
   * Finds the closest living opponent (preferring an exposed/non-crouched enemy first!)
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
      // Slightly prefer exposed enemies over fully crouched ones
      const score = dist + f.crouchAmt * this.stageW * 0.14;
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
    const aimDx = Math.max(38, (tx - sx) * f.spec.facing);
    const aimDy = ty - sy;
    const angle = clamp(Math.atan2(aimDy, aimDx) * f.spec.facing, -0.62, 0.56);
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
        const dir =
          this.keys.has('KeyA') || this.keys.has('ArrowLeft')
            ? -1
            : this.keys.has('KeyD') || this.keys.has('ArrowRight')
              ? 1
              : active.vx < -10
                ? -1
                : 1;
        this.triggerDash(active, dir);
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
        f.dx = f.spec.facing > 0 ? f.spec.minDx * sw * 0.5 : f.spec.maxDx * sw * 0.5;
        f.crouchAmt = 0.8;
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

    const minDxPx = f.spec.minDx * sw;
    const maxDxPx = f.spec.maxDx * sw;
    const speedScale = sw / 1920;

    if (isHumanControlled) {
      const speedMult =
        (WEAPONS[this.profile.equippedWeapon]?.moveSpeedMult ?? 1) *
        (1 + this.profile.upgrades.moveSpeed * 0.08);
      const baseSpeed = 235 * speedScale * speedMult;

      let moveInput = this.touchMoveX;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveInput -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveInput += 1;
      moveInput = clamp(moveInput, -1, 1);

      const wantCrouch =
        this.touchCrouch ||
        this.keys.has('KeyS') ||
        this.keys.has('ArrowDown') ||
        this.keys.has('KeyC') ||
        this.keys.has('ControlLeft');
      const wantPopUp = this.keys.has('KeyW') || this.keys.has('ArrowUp');
      f.crouching = wantCrouch && !wantPopUp;

      if (f.dashTimer > 0) {
        f.vx = f.dashDir * baseSpeed * 2.1;
      } else {
        const targetVx = moveInput * baseSpeed * (f.crouching ? 0.55 : 1.0);
        f.vx = damp(f.vx, targetVx, 14, dt);
      }

      f.dx = clamp(f.dx + f.vx * dt, minDxPx, maxDxPx);

      const wantsFire =
        this.mouseDown || this.touchFiring || this.tapAimFiring || this.queuedTapShot;

      // If firing via ATEŞ button without manual aim, continuously auto-track nearest alive enemy!
      if (this.touchFiring && this.manualAimTimer <= 0 && !this.tapAimFiring) {
        this.aimAtNearestEnemy(false);
      } else {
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
      f.aiTimer -= dt;
      f.aiShotDelay -= dt;

      if (f.ammo <= 0 && f.reloadTimer <= 0) {
        this.startReload(f, false);
        f.aiState = 'cover';
        f.aiTimer = 1.6;
      }

      if (f.aiTimer <= 0) {
        const roll = Math.random();
        if (f.reloadTimer > 0) {
          f.aiState = 'cover';
          f.aiTimer = 1.2;
        } else if (f.aiState === 'cover') {
          f.aiState = roll < 0.65 ? 'peek' : 'strafe';
          f.aiTimer = 1.15 + Math.random() * 1.45;
          f.aiBurst = 2 + Math.floor(Math.random() * 3);
          f.aiTargetDx = lerp(minDxPx, maxDxPx, 0.18 + Math.random() * 0.64);
        } else if (roll < 0.42) {
          f.aiState = 'cover';
          f.aiTimer = 0.9 + Math.random() * 1.2;
          f.aiTargetDx =
            f.spec.id === 'R1'
              ? maxDxPx * 0.72
              : f.spec.id === 'R2'
                ? 0
                : f.spec.id === 'L1'
                  ? minDxPx * 0.45
                  : 0;
        } else {
          f.aiState = 'strafe';
          f.aiTimer = 1.1 + Math.random() * 1.3;
          f.aiBurst = 2 + Math.floor(Math.random() * 3);
          f.aiTargetDx = lerp(minDxPx, maxDxPx, 0.12 + Math.random() * 0.76);
        }
      }

      f.crouching = f.aiState === 'cover' || f.reloadTimer > 0;
      const diffX = f.aiTargetDx - f.dx;
      const maxBotV = 175 * speedScale;
      const desiredVx = Math.abs(diffX) > 5 ? clamp(diffX * 3.2, -maxBotV, maxBotV) : 0;
      f.vx = damp(f.vx, desiredVx, 8, dt);
      f.dx = clamp(f.dx + f.vx * dt, minDxPx, maxDxPx);

      const enemies = this.fighters.filter((o) => o.spec.team !== f.spec.team && o.alive);
      const target =
        enemies.length > 0
          ? enemies[Math.floor((f.breathPhase * 0.18) % enemies.length)]
          : null;

      if (target) {
        const [tx, ty] = this.getTargetCenter(target);
        // Back-row support (L1, R2) aims slightly higher so shots arc cleanly over front teammates across the arena
        const isBackSupport = f.spec.id === 'L1' || f.spec.id === 'R2';
        const aimY = isBackSupport ? ty - this.stageH * 0.075 : ty;
        this.orientFighterTowardPoint(f, tx, aimY, false);

        if (
          !f.crouching &&
          f.crouchAmt < 0.35 &&
          f.reloadTimer <= 0 &&
          f.fireCooldown <= 0 &&
          f.aiShotDelay <= 0 &&
          f.aiBurst > 0
        ) {
          this.fireFighter(f, false, isTitleDemo);
          f.aiBurst--;
          f.aiShotDelay = isTitleDemo
            ? 0.48 + Math.random() * 0.55
            : 0.25 + Math.random() * 0.28;
          if (f.aiBurst <= 0) {
            f.aiShotDelay = isTitleDemo ? 1.15 : 0.75 + Math.random() * 0.65;
          }
        }
      } else {
        f.targetAimAngle = 0;
      }
    }

    f.crouchAmt = damp(f.crouchAmt, f.crouching ? 1 : 0, 11, dt);
    f.aimAngle = damp(f.aimAngle, f.targetAimAngle, 16, dt);

    const spd = Math.abs(f.vx);
    if (spd > 12 * speedScale) {
      const prevSin = Math.sin(f.walkPhase);
      f.walkPhase += dt * (4.6 + (spd / speedScale) * 0.032);
      if (isHumanControlled && prevSin < 0 && Math.sin(f.walkPhase) >= 0) {
        paintballAudio.playFootstep('turf', clamp(spd / (220 * speedScale), 0.4, 1.1), false);
      }
    }
  }

  private triggerDash(f: FighterRuntime, dir: number): void {
    if (f.dashCooldown > 0 || !f.alive) return;
    f.dashDir = dir >= 0 ? 1 : -1;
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
    const [mx, my] = this.getMuzzleWorld(f);
    const isBackSupport = !isHuman && (f.spec.id === 'L1' || f.spec.id === 'R2');
    const loftOffset = isBackSupport ? -0.065 * f.spec.facing : 0;
    const baseAngle = (f.spec.facing > 0 ? f.aimAngle : Math.PI + f.aimAngle) + loftOffset;
    const pellets = isHuman ? wSpec.pellets : 1;
    const speed = (isHuman ? 1560 * (wSpec.projectileSpeed / 920) : isBackSupport ? 1360 : 1240) * scale;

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
        life: 1.65,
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
    const grav = 285 * (sh / 1072);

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

      // 1. Check collision against foreground bunkers in the photo
      let hitBunker: PhotoOccluderSpec | null = null;
      for (const occ of OCCLUDER_SPECS) {
        if (
          u >= occ.hitBox[0] &&
          u <= occ.hitBox[2] &&
          v >= occ.hitBox[1] &&
          v <= occ.hitBox[3]
        ) {
          const shooter = this.fighters.find((f) => f.spec.id === p.ownerId);
          if (shooter && shooter.spec.coverOccluderId === occ.id && p.life > 1.56) {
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
    victim.stains.push({
      lx: clamp(proj.x - wx, -52 * scale, 52 * scale),
      ly: clamp(proj.y - wy, -105 * scale, 90 * scale),
      r: (11 + Math.random() * 9) * scale,
      color: proj.color,
      highlight: proj.highlight,
    });
    if (victim.stains.length > MAX_FIGHTER_STAINS) victim.stains.shift();

    if (isTitleDemo || victim.spawnProtect > 0) return;

    victim.hp = Math.max(0, victim.hp - proj.damage);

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

    this.matchSummary = {
      winner,
      blueScore: this.blueScore,
      redScore: this.redScore,
      playerEliminations: this.playerEliminations,
      playerHits: this.playerHits,
      shotsFired: this.shotsFired,
      goldEarned: totalGold,
      elimGold: this.sessionGoldEarned,
      matchBonusGold,
      arenaId: 'akdamar_van',
    };

    paintballAudio.stopNatureAmbience();
    paintballAudio.stopActionMusic();
    paintballAudio.playMatchEnd(winner === 'blue');
    this.onMatchComplete(this.matchSummary);
    this.emitHud();
  }

  // ============================================================================
  // GEOMETRY QUERIES
  // ============================================================================
  private getCrouchOffsetY(f: FighterRuntime): number {
    return f.crouchAmt * f.spec.crouchDropFrac * this.stageH;
  }

  private getWaistWorld(f: FighterRuntime): [number, number] {
    const scale = this.stageW / 1920;
    const bob = Math.abs(Math.sin(f.walkPhase)) * Math.min(1, Math.abs(f.vx) / (140 * scale)) * 5 * scale;
    return [
      f.spec.waistPivot[0] * this.stageW + f.dx,
      f.spec.waistPivot[1] * this.stageH + this.getCrouchOffsetY(f) - bob,
    ];
  }

  private getShoulderWorld(f: FighterRuntime): [number, number] {
    const scale = this.stageW / 1920;
    const bob = Math.abs(Math.sin(f.walkPhase)) * Math.min(1, Math.abs(f.vx) / (140 * scale)) * 5 * scale;
    const breath = Math.sin(f.breathPhase) * 2 * scale;
    return [
      f.spec.shoulderPivot[0] * this.stageW + f.dx,
      f.spec.shoulderPivot[1] * this.stageH + this.getCrouchOffsetY(f) - bob + breath,
    ];
  }

  private getMuzzleWorld(f: FighterRuntime): [number, number] {
    const scale = this.stageW / 1920;
    const [sx, sy] = this.getShoulderWorld(f);
    const localDx = (f.spec.muzzleTip[0] - f.spec.shoulderPivot[0]) * this.stageW;
    const localDy = (f.spec.muzzleTip[1] - f.spec.shoulderPivot[1]) * this.stageH;
    const cos = Math.cos(f.aimAngle);
    const sin = Math.sin(f.aimAngle);
    const rx = localDx * cos - localDy * sin;
    const ry = localDx * sin + localDy * cos;
    return [sx + rx - f.recoil * 10 * scale * f.spec.facing, sy + ry];
  }

  private getTargetCenter(f: FighterRuntime): [number, number] {
    const [sx, sy] = this.getShoulderWorld(f);
    return [sx, sy + 20 * (this.stageH / 1072)];
  }

  private isPointOnFighter(sx: number, sy: number, f: FighterRuntime): boolean {
    if (!f.alive) return false;
    const dropY = this.getCrouchOffsetY(f);
    const padX = 16 * (this.stageW / 1920);
    const x0 = f.spec.bbox[0] * this.stageW + f.dx + padX;
    const x1 = f.spec.bbox[2] * this.stageW + f.dx - padX;
    const y0 = f.spec.bbox[1] * this.stageH + dropY + 6;
    const y1 = f.spec.bbox[3] * this.stageH + dropY * 0.45 - 8;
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

    // 3. Depth-sorted photorealistic fighters + tightly cropped foreground bunkers!
    const fL1 = this.fighters[0];
    const fL2 = this.fighters[1];
    const fR1 = this.fighters[2];
    const fR2 = this.fighters[3];

    if (fR2) this.renderArticulatedFighter(ctx, fR2);
    if (fR1 && fR1.crouchAmt > 0.35) this.renderArticulatedFighter(ctx, fR1);
    if (fL2 && fL2.crouchAmt > 0.42) this.renderArticulatedFighter(ctx, fL2);

    const tallOcc = this.occluders.get('tallInflatable');
    if (tallOcc) ctx.drawImage(tallOcc.canvas, tallOcc.x, tallOcc.y);

    const bigOcc = this.occluders.get('bigInflatable');
    if (bigOcc && fL2 && fL2.crouchAmt > 0.42) {
      ctx.drawImage(bigOcc.canvas, bigOcc.x, bigOcc.y);
    }

    const crateOcc = this.occluders.get('oliveCrates');
    if (crateOcc) ctx.drawImage(crateOcc.canvas, crateOcc.x, crateOcc.y);

    // Bounded max-30 fading glossy paint splatters
    this.renderSplatters(ctx);

    if (fR1 && fR1.crouchAmt <= 0.35) this.renderArticulatedFighter(ctx, fR1);
    if (fL1) this.renderArticulatedFighter(ctx, fL1);
    if (fL2 && fL2.crouchAmt <= 0.42) this.renderArticulatedFighter(ctx, fL2);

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
    const moveSpd = Math.min(1, Math.abs(f.vx) / (160 * scale));
    const stride = Math.sin(f.walkPhase) * moveSpd;
    const stepBob = Math.abs(Math.cos(f.walkPhase)) * moveSpd * 6 * scale;
    const breath = Math.sin(f.breathPhase) * 2 * scale;
    const dropY = this.getCrouchOffsetY(f);
    const leanRad =
      clamp(f.vx / (260 * scale), -1, 1) * 0.06 +
      f.crouchAmt * 0.07 * spec.facing -
      f.flinch * 0.075 * spec.facing;

    const footX = spec.footPivot[0] * sw + f.dx;
    const footY = spec.footPivot[1] * sh;
    const waistX = spec.waistPivot[0] * sw + f.dx;
    const waistY = spec.waistPivot[1] * sh + dropY - stepBob;
    const shoulderX = spec.shoulderPivot[0] * sw + f.dx;
    const shoulderY = spec.shoulderPivot[1] * sh + dropY - stepBob + breath;

    // 1. Flat fast elliptical contact shadow (no shadowBlur!)
    if (spec.id !== 'R2') {
      ctx.fillStyle = 'rgba(18, 22, 16, 0.34)';
      ctx.beginPath();
      ctx.ellipse(
        footX,
        footY - 3 * scale,
        (spec.id === 'L2' ? 92 : 60) * scale * (1 + f.crouchAmt * 0.1),
        14 * scale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    if (this.gameState === 'PLAYING' && spec.id === this.activeBlueId) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
      ctx.lineWidth = 3 * scale;
      ctx.beginPath();
      ctx.ellipse(footX, footY - 3 * scale, (spec.id === 'L2' ? 90 : 58) * scale, 16 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2. Legs
    ctx.save();
    ctx.translate(footX, footY);
    ctx.transform(1 + f.crouchAmt * 0.05, 0, stride * 0.05, 1 - f.crouchAmt * 0.24, 0, -stepBob * 0.38);
    ctx.drawImage(
      f.legsCanvas,
      f.originX - spec.footPivot[0] * sw,
      f.originY - spec.footPivot[1] * sh
    );
    ctx.restore();

    // 3. Torso + Head + Body Paint Stains
    ctx.save();
    ctx.translate(waistX, waistY);
    ctx.rotate(leanRad);
    ctx.drawImage(
      f.torsoCanvas,
      f.originX - spec.waistPivot[0] * sw,
      f.originY - spec.waistPivot[1] * sh
    );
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
      shoulderX - f.recoil * 10 * scale * spec.facing,
      shoulderY - f.recoil * 2.5 * scale
    );
    ctx.rotate(f.aimAngle + leanRad * 0.45 - f.recoil * 0.06 * spec.facing);
    ctx.drawImage(
      f.weaponCanvas,
      f.originX - spec.shoulderPivot[0] * sw,
      f.originY - spec.shoulderPivot[1] * sh
    );
    ctx.restore();

    // 5. Fast layered muzzle flash (zero radial gradients!)
    if (f.muzzleFlash > 0.05) {
      const [mx, my] = this.getMuzzleWorld(f);
      const r = (12 + f.muzzleFlash * 16) * scale;
      ctx.fillStyle = 'rgba(253, 224, 71, 0.42)';
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 240, 0.92)';
      ctx.beginPath();
      ctx.arc(mx, my, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Clean minimalist HP pips & active label
    if (this.gameState === 'PLAYING') {
      const headTopY = spec.bbox[1] * sh + dropY - stepBob - 20 * scale;
      const centerX = spec.waistPivot[0] * sw + f.dx;
      const isPlayer = spec.id === this.activeBlueId;

      const pipW = 13 * scale;
      const pipGap = 3.5 * scale;
      const totalW = f.maxHp * pipW + (f.maxHp - 1) * pipGap;
      const startX = centerX - totalW * 0.5;

      if (isPlayer) {
        ctx.font = `800 ${Math.round(15 * scale)}px "Barlow Condensed", sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5 * scale;
        ctx.strokeStyle = 'rgba(6, 12, 18, 0.88)';
        ctx.strokeText('MAVİ · SEN', centerX, headTopY - 10 * scale);
        ctx.fillStyle = '#38BDF8';
        ctx.fillText('MAVİ · SEN', centerX, headTopY - 10 * scale);
      } else if (spec.team === 'blue') {
        ctx.font = `700 ${Math.round(13 * scale)}px "Barlow Condensed", sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 3 * scale;
        ctx.strokeStyle = 'rgba(6, 12, 18, 0.85)';
        ctx.strokeText('MAVİ TAKIM', centerX, headTopY - 10 * scale);
        ctx.fillStyle = '#7DD3FC';
        ctx.fillText('MAVİ TAKIM', centerX, headTopY - 10 * scale);
      } else {
        ctx.font = `700 ${Math.round(13 * scale)}px "Barlow Condensed", sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 3 * scale;
        ctx.strokeStyle = 'rgba(6, 12, 18, 0.85)';
        ctx.strokeText('KIRMIZI', centerX, headTopY - 10 * scale);
        ctx.fillStyle = '#F87171';
        ctx.fillText('KIRMIZI', centerX, headTopY - 10 * scale);
      }

      for (let i = 0; i < f.maxHp; i++) {
        const px = startX + i * (pipW + pipGap);
        ctx.fillStyle = 'rgba(8, 14, 20, 0.72)';
        ctx.fillRect(px - 1, headTopY - 1, pipW + 2, 6.5 * scale);
        ctx.fillStyle =
          i < f.hp
            ? spec.team === 'blue'
              ? '#38BDF8'
              : '#F87171'
            : 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(px, headTopY, pipW, 4.5 * scale);
      }

      if (f.reloadTimer > 0) {
        ctx.font = `700 ${Math.round(12 * scale)}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FCD34D';
        ctx.fillText('DOLUYOR...', centerX, headTopY - 24 * scale);
      }
    }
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
      pointerLocked: false,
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
