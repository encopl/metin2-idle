import { describe, expect, it } from 'vitest';
import { addInventoryItem } from './inventory';

describe('scalanie stosów ekwipunku', () => {
  const base = { id: 'base', name: 'Miecz', quantity: 2, source: 'server-proto' as const, vnum: 10, refineLevel: 0 };
  it('scala wyłącznie ten sam VNUM i poziom ulepszenia', () => {
    const inventory = [
      base,
      { ...base, id: 'plus-one', name: 'Miecz +1', quantity: 3, refineLevel: 1 },
      { ...base, id: 'plus-two', name: 'Miecz +2', quantity: 1, refineLevel: 2 }
    ];
    const next = addInventoryItem(inventory, { ...base, id: 'incoming', quantity: 1 });
    expect(next).toHaveLength(3);
    expect(next.find(item => item.refineLevel === 0)?.quantity).toBe(3);
    expect(next.find(item => item.refineLevel === 1)?.quantity).toBe(3);
    expect(next.find(item => item.refineLevel === 2)?.quantity).toBe(1);
  });

  it('nie scala stosów o tym samym VNUM i poziomie więcej niż raz – porządkuje duplikaty', () => {
    const inventory = [base, { ...base, id: 'duplicate', quantity: 4 }];
    const next = addInventoryItem(inventory, { ...base, id: 'incoming', quantity: 2 });
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ id: 'base', quantity: 8, refineLevel: 0 });
  });

  it('nie scala Smoczych Kamieni z różnymi dodatkowymi bonusami', () => {
    const diamond = { id: 'diamond-a', name: 'Antyczny Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 113000, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 10 }] };
    const different = { ...diamond, id: 'diamond-b', dragonSoulAdditionalApplies: [{ type: 'DODGE', value: 10 }] };
    const sameInDifferentOrder = { ...diamond, id: 'diamond-c', dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 10 }] };
    const next = addInventoryItem([diamond, different], sameInDifferentOrder);
    expect(next).toHaveLength(2);
    expect(next.find(item => item.id === 'diamond-a')?.quantity).toBe(2);
    expect(next.find(item => item.id === 'diamond-b')?.quantity).toBe(1);
  });

  it('domyślnie traktuje stare przedmioty bez refineLevel jako +0', () => {
    const legacy = { id: 'legacy', name: 'Miecz', quantity: 1, source: 'server-proto' as const, vnum: 10 };
    expect(addInventoryItem([legacy], { ...base, id: 'new', quantity: 2 })).toEqual([
      { ...legacy, quantity: 3, refineLevel: 0 }
    ]);
  });

  it('nie scala przedmiotów bez VNUM po samym podobieństwie nazwy', () => {
    const first = { id: 'a', name: 'Zwój', quantity: 1, source: 'game-balance' as const };
    const next = addInventoryItem([first], { ...first, id: 'b' });
    expect(next).toHaveLength(2);
  });

  it('odrzuca nieprawidłowe ilości, VNUM i poziomy ulepszenia', () => {
    expect(() => addInventoryItem([], { ...base, quantity: 0 })).toThrow();
    expect(() => addInventoryItem([], { ...base, vnum: 0 })).toThrow();
    expect(() => addInventoryItem([], { ...base, refineLevel: 10 })).toThrow();
  });
});
