export const SKILL_BOOK_VNUM = 50300;
export const SKILL_BOOK_SUCCESS_CHANCE = 0.4;
export const SKILL_BOOK_SUCCESS_COOLDOWN_MIN_HOURS = 24;
export const SKILL_BOOK_SUCCESS_COOLDOWN_MAX_HOURS = 30;
export const SKILL_BOOK_FAILURE_COOLDOWN_MIN_HOURS = 18;
export const SKILL_BOOK_FAILURE_COOLDOWN_MAX_HOURS = 24;
export const SKILL_BOOKS_TO_GRAND_MASTER = 55;

export function masteryFromBookSuccesses(successes: number): { tier: 'master' | 'grand-master'; label: string; nextLevel: string; } {
  const count = Math.max(0, Math.min(SKILL_BOOKS_TO_GRAND_MASTER, Math.floor(successes)));
  if (count >= SKILL_BOOKS_TO_GRAND_MASTER) return { tier: 'grand-master', label: 'G1', nextLevel: 'G1' };
  const thresholds = [0, 1, 3, 6, 10, 15, 21, 28, 36, 45];
  const index = thresholds.reduce((found, threshold, i) => count >= threshold ? i : found, 0);
  return { tier: 'master', label: index === 0 ? 'M1' : `M${index + 1}`, nextLevel: index === 9 ? 'G1' : `M${index + 2}` };
}

export function bookCooldownMs(success: boolean, random: () => number = Math.random): number {
  const min = success ? SKILL_BOOK_SUCCESS_COOLDOWN_MIN_HOURS : SKILL_BOOK_FAILURE_COOLDOWN_MIN_HOURS;
  const max = success ? SKILL_BOOK_SUCCESS_COOLDOWN_MAX_HOURS : SKILL_BOOK_FAILURE_COOLDOWN_MAX_HOURS;
  return (min + Math.floor(Math.max(0, Math.min(0.999999, random())) * (max - min + 1))) * 60 * 60 * 1000;
}
