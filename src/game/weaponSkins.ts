/**
 * Autorski katalog kosmetycznych nakładek na broń dla Metin2 Idle.
 * Te identyfikatory nie są VNUM-ami i nie pochodzą z item_proto.
 * Nakładki zmieniają wyłącznie wygląd — nie dodają APPLY ani statystyk walki.
 */
export interface WeaponSkinDefinition {
  id: string;
  name: string;
  description: string;
  icon: string;
  unlockLevel: number;
}

export const WEAPON_SKINS: readonly WeaponSkinDefinition[] = [
  { id: 'steel-glow', name: 'Stalowy Blask', description: 'Klasyczna, wypolerowana stal.', icon: '⚔️', unlockLevel: 1 },
  { id: 'crimson-dragon', name: 'Karmazynowy Smok', description: 'Czerwone zdobienia inspirowane smoczą łuską.', icon: '🔥', unlockLevel: 40 },
  { id: 'azure-tempest', name: 'Błękitna Burza', description: 'Chłodny błękit i motyw błyskawic.', icon: '⚡', unlockLevel: 75 },
  { id: 'obsidian-king', name: 'Obsydianowy Król', description: 'Ciemna, królewska oprawa dla wyposażenia endgame.', icon: '👑', unlockLevel: 90 }
] as const;

const WEAPON_SKINS_BY_ID = new Map(WEAPON_SKINS.map(skin => [skin.id, skin]));

export function weaponSkinForId(id: unknown): WeaponSkinDefinition | undefined {
  return typeof id === 'string' ? WEAPON_SKINS_BY_ID.get(id) : undefined;
}

export function isWeaponSkinUnlocked(id: unknown, level: number): boolean {
  const skin = weaponSkinForId(id);
  return Boolean(skin && Number.isSafeInteger(level) && level >= skin.unlockLevel);
}

export function unlockedWeaponSkins(level: number): WeaponSkinDefinition[] {
  if (!Number.isSafeInteger(level) || level < 1) return [];
  return WEAPON_SKINS.filter(skin => level >= skin.unlockLevel);
}
