import { describe, expect, it } from 'vitest';
import type { CharacterSave } from '../database/db';
import { effectiveRefineLevel, itemDisplayName } from './itemRules';
import { attemptDemonTowerUpgrade, completeDemonTowerStage, DEMON_TOWER_REAPER_CHEST_NAME, DEMON_TOWER_REAPER_CHEST_VNUM, DEMON_TOWER_RUN_COOLDOWN_MS, DEMON_TOWER_STAGES, demonTowerCooldownRemaining, demonTowerFightBlocker, simulateDemonTowerFight, startDemonTower, type DemonTowerMob } from './demonTower';
import { simulate } from '../engine/idle';

const NOW = 1_000_000_000;
const stone: DemonTowerMob = { id: 8015, name: 'Metin Twardości', type: 'STONE', level: 50, hp: 1000, damageMin: 0, damageMax: 0, defense: 0, exp: 10, goldMin: 10, goldMax: 10 };

function hero(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 'tower-fight', name: 'Tester', classId: 'warrior', specializationId: 'body', level: 75,
    exp: 0, skillPoints: 0, skillLevel: 0, skillMastery: 'basic', skillBookSuccesses: 0,
    skillStoneSuccesses: 0, skillNextBookAt: 0, createdAt: '2026-01-01', updatedAt: '2026-01-01',
    hp: 5000, maxHp: 5000, mp: 100, maxMp: 100, status: { str: 1, dex: 1, int: 1, vit: 1 },
    statusPoints: 0, attack: 100, defense: 10, magicAttack: 10, magicDefense: 10, yang: 0, kills: 0,
    lastSimulatedAt: NOW - 5000, totalOfflineSeconds: 0, battleLog: [], inventory: [], expedition: null,
    autoCombat: false, combatState: { enemyHp: 55, playerClock: 1, enemyClock: 2, skillClock: 0, respawn: 0, poisonSeconds: 12 },
    demonTower: startDemonTower(undefined, 75, NOW - 10_000)!,
    ...overrides
  };
}

describe('Wieża Demonów – walka nie zaburza reszty gry', () => {
  it('zachowuje wybrany cel polowania, jego stan walki i znacznik offline', () => {
    const hunt = { id: 101, name: 'Dziki Pies', mobType: 'MONSTER', level: 1, hp: 126, damageMin: 1, damageMax: 2, defense: 1, exp: 1, goldMin: 1, goldMax: 1 };
    const before = hero({ targetMob: hunt });
    const result = simulateDemonTowerFight(before, [stone], NOW)!;
    expect(result.character.targetMob).toEqual(hunt);
    expect(result.character.combatState).toEqual(before.combatState);
    expect(result.character.lastSimulatedAt).toBe(before.lastSimulatedAt);
    expect(result.character.autoCombat).toBe(false);
  });

  it('nie zapisuje zdarzeń z przyszłości i nie wygasza przedmiotów przed czasem', () => {
    const before = hero({ inventory: [{ id: 'timed', name: 'Czasowy', quantity: 1, source: 'server-proto', vnum: 25040, expiresAt: NOW + 2000 }] });
    const result = simulateDemonTowerFight(before, [stone], NOW)!;
    expect(result.character.inventory.some(item => item.id === 'timed')).toBe(true);
    expect(result.character.battleLog.every(event => Date.parse(event.at) <= NOW)).toBe(true);
  });

  it('blokuje walkę podczas wyprawy, więc nie da się jej zakończyć przed czasem', () => {
    const expedition = { id: 'e', name: 'Trening', kind: 'training' as const, difficulty: 'normal' as const, startedAt: NOW, endsAt: NOW + 60_000, durationSeconds: 60 };
    const before = hero({ expedition });
    expect(demonTowerFightBlocker(before)).toContain('wyprawie');
    expect(simulateDemonTowerFight(before, [stone], NOW)).toBeNull();
  });

  it('blokuje walkę podczas polowania na bossa i przy zerowych PŻ', () => {
    const boss = { bossId: '693', bossHp: 10, playerClock: 0, bossClock: 0, skillClock: 0 };
    expect(simulateDemonTowerFight(hero({ activeBossFight: boss }), [stone], NOW)).toBeNull();
    expect(simulateDemonTowerFight(hero({ hp: 0 }), [stone], NOW)).toBeNull();
  });

  it('zapisuje w dzienniku osiągnięcie odblokowane w Wieży', () => {
    const before = hero({ demonTower: { ...startDemonTower(undefined, 75, NOW - 10_000)!, stageIndex: 2, stageProgress: 5 } });
    const king: DemonTowerMob = { ...stone, id: 1091, name: 'Król Demonów', type: 'MONSTER' };
    const result = simulateDemonTowerFight(before, [king], NOW)!;
    expect(result.character.battleLog.some(event => event.text.includes('Pogromca Króla Demonów'))).toBe(true);
  });
});

describe('Wieża Demonów – kowal a przedmioty z dropu', () => {
  const protos = [
    { id: 100, name: 'Miecz+4', type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD', wear: 'WEAR_WEAPON', refine: 101, refineSet: 1 },
    { id: 101, name: 'Miecz+5', type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD', wear: 'WEAR_WEAPON', refine: 102, refineSet: 1 }
  ];
  const atSmith = () => hero({
    yang: 1_000_000,
    inventory: [{ id: 'drop', name: 'Miecz+4', quantity: 1, source: 'server-proto', vnum: 100 }],
    demonTower: { ...startDemonTower(undefined, 75, NOW)!, stageIndex: 6, blacksmith: 'weaponsmith' }
  });

  it('liczy szansę i koszt z poziomu w nazwie, nie z brakującego refineLevel', () => {
    // +4: 60% i 25 000 Yang. Poprzednio przedmiot był traktowany jak +0 (100%, 1000 Yang).
    const failed = attemptDemonTowerUpgrade(atSmith(), 'drop', protos, 61)!;
    expect(failed.success).toBe(false);
    expect(failed.character.yang).toBe(975_000);
    const success = attemptDemonTowerUpgrade(atSmith(), 'drop', protos, 60)!;
    expect(success.character.inventory[0]).toMatchObject({ vnum: 101, refineLevel: 5 });
  });

  it('nie dubluje poziomu w wyświetlanej nazwie', () => {
    expect(itemDisplayName('Miecz+4', 0)).toBe('Miecz+4');
    expect(itemDisplayName('Miecz +7', 7)).toBe('Miecz +7');
    expect(itemDisplayName('Pas', 3)).toBe('Pas +3');
    expect(effectiveRefineLevel('Miecz+4', 0)).toBe(4);
  });
});


describe('Wieża Demonów – regeneracja i cooldown runu', () => {
  it('wyłącza regenerację przeciwnika wyłącznie w symulacji walki Wieży', () => {
    const regeneratingStone: DemonTowerMob = { ...stone, hp: 1000, regenCycle: 1, regenPercent: 100 };
    const result = simulateDemonTowerFight(hero({ attack: 100, defense: 10_000 }), [regeneratingStone], NOW, () => 0.5, 60);
    expect(result).not.toBeNull();
    expect(result?.defeated).toBeFalsy();
    expect(result && !result.defeated ? result.completedStage.id : null).toBe('hardness-metin');
    expect(result?.character.demonTower?.stageIndex).toBe(1);
  });

  it('zachowuje regenerację mobów w zwykłym Auto Combat poza Wieżą', () => {
    const target = { id: 8015, name: 'Metin Twardości', mobType: 'STONE', level: 50, hp: 1000, damageMin: 0, damageMax: 0, defense: 0, exp: 10, goldMin: 10, goldMax: 10, regenCycle: 1, regenPercent: 50 };
    // Poza Wieżą: od 20.12.2026 trwający run Wieży wstrzymuje zwykłe polowanie (jedna aktywność naraz).
    const before = hero({
      demonTower: { ...startDemonTower(undefined, 75, NOW - 10_000)!, status: 'idle' },
      targetMob: target,
      autoCombat: true,
      combatState: { enemyHp: 500, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0, enemyRegenClock: 0 }
    });
    const after = simulate(before, 1, NOW);
    expect(after.combatState.enemyHp).toBe(1000);
  });

  it('uruchamia 30-minutowy cooldown dopiero po ukończeniu całego runu', () => {
    const key = { id: 'tower-key', name: 'Klucz Zin-Bong-In', quantity: 1, source: 'server-proto' as const, vnum: 30304 };
    const activeTower = { ...startDemonTower(undefined, 75, NOW - 60_000)!, stageIndex: 8, stageProgress: 0 };
    const before = hero({ inventory: [key], demonTower: activeTower });
    const reaper: DemonTowerMob = { ...stone, id: 1093, name: 'Umarły Rozpruwacz', type: 'MONSTER', hp: 1000 };
    const completed = completeDemonTowerStage(before, [reaper], NOW);
    expect(completed?.completedRun).toBe(true);
    expect(completed?.character.demonTower?.lastCompletedAt).toBe(NOW);
    expect(demonTowerCooldownRemaining(completed?.character.demonTower, NOW)).toBe(DEMON_TOWER_RUN_COOLDOWN_MS);
    expect(startDemonTower(completed!.character.demonTower, 75, NOW + DEMON_TOWER_RUN_COOLDOWN_MS - 1)).toBeNull();
    expect(startDemonTower(completed!.character.demonTower, 75, NOW + DEMON_TOWER_RUN_COOLDOWN_MS)).not.toBeNull();
  });


  it('przeprowadza pełny 34-etapowy run od Metinu Twardości do Umarłego Rozpruwacza', () => {
    const mobIds = [...new Set(DEMON_TOWER_STAGES.flatMap(stage => stage.mobIds))];
    const mobs: DemonTowerMob[] = mobIds.map(id => ({
      ...stone,
      id,
      name: `Testowy przeciwnik ${id}`,
      type: id >= 8000 ? 'STONE' : 'MONSTER',
      hp: 10,
      damageMin: 0,
      damageMax: 0,
      defense: 0,
      exp: 1,
      goldMin: 1,
      goldMax: 1,
      regenCycle: 1,
      regenPercent: 100
    }));
    let character = hero({
      level: 75,
      attack: 10_000,
      defense: 10_000,
      hp: 5_000,
      maxHp: 5_000,
      demonTower: startDemonTower(undefined, 75, NOW)!
    });
    const totalEncounters = DEMON_TOWER_STAGES.reduce((sum, stage) => sum + stage.mobIds.length, 0);
    expect(totalEncounters).toBe(34);

    for (let encounter = 0; encounter < totalEncounters; encounter++) {
      const result = simulateDemonTowerFight(character, mobs, NOW + encounter * 1000, () => 0, 30);
      expect(result, `Nie udało się przejść starcia ${encounter + 1}/${totalEncounters}`).not.toBeNull();
      character = result!.character;
    }

    expect(character.demonTower).toMatchObject({
      status: 'completed',
      stageIndex: DEMON_TOWER_STAGES.length,
      stageProgress: 0,
      completedRuns: 1,
      lastCompletedAt: NOW + (totalEncounters - 1) * 1000
    });
    expect(character.bossVictories).toMatchObject({ '1091': 1, '1092': 1, '1093': 1 });
    expect(character.inventory.filter(item => item.vnum === DEMON_TOWER_REAPER_CHEST_VNUM && item.name === DEMON_TOWER_REAPER_CHEST_NAME))
      .toHaveLength(1);
    expect(startDemonTower(character.demonTower, 75, NOW + totalEncounters * 1000)).toBeNull();
  });

  it('nie uruchamia cooldownu za nieukończony run i blokuje cofnięcie zegara', () => {
    const state = { ...startDemonTower(undefined, 75, NOW)!, lastCompletedAt: NOW };
    expect(demonTowerCooldownRemaining(state, NOW + 1000)).toBe(DEMON_TOWER_RUN_COOLDOWN_MS - 1000);
    expect(startDemonTower(state, 75, NOW - 1)).toBeNull();
  });
});
