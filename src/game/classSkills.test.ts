import { describe, expect, it } from 'vitest';
import { SKILLS_BY_SPECIALIZATION, skillsForSpecialization } from './classSkills';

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
});
