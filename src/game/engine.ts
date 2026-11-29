import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  ARENAS,
  BASE_HOPPER_SIZE,
  BLUE_NAMES,
  PAINT_SKINS,
  RED_NAMES,
  TEAM_PALETTE,
  WALL_THICKNESS,
  WEAPONS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  getUpgradedFireRateMult,
  getUpgradedHopper,
  getUpgradedMoveSpeedMult,
} from './arenas';
import { AkdamarBoatIntro } from './akdamarBoatIntro';
import { paintballAudio } from './audio';
import {
  BOT_DIFFICULTY_PROFILES,
  TOURNAMENT_CUPS,
  TOURNAMENT_ROUND_LABELS,
} from './botProfiles';
import {
  clampToField,
  findCoverPosition,
  findIncomingDodgeVector,
  hasLineOfSight,
  hasStandingLineOfSight,
  pointHitsAnyBunker,
  resolveCircleBunkerCollision,
} from './physics';
import {
  ArenaEnvironmentRig,
  CharacterModelRig,
  FirstPersonWeaponRig,
  PowerUpRig,
  WORLD_SCALE,
  createArenaEnvironment,
  createCharacterModel,
  createFirstPersonMarker,
  createPowerUpRig,
  getBunker3DHeight,
  to2DX,
  to2DY,
  toWorldX,
  toWorldZ,
} from './threeModels';
import {
  createSoftPuffTexture,
  createSplatterTextures,
} from './threeTextures';
import {
  ArenaDef,
  ArenaId,
  BotDifficulty,
  BotRole,
  GameMode,
  GameState,
  HudSnapshot,
  KillFeedItem,
  LobbySlot,
  MatchSummary,
  Paintball,
  PlayerEntity,
  PlayerProfile,
  PowerUpItem,
  PowerUpKind,
  RemotePlayerFireMsg,
  RemotePlayerStateMsg,
  TeamId,
  TournamentTier,
  Vec2,
  VisorPaintDrip,
  WeaponId,
} from './types';

const PLAYER_RADIUS_2D = 13.5;
const BASE_MOVE_SPEED_2D = 152; // ~6.1 m/s natural tactical paintball pace (crisp & smooth without dizziness)
const RESPAWN_SECONDS = 4.0;
const ELIM_GOLD_REWARD = 18;
const EYE_HEIGHT_STAND = 1.62;
const EYE_HEIGHT_CROUCH = 1.02;

/**
 * Gentle Contrast-Adaptive Sharpening + Soft Perceptual Color-Grade post-pass.
 * Slightly reduces harsh contrast, saturation, and edge ringing for eye-comfortable visuals.
 */
const CAS_SHARPEN_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uSharpness: { value: 0.05 },
    uContrast: { value: 0.93 },
    uSaturation: { value: 0.91 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uSharpness;
    uniform float uContrast;
    uniform float uSaturation;
    varying vec2 vUv;

    void main() {
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      vec4 center = texture2D(tDiffuse, vUv);
      vec3 c = center.rgb;
      vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
      vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb;
      vec3 e = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb;
      vec3 w = texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb;

      vec3 minRgb = min(c, min(min(n, s), min(e, w)));
      vec3 maxRgb = max(c, max(max(n, s), max(e, w)));

      vec3 amp = sqrt(clamp(min(minRgb, 1.0 - maxRgb) / max(maxRgb, vec3(1e-4)), 0.0, 1.0));
      float peak = mix(0.0, -0.09, clamp(uSharpness, 0.0, 1.0));
      vec3 weight = amp * peak;

      vec3 col = clamp((c + (n + s + e + w) * weight) / max(vec3(1e-4), 1.0 + 4.0 * weight), minRgb, maxRgb);
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);
      gl_FragColor = vec4(col, center.a);
    }
  `,
};

interface Projectile3D {
  data: Paintball;
  wx: number;
  wy: number;
  wz: number;
  vx: number;
  vy: number;
  vz: number;
  nearMissed: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  trailMesh: THREE.Mesh;
  trailMat: THREE.MeshBasicMaterial;
}

interface Droplet3D {
  active: boolean;
  wx: number;
  wy: number;
  wz: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  baseScale: number;
  isSnow: boolean;
}

interface Puff3D {
  active: boolean;
  wx: number;
  wy: number;
  wz: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
  drag: number;
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
}

interface Decal3D {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  createdAt: number;
  maxAge: number;
  active: boolean;
  baseY: number;
  baseScaleX: number;
  baseScaleY: number;
  isVertical: boolean;
  dripFactor: number;
}

// Pre-allocated math helpers for zero per-frame GC allocations
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _normalVec = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _lookTarget = new THREE.Vector3();
const _trailQuat = new THREE.Quaternion();
const _dropDummy = new THREE.Object3D();
const _dropColor = new THREE.Color();
const _dropZeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

// Zero-allocation Analytical 2-Bone IK constants & scratch objects (exact match to createCharacterModel bone lengths)
const IK_LEG_L1 = 0.42; // Hip -> Knee
const IK_LEG_L2 = 0.4; // Knee -> Ankle
const IK_FOOT_SOLE_H = 0.088; // Ankle -> Cleat sole bottom (so y = 0.088 plants cleat flush on y = 0)
const IK_ARM_U = 0.275; // Shoulder -> Elbow
const IK_ARM_F = 0.265; // Elbow -> Wrist/Glove grip

const _ikNegY = new THREE.Vector3(0, -1, 0);
const _ikToTarget = new THREE.Vector3();
const _ikDir = new THREE.Vector3();
const _ikBendDir = new THREE.Vector3();
const _ikElbowPos = new THREE.Vector3();
const _ikUpperDir = new THREE.Vector3();
const _ikForeDir = new THREE.Vector3();
const _ikLocalForeDir = new THREE.Vector3();
const _ikPole = new THREE.Vector3();
const _ikHandTarget = new THREE.Vector3();
const _ikWeaponQuat = new THREE.Quaternion();
const _ikQuatInv = new THREE.Quaternion();
const IK_STANCE_RATIO = 0.56;
const _ikFootOut = { y: IK_FOOT_SOLE_H, z: 0, pitch: 0, inStance: true };

/**
 * Exact anatomical stride span in meters matched to real world travel speed (m/s) and crouch posture.
 * Shared between walkPhase integration and Leg IK so stance travel === world travel -> ZERO foot sliding!
 */
function computeAnatomicalStepSpan(worldSpeed: number, crouchBlend: number): number {
  const speedT = THREE.MathUtils.clamp(worldSpeed / 6.2, 0, 1);
  const baseSpan = THREE.MathUtils.lerp(0.42, 1.08, speedT);
  return baseSpan * THREE.MathUtils.lerp(1.0, 0.68, crouchBlend);
}

/**
 * Computes a grounded procedural foot target (y, z, sole pitch, inStance) in root space for gait phase u in [0, 1).
 * Stance phase (u in [0, 0.56)) keeps the cleat flat on y = 0 moving rearward to match forward ground velocity -> zero skating!
 * Swing phase (u in [0.56, 1.0)) lifts the foot along a natural curved clearance arc with knee flexion & heel-strike preparation.
 */
function computeProceduralFootTarget(
  uRaw: number,
  stepSpan: number,
  stride: number,
  sprintBlend: number,
  backpedaling: boolean,
  out: { y: number; z: number; pitch: number; inStance: boolean }
): void {
  const u = ((uRaw % 1) + 1) % 1;
  const dirSign = backpedaling ? -1 : 1;

  if (u < IK_STANCE_RATIO) {
    // Planted Stance Phase: cleat sole locked onto dirt at y = 0
    const st = u / IK_STANCE_RATIO; // 0 = heel-strike front, 1 = toe-off rear
    out.inStance = true;
    out.z = (-0.5 + st) * stepSpan * dirSign;
    out.y = IK_FOOT_SOLE_H;
    if (st < 0.16) {
      // Heel-strike roll down to flat sole
      const t = st / 0.16;
      out.pitch = (0.24 + 0.08 * sprintBlend) * (1 - t) * stride * dirSign;
    } else if (st > 0.78) {
      // Toe-off heel lift pushing dirt backward
      const t = (st - 0.78) / 0.22;
      out.pitch = -(0.36 + 0.1 * sprintBlend) * t * stride * dirSign;
      out.y = IK_FOOT_SOLE_H + (0.022 + 0.012 * sprintBlend) * t * stride;
    } else {
      out.pitch = 0;
    }
  } else {
    // Swing-Through Phase: foot lifts smoothly off ground & knees bend deeply via 2-bone IK
    const sw = (u - IK_STANCE_RATIO) / (1 - IK_STANCE_RATIO);
    const swEase = sw * sw * (3 - 2 * sw);
    out.inStance = false;
    out.z = (0.5 - swEase) * stepSpan * dirSign;
    const arc = Math.pow(Math.max(0, Math.sin(sw * Math.PI)), 1.15);
    out.y = IK_FOOT_SOLE_H + arc * ((0.105 + 0.055 * sprintBlend) * stride + 0.012);
    // Smooth ankle transition from toe-off push -> mid-swing clearance -> heel-strike reach
    out.pitch = THREE.MathUtils.lerp(-0.32, 0.22, swEase) * stride * dirSign;
  }
}

/**
 * Exact Analytical 2-Bone Leg Inverse Kinematics (Law of Cosines) in character root space.
 * Places the hip socket at (hipX, hipY, hipZ) and solves exact thigh pitch, knee bend, hip abduction,
 * and ankle pitch so the cleat reaches (targetX, targetY, targetZ) with zero ground clipping or hyperextension.
 */
function solveTwoBoneLegIK(
  hipGroup: THREE.Group,
  kneeGroup: THREE.Group,
  footGroup: THREE.Group,
  hipX: number,
  hipY: number,
  hipZ: number,
  targetX: number,
  targetY: number,
  targetZ: number,
  desiredFootPitch: number
): void {
  hipGroup.position.set(hipX, hipY, hipZ);

  const dx = targetX - hipX;
  const dy = targetY - hipY;
  const dz = targetZ - hipZ;

  // Natural lateral hip abduction for weight-shift balance
  const hipRollZ = THREE.MathUtils.clamp(Math.atan2(dx, Math.max(0.18, -dy)), -0.26, 0.26);
  const planarY = -Math.hypot(dx, Math.min(-0.04, dy));
  const planarZ = dz;

  // Clamp reach strictly inside (|L1-L2|, L1+L2) to preserve organic knee micro-flexion & prevent NaN
  const d = THREE.MathUtils.clamp(
    Math.hypot(planarY, planarZ),
    Math.abs(IK_LEG_L1 - IK_LEG_L2) + 0.06,
    IK_LEG_L1 + IK_LEG_L2 - 0.008
  );

  // Angle from straight down (-Y) toward forward (-Z)
  const baseAngle = Math.atan2(-planarZ, -planarY);
  const cosHipOff = THREE.MathUtils.clamp(
    (IK_LEG_L1 * IK_LEG_L1 + d * d - IK_LEG_L2 * IK_LEG_L2) / (2 * IK_LEG_L1 * d),
    -1,
    1
  );
  const hipOff = Math.acos(cosHipOff);
  const thighPitch = baseAngle + hipOff;

  const cosKnee = THREE.MathUtils.clamp(
    (IK_LEG_L1 * IK_LEG_L1 + IK_LEG_L2 * IK_LEG_L2 - d * d) / (2 * IK_LEG_L1 * IK_LEG_L2),
    -1,
    1
  );
  const kneePitch = -(Math.PI - Math.acos(cosKnee)); // Always <= 0 (anatomical backward knee bend)

  hipGroup.rotation.set(thighPitch, 0, hipRollZ);
  kneeGroup.rotation.set(kneePitch, 0, 0);
  // Counter-rotate ankle so cleat stays flat on ground (or follows heel-strike/toe-off roll)
  footGroup.rotation.set(desiredFootPitch - (thighPitch + kneePitch), 0, -hipRollZ);
}

/**
 * Exact 3D Analytical 2-Bone Arm Inverse Kinematics in upperBody local space.
 * Dynamically bends organic shoulders & elbows to keep gloved hands locked onto the paintball marker
 * even as the shoulders counter-rotate and tilt against the hips during locomotion!
 */
function solveTwoBoneArmIK(
  shoulderGroup: THREE.Group,
  elbowGroup: THREE.Group,
  handTargetLocal: THREE.Vector3,
  poleX: number,
  poleY: number,
  poleZ: number
): void {
  const S = shoulderGroup.position;
  _ikToTarget.subVectors(handTargetLocal, S);
  const rawDist = _ikToTarget.length();
  if (rawDist < 1e-4) return;

  const dist = THREE.MathUtils.clamp(
    rawDist,
    Math.abs(IK_ARM_U - IK_ARM_F) + 0.08,
    IK_ARM_U + IK_ARM_F - 0.012
  );
  _ikDir.copy(_ikToTarget).multiplyScalar(1 / rawDist);

  // Law of Cosines elbow projection
  const a = (IK_ARM_U * IK_ARM_U + dist * dist - IK_ARM_F * IK_ARM_F) / (2 * dist);
  const h = Math.sqrt(Math.max(0, IK_ARM_U * IK_ARM_U - a * a));

  // Orthogonalize anatomical elbow pole hint against shoulder->hand axis
  _ikPole.set(poleX, poleY, poleZ);
  const poleDot = _ikPole.dot(_ikDir);
  _ikBendDir.copy(_ikPole).addScaledVector(_ikDir, -poleDot);
  const bendLen = _ikBendDir.length();
  if (bendLen > 1e-4) {
    _ikBendDir.multiplyScalar(1 / bendLen);
  } else {
    _ikBendDir.set(0, -1, 0);
  }

  // Exact 3D elbow joint position
  _ikElbowPos.copy(S).addScaledVector(_ikDir, a).addScaledVector(_ikBendDir, h);

  // Orient upper arm (-Y axis points from shoulder -> elbow)
  _ikUpperDir.subVectors(_ikElbowPos, S).normalize();
  shoulderGroup.quaternion.setFromUnitVectors(_ikNegY, _ikUpperDir);

  // Orient forearm (-Y axis points from elbow -> hand target in shoulder local space)
  _ikForeDir.subVectors(handTargetLocal, _ikElbowPos).normalize();
  _ikQuatInv.copy(shoulderGroup.quaternion).invert();
  _ikLocalForeDir.copy(_ikForeDir).applyQuaternion(_ikQuatInv).normalize();
  elbowGroup.quaternion.setFromUnitVectors(_ikNegY, _ikLocalForeDir);
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    return /swiftshader|llvmpipe|softpipe|warp|microsoft basic render|mesa.*software|angle.*swiftshader/i.test(
      rendererStr
    );
  } catch {
    return false;
  }
}

function getArenaAtmosphere(arena: ArenaDef): {
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
} {
  if (arena.id === 'bursa_uludag') {
    // Soft, Eye-Comfortable Uludağ Winter Daylight — bright snow bounce fill so barriers never look dark
    return {
      skyColor: 0xa4c3e0,
      fogColor: 0xdfe9f3,
      fogDensity: 0.002,
      sunColor: 0xfff8ee,
      sunIntensity: 1.24,
      sunPos: [-38, 28, 18],
      hemiSky: 0xe6f0fa,
      hemiGround: 0xd0ddec,
      hemiIntensity: 1.56,
    };
  }
  if (arena.id === 'akdamar_van') {
    // Soft Anatolian spring daylight — lower sun-to-fill contrast so 3D bunkers blend naturally with the photo
    return {
      skyColor: 0xabc8e0,
      fogColor: 0xc5dced,
      fogDensity: 0,
      sunColor: 0xfef4e6,
      sunIntensity: 1.62,
      sunPos: [22, 42, 34],
      hemiSky: 0xc2def2,
      hemiGround: 0xa49878,
      hemiIntensity: 1.4,
    };
  }
  if (arena.id === 'cqb_hangar') {
    return {
      skyColor: 0x26303c,
      fogColor: 0x26303c,
      fogDensity: 0.012,
      sunColor: 0xfdf2e0,
      sunIntensity: 1.26,
      sunPos: [18, 28, 14],
      hemiSky: 0xdce8f8,
      hemiGround: 0x526072,
      hemiIntensity: 1.3,
    };
  }
  if (arena.id === 'champions_dome') {
    // Soft golden-hour warm sunset pine summit
    return {
      skyColor: 0xd4a486,
      fogColor: 0xd1a284,
      fogDensity: 0.0052,
      sunColor: 0xf8d4a6,
      sunIntensity: 1.52,
      sunPos: [38, 18, 22],
      hemiSky: 0xfbe2c8,
      hemiGround: 0x665947,
      hemiIntensity: 1.3,
    };
  }
  // Natural soft woodland daylight for Pine-Forest Paintball Park
  return {
    skyColor: 0xd2dcdf,
    fogColor: 0xd0dad9,
    fogDensity: 0.0046,
    sunColor: 0xfef1de,
    sunIntensity: 1.5,
    sunPos: [-26, 31, -20],
    hemiSky: 0xebf2f5,
    hemiGround: 0x705f4c,
    hemiIntensity: 1.34,
  };
}

export class PaintballEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private composerRenderTarget: THREE.WebGLRenderTarget | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private sharpenPass: ShaderPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;

  private isSoftwareGl: boolean;
  private isCompactDevice: boolean;
  private maxDecals: number;
  private qualityTier: 0 | 1 | 2 = 2; // 2: Bloom+Shadows, 1: Direct AA+Shadows, 0: Direct AA (ultra-fast)
  private avgFrameMs = 16.6;
  private slowFrameCount = 0;
  private destroyed = false;
  private suspended = false;
  private rafId = 0;
  private timerId = 0;
  private lastFrameMs = 0;
  private gameSpeed = 1.0;
  private hudEmitAccum = 0;
  private lastHudKey = '';

  private profile: PlayerProfile;
  private arena: ArenaDef;
  private gameState: GameState = 'TITLE_MENU';

  private players: PlayerEntity[] = [];
  private characterRigs = new Map<string, CharacterModelRig>();
  private playerGroundY = new Map<string, number>();
  private botDropY = new Map<string, number>();
  private botVelY = new Map<string, number>();
  private locoStates = new Map<
    string,
    {
      actualVx: number;
      actualVy: number;
      legsYaw: number;
      stuckTimer: number;
      avoidSign: number;
      avoidHoldTimer: number;
      visWx: number;
      visWz: number;
      visInit: boolean;
      prevMoveAngle: number;
      backpedaling: boolean;
      springY: number;
      springVel: number;
      lastStepIdx: number;
      crouchBlend: number;
      strideBlend: number;
      sprintBlend: number;
      strafeBank: number;
      // World-space planted foot locking for 0.00m ground slip
      leftPlanted: boolean;
      leftPlantWx: number;
      leftPlantWz: number;
      rightPlanted: boolean;
      rightPlantWx: number;
      rightPlantWz: number;
      // Tactical combat AI state (under-fire cover reflex, crouch pop-up & left-right strafing)
      underFireTimer: number;
      threatX: number;
      threatY: number;
      coverIsLow: boolean;
      coverCyclePhase: 'duck' | 'popup';
      coverCycleTimer: number;
      strafeDir: number;
      strafeSwitchTimer: number;
      evadeCrouchTimer: number;
      urgentSprint: boolean;
      aimBraceBlend: number;
      aiLean: number;
      aiLeanTarget: number;
      claimedBunkerId: string | null;
      coverRelocateTimer: number;
    }
  >();
  private fpWeaponRig: FirstPersonWeaponRig | null = null;
  private fpWeaponKey = '';

  private arenaRig: ArenaEnvironmentRig | null = null;
  private boatIntro: AkdamarBoatIntro | null = null;
  private boatIntroProgress = 0;
  private boatIntroTitle: string | null = null;
  private boatIntroSubtitle: string | null = null;
  private powerUps: PowerUpItem[] = [];
  private powerUpRigs = new Map<string, PowerUpRig>();

  private projectiles: Projectile3D[] = [];
  private projectilePool: Projectile3D[] = [];
  private activePaintballData: Paintball[] = [];
  private sharedBallGeo: THREE.SphereGeometry;
  private sharedTrailGeo: THREE.CylinderGeometry;

  private droplets: Droplet3D[] = [];
  private dropletInstancedMesh: THREE.InstancedMesh | null = null;
  private dropletInstancedMat: THREE.MeshStandardMaterial | null = null;
  private sharedDropletGeo: THREE.SphereGeometry;

  // Pooled HPA compressed-air muzzle smoke puffs & boot-kick ground dust clouds (zero per-frame GC!)
  private puffs: Puff3D[] = [];
  private puffTex: THREE.CanvasTexture;

  private splatterTextures: THREE.CanvasTexture[];
  private sharedDecalGeo: THREE.PlaneGeometry;
  private decals: Decal3D[] = [];
  private decalCursor = 0;

  // Ambient drifting atmospheric dust motes / sunlit forest pollen (transform-only drift, zero per-frame GPU buffer uploads)
  private pollenPoints: THREE.Points | null = null;
  private pollenGeo: THREE.BufferGeometry | null = null;
  private pollenMat: THREE.PointsMaterial | null = null;
  private pollenTex: THREE.CanvasTexture | null = null;
  private dustPoints2: THREE.Points | null = null;
  private dustGeo2: THREE.BufferGeometry | null = null;
  // GPU-animated wind-driven depth-layered snowfall for Uludağ (1 draw call, 0 CPU vertex uploads!)
  private snowPoints: THREE.Points | null = null;
  private snowGeo: THREE.BufferGeometry | null = null;
  private snowMat: THREE.ShaderMaterial | null = null;

  // Match & Gameplay state
  private blueScore = 0;
  private redScore = 0;
  private matchClockSec = 300;
  private elapsedTime = 0;
  private nextProjectileId = 1;
  private nextKillFeedId = 1;
  private killFeed: KillFeedItem[] = [];
  private sessionGoldEarned = 0;
  private playerEliminations = 0;
  private playerHits = 0;
  private shotsFired = 0;
  private matchSummary: MatchSummary | null = null;

  private bannerText: string | null = null;
  private bannerSubtext: string | null = null;
  private bannerTimer = 0;

  // First-person camera, HPA air, thermal mask fog, physical head-bob, landing spring & lean state
  private yaw = -Math.PI * 0.5; // Facing +X toward Red team
  private pitch = 0;
  private targetYaw = -Math.PI * 0.5;
  private targetPitch = 0;
  private prevCameraYaw = -Math.PI * 0.5;
  private prevCameraPitch = 0;
  private lookSensitivity = 1.0; // User adjustable 0.4..2.0
  private currentEyeHeight = EYE_HEIGHT_STAND;
  private playerJumpY = 0;
  private playerVelY = 0;
  private landDip = 0;
  private landSpringY = 0;
  private landSpringVel = 0;
  private landPitchKick = 0;
  private leanAmount = 0; // -1 (Q left) to +1 (E right)
  private leanVel = 0;
  private headBobX = 0;
  private headBobY = 0;
  private headBobRoll = 0;
  private lastHumanStepHalf = 0;
  private isSprinting = false;
  private maskFog = 0; // 0..1 condensation on thermal goggle lens while sprinting / combat
  private breathTimer = 0;
  private breathExhale = false;
  private breathPulse = 0;
  private suppression = 0; // 0..1 near-miss tunnel focus shift & audio ducking
  private adrenaline = 0; // 0..1 combat exertion / heartbeat intensity
  private nearMissCooldown = 0;
  private heartbeatTimer = 0;
  private crosshairSpread = 0.2;
  private firingSpreadBloom = 0;
  private visorDrips: VisorPaintDrip[] = [];
  private nextVisorDripId = 1;
  private visorWipeDelay = 0;
  private visorWipeProgress = 0; // 0 when idle, 0..1 animated glove sweeping visor clean
  private visorWipeDir = 1;
  private playerHpaPsi = 3000;
  private readonly playerMaxHpaPsi = 3000;
  private adsBlend = 0;
  private recoilKick = 0;
  private recoilRoll = 0;
  private muzzleFlashSpin = 0;
  private weaponBobTime = 0;
  private swayX = 0;
  private swayY = 0;
  private weaponLagX = 0;
  private weaponLagY = 0;
  private weaponLagRoll = 0;
  private enemyOnCrosshair = false;
  private enemyTargetLock = 0;
  private autoFireEnabled = true;
  private autoFireReady = false;
  private autoFireTargetYawDiff = 0;
  private autoFireTargetPitchDiff = 0;
  private gameMode: GameMode = 'quick';
  private botDifficulty: BotDifficulty = 'amateur';
  private trialWeaponId: WeaponId | null = null;
  private tournamentTier: TournamentTier | null = null;
  private tournamentRoundIndex = 0;
  private matchTargetScoreOverride: number | null = null;
  private onlineSlots: LobbySlot[] | null = null;
  private localSlotId: string | null = null;
  private playerTeam: TeamId = 'blue';
  private backfillNotice: string | null = null;
  private backfillNoticeTimer = 0;
  private netSyncTimer = 0;
  private onOnlineLocalState?: (state: Omit<RemotePlayerStateMsg, 'slotId'>) => void;
  private onOnlineLocalFire?: (fire: Omit<RemotePlayerFireMsg, 'slotId'>) => void;
  private onOnlineScoreSync?: (blue: number, red: number, clockSec: number) => void;
  private hitMarkerTimer = 0;
  private hitMarkerElim = false;
  private damageFlash = 0;
  private shakeIntensity = 0;
  private fireShake = 0;
  private titleOrbitAngle = 0;

  // Input state
  private keys = new Set<string>();
  private mouseDownLeft = false;
  private mouseDownRight = false;
  private mouseDraggingFallback = false;
  private mouseCapturePointerId: number | null = null;
  private lastDragX = 0;
  private lastDragY = 0;
  private isPointerLocked = false;
  private pointerLockEnteredMs = 0;
  private lastPointerLockExitMs = 0;
  private canvasLookPointerId: number | null = null;
  private lastCanvasLookX = 0;
  private lastCanvasLookY = 0;
  private lastTouchInputMs = 0;
  private adsToggled = false;
  private touchFiring = false;
  private moveJoyX = 0;
  private moveJoyY = 0;

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onMatchComplete: (summary: MatchSummary) => void;

  constructor(
    container: HTMLElement,
    profile: PlayerProfile,
    initialArenaId: ArenaId,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onMatchComplete: (summary: MatchSummary) => void
  ) {
    this.container = container;
    this.profile = profile;
    this.arena = ARENAS[initialArenaId];
    this.onHudUpdate = onHudUpdate;
    this.onMatchComplete = onMatchComplete;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.isCompactDevice =
      typeof window !== 'undefined' &&
      (window.innerWidth <= 900 || 'ontouchstart' in window);
    // Strictly cap accumulated paint decals at 40 for locked 60 FPS on tablets & mobile devices
    this.maxDecals = 40;

    // Razor-sharp HiDPI WebGL renderer capped at 1.5x DPR for crystal-clear visuals & 60 FPS on tablets
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    const initialDpr = Math.min(window.devicePixelRatio || 1, this.isSoftwareGl ? 1.0 : 1.5);
    this.renderer.setPixelRatio(initialDpr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    // Scene & PMREM IBL generator (populated per arena from real 2K sky equirectangular map!)
    this.scene = new THREE.Scene();
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();

    // Camera (First-Person perspective with extended far plane for Lake Van, Gevaş Pier & 360° sky panorama)
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(70, w / h, 0.1, 760);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Lights — fast crisp directional sunlight + sky/ground hemisphere + subtle cool rim bounce fill
    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x2c4a32, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff6e5, 2.75);
    this.sunLight.position.set(-28, 28, -22);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowRes = this.isSoftwareGl ? 512 : this.isCompactDevice ? 1024 : 1536;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.sunLight.shadow.radius = this.isCompactDevice ? 2.2 : 3.0;
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 96;
    this.sunLight.shadow.camera.left = -28;
    this.sunLight.shadow.camera.right = 28;
    this.sunLight.shadow.camera.top = 18;
    this.sunLight.shadow.camera.bottom = -18;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.022;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0xd6e6f6, 0.78);
    this.fillLight.position.set(24, 18, 16);
    this.scene.add(this.fillLight);

    // Crisp HDR Post-Processing Pipeline (desktop only): 2x Hardware MSAA HalfFloat target + half-res UnrealBloomPass + OutputPass + FidelityFX CAS
    if (!this.isSoftwareGl && !this.isCompactDevice) {
      const msaaSamples = this.renderer.capabilities.isWebGL2
        ? Math.min(2, this.renderer.capabilities.maxSamples || 2)
        : 0;
      this.composerRenderTarget = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        samples: msaaSamples,
      });
      this.composer = new EffectComposer(this.renderer, this.composerRenderTarget);
      this.composer.setPixelRatio(initialDpr);
      this.composer.setSize(w, h);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(128, Math.floor(w * 0.5)), Math.max(96, Math.floor(h * 0.5))),
        0.24,
        0.4,
        0.86
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
      this.sharpenPass = new ShaderPass(CAS_SHARPEN_SHADER);
      this.sharpenPass.uniforms.uResolution.value.set(
        Math.max(1, Math.floor(w * initialDpr)),
        Math.max(1, Math.floor(h * initialDpr))
      );
      this.composer.addPass(this.sharpenPass);
    } else {
      this.qualityTier = this.isSoftwareGl ? 0 : 1;
    }

    // Shared pooled geometries & splatter textures
    this.sharedBallGeo = new THREE.SphereGeometry(0.11, 10, 10);
    this.sharedTrailGeo = new THREE.CylinderGeometry(0.052, 0.006, 1.0, 6, 1, true);
    this.sharedDropletGeo = new THREE.SphereGeometry(0.056, 6, 6);
    this.sharedDecalGeo = new THREE.PlaneGeometry(1, 1);
    this.splatterTextures = createSplatterTextures();
    this.puffTex = createSoftPuffTexture();

    this.initPools();
    this.initForestPollen();
    this.buildArenaScene();
    this.rebuildFirstPersonWeapon();
    this.setupMatchEntities(false);
    this.handleResize();
    this.bindEvents();
    this.emitHud(true);

    this.lastFrameMs = performance.now();
    this.scheduleNextFrame();
  }

  private initPools(): void {
    // Projectile pool (56 simultaneous paintballs + velocity-aligned aerodynamic air-tracer streaks)
    for (let i = 0; i < 56; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: 0x7dd3fc,
        emissiveIntensity: 0.5,
        roughness: 0.2,
        metalness: 0.05,
      });
      const mesh = new THREE.Mesh(this.sharedBallGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);

      const trailMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const trailMesh = new THREE.Mesh(this.sharedTrailGeo, trailMat);
      trailMesh.visible = false;
      this.scene.add(trailMesh);

      this.projectilePool.push({
        data: {
          id: 0,
          ownerId: '',
          team: 'blue',
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          radius: 5,
          damage: 1,
          color: '#0EA5E9',
          highlightColor: '#7DD3FC',
          traveled: 0,
          maxRange: 750,
          height: 1.4,
          vz: 0,
          alive: false,
        },
        wx: 0,
        wy: 0,
        wz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        nearMissed: false,
        mesh,
        mat,
        trailMesh,
        trailMat,
      });
    }

    // Single-draw-call InstancedMesh pool for 3D wet paint droplets & snow powder impact bursts (60 FPS mobile!)
    const dropletCount = this.isSoftwareGl ? 64 : this.isCompactDevice ? 128 : 180;
    this.dropletInstancedMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.06,
      envMapIntensity: 1.25,
    });
    this.dropletInstancedMesh = new THREE.InstancedMesh(
      this.sharedDropletGeo,
      this.dropletInstancedMat,
      dropletCount
    );
    this.dropletInstancedMesh.frustumCulled = false;
    this.dropletInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < dropletCount; i++) {
      this.dropletInstancedMesh.setMatrixAt(i, _dropZeroMatrix);
      this.dropletInstancedMesh.setColorAt(i, _dropColor.setHex(0xffffff));
      this.droplets.push({
        active: false,
        wx: 0,
        wy: 0,
        wz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        baseScale: 1,
        isSnow: false,
      });
    }
    this.dropletInstancedMesh.instanceMatrix.needsUpdate = true;
    if (this.dropletInstancedMesh.instanceColor) {
      this.dropletInstancedMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.dropletInstancedMesh);

    // Soft smoke, snow-impact mist & woodland boot-dust puff sprite pool (zero per-frame GC!)
    const puffCount = this.isSoftwareGl ? 32 : 72;
    for (let i = 0; i < puffCount; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.puffTex,
        color: 0xeef2f6,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      this.puffs.push({
        active: false,
        wx: 0,
        wy: 0,
        wz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        startScale: 0.2,
        endScale: 0.7,
        baseOpacity: 0.35,
        drag: 3.5,
        sprite,
        mat,
      });
    }

    // Bounded fading & live-dripping glossy wet 3D paint splatter decals pool
    for (let i = 0; i < this.maxDecals; i++) {
      const tex = this.splatterTextures[i % this.splatterTextures.length];
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        color: 0x0ea5e9,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.14,
        roughness: 0.14,
        metalness: 0.08,
        envMapIntensity: 1.35,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.sharedDecalGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 2;
      this.scene.add(mesh);
      this.decals.push({
        mesh,
        mat,
        createdAt: 0,
        maxAge: 28,
        active: false,
        baseY: 0,
        baseScaleX: 0.5,
        baseScaleY: 0.5,
        isVertical: false,
        dripFactor: 0.35,
      });
    }
  }

  private initForestPollen(): void {
    // Soft glowing circular dust-mote sprite texture (avoids hard square pixels)
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.35, 'rgba(255, 252, 238, 0.72)');
      grad.addColorStop(0.75, 'rgba(255, 248, 224, 0.16)');
      grad.addColorStop(1, 'rgba(255, 248, 224, 0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
    }
    this.pollenTex = new THREE.CanvasTexture(c);

    const fieldW = WORLD_WIDTH * WORLD_SCALE;
    const fieldD = WORLD_HEIGHT * WORLD_SCALE;

    const count1 = this.isSoftwareGl ? 65 : 135;
    const positions1 = new Float32Array(count1 * 3);
    for (let i = 0; i < count1; i++) {
      positions1[i * 3] = (Math.random() - 0.5) * (fieldW + 4);
      positions1[i * 3 + 1] = 0.45 + Math.random() * 6.4;
      positions1[i * 3 + 2] = (Math.random() - 0.5) * (fieldD + 4);
    }
    this.pollenGeo = new THREE.BufferGeometry();
    this.pollenGeo.setAttribute('position', new THREE.BufferAttribute(positions1, 3));
    this.pollenMat = new THREE.PointsMaterial({
      color: 0xfff8dc,
      map: this.pollenTex,
      size: 0.12,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.pollenPoints = new THREE.Points(this.pollenGeo, this.pollenMat);
    this.scene.add(this.pollenPoints);

    // Secondary slower counter-drifting fine dust layer for parallax atmospheric depth
    const count2 = this.isSoftwareGl ? 40 : 80;
    const positions2 = new Float32Array(count2 * 3);
    for (let i = 0; i < count2; i++) {
      positions2[i * 3] = (Math.random() - 0.5) * (fieldW + 2);
      positions2[i * 3 + 1] = 0.6 + Math.random() * 5.2;
      positions2[i * 3 + 2] = (Math.random() - 0.5) * (fieldD + 2);
    }
    this.dustGeo2 = new THREE.BufferGeometry();
    this.dustGeo2.setAttribute('position', new THREE.BufferAttribute(positions2, 3));
    this.dustPoints2 = new THREE.Points(this.dustGeo2, this.pollenMat);
    this.scene.add(this.dustPoints2);

    // Dedicated GPU-animated depth-layered Uludağ alpine snowfall (1 draw call, 0 CPU buffer uploads!)
    const snowCount = this.isSoftwareGl ? 280 : this.isCompactDevice ? 740 : 1120;
    const snowSpanX = fieldW + 14;
    const snowSpanY = 12.5;
    const snowSpanZ = fieldD + 14;
    const snowPos = new Float32Array(snowCount * 3);
    const snowSizes = new Float32Array(snowCount);
    const snowSpeeds = new Float32Array(snowCount);
    const snowPhases = new Float32Array(snowCount);
    for (let i = 0; i < snowCount; i++) {
      snowPos[i * 3] = (Math.random() - 0.5) * snowSpanX;
      snowPos[i * 3 + 1] = Math.random() * snowSpanY;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * snowSpanZ;
      snowSizes[i] = 2.6 + Math.random() * 5.2;
      snowSpeeds[i] = 0.72 + Math.random() * 1.15;
      snowPhases[i] = Math.random() * Math.PI * 2;
    }
    this.snowGeo = new THREE.BufferGeometry();
    this.snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    this.snowGeo.setAttribute('aSize', new THREE.BufferAttribute(snowSizes, 1));
    this.snowGeo.setAttribute('aSpeed', new THREE.BufferAttribute(snowSpeeds, 1));
    this.snowGeo.setAttribute('aPhase', new THREE.BufferAttribute(snowPhases, 1));

    this.snowMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBoxSize: { value: new THREE.Vector3(snowSpanX, snowSpanY, snowSpanZ) },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aSpeed;
        attribute float aPhase;
        uniform float uTime;
        uniform vec3 uBoxSize;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          // Continuous diagonal alpine mountain wind + swirling eddies wrapped seamlessly inside arena volume
          float gust = sin(uTime * 0.45 + aPhase) * 1.15;
          p.x = mod(p.x + uTime * (0.95 + aSpeed * 0.35) + gust + uBoxSize.x * 0.5, uBoxSize.x) - uBoxSize.x * 0.5;
          p.y = mod(p.y - uTime * (1.25 * aSpeed), uBoxSize.y) + 0.15;
          p.z = mod(p.z + uTime * 0.42 + cos(uTime * 0.38 + aPhase * 1.3) * 0.85 + uBoxSize.z * 0.5, uBoxSize.z) - uBoxSize.z * 0.5;

          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          float dist = max(1.2, -mvPos.z);
          gl_PointSize = clamp((aSize * 24.0 * uPixelRatio) / dist, 1.4, 15.0);
          // Soft fade near camera lens & distant horizon for velvety depth-of-field snow
          float nearFade = smoothstep(0.9, 2.8, dist);
          float farFade = 1.0 - smoothstep(26.0, 56.0, dist);
          float floorFade = smoothstep(0.15, 0.9, p.y);
          vAlpha = nearFade * farFade * floorFade * (0.58 + 0.32 * sin(aPhase + uTime * 1.4));
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;
          float soft = 1.0 - smoothstep(0.14, 0.5, d);
          vec3 snowCol = mix(vec3(0.84, 0.93, 1.0), vec3(1.0, 1.0, 1.0), soft);
          gl_FragColor = vec4(snowCol, soft * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.snowPoints = new THREE.Points(this.snowGeo, this.snowMat);
    this.snowPoints.frustumCulled = false;
    this.snowPoints.visible = false;
    this.scene.add(this.snowPoints);
  }

  private updateForestPollen(): void {
    const t = this.elapsedTime;
    // Animate dynamic arena props (e.g., Bursa/Uludağ overhead yellow ski-lift T-bar hangers)
    this.arenaRig?.update?.(t);

    if (this.arena.id === 'bursa_uludag') {
      if (this.snowMat && this.snowPoints?.visible) {
        this.snowMat.uniforms.uTime.value = t;
      }
      return;
    }

    if (this.pollenPoints && this.pollenPoints.visible) {
      // Pure object transform drift — zero per-frame vertex buffer uploads!
      this.pollenPoints.position.set(
        Math.sin(t * 0.24) * 1.05,
        Math.sin(t * 0.38) * 0.28,
        Math.cos(t * 0.19) * 0.92
      );
    }
    if (this.dustPoints2 && this.dustPoints2.visible) {
      this.dustPoints2.position.set(
        Math.cos(t * 0.17 + 1.2) * 0.85,
        Math.cos(t * 0.31 + 0.5) * 0.22,
        Math.sin(t * 0.23 + 0.8) * 0.78
      );
    }
  }

  private getPlayerGroundY(p: PlayerEntity): number {
    return this.playerGroundY.get(p.id) ?? 0;
  }

  private getTerrainGroundY(_wx: number, _wz: number): number {
    return 0;
  }

  private buildArenaScene(): void {
    // Dispose previous arena 3D meshes, geometries, materials, textures, PMREM env & WebGL render lists
    if (this.arenaRig) {
      this.scene.remove(this.arenaRig.group);
      this.arenaRig.dispose();
      this.arenaRig = null;
    }
    if (this.envRenderTarget) {
      this.scene.environment = null;
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    this.clearDecals();
    this.clearProjectiles();
    this.renderer.renderLists.dispose();

    const isIndoor = this.arena.id === 'cqb_hangar';
    const isSnow = this.arena.id === 'bursa_uludag';
    const isAkdamar = this.arena.id === 'akdamar_van';
    const isSunset = this.arena.id === 'champions_dome';
    paintballAudio.setAcousticSpace(isIndoor);

    const atmo = getArenaAtmosphere(this.arena);
    const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    // Solid fallback color only — Akdamar 360° photo skybox renders directly on a high-res BackSide
    // sphere (zero scene.background CubeMap downsampling, zero blur, zero PMREMGenerator softening!)
    this.scene.background = new THREE.Color(atmo.skyColor);
    this.scene.backgroundBlurriness = 0;
    this.scene.backgroundIntensity = 1.0;
    this.scene.backgroundRotation.set(0, 0, 0);
    this.scene.fog = isAkdamar ? null : new THREE.FogExp2(atmo.fogColor, atmo.fogDensity);
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = isSnow ? 0.98 : 0.94;
    const desiredFar = 760;
    if (this.camera.far !== desiredFar) {
      this.camera.far = desiredFar;
      this.camera.updateProjectionMatrix();
    }
    this.sunLight.color.setHex(atmo.sunColor);
    this.sunLight.intensity = atmo.sunIntensity;
    this.sunLight.position.set(atmo.sunPos[0], atmo.sunPos[1], atmo.sunPos[2]);
    this.sunLight.shadow.camera.left = isAkdamar ? -34 : -28;
    this.sunLight.shadow.camera.right = isAkdamar ? 34 : 28;
    this.sunLight.shadow.camera.top = isAkdamar ? 24 : 18;
    this.sunLight.shadow.camera.bottom = isAkdamar ? -24 : -18;
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = isAkdamar ? 114 : 96;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.022;
    this.sunLight.shadow.radius = isSunset ? 2.0 : this.isCompactDevice ? 2.6 : 3.6;
    this.sunLight.shadow.camera.updateProjectionMatrix();
    this.hemiLight.color.setHex(atmo.hemiSky);
    this.hemiLight.groundColor.setHex(atmo.hemiGround);
    this.hemiLight.intensity = atmo.hemiIntensity;
    this.fillLight.color.setHex(isAkdamar ? 0xcde4f6 : 0xdbe8f5);
    this.fillLight.intensity = isAkdamar ? 0.88 : 0.9;
    this.fillLight.position.set(isAkdamar ? -24 : 24, 18, isAkdamar ? -22 : 16);

    if (this.snowPoints) {
      this.snowPoints.visible = isSnow;
      if (this.snowMat) {
        this.snowMat.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
      }
    }
    if (this.pollenPoints && this.pollenMat) {
      this.pollenPoints.visible = !isSnow;
      if (this.dustPoints2) this.dustPoints2.visible = !isSnow && !isAkdamar && !isSunset;
      if (isIndoor) {
        this.pollenMat.color.setHex(0xfef3c7);
        this.pollenMat.opacity = 0.45;
        this.pollenMat.size = 0.13;
      } else if (isAkdamar) {
        // Delicate pale pink-white spring almond petals drifting over the Akdamar Island courtyard
        this.pollenMat.color.setHex(0xffdce8);
        this.pollenMat.opacity = 0.34;
        this.pollenMat.size = 0.12;
      } else if (!isSnow) {
        this.pollenMat.color.setHex(isSunset ? 0xffe4b0 : 0xfff8dc);
        this.pollenMat.opacity = isSunset ? 0.32 : 0.38;
        this.pollenMat.size = 0.11;
      }
    }

    if (this.bloomPass) {
      this.bloomPass.threshold = isSnow ? 1.38 : isAkdamar ? 1.36 : isIndoor ? 1.02 : 1.14;
      this.bloomPass.strength = isSnow ? 0.02 : isAkdamar ? 0.02 : isIndoor ? 0.11 : 0.055;
      this.bloomPass.radius = isSnow ? 0.18 : isAkdamar ? 0.18 : isIndoor ? 0.36 : 0.25;
    }

    this.arenaRig = createArenaEnvironment(this.arena, anisotropy, atmo.sunPos);
    this.scene.add(this.arenaRig.group);

    // Never pass 360° background photos through PMREMGenerator (prevents low-res blur);
    // use clean lightweight RoomEnvironment strictly for metallic weapon/barrel PBR reflections.
    if (isAkdamar || !this.arenaRig.skyTexture) {
      const roomEnv = new RoomEnvironment();
      this.envRenderTarget = this.pmremGenerator.fromScene(roomEnv, 0.04);
      roomEnv.dispose();
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = isAkdamar ? 0.62 : 0.6;
    } else {
      this.envRenderTarget = this.pmremGenerator.fromEquirectangular(this.arenaRig.skyTexture);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 0.74;
    }
  }

  private getActiveHumanWeaponId(): WeaponId {
    if (this.gameMode === 'training' && this.trialWeaponId && WEAPONS[this.trialWeaponId]) {
      return this.trialWeaponId;
    }
    return this.profile.equippedWeapon;
  }

  private getEffectiveTargetScore(): number {
    return this.matchTargetScoreOverride ?? this.arena.targetScore;
  }

  private rebuildFirstPersonWeapon(): void {
    const skin = PAINT_SKINS[this.profile.equippedSkin] ?? PAINT_SKINS.cobalt;
    const activeWeapon = this.getActiveHumanWeaponId();
    const key = `${activeWeapon}_${skin.id}`;
    if (key === this.fpWeaponKey && this.fpWeaponRig) return;

    if (this.fpWeaponRig) {
      this.camera.remove(this.fpWeaponRig.root);
      this.fpWeaponRig.dispose();
      this.fpWeaponRig = null;
    }

    this.fpWeaponKey = key;
    const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.fpWeaponRig = createFirstPersonMarker(
      activeWeapon,
      skin.paint,
      skin.paintLight,
      anisotropy
    );
    this.fpWeaponRig.root.position.set(0.21, -0.22, -0.44);
    this.camera.add(this.fpWeaponRig.root);
  }

  private clearDecals(): void {
    for (const d of this.decals) {
      d.active = false;
      d.mesh.visible = false;
    }
    this.decalCursor = 0;
  }

  private clearProjectiles(): void {
    while (this.projectiles.length > 0) {
      const p = this.projectiles.pop()!;
      p.data.alive = false;
      p.mesh.visible = false;
      p.trailMesh.visible = false;
      this.projectilePool.push(p);
    }
    for (let i = 0; i < this.droplets.length; i++) {
      this.droplets[i].active = false;
      this.dropletInstancedMesh?.setMatrixAt(i, _dropZeroMatrix);
    }
    if (this.dropletInstancedMesh) {
      this.dropletInstancedMesh.instanceMatrix.needsUpdate = true;
    }
    for (const pf of this.puffs) {
      pf.active = false;
      pf.sprite.visible = false;
    }
  }

  private clearPowerUpRigs(): void {
    for (const rig of this.powerUpRigs.values()) {
      this.scene.remove(rig.group);
      rig.dispose();
    }
    this.powerUpRigs.clear();
  }

  private clearCharacterRigs(): void {
    for (const rig of this.characterRigs.values()) {
      this.scene.remove(rig.root);
      rig.dispose();
    }
    this.characterRigs.clear();
    this.locoStates.clear();
  }

  public setProfile(profile: PlayerProfile): void {
    this.profile = profile;
    this.rebuildFirstPersonWeapon();
    const human = this.players.find((p) => p.isHuman);
    if (human) {
      const skin = PAINT_SKINS[profile.equippedSkin] ?? PAINT_SKINS.cobalt;
      human.weaponId = profile.equippedWeapon;
      human.paintColor = skin.paint;
      human.paintLight = skin.paintLight;
      human.maxAmmo = getUpgradedHopper(profile.upgrades);
      human.ammo = Math.min(human.ammo, human.maxAmmo);
    }
  }

  public setArena(arenaId: ArenaId): void {
    if (this.arena.id === arenaId) return;
    this.arena = ARENAS[arenaId];
    this.buildArenaScene();
    this.setupMatchEntities(false);
    this.emitHud(true);
  }

  private clearBoatIntro(): void {
    if (this.boatIntro) {
      this.scene.remove(this.boatIntro.group);
      this.boatIntro.dispose();
      this.boatIntro = null;
    }
    this.boatIntroProgress = 0;
    this.boatIntroTitle = null;
    this.boatIntroSubtitle = null;
    paintballAudio.stopBoatAmbience();
  }

  public skipBoatIntro(): void {
    if (this.gameState !== 'BOAT_INTRO') return;
    this.beginLiveMatchFromBoatIntro();
  }

  private beginLiveMatchFromBoatIntro(): void {
    this.clearBoatIntro();
    this.gameState = 'PLAYING';
    this.yaw = -Math.PI * 0.5;
    this.pitch = 0;
    this.targetYaw = -Math.PI * 0.5;
    this.targetPitch = 0;
    this.prevCameraYaw = this.yaw;
    this.prevCameraPitch = this.pitch;
    this.camera.fov = 70;
    this.camera.updateProjectionMatrix();
    if (this.fpWeaponRig) this.fpWeaponRig.root.visible = true;

    this.bannerText = this.arena.name;
    this.bannerSubtext = `İlk ${this.arena.targetScore} puana ulaşan takım kazanır!`;
    this.bannerTimer = 2.6;

    paintballAudio.startNatureAmbience();
    paintballAudio.startActionMusic();
    this.emitHud(true);
  }

  private clearAllInputs(): void {
    this.keys.clear();
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.mouseDraggingFallback = false;
    if (this.mouseCapturePointerId !== null) {
      try {
        if (this.renderer.domElement.hasPointerCapture(this.mouseCapturePointerId)) {
          this.renderer.domElement.releasePointerCapture(this.mouseCapturePointerId);
        }
      } catch {
        // ignore
      }
      this.mouseCapturePointerId = null;
    }
    this.canvasLookPointerId = null;
    this.touchFiring = false;
    this.moveJoyX = 0;
    this.moveJoyY = 0;
  }

  public requestPointerLock(): void {
    if (this.destroyed || this.gameState !== 'PLAYING') return;
    // Do not request pointer lock during active touch play
    if (performance.now() - this.lastTouchInputMs < 1500) return;
    const canvas = this.renderer.domElement;
    if (!canvas || typeof canvas.requestPointerLock !== 'function') return;
    if (document.pointerLockElement === canvas) return;
    try {
      const maybePromise = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          // Ignore rejected lock requests (e.g. non-gesture call or sandboxed iframe)
        });
      }
    } catch {
      // Ignore pointer lock errors gracefully
    }
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
        document.exitPointerLock();
      }
    } catch {
      // ignore
    }
    this.isPointerLocked = false;
  }

  public setBotDifficulty(diff: BotDifficulty): void {
    this.botDifficulty = diff;
    this.emitHud(true);
  }

  public setOnlineHandlers(handlers: {
    onLocalState?: (state: Omit<RemotePlayerStateMsg, 'slotId'>) => void;
    onLocalFire?: (fire: Omit<RemotePlayerFireMsg, 'slotId'>) => void;
    onScoreSync?: (blue: number, red: number, clockSec: number) => void;
  }): void {
    this.onOnlineLocalState = handlers.onLocalState;
    this.onOnlineLocalFire = handlers.onLocalFire;
    this.onOnlineScoreSync = handlers.onScoreSync;
  }

  public setTrialWeapon(weaponId: WeaponId): void {
    if (!WEAPONS[weaponId]) return;
    this.trialWeaponId = weaponId;
    this.rebuildFirstPersonWeapon();
    const human = this.players.find((p) => p.isHuman);
    if (human) {
      human.weaponId = weaponId;
      const spec = WEAPONS[weaponId];
      const baseCap = getUpgradedHopper(this.profile.upgrades);
      human.maxAmmo = Math.round(baseCap * (spec.ammoMult ?? 1));
      human.ammo = human.maxAmmo;
      human.reloadTimer = 0;
      human.fireCooldown = 0;
    }
    this.emitHud(true);
  }

  public applyRemoteBackfillJoin(slot: LobbySlot, replacedBotName: string): void {
    const entity = this.players.find((p) => p.id === slot.slotId);
    if (!entity || entity.isHuman) return;
    entity.isRemoteHuman = true;
    entity.remoteClientId = slot.clientId;
    entity.name = slot.name;
    entity.weaponId = slot.weaponId;
    entity.remoteTargetX = entity.x;
    entity.remoteTargetY = entity.y;
    entity.remoteTargetAim = entity.aimAngle;
    this.backfillNotice = `${slot.name} maça bağlandı (${replacedBotName} yerine geçti)`;
    this.backfillNoticeTimer = 4.2;
    this.emitHud(true);
  }

  public applyRemoteBackfillLeave(slot: LobbySlot, departedName: string): void {
    const entity = this.players.find((p) => p.id === slot.slotId);
    if (!entity || entity.isHuman) return;
    entity.isRemoteHuman = false;
    entity.remoteClientId = undefined;
    entity.name = slot.name;
    entity.weaponId = slot.weaponId;
    this.assignInitialCover(entity);
    this.backfillNotice = `${departedName} ayrıldı · ${slot.name} devraldı`;
    this.backfillNoticeTimer = 4.2;
    this.emitHud(true);
  }

  public applyRemotePlayerState(msg: RemotePlayerStateMsg): void {
    const entity = this.players.find((p) => p.id === msg.slotId);
    if (!entity || entity.isHuman) return;
    entity.isRemoteHuman = true;
    entity.remoteTargetX = msg.x;
    entity.remoteTargetY = msg.y;
    entity.remoteTargetAim = msg.aimAngle;
    entity.vx = msg.vx;
    entity.vy = msg.vy;
    entity.aimPitch = msg.aimPitch;
    entity.crouching = msg.crouching;
    entity.hp = msg.hp;
    entity.alive = msg.alive;
    if (WEAPONS[msg.weaponId]) {
      entity.weaponId = msg.weaponId;
    }
  }

  public applyRemotePlayerFire(msg: RemotePlayerFireMsg): void {
    const entity = this.players.find((p) => p.id === msg.slotId);
    if (!entity || entity.isHuman || !entity.alive) return;
    entity.aimAngle = msg.aimAngle;
    entity.aimPitch = msg.aimPitch;
    if (WEAPONS[msg.weaponId]) {
      entity.weaponId = msg.weaponId;
    }
    entity.fireCooldown = 0;
    this.tryFireWeapon(entity);
  }

  public startMatch(
    arenaId?: ArenaId,
    options?: {
      mode?: GameMode;
      botDifficulty?: BotDifficulty;
      trialWeaponId?: WeaponId | null;
      tournamentTier?: TournamentTier | null;
      tournamentRoundIndex?: number;
      onlineSlots?: LobbySlot[] | null;
      localSlotId?: string | null;
      initialBlueScore?: number;
      initialRedScore?: number;
      initialClockSec?: number;
    }
  ): void {
    paintballAudio.unlock();
    this.clearBoatIntro();

    this.gameMode = options?.mode ?? 'quick';
    if (options?.botDifficulty) {
      this.botDifficulty = options.botDifficulty;
    }
    this.trialWeaponId = this.gameMode === 'training' ? (options?.trialWeaponId ?? this.profile.equippedWeapon) : null;
    this.tournamentTier = this.gameMode === 'tournament' ? (options?.tournamentTier ?? 'bronze') : null;
    this.tournamentRoundIndex = this.gameMode === 'tournament' ? (options?.tournamentRoundIndex ?? 0) : 0;
    this.onlineSlots = this.gameMode === 'online_hybrid' ? (options?.onlineSlots ?? null) : null;
    this.localSlotId = this.gameMode === 'online_hybrid' ? (options?.localSlotId ?? 'blue_0') : null;
    this.matchTargetScoreOverride =
      this.gameMode === 'tournament' && this.tournamentTier
        ? TOURNAMENT_CUPS[this.tournamentTier].targetScore
        : this.gameMode === 'training'
          ? 99
          : null;

    if (arenaId && arenaId !== this.arena.id) {
      this.arena = ARENAS[arenaId];
      this.buildArenaScene();
    }
    this.rebuildFirstPersonWeapon();
    this.matchSummary = null;
    this.sessionGoldEarned = 0;
    this.playerEliminations = 0;
    this.playerHits = 0;
    this.shotsFired = 0;
    this.killFeed = [];
    this.backfillNotice = null;
    this.backfillNoticeTimer = 0;
    this.adsToggled = false;
    this.clearAllInputs();
    this.damageFlash = 0;
    this.hitMarkerTimer = 0;
    this.suppression = 0;
    this.adrenaline = 0;
    this.breathPulse = 0;
    this.firingSpreadBloom = 0;
    this.visorDrips = [];
    this.visorWipeDelay = 0;
    this.visorWipeProgress = 0;
    this.setupMatchEntities(true);

    if (typeof options?.initialBlueScore === 'number') {
      this.blueScore = options.initialBlueScore;
    }
    if (typeof options?.initialRedScore === 'number') {
      this.redScore = options.initialRedScore;
    }
    if (typeof options?.initialClockSec === 'number' && options.initialClockSec > 10) {
      this.matchClockSec = options.initialClockSec;
    }

    this.gameState = 'PLAYING';
    const diffLabel = BOT_DIFFICULTY_PROFILES[this.botDifficulty].label;
    if (this.gameMode === 'tournament' && this.tournamentTier) {
      const cup = TOURNAMENT_CUPS[this.tournamentTier];
      const roundLabel = TOURNAMENT_ROUND_LABELS[this.tournamentRoundIndex] ?? 'Tur';
      this.bannerText = `${cup.name.toUpperCase()} · ${roundLabel.toUpperCase()}`;
      this.bannerSubtext = `${this.arena.name} · İlk ${this.getEffectiveTargetScore()} puana ulaşan tur atlar!`;
    } else if (this.gameMode === 'training') {
      const wName = WEAPONS[this.getActiveHumanWeaponId()]?.name ?? 'Silah';
      this.bannerText = 'ANTRENMAN · SİLAH DENEME';
      this.bannerSubtext = `${wName} · ${diffLabel} Botlar · Duraklat menüsünden silah değiştir`;
    } else if (this.gameMode === 'online_hybrid') {
      const humanCount = this.players.filter((p) => p.isHuman || p.isRemoteHuman).length;
      const botCount = Math.max(0, this.players.length - humanCount);
      this.bannerText = 'HİBRİT ONLİNE MAÇ';
      this.bannerSubtext = `${humanCount} Oyuncu · ${botCount} Akıllı Bot (${diffLabel}) · Gerçek oyuncular katıldıkça botların yerini alır`;
    } else {
      this.bannerText = this.arena.name;
      this.bannerSubtext = `${diffLabel} Botlar · İlk ${this.getEffectiveTargetScore()} puana ulaşan takım kazanır!`;
    }
    this.bannerTimer = 3.0;

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.requestPointerLock();

    if (this.arena.id !== 'cqb_hangar') {
      paintballAudio.startNatureAmbience();
    } else {
      paintballAudio.stopNatureAmbience();
    }
    paintballAudio.startActionMusic();

    this.emitHud(true);
  }

  public returnToTitle(): void {
    this.clearBoatIntro();
    paintballAudio.stopNatureAmbience();
    paintballAudio.stopActionMusic();
    this.gameState = 'TITLE_MENU';
    this.exitPointerLock();
    this.matchSummary = null;
    this.bannerText = null;
    this.bannerSubtext = null;
    this.adsToggled = false;
    this.clearAllInputs();
    this.suppression = 0;
    this.adrenaline = 0;
    this.breathPulse = 0;
    this.firingSpreadBloom = 0;
    this.visorDrips = [];
    this.visorWipeDelay = 0;
    this.visorWipeProgress = 0;
    this.setupMatchEntities(false);
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.clearAllInputs();
      this.exitPointerLock();
      paintballAudio.stopNatureAmbience();
      paintballAudio.setActionMusicDucked(true);
      this.emitHud(true);
    } else if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.clearAllInputs();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      this.requestPointerLock();
      if (this.arena.id !== 'cqb_hangar') {
        paintballAudio.startNatureAmbience();
      }
      paintballAudio.setActionMusicDucked(false);
      this.emitHud(true);
    }
  }

  // ---- Mobile Touch & External FPS Input API ----
  public setLookSensitivity(mult: number): void {
    this.lookSensitivity = Math.max(0.35, Math.min(2.2, mult));
  }

  public getLookSensitivity(): number {
    return this.lookSensitivity;
  }

  public setGameSpeed(mult: number): void {
    this.gameSpeed = Math.max(0.7, Math.min(1.4, mult));
  }

  public getGameSpeed(): number {
    return this.gameSpeed;
  }

  public setMoveJoystick(dx: number, dy: number): void {
    this.moveJoyX = dx;
    this.moveJoyY = dy;
  }

  public addLookDelta(dxPx: number, dyPx: number): void {
    if (this.gameState === 'BOAT_INTRO' && this.boatIntro) {
      this.boatIntro.addLookOffset(dxPx, dyPx);
      return;
    }
    if (this.gameState !== 'PLAYING') return;
    const isAiming = this.isPlayerAiming();
    const sens = (isAiming ? 0.0026 : 0.0048) * this.lookSensitivity;
    this.yaw -= dxPx * sens;
    this.pitch = Math.max(-1.28, Math.min(0.95, this.pitch - dyPx * sens));
    this.targetYaw = this.yaw;
    this.targetPitch = this.pitch;
    this.swayX = Math.max(-0.02, Math.min(0.02, this.swayX - dxPx * 0.00016));
    this.swayY = Math.max(-0.015, Math.min(0.015, this.swayY + dyPx * 0.00013));
  }

  public setTouchFiring(firing: boolean): void {
    if (firing) paintballAudio.unlock();
    this.touchFiring = firing;
  }

  public setAutoFire(enabled: boolean): void {
    this.autoFireEnabled = enabled;
    if (!enabled) {
      this.autoFireReady = false;
    }
  }

  public tapAimAndShoot(clientX: number, clientY: number): void {
    if (this.gameState !== 'PLAYING' || this.suspended) return;
    const human = this.players.find((p) => p.isHuman);
    if (!human || !human.alive) return;
    paintballAudio.unlock();

    const rect = this.renderer.domElement.getBoundingClientRect();
    const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = Math.max(0.5, rect.width / Math.max(1, rect.height));
    const yawOffset = Math.atan(nx * Math.tan(fovRad * 0.5) * aspect);
    const pitchOffset = -Math.atan(ny * Math.tan(fovRad * 0.5));

    const nextAngle = human.aimAngle + yawOffset * 0.72;
    human.aimAngle = Math.atan2(Math.sin(nextAngle), Math.cos(nextAngle));
    human.aimPitch = THREE.MathUtils.clamp(human.aimPitch + pitchOffset * 0.65, -0.58, 0.58);
    this.tryFireWeapon(human);
  }

  public toggleAds(): void {
    if (this.gameState !== 'PLAYING') return;
    this.adsToggled = !this.adsToggled;
    this.emitHud(true);
  }

  public setAds(active: boolean): void {
    this.adsToggled = active;
    this.emitHud(true);
  }

  public toggleCrouch(): void {
    const human = this.players.find((p) => p.isHuman);
    if (!human || !human.alive) return;
    human.crouching = !human.crouching;
    this.emitHud(true);
  }

  public triggerTouchReload(): void {
    const human = this.players.find((p) => p.isHuman);
    if (human && this.gameState === 'PLAYING') {
      this.startReload(human);
    }
  }

  public triggerTouchSlide(): void {
    const human = this.players.find((p) => p.isHuman);
    if (human && this.gameState === 'PLAYING') {
      this.triggerSlide(human);
    }
  }

  public setSuspended(suspended: boolean): void {
    if (this.suspended === suspended) return;
    this.suspended = suspended;
    if (suspended) {
      cancelAnimationFrame(this.rafId);
      window.clearTimeout(this.timerId);
    } else if (!this.destroyed) {
      this.lastFrameMs = performance.now();
      this.scheduleNextFrame();
    }
  }

  public destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timerId);
    this.exitPointerLock();
    this.unbindEvents();
    this.clearBoatIntro();
    paintballAudio.stopNatureAmbience();
    paintballAudio.stopActionMusic();

    this.clearCharacterRigs();
    this.clearPowerUpRigs();
    if (this.arenaRig) {
      this.scene.remove(this.arenaRig.group);
      this.arenaRig.dispose();
    }
    if (this.fpWeaponRig) {
      this.camera.remove(this.fpWeaponRig.root);
      this.fpWeaponRig.dispose();
    }
    if (this.pollenPoints) {
      this.scene.remove(this.pollenPoints);
      this.pollenGeo?.dispose();
      this.pollenMat?.dispose();
    }
    if (this.dustPoints2) {
      this.scene.remove(this.dustPoints2);
      this.dustGeo2?.dispose();
    }
    if (this.snowPoints) {
      this.scene.remove(this.snowPoints);
      this.snowGeo?.dispose();
      this.snowMat?.dispose();
    }
    this.pollenTex?.dispose();
    for (const p of [...this.projectiles, ...this.projectilePool]) {
      this.scene.remove(p.mesh);
      this.scene.remove(p.trailMesh);
      p.mat.dispose();
      p.trailMat.dispose();
    }
    if (this.dropletInstancedMesh) {
      this.scene.remove(this.dropletInstancedMesh);
      this.dropletInstancedMesh.dispose();
      this.dropletInstancedMat?.dispose();
    }
    for (const pf of this.puffs) {
      this.scene.remove(pf.sprite);
      pf.mat.dispose();
    }
    for (const d of this.decals) {
      this.scene.remove(d.mesh);
      d.mat.dispose();
    }
    for (const t of this.splatterTextures) t.dispose();
    this.puffTex.dispose();

    this.sharedBallGeo.dispose();
    this.sharedTrailGeo.dispose();
    this.sharedDropletGeo.dispose();
    this.sharedDecalGeo.dispose();
    this.composer?.dispose();
    this.composerRenderTarget?.dispose();
    this.envRenderTarget?.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
  }

  private setupMatchEntities(isLiveMatch: boolean): void {
    this.blueScore = 0;
    this.redScore = 0;
    this.matchClockSec = this.arena.matchDurationSec;
    this.clearProjectiles();
    this.clearDecals();
    this.clearCharacterRigs();
    this.clearPowerUpRigs();

    this.players = [];
    this.playerGroundY.clear();
    this.botDropY.clear();
    this.botVelY.clear();

    // Rule 1: Opposite-end team spawns with wide separation across the arena & 7.4m (186u) even teammate spacing
    const blueSpawns = [
      { x: 92, y: 140 },
      { x: 92, y: 326 },
      { x: 92, y: 514 },
      { x: 92, y: 700 },
    ];
    const redSpawns = [
      { x: WORLD_WIDTH - 92, y: 700 },
      { x: WORLD_WIDTH - 92, y: 514 },
      { x: WORLD_WIDTH - 92, y: 326 },
      { x: WORLD_WIDTH - 92, y: 140 },
    ];

    const roles: BotRole[] = ['rusher', 'flanker', 'support', 'flanker'];
    const skin = PAINT_SKINS[this.profile.equippedSkin] ?? PAINT_SKINS.cobalt;
    const humanHopper = getUpgradedHopper(this.profile.upgrades);
    const activeHumanWeapon = this.getActiveHumanWeaponId();
    const anisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const localSlot = this.localSlotId ?? 'blue_0';
    this.playerTeam = localSlot.startsWith('red_') ? 'red' : 'blue';

    const findOnlineSlot = (slotId: string): LobbySlot | undefined =>
      this.onlineSlots?.find((s) => s.slotId === slotId);

    // Blue Team (4 players)
    for (let i = 0; i < 4; i++) {
      const slotId = `blue_${i}`;
      const onlineSlot = findOnlineSlot(slotId);
      const isHuman = isLiveMatch && slotId === localSlot;
      const isRemoteHuman = isLiveMatch && !isHuman && onlineSlot?.kind === 'human';
      const weaponId: WeaponId = isHuman
        ? activeHumanWeapon
        : onlineSlot && WEAPONS[onlineSlot.weaponId]
          ? onlineSlot.weaponId
          : i === 2
            ? 'sniper'
            : i === 1
              ? 'smg'
              : 'burst';
      const wSpec = WEAPONS[weaponId] ?? WEAPONS.standard;
      const baseCap = isHuman ? humanHopper : BASE_HOPPER_SIZE;
      const maxAmmo = Math.round(baseCap * (wSpec.ammoMult ?? 1));
      const p = this.createPlayerEntity({
        id: slotId,
        name: isHuman
          ? this.profile.playerName || 'Sen'
          : onlineSlot?.name ?? BLUE_NAMES[i] ?? `Mavi ${i + 1}`,
        team: 'blue',
        isHuman,
        role: onlineSlot?.role ?? roles[i],
        weaponId,
        paintColor: isHuman ? skin.paint : TEAM_PALETTE.blue.paint,
        paintLight: isHuman ? skin.paintLight : TEAM_PALETTE.blue.paintLight,
        spawnX: blueSpawns[i].x,
        spawnY: blueSpawns[i].y,
        maxAmmo,
      });
      if (isRemoteHuman) {
        p.isRemoteHuman = true;
        p.remoteClientId = onlineSlot?.clientId;
        p.remoteTargetX = p.x;
        p.remoteTargetY = p.y;
        p.remoteTargetAim = p.aimAngle;
      }
      this.players.push(p);

      const wx = toWorldX(p.x);
      const wz = toWorldZ(p.y);
      const gY = this.getTerrainGroundY(wx, wz);
      this.playerGroundY.set(p.id, gY);

      const rig = createCharacterModel('blue', weaponId, p.paintColor, i, anisotropy);
      rig.root.position.set(wx, gY, wz);
      // Hide human's 3rd-person body mesh while in first-person view
      rig.root.visible = !isHuman;
      this.scene.add(rig.root);
      this.characterRigs.set(p.id, rig);
    }

    // Red Team (4 players)
    const redWeapons: WeaponId[] =
      this.arena.levelNumber >= 4
        ? ['lmg', 'rail', 'dual', 'smg']
        : this.arena.levelNumber >= 2
          ? ['burst', 'sniper', 'scatter', 'smg']
          : ['standard', 'smg', 'burst', 'standard'];

    for (let i = 0; i < 4; i++) {
      const slotId = `red_${i}`;
      const onlineSlot = findOnlineSlot(slotId);
      const isHuman = isLiveMatch && slotId === localSlot;
      const isRemoteHuman = isLiveMatch && !isHuman && onlineSlot?.kind === 'human';
      const weaponId: WeaponId = isHuman
        ? activeHumanWeapon
        : onlineSlot && WEAPONS[onlineSlot.weaponId]
          ? onlineSlot.weaponId
          : redWeapons[i];
      const rwSpec = WEAPONS[weaponId] ?? WEAPONS.standard;
      const baseCap = isHuman ? humanHopper : BASE_HOPPER_SIZE;
      const p = this.createPlayerEntity({
        id: slotId,
        name: isHuman
          ? this.profile.playerName || 'Sen'
          : onlineSlot?.name ?? RED_NAMES[i] ?? `Kırmızı ${i + 1}`,
        team: 'red',
        isHuman,
        role: onlineSlot?.role ?? roles[i],
        weaponId,
        paintColor: isHuman ? skin.paint : TEAM_PALETTE.red.paint,
        paintLight: isHuman ? skin.paintLight : TEAM_PALETTE.red.paintLight,
        spawnX: redSpawns[i].x,
        spawnY: redSpawns[i].y,
        maxAmmo: Math.round(baseCap * (rwSpec.ammoMult ?? 1)),
      });
      if (isRemoteHuman) {
        p.isRemoteHuman = true;
        p.remoteClientId = onlineSlot?.clientId;
        p.remoteTargetX = p.x;
        p.remoteTargetY = p.y;
        p.remoteTargetAim = p.aimAngle;
      }
      this.players.push(p);

      const wx = toWorldX(p.x);
      const wz = toWorldZ(p.y);
      const gY = this.getTerrainGroundY(wx, wz);
      this.playerGroundY.set(p.id, gY);

      const rig = createCharacterModel('red', weaponId, p.paintColor, i, anisotropy);
      rig.root.position.set(wx, gY, wz);
      rig.root.visible = !isHuman;
      this.scene.add(rig.root);
      this.characterRigs.set(p.id, rig);
    }

    // Rule 3: Immediately assign each bot its own nearest unclaimed cover bunker at match start
    for (const p of this.players) {
      if (!p.isHuman && !p.isRemoteHuman) {
        this.assignInitialCover(p);
      }
    }

    // Power-ups in mid-field
    const kinds: PowerUpKind[] = ['ammo', 'speed', 'rapid'];
    this.powerUps = this.arena.powerUpSpawns.map((pt, idx) => {
      const kind = kinds[idx % kinds.length];
      const item: PowerUpItem = {
        id: `pu_${idx}`,
        x: pt.x,
        y: pt.y,
        kind,
        active: idx < 2,
        respawnTimer: idx < 2 ? 0 : 7 + idx * 3,
        pulsePhase: idx * 1.4,
      };
      const wx = toWorldX(pt.x);
      const wz = toWorldZ(pt.y);
      const gY = this.getTerrainGroundY(wx, wz);
      const rig = createPowerUpRig(kind);
      rig.group.position.set(wx, gY, wz);
      rig.group.visible = item.active;
      this.scene.add(rig.group);
      this.powerUpRigs.set(item.id, rig);
      return item;
    });

    // Orient player camera straight down the field toward opposing team
    const startYaw = this.playerTeam === 'red' ? Math.PI * 0.5 : -Math.PI * 0.5;
    this.yaw = startYaw;
    this.pitch = 0;
    this.targetYaw = startYaw;
    this.targetPitch = 0;
    this.prevCameraYaw = startYaw;
    this.prevCameraPitch = 0;
    this.currentEyeHeight = EYE_HEIGHT_STAND;
    this.playerJumpY = 0;
    this.playerVelY = 0;
    this.landDip = 0;
    this.landSpringY = 0;
    this.landSpringVel = 0;
    this.landPitchKick = 0;
    this.leanAmount = 0;
    this.leanVel = 0;
    this.headBobX = 0;
    this.headBobY = 0;
    this.headBobRoll = 0;
    this.lastHumanStepHalf = 0;
    this.weaponLagX = 0;
    this.weaponLagY = 0;
    this.weaponLagRoll = 0;
    this.isSprinting = false;
    this.maskFog = 0;
    this.breathTimer = 0;
    this.breathPulse = 0;
    this.suppression = 0;
    this.adrenaline = 0;
    this.firingSpreadBloom = 0;
    this.visorDrips = [];
    this.visorWipeDelay = 0;
    this.visorWipeProgress = 0;
    this.playerHpaPsi = this.playerMaxHpaPsi;
    this.adsBlend = 0;
    this.recoilKick = 0;
    this.recoilRoll = 0;
    this.fireShake = 0;
    this.enemyOnCrosshair = false;
    this.enemyTargetLock = 0;

    if (this.fpWeaponRig) {
      this.fpWeaponRig.root.visible = isLiveMatch;
    }

    // Start Akdamar Adası 100% clean so original terrain surfaces stay pristine until live hits
    if (this.arena.id === 'akdamar_van') {
      return;
    }

    // Pre-seed soft alpine paintball splatters (Uludağ) & authentic team splatters onto cover faces & floor
    const isUludag = this.arena.id === 'bursa_uludag';
    const seedColors = isUludag
      ? ['#68B5D8', '#D986A0', '#9DC46A', '#DFA168', '#AE90C4']
      : ['#D4E458', '#B8D44C', '#00E5FF', '#FF6A14'];
    let seedIdx = 0;
    for (const b of this.arena.bunkers) {
      if (seedIdx >= (isUludag ? 14 : 18)) break;
      const wx = toWorldX(b.x);
      const wz = toWorldZ(b.y);
      const bw = b.w * WORLD_SCALE;
      const bd = b.h * WORLD_SCALE;
      const bh = getBunker3DHeight(b);
      const rot = b.rotation ?? 0;
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);

      if (b.kind === 'hut') {
        // Place pre-seeded battle paint strictly on the solid front lower timber wall below the 1.06m window sill
        const col = seedColors[seedIdx % seedColors.length];
        const localX = bw * 0.5 + 0.03;
        const localZ = ((seedIdx % 3) - 1) * Math.min(0.42, bd * 0.18);
        const sx = wx + localX * cos - localZ * sin;
        const sz = wz + localX * sin + localZ * cos;
        this.spawnDecal3D(
          sx,
          0.54 + (seedIdx % 3) * 0.11,
          sz,
          cos,
          0,
          sin,
          col,
          0.54 + (seedIdx % 3) * 0.1
        );
        seedIdx++;
      } else if (
        b.kind === 'shield' ||
        b.kind === 'crate' ||
        b.kind === 'concrete' ||
        b.kind === 'tires' ||
        b.kind === 'log'
      ) {
        const col = seedColors[seedIdx % seedColors.length];
        const splatY = Math.min(bh * 0.64, 0.52 + (seedIdx % 3) * 0.16);
        const splatSize = 0.52 + (seedIdx % 3) * 0.12;
        // Pick the broad face of the rectangular bunker so splatters land cleanly on the main barrier surface
        const broadAlongX = bw >= bd;
        if (broadAlongX) {
          const zSign = wz < 0 ? 1 : -1;
          const localX = ((seedIdx % 3) - 1) * Math.min(0.46, bw * 0.22);
          const localZ = zSign * (bd * 0.43 + 0.02);
          const nx = -zSign * sin;
          const nz = zSign * cos;
          this.spawnDecal3D(
            wx + localX * cos - localZ * sin,
            splatY,
            wz + localX * sin + localZ * cos,
            nx,
            0,
            nz,
            col,
            splatSize
          );
        } else {
          const xSign = wx < 0 ? 1 : -1;
          const localX = xSign * (bw * 0.43 + 0.02);
          const localZ = ((seedIdx % 3) - 1) * Math.min(0.42, bd * 0.22);
          const nx = xSign * cos;
          const nz = xSign * sin;
          this.spawnDecal3D(
            wx + localX * cos - localZ * sin,
            splatY,
            wz + localX * sin + localZ * cos,
            nx,
            0,
            nz,
            col,
            splatSize
          );
        }
        seedIdx++;
      } else if (b.kind === 'barrel' || b.kind === 'spool' || b.kind === 'rock') {
        const col = seedColors[(seedIdx + 1) % seedColors.length];
        const r = bw * 0.5;
        const ang = wx < 0 ? 0.25 : Math.PI - 0.25;
        const nx = Math.cos(ang);
        const nz = Math.sin(ang);
        this.spawnDecal3D(
          wx + nx * r * 0.88,
          Math.min(bh * 0.56, 0.54 + (seedIdx % 2) * 0.18),
          wz + nz * r * 0.88,
          nx,
          0.12,
          nz,
          col,
          0.5 + (seedIdx % 2) * 0.12
        );
        seedIdx++;
      }
    }
    // Scattered ground paint splatters on snow / pine-needle floor
    const floorSplatCount = isUludag ? 8 : 12;
    for (let i = 0; i < floorSplatCount; i++) {
      const bx = 220 + ((i * 197 + 83) % (WORLD_WIDTH - 440));
      const by = 130 + ((i * 149 + 61) % (WORLD_HEIGHT - 260));
      const col = seedColors[i % seedColors.length];
      this.spawnDecal3D(
        toWorldX(bx),
        0.025,
        toWorldZ(by),
        0,
        1,
        0,
        col,
        0.46 + (i % 3) * 0.15
      );
    }
  }

  private createPlayerEntity(cfg: {
    id: string;
    name: string;
    team: TeamId;
    isHuman: boolean;
    role: BotRole;
    weaponId: WeaponId;
    paintColor: string;
    paintLight: string;
    spawnX: number;
    spawnY: number;
    maxAmmo: number;
  }): PlayerEntity {
    return {
      id: cfg.id,
      name: cfg.name,
      team: cfg.team,
      isHuman: cfg.isHuman,
      role: cfg.role,
      weaponId: cfg.weaponId,
      paintColor: cfg.paintColor,
      paintLight: cfg.paintLight,
      x: cfg.spawnX,
      y: cfg.spawnY,
      vx: 0,
      vy: 0,
      aimAngle: cfg.team === 'blue' ? 0 : Math.PI,
      aimPitch: 0,
      crouching: false,
      radius: PLAYER_RADIUS_2D,
      hp: 3,
      maxHp: 3,
      alive: true,
      respawnTimer: 0,
      spawnProtectionTimer: 1.4,
      ammo: cfg.maxAmmo,
      maxAmmo: cfg.maxAmmo,
      reloadTimer: 0,
      reloadDuration: WEAPONS[cfg.weaponId].reloadTime,
      fireCooldown: 0.25,
      slideTimer: 0,
      slideCooldown: 0,
      slideDirX: 0,
      slideDirY: 0,
      speedBoostTimer: 0,
      rapidFireTimer: 0,
      hitFlashTimer: 0,
      muzzleFlashTimer: 0,
      telegraphTimer: 0,
      squash: 1,
      walkPhase: Math.random() * Math.PI * 2,
      recoilOffset: 0,
      stepTimer: 0,
      wetFootTimer: 0,
      wetFootColor: cfg.paintColor,
      paintStains: [],
      aiState: 'advance',
      aiTargetX: cfg.team === 'blue' ? WORLD_WIDTH * 0.34 : WORLD_WIDTH * 0.66,
      aiTargetY: cfg.spawnY,
      aiStateTimer: 0.3 + Math.random() * 0.5,
      aiBurstRemaining: 0,
      aiReactionTimer: 0.25,
      aiPeekSign: Math.random() > 0.5 ? 1 : -1,
      aiDodgeCooldown: 0,
      aiPeekCount: 0,
      spawnX: cfg.spawnX,
      spawnY: cfg.spawnY,
    };
  }

  private isPlayerAiming(): boolean {
    return this.mouseDownRight || this.adsToggled;
  }

  private getTargetMaxDpr(): number {
    if (this.isSoftwareGl) return 1.0;
    if (this.qualityTier === 0) return 1.25;
    return 1.5;
  }

  // ---- Event Listeners ----
  private handleResize = (): void => {
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, this.getTargetMaxDpr());
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(
        Math.max(128, Math.floor(w * 0.5)),
        Math.max(96, Math.floor(h * 0.5))
      );
    }
    if (this.sharpenPass) {
      this.sharpenPass.uniforms.uResolution.value.set(
        Math.max(1, Math.floor(w * dpr)),
        Math.max(1, Math.floor(h * dpr))
      );
    }
    if (this.snowMat) {
      this.snowMat.uniforms.uPixelRatio.value = dpr;
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      if (this.gameState === 'PLAYING') e.preventDefault();
    }
    this.keys.add(code);

    if (e.repeat) return;

    if (code === 'KeyP') {
      if (this.gameState === 'PLAYING' || this.gameState === 'PAUSED') {
        this.togglePause();
      }
      return;
    }

    if (code === 'Escape') {
      // Avoid double-toggling when browser fires Escape right after exiting Pointer Lock
      if (performance.now() - this.lastPointerLockExitMs < 180) return;
      if (this.gameState === 'PLAYING' || this.gameState === 'PAUSED') {
        this.togglePause();
      }
      return;
    }

    if (this.gameState !== 'PLAYING') return;

    const human = this.players.find((p) => p.isHuman);
    if (!human) return;

    if (code === 'KeyR') {
      this.startReload(human);
    } else if (code === 'KeyC' || code === 'ControlLeft' || code === 'ControlRight') {
      human.crouching = !human.crouching;
      this.emitHud(true);
    } else if (code === 'KeyV') {
      this.adsToggled = !this.adsToggled;
      this.emitHud(true);
    } else if (code === 'Space') {
      if (human.alive && this.playerJumpY <= 0.01) {
        human.crouching = false;
        this.playerVelY = 7.4;
        paintballAudio.playJump();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleWindowBlur = (): void => {
    this.clearAllInputs();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearAllInputs();
      this.exitPointerLock();
    }
  };

  private handlePointerLockChange = (): void => {
    const wasLocked = this.isPointerLocked;
    const nowLocked = document.pointerLockElement === this.renderer.domElement;
    this.isPointerLocked = nowLocked;

    if (nowLocked) {
      this.pointerLockEnteredMs = performance.now();
      // Release fallback drag capture so pointermove & mousemove never double-apply look deltas
      if (this.mouseCapturePointerId !== null) {
        try {
          if (this.renderer.domElement.hasPointerCapture(this.mouseCapturePointerId)) {
            this.renderer.domElement.releasePointerCapture(this.mouseCapturePointerId);
          }
        } catch {
          // ignore
        }
        this.mouseCapturePointerId = null;
      }
      this.mouseDraggingFallback = false;
    } else if (wasLocked) {
      this.lastPointerLockExitMs = performance.now();
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.mouseDraggingFallback = false;
      if (this.gameState === 'PLAYING') {
        this.togglePause();
      }
    }
  };

  private handleGlobalTouchActivity = (): void => {
    this.lastTouchInputMs = performance.now();
    this.mouseDraggingFallback = false;
    this.mouseCapturePointerId = null;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.gameState === 'BOAT_INTRO' && this.boatIntro) {
      if (this.mouseDraggingFallback) {
        const dx = THREE.MathUtils.clamp(e.clientX - this.lastDragX, -180, 180);
        const dy = THREE.MathUtils.clamp(e.clientY - this.lastDragY, -180, 180);
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        this.boatIntro.addLookOffset(dx, dy);
      }
      return;
    }
    if (this.gameState !== 'PLAYING') return;
    // Ignore emulated compatibility mousemove events fired after touchscreen input
    if (performance.now() - this.lastTouchInputMs < 750) return;

    // 1. Primary Desktop FPS Mode: Pointer Lock active (cursor stays inside the game!)
    if (this.isPointerLocked) {
      const mx = e.movementX || 0;
      const my = e.movementY || 0;
      // Ignore rare browser pointer-lock entry jump spikes in the first 120ms
      if (
        performance.now() - this.pointerLockEnteredMs < 120 &&
        (Math.abs(mx) > 160 || Math.abs(my) > 160)
      ) {
        return;
      }
      const dx = THREE.MathUtils.clamp(mx, -220, 220);
      const dy = THREE.MathUtils.clamp(my, -220, 220);
      if (dx === 0 && dy === 0) return;
      const sens = (this.isPlayerAiming() ? 0.00175 : 0.0028) * this.lookSensitivity;
      this.yaw -= dx * sens;
      this.pitch = Math.max(-1.26, Math.min(0.95, this.pitch - dy * sens));
      this.targetYaw = this.yaw;
      this.targetPitch = this.pitch;
      this.swayX = Math.max(-0.018, Math.min(0.018, this.swayX - dx * 0.00011));
      this.swayY = Math.max(-0.014, Math.min(0.014, this.swayY + dy * 0.00009));
      return;
    }

    // 2. Fallback when Pointer Lock is not active: ONLY rotate while actively holding Left or Right click
    //    (Zero free-hover drift and zero edge-spinning when standing still!)
    if ((this.mouseDraggingFallback || this.mouseDownRight) && this.mouseCapturePointerId === null) {
      const dx = THREE.MathUtils.clamp(e.clientX - this.lastDragX, -220, 220);
      const dy = THREE.MathUtils.clamp(e.clientY - this.lastDragY, -220, 220);
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      const sens = (this.isPlayerAiming() ? 0.0019 : 0.0032) * this.lookSensitivity;
      this.yaw -= dx * sens;
      this.pitch = Math.max(-1.26, Math.min(0.95, this.pitch - dy * sens));
      this.targetYaw = this.yaw;
      this.targetPitch = this.pitch;
      this.swayX = Math.max(-0.018, Math.min(0.018, this.swayX - dx * 0.00011));
      this.swayY = Math.max(-0.014, Math.min(0.014, this.swayY + dy * 0.00009));
    }
  };

  private handleCanvasPointerDown = (e: PointerEvent): void => {
    if (this.gameState === 'BOAT_INTRO') {
      paintballAudio.unlock();
      if (e.pointerType !== 'mouse') {
        this.canvasLookPointerId = e.pointerId;
        this.lastCanvasLookX = e.clientX;
        this.lastCanvasLookY = e.clientY;
        try {
          this.renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      } else {
        this.mouseDraggingFallback = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
      }
      return;
    }
    if (this.gameState !== 'PLAYING') return;
    paintballAudio.unlock();

    // Touch is handled directly by multi-touch TouchControls (only use pen/fallback if no native touch event fired)
    if (e.pointerType !== 'mouse') {
      if (e.pointerType === 'touch' && performance.now() - this.lastTouchInputMs < 400) {
        return;
      }
      if (this.canvasLookPointerId === null && e.clientX >= window.innerWidth * 0.46) {
        this.canvasLookPointerId = e.pointerId;
        this.lastCanvasLookX = e.clientX;
        this.lastCanvasLookY = e.clientY;
        try {
          this.renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
      return;
    }

    // Ignore emulated mouse events shortly after touch
    if (performance.now() - this.lastTouchInputMs < 750) return;

    // Desktop Mouse clicks on canvas: lock pointer inside the game so cursor cannot escape!
    if (!this.isPointerLocked) {
      this.requestPointerLock();
      this.mouseCapturePointerId = e.pointerId;
      try {
        this.renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Fallback to window mousemove drag
        this.mouseCapturePointerId = null;
      }
    }

    if (e.button === 0) {
      this.mouseDraggingFallback = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.mouseDownLeft = true;
    } else if (e.button === 2) {
      e.preventDefault();
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.mouseDownRight = true;
      this.emitHud(true);
    }
  };

  private handleCanvasPointerMove = (e: PointerEvent): void => {
    if (this.gameState === 'BOAT_INTRO') {
      if (e.pointerType !== 'mouse' && this.canvasLookPointerId === e.pointerId) {
        const dx = e.clientX - this.lastCanvasLookX;
        const dy = e.clientY - this.lastCanvasLookY;
        this.lastCanvasLookX = e.clientX;
        this.lastCanvasLookY = e.clientY;
        this.addLookDelta(dx, dy);
      }
      return;
    }
    if (this.gameState !== 'PLAYING') return;

    // Captured desktop mouse drag fallback when Pointer Lock is unavailable
    if (
      !this.isPointerLocked &&
      e.pointerType === 'mouse' &&
      this.mouseCapturePointerId === e.pointerId &&
      (this.mouseDraggingFallback || this.mouseDownRight)
    ) {
      const dx = THREE.MathUtils.clamp(e.clientX - this.lastDragX, -220, 220);
      const dy = THREE.MathUtils.clamp(e.clientY - this.lastDragY, -220, 220);
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      const sens = (this.isPlayerAiming() ? 0.0019 : 0.0032) * this.lookSensitivity;
      this.yaw -= dx * sens;
      this.pitch = Math.max(-1.26, Math.min(0.95, this.pitch - dy * sens));
      this.targetYaw = this.yaw;
      this.targetPitch = this.pitch;
      this.swayX = Math.max(-0.018, Math.min(0.018, this.swayX - dx * 0.00011));
      this.swayY = Math.max(-0.014, Math.min(0.014, this.swayY + dy * 0.00009));
      return;
    }

    if (e.pointerType !== 'mouse' && this.canvasLookPointerId === e.pointerId) {
      const dx = e.clientX - this.lastCanvasLookX;
      const dy = e.clientY - this.lastCanvasLookY;
      this.lastCanvasLookX = e.clientX;
      this.lastCanvasLookY = e.clientY;
      this.addLookDelta(dx, dy);
    }
  };

  private handleCanvasPointerUp = (e: PointerEvent): void => {
    if (this.canvasLookPointerId === e.pointerId) {
      this.canvasLookPointerId = null;
    }
    if (this.mouseCapturePointerId === e.pointerId) {
      this.mouseCapturePointerId = null;
      try {
        if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
          this.renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDownLeft = false;
      this.mouseDraggingFallback = false;
    } else if (e.button === 2) {
      this.mouseDownRight = false;
      this.emitHud(true);
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.gameState === 'PLAYING') {
      e.preventDefault();
    }
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    window.addEventListener('touchstart', this.handleGlobalTouchActivity, { passive: true });
    window.addEventListener('mousemove', this.handleMouseMove);
    this.renderer.domElement.addEventListener('pointerdown', this.handleCanvasPointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.handleCanvasPointerMove);
    this.renderer.domElement.addEventListener('pointerup', this.handleCanvasPointerUp);
    this.renderer.domElement.addEventListener('pointercancel', this.handleCanvasPointerUp);
    this.renderer.domElement.addEventListener('lostpointercapture', this.handleCanvasPointerUp);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('contextmenu', this.handleContextMenu);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    window.removeEventListener('touchstart', this.handleGlobalTouchActivity);
    window.removeEventListener('mousemove', this.handleMouseMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.handleCanvasPointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.handleCanvasPointerMove);
    this.renderer.domElement.removeEventListener('pointerup', this.handleCanvasPointerUp);
    this.renderer.domElement.removeEventListener('pointercancel', this.handleCanvasPointerUp);
    this.renderer.domElement.removeEventListener('lostpointercapture', this.handleCanvasPointerUp);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('contextmenu', this.handleContextMenu);
  }

  // ---- Frame Loop with Software WebGL Fence Pacing ----
  private scheduleNextFrame(): void {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.destroyed) this.tick();
      });
    } else {
      this.rafId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(fn: () => void): void {
    const gl = this.renderer.getContext();
    if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        this.timerId = window.setTimeout(fn, 16);
        return;
      }
      gl.flush();
      const poll = () => {
        if (this.destroyed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.clientWaitSync(sync, 0, 0);
        if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
          gl.deleteSync(sync);
          this.timerId = window.setTimeout(fn, 0);
        } else if (status === gl.WAIT_FAILED) {
          gl.deleteSync(sync);
          this.timerId = window.setTimeout(fn, 16);
        } else {
          this.timerId = window.setTimeout(poll, 4);
        }
      };
      this.timerId = window.setTimeout(poll, 4);
    } else {
      this.timerId = window.setTimeout(fn, 16);
    }
  }

  private tick(): void {
    if (this.destroyed || this.suspended) return;
    const now = performance.now();
    const rawFrameMs = Math.min(80, Math.max(1, now - this.lastFrameMs));
    this.lastFrameMs = now;
    // Use real clamped frame delta (no artificial dt smoothing lag!) so walking glides smoothly at any refresh rate
    const clampedDt = Math.min(0.04, rawFrameMs / 1000);
    const simDt = Math.min(0.05, clampedDt * this.gameSpeed);

    // Adaptive Real-Time Performance Watchdog: keeps gameplay locked smooth on every GPU!
    const sampledFrameMs = Math.min(rawFrameMs, 100);
    this.avgFrameMs = this.avgFrameMs * 0.9 + sampledFrameMs * 0.1;
    // Allow 2.0s startup warmup, then react promptly even when FPS drops sharply
    if (this.qualityTier > 0 && this.elapsedTime > 2.0) {
      const slowThreshold = this.qualityTier === 2 ? 26 : 33;
      if (this.avgFrameMs > slowThreshold) {
        this.slowFrameCount++;
        if (this.slowFrameCount > 35) {
          this.slowFrameCount = 0;
          this.stepDownQuality();
        }
      } else {
        this.slowFrameCount = Math.max(0, this.slowFrameCount - 1);
      }
    }

    if (this.gameState !== 'PAUSED') {
      // Single clean update per rendered frame (collision integration sub-steps internally inside updatePlayer)
      this.update(simDt);
    }

    // Direct hardware-AA render (no EffectComposer/bloom blur) on heavy/alpine arenas for smooth high FPS
    const bypassPostProcessing =
      this.arena.id === 'akdamar_van' ||
      this.arena.id === 'bursa_uludag' ||
      this.arena.id === 'champions_dome';
    if (this.composer && this.qualityTier >= 2 && !bypassPostProcessing) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.scheduleNextFrame();
  }

  private stepDownQuality(): void {
    if (this.qualityTier === 2) {
      // Drop multi-pass EffectComposer -> direct native hardware-AA render while keeping crisp 1.75x HiDPI DPR!
      this.qualityTier = 1;
      this.handleResize();
      this.avgFrameMs = 16.6;
    } else if (this.qualityTier === 1) {
      // Disable real-time shadow depth pass (players retain baked ground contact shadow discs) while keeping crisp 1.35x DPR!
      this.qualityTier = 0;
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
      this.handleResize();
      this.avgFrameMs = 16.6;
    }
  }

  // ---- Simulation Update ----
  private update(dt: number): void {
    this.elapsedTime += dt;

    // Dedicated Gevaş İskelesi & Van Gölü Boat Voyage Intro Sequence before combat begins
    if (this.gameState === 'BOAT_INTRO' && this.boatIntro) {
      if (this.fpWeaponRig) this.fpWeaponRig.root.visible = false;
      this.updateForestPollen();
      this.update3DCharacterModels(dt);

      const state = this.boatIntro.update(dt, this.camera, this.elapsedTime);
      if (this.arenaRig?.skyGroup) {
        this.arenaRig.skyGroup.position.copy(this.camera.position);
      }
      paintballAudio.updateBoatThrottle(state.throttle);

      this.camera.getWorldDirection(_vecA);
      paintballAudio.updateListener(
        this.camera.position.x,
        this.camera.position.y,
        this.camera.position.z,
        _vecA.x,
        _vecA.y,
        _vecA.z,
        0,
        1,
        0
      );

      this.boatIntroProgress = state.progress;
      this.boatIntroTitle = state.title;
      this.boatIntroSubtitle = state.subtitle;

      if (state.done) {
        this.beginLiveMatchFromBoatIntro();
        return;
      }

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.065) {
        this.hudEmitAccum = 0;
        this.emitHud(false);
      }
      return;
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) {
        this.bannerText = null;
        this.bannerSubtext = null;
      }
    }

    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    }
    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    }
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 4.5);
    }
    if (this.suppression > 0) {
      this.suppression = Math.max(0, this.suppression - dt * 0.95);
    }
    if (this.adrenaline > 0) {
      this.adrenaline = Math.max(0, this.adrenaline - dt * 0.24);
    }
    if (this.firingSpreadBloom > 0) {
      this.firingSpreadBloom = Math.max(0, this.firingSpreadBloom - dt * 2.6);
    }
    if (this.breathPulse > 0) {
      this.breathPulse = Math.max(0, this.breathPulse - dt * 1.45);
    }
    if (this.nearMissCooldown > 0) {
      this.nearMissCooldown = Math.max(0, this.nearMissCooldown - dt);
    }

    // Animate gravity-streaming paint drips + automatic gloved-hand visor wipe after brief delay!
    if (this.visorDrips.length > 0) {
      for (let i = this.visorDrips.length - 1; i >= 0; i--) {
        const d = this.visorDrips[i];
        d.dripProgress = Math.min(1, d.dripProgress + dt * (0.26 + (d.seed % 0.14)));
      }
      if (this.visorWipeProgress <= 0 && this.gameState === 'PLAYING') {
        this.visorWipeDelay -= dt;
        if (this.visorWipeDelay <= 0) {
          this.visorWipeProgress = 0.008;
          // Always lift the left gloved hand cleanly from left to right to wipe the paintball visor!
          this.visorWipeDir = 1;
          paintballAudio.playVisorWipe();
        }
      }
    }
    if (this.visorWipeProgress > 0) {
      this.visorWipeProgress += dt / 0.68;
      // Smoothly clear every paint drip as the gloved hand sweeps across its screen X coordinate
      const ease = this.visorWipeProgress * this.visorWipeProgress * (3 - 2 * this.visorWipeProgress);
      const sweepPct = this.visorWipeDir > 0 ? ease * 114 - 7 : 107 - ease * 114;
      for (let i = this.visorDrips.length - 1; i >= 0; i--) {
        const d = this.visorDrips[i];
        const passed = this.visorWipeDir > 0 ? sweepPct >= d.xPct - 4 : sweepPct <= d.xPct + 4;
        if (passed) {
          d.opacity = Math.max(0, d.opacity - dt * 11.5);
          if (d.opacity <= 0.03) {
            this.visorDrips.splice(i, 1);
          }
        }
      }
      if (this.visorWipeProgress >= 1) {
        this.visorWipeProgress = 0;
        this.visorDrips = [];
        this.emitHud(true);
      }
    }

    // Adrenaline / near-miss heartbeat synthesis when under fire or low integrity
    if (this.gameState === 'PLAYING') {
      const human = this.players.find((pl) => pl.isHuman);
      if (human && human.alive) {
        const stress = Math.max(
          this.suppression * 0.95,
          this.adrenaline * 0.82,
          human.hp === 1 ? 0.62 : 0
        );
        if (stress > 0.16) {
          this.heartbeatTimer -= dt;
          if (this.heartbeatTimer <= 0) {
            this.heartbeatTimer = Math.max(0.42, 0.84 - stress * 0.38);
            paintballAudio.playHeartbeat(stress);
          }
        } else {
          this.heartbeatTimer = Math.min(this.heartbeatTimer, 0.18);
        }
      }
    }

    if (this.backfillNoticeTimer > 0) {
      this.backfillNoticeTimer = Math.max(0, this.backfillNoticeTimer - dt);
      if (this.backfillNoticeTimer === 0 && this.backfillNotice) {
        this.backfillNotice = null;
        this.emitHud(true);
      }
    }

    if (this.gameState === 'PLAYING') {
      if (this.gameMode !== 'training') {
        this.matchClockSec = Math.max(0, this.matchClockSec - dt);
        if (this.matchClockSec <= 0) {
          this.finishMatch();
        }
      }

      // Broadcast local player transform to connected peers in Hybrid Online mode (~16 Hz)
      if (this.gameMode === 'online_hybrid' && this.onOnlineLocalState) {
        this.netSyncTimer += dt;
        if (this.netSyncTimer >= 0.062) {
          this.netSyncTimer = 0;
          const human = this.players.find((pl) => pl.isHuman);
          if (human) {
            this.onOnlineLocalState({
              x: human.x,
              y: human.y,
              vx: human.vx,
              vy: human.vy,
              aimAngle: human.aimAngle,
              aimPitch: human.aimPitch,
              crouching: human.crouching,
              hp: human.hp,
              alive: human.alive,
              weaponId: human.weaponId,
            });
          }
        }
      }
    }

    // Populate reusable zero-allocation projectile data cache once per frame for bot AI dodging
    this.activePaintballData.length = this.projectiles.length;
    for (let i = 0; i < this.projectiles.length; i++) {
      this.activePaintballData[i] = this.projectiles[i].data;
    }

    // Update all players
    for (const p of this.players) {
      this.updatePlayer(p, dt);
    }

    // Rule 4: Smooth, time-damped separation so teammates step out of the player's way without causing walking stutter
    for (let i = 0; i < this.players.length; i++) {
      const a = this.players[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.players.length; j++) {
        const b = this.players[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const involvesHuman = a.isHuman || b.isHuman;
        const bothBotsOpposite = !involvesHuman && a.team !== b.team;
        const minDist = bothBotsOpposite
          ? 240
          : involvesHuman
            ? a.radius + b.radius + 4
            : a.team === b.team
              ? a.radius + b.radius + 14
              : a.radius + b.radius + 8;
        if (dist > 0.001 && dist < minDist) {
          const pushFactor = bothBotsOpposite
            ? Math.min(0.14, dt * 6)
            : Math.min(0.28, dt * 11);
          const push = (minDist - dist) * pushFactor;
          const nx = dx / dist;
          const ny = dy / dist;
          // Bots smoothly yield space to the human player instead of snapping the camera backward
          const weightA = a.isHuman ? 0.15 : b.isHuman ? 0.85 : 0.5;
          const weightB = 1 - weightA;
          const nextAx = a.x - nx * push * weightA * 2;
          const nextAy = a.y - ny * push * weightA * 2;
          const nextBx = b.x + nx * push * weightB * 2;
          const nextBy = b.y + ny * push * weightB * 2;
          if (!pointHitsAnyBunker(nextAx, nextAy, a.radius, this.arena.bunkers)) {
            const cA = clampToField(nextAx, nextAy, a.radius);
            a.x = cA.x;
            a.y = cA.y;
          }
          if (!pointHitsAnyBunker(nextBx, nextBy, b.radius, this.arena.bunkers)) {
            const cB = clampToField(nextBx, nextBy, b.radius);
            b.x = cB.x;
            b.y = cB.y;
          }
        }
      }
    }

    this.updatePowerUps(dt);
    this.updateProjectiles(dt);
    this.updateDroplets(dt);
    this.updatePuffs(dt);
    this.updateDecalsFade();
    this.updateForestPollen();
    this.update3DCharacterModels(dt);
    this.updateCameraAndWeapon(dt);

    // Prune stale killfeed entries
    if (this.killFeed.length > 0) {
      const cutoff = this.elapsedTime - 5.2;
      this.killFeed = this.killFeed.filter((k) => k.timestamp >= cutoff);
    }

    this.hudEmitAccum += dt;
    const hudInterval = this.visorWipeProgress > 0 ? 0.032 : 0.15;
    if (this.hudEmitAccum >= hudInterval) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }
  }

  private updatePlayer(p: PlayerEntity, dt: number): void {
    // 4-second respawn timer
    if (!p.alive) {
      p.respawnTimer -= dt;
      if (p.respawnTimer <= 0) {
        this.respawnPlayer(p);
      }
      return;
    }

    if (p.spawnProtectionTimer > 0) p.spawnProtectionTimer = Math.max(0, p.spawnProtectionTimer - dt);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.slideCooldown > 0) p.slideCooldown = Math.max(0, p.slideCooldown - dt);
    if (p.speedBoostTimer > 0) p.speedBoostTimer = Math.max(0, p.speedBoostTimer - dt);
    if (p.rapidFireTimer > 0) p.rapidFireTimer = Math.max(0, p.rapidFireTimer - dt);
    if (p.hitFlashTimer > 0) p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
    if (p.muzzleFlashTimer > 0) p.muzzleFlashTimer = Math.max(0, p.muzzleFlashTimer - dt);
    if (p.recoilOffset > 0) p.recoilOffset = Math.max(0, p.recoilOffset - dt * 6);

    // Reload timer (also tops up HPA air tank pressure on human reload)
    if (p.reloadTimer > 0) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.reloadTimer = 0;
        p.ammo = p.maxAmmo;
        if (p.isHuman) {
          this.playerHpaPsi = this.playerMaxHpaPsi;
        }
      }
    }

    if (p.isHuman && this.gameState === 'PLAYING') {
      this.updateHumanControls(p, dt);
    } else if (p.isRemoteHuman && this.gameState === 'PLAYING') {
      // Smooth network interpolation for connected real players replacing bots
      const tx = p.remoteTargetX ?? p.x;
      const ty = p.remoteTargetY ?? p.y;
      const tAim = p.remoteTargetAim ?? p.aimAngle;
      const netBlend = 1 - Math.exp(-14 * dt);
      p.x += (tx - p.x) * netBlend;
      p.y += (ty - p.y) * netBlend;
      const aimDiff = Math.atan2(Math.sin(tAim - p.aimAngle), Math.cos(tAim - p.aimAngle));
      p.aimAngle = Math.atan2(
        Math.sin(p.aimAngle + aimDiff * netBlend),
        Math.cos(p.aimAngle + aimDiff * netBlend)
      );
    } else {
      this.updateBotAI(p, dt);
    }

    // Apply movement & resolve character + bunker collisions with sub-stepped tangent sliding (zero wall snagging!)
    const prevX = p.x;
    const prevY = p.y;
    const moveSteps = dt > 0.022 ? 2 : 1;
    const moveSubDt = dt / moveSteps;

    for (let ms = 0; ms < moveSteps; ms++) {
      p.x += p.vx * moveSubDt;
      p.y += p.vy * moveSubDt;

      // Pass 1: Gentle damped character-to-character separation BEFORE bunker solve (bots yield to human)
      if (!p.isHuman) {
        for (const other of this.players) {
          if (other === p || !other.alive) continue;
          const sx = p.x - other.x;
          const sy = p.y - other.y;
          const dSq = sx * sx + sy * sy;
          const minSep = p.radius + other.radius + 3;
          if (dSq > 1e-4 && dSq < minSep * minSep) {
            const d = Math.sqrt(dSq);
            const push = (minSep - d) * Math.min(0.35, moveSubDt * 12);
            p.x += (sx / d) * push;
            p.y += (sy / d) * push;
          }
        }
      }

      // Pass 2 & 3: 2-iteration bunker + field boundary solve with clean surface-tangent velocity sliding
      for (let iter = 0; iter < 2; iter++) {
        let anyHit = false;
        for (const bunker of this.arena.bunkers) {
          const col = resolveCircleBunkerCollision(p.x, p.y, p.radius, bunker);
          if (col.hit) {
            anyHit = true;
            p.x += col.pushX;
            p.y += col.pushY;
            // Project velocity smoothly along obstacle tangent so players glide past corners & doorways
            const vn = p.vx * col.nx + p.vy * col.ny;
            if (vn < 0) {
              p.vx -= vn * col.nx;
              p.vy -= vn * col.ny;
            }
          }
        }
        const clamped = clampToField(p.x, p.y, p.radius);
        p.x = clamped.x;
        p.y = clamped.y;
        if (!anyHit) break;
      }
    }

    // Measure ACTUAL post-collision ground velocity so blocked characters never run/slide in place!
    const invDt = dt > 1e-4 ? 1 / dt : 60;
    const rawVx = (p.x - prevX) * invDt;
    const rawVy = (p.y - prevY) * invDt;
    const loco = this.getLocoState(p);
    const velSmooth = 1 - Math.exp(-18 * dt);
    loco.actualVx += (rawVx - loco.actualVx) * velSmooth;
    loco.actualVy += (rawVy - loco.actualVy) * velSmooth;

    const actualSpeed = Math.hypot(loco.actualVx, loco.actualVy);
    if (actualSpeed > 4) {
      const fwdDot =
        (loco.actualVx * Math.cos(p.aimAngle) + loco.actualVy * Math.sin(p.aimAngle)) /
        actualSpeed;
      // Only treat as backpedaling when actually facing & shooting while stepping backward
      loco.backpedaling =
        fwdDot < -0.55 && (p.isHuman || p.aiState === 'peek' || p.muzzleFlashTimer > 0);
      const phaseDir = loco.backpedaling ? -1 : 1;
      const worldSpeed = actualSpeed * WORLD_SCALE;
      if (p.isHuman) {
        // Natural human tactical footstep cadence: ~1.9 steps/s walk, ~1.45 steps/s crouch, ~2.85 steps/s sprint
        const moveScale = THREE.MathUtils.clamp(actualSpeed / BASE_MOVE_SPEED_2D, 0.25, 1.35);
        const stepsPerSec = p.crouching
          ? 1.45 * Math.min(1, moveScale / 0.66)
          : this.isSprinting
            ? 2.85 * Math.min(1.1, moveScale / 1.25)
            : 1.92 * Math.min(1.05, moveScale);
        p.walkPhase += phaseDir * stepsPerSec * Math.PI * dt;
      } else {
        // Exact kinematic no-slip synchronization for 3D soldiers: during stanceRatio (0.56), world travel === stepSpan
        const stepSpan = computeAnatomicalStepSpan(worldSpeed, loco.crouchBlend);
        const cycleMeters = Math.max(0.68, stepSpan / IK_STANCE_RATIO);
        p.walkPhase += phaseDir * ((worldSpeed * dt) / cycleMeters) * Math.PI * 2;
      }
      if (p.isHuman && this.playerJumpY <= 0.04 && p.slideTimer <= 0) {
        const stepHalf = Math.floor(p.walkPhase / Math.PI);
        if (stepHalf !== this.lastHumanStepHalf) {
          this.lastHumanStepHalf = stepHalf;
          const speedRatio = Math.min(1.4, actualSpeed / BASE_MOVE_SPEED_2D);
          paintballAudio.playFootstep(this.arena.theme.surfaceType, speedRatio, this.isSprinting);
          if (this.arena.theme.surfaceType !== 'concrete' && speedRatio > 0.35) {
            this.spawnBootDustPuff(
              toWorldX(p.x) + (Math.random() - 0.5) * 0.25,
              toWorldZ(p.y) + (Math.random() - 0.5) * 0.25,
              this.isSprinting ? 1.1 : 0.68
            );
          }
        }
      }
    } else {
      loco.backpedaling = false;
    }
  }

  private getLocoState(p: PlayerEntity) {
    let state = this.locoStates.get(p.id);
    if (!state) {
      const sideInit = (Math.round(p.spawnY) % 2 === 0 ? 1 : -1) as 1 | -1;
      state = {
        actualVx: 0,
        actualVy: 0,
        legsYaw: Math.atan2(-Math.cos(p.aimAngle), -Math.sin(p.aimAngle)),
        stuckTimer: 0,
        avoidSign: sideInit,
        avoidHoldTimer: 0,
        visWx: toWorldX(p.x),
        visWz: toWorldZ(p.y),
        visInit: false,
        prevMoveAngle: p.aimAngle,
        backpedaling: false,
        springY: 0,
        springVel: 0,
        lastStepIdx: Math.floor(p.walkPhase / Math.PI),
        crouchBlend: p.crouching ? 1 : 0,
        strideBlend: 0,
        sprintBlend: 0,
        strafeBank: 0,
        leftPlanted: false,
        leftPlantWx: toWorldX(p.x),
        leftPlantWz: toWorldZ(p.y),
        rightPlanted: false,
        rightPlantWx: toWorldX(p.x),
        rightPlantWz: toWorldZ(p.y),
        underFireTimer: 0,
        threatX: p.team === 'blue' ? WORLD_WIDTH * 0.8 : WORLD_WIDTH * 0.2,
        threatY: WORLD_HEIGHT * 0.5,
        coverIsLow: false,
        coverCyclePhase: 'duck',
        coverCycleTimer: 0.7 + Math.random() * 0.5,
        strafeDir: sideInit,
        strafeSwitchTimer: 0.8 + Math.random() * 0.6,
        evadeCrouchTimer: 0,
        urgentSprint: false,
        aimBraceBlend: 0,
        aiLean: 0,
        aiLeanTarget: 0,
        claimedBunkerId: null,
        coverRelocateTimer: 5.5 + Math.random() * 3.0,
      };
      this.locoStates.set(p.id, state);
    }
    return state;
  }

  private collectTeammateCoverPositions(p: PlayerEntity): Vec2[] {
    const out: Vec2[] = [];
    for (const other of this.players) {
      if (other === p || !other.alive || other.team !== p.team) continue;
      out.push({ x: other.aiTargetX || other.x, y: other.aiTargetY || other.y });
    }
    return out;
  }

  private collectClaimedBunkerIds(p: PlayerEntity): Set<string> {
    const claimed = new Set<string>();
    for (const other of this.players) {
      if (other === p || !other.alive || other.isHuman) continue;
      const otherLoco = this.locoStates.get(other.id);
      if (otherLoco?.claimedBunkerId) {
        claimed.add(otherLoco.claimedBunkerId);
      }
    }
    return claimed;
  }

  private assignInitialCover(p: PlayerEntity): void {
    const loco = this.getLocoState(p);
    const threatX = p.team === 'blue' ? WORLD_WIDTH - 92 : 92;
    const threatY = WORLD_HEIGHT * 0.5;
    const occupied = this.collectTeammateCoverPositions(p);
    const claimedBunkerIds = this.collectClaimedBunkerIds(p);
    const aggression = p.role === 'rusher' ? 0.68 : p.role === 'flanker' ? 0.54 : 0.36;
    const cover = findCoverPosition(
      p.x,
      p.y,
      threatX,
      threatY,
      this.arena.bunkers,
      p.team,
      aggression,
      {
        urgentUnderFire: false,
        occupiedPositions: occupied,
        claimedBunkerIds,
        minEnemyDist: 375,
      }
    );
    p.aiState = 'cover';
    p.aiTargetX = cover.x;
    p.aiTargetY = cover.y;
    p.aiStateTimer = 3.2 + Math.random() * 1.8;
    p.aiPeekCount = 0;
    p.crouching = false;
    loco.claimedBunkerId = cover.bunkerId;
    loco.urgentSprint = true;
    loco.coverIsLow = !cover.isTallCover;
    loco.coverCyclePhase = 'duck';
    loco.coverCycleTimer = 0.65 + Math.random() * 0.5;
    loco.coverRelocateTimer = 5.5 + Math.random() * 3.0;
  }

  /**
   * Agile enemy target-acquisition & magnetic tracking:
   * When the player turns the weapon onto a visible opponent, smoothly snaps/locks yaw & pitch
   * onto center-mass, suppresses sluggish sway, and lights up the crimson target-lock cue.
   */
  private applyAgileEnemyTargetAssist(p: PlayerEntity, dt: number): void {
    const camX = toWorldX(p.x);
    const camY = this.getPlayerGroundY(p) + this.currentEyeHeight + this.playerJumpY;
    const camZ = toWorldZ(p.y);
    const weapon = WEAPONS[p.weaponId];
    const maxAutoRange = Math.min(44, weapon.range * WORLD_SCALE);

    const aimingOrFiring =
      this.isPlayerAiming() || this.mouseDownLeft || this.touchFiring || this.keys.has('KeyF');
    const coneRad = aimingOrFiring ? 0.275 : 0.22; // ~15.8° when aiming/firing, ~12.6° hip-fire

    let bestAngle = coneRad;
    let bestYawDiff = 0;
    let bestPitchDiff = 0;
    let bestFound = false;

    let bestAutoAngle = Infinity;
    let bestAutoYawDiff = 0;
    let bestAutoPitchDiff = 0;
    let bestAutoReady = false;

    for (const other of this.players) {
      if (!other.alive || other.team === p.team) continue;
      const ex = toWorldX(other.x);
      const ey = this.getPlayerGroundY(other) + (other.crouching ? 0.88 : 1.34);
      const ez = toWorldZ(other.y);
      const dx = ex - camX;
      const dy = ey - camY;
      const dz = ez - camZ;
      const horizDist = Math.hypot(dx, dz);
      if (horizDist < 0.6 || horizDist > 44) continue;

      const fullLos = hasLineOfSight(p.x, p.y, other.x, other.y, this.arena.bunkers);
      const standLos =
        !p.crouching && hasStandingLineOfSight(p.x, p.y, other.x, other.y, this.arena.bunkers);
      if (!fullLos && !standLos) continue;

      const desiredYaw = Math.atan2(-dx, -dz);
      const desiredPitch = Math.atan2(dy, horizDist);

      let yawDiff = desiredYaw - this.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      const pitchDiff = desiredPitch - this.pitch;

      const totalAng = Math.hypot(yawDiff, pitchDiff * 1.15);
      if (totalAng < bestAngle) {
        bestAngle = totalAng;
        bestYawDiff = yawDiff;
        bestPitchDiff = pitchDiff;
        bestFound = true;
      }

      // Distance-scaled silhouette cone for responsive auto-fire whenever a visible enemy enters crosshair
      if (horizDist <= maxAutoRange && other.spawnProtectionTimer <= 0.25) {
        const yawTol = THREE.MathUtils.clamp(0.85 / Math.max(2.2, horizDist), 0.068, 0.19);
        const pitchTol = THREE.MathUtils.clamp(1.1 / Math.max(2.2, horizDist), 0.08, 0.24);
        if (Math.abs(yawDiff) <= yawTol && Math.abs(pitchDiff) <= pitchTol && totalAng < bestAutoAngle) {
          bestAutoAngle = totalAng;
          bestAutoYawDiff = yawDiff;
          bestAutoPitchDiff = pitchDiff;
          bestAutoReady = true;
        }
      }
    }

    const isRecentTouch = performance.now() - this.lastTouchInputMs < 3500;
    if (bestFound) {
      // Only apply gentle camera aim-assist during active touch aiming/firing;
      // never rotate the camera automatically on desktop mouse + keyboard!
      if (isRecentTouch && aimingOrFiring) {
        const proximity = Math.max(0, 1 - bestAngle / coneRad);
        const trackRate = 9.5 * (0.45 + 0.55 * proximity);
        const step = 1 - Math.exp(-trackRate * dt);
        this.yaw += bestYawDiff * step;
        this.pitch = THREE.MathUtils.clamp(this.pitch + bestPitchDiff * step * 0.85, -1.25, 0.92);
      }
      this.enemyTargetLock = THREE.MathUtils.damp(this.enemyTargetLock, 1, 18, dt);
      this.enemyOnCrosshair = bestAutoReady || bestAngle < 0.08;
    } else {
      this.enemyTargetLock = THREE.MathUtils.damp(this.enemyTargetLock, 0, 14, dt);
      this.enemyOnCrosshair = false;
    }

    this.autoFireReady = bestAutoReady;
    this.autoFireTargetYawDiff = bestAutoReady ? bestAutoYawDiff : 0;
    this.autoFireTargetPitchDiff = bestAutoReady ? bestAutoPitchDiff : 0;
  }

  private updateHumanControls(p: PlayerEntity, dt: number): void {
    // Keyboard turning ONLY when ArrowLeft / ArrowRight are explicitly pressed
    const turnSpeed = (this.isPlayerAiming() ? 1.8 : 2.65) * this.lookSensitivity;
    if (this.keys.has('ArrowLeft')) this.yaw += turnSpeed * dt;
    if (this.keys.has('ArrowRight')) this.yaw -= turnSpeed * dt;
    this.applyAgileEnemyTargetAssist(p, dt);
    this.targetYaw = this.yaw;
    this.targetPitch = this.pitch;

    // Q / E Tactical Cover Lean with smooth spring-damper physics (left/right behind bunkers!)
    let targetLean = 0;
    if (this.keys.has('KeyQ')) targetLean -= 1;
    if (this.keys.has('KeyE')) targetLean += 1;
    const leanAccel = (targetLean - this.leanAmount) * 145 - this.leanVel * 21;
    this.leanVel += leanAccel * dt;
    this.leanAmount = THREE.MathUtils.clamp(this.leanAmount + this.leanVel * dt, -1.12, 1.12);

    // Camera-relative movement input
    let forwardIn = 0;
    let strafeIn = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forwardIn += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forwardIn -= 1;
    if (this.keys.has('KeyD')) strafeIn += 1;
    if (this.keys.has('KeyA')) strafeIn -= 1;

    // Merge mobile left joystick (dy < 0 is forward)
    if (Math.hypot(this.moveJoyX, this.moveJoyY) > 0.08) {
      strafeIn += this.moveJoyX;
      forwardIn -= this.moveJoyY;
    }

    const mag = Math.hypot(forwardIn, strafeIn);
    if (mag > 1) {
      forwardIn /= mag;
      strafeIn /= mag;
    }

    // Shift Sprint + Combat Adrenaline Breathing Rhythm & Breath-Synchronized Mask Fogging
    const shiftHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const movingForSprint = mag > 0.25 && forwardIn > -0.2;
    this.isSprinting = shiftHeld && movingForSprint && !p.crouching && !this.isPlayerAiming();
    if (this.isSprinting) {
      this.adrenaline = Math.min(1, this.adrenaline + dt * 0.22);
    }
    const exertion = Math.max(
      this.isSprinting ? 0.78 : 0,
      this.adrenaline * 0.9,
      this.suppression * 0.85,
      p.hp === 1 ? 0.55 : 0
    );
    if (exertion > 0.22) {
      this.maskFog = Math.min(0.85, this.maskFog + dt * (0.09 + exertion * 0.16));
      this.breathTimer -= dt;
      if (this.breathTimer <= 0) {
        this.breathTimer = Math.max(0.32, 0.72 - exertion * 0.34);
        this.breathExhale = !this.breathExhale;
        paintballAudio.playBreath(0.28 + exertion * 0.72, this.breathExhale);
        if (this.breathExhale) {
          this.breathPulse = Math.min(1, 0.45 + exertion * 0.55);
        }
      }
    } else {
      this.maskFog = Math.max(0, this.maskFog - dt * 0.15);
      this.breathTimer = Math.min(this.breathTimer, 0.24);
    }

    // Vertical Jump & Spring Landing Impact Physics
    if (this.playerJumpY > 0 || this.playerVelY > 0) {
      const prevY = this.playerJumpY;
      const prevVelY = this.playerVelY;
      this.playerVelY -= 21.0 * dt;
      this.playerJumpY += this.playerVelY * dt;
      if (this.playerJumpY <= 0) {
        this.playerJumpY = 0;
        this.playerVelY = 0;
        if (prevY > 0.08) {
          const impactSpeed = Math.abs(prevVelY);
          this.landDip = Math.min(0.16, impactSpeed * 0.018);
          this.landSpringVel = -Math.min(2.45, impactSpeed * 0.28);
          this.landPitchKick = Math.min(0.082, impactSpeed * 0.0085);
          paintballAudio.playLand(Math.min(1.35, impactSpeed / 7.2));
          if (this.arena.theme.surfaceType !== 'concrete') {
            const hx = toWorldX(p.x);
            const hz = toWorldZ(p.y);
            this.spawnBootDustPuff(hx - 0.18, hz, 1.3);
            this.spawnBootDustPuff(hx + 0.18, hz, 1.3);
          }
        }
      }
    }
    this.landDip = THREE.MathUtils.damp(this.landDip, 0, 14, dt);

    // Convert camera yaw to 2D field forward & right vectors
    const fwdX = -Math.sin(this.yaw);
    const fwdY = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightY = -Math.sin(this.yaw);

    p.aimAngle = Math.atan2(fwdY, fwdX);
    p.aimPitch = this.pitch;

    const weapon = WEAPONS[p.weaponId];
    const arenaSpeedMult = this.arena.id === 'bursa_uludag' ? 1.24 : 1.0;
    let speed =
      BASE_MOVE_SPEED_2D *
      arenaSpeedMult *
      weapon.moveSpeedMult *
      getUpgradedMoveSpeedMult(this.profile.upgrades);
    if (this.isSprinting) speed *= 1.28;
    if (p.speedBoostTimer > 0) speed *= 1.22;
    if (p.crouching) speed *= 0.68;
    if (this.isPlayerAiming()) speed *= 0.8;

    if (p.slideTimer > 0) {
      p.slideTimer = Math.max(0, p.slideTimer - dt);
      p.vx = p.slideDirX * speed * 1.44;
      p.vy = p.slideDirY * speed * 1.44;
    } else {
      const targetVx = (fwdX * forwardIn + rightX * strafeIn) * speed;
      const targetVy = (fwdY * forwardIn + rightY * strafeIn) * speed;
      // Snappy, fluid athletic acceleration & smooth directional reversals
      const blend = 1 - Math.exp(-15.5 * dt);
      p.vx += (targetVx - p.vx) * blend;
      p.vy += (targetVy - p.vy) * blend;
    }

    // Firing (manual fire OR automatic fire whenever a visible enemy enters the crosshair!)
    const autoFireTrigger = this.autoFireEnabled && this.autoFireReady;
    const wantsFire =
      this.mouseDownLeft || this.touchFiring || this.keys.has('KeyF') || autoFireTrigger;
    if (this.touchFiring && performance.now() - this.lastTouchInputMs > 450) {
      let nearestEnemy: PlayerEntity | null = null;
      let nearestDist = Infinity;
      for (const other of this.players) {
        if (!other.alive || other.team === p.team) continue;
        const d = Math.hypot(other.x - p.x, other.y - p.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearestEnemy = other;
        }
      }
      if (nearestEnemy) {
        const desiredAngle = Math.atan2(nearestEnemy.y - p.y, nearestEnemy.x - p.x);
        const rawDiff = desiredAngle - p.aimAngle;
        const diff = Math.atan2(Math.sin(rawDiff), Math.cos(rawDiff));
        const nextAngle = p.aimAngle + diff * Math.min(1, dt * 8.5);
        p.aimAngle = Math.atan2(Math.sin(nextAngle), Math.cos(nextAngle));
        p.aimPitch = THREE.MathUtils.damp(p.aimPitch, 0, 8, dt);
      }
    }
    if (wantsFire) {
      this.tryFireWeapon(p);
    }
  }

  private updateBotAI(p: PlayerEntity, dt: number): void {
    const weapon = WEAPONS[p.weaponId];
    const diffProfile = BOT_DIFFICULTY_PROFILES[this.botDifficulty];
    // Balanced tactical bot pace modulated by AI difficulty profile (Çaylak / Amatör / Turnuva Pro)
    const botPaceFactor = this.arena.id === 'bursa_uludag' ? 0.9 : 0.78;
    const speedBase =
      BASE_MOVE_SPEED_2D *
      botPaceFactor *
      weapon.moveSpeedMult *
      this.arena.aiSpeedMult *
      diffProfile.speedMult;
    const speed = p.speedBoostTimer > 0 ? speedBase * 1.18 : speedBase;
    p.aiDodgeCooldown = Math.max(0, p.aiDodgeCooldown - dt);

    // Locate closest living enemy
    let enemy: PlayerEntity | null = null;
    let enemyDist = Infinity;
    for (const other of this.players) {
      if (!other.alive || other.team === p.team) continue;
      const d = Math.hypot(other.x - p.x, other.y - p.y);
      if (d < enemyDist) {
        enemyDist = d;
        enemy = other;
      }
    }

    if (!enemy) {
      const stopDamp = Math.exp(-8 * dt);
      p.vx *= stopDamp;
      p.vy *= stopDamp;
      return;
    }

    const MIN_ENEMY_STANDOFF_2D = 145; // ~5.8m tactical CQB spacing so bots freely push & flank across the whole field
    const TEAMMATE_SEPARATION_2D = 110; // ~4.4m personal space separation from teammates

    const loco = this.getLocoState(p);
    loco.underFireTimer = Math.max(0, loco.underFireTimer - dt);
    loco.evadeCrouchTimer = Math.max(0, loco.evadeCrouchTimer - dt);
    loco.strafeSwitchTimer -= dt;
    loco.coverRelocateTimer -= dt;

    const actualSpeed = Math.hypot(loco.actualVx, loco.actualVy);
    const dxToTarget = p.aiTargetX - p.x;
    const dyToTarget = p.aiTargetY - p.y;
    const distToTarget = Math.hypot(dxToTarget, dyToTarget);
    const fullLos = hasLineOfSight(p.x, p.y, enemy.x, enemy.y, this.arena.bunkers);
    const standingLos = hasStandingLineOfSight(p.x, p.y, enemy.x, enemy.y, this.arena.bunkers);

    // Detect incoming projectiles aimed directly at this bot -> triggers immediate under-fire reflex
    const incoming = findIncomingDodgeVector(p.x, p.y, p.team, this.activePaintballData);
    if (incoming) {
      loco.underFireTimer = Math.max(loco.underFireTimer, 2.2);
      loco.threatX = enemy.x;
      loco.threatY = enemy.y;
    }

    // Determine squad flank lane for coordinated crossfire pincer attacks
    const computeSquadFlankLane = (): -1 | 0 | 1 => {
      if (p.role !== 'flanker' && Math.random() > diffProfile.flankChance) {
        return 0;
      }
      if (p.role === 'flanker' && Math.random() > Math.min(0.95, diffProfile.flankChance + 0.18)) {
        return 0;
      }
      // Check which vertical half allies currently occupy & pick the opposite open wing!
      let allyYSum = 0;
      let allyCount = 0;
      for (const ally of this.players) {
        if (ally === p || !ally.alive || ally.team !== p.team) continue;
        allyYSum += ally.y;
        allyCount += 1;
      }
      if (allyCount > 0) {
        const avgAllyY = allyYSum / allyCount;
        return avgAllyY < WORLD_HEIGHT * 0.5 ? 1 : -1;
      }
      return p.y < WORLD_HEIGHT * 0.5 ? -1 : 1;
    };

    // 0. TACTICAL HOPPER RELOAD BEHIND COVER: when out of paintballs (or low hopper), retreat to safe cover to reload!
    const lowAmmoThreshold = Math.max(1, Math.ceil(p.maxAmmo * diffProfile.lowAmmoReloadRatio));
    const needsCoverReload =
      (p.ammo <= 0 || (p.ammo <= lowAmmoThreshold && p.reloadTimer <= 0 && enemyDist > 180)) &&
      p.reloadTimer <= 0;
    const reloadingExposed = p.reloadTimer > 0 && fullLos;
    const atSafeCover = p.aiState === 'cover' && distToTarget <= 30 && !fullLos;

    if ((needsCoverReload || reloadingExposed) && !atSafeCover && p.aiDodgeCooldown <= 0) {
      const occupied = this.collectTeammateCoverPositions(p);
      const claimedBunkerIds = this.collectClaimedBunkerIds(p);
      const reloadCover = findCoverPosition(
        p.x,
        p.y,
        enemy.x,
        enemy.y,
        this.arena.bunkers,
        p.team,
        0.18,
        {
          urgentUnderFire: true,
          occupiedPositions: occupied,
          claimedBunkerIds,
          avoidBunkerId: null,
          minEnemyDist: 195,
        }
      );
      p.aiState = 'cover';
      p.aiTargetX = reloadCover.x;
      p.aiTargetY = reloadCover.y;
      p.aiStateTimer = 2.6;
      p.aiDodgeCooldown = 1.4;
      p.aiPeekCount = 0;
      loco.claimedBunkerId = reloadCover.bunkerId;
      loco.urgentSprint = true;
      loco.coverIsLow = !reloadCover.isTallCover;
      loco.coverCyclePhase = 'duck';
      loco.coverCycleTimer = 1.25;
      p.crouching = false;
    } else if (needsCoverReload && atSafeCover) {
      // Safely concealed behind cover -> duck low and reload hopper!
      p.crouching = true;
      loco.coverCyclePhase = 'duck';
      loco.coverCycleTimer = Math.max(loco.coverCycleTimer, weapon.reloadTime + 0.2);
      this.startReload(p);
    }

    // 1. UNDER-FIRE OR TOO-CLOSE (<15m) COVER REFLEX: Immediately sprint to nearest empty cover bunker!
    const tooCloseToEnemy = enemyDist < MIN_ENEMY_STANDOFF_2D && p.aiDodgeCooldown <= 0;
    const exposedUnderFire =
      loco.underFireTimer > 0.35 &&
      fullLos &&
      (p.aiState !== 'cover' || distToTarget > 32) &&
      p.aiDodgeCooldown <= 0;

    if (exposedUnderFire || tooCloseToEnemy) {
      const occupied = this.collectTeammateCoverPositions(p);
      const claimedBunkerIds = this.collectClaimedBunkerIds(p);
      const safeCover = findCoverPosition(
        p.x,
        p.y,
        tooCloseToEnemy ? enemy.x : loco.threatX || enemy.x,
        tooCloseToEnemy ? enemy.y : loco.threatY || enemy.y,
        this.arena.bunkers,
        p.team,
        tooCloseToEnemy ? 0.15 : 0.25,
        {
          urgentUnderFire: true,
          occupiedPositions: occupied,
          claimedBunkerIds,
          avoidBunkerId: tooCloseToEnemy ? loco.claimedBunkerId : null,
          minEnemyDist: tooCloseToEnemy ? 175 : MIN_ENEMY_STANDOFF_2D,
        }
      );
      p.aiState = 'cover';
      p.aiTargetX = safeCover.x;
      p.aiTargetY = safeCover.y;
      p.aiStateTimer = 2.4 + Math.random() * 1.2;
      p.aiDodgeCooldown = 1.6;
      p.aiPeekCount = 0;
      loco.claimedBunkerId = safeCover.bunkerId;
      loco.urgentSprint = true;
      loco.coverIsLow = !safeCover.isTallCover;
      loco.coverCyclePhase = 'duck';
      loco.coverCycleTimer = 0.72 + Math.random() * 0.5;
      loco.coverRelocateTimer = diffProfile.coverRelocateBaseSec + Math.random() * 2.4;
      p.crouching = false;
    }

    // 2. HIGH-LEVEL TACTICAL STATE TRANSITIONS (COVER-TO-COVER BOUNDING + COORDINATED SQUAD FLANKING)
    p.aiStateTimer -= dt;
    const shouldRelocateCover =
      loco.coverRelocateTimer <= 0 &&
      p.aiState === 'cover' &&
      distToTarget <= 30 &&
      p.reloadTimer <= 0 &&
      p.ammo > lowAmmoThreshold;

    if (p.aiStateTimer <= 0 || shouldRelocateCover) {
      const nearbyPu = this.powerUps.find(
        (pu) =>
          pu.active &&
          Math.hypot(pu.x - p.x, pu.y - p.y) < 185 &&
          Math.hypot(pu.x - enemy.x, pu.y - enemy.y) >= MIN_ENEMY_STANDOFF_2D
      );
      if (
        !shouldRelocateCover &&
        nearbyPu &&
        loco.underFireTimer <= 0 &&
        (p.ammo < lowAmmoThreshold || Math.random() < 0.18)
      ) {
        p.aiState = 'powerup';
        p.aiTargetX = nearbyPu.x;
        p.aiTargetY = nearbyPu.y;
        p.aiStateTimer = 2.2;
        loco.urgentSprint = false;
        p.crouching = false;
      } else if (
        !shouldRelocateCover &&
        p.aiState === 'cover' &&
        distToTarget <= 30 &&
        p.aiPeekCount < 2 &&
        p.reloadTimer <= 0 &&
        p.ammo > 0 &&
        enemyDist >= MIN_ENEMY_STANDOFF_2D
      ) {
        // Side-step slightly past bunker edge to fire a controlled burst, then return behind cover
        p.aiState = 'peek';
        p.aiPeekCount += 1;
        p.aiPeekSign = p.aiPeekCount === 1 ? (Math.random() > 0.5 ? 1 : -1) : -p.aiPeekSign;
        loco.strafeDir = p.aiPeekSign;
        loco.strafeSwitchTimer = 0.75 + Math.random() * 0.55;
        loco.urgentSprint = false;

        const toEnemyAngle = Math.atan2(enemy.y - p.y, enemy.x - p.x);
        const perpX = -Math.sin(toEnemyAngle);
        const perpY = Math.cos(toEnemyAngle);
        const peekDist = 48;
        const clampBotPos = (tx: number, ty: number, r: number): Vec2 => clampToField(tx, ty, r);
        let peekPos = clampBotPos(
          p.x + perpX * p.aiPeekSign * peekDist,
          p.y + perpY * p.aiPeekSign * peekDist,
          p.radius + 3
        );
        if (pointHitsAnyBunker(peekPos.x, peekPos.y, p.radius + 4, this.arena.bunkers)) {
          p.aiPeekSign = -p.aiPeekSign;
          loco.strafeDir = p.aiPeekSign;
          peekPos = clampBotPos(
            p.x + perpX * p.aiPeekSign * peekDist,
            p.y + perpY * p.aiPeekSign * peekDist,
            p.radius + 3
          );
        }
        p.aiTargetX = peekPos.x;
        p.aiTargetY = peekPos.y;
        p.aiStateTimer = 1.4 + Math.random() * 0.7;
        p.crouching = false;
      } else {
        // Tactical cover-to-cover bounding & coordinated opposite-wing flanking!
        const flankLaneSign = computeSquadFlankLane();
        const baseAggr = p.role === 'rusher' ? 0.68 : p.role === 'flanker' ? 0.62 : 0.4;
        const aggression = flankLaneSign !== 0 ? Math.min(0.84, baseAggr + 0.14) : baseAggr;
        const occupied = this.collectTeammateCoverPositions(p);
        const claimedBunkerIds = this.collectClaimedBunkerIds(p);
        const cover = findCoverPosition(
          p.x,
          p.y,
          enemy.x,
          enemy.y,
          this.arena.bunkers,
          p.team,
          aggression,
          {
            urgentUnderFire: loco.underFireTimer > 0.2,
            occupiedPositions: occupied,
            claimedBunkerIds,
            avoidBunkerId: shouldRelocateCover ? loco.claimedBunkerId : null,
            minEnemyDist: MIN_ENEMY_STANDOFF_2D,
            flankLaneSign,
          }
        );
        p.aiState = 'cover';
        p.aiTargetX = cover.x;
        p.aiTargetY = cover.y;
        p.aiStateTimer = 2.5 + Math.random() * 1.4;
        p.aiPeekCount = 0;
        loco.claimedBunkerId = cover.bunkerId;
        loco.urgentSprint = shouldRelocateCover || flankLaneSign !== 0 || loco.underFireTimer > 0.2;
        loco.coverIsLow = !cover.isTallCover;
        loco.coverCyclePhase = 'duck';
        loco.coverCycleTimer = 0.65 + Math.random() * 0.5;
        loco.coverRelocateTimer = diffProfile.coverRelocateBaseSec + Math.random() * 2.5;
      }
    }

    // 3. MOVEMENT EXECUTION: COVER CROUCH/POP-UP vs EVASIVE LEFT-RIGHT STRAFING vs COVER-TO-COVER ADVANCE
    const dx = p.aiTargetX - p.x;
    const dy = p.aiTargetY - p.y;
    const dist = Math.hypot(dx, dy);
    const toEnemyAngle = Math.atan2(enemy.y - p.y, enemy.x - p.x);
    const fwdEnemyX = Math.cos(toEnemyAngle);
    const fwdEnemyY = Math.sin(toEnemyAngle);
    const perpEnemyX = -Math.sin(toEnemyAngle);
    const perpEnemyY = Math.cos(toEnemyAngle);

    const atCover = p.aiState === 'cover' && dist <= 26;
    const activeStrafeEngage =
      p.aiState === 'peek' && (fullLos || standingLos) && enemyDist < weapon.range * 1.08;

    if (atCover) {
      // Safely behind wooden hut / tire stack: brake cleanly & run realistic CROUCH-DOWN <-> STAND POP-UP cycle!
      loco.stuckTimer = 0;
      loco.urgentSprint = false;
      const brake = Math.exp(-10 * dt);
      p.vx *= brake;
      p.vy *= brake;

      loco.coverCycleTimer -= dt;
      if (p.reloadTimer > 0) {
        // Always duck low behind cover and pull lean back inside while reloading!
        loco.coverCyclePhase = 'duck';
        p.crouching = true;
        loco.aiLeanTarget = 0;
      } else if (loco.coverIsLow) {
        // Behind tire stack / spool / barrel: alternate crouching safely down <-> popping up with slight tactical lean!
        if (loco.coverCycleTimer <= 0) {
          if (loco.coverCyclePhase === 'duck') {
            loco.coverCyclePhase = 'popup';
            loco.coverCycleTimer = 0.9 + Math.random() * 0.6;
            p.aiPeekSign = Math.random() > 0.5 ? 1 : -1;
          } else {
            loco.coverCyclePhase = 'duck';
            loco.coverCycleTimer = 0.65 + Math.random() * 0.55;
          }
        }
        p.crouching = loco.coverCyclePhase === 'duck';
        loco.aiLeanTarget = loco.coverCyclePhase === 'popup' ? p.aiPeekSign * 0.55 : 0;
        // Subtle lateral micro-shift while popped up over a tire stack so head position varies
        if (loco.coverCyclePhase === 'popup' && standingLos) {
          if (loco.strafeSwitchTimer <= 0) {
            loco.strafeDir = -loco.strafeDir;
            loco.strafeSwitchTimer = 0.65 + Math.random() * 0.45;
          }
          const shiftProbeX = p.x + perpEnemyX * loco.strafeDir * 24;
          const shiftProbeY = p.y + perpEnemyY * loco.strafeDir * 24;
          if (!pointHitsAnyBunker(shiftProbeX, shiftProbeY, p.radius + 2, this.arena.bunkers)) {
            const blend = 1 - Math.exp(-7 * dt);
            p.vx += (perpEnemyX * loco.strafeDir * speed * 0.34 - p.vx) * blend;
            p.vy += (perpEnemyY * loco.strafeDir * speed * 0.34 - p.vy) * blend;
          }
        }
      } else {
        // Behind tall wooden hut / barricade: crouch in cover and Q/E-style lean out sideways to fire bursts!
        if (loco.coverCycleTimer <= 0) {
          loco.coverCyclePhase = loco.coverCyclePhase === 'duck' ? 'popup' : 'duck';
          if (loco.coverCyclePhase === 'popup') {
            p.aiPeekSign = Math.random() > 0.5 ? 1 : -1;
          }
          loco.coverCycleTimer =
            loco.coverCyclePhase === 'duck'
              ? 0.72 + Math.random() * 0.48
              : 0.95 + Math.random() * 0.55;
        }
        p.crouching = loco.coverCyclePhase === 'duck' || loco.underFireTimer > 1.1;
        loco.aiLeanTarget =
          loco.coverCyclePhase === 'popup' && loco.underFireTimer < 1.1 ? p.aiPeekSign * 0.95 : 0;
      }
    } else if (activeStrafeEngage) {
      // ACTIVE LEFT-RIGHT EVASIVE STRAFE MANEUVERS during gunfights (with tactical lean when corner-peeking!)
      loco.stuckTimer = 0;
      loco.urgentSprint = false;
      loco.aiLeanTarget = p.aiState === 'peek' ? p.aiPeekSign * 0.72 : 0;

      if (loco.strafeSwitchTimer <= 0) {
        loco.strafeDir = -loco.strafeDir;
        loco.strafeSwitchTimer = 1.1 + Math.random() * 0.75;
        // Occasional mid-strafe tactical crouch-dip when exchanging fire!
        if (
          (loco.underFireTimer > 0 || Math.random() < 0.28) &&
          loco.evadeCrouchTimer <= 0
        ) {
          loco.evadeCrouchTimer = 0.42 + Math.random() * 0.32;
        }
      }

      // Check bunker / wall clearance in current strafe direction; flip smoothly if blocked
      const strafeProbeX = p.x + perpEnemyX * loco.strafeDir * 36;
      const strafeProbeY = p.y + perpEnemyY * loco.strafeDir * 36;
      const outOfBounds =
        strafeProbeX < WALL_THICKNESS + 24 ||
        strafeProbeX > WORLD_WIDTH - WALL_THICKNESS - 24 ||
        strafeProbeY < WALL_THICKNESS + 24 ||
        strafeProbeY > WORLD_HEIGHT - WALL_THICKNESS - 24;
      if (
        outOfBounds ||
        pointHitsAnyBunker(strafeProbeX, strafeProbeY, p.radius + 4, this.arena.bunkers)
      ) {
        loco.strafeDir = -loco.strafeDir;
        loco.strafeSwitchTimer = 1.0 + Math.random() * 0.65;
      }

      // Blend perpendicular strafe with natural combat distance maintenance across the full arena
      const idealRange = p.role === 'rusher' ? 235 : p.role === 'flanker' ? 290 : 355;
      const rangeBias = THREE.MathUtils.clamp((enemyDist - idealRange) / 260, -0.35, 0.35);
      let moveX = perpEnemyX * loco.strafeDir * 0.94 + fwdEnemyX * rangeBias;
      let moveY = perpEnemyY * loco.strafeDir * 0.94 + fwdEnemyY * rangeBias;
      const mLen = Math.hypot(moveX, moveY) || 1;
      moveX /= mLen;
      moveY /= mLen;

      p.crouching = loco.evadeCrouchTimer > 0;
      const strafeSpeed = speed * (p.crouching ? 0.55 : 0.76);
      const blend = 1 - Math.exp(-8.5 * dt);
      p.vx += (moveX * strafeSpeed - p.vx) * blend;
      p.vy += (moveY * strafeSpeed - p.vy) * blend;
    } else if (dist > 16) {
      loco.aiLeanTarget = 0;
      loco.avoidHoldTimer = Math.max(0, loco.avoidHoldTimer - dt);
      // Tactical advance or urgent sprint to cover (with smooth evasive weave if exposed under fire)
      let dirX = dx / dist;
      let dirY = dy / dist;

      // Subtle lateral evasive weave while crossing open ground under fire so bots don't run straight into bullets
      if (fullLos && dist > 75 && (loco.underFireTimer > 0 || p.aiState === 'cover')) {
        if (loco.strafeSwitchTimer <= 0) {
          loco.strafeDir = -loco.strafeDir;
          loco.strafeSwitchTimer = 1.15 + Math.random() * 0.7;
        }
        const weaveAmt = loco.urgentSprint ? 0.2 : 0.26;
        const baseDirX = dirX;
        const baseDirY = dirY;
        dirX = baseDirX - baseDirY * loco.strafeDir * weaveAmt;
        dirY = baseDirY + baseDirX * loco.strafeDir * weaveAmt;
        const wLen = Math.hypot(dirX, dirY) || 1;
        dirX /= wLen;
        dirY /= wLen;
      }

      // Smooth multi-feeler obstacle steering with hysteresis memory so bots curve fluidly around bunkers (zero twitching!)
      const probeNear = Math.min(28, dist * 0.65);
      const probeFar = Math.min(52, dist * 0.92);
      const blockedAhead =
        !!pointHitsAnyBunker(
          p.x + dirX * probeNear,
          p.y + dirY * probeNear,
          p.radius + 4,
          this.arena.bunkers
        ) ||
        !!pointHitsAnyBunker(
          p.x + dirX * probeFar,
          p.y + dirY * probeFar,
          p.radius + 3,
          this.arena.bunkers
        );

      if (blockedAhead || loco.avoidHoldTimer > 0) {
        const leftX = -dirY;
        const leftY = dirX;
        const rightX = dirY;
        const rightY = -dirX;
        if (blockedAhead) {
          const leftBlocked =
            !!pointHitsAnyBunker(
              p.x + (dirX * 0.55 + leftX * 0.84) * 40,
              p.y + (dirY * 0.55 + leftY * 0.84) * 40,
              p.radius + 3,
              this.arena.bunkers
            );
          const rightBlocked =
            !!pointHitsAnyBunker(
              p.x + (dirX * 0.55 + rightX * 0.84) * 40,
              p.y + (dirY * 0.55 + rightY * 0.84) * 40,
              p.radius + 3,
              this.arena.bunkers
            );
          if (!leftBlocked && rightBlocked) loco.avoidSign = 1;
          else if (!rightBlocked && leftBlocked) loco.avoidSign = -1;
          loco.avoidHoldTimer = 0.38;
        }

        const sx = loco.avoidSign > 0 ? leftX : rightX;
        const sy = loco.avoidSign > 0 ? leftY : rightY;
        const avoidWeight = blockedAhead ? 0.88 : Math.min(0.65, (loco.avoidHoldTimer / 0.38) * 0.65);
        const steerX = dirX * (1 - avoidWeight * 0.52) + sx * avoidWeight;
        const steerY = dirY * (1 - avoidWeight * 0.52) + sy * avoidWeight;
        const sLen = Math.hypot(steerX, steerY) || 1;
        dirX = steerX / sLen;
        dirY = steerY / sLen;
      }

      if (actualSpeed < 22) {
        loco.stuckTimer += dt;
        if (loco.stuckTimer > 0.35) {
          loco.stuckTimer = 0;
          loco.avoidSign = -loco.avoidSign;
          loco.avoidHoldTimer = 0.45;
          const baseAng = Math.atan2(dy, dx);
          const offsets = [
            loco.avoidSign * 1.15,
            -loco.avoidSign * 1.15,
            loco.avoidSign * 1.85,
            -loco.avoidSign * 1.85,
            Math.PI * 0.85,
            -Math.PI * 0.85,
          ];
          let chosenEsc: Vec2 | null = null;
          for (const off of offsets) {
            const ang = baseAng + off;
            const cand = clampToField(
              p.x + Math.cos(ang) * 84,
              p.y + Math.sin(ang) * 84,
              p.radius + 4
            );
            if (!pointHitsAnyBunker(cand.x, cand.y, p.radius + 4, this.arena.bunkers)) {
              chosenEsc = cand;
              break;
            }
          }
          if (chosenEsc) {
            p.aiTargetX = chosenEsc.x;
            p.aiTargetY = chosenEsc.y;
            p.aiStateTimer = 0.85;
          }
        }
      } else {
        loco.stuckTimer = Math.max(0, loco.stuckTimer - dt * 2.5);
      }

      const arrivalScale = dist < 44 ? 0.55 + (dist / 44) * 0.45 : 1.0;
      const sprintMult = loco.urgentSprint ? 1.22 : p.aiState === 'peek' ? 0.76 : 1.0;
      const targetVx = dirX * speed * sprintMult * arrivalScale;
      const targetVy = dirY * speed * sprintMult * arrivalScale;
      const blend = 1 - Math.exp(-(loco.urgentSprint ? 9.5 : 8.2) * dt);
      p.vx += (targetVx - p.vx) * blend;
      p.vy += (targetVy - p.vy) * blend;
      p.crouching = false;
    } else {
      loco.stuckTimer = 0;
      loco.urgentSprint = false;
      const brake = Math.exp(-9.5 * dt);
      p.vx *= brake;
      p.vy *= brake;
    }

    // Rule 4: Smooth personal-space separation (5m teammates) & 15m opposing-team standoff steering
    let sepVx = 0;
    let sepVy = 0;
    for (const other of this.players) {
      if (other === p || !other.alive) continue;
      const sx = p.x - other.x;
      const sy = p.y - other.y;
      const d = Math.hypot(sx, sy);
      if (d < 0.001) continue;
      if (other.team === p.team) {
        if (d < TEAMMATE_SEPARATION_2D) {
          const strength = ((TEAMMATE_SEPARATION_2D - d) / TEAMMATE_SEPARATION_2D) * speed * 0.85;
          sepVx += (sx / d) * strength;
          sepVy += (sy / d) * strength;
        }
      } else if (d < MIN_ENEMY_STANDOFF_2D) {
        const strength = ((MIN_ENEMY_STANDOFF_2D - d) / MIN_ENEMY_STANDOFF_2D) * speed * 1.25;
        sepVx += (sx / d) * strength;
        sepVy += (sy / d) * strength;
      }
    }
    if (sepVx !== 0 || sepVy !== 0) {
      const sepBlend = 1 - Math.exp(-9 * dt);
      p.vx += sepVx * sepBlend;
      p.vy += sepVy * sepBlend;
    }

    // Smooth human aim tracking with difficulty-scaled target velocity leading (Pro leads moving targets!)
    const travelTimeSec = Math.min(0.45, enemyDist / Math.max(240, weapon.projectileSpeed));
    const leadX = enemy.x + enemy.vx * travelTimeSec * diffProfile.leadFactor;
    const leadY = enemy.y + enemy.vy * travelTimeSec * diffProfile.leadFactor;
    const desiredAngle = Math.atan2(leadY - p.y, leadX - p.x);
    let diff = desiredAngle - p.aimAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.aimAngle += diff * Math.min(1, dt * diffProfile.aimTrackRate);
    p.aimPitch = 0;

    // Rule 3: Reach cover first instead of standing in the open shooting; fire bursts when at cover/peeking!
    const runningToCover = p.aiState === 'cover' && dist > 28;
    const canShootTarget =
      !loco.urgentSprint &&
      !runningToCover &&
      p.ammo > 0 &&
      enemyDist < weapon.range * 1.06 &&
      Math.abs(diff) < diffProfile.peekBurstTolerance &&
      (fullLos || (!p.crouching && standingLos));

    if (canShootTarget) {
      p.aiReactionTimer -= dt;
      if (p.aiReactionTimer <= 0) {
        this.tryFireWeapon(p);
      }
    } else {
      p.aiReactionTimer = this.arena.aiReactionTime * diffProfile.reactionMult;
    }

    // Only start reload immediately when empty AND already behind cover (otherwise cover-retreat handles it!)
    if (p.ammo <= 0 && p.reloadTimer <= 0 && (atCover || !fullLos)) {
      p.crouching = true;
      this.startReload(p);
    }
  }

  private startReload(p: PlayerEntity): void {
    if (!p.alive || p.reloadTimer > 0 || p.ammo >= p.maxAmmo) return;
    const spec = WEAPONS[p.weaponId];
    p.reloadDuration = spec.reloadTime;
    p.reloadTimer = spec.reloadTime;
    if (p.isHuman) {
      paintballAudio.playReload();
      this.emitHud(true);
    }
  }

  private triggerSlide(p: PlayerEntity): void {
    if (!p.alive || p.slideTimer > 0 || p.slideCooldown > 0) return;
    const speed = Math.hypot(p.vx, p.vy);
    let dirX = Math.cos(p.aimAngle);
    let dirY = Math.sin(p.aimAngle);
    if (speed > 25) {
      dirX = p.vx / speed;
      dirY = p.vy / speed;
    }
    p.slideDirX = dirX;
    p.slideDirY = dirY;
    p.slideTimer = 0.28;
    p.slideCooldown = 1.9;
    p.crouching = false;
    if (p.isHuman) {
      paintballAudio.playSlide();
    }
  }

  private tryFireWeapon(p: PlayerEntity): void {
    if (!p.alive || p.fireCooldown > 0 || p.reloadTimer > 0) return;
    if (p.ammo <= 0) {
      this.startReload(p);
      return;
    }

    const spec = WEAPONS[p.weaponId];
    const diffProfile = BOT_DIFFICULTY_PROFILES[this.botDifficulty];
    const rateMult = p.isHuman
      ? getUpgradedFireRateMult(this.profile.upgrades)
      : this.arena.aiFireRateMult * diffProfile.fireRateMult;
    const rapidMult = p.rapidFireTimer > 0 ? 1.55 : 1.0;

    p.fireCooldown = spec.fireInterval / (rateMult * rapidMult);
    p.ammo = Math.max(0, p.ammo - 1);
    p.muzzleFlashTimer = 0.075;
    p.recoilOffset = 1;

    if (p.isHuman) {
      if (this.gameMode === 'online_hybrid' && this.onOnlineLocalFire) {
        this.onOnlineLocalFire({
          aimAngle: p.aimAngle,
          aimPitch: p.aimPitch,
          weaponId: p.weaponId,
        });
      }
      this.shotsFired += 1;
      this.playerHpaPsi = Math.max(180, this.playerHpaPsi - (spec.id === 'smg' ? 7 : 10));
      const kickAmt =
        spec.id === 'sniper'
          ? 0.78
          : spec.id === 'rail'
            ? 0.64
            : spec.id === 'scatter'
              ? 0.56
              : spec.id === 'lmg'
                ? 0.36
                : spec.id === 'smg'
                  ? 0.24
                  : 0.4;
      this.recoilKick = Math.min(1, this.recoilKick + kickAmt);
      this.recoilRoll = (Math.random() < 0.5 ? -1 : 1) * (0.022 + Math.random() * 0.018);
      this.muzzleFlashSpin = Math.random() * Math.PI * 2;
      // Crisp micro camera screen shake scaled by weapon class (fast exponential decay so aim stays rock-solid!)
      const shotShake =
        spec.id === 'sniper'
          ? 0.019
          : spec.id === 'rail'
            ? 0.015
            : spec.id === 'scatter'
              ? 0.014
              : spec.id === 'smg'
                ? 0.0065
                : spec.id === 'lmg'
                  ? 0.0105
                  : 0.009;
      this.fireShake = Math.max(this.fireShake, shotShake * (this.isPlayerAiming() ? 0.62 : 1.0));
      const bloomAmt =
        spec.id === 'sniper'
          ? 0.42
          : spec.id === 'rail'
            ? 0.26
            : spec.id === 'scatter'
              ? 0.38
              : spec.id === 'smg'
                ? 0.14
                : 0.22;
      this.firingSpreadBloom = Math.min(1, this.firingSpreadBloom + bloomAmt);
      this.adrenaline = Math.min(1, this.adrenaline + 0.055);
      const isAutoOnlyShot =
        this.autoFireEnabled &&
        this.autoFireReady &&
        !this.mouseDownLeft &&
        !this.touchFiring &&
        !this.keys.has('KeyF');
      const pitchKick =
        (spec.id === 'smg' ? 0.0022 : spec.id === 'rail' ? 0.0038 : this.isPlayerAiming() ? 0.0028 : 0.0044) *
        (isAutoOnlyShot ? 0.6 : 1.0);
      this.pitch = Math.min(0.88, this.pitch + pitchKick);
      this.targetPitch = this.pitch;
      paintballAudio.playShot(p.weaponId, true);
    } else if (this.gameState === 'PLAYING') {
      const human = this.players.find((pl) => pl.isHuman);
      const dist = human ? Math.hypot(human.x - p.x, human.y - p.y) : 1100;
      if (dist < 980) {
        paintballAudio.playShot(p.weaponId, false, [
          toWorldX(p.x),
          p.crouching ? 1.05 : 1.45,
          toWorldZ(p.y),
        ]);
      }
    }

    const pelletCount = spec.pellets;
    const botJitter = Math.max(0.014, this.arena.aiAimJitter + diffProfile.aimJitterAdd);
    const baseSpread = p.isHuman
      ? spec.spreadRad * (this.isPlayerAiming() ? 0.26 : 0.8) * (this.enemyOnCrosshair ? 0.72 : 1.0)
      : p.isRemoteHuman
        ? spec.spreadRad * 0.85
        : spec.spreadRad + botJitter;

    const speedMeters = spec.projectileSpeed * WORLD_SCALE; // ~27 - 48 m/s realistic marker FPS!

    for (let i = 0; i < pelletCount; i++) {
      let yawSpread = (Math.random() - 0.5) * baseSpread;
      let pitchSpread = (Math.random() - 0.5) * baseSpread * 0.7;

      if (spec.id === 'scatter' && pelletCount === 3) {
        yawSpread = (i - 1) * 0.065 + (Math.random() - 0.5) * 0.02;
      } else if (spec.id === 'burst' && pelletCount === 3) {
        // Tight high-precision 3-round tactical hyper-burst cluster
        yawSpread = (i - 1) * 0.011 + (Math.random() - 0.5) * baseSpread * 0.45;
        pitchSpread = (i - 1) * 0.007 + (Math.random() - 0.5) * baseSpread * 0.35;
      }

      let startX: number;
      let startY: number;
      let startZ: number;
      let dirX: number;
      let dirY: number;
      let dirZ: number;

      if (p.isHuman) {
        // Compute exact 3D aim ray from camera forward (with subtle shot convergence on locked auto-fire target, never rotating camera!)
        const magnetYaw =
          this.autoFireEnabled && this.autoFireReady
            ? THREE.MathUtils.clamp(this.autoFireTargetYawDiff, -0.09, 0.09) * 0.72
            : 0;
        const magnetPitch =
          this.autoFireEnabled && this.autoFireReady
            ? THREE.MathUtils.clamp(this.autoFireTargetPitchDiff, -0.09, 0.09) * 0.72
            : 0;
        const shotYaw = this.yaw + magnetYaw + yawSpread;
        const shotPitch = this.pitch + magnetPitch + pitchSpread;
        const cosP = Math.cos(shotPitch);
        dirX = -Math.sin(shotYaw) * cosP;
        dirY = Math.sin(shotPitch);
        dirZ = -Math.cos(shotYaw) * cosP;

        const rightX = Math.cos(this.yaw);
        const rightZ = -Math.sin(this.yaw);
        const leanWorld = this.getSafeLeanWorldOffset(p);
        const lateralBarrel = spec.dualBarrels
          ? i === 0
            ? -0.055
            : 0.055
          : this.isPlayerAiming()
            ? 0.0
            : 0.11;
        const dropBarrel = this.isPlayerAiming() ? -0.055 : -0.11;

        const pGroundY = this.getPlayerGroundY(p);
        startX = toWorldX(p.x) + rightX * (leanWorld + lateralBarrel) + dirX * 0.58;
        startY = pGroundY + this.currentEyeHeight + this.playerJumpY + dropBarrel + dirY * 0.58;
        startZ = toWorldZ(p.y) + rightZ * (leanWorld + lateralBarrel) + dirZ * 0.58;
      } else {
        // Bot shoots from 3D held gun muzzle toward target height
        const shotAngle = p.aimAngle + yawSpread;
        dirX = Math.cos(shotAngle);
        dirZ = Math.sin(shotAngle);
        dirY = 0.035 + pitchSpread; // Slight upward arc to compensate gravity
        const len = Math.hypot(dirX, dirY, dirZ) || 1;
        dirX /= len;
        dirY /= len;
        dirZ /= len;

        const botLoco = this.getLocoState(p);
        const perpX = -Math.sin(shotAngle);
        const perpZ = Math.cos(shotAngle);
        const lateral =
          (spec.dualBarrels ? (i === 0 ? -0.1 : 0.1) : 0.14) + botLoco.aiLean * 0.34;
        const muzzleH = this.getPlayerGroundY(p) + (p.crouching ? 0.98 : 1.38);

        startX = toWorldX(p.x) + dirX * 0.72 + perpX * lateral;
        startY = muzzleH;
        startZ = toWorldZ(p.y) + dirZ * 0.72 + perpZ * lateral;
      }

      this.spawnProjectile3D({
        owner: p,
        wx: startX,
        wy: startY,
        wz: startZ,
        vx: dirX * speedMeters,
        vy: dirY * speedMeters,
        vz: dirZ * speedMeters,
        damage: spec.damage,
        maxRange: spec.range * WORLD_SCALE,
      });

      // HPA Compressed-Air Muzzle Smoke / Vapor Puff bursting from barrel tip on shot!
      if (i === 0) {
        this.spawnMuzzleAirSmoke(startX, startY, startZ, dirX, dirY, dirZ, p.isHuman);
      }
    }

    if (p.ammo <= 0) {
      this.startReload(p);
    }
  }

  private spawnProjectile3D(cfg: {
    owner: PlayerEntity;
    wx: number;
    wy: number;
    wz: number;
    vx: number;
    vy: number;
    vz: number;
    damage: number;
    maxRange: number;
  }): void {
    const proj = this.projectilePool.pop();
    if (!proj) return;

    proj.wx = cfg.wx;
    proj.wy = cfg.wy;
    proj.wz = cfg.wz;
    proj.vx = cfg.vx;
    proj.vy = cfg.vy;
    proj.vz = cfg.vz;
    proj.nearMissed = false;

    proj.data.id = this.nextProjectileId++;
    proj.data.ownerId = cfg.owner.id;
    proj.data.team = cfg.owner.team;
    proj.data.x = to2DX(cfg.wx);
    proj.data.y = to2DY(cfg.wz);
    proj.data.vx = cfg.vx / WORLD_SCALE;
    proj.data.vy = cfg.vz / WORLD_SCALE;
    proj.data.damage = cfg.damage;
    proj.data.color = cfg.owner.paintColor;
    proj.data.highlightColor = cfg.owner.paintLight;
    proj.data.traveled = 0;
    proj.data.maxRange = cfg.maxRange;
    proj.data.alive = true;
    proj.data.bounced = false;

    proj.mat.color.set(cfg.owner.paintColor);
    proj.mat.emissive.set(cfg.owner.paintLight);
    proj.mesh.position.set(cfg.wx, cfg.wy, cfg.wz);
    proj.mesh.visible = true;

    // Velocity-aligned translucent paintball air-tracer streak behind the round
    proj.trailMat.color.set(cfg.owner.paintLight);
    proj.trailMat.opacity = 0.34;
    proj.trailMesh.position.set(cfg.wx, cfg.wy, cfg.wz);
    proj.trailMesh.scale.set(1, 0.2, 1);
    proj.trailMesh.visible = true;

    this.projectiles.push(proj);
  }

  private getSafeLeanWorldOffset(human: PlayerEntity): number {
    if (Math.abs(this.leanAmount) < 0.01) return 0;
    const rawMeters = this.leanAmount * 0.48;
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    const testX2D = human.x + (rightX * rawMeters) / WORLD_SCALE;
    const testY2D = human.y + (rightZ * rawMeters) / WORLD_SCALE;
    for (const b of this.arena.bunkers) {
      if (resolveCircleBunkerCollision(testX2D, testY2D, 9, b).hit) {
        return rawMeters * 0.28;
      }
    }
    return rawMeters;
  }

  private updateProjectiles(dt: number): void {
    const minX = toWorldX(WALL_THICKNESS);
    const maxX = toWorldX(WORLD_WIDTH - WALL_THICKNESS);
    const minZ = toWorldZ(WALL_THICKNESS);
    const maxZ = toWorldZ(WORLD_HEIGHT - WALL_THICKNESS);

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const subSteps = 2;
      const subDt = dt / subSteps;
      let hit = false;

      for (let s = 0; s < subSteps && !hit; s++) {
        p.vy -= 6.8 * subDt; // Realistic paintball gravity bullet-drop arc
        const stepDx = p.vx * subDt;
        const stepDy = p.vy * subDt;
        const stepDz = p.vz * subDt;

        p.wx += stepDx;
        p.wy += stepDy;
        p.wz += stepDz;
        p.data.traveled += Math.hypot(stepDx, stepDy, stepDz);

        const px2D = to2DX(p.wx);
        const py2D = to2DY(p.wz);
        p.data.x = px2D;
        p.data.y = py2D;

        // 1. Floor impact (follows gentle undulating snow terrain on Uludağ Zirve 3D!)
        const floorY = this.getTerrainGroundY(p.wx, p.wz);
        if (p.wy <= floorY + 0.06) {
          const isSnowArena = this.arena.theme.surfaceType === 'snow';
          this.spawnDecal3D(p.wx, floorY + 0.025, p.wz, 0, 1, 0, p.data.color, 0.62);
          this.spawnDropletBurst(p.wx, floorY + 0.1, p.wz, 0, 1, 0, p.data.color, 8, isSnowArena);
          hit = true;
          break;
        }

        // 2. Perimeter walls / Akdamar photo backdrop surface impacts (leaves permanent colored paint splatters!)
        if (p.wx <= minX || p.wx >= maxX || p.wz <= minZ || p.wz >= maxZ) {
          const isAkdamarPerimeter = this.arena.id === 'akdamar_van';
          if (isAkdamarPerimeter && p.wy > 3.8) {
            hit = true;
            break;
          }
          let nx = 0;
          let nz = 0;
          if (p.wx <= minX) nx = 1;
          else if (p.wx >= maxX) nx = -1;
          else if (p.wz <= minZ) nz = 1;
          else nz = -1;

          if (isAkdamarPerimeter || p.wy < 1.6 || this.arena.id === 'cqb_hangar') {
            this.spawnDecal3D(
              Math.max(minX + 0.03, Math.min(maxX - 0.03, p.wx)),
              isAkdamarPerimeter ? Math.max(0.22, Math.min(3.5, p.wy)) : Math.max(0.25, p.wy),
              Math.max(minZ + 0.03, Math.min(maxZ - 0.03, p.wz)),
              nx,
              0,
              nz,
              p.data.color,
              0.62
            );
          }
          this.spawnDropletBurst(p.wx, p.wy, p.wz, nx, 0.2, nz, p.data.color, 8);
          this.playSpatialImpact(isAkdamarPerimeter ? 'concrete' : 'wall', p.wx, p.wy, p.wz);
          hit = true;
          break;
        }

        // 3. 3D Obstacle impacts (enterable windowed cabins, realistic barricades, crates, boulders, drums, ice blocks, pines + ricochet!)
        for (let bIdx = 0; bIdx < this.arena.bunkers.length; bIdx++) {
          const bunker = this.arena.bunkers[bIdx];
          const bGroundY = this.getTerrainGroundY(toWorldX(bunker.x), toWorldZ(bunker.y));
          const bH = getBunker3DHeight(bunker);
          if (p.wy > bGroundY + bH + 0.05) continue;

          const col = resolveCircleBunkerCollision(px2D, py2D, 3.8, bunker, p.wy - bGroundY);
          if (col.hit) {
            const impactX = p.wx + col.nx * 0.04;
            const impactZ = p.wz + col.ny * 0.04;

            // Realistic paintball bounce/ricochet on grazing vinyl bunker, granite rock, or curved steel barrel hit!
            const canBounce =
              !p.data.bounced &&
              (bunker.kind === 'barrel' ||
                bunker.kind === 'rock' ||
                bunker.kind === 'circle' ||
                bunker.kind === 'rect' ||
                bunker.kind === 'dorito' ||
                bunker.kind === 'snake');
            if (canBounce && Math.random() < (bunker.kind === 'rock' ? 0.12 : 0.16)) {
              p.data.bounced = true;
              const dot = p.vx * col.nx + p.vz * col.ny;
              p.vx = (p.vx - 2 * dot * col.nx) * 0.62;
              p.vz = (p.vz - 2 * dot * col.ny) * 0.62;
              p.vy = Math.abs(p.vy) * 0.4 + 2.2;
              p.wx = impactX + col.nx * 0.08;
              p.wz = impactZ + col.ny * 0.08;
              this.playSpatialRicochet(impactX, p.wy, impactZ);
              break;
            }

            // Leave vibrant permanent colored paintball decals on ALL 3D bunkers AND invisible photo colliders!
            const decalY = Math.max(bGroundY + 0.2, Math.min(bGroundY + bH - 0.12, p.wy));
            const decalSize = bunker.invisible ? 0.66 : 0.58;
            this.spawnDecal3D(
              impactX,
              decalY,
              impactZ,
              col.nx,
              0,
              col.ny,
              p.data.color,
              decalSize
            );
            this.spawnDropletBurst(
              impactX,
              p.wy,
              impactZ,
              col.nx,
              0.25,
              col.ny,
              p.data.color,
              10,
              this.arena.theme.surfaceType === 'snow'
            );
            const surf =
              bunker.kind === 'rock'
                ? 'rock'
                : bunker.kind === 'log' || bunker.kind === 'tree'
                  ? 'log'
                  : bunker.kind === 'concrete' ||
                      bunker.kind === 'church' ||
                      (bunker.kind === 'shield' && this.arena.id === 'akdamar_van')
                    ? 'concrete'
                    : bunker.kind === 'crate' ||
                        bunker.kind === 'hut' ||
                        bunker.kind === 'shield' ||
                        bunker.kind === 'spool'
                      ? 'crate'
                      : bunker.kind === 'barrel'
                        ? 'barrel'
                        : 'bunker';
            this.playSpatialImpact(surf, impactX, p.wy, impactZ);
            hit = true;
            break;
          }
        }
        if (hit) break;

        // 4. 3D Character Capsule Impacts & Near-Miss Suppression Detection
        for (let plIdx = 0; plIdx < this.players.length; plIdx++) {
          const target = this.players[plIdx];
          if (!target.alive || target.team === p.data.team) continue;

          const tx = toWorldX(target.x);
          const tz = toWorldZ(target.y);
          const targetGroundY = this.getPlayerGroundY(target);
          const dSq = (p.wx - tx) * (p.wx - tx) + (p.wz - tz) * (p.wz - tz);
          const hitR = target.isHuman ? 0.56 : 0.64;

          const maxH = target.crouching ? 1.16 : 1.92;
          if (p.wy >= targetGroundY + 0.05 && p.wy <= targetGroundY + maxH && dSq <= hitR * hitR) {
            this.applyPlayerHit(target, p);
            hit = true;
            break;
          }

          // Near-miss suppression: enemy paintball zipping closely past the player OR a bot!
          if (!p.nearMissed && dSq > hitR * hitR && dSq < 6.8) {
            if (target.isHuman && this.gameState === 'PLAYING' && dSq < 5.6) {
              const hy = targetGroundY + this.currentEyeHeight + this.playerJumpY;
              const dy = p.wy - hy;
              const dist3D = Math.sqrt(dSq + dy * dy);
              if (dist3D < 2.35) {
                p.nearMissed = true;
                this.suppression = Math.min(1, this.suppression + 0.58);
                this.adrenaline = Math.min(1, this.adrenaline + 0.45);
                this.shakeIntensity = Math.max(this.shakeIntensity, 0.018);
                if (this.nearMissCooldown <= 0) {
                  this.nearMissCooldown = 0.16;
                  paintballAudio.playNearMiss([p.wx, p.wy, p.wz]);
                }
              }
            } else if (!target.isHuman) {
              // Bot senses incoming hostile fire whizzing past -> triggers under-fire cover reflex!
              const botLoco = this.getLocoState(target);
              const shooter = this.players.find((pl) => pl.id === p.data.ownerId);
              botLoco.underFireTimer = Math.max(botLoco.underFireTimer, 2.6);
              if (shooter) {
                botLoco.threatX = shooter.x;
                botLoco.threatY = shooter.y;
              }
            }
          }
        }

        if (p.data.traveled >= p.data.maxRange) {
          hit = true;
        }
      }

      if (hit) {
        p.data.alive = false;
        p.mesh.visible = false;
        p.trailMesh.visible = false;
        this.projectiles.splice(i, 1);
        this.projectilePool.push(p);
      } else {
        p.mesh.position.set(p.wx, p.wy, p.wz);
        // Orient aerodynamic paintball air-tracer streak smoothly along velocity vector
        const spd = Math.hypot(p.vx, p.vy, p.vz);
        if (spd > 1) {
          const trailLen = Math.min(2.15, Math.max(0.38, p.data.traveled * 0.68), spd * 0.056);
          const invS = 1 / spd;
          _vecA.set(p.vx * invS, p.vy * invS, p.vz * invS);
          p.trailMesh.position.set(
            p.wx - _vecA.x * trailLen * 0.52,
            p.wy - _vecA.y * trailLen * 0.52,
            p.wz - _vecA.z * trailLen * 0.52
          );
          _trailQuat.setFromUnitVectors(_upVec, _vecA);
          p.trailMesh.quaternion.copy(_trailQuat);
          p.trailMesh.scale.set(1, trailLen, 1);
          p.trailMat.opacity = Math.min(0.56, 0.24 + p.data.traveled * 0.08);
        }
      }
    }
  }

  private applyPlayerHit(target: PlayerEntity, proj: Projectile3D): void {
    const attacker = this.players.find((pl) => pl.id === proj.data.ownerId);

    this.spawnDropletBurst(proj.wx, proj.wy, proj.wz, 0, 0.5, 0, proj.data.color, 13);

    if (target.spawnProtectionTimer > 0) {
      return;
    }

    target.hp = Math.max(0, target.hp - proj.data.damage);
    target.hitFlashTimer = 0.16;

    // Attach permanent 3D paint blotch onto the exact body zone struck (helmet/mask, chest, shoulder, flank)!
    const rig = this.characterRigs.get(target.id);
    if (rig) {
      const tx = toWorldX(target.x);
      const tz = toWorldZ(target.y);
      const dx = proj.wx - tx;
      const dz = proj.wz - tz;
      const rotY = rig.root.rotation.y;
      const cosR = Math.cos(-rotY);
      const sinR = Math.sin(-rotY);
      const localX = dx * cosR - dz * sinR;
      const localZ = dx * sinR + dz * cosR;
      rig.addPaintStain(proj.data.color, {
        x: localX,
        y: proj.wy - this.getPlayerGroundY(target),
        z: localZ,
      });
    }

    if (target.isHuman) {
      this.damageFlash = 1.0;
      this.shakeIntensity = 0.05;
      this.adrenaline = 1.0;
      this.suppression = Math.max(this.suppression, 0.55);
      // Spawn 2-3 glossy gravity-streaming paint drips around the visor periphery (keeping center aim clear!)
      const dripCount = 2 + (Math.random() > 0.45 ? 1 : 0);
      for (let dIdx = 0; dIdx < dripCount; dIdx++) {
        const edgeBand = Math.floor(Math.random() * 4);
        let xPct = 12 + Math.random() * 76;
        let yPct = 10 + Math.random() * 68;
        if (edgeBand === 0) {
          xPct = 5 + Math.random() * 20;
          yPct = 10 + Math.random() * 58;
        } else if (edgeBand === 1) {
          xPct = 75 + Math.random() * 20;
          yPct = 10 + Math.random() * 58;
        } else if (edgeBand === 2) {
          xPct = 14 + Math.random() * 72;
          yPct = 6 + Math.random() * 18;
        } else {
          xPct = Math.random() > 0.5 ? 8 + Math.random() * 24 : 68 + Math.random() * 24;
          yPct = 56 + Math.random() * 22;
        }
        this.visorDrips.push({
          id: this.nextVisorDripId++,
          xPct,
          yPct,
          size: 30 + Math.random() * 28,
          color: proj.data.color,
          highlight: proj.data.highlightColor,
          dripProgress: 0,
          opacity: 0.88,
          seed: Math.random(),
        });
      }
      if (this.visorDrips.length > 7) {
        this.visorDrips.splice(0, this.visorDrips.length - 7);
      }
      // Schedule automatic gloved-hand visor wipe ~1.25s after impact so player sees splatter then wipes it clean!
      if (this.visorWipeProgress <= 0) {
        this.visorWipeDelay = 1.25;
      }
      paintballAudio.playSplat('hit', true);
    }

    if (attacker?.isHuman && this.gameState === 'PLAYING') {
      this.playerHits += 1;
      this.hitMarkerTimer = 0.22;
      this.hitMarkerElim = target.hp <= 0;
      paintballAudio.playSplat(target.hp <= 0 ? 'elim' : 'hit', true);
    }

    if (target.hp <= 0) {
      this.eliminatePlayer(target, attacker);
    } else {
      // Urgent tactical dash to the nearest wooden hut or tire stack when struck!
      if (!target.isHuman) {
        const threatX = attacker ? attacker.x : to2DX(proj.wx);
        const threatY = attacker ? attacker.y : to2DY(proj.wz);
        const targetLoco = this.getLocoState(target);
        targetLoco.underFireTimer = 3.2;
        targetLoco.threatX = threatX;
        targetLoco.threatY = threatY;

        if (target.aiDodgeCooldown <= 0) {
          const occupied = this.collectTeammateCoverPositions(target);
          const claimedBunkerIds = this.collectClaimedBunkerIds(target);
          const newCover = findCoverPosition(
            target.x,
            target.y,
            threatX,
            threatY,
            this.arena.bunkers,
            target.team,
            0.25,
            {
              urgentUnderFire: true,
              occupiedPositions: occupied,
              claimedBunkerIds,
              minEnemyDist: 375,
            }
          );
          target.aiState = 'cover';
          target.aiTargetX = newCover.x;
          target.aiTargetY = newCover.y;
          target.aiStateTimer = 2.4 + Math.random() * 1.1;
          target.aiDodgeCooldown = 2.0;
          target.aiPeekCount = 0;
          target.crouching = false;
          targetLoco.claimedBunkerId = newCover.bunkerId;
          targetLoco.urgentSprint = true;
          targetLoco.coverIsLow = !newCover.isTallCover;
          targetLoco.coverCyclePhase = 'duck';
          targetLoco.coverCycleTimer = 0.85 + Math.random() * 0.55;
        }
      }
      this.emitHud(true);
    }
  }

  private eliminatePlayer(victim: PlayerEntity, attacker?: PlayerEntity): void {
    victim.alive = false;
    victim.respawnTimer = RESPAWN_SECONDS;
    victim.vx = 0;
    victim.vy = 0;
    victim.crouching = false;
    const victimLoco = this.locoStates.get(victim.id);
    if (victimLoco) {
      victimLoco.claimedBunkerId = null;
    }

    const rig = this.characterRigs.get(victim.id);
    if (rig) {
      rig.root.visible = false;
    }

    // Big floor paint splash at elimination site
    const vx = toWorldX(victim.x);
    const vz = toWorldZ(victim.y);
    const vGroundY = this.getPlayerGroundY(victim);
    const col = attacker?.paintColor ?? TEAM_PALETTE[victim.team === 'blue' ? 'red' : 'blue'].paint;
    this.spawnDecal3D(vx, vGroundY + 0.028, vz, 0, 1, 0, col, 1.35);
    this.spawnDropletBurst(vx, vGroundY + 1.1, vz, 0, 0.9, 0, col, 20);

    if (victim.isHuman) {
      this.adsToggled = false;
      this.mouseDownRight = false;
      paintballAudio.playSplat('elim', true);
    }

    if (this.gameState !== 'PLAYING') return;

    // Award team point
    if (victim.team === 'red') {
      this.blueScore += 1;
    } else {
      this.redScore += 1;
    }

    if (attacker) {
      this.killFeed.unshift({
        id: this.nextKillFeedId++,
        attackerName: attacker.name,
        attackerTeam: attacker.team,
        victimName: victim.name,
        victimTeam: victim.team,
        timestamp: this.elapsedTime,
      });
      if (this.killFeed.length > 4) this.killFeed.pop();

      if (attacker.isHuman) {
        this.playerEliminations += 1;
        this.sessionGoldEarned += ELIM_GOLD_REWARD;
      }
    }

    if (this.gameMode === 'online_hybrid' && this.onOnlineScoreSync) {
      this.onOnlineScoreSync(this.blueScore, this.redScore, Math.ceil(this.matchClockSec));
    }

    const effectiveTarget = this.getEffectiveTargetScore();
    if (this.gameMode !== 'training' && (this.blueScore >= effectiveTarget || this.redScore >= effectiveTarget)) {
      this.finishMatch();
    } else {
      this.emitHud(true);
    }
  }

  private respawnPlayer(p: PlayerEntity): void {
    p.alive = true;
    p.hp = p.maxHp;
    p.x = p.spawnX;
    p.y = p.spawnY;
    p.vx = 0;
    p.vy = 0;
    p.ammo = p.maxAmmo;
    p.reloadTimer = 0;
    p.crouching = false;
    p.spawnProtectionTimer = 1.6;
    p.paintStains = [];
    p.aiDodgeCooldown = 0;
    p.aiPeekCount = 0;
    this.locoStates.delete(p.id);

    const wx = toWorldX(p.x);
    const wz = toWorldZ(p.y);
    const respawnGroundY = this.getTerrainGroundY(wx, wz);
    this.playerGroundY.set(p.id, respawnGroundY);

    const rig = this.characterRigs.get(p.id);
    if (rig) {
      rig.clearPaintStains();
      rig.root.position.set(wx, respawnGroundY, wz);
      rig.root.visible = !p.isHuman;
    }

    if (p.isHuman) {
      this.yaw = -Math.PI * 0.5;
      this.pitch = 0;
      this.targetYaw = -Math.PI * 0.5;
      this.targetPitch = 0;
      this.prevCameraYaw = -Math.PI * 0.5;
      this.prevCameraPitch = 0;
      this.currentEyeHeight = EYE_HEIGHT_STAND;
      this.playerJumpY = 0;
      this.playerVelY = 0;
      this.landSpringY = 0;
      this.landSpringVel = 0;
      this.landPitchKick = 0;
      this.leanAmount = 0;
      this.leanVel = 0;
      this.weaponLagX = 0;
      this.weaponLagY = 0;
      this.weaponLagRoll = 0;
      this.maskFog = 0;
      this.breathPulse = 0;
      this.suppression = 0;
      this.adrenaline = 0;
      this.firingSpreadBloom = 0;
      this.visorDrips = [];
      this.visorWipeDelay = 0;
      this.visorWipeProgress = 0;
      this.playerHpaPsi = this.playerMaxHpaPsi;
      paintballAudio.playRespawn();
      this.emitHud(true);
    } else {
      // Immediately send respawned bot to its nearest unclaimed cover bunker
      this.assignInitialCover(p);
    }
  }

  private finishMatch(): void {
    if (this.gameState === 'GAME_OVER') return;
    this.gameState = 'GAME_OVER';
    this.clearAllInputs();
    this.exitPointerLock();
    paintballAudio.stopNatureAmbience();
    paintballAudio.stopActionMusic();

    const winner: TeamId | 'draw' =
      this.blueScore > this.redScore
        ? 'blue'
        : this.redScore > this.blueScore
          ? 'red'
          : 'draw';
    const playerWon = winner === this.playerTeam;

    const matchBonusGold = playerWon ? this.arena.winGoldBonus : winner === 'draw' ? 50 : 35;
    const elimGold = this.playerEliminations * ELIM_GOLD_REWARD;
    const isCupFinalWin =
      this.gameMode === 'tournament' &&
      this.tournamentTier !== null &&
      this.tournamentRoundIndex === 2 &&
      playerWon;
    const tournamentChampionBonus =
      isCupFinalWin && this.tournamentTier ? TOURNAMENT_CUPS[this.tournamentTier].championGoldBonus : 0;
    const goldEarned = elimGold + matchBonusGold + tournamentChampionBonus;

    this.matchSummary = {
      winner,
      blueScore: this.blueScore,
      redScore: this.redScore,
      playerEliminations: this.playerEliminations,
      playerHits: this.playerHits,
      shotsFired: this.shotsFired,
      goldEarned,
      elimGold,
      matchBonusGold,
      arenaId: this.arena.id,
      gameMode: this.gameMode,
      botDifficulty: this.botDifficulty,
      playerTeam: this.playerTeam,
      tournamentTier: this.tournamentTier ?? undefined,
      tournamentRoundIndex: this.gameMode === 'tournament' ? this.tournamentRoundIndex : undefined,
      tournamentChampionBonus: tournamentChampionBonus > 0 ? tournamentChampionBonus : undefined,
    };

    paintballAudio.playMatchEnd(playerWon);
    this.onMatchComplete(this.matchSummary);
    this.emitHud(true);
  }

  private updatePowerUps(dt: number): void {
    for (const pu of this.powerUps) {
      const rig = this.powerUpRigs.get(pu.id);
      if (!pu.active) {
        pu.respawnTimer -= dt;
        if (pu.respawnTimer <= 0) {
          pu.active = true;
          if (rig) rig.group.visible = true;
        }
        continue;
      }

      pu.pulsePhase += dt * 2.6;
      if (rig) {
        rig.core.position.y = 1.0 + Math.sin(pu.pulsePhase) * 0.16;
        rig.core.rotation.y += dt * 1.9;
        const s = 1 + Math.sin(pu.pulsePhase * 1.5) * 0.12;
        rig.ring.scale.set(s, s, 1);
      }

      for (const p of this.players) {
        if (!p.alive) continue;
        if (Math.hypot(p.x - pu.x, p.y - pu.y) < p.radius + 26) {
          pu.active = false;
          pu.respawnTimer = 14;
          if (rig) rig.group.visible = false;

          if (pu.kind === 'ammo') {
            p.ammo = p.maxAmmo;
            p.reloadTimer = 0;
            if (p.isHuman) {
              this.playerHpaPsi = this.playerMaxHpaPsi;
            }
          } else if (pu.kind === 'speed') {
            p.speedBoostTimer = 7.5;
          } else {
            p.rapidFireTimer = 7.5;
          }

          if (p.isHuman) {
            paintballAudio.playPowerUp();
            this.emitHud(true);
          }
          break;
        }
      }
    }
  }

  private spawnDropletBurst(
    wx: number,
    wy: number,
    wz: number,
    nx: number,
    ny: number,
    nz: number,
    colorHex: string,
    count: number,
    withSnowPowder = false
  ): void {
    const inst = this.dropletInstancedMesh;
    if (!inst) return;

    const snowExtra = withSnowPowder ? Math.max(4, Math.floor(count * 0.6)) : 0;
    const totalNeeded = count + snowExtra;
    let spawned = 0;
    let colorDirty = false;

    for (let i = 0; i < this.droplets.length && spawned < totalNeeded; i++) {
      const d = this.droplets[i];
      if (d.active) continue;
      const isSnowFlake = spawned >= count;
      d.active = true;
      d.isSnow = isSnowFlake;
      d.wx = wx + (Math.random() - 0.5) * 0.06;
      d.wy = wy + (Math.random() - 0.5) * 0.06;
      d.wz = wz + (Math.random() - 0.5) * 0.06;
      const spd = isSnowFlake ? 1.8 + Math.random() * 3.8 : 2.6 + Math.random() * 5.2;
      d.vx = (nx + (Math.random() - 0.5) * 1.65) * spd;
      d.vy = (ny + 0.45 + Math.random() * 0.95) * spd;
      d.vz = (nz + (Math.random() - 0.5) * 1.65) * spd;
      d.life = 0;
      d.maxLife = isSnowFlake ? 0.34 + Math.random() * 0.28 : 0.28 + Math.random() * 0.26;
      d.baseScale = isSnowFlake ? 0.55 + Math.random() * 0.85 : 0.7 + Math.random() * 1.05;

      if (isSnowFlake) {
        _dropColor.setHex(Math.random() > 0.35 ? 0xf5faff : 0xdbeeff);
      } else {
        _dropColor.set(colorHex);
      }
      inst.setColorAt(i, _dropColor);
      colorDirty = true;

      _dropDummy.position.set(d.wx, d.wy, d.wz);
      _dropDummy.scale.setScalar(d.baseScale);
      _dropDummy.rotation.set(0, 0, 0);
      _dropDummy.updateMatrix();
      inst.setMatrixAt(i, _dropDummy.matrix);
      spawned++;
    }

    if (colorDirty) {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    }

    // Add soft bursting alpine snow powder mist puff when hitting Uludağ snow, rocks, or pine logs
    if (withSnowPowder) {
      this.spawnSnowImpactPuff(wx, wy, wz, nx, ny, nz);
    }
  }

  private spawnSnowImpactPuff(
    wx: number,
    wy: number,
    wz: number,
    nx: number,
    ny: number,
    nz: number
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.puffs.length && spawned < 2; i++) {
      const pf = this.puffs[i];
      if (pf.active) continue;
      pf.active = true;
      pf.wx = wx + nx * 0.08 + (Math.random() - 0.5) * 0.1;
      pf.wy = wy + ny * 0.08 + (Math.random() - 0.5) * 0.08;
      pf.wz = wz + nz * 0.08 + (Math.random() - 0.5) * 0.1;
      const spd = 1.1 + Math.random() * 1.6;
      pf.vx = (nx + (Math.random() - 0.5) * 0.8) * spd;
      pf.vy = (ny + 0.55 + Math.random() * 0.5) * spd;
      pf.vz = (nz + (Math.random() - 0.5) * 0.8) * spd;
      pf.life = 0;
      pf.maxLife = 0.36 + Math.random() * 0.24;
      pf.startScale = 0.22;
      pf.endScale = 0.88 + Math.random() * 0.28;
      pf.baseOpacity = 0.42;
      pf.drag = 3.8;
      pf.mat.color.setHex(0xeef7ff);
      pf.mat.opacity = pf.baseOpacity;
      pf.sprite.position.set(pf.wx, pf.wy, pf.wz);
      pf.sprite.scale.setScalar(pf.startScale);
      pf.sprite.visible = true;
      spawned++;
    }
  }

  private updateDroplets(dt: number): void {
    const inst = this.dropletInstancedMesh;
    if (!inst) return;

    let anyUpdated = false;
    for (let i = 0; i < this.droplets.length; i++) {
      const d = this.droplets[i];
      if (!d.active) continue;
      anyUpdated = true;
      d.life += dt;
      if (d.life >= d.maxLife || d.wy < 0.02) {
        d.active = false;
        inst.setMatrixAt(i, _dropZeroMatrix);
        continue;
      }
      const grav = d.isSnow ? 9.5 : 14.2;
      d.vy -= grav * dt;
      if (d.isSnow) {
        const drag = Math.exp(-2.6 * dt);
        d.vx *= drag;
        d.vz *= drag;
      }
      d.wx += d.vx * dt;
      d.wy += d.vy * dt;
      d.wz += d.vz * dt;

      const lifeFrac = 1 - d.life / d.maxLife;
      const sc = d.baseScale * (0.28 + 0.72 * lifeFrac);
      _dropDummy.position.set(d.wx, d.wy, d.wz);
      if (d.isSnow) {
        _dropDummy.quaternion.identity();
        _dropDummy.scale.setScalar(sc);
      } else {
        // Stretch wet paint droplets along their flight velocity vector for realistic splash kinematics!
        const spd = Math.hypot(d.vx, d.vy, d.vz);
        if (spd > 0.6) {
          const invS = 1 / spd;
          _vecA.set(d.vx * invS, d.vy * invS, d.vz * invS);
          _dropDummy.quaternion.setFromUnitVectors(_upVec, _vecA);
          _dropDummy.scale.set(sc * 0.78, sc * Math.min(2.2, 1.05 + spd * 0.14), sc * 0.78);
        } else {
          _dropDummy.quaternion.identity();
          _dropDummy.scale.setScalar(sc);
        }
      }
      _dropDummy.updateMatrix();
      inst.setMatrixAt(i, _dropDummy.matrix);
    }

    if (anyUpdated) {
      inst.instanceMatrix.needsUpdate = true;
    }
  }

  private spawnMuzzleAirSmoke(
    wx: number,
    wy: number,
    wz: number,
    dirX: number,
    dirY: number,
    dirZ: number,
    isHuman: boolean
  ): void {
    const count = isHuman ? 2 : 1;
    let spawned = 0;
    for (let i = 0; i < this.puffs.length && spawned < count; i++) {
      const pf = this.puffs[i];
      if (pf.active) continue;
      pf.active = true;
      const fwdPush = isHuman ? 0.14 + spawned * 0.12 : 0.08;
      pf.wx = wx + dirX * fwdPush + (Math.random() - 0.5) * 0.05;
      pf.wy = wy + dirY * fwdPush + (Math.random() - 0.5) * 0.04;
      pf.wz = wz + dirZ * fwdPush + (Math.random() - 0.5) * 0.05;
      const spd = 2.2 + Math.random() * 1.9;
      pf.vx = dirX * spd + (Math.random() - 0.5) * 0.65;
      pf.vy = dirY * spd + 0.35 + Math.random() * 0.35;
      pf.vz = dirZ * spd + (Math.random() - 0.5) * 0.65;
      pf.life = 0;
      pf.maxLife = 0.28 + Math.random() * 0.18;
      pf.startScale = isHuman ? 0.11 : 0.15;
      pf.endScale = isHuman ? 0.44 : 0.56;
      pf.baseOpacity = isHuman ? 0.3 : 0.26;
      pf.drag = 5.4;
      pf.mat.color.setHex(0xe8eef4);
      pf.mat.opacity = pf.baseOpacity;
      pf.sprite.position.set(pf.wx, pf.wy, pf.wz);
      pf.sprite.scale.setScalar(pf.startScale);
      pf.sprite.visible = true;
      spawned++;
    }
  }

  private spawnBootDustPuff(wx: number, wz: number, intensity = 1.0): void {
    for (let i = 0; i < this.puffs.length; i++) {
      const pf = this.puffs[i];
      if (pf.active) continue;
      pf.active = true;
      pf.wx = wx;
      pf.wy = 0.09;
      pf.wz = wz;
      pf.vx = (Math.random() - 0.5) * 0.9 * intensity;
      pf.vy = (0.35 + Math.random() * 0.42) * intensity;
      pf.vz = (Math.random() - 0.5) * 0.9 * intensity;
      pf.life = 0;
      pf.maxLife = 0.48 + Math.random() * 0.28;
      pf.startScale = 0.22 * intensity;
      pf.endScale = 0.78 * intensity;
      pf.baseOpacity = Math.min(0.36, 0.24 * intensity);
      pf.drag = 2.8;
      pf.mat.color.setHex(
        this.arena.theme.surfaceType === 'snow'
          ? 0xeef6ff
          : this.arena.theme.surfaceType === 'woodland'
          ? 0xb59572
          : 0xa59b80
      );
      pf.mat.opacity = pf.baseOpacity;
      pf.sprite.position.set(pf.wx, pf.wy, pf.wz);
      pf.sprite.scale.setScalar(pf.startScale);
      pf.sprite.visible = true;
      return;
    }
  }

  private updatePuffs(dt: number): void {
    for (let i = 0; i < this.puffs.length; i++) {
      const pf = this.puffs[i];
      if (!pf.active) continue;
      pf.life += dt;
      if (pf.life >= pf.maxLife) {
        pf.active = false;
        pf.sprite.visible = false;
        continue;
      }
      const t = pf.life / pf.maxLife;
      const damp = Math.exp(-pf.drag * dt);
      pf.vx *= damp;
      pf.vy = pf.vy * damp + 0.28 * dt;
      pf.vz *= damp;
      pf.wx += pf.vx * dt;
      pf.wy += pf.vy * dt;
      pf.wz += pf.vz * dt;
      pf.sprite.position.set(pf.wx, pf.wy, pf.wz);
      const sc = THREE.MathUtils.lerp(pf.startScale, pf.endScale, Math.pow(t, 0.65));
      pf.sprite.scale.setScalar(sc);
      pf.mat.opacity = pf.baseOpacity * (1 - t) * (1 - t * 0.35);
    }
  }

  private spawnDecal3D(
    wx: number,
    wy: number,
    wz: number,
    nx: number,
    ny: number,
    nz: number,
    colorHex: string,
    size: number
  ): void {
    const slot = this.decals[this.decalCursor];
    this.decalCursor = (this.decalCursor + 1) % this.decals.length;

    const isVert = Math.abs(ny) < 0.5;
    slot.active = true;
    slot.createdAt = this.elapsedTime;
    // Permanent throughout match on Akdamar photo arena; smooth fade cycle on other arenas
    slot.maxAge = this.arena.id === 'akdamar_van' ? 600 : this.isCompactDevice ? 22 : 34;
    slot.baseY = wy + ny * 0.018;
    slot.baseScaleX = size;
    slot.baseScaleY = size * (0.95 + Math.random() * 0.26);
    slot.isVertical = isVert;
    slot.dripFactor = isVert ? 0.28 + Math.random() * 0.24 : 0;

    slot.mat.color.set(colorHex);
    slot.mat.emissive.set(colorHex);
    slot.mat.opacity = 0.96;

    slot.mesh.position.set(wx + nx * 0.018, slot.baseY, wz + nz * 0.018);
    _normalVec.set(nx, ny, nz).normalize();
    _lookTarget.copy(slot.mesh.position).add(_normalVec);
    slot.mesh.up.copy(Math.abs(ny) > 0.9 ? _vecA.set(1, 0, 0) : _upVec);
    slot.mesh.lookAt(_lookTarget);
    // Keep vertical bunker decals upright so live downward gravity paint drips run straight down!
    if (isVert) {
      slot.mesh.rotateZ((Math.random() - 0.5) * 0.18);
    } else {
      slot.mesh.rotateZ(Math.random() * Math.PI * 2);
    }
    // Start compact and burst outward on impact
    slot.mesh.scale.set(slot.baseScaleX * 0.58, slot.baseScaleY * 0.58, 1);
    slot.mesh.visible = true;
  }

  private updateDecalsFade(): void {
    for (let i = 0; i < this.decals.length; i++) {
      const d = this.decals[i];
      if (!d.active) continue;
      const age = this.elapsedTime - d.createdAt;
      if (age >= d.maxAge) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }

      // Live splash-spread expansion (0..0.11s) + vertical gravity paint dripping down bunkers (0.1..3.2s)
      const spreadT = Math.min(1, age / 0.11);
      const spreadEase = 0.58 + 0.42 * (1 - (1 - spreadT) * (1 - spreadT));
      if (d.isVertical && age < 3.4) {
        const dripT = Math.min(1, Math.max(0, (age - 0.08) / 2.8));
        const dripEase = 1 - Math.pow(1 - dripT, 2);
        const curScaleY = d.baseScaleY * spreadEase * (1 + d.dripFactor * dripEase);
        const stretchDelta = curScaleY - d.baseScaleY * spreadEase;
        d.mesh.scale.set(d.baseScaleX * spreadEase, curScaleY, 1);
        // Anchor top edge so paint visibly runs downward under gravity!
        d.mesh.position.y = d.baseY - stretchDelta * 0.42;
      } else if (age < 0.2) {
        d.mesh.scale.set(d.baseScaleX * spreadEase, d.baseScaleY * spreadEase, 1);
      }

      if (age > d.maxAge - 5) {
        d.mat.opacity = 0.94 * ((d.maxAge - age) / 5);
      }
    }
  }

  private playSpatialImpact(
    kind: 'bunker' | 'crate' | 'barrel' | 'concrete' | 'rock' | 'log' | 'wall',
    wx: number,
    wy: number,
    wz: number
  ): void {
    if (this.gameState !== 'PLAYING') return;
    const human = this.players.find((p) => p.isHuman);
    if (!human) return;
    const dist = Math.hypot(toWorldX(human.x) - wx, toWorldZ(human.y) - wz);
    if (dist < 38) {
      paintballAudio.playSplat(kind, dist < 14, [wx, wy, wz]);
    }
  }

  private playSpatialRicochet(wx: number, wy: number, wz: number): void {
    if (this.gameState !== 'PLAYING') return;
    const human = this.players.find((p) => p.isHuman);
    if (!human) return;
    const dist = Math.hypot(toWorldX(human.x) - wx, toWorldZ(human.y) - wz);
    if (dist < 40) {
      paintballAudio.playRicochet(dist < 15, [wx, wy, wz]);
    }
  }

  private update3DCharacterModels(dt: number): void {
    const wrapAngle = (a: number): number => {
      let r = a;
      while (r > Math.PI) r -= Math.PI * 2;
      while (r < -Math.PI) r += Math.PI * 2;
      return r;
    };

    for (const p of this.players) {
      const rig = this.characterRigs.get(p.id);
      if (!rig) continue;

      if (!p.alive) {
        rig.root.visible = false;
        continue;
      }

      const loco = this.getLocoState(p);
      const actualSpeed = Math.hypot(loco.actualVx, loco.actualVy);
      const worldSpeed = actualSpeed * WORLD_SCALE;
      const rawStride = actualSpeed > 8 ? THREE.MathUtils.clamp(worldSpeed / 4.4, 0.18, 1.15) : 0;
      loco.strideBlend = THREE.MathUtils.damp(loco.strideBlend, rawStride, 11, dt);
      const stride = Math.min(1, loco.strideBlend);
      const speedNorm = THREE.MathUtils.clamp(worldSpeed / 4.6, 0, 1.25);

      const targetSprint =
        !p.crouching && (loco.urgentSprint || worldSpeed > 4.6) && stride > 0.55 ? 1 : 0;
      loco.sprintBlend = THREE.MathUtils.damp(loco.sprintBlend, targetSprint, 9, dt);
      const sprintB = loco.sprintBlend;

      // Smooth crouch blend + gentle downward spring compression when dropping into cover
      const prevCrouch = loco.crouchBlend;
      loco.crouchBlend = THREE.MathUtils.damp(loco.crouchBlend, p.crouching ? 1 : 0, 11, dt);
      const crouch = loco.crouchBlend;
      if (p.crouching && prevCrouch < 0.25 && loco.crouchBlend >= 0.25) {
        loco.springVel -= 0.52;
      } else if (!p.crouching && prevCrouch > 0.75 && loco.crouchBlend <= 0.75) {
        loco.springVel += 0.34; // Athletic upward pop-up impulse when rising from cover!
      }

      // First-Person Full-Body Immersion without ANY camera near-plane clipping (standing, crouching, sliding & leaning!)
      const isFpHuman = p.isHuman && this.gameState === 'PLAYING';
      rig.root.visible = true;
      rig.headGroup.visible = !isFpHuman;
      rig.leftShoulder.visible = !isFpHuman;
      rig.rightShoulder.visible = !isFpHuman;
      rig.weaponPivot.visible = !isFpHuman;
      // Hide upper torso/vest/antenna whenever crouched, sliding, or looking straight ahead in FP so it NEVER clips the lens;
      // reveal camo plate-carrier & legs seamlessly when standing & looking down, and always show camo thighs/knee pads/boots below!
      const showFpUpperBody =
        !isFpHuman || (!p.crouching && crouch < 0.08 && p.slideTimer <= 0 && this.pitch < -0.26);
      rig.upperBody.visible = showFpUpperBody;

      let rootWx = toWorldX(p.x);
      let rootWz = toWorldZ(p.y);
      let rootWy = this.getPlayerGroundY(p);
      if (isFpHuman) {
        const camFwdX = -Math.sin(this.yaw);
        const camFwdZ = -Math.cos(this.yaw);
        const camRightX = Math.cos(this.yaw);
        const camRightZ = -Math.sin(this.yaw);
        const leanMeters = this.getSafeLeanWorldOffset(p);
        // Keep lower-body & torso cleanly behind eye plane (extra setback when crouched/sliding!) and synced with Q/E lean
        const backOffset = 0.28 + crouch * 0.2 + (p.slideTimer > 0 ? 0.18 : 0);
        rootWx = rootWx + camRightX * leanMeters - camFwdX * backOffset;
        rootWz = rootWz + camRightZ * leanMeters - camFwdZ * backOffset;
        rootWy += this.playerJumpY;
      } else {
        // High-response exponential smoothing eliminates micro-stutter on bot visual positions while walking back and forth
        if (!loco.visInit || Math.hypot(rootWx - loco.visWx, rootWz - loco.visWz) > 2.2) {
          loco.visWx = rootWx;
          loco.visWz = rootWz;
          loco.visInit = true;
        } else {
          const posAlpha = 1 - Math.exp(-28 * dt);
          loco.visWx += (rootWx - loco.visWx) * posAlpha;
          loco.visWz += (rootWz - loco.visWz) * posAlpha;
        }
        rootWx = loco.visWx;
        rootWz = loco.visWz;
        rootWy += this.botDropY.get(p.id) ?? 0;
      }
      rig.root.position.set(rootWx, rootWy, rootWz);

      // Compute lateral strafe velocity relative to aim angle for athletic torso banking
      const aimRightX = -Math.sin(p.aimAngle);
      const aimRightY = Math.cos(p.aimAngle);
      const latSpeed2D = loco.actualVx * aimRightX + loco.actualVy * aimRightY;
      const targetStrafeBank = THREE.MathUtils.clamp((latSpeed2D * WORLD_SCALE) / 4.5, -1, 1);
      loco.strafeBank = THREE.MathUtils.damp(loco.strafeBank, targetStrafeBank, 9, dt);

      // Grounded Human Orientation: feet ALWAYS align cleanly with exact velocity vector -> ZERO skateboard sliding!
      const aimYaw = Math.atan2(-Math.cos(p.aimAngle), -Math.sin(p.aimAngle));
      const isJoggingBetweenCover =
        !p.isHuman &&
        (loco.urgentSprint || (actualSpeed > 66 && p.aiState !== 'peek' && p.muzzleFlashTimer <= 0));

      // Shoulder-Braced Aiming Blend: when engaging/aiming, brace rifle snugly into right shoulder with cheek-weld!
      const wantsAimBrace =
        !isJoggingBetweenCover &&
        p.reloadTimer <= 0 &&
        (p.muzzleFlashTimer > 0 || p.aiState === 'peek' || (p.aiState === 'cover' && !p.crouching) || stride < 0.35);
      loco.aimBraceBlend = THREE.MathUtils.damp(loco.aimBraceBlend, wantsAimBrace ? 1 : 0, 10, dt);
      const aimBrace = loco.aimBraceBlend;

      let targetLegsAngle = p.aimAngle;
      if (actualSpeed > 18) {
        const moveAngle = Math.atan2(loco.actualVy, loco.actualVx);
        // Release planted foot locks cleanly on sharp direction reversals so back-and-forth movement never snags legs
        if (Math.abs(wrapAngle(moveAngle - loco.prevMoveAngle)) > 1.15) {
          loco.leftPlanted = false;
          loco.rightPlanted = false;
        }
        loco.prevMoveAngle = moveAngle;
        const relMove = wrapAngle(moveAngle - p.aimAngle);
        if (loco.backpedaling && Math.abs(relMove) > Math.PI * 0.65) {
          targetLegsAngle = wrapAngle(moveAngle + Math.PI);
        } else {
          targetLegsAngle = moveAngle;
        }
      }
      const targetLegsYaw = Math.atan2(-Math.cos(targetLegsAngle), -Math.sin(targetLegsAngle));
      const yawDiff = wrapAngle(targetLegsYaw - loco.legsYaw);
      loco.legsYaw = wrapAngle(loco.legsYaw + yawDiff * (1 - Math.exp(-13 * dt)));
      rig.root.rotation.y = isFpHuman ? this.yaw : loco.legsYaw;

      const phase = p.walkPhase;
      const stepIdx = Math.floor(phase / Math.PI);

      // 1. CRITICALLY DAMPED GROUND-IMPACT KNEE ABSORPTION (smooth grounded stride, ZERO pogo hopping!)
      if (stride > 0.14 && stepIdx !== loco.lastStepIdx) {
        loco.lastStepIdx = stepIdx;
        loco.springVel -= 0.12 + 0.16 * speedNorm + 0.1 * sprintB;
        if (!p.isHuman && this.arena.theme.surfaceType !== 'concrete' && speedNorm > 0.45) {
          this.spawnBootDustPuff(
            rootWx + (Math.random() - 0.5) * 0.28,
            rootWz + (Math.random() - 0.5) * 0.28,
            0.65 + sprintB * 0.45
          );
        }
      } else if (stride <= 0.14) {
        loco.lastStepIdx = stepIdx;
      }
      const springAccel = -120 * loco.springY - 22.0 * loco.springVel;
      loco.springVel += springAccel * dt;
      loco.springY = THREE.MathUtils.clamp(loco.springY + loco.springVel * dt, -0.036, 0.012);

      // 2. SPEED-SYNCHRONIZED PELVIS & SHOULDER COUNTER-ROTATION + NATURAL IDLE BREATHING
      const rightLead = Math.cos(phase);
      const weightPhase = Math.sin(phase);
      const standFactor = 1 - crouch * 0.68;
      const idleFactor = 1 - Math.min(1, stride * 1.4);
      const breathWave = Math.sin(this.elapsedTime * (2.15 + (1 - idleFactor) * 1.2) + p.spawnY * 0.07);
      const breath = breathWave * (0.012 + idleFactor * 0.008);
      const swayAmp = (0.35 + 0.65 * speedNorm) * stride * standFactor;

      const hipYaw = rightLead * (0.16 + 0.07 * sprintB) * swayAmp;
      const hipRoll = weightPhase * (0.064 + 0.026 * sprintB) * swayAmp;
      const pelvisX = weightPhase * (0.026 + 0.01 * sprintB) * swayAmp;
      const gaitVaultY = -Math.cos(phase * 2) * (0.008 + 0.006 * sprintB) * swayAmp;
      const standPelvisY = 0.872 - 0.022 * speedNorm - 0.018 * sprintB;
      const pelvisY =
        THREE.MathUtils.lerp(standPelvisY, 0.612, crouch) +
        loco.springY +
        gaitVaultY +
        breath * 0.55;

      rig.pelvisGroup.position.set(pelvisX, pelvisY, crouch * 0.042);
      rig.pelvisGroup.rotation.set(crouch * -0.08 - sprintB * 0.06, hipYaw, hipRoll);

      // Visible rhythmic ribcage expansion & shoulder rise when breathing at rest or crouched behind cover
      const chestExpand = (breathWave * 0.5 + 0.5) * (0.014 + idleFactor * 0.018);
      if (isFpHuman) {
        // Keep FP chest plate-carrier slightly lower vertically so it stays cleanly below chin & camera near-plane
        rig.upperBody.scale.set(1 + chestExpand * 0.6, 0.72, 1 + chestExpand * 0.8);
      } else {
        rig.upperBody.scale.set(1 + chestExpand * 0.85, 1 + chestExpand * 0.65, 1 + chestExpand * 1.35);
      }

      // Upper torso / shoulders counter-rotate & counter-tilt OPPOSITE to the pelvis, plus athletic strafe bank!
      const rawAimTwist = wrapAngle(aimYaw - loco.legsYaw);
      const upperAimTwist = isJoggingBetweenCover
        ? THREE.MathUtils.clamp(rawAimTwist * 0.2, -0.28, 0.28)
        : THREE.MathUtils.clamp(rawAimTwist, -1.04, 1.04);
      const headAimRemainder = isJoggingBetweenCover
        ? 0
        : THREE.MathUtils.clamp(rawAimTwist - upperAimTwist, -0.45, 0.45);
      // Smooth Q/E-style sideways cover lean on bots when peeking around wooden bunkers!
      loco.aiLean = THREE.MathUtils.damp(loco.aiLean, isFpHuman ? 0 : loco.aiLeanTarget, 9, dt);
      const botLean = loco.aiLean;
      const shoulderCounterYaw = -hipYaw * (2.15 + 0.25 * sprintB);
      const shoulderCounterRoll =
        -hipRoll * 1.95 - loco.strafeBank * 0.085 * standFactor - botLean * 0.34;

      rig.upperBody.position.set(isFpHuman ? 0 : botLean * 0.14, breath * 0.45 - Math.abs(botLean) * 0.035, 0);
      rig.upperBody.rotation.x = isFpHuman
        ? 0.08
        : THREE.MathUtils.damp(
            rig.upperBody.rotation.x,
            THREE.MathUtils.lerp(
              -(0.08 + 0.1 * speedNorm + 0.13 * sprintB) * stride - aimBrace * 0.055,
              -0.26,
              crouch
            ) +
              loco.springY * 0.78 -
              breathWave * 0.016 * idleFactor,
            12,
            dt
          );
      rig.upperBody.rotation.y = isFpHuman
        ? 0
        : THREE.MathUtils.damp(
            rig.upperBody.rotation.y,
            upperAimTwist + shoulderCounterYaw + (isJoggingBetweenCover ? 0.03 : 0.08 + aimBrace * 0.12),
            14,
            dt
          );
      rig.upperBody.rotation.z = isFpHuman
        ? 0
        : THREE.MathUtils.damp(
            rig.upperBody.rotation.z,
            shoulderCounterRoll,
            14,
            dt
          );

      // Head vestibular stabilization + shoulder-braced rifle cheek-weld tilt when aiming or leaning!
      const scanGlance =
        stride < 0.15 && aimBrace < 0.4 ? Math.sin(this.elapsedTime * 1.1 + p.spawnY * 0.03) * 0.08 : 0;
      rig.headGroup.rotation.y = THREE.MathUtils.damp(
        rig.headGroup.rotation.y,
        (isJoggingBetweenCover ? -0.03 : -0.06 - aimBrace * 0.1) +
          headAimRemainder -
          shoulderCounterYaw * 0.44 +
          scanGlance,
        12,
        dt
      );
      rig.headGroup.rotation.x = THREE.MathUtils.damp(
        rig.headGroup.rotation.x,
        THREE.MathUtils.lerp((0.06 + 0.1 * sprintB) * stride + aimBrace * 0.06, 0.22, crouch) +
          breath * 1.2 -
          loco.springY * 0.5,
        12,
        dt
      );
      rig.headGroup.rotation.z = THREE.MathUtils.damp(
        rig.headGroup.rotation.z,
        -shoulderCounterRoll * 0.45 - aimBrace * 0.14 + botLean * 0.12,
        12,
        dt
      );

      // 3. ANALYTICAL 2-BONE LEG INVERSE KINEMATICS WITH TRUE WORLD-SPACE PLANTED FOOT PINNING (ZERO SLIDING!)
      const hipHalfW = 0.118;
      const cosHY = Math.cos(hipYaw);
      const sinHY = Math.sin(hipYaw);
      const sinHR = Math.sin(hipRoll);

      const leftHipX = pelvisX - hipHalfW * cosHY;
      const leftHipY = pelvisY + 0.01 - hipHalfW * sinHR;
      const leftHipZ = crouch * 0.042 + hipHalfW * sinHY;

      const rightHipX = pelvisX + hipHalfW * cosHY;
      const rightHipY = pelvisY + 0.01 + hipHalfW * sinHR;
      const rightHipZ = crouch * 0.042 - hipHalfW * sinHY;

      const stepSpan = computeAnatomicalStepSpan(worldSpeed, crouch);
      const uRight = phase / (Math.PI * 2);
      const uLeft = uRight + 0.5;
      const activeRootYaw = rig.root.rotation.y;
      const cosRootYaw = Math.cos(activeRootYaw);
      const sinRootYaw = Math.sin(activeRootYaw);
      const pinBlend = THREE.MathUtils.smoothstep(stride, 0.12, 0.28);
      const stanceWiden = Math.abs(loco.strafeBank) * 0.028;

      // Left foot procedural + world-space planted ground lock
      computeProceduralFootTarget(uLeft, stepSpan, stride, sprintB, loco.backpedaling, _ikFootOut);
      const baseLX = THREE.MathUtils.lerp(-0.128 - stanceWiden, -0.148, crouch);
      let walkLX = baseLX;
      let walkLZ = THREE.MathUtils.lerp(-0.08, _ikFootOut.z, stride);
      if (_ikFootOut.inStance && stride > 0.12) {
        if (!loco.leftPlanted) {
          loco.leftPlanted = true;
          loco.leftPlantWx = rootWx + baseLX * cosRootYaw + walkLZ * sinRootYaw;
          loco.leftPlantWz = rootWz - baseLX * sinRootYaw + walkLZ * cosRootYaw;
        }
        const dlx = loco.leftPlantWx - rootWx;
        const dlz = loco.leftPlantWz - rootWz;
        const pinLX = THREE.MathUtils.clamp(
          dlx * cosRootYaw - dlz * sinRootYaw,
          baseLX - 0.16,
          baseLX + 0.16
        );
        const pinLZ = THREE.MathUtils.clamp(
          dlx * sinRootYaw + dlz * cosRootYaw,
          -0.46,
          0.46
        );
        walkLX = THREE.MathUtils.lerp(baseLX, pinLX, pinBlend * 0.85);
        walkLZ = THREE.MathUtils.lerp(walkLZ, pinLZ, pinBlend * 0.85);
      } else {
        loco.leftPlanted = false;
      }
      const walkLY = THREE.MathUtils.lerp(IK_FOOT_SOLE_H, _ikFootOut.y, stride);
      const walkLPitch = _ikFootOut.pitch * stride;
      const crouchStill = crouch * (1 - stride * 0.82);
      const targetLX = THREE.MathUtils.lerp(walkLX, -0.148, crouchStill);
      const targetLY = THREE.MathUtils.lerp(walkLY, IK_FOOT_SOLE_H, crouchStill);
      const targetLZ = THREE.MathUtils.lerp(walkLZ, -0.22, crouchStill);
      const targetLPitch = THREE.MathUtils.lerp(walkLPitch, 0.0, crouchStill);

      solveTwoBoneLegIK(
        rig.leftLeg,
        rig.leftKnee,
        rig.leftFoot,
        leftHipX,
        leftHipY,
        leftHipZ,
        targetLX,
        targetLY,
        targetLZ,
        targetLPitch
      );

      // Right foot procedural + world-space planted ground lock
      computeProceduralFootTarget(uRight, stepSpan, stride, sprintB, loco.backpedaling, _ikFootOut);
      const baseRX = THREE.MathUtils.lerp(0.128 + stanceWiden, 0.148, crouch);
      let walkRX = baseRX;
      let walkRZ = THREE.MathUtils.lerp(0.08, _ikFootOut.z, stride);
      if (_ikFootOut.inStance && stride > 0.12) {
        if (!loco.rightPlanted) {
          loco.rightPlanted = true;
          loco.rightPlantWx = rootWx + baseRX * cosRootYaw + walkRZ * sinRootYaw;
          loco.rightPlantWz = rootWz - baseRX * sinRootYaw + walkRZ * cosRootYaw;
        }
        const drx = loco.rightPlantWx - rootWx;
        const drz = loco.rightPlantWz - rootWz;
        const pinRX = THREE.MathUtils.clamp(
          drx * cosRootYaw - drz * sinRootYaw,
          baseRX - 0.16,
          baseRX + 0.16
        );
        const pinRZ = THREE.MathUtils.clamp(
          drx * sinRootYaw + drz * cosRootYaw,
          -0.46,
          0.46
        );
        walkRX = THREE.MathUtils.lerp(baseRX, pinRX, pinBlend * 0.85);
        walkRZ = THREE.MathUtils.lerp(walkRZ, pinRZ, pinBlend * 0.85);
      } else {
        loco.rightPlanted = false;
      }
      const walkRY = THREE.MathUtils.lerp(IK_FOOT_SOLE_H, _ikFootOut.y, stride);
      const walkRPitch = _ikFootOut.pitch * stride;
      const targetRX = THREE.MathUtils.lerp(walkRX, 0.148, crouchStill);
      const targetRY = THREE.MathUtils.lerp(walkRY, IK_FOOT_SOLE_H + 0.036, crouchStill);
      const targetRZ = THREE.MathUtils.lerp(walkRZ, 0.25, crouchStill);
      const targetRPitch = THREE.MathUtils.lerp(walkRPitch, -0.34, crouchStill);

      solveTwoBoneLegIK(
        rig.rightLeg,
        rig.rightKnee,
        rig.rightFoot,
        rightHipX,
        rightHipY,
        rightHipZ,
        targetRX,
        targetRY,
        targetRZ,
        targetRPitch
      );

      // 4. STRAIGHT SHOULDER-BRACED AIMING POSE & ANALYTICAL 3D 2-BONE ARM INVERSE KINEMATICS
      rig.weaponPivot.position.set(
        aimBrace * 0.018,
        0.515 + aimBrace * 0.018 + breath * 0.7 + loco.springY * 0.24,
        -0.02 + aimBrace * 0.075 + p.recoilOffset * 0.055
      );
      rig.weaponPivot.rotation.x = THREE.MathUtils.damp(
        rig.weaponPivot.rotation.x,
        p.recoilOffset * 0.14,
        14,
        dt
      );
      rig.weaponPivot.rotation.y = THREE.MathUtils.damp(rig.weaponPivot.rotation.y, 0, 14, dt);
      rig.weaponPivot.rotation.z = loco.strafeBank * 0.025;

      // Transform right & left weapon grip points into upperBody local space & solve exact 3D Arm IK!
      _ikWeaponQuat.setFromEuler(rig.weaponPivot.rotation);

      _ikHandTarget
        .copy(rig.weaponGripRight)
        .applyQuaternion(_ikWeaponQuat)
        .add(rig.weaponPivot.position);
      solveTwoBoneArmIK(
        rig.rightShoulder,
        rig.rightElbow,
        _ikHandTarget,
        0.72,
        -0.58 + loco.springY * 0.8,
        0.44
      );

      _ikHandTarget
        .copy(rig.weaponGripLeft)
        .applyQuaternion(_ikWeaponQuat)
        .add(rig.weaponPivot.position);
      solveTwoBoneArmIK(
        rig.leftShoulder,
        rig.leftElbow,
        _ikHandTarget,
        -0.76,
        -0.55 + loco.springY * 0.8,
        0.38
      );

      rig.muzzleFlash.visible = p.muzzleFlashTimer > 0;
      if (rig.muzzleFlash.visible) {
        rig.muzzleFlash.rotation.z += dt * 30;
      }

      // Brief emissive flash on hit
      const flash = p.hitFlashTimer > 0 ? 0.38 : 0;
      for (const m of rig.hitFlashMaterials) {
        m.emissive.setHex(flash > 0 ? 0xffffff : 0x000000);
        m.emissiveIntensity = flash;
      }
    }
  }

  private updateCameraAndWeapon(dt: number): void {
    // 1. Title Screen: Smooth Live 3D Broadcast Camera (on Bursa/Uludağ, framed 1:1 from the exact uploaded photo's ski-piste vantage point!)
    if (this.gameState === 'TITLE_MENU') {
      this.titleOrbitAngle += dt * 0.14;
      if (this.arena.id === 'akdamar_van') {
        // Ground-level hero vista framing the grounded rocky-grass battlefield + unaltered Akdamar Church, Lake Van & Artos Dağı!
        const swayZ = Math.sin(this.titleOrbitAngle * 0.65) * 2.2;
        const swayY = 1.68 + Math.sin(this.titleOrbitAngle * 1.1) * 0.1;
        this.camera.fov = 62;
        this.camera.updateProjectionMatrix();
        this.camera.position.set(-18.5, swayY, swayZ);
        this.camera.lookAt(16, 0.85, swayZ * 0.22);
        if (this.arenaRig?.skyGroup) {
          this.arenaRig.skyGroup.position.copy(this.camera.position);
        }
        if (this.fpWeaponRig) this.fpWeaponRig.root.visible = false;
        return;
      }
      if (this.arena.id === 'bursa_uludag') {
        const swayX = Math.sin(this.titleOrbitAngle * 0.7) * 2.6;
        const swayY = 3.6 + Math.sin(this.titleOrbitAngle * 1.1) * 0.2;
        this.camera.fov = 46;
        this.camera.updateProjectionMatrix();
        this.camera.position.set(swayX, swayY, 14.5);
        this.camera.lookAt(swayX * 0.2, 5.8, -29);
        if (this.fpWeaponRig) this.fpWeaponRig.root.visible = false;
        return;
      }
      const radX = 27;
      const radZ = 21;
      this.camera.fov = 58;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(
        Math.cos(this.titleOrbitAngle) * radX,
        12.5 + Math.sin(this.titleOrbitAngle * 2) * 1.4,
        Math.sin(this.titleOrbitAngle) * radZ
      );
      this.camera.lookAt(0, 1.4, 0);
      if (this.fpWeaponRig) this.fpWeaponRig.root.visible = false;
      return;
    }

    const human = this.players.find((p) => p.isHuman);
    if (!human) return;

    // 2. Eliminated (4s Respawn Cam) or Match Over: Dramatic Tactical Overhead Orbit Cam
    if (!human.alive || this.gameState === 'GAME_OVER') {
      if (this.fpWeaponRig) this.fpWeaponRig.root.visible = false;
      this.titleOrbitAngle += dt * 0.55;
      const hx = toWorldX(human.x);
      const hz = toWorldZ(human.y);
      const hGroundY = this.getPlayerGroundY(human);
      _vecA.set(
        hx + Math.cos(this.titleOrbitAngle) * 5.5,
        hGroundY + 4.4,
        hz + Math.sin(this.titleOrbitAngle) * 5.5
      );
      this.camera.position.lerp(_vecA, 1 - Math.exp(-5 * dt));
      _vecB.set(hx, hGroundY + 0.9, hz);
      this.camera.lookAt(_vecB);
      if (this.arenaRig?.skyGroup) {
        this.arenaRig.skyGroup.position.copy(this.camera.position);
      }
      return;
    }

    // 3. Active First-Person Perspective!
    if (this.fpWeaponRig) this.fpWeaponRig.root.visible = true;

    const targetEye = human.crouching || human.slideTimer > 0 ? EYE_HEIGHT_CROUCH : EYE_HEIGHT_STAND;
    this.currentEyeHeight = THREE.MathUtils.damp(this.currentEyeHeight, targetEye, 14, dt);

    const speed = Math.hypot(human.vx, human.vy);
    const moveRatio = Math.min(1.25, speed / BASE_MOVE_SPEED_2D);
    const grounded = this.playerJumpY <= 0.03;
    if (moveRatio > 0.08 && grounded) {
      this.weaponBobTime +=
        dt * (human.crouching ? 5.2 : this.isSprinting ? 9.2 : 7.0) * Math.min(1, moveRatio);
    }

    const aiming = this.isPlayerAiming() && human.reloadTimer <= 0;
    this.adsBlend = THREE.MathUtils.damp(this.adsBlend, aiming ? 1 : 0, 22, dt);

    // Steady base FOV (no disorienting sprint zoom-pumping; sharp responsive ADS focus zoom!)
    const baseFov = 70;
    const adsFov = WEAPONS[human.weaponId]?.adsFov ?? 52;
    const targetFov = THREE.MathUtils.lerp(baseFov + this.suppression * 1.4, adsFov, this.adsBlend);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    // Spring-damper landing impact physics (elastic knee absorption & recovery!)
    const landSpringAccel = -this.landSpringY * 185 - this.landSpringVel * 17.5;
    this.landSpringVel += landSpringAccel * dt;
    this.landSpringY = THREE.MathUtils.clamp(this.landSpringY + this.landSpringVel * dt, -0.22, 0.09);
    this.landPitchKick = THREE.MathUtils.damp(this.landPitchKick, 0, 12, dt);

    // Silky-smooth, rock-steady FPS walking glide (zero choppy head-bob or horizon wobble!)
    const adsHeadScale = 1 - this.adsBlend * 0.9;
    const isSliding = human.slideTimer > 0;
    const slideFrac = isSliding ? Math.min(1, human.slideTimer / 0.55) : 0;
    const bobWeight = grounded && !isSliding && moveRatio > 0.06 ? Math.min(1, moveRatio) * adsHeadScale : 0;
    const targetBobY =
      bobWeight > 0
        ? Math.sin(human.walkPhase * 2 - Math.PI * 0.5) *
          (this.isSprinting ? 0.0075 : human.crouching ? 0.0025 : 0.0045) *
          bobWeight
        : isSliding
          ? -0.055 * slideFrac
          : 0;
    this.headBobX = THREE.MathUtils.damp(this.headBobX, 0, 14, dt);
    this.headBobY = THREE.MathUtils.damp(this.headBobY, targetBobY, 14, dt);
    this.headBobRoll = THREE.MathUtils.damp(this.headBobRoll, 0, 14, dt);

    // Measure angular camera rotation velocity for crisp, minimal weapon translation inertia
    const dYaw = this.yaw - this.prevCameraYaw;
    const dPitch = this.pitch - this.prevCameraPitch;
    this.prevCameraYaw = this.yaw;
    this.prevCameraPitch = this.pitch;
    const invDt = dt > 1e-4 ? 1 / dt : 60;
    const yawRate = THREE.MathUtils.clamp(dYaw * invDt, -9, 9);
    const pitchRate = THREE.MathUtils.clamp(dPitch * invDt, -7, 7);

    // Subtle translation-only weapon inertia so the barrel stays dead-straight at all times
    const inertiaScale = (1 - this.adsBlend * 0.85) * (1 - this.enemyTargetLock * 0.55);
    this.weaponLagX = THREE.MathUtils.damp(
      this.weaponLagX,
      THREE.MathUtils.clamp(-yawRate * 0.002, -0.01, 0.01) * inertiaScale,
      18,
      dt
    );
    this.weaponLagY = THREE.MathUtils.damp(
      this.weaponLagY,
      THREE.MathUtils.clamp(-pitchRate * 0.0018, -0.008, 0.008) * inertiaScale,
      18,
      dt
    );
    this.weaponLagRoll = THREE.MathUtils.damp(this.weaponLagRoll, 0, 18, dt);

    // Compute dynamic crosshair spread (0..1) reacting to movement, sprint, jump, crouch, ADS, target lock & firing recoil
    const moveSpread = Math.min(0.45, moveRatio * 0.28);
    const sprintSpread = this.isSprinting ? 0.28 : 0;
    const airSpread = !grounded ? 0.34 : 0;
    const crouchReduction = human.crouching ? -0.1 : 0;
    const lockTighten = this.enemyTargetLock * -0.12;
    const rawSpread = THREE.MathUtils.clamp(
      0.16 + moveSpread + sprintSpread + airSpread + this.firingSpreadBloom * 0.45 + crouchReduction + lockTighten,
      0.04,
      1.0
    );
    const targetSpread = THREE.MathUtils.lerp(rawSpread, 0.035, this.adsBlend);
    this.crosshairSpread = THREE.MathUtils.damp(this.crosshairSpread, targetSpread, 18, dt);

    this.fireShake = THREE.MathUtils.damp(this.fireShake, 0, 28, dt);
    const totalShake = this.shakeIntensity + this.fireShake;
    const shakeX = totalShake > 0.0005 ? (Math.random() - 0.5) * totalShake * 0.52 : 0;
    const shakeY = totalShake > 0.0005 ? (Math.random() - 0.5) * totalShake * 0.52 : 0;
    const shakeRoll = totalShake > 0.0005 ? (Math.random() - 0.5) * totalShake * 0.38 : 0;

    // Apply Q/E Cover Lean lateral camera shift (clamped against bunkers), slide bank & landing spring
    const leanMeters = this.getSafeLeanWorldOffset(human);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    const strafeDot = (human.vx * rightX + human.vy * (-Math.sin(this.yaw))) / BASE_MOVE_SPEED_2D;
    const strafeBank = THREE.MathUtils.clamp(-strafeDot * 0.004, -0.006, 0.006) * adsHeadScale;
    const slideRoll = isSliding ? -0.095 * Math.sin(slideFrac * Math.PI) : 0;
    const slidePitch = isSliding ? 0.032 * Math.sin(slideFrac * Math.PI) : 0;
    const rollTilt = slideRoll - this.leanAmount * 0.125 + strafeBank + shakeRoll;

    const humanGroundY = this.getPlayerGroundY(human);
    this.camera.position.set(
      toWorldX(human.x) + rightX * leanMeters + shakeX,
      humanGroundY + this.currentEyeHeight + this.playerJumpY + this.landSpringY + this.headBobY + shakeY,
      toWorldZ(human.y) + rightZ * leanMeters
    );
    this.camera.rotation.set(
      this.pitch - this.landPitchKick + slidePitch + this.fireShake * 0.35,
      this.yaw,
      rollTilt,
      'YXZ'
    );

    // Keep 360° sky sphere centered on camera so horizon & sky stay infinitely crisp with zero parallax distortion
    if (this.arenaRig?.skyGroup) {
      this.arenaRig.skyGroup.position.copy(this.camera.position);
    }

    // Sync Web Audio 3D Spatial AudioListener with exact camera world position & forward/up vectors!
    this.camera.getWorldDirection(_vecA);
    paintballAudio.updateListener(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      _vecA.x,
      _vecA.y,
      _vecA.z,
      0,
      1,
      0
    );

    // Animate Heavy First-Person Tactical Rifle, Reciprocating Bolt, Curved Magazine & Gloved Hands
    if (this.fpWeaponRig) {
      this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 15.5, dt);
      this.recoilRoll = THREE.MathUtils.damp(this.recoilRoll, 0, 18.0, dt);
      this.swayX = THREE.MathUtils.damp(this.swayX, 0, 8.5, dt);
      this.swayY = THREE.MathUtils.damp(this.swayY, 0, 8.5, dt);

      // Clean straight shoulder-tucked hip-fire framing; right-click ADS centers the optic at eye level (-0.082)
      const baseX = THREE.MathUtils.lerp(0.168, 0.0, this.adsBlend);
      const baseY = THREE.MathUtils.lerp(-0.148, -0.082, this.adsBlend);
      const baseZ = THREE.MathUtils.lerp(-0.34, -0.235, this.adsBlend);

      // Ultra-subtle straight rifle translation micro-glide while walking (zero sideways cant or roll wobble)
      const wBobScale = grounded && !isSliding && moveRatio > 0.06 ? Math.min(1, moveRatio) * (1 - this.adsBlend * 0.88) : 0;
      const wBobX = Math.cos(human.walkPhase) * (this.isSprinting ? 0.0032 : 0.0018) * wBobScale;
      const wBobY =
        Math.sin(human.walkPhase * 2 - Math.PI * 0.5) *
        (this.isSprinting ? 0.0038 : 0.0022) *
        wBobScale;

      // Subtle breathing stabilization (keeps barrel dead-level and straight forward)
      const breathFreq = 1.85 + this.adrenaline * 1.6;
      const breathScale = 1 - this.adsBlend * 0.78;
      const idleBreathY = Math.sin(this.elapsedTime * breathFreq) * 0.0016 * breathScale;
      const idleBreathX = Math.cos(this.elapsedTime * breathFreq * 0.5) * 0.0008 * breathScale;

      // 5-Phase Tactical Magazine Swap + Charging Handle Bolt-Rack Reload Animation!
      let reloadDrop = 0;
      let reloadRoll = 0;
      let reloadPitch = 0;
      let leftHandX = 0;
      let leftHandY = 0;
      let leftHandZ = 0;
      let leftHandRx = 0;
      let leftHandRy = 0;
      let leftHandRz = 0;
      let magOffsetY = 0;
      let magOffsetZ = 0;
      let magTiltX = 0;
      let reloadBoltPull = 0;

      if (human.reloadTimer > 0) {
        const prog = THREE.MathUtils.clamp(
          1 - human.reloadTimer / Math.max(0.01, human.reloadDuration),
          0,
          1
        );
        const tiltArc = Math.sin(prog * Math.PI);
        reloadDrop = -0.068 * tiltArc;
        reloadRoll = 0.34 * tiltArc;
        reloadPitch = 0.14 * tiltArc;

        if (prog < 0.18) {
          // Phase 1: Left hand leaves M-LOK foregrip and reaches back to grasp curved magazine base
          const t = prog / 0.18;
          const s = t * t * (3 - 2 * t);
          leftHandX = 0.022 * s;
          leftHandY = -0.105 * s;
          leftHandZ = 0.145 * s;
          leftHandRx = -0.28 * s;
          leftHandRz = 0.25 * s;
        } else if (prog < 0.42) {
          // Phase 2: Pull spent 30-round magazine downward cleanly out of flared magwell
          const t = (prog - 0.18) / 0.24;
          const s = t * t * (3 - 2 * t);
          leftHandX = THREE.MathUtils.lerp(0.022, -0.025, s);
          leftHandY = THREE.MathUtils.lerp(-0.105, -0.34, s);
          leftHandZ = THREE.MathUtils.lerp(0.145, 0.18, s);
          leftHandRx = THREE.MathUtils.lerp(-0.28, -0.52, s);
          leftHandRz = 0.25;
          magOffsetY = -0.25 * s;
          magOffsetZ = 0.03 * s;
          magTiltX = -0.22 * s;
        } else if (prog < 0.66) {
          // Phase 3: Bring fresh loaded magazine upward and seat crisply into magwell with tactical bump
          const t = (prog - 0.42) / 0.24;
          const s = t * t * (3 - 2 * t);
          const seatBump = t > 0.78 ? Math.sin(((t - 0.78) / 0.22) * Math.PI) : 0;
          leftHandX = THREE.MathUtils.lerp(-0.025, 0.022, s);
          leftHandY = THREE.MathUtils.lerp(-0.34, -0.105, s) + seatBump * 0.014;
          leftHandZ = THREE.MathUtils.lerp(0.18, 0.145, s);
          leftHandRx = THREE.MathUtils.lerp(-0.52, -0.28, s);
          leftHandRz = 0.25;
          magOffsetY = -0.25 * (1 - s);
          magOffsetZ = 0.03 * (1 - s);
          magTiltX = -0.22 * (1 - s);
          reloadDrop += seatBump * 0.018;
          reloadPitch += seatBump * 0.055;
        } else if (prog < 0.85) {
          // Phase 4: Left hand sweeps up to rear charging handle and racks steel bolt into battery!
          const t = (prog - 0.66) / 0.19;
          const rackCurve = Math.sin(t * Math.PI);
          const pullSnap = t < 0.55 ? t / 0.55 : Math.max(0, 1 - (t - 0.55) / 0.2);
          reloadBoltPull = 0.052 * pullSnap;
          leftHandX = THREE.MathUtils.lerp(0.022, -0.012, Math.min(1, t * 2.2));
          leftHandY = THREE.MathUtils.lerp(-0.105, 0.072, Math.min(1, t * 2.2));
          leftHandZ = THREE.MathUtils.lerp(0.145, 0.305, Math.min(1, t * 2.2)) + reloadBoltPull;
          leftHandRx = THREE.MathUtils.lerp(-0.28, 0.18, rackCurve);
          leftHandRz = THREE.MathUtils.lerp(0.25, -0.15, rackCurve);
          reloadPitch -= reloadBoltPull * 0.65;
        } else {
          // Phase 5: Left tactical gloved hand snaps cleanly back forward onto M-LOK angled foregrip
          const t = (prog - 0.85) / 0.15;
          const s = t * t * (3 - 2 * t);
          leftHandX = -0.012 * (1 - s);
          leftHandY = 0.072 * (1 - s);
          leftHandZ = 0.305 * (1 - s);
          leftHandRx = 0;
          leftHandRz = 0;
        }
      }

      // 3D Left Gloved Hand Lifting Off M-LOK Foregrip Up Toward Helmet Visor During Paint Wipe!
      const wipeArc = this.visorWipeProgress > 0 ? Math.sin(this.visorWipeProgress * Math.PI) : 0;
      if (this.visorWipeProgress > 0 && human.reloadTimer <= 0) {
        const wEase = this.visorWipeProgress * this.visorWipeProgress * (3 - 2 * this.visorWipeProgress);
        leftHandX = -0.22 * wipeArc + wEase * 0.22 * wipeArc;
        leftHandY = 0.24 * wipeArc;
        leftHandZ = 0.28 * wipeArc;
        leftHandRx = 0.62 * wipeArc;
        leftHandRy = -0.35 * wipeArc;
        leftHandRz = 0.42 * wipeArc;
      }

      this.fpWeaponRig.leftArmGroup.position.set(leftHandX, leftHandY, leftHandZ);
      this.fpWeaponRig.leftArmGroup.rotation.set(leftHandRx, leftHandRy, leftHandRz);

      // Animate curved 30-round magazine seat/drop & reciprocating brushed-steel bolt carrier + charging handle!
      this.fpWeaponRig.magGroup.position.set(0, -0.062 + magOffsetY, -0.082 + magOffsetZ);
      this.fpWeaponRig.magGroup.rotation.x = magTiltX;

      const boltBlowback = Math.max(this.recoilKick * 0.056, reloadBoltPull);
      this.fpWeaponRig.boltCarrier.position.z = -0.034 + boltBlowback;
      this.fpWeaponRig.chargingHandle.position.z = 0.106 + reloadBoltPull;

      const slideWeaponRoll = isSliding ? -0.14 * Math.sin(slideFrac * Math.PI) : 0;
      const landMarkerDrop = this.landSpringY * 0.25;
      const wipeDropY = -0.046 * wipeArc;
      const wipeRoll = -0.15 * wipeArc;

      this.fpWeaponRig.root.position.set(
        baseX +
          wBobX +
          idleBreathX +
          this.weaponLagX +
          this.swayX * 0.25 * (1 - this.adsBlend * 0.75) +
          wipeArc * 0.032,
        baseY +
          wBobY +
          idleBreathY +
          landMarkerDrop +
          wipeDropY +
          this.weaponLagY +
          this.swayY * 0.25 * (1 - this.adsBlend * 0.75) +
          reloadDrop,
        baseZ + this.recoilKick * 0.058
      );
      // Hold weapon strictly straight and level forward (zero hip-fire yaw tilt, zero sprint twist, zero crouch cant!)
      this.fpWeaponRig.root.rotation.set(
        this.recoilKick * 0.065 + reloadPitch - this.landPitchKick * 0.22,
        0,
        reloadRoll + wipeRoll + slideWeaponRoll - this.leanAmount * 0.04
      );

      // Explosive animated compressed-air + paint mist muzzle blast flash
      const flashOn = human.muzzleFlashTimer > 0;
      this.fpWeaponRig.muzzleFlash.visible = flashOn;
      if (flashOn) {
        const flashFrac = THREE.MathUtils.clamp(human.muzzleFlashTimer / 0.075, 0, 1);
        const flashScale = 0.55 + flashFrac * 0.85;
        this.fpWeaponRig.muzzleFlash.rotation.z = this.muzzleFlashSpin;
        this.fpWeaponRig.muzzleFlash.scale.set(flashScale, flashScale, 0.75 + flashFrac * 0.65);
      }
      if (this.fpWeaponRig.muzzleFlash2) {
        this.fpWeaponRig.muzzleFlash2.visible = flashOn;
        if (flashOn) {
          const flashFrac = THREE.MathUtils.clamp(human.muzzleFlashTimer / 0.075, 0, 1);
          const flashScale = 0.55 + flashFrac * 0.85;
          this.fpWeaponRig.muzzleFlash2.rotation.z = -this.muzzleFlashSpin;
          this.fpWeaponRig.muzzleFlash2.scale.set(flashScale, flashScale, 0.75 + flashFrac * 0.65);
        }
      }

      // Show remaining rounds visibly inside the smoked translucent magazine witness window
      const ammoFrac =
        human.reloadTimer > 0
          ? human.reloadTimer / Math.max(0.01, human.reloadDuration) < 0.58
            ? 1
            : human.ammo / Math.max(1, human.maxAmmo)
          : human.ammo / Math.max(1, human.maxAmmo);
      const visibleBalls = Math.ceil(ammoFrac * this.fpWeaponRig.hopperBalls.length);
      for (let i = 0; i < this.fpWeaponRig.hopperBalls.length; i++) {
        this.fpWeaponRig.hopperBalls[i].visible = i < visibleBalls;
      }

      // Brighten glowing holographic / sniper reticle when Aiming Down Sights
      this.fpWeaponRig.opticDot.scale.setScalar(THREE.MathUtils.lerp(0.82, 1.15, this.adsBlend));
    }
  }

  private emitHud(force: boolean): void {
    if (!force && this.destroyed) return;
    const human = this.players.find((p) => p.isHuman);
    const blueTeam = this.players.filter((p) => p.team === 'blue');
    const redTeam = this.players.filter((p) => p.team === 'red');

    const reloadProg =
      human && human.reloadTimer > 0
        ? Math.min(1, 1 - human.reloadTimer / Math.max(0.01, human.reloadDuration))
        : 0;

    const slideReady = human ? Math.max(0, 1 - human.slideCooldown / 1.9) : 1;
    const clockSec = Math.ceil(this.matchClockSec);
    const spreadQ = Math.round(this.crosshairSpread * 25) / 25;
    const fogQ = Math.round(this.maskFog * 20) / 20;
    const supQ = Math.round(this.suppression * 20) / 20;
    const adrQ = Math.round(this.adrenaline * 20) / 20;
    const dmgQ = Math.round(this.damageFlash * 20) / 20;
    const leanQ = Math.round(this.leanAmount * 10) / 10;
    const wipeQ = Math.round(this.visorWipeProgress * 50) / 50;
    const reloadQ = Math.round(reloadProg * 25) / 25;
    const slideQ = Math.round(slideReady * 10) / 10;

    const onlineHumanCount = this.players.filter((p) => p.isHuman || p.isRemoteHuman).length;
    const onlineBotCount = Math.max(0, this.players.length - onlineHumanCount);
    const activeWeaponId = this.getActiveHumanWeaponId();
    const tournamentRoundLabel =
      this.gameMode === 'tournament' && this.tournamentTier
        ? `${TOURNAMENT_CUPS[this.tournamentTier].name} · ${TOURNAMENT_ROUND_LABELS[this.tournamentRoundIndex] ?? ''}`
        : null;

    // Skip redundant React HUD/SVG re-renders during steady walking when nothing visible changed
    if (!force && this.visorDrips.length === 0 && this.gameState === 'PLAYING') {
      const hudKey = `${this.gameState}|${this.arena.id}|${this.gameMode}|${this.botDifficulty}|${activeWeaponId}|${onlineHumanCount}|${this.backfillNotice ?? ''}|${this.blueScore}|${this.redScore}|${clockSec}|${human?.alive}|${human?.hp}|${human?.ammo}|${Math.round(this.playerHpaPsi)}|${reloadQ}|${slideQ}|${fogQ}|${supQ}|${adrQ}|${spreadQ}|${dmgQ}|${leanQ}|${wipeQ}|${this.isSprinting}|${this.isPlayerAiming()}|${human?.crouching}|${this.enemyOnCrosshair}|${this.hitMarkerTimer > 0}|${this.sessionGoldEarned}|${this.killFeed.length}|${this.bannerText ?? ''}|${blueTeam.map((p) => (p.alive ? '1' : '0')).join('')}|${redTeam.map((p) => (p.alive ? '1' : '0')).join('')}`;
      if (hudKey === this.lastHudKey) {
        return;
      }
      this.lastHudKey = hudKey;
    } else {
      this.lastHudKey = '';
    }

    this.onHudUpdate({
      gameState: this.gameState,
      arenaId: this.arena.id,
      gameMode: this.gameMode,
      botDifficulty: this.botDifficulty,
      activeWeaponId,
      playerTeam: this.playerTeam,
      onlineHumanCount,
      onlineBotCount,
      tournamentRoundLabel,
      backfillNotice: this.backfillNotice,
      blueScore: this.blueScore,
      redScore: this.redScore,
      targetScore: this.getEffectiveTargetScore(),
      matchClockSec: clockSec,
      blueAlive: blueTeam.map((p) => p.alive),
      redAlive: redTeam.map((p) => p.alive),
      playerAlive: human ? human.alive : true,
      playerRespawnSec: human && !human.alive ? Math.max(1, Math.ceil(human.respawnTimer)) : 0,
      playerHp: human ? human.hp : 3,
      playerMaxHp: human ? human.maxHp : 3,
      playerAmmo: human ? human.ammo : BASE_HOPPER_SIZE,
      playerMaxAmmo: human ? human.maxAmmo : BASE_HOPPER_SIZE,
      playerHpaPsi: Math.round(this.playerHpaPsi),
      playerMaxHpaPsi: this.playerMaxHpaPsi,
      playerReloadProgress: reloadProg,
      playerSlideReady: slideReady,
      playerStainLevel: human ? Math.max(0, human.maxHp - human.hp) : 0,
      maskFog: fogQ,
      breathPulse: Math.round(this.breathPulse * 20) / 20,
      suppression: supQ,
      adrenaline: adrQ,
      crosshairSpread: spreadQ,
      visorDrips: this.visorDrips.map((d) => ({ ...d })),
      visorWipeProgress: this.visorWipeProgress,
      visorWipeDir: this.visorWipeDir,
      isSprinting: this.isSprinting,
      leanDir: leanQ,
      isAiming: this.isPlayerAiming(),
      isCrouching: human ? human.crouching : false,
      enemyOnCrosshair: this.enemyOnCrosshair,
      hitMarkerActive: this.hitMarkerTimer > 0,
      hitMarkerElim: this.hitMarkerElim,
      damageFlash: dmgQ,
      speedBoostSec: human ? Math.ceil(human.speedBoostTimer) : 0,
      rapidFireSec: human ? Math.ceil(human.rapidFireTimer) : 0,
      sessionGoldEarned: this.sessionGoldEarned,
      playerEliminations: this.playerEliminations,
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      killFeed: [...this.killFeed],
      matchSummary: this.matchSummary,
      boatIntroProgress: this.boatIntroProgress,
      boatIntroTitle: this.boatIntroTitle,
      boatIntroSubtitle: this.boatIntroSubtitle,
    });
  }
}
