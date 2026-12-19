// Testy decyzji właściciela z 18.12.2026 (Etap 8): P3 (podwójny EXP z przedmiotów), Y5 (automatyczne mikstury PŻ
// z progiem z suwaka), B1 (moc ataku bossów skalibrowana na wyposażenie +7). S1-W: bez zmian (decyzja właściciela).
// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BossRecord, CharacterSave, EquippedItem } from '../database/db';
import { normalizeCharacter } from '../database/save';
import { autoDrinkHpPotion, expDoubleChance, rollMonsterExp } from '../engine/idle';
import { BOSS_HEAL_RATIO, bossFightHeal, bossPowerAttack, bossPoisonTick, enrichBossesWithProto, isBossCombatDataValid, simulateBossFight, soloBossIncomingDamage, startBossFight } from '../engine/bosses';
import { BOSS_POWER, bossPowerMultiplier, DEFAULT_BOSS_POWER } from './bossPower';
import { DEFAULT_HP_POTION_THRESHOLD, drinkHpPotion, HP_POTIONS, hpPotionThreshold, mpPotionCount } from './potions';
import { shopBuyPrice, SHOP_ITEM_VNUMS, type ShopProto } from './shop';
import { initialStatus } from './status';

const protoRows: (ShopProto & { values: number[]; applies: { type: string; value: number }[] })[] = JSON.parse(readFileSync('public/data/proto_items.json', 'utf8')).records;
const protoById = new Map(protoRows.map(row => [row.id, row]));

function character(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 'owner', name: 'Właściciel', classId: 'warrior', specializationId: 'body', level: 30, exp: 0, skillPoints: 0,
    skillLevel: 0, skillMastery: 'basic', skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0,
    createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(),
    hp: 1000, maxHp: 1000, mp: 0, maxMp: 1000, status: { vit: 0, int: 0, str: 0, dex: 0 }, statusPoints: 0,
    attack: 50, defense: 10, magicAttack: 40, magicDefense: 10, yang: 0, kills: 0, lastSimulatedAt: 0, totalOfflineSeconds: 0,
    battleLog: [], inventory: [], equipment: {}, expedition: null, autoCombat: true,
    combatState: { enemyHp: 1_000_000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }, ...overrides
  };
}
const fromProto = (vnum: number, slot: EquippedItem['slot']): EquippedItem => {
  const row = protoById.get(vnum)!;
  return { vnum, name: row.name!, slot, applies: row.applies.filter(apply => apply.type !== 'APPLY_NONE'), values: row.values };
};
const redPotions = (vnum: number, quantity: number) => ({ id: `hp-${vnum}`, name: protoById.get(vnum)!.name!, quantity, source: 'server-proto' as const, vnum });

afterEach(() => vi.restoreAllMocks());

describe('P3 — APPLY_EXP_DOUBLE_BONUS', () => {
  it('sumuje szansę z założonych przedmiotów item_proto (Pas Mądrości+9 5%, Jadeitowe Buty+9 5%)', () => {
    const c = character({ equipment: { belt: fromProto(18039, 'belt'), boots: fromProto(15149, 'boots') } });
    expect(expDoubleChance(c, 0)).toBe(10);
    expect(expDoubleChance(character(), 0)).toBe(0);
  });

  it('podwaja EXP potwora przy udanym rzucie, limit 100%', () => {
    const c = character({ equipment: { belt: fromProto(18039, 'belt') } });
    expect(rollMonsterExp(c, 1000, 0, () => 0.04)).toEqual({ exp: 2000, doubled: true });
    expect(rollMonsterExp(c, 1000, 0, () => 0.05)).toEqual({ exp: 1000, doubled: false });
    expect(rollMonsterExp(character(), 1000, 0, () => 0)).toEqual({ exp: 1000, doubled: false });
    const stacked = character({ equipment: { weapon: { ...fromProto(2189, 'weapon'), applies: [{ type: 'APPLY_EXP_DOUBLE_BONUS', value: 500 }] } } });
    expect(expDoubleChance(stacked, 0)).toBe(100);
  });
});

describe('Y5 — automatyczne mikstury PŻ', () => {
  it('Czerwone Mikstury z item_proto (values[0]) są w sklepie NPC', () => {
    for (const potion of HP_POTIONS) {
      expect(protoById.get(potion.vnum)!.values[0]).toBe(potion.hp);
      expect(SHOP_ITEM_VNUMS).toContain(potion.vnum);
      expect(shopBuyPrice(protoById.get(potion.vnum))).toBeGreaterThan(0);
    }
  });

  it('próg z suwaka: domyślnie 50% (decyzja 19.12.2026), zakres 0–90%, 0 wyłącza; zapis zapamiętuje ustawienie', () => {
    expect(DEFAULT_HP_POTION_THRESHOLD).toBe(50);
    expect(hpPotionThreshold(character())).toBe(50);
    expect(hpPotionThreshold(character({ autoHpPotionPercent: 55 }))).toBe(55);
    expect(hpPotionThreshold(character({ autoHpPotionPercent: 400 }))).toBe(90);
    const raw = { ...character({ autoHpPotionPercent: 45 }), status: initialStatus('warrior') };
    expect(normalizeCharacter(raw).autoHpPotionPercent).toBe(45);
    expect(normalizeCharacter({ ...raw, autoHpPotionPercent: undefined }).autoHpPotionPercent).toBe(50);
    // Wcześniejsze ustawienie gracza (także 30% albo 0%) jest zachowane przy wczytaniu zapisu.
    expect(normalizeCharacter({ ...raw, autoHpPotionPercent: 30 }).autoHpPotionPercent).toBe(30);
    expect(normalizeCharacter({ ...raw, autoHpPotionPercent: 0 }).autoHpPotionPercent).toBe(0);
    expect(normalizeCharacter({ ...raw, autoHpPotionPercent: 90 }).autoHpPotionPercent).toBe(90);
  });

  it('pije najmniejszą wystarczającą miksturę tylko poniżej progu', () => {
    const inventory = [redPotions(27001, 3), redPotions(27002, 3), redPotions(27003, 3)];
    expect(drinkHpPotion(character({ hp: 400, inventory, autoHpPotionPercent: 30 }), 1000)).toBeNull();
    const small = drinkHpPotion(character({ hp: 250, inventory, autoHpPotionPercent: 30 }), 1000)!;
    expect(small.potion.vnum).toBe(27002);
    expect(small.character.hp).toBe(1000);
    expect(mpPotionCount(small.character.inventory, 27002)).toBe(2);
    const big = drinkHpPotion(character({ hp: 100, maxHp: 5000, inventory, autoHpPotionPercent: 50 }), 5000)!;
    expect(big.potion.vnum).toBe(27003);
    expect(big.restored).toBe(1200);
    expect(drinkHpPotion(character({ hp: 100, inventory, autoHpPotionPercent: 0 }), 1000)).toBeNull();
    expect(drinkHpPotion(character({ hp: 0, inventory }), 1000)).toBeNull();
  });

  it('zapisuje miksturę w logu i bilansie sesji', () => {
    const after = autoDrinkHpPotion(character({ hp: 100, inventory: [redPotions(27001, 1)], lootSession: null }), 1000, 5_000);
    expect(after.hp).toBe(400);
    expect(after.battleLog.at(-1)?.text).toContain('Czerwona Mikstura(M): +300 PŻ');
    expect(after.lootSession?.stats?.mpPotions).toEqual([{ vnum: 27001, count: 1 }]);
  });

  it('działa w walce z bossem i wydłuża przeżycie', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const boss = { id: 'y5-boss', name: 'Testowy boss', level: 30, hp: 1_000_000, attack_min: 300, attack_max: 300, defense: 0, exp: 1, yang: 1, mobType: 'MONSTER', battleType: 'MELEE', drops: [] } as unknown as BossRecord;
    const fight = (inventory: CharacterSave['inventory']) => {
      let c = startBossFight(character({ hp: 1000, defense: 0, inventory, autoHpPotionPercent: 50 }), boss, 0);
      let seconds = 0;
      while (c.activeBossFight && seconds < 600) { seconds++; c = simulateBossFight(c, boss, 1, seconds * 1000); }
      return { seconds, potionsLeft: mpPotionCount(c.inventory, 27003) };
    };
    const without = fight([]);
    const withPotions = fight([redPotions(27003, 10)]);
    expect(withPotions.potionsLeft).toBe(0);
    expect(withPotions.seconds).toBeGreaterThan(without.seconds * 3);
  });
});

describe('B1 — moc ataku bossów skalibrowana na wyposażenie +7', () => {
  const bossFile = JSON.parse(readFileSync('public/data/bosses.json', 'utf8'));
  const mobs = JSON.parse(readFileSync('public/data/proto_mobs.json', 'utf8')).records;

  it('każdy boss-potwór z kompletnymi danymi walki ma skalibrowany mnożnik mocy', () => {
    const fighting = enrichBossesWithProto(bossFile.records ?? bossFile, mobs as never)
      .filter(row => isBossCombatDataValid(row) && row.mobType === 'MONSTER' && (row.attack_max ?? 0) > 0);
    expect(fighting.length).toBeGreaterThan(50);
    expect(fighting.filter(row => !(row.id in BOSS_POWER)).map(row => row.name)).toEqual([]);
    for (const value of Object.values(BOSS_POWER)) expect(value).toBeGreaterThan(0);
    expect(bossPowerMultiplier('nieznany')).toBe(DEFAULT_BOSS_POWER);
  });

  it('moc = średni atak z mob_proto × mnożnik; obrona z wyposażenia zmniejsza cios, przebicie ją ignoruje', () => {
    const orc = { id: '691', attack_min: 79, attack_max: 146 };
    expect(bossPowerAttack(orc)).toBe(Math.floor(112.5 * BOSS_POWER['691']));
    const power = bossPowerAttack(orc);
    expect(soloBossIncomingDamage(power, 50)).toBeGreaterThan(soloBossIncomingDamage(power, 150));
    expect(soloBossIncomingDamage(power, 10_000)).toBe(Math.ceil(power * 0.15));
    expect(soloBossIncomingDamage(power, 150, 150)).toBe(power);
    expect(bossPoisonTick(power, 50)).toBe(Math.floor(power / 5));
  });

  it('leczenie w walce z bossem działa z 5% skuteczności (Szaman Healer nie jest niezniszczalny)', () => {
    expect(BOSS_HEAL_RATIO).toBe(0.05);
    expect(bossFightHeal(1000, 17)).toBe(Math.floor((1000 * 3 + 17 * 5) * 0.05));
    expect(bossFightHeal(0, 0)).toBe(1);
  });
});
