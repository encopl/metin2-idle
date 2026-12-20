// Stage 18D: Bestiariusz 2.0 — filtry i klasyfikacja wpisów istniejącego Bestiariusza (mob_proto).
// Czysta logika widoku: nie zmienia statystyk, dropu ani walki. Rodzaj wpisu wynika z mob_proto i listy bossów gry,
// mapa — z lokacji Walki (buildCombatLocations), status odkrycia — z Kolekcji Odkrywcy.
import type { CharacterSave } from '../database/db';
import type { CombatLocation } from './combatLocations';
import { isMobDiscovered } from './discovery';

export type BestiaryKind = 'monster' | 'boss' | 'metin' | 'other';
export type BestiaryKindFilter = 'all' | Exclude<BestiaryKind, 'other'>;
export type BestiaryLevelBand = 'all' | 'mine' | '1-29' | '30-59' | '60-89' | '90-120';
export type BestiaryStatus = 'all' | 'discovered' | 'undiscovered';

export interface BestiaryFilters { kind: BestiaryKindFilter; mapId: string; level: BestiaryLevelBand; status: BestiaryStatus }

export const BESTIARY_KINDS: readonly { id: BestiaryKindFilter; label: string }[] = [
  { id: 'all', label: 'Wszystkie' }, { id: 'monster', label: 'Potwory' }, { id: 'boss', label: 'Bossowie' }, { id: 'metin', label: 'Metiny' }
];
export const BESTIARY_LEVEL_BANDS: readonly { id: BestiaryLevelBand; label: string }[] = [
  { id: 'all', label: 'Każdy poziom' }, { id: 'mine', label: 'Mój poziom (−20 / +10)' },
  { id: '1-29', label: 'Poziom 1–29' }, { id: '30-59', label: 'Poziom 30–59' }, { id: '60-89', label: 'Poziom 60–89' }, { id: '90-120', label: 'Poziom 90–120' }
];
export const BESTIARY_STATUSES: readonly { id: BestiaryStatus; label: string }[] = [
  { id: 'all', label: 'Wszystkie' }, { id: 'discovered', label: 'Odkryte' }, { id: 'undiscovered', label: 'Nieodkryte' }
];

export interface BestiaryMob { id: number; name: string | null; type: string; rank: string; level: number | null; battleType?: string }

export function bestiaryKindOf(mob: Pick<BestiaryMob, 'id' | 'type' | 'rank'>, bossIds: ReadonlySet<number>): BestiaryKind {
  if (mob.type === 'STONE') return 'metin';
  if (mob.type === 'MONSTER' && (bossIds.has(mob.id) || mob.rank === 'BOSS' || mob.rank === 'KING')) return 'boss';
  if (mob.type === 'MONSTER') return 'monster';
  return 'other';
}

function inBand(level: number | null, band: BestiaryLevelBand, characterLevel: number): boolean {
  if (band === 'all') return true;
  if (level === null) return false;
  if (band === 'mine') return level >= characterLevel - 20 && level <= characterLevel + 10;
  const [min, max] = band.split('-').map(Number);
  return level >= min && level <= max;
}

export function filterBestiary<T extends BestiaryMob>(
  mobs: readonly T[], filters: BestiaryFilters, query: string, character: CharacterSave,
  bossIds: ReadonlySet<number>, locations: readonly CombatLocation[]
): T[] {
  const q = query.trim().toLocaleLowerCase('pl-PL');
  const location = filters.mapId ? locations.find(row => row.id === filters.mapId) : undefined;
  const onMap = location ? new Set([...location.monsterIds, ...location.bossIds, ...location.metinIds]) : null;
  return mobs.filter(mob => {
    if (filters.kind !== 'all' && bestiaryKindOf(mob, bossIds) !== filters.kind) return false;
    if (onMap && !onMap.has(mob.id)) return false;
    if (!inBand(mob.level, filters.level, character.level)) return false;
    if (filters.status !== 'all' && isMobDiscovered(character, mob.id) !== (filters.status === 'discovered')) return false;
    if (!q) return true;
    return [mob.name ?? '', mob.id, mob.rank ?? '', mob.type ?? '', mob.battleType ?? '', mob.level ?? ''].join(' ').toLocaleLowerCase('pl-PL').includes(q);
  });
}
