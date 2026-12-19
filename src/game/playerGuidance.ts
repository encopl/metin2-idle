import type { CharacterSave } from '../database/db';
import { rankHuntTargets, type MobProtoHydrationData } from '../engine/idle';
import { BIOLOGIST_TASKS } from './biologistTasks';
import { BIOLOGIST_ITEM_SOURCES } from './questItemDrops';
import { CAMPAIGN_CHAPTERS, currentCampaignChapter, emptyCampaignSave } from './campaign';
import { currentSideQuest, emptySideQuestSave, SIDE_QUESTS } from './sideQuests';
import { currentStoryQuest, emptyStoryQuestSave, STORY_DECISIONS, STORY_QUESTS } from './storyQuests';
import { DEMON_TOWER_ENTRY_LEVEL } from './demonTower';
import { EXPEDITION_DIFFICULTIES } from '../engine/idle';
import { expRewardText, isAtLevelCap, MAX_CHARACTER_LEVEL } from './expCurve';
import { ACHIEVEMENTS, syncedAchievementSave } from './achievements';
import { EVOLUTION_RECIPES, ANGMUR_ARMOR_RECIPE_ID } from './itemEvolution';

/**
 * Prowadzenie gracza („Co dalej?”). Czysta logika bez efektów ubocznych: nie zmienia zapisu,
 * nagród ani balansu — jedynie opisuje istniejące misje i systemy na podstawie aktualnego stanu postaci.
 */

/** Zakładki aplikacji, do których prowadzi wskazówka (muszą odpowiadać identyfikatorom w App.tsx). */
export type GuidanceTab = 'postac' | 'wyprawy' | 'wieza' | 'ekwipunek' | 'alchemia' | 'bestiariusz' | 'questy' | 'biolog';

export type GuidanceMob = MobProtoHydrationData & { rank?: string | null };

export interface GuidanceObjective {
  id: string;
  kind: 'decision' | 'story' | 'side' | 'campaign' | 'hunt' | 'biologist' | 'achievement';
  title: string;
  detail: string;
  progress?: { current: number; required: number };
  reward?: string;
  /** Gdy misja czeka na wyższy poziom. */
  levelRequired?: number;
  /** Cel polowania misji (VNUM z mob_proto). */
  targetMobId?: number;
  targetMobName?: string;
  /** Postać aktualnie poluje na cel tej misji. */
  targetActive?: boolean;
  /** Cel jest bossem: postęp liczy się w walce z bossem (Walka → Bossowie), nie w zwykłym polowaniu. */
  targetIsBoss?: boolean;
  /** Ostrzeżenie: przy obecnych statystykach cel jest prawdopodobnie zbyt silny. */
  warning?: string;
  /** Wskazówka, skąd zdobyć wymagany przedmiot lub co zrobić. */
  hint?: string;
  tab: GuidanceTab;
}

export interface SystemUnlock {
  id: string;
  name: string;
  level: number;
  tab: GuidanceTab;
  description: string;
}

/**
 * Progi odblokowań wynikające z istniejącego kodu (nie są to nowe wymagania):
 * punkty umiejętności (App, poz. 5), trudności wypraw (EXPEDITION_DIFFICULTIES),
 * Biolog (BIOLOGIST_TASKS), Wieża Demonów (DEMON_TOWER_ENTRY_LEVEL).
 */
export const SYSTEM_UNLOCKS: readonly SystemUnlock[] = [
  { id: 'saga', name: 'Saga i kampania', level: 1, tab: 'questy', description: 'Pierwsze misje Kronik Trzech Imperiów i prolog kampanii.' },
  { id: 'expeditions', name: 'Wyprawy (normalne) i bossowie', level: EXPEDITION_DIFFICULTIES.normal.minLevel, tab: 'wyprawy', description: 'Wyprawy czasowe i pojedynki z bossami (odnowienie 30 min).' },
  { id: 'alchemy', name: 'Smocza Alchemia', level: 1, tab: 'alchemia', description: 'Odłamki z potworów zamieniają się w Cor Draconis i Smocze Kamienie.' },
  { id: 'skill-points', name: 'Punkty umiejętności', level: 5, tab: 'postac', description: 'Rozdawaj punkty w umiejętności specjalizacji.' },
  { id: 'expeditions-hard', name: 'Trudne wyprawy', level: EXPEDITION_DIFFICULTIES.hard.minLevel, tab: 'wyprawy', description: 'Wyprawy z mnożnikiem nagród ×1,25.' },
  { id: 'biologist', name: 'Biolog', level: BIOLOGIST_TASKS[0]?.levelRequired ?? 30, tab: 'biolog', description: 'Badania Biologa dają stałe premie postaci.' },
  { id: 'demon-tower', name: 'Wieża Demonów', level: DEMON_TOWER_ENTRY_LEVEL, tab: 'wieza', description: 'Piętra z Metinami i bossami, cooldown 30 minut po ukończeniu.' },
  { id: 'expeditions-elite', name: 'Elitarne wyprawy', level: EXPEDITION_DIFFICULTIES.elite.minLevel, tab: 'wyprawy', description: 'Wyprawy z mnożnikiem nagród ×1,5.' },
  // Stage 11F: przerabianie +9 → następny model u NPC Przylądka Smoczego Ognia (minCharacterLevel receptur 610 i 10 601/10 602).
  { id: 'cape-smiths', name: 'Kowale Przylądka Smoczego Ognia', level: EVOLUTION_RECIPES[ANGMUR_ARMOR_RECIPE_ID].minCharacterLevel, tab: 'ekwipunek', description: 'Jae-Seon Kim przerabia broń +9 (do poz. 87), Admirał Angmur — zbroję 70+9 (poz. 90) i biżuterię Z Niebiańskich Łez +9 (do Szafirowej, poz. 100). Przycisk „Przerób u …” w zakładce NPC → Ewolucje lub w szczegółach przedmiotu +9 w Plecaku.' }
];

/** Systemy odblokowane przy przejściu z poziomu `fromLevel` na `toLevel` (do powiadomienia po awansie). */
export function unlocksBetween(fromLevel: number, toLevel: number): SystemUnlock[] {
  if (!Number.isSafeInteger(fromLevel) || !Number.isSafeInteger(toLevel) || toLevel <= fromLevel) return [];
  return SYSTEM_UNLOCKS.filter(unlock => unlock.level > fromLevel && unlock.level <= toLevel);
}

export function nextSystemUnlock(level: number): SystemUnlock | null {
  return [...SYSTEM_UNLOCKS].sort((a, b) => a.level - b.level).find(unlock => unlock.level > level) ?? null;
}

export function isBossRankMob(mob: Pick<GuidanceMob, 'rank'> | null | undefined): boolean {
  return mob?.rank === 'BOSS' || mob?.rank === 'KING';
}

const fmt = (value: number) => value.toLocaleString('pl-PL');

/**
 * Ocena celu na podstawie istniejącego rankingu polowań (to szacunek, nie symulacja).
 * Zwraca ostrzeżenie tylko wtedy, gdy postać prawdopodobnie nie pokona celu (np. regeneracja przewyższa obrażenia).
 */
export function targetWarning(character: CharacterSave, mob: GuidanceMob | undefined, now = Date.now()): string | undefined {
  if (!mob) return undefined;
  if (isBossRankMob(mob)) return undefined;
  if (mob.level !== null && mob.level !== undefined && character.level - mob.level >= 20) return undefined;
  const [row] = rankHuntTargets(character, [mob], now);
  if (!row) return undefined;
  if (!Number.isFinite(row.estimatedKillSeconds) || row.estimatedKillSeconds >= 3600) {
    return 'Przy obecnym ekwipunku postać prawdopodobnie nie pokona tego celu (jego regeneracja przewyższa obrażenia). Ulepsz broń, rozdaj punkty statusu lub wróć po awansie.';
  }
  return undefined;
}

export interface GuidanceContext {
  mobsById: ReadonlyMap<number, GuidanceMob>;
  now?: number;
}

function huntTargetFields(character: CharacterSave, mobId: number | undefined, mobName: string | undefined, ctx: GuidanceContext) {
  if (mobId === undefined) return {};
  const mob = ctx.mobsById.get(mobId);
  const targetIsBoss = isBossRankMob(mob);
  return {
    targetMobId: mobId,
    targetMobName: mob?.name ?? mobName,
    targetActive: character.targetMob?.id === mobId,
    targetIsBoss,
    warning: targetIsBoss ? undefined : targetWarning(character, mob, ctx.now)
  };
}

export function buildGuidance(character: CharacterSave, ctx: GuidanceContext): {
  objectives: GuidanceObjective[];
  availableUnlocks: SystemUnlock[];
  nextUnlock: SystemUnlock | null;
  longTermGoal: string;
} {
  const objectives: GuidanceObjective[] = [];
  const level = character.level;
  const story = character.storyQuests ?? emptyStoryQuestSave();

  // 1. Saga.
  if (story.pendingDecisionId) {
    const decision = STORY_DECISIONS[story.pendingDecisionId as keyof typeof STORY_DECISIONS];
    objectives.push({ id: 'story-decision', kind: 'decision', title: decision ? `Wybór: ${decision.title}` : 'Wybór fabularny', detail: 'Saga czeka na twoją decyzję. Bez niej kolejne misje pozostaną zablokowane.', tab: 'questy' });
  } else {
    const active = story.activeQuestId ? STORY_QUESTS.find(row => row.id === story.activeQuestId) : undefined;
    if (active) {
      const collect = active.objectiveType === 'collect';
      objectives.push({
        id: `story-${active.id}`, kind: 'story', title: `Saga: ${active.title}`, detail: active.objectiveText,
        progress: { current: Math.min(story.progress, active.requiredKills), required: active.requiredKills },
        reward: `${expRewardText(level, active.rewardExp, fmt)} · +${fmt(active.rewardYang)} Yang`,
        hint: collect && active.itemName ? `${active.itemName} wypada z: ${active.targetMobName ?? 'wskazanego potwora'} (tylko przy aktywnej misji).` : undefined,
        ...huntTargetFields(character, active.targetMobId, active.targetMobName, ctx),
        tab: 'questy'
      });
    } else {
      const available = currentStoryQuest(story, level);
      const firstIncomplete = STORY_QUESTS.find(row => !story.completedIds.includes(row.id));
      if (available) {
        objectives.push({ id: `story-${available.id}`, kind: 'story', title: `Nowa misja sagi: ${available.title}`, detail: `${available.giver} czeka w dzienniku misji. Przyjmij zadanie, aby rozpocząć.`, reward: `${expRewardText(level, available.rewardExp, fmt)} · +${fmt(available.rewardYang)} Yang`, tab: 'questy' });
      } else if (firstIncomplete) {
        objectives.push({ id: `story-${firstIncomplete.id}`, kind: 'story', title: `Saga: ${firstIncomplete.title}`, detail: `Kolejna misja sagi wymaga poziomu ${firstIncomplete.levelRequired}.`, levelRequired: firstIncomplete.levelRequired, tab: 'questy' });
      }
    }
  }

  // 2. Zadania poboczne.
  const side = character.sideQuests ?? emptySideQuestSave();
  const activeSide = side.activeQuestId ? SIDE_QUESTS.find(row => row.id === side.activeQuestId) : undefined;
  if (activeSide) {
    objectives.push({
      id: `side-${activeSide.id}`, kind: 'side', title: `Zadanie poboczne: ${activeSide.title}`, detail: activeSide.objectiveText,
      progress: { current: Math.min(side.progress, activeSide.requiredKills), required: activeSide.requiredKills },
      reward: `${expRewardText(level, activeSide.rewardExp, fmt)} · +${fmt(activeSide.rewardYang)} Yang`,
      ...huntTargetFields(character, activeSide.targetMobId, activeSide.targetMobName, ctx),
      tab: 'questy'
    });
  } else {
    const nextSide = currentSideQuest(side, level, story.decisions ?? {});
    if (nextSide) objectives.push({ id: `side-${nextSide.id}`, kind: 'side', title: `Nowe zadanie poboczne: ${nextSide.title}`, detail: `${nextSide.giver} ma dla ciebie zlecenie.`, reward: `${expRewardText(level, nextSide.rewardExp, fmt)} · +${fmt(nextSide.rewardYang)} Yang`, tab: 'questy' });
  }

  // 3. Kampania (postęp liczy każde pokonanie).
  const campaign = character.campaign ?? emptyCampaignSave();
  const chapter = currentCampaignChapter(campaign, level);
  if (chapter) {
    objectives.push({ id: `campaign-${chapter.id}`, kind: 'campaign', title: `Kampania: ${chapter.title}`, detail: 'Postęp rośnie z każdym pokonanym przeciwnikiem.', progress: { current: Math.min(campaign.progress, chapter.requiredKills), required: chapter.requiredKills }, reward: `${expRewardText(level, chapter.rewardExp, fmt)} · +${fmt(chapter.rewardYang)} Yang`, tab: 'questy' });
  } else {
    const lockedChapter = CAMPAIGN_CHAPTERS.find(row => !campaign.completedChapterIds.includes(row.id));
    if (lockedChapter) objectives.push({ id: `campaign-${lockedChapter.id}`, kind: 'campaign', title: `Kampania: ${lockedChapter.title}`, detail: `Następny rozdział od poziomu ${lockedChapter.levelRequired}.`, levelRequired: lockedChapter.levelRequired, tab: 'questy' });
  }

  // 4. Zlecenie łowieckie.
  const contract = character.huntQuests?.active;
  if (contract) {
    objectives.push({
      id: `hunt-${contract.id}`, kind: 'hunt', title: `Zlecenie: ${contract.mobName}`, detail: `Pokonaj ${contract.requiredKills} × ${contract.mobName} (poziom ${contract.mobLevel}).`,
      progress: { current: contract.progress, required: contract.requiredKills }, reward: `${expRewardText(level, contract.rewardExp, fmt)} · +${fmt(contract.rewardYang)} Yang`,
      ...huntTargetFields(character, contract.mobId, contract.mobName, ctx), tab: 'questy'
    });
  }

  // 5. Biolog.
  const bio = character.biologist;
  const completedBio = bio?.completedTaskIds ?? [];
  const bioTask = BIOLOGIST_TASKS.find(task => !completedBio.includes(task.id) && (!task.requiresTaskId || completedBio.includes(task.requiresTaskId)));
  if (bioTask) {
    const sources = (BIOLOGIST_ITEM_SOURCES[bioTask.itemVnum] ?? []).map(id => ctx.mobsById.get(id)).filter((mob): mob is GuidanceMob => Boolean(mob?.name));
    const sourceText = sources.length ? sources.slice(0, 4).map(mob => `${mob.name} (poz. ${mob.level ?? '?'})`).join(', ') + (sources.length > 4 ? ` i ${sources.length - 4} innych` : '') : 'brak potwierdzonego źródła';
    const awaiting = bio?.taskId === bioTask.id && bio.awaitingCompletionItem;
    const accepted = bio?.taskId === bioTask.id ? bio.acceptedCount : 0;
    objectives.push({
      id: `biologist-${bioTask.id}`, kind: 'biologist', title: bioTask.title,
      detail: level < bioTask.levelRequired
        ? `Biolog przyjmie przedmioty od poziomu ${bioTask.levelRequired}. ${bioTask.itemName} możesz zbierać już teraz.`
        : awaiting ? `Oddaj ${bioTask.completionItemName ?? 'przedmiot końcowy'}, aby ukończyć badanie.` : `Oddawaj ${bioTask.itemName} Biologowi (szansa przyjęcia ${bioTask.acceptanceChance}%).`,
      progress: { current: accepted, required: bioTask.requiredCount },
      levelRequired: level < bioTask.levelRequired ? bioTask.levelRequired : undefined,
      hint: awaiting && bioTask.completionItemName ? `${bioTask.completionItemName} wypada z kamieni Metin, gdy badanie jest aktywne.` : `${bioTask.itemName} wypada z: ${sourceText}.`,
      tab: 'biolog'
    });
  }

  // 6. Nagrody osiągnięć do odebrania (Stage 11F) — także te, których warunek spełnił stary zapis.
  const achievementSave = syncedAchievementSave(character);
  const claimed = new Set(achievementSave.claimedIds ?? []);
  const claimedItems = new Set(achievementSave.claimedItemIds ?? []);
  const pending = ACHIEVEMENTS.filter(row => achievementSave.unlockedIds.includes(row.id) && (!claimed.has(row.id) || !claimedItems.has(row.id)));
  if (pending.length) {
    const yang = pending.filter(row => !claimed.has(row.id)).reduce((sum, row) => sum + row.rewardYang, 0);
    objectives.push({
      id: 'achievement-rewards', kind: 'achievement', title: `Nagrody za osiągnięcia do odebrania: ${pending.length}`,
      // Najcenniejsze najpierw, żeby nagrody endgame nie ginęły za drobnymi osiągnięciami z wczesnej gry.
      detail: `${[...pending].sort((a, b) => b.rewardYang - a.rewardYang).slice(0, 3).map(row => `„${row.title}”`).join(', ')}${pending.length > 3 ? ` i ${pending.length - 3} innych` : ''}. Odbierz je w zakładce Questy → Dokonania.`,
      ...(yang > 0 ? { reward: `+${fmt(yang)} Yang i przedmioty` } : {}),
      hint: pending.some(row => row.weaponChoice) ? 'Nagrodę z wyborem broni odbierasz osobno — dotknij ikony broni.' : undefined,
      tab: 'questy'
    });
  }

  const availableUnlocks = SYSTEM_UNLOCKS.filter(unlock => unlock.level <= level);
  const nextUnlock = nextSystemUnlock(level);
  const longTermGoal = level < 30 ? 'Cel długoterminowy: poziom 30 — Biolog, rozdział III kampanii i świątynia sagi.'
    : level < 50 ? 'Cel długoterminowy: poziom 50 — finał pierwszej sagi i rozdział IV kampanii.'
      : level < 75 ? 'Cel długoterminowy: poziom 75 — od tego progu potrzebny jest rozwinięty ekwipunek, alchemia i ulepszenia.'
        : !isAtLevelCap(level) ? `Endgame: ulepszaj wyposażenie, Smocze Kamienie i premie Biologa, pokonuj bossów i Wieżę Demonów.${level >= EVOLUTION_RECIPES[ANGMUR_ARMOR_RECIPE_ID].minCharacterLevel ? ' Przedmioty +9 przerabiaj u kowali Przylądka (Jae-Seon Kim, Admirał Angmur).' : ''}`
          : endgameGoalAtCap(story.completedIds.length >= STORY_QUESTS.length);
  return { objectives, availableUnlocks, nextUnlock, longTermGoal };
}

/**
 * Cel na poziomie maksymalnym (Stage 10A). EXP nie jest już naliczany, więc wskazówka kieruje do systemów, które nadal
 * dają postęp: Saga III, bossowie (Yang endgame), ulepszanie +9, Smocza Alchemia, Biolog, osiągnięcia i Wieża Demonów.
 * Opisuje wyłącznie istniejące systemy — nie dodaje nagród.
 */
export function endgameGoalAtCap(allSagasDone: boolean): string {
  return `Poziom maksymalny (${MAX_CHARACTER_LEVEL}) — EXP nie jest już naliczany. ` + (allSagasDone
    ? 'Wszystkie trzy sagi ukończone. Dalszy postęp: bossowie 103–110 (zwiększony Yang), ulepszanie do +9, biżuteria do Szafirowej (100) u Admirała Angmura, Smocze Kamienie, Biolog, osiągnięcia bossowe i Wieża Demonów.'
    : 'Dokończ Sagę III, a potem rozwijaj postać przez bossów 103–110 (zwiększony Yang), ulepszanie do +9, biżuterię do Szafirowej (100) u Admirała Angmura, Smocze Kamienie, Biologa i osiągnięcia bossowe.');
}
