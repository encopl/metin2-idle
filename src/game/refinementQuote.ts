import { consumeRefineMaterials } from './refineRecipes';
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


export type RefinementServiceExecutionInput = {
  quote: RefinementQuote;
  inventory: { id: string; name: string; quantity: number; source: 'game-balance' | 'wiki' | 'server-proto'; vnum?: number; refineLevel?: number }[];
  targetEntryId: string;
  targetVnum: number;
  targetLevel: number;
  resultVnum: number;
  resultName: string;
  roll: number;
  yang: number;
  failurePolicy: 'destroy' | 'preserve' | 'downgrade';
  downgradeVnum?: number;
  downgradeName?: string;
};

export type RefinementServiceExecution =
  | { ok: true; success: boolean; inventory: RefinementServiceExecutionInput['inventory']; yang: number; yangSpent: number; successChance: number; service: RefinementService }
  | { ok: false; reason: string };

/**
 * Rozlicza alternatywną usługę jako jedną czystą transakcję.
 * Koszty są pobierane dopiero po walidacji całego ekwipunku, celu, Yang i rzutu.
 */
export function executeRefinementService(input: RefinementServiceExecutionInput): RefinementServiceExecution {
  const { quote, inventory, targetEntryId, targetVnum, targetLevel, resultVnum, resultName, roll, yang, failurePolicy, downgradeVnum, downgradeName } = input;
  if (!quote.ok) return { ok: false, reason: quote.reason };
  if (!Array.isArray(inventory) || !Number.isSafeInteger(yang) || yang < 0 ||
      !Number.isSafeInteger(targetVnum) || targetVnum <= 0 ||
      !Number.isSafeInteger(resultVnum) || resultVnum <= 0 ||
      !Number.isSafeInteger(targetLevel) || targetLevel < 0 ||
      !['destroy', 'preserve', 'downgrade'].includes(failurePolicy) ||
      (failurePolicy === 'downgrade' && (targetLevel < 1 || !Number.isSafeInteger(downgradeVnum) || (downgradeVnum ?? 0) <= 0))) {
    return { ok: false, reason: 'Nieprawidłowe dane transakcji ulepszania.' };
  }
  if (yang < quote.yangCost) return { ok: false, reason: 'Brakuje Yang. Potrzeba ' + quote.yangCost.toLocaleString('pl-PL') + '.' };
  const target = inventory.find(item => item.id === targetEntryId && item.vnum === targetVnum && item.quantity > 0);
  if (!target || !Number.isSafeInteger(target.quantity) || !Number.isSafeInteger(target.refineLevel ?? 0) || (target.refineLevel ?? 0) !== targetLevel) {
    return { ok: false, reason: 'Przedmiot do ulepszenia nie jest już dostępny na wskazanym poziomie.' };
  }
  if (quote.materials.some(material => material.vnum === targetVnum)) {
    return { ok: false, reason: 'Receptura nie może zużyć ulepszanego przedmiotu jako materiału.' };
  }
  const afterMaterials = consumeRefineMaterials(inventory, quote.materials);
  if (!afterMaterials) return { ok: false, reason: 'Brakuje materiałów wymaganych przez usługę.' };
  const targetAfterCosts = afterMaterials.find(item => item.id === targetEntryId && item.quantity > 0);
  if (!targetAfterCosts) return { ok: false, reason: 'Przedmiot do ulepszenia został naruszony przez rozliczenie materiałów.' };
  const validRoll = Number.isInteger(roll) && roll >= 1 && roll <= 100;
  if (!validRoll) return { ok: false, reason: 'Nieprawidłowy wynik losowania.' };

  const success = roll <= quote.successChance;
  let nextInventory = afterMaterials.map(item => ({ ...item }));
  const targetRow = nextInventory.find(item => item.id === targetEntryId)!;
  targetRow.quantity -= 1;
  nextInventory = nextInventory.filter(item => item.quantity > 0);
  const output = success
    ? { vnum: resultVnum, name: resultName, level: targetLevel + 1 }
    : failurePolicy === 'preserve'
      ? { vnum: targetVnum, name: target.name, level: targetLevel }
      : failurePolicy === 'downgrade'
        ? { vnum: downgradeVnum!, name: downgradeName ?? ('Przedmiot ' + downgradeVnum), level: Math.max(0, targetLevel - 1) }
        : null;
  if (output) {
    const existing = nextInventory.find(item => item.vnum === output.vnum && (item.refineLevel ?? 0) === output.level);
    if (existing) existing.quantity += 1;
    else nextInventory.push({
      id: 'service-refine:' + output.vnum + ':' + output.level + ':' + roll + ':' + targetEntryId,
      name: output.name,
      quantity: 1,
      source: target.source,
      vnum: output.vnum,
      refineLevel: output.level
    });
  }
  return {
    ok: true,
    success,
    inventory: nextInventory,
    yang: yang - quote.yangCost,
    yangSpent: quote.yangCost,
    successChance: quote.successChance,
    service: quote.service
  };
}
