// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CharacterSave, MobCombatTarget } from '../database/db';
import { rankHuntTargets, simulate, type MobProtoHydrationData } from '../engine/idle';
import { CAPE_OF_DRAGON_FIRE, mapGrantsRewardsDespiteLevelGap } from './huntMaps';
import { initialStatus } from './status';

type Mob = { id: number; name: string | null; level: number | null; rank: string; type: string };
const mobs: Mob[] = (() => { const raw = JSON.parse(readFileSync('public/data/proto_mobs.json', 'utf8')); return raw.records ?? raw; })();
const mobById = new Map(mobs.map(m => [m.id, m]));

function character(level: number, overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 't1', name: 'T1', classId: 'warrior', specializationId: 'body', level, exp: 0, skillPoints: 0, skillLevel: 0, skillMastery: 'basic',
    skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0, createdAt: '', updatedAt: '', hp: 1_000_000, maxHp: 1_000_000, mp: 0, maxMp: 0,
    status: initialStatus('warrior'), statusPoints: 0, attack: 100_000, defense: 10_000, magicAttack: 10, magicDefense: 10, yang: 0, kills: 0,
    lastSimulatedAt: 0, totalOfflineSeconds: 0, battleLog: [], inventory: [], equipment: {}, expedition: null, autoCombat: true,
    combatState: { enemyHp: 10, playerClock: 2, enemyClock: 0, skillClock: 0, respawn: 0 }, ...overrides
  };
}
const target = (id: number, level: number): MobCombatTarget => ({
  id, name: mobById.get(id)?.name ?? 'Kukła', mobType: 'MONSTER', level, hp: 10, damageMin: 0, damageMax: 0, defense: 0,
  exp: 1_000, goldMin: 5, goldMax: 5, battleType: 'SPECIAL', drops: []
});

beforeEach(() => { vi.spyOn(Math, 'random').mockReturnValue(0.5); });
afterEach(() => vi.restoreAllMocks());

describe('T1: Przylądek Smoczego Ognia', () => {
  it('potwory, bossowie i Metiny z Wiki istnieją w mob_proto pod tymi nazwami', () => {
    for (const row of CAPE_OF_DRAGON_FIRE.mobs) {
      const mob = mobById.get(row.id)!;
      expect(mob?.name, String(row.id)).toBe(row.name);
      expect(mob.type).toBe('MONSTER');
      expect(mob.level).toBeGreaterThanOrEqual(95);
      expect(mob.level).toBeLessThanOrEqual(101);
    }
    for (const id of CAPE_OF_DRAGON_FIRE.bossIds) expect(['BOSS', 'KING']).toContain(mobById.get(id)?.rank);
    for (const id of CAPE_OF_DRAGON_FIRE.metinIds) expect(mobById.get(id)?.type).toBe('STONE');
  });

  it('reguła mapy: nagrody do poz. 120 mimo różnicy ponad 20 poziomów; inne mapy bez zmian', () => {
    expect(mapGrantsRewardsDespiteLevelGap(120, 3001)).toBe(true);
    // D-10-1: stare zapisy powyżej limitu 120 też dostają nagrody (Yang/drop) na mapie.
    expect(mapGrantsRewardsDespiteLevelGap(121, 3001)).toBe(true);
    expect(mapGrantsRewardsDespiteLevelGap(130, 3001)).toBe(true);
    expect(mapGrantsRewardsDespiteLevelGap(120, 101)).toBe(false);
  });

  it('postać 119 dostaje EXP, postać 120 Yang (bez EXP — limit poziomu D-C1) za Gnolla Wojownika (95); postać 121 (stary zapis, D-10-1) — Yang bez EXP; zwykły potwór przy różnicy 24 — nie', () => {
    const at119 = simulate(character(119, { targetMob: target(3001, 95) }), 5, 5_000);
    expect(at119.exp > 0 || at119.level > 119).toBe(true);
    const at120 = simulate(character(120, { targetMob: target(3001, 95) }), 5, 5_000);
    expect(at120.kills).toBeGreaterThan(0);
    expect(at120.level).toBe(120);
    expect(at120.exp).toBe(0);
    expect(at120.yang).toBeGreaterThan(0);
    const at121 = simulate(character(121, { targetMob: target(3001, 95) }), 5, 5_000);
    expect(at121.kills).toBeGreaterThan(0);
    expect(at121.yang).toBeGreaterThan(0);
    expect(at121.level).toBe(121);
    expect(at121.exp).toBe(0);
    const other = simulate(character(119, { targetMob: target(101, 95) }), 5, 5_000);
    expect(other.kills).toBeGreaterThan(0);
    expect(other.yang).toBe(0);
  });

  it('ranking celów uwzględnia potwory mapy przy różnicy ponad 20 poziomów', () => {
    const records = mobs.filter(m => CAPE_OF_DRAGON_FIRE.mobs.some(row => row.id === m.id)) as unknown as MobProtoHydrationData[];
    const ids = rankHuntTargets(character(119), records).map(row => row.mob.id);
    expect(ids).toContain(3001);
    expect(rankHuntTargets(character(121), records).map(row => row.mob.id)).toContain(3001);
    expect(rankHuntTargets(character(121), [{ ...records[0], id: 101 }])).toHaveLength(0);
  });
});
