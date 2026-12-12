import { describe, expect, it } from 'vitest';
import { bookCooldownMs, masteryFromBookSuccesses } from './skillProgression';

describe('progresja ksiąg umiejętności', () => {
  it('mapuje liczbę udanych ksiąg na poziomy M1–M10 i G1', () => {
    expect(masteryFromBookSuccesses(0).label).toBe('M1');
    expect(masteryFromBookSuccesses(1).label).toBe('M2');
    expect(masteryFromBookSuccesses(3).label).toBe('M3');
    expect(masteryFromBookSuccesses(45).label).toBe('M10');
    expect(masteryFromBookSuccesses(54).label).toBe('M10');
    expect(masteryFromBookSuccesses(55)).toMatchObject({ tier: 'grand-master', label: 'G1' });
  });

  it('stosuje odrębne przedziały przerwy po sukcesie i porażce', () => {
    const hour = 60 * 60 * 1000;
    expect(bookCooldownMs(true, () => 0)).toBe(24 * hour);
    expect(bookCooldownMs(true, () => 0.999999)).toBe(30 * hour);
    expect(bookCooldownMs(false, () => 0)).toBe(18 * hour);
    expect(bookCooldownMs(false, () => 0.999999)).toBe(24 * hour);
  });
});
