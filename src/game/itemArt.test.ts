// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { itemArtKind, itemArtPalette, itemRarity, itemTooltipFacts, type ItemArtProto } from './itemArt';

const protos: ItemArtProto[] = JSON.parse(readFileSync('public/data/proto_items.json', 'utf8') as string).records;
const byId = new Map(protos.map(proto => [proto.id!, proto]));

describe('autorskie ikony przedmiotów', () => {
  it('przypisuje grafikę według typu item_proto', () => {
    expect(itemArtKind(byId.get(10))).toBe('sword');
    expect(itemArtKind(byId.get(11200))).toBe('armor');
    expect(itemArtKind(byId.get(28330))).toBe('soulstone');
    expect(itemArtKind({ name: 'Czerwona Mikstura(Ś)', type: 'ITEM_USE', subtype: 'USE_POTION' })).toBe('potion');
    expect(itemArtKind({ name: 'Zwój Błogosławieństwa', type: 'ITEM_USE', subtype: 'USE_TUNING' })).toBe('scroll');
    expect(itemArtKind({ name: 'Szkatułka', type: 'ITEM_GIFTBOX' })).toBe('chest');
    expect(itemArtKind(undefined, 'Nieznany')).toBe('unknown');
  });

  it('każdy przedmiot z broni i zbroi dostaje grafikę inną niż „nieznany”', () => {
    for (const proto of protos.filter(row => row.type === 'ITEM_WEAPON' || row.type === 'ITEM_ARMOR')) expect(itemArtKind(proto), String(proto.id)).not.toBe('unknown');
  });

  it('kolor mikstury wynika z nazwy, a broń ma stały kolor dla VNUM', () => {
    expect(itemArtPalette({ name: 'Niebieska Mikstura(M)' }).main).toBe('#2f63c9');
    expect(itemArtPalette(byId.get(10))).toEqual(itemArtPalette(byId.get(10)));
  });

  it('ranga ramki: +4 niepospolity, +7 rzadki, +9 epicki, przedmioty fabularne osobno', () => {
    expect(itemRarity(byId.get(10), 0).id).toBe('common');
    expect(itemRarity(byId.get(10), 6).label).toBe('Niepospolity');
    expect(itemRarity(byId.get(10), 7).id).toBe('rare');
    expect(itemRarity(byId.get(10), 9).id).toBe('epic');
    expect(itemRarity({ type: 'ITEM_QUEST' }).id).toBe('quest');
  });

  it('okienko pokazuje poziom, „Do ubrania” i dozwolone klasy', () => {
    const facts = itemTooltipFacts({ type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD', antiFlag: 'ANTI_MUDANG', limits: [{ type: 'LEVEL', value: 65 }] });
    expect(facts).toEqual(['Od poziomu: 65', '[ Do ubrania ]', 'Wojownik Ninja Sura']);
    expect(itemTooltipFacts({ type: 'ITEM_USE', limits: [] })).toEqual([]);
  });
});
