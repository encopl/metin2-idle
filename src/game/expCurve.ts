// Autorski balans Idle (decyzja właściciela 18.12.2026) — NIE są to dane z Metin2.
// Cel czasowy auto-polowania (postać referencyjna bez ekwipunku, mediana 10 najlepszych bezpiecznych celów
// z public/data/proto_mobs.json, tempo wygładzone): 1→30 ≈ 15 h, 30→50 ≈ 15 h, 50→75 ≈ 30 h,
// a od 75 ≈ 40 h na każde 5 poziomów (≈ 8 h na poziom). Z ekwipunkiem, alchemią i ulepszeniami postęp jest szybszy;
// bez nich od poziomu ~80 wyraźnie wolniejszy. Tabela jest ściśle rosnąca.

/** EXP potrzebny na awans z poziomu N na N+1, dla N = 1..74. */
const EXP_TO_NEXT_LEVEL_1_TO_74: readonly number[] = [
  2970, 3550, 4170, 4830, 6040, 7590, 9390, 13070, 17210, 21980,
  27150, 32960, 39110, 49390, 58210, 67530, 77100, 83380, 89570, 96100,
  98460, 101000, 103240, 105630, 112430, 119740, 123940, 128330, 132030, 133860,
  136450, 139420, 142340, 148760, 154910, 162030, 168830, 175790, 182350, 189190,
  196070, 203570, 209980, 216720, 222380, 228510, 234230, 238980, 243510, 243670,
  253530, 258070, 259820, 261600, 263530, 264470, 269400, 273950, 284630, 297340,
  309030, 322950, 337150, 346860, 356440, 367690, 379110, 380100, 380110, 380120,
  380130, 380140, 380150, 380160
];

export const STEEP_EXP_START_LEVEL = 75;
/** Koszt poziomu 75; dalej rośnie o 1% kosztu poziomu 75 na każdy kolejny poziom (gwarantuje ściśle rosnący koszt). */
export const EXP_COST_AT_LEVEL_75 = 1776000;
export const EXP_COST_GROWTH_PER_LEVEL_AFTER_75 = 0.01;

export function expNeededForLevel(level: number): number {
  if (!Number.isFinite(level) || level < 1) return EXP_TO_NEXT_LEVEL_1_TO_74[0];
  const whole = Math.floor(level);
  if (whole < STEEP_EXP_START_LEVEL) return EXP_TO_NEXT_LEVEL_1_TO_74[whole - 1];
  return Math.floor(EXP_COST_AT_LEVEL_75 * (1 + EXP_COST_GROWTH_PER_LEVEL_AFTER_75 * (whole - STEEP_EXP_START_LEVEL)));
}
