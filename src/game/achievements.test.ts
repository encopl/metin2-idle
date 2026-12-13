import { describe, expect, it } from 'vitest';
import type { CharacterSave } from '../database/db';
import { ACHIEVEMENTS, claimAchievementReward, claimAllAchievementRewards, emptyAchievementSave, evaluateAchievements } from './achievements';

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
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(13);
    expect(new Set(ACHIEVEMENTS.map(row => row.id)).size).toBe(ACHIEVEMENTS.length);
    expect(ACHIEVEMENTS.every(row => row.description.length > 10 && row.rewardExp > 0 && row.rewardYang > 0)).toBe(true);
  });

  it('odblokowuje osiągnięcie pierwszego zwycięstwa i przyznaje je tylko raz', () => {
    const first = evaluateAchievements(player({ kills:1 }));
    expect(first.unlocked.map(row => row.id)).toContain('first-blood');
    expect(first.save.unlockedIds).toContain('first-blood');
    const second = evaluateAchievements(player({ kills:1, achievements:first.save }));
    expect(second.unlocked).toEqual([]);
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
    expect(ids).toEqual(expect.arrayContaining(['champion','thousand-blades','three-seals','world-walker','full-chronicle','contractor','secret-keeper']));
  });

  it('pozwala odebrać nagrodę raz i odrzuca ponowne lub nieodblokowane roszczenie', () => {
    const unlocked = { unlockedIds: ['first-blood'], claimedIds: [] };
    const claim = claimAchievementReward(unlocked, 'first-blood');
    expect(claim?.achievement.rewardExp).toBe(20);
    expect(claim?.save.claimedIds).toEqual(['first-blood']);
    expect(claimAchievementReward(claim?.save, 'first-blood')).toBeNull();
    expect(claimAchievementReward(unlocked, 'champion')).toBeNull();
  });

  it('odbiera wszystkie dostępne nagrody zbiorczo i nie pozwala odebrać ich ponownie', () => {
    const save = { unlockedIds: ['first-blood','hundred-blades'], claimedIds: ['first-blood'] };
    const result = claimAllAchievementRewards(save);
    expect(result?.achievements.map(row => row.id)).toEqual(['hundred-blades']);
    expect(result?.save.claimedIds).toEqual(['first-blood','hundred-blades']);
    expect(claimAllAchievementRewards(result?.save)).toBeNull();
  });

  it('inicjalizuje pusty zapis osiągnięć bez naruszania innych danych', () => {
    expect(emptyAchievementSave()).toEqual({ unlockedIds: [], claimedIds: [] });
  });
});
