import type { InventoryEntry } from '../database/db';
import { dragonSoulStoneForVnum } from './dragonSoulAlchemy';

/** Idle balance: each stone grade adds 20% to its primary bonus. */
export function dragonSoulBonusValue(baseValue: number, grade: number): number {
  const safeGrade = Math.max(0, Math.min(4, Math.floor(Number.isFinite(grade) ? grade : 0)));
  return Math.round(baseValue * (1 + safeGrade * 0.2));
}

export const DRAGON_SOUL_FRAGMENT_VNUM = 30270;
export const RAW_COR_DRACONIS_VNUM = 50255;
export const BOSS_COR_DRACONIS_NAME = 'Cor Draconis (boss)';
export const DRAGON_SOUL_FRAGMENT_DROP_CHANCE = 0.03;
export const BOSS_COR_DRACONIS_DROP_CHANCE = 1;
export const DRAGON_SOUL_FRAGMENTS_PER_COR = 10;
export const DRAGON_SOUL_DAILY_FRAGMENT_LIMIT = 50;
export const DRAGON_SOUL_DAILY_RESET_HOUR_UTC = 0;
export const DRAGON_SOUL_ACTIVE_DURATION_MS = 24 * 60 * 60 * 1000;

export type DragonSoulType = 'diamond' | 'ruby' | 'jade' | 'sapphire' | 'garnet' | 'onyx';
export type DragonSoulApply = 'INT' | 'STR' | 'MAX_SP' | 'DEX' | 'MAX_HP' | 'CON';
export type DragonSoulElement = 'ice' | 'fire' | 'wind' | 'earth' | 'lightning' | 'dark';
export interface DragonSoulDefinition {
  type: DragonSoulType; vnumPrefix: number; name: string; apply: DragonSoulApply; value: number; resistance: DragonSoulElement;
}
export const DRAGON_SOUL_TYPES: readonly DragonSoulDefinition[] = [
  { type: 'diamond', vnumPrefix: 11, name: 'Smoczy Diament', apply: 'INT', value: 10, resistance: 'ice' },
  { type: 'ruby', vnumPrefix: 12, name: 'Smoczy Rubin', apply: 'STR', value: 10, resistance: 'fire' },
  { type: 'jade', vnumPrefix: 13, name: 'Smoczy Jadeit', apply: 'MAX_SP', value: 500, resistance: 'wind' },
  { type: 'sapphire', vnumPrefix: 14, name: 'Smoczy Szafir', apply: 'DEX', value: 10, resistance: 'earth' },
  { type: 'garnet', vnumPrefix: 15, name: 'Smoczy Granat', apply: 'MAX_HP', value: 1500, resistance: 'lightning' },
  { type: 'onyx', vnumPrefix: 16, name: 'Smoczy Onyks', apply: 'CON', value: 10, resistance: 'dark' }
] as const;

export interface DragonSoulAdditionalApply { type: string; value: number; }

/** AdditionalApplys imported from dragon_soul_table.txt. All source weights are 10. */
export const DRAGON_SOUL_ADDITIONAL_APPLIES: Readonly<Record<DragonSoulType, readonly DragonSoulAdditionalApply[]>> = {
  diamond: [
    { type: 'MAGIC_ATT_GRADE', value: 15 }, { type: 'MAGIC_DEF_GRADE', value: 15 },
    { type: 'SKILL_DAMAGE_BONUS', value: 15 }, { type: 'SKILL_DEFEND_BONUS', value: 15 }
  ],
  ruby: [
    { type: 'ATT_BONUS', value: 300 }, { type: 'DEF_BONUS', value: 200 },
    { type: 'NORMAL_HIT_DAMAGE_BONUS', value: 15 }, { type: 'NORMAL_HIT_DEFEND_BONUS', value: 15 }
  ],
  jade: [
    { type: 'MAX_HP', value: 3000 }, { type: 'HP_REGEN', value: 10 }, { type: 'STEAL_HP', value: 10 },
    { type: 'KILL_HP_RECOVER', value: 5 }, { type: 'MAX_HP_PCT', value: 20 }
  ],
  sapphire: [
    { type: 'ATT_BONUS_TO_WARRIOR', value: 15 }, { type: 'ATT_BONUS_TO_ASSASSIN', value: 15 },
    { type: 'ATT_BONUS_TO_SURA', value: 15 }, { type: 'ATT_BONUS_TO_SHAMAN', value: 15 },
    { type: 'RESIST_WARRIOR', value: 15 }, { type: 'RESIST_ASSASSIN', value: 15 },
    { type: 'RESIST_SURA', value: 15 }, { type: 'RESIST_SHAMAN', value: 15 }
  ],
  garnet: [
    { type: 'MAX_SP', value: 1500 }, { type: 'SP_REGEN', value: 10 }, { type: 'STEAL_SP', value: 10 },
    { type: 'KILL_SP_RECOVER', value: 5 }, { type: 'MAX_SP_PCT', value: 20 }
  ],
  onyx: [
    { type: 'BLOCK', value: 10 }, { type: 'DODGE', value: 10 }, { type: 'REFLECT_MELEE', value: 10 },
    { type: 'RESIST_CRITICAL', value: 10 }, { type: 'RESIST_PENETRATE', value: 10 }
  ]
};

/** ApplyNumSettings: add_min=0; add_max is 0/1/2/2/3 for grades 0..4. */
export const DRAGON_SOUL_ADDITIONAL_APPLY_MAX: readonly number[] = [0, 1, 2, 2, 3];

export function rollDragonSoulAdditionalApplies(type: DragonSoulType, grade: number, random: () => number = Math.random): DragonSoulAdditionalApply[] {
  const max = DRAGON_SOUL_ADDITIONAL_APPLY_MAX[Math.max(0, Math.min(4, Math.floor(grade)))];
  if (!max) return [];
  const safeRoll = () => { const raw = random(); return Math.max(0, Math.min(0.999999999, Number.isFinite(raw) ? raw : 0)); };
  const count = Math.floor(safeRoll() * (max + 1));
  const pool = [...DRAGON_SOUL_ADDITIONAL_APPLIES[type]];
  const selected: DragonSoulAdditionalApply[] = [];
  while (selected.length < count && pool.length) {
    const index = Math.floor(safeRoll() * pool.length);
    selected.push(pool.splice(index, 1)[0]);
  }
  return selected;
}

export interface AlchemySave {
  dailyResetAt: number;
  dailyFragmentsExchanged: number;
  activeUntil: number;
  equippedStoneIds: Partial<Record<DragonSoulType, string>>;
}
export const nextDragonSoulDailyReset = (now: number): number => {
  const reset = new Date(now);
  reset.setUTCHours(DRAGON_SOUL_DAILY_RESET_HOUR_UTC, 0, 0, 0);
  if (reset.getTime() <= now) reset.setUTCDate(reset.getUTCDate() + 1);
  return reset.getTime();
};
export const emptyAlchemySave = (now = Date.now()): AlchemySave => ({
  dailyResetAt: nextDragonSoulDailyReset(now), dailyFragmentsExchanged: 0, activeUntil: 0, equippedStoneIds: {}
});
export function normalizeAlchemySave(save: AlchemySave | undefined, now: number): AlchemySave {
  const current = save ?? emptyAlchemySave(now);
  if (!Number.isFinite(current.dailyResetAt) || current.dailyResetAt <= now) {
    return { ...current, dailyResetAt: nextDragonSoulDailyReset(now), dailyFragmentsExchanged: 0 };
  }
  return {
    ...current,
    dailyFragmentsExchanged: Math.max(0, Math.min(DRAGON_SOUL_DAILY_FRAGMENT_LIMIT, Math.floor(current.dailyFragmentsExchanged || 0))),
    equippedStoneIds: current.equippedStoneIds ?? {}
  };
}
const consumeVnum = (inventory: InventoryEntry[], vnum: number, quantity: number, now: number): InventoryEntry[] | null => {
  const validInventory = inventory.filter(item => item.expiresAt === undefined || item.expiresAt > now);
  const available = validInventory.reduce((sum, item) => sum + (item.vnum === vnum ? item.quantity : 0), 0);
  if (available < quantity) return null;
  let remaining = quantity;
  return validInventory.flatMap(item => {
    if (item.vnum !== vnum || remaining <= 0) return [item];
    const used = Math.min(item.quantity, remaining);
    remaining -= used;
    return item.quantity > used ? [{ ...item, quantity: item.quantity - used }] : [];
  });
};
export type FragmentExchangeResult =
  | { ok: true; inventory: InventoryEntry[]; alchemy: AlchemySave; corCreated: number }
  | { ok: false; reason: 'level' | 'missing-fragments' | 'daily-limit'; inventory: InventoryEntry[]; alchemy: AlchemySave; corCreated: 0 };
export function exchangeDragonSoulFragments(input: { level: number; inventory: InventoryEntry[]; alchemy?: AlchemySave; now: number }): FragmentExchangeResult {
  const alchemy = normalizeAlchemySave(input.alchemy, input.now);
  if (input.level < 30) return { ok: false, reason: 'level', inventory: input.inventory, alchemy, corCreated: 0 };
  if (alchemy.dailyFragmentsExchanged + DRAGON_SOUL_FRAGMENTS_PER_COR > DRAGON_SOUL_DAILY_FRAGMENT_LIMIT) return { ok: false, reason: 'daily-limit', inventory: input.inventory, alchemy, corCreated: 0 };
  const inventory = consumeVnum(input.inventory, DRAGON_SOUL_FRAGMENT_VNUM, DRAGON_SOUL_FRAGMENTS_PER_COR, input.now);
  if (!inventory) return { ok: false, reason: 'missing-fragments', inventory: input.inventory, alchemy, corCreated: 0 };
  return {
    ok: true,
    inventory: [...inventory, { id: crypto.randomUUID(), name: 'Cor Draconis (surowe)', quantity: 1, source: 'server-proto', vnum: RAW_COR_DRACONIS_VNUM }],
    alchemy: { ...alchemy, dailyFragmentsExchanged: alchemy.dailyFragmentsExchanged + DRAGON_SOUL_FRAGMENTS_PER_COR },
    corCreated: 1
  };
}
export function autoConvertDragonSoulFragments(
  inventory: InventoryEntry[],
  alchemyInput: AlchemySave | undefined,
  level: number,
  now: number
): { inventory: InventoryEntry[]; alchemy: AlchemySave; corCreated: number } {
  const alchemy = normalizeAlchemySave(alchemyInput, now);
  const valid = inventory.filter(item => item.expiresAt === undefined || item.expiresAt > now);
  if (level < 30) return { inventory: valid, alchemy, corCreated: 0 };
  const count = valid.reduce((sum, item) => sum + (item.vnum === DRAGON_SOUL_FRAGMENT_VNUM ? item.quantity : 0), 0);
  const dailyRoom = Math.max(0, DRAGON_SOUL_DAILY_FRAGMENT_LIMIT - alchemy.dailyFragmentsExchanged);
  const bundles = Math.min(Math.floor(count / DRAGON_SOUL_FRAGMENTS_PER_COR), Math.floor(dailyRoom / DRAGON_SOUL_FRAGMENTS_PER_COR));
  if (!bundles) return { inventory: valid, alchemy, corCreated: 0 };
  const consumed = bundles * DRAGON_SOUL_FRAGMENTS_PER_COR;
  let toRemove = consumed;
  const next = valid.flatMap(item => {
    if (item.vnum !== DRAGON_SOUL_FRAGMENT_VNUM || toRemove <= 0) return [item];
    const used = Math.min(item.quantity, toRemove);
    toRemove -= used;
    return item.quantity > used ? [{ ...item, quantity: item.quantity - used }] : [];
  });
  for (let i = 0; i < bundles; i++) {
    next.push({ id: crypto.randomUUID(), name: 'Cor Draconis (surowe)', quantity: 1, source: 'server-proto', vnum: RAW_COR_DRACONIS_VNUM });
  }
  return {
    inventory: next,
    alchemy: { ...alchemy, dailyFragmentsExchanged: alchemy.dailyFragmentsExchanged + consumed },
    corCreated: bundles
  };
}
export type OpenCorResult =
  | { ok: true; inventory: InventoryEntry[]; alchemy: AlchemySave; stone: NonNullable<ReturnType<typeof dragonSoulStoneForVnum>> }
  | { ok: false; reason: 'missing-cor'; inventory: InventoryEntry[]; alchemy: AlchemySave };
export function openRawCor(input: { inventory: InventoryEntry[]; alchemy?: AlchemySave; now: number; random?: () => number }): OpenCorResult {
  const alchemy = normalizeAlchemySave(input.alchemy, input.now);
  const inventory = consumeVnum(input.inventory, RAW_COR_DRACONIS_VNUM, 1, input.now);
  if (!inventory) return { ok: false, reason: 'missing-cor', inventory: input.inventory, alchemy };
  const random = input.random ?? Math.random;
  const safeRoll = () => {
    const value = random();
    return Math.max(0, Math.min(0.999999999, Number.isFinite(value) ? value : 0));
  };
  const definition = DRAGON_SOUL_TYPES[Math.floor(safeRoll() * DRAGON_SOUL_TYPES.length)];
  const vnum = definition.vnumPrefix * 10_000 + Math.floor(safeRoll() * 10);
  const stone = dragonSoulStoneForVnum(vnum);
  if (!stone) return { ok: false, reason: 'missing-cor', inventory: input.inventory, alchemy };
  return {
    ok: true,
    inventory: [...inventory, { id: crypto.randomUUID(), name: stone.name, quantity: 1, source: 'server-proto', vnum, dragonSoulAdditionalApplies: rollDragonSoulAdditionalApplies(stone.type, stone.grade, safeRoll) }],
    alchemy,
    stone
  };
}
export type OpenBossCorResult =
  | { ok: true; inventory: InventoryEntry[]; stone: NonNullable<ReturnType<typeof dragonSoulStoneForVnum>> }
  | { ok: false; inventory: InventoryEntry[]; reason: 'missing-cor' };
/** Boss Cor is an Idle reward chest: it always yields a refined-or-better stone, never a raw one. */
export function openBossCor(inventory: InventoryEntry[], random = Math.random): OpenBossCorResult {
  const corIndex = inventory.findIndex(item => item.name === BOSS_COR_DRACONIS_NAME && item.source === 'game-balance' && item.quantity > 0);
  if (corIndex < 0) return { ok: false, inventory, reason: 'missing-cor' };
  const nextInventory = inventory.flatMap((item, index) => index !== corIndex ? [item] : item.quantity > 1 ? [{ ...item, quantity: item.quantity - 1 }] : []);
  const roll = () => { const value = random(); return Math.max(0, Math.min(0.999999, Number.isFinite(value) ? value : 0)); };
  const gradeRoll = roll();
  const grade = gradeRoll < 0.60 ? 1 : gradeRoll < 0.90 ? 2 : gradeRoll < 0.99 ? 3 : 4;
  const type = DRAGON_SOUL_TYPES[Math.floor(roll() * DRAGON_SOUL_TYPES.length)];
  const variant = Math.floor(roll() * 10);
  const vnum = type.vnumPrefix * 10_000 + grade * 1_000 + variant;
  const stone = dragonSoulStoneForVnum(vnum);
  if (!stone) return { ok: false, inventory, reason: 'missing-cor' };
  return { ok: true, inventory: [...nextInventory, { id: crypto.randomUUID(), name: stone.name, quantity: 1, source: 'server-proto', vnum, dragonSoulAdditionalApplies: rollDragonSoulAdditionalApplies(stone.type, stone.grade, roll) }], stone };
}
export function equipDragonSoul(save: AlchemySave, inventory: InventoryEntry[], stoneId: string): AlchemySave | null {
  const entry = inventory.find(item => item.id === stoneId && item.quantity > 0 && (item.expiresAt === undefined || item.expiresAt > Date.now()));
  const stone = dragonSoulStoneForVnum(entry?.vnum);
  if (!entry || !stone) return null;
  return { ...save, equippedStoneIds: { ...save.equippedStoneIds, [stone.type]: entry.id } };
}
export function unequipDragonSoul(save: AlchemySave, type: DragonSoulType): AlchemySave {
  const equippedStoneIds = { ...save.equippedStoneIds };
  delete equippedStoneIds[type];
  return { ...save, equippedStoneIds };
}
export function activateDragonSoulSet(save: AlchemySave, now: number): AlchemySave | null {
  if (!Object.values(save.equippedStoneIds).some(Boolean)) return null;
  return { ...save, activeUntil: now + DRAGON_SOUL_ACTIVE_DURATION_MS };
}
export function activeDragonSoulBonuses(save: AlchemySave | undefined, inventory: InventoryEntry[], now = Date.now()): {
  vit: number; int: number; str: number; dex: number; maxHp: number; maxMp: number;
  blockChance: number; dodge: number;
  resistances: Record<DragonSoulElement, number>;
  additionalApplies: Record<string, number>;
} {
  const empty = { vit: 0, int: 0, str: 0, dex: 0, maxHp: 0, maxMp: 0, blockChance: 0, dodge: 0, additionalApplies: {} as Record<string, number>, resistances: { ice: 0, fire: 0, wind: 0, earth: 0, lightning: 0, dark: 0 } };
  if (!save || save.activeUntil <= now) return empty;
  const definitions = new Map(DRAGON_SOUL_TYPES.map(definition => [definition.type, definition]));
  return Object.entries(save.equippedStoneIds).reduce((sum, [type, id]) => {
    if (!id) return sum;
    const entry = inventory.find(item => item.id === id && item.quantity > 0 && (item.expiresAt === undefined || item.expiresAt > now));
    const stone = dragonSoulStoneForVnum(entry?.vnum);
    const definition = definitions.get(type as DragonSoulType);
    if (!entry || !stone || !definition || stone.type !== type) return sum;
    const value = dragonSoulBonusValue(definition.value, stone.grade);
    for (const apply of entry.dragonSoulAdditionalApplies ?? []) {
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
