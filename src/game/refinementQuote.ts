/**
 * Wycena ulepszania w alternatywnych punktach/usługach.
 * Wartości są wyłącznie danymi wejściowymi z receptury/questu — moduł nie
 * dopowiada kosztów ani szans, których nie ma w źródle.
 */
export type RefinementService = 'guild' | 'yang-only' | 'quest-free';

export type RefinementServiceConfig = {
  service: RefinementService;
  successChance: number;
  yangCost: number;
  materials: { vnum: number; quantity: number }[];
  sourceId: string;
};

export type RefinementQuote =
  | { ok: true; service: RefinementService; successChance: number; yangCost: number; materials: { vnum: number; quantity: number }[]; sourceId: string }
  | { ok: false; reason: string };

const isInt = (value: unknown) => Number.isSafeInteger(value);
const isPositiveInt = (value: unknown) => isInt(value) && (value as number) > 0;
const isNonNegativeInt = (value: unknown) => isInt(value) && (value as number) >= 0;

export function quoteRefinementService(config: RefinementServiceConfig): RefinementQuote {
  if (!config || !['guild', 'yang-only', 'quest-free'].includes(config.service)) {
    return { ok: false, reason: 'Nieznany wariant usługi ulepszania.' };
  }
  if (!Number.isInteger(config.successChance) || config.successChance < 0 || config.successChance > 100) {
    return { ok: false, reason: 'Brak prawidłowej, jawnie podanej szansy powodzenia.' };
  }
  if (!isNonNegativeInt(config.yangCost)) {
    return { ok: false, reason: 'Koszt Yang musi być nieujemną liczbą całkowitą.' };
  }
  if (!Array.isArray(config.materials) || config.materials.length > 5 ||
      config.materials.some(item => !item || !isPositiveInt(item.vnum) || !isPositiveInt(item.quantity))) {
    return { ok: false, reason: 'Lista materiałów jest nieprawidłowa.' };
  }
  if (typeof config.sourceId !== 'string' || !config.sourceId.trim()) {
    return { ok: false, reason: 'Wariant musi wskazywać źródło danych.' };
  }
  if (config.service === 'yang-only' && config.materials.length !== 0) {
    return { ok: false, reason: 'Wariant Yang-only nie może wymagać materiałów.' };
  }
  if (config.service === 'quest-free' && (config.yangCost !== 0 || config.materials.length !== 0)) {
    return { ok: false, reason: 'Ulepszenie questowe oznaczone jako darmowe nie może pobierać Yang ani materiałów.' };
  }
  return {
    ok: true,
    service: config.service,
    successChance: config.successChance,
    yangCost: config.yangCost,
    materials: config.materials.map(item => ({ ...item })),
    sourceId: config.sourceId.trim()
  };
}

/** Rzut 1–100 jest oddzielony od pobrania kosztów; wywołujący rozlicza je atomowo. */
export function rollRefinementQuote(quote: RefinementQuote, roll: number) {
  if (!quote.ok) return { ok: false as const, reason: quote.reason };
  if (!Number.isInteger(roll) || roll < 1 || roll > 100) {
    return { ok: false as const, reason: 'Nieprawidłowy wynik losowania.' };
  }
  return {
    ok: true as const,
    success: roll <= quote.successChance,
    roll,
    successChance: quote.successChance,
    yangSpent: quote.yangCost,
    materialsSpent: quote.materials.map(item => ({ ...item }))
  };
}
