import React from 'react';
import { Crosshair, Pause, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onSwitchPlayer?: () => void;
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

export const GameHud: React.FC<GameHudProps> = React.memo(({
  hud,
  muted,
  onToggleMute,
  onTogglePause,
  onSwitchPlayer,
}) => {
  const isPhotoStage = hud.arenaId === 'akdamar_van';
  const ammoPct = Math.min(100, Math.round((hud.playerAmmo / Math.max(1, hud.playerMaxAmmo)) * 100));
  const hpaPct = Math.min(100, Math.round((hud.playerHpaPsi / Math.max(1, hud.playerMaxHpaPsi)) * 100));
  const integrityText = !hud.playerAlive
    ? 'Elendin'
    : hud.playerHp === 3
      ? 'Temiz'
      : hud.playerHp === 2
        ? 'Lekeli'
        : 'Kritik';

  const gapPx = Math.round(4 + hud.crosshairSpread * 20);
  const tickLenPx = hud.isSprinting ? 11 : hud.isCrouching ? 9 : 10;
  const fogLevel = Math.min(1, hud.maskFog * 0.42 + hud.breathPulse * 0.22);
  const fogClearStop = Math.max(74, Math.round(84 - hud.breathPulse * 5 - hud.maskFog * 5));

  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none overflow-hidden">
      {/* Ultra-Clean Perimeter Helmet Rim Only (hidden on Akdamar Live Photo-Stage so photo stays 100% crisp) */}
      {!isPhotoStage && (
        <>
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: hud.isAiming
                ? 'radial-gradient(ellipse 84% 82% at center, rgba(0,0,0,0) 76%, rgba(6,10,14,0.24) 93%, rgba(3,5,8,0.52) 100%)'
                : 'radial-gradient(ellipse 88% 86% at center, rgba(0,0,0,0) 80%, rgba(6,10,14,0.14) 94%, rgba(3,5,8,0.42) 100%)',
            }}
          />
          <svg
            className="absolute inset-0 h-full w-full pointer-events-none"
            preserveAspectRatio="none"
            viewBox="0 0 1440 900"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="helmetShellGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(14, 18, 22, 0.56)" />
                <stop offset="50%" stopColor="rgba(10, 14, 18, 0.34)" />
                <stop offset="100%" stopColor="rgba(8, 11, 15, 0.58)" />
              </linearGradient>
            </defs>
            {/* Slim outer paintball helmet frame keeping virtually the entire viewport crisp and unobstructed */}
            <path
              d="M0 0 H1440 V900 H0 Z M44 28 Q360 8 720 18 Q1080 8 1396 28 Q1430 440 1392 864 Q1125 886 854 872 Q720 854 586 872 Q315 886 48 864 Q10 440 44 28 Z"
              fill="url(#helmetShellGrad)"
              fillRule="evenodd"
            />
            <path
              d="M44 28 Q360 8 720 18 Q1080 8 1396 28 Q1430 440 1392 864 Q1125 886 854 872 Q720 854 586 872 Q315 886 48 864 Q10 440 44 28 Z"
              fill="none"
              stroke="rgba(162, 186, 208, 0.16)"
              strokeWidth="2"
            />
          </svg>
        </>
      )}

      {/* Subtle Near-Miss Edge Pulse (keeps center sharp & clear) */}
      {(hud.suppression > 0.04 || hud.adrenaline > 0.35) && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-75"
          style={{
            opacity: Math.min(0.62, hud.suppression * 0.58 + Math.max(0, hud.adrenaline - 0.35) * 0.18),
            background: `radial-gradient(ellipse 82% 80% at center, rgba(0,0,0,0) 68%, rgba(16,24,40,${(
              hud.suppression * 0.3 +
              hud.adrenaline * 0.08
            ).toFixed(2)}) 88%, rgba(2,6,23,${(
              hud.suppression * 0.48 +
              hud.adrenaline * 0.12
            ).toFixed(2)}) 100%)`,
          }}
        />
      )}

      {/* Feather-Light Outer-Edge Breath Condensation (never clouds center aim!) */}
      {fogLevel > 0.05 && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-150"
          style={{
            opacity: Math.min(0.26, fogLevel * 0.32),
            background: `radial-gradient(ellipse at center, rgba(226,238,248,0) ${fogClearStop}%, rgba(220,236,248,0.16) 90%, rgba(235,244,250,0.34) 100%)`,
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

      {/* Realistic Gravity-Streaming Paint Drips on Mask Glass + Animated Gloved Hand Visor Wipe! */}
      {hud.playerAlive &&
        (hud.visorDrips.length > 0 || hud.playerStainLevel >= 1 || hud.visorWipeProgress > 0.005) && (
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
              <g opacity={hud.playerStainLevel >= 2 ? 0.32 : 0.18}>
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
              <g opacity="0.32">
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

            {/* Animated Tactical Gloved Hand Sweeping Across the Visor to Wipe Paint Clean! */}
            {hud.visorWipeProgress > 0.005 &&
              hud.visorWipeProgress < 0.995 &&
              (() => {
                const rawP = hud.visorWipeProgress;
                // Smooth S-curve sweep across the lens
                const ease = rawP * rawP * (3 - 2 * rawP);
                const dir = hud.visorWipeDir >= 0 ? 1 : -1;
                const xPos = dir > 0 ? -140 + ease * 1720 : 1580 - ease * 1720;
                const arcLift = Math.sin(ease * Math.PI);
                const yPos = 660 - arcLift * 290;
                const tiltDeg = (dir > 0 ? -24 + ease * 46 : 24 - ease * 46);
                const handOpacity = Math.min(1, Math.sin(rawP * Math.PI) * 2.4);

                return (
                  <g opacity={handOpacity}>
                    {/* Faint translucent squeegee/streak sheen trailing behind the glove edge */}
                    <path
                      d={`M ${xPos - dir * 130} ${yPos - 260} Q ${xPos - dir * 55} ${yPos} ${xPos - dir * 110} ${yPos + 260} L ${xPos} ${yPos + 220} Q ${xPos + dir * 20} ${yPos} ${xPos} ${yPos - 220} Z`}
                      fill="rgba(226, 240, 255, 0.14)"
                    />
                    <g transform={`translate(${xPos} ${yPos}) rotate(${tiltDeg}) scale(${dir}, 1)`}>
                      {/* Camo BDU combat sleeve & padded wrist cuff */}
                      <path
                        d="M -72 175 L -44 520 L 96 520 L 74 175 Z"
                        fill="#3D4836"
                        stroke="#1E241B"
                        strokeWidth="6"
                      />
                      <path
                        d="M -66 156 L -74 224 L 78 224 L 70 156 Z"
                        fill="#1A1F24"
                        stroke="#0D1014"
                        strokeWidth="5"
                      />
                      {/* Molded Tactical Neoprene Glove Palm & Thumb */}
                      <path
                        d="M -68 164 C -84 88, -76 -16, -54 -72 L -28 -164 C -22 -184, 2 -182, 4 -160 L 8 -78 L 20 -182 C 24 -204, 52 -200, 50 -174 L 44 -68 L 62 -166 C 68 -188, 94 -180, 88 -154 L 74 -46 L 94 -120 C 102 -140, 122 -128, 114 -104 L 84 48 C 78 106, 74 146, 68 164 Z"
                        fill="#181C21"
                        stroke="#0B0E12"
                        strokeWidth="6"
                        strokeLinejoin="round"
                      />
                      {/* Carbon knuckle armor & padded finger ridges catching forest daylight */}
                      <rect x="-54" y="-54" width="136" height="32" rx="14" fill="#2A3038" opacity="0.9" />
                      <path
                        d="M -42 -44 H 68 M -46 18 Q 10 4 62 22 M -44 74 Q 10 62 56 80"
                        fill="none"
                        stroke="rgba(203, 213, 225, 0.22)"
                        strokeWidth="5"
                        strokeLinecap="round"
                      />
                      {/* Thumb pad bracing along visor edge */}
                      <path
                        d="M -64 62 C -114 34, -124 -12, -104 -32 C -86 -48, -62 -24, -52 16 Z"
                        fill="#20252C"
                        stroke="#0B0E12"
                        strokeWidth="5"
                      />
                    </g>
                  </g>
                );
              })()}
          </svg>
        )}

      {/* First-Person Dynamic Expanding/Contracting Center Crosshair + Hitmarker */}
      {hud.gameState === 'PLAYING' && hud.playerAlive && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          {/* Outer dynamic tactical ticks reacting to movement, sprint, jump, firing bloom & enemy lock-on */}
          {!hud.isAiming && (
            <>
              <div
                className={`absolute left-1/2 w-[2px] -translate-x-1/2 shadow-[0_0_2px_rgba(0,0,0,0.95)] transition-all duration-75 ${
                  hud.enemyOnCrosshair ? 'bg-red-500' : 'bg-white/95'
                }`}
                style={{ bottom: `${gapPx}px`, height: `${tickLenPx}px` }}
              />
              <div
                className={`absolute left-1/2 w-[2px] -translate-x-1/2 shadow-[0_0_2px_rgba(0,0,0,0.95)] transition-all duration-75 ${
                  hud.enemyOnCrosshair ? 'bg-red-500' : 'bg-white/95'
                }`}
                style={{ top: `${gapPx}px`, height: `${tickLenPx}px` }}
              />
              <div
                className={`absolute top-1/2 h-[2px] -translate-y-1/2 shadow-[0_0_2px_rgba(0,0,0,0.95)] transition-all duration-75 ${
                  hud.enemyOnCrosshair ? 'bg-red-500' : 'bg-white/95'
                }`}
                style={{ right: `${gapPx}px`, width: `${tickLenPx}px` }}
              />
              <div
                className={`absolute top-1/2 h-[2px] -translate-y-1/2 shadow-[0_0_2px_rgba(0,0,0,0.95)] transition-all duration-75 ${
                  hud.enemyOnCrosshair ? 'bg-red-500' : 'bg-white/95'
                }`}
                style={{ left: `${gapPx}px`, width: `${tickLenPx}px` }}
              />
            </>
          )}

          {/* Crisp tactical enemy lock-on ring cue when crosshair snaps onto a visible opponent */}
          {hud.enemyOnCrosshair && (
            <div className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-red-500/90 shadow-[0_0_6px_rgba(239,68,68,0.8)]" />
          )}

          {/* Precision center aiming dot */}
          <div
            className={`rounded-full ${
              hud.enemyOnCrosshair || hud.isAiming
                ? 'h-1.5 w-1.5 bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.95)]'
                : 'h-1 w-1 bg-sky-300 shadow-[0_0_3px_rgba(0,0,0,0.95)]'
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
        <div className="min-w-0 space-y-1 pt-9">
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

          {/* Clean single-line mode / tournament / online backfill summary */}
          <div className="mt-1 text-[11px] font-medium text-slate-200/90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] whitespace-nowrap">
            {hud.gameMode === 'tournament' && hud.tournamentRoundLabel ? (
              <span>{hud.tournamentRoundLabel}</span>
            ) : hud.gameMode === 'training' ? (
              <span>Antrenman · Ücretsiz Silah Deneme</span>
            ) : hud.gameMode === 'online_hybrid' ? (
              <span>
                Hibrit Online · {hud.onlineHumanCount} Oyuncu · {hud.onlineBotCount} Akıllı Bot
              </span>
            ) : (
              <span>
                Botlar:{' '}
                {hud.botDifficulty === 'pro'
                  ? 'Turnuva Pro'
                  : hud.botDifficulty === 'rookie'
                    ? 'Çaylak'
                    : 'Amatör'}
              </span>
            )}
          </div>
        </div>

        {/* Right: Audio Mute & Pause Buttons */}
        <div className="pointer-events-auto justify-self-end flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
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
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            aria-label="Oyunu duraklat"
            className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0A130E]/92 px-3 text-xs font-bold text-slate-100 transition-colors hover:border-white/30 hover:text-white active:scale-95 whitespace-nowrap cursor-pointer"
          >
            <Pause className="h-4 w-4" />
            <span className="hidden sm:inline">Duraklat</span>
          </button>
        </div>
      </div>

      {/* Live Backfill Toast when a real player replaces a bot (or vice versa) */}
      {hud.backfillNotice && (
        <div className="absolute left-1/2 top-[88px] -translate-x-1/2 text-center">
          <div className="rounded-lg border border-sky-400/35 bg-[#0A130E]/92 px-4 py-1.5 text-xs font-semibold text-sky-200 whitespace-nowrap">
            {hud.backfillNotice}
          </div>
        </div>
      )}

      {/* Arena Start Banner */}
      {hud.bannerText && (
        <div className="absolute left-1/2 top-24 -translate-x-1/2 text-center">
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
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 lg:left-auto lg:translate-x-0 lg:bottom-5 lg:right-6 flex flex-col items-center lg:items-end gap-1">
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

      {/* Desktop Controls Hint (Centered at bottom on desktop, hidden on phones) */}
      {hud.gameState === 'PLAYING' && (
        <div className="hidden md:block absolute bottom-3 left-1/2 -translate-x-1/2 rounded-lg border border-white/10 bg-[#0A130E]/82 px-3.5 py-1.5 text-center text-[11px] text-slate-300 whitespace-nowrap">
          WASD: Yürü · Shift: Koş · Space: Zıpla · Q/E: Siper Eğil · C: Siper Al (Çömel) · R: Doldur · Sağ Tık: Nişan
        </div>
      )}
    </div>
  );
});
