// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bossYangReward, ENDGAME_BOSS_YANG_MULTIPLIER, isEndgameRewardBoss } from './bossRewards';
import { BOSS_CALIBRATION_REFINE, BOSS_POWER } from './bossPower';

const bosses: { id: string; name: string; level: number | null; yang: number | null }[] = JSON.parse(readFileSync('public/data/bosses.json', 'utf8'));
const byId = (id: string) => bosses.find(b => b.id === id)!;

describe('D-B4: nagrody Yang bossów endgame 103–110', () => {
  it('mnożnik ×20 tylko dla bossów 103–110; Beran i niżsi bossowie bez zmian', () => {
    expect(ENDGAME_BOSS_YANG_MULTIPLIER).toBe(20);
    for (const id of ['3191', '3491', '6091', '6191', '3291', '3090']) {
      const boss = byId(id);
      expect(isEndgameRewardBoss(boss), boss.name).toBe(true);
      expect(bossYangReward(boss), boss.name).toBe(boss.yang! * 20);
    }
    expect(bossYangReward(byId('2493'))).toBe(29_250_000);
    expect(bossYangReward(byId('691'))).toBe(byId('691').yang);
    expect(isEndgameRewardBoss({ level: 102 })).toBe(false);
    expect(isEndgameRewardBoss({ level: 111 })).toBe(false);
  });

  it('brak lub błędny Yang w danych daje 0', () => {
    expect(bossYangReward({ level: 105, yang: null })).toBe(0);
    expect(bossYangReward({ level: 105, yang: -5 })).toBe(0);
  });
});

describe('D-B1/D-B2/D-B5: kalibracja mocy bossów', () => {
  it('Razador jest kalibrowany na +9 i jest silniejszy niż przed decyzją (×0,99)', () => {
    expect(BOSS_CALIBRATION_REFINE['6091']).toBe(9);
    expect(BOSS_POWER['6091']).toBeGreaterThan(4);
  });
  it('Beran-Setaou bez zmian (kalibracja na pełny endgame); wszyscy bossowie mają dodatni mnożnik', () => {
    expect(BOSS_POWER['2493']).toBe(9.57);
    expect(Object.values(BOSS_POWER).every(value => value > 0)).toBe(true);
    expect(Object.keys(BOSS_POWER)).toHaveLength(83);
  });
});
