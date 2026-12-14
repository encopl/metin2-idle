export type DragonSoulType = 'diamond' | 'ruby' | 'jade' | 'sapphire' | 'garnet' | 'onyx';
export interface DragonSoulAdditionalApply { type: string; value: number; }

/** AdditionalApplys imported from dragon_soul_table.txt. All source weights are 10. */
export const DRAGON_SOUL_ADDITIONAL_APPLIES: Readonly<Record<DragonSoulType, readonly DragonSoulAdditionalApply[]>> = {
  diamond: [
    { type: 'MAGIC_ATT_GRADE', value: 15 }, { type: 'MAGIC_DEF_GRADE', value: 15 },
    { type: 'SKILL_DAMAGE_BONUS', value: 15 }, { type: 'SKILL_DEFEND_BONUS', value: 15 }
  ],
  ruby: [
    { type: 'ATT_BONUS', value: 300 }, { type: 'DEF_BONUS', value: 200 },
    { type: 'NORMAL_HIT_DAMAGE_BONUS', value: 15 }, { type: 'NORMAL_HIT_DEFEND_BONUS', value: 15 }
  ],
  jade: [
    { type: 'MAX_HP', value: 3000 }, { type: 'HP_REGEN', value: 10 }, { type: 'STEAL_HP', value: 10 },
    { type: 'KILL_HP_RECOVER', value: 5 }, { type: 'MAX_HP_PCT', value: 20 }
  ],
  sapphire: [
    { type: 'ATT_BONUS_TO_WARRIOR', value: 15 }, { type: 'ATT_BONUS_TO_ASSASSIN', value: 15 },
    { type: 'ATT_BONUS_TO_SURA', value: 15 }, { type: 'ATT_BONUS_TO_SHAMAN', value: 15 },
    { type: 'RESIST_WARRIOR', value: 15 }, { type: 'RESIST_ASSASSIN', value: 15 },
    { type: 'RESIST_SURA', value: 15 }, { type: 'RESIST_SHAMAN', value: 15 }
  ],
  garnet: [
    { type: 'MAX_SP', value: 1500 }, { type: 'SP_REGEN', value: 10 }, { type: 'STEAL_SP', value: 10 },
    { type: 'KILL_SP_RECOVER', value: 5 }, { type: 'MAX_SP_PCT', value: 20 }
  ],
  onyx: [
    { type: 'BLOCK', value: 10 }, { type: 'DODGE', value: 10 }, { type: 'REFLECT_MELEE', value: 10 },
    { type: 'RESIST_CRITICAL', value: 10 }, { type: 'RESIST_PENETRATE', value: 10 }
  ]
};

/**
 * Imported ApplyNumSettings: total additional attributes = basis + [add_min, add_max].
 * Source rows: basis [1, 1, 1, 2, 2], add_min [0, 0, 0, 0, 0], add_max [0, 1, 2, 2, 3].
 * Legendary grade 4 is intentionally overridden by the Idle rule below (full canonical set).
 */
export const DRAGON_SOUL_ADDITIONAL_APPLY_MIN: readonly number[] = [1, 1, 1, 2, 2];
export const DRAGON_SOUL_ADDITIONAL_APPLY_MAX: readonly number[] = [1, 2, 3, 4, 5];

export function completeDragonSoulAdditionalApplies(type: DragonSoulType): DragonSoulAdditionalApply[] {
  return DRAGON_SOUL_ADDITIONAL_APPLIES[type].map(apply => ({ ...apply }));
}

export function rollDragonSoulAdditionalApplies(type: DragonSoulType, grade: number, random: () => number = Math.random): DragonSoulAdditionalApply[] {
  const safeGrade = Math.max(0, Math.min(4, Math.floor(Number.isFinite(grade) ? grade : 0)));
  if (safeGrade === 4) return completeDragonSoulAdditionalApplies(type);
  const min = DRAGON_SOUL_ADDITIONAL_APPLY_MIN[safeGrade];
  const max = DRAGON_SOUL_ADDITIONAL_APPLY_MAX[safeGrade];
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 0 || max < min) return [];
  const safeRoll = (): number | null => {
    const raw = random();
    return Number.isFinite(raw) && raw >= 0 && raw < 1 ? raw : null;
  };
  const countRoll = safeRoll();
  if (countRoll === null) return [];
  const count = min + Math.floor(countRoll * (max - min + 1));
  const pool = [...DRAGON_SOUL_ADDITIONAL_APPLIES[type]];
  const selected: DragonSoulAdditionalApply[] = [];
  while (selected.length < count && pool.length) {
    const selectionRoll = safeRoll();
    if (selectionRoll === null) return [];
    const index = Math.floor(selectionRoll * pool.length);
    selected.push(pool.splice(index, 1)[0]);
  }
  return selected;
}

/** Grade-4 stones always carry the full canonical set, including legacy stones created before this rule. */
export function dragonSoulAdditionalAppliesForStone(
  type: DragonSoulType,
  grade: number,
  existing: readonly DragonSoulAdditionalApply[] = []
): DragonSoulAdditionalApply[] {
  if (grade >= 4) return completeDragonSoulAdditionalApplies(type);
  return existing.map(apply => ({ ...apply }));
}
