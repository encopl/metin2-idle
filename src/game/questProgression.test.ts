// Audyt progresji questowej (grudzień 2026): integralność danych, pełne ścieżki misji, nagrody tylko raz,
// stare zapisy. Opis wyników: docs/quest-progression-audit-2026-12.md.
// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { InventoryEntry } from '../database/db';
import { normalizeCharacter } from '../database/save';
import { acceptStoryQuest, chooseStoryDecision, currentStoryQuest, emptyStoryQuestSave, recordStoryQuestKill, repairStoryQuestSave, STORY_DECISIONS, STORY_QUESTS } from './storyQuests';
import { acceptSideQuest, currentSideQuest, emptySideQuestSave, recordSideQuestKill, repairSideQuestSave, SIDE_QUESTS } from './sideQuests';
import { CAMPAIGN_CHAPTERS, currentCampaignChapter, emptyCampaignSave, recordCampaignKill } from './campaign';
import { BIOLOGIST_TASKS } from './biologistTasks';
import { emptyBiologistSave, turnInBiologistItem, type BiologistSave } from './biologist';
import { activeBiologistTask, BIOLOGIST_ITEM_SOURCES, rollBiologistQuestDrops } from './questItemDrops';
import { acceptHuntContract, buildHuntContracts, emptyHuntQuestSave, recordHuntQuestKill } from './huntQuests';

type ProtoMobRow = { id: number; name: string | null; rank: string; type: string; level: number | null; hp: number | null; damageMin: number | null; damageMax: number | null; defense: number | null; exp: number | null; goldMin: number | null; goldMax: number | null };
type DropRow = { mobId: number; entries: { itemVnum: number }[] };
const mobs: ProtoMobRow[] = JSON.parse(readFileSync('public/data/proto_mobs.json', 'utf8') as string).records;
const items: { id: number; name: string }[] = JSON.parse(readFileSync('public/data/proto_items.json', 'utf8') as string).records;
const drops: DropRow[] = JSON.parse(readFileSync('public/data/drop_tables.json', 'utf8') as string).records;
const mobById = new Map(mobs.map(mob => [mob.id, mob]));
const itemById = new Map(items.map(item => [item.id, item]));
const isBossRank = (id: number) => ['BOSS', 'KING'].includes(mobById.get(id)?.rank ?? '');

describe('integralność danych misji', () => {
  it('każdy cel sagi i zadania pobocznego istnieje w mob_proto, ma tę samą nazwę i jest potworem do walki', () => {
    const targets = [
      ...STORY_QUESTS.filter(quest => quest.targetMobId !== undefined).map(quest => ({ id: quest.id, mobId: quest.targetMobId!, name: quest.targetMobName })),
      ...SIDE_QUESTS.map(quest => ({ id: quest.id, mobId: quest.targetMobId, name: quest.targetMobName }))
    ];
    for (const target of targets) {
      const mob = mobById.get(target.mobId);
      expect(mob, target.id).toBeDefined();
      expect(mob!.name, target.id).toBe(target.name);
      expect(mob!.type, target.id).toBe('MONSTER');
      expect([mob!.hp, mob!.damageMin, mob!.damageMax, mob!.defense, mob!.exp].every(Number.isSafeInteger), target.id).toBe(true);
    }
  });

  it('misje zbierania wymagają istniejących przedmiotów, które wypadają z celu misji', () => {
    const collect = STORY_QUESTS.filter(quest => quest.objectiveType === 'collect');
    expect(collect.map(quest => quest.id)).toEqual(['chronicles-21', 'chronicles-22', 'chronicles-23', 'chronicles-24']);
    for (const quest of collect) {
      expect(itemById.get(quest.itemVnum!)?.name, quest.id).toBe(quest.itemName);
      const dropsFromTarget = drops.filter(row => row.mobId === quest.targetMobId).flatMap(row => row.entries.map(entry => entry.itemVnum));
      expect(dropsFromTarget, quest.id).toContain(quest.itemVnum);
      expect(quest.requiredKills).toBe(1);
    }
  });

  it('cele misji nie wymagają poziomu niższego niż wymagany poziom misji o 20 lub więcej (brak blokady przewagą poziomów)', () => {
    for (const quest of [...STORY_QUESTS, ...SIDE_QUESTS]) {
      if (quest.targetMobId === undefined) continue;
      const mobLevel = mobById.get(quest.targetMobId)!.level ?? 0;
      expect(quest.levelRequired - mobLevel, quest.id).toBeLessThan(20);
    }
  });

  it('przedmioty i nagrody Biologa istnieją w item_proto, a źródła przedmiotów w mob_proto', () => {
    for (const task of BIOLOGIST_TASKS) {
      expect(itemById.get(task.itemVnum)?.name, task.id).toBe(task.itemName);
      if (task.completionItemVnum !== undefined) expect(itemById.get(task.completionItemVnum)?.name, task.id).toBe(task.completionItemName);
      for (const reward of task.rewardItems ?? []) expect(itemById.has(reward.vnum), `${task.id} ${reward.vnum}`).toBe(true);
      const sources = BIOLOGIST_ITEM_SOURCES[task.itemVnum] ?? [];
      expect(sources.length, task.id).toBeGreaterThan(0);
      for (const id of sources) expect(mobById.get(id)?.type, `${task.id} źródło ${id}`).toBe('MONSTER');
    }
  });

  it('łańcuch Biologa jest spójny: każde badanie wymaga poprzedniego i ma rosnący poziom', () => {
    BIOLOGIST_TASKS.forEach((task, index) => {
      if (index === 0) expect(task.requiresTaskId).toBeUndefined();
      else {
        expect(task.requiresTaskId).toBe(BIOLOGIST_TASKS[index - 1].id);
        expect(task.levelRequired).toBeGreaterThan(BIOLOGIST_TASKS[index - 1].levelRequired);
      }
    });
  });

  it('dokumentuje misje, których cel jest bossem (postęp tylko w pojedynkach z bossem)', () => {
    const bossQuests = [...STORY_QUESTS, ...SIDE_QUESTS].filter(quest => quest.targetMobId !== undefined && isBossRank(quest.targetMobId)).map(quest => quest.id);
    expect(bossQuests).toEqual(['chronicles-29', 'chronicles-50', 'chronicles-52', 'chronicles-54', 'chronicles-55', 'chronicles-57', 'chronicles-58', 'chronicles-59', 'chronicles-60', 'side-09']);
  });
});

function runFullSaga(choiceId: string) {
  let save = emptyStoryQuestSave();
  let inventory: InventoryEntry[] = [];
  let rewards = 0;
  for (const quest of STORY_QUESTS) {
    if (save.pendingDecisionId) save = chooseStoryDecision(save, save.pendingDecisionId, choiceId)!;
    if (quest.levelRequired > 1) expect(currentStoryQuest(save, quest.levelRequired - 1)?.id, `${quest.id} przed poziomem`).not.toBe(quest.id);
    expect(currentStoryQuest(save, quest.levelRequired)?.id, quest.id).toBe(quest.id);
    save = acceptStoryQuest(save, quest.id, quest.levelRequired)!;
    expect(save.activeQuestId).toBe(quest.id);
    for (let kill = 0; kill < quest.requiredKills + 5; kill++) {
      const dropped: InventoryEntry[] = quest.objectiveType === 'collect'
        ? [{ id: `drop-${kill}`, name: quest.itemName!, quantity: 1, source: 'server-proto', vnum: quest.itemVnum }] : [];
      if (dropped.length) inventory = [...inventory, ...dropped];
      const result = recordStoryQuestKill(save, quest.levelRequired, quest.targetMobId ?? 101, dropped, inventory);
      save = result.save; inventory = result.inventory;
      if (result.completed) rewards++;
    }
  }
  return { save, inventory, rewards };
}

describe('pełna ścieżka Sag I i II (52 misje)', () => {
  it.each(STORY_DECISIONS['three-oaths'].choices.map(choice => choice.id))('kończy wszystkie 52 misje z wyborem „%s”, każda nagroda tylko raz', (choiceId: string) => {
    const { save, rewards } = runFullSaga(choiceId);
    expect(save.completedIds).toEqual(STORY_QUESTS.map(quest => quest.id));
    expect(rewards).toBe(STORY_QUESTS.length);
    expect(save.decisions).toEqual({ 'three-oaths': choiceId });
    expect(currentStoryQuest(save, 120)).toBeNull();
  });

  it('misja zbierania zużywa dokładnie jeden przedmiot misji i nie zabiera innych przedmiotów', () => {
    const quest = STORY_QUESTS.find(row => row.id === 'chronicles-21')!;
    const before = STORY_QUESTS.slice(0, 20).map(row => row.id);
    const save = acceptStoryQuest({ ...emptyStoryQuestSave(), completedIds: before }, quest.id, 30)!;
    const inventory: InventoryEntry[] = [
      { id: 'fur', name: quest.itemName!, quantity: 3, source: 'server-proto', vnum: quest.itemVnum },
      { id: 'other', name: 'Inny', quantity: 2, source: 'server-proto', vnum: 27001 }
    ];
    const result = recordStoryQuestKill(save, 30, quest.targetMobId!, [{ id: 'x', name: quest.itemName!, quantity: 1, source: 'server-proto', vnum: quest.itemVnum }], inventory);
    expect(result.completed?.id).toBe('chronicles-21');
    expect(result.inventory).toEqual([{ ...inventory[0], quantity: 2 }, inventory[1]]);
  });

  it('decyzja fabularna blokuje kolejne misje do czasu wyboru (bez utraty postępu)', () => {
    const before = STORY_QUESTS.slice(0, 14).map(row => row.id);
    let save = acceptStoryQuest({ ...emptyStoryQuestSave(), completedIds: before }, 'chronicles-15', 18)!;
    for (let i = 0; i < 22; i++) save = recordStoryQuestKill(save, 18, 301).save;
    expect(save.pendingDecisionId).toBe('three-oaths');
    expect(currentStoryQuest(save, 20)).toBeNull();
    save = chooseStoryDecision(save, 'three-oaths', 'unite')!;
    expect(currentStoryQuest(save, 20)?.id).toBe('chronicles-16');
  });
});

describe('zadania poboczne (15)', () => {
  it.each(['reveal', 'protect', 'unite'])('przy wyborze „%s” da się ukończyć 12 zwykłych zadań i jedno tajne', (choiceId: string) => {
    let save = emptySideQuestSave();
    const decisions = { 'three-oaths': choiceId };
    let rewards = 0;
    for (let guard = 0; guard < 40; guard++) {
      const next = currentSideQuest(save, 120, decisions);
      if (!next) break;
      save = acceptSideQuest(save, next.id, 120, decisions)!;
      for (let kill = 0; kill < next.requiredKills + 3; kill++) {
        const result = recordSideQuestKill(save, next.targetMobId);
        save = result.save;
        if (result.completed) rewards++;
      }
    }
    expect(save.completedIds).toHaveLength(13);
    expect(rewards).toBe(13);
    expect(save.completedIds).toContain(`side-secret-${choiceId}`);
  });

  it('wszystkie 15 zadań pobocznych jest osiągalnych łącznie przez trzy wybory fabularne', () => {
    const reachable = new Set<string>();
    for (const choiceId of ['reveal', 'protect', 'unite']) {
      let save = emptySideQuestSave();
      for (let guard = 0; guard < 40; guard++) {
        const next = currentSideQuest(save, 120, { 'three-oaths': choiceId });
        if (!next) break;
        reachable.add(next.id);
        save = { ...save, completedIds: [...save.completedIds, next.id] };
      }
    }
    expect([...reachable].sort()).toEqual(SIDE_QUESTS.map(quest => quest.id).sort());
  });
});

describe('kampania (5 rozdziałów)', () => {
  it('kończy wszystkie rozdziały, nagroda za każdy dokładnie raz, bez postępu poniżej wymaganego poziomu', () => {
    let save = emptyCampaignSave();
    let rewards = 0;
    for (const chapter of CAMPAIGN_CHAPTERS) {
      if (chapter.levelRequired > 1) {
        const blocked = recordCampaignKill(save, chapter.levelRequired - 1);
        expect(blocked.completed).toBeNull();
        expect(blocked.save).toEqual(save);
      }
      for (let kill = 0; kill < chapter.requiredKills; kill++) {
        const result = recordCampaignKill(save, chapter.levelRequired);
        save = result.save;
        if (result.completed) rewards++;
      }
    }
    expect(save.completedChapterIds).toEqual(CAMPAIGN_CHAPTERS.map(chapter => chapter.id));
    expect(rewards).toBe(5);
    expect(currentCampaignChapter(save, 120)).toBeNull();
    expect(recordCampaignKill(save, 120).completed).toBeNull();
  });
});

describe('Biolog (8 badań)', () => {
  it('przechodzi cały łańcuch; nagrody stałe i przedmioty przyznawane tylko raz', () => {
    let progress: BiologistSave = emptyBiologistSave();
    let inventory: InventoryEntry[] = [];
    let now = 1_000;
    let completions = 0;
    for (const task of BIOLOGIST_TASKS) {
      expect(activeBiologistTask(progress)?.id).toBe(task.id);
      for (let attempt = 0; attempt < task.requiredCount; attempt++) {
        inventory = [...inventory, { id: `${task.id}-${attempt}`, name: task.itemName, quantity: 1, source: 'server-proto', vnum: task.itemVnum }];
        const result = turnInBiologistItem({ level: task.levelRequired, inventory, progress, task, now, random: () => 0 });
        expect(result.ok, `${task.id} próba ${attempt} ${result.reason}`).toBe(true);
        inventory = result.inventory; progress = result.progress; now += task.cooldownMs + 1;
        if (result.completed) completions++;
      }
      if (task.completionItemVnum !== undefined) {
        expect(progress.awaitingCompletionItem).toBe(true);
        inventory = [...inventory, { id: `${task.id}-final`, name: task.completionItemName!, quantity: 1, source: 'server-proto', vnum: task.completionItemVnum }];
        const result = turnInBiologistItem({ level: task.levelRequired, inventory, progress, task, now, random: () => 0 });
        expect(result.completed).toBe(true);
        inventory = result.inventory; progress = result.progress; completions++;
      }
      // Ponowne oddanie po ukończeniu jest odrzucane.
      const again = turnInBiologistItem({ level: 120, inventory: [{ id: 'again', name: task.itemName, quantity: 1, source: 'server-proto', vnum: task.itemVnum }], progress, task, now });
      expect(again.ok).toBe(false);
    }
    expect(progress.completedTaskIds).toEqual(BIOLOGIST_TASKS.map(task => task.id));
    expect(completions).toBe(8);
    expect(activeBiologistTask(progress)).toBeNull();
    const expectedDefense = BIOLOGIST_TASKS.reduce((sum, task) => sum + (task.reward.defense ?? 0), 0);
    expect(progress.permanentBonus.defense).toBe(expectedDefense);
  });

  it('poniżej wymaganego poziomu przedmiot nie jest zużywany', () => {
    const task = BIOLOGIST_TASKS[0];
    const inventory: InventoryEntry[] = [{ id: 'a', name: task.itemName, quantity: 1, source: 'server-proto', vnum: task.itemVnum }];
    const result = turnInBiologistItem({ level: task.levelRequired - 1, inventory, progress: emptyBiologistSave(), task, now: 1 });
    expect(result.reason).toBe('level');
    expect(result.inventory).toEqual(inventory);
  });
});

describe('zlecenia łowieckie', () => {
  const huntMobs = mobs.map(mob => ({ ...mob, rank: mob.rank ?? '', type: mob.type ?? '' }));
  it('nigdy nie proponują bossów i mieszczą się w oknie poziomów −8…+4', () => {
    for (const level of [1, 10, 25, 40, 60, 75, 90, 105]) {
      for (const contract of buildHuntContracts(level, huntMobs)) {
        expect(isBossRank(contract.mobId), `${level} ${contract.mobName}`).toBe(false);
        expect(contract.mobLevel).toBeGreaterThanOrEqual(Math.max(1, level - 8));
        expect(contract.mobLevel).toBeLessThanOrEqual(level + 4);
      }
    }
  });

  it('nagroda tylko raz; ukończony kontrakt nie wraca na tablicę w tym samym progu', () => {
    const [contract] = buildHuntContracts(25, huntMobs);
    let save = acceptHuntContract(emptyHuntQuestSave(), contract)!;
    let rewards = 0;
    for (let i = 0; i < contract.requiredKills + 5; i++) {
      const result = recordHuntQuestKill(save, contract.mobId);
      save = result.save;
      if (result.completed) rewards++;
    }
    expect(rewards).toBe(1);
    expect(buildHuntContracts(25, huntMobs, save.completedIds).some(row => row.id === contract.id)).toBe(false);
    expect(acceptHuntContract(save, contract)).toBeNull();
  });
});

describe('stare i uszkodzone zapisy', () => {
  it('aktywna misja sagi spoza katalogu nie blokuje już sagi (zwalniana bez nagrody)', () => {
    const broken = { ...emptyStoryQuestSave(), activeQuestId: 'chronicles-99', progress: 7, completedIds: ['chronicles-01'] };
    expect(repairStoryQuestSave(broken)).toMatchObject({ activeQuestId: null, progress: 0, completedIds: ['chronicles-01'] });
    expect(currentStoryQuest(broken, 5)?.id).toBe('chronicles-02');
    expect(acceptStoryQuest(broken, 'chronicles-02', 5)?.activeQuestId).toBe('chronicles-02');
  });

  it('aktywna misja, która jest już ukończona, zostaje zwolniona (bez drugiej nagrody)', () => {
    const broken = { ...emptyStoryQuestSave(), activeQuestId: 'chronicles-01', progress: 3, completedIds: ['chronicles-01'] };
    expect(recordStoryQuestKill(repairStoryQuestSave(broken), 5, 101).completed).toBeNull();
    expect(currentStoryQuest(broken, 5)?.id).toBe('chronicles-02');
  });

  it('nieznane zadanie poboczne nie blokuje kolejnych zadań pobocznych', () => {
    const broken = { activeQuestId: 'side-13', progress: 6, completedIds: ['side-01'] };
    expect(repairSideQuestSave(broken)).toEqual({ activeQuestId: null, progress: 0, completedIds: ['side-01'] });
    expect(currentSideQuest(broken, 20)?.id).toBe('side-02');
  });

  it('import zapisu naprawia zablokowaną misję, a poprawną aktywną misję i postęp zachowuje', () => {
    const base = {
      id: 'old', name: 'Stara postać', classId: 'warrior', specializationId: 'body', level: 31, exp: 0, hp: 100, maxHp: 100, mp: 50, maxMp: 50,
      attack: 10, defense: 5, yang: 0, kills: 0, lastSimulatedAt: 0, totalOfflineSeconds: 0, battleLog: [], inventory: [], autoCombat: true,
      combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }, createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString()
    };
    const valid = normalizeCharacter({ ...base, storyQuests: { activeQuestId: 'chronicles-21', progress: 0, completedIds: STORY_QUESTS.slice(0, 20).map(q => q.id) }, sideQuests: { activeQuestId: 'side-07', progress: 5, completedIds: [] } });
    expect(valid.storyQuests?.activeQuestId).toBe('chronicles-21');
    expect(valid.storyQuests?.completedIds).toHaveLength(20);
    expect(valid.sideQuests).toEqual({ activeQuestId: 'side-07', progress: 5, completedIds: [] });
    const broken = normalizeCharacter({ ...base, storyQuests: { activeQuestId: 'removed-quest', progress: 4, completedIds: ['chronicles-01'] }, sideQuests: { activeQuestId: 'side-legacy', progress: 2, completedIds: [] } });
    expect(broken.storyQuests).toMatchObject({ activeQuestId: null, progress: 0, completedIds: ['chronicles-01'] });
    expect(broken.sideQuests).toEqual({ activeQuestId: null, progress: 0, completedIds: [] });
  });
});

describe('nagrody Biologa bez wczytanego item_proto', () => {
  it('przedmiot nagrody ma niepusty identyfikator, więc kolejne badanie można rozpocząć', () => {
    const task = BIOLOGIST_TASKS[0];
    let progress: BiologistSave = { ...emptyBiologistSave(), taskId: task.id, acceptedCount: task.requiredCount, awaitingCompletionItem: true };
    const result = turnInBiologistItem({ level: 30, inventory: [{ id: 'final', name: task.completionItemName!, quantity: 1, source: 'server-proto', vnum: task.completionItemVnum }], progress, task, now: 1 });
    expect(result.completed).toBe(true);
    expect(result.inventory.every(item => item.id.length > 0)).toBe(true);
    progress = result.progress;
    const next = BIOLOGIST_TASKS[1];
    const attempt = turnInBiologistItem({ level: next.levelRequired, inventory: [...result.inventory, { id: 'book', name: next.itemName, quantity: 1, source: 'server-proto', vnum: next.itemVnum }], progress, task: next, now: 2, random: () => 0 });
    expect(attempt.ok).toBe(true);
  });
});

describe('decyzje D3 i D4: nowe źródła przedmiotów Biologa', () => {
  const save = (done: number) => ({ ...emptyBiologistSave(), completedTaskIds: BIOLOGIST_TASKS.slice(0, done).map(task => task.id) });
  it('Matowy Lód wypada też na Górze Sohan: Lodowy Golem, Zaczarowany Lód, Wredny Zaczarowany Lód, Lodowy Wieloryb', () => {
    expect(BIOLOGIST_ITEM_SOURCES[30050]).toEqual([1137, 1107, 1101, 1171, 1102]);
    for (const id of [1107, 1101, 1171, 1102]) expect(rollBiologistQuestDrops(save(3), { id, mobType: 'MONSTER' }, () => 0.01)).toEqual([{ vnum: 30050, name: 'Matowy Lód', quantity: 1 }]);
  });
  it('Notatka Przywódcy wypada z potworów Krainy Gigantów (2%), a z bossów nadal 20%', () => {
    for (const id of [1401, 1402, 1403, 1601, 1602, 1603]) {
      expect(rollBiologistQuestDrops(save(7), { id, mobType: 'MONSTER' }, () => 0.01)).toHaveLength(1);
      expect(rollBiologistQuestDrops(save(7), { id, mobType: 'MONSTER' }, () => 0.05)).toEqual([]);
    }
    expect(rollBiologistQuestDrops(save(7), { id: 1901, mobType: 'MONSTER' }, () => 0.15)).toEqual([{ vnum: 30168, name: 'Notatka Przywódcy', quantity: 1 }]);
  });
});
