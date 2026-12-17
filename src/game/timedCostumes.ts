import type { EquipmentSave, EquipmentSlot, EquippedItem } from '../database/db';

// Kostiumy z limitem REAL_TIME / REAL_TIME_FIRST_USE (wartość w sekundach w item_proto).
// Zasady Idle (autorskie, nie z serwera): licznik liczy czas rzeczywisty, także offline i gdy kostium jest zdjęty.
// Ustawiany jest raz: przy pierwszym założeniu, jeśli przedmiot nie miał jeszcze znacznika wygaśnięcia.
// Wygasły kostium znika (zarówno z plecaka, jak i ze slotu) i przestaje dawać bonusy.
export interface TimedDuration { kind: 'REAL_TIME' | 'REAL_TIME_FIRST_USE'; seconds: number }

export function timedCostumeDuration(item: { type?: string; limits?: { type: string; value: number | string | null }[] }): TimedDuration | null {
  if (item.type !== 'ITEM_COSTUME') return null;
  for (const limit of item.limits ?? []) {
    if ((limit.type === 'REAL_TIME' || limit.type === 'REAL_TIME_FIRST_USE') && typeof limit.value === 'number' && Number.isSafeInteger(limit.value) && limit.value > 0) {
      return { kind: limit.type, seconds: limit.value };
    }
  }
  return null;
}

/** undefined = przedmiot bez licznika; null = znacznik jest nieprawidłowy lub minął (nie wolno zakładać). */
export function expiryForEquip(
  item: { type?: string; limits?: { type: string; value: number | string | null }[] },
  existingExpiresAt: number | undefined,
  now: number
): number | null | undefined {
  const duration = timedCostumeDuration(item);
  if (!duration) return undefined;
  if (existingExpiresAt !== undefined) {
    return Number.isSafeInteger(existingExpiresAt) && existingExpiresAt > now ? existingExpiresAt : null;
  }
  const expiresAt = now + duration.seconds * 1000;
  return Number.isSafeInteger(expiresAt) ? expiresAt : null;
}

export function isEquippedItemExpired(item: Pick<EquippedItem, 'expiresAt'>, now: number): boolean {
  return item.expiresAt !== undefined && (!Number.isFinite(item.expiresAt) || item.expiresAt <= now);
}

export function removeExpiredEquipment(equipment: EquipmentSave | undefined, now: number): { equipment: EquipmentSave | undefined; expired: EquippedItem[] } {
  if (!equipment) return { equipment, expired: [] };
  const expired: EquippedItem[] = [];
  const next: EquipmentSave = { ...equipment };
  for (const [slot, item] of Object.entries(equipment) as [EquipmentSlot, EquippedItem | null | undefined][]) {
    if (item && isEquippedItemExpired(item, now)) { expired.push(item); next[slot] = null; }
  }
  return expired.length ? { equipment: next, expired } : { equipment, expired };
}
