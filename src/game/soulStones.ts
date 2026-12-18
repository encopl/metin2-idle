import type { EquipmentSave, EquipmentSlot, InventoryEntry, SocketedStone } from '../database/db';
import { SOUL_STONE_KINDS, soulStoneVnum } from './questItemDrops';

/**
 * Osadzanie Kamieni Duszy (decyzja właściciela D5, 18.12.2026: kamienie można osadzać w broni i zbrojach).
 *
 * Zasady (najprostsze, bez losowości — szczegóły do ewentualnej zmiany przez właściciela):
 * - Liczba gniazd pochodzi z `item_proto` (`sockets`, maks. 3). Gniazda mają bronie (ITEM_WEAPON) oraz zbroje (ARMOR_BODY).
 * - Kamień z `wear` = WEAR_WEAPON pasuje do broni, WEAR_BODY do zbroi.
 * - Osadzenie zawsze się udaje i zużywa dokładnie 1 kamień. Kamieni nie można wyjmować ani podmieniać.
 * - Bonus kamienia to `applies` z `item_proto`, doliczany jak bonus przedmiotu (tylko gdy przedmiot jest założony).
 * - Gniazda przechodzą z przedmiotem przez zakładanie, zdejmowanie i ulepszanie.
 */

export const MAX_SOCKETS = 3;

export interface SoulStoneProto {
  id: number;
  name?: string | null;
  type?: string | null;
  subtype?: string | null;
  wear?: string | null;
  sockets?: number | null;
  applies?: { type: string; value: number | string | null }[];
}

export type SocketKind = 'weapon' | 'body';

const SOUL_STONE_VNUMS: ReadonlySet<number> = new Set(SOUL_STONE_KINDS.flatMap(kind => [0, 1, 2, 3, 4].map(grade => soulStoneVnum(kind.offset, grade))));

export function isSoulStoneVnum(vnum: number | undefined | null): boolean {
  return typeof vnum === 'number' && SOUL_STONE_VNUMS.has(vnum);
}

/** Do czego pasuje kamień: broń albo zbroja. */
export function soulStoneSocketKind(proto: SoulStoneProto | undefined): SocketKind | null {
  if (!proto || !isSoulStoneVnum(proto.id) || proto.type !== 'ITEM_METIN') return null;
  if (proto.wear === 'WEAR_WEAPON') return 'weapon';
  if (proto.wear === 'WEAR_BODY') return 'body';
  return null;
}

/** Rodzaj gniazd przedmiotu: broń albo zbroja (ARMOR_BODY); inne przedmioty nie mają gniazd. */
export function itemSocketKind(proto: SoulStoneProto | undefined): SocketKind | null {
  if (!proto) return null;
  if (proto.type === 'ITEM_WEAPON' && (proto.subtype ?? '').startsWith('WEAPON_') && proto.subtype !== 'WEAPON_ARROW') return 'weapon';
  if (proto.type === 'ITEM_ARMOR' && proto.subtype === 'ARMOR_BODY') return 'body';
  return null;
}

export function socketCapacity(proto: SoulStoneProto | undefined): number {
  if (!itemSocketKind(proto)) return 0;
  const sockets = Number(proto?.sockets ?? 0);
  return Number.isSafeInteger(sockets) ? Math.max(0, Math.min(MAX_SOCKETS, sockets)) : 0;
}

export function socketedStoneFromProto(proto: SoulStoneProto): SocketedStone {
  return {
    vnum: proto.id,
    name: proto.name ?? `Kamień Duszy ${proto.id}`,
    applies: (proto.applies ?? [])
      .filter(apply => apply.type !== 'APPLY_NONE' && typeof apply.value === 'number' && Number.isFinite(apply.value) && apply.value !== 0)
      .map(apply => ({ type: apply.type, value: apply.value as number }))
  };
}

/** Bonusy wszystkich osadzonych kamieni (doklejane do bonusów założonego przedmiotu). */
export function socketApplies(sockets: readonly SocketedStone[] | undefined): { type: string; value: number }[] {
  return (sockets ?? []).flatMap(stone => stone.applies.map(apply => ({ ...apply })));
}

export type SocketTarget = { kind: 'inventory'; entryId: string } | { kind: 'equipment'; slot: EquipmentSlot };

export type SocketResult =
  | { ok: true; inventory: InventoryEntry[]; equipment: EquipmentSave; stone: SocketedStone; targetName: string }
  | { ok: false; reason: 'missing-stone' | 'not-a-stone' | 'missing-target' | 'no-sockets' | 'wrong-kind' | 'full' };

export function socketSoulStone(input: {
  inventory: InventoryEntry[];
  equipment: EquipmentSave | undefined;
  stoneEntryId: string;
  target: SocketTarget;
  protoById: ReadonlyMap<number, SoulStoneProto>;
}): SocketResult {
  const equipment: EquipmentSave = { ...(input.equipment ?? {}) };
  const stoneEntry = input.inventory.find(item => item.id === input.stoneEntryId && Number.isSafeInteger(item.quantity) && item.quantity > 0);
  if (!stoneEntry?.vnum) return { ok: false, reason: 'missing-stone' };
  const stoneProto = input.protoById.get(stoneEntry.vnum);
  const stoneKind = soulStoneSocketKind(stoneProto);
  if (!stoneProto || !stoneKind || stoneEntry.sockets?.length) return { ok: false, reason: 'not-a-stone' };

  let targetVnum: number | undefined;
  let existing: SocketedStone[] = [];
  let targetName = '';
  if (input.target.kind === 'inventory') {
    const entryId = input.target.entryId;
    if (entryId === stoneEntry.id) return { ok: false, reason: 'missing-target' };
    const entry = input.inventory.find(item => item.id === entryId && item.quantity > 0);
    if (!entry?.vnum || entry.expiresAt !== undefined) return { ok: false, reason: 'missing-target' };
    targetVnum = entry.vnum; existing = entry.sockets ?? []; targetName = entry.name;
  } else {
    const item = equipment[input.target.slot];
    if (!item) return { ok: false, reason: 'missing-target' };
    targetVnum = item.vnum; existing = item.sockets ?? []; targetName = item.name;
  }
  const targetProto = input.protoById.get(targetVnum);
  const capacity = socketCapacity(targetProto);
  if (capacity === 0) return { ok: false, reason: 'no-sockets' };
  if (itemSocketKind(targetProto) !== stoneKind) return { ok: false, reason: 'wrong-kind' };
  if (existing.length >= capacity) return { ok: false, reason: 'full' };

  const stone = socketedStoneFromProto(stoneProto);
  // Zużycie dokładnie jednego kamienia.
  let inventory = input.inventory
    .map(item => item.id === stoneEntry.id ? { ...item, quantity: item.quantity - 1 } : item)
    .filter(item => item.quantity > 0);
  if (input.target.kind === 'inventory') {
    const entryId = input.target.entryId;
    const target = inventory.find(item => item.id === entryId)!;
    const socketed: InventoryEntry = { ...target, quantity: 1, sockets: [...existing, stone] };
    // Przedmiot z kamieniem jest zawsze osobną sztuką (nigdy nie łączy się w stos).
    inventory = target.quantity > 1
      ? [...inventory.map(item => item.id === entryId ? { ...item, quantity: item.quantity - 1 } : item), { ...socketed, id: crypto.randomUUID() }]
      : inventory.map(item => item.id === entryId ? socketed : item);
  } else {
    const item = equipment[input.target.slot]!;
    equipment[input.target.slot] = { ...item, sockets: [...existing, stone], applies: [...item.applies, ...stone.applies] };
  }
  return { ok: true, inventory, equipment, stone, targetName };
}

/** Walidacja gniazd z zapisu: tylko prawdziwe Kamienie Duszy, maks. 3, bonusy liczbowe. Niepoprawne wpisy są pomijane. */
export function readSocketedStones(value: unknown): SocketedStone[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const stones: SocketedStone[] = [];
  for (const raw of value) {
    if (stones.length >= MAX_SOCKETS) break;
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as Record<string, unknown>;
    if (!isSoulStoneVnum(row.vnum as number) || typeof row.name !== 'string' || !row.name.trim() || !Array.isArray(row.applies)) continue;
    const applies = row.applies.flatMap(apply => {
      if (!apply || typeof apply !== 'object') return [];
      const { type, value: amount } = apply as Record<string, unknown>;
      return typeof type === 'string' && type.trim() && typeof amount === 'number' && Number.isFinite(amount) && Math.abs(amount) <= 1000
        ? [{ type, value: amount }] : [];
    }).slice(0, 3);
    stones.push({ vnum: row.vnum as number, name: row.name.slice(0, 80), applies });
  }
  return stones.length ? stones : undefined;
}
