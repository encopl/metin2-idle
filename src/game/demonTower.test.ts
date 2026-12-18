import { describe, expect, it } from 'vitest';
import type { CharacterSave } from '../database/db';
import {
  attemptDemonTowerUpgrade, completeDemonTowerStage, currentDemonTowerStage,
  demonTowerUpgradeChance, demonTowerUpgradeYangCost, emptyDemonTowerSave,
  startDemonTower, DEMON_TOWER_REAPER_CHEST_NAME, DEMON_TOWER_REAPER_CHEST_VNUM, DEMON_TOWER_REAPER_CHEST_REWARDS, openDemonTowerReaperChest, simulateDemonTowerFight, type DemonTowerVictory,
  DEMON_TOWER_OPENING_STONE_VNUM, DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM, DEMON_TOWER_ZIN_SA_GUI_MAP_VNUM, demonTowerItemQuantity
} from './demonTower';

const mobs = [
  [8015, 'Metin Twardości', 50], [1001, 'Demon Żołnierz', 57], [1002, 'Demon Łucznik', 58],
  [1003, 'Demon Włócznik', 59], [1004, 'Demon Szaman', 60],
  [1031, 'Podły Demon Żołnierz', 67], [1032, 'Podły Demon Łucznik', 69], [1033, 'Podły Demon Włócznik', 70],
  [1034, 'Podły Demon Szaman', 71], [1039, 'Latająca Czaszka', 73], [1091, 'Król Demonów', 75],
  [8016, 'Metin Diabła', 55], [8017, 'Metin Upadku', 60], [1062, 'Brutalny Demon Łucznik', 69],
  [1092, 'Elit. Król Demonów', 75], [8018, 'Metin Śmierci', 65], [8019, 'Metin Morderstwa', 70],
  [1040, 'Nieśm. Duch', 74], [1093, 'Umarły Rozpruwacz', 78]
].map(([id, name, level]) => ({
  id: Number(id), name: String(name), type: [8015,8016,8017,8018,8019].includes(Number(id)) ? 'STONE' : 'MONSTER',
  level: Number(level), hp: 1000, damageMin: 10, damageMax: 20, defense: 10, exp: 100, goldMin: 10, goldMax: 20
}));

function player(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 'tower-test', name: 'Tester', classId: 'warrior', specializationId: 'body', level: 75,
    exp: 0, skillPoints: 0, skillLevel: 0, skillMastery: 'basic', skillBookSuccesses: 0,
    skillStoneSuccesses: 0, skillNextBookAt: 0, createdAt: '2026-01-01', updatedAt: '2026-01-01',
    hp: 1000, maxHp: 1000, mp: 100, maxMp: 100, status: { str: 1, dex: 1, int: 1, vit: 1 },
    statusPoints: 0, attack: 100, defense: 50, magicAttack: 10, magicDefense: 10, yang: 100000,
    kills: 0, lastSimulatedAt: 0, totalOfflineSeconds: 0, battleLog: [], inventory: [],
    equipment: {}, expedition: null, autoCombat: true,
    combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 },
    demonTower: emptyDemonTowerSave(), ...overrides
  } as CharacterSave;
}

function clearCurrentStage(character: CharacterSave, at: number, random = () => 0.1): CharacterSave {
  let current = character;
  let result = completeDemonTowerStage(current, mobs, at, random);
  while (result) {
    current = result.character;
    if (result.stageCompleted) return current;
    result = completeDemonTowerStage(current, mobs, at + 1, random);
  }
  throw new Error('Nie udało się ukończyć piętra Wieży Demonów w teście.');
}

describe('Wieża Demonów', () => {

  it('rozstrzyga starcie Wieży przez silnik walki i nalicza dokładnie jedno zabicie', () => {
    let c = player({ level: 75, attack: 500, defense: 5000 });
    c.demonTower = startDemonTower(c.demonTower, c.level, 1000)!;
    const result = simulateDemonTowerFight(c, mobs, 2000, () => 0.2, 120);
    expect(result).not.toBeNull();
    expect(result?.character.kills).toBe(c.kills + 1);
    expect(result?.character.demonTower).toMatchObject({ stageIndex: 1, stageProgress: 0, status: 'active' });
    expect(result?.character.targetMob).toBeNull();
    expect(result?.character.battleLog.some(row => row.text.includes('Pokonano Metin Twardości'))).toBe(true);
  });

  it('nie przyznaje zabicia ani nagrody, gdy symulacja nie zdąży pokonać przeciwnika', () => {
    let c = player({ level: 75, attack: 1, defense: 1 });
    c.demonTower = startDemonTower(c.demonTower, c.level, 1000)!;
    const result = simulateDemonTowerFight(c, mobs, 2000, () => 0.2, 1);
    expect(result).toBeNull();
    expect(c.kills).toBe(0);
    expect(c.demonTower?.stageIndex).toBe(0);
  });

  it('wymaga 40 poziomu i rozpoczyna nowy run bez resetowania historycznych ukończeń', () => {
    expect(startDemonTower(emptyDemonTowerSave(), 39, 1000)).toBeNull();
    const previous = { ...emptyDemonTowerSave(), completedRuns: 3, status: 'completed' as const, stageIndex: 9 };
    expect(startDemonTower(previous, 40, 2000)).toMatchObject({ status: 'active', stageIndex: 0, stageProgress: 0, startedAt: 2000, completedRuns: 3, upgradeUsed: false });
    expect(startDemonTower({ ...previous, status: 'active' }, 90, 3000)).toBeNull();
  });

  it('prowadzi przez parter i osiem pięter, z losowym kowalem po Elit. Królu Demonów', () => {
    let c = player({ level: 75 });
    c.demonTower = startDemonTower(c.demonTower, c.level, 1000)!;
    expect(currentDemonTowerStage(c.demonTower)?.floor).toBe(0);
    for (let i = 0; i < 5; i++) c = clearCurrentStage(c, 2000 + i, () => 0.7);
    expect(currentDemonTowerStage(c.demonTower)?.id).toBe('elite-demon-king');
    const elite = clearCurrentStage(c, 3000, () => 0.7);
    c = elite;
    expect(c.demonTower?.blacksmith).toBe('armorer');
    expect(c.demonTower?.upgradeUsed).toBe(false);
    expect(currentDemonTowerStage(c.demonTower)?.floor).toBe(6);
    for (let i = 0; i < 3; i++) c = clearCurrentStage(c, 4000 + i, () => 0.1);
    expect(c.demonTower).toMatchObject({ status: 'completed', stageIndex: 9, completedRuns: 1 });
    expect(c.bossVictories).toMatchObject({ '1091': 1, '1092': 1, '1093': 1 });
    expect(c.inventory.some(item => item.name === DEMON_TOWER_REAPER_CHEST_NAME && item.vnum === DEMON_TOWER_REAPER_CHEST_VNUM && item.source === 'server-proto')).toBe(true);
    expect(demonTowerItemQuantity(c, DEMON_TOWER_OPENING_STONE_VNUM)).toBe(0);
    expect(demonTowerItemQuantity(c, DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM)).toBe(0);
    expect(demonTowerItemQuantity(c, DEMON_TOWER_ZIN_SA_GUI_MAP_VNUM)).toBe(0);
    expect(c.achievements?.unlockedIds).toEqual(expect.arrayContaining(['demon-tower-first-clear', 'reaper-slayer']));
  });

  it('losuje dokładnie jednego z trzech kowali po zwycięstwie nad Elit. Królem Demonów', () => {
    const expected = [
      { roll: 0, smith: 'jeweler' },
      { roll: 0.34, smith: 'weaponsmith' },
      { roll: 0.68, smith: 'armorer' }
    ] as const;
    for (const row of expected) {
      let c = player({ level: 75 });
      c.demonTower = startDemonTower(c.demonTower, c.level, 1000)!;
      for (let floor = 0; floor < 5; floor++) c = clearCurrentStage(c, 2000 + floor);
      expect(currentDemonTowerStage(c.demonTower)?.id).toBe('elite-demon-king');
      c = clearCurrentStage(c, 3000, () => row.roll);
      expect(c.demonTower?.blacksmith).toBe(row.smith);
      expect(c.demonTower?.stageIndex).toBe(6);
      expect(c.demonTower?.upgradeUsed).toBe(false);
    }
  });


  it('wydaje pięć źródłowych Kamieni Otwarcia za pięciu łuczników i zużywa je do odblokowania piętra', () => {
    let c = player({ level: 75 });
    c.demonTower = startDemonTower(c.demonTower, c.level, 1000)!;
    for (let i = 0; i < 4; i++) c = clearCurrentStage(c, 2000 + i);
    expect(currentDemonTowerStage(c.demonTower)?.id).toBe('ancient-seals');
    for (let i = 0; i < 4; i++) {
      const result = completeDemonTowerStage(c, mobs, 3000 + i)!;
      c = result.character;
      expect(demonTowerItemQuantity(c, DEMON_TOWER_OPENING_STONE_VNUM)).toBe(i + 1);
      expect(result.stageCompleted).toBe(false);
    }
    const fifth = completeDemonTowerStage(c, mobs, 3010)!;
    expect(fifth?.stageCompleted).toBe(true);
    expect(demonTowerItemQuantity(fifth!.character, DEMON_TOWER_OPENING_STONE_VNUM)).toBe(0);
    expect(currentDemonTowerStage(fifth!.character.demonTower)?.id).toBe('elite-demon-king');
  });


  it('odrzuca uszkodzony licznik ukończonych runów i chroni go przed przepełnieniem', () => {
    const active = {
      ...emptyDemonTowerSave(),
      status: 'active' as const,
      stageIndex: 0,
      stageProgress: 0,
      startedAt: 1000
    };
    for (const completedRuns of [-1, Number.NaN, Number.POSITIVE_INFINITY, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      const corrupted = { ...active, completedRuns };
      expect(currentDemonTowerStage(corrupted)).toBeNull();
      expect(simulateDemonTowerFight(player({ demonTower: corrupted }), mobs, 2000, () => 0.1, 120)).toBeNull();
      expect(startDemonTower(corrupted, 75, 3000)).toBeNull();
    }
    const finalRun = player({
      demonTower: {
        ...active,
        stageIndex: 8,
        stageProgress: 0,
        completedRuns: Number.MAX_SAFE_INTEGER
      },
      inventory: [{
        id: 'tower-key',
        name: 'Klucz Zin-Bong-In',
        quantity: 1,
        source: 'server-proto',
        vnum: DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM
      }],
      attack: 500,
      defense: 5000
    });
    expect(simulateDemonTowerFight(finalRun, mobs, 4000, () => 0.1, 120)).toBeNull();
    expect(finalRun.demonTower?.completedRuns).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('odrzuca uszkodzony licznik postępu piętra zamiast resetować go do zera', () => {
    const base = player({
      demonTower: { status: 'active', stageIndex: 1, stageProgress: 0, startedAt: 1000, upgradeUsed: false, blacksmith: null, completedRuns: 0 }
    });
    for (const invalidProgress of [-1, Number.NaN, Number.POSITIVE_INFINITY, 4, Number.MAX_SAFE_INTEGER]) {
      const corrupted = {
        ...base,
        demonTower: { ...base.demonTower!, stageProgress: invalidProgress }
      };
      expect(currentDemonTowerStage(corrupted.demonTower)).toBeNull();
      expect(simulateDemonTowerFight(corrupted, mobs, 2000, () => 0.1, 120)).toBeNull();
      expect(completeDemonTowerStage(corrupted, mobs, 2000)).toBeNull();
    }
  });

  it('odrzuca nieprawidłowy czas i nadmierny budżet symulacji walki', () => {
    const c = player({
      demonTower: { status: 'active', stageIndex: 0, stageProgress: 0, startedAt: 1000, upgradeUsed: false, blacksmith: null, completedRuns: 0 }
    });
    expect(simulateDemonTowerFight(c, mobs, Number.NaN, () => 0.1, 120)).toBeNull();
    expect(simulateDemonTowerFight(c, mobs, -1, () => 0.1, 120)).toBeNull();
    expect(simulateDemonTowerFight(c, mobs, 2000, () => 0.1, 1801)).toBeNull();
  });

  it('nie akceptuje podrobionych ani uszkodzonych przedmiotów kluczowych Wieży', () => {
    const forgedMap = {
      id: 'fake-map', name: 'Mapa Wieży Zin-Sa-Gui', quantity: 1,
      source: 'game-balance' as const, vnum: DEMON_TOWER_ZIN_SA_GUI_MAP_VNUM
    };
    const forgedKey = {
      id: 'fake-key', name: 'Klucz Zin-Bong-In', quantity: 1,
      source: 'wiki' as const, vnum: DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM
    };
    const malformedSeal = {
      id: 'broken-seal', name: 'Kamień Otwarcia', quantity: Number.NaN,
      source: 'server-proto' as const, vnum: DEMON_TOWER_OPENING_STONE_VNUM
    };
    expect(demonTowerItemQuantity(player({ inventory: [forgedMap] }), DEMON_TOWER_ZIN_SA_GUI_MAP_VNUM)).toBe(0);
    expect(demonTowerItemQuantity(player({ inventory: [forgedKey] }), DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM)).toBe(0);
    expect(demonTowerItemQuantity(player({ inventory: [malformedSeal] }), DEMON_TOWER_OPENING_STONE_VNUM)).toBe(0);
    const blocked = player({
      level: 75,
      demonTower: { status: 'active', stageIndex: 7, stageProgress: 0, startedAt: 1000, upgradeUsed: false, blacksmith: 'armorer', completedRuns: 0 },
      inventory: [forgedMap]
    });
    expect(simulateDemonTowerFight(blocked, mobs, 2000, () => 0.1, 120)).toBeNull();
  });

  it('wymaga Mapy Zin-Sa-Gui, wydaje Klucz Zin-Bong-In i zużywa go przy wejściu do Rozpruwacza', () => {
    let c = player({ level: 75, attack: 500, defense: 5000 });
    const blocked = player({ level: 75, attack: 500, defense: 5000, demonTower: { status: 'active', stageIndex: 7, stageProgress: 0, startedAt: 1000, upgradeUsed: false, blacksmith: 'armorer', completedRuns: 0 } });
    expect(simulateDemonTowerFight(blocked, mobs, 2000, () => 0.1, 120)).toBeNull();
    c.demonTower = { status: 'active', stageIndex: 6, stageProgress: 8, startedAt: 1000, upgradeUsed: false, blacksmith: 'armorer', completedRuns: 0 };
    const mapStage = completeDemonTowerStage(c, mobs, 2500)!;
    c = mapStage.character;
    expect(mapStage.completedStage.id).toBe('death-metins');
    expect(demonTowerItemQuantity(c, DEMON_TOWER_ZIN_SA_GUI_MAP_VNUM)).toBe(1);
    expect(currentDemonTowerStage(c.demonTower)?.id).toBe('zin-bong-in-key');

    const keyStage = simulateDemonTowerFight(c, mobs, 3000, () => 0.1, 120)!;
    c = keyStage.character;
    expect(demonTowerItemQuantity(c, DEMON_TOWER_ZIN_SA_GUI_MAP_VNUM)).toBe(0);
    expect(demonTowerItemQuantity(c, DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM)).toBe(1);
    expect(currentDemonTowerStage(c.demonTower)?.id).toBe('grim-reaper');

    const reaperDropMobs = mobs.map(mob => mob.id === 1093 ? {
      ...mob,
      drops: [{ type: 'limit' as const, killDrop: null, levelLimit: 75, entries: [{
        itemVnum: DEMON_TOWER_REAPER_CHEST_VNUM, itemName: DEMON_TOWER_REAPER_CHEST_NAME,
        quantity: 1, chanceRaw: 100, extraRaw: [], stackable: true
      }] }]
    } : mob);
    const reaper = simulateDemonTowerFight(c, reaperDropMobs, 4000, () => 0.1, 120) as DemonTowerVictory;
    expect(reaper.completedRun).toBe(true);
    expect(demonTowerItemQuantity(reaper.character, DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM)).toBe(0);
    expect(demonTowerItemQuantity(reaper.character, DEMON_TOWER_REAPER_CHEST_VNUM)).toBe(1);
    expect(reaper.character.inventory.filter(item => item.name === DEMON_TOWER_REAPER_CHEST_NAME && item.vnum === DEMON_TOWER_REAPER_CHEST_VNUM && item.source === 'server-proto').reduce((sum, item) => sum + item.quantity, 0)).toBe(1);
  });



  it('nie dubluje gwarantowanej szkatułki z dropu Rozpruwacza nagrodą awaryjną Wieży', () => {
    let c = player({ level: 75 });
    c.demonTower = { ...emptyDemonTowerSave(), status: 'active', stageIndex: 8, stageProgress: 0, startedAt: 1000 };
    const existing = { id: 'existing-chest', name: DEMON_TOWER_REAPER_CHEST_NAME, quantity: 1, source: 'server-proto' as const, vnum: DEMON_TOWER_REAPER_CHEST_VNUM };
    const key = { id: 'tower-key', name: 'Klucz Zin-Bong-In', quantity: 1, source: 'server-proto' as const, vnum: DEMON_TOWER_ZIN_BONG_IN_KEY_VNUM };
    c.inventory = [existing, key];
    const completed = completeDemonTowerStage(c, mobs, 5000, () => 0.1, true, true);
    expect(completed).not.toBeNull();
    expect(demonTowerItemQuantity(completed!.character, DEMON_TOWER_REAPER_CHEST_VNUM)).toBe(1);
  });

  it('otwiera szkatułkę Rozpruwacza, zużywa ją i wydaje tylko przedmiot z lokalnego item_proto', () => {
    const chest = { id: 'reaper-chest', name: DEMON_TOWER_REAPER_CHEST_NAME, quantity: 2, source: 'server-proto' as const, vnum: DEMON_TOWER_REAPER_CHEST_VNUM };
    const protos = DEMON_TOWER_REAPER_CHEST_REWARDS.filter(row => row.vnum !== null && ![21070, 21063, 80019, 21071, 6042, 6052, 21062, 6060, 6043, 6053, 38060, 60004, 6070] .includes(row.vnum)).map(row => ({
      id: row.vnum as number, name: row.name, type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD',
      refine: null, refineSet: null
    }));
    const c = player({ inventory: [chest] });
    const opened = openDemonTowerReaperChest(c, chest.id, protos, 0);
    expect(opened?.reward).toMatchObject({ vnum: 11490, source: 'server-proto', quantity: 1 });
    expect(opened?.character.inventory).toHaveLength(2);
    expect(opened?.character.inventory).toContainEqual(expect.objectContaining({ vnum: DEMON_TOWER_REAPER_CHEST_VNUM, quantity: 1 }));
    expect(opened?.character.inventory).toContainEqual(expect.objectContaining({ vnum: 11490, refineLevel: 0 }));
    expect(openDemonTowerReaperChest(c, chest.id, protos, 1)).toBeNull();
  });


  it('zachowuje poziom ulepszenia nagrody zapisany w jej źródłowej nazwie', () => {
    const chest = { id: 'refined-chest', name: DEMON_TOWER_REAPER_CHEST_NAME, quantity: 1, source: 'server-proto' as const, vnum: DEMON_TOWER_REAPER_CHEST_VNUM };
    const protos = DEMON_TOWER_REAPER_CHEST_REWARDS.filter(row => row.vnum !== null && ![21070, 21063, 80019, 6042, 6052, 21062, 6060, 6043, 6053, 38060, 60004, 6070] .includes(row.vnum)).map(row => ({
      id: row.vnum as number, name: row.name,
      type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD', refine: null, refineSet: null
    }));
    const availableRows = DEMON_TOWER_REAPER_CHEST_REWARDS.filter(row => row.vnum !== null && ![21070, 21063, 80019, 6042, 6052, 21062, 6060, 6043, 6053, 38060, 60004, 6070] .includes(row.vnum));
    const targetIndex = availableRows.findIndex(row => row.vnum === 152);
    const before = availableRows.slice(0, targetIndex).reduce((sum, row) => sum + row.weight, 0);
    const total = availableRows.reduce((sum, row) => sum + row.weight, 0);
    const opened = openDemonTowerReaperChest(player({ inventory: [chest] }), chest.id, protos, (before + 0.001) / total);
    expect(opened?.reward).toMatchObject({ vnum: 152, name: 'Miecz Szponu Ducha+2', refineLevel: 2 });
  });

  it('nie wydaje nagrody, gdy VNUM z tabeli wskazuje inny przedmiot niż potwierdzona nazwa', () => {
    const chest = { id: 'mismatch-chest', name: DEMON_TOWER_REAPER_CHEST_NAME, quantity: 1, source: 'server-proto' as const, vnum: DEMON_TOWER_REAPER_CHEST_VNUM };
    const protos = DEMON_TOWER_REAPER_CHEST_REWARDS.filter(row => row.vnum !== null && ![21070, 21063, 80019, 6042, 6052, 21062, 6060, 6043, 6053, 38060, 60004, 6070] .includes(row.vnum)).map(row => ({
      id: row.vnum as number, name: row.vnum === 11490 ? 'Nieprawidłowy przedmiot' : row.name,
      type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD', refine: null, refineSet: null
    }));
    const opened = openDemonTowerReaperChest(player({ inventory: [chest] }), chest.id, protos, 0);
    expect(opened?.reward.vnum).not.toBe(11490);
  });
  it('odrzuca skrzynkę o zmienionej tożsamości i nie otwiera jej bez dostępnych prototypów', () => {
    const chest = { id: 'reaper-chest', name: DEMON_TOWER_REAPER_CHEST_NAME, quantity: 1, source: 'server-proto' as const, vnum: DEMON_TOWER_REAPER_CHEST_VNUM };
    const c = player({ inventory: [chest] });
    expect(openDemonTowerReaperChest(c, chest.id, [], 0.5)).toBeNull();
    expect(openDemonTowerReaperChest(player({ inventory: [{ ...chest, name: 'Podmieniona skrzynia' }] }), chest.id, [], 0.5)).toBeNull();
  });
  it('nalicza zwycięstwo nad Królem Demonów dopiero po pokonaniu jego strażników', () => {
    let c = player({ level: 75 });
    c.demonTower = startDemonTower(c.demonTower, c.level, 1000)!;
    c = clearCurrentStage(c, 2000);
    c = clearCurrentStage(c, 2001);
    expect(currentDemonTowerStage(c.demonTower)?.id).toBe('demon-king');
    for (let i = 0; i < 5; i++) {
      const result = completeDemonTowerStage(c, mobs, 3000 + i)!;
      c = result.character;
      expect(c.bossVictories?.['1091'] ?? 0).toBe(0);
    }
    const king = completeDemonTowerStage(c, mobs, 3010)!;
    expect(king.stageCompleted).toBe(true);
    expect(king.character.bossVictories?.['1091']).toBe(1);
  });

  it('rozlicza demony i metiny pojedynczo, zachowując progres piętra', () => {
    let c = player({ level: 75 });
    c.demonTower = startDemonTower(c.demonTower, c.level, 1000)!;
    c = clearCurrentStage(c, 2000);
    expect(currentDemonTowerStage(c.demonTower)?.id).toBe('demon-wave');
    const firstDemon = completeDemonTowerStage(c, mobs, 2001)!;
    expect(firstDemon.stageCompleted).toBe(false);
    expect(firstDemon.character.demonTower).toMatchObject({ stageIndex: 1, stageProgress: 1 });
    expect(firstDemon.character.kills).toBe(c.kills + 1);
    const secondDemon = completeDemonTowerStage(firstDemon.character, mobs, 2002)!;
    expect(secondDemon.character.demonTower).toMatchObject({ stageIndex: 1, stageProgress: 2 });
  });

  it('blokuje przejście ponad kowala poniżej poziomu 75, nie kasując postępu', () => {
    let c = player({ level: 40 });
    c.demonTower = startDemonTower(c.demonTower, c.level, 1000)!;
    for (let i = 0; i < 6; i++) c = clearCurrentStage(c, 2000 + i, () => 0.2);
    expect(currentDemonTowerStage(c.demonTower)?.floor).toBe(6);
    expect(completeDemonTowerStage(c, mobs, 3000)).toBeNull();
    c.level = 75;
    expect(completeDemonTowerStage(c, mobs, 3001)).not.toBeNull();
  });

  it('stosuje +10 punktów procentowych szansy i pozwala tylko na jedną próbę na run', () => {
    expect(demonTowerUpgradeChance(0)).toBe(100);
    expect(demonTowerUpgradeChance(1)).toBe(90);
    expect(demonTowerUpgradeChance(8)).toBe(20);
    expect(demonTowerUpgradeChance(9)).toBe(0);
    expect(demonTowerUpgradeYangCost(0)).toBe(1000);
    const c = player({
      demonTower: { status: 'active', stageIndex: 6, stageProgress: 0, startedAt: 1000, upgradeUsed: false, blacksmith: 'weaponsmith', completedRuns: 0 },
      inventory: [{ id: 'weapon', name: 'Miecz+0', quantity: 1, source: 'server-proto', vnum: 100, refineLevel: 0 }]
    });
    const proto = [
      { id: 100, name: 'Miecz+0', type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD', wear: 'WEAR_WEAPON', refine: 101, refineSet: 1 },
      { id: 101, name: 'Miecz+1', type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD', wear: 'WEAR_WEAPON', refine: 102, refineSet: 1 },
      { id: 102, name: 'Miecz+2', type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD', wear: 'WEAR_WEAPON', refine: 0, refineSet: 1 }
    ];
    const result = attemptDemonTowerUpgrade(c, 'weapon', proto, 100);
    expect(result?.success).toBe(true);
    expect(result?.character.inventory).toContainEqual(expect.objectContaining({ vnum: 101, refineLevel: 1 }));
    expect(result?.character.yang).toBe(99000);
    expect(result?.character.demonTower?.upgradeUsed).toBe(true);
    expect(attemptDemonTowerUpgrade(result!.character, result!.character.inventory[0]?.id ?? '', proto, 1)).toBeNull();
  });

  it('zamyka okno kowala po rozpoczęciu następnego piętra', () => {
    const c = player({
      demonTower: { status: 'active', stageIndex: 6, stageProgress: 1, startedAt: 1000, upgradeUsed: false, blacksmith: 'weaponsmith', completedRuns: 0 },
      inventory: [{ id: 'weapon', name: 'Miecz+0', quantity: 1, source: 'server-proto', vnum: 100, refineLevel: 0 }]
    });
    const proto = [
      { id: 100, name: 'Miecz+0', type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD', wear: 'WEAR_WEAPON', refine: 101, refineSet: 1 },
      { id: 101, name: 'Miecz+1', type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD', wear: 'WEAR_WEAPON', refine: 0, refineSet: 1 }
    ];
    expect(attemptDemonTowerUpgrade(c, 'weapon', proto, 1)).toBeNull();
  });

  it('blokuje kowala po opuszczeniu piętra Elit. Króla Demonów', () => {
    const c = player({
      demonTower: { status: 'active', stageIndex: 7, stageProgress: 0, startedAt: 1000, upgradeUsed: false, blacksmith: 'weaponsmith', completedRuns: 0 },
      inventory: [{ id: 'weapon', name: 'Miecz+0', quantity: 1, source: 'server-proto', vnum: 100, refineLevel: 0 }]
    });
    const proto = [
      { id: 100, name: 'Miecz+0', type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD', wear: 'WEAR_WEAPON', refine: 101, refineSet: 1 },
      { id: 101, name: 'Miecz+1', type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD', wear: 'WEAR_WEAPON', refine: 0, refineSet: 1 }
    ];
    expect(attemptDemonTowerUpgrade(c, 'weapon', proto, 1)).toBeNull();
  });

  it('odrzuca przedmioty spoza item_proto oraz wpisy z niezgodną nazwą lub czasowe', () => {
    const c = player({
      demonTower: { status: 'active', stageIndex: 6, stageProgress: 0, startedAt: 1000, upgradeUsed: false, blacksmith: 'weaponsmith', completedRuns: 0 },
      inventory: [{ id: 'weapon', name: 'Miecz+0', quantity: 1, source: 'server-proto', vnum: 100, refineLevel: 0 }]
    });
    const proto = [
      { id: 100, name: 'Miecz+0', type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD', wear: 'WEAR_WEAPON', refine: 101, refineSet: 1 },
      { id: 101, name: 'Miecz+1', type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD', wear: 'WEAR_WEAPON', refine: 0, refineSet: 1 }
    ];
    expect(attemptDemonTowerUpgrade({ ...c, inventory: [{ ...c.inventory[0], source: 'game-balance' }] }, 'weapon', proto, 1)).toBeNull();
    expect(attemptDemonTowerUpgrade({ ...c, inventory: [{ ...c.inventory[0], name: 'Podmieniony miecz' }] }, 'weapon', proto, 1)).toBeNull();
    expect(attemptDemonTowerUpgrade({ ...c, inventory: [{ ...c.inventory[0], expiresAt: 9_999_999 }] }, 'weapon', proto, 1)).toBeNull();
    expect(attemptDemonTowerUpgrade(c, 'weapon', proto, 1)).not.toBeNull();
  });

  it('nie pozwala kowalowi ulepszać niewłaściwego rodzaju przedmiotu', () => {
    const c = player({
      demonTower: { status: 'active', stageIndex: 6, stageProgress: 0, startedAt: 1000, upgradeUsed: false, blacksmith: 'jeweler', completedRuns: 0 },
      inventory: [{ id: 'weapon', name: 'Miecz+0', quantity: 1, source: 'server-proto', vnum: 100 }]
    });
    const proto = [{ id: 100, name: 'Miecz+0', type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD', wear: 'WEAR_WEAPON', refine: 101, refineSet: 1 }, { id: 101, name: 'Miecz+1', type: 'ITEM_WEAPON', subtype: 'WEAPON_SWORD', wear: 'WEAR_WEAPON', refine: 0, refineSet: 1 }];
    expect(attemptDemonTowerUpgrade(c, 'weapon', proto, 1)).toBeNull();
  });
});
