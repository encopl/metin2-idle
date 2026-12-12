import { describe, expect, it } from 'vitest';
import { specializationBonuses, SPECIALIZATION_BONUSES } from './specializationRules';

describe('premie specjalizacji', () => {
  it('definiuje premie dla wszystkich ośmiu specjalizacji', () => {
    expect(Object.keys(SPECIALIZATION_BONUSES)).toHaveLength(8);
    for (const bonus of Object.values(SPECIALIZATION_BONUSES)) {
      expect(bonus.attack).toBeGreaterThanOrEqual(0);
      expect(bonus.defense).toBeGreaterThanOrEqual(0);
      expect(bonus.maxHp).toBeGreaterThanOrEqual(0);
    }
  });

  it('zwraca premię zgodną z wybraną specjalizacją', () => {
    expect(specializationBonuses({ specializationId: 'body' })).toMatchObject({ attack: 3, defense: 0, maxHp: 0 });
    expect(specializationBonuses({ specializationId: 'mental' })).toMatchObject({ attack: 0, defense: 3, maxHp: 0 });
    expect(specializationBonuses({ specializationId: 'healer' })).toMatchObject({ attack: 0, defense: 2, maxHp: 25 });
  });

  it('bezpiecznie obsługuje nieznaną specjalizację', () => {
    expect(specializationBonuses({ specializationId: 'unknown' })).toMatchObject({ attack: 0, defense: 0, maxHp: 0 });
  });
});
