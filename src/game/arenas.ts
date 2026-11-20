import {
  ArenaDef,
  ArenaId,
  PaintSkinId,
  PaintSkinSpec,
  TeamId,
  UpgradeLevels,
  WeaponId,
  WeaponSpec,
} from './types';

export const WORLD_WIDTH = 1400;
export const WORLD_HEIGHT = 840;
export const WALL_THICKNESS = 48;
export const START_BOX_WIDTH = 96;
export const BASE_HOPPER_SIZE = 200;
export const MAX_UPGRADE_LEVEL = 5;

export const TEAM_PALETTE: Record<
  TeamId,
  {
    name: string;
    paint: string;
    paintLight: string;
    paintDark: string;
    jersey: string;
    jerseyAccent: string;
    visor: string;
  }
> = {
  blue: {
    name: 'Mavi Takım',
    paint: '#00E5FF',
    paintLight: '#67E8F9',
    paintDark: '#0891B2',
    jersey: '#1D4E89',
    jerseyAccent: '#38BDF8',
    visor: '#E0F2FE',
  },
  red: {
    name: 'Kırmızı Takım',
    paint: '#FF6A14',
    paintLight: '#FDBA74',
    paintDark: '#C2410C',
    jersey: '#9E1B1B',
    jerseyAccent: '#EF4444',
    visor: '#FEE2E2',
  },
};

export const PAINT_SKINS: Record<PaintSkinId, PaintSkinSpec> = {
  cobalt: {
    id: 'cobalt',
    name: 'Elektrik Camgöbeği',
    cost: 0,
    paint: '#00E5FF',
    paintLight: '#67E8F9',
    paintDark: '#0891B2',
  },
  aqua: {
    id: 'aqua',
    name: 'Elektrik Turkuaz',
    cost: 120,
    paint: '#06B6D4',
    paintLight: '#67E8F9',
    paintDark: '#0E7490',
  },
  emerald: {
    id: 'emerald',
    name: 'Neon Yeşil',
    cost: 180,
    paint: '#22C55E',
    paintLight: '#86EFAC',
    paintDark: '#15803D',
  },
  gold: {
    id: 'gold',
    name: 'Altın Sarısı',
    cost: 240,
    paint: '#EAB308',
    paintLight: '#FDE047',
    paintDark: '#A16207',
  },
  violet: {
    id: 'violet',
    name: 'Mor Fırtına',
    cost: 320,
    paint: '#A855F7',
    paintLight: '#D8B4FE',
    paintDark: '#7E22CE',
  },
};

export const PAINT_SKIN_LIST: PaintSkinSpec[] = [
  PAINT_SKINS.cobalt,
  PAINT_SKINS.aqua,
  PAINT_SKINS.emerald,
  PAINT_SKINS.gold,
  PAINT_SKINS.violet,
];

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  standard: {
    id: 'standard',
    name: 'Standart İşaretçi',
    shortDesc: 'Dengeli hız · Hassas isabet',
    cost: 0,
    fireInterval: 0.165,
    projectileSpeed: 760,
    pellets: 1,
    spreadRad: 0.045,
    reloadTime: 1.05,
    moveSpeedMult: 1.0,
    damage: 1,
    ballRadius: 5.2,
    range: 760,
  },
  sniper: {
    id: 'sniper',
    name: 'Keskin Namlu',
    shortDesc: 'Yüksek hız · Uzun menzil',
    cost: 220,
    fireInterval: 0.34,
    projectileSpeed: 1060,
    pellets: 1,
    spreadRad: 0.012,
    reloadTime: 1.15,
    moveSpeedMult: 0.96,
    damage: 2,
    ballRadius: 5.6,
    range: 1050,
  },
  scatter: {
    id: 'scatter',
    name: 'Pompalı Dağıtıcı',
    shortDesc: '3 boya yelpazesi · Yakın baskı',
    cost: 350,
    fireInterval: 0.36,
    projectileSpeed: 680,
    pellets: 3,
    spreadRad: 0.21,
    reloadTime: 1.2,
    moveSpeedMult: 1.0,
    damage: 1,
    ballRadius: 4.8,
    range: 460,
  },
  dual: {
    id: 'dual',
    name: 'Çift Namlulu Silah',
    shortDesc: 'Paralel çift atış · Yüksek baskı',
    cost: 420,
    fireInterval: 0.2,
    projectileSpeed: 780,
    pellets: 2,
    dualBarrels: true,
    spreadRad: 0.036,
    reloadTime: 1.15,
    moveSpeedMult: 0.98,
    damage: 1,
    ballRadius: 4.9,
    range: 740,
  },
};

export const WEAPON_LIST: WeaponSpec[] = [
  WEAPONS.standard,
  WEAPONS.sniper,
  WEAPONS.scatter,
  WEAPONS.dual,
];

export function getUpgradeCost(level: number): number {
  const costs = [60, 110, 175, 250, 340];
  return costs[Math.min(level, costs.length - 1)] ?? 340;
}

export function getUpgradedHopper(upgrades: UpgradeLevels): number {
  return BASE_HOPPER_SIZE + upgrades.ammoCap * 25;
}

export function getUpgradedFireRateMult(upgrades: UpgradeLevels): number {
  return 1 + upgrades.fireRate * 0.1;
}

export function getUpgradedMoveSpeedMult(upgrades: UpgradeLevels): number {
  return 1 + upgrades.moveSpeed * 0.065;
}

// 5 Progressive Arenas: Realistic Outdoor Wilderness & Tactical Paintball Grounds
const TRAINING_YARD: ArenaDef = {
  id: 'training_yard',
  levelNumber: 1,
  name: '1. Orman Paintball Parkı',
  difficultyLabel: 'Kolay',
  subtitle: 'Güneşli orman açıklığı · Ahşap paletler, paslı variller, beton bloklar ve şişme siperler',
  targetScore: 25,
  matchDurationSec: 300,
  winGoldBonus: 100,
  aiAimJitter: 0.16,
  aiReactionTime: 0.4,
  aiFireRateMult: 0.7,
  aiSpeedMult: 0.86,
  aiDodgeSkill: 0.28,
  worldWidth: WORLD_WIDTH,
  worldHeight: WORLD_HEIGHT,
  theme: {
    floorPrimary: '#8E7D5C',
    floorStripe: '#7A6C4F',
    wallColor: '#2B2B28',
    wallTop: '#42423D',
    wallBorder: '#1A1A18',
    chalkLine: 'rgba(236, 230, 206, 0.22)',
    bunkerFill: '#E5C43B',
    bunkerTop: '#F0D55E',
    bunkerStroke: '#224C94',
    bunkerAccent: '#2859A8',
    ambientShadow: 'rgba(14, 22, 10, 0.46)',
    surfaceType: 'woodland',
  },
  bunkers: [
    // Center clearing: Yellow/Blue tournament inflatable bunkers + concrete slab + weathered drums + low tubes
    { id: 't_c1', kind: 'rect', x: 700, y: 420, w: 68, h: 68, rotation: 0.08, heightFactor: 30, tall: true, accentColor: '#2859A8' },
    { id: 't_c2', kind: 'dorito', x: 700, y: 210, w: 72, h: 72, rotation: 0.15, heightFactor: 28, tall: true, accentColor: '#2859A8' },
    { id: 't_c3', kind: 'dorito', x: 700, y: 630, w: 72, h: 72, rotation: -0.15, heightFactor: 28, tall: true, accentColor: '#2859A8' },
    { id: 't_c4', kind: 'snake', x: 700, y: 108, w: 96, h: 36, rotation: 0.05, heightFactor: 16, tall: false, accentColor: '#2859A8' },
    { id: 't_c5', kind: 'snake', x: 700, y: 732, w: 96, h: 36, rotation: -0.05, heightFactor: 16, tall: false, accentColor: '#2859A8' },

    // Left (Blue) side — stacked wooden shipping pallets, rusty & blue oil drums, concrete blocks, inflatable bunkers
    { id: 't_l1', kind: 'crate', x: 295, y: 395, w: 58, h: 96, rotation: 0.14, heightFactor: 24, tall: true },
    { id: 't_l2', kind: 'barrel', x: 350, y: 505, w: 54, h: 54, heightFactor: 22, tall: false },
    { id: 't_l3', kind: 'concrete', x: 475, y: 270, w: 66, h: 38, rotation: 0.22, heightFactor: 24, tall: true },
    { id: 't_l4', kind: 'crate', x: 475, y: 585, w: 68, h: 64, rotation: -0.16, heightFactor: 24, tall: true },
    { id: 't_l5', kind: 'barrel', x: 565, y: 420, w: 54, h: 54, heightFactor: 22, tall: false },
    { id: 't_l6', kind: 'rect', x: 365, y: 160, w: 66, h: 60, rotation: 0.24, heightFactor: 28, tall: true, accentColor: '#2859A8' },
    { id: 't_l7', kind: 'concrete', x: 365, y: 685, w: 74, h: 36, rotation: -0.22, heightFactor: 23, tall: true },

    // Right (Red) side — balanced tactical mirror
    { id: 't_r1', kind: 'crate', x: 1105, y: 445, w: 58, h: 96, rotation: -0.14, heightFactor: 24, tall: true },
    { id: 't_r2', kind: 'barrel', x: 1050, y: 335, w: 54, h: 54, heightFactor: 22, tall: false },
    { id: 't_r3', kind: 'concrete', x: 925, y: 270, w: 66, h: 38, rotation: -0.22, heightFactor: 24, tall: true },
    { id: 't_r4', kind: 'crate', x: 925, y: 585, w: 68, h: 64, rotation: 0.16, heightFactor: 24, tall: true },
    { id: 't_r5', kind: 'barrel', x: 835, y: 420, w: 54, h: 54, heightFactor: 22, tall: false },
    { id: 't_r6', kind: 'rect', x: 1035, y: 160, w: 66, h: 60, rotation: -0.24, heightFactor: 28, tall: true, accentColor: '#2859A8' },
    { id: 't_r7', kind: 'concrete', x: 1035, y: 685, w: 74, h: 36, rotation: 0.22, heightFactor: 23, tall: true },
  ],
  powerUpSpawns: [
    { x: 700, y: 315 },
    { x: 700, y: 525 },
    { x: 560, y: 140 },
    { x: 840, y: 700 },
  ],
};

const PRO_SPEEDBALL: ArenaDef = {
  id: 'pro_speedball',
  levelNumber: 2,
  name: '2. Yayla Turnuva Sahası',
  difficultyLabel: 'Orta',
  subtitle: 'Orman eteğinde turnuva sahası · Sarı-mavi şişme siperler, paletler ve variller',
  targetScore: 25,
  matchDurationSec: 300,
  winGoldBonus: 140,
  aiAimJitter: 0.12,
  aiReactionTime: 0.3,
  aiFireRateMult: 0.84,
  aiSpeedMult: 0.93,
  aiDodgeSkill: 0.4,
  worldWidth: WORLD_WIDTH,
  worldHeight: WORLD_HEIGHT,
  theme: {
    floorPrimary: '#526B38',
    floorStripe: '#4A6232',
    wallColor: '#2B2B28',
    wallTop: '#42423D',
    wallBorder: '#1A1A18',
    chalkLine: 'rgba(241, 245, 229, 0.26)',
    bunkerFill: '#E5C43B',
    bunkerTop: '#F0D55E',
    bunkerStroke: '#224C94',
    bunkerAccent: '#2859A8',
    ambientShadow: 'rgba(10, 22, 10, 0.44)',
    surfaceType: 'turf',
  },
  bunkers: [
    { id: 'p_cx', kind: 'rock', x: 700, y: 420, w: 76, h: 76, rotation: Math.PI / 4, heightFactor: 30, tall: true },
    { id: 'p_ct', kind: 'circle', x: 700, y: 195, w: 66, h: 66, heightFactor: 26, tall: true, accentColor: '#EAB308' },
    { id: 'p_cb', kind: 'log', x: 700, y: 660, w: 120, h: 38, rotation: 0, heightFactor: 18, tall: false },

    // Left
    { id: 'p_lb', kind: 'rect', x: 290, y: 420, w: 46, h: 112, rotation: 0, heightFactor: 28, tall: true },
    { id: 'p_ld1', kind: 'dorito', x: 430, y: 215, w: 68, h: 68, rotation: -0.35, heightFactor: 24, tall: true, accentColor: '#EAB308' },
    { id: 'p_ld2', kind: 'crate', x: 550, y: 130, w: 56, h: 56, rotation: 0.25, heightFactor: 22, tall: true },
    { id: 'p_lm', kind: 'rock', x: 495, y: 420, w: 62, h: 62, heightFactor: 26, tall: true },
    { id: 'p_ls1', kind: 'log', x: 415, y: 615, w: 104, h: 36, rotation: 0.16, heightFactor: 16, tall: false },
    { id: 'p_ls2', kind: 'crate', x: 545, y: 710, w: 60, h: 48, rotation: 0, heightFactor: 20, tall: true },

    // Right
    { id: 'p_rb', kind: 'rect', x: 1110, y: 420, w: 46, h: 112, rotation: 0, heightFactor: 28, tall: true },
    { id: 'p_rd1', kind: 'dorito', x: 970, y: 215, w: 68, h: 68, rotation: Math.PI + 0.35, heightFactor: 24, tall: true, accentColor: '#EAB308' },
    { id: 'p_rd2', kind: 'crate', x: 850, y: 130, w: 56, h: 56, rotation: -0.25, heightFactor: 22, tall: true },
    { id: 'p_rm', kind: 'rock', x: 905, y: 420, w: 62, h: 62, heightFactor: 26, tall: true },
    { id: 'p_rs1', kind: 'log', x: 985, y: 615, w: 104, h: 36, rotation: -0.16, heightFactor: 16, tall: false },
    { id: 'p_rs2', kind: 'crate', x: 855, y: 710, w: 60, h: 48, rotation: 0, heightFactor: 20, tall: true },
  ],
  powerUpSpawns: [
    { x: 700, y: 305 },
    { x: 700, y: 535 },
    { x: 700, y: 740 },
  ],
};

const WOODLAND_FORT: ArenaDef = {
  id: 'woodland_fort',
  levelNumber: 3,
  name: '3. Orman Karargahı',
  difficultyLabel: 'Orta-Zor',
  subtitle: 'Sık orman barikatları, kütük siperler ve kaya geçitleri',
  targetScore: 25,
  matchDurationSec: 300,
  winGoldBonus: 180,
  aiAimJitter: 0.09,
  aiReactionTime: 0.24,
  aiFireRateMult: 0.96,
  aiSpeedMult: 0.98,
  aiDodgeSkill: 0.56,
  worldWidth: WORLD_WIDTH,
  worldHeight: WORLD_HEIGHT,
  theme: {
    floorPrimary: '#3B482E',
    floorStripe: '#435234',
    wallColor: '#3B2818',
    wallTop: '#543A24',
    wallBorder: '#1E140B',
    chalkLine: 'rgba(226, 232, 206, 0.2)',
    bunkerFill: '#475544',
    bunkerTop: '#5F6F5B',
    bunkerStroke: '#1E291B',
    bunkerAccent: '#84CC16',
    ambientShadow: 'rgba(15, 18, 10, 0.48)',
    surfaceType: 'woodland',
  },
  bunkers: [
    { id: 'w_ct', kind: 'log', x: 700, y: 305, w: 120, h: 40, rotation: 0.06, heightFactor: 26, tall: true },
    { id: 'w_cb', kind: 'log', x: 700, y: 535, w: 120, h: 40, rotation: -0.06, heightFactor: 26, tall: true },
    { id: 'w_tt', kind: 'rock', x: 700, y: 135, w: 68, h: 68, heightFactor: 26, tall: true },
    { id: 'w_tb', kind: 'rock', x: 700, y: 705, w: 68, h: 68, heightFactor: 26, tall: true },

    // Left
    { id: 'w_l1', kind: 'crate', x: 320, y: 265, w: 48, h: 112, rotation: -0.2, heightFactor: 24, tall: true },
    { id: 'w_l2', kind: 'crate', x: 320, y: 575, w: 48, h: 112, rotation: 0.2, heightFactor: 24, tall: true },
    { id: 'w_l3', kind: 'barrel', x: 485, y: 420, w: 56, h: 56, heightFactor: 24, tall: false },
    { id: 'w_l4', kind: 'log', x: 525, y: 195, w: 96, h: 36, rotation: 0.28, heightFactor: 16, tall: false },
    { id: 'w_l5', kind: 'log', x: 525, y: 645, w: 96, h: 36, rotation: -0.28, heightFactor: 16, tall: false },

    // Right
    { id: 'w_r1', kind: 'crate', x: 1080, y: 265, w: 48, h: 112, rotation: 0.2, heightFactor: 24, tall: true },
    { id: 'w_r2', kind: 'crate', x: 1080, y: 575, w: 48, h: 112, rotation: -0.2, heightFactor: 24, tall: true },
    { id: 'w_r3', kind: 'barrel', x: 915, y: 420, w: 56, h: 56, heightFactor: 24, tall: false },
    { id: 'w_r4', kind: 'log', x: 875, y: 195, w: 96, h: 36, rotation: -0.28, heightFactor: 16, tall: false },
    { id: 'w_r5', kind: 'log', x: 875, y: 645, w: 96, h: 36, rotation: 0.28, heightFactor: 16, tall: false },
  ],
  powerUpSpawns: [
    { x: 700, y: 420 },
    { x: 560, y: 420 },
    { x: 840, y: 420 },
  ],
};

const CQB_HANGAR: ArenaDef = {
  id: 'cqb_hangar',
  levelNumber: 4,
  name: '4. Terk Edilmiş Depo',
  difficultyLabel: 'Zor',
  subtitle: 'Sıkı konteyner koridorları ve yakın çatışma',
  targetScore: 28,
  matchDurationSec: 300,
  winGoldBonus: 220,
  aiAimJitter: 0.068,
  aiReactionTime: 0.19,
  aiFireRateMult: 1.06,
  aiSpeedMult: 1.03,
  aiDodgeSkill: 0.72,
  worldWidth: WORLD_WIDTH,
  worldHeight: WORLD_HEIGHT,
  theme: {
    floorPrimary: '#272F3A',
    floorStripe: '#2D3642',
    wallColor: '#181E27',
    wallTop: '#2B3442',
    wallBorder: '#0B0F15',
    chalkLine: 'rgba(250, 204, 21, 0.28)',
    bunkerFill: '#334155',
    bunkerTop: '#475569',
    bunkerStroke: '#0F172A',
    bunkerAccent: '#F59E0B',
    ambientShadow: 'rgba(7, 10, 15, 0.52)',
    surfaceType: 'concrete',
  },
  bunkers: [
    { id: 'h_c1', kind: 'concrete', x: 700, y: 420, w: 50, h: 146, rotation: 0, heightFactor: 32, tall: true },
    { id: 'h_c2', kind: 'crate', x: 700, y: 165, w: 112, h: 46, rotation: 0, heightFactor: 26, tall: true },
    { id: 'h_c3', kind: 'crate', x: 700, y: 675, w: 112, h: 46, rotation: 0, heightFactor: 26, tall: true },

    // Left
    { id: 'h_l1', kind: 'concrete', x: 305, y: 420, w: 48, h: 120, rotation: 0, heightFactor: 28, tall: true },
    { id: 'h_l2', kind: 'crate', x: 465, y: 245, w: 94, h: 48, rotation: 0, heightFactor: 24, tall: true },
    { id: 'h_l3', kind: 'crate', x: 465, y: 595, w: 94, h: 48, rotation: 0, heightFactor: 24, tall: true },
    { id: 'h_l4', kind: 'barrel', x: 560, y: 420, w: 54, h: 54, heightFactor: 20, tall: false },
    { id: 'h_l5', kind: 'dorito', x: 355, y: 175, w: 56, h: 56, rotation: 0.4, heightFactor: 22, tall: true },
    { id: 'h_l6', kind: 'dorito', x: 355, y: 665, w: 56, h: 56, rotation: -0.4, heightFactor: 22, tall: true },

    // Right
    { id: 'h_r1', kind: 'concrete', x: 1095, y: 420, w: 48, h: 120, rotation: 0, heightFactor: 28, tall: true },
    { id: 'h_r2', kind: 'crate', x: 935, y: 245, w: 94, h: 48, rotation: 0, heightFactor: 24, tall: true },
    { id: 'h_r3', kind: 'crate', x: 935, y: 595, w: 94, h: 48, rotation: 0, heightFactor: 24, tall: true },
    { id: 'h_r4', kind: 'barrel', x: 840, y: 420, w: 54, h: 54, heightFactor: 20, tall: false },
    { id: 'h_r5', kind: 'dorito', x: 1045, y: 175, w: 56, h: 56, rotation: Math.PI - 0.4, heightFactor: 22, tall: true },
    { id: 'h_r6', kind: 'dorito', x: 1045, y: 665, w: 56, h: 56, rotation: Math.PI + 0.4, heightFactor: 22, tall: true },
  ],
  powerUpSpawns: [
    { x: 700, y: 275 },
    { x: 700, y: 565 },
    { x: 560, y: 140 },
    { x: 840, y: 700 },
  ],
};

const CHAMPIONS_DOME: ArenaDef = {
  id: 'champions_dome',
  levelNumber: 5,
  name: '5. Alacakaranlık Zirvesi',
  difficultyLabel: 'Uzman',
  subtitle: 'Dağ zirvesinde gün batımı · Uzman taktik mücadele ve en yüksek ödül',
  targetScore: 30,
  matchDurationSec: 300,
  winGoldBonus: 280,
  aiAimJitter: 0.045,
  aiReactionTime: 0.14,
  aiFireRateMult: 1.15,
  aiSpeedMult: 1.07,
  aiDodgeSkill: 0.88,
  worldWidth: WORLD_WIDTH,
  worldHeight: WORLD_HEIGHT,
  theme: {
    floorPrimary: '#32482D',
    floorStripe: '#3A5234',
    wallColor: '#2B2823',
    wallTop: '#423E36',
    wallBorder: '#151411',
    chalkLine: 'rgba(250, 224, 165, 0.25)',
    bunkerFill: '#33413B',
    bunkerTop: '#475951',
    bunkerStroke: '#141B18',
    bunkerAccent: '#F59E0B',
    ambientShadow: 'rgba(10, 14, 10, 0.5)',
    surfaceType: 'woodland',
  },
  bunkers: [
    // Master dense alpine ridge diamond + cross
    { id: 'd_c1', kind: 'rock', x: 700, y: 420, w: 78, h: 78, heightFactor: 32, tall: true },
    { id: 'd_c2', kind: 'dorito', x: 700, y: 225, w: 66, h: 66, rotation: Math.PI / 2, heightFactor: 26, tall: true, accentColor: '#F59E0B' },
    { id: 'd_c3', kind: 'dorito', x: 700, y: 615, w: 66, h: 66, rotation: -Math.PI / 2, heightFactor: 26, tall: true, accentColor: '#F59E0B' },
    { id: 'd_c4', kind: 'log', x: 700, y: 112, w: 116, h: 36, rotation: 0, heightFactor: 17, tall: false },
    { id: 'd_c5', kind: 'log', x: 700, y: 728, w: 116, h: 36, rotation: 0, heightFactor: 17, tall: false },

    // Left
    { id: 'd_l1', kind: 'concrete', x: 280, y: 315, w: 44, h: 92, rotation: -0.25, heightFactor: 28, tall: true },
    { id: 'd_l2', kind: 'concrete', x: 280, y: 525, w: 44, h: 92, rotation: 0.25, heightFactor: 28, tall: true },
    { id: 'd_l3', kind: 'rock', x: 445, y: 420, w: 66, h: 66, rotation: Math.PI / 4, heightFactor: 26, tall: true },
    { id: 'd_l4', kind: 'dorito', x: 485, y: 195, w: 64, h: 64, rotation: 0.2, heightFactor: 24, tall: true, accentColor: '#F59E0B' },
    { id: 'd_l5', kind: 'dorito', x: 485, y: 645, w: 64, h: 64, rotation: -0.2, heightFactor: 24, tall: true, accentColor: '#F59E0B' },
    { id: 'd_l6', kind: 'crate', x: 585, y: 315, w: 50, h: 50, rotation: 0, heightFactor: 22, tall: true },
    { id: 'd_l7', kind: 'crate', x: 585, y: 525, w: 50, h: 50, rotation: 0, heightFactor: 22, tall: true },

    // Right
    { id: 'd_r1', kind: 'concrete', x: 1120, y: 315, w: 44, h: 92, rotation: 0.25, heightFactor: 28, tall: true },
    { id: 'd_r2', kind: 'concrete', x: 1120, y: 525, w: 44, h: 92, rotation: -0.25, heightFactor: 28, tall: true },
    { id: 'd_r3', kind: 'rock', x: 955, y: 420, w: 66, h: 66, rotation: Math.PI / 4, heightFactor: 26, tall: true },
    { id: 'd_r4', kind: 'dorito', x: 915, y: 195, w: 64, h: 64, rotation: Math.PI - 0.2, heightFactor: 24, tall: true, accentColor: '#F59E0B' },
    { id: 'd_r5', kind: 'dorito', x: 915, y: 645, w: 64, h: 64, rotation: Math.PI + 0.2, heightFactor: 24, tall: true, accentColor: '#F59E0B' },
    { id: 'd_r6', kind: 'crate', x: 815, y: 315, w: 50, h: 50, rotation: 0, heightFactor: 22, tall: true },
    { id: 'd_r7', kind: 'crate', x: 815, y: 525, w: 50, h: 50, rotation: 0, heightFactor: 22, tall: true },
  ],
  powerUpSpawns: [
    { x: 700, y: 325 },
    { x: 700, y: 515 },
    { x: 565, y: 420 },
    { x: 835, y: 420 },
  ],
};

export const ARENAS: Record<ArenaId, ArenaDef> = {
  training_yard: TRAINING_YARD,
  pro_speedball: PRO_SPEEDBALL,
  woodland_fort: WOODLAND_FORT,
  cqb_hangar: CQB_HANGAR,
  champions_dome: CHAMPIONS_DOME,
};

export const ARENA_LIST: ArenaDef[] = [
  TRAINING_YARD,
  PRO_SPEEDBALL,
  WOODLAND_FORT,
  CQB_HANGAR,
  CHAMPIONS_DOME,
];

export const BLUE_NAMES = ['Sen', 'Demir', 'Kaya', 'Arda'];
export const RED_NAMES = ['Volkan', 'Kartal', 'Baran', 'Yavuz'];
