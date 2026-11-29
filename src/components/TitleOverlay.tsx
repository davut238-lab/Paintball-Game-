import React, { useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  Coins,
  Crosshair,
  Globe,
  Map,
  ShoppingBag,
  Trophy,
  User,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import {
  ARENA_LIST,
  ARENAS,
  MAX_UPGRADE_LEVEL,
  PAINT_SKIN_LIST,
  WEAPONS,
  WEAPON_LIST,
  getUpgradeCost,
  getUpgradedHopper,
} from '../game/arenas';
import {
  BOT_DIFFICULTY_LIST,
  BOT_DIFFICULTY_PROFILES,
  TOURNAMENT_CUP_LIST,
  TOURNAMENT_CUPS,
  TOURNAMENT_ROUND_LABELS,
} from '../game/botProfiles';
import {
  ArenaId,
  BotDifficulty,
  OnlineRoomState,
  PaintSkinId,
  PlayerProfile,
  TournamentState,
  TournamentTier,
  UpgradeLevels,
  WeaponId,
} from '../game/types';

export type MenuView = 'main' | 'levels' | 'shop' | 'online_lobby' | 'offline_hub';

interface TitleOverlayProps {
  initialView: MenuView;
  arenaId: ArenaId;
  profile: PlayerProfile;
  muted: boolean;
  isOnline: boolean;
  botDifficulty: BotDifficulty;
  tournamentState: TournamentState | null;
  onlineStatus: 'idle' | 'connecting' | 'lobby' | 'playing' | 'error';
  onlineError: string | null;
  onlineRoom: OnlineRoomState | null;
  onlineLocalSlotId: string | null;
  onSelectArena: (id: ArenaId) => void;
  onChangeBotDifficulty: (diff: BotDifficulty) => void;
  onChangePlayerName: (name: string) => void;
  onStartMatch: (id?: ArenaId) => void;
  onStartTraining: (arenaId: ArenaId, weaponId: WeaponId, diff: BotDifficulty) => void;
  onStartTournament: (tier: TournamentTier, resumeExisting: boolean) => void;
  onJoinOnlineLobby: (arenaId: ArenaId) => void;
  onStartOnlineNow: () => void;
  onLeaveOnlineLobby: () => void;
  onBuyUpgrade: (key: keyof UpgradeLevels) => void;
  onSelectOrBuySkin: (id: PaintSkinId) => void;
  onSelectOrBuyWeapon: (id: WeaponId) => void;
  onToggleMute: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  initialView,
  arenaId,
  profile,
  muted,
  isOnline,
  botDifficulty,
  tournamentState,
  onlineStatus,
  onlineError,
  onlineRoom,
  onlineLocalSlotId,
  onSelectArena,
  onChangeBotDifficulty,
  onChangePlayerName,
  onStartMatch,
  onStartTraining,
  onStartTournament,
  onJoinOnlineLobby,
  onStartOnlineNow,
  onLeaveOnlineLobby,
  onBuyUpgrade,
  onSelectOrBuySkin,
  onSelectOrBuyWeapon,
  onToggleMute,
}) => {
  const [view, setView] = useState<MenuView>(initialView);
  const [shopTab, setShopTab] = useState<'upgrades' | 'skins' | 'weapons'>('upgrades');
  const [offlineTab, setOfflineTab] = useState<'tournament' | 'training'>('tournament');
  const [trialWeaponId, setTrialWeaponId] = useState<WeaponId>(profile.equippedWeapon);

  const activeArena = ARENA_LIST.find((a) => a.id === arenaId) ?? ARENA_LIST[0];
  const equippedWeapon = WEAPONS[profile.equippedWeapon] ?? WEAPONS.standard;
  const hopperSize = getUpgradedHopper(profile.upgrades);
  const diffProfile = BOT_DIFFICULTY_PROFILES[botDifficulty];
  const totalTrophies = profile.trophies.bronze + profile.trophies.silver + profile.trophies.gold;

  const handleBackToMain = () => {
    if (view === 'online_lobby' && (onlineStatus === 'lobby' || onlineStatus === 'connecting')) {
      onLeaveOnlineLobby();
    }
    setView('main');
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between bg-[radial-gradient(ellipse_at_center,rgba(7,14,10,0.88)_0%,rgba(7,14,10,0.68)_58%,rgba(7,14,10,0.88)_100%)] overflow-y-auto">
      {/* Top Bar: Back + Gold + Trophies + Offline Notice + Sound Mute */}
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2 px-4 pt-4 sm:px-8 sm:pt-5">
        <div className="flex items-center gap-2.5 flex-wrap">
          {view !== 'main' && (
            <button
              type="button"
              onClick={handleBackToMain}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0F1B14]/92 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Geri</span>
            </button>
          )}
          <div className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-amber-400/25 bg-[#0F1B14]/92 px-3.5 py-2">
            <Coins className="h-4 w-4 text-amber-400" />
            <span className="font-mono-num text-sm font-bold text-amber-300">
              {profile.gold}
            </span>
            <span className="text-xs text-slate-400">Altın</span>
            <span className="text-slate-600">·</span>
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono-num text-xs font-bold text-slate-200">
              {totalTrophies} Kupa
            </span>
          </div>
          {!isOnline && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <WifiOff className="h-3.5 w-3.5" />
              <span>Çevrimdışı</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-[#0F1B14]/92 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          {muted ? (
            <VolumeX className="h-4 w-4 text-slate-400" />
          ) : (
            <Volume2 className="h-4 w-4 text-sky-400" />
          )}
          <span className="hidden sm:inline">{muted ? 'Ses Kapalı' : 'Ses Açık'}</span>
        </button>
      </div>

      {/* Main Content Area */}
      {view === 'main' && (
        <div className="relative z-10 mx-auto my-auto flex w-full max-w-2xl flex-col items-center px-4 sm:px-5 py-2 text-center">
          {/* Bespoke inline SVG Title Lockup: PAINTBALL ARENA */}
          <div className="mb-2.5 sm:mb-3 flex w-full justify-center">
            <svg
              viewBox="0 0 492 116"
              className="mx-auto block w-full max-w-[350px] sm:max-w-[400px] h-auto overflow-visible"
              role="img"
              aria-label="Paintball Arena"
            >
              <g opacity="0.95">
                <path
                  d="M28 52 C14 38, 22 14, 44 18 C54 6, 78 10, 76 28 C94 30, 96 54, 80 62 C86 80, 62 92, 48 78 C32 88, 12 74, 28 52 Z"
                  fill="#0EA5E9"
                />
                <circle cx="14" cy="24" r="5" fill="#7DD3FC" />
                <circle cx="96" cy="20" r="4" fill="#38BDF8" />
                <path
                  d="M72 64 C84 54, 102 64, 96 80 C108 88, 98 104, 82 98 C72 108, 54 96, 62 82 C54 74, 62 62, 72 64 Z"
                  fill="#EF4444"
                />
                <circle cx="110" cy="70" r="3.5" fill="#FCA5A5" />
                <path d="M42 40 Q56 30 70 40 L67 60 Q56 68 45 60 Z" fill="#070E0A" />
                <path d="M46 44 Q56 39 66 44 L64 52 Q56 54 48 52 Z" fill="#E0F2FE" />
              </g>

              <text
                x="116"
                y="62"
                fill="#F8FAFC"
                fontFamily="Barlow Condensed, sans-serif"
                fontWeight="800"
                fontSize="58"
                letterSpacing="1.2"
              >
                PAINTBALL ARENA
              </text>
              <rect x="118" y="74" width="54" height="4" rx="2" fill="#0EA5E9" />
              <rect x="178" y="74" width="24" height="4" rx="2" fill="#EF4444" />
              <text
                x="212"
                y="81"
                fill="#94A3B8"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontWeight="600"
                fontSize="13"
                letterSpacing="0.6"
              >
                3D BİRİNCİ ŞAHIS · 4v4 TAKIM SAVAŞI
              </text>
            </svg>
          </div>

          {/* Featured Arena Selector */}
          <div className="mb-3 w-full max-w-2xl">
            <div className="mb-1.5 flex items-center justify-between px-0.5 text-xs text-slate-300">
              <span className="font-semibold text-white">Arena Seçimi</span>
              <span className="text-slate-400">
                {equippedWeapon.name} · <span className="font-mono-num">{hopperSize} Mermi</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
              {(
                [
                  {
                    id: 'bursa_uludag' as ArenaId,
                    title: 'Uludağ (Kış)',
                    meta: 'Kayak Merkezi · Kar Siperleri',
                    image: '/assets/aistudio/uludag_sahne.jpg',
                    fallbackBg: 'from-sky-900 via-slate-800 to-slate-900',
                  },
                  {
                    id: 'akdamar_van' as ArenaId,
                    title: 'Akdamar Adası',
                    meta: '360° Panorama · Van Gölü',
                    image: '/assets/aistudio/Gemini_Generated_Image_gyiqifgyiqifgyiq_697d3f39.jpeg',
                    fallbackBg: 'from-cyan-900 via-stone-800 to-rose-950',
                  },
                ] as const
              ).map((card) => {
                const isSelected = arenaId === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => onSelectArena(card.id)}
                    aria-pressed={isSelected}
                    className={`group relative flex h-24 sm:h-28 w-full flex-col justify-end overflow-hidden rounded-xl border text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      isSelected
                        ? 'border-sky-400 ring-1 ring-sky-400/60 bg-slate-900'
                        : 'border-white/15 bg-slate-900/90 hover:border-white/35'
                    }`}
                  >
                    <div
                      className={`absolute inset-0 bg-gradient-to-br ${card.fallbackBg}`}
                      aria-hidden="true"
                    />
                    <img
                      src={card.image}
                      alt={card.title}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15"
                      aria-hidden="true"
                    />
                    <div className="relative z-10 flex items-end justify-between gap-2 p-2.5">
                      <div className="min-w-0">
                        <div className="font-display text-lg sm:text-xl font-extrabold tracking-wide text-white leading-tight truncate">
                          {card.title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-200/90 truncate">
                          {card.meta}
                        </div>
                      </div>
                      {isSelected && (
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-400 text-slate-950">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {arenaId !== 'bursa_uludag' && arenaId !== 'akdamar_van' && (
              <div className="mt-1.5 text-xs text-sky-300">
                Seçili Harita: <span className="font-semibold text-white">{activeArena.name}</span> · {activeArena.difficultyLabel}
              </div>
            )}
          </div>

          {/* Smart AI Difficulty Selector (Çaylak · Amatör · Turnuva Pro) */}
          <div className="mb-3.5 w-full max-w-2xl rounded-xl border border-white/10 bg-[#0D1812]/90 px-3.5 py-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-left">
                <div className="text-xs font-semibold text-white">
                  Akıllı Bot Profili · <span className="text-sky-400">{diffProfile.accuracyLabel}</span>
                </div>
                <div className="text-[11px] text-slate-400">{diffProfile.shortDesc}</div>
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-white/[0.04] p-1 border border-white/10 shrink-0">
                {BOT_DIFFICULTY_LIST.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeBotDifficulty(item.id)}
                    className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      botDifficulty === item.id
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Primary Action Row: Quick Play + Hybrid Online Lobby */}
          <div className="mx-auto grid w-full max-w-lg grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onStartMatch(arenaId)}
              className="min-h-[52px] rounded-xl bg-sky-500 px-6 py-2.5 font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-slate-950 transition-transform duration-150 hover:bg-sky-400 active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              HIZLI OYNA
            </button>

            <button
              type="button"
              onClick={() => setView('online_lobby')}
              className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/18 px-5 py-2.5 text-sm font-bold text-emerald-200 transition-colors hover:bg-emerald-500/28 active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              <Globe className="h-4 w-4 text-emerald-300 shrink-0" />
              <span>Online Hibrit Lobi</span>
            </button>
          </div>

          {/* Secondary Menu Navigation: Çevrimdışı Turnuva & Antrenman · Tüm Haritalar · Mağaza */}
          <div className="mx-auto mt-2.5 grid w-full max-w-lg grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setView('offline_hub')}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/30 bg-[#0F1B14]/90 px-3 py-2 text-xs sm:text-sm font-semibold text-amber-200 transition-colors hover:border-amber-400/55 hover:bg-amber-950/35 whitespace-nowrap cursor-pointer"
            >
              <Trophy className="h-4 w-4 text-amber-400 shrink-0" />
              <span className="truncate">Turnuva &amp; Dene</span>
            </button>

            <button
              type="button"
              onClick={() => setView('levels')}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0F1B14]/90 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-100 transition-colors hover:border-white/30 hover:bg-[#15261D] whitespace-nowrap cursor-pointer"
            >
              <Map className="h-4 w-4 text-sky-400 shrink-0" />
              <span className="truncate">Tüm Haritalar</span>
            </button>

            <button
              type="button"
              onClick={() => setView('shop')}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0F1B14]/90 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-100 transition-colors hover:border-white/30 hover:bg-[#15261D] whitespace-nowrap cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 text-amber-400 shrink-0" />
              <span className="truncate">Mağaza</span>
            </button>
          </div>
        </div>
      )}

      {/* Hybrid Online Lobby View (Real WebSocket Backfill < 6s) */}
      {view === 'online_lobby' && (
        <div className="relative z-10 mx-auto w-full max-w-3xl px-4 sm:px-6 flex-1 min-h-0 flex flex-col justify-center py-3">
          <div className="rounded-2xl border border-white/12 bg-[#0B1510]/96 p-5 sm:p-6 max-h-[82vh] flex flex-col overflow-y-auto">
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3.5">
              <div>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-wide text-white leading-none">
                  HİBRİT ONLİNE LOBİ
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Boş yerler 6 saniye içinde akıllı botlarla dolar · Gerçek oyuncular bağlandıkça anında botların yerini alır
                </p>
              </div>
              {onlineRoom && onlineStatus === 'lobby' && (
                <div className="text-right shrink-0">
                  <div className="text-[11px] text-slate-400">Maç Başlangıcı</div>
                  <div className="font-mono-num text-2xl font-extrabold text-emerald-400 leading-none">
                    {onlineRoom.countdownSec} sn
                  </div>
                </div>
              )}
            </div>

            {!isOnline ? (
              <div className="rounded-xl border border-amber-400/30 bg-amber-950/25 p-5 text-center">
                <WifiOff className="mx-auto h-8 w-8 text-amber-400" />
                <div className="mt-2 text-base font-bold text-white">İnternet Bağlantısı Bulunamadı</div>
                <p className="mt-1 text-xs text-slate-300">
                  Yolculukta veya çevrimdışıyken kupa turnuvalarına katılabilir ve tüm silahları ücretsiz deneyebilirsin.
                </p>
                <button
                  type="button"
                  onClick={() => setView('offline_hub')}
                  className="mt-4 min-h-[44px] rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
                >
                  Çevrimdışı Turnuva &amp; Antrenmana Geç
                </button>
              </div>
            ) : (
              <>
                {/* Player Callsign & Arena Selector before joining */}
                {onlineStatus !== 'lobby' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Oyuncu Adı
                      </label>
                      <input
                        type="text"
                        maxLength={18}
                        value={profile.playerName}
                        onChange={(e) => onChangePlayerName(e.target.value)}
                        placeholder="Oyuncu adın"
                        className="w-full min-h-[42px] rounded-xl border border-white/15 bg-white/[0.04] px-3.5 text-sm text-white focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Harita
                      </label>
                      <select
                        value={arenaId}
                        onChange={(e) => onSelectArena(e.target.value as ArenaId)}
                        className="w-full min-h-[42px] rounded-xl border border-white/15 bg-[#0F1B14] px-3 text-sm text-white focus:border-sky-400 focus:outline-none"
                      >
                        {ARENA_LIST.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {onlineError && (
                  <div className="mb-3 rounded-xl border border-red-400/35 bg-red-950/30 px-4 py-2.5 text-xs text-red-200 flex items-center justify-between gap-3">
                    <span>{onlineError}</span>
                    <button
                      type="button"
                      onClick={() => setView('offline_hub')}
                      className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap cursor-pointer"
                    >
                      Çevrimdışı Oyna
                    </button>
                  </div>
                )}

                {/* Live 4v4 Team Roster (Real Players + Auto-Backfill Bots) */}
                {onlineRoom ? (
                  <div className="mb-4">
                    <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
                      <span>
                        Oda: <span className="font-mono-num text-white">{onlineRoom.roomId}</span> ·{' '}
                        {ARENAS[onlineRoom.arenaId]?.name ?? onlineRoom.arenaId}
                      </span>
                      <span className="font-mono-num text-emerald-300">
                        {onlineRoom.slots.filter((s) => s.kind === 'human').length} Oyuncu ·{' '}
                        {onlineRoom.slots.filter((s) => s.kind === 'bot').length} Bot Yedek
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(['blue', 'red'] as const).map((team) => (
                        <div
                          key={team}
                          className={`rounded-xl border p-3 ${
                            team === 'blue'
                              ? 'border-sky-400/25 bg-sky-950/20'
                              : 'border-red-400/25 bg-red-950/20'
                          }`}
                        >
                          <div
                            className={`mb-2 text-xs font-bold uppercase tracking-wider ${
                              team === 'blue' ? 'text-sky-300' : 'text-red-300'
                            }`}
                          >
                            {team === 'blue' ? 'Mavi Takım (4)' : 'Kırmızı Takım (4)'}
                          </div>
                          <div className="space-y-1.5">
                            {onlineRoom.slots
                              .filter((s) => s.team === team)
                              .map((slot) => {
                                const isYou = slot.slotId === onlineLocalSlotId;
                                const isHuman = slot.kind === 'human';
                                return (
                                  <div
                                    key={slot.slotId}
                                    className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                                      isYou
                                        ? 'bg-sky-500/20 border border-sky-400/45 text-white'
                                        : 'bg-black/30 border border-white/8 text-slate-200'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      {isHuman ? (
                                        <User className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                                      ) : (
                                        <Bot className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                      )}
                                      <span className="font-semibold truncate">
                                        {slot.name} {isYou ? '(Sen)' : ''}
                                      </span>
                                    </div>
                                    <span
                                      className={`text-[11px] shrink-0 ${
                                        isHuman ? 'text-emerald-300 font-semibold' : 'text-slate-400'
                                      }`}
                                    >
                                      {isHuman ? 'Oyuncu' : 'Bot Yedek'}
                                    </span>
                                  </div>
                                );
                              })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="mb-4 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs text-slate-300 space-y-1.5">
                    <div className="font-semibold text-white">Hibrit Backfill Nasıl Çalışır?</div>
                    <p className="text-slate-400">
                      1. Eşleştirme en fazla 6 saniye sürer — açık kalan 4v4 yerleri {diffProfile.label} seviye akıllı botlarla tamamlanır.
                    </p>
                    <p className="text-slate-400">
                      2. Başka bir oyuncu maça bağlandığında sistem anında bir botu çıkarıp gerçek oyuncuyu sahaya alır.
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  {onlineStatus === 'lobby' ? (
                    <>
                      <button
                        type="button"
                        onClick={onStartOnlineNow}
                        className="min-h-[46px] flex-1 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 whitespace-nowrap cursor-pointer"
                      >
                        Beklemeden Başlat (Botlarla Doldur)
                      </button>
                      <button
                        type="button"
                        onClick={onLeaveOnlineLobby}
                        className="min-h-[46px] rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10 whitespace-nowrap cursor-pointer"
                      >
                        Lobiden Ayrıl
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={onlineStatus === 'connecting'}
                      onClick={() => onJoinOnlineLobby(arenaId)}
                      className="min-h-[48px] w-full rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                    >
                      {onlineStatus === 'connecting'
                        ? 'Hibrit Lobiye Bağlanılıyor...'
                        : 'Oyuncu Ara (Maks. 6 sn)'}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Offline Training & Cup Tournament Hub */}
      {view === 'offline_hub' && (
        <div className="relative z-10 mx-auto w-full max-w-3xl px-4 sm:px-6 flex-1 min-h-0 flex flex-col justify-center py-3">
          <div className="rounded-2xl border border-white/12 bg-[#0B1510]/96 p-5 sm:p-6 max-h-[82vh] flex flex-col">
            <div className="mb-4 flex flex-col items-center gap-3 text-center">
              <div>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-wide text-white leading-none">
                  ÇEVRİMDIŞI TURNUVA &amp; ANTRENMAN
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  İnternet bağlantısı gerekmez · Kupa kazan veya tüm silahları ücretsiz test et
                </p>
              </div>

              <div className="grid w-full max-w-md grid-cols-2 gap-1 rounded-xl bg-white/[0.05] p-1 border border-white/10">
                <button
                  type="button"
                  onClick={() => setOfflineTab('tournament')}
                  className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    offlineTab === 'tournament'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Trophy className="h-3.5 w-3.5" />
                  <span>Kupa Turnuvası</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOfflineTab('training')}
                  className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    offlineTab === 'training'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  <span>Silah Deneme</span>
                </button>
              </div>
            </div>

            <div className="scroll-panel overflow-y-auto pr-1">
              {offlineTab === 'tournament' && (
                <div className="space-y-3">
                  {/* Trophy Cabinet Summary Line */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/20 bg-amber-950/20 px-4 py-2.5 text-xs">
                    <span className="font-semibold text-amber-200">Kupa Koleksiyonun</span>
                    <span className="font-mono-num text-slate-200">
                      Bronz: {profile.trophies.bronze} · Gümüş: {profile.trophies.silver} · Altın: {profile.trophies.gold}
                    </span>
                  </div>

                  {/* Active Tournament Resume Banner */}
                  {tournamentState && tournamentState.status === 'in_progress' && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-sky-400/45 bg-sky-950/30 p-4">
                      <div>
                        <div className="text-xs font-semibold text-sky-300">
                          Devam Eden Turnuva · {TOURNAMENT_ROUND_LABELS[tournamentState.roundIndex]}
                        </div>
                        <div className="text-base font-bold text-white">
                          {TOURNAMENT_CUPS[tournamentState.tier].name}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-300">
                          Sıradaki Harita:{' '}
                          {ARENAS[TOURNAMENT_CUPS[tournamentState.tier].arenas[tournamentState.roundIndex]]?.name}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onStartTournament(tournamentState.tier, true)}
                        className="min-h-[44px] rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 whitespace-nowrap cursor-pointer"
                      >
                        Tura Devam Et
                      </button>
                    </div>
                  )}

                  {/* 3 Trophy Tiers */}
                  {TOURNAMENT_CUP_LIST.map((cup) => {
                    const wonCount = profile.trophies[cup.tier];
                    const cupDiff = BOT_DIFFICULTY_PROFILES[cup.difficulty];
                    const accent =
                      cup.tier === 'gold'
                        ? 'text-amber-300 border-amber-400/35'
                        : cup.tier === 'silver'
                          ? 'text-slate-200 border-slate-300/30'
                          : 'text-orange-300 border-orange-400/30';
                    return (
                      <div
                        key={cup.tier}
                        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border bg-white/[0.03] p-4 ${accent}`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Trophy className="h-4 w-4 shrink-0" />
                            <span className="text-base font-bold text-white">{cup.name}</span>
                            {wonCount > 0 && (
                              <span className="font-mono-num text-xs text-emerald-400">
                                · {wonCount}x Kazanıldı
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-xs text-slate-300">
                            {cupDiff.label} ({cupDiff.accuracyLabel}) · Hedef {cup.targetScore} Puan · Şampiyonluk +{cup.championGoldBonus} Altın
                          </div>
                          <div className="mt-1 text-[11px] text-slate-400">
                            1. {ARENAS[cup.arenas[0]].name} → 2. {ARENAS[cup.arenas[1]].name} → 3. {ARENAS[cup.arenas[2]].name}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onStartTournament(cup.tier, false)}
                          className="min-h-[44px] rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Turnuvaya Başla
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {offlineTab === 'training' && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Antrenman Haritası
                      </label>
                      <select
                        value={arenaId}
                        onChange={(e) => onSelectArena(e.target.value as ArenaId)}
                        className="w-full min-h-[42px] rounded-xl border border-white/15 bg-[#0F1B14] px-3 text-sm text-white focus:border-emerald-400 focus:outline-none"
                      >
                        {ARENA_LIST.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Bot Zorluğu
                      </label>
                      <div className="grid grid-cols-3 gap-1 rounded-xl bg-white/[0.04] p-1 border border-white/10">
                        {BOT_DIFFICULTY_LIST.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => onChangeBotDifficulty(d.id)}
                            className={`min-h-[34px] rounded-lg px-2 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              botDifficulty === d.id
                                ? 'bg-emerald-400 text-slate-950'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">
                        Denenecek Silahı Seç (Tüm Silahlar Ücretsiz)
                      </span>
                      <span className="text-emerald-300">
                        {WEAPONS[trialWeaponId]?.name}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {WEAPON_LIST.map((weapon) => {
                        const selected = trialWeaponId === weapon.id;
                        const owned = profile.unlockedWeapons.includes(weapon.id);
                        return (
                          <button
                            key={weapon.id}
                            type="button"
                            onClick={() => setTrialWeaponId(weapon.id)}
                            className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                              selected
                                ? 'border-emerald-400/70 bg-emerald-950/35'
                                : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-white truncate">
                                {weapon.name}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {weapon.shortDesc}
                              </div>
                            </div>
                            <span
                              className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                                owned ? 'text-slate-400' : 'text-emerald-300'
                              }`}
                            >
                              {owned ? 'Sende Var' : 'Ücretsiz Dene'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartTraining(arenaId, trialWeaponId, botDifficulty)}
                    className="min-h-[48px] w-full rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap cursor-pointer"
                  >
                    Antrenmana Başla ({WEAPONS[trialWeaponId]?.name})
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Level Selector View */}
      {view === 'levels' && (
        <div className="relative z-10 mx-auto w-full max-w-3xl px-4 sm:px-6 flex-1 min-h-0 flex flex-col justify-center py-3">
          <div className="rounded-2xl border border-white/12 bg-[#0B1510]/96 p-5 sm:p-6 max-h-[78vh] flex flex-col">
            <div className="mb-4 flex flex-col items-center text-center">
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-wide text-white leading-none">
                BÖLÜM SEÇ
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Zorluk arttıkça maç sonu altın ödülü büyür ·{' '}
                <span className="font-mono-num text-slate-300">
                  {profile.completedArenas.length}/{ARENA_LIST.length} Tamamlandı
                </span>
              </p>
            </div>

            <div className="scroll-panel overflow-y-auto space-y-2.5 pr-1">
              {ARENA_LIST.map((arena) => {
                const selected = arena.id === arenaId;
                const done = profile.completedArenas.includes(arena.id);
                return (
                  <div
                    key={arena.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                      selected
                        ? 'border-sky-400/60 bg-sky-950/30'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {arena.previewImage && (
                        <img
                          src={arena.previewImage}
                          alt={arena.name}
                          className="h-16 w-24 sm:h-[72px] sm:w-28 rounded-lg object-cover border border-white/15 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm sm:text-base font-bold text-white truncate">
                            {arena.name}
                          </span>
                          {done && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                              <Check className="h-3.5 w-3.5" />
                              Kazanıldı
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">
                          {arena.difficultyLabel} · Hedef {arena.targetScore} Eleme · Zafer +{arena.winGoldBonus} Altın
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">{arena.subtitle}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectArena(arena.id)}
                        className={`min-h-[44px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          selected
                            ? 'bg-white/10 text-sky-300'
                            : 'border border-white/15 text-slate-300 hover:text-white'
                        }`}
                      >
                        {selected ? 'Seçili' : 'Seç'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectArena(arena.id);
                          onStartMatch(arena.id);
                        }}
                        className="min-h-[44px] rounded-lg bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap cursor-pointer"
                      >
                        Oyna
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Upgrade & Skins Shop View */}
      {view === 'shop' && (
        <div className="relative z-10 mx-auto w-full max-w-3xl px-4 sm:px-6 flex-1 min-h-0 flex flex-col justify-center py-3">
          <div className="rounded-2xl border border-white/12 bg-[#0B1510]/96 p-5 sm:p-6 max-h-[80vh] flex flex-col">
            <div className="mb-4 flex flex-col items-center gap-3 text-center">
              <div>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-wide text-white leading-none">
                  MAĞAZA
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Yükseltmeler, boya renkleri ve özel silahlar otomatik kaydedilir
                </p>
              </div>

              <div className="grid w-full max-w-md grid-cols-3 gap-1 rounded-xl bg-white/[0.05] p-1 border border-white/10">
                {(
                  [
                    ['upgrades', 'Yükseltmeler'],
                    ['skins', 'Boya Renkleri'],
                    ['weapons', 'Silahlar'],
                  ] as const
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => setShopTab(tabKey)}
                    className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      shopTab === tabKey
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="scroll-panel overflow-y-auto space-y-2.5 pr-1">
              {shopTab === 'upgrades' && (
                <>
                  {[
                    {
                      key: 'fireRate' as const,
                      title: 'Ateş Hızı',
                      desc: 'Her seviyede +%10 daha seri paintball atışı',
                      valueLabel: `+%${profile.upgrades.fireRate * 10}`,
                    },
                    {
                      key: 'moveSpeed' as const,
                      title: 'Koşu Hızı',
                      desc: 'Siperler arası daha hızlı hareket ve kaçış',
                      valueLabel: `+%${Math.round(profile.upgrades.moveSpeed * 6.5)}`,
                    },
                    {
                      key: 'ammoCap' as const,
                      title: 'Mermi Kapasitesi',
                      desc: 'Boya haznesine her seviyede +25 mermi ekler',
                      valueLabel: `${getUpgradedHopper(profile.upgrades)} Mermi`,
                    },
                  ].map((item) => {
                    const lvl = profile.upgrades[item.key];
                    const isMax = lvl >= MAX_UPGRADE_LEVEL;
                    const cost = getUpgradeCost(lvl);
                    const canAfford = profile.gold >= cost;

                    return (
                      <div
                        key={item.key}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between sm:justify-start gap-3">
                            <span className="text-sm sm:text-base font-bold text-white">
                              {item.title}
                            </span>
                            <span className="font-mono-num text-xs font-semibold text-sky-400">
                              {item.valueLabel} · Sv. {lvl}/{MAX_UPGRADE_LEVEL}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-400">{item.desc}</p>
                          <div className="mt-2.5 flex gap-1.5 max-w-[200px]">
                            {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, idx) => (
                              <div
                                key={idx}
                                className={`h-2 flex-1 rounded-xs ${
                                  idx < lvl ? 'bg-sky-400' : 'bg-slate-700/70'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isMax || !canAfford}
                          onClick={() => onBuyUpgrade(item.key)}
                          className={`min-h-[44px] min-w-[126px] rounded-xl px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                            isMax
                              ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 cursor-default'
                              : canAfford
                                ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer'
                                : 'bg-white/5 text-slate-500 border border-white/10 cursor-not-allowed'
                          }`}
                        >
                          {isMax ? 'Maksimum' : `Yükselt · ${cost} Altın`}
                        </button>
                      </div>
                    );
                  })}
                </>
              )}

              {shopTab === 'skins' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PAINT_SKIN_LIST.map((skin) => {
                    const unlocked = profile.unlockedSkins.includes(skin.id);
                    const equipped = profile.equippedSkin === skin.id;
                    const canAfford = profile.gold >= skin.cost;

                    return (
                      <div
                        key={skin.id}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${
                          equipped
                            ? 'border-sky-400/60 bg-sky-950/25'
                            : 'border-white/10 bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="h-10 w-10 rounded-full shrink-0 border-2 border-white/25"
                            style={{ backgroundColor: skin.paint }}
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white truncate">{skin.name}</div>
                            <div className="text-xs text-slate-400">
                              {unlocked ? 'Açık' : `${skin.cost} Altın`}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!unlocked && !canAfford}
                          onClick={() => onSelectOrBuySkin(skin.id)}
                          className={`min-h-[44px] rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                            equipped
                              ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40 cursor-default'
                              : unlocked
                                ? 'bg-white/10 text-white hover:bg-white/20 cursor-pointer'
                                : canAfford
                                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer'
                                  : 'bg-white/5 text-slate-500 border border-white/10 cursor-not-allowed'
                          }`}
                        >
                          {equipped ? 'Seçili' : unlocked ? 'Kullan' : `Satın Al`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {shopTab === 'weapons' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[54vh] overflow-y-auto pr-1">
                  {WEAPON_LIST.map((weapon) => {
                    const unlocked = profile.unlockedWeapons.includes(weapon.id);
                    const equipped = profile.equippedWeapon === weapon.id;
                    const canAfford = profile.gold >= weapon.cost;
                    const fireRatePct = Math.min(100, Math.round((0.088 / weapon.fireInterval) * 100));
                    const powerPct = Math.min(
                      100,
                      Math.round(((weapon.damage * weapon.pellets) / 3.2) * 100)
                    );
                    const rangePct = Math.min(100, Math.round((weapon.range / 1150) * 100));

                    return (
                      <div
                        key={weapon.id}
                        className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 ${
                          equipped
                            ? 'border-sky-400/60 bg-sky-950/25'
                            : 'border-white/10 bg-white/[0.03]'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="block text-sm font-bold text-white leading-tight">
                                {weapon.name}
                              </span>
                              {weapon.tierLabel && (
                                <span className="mt-0.5 inline-block text-[10px] font-semibold uppercase tracking-wider text-sky-300/90">
                                  {weapon.tierLabel}
                                </span>
                              )}
                            </div>
                            {!unlocked && (
                              <span className="font-mono-num text-xs font-bold text-amber-400 shrink-0">
                                {weapon.cost} Altın
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-400 leading-snug">{weapon.shortDesc}</p>

                          <div className="mt-2.5 grid grid-cols-3 gap-2 text-[10px] text-slate-400">
                            <div>
                              <div className="flex justify-between">
                                <span>Serilik</span>
                              </div>
                              <div className="mt-1 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-sky-400"
                                  style={{ width: `${fireRatePct}%` }}
                                />
                              </div>
                            </div>
                            <div>
                              <div className="flex justify-between">
                                <span>Güç</span>
                              </div>
                              <div className="mt-1 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-amber-400"
                                  style={{ width: `${powerPct}%` }}
                                />
                              </div>
                            </div>
                            <div>
                              <div className="flex justify-between">
                                <span>Menzil</span>
                              </div>
                              <div className="mt-1 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-emerald-400"
                                  style={{ width: `${rangePct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={!unlocked && !canAfford}
                            onClick={() => onSelectOrBuyWeapon(weapon.id)}
                            className={`min-h-[40px] flex-1 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                              equipped
                                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40 cursor-default'
                                : unlocked
                                  ? 'bg-white/10 text-white hover:bg-white/20 cursor-pointer'
                                  : canAfford
                                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer'
                                    : 'bg-white/5 text-slate-500 border border-white/10 cursor-not-allowed'
                            }`}
                          >
                            {equipped ? 'Kuşanıldı' : unlocked ? 'Kuşan' : `Aç · ${weapon.cost} Altın`}
                          </button>
                          {!unlocked && (
                            <button
                              type="button"
                              onClick={() => onStartTraining(arenaId, weapon.id, botDifficulty)}
                              className="min-h-[40px] rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 whitespace-nowrap cursor-pointer"
                            >
                              Dene
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Single flat control-hint line centered at bottom */}
      <div className="relative z-10 mx-auto w-full max-w-4xl px-5 pb-3.5 pt-2 text-center">
        <p className="text-[11px] sm:text-xs text-slate-300 tracking-wide drop-shadow">
          WASD: Yürü · Shift: Koş · Space: Zıpla · Q/E: Siper Eğil · C: Çömel · Sol Tık: Ateş · Sağ Tık: Nişan · R: Doldur
        </p>
      </div>
    </div>
  );
};
