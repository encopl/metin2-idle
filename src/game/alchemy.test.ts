import { describe, expect, it } from 'vitest';
import {
  activeDragonSoulBonuses, autoConvertDragonSoulFragments,
  DRAGON_SOUL_FRAGMENT_VNUM, emptyAlchemySave, equipDragonSoul, exchangeDragonSoulFragments, openBossCor, BOSS_COR_DRACONIS_NAME,
  openRawCor, RAW_COR_DRACONIS_VNUM, unequipDragonSoul, dragonSoulBonusValue
} from './alchemy';
import type { InventoryEntry } from '../database/db';

const fragments = (quantity: number): InventoryEntry[] => [{
  id: 'fragments', name: 'Odłamek Smocz. Kamienia', quantity, source: 'server-proto', vnum: DRAGON_SOUL_FRAGMENT_VNUM
}];

describe('Dragon Soul alchemy', () => {
  it('exchanges 10 real proto fragments for one raw Cor at any level', () => {
    const now = new Date('2026-12-13T12:00:00Z').getTime();
    const result = exchangeDragonSoulFragments({ level: 1, inventory: fragments(10), alchemy: emptyAlchemySave(now), now });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.alchemy.dailyFragmentsExchanged).toBe(0);
    expect(result.inventory).toContainEqual(expect.objectContaining({ vnum: RAW_COR_DRACONIS_VNUM, quantity: 1 }));
    expect(result.inventory.some(item => item.vnum === DRAGON_SOUL_FRAGMENT_VNUM)).toBe(false);
  });

  it('manual exchange converts one ten-fragment bundle and leaves the remaining fragments', () => {
    const now = new Date('2026-12-13T12:00:00Z').getTime();
    const result = exchangeDragonSoulFragments({ level: 30, inventory: fragments(60), alchemy: emptyAlchemySave(now), now });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.corCreated).toBe(1);
    expect(result.inventory.filter(item => item.vnum === RAW_COR_DRACONIS_VNUM)).toHaveLength(1);
    expect(result.inventory.find(item => item.vnum === DRAGON_SOUL_FRAGMENT_VNUM)?.quantity).toBe(50);
  });

  it('automatically converts legacy expired fragments across multiple stacks despite a high daily counter', () => {
    const now = 40_000;
    const inventory: InventoryEntry[] = [
      { id: 'legacy-fragments-a', name: 'Odłamek Smocz. Kamienia', quantity: 4, source: 'server-proto', vnum: DRAGON_SOUL_FRAGMENT_VNUM, expiresAt: now - 1 },
      { id: 'legacy-fragments-b', name: 'Odłamek Smocz. Kamienia', quantity: 7, source: 'server-proto', vnum: DRAGON_SOUL_FRAGMENT_VNUM }
    ];
    const legacySave = { ...emptyAlchemySave(now), dailyFragmentsExchanged: Number.MAX_SAFE_INTEGER };
    const converted = autoConvertDragonSoulFragments(inventory, legacySave, 1, now);
    expect(converted.corCreated).toBe(1);
    expect(converted.inventory.some(item => item.vnum === DRAGON_SOUL_FRAGMENT_VNUM)).toBe(true);
    expect(converted.inventory.find(item => item.vnum === DRAGON_SOUL_FRAGMENT_VNUM)?.quantity).toBe(1);
    expect(converted.inventory.find(item => item.vnum === RAW_COR_DRACONIS_VNUM)?.quantity).toBe(1);
    expect(converted.alchemy.dailyFragmentsExchanged).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('preserves unrelated expired inventory items during automatic fragment conversion', () => {
    const now = 20_000;
    const expiredPotion: InventoryEntry = {
      id: 'expired-potion', name: 'Stara mikstura', quantity: 2,
      source: 'server-proto', vnum: 27001, expiresAt: now - 1
    };
    const converted = autoConvertDragonSoulFragments([...fragments(10), expiredPotion], emptyAlchemySave(now), 1, now);
    expect(converted.corCreated).toBe(1);
    expect(converted.inventory).toContainEqual(expiredPotion);
    expect(converted.inventory.find(item => item.vnum === RAW_COR_DRACONIS_VNUM)?.quantity).toBe(1);
  });

  it('preserves unrelated expired items during manual fragment exchange and Cor opening', () => {
    const now = 30_000;
    const expiredPotion: InventoryEntry = {
      id: 'expired-potion', name: 'Stara mikstura', quantity: 1,
      source: 'server-proto', vnum: 27001, expiresAt: now - 1
    };
    const exchanged = exchangeDragonSoulFragments({ level: 1, inventory: [...fragments(10), expiredPotion], now });
    expect(exchanged.ok).toBe(true);
    if (!exchanged.ok) return;
    expect(exchanged.inventory).toContainEqual(expiredPotion);
    const opened = openRawCor({ inventory: [...exchanged.inventory, expiredPotion], now, random: () => 0 });
    expect(opened.ok).toBe(true);
    expect(opened.inventory).toContainEqual(expiredPotion);
  });

  it('automatically converts all complete bundles regardless of legacy daily counters', () => {
    const now = 12_000;
    const inventory = fragments(120);
    const legacySave = { ...emptyAlchemySave(now), dailyFragmentsExchanged: 50 };
    const converted = autoConvertDragonSoulFragments(inventory, legacySave, 30, now);
    expect(converted.corCreated).toBe(12);
    expect(converted.inventory.filter(item => item.vnum === RAW_COR_DRACONIS_VNUM)).toHaveLength(1);
    expect(converted.inventory.find(item => item.vnum === RAW_COR_DRACONIS_VNUM)?.quantity).toBe(12);
    expect(converted.inventory.some(item => item.vnum === DRAGON_SOUL_FRAGMENT_VNUM)).toBe(false);
    expect(converted.alchemy.dailyFragmentsExchanged).toBe(50);
  });

  it('does not mutate the source inventory when merging converted Cor into an existing stack', () => {
    const now = 11_000;
    const source = [
      ...fragments(10),
      { id: 'existing-cor', name: 'Cor Draconis (surowe)', quantity: 3, source: 'server-proto' as const, vnum: RAW_COR_DRACONIS_VNUM }
    ];
    const result = autoConvertDragonSoulFragments(source, emptyAlchemySave(now), 1, now);
    expect(result.inventory.find(item => item.id === 'existing-cor')?.quantity).toBe(4);
    expect(source.find(item => item.id === 'existing-cor')?.quantity).toBe(3);
    expect(source.find(item => item.id === 'fragments')?.quantity).toBe(10);
  });

  it('merges converted Cor into a safe stack and avoids overflow', () => {
    const now = 10_000;
    const existing = { id: 'existing-cor', name: 'Cor Draconis (surowe)', quantity: 3, source: 'server-proto' as const, vnum: RAW_COR_DRACONIS_VNUM };
    const merged = autoConvertDragonSoulFragments([...fragments(20), existing], emptyAlchemySave(now), 1, now);
    expect(merged.inventory.filter(item => item.vnum === RAW_COR_DRACONIS_VNUM)).toHaveLength(1);
    expect(merged.inventory.find(item => item.vnum === RAW_COR_DRACONIS_VNUM)?.quantity).toBe(5);

    const full = { ...existing, id: 'full-cor', quantity: Number.MAX_SAFE_INTEGER };
    const overflow = autoConvertDragonSoulFragments([...fragments(10), full], emptyAlchemySave(now), 1, now);
    expect(overflow.inventory.filter(item => item.vnum === RAW_COR_DRACONIS_VNUM)).toHaveLength(2);
    expect(overflow.inventory.find(item => item.id === 'full-cor')?.quantity).toBe(Number.MAX_SAFE_INTEGER);
    expect(overflow.inventory.find(item => item.id !== 'full-cor' && item.vnum === RAW_COR_DRACONIS_VNUM)?.quantity).toBe(1);
  });

  it('does not merge generated Cor into a modified legacy Cor stack', () => {
    const now = 15_000;
    const modifiedCor: InventoryEntry = {
      id: 'modified-cor', name: 'Cor Draconis (surowe)', quantity: 2,
      source: 'server-proto', vnum: RAW_COR_DRACONIS_VNUM,
      dragonSoulAdditionalApplies: [{ type: 'MAGIC_ATT_GRADE', value: 15 }]
    };
    const result = autoConvertDragonSoulFragments([...fragments(10), modifiedCor], emptyAlchemySave(now), 1, now);
    expect(result.corCreated).toBe(1);
    expect(result.inventory.find(item => item.id === 'modified-cor')?.quantity).toBe(2);
    expect(result.inventory.filter(item => item.vnum === RAW_COR_DRACONIS_VNUM)).toHaveLength(2);
    expect(result.inventory.find(item => item.id !== 'modified-cor' && item.vnum === RAW_COR_DRACONIS_VNUM)?.quantity).toBe(1);
  });

  it('converts enormous fragment stacks without creating one inventory entry per Cor', () => {
    const now = 10_000;
    const converted = autoConvertDragonSoulFragments(fragments(Number.MAX_SAFE_INTEGER), emptyAlchemySave(now), 1, now);
    expect(converted.corCreated).toBe(Math.floor(Number.MAX_SAFE_INTEGER / 10));
    expect(converted.inventory.filter(item => item.vnum === RAW_COR_DRACONIS_VNUM)).toHaveLength(1);
    expect(converted.inventory.find(item => item.vnum === RAW_COR_DRACONIS_VNUM)?.quantity).toBe(converted.corCreated);
    expect(converted.inventory.find(item => item.vnum === DRAGON_SOUL_FRAGMENT_VNUM)?.quantity).toBe(1);
  });

  it('keeps fragments permanently even when an old save contains an expired timestamp', () => {
    const now = 10_000;
    const expired: InventoryEntry[] = [{ id: 'expired', name: 'Odłamek', quantity: 10, source: 'server-proto', vnum: DRAGON_SOUL_FRAGMENT_VNUM, expiresAt: now - 1 }];
    const converted = autoConvertDragonSoulFragments(expired, emptyAlchemySave(now), 30, now);
    expect(converted.corCreated).toBe(1);
    expect(converted.inventory.some(item => item.vnum === DRAGON_SOUL_FRAGMENT_VNUM)).toBe(false);
    expect(converted.inventory).toContainEqual(expect.objectContaining({ vnum: RAW_COR_DRACONIS_VNUM, quantity: 1 }));
  });

  it('automatically converts every complete bundle even below level 30', () => {
    const now = 12_000;
    const inventory = fragments(20);
    const converted = autoConvertDragonSoulFragments(inventory, emptyAlchemySave(now), 1, now);
    expect(converted.corCreated).toBe(2);
    expect(converted.inventory.filter(item => item.vnum === RAW_COR_DRACONIS_VNUM)).toHaveLength(1);
    expect(converted.inventory.find(item => item.vnum === RAW_COR_DRACONIS_VNUM)?.quantity).toBe(2);
    expect(converted.inventory.some(item => item.vnum === DRAGON_SOUL_FRAGMENT_VNUM)).toBe(false);
  });

  it('opens boss Cor into a legendary-or-better-class stone and consumes one Cor', async () => {
    const inventory: InventoryEntry[] = [{ id: 'boss-cor', name: BOSS_COR_DRACONIS_NAME, quantity: 2, source: 'game-balance' }];
    const rolls = [0.995, 0.2, 0.5];
    const result = openBossCor(inventory, () => rolls.shift() ?? 0);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.stone.grade).toBe(4);
    expect(result.stone.vnum).toBe(124005);
    expect(result.inventory.find(item => item.vnum === 124005)?.dragonSoulAdditionalApplies).toEqual((await import('./dragonSoulApplies')).DRAGON_SOUL_ADDITIONAL_APPLIES.ruby);
    expect(result.inventory.find(item => item.name === BOSS_COR_DRACONIS_NAME)?.quantity).toBe(1);
    expect(result.inventory).toContainEqual(expect.objectContaining({ vnum: 124005, quantity: 1 }));
  });

  it('does not mutate the source inventory when opening one boss Cor from a stack', () => {
    const inventory: InventoryEntry[] = [
      { id: 'boss-cor', name: BOSS_COR_DRACONIS_NAME, quantity: 3, source: 'game-balance' },
      { id: 'unrelated', name: 'Mikstura', quantity: 4, source: 'server-proto', vnum: 27001 }
    ];
    const snapshot = structuredClone(inventory);
    const rolls = [0.2, 0.1, 0.1, 0, 0];
    const result = openBossCor(inventory, () => rolls.shift() ?? 0);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(inventory).toEqual(snapshot);
    expect(result.inventory.find(item => item.id === 'boss-cor')?.quantity).toBe(2);
    expect(result.inventory.find(item => item.id === 'unrelated')).toEqual(snapshot[1]);
    expect(result.inventory).toHaveLength(3);
  });

  it('does not open a boss Cor when none is owned', () => {
    expect(openBossCor([]).ok).toBe(false);
  });

  it('requires ten fragments for manual exchange but never requires a minimum level', () => {
    const now = 1000;
    const lowLevel = exchangeDragonSoulFragments({ level: 1, inventory: fragments(10), now });
    expect(lowLevel.ok).toBe(true);
    const missing = exchangeDragonSoulFragments({ level: 1, inventory: fragments(9), now });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.reason).toBe('missing-fragments');
  });

  it('opens Cor into a real raw Dragon Stone VNUM range', () => {
    const now = 2000;
    const inventory: InventoryEntry[] = [{ id: 'cor', name: 'Cor Draconis (surowe)', quantity: 1, source: 'server-proto', vnum: RAW_COR_DRACONIS_VNUM }];
    const rolls = [0.2, 0.5];
    const result = openRawCor({ inventory, now, random: () => rolls.shift() ?? 0 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.stone.type).toBe('ruby');
    expect(result.stone.vnum).toBe(120005);
    expect(result.inventory).toContainEqual(expect.objectContaining({ vnum: 120005, name: 'Surowy Smoczy Rubin' }));
    expect(result.inventory.some(item => item.vnum === RAW_COR_DRACONIS_VNUM)).toBe(false);
  });

  it('uses the source AdditionalApplys pools and grade slot limits', async () => {
    const { DRAGON_SOUL_ADDITIONAL_APPLIES, DRAGON_SOUL_ADDITIONAL_APPLY_MAX, rollDragonSoulAdditionalApplies } = await import('./alchemy');
    expect(DRAGON_SOUL_ADDITIONAL_APPLY_MAX).toEqual([1, 2, 3, 4, 5]);
    expect(DRAGON_SOUL_ADDITIONAL_APPLIES.diamond).toEqual([
      { type: 'MAGIC_ATT_GRADE', value: 15 }, { type: 'MAGIC_DEF_GRADE', value: 15 },
      { type: 'SKILL_DAMAGE_BONUS', value: 15 }, { type: 'SKILL_DEFEND_BONUS', value: 15 }
    ]);
    expect(rollDragonSoulAdditionalApplies('ruby', 0, () => 0.99)).toHaveLength(1);
    const oneRolls = [0, 0];
    const one = rollDragonSoulAdditionalApplies('ruby', 1, () => oneRolls.shift() ?? 0);
    expect(one).toHaveLength(1);
    expect(one[0]).toEqual({ type: 'ATT_BONUS', value: 300 });
    const manyRolls = [0.99, 0, 0, 0];
    const two = rollDragonSoulAdditionalApplies('onyx', 4, () => manyRolls.shift() ?? 0);
    expect(two).toEqual(DRAGON_SOUL_ADDITIONAL_APPLIES.onyx);
    for (const type of ['diamond', 'ruby', 'jade', 'sapphire', 'garnet', 'onyx'] as const) {
      expect(rollDragonSoulAdditionalApplies(type, 4, () => 0)).toEqual(DRAGON_SOUL_ADDITIONAL_APPLIES[type]);
    }
  });

  it('gives every legendary stone the complete canonical bonus set for its type', async () => {
    const { DRAGON_SOUL_ADDITIONAL_APPLIES, dragonSoulAdditionalAppliesForStone } = await import('./alchemy');
    for (const type of ['diamond', 'ruby', 'jade', 'sapphire', 'garnet', 'onyx'] as const) {
      expect(dragonSoulAdditionalAppliesForStone(type, 4, [{ type: 'BLOCK', value: 1 }])).toEqual(DRAGON_SOUL_ADDITIONAL_APPLIES[type]);
    }
  });

  it('activates the complete bonus set on legacy legendary stones with partial saved attributes', async () => {
    const { DRAGON_SOUL_ADDITIONAL_APPLIES } = await import('./dragonSoulApplies');
    const now = 5000;
    const inventory: InventoryEntry[] = [{ id: 'legacy-legendary-diamond', name: 'Legendarny Smoczy Diament', quantity: 1, source: 'server-proto', vnum: 114000, dragonSoulAdditionalApplies: [{ type: 'MAGIC_ATT_GRADE', value: 15 }] }];
    const equipped = equipDragonSoul(emptyAlchemySave(now), inventory, 'legacy-legendary-diamond')!;
    const bonuses = activeDragonSoulBonuses(equipped, inventory, now);
    expect(bonuses.additionalApplies).toEqual(Object.fromEntries(DRAGON_SOUL_ADDITIONAL_APPLIES.diamond.map(apply => [apply.type, apply.value])));
  });

  it('scales primary bonuses with Dragon Stone grade', () => {
    expect(dragonSoulBonusValue(10, 0)).toBe(10);
    expect(dragonSoulBonusValue(10, 1)).toBe(12);
    expect(dragonSoulBonusValue(10, 4)).toBe(18);
    // Decyzja R1 (20.12.2026): szlif +5% i „+” +4% za stopień, mnożone przez wartość z klasy.
    expect(dragonSoulBonusValue(10, 4, 4, 6)).toBe(26);
    expect(dragonSoulBonusValue(1500, 2, 2, 0)).toBe(2310);
    expect(dragonSoulBonusValue(10, 0, 0, 3)).toBe(11);
    expect(dragonSoulBonusValue(10, 0, 99, 99)).toBe(14);
    const now = 4000;
    const inventory: InventoryEntry[] = [{ id: 'antique-diamond', name: 'Antyczny Smoczy Diament', quantity: 1, source: 'server-proto', vnum: 113050 }];
    const equipped = equipDragonSoul(emptyAlchemySave(now), inventory, 'antique-diamond')!;
    const active = equipped;
    expect(activeDragonSoulBonuses(active, inventory, now).int).toBe(19); // R1: siła +5 → 16 × 1,20
    expect(activeDragonSoulBonuses(active, inventory, now).resistances.ice).toBe(16);
  });

  it('does not grant the second basic resistance before ancient class', () => {
    const now = 4500;
    const inventory: InventoryEntry[] = [{ id: 'raw-diamond', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto', vnum: 110000 }];
    const equipped = equipDragonSoul(emptyAlchemySave(now), inventory, 'raw-diamond')!;
    const active = equipped;
    expect(activeDragonSoulBonuses(active, inventory, now).resistances.ice).toBe(0);
  });

  it('applies the elemental resistance paired with each Dragon Soul type', () => {
    const now = 5000;
    const inventory: InventoryEntry[] = [
      { id: 'diamond', name: 'Diament', quantity: 1, source: 'server-proto', vnum: 113000 },
      { id: 'ruby', name: 'Rubin', quantity: 1, source: 'server-proto', vnum: 123000 },
      { id: 'jade', name: 'Jadeit', quantity: 1, source: 'server-proto', vnum: 133000 },
      { id: 'sapphire', name: 'Szafir', quantity: 1, source: 'server-proto', vnum: 143000 },
      { id: 'garnet', name: 'Granat', quantity: 1, source: 'server-proto', vnum: 153000 },
      { id: 'onyx', name: 'Onyks', quantity: 1, source: 'server-proto', vnum: 163000 }
    ];
    const equipped = inventory.reduce((save, item) => equipDragonSoul(save, inventory, item.id)!, emptyAlchemySave(now));
    const active = equipped;
    expect(activeDragonSoulBonuses(active, inventory, now).resistances).toEqual({ ice: 16, fire: 16, wind: 16, earth: 16, lightning: 16, dark: 16 });
  });

  it('keeps equipped Dragon Soul stones active even if legacy expiry timestamps are in the past', () => {
    const now = 9000;
    const expiredStone: InventoryEntry[] = [{ id: 'expired-diamond', name: 'Diament', quantity: 1, source: 'server-proto', vnum: 110000, expiresAt: now - 1 }];
    const equipped = equipDragonSoul(emptyAlchemySave(now), expiredStone, 'expired-diamond')!;
    expect(activeDragonSoulBonuses(equipped, expiredStone, now).int).toBe(10);
  });

  it('applies equipped primary bonuses permanently without wheel activation', () => {
    const now = 3000;
    const cor: InventoryEntry[] = [{ id: 'cor', name: 'Cor Draconis (surowe)', quantity: 1, source: 'server-proto', vnum: RAW_COR_DRACONIS_VNUM }];
    const opened = openRawCor({ inventory: cor, now, random: () => 0 });
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    const stone = opened.inventory.find(item => item.vnum === 110000)!;
    const equipped = equipDragonSoul(opened.alchemy, opened.inventory, stone.id)!;
    expect(activeDragonSoulBonuses(equipped, opened.inventory, now).int).toBe(10);
    expect(activeDragonSoulBonuses(equipped, opened.inventory, now + 365 * 24 * 60 * 60 * 1000).int).toBe(10);
    expect(unequipDragonSoul(equipped, 'diamond').equippedStoneIds.diamond).toBeUndefined();
  });

  it('ignores malformed fragment quantities without deleting unrelated inventory entries', () => {
    const now = 15_000;
    const inventory: InventoryEntry[] = [
      { id: 'bad-fraction', name: 'Odłamek', quantity: 9.5, source: 'server-proto', vnum: DRAGON_SOUL_FRAGMENT_VNUM },
      { id: 'bad-negative', name: 'Odłamek', quantity: -20, source: 'server-proto', vnum: DRAGON_SOUL_FRAGMENT_VNUM },
      { id: 'good', name: 'Odłamek', quantity: 9, source: 'server-proto', vnum: DRAGON_SOUL_FRAGMENT_VNUM },
      { id: 'other', name: 'Zwykły przedmiot', quantity: 1, source: 'server-proto', vnum: 200 }
    ];
    const converted = autoConvertDragonSoulFragments(inventory, emptyAlchemySave(now), 1, now);
    expect(converted.corCreated).toBe(0);
    expect(converted.inventory).toEqual(inventory);

    const exchanged = exchangeDragonSoulFragments({ level: 1, inventory: [
      ...inventory,
      { id: 'one-more', name: 'Odłamek', quantity: 1, source: 'server-proto', vnum: DRAGON_SOUL_FRAGMENT_VNUM }
    ], now });
    expect(exchanged.ok).toBe(true);
    if (!exchanged.ok) return;
    expect(exchanged.inventory.find(item => item.id === 'bad-fraction')?.quantity).toBe(9.5);
    expect(exchanged.inventory.find(item => item.id === 'bad-negative')?.quantity).toBe(-20);
    expect(exchanged.inventory.find(item => item.id === 'good')?.quantity).toBeUndefined();
  });

  it('does not open a boss Cor with fractional or non-positive stack quantity', () => {
    for (const quantity of [0, -1, 1.5]) {
      const inventory: InventoryEntry[] = [{ id: 'invalid-cor', name: BOSS_COR_DRACONIS_NAME, quantity, source: 'game-balance' }];
      expect(openBossCor(inventory).ok).toBe(false);
      expect(inventory[0].quantity).toBe(quantity);
    }
  });


  it('safely loads legacy alchemy saves without an equippedStoneIds field', () => {
    const legacySave = { dailyResetAt: 0, dailyFragmentsExchanged: 0 } as ReturnType<typeof emptyAlchemySave>;
    expect(activeDragonSoulBonuses(legacySave, [], 20_000)).toMatchObject({
      int: 0, str: 0, vit: 0, dex: 0, maxHp: 0, maxMp: 0,
      resistances: { ice: 0, fire: 0, wind: 0, earth: 0, lightning: 0, dark: 0 }
    });
  });

  it('does not equip or activate Dragon Soul stones with invalid stack quantities', () => {
    const now = 20_000;
    for (const quantity of [0, -1, 1.25]) {
      const inventory: InventoryEntry[] = [{ id: 'invalid-stone', name: 'Diament', quantity, source: 'server-proto', vnum: 110000 }];
      expect(equipDragonSoul(emptyAlchemySave(now), inventory, 'invalid-stone')).toBeNull();
      const legacySave = { ...emptyAlchemySave(now), equippedStoneIds: { diamond: 'invalid-stone' } };
      expect(activeDragonSoulBonuses(legacySave, inventory, now).int).toBe(0);
    }
  });

});


describe('Cor Draconis invalid-roll protection', () => {
  it('does not consume raw Cor when a random source returns an invalid value', () => {
    const inventory = [{ id: 'cor', name: 'Cor Draconis (surowe)', quantity: 2, source: 'server-proto' as const, vnum: RAW_COR_DRACONIS_VNUM }];
    const result = openRawCor({ inventory, now: 1000, random: () => Number.NaN });
    expect(result).toMatchObject({ ok: false, reason: 'invalid-roll', inventory });
  });

  it('does not consume boss Cor when a random source returns an invalid value', () => {
    const inventory = [{ id: 'boss-cor', name: BOSS_COR_DRACONIS_NAME, quantity: 2, source: 'game-balance' as const }];
    const result = openBossCor(inventory, () => 1);
    expect(result).toMatchObject({ ok: false, reason: 'invalid-roll', inventory });

    const sequence = [0.2, 0.1, 0.1, Number.NaN];
    const invalidApplyRoll = openBossCor(inventory, () => sequence.shift() ?? 0);
    expect(invalidApplyRoll).toMatchObject({ ok: false, reason: 'invalid-roll', inventory });

    const timed = [{ ...inventory[0], expiresAt: 50_000 }];
    expect(openBossCor(timed, () => 0)).toMatchObject({ ok: false, reason: 'missing-cor', inventory: timed });
  });

  it('does not select deterministic additional bonuses when the random source is invalid', async () => {
    const { rollDragonSoulAdditionalApplies } = await import('./alchemy');
    expect(rollDragonSoulAdditionalApplies('ruby', 1, () => Number.NaN)).toEqual([]);
    const sequence = [0, Number.POSITIVE_INFINITY];
    expect(rollDragonSoulAdditionalApplies('ruby', 2, () => sequence.shift() ?? 0)).toEqual([]);
  });

  it('does not use expired Cor or fragment stacks as permanent alchemy materials', () => {
    const expiredCor = [{ id: 'expired-cor', name: 'Cor Draconis (surowe)', quantity: 1, source: 'server-proto' as const, vnum: RAW_COR_DRACONIS_VNUM, expiresAt: 500 }];
    const opened = openRawCor({ inventory: expiredCor, now: 1000, random: () => 0 });
    expect(opened).toMatchObject({ ok: false, reason: 'missing-cor', inventory: expiredCor });

    const legacyFragments = [{ id: 'legacy-fragments', name: 'Odłamek', quantity: 10, source: 'server-proto' as const, vnum: DRAGON_SOUL_FRAGMENT_VNUM, expiresAt: 500 }];
    const exchanged = exchangeDragonSoulFragments({ level: 1, inventory: legacyFragments, now: 1000 });
    expect(exchanged.ok).toBe(true);
    if (exchanged.ok) expect(exchanged.corCreated).toBe(1);
  });
});


it('preserves individually modified Dragon Soul fragment stacks during automatic conversion', () => {
  const now = 1_000_000;
  const modified = {
    id: 'modified-fragments', name: 'Odłamek Smocz. Kamienia', quantity: 10,
    source: 'server-proto' as const, vnum: DRAGON_SOUL_FRAGMENT_VNUM,
    dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 5 }]
  };
  const result = autoConvertDragonSoulFragments([modified], emptyAlchemySave(now), 1, now);
  expect(result.corCreated).toBe(0);
  expect(result.inventory).toEqual([modified]);
});

describe('R1: szlif i „+” podnoszą bonus główny założonego kamienia', () => {
  it('Rubin Legendarny szlif 4 / +6 daje więcej SIŁ niż ten sam kamień bez szlifu i „+”', () => {
    const alchemy = { ...emptyAlchemySave(0), equippedStoneIds: { ruby: 'r' } };
    const plain = activeDragonSoulBonuses(alchemy, [{ id: 'r', name: 'Rubin', quantity: 1, source: 'server-proto', vnum: 124_000 }], 0);
    const refined = activeDragonSoulBonuses(alchemy, [{ id: 'r', name: 'Rubin', quantity: 1, source: 'server-proto', vnum: 124_460 }], 0);
    expect(plain.str).toBe(18);
    expect(refined.str).toBe(26);
    expect(refined.resistances.fire).toBe(plain.resistances.fire);
  });
});
