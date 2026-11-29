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
import { TOURNAMENT_CUPS } from './game/botProfiles';
import { PaintballEngine } from './game/engine';
import { OnlineLobbyClient } from './game/onlineClient';
import {
  loadBotDifficulty,
  loadProfile,
  loadTournamentState,
  saveBotDifficulty,
  saveProfile,
  saveTournamentState,
} from './game/storage';
import {
  ArenaId,
  BotDifficulty,
  GameMode,
  HudSnapshot,
  MatchSummary,
  OnlineRoomState,
  PaintSkinId,
  PlayerProfile,
  TournamentState,
  TournamentTier,
  UpgradeLevels,
  WeaponId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  gameState: 'TITLE_MENU',
  arenaId: 'akdamar_van',
  gameMode: 'quick',
  botDifficulty: 'amateur',
  activeWeaponId: 'standard',
  playerTeam: 'blue',
  onlineHumanCount: 1,
  onlineBotCount: 7,
  tournamentRoundLabel: null,
  backfillNotice: null,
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

function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);
  return online;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PaintballEngine | null>(null);
  const onlineClientRef = useRef<OnlineLobbyClient | null>(null);

  const isOnline = useOnlineStatus();
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [selectedArenaId, setSelectedArenaId] = useState<ArenaId>('akdamar_van');
  const [menuInitialView, setMenuInitialView] = useState<MenuView>('main');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState<boolean>(() => paintballAudio.isMuted());
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>(() => loadBotDifficulty());
  const [tournamentState, setTournamentState] = useState<TournamentState | null>(() =>
    loadTournamentState()
  );
  const [activeMode, setActiveMode] = useState<GameMode>('quick');
  const [trialWeaponId, setTrialWeaponId] = useState<WeaponId>('standard');

  // Online Hybrid Lobby state
  const [onlineStatus, setOnlineStatus] = useState<
    'idle' | 'connecting' | 'lobby' | 'playing' | 'error'
  >('idle');
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomState | null>(null);
  const [onlineLocalSlotId, setOnlineLocalSlotId] = useState<string | null>(null);

  const [lookSensitivity, setLookSensitivity] = useState<number>(() => {
    try {
      const saved = window.localStorage.getItem('paintball_arena_sens');
      const parsed = saved ? parseFloat(saved) : 1.0;
      return Number.isFinite(parsed) && parsed >= 0.35 && parsed <= 2.0 ? parsed : 1.0;
    } catch {
      return 1.0;
    }
  });
  const [gameSpeed, setGameSpeed] = useState<number>(() => {
    try {
      const saved = window.localStorage.getItem('paintball_arena_speed');
      const parsed = saved ? parseFloat(saved) : 1.0;
      return Number.isFinite(parsed) && parsed >= 0.7 && parsed <= 1.4 ? parsed : 1.0;
    } catch {
      return 1.0;
    }
  });
  const [autoFire, setAutoFire] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('paintball_arena_autofire');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const profileRef = useRef(profile);
  profileRef.current = profile;
  const sensRef = useRef(lookSensitivity);
  sensRef.current = lookSensitivity;
  const speedRef = useRef(gameSpeed);
  speedRef.current = gameSpeed;
  const autoFireRef = useRef(autoFire);
  autoFireRef.current = autoFire;
  const botDiffRef = useRef(botDifficulty);
  botDiffRef.current = botDifficulty;
  const tournamentRef = useRef(tournamentState);
  tournamentRef.current = tournamentState;

  const updateProfile = useCallback((updater: (prev: PlayerProfile) => PlayerProfile) => {
    setProfile((prev) => {
      const next = updater(prev);
      saveProfile(next);
      engineRef.current?.setProfile(next);
      return next;
    });
  }, []);

  const updateTournament = useCallback((next: TournamentState | null) => {
    setTournamentState(next);
    saveTournamentState(next);
  }, []);

  const handleMatchComplete = useCallback(
    (summary: MatchSummary) => {
      const playerWon = summary.winner === summary.playerTeam;
      const wonCupTier =
        summary.gameMode === 'tournament' &&
        summary.tournamentTier &&
        summary.tournamentRoundIndex === 2 &&
        playerWon
          ? summary.tournamentTier
          : null;

      updateProfile((prev) => {
        const completed =
          playerWon && !prev.completedArenas.includes(summary.arenaId)
            ? [...prev.completedArenas, summary.arenaId]
            : prev.completedArenas;
        const nextTrophies = wonCupTier
          ? {
              ...prev.trophies,
              [wonCupTier]: (prev.trophies[wonCupTier] ?? 0) + 1,
            }
          : prev.trophies;
        return {
          ...prev,
          gold: prev.gold + summary.goldEarned,
          completedArenas: completed,
          totalEliminations: prev.totalEliminations + summary.playerEliminations,
          matchesWon: prev.matchesWon + (playerWon ? 1 : 0),
          trophies: nextTrophies,
        };
      });

      if (summary.gameMode === 'tournament' && summary.tournamentTier !== undefined) {
        const rIdx = summary.tournamentRoundIndex ?? 0;
        if (playerWon) {
          if (rIdx < 2) {
            updateTournament({
              tier: summary.tournamentTier,
              roundIndex: rIdx + 1,
              status: 'in_progress',
            });
          } else {
            updateTournament({
              tier: summary.tournamentTier,
              roundIndex: 2,
              status: 'won',
            });
          }
        } else {
          updateTournament({
            tier: summary.tournamentTier,
            roundIndex: rIdx,
            status: 'eliminated',
          });
        }
      }
    },
    [updateProfile, updateTournament]
  );

  // Mount unified Three.js 3D FPS engine once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new PaintballEngine(
      container,
      profileRef.current,
      'akdamar_van',
      (snapshot) => {
        setHud(snapshot);
      },
      handleMatchComplete
    );
    engine.setLookSensitivity(sensRef.current);
    engine.setGameSpeed(speedRef.current);
    engine.setAutoFire(autoFireRef.current);
    engine.setBotDifficulty(botDiffRef.current);
    engine.setOnlineHandlers({
      onLocalState: (state) => onlineClientRef.current?.sendPlayerState(state),
      onLocalFire: (fire) => onlineClientRef.current?.sendPlayerFire(fire),
      onScoreSync: (b, r, clk) => onlineClientRef.current?.sendScoreSync(b, r, clk),
    });
    engineRef.current = engine;

    const client = new OnlineLobbyClient({
      onStatusChange: (status, errMsg) => {
        setOnlineStatus(status);
        setOnlineError(errMsg ?? null);
      },
      onRoomUpdate: (room, localSlotId) => {
        setOnlineRoom(room);
        setOnlineLocalSlotId(localSlotId);
      },
      onMatchStart: (room, localSlotId) => {
        setActiveMode('online_hybrid');
        setSelectedArenaId(room.arenaId);
        engineRef.current?.startMatch(room.arenaId, {
          mode: 'online_hybrid',
          botDifficulty: room.botDifficulty,
          onlineSlots: room.slots,
          localSlotId,
          initialBlueScore: room.blueScore,
          initialRedScore: room.redScore,
          initialClockSec: room.matchClockSec,
        });
      },
      onBackfillJoin: (slot, replacedBotName) => {
        engineRef.current?.applyRemoteBackfillJoin(slot, replacedBotName);
      },
      onBackfillLeave: (slot, departedName) => {
        engineRef.current?.applyRemoteBackfillLeave(slot, departedName);
      },
      onRemoteState: (msg) => {
        engineRef.current?.applyRemotePlayerState(msg);
      },
      onRemoteFire: (msg) => {
        engineRef.current?.applyRemotePlayerFire(msg);
      },
    });
    onlineClientRef.current = client;

    return () => {
      client.disconnect();
      onlineClientRef.current = null;
      engine.destroy();
      engineRef.current = null;
    };
  }, [handleMatchComplete]);

  const handleSelectArena = useCallback((id: ArenaId) => {
    setSelectedArenaId(id);
    engineRef.current?.setArena(id);
  }, []);

  const handleChangeBotDifficulty = useCallback((diff: BotDifficulty) => {
    setBotDifficulty(diff);
    saveBotDifficulty(diff);
    engineRef.current?.setBotDifficulty(diff);
  }, []);

  const handleChangePlayerName = useCallback(
    (name: string) => {
      updateProfile((prev) => ({
        ...prev,
        playerName: name.slice(0, 18),
      }));
    },
    [updateProfile]
  );

  const handleStartMatch = useCallback(
    (id?: ArenaId) => {
      paintballAudio.unlock();
      onlineClientRef.current?.disconnect();
      setOnlineStatus('idle');
      setOnlineRoom(null);
      const target = id ?? selectedArenaId;
      setSelectedArenaId(target);
      setActiveMode('quick');
      engineRef.current?.startMatch(target, {
        mode: 'quick',
        botDifficulty: botDiffRef.current,
      });
    },
    [selectedArenaId]
  );

  const handleStartTraining = useCallback(
    (arenaId: ArenaId, weaponId: WeaponId, diff: BotDifficulty) => {
      paintballAudio.unlock();
      onlineClientRef.current?.disconnect();
      setOnlineStatus('idle');
      setOnlineRoom(null);
      setSelectedArenaId(arenaId);
      setBotDifficulty(diff);
      saveBotDifficulty(diff);
      setTrialWeaponId(weaponId);
      setActiveMode('training');
      engineRef.current?.startMatch(arenaId, {
        mode: 'training',
        botDifficulty: diff,
        trialWeaponId: weaponId,
      });
    },
    []
  );

  const handleSelectTrialWeapon = useCallback((weaponId: WeaponId) => {
    setTrialWeaponId(weaponId);
    engineRef.current?.setTrialWeapon(weaponId);
  }, []);

  const handleStartTournament = useCallback(
    (tier: TournamentTier, resumeExisting: boolean) => {
      paintballAudio.unlock();
      onlineClientRef.current?.disconnect();
      setOnlineStatus('idle');
      setOnlineRoom(null);

      const cup = TOURNAMENT_CUPS[tier];
      const existing = tournamentRef.current;
      const roundIdx =
        resumeExisting && existing && existing.tier === tier && existing.status === 'in_progress'
          ? existing.roundIndex
          : 0;
      const nextState: TournamentState = {
        tier,
        roundIndex: roundIdx,
        status: 'in_progress',
      };
      updateTournament(nextState);
      const roundArena = cup.arenas[roundIdx];
      setSelectedArenaId(roundArena);
      setActiveMode('tournament');
      engineRef.current?.startMatch(roundArena, {
        mode: 'tournament',
        botDifficulty: cup.difficulty,
        tournamentTier: tier,
        tournamentRoundIndex: roundIdx,
      });
    },
    [updateTournament]
  );

  const handleNextTournamentRound = useCallback(() => {
    const cur = tournamentRef.current;
    if (!cur || cur.status !== 'in_progress') return;
    handleStartTournament(cur.tier, true);
  }, [handleStartTournament]);

  const handleJoinOnlineLobby = useCallback(
    (arenaId: ArenaId) => {
      paintballAudio.unlock();
      setSelectedArenaId(arenaId);
      setOnlineError(null);
      onlineClientRef.current?.joinMatchmaking({
        arenaId,
        botDifficulty: botDiffRef.current,
        playerName: profileRef.current.playerName || 'Kaptan',
        weaponId: profileRef.current.equippedWeapon,
        skinId: profileRef.current.equippedSkin,
      });
    },
    []
  );

  const handleStartOnlineNow = useCallback(() => {
    onlineClientRef.current?.startNow();
  }, []);

  const handleLeaveOnlineLobby = useCallback(() => {
    onlineClientRef.current?.disconnect();
    setOnlineStatus('idle');
    setOnlineRoom(null);
    setOnlineLocalSlotId(null);
    setOnlineError(null);
  }, []);

  const handleRestartCurrent = useCallback(() => {
    if (activeMode === 'training') {
      handleStartTraining(selectedArenaId, trialWeaponId, botDiffRef.current);
      return;
    }
    if (activeMode === 'tournament' && tournamentRef.current) {
      handleStartTournament(tournamentRef.current.tier, false);
      return;
    }
    handleStartMatch(selectedArenaId);
  }, [activeMode, selectedArenaId, trialWeaponId, handleStartTraining, handleStartTournament, handleStartMatch]);

  // Quick Enter/Space start on main title menu
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Enter' && e.code !== 'Space') return;
      const tag = document.activeElement?.tagName;
      if (
        tag === 'BUTTON' ||
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'LABEL' ||
        tag === 'SELECT'
      ) {
        return;
      }
      if (hud.gameState === 'TITLE_MENU' && menuInitialView === 'main') {
        e.preventDefault();
        handleStartMatch(selectedArenaId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.gameState, menuInitialView, selectedArenaId, handleStartMatch]);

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

  const handleChangeGameSpeed = useCallback((val: number) => {
    setGameSpeed(val);
    engineRef.current?.setGameSpeed(val);
    try {
      window.localStorage.setItem('paintball_arena_speed', String(val));
    } catch {
      // ignore
    }
  }, []);

  const handleToggleAutoFire = useCallback(() => {
    setAutoFire((prev) => {
      const next = !prev;
      engineRef.current?.setAutoFire(next);
      try {
        window.localStorage.setItem('paintball_arena_autofire', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleReturnToTitle = useCallback(() => {
    onlineClientRef.current?.disconnect();
    setOnlineStatus('idle');
    setOnlineRoom(null);
    setOnlineLocalSlotId(null);
    setMenuInitialView('main');
    engineRef.current?.returnToTitle();
  }, []);

  const handleOpenShopFromEnd = useCallback(() => {
    onlineClientRef.current?.disconnect();
    setOnlineStatus('idle');
    setOnlineRoom(null);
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

  // Mobile Touch Control Callbacks
  const handleMoveJoystick = useCallback((dx: number, dy: number) => {
    engineRef.current?.setMoveJoystick(dx, dy);
  }, []);

  const handleLookDelta = useCallback((dx: number, dy: number) => {
    engineRef.current?.addLookDelta(dx, dy);
  }, []);

  const handleStageTapAim = useCallback((clientX: number, clientY: number, active: boolean) => {
    if (active) {
      engineRef.current?.tapAimAndShoot(clientX, clientY);
    }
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
      {/* Full-Viewport 3D Three.js WebGL Mount */}
      <div ref={mountRef} className="block h-full w-full touch-none" />

      {/* Main Menu, Hybrid Lobby, Offline Tournament/Training, Level Selector & Shop Overlay */}
      {hud.gameState === 'TITLE_MENU' && (
        <TitleOverlay
          key={menuInitialView}
          initialView={menuInitialView}
          arenaId={selectedArenaId}
          profile={profile}
          muted={muted}
          isOnline={isOnline}
          botDifficulty={botDifficulty}
          tournamentState={tournamentState}
          onlineStatus={onlineStatus}
          onlineError={onlineError}
          onlineRoom={onlineRoom}
          onlineLocalSlotId={onlineLocalSlotId}
          onSelectArena={handleSelectArena}
          onChangeBotDifficulty={handleChangeBotDifficulty}
          onChangePlayerName={handleChangePlayerName}
          onStartMatch={handleStartMatch}
          onStartTraining={handleStartTraining}
          onStartTournament={handleStartTournament}
          onJoinOnlineLobby={handleJoinOnlineLobby}
          onStartOnlineNow={handleStartOnlineNow}
          onLeaveOnlineLobby={handleLeaveOnlineLobby}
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
          />
          {hud.gameState === 'PLAYING' && (
            <TouchControls
              isPhotoStage={false}
              ammo={hud.playerAmmo}
              maxAmmo={hud.playerMaxAmmo}
              reloadProgress={hud.playerReloadProgress}
              slideReady={hud.playerSlideReady}
              playerAlive={hud.playerAlive}
              isAiming={hud.isAiming}
              isCrouching={hud.isCrouching}
              autoFire={autoFire}
              onMoveJoystick={handleMoveJoystick}
              onLookDelta={handleLookDelta}
              onTouchFire={handleTouchFire}
              onStageTapAim={handleStageTapAim}
              onToggleAds={handleToggleAds}
              onToggleCrouch={handleToggleCrouch}
              onToggleAutoFire={handleToggleAutoFire}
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
        gameSpeed={gameSpeed}
        autoFire={autoFire}
        botDifficulty={botDifficulty}
        onChangeSensitivity={handleChangeSensitivity}
        onChangeGameSpeed={handleChangeGameSpeed}
        onToggleAutoFire={handleToggleAutoFire}
        onChangeBotDifficulty={handleChangeBotDifficulty}
        onSelectTrialWeapon={handleSelectTrialWeapon}
        onResume={handleTogglePause}
        onRestart={handleRestartCurrent}
        onNextArena={(nextId) => handleStartMatch(nextId)}
        onNextTournamentRound={handleNextTournamentRound}
        onOpenShop={handleOpenShopFromEnd}
        onReturnToTitle={handleReturnToTitle}
      />
    </main>
  );
}
