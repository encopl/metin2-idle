// Testy decyzji właściciela L1–L5 z 18.12.2026 (systemy długoterminowe).
// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CharacterSave, MobCombatTarget } from '../database/db';
import { characterBonuses, expeditionBonusRolls, mobRaceDamageBonus, openPetChest, pveMonsterDamageBonus, simulate, startExpedition } from '../engine/idle';
import { bossRaceDamageBonus } from '../engine/bosses';
import { initialStatus } from './status';
import { emptyBiologistSave } from './biologist';
import { BIOLOGIST_TASKS } from './biologistTasks';
import { activeBiologistTask, BIOLOGIST_ITEM_SOURCES, rollBiologistQuestDrops, rollSoulStoneDrop, SOUL_STONE_KINDS, soulStoneVnum } from './questItemDrops';
import { DRAGON_SOUL_ADDITIONAL_APPLIES, dragonSoulAdditionalAppliesForStone, migrateLegacySapphireApplies } from './dragonSoulApplies';
import { emptyAlchemySave } from './alchemy';
import { effectiveCompanionId } from './companions';
import { emptyStoryQuestSave, STORY_QUESTS } from './storyQuests';

const items: { id: number; name: string; type: string }[] = JSON.parse(readFileSync('public/data/proto_items.json', 'utf8')).records;
const mobs: { id: number; name: string; type: string; level: number }[] = JSON.parse(readFileSync('public/data/proto_mobs.json', 'utf8')).records;
const itemById = new Map(items.map(item => [item.id, item]));
const mobById = new Map(mobs.map(mob => [mob.id, mob]));

function character(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 'l', name: 'L', classId: 'warrior', specializationId: 'body', level: 99, exp: 0, skillPoints: 0,
    skillLevel: 0, skillMastery: 'basic', skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0,
    createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(),
    hp: 100_000, maxHp: 100_000, mp: 0, maxMp: 100, status: initialStatus('warrior'), statusPoints: 0,
    attack: 100_000, defense: 10, magicAttack: 40, magicDefense: 10, yang: 0, kills: 0, lastSimulatedAt: 0, totalOfflineSeconds: 0,
    battleLog: [], inventory: [], equipment: {}, expedition: null, autoCombat: true,
    combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }, ...overrides
  };
}
const target = (id: number, overrides: Partial<MobCombatTarget> = {}): MobCombatTarget => ({
  id, name: mobById.get(id)?.name ?? `Mob ${id}`, mobType: mobById.get(id)?.type ?? 'MONSTER', level: mobById.get(id)?.level ?? 1,
  hp: 1, damageMin: 0, damageMax: 0, defense: 0, exp: 1, goldMin: 1, goldMax: 1, battleType: 'SPECIAL', drops: [], ...overrides
});
const count = (c: CharacterSave, vnum: number) => c.inventory.filter(item => item.vnum === vnum).reduce((sum, item) => sum + item.quantity, 0);

beforeEach(() => { vi.spyOn(Math, 'random').mockReturnValue(0.99); });
afterEach(() => vi.restoreAllMocks());

describe('L1: przedmioty Biologa i Kamienie Duszy', () => {
  it('źródła z Wiki wskazują istniejące potwory, a VNUM-y przedmiotów i Kamieni Duszy istnieją w item_proto', () => {
    for (const task of BIOLOGIST_TASKS) {
      expect(itemById.get(task.itemVnum)?.name, task.id).toBe(task.itemName);
      expect(itemById.get(task.completionItemVnum!)?.name, task.id).toBe(task.completionItemName);
      const sources = BIOLOGIST_ITEM_SOURCES[task.itemVnum];
      expect(sources?.length, task.itemName).toBeGreaterThan(0);
      for (const id of sources) expect(mobById.has(id), `${task.itemName} → ${id}`).toBe(true);
    }
    for (const kind of SOUL_STONE_KINDS) for (let grade = 0; grade <= 4; grade++) {
      const proto = itemById.get(soulStoneVnum(kind.offset, grade));
      expect(proto?.type).toBe('ITEM_METIN');
      expect(proto?.name).toBe(`${kind.name}+${grade}`);
    }
  });

  it('aktywne zadanie to pierwsze nieukończone w łańcuchu, niezależnie od poziomu', () => {
    expect(activeBiologistTask(emptyBiologistSave())?.id).toBe('biologist-research-1');
    expect(activeBiologistTask({ ...emptyBiologistSave(), completedTaskIds: ['biologist-research-1'] })?.id).toBe('biologist-research-2');
    expect(activeBiologistTask({ ...emptyBiologistSave(), completedTaskIds: BIOLOGIST_TASKS.map(task => task.id) })).toBeNull();
  });

  it('przedmiot zadania wypada z potwora z Wiki także przy przewadze 20+ poziomów; z innego potwora nie', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const orc = simulate(character({ biologist: emptyBiologistSave(), targetMob: target(601) }), 2, 2000);
    expect(count(orc, 30006)).toBeGreaterThan(0);
    expect(orc.lootSession?.items.some(item => item.vnum === 30006)).toBe(true);
    expect(rollBiologistQuestDrops(emptyBiologistSave(), { id: 706, mobType: 'MONSTER' }, () => 0)).toEqual([]);
    // Po ukończeniu zadania 1 Ząb Orka przestaje wypadać, zaczyna Księga Klątw.
    const next = { ...emptyBiologistSave(), completedTaskIds: ['biologist-research-1'] };
    expect(rollBiologistQuestDrops(next, { id: 601, mobType: 'MONSTER' }, () => 0)).toEqual([]);
    expect(rollBiologistQuestDrops(next, { id: 706, mobType: 'MONSTER' }, () => 0)).toEqual([{ vnum: 30047, name: 'Księga Klątw', quantity: 1 }]);
  });

  it('przedmiot końcowy zadania wypada z każdego kamienia Metin (5%)', () => {
    const save = { ...emptyBiologistSave(), completedTaskIds: ['biologist-research-1', 'biologist-research-2'] };
    expect(rollBiologistQuestDrops(save, { id: 8001, mobType: 'STONE' }, () => 0.04)).toEqual([{ vnum: 30222, name: 'Kamień Duszy Sagyi', quantity: 1 }]);
    expect(rollBiologistQuestDrops(save, { id: 8001, mobType: 'STONE' }, () => 0.05)).toEqual([]);
    expect(rollBiologistQuestDrops(save, { id: 601, mobType: 'MONSTER' }, () => 0.04)).toEqual([]);
  });

  it('Kamienie Duszy do osadzania: poniżej Metinu poz. 45 stopnie +0–+2, od poz. 45 tylko +3 i +4', () => {
    const grades = (level: number) => new Set([0, 0.2, 0.5, 0.74, 0.76, 0.99].map(gradeRoll => {
      const rolls = [0, 0.5, gradeRoll];
      const drop = rollSoulStoneDrop({ mobType: 'STONE', level }, () => rolls.shift()!);
      return Number(drop!.name.slice(-1));
    }));
    expect([...grades(40)].every(grade => grade <= 2)).toBe(true);
    expect([...grades(45)].sort()).toEqual([3, 4]);
    expect(rollSoulStoneDrop({ mobType: 'MONSTER', level: 90 }, () => 0)).toBeNull();
    expect(rollSoulStoneDrop({ mobType: 'STONE', level: 90 }, () => 0.06)).toBeNull();
  });

  it('przedmiot misji fabularnej wypada mimo przewagi poziomów, gdy misja jest aktywna', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const quest = STORY_QUESTS.find(row => row.id === 'chronicles-21')!;
    const lykos = target(quest.targetMobId!, { level: 10, drops: [{ type: 'drop', killDrop: null, entries: [{ itemVnum: quest.itemVnum!, itemName: quest.itemName!, quantity: 1, chanceRaw: 400, extraRaw: [] }] }] });
    const storyQuests = { ...emptyStoryQuestSave(), activeQuestId: quest.id, progress: 0 };
    const after = simulate(character({ storyQuests, targetMob: lykos }), 2, 2000);
    expect(after.storyQuests?.completedIds).toContain(quest.id);
  });
});

describe('L2: bonus wyprawy za każde 30 minut', () => {
  it('liczba losowań rośnie z długością wyprawy', () => {
    expect(expeditionBonusRolls(600)).toBe(1);
    expect(expeditionBonusRolls(1800)).toBe(1);
    expect(expeditionBonusRolls(3600)).toBe(2);
    expect(expeditionBonusRolls(14400)).toBe(8);
  });

  it('4-godzinna wyprawa daje do 8 bonusów', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const started = startExpedition(character({ level: 50, autoCombat: false }), 'Test', 14400, 0, 'training');
    const done = simulate(started, 14401, 14_401_000);
    expect(done.expedition).toBeNull();
    // Przy rzucie 0 każde losowanie trafia w pierwszą nagrodę puli „Trening” (Rada Pustelnika).
    expect(count(done, 71094)).toBe(8);
  });
});

describe('L3: Smoczy Szafir z bonusami PvE', () => {
  it('pula Szafiru nie zawiera bonusów PvP, a stare kamienie są przeliczane bez duplikatów', () => {
    expect(DRAGON_SOUL_ADDITIONAL_APPLIES.sapphire.map(apply => apply.type)).toEqual(['ATTBONUS_MONSTER', 'RESIST_MONSTER', 'CRITICAL_PCT', 'PENETRATE_PCT']);
    expect(migrateLegacySapphireApplies([{ type: 'ATT_BONUS_TO_WARRIOR', value: 15 }, { type: 'ATT_BONUS_TO_SURA', value: 15 }]).map(apply => apply.type)).toEqual(['ATTBONUS_MONSTER', 'RESIST_MONSTER']);
    expect(dragonSoulAdditionalAppliesForStone('sapphire', 1, [{ type: 'RESIST_SHAMAN', value: 15 }])).toEqual([{ type: 'PENETRATE_PCT', value: 10 }]);
  });

  it('bonusy Szafiru działają w walce', () => {
    const stone = { id: 's', name: 'Smoczy Szafir', quantity: 1, source: 'server-proto' as const, vnum: 144000 };
    const c = character({ inventory: [stone], alchemy: { ...emptyAlchemySave(0), equippedStoneIds: { sapphire: 's' } } });
    expect(pveMonsterDamageBonus(c, 0)).toBe(10);
    const bonuses = characterBonuses(c, 0);
    expect(bonuses.monsterDamageReductionPercent).toBe(10);
    expect(bonuses.criticalChance).toBe(10);
    expect(bonuses.penetrateChance).toBe(10);
  });
});

describe('L4: jeden aktywny chowaniec', () => {
  const buffs = [
    { id: 'boczus', name: 'Boczuś', expiresAt: 10_000_000, maxHp: 1500, monsterDamagePercent: 10 },
    { id: 'mini-azrael', name: 'Mini Azrael', expiresAt: 10_000_000, maxHp: 500, monsterDamagePercent: 20 },
    { id: 'hunters-appearance', name: 'Błogosławieństwo Łowcy', expiresAt: 10_000_000, maxHp: 2000, monsterDamagePercent: 10 }
  ];
  it('domyślnie działa najsilniejszy chowaniec; wybór gracza ma pierwszeństwo; Błogosławieństwo Łowcy zawsze działa', () => {
    const c = character({ timedExpeditionBuffs: buffs });
    expect(effectiveCompanionId(c, 0)).toBe('mini-azrael');
    expect(pveMonsterDamageBonus(c, 0)).toBe(30);
    const chosen = { ...c, activeCompanionId: 'boczus' };
    expect(pveMonsterDamageBonus(chosen, 0)).toBe(20);
    expect(characterBonuses(chosen, 0).maxHp - characterBonuses(character(), 0).maxHp).toBe(1500 + 2000);
    expect(mobRaceDamageBonus(chosen, { raceBonus: 'APPLY_ATTBONUS_MONSTER' }, 0)).toBe(20);
    expect(bossRaceDamageBonus(chosen, { id: '1', name: 'B', level: 1, hp: 1, attack_min: 0, attack_max: 0, defense: 0, exp: 0, yang: 0, raceBonus: 'APPLY_ATTBONUS_MONSTER', source: { url: '', page_id: null } }, 0)).toBe(20);
  });

  it('nowy chowaniec ze skrzyni nie zastępuje działającego', () => {
    const chest = { id: 'chest', name: 'Skrzynia Zwierzaka', quantity: 1, source: 'game-balance' as const };
    const withAzrael = character({ inventory: [chest], timedExpeditionBuffs: [buffs[1]], activeCompanionId: 'mini-azrael' });
    const opened = openPetChest(withAzrael, 'chest', 0, () => 0); // rzut 0 → Boczuś
    expect(opened.reward).toContain('Boczuś');
    expect(opened.character.activeCompanionId).toBe('mini-azrael');
    const first = openPetChest(character({ inventory: [chest] }), 'chest', 0, () => 0);
    expect(first.character.activeCompanionId).toBe('boczus');
  });
});

describe('L5: Biolog 7 i 8 z bonusami PvE', () => {
  it('nagrody 7 i 8 są bonusami przeciw potworom i działają w walce', () => {
    expect(BIOLOGIST_TASKS[6].reward).toEqual({ monsterDamageReductionPercent: 10 });
    expect(BIOLOGIST_TASKS[7].reward).toEqual({ monsterDamageBonusPercent: 8 });
    const save = emptyBiologistSave();
    const c = character({ biologist: { ...save, permanentBonus: { ...save.permanentBonus, monsterDamageBonusPercent: 8 } } });
    expect(pveMonsterDamageBonus(c, 0)).toBe(8);
  });
});
