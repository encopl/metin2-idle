import type { CharacterSave } from '../database/db';

export interface AchievementSave { unlockedIds: string[]; claimedIds: string[] }

type AchievementRule =
  | { kind: 'kills'; value: number }
  | { kind: 'level'; value: number }
  | { kind: 'story'; value: number }
  | { kind: 'side'; value: number }
  | { kind: 'campaign'; value: number }
  | { kind: 'hunt'; value: number };

export interface Achievement {
  id: string;
  title: string;
  description: string;
  category: 'Walka' | 'Postęp' | 'Odkrywanie' | 'Łowca';
  rule: AchievementRule;
  rewardExp: number;
  rewardYang: number;
  secret?: boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id:'first-blood',title:'Pierwsza krew',description:'Pokonaj pierwszego przeciwnika.',category:'Walka',rule:{kind:'kills',value:1},rewardExp:20,rewardYang:20 },
  { id:'hundred-blades',title:'Sto ostrzy',description:'Pokonaj 100 przeciwników.',category:'Walka',rule:{kind:'kills',value:100},rewardExp:500,rewardYang:350 },
  { id:'thousand-blades',title:'Tysiąc zwycięstw',description:'Pokonaj 1000 przeciwników.',category:'Walka',rule:{kind:'kills',value:1000},rewardExp:2500,rewardYang:1800 },
  { id:'veteran',title:'Weteran pogranicza',description:'Osiągnij 25 poziom.',category:'Postęp',rule:{kind:'level',value:25},rewardExp:1200,rewardYang:800 },
  { id:'champion',title:'Bohater imperium',description:'Osiągnij 50 poziom.',category:'Postęp',rule:{kind:'level',value:50},rewardExp:5000,rewardYang:3500 },
  { id:'chronicler',title:'Kronikarz',description:'Ukończ 10 zadań głównej sagi.',category:'Odkrywanie',rule:{kind:'story',value:10},rewardExp:1000,rewardYang:700 },
  { id:'three-seals',title:'Strażnik trzech pieczęci',description:'Ukończ wszystkie 30 zadań głównej sagi.',category:'Odkrywanie',rule:{kind:'story',value:30},rewardExp:8000,rewardYang:6000 },
  { id:'side-tales',title:'Wysłuchane historie',description:'Ukończ 5 zadań pobocznych.',category:'Odkrywanie',rule:{kind:'side',value:5},rewardExp:900,rewardYang:650 },
  { id:'world-walker',title:'Wędrowiec opowieści',description:'Ukończ wszystkie dostępne zadania poboczne na wybranej ścieżce.',category:'Odkrywanie',rule:{kind:'side',value:13},rewardExp:9000,rewardYang:7000 },
  { id:'chapter-one',title:'Początek legendy',description:'Ukończ pierwszy rozdział kampanii.',category:'Odkrywanie',rule:{kind:'campaign',value:1},rewardExp:400,rewardYang:300 },
  { id:'full-chronicle',title:'Pełna kronika',description:'Ukończ wszystkie pięć rozdziałów kampanii.',category:'Odkrywanie',rule:{kind:'campaign',value:5},rewardExp:6000,rewardYang:4500 },
  { id:'contractor',title:'Zaufany najemnik',description:'Ukończ 10 kontraktów polowania.',category:'Łowca',rule:{kind:'hunt',value:10},rewardExp:1800,rewardYang:1300 },
  { id:'secret-keeper',title:'Ten, który zna prawdę',description:'Ukończ jeden z sekretnych epilogów.',category:'Odkrywanie',rule:{kind:'side',value:13},rewardExp:3000,rewardYang:2200,secret:true }
];

export function emptyAchievementSave(): AchievementSave { return { unlockedIds: [], claimedIds: [] }; }

function progressFor(rule: AchievementRule, character: CharacterSave): number {
  if (rule.kind === 'kills') return character.kills;
  if (rule.kind === 'level') return character.level;
  if (rule.kind === 'story') return character.storyQuests?.completedIds.length ?? 0;
  if (rule.kind === 'side') return character.sideQuests?.completedIds.length ?? 0;
  if (rule.kind === 'campaign') return character.campaign?.completedChapterIds.length ?? 0;
  return character.huntQuests?.completedIds.length ?? 0;
}

export function claimAchievementReward(
  save: AchievementSave | null | undefined,
  achievementId: string
): { save: AchievementSave; achievement: Achievement } | null {
  const state = save ?? emptyAchievementSave();
  const achievement = ACHIEVEMENTS.find(row => row.id === achievementId);
  if (!achievement || !state.unlockedIds.includes(achievementId) || (state.claimedIds ?? []).includes(achievementId)) return null;
  return {
    save: { unlockedIds: [...state.unlockedIds], claimedIds: [...new Set([...(state.claimedIds ?? []), achievementId])] },
    achievement
  };
}

export function claimAllAchievementRewards(
  save: AchievementSave | null | undefined
): { save: AchievementSave; achievements: Achievement[] } | null {
  const state = save ?? emptyAchievementSave();
  const claimed = new Set(state.claimedIds ?? []);
  const achievements = ACHIEVEMENTS.filter(row => state.unlockedIds.includes(row.id) && !claimed.has(row.id));
  if (!achievements.length) return null;
  return {
    save: { unlockedIds: [...state.unlockedIds], claimedIds: [...new Set([...claimed, ...achievements.map(row => row.id)])] },
    achievements
  };
}

export function evaluateAchievements(character: CharacterSave): { save: AchievementSave; unlocked: Achievement[] } {
  const previous = character.achievements ?? emptyAchievementSave();
  const unlockedIds = new Set(previous.unlockedIds.filter(id => ACHIEVEMENTS.some(row => row.id === id)));
  const unlocked = ACHIEVEMENTS.filter(row =>
    !unlockedIds.has(row.id) && progressFor(row.rule, character) >= row.rule.value
  );
  for (const row of unlocked) unlockedIds.add(row.id);
  return { save: { unlockedIds: [...unlockedIds], claimedIds: [...new Set(previous.claimedIds ?? [])] }, unlocked };
}
