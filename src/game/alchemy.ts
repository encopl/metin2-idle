import type { InventoryEntry } from '../database/db';
import { addInventoryItem } from './inventory';

export const DRAGON_SOUL_FRAGMENT_VNUM = 30270;
export const RAW_COR_DRACONIS_VNUM = 50255;
export const DRAGON_SOUL_FRAGMENTS_PER_COR = 10;
export const DRAGON_SOUL_DAILY_FRAGMENT_LIMIT = 50;
export const DRAGON_SOUL_DAILY_RESET_HOUR = 2;
export const DRAGON_SOUL_ACTIVE_DURATION_MS = 24 * 60 * 60 * 1000;

export type DragonSoulType = 'diamond' | 'ruby' | 'jade' | 'sapphire' | 'garnet' | 'onyx';
export type DragonSoulApply = 'INT' | 'STR' | 'MAX_SP' | 'DEX' | 'MAX_HP' | 'CON';

export interface DragonSoulDefinition {
  type: DragonSoulType;
  vnumPrefix: number;
  name: string;
  apply: DragonSoulApply;
  value: number;
}

export const DRAGON_SOUL_TYPES: readonly DragonSoulDefinition[] = [
  { type: 'diamond', vnumPrefix: 11, name: 'Surowy Smoczy Diament', apply: 'INT', value: 10 },
  { type: 'ruby', vnumPrefix: 12, name: 'Surowy Smoczy Rubin', apply: 'STR', value: 10 },
  { type: 'jade', vnumPrefix: 13, name: 'Surowy Smoczy Jadeit', apply: 'MAX_SP', value: 500 },
  { type: 'sapphire', vnumPrefix: 14, name: 'Surowy Smoczy Szafir', apply: 'DEX', value: 10 },
  { type: 'garnet', vnumPrefix: 15, name: 'Surowy Smoczy Granat', apply: 'MAX_HP', value: 1500 },
  { type: 'onyx', vnumPrefix: 16, name: 'Surowy Smoczy Onyks', apply: 'CON', value: 10 }
] as const;

export interface DragonSoulStone {
  id: string;
  vnum: number;
  type: DragonSoulType;
  grade: 'raw';
  clarity: 'matte';
  step: 0;
  apply: DragonSoulApply;
  value: number;
  createdAt: number;
}

export interface AlchemySave {
  dailyResetAt: number;
  dailyFragmentsExchanged: number;
  activeUntil: number;
  stones: DragonSoulStone[];
  equippedStoneIds: Partial<Record<DragonSoulType, string>>;
}

export const nextDragonSoulDailyReset = (now: number): number => {
  const reset = new Date(now);
  reset.setHours(DRAGON_SOUL_DAILY_RESET_HOUR, 0, 0, 0);
  if (reset.getTime() <= now) reset.setDate(reset.getDate() + 1);
  return reset.getTime();
};

export const emptyAlchemySave = (now = Date.now()): AlchemySave => ({
  dailyResetAt: nextDragonSoulDailyReset(now),
  dailyFragmentsExchanged: 0,
  activeUntil: 0,
  stones: [],
  equippedStoneIds: {}
});

const normalizedAlchemySave = (save: AlchemySave | undefined, now: number): AlchemySave => {
  const current = save ?? emptyAlchemySave(now);
  if (!Number.isFinite(current.dailyResetAt) || current.dailyResetAt <= now) {
    return { ...current, dailyResetAt: nextDragonSoulDailyReset(now), dailyFragmentsExchanged: 0 };
  }
  return {
    ...current,
    dailyFragmentsExchanged: Math.max(0, Math.min(DRAGON_SOUL_DAILY_FRAGMENT_LIMIT, Math.floor(current.dailyFragmentsExchanged || 0))),
    stones: Array.isArray(current.stones) ? current.stones : [],
    equippedStoneIds: current.equippedStoneIds ?? {}
  };
};

const consumeVnum = (inventory: InventoryEntry[], vnum: number, quantity: number): InventoryEntry[] | null => {
  const available = inventory.reduce((sum, item) => sum + (item.vnum === vnum ? item.quantity : 0), 0);
  if (available < quantity) return null;
  let remaining = quantity;
  return inventory.flatMap(item => {
    if (item.vnum !== vnum || remaining <= 0) return [item];
    const used = Math.min(item.quantity, remaining);
    remaining -= used;
    return item.quantity > used ? [{ ...item, quantity: item.quantity - used }] : [];
  });
};

export type FragmentExchangeResult =
  | { ok: true; inventory: InventoryEntry[]; alchemy: AlchemySave; corCreated: number }
  | { ok: false; reason: 'level' | 'missing-fragments' | 'daily-limit'; inventory: InventoryEntry[]; alchemy: AlchemySave; corCreated: 0 };

export function exchangeDragonSoulFragments(input: {
  level: number;
  inventory: InventoryEntry[];
  alchemy?: AlchemySave;
  now: number;
}): FragmentExchangeResult {
  const alchemy = normalizedAlchemySave(input.alchemy, input.now);
  if (input.level < 30) return { ok: false, reason: 'level', inventory: input.inventory, alchemy, corCreated: 0 };
  if (alchemy.dailyFragmentsExchanged >= DRAGON_SOUL_DAILY_FRAGMENT_LIMIT) return { ok: false, reason: 'daily-limit', inventory: input.inventory, alchemy, corCreated: 0 };
  const inventory = consumeVnum(input.inventory, DRAGON_SOUL_FRAGMENT_VNUM, DRAGON_SOUL_FRAGMENTS_PER_COR);
  if (!inventory) return { ok: false, reason: 'missing-fragments', inventory: input.inventory, alchemy, corCreated: 0 };
  const nextInventory = addInventoryItem(inventory, {
    id: crypto.randomUUID(),
    name: 'Cor Draconis (surowe)',
    quantity: 1,
    source: 'server-proto',
    vnum: RAW_COR_DRACONIS_VNUM
  });
  return {
    ok: true,
    inventory: nextInventory,
    alchemy: { ...alchemy, dailyFragmentsExchanged: alchemy.dailyFragmentsExchanged + DRAGON_SOUL_FRAGMENTS_PER_COR },
    corCreated: 1
  };
}

export type OpenCorResult =
  | { ok: true; inventory: InventoryEntry[]; alchemy: AlchemySave; stone: DragonSoulStone }
  | { ok: false; reason: 'missing-cor'; inventory: InventoryEntry[]; alchemy: AlchemySave };

export function openRawCor(input: {
  inventory: InventoryEntry[];
  alchemy?: AlchemySave;
  now: number;
  random?: () => number;
}): OpenCorResult {
  const alchemy = normalizedAlchemySave(input.alchemy, input.now);
  const inventory = consumeVnum(input.inventory, RAW_COR_DRACONIS_VNUM, 1);
  if (!inventory) return { ok: false, reason: 'missing-cor', inventory: input.inventory, alchemy };
  const randomValue = input.random?.() ?? Math.random();
  const roll = Math.max(0, Math.min(0.999999999, Number.isFinite(randomValue) ? randomValue : 0));
  const definition = DRAGON_SOUL_TYPES[Math.floor(roll * DRAGON_SOUL_TYPES.length)];
  const variant = Math.floor(Math.random() * 100);
  const stone: DragonSoulStone = {
    id: crypto.randomUUID(),
    vnum: definition.vnumPrefix * 10_000 + variant,
    type: definition.type,
    grade: 'raw',
    clarity: 'matte',
    step: 0,
    apply: definition.apply,
    value: definition.value,
    createdAt: input.now
  };
  return { ok: true, inventory, alchemy: { ...alchemy, stones: [...alchemy.stones, stone] }, stone };
}

export function equipDragonSoul(save: AlchemySave, stoneId: string): AlchemySave | null {
  const stone = save.stones.find(item => item.id === stoneId);
  if (!stone) return null;
  return { ...save, equippedStoneIds: { ...save.equippedStoneIds, [stone.type]: stone.id } };
}

export function unequipDragonSoul(save: AlchemySave, type: DragonSoulType): AlchemySave {
  const equippedStoneIds = { ...save.equippedStoneIds };
  delete equippedStoneIds[type];
  return { ...save, equippedStoneIds };
}

export function activateDragonSoulSet(save: AlchemySave, now: number): AlchemySave | null {
  const equipped = Object.values(save.equippedStoneIds).filter(Boolean);
  if (!equipped.length) return null;
  return { ...save, activeUntil: now + DRAGON_SOUL_ACTIVE_DURATION_MS };
}

export function activeDragonSoulBonuses(save: AlchemySave | undefined, now = Date.now()): {
  vit: number; int: number; str: number; dex: number; maxHp: number; maxMp: number;
} {
  const empty = { vit: 0, int: 0, str: 0, dex: 0, maxHp: 0, maxMp: 0 };
  if (!save || save.activeUntil <= now) return empty;
  const equipped = new Set(Object.values(save.equippedStoneIds).filter((id): id is string => Boolean(id)));
  return save.stones.filter(stone => equipped.has(stone.id)).reduce((sum, stone) => {
    if (stone.apply === 'INT') sum.int += stone.value;
    if (stone.apply === 'STR') sum.str += stone.value;
    if (stone.apply === 'DEX') sum.dex += stone.value;
    if (stone.apply === 'CON') sum.vit += stone.value;
    if (stone.apply === 'MAX_HP') sum.maxHp += stone.value;
    if (stone.apply === 'MAX_SP') sum.maxMp += stone.value;
    return sum;
  }, empty);
}

export const dragonSoulDefinition = (type: DragonSoulType): DragonSoulDefinition | undefined =>
  DRAGON_SOUL_TYPES.find(definition => definition.type === type);
