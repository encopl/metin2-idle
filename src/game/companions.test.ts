import { describe, expect, it } from 'vitest';
import { COMPANIONS, PET_CHEST_TOTAL_DROP_CHANCE, companionForId, rollCompanion } from './companions';

describe('kompani', () => {
  it('ma jawne, sumujące się szanse na skrzynię', () => {
    expect(COMPANIONS.map(pet => pet.dropChance)).toEqual([0.10, 0.05, 0.01]);
    expect(PET_CHEST_TOTAL_DROP_CHANCE).toBeCloseTo(0.16);
  });

  it('losuje Boczusia, Fenka i Mini Azraela z właściwych przedziałów', () => {
    expect(rollCompanion(0)).toMatchObject({ id: 'boczus', name: 'Boczuś' });
    expect(rollCompanion(0.0999)?.id).toBe('boczus');
    expect(rollCompanion(0.10)?.id).toBe('fenek');
    expect(rollCompanion(0.1499)?.id).toBe('fenek');
    expect(rollCompanion(0.15)?.id).toBe('mini-azrael');
    expect(rollCompanion(0.1599)?.id).toBe('mini-azrael');
    expect(rollCompanion(0.16)).toBeNull();
  });

  it('odrzuca nieprawidłowe wyniki losowania', () => {
    expect(rollCompanion(-0.01)).toBeNull();
    expect(rollCompanion(1)).toBeNull();
    expect(rollCompanion(Number.NaN)).toBeNull();
    expect(rollCompanion(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('wyszukuje definicje po stabilnym ID', () => {
    expect(companionForId('mini-azrael')?.monsterDamagePercent).toBe(20);
    expect(companionForId('unknown')).toBeUndefined();
  });
});
