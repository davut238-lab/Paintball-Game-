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
  arenaId: 'bursa_uludag',
  blueScore: 0,
  redScore: 0,
  targetScore: 25,
  matchClockSec: 300,
  blueAlive: [true, true, true, true],
  redAlive: [true, true, true, true],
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
  const engineRef = useRef<PaintballEngine | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [selectedArenaId, setSelectedArenaId] = useState<ArenaId>('bursa_uludag');
  const [menuInitialView, setMenuInitialView] = useState<MenuView>('main');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [loadingArenaId, setLoadingArenaId] = useState<ArenaId | null>(null);
  const [loadingProgress, setLoadingProgress] = useState<number>(0);
  const loadingTimerRef = useRef<number | null>(null);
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

  const updateProfile = useCallback((updater: (prev: PlayerProfile) => PlayerProfile) => {
    setProfile((prev) => {
      const next = updater(prev);
      saveProfile(next);
      engineRef.current?.setProfile(next);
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

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new PaintballEngine(
      container,
      profileRef.current,
      'bursa_uludag',
      (snapshot) => setHud(snapshot),
      handleMatchComplete
    );
    engine.setLookSensitivity(sensRef.current);
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [handleMatchComplete]);

  const launchMatchWithLoading = useCallback((target: ArenaId) => {
    paintballAudio.unlock();
    if (loadingTimerRef.current !== null) {
      window.clearTimeout(loadingTimerRef.current);
      loadingTimerRef.current = null;
    }
    setSelectedArenaId(target);

    if (target === 'akdamar_van') {
      engineRef.current?.setArena(target);
      setLoadingArenaId(target);
      setLoadingProgress(18);
      window.requestAnimationFrame(() => setLoadingProgress(100));
      loadingTimerRef.current = window.setTimeout(() => {
        loadingTimerRef.current = null;
        setLoadingArenaId(null);
        setLoadingProgress(0);
        engineRef.current?.startMatch(target);
      }, 950);
      return;
    }

    setLoadingArenaId(null);
    engineRef.current?.startMatch(target);
  }, []);

  useEffect(() => {
    return () => {
      if (loadingTimerRef.current !== null) {
        window.clearTimeout(loadingTimerRef.current);
      }
    };
  }, []);

  // Quick Enter/Space start on main title menu
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Enter' && e.code !== 'Space') return;
      if (document.activeElement?.tagName === 'BUTTON') return;
      if (hud.gameState === 'TITLE_MENU' && !loadingArenaId) {
        e.preventDefault();
        launchMatchWithLoading(selectedArenaId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.gameState, selectedArenaId, loadingArenaId, launchMatchWithLoading]);

  const handleSelectArena = useCallback((id: ArenaId) => {
    setSelectedArenaId(id);
    engineRef.current?.setArena(id);
  }, []);

  const handleStartMatch = useCallback(
    (id?: ArenaId) => {
      const target = id ?? selectedArenaId;
      launchMatchWithLoading(target);
    },
    [selectedArenaId, launchMatchWithLoading]
  );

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
    engineRef.current?.togglePause();
  }, []);

  const handleReturnToTitle = useCallback(() => {
    setMenuInitialView('main');
    engineRef.current?.returnToTitle();
  }, []);

  const handleOpenShopFromEnd = useCallback(() => {
    setMenuInitialView('shop');
    engineRef.current?.returnToTitle();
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

  // Mobile FPS Touch Control Callbacks
  const handleMoveJoystick = useCallback((dx: number, dy: number) => {
    engineRef.current?.setMoveJoystick(dx, dy);
  }, []);

  const handleLookDelta = useCallback((dx: number, dy: number) => {
    engineRef.current?.addLookDelta(dx, dy);
  }, []);

  const handleTouchFire = useCallback((firing: boolean) => {
    engineRef.current?.setTouchFiring(firing);
  }, []);

  const handleToggleAds = useCallback(() => {
    engineRef.current?.toggleAds();
  }, []);

  const handleToggleCrouch = useCallback(() => {
    engineRef.current?.toggleCrouch();
  }, []);

  const handleTouchReload = useCallback(() => {
    engineRef.current?.triggerTouchReload();
  }, []);

  const handleTouchSlide = useCallback(() => {
    engineRef.current?.triggerTouchSlide();
  }, []);

  return (
    <main className="fixed inset-0 h-full w-full overflow-hidden bg-[#0A130E] touch-none select-none">
      {/* Isolated Full-Viewport 3D Three.js WebGL Mount */}
      <div ref={mountRef} className="block h-full w-full touch-none" />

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

      {/* Active First-Person HUD & Mobile FPS Touch Controls */}
      {hud.gameState !== 'TITLE_MENU' && (
        <>
          <GameHud
            hud={hud}
            muted={muted}
            onToggleMute={handleToggleMute}
            onTogglePause={handleTogglePause}
          />
          {hud.gameState === 'PLAYING' && (
            <TouchControls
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

      {/* Full-Screen Unaltered Original Akdamar Island Loading Screen */}
      {loadingArenaId === 'akdamar_van' && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end overflow-hidden bg-[#071018]">
          <img
            src="/assets/aistudio/yeni_sahne.jpg"
            alt="Akdamar Adası (Bahar)"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/15 to-transparent"
            aria-hidden="true"
          />
          <div className="relative z-10 mx-auto w-full max-w-3xl px-6 pb-8 sm:px-10 sm:pb-10">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-wide text-white leading-none drop-shadow">
                  AKDAMAR ADASI (BAHAR)
                </h2>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-200">
                  Van Gölü · Saha Hazırlanıyor...
                </p>
              </div>
              <span className="font-mono-num text-xs font-semibold text-sky-300">
                Yükleniyor
              </span>
            </div>
            <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-sky-400 transition-all duration-700 ease-out"
                style={{ width: `${loadingProgress}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
