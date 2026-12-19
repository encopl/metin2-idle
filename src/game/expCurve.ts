// Autorski balans Idle — NIE są to dane z Metin2.
// Decyzja właściciela E1 (18.12.2026): postać z dobrym ekwipunkiem ≈ 150 h do poziomu 75; od 75 ≈ 8 h na poziom (cel D6).
// Kalibracja: scripts/progression-sim.ts (scenariusz R) + scripts/calibrate-exp-curve.ts — 8 specjalizacji, mediana.
// Scenariusz R: najlepsze wyposażenie ze źródłem w grze na swój poziom (+4, +7 od 40, +9 od 75), Kamienie Duszy +3 od 50
// i +4 od 90, rozdane umiejętności, automatyczne mikstury PE, saga/poboczne/kampania; bez alchemii, Biologa i chowańca.
// Uwzględnia decyzje P1 (atak magiczny broni) i P2 (szybkość ataku z przedmiotów).
// Podział do 75: 1→30 ≈ 25 h, 30→50 ≈ 27,5 h, 50→75 ≈ 97,5 h. Postać słabiej rozwinięta awansuje wolniej,
// postać z alchemią, Biologiem i chowańcem — szybciej. Nagrody EXP misji przeliczono proporcjonalnie (te same widełki).

/** EXP potrzebny na awans z poziomu N na N+1, dla N = 1..119. */
const EXP_TO_NEXT_LEVEL: readonly number[] = [
  17750, 30750, 45550, 61810, 87130, 116000, 148070, 182570, 217760, 282460,
  369360, 470620, 613130, 796510, 1028700, 1385780, 1667570, 1944780, 2283280, 2528330,
  2782480, 3132330, 3360950, 3599520, 3837430, 4096230, 4347870, 4642050, 4813060, 5041030,
  5262470, 5465620, 5677280, 5961720, 6246420, 6443060, 6655410, 6866170, 7085970, 7281970,
  7468760, 8202530, 8351710, 8481810, 8608650, 8738270, 8986580, 9263770, 9310090, 9356650,
  9403440, 9608950, 10294230, 10345710, 11275550, 12625120, 14063720, 15640130, 15718340, 15796940,
  15875930, 15955310, 16035090, 16115270, 16195850, 16276830, 16358220, 16440020, 16522230, 16604850,
  16687880, 16771320, 16855180, 16939460, 17108854, 17278249, 17447643, 17617038, 17786433, 17955827,
  18125222, 18294616, 18464011, 18633406, 18802800, 18972195, 19141589, 19310984, 19480379, 19649773,
  19819168, 19988562, 20157957, 20327352, 20496746, 20666141, 20835535, 21004930, 21174325, 21343719,
  21513114, 21682508, 21851903, 22021298, 22190692, 22360087, 22529481, 22698876, 22868271, 23037665,
  23207060, 23376454, 23545849, 23715244, 23884638, 24054033, 24223427, 24392822, 24562217
];

export const CURVE_TABLE_LAST_LEVEL = 119;
/**
 * Maksymalny poziom postaci (decyzja właściciela D-C1, 19.12.2026). Po osiągnięciu 120 EXP nie jest już naliczany.
 * Starsze zapisy z poziomem powyżej 120 zachowują swój poziom, ale nie awansują dalej.
 */
export const MAX_CHARACTER_LEVEL = 120;
export const isAtLevelCap = (level: number) => Number.isFinite(level) && level >= MAX_CHARACTER_LEVEL;
/** Tekst nagrody EXP w interfejsie (Stage 10A): na poziomie maksymalnym EXP nie jest naliczany, więc nie pokazujemy „+N EXP”. */
export const EXP_AT_CAP_TEXT = 'EXP: poziom maksymalny';
export function expRewardText(level: number, exp: number, format: (value: number) => string = value => value.toLocaleString('pl-PL')): string {
  return isAtLevelCap(level) ? EXP_AT_CAP_TEXT : `+${format(exp)} EXP`;
}
/** EXP faktycznie przyznany postaci o danym poziomie przed nagrodą (0 na poziomie maksymalnym) — dla dziennika i bilansu sesji. */
export function expGrantedAt(level: number, exp: number): number {
  return isAtLevelCap(level) ? 0 : Math.max(0, exp);
}
/** Powyżej tabeli koszt rośnie o 1% kosztu ostatniego poziomu tabeli na poziom (ściśle rosnący). */
export const EXP_COST_GROWTH_PER_LEVEL_AFTER_TABLE = 0.01;

export function expNeededForLevel(level: number): number {
  if (!Number.isFinite(level) || level < 1) return EXP_TO_NEXT_LEVEL[0];
  const whole = Math.floor(level);
  if (whole <= CURVE_TABLE_LAST_LEVEL) return EXP_TO_NEXT_LEVEL[whole - 1];
  const last = EXP_TO_NEXT_LEVEL[CURVE_TABLE_LAST_LEVEL - 1];
  return Math.floor(last * (1 + EXP_COST_GROWTH_PER_LEVEL_AFTER_TABLE * (whole - CURVE_TABLE_LAST_LEVEL)));
}
