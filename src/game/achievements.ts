import type { CharacterSave } from '../database/db';

export interface AchievementSave { unlockedIds: string[]; claimedIds: string[]; claimedItemIds: string[] }

type AchievementRule =
  | { kind: 'kills'; value: number }
  | { kind: 'level'; value: number }
  | { kind: 'story'; value: number }
  | { kind: 'side'; value: number }
  | { kind: 'sideQuest'; ids: string[] }
  | { kind: 'campaign'; value: number }
  | { kind: 'hunt'; value: number }
  | { kind: 'bossVictory'; bossId: string; value: number };

export interface AchievementRewardItem { vnum: number; name: string; quantity: number }
export interface AchievementWeaponOption { id: string; vnum: number; name: string; requiredLevel: number }
export interface AchievementWeaponChoice { byClass: Record<string, AchievementWeaponOption[]> }

export interface Achievement {
  id: string;
  title: string;
  description: string;
  category: 'Walka' | 'Postęp' | 'Odkrywanie' | 'Łowca';
  rule: AchievementRule;
  rewardExp: number;
  rewardYang: number;
  rewardItems?: AchievementRewardItem[];
  weaponChoice?: AchievementWeaponChoice;
  secret?: boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id:'first-blood',title:'Pierwsza krew',description:'Pokonaj pierwszego przeciwnika.',category:'Walka',rule:{kind:'kills',value:1},rewardExp:20,rewardYang:20,rewardItems:[{vnum:70009,name:'Szkatułka',quantity:1}] },
  { id:'hundred-blades',title:'Sto ostrzy',description:'Pokonaj 100 przeciwników.',category:'Walka',rule:{kind:'kills',value:100},rewardExp:500,rewardYang:350,rewardItems:[{vnum:25040,name:'Zwój Błogosławieństwa',quantity:2}] },
  { id:'five-hundred-blades',title:'Pogromca setek',description:'Pokonaj 500 przeciwników.',category:'Walka',rule:{kind:'kills',value:500},rewardExp:1400,rewardYang:1000,rewardItems:[{vnum:25040,name:'Zwój Błogosławieństwa',quantity:4},{vnum:39008,name:'Zwój Egzorcyzmu',quantity:2}] },
  { id:'thousand-blades',title:'Tysiąc zwycięstw',description:'Pokonaj 1000 przeciwników.',category:'Walka',rule:{kind:'kills',value:1000},rewardExp:2500,rewardYang:1800,rewardItems:[{vnum:39015,name:'Kamień Kowala',quantity:1},{vnum:39004,name:'Marmur Błogosławieństwa',quantity:2},{vnum:70009,name:'Szkatułka',quantity:3}] },
  { id:'five-thousand-blades',title:'Postrach krain',description:'Pokonaj 5000 przeciwników.',category:'Walka',rule:{kind:'kills',value:5000},rewardExp:6500,rewardYang:4800,rewardItems:[{vnum:39015,name:'Kamień Kowala',quantity:2},{vnum:25041,name:'Magiczny Kamień',quantity:2},{vnum:70009,name:'Szkatułka',quantity:5}] },
  { id:'first-steps',title:'Pierwsze kroki',description:'Osiągnij 10 poziom.',category:'Postęp',rule:{kind:'level',value:10},rewardExp:250,rewardYang:180,rewardItems:[{vnum:25040,name:'Zwój Błogosławieństwa',quantity:1}] },
  { id:'veteran',title:'Weteran pogranicza',description:'Osiągnij 25 poziom.',category:'Postęp',rule:{kind:'level',value:25},rewardExp:1200,rewardYang:800,rewardItems:[{vnum:39008,name:'Zwój Egzorcyzmu',quantity:2}] },
  { id:'weapon-30',title:'Mistrz pierwszej broni',description:'Osiągnij 30 poziom i odbierz broń dopasowaną do swojej klasy.',category:'Postęp',rule:{kind:'level',value:30},rewardExp:1500,rewardYang:1200,weaponChoice:{byClass:{warrior:[{id:'sword',vnum:290,name:'Miecz Pełni Księżyca+0',requiredLevel:30},{id:'twohand',vnum:3210,name:'Ostrze Z Czerw. Stali+0',requiredLevel:30}],sura:[{id:'sword',vnum:290,name:'Miecz Pełni Księżyca+0',requiredLevel:30}],ninja:[{id:'dagger',vnum:1170,name:'Kozik Czar. Liś.+0',requiredLevel:30},{id:'bow',vnum:2150,name:'Łuk Z Rogu Jelenia+0',requiredLevel:30}],shaman:[{id:'bell',vnum:5110,name:'Antyczny Dzwon+0',requiredLevel:30},{id:'fan',vnum:7160,name:'Wachlarz Jes. Wiatru+0',requiredLevel:30}]}} },
  { id:'seasoned-adventurer',title:'Doświadczony wędrowiec',description:'Osiągnij 40 poziom.',category:'Postęp',rule:{kind:'level',value:40},rewardExp:2500,rewardYang:1800,rewardItems:[{vnum:39004,name:'Marmur Błogosławieństwa',quantity:2},{vnum:70009,name:'Szkatułka',quantity:1}] },
  { id:'champion',title:'Bohater imperium',description:'Osiągnij 50 poziom.',category:'Postęp',rule:{kind:'level',value:50},rewardExp:5000,rewardYang:3500,rewardItems:[{vnum:25041,name:'Magiczny Kamień',quantity:1},{vnum:70009,name:'Szkatułka',quantity:2}] },
  { id:'elite-fighter',title:'Elitarny wojownik',description:'Osiągnij 60 poziom.',category:'Postęp',rule:{kind:'level',value:60},rewardExp:6500,rewardYang:4500,rewardItems:[{vnum:39015,name:'Kamień Kowala',quantity:1},{vnum:25040,name:'Zwój Błogosławieństwa',quantity:3},{vnum:70009,name:'Szkatułka',quantity:2}] },
  { id:'weapon-75',title:'Legenda pola bitwy',description:'Osiągnij 75 poziom i wybierz potężną broń swojej klasy.',category:'Postęp',rule:{kind:'level',value:75},rewardExp:10000,rewardYang:8000,weaponChoice:{byClass:{warrior:[{id:'poison-sword',vnum:180,name:'Zatruty miecz+0',requiredLevel:75},{id:'twohand',vnum:3160,name:'Miecz Żalu+0',requiredLevel:75}],sura:[{id:'poison-sword',vnum:180,name:'Zatruty miecz+0',requiredLevel:75},{id:'lion-sword',vnum:190,name:'Lwi Miecz+0',requiredLevel:75}],ninja:[{id:'demon-daggers',vnum:1130,name:'Skrzydła Demona Chakr.+0',requiredLevel:75},{id:'raven-bow',vnum:2170,name:'Stalowy Łuk Kruka+0',requiredLevel:75}],shaman:[{id:'bamboo-bell',vnum:5120,name:'Bambusowy Dzwon+0',requiredLevel:75}]}} ,rewardItems:[{vnum:25040,name:'Zwój Błogosławieństwa',quantity:5},{vnum:39015,name:'Kamień Kowala',quantity:1},{vnum:25041,name:'Magiczny Kamień',quantity:1}] },
  { id:'chronicler',title:'Kronikarz',description:'Ukończ 10 zadań głównej sagi.',category:'Odkrywanie',rule:{kind:'story',value:10},rewardExp:1000,rewardYang:700,rewardItems:[{vnum:50629,name:'Perła',quantity:2},{vnum:39004,name:'Marmur Błogosławieństwa',quantity:1}] },
  { id:'three-seals',title:'Strażnik trzech pieczęci',description:'Ukończ wszystkie 30 zadań głównej sagi.',category:'Odkrywanie',rule:{kind:'story',value:30},rewardExp:8000,rewardYang:6000,rewardItems:[{vnum:25041,name:'Magiczny Kamień',quantity:2},{vnum:39015,name:'Kamień Kowala',quantity:2},{vnum:70009,name:'Szkatułka',quantity:5}] },
  { id:'side-tales',title:'Wysłuchane historie',description:'Ukończ 5 zadań pobocznych.',category:'Odkrywanie',rule:{kind:'side',value:5},rewardExp:900,rewardYang:650,rewardItems:[{vnum:25040,name:'Zwój Błogosławieństwa',quantity:2},{vnum:50629,name:'Perła',quantity:1}] },
  { id:'world-walker',title:'Wędrowiec opowieści',description:'Ukończ wszystkie dostępne zadania poboczne na wybranej ścieżce.',category:'Odkrywanie',rule:{kind:'side',value:13},rewardExp:9000,rewardYang:7000,rewardItems:[{vnum:25041,name:'Magiczny Kamień',quantity:2},{vnum:39004,name:'Marmur Błogosławieństwa',quantity:3},{vnum:70009,name:'Szkatułka',quantity:4}] },
  { id:'chapter-one',title:'Początek legendy',description:'Ukończ pierwszy rozdział kampanii.',category:'Odkrywanie',rule:{kind:'campaign',value:1},rewardExp:400,rewardYang:300,rewardItems:[{vnum:25040,name:'Zwój Błogosławieństwa',quantity:1}] },
  { id:'full-chronicle',title:'Pełna kronika',description:'Ukończ wszystkie pięć rozdziałów kampanii.',category:'Odkrywanie',rule:{kind:'campaign',value:5},rewardExp:6000,rewardYang:4500,rewardItems:[{vnum:25041,name:'Magiczny Kamień',quantity:2},{vnum:39015,name:'Kamień Kowala',quantity:1}] },
  { id:'contractor',title:'Zaufany najemnik',description:'Ukończ 10 kontraktów polowania.',category:'Łowca',rule:{kind:'hunt',value:10},rewardExp:1800,rewardYang:1300,rewardItems:[{vnum:39008,name:'Zwój Egzorcyzmu',quantity:3},{vnum:39004,name:'Marmur Błogosławieństwa',quantity:1}] },
  { id:'beran-slayer',title:'Pogromca Berana',description:'Pokonaj Beran-Setaou przynajmniej raz.',category:'Walka',rule:{kind:'bossVictory',bossId:'2493',value:1},rewardExp:10000,rewardYang:1000000 },
  { id:'beran-legend',title:'Postrach Smoczego Sanktuarium',description:'Pokonaj Beran-Setaou 10 razy.',category:'Walka',rule:{kind:'bossVictory',bossId:'2493',value:10},rewardExp:50000,rewardYang:5000000 },
  { id:'beran-conqueror',title:'Pogromca Smoczego Sanktuarium',description:'Pokonaj Beran-Setaou 25 razy.',category:'Walka',rule:{kind:'bossVictory',bossId:'2493',value:25},rewardExp:100000,rewardYang:10000000 },
  { id:'secret-keeper',title:'Ten, który zna prawdę',description:'Ukończ sekretny epilog swojej ścieżki.',category:'Odkrywanie',rule:{kind:'sideQuest',ids:['side-secret-reveal','side-secret-protect','side-secret-unite']},rewardExp:3000,rewardYang:2200,rewardItems:[{vnum:25041,name:'Magiczny Kamień',quantity:1},{vnum:39015,name:'Kamień Kowala',quantity:1},{vnum:70009,name:'Szkatułka',quantity:2}],secret:true }
];

export function emptyAchievementSave(): AchievementSave { return { unlockedIds: [], claimedIds: [], claimedItemIds: [] }; }

function progressFor(rule: AchievementRule, character: CharacterSave): number {
  if (rule.kind === 'kills') return character.kills;
  if (rule.kind === 'level') return character.level;
  if (rule.kind === 'story') return character.storyQuests?.completedIds.length ?? 0;
  if (rule.kind === 'side') return character.sideQuests?.completedIds.length ?? 0;
  if (rule.kind === 'sideQuest') return rule.ids.some(id => character.sideQuests?.completedIds.includes(id)) ? 1 : 0;
  if (rule.kind === 'campaign') return character.campaign?.completedChapterIds.length ?? 0;
  if (rule.kind === 'hunt') return character.huntQuests?.completedIds.length ?? 0;
  return character.bossVictories?.[rule.bossId] ?? 0;
}

export function achievementWeaponChoices(achievementId: string, classId: string): AchievementWeaponOption[] {
  const achievement = ACHIEVEMENTS.find(row => row.id === achievementId);
  return achievement?.weaponChoice?.byClass[classId] ?? [];
}

export function claimAchievementReward(
  save: AchievementSave | null | undefined,
  achievementId: string,
  classId: string,
  choiceId?: string
): { save: AchievementSave; achievement: Achievement; rewardItems: AchievementRewardItem[]; grantBaseReward: boolean } | null {
  const state = save ?? emptyAchievementSave();
  const achievement = ACHIEVEMENTS.find(row => row.id === achievementId);
  if (!achievement || !state.unlockedIds.includes(achievementId)) return null;
  const grantBaseReward = !(state.claimedIds ?? []).includes(achievementId);
  const grantItemReward = !(state.claimedItemIds ?? []).includes(achievementId);
  if (!grantBaseReward && !grantItemReward) return null;
  const rewardItems = grantItemReward ? [...(achievement.rewardItems ?? [])] : [];
  if (achievement.weaponChoice && grantItemReward) {
    const option = achievementWeaponChoices(achievementId, classId).find(row => row.id === choiceId);
    if (!option) return null;
    rewardItems.push({ vnum: option.vnum, name: option.name, quantity: 1 });
  } else if (choiceId) return null;
  return {
    save: {
      unlockedIds: [...state.unlockedIds],
      claimedIds: [...new Set([...(state.claimedIds ?? []), achievementId])],
      claimedItemIds: [...new Set([...(state.claimedItemIds ?? []), achievementId])]
    },
    achievement,
    rewardItems,
    grantBaseReward
  };
}

export function claimAllAchievementRewards(
  save: AchievementSave | null | undefined
): { save: AchievementSave; achievements: Achievement[]; rewardItems: AchievementRewardItem[]; baseRewardAchievements: Achievement[] } | null {
  const state = save ?? emptyAchievementSave();
  const claimed = new Set(state.claimedIds ?? []);
  const claimedItems = new Set(state.claimedItemIds ?? []);
  const achievements = ACHIEVEMENTS.filter(row =>
    state.unlockedIds.includes(row.id) && !row.weaponChoice &&
    (!claimed.has(row.id) || !claimedItems.has(row.id))
  );
  if (!achievements.length) return null;
  const baseRewardAchievements = achievements.filter(row => !claimed.has(row.id));
  const rewardItems = achievements.filter(row => !claimedItems.has(row.id)).flatMap(row => row.rewardItems ?? []);
  return {
    save: {
      unlockedIds: [...state.unlockedIds],
      claimedIds: [...new Set([...claimed, ...achievements.map(row => row.id)])],
      claimedItemIds: [...new Set([...claimedItems, ...achievements.map(row => row.id)])]
    },
    achievements,
    rewardItems,
    baseRewardAchievements
  };
}

export function evaluateAchievements(character: CharacterSave): { save: AchievementSave; unlocked: Achievement[] } {
  const previous = character.achievements ?? emptyAchievementSave();
  const unlockedIds = new Set(previous.unlockedIds.filter(id => ACHIEVEMENTS.some(row => row.id === id)));
  const unlocked = ACHIEVEMENTS.filter(row => {
    const target = row.rule.kind === 'sideQuest' ? 1 : row.rule.value;
    return !unlockedIds.has(row.id) && progressFor(row.rule, character) >= target;
  });
  for (const row of unlocked) unlockedIds.add(row.id);
  return { save: { unlockedIds: [...unlockedIds], claimedIds: [...new Set(previous.claimedIds ?? [])], claimedItemIds: [...new Set(previous.claimedItemIds ?? [])] }, unlocked };
}
