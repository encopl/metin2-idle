// Stage 14: walka z grupą 3 przeciwników (decyzja właściciela 19.12.2026).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CharacterSave, MobCombatTarget } from '../database/db';
import { createHuntGroup, HUNT_GROUP_RESPAWN_SECONDS, huntGroupSlots, isAreaSkill, prepareHpForFight, simulate, characterBonuses } from './idle';
import { refillHpFromZero } from '../game/potions';
import { skillsForSpecialization } from '../game/classSkills';
import { initialStatus } from '../game/status';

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

const now = 10_000_000;
const grouped = (targets: MobCombatTarget[], overrides: Partial<CharacterSave> = {}) => {
  const group = createHuntGroup(targets)!;
  return character({ targetMob: group.targetMob, huntGroup: group.huntGroup, combatState: { enemyHp: group.targetMob.hp, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }, ...overrides });
};

describe('skład grupy', () => {
  it('zawsze 3 przeciwników: 1 → A,A,A · 2 → A,A,B · 3 → A,B,C', () => {
    expect(huntGroupSlots(1)).toEqual([0, 0, 0]);
    expect(huntGroupSlots(2)).toEqual([0, 0, 1]);
    expect(huntGroupSlots(3)).toEqual([0, 1, 2]);
    const a = mob({ id: 1, name: 'A', hp: 50 }), b = mob({ id: 2, name: 'B', hp: 70 });
    const group = createHuntGroup([a, b])!;
    expect(group.targetMob.id).toBe(1);
    expect(group.huntGroup.members).toEqual([{ targetId: 1, hp: 50, enemyClock: 0 }, { targetId: 2, hp: 70, enemyClock: 0 }]);
    expect(createHuntGroup([])).toBeNull();
    expect(createHuntGroup([a, a, b, mob({ id: 3 }), mob({ id: 4 })])!.huntGroup.targets.map(t => t.id)).toEqual([1, 2, 3]);
  });
  it('umiejętności obszarowe rozpoznawane z opisu Wiki', () => {
    const body = skillsForSpecialization('body');
    expect(isAreaSkill(body.find(s => s.id === 'mw:366'))).toBe(true);
    expect(isAreaSkill(body.find(s => s.id === 'mw:2077'))).toBe(false);
    expect(isAreaSkill(null)).toBe(false);
  });
});

describe('walka z grupą', () => {
  it('po pokonaniu aktywnego celu walka przechodzi na kolejnego członka; po całej grupie — przerwa i nowa grupa', () => {
    const a = mob({ id: 101, name: 'A', hp: 1 }), b = mob({ id: 102, name: 'B', hp: 1 });
    let c = grouped([a, b], { attack: 500 });
    c = simulate(c, 2, now);
    expect(c.kills).toBe(1);
    expect(c.huntGroup!.members).toHaveLength(1);
    c = simulate(c, 4, now + 4000);
    expect(c.kills).toBe(3);
    expect(c.huntGroup!.members).toHaveLength(0);
    expect(c.huntGroup!.respawn).toBeGreaterThan(0);
    expect(c.huntGroup!.respawn).toBeLessThanOrEqual(HUNT_GROUP_RESPAWN_SECONDS);
    c = simulate(c, HUNT_GROUP_RESPAWN_SECONDS, now + 6000);
    expect(c.huntGroup!.respawn).toBe(0);
    expect(c.huntGroup!.members).toHaveLength(2);
    expect(c.targetMob!.id).toBe(101);
  });
  it('każdy zabity członek daje nagrodę tą samą logiką co pojedynczy cel (EXP, Yang)', () => {
    const single = simulate(character({ attack: 500, targetMob: mob({ hp: 1 }) }), 6, now);
    const group = simulate(grouped([mob({ hp: 1 })], { attack: 500 }), 6, now);
    expect(group.kills).toBe(single.kills);
    expect(group.yang).toBe(single.yang);
    expect(group.exp).toBe(single.exp);
  });
  it('wszyscy członkowie grupy atakują: 3× więcej ataków na postać niż przy jednym przeciwniku', () => {
    const tough = mob({ hp: 1_000_000, damageMin: 10, damageMax: 10, defense: 1000 });
    const base = { hp: 10_000, maxHp: 10_000, autoHpPotionPercent: 0 } as Partial<CharacterSave>;
    const hits = (c: CharacterSave) => c.battleLog.filter(e => e.text.includes('zadaje Ci')).length;
    const single = simulate(character({ ...base, targetMob: tough, combatState: { enemyHp: tough.hp, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } }), 9, now);
    const group = simulate(grouped([tough], base), 9, now);
    expect(hits(single)).toBe(3);
    expect(hits(group)).toBe(9);
    expect(10_000 - group.hp).toBe((10_000 - single.hp) * 3);
  });
  it('umiejętność obszarowa trafia pozostałych członków grupy', () => {
    const tough = mob({ hp: 1_000_000, damageMin: 0, damageMax: 0, defense: 0 });
    const c = grouped([tough], {
      level: 30, mp: 5000, maxMp: 5000, attack: 200, status: { ...initialStatus('warrior') },
      skillProgress: { 'mw:366': { basicPoints: 20, mastery: 'master', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 } }
    });
    const after = simulate(c, 40, now);
    expect(after.battleLog.some(e => e.text.includes('Wir Miecza trafia także 2'))).toBe(true);
    expect(after.huntGroup!.members.every(m => m.hp < tough.hp)).toBe(true);
  });
  it('pojedynczy cel (bez grupy) działa jak dotąd', () => {
    const c = simulate(character({ attack: 500, targetMob: mob({ hp: 1 }) }), 4, now);
    expect(c.huntGroup).toBeUndefined();
    expect(c.kills).toBe(2);
  });
  it('śmierć postaci odbudowuje całą grupę z pełnymi PŻ', () => {
    const deadly = mob({ hp: 1_000_000, damageMin: 50_000, damageMax: 50_000, defense: 1000 });
    const c = simulate(grouped([deadly], { autoHpPotionPercent: 0 }), 3, now);
    expect(c.combatState.respawn).toBeGreaterThan(0);
    expect(c.huntGroup!.members).toEqual([{ targetId: deadly.id, hp: deadly.hp, enemyClock: 0 }, { targetId: deadly.id, hp: deadly.hp, enemyClock: 0 }]);
  });
});

describe('leczenie przed walką z 0 PŻ (decyzja 19.12.2026)', () => {
  const potions = (m: number, d: number) => [
    { id: 'm', name: 'Czerwona Mikstura(M)', quantity: m, source: 'server-proto' as const, vnum: 27001 },
    { id: 'd', name: 'Czerwona Mikstura(D)', quantity: d, source: 'server-proto' as const, vnum: 27003 }
  ].filter(row => row.quantity > 0);
  it('przerwa grupy trwa 1 s', () => { expect(HUNT_GROUP_RESPAWN_SECONDS).toBe(1); });
  it('pije mikstury do 100% maks. PŻ i kończy odradzanie', () => {
    const c = character({ hp: 0, maxHp: 2000, inventory: potions(5, 5), combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 4 } });
    const ready = prepareHpForFight(c, now);
    expect(ready.hp).toBe(2000 + characterBonuses(c, now).maxHp);
    expect(ready.combatState.respawn).toBe(0);
    // Brak pojedynczej wystarczającej → Duża (1200), potem brakuje 800 → Duża (Mała 300 nie wystarcza).
    const used = 10 - ready.inventory.reduce((sum, row) => sum + row.quantity, 0);
    expect(used).toBe(2);
    expect(ready.battleLog.at(-1)!.text).toContain('Przed walką');
  });
  it('bez mikstur nic się nie zmienia; przy PŻ > 0 też nie', () => {
    const dead = character({ hp: 0, maxHp: 2000, inventory: [] });
    expect(prepareHpForFight(dead, now)).toBe(dead);
    const alive = character({ hp: 1, maxHp: 2000, inventory: potions(5, 0) });
    expect(prepareHpForFight(alive, now)).toBe(alive);
  });
  it('za mało mikstur — wypija wszystkie, PŻ częściowo', () => {
    const r = refillHpFromZero(character({ hp: 0, maxHp: 2000, inventory: potions(2, 0) }), 2000)!;
    expect(r.character.hp).toBe(600);
    expect(r.character.inventory).toHaveLength(0);
    expect(r.used).toEqual([{ vnum: 27001, name: 'Czerwona Mikstura(M)', count: 2 }]);
  });
  it('działa niezależnie od progu auto-mikstur (także 0%)', () => {
    expect(refillHpFromZero(character({ hp: 0, maxHp: 300, autoHpPotionPercent: 0, inventory: potions(1, 0) }), 300)!.character.hp).toBe(300);
  });
});
