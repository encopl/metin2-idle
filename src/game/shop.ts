import type { CharacterSave, InventoryEntry } from '../database/db';
import { addInventoryItem } from './inventory';
import { addYangReward } from '../engine/idle';
import { HP_POTIONS, MP_POTIONS } from './potions';
export { HP_POTIONS, MP_POTIONS };

/**
 * Sklep NPC Idle (decyzja właściciela 18.12.2026).
 * Ceny pochodzą z item_proto (`shopBuy`, `shopSell`), z jedną autorską poprawką:
 * w danych źródłowych 1 773 przedmioty mają cenę sprzedaży ≥ cenie kupna (np. Czerwona Mikstura (M): 30 / 32),
 * co dawałoby nieskończone źródło Yang. Dlatego cena sprzedaży jest ograniczona do połowy ceny kupna,
 * a kupno jest zawsze droższe od sprzedaży.
 */
export type ShopProto = { id: number; name: string | null; type: string; shopBuy?: number | null; shopSell?: number | null };

export const SHOP_ITEM_VNUMS: readonly number[] = [...MP_POTIONS.map(potion => potion.vnum), ...HP_POTIONS.map(potion => potion.vnum)];
export const SHOP_MAX_PURCHASE = 1000;

const positiveInt = (value: unknown): number => Number.isSafeInteger(value) && (value as number) > 0 ? value as number : 0;

export function shopBuyPrice(proto: ShopProto | undefined): number {
  if (!proto || !SHOP_ITEM_VNUMS.includes(proto.id)) return 0;
  const buy = positiveInt(proto.shopBuy);
  // Gwarancja „kupno zawsze droższe” także przy błędnym rekordzie bez ceny kupna.
  return buy > 0 ? buy : 0;
}

export function shopSellPrice(proto: ShopProto | undefined): number {
  if (!proto) return 0;
  // Przedmioty fabularne i kluczowe dla postępu nie są skupowane.
  if (proto.type === 'ITEM_QUEST' || proto.type === 'ITEM_UNIQUE') return 0;
  const sell = positiveInt(proto.shopSell);
  const buy = positiveInt(proto.shopBuy);
  return buy > 0 ? Math.min(sell, Math.floor(buy / 2)) : sell;
}

/** Wpis, który można sprzedać: zwykły przedmiot z prototypu, bez limitu czasu, bonusów alchemii i niezałożony jako Smoczy Kamień. */
export function isSellableEntry(c: Pick<CharacterSave, 'alchemy'>, entry: InventoryEntry): boolean {
  if (!entry.vnum || entry.source !== 'server-proto' || !Number.isSafeInteger(entry.quantity) || entry.quantity <= 0) return false;
  // Przedmioty z osadzonymi Kamieniami Duszy można sprzedawać normalnie (decyzja właściciela 18.12.2026).
  if (entry.expiresAt !== undefined || entry.dragonSoulAdditionalApplies?.length) return false;
  const equippedStones = Object.values(c.alchemy?.equippedStoneIds ?? {});
  return !equippedStones.includes(entry.id);
}

export type ShopResult = { ok: true; character: CharacterSave; yang: number; quantity: number; message: string } | { ok: false; reason: string };

export function buyShopItem(c: CharacterSave, proto: ShopProto | undefined, quantity: number): ShopResult {
  const price = shopBuyPrice(proto);
  if (!proto || price <= 0) return { ok: false, reason: 'Tego przedmiotu nie ma w sklepie.' };
  if (!Number.isSafeInteger(quantity) || quantity <= 0 || quantity > SHOP_MAX_PURCHASE) return { ok: false, reason: 'Nieprawidłowa ilość.' };
  const total = price * quantity;
  if (!Number.isSafeInteger(c.yang) || c.yang < total) return { ok: false, reason: `Potrzeba ${total.toLocaleString('pl-PL')} Yang.` };
  const name = proto.name ?? `Przedmiot ${proto.id}`;
  let inventory: InventoryEntry[];
  try {
    inventory = addInventoryItem(c.inventory, { id: crypto.randomUUID(), name, quantity, source: 'server-proto', vnum: proto.id });
  } catch {
    return { ok: false, reason: 'Nie można dodać przedmiotu do plecaka.' };
  }
  return { ok: true, character: { ...c, inventory, yang: c.yang - total }, yang: total, quantity, message: `Kupiono ${name} ×${quantity} za ${total.toLocaleString('pl-PL')} Yang.` };
}

/** `entryId` — sprzedaż konkretnej sztuki z plecaka (przycisk przy przedmiocie); bez niego — dowolne sztuki VNUM-u. */
export type SellRequest = { vnum: number; quantity: number; entryId?: string };

/**
 * Sprzedaje do `quantity` sztuk każdego VNUM-u. Bez `entryId` najpierw sprzedawane są sztuki bez osadzonych
 * Kamieni Duszy, potem o najniższym ulepszeniu — przedmiot z kamieniami nigdy nie jest sprzedawany „przy okazji”
 * zamiast zwykłej sztuki o tym samym VNUM-ie. Zwraca liczbę sprzedanych sztuk na VNUM.
 */
export function sellItems(c: CharacterSave, requests: readonly SellRequest[], protoById: ReadonlyMap<number, ShopProto>): { character: CharacterSave; yang: number; sold: Map<number, number> } {
  let inventory = c.inventory.map(entry => ({ ...entry }));
  let gained = 0;
  const sold = new Map<number, number>();
  for (const request of requests) {
    const price = shopSellPrice(protoById.get(request.vnum));
    if (price <= 0 || !Number.isSafeInteger(request.quantity) || request.quantity <= 0) continue;
    let remaining = request.quantity;
    const candidates = inventory.filter(entry => entry.vnum === request.vnum && isSellableEntry(c, entry) && (request.entryId === undefined || entry.id === request.entryId))
      .sort((a, b) => (a.sockets?.length ?? 0) - (b.sockets?.length ?? 0) || (a.refineLevel ?? 0) - (b.refineLevel ?? 0));
    for (const entry of candidates) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, entry.quantity);
      entry.quantity -= take;
      remaining -= take;
      gained += take * price;
      sold.set(request.vnum, (sold.get(request.vnum) ?? 0) + take);
    }
    inventory = inventory.filter(entry => entry.quantity > 0);
  }
  return { character: { ...c, inventory, yang: addYangReward(c.yang, gained) }, yang: gained, sold };
}

/** Ilość sztuk danego VNUM-u, które można sprzedać. */
export function sellableQuantity(c: CharacterSave, vnum: number): number {
  return c.inventory.filter(entry => entry.vnum === vnum && isSellableEntry(c, entry)).reduce((sum, entry) => sum + entry.quantity, 0);
}
