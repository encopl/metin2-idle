import type { CharacterSave, InventoryEntry } from '../database/db';

/** Mikstury PE: VNUM i ilość PE (`values[1]`) z item_proto; ceny w sklepie z `shopBuy` (src/game/shop.ts). */
export const MP_POTIONS = [
  { vnum: 27004, name: 'Niebieska Mikstura(M)', mp: 100 },
  { vnum: 27005, name: 'Niebieska Mikstura(Ś)', mp: 250 },
  { vnum: 27006, name: 'Niebieska Mikstura(D)', mp: 400 }
] as const;

const usablePotionEntry = (entry: InventoryEntry, vnum: number) =>
  entry.vnum === vnum && entry.source === 'server-proto' && Number.isSafeInteger(entry.quantity) && entry.quantity > 0 &&
  entry.expiresAt === undefined && (entry.refineLevel ?? 0) === 0 && !entry.dragonSoulAdditionalApplies?.length;

export function mpPotionCount(inventory: readonly InventoryEntry[], vnum: number): number {
  return inventory.filter(entry => usablePotionEntry(entry, vnum)).reduce((sum, entry) => sum + entry.quantity, 0);
}

/**
 * Automatyczne użycie Niebieskiej Mikstury (decyzja właściciela 18.12.2026): tylko gdy gotowa umiejętność
 * nie ma wystarczająco PE. Wybiera najmniejszą miksturę pokrywającą brak, a jeśli żadna nie wystarcza — największą.
 * `autoMpPotions === false` wyłącza mechanikę.
 */
export function drinkMpPotion(c: CharacterSave, missingMp: number, effectiveMaxMp: number): { character: CharacterSave; potion: (typeof MP_POTIONS)[number]; restored: number } | null {
  if (c.autoMpPotions === false || !(missingMp > 0) || c.mp >= effectiveMaxMp) return null;
  const owned = MP_POTIONS.filter(potion => mpPotionCount(c.inventory, potion.vnum) > 0);
  if (!owned.length) return null;
  const potion = owned.find(candidate => candidate.mp >= missingMp) ?? owned[owned.length - 1];
  let consumed = false;
  const inventory = c.inventory.map(entry => {
    if (consumed || !usablePotionEntry(entry, potion.vnum)) return entry;
    consumed = true;
    return { ...entry, quantity: entry.quantity - 1 };
  }).filter(entry => entry.quantity > 0);
  const mp = Math.min(effectiveMaxMp, c.mp + potion.mp);
  return { character: { ...c, inventory, mp }, potion, restored: mp - c.mp };
}
