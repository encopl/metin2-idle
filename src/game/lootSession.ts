import type { InventoryEntry, LootSessionSave, LootSessionStats } from '../database/db';

/** Podsumowanie łupów sesji walki (decyzja właściciela 18.12.2026). */
export const LOOT_SESSION_MAX_ENTRIES = 200;

export function recordLoot(session: LootSessionSave | null | undefined, dropped: readonly InventoryEntry[], at: number): LootSessionSave | null {
  const relevant = dropped.filter(item => Number.isSafeInteger(item.vnum) && (item.vnum as number) > 0 && Number.isSafeInteger(item.quantity) && item.quantity > 0);
  if (!relevant.length) return session ?? null;
  const items = (session?.items ?? []).map(item => ({ ...item }));
  for (const drop of relevant) {
    const existing = items.find(item => item.vnum === drop.vnum);
    if (existing) existing.quantity = Math.min(Number.MAX_SAFE_INTEGER, existing.quantity + drop.quantity);
    else if (items.length < LOOT_SESSION_MAX_ENTRIES) items.push({ vnum: drop.vnum!, name: drop.name, quantity: drop.quantity });
  }
  return { since: session?.since ?? at, items, ...(session?.stats ? { stats: session.stats } : {}) };
}

const emptyStats = (): LootSessionStats => ({ kills: 0, exp: 0, yang: 0, mpPotions: [] });
const safeAdd = (a: number, b: number) => Math.min(Number.MAX_SAFE_INTEGER, a + Math.max(0, Math.floor(b)));

/** Bilans sesji: zabicie z nagrodą (EXP i Yang z potwora). Tworzy sesję, jeśli jej nie ma. */
export function recordSessionKill(session: LootSessionSave | null | undefined, exp: number, yang: number, at: number): LootSessionSave {
  const stats = { ...(session?.stats ?? emptyStats()) };
  stats.kills = safeAdd(stats.kills, 1);
  stats.exp = safeAdd(stats.exp, Number.isFinite(exp) ? exp : 0);
  stats.yang = safeAdd(stats.yang, Number.isFinite(yang) ? yang : 0);
  return { since: session?.since ?? at, items: session?.items ?? [], stats };
}

/** Bilans sesji: wypita mikstura PE (koszt liczy interfejs z cen sklepu). */
export function recordSessionPotion(session: LootSessionSave | null | undefined, vnum: number, at: number): LootSessionSave {
  const stats = { ...(session?.stats ?? emptyStats()) };
  const existing = stats.mpPotions.find(row => row.vnum === vnum);
  stats.mpPotions = existing
    ? stats.mpPotions.map(row => row.vnum === vnum ? { vnum, count: safeAdd(row.count, 1) } : row)
    : [...stats.mpPotions, { vnum, count: 1 }].slice(0, 10);
  return { since: session?.since ?? at, items: session?.items ?? [], stats };
}

/** Usuwa z podsumowania sprzedane sztuki; pusta sesja znika. */
export function removeFromLootSession(session: LootSessionSave | null | undefined, sold: ReadonlyMap<number, number>): LootSessionSave | null {
  if (!session) return null;
  const items = session.items.map(item => ({ ...item, quantity: item.quantity - (sold.get(item.vnum) ?? 0) })).filter(item => item.quantity > 0);
  return items.length ? { ...session, items } : null;
}
