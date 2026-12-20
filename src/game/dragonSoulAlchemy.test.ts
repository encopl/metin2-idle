import { describe, expect, it } from 'vitest';
import { DRAGON_SOUL_ADDITIONAL_APPLIES } from './dragonSoulApplies';
import type { InventoryEntry } from '../database/db';
import { DRAGON_SOUL_BEAN_DROP_CHANCE, dragonSoulRefineAvailable, rollDragonSoulBeanDrop, sameDragonSoulClass, dragonSoulStoneForVnum, DRAGON_SOUL_GRADES, DRAGON_SOUL_TYPES, DRAGON_SOUL_GRADE_REFINE_RULES, DRAGON_SOUL_STEP_REFINE_RULES, DRAGON_SOUL_STRENGTH_MATERIALS, DRAGON_SOUL_WEIGHT_TABLES, canRefineDragonSoulStrength, refineDragonSoulGrade, refineDragonSoulStep, refineDragonSoulStrength } from './dragonSoulAlchemy';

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


  it('dekoduje wszystkie poprawne kombinacje VNUM typu, jakości, stopnia, siły i wariantu', () => {
    for (const type of DRAGON_SOUL_TYPES) {
      for (let grade = 0; grade < DRAGON_SOUL_GRADES.length; grade++) {
        for (let step = 0; step < 5; step++) {
          for (let strength = 0; strength <= 6; strength++) {
            for (let variant = 0; variant < 10; variant++) {
              const vnum = type.baseVnum + DRAGON_SOUL_GRADES[grade].vnumOffset + step * 100 + strength * 10 + variant;
              expect(dragonSoulStoneForVnum(vnum)).toMatchObject({
                type: type.id, grade, step, strength, variant, vnum
              });
            }
          }
          for (let invalidStrength = 7; invalidStrength <= 9; invalidStrength++) {
            const vnum = type.baseVnum + DRAGON_SOUL_GRADES[grade].vnumOffset + step * 100 + invalidStrength * 10;
            expect(dragonSoulStoneForVnum(vnum)).toBeNull();
          }
        }
      }
    }
  });

  it('ma kompletne i bezpieczne tabele siły dla sześciu typów kamieni', () => {
    expect(DRAGON_SOUL_WEIGHT_TABLES).toHaveLength(5);
    for (const gradeTable of DRAGON_SOUL_WEIGHT_TABLES) {
      expect(gradeTable).toHaveLength(5);
      for (const stepTable of gradeTable) {
        expect(stepTable).toHaveLength(7);
        for (const weight of stepTable) {
          expect(Number.isSafeInteger(weight) && weight >= 0).toBe(true);
        }
      }
    }
    expect(DRAGON_SOUL_STRENGTH_MATERIALS).toHaveLength(3);
    for (const material of DRAGON_SOUL_STRENGTH_MATERIALS) {
      expect(material.chances).toHaveLength(6);
      expect(material.chances.every(chance => Number.isFinite(chance) && chance >= 0 && chance <= 100)).toBe(true);
    }
  });


  it('honors WeightTables for whether the next strength can be attempted', () => {
    expect(DRAGON_SOUL_WEIGHT_TABLES[4][4][6]).toBe(120);
    expect(canRefineDragonSoulStrength(dragonSoulStoneForVnum(110127)!)).toBe(true);
    expect(canRefineDragonSoulStrength(dragonSoulStoneForVnum(110137)!)).toBe(false);
    expect(canRefineDragonSoulStrength(dragonSoulStoneForVnum(164457)!)).toBe(true);
    expect(canRefineDragonSoulStrength(dragonSoulStoneForVnum(164467)!)).toBe(false);
    const blocked = refineDragonSoulStrength([
      { id: 'stone', name: 'Diament', quantity: 1, source: 'server-proto', vnum: 110137 },
      { id: 'bean', name: 'Fasola', quantity: 1, source: 'server-proto', vnum: 100300 }
    ], 'stone', 100300, 10000, () => 0);
    expect(blocked.reason).toBe('max-strength');
    expect(blocked.inventory).toHaveLength(2);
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
      { id: 'stone', name: 'Antyczny Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 113137, expiresAt: Date.now() - 1, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 10 }] },
      { id: 'bean', name: 'Zielona Smocza Fasola', quantity: 2, source: 'server-proto' as const, vnum: 100300 }
    ];
    const success = refineDragonSoulStrength(inventory, 'stone', 100300, 10000, () => 0.49);
    expect(success.success).toBe(true);
    expect(success.chance).toBe(50);
    expect(success.result).toMatchObject({ grade: 3, step: 1, strength: 4, variant: 7, vnum: 113147 });
    expect(success.yang).toBe(0);
    expect(success.inventory.find(item => item.id === 'stone')?.vnum).toBe(113147);
    expect(success.inventory.find(item => item.id === 'stone')?.dragonSoulAdditionalApplies).toEqual([{ type: 'BLOCK', value: 10 }]);
    expect(success.inventory.find(item => item.id === 'stone')?.expiresAt).toBeUndefined();
    expect(success.inventory.find(item => item.id === 'bean')?.quantity).toBe(1);

    const failure = refineDragonSoulStrength(inventory, 'stone', 100300, 10000, () => 0.99);
    expect(failure.success).toBe(false);
    expect(failure.result).toMatchObject({ strength: 3, vnum: 113137 });
    expect(failure.inventory.find(item => item.id === 'stone')?.vnum).toBe(113137);
    expect(failure.inventory.find(item => item.id === 'stone')?.expiresAt).toBeUndefined();
    expect(failure.inventory.find(item => item.id === 'bean')?.quantity).toBe(1);
  });

  it('keeps Dragon Soul additional attributes when a stacked stone is split by a successful strength upgrade', () => {
    const inventory = [
      { id: 'stone-stack', name: 'Antyczny Smoczy Diament', quantity: 2, source: 'server-proto' as const, vnum: 113137, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 10 }] },
      { id: 'bean', name: 'Zielona Smocza Fasola', quantity: 1, source: 'server-proto' as const, vnum: 100300 }
    ];
    const result = refineDragonSoulStrength(inventory, 'stone-stack', 100300, 10000, () => 0.49);
    expect(result.success).toBe(true);
    expect(result.inventory.find(item => item.id === 'stone-stack')).toMatchObject({ quantity: 1, vnum: 113137, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 10 }] });
    expect(result.inventory.find(item => item.id !== 'stone-stack' && item.vnum === 113147)).toMatchObject({ quantity: 1, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 10 }] });
  });

  it('uses the supplied timestamp to reject expired or malformed strength materials', () => {
    const stone = { id: 'stone', name: 'Diament', quantity: 1, source: 'server-proto' as const, vnum: 110127 };
    const now = 5_000;
    for (const expiresAt of [4_999, Number.NaN, Number.POSITIVE_INFINITY]) {
      const result = refineDragonSoulStrength([
        stone,
        { id: 'bean', name: 'Fasola', quantity: 1, source: 'server-proto', vnum: 100300, expiresAt }
      ], 'stone', 100300, 10_000, () => 0, [], now);
      expect(result.reason).toBe('missing-material');
      expect(result.yang).toBe(10_000);
    }
    const active = refineDragonSoulStrength([
      stone,
      { id: 'bean', name: 'Fasola', quantity: 1, source: 'server-proto', vnum: 100300, expiresAt: 5_001 }
    ], 'stone', 100300, 10_000, () => 0, [], now);
    expect(active.success).toBe(true);
  });

  it('refines only the exact selected stone entry when legacy IDs are duplicated', () => {
    const selected = { id: 'duplicate', name: 'Diament', quantity: 1, source: 'server-proto' as const, vnum: 110127 };
    const duplicate = { ...selected, name: 'Inny kamień', vnum: 120127 };
    const bean = { id: 'bean', name: 'Fasola', quantity: 1, source: 'server-proto' as const, vnum: 100300 };
    const result = refineDragonSoulStrength([selected, duplicate, bean], 'duplicate', 100300, 10_000, () => 0, [], 5_000);
    expect(result.success).toBe(true);
    expect(result.inventory.find(item => item.name === 'Inny kamień')).toMatchObject({ vnum: 120127, quantity: 1 });
    expect(result.inventory.find(item => item.vnum === 110137)).toBeDefined();
  });

  it('checks material, Yang, equipped protection and maximum strength before refining', () => {
    const inventory = [
      { id: 'stone', name: 'Diament', quantity: 1, source: 'server-proto' as const, vnum: 110167 },
      { id: 'bean', name: 'Zielona Smocza Fasola', quantity: 1, source: 'server-proto' as const, vnum: 100300 }
    ];
    expect(refineDragonSoulStrength(inventory, 'stone', 100300, 10000, () => 0).reason).toBe('max-strength');
    const lower = [{ ...inventory[0], vnum: 113137 }];
    expect(refineDragonSoulStrength([...lower, inventory[1]], 'stone', 100300, 10000, () => 0, ['stone']).reason).toBe('equipped');
    expect(refineDragonSoulStrength([...lower, inventory[1]], 'stone', 100300, 9999, () => 0).reason).toBe('yang');
    expect(refineDragonSoulStrength([lower[0]], 'stone', 100300, 10000, () => 0).reason).toBe('missing-material');
  });


  it('allows the final +5 to +6 attempt from RefineStrengthTables', () => {
    const inventory = [
      { id: 'stone-plus-five', name: 'Legendarny Onyks +5', quantity: 1, source: 'server-proto' as const, vnum: 164457, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 10 }] },
      { id: 'bean', name: 'Zielona Smocza Fasola', quantity: 1, source: 'server-proto' as const, vnum: 100300 }
    ];
    const finalUpgrade = refineDragonSoulStrength(inventory, 'stone-plus-five', 100300, 10000, () => 0.19);
    expect(finalUpgrade.success).toBe(true);
    expect(finalUpgrade.result).toMatchObject({ strength: 6, vnum: 164467 });
    expect(finalUpgrade.inventory.find(item => item.id === 'stone-plus-five')?.dragonSoulAdditionalApplies).toEqual(DRAGON_SOUL_ADDITIONAL_APPLIES.onyx);
    expect(refineDragonSoulStrength(finalUpgrade.inventory, 'stone-plus-five', 100300, 10000, () => 0).reason).toBe('max-strength');
  });


  it('rejects maximum class and maximum step refinements', () => {
    const legendary = [{ id: 'legendary', name: 'Legendarny Rubin', quantity: 1, source: 'server-proto' as const, vnum: 124000 }];
    const highestStep = [{ id: 'highest', name: 'Diament', quantity: 1, source: 'server-proto' as const, vnum: 110400 }];
    expect(refineDragonSoulGrade(legendary, 'legendary', 999999, () => 0).reason).toBe('max-grade');
    expect(refineDragonSoulStep(highestStep, 'highest', 999999, () => 0).reason).toBe('max-step');
  });

  it('rejects missing inventory entries and non-Dragon-Soul items safely', () => {
    const junk = [{ id: 'junk', name: 'Odłamek Smoczego Kamienia', quantity: 10, source: 'server-proto' as const, vnum: 30270 }];
    expect(dragonSoulStoneForVnum(junk[0].vnum)).toBeNull();
    expect(dragonSoulStoneForVnum(undefined)).toBeNull();
  });

  it('rejects malformed fractional, zero and negative inventory stack quantities safely', () => {
    const zeroStone = [{ id: 'zero', name: 'Diament', quantity: 0, source: 'server-proto' as const, vnum: 110000 }];
    expect(refineDragonSoulGrade(zeroStone, 'zero', 30000, () => 0).reason).toBe('quantity');

    const fractionalStone = [{ id: 'fractional', name: 'Diament', quantity: 1.5, source: 'server-proto' as const, vnum: 110000 }];
    expect(refineDragonSoulStrength([
      ...fractionalStone,
      { id: 'bean', name: 'Fasola', quantity: 1, source: 'server-proto' as const, vnum: 100300 }
    ], 'fractional', 100300, 10000, () => 0).reason).toBe('quantity');

    const inventory = [
      { id: 'stone', name: 'Diament', quantity: 1, source: 'server-proto' as const, vnum: 110000 },
      { id: 'bad-bean', name: 'Fasola', quantity: -2, source: 'server-proto' as const, vnum: 100300 }
    ];
    expect(refineDragonSoulStrength(inventory, 'stone', 100300, 10000, () => 0).reason).toBe('missing-material');
    expect(inventory[1].quantity).toBe(-2);
  });



});


describe('Dragon Soul invalid refinement rolls', () => {
  it('preserves stones, materials and Yang when class or step refinement gets an invalid roll', () => {
    const inventory = [
      { id: 'stone', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 110000 },
      { id: 'material', name: 'Surowy Smoczy Diament', quantity: 14, source: 'server-proto' as const, vnum: 110001 }
    ];
    const result = refineDragonSoulGrade(inventory, 'stone', 30_000, () => Number.NaN);
    expect(result).toMatchObject({ reason: 'invalid-roll', inventory, yang: 30_000 });
    expect(refineDragonSoulGrade(inventory, 'stone', 30_000, () => -0.1).reason).toBe('invalid-roll');
  });

  it('preserves the stone, bean and Yang when strength refinement gets an invalid roll', () => {
    const inventory = [
      { id: 'stone', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 110000 },
      { id: 'bean', name: 'Zielona Smocza Fasola', quantity: 1, source: 'server-proto' as const, vnum: 100300 }
    ];
    const result = refineDragonSoulStrength(inventory, 'stone', 100300, 10_000, () => 1);
    expect(result).toMatchObject({ reason: 'invalid-roll', inventory, yang: 10_000, success: false });
  });
});


describe('Dragon Soul material stack integrity', () => {

  it('allows unexpired beans and treats Dragon Soul stones as permanent despite legacy expiry fields', () => {
    const stone = { id: 'stone', name: 'Diament', quantity: 1, source: 'server-proto' as const, vnum: 110000 };
    const expiredBean = { id: 'bean', name: 'Zielona Smocza Fasola', quantity: 1, source: 'server-proto' as const, vnum: 100300, expiresAt: 500 };
    const noBean = refineDragonSoulStrength([stone, expiredBean], 'stone', 100300, 10_000, () => 0, [], 1000);
    expect(noBean.reason).toBe('missing-material');
    expect(noBean.inventory).toEqual([stone, expiredBean]);

    const timedStone = { ...stone, expiresAt: 500 };
    const validBean = { ...expiredBean, expiresAt: 50_000 };
    const permanentStone = refineDragonSoulStrength([timedStone, validBean], 'stone', 100300, 10_000, () => 0, [], 1000);
    expect(permanentStone.success).toBe(true);
    expect(permanentStone.inventory.find(item => item.vnum === 110010)?.expiresAt).toBeUndefined();
  });
});


describe('ochrona materiałów Smoczej Alchemii', () => {

  it('nie pozwala ulepszać już ulepszonego kamienia jako wybranego przedmiotu', () => {
    const refined = [{ id: 'refined', name: 'Diament +1', quantity: 1, source: 'server-proto' as const, vnum: 110137, refineLevel: 1 }];
    const result = refineDragonSoulGrade(refined, 'refined', 30_000, () => 0);
    expect(result.reason).toBe('quantity');
    expect(result.inventory).toEqual(refined);
    expect(result.yang).toBe(30_000);
  });
});

describe('Smocza Alchemia — klasa i szlif: 2 kamienie, 60% (decyzja 20.12.2026)', () => {
  const stone = (id: string, vnum: number, extra: Partial<InventoryEntry> = {}): InventoryEntry => ({ id, name: 'Kamień', quantity: 1, source: 'server-proto', vnum, ...extra });
  const applies = [{ type: 'MAX_HP', value: 100 }] as InventoryEntry['dragonSoulAdditionalApplies'];
  it('reguły: 2 kamienie, 60%, porażka zabiera 1 kamień, opłaty bez zmian', () => {
    for (const rule of [...DRAGON_SOUL_GRADE_REFINE_RULES, ...DRAGON_SOUL_STEP_REFINE_RULES]) {
      expect(rule).toMatchObject({ needCount: 2, successChance: 60, failureLoss: 1 });
    }
    expect(DRAGON_SOUL_GRADE_REFINE_RULES.map(rule => rule.fee)).toEqual([30_000, 50_000, 70_000, 100_000]);
    expect(DRAGON_SOUL_STEP_REFINE_RULES.map(rule => rule.fee)).toEqual([20_000, 30_000, 40_000, 50_000]);
  });
  it('kamienie z bonusami dodatkowymi (z Cor Draconis) liczą się jako materiał', () => {
    const inventory = [stone('a', 110_000, { dragonSoulAdditionalApplies: applies }), stone('b', 110_003, { dragonSoulAdditionalApplies: applies })];
    expect(dragonSoulRefineAvailable(inventory, 'a', sameDragonSoulClass)).toBe(2);
    const result = refineDragonSoulGrade(inventory, 'a', 30_000, () => 0.1);
    expect(result.success).toBe(true);
    expect(result.result?.grade).toBe(1);
    expect(result.inventory).toHaveLength(1);
    expect(result.inventory[0].vnum).toBe(111_000);
    expect(result.yang).toBe(0);
  });
  it('sukces przy losie < 60, porażka przy ≥ 60: przepada 1 materiał, wybrany zostaje', () => {
    const inventory = [stone('a', 120_000), stone('b', 120_001), stone('c', 120_002)];
    expect(refineDragonSoulGrade(inventory, 'a', 50_000, () => 0.599).success).toBe(true);
    const fail = refineDragonSoulGrade(inventory, 'a', 50_000, () => 0.6);
    expect(fail.success).toBe(false);
    expect(fail.result?.vnum).toBe(120_000);
    expect(fail.inventory.map(item => item.id)).toContain('a');
    expect(fail.inventory).toHaveLength(2);
    expect(fail.yang).toBe(20_000);
  });
  it('materiał: najpierw nadmiar w stosie wybranego, potem najsłabszy pasujący; inne rodzaje i klasy nietknięte', () => {
    const stacked = refineDragonSoulGrade([stone('a', 110_000, { quantity: 3 }), stone('b', 110_000)], 'a', 30_000, () => 0);
    expect(stacked.inventory.find(item => item.id === 'a')?.quantity).toBe(1);
    expect(stacked.inventory.find(item => item.id === 'b')?.quantity).toBe(1);
    const weakest = refineDragonSoulGrade([stone('a', 110_000), stone('strong', 110_020), stone('weak', 110_000), stone('ruby', 120_000), stone('other-class', 111_000)], 'a', 30_000, () => 0);
    expect(weakest.inventory.map(item => item.id).sort()).toEqual(['other-class', 'ruby', 'strong', expect.any(String)].sort());
    expect(weakest.inventory.some(item => item.id === 'weak')).toBe(false);
  });
  it('wynik zachowuje szlif, siłę i bonusy wybranego kamienia', () => {
    const r = refineDragonSoulGrade([stone('a', 110_212, { dragonSoulAdditionalApplies: applies }), stone('b', 110_000)], 'a', 30_000, () => 0);
    expect(r.result).toMatchObject({ grade: 1, step: 2, strength: 1, variant: 2 });
    expect(r.inventory.at(-1)!.dragonSoulAdditionalApplies?.[0]).toEqual(applies![0]);
  });
  it('szlif wymaga 2 kamieni tego samego rodzaju, klasy i szlifu', () => {
    expect(refineDragonSoulStep([stone('a', 130_000), stone('b', 130_100)], 'a', 20_000, () => 0).reason).toBe('quantity');
    const r = refineDragonSoulStep([stone('a', 130_000), stone('b', 130_005)], 'a', 20_000, () => 0);
    expect(r.result?.step).toBe(1);
    expect(r.result?.vnum).toBe(130_100);
  });
  it('pojedynczy kamień, brak Yang, założony kamień i zły los blokują bez zmian', () => {
    expect(refineDragonSoulGrade([stone('a', 110_000)], 'a', 99_999, () => 0).reason).toBe('quantity');
    const pair = [stone('a', 110_000), stone('b', 110_000)];
    expect(refineDragonSoulGrade(pair, 'a', 29_999, () => 0).reason).toBe('yang');
    expect(refineDragonSoulGrade(pair, 'a', 30_000, () => 0, ['a']).reason).toBe('equipped');
    expect(refineDragonSoulGrade(pair, 'a', 30_000, () => 0, ['b']).reason).toBe('quantity');
    const bad = refineDragonSoulGrade(pair, 'a', 30_000, () => Number.NaN);
    expect(bad.reason).toBe('invalid-roll');
    expect(bad.inventory).toBe(pair);
    expect(refineDragonSoulGrade([stone('a', 110_000, { refineLevel: 1 }), stone('b', 110_000)], 'a', 30_000, () => 0).reason).toBe('quantity');
    expect(refineDragonSoulGrade([stone('a', 114_000), stone('b', 114_000)], 'a', 1e9, () => 0).reason).toBe('max-grade');
  });
  it('kamienie z legacy expiresAt są trwałe i mogą być materiałem', () => {
    const r = refineDragonSoulGrade([stone('a', 110_000, { expiresAt: 1 }), stone('b', 110_000, { expiresAt: 1 })], 'a', 30_000, () => 0);
    expect(r.success).toBe(true);
    expect(r.inventory.at(-1)!.expiresAt).toBeUndefined();
  });
});

describe('Smocza Fasola z bossów i Metinów (decyzja 20.12.2026)', () => {
  it('25% szans, rodzaj zależny od poziomu', () => {
    expect(DRAGON_SOUL_BEAN_DROP_CHANCE).toBe(0.25);
    expect(rollDragonSoulBeanDrop(50, () => 0.25)).toBeNull();
    expect(rollDragonSoulBeanDrop(50, () => 0.1)?.vnum).toBe(100300);
    const seq = (...v: number[]) => () => v.shift()!;
    expect(rollDragonSoulBeanDrop(70, seq(0.1, 0.8))?.vnum).toBe(100400);
    expect(rollDragonSoulBeanDrop(95, seq(0.1, 0.9))?.vnum).toBe(100500);
    expect(rollDragonSoulBeanDrop(59, seq(0.1, 0.99))?.vnum).toBe(100300);
    expect(rollDragonSoulBeanDrop(95, () => Number.NaN)).toBeNull();
  });
});
