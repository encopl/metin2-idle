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
      if (vnum >= gradeBaseVnum && vnum <= gradeBaseVnum + 999) {
        const suffix = vnum - gradeBaseVnum;
        const step = Math.floor(suffix / 100);
        const strength = Math.floor((suffix % 100) / 10);
        const variant = suffix % 10;
        const name = `${grade.name} Smoczy ${type.name}`;
        return { type: type.id, typeName: type.name, grade: grade.id, gradeName: grade.name, vnum, name, nextVnum: grade.id < 4 ? vnum + 1_000 : null, step, strength, variant };
      }
    }
  }
  return null;
}

/**
 * Idle balance rule: three Dragon Stones of the same type and grade combine
 * into one stone of the next grade. The guaranteed 3:1 conversion is an
 * explicit game-balance choice; the source table provides the real VNUM families.
 */
export function combineDragonSoulStones(inventory: InventoryEntry[], entryId: string, protectedEntryIds: readonly string[] = []): {
  inventory: InventoryEntry[]; result: DragonSoulStone | null; reason?: 'missing' | 'quantity' | 'max-grade' | 'equipped'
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
  if (matching.some(item => protectedEntryIds.includes(item.id))) return { inventory, result: null, reason: 'equipped' };

  let remaining = 3;
  const consumed = inventory.flatMap(item => {
    const candidate = dragonSoulStoneForVnum(item.vnum);
    if (candidate?.type !== stone.type || candidate.grade !== stone.grade || candidate.step !== stone.step || remaining <= 0) return [item];
    const used = Math.min(item.quantity, remaining);
    remaining -= used;
    return item.quantity > used ? [{ ...item, quantity: item.quantity - used }] : [];
  });
  const next = dragonSoulStoneForVnum(stone.nextVnum ?? undefined);
  if (!next) return { inventory, result: null, reason: 'max-grade' };
  const upgraded = [...consumed, {
    id: crypto.randomUUID(),
    name: next.name,
    quantity: 1,
    source: 'server-proto' as const,
    vnum: next.vnum
  }];
  return { inventory: upgraded, result: next };
}
