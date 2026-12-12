import { describe, expect, it } from 'vitest';
import { blockedClassesByAntiFlag, canClassUseItem, formatBlockedClasses } from './itemRules';

describe('ograniczenia klas przedmiotów z antiFlag', () => {
  it('mapuje flagi profesji na klasy gry', () => {
    expect(blockedClassesByAntiFlag('ANTI_MUDANG')).toEqual(['shaman']);
    expect(blockedClassesByAntiFlag('ANTI_MUSA | ANTI_ASSASSIN')).toEqual(['warrior', 'ninja']);
  });

  it('pozwala używać przedmiotu klasom, których flaga nie blokuje', () => {
    expect(canClassUseItem('ANTI_MUDANG', 'warrior')).toBe(true);
    expect(canClassUseItem('ANTI_MUDANG', 'shaman')).toBe(false);
    expect(canClassUseItem('NONE', 'shaman')).toBe(true);
    expect(canClassUseItem(undefined, 'ninja')).toBe(true);
  });

  it('formatuje nazwy klas zablokowanych w katalogu', () => {
    expect(formatBlockedClasses('ANTI_MUSA | ANTI_SURA')).toBe('Wojownik, Sura');
    expect(formatBlockedClasses('NONE')).toBe('');
  });
});
