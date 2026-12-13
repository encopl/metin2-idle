import { describe, expect, it } from 'vitest';
import { mobDropChancePercent, rollDropGroups, rollMobDrops } from './idle';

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


describe('integracja kontrolowanego losowania zwykłego dropu', () => {
  it('przekazuje osobny generator losowy do zwykłej tabeli dropu', () => {
    const target = {
      id: 1137,
      drops: [{
        type: 'drop' as const,
        killDrop: null,
        entries: [{
          itemVnum: 30050,
          itemName: 'Matowy Lód',
          quantity: 1,
          chanceRaw: 0.2,
          extraRaw: []
        }]
      }]
    };

    const success = rollMobDrops([], target, 85, () => 1, () => 1, 1000, undefined, () => 0.00049);
    const miss = rollMobDrops([], target, 85, () => 1, () => 1, 1000, undefined, () => 0.0005);

    expect(success.dropped.map(item => item.vnum)).toEqual([30050]);
    expect(miss.dropped).toEqual([]);
  });
});

describe('deterministyczne losowanie tabel dropu', () => {
  const entry = (itemVnum: number, itemName: string, chanceRaw: number) => ({
    itemVnum, itemName, quantity: 1, chanceRaw, extraRaw: []
  });

  it('interpretuje zwykły drop według surowej skali chanceRaw / 400 i respektuje granicę rzutu', () => {
    const groups = [{ type: 'drop' as const, killDrop: null, entries: [entry(30006, 'Ząb Orka', 0.2)] }];

    expect(rollDropGroups([], groups, 1, () => 0.0004999).dropped.map(item => item.vnum)).toEqual([30006]);
    expect(rollDropGroups([], groups, 1, () => 0.0005).dropped).toEqual([]);
  });

  it('wybiera dokładnie jeden wpis z grupy kill według wag chanceRaw po udanym triggerze', () => {
    const groups = [{
      type: 'kill' as const,
      killDrop: 2,
      entries: [entry(30006, 'Ząb Orka', 1), entry(30050, 'Matowy Lód', 3)]
    }];
    const rolls = [0.1, 0.75];

    const result = rollDropGroups([], groups, 1, () => rolls.shift() ?? 0);

    expect(result.dropped).toHaveLength(1);
    expect(result.dropped[0].vnum).toBe(30050);
  });

  it('nie wykonuje grupy limit przed osiągnięciem wymaganego poziomu', () => {
    const groups = [{
      type: 'limit' as const,
      killDrop: null,
      levelLimit: 50,
      entries: [entry(30006, 'Ząb Orka', 0.55)]
    }];

    expect(rollDropGroups([], groups, 49, () => 0).dropped).toEqual([]);
    expect(rollDropGroups([], groups, 50, () => 0.0054999).dropped.map(item => item.vnum)).toEqual([30006]);
    expect(rollDropGroups([], groups, 50, () => 0.0056).dropped).toEqual([]);
  });
});


describe('walidacja losowań dropu', () => {
  const entry = { itemVnum: 30006, itemName: 'Ząb Orka', quantity: 1, chanceRaw: 1, extraRaw: [] };

  it('nie wykonuje losowania dla wpisów z zerową szansą', () => {
    let calls = 0;
    const group = { type: 'drop' as const, killDrop: null, entries: [ { ...entry, chanceRaw: 0 } ] };
    const result = rollDropGroups([], [group], 1, () => { calls++; return 0; });
    expect(result.dropped).toEqual([]);
    expect(calls).toBe(0);
  });

  it('pomija zwykły drop przy nieprawidłowym wyniku generatora', () => {
    for (const invalidRoll of [Number.NaN, Number.POSITIVE_INFINITY, -0.01, 1]) {
      const result = rollDropGroups([], [{ type: 'drop', killDrop: null, entries: [entry] }], 1, () => invalidRoll);
      expect(result.dropped).toEqual([]);
      expect(result.inventory).toEqual([]);
    }
  });

  it('nie wybiera ostatniego przedmiotu z grupy kill, gdy losowanie ważone jest nieprawidłowe', () => {
    const group = {
      type: 'kill' as const,
      killDrop: 1,
      entries: [entry, { ...entry, itemVnum: 30050, itemName: 'Matowy Lód', chanceRaw: 3 }]
    };
    const result = rollDropGroups([], [group], 1, (() => {
      const rolls = [0, Number.NaN];
      return () => rolls.shift() ?? 0;
    })());
    expect(result.dropped).toEqual([]);
    expect(result.inventory).toEqual([]);
  });

  it('pomija grupę limit przy nieprawidłowym wyniku generatora', () => {
    const group = { type: 'limit' as const, killDrop: null, levelLimit: 1, entries: [entry] };
    expect(rollDropGroups([], [group], 1, () => Number.POSITIVE_INFINITY).dropped).toEqual([]);
  });

  it('odrzuca nieprawidłowy rzut uruchamiający grupę kill', () => {
    const group = { type: 'kill' as const, killDrop: 1, entries: [entry] };
    expect(rollDropGroups([], [group], 1, () => Number.NaN).dropped).toEqual([]);
  });
});


describe('szansa bazowa dropu potwora', () => {
  const entry = (chanceRaw: number) => ({ itemVnum: 30006, itemName: 'Ząb Orka', quantity: 1, chanceRaw, extraRaw: [] });

  it('przelicza Type=drop z surowej skali /400 na procent', () => {
    expect(mobDropChancePercent({ type: 'drop', killDrop: null, entries: [entry(0.2)] }, entry(0.2))).toBeCloseTo(0.05);
    expect(mobDropChancePercent({ type: 'drop', killDrop: null, entries: [entry(800)] }, entry(800))).toBe(100);
  });

  it('przelicza Type=limit i wymaga progu poziomu', () => {
    expect(mobDropChancePercent({ type: 'limit', killDrop: null, levelLimit: 75, entries: [entry(0.07)] }, entry(0.07))).toBeCloseTo(0.07);
    expect(mobDropChancePercent({ type: 'limit', killDrop: null, entries: [entry(0.07)] }, entry(0.07))).toBeNull();
  });

  it('łączy trigger Type=kill z udziałem wagi wpisu', () => {
    const { mobDropChancePercent } = requireDropChanceHelper();
    const first = entry(1);
    const second = { ...entry(3), itemVnum: 30050, itemName: 'Matowy Lód' };
    const group = { type: 'kill' as const, killDrop: 400, entries: [first, second] };
    expect(mobDropChancePercent(group, first)).toBeCloseTo(0.0625);
    expect(mobDropChancePercent(group, second)).toBeCloseTo(0.1875);
  });

  it('odrzuca wpisy spoza grupy i nieprawidłowe wagi', () => {
    const { mobDropChancePercent } = requireDropChanceHelper();
    const zero = entry(0);
    const group = { type: 'kill' as const, killDrop: 0, entries: [zero] };
    expect(mobDropChancePercent(group, zero)).toBeNull();
    expect(mobDropChancePercent({ type: 'drop', killDrop: null, entries: [] }, entry(1))).toBeNull();
  });
});
