// Stage 18B: długoterminowe cele odkrywcy.
//
// Cele są liczone z Kolekcji Odkrywcy (src/game/discovery.ts) i istniejących licznika questów — bez nowych zapisów.
// Nie przyznają EXP, Yang ani przedmiotów: nagrody za te cele wymagają decyzji właściciela (propozycja w raporcie
// docs/stage-18-world-progression-2026-12.md). Jedyną „nagrodą” jest kosmetyczny tytuł z src/game/titles.ts.
import { DISCOVERY_CATEGORIES, type CategoryProgress, type DiscoveryCategory } from './discovery';
import { TITLES, type CosmeticTitle } from './titles';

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
}

/** Progi celów jako procent kategorii — liczby celów wynikają z rozmiaru danych, nie są wpisane na sztywno. */
export const EXPLORER_GOAL_STEPS: readonly number[] = [10, 25, 50, 75, 100];

const GOAL_VERB: Record<DiscoveryCategory | 'all', string> = {
  maps: 'Odwiedź', monsters: 'Pokonaj', bosses: 'Pokonaj', metins: 'Zniszcz', npcs: 'Poznaj', systems: 'Wypróbuj', all: 'Zbierz'
};
const GOAL_NOUN: Record<DiscoveryCategory | 'all', string> = {
  maps: 'map świata', monsters: 'rodzajów potworów', bosses: 'bossów', metins: 'Kamieni Metin', npcs: 'NPC', systems: 'systemów gry', all: 'wpisów Kolekcji Odkrywcy'
};

export function buildExplorerGoals(progress: Partial<Record<DiscoveryCategory | 'all', CategoryProgress>>): ExplorerGoal[] {
  const goals: ExplorerGoal[] = [];
  const labels = Object.fromEntries(DISCOVERY_CATEGORIES.map(row => [row.id, row.label])) as Record<DiscoveryCategory, string>;
  for (const category of [...DISCOVERY_CATEGORIES.map(row => row.id), 'all'] as const) {
    const row = progress[category];
    if (!row || row.total <= 0) continue;
    const seen = new Set<number>();
    for (const step of EXPLORER_GOAL_STEPS) {
      const target = Math.max(1, Math.ceil(row.total * step / 100));
      if (seen.has(target)) continue;
      seen.add(target);
      const title = TITLES.find(t => t.rule.kind === 'collection' && t.rule.category === category && t.rule.percent === step);
      goals.push({
        id: `${category}-${step}`,
        title: `${category === 'all' ? 'Kolekcja' : labels[category]}: ${step}%`,
        description: `${GOAL_VERB[category]} ${target} z ${row.total} ${GOAL_NOUN[category]}.`,
        category,
        progress: Math.min(row.discovered, target),
        target,
        done: row.discovered >= target,
        unlocksTitle: title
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
