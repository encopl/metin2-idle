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
  17630, 30550, 45290, 61520, 86860, 115760, 147810, 182410, 217760, 282480,
  369510, 470490, 613000, 796420, 1028580, 1385620, 1667380, 1943940, 2283890, 2528780,
  2782740, 3132620, 3361260, 3599850, 3837780, 4096610, 4348270, 4642480, 4813510, 5019850,
  5240360, 5442660, 5653440, 5936680, 6220190, 6415990, 6627460, 6837330, 7056200, 7251380,
  7437390, 8168080, 8316630, 8446180, 8572490, 8701570, 8948830, 9224850, 9270980, 9317340,
  9363930, 9410750, 9457810, 9505100, 9552630, 10329830, 11506890, 12796700, 12860690, 12925000,
  12989630, 13054580, 13119860, 13185460, 13251390, 13317650, 13384240, 13451170, 13518430, 13586030,
  13653970, 13722240, 13790860, 13859820, 13998418, 14137016, 14275614, 14414212, 14552811, 14691409,
  14830007, 14968605, 15107203, 15245802, 15384400, 15522998, 15661596, 15800194, 15938792, 16077391,
  16215989, 16354587, 16493185, 16631784, 16770382, 16908980, 17047578, 17186176, 17324775, 17463373,
  17601971, 17740569, 17879167, 18017766, 18156364, 18294962, 18433560, 18572158, 18710757, 18849355,
  18987953, 19126551, 19265149, 19403748, 19542346, 19680944, 19819542, 19958140, 20096739
];

export const CURVE_TABLE_LAST_LEVEL = 119;
/** Powyżej tabeli koszt rośnie o 1% kosztu ostatniego poziomu tabeli na poziom (ściśle rosnący). */
export const EXP_COST_GROWTH_PER_LEVEL_AFTER_TABLE = 0.01;

export function expNeededForLevel(level: number): number {
  if (!Number.isFinite(level) || level < 1) return EXP_TO_NEXT_LEVEL[0];
  const whole = Math.floor(level);
  if (whole <= CURVE_TABLE_LAST_LEVEL) return EXP_TO_NEXT_LEVEL[whole - 1];
  const last = EXP_TO_NEXT_LEVEL[CURVE_TABLE_LAST_LEVEL - 1];
  return Math.floor(last * (1 + EXP_COST_GROWTH_PER_LEVEL_AFTER_TABLE * (whole - CURVE_TABLE_LAST_LEVEL)));
}
