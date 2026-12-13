import { describe, expect, it } from 'vitest';
import { rollMobDrops } from './idle';

describe('integracja zwykłego i specjalnego dropu potwora', () => {
  it('zachowuje oba dropy w ekwipunku i podsumowaniu łupu', () => {
    const result = rollMobDrops([], {
      id: 1001,
      drops: [{
        type: 'drop',
        killDrop: null,
        entries: [{
          itemVnum: 30006,
          itemName: 'Ząb Orka',
          quantity: 1,
          chanceRaw: 40000,
          extraRaw: []
        }]
      }]
    }, 60, () => 0, () => 1);

    expect(result.inventory.map(item => item.vnum)).toEqual([30006, 30015]);
    expect(result.dropped.map(item => item.vnum)).toEqual([30006, 30015]);
  });

  it('nadal przyznaje zwykły drop potworom spoza Wieży Demonów', () => {
    const result = rollMobDrops([], {
      id: 1137,
      drops: [{
        type: 'drop',
        killDrop: null,
        entries: [{
          itemVnum: 30050,
          itemName: 'Matowy Lód',
          quantity: 1,
          chanceRaw: 40000,
          extraRaw: []
        }]
      }]
    }, 85, () => 0, () => 1);

    expect(result.inventory.map(item => item.vnum)).toEqual([30050]);
    expect(result.dropped.map(item => item.vnum)).toEqual([30050]);
  });
});
