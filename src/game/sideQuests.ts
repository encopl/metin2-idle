import type { SideQuestSave } from '../database/db';

export interface SideQuest {
  id: string;
  chain: string;
  chainTitle: string;
  title: string;
  giver: string;
  levelRequired: number;
  targetMobId: number;
  targetMobName: string;
  requiredKills: number;
  rewardExp: number;
  rewardYang: number;
  introduction: string;
  objectiveText: string;
  conclusion: string;
  prerequisiteIds: string[];
  requiredStoryDecision?: { decisionId: string; choiceId: string };
}

export const SIDE_QUESTS: SideQuest[] = [
  {
    id:'side-01',chain:'frontier',chainTitle:'Listy z pogranicza',title:'Dym nad samotną chatą',giver:'Stara zielarka Hwa',
    levelRequired:4,targetMobId:103,targetMobName:'Alfa Wilk',requiredKills:8,rewardExp:15420,rewardYang:180,prerequisiteIds:[],
    introduction:'Hwa mieszka na skraju osady od czasów, których nikt już nie pamięta. Od kilku nocy widzi dym nad chatą zielarza, który zaginął. Nie wierzy, że opuścił dom dobrowolnie. Na parapecie znalazła trzy wilcze włosy i zaschniętą kroplę krwi.',
    objectiveText:'Oczyść ścieżkę wokół chaty. Pokonaj 8 Alf Wilków.',
    conclusion:'W chacie odnajdujesz pęknięty medalion z herbem straży. Hwa rozpoznaje go natychmiast: „To znak ludzi, którzy przysięgli chronić tę osadę. Ktoś nie chce, żebyśmy pamiętali ich imiona”.'
  },
  {
    id:'side-02',chain:'frontier',chainTitle:'Listy z pogranicza',title:'Pieczęć pod popiołem',giver:'Stara zielarka Hwa',
    levelRequired:10,targetMobId:109,targetMobName:'Czerw. Dzik',requiredKills:12,rewardExp:80710,rewardYang:420,prerequisiteIds:['side-01'],
    introduction:'Medalion skrywa fragment listu. Hwa rozpoznaje pismo dawnego dowódcy, który miał ostrzec trzy miasta przed atakiem, lecz jego wiadomość nigdy nie dotarła. Ślady prowadzą przez mokradła, gdzie dziki rozgrzebują ziemię wokół starego słupa granicznego.',
    objectiveText:'Odszukaj ślady posłańca. Pokonaj 12 Czerwonych Dzików.',
    conclusion:'Pod warstwą popiołu odnajdujesz znak lakowy bez herbu. Ktoś celowo usunął nazwę miasta. Hwa prosi, byś zaniósł go kapitanowi Jangowi.'
  },
  {
    id:'side-03',chain:'frontier',chainTitle:'Listy z pogranicza',title:'Ostatni świadek',giver:'Kapitan Jang',
    levelRequired:15,targetMobId:111,targetMobName:'Niedźw. Grizzly',requiredKills:1,rewardExp:312770,rewardYang:750,prerequisiteIds:['side-02'],
    introduction:'Kapitan Jang rozpoznaje pieczęć. Należała do oddziału, który zniknął przed podpisaniem traktatu. Jeden z żołnierzy miał przeżyć i ukryć się w lesie. Jang nie prosi o zemstę. Chce tylko wiedzieć, dlaczego jego ludzie zostali wymazani z kronik.',
    objectiveText:'Przebij się przez obozowisko niedźwiedzi i sprawdź ślady ostatniego patrolu. Pokonaj Niedźwiedzia Grizzly.',
    conclusion:'Odnajdujesz pustą pochwę i dziennik z jednym zdaniem: „Nie wracajcie do stolicy. Rozkaz przyszedł z góry”. Jang milknie. „W takim razie zdrada zaczęła się dużo wcześniej, niż sądziłem”.'
  },
  {
    id:'side-04',chain:'mine',chainTitle:'Echo starej kopalni',title:'Zmiana, która nie wróciła',giver:'Górnik Borum',
    levelRequired:8,targetMobId:131,targetMobName:'Przeklęty Wilk',requiredKills:10,rewardExp:48850,rewardYang:320,prerequisiteIds:[],
    introduction:'Górnik Borum twierdzi, że w opuszczonej kopalni wciąż słychać uderzenia kilofa. Ostatnia zmiana zaginęła, ale każdego świtu ktoś układa przed wejściem trzy kamienie. Borum chce, byś sprawdził, czy to ostrzeżenie, czy prośba o pomoc.',
    objectiveText:'Zabezpiecz drogę do wejścia. Pokonaj 10 Przeklętych Wilków.',
    conclusion:'Na ścianie kopalni znajdujesz wyryte nazwiska górników. Jedno z nich zostało starannie wydrapane. Borum rozpoznaje pozostałe: „To nie była zwykła zmiana. Oni szukali czegoś dla rady miasta”.'
  },
  {
    id:'side-05',chain:'mine',chainTitle:'Echo starej kopalni',title:'Strażnik szybu',giver:'Górnik Borum',
    levelRequired:23,targetMobId:391,targetMobName:'Mi-Jung',requiredKills:1,rewardExp:1080920,rewardYang:1200,prerequisiteIds:['side-04'],
    introduction:'Borum przypomina sobie, że górnicy znaleźli pod szybem kamienną komnatę. Od tamtej pory nie wrócił żaden zwiadowca. W okolicy pojawiła się Mi-Jung, która nie zachowuje się jak zwykły potwór — strzeże wejścia, jakby rozumiała, co znajduje się pod ziemią.',
    objectiveText:'Pokonaj Mi-Jung i zabezpiecz wejście do komnaty.',
    conclusion:'Za strażniczką znajdujesz pusty piedestał oraz ślady po ciężkiej skrzyni. Ktoś zabrał znalezisko przed tobą. Borum nie jest zaskoczony: „Wiedziałem, że nie szukali tam rudy”.'
  },
  {
    id:'side-06',chain:'mine',chainTitle:'Echo starej kopalni',title:'Cena milczenia',giver:'Uczona Nari',
    levelRequired:34,targetMobId:631,targetMobName:'Elit. Ork',requiredKills:8,rewardExp:2438360,rewardYang:2100,prerequisiteIds:['side-05'],
    introduction:'Nari bada ślady skrzyni. Na jej okuciach widnieje symbol orkowego klanu, ale sposób wykonania jest ludzki. Ktoś zlecił transport i zapłacił za milczenie całej eskorty. Nari chce odnaleźć tych, którzy przyjęli zapłatę.',
    objectiveText:'Odszukaj ślady eskorty. Pokonaj 8 Elitarnych Orków.',
    conclusion:'Jeden z orków nosi fragment mapy z zaznaczonym starym traktem. Na odwrocie widnieje pieczęć rady. Nari rozumie już, że kopalnia była tylko początkiem większego spisku.'
  },
  {
    id:'side-07',chain:'shrine',chainTitle:'Głosy spod świątyni',title:'Modlitwa bez odpowiedzi',giver:'Mnich Hyeon',
    levelRequired:30,targetMobId:503,targetMobName:'Dziki Łucznik',requiredKills:12,rewardExp:1972540,rewardYang:1900,prerequisiteIds:[],
    introduction:'Mnich Hyeon opowiada o pielgrzymach, którzy przestali wracać ze szlaku do świątyni. Ich modlitwy zapisano na skrawkach materiału przywiązanych do drzew. Ostatni skrawek kończy się słowami: „Kamień odpowiedział”.',
    objectiveText:'Oczyść drogę pielgrzymów. Pokonaj 12 Dzikich Łuczników.',
    conclusion:'Wśród porzuconych rzeczy znajdujesz modlitewnik z wyrwaną stroną. Został na niej tylko fragment: „Nie budźcie tego, co pamięta pierwsze królestwo”.'
  },
  {
    id:'side-08',chain:'shrine',chainTitle:'Głosy spod świątyni',title:'Człowiek w masce',giver:'Mnich Hyeon',
    levelRequired:41,targetMobId:703,targetMobName:'Ezot. Wojownik Arahan',requiredKills:10,rewardExp:3186340,rewardYang:3000,prerequisiteIds:['side-07'],
    introduction:'Hyeon rozpoznaje symbol z modlitewnika. Należał do zakonu, który zniknął po wojnie o świątynię. Ich wojownicy mieli pilnować wejścia, nie atakować pielgrzymów. Ktoś zmienił ich przysięgę.',
    objectiveText:'Odszukaj strażników dawnego zakonu. Pokonaj 10 Ezoterycznych Wojowników Arahan.',
    conclusion:'Jeden z wojowników upuszcza maskę. Pod nią nie ma twarzy potwora, lecz twarz człowieka. Hyeon prosi, byś nie mówił o tym w mieście, dopóki nie pozna prawdy.'
  },
  {
    id:'side-09',chain:'shrine',chainTitle:'Głosy spod świątyni',title:'Imię wyryte w lodzie',giver:'Uczona Nari',
    levelRequired:50,targetMobId:691,targetMobName:'Wódz Orków',requiredKills:1,rewardExp:6806260,rewardYang:5600,prerequisiteIds:['side-08'],
    introduction:'Nari odczytuje z maski imię strażnika, które pojawia się również na mapie z kopalni. Wódz Orków przejął fragment kamiennej tablicy. Bez niego nie da się ustalić, kto wydał rozkaz złamania przysięgi.',
    objectiveText:'Odzyskaj fragment tablicy. Pokonaj Wodza Orków.',
    conclusion:'Tablica ujawnia imię fundatora świątyni. To nie był król ani kapłan, lecz człowiek, którego uznano za zdrajcę. Nari zaczyna podejrzewać, że cała oficjalna historia została napisana od końca.'
  },
  {
    id:'side-10',chain:'deep-roads',chainTitle:'Drogi bez powrotu',title:'Zaginiony zwiadowca',giver:'Wędrowczyni Sora',
    levelRequired:43,targetMobId:2001,targetMobName:'Młody Pająk',requiredKills:15,rewardExp:3711180,rewardYang:4100,prerequisiteIds:[],
    introduction:'Sora czeka na zwiadowcę, który miał odnaleźć przejście przez pajęcze leże. Zostawił po sobie tylko zerwaną wstęgę i szkic mapy. Sora nie chce wysyłać kolejnej grupy, dopóki nie będzie pewna, że szlak jest bezpieczny.',
    objectiveText:'Oczyść wejście do leża. Pokonaj 15 Młodych Pająków.',
    conclusion:'Za pajęczyną znajdujesz schronienie zwiadowcy. Nie ma w nim ciała, ale na stole leży świeży posiłek i drugi kubek. Ktoś nadal korzysta z kryjówki.'
  },
  {
    id:'side-11',chain:'deep-roads',chainTitle:'Drogi bez powrotu',title:'Ślad przez pustkowie',giver:'Wędrowczyni Sora',
    levelRequired:47,targetMobId:2105,targetMobName:'Skorpion Łucznik',requiredKills:12,rewardExp:4164390,rewardYang:5200,prerequisiteIds:['side-10'],
    introduction:'Szkic mapy prowadzi na pustkowie. Sora twierdzi, że zwiadowca odkrył przejście, którego nie ma na żadnej oficjalnej mapie. W drodze stoją skorpiony, a na skałach ktoś zostawia znaki ostrzegawcze.',
    objectiveText:'Odnajdź bezpieczny trakt. Pokonaj 12 Skorpionów Łuczników.',
    conclusion:'Za ostatnią skałą odnajdujesz znak zwiadowcy i fragment kompasu. Kierunek wskazuje na ruiny, których nie zaznaczono na mapach żadnego imperium.'
  },
  {
    id:'side-12',chain:'deep-roads',chainTitle:'Drogi bez powrotu',title:'Ten, który wrócił',giver:'Wędrowczyni Sora',
    levelRequired:53,targetMobId:903,targetMobName:'Zarażony Człowiek',requiredKills:1,rewardExp:7098240,rewardYang:8500,prerequisiteIds:['side-11'],
    introduction:'W ruinach spotykasz zwiadowcę. Jest żywy, ale nie pamięta drogi powrotnej. Sora rozpoznaje jego głos, choć minęły miesiące. Zwiadowca powtarza tylko jedno zdanie: „Pod ruinami jest miasto, które nigdy nie zgasło”.',
    objectiveText:'Odnajdź zwiadowcę i pokonaj Zarażonego Człowieka, który blokuje drogę do jego schronienia.',
    conclusion:'Zwiadowca odzyskuje przytomność i przekazuje Sorze mapę podziemnego miasta. Na jej brzegu widnieje symbol identyczny z pieczęcią z pierwszej sagi. To nie koniec historii — to dopiero nowy kierunek.'
  }
  ,
  {
    id:'side-secret-reveal',chain:'three-oaths',chainTitle:'Kroniki bez zasłony',title:'Prawda ma świadków',giver:'Mira, kronikarka pojednania',
    levelRequired:24,targetMobId:391,targetMobName:'Mi-Jung',requiredKills:1,rewardExp:1284790,rewardYang:1600,prerequisiteIds:['side-03'],
    requiredStoryDecision:{decisionId:'three-oaths',choiceId:'reveal'},
    introduction:'Wybrałeś ujawnienie kronik. Mira otrzymała listy z trzech stolic, ale ktoś próbuje zniszczyć ostatnie świadectwa. Mi-Jung strzeże komnaty, w której ukryto kopię zeznań. Jeśli zniknie, prawda znów stanie się tylko plotką.',
    objectiveText:'Odzyskaj świadectwa. Pokonaj Mi-Jung strzegącą komnaty kronik.',
    conclusion:'Mira odczytuje nazwiska poległych na głos. Po raz pierwszy ich rodziny poznają prawdę. „Nie naprawiliśmy przeszłości” — mówi — „ale przestaliśmy ją ukrywać”.'
  },
  {
    id:'side-secret-protect',chain:'three-oaths',chainTitle:'Cisza strażników',title:'Sekret, który ocala',giver:'Ahn-Ryong, strażnik pieczęci',
    levelRequired:24,targetMobId:503,targetMobName:'Dziki Łucznik',requiredKills:12,rewardExp:1220050,rewardYang:1500,prerequisiteIds:['side-03'],
    requiredStoryDecision:{decisionId:'three-oaths',choiceId:'protect'},
    introduction:'Postanowiłeś chronić niewinnych i zachować część kronik w tajemnicy. Ahn-Ryong wskazuje na grupę łowców, którzy szukają ukrytych kopii. Nie wiedzą, co naprawdę zawierają, ale ich zleceniodawca nie może pozwolić, by dokumenty przetrwały.',
    objectiveText:'Zabezpiecz drogę do skrytki. Pokonaj 12 Dzikich Łuczników.',
    conclusion:'Ostatnia kopia trafia do komnaty strażników. Ahn-Ryong zamyka drzwi i mówi: „Nie każda prawda musi zostać zapomniana. Czasem musi poczekać na właściwy moment”.'
  },
  {
    id:'side-secret-unite',chain:'three-oaths',chainTitle:'Przysięga bez tronu',title:'Pierwsi świadkowie',giver:'Mira, kronikarka wspólnoty',
    levelRequired:24,targetMobId:631,targetMobName:'Elit. Ork',requiredKills:8,rewardExp:1349540,rewardYang:1750,prerequisiteIds:['side-03'],
    requiredStoryDecision:{decisionId:'three-oaths',choiceId:'unite'},
    introduction:'Wybrałeś drogę niezależnej wspólnoty. Mira i Ahn-Ryong szukają pierwszych świadków, którzy zgodzą się pilnować pieczęci bez rozkazów imperiów. Wspólny obóz atakują Elitarni Orkowie, zwabieni przez tych, którzy chcą rozbić rodzący się zakon.',
    objectiveText:'Obroń miejsce pierwszego zgromadzenia. Pokonaj 8 Elitarnych Orków.',
    conclusion:'Trzy osoby z trzech imperiów składają tę samą przysięgę. Nie ma wśród nich władcy ani kapłana. Mira zapisuje pierwsze zdanie nowej kroniki: „Pieczęci strzeże ten, kto nie pragnie tronu”.'
  }

];

export function emptySideQuestSave(): SideQuestSave {
  return { activeQuestId: null, progress: 0, completedIds: [] };
}

/** Zwalnia aktywne zadanie poboczne nieobecne w katalogu lub już ukończone (stare/uszkodzone zapisy), bez nagrody. */
export function repairSideQuestSave(save: SideQuestSave | null | undefined): SideQuestSave {
  const state = save ?? emptySideQuestSave();
  if (state.activeQuestId === null || state.activeQuestId === undefined) return state;
  const known = SIDE_QUESTS.some(quest => quest.id === state.activeQuestId);
  const completed = Array.isArray(state.completedIds) && state.completedIds.includes(state.activeQuestId);
  return known && !completed ? state : { ...state, activeQuestId: null, progress: 0 };
}

export function currentSideQuest(save: SideQuestSave | null | undefined, level: number, storyDecisions: Record<string, string> = {}): SideQuest | null {
  const state = repairSideQuestSave(save);
  if (!Number.isSafeInteger(level) || level < 1 || state.activeQuestId ||
      !Number.isSafeInteger(state.progress) || state.progress < 0 ||
      !Array.isArray(state.completedIds) || !state.completedIds.every(id => typeof id === 'string')) return null;
  return SIDE_QUESTS.find(quest =>
    !state.completedIds.includes(quest.id) &&
    quest.prerequisiteIds.every(id => state.completedIds.includes(id)) &&
    (!quest.requiredStoryDecision || storyDecisions[quest.requiredStoryDecision.decisionId] === quest.requiredStoryDecision.choiceId) &&
    level >= quest.levelRequired
  ) ?? null;
}

export function acceptSideQuest(
  save: SideQuestSave | null | undefined,
  questId: string,
  level: number,
  storyDecisions: Record<string, string> = {}
): SideQuestSave | null {
  const state = repairSideQuestSave(save);
  const available = currentSideQuest(state, level, storyDecisions);
  if (!available || available.id !== questId) return null;
  return { ...state, activeQuestId: questId, progress: 0 };
}

export function recordSideQuestKill(
  save: SideQuestSave | null | undefined,
  targetMobId: number | null
): { save: SideQuestSave; completed: SideQuest | null } {
  const state = save ?? emptySideQuestSave();
  if (!state.activeQuestId || !Number.isSafeInteger(state.progress) || state.progress < 0 ||
      !Array.isArray(state.completedIds) || !state.completedIds.every(id => typeof id === 'string')) {
    return { save: state, completed: null };
  }
  const quest = SIDE_QUESTS.find(row => row.id === state.activeQuestId);
  if (!quest || quest.targetMobId !== targetMobId) return { save: state, completed: null };
  const progress = state.progress + 1;
  if (progress < quest.requiredKills) return { save: { ...state, progress }, completed: null };
  return {
    save: { activeQuestId: null, progress: 0, completedIds: [...new Set([...state.completedIds, quest.id])] },
    completed: quest
  };
}
