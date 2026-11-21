import React from 'react';
import { Crosshair, Pause, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
}

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const MaskIcon: React.FC<{ alive: boolean; team: 'blue' | 'red' }> = ({
  alive,
  team,
}) => {
  const fill = alive
    ? team === 'blue'
      ? '#38BDF8'
      : '#F87171'
    : 'rgba(148, 163, 184, 0.24)';
  return (
    <svg
      viewBox="0 0 20 20"
      className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0"
      aria-label={alive ? 'Oyunda' : 'Elendi'}
    >
      <path d="M4 7 Q10 2 16 7 L14.5 15 Q10 18 5.5 15 Z" fill={fill} />
      {alive && <path d="M6.2 8.8 Q10 7 13.8 8.8 L13 11.4 Q10 12 7 11.4 Z" fill="#0A130E" />}
    </svg>
  );
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onTogglePause,
}) => {
  const ammoPct = Math.min(100, Math.round((hud.playerAmmo / Math.max(1, hud.playerMaxAmmo)) * 100));
  const hpaPct = Math.min(100, Math.round((hud.playerHpaPsi / Math.max(1, hud.playerMaxHpaPsi)) * 100));
  const integrityText = !hud.playerAlive
    ? 'Elendin'
    : hud.playerHp === 3
      ? 'Temiz'
      : hud.playerHp === 2
        ? 'Lekeli'
        : 'Kritik';

  const gapPx = Math.round(4 + hud.crosshairSpread * 24);
  const tickLenPx = hud.isSprinting ? 12 : hud.isCrouching ? 9 : 10;
  const fogLevel = Math.min(1, hud.maskFog * 0.78 + hud.breathPulse * 0.34);
  const fogClearStop = Math.max(38, Math.round(52 - hud.breathPulse * 10 - hud.maskFog * 8));

  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none overflow-hidden">
      {/* Ultra-Lightweight GPU-Friendly Thermal Paintball Mask Vignette + Rim (zero SVG <mask>/<pattern> overhead) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: hud.isAiming
            ? 'radial-gradient(ellipse 72% 70% at center, rgba(0,0,0,0) 56%, rgba(4,6,8,0.68) 87%, rgba(2,3,5,0.96) 100%)'
            : 'radial-gradient(ellipse 78% 76% at center, rgba(0,0,0,0) 64%, rgba(4,6,8,0.52) 88%, rgba(2,3,5,0.93) 100%)',
        }}
      />
      <svg
        className="absolute inset-0 h-full w-full pointer-events-none"
        preserveAspectRatio="none"
        viewBox="0 0 1440 900"
        aria-hidden="true"
      >
        <path
          d="M0 0 H1440 V900 H0 Z M66 44 Q720 6 1374 44 Q1424 450 1370 856 Q720 894 70 856 Q16 450 66 44 Z"
          fill="rgba(3, 4, 6, 0.92)"
          fillRule="evenodd"
        />
      </svg>

      {/* Near-Miss Suppression: Zero-Readback GPU Peripheral Focus Shift & Adrenaline Tunnel Vignette */}
      {(hud.suppression > 0.02 || hud.adrenaline > 0.25) && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-75"
          style={{
            opacity: Math.min(1, hud.suppression * 0.95 + Math.max(0, hud.adrenaline - 0.25) * 0.34),
            background: `radial-gradient(ellipse ${Math.round(68 - hud.suppression * 14)}% ${Math.round(
              68 - hud.suppression * 14
            )}% at center, rgba(0,0,0,0) 40%, rgba(15,23,42,${(
              hud.suppression * 0.42 +
              hud.adrenaline * 0.14
            ).toFixed(2)}) 78%, rgba(2,6,23,${(
              hud.suppression * 0.68 +
              hud.adrenaline * 0.2
            ).toFixed(2)}) 100%)`,
            boxShadow:
              hud.suppression > 0.08
                ? `inset 0 0 ${Math.round(hud.suppression * 95)}px rgba(56, 189, 248, ${(
                    hud.suppression * 0.22
                  ).toFixed(2)})`
                : undefined,
          }}
        />
      )}

      {/* Breath-Synchronized Thermal Mask Lens Condensation (Buğulanma) while sprinting or in combat */}
      {fogLevel > 0.02 && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-150"
          style={{
            opacity: Math.min(0.82, fogLevel * 0.86),
            background: `radial-gradient(ellipse at center, rgba(226,238,248,0) ${fogClearStop}%, rgba(214,230,242,0.24) 76%, rgba(235,244,250,0.54) 100%)`,
          }}
        />
      )}

      {/* Red Paint Impact Flash */}
      {hud.damageFlash > 0.02 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at center, rgba(239,68,68,0) 42%, rgba(220,38,38,${(
              hud.damageFlash * 0.45
            ).toFixed(2)}) 100%)`,
          }}
        />
      )}

      {/* Realistic Gravity-Streaming Paint Drips on Mask Glass When Hit */}
      {hud.playerAlive && (hud.visorDrips.length > 0 || hud.playerStainLevel >= 1) && (
        <svg
          className="absolute inset-0 h-full w-full pointer-events-none"
          preserveAspectRatio="none"
          viewBox="0 0 1440 900"
          aria-hidden="true"
        >
          {/* Live animated paint drips sliding downward with gravity */}
          {hud.visorDrips.map((drip) => {
            const cx = (drip.xPct / 100) * 1440;
            const cy = (drip.yPct / 100) * 900;
            const r = drip.size;
            const streakLen = drip.dripProgress * (58 + drip.seed * 115);
            const sideStreakLen = Math.max(0, (drip.dripProgress - 0.18) * (36 + drip.seed * 68));
            const tipY = cy + r * 0.55 + streakLen;
            const sideX = cx + (drip.seed > 0.5 ? r * 0.46 : -r * 0.46);
            const sideTipY = cy + r * 0.48 + sideStreakLen;
            const rot = (drip.seed - 0.5) * 32;

            return (
              <g key={drip.id} opacity={drip.opacity}>
                {/* Primary gravity paint run & teardrop bead */}
                {streakLen > 2 && (
                  <>
                    <path
                      d={`M ${cx - r * 0.22} ${cy + r * 0.35} C ${cx - r * 0.14} ${cy + r * 0.55 + streakLen * 0.5}, ${cx - r * 0.12} ${tipY - 10}, ${cx - r * 0.11} ${tipY} A ${r * 0.11} ${r * 0.14} 0 1 0 ${cx + r * 0.11} ${tipY} C ${cx + r * 0.12} ${tipY - 10}, ${cx + r * 0.14} ${cy + r * 0.55 + streakLen * 0.5}, ${cx + r * 0.22} ${cy + r * 0.35} Z`}
                      fill={drip.color}
                    />
                    <ellipse
                      cx={cx - r * 0.03}
                      cy={tipY - 2}
                      rx={r * 0.045}
                      ry={r * 0.07}
                      fill={drip.highlight}
                      opacity="0.72"
                    />
                  </>
                )}

                {/* Secondary thinner drip trail */}
                {sideStreakLen > 3 && (
                  <path
                    d={`M ${sideX - r * 0.09} ${cy + r * 0.35} L ${sideX - r * 0.06} ${sideTipY} A ${r * 0.06} ${r * 0.08} 0 1 0 ${sideX + r * 0.06} ${sideTipY} L ${sideX + r * 0.09} ${cy + r * 0.35} Z`}
                    fill={drip.color}
                    opacity="0.9"
                  />
                )}

                {/* Glossy irregular paint splat impact core */}
                <g transform={`translate(${cx} ${cy}) rotate(${rot})`}>
                  <path
                    d={`M ${-r * 0.82} ${-r * 0.14} C ${-r * 1.05} ${-r * 0.62}, ${-r * 0.35} ${-r * 1.08}, ${r * 0.12} ${-r * 0.78} C ${r * 0.62} ${-r * 1.02}, ${r * 1.12} ${-r * 0.44}, ${r * 0.84} ${r * 0.08} C ${r * 1.04} ${r * 0.52}, ${r * 0.48} ${r * 0.94}, ${0} ${r * 0.76} C ${-r * 0.52} ${r * 0.96}, ${-r * 1.02} ${r * 0.42}, ${-r * 0.82} ${-r * 0.14} Z`}
                    fill={drip.color}
                  />
                  {/* Wet specular glass highlight */}
                  <ellipse
                    cx={-r * 0.22}
                    cy={-r * 0.26}
                    rx={r * 0.32}
                    ry={r * 0.15}
                    transform="rotate(-24)"
                    fill={drip.highlight}
                    opacity="0.68"
                  />
                  {/* Satellite impact droplets */}
                  <circle cx={r * 1.15} cy={-r * 0.42} r={r * 0.14} fill={drip.color} />
                  <circle cx={-r * 1.08} cy={r * 0.52} r={r * 0.11} fill={drip.color} />
                  <circle cx={r * 0.72} cy={r * 0.92} r={r * 0.09} fill={drip.highlight} opacity="0.85" />
                </g>
              </g>
            );
          })}

          {/* Subtle persistent edge residue when integrity is reduced */}
          {hud.playerStainLevel >= 1 && (
            <g opacity={hud.playerStainLevel >= 2 ? 0.38 : 0.22}>
              <path
                d="M36 74 C22 52, 42 26, 68 38 C86 24, 114 44, 102 68 C118 82, 98 110, 74 98 C72 126, 68 158, 62 172 C56 156, 56 120, 54 98 C30 104, 22 86, 36 74 Z"
                fill="#DC2626"
              />
              <ellipse
                cx="62"
                cy="56"
                rx="12"
                ry="6"
                transform="rotate(-24 62 56)"
                fill="#FCA5A5"
                opacity="0.65"
              />
            </g>
          )}
          {hud.playerStainLevel >= 2 && (
            <g opacity="0.38">
              <path
                d="M1354 88 C1342 64, 1372 44, 1396 60 C1418 54, 1434 82, 1414 102 C1424 128, 1396 144, 1380 124 C1376 164, 1372 204, 1366 218 C1360 202, 1360 156, 1358 122 C1334 124, 1334 98, 1354 88 Z"
                fill="#B91C1C"
              />
              <ellipse
                cx="1384"
                cy="78"
                rx="11"
                ry="5"
                transform="rotate(-18 1384 78)"
                fill="#FCA5A5"
                opacity="0.6"
              />
            </g>
          )}
        </svg>
      )}

      {/* First-Person Dynamic Expanding/Contracting Center Crosshair + Hitmarker */}
      {hud.gameState === 'PLAYING' && hud.playerAlive && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          {/* Outer dynamic tactical ticks reacting to movement, sprint, jump & firing bloom */}
          {!hud.isAiming && (
            <>
              <div
                className="absolute left-1/2 w-[2px] -translate-x-1/2 bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.9)] transition-all duration-75"
                style={{ bottom: `${gapPx}px`, height: `${tickLenPx}px` }}
              />
              <div
                className="absolute left-1/2 w-[2px] -translate-x-1/2 bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.9)] transition-all duration-75"
                style={{ top: `${gapPx}px`, height: `${tickLenPx}px` }}
              />
              <div
                className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.9)] transition-all duration-75"
                style={{ right: `${gapPx}px`, width: `${tickLenPx}px` }}
              />
              <div
                className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.9)] transition-all duration-75"
                style={{ left: `${gapPx}px`, width: `${tickLenPx}px` }}
              />
            </>
          )}

          {/* Precision center aiming dot */}
          <div
            className={`rounded-full ${
              hud.isAiming
                ? 'h-1.5 w-1.5 bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.95)]'
                : 'h-1 w-1 bg-sky-300 shadow-[0_0_3px_rgba(0,0,0,0.9)]'
            }`}
          />

          {/* Crisp Hitmarker X on enemy paintball hit / elimination */}
          {hud.hitMarkerActive && (
            <svg
              viewBox="0 0 36 36"
              className="absolute left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2"
            >
              <g
                stroke={hud.hitMarkerElim ? '#EF4444' : '#FFFFFF'}
                strokeWidth={hud.hitMarkerElim ? '3' : '2.2'}
                strokeLinecap="round"
              >
                <line x1="7" y1="7" x2="13" y2="13" />
                <line x1="29" y1="7" x2="23" y2="13" />
                <line x1="7" y1="29" x2="13" y2="23" />
                <line x1="29" y1="29" x2="23" y2="23" />
              </g>
            </svg>
          )}
        </div>
      )}

      {/* Top Row: Kill Feed (left), Scoreboard (dead-center), Audio + Pause (right) */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 px-3 pt-2.5 sm:px-5 sm:pt-3.5">
        <div className="min-w-0 space-y-1">
          <div className="hidden md:flex flex-col items-start space-y-1">
            {hud.killFeed.map((item) => (
              <div
                key={item.id}
                className="inline-flex items-center gap-1.5 rounded bg-[#0A130E]/90 px-2.5 py-1 text-[11px] font-medium border border-white/10"
              >
                <span
                  className={
                    item.attackerTeam === 'blue'
                      ? 'text-sky-400 font-semibold'
                      : 'text-red-400 font-semibold'
                  }
                >
                  {item.attackerName}
                </span>
                <span className="text-slate-400">eledi</span>
                <span className={item.victimTeam === 'blue' ? 'text-sky-300' : 'text-red-300'}>
                  {item.victimName}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Center: Clean Reference-Style Stacked Timer + Split Blue/Red Gradient Scoreboard */}
        <div className="justify-self-center flex flex-col items-center">
          <div className="rounded-t-md bg-black/75 px-4 py-0.5 border border-b-0 border-white/15">
            <span className="font-mono-num text-sm sm:text-base font-bold tracking-wider text-white leading-tight">
              {formatClock(hud.matchClockSec)}
            </span>
          </div>
          <div className="flex items-center overflow-hidden rounded-md border border-white/15 shadow-lg">
            <div
              className="flex items-center justify-end gap-2 sm:gap-2.5 pl-4 pr-3 py-1 sm:pl-6 sm:pr-3.5"
              style={{
                background:
                  'linear-gradient(90deg, rgba(29,78,137,0.18) 0%, rgba(29,78,137,0.85) 60%, rgba(37,99,235,0.92) 100%)',
              }}
            >
              <div className="hidden sm:flex items-center gap-0.5 mr-1">
                {hud.blueAlive.map((alive, idx) => (
                  <MaskIcon key={idx} alive={alive} team="blue" />
                ))}
              </div>
              <span className="text-xs sm:text-sm font-semibold text-white/95 whitespace-nowrap">
                Mavi
              </span>
              <span className="font-mono-num text-lg sm:text-xl font-extrabold text-white leading-none">
                {hud.blueScore}
              </span>
            </div>
            <div className="h-7 w-[1.5px] bg-white/80 shrink-0" />
            <div
              className="flex items-center justify-start gap-2 sm:gap-2.5 pl-3 pr-4 py-1 sm:pl-3.5 sm:pr-6"
              style={{
                background:
                  'linear-gradient(90deg, rgba(185,28,28,0.92) 0%, rgba(158,27,27,0.85) 40%, rgba(158,27,27,0.18) 100%)',
              }}
            >
              <span className="font-mono-num text-lg sm:text-xl font-extrabold text-white leading-none">
                {hud.redScore}
              </span>
              <span className="text-xs sm:text-sm font-semibold text-white/95 whitespace-nowrap">
                Kırmızı
              </span>
              <div className="hidden sm:flex items-center gap-0.5 ml-1">
                {hud.redAlive.map((alive, idx) => (
                  <MaskIcon key={idx} alive={alive} team="red" />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Audio Mute & Pause Buttons */}
        <div className="pointer-events-auto justify-self-end flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-[#0A130E]/92 text-slate-200 transition-colors hover:border-white/30 hover:text-white active:scale-95 cursor-pointer"
          >
            {muted ? (
              <VolumeX className="h-5 w-5 text-slate-400" />
            ) : (
              <Volume2 className="h-5 w-5 text-sky-400" />
            )}
          </button>
          <button
            type="button"
            onClick={onTogglePause}
            aria-label="Oyunu duraklat"
            className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0A130E]/92 px-3 text-xs font-bold text-slate-100 transition-colors hover:border-white/30 hover:text-white active:scale-95 whitespace-nowrap cursor-pointer"
          >
            <Pause className="h-4 w-4" />
            <span className="hidden sm:inline">Duraklat</span>
          </button>
        </div>
      </div>

      {/* Arena Start Banner */}
      {hud.bannerText && (
        <div className="absolute left-1/2 top-20 -translate-x-1/2 text-center">
          <div className="rounded-xl border border-white/12 bg-[#0A130E]/90 px-5 py-2">
            <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-white leading-none">
              {hud.bannerText}
            </div>
            {hud.bannerSubtext && (
              <div className="mt-0.5 text-xs text-slate-300">{hud.bannerSubtext}</div>
            )}
          </div>
        </div>
      )}

      {/* 4-Second Respawn Countdown Overlay */}
      {!hud.playerAlive && hud.playerRespawnSec > 0 && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
          <div className="rounded-2xl border border-red-400/35 bg-[#0A130E]/92 px-7 py-4">
            <div className="text-xs font-semibold text-red-300">
              BOYANDIN · BAŞLANGIÇ BÖLGESİNE DÖNÜLÜYOR
            </div>
            <div className="mt-1 font-display text-6xl font-extrabold text-white font-mono-num leading-none">
              {hud.playerRespawnSec}
            </div>
            <div className="mt-1 text-xs text-slate-400">saniye içinde tekrar oyundasın</div>
          </div>
        </div>
      )}

      {/* Active Status & Power-Up Badges (top-center on mobile, bottom-center on desktop) */}
      {(hud.speedBoostSec > 0 ||
        hud.rapidFireSec > 0 ||
        hud.isAiming ||
        hud.isCrouching ||
        hud.isSprinting ||
        Math.abs(hud.leanDir) > 0.25) && (
        <div className="absolute top-[110px] md:top-auto md:bottom-14 left-1/2 -translate-x-1/2 flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold">
          {hud.isAiming && (
            <span className="inline-flex items-center gap-1 rounded-md bg-red-950/90 border border-red-400/45 px-2 py-0.5 text-red-200">
              <Crosshair className="h-3 w-3" /> Nişan Modu
            </span>
          )}
          {hud.isSprinting && (
            <span className="rounded-md bg-sky-950/90 border border-sky-400/40 px-2 py-0.5 text-sky-200">
              Koşu · Maske Buğusu
            </span>
          )}
          {Math.abs(hud.leanDir) > 0.25 && (
            <span className="rounded-md bg-slate-900/90 border border-white/20 px-2 py-0.5 text-slate-200">
              {hud.leanDir < 0 ? 'Sola Eğildi' : 'Sağa Eğildi'}
            </span>
          )}
          {hud.isCrouching && (
            <span className="rounded-md bg-slate-900/90 border border-white/20 px-2 py-0.5 text-slate-200">
              Siperde (Eğildi)
            </span>
          )}
          {hud.speedBoostSec > 0 && (
            <span className="rounded-md bg-emerald-950/90 border border-emerald-400/40 px-2.5 py-0.5 text-emerald-300 font-mono-num">
              Hız Artırıcı · {hud.speedBoostSec}s
            </span>
          )}
          {hud.rapidFireSec > 0 && (
            <span className="rounded-md bg-amber-950/90 border border-amber-400/40 px-2.5 py-0.5 text-amber-300 font-mono-num">
              Seri Ateş · {hud.rapidFireSec}s
            </span>
          )}
        </div>
      )}

      {/* Clean Minimal Ammo Readout (185 / 200) + Compact HPA & 3-Hit Yelek Status */}
      <div className="absolute top-[68px] left-1/2 -translate-x-1/2 md:top-auto md:left-auto md:translate-x-0 md:bottom-12 md:right-5 lg:bottom-5 lg:right-6 flex flex-col items-center md:items-end gap-1.5">
        {/* Crisp Large White Ammo Readout matching reference screenshot */}
        <div className="flex items-baseline gap-1.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
          {hud.playerReloadProgress > 0 ? (
            <span className="text-sm sm:text-base font-bold text-amber-300 tracking-wide">
              DOLUYOR...
            </span>
          ) : (
            <>
              <span
                className={`font-mono-num text-3xl sm:text-4xl font-bold leading-none ${
                  hud.playerAmmo <= 25 ? 'text-red-400' : 'text-white'
                }`}
              >
                {hud.playerAmmo}
              </span>
              <span className="font-mono-num text-base sm:text-lg font-medium text-white/75 leading-none">
                / {hud.playerMaxAmmo}
              </span>
            </>
          )}
        </div>

        {/* Compact Translucent Status Strip: 3-Hit Yelek + HPA PSI + Session Gold */}
        <div className="flex items-center gap-2.5 rounded-lg border border-white/12 bg-black/60 px-3 py-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-medium text-white/70">{integrityText}</span>
            <div className="flex gap-0.5 w-10">
              {[0, 1, 2].map((seg) => (
                <div
                  key={seg}
                  className={`h-1.5 flex-1 rounded-xs ${
                    seg < hud.playerHp
                      ? hud.playerHp === 1
                        ? 'bg-red-400'
                        : 'bg-cyan-400'
                      : 'bg-white/15'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="h-3 w-px bg-white/15" />

          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-medium text-white/70">HPA</span>
            <span
              className={`font-mono-num text-[11px] font-bold ${
                hpaPct < 25 ? 'text-amber-300' : 'text-emerald-300'
              }`}
            >
              {hud.playerHpaPsi} PSI
            </span>
          </div>

          {hud.playerReloadProgress > 0 && (
            <>
              <div className="h-3 w-px bg-white/15" />
              <div className="h-1.5 w-14 rounded-xs bg-white/15 overflow-hidden">
                <div
                  className="h-full origin-left bg-amber-400 transition-transform duration-75"
                  style={{ transform: `scaleX(${hud.playerReloadProgress})` }}
                />
              </div>
            </>
          )}

          <div className="hidden lg:flex items-center gap-1 border-l border-white/15 pl-2.5">
            <span className="font-mono-num text-[11px] font-bold text-amber-300">
              +{hud.sessionGoldEarned} Altın
            </span>
          </div>
        </div>
      </div>

      {/* Desktop FPS Controls Hint (Centered at bottom on desktop, hidden on phones) */}
      {hud.gameState === 'PLAYING' && !hud.pointerLocked && (
        <div className="hidden md:block absolute bottom-3 left-1/2 -translate-x-1/2 rounded-lg border border-white/10 bg-[#0A130E]/82 px-3.5 py-1.5 text-center text-[11px] text-slate-300 whitespace-nowrap">
          WASD: Yürü · Shift: Koş · Space: Zıpla · Q/E: Siper Eğil · C: Çömel · R: Doldur · Sağ Tık: Nişan
        </div>
      )}
    </div>
  );
};
