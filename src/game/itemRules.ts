import type { CharacterSave, EquipmentSlot } from '../database/db';

// Przedmioty celowo wyłączone z ekonomii i rozgrywki Metin2 Idle.
export const UNAVAILABLE_ITEM_VNUMS = new Set<number>([70037]);

export function isUnavailableItemVnum(vnum: number | null | undefined): boolean {
  return typeof vnum === 'number' && UNAVAILABLE_ITEM_VNUMS.has(vnum);
}

export function isStackableItem(
  antiFlag: string | null | undefined,
  itemType?: string | null,
  wear?: string | null
): boolean {
  // Equipment is intrinsically unique in Metin2; it must never be merged into
  // a quantity stack even when its proto row omits ANTI_STACK.
  const wearFlags = (wear ?? '').split('|').map(flag => flag.trim());
  if (itemType === 'ITEM_WEAPON' || itemType === 'ITEM_ARMOR' || itemType === 'ITEM_COSTUME' ||
      wearFlags.some(flag => flag.startsWith('WEAR_') && flag !== 'WEAR_NONE')) return false;
  return !(antiFlag ?? '').split('|').some(flag => flag.trim() === 'ANTI_STACK');
}

export function isAvailableItemData(item: { id?: number; type?: string; name?: string | null }): boolean {
  if (isUnavailableItemVnum(item.id) || item.type === 'ITEM_SKILLFORGET') return false;
  return !/^(ksi[eę]ga|opaska) zapomnienia$/i.test(item.name?.trim() ?? '');
}

const CLASS_ANTI_FLAGS: Record<CharacterSave['classId'], string> = {
  warrior: 'ANTI_MUSA',
  ninja: 'ANTI_ASSASSIN',
  sura: 'ANTI_SURA',
  shaman: 'ANTI_MUDANG'
};

const CLASS_NAMES: Record<CharacterSave['classId'], string> = {
  warrior: 'Wojownik',
  ninja: 'Ninja',
  sura: 'Sura',
  shaman: 'Szaman'
};

export function blockedClassesByAntiFlag(antiFlag: string | null | undefined): CharacterSave['classId'][] {
  const flags = new Set((antiFlag ?? '').split('|').map(flag => flag.trim()).filter(Boolean));
  return (Object.keys(CLASS_ANTI_FLAGS) as CharacterSave['classId'][])
    .filter(classId => flags.has(CLASS_ANTI_FLAGS[classId]));
}

export function canClassUseItem(antiFlag: string | null | undefined, classId: CharacterSave['classId']): boolean {
  return !blockedClassesByAntiFlag(antiFlag).includes(classId);
}

export function formatBlockedClasses(antiFlag: string | null | undefined): string {
  return blockedClassesByAntiFlag(antiFlag).map(classId => CLASS_NAMES[classId]).join(', ');
}

/**
 * Flagi założenia przedmiotu. W zaimportowanym item_proto wszystkie tarcze (ITEM_ARMOR / ARMOR_SHIELD, 120 rekordów)
 * mają `wear` = WEAR_UNIQUE zamiast WEAR_SHIELD, przez co slot tarczy był nieosiągalny. Podtyp ARMOR_SHIELD jest
 * jednoznaczny, więc dla tarcz flaga WEAR_SHIELD jest wyprowadzana z podtypu (dane źródłowe pozostają bez zmian).
 */
export function effectiveWearFlags(item: { type?: string; subtype?: string; wear?: string }): string[] {
  if (item.type === 'ITEM_ARMOR' && item.subtype === 'ARMOR_SHIELD') return ['WEAR_SHIELD'];
  return (item.wear ?? '').split('|').map(flag => flag.trim()).filter(Boolean);
}

export function equipmentSlotForItem(item: { type?: string; subtype?: string; wear?: string }): EquipmentSlot | null {
  if (item.type === 'ITEM_COSTUME') {
    if (item.subtype === 'COSTUME_BODY') return 'costumeBody';
    if (item.subtype === 'COSTUME_HAIR') return 'costumeHair';
    return null;
  }
  // Consumables such as timed potions carry a WEAR_ flag but are not gear.
  if (item.type === 'ITEM_USE') return null;
  const wearFlags = effectiveWearFlags(item);
  const slotByWear: Record<string, EquipmentSlot> = {
    WEAR_WEAPON: 'weapon', WEAR_BODY: 'body', WEAR_HEAD: 'head', WEAR_SHIELD: 'shield',
    WEAR_WRIST: 'bracelet', WEAR_FOOTS: 'boots', WEAR_NECK: 'necklace', WEAR_EAR: 'earrings', WEAR_BELT: 'belt'
  };
  return wearFlags.map(flag => slotByWear[flag]).find((slot): slot is EquipmentSlot => Boolean(slot)) ?? null;
}

export function hasTimedEquipmentDuration(item: { type?: string; limits?: { type: string; value: number | string | null }[] }): boolean {
  return item.type === 'ITEM_COSTUME' && (item.limits ?? []).some(limit =>
    limit.type === 'REAL_TIME' || limit.type === 'REAL_TIME_FIRST_USE'
  );
}

export function canEquipItemData(
  item: { type?: string; subtype?: string; wear?: string; antiFlag?: string; limits?: { type: string; value: number | string | null }[] },
  classId: CharacterSave['classId'],
  level: number
): boolean {
  if (!equipmentSlotForItem(item)) return false;
  if (!canClassUseItem(item.antiFlag, classId)) return false;
  const requiredLevel = (item.limits ?? [])
    .filter(limit => limit.type === 'LEVEL' && typeof limit.value === 'number')
    .reduce((highest, limit) => Math.max(highest, limit.value as number), 0);
  return level >= requiredLevel;
}

export function compareItemBonuses(
  candidate: { applies?: { type: string; value: number | string | null }[] },
  current: { applies?: { type: string; value: number }[] } | null | undefined
): string[] {
  if (!current) return ['Slot jest pusty — brak przedmiotu do porównania.'];
  const candidateBonuses = new Map((candidate.applies ?? []).filter(a => a.type !== 'APPLY_NONE' && typeof a.value === 'number').map(a => [a.type, a.value as number]));
  const currentBonuses = new Map((current.applies ?? []).map(a => [a.type, a.value]));
  const types = new Set([...candidateBonuses.keys(), ...currentBonuses.keys()]);
  const differences = [...types]
    .map(type => ({ type, delta: (candidateBonuses.get(type) ?? 0) - (currentBonuses.get(type) ?? 0) }))
    .filter(row => row.delta !== 0)
    .map(row => row.type.replace('APPLY_', '') + ': ' + (row.delta > 0 ? '+' : '') + row.delta);
  return differences.length ? differences : ['Brak różnic w dodatkowych bonusach.'];
}

/** Plus level encoded in a canonical item_proto name ("Miecz+4" -> 4). */
export function nameRefineLevel(name: string | null | undefined): number | null {
  const match = name?.trim().match(/\+(\d)$/);
  return match ? Number(match[1]) : null;
}

/**
 * Dropped equipment is stored under its proto name ("... +4") without refineLevel,
 * so the name is authoritative and the saved counter is only a fallback.
 */
export function effectiveRefineLevel(name: string | null | undefined, storedLevel?: number): number {
  return nameRefineLevel(name) ?? storedLevel ?? 0;
}

/** Appends "+N" only when the name does not already carry a level. */
export function itemDisplayName(name: string, storedLevel?: number): string {
  return nameRefineLevel(name) === null ? `${name} +${storedLevel ?? 0}` : name;
}
