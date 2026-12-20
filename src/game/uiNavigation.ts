// Stage 12: nawigacja UI — 6 głównych zakładek, widoki podrzędne i powiadomienia Pulpitu.
// Czysta logika (bez Reacta), żeby dało się ją testować. Nie zmienia mechaniki gry.
import type { GuidanceTab } from './playerGuidance';
import type { NpcServiceDestination } from './npcInteractions';

export type MainTab = 'pulpit' | 'postac' | 'ekwipunek' | 'walka' | 'npc' | 'wiecej';

export type View =
  | 'pulpit'
  | 'karta' | 'umiejetnosci' | 'kompani' | 'osiagniecia'
  | 'plecak' | 'kamienie' | 'alchemia' | 'wyglad'
  | 'polowanie' | 'bossowie' | 'wieza' | 'wyprawy'
  | 'handlarz' | 'kowal' | 'ewolucje' | 'alchemik' | 'biolog' | 'mieszkancy'
  | 'questy' | 'kolekcja' | 'bestiariusz' | 'swiat' | 'przedmioty' | 'ustawienia';

/** `art` — oryginalna ikona przedmiotu Metin2 zapisana w grze (public/icons/items). */
export const MAIN_TABS: readonly { id: MainTab; label: string; icon: string; art: string }[] = [
  { id: 'pulpit', label: 'Pulpit', icon: '🏠', art: 'icons/items/22000.png' },
  { id: 'postac', label: 'Postać', icon: '♟', art: 'icons/items/12200.png' },
  { id: 'ekwipunek', label: 'Ekwipunek', icon: '🎒', art: 'icons/items/30093.png' },
  { id: 'walka', label: 'Walka', icon: '⚔', art: 'icons/items/00010.png' },
  { id: 'npc', label: 'NPC', icon: '🧙', art: 'icons/items/29101.png' },
  { id: 'wiecej', label: 'Więcej', icon: '☰', art: 'icons/items/27988.png' }
];

/** Widoki podrzędne każdej zakładki; pierwszy jest domyślny. */
export const SUB_VIEWS: Record<MainTab, readonly { id: View; label: string }[]> = {
  pulpit: [{ id: 'pulpit', label: 'Pulpit' }],
  postac: [
    { id: 'karta', label: 'Statystyki' },
    { id: 'umiejetnosci', label: 'Umiejętności' },
    { id: 'kompani', label: 'Kompani i bonusy' },
    { id: 'osiagniecia', label: 'Osiągnięcia' }
  ],
  ekwipunek: [
    { id: 'plecak', label: 'Wyposażenie i plecak' },
    { id: 'kamienie', label: 'Kamienie Duszy' },
    { id: 'alchemia', label: 'Smocza Alchemia' },
    { id: 'wyglad', label: 'Wygląd broni' }
  ],
  walka: [
    { id: 'polowanie', label: 'Polowanie' },
    { id: 'bossowie', label: 'Bossowie' },
    { id: 'wieza', label: 'Wieża Demonów' },
    { id: 'wyprawy', label: 'Wyprawy' }
  ],
  npc: [
    { id: 'handlarz', label: 'Handlarz' },
    { id: 'kowal', label: 'Kowal' },
    { id: 'ewolucje', label: 'Ewolucje' },
    { id: 'alchemik', label: 'Alchemik' },
    { id: 'biolog', label: 'Biolog' },
    { id: 'mieszkancy', label: 'Mieszkańcy świata' }
  ],
  wiecej: [
    { id: 'questy', label: 'Questy' },
    { id: 'kolekcja', label: 'Kolekcja Odkrywcy' },
    { id: 'bestiariusz', label: 'Bestiariusz' },
    { id: 'swiat', label: 'Mapa i świat' },
    { id: 'przedmioty', label: 'Przedmioty' },
    { id: 'ustawienia', label: 'Ustawienia i zapis' }
  ]
};

export function tabForView(view: View): MainTab {
  for (const tab of MAIN_TABS) if (SUB_VIEWS[tab.id].some(row => row.id === view)) return tab.id;
  return 'pulpit';
}

export function defaultViewFor(tab: MainTab): View {
  return SUB_VIEWS[tab][0].id;
}

/** Stare identyfikatory zakładek (prowadzenie gracza „Co dalej?”) → nowe widoki. */
export const VIEW_FOR_GUIDANCE_TAB: Record<GuidanceTab, View> = {
  postac: 'karta',
  wyprawy: 'bossowie',
  wieza: 'wieza',
  ekwipunek: 'plecak',
  alchemia: 'alchemia',
  bestiariusz: 'polowanie',
  questy: 'questy',
  biolog: 'biolog'
};

/** Usługi NPC z rozmowy (Wiki) → widok, w którym usługa jest dostępna. */
export const VIEW_FOR_NPC_DESTINATION: Record<NpcServiceDestination, View> = {
  biolog: 'biolog',
  alchemia: 'alchemik',
  ekwipunek: 'kowal',
  questy: 'questy'
};

export type DashboardAlertTone = 'action' | 'reward' | 'warning';
export type DashboardAlert = {
  id: string;
  text: string;
  view: View;
  actionLabel: string;
  tone: DashboardAlertTone;
  /** Specjalna akcja zamiast samej nawigacji (np. otwarcie podsumowania łupów). */
  special?: 'loot-summary';
};

export type DashboardAlertInput = {
  statusPoints: number;
  /** Punkty umiejętności, które da się teraz rozdać (poziom ≥ 5 i umiejętność poniżej limitu). */
  spendableSkillPoints: number;
  claimableAchievements: number;
  /** Stage 18B: nagrody celów odkrywcy do odebrania. */
  explorerRewards?: number;
  lootSessionUnits: number;
  pendingStoryDecision: boolean;
  storyQuestToAccept: boolean;
  sideQuestToAccept: boolean;
  biologistReady: boolean;
  chestsToOpen: number;
  corsToOpen: number;
  hpPotionThreshold: number;
  hpPotionStock: number;
  autoCombat: boolean;
  /** Postać jest zajęta (wyprawa, walka z bossem): wstrzymana auto walka nie jest wtedy problemem. */
  busy: boolean;
};

const plural = (count: number, one: string, few: string, many: string) => {
  const mod10 = count % 10, mod100 = count % 100;
  if (count === 1) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
};

/** Powiadomienia Pulpitu: każde prowadzi do konkretnej akcji (Stage 12, sekcja 6). */
export function buildDashboardAlerts(input: DashboardAlertInput): DashboardAlert[] {
  const alerts: DashboardAlert[] = [];
  const positive = (value: number) => Number.isFinite(value) && value > 0;
  if (input.pendingStoryDecision) alerts.push({ id: 'story-decision', text: 'Saga czeka na Twoją decyzję fabularną', view: 'questy', actionLabel: 'Questy', tone: 'action' });
  if (positive(input.statusPoints)) alerts.push({ id: 'status-points', text: `${input.statusPoints} ${plural(input.statusPoints, 'punkt statusu', 'punkty statusu', 'punktów statusu')} do rozdania`, view: 'karta', actionLabel: 'Postać', tone: 'action' });
  if (positive(input.spendableSkillPoints)) alerts.push({ id: 'skill-points', text: `${input.spendableSkillPoints} ${plural(input.spendableSkillPoints, 'punkt umiejętności', 'punkty umiejętności', 'punktów umiejętności')} do rozdania`, view: 'umiejetnosci', actionLabel: 'Umiejętności', tone: 'action' });
  if (positive(input.claimableAchievements)) alerts.push({ id: 'achievements', text: `Gotowe nagrody osiągnięć: ${input.claimableAchievements}`, view: 'osiagniecia', actionLabel: 'Osiągnięcia', tone: 'reward' });
  if (positive(input.explorerRewards ?? 0)) alerts.push({ id: 'explorer-goals', text: `Nagrody celów odkrywcy do odebrania: ${input.explorerRewards}`, view: 'kolekcja', actionLabel: 'Kolekcja', tone: 'reward' });
  if (positive(input.lootSessionUnits)) alerts.push({ id: 'loot', text: `Łupy z sesji walki: ${input.lootSessionUnits} szt. do przejrzenia`, view: 'plecak', actionLabel: 'Podsumowanie', tone: 'reward', special: 'loot-summary' });
  if (positive(input.chestsToOpen)) alerts.push({ id: 'chests', text: `Skrzynie do otwarcia: ${input.chestsToOpen}`, view: 'plecak', actionLabel: 'Plecak', tone: 'reward' });
  if (positive(input.corsToOpen)) alerts.push({ id: 'cors', text: `Cor Draconis do otwarcia: ${input.corsToOpen}`, view: 'alchemia', actionLabel: 'Alchemia', tone: 'reward' });
  if (input.biologistReady) alerts.push({ id: 'biologist', text: 'Biolog czeka na kolejny przedmiot', view: 'biolog', actionLabel: 'Biolog', tone: 'action' });
  if (input.storyQuestToAccept) alerts.push({ id: 'story-quest', text: 'Nowa misja sagi do przyjęcia', view: 'questy', actionLabel: 'Questy', tone: 'action' });
  if (input.sideQuestToAccept) alerts.push({ id: 'side-quest', text: 'Nowe zadanie poboczne do przyjęcia', view: 'questy', actionLabel: 'Questy', tone: 'action' });
  if (input.hpPotionThreshold > 0 && input.hpPotionStock <= 0) alerts.push({ id: 'hp-potions', text: 'Brak Czerwonych Mikstur — automatyczne leczenie nie zadziała', view: 'handlarz', actionLabel: 'Handlarz', tone: 'warning' });
  if (!input.autoCombat && !input.busy) alerts.push({ id: 'auto-combat', text: 'Auto walka jest wstrzymana', view: 'polowanie', actionLabel: 'Otwórz walkę', tone: 'warning' });
  return alerts;
}

/** Liczba powiadomień na zakładkę — badge na dolnym pasku. */
export function badgeCounts(alerts: readonly DashboardAlert[]): Record<MainTab, number> {
  const counts: Record<MainTab, number> = { pulpit: 0, postac: 0, ekwipunek: 0, walka: 0, npc: 0, wiecej: 0 };
  for (const alert of alerts) counts[tabForView(alert.view)] += 1;
  return counts;
}

// Stage 15: zakładki wewnątrz Questów (zamiast pięciu paneli jeden pod drugim) i krok długich list.
export type QuestTab = 'saga' | 'poboczne' | 'zlecenia' | 'kampania' | 'archiwum';
export const QUEST_TABS: readonly { id: QuestTab; label: string }[] = [
  { id: 'saga', label: 'Saga' },
  { id: 'poboczne', label: 'Poboczne' },
  { id: 'zlecenia', label: 'Zlecenia' },
  { id: 'kampania', label: 'Kampania' },
  { id: 'archiwum', label: 'Archiwum' }
];
/** Liczba pozycji długiej listy pokazywana od razu i dociągana przyciskiem „Pokaż kolejne”. */
export const LIST_STEP = 20;

/** Powiadomienia Pulpitu przypisane do zakładek Questów. */
export function questTabBadges(alerts: readonly DashboardAlert[]): Partial<Record<QuestTab, number>> {
  const badges: Partial<Record<QuestTab, number>> = {};
  for (const alert of alerts) {
    const tab: QuestTab | null = alert.id === 'story-decision' || alert.id === 'story-quest' ? 'saga' : alert.id === 'side-quest' ? 'poboczne' : null;
    if (tab) badges[tab] = (badges[tab] ?? 0) + 1;
  }
  return badges;
}

/** Bossowie „dla mojego poziomu”: od 20 poziomów niżej do 10 wyżej; trwająca walka zawsze widoczna. */
export function bossFitsLevel(bossLevel: number | null | undefined, characterLevel: number): boolean {
  if (bossLevel === null || bossLevel === undefined) return true;
  return bossLevel >= characterLevel - 20 && bossLevel <= characterLevel + 10;
}
