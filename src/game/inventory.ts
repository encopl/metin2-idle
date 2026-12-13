import type { InventoryEntry } from '../database/db';

/**
 * Adds one item and stacks it only with the same proto VNUM and refinement level.
 * A refined item must never be merged into a +0 stack (or another + level).
 */
function sameDragonSoulApplies(a: InventoryEntry['dragonSoulAdditionalApplies'], b: InventoryEntry['dragonSoulAdditionalApplies']): boolean {
  const left = [...(a ?? [])].sort((x, y) => x.type.localeCompare(y.type) || x.value - y.value);
  const right = [...(b ?? [])].sort((x, y) => x.type.localeCompare(y.type) || x.value - y.value);
  return left.length === right.length && left.every((apply, index) => apply.type === right[index].type && apply.value === right[index].value);
}

const MAX_NON_STACKABLE_UNITS = 10_000;

export function addInventoryItem(
  inventory: InventoryEntry[],
  item: InventoryEntry,
  options: { stackable?: boolean } = {}
): InventoryEntry[] {
  if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
    throw new RangeError('Inventory quantity must be a positive safe integer.');
  }
  if (item.vnum !== undefined && (!Number.isSafeInteger(item.vnum) || item.vnum <= 0)) {
    throw new RangeError('Inventory VNUM must be a positive safe integer.');
  }
  if (item.expiresAt !== undefined && (!Number.isFinite(item.expiresAt) || item.expiresAt <= 0)) {
    throw new RangeError('Inventory expiry must be a positive timestamp.');
  }
  const level = item.refineLevel ?? 0;
  if (options.stackable === false && item.quantity > MAX_NON_STACKABLE_UNITS) {
    throw new RangeError('Non-stackable reward quantity exceeds the safe unit limit.');
  }
  if (!Number.isInteger(level) || level < 0 || level > 9) {
    throw new RangeError('Inventory refinement level must be between 0 and 9.');
  }
  const next = inventory.map(entry => ({ ...entry, refineLevel: entry.refineLevel ?? 0 }));
  if (options.stackable === false) {
    // Normalize any legacy stack of this non-stackable proto item before
    // granting more units. Old saves may contain stacks created before the
    // ANTI_STACK flag was imported.
    const normalized = next.flatMap(entry => {
      if (entry.vnum !== item.vnum || entry.name !== item.name || entry.source !== item.source ||
          !Number.isSafeInteger(entry.quantity) || entry.quantity <= 1 || entry.quantity > MAX_NON_STACKABLE_UNITS) return [entry];
      return Array.from({ length: entry.quantity }, (_, index) => ({
        ...entry,
        id: index === 0 ? entry.id : crypto.randomUUID(),
        quantity: 1
      }));
    });
    return [...normalized, ...Array.from({ length: item.quantity }, (_, index) => ({
      ...item,
      id: index === 0 ? item.id : crypto.randomUUID(),
      quantity: 1,
      refineLevel: level
    }))];
  }
  if (item.vnum === undefined) return [...next, { ...item, refineLevel: level }];
  const matches = next.filter(entry => entry.vnum === item.vnum && entry.name === item.name && entry.source === item.source && Number.isSafeInteger(entry.quantity) && entry.quantity > 0 && (entry.refineLevel ?? 0) === level && entry.expiresAt === item.expiresAt && sameDragonSoulApplies(entry.dragonSoulAdditionalApplies, item.dragonSoulAdditionalApplies));
  const total = matches.reduce((sum, entry) => sum + entry.quantity, item.quantity);
  if (!Number.isSafeInteger(total)) throw new RangeError('Inventory stack quantity exceeds the safe integer range.');
  if (!matches.length) return [...next, { ...item, refineLevel: level }];
  const first = matches[0];
  let merged = false;
  return next.flatMap(entry => {
    if (entry.vnum !== item.vnum || entry.name !== item.name || entry.source !== item.source ||
        !Number.isSafeInteger(entry.quantity) || entry.quantity <= 0 ||
        (entry.refineLevel ?? 0) !== level || entry.expiresAt !== item.expiresAt ||
        !sameDragonSoulApplies(entry.dragonSoulAdditionalApplies, item.dragonSoulAdditionalApplies)) return [entry];
    if (entry.id === first.id && !merged) {
      merged = true;
      return [{ ...entry, quantity: total }];
    }
    return [];
  });
}

/**
 * Adds exactly one refined item. Existing malformed/full/modified stacks are
 * preserved and never receive the new unit.
 */
export function addInventoryUnitSafely(
  inventory: InventoryEntry[],
  item: InventoryEntry,
  options: { stackable?: boolean } = {}
): InventoryEntry[] {
  if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
    throw new RangeError('Inventory quantity must be a positive safe integer.');
  }
  if (typeof item.name !== 'string' || !item.name.trim() ||
      !['game-balance', 'wiki', 'server-proto'].includes(item.source)) {
    throw new TypeError('Inventory item identity is invalid.');
  }
  if (item.vnum !== undefined && (!Number.isSafeInteger(item.vnum) || item.vnum <= 0)) {
    throw new RangeError('Inventory VNUM must be a positive safe integer.');
  }
  if (item.expiresAt !== undefined && (!Number.isSafeInteger(item.expiresAt) || item.expiresAt <= 0)) {
    throw new RangeError('Inventory expiry must be a positive safe timestamp.');
  }
  if (item.dragonSoulAdditionalApplies !== undefined &&
      (!Array.isArray(item.dragonSoulAdditionalApplies) ||
       !item.dragonSoulAdditionalApplies.every(apply => Boolean(apply && typeof apply.type === 'string' && Number.isFinite(apply.value))))) {
    throw new TypeError('Inventory additional applies are invalid.');
  }
  const level = item.refineLevel ?? 0;
  if (!Number.isSafeInteger(level) || level < 0 || level > 9) {
    throw new RangeError('Inventory refinement level must be between 0 and 9.');
  }
  // Equipment/refined results are unique units even when their proto VNUM matches.
  // Never merge them into an existing stack.
  if (options.stackable === false) {
    return [...inventory, { ...item, id: crypto.randomUUID(), quantity: 1, refineLevel: level }];
  }
  // Without a stable proto VNUM, two similarly named entries are not proven
  // identical. Keep each reward separate rather than risking item loss.
  const canMerge = item.vnum !== undefined && item.expiresAt === undefined && !item.dragonSoulAdditionalApplies?.length;
  const existing = canMerge ? inventory.find(entry =>
    entry.vnum === item.vnum &&
    entry.name === item.name &&
    entry.source === item.source &&
    (entry.refineLevel ?? 0) === level &&
    entry.expiresAt === undefined &&
    !entry.dragonSoulAdditionalApplies?.length &&
    Number.isSafeInteger(entry.quantity) &&
    entry.quantity > 0 &&
    entry.quantity < Number.MAX_SAFE_INTEGER
  ) : undefined;
  if (existing) return inventory.map(entry => entry.id === existing.id ? { ...entry, quantity: entry.quantity + 1 } : entry);
  return [...inventory, { ...item, id: crypto.randomUUID(), quantity: 1, refineLevel: level }];
}
