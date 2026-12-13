import { dragonSoulAdditionalAppliesForStone } from './dragonSoulApplies';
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
        if (strength > 6) continue;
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

/** WeightTables: zero means that the stone cannot be strengthened from its current strength. [grade][step][strength]. */
export const DRAGON_SOUL_WEIGHT_TABLES: readonly (readonly (readonly number[])[])[] = [
  [
    [1, 2, 3, 0, 0, 0, 0], [2, 3, 4, 0, 0, 0, 0], [3, 4, 5, 6, 0, 0, 0],
    [4, 5, 6, 7, 0, 0, 0], [5, 6, 7, 8, 10, 0, 0]
  ],
  [
    [3, 4, 5, 6, 0, 0, 0], [4, 5, 6, 8, 0, 0, 0], [5, 6, 8, 10, 0, 0, 0],
    [6, 8, 10, 12, 15, 0, 0], [8, 10, 12, 15, 20, 0, 0]
  ],
  [
    [6, 7, 9, 11, 15, 0, 0], [7, 9, 11, 15, 20, 0, 0], [9, 11, 15, 20, 25, 0, 0],
    [11, 15, 20, 25, 30, 0, 0], [15, 20, 25, 30, 40, 0, 0]
  ],
  [
    [10, 12, 15, 18, 20, 0, 0], [12, 15, 18, 20, 25, 0, 0], [15, 18, 20, 25, 35, 0, 0],
    [18, 20, 25, 35, 40, 0, 0], [20, 25, 35, 40, 60, 80, 0]
  ],
  [
    [30, 35, 40, 45, 50, 0, 0], [35, 40, 45, 50, 55, 0, 0], [40, 45, 50, 55, 65, 0, 0],
    [45, 50, 55, 65, 75, 90, 0], [50, 55, 65, 75, 90, 105, 120]
  ]
] as const;

export function canRefineDragonSoulStrength(stone: DragonSoulStone): boolean {
  return stone.strength < 6 && (DRAGON_SOUL_WEIGHT_TABLES[stone.grade]?.[stone.step]?.[stone.strength] ?? 0) > 0;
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

export type DragonSoulRefineFailure = 'missing' | 'quantity' | 'max-grade' | 'max-step' | 'max-strength' | 'missing-material' | 'equipped' | 'yang' | 'invalid-roll';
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

function rollRefineOutcome(outcomes: readonly number[], random: () => number): number | null {
  const total = outcomes.reduce((sum, value) => sum + value, 0);
  const raw = random();
  if (!Number.isFinite(raw) || raw < 0 || raw >= 1 || !Number.isSafeInteger(total) || total <= 0) return null;
  const roll = raw * total;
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
  const entry = inventory.find(item => item.id === entryId);
  const selected = dragonSoulStoneForVnum(entry?.vnum);
  if (!entry || !selected) {
    return { inventory, result: null, yang, reason: 'missing' };
  }
  if (!Number.isSafeInteger(entry.quantity) || entry.quantity <= 0 || (entry.refineLevel ?? 0) !== 0 || entry.expiresAt !== undefined) {
    return { inventory, result: null, yang, reason: 'quantity' };
  }
  const matching = inventory.filter(item => {
    const candidate = dragonSoulStoneForVnum(item.vnum);
    const isSelected = item.id === entryId;
    const validMaterial = isSelected || (
      (item.refineLevel ?? 0) === 0 &&
      item.expiresAt === undefined &&
      !item.dragonSoulAdditionalApplies?.length
    );
    return Boolean(candidate && validMaterial && Number.isSafeInteger(item.quantity) && item.quantity > 0 && match(candidate, selected));
  });
  const availableCount = matching.reduce((sum, item) => Math.min(rule.needCount, sum + item.quantity), 0);
  if (availableCount < rule.needCount) {
    return { inventory, result: null, yang, reason: 'quantity', rule };
  }
  if (matching.some(item => protectedEntryIds.includes(item.id))) {
    return { inventory, result: null, yang, reason: 'equipped', rule };
  }
  if (!Number.isSafeInteger(yang) || yang < rule.fee) {
    return { inventory, result: null, yang, reason: 'yang', rule };
  }
  const outcome = rollRefineOutcome(rule.outcomes, random);
  if (outcome === null) return { inventory, result: null, yang, reason: 'invalid-roll', rule };
  const output = dragonSoulStoneForVnum(nextVnum(selected, outcome));
  if (!output) return { inventory, result: null, yang, reason: 'missing', rule };
  let remaining = rule.needCount;
  const consumedByIndex = new Map<number, number>();
  const consumeMaterial = (item: InventoryEntry, index: number) => {
    const candidate = dragonSoulStoneForVnum(item.vnum);
    const isSelected = item.id === entryId;
    // Invalid legacy stacks are never counted or consumed as refinement materials.
    const validMaterial = isSelected || (
      (item.refineLevel ?? 0) === 0 &&
      item.expiresAt === undefined &&
      !item.dragonSoulAdditionalApplies?.length
    );
    if (!candidate || !validMaterial || item.expiresAt !== undefined || !Number.isSafeInteger(item.quantity) || item.quantity <= 0 || !match(candidate, selected) || remaining <= 0) return;
    const used = Math.min(item.quantity, remaining);
    consumedByIndex.set(index, used);
    remaining -= used;
  };
  // Consume the chosen target first, then draw the remaining materials from
  // the rest of the inventory. This must not depend on the target's position.
  consumeMaterial(entry, inventory.indexOf(entry));
  inventory.forEach((item, index) => {
    if (item.id !== entryId) consumeMaterial(item, index);
  });
  const consumed = inventory.flatMap((item, index) => {
    const used = consumedByIndex.get(index) ?? 0;
    if (used <= 0) return [item];
    return item.quantity > used ? [{ ...item, quantity: item.quantity - used }] : [];
  });
  return {
    inventory: [...consumed, { ...entry, id: crypto.randomUUID(), name: output.name, quantity: 1, source: 'server-proto', vnum: output.vnum, expiresAt: undefined, dragonSoulAdditionalApplies: dragonSoulAdditionalAppliesForStone(output.type, output.grade, entry.dragonSoulAdditionalApplies) }],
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


export interface DragonSoulStrengthResult {
  inventory: InventoryEntry[];
  result: DragonSoulStone | null;
  yang: number;
  success: boolean;
  chance: number;
  materialVnum: number;
  reason?: 'missing' | 'quantity' | 'missing-material' | 'max-strength' | 'equipped' | 'yang' | 'invalid-roll';
}

export function refineDragonSoulStrength(
  inventory: InventoryEntry[],
  entryId: string,
  materialVnum: number,
  yang: number,
  random = Math.random,
  protectedEntryIds: readonly string[] = [],
  now = Date.now()
): DragonSoulStrengthResult {
  const entry = inventory.find(item => item.id === entryId);
  const stone = dragonSoulStoneForVnum(entry?.vnum);
  const material = DRAGON_SOUL_STRENGTH_MATERIALS.find(item => item.vnum === materialVnum);
  if (!entry || !stone) return { inventory, result: null, yang, success: false, chance: 0, materialVnum, reason: 'missing' };
  if (!Number.isSafeInteger(entry.quantity) || entry.quantity <= 0 ||
      (entry.refineLevel ?? 0) !== 0 ||
      (entry.expiresAt !== undefined && (!Number.isFinite(entry.expiresAt) || entry.expiresAt <= now))) {
    return { inventory, result: stone, yang, success: false, chance: 0, materialVnum, reason: 'quantity' };
  }
  if (!canRefineDragonSoulStrength(stone)) return { inventory, result: stone, yang, success: false, chance: 0, materialVnum, reason: 'max-strength' };
  if (protectedEntryIds.includes(entryId)) {
    return { inventory, result: stone, yang, success: false, chance: material?.chances[stone.strength] ?? 0, materialVnum, reason: 'equipped' };
  }
  const materialEntryIndex = inventory.findIndex(item =>
    item.vnum === materialVnum &&
    Number.isSafeInteger(item.quantity) && item.quantity > 0 &&
    (item.expiresAt === undefined || (Number.isFinite(item.expiresAt) && item.expiresAt > now)) &&
    (item.refineLevel ?? 0) === 0 &&
    !item.dragonSoulAdditionalApplies?.length
  );
  const materialEntry = materialEntryIndex >= 0 ? inventory[materialEntryIndex] : undefined;
  if (!material || !materialEntry) {
    return { inventory, result: stone, yang, success: false, chance: 0, materialVnum, reason: 'missing-material' };
  }
  if (!Number.isSafeInteger(yang) || yang < material.fee) {
    return { inventory, result: stone, yang, success: false, chance: material.chances[stone.strength], materialVnum, reason: 'yang' };
  }
  const chance = material.chances[stone.strength];
  const rawRoll = random();
  if (!Number.isFinite(rawRoll) || rawRoll < 0 || rawRoll >= 1) {
    return { inventory, result: stone, yang, success: false, chance, materialVnum, reason: 'invalid-roll' };
  }
  const success = rawRoll * 100 < chance;
  const nextVnum = DRAGON_SOUL_TYPES.find(type => type.id === stone.type)!.baseVnum +
    stone.grade * 1_000 + stone.step * 100 + (success ? stone.strength + 1 : stone.strength) * 10 + stone.variant;
  const resultStone = dragonSoulStoneForVnum(nextVnum);
  if (!resultStone) return { inventory, result: stone, yang, success: false, chance, materialVnum, reason: 'missing' };
  let materialRemaining = 1;
  const afterMaterial = inventory.flatMap((item, index) => {
    if (index !== materialEntryIndex || materialRemaining <= 0) return [item];
    const used = Math.min(item.quantity, materialRemaining);
    materialRemaining -= used;
    return item.quantity > used ? [{ ...item, quantity: item.quantity - used }] : [];
  });
  const nextInventory = afterMaterial.flatMap(item => {
    if (item !== entry) return [item];
    const completeApplies = dragonSoulAdditionalAppliesForStone(stone.type, stone.grade, item.dragonSoulAdditionalApplies);
    if (!success) return [{ ...item, expiresAt: undefined, dragonSoulAdditionalApplies: completeApplies }];
    if (item.quantity > 1) return [
      { ...item, quantity: item.quantity - 1, dragonSoulAdditionalApplies: completeApplies },
      { ...item, id: crypto.randomUUID(), name: resultStone.name, quantity: 1, source: 'server-proto' as const, vnum: resultStone.vnum, expiresAt: undefined, dragonSoulAdditionalApplies: completeApplies }
    ];
    return [{ ...item, name: resultStone.name, vnum: resultStone.vnum, expiresAt: undefined, dragonSoulAdditionalApplies: completeApplies }];
  });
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
