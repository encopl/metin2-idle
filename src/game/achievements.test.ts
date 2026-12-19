import { describe, expect, it } from 'vitest';
import type { CharacterSave } from '../database/db';
import { ACHIEVEMENTS, achievementWeaponChoices, claimAchievementReward, claimAllAchievementRewards, emptyAchievementSave, evaluateAchievements, achievementProgress } from './achievements';

function player(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id:'achievement-test',name:'Tester',classId:'warrior',specializationId:'body',
    level:1,exp:0,skillPoints:0,skillLevel:0,skillMastery:'basic',skillBookSuccesses:0,skillStoneSuccesses:0,skillNextBookAt:0,
    createdAt:'2026-01-01',updatedAt:'2026-01-01',hp:100,maxHp:100,mp:100,maxMp:100,
    status:{str:1,dex:1,int:1,vit:1},statusPoints:0,attack:10,defense:0,magicAttack:0,magicDefense:0,
    yang:0,kills:0,lastSimulatedAt:0,totalOfflineSeconds:0,battleLog:[],inventory:[],equipment:{},expedition:null,
    autoCombat:true,combatState:{enemyHp:1,playerClock:0,enemyClock:0,skillClock:0,respawn:0},
    ...overrides
  } as CharacterSave;
}

describe('osiągnięcia', () => {
  it('ma unikalny katalog z czytelnymi celami i nagrodami', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(15);
    expect(new Set(ACHIEVEMENTS.map(row => row.id)).size).toBe(ACHIEVEMENTS.length);
    // D-10-2: osiągnięcia możliwe dopiero na poziomie 120 (Saga III, poziom 120) nie dają EXP — limit D-C1.
    const capOnly = (row: (typeof ACHIEVEMENTS)[number]) => (row.rule.kind === 'level' && row.rule.value >= 120) || (row.rule.kind === 'story' && row.rule.value >= 53);
    expect(ACHIEVEMENTS.every(row => row.description.length > 10 && (row.rewardExp > 0 || capOnly(row)) && row.rewardYang > 0)).toBe(true);
    expect(ACHIEVEMENTS.filter(capOnly).every(row => row.rewardExp === 0)).toBe(true);
  });

  it('odblokowuje osiągnięcie pierwszego zwycięstwa i przyznaje je tylko raz', () => {
    const first = evaluateAchievements(player({ kills:1 }));
    expect(first.unlocked.map(row => row.id)).toContain('first-blood');
    expect(first.save.unlockedIds).toContain('first-blood');
    const second = evaluateAchievements(player({ kills:1, achievements:first.save }));
    expect(second.unlocked).toEqual([]);
  });

  it('odblokowuje dodatkowe kamienie milowe walki na 500 i 5000 pokonanych przeciwników', () => {
    const middle = evaluateAchievements(player({ kills: 500 }));
    expect(middle.unlocked.map(row => row.id)).toContain('five-hundred-blades');
    expect(middle.unlocked.map(row => row.id)).not.toContain('five-thousand-blades');
    const late = evaluateAchievements(player({ kills: 5000 }));
    expect(late.unlocked.map(row => row.id)).toEqual(expect.arrayContaining(['five-hundred-blades', 'thousand-blades', 'five-thousand-blades']));
    expect(ACHIEVEMENTS.find(row => row.id === 'five-hundred-blades')?.rewardItems).toEqual([
      { vnum: 25040, name: 'Zwój Błogosławieństwa', quantity: 4 },
      { vnum: 39008, name: 'Zwój Egzorcyzmu', quantity: 2 }
    ]);
    expect(ACHIEVEMENTS.find(row => row.id === 'five-thousand-blades')?.rewardItems).toEqual([
      { vnum: 39015, name: 'Kamień Kowala', quantity: 2 },
      { vnum: 25041, name: 'Magiczny Kamień', quantity: 2 },
      { vnum: 70009, name: 'Szkatułka', quantity: 5 }
    ]);
  });

  it('rozszerza kamienie milowe poziomów 10, 40 i 60 bez przedwczesnego odblokowania', () => {
    const early = evaluateAchievements(player({ level: 10 }));
    expect(early.unlocked.map(row => row.id)).toContain('first-steps');
    expect(ACHIEVEMENTS.find(row => row.id === 'first-steps')?.rewardItems).toEqual([
      { vnum: 25040, name: 'Zwój Błogosławieństwa', quantity: 1 }
    ]);
    expect(early.unlocked.map(row => row.id)).not.toContain('seasoned-adventurer');
    const mid = evaluateAchievements(player({ level: 40 }));
    expect(mid.unlocked.map(row => row.id)).toEqual(expect.arrayContaining(['veteran','weapon-30','seasoned-adventurer']));
    expect(mid.unlocked.map(row => row.id)).not.toContain('elite-fighter');
    const late = evaluateAchievements(player({ level: 60 }));
    expect(late.unlocked.map(row => row.id)).toContain('elite-fighter');
    expect(ACHIEVEMENTS.find(row => row.id === 'elite-fighter')?.rewardItems).toEqual([
      { vnum: 39015, name: 'Kamień Kowala', quantity: 1 },
      { vnum: 25040, name: 'Zwój Błogosławieństwa', quantity: 3 },
      { vnum: 70009, name: 'Szkatułka', quantity: 2 }
    ]);
  });

  it('wylicza osiągnięcia z postępu fabularnego, poziomu i kontraktów', () => {
    const result = evaluateAchievements(player({
      level:50,kills:1000,
      storyQuests:{activeQuestId:null,progress:0,completedIds:Array.from({length:30},(_,i)=>'story-'+i)},
      sideQuests:{activeQuestId:null,progress:0,completedIds:Array.from({length:13},(_,i)=>'side-'+i)},
      campaign:{activeChapterId:null,progress:0,completedChapterIds:['a','b','c','d','e']},
      huntQuests:{active:null,completedIds:Array.from({length:10},(_,i)=>'hunt-'+i)}
    }));
    const ids = result.unlocked.map(row => row.id);
    expect(ids).toEqual(expect.arrayContaining(['champion','thousand-blades','three-seals','world-walker','full-chronicle','contractor']));
  });

  it('pozwala odebrać nagrodę raz i odrzuca ponowne lub nieodblokowane roszczenie', () => {
    const unlocked = { unlockedIds: ['first-blood'], claimedIds: [], claimedItemIds: [] };
    const claim = claimAchievementReward(unlocked, 'first-blood', 'warrior');
    expect(claim?.achievement.rewardExp).toBe(20);
    expect(claim?.rewardItems).toEqual([{vnum:70009,name:'Szkatułka',quantity:1}]);
    expect(claim?.save.claimedIds).toEqual(['first-blood']);
    expect(claimAchievementReward(claim?.save, 'first-blood', 'warrior')).toBeNull();
    expect(claimAchievementReward(unlocked, 'champion', 'warrior')).toBeNull();
  });

  it('odbiera wszystkie dostępne nagrody zbiorczo i nie pozwala odebrać ich ponownie', () => {
    const save = { unlockedIds: ['first-blood','hundred-blades'], claimedIds: ['first-blood'], claimedItemIds: ['first-blood'] };
    const result = claimAllAchievementRewards(save);
    expect(result?.achievements.map(row => row.id)).toEqual(['hundred-blades']);
    expect(result?.save.claimedIds).toEqual(['first-blood','hundred-blades']);
    expect(result?.rewardItems).toEqual([{vnum:25040,name:'Zwój Błogosławieństwa',quantity:2}]);
    expect(claimAllAchievementRewards(result?.save)).toBeNull();
  });

  it('pozwala starym zapisom odebrać nowe przedmioty bez ponownego wypłacania EXP i Yang', () => {
    const legacy = { unlockedIds: ['hundred-blades'], claimedIds: ['hundred-blades'], claimedItemIds: [] };
    const claim = claimAchievementReward(legacy,'hundred-blades','warrior');
    expect(claim?.grantBaseReward).toBe(false);
    expect(claim?.rewardItems).toEqual([{vnum:25040,name:'Zwój Błogosławieństwa',quantity:2}]);
    expect(claim?.save.claimedIds).toEqual(['hundred-blades']);
    expect(claim?.save.claimedItemIds).toEqual(['hundred-blades']);
  });

  it('zbiorczo przyznaje nowe przedmioty za stare osiągnięcia bez ponownego EXP/Yang', () => {
    const legacy = { unlockedIds: ['hundred-blades'], claimedIds: ['hundred-blades'], claimedItemIds: [] };
    const result = claimAllAchievementRewards(legacy);
    expect(result?.baseRewardAchievements).toEqual([]);
    expect(result?.rewardItems).toEqual([{vnum:25040,name:'Zwój Błogosławieństwa',quantity:2}]);
    expect(result?.save.claimedIds).toEqual(['hundred-blades']);
    expect(result?.save.claimedItemIds).toEqual(['hundred-blades']);
  });

  it('daje broń do wyboru zgodną z klasą na 30 i 75 poziomie', () => {
    const unlocked = { unlockedIds: ['weapon-30','weapon-75'], claimedIds: [], claimedItemIds: [] };
    const ninja30 = achievementWeaponChoices('weapon-30','ninja');
    expect(ninja30.map(row=>row.vnum)).toEqual([1170,2150]);
    const bow = claimAchievementReward(unlocked,'weapon-30','ninja','bow');
    expect(bow?.rewardItems.some(item=>item.vnum===2150)).toBe(true);
    expect(claimAchievementReward(bow?.save,'weapon-30','ninja','dagger')).toBeNull();
    const warrior75 = achievementWeaponChoices('weapon-75','warrior');
    expect(warrior75.map(row=>row.vnum)).toEqual([180,3160]);
    const twoHanded = claimAchievementReward(unlocked,'weapon-75','warrior','twohand');
    expect(twoHanded?.rewardItems).toContainEqual({vnum:3160,name:'Miecz Żalu+0',quantity:1});
    expect(claimAchievementReward(unlocked,'weapon-75','shaman','twohand')).toBeNull();
  });

  it('nie pozwala odebrać broni klasowej bez wskazania konkretnego wyboru', () => {
    const unlocked = { unlockedIds: ['weapon-30'], claimedIds: [], claimedItemIds: [] };
    expect(claimAchievementReward(unlocked,'weapon-30','warrior')).toBeNull();
    expect(claimAchievementReward(unlocked,'weapon-30','ninja','not-a-weapon')).toBeNull();
  });

  it('nie myli 13 zwykłych zadań pobocznych z sekretnym epilogiem', () => {
    const ordinary = evaluateAchievements(player({ sideQuests: { activeQuestId: null, progress: 0, completedIds: Array.from({ length: 13 }, (_, i) => `side-${i + 1}`) } }));
    expect(ordinary.unlocked.map(row => row.id)).toContain('world-walker');
    expect(ordinary.unlocked.map(row => row.id)).not.toContain('secret-keeper');
  });

  it('odblokowuje sekretne osiągnięcie po ukończeniu dowolnego epilogu wybranej ścieżki', () => {
    for (const questId of ['side-secret-reveal', 'side-secret-protect', 'side-secret-unite']) {
      const result = evaluateAchievements(player({ sideQuests: { activeQuestId: null, progress: 0, completedIds: [questId] } }));
      expect(result.unlocked.map(row => row.id)).toContain('secret-keeper');
    }
  });

  it('odblokowuje trofea Berana wyłącznie na podstawie zwycięstw nad konkretnym bossem', () => {
    const first = evaluateAchievements(player({ bossVictories: { '2493': 1 } }));
    expect(first.unlocked.map(row => row.id)).toContain('beran-slayer');
    expect(first.unlocked.map(row => row.id)).not.toContain('beran-legend');
    const tenth = evaluateAchievements(player({ bossVictories: { '2493': 10 } }));
    expect(tenth.unlocked.map(row => row.id)).toEqual(expect.arrayContaining(['beran-slayer', 'beran-legend']));
    const twentyFifth = evaluateAchievements(player({ bossVictories: { '2493': 25 } }));
    expect(twentyFifth.unlocked.map(row => row.id)).toContain('beran-conqueror');
    const otherBoss = evaluateAchievements(player({ bossVictories: { '2492': 10 } }));
    expect(otherBoss.unlocked.map(row => row.id)).not.toContain('beran-slayer');
  });

  it('odblokowuje indywidualne kamienie milowe dla siedmiu kolejnych bossów', () => {
    const milestones = [
      { bossId: '693', first: 'orc-king-hunter', tenth: 'orc-king-legend' },
      { bossId: '1095', first: 'blue-death-hunter', tenth: 'blue-death-legend' },
      { bossId: '1192', first: 'ice-witch-hunter', tenth: 'ice-witch-legend' },
      { bossId: '2092', first: 'spider-baroness-hunter', tenth: 'spider-baroness-legend' },
      { bossId: '2094', first: 'spider-king-hunter', tenth: 'spider-king-legend' },
      { bossId: '2291', first: 'red-dragon-hunter', tenth: 'red-dragon-legend' },
      { bossId: '2306', first: 'tree-spirit-hunter', tenth: 'tree-spirit-legend' }
    ];
    for (const milestone of milestones) {
      const first = evaluateAchievements(player({ bossVictories: { [milestone.bossId]: 1 } }));
      expect(first.unlocked.map(row => row.id)).toContain(milestone.first);
      expect(first.unlocked.map(row => row.id)).not.toContain(milestone.tenth);
      expect(first.unlocked.every(row => row.rewardExp > 0 && row.rewardYang > 0)).toBe(true);
      const tenth = evaluateAchievements(player({ bossVictories: { [milestone.bossId]: 10 } }));
      expect(tenth.unlocked.map(row => row.id)).toEqual(expect.arrayContaining([milestone.first, milestone.tenth]));
      expect(tenth.unlocked.every(row => row.rewardExp > 0 && row.rewardYang > 0)).toBe(true);
    }
    const unrelated = evaluateAchievements(player({ bossVictories: { '693': 10 } }));
    expect(unrelated.unlocked.map(row => row.id)).not.toContain('blue-death-hunter');
    expect(unrelated.unlocked.map(row => row.id)).not.toContain('red-dragon-hunter');
  });

  it('odblokowuje osobne trofea Króla Demonów i Elitarnego Króla Demonów', () => {
    const king = evaluateAchievements(player({ bossVictories: { '1091': 1 } }));
    expect(king.unlocked.map(row => row.id)).toContain('demon-king-hunter');
    expect(king.unlocked.map(row => row.id)).not.toContain('demon-king-legend');
    const kingTen = evaluateAchievements(player({ bossVictories: { '1091': 10 } }));
    expect(kingTen.unlocked.map(row => row.id)).toEqual(expect.arrayContaining(['demon-king-hunter', 'demon-king-legend']));

    const elite = evaluateAchievements(player({ bossVictories: { '1092': 1 } }));
    expect(elite.unlocked.map(row => row.id)).toContain('elite-demon-king-hunter');
    expect(elite.unlocked.map(row => row.id)).not.toContain('elite-demon-king-legend');
    const eliteTen = evaluateAchievements(player({ bossVictories: { '1092': 10 } }));
    expect(eliteTen.unlocked.map(row => row.id)).toEqual(expect.arrayContaining(['elite-demon-king-hunter', 'elite-demon-king-legend']));
    const unrelated = evaluateAchievements(player({ bossVictories: { '1091': 10 } }));
    expect(unrelated.unlocked.map(row => row.id)).not.toContain('elite-demon-king-hunter');
  });

  it('odblokowuje trofea Wieży Demonów i Umarłego Rozpruwacza według osobnego progresu', () => {
    const firstRun = evaluateAchievements(player({
      demonTower: { status: 'completed', stageIndex: 9, stageProgress: 0, startedAt: 1000, upgradeUsed: true, blacksmith: 'jeweler', completedRuns: 1 },
      bossVictories: { '1093': 1 }
    }));
    expect(firstRun.unlocked.map(row => row.id)).toEqual(expect.arrayContaining(['demon-tower-first-clear', 'reaper-slayer']));
    expect(firstRun.unlocked.map(row => row.id)).not.toContain('demon-tower-veteran');
    expect(firstRun.unlocked.map(row => row.id)).not.toContain('reaper-legend');
    const milestones = evaluateAchievements(player({
      demonTower: { status: 'completed', stageIndex: 8, stageProgress: 0, startedAt: 1000, upgradeUsed: true, blacksmith: 'armorer', completedRuns: 25 },
      bossVictories: { '1093': 25 }
    }));
    expect(milestones.unlocked.map(row => row.id)).toEqual(expect.arrayContaining([
      'demon-tower-first-clear', 'demon-tower-veteran', 'demon-tower-master',
      'reaper-slayer', 'reaper-legend', 'reaper-conqueror'
    ]));
    expect(evaluateAchievements(player({ bossVictories: { '1092': 25 } })).unlocked.map(row => row.id)).not.toContain('reaper-slayer');
  });

  it('pokazuje prawidłowy postęp kamieni milowych Wieży Demonów w panelu osiągnięć', () => {
    const tower = ACHIEVEMENTS.find(row => row.id === 'demon-tower-veteran')!;
    const reaper = ACHIEVEMENTS.find(row => row.id === 'reaper-legend')!;
    const character = player({
      demonTower: { status: 'completed', stageIndex: 9, stageProgress: 0, startedAt: 1000, upgradeUsed: true, blacksmith: 'jeweler', completedRuns: 7 },
      bossVictories: { '1093': 4 },
      huntQuests: { active: null, completedIds: ['contract-1', 'contract-2'] }
    });
    expect(achievementProgress(tower, character)).toBe(7);
    expect(achievementProgress(reaper, character)).toBe(4);
  });

  it('inicjalizuje pusty zapis osiągnięć bez naruszania innych danych', () => {
    expect(emptyAchievementSave()).toEqual({ unlockedIds: [], claimedIds: [], claimedItemIds: [] });
  });
});
