import React, { useRef, useState } from 'react';
import { ArrowLeft, Check, Coins, Map, ShoppingBag, Upload, Volume2, VolumeX } from 'lucide-react';
import {
  ARENA_LIST,
  MAX_UPGRADE_LEVEL,
  PAINT_SKIN_LIST,
  WEAPONS,
  WEAPON_LIST,
  getUpgradeCost,
  getUpgradedHopper,
} from '../game/arenas';
import { ArenaId, PaintSkinId, PlayerProfile, UpgradeLevels, WeaponId } from '../game/types';

export type MenuView = 'main' | 'levels' | 'shop';

interface TitleOverlayProps {
  initialView: MenuView;
  arenaId: ArenaId;
  glbStatus?: 'idle' | 'loading' | 'ready' | 'missing';
  spzStatus?: 'idle' | 'loading' | 'ready' | 'missing';
  uludagLoadProgress?: number;
  uludagLoadLabel?: string | null;
  profile: PlayerProfile;
  muted: boolean;
  onSelectArena: (id: ArenaId) => void;
  onStartMatch: (id?: ArenaId) => void;
  onLoadGlbFile: (file: File) => void;
  onLoadSpzFiles: (files: File[]) => void;
  onBuyUpgrade: (key: keyof UpgradeLevels) => void;
  onSelectOrBuySkin: (id: PaintSkinId) => void;
  onSelectOrBuyWeapon: (id: WeaponId) => void;
  onToggleMute: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  initialView,
  arenaId,
  glbStatus = 'idle',
  spzStatus = 'idle',
  uludagLoadProgress = 0,
  uludagLoadLabel = null,
  profile,
  muted,
  onSelectArena,
  onStartMatch,
  onLoadGlbFile,
  onLoadSpzFiles,
  onBuyUpgrade,
  onSelectOrBuySkin,
  onSelectOrBuyWeapon,
  onToggleMute,
}) => {
  const [view, setView] = useState<MenuView>(initialView);
  const [shopTab, setShopTab] = useState<'upgrades' | 'skins' | 'weapons'>('upgrades');
  const glbInputRef = useRef<HTMLInputElement | null>(null);
  const spzInputRef = useRef<HTMLInputElement | null>(null);

  const activeArena = ARENA_LIST.find((a) => a.id === arenaId) ?? ARENA_LIST[0];
  const equippedWeapon = WEAPONS[profile.equippedWeapon] ?? WEAPONS.standard;
  const hopperSize = getUpgradedHopper(profile.upgrades);

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between bg-[radial-gradient(ellipse_at_center,rgba(7,14,10,0.88)_0%,rgba(7,14,10,0.68)_58%,rgba(7,14,10,0.88)_100%)]">
      {/* Top Bar: Gold Balance + Sound Mute */}
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between px-4 pt-4 sm:px-8 sm:pt-6">
        <div className="flex items-center gap-3">
          {view !== 'main' && (
            <button
              type="button"
              onClick={() => setView('main')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0F1B14]/92 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Geri</span>
            </button>
          )}
          <div className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-400/25 bg-[#0F1B14]/92 px-4 py-2">
            <Coins className="h-4 w-4 text-amber-400" />
            <span className="font-mono-num text-sm font-bold text-amber-300">
              {profile.gold}
            </span>
            <span className="text-xs text-slate-400">Altın</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#0F1B14]/92 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          {muted ? (
            <VolumeX className="h-4 w-4 text-slate-400" />
          ) : (
            <Volume2 className="h-4 w-4 text-sky-400" />
          )}
          <span>{muted ? 'Ses Kapalı' : 'Ses Açık'}</span>
        </button>
      </div>

      {/* Main Content Area */}
      {view === 'main' && (
        <div className="relative z-10 mx-auto my-auto flex w-full max-w-2xl flex-col items-center px-4 sm:px-5 text-center">
          {/* Bespoke inline SVG Title Lockup: PAINTBALL ARENA */}
          <div className="mb-3 sm:mb-4 flex w-full justify-center">
            <svg
              viewBox="0 0 492 116"
              className="mx-auto block w-full max-w-[390px] sm:max-w-[420px] h-auto overflow-visible"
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
                {/* Paintball Mask Crest */}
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

          {/* Featured Arena Selector: Uludağ (Kış), Akdamar Adası (Bahar) & Uludağ 3D (GLB) */}
          <div className="mb-4 w-full max-w-2xl">
            <div className="mb-2 flex items-center justify-between px-0.5 text-xs text-slate-300">
              <span className="font-semibold text-white">Arena Seçimi</span>
              <span className="text-slate-400">
                {equippedWeapon.name} · <span className="font-mono-num">{hopperSize} Mermi</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left">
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
                  {
                    id: 'uludag_glb' as ArenaId,
                    title: 'Uludağ 3D (SPZ)',
                    meta: 'Spark.js .spz + gizli mesh.glb',
                    image: '/assets/aistudio/uludag_sahne.jpg',
                    fallbackBg: 'from-indigo-950 via-sky-900 to-slate-900',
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
                    className={`group relative flex h-24 sm:h-30 w-full flex-col justify-end overflow-hidden rounded-xl border text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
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

            {arenaId === 'uludag_glb' && (spzStatus === 'loading' || glbStatus === 'loading') && (
              <div className="mt-2 rounded-lg border border-sky-400/35 bg-sky-950/60 px-3.5 py-2.5 text-left">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-sky-100 font-medium truncate">
                    {uludagLoadLabel || 'Uludağ 3D haritası indiriliyor...'}
                  </span>
                  <span className="font-mono-num shrink-0 font-bold text-sky-300">
                    %{Math.max(0, Math.min(100, Math.round(uludagLoadProgress)))}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-900/85 border border-white/10">
                  <div
                    className="h-full rounded-full bg-sky-400 transition-[width] duration-150 ease-out"
                    style={{ width: `${Math.max(3, Math.min(100, Math.round(uludagLoadProgress)))}%` }}
                  />
                </div>
              </div>
            )}

            {arenaId === 'uludag_glb' && (spzStatus === 'missing' || glbStatus === 'missing') && (
              <div className="mt-2 flex flex-col sm:flex-row items-center justify-between gap-2 rounded-lg border border-amber-400/35 bg-amber-950/45 px-3 py-2 text-left text-xs text-amber-100">
                <span className="leading-snug">
                  {spzStatus === 'missing' && glbStatus === 'missing' ? (
                    <>
                      <span className="font-semibold text-amber-300">kar_arenasi.spz.part1-3</span> ve{' '}
                      <span className="font-semibold text-amber-300">mesh.glb</span> indirilemedi.
                      Cihazınızdan seçip önbelleğe kaydedebilirsiniz.
                    </>
                  ) : spzStatus === 'missing' ? (
                    <>
                      <span className="font-semibold text-amber-300">kar_arenasi.spz.part1-3</span> indirilemedi.
                      3 parçayı cihazınızdan seçebilirsiniz.
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-amber-300">mesh.glb</span> indirilemedi.
                      Cihazınızdan seçebilirsiniz.
                    </>
                  )}
                </span>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <input
                    ref={spzInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                    onChange={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const list = e.target.files ? Array.from(e.target.files) : [];
                      if (list.length > 0) onLoadSpzFiles(list);
                      e.currentTarget.value = '';
                    }}
                  />
                  <input
                    ref={glbInputRef}
                    type="file"
                    accept=".glb,.gltf"
                    className="hidden"
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                    onChange={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const f = e.target.files?.[0];
                      if (f) onLoadGlbFile(f);
                      e.currentTarget.value = '';
                    }}
                  />
                  {spzStatus === 'missing' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        spzInputRef.current?.click();
                      }}
                      className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg bg-sky-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-sky-300 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>.spz Parçaları Seç</span>
                    </button>
                  )}
                  {glbStatus === 'missing' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        glbInputRef.current?.click();
                      }}
                      className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>mesh.glb Seç</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {arenaId !== 'bursa_uludag' && arenaId !== 'akdamar_van' && arenaId !== 'uludag_glb' && (
              <div className="mt-2 text-xs text-sky-300">
                Seçili Harita: <span className="font-semibold text-white">{activeArena.name}</span> · {activeArena.difficultyLabel}
              </div>
            )}
          </div>

          {/* Primary Action Stack */}
          <div className="mx-auto flex w-full max-w-md flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onStartMatch(arenaId)}
              className="min-h-[52px] flex-1 rounded-xl bg-sky-500 px-8 py-3 font-display text-3xl font-extrabold tracking-wide text-slate-950 transition-transform duration-150 hover:bg-sky-400 active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              OYNA
            </button>
          </div>

          {/* Secondary Menu Navigation: Tüm Bölümler & Mağaza */}
          <div className="mx-auto mt-2.5 grid w-full max-w-md grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setView('levels')}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0F1B14]/90 px-4 py-2.5 text-sm font-semibold text-slate-100 transition-colors hover:border-white/30 hover:bg-[#15261D] whitespace-nowrap cursor-pointer"
            >
              <Map className="h-4 w-4 text-sky-400" />
              <span>Tüm Haritalar</span>
            </button>

            <button
              type="button"
              onClick={() => setView('shop')}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/25 bg-[#0F1B14]/90 px-4 py-2.5 text-sm font-semibold text-amber-300 transition-colors hover:border-amber-400/50 hover:bg-amber-950/35 whitespace-nowrap cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 text-amber-400" />
              <span>Mağaza</span>
            </button>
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

              {/* Shop Category Tabs */}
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
                  {(
                    [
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
                    ]
                  ).map((item) => {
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
                          {/* Level progress bars */}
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

                        <button
                          type="button"
                          disabled={!unlocked && !canAfford}
                          onClick={() => onSelectOrBuyWeapon(weapon.id)}
                          className={`min-h-[40px] w-full rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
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
      <div className="relative z-10 mx-auto w-full max-w-4xl px-5 pb-4 pt-2 text-center">
        <p className="text-[11px] sm:text-xs text-slate-300 tracking-wide drop-shadow">
          WASD: Yürü · Shift: Koş · Space: Zıpla · Q/E: Siper Eğil · C: Çömel · Sol Tık: Ateş · Sağ Tık: Nişan · R: Doldur
        </p>
      </div>
    </div>
  );
};
