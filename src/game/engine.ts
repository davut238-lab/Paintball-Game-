import { SparkRenderer } from '@sparkjsdev/spark';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  AKDAMAR_PHOTO_SKYBOX_URL,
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
  GlbArenaLoadResult,
  GlbSpatialCollider,
  loadGlbArenaFromBytes,
} from './glbArenaCollider';
import {
  SpzArenaLoadResult,
  createSpzArenaVisual,
  mergeLocalSpzFiles,
} from './spzArenaLoader';
import {
  CACHE_KEY_GLB,
  CACHE_KEY_SPZ,
  loadCachedOrFetchGlbBytes,
  loadCachedOrFetchSpzBytes,
  writeCachedAssetBytes,
} from './uludagAssetCache';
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
  BotRole,
  GameState,
  HudSnapshot,
  KillFeedItem,
  MatchSummary,
  Paintball,
  PlayerEntity,
  PlayerProfile,
  PowerUpItem,
  PowerUpKind,
  TeamId,
  Vec2,
  VisorPaintDrip,
  WeaponId,
} from './types';

const PLAYER_RADIUS_2D = 16.5;
const BASE_MOVE_SPEED_2D = 172; // ~6.9 m/s brisk athletic paintball pace (smooth & responsive without dizziness)
const RESPAWN_SECONDS = 4.0;
const ELIM_GOLD_REWARD = 18;
const EYE_HEIGHT_STAND = 1.62;
const EYE_HEIGHT_CROUCH = 1.02;

/**
 * Lightweight AMD FidelityFX-style Contrast-Adaptive Sharpening (CAS) post-pass.
 * Runs in perceptual sRGB space right after OutputPass with local neighborhood clamping
 * so edges & micro-textures stay razor-sharp without ringing or halos.
 */
const CAS_SHARPEN_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uSharpness: { value: 0.22 },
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
      float peak = mix(-0.125, -0.2, clamp(uSharpness, 0.0, 1.0));
      vec3 weight = amp * peak;

      vec3 sharpened = (c + (n + s + e + w) * weight) / max(vec3(1e-4), 1.0 + 4.0 * weight);
      gl_FragColor = vec4(clamp(sharpened, minRgb, maxRgb), center.a);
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
    // Soft, Eye-Comfortable Uludağ Winter Daylight — balanced shadow fill & low glare
    return {
      skyColor: 0x94bce2,
      fogColor: 0xdce8f4,
      fogDensity: 0.0022,
      sunColor: 0xfff5e8,
      sunIntensity: 1.72,
      sunPos: [-38, 24, 16],
      hemiSky: 0xd4e5f7,
      hemiGround: 0xb0c4da,
      hemiIntensity: 1.26,
    };
  }
  if (arena.id === 'uludag_glb') {
    // Softened Alpine Lighting & Crisp Raking Shadows so white snow keeps texture & bunker edges stand out cleanly
    return {
      skyColor: 0x8eb6de,
      fogColor: 0xd4e2f0,
      fogDensity: 0.0009,
      sunColor: 0xfff0dc,
      sunIntensity: 1.42,
      sunPos: [-46, 22, 26],
      hemiSky: 0xc2daf2,
      hemiGround: 0x5c738f,
      hemiIntensity: 0.74,
    };
  }
  if (arena.id === 'akdamar_van') {
    // Photo-matched Anatolian spring sunlight from upper-front-right (matching church roof & rock shadows in the photo)
    return {
      skyColor: 0xa8cbe7,
      fogColor: 0xc2ddf2,
      fogDensity: 0,
      sunColor: 0xfff5e4,
      sunIntensity: 2.45,
      sunPos: [22, 42, 34],
      hemiSky: 0xb8dcf5,
      hemiGround: 0x9c8e6b,
      hemiIntensity: 1.28,
    };
  }
  if (arena.id === 'cqb_hangar') {
    return {
      skyColor: 0x222c38,
      fogColor: 0x222c38,
      fogDensity: 0.013,
      sunColor: 0xfff2dc,
      sunIntensity: 1.48,
      sunPos: [18, 28, 14],
      hemiSky: 0xdbeafe,
      hemiGround: 0x475569,
      hemiIntensity: 1.18,
    };
  }
  if (arena.id === 'woodland_fort') {
    // Soft filtered pine-forest overcast daylight
    return {
      skyColor: 0xc8d5d8,
      fogColor: 0xc8d4d6,
      fogDensity: 0.0052,
      sunColor: 0xfff0d8,
      sunIntensity: 1.88,
      sunPos: [24, 34, 18],
      hemiSky: 0xdce9ee,
      hemiGround: 0x615140,
      hemiIntensity: 1.22,
    };
  }
  if (arena.id === 'champions_dome') {
    // Soft golden-hour warm sunset pine summit
    return {
      skyColor: 0xdda27c,
      fogColor: 0xd9a07b,
      fogDensity: 0.0052,
      sunColor: 0xffd29a,
      sunIntensity: 1.98,
      sunPos: [38, 18, 22],
      hemiSky: 0xffe0bf,
      hemiGround: 0x5c4f3d,
      hemiIntensity: 1.16,
    };
  }
  if (arena.id === 'pro_speedball') {
    // Balanced sunlit Turkish pine-grove afternoon
    return {
      skyColor: 0xd2e1ea,
      fogColor: 0xcfdde4,
      fogDensity: 0.0044,
      sunColor: 0xfff3de,
      sunIntensity: 2.0,
      sunPos: [-26, 33, -20],
      hemiSky: 0xeaf2f8,
      hemiGround: 0x646049,
      hemiIntensity: 1.22,
    };
  }
  // Natural soft woodland daylight for Pine-Forest Paintball Park
  return {
    skyColor: 0xd4dfe2,
    fogColor: 0xd1dcdb,
    fogDensity: 0.0046,
    sunColor: 0xfff1da,
    sunIntensity: 1.95,
    sunPos: [-26, 31, -20],
    hemiSky: 0xedf4f7,
    hemiGround: 0x675542,
    hemiIntensity: 1.22,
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
  private hudEmitAccum = 0;

  private profile: PlayerProfile;
  private arena: ArenaDef;
  private gameState: GameState = 'TITLE_MENU';

  private players: PlayerEntity[] = [];
  private characterRigs = new Map<string, CharacterModelRig>();
  private playerGroundY = new Map<string, number>();
  private botDropY = new Map<string, number>();
  private botVelY = new Map<string, number>();
  private glbArenaResult: GlbArenaLoadResult | null = null;
  private glbCollider: GlbSpatialCollider | null = null;
  private glbStatus: 'idle' | 'loading' | 'ready' | 'missing' = 'idle';
  private glbLoadToken = 0;
  private glbCustomBytes: Uint8Array | null = null;
  private sparkRenderer: SparkRenderer | null = null;
  private spzArenaResult: SpzArenaLoadResult | null = null;
  private spzStatus: 'idle' | 'loading' | 'ready' | 'missing' = 'idle';
  private spzLoadToken = 0;
  private spzCustomBytes: Uint8Array | null = null;
  private spzLoadPct = 0;
  private glbLoadPct = 0;
  private uludagLoadLabel: string | null = null;
  private lastEmittedLoadPct = -1;
  private lastEmittedLoadLabel: string | null = null;
  private uludagAbortController: AbortController | null = null;
  private locoStates = new Map<
    string,
    {
      actualVx: number;
      actualVy: number;
      legsYaw: number;
      stuckTimer: number;
      avoidSign: number;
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
  private akdamarBgTex: THREE.Texture | null = null;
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
  private lastDragX = 0;
  private lastDragY = 0;
  private lastHoverX = 0;
  private lastHoverY = 0;
  private lastHoverValid = false;
  private hoverEdgeTurn = 0; // -1..1 gentle 360° edge turn when pointer lock is unavailable
  private canvasLookPointerId: number | null = null;
  private lastCanvasLookX = 0;
  private lastCanvasLookY = 0;
  private lastTouchInputMs = 0;
  private pointerLocked = false;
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
    // Generous decal pool so colored paintball splatters stay permanent across bunkers & photo surfaces while keeping 60 FPS
    this.maxDecals = this.isCompactDevice ? 48 : 76;

    // Balanced HiDPI WebGL renderer tuned for silky 60 FPS on both mobile/tablet & desktop
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isCompactDevice,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Khronos PBR Neutral tone mapping keeps highlights soft and natural without harsh high-contrast eye strain
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    const initialDpr = Math.min(
      window.devicePixelRatio || 1,
      this.isSoftwareGl ? 1.0 : this.isCompactDevice ? 1.15 : 1.65
    );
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

    if (this.arena.id === 'bursa_uludag' || this.arena.id === 'uludag_glb') {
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

  private clearGlbArena(): void {
    this.glbLoadToken++;
    this.spzLoadToken++;
    if (this.uludagAbortController) {
      this.uludagAbortController.abort();
      this.uludagAbortController = null;
    }
    if (this.glbArenaResult) {
      this.scene.remove(this.glbArenaResult.model);
      this.glbArenaResult.dispose();
      this.glbArenaResult = null;
    }
    this.glbCollider = null;
    this.glbStatus = 'idle';

    if (this.spzArenaResult) {
      this.scene.remove(this.spzArenaResult.rootGroup);
      this.spzArenaResult.dispose();
      this.spzArenaResult = null;
    }
    if (this.sparkRenderer) {
      this.scene.remove(this.sparkRenderer);
      this.sparkRenderer.dispose();
      this.sparkRenderer = null;
    }
    this.spzStatus = 'idle';
    this.spzLoadPct = 0;
    this.glbLoadPct = 0;
    this.uludagLoadLabel = null;
    this.lastEmittedLoadPct = -1;
    this.lastEmittedLoadLabel = null;
  }

  private getCombinedUludagProgress(): number {
    return Math.max(0, Math.min(100, Math.round(this.spzLoadPct * 0.7 + this.glbLoadPct * 0.3)));
  }

  private updateUludagProgress(layer: 'spz' | 'glb', pct: number, label: string): void {
    if (layer === 'spz') {
      this.spzLoadPct = Math.max(0, Math.min(100, pct));
    } else {
      this.glbLoadPct = Math.max(0, Math.min(100, pct));
    }
    this.uludagLoadLabel = label;
    const combined = this.getCombinedUludagProgress();
    if (combined !== this.lastEmittedLoadPct || label !== this.lastEmittedLoadLabel) {
      this.lastEmittedLoadPct = combined;
      this.lastEmittedLoadLabel = label;
      this.emitHud(true);
    }
  }

  public loadCustomGlbFile(file: File): void {
    const prevArenaId = this.arena.id;
    this.glbStatus = 'loading';
    this.updateUludagProgress('glb', 10, 'Seçilen mesh.glb okunuyor...');

    file
      .arrayBuffer()
      .then(async (buf) => {
        if (this.destroyed) return;
        const bytes = new Uint8Array(buf);
        this.glbCustomBytes = bytes;
        this.updateUludagProgress('glb', 70, 'mesh.glb önbelleğe kaydediliyor...');
        await writeCachedAssetBytes(CACHE_KEY_GLB, bytes);
        if (this.destroyed) return;
        if (prevArenaId !== 'uludag_glb') {
          this.arena = ARENAS.uludag_glb;
          this.buildArenaScene();
          this.setupMatchEntities(this.gameState === 'PLAYING');
          this.emitHud(true);
        } else {
          this.loadGlbCollisionOnly(this.renderer.capabilities.getMaxAnisotropy());
        }
      })
      .catch(() => {
        if (this.destroyed) return;
        this.glbStatus = 'missing';
        this.emitHud(true);
      });
  }

  public loadCustomSpzFiles(files: File[]): void {
    if (!files || files.length === 0) return;
    const prevArenaId = this.arena.id;
    this.spzStatus = 'loading';
    this.updateUludagProgress('spz', 15, 'Seçilen .spz parçaları birleştiriliyor...');

    mergeLocalSpzFiles(files)
      .then(async (merged) => {
        if (this.destroyed) return;
        this.spzCustomBytes = merged;
        this.updateUludagProgress('spz', 75, 'SPZ önbelleğe kaydediliyor...');
        await writeCachedAssetBytes(CACHE_KEY_SPZ, merged);
        if (this.destroyed) return;
        if (prevArenaId !== 'uludag_glb') {
          this.arena = ARENAS.uludag_glb;
          this.buildArenaScene();
          this.setupMatchEntities(this.gameState === 'PLAYING');
          this.emitHud(true);
        } else {
          this.loadSpzForCurrentArena();
        }
      })
      .catch(() => {
        if (this.destroyed) return;
        this.spzStatus = 'missing';
        this.emitHud(true);
      });
  }

  private loadSpzForCurrentArena(): void {
    const token = ++this.spzLoadToken;
    this.spzStatus = 'loading';
    const signal = this.uludagAbortController?.signal;
    this.updateUludagProgress('spz', 3, 'SPZ görsel katmanı hazırlanıyor...');

    if (this.spzArenaResult) {
      this.scene.remove(this.spzArenaResult.rootGroup);
      this.spzArenaResult.dispose();
      this.spzArenaResult = null;
    }

    const bytesPromise = this.spzCustomBytes
      ? Promise.resolve(this.spzCustomBytes)
      : loadCachedOrFetchSpzBytes((pct, label) => {
          if (this.destroyed || token !== this.spzLoadToken || this.arena.id !== 'uludag_glb') return;
          this.updateUludagProgress('spz', Math.min(92, pct), label);
        }, signal);

    bytesPromise
      .then(async (mergedBytes) => {
        if (this.destroyed || token !== this.spzLoadToken || this.arena.id !== 'uludag_glb') {
          return;
        }
        this.updateUludagProgress('spz', 95, 'Spark.js 3D kar sahnesi işleniyor...');
        if (!this.sparkRenderer) {
          this.sparkRenderer = new SparkRenderer({
            renderer: this.renderer,
            focalAdjustment: 1.0,
            falloff: 1.0,
            sortRadial: true,
            preBlurAmount: 0.0,
            blurAmount: 0.0,
          });
          this.scene.add(this.sparkRenderer);
        }

        const spzRes = await createSpzArenaVisual(
          mergedBytes,
          this.glbArenaResult?.alignedTransform ?? null
        );
        if (this.destroyed || token !== this.spzLoadToken || this.arena.id !== 'uludag_glb') {
          spzRes.dispose();
          return;
        }

        this.spzArenaResult = spzRes;
        this.spzStatus = 'ready';
        this.scene.add(spzRes.rootGroup);
        spzRes.rootGroup.updateMatrixWorld(true);

        // Lock SPZ visual layer to exact mesh.glb transform and keep mesh.glb invisible (visible = false) as solid collision layer
        if (this.glbArenaResult) {
          spzRes.syncTransform(this.glbArenaResult.alignedTransform);
          this.glbArenaResult.setMeshVisibility(false);
        }

        this.updateUludagProgress('spz', 100, 'Uludağ 3D SPZ sahnesi hazır');
        this.emitHud(true);
      })
      .catch(() => {
        if (this.destroyed || token !== this.spzLoadToken || this.arena.id !== 'uludag_glb') {
          return;
        }
        this.spzStatus = 'missing';
        // If SPZ parts are unavailable, keep mesh.glb visible as fallback until user selects .spz parts
        if (this.glbArenaResult) {
          this.glbArenaResult.setMeshVisibility(true);
        }
        this.emitHud(true);
      });
  }

  private loadGlbForCurrentArena(anisotropy: number): void {
    if (this.uludagAbortController) {
      this.uludagAbortController.abort();
    }
    this.uludagAbortController = new AbortController();
    this.spzLoadPct = 0;
    this.glbLoadPct = 0;
    this.lastEmittedLoadPct = -1;
    this.lastEmittedLoadLabel = null;

    // Load crystal-clear 3-part SPZ visual layer via Spark.js concurrently with mesh.glb physical collision layer
    this.loadSpzForCurrentArena();
    this.loadGlbCollisionOnly(anisotropy);
  }

  private loadGlbCollisionOnly(anisotropy: number): void {
    const token = ++this.glbLoadToken;
    this.glbStatus = 'loading';
    const signal = this.uludagAbortController?.signal;
    this.updateUludagProgress('glb', 4, 'mesh.glb çarpışma katmanı hazırlanıyor...');

    if (this.glbArenaResult) {
      this.scene.remove(this.glbArenaResult.model);
      this.glbArenaResult.dispose();
      this.glbArenaResult = null;
      this.glbCollider = null;
    }

    const bytesPromise = this.glbCustomBytes
      ? Promise.resolve(this.glbCustomBytes)
      : loadCachedOrFetchGlbBytes((pct, label) => {
          if (this.destroyed || token !== this.glbLoadToken || this.arena.id !== 'uludag_glb') return;
          this.updateUludagProgress('glb', Math.min(90, pct), label);
        }, signal);

    bytesPromise
      .then(async (glbBytes) => {
        if (this.destroyed || token !== this.glbLoadToken || this.arena.id !== 'uludag_glb') {
          return null;
        }
        this.updateUludagProgress('glb', 94, 'Fiziksel çarpışma ağı oluşturuluyor...');
        return await loadGlbArenaFromBytes(glbBytes, anisotropy);
      })
      .then((res) => {
        if (!res) return;
        if (this.destroyed || token !== this.glbLoadToken || this.arena.id !== 'uludag_glb') {
          res.dispose();
          return;
        }
        this.glbArenaResult = res;
        this.glbCollider = res.collider;
        this.glbStatus = 'ready';
        this.scene.add(res.model);

        // Keep mesh.glb invisible (visible = false) whenever SPZ visual layer is active or loading;
        // sync SPZ to exact same position, rotation, and scale so visuals and solid physics match 1:1
        const hideCollisionMesh = this.spzStatus === 'ready' || this.spzStatus === 'loading';
        res.setMeshVisibility(!hideCollisionMesh);
        if (this.spzArenaResult) {
          this.spzArenaResult.syncTransform(res.alignedTransform);
        }
        res.model.updateMatrixWorld(true);
        this.updateUludagProgress('glb', 100, 'Çarpışma katmanı hazır');

        // Bind extracted cover bunkers & walkable spawns directly into the active arena instance
        this.arena = {
          ...ARENAS.uludag_glb,
          bunkers: res.bunkers,
          powerUpSpawns: res.powerUpSpawns.length > 0 ? res.powerUpSpawns : ARENAS.uludag_glb.powerUpSpawns,
        };

        // Raycast from sky downward onto invisible mesh.glb upper snow surface and spawn every player & bot at topSnowY + 1.8
        const spawnClearanceY = 1.8;
        const bluePlayers = this.players.filter((pl) => pl.team === 'blue');
        const redPlayers = this.players.filter((pl) => pl.team === 'red');
        const startYaw = res.playerStartYaw;
        bluePlayers.forEach((pl, idx) => {
          const sp = res.blueSpawns[idx % res.blueSpawns.length];
          if (sp) {
            pl.spawnX = sp.x;
            pl.spawnY = sp.y;
            pl.x = sp.x;
            pl.y = sp.y;
            pl.aimAngle = -Math.PI * 0.5;
            const wx = toWorldX(pl.x);
            const wz = toWorldZ(pl.y);
            const topSnowY = res.collider.raycastTopGroundY(wx, wz) ?? 0;
            this.playerGroundY.set(pl.id, topSnowY);
            if (pl.isHuman) {
              this.yaw = startYaw;
              this.pitch = 0;
              this.targetYaw = startYaw;
              this.targetPitch = 0;
              this.prevCameraYaw = startYaw;
              this.prevCameraPitch = 0;
              this.currentEyeHeight = 1.8;
              this.playerJumpY = spawnClearanceY;
              this.playerVelY = 0;
            } else {
              this.botDropY.set(pl.id, spawnClearanceY);
              this.botVelY.set(pl.id, 0);
            }
            const rig = this.characterRigs.get(pl.id);
            if (rig) rig.root.position.set(wx, topSnowY + spawnClearanceY, wz);
          }
        });
        redPlayers.forEach((pl, idx) => {
          const sp = res.redSpawns[idx % res.redSpawns.length];
          if (sp) {
            pl.spawnX = sp.x;
            pl.spawnY = sp.y;
            pl.x = sp.x;
            pl.y = sp.y;
            pl.aimAngle = Math.PI * 0.5;
            const wx = toWorldX(pl.x);
            const wz = toWorldZ(pl.y);
            const topSnowY = res.collider.raycastTopGroundY(wx, wz) ?? 0;
            this.playerGroundY.set(pl.id, topSnowY);
            this.botDropY.set(pl.id, spawnClearanceY);
            this.botVelY.set(pl.id, 0);
            const rig = this.characterRigs.get(pl.id);
            if (rig) rig.root.position.set(wx, topSnowY + spawnClearanceY, wz);
          }
        });

        // Re-ground power-up items on the upper GLB snow surface via Raycaster
        this.powerUps.forEach((item, idx) => {
          const pt = this.arena.powerUpSpawns[idx % this.arena.powerUpSpawns.length];
          if (pt) {
            item.x = pt.x;
            item.y = pt.y;
            const wx = toWorldX(pt.x);
            const wz = toWorldZ(pt.y);
            const gY = res.collider.raycastTopGroundY(wx, wz) ?? 0;
            const rig = this.powerUpRigs.get(item.id);
            if (rig) rig.group.position.set(wx, gY, wz);
          }
        });

        // Immediately send bots behind real GLB bunkers & cover formations
        for (const pl of this.players) {
          if (!pl.isHuman) {
            this.assignInitialCover(pl);
          }
        }

        this.emitHud(true);
      })
      .catch(() => {
        if (this.destroyed || token !== this.glbLoadToken || this.arena.id !== 'uludag_glb') {
          return;
        }
        this.glbStatus = 'missing';
        this.emitHud(true);
      });
  }

  private buildArenaScene(): void {
    // Dispose previous arena 3D meshes, geometries, materials, textures, PMREM env & WebGL render lists
    this.clearGlbArena();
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
    if (this.akdamarBgTex) {
      this.akdamarBgTex.dispose();
      this.akdamarBgTex = null;
    }
    this.clearDecals();
    this.clearProjectiles();
    this.renderer.renderLists.dispose();

    const isIndoor = this.arena.id === 'cqb_hangar';
    const isSnow = this.arena.id === 'bursa_uludag';
    const isGlbSnow = this.arena.id === 'uludag_glb';
    const isSnowy = isSnow || isGlbSnow;
    const isAkdamar = this.arena.id === 'akdamar_van';
    paintballAudio.setAcousticSpace(isIndoor);

    const atmo = getArenaAtmosphere(this.arena);
    const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    if (isAkdamar) {
      // Load the true 360° equirectangular Akdamar panorama directly into scene.background
      // with THREE.EquirectangularReflectionMapping (crisp, zero stretching, zero blur!)
      this.scene.background = new THREE.Color(atmo.skyColor);
      this.scene.backgroundBlurriness = 0;
      this.scene.backgroundIntensity = 1.0;
      this.scene.backgroundRotation.set(0, 0, 0);
      this.scene.fog = null;

      const eqLoader = new THREE.TextureLoader();
      const eqTex = eqLoader.load(AKDAMAR_PHOTO_SKYBOX_URL, (loadedTex) => {
        if (this.akdamarBgTex !== loadedTex || this.arena.id !== 'akdamar_van') {
          loadedTex.dispose();
          return;
        }
        loadedTex.mapping = THREE.EquirectangularReflectionMapping;
        loadedTex.colorSpace = THREE.SRGBColorSpace;
        loadedTex.anisotropy = anisotropy;
        loadedTex.generateMipmaps = false;
        loadedTex.minFilter = THREE.LinearFilter;
        loadedTex.magFilter = THREE.LinearFilter;
        loadedTex.needsUpdate = true;

        this.scene.background = loadedTex;
        this.scene.backgroundBlurriness = 0;
        this.scene.backgroundIntensity = 1.0;

        // Also update scene IBL reflections from the real 360° Akdamar panorama
        const prevEnv = this.envRenderTarget;
        this.envRenderTarget = this.pmremGenerator.fromEquirectangular(loadedTex);
        this.scene.environment = this.envRenderTarget.texture;
        this.scene.environmentIntensity = 0.92;
        if (prevEnv) prevEnv.dispose();
      });
      eqTex.mapping = THREE.EquirectangularReflectionMapping;
      eqTex.colorSpace = THREE.SRGBColorSpace;
      eqTex.generateMipmaps = false;
      eqTex.minFilter = THREE.LinearFilter;
      eqTex.magFilter = THREE.LinearFilter;
      this.akdamarBgTex = eqTex;
    } else {
      this.scene.background = new THREE.Color(atmo.skyColor);
      this.scene.backgroundBlurriness = 0;
      this.scene.backgroundIntensity = 1.0;
      this.scene.backgroundRotation.set(0, 0, 0);
      // Disable distance fog on Uludağ 3D SPZ so original Atlas colors & contrast stay 100% crisp and un-matted
      this.scene.fog = isGlbSnow ? null : new THREE.FogExp2(atmo.fogColor, atmo.fogDensity);
    }
    // Preserve exact original Atlas SPZ colors/brightness via NoToneMapping (all other arenas keep NeutralToneMapping)
    this.renderer.toneMapping = isGlbSnow ? THREE.NoToneMapping : THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = isGlbSnow ? 1.0 : isSnow ? 0.95 : 1.0;
    const desiredFar = isGlbSnow ? 1600 : 760;
    if (this.camera.far !== desiredFar) {
      this.camera.far = desiredFar;
      this.camera.updateProjectionMatrix();
    }
    this.sunLight.color.setHex(atmo.sunColor);
    this.sunLight.intensity = atmo.sunIntensity;
    this.sunLight.position.set(atmo.sunPos[0], atmo.sunPos[1], atmo.sunPos[2]);
    this.sunLight.shadow.camera.left = isGlbSnow ? -54 : isAkdamar ? -34 : -28;
    this.sunLight.shadow.camera.right = isGlbSnow ? 54 : isAkdamar ? 34 : 28;
    this.sunLight.shadow.camera.top = isGlbSnow ? 44 : isAkdamar ? 24 : 18;
    this.sunLight.shadow.camera.bottom = isGlbSnow ? -44 : isAkdamar ? -24 : -18;
    this.sunLight.shadow.camera.near = isGlbSnow ? 4 : 6;
    this.sunLight.shadow.camera.far = isGlbSnow ? 155 : isAkdamar ? 114 : 96;
    this.sunLight.shadow.bias = isGlbSnow ? -0.0004 : -0.00035;
    this.sunLight.shadow.normalBias = isGlbSnow ? 0.032 : 0.022;
    this.sunLight.shadow.radius = isGlbSnow ? 2.0 : this.isCompactDevice ? 2.2 : 3.0;
    this.sunLight.shadow.camera.updateProjectionMatrix();
    this.hemiLight.color.setHex(atmo.hemiSky);
    this.hemiLight.groundColor.setHex(atmo.hemiGround);
    this.hemiLight.intensity = atmo.hemiIntensity;
    this.fillLight.color.setHex(isAkdamar ? 0xc8e4f8 : isGlbSnow ? 0xb4cee8 : 0xd6e6f6);
    this.fillLight.intensity = isGlbSnow ? 0.28 : isAkdamar ? 0.62 : 0.78;
    this.fillLight.position.set(isAkdamar ? -24 : isGlbSnow ? 36 : 24, 18, isAkdamar ? -22 : isGlbSnow ? -26 : 16);

    // Switch between dedicated GPU alpine snowfall (Bursa Uludağ only), spring almond petals (Akdamar), and sunlit motes
    // Keep Uludağ 3D SPZ completely clear of synthetic particles so Atlas splat crispness stays pristine
    if (this.snowPoints) {
      this.snowPoints.visible = isSnow;
      if (this.snowMat) {
        this.snowMat.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
      }
    }
    if (this.pollenPoints && this.pollenMat) {
      this.pollenPoints.visible = !isSnowy;
      if (this.dustPoints2) this.dustPoints2.visible = !isSnowy && !isAkdamar;
      if (isIndoor) {
        this.pollenMat.color.setHex(0xfef3c7);
        this.pollenMat.opacity = 0.52;
        this.pollenMat.size = 0.13;
      } else if (isAkdamar) {
        // Delicate pale pink-white spring almond petals drifting over the Akdamar Island courtyard
        this.pollenMat.color.setHex(0xffdce8);
        this.pollenMat.opacity = 0.36;
        this.pollenMat.size = 0.12;
      } else if (!isSnowy) {
        this.pollenMat.color.setHex(this.arena.id === 'champions_dome' ? 0xffe4b0 : 0xfff8dc);
        this.pollenMat.opacity = 0.42;
        this.pollenMat.size = 0.11;
      }
    }

    // Keep UnrealBloomPass crisp & glare-free (zero snow washout on Uludağ GLB & crisp Akdamar clouds)
    if (this.bloomPass) {
      this.bloomPass.threshold = isGlbSnow ? 1.48 : isSnow ? 1.32 : isAkdamar ? 1.3 : isIndoor ? 0.9 : 1.02;
      this.bloomPass.strength = isGlbSnow ? 0.015 : isSnow ? 0.04 : isAkdamar ? 0.035 : isIndoor ? 0.2 : 0.11;
      this.bloomPass.radius = isSnowy ? 0.2 : isAkdamar ? 0.18 : isIndoor ? 0.42 : 0.3;
    }

    this.arenaRig = createArenaEnvironment(this.arena, anisotropy, atmo.sunPos);
    this.scene.add(this.arenaRig.group);

    // Generate authentic outdoor sky-matched PMREM IBL for realistic reflections on weapon, bots & bunkers
    if (this.arenaRig.skyTexture) {
      this.envRenderTarget = this.pmremGenerator.fromEquirectangular(this.arenaRig.skyTexture);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = isGlbSnow ? 0.54 : isAkdamar ? 0.94 : 0.92;
    } else {
      const roomEnv = new RoomEnvironment();
      this.envRenderTarget = this.pmremGenerator.fromScene(roomEnv, 0.04);
      roomEnv.dispose();
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = isGlbSnow ? 0.5 : 0.72;
    }

    if (isGlbSnow) {
      this.loadGlbForCurrentArena(anisotropy);
    }
  }

  private rebuildFirstPersonWeapon(): void {
    const skin = PAINT_SKINS[this.profile.equippedSkin] ?? PAINT_SKINS.cobalt;
    const key = `${this.profile.equippedWeapon}_${skin.id}`;
    if (key === this.fpWeaponKey && this.fpWeaponRig) return;

    if (this.fpWeaponRig) {
      this.camera.remove(this.fpWeaponRig.root);
      this.fpWeaponRig.dispose();
      this.fpWeaponRig = null;
    }

    this.fpWeaponKey = key;
    const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.fpWeaponRig = createFirstPersonMarker(
      this.profile.equippedWeapon,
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

    const hasFinePointer =
      typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches;
    if (hasFinePointer) {
      this.requestPointerLockSafe();
    }
    this.emitHud(true);
  }

  public startMatch(arenaId?: ArenaId): void {
    paintballAudio.unlock();
    this.clearBoatIntro();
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
    this.adsToggled = false;
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.mouseDraggingFallback = false;
    this.lastHoverValid = false;
    this.hoverEdgeTurn = 0;
    this.canvasLookPointerId = null;
    this.touchFiring = false;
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

    this.gameState = 'PLAYING';
    this.bannerText = this.arena.name;
    this.bannerSubtext = `İlk ${this.arena.targetScore} puana ulaşan takım kazanır!`;
    this.bannerTimer = 2.6;

    if (this.arena.id !== 'cqb_hangar') {
      paintballAudio.startNatureAmbience();
    } else {
      paintballAudio.stopNatureAmbience();
    }
    paintballAudio.startActionMusic();

    // Request Pointer Lock on desktop fine-pointer devices for instant FPS mouse look
    const hasFinePointer =
      typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches;
    if (hasFinePointer) {
      this.requestPointerLockSafe();
    }

    this.emitHud(true);
  }

  public returnToTitle(): void {
    this.exitPointerLockSafe();
    this.clearBoatIntro();
    paintballAudio.stopNatureAmbience();
    paintballAudio.stopActionMusic();
    this.gameState = 'TITLE_MENU';
    this.matchSummary = null;
    this.bannerText = null;
    this.bannerSubtext = null;
    this.adsToggled = false;
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.mouseDraggingFallback = false;
    this.lastHoverValid = false;
    this.hoverEdgeTurn = 0;
    this.canvasLookPointerId = null;
    this.touchFiring = false;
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
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.mouseDraggingFallback = false;
      this.hoverEdgeTurn = 0;
      this.canvasLookPointerId = null;
      this.touchFiring = false;
      paintballAudio.stopNatureAmbience();
      paintballAudio.setActionMusicDucked(true);
      this.exitPointerLockSafe();
      this.emitHud(true);
    } else if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.lastHoverValid = false;
      if (this.arena.id !== 'cqb_hangar') {
        paintballAudio.startNatureAmbience();
      }
      paintballAudio.setActionMusicDucked(false);
      const hasFinePointer =
        typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches;
      if (hasFinePointer) {
        this.requestPointerLockSafe();
      }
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

  public requestPointerLockSafe(): void {
    try {
      const el = this.renderer.domElement;
      if (document.pointerLockElement !== el && el.requestPointerLock) {
        const res = el.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
    } catch {
      // Fallback drag-look works seamlessly if pointer lock is restricted
    }
  }

  private exitPointerLockSafe(): void {
    try {
      if (document.pointerLockElement && document.exitPointerLock) {
        document.exitPointerLock();
      }
    } catch {
      // ignore
    }
  }

  public setSuspended(suspended: boolean): void {
    if (this.suspended === suspended) return;
    this.suspended = suspended;
    if (suspended) {
      this.exitPointerLockSafe();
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
    this.unbindEvents();
    this.exitPointerLockSafe();
    this.clearBoatIntro();
    this.clearGlbArena();
    paintballAudio.stopNatureAmbience();
    paintballAudio.stopActionMusic();

    this.clearCharacterRigs();
    this.clearPowerUpRigs();
    if (this.arenaRig) {
      this.scene.remove(this.arenaRig.group);
      this.arenaRig.dispose();
    }
    if (this.akdamarBgTex) {
      this.akdamarBgTex.dispose();
      this.akdamarBgTex = null;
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
    const glbRes = this.arena.id === 'uludag_glb' ? this.glbArenaResult : null;
    const blueSpawns =
      glbRes && glbRes.blueSpawns.length >= 4
        ? glbRes.blueSpawns
        : [
            { x: 92, y: 140 },
            { x: 92, y: 326 },
            { x: 92, y: 514 },
            { x: 92, y: 700 },
          ];
    const redSpawns =
      glbRes && glbRes.redSpawns.length >= 4
        ? glbRes.redSpawns
        : [
            { x: WORLD_WIDTH - 92, y: 700 },
            { x: WORLD_WIDTH - 92, y: 514 },
            { x: WORLD_WIDTH - 92, y: 326 },
            { x: WORLD_WIDTH - 92, y: 140 },
          ];

    const roles: BotRole[] = ['rusher', 'flanker', 'support', 'flanker'];
    const skin = PAINT_SKINS[this.profile.equippedSkin] ?? PAINT_SKINS.cobalt;
    const humanHopper = getUpgradedHopper(this.profile.upgrades);
    const anisotropy = this.renderer.capabilities.getMaxAnisotropy();

    // Blue Team (4 players: index 0 = Human player during match + 3 teammates)
    for (let i = 0; i < 4; i++) {
      const isHuman = isLiveMatch && i === 0;
      const weaponId: WeaponId = isHuman
        ? this.profile.equippedWeapon
        : i === 2
          ? 'sniper'
          : i === 1
            ? 'smg'
            : 'burst';
      const wSpec = WEAPONS[weaponId] ?? WEAPONS.standard;
      const baseCap = isHuman ? humanHopper : BASE_HOPPER_SIZE;
      const maxAmmo = Math.round(baseCap * (wSpec.ammoMult ?? 1));
      const p = this.createPlayerEntity({
        id: `blue_${i}`,
        name: BLUE_NAMES[i] ?? `Mavi ${i + 1}`,
        team: 'blue',
        isHuman,
        role: roles[i],
        weaponId,
        paintColor: isHuman ? skin.paint : TEAM_PALETTE.blue.paint,
        paintLight: isHuman ? skin.paintLight : TEAM_PALETTE.blue.paintLight,
        spawnX: blueSpawns[i].x,
        spawnY: blueSpawns[i].y,
        maxAmmo,
      });
      this.players.push(p);

      const wx = toWorldX(p.x);
      const wz = toWorldZ(p.y);
      const gY = this.glbCollider ? (this.glbCollider.raycastTopGroundY(wx, wz) ?? 0) : 0;
      const spawnLiftY = this.glbCollider ? 1.8 : 0;
      this.playerGroundY.set(p.id, gY);
      if (!isHuman && spawnLiftY > 0) {
        this.botDropY.set(p.id, spawnLiftY);
        this.botVelY.set(p.id, 0);
      }

      const rig = createCharacterModel('blue', weaponId, p.paintColor, i, anisotropy);
      rig.root.position.set(wx, gY + spawnLiftY, wz);
      // Hide human's 3rd-person body mesh while in first-person view
      rig.root.visible = !isHuman;
      this.scene.add(rig.root);
      this.characterRigs.set(p.id, rig);
    }

    // Red Team (4 realistic AI opponent bots in red uniforms)
    const redWeapons: WeaponId[] =
      this.arena.levelNumber >= 4
        ? ['lmg', 'rail', 'dual', 'smg']
        : this.arena.levelNumber >= 2
          ? ['burst', 'sniper', 'scatter', 'smg']
          : ['standard', 'smg', 'burst', 'standard'];

    for (let i = 0; i < 4; i++) {
      const rwSpec = WEAPONS[redWeapons[i]] ?? WEAPONS.standard;
      const p = this.createPlayerEntity({
        id: `red_${i}`,
        name: RED_NAMES[i] ?? `Kırmızı ${i + 1}`,
        team: 'red',
        isHuman: false,
        role: roles[i],
        weaponId: redWeapons[i],
        paintColor: TEAM_PALETTE.red.paint,
        paintLight: TEAM_PALETTE.red.paintLight,
        spawnX: redSpawns[i].x,
        spawnY: redSpawns[i].y,
        maxAmmo: Math.round(BASE_HOPPER_SIZE * (rwSpec.ammoMult ?? 1)),
      });
      this.players.push(p);

      const wx = toWorldX(p.x);
      const wz = toWorldZ(p.y);
      const gY = this.glbCollider ? (this.glbCollider.raycastTopGroundY(wx, wz) ?? 0) : 0;
      const spawnLiftY = this.glbCollider ? 1.8 : 0;
      this.playerGroundY.set(p.id, gY);
      if (spawnLiftY > 0) {
        this.botDropY.set(p.id, spawnLiftY);
        this.botVelY.set(p.id, 0);
      }

      const rig = createCharacterModel('red', redWeapons[i], p.paintColor, i, anisotropy);
      rig.root.position.set(wx, gY + spawnLiftY, wz);
      this.scene.add(rig.root);
      this.characterRigs.set(p.id, rig);
    }

    // Rule 3: Immediately assign each bot its own nearest unclaimed cover bunker at match start
    for (const p of this.players) {
      if (!p.isHuman) {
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
      const gY = this.glbCollider ? (this.glbCollider.raycastTopGroundY(wx, wz) ?? 0) : 0;
      const rig = createPowerUpRig(kind);
      rig.group.position.set(wx, gY, wz);
      rig.group.visible = item.active;
      this.scene.add(rig.group);
      this.powerUpRigs.set(item.id, rig);
      return item;
    });

    // Orient player camera straight toward Red Team (or Atlas front vista on Uludağ 3D SPZ)
    const startYaw =
      this.arena.id === 'uludag_glb' ? (this.glbArenaResult?.playerStartYaw ?? 0) : -Math.PI * 0.5;
    this.yaw = startYaw;
    this.pitch = 0;
    this.targetYaw = startYaw;
    this.targetPitch = 0;
    this.prevCameraYaw = startYaw;
    this.prevCameraPitch = 0;
    this.currentEyeHeight = this.arena.id === 'uludag_glb' ? 1.8 : EYE_HEIGHT_STAND;
    this.playerJumpY = this.glbCollider ? 1.8 : 0;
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

    // Start Akdamar Adası and Uludağ 3D GLB 100% clean so original terrain surfaces stay pristine until live hits
    if (this.arena.id === 'akdamar_van' || this.arena.id === 'uludag_glb') {
      return;
    }

    // Pre-seed vibrant neon paintball splatters (Uludağ) & authentic team splatters onto cover faces & floor
    const isUludag = this.arena.id === 'bursa_uludag';
    const seedColors = isUludag
      ? ['#00F0FF', '#FF2A85', '#B8FF00', '#FF6B00', '#E879F9']
      : ['#D4E458', '#B8D44C', '#00E5FF', '#FF6A14'];
    let seedIdx = 0;
    for (const b of this.arena.bunkers) {
      if (seedIdx >= (isUludag ? 26 : 18)) break;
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
    // Scattered ground neon paint splatters on snow / pine-needle floor
    const floorSplatCount = isUludag ? 16 : 12;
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
      aimAngle:
        this.arena.id === 'uludag_glb'
          ? cfg.team === 'blue'
            ? -Math.PI * 0.5
            : Math.PI * 0.5
          : cfg.team === 'blue'
            ? 0
            : Math.PI,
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
    if (this.qualityTier === 2) return 1.9;
    if (this.qualityTier === 1) return this.isCompactDevice ? 1.5 : 1.6;
    return 1.2;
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

    if (code === 'KeyP') {
      if (this.gameState === 'PLAYING' || this.gameState === 'PAUSED') {
        this.togglePause();
      }
      return;
    }

    if (code === 'Escape' && !this.pointerLocked) {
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

  private handlePointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    this.pointerLocked = locked;
    this.lastHoverValid = false;
    this.hoverEdgeTurn = 0;
    if (!locked && this.gameState === 'PLAYING') {
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.mouseDraggingFallback = false;
    }
    this.emitHud(true);
  };

  private handleGlobalTouchActivity = (): void => {
    this.lastTouchInputMs = performance.now();
    this.mouseDraggingFallback = false;
    this.lastHoverValid = false;
    this.hoverEdgeTurn = 0;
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

    // 1. Native 360° Pointer Lock FPS look — direct zero-latency response!
    if (this.pointerLocked) {
      this.hoverEdgeTurn = 0;
      // Ignore only absurd OS pointer-lock teleport spikes (> 450px); never drop genuine fast flicks!
      if (Math.abs(e.movementX) > 450 || Math.abs(e.movementY) > 450) return;
      const sens = (this.isPlayerAiming() ? 0.00155 : 0.00275) * this.lookSensitivity;
      this.yaw -= e.movementX * sens;
      this.pitch = Math.max(-1.28, Math.min(0.95, this.pitch - e.movementY * sens));
      this.targetYaw = this.yaw;
      this.targetPitch = this.pitch;
      this.swayX = Math.max(-0.02, Math.min(0.02, this.swayX - e.movementX * 0.00012));
      this.swayY = Math.max(-0.015, Math.min(0.015, this.swayY + e.movementY * 0.0001));
      return;
    }

    // 2. Drag-to-look while holding Left or Right mouse button — direct zero-latency response!
    if (this.mouseDraggingFallback || this.mouseDownRight) {
      const dx = THREE.MathUtils.clamp(e.clientX - this.lastDragX, -260, 260);
      const dy = THREE.MathUtils.clamp(e.clientY - this.lastDragY, -260, 260);
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.lastHoverX = e.clientX;
      this.lastHoverY = e.clientY;
      this.lastHoverValid = true;
      const sens = (this.isPlayerAiming() ? 0.00205 : 0.00375) * this.lookSensitivity;
      this.yaw -= dx * sens;
      this.pitch = Math.max(-1.28, Math.min(0.95, this.pitch - dy * sens));
      this.targetYaw = this.yaw;
      this.targetPitch = this.pitch;
      this.swayX = Math.max(-0.02, Math.min(0.02, this.swayX - dx * 0.00013));
      this.swayY = Math.max(-0.015, Math.min(0.015, this.swayY + dy * 0.00011));
      return;
    }

    // 3. Seamless Free-Mouse FPS Look when Pointer Lock is blocked/unavailable (e.g., sandboxed iframe)
    const targetEl = e.target as HTMLElement | null;
    const overUiControl =
      e.clientY < 56 || Boolean(targetEl?.closest('button, [role="application"]'));
    if (overUiControl) {
      this.lastHoverValid = false;
      this.hoverEdgeTurn = 0;
      return;
    }

    if (this.lastHoverValid) {
      const dx = THREE.MathUtils.clamp(e.clientX - this.lastHoverX, -260, 260);
      const dy = THREE.MathUtils.clamp(e.clientY - this.lastHoverY, -260, 260);
      const sens = (this.isPlayerAiming() ? 0.0018 : 0.00325) * this.lookSensitivity;
      this.yaw -= dx * sens;
      this.pitch = Math.max(-1.26, Math.min(0.95, this.pitch - dy * sens));
      this.targetYaw = this.yaw;
      this.targetPitch = this.pitch;
      this.swayX = Math.max(-0.018, Math.min(0.018, this.swayX - dx * 0.00011));
      this.swayY = Math.max(-0.014, Math.min(0.014, this.swayY + dy * 0.00009));
    }
    this.lastHoverX = e.clientX;
    this.lastHoverY = e.clientY;
    this.lastHoverValid = true;

    // Smooth outer-6% edge turn when pointer lock is unavailable
    const vw = Math.max(320, window.innerWidth);
    const edgePx = vw * 0.06;
    if (e.clientX < edgePx) {
      this.hoverEdgeTurn = (edgePx - e.clientX) / edgePx;
    } else if (e.clientX > vw - edgePx) {
      this.hoverEdgeTurn = -(e.clientX - (vw - edgePx)) / edgePx;
    } else {
      this.hoverEdgeTurn = 0;
    }
  };

  private handleMouseLeave = (): void => {
    this.lastHoverValid = false;
    this.hoverEdgeTurn = 0;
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

    // Desktop Mouse clicks on canvas
    if (e.button === 0) {
      if (!this.pointerLocked) {
        this.requestPointerLockSafe();
      }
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
    window.addEventListener('touchstart', this.handleGlobalTouchActivity, { passive: true });
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    window.addEventListener('mousemove', this.handleMouseMove);
    document.addEventListener('mouseleave', this.handleMouseLeave);
    this.renderer.domElement.addEventListener('pointerdown', this.handleCanvasPointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.handleCanvasPointerMove);
    this.renderer.domElement.addEventListener('pointerup', this.handleCanvasPointerUp);
    this.renderer.domElement.addEventListener('pointercancel', this.handleCanvasPointerUp);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('touchstart', this.handleGlobalTouchActivity);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    window.removeEventListener('mousemove', this.handleMouseMove);
    document.removeEventListener('mouseleave', this.handleMouseLeave);
    this.renderer.domElement.removeEventListener('pointerdown', this.handleCanvasPointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.handleCanvasPointerMove);
    this.renderer.domElement.removeEventListener('pointerup', this.handleCanvasPointerUp);
    this.renderer.domElement.removeEventListener('pointercancel', this.handleCanvasPointerUp);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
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
    const rawFrameMs = Math.min(120, Math.max(4, now - this.lastFrameMs));
    // Strict 33ms dt cap prevents sudden camera/movement jumps on transient frame hitches
    const dt = Math.min(0.033, Math.max(0.001, rawFrameMs / 1000));
    this.lastFrameMs = now;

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
      this.update(dt);
    }

    // Use direct WebGL2 render on Uludağ 3D SPZ (bypassing EffectComposer/bloom/OutputPass)
    // so Spark.js splats preserve exact original Atlas color, brightness, and sharpness with NoToneMapping
    if (this.composer && this.qualityTier >= 2 && !this.spzArenaResult && this.arena.id !== 'uludag_glb') {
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

    if (this.gameState === 'PLAYING') {
      this.matchClockSec = Math.max(0, this.matchClockSec - dt);
      if (this.matchClockSec <= 0) {
        this.finishMatch();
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

    // Rule 4: Enforce personal-space separation between teammates & standoff between opposing bots
    for (let i = 0; i < this.players.length; i++) {
      const a = this.players[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.players.length; j++) {
        const b = this.players[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const bothBotsOpposite = !a.isHuman && !b.isHuman && a.team !== b.team;
        const minDist = bothBotsOpposite
          ? 240
          : a.team === b.team
            ? a.radius + b.radius + 18
            : a.radius + b.radius + 10;
        if (dist > 0.001 && dist < minDist) {
          const pushFactor = bothBotsOpposite ? 0.12 : 0.5;
          const push = (minDist - dist) * pushFactor;
          const nx = dx / dist;
          const ny = dy / dist;
          const nextAx = a.x - nx * push;
          const nextAy = a.y - ny * push;
          const nextBx = b.x + nx * push;
          const nextBy = b.y + ny * push;
          if (this.glbCollider) {
            const cA = this.glbCollider.enforceBoundaryWalls(
              toWorldX(a.x),
              toWorldZ(a.y),
              toWorldX(nextAx),
              toWorldZ(nextAy),
              this.getPlayerGroundY(a),
              a.radius * WORLD_SCALE
            );
            a.x = to2DX(cA.x);
            a.y = to2DY(cA.z);
            const cB = this.glbCollider.enforceBoundaryWalls(
              toWorldX(b.x),
              toWorldZ(b.y),
              toWorldX(nextBx),
              toWorldZ(nextBy),
              this.getPlayerGroundY(b),
              b.radius * WORLD_SCALE
            );
            b.x = to2DX(cB.x);
            b.y = to2DY(cB.z);
          } else {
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
    const hudInterval = this.visorWipeProgress > 0 ? 0.032 : 0.1;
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
    } else {
      this.updateBotAI(p, dt);
    }

    // Apply movement & resolve bunker + teammate body collisions
    const prevX = p.x;
    const prevY = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (this.glbCollider) {
      // Full-surface automatic 3D GLB mesh collision (bunkers, walls, snow berms, rocks & terrain)
      const curGroundY = this.getPlayerGroundY(p);
      const col3D = this.glbCollider.resolveCylinderCollision(
        toWorldX(p.x),
        toWorldZ(p.y),
        curGroundY,
        p.radius * WORLD_SCALE,
        p.crouching ? 1.15 : 1.82
      );
      p.x = to2DX(col3D.x);
      p.y = to2DY(col3D.z);
    } else {
      for (const bunker of this.arena.bunkers) {
        const col = resolveCircleBunkerCollision(p.x, p.y, p.radius, bunker);
        if (col.hit) {
          p.x += col.pushX;
          p.y += col.pushY;
        }
      }
    }

    // Soft character-to-character separation so operators never stack or slide inside each other
    for (const other of this.players) {
      if (other === p || !other.alive) continue;
      const sx = p.x - other.x;
      const sy = p.y - other.y;
      const dSq = sx * sx + sy * sy;
      const minSep = p.radius + other.radius + 4;
      if (dSq > 1e-4 && dSq < minSep * minSep) {
        const d = Math.sqrt(dSq);
        const push = (minSep - d) * 0.5;
        p.x += (sx / d) * push;
        p.y += (sy / d) * push;
      }
    }

    if (this.glbCollider) {
      // Enforce invisible outer boundary walls & void-edge drop-off guards so nobody can fall out of the map
      const curY = this.getPlayerGroundY(p);
      const bounded = this.glbCollider.enforceBoundaryWalls(
        toWorldX(prevX),
        toWorldZ(prevY),
        toWorldX(p.x),
        toWorldZ(p.y),
        curY,
        p.radius * WORLD_SCALE
      );
      p.x = to2DX(bounded.x);
      p.y = to2DY(bounded.z);

      // Continuous per-frame Three.js ground Raycaster check so neither players nor bots can ever fall under snow
      const rayGroundY = this.glbCollider.raycastGroundContinuous(bounded.x, bounded.z, curY);
      const targetGroundY = rayGroundY ?? bounded.groundY;
      if (targetGroundY !== null) {
        const nextY =
          targetGroundY > curY + 0.25
            ? targetGroundY
            : THREE.MathUtils.damp(curY, targetGroundY, 24, dt);
        this.playerGroundY.set(p.id, Math.max(nextY, targetGroundY - 0.02));
      }

      // Smooth spawn-drop gravity for bots spawned at topSnowY + 1.8 so their boots settle firmly onto the snow
      if (!p.isHuman) {
        const dropY = this.botDropY.get(p.id) ?? 0;
        if (dropY > 0) {
          let vY = (this.botVelY.get(p.id) ?? 0) - 21.0 * dt;
          let nextDrop = dropY + vY * dt;
          if (nextDrop <= 0) {
            nextDrop = 0;
            vY = 0;
          }
          this.botDropY.set(p.id, nextDrop);
          this.botVelY.set(p.id, vY);
        }
      }
    } else {
      const clamped = clampToField(p.x, p.y, p.radius);
      p.x = clamped.x;
      p.y = clamped.y;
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
    if (actualSpeed > 8) {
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
    let threatX = p.team === 'blue' ? WORLD_WIDTH - 92 : 92;
    let threatY = WORLD_HEIGHT * 0.5;
    if (this.arena.id === 'uludag_glb' && this.glbArenaResult) {
      const oppSpawns = p.team === 'blue' ? this.glbArenaResult.redSpawns : this.glbArenaResult.blueSpawns;
      if (oppSpawns.length > 0) {
        threatX = oppSpawns[0].x;
        threatY = oppSpawns[0].y;
      }
    }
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

    const aimingOrFiring =
      this.isPlayerAiming() || this.mouseDownLeft || this.touchFiring || this.keys.has('KeyF');
    const coneRad = aimingOrFiring ? 0.275 : 0.22; // ~15.8° when aiming/firing, ~12.6° hip-fire

    let bestAngle = coneRad;
    let bestYawDiff = 0;
    let bestPitchDiff = 0;
    let bestFound = false;

    for (const other of this.players) {
      if (!other.alive || other.team === p.team) continue;
      const ex = toWorldX(other.x);
      const ey = this.getPlayerGroundY(other) + (other.crouching ? 0.88 : 1.34);
      const ez = toWorldZ(other.y);
      const dx = ex - camX;
      const dy = ey - camY;
      const dz = ez - camZ;
      const horizDist = Math.hypot(dx, dz);
      if (horizDist < 0.6 || horizDist > 38) continue;

      if (this.glbCollider) {
        if (!this.glbCollider.hasLineOfSight3D(camX, camY, camZ, ex, ey, ez)) continue;
      } else {
        const fullLos = hasLineOfSight(p.x, p.y, other.x, other.y, this.arena.bunkers);
        const standLos =
          !p.crouching && hasStandingLineOfSight(p.x, p.y, other.x, other.y, this.arena.bunkers);
        if (!fullLos && !standLos) continue;
      }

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
    }

    if (bestFound) {
      const proximity = Math.max(0, 1 - bestAngle / coneRad);
      const trackRate = (aimingOrFiring ? 12.2 : 8.4) * (0.45 + 0.55 * proximity);
      const step = 1 - Math.exp(-trackRate * dt);
      this.yaw += bestYawDiff * step;
      this.pitch = THREE.MathUtils.clamp(this.pitch + bestPitchDiff * step * 0.9, -1.25, 0.92);
      this.enemyTargetLock = THREE.MathUtils.damp(this.enemyTargetLock, 1, 18, dt);
      this.enemyOnCrosshair = bestAngle < 0.08;
    } else {
      this.enemyTargetLock = THREE.MathUtils.damp(this.enemyTargetLock, 0, 14, dt);
      this.enemyOnCrosshair = false;
    }
  }

  private updateHumanControls(p: PlayerEntity, dt: number): void {
    // Agile keyboard turn fallback + smooth outer-edge 360° turn when pointer lock is unavailable
    const turnSpeed = (this.isPlayerAiming() ? 1.8 : 2.75) * this.lookSensitivity;
    if (this.keys.has('ArrowLeft')) this.yaw += turnSpeed * dt;
    if (this.keys.has('ArrowRight')) this.yaw -= turnSpeed * dt;
    if (!this.pointerLocked && Math.abs(this.hoverEdgeTurn) > 0.02) {
      this.yaw +=
        this.hoverEdgeTurn * (this.isPlayerAiming() ? 1.15 : 2.2) * this.lookSensitivity * dt;
    }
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
    let speed =
      BASE_MOVE_SPEED_2D *
      weapon.moveSpeedMult *
      getUpgradedMoveSpeedMult(this.profile.upgrades);
    if (this.isSprinting) speed *= 1.34;
    if (p.speedBoostTimer > 0) speed *= 1.24;
    if (p.crouching) speed *= 0.66;
    if (this.isPlayerAiming()) speed *= 0.76;

    if (p.slideTimer > 0) {
      p.slideTimer = Math.max(0, p.slideTimer - dt);
      p.vx = p.slideDirX * speed * 1.5;
      p.vy = p.slideDirY * speed * 1.5;
    } else {
      const targetVx = (fwdX * forwardIn + rightX * strafeIn) * speed;
      const targetVy = (fwdY * forwardIn + rightY * strafeIn) * speed;
      // Snappy athletic acceleration & crisp directional strafing
      const blend = 1 - Math.exp(-16.5 * dt);
      p.vx += (targetVx - p.vx) * blend;
      p.vy += (targetVy - p.vy) * blend;
    }

    // Firing (with smart nearest-enemy assist when holding touch ATEŞ button!)
    const wantsFire = this.mouseDownLeft || this.touchFiring || this.keys.has('KeyF');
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
    // Realistic human tactical pace: ~4.5 m/s jog, ~5.6 m/s urgent sprint-to-cover, ~2.9 m/s tactical strafe
    const speedBase = BASE_MOVE_SPEED_2D * 0.68 * weapon.moveSpeedMult * this.arena.aiSpeedMult;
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
    const glbLos = this.glbCollider
      ? this.glbCollider.hasLineOfSight3D(
          toWorldX(p.x),
          this.getPlayerGroundY(p) + (p.crouching ? 0.96 : 1.44),
          toWorldZ(p.y),
          toWorldX(enemy.x),
          this.getPlayerGroundY(enemy) + (enemy.crouching ? 0.92 : 1.38),
          toWorldZ(enemy.y)
        )
      : true;
    const glbStandLos = this.glbCollider
      ? this.glbCollider.hasLineOfSight3D(
          toWorldX(p.x),
          this.getPlayerGroundY(p) + 1.48,
          toWorldZ(p.y),
          toWorldX(enemy.x),
          this.getPlayerGroundY(enemy) + 1.38,
          toWorldZ(enemy.y)
        )
      : true;
    const fullLos = this.glbCollider
      ? glbLos
      : hasLineOfSight(p.x, p.y, enemy.x, enemy.y, this.arena.bunkers);
    const standingLos = this.glbCollider
      ? glbStandLos
      : hasStandingLineOfSight(p.x, p.y, enemy.x, enemy.y, this.arena.bunkers);

    // Detect incoming projectiles aimed directly at this bot -> triggers immediate under-fire reflex
    const incoming = findIncomingDodgeVector(p.x, p.y, p.team, this.activePaintballData);
    if (incoming) {
      loco.underFireTimer = Math.max(loco.underFireTimer, 2.2);
      loco.threatX = enemy.x;
      loco.threatY = enemy.y;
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
      p.aiStateTimer = 2.6 + Math.random() * 1.4;
      p.aiDodgeCooldown = 1.8;
      p.aiPeekCount = 0;
      loco.claimedBunkerId = safeCover.bunkerId;
      loco.urgentSprint = true;
      loco.coverIsLow = !safeCover.isTallCover;
      loco.coverCyclePhase = 'duck';
      loco.coverCycleTimer = 0.75 + Math.random() * 0.55;
      loco.coverRelocateTimer = 5.0 + Math.random() * 3.0;
      p.crouching = false;
    }

    // 2. HIGH-LEVEL TACTICAL STATE TRANSITIONS (COVER-TO-COVER RELOCATION + CONTROLLED PEEKING)
    p.aiStateTimer -= dt;
    const shouldRelocateCover =
      loco.coverRelocateTimer <= 0 &&
      p.aiState === 'cover' &&
      distToTarget <= 30 &&
      p.reloadTimer <= 0;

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
        (p.ammo < 12 || Math.random() < 0.18)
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
        const clampBotPos = (tx: number, ty: number, r: number): Vec2 =>
          this.glbCollider ? this.glbCollider.clamp2DPoint(tx, ty, r) : clampToField(tx, ty, r);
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
        p.aiStateTimer = 1.45 + Math.random() * 0.75;
        p.crouching = false;
      } else {
        // Tactical cover-to-cover repositioning to an unclaimed bunker (preferring a new bunker on relocate!)
        const aggression = p.role === 'rusher' ? 0.68 : p.role === 'flanker' ? 0.55 : 0.38;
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
          }
        );
        p.aiState = 'cover';
        p.aiTargetX = cover.x;
        p.aiTargetY = cover.y;
        p.aiStateTimer = 2.8 + Math.random() * 1.6;
        p.aiPeekCount = 0;
        loco.claimedBunkerId = cover.bunkerId;
        loco.urgentSprint = shouldRelocateCover || loco.underFireTimer > 0.2;
        loco.coverIsLow = !cover.isTallCover;
        loco.coverCyclePhase = 'duck';
        loco.coverCycleTimer = 0.7 + Math.random() * 0.55;
        loco.coverRelocateTimer = 5.5 + Math.random() * 3.0;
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
        loco.strafeSwitchTimer = 0.65 + Math.random() * 0.65;
        // Occasional mid-strafe tactical crouch-dip when exchanging fire!
        if (
          (loco.underFireTimer > 0 || Math.random() < 0.32) &&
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
        loco.strafeSwitchTimer = 0.7 + Math.random() * 0.5;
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
      const strafeSpeed = speed * (p.crouching ? 0.52 : 0.74);
      const blend = 1 - Math.exp(-7.2 * dt);
      p.vx += (moveX * strafeSpeed - p.vx) * blend;
      p.vy += (moveY * strafeSpeed - p.vy) * blend;
    } else if (dist > 16) {
      loco.aiLeanTarget = 0;
      // Tactical advance or urgent sprint to cover (with smooth evasive weave if exposed under fire)
      let dirX = dx / dist;
      let dirY = dy / dist;

      // Subtle lateral evasive weave while crossing open ground under fire so bots don't run straight into bullets
      if (fullLos && dist > 65 && (loco.underFireTimer > 0 || p.aiState === 'cover')) {
        if (loco.strafeSwitchTimer <= 0) {
          loco.strafeDir = -loco.strafeDir;
          loco.strafeSwitchTimer = 0.75 + Math.random() * 0.55;
        }
        const weaveAmt = loco.urgentSprint ? 0.24 : 0.32;
        const baseDirX = dirX;
        const baseDirY = dirY;
        dirX = baseDirX - baseDirY * loco.strafeDir * weaveAmt;
        dirY = baseDirY + baseDirX * loco.strafeDir * weaveAmt;
        const wLen = Math.hypot(dirX, dirY) || 1;
        dirX /= wLen;
        dirY /= wLen;
      }

      const probeDist = Math.min(34, dist * 0.8);
      if (
        pointHitsAnyBunker(
          p.x + dirX * probeDist,
          p.y + dirY * probeDist,
          p.radius + 4,
          this.arena.bunkers
        )
      ) {
        const leftX = -dirY;
        const leftY = dirX;
        const rightX = dirY;
        const rightY = -dirX;
        const leftBlocked = !!pointHitsAnyBunker(
          p.x + (dirX * 0.38 + leftX * 0.92) * 34,
          p.y + (dirY * 0.38 + leftY * 0.92) * 34,
          p.radius + 2,
          this.arena.bunkers
        );
        const rightBlocked = !!pointHitsAnyBunker(
          p.x + (dirX * 0.38 + rightX * 0.92) * 34,
          p.y + (dirY * 0.38 + rightY * 0.92) * 34,
          p.radius + 2,
          this.arena.bunkers
        );
        if (!leftBlocked && rightBlocked) loco.avoidSign = 1;
        else if (!rightBlocked && leftBlocked) loco.avoidSign = -1;

        const sx = loco.avoidSign > 0 ? leftX : rightX;
        const sy = loco.avoidSign > 0 ? leftY : rightY;
        const steerX = dirX * 0.35 + sx * 0.94;
        const steerY = dirY * 0.35 + sy * 0.94;
        const sLen = Math.hypot(steerX, steerY) || 1;
        dirX = steerX / sLen;
        dirY = steerY / sLen;
      }

      if (actualSpeed < 18) {
        loco.stuckTimer += dt;
        if (loco.stuckTimer > 0.55) {
          loco.stuckTimer = 0;
          loco.avoidSign = -loco.avoidSign;
          const escAngle = Math.atan2(dy, dx) + loco.avoidSign * 1.35;
          const esc = this.glbCollider
            ? this.glbCollider.clamp2DPoint(
                p.x + Math.cos(escAngle) * 76,
                p.y + Math.sin(escAngle) * 76,
                p.radius + 4
              )
            : clampToField(
                p.x + Math.cos(escAngle) * 76,
                p.y + Math.sin(escAngle) * 76,
                p.radius + 4
              );
          p.aiTargetX = esc.x;
          p.aiTargetY = esc.y;
          p.aiStateTimer = 0.9;
        }
      } else {
        loco.stuckTimer = Math.max(0, loco.stuckTimer - dt * 2);
      }

      const arrivalScale = dist < 44 ? 0.55 + (dist / 44) * 0.45 : 1.0;
      const sprintMult = loco.urgentSprint ? 1.24 : p.aiState === 'peek' ? 0.72 : 1.0;
      const targetVx = dirX * speed * sprintMult * arrivalScale;
      const targetVy = dirY * speed * sprintMult * arrivalScale;
      const blend = 1 - Math.exp(-(loco.urgentSprint ? 8.5 : 6.8) * dt);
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

    // Smooth human aim tracking toward enemy (never instant robotic snapping)
    const desiredAngle = Math.atan2(enemy.y - p.y, enemy.x - p.x);
    let diff = desiredAngle - p.aimAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.aimAngle += diff * Math.min(1, dt * 5.6);
    p.aimPitch = 0;

    // Rule 3: Reach cover first instead of standing in the open shooting; fire bursts when at cover/peeking!
    const runningToCover = p.aiState === 'cover' && dist > 28;
    const canShootTarget =
      !loco.urgentSprint &&
      !runningToCover &&
      enemyDist < weapon.range * 1.06 &&
      Math.abs(diff) < 0.36 &&
      (fullLos || (!p.crouching && standingLos));

    if (canShootTarget) {
      p.aiReactionTimer -= dt;
      if (p.aiReactionTimer <= 0) {
        this.tryFireWeapon(p);
      }
    } else {
      p.aiReactionTimer = this.arena.aiReactionTime;
    }

    if (p.ammo <= 0 && p.reloadTimer <= 0) {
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
    const rateMult = p.isHuman
      ? getUpgradedFireRateMult(this.profile.upgrades)
      : this.arena.aiFireRateMult;
    const rapidMult = p.rapidFireTimer > 0 ? 1.55 : 1.0;

    p.fireCooldown = spec.fireInterval / (rateMult * rapidMult);
    p.ammo = Math.max(0, p.ammo - 1);
    p.muzzleFlashTimer = 0.075;
    p.recoilOffset = 1;

    if (p.isHuman) {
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
      const pitchKick =
        spec.id === 'smg' ? 0.0022 : spec.id === 'rail' ? 0.0038 : this.isPlayerAiming() ? 0.0028 : 0.0044;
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
    const baseSpread = p.isHuman
      ? spec.spreadRad * (this.isPlayerAiming() ? 0.26 : 0.8) * (this.enemyOnCrosshair ? 0.72 : 1.0)
      : spec.spreadRad + this.arena.aiAimJitter;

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
        // Compute exact 3D aim ray from camera forward (honoring Q/E cover lean & jump height!)
        const shotYaw = this.yaw + yawSpread;
        const shotPitch = this.pitch + pitchSpread;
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
        const prevWx = p.wx;
        const prevWy = p.wy;
        const prevWz = p.wz;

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

        if (this.glbCollider) {
          // Exact full-surface GLB mesh ray-triangle intersection for snow ground & all bunkers/props!
          const glbHit = this.glbCollider.raycastSegment(prevWx, prevWy, prevWz, p.wx, p.wy, p.wz);
          if (glbHit) {
            this.spawnDecal3D(
              glbHit.x + glbHit.nx * 0.02,
              glbHit.y + glbHit.ny * 0.02,
              glbHit.z + glbHit.nz * 0.02,
              glbHit.nx,
              glbHit.ny,
              glbHit.nz,
              p.data.color,
              0.58
            );
            this.spawnDropletBurst(
              glbHit.x + glbHit.nx * 0.04,
              glbHit.y + glbHit.ny * 0.04,
              glbHit.z + glbHit.nz * 0.04,
              glbHit.nx,
              Math.max(0.2, glbHit.ny),
              glbHit.nz,
              p.data.color,
              10,
              true
            );
            this.playSpatialImpact(
              Math.abs(glbHit.ny) > 0.65 ? 'rock' : 'bunker',
              glbHit.x,
              glbHit.y,
              glbHit.z
            );
            hit = true;
            break;
          }
          // Invisible perimeter boundary wall & out-of-bounds cull for GLB arena paintballs
          const pb = this.glbCollider.playableBounds;
          if (
            p.wy < this.glbCollider.minY - 4 ||
            p.wx < pb.minX - 1.5 ||
            p.wx > pb.maxX + 1.5 ||
            p.wz < pb.minZ - 1.5 ||
            p.wz > pb.maxZ + 1.5
          ) {
            hit = true;
            break;
          }
        } else {
          // 1. Floor impact (permanent colored wet paint decal directly onto ground / Akdamar photo surface!)
          if (p.wy <= 0.06) {
            const isSnowArena = this.arena.theme.surfaceType === 'snow';
            this.spawnDecal3D(p.wx, 0.025, p.wz, 0, 1, 0, p.data.color, 0.62);
            this.spawnDropletBurst(p.wx, 0.1, p.wz, 0, 1, 0, p.data.color, 8, isSnowArena);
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
                isAkdamarPerimeter ? 0.62 : 0.62
              );
            }
            this.spawnDropletBurst(p.wx, p.wy, p.wz, nx, 0.2, nz, p.data.color, 8);
            this.playSpatialImpact(isAkdamarPerimeter ? 'concrete' : 'wall', p.wx, p.wy, p.wz);
            hit = true;
            break;
          }

          // 3. 3D Obstacle impacts (enterable windowed cabins, realistic barricades, crates, boulders, drums + ricochet!)
          for (let bIdx = 0; bIdx < this.arena.bunkers.length; bIdx++) {
            const bunker = this.arena.bunkers[bIdx];
            const bH = getBunker3DHeight(bunker);
            if (p.wy > bH + 0.05) continue;

            const col = resolveCircleBunkerCollision(px2D, py2D, 3.8, bunker, p.wy);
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
              const decalY = Math.max(0.2, Math.min(bH - 0.12, p.wy));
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
        }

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

    if (this.blueScore >= this.arena.targetScore || this.redScore >= this.arena.targetScore) {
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
    const respawnGroundY = this.glbCollider
      ? (this.glbCollider.raycastTopGroundY(wx, wz) ?? 0)
      : 0;
    const respawnLiftY = this.glbCollider ? 1.8 : 0;
    this.playerGroundY.set(p.id, respawnGroundY);
    if (!p.isHuman) {
      this.botDropY.set(p.id, respawnLiftY);
      this.botVelY.set(p.id, 0);
    }

    const rig = this.characterRigs.get(p.id);
    if (rig) {
      rig.clearPaintStains();
      rig.root.position.set(wx, respawnGroundY + respawnLiftY, wz);
      rig.root.visible = !p.isHuman;
    }

    if (p.isHuman) {
      const respawnYaw =
        this.arena.id === 'uludag_glb' ? (this.glbArenaResult?.playerStartYaw ?? 0) : -Math.PI * 0.5;
      this.yaw = respawnYaw;
      this.pitch = 0;
      this.targetYaw = respawnYaw;
      this.targetPitch = 0;
      this.prevCameraYaw = respawnYaw;
      this.prevCameraPitch = 0;
      this.currentEyeHeight = this.arena.id === 'uludag_glb' ? 1.8 : EYE_HEIGHT_STAND;
      this.playerJumpY = respawnLiftY;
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
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.touchFiring = false;
    paintballAudio.stopNatureAmbience();
    paintballAudio.stopActionMusic();
    this.exitPointerLockSafe();

    const winner: TeamId | 'draw' =
      this.blueScore > this.redScore
        ? 'blue'
        : this.redScore > this.blueScore
          ? 'red'
          : 'draw';

    const matchBonusGold =
      winner === 'blue' ? this.arena.winGoldBonus : winner === 'draw' ? 50 : 35;
    const elimGold = this.playerEliminations * ELIM_GOLD_REWARD;
    const goldEarned = elimGold + matchBonusGold;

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
    };

    paintballAudio.playMatchEnd(winner === 'blue');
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
        const relMove = wrapAngle(moveAngle - p.aimAngle);
        if (loco.backpedaling && Math.abs(relMove) > Math.PI * 0.65) {
          targetLegsAngle = wrapAngle(moveAngle + Math.PI);
        } else {
          targetLegsAngle = moveAngle;
        }
      }
      const targetLegsYaw = Math.atan2(-Math.cos(targetLegsAngle), -Math.sin(targetLegsAngle));
      const yawDiff = wrapAngle(targetLegsYaw - loco.legsYaw);
      loco.legsYaw = wrapAngle(loco.legsYaw + yawDiff * (1 - Math.exp(-15 * dt)));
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

      // 4. SHOULDER-BRACED AIMING POSE & ANALYTICAL 3D 2-BONE ARM INVERSE KINEMATICS
      rig.weaponPivot.position.set(
        -weightPhase * (0.014 + 0.012 * sprintB) * swayAmp + aimBrace * 0.022,
        (isJoggingBetweenCover ? 0.455 : 0.51 + aimBrace * 0.022) + breath * 1.15 + loco.springY * 0.34,
        -0.03 + aimBrace * 0.082 + p.recoilOffset * 0.062
      );
      rig.weaponPivot.rotation.x = THREE.MathUtils.damp(
        rig.weaponPivot.rotation.x,
        (isJoggingBetweenCover ? -0.24 - 0.1 * sprintB : 0) + p.recoilOffset * 0.19,
        12,
        dt
      );
      rig.weaponPivot.rotation.y = THREE.MathUtils.damp(
        rig.weaponPivot.rotation.y,
        isJoggingBetweenCover ? rightLead * (0.14 + 0.1 * sprintB) * stride : -aimBrace * 0.06,
        12,
        dt
      );
      rig.weaponPivot.rotation.z =
        weightPhase * (0.032 + 0.025 * sprintB) * swayAmp + loco.strafeBank * 0.06;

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
          this.arenaRig.skyGroup.position.set(this.camera.position.x, 0, this.camera.position.z);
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
      if (this.arena.id === 'uludag_glb') {
        // Frame the original Atlas front-facing vista from the open rear (+Z) vantage behind the snow bunkers
        const res = this.glbArenaResult;
        const pb = res?.playableBounds;
        const cx = pb ? (pb.minX + pb.maxX) * 0.5 : (this.spzArenaResult?.center.x ?? 0);
        const cz = pb ? (pb.minZ + pb.maxZ) * 0.5 : (this.spzArenaResult?.center.z ?? 0);
        const spanZ = pb ? Math.max(24, pb.maxZ - pb.minZ) : Math.max(24, this.spzArenaResult?.size.z ?? 80);
        const rearSpawn = res?.blueSpawns[0];
        const baseX = rearSpawn ? toWorldX(rearSpawn.x) : cx;
        const baseZ = rearSpawn ? toWorldZ(rearSpawn.y) : cz + spanZ * 0.24;
        const groundY = res?.collider.raycastTopGroundY(baseX, baseZ) ?? 0;
        const swayX = Math.sin(this.titleOrbitAngle * 0.55) * Math.min(4.5, spanZ * 0.035);
        const swayY = Math.sin(this.titleOrbitAngle * 0.9) * 0.35;
        this.camera.fov = 62;
        this.camera.updateProjectionMatrix();
        this.camera.position.set(baseX + swayX, groundY + 3.4 + swayY, baseZ);
        this.camera.lookAt(cx, groundY + 2.2, cz - spanZ * 0.14);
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
        this.arenaRig.skyGroup.position.set(this.camera.position.x, 0, this.camera.position.z);
      }
      return;
    }

    // 3. Active First-Person Perspective!
    if (this.fpWeaponRig) this.fpWeaponRig.root.visible = true;

    const standEye = this.arena.id === 'uludag_glb' ? 1.8 : EYE_HEIGHT_STAND;
    const targetEye = human.crouching || human.slideTimer > 0 ? EYE_HEIGHT_CROUCH : standEye;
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

    // Natural vestibular-stabilized walking/running head motion (smooth glide, ZERO bouncy squirrel hopping!)
    const adsHeadScale = 1 - this.adsBlend * 0.88;
    const isSliding = human.slideTimer > 0;
    const slideFrac = isSliding ? Math.min(1, human.slideTimer / 0.55) : 0;
    const bobWeight = grounded && !isSliding && moveRatio > 0.08 ? Math.min(1, moveRatio) * adsHeadScale : 0;
    const targetBobY =
      bobWeight > 0
        ? Math.sin(human.walkPhase * 2 - Math.PI * 0.5) *
          (this.isSprinting ? 0.028 : human.crouching ? 0.009 : 0.0185) *
          bobWeight
        : isSliding
          ? -0.055 * slideFrac
          : 0;
    const targetBobX =
      bobWeight > 0
        ? Math.cos(human.walkPhase) * (this.isSprinting ? 0.016 : 0.0105) * bobWeight
        : 0;
    const targetBobRoll =
      bobWeight > 0
        ? Math.sin(human.walkPhase) * (this.isSprinting ? 0.0105 : 0.0052) * bobWeight
        : 0;
    this.headBobX = THREE.MathUtils.damp(this.headBobX, targetBobX, 11, dt);
    this.headBobY = THREE.MathUtils.damp(this.headBobY, targetBobY, 11, dt);
    this.headBobRoll = THREE.MathUtils.damp(this.headBobRoll, targetBobRoll, 11, dt);

    // Measure angular camera rotation velocity for snappy, agile weapon handling
    const dYaw = this.yaw - this.prevCameraYaw;
    const dPitch = this.pitch - this.prevCameraPitch;
    this.prevCameraYaw = this.yaw;
    this.prevCameraPitch = this.pitch;
    const invDt = dt > 1e-4 ? 1 / dt : 60;
    const yawRate = THREE.MathUtils.clamp(dYaw * invDt, -9, 9);
    const pitchRate = THREE.MathUtils.clamp(dPitch * invDt, -7, 7);

    // Agile, ultra-responsive rifle handling — minimal lag, rapid snap recovery & extra stability when locked on enemy
    const inertiaScale = (1 - this.adsBlend * 0.8) * (1 - this.enemyTargetLock * 0.52);
    this.weaponLagX = THREE.MathUtils.damp(
      this.weaponLagX,
      THREE.MathUtils.clamp(-yawRate * 0.0072, -0.034, 0.034) * inertiaScale,
      15.5,
      dt
    );
    this.weaponLagY = THREE.MathUtils.damp(
      this.weaponLagY,
      THREE.MathUtils.clamp(-pitchRate * 0.006, -0.026, 0.026) * inertiaScale,
      15.5,
      dt
    );
    this.weaponLagRoll = THREE.MathUtils.damp(
      this.weaponLagRoll,
      THREE.MathUtils.clamp(yawRate * 0.019, -0.09, 0.09) * inertiaScale,
      14.5,
      dt
    );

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

    // Apply Q/E Cover Lean lateral camera shift (clamped against bunkers), sprint head-bob, slide bank & landing spring
    const leanMeters = this.getSafeLeanWorldOffset(human);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    const strafeDot = (human.vx * rightX + human.vy * (-Math.sin(this.yaw))) / BASE_MOVE_SPEED_2D;
    const strafeBank = THREE.MathUtils.clamp(-strafeDot * 0.016, -0.022, 0.022) * adsHeadScale;
    const slideRoll = isSliding ? -0.095 * Math.sin(slideFrac * Math.PI) : 0;
    const slidePitch = isSliding ? 0.032 * Math.sin(slideFrac * Math.PI) : 0;
    const rollTilt =
      slideRoll - this.leanAmount * 0.125 + this.headBobRoll + strafeBank + shakeRoll;

    const humanGroundY = this.getPlayerGroundY(human);
    this.camera.position.set(
      toWorldX(human.x) + rightX * (leanMeters + this.headBobX) + shakeX,
      humanGroundY + this.currentEyeHeight + this.playerJumpY + this.landSpringY + this.headBobY + shakeY,
      toWorldZ(human.y) + rightZ * (leanMeters + this.headBobX)
    );
    this.camera.rotation.set(
      this.pitch - this.landPitchKick + slidePitch + this.fireShake * 0.35,
      this.yaw,
      rollTilt,
      'YXZ'
    );

    // Keep Akdamar 360° photo skybox locked seamlessly around camera XZ so the horizon stays fixed at y = 0!
    if (this.arenaRig?.skyGroup) {
      this.arenaRig.skyGroup.position.set(this.camera.position.x, 0, this.camera.position.z);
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

      // Hip-fire framing shows full forged receiver, M-LOK handguard, holographic optic & both gloved hands;
      // Right-click ADS centers the glowing holographic reticle / sniper scope dead-center at eye level (-0.082)!
      const baseX = THREE.MathUtils.lerp(0.194, 0.0, this.adsBlend);
      const baseY = THREE.MathUtils.lerp(-0.158, -0.082, this.adsBlend);
      const baseZ = THREE.MathUtils.lerp(-0.34, -0.235, this.adsBlend);

      // Smooth step-synced figure-8 heavy rifle sway matching realistic walking & sprinting cadence
      const wBobScale = grounded && !isSliding && moveRatio > 0.08 ? Math.min(1, moveRatio) * (1 - this.adsBlend * 0.85) : 0;
      const wBobX = Math.cos(human.walkPhase) * (this.isSprinting ? 0.0175 : 0.0085) * wBobScale;
      const wBobY =
        Math.sin(human.walkPhase * 2 - Math.PI * 0.5) *
        (this.isSprinting ? 0.0155 : 0.0076) *
        wBobScale;
      const wBobRoll = Math.sin(human.walkPhase) * (this.isSprinting ? 0.036 : 0.015) * wBobScale;

      // Realistic organic figure-8 rifle breathing rhythm (speeds up naturally with sprint/combat adrenaline)
      const breathFreq = 1.9 + this.adrenaline * 2.2;
      const breathScale = 1 - this.adsBlend * 0.68;
      const idleBreathY = Math.sin(this.elapsedTime * breathFreq) * 0.0036 * breathScale;
      const idleBreathX = Math.cos(this.elapsedTime * breathFreq * 0.5) * 0.0018 * breathScale;
      const idleBreathPitch = Math.sin(this.elapsedTime * breathFreq - 0.5) * 0.0042 * breathScale;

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

      const sprintDipY = this.isSprinting ? -0.028 : 0;
      const sprintPitch = this.isSprinting ? -0.095 : 0;
      const sprintYaw = this.isSprinting ? 0.145 : 0;
      const slideWeaponRoll = isSliding ? -0.2 * Math.sin(slideFrac * Math.PI) : 0;
      const landMarkerDrop = this.landSpringY * 0.5;
      const wipeDropY = -0.046 * wipeArc;
      const wipeRoll = -0.15 * wipeArc;

      this.fpWeaponRig.root.position.set(
        baseX +
          wBobX +
          idleBreathX +
          this.weaponLagX +
          this.swayX * (1 - this.adsBlend * 0.65) +
          wipeArc * 0.032,
        baseY +
          wBobY +
          idleBreathY +
          sprintDipY +
          landMarkerDrop +
          wipeDropY +
          this.weaponLagY +
          this.swayY * (1 - this.adsBlend * 0.65) +
          reloadDrop,
        baseZ + this.recoilKick * 0.082
      );
      this.fpWeaponRig.root.rotation.set(
        this.recoilKick * 0.148 +
          idleBreathPitch +
          reloadPitch +
          sprintPitch +
          this.weaponLagY * 2.0 -
          this.landPitchKick * 0.78,
        THREE.MathUtils.lerp(0.085, 0.0, this.adsBlend) +
          sprintYaw +
          this.weaponLagX * 2.25 +
          this.swayX * 0.75,
        reloadRoll +
          wipeRoll +
          slideWeaponRoll +
          wBobRoll +
          this.recoilRoll +
          this.weaponLagRoll -
          this.leanAmount * 0.085 +
          (human.crouching && !aiming ? -0.07 : 0)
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

    this.onHudUpdate({
      gameState: this.gameState,
      arenaId: this.arena.id,
      blueScore: this.blueScore,
      redScore: this.redScore,
      targetScore: this.arena.targetScore,
      matchClockSec: Math.ceil(this.matchClockSec),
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
      maskFog: this.maskFog,
      breathPulse: this.breathPulse,
      suppression: this.suppression,
      adrenaline: this.adrenaline,
      crosshairSpread: this.crosshairSpread,
      visorDrips: this.visorDrips.map((d) => ({ ...d })),
      visorWipeProgress: this.visorWipeProgress,
      visorWipeDir: this.visorWipeDir,
      isSprinting: this.isSprinting,
      leanDir: this.leanAmount,
      isAiming: this.isPlayerAiming(),
      isCrouching: human ? human.crouching : false,
      pointerLocked: this.pointerLocked,
      enemyOnCrosshair: this.enemyOnCrosshair,
      hitMarkerActive: this.hitMarkerTimer > 0,
      hitMarkerElim: this.hitMarkerElim,
      damageFlash: this.damageFlash,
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
      glbStatus: this.arena.id === 'uludag_glb' ? this.glbStatus : 'idle',
      spzStatus: this.arena.id === 'uludag_glb' ? this.spzStatus : 'idle',
      uludagLoadProgress: this.arena.id === 'uludag_glb' ? this.getCombinedUludagProgress() : 0,
      uludagLoadLabel: this.arena.id === 'uludag_glb' ? this.uludagLoadLabel : null,
    });
  }
}
