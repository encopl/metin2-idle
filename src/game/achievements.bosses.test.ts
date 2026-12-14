import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { CharacterSave } from '../database/db';
import { ACHIEVEMENTS, claimAchievementReward, evaluateAchievements } from './achievements';

const bosses: { id: string | number; aiFlag?: string }[] = JSON.parse(readFileSync('public/data/bosses.json', 'utf8'));
const mobs: { id: number; type: string }[] = JSON.parse(readFileSync('public/data/proto_mobs.json', 'utf8')).records;

describe('kamienie milowe bossów', () => {
  const rules = ACHIEVEMENTS.flatMap(row => row.rule.kind === 'bossVictory' ? [{ row, rule: row.rule }] : []);

  it('mają unikalne ID i wskazują istniejące walki (bez Pirata Tanaki)', () => {
    expect(new Set(ACHIEVEMENTS.map(row => row.id)).size).toBe(ACHIEVEMENTS.length);
    for (const { rule } of rules) {
      expect(mobs.some(mob => mob.id === Number(rule.bossId) && mob.type === 'MONSTER'), rule.bossId).toBe(true);
      expect(rule.bossId === '5001').toBe(false);
    }
    const listed = new Set(bosses.map(boss => String(boss.id)));
    for (const { rule } of rules) expect(listed.has(rule.bossId), rule.bossId).toBe(true);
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
