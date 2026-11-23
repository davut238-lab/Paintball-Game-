import { ArenaId, PaintSkinId, PlayerProfile, WeaponId } from './types';

const STORAGE_KEY = 'paintball_arena_profile_v1';

export const DEFAULT_PROFILE: PlayerProfile = {
  gold: 260,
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
};

export function loadProfile(): PlayerProfile {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE, upgrades: { ...DEFAULT_PROFILE.upgrades } };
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
    return {
      gold: typeof parsed.gold === 'number' && Number.isFinite(parsed.gold) ? Math.max(0, Math.floor(parsed.gold)) : DEFAULT_PROFILE.gold,
      upgrades: {
        fireRate: clampLevel(parsed.upgrades?.fireRate),
        moveSpeed: clampLevel(parsed.upgrades?.moveSpeed),
        ammoCap: clampLevel(parsed.upgrades?.ammoCap),
      },
      unlockedSkins: Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length > 0
        ? (Array.from(new Set(['cobalt', ...parsed.unlockedSkins])) as PaintSkinId[])
        : ['cobalt'],
      equippedSkin: parsed.equippedSkin ?? 'cobalt',
      unlockedWeapons,
      equippedWeapon,
      completedArenas: Array.isArray(parsed.completedArenas)
        ? (Array.from(new Set(parsed.completedArenas)) as ArenaId[])
        : [],
      totalEliminations: typeof parsed.totalEliminations === 'number' ? parsed.totalEliminations : 0,
      matchesWon: typeof parsed.matchesWon === 'number' ? parsed.matchesWon : 0,
    };
  } catch {
    return { ...DEFAULT_PROFILE, upgrades: { ...DEFAULT_PROFILE.upgrades } };
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

function clampLevel(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(5, Math.floor(val)));
}
