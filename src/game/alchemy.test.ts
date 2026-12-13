import { describe, expect, it } from 'vitest';
import {
  activeDragonSoulBonuses, autoConvertDragonSoulFragments, DRAGON_SOUL_DAILY_FRAGMENT_LIMIT,
  DRAGON_SOUL_FRAGMENT_VNUM, emptyAlchemySave, equipDragonSoul, exchangeDragonSoulFragments, openBossCor, BOSS_COR_DRACONIS_NAME,
  nextDragonSoulDailyReset, openRawCor, RAW_COR_DRACONIS_VNUM, unequipDragonSoul, dragonSoulBonusValue
} from './alchemy';
import type { InventoryEntry } from '../database/db';

const fragments = (quantity: number): InventoryEntry[] => [{
  id: 'fragments', name: 'Odłamek Smocz. Kamienia', quantity, source: 'server-proto', vnum: DRAGON_SOUL_FRAGMENT_VNUM
}];

describe('Dragon Soul alchemy', () => {
  it('exchanges 10 real proto fragments for one raw Cor from level 30', () => {
    const now = new Date('2026-12-13T12:00:00Z').getTime();
    const result = exchangeDragonSoulFragments({ level: 30, inventory: fragments(10), alchemy: emptyAlchemySave(now), now });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.alchemy.dailyFragmentsExchanged).toBe(10);
    expect(result.inventory).toContainEqual(expect.objectContaining({ vnum: RAW_COR_DRACONIS_VNUM, quantity: 1 }));
    expect(result.inventory.some(item => item.vnum === DRAGON_SOUL_FRAGMENT_VNUM)).toBe(false);
  });

  it('caps the daily exchange at 50 fragments and resets at midnight UTC', () => {
    const now = new Date('2026-12-13T12:00:00Z').getTime();
    let inventory = fragments(60);
    let alchemy = emptyAlchemySave(now);
    for (let i = 0; i < 5; i++) {
      const result = exchangeDragonSoulFragments({ level: 30, inventory, alchemy, now });
      expect(result.ok).toBe(true);
      inventory = result.inventory;
      alchemy = result.alchemy;
    }
    const blocked = exchangeDragonSoulFragments({ level: 30, inventory, alchemy, now });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.reason).toBe('daily-limit');
    const reset = exchangeDragonSoulFragments({ level: 30, inventory, alchemy: { ...alchemy, dailyResetAt: now - 1 }, now });
    expect(reset.ok).toBe(true);
    expect(DRAGON_SOUL_DAILY_FRAGMENT_LIMIT).toBe(50);
    expect(nextDragonSoulDailyReset(now)).toBe(new Date('2026-12-14T00:00:00Z').getTime());
  });

  it('does not exceed the daily cap when a legacy save has a partial exchange count', () => {
    const now = new Date('2026-12-13T12:00:00Z').getTime();
    const alchemy = { ...emptyAlchemySave(now), dailyFragmentsExchanged: 45 };
    const result = exchangeDragonSoulFragments({ level: 30, inventory: fragments(10), alchemy, now });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('daily-limit');
    expect(result.inventory).toEqual(fragments(10));
  });

  it('auto-converts mob fragments only from level 30 and within the 50-per-day cap', () => {
    const now = new Date('2026-12-13T12:00:00Z').getTime();
    const lowLevel = autoConvertDragonSoulFragments(fragments(10), emptyAlchemySave(now), 29, now);
    expect(lowLevel.corCreated).toBe(0);
    expect(lowLevel.inventory.reduce((sum, item) => sum + (item.vnum === DRAGON_SOUL_FRAGMENT_VNUM ? item.quantity : 0), 0)).toBe(10);

    const dailySave = { ...emptyAlchemySave(now), dailyFragmentsExchanged: 40 };
    const capped = autoConvertDragonSoulFragments(fragments(50), dailySave, 30, now);
    expect(capped.corCreated).toBe(1);
    expect(capped.alchemy.dailyFragmentsExchanged).toBe(50);
    expect(capped.inventory.filter(item => item.vnum === RAW_COR_DRACONIS_VNUM)).toHaveLength(1);
    expect(capped.inventory.find(item => item.vnum === DRAGON_SOUL_FRAGMENT_VNUM)?.quantity).toBe(40);
  });

  it('rejects expired fragments and removes expired stacks during a successful exchange', () => {
    const now = 10_000;
    const expired: InventoryEntry[] = [{ id: 'expired', name: 'Odłamek', quantity: 10, source: 'server-proto', vnum: DRAGON_SOUL_FRAGMENT_VNUM, expiresAt: now - 1 }];
    const blocked = exchangeDragonSoulFragments({ level: 30, inventory: expired, now });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.reason).toBe('missing-fragments');

    const mixed: InventoryEntry[] = [
      ...expired,
      { id: 'fresh', name: 'Odłamek', quantity: 10, source: 'server-proto', vnum: DRAGON_SOUL_FRAGMENT_VNUM, expiresAt: now + 60_000 }
    ];
    const exchanged = exchangeDragonSoulFragments({ level: 30, inventory: mixed, now });
    expect(exchanged.ok).toBe(true);
    if (exchanged.ok) expect(exchanged.inventory.some(item => item.id === 'expired')).toBe(false);
  });

  it('automatically converts every ten unexpired fragments into raw Cor', () => {
    const now = 9000;
    const inventory: InventoryEntry[] = [
      { id: 'fragments', name: 'Odłamek Smocz. Kamienia', quantity: 25, source: 'server-proto', vnum: DRAGON_SOUL_FRAGMENT_VNUM, expiresAt: now + 60_000 },
      { id: 'old-stone', name: 'Smoczy Diament', quantity: 1, source: 'server-proto', vnum: 110000, expiresAt: now - 1 }
    ];
    const result = autoConvertDragonSoulFragments(inventory, emptyAlchemySave(now), 30, now);
    expect(result.corCreated).toBe(2);
    expect(result.alchemy.dailyFragmentsExchanged).toBe(20);
    expect(result.inventory.filter(item => item.vnum === RAW_COR_DRACONIS_VNUM).reduce((sum, item) => sum + item.quantity, 0)).toBe(2);
    expect(result.inventory.find(item => item.vnum === DRAGON_SOUL_FRAGMENT_VNUM)?.quantity).toBe(5);
    expect(result.inventory.find(item => item.id === 'old-stone')).toBeDefined();
  });

  it('enforces level 30 and the daily fragment cap for automatic conversion', () => {
    const now = 12_000;
    const inventory = fragments(20);
    const lowLevel = autoConvertDragonSoulFragments(inventory, emptyAlchemySave(now), 29, now);
    expect(lowLevel.corCreated).toBe(0);
    expect(lowLevel.inventory).toEqual(inventory);
    const cappedSave = { ...emptyAlchemySave(now), dailyFragmentsExchanged: DRAGON_SOUL_DAILY_FRAGMENT_LIMIT };
    const capped = autoConvertDragonSoulFragments(inventory, cappedSave, 30, now);
    expect(capped.corCreated).toBe(0);
    expect(capped.inventory).toEqual(inventory);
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

  it('does not open a boss Cor when none is owned', () => {
    expect(openBossCor([]).ok).toBe(false);
  });

  it('requires level 30 and ten fragments for the daily exchange', () => {
    const now = 1000;
    const lowLevel = exchangeDragonSoulFragments({ level: 29, inventory: fragments(10), now });
    expect(lowLevel.ok).toBe(false);
    if (!lowLevel.ok) expect(lowLevel.reason).toBe('level');
    const missing = exchangeDragonSoulFragments({ level: 30, inventory: fragments(9), now });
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
    expect(DRAGON_SOUL_ADDITIONAL_APPLY_MAX).toEqual([0, 1, 2, 2, 3]);
    expect(DRAGON_SOUL_ADDITIONAL_APPLIES.diamond).toEqual([
      { type: 'MAGIC_ATT_GRADE', value: 15 }, { type: 'MAGIC_DEF_GRADE', value: 15 },
      { type: 'SKILL_DAMAGE_BONUS', value: 15 }, { type: 'SKILL_DEFEND_BONUS', value: 15 }
    ]);
    expect(rollDragonSoulAdditionalApplies('ruby', 0, () => 0.99)).toEqual([]);
    const oneRolls = [0.99, 0];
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
    const now = 4000;
    const inventory: InventoryEntry[] = [{ id: 'antique-diamond', name: 'Antyczny Smoczy Diament', quantity: 1, source: 'server-proto', vnum: 113050 }];
    const equipped = equipDragonSoul(emptyAlchemySave(now), inventory, 'antique-diamond')!;
    const active = equipped;
    expect(activeDragonSoulBonuses(active, inventory, now).int).toBe(16);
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
});
