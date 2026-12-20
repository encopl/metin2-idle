// Stage 18B: długoterminowe cele odkrywcy.
//
// Cele są liczone z Kolekcji Odkrywcy (src/game/discovery.ts).
// Decyzja właściciela 20.12.2026 („Mają być nagrody”): progi 25 / 50 / 100% każdej kategorii i całej kolekcji dają
// jednorazowe nagrody materiałowe (przedmioty z item_proto, te same co w osiągnięciach). Bez EXP, Yang i bonusów bojowych.
// Odebrane cele: `discovery.claimedGoalIds` (pole opcjonalne). Pozostałe progi dają tylko postęp / tytuł kosmetyczny.
import { DISCOVERY_CATEGORIES, type CategoryProgress, type DiscoveryCategory } from './discovery';
import { TITLES, type CosmeticTitle } from './titles';
import type { CharacterSave } from '../database/db';
import type { AchievementRewardItem } from './achievements';

/** Nagrody progów (autorski balans Idle, decyzja właściciela 20.12.2026). VNUM-y z item_proto. */
export const EXPLORER_GOAL_REWARDS: Readonly<Record<number, readonly AchievementRewardItem[]>> = {
  25: [{ vnum: 25040, name: 'Zwój Błogosławieństwa', quantity: 1 }, { vnum: 70009, name: 'Szkatułka', quantity: 1 }],
  50: [{ vnum: 25040, name: 'Zwój Błogosławieństwa', quantity: 2 }, { vnum: 70009, name: 'Szkatułka', quantity: 2 }, { vnum: 39004, name: 'Marmur Błogosławieństwa', quantity: 1 }],
  100: [{ vnum: 25040, name: 'Zwój Błogosławieństwa', quantity: 3 }, { vnum: 70009, name: 'Szkatułka', quantity: 3 }, { vnum: 25041, name: 'Magiczny Kamień', quantity: 1 }, { vnum: 39015, name: 'Kamień Kowala', quantity: 1 }]
};

export interface ExplorerGoal {
  id: string;
  title: string;
  description: string;
  category: DiscoveryCategory | 'all';
  progress: number;
  target: number;
  done: boolean;
  /** Tytuł kosmetyczny odblokowywany tym samym progiem (jeśli istnieje). */
  unlocksTitle?: CosmeticTitle;
  /** Jednorazowa nagroda materiałowa progu (25 / 50 / 100%). */
  reward?: readonly AchievementRewardItem[];
  claimed: boolean;
}

/** Progi celów jako procent kategorii — liczby celów wynikają z rozmiaru danych, nie są wpisane na sztywno. */
export const EXPLORER_GOAL_STEPS: readonly number[] = [10, 25, 50, 75, 100];

const GOAL_VERB: Record<DiscoveryCategory | 'all', string> = {
  maps: 'Odwiedź', monsters: 'Pokonaj', bosses: 'Pokonaj', metins: 'Zniszcz', npcs: 'Poznaj', systems: 'Wypróbuj', all: 'Zbierz'
};
const GOAL_NOUN: Record<DiscoveryCategory | 'all', string> = {
  maps: 'map świata', monsters: 'rodzajów potworów', bosses: 'bossów', metins: 'Kamieni Metin', npcs: 'NPC', systems: 'systemów gry', all: 'wpisów Kolekcji Odkrywcy'
};

export function buildExplorerGoals(progress: Partial<Record<DiscoveryCategory | 'all', CategoryProgress>>, claimedIds: readonly string[] = []): ExplorerGoal[] {
  const goals: ExplorerGoal[] = [];
  const labels = Object.fromEntries(DISCOVERY_CATEGORIES.map(row => [row.id, row.label])) as Record<DiscoveryCategory, string>;
  for (const category of [...DISCOVERY_CATEGORIES.map(row => row.id), 'all'] as const) {
    const row = progress[category];
    if (!row || row.total <= 0) continue;
    // Przy małych kategoriach kilka progów daje ten sam cel: zostaje próg z nagrodą/tytułem, zwykłe duplikaty znikają.
    const steps = EXPLORER_GOAL_STEPS.map(step => ({ step, target: Math.max(1, Math.ceil(row.total * step / 100)), title: TITLES.find(t => t.rule.kind === 'collection' && t.rule.category === category && t.rule.percent === step), reward: EXPLORER_GOAL_REWARDS[step] }));
    const special = new Set(steps.filter(entry => entry.reward || entry.title).map(entry => entry.target));
    const seen = new Set<number>();
    for (const { step, target, title, reward } of steps) {
      if (!reward && !title && (special.has(target) || seen.has(target))) continue;
      seen.add(target);
      goals.push({
        id: `${category}-${step}`,
        title: `${category === 'all' ? 'Kolekcja' : labels[category]}: ${step}%`,
        description: `${GOAL_VERB[category]} ${target} z ${row.total} ${GOAL_NOUN[category]}.`,
        category,
        progress: Math.min(row.discovered, target),
        target,
        done: row.discovered >= target,
        unlocksTitle: title,
        reward,
        claimed: claimedIds.includes(`${category}-${step}`)
      });
    }
  }
  return goals;
}

/** Najbliższe nieukończone cele (po jednym z kategorii), do pokazania na górze kolekcji. */
export function nextExplorerGoals(goals: readonly ExplorerGoal[], limit = 3): ExplorerGoal[] {
  const firstOpen = new Map<string, ExplorerGoal>();
  for (const goal of goals) if (!goal.done && !firstOpen.has(goal.category)) firstOpen.set(goal.category, goal);
  return [...firstOpen.values()].sort((a, b) => b.progress / b.target - a.progress / a.target).slice(0, limit);
}

export function claimableExplorerGoals(goals: readonly ExplorerGoal[]): ExplorerGoal[] {
  return goals.filter(goal => goal.done && !goal.claimed && !!goal.reward?.length);
}

/**
 * Odbiór nagrody celu: zwraca przedmioty do dodania i zapis z oznaczonym celem albo `null` (cel nieukończony, bez nagrody,
 * już odebrany). Czysta funkcja — dodanie do plecaka robi wywołujący tą samą ścieżką co nagrody osiągnięć.
 */
export function claimExplorerGoal(character: CharacterSave, goals: readonly ExplorerGoal[], goalId: string): { discovery: NonNullable<CharacterSave['discovery']>; items: AchievementRewardItem[] } | null {
  const goal = goals.find(row => row.id === goalId);
  const claimed = character.discovery?.claimedGoalIds ?? [];
  if (!goal || !goal.done || !goal.reward?.length || claimed.includes(goalId)) return null;
  const base = character.discovery ?? { mobKills: {}, npcIds: [] };
  return { discovery: { ...base, claimedGoalIds: [...claimed, goalId] }, items: goal.reward.map(item => ({ ...item })) };
}
