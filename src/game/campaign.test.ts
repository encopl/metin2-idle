import { describe, expect, it } from 'vitest';
import { CAMPAIGN_CHAPTERS, currentCampaignChapter, emptyCampaignSave, recordCampaignKill } from './campaign';

describe('story campaign', () => {
  it('starts with the prologue and respects level gates between chapters', () => {
    expect(currentCampaignChapter(emptyCampaignSave(), 1)?.id).toBe('prologue');
    const save = { completedChapterIds: ['prologue'], activeChapterId: null, progress: 0 };
    expect(currentCampaignChapter(save, 4)).toBeNull();
    expect(currentCampaignChapter(save, 5)?.id).toBe('wildlands');
  });

  it('persists progress and grants a chapter completion exactly once', () => {
    let save = emptyCampaignSave();
    for (let i = 0; i < CAMPAIGN_CHAPTERS[0].requiredKills - 1; i++) {
      const result = recordCampaignKill(save, 1);
      save = result.save;
      expect(result.completed).toBeNull();
    }
    const final = recordCampaignKill(save, 1);
    expect(final.completed?.id).toBe('prologue');
    expect(final.save.completedChapterIds).toEqual(['prologue']);
    expect(final.save.progress).toBe(0);
    expect(recordCampaignKill(final.save, 1).completed).toBeNull();
  });

  it('does not progress malformed state or invalid levels', () => {
    expect(recordCampaignKill({ completedChapterIds: [], activeChapterId: null, progress: -1 }, 1).completed).toBeNull();
    expect(recordCampaignKill(emptyCampaignSave(), 0).save).toEqual(emptyCampaignSave());
  });

  it('unlocks only one eligible chapter at a time', () => {
    let save = emptyCampaignSave();
    for (let i = 0; i < 10; i++) save = recordCampaignKill(save, 60).save;
    expect(save.completedChapterIds).toContain('prologue');
    expect(currentCampaignChapter(save, 60)?.id).toBe('wildlands');
  });
});
