import { describe, expect, it } from 'vitest';
import type { CharacterSave } from '../database/db';
import { ACHIEVEMENTS, claimAchievementReward, evaluateAchievements } from './achievements';

describe('kamienie milowe bossów', () => {
  it('mają unikalne ID i pomijają uciekającego Pirata Tanakę', () => {
    expect(new Set(ACHIEVEMENTS.map(row => row.id)).size).toBe(ACHIEVEMENTS.length);
    expect(ACHIEVEMENTS.some(row => row.rule.kind === 'bossVictory' && row.rule.bossId === '5001')).toBe(false);
  });

  it('odblokowują się ze starego zapisu i pozwalają odebrać nagrodę tylko raz', () => {
    const save = evaluateAchievements({ kills: 0, level: 1, bossVictories: { '691': 10 } } as unknown as CharacterSave).save;
    expect(save.unlockedIds).toContain('orc-chief-hunter');
    expect(save.unlockedIds).toContain('orc-chief-legend');
    const claimed = claimAchievementReward(save, 'orc-chief-hunter', 'warrior')!;
    expect(claimed.achievement.rewardYang).toBe(15000);
    expect(claimAchievementReward(claimed.save, 'orc-chief-hunter', 'warrior')).toBeNull();
  });
});
