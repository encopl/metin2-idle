// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { acceptStoryQuest, chooseStoryDecision, currentStoryQuest, emptyStoryQuestSave, endingForDecision, recordStoryQuestKill, STORY_QUESTS } from './storyQuests';

describe('long-form story quest chain', () => {
  it('ships three sagas: fourteen chapters with sixty authored quests', () => {
    expect(STORY_QUESTS).toHaveLength(60);
    expect(new Set(STORY_QUESTS.map(quest => quest.id)).size).toBe(60);
    expect(new Set(STORY_QUESTS.map(quest => quest.chapter))).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]));
    expect(STORY_QUESTS.every(quest => quest.introduction.length > 80 && quest.conclusion.length > 30)).toBe(true);
  });

  it('unlocks quests in sequence and respects level gates', () => {
    const save = emptyStoryQuestSave();
    expect(currentStoryQuest(save, 1)?.id).toBe('chronicles-01');
    expect(acceptStoryQuest(save, 'chronicles-02', 1)).toBeNull();
    expect(currentStoryQuest({ ...save, completedIds: STORY_QUESTS.slice(0, 5).map(q => q.id) }, 4)).toBeNull();
    expect(currentStoryQuest({ ...save, completedIds: STORY_QUESTS.slice(0, 5).map(q => q.id) }, 5)?.id).toBe('chronicles-06');
  });


  it('assigns real named hunt targets to the majority of combat chapters', () => {
    const targeted = STORY_QUESTS.filter(quest => quest.targetMobId !== undefined);
    expect(targeted.length).toBeGreaterThanOrEqual(15);
    expect(targeted.every(quest => !!quest.targetMobName && quest.objectiveText.length > 20)).toBe(true);
    const alphaWolf = STORY_QUESTS.find(quest => quest.id === 'chronicles-03');
    expect(alphaWolf?.targetMobId).toBe(103);
    expect(alphaWolf?.targetMobName).toBe('Alfa Wilk');
  });

  it('counts kills only for the exact story target when a mission names a monster', () => {
    const accepted = acceptStoryQuest({ ...emptyStoryQuestSave(), completedIds: ['chronicles-01', 'chronicles-02'] }, 'chronicles-03', 2)!;
    expect(recordStoryQuestKill(accepted, 2, 109).save.progress).toBe(0);
    expect(recordStoryQuestKill(accepted, 2, 103).save.progress).toBe(1);
  });

  it('accepts only the next quest and prevents a second active quest', () => {
    const accepted = acceptStoryQuest(emptyStoryQuestSave(), 'chronicles-01', 1);
    expect(accepted?.activeQuestId).toBe('chronicles-01');
    expect(acceptStoryQuest(accepted, 'chronicles-02', 1)).toBeNull();
    expect(acceptStoryQuest(accepted, 'chronicles-01', 1)).toBeNull();
  });

  it('tracks kills and completes exactly once with the full chain state persisted', () => {
    let save = acceptStoryQuest(emptyStoryQuestSave(), 'chronicles-01', 1)!;
    for (let i = 0; i < 4; i++) {
      const result = recordStoryQuestKill(save, 1);
      save = result.save;
      expect(result.completed).toBeNull();
    }
    const last = recordStoryQuestKill(save, 1);
    expect(last.completed?.id).toBe('chronicles-01');
    expect(last.save.completedIds).toEqual(['chronicles-01']);
    expect(last.save.activeQuestId).toBeNull();
    expect(last.save.pendingDecisionId).toBeNull();
    expect(recordStoryQuestKill(last.save, 1).completed).toBeNull();
  });


  it('requires source-backed target drops for collection quests and consumes the quest item', () => {
    const completedBefore = STORY_QUESTS.slice(0, 20).map(quest => quest.id);
    const accepted = acceptStoryQuest({ activeQuestId: null, progress: 0, completedIds: completedBefore }, 'chronicles-21', 30);
    expect(accepted?.activeQuestId).toBe('chronicles-21');
    const item = { id: 'quest-item', name: 'Futro Wilka+', quantity: 1, source: 'server-proto' as const, vnum: 30070 };
    const wrongTarget = recordStoryQuestKill(accepted, 30, 193, [item], [item]);
    expect(wrongTarget.completed).toBeNull();
    expect(wrongTarget.save.progress).toBe(0);
    const correctTarget = recordStoryQuestKill(accepted, 30, 191, [item], [item]);
    expect(correctTarget.completed?.id).toBe('chronicles-21');
    expect(correctTarget.inventory).toEqual([]);
  });

  it('does not progress collection quests from unrelated drops', () => {
    const completedBefore = STORY_QUESTS.slice(0, 20).map(quest => quest.id);
    const accepted = acceptStoryQuest({ activeQuestId: null, progress: 0, completedIds: completedBefore }, 'chronicles-21', 30)!;
    const unrelated = { id: 'other', name: 'Kwiat', quantity: 1, source: 'server-proto' as const, vnum: 50721 };
    const result = recordStoryQuestKill(accepted, 30, 191, [unrelated], [unrelated]);
    expect(result.save.progress).toBe(0);
    expect(result.completed).toBeNull();
    expect(result.inventory).toEqual([unrelated]);
  });


  it('pauses the main saga at its first major decision and records one of three lasting paths', () => {
    const completedBefore = STORY_QUESTS.slice(0, 14).map(quest => quest.id);
    let save = acceptStoryQuest({ activeQuestId: null, progress: 0, completedIds: completedBefore }, 'chronicles-15', 18)!;
    for (let i = 0; i < STORY_QUESTS[14].requiredKills; i++) {
      save = recordStoryQuestKill(save, 18, 301).save;
    }
    expect(save.completedIds).toContain('chronicles-15');
    expect(save.pendingDecisionId).toBe('three-oaths');
    expect(currentStoryQuest(save, 18)).toBeNull();
    expect(acceptStoryQuest(save, 'chronicles-16', 20)).toBeNull();
    expect(chooseStoryDecision(save, 'three-oaths', 'not-a-choice')).toBeNull();
    const chosen = chooseStoryDecision(save, 'three-oaths', 'unite');
    expect(chosen?.pendingDecisionId).toBeNull();
    expect(chosen?.decisions?.['three-oaths']).toBe('unite');
    expect(currentStoryQuest(chosen, 20)?.id).toBe('chronicles-16');
  });

  it('shows a different epilogue for each moral decision', () => {
    expect(endingForDecision('reveal')).not.toBe(endingForDecision('protect'));
    expect(endingForDecision('protect')).not.toBe(endingForDecision('unite'));
    expect(endingForDecision('unite')).toContain('niezależny zakon');
  });

  it('rejects malformed or unknown active quest state without awarding rewards', () => {
    expect(recordStoryQuestKill({ activeQuestId: 'missing', progress: 0, completedIds: [] }, 1).completed).toBeNull();
    expect(recordStoryQuestKill({ activeQuestId: 'chronicles-01', progress: -1, completedIds: [] }, 1).completed).toBeNull();
  });
});

describe('Saga II „Smocze Ognie” (poz. 59–116)', () => {
  const raw = JSON.parse(readFileSync('public/data/proto_mobs.json', 'utf8'));
  const mobs = new Map<number, { name: string | null; level: number | null; rank: string }>((raw.records ?? raw).map((m: { id: number }) => [m.id, m]));
  const saga = STORY_QUESTS.filter(quest => quest.chapter >= 7 && quest.chapter <= 11);

  it('ma 22 misje w kolejności poziomów, od 59 do 116', () => {
    expect(saga).toHaveLength(22);
    expect(saga[0].levelRequired).toBe(59);
    expect(saga[saga.length - 1].levelRequired).toBe(116);
    for (let i = 1; i < saga.length; i++) expect(saga[i].levelRequired).toBeGreaterThan(saga[i - 1].levelRequired);
  });

  it('każdy cel istnieje w mob_proto pod tą nazwą i jest 2–15 poziomów poniżej progu misji', () => {
    for (const quest of saga) {
      const mob = mobs.get(quest.targetMobId!);
      expect(mob?.name, quest.id).toBe(quest.targetMobName);
      const gap = quest.levelRequired - (mob!.level ?? 0);
      expect(gap, quest.id).toBeGreaterThanOrEqual(2);
      expect(gap, quest.id).toBeLessThanOrEqual(15);
    }
  });

  it('pojedynki z bossami (Gnoll Lord, Martyaxwar) wymagają 5 zwycięstw jak misja 29', () => {
    const duels = saga.filter(quest => ['BOSS', 'KING'].includes(mobs.get(quest.targetMobId!)!.rank));
    expect(duels.map(quest => quest.targetMobName)).toEqual(['Gnoll Lord', 'Martyaxwar']);
    expect(duels.every(quest => quest.requiredKills === 5)).toBe(true);
  });
});
