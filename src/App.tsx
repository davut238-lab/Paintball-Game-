import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { MatchModal } from './components/MatchModal';
import { MenuView, TitleOverlay } from './components/TitleOverlay';
import { TouchControls } from './components/TouchControls';
import {
  BASE_HOPPER_SIZE,
  MAX_UPGRADE_LEVEL,
  PAINT_SKINS,
  WEAPONS,
  getUpgradeCost,
} from './game/arenas';
import { AkdamarPhotoStage } from './game/akdamarPhotoStage';
import { paintballAudio } from './game/audio';
import { PaintballEngine } from './game/engine';
import { loadProfile, saveProfile } from './game/storage';
import {
  ArenaId,
  HudSnapshot,
  MatchSummary,
  PaintSkinId,
  PlayerProfile,
  UpgradeLevels,
  WeaponId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  gameState: 'TITLE_MENU',
  arenaId: 'akdamar_van',
  blueScore: 0,
  redScore: 0,
  targetScore: 25,
  matchClockSec: 300,
  blueAlive: [true, true],
  redAlive: [true, true],
  playerAlive: true,
  playerRespawnSec: 0,
  playerHp: 3,
  playerMaxHp: 3,
  playerAmmo: BASE_HOPPER_SIZE,
  playerMaxAmmo: BASE_HOPPER_SIZE,
  playerHpaPsi: 3000,
  playerMaxHpaPsi: 3000,
  playerReloadProgress: 0,
  playerSlideReady: 1,
  playerStainLevel: 0,
  maskFog: 0,
  breathPulse: 0,
  suppression: 0,
  adrenaline: 0,
  crosshairSpread: 0.2,
  visorDrips: [],
  visorWipeProgress: 0,
  visorWipeDir: 1,
  isSprinting: false,
  leanDir: 0,
  isAiming: false,
  isCrouching: false,
  pointerLocked: false,
  enemyOnCrosshair: false,
  hitMarkerActive: false,
  hitMarkerElim: false,
  damageFlash: 0,
  speedBoostSec: 0,
  rapidFireSec: 0,
  sessionGoldEarned: 0,
  playerEliminations: 0,
  bannerText: null,
  bannerSubtext: null,
  killFeed: [],
  matchSummary: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const akdamarMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PaintballEngine | null>(null);
  const akdamarStageRef = useRef<AkdamarPhotoStage | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [selectedArenaId, setSelectedArenaId] = useState<ArenaId>('akdamar_van');
  const [menuInitialView, setMenuInitialView] = useState<MenuView>('main');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState<boolean>(() => paintballAudio.isMuted());
  const [lookSensitivity, setLookSensitivity] = useState<number>(() => {
    try {
      const saved = window.localStorage.getItem('paintball_arena_sens');
      const parsed = saved ? parseFloat(saved) : 1.0;
      return Number.isFinite(parsed) && parsed >= 0.35 && parsed <= 2.0 ? parsed : 1.0;
    } catch {
      return 1.0;
    }
  });

  const profileRef = useRef(profile);
  profileRef.current = profile;
  const sensRef = useRef(lookSensitivity);
  sensRef.current = lookSensitivity;
  const selectedArenaRef = useRef<ArenaId>(selectedArenaId);
  selectedArenaRef.current = selectedArenaId;

  const isAkdamarMode = selectedArenaId === 'akdamar_van';

  const updateProfile = useCallback((updater: (prev: PlayerProfile) => PlayerProfile) => {
    setProfile((prev) => {
      const next = updater(prev);
      saveProfile(next);
      engineRef.current?.setProfile(next);
      akdamarStageRef.current?.setProfile(next);
      return next;
    });
  }, []);

  const handleMatchComplete = useCallback(
    (summary: MatchSummary) => {
      updateProfile((prev) => {
        const completed =
          summary.winner === 'blue' && !prev.completedArenas.includes(summary.arenaId)
            ? [...prev.completedArenas, summary.arenaId]
            : prev.completedArenas;
        return {
          ...prev,
          gold: prev.gold + summary.goldEarned,
          completedArenas: completed,
          totalEliminations: prev.totalEliminations + summary.playerEliminations,
          matchesWon: prev.matchesWon + (summary.winner === 'blue' ? 1 : 0),
        };
      });
    },
    [updateProfile]
  );

  // Mount Three.js 3D FPS engine once (for Uludağ and all other 3D arenas)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new PaintballEngine(
      container,
      profileRef.current,
      'bursa_uludag',
      (snapshot) => {
        if (selectedArenaRef.current !== 'akdamar_van') {
          setHud(snapshot);
        }
      },
      handleMatchComplete
    );
    engine.setLookSensitivity(sensRef.current);
    if (selectedArenaRef.current === 'akdamar_van') {
      engine.setSuspended(true);
    }
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [handleMatchComplete]);

  // Mount/unmount Akdamar Live Unaltered Photo-Stage directly when Akdamar Adası is active
  useEffect(() => {
    if (selectedArenaId === 'akdamar_van') {
      engineRef.current?.returnToTitle();
      engineRef.current?.setSuspended(true);

      const container = akdamarMountRef.current;
      if (!container) return;

      const stage = new AkdamarPhotoStage(
        container,
        profileRef.current,
        (snapshot) => {
          if (selectedArenaRef.current === 'akdamar_van') {
            setHud(snapshot);
          }
        },
        handleMatchComplete
      );
      akdamarStageRef.current = stage;

      return () => {
        stage.destroy();
        akdamarStageRef.current = null;
      };
    }

    engineRef.current?.setSuspended(false);
    engineRef.current?.setArena(selectedArenaId);
    return undefined;
  }, [selectedArenaId, handleMatchComplete]);

  const handleSelectArena = useCallback((id: ArenaId) => {
    setSelectedArenaId(id);
    if (id !== 'akdamar_van') {
      engineRef.current?.setSuspended(false);
      engineRef.current?.setArena(id);
    }
  }, []);

  const handleStartMatch = useCallback(
    (id?: ArenaId) => {
      paintballAudio.unlock();
      const target = id ?? selectedArenaId;
      setSelectedArenaId(target);

      if (target === 'akdamar_van') {
        if (akdamarStageRef.current) {
          akdamarStageRef.current.startMatch();
        } else {
          // Stage is mounting on this tick; start right after mount
          window.requestAnimationFrame(() => {
            akdamarStageRef.current?.startMatch();
          });
        }
        return;
      }

      engineRef.current?.setSuspended(false);
      engineRef.current?.startMatch(target);
    },
    [selectedArenaId]
  );

  // Quick Enter/Space start on main title menu
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Enter' && e.code !== 'Space') return;
      if (document.activeElement?.tagName === 'BUTTON') return;
      if (hud.gameState === 'TITLE_MENU') {
        e.preventDefault();
        handleStartMatch(selectedArenaId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.gameState, selectedArenaId, handleStartMatch]);

  const handleToggleMute = useCallback(() => {
    setMuted(paintballAudio.toggleMute());
  }, []);

  const handleChangeSensitivity = useCallback((val: number) => {
    setLookSensitivity(val);
    engineRef.current?.setLookSensitivity(val);
    try {
      window.localStorage.setItem('paintball_arena_sens', String(val));
    } catch {
      // ignore
    }
  }, []);

  const handleTogglePause = useCallback(() => {
    if (selectedArenaRef.current === 'akdamar_van') {
      akdamarStageRef.current?.togglePause();
    } else {
      engineRef.current?.togglePause();
    }
  }, []);

  const handleReturnToTitle = useCallback(() => {
    setMenuInitialView('main');
    if (selectedArenaRef.current === 'akdamar_van') {
      akdamarStageRef.current?.returnToTitle();
    } else {
      engineRef.current?.returnToTitle();
    }
  }, []);

  const handleOpenShopFromEnd = useCallback(() => {
    setMenuInitialView('shop');
    if (selectedArenaRef.current === 'akdamar_van') {
      akdamarStageRef.current?.returnToTitle();
    } else {
      engineRef.current?.returnToTitle();
    }
  }, []);

  const handleSwitchAkdamarPlayer = useCallback(() => {
    akdamarStageRef.current?.switchActivePlayer();
  }, []);

  // Shop Actions
  const handleBuyUpgrade = useCallback(
    (key: keyof UpgradeLevels) => {
      paintballAudio.unlock();
      updateProfile((prev) => {
        const curLevel = prev.upgrades[key];
        if (curLevel >= MAX_UPGRADE_LEVEL) return prev;
        const cost = getUpgradeCost(curLevel);
        if (prev.gold < cost) return prev;
        paintballAudio.playPurchase();
        return {
          ...prev,
          gold: prev.gold - cost,
          upgrades: {
            ...prev.upgrades,
            [key]: curLevel + 1,
          },
        };
      });
    },
    [updateProfile]
  );

  const handleSelectOrBuySkin = useCallback(
    (skinId: PaintSkinId) => {
      paintballAudio.unlock();
      updateProfile((prev) => {
        if (prev.unlockedSkins.includes(skinId)) {
          return { ...prev, equippedSkin: skinId };
        }
        const spec = PAINT_SKINS[skinId];
        if (!spec || prev.gold < spec.cost) return prev;
        paintballAudio.playPurchase();
        return {
          ...prev,
          gold: prev.gold - spec.cost,
          unlockedSkins: [...prev.unlockedSkins, skinId],
          equippedSkin: skinId,
        };
      });
    },
    [updateProfile]
  );

  const handleSelectOrBuyWeapon = useCallback(
    (weaponId: WeaponId) => {
      paintballAudio.unlock();
      updateProfile((prev) => {
        if (prev.unlockedWeapons.includes(weaponId)) {
          return { ...prev, equippedWeapon: weaponId };
        }
        const spec = WEAPONS[weaponId];
        if (!spec || prev.gold < spec.cost) return prev;
        paintballAudio.playPurchase();
        return {
          ...prev,
          gold: prev.gold - spec.cost,
          unlockedWeapons: [...prev.unlockedWeapons, weaponId],
          equippedWeapon: weaponId,
        };
      });
    },
    [updateProfile]
  );

  // Mobile Touch Control Callbacks (routed to active stage)
  const handleMoveJoystick = useCallback((dx: number, dy: number) => {
    if (selectedArenaRef.current === 'akdamar_van') {
      akdamarStageRef.current?.setMoveJoystick(dx, dy);
    } else {
      engineRef.current?.setMoveJoystick(dx, dy);
    }
  }, []);

  const handleLookDelta = useCallback((dx: number, dy: number) => {
    if (selectedArenaRef.current === 'akdamar_van') {
      akdamarStageRef.current?.addAimDelta(dx, dy);
    } else {
      engineRef.current?.addLookDelta(dx, dy);
    }
  }, []);

  const handleStageTapAim = useCallback((clientX: number, clientY: number, active: boolean) => {
    if (selectedArenaRef.current === 'akdamar_van') {
      akdamarStageRef.current?.setTapAimFire(clientX, clientY, active);
    } else if (active) {
      engineRef.current?.tapAimAndShoot(clientX, clientY);
    }
  }, []);

  const handleTouchFire = useCallback((firing: boolean) => {
    if (selectedArenaRef.current === 'akdamar_van') {
      akdamarStageRef.current?.setTouchFiring(firing);
    } else {
      engineRef.current?.setTouchFiring(firing);
    }
  }, []);

  const handleToggleAds = useCallback(() => {
    if (selectedArenaRef.current === 'akdamar_van') {
      akdamarStageRef.current?.switchActivePlayer();
    } else {
      engineRef.current?.toggleAds();
    }
  }, []);

  const handleToggleCrouch = useCallback(() => {
    if (selectedArenaRef.current === 'akdamar_van') {
      akdamarStageRef.current?.toggleCrouch();
    } else {
      engineRef.current?.toggleCrouch();
    }
  }, []);

  const handleTouchReload = useCallback(() => {
    if (selectedArenaRef.current === 'akdamar_van') {
      akdamarStageRef.current?.triggerTouchReload();
    } else {
      engineRef.current?.triggerTouchReload();
    }
  }, []);

  const handleTouchSlide = useCallback(() => {
    if (selectedArenaRef.current === 'akdamar_van') {
      akdamarStageRef.current?.triggerTouchSlide();
    } else {
      engineRef.current?.triggerTouchSlide();
    }
  }, []);

  return (
    <main className="fixed inset-0 h-full w-full overflow-hidden bg-[#0A130E] touch-none select-none">
      {/* Isolated Full-Viewport 3D Three.js WebGL Mount (Uludağ & 3D Arenas) */}
      <div
        ref={mountRef}
        className={`h-full w-full touch-none ${isAkdamarMode ? 'hidden' : 'block'}`}
      />

      {/* Isolated Full-Viewport Akdamar Unaltered Original Photo-Stage Mount */}
      {isAkdamarMode && (
        <div ref={akdamarMountRef} className="block h-full w-full touch-none" />
      )}

      {/* Main Menu, Level Selector & Shop Overlay */}
      {hud.gameState === 'TITLE_MENU' && (
        <TitleOverlay
          key={menuInitialView}
          initialView={menuInitialView}
          arenaId={selectedArenaId}
          profile={profile}
          muted={muted}
          onSelectArena={handleSelectArena}
          onStartMatch={handleStartMatch}
          onBuyUpgrade={handleBuyUpgrade}
          onSelectOrBuySkin={handleSelectOrBuySkin}
          onSelectOrBuyWeapon={handleSelectOrBuyWeapon}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Active HUD & Mobile Touch Controls */}
      {hud.gameState !== 'TITLE_MENU' && (
        <>
          <GameHud
            hud={hud}
            muted={muted}
            onToggleMute={handleToggleMute}
            onTogglePause={handleTogglePause}
            onSwitchPlayer={isAkdamarMode ? handleSwitchAkdamarPlayer : undefined}
          />
          {hud.gameState === 'PLAYING' && (
            <TouchControls
              isPhotoStage={isAkdamarMode}
              ammo={hud.playerAmmo}
              maxAmmo={hud.playerMaxAmmo}
              reloadProgress={hud.playerReloadProgress}
              slideReady={hud.playerSlideReady}
              playerAlive={hud.playerAlive}
              isAiming={hud.isAiming}
              isCrouching={hud.isCrouching}
              onMoveJoystick={handleMoveJoystick}
              onLookDelta={handleLookDelta}
              onTouchFire={handleTouchFire}
              onStageTapAim={handleStageTapAim}
              onToggleAds={handleToggleAds}
              onToggleCrouch={handleToggleCrouch}
              onReload={handleTouchReload}
              onSlide={handleTouchSlide}
            />
          )}
        </>
      )}

      {/* Pause & Match Summary Modals */}
      <MatchModal
        hud={hud}
        lookSensitivity={lookSensitivity}
        onChangeSensitivity={handleChangeSensitivity}
        onResume={handleTogglePause}
        onRestart={() => handleStartMatch(selectedArenaId)}
        onNextArena={(nextId) => handleStartMatch(nextId)}
        onOpenShop={handleOpenShopFromEnd}
        onReturnToTitle={handleReturnToTitle}
      />
    </main>
  );
}
