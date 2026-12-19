// Stage 13: Ekwipunek → widok wyposażenia (układ jak w klasycznym oknie postaci) i plecak ze stronami.
// Wyłącznie prezentacja: kolejność sortowania i blokady są ustawieniami urządzenia (localStorage),
// nie zmieniają zapisu postaci (Dexie) ani mechaniki gry.
import type { EquipmentSlot, InventoryEntry } from '../database/db';
import { DRAGON_SOUL_FRAGMENT_VNUM } from './alchemy';
import { dragonSoulStoneForVnum } from './dragonSoulAlchemy';

/** Smocze Kamienie i Odłamki Smoczego Kamienia mają osobny ekwipunek w Smoczej Alchemii (tylko widok — zapis bez zmian). */
export function isAlchemyInventoryItem(entry: Pick<InventoryEntry, 'vnum'>): boolean {
  return entry.vnum === DRAGON_SOUL_FRAGMENT_VNUM || !!dragonSoulStoneForVnum(entry.vnum);
}
export function splitAlchemyInventory<T extends Pick<InventoryEntry, 'vnum'>>(items: readonly T[]): { backpack: T[]; alchemy: T[] } {
  const backpack: T[] = [];
  const alchemy: T[] = [];
  for (const item of items) (isAlchemyInventoryItem(item) ? alchemy : backpack).push(item);
  return { backpack, alchemy };
}

/** Układ slotów: kolumna 1–4, wiersz 1–5, `tall` = slot na dwa wiersze (broń, zbroja). */
export const PAPERDOLL_LAYOUT: readonly { slot: EquipmentSlot; col: number; row: number; tall?: boolean }[] = [
  { slot: 'head', col: 2, row: 1 },
  { slot: 'costumeHair', col: 3, row: 1 },
  { slot: 'costumeBody', col: 4, row: 1 },
  { slot: 'weapon', col: 1, row: 2, tall: true },
  { slot: 'body', col: 2, row: 2, tall: true },
  { slot: 'shield', col: 3, row: 2 },
  { slot: 'earrings', col: 4, row: 2 },
  { slot: 'bracelet', col: 3, row: 3 },
  { slot: 'necklace', col: 4, row: 3 },
  { slot: 'belt', col: 2, row: 4 },
  { slot: 'boots', col: 2, row: 5 }
];

export const INVENTORY_COLUMNS = 5;
export const INVENTORY_PAGE_SIZE = INVENTORY_COLUMNS * 9;
/** Plecak ma zawsze co najmniej 10 stron (I–X), jak rozbudowany ekwipunek w Metin2. */
export const INVENTORY_MIN_PAGES = 10;
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
export const pageLabel = (index: number) => ROMAN[index] ?? String(index + 1);

export function pageCount(items: number): number {
  return Math.max(INVENTORY_MIN_PAGES, Math.ceil(Math.max(0, items) / INVENTORY_PAGE_SIZE));
}

export function pageSlice<T>(items: readonly T[], page: number): T[] {
  const safe = Math.max(0, Math.min(pageCount(items.length) - 1, Math.floor(page)));
  return items.slice(safe * INVENTORY_PAGE_SIZE, (safe + 1) * INVENTORY_PAGE_SIZE);
}

export type InventorySort = 'acquired' | 'type';
type SortProto = { type?: string; subtype?: string } | undefined;

const TYPE_ORDER: Record<string, number> = {
  ITEM_WEAPON: 0, ITEM_ARMOR: 1, ITEM_COSTUME: 2, ITEM_USE: 3, ITEM_SKILLBOOK: 4, ITEM_METIN: 5,
  ITEM_DS: 6, ITEM_MATERIAL: 7, ITEM_RESOURCE: 7, ITEM_GIFTBOX: 8, ITEM_QUEST: 9
};

/** Kolejność wyświetlania (bez zmiany zapisu): wg zdobycia albo wg rodzaju → nazwy → ulepszenia. */
export function sortInventoryForView(items: readonly InventoryEntry[], mode: InventorySort, protoFor: (vnum: number | undefined) => SortProto): InventoryEntry[] {
  if (mode === 'acquired') return [...items];
  return [...items].sort((a, b) => {
    const ta = TYPE_ORDER[protoFor(a.vnum)?.type ?? ''] ?? 50;
    const tb = TYPE_ORDER[protoFor(b.vnum)?.type ?? ''] ?? 50;
    return ta - tb
      || (protoFor(a.vnum)?.subtype ?? '').localeCompare(protoFor(b.vnum)?.subtype ?? '')
      || a.name.localeCompare(b.name, 'pl')
      || (b.refineLevel ?? 0) - (a.refineLevel ?? 0)
      || (a.vnum ?? 0) - (b.vnum ?? 0);
  });
}

// --- Ustawienia urządzenia (blokady, sortowanie) ---
type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
const storage = (): StorageLike | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };
const lockKey = (characterId: string) => `stones-chronicles:locked-items:${characterId}`;
const sortKey = 'stones-chronicles:inventory-sort';

export function loadLockedIds(characterId: string, store: StorageLike | null = storage()): Set<string> {
  try {
    const raw = store?.getItem(lockKey(characterId));
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []);
  } catch { return new Set(); }
}

/** Zapisuje tylko identyfikatory, które nadal są w plecaku (porządek po zużyciu/sprzedaży). */
export function saveLockedIds(characterId: string, ids: ReadonlySet<string>, inventory: readonly InventoryEntry[], store: StorageLike | null = storage()): Set<string> {
  const present = new Set(inventory.map(entry => entry.id));
  const kept = new Set([...ids].filter(id => present.has(id)));
  try { store?.setItem(lockKey(characterId), JSON.stringify([...kept])); } catch { /* tryb prywatny Safari */ }
  return kept;
}

export function loadSortMode(store: StorageLike | null = storage()): InventorySort {
  try { return store?.getItem(sortKey) === 'type' ? 'type' : 'acquired'; } catch { return 'acquired'; }
}
export function saveSortMode(mode: InventorySort, store: StorageLike | null = storage()): void {
  try { store?.setItem(sortKey, mode); } catch { /* ignoruj */ }
}

export function toggleId(ids: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(ids);
  if (next.has(id)) next.delete(id); else next.add(id);
  return next;
}

/** Zbiorcza sprzedaż zaznaczonych: tylko pozycje sprzedawalne i niezablokowane, każda po `entryId`. */
export function bulkSellRequests(
  inventory: readonly InventoryEntry[],
  selected: ReadonlySet<string>,
  locked: ReadonlySet<string>,
  canSell: (entry: InventoryEntry) => boolean,
  priceOf: (entry: InventoryEntry) => number
): { requests: { vnum: number; quantity: number; entryId: string }[]; yang: number; units: number; socketed: InventoryEntry[] } {
  const chosen = inventory.filter(entry => selected.has(entry.id) && !locked.has(entry.id) && entry.vnum && canSell(entry));
  return {
    requests: chosen.map(entry => ({ vnum: entry.vnum!, quantity: entry.quantity, entryId: entry.id })),
    yang: chosen.reduce((sum, entry) => sum + priceOf(entry) * entry.quantity, 0),
    units: chosen.reduce((sum, entry) => sum + entry.quantity, 0),
    socketed: chosen.filter(entry => entry.sockets?.length)
  };
}
