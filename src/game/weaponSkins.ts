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
  unlockLevel: number; // 0 means achievement-only unlock.
  unlockAchievementId?: string;
}

export const WEAPON_SKINS: readonly WeaponSkinDefinition[] = [
  { id: 'steel-glow', name: 'Stalowy Blask', description: 'Klasyczna, wypolerowana stal.', icon: '⚔️', unlockLevel: 1 },
  { id: 'crimson-dragon', name: 'Karmazynowy Smok', description: 'Czerwone zdobienia inspirowane smoczą łuską.', icon: '🔥', unlockLevel: 40, unlockAchievementId: 'seasoned-adventurer' },
  { id: 'azure-tempest', name: 'Błękitna Burza', description: 'Chłodny błękit i motyw błyskawic.', icon: '⚡', unlockLevel: 75, unlockAchievementId: 'weapon-75' },
  { id: 'obsidian-king', name: 'Obsydianowy Król', description: 'Ciemna, królewska oprawa dla wyposażenia endgame.', icon: '👑', unlockLevel: 90, unlockAchievementId: 'five-thousand-blades' },
  { id: 'beran-wrath', name: 'Gniew Berana', description: 'Kosmetyczna pamiątka pierwszego zwycięstwa nad Beran-Setaou.', icon: '🐉', unlockLevel: 0, unlockAchievementId: 'beran-slayer' },
  { id: 'beran-emperor', name: 'Władca Sanktuarium', description: 'Rzadki wygląd za dziesięć zwycięstw nad Beran-Setaou.', icon: '🐲', unlockLevel: 0, unlockAchievementId: 'beran-legend' },
  { id: 'beran-eclipse', name: 'Zaćmienie Smoka', description: 'Wyjątkowa nakładka za 25 zwycięstw nad Beran-Setaou.', icon: '🌑', unlockLevel: 0, unlockAchievementId: 'beran-conqueror' }
] as const;

const WEAPON_SKINS_BY_ID = new Map(WEAPON_SKINS.map(skin => [skin.id, skin]));

export function weaponSkinForId(id: unknown): WeaponSkinDefinition | undefined {
  return typeof id === 'string' ? WEAPON_SKINS_BY_ID.get(id) : undefined;
}

export function isWeaponSkinUnlocked(id: unknown, level: number, achievementIds: readonly string[] = []): boolean {
  const skin = weaponSkinForId(id);
  return Boolean(skin && (((skin.unlockLevel > 0) && Number.isSafeInteger(level) && level >= skin.unlockLevel) ||
    (skin.unlockAchievementId && achievementIds.includes(skin.unlockAchievementId))));
}

export function unlockedWeaponSkins(level: number, achievementIds: readonly string[] = []): WeaponSkinDefinition[] {
  return WEAPON_SKINS.filter(skin => isWeaponSkinUnlocked(skin.id, level, achievementIds));
}
