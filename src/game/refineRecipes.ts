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


export type RefineMaterialInventoryEntry = {
  vnum?: number;
  quantity: number;
  refineLevel?: number;
  expiresAt?: number;
  dragonSoulAdditionalApplies?: { type: string; value: number }[];
};
export type ImportedRefineAttempt =
  | { ok: true; success: boolean; yangSpent: number; roll: number }
  | { ok: false; reason: string };

export function attemptImportedRefinement(recipe: RefineRecipe, yang: number, roll: number): ImportedRefineAttempt {
  if (!validateRefineRecipe(recipe)) return { ok: false, reason: 'Nieprawidłowa receptura ulepszania.' };
  if (!Number.isSafeInteger(yang) || yang < recipe.yangCost) return { ok: false, reason: 'Brakuje prawidłowej ilości Yang. Potrzeba ' + recipe.yangCost.toLocaleString('pl-PL') + '.' };
  if (!Number.isSafeInteger(roll) || roll < 1 || roll > 100) return { ok: false, reason: 'Nieprawidłowy wynik losowania.' };
  return { ok: true, success: roll <= recipe.successChance, yangSpent: recipe.yangCost, roll };
}

export function consumeRefineMaterials<T extends RefineMaterialInventoryEntry>(
  inventory: T[],
  materials: RefineMaterial[]
): T[] | null {
  if (!Array.isArray(inventory) || !Array.isArray(materials)) return null;
  const required = new Map<number, number>();
  for (const material of materials) {
    if (!material || !isPositiveInt(material.vnum) || !isPositiveInt(material.quantity)) return null;
    const total = (required.get(material.vnum) ?? 0) + material.quantity;
    if (!Number.isSafeInteger(total)) return null;
    required.set(material.vnum, total);
  }
  for (const item of inventory) {
    if (!item || !isPositiveInt(item.quantity) ||
        (item.vnum !== undefined && !isPositiveInt(item.vnum)) ||
        (item.refineLevel !== undefined && !isNonNegativeInt(item.refineLevel)) ||
        (item.expiresAt !== undefined && (!Number.isSafeInteger(item.expiresAt) || item.expiresAt <= 0)) ||
        (item.dragonSoulAdditionalApplies !== undefined && (!Array.isArray(item.dragonSoulAdditionalApplies) ||
          item.dragonSoulAdditionalApplies.some(apply => !apply || typeof apply.type !== 'string' || !Number.isFinite(apply.value))))) return null;
  }
  for (const [vnum, quantity] of required) {
    const available = inventory.filter(item =>
      item.vnum === vnum &&
      (item.refineLevel ?? 0) === 0 &&
      item.expiresAt === undefined &&
      !item.dragonSoulAdditionalApplies?.length
    ).reduce((sum, item) => sum + item.quantity, 0);
    if (!Number.isSafeInteger(available) || available < quantity) return null;
  }
  const next = inventory.map(item => ({ ...item }));
  for (const [vnum, needed] of required) {
    let remaining = needed;
    for (const item of next) {
      if (item.vnum !== vnum || (item.refineLevel ?? 0) !== 0 ||
          item.expiresAt !== undefined || item.dragonSoulAdditionalApplies?.length || remaining <= 0) continue;
      const used = Math.min(item.quantity, remaining);
      item.quantity -= used;
      remaining -= used;
    }
    if (remaining !== 0) return null;
  }
  return next.filter(item => item.quantity > 0);
}


/** Rejects ambiguous inventory entries before operations that address items by ID. */
export function hasUniqueInventoryIds(inventory: unknown): inventory is { id: string }[] {
  if (!Array.isArray(inventory)) return false;
  const seen = new Set<string>();
  for (const item of inventory) {
    if (!item || typeof item.id !== 'string' || !item.id.trim() || seen.has(item.id)) return false;
    seen.add(item.id);
  }
  return true;
}


/** Carries time limits and custom bonuses to the upgraded item without sharing mutable arrays. */
export function copyRefinementMetadata<T extends {
  expiresAt?: number;
  dragonSoulAdditionalApplies?: { type: string; value: number }[];
  sockets?: { vnum: number; name: string; applies: { type: string; value: number }[] }[];
}>(source: T) {
  return {
    ...(source.expiresAt !== undefined ? { expiresAt: source.expiresAt } : {}),
    // Osadzone Kamienie Duszy przechodzą na ulepszony przedmiot (decyzja D5).
    ...(source.sockets?.length ? { sockets: source.sockets.map(stone => ({ ...stone, applies: stone.applies.map(apply => ({ ...apply })) })) } : {}),
    ...(source.dragonSoulAdditionalApplies?.length
      ? { dragonSoulAdditionalApplies: source.dragonSoulAdditionalApplies.map(apply => ({ ...apply })) }
      : {})
  };
}


/** Imported tables stay inactive until their server/version provenance is explicitly verified. */
export function isVerifiedRefineRecipeSource(input: unknown): boolean {
  return Boolean(input && typeof input === 'object' && !Array.isArray(input) &&
    (input as { status?: unknown }).status === 'verified');
}
