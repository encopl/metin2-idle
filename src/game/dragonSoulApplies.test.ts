import { describe, expect, it } from 'vitest';
import {
  DRAGON_SOUL_ADDITIONAL_APPLIES,
  DRAGON_SOUL_ADDITIONAL_APPLY_MIN,
  DRAGON_SOUL_ADDITIONAL_APPLY_MAX,
  rollDragonSoulAdditionalApplies
} from './dragonSoulApplies';

describe('liczba bonusów dodatkowych Smoczych Kamieni', () => {
  it('odtwarza basis + add_min/add_max z dragon_soul_table.txt dla jakości 0–3', () => {
    expect(DRAGON_SOUL_ADDITIONAL_APPLY_MIN).toEqual([1, 1, 1, 2, 2]);
    expect(DRAGON_SOUL_ADDITIONAL_APPLY_MAX).toEqual([1, 2, 3, 4, 5]);
  });

  it('zawsze nadaje co najmniej bazową liczbę bonusów dla jakości 0–3', () => {
    for (let grade = 0; grade < 4; grade++) {
      const result = rollDragonSoulAdditionalApplies('diamond', grade, () => 0);
      expect(result).toHaveLength(DRAGON_SOUL_ADDITIONAL_APPLY_MIN[grade]);
      expect(new Set(result.map(apply => apply.type)).size).toBe(result.length);
    }
  });

  it('losuje górną granicę liczby bonusów dla jakości 1–3 bez duplikatów', () => {
    for (let grade = 1; grade < 4; grade++) {
      const result = rollDragonSoulAdditionalApplies('sapphire', grade, () => 0.999999);
      expect(result).toHaveLength(DRAGON_SOUL_ADDITIONAL_APPLY_MAX[grade]);
      expect(new Set(result.map(apply => apply.type)).size).toBe(result.length);
    }
  });

  it('zachowuje autorską regułę pełnego zestawu bonusów dla jakości legendarnej', () => {
    for (const type of Object.keys(DRAGON_SOUL_ADDITIONAL_APPLIES) as (keyof typeof DRAGON_SOUL_ADDITIONAL_APPLIES)[]) {
      const result = rollDragonSoulAdditionalApplies(type, 4, () => {
        throw new Error('jakość legendarna nie wymaga losowania');
      });
      expect(result).toEqual(DRAGON_SOUL_ADDITIONAL_APPLIES[type]);
    }
  });

  it('odrzuca nieprawidłowe losowanie bez częściowego przyznania bonusów', () => {
    const rolls = [0.999, Number.NaN];
    const result = rollDragonSoulAdditionalApplies('ruby', 3, () => rolls.shift() ?? 0);
    expect(result).toEqual([]);
  });
});
