import type { CharacterSave, SkillProgressSave } from '../database/db';
import { activeDragonSoulBonuses } from './alchemy';

const SKILL_ATTRIBUTE_BY_CLASS = {
  warrior: { key: 'str', base: 6, apply: 'APPLY_STR' },
  ninja: { key: 'dex', base: 6, apply: 'APPLY_DEX' },
  shaman: { key: 'int', base: 6, apply: 'APPLY_INT' },
  sura: { key: 'int', base: 5, apply: 'APPLY_INT' }
} as const;

// Autorski balans Idle: każdy punkt głównej statystyki ponad wartość bazową
// zwiększa premię obrażeń umiejętności o 1,5%. Nie jest to wzór serwerowy.
export const SKILL_ATTRIBUTE_DAMAGE_PER_POINT = 0.015;

export function skillAttributeDamageMultiplier(character: CharacterSave): number {
  const scaling = SKILL_ATTRIBUTE_BY_CLASS[character.classId];
  if (!scaling) return 1;
  const equipmentPoints = Object.values(character.equipment ?? {}).reduce((sum, item) =>
    sum + (item?.applies ?? []).reduce((value, apply) =>
      value + (apply.type === scaling.apply && Number.isFinite(apply.value) ? apply.value : 0), 0), 0);
  const alchemy = activeDragonSoulBonuses(character.alchemy, character.inventory ?? []);
  const alchemyPoints = scaling.key === 'str' ? alchemy.str : scaling.key === 'int' ? alchemy.int : scaling.key === 'dex' ? alchemy.dex : alchemy.vit;
  const current = character.status?.[scaling.key] ?? scaling.base;
  const investedPoints = Math.max(0, current + equipmentPoints + alchemyPoints - scaling.base);
  return 1 + investedPoints * SKILL_ATTRIBUTE_DAMAGE_PER_POINT;
}

export type SkillRole = 'attack' | 'heal' | 'passive';
export interface ClassSkill {
  id: string;
  name: string;
  specializationId: string;
  cooldownSeconds: number | null;
  manaCostWiki: number;
  sourceUrl: string;
  // Autorski mnożnik dodatkowych obrażeń Idle; nie jest wzorem obrażeń z serwera Metin2.
  bonusDamageRatio: number;
  damageType: 'physical' | 'magical';
  role: SkillRole;
  icon: string;
  effect: string;
  // Stałe premie Idle dla umiejętności wspomagających; wartości nie są statystykami z serwera.
  passiveBonus?: { attack?: number; defense?: number; magicDefense?: number; maxHp?: number };
}

const skill = (id: string, name: string, specializationId: string, cooldownSeconds: number | null, manaCostWiki: number, slug: string, damageType: 'physical' | 'magical', role: SkillRole, effect: string, bonusDamageRatio = 0.8, passiveBonus?: ClassSkill['passiveBonus']): ClassSkill => ({
  id, name, specializationId, cooldownSeconds, manaCostWiki,
  sourceUrl: `https://pl-wiki.metin2.gameforge.com/index.php/${slug}`,
  damageType, role, icon: /truj|truc|trut|trują|chmur|trucizn/i.test(name + ' ' + effect) ? '☠️' : /ogień|ognist|smok/i.test(name + ' ' + effect) ? '🔥' : /piorun|błyskawic|burz/i.test(name + ' ' + effect) ? '⚡' : /leczen|leczenie|błogosław/i.test(name + ' ' + effect) ? '💚' : /zbroj|ochron|ciało|strach/i.test(name + ' ' + effect) ? '🛡️' : /strzał|łuk/i.test(name + ' ' + effect) ? '🏹' : /miecz|cięcie|wir|uderzenie|atak/i.test(name + ' ' + effect) ? '⚔️' : role === 'passive' ? '✦' : '✨', effect, bonusDamageRatio, passiveBonus
});

// Podstawowe sześć umiejętności każdej profesji. Dane cooldown/PE pochodzą z zaimportowanej
// polskiej Wiki; null oznacza umiejętność stałą/przełączaną, bez zwykłego czasu ładowania.
export const SKILLS_BY_SPECIALIZATION: Record<string, ClassSkill[]> = {
  body: [
    skill('mw:366','Wir Miecza','body',15,56,'Wir_Miecza','physical','attack','Atak obszarowy'),
    skill('mw:10','Aura Miecza','body',35,110,'Aura_Miecza','physical','passive','Wzmacnia atak',0.8,{attack:0.08}),
    skill('mw:14','Berserk','body',67,57,'Berserk','physical','passive','Szybkość ataku i ruchu; zwiększa otrzymywane obrażenia',0.8,{attack:0.04}),
    skill('mw:2077','Szarża','body',12,66,'Szar%C5%BCa','physical','attack','Atak z szansą na omdlenie'),
    skill('mw:1432','Trzystronne Cięcie','body',12,45,'Trzystronne_Ci%C4%99cie','physical','attack','Trzy szybkie ciosy'),
    skill('mw:9472','Wola Życia','body',60,307,'Wola_%C5%BBycia','physical','attack','Silny atak czołowy')
  ],
  mental: [
    skill('mw:1706','Duchowe Uderzenie','mental',15,66,'Duchowe_Uderzenie','physical','attack','Atak obszarowy i frontowy'),
    skill('mw:1159','Silne Ciało','mental',67,91,'Silne_Cia%C5%82o','physical','passive','Zwiększa obronę, zmniejsza szybkość ruchu',0.8,{defense:0.1}),
    skill('mw:3310','Tąpnięcie','mental',25,57,'T%C4%85pni%C4%99cie','physical','attack','Atak obszarowy z szansą na omdlenie'),
    skill('mw:2778','Uderzenie Miecza','mental',20,46,'Uderzenie_Miecza','physical','attack','Atak dystansowy z omdleniem'),
    skill('mw:2772','Walnięcie','mental',15,67,'Walni%C4%99cie','physical','attack','Silne uderzenie obszarowe'),
    skill('mw:9473','Krąg Mieczy','mental',60,318,'Kr%C4%85g_Mieczy','physical','attack','Atak obszarowy')
  ],
  weapon: [
    skill('mw:2515','Uderzenie Palcem','weapon',10,37,'Uderzenie_Palcem','physical','attack','Atak z szansą na przeszycie'),
    skill('mw:1230','Czarowane Ostrze','weapon',null,32,'Czarowane_Ostrze','physical','passive','Zwiększa atak i wysysa PŻ',0.8,{attack:0.06}),
    skill('mw:47','Czarowana Zbroja','weapon',40,78,'Czarowana_Zbroja','physical','passive','Zwiększa obronę i odbicie ciosów',0.8,{defense:0.08}),
    skill('mw:3195','Rozproszenie Magii','weapon',12,36,'Rozproszenie_Magii','magical','attack','Atak magiczny i rozproszenie buffów'),
    skill('mw:293','Smoczy Wir','weapon',15,57,'Smoczy_Wir','physical','attack','Atak obszarowy'),
    skill('mw:302','Strach','weapon',100,66,'Strach','physical','passive','Ogranicza obrażenia fizyczne przeciwników',0.8,{defense:0.06})
  ],
  'black-magic': [
    skill('mw:201','Mroczne Uderzenie','black-magic',7,37,'Mroczne_Uderzenie','magical','attack','Atak magiczny z dystansu'),
    skill('mw:67','Duchowy Cios','black-magic',12,46,'Duchowy_Cios','magical','attack','Atak magiczny ze spowolnieniem'),
    skill('mw:4553','Mroczny Kamień','black-magic',24,91,'Mroczna_Sfera','magical','attack','Silny pocisk magiczny'),
    skill('mw:229','Ogniste Uderzenie','black-magic',12,67,'Ogniste_Uderzenie','magical','attack','Obszarowy atak ogniem'),
    skill('mw:199','Mroczna Ochrona','black-magic',69,21,'Mroczna_Ochrona','magical','passive','Zwiększa obronę i odporność na magię',0.8,{defense:0.06,magicDefense:0.08}),
    skill('mw:4395','Ognisty Duch','black-magic',null,21,'Ognisty_Duch_(Umiej%C4%99tno%C5%9B%C4%87)','magical','passive','Przywołuje ognistego ducha do atakowania celów',0.8,{attack:0.04})
  ],
  dragon: [
    skill('mw:307','Strzelający Smok','dragon',8,58,'Strzelaj%C4%85cy_Smok','magical','attack','Atak ogniem w linii'),
    skill('mw:5188','Latający Talizman','dragon',7,38,'Lataj%C4%85cy_Talizman','magical','attack','Atak magiczny z szansą na spowolnienie'),
    skill('mw:292','Smoczy Skowyt','dragon',20,58,'Smoczy_Skowyt','magical','attack','Obszarowy atak ogniem'),
    skill('mw:17313','Błogosławieństwo','dragon',10,48,'B%C5%82ogos%C5%82awie%C5%84stwo_(umiej%C4%99tno%C5%9B%C4%87)','magical','passive','Zmniejsza obrażenia fizyczne',0.8,{defense:0.1}),
    skill('mw:1000','Odbicie','dragon',10,48,'Odbicie','physical','passive','Odbija część obrażeń fizycznych',0.8,{defense:0.04}),
    skill('mw:840','Pomoc Smoka','dragon',10,59,'Pomoc_Smoka','magical','passive','Zwiększa szansę na cios krytyczny',0.8,{attack:0.06})
  ],
  healer: [
    skill('mw:4493','Rzut Piorunem','healer',7,37,'Rzut_Piorunem','magical','attack','Atak błyskawicą'),
    skill('mw:976','Burzowy Szpon','healer',10,49,'Burzowy_Szpon','magical','attack','Łańcuchowy atak błyskawicą'),
    skill('mw:984','Przywołanie Błyskawicy','healer',15,57,'Przywo%C5%82anie_B%C5%82yskawicy','magical','attack','Atak błyskawicą z szansą na omdlenie'),
    skill('mw:145','Leczenie','healer',10,50,'Leczenie','magical','heal','Przywraca punkty życia'),
    skill('mw:8828','Atak +','healer',10,66,'Atak_%2B','physical','passive','Zwiększa wartość ataku',0.8,{attack:0.08}),
    skill('mw:979','Zwinność','healer',10,66,'Zwinno%C5%9B%C4%87','magical','passive','Zwiększa szybkość ruchu i ładowania umiejętności',0.8,{defense:0.03})
  ],
  blade: [
    skill('mw:2457','Zasadzka','blade',15,48,'Zasadzka','physical','attack','Atak obszarowy'),
    skill('mw:2680','Szybki Atak','blade',20,48,'Szybki_Atak','physical','attack','Szybki atak obszarowy'),
    skill('mw:2762','Trująca Chmura','blade',25,46,'Truj%C4%85ca_Chmura','physical','attack','Atak z szansą na otrucie'),
    skill('mw:2300','Wirujący Sztylet','blade',25,57,'Wiruj%C4%85cy_Sztylet','physical','attack','Wielokrotny atak z szansą na otrucie'),
    skill('mw:3308','Krycie Się','blade',60,33,'Krycie_Si%C4%99','physical','passive','Ukrywa postać i wzmacnia Zasadzkę',0.8,{attack:0.08}),
    skill('mw:9504','Wolno Działająca Trucizna','blade',60,309,'Wolno_Dzia%C5%82aj%C4%85ca_Trucizna','physical','attack','Atak teleportacyjny z szansą na otrucie')
  ],
  archer: [
    skill('mw:1934','Powtarzalny Strzał','archer',15,46,'Powtarzalny_Strza%C5%82','physical','attack','Wielokrotny strzał w jeden cel'),
    skill('mw:1935','Deszcz Strzał','archer',18,36,'Deszcz_Strza%C5%82','physical','attack','Atak wielu celów'),
    skill('mw:1932','Ognista Strzała','archer',25,56,'Ognista_Strza%C5%82a','physical','attack','Atak strzałą z obrażeniami od ognia'),
    skill('mw:1933','Trująca Strzała','archer',25,48,'Truj%C4%85ca_Strza%C5%82a','physical','attack','Atak z szansą na otrucie i omdlenie'),
    skill('mw:9509','Iskrzące Uderzenie','archer',60,210,'Iskrz%C4%85ce_Uderzenie','physical','attack','Silny atak od światła'),
    skill('mw:1936','Bezszelestny Chód','archer',31,32,'Bezszelestny_Ch%C3%B3d','physical','passive','Zwiększa prędkość poruszania się',0.8,{defense:0.03})
  ]
};

export const CLASS_SKILLS: Record<string, ClassSkill> = Object.fromEntries(
  Object.entries(SKILLS_BY_SPECIALIZATION).map(([id, skills]) => [id, skills[0]])
);

export function skillsForSpecialization(specializationId: string): ClassSkill[] {
  return SKILLS_BY_SPECIALIZATION[specializationId] ?? [];
}
export function skillForSpecialization(specializationId: string): ClassSkill | null {
  return CLASS_SKILLS[specializationId] ?? null;
}

/** Autorski przyrost obrażeń Idle: pierwszy punkt odblokowuje skill, kolejne poziomy podstawowe, udane księgi i kamienie dodają 5 pp do bonusu. */
export function skillDamageRatio(skill: ClassSkill, skillLevel: number): number {
  if (skillLevel < 1) return 0;
  return skill.bonusDamageRatio + (Math.max(1, Math.min(82, Math.floor(skillLevel))) - 1) * 0.05;
}

export function skillProgressFor(character: CharacterSave, skill: ClassSkill): SkillProgressSave {
  const saved = character.skillProgress?.[skill.id];
  if (saved) return saved;
  const legacySkill = skillForSpecialization(character.specializationId);
  if (legacySkill?.id === skill.id) return {
    basicPoints: Math.min(17, character.skillLevel),
    mastery: character.skillMastery,
    bookSuccesses: character.skillBookSuccesses,
    stoneSuccesses: character.skillStoneSuccesses,
    nextAttemptAt: character.skillNextBookAt
  };
  return { basicPoints: 0, mastery: 'basic', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 };
}
