// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CharacterSave } from '../database/db';
import { initialStatus } from './status';
import { emptyStoryQuestSave, STORY_QUESTS } from './storyQuests';
import { emptySideQuestSave } from './sideQuests';
import { emptyCampaignSave } from './campaign';
import { emptyBiologistSave } from './biologist';
import { buildGuidance, isBossRankMob, nextSystemUnlock, SYSTEM_UNLOCKS, unlocksBetween, type GuidanceMob } from './playerGuidance';

const mobs: GuidanceMob[] = JSON.parse(readFileSync('public/data/proto_mobs.json', 'utf8') as string).records;
const mobsById = new Map(mobs.map(mob => [mob.id, mob]));

function character(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 'g', name: 'Przewodnik', classId: 'warrior', specializationId: 'body', level: 1, exp: 0, skillPoints: 0,
    skillLevel: 0, skillMastery: 'basic', skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0,
    createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(),
    hp: 300, maxHp: 100, mp: 100, maxMp: 100, status: initialStatus('warrior'), statusPoints: 0,
    attack: 12, defense: 3, magicAttack: 2, magicDefense: 1, yang: 0, kills: 0, lastSimulatedAt: 0, totalOfflineSeconds: 0,
    battleLog: [], inventory: [], equipment: {}, expedition: null, autoCombat: true,
    storyQuests: emptyStoryQuestSave(), sideQuests: emptySideQuestSave(), campaign: emptyCampaignSave(),
    combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 },
    ...overrides
  };
}

describe('karta „Co dalej?”', () => {
  it('nowa postać widzi pierwszą misję sagi, prolog kampanii i zapowiedź Biologa', () => {
    const { objectives, nextUnlock, longTermGoal } = buildGuidance(character(), { mobsById, now: 0 });
    expect(objectives[0]).toMatchObject({ kind: 'story', title: 'Nowa misja sagi: List, którego nikt nie chciał wysłać', tab: 'questy' });
    expect(objectives.some(item => item.kind === 'campaign' && item.progress?.required === 10)).toBe(true);
    expect(objectives.find(item => item.kind === 'biologist')).toMatchObject({ levelRequired: 30, tab: 'biolog' });
    expect(nextUnlock?.level).toBe(5);
    expect(longTermGoal).toContain('poziom 30');
  });

  it('aktywna misja pokazuje cel, postęp, nagrodę i przycisk polowania', () => {
    const quest = STORY_QUESTS.find(row => row.id === 'chronicles-03')!;
    const c = character({ level: 2, storyQuests: { ...emptyStoryQuestSave(), activeQuestId: quest.id, progress: 3, completedIds: ['chronicles-01', 'chronicles-02'] } });
    const story = buildGuidance(c, { mobsById, now: 0 }).objectives.find(item => item.kind === 'story')!;
    expect(story).toMatchObject({ progress: { current: 3, required: 8 }, targetMobId: 103, targetMobName: 'Alfa Wilk', targetActive: false, targetIsBoss: false });
    expect(story.reward).toContain('EXP');
  });

  it('misja zbierania podpowiada, skąd zdobyć przedmiot', () => {
    const c = character({ level: 30, storyQuests: { ...emptyStoryQuestSave(), activeQuestId: 'chronicles-21', progress: 0, completedIds: STORY_QUESTS.slice(0, 20).map(row => row.id) } });
    const story = buildGuidance(c, { mobsById, now: 0 }).objectives.find(item => item.kind === 'story')!;
    expect(story.hint).toContain('Futro Wilka+ wypada z: Lykos');
  });

  it('cel-boss (Wódz Orków) jest oznaczony i kierowany do pojedynków z bossem zamiast zwykłego polowania', () => {
    expect(isBossRankMob(mobsById.get(691))).toBe(true);
    const c = character({ level: 50, storyQuests: { ...emptyStoryQuestSave(), activeQuestId: 'chronicles-29', progress: 4, completedIds: STORY_QUESTS.slice(0, 28).map(row => row.id) } });
    const story = buildGuidance(c, { mobsById, now: 0 }).objectives.find(item => item.kind === 'story')!;
    expect(story).toMatchObject({ targetMobId: 691, targetIsBoss: true });
    expect(story.warning).toBeUndefined();
  });

  it('ostrzega, gdy cel misji jest za silny dla postaci bez ekwipunku', () => {
    const c = character({ level: 30, storyQuests: { ...emptyStoryQuestSave(), activeQuestId: 'chronicles-21', progress: 0, completedIds: STORY_QUESTS.slice(0, 20).map(row => row.id) } });
    const story = buildGuidance(c, { mobsById, now: 0 }).objectives.find(item => item.kind === 'story')!;
    expect(story.warning).toContain('prawdopodobnie nie pokona');
  });

  it('zablokowana saga pokazuje wymagany poziom, a decyzja fabularna ma pierwszeństwo', () => {
    const locked = buildGuidance(character({ level: 4, storyQuests: { ...emptyStoryQuestSave(), completedIds: STORY_QUESTS.slice(0, 5).map(row => row.id) } }), { mobsById, now: 0 });
    expect(locked.objectives[0]).toMatchObject({ kind: 'story', levelRequired: 5 });
    const decision = buildGuidance(character({ level: 18, storyQuests: { ...emptyStoryQuestSave(), pendingDecisionId: 'three-oaths', completedIds: STORY_QUESTS.slice(0, 15).map(row => row.id) } }), { mobsById, now: 0 });
    expect(decision.objectives[0]).toMatchObject({ kind: 'decision', tab: 'questy' });
  });

  it('Biolog po osiągnięciu poziomu wskazuje źródła przedmiotu i przedmiot końcowy', () => {
    const active = buildGuidance(character({ level: 30, biologist: emptyBiologistSave() }), { mobsById, now: 0 }).objectives.find(item => item.kind === 'biologist')!;
    expect(active.levelRequired).toBeUndefined();
    expect(active.hint).toContain('Ząb Orka wypada z: Ork');
    const awaiting = buildGuidance(character({ level: 30, biologist: { ...emptyBiologistSave(), taskId: 'biologist-research-1', acceptedCount: 10, awaitingCompletionItem: true } }), { mobsById, now: 0 }).objectives.find(item => item.kind === 'biologist')!;
    expect(awaiting.hint).toContain('Kamień Duszy Jinunggyi wypada z kamieni Metin');
  });

  it('nie zmienia zapisu postaci', () => {
    const c = character({ level: 12 });
    const snapshot = JSON.stringify(c);
    buildGuidance(c, { mobsById, now: 0 });
    expect(JSON.stringify(c)).toBe(snapshot);
  });
});

describe('odblokowania systemów', () => {
  it('progi odpowiadają istniejącemu kodowi', () => {
    expect(Object.fromEntries(SYSTEM_UNLOCKS.map(unlock => [unlock.id, unlock.level]))).toEqual({
      saga: 1, expeditions: 1, alchemy: 1, 'skill-points': 5, 'expeditions-hard': 20, biologist: 30, 'demon-tower': 40, 'expeditions-elite': 40,
      'cape-smiths': 90
    });
  });

  it('powiadomienie po awansie wymienia tylko nowo odblokowane systemy', () => {
    expect(unlocksBetween(29, 30).map(unlock => unlock.id)).toEqual(['biologist']);
    expect(unlocksBetween(38, 41).map(unlock => unlock.id).sort()).toEqual(['demon-tower', 'expeditions-elite']);
    expect(unlocksBetween(30, 30)).toEqual([]);
    expect(unlocksBetween(41, 39)).toEqual([]);
    expect(nextSystemUnlock(40)?.id).toBe('cape-smiths');
    expect(unlocksBetween(89, 90).map(unlock => unlock.id)).toEqual(['cape-smiths']);
    expect(nextSystemUnlock(90)).toBeNull();
  });
});
