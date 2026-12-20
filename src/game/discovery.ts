// Stage 18A: Kolekcja Odkrywcy — odkrycia świata liczone z istniejących danych gry.
//
// Zasady (handoff Stage 18):
// - Żadna lista map, potworów, bossów, Metinów ani NPC nie jest tu wpisana na sztywno: wszystko pochodzi z lokacji Walki
//   (buildCombatLocations: polska Wiki + mob_proto), listy bossów gry i katalogu NPC z Wiki.
// - Moduł jest czysty: nie zmienia walki, dropu, EXP, Yang ani balansu i nie przyznaje żadnych nagród.
// - Jedyny nowy zapis to opcjonalne pole `discovery` postaci (liczniki pokonanych zwykłych potworów i odwiedzeni NPC).
//   Pole nie jest indeksowane, więc schemat Dexie się nie zmienia; stare zapisy bez pola działają jak dotąd.
//   Bossowie i Metiny korzystają z istniejącego `bossVictories`.
import type { CharacterSave } from '../database/db';
import type { CombatLocation, WikiMapRecord } from './combatLocations';
import { wikiMobNames } from './combatLocations';

export interface DiscoverySave {
  /** VNUM zwykłego potwora → liczba pokonań (zapisywane od Stage 18). */
  mobKills: Record<string, number>;
  /** NPC z Wiki, z którymi gracz rozmawiał (identyfikatory rekordów Wiki). */
  npcIds: string[];
  /** Stage 18B: odebrane nagrody celów odkrywcy (decyzja właściciela 20.12.2026). */
  claimedGoalIds?: string[];
  /**
   * Procent całej Kolekcji Odkrywcy (0–100) zapamiętany przez widok gry po wczytaniu danych świata. Silnik nie ma
   * katalogów map i NPC, więc osiągnięcia kolekcji czytają tę wartość (decyzja właściciela 20.12.2026).
   */
  collectionPercent?: number;
}

export const MAX_TRACKED_MOBS = 5000;
export const MAX_TRACKED_NPCS = 2000;

export const emptyDiscoverySave = (): DiscoverySave => ({ mobKills: {}, npcIds: [] });

/** Zapisuje pokonanie potwora. Czysta funkcja; nieznany/niepoprawny VNUM nie zmienia zapisu. */
export function recordMobKill(save: DiscoverySave | undefined, mobId: number | null | undefined): DiscoverySave | undefined {
  if (!Number.isSafeInteger(mobId) || (mobId as number) <= 0) return save;
  const state = save ?? emptyDiscoverySave();
  const key = String(mobId);
  const previous = state.mobKills[key] ?? 0;
  if (previous === 0 && Object.keys(state.mobKills).length >= MAX_TRACKED_MOBS) return state;
  return { ...state, mobKills: { ...state.mobKills, [key]: Math.min(Number.MAX_SAFE_INTEGER, previous + 1) } };
}

/** Zapisuje rozmowę z NPC (idempotentnie). */
export function recordNpcVisit(save: DiscoverySave | undefined, npcId: string | null | undefined): DiscoverySave | undefined {
  if (typeof npcId !== 'string' || !npcId.trim() || npcId.length > 200) return save;
  const state = save ?? emptyDiscoverySave();
  if (state.npcIds.includes(npcId) || state.npcIds.length >= MAX_TRACKED_NPCS) return state;
  return { ...state, npcIds: [...state.npcIds, npcId] };
}

/** Odczyt z zapisu/importu: brak pola → `undefined` (stary zapis), błędne wpisy są pomijane. */
export function readDiscoverySave(value: unknown): DiscoverySave | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const kills: Record<string, number> = {};
  if (raw.mobKills && typeof raw.mobKills === 'object' && !Array.isArray(raw.mobKills)) {
    for (const [key, count] of Object.entries(raw.mobKills as Record<string, unknown>)) {
      if (Object.keys(kills).length >= MAX_TRACKED_MOBS) break;
      if (!/^\d{1,9}$/.test(key) || Number(key) <= 0) continue;
      if (!Number.isSafeInteger(count) || (count as number) <= 0) continue;
      kills[key] = count as number;
    }
  }
  const npcIds = Array.isArray(raw.npcIds)
    ? [...new Set(raw.npcIds.filter((id): id is string => typeof id === 'string' && !!id.trim() && id.length <= 200))].slice(0, MAX_TRACKED_NPCS)
    : [];
  const claimedGoalIds = Array.isArray(raw.claimedGoalIds)
    ? [...new Set(raw.claimedGoalIds.filter((id): id is string => typeof id === 'string' && /^[a-z]+-\d{1,3}$/.test(id)))].slice(0, 200)
    : [];
  const collectionPercent = Number.isSafeInteger(raw.collectionPercent) && (raw.collectionPercent as number) >= 0 && (raw.collectionPercent as number) <= 100 ? raw.collectionPercent as number : undefined;
  return { mobKills: kills, npcIds, ...(claimedGoalIds.length ? { claimedGoalIds } : {}), ...(collectionPercent !== undefined ? { collectionPercent } : {}) };
}

export type DiscoveryCategory = 'maps' | 'monsters' | 'bosses' | 'metins' | 'npcs' | 'systems';

export const DISCOVERY_CATEGORIES: readonly { id: DiscoveryCategory; label: string }[] = [
  { id: 'maps', label: 'Mapy' },
  { id: 'monsters', label: 'Potwory' },
  { id: 'bosses', label: 'Bossowie' },
  { id: 'metins', label: 'Metiny' },
  { id: 'npcs', label: 'NPC' },
  { id: 'systems', label: 'Systemy' }
];

/** Minimalny opis potwora z mob_proto potrzebny kolekcji. */
export interface DiscoveryMob { id: number; name: string | null; type: string; rank?: string; level: number | null }
export interface DiscoveryBoss { id: string; name: string; level?: number | null }

/** Widok gry, do którego prowadzi wpis kolekcji (identyfikatory z uiNavigation). */
export type DiscoveryLink = 'polowanie' | 'bossowie' | 'bestiariusz' | 'mieszkancy' | 'wieza' | 'kowal' | 'kamienie' | 'alchemia' | 'biolog' | 'kompani' | 'wyglad' | 'questy' | 'osiagniecia';

export interface DiscoveryEntry {
  id: string;
  category: DiscoveryCategory;
  name: string;
  description: string;
  discovered: boolean;
  level: number | null;
  /** Liczba pokonań (potwory, bossowie, Metiny), jeśli gra ją zapisuje. */
  count: number | null;
  /** Oryginalna grafika: portret z public/art (mobs/npcs/maps) albo ikona przedmiotu. */
  art: { kind: 'mobs' | 'npcs' | 'maps'; name: string } | { vnum: number };
  link: DiscoveryLink;
  /** Lokacje, w których występuje przeciwnik / NPC (nazwy map). */
  places: string[];
}

export interface DiscoveryInput {
  character: CharacterSave;
  locations: readonly CombatLocation[];
  mobs: readonly DiscoveryMob[];
  bosses: readonly DiscoveryBoss[];
  maps: readonly WikiMapRecord[];
  npcs: readonly WikiMapRecord[];
}

const norm = (text: string) => text.toLocaleLowerCase('pl').replace(/\s+/g, ' ').trim();

/** Pokonania potwora: licznik Stage 18 + zwycięstwa z systemu bossów (Metiny wybierane jako cel polowania lub boss). */
export function defeatsOf(character: CharacterSave, mobId: number): number {
  const kills = character.discovery?.mobKills[String(mobId)] ?? 0;
  const victories = character.bossVictories?.[String(mobId)] ?? 0;
  return kills + victories;
}

/**
 * VNUM-y potworów z ukończonych zleceń łowieckich (id `hunt-<VNUM>-tier-<n>`). Zlecenie wymaga pokonań, więc potwór był
 * pokonany także przed Stage 18 — stare postacie odzyskują te odkrycia bez nowego zapisu (decyzja właściciela 20.12.2026).
 */
export function huntContractMobIds(character: Pick<CharacterSave, 'huntQuests'>): Set<number> {
  const ids = new Set<number>();
  for (const id of character.huntQuests?.completedIds ?? []) {
    const match = /^hunt-(\d+)-tier-\d+$/.exec(id);
    if (match) ids.add(Number(match[1]));
  }
  return ids;
}

/** Potwór jest odkryty po pierwszym pokonaniu, ukończonym zleceniu na niego albo gdy jest obecnym celem polowania. */
export function isMobDiscovered(character: CharacterSave, mobId: number): boolean {
  if (defeatsOf(character, mobId) > 0) return true;
  if (huntContractMobIds(character).has(mobId)) return true;
  if (character.targetMob?.id === mobId) return true;
  return !!character.huntGroup?.targets.some(target => target.id === mobId);
}

/** Systemy gry: każdy ma warunek odczytany z istniejącego zapisu (bez nowych liczników). */
export interface GameSystemDefinition { id: string; name: string; description: string; link: DiscoveryLink; artVnum: number; used: (c: CharacterSave) => boolean }

const anyRefined = (c: CharacterSave) => Object.values(c.equipment ?? {}).some(item => (item?.refineLevel ?? 0) > 0) || c.inventory.some(item => (item.refineLevel ?? 0) > 0);
const anySocket = (c: CharacterSave) => Object.values(c.equipment ?? {}).some(item => (item?.sockets?.length ?? 0) > 0) || c.inventory.some(item => (item.sockets?.length ?? 0) > 0);

/**
 * Systemy już istniejące w grze. Ikony to oryginalne ikony przedmiotów Metin2 zapisane w public/icons/items
 * (te same VNUM-y, których gra używa w zakładkach i alertach).
 */
export const GAME_SYSTEMS: readonly GameSystemDefinition[] = [
  { id: 'hunting', name: 'Polowanie', description: 'Automatyczna walka z grupą potworów wybranej lokacji.', link: 'polowanie', artVnum: 10, used: c => c.kills > 0 },
  { id: 'bosses', name: 'Walki z bossami', description: 'Wyzwania bossów i Kamieni Metin z cooldownem po zwycięstwie.', link: 'bossowie', artVnum: 30300, used: c => Object.values(c.bossVictories ?? {}).some(count => count > 0) },
  { id: 'demon-tower', name: 'Wieża Demonów', description: 'Dziewięć pięter z Królem Demonów i Umarłym Rozpruwaczem.', link: 'wieza', artVnum: 30300, used: c => (c.demonTower?.completedRuns ?? 0) > 0 || (c.demonTower?.status ?? 'idle') !== 'idle' },
  { id: 'refinement', name: 'Ulepszanie u Kowala', description: 'Ulepszanie przedmiotów od +0 do +9.', link: 'kowal', artVnum: 25040, used: anyRefined },
  { id: 'soul-stones', name: 'Kamienie Duszy', description: 'Osadzanie kamieni w broni i zbroi.', link: 'kamienie', artVnum: 28030, used: anySocket },
  { id: 'dragon-alchemy', name: 'Smocza Alchemia', description: 'Kamienie Smoczej Duszy w kole alchemii.', link: 'alchemia', artVnum: 50255, used: c => Object.keys(c.alchemy?.equippedStoneIds ?? {}).length > 0 },
  { id: 'biologist', name: 'Biolog', description: 'Badania Biologa z trwałymi bonusami.', link: 'biolog', artVnum: 30006, used: c => (c.biologist?.acceptedCount ?? 0) > 0 || (c.biologist?.completedTaskIds.length ?? 0) > 0 },
  { id: 'companions', name: 'Kompani', description: 'Aktywny towarzysz walki.', link: 'kompani', artVnum: 53001, used: c => !!c.activeCompanionId },
  { id: 'weapon-skins', name: 'Wygląd broni', description: 'Kosmetyczne nakładki broni za osiągnięcia.', link: 'wyglad', artVnum: 10, used: c => !!c.weaponSkinId },
  { id: 'saga', name: 'Saga', description: 'Główna opowieść i decyzje fabularne.', link: 'questy', artVnum: 50629, used: c => (c.storyQuests?.completedIds.length ?? 0) > 0 || !!c.storyQuests?.activeQuestId },
  { id: 'side-quests', name: 'Zadania poboczne', description: 'Historie mieszkańców świata.', link: 'questy', artVnum: 50629, used: c => (c.sideQuests?.completedIds.length ?? 0) > 0 || !!c.sideQuests?.activeQuestId },
  { id: 'hunt-contracts', name: 'Zlecenia łowieckie', description: 'Kontrakty na pokonanie wybranych potworów.', link: 'questy', artVnum: 39008, used: c => (c.huntQuests?.completedIds.length ?? 0) > 0 || !!c.huntQuests?.active },
  { id: 'campaign', name: 'Kampania', description: 'Rozdziały kampanii odblokowywane poziomem.', link: 'questy', artVnum: 50629, used: c => (c.campaign?.completedChapterIds.length ?? 0) > 0 || !!c.campaign?.activeChapterId },
  { id: 'achievements', name: 'Osiągnięcia', description: 'Cele z nagrodami za postęp postaci.', link: 'osiagniecia', artVnum: 70009, used: c => (c.achievements?.claimedIds.length ?? 0) > 0 }
];

/** Kolekcja Odkrywcy — wpisy wszystkich kategorii, posortowane według poziomu. */
export function buildDiscoveryCollection(input: DiscoveryInput): Record<DiscoveryCategory, DiscoveryEntry[]> {
  const { character, locations, mobs, bosses, maps, npcs } = input;
  const mobById = new Map(mobs.map(mob => [mob.id, mob]));
  const placesByMob = new Map<number, string[]>();
  for (const location of locations) {
    if (location.comingSoon) continue;
    for (const id of [...location.monsterIds, ...location.bossIds, ...location.metinIds]) placesByMob.set(id, [...(placesByMob.get(id) ?? []), location.name]);
  }

  const monsterIds = new Set<number>();
  for (const location of locations) for (const id of location.monsterIds) monsterIds.add(id);
  const monsters: DiscoveryEntry[] = [...monsterIds].map(id => mobById.get(id)).filter((mob): mob is DiscoveryMob => !!mob && !!mob.name).map(mob => ({
    id: `mob-${mob.id}`, category: 'monsters', name: mob.name!, level: mob.level,
    description: `Potwór · poziom ${mob.level ?? '—'} · VNUM ${mob.id}`,
    discovered: isMobDiscovered(character, mob.id), count: defeatsOf(character, mob.id),
    art: { kind: 'mobs', name: mob.name! }, link: 'bestiariusz', places: placesByMob.get(mob.id) ?? []
  }));

  const bossEntries: DiscoveryEntry[] = [];
  const metinEntries: DiscoveryEntry[] = [];
  for (const boss of bosses) {
    const id = Number(boss.id);
    const mob = mobById.get(id);
    if (!mob || (mob.type !== 'MONSTER' && mob.type !== 'STONE')) continue;
    const metin = mob.type === 'STONE';
    const entry: DiscoveryEntry = {
      id: `${metin ? 'metin' : 'boss'}-${id}`, category: metin ? 'metins' : 'bosses', name: boss.name, level: mob.level ?? boss.level ?? null,
      description: `${metin ? 'Kamień Metin' : 'Boss'} · poziom ${mob.level ?? boss.level ?? '—'} · VNUM ${id}`,
      discovered: isMobDiscovered(character, id), count: defeatsOf(character, id),
      art: { kind: 'mobs', name: boss.name }, link: metin ? 'polowanie' : 'bossowie', places: placesByMob.get(id) ?? []
    };
    (metin ? metinEntries : bossEntries).push(entry);
  }

  const discoveredMobIds = new Set<number>();
  for (const entry of [...monsters, ...bossEntries, ...metinEntries]) if (entry.discovered) discoveredMobIds.add(Number(entry.id.split('-')[1]));
  const mapEntries: DiscoveryEntry[] = locations.filter(location => !location.comingSoon).map(location => {
    const ids = [...location.monsterIds, ...location.bossIds, ...location.metinIds];
    const found = ids.filter(id => discoveredMobIds.has(id)).length;
    return {
      id: `map-${location.id}`, category: 'maps', name: location.name, level: location.minLevel,
      description: `${location.empire ?? 'Mapa wspólna'} · ${location.minLevel === null ? 'poziom —' : location.minLevel === location.maxLevel ? `poziom ${location.minLevel}` : `poziom ${location.minLevel}–${location.maxLevel}`} · odkryci przeciwnicy ${found}/${ids.length}`,
      discovered: found > 0, count: null, art: { kind: 'maps', name: location.name }, link: 'polowanie', places: []
    };
  });

  // NPC: rozmowa z NPC albo obecność NPC na odkrytej mapie (pole „NPC” mapy w Wiki).
  const discoveredMapNames = new Set(mapEntries.filter(row => row.discovered).map(row => norm(row.name)));
  const npcPlaces = new Map<string, string[]>();
  for (const map of maps) for (const name of wikiMobNames(map.normalized?.npcs_raw)) npcPlaces.set(norm(name), [...(npcPlaces.get(norm(name)) ?? []), map.name]);
  const visited = new Set(character.discovery?.npcIds ?? []);
  const seenNpc = new Set<string>();
  const npcEntries: DiscoveryEntry[] = npcs.filter(npc => npc?.name && !seenNpc.has(norm(npc.name)) && seenNpc.add(norm(npc.name))).map(npc => {
    const places = npcPlaces.get(norm(npc.name)) ?? [];
    return {
      id: `npc-${npc.id}`, category: 'npcs', name: npc.name, level: null,
      description: places.length ? `NPC · ${places.slice(0, 3).join(', ')}` : 'NPC',
      discovered: visited.has(npc.id) || places.some(place => discoveredMapNames.has(norm(place))),
      count: null, art: { kind: 'npcs', name: npc.name }, link: 'mieszkancy', places
    };
  });

  const systems: DiscoveryEntry[] = GAME_SYSTEMS.map(system => ({
    id: `system-${system.id}`, category: 'systems', name: system.name, description: system.description, level: null,
    discovered: system.used(character), count: null, art: { vnum: system.artVnum }, link: system.link, places: []
  }));

  const byLevel = (a: DiscoveryEntry, b: DiscoveryEntry) => (a.level ?? 999) - (b.level ?? 999) || a.name.localeCompare(b.name, 'pl');
  return {
    maps: mapEntries.sort(byLevel),
    monsters: monsters.sort(byLevel),
    bosses: bossEntries.sort(byLevel),
    metins: metinEntries.sort(byLevel),
    npcs: npcEntries.sort((a, b) => Number(b.discovered) - Number(a.discovered) || a.name.localeCompare(b.name, 'pl')),
    systems
  };
}

export interface CategoryProgress { discovered: number; total: number; percent: number }

export function categoryProgress(entries: readonly DiscoveryEntry[]): CategoryProgress {
  const discovered = entries.filter(row => row.discovered).length;
  return { discovered, total: entries.length, percent: entries.length ? Math.floor(discovered / entries.length * 100) : 0 };
}

export function collectionProgress(collection: Record<DiscoveryCategory, DiscoveryEntry[]>): Record<DiscoveryCategory | 'all', CategoryProgress> {
  const result = {} as Record<DiscoveryCategory | 'all', CategoryProgress>;
  for (const { id } of DISCOVERY_CATEGORIES) result[id] = categoryProgress(collection[id]);
  result.all = categoryProgress(DISCOVERY_CATEGORIES.flatMap(({ id }) => collection[id]));
  return result;
}
