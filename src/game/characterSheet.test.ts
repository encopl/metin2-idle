import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CharacterSave, EquippedItem, MobCombatTarget } from '../database/db';
import { characterBonuses, equipmentBonuses, simulate } from '../engine/idle';
import { initialStatus } from './status';
import { activeTimedBonuses, attributeBreakdown, buildDerivedStats, estimateHits, skillAttributeScaling, statusAllocationState } from './characterSheet';
import { skillsForSpecialization } from './classSkills';

function character(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 'sheet', name: 'Tester', classId: 'ninja', specializationId: 'blade', level: 40, exp: 0,
    skillPoints: 0, skillLevel: 0, skillMastery: 'basic', skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0,
    createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(),
    hp: 5000, maxHp: 5000, mp: 1000, maxMp: 1000,
    status: { ...initialStatus(overrides.classId ?? 'ninja'), dex: 40, str: 10 }, statusPoints: 0,
    attack: 120, defense: 40, magicAttack: 10, magicDefense: 10, yang: 0, kills: 0,
    lastSimulatedAt: 0, totalOfflineSeconds: 0, battleLog: [], inventory: [], equipment: {}, expedition: null, autoCombat: true,
    combatState: { enemyHp: 1_000_000, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 },
    ...overrides
  };
}

const dagger: EquippedItem = {
  vnum: 1000, name: 'Testowy sztylet', slot: 'weapon', weaponType: 'WEAPON_DAGGER',
  applies: [{ type: 'APPLY_DEX', value: 8 }, { type: 'APPLY_CRITICAL_PCT', value: 10 }, { type: 'APPLY_ATTBONUS_ORC', value: 20 }],
  values: [0, 0, 0, 60, 70, 0]
};

const target: MobCombatTarget = {
  id: 9, name: 'Ork testowy', mobType: 'MONSTER', level: 40, hp: 1_000_000, damageMin: 1, damageMax: 1, defense: 30,
  exp: 1, goldMin: 0, goldMax: 0, raceBonus: 'APPLY_ATTBONUS_ORC', resistances: {}
};

beforeEach(() => { vi.spyOn(Math, 'random').mockReturnValue(0.99); });
afterEach(() => vi.restoreAllMocks());

const row = (c: CharacterSave, id: string) => buildDerivedStats(c, 0).flatMap(group => group.rows).find(r => r.id === id)!;

describe('Statystyki pochodne (Stage 13)', () => {
  it('wartości końcowe pochodzą z characterBonuses, a wkład ekwipunku z equipmentBonuses', () => {
    const c = character({ equipment: { weapon: dagger } });
    expect(row(c, 'attack').value).toBe(c.attack + characterBonuses(c, 0).attack);
    expect(row(c, 'attack').gear).toBe(equipmentBonuses(c, 0).attack);
    expect(row(c, 'defense').value).toBe(c.defense + characterBonuses(c, 0).defense);
    expect(row(c, 'maxHp').value).toBe(c.maxHp + characterBonuses(c, 0).maxHp);
  });

  it('zmiana wyposażenia od razu zmienia prezentowane wartości', () => {
    const naked = character();
    const armed = character({ equipment: { weapon: dagger } });
    expect(row(armed, 'attack').value).toBeGreaterThan(row(naked, 'attack').value);
    expect(row(naked, 'APPLY_ATTBONUS_ORC').value).toBe(0);
    expect(row(armed, 'APPLY_ATTBONUS_ORC').value).toBe(20);
    expect(row(armed, 'APPLY_ATTBONUS_ORC').gear).toBe(20);
    expect(row(armed, 'critical').value).toBeGreaterThan(row(naked, 'critical').value);
  });

  it('atrybuty rozdzielają punkty rozdane i bonus z ekwipunku', () => {
    const dex = attributeBreakdown(character({ equipment: { weapon: dagger } }), 0).find(r => r.key === 'dex')!;
    expect(dex).toMatchObject({ base: 40, gear: 8, total: 48 });
  });

  it('każda grupa ma wiersze, a sekcje drugorzędne są zwijane', () => {
    const groups = buildDerivedStats(character(), 0);
    expect(groups.map(g => g.id)).toEqual(['combat', 'speed', 'attributes', 'strong', 'resist', 'other']);
    expect(groups.filter(g => g.collapsible).map(g => g.id)).toEqual(['strong', 'resist', 'other']);
    for (const group of groups) for (const r of group.rows) expect(Number.isFinite(r.value)).toBe(true);
  });
});

describe('Szacowany cios = rzeczywisty cios silnika', () => {
  it('zwykły atak odpowiada obrażeniom z simulate (bez krytyka i przeszycia)', () => {
    const c = character({ targetMob: target, equipment: { weapon: dagger }, combatState: { enemyHp: target.hp, playerClock: 2, enemyClock: 0, skillClock: 0, respawn: 0 } });
    const estimate = estimateHits(c, 0).autoAttack.normal;
    const after = simulate(c, 1, 1000, { disableEnemyRegeneration: true, disablePlayerRegeneration: true });
    const hit = after.battleLog.map(e => e.text).find(text => text.startsWith('⚔️ Zadajesz'));
    expect(hit).toBe(`⚔️ Zadajesz ${estimate} obrażeń przeciwnikowi.`);
  });

  it('umiejętność ofensywna odpowiada obrażeniom z simulate', () => {
    const skill = skillsForSpecialization('blade')[0];
    const c = character({
      targetMob: target, equipment: { weapon: dagger },
      skillProgress: { [skill.id]: { basicPoints: 10, mastery: 'basic', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 } },
      combatState: { enemyHp: target.hp, playerClock: 2, enemyClock: 0, skillClock: 0, respawn: 0, skillClocks: { [skill.id]: 999 } }
    });
    const estimate = estimateHits(c, 0).skills.find(s => s.skill.id === skill.id)!;
    expect(estimate.unlocked).toBe(true);
    const after = simulate(c, 1, 1000, { disableEnemyRegeneration: true, disablePlayerRegeneration: true });
    const texts = after.battleLog.map(e => e.text);
    expect(texts).toContain(`Użyto umiejętności: ${skill.name} (-${skill.manaCostWiki} PE).`);
    expect(texts).toContain(`⚔️ Zadajesz ${estimate.normal} obrażeń przeciwnikowi.`);
    expect(estimate.critical).toBe(estimate.normal * 2);
    expect(estimate.normal).toBeGreaterThan(estimateHits(c, 0).autoAttack.normal);
  });
});

describe('Wpływ atrybutów na umiejętności', () => {
  it('Ninja: DEX zwiększa obrażenia umiejętności, pasywne nie skalują się', () => {
    const skills = skillsForSpecialization('blade');
    const progress = Object.fromEntries(skills.map(s => [s.id, { basicPoints: 5, mastery: 'basic' as const, bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 }]));
    const scaling = skillAttributeScaling(character({ skillProgress: progress }), 0);
    const ambush = scaling.find(s => s.skill.name === 'Zasadzka')!;
    expect(ambush.kind).toBe('damage');
    expect(ambush.perPoint.dex ?? 0).toBeGreaterThan(0);
    expect(ambush.perPoint.int).toBeUndefined();
    expect(scaling.find(s => s.skill.name === 'Krycie Się')!.kind).toBe('none');
  });

  it('Szaman-uzdrowiciel: leczenie skaluje się z INT', () => {
    const heal = skillAttributeScaling(character({ classId: 'shaman', specializationId: 'healer', status: initialStatus('shaman') }), 0).find(s => s.kind === 'heal')!;
    expect(heal.perPoint.int ?? 0).toBeGreaterThan(0);
  });
});

describe('Punkty statystyk i bonusy czasowe', () => {
  it('stan rozdawania punktów', () => {
    expect(statusAllocationState(character({ statusPoints: 3 })).canAllocate).toBe(true);
    expect(statusAllocationState(character({ statusPoints: 0 })).canAllocate).toBe(false);
    expect(statusAllocationState(character({ statusPoints: 2, status: { vit: 90, int: 90, str: 90, dex: 90 } })).canAllocate).toBe(false);
  });

  it('pokazuje aktywne wzmocnienia i chowańce, pomija wygasłe', () => {
    const now = 1_000_000;
    const rows = activeTimedBonuses(character({ timedExpeditionBuffs: [
      { id: 'boczus', name: 'Boczuś (7 dni)', expiresAt: now + 60_000, maxHp: 1500, monsterDamagePercent: 10 },
      { id: 'hunters-appearance', name: 'Wygląd łowcy', expiresAt: now + 30_000, maxHp: 2000, monsterDamagePercent: 10 },
      { id: 'fenek', name: 'Fenek', expiresAt: now - 1, maxHp: 800, monsterDamagePercent: 15 }
    ] }), now);
    expect(rows.map(r => r.id)).toEqual(['hunters-appearance', 'boczus']);
    expect(rows[0].description).toContain('+2');
  });
});
