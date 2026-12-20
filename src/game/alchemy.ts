import type { InventoryEntry } from '../database/db';
import { dragonSoulStoneForVnum } from './dragonSoulAlchemy';
import type { DragonSoulType } from './dragonSoulApplies';

/** Idle balance: each stone grade adds 20% to its primary bonus. */
export const DRAGON_SOUL_STEP_BONUS = 0.05;
export const DRAGON_SOUL_STRENGTH_BONUS = 0.04;
/**
 * Bonus główny kamienia. Klasa: +20% za każdy stopień. Decyzja właściciela R1 (20.12.2026): szlif (krok 0–4) dodaje
 * +5% za stopień, a „+” (siła 0–6) +4% za stopień — mnożone przez wartość z klasy. Opór żywiołu i bonusy dodatkowe
 * zależą wyłącznie od klasy.
 */
export function dragonSoulBonusValue(baseValue: number, grade: number, step = 0, strength = 0): number {
  const clamp = (value: number, max: number) => Math.max(0, Math.min(max, Math.floor(Number.isFinite(value) ? value : 0)));
  const fromGrade = baseValue * (1 + clamp(grade, 4) * 0.2);
  return Math.round(fromGrade * (1 + clamp(step, 4) * DRAGON_SOUL_STEP_BONUS + clamp(strength, 6) * DRAGON_SOUL_STRENGTH_BONUS));
}

export const DRAGON_SOUL_FRAGMENT_VNUM = 30270;
export const RAW_COR_DRACONIS_VNUM = 50255;
export const BOSS_COR_DRACONIS_NAME = 'Cor Draconis (boss)';
export const DRAGON_SOUL_FRAGMENT_DROP_CHANCE = 0.03;
export const BOSS_COR_DRACONIS_DROP_CHANCE = 1;
export const DRAGON_SOUL_FRAGMENTS_PER_COR = 10;
/** @deprecated Legacy field retained for old saves; there is no daily fragment limit. */
export const DRAGON_SOUL_DAILY_FRAGMENT_LIMIT = Number.POSITIVE_INFINITY;
export const DRAGON_SOUL_DAILY_RESET_HOUR_UTC = 0;

export type { DragonSoulType, DragonSoulAdditionalApply } from './dragonSoulApplies';
export { DRAGON_SOUL_ADDITIONAL_APPLIES, DRAGON_SOUL_ADDITIONAL_APPLY_MAX, rollDragonSoulAdditionalApplies, completeDragonSoulAdditionalApplies, dragonSoulAdditionalAppliesForStone } from './dragonSoulApplies';
import { rollDragonSoulAdditionalApplies, dragonSoulAdditionalAppliesForStone } from './dragonSoulApplies';
export type DragonSoulElement = 'ice' | 'fire' | 'wind' | 'earth' | 'lightning' | 'dark';
export interface DragonSoulDefinition {
  type: import('./dragonSoulApplies').DragonSoulType; vnumPrefix: number; name: string; apply: DragonSoulApply; value: number; resistance: DragonSoulElement;
}
export type DragonSoulApply = 'INT' | 'STR' | 'MAX_SP' | 'DEX' | 'MAX_HP' | 'CON';
export const DRAGON_SOUL_TYPES: readonly DragonSoulDefinition[] = [
  { type: 'diamond', vnumPrefix: 11, name: 'Smoczy Diament', apply: 'INT', value: 10, resistance: 'ice' },
  { type: 'ruby', vnumPrefix: 12, name: 'Smoczy Rubin', apply: 'STR', value: 10, resistance: 'fire' },
  { type: 'jade', vnumPrefix: 13, name: 'Smoczy Jadeit', apply: 'MAX_SP', value: 500, resistance: 'wind' },
  { type: 'sapphire', vnumPrefix: 14, name: 'Smoczy Szafir', apply: 'DEX', value: 10, resistance: 'earth' },
  { type: 'garnet', vnumPrefix: 15, name: 'Smoczy Granat', apply: 'MAX_HP', value: 1500, resistance: 'lightning' },
  { type: 'onyx', vnumPrefix: 16, name: 'Smoczy Onyks', apply: 'CON', value: 10, resistance: 'dark' }
] as const;
export interface AlchemySave {
  dailyResetAt: number;
  dailyFragmentsExchanged: number;
  /** @deprecated Legacy field retained only to load existing character saves. Equipped stones no longer expire. */
  activeUntil?: number;
  equippedStoneIds: Partial<Record<DragonSoulType, string>>;
}
export const nextDragonSoulDailyReset = (now: number): number => {
  const reset = new Date(now);
  reset.setUTCHours(DRAGON_SOUL_DAILY_RESET_HOUR_UTC, 0, 0, 0);
  if (reset.getTime() <= now) reset.setUTCDate(reset.getUTCDate() + 1);
  return reset.getTime();
};
export const emptyAlchemySave = (now = Date.now()): AlchemySave => ({
  dailyResetAt: nextDragonSoulDailyReset(now), dailyFragmentsExchanged: 0, equippedStoneIds: {}
});
export function normalizeAlchemySave(save: AlchemySave | undefined, now: number): AlchemySave {
  const current = save ?? emptyAlchemySave(now);
  return { ...current, equippedStoneIds: current.equippedStoneIds ?? {} };
}
const consumeVnum = (inventory: InventoryEntry[], vnum: number, quantity: number, _now: number): InventoryEntry[] | null => {
  // Consuming one item family must never delete unrelated expired inventory entries.
  // Dragon Soul fragments are permanent, including legacy saves with old expiry fields.
  const available = inventory.reduce((sum, item) => {
    if (item.vnum !== vnum || (vnum !== DRAGON_SOUL_FRAGMENT_VNUM && item.expiresAt !== undefined) || (item.refineLevel ?? 0) !== 0 || item.dragonSoulAdditionalApplies?.length || !Number.isSafeInteger(item.quantity) || item.quantity <= 0) return sum;
    return Math.min(quantity, sum + item.quantity);
  }, 0);
  if (available < quantity) return null;
  let remaining = quantity;
  return inventory.flatMap(item => {
    if (item.vnum !== vnum || (vnum !== DRAGON_SOUL_FRAGMENT_VNUM && item.expiresAt !== undefined) || (item.refineLevel ?? 0) !== 0 || item.dragonSoulAdditionalApplies?.length || !Number.isSafeInteger(item.quantity) || item.quantity <= 0 || remaining <= 0) return [item];
    const used = Math.min(item.quantity, remaining);
    remaining -= used;
    return item.quantity > used ? [{ ...item, quantity: item.quantity - used }] : [];
  });
};
export type FragmentExchangeResult =
  | { ok: true; inventory: InventoryEntry[]; alchemy: AlchemySave; corCreated: number }
  | { ok: false; reason: 'level' | 'missing-fragments'; inventory: InventoryEntry[]; alchemy: AlchemySave; corCreated: 0 };
export function exchangeDragonSoulFragments(input: { level: number; inventory: InventoryEntry[]; alchemy?: AlchemySave; now: number }): FragmentExchangeResult {
  const alchemy = normalizeAlchemySave(input.alchemy, input.now);
  // No minimum character level: fragments convert as soon as a full bundle exists.
  const inventory = consumeVnum(input.inventory, DRAGON_SOUL_FRAGMENT_VNUM, DRAGON_SOUL_FRAGMENTS_PER_COR, input.now);
  if (!inventory) return { ok: false, reason: 'missing-fragments', inventory: input.inventory, alchemy, corCreated: 0 };
  return {
    ok: true,
    inventory: [...inventory, { id: crypto.randomUUID(), name: 'Cor Draconis (surowe)', quantity: 1, source: 'server-proto', vnum: RAW_COR_DRACONIS_VNUM }],
    alchemy,
    corCreated: 1
  };
}
export function autoConvertDragonSoulFragments(
  inventory: InventoryEntry[],
  alchemyInput: AlchemySave | undefined,
  _level: number,
  now: number
): { inventory: InventoryEntry[]; alchemy: AlchemySave; corCreated: number } {
  const alchemy = normalizeAlchemySave(alchemyInput, now);
  const valid = inventory;
  // Fragment exchange is automatic and has no level gate or daily cap.
  const count = valid.reduce((sum, item) => {
    if (item.vnum !== DRAGON_SOUL_FRAGMENT_VNUM || (item.refineLevel ?? 0) !== 0 || item.dragonSoulAdditionalApplies?.length || !Number.isSafeInteger(item.quantity) || item.quantity <= 0) return sum;
    return Math.min(Number.MAX_SAFE_INTEGER, sum + item.quantity);
  }, 0);
  const bundles = Math.floor(count / DRAGON_SOUL_FRAGMENTS_PER_COR);
  if (!bundles) return { inventory: valid, alchemy, corCreated: 0 };
  const consumed = bundles * DRAGON_SOUL_FRAGMENTS_PER_COR;
  let toRemove = consumed;
  const next = valid.flatMap(item => {
    if (item.vnum !== DRAGON_SOUL_FRAGMENT_VNUM || (item.refineLevel ?? 0) !== 0 || item.dragonSoulAdditionalApplies?.length || !Number.isSafeInteger(item.quantity) || item.quantity <= 0 || toRemove <= 0) return [{ ...item }];
    const used = Math.min(item.quantity, toRemove);
    toRemove -= used;
    return item.quantity > used ? [{ ...item, quantity: item.quantity - used }] : [];
  });
  const existingCor = next.find(item =>
    item.vnum === RAW_COR_DRACONIS_VNUM &&
    item.name === 'Cor Draconis (surowe)' && item.source === 'server-proto' &&
    (item.refineLevel ?? 0) === 0 && item.expiresAt === undefined &&
    !item.dragonSoulAdditionalApplies?.length &&
    Number.isSafeInteger(item.quantity) &&
    item.quantity > 0 &&
    Number.isSafeInteger(item.quantity + bundles)
  );
  if (existingCor) existingCor.quantity += bundles;
  else next.push({ id: crypto.randomUUID(), name: 'Cor Draconis (surowe)', quantity: bundles, source: 'server-proto', vnum: RAW_COR_DRACONIS_VNUM });
  return {
    inventory: next,
    alchemy,
    corCreated: bundles
  };
}
export type OpenCorResult =
  | { ok: true; inventory: InventoryEntry[]; alchemy: AlchemySave; stone: NonNullable<ReturnType<typeof dragonSoulStoneForVnum>> }
  | { ok: false; reason: 'missing-cor' | 'invalid-roll'; inventory: InventoryEntry[]; alchemy: AlchemySave };
export function openRawCor(input: { inventory: InventoryEntry[]; alchemy?: AlchemySave; now: number; random?: () => number }): OpenCorResult {
  const alchemy = normalizeAlchemySave(input.alchemy, input.now);
  const inventory = consumeVnum(input.inventory, RAW_COR_DRACONIS_VNUM, 1, input.now);
  if (!inventory) return { ok: false, reason: 'missing-cor', inventory: input.inventory, alchemy };
  const random = input.random ?? Math.random;
  let invalidRoll = false;
  const safeRoll = () => {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      invalidRoll = true;
      return 0;
    }
    return value;
  };
  const definition = DRAGON_SOUL_TYPES[Math.floor(safeRoll() * DRAGON_SOUL_TYPES.length)];
  const vnum = definition.vnumPrefix * 10_000 + Math.floor(safeRoll() * 10);
  const stone = dragonSoulStoneForVnum(vnum);
  if (invalidRoll) return { ok: false, reason: 'invalid-roll', inventory: input.inventory, alchemy };
  if (!stone) return { ok: false, reason: 'missing-cor', inventory: input.inventory, alchemy };
  const additionalApplies = rollDragonSoulAdditionalApplies(stone.type, stone.grade, safeRoll);
  if (invalidRoll) return { ok: false, reason: 'invalid-roll', inventory: input.inventory, alchemy };
  return {
    ok: true,
    inventory: [...inventory, { id: crypto.randomUUID(), name: stone.name, quantity: 1, source: 'server-proto', vnum, dragonSoulAdditionalApplies: additionalApplies }],
    alchemy,
    stone
  };
}
export type OpenBossCorResult =
  | { ok: true; inventory: InventoryEntry[]; stone: NonNullable<ReturnType<typeof dragonSoulStoneForVnum>> }
  | { ok: false; inventory: InventoryEntry[]; reason: 'missing-cor' | 'invalid-roll' };
/** Boss Cor is an Idle reward chest: it always yields a refined-or-better stone, never a raw one. */
export function openBossCor(inventory: InventoryEntry[], random = Math.random): OpenBossCorResult {
  const corIndex = inventory.findIndex(item => item.name === BOSS_COR_DRACONIS_NAME && item.source === 'game-balance' && (item.refineLevel ?? 0) === 0 && item.expiresAt === undefined && !item.dragonSoulAdditionalApplies?.length && Number.isSafeInteger(item.quantity) && item.quantity > 0);
  if (corIndex < 0) return { ok: false, inventory, reason: 'missing-cor' };
  const nextInventory = inventory.flatMap((item, index) => index !== corIndex ? [item] : item.quantity > 1 ? [{ ...item, quantity: item.quantity - 1 }] : []);
  let invalidRoll = false;
  const roll = () => {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      invalidRoll = true;
      return 0;
    }
    return value;
  };
  const gradeRoll = roll();
  const grade = gradeRoll < 0.60 ? 1 : gradeRoll < 0.90 ? 2 : gradeRoll < 0.99 ? 3 : 4;
  const type = DRAGON_SOUL_TYPES[Math.floor(roll() * DRAGON_SOUL_TYPES.length)];
  const variant = Math.floor(roll() * 10);
  const vnum = type.vnumPrefix * 10_000 + grade * 1_000 + variant;
  const stone = dragonSoulStoneForVnum(vnum);
  if (invalidRoll) return { ok: false, inventory, reason: 'invalid-roll' };
  if (!stone) return { ok: false, inventory, reason: 'missing-cor' };
  const additionalApplies = rollDragonSoulAdditionalApplies(stone.type, stone.grade, roll);
  if (invalidRoll) return { ok: false, inventory, reason: 'invalid-roll' };
  return { ok: true, inventory: [...nextInventory, { id: crypto.randomUUID(), name: stone.name, quantity: 1, source: 'server-proto', vnum, dragonSoulAdditionalApplies: additionalApplies }], stone };
}
export function equipDragonSoul(save: AlchemySave, inventory: InventoryEntry[], stoneId: string): AlchemySave | null {
  const entry = inventory.find(item => item.id === stoneId && Number.isSafeInteger(item.quantity) && item.quantity > 0);
  const stone = dragonSoulStoneForVnum(entry?.vnum);
  if (!entry || !stone) return null;
  return { ...save, equippedStoneIds: { ...save.equippedStoneIds, [stone.type]: entry.id } };
}
export function unequipDragonSoul(save: AlchemySave, type: DragonSoulType): AlchemySave {
  const equippedStoneIds = { ...save.equippedStoneIds };
  delete equippedStoneIds[type];
  return { ...save, equippedStoneIds };
}
/** Equipped Dragon Souls are permanently active; the legacy activeUntil field is ignored. */
export function activeDragonSoulBonuses(save: AlchemySave | undefined, inventory: InventoryEntry[], _now = Date.now()): {
  vit: number; int: number; str: number; dex: number; maxHp: number; maxMp: number;
  blockChance: number; dodge: number;
  resistances: Record<DragonSoulElement, number>;
  additionalApplies: Record<string, number>;
} {
  const empty = { vit: 0, int: 0, str: 0, dex: 0, maxHp: 0, maxMp: 0, blockChance: 0, dodge: 0, additionalApplies: {} as Record<string, number>, resistances: { ice: 0, fire: 0, wind: 0, earth: 0, lightning: 0, dark: 0 } };
  if (!save) return empty;
  const definitions = new Map(DRAGON_SOUL_TYPES.map(definition => [definition.type, definition]));
  return Object.entries(save.equippedStoneIds ?? {}).reduce((sum, [type, id]) => {
    if (!id) return sum;
    const entry = inventory.find(item => item.id === id && Number.isSafeInteger(item.quantity) && item.quantity > 0);
    const stone = dragonSoulStoneForVnum(entry?.vnum);
    const definition = definitions.get(type as DragonSoulType);
    if (!entry || !stone || !definition || stone.type !== type) return sum;
    const value = dragonSoulBonusValue(definition.value, stone.grade, stone.step, stone.strength);
    for (const apply of dragonSoulAdditionalAppliesForStone(stone.type, stone.grade, entry.dragonSoulAdditionalApplies ?? [])) {
      if (!Number.isFinite(apply.value)) continue;
      sum.additionalApplies[apply.type] = (sum.additionalApplies[apply.type] ?? 0) + apply.value;
      if (apply.type === 'BLOCK') sum.blockChance += Math.max(0, apply.value);
      if (apply.type === 'DODGE') sum.dodge += Math.max(0, apply.value);
    }
    if (stone.grade >= 3) sum.resistances[definition.resistance] += dragonSoulBonusValue(10, stone.grade);
    if (definition.apply === 'INT') sum.int += value;
    if (definition.apply === 'STR') sum.str += value;
    if (definition.apply === 'DEX') sum.dex += value;
    if (definition.apply === 'CON') sum.vit += value;
    if (definition.apply === 'MAX_HP') sum.maxHp += value;
    if (definition.apply === 'MAX_SP') sum.maxMp += value;
    return sum;
  }, empty);
}
