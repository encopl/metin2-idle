import { describe, expect, it } from 'vitest';
import { combineDragonSoulStones, dragonSoulStoneForVnum, DRAGON_SOUL_GRADES, DRAGON_SOUL_TYPES } from './dragonSoulAlchemy';

describe('Smocza Alchemia', () => {
  it('maps all six proto stone families and five grades to their real VNUMs', () => {
    expect(DRAGON_SOUL_TYPES.map(type => type.baseVnum)).toEqual([110000, 120000, 130000, 140000, 150000, 160000]);
    expect(DRAGON_SOUL_GRADES.map(grade => grade.vnumOffset)).toEqual([0, 1000, 2000, 3000, 4000]);
    expect(dragonSoulStoneForVnum(110000)).toMatchObject({ type: 'diamond', grade: 0, name: 'Surowy Smoczy Diament', nextVnum: 111000 });
    expect(dragonSoulStoneForVnum(110099)).toMatchObject({ type: 'diamond', grade: 0, step: 0, strength: 9, variant: 9 });
    expect(dragonSoulStoneForVnum(120050)).toMatchObject({ type: 'ruby', grade: 0, step: 0, strength: 5, variant: 0 });
    expect(dragonSoulStoneForVnum(164000)).toMatchObject({ type: 'onyx', grade: 4, name: 'Legendarny Smoczy Onyks', nextVnum: null });
    expect(dragonSoulStoneForVnum(110037)).toMatchObject({ type: 'diamond', grade: 0, step: 0, strength: 3, variant: 7, nextVnum: 111037 });
    expect(dragonSoulStoneForVnum(110137)).toMatchObject({ type: 'diamond', grade: 0, step: 1, strength: 3, variant: 7, nextVnum: 111137 });
    expect(dragonSoulStoneForVnum(110499)).toMatchObject({ type: 'diamond', grade: 0, step: 4, strength: 9, variant: 9 });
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
