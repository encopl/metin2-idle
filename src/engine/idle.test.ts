import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BossRecord, CharacterSave, MobCombatTarget } from '../database/db';
import { bossCooldownLeft, bossTargetHits, canFightBoss, isBossCombatDataValid, isBossNameUsable, simulateBossFight, soloBossDamage, soloBossIncomingDamage, bossRaceDamageBonus, bossElementResistance, applyBossElementResistance, enrichBossesFromWiki, enrichBossesWithDropTables, enrichBossesWithProto, equipmentBossBonusSummary, startBossFight } from './bosses';
import { rankHuntTargets, characterBonuses, clampVitalsToEquipment, equipmentBonuses, classifyMobRaceFlags, hydrateMobCombatTarget, mobRaceDamageBonus, mobElementResistance, mobWeaponResistance, applyMobWeaponResistance, equipmentApplyResistance, applyMobElementResistance, metin2CombatChance, combatChanceAfterResistance, rollDropGroups, rollMobDrops, rollYangReward, addYangReward, addSafeIntegerCount, simulate, startExpedition, elapsedSimulationSeconds, expeditionRewards, applyExpeditionBonusReward, openPetChest, applyDragonSoulSteal, applyDragonSoulKillRecovery, grantExp, expNeededFor, IDLE_BALANCE } from './idle';
import { CURVE_TABLE_LAST_LEVEL, EXP_COST_GROWTH_PER_LEVEL_AFTER_TABLE } from '../game/expCurve';
import { SIDE_QUESTS } from '../game/sideQuests';
import { CAMPAIGN_CHAPTERS } from '../game/campaign';
import { skillDamageRatio, skillForSpecialization, skillsForSpecialization } from '../game/classSkills';
import { emptyBiologistSave } from '../game/biologist';
import { activeDragonSoulBonuses, emptyAlchemySave, equipDragonSoul, BOSS_COR_DRACONIS_NAME } from '../game/alchemy';
import { dragonSoulStoneForVnum } from '../game/dragonSoulAlchemy';
import { dodgeFromDexterity, initialStatus, statusBonuses } from '../game/status';

function character(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 'test-character',
    name: 'Tester',
    classId: 'warrior',
    specializationId: 'body',
    level: 1,
    exp: 0,
    skillPoints: 0,
    skillLevel: 0,
    skillMastery: 'basic',
    skillBookSuccesses: 0,
    skillStoneSuccesses: 0,
    skillNextBookAt: 0,
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
    hp: 100,
    maxHp: 100,
    mp: 100,
    maxMp: 100,
    status: initialStatus(overrides.classId ?? 'warrior'),
    statusPoints: 0,
    attack: 20,
    defense: 5,
    magicAttack: 2,
    magicDefense: 1,
    yang: 0,
    kills: 0,
    lastSimulatedAt: 0,
    totalOfflineSeconds: 0,
    battleLog: [],
    inventory: [],
    equipment: {},
    expedition: null,
    autoCombat: true,
    combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 },
    ...overrides
  };
}

function mob(overrides: Partial<MobCombatTarget> = {}): MobCombatTarget {
  return {
    id: 101,
    name: 'Testowy potwór',
    mobType: 'MONSTER',
    level: 1,
    hp: 1,
    damageMin: 1,
    damageMax: 1,
    defense: 0,
    exp: 30,
    goldMin: 4,
    goldMax: 6,
    drops: [{ type: 'drop', killDrop: null, entries: [{ itemVnum: 200, itemName: 'Testowy miecz', quantity: 1, chanceRaw: 400, extraRaw: [] }] }],
    ...overrides
  };
}

beforeEach(() => { vi.spyOn(Math, 'random').mockReturnValue(0.99); });
afterEach(() => vi.restoreAllMocks());

describe('migracja ekwipunku wyłączonych przedmiotów', () => {
  it('usuwa stare Księgi i Opaski Zapomnienia z zapisu postaci podczas symulacji', () => {
    const saved = character({
      inventory: [
        { id: 'legacy-book', name: 'Księga Zapomnienia', quantity: 1, source: 'server-proto', vnum: 70037 },
        { id: 'legacy-band', name: 'Opaska Zapomnienia', quantity: 2, source: 'server-proto', vnum: 70039 },
        { id: 'normal-book', name: 'Księga Umiejętności', quantity: 3, source: 'server-proto', vnum: 50300 }
      ]
    });
    const migrated = simulate(saved, 0, 1000);
    expect(migrated.inventory.map(item => item.id)).toEqual(['normal-book']);
    expect(saved.inventory).toHaveLength(3);
  });
});

describe('odświeżanie zapisanych celów polowania', () => {
  it('uzupełnia starszy zapis pełnymi danymi mob_proto bez resetowania postępu walki', () => {
    const savedTarget = mob({ battleType: undefined, raceBonus: undefined, element: undefined, resistances: undefined, enchant: undefined, regenCycle: undefined, regenPercent: undefined, drops: [] });
    const hydrated = hydrateMobCombatTarget(savedTarget, {
      id: savedTarget.id, name: 'Zaktualizowany potwór', type: 'MONSTER', raceFlags: 'UNDEAD,ATT_WIND', level: 12,
      hp: 500, damageMin: 30, damageMax: 40, defense: 15, exp: 250, goldMin: 10, goldMax: 20,
      regenCycle: 5, regenPercent: 8, battleType: 'RANGE', resistances: { bow: 20 },
      enchant: { poison: 5, stun: 0, critical: 40, penetrate: 30 },
      drops: [{ type: 'drop', killDrop: null, entries: [] }]
    });
    expect(hydrated).toMatchObject({ name: 'Zaktualizowany potwór', hp: 500, battleType: 'RANGE', raceBonus: 'APPLY_ATTBONUS_UNDEAD', element: 'wind', regenCycle: 5, regenPercent: 8, resistances: { bow: 20 }, enchant: { critical: 40, penetrate: 30 } });
    expect(hydrated.mobType).toBe('MONSTER');
    expect(hydrated.drops).toHaveLength(1);
    expect(hydrateMobCombatTarget(savedTarget, {
      id: savedTarget.id, name: 'Zaktualizowany potwór', level: 12, hp: 500, damageMin: 30, damageMax: 40,
      defense: 15, exp: 250, goldMin: 10, goldMax: 20, regenCycle: null, regenPercent: null, drops: []
    }).drops).toEqual([]);
    expect(hydrateMobCombatTarget(savedTarget, { id: savedTarget.id + 1, name: 'Inny', level: 1, hp: 1, damageMin: 1, damageMax: 1, defense: 0, exp: 1, goldMin: 0, goldMax: 0, regenCycle: null, regenPercent: null })).toBe(savedTarget);
  });
});

describe('walidacja zapisanego celu walki', () => {
  it('czyści zapisany cel NPC po odświeżeniu typu z mob_proto', () => {
    const savedTarget = mob({ mobType: 'NPC', name: 'Strażnik' });
    const result = simulate(character({ targetMob: savedTarget }), 0, 1000);
    expect(result.targetMob).toBeNull();
    expect(result.combatState.enemyHp).toBe(34 + result.level * 13);
    expect(result.battleLog.some(event => event.text.includes('nie jest potworem ani kamieniem Metin'))).toBe(true);
  });

  it('czyści zapisany cel bez typu z legacy save zamiast traktować go jako potwora', () => {
    const savedTarget = mob({ mobType: undefined });
    const result = simulate(character({ targetMob: savedTarget }), 0, 1000);
    expect(result.targetMob).toBeNull();
    expect(result.combatState.enemyHp).toBe(34 + result.level * 13);
    expect(result.battleLog.some(event => event.text.includes('nie jest potworem ani kamieniem Metin'))).toBe(true);
  });
});

describe('regeneracja potworów z mob_proto', () => {
  it('odnawia procent maksymalnego HP co regenCycle sekund podczas walki', () => {
    const target = mob({ hp: 100, damageMin: 0, damageMax: 0, regenCycle: 2, regenPercent: 10, drops: [] });
    const fighter = character({
      targetMob: target,
      combatState: { enemyHp: 90, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0, playerStunSeconds: 100 }
    });
    const result = simulate(fighter, 2, 2000);
    expect(result.combatState.enemyHp).toBe(100);
    expect(result.combatState.enemyRegenClock).toBe(0);
  });

  it('wstrzymuje regenerację potwora, gdy działa trucizna', () => {
    const target = mob({ hp: 100, regenCycle: 2, regenPercent: 10, drops: [] });
    const fighter = character({
      targetMob: target,
      combatState: { enemyHp: 90, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0, playerStunSeconds: 100, poisonSeconds: 3 }
    });
    const result = simulate(fighter, 2, 2000);
    expect(result.combatState.enemyHp).toBe(90);
    expect(result.combatState.enemyRegenClock).toBe(0);
  });

  it('nie przekracza maksymalnego HP i resetuje licznik po pokonaniu potwora', () => {
    const target = mob({ hp: 100, damageMin: 0, damageMax: 0, regenCycle: 1, regenPercent: 100, drops: [] });
    const fighter = character({
      attack: 1000,
      targetMob: target,
      combatState: { enemyHp: 100, playerClock: 1, enemyClock: 0, skillClock: 0, respawn: 0, enemyRegenClock: 9 }
    });
    const result = simulate(fighter, 2, 2000);
    expect(result.kills).toBe(1);
    expect(result.combatState.enemyRegenClock).toBe(0);
  });
});

describe('źródło zwojów ulepszania przy zabiciu kamienia Metin', () => {
  const kill = (name: string) => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const target = mob({ name, mobType: 'STONE', level: 50, hp: 1, damageMin: 0, damageMax: 0, defense: 0, drops: [] });
    const fighter = character({
      level: 1, attack: 1000, targetMob: target,
      combatState: { enemyHp: 1, playerClock: 1, enemyClock: 0, skillClock: 0, respawn: 0 }
    });
    return simulate(fighter, 2, 2000);
  };

  afterEach(() => { vi.restoreAllMocks(); });

  it('traktuje „Metin …” jako źródło metin (Zwój Błogosławieństwa od poziomu źródła 50)', () => {
    const result = kill('Metin Twardości');
    expect(result.kills).toBe(1);
    expect(result.inventory.some(item => item.vnum === 25040)).toBe(true);
  });

  it('zwykły potwór poziomu 50 nie daje zwojów postaci poniżej 50 poziomu', () => {
    const result = kill('Zwykły Ork');
    expect(result.kills).toBe(1);
    expect(result.inventory.some(item => item.vnum === 25040)).toBe(false);
  });
});

describe('czas symulacji', () => {
  it('wylicza czas od ostatniego zapisu, obsługuje cofnięty zegar i limit offline', () => {
    expect(elapsedSimulationSeconds(1000, 6500)).toBe(5);
    expect(elapsedSimulationSeconds(6500, 1000)).toBe(0);
    expect(elapsedSimulationSeconds(0, (IDLE_BALANCE.offlineCapSeconds + 300) * 1000)).toBe(IDLE_BALANCE.offlineCapSeconds);
    expect(elapsedSimulationSeconds(Number.NaN, 5000)).toBe(0);
  });
});


describe('regeneracja przez dodatkowe APPLY Smoczej Alchemii', () => {
  const now = 100_000;
  const jade = { id: 'jade', name: 'Legendarny Smoczy Jadeit', quantity: 1, source: 'server-proto' as const, vnum: 134000 };
  const garnet = { id: 'garnet', name: 'Legendarny Smoczy Granat', quantity: 1, source: 'server-proto' as const, vnum: 154000 };
  const alchemy = { ...emptyAlchemySave(now), equippedStoneIds: { jade: 'jade', garnet: 'garnet' } };

  it('stosuje kradzież PE z wyposażenia poza bonusami alchemii', () => {
    const fighter = character({
      hp: 50, maxHp: 100, mp: 10, maxMp: 100,
      equipment: {
        bracelet: { vnum: 14180, name: 'Bransoleta absorpcji', slot: 'bracelet', applies: [
          { type: 'APPLY_STEAL_SP', value: 10 }
        ], values: [] }
      }
    });
    const recovered = applyDragonSoulSteal(fighter, 200, now, () => 0);
    expect(recovered.mp).toBe(30);
  });

  it('stosuje odzysk PŻ i PE po zabiciu z wyposażenia', () => {
    const fighter = character({
      hp: 50, maxHp: 100, mp: 10, maxMp: 100,
      equipment: {
        bracelet: { vnum: 14100, name: 'Bransoleta regeneracji', slot: 'bracelet', applies: [
          { type: 'APPLY_KILL_HP_RECOVER', value: 20 },
          { type: 'APPLY_KILL_SP_RECOVER', value: 10 }
        ], values: [] }
      }
    });
    const recovered = applyDragonSoulKillRecovery(fighter, now, () => 0);
    expect(recovered.hp).toBe(50 + Math.floor((fighter.maxHp + characterBonuses(fighter).maxHp) * 0.2));
    expect(recovered.mp).toBe(10 + Math.floor((fighter.maxMp + characterBonuses(fighter).maxMp) * 0.1));
  });

  it('kradzież PŻ i PE ma osobne 10% szanse i odzyskuje procent rzeczywistych obrażeń', () => {
    const fighter = character({
      hp: 50, maxHp: 100, mp: 10, maxMp: 100,
      inventory: [
        { ...jade, dragonSoulAdditionalApplies: [{ type: 'STEAL_HP', value: 10 }] },
        { ...garnet, dragonSoulAdditionalApplies: [{ type: 'STEAL_SP', value: 10 }] }
      ],
      alchemy
    });
    const recovered = applyDragonSoulSteal(fighter, 200, now, () => 0);
    expect(recovered.hp).toBe(70);
    expect(recovered.mp).toBe(30);
    expect(recovered.battleLog.filter(event => event.kind === 'heal')).toHaveLength(2);
  });

  it('nie przekracza maksymalnych PŻ/PE i nie leczy przy nieudanym procencie', () => {
    const fighter = character({
      hp: 99, maxHp: 100, mp: 99, maxMp: 100,
      inventory: [
        { ...jade, dragonSoulAdditionalApplies: [{ type: 'STEAL_HP', value: 10 }] },
        { ...garnet, dragonSoulAdditionalApplies: [{ type: 'STEAL_SP', value: 10 }] }
      ],
      alchemy
    });
    const recovered = applyDragonSoulSteal(fighter, 500, now, () => 0);
    expect(recovered.hp).toBeLessThanOrEqual(fighter.maxHp + characterBonuses(fighter).maxHp);
    expect(recovered.mp).toBeLessThanOrEqual(fighter.maxMp + characterBonuses(fighter).maxMp);
    expect(recovered.hp).toBeGreaterThan(fighter.hp);
    expect(recovered.mp).toBeGreaterThan(fighter.mp);
    expect(applyDragonSoulSteal(fighter, 500, now, () => 0.5)).toEqual(fighter);
    expect(applyDragonSoulSteal(fighter, 500, now, () => -0.1)).toEqual(fighter);
  });

  it('liczy regenerację po zabiciu z czasowego maksimum PŻ aktywnego w chwili zdarzenia', () => {
    const now = 2_000;
    const jade = {
      id: 'timed-jade', name: 'Legendarny Smoczy Jadeit', quantity: 1,
      source: 'server-proto' as const, vnum: 134000,
      dragonSoulAdditionalApplies: [{ type: 'KILL_HP_RECOVER', value: 50 }]
    };
    const fighter = character({
      hp: 50, maxHp: 100,
      inventory: [jade],
      alchemy: { ...emptyAlchemySave(now), equippedStoneIds: { jade: jade.id } },
      timedExpeditionBuffs: [{ id: 'timed-hp', name: 'Tymczasowe PŻ', expiresAt: 3_000, maxHp: 100, monsterDamagePercent: 0 }]
    });
    const recovered = applyDragonSoulKillRecovery(fighter, now, () => 0);
    const recoveryPercent = activeDragonSoulBonuses(fighter.alchemy, fighter.inventory).additionalApplies.KILL_HP_RECOVER ?? 0;
    expect(recovered.hp).toBe(50 + Math.floor((fighter.maxHp + characterBonuses(fighter, now).maxHp) * recoveryPercent / 100));
  });

  it('odzyskuje procent maksymalnych zasobów po jednym wspólnym 10% procencie na zabicie', () => {
    const fighter = character({
      hp: 50, maxHp: 100, mp: 10, maxMp: 100,
      inventory: [
        { ...jade, dragonSoulAdditionalApplies: [{ type: 'KILL_HP_RECOVER', value: 5 }] },
        { ...garnet, dragonSoulAdditionalApplies: [{ type: 'KILL_SP_RECOVER', value: 5 }] }
      ],
      alchemy
    });
    const recovered = applyDragonSoulKillRecovery(fighter, now, () => 0);
    expect(recovered.hp).toBe(50 + Math.floor((fighter.maxHp + characterBonuses(fighter).maxHp) * 0.05));
    expect(recovered.mp).toBe(10 + Math.floor((fighter.maxMp + characterBonuses(fighter).maxMp) * 0.05));
    expect(recovered.battleLog.at(-1)?.kind).toBe('heal');
    expect(applyDragonSoulKillRecovery(fighter, now, () => 0.5)).toEqual(fighter);
    expect(applyDragonSoulKillRecovery(fighter, now, () => Number.NaN)).toEqual(fighter);
  });
});

describe('punkty statusu', () => {
  it('ustawia prawidłowe statystyki startowe czterech klas', () => {
    expect(initialStatus('warrior')).toEqual({ vit: 4, int: 3, str: 6, dex: 3 });
    expect(initialStatus('sura')).toEqual({ vit: 3, int: 5, str: 5, dex: 3 });
    expect(initialStatus('shaman')).toEqual({ vit: 4, int: 6, str: 3, dex: 3 });
    expect(initialStatus('ninja')).toEqual({ vit: 3, int: 3, str: 4, dex: 6 });
  });

  it('oblicza uniki według trzech progów zręczności', () => {
    expect(dodgeFromDexterity(20)).toBe(10);
    expect(dodgeFromDexterity(50)).toBe(20);
    expect(dodgeFromDexterity(90)).toBe(30);
  });

  it('przelicza bonusy WIT, INT, SIŁ i ZRĘ według klasy', () => {
    expect(statusBonuses({ classId: 'warrior', status: initialStatus('warrior') })).toEqual({ attack: 9, defense: 3, maxHp: 160, maxMp: 60, magicAttack: 6, magicDefense: 4, dodge: 1 });
    expect(statusBonuses({ classId: 'ninja', status: initialStatus('ninja') })).toEqual({ attack: 10, defense: 2, maxHp: 120, maxMp: 60, magicAttack: 6, magicDefense: 4, dodge: 3 });
    expect(statusBonuses({ classId: 'shaman', status: initialStatus('shaman') })).toEqual({ attack: 8, defense: 3, maxHp: 160, maxMp: 120, magicAttack: 12, magicDefense: 7, dodge: 1 });
  });
});

describe('konwersja szans według mechaniki Metin2', () => {
  it('przelicza surowe punkty krytyka i przebicia na efektywną szansę', () => {
    expect(metin2CombatChance(0)).toBe(0);
    expect(metin2CombatChance(9)).toBe(4);
    expect(metin2CombatChance(10)).toBe(5);
    expect(metin2CombatChance(14)).toBe(6);
    expect(metin2CombatChance(50)).toBe(15);
    expect(metin2CombatChance(1000)).toBe(100);
  });

  it('typ POWER i TANKER podlega blokowi jak atak wręcz', () => {
    const shield = { vnum: 2, name: 'Tarcza', slot: 'shield' as const, values: [], applies: [{ type: 'APPLY_BLOCK', value: 100 }] };
    for (const battleType of ['POWER', 'TANKER']) {
      const target = mob({ hp: 10000, damageMin: 20, damageMax: 20, battleType, drops: [] });
      const result = simulate(character({
        equipment: { shield }, hp: 100, maxHp: 100, targetMob: target,
        combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
      }), 3, 3000);
      expect(result.hp).toBe(100);
    }
  });

  it('potwory typu SPECIAL nie wykonują ataków w standardowym cyklu', () => {
    const target = mob({ hp: 10000, damageMin: 200, damageMax: 200, battleType: 'SPECIAL', drops: [] });
    const result = simulate(character({
      hp: 100, maxHp: 100, targetMob: target,
      combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
    }), 6, 6000);
    expect(result.hp).toBe(100);
  });
});

describe('bony przebicia, bloku i uniku', () => {
  it('wlicza bonusy kostiumu i fryzury do statystyk oraz bonusów bossowych', () => {
    const equipped = character({ equipment: {
      costumeBody: { vnum: 41001, name: 'Kostium Zająca (brąz.)', slot: 'costumeBody', values: [5, 0, 0, 40031, 0, 0], applies: [] },
      costumeHair: { vnum: 45143, name: 'Maska Tengu+', slot: 'costumeHair', values: [], applies: [
        { type: 'APPLY_CAST_SPEED', value: 20 },
        { type: 'APPLY_ATTBONUS_MONSTER', value: 30 }
      ] }
    } });
    expect(equipmentBonuses(equipped).attack).toBe(0);
    expect(equipmentBossBonusSummary(equipped)).toContain('Silny przeciwko Potwory +30%');
    const hpHair = character({ equipment: {
      costumeHair: { vnum: 74013, name: 'Afro Wojownika', slot: 'costumeHair', values: [], applies: [
        { type: 'APPLY_MAX_HP_PCT', value: 1 }
      ] }
    } });
    expect(equipmentBonuses(hpHair).maxHpPercent).toBe(1);
  });

  it('odczytuje APPLY_STUN_PCT jako bonus szansy ogłuszenia', () => {
    const equipped = character({
      equipment: { weapon: { vnum: 3, name: 'Ostrze ogłuszające', slot: 'weapon', applies: [{ type: 'APPLY_STUN_PCT', value: 15 }], values: [] } }
    });
    expect(equipmentBonuses(equipped).stunChance).toBe(15);
  });

  it('bonus APPLY_STUN_PCT ogłusza potwora także przy zwykłym ataku', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const target = mob({ hp: 100000, damageMin: 0, damageMax: 0, drops: [] });
    const equipped = character({
      attack: 1,
      equipment: { weapon: { vnum: 4, name: 'Ostrze ogłuszające', slot: 'weapon', applies: [{ type: 'APPLY_STUN_PCT', value: 100 }], values: [] } },
      targetMob: target,
      combatState: { enemyHp: 100000, playerClock: 1, enemyClock: 0, skillClock: 0, respawn: 0 }
    });
    const result = simulate(equipped, 1, 1000);
    expect(result.combatState.stunSeconds).toBe(2);
    expect(result.battleLog.some(event => event.text.includes('został ogłuszony'))).toBe(true);
  });

  it('odczytuje szanse przebicia i bloku oraz uniki z wyposażenia', () => {
    const equipped = character({ equipment: {
      weapon: { vnum: 1, name: 'Broń', slot: 'weapon', values: [], applies: [
        { type: 'APPLY_PENETRATE_PCT', value: 15 },
        { type: 'APPLY_CRITICAL_PCT', value: 10 }
      ] },
      shield: { vnum: 2, name: 'Tarcza', slot: 'shield', values: [], applies: [
        { type: 'APPLY_BLOCK', value: 20 },
        { type: 'APPLY_DODGE', value: 5 }
      ] }
    } });
    expect(equipmentBonuses(equipped)).toMatchObject({ penetrateChance: 15, blockChance: 20, stunChance: 0, dodge: 5, criticalChance: 10 });
  });

  it('przebicie ignoruje obronę potwora przy zwykłym ataku fizycznym', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.2);
    const target = mob({ hp: 1000, defense: 50, damageMin: 0, damageMax: 0, drops: [] });
    const equipped = character({
      attack: 20,
      equipment: { weapon: { vnum: 1, name: 'Broń', slot: 'weapon', values: [], applies: [{ type: 'APPLY_PENETRATE_PCT', value: 100 }] } },
      targetMob: target,
      combatState: { enemyHp: 1000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
    });
    const result = simulate(equipped, 2, 2000);
    expect(result.combatState.enemyHp).toBe(968);
    expect(result.battleLog.some(event => event.text.includes('Przebicie obrony'))).toBe(true);
  });

  it('blokuje atak wręcz, ale nie blokuje ataku magicznego', () => {
    const shield = { vnum: 2, name: 'Tarcza', slot: 'shield' as const, values: [], applies: [{ type: 'APPLY_BLOCK', value: 100 }] };
    const melee = mob({ hp: 10000, damageMin: 20, damageMax: 20, battleType: 'MELEE', drops: [] });
    const magic = mob({ hp: 10000, damageMin: 20, damageMax: 20, battleType: 'MAGIC', drops: [] });
    const base = { equipment: { shield }, hp: 100, maxHp: 100, attack: 0, targetMob: melee, combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } };
    const blocked = simulate(character(base), 3, 3000);
    const magical = simulate(character({ ...base, targetMob: magic }), 3, 3000);
    expect(blocked.hp).toBe(100);
    expect(magical.hp).toBeLessThan(100);
  });

  it('aktywny Onyks dodaje szansę bloku w zwykłej walce wręcz', () => {
    const inventory = [{
      id: 'onyx-block', name: 'Antyczny Smoczy Onyks', quantity: 1,
      source: 'server-proto' as const, vnum: 163000,
      dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 100 }]
    }];
    const now = Date.now();
    const alchemy = equipDragonSoul(emptyAlchemySave(now), inventory, 'onyx-block')!;
    const target = mob({ hp: 10000, damageMin: 20, damageMax: 20, battleType: 'MELEE', drops: [] });
    const equipped = character({
      inventory, alchemy, hp: 100, maxHp: 100, attack: 0, targetMob: target,
      combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
    });
    expect(characterBonuses(equipped).blockChance).toBeGreaterThanOrEqual(100);
    expect(simulate(equipped, 3, 3000).hp).toBe(100);
  });

  it('aktywny Onyks dodaje unik przed atakiem dystansowym zwykłego potwora', () => {
    const target = mob({ hp: 10000, damageMin: 20, damageMax: 20, battleType: 'RANGE', drops: [] });
    const inventory = [{
      id: 'onyx-dodge', name: 'Antyczny Smoczy Onyks', quantity: 1,
      source: 'server-proto' as const, vnum: 163000,
      dragonSoulAdditionalApplies: [{ type: 'DODGE', value: 100 }]
    }];
    const now = Date.now();
    const alchemy = equipDragonSoul(emptyAlchemySave(now), inventory, 'onyx-dodge')!;
    const equipped = character({
      inventory, alchemy, hp: 100, maxHp: 100, targetMob: target,
      combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
    });
    expect(characterBonuses(equipped).dodge).toBeGreaterThanOrEqual(100);
    expect(simulate(equipped, 3, 3000).hp).toBe(100);
  });

  it('APPLY_DODGE unika ataków dystansowych', () => {
    const target = mob({ hp: 10000, damageMin: 20, damageMax: 20, battleType: 'RANGE', drops: [] });
    const equipped = character({
      equipment: { shield: { vnum: 2, name: 'Tarcza', slot: 'shield', values: [], applies: [{ type: 'APPLY_DODGE', value: 100 }] } },
      targetMob: target,
      combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
    });
    expect(simulate(equipped, 3, 3000).hp).toBe(100);
  });
});

describe('odporności Smoczej Alchemii na krytyki i przebicie', () => {
  it('odejmuje punkty odporności od efektywnej szansy ataku specjalnego przeciwnika', () => {
    expect(combatChanceAfterResistance(50, 10)).toBe(5);
    expect(combatChanceAfterResistance(30, 100)).toBe(0);
    expect(combatChanceAfterResistance(0, 10)).toBe(0);
    expect(combatChanceAfterResistance(30, -10)).toBe(10);
  });

  it('przekazuje RESIST_CRITICAL i RESIST_PENETRATE aktywnego Onyksu do statystyk obronnych', () => {
    const inventory = [{
      id: 'onyx-resist', name: 'Antyczny Smoczy Onyks', quantity: 1, source: 'server-proto' as const, vnum: 163000,
      dragonSoulAdditionalApplies: [{ type: 'RESIST_CRITICAL', value: 10 }, { type: 'RESIST_PENETRATE', value: 10 }]
    }];
    const now = Date.now();
    let alchemy = emptyAlchemySave(now);
    alchemy = equipDragonSoul(alchemy, inventory, 'onyx-resist')!;
    const active = character({ inventory, alchemy: alchemy });
    expect(characterBonuses(active).resistCriticalChance).toBe(10);
    expect(characterBonuses(active).resistPenetrateChance).toBe(10);
  });
});

describe('aktywna Smocza Alchemia', () => {
  it('aktywuje bonusy blokowania i uniku z dodatkowych atrybutów Onyksu', () => {
    const inventory = [{
      id: 'onyx', name: 'Antyczny Smoczy Onyks', quantity: 1, source: 'server-proto' as const, vnum: 163000,
      dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 10 }, { type: 'DODGE', value: 10 }]
    }];
    const now = Date.now();
    let alchemy = emptyAlchemySave(now);
    alchemy = equipDragonSoul(alchemy, inventory, 'onyx')!;
    const inactive = character({ inventory, alchemy: emptyAlchemySave(now) });
    const active = character({ inventory, alchemy });
    expect(characterBonuses(active).blockChance).toBe(characterBonuses(inactive).blockChance + 10);
    expect(characterBonuses(active).dodge).toBe(characterBonuses(inactive).dodge + 10);
  });

  it('dodaje podstawowe bonusy założonych kamieni do statystyk postaci', () => {
    const inventory = [
      { id: 'ruby', name: 'Surowy Smoczy Rubin', quantity: 1, source: 'server-proto' as const, vnum: 120050 },
      { id: 'garnet', name: 'Surowy Smoczy Granat', quantity: 1, source: 'server-proto' as const, vnum: 150059 }
    ];
    const now = Date.now();
    let alchemy = emptyAlchemySave(now);
    alchemy = equipDragonSoul(alchemy, inventory, 'ruby')!;
    alchemy = equipDragonSoul(alchemy, inventory, 'garnet')!;
    const inactive = character({ inventory, alchemy: emptyAlchemySave(now) });
    const active = character({ inventory, alchemy });
    expect(characterBonuses(active).attack).toBeGreaterThan(characterBonuses(inactive).attack);
    // R1 (20.12.2026): Granat 150059 ma „+5” → 1500 × (1 + 5 × 4%) = 1800 PŻ.
    expect(characterBonuses(active).maxHp).toBe(characterBonuses(inactive).maxHp + 1800);
  });

  it('stosuje dodatkowe APPLY kamieni do ataku, obrony, magii oraz maksymalnych zasobów', () => {
    const now = Date.now();
    const alchemy = { ...emptyAlchemySave(now), activeUntil: now + 60_000, equippedStoneIds: { diamond: 'd', ruby: 'r', jade: 'j', garnet: 'g' } };
    const baseInventory = [
      { id: 'd', name: 'Diament', quantity: 1, source: 'server-proto' as const, vnum: 111000 },
      { id: 'r', name: 'Rubin', quantity: 1, source: 'server-proto' as const, vnum: 121000 },
      { id: 'j', name: 'Jadeit', quantity: 1, source: 'server-proto' as const, vnum: 131000 },
      { id: 'g', name: 'Granat', quantity: 1, source: 'server-proto' as const, vnum: 151000 }
    ];
    const withAdditional = baseInventory.map(item => ({
      ...item,
      dragonSoulAdditionalApplies: item.id === 'd'
        ? [{ type: 'MAGIC_ATT_GRADE', value: 15 }, { type: 'MAGIC_DEF_GRADE', value: 15 }, { type: 'SKILL_DAMAGE_BONUS', value: 15 }]
        : item.id === 'r'
          ? [{ type: 'ATT_BONUS', value: 300 }, { type: 'DEF_BONUS', value: 200 }, { type: 'NORMAL_HIT_DAMAGE_BONUS', value: 15 }]
          : item.id === 'j'
            ? [{ type: 'MAX_HP', value: 3000 }, { type: 'MAX_HP_PCT', value: 20 }]
            : [{ type: 'MAX_SP', value: 1500 }, { type: 'MAX_SP_PCT', value: 20 }]
    }));
    const baseline = characterBonuses(character({ inventory: baseInventory, alchemy }));
    const enhanced = characterBonuses(character({ inventory: withAdditional, alchemy }));
    expect(enhanced.attack).toBe(baseline.attack + 300);
    expect(enhanced.defense).toBe(baseline.defense + 200);
    expect(enhanced.magicAttack).toBe(baseline.magicAttack + 15);
    expect(enhanced.magicDefense).toBe(baseline.magicDefense + 15);
    expect(enhanced.skillDamageBonusPercent).toBe(15);
    expect(enhanced.normalHitDamageBonusPercent).toBe(15);
    expect(enhanced.maxHp).toBe(baseline.maxHp + 3000 + Math.floor((100 + baseline.maxHp + 3000) * 0.2));
    expect(enhanced.maxMp).toBe(baseline.maxMp + 1500 + Math.floor((100 + baseline.maxMp + 1500) * 0.2));
  });


  it('zwiększa obrażenia umiejętności i zwykłych ciosów z dodatkowych APPLY', () => {
    const now = Date.now();
    const target = mob({ hp: 10000, defense: 0, damageMin: 0, damageMax: 0, resistances: { magic: 50 }, drops: [] });
    const skillAlchemy = { dailyResetAt: now + 60_000, dailyFragmentsExchanged: 0, activeUntil: now + 60_000, equippedStoneIds: { diamond: 'diamond' } };
    const diamond = { id: 'diamond', name: 'Szlifowany Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 111000 };
    const skillBase = character({ specializationId: 'black-magic', skillLevel: 1, attack: 0, magicAttack: 100, targetMob: target, inventory: [diamond], alchemy: skillAlchemy, combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } });
    const skillBoosted = character({ specializationId: 'black-magic', skillLevel: 1, attack: 0, magicAttack: 100, targetMob: target, inventory: [{ ...diamond, dragonSoulAdditionalApplies: [{ type: 'SKILL_DAMAGE_BONUS', value: 15 }] }], alchemy: skillAlchemy, combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } });
    const skillBaseResult = simulate(skillBase, 8, now + 8000);
    const skillBoostedResult = simulate(skillBoosted, 8, now + 8000);
    expect(skillBoostedResult.combatState.enemyHp).toBeLessThan(skillBaseResult.combatState.enemyHp);

    const normalAlchemy = { ...skillAlchemy, equippedStoneIds: { ruby: 'ruby' } };
    const ruby = { id: 'ruby', name: 'Szlifowany Smoczy Rubin', quantity: 1, source: 'server-proto' as const, vnum: 121000 };
    const normalBase = character({ attack: 100, targetMob: target, inventory: [ruby], alchemy: normalAlchemy, combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 1000, skillClock: 0, respawn: 0 } });
    const normalBoosted = character({ attack: 100, targetMob: target, inventory: [{ ...ruby, dragonSoulAdditionalApplies: [{ type: 'NORMAL_HIT_DAMAGE_BONUS', value: 15 }] }], alchemy: normalAlchemy, combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 1000, skillClock: 0, respawn: 0 } });
    const normalBaseResult = simulate(normalBase, 2, now + 2000);
    const normalBoostedResult = simulate(normalBoosted, 2, now + 2000);
    expect(normalBoostedResult.combatState.enemyHp).toBeLessThan(normalBaseResult.combatState.enemyHp);
  });

});

describe('stałe bonusy Biologa w walce', () => {
  it('zwiększa atak procentowo i ogranicza obrażenia od potworów', () => {
    const base = character({ attack: 100 });
    const progress = emptyBiologistSave();
    const researched = character({
      attack: 100,
      biologist: { ...progress, permanentBonus: { ...progress.permanentBonus, attackPercent: 10, monsterDamageReductionPercent: 10 } }
    });
    expect(characterBonuses(researched).attack).toBe(characterBonuses(base).attack + 10);
    expect(characterBonuses(researched).monsterDamageReductionPercent).toBe(10);

    const target = mob({ hp: 100000, damageMin: 20, damageMax: 20, drops: [] });
    const combatState = { enemyHp: 100000, playerClock: 0, enemyClock: 2, skillClock: 0, respawn: 0 };
    const unprotected = simulate(character({ hp: 100, maxHp: 100, attack: 0, targetMob: target, combatState }), 1, 1000);
    const protectedResult = simulate(character({
      hp: 100, maxHp: 100, attack: 0, targetMob: target, combatState,
      biologist: { ...progress, permanentBonus: { ...progress.permanentBonus, monsterDamageReductionPercent: 10 } }
    }), 1, 1000);
    expect(protectedResult.hp).toBeGreaterThan(unprotected.hp);
  });
});

describe('premie specjalizacji w walce', () => {
  it('dodaje premie specjalizacji do statystyk bazowych i ekwipunku', () => {
    const body = character({ specializationId: 'body' });
    const healer = character({ classId: 'shaman', specializationId: 'healer' });
    expect(characterBonuses(body)).toEqual({ attack: 12, defense: 3, maxHp: 160, maxMp: 60, magicAttack: 6, magicDefense: 4, dodge: 1, blockChance: 0, stunChance: 0, penetrateChance: 0, criticalChance: 0, moveSpeedPercent: 0, attackSpeedPercent: 0, monsterDamageReductionPercent: 0, playerDamageReductionPercent: 0, playerDamageBonusPercent: 0, skillDamageBonusPercent: 0, normalHitDamageBonusPercent: 0, normalHitDefendBonusPercent: 0, resistCriticalChance: 0, resistPenetrateChance: 0, reflectMeleePercent: 0 });
    expect(characterBonuses(healer)).toEqual({ attack: 8, defense: 5, maxHp: 185, maxMp: 120, magicAttack: 12, magicDefense: 7, dodge: 1, blockChance: 0, stunChance: 0, penetrateChance: 0, criticalChance: 0, moveSpeedPercent: 0, attackSpeedPercent: 0, monsterDamageReductionPercent: 0, playerDamageReductionPercent: 0, playerDamageBonusPercent: 0, skillDamageBonusPercent: 0, normalHitDamageBonusPercent: 0, normalHitDefendBonusPercent: 0, resistCriticalChance: 0, resistPenetrateChance: 0, reflectMeleePercent: 0 });
  });

  it('premia ofensywna specjalizacji zwiększa obrażenia zadawane potworowi', () => {
    const target = mob({ hp: 31, damageMin: 0, damageMax: 0, drops: [] });
    const body = simulate(character({ specializationId: 'body', targetMob: target, combatState: { enemyHp: 31, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } }), 2, 2000);
    const mental = simulate(character({ specializationId: 'mental', targetMob: target, combatState: { enemyHp: 31, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } }), 2, 2000);
    expect(body.kills).toBe(1);
    expect(mental.kills).toBe(0);
  });
});

describe('umiejętności klasowe', () => {
  it('przypisuje każdej specjalizacji umiejętność z potwierdzonym cooldownem Wiki', () => {
    expect(skillForSpecialization('body')).toMatchObject({ name: 'Wir Miecza', cooldownSeconds: 15, manaCostWiki: 56, damageType: 'physical' });
    expect(skillForSpecialization('weapon')).toMatchObject({ name: 'Uderzenie Palcem', cooldownSeconds: 10, damageType: 'physical' });
    expect(skillForSpecialization('black-magic')).toMatchObject({ name: 'Mroczne Uderzenie', cooldownSeconds: 7, damageType: 'magical' });
    expect(skillForSpecialization('dragon')).toMatchObject({ name: 'Strzelający Smok', cooldownSeconds: 8, damageType: 'magical' });
    expect(skillForSpecialization('healer')).toMatchObject({ name: 'Rzut Piorunem', cooldownSeconds: 7, damageType: 'magical' });
    expect(skillForSpecialization('blade')).toMatchObject({ name: 'Zasadzka', cooldownSeconds: 15 });
    expect(skillForSpecialization('archer')).toMatchObject({ name: 'Powtarzalny Strzał', cooldownSeconds: 15 });
    expect(skillForSpecialization('unknown')).toBeNull();
  });

  it('udostępnia dokładnie sześć podstawowych umiejętności każdej z ośmiu specjalizacji', () => {
    for (const specialization of ['body','mental','weapon','black-magic','dragon','healer','blade','archer']) {
      expect(skillsForSpecialization(specialization)).toHaveLength(6);
    }
  });

  it('pozwala automatycznie użyć odblokowanej umiejętności innej niż pierwsza na liście', () => {
    const target = mob({ hp: 10000, damageMin: 0, damageMax: 0, drops: [] });
    const trained = character({
      specializationId: 'body',
      skillProgress: { 'mw:2077': { basicPoints: 1, mastery: 'basic', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 } },
      combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, skillClocks: { 'mw:2077': 12 }, respawn: 0 }
    });
    const result = simulate({ ...trained, targetMob: target }, 2, 2000);
    expect(result.battleLog.some(event => event.text.includes('Szarża'))).toBe(true);
    expect(result.mp).toBe(34);
  });

  it('zwiększa mnożnik obrażeń także na etapach ksiąg i Kamieni Duchowych', () => {
    const skill = skillsForSpecialization('black-magic')[0];
    expect(skillDamageRatio(skill, 17)).toBeCloseTo(1.6);
    expect(skillDamageRatio(skill, 18)).toBeCloseTo(1.65);
    expect(skillDamageRatio(skill, 82)).toBeCloseTo(4.85);
  });

  it('aktywuje autorską premię pasywną dopiero po rozwinięciu odpowiedniej umiejętności', () => {
    const base = character({ specializationId: 'body' });
    const trained = character({
      specializationId: 'body',
      skillProgress: { 'mw:10': { basicPoints: 17, mastery: 'master', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 } }
    });
    expect(characterBonuses(trained).attack).toBeGreaterThan(characterBonuses(base).attack);
  });

  it('nie rzuca umiejętności bez wymaganej energii i regeneruje PE poza walką', () => {
    const target = mob({ hp: 10000, damageMin: 0, damageMax: 0, drops: [] });
    const empty = character({ specializationId: 'black-magic', mp: 0, targetMob: target, autoCombat: false, combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 8, respawn: 0 } });
    const result = simulate(empty, 8, 8000);
    expect(result.mp).toBe(1);
    expect(result.battleLog.some(event => event.text.includes('Mroczne Uderzenie'))).toBe(false);
  });

  it('nie używa umiejętności, dopóki gracz nie zainwestuje punktu', () => {
    const target = mob({ hp: 10000, damageMin: 0, damageMax: 0, drops: [] });
    const unlearned = character({ specializationId: 'black-magic', skillLevel: 0, targetMob: target, combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 8, respawn: 0 } });
    const result = simulate(unlearned, 8, 8000);
    expect(result.battleLog.some(event => event.text.includes('Mroczne Uderzenie'))).toBe(false);
  });

  it('zadaje obrażenia magiczne według magicznego ataku i odporności potwora', () => {
    const target = mob({ hp: 1000, defense: 100, damageMin: 0, damageMax: 0, battleType: 'MELEE', resistances: { magic: 50 }, drops: [] });
    const base = character({ specializationId: 'black-magic', skillLevel: 1, attack: 0, magicAttack: 10, targetMob: target, combatState: { enemyHp: 1000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } });
    const result = simulate(base, 8, 8000);
    expect(result.battleLog.some(event => event.text.includes('Mroczne Uderzenie'))).toBe(true);
    expect(result.combatState.enemyHp).toBe(983);
  });

  it('zwiększa obrażenia umiejętności wraz z jej poziomem', () => {
    const target = mob({ hp: 10000, defense: 100, damageMin: 0, damageMax: 0, resistances: { magic: 50 }, drops: [] });
    const low = simulate(character({ specializationId: 'black-magic', skillLevel: 1, attack: 0, magicAttack: 100, targetMob: target, combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } }), 8, 8000);
    const high = simulate(character({ specializationId: 'black-magic', skillLevel: 3, attack: 0, magicAttack: 100, targetMob: target, combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } }), 8, 8000);
    expect(low.combatState.enemyHp - high.combatState.enemyHp).toBe(5);
  });

  it('nakłada spowolnienie umiejętnością Duchowy Cios i opóźnia atak przeciwnika', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const target = mob({ hp: 10000, damageMin: 20, damageMax: 20, drops: [] });
    const trained = character({
      specializationId: 'black-magic',
      skillProgress: { 'mw:67': { basicPoints: 1, mastery: 'basic', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 } },
      targetMob: target,
      combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, skillClocks: { 'mw:67': 12 }, respawn: 0 }
    });
    const result = simulate(trained, 3, 3000);
    expect(result.combatState.slowSeconds).toBeGreaterThan(0);
    expect(result.battleLog.some(event => event.text.includes('został spowolniony'))).toBe(true);
    expect(result.hp).toBe(100);
  });

  it('kończy efekt spowolnienia po sześciu sekundach i przywraca normalne ataki potwora', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const target = mob({ hp: 10000, damageMin: 20, damageMax: 20, drops: [] });
    const trained = character({
      specializationId: 'black-magic',
      skillProgress: { 'mw:67': { basicPoints: 1, mastery: 'basic', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 } },
      targetMob: target,
      combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, skillClocks: { 'mw:67': 12 }, respawn: 0 }
    });
    const result = simulate(trained, 8, 8000);
    expect(result.combatState.slowSeconds).toBe(0);
    expect(result.hp).toBeLessThan(100);
  });

  it('nakłada truciznę z umiejętności Trująca Chmura i zapisuje czas efektu', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const target = mob({ hp: 10000, damageMin: 0, damageMax: 0, drops: [] });
    const trained = character({
      classId: 'ninja', specializationId: 'blade', targetMob: target,
      skillProgress: { 'mw:2762': { basicPoints: 1, mastery: 'basic', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 } },
      combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, skillClocks: { 'mw:2762': 25 }, respawn: 0 }
    });
    const result = simulate(trained, 2, 2000);
    expect(result.combatState.poisonSeconds).toBeGreaterThan(0);
    expect(result.battleLog.some(event => event.text.includes('został zatruty'))).toBe(true);
  });

  it('wyświetla ikonę dla każdej umiejętności w katalogu', () => {
    for (const specialization of ['body','mental','weapon','black-magic','dragon','healer','blade','archer']) {
      expect(skillsForSpecialization(specialization).every(skill => skill.icon.length > 0)).toBe(true);
    }
  });

  it('ignores malformed experience rewards instead of corrupting progression', () => {
    const base = character({ exp: 100, level: 2 });
    for (const invalid of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 1.5, -100]) {
      const result = grantExp(base, invalid, 1000);
      expect(result.level).toBe(base.level);
      expect(result.exp).toBe(base.exp);
    }
    const malformedSave = grantExp(character({ exp: Number.NaN, level: Number.NaN }), 100, 1000);
    expect(malformedSave.level).toBe(1);
    expect(malformedSave.exp).toBe(100);
  });

  it('ignores NaN elapsed time and saturates the accumulated offline counter', () => {
    const base = character({ totalOfflineSeconds: Number.MAX_SAFE_INTEGER - 2 });
    const invalidElapsed = simulate(base, Number.NaN, 9000);
    expect(invalidElapsed.lastSimulatedAt).toBe(9000);
    expect(invalidElapsed.kills).toBe(0);
    const capped = simulate(base, 9, 9000);
    expect(capped.totalOfflineSeconds).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('awards the final three status points at level 91, matching the status progression table', () => {
    const result = grantExp(character({ level: 90, exp: 0, statusPoints: 267 }), expNeededFor(90), 1000);
    expect(result.level).toBe(91);
    expect(result.exp).toBe(0);
    expect(result.statusPoints).toBe(270);
  });

  it('resolves maximum safe-integer experience rewards without an unbounded level-up loop', () => {
    const result = grantExp(character({ mp: 0 }), Number.MAX_SAFE_INTEGER, 1000);
    expect(result.level).toBeGreaterThan(100);
    expect(result.exp).toBeGreaterThanOrEqual(0);
    expect(result.exp).toBeLessThan(expNeededFor(result.level));
    expect(result.skillPoints).toBe(119);
    expect(result.statusPoints).toBe(270);
    expect(result.battleLog).toHaveLength(30);
    expect(result.hp).toBe(result.maxHp + characterBonuses(result, 1000).maxHp);
  });

  it('zwiększa maksymalną energię i przywraca 5 PE przy awansie', () => {
    const target = mob({ hp: 1, exp: expNeededFor(1), damageMin: 0, damageMax: 0, drops: [] });
    const result = simulate(character({ mp: 0, targetMob: target }), 2, 2000);
    expect(result.level).toBe(2);
    expect(result.maxMp + characterBonuses(result).maxMp).toBe(165);
    expect(result.mp).toBe(5);
    expect(result.statusPoints).toBe(3);
    expect(result.skillPoints).toBe(1);
  });

  it('automatycznie używa umiejętności po upływie jej czasu ładowania', () => {
    const target = mob({ hp: 10000, damageMin: 0, damageMax: 0, drops: [] });
    const base = character({ specializationId: 'black-magic', skillLevel: 1, targetMob: target, combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } });
    const beforeCooldown = simulate(base, 6, 6000);
    const afterCooldown = simulate(base, 8, 8000);
    expect(beforeCooldown.battleLog.some(event => event.text.includes('Mroczne Uderzenie'))).toBe(false);
    expect(afterCooldown.battleLog.some(event => event.text.includes('Mroczne Uderzenie'))).toBe(true);
    expect(afterCooldown.mp).toBe(64);
  });
});

describe('efekty enchantów potworów', () => {
  it('nakłada truciznę i ogłuszenie z prototypu potwora', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const target = mob({ hp: 100000, damageMin: 20, damageMax: 20, defense: 0, level: 1, enchant: { poison: 100, stun: 100 }, drops: [] });
    const result = simulate(character({
      hp: 100, maxHp: 1000, defense: 0, status: { vit: 0, int: 0, str: 0, dex: 0 }, targetMob: target,
      combatState: { enemyHp: 100000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
    }), 4, 4000);
    expect(result.battleLog.some(event => event.text.includes('zatruwa Cię'))).toBe(true);
    expect(result.battleLog.some(event => event.text.includes('ogłusza Cię'))).toBe(true);
    expect(result.hp).toBe(30);
    expect(result.combatState.playerPoisonTicksRemaining).toBe(9);
    expect(result.combatState.playerStunSeconds).toBe(1);
  });

  it('redukuje obrażenia trucizny przez APPLY_POISON_REDUCE', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const target = mob({ hp: 100000, damageMin: 20, damageMax: 20, defense: 0, level: 1, enchant: { poison: 100 }, drops: [] });
    const result = simulate(character({
      hp: 100, maxHp: 1000, defense: 0, status: { vit: 0, int: 0, str: 0, dex: 0 }, targetMob: target,
      equipment: { bracelet: { vnum: 70, name: 'Antidotum', slot: 'bracelet', applies: [{ type: 'APPLY_POISON_REDUCE', value: 50 }], values: [] } },
      combatState: { enemyHp: 100000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
    }), 4, 4000);
    expect(result.hp).toBe(80);
  });

  it('stosuje krytyki i przebicia enchantów przy magicznym ataku potwora', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.2);
    const target = mob({ hp: 100000, damageMin: 20, damageMax: 20, defense: 0, level: 1, battleType: 'MAGIC', enchant: { critical: 100, penetrate: 100 }, drops: [] });
    const result = simulate(character({
      hp: 1000, maxHp: 1000, defense: 50, magicDefense: 0, status: { vit: 0, int: 0, str: 0, dex: 0 }, targetMob: target,
      combatState: { enemyHp: 100000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
    }), 3, 3000);
    expect(result.battleLog.some(event => event.text.includes('przebija Twoją obronę'))).toBe(true);
    expect(result.battleLog.some(event => event.text.includes('cios krytyczny'))).toBe(true);
    expect(result.hp).toBe(860);
  });

  it('odporności Onyksu zatrzymują krytyk i przebicie magicznego potwora', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.2);
    const target = mob({ hp: 100000, damageMin: 20, damageMax: 20, defense: 0, level: 1, battleType: 'MAGIC', enchant: { critical: 100, penetrate: 100 }, drops: [] });
    const inventory = [{
      id: 'onyx-mob-resist', name: 'Antyczny Smoczy Onyks', quantity: 1, source: 'server-proto' as const, vnum: 163000,
      dragonSoulAdditionalApplies: [{ type: 'RESIST_CRITICAL', value: 10 }, { type: 'RESIST_PENETRATE', value: 10 }]
    }];
    const now = Date.now();
    let alchemy = emptyAlchemySave(now);
    alchemy = equipDragonSoul(alchemy, inventory, 'onyx-mob-resist')!;
    const active = alchemy;
    const baseline = simulate(character({
      hp: 1000, maxHp: 1000, defense: 50, magicDefense: 0, status: { vit: 0, int: 0, str: 0, dex: 0 }, targetMob: target,
      combatState: { enemyHp: 100000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
    }), 3, now + 3000);
    const result = simulate(character({
      hp: 1000, maxHp: 1000, defense: 50, magicDefense: 0, status: { vit: 0, int: 0, str: 0, dex: 0 },
      inventory, alchemy: active, targetMob: target,
      combatState: { enemyHp: 100000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
    }), 3, now + 3000);
    expect(result.battleLog.some(event => event.text.includes('przebija Twoją obronę'))).toBe(false);
    expect(result.battleLog.some(event => event.text.includes('cios krytyczny'))).toBe(false);
    expect(result.hp).toBeGreaterThan(baseline.hp);
  });

  it('stosuje korektę poziomu trucizny z serwera', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const target = mob({ hp: 100000, damageMin: 0, damageMax: 0, level: 1, enchant: { poison: 100 }, drops: [] });
    const result = simulate(character({
      level: 9, targetMob: target,
      combatState: { enemyHp: 100000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
    }), 3, 3000);
    expect(result.battleLog.some(event => event.text.includes('zatruwa Cię'))).toBe(false);
  });
});

describe('odporności wyposażenia na ataki potworów', () => {
  it('obsługuje odporność na ogień, wiatr, błyskawice, lód, ziemię i mrok', () => {
    const applies = [
      ['APPLY_RESIST_FIRE', 'fire'],
      ['APPLY_RESIST_WIND', 'wind'],
      ['APPLY_RESIST_ELEC', 'lightning'],
      ['APPLY_RESIST_ICE', 'ice'],
      ['APPLY_RESIST_EARTH', 'earth'],
      ['APPLY_RESIST_DARK', 'dark']
    ] as const;
    for (const [type, element] of applies) {
      const equipped = character({
        equipment: { bracelet: { vnum: 90, name: 'Talizman żywiołów', slot: 'bracelet', values: [], applies: [{ type, value: 30 }] } }
      });
      expect(mobElementResistance(equipped, { element })).toBe(30);
      expect(applyMobElementResistance(100, mobElementResistance(equipped, { element }))).toBe(70);
    }
  });

  it('APPLY_RESIST_MAGIC redukuje obrażenia ataku magicznego', () => {
    const target = mob({ hp: 100000, damageMin: 20, damageMax: 20, battleType: 'MAGIC', drops: [] });
    const equipped = character({
      hp: 100, maxHp: 100, magicDefense: 0, targetMob: target,
      equipment: { bracelet: { vnum: 1, name: 'Bransoleta magii', slot: 'bracelet', applies: [{ type: 'APPLY_RESIST_MAGIC', value: 100 }], values: [] } },
      combatState: { enemyHp: 100000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
    });
    expect(equipmentApplyResistance(equipped, 'APPLY_RESIST_MAGIC')).toBe(100);
    expect(simulate(equipped, 3, 3000).hp).toBe(100);
  });

  it('APPLY_RESIST_BOW redukuje obrażenia ataku dystansowego', () => {
    const target = mob({ hp: 100000, damageMin: 20, damageMax: 20, battleType: 'RANGE', drops: [] });
    const equipped = character({
      hp: 100, maxHp: 100, defense: 0, targetMob: target,
      equipment: { bracelet: { vnum: 1, name: 'Bransoleta łucznika', slot: 'bracelet', applies: [{ type: 'APPLY_RESIST_BOW', value: 100 }], values: [] } },
      combatState: { enemyHp: 100000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
    });
    expect(equipmentApplyResistance(equipped, 'APPLY_RESIST_BOW')).toBe(100);
    expect(simulate(equipped, 3, 3000).hp).toBe(100);
  });
});

describe('odporności potworów na typ broni', () => {
  it('odczytuje odporność odpowiadającą subtype założonej broni', () => {
    const target = mob({ resistances: { sword: 30, twoHand: 15, dagger: 20, bell: 10, fan: 25, bow: 40 } });
    const equipped = character({
      equipment: { weapon: { vnum: 10, name: 'Miecz', slot: 'weapon', weaponType: 'WEAPON_SWORD', applies: [], values: [] } }
    });
    expect(mobWeaponResistance(equipped, target)).toBe(30);
    expect(applyMobWeaponResistance(100, 30)).toBe(70);
    expect(applyMobWeaponResistance(100, -10)).toBe(110);
  });

  it('nie zakłada odporności broni, gdy subtype nie jest dostępny', () => {
    const target = mob({ resistances: { sword: 50 } });
    expect(mobWeaponResistance(character(), target)).toBe(0);
    expect(applyMobWeaponResistance(100, 0)).toBe(100);
  });

  it('redukuje obrażenia zadawane potworowi zgodnie z jego odpornością na miecze', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const target = mob({ hp: 10000, damageMin: 0, damageMax: 0, defense: 0, resistances: { sword: 50 } });
    const equipped = character({
      attack: 100, targetMob: target,
      equipment: { weapon: { vnum: 10, name: 'Miecz', slot: 'weapon', weaponType: 'WEAPON_SWORD', applies: [], values: [] } },
      combatState: { enemyHp: 10000, playerClock: 1, enemyClock: 0, skillClock: 0, respawn: 0 }
    });
    const result = simulate(equipped, 2, 2000);
    const damageText = result.battleLog.map(event => event.text).find(text => text.includes('Zadajesz'));
    expect(damageText).toContain('56 obrażeń');
  });
});

describe('kategorie rasowe i żywioły zwykłych potworów', () => {
  it('odczytuje kategorię i żywioł z flag prototypu, także gdy są połączone', () => {
    expect(classifyMobRaceFlags('UNDEAD,ATT_DARK')).toEqual({ raceBonus: 'APPLY_ATTBONUS_UNDEAD', element: 'dark' });
    expect(classifyMobRaceFlags('DEVIL,ATT_ELEC')).toEqual({ raceBonus: 'APPLY_ATTBONUS_DEVIL', element: 'lightning' });
    expect(classifyMobRaceFlags('ANIMAL,ATT_WIND')).toEqual({ raceBonus: 'APPLY_ATTBONUS_ANIMAL', element: 'wind' });
    expect(classifyMobRaceFlags('FIR,ATT_FIREE')).toEqual({ raceBonus: 'APPLY_ATTBONUS_MONSTER', element: 'fire' });
    expect(classifyMobRaceFlags(null, 'MONSTER')).toEqual({ raceBonus: 'APPLY_ATTBONUS_MONSTER', element: 'neutral' });
    expect(classifyMobRaceFlags(null, 'NPC')).toEqual({ raceBonus: null, element: 'neutral' });
  });

  it('rozpoznaje wszystkie osiem kategorii rasowych z flag prototypu', () => {
    const categories = [
      ['ANIMAL', 'APPLY_ATTBONUS_ANIMAL'],
      ['HUMAN', 'APPLY_ATTBONUS_HUMAN'],
      ['UNDEAD', 'APPLY_ATTBONUS_UNDEAD'],
      ['DESERT', 'APPLY_ATTBONUS_DESERT'],
      ['MILGYO', 'APPLY_ATTBONUS_MILGYO'],
      ['INSECT', 'APPLY_ATTBONUS_INSECT'],
      ['ORC', 'APPLY_ATTBONUS_ORC'],
      ['DEVIL', 'APPLY_ATTBONUS_DEVIL']
    ] as const;
    for (const [flag, expected] of categories) {
      expect(classifyMobRaceFlags(flag).raceBonus).toBe(expected);
    }
  });

  it('sumuje bonus rasowy z ogólnym bonusem na potwory i ogranicza jego wartość', () => {
    const target = mob({ raceBonus: 'APPLY_ATTBONUS_UNDEAD' });
    const geared = character({ equipment: {
      weapon: { vnum: 60, name: 'Broń', slot: 'weapon', applies: [
        { type: 'APPLY_ATTBONUS_MONSTER', value: 10 },
        { type: 'APPLY_ATTBONUS_UNDEAD', value: 20 }
      ], values: [] }
    } });
    expect(mobRaceDamageBonus(geared, target)).toBe(30);
    expect(mobRaceDamageBonus(character(), target)).toBe(0);
  });

  it('stosuje odporność na żywioł zwykłego potwora i ogranicza ją do 75%', () => {
    const target = mob({ element: 'wind' });
    const geared = character({ equipment: {
      body: { vnum: 61, name: 'Pancerz', slot: 'body', applies: [{ type: 'APPLY_RESIST_WIND', value: 50 }], values: [] },
      boots: { vnum: 62, name: 'Buty', slot: 'boots', applies: [{ type: 'APPLY_RESIST_WIND', value: 40 }], values: [] }
    } });
    expect(mobElementResistance(geared, target)).toBe(75);
    expect(applyMobElementResistance(100, 50)).toBe(50);
    expect(applyMobElementResistance(100, 100)).toBe(25);
    expect(mobElementResistance(character(), target)).toBe(0);
  });

  it('stosuje odporność na ogień dla błędnej flagi ATT_FIREE z importowanego mob_proto', () => {
    const target = mob(classifyMobRaceFlags('FIR,ATT_FIREE'));
    const geared = character({ equipment: {
      bracelet: { vnum: 63, name: 'Ognisty talizman', slot: 'bracelet', applies: [{ type: 'APPLY_RESIST_FIRE', value: 40 }], values: [] }
    } });
    expect(target.element).toBe('fire');
    expect(mobElementResistance(geared, target)).toBe(40);
    expect(applyMobElementResistance(100, mobElementResistance(geared, target))).toBe(60);
  });

  it('dodaje odporność z aktywnego Smoczego Jadeitu', () => {
    const now = Date.now();
    const jade = character({
      inventory: [{ id: 'jade', name: 'Antyczny Smoczy Jadeit', quantity: 1, source: 'server-proto', vnum: 133000 }],
      alchemy: { dailyResetAt: now + 60_000, dailyFragmentsExchanged: 0, activeUntil: now + 60_000, equippedStoneIds: { jade: 'jade' } }
    });
    expect(mobElementResistance(jade, mob({ element: 'wind' }))).toBe(16);
  });

  it('redukuje rzeczywiste obrażenia od zwykłych potworów dla każdego z sześciu żywiołów', () => {
    const elements = [
      ['fire', 'APPLY_RESIST_FIRE'],
      ['wind', 'APPLY_RESIST_WIND'],
      ['lightning', 'APPLY_RESIST_ELEC'],
      ['ice', 'APPLY_RESIST_ICE'],
      ['earth', 'APPLY_RESIST_EARTH'],
      ['dark', 'APPLY_RESIST_DARK']
    ] as const;
    for (const [element, applyType] of elements) {
      const target = mob({ hp: 10000, damageMin: 20, damageMax: 20, element, drops: [] });
      const base = character({
        hp: 100, maxHp: 100, targetMob: target,
        combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
      });
      const geared = character({
        hp: 100, maxHp: 100, targetMob: target,
        equipment: { bracelet: { vnum: 70, name: 'Talizman żywiołów', slot: 'bracelet', applies: [{ type: applyType, value: 50 }], values: [] } },
        combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
      });
      const plainResult = simulate(base, 3, 3000);
      const gearedResult = simulate(geared, 3, 3000);
      expect(gearedResult.hp).toBeGreaterThan(plainResult.hp);
    }
  });

  it('uwzględnia bonus APPLY_CRITICAL_PCT z ekwipunku w szansie na cios krytyczny', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.2);
    const target = mob({ hp: 10000, damageMin: 0, damageMax: 0, drops: [] });
    const base = character({ attack: 100, targetMob: target, combatState: { enemyHp: 10000, playerClock: 1, enemyClock: 0, skillClock: 0, respawn: 0 } });
    const geared = character({
      attack: 100, targetMob: target,
      equipment: { bracelet: { vnum: 65, name: 'Bransoleta krytyka', slot: 'bracelet', applies: [{ type: 'APPLY_CRITICAL_PCT', value: 100 }], values: [] } },
      combatState: { enemyHp: 10000, playerClock: 1, enemyClock: 0, skillClock: 0, respawn: 0 }
    });
    const plainResult = simulate(base, 2, 2000);
    const gearedResult = simulate(geared, 2, 2000);
    expect(plainResult.battleLog.some(event => event.kind === 'critical')).toBe(false);
    expect(gearedResult.battleLog.some(event => event.kind === 'critical')).toBe(true);
    expect(gearedResult.battleLog.find(event => event.kind === 'critical')?.text).toContain('224 obrażeń');
    expect(equipmentBonuses(geared).criticalChance).toBe(100);
  });

  it('stosuje krytyki i przebicie obrony z enchantów zwykłych potworów dla ataków wręcz i dystansowych', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    for (const battleType of ['MELEE', 'RANGE'] as const) {
      const target = mob({
        hp: 10000,
        damageMin: 100,
        damageMax: 100,
        battleType,
        enchant: { critical: 100, penetrate: 100 },
        drops: []
      });
      const result = simulate(character({
        hp: 1000,
        maxHp: 1000,
        targetMob: target,
        combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 2, skillClock: 0, respawn: 0 }
      }), 1, 1000);
      expect(result.battleLog.some(event => event.text.includes('przebija Twoją obronę'))).toBe(true);
      expect(result.battleLog.some(event => event.text.includes('zadaje cios krytyczny'))).toBe(true);
      expect(result.hp).toBeLessThan(1000);
    }
  });

  it('rzeczywiście zwiększa obrażenia zadawane zwykłemu potworowi dzięki bonusowi rasowemu', () => {
    const target = mob({ hp: 18000, damageMin: 0, damageMax: 0, raceBonus: 'APPLY_ATTBONUS_UNDEAD' });
    const plain = simulate(character({ attack: 100, targetMob: target, combatState: { enemyHp: 18000, playerClock: 1, enemyClock: 0, skillClock: 0, respawn: 0 } }), 2, 2000);
    const geared = simulate(character({
      attack: 100, targetMob: target,
      equipment: { weapon: { vnum: 63, name: 'Broń na nieumarłe', slot: 'weapon', applies: [{ type: 'APPLY_ATTBONUS_UNDEAD', value: 50 }], values: [] } },
      combatState: { enemyHp: 18000, playerClock: 1, enemyClock: 0, skillClock: 0, respawn: 0 }
    }), 2, 2000);
    const damageText = (result: CharacterSave) => result.battleLog.map(event => event.text).find(text => text.includes('Zadajesz'));
    expect(damageText(plain)).toContain('112 obrażeń');
    expect(damageText(geared)).toContain('168 obrażeń');
  });

  it('rzeczywiście zmniejsza obrażenia zwykłego potwora przez odporność żywiołową', () => {
    const target = mob({ hp: 18000, damageMin: 200, damageMax: 200, element: 'wind' });
    const plain = simulate(character({ targetMob: target, combatState: { enemyHp: 18000, playerClock: 0, enemyClock: 2, skillClock: 0, respawn: 0 } }), 3, 3000);
    const geared = simulate(character({
      targetMob: target,
      equipment: { body: { vnum: 64, name: 'Pancerz wiatru', slot: 'body', applies: [{ type: 'APPLY_RESIST_WIND', value: 50 }], values: [0, 0] } },
      combatState: { enemyHp: 18000, playerClock: 0, enemyClock: 2, skillClock: 0, respawn: 0 }
    }), 3, 3000);
    const incomingText = (result: CharacterSave) => result.battleLog.map(event => event.text).find(text => text.includes('zadaje Ci'));
    expect(incomingText(plain)).toContain('192 obrażeń');
    expect(incomingText(geared)).toContain('96 obrażeń');
  });
});

describe('silnik walki i nagród', () => {
  it('sumuje bonusy ekwipunku i wartości broni', () => {
    const c = character({
      equipment: {
        weapon: { vnum: 10, name: 'Miecz', slot: 'weapon', applies: [{ type: 'APPLY_ATT_GRADE_BONUS', value: 3 }], values: [0, 0, 0, 8, 12] },
        body: { vnum: 20, name: 'Zbroja', slot: 'body', applies: [{ type: 'APPLY_MAX_HP', value: 50 }, { type: 'APPLY_DEF_GRADE', value: 2 }], values: [0, 4] }
      }
    });
    expect(equipmentBonuses(c)).toEqual({ attack: 13, defense: 6, maxHp: 50, maxHpPercent: 0, maxMp: 0, maxMpPercent: 0, magicAttack: 0, magicDefense: 0, dodge: 0, blockChance: 0, stunChance: 0, penetrateChance: 0, criticalChance: 0, attackSpeedPercent: 0 });
  });

  it('stosuje płaskie i procentowe bonusy maksymalnego PŻ oraz PE z wyposażenia', () => {
    const equipped = character({
      maxHp: 1000,
      maxMp: 500,
      equipment: {
        body: { vnum: 31, name: 'Zbroja życia', slot: 'body', applies: [
          { type: 'APPLY_MAX_HP', value: 100 },
          { type: 'APPLY_MAX_HP_PCT', value: 10 }
        ], values: [] },
        bracelet: { vnum: 32, name: 'Bransoleta energii', slot: 'bracelet', applies: [
          { type: 'APPLY_MAX_SP', value: 50 },
          { type: 'APPLY_MAX_SP_PCT', value: 20 }
        ], values: [] }
      }
    });
    expect(equipmentBonuses(equipped)).toMatchObject({
      maxHp: 100, maxHpPercent: 10, maxMp: 50, maxMpPercent: 20
    });
    expect(characterBonuses(equipped)).toMatchObject({ maxHp: 386, maxMp: 232 });
  });

  it('przenosi bonusy obrażeń umiejętności i zwykłych ciosów z wyposażenia do walki', () => {
    const equipped = character({
      equipment: {
        earrings: { vnum: 17560, name: 'Szafirowe Kolczyki', slot: 'earrings', applies: [
          { type: 'APPLY_SKILL_DAMAGE_BONUS', value: 12 }
        ], values: [] },
        necklace: { vnum: 17540, name: 'Szmaragdowe Kolczyki', slot: 'necklace', applies: [
          { type: 'APPLY_NORMAL_HIT_DAMAGE_BONUS', value: 8 }
        ], values: [] },
        bracelet: { vnum: 17520, name: 'Granatowe Kolczyki', slot: 'bracelet', applies: [
          { type: 'APPLY_NORMAL_HIT_DEFEND_BONUS', value: 6 }
        ], values: [] }
      }
    });
    expect(characterBonuses(equipped)).toMatchObject({
      skillDamageBonusPercent: 12,
      normalHitDamageBonusPercent: 8,
      normalHitDefendBonusPercent: 6
    });
  });

  it('przelicza bonusy statusu z ekwipunku, w tym INT, WIT, ZRĘ i uniki', () => {
    const equipped = character({
      equipment: {
        weapon: { vnum: 30, name: 'Talizman', slot: 'weapon', applies: [
          { type: 'APPLY_INT', value: 2 },
          { type: 'APPLY_CON', value: 4 },
          { type: 'APPLY_DEX', value: 2 },
          { type: 'APPLY_DODGE', value: 3 }
        ], values: [0, 0, 0, 0, 0] }
      }
    });
    expect(characterBonuses(equipped)).toMatchObject({
      defense: 6,
      maxHp: 320,
      maxMp: 100,
      magicAttack: 10,
      magicDefense: 7,
      dodge: 5
    });
  });

  it('losuje Yang z pełnego zakresu min–max włącznie', () => {
    expect(rollYangReward(4, 6, () => 0)).toBe(4);
    expect(rollYangReward(4, 6, () => 0.5)).toBe(5);
    expect(rollYangReward(4, 6, () => 0.999)).toBe(6);
  });

  it('nie przyznaje ujemnego Yang przy niepoprawnych danych wejściowych', () => {
    expect(rollYangReward(-8, -2, () => 0.5)).toBe(0);
    expect(rollYangReward(8, 2, () => 0.5)).toBe(8);
    expect(rollYangReward(Number.NaN, Number.NaN, () => 0.5)).toBe(0);
  });

  it('bezpiecznie obsługuje niefinitywny wynik losowania Yang', () => {
    expect(rollYangReward(4, 6, () => Number.NaN)).toBe(4);
    expect(rollYangReward(4, 6, () => Number.POSITIVE_INFINITY)).toBe(4);
    expect(rollYangReward(4, 6, () => -0.01)).toBe(4);
    expect(rollYangReward(4, 6, () => 1)).toBe(4);
  });

  it('saturuje liczniki zabójstw na granicy bezpiecznych liczb całkowitych', () => {
    expect(addSafeIntegerCount(Number.MAX_SAFE_INTEGER, 1)).toBe(Number.MAX_SAFE_INTEGER);
    expect(addSafeIntegerCount(Number.MAX_SAFE_INTEGER - 1, 1)).toBe(Number.MAX_SAFE_INTEGER);
    expect(addSafeIntegerCount(-1, 1)).toBe(1);
    expect(addSafeIntegerCount(10, Number.NaN)).toBe(10);
  });

  it('keeps Yang balances within the safe integer range for mob, boss and expedition rewards', () => {
    expect(addYangReward(100, 25)).toBe(125);
    expect(addYangReward(Number.MAX_SAFE_INTEGER - 2, 10)).toBe(Number.MAX_SAFE_INTEGER);
    expect(addYangReward(Number.MAX_SAFE_INTEGER + 1, 10)).toBe(10);
    expect(addYangReward(-10, 5)).toBe(5);
    expect(addYangReward(10, Number.POSITIVE_INFINITY)).toBe(10);
    expect(rollYangReward(Number.MAX_SAFE_INTEGER - 1, Number.MAX_SAFE_INTEGER, () => 0.99)).toBe(Number.MAX_SAFE_INTEGER);
    expect(rollYangReward(0, Number.MAX_SAFE_INTEGER, () => 0.5)).toBe(0);
  });

  it('nie przyznaje EXP, Yang ani dropu przy różnicy co najmniej 20 poziomów (decyzja 18.12.2026)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const c = character({ level: 21, targetMob: mob({ level: 1 }) });
    const result = simulate(c, 2, 2000);
    expect(result.kills).toBe(1);
    expect(result.exp).toBe(0);
    expect(result.yang).toBe(0);
    expect(result.inventory).toHaveLength(0);
  });

  it('przy różnicy 16–19 poziomów nadal przyznaje EXP (próg globalny to 20)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const result = simulate(character({ level: 17, targetMob: mob({ level: 1, exp: 50 }) }), 2, 2000);
    expect(result.kills).toBe(1);
    expect(result.exp).toBe(50);
    expect(result.battleLog.some(event => event.text.includes('nie przyznano EXP'))).toBe(false);
  });

  it('opcja overlevelGap zachowuje próg 16 dla izolowanej Wieży Demonów', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const result = simulate(character({ level: 17, targetMob: mob({ level: 1, exp: 50 }) }), 2, 2000, { overlevelGap: 16 });
    expect(result.kills).toBe(1);
    expect(result.exp).toBe(0);
    expect(result.battleLog.some(event => event.text.includes('zasadą 16 poziomów'))).toBe(true);
  });

  it('stosuje obronę magiczną i fizyczną, nie traktując uniku jako dodatkowej obrony wręcz', () => {
    const magicTarget = mob({ hp: 10000, damageMin: 20, damageMax: 20, battleType: 'MAGIC', drops: [] });
    const meleeTarget = mob({ hp: 10000, damageMin: 20, damageMax: 20, battleType: 'MELEE', drops: [] });
    const base = { hp: 100, magicDefense: 10, targetMob: magicTarget, combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } };
    const magicResult = simulate(character(base), 3, 3000);
    const meleeResult = simulate(character({ ...base, targetMob: meleeTarget }), 3, 3000);
    expect(magicResult.hp).toBe(94);
    expect(meleeResult.hp).toBe(88);
  });

  it('caps accumulated mob Yang at the safe integer limit', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const result = simulate(character({ yang: Number.MAX_SAFE_INTEGER - 1, targetMob: mob() }), 2, 2000);
    expect(result.kills).toBe(1);
    expect(result.yang).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('przyznaje EXP i przedmiot po pokonaniu potwora bez kary poziomów', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const result = simulate(character({ targetMob: mob() }), 2, 2000);
    expect(result.kills).toBe(1);
    expect(result.exp).toBe(30);
    expect(result.inventory).toHaveLength(1);
    expect(result.inventory[0]).toMatchObject({ vnum: 200, quantity: 1, name: 'Testowy miecz' });
  });

  it('does not merge ordinary drops into timed or bonus-bearing Dragon Soul stacks', () => {
    const protectedStacks = [
      { id: 'expired', name: 'Stary przedmiot', quantity: 2, source: 'server-proto' as const, vnum: 200, expiresAt: 1 },
      { id: 'stone', name: 'Diament z bonusem', quantity: 1, source: 'server-proto' as const, vnum: 200, dragonSoulAdditionalApplies: [{ type: 'MAGIC_ATT_GRADE', value: 15 }] }
    ];
    const result = rollDropGroups(protectedStacks, [{
      type: 'drop', killDrop: null,
      entries: [{ itemVnum: 200, itemName: 'Testowy przedmiot', quantity: 1, chanceRaw: 400, extraRaw: [] }]
    }]);
    expect(result.inventory).toHaveLength(3);
    expect(result.inventory.find(item => item.id === 'expired')?.quantity).toBe(2);
    expect(result.inventory.find(item => item.id === 'stone')?.quantity).toBe(1);
    expect(result.inventory.find(item => item.id !== 'expired' && item.id !== 'stone')?.quantity).toBe(1);
  });

  it('nie pozwala ponownie zdobyć Księgi ani Opaski Zapomnienia z tabel dropu', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const result = rollDropGroups([], [{
      type: 'drop', killDrop: null,
      entries: [
        { itemVnum: 70037, itemName: 'Księga Zapomnienia', quantity: 1, chanceRaw: 400, extraRaw: [] },
        { itemVnum: 70039, itemName: 'Opaska Zapomnienia', quantity: 1, chanceRaw: 400, extraRaw: [] },
        { itemVnum: 50300, itemName: 'Księga Umiejętności', quantity: 1, chanceRaw: 400, extraRaw: [] }
      ]
    }]);
    expect(result.dropped.map(item => item.vnum)).toEqual([50300]);
    expect(result.inventory.map(item => item.vnum)).toEqual([50300]);
  });

  it('pomija dropy z nieprawidłowym VNUM lub ilością', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const result = rollMobDrops([], mob({ drops: [{
      type: 'drop', killDrop: null, entries: [
        { itemVnum: 0, itemName: 'Błędny VNUM', quantity: 1, chanceRaw: 400, extraRaw: [] },
        { itemVnum: 203, itemName: 'Ułamek', quantity: 1.5, chanceRaw: 400, extraRaw: [] },
        { itemVnum: 204, itemName: 'NaN', quantity: Number.NaN, chanceRaw: 400, extraRaw: [] },
        { itemVnum: 205, itemName: 'Poprawny', quantity: 2, chanceRaw: 400, extraRaw: [] }
      ]
    }] }), 1, () => 0, () => 1, 1_000);
    expect(result.inventory).toHaveLength(1);
    expect(result.inventory[0]).toMatchObject({ vnum: 205, quantity: 2 });
    expect(result.dropped).toHaveLength(1);
  });


  it('preserves equipped and unequipped Dragon Soul stones after legacy expiry timestamps', () => {
    const now = 90_000;
    const inventory = [
      { id: 'equipped-diamond', name: 'Diament', quantity: 1, source: 'server-proto' as const, vnum: 110000, expiresAt: now - 1 },
      { id: 'bag-ruby', name: 'Rubin', quantity: 1, source: 'server-proto' as const, vnum: 120000, expiresAt: now - 1 }
    ];
    const alchemy = equipDragonSoul(emptyAlchemySave(now), inventory, 'equipped-diamond')!;
    const result = simulate(character({ inventory, alchemy }), 0, now);
    expect(result.inventory.map(item => item.id)).toEqual(['equipped-diamond', 'bag-ruby']);
    expect(activeDragonSoulBonuses(result.alchemy, result.inventory, now).int).toBe(10);
  });

  it('upuszcza odłamek smoczego kamienia i automatycznie tworzy Cor po dziesiątym', () => {
    const now = 50_000;
    const fragments = Array.from({ length: 9 }, (_, index) => ({ id: `fragment-${index}`, name: 'Odłamek Smocz. Kamienia', quantity: 1, source: 'server-proto' as const, vnum: 30270 }));
    const result = rollMobDrops(fragments, mob(), 1, () => 1, () => 0, now, emptyAlchemySave(now));
    expect(result.dropped).toContainEqual(expect.objectContaining({ vnum: 30270, quantity: 1 }));
    expect(result.dropped).toContainEqual(expect.objectContaining({ vnum: 50255, name: 'Cor Draconis (surowe)', quantity: 1 }));
    expect(result.inventory.filter(item => item.vnum === 30270)).toHaveLength(0);
    expect(result.inventory).toContainEqual(expect.objectContaining({ vnum: 50255, quantity: 1 }));
  });

  it('nie generuje odłamka przy nieprawidłowym źródle losowania', () => {
    const result = rollMobDrops([], mob(), 1, () => 1, () => Number.NaN, 50_000, emptyAlchemySave(50_000));
    expect(result.dropped.some(item => item.vnum === 30270 || item.vnum === 50255)).toBe(false);
    expect(result.inventory.some(item => item.vnum === 30270 || item.vnum === 50255)).toBe(false);
  });

  it('migruje zapisane pełne pakiety odłamków przy pierwszej symulacji na dowolnym poziomie', () => {
    const now = 55_000;
    const fragments = [{ id: 'legacy-fragments', name: 'Odłamek Smocz. Kamienia', quantity: 25, source: 'server-proto' as const, vnum: 30270 }];
    const result = simulate(character({ level: 1, inventory: fragments }), 0, now);
    expect(result.inventory.filter(item => item.vnum === 30270)).toHaveLength(1);
    expect(result.inventory.find(item => item.vnum === 30270)?.quantity).toBe(5);
    expect(result.inventory.filter(item => item.vnum === 50255)).toHaveLength(1);
    expect(result.inventory.find(item => item.vnum === 50255)?.quantity).toBe(2);
    expect(result.battleLog.some(event => event.text.includes('automatycznie utworzono 2 Cor Draconis'))).toBe(true);
  });

  it('automatycznie zamienia zgromadzone odłamki dokładnie przy awansie na poziom 30', () => {
    const now = 60_000;
    const fragments = [{ id: 'stored-fragments', name: 'Odłamek Smocz. Kamienia', quantity: 25, source: 'server-proto' as const, vnum: 30270 }];
    const level29 = character({ level: 29, exp: expNeededFor(29) - 1, inventory: fragments });
    const result = grantExp(level29, 1, now);
    expect(result.level).toBe(30);
    expect(result.inventory.filter(item => item.vnum === 30270)).toHaveLength(1);
    expect(result.inventory.find(item => item.vnum === 30270)?.quantity).toBe(5);
    expect(result.inventory.filter(item => item.vnum === 50255)).toHaveLength(1);
    expect(result.inventory.find(item => item.vnum === 50255)?.quantity).toBe(2);
    expect(result.battleLog.some(event => event.text.includes('automatycznie utworzono 2 Cor Draconis'))).toBe(true);
  });

  it('obsługuje grupy limit z poziomem wymaganym i szansą źródłową', () => {
    const group = { type: 'limit' as const, killDrop: null, levelLimit: 75, entries: [
      { itemVnum: 601, itemName: 'Nagroda poziomowa', quantity: 1, chanceRaw: 0.55, extraRaw: [] }
    ] };
    vi.spyOn(Math, 'random').mockReturnValue(0.0054);
    expect(rollDropGroups([], [group], 74).dropped).toEqual([]);
    expect(rollDropGroups([], [group], 75).dropped).toMatchObject([{ vnum: 601, quantity: 1 }]);
  });

  it('nie losuje grup limit bez potwierdzonego levelLimit', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const group = { type: 'limit' as const, killDrop: null, entries: [
      { itemVnum: 602, itemName: 'Bez progu', quantity: 1, chanceRaw: 100, extraRaw: [] }
    ] };
    expect(rollDropGroups([], [group], 99).dropped).toEqual([]);
  });

  it('losuje jeden ważony wpis z grupy typu kill po aktywacji triggera', () => {
    vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.75);
    const result = rollMobDrops([], mob({ drops: [{
      type: 'kill',
      killDrop: 1,
      entries: [
        { itemVnum: 201, itemName: 'Pierwszy', quantity: 1, chanceRaw: 1, extraRaw: [] },
        { itemVnum: 202, itemName: 'Drugi', quantity: 2, chanceRaw: 3, extraRaw: [] }
      ]
    }] }), 1, () => 1, () => 1);
    expect(result.dropped).toHaveLength(1);
    expect(result.dropped[0]).toMatchObject({ vnum: 202, quantity: 2 });
  });
});

describe('walki z bossami', () => {
  const boss: BossRecord = {
    id: 'test-boss',
    name: 'Testowy boss',
    mobType: 'MONSTER',
    level: 10,
    hp: 1,
    attack_min: 0,
    attack_max: 0,
    defense: 0,
    exp: 10,
    yang: 5,
    source: { url: 'https://example.invalid/wiki', page_id: null }
  };

  it('przenosi regenCycle i regenPercent z dokładnego VNUM mob_proto do rekordu bossa', () => {
    const sourceBoss = { ...boss, id: '591' };
    const [enriched] = enrichBossesWithProto([sourceBoss], [{
      id: 591, type: 'MONSTER', battleType: 'MELEE', resistances: {}, enchant: null,
      regenCycle: 29, regenPercent: 32
    }]);
    expect(enriched).toMatchObject({ mobType: 'MONSTER', regenCycle: 29, regenPercent: 32, battleType: 'MELEE' });
  });

  it('zamyka starszą walkę z bossiem COWARD bez przyznawania nagród', () => {
    const now = 100_000;
    const fleeingBoss = { ...boss, id: 'legacy-coward', aiFlags: 'COWARD' };
    const legacyFight = {
      ...character(),
      activeBossFight: { bossId: fleeingBoss.id, bossHp: 1, playerClock: 0, bossClock: 0, skillClock: 0, skillClocks: {} }
    };
    const result = simulateBossFight(legacyFight, fleeingBoss, 10, now);
    expect(result.activeBossFight).toBeNull();
    expect(result.kills).toBe(0);
    expect(result.battleLog.at(-1)?.text).toContain('ucieka');
  });

  it('wstrzymuje regenerację bossa, gdy działa trucizna', () => {
    const now = 100_000;
    const regeneratingBoss = { ...boss, hp: 100, attack_min: 0, attack_max: 0, regenCycle: 2, regenPercent: 10 };
    const started = startBossFight(character({ hp: 100_000, maxHp: 100_000 }), regeneratingBoss, now);
    const poisoned = { ...started, activeBossFight: { ...started.activeBossFight!, bossHp: 90, playerStunSeconds: 100, poisonSeconds: 3 } };
    const result = simulateBossFight(poisoned, regeneratingBoss, 2, now + 2_000);
    expect(result.activeBossFight?.bossHp).toBe(90);
    expect(result.activeBossFight?.bossRegenClock).toBe(0);
  });

  it('regeneruje HP bossa według regenCycle i regenPercent z mob_proto', () => {
    const now = 100_000;
    const regeneratingBoss = { ...boss, hp: 100, attack_min: 0, attack_max: 0, regenCycle: 2, regenPercent: 10 };
    const fighter = character({ hp: 100_000, maxHp: 100_000 });
    const started = startBossFight(fighter, regeneratingBoss, now);
    const wounded = { ...started, activeBossFight: { ...started.activeBossFight!, bossHp: 90, playerStunSeconds: 100 } };
    const result = simulateBossFight(wounded, regeneratingBoss, 2, now + 2_000);
    expect(result.activeBossFight?.bossHp).toBe(100);
    expect(result.activeBossFight?.bossRegenClock).toBe(0);
  });

  it('uwzględnia szybkość ataku z Biologa podczas walki z bossem', () => {
    const now = 100_000;
    const target = { ...boss, hp: 100_000, attack_min: 0, attack_max: 0, defense: 0 };
    const biologist = {
      taskId: null, acceptedCount: 0, nextAttemptAt: 0, completedTaskIds: [],
      permanentBonus: {
        attack: 0, attackPercent: 0, defense: 0, maxHp: 0, maxMp: 0,
        moveSpeedPercent: 0, attackSpeedPercent: 100,
        monsterDamageReductionPercent: 0, playerDamageReductionPercent: 0, playerDamageBonusPercent: 0
      }
    };
    const plain = startBossFight(character({ attack: 100 }), target, now);
    const faster = startBossFight(character({ attack: 100, biologist }), target, now);
    const plainResult = simulateBossFight(plain, target, 1, now + 1_000);
    const fasterResult = simulateBossFight(faster, target, 1, now + 1_000);
    expect(plainResult.activeBossFight?.bossHp).toBe(100_000);
    expect(fasterResult.activeBossFight?.bossHp).toBeLessThan(100_000);
    expect(fasterResult.activeBossFight?.playerClock).toBe(0);
  });

  it('dodaje odporność z aktywnego Smoczego Jadeitu także przeciw bossowi', () => {
    const now = Date.now();
    const jade = character({
      inventory: [{ id: 'jade', name: 'Antyczny Smoczy Jadeit', quantity: 1, source: 'server-proto', vnum: 133000 }],
      alchemy: { dailyResetAt: now + 60_000, dailyFragmentsExchanged: 0, activeUntil: now + 60_000, equippedStoneIds: { jade: 'jade' } }
    });
    expect(dragonSoulStoneForVnum(133000)).toMatchObject({ type: 'jade', grade: 3 });
    expect(activeDragonSoulBonuses(jade.alchemy, jade.inventory).resistances.wind).toBe(16);
    expect(bossElementResistance(jade, { ...boss, element: 'wind' })).toBe(16);
  });

  it('stosuje bonus zwykłego ciosu z wyposażenia również podczas walki z bossem', () => {
    const now = 100_000;
    const target = { ...boss, hp: 100_000, attack_min: 0, attack_max: 0, defense: 0 };
    const plain = character({ attack: 100 });
    const geared = character({
      attack: 100,
      equipment: {
        bracelet: {
          vnum: 17520,
          name: 'Bransoleta siły',
          slot: 'bracelet',
          applies: [{ type: 'APPLY_NORMAL_HIT_DAMAGE_BONUS', value: 50 }],
          values: []
        }
      }
    });
    const plainResult = simulateBossFight(startBossFight(plain, target, now), target, 2, now + 2_000);
    const gearedResult = simulateBossFight(startBossFight(geared, target, now), target, 2, now + 2_000);
    expect(gearedResult.activeBossFight?.bossHp).toBeLessThan(plainResult.activeBossFight?.bossHp ?? target.hp!);
  });

  it('aktywny Onyks blokuje atak wręcz i unika ataku dystansowego bossa', () => {
    const now = Date.now();
    const makeDefender = (type: 'BLOCK' | 'DODGE') => {
      const inventory = [{
        id: `onyx-boss-${type}`, name: 'Antyczny Smoczy Onyks', quantity: 1,
        source: 'server-proto' as const, vnum: 163000,
        dragonSoulAdditionalApplies: [{ type, value: 100 }]
      }];
      const alchemy = equipDragonSoul(emptyAlchemySave(now), inventory, inventory[0].id)!;
      return character({ inventory, alchemy, hp: 100, maxHp: 100, attack: 1 });
    };
    const meleeBoss = { ...boss, hp: 18_000, attack_min: 200, attack_max: 200, battleType: 'MELEE' };
    const rangedBoss = { ...boss, id: 'ranged-test-boss', hp: 18_000, attack_min: 200, attack_max: 200, battleType: 'RANGE' };
    const meleeResult = simulateBossFight(startBossFight(makeDefender('BLOCK'), meleeBoss, now), meleeBoss, 4, now + 4_000);
    const rangedResult = simulateBossFight(startBossFight(makeDefender('DODGE'), rangedBoss, now), rangedBoss, 4, now + 4_000);
    expect(meleeResult.hp).toBe(100);
    expect(rangedResult.hp).toBe(100);
  });

  it('blokuje rozpoczęcie walki z bossem podczas aktywnej wyprawy', () => {
    const activeExpedition = startExpedition(character(), 'Ruiny', 60, 1000);
    expect(canFightBoss(activeExpedition, boss, 1000)).toBe(false);
    expect(startBossFight(activeExpedition, boss, 1000).activeBossFight).toBeFalsy();
  });

  it('odrzuca niekompletne, ujemne i niefinitywne dane bossa', () => {
    expect(isBossCombatDataValid(boss)).toBe(true);
    expect(isBossCombatDataValid({ ...boss, yang: -1 })).toBe(false);
    expect(isBossCombatDataValid({ ...boss, exp: Number.NaN })).toBe(false);
    expect(isBossCombatDataValid({ ...boss, yang: 1.5 })).toBe(false);
    expect(isBossCombatDataValid({ ...boss, defense: null })).toBe(false);
    expect(isBossCombatDataValid({ ...boss, attack_max: -1 })).toBe(false);
    expect(canFightBoss(character(), { ...boss, yang: -1 })).toBe(false);
  });

  it('odrzuca rekordy bossów z placeholderami i współrzędnymi zamiast nazwy', () => {
    for (const name of ['NoNAme', '????', '??? ???', '?????????', '. 72 498', '.233 780', '· 345 361', '']) {
      expect(isBossNameUsable(name), name).toBe(false);
      expect(isBossCombatDataValid({ ...boss, name })).toBe(false);
      expect(canFightBoss(character(), { ...boss, name }, 1000)).toBe(false);
    }
    for (const name of ['Beran-Setaou', 'Elit. Wódz Orków', 'Pirat Tanaka']) {
      expect(isBossNameUsable(name), name).toBe(true);
    }
  });

  it('odrzuca bossów bez zweryfikowanego typu mob_proto', () => {
    const { mobType: _knownType, ...unclassified } = boss;
    expect(isBossCombatDataValid(unclassified)).toBe(false);
    expect(canFightBoss(character(), unclassified, 1000)).toBe(false);
    for (const mobType of ['NPC', 'WARP', 'GOTO', 'DOOR', 'BUILDING', 'UNKNOWN']) {
      expect(isBossCombatDataValid({ ...boss, mobType }), mobType).toBe(false);
    }
  });

  it('nie pozwala walczyć z NPC, bramami, budynkami ani punktami teleportacji', () => {
    for (const mobType of ['NPC', 'GOTO', 'DOOR', 'BUILDING']) {
      expect(isBossCombatDataValid({ ...boss, mobType }), mobType).toBe(false);
      expect(canFightBoss(character(), { ...boss, mobType }, 1000), mobType).toBe(false);
    }
    expect(isBossCombatDataValid({ ...boss, mobType: 'MONSTER' })).toBe(true);
    expect(isBossCombatDataValid({ ...boss, mobType: 'STONE' })).toBe(true);
  });

  it('przenosi flagę COWARD z mob_proto i wyklucza uciekającego przeciwnika z walk solo', () => {
    const [enriched] = enrichBossesWithProto([{ ...boss, id: '5001', name: 'Pirat Tanaka' }], [{
      id: 5001, type: 'MONSTER', aiFlags: 'COWARD', battleType: 'MELEE',
      resistances: {}, enchant: null, regenCycle: 0, regenPercent: 0
    }]);
    expect(enriched.name).toBe('Pirat Tanaka');
    expect(enriched.aiFlags).toBe('COWARD');
    expect(isBossCombatDataValid(enriched)).toBe(false);
    expect(canFightBoss(character(), enriched, 1000)).toBe(false);
  });

  it('przypisuje rasę i żywioł bossa na podstawie zweryfikowanych danych Wiki', () => {
    const [enriched] = enrichBossesFromWiki([boss], [{
      id: 'mw:123',
      name: boss.name,
      normalized: { grade: 5, race: 'Nieumarli', element: 'Element Wiatru' }
    }]);
    expect(enriched.raceBonus).toBe('APPLY_ATTBONUS_UNDEAD');
    expect(enriched.element).toBe('wind');
  });

  it('obsługuje wszystkie sześć żywiołów w odporności wyposażenia na bossów', () => {
    const applies = [
      ['APPLY_RESIST_FIRE', 'fire'],
      ['APPLY_RESIST_WIND', 'wind'],
      ['APPLY_RESIST_ELEC', 'lightning'],
      ['APPLY_RESIST_ICE', 'ice'],
      ['APPLY_RESIST_EARTH', 'earth'],
      ['APPLY_RESIST_DARK', 'dark']
    ] as const;
    for (const [type, element] of applies) {
      const equipped = character({
        equipment: { bracelet: { vnum: 91, name: 'Talizman żywiołów', slot: 'bracelet', values: [], applies: [{ type, value: 40 }] } }
      });
      expect(bossElementResistance(equipped, { ...boss, element })).toBe(40);
      expect(applyBossElementResistance(100, bossElementResistance(equipped, { ...boss, element }))).toBe(60);
    }
  });

  it('łączy typ ataku i odporności bossa z prototypem po dokładnym VNUM', () => {
    const vnumBoss = { ...boss, id: '591' };
    const [enriched] = enrichBossesWithProto([vnumBoss], [{
      id: 591,
      battleType: 'RANGE',
      resistances: { bow: 25, magic: 10 },
      enchant: { poison: 5, stun: 10, critical: 0, penetrate: 0 }
    }]);
    expect(enriched.battleType).toBe('RANGE');
    expect(enriched.resistances).toEqual({ bow: 25, magic: 10 });
    expect(enriched.enchant).toEqual({ poison: 5, stun: 10, critical: 0, penetrate: 0 });
    expect(enrichBossesWithProto([vnumBoss], [{ id: 9999, battleType: 'MAGIC', resistances: {} }])[0]).toBe(vnumBoss);
  });

  it('przypisuje bezpieczne wartości domyślne bossom z brakującymi danymi Wiki i obsługuje odporność na lód', () => {
    const [enriched] = enrichBossesFromWiki([boss], [{
      name: boss.name,
      normalized: { grade: 5, race: null, element: null }
    }]);
    expect(enriched.raceBonus).toBe('APPLY_ATTBONUS_MONSTER');
    expect(enriched.element).toBe('neutral');
    expect(bossElementResistance(character({ equipment: {
      bracelet: { vnum: 20, name: 'Nieobsługiwana odporność', slot: 'bracelet', applies: [{ type: 'APPLY_RESIST_ICE', value: 30 }], values: [] }
    } }), { ...boss, element: 'ice' })).toBe(30);
  });

  it('nie przypisuje bonusów na podstawie zwykłych potworów ani nie nadpisuje ręcznych danych', () => {
    const [ordinary] = enrichBossesFromWiki([boss], [{
      name: boss.name,
      normalized: { grade: 4, race: 'Nieumarli', element: 'Element Wiatru' }
    }]);
    expect(ordinary.raceBonus).toBeUndefined();
    expect(ordinary.element).toBeUndefined();
    const [explicit] = enrichBossesFromWiki([{ ...boss, raceBonus: 'APPLY_ATTBONUS_DEVIL', element: 'fire' }], [{
      name: boss.name,
      normalized: { grade: 5, race: 'Nieumarli', element: 'Element Wiatru' }
    }]);
    expect(explicit.raceBonus).toBe('APPLY_ATTBONUS_DEVIL');
    expect(explicit.element).toBe('fire');
  });

  it('zwiększa obrażenia dzięki bonusowi silny przeciwko rasie bossa', () => {
    const undeadBoss = { ...boss, raceBonus: 'APPLY_ATTBONUS_UNDEAD' as const };
    const geared = character({ equipment: {
      weapon: { vnum: 10, name: 'Broń na nieumarłe', slot: 'weapon', applies: [{ type: 'APPLY_ATTBONUS_UNDEAD', value: 20 }], values: [0, 0, 0, 0, 0] },
      bracelet: { vnum: 11, name: 'Bransoleta', slot: 'bracelet', applies: [{ type: 'APPLY_ATTBONUS_UNDEAD', value: 15 }], values: [] }
    } });
    expect(bossRaceDamageBonus(geared, undeadBoss)).toBe(35);
    const genericGear = character({ equipment: {
      weapon: { vnum: 14, name: 'Broń na potwory', slot: 'weapon', applies: [{ type: 'APPLY_ATTBONUS_MONSTER', value: 10 }], values: [] },
      bracelet: { vnum: 15, name: 'Bonus rasowy', slot: 'bracelet', applies: [{ type: 'APPLY_ATTBONUS_UNDEAD', value: 15 }], values: [] }
    } });
    expect(bossRaceDamageBonus(genericGear, undeadBoss)).toBe(25);
    expect(bossRaceDamageBonus(character(), undeadBoss)).toBe(0);
  });

  it('ustawia Beranowi dłuższy endgame time-to-kill bez zmiany jego danych źródłowych', () => {
    const beran = { ...boss, id: '2493', name: 'Beran-Setaou', hp: 5_000_000, defense: 739 };
    expect(bossTargetHits(beran)).toBe(900);
    expect(bossTargetHits(boss)).toBe(180);
    expect(soloBossDamage(1, 999, beran.hp!, 0, bossTargetHits(beran))).toBe(5_556);
    expect(beran.hp).toBe(5_000_000);
    expect(beran.defense).toBe(739);
  });

  it('zachowuje pełną pulę Yang Beran-Setaou po zwycięstwie', () => {
    const beran = { ...boss, id: '2493', name: 'Beran-Setaou', level: 97, hp: 5_000_000, attack_min: 150, attack_max: 278, defense: 739, exp: 3_564_000, yang: 29_250_000, raceBonus: 'APPLY_ATTBONUS_MONSTER' as const };
    const endgameFighter = character({ attack: 10_000_000, defense: 10_000_000, maxHp: 10_000_000, hp: 10_000_000 });
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const now = 5_000;
    const result = simulateBossFight(startBossFight(endgameFighter, beran, now), beran, 2, now + 2_000);
    expect(result.activeBossFight).toBeNull();
    expect(result.yang).toBe(29_250_000);
  });

  it('łączy bonus broni, wyglądu łowcy i aktywnego kompana przeciw Beran-Setaou', () => {
    const beran = { ...boss, id: '2493', name: 'Beran-Setaou', level: 97, hp: 5_000_000, attack_min: 150, attack_max: 278, defense: 739, exp: 3_564_000, yang: 29_250_000, raceBonus: 'APPLY_ATTBONUS_MONSTER' as const };
    const fighter = character({
      equipment: {
        weapon: { vnum: 10, name: 'Broń endgame', slot: 'weapon', applies: [{ type: 'APPLY_ATTBONUS_MONSTER', value: 25 }], values: [] },
        costumeBody: { vnum: 41001, name: 'Kostium Zająca (brąz.)', slot: 'costumeBody', applies: [{ type: 'APPLY_ATTBONUS_MONSTER', value: 10 }], values: [] },
        costumeHair: { vnum: 45143, name: 'Maska Tengu+', slot: 'costumeHair', applies: [{ type: 'APPLY_ATTBONUS_MONSTER', value: 30 }], values: [] }
      },
      timedExpeditionBuffs: [
        { id: 'hunters-appearance', name: 'Wygląd Łowcy', expiresAt: 10_000, maxHp: 2_000, monsterDamagePercent: 10 },
        { id: 'mini-azrael', name: 'Mini Azrael', expiresAt: 10_000, maxHp: 500, monsterDamagePercent: 20 }
      ]
    });
    expect(isBossCombatDataValid(beran)).toBe(true);
    expect(beran.yang).toBe(29_250_000);
    expect(bossRaceDamageBonus(fighter, beran, 5_000)).toBe(95);
    expect(bossRaceDamageBonus(fighter, beran, 11_000)).toBe(65);

    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const now = 5_000;
    const unbuffed = character({ attack: 100 });
    const plainFight = simulateBossFight(startBossFight(unbuffed, beran, now), beran, 2, now + 2_000);
    const gearedFight = simulateBossFight(startBossFight(fighter, beran, now), beran, 2, now + 2_000);
    expect(gearedFight.activeBossFight!.bossHp).toBeLessThan(plainFight.activeBossFight!.bossHp);
  });

  it('zmniejsza obrażenia żywiołowe bossa dzięki odporności z wyposażenia', () => {
    const windBoss = { ...boss, element: 'wind' as const };
    const geared = character({ equipment: {
      body: { vnum: 12, name: 'Pancerz wiatru', slot: 'body', applies: [{ type: 'APPLY_RESIST_WIND', value: 20 }], values: [] },
      boots: { vnum: 13, name: 'Buty', slot: 'boots', applies: [{ type: 'APPLY_RESIST_WIND', value: 15 }], values: [] }
    } });
    expect(bossElementResistance(geared, windBoss)).toBe(35);
    expect(applyBossElementResistance(100, 35)).toBe(65);
    expect(applyBossElementResistance(100, 100)).toBe(25);
    expect(bossElementResistance(character(), windBoss)).toBe(0);
  });

  it('pokazuje wszystkie sześć rodzajów odporności żywiołowej w podsumowaniu wyposażenia', () => {
    const applies = [
      ['APPLY_RESIST_FIRE', 'Odporność na Ogień 10%'],
      ['APPLY_RESIST_WIND', 'Odporność na Wiatr 10%'],
      ['APPLY_RESIST_ELEC', 'Odporność na Błyskawice 10%'],
      ['APPLY_RESIST_ICE', 'Odporność na Lód 10%'],
      ['APPLY_RESIST_EARTH', 'Odporność na Ziemia 10%'],
      ['APPLY_RESIST_DARK', 'Odporność na Mrok 10%']
    ] as const;
    const equipped = character({
      equipment: { bracelet: { vnum: 42, name: 'Talizman żywiołów', slot: 'bracelet', values: [], applies: applies.map(([type]) => ({ type, value: 10 })) } }
    });
    const summary = equipmentBossBonusSummary(equipped);
    for (const [, label] of applies) expect(summary).toContain(label);
  });

  it('pokazuje czytelne sumy bonusów rasowych i odporności z wyposażenia', () => {
    const geared = character({ equipment: {
      weapon: { vnum: 40, name: 'Miecz', slot: 'weapon', applies: [
        { type: 'APPLY_ATTBONUS_UNDEAD', value: 10 },
        { type: 'APPLY_ATTBONUS_UNDEAD', value: 5 }
      ], values: [] },
      bracelet: { vnum: 41, name: 'Bransoleta', slot: 'bracelet', applies: [
        { type: 'APPLY_RESIST_WIND', value: 20 }
      ], values: [] }
    } });
    expect(equipmentBossBonusSummary(geared)).toEqual([
      'Silny przeciwko Nieumarli +15%',
      'Odporność na Wiatr 20%'
    ]);
  });

  it('ogranicza odporność i bonus rasowy oraz ignoruje ujemne lub niefinitywne wartości', () => {
    const undead = { ...boss, raceBonus: 'APPLY_ATTBONUS_UNDEAD' as const };
    const geared = character({ equipment: {
      weapon: { vnum: 30, name: 'Broń', slot: 'weapon', applies: [
        { type: 'APPLY_ATTBONUS_UNDEAD', value: 80 },
        { type: 'APPLY_ATTBONUS_UNDEAD', value: 80 },
        { type: 'APPLY_ATTBONUS_UNDEAD', value: -50 },
        { type: 'APPLY_ATTBONUS_UNDEAD', value: Number.NaN }
      ], values: [] },
      body: { vnum: 31, name: 'Pancerz', slot: 'body', applies: [
        { type: 'APPLY_RESIST_WIND', value: 60 },
        { type: 'APPLY_RESIST_WIND', value: 60 },
        { type: 'APPLY_RESIST_WIND', value: -20 },
        { type: 'APPLY_RESIST_WIND', value: Number.POSITIVE_INFINITY }
      ], values: [] }
    } });
    expect(bossRaceDamageBonus(geared, undead)).toBe(100);
    expect(bossElementResistance(geared, { ...boss, element: 'wind' })).toBe(75);
  });

  it('obcina nadmiarowe PŻ po wygaśnięciu czasowego bonusu', () => {
    const now = 4_000;
    const timedBuff = { id: 'temporary-hp', name: 'Tymczasowe PŻ', expiresAt: 2_500, maxHp: 100, monsterDamagePercent: 0 };
    const mobFighter = character({ hp: 1_250, maxHp: 1_000, autoCombat: false, timedExpeditionBuffs: [timedBuff] });
    const mobResult = simulate(mobFighter, 3, now);
    const expectedMaxHp = mobFighter.maxHp + characterBonuses(mobFighter, 3_000).maxHp;
    expect(mobResult.hp).toBe(expectedMaxHp);

    const targetBoss: BossRecord = {
      id: 'temporary-hp-boss', name: 'Boss testowy', mobType: 'MONSTER', level: 10, hp: 18_000,
      attack_min: 0, attack_max: 0, defense: 0, exp: 10, yang: 5,
      source: { url: 'https://example.invalid/wiki', page_id: null }
    };
    const bossFighter = startBossFight(character({ hp: 1_250, maxHp: 1_000, attack: 0, timedExpeditionBuffs: [timedBuff] }), targetBoss, 1_000);
    const bossResult = simulateBossFight(bossFighter, targetBoss, 3, now);
    expect(bossResult.hp).toBeLessThanOrEqual(expectedMaxHp);
  });

  it('rozlicza czasowy bonus maksymalnych PŻ według chwili symulacji offline', () => {
    const fighter = character({
      timedExpeditionBuffs: [
        { id: 'active', name: 'Aktywny', expiresAt: 3_000, maxHp: 2_000, monsterDamagePercent: 0 },
        { id: 'expired', name: 'Wygasły', expiresAt: 1_000, maxHp: 5_000, monsterDamagePercent: 0 }
      ]
    });
    expect(characterBonuses(fighter, 2_000).maxHp).toBe(characterBonuses(character(), 2_000).maxHp + 2_000);
    expect(characterBonuses(fighter, 4_000).maxHp).toBe(characterBonuses(character(), 4_000).maxHp);
  });

  it('uwzględnia czas trwania bonusów wypraw i zwierzaków według czasu symulacji', () => {
    const activeAt = 2_000;
    const buffs = [
      { id: 'active', name: 'Aktywny', expiresAt: 3_000, maxHp: 0, monsterDamagePercent: 10 },
      { id: 'expired', name: 'Wygasły', expiresAt: 1_000, maxHp: 0, monsterDamagePercent: 50 }
    ];
    const fighter = character({ timedExpeditionBuffs: buffs });
    const target = mob({ raceBonus: 'APPLY_ATTBONUS_UNDEAD' });
    const targetBoss = { ...boss, raceBonus: 'APPLY_ATTBONUS_UNDEAD' as const };

    expect(mobRaceDamageBonus(fighter, target, activeAt)).toBe(10);
    expect(mobRaceDamageBonus(fighter, target, 4_000)).toBe(0);
    expect(bossRaceDamageBonus(fighter, targetBoss, activeAt)).toBe(10);
    expect(bossRaceDamageBonus(fighter, targetBoss, 4_000)).toBe(0);
    const unclassifiedMob = mob({ raceBonus: undefined });
    const unclassifiedBoss = { ...boss, raceBonus: undefined };
    expect(mobRaceDamageBonus(fighter, unclassifiedMob, activeAt)).toBe(10);
    expect(bossRaceDamageBonus(fighter, unclassifiedBoss, activeAt)).toBe(10);
  });

  it('rzeczywiście zwiększa obrażenia w symulacji walki z bossem po założeniu bonusu rasowego', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const target = { ...boss, hp: 18000, attack_min: 0, attack_max: 0, raceBonus: 'APPLY_ATTBONUS_UNDEAD' as const };
    const plain = startBossFight(character({ attack: 100 }), target, 1000);
    const geared = startBossFight(character({
      attack: 100,
      equipment: {
        weapon: { vnum: 50, name: 'Broń na nieumarłe', slot: 'weapon', applies: [{ type: 'APPLY_ATTBONUS_UNDEAD', value: 50 }], values: [] }
      }
    }), target, 1000);
    const plainResult = simulateBossFight(plain, target, 2, 3000);
    const gearedResult = simulateBossFight(geared, target, 2, 3000);
    const damageText = (result: CharacterSave) => result.battleLog.map(event => event.text).filter(text => text.includes('Zadajesz bossowi')).at(-1);
    expect(damageText(plainResult)).toContain('112 obrażeń');
    expect(damageText(gearedResult)).toContain('168 obrażeń');
  });

  it('rozlicza czasowy bonus obrażeń bossa według chwili każdego ataku offline', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const target = { ...boss, hp: 18_000, attack_min: 0, attack_max: 0, raceBonus: undefined };
    const fighter = character({
      attack: 100,
      timedExpeditionBuffs: [{ id: 'hunter', name: 'Błogosławieństwo Łowcy', expiresAt: 4_000, maxHp: 0, monsterDamagePercent: 10 }]
    });
    const started = startBossFight(fighter, target, 1_000);
    const result = simulateBossFight(started, target, 4, 5_000);
    const attacks = result.battleLog.map(event => event.text).filter(text => text.includes('Zadajesz bossowi'));
    expect(attacks).toHaveLength(2);
    expect(attacks[0]).toContain('123 obrażeń');
    expect(attacks[1]).toContain('112 obrażeń');
  });

  it('skaluje obrażenia umiejętności także podczas walki z bossem statystyką główną klasy', () => {
    const target = { ...boss, hp: 1000, attack_min: 0, attack_max: 0, defense: 0 };
    const skillProgress = {
      'mw:366': { basicPoints: 1, mastery: 'basic' as const, bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 }
    };
    const makeFighter = (str: number) => {
      const started = startBossFight(character({
        attack: 20,
        status: { vit: 4, int: 3, str, dex: 3 },
        skillProgress
      }), target, 1000);
      return {
        ...started,
        activeBossFight: {
          ...started.activeBossFight!,
          skillClocks: { 'mw:366': 15 }
        }
      };
    };
    const baseline = simulateBossFight(makeFighter(6), target, 2, 3000);
    const stronger = simulateBossFight(makeFighter(16), target, 2, 3000);
    const damageText = (result: CharacterSave) => result.battleLog.map(event => event.text).filter(text => text.includes('Zadajesz bossowi')).at(-1);
    const damageValue = (result: CharacterSave) => Number(damageText(result)?.match(/([0-9]+) obrażeń/)?.[1] ?? 0);
    expect(damageValue(baseline)).toBeGreaterThan(0);
    expect(damageValue(stronger)).toBeGreaterThan(damageValue(baseline));
  });

  it('stosuje dodatkowy bonus obrażeń umiejętności także w walce z bossem', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const now = Date.now();
    const target = { ...boss, hp: 18000, attack_min: 0, attack_max: 0, defense: 0 };
    const skillProgress = {
      'mw:366': { basicPoints: 1, mastery: 'basic' as const, bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 }
    };
    const alchemy = { dailyResetAt: now + 60_000, dailyFragmentsExchanged: 0, activeUntil: now + 60_000, equippedStoneIds: { diamond: 'diamond' } };
    const diamond = { id: 'diamond', name: 'Szlifowany Smoczy Diament', quantity: 1, source: 'server-proto' as const, vnum: 111000 };
    const makeFighter = (withBonus: boolean) => {
      const started = startBossFight(character({
        attack: 1000,
        status: { vit: 4, int: 3, str: 6, dex: 3 },
        skillProgress,
        inventory: [withBonus ? { ...diamond, dragonSoulAdditionalApplies: [{ type: 'SKILL_DAMAGE_BONUS', value: 15 }] } : diamond],
        alchemy
      }), target, 1000);
      return { ...started, activeBossFight: { ...started.activeBossFight!, skillClocks: { 'mw:366': 15 } } };
    };
    expect(characterBonuses(makeFighter(true)).skillDamageBonusPercent).toBe(15);
    const base = simulateBossFight(makeFighter(false), target, 2, now + 2000);
    const boosted = simulateBossFight(makeFighter(true), target, 2, now + 2000);
    const damageValue = (result: CharacterSave) => Number(result.battleLog.map(event => event.text).filter(text => text.includes('Zadajesz bossowi')).at(-1)?.match(/([0-9]+) obrażeń/)?.[1] ?? 0);
    expect(damageValue(boosted)).toBeGreaterThan(damageValue(base));
  });


  it('stosuje NORMAL_HIT_DEFEND_BONUS Smoczego Rubinu przeciw zwykłym atakom mobów', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const now = Date.now();
    const target = mob({ hp: 10000, damageMin: 100, damageMax: 100, battleType: 'MELEE', drops: [] });
    const ruby = { id: 'ruby-mob-defense', name: 'Szlifowany Smoczy Rubin', quantity: 1, source: 'server-proto' as const, vnum: 121000 };
    const alchemy = { dailyResetAt: now + 60_000, dailyFragmentsExchanged: 0, activeUntil: now + 60_000, equippedStoneIds: { ruby: ruby.id } };
    const combatState = { enemyHp: 10000, playerClock: 0, enemyClock: 2, skillClock: 0, respawn: 0 };
    const makeFighter = (withDefense: boolean) => character({
      hp: 1000, maxHp: 1000, attack: 0, targetMob: target, combatState,
      inventory: [withDefense ? { ...ruby, dragonSoulAdditionalApplies: [{ type: 'NORMAL_HIT_DEFEND_BONUS', value: 15 }] } : ruby],
      alchemy
    });
    const baseline = simulate(makeFighter(false), 1, now + 1000);
    const defended = simulate(makeFighter(true), 1, now + 1000);
    expect(defended.hp - baseline.hp).toBe(14);
  });

  it('stosuje NORMAL_HIT_DEFEND_BONUS Smoczego Rubinu przeciw zwykłym atakom bossa', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const now = Date.now();
    const targetBoss = { ...boss, hp: 18000, attack_min: 100, attack_max: 100, defense: 0, battleType: 'MELEE' };
    const ruby = { id: 'ruby-defense', name: 'Szlifowany Smoczy Rubin', quantity: 1, source: 'server-proto' as const, vnum: 121000 };
    const alchemy = { dailyResetAt: now + 60_000, dailyFragmentsExchanged: 0, activeUntil: now + 60_000, equippedStoneIds: { ruby: ruby.id } };
    const makeFighter = (withDefense: boolean) => startBossFight(character({
      hp: 1000, maxHp: 1000, attack: 0,
      inventory: [withDefense ? { ...ruby, dragonSoulAdditionalApplies: [{ type: 'NORMAL_HIT_DEFEND_BONUS', value: 15 }] } : ruby],
      alchemy
    }), targetBoss, now);
    const baseline = simulateBossFight(makeFighter(false), targetBoss, 4, now + 4000);
    const defended = simulateBossFight(makeFighter(true), targetBoss, 4, now + 4000);
    expect(characterBonuses(makeFighter(true)).normalHitDefendBonusPercent).toBe(15);
    // B1: cios = moc 100 − obrona postaci; Rubin −15% obrażeń.
    expect(defended.hp - baseline.hp).toBe(14);
  });

  it('wykonuje ostatni tick trucizny i podpalenia przed wygaśnięciem efektów na mobie', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const target = mob({ hp: 1000, damageMin: 0, damageMax: 0, drops: [] });
    const fighter = character({
      attack: 0, targetMob: target,
      combatState: { enemyHp: 1000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0, poisonSeconds: 3, burnSeconds: 3, effectClock: 0 }
    });

    const result = simulate(fighter, 3, 3000);

    expect(result.battleLog.some(event => event.text.includes('Trucizna zadaje 15 obrażeń'))).toBe(true);
    expect(result.battleLog.some(event => event.text.includes('Ogień zadaje 20 obrażeń'))).toBe(true);
    expect(result.combatState.poisonSeconds).toBe(0);
    expect(result.combatState.burnSeconds).toBe(0);
  });

  it('czyści efekty przypisane do potwora po jego pokonaniu', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const target = mob({ hp: 1, damageMin: 0, damageMax: 0, drops: [] });
    const fighter = character({
      targetMob: target,
      combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0, poisonSeconds: 9, burnSeconds: 6, slowSeconds: 4, stunSeconds: 2, effectClock: 2 }
    });

    const result = simulate(fighter, 1, 1000);

    expect(result.kills).toBe(1);
    expect(result.combatState.enemyHp).toBe(1);
    expect(result.combatState.poisonSeconds).toBe(0);
    expect(result.combatState.burnSeconds).toBe(0);
    expect(result.combatState.slowSeconds).toBe(0);
    expect(result.combatState.stunSeconds).toBe(0);
    expect(result.combatState.effectClock).toBe(0);
  });

  it('przyznaje nagrody i nie atakuje nowego potwora, gdy trucizna dobija cel', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const target = mob({ hp: 1, damageMin: 1, damageMax: 1, drops: [] });
    const fighter = character({
      targetMob: target,
      combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0, poisonSeconds: 3, effectClock: 2 }
    });

    const result = simulate(fighter, 1, 1000);

    expect(result.kills).toBe(1);
    expect(result.exp).toBe(30);
    expect(result.yang).toBe(6);
    expect(result.combatState.enemyHp).toBe(1);
    expect(result.battleLog.some(event => event.text.includes('Trucizna zadaje 1 obrażeń'))).toBe(true);
    expect(result.battleLog.some(event => event.text.includes('Pokonano Testowy potwór'))).toBe(true);
    expect(result.battleLog.some(event => event.text.includes('zadaje Ci'))).toBe(false);
  });

  it('przyznaje nagrody, EXP i Yang, gdy odbicie zabije zwykłego potwora', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const now = Date.now();
    const ruby = { id: 'ruby-reflect-kill', name: 'Szlifowany Smoczy Rubin', quantity: 1, source: 'server-proto' as const, vnum: 121000 };
    const alchemy = { ...emptyAlchemySave(now), equippedStoneIds: { ruby: ruby.id } };
    const target = mob({ hp: 10, damageMin: 100, damageMax: 100, battleType: 'MELEE', drops: [] });
    const fighter = character({
      hp: 100, maxHp: 100, attack: 0, defense: 0, targetMob: target,
      inventory: [{ ...ruby, dragonSoulAdditionalApplies: [{ type: 'REFLECT_MELEE', value: 50 }] }],
      alchemy,
      combatState: { enemyHp: 10, playerClock: 0, enemyClock: 2, skillClock: 0, respawn: 0 }
    });

    const result = simulate(fighter, 1, now + 1000);

    expect(result.kills).toBe(1);
    expect(result.exp).toBe(30);
    expect(result.yang).toBe(6);
    expect(result.combatState.enemyHp).toBe(10);
    expect(result.battleLog.some(event => event.text.includes('Pokonano Testowy potwór'))).toBe(true);
    expect(result.battleLog.some(event => event.text.includes('Odbijasz') && event.text.includes('obrażeń'))).toBe(true);
  });

  it('odbija część obrażeń ataków wręcz potworów i bossów dzięki Smoczej Alchemii', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const now = Date.now();
    const ruby = { id: 'ruby', name: 'Szlifowany Smoczy Rubin', quantity: 1, source: 'server-proto' as const, vnum: 121000 };
    const alchemy = { dailyResetAt: now + 60_000, dailyFragmentsExchanged: 0, activeUntil: now + 60_000, equippedStoneIds: { ruby: 'ruby' } };
    const target = mob({ hp: 10000, damageMin: 20, damageMax: 20, battleType: 'MELEE', drops: [] });
    const makeMobFighter = (withReflect: boolean) => character({
      hp: 1000, maxHp: 1000, attack: 0, targetMob: target,
      inventory: [withReflect ? { ...ruby, dragonSoulAdditionalApplies: [{ type: 'REFLECT_MELEE', value: 50 }] } : ruby],
      alchemy,
      combatState: { enemyHp: 10000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
    });
    const mobBase = simulate(makeMobFighter(false), 3, now + 3000);
    const mobReflected = simulate(makeMobFighter(true), 3, now + 3000);
    expect(mobReflected.combatState.enemyHp).toBeLessThan(mobBase.combatState.enemyHp);

    const targetBoss = { ...boss, hp: 18000, attack_min: 20, attack_max: 20, defense: 0, battleType: 'MELEE' };
    const makeBossFighter = (withReflect: boolean) => startBossFight(character({
      hp: 1000, maxHp: 1000, attack: 0, inventory: [withReflect ? { ...ruby, dragonSoulAdditionalApplies: [{ type: 'REFLECT_MELEE', value: 50 }] } : ruby], alchemy
    }), targetBoss, now);
    const bossBase = simulateBossFight(makeBossFighter(false), targetBoss, 4, now + 4000);
    const bossReflected = simulateBossFight(makeBossFighter(true), targetBoss, 4, now + 4000);
    expect(bossReflected.activeBossFight?.bossHp).toBeLessThan(bossBase.activeBossFight?.bossHp ?? Infinity);
  });

  it('stosuje bonus zwykłych ciosów z Smoczego Rubinu także przeciw bossom', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const now = Date.now();
    const target = { ...boss, hp: 18000, attack_min: 0, attack_max: 0, defense: 0 };
    const alchemy = { dailyResetAt: now + 60_000, dailyFragmentsExchanged: 0, activeUntil: now + 60_000, equippedStoneIds: { ruby: 'ruby' } };
    const ruby = { id: 'ruby', name: 'Szlifowany Smoczy Rubin', quantity: 1, source: 'server-proto' as const, vnum: 121000 };
    const makeFighter = (withBonus: boolean) => startBossFight(character({
      specializationId: 'no-skills',
      attack: 1000,
      inventory: [withBonus ? { ...ruby, dragonSoulAdditionalApplies: [{ type: 'NORMAL_HIT_DAMAGE_BONUS', value: 15 }] } : ruby],
      alchemy
    }), target, now);
    const base = simulateBossFight(makeFighter(false), target, 2, now + 2000);
    const boosted = simulateBossFight(makeFighter(true), target, 2, now + 2000);
    const damageValue = (result: CharacterSave) => Number(result.battleLog.map(event => event.text).filter(text => text.includes('Zadajesz bossowi')).at(-1)?.match(/([0-9]+) obrażeń/)?.[1] ?? 0);
    expect(damageValue(boosted)).toBeGreaterThan(damageValue(base));
  });

  it('stosuje bonus krytyczny i przebicie obrony także podczas walki z bossem', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.2);
    const criticalBoss = { ...boss, hp: 18000, attack_min: 0, attack_max: 0, defense: 0 };
    const criticalCharacter = startBossFight(character({
      attack: 100,
      equipment: { bracelet: { vnum: 60, name: 'Krytyk', slot: 'bracelet', applies: [{ type: 'APPLY_CRITICAL_PCT', value: 100 }], values: [] } }
    }), criticalBoss, 1000);
    const criticalResult = simulateBossFight(criticalCharacter, criticalBoss, 2, 3000);
    expect(criticalResult.battleLog.some(event => event.kind === 'critical' && event.text.includes('224 obrażeń'))).toBe(true);

    const penetrableBoss = { ...boss, hp: 18000, attack_min: 0, attack_max: 0, defense: 100 };
    const penetrator = startBossFight(character({
      attack: 100,
      equipment: { weapon: { vnum: 61, name: 'Przebicie', slot: 'weapon', applies: [{ type: 'APPLY_PENETRATE_PCT', value: 100 }], values: [] } }
    }), penetrableBoss, 1000);
    const penetrated = simulateBossFight(penetrator, penetrableBoss, 2, 3000);
    expect(penetrated.battleLog.some(event => event.text.includes('Przebicie obrony bossa'))).toBe(true);
  });

  it('APPLY_STUN_PCT ogłusza bossa także przy zwykłym ataku', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const target = { ...boss, hp: 18000, attack_min: 0, attack_max: 0 };
    const armed = startBossFight(character({
      attack: 1,
      equipment: { weapon: { vnum: 66, name: 'Ostrze ogłuszające', slot: 'weapon', applies: [{ type: 'APPLY_STUN_PCT', value: 100 }], values: [] } }
    }), target, 1000);
    const result = simulateBossFight(armed, target, 2, 3000);
    expect(result.activeBossFight?.stunSeconds).toBe(2);
    expect(result.battleLog.some(event => event.text.includes('Boss Testowy boss został ogłuszony'))).toBe(true);
  });

  it('stosuje odporność na typ broni bossa oraz blok ataku wręcz', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const resistantBoss = { ...boss, hp: 18000, attack_min: 0, attack_max: 0, defense: 0, resistances: { sword: 50 } };
    const plain = startBossFight(character({ attack: 100 }), resistantBoss, 1000);
    const armed = startBossFight(character({
      attack: 100,
      equipment: { weapon: { vnum: 62, name: 'Miecz', slot: 'weapon', weaponType: 'WEAPON_SWORD', applies: [], values: [] } }
    }), resistantBoss, 1000);
    expect(mobWeaponResistance(armed, resistantBoss)).toBe(50);
    const plainResult = simulateBossFight(plain, resistantBoss, 2, 3000);
    const result = simulateBossFight(armed, resistantBoss, 2, 3000);
    const lastDamage = (save: CharacterSave) => Number(save.battleLog.map(event => event.text).find(text => text.includes('Zadajesz bossowi'))?.match(/(\d+) obrażeń bossowi/)?.[1] ?? 0);
    expect(lastDamage(result)).toBe(Math.floor(lastDamage(plainResult) * 0.5));

    const attacker = { ...boss, hp: 18000, attack_min: 200, attack_max: 200, battleType: 'MELEE' };
    const blocker = startBossFight(character({
      hp: 1000, maxHp: 1000, attack: 1,
      equipment: { shield: { vnum: 63, name: 'Tarcza', slot: 'shield', applies: [{ type: 'APPLY_BLOCK', value: 100 }], values: [] } }
    }), attacker, 1000);
    expect(simulateBossFight(blocker, attacker, 4, 5000).hp).toBe(1000);
  });

  it('stosuje odporność na łuk i magię przeciw odpowiednim typom ataku bossa', () => {
    const rangedBoss = { ...boss, hp: 18000, attack_min: 200, attack_max: 200, battleType: 'RANGE' };
    const rangedDefender = startBossFight(character({
      hp: 1000, maxHp: 1000,
      equipment: { bracelet: { vnum: 64, name: 'Odporność łuk', slot: 'bracelet', applies: [{ type: 'APPLY_RESIST_BOW', value: 100 }], values: [] } }
    }), rangedBoss, 1000);
    expect(simulateBossFight(rangedDefender, rangedBoss, 4, 5000).hp).toBe(1000);

    const magicBoss = { ...rangedBoss, battleType: 'MAGIC' };
    const magicDefender = startBossFight(character({
      hp: 1000, maxHp: 1000,
      equipment: { bracelet: { vnum: 65, name: 'Odporność magia', slot: 'bracelet', applies: [{ type: 'APPLY_RESIST_MAGIC', value: 100 }], values: [] } }
    }), magicBoss, 1000);
    expect(simulateBossFight(magicDefender, magicBoss, 4, 5000).hp).toBe(1000);
  });

  it('stosuje krytyki i przebicia enchantów przy magicznym ataku bossa', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.2);
    const magicBoss = { ...boss, hp: 18000, attack_min: 200, attack_max: 200, level: 1, battleType: 'MAGIC', enchant: { critical: 100, penetrate: 100 } };
    const started = startBossFight(character({
      hp: 100000, maxHp: 100000, defense: 50, magicDefense: 0, attack: 1,
      status: { vit: 0, int: 0, str: 0, dex: 0 }
    }), magicBoss, 1000);
    const result = simulateBossFight(started, magicBoss, 4, 5000);
    expect(result.battleLog.some(event => event.text.includes('Boss Testowy boss przebija Twoją obronę'))).toBe(true);
    expect(result.battleLog.some(event => event.text.includes('Boss Testowy boss zadaje cios krytyczny'))).toBe(true);
    // B1: przebicie — pełna moc 200 mimo obrony, krytyk ×2.
    expect(result.hp).toBe(99600);
  });

  it('stosuje krytyki i przebicia enchantów również przy atakach melee i dystansowych bossów', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.2);
    for (const battleType of ['MELEE', 'RANGE'] as const) {
      const enchantedBoss = {
        ...boss, hp: 18000, attack_min: 200, attack_max: 200, level: 1,
        battleType, enchant: { critical: 100, penetrate: 100 }
      };
      const started = startBossFight(character({
        hp: 100000, maxHp: 100000, defense: 50, magicDefense: 0, attack: 1,
        status: { vit: 0, int: 0, str: 0, dex: 0 }
      }), enchantedBoss, 1000);
      const result = simulateBossFight(started, enchantedBoss, 4, 5000);
      expect(result.battleLog.some(event => event.text.includes('Boss Testowy boss przebija Twoją obronę'))).toBe(true);
      expect(result.battleLog.some(event => event.text.includes('Boss Testowy boss zadaje cios krytyczny'))).toBe(true);
      expect(result.hp).toBeLessThan(100000);
    }
  });

  it('odporności Onyksu zatrzymują krytyk i przebicie magicznego bossa', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.2);
    const magicBoss = { ...boss, hp: 18000, attack_min: 200, attack_max: 200, level: 1, battleType: 'MAGIC', enchant: { critical: 100, penetrate: 100 } };
    const inventory = [{
      id: 'onyx-boss-resist', name: 'Antyczny Smoczy Onyks', quantity: 1, source: 'server-proto' as const, vnum: 163000,
      dragonSoulAdditionalApplies: [{ type: 'RESIST_CRITICAL', value: 10 }, { type: 'RESIST_PENETRATE', value: 10 }]
    }];
    const now = Date.now();
    let alchemy = emptyAlchemySave(now);
    alchemy = equipDragonSoul(alchemy, inventory, 'onyx-boss-resist')!;
    const started = startBossFight(character({
      hp: 100000, maxHp: 100000, defense: 50, magicDefense: 0, attack: 1,
      status: { vit: 0, int: 0, str: 0, dex: 0 }, inventory, alchemy: alchemy
    }), magicBoss, now);
    const baselineStarted = startBossFight(character({
      hp: 100000, maxHp: 100000, defense: 50, magicDefense: 0, attack: 1,
      status: { vit: 0, int: 0, str: 0, dex: 0 }
    }), magicBoss, now);
    const baseline = simulateBossFight(baselineStarted, magicBoss, 4, now + 4000);
    const result = simulateBossFight(started, magicBoss, 4, now + 4000);
    expect(result.battleLog.some(event => event.text.includes('Boss Testowy boss przebija Twoją obronę'))).toBe(false);
    expect(result.battleLog.some(event => event.text.includes('Boss Testowy boss zadaje cios krytyczny'))).toBe(false);
    expect(result.hp).toBeGreaterThan(baseline.hp);
  });

  it('kończy walkę po śmierci od trucizny bossa i przywraca PŻ postaci', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    // B1: trucizna = 20% mocy ataku bossa na tick (50 → 10 PŻ); cios przy wysokiej obronie = 15% mocy (8 PŻ).
    const poisonousBoss = { ...boss, hp: 18000, attack_min: 50, attack_max: 50, level: 1, enchant: { poison: 100 } };
    const started = startBossFight(character({
      hp: 15, maxHp: 100, defense: 500, attack: 1, status: { vit: 0, int: 0, str: 0, dex: 0 }
    }), poisonousBoss, 1000);
    const result = simulateBossFight(started, poisonousBoss, 5, 6000);
    expect(result.battleLog.some(event => event.text.includes('Trucizna odbiera Ci 10 PŻ'))).toBe(true);
    expect(result.hp).toBe(100);
    expect(result.activeBossFight).toBeNull();
    expect(result.battleLog.some(event => event.text.includes('Walka zakończona porażką'))).toBe(true);
  });

  it('nakłada truciznę i ogłuszenie z enchantów bossa', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const enchantedBoss = { ...boss, hp: 18000, attack_min: 200, attack_max: 200, level: 1, enchant: { poison: 100, stun: 100 } };
    const started = startBossFight(character({ hp: 1000, maxHp: 1000, defense: 0, attack: 1, status: { vit: 0, int: 0, str: 0, dex: 0 } }), enchantedBoss, 1000);
    const result = simulateBossFight(started, enchantedBoss, 5, 6000);
    expect(result.battleLog.some(event => event.text.includes('Boss Testowy boss zatruwa Cię'))).toBe(true);
    expect(result.battleLog.some(event => event.text.includes('Boss Testowy boss ogłusza Cię'))).toBe(true);
    // B1: cios 200 (obrona 0) + tick trucizny 40 (20% mocy).
    expect(result.hp).toBe(760);
    expect(result.activeBossFight?.playerPoisonTicksRemaining).toBe(9);
    expect(result.activeBossFight?.playerStunSeconds).toBe(1);
  });

  it('rzeczywiście redukuje cios bossa dzięki odporności żywiołowej w symulacji', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const target = { ...boss, hp: 18000, attack_min: 200, attack_max: 200, element: 'wind' as const };
    const plain = startBossFight(character({ hp: 1000, maxHp: 1000, attack: 1 }), target, 1000);
    const geared = startBossFight(character({
      hp: 1000, maxHp: 1000, attack: 1,
      equipment: {
        body: { vnum: 51, name: 'Pancerz odporności na wiatr', slot: 'body', applies: [{ type: 'APPLY_RESIST_WIND', value: 50 }], values: [] }
      }
    }), target, 1000);
    const plainResult = simulateBossFight(plain, target, 4, 5000);
    const gearedResult = simulateBossFight(geared, target, 4, 5000);
    const incomingText = (result: CharacterSave) => result.battleLog.map(event => event.text).find(text => text.includes('zadaje Ci'));
    const plainHit = Number(/(\d+) obrażeń/.exec(incomingText(plainResult) ?? '')?.[1]);
    const gearedHit = Number(/(\d+) obrażeń/.exec(incomingText(gearedResult) ?? '')?.[1]);
    expect(plainHit).toBeGreaterThan(100);
    expect(gearedHit).toBe(Math.floor(plainHit / 2));
  });

  it('zapewnia postęp obrażeń przeciw bossom o dużym HP, a lepszy atak skraca walkę', () => {
    expect(soloBossDamage(1, 999, 18000)).toBe(100);
    expect(soloBossDamage(120, 20, 18000)).toBe(100);
    expect(soloBossDamage(250, 20, 18000)).toBe(230);
    expect(soloBossDamage(20, 0, 1)).toBe(20);
  });

  it('B1: cios bossa = moc − obrona (min. 15% mocy), przebicie ignoruje obronę, krytyk ×2, bez limitu % PŻ', () => {
    expect(soloBossIncomingDamage(200, 0)).toBe(200);
    expect(soloBossIncomingDamage(200, 160)).toBe(40);
    expect(soloBossIncomingDamage(200, 196)).toBe(30);
    expect(soloBossIncomingDamage(200, 160, 160)).toBe(200);
    expect(soloBossIncomingDamage(200, 160, 0, 2)).toBe(80);
    expect(soloBossIncomingDamage(0, 0)).toBe(0);
  });
  it('boss bez bazowego ataku nie zadaje sztucznego minimalnego obrażenia', () => {
    const harmlessBoss = { ...boss, hp: 10_000, attack_min: 0, attack_max: 0 };
    const started = startBossFight(character({ hp: 1000, maxHp: 1000, attack: 1 }), harmlessBoss, 1000);
    const result = simulateBossFight(started, harmlessBoss, 4, 5000);
    expect(result.hp).toBe(1000);
    expect(result.battleLog.some(event => event.text.includes('zadaje Ci'))).toBe(false);
  });

  it('pozwala pokonać silnego bossa solo z odpowiednim pancerzem, ale karze brak wyposażenia', () => {
    const hardBoss = { ...boss, hp: 18000, attack_min: 200, attack_max: 200, defense: 999 };
    // B1: bez limitu % PŻ o wyniku decydują obrona i PŻ; walka trwa ok. 180 ciosów (360 s).
    const unarmored = startBossFight(character({ hp: 3000, maxHp: 3000, attack: 1 }), hardBoss, 1000);
    const unarmoredResult = simulateBossFight(unarmored, hardBoss, 360, 361000);
    expect(unarmoredResult.kills).toBe(0);
    expect(unarmoredResult.activeBossFight).toBeNull();
    const armored = startBossFight(character({
      hp: 3000, maxHp: 3000, attack: 1,
      equipment: { body: { vnum: 900, name: 'Pancerz na poziom', slot: 'body', applies: [], values: [0, 196] } }
    }), hardBoss, 1000);
    const armoredResult = simulateBossFight(armored, hardBoss, 360, 361000);
    expect(armoredResult.kills).toBe(1);
    expect(armoredResult.activeBossFight).toBeNull();
    expect(armoredResult.hp).toBeGreaterThan(0);
  });
  it('wykonuje ostatni tick trucizny i podpalenia przed wygaśnięciem efektów na bossie', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const target = { ...boss, hp: 10000, attack_min: 0, attack_max: 0 };
    const started = startBossFight(character({ specializationId: 'no-skills', attack: 0 }), target, 1000);
    started.activeBossFight!.poisonSeconds = 3;
    started.activeBossFight!.burnSeconds = 3;
    started.activeBossFight!.effectClock = 0;

    const result = simulateBossFight(started, target, 3, 4000);

    expect(result.battleLog.some(event => event.text.includes('Trucizna zadaje bossowi 80 obrażeń'))).toBe(true);
    expect(result.battleLog.some(event => event.text.includes('Ogień zadaje bossowi 100 obrażeń'))).toBe(true);
    expect(result.activeBossFight?.poisonSeconds).toBe(0);
    expect(result.activeBossFight?.burnSeconds).toBe(0);
  });

  it('natychmiast rozlicza zwycięstwo, gdy odbicie zabije bossa', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const now = Date.now();
    const onyx = { id: 'onyx-reflect-boss', name: 'Legendarny Smoczy Onyks', quantity: 1, source: 'server-proto' as const, vnum: 164000,
      dragonSoulAdditionalApplies: [{ type: 'REFLECT_MELEE', value: 100 }] };
    const alchemy = { ...emptyAlchemySave(now), equippedStoneIds: { onyx: onyx.id } };
    const target = { ...boss, hp: 50, attack_min: 10000, attack_max: 10000, battleType: 'MELEE' };
    const started = startBossFight(character({
      specializationId: 'no-skills', hp: 100000, maxHp: 100000, attack: 0, defense: 0,
      inventory: [onyx], alchemy
    }), target, now);

    const result = simulateBossFight(started, target, 4, now + 4000);

    expect(result.activeBossFight).toBeNull();
    expect(result.kills).toBe(1);
    expect(result.exp).toBe(10);
    expect(result.yang).toBe(5);
    expect(result.battleLog.filter(event => event.text.includes('Pokonano bossa Testowy boss'))).toHaveLength(1);
    expect(result.battleLog.some(event => event.text.includes('Odbijasz') && event.text.includes('Testowy boss'))).toBe(true);
  });

  it('natychmiast rozlicza zwycięstwo, gdy trucizna dobije bossa', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const target = { ...boss, hp: 1, attack_min: 0, attack_max: 0 };
    const started = startBossFight(character({ specializationId: 'no-skills', attack: 0 }), target, 1000);
    started.activeBossFight!.poisonSeconds = 3;
    started.activeBossFight!.effectClock = 2;

    const result = simulateBossFight(started, target, 1, 2000);

    expect(result.activeBossFight).toBeNull();
    expect(result.kills).toBe(1);
    expect(result.exp).toBe(10);
    expect(result.yang).toBe(5);
    expect(result.battleLog.some(event => event.text.includes('Trucizna zadaje bossowi 1 obrażeń'))).toBe(true);
    expect(result.battleLog.filter(event => event.text.includes('Pokonano bossa Testowy boss'))).toHaveLength(1);
  });

  it('caps accumulated boss Yang without losing the victory reward', () => {
    const target = { ...boss, hp: 1, yang: 5 };
    const started = startBossFight(character({ yang: Number.MAX_SAFE_INTEGER - 1 }), target, 1000);
    const result = simulateBossFight(started, target, 2, 3000);
    expect(result.kills).toBe(1);
    expect(result.yang).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('uses the exact same level-up progression for boss and mob experience', () => {
    const target = { ...boss, hp: 1, exp: expNeededFor(1), yang: 0 };
    const base = character({ mp: 0 });
    const direct = grantExp(base, target.exp!, 3000);
    const started = startBossFight(base, target, 1000);
    const fromBoss = simulateBossFight(started, target, 2, 3000);
    expect(fromBoss.kills).toBe(1);
    expect(fromBoss).toMatchObject({
      level: direct.level, exp: direct.exp, skillPoints: direct.skillPoints,
      statusPoints: direct.statusPoints, maxHp: direct.maxHp, hp: direct.hp,
      maxMp: direct.maxMp, mp: direct.mp, attack: direct.attack, defense: direct.defense,
      magicAttack: direct.magicAttack, magicDefense: direct.magicDefense
    });
  });

  it('zwycięstwo nad bossem aktualizuje kampanię, zadanie fabularne i poboczne dla jego VNUM', () => {
    const targetBoss = { ...boss, id: '691', name: 'Wódz Orków', level: 50, hp: 1, exp: 10, yang: 5 };
    const fighter = character({
      level: 50,
      storyQuests: { activeQuestId: 'chronicles-29', progress: 49, completedIds: [] },
      sideQuests: { activeQuestId: 'side-09', progress: 0, completedIds: [] }
    });
    const started = startBossFight(fighter, targetBoss, 1000);
    const result = simulateBossFight(started, targetBoss, 2, 3000);
    expect(result.activeBossFight).toBeNull();
    expect(result.storyQuests).toMatchObject({ activeQuestId: null, progress: 0, completedIds: ['chronicles-29'] });
    expect(result.sideQuests).toMatchObject({ activeQuestId: null, progress: 0, completedIds: ['side-09'] });
    expect(result.battleLog.some(event => event.text.includes('Ukończono zadanie „Serce za zasłoną”'))).toBe(true);
    expect(result.battleLog.some(event => event.text.includes('Ukończono zadanie poboczne „Imię wyryte w lodzie”'))).toBe(true);
  });

  it('kończy walkę po zwycięstwie, przyznaje nagrody i uruchamia cooldown', () => {
    const started = startBossFight(character(), boss, 1000);
    expect(started.activeBossFight?.bossId).toBe(boss.id);
    const result = simulateBossFight(started, boss, 2, 3000);
    expect(result.activeBossFight).toBeNull();
    expect(result.kills).toBe(1);
    expect(result.exp).toBe(10);
    expect(result.yang).toBe(5);
    expect(bossCooldownLeft(result, boss.id, 3000)).toBeGreaterThan(0);
    expect(canFightBoss(result, boss, 3000)).toBe(false);
  });


  it('safely ignores malformed elapsed time in boss simulation', () => {
    const started = startBossFight(character(), boss, 1000);
    for (const invalid of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const result = simulateBossFight(started, boss, invalid, 2000);
      expect(result.kills).toBe(0);
      expect(result.activeBossFight?.bossId).toBe(boss.id);
      expect(result.lastSimulatedAt).toBe(2000);
    }
    const capped = simulateBossFight(started, boss, Number.MAX_SAFE_INTEGER, 2000);
    expect(capped.activeBossFight).toBeNull();
    expect(capped.kills).toBe(1);
  });

  it('zachowuje nierozliczony czas, gdy dane aktywnego bossa nie są dostępne', () => {
    const started = startBossFight(character(), boss, 1000);
    const withoutBoss = simulate(started, 20, 21000);
    expect(withoutBoss.lastSimulatedAt).toBe(1000);
    const stillWaiting = simulateBossFight(withoutBoss, undefined, 20, 21000);
    expect(stillWaiting.lastSimulatedAt).toBe(1000);
    expect(stillWaiting.activeBossFight?.bossId).toBe(boss.id);
  });

  it('nie rozlicza walki ani nagród, gdy przekazany boss nie pasuje do ID aktywnej walki', () => {
    const otherBoss = { ...boss, id: 'other-boss', hp: 1, exp: 999, yang: 999 };
    const started = startBossFight(character(), boss, 1000);
    const result = simulateBossFight(started, otherBoss, 20, 21000);
    expect(result.activeBossFight).toMatchObject({ bossId: boss.id, bossHp: boss.hp });
    expect(result.kills).toBe(0);
    expect(result.exp).toBe(0);
    expect(result.yang).toBe(0);
  });

  it('nie przyznaje ponownie nagród po zakończonej walce z bossem', () => {
    const started = startBossFight(character(), boss, 1000);
    const won = simulateBossFight(started, boss, 2, 3000);
    const replay = simulateBossFight(won, boss, 2, 5000);
    expect(won.activeBossFight).toBeNull();
    expect(replay.kills).toBe(won.kills);
    expect(replay.exp).toBe(won.exp);
    expect(replay.yang).toBe(won.yang);
    expect(replay.inventory).toEqual(won.inventory);
  });

  it('łączy dropy bossów po dokładnym VNUM i zachowuje grupy z limitem poziomu', () => {
    const numberedBoss = { ...boss, id: '591' };
    const [enriched] = enrichBossesWithDropTables([numberedBoss], [
      { mobId: 591, type: 'drop', killDrop: null, entries: [
        { itemVnum: 500, itemName: 'Przedmiot bossa', quantity: 1, chanceRaw: 400, extraRaw: [] },
        { itemVnum: 70037, itemName: 'Księga Zapomnienia', quantity: 1, chanceRaw: 400, extraRaw: [] },
        { itemVnum: 70039, itemName: 'Opaska Zapomnienia', quantity: 1, chanceRaw: 400, extraRaw: [] }
      ] },
      { mobId: 591, type: 'kill', killDrop: 400, entries: [{ itemVnum: 501, itemName: 'Drop z zabicia', quantity: 1, chanceRaw: 25, extraRaw: [] }] },
      { mobId: 591, type: 'limit', killDrop: null, levelLimit: 75, entries: [{ itemVnum: 502, itemName: 'Drop od poziomu 75', quantity: 1, chanceRaw: 100, extraRaw: [] }] },
      { mobId: 592, type: 'drop', killDrop: null, entries: [{ itemVnum: 503, itemName: 'Inny boss', quantity: 1, chanceRaw: 400, extraRaw: [] }] },
      { mobId: null, type: 'drop', killDrop: null, entries: [{ itemVnum: 504, itemName: 'Bez VNUM', quantity: 1, chanceRaw: 400, extraRaw: [] }] }
    ]);
    expect(enriched.drops).toHaveLength(3);
    expect(enriched.drops?.flatMap(group => group.entries.map(entry => entry.itemVnum))).toEqual([500, 501, 502]);
    expect(enriched.drops?.find(group => group.type === 'limit')).toMatchObject({ levelLimit: 75 });
    const [withoutDrops] = enrichBossesWithDropTables([boss], [
      { mobId: 591, type: 'drop', killDrop: null, entries: [{ itemVnum: 500, itemName: 'Nie ten boss', quantity: 1, chanceRaw: 400, extraRaw: [] }] }
    ]);
    expect(withoutDrops.drops).toEqual([]);
  });

  it('przyznaje bossowi drop po zwycięstwie i scala przedmioty po VNUM', () => {
    const bossWithDrops: BossRecord = {
      ...boss,
      hp: 1,
      drops: [{ type: 'drop', killDrop: null, entries: [
        { itemVnum: 500, itemName: 'Skrzynia bossa', quantity: 2, chanceRaw: 400, extraRaw: [] }
      ] }]
    };
    const started = startBossFight(character({
      inventory: [{ id: 'existing', name: 'Skrzynia bossa', quantity: 3, source: 'server-proto', vnum: 500 }]
    }), bossWithDrops, 1000);
    const result = simulateBossFight(started, bossWithDrops, 2, 3000);
    expect(result.inventory).toHaveLength(2);
    expect(result.inventory.find(item => item.vnum === 500)).toMatchObject({ vnum: 500, quantity: 5 });
    expect(result.inventory.find(item => item.name === BOSS_COR_DRACONIS_NAME)).toMatchObject({ quantity: 1, source: 'game-balance' });
    expect(result.battleLog.some(event => event.kind === 'loot' && event.text.includes('Skrzynia bossa ×2'))).toBe(true);
    expect(result.battleLog.some(event => event.kind === 'loot' && event.text.includes('Cor Draconis (boss) ×1'))).toBe(true);
    expect(result.exp).toBe(10);
    expect(result.yang).toBe(5);
  });

  it('nie przyznaje wymyślonych przedmiotów bossowi bez obsługiwanej tabeli dropu', () => {
    const noDropBoss = { ...boss, hp: 1, drops: [] };
    const result = simulateBossFight(startBossFight(character(), noDropBoss, 1000), noDropBoss, 2, 3000);
    expect(result.inventory).toEqual([expect.objectContaining({ name: BOSS_COR_DRACONIS_NAME, quantity: 1, source: 'game-balance' })]);
    expect(result.battleLog.some(event => event.kind === 'loot' && event.text.includes('Cor Draconis (boss) ×1'))).toBe(true);
  });

  it('nie scala dropu z uszkodzonym stosem ekwipunku i tworzy poprawny nowy stos', () => {
    const malformed = { id: 'bad-stack', name: 'Stary przedmiot', quantity: 1.5, source: 'server-proto' as const, vnum: 500 };
    const result = rollDropGroups([malformed], [{
      type: 'drop', killDrop: null,
      entries: [{ itemVnum: 500, itemName: 'Nowy przedmiot', quantity: 2, chanceRaw: 400, extraRaw: [] }]
    }]);
    expect(result.inventory).toHaveLength(2);
    expect(result.inventory.find(item => item.id === 'bad-stack')?.quantity).toBe(1.5);
    expect(result.inventory.find(item => item.id !== 'bad-stack')).toMatchObject({ vnum: 500, quantity: 2 });
  });

  it('nie scala gwarantowanego bossowego Cor z nieprawidłowym stosem legacy', () => {
    const noDropBoss = { ...boss, hp: 1, drops: [] };
    const malformed = { id: 'bad-boss-cor', name: BOSS_COR_DRACONIS_NAME, quantity: 1.5, source: 'game-balance' as const };
    const result = simulateBossFight(startBossFight(character({ inventory: [malformed] }), noDropBoss, 1000), noDropBoss, 2, 3000);
    expect(result.inventory.find(item => item.id === 'bad-boss-cor')?.quantity).toBe(1.5);
    expect(result.inventory.filter(item => item.name === BOSS_COR_DRACONIS_NAME)).toHaveLength(2);
    expect(result.inventory.find(item => item.id !== 'bad-boss-cor' && item.name === BOSS_COR_DRACONIS_NAME)).toMatchObject({ quantity: 1, source: 'game-balance' });
  });

  it('tworzy nowy stos bossowego Cor, gdy istniejący osiągnął maksymalną bezpieczną ilość', () => {
    const noDropBoss = { ...boss, hp: 1, drops: [] };
    const fullStack = { id: 'full-boss-cor', name: BOSS_COR_DRACONIS_NAME, quantity: Number.MAX_SAFE_INTEGER, source: 'game-balance' as const };
    const result = simulateBossFight(startBossFight(character({ inventory: [fullStack] }), noDropBoss, 1000), noDropBoss, 2, 3000);
    expect(result.inventory).toHaveLength(2);
    expect(result.inventory[0]).toMatchObject({ id: 'full-boss-cor', quantity: Number.MAX_SAFE_INTEGER });
    expect(result.inventory[1]).toMatchObject({ name: BOSS_COR_DRACONIS_NAME, quantity: 1, source: 'game-balance' });
  });

  it('nie scala gwarantowanego bossowego Cor z ulepszonym stosem o tym samym ID przedmiotu', () => {
    const noDropBoss = { ...boss, hp: 1, drops: [] };
    const upgraded = { id: 'upgraded-boss-cor', name: BOSS_COR_DRACONIS_NAME, quantity: 3, source: 'game-balance' as const, refineLevel: 1 };
    const result = simulateBossFight(startBossFight(character({ inventory: [upgraded] }), noDropBoss, 1000), noDropBoss, 2, 3000);
    expect(result.inventory.find(item => item.id === 'upgraded-boss-cor')?.quantity).toBe(3);
    expect(result.inventory.filter(item => item.name === BOSS_COR_DRACONIS_NAME)).toHaveLength(2);
    expect(result.inventory.find(item => item.id !== 'upgraded-boss-cor' && item.name === BOSS_COR_DRACONIS_NAME)).toMatchObject({ quantity: 1, refineLevel: 0 });
  });

  it('odrzuca nieprawidłowe VNUM, ilości, szanse i killDrop w tabelach dropu', () => {
    const result = rollDropGroups([], [
      { type: 'drop', killDrop: null, entries: [
        { itemVnum: 500, itemName: 'Poprawny drop', quantity: 1, chanceRaw: 400, extraRaw: [] },
        { itemVnum: 0, itemName: 'Zły VNUM', quantity: 1, chanceRaw: 400, extraRaw: [] },
        { itemVnum: 501, itemName: 'Zła ilość', quantity: 0, chanceRaw: 400, extraRaw: [] },
        { itemVnum: 502, itemName: 'Zła szansa', quantity: 1, chanceRaw: Number.NaN, extraRaw: [] },
        { itemVnum: 506, itemName: 'Niebezpieczna szansa', quantity: 1, chanceRaw: Number.MAX_SAFE_INTEGER + 1, extraRaw: [] }
      ] },
      { type: 'kill', killDrop: 0, entries: [
        { itemVnum: 503, itemName: 'Nieprawidłowy killDrop', quantity: 1, chanceRaw: 400, extraRaw: [] }
      ] }
    ]);
    expect(result.dropped.map(item => item.vnum)).toEqual([500]);
    expect(result.inventory).toHaveLength(1);
  });

  it('stosuje obronę bossa do obrażeń fizycznych gracza', () => {
    const noDefense = { ...boss, hp: 1000, defense: 0 };
    const armored = { ...boss, hp: 1000, defense: 10 };
    const noDefenseStart = startBossFight(character({ attack: 20 }), noDefense, 1000);
    const armoredStart = startBossFight(character({ attack: 20 }), armored, 1000);
    const noDefenseResult = simulateBossFight(noDefenseStart, noDefense, 2, 3000);
    const armoredResult = simulateBossFight(armoredStart, armored, 2, 3000);
    const noDefenseDamage = 1000 - noDefenseResult.activeBossFight!.bossHp;
    const armoredDamage = 1000 - armoredResult.activeBossFight!.bossHp;
    expect(noDefenseDamage - armoredDamage).toBe(10);
  });

  it('spowalnia ataki bossa po użyciu umiejętności z efektem spowolnienia', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const slowBoss = { ...boss, hp: 1000, attack_min: 20, attack_max: 20 };
    const trained = character({
      specializationId: 'black-magic',
      skillProgress: { 'mw:67': { basicPoints: 1, mastery: 'basic', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 } }
    });
    const started = startBossFight(trained, slowBoss, 1000);
    started.activeBossFight!.skillClocks = { 'mw:67': 12 };
    const result = simulateBossFight(started, slowBoss, 3, 4000);
    expect(result.activeBossFight?.slowSeconds).toBeGreaterThan(0);
    expect(result.hp).toBe(100);
    expect(result.battleLog.some(event => event.text.includes('został spowolniony'))).toBe(true);
  });

  it('używa umiejętności specjalizacji również podczas walki z bossem', () => {
    const dragon = character({ classId: 'shaman', specializationId: 'dragon', skillLevel: 1 });
    const targetBoss = { ...boss, hp: 1000 };
    const started = startBossFight(dragon, targetBoss, 1000);
    const result = simulateBossFight(started, targetBoss, 8, 9000);
    expect(result.battleLog.some(event => event.text.includes('Strzelający Smok'))).toBe(true);
    expect(result.mp).toBe(43);
    expect(result.activeBossFight?.bossHp).toBeLessThan(1000);
  });

  it('ogranicza HP i MP do limitów po zdjęciu bonusów wyposażenia', () => {
    const overLimit = character({
      hp: 320,
      maxHp: 100,
      mp: 175,
      maxMp: 100,
      equipment: {
        body: { vnum: 20, name: 'Zbroja', slot: 'body', applies: [{ type: 'APPLY_MAX_HP', value: 80 }], values: [] },
        bracelet: { vnum: 21, name: 'Bransoleta', slot: 'bracelet', applies: [{ type: 'APPLY_INT', value: 1 }], values: [] }
      }
    });
    const afterUnequip = clampVitalsToEquipment({ ...overLimit, equipment: {} });
    expect(afterUnequip.hp).toBe(260);
    expect(afterUnequip.mp).toBe(160);
  });

  it('uwzględnia bonus ataku z wyposażenia w walce z bossem', () => {
    const geared = character({
      equipment: {
        weapon: { vnum: 10, name: 'Miecz', slot: 'weapon', applies: [{ type: 'APPLY_ATT_GRADE_BONUS', value: 7 }], values: [0, 0, 0, 0, 0] }
      }
    });
    const Beran = { ...boss, id: '2493', name: 'Beran-Setaou', hp: 26 };
    const started = startBossFight(geared, Beran, 1000);
    const result = simulateBossFight(started, Beran, 2, 3000);
    expect(result.activeBossFight).toBeNull();
    expect(result.kills).toBe(1);
    expect(result.bossVictories).toEqual({ '2493': 1 });
    expect(result.achievements?.unlockedIds).toContain('beran-slayer');
  });
});

describe('łączenie dropów w ekwipunku', () => {
  afterEach(() => vi.restoreAllMocks());

  it('zachowuje broń i wyposażenie jako osobne sztuki nawet bez ANTI_STACK', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const existing = { id: 'old-sword', name: 'Miecz', quantity: 2, source: 'server-proto' as const, vnum: 290 };
    const result = rollDropGroups([existing], [{ type: 'drop', killDrop: null, entries: [
      { itemVnum: 290, itemName: 'Miecz', quantity: 2, chanceRaw: 400, extraRaw: [], stackable: false }
    ] }]);
    expect(result.inventory).toHaveLength(3);
    expect(result.inventory[0]).toEqual(existing);
    expect(result.inventory.slice(1).map(item => item.quantity)).toEqual([1, 1]);
    expect(new Set(result.inventory.map(item => item.id)).size).toBe(3);
    expect(result.dropped.map(item => item.quantity)).toEqual([1, 1]);
  });

  it('odrzuca nadmierną ilość przedmiotów nie-stackowalnych bez alokowania tysięcy obiektów', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const result = rollDropGroups([], [{ type: 'drop', killDrop: null, entries: [
      { itemVnum: 290, itemName: 'Miecz', quantity: 10_001, chanceRaw: 400, extraRaw: [], stackable: false }
    ] }]);
    expect(result.inventory).toEqual([]);
    expect(result.dropped).toEqual([]);
  });

  it('nigdy nie przyznaje Księgi Zapomnienia nawet gdy znajduje się w tabeli dropu', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const result = rollDropGroups([], [{ type: 'drop', killDrop: null, entries: [
      { itemVnum: 70037, itemName: 'Księga Zapomnienia', quantity: 1, chanceRaw: 400, extraRaw: [] },
      { itemVnum: 70039, itemName: 'Opaska Zapomnienia', quantity: 1, chanceRaw: 400, extraRaw: [] },
      { itemVnum: 500, itemName: 'Zwykły przedmiot', quantity: 1, chanceRaw: 400, extraRaw: [] }
    ] }]);
    expect(result.dropped.map(item => item.vnum)).toEqual([500]);
    expect(result.inventory.some(item => item.vnum === 70037 || item.vnum === 70039)).toBe(false);
  });

  it('nie scala dropu +0 z tym samym VNUM ulepszonym przedmiotem', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const inventory = [
      { id: 'refined', name: 'Miecz', quantity: 1, source: 'server-proto' as const, vnum: 10, refineLevel: 3 },
      { id: 'base', name: 'Miecz', quantity: 2, source: 'server-proto' as const, vnum: 10, refineLevel: 0 }
    ];
    const target = mob({ drops: [{ type: 'drop', killDrop: null, entries: [{ itemVnum: 10, itemName: 'Miecz', quantity: 1, chanceRaw: 400, extraRaw: [] }] }] });
    const result = rollMobDrops(inventory, target, 0, () => 1, () => 1);
    expect(result.inventory).toHaveLength(2);
    expect(result.inventory.find(item => item.id === 'refined')).toMatchObject({ quantity: 1, refineLevel: 3 });
    expect(result.inventory.find(item => item.id === 'base')).toMatchObject({ quantity: 3, refineLevel: 0 });
  });

  it('scala istniejące stosy tego samego VNUM i łączy powtarzające się dropy', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const inventory = [
      { id: 'stack-a', name: 'Mikstura', quantity: 2, source: 'server-proto' as const, vnum: 27001 },
      { id: 'stack-b', name: 'Mikstura', quantity: 3, source: 'server-proto' as const, vnum: 27001 }
    ];
    const target = mob({
      drops: [
        { type: 'drop', killDrop: null, entries: [{ itemVnum: 27001, itemName: 'Mikstura', quantity: 1, chanceRaw: 400, extraRaw: [] }] },
        { type: 'drop', killDrop: null, entries: [{ itemVnum: 27001, itemName: 'Mikstura', quantity: 2, chanceRaw: 400, extraRaw: [] }] }
      ]
    });
    const result = rollMobDrops(inventory, target, 0, () => 1, () => 1);
    expect(result.inventory).toHaveLength(1);
    expect(result.inventory[0].id).toBe('stack-a');
    expect(result.inventory[0].quantity).toBe(8);
    expect(result.dropped).toHaveLength(1);
    expect(result.dropped[0].quantity).toBe(3);
  });
  it('nie scala dropów o tym samym VNUM, ale innej nazwie lub źródle', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const inventory = [
      { id: 'legacy-name', name: 'Stara nazwa', quantity: 2, source: 'server-proto' as const, vnum: 27001 },
      { id: 'other-source', name: 'Mikstura', quantity: 3, source: 'wiki' as const, vnum: 27001 },
      { id: 'matching', name: 'Mikstura', quantity: 4, source: 'server-proto' as const, vnum: 27001 }
    ];
    const result = rollDropGroups(inventory, [{ type: 'drop', killDrop: null, entries: [
      { itemVnum: 27001, itemName: 'Mikstura', quantity: 1, chanceRaw: 400, extraRaw: [] }
    ] }]);
    expect(result.inventory).toHaveLength(3);
    expect(result.inventory.find(item => item.id === 'legacy-name')?.quantity).toBe(2);
    expect(result.inventory.find(item => item.id === 'other-source')?.quantity).toBe(3);
    expect(result.inventory.find(item => item.id === 'matching')?.quantity).toBe(5);
    expect(result.dropped).toHaveLength(1);
    expect(result.dropped[0]).toMatchObject({ name: 'Mikstura', quantity: 1, source: 'server-proto' });
  });

  it('nie przepełnia stosu ekwipunku przy łączeniu bardzo dużych ilości dropu', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const inventory = [{ id: 'near-limit', name: 'Mikstura', quantity: Number.MAX_SAFE_INTEGER, source: 'server-proto' as const, vnum: 27001 }];
    const result = rollDropGroups(inventory, [{ type: 'drop', killDrop: null, entries: [
      { itemVnum: 27001, itemName: 'Mikstura', quantity: 1, chanceRaw: 400, extraRaw: [] }
    ] }]);
    expect(result.inventory).toHaveLength(2);
    expect(result.inventory[0]).toMatchObject({ id: 'near-limit', quantity: Number.MAX_SAFE_INTEGER });
    expect(result.inventory[1]).toMatchObject({ quantity: 1, vnum: 27001 });
    expect(result.inventory.every(item => Number.isSafeInteger(item.quantity) && item.quantity > 0)).toBe(true);
  });

  it('automatycznie zamienia odłamek z wyprawy na Cor bez limitu i terminu ważności', () => {
    const now = 80_000;
    const inventory = Array.from({ length: 9 }, (_, index) => ({ id: `exp-fragment-${index}`, name: 'Odłamek Smocz. Kamienia', quantity: 1, source: 'server-proto' as const, vnum: 30270 }));
    const c = character({ level: 30, inventory, alchemy: emptyAlchemySave(now) });
    const expedition = startExpedition(c, 'Eksploracja', 1800, now, 'exploration').expedition!;
    let result: ReturnType<typeof applyExpeditionBonusReward> | null = null;
    for (let pick = 0; pick < 1 && !result; pick += 0.001) {
      let calls = 0;
      const candidate = applyExpeditionBonusReward(c, expedition, now, () => calls++ === 0 ? 0 : pick);
      if (candidate.reward?.includes('Cor Draconis (surowe) ×1')) result = candidate;
    }
    expect(result).not.toBeNull();
    expect(result!.character.inventory.some(item => item.vnum === 30270)).toBe(false);
    expect(result!.character.inventory).toContainEqual(expect.objectContaining({ vnum: 50255, quantity: 1 }));
  });

  it('nie przepełnia ani nie scala nieprawidłowych stacków nagród wyprawy', () => {
    const now = Date.now();
    const expedition = startExpedition(character(), 'Trening', 1800, now).expedition!;
    const inventory = [
      { id: 'max-stack', name: 'Rada Pustelnika', quantity: Number.MAX_SAFE_INTEGER, source: 'server-proto' as const, vnum: 71094 },
      { id: 'bad-stack', name: 'Zwój Egzorcyzmu', quantity: 0, source: 'server-proto' as const, vnum: 71001 }
    ];
    const initial = character({ inventory });
    const reward = applyExpeditionBonusReward(initial, expedition, now, () => 0);
    expect(reward.reward).toBe('Rada Pustelnika');
    expect(reward.character.inventory.find(item => item.id === 'max-stack')?.quantity).toBe(Number.MAX_SAFE_INTEGER);
    expect(reward.character.inventory.filter(item => item.vnum === 71094)).toHaveLength(2);
  });

  it('bezpiecznie obsługuje uszkodzony typ wyprawy i niefinitywne losowanie bonusu', () => {
    const now = 100_000;
    const valid = startExpedition(character(), 'Trening', 1800, now).expedition!;
    const malformed = { ...valid, kind: 'toString' } as unknown as typeof valid;
    const result = applyExpeditionBonusReward(character(), malformed, now, () => 0);
    expect(result.character.inventory.length).toBeGreaterThan(0);
    expect(result.reward).not.toBeNull();

    const invalidRandom = applyExpeditionBonusReward(character(), valid, now, () => Number.NaN);
    expect(invalidRandom.reward).toBeNull();
    expect(invalidRandom.character.inventory).toEqual(character().inventory);
  });

  it('nie przyznaje czasowych bonusów wyprawy przy nieprawidłowym czasie symulacji', () => {
    const now = 100_000;
    const expedition = startExpedition(character(), 'Trening', 1800, now).expedition!;
    const result = applyExpeditionBonusReward(character(), expedition, Number.NaN, () => 0);
    expect(result.reward).toBeNull();
    expect(result.character.timedExpeditionBuffs).toBeUndefined();
  });

  it('przyznaje bonusowy przedmiot z szansą 20 procent tylko po ukończeniu wyprawy', () => {
    const now = Date.now();
    const expedition = startExpedition(character(), 'Trening', 1800, now).expedition!;
    const noDrop = applyExpeditionBonusReward(character(), expedition, now, () => 0.2);
    expect(noDrop.reward).toBeNull();
    const reward = applyExpeditionBonusReward(character(), expedition, now, () => 0);
    expect(reward.reward).toBe('Rada Pustelnika');
    expect(reward.character.inventory).toContainEqual(expect.objectContaining({ vnum: 71094, quantity: 1, source: 'server-proto' }));
  });

  it('nie przepełnia ani nie modyfikuje stosów nagród wyprawy', () => {
    const now = 100_000;
    const expedition = startExpedition(character(), 'Trening', 1800, now, 'training').expedition!;
    const full = { id: 'full-box', name: 'Skrzynia Zwierzaka', quantity: Number.MAX_SAFE_INTEGER, source: 'game-balance' as const };
    const modified = { id: 'modified-box', name: 'Skrzynia Zwierzaka', quantity: 2, source: 'game-balance' as const, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 5 }] };
    const timed = { id: 'timed-box', name: 'Skrzynia Zwierzaka', quantity: 3, source: 'game-balance' as const, expiresAt: 200_000 };
    const rolls = [0, 0.8];
    const result = applyExpeditionBonusReward(character({ inventory: [full, modified, timed] }), expedition, now, () => rolls.shift() ?? 0);
    expect(result.reward).toBe('Skrzynia Zwierzaka');
    expect(result.character.inventory.find(item => item.id === 'full-box')?.quantity).toBe(Number.MAX_SAFE_INTEGER);
    expect(result.character.inventory.find(item => item.id === 'modified-box')?.quantity).toBe(2);
    expect(result.character.inventory.find(item => item.id === 'timed-box')?.quantity).toBe(3);
    expect(result.character.inventory.filter(item => item.name === 'Skrzynia Zwierzaka')).toHaveLength(4);
  });

  it('dodaje materiały późniejszych badań Biologa do odpowiednich wypraw', () => {
    const now = Date.now();
    const exploration = startExpedition(character(), 'Góra Sohan', 1800, now, 'exploration').expedition!;
    const explorationRolls = [0, 0.34];
    const ice = applyExpeditionBonusReward(character(), exploration, now, () => explorationRolls.shift() ?? 0.99);
    expect(ice.reward).toBe('Matowy Lód');
    expect(ice.character.inventory).toContainEqual(expect.objectContaining({ vnum: 30050, quantity: 1 }));

    const hunt = startExpedition(character(), 'Kraina Gigantów', 1800, now, 'hunt').expedition!;
    const huntRolls = [0, 0.30];
    const certificate = applyExpeditionBonusReward(character(), hunt, now, () => huntRolls.shift() ?? 0.99);
    expect(certificate.reward).toBe('Certyfikat Tugyisa');
    expect(certificate.character.inventory).toContainEqual(expect.objectContaining({ vnum: 30166, quantity: 1 }));

    const forestRolls = [0, 0.40];
    const branch = applyExpeditionBonusReward(character(), exploration, now, () => forestRolls.shift() ?? 0.99);
    expect(branch.reward).toBe('Czerw. Konar Duchodrzewa');
    expect(branch.character.inventory).toContainEqual(expect.objectContaining({ vnum: 30167, quantity: 1 }));

    const bossRolls = [0, 0.36];
    const note = applyExpeditionBonusReward(character(), hunt, now, () => bossRolls.shift() ?? 0.99);
    expect(note.reward).toBe('Notatka Przywódcy');
    expect(note.character.inventory).toContainEqual(expect.objectContaining({ vnum: 30168, quantity: 1 }));
  });

  it('może przyznać odłamek i surowy Smoczy Kamień z wyprawy', () => {
    const now = Date.now();
    const expedition = startExpedition(character(), 'Góra Sohan', 1800, now, 'exploration').expedition!;
    const shardRolls = [0, 0.47];
    const shard = applyExpeditionBonusReward(character(), expedition, now, () => shardRolls.shift() ?? 0.99);
    expect(shard.reward).toBe('Odłamek Smocz. Kamienia');
    expect(shard.character.inventory).toContainEqual(expect.objectContaining({ vnum: 30270, quantity: 1 }));
    const rolls = [0, 0.53];
    const stone = applyExpeditionBonusReward(character(), expedition, now, () => rolls.shift() ?? 0.99);
    expect(stone.reward).toBe('Surowy Smoczy Diament');
    expect(stone.character.inventory).toContainEqual(expect.objectContaining({ vnum: 110000, quantity: 1, source: 'server-proto' }));
  });

  it('rzadki bonus łowcy trwa siedem dni i daje 2000 PŻ oraz 10 procent na potwory', () => {
    const now = Date.now();
    const expedition = startExpedition(character(), 'Polowanie', 1800, now, 'hunt').expedition!;
    let roll = 0;
    const reward = applyExpeditionBonusReward(character(), expedition, now, () => roll++ === 0 ? 0.19 : 0.99);
    expect(reward.reward).toBe('Błogosławieństwo Łowcy (7 dni)');
    expect(reward.character.timedExpeditionBuffs?.[0]).toMatchObject({
      maxHp: 2000, monsterDamagePercent: 10, expiresAt: now + 7 * 24 * 60 * 60 * 1000
    });
    expect(characterBonuses(reward.character).maxHp - characterBonuses(character()).maxHp).toBe(2000);
    expect(mobRaceDamageBonus(reward.character, { raceBonus: 'APPLY_ATTBONUS_UNDEAD' })).toBe(10);
  });

  it('przedłuża aktywne Błogosławieństwo Łowcy o kolejne siedem dni zamiast nadpisywać pozostały czas', () => {
    const now = 1_800_000_000_000;
    const expedition = startExpedition(character(), 'Polowanie', 1800, now, 'hunt').expedition!;
    const existing = character({
      timedExpeditionBuffs: [
        { id: 'hunters-appearance', name: 'Błogosławieństwo Łowcy (7 dni)', expiresAt: now + 2 * 24 * 60 * 60 * 1000, maxHp: 2000, monsterDamagePercent: 10 },
        { id: 'other-buff', name: 'Inny bonus', expiresAt: now + 60_000, maxHp: 100, monsterDamagePercent: 1 }
      ]
    });
    let roll = 0;
    const reward = applyExpeditionBonusReward(existing, expedition, now, () => roll++ === 0 ? 0.19 : 0.99);
    expect(reward.reward).toBe('Błogosławieństwo Łowcy (7 dni)');
    expect(reward.character.timedExpeditionBuffs).toHaveLength(2);
    expect(reward.character.timedExpeditionBuffs).toContainEqual(expect.objectContaining({
      id: 'hunters-appearance',
      expiresAt: now + 9 * 24 * 60 * 60 * 1000,
      maxHp: 2000,
      monsterDamagePercent: 10
    }));
    expect(reward.character.timedExpeditionBuffs).toContainEqual(expect.objectContaining({ id: 'other-buff' }));
    expect(existing.timedExpeditionBuffs?.[0].expiresAt).toBe(now + 2 * 24 * 60 * 60 * 1000);
  });

  it('nie zużywa Skrzyni Zwierzaka przy nieprawidłowym losowaniu', () => {
    const initial = character({ inventory: [{ id: 'invalid-roll-chest', name: 'Skrzynia Zwierzaka', quantity: 2, source: 'game-balance' }] });
    const result = openPetChest(initial, 'invalid-roll-chest', 1_000_000, () => Number.NaN);
    expect(result.reward).toBeNull();
    expect(result.character.inventory).toEqual(initial.inventory);
    const invalidTime = openPetChest(initial, 'invalid-roll-chest', Number.NaN, () => 0);
    expect(invalidTime.character.inventory).toEqual(initial.inventory);
  });

  it('dodaje Skrzynię Zwierzaka do bonusów każdej wyprawy, a otwarcie ma 10% szansy na Boczusia', () => {
    const now = Date.now();
    for (const kind of ['training', 'exploration', 'hunt'] as const) {
      const expedition = startExpedition(character(), 'Wyprawa', 1800, now, kind).expedition!;
      let roll = 0;
      const optionCount = kind === 'training' ? 7 : kind === 'exploration' ? 16 : 15;
      const chestRoll = (optionCount - 1.5) / optionCount;
      const chestReward = applyExpeditionBonusReward(character(), expedition, now, () => roll++ === 0 ? 0 : chestRoll);
      expect(chestReward.reward).toBe('Skrzynia Zwierzaka');
      const chest = chestReward.character.inventory.find(item => item.name === 'Skrzynia Zwierzaka');
      expect(chest).toBeDefined();
      const opened = openPetChest(chestReward.character, chest!.id, now, () => 0.09);
      expect(opened.reward).toBe('Boczuś (7 dni)');
      expect(opened.character.inventory.some(item => item.name === 'Skrzynia Zwierzaka')).toBe(false);
      expect(opened.character.timedExpeditionBuffs?.find(buff => buff.id === 'boczus')).toMatchObject({
        maxHp: 1500, monsterDamagePercent: 10, expiresAt: now + 7 * 24 * 60 * 60 * 1000
      });
      expect(characterBonuses(opened.character).maxHp - characterBonuses(character()).maxHp).toBe(1500);
      expect(mobRaceDamageBonus(opened.character, { raceBonus: 'APPLY_ATTBONUS_UNDEAD' })).toBe(10);
    }
  });

  it('nie otwiera skrzyń zwierzaka z nieprawidłową ilością', () => {
    for (const quantity of [0, -1, 0.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) {
      const initial = character({ inventory: [{ id: 'invalid-chest', name: 'Skrzynia Zwierzaka', quantity, source: 'game-balance' }] });
      const result = openPetChest(initial, 'invalid-chest', 2_000_000, () => 0);
      expect(result.reward).toBeNull();
      expect(result.character.inventory[0].quantity).toBe(quantity);
      expect(result.character.timedExpeditionBuffs ?? []).toHaveLength(0);
    }
  });

  it('zużywa skrzynię, gdy nie wypadnie Boczuś, i nie przyznaje bonusu', () => {
    const now = 2_000_000;
    const initial = character({ inventory: [{ id: 'chest-fail', name: 'Skrzynia Zwierzaka', quantity: 1, source: 'game-balance' }] });
    const opened = openPetChest(initial, 'chest-fail', now, () => 0.17);
    expect(opened.reward).toBeNull();
    expect(opened.character.inventory).toHaveLength(0);
    expect(opened.character.timedExpeditionBuffs ?? []).toHaveLength(0);
  });

  it('przyznaje Fenka i Mini Azraela z ich własnymi bonusami', () => {
    const now = 2_000_000;
    const fenek = openPetChest(character({ inventory: [{ id: 'chest-fenek', name: 'Skrzynia Zwierzaka', quantity: 1, source: 'game-balance' }] }), 'chest-fenek', now, () => 0.12);
    expect(fenek.reward).toBe('Fenek (7 dni)');
    expect(fenek.character.timedExpeditionBuffs?.find(buff => buff.id === 'fenek')).toMatchObject({
      maxHp: 800, monsterDamagePercent: 15, expiresAt: now + 7 * 24 * 60 * 60 * 1000
    });
    const azrael = openPetChest(character({ inventory: [{ id: 'chest-azrael', name: 'Skrzynia Zwierzaka', quantity: 1, source: 'game-balance' }] }), 'chest-azrael', now, () => 0.155);
    expect(azrael.reward).toBe('Mini Azrael (7 dni)');
    expect(azrael.character.timedExpeditionBuffs?.find(buff => buff.id === 'mini-azrael')).toMatchObject({
      maxHp: 500, monsterDamagePercent: 20, expiresAt: now + 7 * 24 * 60 * 60 * 1000
    });
  });

  it('przedłuża aktywnego Boczusia o kolejne siedem dni po ponownym trafieniu', () => {
    const now = 2_000_000;
    const first = openPetChest(character({ inventory: [{ id: 'chest-1', name: 'Skrzynia Zwierzaka', quantity: 1, source: 'game-balance' }] }), 'chest-1', now, () => 0);
    const second = openPetChest({ ...first.character, inventory: [{ id: 'chest-2', name: 'Skrzynia Zwierzaka', quantity: 1, source: 'game-balance' }] }, 'chest-2', now + 1000, () => 0);
    expect(second.character.timedExpeditionBuffs?.filter(buff => buff.id === 'boczus')).toHaveLength(1);
    expect(second.character.timedExpeditionBuffs?.find(buff => buff.id === 'boczus')?.expiresAt).toBe(now + 14 * 24 * 60 * 60 * 1000);
  });

  it('wymaga odpowiedniego poziomu trudności i skaluje nagrody wyprawy jawnie', () => {
    expect(() => startExpedition(character({ level: 19 }), 'Ruiny', 3600, 1000, 'exploration', 'hard')).toThrow('Wymagany poziom');
    const hard = startExpedition(character({ level: 20 }), 'Ruiny', 3600, 1000, 'exploration', 'hard');
    expect(hard.expedition).toMatchObject({ kind: 'exploration', difficulty: 'hard' });
    expect(expeditionRewards(20, 3600, 'normal')).toEqual({ exp: 2880, yang: 1380 });
    expect(expeditionRewards(20, 3600, 'hard')).toEqual({ exp: 3600, yang: 1725 });
    expect(expeditionRewards(40, 3600, 'elite')).toEqual({ exp: 7920, yang: 3870 });
  });

  it('normalizes malformed expedition reward inputs and rejects inherited enum keys', () => {
    expect(expeditionRewards(20, 3600, 'toString' as keyof typeof import('./idle').EXPEDITION_DIFFICULTIES)).toEqual({ exp: 2880, yang: 1380 });
    expect(expeditionRewards(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, 'elite').exp).toBe(Number.MAX_SAFE_INTEGER);
    expect(expeditionRewards(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, 'elite').yang).toBe(Number.MAX_SAFE_INTEGER);
    expect(() => startExpedition(character({ level: 50 }), 'Nieprawidłowa', 3600, 1000, 'toString' as keyof typeof import('./idle').EXPEDITION_KINDS)).toThrow('Nieprawidłowy typ');
    expect(() => startExpedition(character({ level: 50 }), 'Nieprawidłowa', 3600, 1000, 'hunt', 'toString' as keyof typeof import('./idle').EXPEDITION_DIFFICULTIES)).toThrow('Nieprawidłowy typ');
  });

  it('wyprawa ma poprawny czas, nazwę i nie może nakładać się na inną aktywność', () => {
    const started = startExpedition(character({ autoCombat: false }), '  Ruiny  ', 60, 1000);
    expect(started.expedition).toMatchObject({ name: 'Ruiny', startedAt: 1000, endsAt: 61000, durationSeconds: 60 });
    expect(() => startExpedition(character(), ' ', 60, 1000)).toThrow('musi mieć nazwę');
    expect(() => startExpedition(character(), 'Ruiny', 0, 1000)).toThrow('Czas wyprawy');
    expect(() => startExpedition(character({ expedition: started.expedition }), 'Druga', 60, 1000)).toThrow('innej aktywności');
    expect(() => startExpedition(character({ activeBossFight: { bossId: 'test-boss', bossHp: 10, playerClock: 0, bossClock: 0 } }), 'Ruiny', 60, 1000)).toThrow('innej aktywności');
  });

  it('rozlicza zakończoną wyprawę raz i zapisuje czas offline', () => {
    const started = startExpedition(character({ autoCombat: false }), 'Ruiny', 60, 0);
    const completed = simulate(started, 120, 120000);
    expect(completed.expedition).toBeNull();
    expect(completed.exp).toBe(10);
    expect(completed.yang).toBe(4);
    expect(completed.totalOfflineSeconds).toBe(120);
    expect(completed.lastSimulatedAt).toBe(120000);
    const nextTick = simulate(completed, 1, 121000);
    expect(nextTick.exp).toBe(completed.exp);
    expect(nextTick.yang).toBe(completed.yang);
  });

});

describe('hunt target advisor', () => {
  it('odrzuca rekordy niebojowe i zachowuje potwory oraz kamienie metin', () => {
    const player = character({ level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200 });
    const base = { level: 30, hp: 100, damageMin: 1, damageMax: 2, defense: 1, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null, type: 'MONSTER' };
    const recommendations = rankHuntTargets(player, [
      { ...base, id: 101, name: 'Potwór', type: 'MONSTER' },
      { ...base, id: 102, name: 'Kamień Metin', type: 'STONE' },
      { ...base, id: 103, name: 'NPC', type: 'NPC' },
      { ...base, id: 104, name: 'Przejście', type: 'GOTO' },
      { ...base, id: 105, name: 'Drzwi', type: 'DOOR' },
      { ...base, id: 106, name: 'Budynek', type: 'BUILDING' }
    ]);
    expect(recommendations.map(row => row.mob.id).sort()).toEqual([101, 102]);
  });
  it('ranks sustainable targets ahead of faster but lethal targets and excludes level-penalty mobs', () => {
    const player = character({ level: 30, attack: 80, defense: 25, maxHp: 1200, hp: 1200 });
    const recommendations = rankHuntTargets(player, [
      { id: 1, name: 'Bezpieczny', level: 30, hp: 300, damageMin: 15, damageMax: 25, defense: 5, exp: 120, goldMin: 10, goldMax: 20, regenCycle: null, regenPercent: null, type: 'MONSTER' },
      { id: 2, name: 'Zabójczy', level: 30, hp: 1000, damageMin: 900, damageMax: 1000, defense: 0, exp: 500, goldMin: 20, goldMax: 30, regenCycle: null, regenPercent: null, type: 'MONSTER' },
      { id: 3, name: 'Za niski poziom', level: 10, hp: 20, damageMin: 1, damageMax: 1, defense: 0, exp: 9999, goldMin: 1, goldMax: 1, regenCycle: null, regenPercent: null, type: 'MONSTER' },
      { id: 4, name: 'Niekompletny', level: 30, hp: null, damageMin: 1, damageMax: 1, defense: 0, exp: 1, goldMin: 1, goldMax: 1, regenCycle: null, regenPercent: null, type: 'MONSTER' }
    ]);
    expect(recommendations.map(row => row.mob.id)).toEqual([1, 2]);
    expect(recommendations[0].sustainable).toBe(true);
    expect(recommendations[1].sustainable).toBe(false);
    expect(recommendations[0].estimatedKillSeconds).toBeGreaterThan(0);
    expect(recommendations[0].expPerMinute).toBeGreaterThan(0);
    const wounded = rankHuntTargets({ ...player, hp: 1 }, [recommendations[0].mob]);
    expect(wounded[0].sustainable).toBe(false);
  });
  it('includes weapon resistance and race damage bonuses in estimated kill time', () => {
    const player = character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200,
      equipment: {
        weapon: { vnum: 10, name: 'Miecz', slot: 'weapon', weaponType: 'WEAPON_SWORD', applies: [{ type: 'APPLY_ATTBONUS_UNDEAD', value: 50 }], values: [] }
      }
    });
    const recommendations = rankHuntTargets(player, [
      { id: 20, name: 'Zwykły', level: 30, hp: 1000, damageMin: 0, damageMax: 0, defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null, type: 'MONSTER' },
      { id: 21, name: 'Odporny na miecze', level: 30, hp: 1000, damageMin: 0, damageMax: 0, defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null, type: 'MONSTER', resistances: { sword: 50 } },
      { id: 22, name: 'Nieumarły', level: 30, hp: 1000, damageMin: 0, damageMax: 0, defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null, raceFlags: 'UNDEAD', type: 'MONSTER' }
    ]);
    const killTime = (id: number) => recommendations.find(row => row.mob.id === id)!.estimatedKillSeconds;
    expect(killTime(21)).toBeCloseTo(killTime(20) * 2);
    expect(killTime(22)).toBeCloseTo(killTime(20) / 1.5);
  });

  it('includes unlocked active attack skills in expected hunt damage under the MP budget', () => {
    const target = {
      id: 30, name: 'Cel treningowy', level: 30, hp: 1000, damageMin: 0, damageMax: 0,
      defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null,
      type: 'MONSTER'
    };
    const base = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200, mp: 100, maxMp: 100
    }), [target])[0];
    const skilled = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200, mp: 100, maxMp: 100,
      skillProgress: {
        'mw:366': { basicPoints: 1, mastery: 'basic', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 }
      }
    }), [target])[0];

    expect(skilled.estimatedKillSeconds).toBeLessThan(base.estimatedKillSeconds);
  });

  it('does not estimate active skills that exceed maximum mana capacity', () => {
    const target = {
      id: 33, name: 'Cel treningowy', level: 30, hp: 1000, damageMin: 0, damageMax: 0,
      defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null,
      type: 'MONSTER'
    };
    const base = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200, maxMp: 1, mp: 1,
      status: { vit: 0, int: 0, str: 0, dex: 0 }
    }), [target])[0];
    const skilled = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200, maxMp: 1, mp: 1,
      status: { vit: 0, int: 0, str: 0, dex: 0 },
      skillProgress: {
        'mw:366': { basicPoints: 1, mastery: 'basic', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 }
      }
    }), [target])[0];

    expect(skilled.estimatedKillSeconds).toBe(base.estimatedKillSeconds);
  });



  it('uses the unlocked poison-themed attack skill in the damage estimate', () => {
    const target = {
      id: 35, name: 'Cel podatny na truciznę', level: 30, hp: 5000, damageMin: 0, damageMax: 0,
      defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null,
      type: 'MONSTER'
    };
    const base = rankHuntTargets(character({
      classId: 'ninja', specializationId: 'blade', level: 30,
      attack: 100, defense: 0, maxHp: 1200, hp: 1200, maxMp: 500, mp: 500,
      status: { vit: 0, int: 0, str: 0, dex: 0 }
    }), [target])[0];
    const poison = rankHuntTargets(character({
      classId: 'ninja', specializationId: 'blade', level: 30,
      attack: 100, defense: 0, maxHp: 1200, hp: 1200, maxMp: 500, mp: 500,
      status: { vit: 0, int: 0, str: 0, dex: 0 },
      skillProgress: {
        'mw:2762': { basicPoints: 1, mastery: 'basic', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 }
      }
    }), [target])[0];

    expect(poison.estimatedKillSeconds).toBeLessThan(base.estimatedKillSeconds);
  });

  it('uses the unlocked fire-themed attack skill in the damage estimate', () => {
    const target = {
      id: 36, name: 'Cel podatny na ogień', level: 30, hp: 5000, damageMin: 0, damageMax: 0,
      defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null,
      type: 'MONSTER'
    };
    const base = rankHuntTargets(character({
      classId: 'ninja', specializationId: 'archer', level: 30,
      attack: 100, defense: 0, maxHp: 1200, hp: 1200, maxMp: 500, mp: 500,
      status: { vit: 0, int: 0, str: 0, dex: 0 }
    }), [target])[0];
    const burning = rankHuntTargets(character({
      classId: 'ninja', specializationId: 'archer', level: 30,
      attack: 100, defense: 0, maxHp: 1200, hp: 1200, maxMp: 500, mp: 500,
      status: { vit: 0, int: 0, str: 0, dex: 0 },
      skillProgress: {
        'mw:1932': { basicPoints: 1, mastery: 'basic', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 }
      }
    }), [target])[0];

    expect(burning.estimatedKillSeconds).toBeLessThan(base.estimatedKillSeconds);
  });



  it('applies target magic resistance to active magical skill estimates', () => {
    const target = {
      id: 32, name: 'Odporny na magię', level: 30, hp: 1000, damageMin: 0, damageMax: 0,
      defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null,
      type: 'MONSTER', resistances: { magic: 50 }
    };
    const player = character({
      classId: 'shaman', specializationId: 'healer', level: 30,
      attack: 100, magicAttack: 100, defense: 25, maxHp: 1200, hp: 1200,
      skillProgress: {
        'mw:4493': { basicPoints: 1, mastery: 'basic', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 }
      }
    });
    const resistant = rankHuntTargets(player, [target])[0];
    const neutral = rankHuntTargets(player, [{ ...target, resistances: { magic: 0 } }])[0];

    expect(resistant.estimatedKillSeconds).toBeGreaterThan(neutral.estimatedKillSeconds);
  });

  it('does not count locked active skills in hunt damage estimates', () => {
    const target = {
      id: 31, name: 'Cel treningowy', level: 30, hp: 1000, damageMin: 0, damageMax: 0,
      defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null,
      type: 'MONSTER'
    };
    const base = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200
    }), [target])[0];
    const locked = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200,
      skillProgress: {
        'mw:366': { basicPoints: 0, mastery: 'basic', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 }
      }
    }), [target])[0];

    expect(locked.estimatedKillSeconds).toBe(base.estimatedKillSeconds);
  });


  it('includes expected equipment penetration in hunt kill time', () => {
    const target = {
      id: 37, name: 'Opancerzony wojownik', level: 30, hp: 1000, damageMin: 0, damageMax: 0,
      defense: 50, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null,
      type: 'MONSTER', battleType: 'MELEE'
    };
    const base = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200
    }), [target])[0];
    const penetrator = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200,
      equipment: {
        bracelet: {
          vnum: 65, name: 'Bransoleta przebicia', slot: 'bracelet',
          applies: [{ type: 'APPLY_PENETRATE_PCT', value: 100 }], values: []
        }
      }
    }), [target])[0];

    expect(penetrator.estimatedKillSeconds).toBeLessThan(base.estimatedKillSeconds);
  });

  it('includes expected penetration in physical skill damage estimates', () => {
    const target = {
      id: 38, name: 'Opancerzony treningowy', level: 30, hp: 5000, damageMin: 0, damageMax: 0,
      defense: 50, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null,
      type: 'MONSTER', battleType: 'MELEE'
    };
    const progress = {
      'mw:366': { basicPoints: 1, mastery: 'basic' as const, bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 }
    };
    const base = rankHuntTargets(character({
      classId: 'warrior', specializationId: 'body', level: 30, attack: 100, maxMp: 500,
      status: { vit: 0, int: 0, str: 0, dex: 0 }, skillProgress: progress
    }), [target])[0];
    const penetrator = rankHuntTargets(character({
      classId: 'warrior', specializationId: 'body', level: 30, attack: 100, maxMp: 500,
      status: { vit: 0, int: 0, str: 0, dex: 0 }, skillProgress: progress,
      equipment: {
        bracelet: {
          vnum: 65, name: 'Bransoleta przebicia', slot: 'bracelet',
          applies: [{ type: 'APPLY_PENETRATE_PCT', value: 100 }], values: []
        }
      }
    }), [target])[0];

    expect(penetrator.estimatedKillSeconds).toBeLessThan(base.estimatedKillSeconds);
  });

  it('does not apply physical penetration to magical active skill damage estimates', () => {
    const target = {
      id: 39, name: 'Cel treningowy odporny na przebicie', level: 30, hp: 5000, damageMin: 0, damageMax: 0,
      defense: 50, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null,
      type: 'MONSTER', battleType: 'MAGIC'
    };
    const progress = {
      'mw:201': { basicPoints: 1, mastery: 'basic' as const, bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 }
    };
    const base = rankHuntTargets(character({
      classId: 'sura', specializationId: 'black-magic', level: 30, attack: 100, magicAttack: 100, maxMp: 500,
      status: { vit: 0, int: 0, str: 0, dex: 0 }, skillProgress: progress,
      biologist: { taskId: null, acceptedCount: 0, nextAttemptAt: 0, completedTaskIds: [], permanentBonus: { attack: 0, attackPercent: 0, defense: 0, maxHp: 0, maxMp: 0, moveSpeedPercent: 0, attackSpeedPercent: -99, monsterDamageReductionPercent: 0, playerDamageReductionPercent: 0, playerDamageBonusPercent: 0 } }
    }), [target])[0];
    const penetrator = rankHuntTargets(character({
      classId: 'sura', specializationId: 'black-magic', level: 30, attack: 100, magicAttack: 100, maxMp: 500,
      status: { vit: 0, int: 0, str: 0, dex: 0 }, skillProgress: progress,
      biologist: { taskId: null, acceptedCount: 0, nextAttemptAt: 0, completedTaskIds: [], permanentBonus: { attack: 0, attackPercent: 0, defense: 0, maxHp: 0, maxMp: 0, moveSpeedPercent: 0, attackSpeedPercent: -99, monsterDamageReductionPercent: 0, playerDamageReductionPercent: 0, playerDamageBonusPercent: 0 } },
      equipment: {
        bracelet: {
          vnum: 65, name: 'Bransoleta przebicia', slot: 'bracelet',
          applies: [{ type: 'APPLY_PENETRATE_PCT', value: 100 }], values: []
        }
      }
    }), [target])[0];

    expect(penetrator.estimatedKillSeconds).toBe(base.estimatedKillSeconds);
  });

  it('includes melee reflect as expected damage in hunt kill time', () => {
    const target = {
      id: 28, name: 'Wojownik odbijający', level: 30, hp: 1000, damageMin: 100, damageMax: 100,
      defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null,
      type: 'MONSTER', battleType: 'MELEE'
    };
    const base = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200
    }), [target])[0];
    const now = Date.now();
    const ruby = { id: 'ruby-hunt-reflect', name: 'Szlifowany Smoczy Rubin', quantity: 1, source: 'server-proto' as const, vnum: 121000 };
    const reflector = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200,
      inventory: [{ ...ruby, dragonSoulAdditionalApplies: [{ type: 'REFLECT_MELEE', value: 100 }] }],
      alchemy: { ...emptyAlchemySave(now), equippedStoneIds: { ruby: ruby.id } }
    }), [target], now)[0];

    expect(reflector.estimatedKillSeconds).toBeLessThan(base.estimatedKillSeconds);
    expect(reflector.estimatedSurvivalSeconds).toBe(base.estimatedSurvivalSeconds);
  });

  it('does not apply melee reflect against ranged mobs', () => {
    const now = Date.now();
    const target = {
      id: 29, name: 'Łucznik', level: 30, hp: 1000, damageMin: 100, damageMax: 100,
      defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null,
      type: 'MONSTER', battleType: 'RANGE'
    };
    const ruby = { id: 'ruby-ranged-reflect', name: 'Szlifowany Smoczy Rubin', quantity: 1, source: 'server-proto' as const, vnum: 121000 };
    const alchemy = { ...emptyAlchemySave(now), equippedStoneIds: { ruby: ruby.id } };
    const baseline = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200,
      inventory: [{ ...ruby, dragonSoulAdditionalApplies: [] }], alchemy
    }), [target], now)[0];
    const reflector = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200,
      inventory: [{ ...ruby, dragonSoulAdditionalApplies: [{ type: 'REFLECT_MELEE', value: 100 }] }], alchemy
    }), [target], now)[0];

    expect(reflector.estimatedKillSeconds).toBe(baseline.estimatedKillSeconds);
  });

  it('accounts for melee block chance in expected hunt survival time', () => {
    const target = {
      id: 26, name: 'Wojownik', level: 30, hp: 1000, damageMin: 100, damageMax: 100,
      defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null,
      type: 'MONSTER', battleType: 'MELEE'
    };
    const base = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200
    }), [target])[0];
    const blocker = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200,
      equipment: {
        shield: {
          vnum: 14, name: 'Tarcza', slot: 'shield',
          applies: [{ type: 'APPLY_BLOCK', value: 50 }], values: []
        }
      }
    }), [target])[0];

    expect(blocker.estimatedSurvivalSeconds).toBeCloseTo(base.estimatedSurvivalSeconds * 2);
    expect(blocker.estimatedKillSeconds).toBe(base.estimatedKillSeconds);
  });

  it('uses dodge rather than block chance against ranged mobs', () => {
    const target = {
      id: 27, name: 'Łucznik', level: 30, hp: 1000, damageMin: 100, damageMax: 100,
      defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null,
      type: 'MONSTER', battleType: 'RANGE'
    };
    const base = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200
    }), [target])[0];
    const dodger = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200,
      equipment: {
        boots: {
          vnum: 15, name: 'Buty', slot: 'boots',
          applies: [{ type: 'APPLY_DODGE', value: 50 }], values: []
        }
      }
    }), [target])[0];

    expect(dodger.estimatedSurvivalSeconds).toBeGreaterThan(base.estimatedSurvivalSeconds);
  });

  it('includes magic attack and elemental resistance in estimated survival time', () => {
    const mob = {
      id: 25, name: 'Magiczny wiatr', level: 30, hp: 1000, damageMin: 100, damageMax: 100,
      defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null,
      type: 'MONSTER', raceFlags: 'ATT_WIND', battleType: 'MAGIC'
    };
    const base = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200
    }), [mob])[0];
    const resistant = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200,
      equipment: {
        body: {
          vnum: 13, name: 'Pancerz antymagiczny', slot: 'body',
          applies: [
            { type: 'APPLY_RESIST_MAGIC', value: 50 },
            { type: 'APPLY_RESIST_WIND', value: 50 }
          ], values: []
        }
      }
    }), [mob])[0];

    expect(resistant.estimatedSurvivalSeconds).toBeGreaterThan(base.estimatedSurvivalSeconds * 4);
  });

  it('includes deterministic monster damage reduction in estimated survival time', () => {
    const mob = {
      id: 24, name: 'Silny potwór', level: 30, hp: 1000, damageMin: 100, damageMax: 100,
      defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null, type: 'MONSTER'
    };
    const base = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200
    }), [mob])[0];
    const reduced = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200,
      equipment: {
        body: {
          vnum: 12, name: 'Pancerz ochronny', slot: 'body',
          applies: [{ type: 'APPLY_NORMAL_HIT_DEFEND_BONUS', value: 50 }], values: []
        }
      }
    }), [mob])[0];

    expect(reduced.estimatedSurvivalSeconds).toBeGreaterThan(base.estimatedSurvivalSeconds);
    expect(reduced.estimatedSurvivalSeconds).toBeCloseTo(base.estimatedSurvivalSeconds * 2);
  });

  it('includes deterministic normal-hit damage bonuses in estimated kill time', () => {
    const mob = {
      id: 23, name: 'Cel treningowy', level: 30, hp: 1000, damageMin: 0, damageMax: 0,
      defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null, type: 'MONSTER'
    };
    const base = rankHuntTargets(character({ level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200 }), [mob])[0];
    const boosted = rankHuntTargets(character({
      level: 30, attack: 100, defense: 25, maxHp: 1200, hp: 1200,
      equipment: {
        weapon: {
          vnum: 11, name: 'Broń z premią', slot: 'weapon', weaponType: 'WEAPON_SWORD',
          applies: [{ type: 'APPLY_NORMAL_HIT_DAMAGE_BONUS', value: 100 }], values: []
        }
      }
    }), [mob])[0];

    expect(boosted.estimatedKillSeconds).toBeCloseTo(base.estimatedKillSeconds / 2);
  });

  it('accounts for monster HP regeneration when estimating kill time', () => {
    const player = character({ level: 30, attack: 80, defense: 25, maxHp: 1200, hp: 1200 });
    const [target] = rankHuntTargets(player, [
      { id: 5, name: 'Regenerujący', level: 30, hp: 100, damageMin: 1, damageMax: 1, defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: 1, regenPercent: 50, type: 'MONSTER' }
    ]);
    expect(target.estimatedKillSeconds).toBe(Number.MAX_SAFE_INTEGER);
    expect(target.sustainable).toBe(false);
  });

  it('estimates expected drop units per minute and respects level-gated groups', () => {
    const player = character({ level: 75, attack: 20, defense: 5, maxHp: 1000, hp: 1000 });
    const [target] = rankHuntTargets(player, [{
      id: 7, name: 'Łupieżca', level: 75, hp: 100, damageMin: 1, damageMax: 1, defense: 0,
      exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null, type: 'MONSTER',
      drops: [
        { type: 'drop', killDrop: null, entries: [{ itemVnum: 30006, itemName: 'Ząb', quantity: 2, chanceRaw: 0.2, extraRaw: [] }] },
        { type: 'kill', killDrop: 2, entries: [
          { itemVnum: 30050, itemName: 'Lód', quantity: 1, chanceRaw: 1, extraRaw: [] },
          { itemVnum: 30051, itemName: 'Kamień', quantity: 2, chanceRaw: 3, extraRaw: [] }
        ] },
        { type: 'limit', killDrop: null, levelLimit: 80, entries: [{ itemVnum: 30052, itemName: 'Runa', quantity: 3, chanceRaw: 0.07, extraRaw: [] }] }
      ]
    }]);
    // Ordinary drop: 0.05% × 2. Kill group: 1/2 trigger × (1/4 × 1 + 3/4 × 2).
    const expectedPerKill = 0.0005 * 2 + 0.5 * (0.25 * 1 + 0.75 * 2);
    expect(target.expectedDropUnitsPerMinute).toBeCloseTo(expectedPerKill * 60 / target.estimatedKillSeconds);

    const [eligibleTarget] = rankHuntTargets(character({ level: 80, attack: 20, defense: 5, maxHp: 1000, hp: 1000 }), [target.mob]);
    const eligiblePerKill = eligibleTarget.expectedDropUnitsPerMinute * eligibleTarget.estimatedKillSeconds / 60;
    expect(eligiblePerKill - expectedPerKill).toBeCloseTo(0.0007 * 3);
  });

  it('matches runtime minimum 1 HP regeneration when regenPercent is zero', () => {
    const player = character({ level: 30, attack: 20, defense: 5, maxHp: 1200, hp: 1200 });
    const [target] = rankHuntTargets(player, [{
      id: 9, name: 'Powolny potwór regenerujący', level: 30, hp: 100, damageMin: 1, damageMax: 1,
      defense: 999, exp: 100, goldMin: 1, goldMax: 2, regenCycle: 1, regenPercent: 0, type: 'MONSTER'
    }]);
    // Runtime applies Math.max(1, floor(maxHP * regenPercent / 100)) each cycle.
    expect(target.estimatedKillSeconds).toBe(Number.MAX_SAFE_INTEGER);
    expect(target.sustainable).toBe(false);
  });

  it('does not mark an unkillable regenerating SPECIAL mob as sustainable', () => {
    const player = character({ level: 30, attack: 80, defense: 25, maxHp: 1200, hp: 1200 });
    const [target] = rankHuntTargets(player, [{
      id: 8, name: 'Nieśmiertelny specjalny', level: 30, hp: 100, damageMin: 500, damageMax: 600,
      defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: 1, regenPercent: 100, type: 'MONSTER',
      battleType: 'SPECIAL'
    }]);
    expect(target.estimatedKillSeconds).toBe(Number.MAX_SAFE_INTEGER);
    expect(target.estimatedSurvivalSeconds).toBe(Number.MAX_SAFE_INTEGER);
    expect(target.sustainable).toBe(false);
  });

  it('does not predict incoming damage from SPECIAL battle-type monsters', () => {
    const player = character({ level: 30, attack: 80, defense: 25, maxHp: 1200, hp: 100 });
    const [target] = rankHuntTargets(player, [
      { id: 6, name: 'Specjalny', level: 30, hp: 300, damageMin: 500, damageMax: 600, defense: 0, exp: 100, goldMin: 1, goldMax: 2, regenCycle: null, regenPercent: null, type: 'MONSTER', battleType: 'SPECIAL' }
    ]);
    expect(target.estimatedSurvivalSeconds).toBe(Number.MAX_SAFE_INTEGER);
    expect(target.sustainable).toBe(true);
  });

});

describe('integracja kontraktów polowania z symulacją walki', () => {
  it('przyznaje bonus EXP i Yang dokładnie po pokonaniu wymaganej liczby celów', () => {
    const target = mob({ hp: 1, damageMin: 0, damageMax: 0, exp: 30, goldMin: 4, goldMax: 6, drops: [] });
    const contractId = 'hunt-101-tier-0';
    const fighter = character({
      attack: 100,
      targetMob: target,
      huntQuests: {
        active: { id: contractId, mobId: target.id, mobName: target.name, mobLevel: 1, requiredKills: 1, progress: 0, rewardExp: 40, rewardYang: 77 },
        completedIds: []
      },
      combatState: { enemyHp: 1, playerClock: 1, enemyClock: 0, skillClock: 0, respawn: 0 }
    });

    const result = simulate(fighter, 1, 1000);

    expect(result.kills).toBe(1);
    expect(result.exp).toBe(70);
    expect(result.yang).toBe(83);
    expect(result.huntQuests).toEqual({ active: null, completedIds: [contractId] });
    expect(result.battleLog.some(event => event.text.includes('Ukończono zlecenie'))).toBe(true);
  });
});

describe('integracja kampanii fabularnej z symulacją walki', () => {
  it('kończy rozdział i przyznaje nagrody po wymaganej liczbie zwycięstw', () => {
    const target = mob({ hp: 1, damageMin: 0, damageMax: 0, exp: 30, goldMin: 4, goldMax: 6, drops: [] });
    const fighter = character({
      attack: 100,
      targetMob: target,
      campaign: { completedChapterIds: [], activeChapterId: 'prologue', progress: 9 },
      combatState: { enemyHp: 1, playerClock: 1, enemyClock: 0, skillClock: 0, respawn: 0 }
    });
    const result = simulate(fighter, 1, 1000);
    expect(result.kills).toBe(1);
    expect(result.campaign).toEqual({ completedChapterIds: ['prologue'], activeChapterId: null, progress: 0 });
    const expected = grantExp(grantExp(character(), 30, 1000), CAMPAIGN_CHAPTERS.find(chapter => chapter.id === 'prologue')!.rewardExp, 1000); // EXP moba + nagroda rozdziału „Prolog”
    expect(result.level).toBe(expected.level);
    expect(result.exp).toBe(expected.exp);
    expect(result.yang).toBe(106);
    expect(result.battleLog.some(event => event.text.includes('Ukończono rozdział'))).toBe(true);
  });
});

describe('integracja sagi z symulacją walki', () => {
  it('rozwija aktywne zadanie fabularne i wypłaca nagrodę po ostatnim zwycięstwie', () => {
    const target = mob({ hp: 1, damageMin: 0, damageMax: 0, exp: 30, goldMin: 4, goldMax: 6, drops: [] });
    const fighter = character({
      attack: 100,
      targetMob: target,
      storyQuests: { activeQuestId: 'chronicles-01', progress: 4, completedIds: [] },
      combatState: { enemyHp: 1, playerClock: 1, enemyClock: 0, skillClock: 0, respawn: 0 }
    });
    const result = simulate(fighter, 1, 1000);
    expect(result.kills).toBe(1);
    expect(result.storyQuests).toEqual({ activeQuestId: null, progress: 0, completedIds: ['chronicles-01'], pendingDecisionId: null, decisions: {} });
    expect(result.exp).toBeGreaterThan(90);
    expect(result.yang).toBeGreaterThanOrEqual(80);
    expect(result.battleLog.some(event => event.text.includes('Ukończono zadanie'))).toBe(true);
  });
});

describe('integracja zadań pobocznych z symulacją walki', () => {
  it('zapisuje postęp i wypłaca nagrodę po pokonaniu wymaganego potwora', () => {
    const target = mob({ id: 103, name: 'Alfa Wilk', hp: 1, damageMin: 0, damageMax: 0, exp: 30, goldMin: 4, goldMax: 6, drops: [] });
    const fighter = character({
      level: 4,
      attack: 100,
      targetMob: target,
      sideQuests: { activeQuestId: 'side-01', progress: 7, completedIds: [] },
      combatState: { enemyHp: 1, playerClock: 1, enemyClock: 0, skillClock: 0, respawn: 0 }
    });
    const result = simulate(fighter, 1, 1000);
    expect(result.kills).toBe(1);
    expect(result.sideQuests).toEqual({ activeQuestId: null, progress: 0, completedIds: ['side-01'] });
    const expected = grantExp(grantExp(character({ level: 4 }), 30, 1000), SIDE_QUESTS.find(quest => quest.id === 'side-01')!.rewardExp, 1000);
    expect(result.level).toBe(expected.level);
    expect(result.exp).toBe(expected.exp);
    expect(result.yang).toBeGreaterThanOrEqual(180);
    expect(result.battleLog.some(event => event.text.includes('zadanie poboczne'))).toBe(true);
  });

  it('does not progress a side quest when the character kills a different mob', () => {
    const target = mob({ id: 109, name: 'Czerw. Dzik', hp: 1, damageMin: 0, damageMax: 0, drops: [] });
    const fighter = character({
      attack: 100,
      targetMob: target,
      sideQuests: { activeQuestId: 'side-01', progress: 2, completedIds: [] },
      combatState: { enemyHp: 1, playerClock: 1, enemyClock: 0, skillClock: 0, respawn: 0 }
    });
    const result = simulate(fighter, 1, 1000);
    expect(result.sideQuests?.progress).toBe(2);
    expect(result.sideQuests?.completedIds).toEqual([]);
  });
});

describe('integracja osiągnięć z symulacją walki', () => {
  it('odblokowuje pierwsze zwycięstwo dokładnie raz bez ingerencji w nagrodę z walki', () => {
    const target = mob({ hp: 1, damageMin: 0, damageMax: 0, exp: 30, goldMin: 0, goldMax: 0, drops: [] });
    const fighter = character({
      attack: 100,
      targetMob: target,
      combatState: { enemyHp: 1, playerClock: 1, enemyClock: 0, skillClock: 0, respawn: 0 }
    });
    const result = simulate(fighter, 1, 1000);
    expect(result.kills).toBe(1);
    expect(result.achievements?.unlockedIds).toContain('first-blood');
    expect(result.battleLog.some(event => event.text.includes('Odblokowano osiągnięcie „Pierwsza krew”'))).toBe(true);
    const second = simulate({ ...result, combatState: { ...result.combatState, enemyHp: 1, playerClock: 1 } }, 1, 2000);
    expect(second.achievements?.unlockedIds.filter(id => id === 'first-blood')).toHaveLength(1);
  });
});

describe('krzywa EXP (decyzja E1): tabela 1–119 i stały wzrost powyżej', () => {
  it('koszt poziomu jest ściśle rosnący w tabeli i poza nią', () => {
    expect(CURVE_TABLE_LAST_LEVEL).toBe(119);
    for (let level = 1; level < 300; level += 1) expect(expNeededFor(level + 1)).toBeGreaterThan(expNeededFor(level));
  });

  it('od poziomu 75 koszt rośnie o 1% kosztu poziomu 74 na poziom', () => {
    expect(expNeededFor(75)).toBe(Math.floor(expNeededFor(74) * 1.01));
    expect(expNeededFor(100)).toBe(Math.floor(expNeededFor(74) * 1.26));
  });

  it('powyżej tabeli koszt rośnie o 1% kosztu ostatniego poziomu tabeli', () => {
    expect(expNeededFor(130)).toBe(Math.floor(expNeededFor(CURVE_TABLE_LAST_LEVEL) * (1 + EXP_COST_GROWTH_PER_LEVEL_AFTER_TABLE * 11)));
  });

  it('nie odbiera poziomów ani EXP istniejącej postaci', () => {
    const veteran = character({ level: 80, exp: 3000 });
    const result = grantExp(veteran, 0, 1000);
    expect(result.level).toBe(80);
    expect(result.exp).toBe(3000);
    const old = grantExp(character({ level: 40, exp: 5000 }), 0, 1000);
    expect(old.level).toBe(40);
    expect(old.exp).toBe(5000);
  });

  it('awansuje wielokrotnie w jednym przyznaniu EXP na przejściu 74→75→76', () => {
    const result = grantExp(character({ level: 74, exp: 0 }), expNeededFor(74) + expNeededFor(75) + 5, 1000);
    expect(result.level).toBe(76);
    expect(result.exp).toBe(5);
  });
});
