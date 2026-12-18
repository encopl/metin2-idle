import { describe, expect, it } from 'vitest';
import { expNeededFor } from '../engine/idle';
import { STORY_QUESTS } from './storyQuests';
import { SIDE_QUESTS } from './sideQuests';
import { CAMPAIGN_CHAPTERS } from './campaign';

// Autorski balans Idle (decyzja właściciela 18.12.2026): nagroda EXP za misję ma być realną pomocą,
// ale nie może dawać wielu poziomów naraz. Poniżej 50. poziomu: 25–50% kosztu poziomu wymaganego, od 50.: 50–75%.
const catalogs = [
  ['saga', STORY_QUESTS],
  ['poboczne', SIDE_QUESTS],
  ['kampania', CAMPAIGN_CHAPTERS]
] as const;

describe('nagrody EXP za misje względem krzywej EXP', () => {
  for (const [name, rows] of catalogs) {
    it(`${name}: nagroda mieści się w widełkach kosztu poziomu i nie daje kilku poziomów`, () => {
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        const ratio = row.rewardExp / expNeededFor(row.levelRequired);
        const [min, max] = row.levelRequired < 50 ? [0.25, 0.5] : [0.5, 0.75];
        expect(ratio, `${row.id} (poz. ${row.levelRequired})`).toBeGreaterThanOrEqual(min - 0.01);
        expect(ratio, `${row.id} (poz. ${row.levelRequired})`).toBeLessThanOrEqual(max + 0.01);
      }
    });
  }
});
