import React from 'react';
import { ARENA_LIST } from '../game/arenas';
import { ArenaId, HudSnapshot } from '../game/types';

interface MatchModalProps {
  hud: HudSnapshot;
  lookSensitivity: number;
  onChangeSensitivity: (val: number) => void;
  onResume: () => void;
  onRestart: () => void;
  onNextArena: (nextId: ArenaId) => void;
  onOpenShop: () => void;
  onReturnToTitle: () => void;
}

export const MatchModal: React.FC<MatchModalProps> = ({
  hud,
  lookSensitivity,
  onChangeSensitivity,
  onResume,
  onRestart,
  onNextArena,
  onOpenShop,
  onReturnToTitle,
}) => {
  if (hud.gameState !== 'PAUSED' && hud.gameState !== 'GAME_OVER') {
    return null;
  }

  if (hud.gameState === 'PAUSED') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060D09]/82 p-5">
        <div className="w-full max-w-sm rounded-2xl border border-white/12 bg-[#0D1712] p-6 sm:p-7 text-center">
          <h2 className="font-display text-4xl font-extrabold tracking-wide text-white">
            OYUN DURAKLATILDI
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Mavi {hud.blueScore} — {hud.redScore} Kırmızı · Hedef {hud.targetScore}
          </p>

          {/* Adjustable Mouse / Camera Look Sensitivity */}
          <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3">
            <div className="flex items-center justify-between text-xs mb-1.5">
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

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="min-h-[48px] w-full rounded-xl bg-sky-500 px-5 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400 active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              Devam Et
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="min-h-[48px] w-full rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-slate-100 transition-colors hover:bg-white/10 active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              Yeniden Başlat
            </button>
            <button
              type="button"
              onClick={onReturnToTitle}
              className="min-h-[48px] w-full rounded-xl border border-white/10 px-5 py-3 text-sm font-medium text-slate-300 transition-colors hover:text-white active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              Ana Menü
            </button>
          </div>
        </div>
      </div>
    );
  }

  // GAME_OVER Summary
  const summary = hud.matchSummary;
  if (!summary) return null;

  const isWin = summary.winner === 'blue';
  const isDraw = summary.winner === 'draw';
  const accuracy =
    summary.shotsFired > 0
      ? Math.round((summary.playerHits / summary.shotsFired) * 100)
      : 0;

  const currentIdx = ARENA_LIST.findIndex((a) => a.id === summary.arenaId);
  const nextArena = currentIdx >= 0 && currentIdx < ARENA_LIST.length - 1 ? ARENA_LIST[currentIdx + 1] : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060D09]/85 p-4 sm:p-6">
      <div className="w-full max-w-md rounded-2xl border border-white/12 bg-[#0D1712] p-6 sm:p-7 text-center">
        <div className="text-xs font-semibold text-slate-400">
          Maç Tamamlandı · Skor {summary.blueScore} — {summary.redScore}
        </div>
        <h2
          className={`mt-1 font-display text-5xl font-extrabold tracking-wide leading-none ${
            isDraw ? 'text-amber-400' : isWin ? 'text-sky-400' : 'text-red-400'
          }`}
        >
          {isDraw ? 'BERABERE' : isWin ? 'MAÇI KAZANDIN!' : 'MAÇI KAYBETTİN'}
        </h2>

        {/* Gold Earned Highlight */}
        <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-amber-400/25 bg-amber-950/30 px-4 py-3 text-center">
          <div className="text-xs text-amber-200/80">Kazanılan Altın</div>
          <div className="mt-0.5 font-mono-num text-2xl font-bold text-amber-400">
            +{summary.goldEarned} Altın
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            Eleme +{summary.elimGold} · Maç Ödülü +{summary.matchBonusGold}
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
            {isWin && nextArena ? (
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
                Tekrar Oyna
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
