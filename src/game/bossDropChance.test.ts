import { describe, expect, it } from 'vitest';
import { bossDropChancePercent, formatBossDropChance } from './bossDropChance';

describe('neutral boss drop chance calculation', () => {
  it('converts Type=drop raw values using the source divisor of 400', () => {
    const group = { type: 'drop' as const, killDrop: null, entries: [{ chanceRaw: 0.2 }, { chanceRaw: 400 }] };
    expect(bossDropChancePercent(group, group.entries[0])).toBeCloseTo(0.05);
    expect(bossDropChancePercent(group, group.entries[1])).toBe(100);
  });

  it('converts Type=limit values to percentages and requires a valid level threshold', () => {
    const group = { type: 'limit' as const, killDrop: null, levelLimit: 90, entries: [{ chanceRaw: 0.2 }] };
    expect(bossDropChancePercent(group, group.entries[0])).toBe(0.2);
    expect(formatBossDropChance(group, group.entries[0])).toBe('0,2%');
    expect(bossDropChancePercent({ ...group, levelLimit: undefined }, group.entries[0])).toBe(0);
  });

  it('includes the trigger probability and weighted selection for Type=kill', () => {
    const group = { type: 'kill' as const, killDrop: 4, entries: [{ chanceRaw: 1 }, { chanceRaw: 3 }] };
    expect(bossDropChancePercent(group, group.entries[0])).toBeCloseTo(6.25);
    expect(bossDropChancePercent(group, group.entries[1])).toBeCloseTo(18.75);
    expect(bossDropChancePercent({ ...group, killDrop: 1 }, group.entries[1])).toBeCloseTo(75);
  });

  it('returns zero for invalid raw weights, triggers and empty weighted groups', () => {
    const kill = { type: 'kill' as const, killDrop: 0, entries: [{ chanceRaw: 1 }] };
    expect(bossDropChancePercent(kill, kill.entries[0])).toBe(0);
    expect(bossDropChancePercent({ ...kill, killDrop: 1, entries: [] }, kill.entries[0])).toBe(0);
    expect(bossDropChancePercent({ type: 'drop', killDrop: null, entries: [] }, { chanceRaw: Number.NaN })).toBe(0);
    expect(bossDropChancePercent({ type: 'drop', killDrop: null, entries: [] }, { chanceRaw: -1 })).toBe(0);
  });
});
