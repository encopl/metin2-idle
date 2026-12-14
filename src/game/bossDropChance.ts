export type BossDropChanceGroup = {
  type: 'drop' | 'limit' | 'kill';
  killDrop: number | null;
  levelLimit?: number;
  entries: readonly { chanceRaw: number }[];
};

export type BossDropChanceEntry = { chanceRaw: number };

/**
 * Returns the neutral, unconditional chance for one source drop entry.
 * Type=drop uses chanceRaw / 400; Type=limit uses chanceRaw / 100;
 * Type=kill first triggers at 1 / killDrop and then selects by raw weight.
 */
export function bossDropChancePercent(group: BossDropChanceGroup, entry: BossDropChanceEntry): number {
  if (!Number.isFinite(entry.chanceRaw) || entry.chanceRaw <= 0) return 0;
  if (group.type === 'drop') return Math.min(100, entry.chanceRaw / 4);
  if (group.type === 'limit') {
    if (!Number.isSafeInteger(group.levelLimit) || (group.levelLimit ?? -1) < 0) return 0;
    return Math.min(100, entry.chanceRaw);
  }
  if (!Number.isSafeInteger(group.killDrop) || (group.killDrop ?? 0) <= 0) return 0;
  const totalWeight = group.entries.reduce((sum, candidate) =>
    sum + (Number.isFinite(candidate.chanceRaw) && candidate.chanceRaw > 0 ? candidate.chanceRaw : 0), 0);
  if (!Number.isFinite(totalWeight) || totalWeight <= 0) return 0;
  return Math.min(100, (100 / group.killDrop!) * (entry.chanceRaw / totalWeight));
}

export function formatBossDropChance(group: BossDropChanceGroup, entry: BossDropChanceEntry): string {
  return `${Number(bossDropChancePercent(group, entry).toFixed(2)).toLocaleString('pl-PL')}%`;
}
