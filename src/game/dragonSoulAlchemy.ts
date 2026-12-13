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
export interface DragonSoulStone {
  type: DragonSoulType; typeName: string; grade: number; gradeName: string;
  vnum: number; name: string; nextVnum: number | null; variant: number; step: number;
}

/** Decodes the real TMP4 ITEM_DS VNUM ranges: type, grade, step, refine and variant digits. */
export function dragonSoulStoneForVnum(vnum: number | undefined): DragonSoulStone | null {
  if (!Number.isSafeInteger(vnum) || (vnum as number) < 110_000 || (vnum as number) > 164_499) return null;
  for (const type of DRAGON_SOUL_TYPES) {
    const prefix = Math.floor((vnum as number) / 10_000);
    if (prefix !== Math.floor(type.baseVnum / 10_000)) continue;
    const remainder = (vnum as number) % 10_000;
    const grade = Math.floor(remainder / 1_000);
    const step = Math.floor((remainder % 1_000) / 100);
    const variant = remainder % 100;
    const gradeDefinition = DRAGON_SOUL_GRADES[grade];
    if (!gradeDefinition || step > 6) return null;
    const nextGrade = DRAGON_SOUL_GRADES[grade + 1];
    const nextVnum = nextGrade ? type.baseVnum + nextGrade.vnumOffset + step * 100 : null;
    const name = `${gradeDefinition.name} Smoczy ${type.name}${step ? ` +${step}` : ''}`;
    return { type: type.id, typeName: type.name, grade, gradeName: gradeDefinition.name, vnum: vnum as number, name, nextVnum, variant, step };
  }
  return null;
}

/**
 * Idle balance rule: three Dragon Stones of the same type and grade combine
 * into one stone of the next grade. The guaranteed 3:1 conversion is an
 * explicit game-balance choice; the source table provides the real VNUM families.
 */
export function combineDragonSoulStones(inventory: InventoryEntry[], entryId: string): {
  inventory: InventoryEntry[]; result: DragonSoulStone | null; reason?: 'missing' | 'quantity' | 'max-grade'
} {
  const entry = inventory.find(item => item.id === entryId && item.quantity > 0);
  const stone = dragonSoulStoneForVnum(entry?.vnum);
  if (!entry || !stone) return { inventory, result: null, reason: 'missing' };
  if (stone.grade >= 4) return { inventory, result: null, reason: 'max-grade' };

  const matching = inventory.filter(item => {
    const candidate = dragonSoulStoneForVnum(item.vnum);
    return candidate?.type === stone.type && candidate.grade === stone.grade && candidate.step === stone.step;
  });
  const available = matching.reduce((sum, item) => sum + item.quantity, 0);
  if (available < 3) return { inventory, result: null, reason: 'quantity' };

  let remaining = 3;
  const consumed = inventory.flatMap(item => {
    const candidate = dragonSoulStoneForVnum(item.vnum);
    if (candidate?.type !== stone.type || candidate.grade !== stone.grade || candidate.step !== stone.step || remaining <= 0) return [item];
    const used = Math.min(item.quantity, remaining);
    remaining -= used;
    return item.quantity > used ? [{ ...item, quantity: item.quantity - used }] : [];
  });
  const nextVnum = stone.nextVnum;
  const next = dragonSoulStoneForVnum(nextVnum ?? undefined);
  if (!next) return { inventory, result: null, reason: 'max-grade' };
  const upgraded = addInventoryItem(consumed, {
    id: `dragon-soul-${next.vnum}-${Date.now()}`,
    name: next.name,
    quantity: 1,
    source: 'server-proto',
    vnum: next.vnum
  });
  return { inventory: upgraded, result: next };
}
