import type { CharacterSave } from '../database/db';
export interface CompanionDefinition {
  id: string;
  name: string;
  durationDays: number;
  dropChance: number;
  maxHp: number;
  monsterDamagePercent: number;
  emoji: string;
  description: string;
}

export const COMPANIONS: readonly CompanionDefinition[] = [
  { id: 'boczus', name: 'Boczuś', durationDays: 7, dropChance: 0.10, maxHp: 1500, monsterDamagePercent: 10, emoji: '🐗', description: '+1 500 maks. PŻ · +10% obrażeń przeciwko potworom' },
  { id: 'fenek', name: 'Fenek', durationDays: 7, dropChance: 0.05, maxHp: 800, monsterDamagePercent: 15, emoji: '🦊', description: '+800 maks. PŻ · +15% obrażeń przeciwko potworom' },
  { id: 'mini-azrael', name: 'Mini Azrael', durationDays: 7, dropChance: 0.01, maxHp: 500, monsterDamagePercent: 20, emoji: '👹', description: '+500 maks. PŻ · +20% obrażeń przeciwko potworom' }
] as const;

export const PET_CHEST_TOTAL_DROP_CHANCE = COMPANIONS.reduce((sum, companion) => sum + companion.dropChance, 0);

export function rollCompanion(randomValue: number): CompanionDefinition | null {
  if (!Number.isFinite(randomValue) || randomValue < 0 || randomValue >= 1) return null;
  // Porównuj całkowite punkty bazowe (1/10 000), aby uniknąć błędów
  // zmiennoprzecinkowych na granicach przedziałów, np. 0.16.
  const roll = Math.floor(randomValue * 10_000);
  let threshold = 0;
  for (const companion of COMPANIONS) {
    threshold += Math.round(companion.dropChance * 10_000);
    if (roll < threshold) return companion;
  }
  return null;
}

export function companionForId(id: string): CompanionDefinition | undefined {
  return COMPANIONS.find(companion => companion.id === id);
}

type TimedBuff = NonNullable<CharacterSave['timedExpeditionBuffs']>[number];

/**
 * Decyzja L4 (18.12.2026): działa tylko jeden chowaniec naraz. Pozostałe zdobyte chowańce zachowują swój czas,
 * ale nie dają bonusów. Aktywny: wybrany przez gracza (`activeCompanionId`), a jeśli go brak lub wygasł —
 * najsilniejszy (największy bonus przeciw potworom). Błogosławieństwo Łowcy nie jest chowańcem i działa zawsze.
 */
export function effectiveCompanionId(c: Pick<CharacterSave, 'timedExpeditionBuffs' | 'activeCompanionId'>, at: number): string | null {
  const owned = (c.timedExpeditionBuffs ?? []).filter(buff => companionForId(buff.id) && Number.isFinite(buff.expiresAt) && buff.expiresAt > at);
  if (!owned.length) return null;
  if (c.activeCompanionId && owned.some(buff => buff.id === c.activeCompanionId)) return c.activeCompanionId;
  return [...owned].sort((a, b) => (companionForId(b.id)!.monsterDamagePercent - companionForId(a.id)!.monsterDamagePercent) || a.id.localeCompare(b.id))[0].id;
}

/** Czy dany czasowy bonus jest teraz aktywny (niewygasły i — dla chowańców — wybrany). */
export function isTimedBuffEffective(c: Pick<CharacterSave, 'timedExpeditionBuffs' | 'activeCompanionId'>, buff: TimedBuff, at: number): boolean {
  if (!Number.isFinite(buff.expiresAt) || buff.expiresAt <= at) return false;
  return !companionForId(buff.id) || effectiveCompanionId(c, at) === buff.id;
}
