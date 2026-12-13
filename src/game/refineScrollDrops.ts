import type { InventoryEntry } from '../database/db';

export type RefineDropSource = 'mob' | 'metin' | 'boss';
export type RefineScrollDropKind = 'chukbok' | 'hyuniron-china' | 'yongsin' | 'musin' | 'yagong' | 'memo' | 'blue-dragon';

export const REFINE_SCROLL_DROP_CHANCE = 5; // Autorski balans Idle: 5% na kwalifikujące się zabicie.

export const REFINE_SCROLL_ITEMS: Record<RefineScrollDropKind, { id: string; name: string }> = {
  chukbok: { id: 'idle-refine-scroll:chukbok', name: 'Zwój Błogosławieństwa' },
  'hyuniron-china': { id: 'idle-refine-scroll:hyuniron-china', name: 'Magiczne Żelazo' },
  yongsin: { id: 'idle-refine-scroll:yongsin', name: 'Zwój Yongin' },
  musin: { id: 'idle-refine-scroll:musin', name: 'Zwój Musina' },
  yagong: { id: 'idle-refine-scroll:yagong', name: 'Zwój Yagong' },
  memo: { id: 'idle-refine-scroll:memo', name: 'Memo' },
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
  const kind = eligible[Math.min(eligible.length - 1, Math.floor(selectionRoll * eligible.length))];
  const item = REFINE_SCROLL_ITEMS[kind];
  const next = inventory.map(entry => ({ ...entry }));
  const existing = next.find(entry => entry.id === item.id);
  if (existing) existing.quantity += 1;
  else next.push({ id: item.id, name: item.name, quantity: 1, source: 'game-balance' });
  return { inventory: next, dropped: [{ id: item.id, name: item.name, quantity: 1, source: 'game-balance' }] };
}
