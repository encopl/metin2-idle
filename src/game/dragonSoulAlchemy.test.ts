import { describe, expect, it } from 'vitest';
import { combineDragonSoulStones, dragonSoulStoneForVnum, DRAGON_SOUL_GRADES, DRAGON_SOUL_TYPES, DRAGON_SOUL_GRADE_REFINE_RULES, DRAGON_SOUL_STEP_REFINE_RULES, DRAGON_SOUL_STRENGTH_MATERIALS, refineDragonSoulGrade, refineDragonSoulStep, refineDragonSoulStrength } from './dragonSoulAlchemy';

describe('Smocza Alchemia', () => {
  it('maps all six proto stone families and five grades to their real VNUMs', () => {
    expect(DRAGON_SOUL_TYPES.map(type => type.baseVnum)).toEqual([110000, 120000, 130000, 140000, 150000, 160000]);
    expect(DRAGON_SOUL_GRADES.map(grade => grade.vnumOffset)).toEqual([0, 1000, 2000, 3000, 4000]);
    expect(dragonSoulStoneForVnum(110000)).toMatchObject({ type: 'diamond', grade: 0, name: 'Surowy Smoczy Diament', nextVnum: 111000 });
    expect(dragonSoulStoneForVnum(110099)).toBeNull();
    expect(dragonSoulStoneForVnum(120050)).toMatchObject({ type: 'ruby', grade: 0, step: 0, strength: 5, variant: 0 });
    expect(dragonSoulStoneForVnum(164000)).toMatchObject({ type: 'onyx', grade: 4, name: 'Legendarny Smoczy Onyks', nextVnum: null });
    expect(dragonSoulStoneForVnum(110037)).toMatchObject({ type: 'diamond', grade: 0, step: 0, strength: 3, variant: 7, nextVnum: 111037 });
    expect(dragonSoulStoneForVnum(110137)).toMatchObject({ type: 'diamond', grade: 0, step: 1, strength: 3, variant: 7, nextVnum: 111137 });
    expect(dragonSoulStoneForVnum(110459)).toMatchObject({ type: 'diamond', grade: 0, step: 4, strength: 5, variant: 9 });
    expect(dragonSoulStoneForVnum(110499)).toBeNull();
    expect(dragonSoulStoneForVnum(110500)).toBeNull();
    expect(dragonSoulStoneForVnum(30270)).toBeNull();
  });

  it('combines three identical stones into one next-grade stone', () => {
    const inventory = [{ id: 'rough-ruby', name: 'Surowy Smoczy Rubin', quantity: 5, source: 'server-proto' as const, vnum: 120000 }];
    const result = combineDragonSoulStones(inventory, 'rough-ruby');
    expect(result.result).toMatchObject({ vnum: 121000, grade: 1, name: 'Szlifowany Smoczy Rubin' });
    expect(result.inventory).toHaveLength(2);
    expect(result.inventory.find(item => item.vnum === 120000)?.quantity).toBe(2);
    expect(result.inventory.find(item => item.vnum === 121000)?.quantity).toBe(1);
  });

  it('combines three stones from the same real VNUM family even when their variants differ', () => {
    const inventory = [
      { id: 'a', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 110001 },
      { id: 'b', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 110002 },
      { id: 'c', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 110009 }
    ];
    const result = combineDragonSoulStones(inventory, 'a');
    expect(result.result).toMatchObject({ type: 'diamond', grade: 1, vnum: 111001 });
    expect(result.inventory).toHaveLength(1);
    expect(result.inventory[0].vnum).toBe(111001);
  });

  it('does not combine stones from different steps', () => {
    const inventory = [
      { id: 'step-0', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 110001 },
      { id: 'step-1', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 110101 },
      { id: 'step-2', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 110201 }
    ];
    expect(combineDragonSoulStones(inventory, 'step-0')).toMatchObject({ inventory, result: null, reason: 'quantity' });
  });

  it('keeps upgraded Dragon Stones as separate non-stackable inventory entries', () => {
    const inventory = [
      { id: 'rough-a', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 110001 },
      { id: 'rough-b', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 110002 },
      { id: 'rough-c', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 110003 },
      { id: 'cut-existing', name: 'Szlifowany Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 111000 }
    ];
    const result = combineDragonSoulStones(inventory, 'rough-a');
    expect(result.inventory.filter(item => item.vnum === 111000)).toHaveLength(1);
    expect(result.inventory.filter(item => item.vnum === 111001)).toHaveLength(1);
    expect(result.inventory.filter(item => item.vnum === 111000 || item.vnum === 111001).every(item => item.quantity === 1)).toBe(true);
  });

  it('does not combine same-type same-grade stones when their proto steps differ', () => {
    const inventory = [
      { id: 'step-0', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 110001 },
      { id: 'step-1', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 110101 },
      { id: 'step-2', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 110201 }
    ];
    const result = combineDragonSoulStones(inventory, 'step-0');
    expect(result.result).toBeNull();
    expect(result.reason).toBe('quantity');
    expect(result.inventory).toEqual(inventory);
  });

  it('imports exact class and step refinement costs, counts and outcome weights', () => {
    expect(DRAGON_SOUL_GRADE_REFINE_RULES).toEqual([
      { input: 0, needCount: 15, fee: 30000, outcomes: [70, 25, 5, 0, 0] },
      { input: 1, needCount: 10, fee: 50000, outcomes: [25, 70, 5, 0, 0] },
      { input: 2, needCount: 5, fee: 70000, outcomes: [8, 15, 75, 2, 0] },
      { input: 3, needCount: 3, fee: 100000, outcomes: [2, 3, 8, 85, 2] }
    ]);
    expect(DRAGON_SOUL_STEP_REFINE_RULES).toEqual([
      { input: 0, needCount: 4, fee: 20000, outcomes: [70, 25, 5, 0, 0] },
      { input: 1, needCount: 3, fee: 30000, outcomes: [25, 70, 5, 0, 0] },
      { input: 2, needCount: 2, fee: 40000, outcomes: [10, 20, 80, 1, 0] },
      { input: 3, needCount: 1, fee: 50000, outcomes: [2, 3, 5, 89, 1] }
    ]);
  });

  it('refines Dragon Stone class using source weights, Yang and the selected VNUM step/strength', () => {
    const inventory = Array.from({ length: 15 }, (_, index) => ({
      id: `stone-${index}`, name: 'Surowy Smoczy Diament', quantity: 1,
      source: 'server-proto' as const, vnum: index === 0 ? 110137 : 110001 + index
    }));
    const result = refineDragonSoulGrade(inventory, 'stone-0', 30000, () => 0.75);
    expect(result.result).toMatchObject({ type: 'diamond', grade: 1, step: 1, strength: 3, variant: 7, vnum: 111137 });
    expect(result.yang).toBe(0);
    expect(result.inventory).toHaveLength(1);
    expect(result.inventory[0]).toMatchObject({ vnum: 111137, quantity: 1 });
  });

  it('refines Dragon Stone step using the source outcome weights', () => {
    const inventory = Array.from({ length: 3 }, (_, index) => ({
      id: `step-${index}`, name: 'Surowy Smoczy Diament', quantity: 1,
      source: 'server-proto' as const, vnum: 110137 + index * 10
    }));
    const result = refineDragonSoulStep(inventory, 'step-0', 30000, () => 0.96);
    expect(result.result).toMatchObject({ type: 'diamond', grade: 0, step: 2, strength: 3, variant: 7, vnum: 110237 });
    expect(result.yang).toBe(0);
    expect(result.inventory).toHaveLength(1);
  });

  it('uses the three real MATERIAL_DS_REFINE items and their exact strength chances', () => {
    expect(DRAGON_SOUL_STRENGTH_MATERIALS).toEqual([
      { vnum: 100300, name: 'Zielona Smocza Fasola', fee: 10000, chances: [100, 80, 70, 50, 30, 20] },
      { vnum: 100400, name: 'Niebieska Smocza Fasola', fee: 20000, chances: [100, 88, 77, 55, 33, 22] },
      { vnum: 100500, name: 'Różowa Smocza Fasola', fee: 30000, chances: [100, 90, 80, 60, 40, 30] }
    ]);
  });

  it('upgrades Dragon Stone strength on success and preserves the stone on failure', () => {
    const inventory = [
      { id: 'stone', name: 'Antyczny Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 113137 },
      { id: 'bean', name: 'Zielona Smocza Fasola', quantity: 2, source: 'server-proto' as const, vnum: 100300 }
    ];
    const success = refineDragonSoulStrength(inventory, 'stone', 100300, 10000, () => 0.49);
    expect(success.success).toBe(true);
    expect(success.chance).toBe(50);
    expect(success.result).toMatchObject({ grade: 3, step: 1, strength: 4, variant: 7, vnum: 113147 });
    expect(success.yang).toBe(0);
    expect(success.inventory.find(item => item.id === 'stone')?.vnum).toBe(113147);
    expect(success.inventory.find(item => item.id === 'bean')?.quantity).toBe(1);

    const failure = refineDragonSoulStrength(inventory, 'stone', 100300, 10000, () => 0.99);
    expect(failure.success).toBe(false);
    expect(failure.result).toMatchObject({ strength: 3, vnum: 113137 });
    expect(failure.inventory.find(item => item.id === 'stone')?.vnum).toBe(113137);
    expect(failure.inventory.find(item => item.id === 'bean')?.quantity).toBe(1);
  });

  it('checks material, Yang, equipped protection and maximum strength before refining', () => {
    const inventory = [
      { id: 'stone', name: 'Diament', quantity: 1, source: 'server-proto' as const, vnum: 110157 },
      { id: 'bean', name: 'Zielona Smocza Fasola', quantity: 1, source: 'server-proto' as const, vnum: 100300 }
    ];
    expect(refineDragonSoulStrength(inventory, 'stone', 100300, 10000, () => 0).reason).toBe('max-strength');
    const lower = [{ ...inventory[0], vnum: 110137 }];
    expect(refineDragonSoulStrength(lower, 'stone', 100300, 10000, () => 0, ['stone']).reason).toBe('equipped');
    expect(refineDragonSoulStrength(lower, 'stone', 100300, 9999, () => 0).reason).toBe('yang');
    expect(refineDragonSoulStrength([lower[0]], 'stone', 100300, 10000, () => 0).reason).toBe('missing-material');
  });

  it('protects equipped stones and checks Yang and required counts before refinement', () => {
    const inventory = Array.from({ length: 15 }, (_, index) => ({
      id: `protected-${index}`, name: 'Surowy Smoczy Rubin', quantity: 1,
      source: 'server-proto' as const, vnum: 120000
    }));
    expect(refineDragonSoulGrade(inventory, 'protected-0', 30000, () => 0, ['protected-0']).reason).toBe('equipped');
    expect(refineDragonSoulGrade(inventory, 'protected-0', 29999, () => 0).reason).toBe('yang');
    expect(refineDragonSoulGrade(inventory.slice(0, 14), 'protected-0', 30000, () => 0).reason).toBe('quantity');
  });

  it('rejects maximum class and maximum step refinements', () => {
    const legendary = [{ id: 'legendary', name: 'Legendarny Rubin', quantity: 1, source: 'server-proto' as const, vnum: 124000 }];
    const highestStep = [{ id: 'highest', name: 'Diament', quantity: 1, source: 'server-proto' as const, vnum: 110400 }];
    expect(refineDragonSoulGrade(legendary, 'legendary', 999999, () => 0).reason).toBe('max-grade');
    expect(refineDragonSoulStep(highestStep, 'highest', 999999, () => 0).reason).toBe('max-step');
  });

  it('does not consume stones if fewer than three or at maximum grade', () => {
    const few = [{ id: 'few', name: 'Surowy Smoczy Rubin', quantity: 2, source: 'server-proto' as const, vnum: 120000 }];
    expect(combineDragonSoulStones(few, 'few')).toMatchObject({ inventory: few, result: null, reason: 'quantity' });
    const max = [{ id: 'max', name: 'Legendarny Smoczy Rubin', quantity: 3, source: 'server-proto' as const, vnum: 124000 }];
    expect(combineDragonSoulStones(max, 'max')).toMatchObject({ inventory: max, result: null, reason: 'max-grade' });
  });

  it('rejects missing inventory entries and non-Dragon-Soul items safely', () => {
    const junk = [{ id: 'junk', name: 'Odłamek Smoczego Kamienia', quantity: 10, source: 'server-proto' as const, vnum: 30270 }];
    expect(combineDragonSoulStones(junk, 'missing')).toMatchObject({ inventory: junk, reason: 'missing' });
    expect(combineDragonSoulStones(junk, 'junk')).toMatchObject({ inventory: junk, reason: 'missing' });
  });
});
