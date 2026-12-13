import { describe, expect, it } from 'vitest';
import { acceptStoryQuest, currentStoryQuest, emptyStoryQuestSave, recordStoryQuestKill, STORY_QUESTS } from './storyQuests';

describe('long-form story quest chain', () => {
  it('ships a substantial six-chapter story with thirty authored quests', () => {
    expect(STORY_QUESTS).toHaveLength(30);
    expect(new Set(STORY_QUESTS.map(quest => quest.id)).size).toBe(30);
    expect(new Set(STORY_QUESTS.map(quest => quest.chapter))).toEqual(new Set([1, 2, 3, 4, 5, 6]));
    expect(STORY_QUESTS.every(quest => quest.introduction.length > 80 && quest.conclusion.length > 30)).toBe(true);
  });

  it('unlocks quests in sequence and respects level gates', () => {
    const save = emptyStoryQuestSave();
    expect(currentStoryQuest(save, 1)?.id).toBe('chronicles-01');
    expect(acceptStoryQuest(save, 'chronicles-02', 1)).toBeNull();
    expect(currentStoryQuest({ ...save, completedIds: STORY_QUESTS.slice(0, 5).map(q => q.id) }, 4)).toBeNull();
    expect(currentStoryQuest({ ...save, completedIds: STORY_QUESTS.slice(0, 5).map(q => q.id) }, 5)?.id).toBe('chronicles-06');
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
    expect(recordStoryQuestKill(last.save, 1).completed).toBeNull();
  });

  it('rejects malformed or unknown active quest state without awarding rewards', () => {
    expect(recordStoryQuestKill({ activeQuestId: 'missing', progress: 0, completedIds: [] }, 1).completed).toBeNull();
    expect(recordStoryQuestKill({ activeQuestId: 'chronicles-01', progress: -1, completedIds: [] }, 1).completed).toBeNull();
  });
});
