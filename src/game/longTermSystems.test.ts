// Audyt systemów długoterminowych (grudzień 2026): regeneracja z premii HP_REGEN / SP_REGEN.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CharacterSave } from '../database/db';
import { characterBonuses, regenBonusPercent, simulate } from '../engine/idle';
import { simulateBossFight, startBossFight } from '../engine/bosses';
import { initialStatus } from './status';
import { emptyAlchemySave } from './alchemy';

function character(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 'lt', name: 'Długi', classId: 'warrior', specializationId: 'body', level: 30, exp: 0, skillPoints: 0,
    skillLevel: 0, skillMastery: 'basic', skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0,
    createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(),
    hp: 100, maxHp: 10_000, mp: 0, maxMp: 10_000, status: initialStatus('warrior'), statusPoints: 0,
    attack: 50, defense: 10, magicAttack: 40, magicDefense: 10, yang: 0, kills: 0, lastSimulatedAt: 0, totalOfflineSeconds: 0,
    battleLog: [], inventory: [], equipment: {}, expedition: null, autoCombat: false,
    combatState: { enemyHp: 47, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }, ...overrides
  };
}
const ring = (type: string, value: number) => ({ ring: { vnum: 1, name: 'Pierścień', slot: 'necklace' as const, values: [], applies: [{ type, value }] } });

beforeEach(() => { vi.spyOn(Math, 'random').mockReturnValue(0.99); });
afterEach(() => vi.restoreAllMocks());

describe('premie regeneracji z ekwipunku i Smoczej Alchemii', () => {
  it('APPLY_SP_REGEN +100% podwaja tempo odnawiania PE (wcześniej premia nie działała)', () => {
    const base = simulate(character(), 100, 100_000);
    const boosted = simulate(character({ equipment: ring('APPLY_SP_REGEN', 100) as CharacterSave['equipment'] }), 100, 100_000);
    expect(base.mp).toBe(20);
    expect(boosted.mp).toBe(40);
  });

  it('APPLY_HP_REGEN +100% podwaja tempo odnawiania PŻ', () => {
    const plain = character();
    const step = Math.floor((plain.maxHp + characterBonuses(plain, 0).maxHp) / 100);
    expect(simulate(plain, 100, 100_000).hp).toBe(100 + 10 * step);
    expect(simulate(character({ equipment: ring('APPLY_HP_REGEN', 100) as CharacterSave['equipment'] }), 100, 100_000).hp).toBe(100 + 20 * step);
  });

  it('premia ze Smoczego Granatu (SP_REGEN) jest liczona, a łączny limit to +400%', () => {
    const stone = { id: 'g', name: 'Smoczy Granat', quantity: 1, source: 'server-proto' as const, vnum: 150000, dragonSoulAdditionalApplies: [{ type: 'SP_REGEN', value: 10 }] };
    const alchemy = { ...emptyAlchemySave(0), equippedStoneIds: { garnet: 'g' } };
    expect(regenBonusPercent(character({ inventory: [stone], alchemy }), 'SP_REGEN', 0)).toBe(10);
    expect(regenBonusPercent(character({ equipment: ring('APPLY_SP_REGEN', 9999) as CharacterSave['equipment'] }), 'SP_REGEN', 0)).toBe(400);
  });

  it('SP_REGEN działa także w walce z bossem', () => {
    const boss = { id: '9001', name: 'Boss', mobType: 'MONSTER', level: 30, hp: 9_000_000, attack_min: 0, attack_max: 0, defense: 0, exp: 1, yang: 1, battleType: 'SPECIAL', source: { url: 't', page_id: null } };
    const plain = simulateBossFight(startBossFight(character(), boss, 0), boss, 100, 100_000);
    const boosted = simulateBossFight(startBossFight(character({ equipment: ring('APPLY_SP_REGEN', 100) as CharacterSave['equipment'] }), boss, 0), boss, 100, 100_000);
    expect(boosted.mp).toBe(plain.mp * 2);
  });
});
