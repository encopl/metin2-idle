// Autorski balans Idle — NIE są to dane z Metin2.
// Decyzja właściciela B1 (18.12.2026): boss ma być do pokonania „na styk” przy wyposażeniu +7 na swoim poziomie.
// Moc ataku bossa = średni atak z mob_proto × mnożnik z tej tabeli. Mnożnik to najwyższa wartość, przy której postać
// na poziomie bossa z najlepszym dostępnym wyposażeniem +7 (umiejętności, mikstury PE; bez Kamieni Duszy, alchemii,
// Biologa, chowańca i mikstur PŻ) — w najsłabszej z 8 specjalizacji — wygrywa co najmniej 2 z 3 walk. Tabelę generuje
// `npx tsx scripts/boss-gear-audit.ts --calibrate --write`. Wyjątek: Beran-Setaou (walka na 900 ciosów) jest kalibrowany
// na pełny endgame (+9, Kamienie Duszy +4, Legendarna alchemia, Biolog, Mini Azrael), zgodnie z jego założeniem.

// Decyzje D-B2/D-B5 (19.12.2026): kalibracja „na styk” obejmuje automatyczne Czerwone Mikstury (D) przy najwyższym progu
// suwaka (90%, zapas 500 na walkę), żeby wyższy próg nie ułatwiał bossów;
// więc mnożniki są wyższe niż w etapie 8. Postać bez mikstur PŻ przegrywa wyraźnie częściej. Beran-Setaou — bez zmian.
// Decyzja D-B1 (19.12.2026): Razador — finał Sagi III — jest kalibrowany na +9 zamiast +7 (silniejszy boss).

/** Ulepszenie, przy którym boss ma być do pokonania „na styk” (domyślnie +7). */
export const BOSS_CALIBRATION_REFINE: Readonly<Record<string, number>> = { '6091': 9 };

/** Mnożnik mocy ataku według ID bossa (generowane). */
export const BOSS_POWER: Readonly<Record<string, number>> = {
  '591': 12.65,
  '691': 14.15,
  '692': 14.05,
  '693': 7.39,
  '791': 13.29,
  '792': 12.39,
  '793': 12.48,
  '794': 11.64,
  '795': 7.6,
  '796': 7.24,
  '993': 12.65,
  '1091': 11,
  '1092': 10.55,
  '1093': 10.19,
  '1094': 7.44,
  '1095': 7.39,
  '1191': 8.2,
  '1192': 7.81,
  '1304': 10.12,
  '1306': 9.57,
  '1307': 7.24,
  '1334': 8.03,
  '1901': 10.7,
  '1902': 9.77,
  '1903': 7.39,
  '2091': 11.16,
  '2092': 7.65,
  '2093': 7.49,
  '2094': 10.33,
  '2191': 11.31,
  '2192': 7.39,
  '2206': 10.12,
  '2207': 9.5,
  '2291': 9.84,
  '2306': 9.37,
  '2307': 9.3,
  '2492': 8.68,
  '2493': 9.57,
  '2495': 8.32,
  '2591': 5.63,
  '2592': 5.51,
  '2593': 5.47,
  '2594': 5.59,
  '2595': 5.59,
  '2596': 5.91,
  '2597': 5.36,
  '2598': 5.17,
  '3090': 7.87,
  '3091': 7.39,
  '3190': 7.81,
  '3191': 7.49,
  '3290': 7.92,
  '3291': 7.76,
  '3390': 7.98,
  '3391': 7.39,
  '3490': 7.98,
  '3491': 7.81,
  '3590': 7.81,
  '3591': 7.92,
  '3595': 7.92,
  '3596': 7.7,
  '3690': 8.03,
  '3691': 7.81,
  '3790': 7.65,
  '3791': 7.6,
  '3890': 7.81,
  '3891': 7.04,
  '3901': 7.34,
  '3902': 7.44,
  '3903': 7.44,
  '3905': 7.34,
  '3906': 7.39,
  '3910': 7.92,
  '3911': 7.76,
  '3912': 7.76,
  '3913': 7.76,
  '5002': 11.39,
  '5161': 8.38,
  '5162': 11.24,
  '5163': 10.77,
  '6091': 5.47,
  '6151': 7.92,
  '6191': 7.34
};

/** Bossowie spoza tabeli (np. nowe dane): mnożnik 1 — atak z mob_proto bez zmian. */
export const DEFAULT_BOSS_POWER = 1;

export function bossPowerMultiplier(bossId: string): number {
  const value = BOSS_POWER[bossId];
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : DEFAULT_BOSS_POWER;
}
