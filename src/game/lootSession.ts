import type { InventoryEntry, LootSessionSave } from '../database/db';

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
  return { since: session?.since ?? at, items };
}

/** Usuwa z podsumowania sprzedane sztuki; pusta sesja znika. */
export function removeFromLootSession(session: LootSessionSave | null | undefined, sold: ReadonlyMap<number, number>): LootSessionSave | null {
  if (!session) return null;
  const items = session.items.map(item => ({ ...item, quantity: item.quantity - (sold.get(item.vnum) ?? 0) })).filter(item => item.quantity > 0);
  return items.length ? { ...session, items } : null;
}
