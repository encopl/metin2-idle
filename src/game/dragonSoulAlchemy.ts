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
  /** Liczba kamieni: wybrany + materiały tego samego rodzaju (i klasy / szlifu). */
  needCount: number;
  fee: number;
  /** Szansa powodzenia w %. */
  successChance: number;
  /** Ile kamieni-materiałów przepada przy porażce (wybrany kamień zostaje). */
  failureLoss: number;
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

/**
 * Decyzja właściciela 20.12.2026 (zastępuje tabele RefineGradeTables / RefineStepTables z dragon_soul_table.txt):
 * klasa i szlif — 2 kamienie tego samego rodzaju (i tej samej klasy / szlifu), 60% szans. Porażka: przepada 1 kamień-materiał,
 * wybrany zostaje. Opłaty w Yang bez zmian.
 */
export const DRAGON_SOUL_REFINE_SUCCESS_CHANCE = 60;
export const DRAGON_SOUL_GRADE_REFINE_RULES: readonly DragonSoulRefineRule[] = [
  { input: 0, needCount: 2, fee: 30_000, successChance: DRAGON_SOUL_REFINE_SUCCESS_CHANCE, failureLoss: 1 },
  { input: 1, needCount: 2, fee: 50_000, successChance: DRAGON_SOUL_REFINE_SUCCESS_CHANCE, failureLoss: 1 },
  { input: 2, needCount: 2, fee: 70_000, successChance: DRAGON_SOUL_REFINE_SUCCESS_CHANCE, failureLoss: 1 },
  { input: 3, needCount: 2, fee: 100_000, successChance: DRAGON_SOUL_REFINE_SUCCESS_CHANCE, failureLoss: 1 }
];

export const DRAGON_SOUL_STEP_REFINE_RULES: readonly DragonSoulRefineRule[] = [
  { input: 0, needCount: 2, fee: 20_000, successChance: DRAGON_SOUL_REFINE_SUCCESS_CHANCE, failureLoss: 1 },
  { input: 1, needCount: 2, fee: 30_000, successChance: DRAGON_SOUL_REFINE_SUCCESS_CHANCE, failureLoss: 1 },
  { input: 2, needCount: 2, fee: 40_000, successChance: DRAGON_SOUL_REFINE_SUCCESS_CHANCE, failureLoss: 1 },
  { input: 3, needCount: 2, fee: 50_000, successChance: DRAGON_SOUL_REFINE_SUCCESS_CHANCE, failureLoss: 1 }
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

/** Kamień może być materiałem klasy/szlifu: nieulepszony stos o dodatniej ilości. Bonusy dodatkowe nie blokują (przepadają z materiałem). */
export function isDragonSoulRefineMaterial(item: InventoryEntry): boolean {
  return Boolean(dragonSoulStoneForVnum(item.vnum)) && Number.isSafeInteger(item.quantity) && item.quantity > 0 && (item.refineLevel ?? 0) === 0;
}

/** Ile kamieni można dziś użyć do ulepszenia wybranego (sam wybrany + pasujące materiały, bez założonych). */
export function dragonSoulRefineAvailable(
  inventory: readonly InventoryEntry[],
  entryId: string,
  match: (candidate: DragonSoulStone, selected: DragonSoulStone) => boolean,
  protectedEntryIds: readonly string[] = []
): number {
  const entry = inventory.find(item => item.id === entryId);
  const selected = dragonSoulStoneForVnum(entry?.vnum);
  if (!entry || !selected || !isDragonSoulRefineMaterial(entry)) return 0;
  return inventory.reduce((sum, item) => {
    if (item.id === entryId) return sum + item.quantity;
    const candidate = dragonSoulStoneForVnum(item.vnum);
    return candidate && isDragonSoulRefineMaterial(item) && !protectedEntryIds.includes(item.id) && match(candidate, selected) ? sum + item.quantity : sum;
  }, 0);
}
export const sameDragonSoulClass = (candidate: DragonSoulStone, stone: DragonSoulStone) => candidate.type === stone.type && candidate.grade === stone.grade;
export const sameDragonSoulStep = (candidate: DragonSoulStone, stone: DragonSoulStone) => sameDragonSoulClass(candidate, stone) && candidate.step === stone.step;

function refineDragonSoul(
  inventory: InventoryEntry[],
  entryId: string,
  yang: number,
  protectedEntryIds: readonly string[],
  rule: DragonSoulRefineRule,
  match: (candidate: DragonSoulStone, selected: DragonSoulStone) => boolean,
  nextVnum: (selected: DragonSoulStone) => number,
  random: () => number
): DragonSoulRefineResult {
  const entryIndex = inventory.findIndex(item => item.id === entryId);
  const entry = entryIndex >= 0 ? inventory[entryIndex] : undefined;
  const selected = dragonSoulStoneForVnum(entry?.vnum);
  if (!entry || !selected) return { inventory, result: null, yang, reason: 'missing' };
  if (!isDragonSoulRefineMaterial(entry)) return { inventory, result: null, yang, reason: 'quantity', rule };
  if (protectedEntryIds.includes(entryId)) return { inventory, result: null, yang, reason: 'equipped', rule };
  if (dragonSoulRefineAvailable(inventory, entryId, match, protectedEntryIds) < rule.needCount) return { inventory, result: null, yang, reason: 'quantity', rule };
  if (!Number.isSafeInteger(yang) || yang < rule.fee) return { inventory, result: null, yang, reason: 'yang', rule };
  const raw = random();
  if (!Number.isFinite(raw) || raw < 0 || raw >= 1) return { inventory, result: null, yang, reason: 'invalid-roll', rule };
  const success = raw * 100 < rule.successChance;
  const output = success ? dragonSoulStoneForVnum(nextVnum(selected)) : selected;
  if (!output) return { inventory, result: null, yang, reason: 'missing', rule };
  // Materiały: najpierw nadmiar w stosie wybranego kamienia, potem najsłabsze pasujące kamienie (bez założonych).
  let remaining = success ? rule.needCount - 1 : rule.failureLoss;
  const used = new Map<number, number>();
  const extraInSelected = Math.min(entry.quantity - 1, remaining);
  if (extraInSelected > 0) { used.set(entryIndex, extraInSelected); remaining -= extraInSelected; }
  const candidates = inventory
    .map((item, index) => ({ item, index, stone: dragonSoulStoneForVnum(item.vnum) }))
    .filter(row => row.index !== entryIndex && row.stone && isDragonSoulRefineMaterial(row.item) && !protectedEntryIds.includes(row.item.id) && match(row.stone, selected))
    .sort((a, b) => a.stone!.strength - b.stone!.strength || a.stone!.step - b.stone!.step || (a.item.dragonSoulAdditionalApplies?.length ?? 0) - (b.item.dragonSoulAdditionalApplies?.length ?? 0) || a.index - b.index);
  for (const row of candidates) {
    if (remaining <= 0) break;
    const take = Math.min(row.item.quantity, remaining);
    used.set(row.index, take);
    remaining -= take;
  }
  if (remaining > 0) return { inventory, result: null, yang, reason: 'quantity', rule };
  const afterMaterials = inventory.flatMap((item, index) => {
    const take = used.get(index) ?? 0;
    if (take <= 0) return [item];
    return item.quantity > take ? [{ ...item, quantity: item.quantity - take }] : [];
  });
  if (!success) return { inventory: afterMaterials, result: selected, yang: yang - rule.fee, rule, success: false, chance: rule.successChance };
  // Sukces: jedna sztuka wybranego kamienia staje się kamieniem wyższej klasy / szlifu (z jego bonusami dodatkowymi).
  const base = afterMaterials.find(item => item.id === entryId);
  const upgraded: InventoryEntry = { ...entry, id: crypto.randomUUID(), name: output.name, quantity: 1, source: 'server-proto', vnum: output.vnum, expiresAt: undefined, dragonSoulAdditionalApplies: dragonSoulAdditionalAppliesForStone(output.type, output.grade, entry.dragonSoulAdditionalApplies) };
  const withoutBase = afterMaterials.flatMap(item => item !== base ? [item] : item.quantity > 1 ? [{ ...item, quantity: item.quantity - 1 }] : []);
  return { inventory: [...withoutBase, upgraded], result: output, yang: yang - rule.fee, rule, success: true, chance: rule.successChance };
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
    sameDragonSoulClass,
    stone => DRAGON_SOUL_TYPES.find(type => type.id === stone.type)!.baseVnum + (stone.grade + 1) * 1_000 + stone.step * 100 + stone.strength * 10 + stone.variant,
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
      (entry.refineLevel ?? 0) !== 0) {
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
    sameDragonSoulStep,
    stone => DRAGON_SOUL_TYPES.find(type => type.id === stone.type)!.baseVnum + stone.grade * 1_000 + (stone.step + 1) * 100 + stone.strength * 10 + stone.variant,
    random
  );
}

/**
 * Decyzja właściciela 20.12.2026: Smocza Fasola (materiał „+”) wypada z bossów i kamieni Metin.
 * Autorski balans Idle: 25% szans na zwycięstwo; rodzaj zależy od poziomu przeciwnika.
 */
export const DRAGON_SOUL_BEAN_DROP_CHANCE = 0.25;
export function dragonSoulBeanWeights(sourceLevel: number | null | undefined): readonly [number, number, number] {
  const level = sourceLevel ?? 0;
  if (level >= 90) return [50, 35, 15];
  if (level >= 60) return [70, 30, 0];
  return [100, 0, 0];
}
export function rollDragonSoulBeanDrop(sourceLevel: number | null | undefined, random: () => number = Math.random): DragonSoulStrengthRefineRule | null {
  const chanceRoll = random();
  if (!Number.isFinite(chanceRoll) || chanceRoll < 0 || chanceRoll >= DRAGON_SOUL_BEAN_DROP_CHANCE) return null;
  const weights = dragonSoulBeanWeights(sourceLevel);
  const total = weights.reduce((sum, value) => sum + value, 0);
  const kindRoll = random();
  if (!Number.isFinite(kindRoll) || kindRoll < 0 || kindRoll >= 1) return null;
  let cumulative = 0;
  for (let index = 0; index < weights.length; index++) {
    cumulative += weights[index];
    if (kindRoll * total < cumulative) return DRAGON_SOUL_STRENGTH_MATERIALS[index];
  }
  return DRAGON_SOUL_STRENGTH_MATERIALS[0];
}
