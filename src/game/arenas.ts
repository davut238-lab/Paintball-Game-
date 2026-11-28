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
    name: 'M4 Taktik Karabina',
    tierLabel: 'Dengeli',
    shortDesc: 'Dengeli atış hızı · Güvenilir isabet',
    cost: 0,
    fireInterval: 0.16,
    projectileSpeed: 780,
    pellets: 1,
    adsFov: 52,
    spreadRad: 0.042,
    reloadTime: 1.0,
    moveSpeedMult: 1.0,
    damage: 1,
    ballRadius: 5.2,
    range: 780,
  },
  smg: {
    id: 'smg',
    name: 'MP-9 Susturuculu SMG',
    tierLabel: 'Çok Atik',
    shortDesc: 'Ultra seri atış · Çok yüksek hareket çevikliği',
    cost: 0,
    fireInterval: 0.092,
    projectileSpeed: 740,
    pellets: 1,
    ammoMult: 1.25,
    adsFov: 56,
    spreadRad: 0.056,
    reloadTime: 0.88,
    moveSpeedMult: 1.12,
    damage: 1,
    ballRadius: 4.7,
    range: 620,
  },
  burst: {
    id: 'burst',
    name: 'Valkyrie 3\'lü Seri Tüfek',
    tierLabel: 'Gelişmiş Seri',
    shortDesc: 'Tek tetikte 3 hızlı mermi · Yüksek orta menzil gücü',
    cost: 0,
    fireInterval: 0.255,
    projectileSpeed: 930,
    pellets: 3,
    ammoMult: 1.15,
    adsFov: 48,
    spreadRad: 0.032,
    reloadTime: 1.05,
    moveSpeedMult: 1.02,
    damage: 1,
    ballRadius: 4.9,
    range: 880,
  },
  scatter: {
    id: 'scatter',
    name: 'M870 Pompalı Dağıtıcı',
    tierLabel: 'Yakın Baskı',
    shortDesc: '3 boya yelpazesi · Yakın çatışmada durdurucu güç',
    cost: 180,
    fireInterval: 0.34,
    projectileSpeed: 700,
    pellets: 3,
    adsFov: 56,
    spreadRad: 0.2,
    reloadTime: 1.12,
    moveSpeedMult: 1.02,
    damage: 1,
    ballRadius: 4.8,
    range: 490,
  },
  sniper: {
    id: 'sniper',
    name: 'M24 Keskin Nişancı',
    tierLabel: 'Uzun Menzil',
    shortDesc: 'Optik dürbün · 2x hasar · Yüksek namlu hızı',
    cost: 220,
    fireInterval: 0.32,
    projectileSpeed: 1080,
    pellets: 1,
    adsFov: 40,
    spreadRad: 0.011,
    reloadTime: 1.1,
    moveSpeedMult: 0.97,
    damage: 2,
    ballRadius: 5.6,
    range: 1060,
  },
  lmg: {
    id: 'lmg',
    name: 'Titan M249 Ağır Destek',
    tierLabel: 'Ağır Tarama',
    shortDesc: 'Çift tambur şarjör (+%85 mermi) · Kesintisiz baskı ateşi',
    cost: 280,
    fireInterval: 0.108,
    projectileSpeed: 820,
    pellets: 1,
    ammoMult: 1.85,
    adsFov: 50,
    spreadRad: 0.048,
    reloadTime: 1.38,
    moveSpeedMult: 0.93,
    damage: 1,
    ballRadius: 5.1,
    range: 820,
  },
  dual: {
    id: 'dual',
    name: 'Hydra Çift Namlulu',
    tierLabel: 'Çift Namlu',
    shortDesc: 'Paralel çift namlu · Anlık yüksek boya yoğunluğu',
    cost: 340,
    fireInterval: 0.19,
    projectileSpeed: 800,
    pellets: 2,
    dualBarrels: true,
    ammoMult: 1.3,
    adsFov: 52,
    spreadRad: 0.034,
    reloadTime: 1.1,
    moveSpeedMult: 0.99,
    damage: 1,
    ballRadius: 4.9,
    range: 760,
  },
  rail: {
    id: 'rail',
    name: 'Apex MK-II Magnetik DMR',
    tierLabel: 'İleri Teknoloji',
    shortDesc: 'Manyetik hızlandırıcı namlu · Lazer hassasiyet · 2x hasar',
    cost: 380,
    fireInterval: 0.25,
    projectileSpeed: 1280,
    pellets: 1,
    ammoMult: 1.1,
    adsFov: 42,
    spreadRad: 0.007,
    reloadTime: 1.02,
    moveSpeedMult: 1.0,
    damage: 2,
    ballRadius: 5.4,
    range: 1150,
  },
};

export const WEAPON_LIST: WeaponSpec[] = [
  WEAPONS.standard,
  WEAPONS.smg,
  WEAPONS.burst,
  WEAPONS.lmg,
  WEAPONS.rail,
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

// 5 Progressive Arenas: Authentic Turkish Pine-Forest & Tactical Outdoor Paintball Parks
const TRAINING_YARD: ArenaDef = {
  id: 'training_yard',
  levelNumber: 3,
  name: '3. Çam Ormanı Paintball Parkı',
  difficultyLabel: 'Kolay',
  subtitle: 'Doğal çam korusu · Ahşap kulübeler, kablo makaraları, boyalı tahta siperler ve variller',
  targetScore: 25,
  matchDurationSec: 300,
  winGoldBonus: 100,
  aiAimJitter: 0.15,
  aiReactionTime: 0.42,
  aiFireRateMult: 0.72,
  aiSpeedMult: 0.88,
  aiDodgeSkill: 0.25,
  worldWidth: WORLD_WIDTH,
  worldHeight: WORLD_HEIGHT,
  theme: {
    floorPrimary: '#6E5038',
    floorStripe: '#5E442F',
    wallColor: '#1E2D22',
    wallTop: '#2F4234',
    wallBorder: '#141E17',
    chalkLine: 'rgba(220, 205, 175, 0.14)',
    bunkerFill: '#B6C47E',
    bunkerTop: '#C9D692',
    bunkerStroke: '#4D4534',
    bunkerAccent: '#8DA355',
    ambientShadow: 'rgba(14, 18, 10, 0.48)',
    surfaceType: 'woodland',
  },
  bunkers: [
    // Center clearing: Wooden cable spools with brushwood camo, weathered drums & tire stack
    { id: 't_c1', kind: 'spool', x: 700, y: 420, w: 94, h: 52, rotation: 0.08, heightFactor: 20, tall: false },
    { id: 't_c2', kind: 'hut', x: 700, y: 200, w: 82, h: 82, rotation: 0.12, heightFactor: 32, tall: true },
    { id: 't_c3', kind: 'hut', x: 700, y: 640, w: 82, h: 82, rotation: -0.12, heightFactor: 32, tall: true },
    { id: 't_c4', kind: 'tires', x: 700, y: 98, w: 96, h: 36, rotation: 0.04, heightFactor: 18, tall: false },
    { id: 't_c5', kind: 'tires', x: 700, y: 742, w: 96, h: 36, rotation: -0.04, heightFactor: 18, tall: false },

    // Left (Blue) woodland clearing — paint-splattered plank shields, gabled huts, cable spools & steel drums
    { id: 't_l1', kind: 'shield', x: 280, y: 390, w: 34, h: 78, rotation: 0.12, heightFactor: 26, tall: true },
    { id: 't_l2', kind: 'barrel', x: 355, y: 525, w: 46, h: 46, heightFactor: 20, tall: false },
    { id: 't_l3', kind: 'hut', x: 465, y: 255, w: 82, h: 82, rotation: 0.2, heightFactor: 32, tall: true },
    { id: 't_l4', kind: 'shield', x: 470, y: 595, w: 34, h: 78, rotation: -0.18, heightFactor: 26, tall: true },
    { id: 't_l5', kind: 'spool', x: 565, y: 430, w: 72, h: 46, rotation: -0.25, heightFactor: 19, tall: false },
    { id: 't_l6', kind: 'shield', x: 345, y: 155, w: 34, h: 74, rotation: 0.24, heightFactor: 26, tall: true },
    { id: 't_l7', kind: 'tires', x: 345, y: 695, w: 84, h: 36, rotation: -0.18, heightFactor: 19, tall: false },

    // Right (Red) woodland clearing — balanced tactical mirror
    { id: 't_r1', kind: 'shield', x: 1120, y: 450, w: 34, h: 78, rotation: -0.12, heightFactor: 26, tall: true },
    { id: 't_r2', kind: 'barrel', x: 1045, y: 315, w: 46, h: 46, heightFactor: 20, tall: false },
    { id: 't_r3', kind: 'hut', x: 935, y: 585, w: 82, h: 82, rotation: Math.PI + 0.2, heightFactor: 32, tall: true },
    { id: 't_r4', kind: 'shield', x: 930, y: 245, w: 34, h: 78, rotation: 0.18, heightFactor: 26, tall: true },
    { id: 't_r5', kind: 'spool', x: 835, y: 410, w: 72, h: 46, rotation: 0.25, heightFactor: 19, tall: false },
    { id: 't_r6', kind: 'shield', x: 1055, y: 685, w: 34, h: 74, rotation: -0.24, heightFactor: 26, tall: true },
    { id: 't_r7', kind: 'tires', x: 1055, y: 145, w: 84, h: 36, rotation: 0.18, heightFactor: 19, tall: false },

    // Authentic tall slender pine trees growing right inside the forest playfield (whitewashed lower trunks!)
    { id: 't_tr1', kind: 'tree', x: 240, y: 225, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 't_tr2', kind: 'tree', x: 255, y: 615, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 't_tr3', kind: 'tree', x: 430, y: 410, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 't_tr4', kind: 'tree', x: 565, y: 165, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 't_tr5', kind: 'tree', x: 575, y: 685, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 't_tr6', kind: 'tree', x: 645, y: 320, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 't_tr7', kind: 'tree', x: 755, y: 520, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 't_tr8', kind: 'tree', x: 835, y: 165, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 't_tr9', kind: 'tree', x: 825, y: 685, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 't_tr10', kind: 'tree', x: 970, y: 430, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 't_tr11', kind: 'tree', x: 1160, y: 225, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 't_tr12', kind: 'tree', x: 1145, y: 615, w: 18, h: 18, heightFactor: 40, tall: true },
  ],
  powerUpSpawns: [
    { x: 700, y: 315 },
    { x: 700, y: 525 },
    { x: 560, y: 120 },
    { x: 840, y: 720 },
  ],
};

const PRO_SPEEDBALL: ArenaDef = {
  id: 'pro_speedball',
  levelNumber: 4,
  name: '4. Makara & Çam Korusu',
  difficultyLabel: 'Orta',
  subtitle: 'Güneşli çam korusu · Kablo makaraları, lastik siperler, kulübeler ve tahta barikatlar',
  targetScore: 25,
  matchDurationSec: 300,
  winGoldBonus: 140,
  aiAimJitter: 0.11,
  aiReactionTime: 0.34,
  aiFireRateMult: 0.82,
  aiSpeedMult: 0.94,
  aiDodgeSkill: 0.35,
  worldWidth: WORLD_WIDTH,
  worldHeight: WORLD_HEIGHT,
  theme: {
    floorPrimary: '#5D5236',
    floorStripe: '#50472E',
    wallColor: '#1E2D22',
    wallTop: '#2F4234',
    wallBorder: '#141E17',
    chalkLine: 'rgba(232, 224, 198, 0.16)',
    bunkerFill: '#B2C07A',
    bunkerTop: '#C4D28A',
    bunkerStroke: '#463F30',
    bunkerAccent: '#8CA154',
    ambientShadow: 'rgba(10, 18, 10, 0.45)',
    surfaceType: 'turf',
  },
  bunkers: [
    { id: 'p_cx', kind: 'spool', x: 700, y: 420, w: 96, h: 56, rotation: 0.3, heightFactor: 20, tall: false },
    { id: 'p_ct', kind: 'tires', x: 700, y: 185, w: 92, h: 40, rotation: 0, heightFactor: 20, tall: false },
    { id: 'p_cb', kind: 'log', x: 700, y: 660, w: 116, h: 38, rotation: 0, heightFactor: 18, tall: false },

    // Left
    { id: 'p_lb', kind: 'hut', x: 285, y: 420, w: 84, h: 84, rotation: 0, heightFactor: 32, tall: true },
    { id: 'p_ld1', kind: 'shield', x: 430, y: 215, w: 34, h: 78, rotation: -0.25, heightFactor: 26, tall: true },
    { id: 'p_ld2', kind: 'barrel', x: 555, y: 135, w: 48, h: 48, heightFactor: 22, tall: false },
    { id: 'p_lm', kind: 'spool', x: 495, y: 420, w: 78, h: 48, rotation: 0.18, heightFactor: 20, tall: false },
    { id: 'p_ls1', kind: 'tires', x: 415, y: 615, w: 94, h: 38, rotation: 0.16, heightFactor: 18, tall: false },
    { id: 'p_ls2', kind: 'shield', x: 550, y: 710, w: 34, h: 74, rotation: 0.12, heightFactor: 26, tall: true },

    // Right
    { id: 'p_rb', kind: 'hut', x: 1115, y: 420, w: 84, h: 84, rotation: Math.PI, heightFactor: 32, tall: true },
    { id: 'p_rd1', kind: 'shield', x: 970, y: 215, w: 34, h: 78, rotation: 0.25, heightFactor: 26, tall: true },
    { id: 'p_rd2', kind: 'barrel', x: 845, y: 135, w: 48, h: 48, heightFactor: 22, tall: false },
    { id: 'p_rm', kind: 'spool', x: 905, y: 420, w: 78, h: 48, rotation: -0.18, heightFactor: 20, tall: false },
    { id: 'p_rs1', kind: 'tires', x: 985, y: 615, w: 94, h: 38, rotation: -0.16, heightFactor: 18, tall: false },
    { id: 'p_rs2', kind: 'shield', x: 850, y: 710, w: 34, h: 74, rotation: -0.12, heightFactor: 26, tall: true },

    // Tall sunlit pine grove trees inside playfield
    { id: 'p_tr1', kind: 'tree', x: 260, y: 185, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'p_tr2', kind: 'tree', x: 265, y: 655, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'p_tr3', kind: 'tree', x: 405, y: 340, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'p_tr4', kind: 'tree', x: 605, y: 280, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'p_tr5', kind: 'tree', x: 605, y: 555, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'p_tr6', kind: 'tree', x: 795, y: 280, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'p_tr7', kind: 'tree', x: 795, y: 555, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'p_tr8', kind: 'tree', x: 995, y: 500, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'p_tr9', kind: 'tree', x: 1140, y: 185, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'p_tr10', kind: 'tree', x: 1135, y: 655, w: 18, h: 18, heightFactor: 40, tall: true },
  ],
  powerUpSpawns: [
    { x: 700, y: 305 },
    { x: 700, y: 535 },
    { x: 700, y: 740 },
  ],
};

const WOODLAND_FORT: ArenaDef = {
  id: 'woodland_fort',
  levelNumber: 5,
  name: '5. Orman Karargahı',
  difficultyLabel: 'Orta-Zor',
  subtitle: 'Sık çam ormanı · Kütük kulübeler, dev kaya geçitleri, variller ve kütük barikatlar',
  targetScore: 25,
  matchDurationSec: 300,
  winGoldBonus: 180,
  aiAimJitter: 0.088,
  aiReactionTime: 0.28,
  aiFireRateMult: 0.92,
  aiSpeedMult: 0.98,
  aiDodgeSkill: 0.45,
  worldWidth: WORLD_WIDTH,
  worldHeight: WORLD_HEIGHT,
  theme: {
    floorPrimary: '#5A4330',
    floorStripe: '#4E3928',
    wallColor: '#2B2218',
    wallTop: '#423424',
    wallBorder: '#1A130C',
    chalkLine: 'rgba(216, 204, 180, 0.14)',
    bunkerFill: '#56614A',
    bunkerTop: '#6A765C',
    bunkerStroke: '#1E291B',
    bunkerAccent: '#84CC16',
    ambientShadow: 'rgba(12, 16, 10, 0.5)',
    surfaceType: 'woodland',
  },
  bunkers: [
    { id: 'w_ct', kind: 'log', x: 700, y: 300, w: 116, h: 40, rotation: 0.06, heightFactor: 26, tall: true },
    { id: 'w_cb', kind: 'log', x: 700, y: 540, w: 116, h: 40, rotation: -0.06, heightFactor: 26, tall: true },
    { id: 'w_tt', kind: 'rock', x: 700, y: 135, w: 68, h: 68, heightFactor: 26, tall: true },
    { id: 'w_tb', kind: 'rock', x: 700, y: 705, w: 68, h: 68, heightFactor: 26, tall: true },

    // Left
    { id: 'w_l1', kind: 'hut', x: 320, y: 260, w: 84, h: 84, rotation: -0.18, heightFactor: 32, tall: true },
    { id: 'w_l2', kind: 'hut', x: 320, y: 580, w: 84, h: 84, rotation: 0.18, heightFactor: 32, tall: true },
    { id: 'w_l3', kind: 'barrel', x: 485, y: 420, w: 52, h: 52, heightFactor: 22, tall: false },
    { id: 'w_l4', kind: 'spool', x: 525, y: 195, w: 80, h: 48, rotation: 0.28, heightFactor: 19, tall: false },
    { id: 'w_l5', kind: 'shield', x: 525, y: 645, w: 34, h: 78, rotation: -0.26, heightFactor: 26, tall: true },

    // Right
    { id: 'w_r1', kind: 'hut', x: 1080, y: 260, w: 84, h: 84, rotation: Math.PI + 0.18, heightFactor: 32, tall: true },
    { id: 'w_r2', kind: 'hut', x: 1080, y: 580, w: 84, h: 84, rotation: Math.PI - 0.18, heightFactor: 32, tall: true },
    { id: 'w_r3', kind: 'barrel', x: 915, y: 420, w: 52, h: 52, heightFactor: 22, tall: false },
    { id: 'w_r4', kind: 'shield', x: 875, y: 195, w: 34, h: 78, rotation: -0.26, heightFactor: 26, tall: true },
    { id: 'w_r5', kind: 'spool', x: 875, y: 645, w: 80, h: 48, rotation: -0.28, heightFactor: 19, tall: false },

    // Deep forest pines inside the fort
    { id: 'w_tr1', kind: 'tree', x: 245, y: 420, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'w_tr2', kind: 'tree', x: 420, y: 135, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'w_tr3', kind: 'tree', x: 420, y: 705, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'w_tr4', kind: 'tree', x: 590, y: 420, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'w_tr5', kind: 'tree', x: 810, y: 420, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'w_tr6', kind: 'tree', x: 980, y: 135, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'w_tr7', kind: 'tree', x: 980, y: 705, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'w_tr8', kind: 'tree', x: 1155, y: 420, w: 18, h: 18, heightFactor: 40, tall: true },
  ],
  powerUpSpawns: [
    { x: 700, y: 420 },
    { x: 560, y: 420 },
    { x: 840, y: 420 },
  ],
};

const CQB_HANGAR: ArenaDef = {
  id: 'cqb_hangar',
  levelNumber: 6,
  name: '6. Terk Edilmiş Depo',
  difficultyLabel: 'Zor',
  subtitle: 'Kapalı depo koridorları · Beton bloklar, tahta sandıklar, lastik yığınları ve variller',
  targetScore: 28,
  matchDurationSec: 300,
  winGoldBonus: 220,
  aiAimJitter: 0.068,
  aiReactionTime: 0.22,
  aiFireRateMult: 1.0,
  aiSpeedMult: 1.02,
  aiDodgeSkill: 0.55,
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
    { id: 'h_l5', kind: 'tires', x: 355, y: 175, w: 82, h: 38, rotation: 0.35, heightFactor: 19, tall: false },
    { id: 'h_l6', kind: 'spool', x: 355, y: 665, w: 74, h: 48, rotation: -0.35, heightFactor: 19, tall: false },

    // Right
    { id: 'h_r1', kind: 'concrete', x: 1095, y: 420, w: 48, h: 120, rotation: 0, heightFactor: 28, tall: true },
    { id: 'h_r2', kind: 'crate', x: 935, y: 245, w: 94, h: 48, rotation: 0, heightFactor: 24, tall: true },
    { id: 'h_r3', kind: 'crate', x: 935, y: 595, w: 94, h: 48, rotation: 0, heightFactor: 24, tall: true },
    { id: 'h_r4', kind: 'barrel', x: 840, y: 420, w: 54, h: 54, heightFactor: 20, tall: false },
    { id: 'h_r5', kind: 'spool', x: 1045, y: 175, w: 74, h: 48, rotation: 0.35, heightFactor: 19, tall: false },
    { id: 'h_r6', kind: 'tires', x: 1045, y: 665, w: 82, h: 38, rotation: -0.35, heightFactor: 19, tall: false },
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
  levelNumber: 7,
  name: '7. Alacakaranlık Çam Zirvesi',
  difficultyLabel: 'Uzman',
  subtitle: 'Dağ zirvesinde gün batımı · Ahşap kulübeler, makaralar, kayalar ve yüksek çamlar',
  targetScore: 30,
  matchDurationSec: 300,
  winGoldBonus: 280,
  aiAimJitter: 0.048,
  aiReactionTime: 0.18,
  aiFireRateMult: 1.08,
  aiSpeedMult: 1.05,
  aiDodgeSkill: 0.65,
  worldWidth: WORLD_WIDTH,
  worldHeight: WORLD_HEIGHT,
  theme: {
    floorPrimary: '#5D4432',
    floorStripe: '#4E3929',
    wallColor: '#2B241E',
    wallTop: '#423930',
    wallBorder: '#15120F',
    chalkLine: 'rgba(240, 214, 165, 0.16)',
    bunkerFill: '#49523F',
    bunkerTop: '#5E6A52',
    bunkerStroke: '#1B2118',
    bunkerAccent: '#D97706',
    ambientShadow: 'rgba(10, 14, 10, 0.5)',
    surfaceType: 'woodland',
  },
  bunkers: [
    // Master pine ridge diamond + tactical huts & cable spools
    { id: 'd_c1', kind: 'rock', x: 700, y: 420, w: 74, h: 74, heightFactor: 30, tall: true },
    { id: 'd_c2', kind: 'hut', x: 700, y: 215, w: 82, h: 82, rotation: Math.PI * 0.5, heightFactor: 32, tall: true },
    { id: 'd_c3', kind: 'hut', x: 700, y: 625, w: 82, h: 82, rotation: -Math.PI * 0.5, heightFactor: 32, tall: true },
    { id: 'd_c4', kind: 'tires', x: 700, y: 105, w: 104, h: 36, rotation: 0, heightFactor: 18, tall: false },
    { id: 'd_c5', kind: 'tires', x: 700, y: 735, w: 104, h: 36, rotation: 0, heightFactor: 18, tall: false },

    // Left
    { id: 'd_l1', kind: 'shield', x: 280, y: 310, w: 34, h: 82, rotation: -0.22, heightFactor: 26, tall: true },
    { id: 'd_l2', kind: 'shield', x: 280, y: 530, w: 34, h: 82, rotation: 0.22, heightFactor: 26, tall: true },
    { id: 'd_l3', kind: 'spool', x: 445, y: 420, w: 84, h: 52, rotation: 0.2, heightFactor: 20, tall: false },
    { id: 'd_l4', kind: 'hut', x: 485, y: 185, w: 82, h: 82, rotation: 0.2, heightFactor: 32, tall: true },
    { id: 'd_l5', kind: 'hut', x: 485, y: 655, w: 82, h: 82, rotation: -0.2, heightFactor: 32, tall: true },
    { id: 'd_l6', kind: 'barrel', x: 585, y: 315, w: 48, h: 48, heightFactor: 22, tall: false },
    { id: 'd_l7', kind: 'barrel', x: 585, y: 525, w: 48, h: 48, heightFactor: 22, tall: false },

    // Right
    { id: 'd_r1', kind: 'shield', x: 1120, y: 310, w: 34, h: 82, rotation: 0.22, heightFactor: 26, tall: true },
    { id: 'd_r2', kind: 'shield', x: 1120, y: 530, w: 34, h: 82, rotation: -0.22, heightFactor: 26, tall: true },
    { id: 'd_r3', kind: 'spool', x: 955, y: 420, w: 84, h: 52, rotation: -0.2, heightFactor: 20, tall: false },
    { id: 'd_r4', kind: 'hut', x: 915, y: 185, w: 82, h: 82, rotation: Math.PI - 0.2, heightFactor: 32, tall: true },
    { id: 'd_r5', kind: 'hut', x: 915, y: 655, w: 82, h: 82, rotation: Math.PI + 0.2, heightFactor: 32, tall: true },
    { id: 'd_r6', kind: 'barrel', x: 815, y: 315, w: 48, h: 48, heightFactor: 22, tall: false },
    { id: 'd_r7', kind: 'barrel', x: 815, y: 525, w: 48, h: 48, heightFactor: 22, tall: false },

    // Summit pines inside playfield
    { id: 'd_tr1', kind: 'tree', x: 370, y: 145, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'd_tr2', kind: 'tree', x: 370, y: 695, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'd_tr3', kind: 'tree', x: 540, y: 420, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'd_tr4', kind: 'tree', x: 860, y: 420, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'd_tr5', kind: 'tree', x: 1030, y: 145, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'd_tr6', kind: 'tree', x: 1030, y: 695, w: 18, h: 18, heightFactor: 40, tall: true },
  ],
  powerUpSpawns: [
    { x: 700, y: 325 },
    { x: 700, y: 515 },
    { x: 565, y: 420 },
    { x: 835, y: 420 },
  ],
};

const BURSA_ULUDAG: ArenaDef = {
  id: 'bursa_uludag',
  levelNumber: 1,
  name: '1. Uludağ (Kış)',
  difficultyLabel: 'Orta',
  subtitle: 'Kayak Merkezi · Kar siperleri, buz blokları, kayak bariyerleri ve kütükler',
  previewImage: '/assets/aistudio/uludag_sahne.jpg',
  targetScore: 25,
  matchDurationSec: 300,
  winGoldBonus: 170,
  aiAimJitter: 0.1,
  aiReactionTime: 0.31,
  aiFireRateMult: 0.86,
  aiSpeedMult: 0.95,
  aiDodgeSkill: 0.4,
  worldWidth: WORLD_WIDTH,
  worldHeight: WORLD_HEIGHT,
  theme: {
    floorPrimary: '#EAF2FA',
    floorStripe: '#D6E4F2',
    wallColor: '#3B5673',
    wallTop: '#F8FAFC',
    wallBorder: '#1E293B',
    chalkLine: 'rgba(59, 130, 246, 0.22)',
    bunkerFill: '#E2E8F0',
    bunkerTop: '#FFFFFF',
    bunkerStroke: '#475569',
    bunkerAccent: '#F59E0B',
    ambientShadow: 'rgba(30, 58, 95, 0.34)',
    surfaceType: 'snow',
  },
  bunkers: [
    // Center Uludağ ski-piste pass: Kar Siperi & Buz Blokları, Kayak Merkezi Güvenlik Ağı & Ahşap Kar Çiti, Karlı Çam Kütük Barikatları
    { id: 'u_c1', kind: 'rock', x: 700, y: 420, w: 76, h: 76, heightFactor: 21, tall: false },
    { id: 'u_c2', kind: 'shield', x: 700, y: 205, w: 80, h: 30, rotation: 0.08, heightFactor: 22, tall: false },
    { id: 'u_c3', kind: 'shield', x: 700, y: 635, w: 80, h: 30, rotation: -0.08, heightFactor: 22, tall: false },
    { id: 'u_c4', kind: 'log', x: 700, y: 108, w: 106, h: 36, rotation: 0, heightFactor: 19, tall: false },
    { id: 'u_c5', kind: 'log', x: 700, y: 732, w: 106, h: 36, rotation: 0, heightFactor: 19, tall: false },

    // Left (Blue) alpine ski slope — balanced mix of all 4 Uludağ cover models + 2 enterable windowed alpine cabins
    { id: 'u_l1', kind: 'tires', x: 290, y: 395, w: 36, h: 82, rotation: 0.14, heightFactor: 22, tall: false },
    { id: 'u_l2', kind: 'crate', x: 355, y: 545, w: 76, h: 42, rotation: -0.18, heightFactor: 20, tall: false },
    { id: 'u_l3', kind: 'hut', x: 455, y: 245, w: 86, h: 86, rotation: 0.14, heightFactor: 32, tall: true },
    { id: 'u_l4', kind: 'hut', x: 470, y: 605, w: 84, h: 84, rotation: -0.14, heightFactor: 32, tall: true },
    { id: 'u_l5', kind: 'rock', x: 575, y: 425, w: 64, h: 64, heightFactor: 20, tall: false },
    { id: 'u_l6', kind: 'barrel', x: 335, y: 165, w: 52, h: 52, heightFactor: 21, tall: false },
    { id: 'u_l7', kind: 'log', x: 345, y: 700, w: 88, h: 36, rotation: -0.16, heightFactor: 19, tall: false },

    // Right (Red) alpine ski slope — balanced tactical mirror of all 4 Uludağ cover models + 2 enterable windowed cabins
    { id: 'u_r1', kind: 'tires', x: 1110, y: 445, w: 36, h: 82, rotation: -0.14, heightFactor: 22, tall: false },
    { id: 'u_r2', kind: 'crate', x: 1045, y: 295, w: 76, h: 42, rotation: 0.18, heightFactor: 20, tall: false },
    { id: 'u_r3', kind: 'hut', x: 945, y: 595, w: 86, h: 86, rotation: Math.PI + 0.14, heightFactor: 32, tall: true },
    { id: 'u_r4', kind: 'hut', x: 930, y: 235, w: 84, h: 84, rotation: Math.PI - 0.14, heightFactor: 32, tall: true },
    { id: 'u_r5', kind: 'rock', x: 825, y: 415, w: 64, h: 64, heightFactor: 20, tall: false },
    { id: 'u_r6', kind: 'barrel', x: 1065, y: 675, w: 52, h: 52, heightFactor: 21, tall: false },
    { id: 'u_r7', kind: 'log', x: 1055, y: 140, w: 88, h: 36, rotation: 0.16, heightFactor: 19, tall: false },

    // Outer flank snow-laden Uludağ spruces (far edges only so the ski-piste panorama stays wide open like the photo!)
    { id: 'u_tr1', kind: 'tree', x: 205, y: 185, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'u_tr2', kind: 'tree', x: 215, y: 660, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'u_tr3', kind: 'tree', x: 1195, y: 185, w: 18, h: 18, heightFactor: 40, tall: true },
    { id: 'u_tr4', kind: 'tree', x: 1185, y: 660, w: 18, h: 18, heightFactor: 40, tall: true },
  ],
  powerUpSpawns: [
    { x: 700, y: 315 },
    { x: 700, y: 525 },
    { x: 555, y: 280 },
    { x: 845, y: 560 },
  ],
};

export const AKDAMAR_PHOTO_SKYBOX_URL =
  '/assets/aistudio/360_derece_8fd8c6be.jpeg';

const AKDAMAR_VAN: ArenaDef = {
  id: 'akdamar_van',
  levelNumber: 2,
  name: '2. Akdamar Adası (Bahar)',
  difficultyLabel: 'Orta',
  subtitle: 'Van Gölü · Orijinal Akdamar Adası fotoğrafı üzerine 360° 3D FPS paintball arenası',
  previewImage: AKDAMAR_PHOTO_SKYBOX_URL,
  targetScore: 25,
  matchDurationSec: 300,
  winGoldBonus: 185,
  aiAimJitter: 0.1,
  aiReactionTime: 0.31,
  aiFireRateMult: 0.86,
  aiSpeedMult: 0.95,
  aiDodgeSkill: 0.4,
  worldWidth: WORLD_WIDTH,
  worldHeight: WORLD_HEIGHT,
  theme: {
    floorPrimary: '#A59573',
    floorStripe: '#8F8464',
    wallColor: '#8B7960',
    wallTop: '#B8A88A',
    wallBorder: '#574A3A',
    chalkLine: 'rgba(246, 236, 218, 0.16)',
    bunkerFill: '#8E8468',
    bunkerTop: '#B5AA8A',
    bunkerStroke: '#4D4737',
    bunkerAccent: '#38BDF8',
    ambientShadow: 'rgba(28, 34, 24, 0.38)',
    surfaceType: 'turf',
  },
  bunkers: [
    // =========================================================================
    // REALISTIC 3D OUTDOOR PAINTBALL BUNKERS (Full Open Arena — Zero Invisible Walls!)
    // Inflatable PVC Bunkers, Weathered Timber Pallet Barricades, Stacked Olive
    // Military Ammo Crates, Woven-Burlap Sandbag Fortifications & Steel Paintball Drums
    // =========================================================================
    // Center tactical lane
    { id: 'ak_c_shield', kind: 'shield', x: 700, y: 420, w: 46, h: 112, rotation: 0, heightFactor: 26, tall: false },
    { id: 'ak_c_sand_t', kind: 'log', x: 700, y: 215, w: 102, h: 36, rotation: 0.08, heightFactor: 20, tall: false },
    { id: 'ak_c_sand_b', kind: 'log', x: 700, y: 625, w: 102, h: 36, rotation: -0.08, heightFactor: 20, tall: false },

    // Left (Blue) open plateau tactical cover
    { id: 'ak_l_sand_c', kind: 'log', x: 315, y: 420, w: 38, h: 104, rotation: 0.05, heightFactor: 20, tall: false },
    { id: 'ak_l_shield_t', kind: 'shield', x: 455, y: 255, w: 44, h: 94, rotation: -0.18, heightFactor: 26, tall: false },
    { id: 'ak_l_shield_b', kind: 'shield', x: 455, y: 585, w: 34, h: 92, rotation: 0.18, heightFactor: 25, tall: false },
    { id: 'ak_l_crate', kind: 'crate', x: 560, y: 420, w: 62, h: 54, rotation: -0.14, heightFactor: 22, tall: false },
    { id: 'ak_l_barrel', kind: 'barrel', x: 375, y: 655, w: 48, h: 48, heightFactor: 21, tall: false },

    // Right (Red) open plateau tactical cover (balanced mirror)
    { id: 'ak_r_sand_c', kind: 'log', x: 1085, y: 420, w: 38, h: 104, rotation: -0.05, heightFactor: 20, tall: false },
    { id: 'ak_r_shield_t', kind: 'shield', x: 945, y: 585, w: 44, h: 94, rotation: -0.18, heightFactor: 26, tall: false },
    { id: 'ak_r_shield_b', kind: 'shield', x: 945, y: 255, w: 34, h: 92, rotation: 0.18, heightFactor: 25, tall: false },
    { id: 'ak_r_crate', kind: 'crate', x: 840, y: 420, w: 62, h: 54, rotation: 0.14, heightFactor: 22, tall: false },
    { id: 'ak_r_barrel', kind: 'barrel', x: 1025, y: 185, w: 48, h: 48, heightFactor: 21, tall: false },
  ],
  powerUpSpawns: [
    { x: 700, y: 135 },
    { x: 700, y: 705 },
    { x: 515, y: 310 },
    { x: 885, y: 530 },
  ],
};

export const ULUDAG_GLB_URL = './assets/aistudio/mesh.glb';

export const ULUDAG_SPZ_PART_URLS = [
  './assets/aistudio/kar_arenasi.spz.part1',
  './assets/aistudio/kar_arenasi.spz.part2',
  './assets/aistudio/kar_arenasi.spz.part3',
] as const;

const ULUDAG_GLB: ArenaDef = {
  id: 'uludag_glb',
  levelNumber: 3,
  name: '3. Uludağ 3D (SPZ)',
  difficultyLabel: 'Orta',
  subtitle: '3D Gaussian Splat (.spz) görsel katman + gizli mesh.glb fiziksel çarpışma',
  previewImage: '/assets/aistudio/uludag_sahne.jpg',
  targetScore: 25,
  matchDurationSec: 300,
  winGoldBonus: 190,
  aiAimJitter: 0.1,
  aiReactionTime: 0.3,
  aiFireRateMult: 0.88,
  aiSpeedMult: 0.96,
  aiDodgeSkill: 0.42,
  worldWidth: WORLD_WIDTH,
  worldHeight: WORLD_HEIGHT,
  theme: {
    floorPrimary: '#EAF2FA',
    floorStripe: '#D6E4F2',
    wallColor: '#3B5673',
    wallTop: '#F8FAFC',
    wallBorder: '#1E293B',
    chalkLine: 'rgba(59, 130, 246, 0.22)',
    bunkerFill: '#E2E8F0',
    bunkerTop: '#FFFFFF',
    bunkerStroke: '#475569',
    bunkerAccent: '#38BDF8',
    ambientShadow: 'rgba(30, 58, 95, 0.34)',
    surfaceType: 'snow',
  },
  bunkers: [],
  powerUpSpawns: [
    { x: 700, y: 320 },
    { x: 700, y: 520 },
    { x: 560, y: 420 },
    { x: 840, y: 420 },
  ],
};

export const ARENAS: Record<ArenaId, ArenaDef> = {
  bursa_uludag: BURSA_ULUDAG,
  akdamar_van: AKDAMAR_VAN,
  uludag_glb: ULUDAG_GLB,
  training_yard: TRAINING_YARD,
  pro_speedball: PRO_SPEEDBALL,
  woodland_fort: WOODLAND_FORT,
  cqb_hangar: CQB_HANGAR,
  champions_dome: CHAMPIONS_DOME,
};

export const ARENA_LIST: ArenaDef[] = [
  BURSA_ULUDAG,
  AKDAMAR_VAN,
  ULUDAG_GLB,
  TRAINING_YARD,
  PRO_SPEEDBALL,
  WOODLAND_FORT,
  CQB_HANGAR,
  CHAMPIONS_DOME,
];

export const BLUE_NAMES = ['Sen', 'Demir', 'Kaya', 'Arda'];
export const RED_NAMES = ['Volkan', 'Kartal', 'Baran', 'Yavuz'];
