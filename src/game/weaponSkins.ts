/**
 * Autorski katalog kosmetycznych nakładek na broń dla Metin2 Idle.
 * Te identyfikatory nie są VNUM-ami i nie pochodzą z item_proto.
 * Nakładki zmieniają wyłącznie wygląd — nie dodają APPLY ani statystyk walki.
 */
export type WeaponSkinPattern = 'sheen' | 'embers' | 'sparks' | 'royal' | 'eclipse' | 'raw' | 'frost' | 'venom' | 'acid' | 'flames' | 'leaves';
export interface WeaponSkinFx { glow: string; accent: string; tint: string; pattern: WeaponSkinPattern }

export interface WeaponSkinDefinition {
  id: string;
  name: string;
  description: string;
  icon: string;
  /** Oryginalna grafika do podglądu: portret bossa z Wiki (`artMob`) albo ikona broni z item_proto (`artVnum`). */
  artVnum: number;
  artMob?: string;
  /** Wygląd nakładki: kolory poświaty i zabarwienia broni oraz rodzaj efektu (cząsteczki). */
  fx: WeaponSkinFx;
  unlockLevel: number; // 0 means achievement-only unlock.
  unlockAchievementId?: string;
}

export const WEAPON_SKINS: readonly WeaponSkinDefinition[] = [
  { id: 'steel-glow', fx: { glow: '#dfe8f2', accent: '#9fb4c8', tint: '#cfd9e4', pattern: 'sheen' }, artVnum: 10, name: 'Stalowy Blask', description: 'Klasyczna, wypolerowana stal.', icon: '⚔️', unlockLevel: 1 },
  { id: 'crimson-dragon', fx: { glow: '#ff3b2f', accent: '#ff9a3c', tint: '#c81e1e', pattern: 'embers' }, artVnum: 470, name: 'Karmazynowy Smok', description: 'Czerwone zdobienia inspirowane smoczą łuską.', icon: '🔥', unlockLevel: 40, unlockAchievementId: 'seasoned-adventurer' },
  { id: 'azure-tempest', fx: { glow: '#3fa9ff', accent: '#bfe6ff', tint: '#2a6bd6', pattern: 'sparks' }, artVnum: 1110, name: 'Błękitna Burza', description: 'Chłodny błękit i motyw błyskawic.', icon: '⚡', unlockLevel: 75, unlockAchievementId: 'weapon-75' },
  { id: 'obsidian-king', fx: { glow: '#a35cff', accent: '#f2c14e', tint: '#3a1d5c', pattern: 'royal' }, artVnum: 3080, name: 'Obsydianowy Król', description: 'Ciemna, królewska oprawa dla wyposażenia endgame.', icon: '👑', unlockLevel: 90, unlockAchievementId: 'five-thousand-blades' },
  { id: 'beran-wrath', fx: { glow: '#ff2a1a', accent: '#ffb03a', tint: '#a3120c', pattern: 'flames' }, artVnum: 470, artMob: 'Beran-Setaou', name: 'Gniew Berana', description: 'Kosmetyczna pamiątka pierwszego zwycięstwa nad Beran-Setaou.', icon: '🐉', unlockLevel: 0, unlockAchievementId: 'beran-slayer' },
  { id: 'beran-emperor', fx: { glow: '#ffcf4a', accent: '#ff5a2a', tint: '#c79a1a', pattern: 'royal' }, artVnum: 470, artMob: 'Beran-Setaou', name: 'Władca Sanktuarium', description: 'Rzadki wygląd za dziesięć zwycięstw nad Beran-Setaou.', icon: '🐲', unlockLevel: 0, unlockAchievementId: 'beran-legend' },
  { id: 'beran-eclipse', fx: { glow: '#8f5bff', accent: '#16101f', tint: '#2a1640', pattern: 'eclipse' }, artVnum: 470, artMob: 'Beran-Setaou', name: 'Zaćmienie Smoka', description: 'Wyjątkowa nakładka za 25 zwycięstw nad Beran-Setaou.', icon: '🌑', unlockLevel: 0, unlockAchievementId: 'beran-conqueror' },
  { id: 'orc-warlord', fx: { glow: '#7ccf3a', accent: '#c8a24a', tint: '#4f7f1f', pattern: 'raw' }, artVnum: 3080, artMob: 'Odrodzony Wódz Orków', name: 'Topór Władcy Orków', description: 'Surowa, zielona aura zdobyta za dziesięć zwycięstw nad Odrodzonym Wodzem Orków.', icon: '🪓', unlockLevel: 0, unlockAchievementId: 'orc-king-legend' },
  { id: 'blue-death-frost', fx: { glow: '#6fe3ff', accent: '#e8fbff', tint: '#2f8fbf', pattern: 'frost' }, artVnum: 3090, artMob: 'Niebieska Śmierć', name: 'Lodowy Kosiarz', description: 'Chłodna poświata za dziesięć zwycięstw nad Niebieską Śmiercią.', icon: '❄️', unlockLevel: 0, unlockAchievementId: 'blue-death-legend' },
  { id: 'witchfrost', fx: { glow: '#c9f1ff', accent: '#8ad8ff', tint: '#7fc4e6', pattern: 'frost' }, artVnum: 3090, artMob: 'Silna Lodowa Wiedźma', name: 'Szron Wiedźmy', description: 'Mroźna nakładka za dziesięć zwycięstw nad Silną Lodową Wiedźmą.', icon: '🧊', unlockLevel: 0, unlockAchievementId: 'ice-witch-legend' },
  { id: 'spider-empress', fx: { glow: '#39ff6a', accent: '#0f7d2e', tint: '#1fae46', pattern: 'venom' }, artVnum: 3050, artMob: 'Baronówna Pająków', name: 'Pajęcza Cesarzowa', description: 'Ostrze ociekające zielonym jadem, oplecione pajęczą siecią — za dziesięć zwycięstw nad Baronówną Pająków.', icon: '🕷️', unlockLevel: 0, unlockAchievementId: 'spider-baroness-legend' },
  { id: 'spider-venom', fx: { glow: '#c8ff2e', accent: '#6fbf00', tint: '#8fcf10', pattern: 'acid' }, artVnum: 3050, artMob: 'Król Pająków', name: 'Jad Króla', description: 'Żrący, żółtozielony kwas bulgocący na ostrzu — za dziesięć zwycięstw nad Królem Pająków.', icon: '🦂', unlockLevel: 0, unlockAchievementId: 'spider-king-legend' },
  { id: 'dragon-ember', fx: { glow: '#ff7a1a', accent: '#ffd24a', tint: '#e0480f', pattern: 'flames' }, artVnum: 470, artMob: 'Czerwony Smok', name: 'Żar Czerwonego Smoka', description: 'Płonąca nakładka za dziesięć zwycięstw nad Czerwonym Smokiem.', icon: '🐲', unlockLevel: 0, unlockAchievementId: 'red-dragon-legend' },
  { id: 'ancient-roots', fx: { glow: '#8bcf4a', accent: '#b0864a', tint: '#4f7a2a', pattern: 'leaves' }, artVnum: 3080, artMob: 'Olbrzymi Duch Drzewa', name: 'Korzenie Pradawnych', description: 'Leśna aura za dziesięć zwycięstw nad Olbrzymim Duchem Drzewa.', icon: '🌳', unlockLevel: 0, unlockAchievementId: 'tree-spirit-legend' }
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
