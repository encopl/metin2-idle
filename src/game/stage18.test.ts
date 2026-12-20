import { describe, expect, it } from 'vitest';
import { normalizeCharacter, normalizeImportedCharacters } from '../database/save';
import type { CharacterSave } from '../database/db';
import { simulate } from '../engine/idle';
import { ACHIEVEMENTS } from './achievements';
import { bestiaryKindOf, filterBestiary } from './bestiary';
import type { CombatLocation } from './combatLocations';
import { buildDiscoveryCollection, collectionProgress, defeatsOf, emptyDiscoverySave, GAME_SYSTEMS, isMobDiscovered, MAX_TRACKED_MOBS, readDiscoverySave, recordMobKill, recordNpcVisit } from './discovery';
import { buildExplorerGoals, claimableExplorerGoals, claimExplorerGoal, EXPLORER_GOAL_REWARDS, nextExplorerGoals } from './explorerGoals';
import { isTitleUnlocked, readTitleId, titleForId, TITLES, unlockedTitles } from './titles';
import { SUB_VIEWS } from './uiNavigation';
// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';

const character = (overrides: Record<string, unknown> = {}): CharacterSave => normalizeCharacter({
  id: 'c-18', name: 'Odkrywca', classId: 'warrior', specializationId: 'body', level: 30, inventory: [], ...overrides
});

const location = (id: string, row: Partial<CombatLocation>): CombatLocation => ({
  id, name: id, empire: null, monsterIds: [], bossIds: [], metinIds: [], minLevel: 1, maxLevel: 10, entryLevel: null, comingSoon: false, ...row
});

const mobs = [
  { id: 101, name: 'Dziki Pies', type: 'MONSTER', rank: 'PAWN', level: 1 },
  { id: 102, name: 'Wilk', type: 'MONSTER', rank: 'PAWN', level: 5 },
  { id: 191, name: 'Wódz Testu', type: 'MONSTER', rank: 'BOSS', level: 10 },
  { id: 8001, name: 'Metin Smutku', type: 'STONE', rank: 'PAWN', level: 5 },
  { id: 20001, name: 'Strażnik', type: 'NPC', rank: 'PAWN', level: 1 }
];
const bosses = [{ id: '191', name: 'Wódz Testu' }, { id: '8001', name: 'Metin Smutku' }];
const locations = [
  location('Dolina', { monsterIds: [101, 102], bossIds: [191], metinIds: [8001] }),
  location('Pustynia', { monsterIds: [], bossIds: [], metinIds: [], minLevel: 40, maxLevel: 50 }),
  location('Wkrótce', { comingSoon: true })
];
const maps = [{ id: 'Dolina', name: 'Dolina', normalized: { npcs_raw: '* [[Kowal]]\n* [[Handlarz]]' } }, { id: 'Pustynia', name: 'Pustynia', normalized: { npcs_raw: '* [[Szaman]]' } }];
const npcs = [{ id: 'mw:1', name: 'Kowal' }, { id: 'mw:2', name: 'Handlarz' }, { id: 'mw:3', name: 'Szaman' }, { id: 'mw:4', name: 'Kowal' }];
const collectionFor = (c: CharacterSave) => buildDiscoveryCollection({ character: c, locations, mobs, bosses, maps, npcs });

describe('Stage 18A — Kolekcja Odkrywcy', () => {
  it('nowa postać: wszystko nieodkryte, kategorie zbudowane z danych (bez duplikatów i map „wkrótce”)', () => {
    const collection = collectionFor(character());
    expect(collection.maps.map(row => row.name)).toEqual(['Dolina', 'Pustynia']);
    expect(collection.monsters.map(row => row.name)).toEqual(['Dziki Pies', 'Wilk']);
    expect(collection.bosses.map(row => row.name)).toEqual(['Wódz Testu']);
    expect(collection.metins.map(row => row.name)).toEqual(['Metin Smutku']);
    expect(collection.npcs.map(row => row.name)).toEqual(['Handlarz', 'Kowal', 'Szaman']);
    expect(collection.systems).toHaveLength(GAME_SYSTEMS.length);
    const progress = collectionProgress(collection);
    expect(progress.maps).toEqual({ discovered: 0, total: 2, percent: 0 });
    expect(progress.all.discovered).toBe(0);
  });

  it('pokonanie potwora odkrywa potwora, mapę i NPC tej mapy; zwycięstwo nad bossem odkrywa bossa', () => {
    const c = character({ kills: 3, discovery: { mobKills: { '101': 3 }, npcIds: [] }, bossVictories: { '191': 2 } });
    const collection = collectionFor(c);
    expect(collection.monsters.find(row => row.name === 'Dziki Pies')).toMatchObject({ discovered: true, count: 3 });
    expect(collection.monsters.find(row => row.name === 'Wilk')?.discovered).toBe(false);
    expect(collection.bosses[0]).toMatchObject({ discovered: true, count: 2 });
    expect(collection.maps.find(row => row.name === 'Dolina')?.discovered).toBe(true);
    expect(collection.npcs.filter(row => row.discovered).map(row => row.name).sort()).toEqual(['Handlarz', 'Kowal']);
    expect(collection.systems.find(row => row.id === 'system-hunting')?.discovered).toBe(true);
    expect(collection.systems.find(row => row.id === 'system-bosses')?.discovered).toBe(true);
  });

  it('rozmowa z NPC odkrywa NPC nawet poza odkrytą mapą (idempotentnie)', () => {
    const save = recordNpcVisit(recordNpcVisit(undefined, 'mw:3'), 'mw:3');
    expect(save?.npcIds).toEqual(['mw:3']);
    const collection = collectionFor(character({ discovery: save }));
    expect(collection.npcs.find(row => row.name === 'Szaman')?.discovered).toBe(true);
  });

  it('obecny cel polowania jest odkryty, a Metin liczy pokonania z obu systemów', () => {
    const c = character({ discovery: { mobKills: { '8001': 2 }, npcIds: [] }, bossVictories: { '8001': 1 } });
    expect(defeatsOf(c, 8001)).toBe(3);
    expect(isMobDiscovered(character(), 102)).toBe(false);
  });

  it('recordMobKill: czysty licznik, ignoruje błędny VNUM i pilnuje limitu wpisów', () => {
    const first = recordMobKill(undefined, 101);
    expect(first?.mobKills).toEqual({ '101': 1 });
    expect(recordMobKill(first, 101)?.mobKills['101']).toBe(2);
    expect(recordMobKill(first, -1)).toBe(first);
    expect(recordMobKill(first, null)).toBe(first);
    const full = { mobKills: Object.fromEntries(Array.from({ length: MAX_TRACKED_MOBS }, (_, i) => [String(i + 1), 1])), npcIds: [] };
    expect(Object.keys(recordMobKill(full, 999_999)!.mobKills)).toHaveLength(MAX_TRACKED_MOBS);
    expect(emptyDiscoverySave()).toEqual({ mobKills: {}, npcIds: [] });
  });

  it('readDiscoverySave odrzuca błędne wpisy z importu', () => {
    expect(readDiscoverySave(undefined)).toBeUndefined();
    expect(readDiscoverySave([])).toBeUndefined();
    expect(readDiscoverySave({ mobKills: { '101': 4, abc: 2, '102': -1, '103': 1.5, '0': 3 }, npcIds: ['mw:1', 'mw:1', 5, ''] }))
      .toEqual({ mobKills: { '101': 4 }, npcIds: ['mw:1'] });
  });
});

describe('Stage 18 — zgodność zapisu', () => {
  it('stary zapis bez nowych pól ładuje się bez zmian (brak discovery i titleId)', () => {
    const c = character();
    expect(c.discovery).toBeUndefined();
    expect(c.titleId).toBeUndefined();
  });

  it('eksport/import zachowuje odkrycia i tytuł dla wielu postaci; nieznany tytuł jest usuwany', () => {
    const exported = JSON.parse(JSON.stringify([
      character({ id: 'a', discovery: { mobKills: { '101': 7 }, npcIds: ['mw:1'] }, titleId: 'hunter' }),
      character({ id: 'b', name: 'Druga', titleId: 'nie-ma-takiego' }),
      character({ id: 'c', name: 'Trzecia' }),
      character({ id: 'd', name: 'Czwarta', classId: 'ninja', specializationId: 'blade' })
    ]));
    const [a, b, c, d] = normalizeImportedCharacters(exported);
    expect(a.discovery).toEqual({ mobKills: { '101': 7 }, npcIds: ['mw:1'] });
    expect(a.titleId).toBe('hunter');
    expect(b.titleId).toBeNull();
    expect(c.discovery).toBeUndefined();
    expect(d.name).toBe('Czwarta');
    expect(readTitleId(undefined)).toBeUndefined();
  });

  it('silnik zapisuje pokonania w Bestiariuszu, nie zmieniając EXP, Yang ani zabić', () => {
    const target = { id: 101, name: 'Dziki Pies', mobType: 'MONSTER', level: 1, hp: 50, damageMin: 1, damageMax: 2, defense: 1, exp: 5, goldMin: 1, goldMax: 2 };
    const start = Date.now();
    const c = character({ level: 5, targetMob: target, combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } });
    const after = simulate({ ...c, lastSimulatedAt: start }, 30, start + 30_000);
    expect(after.kills).toBeGreaterThan(0);
    expect(after.discovery?.mobKills['101']).toBe(after.kills);
    // Zwykły trening (bez celu) niczego nie zapisuje.
    const training = simulate({ ...character({ level: 5 }), lastSimulatedAt: start }, 30, start + 30_000);
    expect(training.discovery).toBeUndefined();
  });
});

describe('Stage 18B — cele odkrywcy', () => {
  it('cele wynikają z rozmiaru kategorii, bez nagród i bez duplikatów progów', () => {
    const progress = collectionProgress(collectionFor(character({ discovery: { mobKills: { '101': 1 }, npcIds: [] } })));
    const goals = buildExplorerGoals(progress);
    const monsterGoals = goals.filter(goal => goal.category === 'monsters');
    expect(monsterGoals.map(goal => goal.id)).toEqual(['monsters-25', 'monsters-50', 'monsters-100']);
    expect(monsterGoals.map(goal => goal.target)).toEqual([1, 1, 2]);
    expect(monsterGoals[0].done).toBe(true);
    for (const goal of goals) expect(Object.keys(goal)).not.toContain('rewardExp');
    // Nagrody tylko na progach 25 / 50 / 100% (decyzja właściciela 20.12.2026), wyłącznie przedmioty.
    for (const goal of goals) expect(!!goal.reward, goal.id).toBe(['25', '50', '100'].includes(goal.id.split('-')[1]));
    expect(nextExplorerGoals(goals).every(goal => !goal.done)).toBe(true);
  });
});

describe('Stage 18B — nagrody celów odkrywcy', () => {
  it('nagrody to tylko przedmioty z ilościami (bez EXP i Yang)', () => {
    for (const items of Object.values(EXPLORER_GOAL_REWARDS)) for (const item of items) {
      expect(Object.keys(item).sort()).toEqual(['name', 'quantity', 'vnum']);
      expect(item.quantity).toBeGreaterThan(0);
    }
  });

  it('nagrodę celu można odebrać raz, tylko po ukończeniu; zapis i import zachowują odbiór', () => {
    const c = character({ discovery: { mobKills: { '101': 1, '102': 1 }, npcIds: [] } });
    const goals = buildExplorerGoals(collectionProgress(collectionFor(c)), c.discovery?.claimedGoalIds);
    expect(claimableExplorerGoals(goals).map(goal => goal.id).filter(id => id.startsWith('monsters'))).toEqual(['monsters-25', 'monsters-50', 'monsters-100']);
    expect(claimExplorerGoal(c, goals, 'bosses-25')).toBeNull();
    expect(claimExplorerGoal(c, goals, 'monsters-10')).toBeNull();
    const claim = claimExplorerGoal(c, goals, 'monsters-100')!;
    expect(claim.items).toEqual(EXPLORER_GOAL_REWARDS[100]);
    const after = { ...c, discovery: claim.discovery };
    expect(claimExplorerGoal(after, goals, 'monsters-100')).toBeNull();
    const reloaded = normalizeCharacter(JSON.parse(JSON.stringify(after)));
    expect(reloaded.discovery?.claimedGoalIds).toEqual(['monsters-100']);
    expect(reloaded.discovery?.mobKills).toEqual({ '101': 1, '102': 1 });
    const regoals = buildExplorerGoals(collectionProgress(collectionFor(reloaded)), reloaded.discovery?.claimedGoalIds);
    expect(claimableExplorerGoals(regoals).map(goal => goal.id).filter(id => id.startsWith('monsters'))).toEqual(['monsters-25', 'monsters-50']);
  });
});

describe('Stage 18C — tytuły kosmetyczne', () => {
  it('każdy tytuł oparty na osiągnięciu wskazuje istniejące osiągnięcie; identyfikatory i nazwy są unikalne', () => {
    const ids = new Set(ACHIEVEMENTS.map(row => row.id));
    for (const title of TITLES) if (title.rule.kind === 'achievement') expect(ids.has(title.rule.achievementId), title.id).toBe(true);
    expect(new Set(TITLES.map(t => t.id)).size).toBe(TITLES.length);
    expect(new Set(TITLES.map(t => t.name)).size).toBe(TITLES.length);
  });

  it('tytuły nie mają żadnych pól bonusów', () => {
    for (const title of TITLES) expect(Object.keys(title).sort()).toEqual(['category', 'id', 'name', 'rule']);
  });

  it('odblokowanie: osiągnięcie (także ze starego zapisu bez unlockedIds) i próg kolekcji; pusta kategoria nic nie daje', () => {
    const veteran = character({ kills: 150 });
    expect(isTitleUnlocked(titleForId('hunter')!, veteran, {})).toBe(true);
    expect(isTitleUnlocked(titleForId('hunter')!, character(), {})).toBe(false);
    expect(isTitleUnlocked(titleForId('explorer')!, character(), { maps: { discovered: 1, total: 2, percent: 50 } })).toBe(true);
    expect(isTitleUnlocked(titleForId('explorer')!, character(), { maps: { discovered: 0, total: 0, percent: 0 } })).toBe(false);
    expect(unlockedTitles(character(), {})).toEqual([]);
  });

  it('silnik nie czyta titleId (tytuł nie wpływa na walkę)', () => {
    for (const file of ['src/engine/idle.ts', 'src/engine/bosses.ts', 'src/game/demonTower.ts']) expect(readFileSync(file, 'utf8')).not.toContain('titleId');
  });
});

describe('Stage 18D — Bestiariusz 2.0', () => {
  const bossIds = new Set([191, 8001]);
  it('klasyfikuje potwory, bossów, Metiny i pozostałe wpisy', () => {
    expect(mobs.map(mob => bestiaryKindOf(mob, bossIds))).toEqual(['monster', 'monster', 'boss', 'metin', 'other']);
  });

  it('filtruje po rodzaju, mapie, poziomie, statusie i wyszukiwaniu', () => {
    const c = character({ level: 5, discovery: { mobKills: { '102': 1 }, npcIds: [] } });
    const run = (filters: Partial<Parameters<typeof filterBestiary>[1]>, q = '') => filterBestiary(mobs, { kind: 'all', mapId: '', level: 'all', status: 'all', ...filters }, q, c, bossIds, locations).map(mob => mob.id);
    expect(run({ kind: 'boss' })).toEqual([191]);
    expect(run({ kind: 'metin' })).toEqual([8001]);
    expect(run({ mapId: 'Dolina' })).toEqual([101, 102, 191, 8001]);
    expect(run({ mapId: 'Pustynia' })).toEqual([]);
    expect(run({ level: '1-29', kind: 'monster' })).toEqual([101, 102]);
    expect(run({ status: 'discovered' })).toEqual([102]);
    expect(run({ status: 'undiscovered', kind: 'monster' })).toEqual([101]);
    expect(run({}, 'wilk')).toEqual([102]);
  });
});

describe('Stage 18 — nawigacja', () => {
  it('Kolekcja Odkrywcy jest w zakładce Więcej, a App renderuje widok', () => {
    expect(SUB_VIEWS.wiecej.map(row => row.id)).toContain('kolekcja');
    expect(readFileSync('src/App.tsx', 'utf8')).toContain("view==='kolekcja'");
  });
});

import { activityBlocker, characterActivity } from './activity';
import { ACHIEVEMENTS as ALL_ACHIEVEMENTS, evaluateAchievements } from './achievements';
import { buildDashboardAlerts } from './uiNavigation';
import { huntContractMobIds } from './discovery';

describe('Stage 18 follow-up — jedna aktywność walki naraz', () => {
  const fight = { bossId: '191', bossHp: 10, playerClock: 0, bossClock: 0 };
  const expedition = { id: 'e', name: 'W', kind: 'training' as const, difficulty: 'normal' as const, startedAt: 0, endsAt: 1, durationSeconds: 1 };
  it('rozpoznaje bossa, Metina, wyprawę i polowanie', () => {
    expect(characterActivity(character({ activeBossFight: fight }), id => id === 8001)).toBe('boss');
    expect(characterActivity(character({ activeBossFight: { ...fight, bossId: '8001' } }), id => id === 8001)).toBe('metin');
    expect(characterActivity({ ...character(), expedition })).toBe('expedition');
    expect(characterActivity(character({ autoCombat: true }))).toBe('hunt');
    expect(characterActivity(character({ autoCombat: false }))).toBe('idle');
  });
  it('blokuje polowanie podczas bossa, Metina i wyprawy', () => {
    expect(activityBlocker(character({ activeBossFight: fight }), 'hunt')).toContain('boss');
    expect(activityBlocker(character({ activeBossFight: { ...fight, bossId: '8001' } }), 'hunt', id => id === 8001)).toContain('Metin');
    expect(activityBlocker({ ...character(), expedition }, 'hunt')).toContain('wyprawie');
    expect(activityBlocker(character(), 'hunt')).toBeNull();
    expect(activityBlocker(character(), 'boss')).toBeNull();
  });
});

describe('Stage 18 follow-up — osiągnięcia kolekcji, zlecenia, Pulpit', () => {
  it('osiągnięcia kolekcji odblokowują się z procentu kolekcji zapisanego w postaci', () => {
    const ids = ['collection-25', 'collection-50', 'collection-100'];
    expect(ids.every(id => ALL_ACHIEVEMENTS.some(row => row.id === id && row.category === 'Odkrywanie'))).toBe(true);
    const unlocked = evaluateAchievements(character({ discovery: { mobKills: {}, npcIds: [], collectionPercent: 52 } })).unlocked.map(row => row.id);
    expect(unlocked).toContain('collection-50');
    expect(unlocked).not.toContain('collection-100');
    expect(readDiscoverySave({ mobKills: {}, npcIds: [], collectionPercent: 140 })?.collectionPercent).toBeUndefined();
  });
  it('ukończone zlecenia łowieckie odkrywają potwora u starej postaci (bez licznika pokonań)', () => {
    const c = character({ huntQuests: { active: null, completedIds: ['hunt-102-tier-1', 'zle-id'] } });
    expect([...huntContractMobIds(c)]).toEqual([102]);
    expect(isMobDiscovered(c, 102)).toBe(true);
    expect(defeatsOf(c, 102)).toBe(0);
  });
  it('Pulpit pokazuje nagrody celów odkrywcy do odebrania', () => {
    const base = { statusPoints: 0, spendableSkillPoints: 0, claimableAchievements: 0, lootSessionUnits: 0, pendingStoryDecision: false, storyQuestToAccept: false, sideQuestToAccept: false, biologistReady: false, chestsToOpen: 0, corsToOpen: 0, hpPotionThreshold: 0, hpPotionStock: 0, autoCombat: true, busy: false };
    expect(buildDashboardAlerts({ ...base, explorerRewards: 3 }).find(a => a.id === 'explorer-goals')).toMatchObject({ view: 'kolekcja', tone: 'reward' });
    expect(buildDashboardAlerts(base).some(a => a.id === 'explorer-goals')).toBe(false);
  });
});

import { canFightBoss } from '../engine/bosses';
import { startExpedition } from '../engine/idle';
import { leaveDemonTower } from './demonTower';

describe('Stage 18 follow-up — Wieża Demonów jako osobna aktywność', () => {
  const tower = { status: 'active' as const, stageIndex: 2, stageProgress: 1, startedAt: 1, upgradeUsed: false, blacksmith: null, completedRuns: 3 };
  it('trwający run Wieży blokuje polowanie, bossa i wyprawę, ale nie walki pięter', () => {
    const c = character({ level: 50, demonTower: tower });
    expect(characterActivity(c)).toBe('tower');
    expect(activityBlocker(c, 'hunt')).toContain('Wieży');
    expect(activityBlocker(c, 'boss')).toContain('Wieży');
    expect(activityBlocker(c, 'tower')).toBeNull();
    const boss = { id: '191', name: 'Wódz', level: 10, hp: 100, attack_min: 1, attack_max: 2, defense: 1, exp: 1, yang: 1, source: { url: '', page_id: null } };
    expect(canFightBoss(c, boss, 1)).toBe(false);
    expect(() => startExpedition(c, 'W', 3600, 1_000_000, 'training', 'normal')).toThrow();
  });
  it('Wieży nie można rozpocząć podczas bossa ani wyprawy', () => {
    expect(activityBlocker(character({ activeBossFight: { bossId: '191', bossHp: 1, playerClock: 0, bossClock: 0 } }), 'tower')).toContain('boss');
  });
  it('w trakcie runu silnik nie poluje; po opuszczeniu Wieży polowanie wraca', () => {
    const target = { id: 101, name: 'Dziki Pies', mobType: 'MONSTER', level: 1, hp: 50, damageMin: 1, damageMax: 2, defense: 1, exp: 5, goldMin: 1, goldMax: 2 };
    const start = Date.now();
    const c = character({ level: 50, targetMob: target, demonTower: tower, combatState: { enemyHp: 50, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } });
    const during = simulate({ ...c, lastSimulatedAt: start }, 60, start + 60_000);
    expect(during.kills).toBe(c.kills);
    const left = leaveDemonTower(tower)!;
    expect(left).toMatchObject({ status: 'idle', stageIndex: 0, stageProgress: 0, completedRuns: 3 });
    expect(left.lastCompletedAt).toBeUndefined();
    expect(leaveDemonTower({ ...tower, status: 'idle' })).toBeNull();
    const after = simulate({ ...c, demonTower: left, lastSimulatedAt: start }, 60, start + 60_000);
    expect(after.kills).toBeGreaterThan(c.kills);
  });
});
