// Testy regresyjne audytu walki 8 specjalizacji (grudzień 2026).
// Każdy test odpowiada błędowi opisanemu w docs/combat-specialization-audit-2026-12.md.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BossRecord, CharacterSave, MobCombatTarget } from '../database/db';
import { bossRegenPerHit, retreatFromBossFight, simulateBossFight, startBossFight } from './bosses';
import { elapsedSimulationSeconds, isMobNameUsable, nextSimulationWatermark, rankHuntTargets, selectCombatSkill, simulate } from './idle';
import { skillsForSpecialization } from '../game/classSkills';
import { emptyBiologistSave } from '../game/biologist';
import { buildHuntContracts } from '../game/huntQuests';
import { initialStatus } from '../game/status';
import { classes } from '../game/classes';

const ALL_SPECS = classes.flatMap(klass => klass.specs.map(spec => ({ classId: klass.id as CharacterSave['classId'], specializationId: spec.id as string })));

function character(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 'audit', name: 'Audyt', classId: 'warrior', specializationId: 'body', level: 30, exp: 0, skillPoints: 0,
    skillLevel: 0, skillMastery: 'basic', skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0,
    createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(),
    hp: 1000, maxHp: 1000, mp: 100, maxMp: 100, status: initialStatus(overrides.classId ?? 'warrior'), statusPoints: 0,
    attack: 50, defense: 10, magicAttack: 40, magicDefense: 10, yang: 0, kills: 0, lastSimulatedAt: 0, totalOfflineSeconds: 0,
    battleLog: [], inventory: [], equipment: {}, expedition: null, autoCombat: true,
    combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 },
    ...overrides
  };
}

function mob(overrides: Partial<MobCombatTarget> = {}): MobCombatTarget {
  return {
    id: 101, name: 'Kukła', mobType: 'MONSTER', level: 30, hp: 1_000_000, damageMin: 0, damageMax: 0, defense: 0,
    exp: 10, goldMin: 1, goldMax: 1, battleType: 'SPECIAL', drops: [], ...overrides
  };
}

function allSkills(specializationId: string, basicPoints = 17): CharacterSave['skillProgress'] {
  return Object.fromEntries(skillsForSpecialization(specializationId).map(skill =>
    [skill.id, { basicPoints, mastery: 'basic' as const, bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 }]));
}

function withAttackSpeed(percent: number): Pick<CharacterSave, 'biologist'> {
  const save = emptyBiologistSave();
  return { biologist: { ...save, permanentBonus: { ...save.permanentBonus, attackSpeedPercent: percent } } };
}

const boss: BossRecord = {
  id: '9001', name: 'Boss testowy', mobType: 'MONSTER', level: 30, hp: 9_000_000, attack_min: 0, attack_max: 0,
  defense: 0, exp: 100, yang: 10, battleType: 'SPECIAL', source: { url: 'test', page_id: null }
};

beforeEach(() => { vi.spyOn(Math, 'random').mockReturnValue(0.99); });
afterEach(() => vi.restoreAllMocks());

describe('szybkość ataku', () => {
  it('premia +50% daje o połowę więcej ciosów (wcześniej resztę zegara zerowano i premia poniżej +100% nie działała)', () => {
    const target = mob();
    const run = (speed: number) => simulate(character({ ...withAttackSpeed(speed), targetMob: target, combatState: { enemyHp: target.hp, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } }), 600, 600_000);
    const lost = (c: CharacterSave) => target.hp - c.combatState.enemyHp;
    const perHit = lost(run(0)) / 300;
    expect(Number.isInteger(perHit)).toBe(true);
    expect(lost(run(50))).toBe(450 * perHit);
    expect(lost(run(100))).toBe(600 * perHit);
    // Nawet przy ogromnej premii walka nie wykonuje więcej niż jednego ciosu na sekundę.
    expect(lost(run(400))).toBe(600 * perHit);
  });

  it('ranking celów i symulacja zgadzają się co do liczby ciosów przy premii szybkości', () => {
    const probe = mob();
    const perHit = probe.hp - simulate(character({ targetMob: probe, combatState: { enemyHp: probe.hp, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } }), 2, 2000).combatState.enemyHp;
    const target = mob({ hp: perHit * 30 });
    const c = character({ ...withAttackSpeed(50), targetMob: target, combatState: { enemyHp: target.hp, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } });
    const [row] = rankHuntTargets(c, [{ ...target, type: 'MONSTER', raceFlags: null, regenCycle: 0, regenPercent: 0 }]);
    expect(row.estimatedKillSeconds).toBeCloseTo(40, 5);
    expect(simulate(c, 40, 40_000).kills).toBe(1);
    expect(simulate(c, 39, 39_000).kills).toBe(0);
  });

  it('premia szybkości działa też w walce z bossem', () => {
    // 100 s: 50 vs 75 ciosów, poniżej minimalnej liczby 180 ciosów potrzebnej na bossa.
    const run = (speed: number) => simulateBossFight(startBossFight(character(withAttackSpeed(speed)), boss, 0), boss, 100, 100_000);
    const lost = (c: CharacterSave) => boss.hp! - c.activeBossFight!.bossHp;
    expect(lost(run(50)) / lost(run(0))).toBeCloseTo(1.5, 5);
  });
});

describe('walka z bossem', () => {
  it('nie modyfikuje zapisu przekazanego do symulacji (zegary PE i umiejętności)', () => {
    const started = startBossFight(character({ specializationId: 'body', skillProgress: allSkills('body'), mp: 10_000, maxMp: 10_000 }), boss, 0);
    const snapshot = JSON.parse(JSON.stringify(started));
    simulateBossFight(started, boss, 120, 120_000);
    expect(JSON.parse(JSON.stringify(started))).toEqual(snapshot);
  });

  it('po szybkim zwycięstwie offline pozostały czas wraca do zwykłego polowania zamiast przepaść', () => {
    const weakBoss = { ...boss, hp: 100 };
    const target = mob({ hp: 50, exp: 1 });
    const start = 0;
    const now = 2 * 60 * 60 * 1000;
    const started = startBossFight(character({ targetMob: target, combatState: { enemyHp: 50, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } }), weakBoss, start);
    // Kolejność z App.tsx: simulate() (pomija sekundy walki z bossem), potem simulateBossFight().
    const afterBoss = simulateBossFight(simulate(started, 7200, now), weakBoss, 7200, now);
    expect(afterBoss.activeBossFight).toBeNull();
    expect(afterBoss.lastSimulatedAt).toBeLessThan(60_000);
    const elapsed = elapsedSimulationSeconds(afterBoss.lastSimulatedAt, now);
    expect(elapsed).toBeGreaterThan(7100);
    const hunted = simulate(afterBoss, elapsed, now);
    expect(hunted.kills - afterBoss.kills).toBeGreaterThan(3000);
    expect(hunted.lastSimulatedAt).toBe(now);
  });
});

describe('walka z bossem z szybką regeneracją', () => {
  const regenBoss: BossRecord = { ...boss, hp: 18_000, regenCycle: 1, regenPercent: 5, attack_min: 0, attack_max: 0 };

  it('minimalne obrażenia solo pokrywają regenerację, więc boss pada w ok. 180 ciosach zamiast patu (D4)', () => {
    expect(bossRegenPerHit(regenBoss)).toBe(1800);
    let c = startBossFight(character(), regenBoss, 0);
    c = simulateBossFight(c, regenBoss, 8 * 3600, 8 * 3600 * 1000);
    expect(c.activeBossFight).toBeNull();
    expect(c.bossVictories?.[regenBoss.id]).toBe(1);
    // 180 ciosów co 2 s plus zapas na regenerację między ciosami.
    expect(c.lastSimulatedAt).toBeLessThanOrEqual(400_000);
  });

  it('wycofanie się kończy walkę bez nagrody i cooldownu', () => {
    const c = startBossFight(character({ targetMob: mob(), combatState: { enemyHp: 1_000_000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } }), regenBoss, 0);
    const retreated = retreatFromBossFight(c, regenBoss.name, 10_000);
    expect(retreated.activeBossFight).toBeNull();
    expect(retreated.bossCooldowns?.[regenBoss.id]).toBeUndefined();
    expect(retreated.bossVictories?.[regenBoss.id]).toBeUndefined();
    expect(retreated.yang).toBe(c.yang);
    expect(retreatFromBossFight(retreated, regenBoss.name, 1)).toBe(retreated);
    expect(simulate(retreated, 60, 70_000).combatState.enemyHp).toBeLessThan(1_000_000);
  });
});

describe('znacznik czasu symulacji', () => {
  it('zachowuje niepełną sekundę między tickami (Safari może wywołać interwał co 1,6 s)', () => {
    expect(nextSimulationWatermark(1000, 1, 2600)).toBe(2000);
    expect(nextSimulationWatermark(1000, 0, 1999)).toBe(1000);
    // Limit offline lub nieciągły znacznik: przeskok do „teraz”.
    expect(nextSimulationWatermark(0, 10, 1_000_000)).toBe(1_000_000);
    expect(nextSimulationWatermark(Number.NaN, 1, 5000)).toBe(5000);
    let c = character({ lastSimulatedAt: 0, targetMob: mob(), combatState: { enemyHp: 1_000_000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } });
    let total = 0;
    for (let tick = 1; tick <= 100; tick++) {
      const now = tick * 1600;
      const elapsed = elapsedSimulationSeconds(c.lastSimulatedAt, now);
      total += elapsed;
      c = simulateBossFight(simulate(c, elapsed, now), undefined, elapsed, now);
    }
    expect(total).toBe(160);
  });
});

describe('przedmioty czasowe offline', () => {
  it('przedmiot wygasający w trakcie sesji offline działa do swojej sekundy wygaśnięcia, tak jak online', () => {
    const target = mob();
    const timed = { vnum: 41001, name: 'Kostium testowy', slot: 'costumeBody' as const, values: [], applies: [{ type: 'APPLY_ATT_GRADE_BONUS', value: 1000 }], expiresAt: 300_000 };
    const base = character({ equipment: { costumeBody: timed } as CharacterSave['equipment'], targetMob: target, combatState: { enemyHp: target.hp, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } });
    const offline = simulate(base, 600, 600_000);
    let online = base;
    for (let second = 1; second <= 600; second++) online = simulate(online, 1, second * 1000);
    expect(offline.combatState.enemyHp).toBe(online.combatState.enemyHp);
    // 150 ciosów z kostiumem (+1000) i 150 bez niego.
    const perHit = target.hp - simulate({ ...base, equipment: {} }, 2, 2000).combatState.enemyHp;
    expect(target.hp - offline.combatState.enemyHp).toBe(150 * (perHit + 1000) + 150 * perHit);
    expect(offline.equipment?.costumeBody).toBeNull();
  });
});

describe('spójność online/offline dla wszystkich specjalizacji', () => {
  for (const spec of ALL_SPECS) {
    it(`${spec.specializationId}: 10 minut offline = 600 ticków online`, () => {
      const target = mob({ hp: 3000, damageMin: 40, damageMax: 60, defense: 5, battleType: 'MELEE', regenCycle: 5, regenPercent: 2 });
      const base = character({ ...spec, status: initialStatus(spec.classId), skillProgress: allSkills(spec.specializationId), mp: 2000, maxMp: 2000, hp: 400, maxHp: 400, targetMob: target, combatState: { enemyHp: target.hp, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } });
      const offline = simulate(base, 600, 600_000);
      let online = base;
      for (let second = 1; second <= 600; second++) online = simulate(online, 1, second * 1000);
      for (const key of ['kills', 'exp', 'level', 'yang', 'hp', 'mp'] as const) expect(offline[key], key).toBe(online[key]);
      expect(offline.combatState.enemyHp).toBe(online.combatState.enemyHp);
      expect(offline.mp).toBeGreaterThanOrEqual(0);
    });
  }
});

describe('cooldowny i koszty PE wszystkich specjalizacji', () => {
  for (const spec of ALL_SPECS) {
    it(`${spec.specializationId}: każda umiejętność respektuje swój cooldown i pobiera dokładny koszt PE`, () => {
      const skills = skillsForSpecialization(spec.specializationId);
      let c = character({ ...spec, skillProgress: allSkills(spec.specializationId), mp: 50_000, maxMp: 50_000, hp: 500, maxHp: 1000, targetMob: mob(), combatState: { enemyHp: 1_000_000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } });
      const lastCast: Record<string, number> = {};
      const casts: Record<string, number> = {};
      for (let second = 1; second <= 900; second++) {
        const mpBefore = c.mp;
        const logBefore = c.battleLog.length ? c.battleLog[c.battleLog.length - 1] : null;
        c = simulate(c, 1, second * 1000);
        const fresh = c.battleLog.slice(logBefore ? c.battleLog.lastIndexOf(logBefore) + 1 : 0);
        const cast = fresh.map(event => /^Użyto umiejętności: (.+) \(-(\d+) PE\)\.$/.exec(event.text)).find(Boolean);
        if (cast) {
          const skill = skills.find(candidate => candidate.name === cast[1])!;
          expect(skill.role).not.toBe('passive');
          if (lastCast[skill.id] !== undefined) expect(second - lastCast[skill.id], skill.name).toBeGreaterThanOrEqual(skill.cooldownSeconds!);
          lastCast[skill.id] = second;
          casts[skill.id] = (casts[skill.id] ?? 0) + 1;
          // Regeneracja PE (+1 co 5 s) może wypaść w tej samej sekundzie co rzut.
          expect(mpBefore - c.mp).toBeGreaterThanOrEqual(skill.manaCostWiki - 1);
          expect(mpBefore - c.mp).toBeLessThanOrEqual(skill.manaCostWiki);
        }
        expect(c.mp).toBeGreaterThanOrEqual(0);
      }
      // Każda umiejętność ataku (i leczenie przy PŻ < 80%) zostaje użyta.
      for (const skill of skills.filter(candidate => candidate.role !== 'passive')) expect(casts[skill.id] ?? 0, skill.name).toBeGreaterThan(0);
    });
  }
});

describe('Leczenie szamana', () => {
  const healer = (overrides: Partial<CharacterSave> = {}) => character({ classId: 'shaman', specializationId: 'healer', skillProgress: allSkills('healer'), ...overrides });
  const readyClocks = Object.fromEntries(skillsForSpecialization('healer').map(skill => [skill.id, 999]));
  const heal = skillsForSpecialization('healer').find(skill => skill.role === 'heal')!;

  it('ma pierwszeństwo przed atakami, gdy PŻ spadną poniżej 80%', () => {
    expect(selectCombatSkill(healer({ hp: 500, mp: 500 }), skillsForSpecialization('healer'), readyClocks, 1000)?.id).toBe(heal.id);
    expect(selectCombatSkill(healer({ hp: 900, mp: 500 }), skillsForSpecialization('healer'), readyClocks, 1000)?.role).toBe('attack');
  });

  it('ataki zostawiają rezerwę PE na leczenie (wcześniej Leczenie nie rzucało się nigdy)', () => {
    const skills = skillsForSpecialization('healer');
    const cheapest = Math.min(...skills.filter(skill => skill.role === 'attack').map(skill => skill.manaCostWiki));
    expect(selectCombatSkill(healer({ hp: 500, mp: heal.manaCostWiki - 1 }), skills, readyClocks, 1000)).toBeNull();
    expect(selectCombatSkill(healer({ hp: 1000, mp: heal.manaCostWiki + cheapest - 1 }), skills, readyClocks, 1000)).toBeNull();
    expect(selectCombatSkill(healer({ hp: 1000, mp: heal.manaCostWiki + cheapest }), skills, readyClocks, 1000)?.role).toBe('attack');
    // Bez odblokowanego Leczenia nie ma rezerwy.
    const noHeal = { ...allSkills('healer'), [heal.id]: { basicPoints: 0, mastery: 'basic' as const, bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 } };
    expect(selectCombatSkill(healer({ hp: 1000, mp: cheapest, skillProgress: noHeal }), skills, readyClocks, 1000)?.role).toBe('attack');
  });

  it('w długiej walce z niską pulą PE leczenie faktycznie się rzuca', () => {
    const target = mob({ damageMin: 60, damageMax: 60, battleType: 'MELEE' });
    let c = healer({ hp: 1000, maxHp: 1000, mp: 0, maxMp: 100, targetMob: target, combatState: { enemyHp: target.hp, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } });
    let heals = 0;
    for (let second = 1; second <= 1800; second++) {
      const logBefore = c.battleLog.length ? c.battleLog[c.battleLog.length - 1] : null;
      c = simulate(c, 1, second * 1000);
      const fresh = c.battleLog.slice(logBefore ? c.battleLog.lastIndexOf(logBefore) + 1 : 0);
      heals += fresh.filter(event => event.text.startsWith('✚ Leczenie')).length;
    }
    expect(heals).toBeGreaterThan(0);
  });
});

describe('śmierć gracza', () => {
  it('przeciwnik odzyskuje pełne PŻ, więc śmierć nie jest darmowym leczeniem w trakcie walki', () => {
    const target = mob({ hp: 5000, damageMin: 5000, damageMax: 5000, battleType: 'MELEE' });
    const c = character({ targetMob: target, combatState: { enemyHp: 5000, playerClock: 1, enemyClock: 2, skillClock: 0, respawn: 0, poisonSeconds: 9 } });
    const after = simulate(c, 1, 1000);
    expect(after.hp).toBe(0);
    expect(after.combatState.respawn).toBeGreaterThan(0);
    expect(after.combatState.enemyHp).toBe(5000);
    expect(after.combatState.poisonSeconds).toBe(0);
  });

  it('postać z 0 PŻ poza odrodzeniem (np. po zwycięstwie nad bossem odbiciem) nie walczy dalej', () => {
    const target = mob({ hp: 5000 });
    const after = simulate(character({ hp: 0, targetMob: target, combatState: { enemyHp: 5000, playerClock: 5, enemyClock: 0, skillClock: 0, respawn: 0 } }), 1, 1000);
    expect(after.combatState.enemyHp).toBe(5000);
    expect(after.combatState.respawn).toBe(5);
    const revived = simulate(after, 5, 6000);
    expect(revived.hp).toBeGreaterThanOrEqual(1000);
  });
});

describe('przebicie przy umiejętnościach magicznych', () => {
  it('nie losuje ani nie ogłasza przebicia dla ciosu magicznego (magia i tak ignoruje obronę)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const weapon = { vnum: 1, name: 'Ostrze', slot: 'weapon' as const, values: [], applies: [{ type: 'APPLY_PENETRATE_PCT', value: 100 }] };
    const clocks = Object.fromEntries(skillsForSpecialization('black-magic').map(skill => [skill.id, 999]));
    const c = character({ classId: 'sura', specializationId: 'black-magic', skillProgress: allSkills('black-magic'), equipment: { weapon }, mp: 1000, targetMob: mob(), combatState: { enemyHp: 1_000_000, playerClock: 2, enemyClock: 0, skillClock: 0, respawn: 0, skillClocks: clocks } });
    const after = simulate(c, 1, 1000);
    expect(after.battleLog.some(event => event.text.startsWith('Użyto umiejętności: Mroczne Uderzenie'))).toBe(true);
    expect(after.battleLog.some(event => event.text.includes('Przebicie'))).toBe(false);
  });
});

describe('zgodność starych zapisów', () => {
  it('stary zapis z dużym zegarem ataku i bez zegarów umiejętności nie daje serii ciosów', () => {
    const target = mob();
    const legacy = character({ targetMob: target, combatState: { enemyHp: target.hp, playerClock: 57, enemyClock: 0, skillClock: 3, respawn: 0 } });
    const perHit = target.hp - simulate(character({ targetMob: target, combatState: { enemyHp: target.hp, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } }), 2, 2000).combatState.enemyHp;
    const after = simulate(legacy, 10, 10_000);
    // Najwyżej jeden cios na sekundę na początku, potem normalny rytm co 2 s.
    expect(target.hp - after.combatState.enemyHp).toBeLessThanOrEqual(7 * perHit);
    expect(after.combatState.playerClock).toBeLessThan(4);
    expect(after.combatState.skillClocks).toBeDefined();
  });
});

describe('cele z nazwami-zaślepkami', () => {
  it('„????” i „NoNAme” nie trafiają do polecanych celów ani zleceń łowieckich', () => {
    expect(isMobNameUsable('????')).toBe(false);
    expect(isMobNameUsable('NoNAme')).toBe(false);
    expect(isMobNameUsable('Wódz Orków')).toBe(true);
    const row = (id: number, name: string) => ({ id, name, rank: 'PAWN', type: 'MONSTER', level: 30, hp: 100, damageMin: 1, damageMax: 2, defense: 0, exp: 100, goldMin: 1, goldMax: 2, raceFlags: null, regenCycle: 0, regenPercent: 0 });
    const mobs = [row(1, '????'), row(2, 'NoNAme'), row(3, 'Dziki Pies')];
    expect(rankHuntTargets(character(), mobs).map(r => r.mob.id)).toEqual([3]);
    expect(buildHuntContracts(30, mobs).map(contract => contract.mobId)).toEqual([3]);
  });
});
