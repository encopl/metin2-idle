// Stage 14: zakładka Walka — lokacje z polskiej Wiki (public/data/wiki/maps.json) połączone z mob_proto i listą bossów.
// Czysta prezentacja: nic tu nie zmienia EXP, dropu, HP, DMG, VNUM-ów ani zapisu Dexie. Lokacje, potwory, bossowie
// i Metiny są wyliczane z istniejących danych — żadna lokacja ani przeciwnik nie jest wpisany na sztywno.
import { HUNT_GROUP_MAX_KINDS, HUNT_GROUP_SIZE, huntGroupSlots, OVERLEVEL_NO_REWARD_GAP } from '../engine/idle';
import { isAtLevelCap } from './expCurve';
import { HUNT_MAPS, mapGrantsRewardsDespiteLevelGap } from './huntMaps';
import { isMobNameUsable } from './mobNames';

export type WikiMapRecord = { id: string; name: string; source_url?: string; normalized?: Record<string, unknown> };

export type LocationMob = {
  id: number; name: string | null; rank: string; type: string; aiFlags?: string | null; level: number | null;
  hp: number | null; damageMin: number | null; damageMax: number | null; defense: number | null; exp: number | null;
  goldMin: number | null; goldMax: number | null;
  drops?: { entries: { itemVnum: number; itemName: string | null }[] }[];
};

export type LocationBoss = { id: string; name: string };

export const EMPIRES = ['Chunjo', 'Jinno', 'Shinsoo'] as const;
export type Empire = typeof EMPIRES[number];
export const SHARED_GROUP = 'Mapy wspólne';

export interface CombatLocation {
  id: string;
  name: string;
  /** Imperium z Wiki (pole `empire` albo pierwsze zdanie opisu mapy); `null` — mapa wspólna. */
  empire: Empire | null;
  /** Zwykłe potwory z kompletnymi statystykami walki (cel polowania). */
  monsterIds: number[];
  /** Bossowie (wyzwania) z listy bossów gry. */
  bossIds: number[];
  /** Kamienie Metin z listy bossów gry. */
  metinIds: number[];
  minLevel: number | null;
  maxLevel: number | null;
  /** Mapa łowiecka z własną regułą wejścia (np. Przylądek Smoczego Ognia od poz. 90). */
  entryLevel: number | null;
  comingSoon: boolean;
  sourceUrl?: string;
}

const norm = (text: string) => text.toLocaleLowerCase('pl').replace(/\s+/g, ' ').trim();

/** Nazwy potworów i Metinów z pól Wiki: `{{tm|Nazwa}}` oraz `[[Nazwa]]` / `[[Nazwa|opis]]` (bez plików i grafik). */
export function wikiMobNames(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw) return [];
  const names: string[] = [];
  for (const match of raw.matchAll(/\{\{tm\|([^}|]+)/g)) names.push(match[1].trim());
  for (const match of raw.matchAll(/\[\[([^\]|]+)/g)) {
    const name = match[1].trim();
    if (!/^(plik|file|grafika|image|kategoria):/i.test(name)) names.push(name);
  }
  return names.filter(Boolean);
}

/** Imperium mapy: pole Wiki albo zdanie typu „pierwsza mapa w imperium Chunjo”. */
export function empireOfMap(record: WikiMapRecord): Empire | null {
  const field = String(record.normalized?.empire ?? '');
  const direct = EMPIRES.find(empire => empire.toLowerCase() === field.toLowerCase());
  if (direct) return direct;
  const info = String(record.normalized?.information_raw ?? '');
  const sentence = info.match(/(pierwsz|drug|trzeci)\p{L}*\s+map\p{L}*\s+(?:w\s+)?(?:imperium\s+|królestwie\s+)?(Chunjo|Jinno|Shinsoo)/iu);
  return sentence ? EMPIRES.find(empire => empire.toLowerCase() === sentence[2].toLowerCase()) ?? null : null;
}

const hasCombatStats = (mob: LocationMob) =>
  [mob.hp, mob.damageMin, mob.damageMax, mob.defense, mob.exp, mob.goldMin, mob.goldMax].every(value => Number.isSafeInteger(value) && (value as number) >= 0) && (mob.hp ?? 0) > 0;

/** Zwykły potwór, którego istniejąca mechanika pozwala wybrać jako cel polowania (bez bossów). */
export function isHuntableMob(mob: LocationMob): boolean {
  return mob.type === 'MONSTER' && mob.rank !== 'BOSS' && mob.rank !== 'KING' && isMobNameUsable(mob.name) && hasCombatStats(mob);
}

/** Buduje listę lokacji z Wiki; pomija mapy bez potworów (areny, instancje, warianty wydarzeń). */
export function buildCombatLocations(maps: readonly WikiMapRecord[], mobs: readonly LocationMob[], bosses: readonly LocationBoss[]): CombatLocation[] {
  const mobsByName = new Map<string, LocationMob[]>();
  for (const mob of mobs) {
    if (!mob.name || (mob.type !== 'MONSTER' && mob.type !== 'STONE')) continue;
    const key = norm(mob.name);
    mobsByName.set(key, [...(mobsByName.get(key) ?? []), mob]);
  }
  const bossIds = new Set(bosses.map(boss => Number(boss.id)));
  const entryByName = new Map(HUNT_MAPS.map(map => [norm(map.name), map.minLevel]));
  const rows: CombatLocation[] = [];
  const seen = new Set<string>();
  for (const record of maps) {
    if (!record?.name || seen.has(record.id)) continue;
    seen.add(record.id);
    const names = [...wikiMobNames(record.normalized?.monsters_raw), ...wikiMobNames(record.normalized?.metins_raw)];
    const matched = new Map<number, LocationMob>();
    for (const name of names) for (const mob of mobsByName.get(norm(name)) ?? []) matched.set(mob.id, mob);
    const list = [...matched.values()];
    const monsters = list.filter(mob => !bossIds.has(mob.id) && isHuntableMob(mob));
    const bossesHere = list.filter(mob => bossIds.has(mob.id) && mob.type === 'MONSTER');
    const metins = list.filter(mob => bossIds.has(mob.id) && mob.type === 'STONE');
    const comingSoon = !monsters.length && !bossesHere.length && !metins.length;
    // Mapy bez żadnego potwora w Wiki (areny, wydarzenia) i warianty instancji bez dopasowań nie są lokacjami walki.
    if (comingSoon && (!names.length || /\(/.test(record.name))) continue;
    const levels = (monsters.length ? monsters : list).map(mob => mob.level).filter((level): level is number => Number.isSafeInteger(level) && (level as number) > 0);
    const byLevel = (a: LocationMob, b: LocationMob) => (a.level ?? 0) - (b.level ?? 0) || a.id - b.id;
    rows.push({
      id: record.id,
      name: record.name,
      empire: empireOfMap(record),
      monsterIds: monsters.sort(byLevel).map(mob => mob.id),
      bossIds: bossesHere.sort(byLevel).map(mob => mob.id),
      metinIds: metins.sort(byLevel).map(mob => mob.id),
      minLevel: levels.length ? Math.min(...levels) : null,
      maxLevel: levels.length ? Math.max(...levels) : null,
      entryLevel: entryByName.get(norm(record.name)) ?? null,
      comingSoon,
      sourceUrl: record.source_url
    });
  }
  return rows.sort((a, b) => Number(a.comingSoon) - Number(b.comingSoon) || (a.minLevel ?? 999) - (b.minLevel ?? 999) || a.name.localeCompare(b.name, 'pl'));
}

export function levelRangeLabel(location: Pick<CombatLocation, 'minLevel' | 'maxLevel'>): string {
  if (location.minLevel === null || location.maxLevel === null) return 'Poz. —';
  return location.minLevel === location.maxLevel ? `Poz. ${location.minLevel}` : `Poz. ${location.minLevel}–${location.maxLevel}`;
}

export type LocationTab = 'obecna' | 'wioska' | 'wszystkie';
export const LOCATION_TABS: readonly { id: LocationTab; label: string }[] = [
  { id: 'obecna', label: 'Obecna' }, { id: 'wioska', label: 'Wioska' }, { id: 'wszystkie', label: 'Wszystkie' }
];

export interface LocationFilters { matchLevel: boolean; missionsOnly: boolean; hideComingSoon: boolean }
export const DEFAULT_LOCATION_FILTERS: LocationFilters = { matchLevel: false, missionsOnly: false, hideComingSoon: true };

export type LocationGroup = { title: string; locations: CombatLocation[] };

/** Grupy listy: imperia (wioski) i mapy wspólne — jak w zakładce „Wszystkie”. */
export function groupLocations(locations: readonly CombatLocation[], tab: Exclude<LocationTab, 'obecna'>): LocationGroup[] {
  const groups: LocationGroup[] = EMPIRES.map(empire => ({ title: empire, locations: locations.filter(row => row.empire === empire) }));
  if (tab === 'wszystkie') groups.push({ title: SHARED_GROUP, locations: locations.filter(row => row.empire === null) });
  return groups.filter(group => group.locations.length > 0);
}

export type RewardStatus = 'full' | 'no-exp' | 'none';

/** Stan nagród za potwora wg istniejących zasad silnika: różnica 20 poz., wyjątek mapy, poziom maksymalny. */
export function rewardStatusFor(characterLevel: number, mob: Pick<LocationMob, 'id' | 'level'>): RewardStatus {
  const gap = mob.level === null || mob.level === undefined ? null : characterLevel - mob.level;
  if (gap !== null && gap >= OVERLEVEL_NO_REWARD_GAP && !mapGrantsRewardsDespiteLevelGap(characterLevel, mob.id)) return 'none';
  return isAtLevelCap(characterLevel) ? 'no-exp' : 'full';
}

export const REWARD_STATUS_LABEL: Record<RewardStatus, string> = {
  full: 'EXP · Yang · Drop',
  'no-exp': 'Yang · Drop (poziom maks.)',
  none: `Bez nagród (różnica ≥ ${OVERLEVEL_NO_REWARD_GAP} poz.)`
};

export type LocationMission = { mobId: number; title: string; mobName: string };

/** Misje (saga, poboczne, zlecenia) przypięte do lokacji, w których występuje ich cel. */
export function missionsByLocation(locations: readonly CombatLocation[], missions: readonly LocationMission[]): Map<string, LocationMission[]> {
  const result = new Map<string, LocationMission[]>();
  for (const location of locations) {
    const ids = new Set([...location.monsterIds, ...location.bossIds, ...location.metinIds]);
    const here = missions.filter(mission => ids.has(mission.mobId));
    if (here.length) result.set(location.id, here);
  }
  return result;
}

export function filterLocations(locations: readonly CombatLocation[], filters: LocationFilters, characterLevel: number, missions: ReadonlyMap<string, unknown>, mobById: ReadonlyMap<number, LocationMob>): CombatLocation[] {
  return locations.filter(location => {
    if (filters.hideComingSoon && location.comingSoon) return false;
    if (filters.missionsOnly && !missions.has(location.id)) return false;
    if (filters.matchLevel) {
      if (location.entryLevel !== null && characterLevel < location.entryLevel) return false;
      const fits = location.monsterIds.some(id => {
        const mob = mobById.get(id);
        return !!mob && (mob.level ?? 0) <= characterLevel + 10 && rewardStatusFor(characterLevel, mob) !== 'none';
      });
      if (!fits) return false;
    }
    return true;
  });
}

/** Aktualna lokacja: wybrana przez gracza → zawierająca bieżący cel polowania → najlepsza dla poziomu. */
export function resolveCurrentLocation(locations: readonly CombatLocation[], storedId: string | null, targetMobId: number | null | undefined, characterLevel: number): CombatLocation | null {
  const active = locations.filter(row => !row.comingSoon);
  const stored = storedId ? active.find(row => row.id === storedId) : undefined;
  if (stored) return stored;
  if (targetMobId !== null && targetMobId !== undefined) {
    const withTarget = active.filter(row => row.monsterIds.includes(targetMobId) || row.metinIds.includes(targetMobId) || row.bossIds.includes(targetMobId));
    if (withTarget.length) return withTarget.reduce((best, row) => Math.abs((row.minLevel ?? 0) - characterLevel) < Math.abs((best.minLevel ?? 0) - characterLevel) ? row : best);
  }
  const reachable = active.filter(row => row.monsterIds.length && (row.entryLevel === null || characterLevel >= row.entryLevel) && (row.minLevel ?? 0) <= characterLevel);
  return reachable.length ? reachable.reduce((best, row) => (row.minLevel ?? 0) > (best.minLevel ?? 0) ? row : best) : active[0] ?? null;
}

/** Do 3 rodzajów przeciwników; w walce zawsze grupa 3 przeciwników (decyzja właściciela 19.12.2026). */
export const MAX_SELECTED_HUNT_TARGETS = HUNT_GROUP_MAX_KINDS;

/** Skład grupy dla zaznaczonych rodzajów, np. [A, B] → „2× A, 1× B”. */
export function groupComposition(names: readonly string[]): { name: string; count: number }[] {
  if (!names.length) return [];
  const counts = new Map<string, number>();
  for (const slot of huntGroupSlots(names.length)) counts.set(names[slot], (counts.get(names[slot]) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count }));
}
export { HUNT_GROUP_SIZE };

export function toggleHuntSelection(selected: readonly number[], mobId: number, max = MAX_SELECTED_HUNT_TARGETS): number[] {
  if (selected.includes(mobId)) return selected.filter(id => id !== mobId);
  if (max <= 1) return [mobId];
  return selected.length >= max ? [...selected] : [...selected, mobId];
}

/** Unikalne przedmioty z tabel dropu zaznaczonych potworów (podgląd — logika dropu zostaje w silniku). */
export function dropPreview(mobs: readonly LocationMob[]): { vnum: number; name: string }[] {
  const seen = new Map<number, string>();
  for (const mob of mobs) for (const group of mob.drops ?? []) for (const entry of group.entries ?? []) {
    if (Number.isSafeInteger(entry.itemVnum) && entry.itemVnum > 0 && !seen.has(entry.itemVnum)) seen.set(entry.itemVnum, entry.itemName ?? `Przedmiot ${entry.itemVnum}`);
  }
  return [...seen].map(([vnum, name]) => ({ vnum, name }));
}

// Ustawienia widoku (urządzenie, nie zapis postaci) — tak jak sortowanie i blokady plecaka.
type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
const storage = (): StorageLike | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };
const LOCATION_KEY = 'stones-chronicles:combat-location';
const FILTERS_KEY = 'stones-chronicles:combat-filters';

export function loadCurrentLocationId(store: StorageLike | null = storage()): string | null {
  try { return store?.getItem(LOCATION_KEY) || null; } catch { return null; }
}
export function saveCurrentLocationId(id: string, store: StorageLike | null = storage()): void {
  try { store?.setItem(LOCATION_KEY, id); } catch { /* tryb prywatny Safari */ }
}
export function loadLocationFilters(store: StorageLike | null = storage()): LocationFilters {
  try {
    const parsed = JSON.parse(store?.getItem(FILTERS_KEY) ?? 'null') as Partial<LocationFilters> | null;
    return { ...DEFAULT_LOCATION_FILTERS, ...Object.fromEntries(Object.entries(parsed ?? {}).filter(([key, value]) => key in DEFAULT_LOCATION_FILTERS && typeof value === 'boolean')) };
  } catch { return { ...DEFAULT_LOCATION_FILTERS }; }
}
export function saveLocationFilters(filters: LocationFilters, store: StorageLike | null = storage()): void {
  try { store?.setItem(FILTERS_KEY, JSON.stringify(filters)); } catch { /* tryb prywatny Safari */ }
}
