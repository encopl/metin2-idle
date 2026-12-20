// Stage 18C: tytuły kosmetyczne.
//
// - Wyłącznie kosmetyczne: tytuł to napis przy imieniu postaci. Brak bonusów do DMG, HP, EXP, Yang, dropu i statystyk —
//   żaden moduł silnika nie czyta `titleId`.
// - Nie dublują logiki osiągnięć: tytuł odblokowany osiągnięciem sprawdza tylko `achievements.unlockedIds`
//   (to samo, co ocenia src/game/achievements.ts), a tytuł kolekcji — postęp Kolekcji Odkrywcy (src/game/discovery.ts).
// - Zapis: opcjonalne pole `titleId` postaci (nieindeksowane — schemat Dexie bez zmian). Stare postacie: brak tytułu.
import type { CharacterSave } from '../database/db';
import { ACHIEVEMENTS, syncedAchievementSave } from './achievements';
import type { CategoryProgress, DiscoveryCategory } from './discovery';

export type TitleCategory = 'Odkrywca' | 'Łowca' | 'Pogromca bossów' | 'Kolekcjoner' | 'Mistrz questów' | 'Specjalista systemów';

export const TITLE_CATEGORIES: readonly TitleCategory[] = ['Odkrywca', 'Łowca', 'Pogromca bossów', 'Kolekcjoner', 'Mistrz questów', 'Specjalista systemów'];

export type TitleRule =
  | { kind: 'achievement'; achievementId: string }
  | { kind: 'collection'; category: DiscoveryCategory | 'all'; percent: number };

export interface CosmeticTitle { id: string; name: string; category: TitleCategory; rule: TitleRule }

export const TITLES: readonly CosmeticTitle[] = [
  // Odkrywca — Kolekcja Odkrywcy (mapy i NPC).
  { id: 'wanderer', name: 'Wędrowiec', category: 'Odkrywca', rule: { kind: 'collection', category: 'maps', percent: 10 } },
  { id: 'explorer', name: 'Odkrywca', category: 'Odkrywca', rule: { kind: 'collection', category: 'maps', percent: 50 } },
  { id: 'cartographer', name: 'Kartograf', category: 'Odkrywca', rule: { kind: 'collection', category: 'maps', percent: 100 } },
  { id: 'well-met', name: 'Znany w Wioskach', category: 'Odkrywca', rule: { kind: 'collection', category: 'npcs', percent: 50 } },
  // Łowca — istniejące osiągnięcia zabić i kontraktów + Bestiariusz.
  { id: 'hunter', name: 'Łowca', category: 'Łowca', rule: { kind: 'achievement', achievementId: 'hundred-blades' } },
  { id: 'veteran-hunter', name: 'Postrach Krain', category: 'Łowca', rule: { kind: 'achievement', achievementId: 'five-thousand-blades' } },
  { id: 'mercenary', name: 'Zaufany Najemnik', category: 'Łowca', rule: { kind: 'achievement', achievementId: 'contractor' } },
  { id: 'beast-scholar', name: 'Badacz Bestii', category: 'Łowca', rule: { kind: 'collection', category: 'monsters', percent: 50 } },
  // Pogromca bossów — istniejące osiągnięcia bossów.
  { id: 'boss-slayer', name: 'Pogromca Bossów', category: 'Pogromca bossów', rule: { kind: 'collection', category: 'bosses', percent: 50 } },
  { id: 'tower-lord', name: 'Władca Wieży', category: 'Pogromca bossów', rule: { kind: 'achievement', achievementId: 'demon-tower-master' } },
  { id: 'reaper-bane', name: 'Kat Rozpruwacza', category: 'Pogromca bossów', rule: { kind: 'achievement', achievementId: 'reaper-slayer' } },
  { id: 'dragon-bane', name: 'Pogromca Smoków', category: 'Pogromca bossów', rule: { kind: 'achievement', achievementId: 'beran-slayer' } },
  { id: 'stone-breaker', name: 'Kruszyciel Metinów', category: 'Pogromca bossów', rule: { kind: 'collection', category: 'metins', percent: 50 } },
  // Kolekcjoner — pełne kategorie kolekcji.
  { id: 'bestiary-master', name: 'Znawca Bestiariusza', category: 'Kolekcjoner', rule: { kind: 'collection', category: 'monsters', percent: 100 } },
  { id: 'collector', name: 'Kolekcjoner', category: 'Kolekcjoner', rule: { kind: 'collection', category: 'all', percent: 50 } },
  { id: 'grand-collector', name: 'Wielki Kolekcjoner', category: 'Kolekcjoner', rule: { kind: 'collection', category: 'all', percent: 100 } },
  // Mistrz questów — istniejące osiągnięcia sagi, kampanii i zadań pobocznych.
  { id: 'chronicler', name: 'Kronikarz', category: 'Mistrz questów', rule: { kind: 'achievement', achievementId: 'chronicler' } },
  { id: 'storyteller', name: 'Wędrowiec Opowieści', category: 'Mistrz questów', rule: { kind: 'achievement', achievementId: 'world-walker' } },
  { id: 'campaign-hero', name: 'Bohater Kroniki', category: 'Mistrz questów', rule: { kind: 'achievement', achievementId: 'full-chronicle' } },
  { id: 'saga-keeper', name: 'Strażnik Trzech Sag', category: 'Mistrz questów', rule: { kind: 'achievement', achievementId: 'dragon-awakening' } },
  { id: 'truth-keeper', name: 'Znający Prawdę', category: 'Mistrz questów', rule: { kind: 'achievement', achievementId: 'secret-keeper' } },
  // Specjalista systemów — odkryte systemy gry.
  { id: 'apprentice', name: 'Czeladnik', category: 'Specjalista systemów', rule: { kind: 'collection', category: 'systems', percent: 50 } },
  { id: 'master-of-systems', name: 'Mistrz Rzemiosł', category: 'Specjalista systemów', rule: { kind: 'collection', category: 'systems', percent: 100 } }
];

export function titleForId(id: string | null | undefined): CosmeticTitle | null {
  return TITLES.find(title => title.id === id) ?? null;
}

/** Opis warunku do wyświetlenia (nazwa osiągnięcia pochodzi z listy osiągnięć). */
export function titleRequirement(title: CosmeticTitle, labels: Partial<Record<DiscoveryCategory | 'all', string>> = {}): string {
  if (title.rule.kind === 'achievement') {
    const achievementId = title.rule.achievementId;
    const achievement = ACHIEVEMENTS.find(row => row.id === achievementId);
    return `Osiągnięcie „${achievement?.title ?? achievementId}”`;
  }
  const scope = title.rule.category === 'all' ? 'całej Kolekcji Odkrywcy' : `kategorii ${labels[title.rule.category] ?? title.rule.category}`;
  return `Odkryj ${title.rule.percent}% ${scope}`;
}

export type CollectionProgressMap = Partial<Record<DiscoveryCategory | 'all', CategoryProgress>>;

export function isTitleUnlocked(title: CosmeticTitle, character: CharacterSave, progress: CollectionProgressMap): boolean {
  if (title.rule.kind === 'achievement') return syncedAchievementSave(character).unlockedIds.includes(title.rule.achievementId);
  const row = progress[title.rule.category];
  // Pusta kategoria (dane jeszcze się ładują) nie odblokowuje niczego.
  return !!row && row.total > 0 && row.discovered / row.total * 100 >= title.rule.percent;
}

export function unlockedTitles(character: CharacterSave, progress: CollectionProgressMap): CosmeticTitle[] {
  return TITLES.filter(title => isTitleUnlocked(title, character, progress));
}

/** Odczyt z zapisu/importu: tylko znany identyfikator tytułu, inaczej brak tytułu. */
export function readTitleId(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  return typeof value === 'string' && titleForId(value) ? value : null;
}
