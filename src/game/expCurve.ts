// Autorski balans Idle — NIE są to dane z Metin2.
// Decyzja właściciela D6 (18.12.2026): krzywa kalibrowana na postać Z EKWIPUNKIEM, cel ≈ 60 h do poziomu 75.
// Kalibracja: deterministyczna symulacja (src/engine/progression.simulation.test.ts): Wojownik, najlepszy
// dostępny ekwipunek +0 na swój poziom, najlepszy cel polowania, saga/poboczne/kampania prowadzone automatycznie.
// Wynik: 1→30 ≈ 10 h, 30→50 ≈ 11 h, 50→75 ≈ 39 h (razem ≈ 60 h), od 75 ≈ 8 h na poziom (≈ 40 h na 5 poziomów).
// Podział 15/15/30 nie jest osiągalny przy ściśle rosnącej krzywej: z ekwipunkiem EXP/h na poz. 30–50 jest wyższy
// niż na 50–60, więc koszt 29–74 rośnie łagodnie (1,25 → 1,38 mln), a skok następuje na 75.
// Postać bez ekwipunku awansuje znacznie wolniej. Nagrody EXP misji przeliczono proporcjonalnie (te same widełki).

/** EXP potrzebny na awans z poziomu N na N+1, dla N = 1..74. */
const EXP_TO_NEXT_LEVEL_1_TO_74: readonly number[] = [
  15260, 18650, 22390, 26500, 33870, 43510, 55010, 78270, 105340, 137500,
  173600, 215410, 261250, 337210, 406210, 481660, 562070, 621280, 682150, 748060,
  783360, 821330, 858100, 897360, 976240, 1062690, 1124270, 1189810, 1251170, 1251180,
  1251190, 1251200, 1251210, 1251220, 1251230, 1251240, 1251250, 1251260, 1251270, 1251280,
  1251290, 1251300, 1251310, 1254570, 1258560, 1262560, 1266580, 1270610, 1274650, 1278710,
  1282780, 1286860, 1290950, 1295060, 1299180, 1303310, 1307460, 1311620, 1315790, 1319980,
  1324180, 1328390, 1332610, 1336850, 1341110, 1345370, 1349650, 1353950, 1358260, 1362580,
  1366910, 1371260, 1375620, 1380000
];

export const STEEP_EXP_START_LEVEL = 75;
/** Koszt poziomu 75; dalej rośnie o 1% kosztu poziomu 75 na każdy kolejny poziom (gwarantuje ściśle rosnący koszt). */
export const EXP_COST_AT_LEVEL_75 = 6956000;
export const EXP_COST_GROWTH_PER_LEVEL_AFTER_75 = 0.01;

export function expNeededForLevel(level: number): number {
  if (!Number.isFinite(level) || level < 1) return EXP_TO_NEXT_LEVEL_1_TO_74[0];
  const whole = Math.floor(level);
  if (whole < STEEP_EXP_START_LEVEL) return EXP_TO_NEXT_LEVEL_1_TO_74[whole - 1];
  return Math.floor(EXP_COST_AT_LEVEL_75 * (1 + EXP_COST_GROWTH_PER_LEVEL_AFTER_75 * (whole - STEEP_EXP_START_LEVEL)));
}
