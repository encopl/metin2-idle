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
  /** Oryginalna grafika do podglądu: portret bossa z Wiki (`artMob`) albo ikona broni z item_proto (`artVnum`). */
  artVnum: number;
  artMob?: string;
  unlockLevel: number; // 0 means achievement-only unlock.
  unlockAchievementId?: string;
}

export const WEAPON_SKINS: readonly WeaponSkinDefinition[] = [
  { id: 'steel-glow', artVnum: 10, name: 'Stalowy Blask', description: 'Klasyczna, wypolerowana stal.', icon: '⚔️', unlockLevel: 1 },
  { id: 'crimson-dragon', artVnum: 470, name: 'Karmazynowy Smok', description: 'Czerwone zdobienia inspirowane smoczą łuską.', icon: '🔥', unlockLevel: 40, unlockAchievementId: 'seasoned-adventurer' },
  { id: 'azure-tempest', artVnum: 1110, name: 'Błękitna Burza', description: 'Chłodny błękit i motyw błyskawic.', icon: '⚡', unlockLevel: 75, unlockAchievementId: 'weapon-75' },
  { id: 'obsidian-king', artVnum: 3080, name: 'Obsydianowy Król', description: 'Ciemna, królewska oprawa dla wyposażenia endgame.', icon: '👑', unlockLevel: 90, unlockAchievementId: 'five-thousand-blades' },
  { id: 'beran-wrath', artVnum: 470, artMob: 'Beran-Setaou', name: 'Gniew Berana', description: 'Kosmetyczna pamiątka pierwszego zwycięstwa nad Beran-Setaou.', icon: '🐉', unlockLevel: 0, unlockAchievementId: 'beran-slayer' },
  { id: 'beran-emperor', artVnum: 470, artMob: 'Beran-Setaou', name: 'Władca Sanktuarium', description: 'Rzadki wygląd za dziesięć zwycięstw nad Beran-Setaou.', icon: '🐲', unlockLevel: 0, unlockAchievementId: 'beran-legend' },
  { id: 'beran-eclipse', artVnum: 470, artMob: 'Beran-Setaou', name: 'Zaćmienie Smoka', description: 'Wyjątkowa nakładka za 25 zwycięstw nad Beran-Setaou.', icon: '🌑', unlockLevel: 0, unlockAchievementId: 'beran-conqueror' },
  { id: 'orc-warlord', artVnum: 3080, artMob: 'Odrodzony Wódz Orków', name: 'Topór Władcy Orków', description: 'Surowa, zielona aura zdobyta za dziesięć zwycięstw nad Odrodzonym Wodzem Orków.', icon: '🪓', unlockLevel: 0, unlockAchievementId: 'orc-king-legend' },
  { id: 'blue-death-frost', artVnum: 3090, artMob: 'Niebieska Śmierć', name: 'Lodowy Kosiarz', description: 'Chłodna poświata za dziesięć zwycięstw nad Niebieską Śmiercią.', icon: '❄️', unlockLevel: 0, unlockAchievementId: 'blue-death-legend' },
  { id: 'witchfrost', artVnum: 3090, artMob: 'Silna Lodowa Wiedźma', name: 'Szron Wiedźmy', description: 'Mroźna nakładka za dziesięć zwycięstw nad Silną Lodową Wiedźmą.', icon: '🧊', unlockLevel: 0, unlockAchievementId: 'ice-witch-legend' },
  { id: 'spider-empress', artVnum: 3050, artMob: 'Baronówna Pająków', name: 'Pajęcza Cesarzowa', description: 'Ciemna, pajęcza oprawa za dziesięć zwycięstw nad Baronówną Pająków.', icon: '🕷️', unlockLevel: 0, unlockAchievementId: 'spider-baroness-legend' },
  { id: 'spider-venom', artVnum: 3050, artMob: 'Król Pająków', name: 'Jad Króla', description: 'Zielony blask za dziesięć zwycięstw nad Królem Pająków.', icon: '🦂', unlockLevel: 0, unlockAchievementId: 'spider-king-legend' },
  { id: 'dragon-ember', artVnum: 470, artMob: 'Czerwony Smok', name: 'Żar Czerwonego Smoka', description: 'Płonąca nakładka za dziesięć zwycięstw nad Czerwonym Smokiem.', icon: '🐲', unlockLevel: 0, unlockAchievementId: 'red-dragon-legend' },
  { id: 'ancient-roots', artVnum: 3080, artMob: 'Olbrzymi Duch Drzewa', name: 'Korzenie Pradawnych', description: 'Leśna aura za dziesięć zwycięstw nad Olbrzymim Duchem Drzewa.', icon: '🌳', unlockLevel: 0, unlockAchievementId: 'tree-spirit-legend' }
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
