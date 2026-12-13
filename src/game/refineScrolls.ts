/**
 * Reguły wariantów DoRefineWithScroll z TMP4.
 * Identyfikatory scrolli to enum wartości item_proto.value[0], NIE VNUM przedmiotu.
 * Bez item_proto nie da się bezpiecznie przypisać im konkretnych przedmiotów w grze.
 */
export type RefineScrollKind =
  | 'chukbok' | 'hyuniron-china' | 'yongsin' | 'musin'
  | 'yagong' | 'memo' | 'blue-dragon';

export type RefineScrollContext = {
  refineLevel: number;
  targetKind?: 'item' | 'metin';
  memoRequiredLevel?: number;
  hasDowngradeTarget: boolean;
  baseSuccessChance: number;
};

export type RefineScrollRule = {
  kind: RefineScrollKind;
  successChance: number;
  failure: 'destroy' | 'downgrade' | 'preserve';
  valid: boolean;
  reason?: string;
};

// Z tabeli źródłowej char_item.cpp: tablice indeksowane poziomem +0..+8.
export const YONGSIN_CHANCES = [100, 75, 65, 55, 45, 40, 35, 25, 20] as const;
export const YAGONG_CHANCES = [100, 100, 90, 80, 70, 60, 50, 30, 20] as const;

export function resolveRefineScrollRule(
  kind: RefineScrollKind,
  context: RefineScrollContext
): RefineScrollRule {
  const { refineLevel, hasDowngradeTarget, baseSuccessChance } = context;
  if (!Number.isInteger(refineLevel) || refineLevel < 0 || refineLevel > 8 ||
      !Number.isInteger(baseSuccessChance) || baseSuccessChance < 0 || baseSuccessChance > 100) {
    return { kind, successChance: 0, failure: 'preserve', valid: false, reason: 'Nieprawidłowy poziom lub bazowa szansa receptury.' };
  }

  const downgradeOrPreserve = hasDowngradeTarget ? 'downgrade' : 'preserve';
  switch (kind) {
    case 'chukbok':
      return { kind, successChance: baseSuccessChance, failure: downgradeOrPreserve, valid: true };
    case 'hyuniron-china':
      // W TMP4 ten wariant ustawia bDestroyWhenFail=true; pozostawia bazowe prt->prob.
      return { kind, successChance: baseSuccessChance, failure: 'destroy', valid: true };
    case 'yongsin':
      return { kind, successChance: YONGSIN_CHANCES[refineLevel], failure: downgradeOrPreserve, valid: true };
    case 'yagong':
      return { kind, successChance: YAGONG_CHANCES[refineLevel], failure: downgradeOrPreserve, valid: true };
    case 'musin':
      return refineLevel >= 4
        ? { kind, successChance: 0, failure: 'preserve', valid: false, reason: 'Zwój Mistrza działa wyłącznie do poziomu +3.' }
        : { kind, successChance: 100, failure: 'preserve', valid: true };
    case 'memo':
      return context.memoRequiredLevel !== refineLevel
        ? { kind, successChance: 0, failure: 'preserve', valid: false, reason: 'Poziom przedmiotu nie pasuje do zwoju absorpcji.' }
        : { kind, successChance: 100, failure: 'preserve', valid: true };
    case 'blue-dragon':
      return context.targetKind !== 'metin' || refineLevel !== 4
        ? { kind, successChance: 0, failure: 'preserve', valid: false, reason: 'Zwój Błękitnego Smoka wymaga kamienia Metin na poziomie +4.' }
        : { kind, successChance: 80, failure: 'preserve', valid: true };
  }
}

/** Wynik samego rzutu. Zużycie Yang, materiałów i zwoju następuje w osobnej transakcji gry. */
export function resolveScrollAttempt(rule: RefineScrollRule, roll: number) {
  if (!rule.valid) return { ok: false as const, reason: rule.reason ?? 'Nieprawidłowy zwój.' };
  if (!Number.isInteger(roll) || roll < 1 || roll > 100) return { ok: false as const, reason: 'Nieprawidłowy wynik losowania.' };
  return { ok: true as const, success: roll <= rule.successChance, failure: rule.failure, successChance: rule.successChance };
}
