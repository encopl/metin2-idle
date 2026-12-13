/**
 * Adapter dla tabeli SQL refine_proto w TMP4.
 * Tabela jest indeksowana przez id (= item_proto.refine_set), nie przez poziom.
 * Zwykła ścieżka DoRefine w char_item.cpp niszczy przedmiot bazowy po porażce.
 */
export type RefineMaterial = { vnum: number; quantity: number };
export type RefineRecipe = {
  refineSet: number;
  successChance: number;
  yangCost: number;
  materials: RefineMaterial[];
  failurePolicy: 'destroy';
};
export type RefineRecipeLoad = { recipes: RefineRecipe[]; rejected: number[] };

const isNonNegativeInt = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;
const isPositiveInt = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) > 0;

function normalizeRecipe(value: unknown): RefineRecipe | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const refineSet = row.refineSet ?? row.id;
  const successChance = row.successChance ?? row.prob;
  const yangCost = row.yangCost ?? row.cost;
  if (!isPositiveInt(refineSet) || !isNonNegativeInt(successChance) || successChance > 100 || !isNonNegativeInt(yangCost)) return null;

  let materials: RefineMaterial[];
  if (Array.isArray(row.materials)) {
    materials = [];
    for (const material of row.materials) {
      if (!material || typeof material !== 'object') return null;
      const item = material as Record<string, unknown>;
      const vnum = item.vnum;
      const quantity = item.quantity ?? item.count;
      if (!isPositiveInt(vnum) || !isPositiveInt(quantity)) return null;
      materials.push({ vnum, quantity });
    }
  } else {
    const count = row.material_count;
    if (!isNonNegativeInt(count) || count > 5) return null;
    materials = [];
    for (let index = 0; index < count; index += 1) {
      const vnum = row['vnum' + index];
      const quantity = row['count' + index];
      if (!isPositiveInt(vnum) || !isPositiveInt(quantity)) return null;
      materials.push({ vnum, quantity });
    }
  }

  if (materials.length > 5) return null;
  return { refineSet, successChance, yangCost, materials, failurePolicy: 'destroy' };
}

export function validateRefineRecipe(value: unknown): value is RefineRecipe {
  const normalized = normalizeRecipe(value);
  return normalized !== null;
}

export function loadRefineRecipes(input: unknown): RefineRecipeLoad {
  const rows = Array.isArray(input) ? input : input && typeof input === 'object' && Array.isArray((input as { records?: unknown }).records)
    ? (input as { records: unknown[] }).records : [];
  const recipes: RefineRecipe[] = [];
  const rejected: number[] = [];
  const seen = new Set<number>();
  rows.forEach((row, index) => {
    const normalized = normalizeRecipe(row);
    if (!normalized || seen.has(normalized.refineSet)) { rejected.push(index); return; }
    seen.add(normalized.refineSet);
    recipes.push(normalized);
  });
  return { recipes, rejected };
}

export function findRefineRecipe(recipes: RefineRecipe[], refineSet: number | null | undefined): RefineRecipe | null {
  if (!isPositiveInt(refineSet)) return null;
  return recipes.find(recipe => recipe.refineSet === refineSet) ?? null;
}
