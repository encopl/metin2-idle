import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { CharacterSave, EquippedItem } from '../database/db';
import { equipmentBonuses } from './idle';
import { equipmentSlotForItem } from '../game/itemRules';

const items: { id: number; type: string; subtype: string; wear: string; values: number[] }[] =
  JSON.parse(readFileSync('public/data/proto_items.json', 'utf8')).records;
const proto = (id: number) => items.find(item => item.id === id)!;

function bonusesFor(id: number, slot: EquippedItem['slot']) {
  const item = proto(id);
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
    expect(equipmentSlotForItem(proto(71153))).toBeNull();
  });
});
