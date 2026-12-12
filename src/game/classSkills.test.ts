import { describe, expect, it } from 'vitest';
import { SKILLS_BY_SPECIALIZATION, skillDamageRatio, skillForSpecialization, skillProgressFor, skillsForSpecialization } from './classSkills';
import type { CharacterSave } from '../database/db';

describe('pełny zestaw umiejętności specjalizacji', () => {
  it('udostępnia dokładnie sześć umiejętności dla każdej z ośmiu specjalizacji', () => {
    expect(Object.keys(SKILLS_BY_SPECIALIZATION)).toHaveLength(8);
    for (const [specializationId, skills] of Object.entries(SKILLS_BY_SPECIALIZATION)) {
      expect(skills, specializationId).toHaveLength(6);
      expect(new Set(skills.map(skill => skill.id)).size, specializationId).toBe(6);
    }
  });

  it('każda umiejętność ma rolę, koszt PE i odnośnik do polskiej Wiki', () => {
    for (const skills of Object.values(SKILLS_BY_SPECIALIZATION)) {
      for (const skill of skills) {
        expect(['attack', 'heal', 'passive']).toContain(skill.role);
        expect(skill.manaCostWiki).toBeGreaterThanOrEqual(0);
        expect(skill.sourceUrl).toMatch(/^https:\/\/pl-wiki\.metin2\.gameforge\.com\/index\.php\//);
      }
    }
  });

  it('zwraca pustą listę dla nieznanej specjalizacji', () => {
    expect(skillsForSpecialization('unknown')).toEqual([]);
  });

  it('skaluje autorski bonus obrażeń i ogranicza poziom do 82', () => {
    const skill = skillsForSpecialization('body')[0];
    expect(skillDamageRatio(skill, 0)).toBe(0);
    expect(skillDamageRatio(skill, 1)).toBe(skill.bonusDamageRatio);
    expect(skillDamageRatio(skill, 2)).toBeCloseTo(skill.bonusDamageRatio + 0.05);
    expect(skillDamageRatio(skill, 999)).toBeCloseTo(skill.bonusDamageRatio + 81 * 0.05);
  });

  it('zachowuje starszy zapis głównej umiejętności po migracji progresji', () => {
    const character = {
      specializationId: 'body',
      skillLevel: 17,
      skillMastery: 'master',
      skillBookSuccesses: 3,
      skillStoneSuccesses: 0,
      skillNextBookAt: 123456,
      skillProgress: {}
    } as unknown as CharacterSave;
    const legacy = skillProgressFor(character, skillForSpecialization('body')!);
    expect(legacy).toEqual({
      basicPoints: 17,
      mastery: 'master',
      bookSuccesses: 3,
      stoneSuccesses: 0,
      nextAttemptAt: 123456
    });
  });

  it('traktuje pozostałe umiejętności jako niezależne i początkowo nieodblokowane', () => {
    const character = { specializationId: 'body', skillProgress: {} } as unknown as CharacterSave;
    const otherSkill = skillsForSpecialization('body')[1];
    expect(skillProgressFor(character, otherSkill)).toEqual({
      basicPoints: 0,
      mastery: 'basic',
      bookSuccesses: 0,
      stoneSuccesses: 0,
      nextAttemptAt: 0
    });
  });
});
