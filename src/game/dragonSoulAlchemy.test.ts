import { describe, expect, it } from 'vitest';
import { DRAGON_SOUL_ADDITIONAL_APPLIES } from './dragonSoulApplies';
import { dragonSoulStoneForVnum, DRAGON_SOUL_GRADES, DRAGON_SOUL_TYPES, DRAGON_SOUL_GRADE_REFINE_RULES, DRAGON_SOUL_STEP_REFINE_RULES, DRAGON_SOUL_STRENGTH_MATERIALS, DRAGON_SOUL_WEIGHT_TABLES, canRefineDragonSoulStrength, refineDragonSoulGrade, refineDragonSoulStep, refineDragonSoulStrength } from './dragonSoulAlchemy';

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

  it('always consumes the selected stone before other materials, regardless of inventory order', () => {
    const selected = {
      id: 'selected', name: 'Diament z bonusem', quantity: 1,
      source: 'server-proto' as const, vnum: 110137,
      dragonSoulAdditionalApplies: [{ type: 'MAGIC_ATT_GRADE', value: 15 }]
    };
    const classMaterials = Array.from({ length: 15 }, (_, index) => ({
      id: `class-material-${index}`, name: 'Surowy Smoczy Diament', quantity: 1,
      source: 'server-proto' as const, vnum: 110000
    }));
    const grade = refineDragonSoulGrade([...classMaterials, selected], 'selected', 30_000, () => 0.75);
    expect(grade.result).toMatchObject({ grade: 1, vnum: 111137 });
    expect(grade.inventory).toHaveLength(2);
    expect(grade.inventory.find(item => item.vnum === 110000)).toMatchObject({ quantity: 1 });
    expect(grade.inventory.find(item => item.vnum === 111137)).toMatchObject({
      vnum: 111137,
      dragonSoulAdditionalApplies: [{ type: 'MAGIC_ATT_GRADE', value: 15 }]
    });

    const stepMaterials = Array.from({ length: 3 }, (_, index) => ({
      id: `step-material-${index}`, name: 'Surowy Smoczy Diament', quantity: 1,
      source: 'server-proto' as const, vnum: 110137
    }));
    const step = refineDragonSoulStep([...stepMaterials, selected], 'selected', 30_000, () => 0.96);
    expect(step.result).toMatchObject({ step: 2, vnum: 110237 });
    expect(step.inventory).toHaveLength(2);
    expect(step.inventory.find(item => item.id === 'step-material-2')).toMatchObject({ quantity: 1 });
    expect(step.inventory.find(item => item.vnum === 110237)).toMatchObject({
      vnum: 110237,
      dragonSoulAdditionalApplies: [{ type: 'MAGIC_ATT_GRADE', value: 15 }]
    });
  });

  it('imports exact class and step refinement costs, counts and outcome weights', () => {
    expect(DRAGON_SOUL_GRADE_REFINE_RULES).toEqual([
      { input: 0, needCount: 15, fee: 30000, outcomes: [70, 25, 5, 0, 0] },
      { input: 1, needCount: 10, fee: 50000, outcomes: [25, 70, 5, 0, 0] },
      { input: 2, needCount: 5, fee: 70000, outcomes: [8, 15, 75, 2, 0] },
      { input: 3, needCount: 3, fee: 100000, outcomes: [2, 3, 8, 85, 2] }
    ]);
    expect(DRAGON_SOUL_STEP_REFINE_RULES).toEqual([
      { input: 0, needCount: 4, fee: 20000, outcomes: [70, 25, 5, 0, 0] },
      { input: 1, needCount: 3, fee: 30000, outcomes: [25, 70, 5, 0, 0] },
      { input: 2, needCount: 2, fee: 40000, outcomes: [10, 20, 80, 1, 0] },
      { input: 3, needCount: 1, fee: 50000, outcomes: [2, 3, 5, 89, 1] }
    ]);
  });

  it('refines Dragon Stone class using source weights, Yang and the selected VNUM step/strength', () => {
    const inventory = Array.from({ length: 15 }, (_, index) => ({
      id: `stone-${index}`, name: 'Surowy Smoczy Diament', quantity: 1,
      source: 'server-proto' as const, vnum: index === 0 ? 110137 : 110001 + index,
      ...(index === 0 ? { dragonSoulAdditionalApplies: [{ type: 'MAGIC_ATT_GRADE', value: 15 }] } : {})
    }));
    const result = refineDragonSoulGrade(inventory, 'stone-0', 30000, () => 0.75);
    expect(result.result).toMatchObject({ type: 'diamond', grade: 1, step: 1, strength: 3, variant: 7, vnum: 111137 });
    expect(result.yang).toBe(0);
    expect(result.inventory).toHaveLength(1);
    expect(result.inventory[0]).toMatchObject({ vnum: 111137, quantity: 1, dragonSoulAdditionalApplies: [{ type: 'MAGIC_ATT_GRADE', value: 15 }] });
  });

  it('refines from an enormous but valid stone stack without unsafe quantity arithmetic', () => {
    const inventory = [
      { id: 'large-stack', name: 'Surowy Smoczy Diament', quantity: Number.MAX_SAFE_INTEGER, source: 'server-proto' as const, vnum: 110137 },
      ...Array.from({ length: 14 }, (_, index) => ({ id: `extra-${index}`, name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 110137 }))
    ];
    const result = refineDragonSoulGrade(inventory, 'large-stack', 30_000, () => 0);
    expect(result.result?.grade).toBe(0);
    expect(result.inventory.find(item => item.id === 'large-stack')?.quantity).toBe(Number.MAX_SAFE_INTEGER - 15);
    expect(result.inventory.filter(item => item.id.startsWith('extra-'))).toHaveLength(14);
    expect(result.inventory.some(item => item.id !== 'large-stack' && item.vnum === 110137 && item.quantity === 1)).toBe(true);
  });

  it('grants the full type-specific bonus set when class refinement reaches legendary', () => {
    const inventory = Array.from({ length: 3 }, (_, index) => ({
      id: `ancient-${index}`, name: 'Antyczny Smoczy Diament', quantity: 1,
      source: 'server-proto' as const, vnum: 113137,
      ...(index === 0 ? { dragonSoulAdditionalApplies: [{ type: 'MAGIC_ATT_GRADE', value: 15 }] } : {})
    }));
    const result = refineDragonSoulGrade(inventory, 'ancient-0', 100000, () => 0.99);
    expect(result.result).toMatchObject({ type: 'diamond', grade: 4, vnum: 114137 });
    expect(result.inventory[0].dragonSoulAdditionalApplies).toEqual([
      { type: 'MAGIC_ATT_GRADE', value: 15 }, { type: 'MAGIC_DEF_GRADE', value: 15 },
      { type: 'SKILL_DAMAGE_BONUS', value: 15 }, { type: 'SKILL_DEFEND_BONUS', value: 15 }
    ]);
  });

  it('refines Dragon Stone step using the source outcome weights', () => {
    const inventory = Array.from({ length: 3 }, (_, index) => ({
      id: `step-${index}`, name: 'Surowy Smoczy Diament', quantity: 1,
      source: 'server-proto' as const, vnum: 110137 + index * 10,
      ...(index === 0 ? { dragonSoulAdditionalApplies: [{ type: 'NORMAL_HIT_DAMAGE_BONUS', value: 15 }] } : {})
    }));
    const result = refineDragonSoulStep(inventory, 'step-0', 30000, () => 0.96);
    expect(result.result).toMatchObject({ type: 'diamond', grade: 0, step: 2, strength: 3, variant: 7, vnum: 110237 });
    expect(result.yang).toBe(0);
    expect(result.inventory).toHaveLength(1);
    expect(result.inventory[0]).toMatchObject({ dragonSoulAdditionalApplies: [{ type: 'NORMAL_HIT_DAMAGE_BONUS', value: 15 }] });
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

  it('protects equipped stones and checks Yang and required counts before refinement', () => {
    const inventory = Array.from({ length: 15 }, (_, index) => ({
      id: `protected-${index}`, name: 'Surowy Smoczy Rubin', quantity: 1,
      source: 'server-proto' as const, vnum: 120000
    }));
    expect(refineDragonSoulGrade(inventory, 'protected-0', 30000, () => 0, ['protected-0']).reason).toBe('equipped');
    expect(refineDragonSoulGrade(inventory, 'protected-0', 29999, () => 0).reason).toBe('yang');
    expect(refineDragonSoulGrade(inventory.slice(0, 14), 'protected-0', 30000, () => 0).reason).toBe('quantity');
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

  it('keeps Dragon Soul stones permanent while still rejecting expired refinement Beans', () => {
    const expiredAt = Date.now() - 1;
    const expiredStones = Array.from({ length: 15 }, (_, index) => ({ id: `expired-stone-${index}`, name: 'Diament', quantity: 1, source: 'server-proto' as const, vnum: 110000, expiresAt: expiredAt }));
    const classResult = refineDragonSoulGrade(expiredStones, 'expired-stone-0', 30000, () => 0.75);
    expect(classResult.result).toMatchObject({ vnum: 111000 });
    expect(classResult.inventory[0].expiresAt).toBeUndefined();

    const expiredStepStones = Array.from({ length: 4 }, (_, index) => ({ id: `expired-step-${index}`, name: 'Diament', quantity: 1, source: 'server-proto' as const, vnum: 110000, expiresAt: expiredAt }));
    const stepResult = refineDragonSoulStep(expiredStepStones, 'expired-step-0', 20000, () => 0.75);
    expect(stepResult.result).toMatchObject({ vnum: 110100 });
    expect(stepResult.inventory[0].expiresAt).toBeUndefined();

    const validStone = { id: 'valid-stone', name: 'Diament', quantity: 1, source: 'server-proto' as const, vnum: 110000 };
    const expiredBean = { id: 'expired-bean', name: 'Fasola', quantity: 1, source: 'server-proto' as const, vnum: 100300, expiresAt: expiredAt };
    expect(refineDragonSoulStrength([validStone, expiredBean], 'valid-stone', 100300, 10000, () => 0).reason).toBe('missing-material');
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


  it('preserves malformed stone stacks during successful class refinement', () => {
    const malformed = [
      { id: 'fractional', name: 'Nieprawidłowy Diament', quantity: 1.5, source: 'server-proto' as const, vnum: 110000 },
      { id: 'negative', name: 'Nieprawidłowy Diament', quantity: -2, source: 'server-proto' as const, vnum: 110000 }
    ];
    const valid = Array.from({ length: 15 }, (_, index) => ({
      id: `valid-${index}`, name: 'Surowy Diament', quantity: 1,
      source: 'server-proto' as const, vnum: 110000
    }));
    const result = refineDragonSoulGrade([...malformed, ...valid], 'valid-0', 30000, () => 0.75);
    expect(result.result).toMatchObject({ type: 'diamond', grade: 1 });
    expect(result.inventory.find(item => item.id === 'fractional')?.quantity).toBe(1.5);
    expect(result.inventory.find(item => item.id === 'negative')?.quantity).toBe(-2);
    expect(result.inventory.filter(item => item.id.startsWith('valid-'))).toHaveLength(0);
    expect(result.inventory.some(item => item.vnum === 111000)).toBe(true);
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
  it('does not consume modified or timed stones as class/step refinement materials', () => {
    const target = { id: 'target', name: 'Diament', quantity: 1, source: 'server-proto' as const, vnum: 110000, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 10 }] };
    const modified = Array.from({ length: 14 }, (_, index) => ({
      id: 'modified-' + index, name: 'Diament', quantity: 1, source: 'server-proto' as const,
      vnum: 110000, dragonSoulAdditionalApplies: [{ type: 'DODGE', value: 5 }]
    }));
    const result = refineDragonSoulGrade([target, ...modified], 'target', 30_000, () => 0);
    expect(result.reason).toBe('quantity');
    expect(result.inventory).toEqual([target, ...modified]);
  });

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
  it('traktuje kamienie z legacy expiresAt jako permanentne przy ulepszaniu klasy i stopnia', () => {
    const now = Date.now();
    const gradeInventory = Array.from({ length: 15 }, (_, index) => ({
      id: `legacy-grade-${index}`, name: 'Surowy Smoczy Diament', quantity: 1,
      source: 'server-proto' as const, vnum: 110137, expiresAt: now - 1
    }));
    const grade = refineDragonSoulGrade(gradeInventory, 'legacy-grade-0', 30_000, () => 0.75);
    expect(grade.result).toMatchObject({ grade: 1, vnum: 111137 });
    expect(grade.yang).toBe(0);
    expect(grade.inventory).toHaveLength(1);
    expect(grade.inventory[0].expiresAt).toBeUndefined();

    const stepInventory = Array.from({ length: 3 }, (_, index) => ({
      id: `legacy-step-${index}`, name: 'Surowy Smoczy Diament', quantity: 1,
      source: 'server-proto' as const, vnum: 110137, expiresAt: now - 1
    }));
    const step = refineDragonSoulStep(stepInventory, 'legacy-step-0', 30_000, () => 0.96);
    expect(step.result).toMatchObject({ step: 2, vnum: 110237 });
    expect(step.yang).toBe(0);
    expect(step.inventory).toHaveLength(1);
    expect(step.inventory[0].expiresAt).toBeUndefined();
  });

  it('nie pozwala ulepszać już ulepszonego kamienia jako wybranego przedmiotu', () => {
    const refined = [{ id: 'refined', name: 'Diament +1', quantity: 1, source: 'server-proto' as const, vnum: 110137, refineLevel: 1 }];
    const result = refineDragonSoulGrade(refined, 'refined', 30_000, () => 0);
    expect(result.reason).toBe('quantity');
    expect(result.inventory).toEqual(refined);
    expect(result.yang).toBe(30_000);
  });
});
