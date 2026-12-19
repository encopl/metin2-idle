// Stage 14 — lokacje zakładki Walka liczone z danych Wiki + mob_proto + listy bossów (bez danych na sztywno).
// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  buildCombatLocations, dropPreview, groupComposition, empireOfMap, filterLocations, groupLocations, isHuntableMob, levelRangeLabel,
  loadCurrentLocationId, loadLocationFilters, MAX_SELECTED_HUNT_TARGETS, missionsByLocation, resolveCurrentLocation,
  rewardStatusFor, saveCurrentLocationId, saveLocationFilters, toggleHuntSelection, wikiMobNames, DEFAULT_LOCATION_FILTERS,
  type LocationMob, type WikiMapRecord
} from './combatLocations';

const maps: WikiMapRecord[] = JSON.parse(readFileSync('public/data/wiki/maps.json', 'utf8') as string);
const mobs: LocationMob[] = JSON.parse(readFileSync('public/data/proto_mobs.json', 'utf8') as string).records;
const bosses: { id: string; name: string }[] = JSON.parse(readFileSync('public/data/bosses.json', 'utf8') as string);
const mobById = new Map(mobs.map(mob => [mob.id, mob]));
const locations = buildCombatLocations(maps, mobs, bosses);
const byName = (name: string) => locations.find(row => row.name === name)!;

const memoryStore = () => { const data = new Map<string, string>(); return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } }; };

describe('lokacje z Wiki', () => {
  it('odczytuje nazwy z szablonów {{tm|…}} i linków [[…]], pomija pliki', () => {
    expect(wikiMobNames('* {{tm|Dziki Pies}}\n* [[Metin Smutku|x]]\n[[Plik:Mapa.png|250px]]')).toEqual(['Dziki Pies', 'Metin Smutku']);
    expect(wikiMobNames(null)).toEqual([]);
  });
  it('rozpoznaje imperium z pola Wiki lub z opisu mapy (Joan ma w Wiki empire=neutral)', () => {
    expect(empireOfMap(maps.find(m => m.name === 'Joan')!)).toBe('Chunjo');
    expect(empireOfMap(maps.find(m => m.name === 'Bakra')!)).toBe('Jinno');
    expect(empireOfMap(maps.find(m => m.name === 'Dolina Seungryong')!)).toBeNull();
  });
  it('buduje lokacje tylko z map z potworami; wszyscy przeciwnicy istnieją w mob_proto', () => {
    expect(locations.length).toBeGreaterThan(30);
    expect(locations.some(row => row.name === 'Arena Walk')).toBe(false);
    for (const row of locations) for (const id of [...row.monsterIds, ...row.bossIds, ...row.metinIds]) expect(mobById.has(id)).toBe(true);
  });
  it('rozdziela potwory, bossów (Trop) i Metiny (Rozbij) według istniejącej listy bossów', () => {
    const bossIds = new Set(bosses.map(b => Number(b.id)));
    for (const row of locations) {
      for (const id of row.monsterIds) { expect(bossIds.has(id)).toBe(false); expect(isHuntableMob(mobById.get(id)!)).toBe(true); }
      for (const id of row.bossIds) { expect(bossIds.has(id)).toBe(true); expect(mobById.get(id)!.type).toBe('MONSTER'); }
      for (const id of row.metinIds) { expect(bossIds.has(id)).toBe(true); expect(mobById.get(id)!.type).toBe('STONE'); }
    }
    expect(locations.reduce((n, row) => n + row.metinIds.length, 0)).toBeGreaterThan(5);
    expect(locations.reduce((n, row) => n + row.bossIds.length, 0)).toBeGreaterThan(5);
  });
  it('zakres poziomów liczony z potworów; Przylądek ma regułę wejścia od poz. 90 z huntMaps', () => {
    const cape = byName('Przylądek Smoczego Ognia');
    expect(cape.entryLevel).toBe(90);
    expect(cape.minLevel).toBeGreaterThanOrEqual(90);
    expect(levelRangeLabel({ minLevel: 43, maxLevel: 66 })).toBe('Poz. 43–66');
    expect(levelRangeLabel({ minLevel: null, maxLevel: null })).toBe('Poz. —');
  });
  it('mapy bez dopasowanych potworów są oznaczone „Wkrótce” na końcu listy', () => {
    const soon = locations.filter(row => row.comingSoon);
    for (const row of soon) expect(row.monsterIds.length + row.bossIds.length + row.metinIds.length).toBe(0);
    const firstSoon = locations.findIndex(row => row.comingSoon);
    expect(locations.slice(firstSoon).every(row => row.comingSoon)).toBe(true);
  });
  it('zakładka Wioska ma tylko imperia, Wszystkie — imperia i mapy wspólne', () => {
    const village = groupLocations(locations, 'wioska');
    expect(village.map(g => g.title)).toEqual(['Chunjo', 'Jinno', 'Shinsoo']);
    const all = groupLocations(locations, 'wszystkie');
    expect(all.at(-1)!.title).toBe('Mapy wspólne');
    expect(all.reduce((n, g) => n + g.locations.length, 0)).toBe(locations.length);
  });
});

describe('nagrody, misje, filtry, aktualna lokacja', () => {
  it('stan nagród zgodny z regułą 20 poziomów, wyjątkiem Przylądka i poziomem maksymalnym', () => {
    expect(rewardStatusFor(50, { id: 101, level: 1 })).toBe('none');
    expect(rewardStatusFor(50, { id: 101, level: 40 })).toBe('full');
    expect(rewardStatusFor(118, { id: 3501, level: 95 })).toBe('full');
    expect(rewardStatusFor(120, { id: 3501, level: 95 })).toBe('no-exp');
  });
  it('misja trafia do lokacji z celem misji', () => {
    const wolf = byName('Joan').monsterIds[0];
    const missions = missionsByLocation(locations, [{ mobId: wolf, title: 'Test', mobName: 'x' }]);
    expect(missions.get(byName('Joan').id)).toHaveLength(1);
    const filtered = filterLocations(locations, { ...DEFAULT_LOCATION_FILTERS, missionsOnly: true }, 30, missions, mobById);
    expect(filtered.every(row => missions.has(row.id))).toBe(true);
  });
  it('filtr poziomu ukrywa lokacje zablokowane i bez nagród', () => {
    const filtered = filterLocations(locations, { ...DEFAULT_LOCATION_FILTERS, matchLevel: true }, 50, new Map(), mobById);
    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.some(row => row.name === 'Przylądek Smoczego Ognia')).toBe(false);
    expect(filterLocations(locations, { ...DEFAULT_LOCATION_FILTERS, hideComingSoon: true }, 50, new Map(), mobById).some(row => row.comingSoon)).toBe(false);
  });
  it('aktualna lokacja: wybór gracza → lokacja celu polowania → najlepsza dla poziomu', () => {
    const sohan = byName('Góra Sohan');
    expect(resolveCurrentLocation(locations, sohan.id, null, 50)?.id).toBe(sohan.id);
    const capeMob = byName('Przylądek Smoczego Ognia').monsterIds[0];
    expect(resolveCurrentLocation(locations, null, capeMob, 100)?.monsterIds).toContain(capeMob);
    const fallback = resolveCurrentLocation(locations, 'brak', null, 50)!;
    expect(fallback.minLevel!).toBeLessThanOrEqual(50);
  });
});

describe('wybór przeciwników i podgląd dropu', () => {
  it('zaznaczenie do 3 rodzajów; skład grupy zawsze 3 przeciwników', () => {
    expect(MAX_SELECTED_HUNT_TARGETS).toBe(3);
    expect(toggleHuntSelection([], 5)).toEqual([5]);
    expect(toggleHuntSelection([5], 6)).toEqual([5, 6]);
    expect(toggleHuntSelection([5], 5)).toEqual([]);
    expect(toggleHuntSelection([1, 2, 3], 4)).toEqual([1, 2, 3]);
    expect(toggleHuntSelection([5], 6, 1)).toEqual([6]);
    expect(groupComposition(['A'])).toEqual([{ name: 'A', count: 3 }]);
    expect(groupComposition(['A', 'B'])).toEqual([{ name: 'A', count: 2 }, { name: 'B', count: 1 }]);
    expect(groupComposition(['A', 'B', 'C']).map(row => row.count)).toEqual([1, 1, 1]);
    expect(groupComposition([])).toEqual([]);
  });
  it('podgląd dropu zbiera unikalne VNUM-y z tabel potworów', () => {
    const preview = dropPreview([{ id: 1, name: 'A', rank: 'PAWN', type: 'MONSTER', level: 1, hp: 1, damageMin: 1, damageMax: 1, defense: 1, exp: 1, goldMin: 1, goldMax: 1, drops: [{ entries: [{ itemVnum: 10, itemName: 'Miecz' }, { itemVnum: 10, itemName: 'Miecz' }, { itemVnum: 0, itemName: null }] }] }]);
    expect(preview).toEqual([{ vnum: 10, name: 'Miecz' }]);
  });
  it('ustawienia widoku zapisują się na urządzeniu, nie w zapisie postaci', () => {
    const store = memoryStore();
    expect(loadCurrentLocationId(store)).toBeNull();
    saveCurrentLocationId('mw:1', store);
    expect(loadCurrentLocationId(store)).toBe('mw:1');
    saveLocationFilters({ matchLevel: true, missionsOnly: false, hideComingSoon: true }, store);
    expect(loadLocationFilters(store)).toEqual({ matchLevel: true, missionsOnly: false, hideComingSoon: true });
    store.setItem('stones-chronicles:combat-filters', '{zły json');
    expect(loadLocationFilters(store)).toEqual(DEFAULT_LOCATION_FILTERS);
  });
});
