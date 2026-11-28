export type TeamId = 'blue' | 'red';

export type GameState = 'TITLE_MENU' | 'BOAT_INTRO' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type ArenaId =
  | 'bursa_uludag'
  | 'akdamar_van'
  | 'uludag_glb'
  | 'training_yard'
  | 'pro_speedball'
  | 'woodland_fort'
  | 'cqb_hangar'
  | 'champions_dome';

export type WeaponId =
  | 'standard'
  | 'smg'
  | 'burst'
  | 'scatter'
  | 'sniper'
  | 'dual'
  | 'lmg'
  | 'rail';

export type PaintSkinId = 'cobalt' | 'aqua' | 'emerald' | 'gold' | 'violet';

export type PowerUpKind = 'ammo' | 'speed' | 'rapid';

export type BotRole = 'rusher' | 'support' | 'flanker';

export interface Vec2 {
  x: number;
  y: number;
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  tierLabel?: string;
  shortDesc: string;
  cost: number;
  fireInterval: number;
  projectileSpeed: number;
  pellets: number;
  dualBarrels?: boolean;
  ammoMult?: number;
  adsFov?: number;
  spreadRad: number;
  reloadTime: number;
  moveSpeedMult: number;
  damage: number;
  ballRadius: number;
  range: number;
}

export interface PaintSkinSpec {
  id: PaintSkinId;
  name: string;
  cost: number;
  paint: string;
  paintLight: string;
  paintDark: string;
}

export type BunkerKind =
  | 'rect'
  | 'circle'
  | 'dorito'
  | 'snake'
  | 'crate'
  | 'barrel'
  | 'concrete'
  | 'rock'
  | 'log'
  | 'hut'
  | 'spool'
  | 'shield'
  | 'tires'
  | 'tree'
  | 'church';

export interface BunkerDef {
  id: string;
  kind: BunkerKind;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
  heightFactor: number;
  tall: boolean;
  accentColor?: string;
  invisible?: boolean;
  translucent?: boolean;
}

export interface ArenaTheme {
  floorPrimary: string;
  floorStripe: string;
  wallColor: string;
  wallTop: string;
  wallBorder: string;
  chalkLine: string;
  bunkerFill: string;
  bunkerTop: string;
  bunkerStroke: string;
  bunkerAccent: string;
  ambientShadow: string;
  surfaceType: 'turf' | 'woodland' | 'concrete' | 'snow';
}

export interface ArenaDef {
  id: ArenaId;
  levelNumber: number;
  name: string;
  difficultyLabel: string;
  subtitle: string;
  previewImage?: string;
  targetScore: number;
  matchDurationSec: number;
  winGoldBonus: number;
  aiAimJitter: number;
  aiReactionTime: number;
  aiFireRateMult: number;
  aiSpeedMult: number;
  aiDodgeSkill: number;
  worldWidth: number;
  worldHeight: number;
  theme: ArenaTheme;
  bunkers: BunkerDef[];
  powerUpSpawns: Vec2[];
}

export interface UpgradeLevels {
  fireRate: number; // 0..5
  moveSpeed: number; // 0..5
  ammoCap: number; // 0..5
}

export interface PlayerProfile {
  gold: number;
  upgrades: UpgradeLevels;
  unlockedSkins: PaintSkinId[];
  equippedSkin: PaintSkinId;
  unlockedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  completedArenas: ArenaId[];
  totalEliminations: number;
  matchesWon: number;
}

export interface PlayerEntity {
  id: string;
  name: string;
  team: TeamId;
  isHuman: boolean;
  role: BotRole;
  weaponId: WeaponId;
  paintColor: string;
  paintLight: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  radius: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number; // 4.0s countdown when eliminated
  spawnProtectionTimer: number;
  ammo: number;
  maxAmmo: number;
  reloadTimer: number;
  reloadDuration: number;
  fireCooldown: number;
  slideTimer: number;
  slideCooldown: number;
  slideDirX: number;
  slideDirY: number;
  speedBoostTimer: number;
  rapidFireTimer: number;
  hitFlashTimer: number;
  muzzleFlashTimer: number;
  telegraphTimer: number;
  squash: number;
  walkPhase: number;
  recoilOffset: number;
  stepTimer: number;
  wetFootTimer: number;
  wetFootColor: string;
  aimPitch: number;
  crouching: boolean;
  paintStains: Array<{
    angle: number;
    dist: number;
    r: number;
    color: string;
  }>;
  // AI fields
  aiState: 'advance' | 'cover' | 'peek' | 'dodge' | 'powerup';
  aiTargetX: number;
  aiTargetY: number;
  aiStateTimer: number;
  aiBurstRemaining: number;
  aiReactionTimer: number;
  aiPeekSign: number;
  aiDodgeCooldown: number;
  aiPeekCount: number;
  spawnX: number;
  spawnY: number;
}

export interface Paintball {
  id: number;
  ownerId: string;
  team: TeamId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  highlightColor: string;
  traveled: number;
  maxRange: number;
  height: number;
  vz: number;
  alive: boolean;
  bounced?: boolean;
}

export interface PowerUpItem {
  id: string;
  x: number;
  y: number;
  kind: PowerUpKind;
  active: boolean;
  respawnTimer: number;
  pulsePhase: number;
}

export interface SplatterDecal {
  x: number;
  y: number;
  color: string;
  highlight: string;
  radius: number;
  angle: number;
  elongation: number;
  seed: number;
  createdAt: number;
  maxAge: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  drag: number;
  kind: 'droplet' | 'ring' | 'dust' | 'spark' | 'mist' | 'turf';
}

export interface FloatingCallout {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface KillFeedItem {
  id: number;
  attackerName: string;
  attackerTeam: TeamId;
  victimName: string;
  victimTeam: TeamId;
  timestamp: number;
}

export interface MatchSummary {
  winner: TeamId | 'draw';
  blueScore: number;
  redScore: number;
  playerEliminations: number;
  playerHits: number;
  shotsFired: number;
  goldEarned: number;
  elimGold: number;
  matchBonusGold: number;
  arenaId: ArenaId;
}

export interface VisorPaintDrip {
  id: number;
  xPct: number; // 4..96 screen horizontal percent
  yPct: number; // 6..84 screen vertical percent
  size: number; // px radius
  color: string;
  highlight: string;
  dripProgress: number; // 0..1 downward gravity drip streak progress
  opacity: number; // 0..1 fade over time
  seed: number;
}

export interface HudSnapshot {
  gameState: GameState;
  arenaId: ArenaId;
  blueScore: number;
  redScore: number;
  targetScore: number;
  matchClockSec: number;
  blueAlive: boolean[];
  redAlive: boolean[];
  playerAlive: boolean;
  playerRespawnSec: number; // 0 when alive, 1..4 when respawning
  playerHp: number;
  playerMaxHp: number;
  playerAmmo: number;
  playerMaxAmmo: number;
  playerHpaPsi: number;
  playerMaxHpaPsi: number;
  playerReloadProgress: number; // 0..1
  playerSlideReady: number; // 0..1
  playerStainLevel: number; // 0, 1, 2
  maskFog: number; // 0..1 thermal lens condensation
  breathPulse: number; // 0..1 synchronized exhale mist pulse on visor edges
  suppression: number; // 0..1 near-miss suppression / momentary focus blur
  adrenaline: number; // 0..1 combat / sprint adrenaline intensity
  crosshairSpread: number; // 0..1 dynamic movement & firing reticle expansion
  visorDrips: VisorPaintDrip[];
  visorWipeProgress: number; // 0 when idle, 0..1 animated gloved hand sweeping visor clean
  visorWipeDir: number; // 1 = left-to-right, -1 = right-to-left
  isSprinting: boolean;
  leanDir: number; // -1..1 cover lean
  isAiming: boolean;
  isCrouching: boolean;
  pointerLocked: boolean;
  enemyOnCrosshair: boolean;
  hitMarkerActive: boolean;
  hitMarkerElim: boolean;
  damageFlash: number; // 0..1
  speedBoostSec: number;
  rapidFireSec: number;
  sessionGoldEarned: number;
  playerEliminations: number;
  bannerText: string | null;
  bannerSubtext: string | null;
  boatIntroProgress?: number; // 0..1 while gameState === 'BOAT_INTRO'
  boatIntroTitle?: string | null;
  boatIntroSubtitle?: string | null;
  glbStatus?: 'idle' | 'loading' | 'ready' | 'missing';
  spzStatus?: 'idle' | 'loading' | 'ready' | 'missing';
  uludagLoadProgress?: number;
  uludagLoadLabel?: string | null;
  killFeed: KillFeedItem[];
  matchSummary: MatchSummary | null;
}
