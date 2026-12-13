import { describe, expect, it } from 'vitest';
import { addInventoryItem, addInventoryUnitSafely } from './inventory';

describe('scalanie stosów ekwipunku', () => {
  const base = { id: 'base', name: 'Miecz', quantity: 2, source: 'server-proto' as const, vnum: 10, refineLevel: 0 };
  it('zachowuje przedmioty ANTI_STACK jako osobne sztuki', () => {
    const nonStackable = { ...base, id: 'marmur', name: 'Marmur Błogosławieństwa', vnum: 39004, quantity: 3 };
    const next = addInventoryItem([nonStackable], { ...nonStackable, id: 'reward', quantity: 2 }, { stackable: false });
    expect(next).toHaveLength(5);
    expect(next.filter(item => item.vnum === 39004).map(item => item.quantity)).toEqual([1, 1, 1, 1, 1]);
    expect(new Set(next.map(item => item.id)).size).toBe(5);
  });

  it('nadal scala przedmioty oznaczone jako stackable', () => {
    const scroll = { ...base, id: 'scroll', name: 'Zwój Błogosławieństwa', vnum: 25040, quantity: 2 };
    const next = addInventoryItem([scroll], { ...scroll, id: 'reward', quantity: 3 }, { stackable: true });
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ id: 'scroll', quantity: 5 });
  });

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

  it('preserves same-VNUM items with a different name or source', () => {
    const differentName = { ...base, id: 'different-name', name: 'Stary Miecz', source: 'server-proto' as const, quantity: 2 };
    const differentSource = { ...base, id: 'different-source', name: 'Miecz', source: 'wiki' as const, quantity: 3 };
    const matching = { ...base, id: 'matching', quantity: 5 };
    const incoming = { ...base, id: 'incoming', quantity: 4 };
    const result = addInventoryItem([differentName, differentSource, matching], incoming);
    expect(result).toHaveLength(3);
    expect(result.find(item => item.id === 'different-name')).toMatchObject({ name: 'Stary Miecz', source: 'server-proto', quantity: 2 });
    expect(result.find(item => item.id === 'different-source')).toMatchObject({ name: 'Miecz', source: 'wiki', quantity: 3 });
    expect(result.find(item => item.id === 'matching')).toMatchObject({ name: 'Miecz', source: 'server-proto', quantity: 9 });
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

  it('preserves malformed legacy stacks instead of merging new items into them', () => {
    const malformed = [
      { ...base, id: 'zero', quantity: 0 },
      { ...base, id: 'fraction', quantity: 1.5 },
      { ...base, id: 'negative', quantity: -2 },
      { ...base, id: 'unsafe', quantity: Number.MAX_SAFE_INTEGER + 1 }
    ];
    const next = addInventoryItem(malformed, { ...base, id: 'new', quantity: 3 });
    expect(next).toHaveLength(5);
    expect(next.find(item => item.id === 'new')?.quantity).toBe(3);
    expect(next.find(item => item.id === 'zero')?.quantity).toBe(0);
    expect(next.find(item => item.id === 'fraction')?.quantity).toBe(1.5);
    expect(next.find(item => item.id === 'negative')?.quantity).toBe(-2);
    expect(next.find(item => item.id === 'unsafe')?.quantity).toBe(Number.MAX_SAFE_INTEGER + 1);
  });

  it('bezpiecznie dodaje wynik ulepszania do pełnych i uszkodzonych stosów', () => {
    const full = { ...base, quantity: Number.MAX_SAFE_INTEGER };
    const malformed = { ...base, id: 'bad', quantity: 1.5 };
    const result = addInventoryUnitSafely([full, malformed], { ...base, id: '', quantity: 1 });
    expect(result).toHaveLength(3);
    expect(result[0]).toEqual(full);
    expect(result[1]).toEqual(malformed);
    expect(result[2]).toMatchObject({ name: 'Miecz', quantity: 1, vnum: 10, refineLevel: 0 });
    expect(result[2].id).not.toBe('');
  });

  it('scala prawidłowy stos tylko wtedy, gdy pozostaje bezpieczna ilość', () => {
    const result = addInventoryUnitSafely([base], { ...base, id: '', quantity: 1 });
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: 'base', quantity: 3 });
  });

  it('nie łączy wyniku ulepszania z przedmiotem o innych bonusach lub czasie wygaśnięcia', () => {
    const modified = { ...base, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 10 }] };
    const expiring = { ...base, id: 'expiring', expiresAt: 123456 };
    const result = addInventoryUnitSafely([modified, expiring], {
      ...base, id: '', quantity: 1, dragonSoulAdditionalApplies: [{ type: 'DODGE', value: 10 }]
    });
    expect(result).toHaveLength(3);
    expect(result[0].quantity).toBe(2);
    expect(result[1].quantity).toBe(2);
    expect(result[2].quantity).toBe(1);
  });

  it('does not merge upgrade rewards when the item has no VNUM', () => {
    const first = { id: 'generic-a', name: 'Zwój', quantity: 2, source: 'game-balance' as const, refineLevel: 0 };
    const second = { id: 'generic-b', name: 'Zwój', quantity: 3, source: 'game-balance' as const, refineLevel: 0 };
    const result = addInventoryUnitSafely([first], { ...second, id: '', quantity: 1 });
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual(first);
    expect(result[1]).toMatchObject({ name: 'Zwój', quantity: 1, refineLevel: 0 });
    expect(result[1].id).not.toBe('generic-b');
  });

  it('odrzuca nieprawidłowe ilości, VNUM i poziomy ulepszenia', () => {
    expect(() => addInventoryItem([], { ...base, quantity: 0 })).toThrow();
    expect(() => addInventoryItem([], { ...base, vnum: 0 })).toThrow();
    expect(() => addInventoryItem([], { ...base, refineLevel: 10 })).toThrow();
    expect(() => addInventoryUnitSafely([], { ...base, quantity: Number.NaN })).toThrow();
    expect(() => addInventoryUnitSafely([], { ...base, vnum: 0 })).toThrow();
    expect(() => addInventoryUnitSafely([], { ...base, expiresAt: Number.POSITIVE_INFINITY })).toThrow();
    expect(() => addInventoryUnitSafely([], { ...base, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: Number.NaN }] })).toThrow();
  });
});


it('preserves malformed duplicate stacks when a separate valid stack is merged', () => {
  const valid = { id: 'valid', name: 'Miecz', quantity: 2, source: 'server-proto' as const, vnum: 10, refineLevel: 0 };
  const malformed = [
    { ...valid, id: 'zero', quantity: 0 },
    { ...valid, id: 'fraction', quantity: 1.5 },
    { ...valid, id: 'negative', quantity: -2 },
    { ...valid, id: 'unsafe', quantity: Number.MAX_SAFE_INTEGER + 1 }
  ];
  const result = addInventoryItem([valid, ...malformed], { ...valid, id: 'incoming', quantity: 3 });
  expect(result).toHaveLength(5);
  expect(result[0]).toMatchObject({ id: 'valid', quantity: 5 });
  expect(result.slice(1).map(item => item.id)).toEqual(['zero', 'fraction', 'negative', 'unsafe']);
  expect(result.slice(1).map(item => item.quantity)).toEqual([0, 1.5, -2, Number.MAX_SAFE_INTEGER + 1]);
});


it('does not expand a corrupt enormous legacy stack when granting a non-stackable item', () => {
  const legacy = { id: 'legacy-huge', name: 'Unikalna broń', quantity: Number.MAX_SAFE_INTEGER, source: 'server-proto' as const, vnum: 990001 };
  const result = addInventoryItem([legacy], {
    id: '', name: 'Unikalna broń', quantity: 1, source: 'server-proto', vnum: 990001
  }, { stackable: false });
  expect(result).toHaveLength(2);
  expect(result[0]).toMatchObject({ ...legacy, refineLevel: 0 });
  expect(result[1]).toMatchObject({ vnum: 990001, quantity: 1 });
});

it('rejects unreasonable non-stackable reward quantities instead of allocating an enormous array', () => {
  expect(() => addInventoryItem([], {
    id: '', name: 'Unikalny przedmiot', quantity: 10_001, source: 'server-proto', vnum: 990002
  }, { stackable: false })).toThrow(RangeError);
});
