// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CharacterSave, MobCombatTarget } from '../database/db';
import { normalizeCharacter } from '../database/save';
import { expeditionRewards, rankHuntTargets, simulate, startExpedition, type MobProtoHydrationData } from '../engine/idle';
import { EXP_AT_CAP_TEXT, expGrantedAt, expRewardText, MAX_CHARACTER_LEVEL } from './expCurve';
import { CAPE_OF_DRAGON_FIRE } from './huntMaps';
import { buildGuidance, endgameGoalAtCap } from './playerGuidance';
import { STORY_QUESTS } from './storyQuests';
import { initialStatus } from './status';

/**
 * Stage 10A/10F (19.12.2026): spójność nagród na poziomie maksymalnym 120.
 * Zasada D-C1 (EXP nie jest naliczany na 120) obowiązywała już w silniku; te testy pilnują, żeby dziennik walki,
 * bilans sesji, ranking polowań, „Co dalej?” i import zapisu nie pokazywały fikcyjnego EXP.
 */
type Mob = { id: number; name: string | null; level: number | null };
const mobs: Mob[] = (() => { const raw = JSON.parse(readFileSync('public/data/proto_mobs.json', 'utf8')); return raw.records ?? raw; })();
const mobById = new Map(mobs.map(m => [m.id, m]));

function character(level: number, overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 's10', name: 'S10', classId: 'warrior', specializationId: 'body', level, exp: 0, skillPoints: 0, skillLevel: 0, skillMastery: 'basic',
    skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0, createdAt: '', updatedAt: '', hp: 1_000_000, maxHp: 1_000_000, mp: 0, maxMp: 0,
    status: initialStatus('warrior'), statusPoints: 0, attack: 100_000, defense: 10_000, magicAttack: 10, magicDefense: 10, yang: 0, kills: 0,
    lastSimulatedAt: 0, totalOfflineSeconds: 0, battleLog: [], inventory: [], equipment: {}, expedition: null, autoCombat: true,
    combatState: { enemyHp: 10, playerClock: 2, enemyClock: 0, skillClock: 0, respawn: 0 }, ...overrides
  };
}
const target = (id: number, level: number, exp = 1_000, gold = 5): MobCombatTarget => ({
  id, name: mobById.get(id)?.name ?? 'Kukła', mobType: 'MONSTER', level, hp: 10, damageMin: 0, damageMax: 0, defense: 0,
  exp, goldMin: gold, goldMax: gold, battleType: 'SPECIAL', drops: []
});

beforeEach(() => { vi.spyOn(Math, 'random').mockReturnValue(0.5); });
afterEach(() => vi.restoreAllMocks());

describe('Stage 10A: tekst nagrody EXP na poziomie maksymalnym', () => {
  it('poniżej 120 pokazuje kwotę, od 120 — „poziom maksymalny”', () => {
    expect(expRewardText(119, 1234, String)).toBe('+1234 EXP');
    expect(expRewardText(MAX_CHARACTER_LEVEL, 1234)).toBe(EXP_AT_CAP_TEXT);
    expect(expRewardText(125, 1)).toBe(EXP_AT_CAP_TEXT);
    expect(expGrantedAt(119, 50)).toBe(50);
    expect(expGrantedAt(120, 50)).toBe(0);
    expect(expGrantedAt(10, -5)).toBe(0);
  });
});

describe('Stage 10A: polowanie na poziomie 120', () => {
  it('dziennik walki nie pokazuje „+N EXP”, bilans sesji liczy 0 EXP, Yang jest przyznawany', () => {
    const c = simulate(character(120, { targetMob: target(3001, 95) }), 5, 5_000);
    expect(c.kills).toBeGreaterThan(0);
    expect(c.exp).toBe(0);
    expect(c.yang).toBeGreaterThan(0);
    const killLogs = c.battleLog.filter(e => e.text.startsWith('Pokonano'));
    expect(killLogs.length).toBeGreaterThan(0);
    for (const e of killLogs) {
      expect(e.text).not.toMatch(/\+\d+ EXP/);
      expect(e.text).toContain('poziom maksymalny');
    }
    expect(c.lootSession?.stats?.exp ?? 0).toBe(0);
    expect(c.lootSession?.stats?.yang ?? 0).toBeGreaterThan(0);
  });

  it('poniżej limitu dziennik i bilans sesji bez zmian (+N EXP)', () => {
    const c = simulate(character(100, { targetMob: target(3001, 95) }), 5, 5_000);
    expect(c.battleLog.some(e => /Pokonano .*: \+1000 EXP/.test(e.text))).toBe(true);
    expect(c.lootSession?.stats?.exp ?? 0).toBeGreaterThan(0);
  });

  it('awans 119 → 120 w trakcie polowania: EXP z zabicia, które dało awans, jest raportowany, kolejne już nie', () => {
    const c = simulate(character(119, { exp: 0, targetMob: target(3001, 95, 10 ** 12) }), 5, 5_000);
    expect(c.level).toBe(120);
    const kills = c.battleLog.filter(e => e.text.startsWith('Pokonano'));
    expect(kills[0].text).toMatch(/\+\d+ EXP/);
    for (const e of kills.slice(1)) expect(e.text).not.toMatch(/\+\d+ EXP/);
  });

  it('ranking polowań na 120 nie obiecuje EXP i porządkuje cele według Yang', () => {
    const records = mobs.filter(m => CAPE_OF_DRAGON_FIRE.mobs.some(row => row.id === m.id)) as unknown as MobProtoHydrationData[];
    const rows = rankHuntTargets(character(120), records);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.expPerMinute).toBe(0);
    const sustainable = rows.filter(r => r.sustainable);
    for (let i = 1; i < sustainable.length; i++) expect(sustainable[i - 1].yangPerMinute).toBeGreaterThanOrEqual(sustainable[i].yangPerMinute);
    // Poniżej limitu ranking nadal liczy EXP.
    expect(rankHuntTargets(character(119), records).some(r => r.expPerMinute > 0)).toBe(true);
  });
});

describe('Stage 10A/10F: wyprawa i offline progress na poziomie 120', () => {
  it('wyprawa ukończona offline na 120: brak EXP, Yang i dziennik bez „+N EXP”', () => {
    const started = startExpedition(character(120), 'Patrol', 3_600, 0, 'training', 'normal');
    // Krok tuż za końcem wyprawy, żeby wpis o jej zakończeniu nie został wypchnięty z 30-wpisowego dziennika przez walkę.
    const done = simulate(started, 3_602, 3_602_000);
    expect(done.expedition).toBeNull();
    expect(done.level).toBe(120);
    expect(done.exp).toBe(0);
    expect(done.yang).toBeGreaterThanOrEqual(expeditionRewards(120, 3_600, 'normal').yang);
    const log = done.battleLog.find(e => e.text.startsWith('Zakończono wyprawę'));
    expect(log?.text).toContain(EXP_AT_CAP_TEXT);
    expect(log?.text).not.toMatch(/\+\d+ EXP/);
  });

  it('8 godzin offline na 120 (polowanie): poziom bez zmian, EXP 0, brak wyjątków', () => {
    const c = simulate(character(120, { targetMob: target(3001, 95) }), 8 * 3600, 8 * 3600 * 1000);
    expect(c.level).toBe(120);
    expect(c.exp).toBe(0);
    expect(c.kills).toBeGreaterThan(0);
    expect(Number.isSafeInteger(c.yang)).toBe(true);
  });
});

describe('Stage 10F: import starego zapisu', () => {
  const raw = (level: number, exp: number) => ({ ...character(level, { exp }), combatState: { enemyHp: 10, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } });
  it('zapis z poziomem 120 i resztką EXP sprzed limitu: EXP wyzerowany, poziom zachowany', () => {
    const c = normalizeCharacter(raw(120, 5_000_000));
    expect(c.level).toBe(120);
    expect(c.exp).toBe(0);
  });
  it('zapis powyżej 120 zachowuje poziom (D-C1) i ma EXP 0', () => {
    const c = normalizeCharacter(raw(123, 99));
    expect(c.level).toBe(123);
    expect(c.exp).toBe(0);
  });
  it('poniżej 120 EXP zostaje bez zmian', () => {
    expect(normalizeCharacter(raw(119, 12_345)).exp).toBe(12_345);
  });
});

describe('Stage 10A: „Co dalej?” na poziomie 120', () => {
  const ctx = { mobsById: new Map(), now: 0 };
  it('nagrody misji nie pokazują „+N EXP”, a cel długoterminowy mówi o poziomie maksymalnym', () => {
    const c = character(120, { storyQuests: { activeQuestId: null, progress: 0, completedIds: STORY_QUESTS.slice(0, 52).map(q => q.id), decisions: { 'three-oaths': 'unity' } } as CharacterSave['storyQuests'] });
    const g = buildGuidance(c, ctx);
    const story = g.objectives.find(o => o.kind === 'story');
    expect(story?.reward).toContain(EXP_AT_CAP_TEXT);
    for (const o of g.objectives) if (o.reward) expect(o.reward).not.toMatch(/\+[\d\s ]+ EXP/);
    expect(g.longTermGoal).toBe(endgameGoalAtCap(false));
    expect(g.longTermGoal).toContain('Sagę III');
  });
  it('po ukończeniu wszystkich 60 misji wskazuje systemy endgame', () => {
    const c = character(120, { storyQuests: { activeQuestId: null, progress: 0, completedIds: STORY_QUESTS.map(q => q.id), decisions: { 'three-oaths': 'unity' } } as CharacterSave['storyQuests'] });
    const g = buildGuidance(c, ctx);
    expect(g.longTermGoal).toBe(endgameGoalAtCap(true));
    expect(g.objectives.some(o => o.kind === 'story')).toBe(false);
  });
  it('poniżej 120 bez zmian', () => {
    const g = buildGuidance(character(100), ctx);
    expect(g.longTermGoal.startsWith('Endgame:')).toBe(true);
  });
});
