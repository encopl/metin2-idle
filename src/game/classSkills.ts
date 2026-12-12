export interface ClassSkill {
  id: string;
  name: string;
  specializationId: string;
  cooldownSeconds: number;
  manaCostWiki: number;
  sourceUrl: string;
  // Autorski mnożnik dodatkowych obrażeń w Idle; nie jest wzorem obrażeń z serwera Metin2.
  bonusDamageRatio: number;
  damageType: 'physical' | 'magical';
  effect: string;
}

export const CLASS_SKILLS: Record<string, ClassSkill> = {
  body: { id: 'mw:366', name: 'Wir Miecza', specializationId: 'body', cooldownSeconds: 15, manaCostWiki: 56, sourceUrl: 'https://pl-wiki.metin2.gameforge.com/index.php/Wir_Miecza', bonusDamageRatio: 0.8, damageType: 'physical', effect: 'Atak obszarowy' },
  mental: { id: 'mw:1706', name: 'Duchowe Uderzenie', specializationId: 'mental', cooldownSeconds: 15, manaCostWiki: 66, sourceUrl: 'https://pl-wiki.metin2.gameforge.com/index.php/Duchowe_Uderzenie', bonusDamageRatio: 0.8, damageType: 'physical', effect: 'Silne uderzenie' },
  weapon: { id: 'mw:2515', name: 'Uderzenie Palcem', specializationId: 'weapon', cooldownSeconds: 10, manaCostWiki: 37, sourceUrl: 'https://pl-wiki.metin2.gameforge.com/index.php/Uderzenie_Palcem', bonusDamageRatio: 0.8, damageType: 'physical', effect: 'Atak z szansą na przeszycie' },
  'black-magic': { id: 'mw:201', name: 'Mroczne Uderzenie', specializationId: 'black-magic', cooldownSeconds: 7, manaCostWiki: 37, sourceUrl: 'https://pl-wiki.metin2.gameforge.com/index.php/Mroczne_Uderzenie', bonusDamageRatio: 0.8, damageType: 'magical', effect: 'Atak magiczny z dystansu' },
  dragon: { id: 'mw:307', name: 'Strzelający Smok', specializationId: 'dragon', cooldownSeconds: 8, manaCostWiki: 58, sourceUrl: 'https://pl-wiki.metin2.gameforge.com/index.php/Strzelaj%C4%85cy_Smok', bonusDamageRatio: 0.8, damageType: 'magical', effect: 'Atak smoczym ogniem' },
  healer: { id: 'mw:4493', name: 'Rzut Piorunem', specializationId: 'healer', cooldownSeconds: 7, manaCostWiki: 37, sourceUrl: 'https://pl-wiki.metin2.gameforge.com/index.php/Rzut_Piorunem', bonusDamageRatio: 0.8, damageType: 'magical', effect: 'Atak błyskawicą' },
  blade: { id: 'mw:2457', name: 'Zasadzka', specializationId: 'blade', cooldownSeconds: 15, manaCostWiki: 48, sourceUrl: 'https://pl-wiki.metin2.gameforge.com/index.php/Zasadzka', bonusDamageRatio: 0.8, damageType: 'physical', effect: 'Atak z zaskoczenia' },
  archer: { id: 'mw:1934', name: 'Powtarzalny Strzał', specializationId: 'archer', cooldownSeconds: 15, manaCostWiki: 46, sourceUrl: 'https://pl-wiki.metin2.gameforge.com/index.php/Powtarzalny_Strza%C5%82', bonusDamageRatio: 0.8, damageType: 'physical', effect: 'Precyzyjny atak dystansowy' }
};

export function skillForSpecialization(specializationId: string): ClassSkill | null {
  return CLASS_SKILLS[specializationId] ?? null;
}

/** Autorski przyrost obrażeń Idle: pierwszy punkt odblokowuje skill, kolejne dodają 5 pp do bonusu. */
export function skillDamageRatio(skill: ClassSkill, skillLevel: number): number {
  if (skillLevel < 1) return 0;
  return skill.bonusDamageRatio + (Math.max(1, Math.min(20, Math.floor(skillLevel))) - 1) * 0.05;
}
