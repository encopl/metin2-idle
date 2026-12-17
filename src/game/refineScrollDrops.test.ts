import { describe, expect, it } from 'vitest';
import { eligibleRefineScrollDrops, isMetinStoneName, REFINE_SCROLL_DROP_CHANCE, rollRefineScrollDrop } from './refineScrollDrops';

describe('drop zwojów ulepszania', () => {
  it('blokuje specjalne dropy z mobów przed osiągnięciem 50 poziomu postaci', () => {
    expect(eligibleRefineScrollDrops({ source: 'mob', characterLevel: 49, sourceLevel: 90 })).toEqual([]);
  });

  it('odblokowuje losową pulę mobów po osiągnięciu poziomu 50', () => {
    expect(eligibleRefineScrollDrops({ source: 'mob', characterLevel: 50, sourceLevel: 20 })).toEqual(
      expect.arrayContaining(['chukbok', 'yongsin', 'musin', 'yagong', 'blue-dragon'])
    );
  });

  it('daje Zwój Błogosławieństwa z Metinów od poziomu 50', () => {
    expect(eligibleRefineScrollDrops({ source: 'metin', characterLevel: 1, sourceLevel: 49 })).not.toContain('chukbok');
    expect(eligibleRefineScrollDrops({ source: 'metin', characterLevel: 1, sourceLevel: 50 })).toContain('chukbok');
  });

  it('daje Zwój Błogosławieństwa z bossów od poziomu 50 oraz Memo z każdego bossa', () => {
    expect(eligibleRefineScrollDrops({ source: 'boss', characterLevel: 1, sourceLevel: 49 })).toEqual(expect.arrayContaining(['memo', 'yongsin', 'musin', 'yagong', 'blue-dragon']));
    expect(eligibleRefineScrollDrops({ source: 'boss', characterLevel: 1, sourceLevel: 49 })).not.toContain('chukbok');
    expect(eligibleRefineScrollDrops({ source: 'boss', characterLevel: 1, sourceLevel: 50 })).toContain('chukbok');
    expect(eligibleRefineScrollDrops({ source: 'boss', characterLevel: 1, sourceLevel: 1 })).toContain('memo');
  });

  it('wymaga poziomu postaci i Metina/bossa 75 dla Magicznego Żelaza', () => {
    expect(eligibleRefineScrollDrops({ source: 'metin', characterLevel: 74, sourceLevel: 90 })).not.toContain('hyuniron-china');
    expect(eligibleRefineScrollDrops({ source: 'metin', characterLevel: 75, sourceLevel: 74 })).not.toContain('hyuniron-china');
    expect(eligibleRefineScrollDrops({ source: 'metin', characterLevel: 75, sourceLevel: 75 })).toContain('hyuniron-china');
    expect(eligibleRefineScrollDrops({ source: 'boss', characterLevel: 75, sourceLevel: 75 })).toContain('hyuniron-china');
  });

  it('losuje jeden przedmiot z puli i scala go w ekwipunku', () => {
    const context = { source: 'boss' as const, characterLevel: 75, sourceLevel: 80 };
    const first = rollRefineScrollDrop([], context, 0, 0);
    expect(first.dropped).toHaveLength(1);
    expect(first.inventory[0].quantity).toBe(1);
    const second = rollRefineScrollDrop(first.inventory, context, 0, 0);
    expect(second.inventory).toHaveLength(1);
    expect(second.inventory[0].quantity).toBe(2);
  });

  it('nie scala zwojów oznaczonych ANTI_STACK, nawet przy identycznym VNUM', () => {
    const context = { source: 'mob' as const, characterLevel: 50, sourceLevel: 50 };
    const first = rollRefineScrollDrop([], context, 0, 0.21);
    expect(first.dropped[0]).toMatchObject({ vnum: 39022, quantity: 1 });
    const second = rollRefineScrollDrop(first.inventory, context, 0, 0.21);
    expect(second.inventory).toHaveLength(2);
    expect(second.inventory.map(item => item.quantity)).toEqual([1, 1]);
  });

  it('zachowuje osobne egzemplarze Magicznego Kamienia i Notatek Kowala', () => {
    const context = { source: 'boss' as const, characterLevel: 75, sourceLevel: 80 };
    const iron = rollRefineScrollDrop([], context, 0, 0.15);
    const ironAgain = rollRefineScrollDrop(iron.inventory, context, 0, 0.15);
    expect(ironAgain.inventory).toHaveLength(2);
    expect(ironAgain.inventory.every(item => item.vnum === 25041 && item.quantity === 1)).toBe(true);
    const memo = rollRefineScrollDrop([], { source: 'boss', characterLevel: 1, sourceLevel: 1 }, 0, 0);
    const memoAgain = rollRefineScrollDrop(memo.inventory, { source: 'boss', characterLevel: 1, sourceLevel: 1 }, 0, 0);
    expect(memoAgain.inventory).toHaveLength(2);
    expect(memoAgain.inventory.every(item => item.vnum === 70027 && item.quantity === 1)).toBe(true);
  });

  it('łączy istniejący stos po VNUM nawet przy innym wewnętrznym ID', () => {
    const oldStack = [{ id: 'legacy-scroll-stack', name: 'Zwój Błogosławieństwa', quantity: 3, source: 'server-proto' as const, vnum: 25040 }];
    const result = rollRefineScrollDrop(oldStack, { source: 'metin', characterLevel: 50, sourceLevel: 50 }, 0, 0);
    expect(result.inventory).toHaveLength(1);
    expect(result.inventory[0]).toMatchObject({ id: 'legacy-scroll-stack', vnum: 25040, quantity: 4 });
  });
  it('stosuje jawny 5-procentowy autorski rate i nie dropi przy wyniku granicznym', () => {
    expect(REFINE_SCROLL_DROP_CHANCE).toBe(5);
    expect(rollRefineScrollDrop([], { source: 'mob', characterLevel: 50, sourceLevel: 50 }, 5, 0).dropped).toHaveLength(0);
    expect(rollRefineScrollDrop([], { source: 'mob', characterLevel: 50, sourceLevel: 50 }, 4.99, 0).dropped).toHaveLength(1);
  });

  it('przyznaje potwierdzone VNUM-y item_proto zamiast wewnętrznych identyfikatorów', () => {
    const blessing = rollRefineScrollDrop([], { source: 'metin', characterLevel: 50, sourceLevel: 50 }, 0, 0);
    expect(blessing.dropped[0]).toMatchObject({ vnum: 25040, source: 'server-proto', name: 'Zwój Błogosławieństwa' });
    const iron = rollRefineScrollDrop([], { source: 'boss', characterLevel: 75, sourceLevel: 75 }, 0, 0.15);
    expect(iron.dropped[0]).toMatchObject({ vnum: 25041, name: 'Magiczny Kamień' });
    const memo4 = rollRefineScrollDrop([], { source: 'boss', characterLevel: 1, sourceLevel: 1 }, 0, 0);
    expect(memo4.dropped[0]).toMatchObject({ vnum: 70027, name: 'Notatka Kowala' });
    const memo5 = rollRefineScrollDrop([], { source: 'boss', characterLevel: 1, sourceLevel: 1 }, 0, 0.1);
    expect(memo5.dropped[0]).toMatchObject({ vnum: 70028, name: 'Notatka Mędrca' });
  });
  it('nie daje Magicznego Żelaza z mobów', () => {
    expect(eligibleRefineScrollDrops({ source: 'mob', characterLevel: 99, sourceLevel: 99 })).not.toContain('hyuniron-china');
  });
});


describe('integralność stosów dropionych zwojów', () => {
  const context = { source: 'metin' as const, characterLevel: 50, sourceLevel: 50 };

  it('nie przepełnia pełnego stosu zwoju i tworzy osobny stos', () => {
    const full = [{ id: 'full-scroll', name: 'Zwój Błogosławieństwa', quantity: Number.MAX_SAFE_INTEGER, source: 'server-proto' as const, vnum: 25040 }];
    const result = rollRefineScrollDrop(full, context, 0, 0);
    expect(result.inventory.find(item => item.id === 'full-scroll')?.quantity).toBe(Number.MAX_SAFE_INTEGER);
    expect(result.inventory.filter(item => item.vnum === 25040)).toHaveLength(2);
    expect(result.inventory.find(item => item.id !== 'full-scroll' && item.vnum === 25040)?.quantity).toBe(1);
  });

  it('nie łączy dropu z przedmiotem czasowym, zmodyfikowanym ani ulepszonym', () => {
    const protectedStacks = [
      { id: 'timed', name: 'Zwój Błogosławieństwa', quantity: 2, source: 'server-proto' as const, vnum: 25040, expiresAt: 50_000 },
      { id: 'modified', name: 'Zwój Błogosławieństwa', quantity: 3, source: 'server-proto' as const, vnum: 25040, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 5 }] },
      { id: 'refined', name: 'Zwój Błogosławieństwa', quantity: 4, source: 'server-proto' as const, vnum: 25040, refineLevel: 1 }
    ];
    const result = rollRefineScrollDrop(protectedStacks, context, 0, 0);
    expect(result.inventory.find(item => item.id === 'timed')?.quantity).toBe(2);
    expect(result.inventory.find(item => item.id === 'modified')?.quantity).toBe(3);
    expect(result.inventory.find(item => item.id === 'refined')?.quantity).toBe(4);
    expect(result.inventory.filter(item => item.vnum === 25040)).toHaveLength(4);
  });
});

describe('rozpoznawanie kamieni Metin po nazwie', () => {
  it('rozpoznaje nazwy kamieni Metin z mob_proto', () => {
    expect(isMetinStoneName('Metin Walki')).toBe(true);
    expect(isMetinStoneName('  metin Cierpienia ')).toBe(true);
    expect(isMetinStoneName('Metin')).toBe(true);
  });

  it('nie myli zwykłych potworów, kamieni strażniczych i pustych nazw z Metinami', () => {
    expect(isMetinStoneName('Wielkanocny Metin')).toBe(false);
    expect(isMetinStoneName('Kamień Shinsoo')).toBe(false);
    expect(isMetinStoneName('Metinowy Golem')).toBe(false);
    expect(isMetinStoneName('Metinę')).toBe(false);
    expect(isMetinStoneName('')).toBe(false);
    expect(isMetinStoneName(null)).toBe(false);
    expect(isMetinStoneName(undefined)).toBe(false);
  });
});
