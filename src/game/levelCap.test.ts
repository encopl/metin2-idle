import { describe, expect, it } from 'vitest';
import type { CharacterSave } from '../database/db';
import { expNeededFor, grantExp } from '../engine/idle';
import { isAtLevelCap, MAX_CHARACTER_LEVEL } from './expCurve';
import { initialStatus } from './status';

// D-C1 (decyzja właściciela 19.12.2026): maksymalny poziom 120.
const base = (level: number, exp = 0): CharacterSave => ({
  id: 'cap', name: 'Cap', classId: 'warrior', specializationId: 'body', level, exp, skillPoints: 0, skillLevel: 0, skillMastery: 'basic',
  skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0, createdAt: '', updatedAt: '', hp: 1000, maxHp: 1000, mp: 500, maxMp: 500,
  status: initialStatus('warrior'), statusPoints: 0, attack: 100, defense: 100, magicAttack: 100, magicDefense: 100, yang: 0, kills: 0,
  lastSimulatedAt: 0, totalOfflineSeconds: 0, battleLog: [], inventory: [], equipment: {}, expedition: null, autoCombat: true,
  combatState: { enemyHp: 10, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }
});

describe('limit poziomu 120 (D-C1)', () => {
  it('stała i pomocnik', () => {
    expect(MAX_CHARACTER_LEVEL).toBe(120);
    expect(isAtLevelCap(119)).toBe(false);
    expect(isAtLevelCap(120)).toBe(true);
    expect(isAtLevelCap(125)).toBe(true);
  });

  it('awans 119 → 120 działa, nadmiar EXP przepada, dalej brak awansu', () => {
    const c = grantExp(base(119), expNeededFor(119) * 5, 0);
    expect(c.level).toBe(120);
    expect(c.exp).toBe(0);
    expect(c.skillPoints).toBe(1);
    const again = grantExp(c, 1_000_000_000, 0);
    expect(again.level).toBe(120);
    expect(again.exp).toBe(0);
    expect(again.maxHp).toBe(c.maxHp);
  });

  it('wiele poziomów naraz zatrzymuje się na 120', () => {
    const c = grantExp(base(110), 10 ** 12, 0);
    expect(c.level).toBe(120);
    expect(c.exp).toBe(0);
  });

  it('poniżej limitu EXP zostaje naliczony jak wcześniej', () => {
    const c = grantExp(base(50), 123, 0);
    expect(c).toMatchObject({ level: 50, exp: 123 });
  });

  it('stary zapis powyżej 120 zachowuje poziom, ale nie awansuje i nie zbiera EXP', () => {
    const c = grantExp(base(123, 5_000), 10 ** 10, 0);
    expect(c.level).toBe(123);
    expect(c.exp).toBe(0);
  });
});
