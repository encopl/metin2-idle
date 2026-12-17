import { describe, expect, it } from 'vitest';
import { equipmentBonuses, simulate } from '../engine/idle';
import { normalizeCharacter } from '../database/save';
import type { EquippedItem } from '../database/db';
import { expiryForEquip, removeExpiredEquipment, timedCostumeDuration } from './timedCostumes';

const day = { type: 'ITEM_COSTUME', limits: [{ type: 'REAL_TIME', value: 86400 }] };
const firstUse = { type: 'ITEM_COSTUME', limits: [{ type: 'REAL_TIME_FIRST_USE', value: 604800 }] };
const costume = (expiresAt?: number): EquippedItem => ({ vnum: 41001, name: 'Kostium', slot: 'costumeBody', applies: [{ type: 'APPLY_ATT_GRADE_BONUS', value: 50 }], values: [], ...(expiresAt !== undefined ? { expiresAt } : {}) });

const base = { id: 'p', name: 'P', classId: 'warrior', specializationId: 'body', level: 1, exp: 0, hp: 100, maxHp: 100, mp: 10, maxMp: 10, status: { str: 6, dex: 3, int: 3, vit: 4 }, attack: 12, defense: 3, magicAttack: 2, magicDefense: 1, yang: 0, kills: 0, lastSimulatedAt: 1000, totalOfflineSeconds: 0, battleLog: [], inventory: [], createdAt: '', updatedAt: '' };

describe('kostiumy czasowe', () => {
  it('rozpoznaje licznik i ustawia wygaśnięcie raz', () => {
    expect(timedCostumeDuration(day)).toEqual({ kind: 'REAL_TIME', seconds: 86400 });
    expect(timedCostumeDuration({ type: 'ITEM_ARMOR', limits: day.limits })).toBeNull();
    expect(expiryForEquip(day, undefined, 1000)).toBe(1000 + 86_400_000);
    expect(expiryForEquip(firstUse, undefined, 1000)).toBe(1000 + 604_800_000);
    expect(expiryForEquip({ type: 'ITEM_COSTUME', limits: [] }, undefined, 1000)).toBeUndefined();
  });
  it('zachowuje istniejący znacznik i odrzuca wygasły lub nieprawidłowy', () => {
    expect(expiryForEquip(firstUse, 5000, 1000)).toBe(5000);
    expect(expiryForEquip(firstUse, 1000, 1000)).toBeNull();
    expect(expiryForEquip(firstUse, Number.NaN, 1000)).toBeNull();
  });
  it('usuwa wygasłe sloty bez ruszania pozostałych', () => {
    const result = removeExpiredEquipment({ costumeBody: costume(500), costumeHair: { ...costume(9000), slot: 'costumeHair' } }, 1000);
    expect(result.expired).toHaveLength(1);
    expect(result.equipment?.costumeBody).toBeNull();
    expect(result.equipment?.costumeHair?.expiresAt).toBe(9000);
  });
  it('wygasły kostium nie daje bonusów', () => {
    const c = normalizeCharacter({ ...base, equipment: { costumeBody: costume(500) } });
    expect(equipmentBonuses(c, 400).attack).toBeGreaterThan(0);
    expect(equipmentBonuses(c, 600).attack).toBe(0);
  });
  it('symulacja zdejmuje wygasły kostium i zapisuje wpis w dzienniku', () => {
    const c = normalizeCharacter({ id: 'p', name: 'P', classId: 'warrior', specializationId: 'body', level: 1, exp: 0, hp: 100, maxHp: 100, mp: 10, maxMp: 10, status: { str: 6, dex: 3, int: 3, vit: 4 }, attack: 12, defense: 3, magicAttack: 2, magicDefense: 1, yang: 0, kills: 0, lastSimulatedAt: 1000, totalOfflineSeconds: 0, battleLog: [], inventory: [], equipment: { costumeBody: costume(2000) }, createdAt: '', updatedAt: '' });
    expect(c.equipment?.costumeBody?.expiresAt).toBe(2000);
    const after = simulate(c, 5, 10_000);
    expect(after.equipment?.costumeBody).toBeNull();
    expect(after.battleLog.some(entry => entry.text.includes('Wygasł czasowy przedmiot'))).toBe(true);
  });
  it('odrzuca nieprawidłowy znacznik wygaśnięcia w zapisie', () => {
    const raw = { id: 'p', name: 'P', classId: 'warrior', specializationId: 'body', level: 1, exp: 0, hp: 100, maxHp: 100, mp: 10, maxMp: 10, status: { str: 6, dex: 3, int: 3, vit: 4 }, attack: 12, defense: 3, magicAttack: 2, magicDefense: 1, yang: 0, kills: 0, lastSimulatedAt: 1000, totalOfflineSeconds: 0, battleLog: [], inventory: [], createdAt: '', updatedAt: '' };
    expect(() => normalizeCharacter({ ...raw, equipment: { costumeBody: { ...costume(), expiresAt: -5 } } })).toThrow();
  });
});
