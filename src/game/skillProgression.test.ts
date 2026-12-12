import { describe, expect, it } from 'vitest';
import {
  BASIC_SKILL_POINT_CAP,
  SKILL_BOOK_SUCCESS_CHANCE,
  SPIRIT_STONE_SUCCESS_CHANCE,
  masteryFromBookSuccesses,
  masteryFromSpiritStoneSuccesses,
  skillItemCooldownMs
} from './skillProgression';

describe('progresja umiejętności', () => {
  it('ustawia limit poziomu podstawowego na 17 punktów', () => {
    expect(BASIC_SKILL_POINT_CAP).toBe(17);
  });

  it('mapuje liczbę udanych ksiąg na poziomy M1–M10 i G1', () => {
    expect(masteryFromBookSuccesses(0).label).toBe('M1');
    expect(masteryFromBookSuccesses(1).label).toBe('M2');
    expect(masteryFromBookSuccesses(3).label).toBe('M3');
    expect(masteryFromBookSuccesses(45).label).toBe('M10');
    expect(masteryFromBookSuccesses(54).label).toBe('M10');
    expect(masteryFromBookSuccesses(55)).toMatchObject({ tier: 'grand-master', label: 'G1' });
  });

  it('mapuje 10 udanych Kamieni Duchowych na poziom P', () => {
    expect(masteryFromSpiritStoneSuccesses(0).label).toBe('G1');
    expect(masteryFromSpiritStoneSuccesses(1).label).toBe('G2');
    expect(masteryFromSpiritStoneSuccesses(9).label).toBe('G10');
    expect(masteryFromSpiritStoneSuccesses(10)).toMatchObject({ tier: 'perfect', label: 'P' });
  });

  it('ustawia 60% szans powodzenia dla ksiąg i kamieni', () => {
    expect(SKILL_BOOK_SUCCESS_CHANCE).toBe(0.6);
    expect(SPIRIT_STONE_SUCCESS_CHANCE).toBe(0.6);
  });

  it('ustawia cooldown 24h po sukcesie i 6h po porażce', () => {
    const hour = 60 * 60 * 1000;
    expect(skillItemCooldownMs(true)).toBe(24 * hour);
    expect(skillItemCooldownMs(false)).toBe(6 * hour);
  });
});
