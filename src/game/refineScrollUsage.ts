import type { InventoryEntry } from '../database/db';
import type { RefineRecipe } from './refineRecipes';
import { consumeRefineMaterials } from './refineRecipes';
import { addInventoryUnitSafely } from './inventory';
import { resolveRefineScrollRule, resolveScrollAttempt, type RefineScrollKind } from './refineScrolls';
import { effectiveRefineLevel } from './itemRules';

export type ProtoScrollItem = { id: number; type: string; subtype: string; values: (number | string | null)[] };
export type ProtoRefineItem = { id: number; name: string | null; type: string; refine: number | null; refineSet: number | null };

const SCROLL_ENUM_KIND: Record<number, RefineScrollKind> = {
  0: 'chukbok',
  1: 'hyuniron-china',
  2: 'yongsin',
  3: 'musin',
  4: 'yagong',
  5: 'memo',
  6: 'blue-dragon'
};

/** Odczytuje typ zwoju z item_proto.type/subtype oraz values[0], bez zgadywania po nazwie. */
export function refineScrollKindFromProto(item: ProtoScrollItem | undefined): RefineScrollKind | null {
  if (!item || item.type !== 'ITEM_USE' || item.subtype !== 'USE_TUNING') return null;
  const enumValue = item.values?.[0];
  return typeof enumValue === 'number' ? SCROLL_ENUM_KIND[enumValue] ?? null : null;
}

export type ScrollRefineResult =
  | { ok: true; success: boolean; kind: RefineScrollKind; inventory: InventoryEntry[]; yang: number; message: string }
  | { ok: false; reason: string };

export function attemptScrollRefinement(input: {
  inventory: InventoryEntry[];
  targetEntryId: string;
  scrollEntryId: string;
  protoItems: ProtoRefineItem[];
  scrollProto: ProtoScrollItem;
  recipe: RefineRecipe;
  roll: number;
  yang: number;
  now?: number;
}): ScrollRefineResult {
  const { inventory, targetEntryId, scrollEntryId, protoItems, scrollProto, recipe, roll, yang } = input;
  const now = input.now ?? Date.now();
  if (!Array.isArray(inventory) || !Array.isArray(protoItems) ||
      !Number.isSafeInteger(yang) || yang < 0 ||
      !recipe || !Number.isSafeInteger(recipe.refineSet) || recipe.refineSet <= 0 ||
      !Number.isSafeInteger(recipe.successChance) || recipe.successChance < 0 || recipe.successChance > 100 ||
      !Number.isSafeInteger(recipe.yangCost) || recipe.yangCost < 0 ||
      !Array.isArray(recipe.materials) || recipe.materials.length > 5) {
    return { ok: false, reason: 'Nieprawidłowe dane próby ulepszania.' };
  }
  if (inventory.some(item => {
    if (!item || typeof item.id !== 'string' || !item.id.trim() ||
        !Number.isSafeInteger(item.quantity) || item.quantity < 0) return true;
    if (item.vnum !== undefined && (!Number.isSafeInteger(item.vnum) || item.vnum <= 0)) return true;
    if (item.refineLevel !== undefined && (!Number.isSafeInteger(item.refineLevel) || item.refineLevel < 0 || item.refineLevel > 9)) return true;
    if (item.expiresAt !== undefined && (!Number.isSafeInteger(item.expiresAt) || item.expiresAt <= 0)) return true;
    if (item.dragonSoulAdditionalApplies !== undefined &&
        (!Array.isArray(item.dragonSoulAdditionalApplies) ||
         !item.dragonSoulAdditionalApplies.every(apply => Boolean(apply && typeof apply.type === 'string' && Number.isFinite(apply.value))))) return true;
    return false;
  })) {
    return { ok: false, reason: 'Ekwipunek zawiera nieprawidłową ilość, identyfikator lub poziom ulepszenia.' };
  }
  if (new Set(inventory.map(item => item.id)).size !== inventory.length) {
    return { ok: false, reason: 'Ekwipunek zawiera powtórzone identyfikatory przedmiotów.' };
  }
  if (!Number.isSafeInteger(now) || now < 0 ||
      !recipe.materials.every(material => material && Number.isSafeInteger(material.vnum) && material.vnum > 0 && Number.isSafeInteger(material.quantity) && material.quantity > 0)) {
    return { ok: false, reason: 'Nieprawidłowe materiały lub czas próby ulepszania.' };
  }
  const target = inventory.find(entry => entry.id === targetEntryId && entry.quantity > 0);
  const scroll = inventory.find(entry => entry.id === scrollEntryId && entry.quantity > 0);
  if (!target?.vnum || !scroll?.vnum || !Number.isSafeInteger(target.vnum) || !Number.isSafeInteger(scroll.vnum)) return { ok: false, reason: 'Nie znaleziono przedmiotu lub zwoju w plecaku.' };
  if ((target.expiresAt !== undefined && target.expiresAt <= now) ||
      (scroll.expiresAt !== undefined && scroll.expiresAt <= now)) return { ok: false, reason: 'Przedmiot lub zwój wygasł.' };
  if (target.id === scroll.id || target.vnum === scroll.vnum) return { ok: false, reason: 'Nie można użyć zwoju na nim samym.' };
  const kind = refineScrollKindFromProto(scrollProto);
  if (!kind || scrollProto.id !== scroll.vnum) return { ok: false, reason: 'Ten przedmiot nie jest obsługiwanym zwojem ulepszania.' };
  const proto = protoItems.find(item => item.id === target.vnum);
  if (!proto || !Number.isSafeInteger(proto.id) || proto.id <= 0 || typeof proto.refine !== 'number' || !Number.isSafeInteger(proto.refine) || proto.refine <= 0 || proto.refine === proto.id || typeof proto.refineSet !== 'number' || !Number.isSafeInteger(proto.refineSet) || proto.refineSet <= 0 || proto.refineSet !== recipe.refineSet) return { ok: false, reason: 'Przedmiot nie ma zgodnej receptury ulepszania.' };
  // Wynik ulepszania również musi należeć do tej samej rodziny i typu.
  // Chroni to przed kolizją VNUM w niestandardowych lub zmieszanych prototypach.
  // TMP4 assigns a distinct refineSet to each upgrade step (+0 -> +1,
  // +1 -> +2, ...). The refine VNUM is the authoritative next-item link;
  // requiring equal refineSet values here would reject valid server chains.
  const nextProto = protoItems.find(
    item => item.id === proto.refine && Number.isSafeInteger(item.id) && item.id > 0 && item.type === proto.type
  );
  if (!nextProto) return { ok: false, reason: 'Brak zgodnego docelowego VNUM w item_proto.' };
  const level = effectiveRefineLevel(target.name, target.refineLevel);
  if (!Number.isSafeInteger(level) || level < 0) return { ok: false, reason: 'Nieprawidłowy poziom ulepszenia przedmiotu.' };
  // Downgrade is only possible above +0. A reverse VNUM link can also
  // point from an unrelated +9 family into a new +0 item, so it is not
  // sufficient by itself. Ambiguous predecessors must preserve the target.
  const lowerCandidates = protoItems.filter(item =>
    item.refine === proto.id && Number.isSafeInteger(item.id) && item.id > 0 && item.type === proto.type
  );
  const lowerProto = level > 0 && lowerCandidates.length === 1 ? lowerCandidates[0] : null;
  const memoRequiredLevel = typeof scrollProto.values?.[1] === 'number' ? scrollProto.values[1] as number : undefined;
  const rule = resolveRefineScrollRule(kind, {
    refineLevel: level,
    baseSuccessChance: recipe.successChance,
    hasDowngradeTarget: !!lowerProto,
    memoRequiredLevel,
    targetKind: proto.type === 'ITEM_METIN' ? 'metin' : 'item'
  });
  if (!rule.valid) return { ok: false, reason: rule.reason ?? 'Ten zwój nie może być użyty na tym przedmiocie.' };
  if (!Number.isInteger(roll) || roll < 1 || roll > 100) return { ok: false, reason: 'Nieprawidłowy wynik losowania.' };

  // Target i zwój są osobnymi kosztami próby; receptura nie może pobrać ich ponownie jako materiałów.
  if (recipe.materials.some(material => material.vnum === target.vnum || material.vnum === scroll.vnum)) {
    return { ok: false, reason: 'Receptura materiałów koliduje z ulepszanym przedmiotem lub zwojem.' };
  }
  const afterMaterials = consumeRefineMaterials(inventory, recipe.materials);
  if (!afterMaterials) return { ok: false, reason: 'Brakuje materiałów wymaganych przez recepturę.' };

  if (yang < recipe.yangCost) return { ok: false, reason: `Potrzeba ${recipe.yangCost.toLocaleString('pl-PL')} Yang.` };

  // TMP4: materiały, scroll i opłata są pobierane przy prawidłowej próbie.
  let nextInventory = afterMaterials.map(entry => ({ ...entry }));
  const removeOne = (id: string) => {
    const row = nextInventory.find(entry => entry.id === id);
    if (row) row.quantity -= 1;
    nextInventory = nextInventory.filter(entry => entry.quantity > 0);
  };
  removeOne(target.id);
  removeOne(scroll.id);

  const attempt = resolveScrollAttempt(rule, roll);
  if (!attempt.ok) return { ok: false, reason: attempt.reason };
  const resultProto = attempt.success ? nextProto : rule.failure === 'downgrade' ? lowerProto : rule.failure === 'preserve' ? proto : null;
  if (resultProto) {
    const nextLevel = attempt.success ? level + 1 : rule.failure === 'downgrade' ? Math.max(0, level - 1) : level;
    // Refined output is an individual item, never a stack, even if an old save
    // contains another entry with the same resulting VNUM and refine level.
    nextInventory = addInventoryUnitSafely(nextInventory, {
      id: '',
      name: resultProto.name ?? `Przedmiot ${resultProto.id}`,
      quantity: 1,
      source: 'server-proto',
      vnum: resultProto.id,
      refineLevel: nextLevel,
      ...(target.expiresAt !== undefined ? { expiresAt: target.expiresAt } : {}),
      ...(target.dragonSoulAdditionalApplies?.length ? { dragonSoulAdditionalApplies: target.dragonSoulAdditionalApplies.map(apply => ({ ...apply })) } : {})
    }, { stackable: false });
  }
  return {
    ok: true,
    success: attempt.success,
    kind,
    inventory: nextInventory,
    yang: yang - recipe.yangCost,
    message: attempt.success
      ? `Ulepszanie zwojem udane: ${nextProto.name ?? 'przedmiot'} +${level + 1}. Zużyto zwój, materiały i ${recipe.yangCost.toLocaleString('pl-PL')} Yang.`
      : rule.failure === 'destroy'
        ? `Ulepszanie zwojem nieudane. Przedmiot został zniszczony; zużyto zwój, materiały i ${recipe.yangCost.toLocaleString('pl-PL')} Yang.`
        : rule.failure === 'downgrade' && lowerProto
          ? `Ulepszanie zwojem nieudane. Przedmiot spadł do ${lowerProto.name ?? 'niższego poziomu'}; zużyto zwój, materiały i ${recipe.yangCost.toLocaleString('pl-PL')} Yang.`
          : `Ulepszanie zwojem nieudane. Przedmiot zachował poziom; zużyto zwój, materiały i ${recipe.yangCost.toLocaleString('pl-PL')} Yang.`
  };
}
