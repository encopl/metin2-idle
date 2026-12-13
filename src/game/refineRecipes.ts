/** Walidacja receptur refine_proto. Puste źródło oznacza brak potwierdzonych receptur. */
export type RefineMaterial = { vnum: number; quantity: number };
export type RefineRecipe = {
  refineSet: number;
  level: number;
  successChance: number;
  yangCost: number;
  materials: RefineMaterial[];
  failurePolicy?: 'keep' | 'downgrade' | 'destroy';
};
export type RefineRecipeLoad = { recipes: RefineRecipe[]; rejected: number[] };

const isPositiveInt = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) > 0;

export function validateRefineRecipe(value: unknown): value is RefineRecipe {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  if (!isPositiveInt(row.refineSet) || !Number.isInteger(row.level) || (row.level as number) < 0 || (row.level as number) > 8) return false;
  if (!Number.isFinite(row.successChance) || (row.successChance as number) < 0 || (row.successChance as number) > 100) return false;
  if (!Number.isSafeInteger(row.yangCost) || (row.yangCost as number) < 0) return false;
  if (row.failurePolicy !== undefined && !['keep', 'downgrade', 'destroy'].includes(String(row.failurePolicy))) return false;
  if (!Array.isArray(row.materials)) return false;
  return row.materials.every(material => {
    if (!material || typeof material !== 'object') return false;
    const item = material as Record<string, unknown>;
    return isPositiveInt(item.vnum) && isPositiveInt(item.quantity);
  });
}

export function loadRefineRecipes(input: unknown): RefineRecipeLoad {
  const rows = Array.isArray(input) ? input : input && typeof input === 'object' && Array.isArray((input as { records?: unknown }).records)
    ? (input as { records: unknown[] }).records : [];
  const recipes: RefineRecipe[] = [];
  const rejected: number[] = [];
  const seen = new Set<string>();
  rows.forEach((row, index) => {
    if (!validateRefineRecipe(row)) { rejected.push(index); return; }
    const key = row.refineSet + ':' + row.level;
    if (seen.has(key)) { rejected.push(index); return; }
    seen.add(key);
    recipes.push({ ...row, materials: row.materials.map(material => ({ ...material })) });
  });
  return { recipes, rejected };
}

export function findRefineRecipe(recipes: RefineRecipe[], refineSet: number | null | undefined, level: number): RefineRecipe | null {
  if (!isPositiveInt(refineSet) || !Number.isInteger(level)) return null;
  return recipes.find(recipe => recipe.refineSet === refineSet && recipe.level === level) ?? null;
}
