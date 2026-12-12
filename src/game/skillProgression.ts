export const SKILL_BOOK_VNUM = 50300;
export const SPIRIT_STONE_VNUM = 50513;
export const SKILL_BOOK_SUCCESS_CHANCE = 0.6;
export const SPIRIT_STONE_SUCCESS_CHANCE = 0.6;
export const SKILL_ITEM_SUCCESS_COOLDOWN_HOURS = 24;
export const SKILL_ITEM_FAILURE_COOLDOWN_HOURS = 6;
export const SKILL_BOOKS_TO_GRAND_MASTER = 55;
export const SPIRIT_STONES_TO_PERFECT = 10;
export const BASIC_SKILL_POINT_CAP = 17;

export function masteryFromBookSuccesses(successes: number): { tier: 'master' | 'grand-master'; label: string; nextLevel: string; } {
  const count = Math.max(0, Math.min(SKILL_BOOKS_TO_GRAND_MASTER, Math.floor(successes)));
  if (count >= SKILL_BOOKS_TO_GRAND_MASTER) return { tier: 'grand-master', label: 'G1', nextLevel: 'G1' };
  const thresholds = [0, 1, 3, 6, 10, 15, 21, 28, 36, 45];
  const index = thresholds.reduce((found, threshold, i) => count >= threshold ? i : found, 0);
  return { tier: 'master', label: index === 0 ? 'M1' : `M${index + 1}`, nextLevel: index === 9 ? 'G1' : `M${index + 2}` };
}

export function masteryFromSpiritStoneSuccesses(successes: number): { tier: 'grand-master' | 'perfect'; label: string; } {
  const count = Math.max(0, Math.min(SPIRIT_STONES_TO_PERFECT, Math.floor(successes)));
  return count >= SPIRIT_STONES_TO_PERFECT
    ? { tier: 'perfect', label: 'P' }
    : { tier: 'grand-master', label: `G${count + 1}` };
}

export function skillItemCooldownMs(success: boolean): number {
  return (success ? SKILL_ITEM_SUCCESS_COOLDOWN_HOURS : SKILL_ITEM_FAILURE_COOLDOWN_HOURS) * 60 * 60 * 1000;
}
