// Testy regresyjne audytu endgame i wyposażenia (grudzień 2026).
// Każdy test odpowiada błędowi opisanemu w docs/endgame-progression-audit-2026-12.md (sekcja „Naprawione błędy”).
// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BossRecord, CharacterSave, EquippedItem, InventoryEntry } from '../database/db';
import { bossRaceDamageBonus, simulateBossFight, startBossFight } from './bosses';
import { activeEquippedItems, characterBonuses, mobRaceDamageBonus } from './idle';
import { canEquipItemData, equipmentSlotForItem, effectiveWearFlags } from '../game/itemRules';
import { demonTowerSmithForItem } from '../game/demonTower';
import { sellItems, type ShopProto } from '../game/shop';
import { initialStatus } from '../game/status';

type Proto = { id: number; name: string | null; type: string; subtype: string; wear?: string; antiFlag?: string; refine: number | null; refineSet: number | null; limits: { type: string; value: number | string | null }[]; shopBuy?: number | null; shopSell?: number | null };
const protos: Proto[] = JSON.parse(readFileSync('public/data/proto_items.json', 'utf8')).records;

function character(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 'audit', name: 'Audyt', classId: 'warrior', specializationId: 'body', level: 30, exp: 0, skillPoints: 0,
    skillLevel: 0, skillMastery: 'basic', skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0,
    createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(),
    hp: 100_000, maxHp: 100_000, mp: 100, maxMp: 100, status: initialStatus('warrior'), statusPoints: 0,
    attack: 50, defense: 10, magicAttack: 40, magicDefense: 10, yang: 0, kills: 0, lastSimulatedAt: 0, totalOfflineSeconds: 0,
    battleLog: [], inventory: [], equipment: {}, expedition: null, autoCombat: true,
    combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 },
    ...overrides
  };
}

beforeEach(() => { vi.spyOn(Math, 'random').mockReturnValue(0.99); });
afterEach(() => vi.restoreAllMocks());

describe('tarcze (ARMOR_SHIELD z flagą WEAR_UNIQUE w item_proto)', () => {
  const shields = protos.filter(item => item.type === 'ITEM_ARMOR' && item.subtype === 'ARMOR_SHIELD');

  it('każda tarcza z item_proto trafia do slotu tarczy', () => {
    expect(shields.length).toBeGreaterThan(100);
    expect(shields.every(item => item.wear === 'WEAR_UNIQUE')).toBe(true); // dane źródłowe pozostają bez zmian
    for (const shield of shields) expect(equipmentSlotForItem(shield)).toBe('shield');
  });

  it('wojownik może założyć Bojową Tarczę+0 (poziom 0), a wymagania poziomu nadal obowiązują', () => {
    const basic = shields.find(item => item.name === 'Bojowa Tarcza+0')!;
    expect(canEquipItemData(basic, 'warrior', 1)).toBe(true);
    const high = shields.find(item => (item.limits.find(limit => limit.type === 'LEVEL')?.value as number) >= 61)!;
    expect(canEquipItemData(high, 'warrior', 30)).toBe(false);
  });

  it('inne przedmioty z WEAR_UNIQUE nie trafiają do slotu tarczy', () => {
    const others = protos.filter(item => item.wear === 'WEAR_UNIQUE' && item.subtype !== 'ARMOR_SHIELD');
    for (const item of others) expect(equipmentSlotForItem(item)).not.toBe('shield');
    expect(effectiveWearFlags({ type: 'ITEM_UNIQUE', subtype: 'X', wear: 'WEAR_UNIQUE' })).toEqual(['WEAR_UNIQUE']);
  });

  it('Płatnerz Wieży Demonów przyjmuje tarczę, Jubiler nie', () => {
    const shield = shields.find(item => item.name === 'Bojowa Tarcza+0')!;
    expect(demonTowerSmithForItem('armorer', shield)).toBe(true);
    expect(demonTowerSmithForItem('jeweler', shield)).toBe(false);
  });
});

describe('sprzedaż przedmiotu z osadzonymi Kamieniami Duszy', () => {
  const sword = protos.find(item => item.name === 'Miecz+0')!;
  const protoById = new Map<number, ShopProto>([[sword.id, { ...sword, shopBuy: 1000, shopSell: 100 }]]);
  const stone = { vnum: 28037, name: 'Kamień Duszy Potwora+0', applies: [{ type: 'APPLY_ATTBONUS_MONSTER', value: 1 }] };
  const socketed: InventoryEntry = { id: 'with-stones', name: 'Miecz+0', quantity: 1, source: 'server-proto', vnum: sword.id, sockets: [stone] };
  const plain: InventoryEntry = { id: 'plain', name: 'Miecz+0', quantity: 1, source: 'server-proto', vnum: sword.id };

  it('przycisk przy przedmiocie sprzedaje dokładnie tę sztukę', () => {
    const c = character({ inventory: [socketed, plain] });
    const sold = sellItems(c, [{ vnum: sword.id, quantity: 1, entryId: 'plain' }], protoById);
    expect(sold.character.inventory.map(entry => entry.id)).toEqual(['with-stones']);
    const soldStones = sellItems(c, [{ vnum: sword.id, quantity: 1, entryId: 'with-stones' }], protoById);
    expect(soldStones.character.inventory.map(entry => entry.id)).toEqual(['plain']);
    expect(soldStones.yang).toBe(100); // sprzedaż z kamieniami działa normalnie (decyzja 18.12)
  });

  it('sprzedaż według VNUM (podsumowanie łupów) najpierw bierze sztukę bez kamieni', () => {
    const c = character({ inventory: [socketed, plain] });
    const sold = sellItems(c, [{ vnum: sword.id, quantity: 1 }], protoById);
    expect(sold.character.inventory.map(entry => entry.id)).toEqual(['with-stones']);
  });

  it('nieznany identyfikator nie sprzedaje niczego', () => {
    const c = character({ inventory: [socketed, plain] });
    const sold = sellItems(c, [{ vnum: sword.id, quantity: 1, entryId: 'missing' }], protoById);
    expect(sold.yang).toBe(0);
    expect(sold.character.inventory).toHaveLength(2);
  });
});

describe('przedmioty czasowe w walce z bossem', () => {
  const boss: BossRecord = {
    id: '9101', name: 'Boss testowy', mobType: 'MONSTER', level: 30, hp: 9_000_000, attack_min: 0, attack_max: 0,
    defense: 0, exp: 100, yang: 10, battleType: 'SPECIAL', raceBonus: 'APPLY_ATTBONUS_DEVIL', source: { url: 'test', page_id: null }
  };
  const costume: EquippedItem = {
    vnum: 45001, name: 'Kostium testowy', slot: 'costumeHair', expiresAt: 10_000, values: [],
    applies: [{ type: 'APPLY_ATTBONUS_MONSTER', value: 20 }, { type: 'APPLY_SKILL_DAMAGE_BONUS', value: 15 }]
  };

  it('wygasły kostium znika w swojej sekundzie i nie daje już premii przeciw bossowi', () => {
    const start = startBossFight(character({ equipment: { costumeHair: costume } }), boss, 0);
    expect(bossRaceDamageBonus(start, boss, 5_000)).toBe(20);
    const after = simulateBossFight(start, boss, 60, 60_000);
    expect(after.activeBossFight).not.toBeNull();
    expect(after.equipment?.costumeHair).toBeNull();
    expect(after.battleLog.some(event => event.text === 'Wygasł czasowy przedmiot: Kostium testowy.')).toBe(true);
    expect(bossRaceDamageBonus(after, boss, 60_000)).toBe(0);
    expect(start.equipment?.costumeHair).toBe(costume); // zapis wejściowy niezmieniony
  });

  it('sumy premii z ekwipunku pomijają wygasłe przedmioty także poza pętlą walki', () => {
    const c = character({ equipment: { costumeHair: costume } });
    expect(activeEquippedItems(c, 5_000)).toHaveLength(1);
    expect(activeEquippedItems(c, 10_000)).toHaveLength(0);
    expect(characterBonuses(c, 5_000).skillDamageBonusPercent).toBe(15);
    expect(characterBonuses(c, 10_000).skillDamageBonusPercent).toBe(0);
    expect(mobRaceDamageBonus(c, { raceBonus: 'APPLY_ATTBONUS_DEVIL' }, 10_000)).toBe(0);
  });
});
