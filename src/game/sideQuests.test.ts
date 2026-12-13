import { describe, expect, it } from 'vitest';
import { acceptSideQuest, currentSideQuest, emptySideQuestSave, recordSideQuestKill, SIDE_QUESTS } from './sideQuests';

describe('narracyjne łańcuchy zadań pobocznych', () => {
  it('zawiera dwanaście autorskich misji w czterech niezależnych wątkach', () => {
    expect(SIDE_QUESTS).toHaveLength(15);
    expect(new Set(SIDE_QUESTS.map(row => row.id)).size).toBe(12);
    expect(new Set(SIDE_QUESTS.map(row => row.chain))).toEqual(new Set(['frontier','mine','shrine','deep-roads','three-oaths']));
    expect(SIDE_QUESTS.every(row => row.introduction.length > 100 && row.conclusion.length > 60)).toBe(true);
  });

  it('odblokowuje pierwszy wątek i respektuje poziom oraz zależności', () => {
    const save = emptySideQuestSave();
    expect(currentSideQuest(save, 3)).toBeNull();
    expect(currentSideQuest(save, 4)?.id).toBe('side-01');
    expect(acceptSideQuest(save, 'side-02', 20)).toBeNull();
    const done = { ...save, completedIds: ['side-01'] };
    expect(currentSideQuest(done, 9)?.id).toBe('side-04');
    expect(currentSideQuest(done, 10)?.id).toBe('side-02');
  });


  it('unlocks only the secret epilogue matching the chosen main-saga path', () => {
    const completed = SIDE_QUESTS.filter(row => !row.id.startsWith('side-secret-')).map(row => row.id);
    const save = { activeQuestId: null, progress: 0, completedIds: completed };
    expect(currentSideQuest(save, 24, {})).toBeNull();
    expect(currentSideQuest(save, 24, { 'three-oaths': 'reveal' })?.id).toBe('side-secret-reveal');
    expect(currentSideQuest(save, 24, { 'three-oaths': 'protect' })?.id).toBe('side-secret-protect');
    expect(currentSideQuest(save, 24, { 'three-oaths': 'unite' })?.id).toBe('side-secret-unite');
    expect(acceptSideQuest(save, 'side-secret-protect', 24, { 'three-oaths': 'reveal' })).toBeNull();
  });

  it('pozwala prowadzić tylko jedno zadanie poboczne naraz', () => {
    const accepted = acceptSideQuest(emptySideQuestSave(), 'side-01', 4)!;
    expect(accepted.activeQuestId).toBe('side-01');
    expect(acceptSideQuest(accepted, 'side-04', 10)).toBeNull();
  });

  it('zalicza wyłącznie wskazany potwór i wypłaca kompletne zakończenie', () => {
    const accepted = acceptSideQuest(emptySideQuestSave(), 'side-01', 4)!;
    const wrong = recordSideQuestKill(accepted, 109);
    expect(wrong.save.progress).toBe(0);
    const first = recordSideQuestKill(accepted, 103);
    expect(first.save.progress).toBe(1);
    let save = first.save;
    for (let i = 1; i < 8; i++) save = recordSideQuestKill(save, 103).save;
    expect(save.completedIds).toContain('side-01');
    expect(save.activeQuestId).toBeNull();
    expect(recordSideQuestKill(save, 103).completed).toBeNull();
  });
});
