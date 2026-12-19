import type { BossRecord } from '../database/db';

/**
 * D-B4 (decyzja właściciela 19.12.2026): bossowie endgame 103–110 mają dawać dobre nagrody także na limicie poziomu 120,
 * gdzie EXP już się nie nalicza. Autorski balans Idle — NIE dane Metin2: Yang z `mob_proto` × ENDGAME_BOSS_YANG_MULTIPLIER.
 * Przy ≈ 2 250 Yang z mob_proto daje to ≈ 45 tys. Yang za zwycięstwo (≈ 15–20 min polowania na poz. 120 wg symulacji R).
 */
export const ENDGAME_BOSS_YANG_MULTIPLIER = 20;
export const ENDGAME_BOSS_MIN_LEVEL = 103;
export const ENDGAME_BOSS_MAX_LEVEL = 110;

export function isEndgameRewardBoss(boss: Pick<BossRecord, 'level'>): boolean {
  return typeof boss.level === 'number' && boss.level >= ENDGAME_BOSS_MIN_LEVEL && boss.level <= ENDGAME_BOSS_MAX_LEVEL;
}

/** Yang za zwycięstwo z bossem (z mnożnikiem endgame dla bossów 103–110). */
export function bossYangReward(boss: Pick<BossRecord, 'level' | 'yang'>): number {
  const base = Number.isSafeInteger(boss.yang) && (boss.yang as number) > 0 ? boss.yang as number : 0;
  return isEndgameRewardBoss(boss) ? base * ENDGAME_BOSS_YANG_MULTIPLIER : base;
}
