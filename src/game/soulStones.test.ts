// Decyzja D5 (18.12.2026): Kamienie Duszy można osadzać w broni i zbrojach.
// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CharacterSave, InventoryEntry } from '../database/db';
import { normalizeCharacter } from '../database/save';
import { equipmentBonuses } from '../engine/idle';
import { copyRefinementMetadata } from './refineRecipes';
import { isSellableEntry } from './shop';
import { initialStatus } from './status';
import { rollSoulStoneDrop, SOUL_STONE_DROP_KINDS } from './questItemDrops';
import { itemSocketKind, socketCapacity, socketSoulStone, soulStoneSocketKind, type SoulStoneProto } from './soulStones';

const protos: SoulStoneProto[] = JSON.parse(readFileSync('public/data/proto_items.json', 'utf8') as string).records;
const protoById = new Map(protos.map(proto => [proto.id, proto]));
const SWORD = protos.find(proto => proto.type === 'ITEM_WEAPON' && proto.subtype === 'WEAPON_SWORD' && proto.sockets === 3)!;
const BODY = protos.find(proto => proto.type === 'ITEM_ARMOR' && proto.subtype === 'ARMOR_BODY' && proto.sockets === 3)!;
const HELMET = protos.find(proto => proto.type === 'ITEM_ARMOR' && proto.subtype === 'ARMOR_HEAD')!;
const PENETRATE_PLUS_3 = 28330;
const DEFENSE_PLUS_4 = 28442;

const entry = (id: string, vnum: number, quantity = 1, extra: Partial<InventoryEntry> = {}): InventoryEntry =>
  ({ id, name: protoById.get(vnum)?.name ?? `#${vnum}`, quantity, source: 'server-proto', vnum, refineLevel: 0, ...extra });

describe('Kamienie Duszy — dane', () => {
  it('kamienie broni pasują do broni, kamienie zbroi do zbroi; hełm nie ma gniazd', () => {
    expect(soulStoneSocketKind(protoById.get(PENETRATE_PLUS_3))).toBe('weapon');
    expect(soulStoneSocketKind(protoById.get(DEFENSE_PLUS_4))).toBe('body');
    expect(itemSocketKind(SWORD)).toBe('weapon');
    expect(itemSocketKind(BODY)).toBe('body');
    expect(socketCapacity(SWORD)).toBe(3);
    expect(socketCapacity(HELMET)).toBe(0);
    expect(soulStoneSocketKind(SWORD)).toBeNull();
  });
});

describe('osadzanie', () => {
  it('zużywa dokładnie jeden kamień i zapisuje gniazdo w broni z plecaka', () => {
    const inventory = [entry('stone', PENETRATE_PLUS_3, 3), entry('sword', SWORD.id)];
    const result = socketSoulStone({ inventory, equipment: {}, stoneEntryId: 'stone', target: { kind: 'inventory', entryId: 'sword' }, protoById });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.inventory.find(item => item.id === 'stone')?.quantity).toBe(2);
    expect(result.inventory.find(item => item.id === 'sword')?.sockets).toEqual([{ vnum: PENETRATE_PLUS_3, name: 'Kamień Duszy Penetr.+3', applies: [{ type: 'APPLY_PENETRATE_PCT', value: 5 }] }]);
  });

  it('nie pozwala przekroczyć liczby gniazd ani osadzić kamienia w złym rodzaju przedmiotu', () => {
    let inventory = [entry('stone', PENETRATE_PLUS_3, 5), entry('sword', SWORD.id), entry('armor', BODY.id), entry('helmet', HELMET.id)];
    for (let i = 0; i < 3; i++) {
      const result = socketSoulStone({ inventory, equipment: {}, stoneEntryId: 'stone', target: { kind: 'inventory', entryId: 'sword' }, protoById });
      expect(result.ok).toBe(true);
      if (result.ok) inventory = result.inventory;
    }
    expect(socketSoulStone({ inventory, equipment: {}, stoneEntryId: 'stone', target: { kind: 'inventory', entryId: 'sword' }, protoById })).toEqual({ ok: false, reason: 'full' });
    expect(socketSoulStone({ inventory, equipment: {}, stoneEntryId: 'stone', target: { kind: 'inventory', entryId: 'armor' }, protoById })).toEqual({ ok: false, reason: 'wrong-kind' });
    expect(socketSoulStone({ inventory, equipment: {}, stoneEntryId: 'stone', target: { kind: 'inventory', entryId: 'helmet' }, protoById })).toEqual({ ok: false, reason: 'no-sockets' });
    expect(inventory.find(item => item.id === 'stone')?.quantity).toBe(2);
  });

  it('kamień w założonej zbroi od razu daje bonus, a gniazdo przechodzi przez ulepszenie', () => {
    const equipped = { vnum: BODY.id, name: BODY.name ?? 'Zbroja', slot: 'body' as const, refineLevel: 0, applies: [], values: [0, 10, 0, 0, 0, 0] };
    const character = {
      id: 'c', name: 'C', classId: 'warrior', specializationId: 'body', level: 50, exp: 0, skillPoints: 0, skillLevel: 0, skillMastery: 'basic',
      skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0, createdAt: '', updatedAt: '', hp: 100, maxHp: 100, mp: 10, maxMp: 10,
      status: initialStatus('warrior'), statusPoints: 0, attack: 10, defense: 5, magicAttack: 1, magicDefense: 1, yang: 0, kills: 0,
      lastSimulatedAt: 0, totalOfflineSeconds: 0, battleLog: [], inventory: [entry('def', DEFENSE_PLUS_4)], equipment: { body: equipped },
      expedition: null, autoCombat: true, combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
    } as CharacterSave;
    const before = equipmentBonuses(character, 0).defense;
    const result = socketSoulStone({ inventory: character.inventory, equipment: character.equipment, stoneEntryId: 'def', target: { kind: 'equipment', slot: 'body' }, protoById });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.inventory).toEqual([]);
    expect(equipmentBonuses({ ...character, inventory: result.inventory, equipment: result.equipment }, 0).defense).toBe(before + 15);
    expect(copyRefinementMetadata({ sockets: result.equipment.body!.sockets }).sockets).toEqual(result.equipment.body!.sockets);
  });

  it('osadzenie w jednej sztuce ze stosu tworzy osobny przedmiot', () => {
    const result = socketSoulStone({ inventory: [entry('stone', PENETRATE_PLUS_3), entry('swords', SWORD.id, 2)], equipment: {}, stoneEntryId: 'stone', target: { kind: 'inventory', entryId: 'swords' }, protoById });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.inventory.find(item => item.id === 'swords')).toMatchObject({ quantity: 1 });
    expect(result.inventory.find(item => item.id === 'swords')?.sockets).toBeUndefined();
    expect(result.inventory.filter(item => item.sockets?.length)).toHaveLength(1);
  });
});

describe('zapis i sprzedaż', () => {
  const base = {
    id: 'old', name: 'Postać', classId: 'warrior', specializationId: 'body', level: 50, exp: 0, hp: 100, maxHp: 100, mp: 50, maxMp: 50,
    attack: 10, defense: 5, yang: 0, kills: 0, lastSimulatedAt: 0, totalOfflineSeconds: 0, battleLog: [], autoCombat: true,
    combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }, createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString()
  };
  const stone = { vnum: PENETRATE_PLUS_3, name: 'Kamień Duszy Penetr.+3', applies: [{ type: 'APPLY_PENETRATE_PCT', value: 5 }] };

  it('import zachowuje poprawne gniazda i odrzuca fałszywe kamienie oraz nadmiar', () => {
    const c = normalizeCharacter({ ...base, inventory: [{ ...entry('sword', SWORD.id), sockets: [stone, { vnum: 12345, name: 'Fałszywy', applies: [] }, stone, stone, stone] }] });
    expect(c.inventory[0].sockets).toEqual([stone, stone, stone]);
    const old = normalizeCharacter({ ...base, inventory: [entry('sword', SWORD.id)] });
    expect(old.inventory[0].sockets).toBeUndefined();
  });

  it('przedmiot z osadzonymi kamieniami można normalnie sprzedać', () => {
    expect(isSellableEntry({}, { ...entry('sword', SWORD.id), sockets: [stone] })).toBe(true);
    expect(isSellableEntry({}, entry('sword', SWORD.id))).toBe(true);
  });
});

describe('drop Kamieni Duszy bez rodzajów bez efektu', () => {
  it('z Metinów wypada tylko 7 rodzajów z działającym bonusem', () => {
    expect(SOUL_STONE_DROP_KINDS.map(kind => kind.name)).toEqual(['Kamień Duszy Penetr.', 'Kamień Duszy Śmierci', 'Kamień Duszy Potwora', 'Kamień Duszy Uchylenia', 'Kamień Duszy Uniku', 'Kamień Duszy Magii', 'Kamień Duszy Obrony']);
    const names = new Set<string>();
    for (let i = 0; i < 70; i++) {
      const rolls = [0, i / 70, 0.5];
      names.add(rollSoulStoneDrop({ mobType: 'STONE', level: 30 }, () => rolls.shift()!)!.name.replace(/\+\d$/, ''));
    }
    expect([...names].sort()).toEqual(SOUL_STONE_DROP_KINDS.map(kind => kind.name).sort());
  });
});
