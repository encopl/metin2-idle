import { describe, expect, it } from 'vitest';
import { SKILLS_BY_SPECIALIZATION } from './classSkills';
import { grantExp, characterBonuses, expNeededFor } from '../engine/idle';
import type { CharacterSave } from '../database/db';

// Kontrola balansu Idle: koszty PE pochodzą z Wiki (dane źródłowe), a maksymalne PE z autorskiego wzoru Idle.
// Test pilnuje, aby żadna umiejętność nie była na stałe poza zasięgiem postaci bez inwestycji w INT.
const baseCharacter = (): CharacterSave => ({
  id: 'p', name: 'P', classId: 'warrior', specializationId: 'body', level: 1, exp: 0, skillPoints: 0, createdAt: '', updatedAt: '',
  hp: 100, maxHp: 100, mp: 105, maxMp: 105, status: { str: 6, dex: 3, int: 3, vit: 4 }, statusPoints: 0, attack: 12, defense: 3,
  magicAttack: 2, magicDefense: 1, yang: 0, kills: 0, lastSimulatedAt: 0, totalOfflineSeconds: 0, battleLog: [], inventory: [], equipment: {},
  expedition: null, autoCombat: true, combatState: { enemyHp: 47, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }, targetMob: null
} as unknown as CharacterSave);

describe('budżet PE umiejętności', () => {
  it('każda umiejętność z kosztem PE mieści się w maksymalnych PE postaci poziomu 60 bez dodatkowych statystyk', () => {
    let exp = 0; for (let l = 1; l < 60; l++) exp += expNeededFor(l);
    const c = grantExp(baseCharacter(), exp, 1000);
    const maxMp = c.maxMp + characterBonuses(c, 1000).maxMp;
    const all = Object.values(SKILLS_BY_SPECIALIZATION).flat().filter(s => s.manaCostWiki > 0);
    expect(all.length).toBeGreaterThan(0);
    for (const s of all) expect(s.manaCostWiki, s.name).toBeLessThanOrEqual(maxMp);
  });
});
