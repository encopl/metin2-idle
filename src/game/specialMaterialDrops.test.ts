import { describe, expect, it } from 'vitest';
import { DEMON_MEMORIAL_DROP_CHANCE, DEMON_MEMORIAL_VNUM, isDemonTowerMob, rollDemonMemorialDrop } from './specialMaterialDrops';

describe('drop Pamiątki Po Demonie', () => {
  it('rozpoznaje potwory demonów z prototypu', () => {
    expect(isDemonTowerMob(1001)).toBe(true);
    expect(isDemonTowerMob(1037)).toBe(true);
    expect(isDemonTowerMob(1091)).toBe(true);
    expect(isDemonTowerMob(1137)).toBe(false);
  });

  it('przyznaje Pamiątkę Po Demonie po udanym rzucie', () => {
    const result = rollDemonMemorialDrop([], 1001, () => DEMON_MEMORIAL_DROP_CHANCE - 0.001);
    expect(result.dropped).toHaveLength(1);
    expect(result.dropped[0]).toMatchObject({ vnum: DEMON_MEMORIAL_VNUM, quantity: 1, name: 'Pamiątka Po Demonie' });
  });

  it('nie przyznaje przedmiotu po nieudanym rzucie ani z niepowiązanego potwora', () => {
    expect(rollDemonMemorialDrop([], 1001, () => DEMON_MEMORIAL_DROP_CHANCE).dropped).toHaveLength(0);
    expect(rollDemonMemorialDrop([], 1137, () => 0).dropped).toHaveLength(0);
  });

  it('nie zużywa losowania dla potworów spoza Wieży Demonów', () => {
    const random = () => { throw new Error('Nie powinno być losowania'); };
    expect(rollDemonMemorialDrop([], 1137, random).dropped).toHaveLength(0);
  });

  it('does not overflow or merge memorial drops into malformed legacy stacks', () => {
    const inventory = [
      { id: 'full', name: 'Pamiątka Po Demonie', quantity: Number.MAX_SAFE_INTEGER, source: 'server-proto' as const, vnum: DEMON_MEMORIAL_VNUM },
      { id: 'fraction', name: 'Pamiątka Po Demonie', quantity: 1.5, source: 'server-proto' as const, vnum: DEMON_MEMORIAL_VNUM }
    ];
    const result = rollDemonMemorialDrop(inventory, 1001, () => 0);
    expect(result.inventory).toHaveLength(3);
    expect(result.inventory.find(item => item.id === 'full')?.quantity).toBe(Number.MAX_SAFE_INTEGER);
    expect(result.inventory.find(item => item.id === 'fraction')?.quantity).toBe(1.5);
    expect(result.inventory.find(item => item.id !== 'full' && item.id !== 'fraction')?.quantity).toBe(1);
  });

  it('łączy drop ze stosem +0 i nie narusza ulepszonych stosów', () => {
    const inventory = [
      { id: 'base', name: 'Pamiątka Po Demonie', quantity: 2, source: 'server-proto' as const, vnum: DEMON_MEMORIAL_VNUM, refineLevel: 0 },
      { id: 'upgraded', name: 'Pamiątka Po Demonie +1', quantity: 3, source: 'server-proto' as const, vnum: DEMON_MEMORIAL_VNUM, refineLevel: 1 }
    ];
    const result = rollDemonMemorialDrop(inventory, 1001, () => 0);
    expect(result.inventory.find(item => item.id === 'base')?.quantity).toBe(3);
    expect(result.inventory.find(item => item.id === 'upgraded')?.quantity).toBe(3);
  });
});


it('nie łączy Pamiątki z przedmiotami czasowymi ani indywidualnie zmodyfikowanymi', () => {
  const protectedStacks = [
    { id: 'timed', name: 'Pamiątka Po Demonie', quantity: 2, source: 'server-proto' as const, vnum: DEMON_MEMORIAL_VNUM, expiresAt: 50_000 },
    { id: 'modified', name: 'Pamiątka Po Demonie', quantity: 3, source: 'server-proto' as const, vnum: DEMON_MEMORIAL_VNUM, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 5 }] }
  ];
  const result = rollDemonMemorialDrop(protectedStacks, 1001, () => 0);
  expect(result.inventory.find(item => item.id === 'timed')?.quantity).toBe(2);
  expect(result.inventory.find(item => item.id === 'modified')?.quantity).toBe(3);
  expect(result.inventory).toHaveLength(3);
});
