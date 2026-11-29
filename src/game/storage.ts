import {
  ArenaId,
  BotDifficulty,
  PaintSkinId,
  PlayerProfile,
  TournamentState,
  TournamentTier,
  WeaponId,
} from './types';

const STORAGE_KEY = 'paintball_arena_profile_v1';
const DIFFICULTY_KEY = 'paintball_arena_bot_diff_v1';
const TOURNAMENT_KEY = 'paintball_arena_tournament_v1';

export const DEFAULT_PROFILE: PlayerProfile = {
  gold: 260,
  playerName: 'Kaptan',
  upgrades: {
    fireRate: 0,
    moveSpeed: 0,
    ammoCap: 0,
  },
  unlockedSkins: ['cobalt'],
  equippedSkin: 'cobalt',
  unlockedWeapons: ['standard', 'smg', 'burst'],
  equippedWeapon: 'standard',
  completedArenas: [],
  totalEliminations: 0,
  matchesWon: 0,
  trophies: {
    bronze: 0,
    silver: 0,
    gold: 0,
  },
};

export function loadProfile(): PlayerProfile {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_PROFILE,
        upgrades: { ...DEFAULT_PROFILE.upgrades },
        trophies: { ...DEFAULT_PROFILE.trophies },
      };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const validWeapons: WeaponId[] = [
      'standard',
      'smg',
      'burst',
      'scatter',
      'sniper',
      'dual',
      'lmg',
      'rail',
    ];
    const parsedUnlocked = Array.isArray(parsed.unlockedWeapons)
      ? parsed.unlockedWeapons.filter((w): w is WeaponId => validWeapons.includes(w as WeaponId))
      : [];
    const unlockedWeapons = Array.from(
      new Set<WeaponId>(['standard', 'smg', 'burst', ...parsedUnlocked])
    );
    const equippedWeapon: WeaponId =
      parsed.equippedWeapon && validWeapons.includes(parsed.equippedWeapon)
        ? parsed.equippedWeapon
        : 'standard';
    const validArenas: ArenaId[] = [
      'bursa_uludag',
      'akdamar_van',
      'training_yard',
      'cqb_hangar',
      'champions_dome',
    ];
    const rawName = typeof parsed.playerName === 'string' ? parsed.playerName.trim().slice(0, 18) : '';
    const trophies = {
      bronze: clampCount(parsed.trophies?.bronze),
      silver: clampCount(parsed.trophies?.silver),
      gold: clampCount(parsed.trophies?.gold),
    };
    return {
      gold:
        typeof parsed.gold === 'number' && Number.isFinite(parsed.gold)
          ? Math.max(0, Math.floor(parsed.gold))
          : DEFAULT_PROFILE.gold,
      playerName: rawName.length >= 2 ? rawName : DEFAULT_PROFILE.playerName,
      upgrades: {
        fireRate: clampLevel(parsed.upgrades?.fireRate),
        moveSpeed: clampLevel(parsed.upgrades?.moveSpeed),
        ammoCap: clampLevel(parsed.upgrades?.ammoCap),
      },
      unlockedSkins:
        Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length > 0
          ? (Array.from(new Set(['cobalt', ...parsed.unlockedSkins])) as PaintSkinId[])
          : ['cobalt'],
      equippedSkin: parsed.equippedSkin ?? 'cobalt',
      unlockedWeapons,
      equippedWeapon,
      completedArenas: Array.isArray(parsed.completedArenas)
        ? Array.from(
            new Set(
              parsed.completedArenas.filter((id): id is ArenaId =>
                validArenas.includes(id as ArenaId)
              )
            )
          )
        : [],
      totalEliminations: typeof parsed.totalEliminations === 'number' ? parsed.totalEliminations : 0,
      matchesWon: typeof parsed.matchesWon === 'number' ? parsed.matchesWon : 0,
      trophies,
    };
  } catch {
    return {
      ...DEFAULT_PROFILE,
      upgrades: { ...DEFAULT_PROFILE.upgrades },
      trophies: { ...DEFAULT_PROFILE.trophies },
    };
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function loadBotDifficulty(): BotDifficulty {
  try {
    const raw = window.localStorage.getItem(DIFFICULTY_KEY);
    if (raw === 'rookie' || raw === 'amateur' || raw === 'pro') {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'amateur';
}

export function saveBotDifficulty(diff: BotDifficulty): void {
  try {
    window.localStorage.setItem(DIFFICULTY_KEY, diff);
  } catch {
    // ignore
  }
}

export function loadTournamentState(): TournamentState | null {
  try {
    const raw = window.localStorage.getItem(TOURNAMENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TournamentState>;
    const validTiers: TournamentTier[] = ['bronze', 'silver', 'gold'];
    if (!parsed.tier || !validTiers.includes(parsed.tier)) return null;
    const roundIndex =
      typeof parsed.roundIndex === 'number' && Number.isFinite(parsed.roundIndex)
        ? Math.max(0, Math.min(2, Math.floor(parsed.roundIndex)))
        : 0;
    const status =
      parsed.status === 'won' || parsed.status === 'eliminated' || parsed.status === 'in_progress'
        ? parsed.status
        : 'in_progress';
    return { tier: parsed.tier, roundIndex, status };
  } catch {
    return null;
  }
}

export function saveTournamentState(state: TournamentState | null): void {
  try {
    if (!state) {
      window.localStorage.removeItem(TOURNAMENT_KEY);
    } else {
      window.localStorage.setItem(TOURNAMENT_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore
  }
}

function clampLevel(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(5, Math.floor(val)));
}

function clampCount(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(999, Math.floor(val)));
}
