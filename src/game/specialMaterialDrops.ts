import type { InventoryEntry } from '../database/db';

// Demon Tower mob VNUMs verified against the imported TMP4 Polish mob_proto.
// The drop rate is an explicit Idle balance value, not an asserted official rate.
export const DEMON_TOWER_MOB_VNUMS = new Set([
  1001, 1002, 1003, 1004,
  1031, 1032, 1033, 1034, 1037,
  1061, 1062, 1063, 1064, 1067,
  1091, 1092
]);
export const DEMON_MEMORIAL_DROP_CHANCE = 0.05;
export const DEMON_MEMORIAL_VNUM = 30015;
export const DEMON_MEMORIAL_NAME = 'Pamiątka Po Demonie';

export function isDemonTowerMob(mobVnum: number): boolean {
  return DEMON_TOWER_MOB_VNUMS.has(mobVnum);
}

export function rollDemonMemorialDrop(
  inventory: InventoryEntry[],
  mobVnum: number,
  random: () => number = Math.random
): { inventory: InventoryEntry[]; dropped: InventoryEntry[] } {
  if (!isDemonTowerMob(mobVnum)) return { inventory, dropped: [] };
  const roll = random();
  if (!Number.isFinite(roll) || roll < 0 || roll >= 1 || roll >= DEMON_MEMORIAL_DROP_CHANCE) {
    return { inventory, dropped: [] };
  }
  const next = inventory.map(item => ({ ...item }));
  const existing = next.find(item =>
    item.vnum === DEMON_MEMORIAL_VNUM &&
    (item.refineLevel ?? 0) === 0 &&
    Number.isSafeInteger(item.quantity) &&
    item.quantity > 0 &&
    item.quantity < Number.MAX_SAFE_INTEGER &&
    item.expiresAt === undefined &&
    !item.dragonSoulAdditionalApplies?.length
  );
  if (existing) existing.quantity += 1;
  else next.push({
    id: crypto.randomUUID(),
    name: DEMON_MEMORIAL_NAME,
    quantity: 1,
    source: 'server-proto',
    vnum: DEMON_MEMORIAL_VNUM
  });
  return {
    inventory: next,
    dropped: [{ id: crypto.randomUUID(), name: DEMON_MEMORIAL_NAME, quantity: 1, source: 'server-proto', vnum: DEMON_MEMORIAL_VNUM }]
  };
}
