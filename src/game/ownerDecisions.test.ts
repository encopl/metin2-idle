// Testy decyzji właściciela z 18.12.2026: D3, D4 (w combat.audit.test.ts), D5, Y1, Y2, Y3, Y4 (w idle.test.ts).
// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CharacterSave, MobCombatTarget } from '../database/db';
import { normalizeCharacter } from '../database/save';
import { characterBonuses, simulate } from '../engine/idle';
import { simulateBossFight, startBossFight } from '../engine/bosses';
import { skillsForSpecialization } from './classSkills';
import { initialStatus } from './status';
import { buyShopItem, MP_POTIONS, sellItems, shopBuyPrice, shopSellPrice, type ShopProto } from './shop';
import { drinkMpPotion, mpPotionCount } from './potions';
import { recordLoot, recordSessionKill, recordSessionPotion, removeFromLootSession } from './lootSession';
import { REFINE_STEPS, resolveRefineRecipe } from './refinement';
import { simulateDemonTowerFight, startDemonTower, type DemonTowerMob } from './demonTower';

type ProtoRow = ShopProto & { values: (number | string | null)[] };
const protoRows: ProtoRow[] = JSON.parse(readFileSync('public/data/proto_items.json', 'utf8')).records;
const protoById = new Map(protoRows.map(row => [row.id, row]));

function character(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 'owner', name: 'Właściciel', classId: 'warrior', specializationId: 'body', level: 30, exp: 0, skillPoints: 0,
    skillLevel: 0, skillMastery: 'basic', skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0,
    createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(),
    hp: 1000, maxHp: 1000, mp: 0, maxMp: 1000, status: initialStatus(overrides.classId ?? 'warrior'), statusPoints: 0,
    attack: 50, defense: 10, magicAttack: 40, magicDefense: 10, yang: 0, kills: 0, lastSimulatedAt: 0, totalOfflineSeconds: 0,
    battleLog: [], inventory: [], equipment: {}, expedition: null, autoCombat: true,
    combatState: { enemyHp: 1_000_000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }, ...overrides
  };
}
const dummy = (overrides: Partial<MobCombatTarget> = {}): MobCombatTarget => ({
  id: 101, name: 'Kukła', mobType: 'MONSTER', level: 30, hp: 1_000_000, damageMin: 0, damageMax: 0, defense: 0,
  exp: 10, goldMin: 1, goldMax: 1, battleType: 'SPECIAL', drops: [], ...overrides
});
const allSkills = (spec: string) => Object.fromEntries(skillsForSpecialization(spec).map(skill =>
  [skill.id, { basicPoints: 17, mastery: 'basic' as const, bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 }]));
const potions = (vnum: number, quantity: number) => ({ id: `p-${vnum}`, name: protoById.get(vnum)!.name!, quantity, source: 'server-proto' as const, vnum });

beforeEach(() => { vi.spyOn(Math, 'random').mockReturnValue(0.99); });
afterEach(() => vi.restoreAllMocks());

describe('Y2: sklep NPC — kupno zawsze droższe od sprzedaży', () => {
  it('dla każdego przedmiotu item_proto z ceną kupna cena sprzedaży jest co najwyżej połową ceny kupna', () => {
    let checked = 0;
    for (const row of protoRows) {
      const buy = Number.isSafeInteger(row.shopBuy) ? row.shopBuy as number : 0;
      if (buy <= 0) continue;
      checked++;
      expect(shopSellPrice(row), `${row.id} ${row.name}`).toBeLessThan(buy);
      expect(shopSellPrice(row)).toBeLessThanOrEqual(Math.floor(buy / 2));
    }
    expect(checked).toBeGreaterThan(3000);
    // Przykład z danych źródłowych: Czerwona Mikstura (M) — kupno 30, sprzedaż w item_proto 32.
    expect(shopSellPrice(protoById.get(27001))).toBe(15);
  });

  it('mikstury PE mają ilość PE i cenę z item_proto; sklep sprzedaje tylko je', () => {
    for (const potion of MP_POTIONS) {
      const row = protoById.get(potion.vnum)!;
      expect(row.name).toBe(potion.name);
      expect(row.values[1]).toBe(potion.mp);
      expect(shopBuyPrice(row)).toBe(row.shopBuy);
      expect(shopSellPrice(row)).toBeLessThan(shopBuyPrice(row));
    }
    expect(shopBuyPrice(protoById.get(25040))).toBe(0);
  });

  it('zakup pobiera Yang i dodaje mikstury; brak Yang blokuje zakup', () => {
    const proto = protoById.get(27004)!;
    const bought = buyShopItem(character({ yang: 10_000 }), proto, 10);
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    expect(bought.character.yang).toBe(10_000 - 10 * proto.shopBuy!);
    expect(mpPotionCount(bought.character.inventory, 27004)).toBe(10);
    expect(buyShopItem(character({ yang: proto.shopBuy! - 1 }), proto, 1).ok).toBe(false);
    expect(buyShopItem(character({ yang: 1e9 }), proto, 0).ok).toBe(false);
    expect(buyShopItem(character({ yang: 1e9 }), protoById.get(25040), 1).ok).toBe(false);
  });

  it('kupno i natychmiastowa sprzedaż zawsze kończy się stratą Yang', () => {
    for (const potion of MP_POTIONS) {
      const bought = buyShopItem(character({ yang: 100_000 }), protoById.get(potion.vnum), 10);
      if (!bought.ok) throw new Error(bought.reason);
      const sold = sellItems(bought.character, [{ vnum: potion.vnum, quantity: 10 }], protoById);
      expect(sold.character.yang).toBeLessThan(100_000);
    }
  });

  it('sprzedaż pomija przedmioty fabularne, czasowe, z bonusami alchemii i założone Smocze Kamienie', () => {
    const blessing = { id: 'b', name: 'Zwój Błogosławieństwa', quantity: 3, source: 'server-proto' as const, vnum: 25040 };
    const key = { id: 'k', name: 'Klucz Zin-Bong-In', quantity: 1, source: 'server-proto' as const, vnum: 30304 };
    const timed = { ...blessing, id: 't', expiresAt: 9_999_999_999_999 };
    const c = character({ inventory: [blessing, key, timed] });
    const result = sellItems(c, [{ vnum: 25040, quantity: 10 }, { vnum: 30304, quantity: 1 }], protoById);
    expect(result.sold.get(25040)).toBe(3);
    expect(result.sold.get(30304)).toBeUndefined();
    expect(result.character.yang).toBe(3 * shopSellPrice(protoById.get(25040)));
    expect(result.character.inventory.map(item => item.id).sort()).toEqual(['k', 't']);
  });
});

describe('Y2: podsumowanie łupów sesji walki', () => {
  it('łączy łupy po VNUM i usuwa sprzedane sztuki', () => {
    const drop = (vnum: number, quantity: number) => ({ id: String(vnum), name: `P${vnum}`, quantity, source: 'server-proto' as const, vnum });
    let session = recordLoot(null, [drop(1, 2), drop(2, 1)], 100);
    session = recordLoot(session, [drop(1, 3), { id: 'x', name: 'Bez VNUM', quantity: 1, source: 'game-balance' }], 200);
    expect(session).toEqual({ since: 100, items: [{ vnum: 1, name: 'P1', quantity: 5 }, { vnum: 2, name: 'P2', quantity: 1 }] });
    expect(removeFromLootSession(session, new Map([[1, 5]]))).toEqual({ since: 100, items: [{ vnum: 2, name: 'P2', quantity: 1 }] });
    expect(removeFromLootSession(session, new Map([[1, 5], [2, 1]]))).toBeNull();
  });

  it('walka zapisuje drop w podsumowaniu sesji, także offline', () => {
    const target = dummy({ hp: 10, drops: [{ type: 'drop', killDrop: null, entries: [{ itemVnum: 25040, itemName: 'Zwój Błogosławieństwa', quantity: 1, chanceRaw: 400, extraRaw: [] }] }] });
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const after = simulate(character({ targetMob: target, combatState: { enemyHp: 10, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } }), 60, 60_000);
    expect(after.kills).toBeGreaterThan(0);
    expect(after.lootSession?.items.find(item => item.vnum === 25040)?.quantity).toBeGreaterThan(0);
  });

  it('zapis zachowuje podsumowanie i ustawienie mikstur, a odrzuca błędne wpisy', () => {
    const base = character({ autoMpPotions: false, lootSession: { since: 5, items: [{ vnum: 25040, name: 'Zwój', quantity: 2 }, { vnum: -1, name: 'x', quantity: 1 } as never] } });
    const normalized = normalizeCharacter(JSON.parse(JSON.stringify(base)));
    expect(normalized.autoMpPotions).toBe(false);
    expect(normalized.lootSession).toEqual({ since: 5, items: [{ vnum: 25040, name: 'Zwój', quantity: 2 }] });
    const legacy = normalizeCharacter(JSON.parse(JSON.stringify({ ...base, autoMpPotions: undefined, lootSession: undefined })));
    expect(legacy.autoMpPotions).toBe(true);
    expect(legacy.lootSession).toBeNull();
  });
});

describe('Y1: automatyczne mikstury PE', () => {
  it('wybiera najmniejszą wystarczającą miksturę', () => {
    const c = character({ inventory: [potions(27004, 1), potions(27006, 1)] });
    expect(drinkMpPotion(c, 50, 1000)?.potion.vnum).toBe(27004);
    expect(drinkMpPotion(c, 300, 1000)?.potion.vnum).toBe(27006);
    expect(drinkMpPotion({ ...c, autoMpPotions: false }, 50, 1000)).toBeNull();
  });

  it('gdy gotowej umiejętności brakuje PE, postać pije miksturę i używa umiejętności (polowanie)', () => {
    const clocks = Object.fromEntries(skillsForSpecialization('body').map(skill => [skill.id, 999]));
    const c = character({ skillProgress: allSkills('body'), inventory: [potions(27004, 5)], targetMob: dummy(), combatState: { enemyHp: 1_000_000, playerClock: 2, enemyClock: 0, skillClock: 0, respawn: 0, skillClocks: clocks } });
    const after = simulate(c, 1, 1000);
    expect(mpPotionCount(after.inventory, 27004)).toBe(4);
    expect(after.battleLog.some(event => event.text.startsWith('Użyto umiejętności'))).toBe(true);
    const off = simulate({ ...c, autoMpPotions: false }, 1, 1000);
    expect(mpPotionCount(off.inventory, 27004)).toBe(5);
    expect(off.battleLog.some(event => event.text.startsWith('Użyto umiejętności'))).toBe(false);
  });

  it('działa także w walce z bossem', () => {
    const boss = { id: '9001', name: 'Boss', mobType: 'MONSTER', level: 30, hp: 9_000_000, attack_min: 0, attack_max: 0, defense: 0, exp: 1, yang: 1, battleType: 'SPECIAL', source: { url: 't', page_id: null } };
    const started = startBossFight(character({ skillProgress: allSkills('body'), inventory: [potions(27005, 3)] }), boss, 0);
    const after = simulateBossFight(started, boss, 60, 60_000);
    expect(mpPotionCount(after.inventory, 27005)).toBeLessThan(3);
  });
});

describe('D5: powolna regeneracja PŻ', () => {
  it('odnawia 1% maks. PŻ co 10 s poza walką z bossem; nie w Wieży', () => {
    const c = character({ hp: 500, autoCombat: false });
    const after = simulate(c, 100, 100_000);
    const maxHp = c.maxHp + characterBonuses(c, 0).maxHp;
    expect(after.hp).toBe(500 + 10 * Math.max(1, Math.floor(maxHp / 100)));
    expect(simulate(c, 100, 100_000, { disablePlayerRegeneration: true }).hp).toBe(500);
    expect(simulate(c, 9, 9_000).hp).toBe(500);
  });
});

describe('D3: śmierć w Wieży Demonów kończy walkę', () => {
  it('zwraca porażkę bez zmiany postępu piętra i z odrodzeniem', () => {
    const NOW = 1_000_000_000;
    const killer: DemonTowerMob = { id: 8015, name: 'Metin Twardości', type: 'STONE', level: 50, hp: 1_000_000, damageMin: 100_000, damageMax: 100_000, defense: 0, exp: 10, goldMin: 10, goldMax: 10 };
    const hero = character({ level: 75, hp: 5000, maxHp: 5000, lastSimulatedAt: NOW - 5000, demonTower: startDemonTower(undefined, 75, NOW - 10_000)! });
    const result = simulateDemonTowerFight(hero, [killer], NOW);
    expect(result?.defeated).toBe(true);
    expect(result?.character.hp).toBe(0);
    expect(result?.character.combatState.respawn).toBeGreaterThan(0);
    expect(result?.character.demonTower).toEqual(hero.demonTower);
    expect(result?.character.kills).toBe(hero.kills);
    expect(result?.character.lastSimulatedAt).toBe(hero.lastSimulatedAt);
  });
});

describe('Y3: ulepszanie +0–+9 według tabeli Idle', () => {
  it('bez receptury źródłowej używa tabeli Idle; receptura źródłowa ma pierwszeństwo', () => {
    expect(resolveRefineRecipe([], 101, 0)).toMatchObject({ refineSet: 101, successChance: REFINE_STEPS[0].successChance, yangCost: REFINE_STEPS[0].yangCost, materials: [], idleFallback: true });
    expect(resolveRefineRecipe([], 101, 8)?.yangCost).toBe(200_000);
    expect(resolveRefineRecipe([], 101, 9)).toBeNull();
    expect(resolveRefineRecipe([], null, 0)).toBeNull();
    const imported = { refineSet: 101, successChance: 50, yangCost: 7, materials: [], failurePolicy: 'destroy' as const };
    expect(resolveRefineRecipe([imported], 101, 0)).toBe(imported);
  });
});

describe('bilans sesji walki (Etap 6, 18.12.2026)', () => {
  it('liczy zabicia, EXP, Yang i mikstury; łupy i bilans współistnieją', () => {
    let session = recordSessionKill(null, 100, 20, 50);
    session = recordSessionKill(session, 50, 5, 60);
    session = recordSessionPotion(session, 27006, 70);
    session = recordSessionPotion(session, 27006, 80);
    session = recordLoot(session, [{ id: 'd', name: 'P1', quantity: 1, source: 'server-proto', vnum: 1 }], 90)!;
    expect(session).toEqual({ since: 50, items: [{ vnum: 1, name: 'P1', quantity: 1 }], stats: { kills: 2, exp: 150, yang: 25, mpPotions: [{ vnum: 27006, count: 2 }] } });
    expect(removeFromLootSession(session, new Map([[1, 1]]))).toBeNull();
  });

  it('polowanie zapisuje zabicia i wypite mikstury w bilansie sesji', () => {
    const clocks = Object.fromEntries(skillsForSpecialization('body').map(skill => [skill.id, 999]));
    const c = character({ skillProgress: allSkills('body'), inventory: [potions(27004, 5)], targetMob: dummy({ hp: 10 }), combatState: { enemyHp: 10, playerClock: 2, enemyClock: 0, skillClock: 0, respawn: 0, skillClocks: clocks } });
    const after = simulate(c, 30, 30_000);
    const stats = after.lootSession?.stats;
    expect(after.kills).toBeGreaterThan(0);
    expect(stats?.kills).toBe(after.kills);
    expect(stats?.exp).toBe(after.kills * dummy().exp!);
    expect(stats?.mpPotions).toEqual([{ vnum: 27004, count: 5 - mpPotionCount(after.inventory, 27004) }]);
    expect(stats!.mpPotions[0].count).toBeGreaterThan(0);
  });

  it('zapis zachowuje bilans i odrzuca błędne wartości; sama statystyka bez łupów jest poprawną sesją', () => {
    const base = character({ lootSession: { since: 5, items: [], stats: { kills: 3, exp: 90, yang: -7 as never, mpPotions: [{ vnum: 27004, count: 2 }, { vnum: 0, count: 1 }] } } });
    const normalized = normalizeCharacter(JSON.parse(JSON.stringify(base)));
    expect(normalized.lootSession).toEqual({ since: 5, items: [], stats: { kills: 3, exp: 90, yang: 0, mpPotions: [{ vnum: 27004, count: 2 }] } });
  });
});
