import { findRefineRecipe, type RefineRecipe } from './refineRecipes';
/**
 * Jawny balans ulepszania Idle. To nie jest tabela refine_proto z serwera Metin2:
 * bez pełnych receptur źródłowych nie pobieramy fikcyjnych materiałów.
 * Decyzja właściciela 19.12.2026: zwykła próba bez zwoju przy porażce niszczy przedmiot (jak w Metin2);
 * ochronę dają zwoje (refineScrolls.ts).
 */
export const REFINE_MAX_LEVEL = 9;
export const REFINE_STEPS = [
  { level: 0, successChance: 90, yangCost: 1_000 },
  { level: 1, successChance: 85, yangCost: 2_500 },
  { level: 2, successChance: 80, yangCost: 5_000 },
  { level: 3, successChance: 70, yangCost: 10_000 },
  { level: 4, successChance: 60, yangCost: 20_000 },
  { level: 5, successChance: 50, yangCost: 40_000 },
  { level: 6, successChance: 40, yangCost: 75_000 },
  { level: 7, successChance: 30, yangCost: 125_000 },
  { level: 8, successChance: 20, yangCost: 200_000 }
] as const;

export type RefineAttemptResult =
  | { ok: true; success: true; nextLevel: number; yangSpent: number; message: string }
  | { ok: true; success: false; nextLevel: number; yangSpent: number; message: string }
  | { ok: false; success: false; nextLevel: number; yangSpent: 0; reason: string };

export function refineStep(level: number) {
  if (!Number.isInteger(level) || level < 0 || level >= REFINE_MAX_LEVEL) return null;
  return REFINE_STEPS[level] ?? null;
}

export function attemptRefinement(
  level: number,
  yang: number,
  roll = Math.random()
): RefineAttemptResult {
  const step = refineStep(level);
  if (!step) return { ok: false, success: false, nextLevel: Math.max(0, Math.min(REFINE_MAX_LEVEL, Math.floor(level || 0))), yangSpent: 0, reason: 'Przedmiot osiągnął maksymalny poziom +9 lub ma nieprawidłowy poziom.' };
  if (!Number.isSafeInteger(yang) || yang < step.yangCost) {
    return { ok: false, success: false, nextLevel: level, yangSpent: 0, reason: `Potrzeba ${step.yangCost.toLocaleString('pl-PL')} Yang.` };
  }
  if (!Number.isFinite(roll) || roll < 0 || roll >= 1) {
    return { ok: false, success: false, nextLevel: level, yangSpent: 0, reason: 'Nieprawidłowy wynik losowania.' };
  }
  const success = roll < step.successChance / 100;
  return success
    ? { ok: true, success: true, nextLevel: level + 1, yangSpent: step.yangCost, message: `Ulepszanie udane! Przedmiot osiągnął +${level + 1}.` }
    : { ok: true, success: false, nextLevel: level, yangSpent: step.yangCost, message: `Ulepszanie nieudane. Przedmiot pozostaje na +${level}; Yang zostały zużyte.` };
}

export type RefinableProtoLink = { id: number; refine: number | null; refineSet: number | null };

/** A real TMP4 refine link must point to another VNUM and use a positive refine_set. */
export function hasRefinePath<T extends RefinableProtoLink>(item: T | null | undefined): item is T & { id: number; refine: number; refineSet: number } {
  return Boolean(item &&
    Number.isSafeInteger(item.id) && item.id > 0 &&
    Number.isSafeInteger(item.refine) && (item.refine as number) > 0 &&
    item.refine !== item.id &&
    Number.isSafeInteger(item.refineSet) && (item.refineSet as number) > 0
  );
}

/**
 * Decyzja właściciela 18.12.2026: dopóki nie ma zweryfikowanego refine_proto, ulepszanie +0–+9 działa
 * według jawnej tabeli Idle (REFINE_STEPS): tylko Yang, bez materiałów. Od 19.12.2026 nieudana zwykła próba
 * niszczy przedmiot (failurePolicy 'destroy'), tak jak receptura źródłowa. Zaimportowana receptura źródłowa ma zawsze pierwszeństwo.
 * Zwoje ulepszania korzystają z szansy z tej tabeli i zachowują własne zasady porażki.
 */
export type ResolvedRefineRecipe = RefineRecipe & { idleFallback?: true };

export function resolveRefineRecipe(recipes: RefineRecipe[], refineSet: number | null | undefined, level: number): ResolvedRefineRecipe | null {
  const imported = findRefineRecipe(recipes, refineSet);
  if (imported) return imported;
  if (!Number.isSafeInteger(refineSet) || (refineSet as number) <= 0) return null;
  const step = refineStep(level);
  if (!step) return null;
  return { refineSet: refineSet as number, successChance: step.successChance, yangCost: step.yangCost, materials: [], failurePolicy: 'destroy', idleFallback: true };
}
