import { describe, expect, it } from 'vitest';
import { blockedClassesByAntiFlag, canClassUseItem, canEquipItemData, formatBlockedClasses, compareItemBonuses, isAvailableItemData, isUnavailableItemVnum, isStackableItem, equipmentSlotForItem, hasUnsupportedTimedEquipmentDuration } from './itemRules';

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

describe('warunki zakładania wyposażenia', () => {
  const sword = { wear: 'WEAR_WEAPON', antiFlag: 'ANTI_MUDANG', limits: [{ type: 'LEVEL', value: 30 }] };

  it('wymaga właściwego slotu, dozwolonej klasy i poziomu', () => {
    expect(canEquipItemData(sword, 'warrior', 30)).toBe(true);
    expect(canEquipItemData(sword, 'warrior', 29)).toBe(false);
    expect(canEquipItemData(sword, 'shaman', 99)).toBe(false);
  });

  it('nie pozwala zakładać przedmiotów użytkowych bez flagi slotu', () => {
    expect(canEquipItemData({ wear: '', limits: [] }, 'warrior', 99)).toBe(false);
    expect(canEquipItemData({ wear: 'WEAR_BODY', limits: [] }, 'ninja', 1)).toBe(true);
  });

  it('mapuje kostiumy i fryzury na osobne sloty bez wymagania WEAR_*', () => {
    const costume = { type: 'ITEM_COSTUME', subtype: 'COSTUME_BODY', wear: 'NONE', antiFlag: 'NONE', limits: [] };
    const hair = { type: 'ITEM_COSTUME', subtype: 'COSTUME_HAIR', wear: 'NONE', antiFlag: 'NONE', limits: [] };
    expect(equipmentSlotForItem(costume)).toBe('costumeBody');
    expect(equipmentSlotForItem(hair)).toBe('costumeHair');
    expect(canEquipItemData(costume, 'warrior', 1)).toBe(true);
    expect(canEquipItemData(hair, 'ninja', 1)).toBe(true);
    expect(equipmentSlotForItem({ type: 'ITEM_COSTUME', subtype: 'COSTUME_WEAPON', wear: 'NONE' })).toBe(null);
    expect(canEquipItemData({ ...costume, limits: [{ type: 'LEVEL', value: 50 }] }, 'warrior', 49)).toBe(false);
    expect(hasUnsupportedTimedEquipmentDuration({ type: 'ITEM_COSTUME', limits: [{ type: 'REAL_TIME', value: 86400 }] })).toBe(true);
    expect(hasUnsupportedTimedEquipmentDuration({ type: 'ITEM_COSTUME', limits: [{ type: 'REAL_TIME_FIRST_USE', value: 2592000 }] })).toBe(true);
    expect(canEquipItemData({ ...costume, limits: [{ type: 'REAL_TIME_FIRST_USE', value: 2592000 }] }, 'warrior', 99)).toBe(false);
    expect(canEquipItemData({ ...costume, limits: [{ type: 'LIMIT_NONE', value: 0 }] }, 'warrior', 99)).toBe(true);
  });

  it('traktuje kostiumy jako nieukładalne w stosy wyposażenie', () => {
    expect(isStackableItem('NONE', 'ITEM_COSTUME', 'NONE')).toBe(false);
  });
});

describe('porównanie bonusów wyposażenia', () => {
  it('pokazuje zysk i stratę względem założonego przedmiotu', () => {
    expect(compareItemBonuses(
      { applies: [{ type: 'APPLY_MAX_HP', value: 150 }, { type: 'APPLY_STR', value: 2 }] },
      { applies: [{ type: 'APPLY_MAX_HP', value: 100 }, { type: 'APPLY_STR', value: 4 }] }
    )).toEqual(['MAX_HP: +50', 'STR: -2']);
  });
  it('pomija nieznane wartości i niezmienione bonusy', () => {
    expect(compareItemBonuses(
      { applies: [{ type: 'APPLY_NONE', value: 0 }, { type: 'APPLY_MAX_HP', value: null }] },
      { applies: [{ type: 'APPLY_MAX_HP', value: 0 }] }
    )).toEqual(['Brak różnic w dodatkowych bonusach.']);
  });
  it('informuje o pustym slocie', () => {
    expect(compareItemBonuses({ applies: [] }, null)).toEqual(['Slot jest pusty — brak przedmiotu do porównania.']);
  });
});

describe('wyłączone przedmioty cofania punktów umiejętności', () => {
  it('blokuje Księgę Zapomnienia po VNUM, typie i nazwie oraz przyszłą Opaskę Zapomnienia', () => {
    expect(isUnavailableItemVnum(70037)).toBe(true);
    expect(isUnavailableItemVnum(70038)).toBe(false);
    expect(isAvailableItemData({ id: 70037, name: 'Księga Zapomnienia', type: 'ITEM_SKILLFORGET' })).toBe(false);
    expect(isAvailableItemData({ id: 70038, name: 'Księga Zapomnienia', type: 'ITEM_USE' })).toBe(false);
    expect(isAvailableItemData({ id: 70039, name: 'Opaska Zapomnienia', type: 'ITEM_USE' })).toBe(false);
    expect(isAvailableItemData({ id: 70040, name: 'Księga Umiejętności', type: 'ITEM_USE' })).toBe(true);
  });
});

describe('stackowanie według flag proto', () => {
  it('respektuje ANTI_STACK niezależnie od kolejności i odstępów flag', () => {
    expect(isStackableItem('NONE')).toBe(true);
    expect(isStackableItem('ANTI_DROP | ANTI_STACK | ANTI_SELL')).toBe(false);
    expect(isStackableItem('ANTI_STACK')).toBe(false);
    expect(isStackableItem(undefined)).toBe(true);
    expect(isStackableItem(null)).toBe(true);
  });

  it('nigdy nie scala broni ani wyposażenia bez flagi ANTI_STACK', () => {
    expect(isStackableItem('ANTI_MUDANG', 'ITEM_WEAPON', 'WEAR_WEAPON')).toBe(false);
    expect(isStackableItem('NONE', 'ITEM_ARMOR', 'WEAR_BODY')).toBe(false);
    expect(isStackableItem('NONE', 'ITEM_USE', 'WEAR_WRIST')).toBe(false);
    expect(isStackableItem('NONE', 'ITEM_USE', 'NONE')).toBe(true);
  });
});
