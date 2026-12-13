import type { InventoryEntry } from '../database/db';

export const DRAGON_SOUL_GRADES = [
  { id: 0, name: 'Surowy', vnumOffset: 0 },
  { id: 1, name: 'Szlifowany', vnumOffset: 1_000 },
  { id: 2, name: 'Rzadki', vnumOffset: 2_000 },
  { id: 3, name: 'Antyczny', vnumOffset: 3_000 },
  { id: 4, name: 'Legendarny', vnumOffset: 4_000 }
] as const;

export const DRAGON_SOUL_TYPES = [
  { id: 'diamond', name: 'Diament', baseVnum: 110_000 },
  { id: 'ruby', name: 'Rubin', baseVnum: 120_000 },
  { id: 'jade', name: 'Jadeit', baseVnum: 130_000 },
  { id: 'sapphire', name: 'Szafir', baseVnum: 140_000 },
  { id: 'garnet', name: 'Granat', baseVnum: 150_000 },
  { id: 'onyx', name: 'Onyks', baseVnum: 160_000 }
] as const;

export type DragonSoulType = typeof DRAGON_SOUL_TYPES[number]['id'];
export interface DragonSoulStone {
  type: DragonSoulType; typeName: string; grade: number; gradeName: string;
  vnum: number; name: string; nextVnum: number | null; variant: number; step: number; strength: number;
}

/** Decodes the real TMP4 ITEM_DS VNUM ranges: type, grade, step, refine and variant digits. */
export function dragonSoulStoneForVnum(vnum: number | undefined): DragonSoulStone | null {
  if (typeof vnum !== 'number' || !Number.isSafeInteger(vnum)) return null;
  for (const type of DRAGON_SOUL_TYPES) {
    for (const grade of DRAGON_SOUL_GRADES) {
      const gradeBaseVnum = type.baseVnum + grade.vnumOffset;
      if (vnum >= gradeBaseVnum && vnum <= gradeBaseVnum + 499) {
        const suffix = vnum - gradeBaseVnum;
        const step = Math.floor(suffix / 100);
        const strength = Math.floor((suffix % 100) / 10);
        const variant = suffix % 10;
        if (strength > 5) continue;
        const name = `${grade.name} Smoczy ${type.name}`;
        return { type: type.id, typeName: type.name, grade: grade.id, gradeName: grade.name, vnum, name, nextVnum: grade.id < 4 ? vnum + 1_000 : null, step, strength, variant };
      }
    }
  }
  return null;
}


export interface DragonSoulRefineRule {
  input: number;
  needCount: number;
  fee: number;
  outcomes: readonly number[];
}

/** Imported from dragon_soul_table.txt: class refinement (RefineGradeTables). */
export const DRAGON_SOUL_GRADE_REFINE_RULES: readonly DragonSoulRefineRule[] = [
  { input: 0, needCount: 15, fee: 30_000, outcomes: [70, 25, 5, 0, 0] },
  { input: 1, needCount: 10, fee: 50_000, outcomes: [25, 70, 5, 0, 0] },
  { input: 2, needCount: 5, fee: 70_000, outcomes: [8, 15, 75, 2, 0] },
  { input: 3, needCount: 3, fee: 100_000, outcomes: [2, 3, 8, 85, 2] }
];

/** Imported from dragon_soul_table.txt: clarity/step refinement (RefineStepTables). */
export const DRAGON_SOUL_STEP_REFINE_RULES: readonly DragonSoulRefineRule[] = [
  { input: 0, needCount: 4, fee: 20_000, outcomes: [70, 25, 5, 0, 0] },
  { input: 1, needCount: 3, fee: 30_000, outcomes: [25, 70, 5, 0, 0] },
  { input: 2, needCount: 2, fee: 40_000, outcomes: [10, 20, 80, 1, 0] },
  { input: 3, needCount: 1, fee: 50_000, outcomes: [2, 3, 5, 89, 1] }
];

export type DragonSoulRefineFailure = 'missing' | 'quantity' | 'max-grade' | 'max-step' | 'max-strength' | 'missing-material' | 'equipped' | 'yang';
export interface DragonSoulRefineResult {
  inventory: InventoryEntry[];
  result: DragonSoulStone | null;
  yang: number;
  reason?: DragonSoulRefineFailure;
  rule?: DragonSoulRefineRule;
  strengthRule?: DragonSoulStrengthRefineRule;
  success?: boolean;
  chance?: number;
}

export interface DragonSoulStrengthRefineRule {
  vnum: number;
  name: string;
  fee: number;
  chances: readonly number[];
}
export const DRAGON_SOUL_STRENGTH_MATERIALS: readonly DragonSoulStrengthRefineRule[] = [
  { vnum: 100300, name: 'Zielona Smocza Fasola', fee: 10_000, chances: [100, 80, 70, 50, 30, 20] },
  { vnum: 100400, name: 'Niebieska Smocza Fasola', fee: 20_000, chances: [100, 88, 77, 55, 33, 22] },
  { vnum: 100500, name: 'Różowa Smocza Fasola', fee: 30_000, chances: [100, 90, 80, 60, 40, 30] }
];
export const DRAGON_SOUL_STRENGTH_REFINE_RULES = DRAGON_SOUL_STRENGTH_MATERIALS.map(rule => ({ materialVnum: rule.vnum, materialName: rule.name, fee: rule.fee, chances: rule.chances }));

function rollRefineOutcome(outcomes: readonly number[], random: () => number): number {
  const total = outcomes.reduce((sum, value) => sum + value, 0);
  const raw = random();
  const roll = Math.max(0, Math.min(0.999999999, Number.isFinite(raw) ? raw : 0)) * total;
  let cumulative = 0;
  for (let index = 0; index < outcomes.length; index++) {
    cumulative += outcomes[index];
    if (roll < cumulative) return index;
  }
  return outcomes.length - 1;
}

function refineDragonSoul(
  inventory: InventoryEntry[],
  entryId: string,
  yang: number,
  protectedEntryIds: readonly string[],
  rule: DragonSoulRefineRule,
  match: (candidate: DragonSoulStone, selected: DragonSoulStone) => boolean,
  nextVnum: (selected: DragonSoulStone, outcome: number) => number,
  random: () => number
): DragonSoulRefineResult {
  const entry = inventory.find(item => item.id === entryId && item.quantity > 0);
  const selected = dragonSoulStoneForVnum(entry?.vnum);
  if (!entry || !selected) return { inventory, result: null, yang, reason: 'missing' };
  const matching = inventory.filter(item => {
    const candidate = dragonSoulStoneForVnum(item.vnum);
    return Boolean(candidate && match(candidate, selected));
  });
  if (matching.reduce((sum, item) => sum + item.quantity, 0) < rule.needCount) {
    return { inventory, result: null, yang, reason: 'quantity', rule };
  }
  if (matching.some(item => protectedEntryIds.includes(item.id))) {
    return { inventory, result: null, yang, reason: 'equipped', rule };
  }
  if (!Number.isSafeInteger(yang) || yang < rule.fee) {
    return { inventory, result: null, yang, reason: 'yang', rule };
  }
  const outcome = rollRefineOutcome(rule.outcomes, random);
  const output = dragonSoulStoneForVnum(nextVnum(selected, outcome));
  if (!output) return { inventory, result: null, yang, reason: 'missing', rule };
  let remaining = rule.needCount;
  const consumed = inventory.flatMap(item => {
    const candidate = dragonSoulStoneForVnum(item.vnum);
    if (!candidate || !match(candidate, selected) || remaining <= 0) return [item];
    const used = Math.min(item.quantity, remaining);
    remaining -= used;
    return item.quantity > used ? [{ ...item, quantity: item.quantity - used }] : [];
  });
  return {
    inventory: [...consumed, { id: crypto.randomUUID(), name: output.name, quantity: 1, source: 'server-proto', vnum: output.vnum }],
    result: output,
    yang: yang - rule.fee,
    rule
  };
}

export function refineDragonSoulGrade(
  inventory: InventoryEntry[],
  entryId: string,
  yang: number,
  random = Math.random,
  protectedEntryIds: readonly string[] = []
): DragonSoulRefineResult {
  const selected = dragonSoulStoneForVnum(inventory.find(item => item.id === entryId)?.vnum);
  if (!selected) return { inventory, result: null, yang, reason: 'missing' };
  const rule = DRAGON_SOUL_GRADE_REFINE_RULES.find(row => row.input === selected.grade);
  if (!rule) return { inventory, result: null, yang, reason: 'max-grade' };
  return refineDragonSoul(
    inventory, entryId, yang, protectedEntryIds, rule,
    (candidate, stone) => candidate.type === stone.type && candidate.grade === stone.grade,
    (stone, grade) => DRAGON_SOUL_TYPES.find(type => type.id === stone.type)!.baseVnum + grade * 1_000 + stone.step * 100 + stone.strength * 10 + stone.variant,
    random
  );
}


export interface DragonSoulStrengthMaterial {
  vnum: number;
  name: string;
  fee: number;
  chances: readonly number[];
}

/** MATERIAL_DS_REFINE_* items and RefineStrengthTables from the imported TMP4 proto. */
export const DRAGON_SOUL_STRENGTH_MATERIALS: readonly DragonSoulStrengthMaterial[] = [
  { vnum: 100300, name: 'Zielona Smocza Fasola', fee: 10_000, chances: [100, 80, 70, 50, 30, 20] },
  { vnum: 100400, name: 'Niebieska Smocza Fasola', fee: 20_000, chances: [100, 88, 77, 55, 33, 22] },
  { vnum: 100500, name: 'Różowa Smocza Fasola', fee: 30_000, chances: [100, 90, 80, 60, 40, 30] }
];

export interface DragonSoulStrengthResult {
  inventory: InventoryEntry[];
  result: DragonSoulStone | null;
  yang: number;
  success: boolean;
  chance: number;
  materialVnum: number;
  reason?: 'missing' | 'missing-material' | 'max-strength' | 'equipped' | 'yang';
}

export function refineDragonSoulStrength(
  inventory: InventoryEntry[],
  entryId: string,
  materialVnum: number,
  yang: number,
  random = Math.random,
  protectedEntryIds: readonly string[] = []
): DragonSoulStrengthResult {
  const entry = inventory.find(item => item.id === entryId && item.quantity > 0);
  const stone = dragonSoulStoneForVnum(entry?.vnum);
  const material = DRAGON_SOUL_STRENGTH_MATERIALS.find(item => item.vnum === materialVnum);
  if (!entry || !stone) return { inventory, result: null, yang, success: false, chance: 0, materialVnum, reason: 'missing' };
  if (stone.strength >= 5) return { inventory, result: stone, yang, success: false, chance: 0, materialVnum, reason: 'max-strength' };
  if (!material || !inventory.some(item => item.vnum === materialVnum && item.quantity > 0)) {
    return { inventory, result: stone, yang, success: false, chance: 0, materialVnum, reason: 'missing-material' };
  }
  if (protectedEntryIds.includes(entryId)) {
    return { inventory, result: stone, yang, success: false, chance: material.chances[stone.strength], materialVnum, reason: 'equipped' };
  }
  if (!Number.isSafeInteger(yang) || yang < material.fee) {
    return { inventory, result: stone, yang, success: false, chance: material.chances[stone.strength], materialVnum, reason: 'yang' };
  }
  const chance = material.chances[stone.strength];
  const rawRoll = random();
  const success = Math.max(0, Math.min(0.999999999, Number.isFinite(rawRoll) ? rawRoll : 0)) * 100 < chance;
  const nextVnum = DRAGON_SOUL_TYPES.find(type => type.id === stone.type)!.baseVnum +
    stone.grade * 1_000 + stone.step * 100 + (success ? stone.strength + 1 : stone.strength) * 10 + stone.variant;
  const resultStone = dragonSoulStoneForVnum(nextVnum);
  if (!resultStone) return { inventory, result: stone, yang, success: false, chance, materialVnum, reason: 'missing' };
  let materialRemaining = 1;
  const nextInventory = inventory.flatMap(item => {
    if (item.vnum !== materialVnum || materialRemaining <= 0) return [item];
    const used = Math.min(item.quantity, materialRemaining);
    materialRemaining -= used;
    return item.quantity > used ? [{ ...item, quantity: item.quantity - used }] : [];
  }).map(item => item.id === entryId && success ? { ...item, name: resultStone.name, vnum: resultStone.vnum } : item);
  return { inventory: nextInventory, result: resultStone, yang: yang - material.fee, success, chance, materialVnum };
}

export function refineDragonSoulStep(
  inventory: InventoryEntry[],
  entryId: string,
  yang: number,
  random = Math.random,
  protectedEntryIds: readonly string[] = []
): DragonSoulRefineResult {
  const selected = dragonSoulStoneForVnum(inventory.find(item => item.id === entryId)?.vnum);
  if (!selected) return { inventory, result: null, yang, reason: 'missing' };
  const rule = DRAGON_SOUL_STEP_REFINE_RULES.find(row => row.input === selected.step);
  if (!rule) return { inventory, result: null, yang, reason: 'max-step' };
  return refineDragonSoul(
    inventory, entryId, yang, protectedEntryIds, rule,
    (candidate, stone) => candidate.type === stone.type && candidate.grade === stone.grade && candidate.step === stone.step,
    (stone, step) => DRAGON_SOUL_TYPES.find(type => type.id === stone.type)!.baseVnum + stone.grade * 1_000 + step * 100 + stone.strength * 10 + stone.variant,
    random
  );
}


export function refineDragonSoulStrength(
  inventory: InventoryEntry[],
  entryId: string,
  materialVnum: number,
  yang: number,
  random = Math.random,
  protectedEntryIds: readonly string[] = []
): DragonSoulRefineResult {
  const entry = inventory.find(item => item.id === entryId && item.quantity > 0);
  const stone = dragonSoulStoneForVnum(entry?.vnum);
  if (!entry || !stone) return { inventory, result: null, yang, reason: 'missing' };
  if (protectedEntryIds.includes(entry.id)) return { inventory, result: null, yang, reason: 'equipped' };
  if (stone.strength >= 5) return { inventory, result: null, yang, reason: 'max-strength' };
  const strengthRule = DRAGON_SOUL_STRENGTH_MATERIALS.find(rule => rule.vnum === materialVnum);
  if (!strengthRule) return { inventory, result: null, yang, reason: 'missing-material' };
  if (!Number.isSafeInteger(yang) || yang < strengthRule.fee) return { inventory, result: null, yang, reason: 'yang', strengthRule };
  const material = inventory.find(item => item.vnum === materialVnum && item.quantity > 0 && (item.expiresAt === undefined || item.expiresAt > Date.now()));
  if (!material) return { inventory, result: null, yang, reason: 'missing-material', strengthRule };
  const chance = strengthRule.chances[stone.strength];
  const rawRoll = random();
  const success = Math.max(0, Math.min(0.999999999, Number.isFinite(rawRoll) ? rawRoll : 0)) < chance / 100;
  const afterMaterial = inventory.flatMap(item => {
    if (item.id !== material.id) return [item];
    return item.quantity > 1 ? [{ ...item, quantity: item.quantity - 1 }] : [];
  });
  if (!success) return { inventory: afterMaterial, result: stone, yang: yang - strengthRule.fee, strengthRule, success, chance };
  const nextVnum = stone.vnum + 10;
  const nextStone = dragonSoulStoneForVnum(nextVnum);
  if (!nextStone) return { inventory, result: null, yang, reason: 'missing' };
  const withoutOldStone = afterMaterial.flatMap(item => {
    if (item.id !== entry.id) return [item];
    return item.quantity > 1 ? [{ ...item, quantity: item.quantity - 1 }] : [];
  });
  return {
    inventory: [...withoutOldStone, { id: crypto.randomUUID(), name: nextStone.name, quantity: 1, source: 'server-proto', vnum: nextVnum }],
    result: nextStone,
    yang: yang - strengthRule.fee,
    strengthRule,
    success,
    chance
  };
}


/** Backward-compatible explicit 3:1 shortcut; the UI now uses source-table refinement instead. */
export function combineDragonSoulStones(inventory: InventoryEntry[], entryId: string, protectedEntryIds: readonly string[] = []): {
  inventory: InventoryEntry[]; result: DragonSoulStone | null; reason?: 'missing' | 'quantity' | 'max-grade' | 'equipped'
} {
  const entry = inventory.find(item => item.id === entryId && item.quantity > 0);
  const stone = dragonSoulStoneForVnum(entry?.vnum);
  if (!entry || !stone) return { inventory, result: null, reason: 'missing' };
  if (stone.grade >= 4) return { inventory, result: null, reason: 'max-grade' };
  const matching = inventory.filter(item => {
    const candidate = dragonSoulStoneForVnum(item.vnum);
    return candidate?.type === stone.type && candidate.grade === stone.grade && candidate.step === stone.step;
  });
  if (matching.reduce((sum, item) => sum + item.quantity, 0) < 3) return { inventory, result: null, reason: 'quantity' };
  if (matching.some(item => protectedEntryIds.includes(item.id))) return { inventory, result: null, reason: 'equipped' };
  let remaining = 3;
  const consumed = inventory.flatMap(item => {
    const candidate = dragonSoulStoneForVnum(item.vnum);
    if (candidate?.type !== stone.type || candidate.grade !== stone.grade || candidate.step !== stone.step || remaining <= 0) return [item];
    const used = Math.min(item.quantity, remaining);
    remaining -= used;
    return item.quantity > used ? [{ ...item, quantity: item.quantity - used }] : [];
  });
  const next = dragonSoulStoneForVnum(stone.nextVnum ?? undefined);
  if (!next) return { inventory, result: null, reason: 'max-grade' };
  return { inventory: [...consumed, { id: crypto.randomUUID(), name: next.name, quantity: 1, source: 'server-proto', vnum: next.vnum }], result: next };
}
