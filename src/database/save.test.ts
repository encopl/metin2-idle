import { describe, expect, it } from 'vitest';
import { activeCharacterId, MAX_CHARACTERS, pickActiveCharacter, setActiveCharacterId, normalizeCharacter, normalizeImportedCharacters } from './save';

const validSave = (overrides: Record<string, unknown> = {}) => ({
  id: 'character-1',
  name: 'Tester',
  classId: 'warrior',
  specializationId: 'body',
  level: 20,
  inventory: [
    { id: 'weapon-plus-seven', name: 'Miecz +7', quantity: 1, source: 'server-proto', vnum: 10, refineLevel: 7 },
    { id: 'scroll', name: 'Zwój', quantity: 4, source: 'server-proto', vnum: 25040 }
  ],
  equipment: {
    weapon: { vnum: 20, name: 'Miecz +8', slot: 'weapon', refineLevel: 8, applies: [], values: [] }
  },
  ...overrides
});

describe('import zapisu – Smocza Alchemia', () => {
  it('zachowuje prawidłowo założony kamień i postęp dziennej wymiany', () => {
    const now = Date.now();
    const character = normalizeCharacter(validSave({
      inventory: [{ id: 'raw-diamond', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto', vnum: 110042 }],
      alchemy: { dailyResetAt: now + 60_000, dailyFragmentsExchanged: 20, activeUntil: now + 86_400_000, equippedStoneIds: { diamond: 'raw-diamond' } }
    }));
    expect(character.alchemy?.dailyFragmentsExchanged).toBe(20);
    expect(character.alchemy?.equippedStoneIds.diamond).toBe('raw-diamond');
  });

  it('zachowuje permanentny kamień z legacy expiresAt i jego założenie po imporcie', () => {
    const character = normalizeCharacter(validSave({
      inventory: [{
        id: 'legacy-diamond', name: 'Surowy Smoczy Diament', quantity: 1,
        source: 'server-proto', vnum: 110042, expiresAt: Date.now() - 60_000
      }],
      alchemy: { equippedStoneIds: { diamond: 'legacy-diamond' } }
    }));
    expect(character.inventory[0]).toMatchObject({ id: 'legacy-diamond', vnum: 110042 });
    expect(character.inventory[0].expiresAt).toBeLessThan(Date.now());
    expect(character.alchemy?.equippedStoneIds.diamond).toBe('legacy-diamond');
  });

  it('odrzuca referencję koła do przedmiotu, który nie jest kamieniem danego rodzaju', () => {
    const now = Date.now();
    const character = normalizeCharacter(validSave({
      inventory: [{ id: 'fragment', name: 'Odłamek', quantity: 10, source: 'server-proto', vnum: 30270 }],
      alchemy: { dailyResetAt: now + 60_000, dailyFragmentsExchanged: 10, activeUntil: now + 86_400_000, equippedStoneIds: { diamond: 'fragment' } }
    }));
    expect(character.alchemy?.equippedStoneIds.diamond).toBeUndefined();
  });
});

describe('import zapisu – integralność progresji i waluty', () => {
  it('normalizuje poziom, EXP, Yang, zabójstwa i czas offline do bezpiecznych liczb całkowitych', () => {
    const character = normalizeCharacter(validSave({
      level: 20.5, exp: 12.75, yang: Number.MAX_SAFE_INTEGER + 1,
      kills: -1.5, totalOfflineSeconds: Number.POSITIVE_INFINITY,
      skillPoints: 3.5, skillLevel: 1.25
    }));
    expect(character.level).toBe(1);
    expect(character.exp).toBe(0);
    expect(character.yang).toBe(0);
    expect(character.kills).toBe(0);
    expect(character.totalOfflineSeconds).toBe(0);
    expect(character.skillPoints).toBe(0);
    expect(character.skillLevel).toBe(0);
  });

  it('odrzuca cele polowania z ułamkowymi lub niebezpiecznymi nagrodami', () => {
    const validTarget = {
      id: 101, name: 'Potwór', level: 10, hp: 100, damageMin: 5, damageMax: 10,
      defense: 2, exp: 30, goldMin: 4, goldMax: 6
    };
    expect(() => normalizeCharacter(validSave({ targetMob: { ...validTarget, exp: 30.5 } }))).toThrow('nieprawidłowy cel polowania');
    expect(() => normalizeCharacter(validSave({ targetMob: { ...validTarget, goldMax: Number.MAX_SAFE_INTEGER + 1 } }))).toThrow('nieprawidłowy cel polowania');
    expect(() => normalizeCharacter(validSave({ targetMob: { ...validTarget, goldMin: 7, goldMax: 6 } }))).toThrow('nieprawidłowy cel polowania');
    expect(() => normalizeCharacter(validSave({ targetMob: { ...validTarget, damageMin: 11, damageMax: 10 } }))).toThrow('nieprawidłowy cel polowania');
    expect(normalizeCharacter(validSave({ targetMob: validTarget })).targetMob?.exp).toBe(30);
  });

  it('Stage 14: wczytuje grupę polowania, a uszkodzoną odrzuca bez blokowania zapisu', () => {
    const target = { id: 101, name: 'Potwór', level: 10, hp: 100, damageMin: 5, damageMax: 10, defense: 2, exp: 30, goldMin: 4, goldMax: 6 };
    const ok = normalizeCharacter(validSave({ targetMob: target, huntGroup: { targets: [target], members: [{ targetId: 101, hp: 40, enemyClock: 1 }, { targetId: 999, hp: 5, enemyClock: 0 }], respawn: 1 } }));
    expect(ok.huntGroup?.targets.map(row => row.id)).toEqual([101]);
    expect(ok.huntGroup?.members).toEqual([{ targetId: 101, hp: 40, enemyClock: 1 }]);
    expect(ok.huntGroup?.respawn).toBe(1);
    expect(normalizeCharacter(validSave({ huntGroup: { targets: [{ ...target, hp: -1 }], members: [], respawn: 0 } })).huntGroup).toBeNull();
    expect(normalizeCharacter(validSave({ huntGroup: 'zły' })).huntGroup).toBeNull();
    expect(normalizeCharacter(validSave({})).huntGroup).toBeNull();
  });
});

describe('import zapisu – poziomy ulepszenia', () => {
  it('odrzuca pusty import i powtórzone postacie zamiast nadpisywać zapis niejednoznacznymi danymi', () => {
    expect(() => normalizeImportedCharacters([])).toThrow('nie zawiera żadnej postaci');
    expect(() => normalizeImportedCharacters([validSave(), validSave()])).toThrow('powtórzoną postać');
    expect(normalizeImportedCharacters([validSave()])).toHaveLength(1);
  });

  it('zachowuje kostium i fryzurę przy imporcie oraz domyślnie obsługuje stare zapisy bez tych slotów', () => {
    const character = normalizeCharacter(validSave({
      equipment: {
        costumeBody: { vnum: 41001, name: 'Kostium Zająca (brąz.)', slot: 'costumeBody', applies: [], values: [5, 0, 0, 40031, 0, 0] },
        costumeHair: { vnum: 45143, name: 'Maska Tengu+', slot: 'costumeHair', applies: [{ type: 'APPLY_CAST_SPEED', value: 20 }, { type: 'APPLY_ATTBONUS_MONSTER', value: 30 }], values: [] }
      }
    }));
    expect(character.equipment?.costumeBody).toMatchObject({
      vnum: 41001, slot: 'costumeBody', applies: []
    });
    expect(character.equipment?.costumeHair).toMatchObject({
      vnum: 45143, slot: 'costumeHair', applies: [{ type: 'APPLY_CAST_SPEED', value: 20 }, { type: 'APPLY_ATTBONUS_MONSTER', value: 30 }]
    });
    const legacy = normalizeCharacter(validSave({ equipment: { weapon: { vnum: 20, name: 'Miecz', slot: 'weapon', applies: [], values: [] } } }));
    expect(legacy.equipment?.weapon?.vnum).toBe(20);
    expect(legacy.equipment?.costumeBody).toBeUndefined();
    expect(legacy.equipment?.costumeHair).toBeUndefined();
  });

  it('zachowuje odblokowaną nakładkę na broń i odrzuca nieznane lub zablokowane identyfikatory', () => {
    const equipped = normalizeCharacter(validSave({ level: 90, weaponSkinId: 'obsidian-king' }));
    expect(equipped.weaponSkinId).toBe('obsidian-king');

    const locked = normalizeCharacter(validSave({ level: 89, weaponSkinId: 'obsidian-king' }));
    expect(locked.weaponSkinId).toBeNull();

    const unknown = normalizeCharacter(validSave({ level: 99, weaponSkinId: 'not-a-real-skin' }));
    expect(unknown.weaponSkinId).toBeNull();

    const legacy = normalizeCharacter(validSave());
    expect(legacy.weaponSkinId).toBeNull();

    const earned = normalizeCharacter(validSave({ level: 1, weaponSkinId: 'obsidian-king', achievements: { unlockedIds: ['five-thousand-blades'], claimedIds: [], claimedItemIds: [] } }));
    expect(earned.weaponSkinId).toBe('obsidian-king');
    const unearned = normalizeCharacter(validSave({ level: 1, weaponSkinId: 'obsidian-king', achievements: { unlockedIds: ['first-blood'], claimedIds: [], claimedItemIds: [] } }));
    expect(unearned.weaponSkinId).toBeNull();
  });

  it('bezpiecznie normalizuje liczniki zwycięstw bossów w zapisie', () => {
    const valid = normalizeCharacter(validSave({ bossVictories: { '2493': 10, '591': 2, 'bad id': 5, '2492': -1, '2491': 1.5 } }));
    expect(valid.bossVictories).toEqual({ '2493': 10, '591': 2 });
    const legacy = normalizeCharacter(validSave());
    expect(legacy.bossVictories).toEqual({});
  });

  it('zachowuje refineLevel przedmiotów w plecaku i wyposażeniu', () => {
    const character = normalizeCharacter(validSave());
    expect(character.inventory).toEqual([
      { id: 'weapon-plus-seven', name: 'Miecz +7', quantity: 1, source: 'server-proto', vnum: 10, refineLevel: 7 },
      { id: 'scroll', name: 'Zwój', quantity: 4, source: 'server-proto', vnum: 25040, refineLevel: 0 }
    ]);
    expect(character.equipment?.weapon).toMatchObject({ vnum: 20, refineLevel: 8, slot: 'weapon' });
  });

  it('zachowuje stare zapisy bez pola refineLevel jako +0', () => {
    const legacy = validSave({
      inventory: [{ id: 'old', name: 'Stary miecz', quantity: 1, source: 'server-proto', vnum: 10 }],
      equipment: { weapon: { vnum: 20, name: 'Stary miecz', slot: 'weapon', applies: [], values: [] } }
    });
    const character = normalizeCharacter(legacy);
    expect(character.inventory[0].refineLevel).toBe(0);
    expect(character.equipment?.weapon?.refineLevel).toBe(0);
  });

  it('odrzuca powtórzone identyfikatory stosów i ilości poza zakresem bezpiecznych liczb', () => {
    const duplicate = validSave({ inventory: [
      { id: 'same-id', name: 'Miecz', quantity: 1, source: 'server-proto', vnum: 10 },
      { id: 'same-id', name: 'Zwój', quantity: 1, source: 'server-proto', vnum: 25040 }
    ] });
    expect(() => normalizeCharacter(duplicate)).toThrow('powtórzony identyfikator');
    expect(() => normalizeCharacter(validSave({ inventory: [{ id: 'huge', name: 'Miecz', quantity: Number.MAX_SAFE_INTEGER + 1, source: 'server-proto', vnum: 10 }] }))).toThrow('nieprawidłowy przedmiot');
  });

  it('odrzuca poziomy ulepszenia poza zakresem +0 do +9', () => {
    expect(() => normalizeCharacter(validSave({
      inventory: [{ id: 'bad', name: 'Miecz', quantity: 1, source: 'server-proto', vnum: 10, refineLevel: 10 }]
    }))).toThrow('nieprawidłowy przedmiot');
    expect(() => normalizeCharacter(validSave({
      equipment: { weapon: { vnum: 20, name: 'Miecz', slot: 'weapon', refineLevel: -1, applies: [], values: [] } }
    }))).toThrow('nieprawidłowy założony przedmiot');
  });
});


describe('import zapisu – pełna alchemia i Biolog', () => {
  it('zachowuje dodatkowe bonusy indywidualnych Smoczych Kamieni', () => {
    const applies = [
      { type: 'MAGIC_ATT_GRADE', value: 15 },
      { type: 'SKILL_DAMAGE_BONUS', value: 15 }
    ];
    const character = normalizeCharacter(validSave({
      inventory: [{
        id: 'legendary-diamond', name: 'Legendarny Smoczy Diament', quantity: 1,
        source: 'server-proto', vnum: 114037, dragonSoulAdditionalApplies: applies
      }],
      alchemy: { equippedStoneIds: { diamond: 'legendary-diamond' } }
    }));
    expect(character.inventory[0].dragonSoulAdditionalApplies).toEqual(applies);
    expect(character.alchemy?.equippedStoneIds.diamond).toBe('legendary-diamond');
  });

  it('zachowuje aktywne badanie Biologa, cooldown, kamień końcowy i ukończone etapy', () => {
    const biologist = {
      taskId: 'biologist-research-7',
      acceptedCount: 39,
      nextAttemptAt: 1_900_000_000_000,
      completedTaskIds: ['biologist-research-1', 'biologist-research-2', 'biologist-research-3', 'biologist-research-4', 'biologist-research-5', 'biologist-research-6'],
      awaitingCompletionItem: true,
      permanentBonus: {
        attack: 50, attackPercent: 10, defense: 60, maxHp: 0, maxMp: 0,
        moveSpeedPercent: 21, attackSpeedPercent: 6, monsterDamageReductionPercent: 10,
        playerDamageReductionPercent: 0, playerDamageBonusPercent: 0, monsterDamageBonusPercent: 0
      }
    };
    const character = normalizeCharacter(validSave({ biologist }));
    expect(character.biologist).toEqual(biologist);
  });

  it('bezpiecznie normalizuje starszy zapis Biologa z brakującymi polami bonusów', () => {
    const character = normalizeCharacter(validSave({
      biologist: { taskId: null, acceptedCount: 9, nextAttemptAt: -1, completedTaskIds: ['biologist-research-1', ''] , permanentBonus: { attack: 12 } }
    }));
    expect(character.biologist).toMatchObject({
      taskId: null, acceptedCount: 0, nextAttemptAt: 0,
      completedTaskIds: ['biologist-research-1'],
      permanentBonus: { attack: 12, attackPercent: 0, playerDamageReductionPercent: 0 }
    });
  });

  it('odrzuca nieprawidłowe dodatkowe bonusy alchemii zamiast po cichu je usuwać', () => {
    expect(() => normalizeCharacter(validSave({
      inventory: [{
        id: 'bad-stone', name: 'Diament', quantity: 1, source: 'server-proto',
        vnum: 110000, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: Number.NaN }]
      }]
    }))).toThrow('nieprawidłowy przedmiot');
  });
});


describe('import zapisu – Wieża Demonów', () => {
  it('normalizuje brakujący stan Wieży dla starszych zapisów', () => {
    const character = normalizeCharacter(validSave());
    expect(character.demonTower).toEqual({ status: 'idle', stageIndex: 0, stageProgress: 0, startedAt: null, upgradeUsed: false, blacksmith: null, completedRuns: 0 });
  });

  it('zachowuje prawidłowy aktywny run i losowego kowala', () => {
    const character = normalizeCharacter(validSave({
      demonTower: { status: 'active', stageIndex: 1, stageProgress: 2, startedAt: 1_900_000_000_000, upgradeUsed: false, blacksmith: 'weaponsmith', completedRuns: 4 }
    }));
    expect(character.demonTower).toMatchObject({ status: 'active', stageIndex: 1, stageProgress: 2, blacksmith: 'weaponsmith', completedRuns: 4 });
  });

  it('zachowuje znacznik ukończenia runu i cooldown przy imporcie, pozostawiając zgodność ze starymi zapisami', () => {
    const completedAt = 1_900_000_000_000;
    const current = normalizeCharacter(validSave({
      demonTower: { status: 'completed', stageIndex: 9, stageProgress: 0, startedAt: completedAt - 60_000, upgradeUsed: false, blacksmith: null, completedRuns: 1, lastCompletedAt: completedAt }
    }));
    expect(current.demonTower?.lastCompletedAt).toBe(completedAt);

    const legacy = normalizeCharacter(validSave({
      demonTower: { status: 'completed', stageIndex: 9, stageProgress: 0, startedAt: completedAt - 60_000, upgradeUsed: false, blacksmith: null, completedRuns: 1 }
    }));
    expect(legacy.demonTower?.lastCompletedAt).toBeUndefined();
  });

  it('odrzuca znacznik ukończenia Wieży z nieprawidłowym czasem', () => {
    expect(() => normalizeCharacter(validSave({
      demonTower: { status: 'completed', stageIndex: 9, stageProgress: 0, startedAt: 1000, upgradeUsed: false, blacksmith: null, completedRuns: 1, lastCompletedAt: Number.POSITIVE_INFINITY }
    }))).toThrow('nieprawidłowy zapis Wieży Demonów');
  });

  it('odrzuca nieprawidłowy lub niespójny stan Wieży Demonów', () => {
    expect(() => normalizeCharacter(validSave({ demonTower: { status: 'active', stageIndex: 9, startedAt: 1000 } }))).toThrow('niespójny postęp Wieży Demonów');
    expect(() => normalizeCharacter(validSave({ demonTower: { status: 'completed', stageIndex: 8, startedAt: 1000 } }))).toThrow('niespójny postęp Wieży Demonów');
    expect(() => normalizeCharacter(validSave({ demonTower: { status: 'active', stageIndex: 2, startedAt: -1 } }))).toThrow('nieprawidłowy zapis Wieży Demonów');
    expect(() => normalizeCharacter(validSave({ demonTower: { status: 'active', stageIndex: 0, stageProgress: 1, startedAt: 1000 } }))).toThrow('niespójny postęp Wieży Demonów');
  });
});

describe('import zapisu – zegary walki i wypraw', () => {
  it('normalizuje niebezpieczne zegary i odrzuca nieprawidłowe cooldowny bossów', () => {
    const character = normalizeCharacter(validSave({
      combatState: {
        enemyHp: Number.MAX_SAFE_INTEGER + 1,
        playerClock: Number.MAX_SAFE_INTEGER + 1,
        enemyClock: Number.POSITIVE_INFINITY,
        respawn: 1.5,
        poisonSeconds: 1e308,
        playerPoisonTicksRemaining: -3,
        skillClocks: { valid: 1.5, unsafe: Number.MAX_SAFE_INTEGER + 1 }
      },
      bossCooldowns: { valid: 1_900_000_000_000, unsafe: Number.MAX_SAFE_INTEGER + 1, negative: -1 },
      skillNextBookAt: Number.MAX_SAFE_INTEGER + 1,
      skillProgress: { 'mw:366': { basicPoints: 1, mastery: 'master', bookSuccesses: 1, stoneSuccesses: 0, nextAttemptAt: Number.MAX_SAFE_INTEGER + 1 } }
    }));
    expect(character.combatState).toMatchObject({ enemyHp: 47, playerClock: 0, enemyClock: 0, respawn: 0, poisonSeconds: 0, playerPoisonTicksRemaining: 0 });
    expect(character.combatState.skillClocks).toEqual({});
    expect(character.bossCooldowns).toEqual({ valid: 1_900_000_000_000 });
    expect(character.skillNextBookAt).toBe(0);
    expect(character.skillProgress?.['mw:366']?.nextAttemptAt).toBe(0);
  });

  it('odrzuca aktywne walki i wyprawy z niecałkowitymi lub niespójnymi czasami', () => {
    expect(() => normalizeCharacter(validSave({
      activeBossFight: { bossId: 'boss-1', bossHp: 1.5, playerClock: 0, bossClock: 0 }
    }))).toThrow('nieprawidłową walkę z bossem');
    expect(() => normalizeCharacter(validSave({
      expedition: { id: 'exp-1', name: 'Wyprawa', startedAt: 1000, endsAt: 61_000, durationSeconds: 59 }
    }))).toThrow('nieprawidłową wyprawę');
    expect(() => normalizeCharacter(validSave({
      expedition: { id: 'exp-1', name: 'Wyprawa', startedAt: 1000, endsAt: 61_000, durationSeconds: 60.5 }
    }))).toThrow('nieprawidłową wyprawę');
  });
});


describe('import zapisu – tabele dropu celu polowania', () => {
  it('filtruje uszkodzone grupy i wpisy dropu przed symulacją walki', () => {
    const targetMob = {
      id: 101, name: 'Potwór', level: 10, hp: 100, damageMin: 5, damageMax: 10,
      defense: 2, exp: 30, goldMin: 4, goldMax: 6, raceBonus: 'APPLY_INVALID', element: 'void',
      drops: [
        { type: 'drop', killDrop: null, entries: [
          { itemVnum: 600, itemName: 'Poprawny', quantity: 1, chanceRaw: 0.55 },
          { itemVnum: 601, itemName: 'Ułamek', quantity: 1.5, chanceRaw: 400 },
          { itemVnum: 0, itemName: 'VNUM zero', quantity: 1, chanceRaw: 400 },
          { itemVnum: 70037, itemName: 'Księga Zapomnienia', quantity: 1, chanceRaw: 400 },
          { itemVnum: 70039, itemName: 'Opaska Zapomnienia', quantity: 1, chanceRaw: 400 }
        ] },
        { type: 'kill', killDrop: 0, entries: [{ itemVnum: 602, itemName: 'Zły trigger', quantity: 1, chanceRaw: 400 }] },
        { type: 'limit', killDrop: null, levelLimit: -1, entries: [{ itemVnum: 603, itemName: 'Zły próg', quantity: 1, chanceRaw: 400 }] },
        { type: 'unknown', killDrop: null, entries: [{ itemVnum: 604, itemName: 'Nieznany typ', quantity: 1, chanceRaw: 400 }] }
      ]
    };
    const character = normalizeCharacter(validSave({ targetMob }));
    expect(character.targetMob?.raceBonus).toBeNull();
    expect(character.targetMob?.element).toBe('neutral');
    expect(character.targetMob?.drops).toEqual([{
      type: 'drop', killDrop: null,
      entries: [{ itemVnum: 600, itemName: 'Poprawny', quantity: 1, chanceRaw: 0.55, extraRaw: [] }]
    }]);
  });

  it('odrzuca cele polowania z nieprawidłowym VNUM-em potwora', () => {
    expect(() => normalizeCharacter(validSave({
      targetMob: {
        id: -1, name: 'Nieprawidłowy', level: 1, hp: 10, damageMin: 1, damageMax: 1,
        defense: 0, exp: 1, goldMin: 0, goldMax: 0
      }
    }))).toThrow('nieprawidłowy cel polowania');
  });
});


it('zachowuje czas spowolnienia w zapisie zwykłej walki i walki z bossem', () => {
  const character = normalizeCharacter(validSave({
    combatState: { enemyHp: 47, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0, slowSeconds: 8 },
    activeBossFight: { bossId: 'boss-1', bossHp: 500, playerClock: 0, bossClock: 0, slowSeconds: 12 }
  }));
  expect(character.combatState.slowSeconds).toBe(8);
  expect(character.activeBossFight?.slowSeconds).toBe(12);
});


it('zachowuje wszystkie aktywne zwierzaki i Błogosławieństwo Łowcy przy imporcie', () => {
  const character = normalizeCharacter(validSave({
    timedExpeditionBuffs: [
      { id: 'boczus', name: 'Boczuś (7 dni)', expiresAt: Date.now() + 50_000, maxHp: 1500, monsterDamagePercent: 10 },
      { id: 'fenek', name: 'Fenek (7 dni)', expiresAt: Date.now() + 60_000, maxHp: 800, monsterDamagePercent: 15 },
      { id: 'hunters-appearance', name: 'Błogosławieństwo Łowcy (7 dni)', expiresAt: Date.now() + 70_000, maxHp: 2000, monsterDamagePercent: 10 },
      { id: 'unknown-pet', name: 'Nieznany', expiresAt: Date.now() + 80_000, maxHp: 999_999, monsterDamagePercent: 99 },
      { id: 'mini-azrael', name: 'Wygasły', expiresAt: Date.now() - 1, maxHp: 500, monsterDamagePercent: 20 },
      { id: 'fenek', name: 'Fenek (nieprawidłowy)', expiresAt: Date.now() + 90_000, maxHp: 999, monsterDamagePercent: 15 }
    ]
  }));
  expect(character.timedExpeditionBuffs?.map(buff => buff.id)).toEqual(['boczus', 'fenek', 'hunters-appearance']);
  expect(character.timedExpeditionBuffs?.find(buff => buff.id === 'fenek')).toMatchObject({ maxHp: 800, monsterDamagePercent: 15 });
});


it('normalizuje ujemne liczniki punktów per-umiejętność do zera', () => {
  const character = normalizeCharacter(validSave({
    skillProgress: {
      'mw:366': { basicPoints: -5, mastery: 'basic', bookSuccesses: -10, stoneSuccesses: -2, nextAttemptAt: 0 }
    }
  }));
  expect(character.skillProgress?.['mw:366']).toMatchObject({
    basicPoints: 0, bookSuccesses: 0, stoneSuccesses: 0
  });
});


it('wyznacza mistrzostwo umiejętności z rzeczywistych liczników, a nie deklarowanego pola', () => {
  const character = normalizeCharacter(validSave({
    skillLevel: 0,
    skillMastery: 'perfect',
    skillBookSuccesses: 0,
    skillStoneSuccesses: 0,
    skillProgress: {
      'mw:366': { basicPoints: 0, mastery: 'perfect', bookSuccesses: 0, stoneSuccesses: 0, nextAttemptAt: 0 },
      'mw:10': { basicPoints: 17, mastery: 'basic', bookSuccesses: 55, stoneSuccesses: 0, nextAttemptAt: 0 },
      'mw:14': { basicPoints: 17, mastery: 'master', bookSuccesses: 55, stoneSuccesses: 10, nextAttemptAt: 0 }
    }
  }));
  expect(character.skillMastery).toBe('basic');
  expect(character.skillProgress?.['mw:366']?.mastery).toBe('basic');
  expect(character.skillProgress?.['mw:10']?.mastery).toBe('grand-master');
  expect(character.skillProgress?.['mw:14']?.mastery).toBe('perfect');
});


describe('import zapisu – dziennik walki', () => {
  it('zachowuje wszystkie typy zdarzeń generowane przez walkę', () => {
    const kinds = ['hit', 'damage', 'heal', 'critical', 'loot', 'reward', 'level', 'death', 'info'] as const;
    const battleLog = kinds.map((kind, index) => ({
      at: new Date(1_900_000_000_000 + index * 1000).toISOString(),
      text: `Zdarzenie ${kind}`,
      kind
    }));
    expect(normalizeCharacter(validSave({ battleLog })).battleLog).toEqual(battleLog);
  });

  it('odrzuca nieznane typy zdarzeń w importowanym dzienniku', () => {
    expect(() => normalizeCharacter(validSave({
      battleLog: [{ at: new Date().toISOString(), text: 'Nieznane', kind: 'unknown' }]
    }))).toThrow('nieprawidłowy wpis dziennika walki');
  });
});


describe('import zapisu – zegary umiejętności bossa', () => {
  it('odrzuca ułamkowe i niebezpieczne zegary cooldownów aktywnej walki', () => {
    const character = normalizeCharacter(validSave({
      activeBossFight: {
        bossId: 'boss-1', bossHp: 500, playerClock: 0.5, bossClock: 1.25,
        skillClocks: {
          valid: 12,
          fractional: 1.5,
          unsafe: Number.MAX_SAFE_INTEGER + 1,
          negative: -1
        }
      }
    }));
    expect(character.activeBossFight?.skillClocks).toEqual({ valid: 12 });
    expect(character.activeBossFight?.playerClock).toBe(0.5);
    expect(character.activeBossFight?.bossClock).toBe(1.25);
  });
});


describe('import zapisu – ograniczenia dziennika walki', () => {
  it('zachowuje tylko 30 najnowszych wpisów i ogranicza długość tekstu', () => {
    const battleLog = Array.from({ length: 35 }, (_, index) => ({
      at: new Date(1_900_000_000_000 + index * 1000).toISOString(),
      text: index === 34 ? 'x'.repeat(700) : `Wpis ${index}`,
      kind: 'info'
    }));
    const normalized = normalizeCharacter(validSave({ battleLog })).battleLog;
    expect(normalized).toHaveLength(30);
    expect(normalized[0].text).toBe('Wpis 5');
    expect(normalized[29].text).toHaveLength(500);
  });
});


describe('import zapisu – regeneracja potworów', () => {
  it('akceptuje tylko całkowite i ograniczone parametry regeneracji celu', () => {
    const baseTarget = {
      id: 101, name: 'Potwór', level: 10, hp: 100, damageMin: 5, damageMax: 10,
      defense: 2, exp: 30, goldMin: 4, goldMax: 6
    };
    const valid = normalizeCharacter(validSave({
      targetMob: { ...baseTarget, regenCycle: 30, regenPercent: 15 }
    }));
    expect(valid.targetMob).toMatchObject({ regenCycle: 30, regenPercent: 15 });

    const invalid = normalizeCharacter(validSave({
      targetMob: { ...baseTarget, regenCycle: 1.5, regenPercent: 101 }
    }));
    expect(invalid.targetMob).toMatchObject({ regenCycle: null, regenPercent: null });
  });
});


it('odrzuca nieprawidłowe i nadmiernie długie znaczniki czasu dziennika', () => {
  expect(() => normalizeCharacter(validSave({
    battleLog: [{ at: 'not-a-date', text: 'Wpis', kind: 'info' }]
  }))).toThrow('nieprawidłowy wpis dziennika walki');
  expect(() => normalizeCharacter(validSave({
    battleLog: [{ at: '2'.repeat(100), text: 'Wpis', kind: 'info' }]
  }))).toThrow('nieprawidłowy wpis dziennika walki');
});


describe('import zapisu – progresja zadań i osiągnięć', () => {
  it('zachowuje sagę, wybory fabularne, zadania poboczne, kampanię, kontrakt i osiągnięcia', () => {
    const character = normalizeCharacter(validSave({
      storyQuests: {
        activeQuestId: 'chronicles-12', progress: 4,
        completedIds: ['chronicles-01', 'chronicles-02'],
        pendingDecisionId: 'three-oaths',
        decisions: { 'three-oaths': 'reveal' }
      },
      sideQuests: {
        activeQuestId: 'side-12', progress: 6,
        completedIds: ['side-01', 'side-02', 'side-secret-reveal']
      },
      campaign: {
        completedChapterIds: ['prologue', 'wildlands'],
        activeChapterId: 'frontier', progress: 27
      },
      huntQuests: {
        active: {
          id: 'hunt-103-tier-2', mobId: 103, mobName: 'Alfa Wilk',
          mobLevel: 24, requiredKills: 10, progress: 7,
          rewardExp: 1200, rewardYang: 800
        },
        completedIds: ['hunt-101-tier-1']
      },
      achievements: {
        unlockedIds: ['first-blood', 'weapon-30'],
        claimedIds: ['first-blood'],
        claimedItemIds: ['first-blood']
      }
    }));

    expect(character.storyQuests).toEqual({
      activeQuestId: 'chronicles-12', progress: 4,
      completedIds: ['chronicles-01', 'chronicles-02'],
      pendingDecisionId: 'three-oaths',
      decisions: { 'three-oaths': 'reveal' }
    });
    expect(character.sideQuests).toEqual({
      activeQuestId: 'side-12', progress: 6,
      completedIds: ['side-01', 'side-02', 'side-secret-reveal']
    });
    expect(character.campaign).toEqual({
      completedChapterIds: ['prologue', 'wildlands'],
      activeChapterId: 'frontier', progress: 27
    });
    expect(character.huntQuests).toEqual({
      active: {
        id: 'hunt-103-tier-2', mobId: 103, mobName: 'Alfa Wilk',
        mobLevel: 24, requiredKills: 10, progress: 7,
        rewardExp: 1200, rewardYang: 800
      },
      completedIds: ['hunt-101-tier-1']
    });
    expect(character.achievements).toEqual({
      unlockedIds: ['first-blood', 'weapon-30'],
      claimedIds: ['first-blood'],
      claimedItemIds: ['first-blood']
    });
  });

  it('inicjalizuje brakujące pola progresji w starszych zapisach bez błędu', () => {
    const character = normalizeCharacter(validSave());
    expect(character.storyQuests).toEqual({
      activeQuestId: null, progress: 0, completedIds: [],
      pendingDecisionId: null, decisions: {}
    });
    expect(character.sideQuests).toEqual({ activeQuestId: null, progress: 0, completedIds: [] });
    expect(character.campaign).toEqual({ completedChapterIds: [], activeChapterId: null, progress: 0 });
    expect(character.huntQuests).toEqual({ active: null, completedIds: [] });
    expect(character.achievements).toEqual({ unlockedIds: [], claimedIds: [], claimedItemIds: [] });
  });

  it('bezpiecznie usuwa błędne identyfikatory i ogranicza nieprawidłowy postęp', () => {
    const character = normalizeCharacter(validSave({
      storyQuests: {
        activeQuestId: 42, progress: -10,
        completedIds: ['chronicles-01', '', 'chronicles-01', 7],
        pendingDecisionId: false, decisions: { 'three-oaths': 'reveal', invalid: 7 }
      },
      campaign: { completedChapterIds: ['prologue', 'prologue', null], activeChapterId: 5, progress: 1.5 },
      achievements: { unlockedIds: ['first-blood', '', 'first-blood', 3], claimedIds: null, claimedItemIds: ['first-blood'] },
      huntQuests: {
        active: { id: 'bad', mobId: 0, mobName: '', mobLevel: 0, requiredKills: 0, progress: 0, rewardExp: -1, rewardYang: 0 },
        completedIds: ['hunt-1', 'hunt-1']
      }
    }));
    expect(character.storyQuests).toMatchObject({
      activeQuestId: null, progress: 0, completedIds: ['chronicles-01'],
      pendingDecisionId: null, decisions: { 'three-oaths': 'reveal' }
    });
    expect(character.campaign).toEqual({
      completedChapterIds: ['prologue'], activeChapterId: null, progress: 0
    });
    expect(character.achievements).toEqual({
      unlockedIds: ['first-blood'], claimedIds: [], claimedItemIds: ['first-blood']
    });
    expect(character.huntQuests).toEqual({ active: null, completedIds: ['hunt-1'] });
  });
});

describe('Stage 17: do 4 postaci', () => {
  const store = () => { const data = new Map<string, string>(); return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } }; };
  const rows = [
    { id: 'a', updatedAt: '2026-12-20T10:00:00.000Z' },
    { id: 'b', updatedAt: '2026-12-20T12:00:00.000Z' },
    { id: 'c', updatedAt: '2026-12-20T11:00:00.000Z' }
  ];
  it('limit postaci to 4', () => { expect(MAX_CHARACTERS).toBe(4); });
  it('po usunięciu aktywnej postaci wybierana jest ostatnio zapisana z pozostałych', () => {
    expect(pickActiveCharacter(rows.filter(row => row.id !== 'b'), 'b')?.id).toBe('c');
  });
  it('aktywna postać: zapamiętana na urządzeniu, inaczej ostatnio zapisana', () => {
    expect(pickActiveCharacter(rows, 'c')?.id).toBe('c');
    expect(pickActiveCharacter(rows, null)?.id).toBe('b');
    expect(pickActiveCharacter(rows, 'usunięta')?.id).toBe('b');
    expect(pickActiveCharacter([], 'a')).toBeNull();
  });
  it('stary zapis z jedną postacią działa bez ustawienia', () => {
    expect(pickActiveCharacter([{ id: 'jedyna' }], null)?.id).toBe('jedyna');
  });
  it('identyfikator aktywnej postaci zapisuje się na urządzeniu', () => {
    const s = store();
    expect(activeCharacterId(s)).toBeNull();
    setActiveCharacterId('b', s);
    expect(activeCharacterId(s)).toBe('b');
  });
});
