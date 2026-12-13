import { describe, expect, it } from 'vitest';
import type { InventoryEntry } from '../database/db';
import {
  DRAGON_SOUL_GRADE_REFINE,
  DRAGON_SOUL_STEP_REFINE,
  DRAGON_SOUL_STRENGTH_MATERIALS,
  refineDragonSoulGrade,
  refineDragonSoulStep,
  refineDragonSoulStrength
} from './dragonSoulRefinement';

const stones = (vnum: number, count: number): InventoryEntry[] => Array.from({ length: count }, (_, index) => ({
  id: 'stone-' + index,
  name: 'Smoczy Kamień',
  quantity: 1,
  source: 'server-proto',
  vnum
}));

describe('tabelaryczne ulepszanie Smoczej Alchemii', () => {
  it('uses the imported grade count, Yang fees and outcome weights', () => {
    expect(DRAGON_SOUL_GRADE_REFINE.map(row => [row.requiredCount, row.fee, row.weights])).toEqual([
      [15, 30000, [70, 25, 5, 0, 0]],
      [10, 50000, [25, 70, 5, 0, 0]],
      [5, 70000, [8, 15, 75, 2, 0]],
      [3, 100000, [2, 3, 8, 85, 2]]
    ]);
    const result = refineDragonSoulGrade({ inventory: stones(110000, 15), yang: 30000, entryId: 'stone-0', random: () => 0.71 });
    expect(result.ok).toBe(true);
    expect(result.stone).toMatchObject({ grade: 1, vnum: 111000 });
    expect(result.inventory).toHaveLength(1);
    expect(result.yang).toBe(0);
  });

  it('uses imported step requirements and can roll a higher step', () => {
    expect(DRAGON_SOUL_STEP_REFINE.map(row => [row.requiredCount, row.fee])).toEqual([[4, 20000], [3, 30000], [2, 40000], [1, 50000]]);
    const result = refineDragonSoulStep({ inventory: stones(110000, 4), yang: 20000, entryId: 'stone-0', random: () => 0.71 });
    expect(result.ok).toBe(true);
    expect(result.stone).toMatchObject({ step: 1, vnum: 110100 });
    expect(result.inventory).toHaveLength(1);
  });

  it('uses the three real proto Dragon Bean materials for strength refinement', () => {
    expect(DRAGON_SOUL_STRENGTH_MATERIALS.map(row => [row.vnum, row.fee, row.chances])).toEqual([
      [100300, 10000, [100, 80, 70, 50, 30, 20]],
      [100400, 20000, [100, 88, 77, 55, 33, 22]],
      [100500, 30000, [100, 90, 80, 60, 40, 30]]
    ]);
    const inventory: InventoryEntry[] = [
      { id: 'stone', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto', vnum: 110000 },
      { id: 'bean', name: 'Zielona Smocza Fasola', quantity: 1, source: 'server-proto', vnum: 100300 }
    ];
    const result = refineDragonSoulStrength({ inventory, yang: 10000, entryId: 'stone', materialVnum: 100300, random: () => 0.99 });
    expect(result.ok).toBe(true);
    expect(result.success).toBe(true);
    expect(result.stone).toMatchObject({ strength: 1, vnum: 110010 });
    expect(result.inventory).toHaveLength(1);
    expect(result.inventory[0].vnum).toBe(110010);
    expect(result.yang).toBe(0);
  });

  it('consumes the strengthening material and Yang on a failed roll but keeps the stone', () => {
    const inventory: InventoryEntry[] = [
      { id: 'stone', name: 'Szlifowany Smoczy Diament', quantity: 1, source: 'server-proto', vnum: 111010 },
      { id: 'bean', name: 'Zielona Smocza Fasola', quantity: 1, source: 'server-proto', vnum: 100300 }
    ];
    const result = refineDragonSoulStrength({ inventory, yang: 10000, entryId: 'stone', materialVnum: 100300, random: () => 0.9 });
    expect(result.ok).toBe(true);
    expect(result.success).toBe(false);
    expect(result.inventory).toEqual([inventory[0]]);
    expect(result.yang).toBe(0);
    expect(result.chance).toBe(80);
  });

  it('protects equipped stones and rejects insufficient stones, materials, Yang and maximum levels', () => {
    const gradeInventory = stones(110000, 14);
    expect(refineDragonSoulGrade({ inventory: gradeInventory, yang: 100000, entryId: 'stone-0' })).toMatchObject({ ok: false, reason: 'not-enough-stones' });
    expect(refineDragonSoulGrade({ inventory: stones(110000, 15), yang: 100000, entryId: 'stone-0', protectedIds: ['stone-0'] })).toMatchObject({ ok: false, reason: 'equipped' });
    expect(refineDragonSoulGrade({ inventory: stones(114000, 3), yang: 100000, entryId: 'stone-0' })).toMatchObject({ ok: false, reason: 'max-grade' });
    expect(refineDragonSoulStep({ inventory: stones(110400, 1), yang: 100000, entryId: 'stone-0' })).toMatchObject({ ok: false, reason: 'max-step' });
    expect(refineDragonSoulStrength({ inventory: stones(110050, 1), yang: 100000, entryId: 'stone-0', materialVnum: 100300 })).toMatchObject({ ok: false, reason: 'max-strength' });
    expect(refineDragonSoulStrength({ inventory: stones(110000, 1), yang: 10000, entryId: 'stone-0', materialVnum: 100300 })).toMatchObject({ ok: false, reason: 'missing-material' });
    expect(refineDragonSoulStrength({ inventory: [...stones(110000, 1), { id: 'bean', name: 'Fasola', quantity: 1, source: 'server-proto', vnum: 100300 }], yang: 9999, entryId: 'stone-0', materialVnum: 100300 })).toMatchObject({ ok: false, reason: 'yang' });
  });
});
