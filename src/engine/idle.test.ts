import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CharacterSave, MobCombatTarget } from '../database/db';
import { equipmentBonuses, rollMobDrops, simulate } from './idle';

function character(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 'test-character',
    name: 'Tester',
    classId: 'warrior',
    specializationId: 'body',
    level: 1,
    exp: 0,
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
    hp: 100,
    maxHp: 100,
    attack: 20,
    defense: 5,
    yang: 0,
    kills: 0,
    lastSimulatedAt: 0,
    totalOfflineSeconds: 0,
    battleLog: [],
    inventory: [],
    equipment: {},
    expedition: null,
    autoCombat: true,
    combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 },
    ...overrides
  };
}

function mob(overrides: Partial<MobCombatTarget> = {}): MobCombatTarget {
  return {
    id: 101,
    name: 'Testowy potwór',
    level: 1,
    hp: 1,
    damageMin: 1,
    damageMax: 1,
    defense: 0,
    exp: 30,
    goldMin: 4,
    goldMax: 6,
    drops: [{ type: 'drop', killDrop: null, entries: [{ itemVnum: 200, itemName: 'Testowy miecz', quantity: 1, chanceRaw: 400, extraRaw: [] }] }],
    ...overrides
  };
}

afterEach(() => vi.restoreAllMocks());

describe('silnik walki i nagród', () => {
  it('sumuje bonusy ekwipunku i wartości broni', () => {
    const c = character({
      equipment: {
        weapon: { vnum: 10, name: 'Miecz', slot: 'weapon', applies: [{ type: 'APPLY_ATT_GRADE_BONUS', value: 3 }], values: [0, 0, 0, 8, 12] },
        body: { vnum: 20, name: 'Zbroja', slot: 'body', applies: [{ type: 'APPLY_MAX_HP', value: 50 }, { type: 'APPLY_DEF_GRADE', value: 2 }], values: [0, 4] }
      }
    });
    expect(equipmentBonuses(c)).toEqual({ attack: 13, defense: 6, maxHp: 50 });
  });

  it('nie przyznaje EXP ani dropu przy różnicy co najmniej 16 poziomów, ale przyznaje Yang', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const c = character({ level: 17, targetMob: mob({ level: 1 }) });
    const result = simulate(c, 2, 2000);
    expect(result.kills).toBe(1);
    expect(result.exp).toBe(0);
    expect(result.yang).toBe(5);
    expect(result.inventory).toHaveLength(0);
  });

  it('przyznaje EXP i przedmiot po pokonaniu potwora bez kary poziomów', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const result = simulate(character({ targetMob: mob() }), 2, 2000);
    expect(result.kills).toBe(1);
    expect(result.exp).toBe(30);
    expect(result.inventory).toHaveLength(1);
    expect(result.inventory[0]).toMatchObject({ vnum: 200, quantity: 1, name: 'Testowy miecz' });
  });

  it('losuje jeden ważony wpis z grupy typu kill po aktywacji triggera', () => {
    vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.75);
    const result = rollMobDrops([], mob({ drops: [{
      type: 'kill',
      killDrop: 1,
      entries: [
        { itemVnum: 201, itemName: 'Pierwszy', quantity: 1, chanceRaw: 1, extraRaw: [] },
        { itemVnum: 202, itemName: 'Drugi', quantity: 2, chanceRaw: 3, extraRaw: [] }
      ]
    }] }));
    expect(result.dropped).toHaveLength(1);
    expect(result.dropped[0]).toMatchObject({ vnum: 202, quantity: 2 });
  });
});
