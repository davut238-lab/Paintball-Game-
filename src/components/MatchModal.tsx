import React from 'react';
import { Trophy } from 'lucide-react';
import { ARENA_LIST, WEAPON_LIST } from '../game/arenas';
import {
  BOT_DIFFICULTY_LIST,
  TOURNAMENT_CUPS,
  TOURNAMENT_ROUND_LABELS,
} from '../game/botProfiles';
import { ArenaId, BotDifficulty, HudSnapshot, WeaponId } from '../game/types';

interface MatchModalProps {
  hud: HudSnapshot;
  lookSensitivity: number;
  gameSpeed: number;
  autoFire: boolean;
  botDifficulty: BotDifficulty;
  onChangeSensitivity: (val: number) => void;
  onChangeGameSpeed: (val: number) => void;
  onToggleAutoFire: () => void;
  onChangeBotDifficulty: (diff: BotDifficulty) => void;
  onSelectTrialWeapon: (weaponId: WeaponId) => void;
  onResume: () => void;
  onRestart: () => void;
  onNextArena: (nextId: ArenaId) => void;
  onNextTournamentRound: () => void;
  onOpenShop: () => void;
  onReturnToTitle: () => void;
}

export const MatchModal: React.FC<MatchModalProps> = ({
  hud,
  lookSensitivity,
  gameSpeed,
  autoFire,
  botDifficulty,
  onChangeSensitivity,
  onChangeGameSpeed,
  onToggleAutoFire,
  onChangeBotDifficulty,
  onSelectTrialWeapon,
  onResume,
  onRestart,
  onNextArena,
  onNextTournamentRound,
  onOpenShop,
  onReturnToTitle,
}) => {
  if (hud.gameState !== 'PAUSED' && hud.gameState !== 'GAME_OVER') {
    return null;
  }

  if (hud.gameState === 'PAUSED') {
    const isTraining = hud.gameMode === 'training';
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060D09]/82 p-4 overflow-y-auto">
        <div className="w-full max-w-md rounded-2xl border border-white/12 bg-[#0D1712] p-5 sm:p-6 text-center max-h-[92vh] overflow-y-auto">
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-wide text-white">
            OYUN DURAKLATILDI
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Mavi {hud.blueScore} — {hud.redScore} Kırmızı
            {isTraining ? ' · Antrenman Modu' : ` · Hedef ${hud.targetScore}`}
          </p>

          {/* Mid-Session Free Weapon Swapper in Training Mode */}
          {isTraining && (
            <div className="mt-4 rounded-xl border border-emerald-400/25 bg-emerald-950/20 px-3.5 py-3 text-left">
              <div className="text-xs font-semibold text-emerald-300 mb-2">
                Silah Deneme · Anında Değiştir (Tüm Silahlar Ücretsiz)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {WEAPON_LIST.map((w) => {
                  const active = hud.activeWeaponId === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onSelectTrialWeapon(w.id)}
                      className={`rounded-lg px-2.5 py-1.5 text-left text-[11px] font-semibold transition-colors cursor-pointer truncate ${
                        active
                          ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                          : 'bg-white/5 text-slate-300 border border-white/10 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {w.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live AI Bot Difficulty Selector (disabled in ranked Tournament rounds to preserve cup difficulty) */}
          {hud.gameMode !== 'tournament' && (
            <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-left">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-slate-300">Akıllı Bot Zorluğu</span>
                <span className="font-semibold text-sky-400">
                  {BOT_DIFFICULTY_LIST.find((d) => d.id === botDifficulty)?.accuracyLabel}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {BOT_DIFFICULTY_LIST.map((profile) => (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => onChangeBotDifficulty(profile.id)}
                    className={`rounded-lg py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      botDifficulty === profile.id
                        ? 'bg-sky-500/25 text-sky-300 border border-sky-400/45'
                        : 'bg-white/5 text-slate-400 border border-white/10 hover:text-white'
                    }`}
                  >
                    {profile.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Adjustable Mouse / Camera Look Sensitivity */}
          <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-slate-300">Fare / Bakış Hassasiyeti</span>
              <span className="font-mono-num font-bold text-sky-400">
                {Math.round(lookSensitivity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.35}
              max={2.0}
              step={0.05}
              value={lookSensitivity}
              onChange={(e) => onChangeSensitivity(parseFloat(e.target.value))}
              aria-label="Fare ve bakış hassasiyeti"
              className="w-full accent-sky-400 cursor-pointer"
            />
          </div>

          {/* Adjustable Game Speed */}
          <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-slate-300">Oyun Hızı</span>
              <span className="font-mono-num font-bold text-emerald-400">
                {Math.round(gameSpeed * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.7}
              max={1.4}
              step={0.05}
              value={gameSpeed}
              onChange={(e) => onChangeGameSpeed(parseFloat(e.target.value))}
              aria-label="Oyun hızı"
              className="w-full accent-emerald-400 cursor-pointer"
            />
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {[
                { label: 'Yavaş', value: 0.85 },
                { label: 'Normal', value: 1.0 },
                { label: 'Hızlı', value: 1.2 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onChangeGameSpeed(preset.value)}
                  className={`rounded-lg py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    Math.abs(gameSpeed - preset.value) < 0.03
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                      : 'bg-white/5 text-slate-400 border border-white/10 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Automatic Fire Toggle */}
          <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-left">
            <div>
              <div className="text-xs font-semibold text-slate-200">Otomatik Ateş</div>
              <div className="text-[11px] text-slate-400">Rakip nişangâha gelince ateş eder</div>
            </div>
            <button
              type="button"
              onClick={onToggleAutoFire}
              className={`min-w-[68px] rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                autoFire
                  ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/45'
                  : 'bg-white/5 text-slate-400 border border-white/15 hover:text-white'
              }`}
            >
              {autoFire ? 'AÇIK' : 'KAPALI'}
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={onResume}
              className="min-h-[46px] w-full rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400 active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              Devam Et
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onRestart}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition-colors hover:bg-white/10 whitespace-nowrap cursor-pointer"
              >
                Yeniden Başlat
              </button>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="min-h-[44px] w-full rounded-xl border border-white/10 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:text-white whitespace-nowrap cursor-pointer"
              >
                Ana Menü
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // GAME_OVER Summary
  const summary = hud.matchSummary;
  if (!summary) return null;

  const isWin = summary.winner === summary.playerTeam;
  const isDraw = summary.winner === 'draw';
  const accuracy =
    summary.shotsFired > 0
      ? Math.round((summary.playerHits / summary.shotsFired) * 100)
      : 0;

  const isTournament = summary.gameMode === 'tournament' && summary.tournamentTier !== undefined;
  const cup = summary.tournamentTier ? TOURNAMENT_CUPS[summary.tournamentTier] : null;
  const roundIndex = summary.tournamentRoundIndex ?? 0;
  const isTournamentChampion = isTournament && isWin && roundIndex === 2;
  const canAdvanceTournament = isTournament && isWin && roundIndex < 2;
  const nextRoundLabel = canAdvanceTournament ? TOURNAMENT_ROUND_LABELS[roundIndex + 1] : null;

  const currentIdx = ARENA_LIST.findIndex((a) => a.id === summary.arenaId);
  const nextArena =
    !isTournament && currentIdx >= 0 && currentIdx < ARENA_LIST.length - 1
      ? ARENA_LIST[currentIdx + 1]
      : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060D09]/85 p-4 sm:p-6">
      <div className="w-full max-w-md rounded-2xl border border-white/12 bg-[#0D1712] p-6 sm:p-7 text-center">
        <div className="text-xs font-semibold text-slate-400">
          {isTournament && cup
            ? `${cup.name} · ${TOURNAMENT_ROUND_LABELS[roundIndex]} · Skor ${summary.blueScore} — ${summary.redScore}`
            : `Maç Tamamlandı · Skor ${summary.blueScore} — ${summary.redScore}`}
        </div>
        <h2
          className={`mt-1 font-display text-4xl sm:text-5xl font-extrabold tracking-wide leading-none ${
            isTournamentChampion
              ? 'text-amber-400'
              : isDraw
                ? 'text-amber-400'
                : isWin
                  ? 'text-sky-400'
                  : 'text-red-400'
          }`}
        >
          {isTournamentChampion
            ? 'TURNUVA ŞAMPİYONU!'
            : canAdvanceTournament
              ? 'TUR ATLANDI!'
              : isDraw
                ? 'BERABERE'
                : isWin
                  ? 'MAÇI KAZANDIN!'
                  : isTournament
                    ? 'TURNUVADAN ELENDİN'
                    : 'MAÇI KAYBETTİN'}
        </h2>

        {isTournamentChampion && cup && (
          <div className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-amber-300">
            <Trophy className="h-4 w-4 text-amber-400" />
            <span>{cup.name} profiline eklendi!</span>
          </div>
        )}

        {/* Gold Earned Highlight */}
        <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-amber-400/25 bg-amber-950/30 px-4 py-3 text-center">
          <div className="text-xs text-amber-200/80">Kazanılan Altın</div>
          <div className="mt-0.5 font-mono-num text-2xl font-bold text-amber-400">
            +{summary.goldEarned} Altın
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            Eleme +{summary.elimGold} · Maç Ödülü +{summary.matchBonusGold}
            {summary.tournamentChampionBonus
              ? ` · Kupa Bonusu +${summary.tournamentChampionBonus}`
              : ''}
          </div>
        </div>

        {/* Stats Row */}
        <div className="mt-4 grid grid-cols-3 gap-3 border-y border-white/10 py-3.5 text-center">
          <div>
            <div className="text-xs text-slate-400">Eleme</div>
            <div className="mt-0.5 font-mono-num text-xl font-bold text-white">
              {summary.playerEliminations}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">İsabet</div>
            <div className="mt-0.5 font-mono-num text-xl font-bold text-white">
              %{accuracy}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Boya Atışı</div>
            <div className="mt-0.5 font-mono-num text-xl font-bold text-slate-200">
              {summary.shotsFired}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-5 flex flex-col gap-2.5">
          <div className="flex gap-2.5">
            {canAdvanceTournament && nextRoundLabel ? (
              <button
                type="button"
                onClick={onNextTournamentRound}
                className="min-h-[48px] flex-1 rounded-xl bg-amber-400 px-4 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap cursor-pointer"
              >
                Sıradaki Tur: {nextRoundLabel}
              </button>
            ) : isWin && nextArena ? (
              <button
                type="button"
                onClick={() => onNextArena(nextArena.id)}
                className="min-h-[48px] flex-1 rounded-xl bg-sky-500 px-4 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap cursor-pointer"
              >
                Sonraki Bölüm
              </button>
            ) : (
              <button
                type="button"
                onClick={onRestart}
                className="min-h-[48px] flex-1 rounded-xl bg-sky-500 px-4 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap cursor-pointer"
              >
                {isTournament ? 'Turnuvayı Tekrarla' : 'Tekrar Oyna'}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenShop}
              className="min-h-[48px] rounded-xl border border-amber-400/35 bg-amber-500/15 px-4 py-3 text-sm font-bold text-amber-300 transition-colors hover:bg-amber-500/25 whitespace-nowrap cursor-pointer"
            >
              Mağaza
            </button>
          </div>
          <div className="flex gap-2.5">
            {isWin && nextArena && (
              <button
                type="button"
                onClick={onRestart}
                className="min-h-[44px] flex-1 rounded-xl border border-white/12 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/8 whitespace-nowrap cursor-pointer"
              >
                Tekrar Oyna
              </button>
            )}
            <button
              type="button"
              onClick={onReturnToTitle}
              className="min-h-[44px] flex-1 rounded-xl border border-white/12 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:text-white whitespace-nowrap cursor-pointer"
            >
              Ana Menü
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
