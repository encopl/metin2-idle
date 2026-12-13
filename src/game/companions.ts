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
