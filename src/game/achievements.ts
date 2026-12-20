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
  | { kind: 'bossVictory'; bossId: string; value: number }
  | { kind: 'towerRuns'; value: number }
  | { kind: 'collection'; value: number };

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

/** Rewards scale linearly with the source boss level; the values are Idle balance. */
function bossMilestones(rows: readonly (readonly [string, string, string, number])[]): Achievement[] {
  return rows.flatMap(([slug, bossId, name, level]): Achievement[] => [
    { id: `${slug}-hunter`, title: `Łowca: ${name}`, description: `Pokonaj bossa ${name} (VNUM ${bossId}).`, category: 'Łowca', rule: { kind: 'bossVictory', bossId, value: 1 }, rewardExp: level * 100, rewardYang: level * 300 },
    { id: `${slug}-legend`, title: `Pogromca: ${name}`, description: `Pokonaj bossa ${name} (VNUM ${bossId}) 10 razy.`, category: 'Łowca', rule: { kind: 'bossVictory', bossId, value: 10 }, rewardExp: level * 350, rewardYang: level * 1800 }
  ]);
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
  // D-11-1 (19.12.2026, decyzja właściciela): cele poziomowe w przerwie 75 → 120. Nagrody głównie materiałowe; EXP symboliczny (≈ 0,1% poziomu), żeby nie skracać tempa 90–120. Razem materiały na jedno przerobienie biżuterii u Angmura.
  { id:'level-90',title:'Weteran Przylądka',description:'Osiągnij 90 poziom.',category:'Postęp',rule:{kind:'level',value:90},rewardExp:20_000,rewardYang:250_000,rewardItems:[{vnum:25040,name:'Zwój Błogosławieństwa',quantity:4},{vnum:39015,name:'Kamień Kowala',quantity:2},{vnum:25041,name:'Magiczny Kamień',quantity:1},{vnum:51001,name:'Odłamek Energii',quantity:50}] },
  { id:'level-105',title:'Pogromca smoczych ziem',description:'Osiągnij 105 poziom.',category:'Postęp',rule:{kind:'level',value:105},rewardExp:30_000,rewardYang:500_000,rewardItems:[{vnum:25040,name:'Zwój Błogosławieństwa',quantity:4},{vnum:39015,name:'Kamień Kowala',quantity:3},{vnum:25041,name:'Magiczny Kamień',quantity:2},{vnum:51001,name:'Odłamek Energii',quantity:50},{vnum:70031,name:'Broszura Szermierki',quantity:3}] },
  { id:'max-level',title:'Szczyt potęgi',description:'Osiągnij maksymalny poziom 120.',category:'Postęp',rule:{kind:'level',value:120},rewardExp:0,rewardYang:10_000_000,rewardItems:[{vnum:51001,name:'Odłamek Energii',quantity:100},{vnum:70031,name:'Broszura Szermierki',quantity:3},{vnum:25040,name:'Zwój Błogosławieństwa',quantity:6},{vnum:39015,name:'Kamień Kowala',quantity:5},{vnum:25041,name:'Magiczny Kamień',quantity:3}] },
  { id:'chronicler',title:'Kronikarz',description:'Ukończ 10 zadań głównej sagi.',category:'Odkrywanie',rule:{kind:'story',value:10},rewardExp:1000,rewardYang:700,rewardItems:[{vnum:50629,name:'Perła',quantity:2},{vnum:39004,name:'Marmur Błogosławieństwa',quantity:1}] },
  { id:'three-seals',title:'Strażnik trzech pieczęci',description:'Ukończ wszystkie 30 zadań głównej sagi.',category:'Odkrywanie',rule:{kind:'story',value:30},rewardExp:8000,rewardYang:6000,rewardItems:[{vnum:25041,name:'Magiczny Kamień',quantity:2},{vnum:39015,name:'Kamień Kowala',quantity:2},{vnum:70009,name:'Szkatułka',quantity:5}] },
  // D-10-2 (decyzja właściciela 19.12.2026): osiągnięcia końca Sagi II, Sagi III i poziomu 120 z nagrodami na poziom endgame.
  // Autorski balans Idle. EXP Sagi II jest symboliczny (~4% poziomu 116), żeby nie skracać zatwierdzonego tempa 105–120;
  // osiągnięcia wymagające poziomu 120 nie dają EXP (limit D-C1). Wartość nagród to Yang (porównywalny z osiągnięciami Berana) i materiały do przerabiania +9 u Angmura
  // (Broszura Szermierki, Odłamek Energii, Zwój Błogosławieństwa — z item_proto).
  { id:'dragon-fires',title:'Pogromca Smoczych Ogni',description:'Ukończ Sagę II „Smocze Ognie” (52 zadania głównej sagi).',category:'Odkrywanie',rule:{kind:'story',value:52},rewardExp:1_000_000,rewardYang:3_000_000,rewardItems:[{vnum:51001,name:'Odłamek Energii',quantity:100},{vnum:70031,name:'Broszura Szermierki',quantity:3},{vnum:25040,name:'Zwój Błogosławieństwa',quantity:10},{vnum:25041,name:'Magiczny Kamień',quantity:3}] },
  { id:'dragon-awakening',title:'Kronikarz Trzech Sag',description:'Ukończ Sagę III „Smocze Przebudzenie” — wszystkie 60 zadań trzech sag.',category:'Odkrywanie',rule:{kind:'story',value:60},rewardExp:0,rewardYang:10_000_000,rewardItems:[{vnum:51001,name:'Odłamek Energii',quantity:200},{vnum:70031,name:'Broszura Szermierki',quantity:6},{vnum:25040,name:'Zwój Błogosławieństwa',quantity:10},{vnum:25041,name:'Magiczny Kamień',quantity:5},{vnum:39015,name:'Kamień Kowala',quantity:3}] },
  { id:'side-tales',title:'Wysłuchane historie',description:'Ukończ 5 zadań pobocznych.',category:'Odkrywanie',rule:{kind:'side',value:5},rewardExp:900,rewardYang:650,rewardItems:[{vnum:25040,name:'Zwój Błogosławieństwa',quantity:2},{vnum:50629,name:'Perła',quantity:1}] },
  { id:'world-walker',title:'Wędrowiec opowieści',description:'Ukończ wszystkie dostępne zadania poboczne na wybranej ścieżce.',category:'Odkrywanie',rule:{kind:'side',value:13},rewardExp:9000,rewardYang:7000,rewardItems:[{vnum:25041,name:'Magiczny Kamień',quantity:2},{vnum:39004,name:'Marmur Błogosławieństwa',quantity:3},{vnum:70009,name:'Szkatułka',quantity:4}] },
  { id:'chapter-one',title:'Początek legendy',description:'Ukończ pierwszy rozdział kampanii.',category:'Odkrywanie',rule:{kind:'campaign',value:1},rewardExp:400,rewardYang:300,rewardItems:[{vnum:25040,name:'Zwój Błogosławieństwa',quantity:1}] },
  { id:'full-chronicle',title:'Pełna kronika',description:'Ukończ wszystkie pięć rozdziałów kampanii.',category:'Odkrywanie',rule:{kind:'campaign',value:5},rewardExp:6000,rewardYang:4500,rewardItems:[{vnum:25041,name:'Magiczny Kamień',quantity:2},{vnum:39015,name:'Kamień Kowala',quantity:1}] },
  { id:'contractor',title:'Zaufany najemnik',description:'Ukończ 10 kontraktów polowania.',category:'Łowca',rule:{kind:'hunt',value:10},rewardExp:1800,rewardYang:1300,rewardItems:[{vnum:39008,name:'Zwój Egzorcyzmu',quantity:3},{vnum:39004,name:'Marmur Błogosławieństwa',quantity:1}] },
  { id:'beran-slayer',title:'Pogromca Berana',description:'Pokonaj Beran-Setaou przynajmniej raz.',category:'Walka',rule:{kind:'bossVictory',bossId:'2493',value:1},rewardExp:10000,rewardYang:1000000 },
  { id:'beran-legend',title:'Postrach Smoczego Sanktuarium',description:'Pokonaj Beran-Setaou 10 razy.',category:'Walka',rule:{kind:'bossVictory',bossId:'2493',value:10},rewardExp:50000,rewardYang:5000000 },
  { id:'beran-conqueror',title:'Pogromca Smoczego Sanktuarium',description:'Pokonaj Beran-Setaou 25 razy.',category:'Walka',rule:{kind:'bossVictory',bossId:'2493',value:25},rewardExp:100000,rewardYang:10000000 },
  // Boss milestones below are original Metin2 Idle progression rewards, not official server drops.
  { id:'orc-king-hunter',title:'Łamacz Orkowych Hord',description:'Pokonaj Odrodzonego Wodza Orków (VNUM 693).',category:'Walka',rule:{kind:'bossVictory',bossId:'693',value:1},rewardExp:8000,rewardYang:25000 },
  { id:'orc-king-legend',title:'Postrach Doliny Orków',description:'Pokonaj Odrodzonego Wodza Orków 10 razy.',category:'Walka',rule:{kind:'bossVictory',bossId:'693',value:10},rewardExp:30000,rewardYang:180000 },
  { id:'blue-death-hunter',title:'Kres Niebieskiej Śmierci',description:'Pokonaj Niebieską Śmierć (VNUM 1095).',category:'Walka',rule:{kind:'bossVictory',bossId:'1095',value:1},rewardExp:12000,rewardYang:35000 },
  { id:'blue-death-legend',title:'Pogromca Niebieskiej Śmierci',description:'Pokonaj Niebieską Śmierć 10 razy.',category:'Walka',rule:{kind:'bossVictory',bossId:'1095',value:10},rewardExp:45000,rewardYang:260000 },
  { id:'ice-witch-hunter',title:'Łowca Lodowej Wiedźmy',description:'Pokonaj Silną Lodową Wiedźmę (VNUM 1192).',category:'Walka',rule:{kind:'bossVictory',bossId:'1192',value:1},rewardExp:9000,rewardYang:30000 },
  { id:'ice-witch-legend',title:'Pogromca Wiecznej Zimy',description:'Pokonaj Silną Lodową Wiedźmę 10 razy.',category:'Walka',rule:{kind:'bossVictory',bossId:'1192',value:10},rewardExp:32000,rewardYang:190000 },
  { id:'spider-baroness-hunter',title:'Koniec Pajęczej Baronowej',description:'Pokonaj Baronównę Pająków (VNUM 2092).',category:'Walka',rule:{kind:'bossVictory',bossId:'2092',value:1},rewardExp:10000,rewardYang:32000 },
  { id:'spider-baroness-legend',title:'Władca Pajęczego Gniazda',description:'Pokonaj Baronównę Pająków 10 razy.',category:'Walka',rule:{kind:'bossVictory',bossId:'2092',value:10},rewardExp:35000,rewardYang:210000 },
  { id:'spider-king-hunter',title:'Pogromca Króla Pająków',description:'Pokonaj Króla Pająków (VNUM 2094).',category:'Walka',rule:{kind:'bossVictory',bossId:'2094',value:1},rewardExp:8500,rewardYang:28000 },
  { id:'spider-king-legend',title:'Władca Pajęczych Katakumb',description:'Pokonaj Króla Pająków 10 razy.',category:'Walka',rule:{kind:'bossVictory',bossId:'2094',value:10},rewardExp:28000,rewardYang:170000 },
  { id:'red-dragon-hunter',title:'Smoczy Pogromca',description:'Pokonaj Czerwonego Smoka (VNUM 2291).',category:'Walka',rule:{kind:'bossVictory',bossId:'2291',value:1},rewardExp:11000,rewardYang:35000 },
  { id:'red-dragon-legend',title:'Władca Smoczego Żaru',description:'Pokonaj Czerwonego Smoka 10 razy.',category:'Walka',rule:{kind:'bossVictory',bossId:'2291',value:10},rewardExp:38000,rewardYang:230000 },
  { id:'tree-spirit-hunter',title:'Ostatni Szept Lasu',description:'Pokonaj Olbrzymiego Ducha Drzewa (VNUM 2306).',category:'Walka',rule:{kind:'bossVictory',bossId:'2306',value:1},rewardExp:10000,rewardYang:32000 },
  { id:'tree-spirit-legend',title:'Strażnik Pradawnych Korzeni',description:'Pokonaj Olbrzymiego Ducha Drzewa 10 razy.',category:'Walka',rule:{kind:'bossVictory',bossId:'2306',value:10},rewardExp:34000,rewardYang:200000 },
  { id:'demon-king-hunter',title:'Pogromca Króla Demonów',description:'Pokonaj Króla Demonów w Wieży Demonów.',category:'Walka',rule:{kind:'bossVictory',bossId:'1091',value:1},rewardExp:12000,rewardYang:45000 },
  { id:'demon-king-legend',title:'Postrach Demonicznej Wieży',description:'Pokonaj Króla Demonów 10 razy.',category:'Walka',rule:{kind:'bossVictory',bossId:'1091',value:10},rewardExp:60000,rewardYang:250000 },
  { id:'elite-demon-king-hunter',title:'Pogromca Elitarnego Króla',description:'Pokonaj Elitarnego Króla Demonów w Wieży Demonów.',category:'Walka',rule:{kind:'bossVictory',bossId:'1092',value:1},rewardExp:20000,rewardYang:80000 },
  { id:'elite-demon-king-legend',title:'Kat Elitarnego Króla',description:'Pokonaj Elitarnego Króla Demonów 10 razy.',category:'Walka',rule:{kind:'bossVictory',bossId:'1092',value:10},rewardExp:100000,rewardYang:400000 },
  // First victory and ten victories for the remaining fightable bosses (Idle balance).
  ...bossMilestones([
    ['best-captain', '591', 'Bestialski Kapitan', 42],
    ['orc-chief', '691', 'Wódz Orków', 50],
    ['esoteric-leader', '791', 'Ezoteryczny Przywódca', 54],
    ['frost-witch', '1191', 'Lodowa Wiedźma', 74],
    ['nine-tails', '1901', 'Dziewięć Ogonów', 72],
    ['spider-queen', '2091', 'Królowa Pająków', 60],
    ['giant-turtle', '2191', 'Olbrzymi Żółw', 67],
    ['fire-king', '2206', 'Ognisty Król', 73],
    ['azrael', '2598', 'Azrael', 91],
    ['razador', '6091', 'Razador', 108],
    ['nemere', '6191', 'Nemere', 108]
  ]),
  // Wieża Demonów and Reaper milestones are original Metin2 Idle progression rewards.
  { id:'demon-tower-first-clear',title:'Zdobywca Wieży Demonów',description:'Ukończ pełny run Wieży Demonów.',category:'Walka',rule:{kind:'towerRuns',value:1},rewardExp:15000,rewardYang:20000 },
  { id:'demon-tower-veteran',title:'Postrach Wieży Demonów',description:'Ukończ Wieżę Demonów 10 razy.',category:'Walka',rule:{kind:'towerRuns',value:10},rewardExp:75000,rewardYang:150000 },
  { id:'demon-tower-master',title:'Władca Dziewięciu Pięter',description:'Ukończ Wieżę Demonów 25 razy.',category:'Walka',rule:{kind:'towerRuns',value:25},rewardExp:250000,rewardYang:500000 },
  { id:'reaper-slayer',title:'Pogromca Umarłego Rozpruwacza',description:'Pokonaj Umarłego Rozpruwacza (VNUM 1093) przynajmniej raz.',category:'Walka',rule:{kind:'bossVictory',bossId:'1093',value:1},rewardExp:40000,rewardYang:100000 },
  { id:'reaper-legend',title:'Postrach Szczytu Wieży',description:'Pokonaj Umarłego Rozpruwacza 10 razy.',category:'Walka',rule:{kind:'bossVictory',bossId:'1093',value:10},rewardExp:200000,rewardYang:750000 },
  { id:'reaper-conqueror',title:'Koszmar Umarłego Rozpruwacza',description:'Pokonaj Umarłego Rozpruwacza 25 razy.',category:'Walka',rule:{kind:'bossVictory',bossId:'1093',value:25},rewardExp:500000,rewardYang:2000000 },
  // Stage 18 (decyzja właściciela 20.12.2026): osiągnięcia Kolekcji Odkrywcy. Nagrody na poziomie innych osiągnięć „Odkrywanie”
  // (symboliczny EXP/Yang jak „Wędrowiec opowieści”, materiały z tej samej puli); postęp to % całej kolekcji (discovery.collectionPercent).
  { id:'collection-25',title:'Ciekawy świata',description:'Odkryj 25% Kolekcji Odkrywcy.',category:'Odkrywanie',rule:{kind:'collection',value:25},rewardExp:3000,rewardYang:2500,rewardItems:[{vnum:25041,name:'Magiczny Kamień',quantity:1},{vnum:70009,name:'Szkatułka',quantity:2}] },
  { id:'collection-50',title:'Wytrawny odkrywca',description:'Odkryj 50% Kolekcji Odkrywcy.',category:'Odkrywanie',rule:{kind:'collection',value:50},rewardExp:8000,rewardYang:6000,rewardItems:[{vnum:39015,name:'Kamień Kowala',quantity:1},{vnum:25041,name:'Magiczny Kamień',quantity:1},{vnum:70009,name:'Szkatułka',quantity:3}] },
  { id:'collection-100',title:'Kronikarz Świata',description:'Odkryj całą Kolekcję Odkrywcy.',category:'Odkrywanie',rule:{kind:'collection',value:100},rewardExp:15000,rewardYang:12000,rewardItems:[{vnum:39015,name:'Kamień Kowala',quantity:2},{vnum:25041,name:'Magiczny Kamień',quantity:2},{vnum:70009,name:'Szkatułka',quantity:5}] },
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
  if (rule.kind === 'towerRuns') return character.demonTower?.completedRuns ?? 0;
  if (rule.kind === 'collection') return character.discovery?.collectionPercent ?? 0;
  return character.bossVictories?.[rule.bossId] ?? 0;
}

export function achievementProgress(achievement: Achievement, character: CharacterSave): number {
  return progressFor(achievement.rule, character);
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

/**
 * Stage 11A: osiągnięcia są oceniane po zabiciu potwora, walce z bossem i biegu Wieży. Stary zapis (np. postać 120 albo
 * 52+ misje sprzed dodania osiągnięć D-10-2) pokazywał w panelu pełny pasek postępu bez przycisku odbioru, dopóki gracz
 * czegoś nie zabił. Panel i odbiór nagród korzystają z zapisu uzupełnionego o już spełnione warunki. Funkcja jest czysta
 * i idempotentna — nie przyznaje nagród, tylko oznacza osiągnięcia jako odblokowane.
 */
export function syncedAchievementSave(character: CharacterSave): AchievementSave {
  return evaluateAchievements(character).save;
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
