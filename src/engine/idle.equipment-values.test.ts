import { describe, expect, it } from 'vitest';
import type { CharacterSave, EquippedItem } from '../database/db';
import { equipmentBonuses } from './idle';
import { equipmentSlotForItem } from '../game/itemRules';

// Values copied from public/data/proto_items.json; scripts/validate-equipment-values
// checks that they still match the source rows.
const items: Record<number, { subtype: string; values: number[] }> = {
  180: { subtype: 'WEAPON_SWORD', values: [0, 0, 0, 100, 140, 0] },
  189: { subtype: 'WEAPON_SWORD', values: [0, 0, 0, 100, 140, 137] },
  11290: { subtype: 'ARMOR_BODY', values: [0, 90, 0, 12, 0, 0] },
  11299: { subtype: 'ARMOR_BODY', values: [0, 90, 0, 12, 0, 27] },
  29101: { subtype: '0', values: [10, 1, 6000, 100, 29101, 0] }
};

function bonusesFor(id: number, slot: EquippedItem['slot']) {
  const item = items[id];
  const character = {
    classId: 'warrior', specializationId: 'body', status: { str: 1, dex: 1, int: 1, vit: 1 },
    equipment: { [slot]: { vnum: id, name: 'x', slot, weaponType: slot === 'weapon' ? item.subtype : undefined, applies: [], values: item.values } }
  } as unknown as CharacterSave;
  return equipmentBonuses(character);
}

describe('wartości przedmiotów z item_proto', () => {
  it('ulepszenie broni zwiększa atak o premię values[5] (Zatruty miecz)', () => {
    expect(bonusesFor(180, 'weapon').attack).toBe(120);
    expect(bonusesFor(189, 'weapon').attack).toBe(120 + 137);
  });

  it('ulepszenie zbroi zwiększa obronę o premię values[5]', () => {
    expect(bonusesFor(11299, 'body').defense).toBe(bonusesFor(11290, 'body').defense + 27);
  });

  it('kilof nie daje ataku, a mikstury nie są wyposażeniem', () => {
    expect(bonusesFor(29101, 'weapon').attack).toBe(0);
    expect(equipmentSlotForItem({ type: 'ITEM_USE', wear: 'WEAR_SHIELD' })).toBeNull();
  });
});
