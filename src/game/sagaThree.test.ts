// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { acceptStoryQuest, currentStoryQuest, emptyStoryQuestSave, recordStoryQuestKill, repairStoryQuestSave, STORY_CHAPTERS, STORY_EPILOGUE, STORY_QUESTS, STORY_SAGAS } from './storyQuests';
import { expNeededFor } from '../engine/idle';
import type { StoryQuestSave } from '../database/db';

// Saga III „Smocze Przebudzenie” (Stage 9, 19.12.2026). Cele: mob_proto + bosses.json; spawny: polska Wiki.
const protoRaw = JSON.parse(readFileSync('public/data/proto_mobs.json', 'utf8'));
const mobs = new Map<number, { name: string | null; level: number | null; rank: string; type: string }>((protoRaw.records ?? protoRaw).map((m: { id: number }) => [m.id, m]));
const bossRows: { id: string; name: string; level: number | null; hp: number | null }[] = JSON.parse(readFileSync('public/data/bosses.json', 'utf8'));
const wikiMonsters: { name: string; normalized: { spawn_locations_raw?: string | null } }[] = JSON.parse(readFileSync('public/data/wiki/monsters.json', 'utf8'));
const saga3 = STORY_QUESTS.filter(quest => quest.chapter >= 12);
const isBoss = (id: number) => ['BOSS', 'KING'].includes(mobs.get(id)?.rank ?? '');

/** Mapa z Wiki, na której cel misji ma spawn (sprawdzane w danych Wiki poniżej). */
const WIKI_MAP: Record<string, string> = {
  'chronicles-53': 'Góry Grzmotu', 'chronicles-54': 'Góry Grzmotu', 'chronicles-55': 'Góry Grzmotu',
  'chronicles-56': 'Zbocze Gautama', 'chronicles-57': 'Zbocze Gautama', 'chronicles-58': 'Nefrytowa Zatoka',
  'chronicles-59': 'Strażnica Nemere', 'chronicles-60': 'Twierdza Czerwonego Smoka'
};

describe('Saga III „Smocze Przebudzenie” (poz. 120)', () => {
  it('ma 8 misji w rozdziałach 12–14, kolejne identyfikatory 53–60', () => {
    expect(saga3.map(q => q.id)).toEqual(Array.from({ length: 8 }, (_, i) => `chronicles-${53 + i}`));
    expect([...new Set(saga3.map(q => q.chapter))]).toEqual([12, 13, 14]);
    expect(saga3.every(q => q.introduction.length > 120 && q.conclusion.length > 60 && q.objectiveText.length > 20)).toBe(true);
  });

  it('nie skraca zatwierdzonego tempa 1–120: każda misja wymaga poziomu 120', () => {
    expect(saga3.every(q => q.levelRequired === 120)).toBe(true);
    // Misje Sag I i II pozostają bez zmian (ostatnia: Martyaxwar na poz. 116).
    const earlier = STORY_QUESTS.filter(q => q.chapter <= 11);
    expect(earlier).toHaveLength(52);
    expect(earlier[earlier.length - 1]).toMatchObject({ id: 'chronicles-52', levelRequired: 116, targetMobId: 3291 });
  });

  it('nagroda EXP 50–75% kosztu poziomu 120 (zasada nagród misji), rosnące nagrody Yang', () => {
    for (const q of saga3) {
      const ratio = q.rewardExp / expNeededFor(q.levelRequired);
      expect(ratio, q.id).toBeGreaterThanOrEqual(0.5);
      expect(ratio, q.id).toBeLessThanOrEqual(0.75);
    }
    for (let i = 1; i < saga3.length; i++) expect(saga3[i].rewardYang).toBeGreaterThan(saga3[i - 1].rewardYang);
  });

  it('każdy cel istnieje w mob_proto pod tą nazwą, nie powtarza się i ma spawn na mapie z Wiki', () => {
    expect(new Set(saga3.map(q => q.targetMobId)).size).toBe(saga3.length);
    for (const q of saga3) {
      const mob = mobs.get(q.targetMobId!);
      expect(mob?.name, q.id).toBe(q.targetMobName);
      expect(mob?.type, q.id).toBe('MONSTER');
      const wiki = wikiMonsters.find(row => row.name === q.targetMobName);
      expect(wiki?.normalized.spawn_locations_raw ?? '', q.id).toContain(WIKI_MAP[q.id]);
    }
  });

  it('pojedynki dotyczą bossów z listy bossów gry; zwykłe cele dają nagrody na poz. 120 (różnica < 20)', () => {
    for (const q of saga3) {
      if (isBoss(q.targetMobId!)) {
        const row = bossRows.find(b => b.id === String(q.targetMobId));
        expect(row?.name, q.id).toBe(q.targetMobName);
        expect(row?.hp ?? 0, q.id).toBeGreaterThan(0);
        expect([3, 5], q.id).toContain(q.requiredKills);
        expect(q.objectiveText, q.id).toContain('Polowania na bossów');
      } else {
        expect(120 - (mobs.get(q.targetMobId!)!.level ?? 0), q.id).toBeLessThan(20);
        expect(q.requiredKills, q.id).toBeGreaterThanOrEqual(10);
      }
    }
    // Finał: dwa smoki po 5 zwycięstw.
    expect(saga3.slice(-2).map(q => [q.targetMobName, q.requiredKills])).toEqual([['Nemere', 5], ['Razador', 5]]);
  });

  it('po Sadze II misja 53 jest zablokowana do poz. 120, a potem dostępna (stary zapis bez zmian formatu)', () => {
    const afterSaga2: StoryQuestSave = { ...emptyStoryQuestSave(), completedIds: STORY_QUESTS.filter(q => q.chapter <= 11).map(q => q.id), decisions: { 'three-oaths': 'unite' } };
    expect(repairStoryQuestSave(afterSaga2)).toEqual(afterSaga2);
    expect(currentStoryQuest(afterSaga2, 119)).toBeNull();
    expect(currentStoryQuest(afterSaga2, 120)?.id).toBe('chronicles-53');
    // Zapis z poprzedniej wersji (bez pól decyzji) też działa.
    expect(currentStoryQuest({ activeQuestId: null, progress: 0, completedIds: afterSaga2.completedIds } as never, 120)?.id).toBe('chronicles-53');
  });

  it('cała Saga III kończy się z nagrodą za każdą misję dokładnie raz; pojedynek liczy tylko właściwego bossa', () => {
    let save: StoryQuestSave = { ...emptyStoryQuestSave(), completedIds: STORY_QUESTS.filter(q => q.chapter <= 11).map(q => q.id), decisions: { 'three-oaths': 'reveal' } };
    let rewards = 0;
    for (const quest of saga3) {
      save = acceptStoryQuest(save, quest.id, 120)!;
      expect(save.activeQuestId).toBe(quest.id);
      expect(recordStoryQuestKill(save, 120, 2493).save.progress, `${quest.id}: inny boss`).toBe(0);
      for (let i = 0; i < quest.requiredKills + 3; i++) {
        const result = recordStoryQuestKill(save, 121, quest.targetMobId!);
        save = result.save;
        if (result.completed) rewards++;
      }
    }
    expect(rewards).toBe(saga3.length);
    expect(save.completedIds).toEqual(STORY_QUESTS.map(q => q.id));
    expect(currentStoryQuest(save, 130)).toBeNull();
  });

  it('dziennik: trzy sagi obejmują wszystkie 14 rozdziałów dokładnie raz', () => {
    expect(STORY_CHAPTERS).toEqual(Array.from({ length: 14 }, (_, i) => i + 1));
    expect(STORY_SAGAS.flatMap(s => s.chapters)).toEqual([...STORY_CHAPTERS]);
    expect(STORY_EPILOGUE.length).toBeGreaterThan(60);
  });
});

describe('dziennik sagi w interfejsie (regresja: pokazywał tylko rozdziały 1–6)', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  it('nie ma już stałej liczby 6 rozdziałów i zna wszystkie sagi', () => {
    expect(app).not.toContain('Array.from({length:6},(_,index)=>index+1).map(chapter=>');
    expect(app).not.toContain('Ukończono obie sagi');
    expect(app).toContain('STORY_SAGAS.map(');
    expect(app).toContain('/{STORY_CHAPTERS.length}');
  });
});
