import type { InventoryEntry } from '../database/db';
import { addInventoryItem } from './inventory';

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
export interface DragonSoulStone { type: DragonSoulType; typeName: string; grade: number; gradeName: string; vnum: number; name: string; nextVnum: number | null }

export function dragonSoulStoneForVnum(vnum: number | undefined): DragonSoulStone | null {
  if (!Number.isSafeInteger(vnum)) return null;
  for (const type of DRAGON_SOUL_TYPES) {
    for (const grade of DRAGON_SOUL_GRADES) {
      const expected = type.baseVnum + grade.vnumOffset;
      if (vnum === expected) {
        const name = `${grade.name} Smoczy ${type.name}`;
        return { type: type.id, typeName: type.name, grade: grade.id, gradeName: grade.name, vnum, name, nextVnum: grade.id < 4 ? type.baseVnum + DRAGON_SOUL_GRADES[grade.id + 1].vnumOffset : null };
      }
    }
  }
  return null;
}

/**
 * Idle balance rule: three identical Dragon Stones combine into one stone of
 * the next grade. The proto supplies real VNUM families; the guaranteed 3:1
 * conversion is an explicit game-balance choice, not a claim about official rates.
 */
export function combineDragonSoulStones(inventory: InventoryEntry[], entryId: string): { inventory: InventoryEntry[]; result: DragonSoulStone | null; reason?: 'missing' | 'quantity' | 'max-grade' } {
  const entry = inventory.find(item => item.id === entryId && item.quantity > 0);
  if (!entry) return { inventory, result: null, reason: 'missing' };
  const stone = dragonSoulStoneForVnum(entry.vnum);
  if (!stone) return { inventory, result: null, reason: 'missing' };
  if (stone.grade >= 4) return { inventory, result: null, reason: 'max-grade' };
  if (entry.quantity < 3) return { inventory, result: null, reason: 'quantity' };

  const remaining = inventory
    .map(item => item.id === entry.id ? { ...item, quantity: item.quantity - 3 } : item)
    .filter(item => item.quantity > 0);
  const next = dragonSoulStoneForVnum(stone.nextVnum ?? undefined);
  if (!next) return { inventory, result: null, reason: 'max-grade' };
  const upgraded = addInventoryItem(remaining, {
    id: `dragon-soul-${next.vnum}-${Date.now()}`,
    name: next.name,
    quantity: 1,
    source: 'server-proto',
    vnum: next.vnum
  });
  return { inventory: upgraded, result: next };
}
