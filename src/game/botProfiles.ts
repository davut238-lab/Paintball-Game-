import {
  BotDifficulty,
  BotDifficultyProfile,
  TournamentCupConfig,
  TournamentTier,
} from './types';

export const BOT_DIFFICULTY_PROFILES: Record<BotDifficulty, BotDifficultyProfile> = {
  rookie: {
    id: 'rookie',
    label: 'Çaylak',
    shortDesc: 'Daha düşük isabet, yavaş tepki, temel siper kullanımı',
    accuracyLabel: '%38 İsabet',
    aimJitterAdd: 0.135,
    aimTrackRate: 3.4,
    reactionMult: 1.55,
    fireRateMult: 0.72,
    speedMult: 0.88,
    flankChance: 0.22,
    lowAmmoReloadRatio: 0.12,
    leadFactor: 0.0,
    coverRelocateBaseSec: 6.8,
    peekBurstTolerance: 0.44,
  },
  amateur: {
    id: 'amateur',
    label: 'Amatör',
    shortDesc: 'Dengeli isabet, siperde şarjör yenileme ve kanat koşuları',
    accuracyLabel: '%64 İsabet',
    aimJitterAdd: 0.042,
    aimTrackRate: 5.8,
    reactionMult: 1.0,
    fireRateMult: 1.0,
    speedMult: 1.0,
    flankChance: 0.56,
    lowAmmoReloadRatio: 0.24,
    leadFactor: 0.35,
    coverRelocateBaseSec: 5.0,
    peekBurstTolerance: 0.34,
  },
  pro: {
    id: 'pro',
    label: 'Turnuva Pro',
    shortDesc: 'Yüksek isabet, hedef öngörüsü, koordineli kanat baskını ve hızlı siper geçişi',
    accuracyLabel: '%88 İsabet',
    aimJitterAdd: -0.028,
    aimTrackRate: 9.2,
    reactionMult: 0.62,
    fireRateMult: 1.24,
    speedMult: 1.12,
    flankChance: 0.86,
    lowAmmoReloadRatio: 0.32,
    leadFactor: 0.78,
    coverRelocateBaseSec: 3.6,
    peekBurstTolerance: 0.25,
  },
};

export const BOT_DIFFICULTY_LIST: BotDifficultyProfile[] = [
  BOT_DIFFICULTY_PROFILES.rookie,
  BOT_DIFFICULTY_PROFILES.amateur,
  BOT_DIFFICULTY_PROFILES.pro,
];

export const TOURNAMENT_ROUND_LABELS: [string, string, string] = [
  'Çeyrek Final',
  'Yarı Final',
  'Büyük Final',
];

export const TOURNAMENT_CUPS: Record<TournamentTier, TournamentCupConfig> = {
  bronze: {
    tier: 'bronze',
    name: 'Bronz Kupa',
    difficulty: 'rookie',
    arenas: ['training_yard', 'bursa_uludag', 'akdamar_van'],
    championGoldBonus: 420,
    targetScore: 15,
    subtitle: 'Çaylak Botlar · 3 Tur Eleme',
  },
  silver: {
    tier: 'silver',
    name: 'Gümüş Kupa',
    difficulty: 'amateur',
    arenas: ['bursa_uludag', 'cqb_hangar', 'akdamar_van'],
    championGoldBonus: 720,
    targetScore: 18,
    subtitle: 'Amatör Botlar · 3 Tur Eleme',
  },
  gold: {
    tier: 'gold',
    name: 'Altın Şampiyonluk Kupası',
    difficulty: 'pro',
    arenas: ['cqb_hangar', 'champions_dome', 'akdamar_van'],
    championGoldBonus: 1200,
    targetScore: 22,
    subtitle: 'Turnuva Pro Botlar · 3 Tur Eleme',
  },
};

export const TOURNAMENT_CUP_LIST: TournamentCupConfig[] = [
  TOURNAMENT_CUPS.bronze,
  TOURNAMENT_CUPS.silver,
  TOURNAMENT_CUPS.gold,
];
