import { describe, expect, it } from 'vitest';
import { SKILLS_BY_SPECIALIZATION, skillAttributeDamageMultiplier, skillDamageRatio, skillForSpecialization, skillProgressFor, skillsForSpecialization } from './classSkills';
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

  it('skaluje obrażenia skilli główną statystyką każdej klasy', () => {
    const cases = [
      { classId: 'warrior', status: { vit: 4, int: 3, str: 16, dex: 3 }, expected: 1.15 },
      { classId: 'ninja', status: { vit: 3, int: 3, str: 4, dex: 16 }, expected: 1.15 },
      { classId: 'shaman', status: { vit: 4, int: 16, str: 3, dex: 3 }, expected: 1.15 },
      { classId: 'sura', status: { vit: 3, int: 15, str: 5, dex: 3 }, expected: 1.15 }
    ];
    for (const entry of cases) {
      const character = { ...entry, equipment: {} } as unknown as CharacterSave;
      expect(skillAttributeDamageMultiplier(character)).toBeCloseTo(entry.expected);
    }
  });

  it('uwzględnia bonus głównej statystyki z wyposażenia', () => {
    const character = {
      classId: 'warrior',
      status: { vit: 4, int: 3, str: 6, dex: 3 },
      equipment: { weapon: { applies: [{ type: 'APPLY_STR', value: 10 }] } }
    } as unknown as CharacterSave;
    expect(skillAttributeDamageMultiplier(character)).toBeCloseTo(1.15);
  });

  it('uwzględnia aktywne bonusy Smoczej Alchemii w głównej statystyce skilla', () => {
    const character = {
      classId: 'warrior',
      status: { vit: 4, int: 3, str: 6, dex: 3 },
      inventory: [{ id: 'ruby', name: 'Surowy Smoczy Rubin', quantity: 1, source: 'server-proto', vnum: 120000 }],
      alchemy: { dailyResetAt: Date.now() + 60_000, dailyFragmentsExchanged: 0, activeUntil: Date.now() + 60_000, equippedStoneIds: { ruby: 'ruby' } },
      equipment: {}
    } as unknown as CharacterSave;
    expect(skillAttributeDamageMultiplier(character)).toBeCloseTo(1.15);
  });

  it('nie daje dodatkowej premii, gdy klasa nie ma mapowania', () => {
    const character = { classId: 'unknown', status: {}, equipment: {} } as unknown as CharacterSave;
    expect(skillAttributeDamageMultiplier(character)).toBe(1);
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
