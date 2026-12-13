import type { InventoryEntry } from '../database/db';
import { dragonSoulStoneForVnum } from './dragonSoulAlchemy';

export const DRAGON_SOUL_GRADE_REFINE = [
  { grade: 0, requiredCount: 15, fee: 30000, weights: [70, 25, 5, 0, 0] },
  { grade: 1, requiredCount: 10, fee: 50000, weights: [25, 70, 5, 0, 0] },
  { grade: 2, requiredCount: 5, fee: 70000, weights: [8, 15, 75, 2, 0] },
  { grade: 3, requiredCount: 3, fee: 100000, weights: [2, 3, 8, 85, 2] }
] as const;
export const DRAGON_SOUL_STEP_REFINE = [
  { step: 0, requiredCount: 4, fee: 20000, weights: [70, 25, 5, 0, 0] },
  { step: 1, requiredCount: 3, fee: 30000, weights: [25, 70, 5, 0, 0] },
  { step: 2, requiredCount: 2, fee: 40000, weights: [10, 20, 80, 1, 0] },
  { step: 3, requiredCount: 1, fee: 50000, weights: [2, 3, 5, 89, 1] }
] as const;
export const DRAGON_SOUL_STRENGTH_MATERIALS = [
  { vnum: 100300, name: 'Zielona Smocza Fasola', fee: 10000, chances: [100, 80, 70, 50, 30, 20] },
  { vnum: 100400, name: 'Niebieska Smocza Fasola', fee: 20000, chances: [100, 88, 77, 55, 33, 22] },
  { vnum: 100500, name: 'Różowa Smocza Fasola', fee: 30000, chances: [100, 90, 80, 60, 40, 30] }
] as const;

export type DragonSoulRefineFailure = 'missing-stone' | 'not-enough-stones' | 'max-grade' | 'max-step' | 'max-strength' | 'missing-material' | 'yang' | 'equipped';
export interface DragonSoulRefineResult {
  ok: boolean;
  success: boolean;
  inventory: InventoryEntry[];
  yang: number;
  stone: ReturnType<typeof dragonSoulStoneForVnum>;
  reason?: DragonSoulRefineFailure;
  requiredCount?: number;
  fee?: number;
  chance?: number;
}
const safeRoll = (random: () => number) => {
  const value = random();
  return Math.max(0, Math.min(0.999999999, Number.isFinite(value) ? value : 0));
};
function weightedIndex(weights: readonly number[], random: () => number): number {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = safeRoll(random) * total;
  for (let index = 0; index < weights.length; index++) {
    roll -= weights[index];
    if (roll < 0) return index;
  }
  return weights.length - 1;
}
function consumeIds(inventory: InventoryEntry[], ids: Set<string>, quantity: number): InventoryEntry[] {
  let remaining = quantity;
  return inventory.flatMap(item => {
    if (!ids.has(item.id) || remaining <= 0) return [item];
    const used = Math.min(item.quantity, remaining);
    remaining -= used;
    return item.quantity > used ? [{ ...item, quantity: item.quantity - used }] : [];
  });
}
function candidatesFor(inventory: InventoryEntry[], stone: NonNullable<ReturnType<typeof dragonSoulStoneForVnum>>, protectedIds: readonly string[]) {
  return inventory.filter(item => {
    const candidate = dragonSoulStoneForVnum(item.vnum);
    return candidate?.type === stone.type && candidate.grade === stone.grade && candidate.step === stone.step && !protectedIds.includes(item.id);
  });
}
function failure(inventory: InventoryEntry[], yang: number, reason: DragonSoulRefineFailure, requiredCount?: number, fee?: number): DragonSoulRefineResult {
  return { ok: false, success: false, inventory, yang, stone: null, reason, requiredCount, fee };
}
function refineMany(input: {
  inventory: InventoryEntry[];
  yang: number;
  entryId: string;
  protectedIds?: readonly string[];
  requiredCount: number;
  fee: number;
  weights: readonly number[];
  output: (stone: NonNullable<ReturnType<typeof dragonSoulStoneForVnum>>, outcome: number) => number;
  random?: () => number;
}): DragonSoulRefineResult {
  const selected = input.inventory.find(item => item.id === input.entryId && item.quantity > 0);
  const stone = dragonSoulStoneForVnum(selected?.vnum);
  if (!selected || !stone) return failure(input.inventory, input.yang, 'missing-stone');
  if ((input.protectedIds ?? []).includes(selected.id)) return failure(input.inventory, input.yang, 'equipped', input.requiredCount, input.fee);
  if (input.yang < input.fee) return failure(input.inventory, input.yang, 'yang', input.requiredCount, input.fee);
  const candidates = candidatesFor(input.inventory, stone, input.protectedIds ?? []);
  const available = candidates.reduce((sum, item) => sum + item.quantity, 0);
  if (available < input.requiredCount) {
    const allMatching = candidatesFor(input.inventory, stone, []).reduce((sum, item) => sum + item.quantity, 0);
    return failure(input.inventory, input.yang, allMatching >= input.requiredCount ? 'equipped' : 'not-enough-stones', input.requiredCount, input.fee);
  }
  const ids = new Set<string>();
  let left = input.requiredCount;
  for (const candidate of candidates) {
    if (left <= 0) break;
    ids.add(candidate.id);
    left -= Math.min(candidate.quantity, left);
  }
  const outcome = weightedIndex(input.weights, input.random ?? Math.random);
  const nextVnum = input.output(stone, outcome);
  const nextStone = dragonSoulStoneForVnum(nextVnum);
  if (!nextStone) return failure(input.inventory, input.yang, 'missing-stone');
  const remaining = consumeIds(input.inventory, ids, input.requiredCount);
  return {
    ok: true,
    success: true,
    inventory: [...remaining, { id: crypto.randomUUID(), name: nextStone.name, quantity: 1, source: 'server-proto', vnum: nextVnum }],
    yang: input.yang - input.fee,
    stone: nextStone,
    requiredCount: input.requiredCount,
    fee: input.fee
  };
}
export function refineDragonSoulGrade(input: { inventory: InventoryEntry[]; yang: number; entryId: string; protectedIds?: readonly string[]; random?: () => number }): DragonSoulRefineResult {
  const selected = input.inventory.find(item => item.id === input.entryId);
  const stone = dragonSoulStoneForVnum(selected?.vnum);
  if (!stone) return failure(input.inventory, input.yang, 'missing-stone');
  const recipe = DRAGON_SOUL_GRADE_REFINE.find(row => row.grade === stone.grade);
  if (!recipe) return failure(input.inventory, input.yang, 'max-grade');
  return refineMany({
    ...input, requiredCount: recipe.requiredCount, fee: recipe.fee, weights: recipe.weights,
    output: (source, outcome) => {
      const typeBase = source.vnum - source.grade * 1000 - source.step * 100 - source.strength * 10 - source.variant;
      return typeBase + outcome * 1000 + source.step * 100 + source.strength * 10 + source.variant;
    }
  });
}
export function refineDragonSoulStep(input: { inventory: InventoryEntry[]; yang: number; entryId: string; protectedIds?: readonly string[]; random?: () => number }): DragonSoulRefineResult {
  const selected = input.inventory.find(item => item.id === input.entryId);
  const stone = dragonSoulStoneForVnum(selected?.vnum);
  if (!stone) return failure(input.inventory, input.yang, 'missing-stone');
  const recipe = DRAGON_SOUL_STEP_REFINE.find(row => row.step === stone.step);
  if (!recipe) return failure(input.inventory, input.yang, 'max-step');
  return refineMany({
    ...input, requiredCount: recipe.requiredCount, fee: recipe.fee, weights: recipe.weights,
    output: (source, outcome) => {
      const typeBase = source.vnum - source.grade * 1000 - source.step * 100 - source.strength * 10 - source.variant;
      return typeBase + source.grade * 1000 + outcome * 100 + source.strength * 10 + source.variant;
    }
  });
}
export function refineDragonSoulStrength(input: { inventory: InventoryEntry[]; yang: number; entryId: string; materialVnum: number; protectedIds?: readonly string[]; random?: () => number }): DragonSoulRefineResult {
  const selected = input.inventory.find(item => item.id === input.entryId && item.quantity > 0);
  const stone = dragonSoulStoneForVnum(selected?.vnum);
  if (!selected || !stone) return failure(input.inventory, input.yang, 'missing-stone');
  if ((input.protectedIds ?? []).includes(selected.id)) return failure(input.inventory, input.yang, 'equipped');
  const material = DRAGON_SOUL_STRENGTH_MATERIALS.find(row => row.vnum === input.materialVnum);
  if (!material) return failure(input.inventory, input.yang, 'missing-material');
  if (stone.strength >= 5) return failure(input.inventory, input.yang, 'max-strength');
  if (input.yang < material.fee) return failure(input.inventory, input.yang, 'yang', 1, material.fee);
  const materialEntry = input.inventory.find(item => item.vnum === material.vnum && item.quantity > 0 && (item.expiresAt === undefined || item.expiresAt > Date.now()));
  if (!materialEntry) return failure(input.inventory, input.yang, 'missing-material', 1, material.fee);
  const remaining = consumeIds(input.inventory, new Set([materialEntry.id]), 1);
  const chance = material.chances[stone.strength];
  const success = safeRoll(input.random ?? Math.random) < chance / 100;
  const nextVnum = success ? stone.vnum + 10 : stone.vnum;
  const nextStone = dragonSoulStoneForVnum(nextVnum);
  if (!nextStone) return failure(input.inventory, input.yang, 'missing-stone');
  const withoutStone = success ? consumeIds(remaining, new Set([selected.id]), 1) : remaining;
  const inventory = success ? [...withoutStone, { id: crypto.randomUUID(), name: nextStone.name, quantity: 1, source: 'server-proto' as const, vnum: nextVnum }] : withoutStone;
  return { ok: true, success, inventory, yang: input.yang - material.fee, stone: nextStone, requiredCount: 1, fee: material.fee, chance };
}
export function dragonSoulGradeRefineRecipe(grade: number) {
  return DRAGON_SOUL_GRADE_REFINE.find(row => row.grade === grade) ?? null;
}
export function dragonSoulStepRefineRecipe(step: number) {
  return DRAGON_SOUL_STEP_REFINE.find(row => row.step === step) ?? null;
}
export function dragonSoulStrengthRefineRecipe(strength: number, materialVnum: number) {
  const material = DRAGON_SOUL_STRENGTH_MATERIALS.find(row => row.vnum === materialVnum);
  return material && strength >= 0 && strength < material.chances.length ? material : null;
}