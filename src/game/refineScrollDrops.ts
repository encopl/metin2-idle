import type { InventoryEntry } from '../database/db';

export type RefineDropSource = 'mob' | 'metin' | 'boss';
export type RefineScrollDropKind = 'chukbok' | 'hyuniron-china' | 'yongsin' | 'musin' | 'yagong' | 'memo' | 'blue-dragon';

export const REFINE_SCROLL_DROP_CHANCE = 5; // Autorski balans Idle: 5% na kwalifikujące się zabicie.

export const REFINE_SCROLL_ITEMS: Record<RefineScrollDropKind, { id: string; name: string; vnum?: number }> = {
  chukbok: { id: 'proto:25040', name: 'Zwój Błogosławieństwa', vnum: 25040 },
  'hyuniron-china': { id: 'proto:25041', name: 'Magiczny Kamień', vnum: 25041 },
  yongsin: { id: 'proto:39022', name: 'Zwój Boga Smoków', vnum: 39022 },
  musin: { id: 'proto:39014', name: 'Zwój Wojny', vnum: 39014 },
  yagong: { id: 'proto:39007', name: 'Podręcznik Kowala', vnum: 39007 },
  memo: { id: 'proto:70027', name: 'Notatka Kowala', vnum: 70027 },
  'blue-dragon': { id: 'idle-refine-scroll:blue-dragon', name: 'Zwój Błękitnego Smoka' }
};

export type RefineDropContext = {
  source: RefineDropSource;
  characterLevel: number;
  sourceLevel: number | null;
};

export function eligibleRefineScrollDrops(context: RefineDropContext): RefineScrollDropKind[] {
  const { source, characterLevel, sourceLevel } = context;
  const eligible: RefineScrollDropKind[] = [];
  const level50Source = sourceLevel !== null && sourceLevel >= 50;
  const level75Source = sourceLevel !== null && sourceLevel >= 75;

  if (source === 'mob' && characterLevel >= 50) {
    eligible.push('chukbok', 'yongsin', 'musin', 'yagong', 'blue-dragon');
  }
  if ((source === 'metin' || source === 'boss') && level50Source) eligible.push('chukbok');
  if ((source === 'metin' || source === 'boss') && characterLevel >= 75 && level75Source) eligible.push('hyuniron-china');
  if (source === 'boss') eligible.push('memo');

  // Pozostałe zwoje: losowa pula dostępna z każdego kwalifikującego się źródła.
  if (source === 'metin' || source === 'boss' || (source === 'mob' && characterLevel >= 50)) {
    eligible.push('yongsin', 'musin', 'yagong', 'blue-dragon');
  }
  return [...new Set(eligible)];
}

export function rollRefineScrollDrop(
  inventory: InventoryEntry[],
  context: RefineDropContext,
  chanceRoll: number,
  selectionRoll: number
): { inventory: InventoryEntry[]; dropped: InventoryEntry[] } {
  const eligible = eligibleRefineScrollDrops(context);
  if (!eligible.length || !Number.isFinite(chanceRoll) || chanceRoll < 0 || chanceRoll >= 100 ||
      !Number.isFinite(selectionRoll) || selectionRoll < 0 || selectionRoll >= 1 ||
      chanceRoll >= REFINE_SCROLL_DROP_CHANCE) {
    return { inventory, dropped: [] };
  }
  const scaledSelection = selectionRoll * eligible.length;
  const selectedIndex = Math.min(eligible.length - 1, Math.floor(scaledSelection));
  const kind = eligible[selectedIndex];
  const baseItem = REFINE_SCROLL_ITEMS[kind];
  // Memo występuje w item_proto jako wariant +4 (70027) i +5 (70028).
  const item = kind === 'memo' && scaledSelection - selectedIndex >= 0.5
    ? { id: 'proto:70028', name: 'Notatka Mędrca', vnum: 70028 }
    : baseItem;
  const next = inventory.map(entry => ({ ...entry }));
  const existing = item.vnum
    ? next.find(entry => entry.vnum === item.vnum && (entry.refineLevel ?? 0) === 0)
    : next.find(entry => entry.id === item.id);
  if (existing) existing.quantity += 1;
  else next.push({ id: item.id, name: item.name, quantity: 1, source: item.vnum ? 'server-proto' : 'game-balance', ...(item.vnum ? { vnum: item.vnum } : {}) });
  return { inventory: next, dropped: [{ id: item.id, name: item.name, quantity: 1, source: item.vnum ? 'server-proto' : 'game-balance', ...(item.vnum ? { vnum: item.vnum } : {}) }] };
}
