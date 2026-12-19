import type { CharacterSave, InventoryEntry } from '../database/db';
import { addInventoryUnitSafely } from './inventory';
import { consumeRefineMaterials, copyRefinementMetadata } from './refineRecipes';
import { effectiveRefineLevel, nameRefineLevel } from './itemRules';
import { socketCapacity } from './soulStones';

/**
 * Przerabianie ekwipunku +9 na następny przedmiot +0 (decyzja właściciela G1, 18.12.2026).
 *
 * Łańcuchy: pole `refine` przedmiotu +9 w item_proto wskazuje przedmiot +0 następnego poziomu, a `refineSet`
 * identyfikuje recepturę (501, 610, 530). Receptury (materiały, Yang, szansa) z Wiki:
 * https://pl-wiki.metin2.gameforge.com/index.php/Wytwarzanie_Broni oraz …/Wytwarzanie_Zbroi
 * Buty mają w item_proto ten sam `refineSet` 530 co zbroje, więc korzystają z tej samej receptury.
 */
export interface EvolutionProto {
  id: number; name: string | null; type: string; subtype: string;
  refine: number | null; refineSet?: number | null; limits?: { type: string; value: number | string | null }[];
  sockets?: number | null;
}
export interface EvolutionRecipe {
  id: number; npc: string; npcPlace: string; minCharacterLevel: number;
  materials: { vnum: number; name: string; quantity: number }[];
  yangCost: number; successChance: number; source: string;
}

const BLESSING = { vnum: 25040, name: 'Zwój Błogosławieństwa' };
const SWORDSMANSHIP = { vnum: 70031, name: 'Broszura Szermierki' };
export const ENERGY_SHARD = { vnum: 51001, name: 'Odłamek Energii' };

export const EVOLUTION_RECIPES: Readonly<Record<number, EvolutionRecipe>> = {
  501: {
    id: 501, npc: 'Seon-Pyeong', npcPlace: 'Dolina Seungryong', minCharacterLevel: 1,
    materials: [{ ...BLESSING, quantity: 2 }, { ...SWORDSMANSHIP, quantity: 1 }],
    yangCost: 100_000, successChance: 100, source: 'Wiki: Wytwarzanie Broni — Seon-Pyeong, bronie 80–90'
  },
  610: {
    // Jae-Seon Kim stoi na Przylądku Smoczego Ognia (wejście od poz. 90).
    id: 610, npc: 'Jae-Seon Kim', npcPlace: 'Przylądek Smoczego Ognia', minCharacterLevel: 90,
    materials: [{ ...SWORDSMANSHIP, quantity: 3 }, { ...BLESSING, quantity: 2 }, { ...ENERGY_SHARD, quantity: 100 }],
    yangCost: 5_000_000, successChance: 100, source: 'Wiki: Wytwarzanie Broni — Jae-Seon Kim, bronie 87–105'
  },
  530: {
    id: 530, npc: 'Seon-Pyeong', npcPlace: 'Dolina Seungryong', minCharacterLevel: 1,
    materials: [{ vnum: 71123, name: 'Smocza Łuska', quantity: 3 }, { vnum: 71129, name: 'Smoczy Szpon', quantity: 4 }],
    yangCost: 200_000, successChance: 100, source: 'Wiki: Wytwarzanie Zbroi — Seon-Pyeong, zbroje 70+9 → 80+0'
  },
  10_601: {
    id: 10_601, npc: 'Admirał Angmur', npcPlace: 'Przylądek Smoczego Ognia', minCharacterLevel: 90,
    materials: [{ ...BLESSING, quantity: 2 }, { ...SWORDSMANSHIP, quantity: 3 }, { ...ENERGY_SHARD, quantity: 100 }],
    yangCost: 5_000_000, successChance: 100, source: 'Wiki: Wytwarzanie Zbroi — Admirał Angmur, zbroje 90–105 (G2)'
  },
  10_602: {
    id: 10_602, npc: 'Admirał Angmur', npcPlace: 'Przylądek Smoczego Ognia', minCharacterLevel: 90,
    materials: [{ ...BLESSING, quantity: 2 }, { ...SWORDSMANSHIP, quantity: 3 }, { ...ENERGY_SHARD, quantity: 100 }],
    yangCost: 5_000_000, successChance: 100, source: 'Reguła właściciela D-10-3 (19.12.2026): biżuteria +9 → następna biżuteria +0; koszt jak u Angmura'
  }
};

/**
 * D-10-3 (decyzja właściciela 19.12.2026): biżuteria 85–100 (Rubinowa → Granatowa → Szmaragdowa → Szafirowa) nie ma
 * źródła w danych ani na Wiki. Właściciel zdecydował: przerabiamy biżuterię Z Niebiańskich Łez (poz. 54, drop) +9 na
 * lepszą — tak jak broń/zbroję (+9 → następny model +0). Receptura to jawna reguła Idle przy Admirale Angmurze; materiały
 * i koszt jak w jego recepturze zbroi (wyłącznie istniejące przedmioty z item_proto), nie oficjalna receptura Gameforge.
 */
export const OWNER_JEWELRY_RECIPE_ID = 10_602;

/**
 * G2 (decyzja właściciela 19.12.2026): Admirał Angmur na Przylądku Smoczego Ognia przerabia zbroję 70+9 na zbroję 90–105
 * (Wiki: Wytwarzanie Zbroi — Admirał Angmur, zbroje 90–105: Zwój Błogosławieństwa ×2, Broszura Szermierki ×3,
 * Odłamek Energii ×100, 5 000 000 Yang, szansa 100%, Kamienie Duszy przechodzą). Klucz receptury to identyfikator Idle,
 * nie `refineSet` z item_proto. To ścieżka alternatywna: zbroja 70+9 nadal może trafić do Seon-Pyeonga (zbroja 80).
 */
export const ANGMUR_ARMOR_RECIPE_ID = 10_601;

/** Przejścia alternatywne z Wiki (obok ścieżki z pola `refine`). */
export const WIKI_EVOLUTIONS: readonly { from: number; to: number; recipeId: number; note: string }[] = [
  { from: 11299, to: 20000, recipeId: ANGMUR_ARMOR_RECIPE_ID, note: 'Zbroja Z Czarnej Stali+9 → Pancerz Diabel. Rogu+0 (Wiki: Admirał Angmur)' },
  { from: 11499, to: 20250, recipeId: ANGMUR_ARMOR_RECIPE_ID, note: 'Ubranie Czarn. Wiatru+9 → Szata Smoczego Jeźdźca+0 (Wiki: Admirał Angmur)' },
  { from: 11699, to: 20500, recipeId: ANGMUR_ARMOR_RECIPE_ID, note: 'Zbr. Płyt. Czar. Magii+9 → Pancerz Kościopłytowy+0 (Wiki: Admirał Angmur)' },
  { from: 11899, to: 20750, recipeId: ANGMUR_ARMOR_RECIPE_ID, note: 'Czarna Szata+9 → Złote Ubranie+0 (Wiki: Admirał Angmur)' }
];

/** Przejścia spoza item_proto/Wiki ustalone przez właściciela (jawna reguła Idle). */
/** D-10-3: łańcuch biżuterii (bazy +0): Z Niebiańskich Łez (54) → Rubinowa (85) → Granatowa (90) → Szmaragdowa (95) → Szafirowa (100). */
export const OWNER_JEWELRY_CHAINS: readonly { slot: string; bases: readonly number[] }[] = [
  { slot: 'bransoleta', bases: [14200, 14500, 14520, 14540, 14560] },
  { slot: 'naszyjnik', bases: [16200, 16500, 16520, 16540, 16560] },
  { slot: 'kolczyki', bases: [17200, 17500, 17520, 17540, 17560] }
];

export const OWNER_EVOLUTIONS: readonly { from: number; to: number; recipeId: number; note: string }[] = [
  { from: 189, to: 460, recipeId: 610, note: 'Zatruty Miecz+9 → Runiczny Miecz+0 — decyzja właściciela 18.12.2026 (brak w Wiki)' },
  ...OWNER_JEWELRY_CHAINS.flatMap(chain => chain.bases.slice(0, -1).map((base, index) => ({
    from: base + 9, to: chain.bases[index + 1], recipeId: OWNER_JEWELRY_RECIPE_ID,
    note: `Biżuteria (${chain.slot}) +9 → następny model +0 — decyzja właściciela D-10-3 (19.12.2026), brak źródła w Wiki`
  })))
];

const isGear = (p: EvolutionProto) => (p.type === 'ITEM_WEAPON' && p.subtype !== 'WEAPON_ARROW' && p.subtype !== 'WEAPON_MOUNT_SPEAR') || p.type === 'ITEM_ARMOR';

export interface EvolutionOption { target: EvolutionProto; recipe: EvolutionRecipe; ownerRule?: string; wikiRule?: string }

function validTarget(proto: EvolutionProto, target: EvolutionProto | undefined): target is EvolutionProto {
  return !!target && target.id !== proto.id && target.type === proto.type && target.subtype === proto.subtype && nameRefineLevel(target.name) === 0;
}

/**
 * Wszystkie możliwe przerobienia przedmiotu +9: najpierw ścieżka z item_proto (lub reguła właściciela), potem alternatywy
 * z Wiki (G2). Błędne wpisy item_proto (inny typ, poziom ≠ +0, brak receptury) są pomijane.
 */
export function evolutionOptionsFor(proto: EvolutionProto | undefined, protoById: ReadonlyMap<number, EvolutionProto>): EvolutionOption[] {
  if (!proto || !isGear(proto) || nameRefineLevel(proto.name) !== 9) return [];
  const options: EvolutionOption[] = [];
  const owner = OWNER_EVOLUTIONS.find(rule => rule.from === proto.id);
  const primaryRecipe = EVOLUTION_RECIPES[owner?.recipeId ?? proto.refineSet ?? -1];
  const primaryTarget = protoById.get((owner?.to ?? proto.refine) || -1);
  if (primaryRecipe && validTarget(proto, primaryTarget)) options.push({ target: primaryTarget, recipe: primaryRecipe, ...(owner ? { ownerRule: owner.note } : {}) });
  for (const rule of WIKI_EVOLUTIONS.filter(row => row.from === proto.id)) {
    const target = protoById.get(rule.to);
    const recipe = EVOLUTION_RECIPES[rule.recipeId];
    if (recipe && validTarget(proto, target) && !options.some(option => option.target.id === target.id)) options.push({ target, recipe, wikiRule: rule.note });
  }
  return options;
}

/** Główna (pierwsza) ścieżka przerobienia przedmiotu +9 albo null. */
export function evolutionFor(proto: EvolutionProto | undefined, protoById: ReadonlyMap<number, EvolutionProto>): EvolutionOption | null {
  return evolutionOptionsFor(proto, protoById)[0] ?? null;
}

type Result = { ok: true; character: CharacterSave; message: string } | { ok: false; reason: string };

// Założone przedmioty nie są w plecaku (equipItem je przenosi), więc operacje dotyczą tylko plecaka.
const inBackpack = (c: CharacterSave, entryId: string) => c.inventory.find(entry => entry.id === entryId);

/** Zdejmuje jedną sztukę wpisu z plecaka (przedmioty ekwipunku są pojedyncze, ale zapis może mieć stos). */
function removeOne(inventory: InventoryEntry[], entryId: string): InventoryEntry[] {
  return inventory.map(entry => entry.id === entryId ? { ...entry, quantity: entry.quantity - 1 } : entry).filter(entry => entry.quantity > 0);
}

/** Przerabia przedmiot +9 z plecaka na przedmiot +0 następnego poziomu (Kamienie Duszy przechodzą w miarę gniazd). */
export function evolveInventoryItem(c: CharacterSave, entryId: string, protoById: ReadonlyMap<number, EvolutionProto>, roll = 1, targetId?: number): Result {
  const entry = inBackpack(c, entryId);
  if (!entry || entry.vnum === undefined || entry.quantity < 1) return { ok: false, reason: 'Nie ma tego przedmiotu w plecaku.' };
  if (effectiveRefineLevel(entry.name, entry.refineLevel) !== 9) return { ok: false, reason: 'Przerobić można tylko przedmiot ulepszony do +9.' };
  const options = evolutionOptionsFor(protoById.get(entry.vnum), protoById);
  const evolution = targetId === undefined ? options[0] : options.find(option => option.target.id === targetId);
  if (!evolution) return { ok: false, reason: 'Tego przedmiotu nie można przerobić.' };
  const { target, recipe } = evolution;
  if (c.level < recipe.minCharacterLevel) return { ok: false, reason: `${recipe.npc} (${recipe.npcPlace}) jest dostępny od poziomu ${recipe.minCharacterLevel}.` };
  // Stage 11A: uszkodzone saldo (NaN, ujemne) nie może przejść kontroli i dać ujemnego/NaN Yang po przerobieniu.
  if (!Number.isSafeInteger(c.yang) || c.yang < recipe.yangCost) return { ok: false, reason: `Potrzeba ${recipe.yangCost.toLocaleString('pl-PL')} Yang.` };
  const withoutItem = removeOne(c.inventory, entry.id);
  const afterMaterials = consumeRefineMaterials(withoutItem, recipe.materials.map(m => ({ vnum: m.vnum, quantity: m.quantity })));
  if (!afterMaterials) return { ok: false, reason: `Brakuje materiałów: ${recipe.materials.map(m => `${m.quantity}× ${m.name}`).join(', ')}.` };
  const yang = c.yang - recipe.yangCost;
  if (!(roll <= recipe.successChance)) return { ok: true, character: { ...c, yang, inventory: afterMaterials }, message: `Przerobienie nie powiodło się — przedmiot i materiały przepadły.` };
  const metadata = copyRefinementMetadata(entry);
  const capacity = socketCapacity(target);
  const sockets = (metadata.sockets ?? []).slice(0, capacity);
  const result: InventoryEntry = {
    id: '', name: target.name ?? `Przedmiot ${target.id}`, quantity: 1, source: 'server-proto', vnum: target.id, refineLevel: 0,
    ...(metadata.expiresAt !== undefined ? { expiresAt: metadata.expiresAt } : {}),
    ...(sockets.length ? { sockets } : {})
  };
  const lost = (metadata.sockets?.length ?? 0) - sockets.length;
  return {
    ok: true,
    character: { ...c, yang, inventory: addInventoryUnitSafely(afterMaterials, result, { stackable: false }) },
    message: `${recipe.npc}: ${entry.name} → ${result.name}.${lost > 0 ? ` ${lost} Kamień/Kamienie Duszy nie zmieściły się w gniazdach i przepadły.` : ''}`
  };
}

/**
 * Ekstrakcja Odłamków Energii u Alchemika (System Energii, Wiki: broń, zbroja i biżuteria powyżej poz. 35,
 * maks. 15 odłamków, wyższy poziom = większa szansa, porażka niszczy przedmiot). Wiki nie podaje wzoru — liczby
 * poniżej to jawny balans Idle: szansa = min(95%, 40% + poziom/2), odłamki = min(15, max(1, ⌊poziom/6⌋)).
 */
export function energyExtractionFor(proto: EvolutionProto | undefined): { chance: number; shards: number; itemLevel: number } | null {
  if (!proto || !isGear(proto)) return null;
  const itemLevel = (proto.limits ?? []).filter(l => l.type === 'LEVEL' && typeof l.value === 'number').reduce((h, l) => Math.max(h, l.value as number), 0);
  if (itemLevel <= 35) return null;
  return { chance: Math.min(95, 40 + Math.floor(itemLevel / 2)), shards: Math.min(15, Math.max(1, Math.floor(itemLevel / 6))), itemLevel };
}

/** Rozbija przedmiot z plecaka na Odłamki Energii; `roll` 1–100 (≤ szansa = sukces). */
export function extractEnergyShards(c: CharacterSave, entryId: string, protoById: ReadonlyMap<number, EvolutionProto>, roll: number): Result {
  const entry = inBackpack(c, entryId);
  if (!entry || entry.vnum === undefined || entry.quantity < 1) return { ok: false, reason: 'Nie ma tego przedmiotu w plecaku.' };
  if (entry.expiresAt !== undefined || entry.dragonSoulAdditionalApplies?.length) return { ok: false, reason: 'Tego przedmiotu nie można rozbić.' };
  const extraction = energyExtractionFor(protoById.get(entry.vnum));
  if (!extraction) return { ok: false, reason: 'Alchemik przyjmuje tylko broń, zbroje i biżuterię powyżej poziomu 35.' };
  if (!Number.isFinite(roll) || roll < 1 || roll > 100) return { ok: false, reason: 'Nieprawidłowy wynik losowania.' };
  let inventory = removeOne(c.inventory, entry.id);
  if (roll > extraction.chance) return { ok: true, character: { ...c, inventory }, message: `Ekstrakcja nie powiodła się — ${entry.name} przepadł.` };
  for (let i = 0; i < extraction.shards; i++) inventory = addInventoryUnitSafely(inventory, { id: '', name: ENERGY_SHARD.name, quantity: 1, source: 'server-proto', vnum: ENERGY_SHARD.vnum });
  return { ok: true, character: { ...c, inventory }, message: `Alchemik: ${entry.name} → ${extraction.shards}× ${ENERGY_SHARD.name}.` };
}
