import type { InventoryEntry, StoryQuestSave } from '../database/db';

export interface StoryQuest {
  id: string;
  chapter: number;
  chapterTitle: string;
  title: string;
  giver: string;
  levelRequired: number;
  requiredKills: number;
  objectiveType?: 'kill' | 'collect';
  targetMobId?: number;
  targetMobName?: string;
  itemVnum?: number;
  itemName?: string;
  rewardExp: number;
  rewardYang: number;
  introduction: string;
  objectiveText: string;
  conclusion: string;
}

const chapterTitles = [
  'Popiół na granicy',
  'Szepty spod starej kopalni',
  'Pieczęć trzech imperiów',
  'Cień nad Doliną',
  'Serce przeklętej świątyni',
  'Ostatni płomień'
] as const;

const chapters: Omit<StoryQuest, 'chapterTitle'>[][] = [
  [
    { id:'chronicles-01', chapter:1, title:'List, którego nikt nie chciał wysłać', giver:'Mira, posłanka z pogranicza', levelRequired:1, requiredKills:5, rewardExp:4420, rewardYang:80, introduction:'Mira znajduje przy trakcie list zapisany atramentem zmieszanym z popiołem. Nadawca ostrzega, że nocą ktoś podpala opuszczone posterunki. Prosi cię, byś sprawdził, czy droga do osady jest bezpieczna.', objectiveText:'Pokonaj 5 przeciwników na pograniczu.', conclusion:'Wróciłeś żywy. Mira rozpoznaje na twoim ekwipunku czarny pył. „To nie zwykły popiół. Ktoś znaczy nim drogę”.' },
    { id:'chronicles-02', chapter:1, title:'Ślady przy spalonym wozie', giver:'Mira, posłanka z pogranicza', levelRequired:1, requiredKills:7, rewardExp:4570, rewardYang:100, introduction:'Przy spalonym wozie znaleziono ślady prowadzące w stronę wzgórz. Woźnica zniknął, a jego ładunek miał trafić do trzech miast. Mira obawia się, że napad nie był przypadkowy.', objectiveText:'Oczyść szlak i pokonaj 7 przeciwników.', conclusion:'Wśród śladów walki znajdujesz znak wyryty w drewnie: trzy kręgi przecięte jedną linią. Mira nigdy wcześniej go nie widziała.' },
    { id:'chronicles-03', chapter:1, title:'Dług strażnika', giver:'Strażnik Dohan', levelRequired:2, requiredKills:8, targetMobId:103, targetMobName:'Alfa Wilk', rewardExp:8180, rewardYang:130, introduction:'Strażnik Dohan przyznaje, że kilka patroli nie wróciło z obchodu. Ukrył raport, bo dowódca obarczyłby winą jego oddział. Teraz chce naprawić swój błąd.', objectiveText:'Pokonaj 8 Alf Wilków (poziom 4), które blokują patrolowy szlak.', conclusion:'Dohan odzyskuje odwagę, by złożyć raport. Wspomina o nocnych światłach na wzgórzu, choć nikt nie powinien tam przebywać.' },
    { id:'chronicles-04', chapter:1, title:'Światła, których nie gasi wiatr', giver:'Kartograf Iseul', levelRequired:3, requiredKills:9, rewardExp:12480, rewardYang:160, introduction:'Kartograf Iseul naniósł na mapę światła widywane po zmroku. Nie są to ogniska: pojawiają się w równych odstępach, jak sygnały. Potrzebuje czasu, by odczytać ich wzór.', objectiveText:'Pokonaj 9 przeciwników, by umożliwić kartografowi spokojną pracę.', conclusion:'Wzór wskazuje trzy miejsca, w których zniknęli kurierzy. Wszystkie leżą przy starych kamieniach granicznych.' },
    { id:'chronicles-05', chapter:1, title:'Kamień bez herbu', giver:'Mira, posłanka z pogranicza', levelRequired:4, requiredKills:10, targetMobId:103, targetMobName:'Alfa Wilk', rewardExp:17460, rewardYang:210, introduction:'Na jednym z kamieni granicznych ktoś skuł herby imperiów. Pod warstwą sadzy widać świeże nacięcia. Mira prosi, byś sprawdził okolicę, zanim napięcie przerodzi się w otwarty konflikt.', objectiveText:'Pokonaj 10 Alf Wilków przy kamieniu granicznym.', conclusion:'Pod kamieniem odkrywasz pustą skrytkę i fragment mapy. Na odwrocie zapisano: „Kopalnia pamięta”.' }
  ],
  [
    { id:'chronicles-06', chapter:2, title:'Głos spod ziemi', giver:'Górnik Borum', levelRequired:5, requiredKills:10, targetMobId:131, targetMobName:'Przeklęty Wilk', rewardExp:25470, rewardYang:260, introduction:'Górnik Borum słyszy pod starą kopalnią rytmiczne uderzenia. Nie brzmią jak praca kilofów. Ostatniej ekipie nakazał uciekać, lecz jeden z górników pozostał na dole.', objectiveText:'Pokonaj 10 Przeklętych Wilków (poziom 8) w drodze do kopalni.', conclusion:'Uderzenia cichną, ale w skale pojawia się szczelina. Z jej wnętrza wydobywa się chłód i zapach mokrego żelaza.' },
    { id:'chronicles-07', chapter:2, title:'Zmiana, która nie wróciła', giver:'Górnik Borum', levelRequired:6, requiredKills:12, rewardExp:34930, rewardYang:310, introduction:'Borum rozpoznaje znak z mapy na starym hełmie zaginionego górnika. Chce odnaleźć pozostałych członków zmiany. Nie prosi o bohaterstwo — tylko o pewność, że nie zostali porzuceni żywcem.', objectiveText:'Pokonaj 12 przeciwników i przeszukaj bezpiecznie okolice kopalni.', conclusion:'Nie znajdujesz zaginionych, ale odnajdujesz ich dziennik. Ostatni wpis wspomina o „głosie, który zna nasze imiona”.' },
    { id:'chronicles-08', chapter:2, title:'Dziennik z mokrymi stronami', giver:'Uczona Nari', levelRequired:7, requiredKills:12, targetMobId:131, targetMobName:'Przeklęty Wilk', rewardExp:45810, rewardYang:350, introduction:'Uczona Nari odczytuje dziennik. Autor opisuje kamienną komnatę i trzy pieczęcie. Każda miała być związana z innym imperium, lecz ktoś próbował je połączyć.', objectiveText:'Pokonaj 12 Przeklętych Wilków, które pilnują śladów zaginionej zmiany.', conclusion:'Na ostatniej stronie znajduje się szkic trzech pieczęci. Jedna została złamana od środka.' },
    { id:'chronicles-09', chapter:2, title:'Kowal i pęknięta pieczęć', giver:'Kowal Mun', levelRequired:8, requiredKills:14, rewardExp:58190, rewardYang:420, introduction:'Kowal Mun ogląda odłamek pieczęci. Metal nie przypomina żadnego stopu z miejscowych kuźni. Twierdzi, że narzędzie, które ją rozbiło, musiało być wykute z tego samego materiału.', objectiveText:'Pokonaj 14 przeciwników, by zabezpieczyć kuźnię i warsztat Muna.', conclusion:'Mun obiecuje odtworzyć znak z odłamka. Zauważa, że nacięcia przypominają ostrze używane w dawnych rytuałach.' },
    { id:'chronicles-10', chapter:2, title:'Trzy imiona w kamieniu', giver:'Uczona Nari', levelRequired:9, requiredKills:15, targetMobId:109, targetMobName:'Czerw. Dzik', rewardExp:71360, rewardYang:480, introduction:'Nari odczytuje imiona dawnych strażników pieczęci. Każdy pochodził z innego imperium. Ich wspólny grób znajduje się w miejscu, które na mapach oznaczono jako pustkowie.', objectiveText:'Pokonaj 15 Czerwonych Dzików (poziom 10) i przygotuj drogę do grobu.', conclusion:'Na kamieniu grobowym widnieje ostrzeżenie: pieczęci nie stworzono, by zamknąć potwora. Miały powstrzymać coś, co potrafi przybrać ludzką twarz.' }
  ],
  [
    { id:'chronicles-11', chapter:3, title:'Posłaniec trzech barw', giver:'Kapitan Jang', levelRequired:10, requiredKills:15, targetMobId:109, targetMobName:'Czerw. Dzik', rewardExp:94970, rewardYang:600, introduction:'Kapitan Jang otrzymuje trzy rozkazy, każdy z inną pieczęcią imperium. Wszystkie nakazują mu zatrzymać poszukiwania. Jang podejrzewa, że ktoś manipuluje dowództwem.', objectiveText:'Pokonaj 15 Czerwonych Dzików, które blokują drogę posłańców.', conclusion:'Jang postanawia wysłać kopie rozkazów do wszystkich trzech stolic. Ktoś jednak znał ich treść, zanim dotarły do adresatów.' },
    { id:'chronicles-12', chapter:3, title:'Cena milczenia', giver:'Mira, posłanka z pogranicza', levelRequired:12, requiredKills:17, targetMobId:111, targetMobName:'Niedźw. Grizzly', rewardExp:162720, rewardYang:720, introduction:'Mira przyznaje, że jej rodzina od pokoleń pilnowała jednego z kamieni granicznych. Jej matka kazała jej milczeć, nawet jeśli znikną całe osady. Teraz Mira chce przerwać ten łańcuch.', objectiveText:'Pokonaj 17 Niedźwiedzi Grizzly (poziom 15), które zbliżyły się do obozu Miry.', conclusion:'Mira pokazuje rodzinny sygnet. W jego wnętrzu ukryto fragment tej samej mapy, którą znaleziono przy spalonym wozie.' },
    { id:'chronicles-13', chapter:3, title:'Archiwum bez drzwi', giver:'Uczona Nari', levelRequired:14, requiredKills:18, rewardExp:282190, rewardYang:850, introduction:'Nari odkrywa, że fragmenty mapy prowadzą do archiwum, którego nie ma na żadnym planie. Wejście ma otworzyć dopiero połączenie trzech znaków. Każdy z nich znajduje się w innym miejscu pogranicza.', objectiveText:'Pokonaj 18 przeciwników, aby zabezpieczyć wyprawę do archiwum.', conclusion:'W archiwum nie ma ksiąg. Są tylko ściany pokryte imionami ludzi, którzy przez stulecia próbowali ostrzec świat.' },
    { id:'chronicles-14', chapter:3, title:'Prawda o trzech pieczęciach', giver:'Kartograf Iseul', levelRequired:16, requiredKills:20, rewardExp:502710, rewardYang:1050, introduction:'Iseul odczytuje mapę i rozumie, że trzy pieczęcie nie należały do imperiów. Imperia powstały później, wokół miejsc, które miały pozostać zapomniane.', objectiveText:'Pokonaj 20 przeciwników, by umożliwić Iseulowi dokończenie odczytu mapy.', conclusion:'Mapa wskazuje Dolinę Cichych Dzwonów. Według zapisków żaden dzwon nie może tam zabrzmieć po zachodzie słońca.' },
    { id:'chronicles-15', chapter:3, title:'Przysięga bez sztandaru', giver:'Kapitan Jang', levelRequired:18, requiredKills:22, targetMobId:301, targetMobName:'Zaprzys. Żołnierz', rewardExp:720400, rewardYang:1250, introduction:'Jang proponuje zawieszenie sporów między oddziałami. Nie ma zgody dowództwa, więc zbiera ochotników bez sztandarów. To ryzykowna decyzja, która może kosztować go stopień.', objectiveText:'Pokonaj 22 Zaprzysiężonych Żołnierzy (poziom 18), którzy próbują rozbić spotkanie.', conclusion:'Pierwszy raz od wielu lat żołnierze trzech imperiów stoją obok siebie. W oddali rozlega się pojedynczy dźwięk dzwonu.' }
  ],
  [
    { id:'chronicles-16', chapter:4, title:'Dolina, która nie odbija echa', giver:'Wędrowczyni Sora', levelRequired:20, requiredKills:22, targetMobId:302, targetMobName:'Zaprzys. Łucznik', rewardExp:960450, rewardYang:1600, introduction:'Wędrowczyni Sora twierdzi, że w dolinie jej własny głos wracał do niej z opóźnieniem, wypowiadając inne słowa. Zna bezpieczną ścieżkę, ale nie pójdzie nią ponownie bez ochrony.', objectiveText:'Pokonaj 22 Zaprzysiężonych Łuczników (poziom 20) przy wejściu do doliny.', conclusion:'W dolinie nie słychać ptaków ani wiatru. Na ziemi leżą dzwonki z wyciętymi językami.' },
    { id:'chronicles-17', chapter:4, title:'Dzwonnik bez cienia', giver:'Wędrowczyni Sora', levelRequired:22, requiredKills:24, rewardExp:1215810, rewardYang:1900, introduction:'Sora widziała postać niosącą dzwon, lecz nie rzucała ona cienia. Postać nie atakowała. Zapytała tylko, czy pamiętasz swoje pierwsze imię.', objectiveText:'Pokonaj 24 przeciwników w dolinie, zanim zapadnie kolejna noc.', conclusion:'Na kamieniu zostaje ślad dłoni. Jest identyczny z odciskiem znalezionym w archiwum.' },
    { id:'chronicles-18', chapter:4, title:'Imię wymazane z kronik', giver:'Uczona Nari', levelRequired:24, requiredKills:26, targetMobId:391, targetMobName:'Mi-Jung', rewardExp:1427930, rewardYang:2200, introduction:'Nari odnajduje w archiwum miejsce po wyrwanej stronie. Zna tylko początek imienia: Ahn. Reszta została celowo usunięta z każdej kopii kronik.', objectiveText:'Pokonaj 26 Mi-Jung (poziom 23), które wtargnęły do archiwum.', conclusion:'Pełne imię brzmi Ahn-Ryong. Był strażnikiem, który dobrowolnie przeszedł na drugą stronę pieczęci.' },
    { id:'chronicles-19', chapter:4, title:'Zdrada strażnika', giver:'Kapitan Jang', levelRequired:26, requiredKills:28, rewardExp:1659320, rewardYang:2500, introduction:'Jang uważa, że Ahn-Ryong nie był zdrajcą. Według niego strażnik poświęcił się, by zamknąć przejście od środka. Ktoś jednak rozbił pieczęć, próbując go uwolnić.', objectiveText:'Pokonaj 28 przeciwników i zabezpiecz obóz ekspedycji.', conclusion:'W obozie znajdujecie ślady współczesnych poszukiwaczy. Ktoś celowo prowadził ich do doliny.' },
    { id:'chronicles-20', chapter:4, title:'Ten, kto otworzył przejście', giver:'Mira, posłanka z pogranicza', levelRequired:28, requiredKills:30, rewardExp:1920970, rewardYang:2900, introduction:'Mira rozpoznaje sygnet na porzuconym dokumencie. Należał do jej matki. Dokument sugeruje, że ktoś z jej rodziny od lat szukał sposobu na otwarcie przejścia.', objectiveText:'Pokonaj 30 przeciwników i powstrzymaj ekspedycję przed dalszym marszem.', conclusion:'Mira przyznaje, że jej matka zniknęła, gdy była dzieckiem. W dokumencie znalazła jednak świeżą notatkę: „Czekam po drugiej stronie”.' }
  ],
  [
    { id:'chronicles-21', chapter:5, title:'Próg przeklętej świątyni', giver:'Mnich Hyeon', levelRequired:30, requiredKills:1, objectiveType:'collect', targetMobId:191, targetMobName:'Lykos', itemVnum:30070, itemName:'Futro Wilka+', rewardExp:2118790, rewardYang:3500, introduction:'Mnich Hyeon strzegł świątyni przez większość życia. Twierdzi, że przejście otwiera się tylko wtedy, gdy ktoś wypowie imię strażnika i nie zażąda niczego w zamian.', objectiveText:'Pokonaj Lykosa i zdobądź Futro Wilka+ (VNUM 30070).', conclusion:'Drzwi ustępują. Za nimi nie ma potworów, tylko schody prowadzące w głąb góry.' },
    { id:'chronicles-22', chapter:5, title:'Korytarz wspomnień', giver:'Mnich Hyeon', levelRequired:33, requiredKills:1, objectiveType:'collect', targetMobId:192, targetMobName:'Scrofa', itemVnum:30004, itemName:'Ząb Dzika', rewardExp:2438660, rewardYang:3900, introduction:'Na ścianach świątyni pojawiają się obrazy z życia tych, którzy przekroczyli próg. Widzisz własną sylwetkę, choć nigdy wcześniej tu nie byłeś. Hyeon ostrzega, by nie ufać temu, co rozpoznajesz.', objectiveText:'Pokonaj Scrofę i zdobądź Ząb Dzika (VNUM 30004).', conclusion:'Na końcu korytarza leży medalion Miry. Jest ciepły, jakby ktoś trzymał go przed chwilą.' },
    { id:'chronicles-23', chapter:5, title:'Głos zza pieczęci', giver:'Mira, posłanka z pogranicza', levelRequired:36, requiredKills:1, objectiveType:'collect', targetMobId:193, targetMobName:'Bera', itemVnum:30072, itemName:'Niedźwiedzia Skóra+', rewardExp:2819370, rewardYang:4500, introduction:'Z wnętrza medalionu dobiega głos matki Miry. Prosi, by nie rozbijać ostatniej pieczęci. Ahn-Ryong nie jest więźniem — stał się jej częścią.', objectiveText:'Pokonaj Berę i zdobądź Niedźwiedzią Skórę+ (VNUM 30072).', conclusion:'Mira po raz pierwszy od lat słyszy głos matki. Wie już, że nie może jej uwolnić bez ryzyka dla całej krainy.' },
    { id:'chronicles-24', chapter:5, title:'Wybór strażnika', giver:'Mnich Hyeon', levelRequired:40, requiredKills:1, objectiveType:'collect', targetMobId:194, targetMobName:'Tigris', itemVnum:30037, itemName:'Szpon Tygrysa', rewardExp:3250280, rewardYang:5200, introduction:'Hyeon wyjaśnia, że pieczęć może zostać odnowiona, ale potrzebuje świadomego strażnika. Nie musi to być ofiara. Strażnik może wracać do świata, dopóki pamięta, dlaczego złożył przysięgę.', objectiveText:'Pokonaj Tigrisa i zdobądź Szpon Tygrysa (VNUM 30037).', conclusion:'Rytuał odpowiada światłem, lecz ktoś po drugiej stronie próbuje go przerwać. Ahn-Ryong wypowiada twoje imię.' },
    { id:'chronicles-25', chapter:5, title:'Ostatnia noc w świątyni', giver:'Uczona Nari', levelRequired:43, requiredKills:40, targetMobId:2001, targetMobName:'Młody Pająk', rewardExp:3798320, rewardYang:6100, introduction:'Nari odczytuje ostatni fragment kroniki. Ahn-Ryong nie próbował wydostać się z pieczęci. Próbował ostrzec was przed czymś, co podąża za każdym, kto pozna prawdę o przejściu.', objectiveText:'Pokonaj 40 Młodych Pająków (poziom 43), które zalęgły się w świątyni.', conclusion:'Na wschodzie pojawia się światło. Po raz pierwszy od wielu lat dzwony w dolinie odzywają się wszystkie naraz.' }
  ],
  [
    { id:'chronicles-26', chapter:6, title:'Powrót imienia', giver:'Ahn-Ryong, strażnik pieczęci', levelRequired:45, requiredKills:42, targetMobId:2105, targetMobName:'Skorpion Łucznik', rewardExp:4009090, rewardYang:7000, introduction:'Ahn-Ryong ukazuje się w ludzkiej postaci. Nie pamięta twarzy, ale pamięta przysięgę. Prosi, byś pomógł mu odzyskać imię zapisane w trzech kamieniach granicznych.', objectiveText:'Pokonaj 42 Skorpiony Łuczniki (poziom 47), które strzegą kamieni imion.', conclusion:'Trzy kamienie rozbłyskują. Ahn-Ryong odzyskuje wspomnienia, ale wraz z nimi wraca pamięć o tym, co nadchodzi.' },
    { id:'chronicles-27', chapter:6, title:'Cień pod sztandarami', giver:'Kapitan Jang', levelRequired:47, requiredKills:45, targetMobId:631, targetMobName:'Elit. Ork', rewardExp:4240760, rewardYang:7900, introduction:'Jang zauważa, że cień pojawia się teraz pod sztandarami wszystkich imperiów. Nie jest armią. Jest szeptem, który podsyca podejrzenia i zamienia dawnych sojuszników we wrogów.', objectiveText:'Pokonaj 45 Elitarnych Orków (poziom 34), które zagrażają wspólnemu obozowi.', conclusion:'Sztandary pozostają na miejscu. Jang rozumie, że prawdziwym przeciwnikiem nie jest armia, lecz strach.' },
    { id:'chronicles-28', chapter:6, title:'Trzy przysięgi', giver:'Mira, posłanka z pogranicza', levelRequired:49, requiredKills:48, targetMobId:2031, targetMobName:'Młody Trujący Pająk', rewardExp:4492530, rewardYang:9000, introduction:'Mira, Jang i Nari składają trzy różne przysięgi: pamiętać, chronić i mówić prawdę. Potrzebują świadka, który nie należy do żadnego z imperiów.', objectiveText:'Pokonaj 48 Młodych Trujących Pająków (poziom 50) przy miejscu przysiąg.', conclusion:'Przysięgi zostają zapisane w nowej kronice. Po raz pierwszy nie wymazano żadnego imienia.' },
    { id:'chronicles-29', chapter:6, title:'Serce za zasłoną', giver:'Ahn-Ryong, strażnik pieczęci', levelRequired:50, requiredKills:5, targetMobId:691, targetMobName:'Wódz Orków', rewardExp:6921020, rewardYang:10500, introduction:'Za pieczęcią znajduje się serce, które bije w rytmie wszystkich trzech imperiów. Ahn-Ryong twierdzi, że to źródło cienia. Nie można go zniszczyć, nie niszcząc również więzi między ludźmi.', objectiveText:'Pokonaj 5 razy Wodza Orków (poziom 50, boss), który strzeże serca pieczęci. Walcz z nim w zakładce Wyprawy → Polowania na bossów.', conclusion:'Serce nie gaśnie. Zmienia rytm. Ahn-Ryong odkrywa, że cień nie jest wrogiem, lecz odbiciem zapomnianych krzywd.' },
    { id:'chronicles-30', chapter:6, title:'Kronika, która trwa', giver:'Mira, posłanka z pogranicza', levelRequired:50, requiredKills:60, targetMobId:703, targetMobName:'Ezot. Wojownik Arahan', rewardExp:6997460, rewardYang:15000, introduction:'Mira proponuje spisać historię bez zwycięzców i pokonanych. Nie kończy to wszystkich konfliktów, ale daje ludziom wybór, którego wcześniej nie mieli. Prosi cię o ostatni patrol — nie po to, by zabijać, lecz by dać kronikarzom czas.', objectiveText:'Pokonaj 60 Ezoterycznych Wojowników Arahan (poziom 41), aby zapewnić bezpieczeństwo kronikarzom.', conclusion:'Kronika zostaje otwarta dla wszystkich trzech imperiów. Na ostatniej stronie zapisano twoje imię, nie jako wybawcy, lecz jako świadka, który nie odwrócił wzroku. To koniec pierwszej sagi. Kolejne rozdziały czekają poza znanymi granicami.' }
  ]
];

export const STORY_QUESTS: readonly StoryQuest[] = chapters.flat().map(quest => ({
  ...quest,
  chapterTitle: chapterTitles[quest.chapter - 1]
}));

export const STORY_DECISIONS = {
  'three-oaths': {
    title: 'Los trzech imperiów',
    prompt: 'Kapitan Jang, Mira i Nari czekają na twoją decyzję. Jak zapiszesz prawdę o trzech pieczęciach?',
    choices: [
      { id: 'reveal', title: 'Ujawnić wszystko', description: 'Przekaż kroniki wszystkim imperiom. Prawda może zaboleć, ale nikt nie będzie już sterowany kłamstwem.' },
      { id: 'protect', title: 'Chronić niewinnych', description: 'Zachowaj część wiedzy w tajemnicy, dopóki imperia nie będą gotowe udźwignąć prawdy.' },
      { id: 'unite', title: 'Zjednoczyć świadków', description: 'Nie oddawaj kronik władcom. Zbuduj niezależną wspólnotę, która będzie pilnować pieczęci.' }
    ]
  }
} as const;

export function endingForDecision(decisionId: string | undefined): string {
  if (decisionId === 'reveal') return 'Kroniki trafiają do wszystkich trzech stolic. Prawda wywołuje spory, lecz po raz pierwszy żadna władza nie może już ukrywać przeszłości. Mira zostaje kronikarką pojednania.';
  if (decisionId === 'protect') return 'Część kronik zostaje ukryta, a ich kopie trafiają do zaufanych strażników. Pokój jest kruchy, ale tysiące ludzi zyskują czas, by przygotować się na prawdę. Mira pilnuje ostatniej pieczęci.';
  if (decisionId === 'unite') return 'Świadkowie trzech imperiów tworzą niezależny zakon. Nie służy on żadnemu tronowi. Ahn-Ryong zostaje jego pierwszym strażnikiem, a Mira prowadzi kronikę wspólnoty.';
  return 'Pierwsza saga dobiegła końca. Twoja decyzja zostanie zapisana w kronice.';
}

export function emptyStoryQuestSave(): StoryQuestSave {
  return { activeQuestId: null, progress: 0, completedIds: [], pendingDecisionId: null, decisions: {} };
}

export function chooseStoryDecision(
  save: StoryQuestSave | null | undefined,
  decisionId: string,
  choiceId: string
): StoryQuestSave | null {
  const state = save ?? emptyStoryQuestSave();
  const decision = STORY_DECISIONS[decisionId as keyof typeof STORY_DECISIONS];
  if (!decision || state.pendingDecisionId !== decisionId ||
      !decision.choices.some(choice => choice.id === choiceId) ||
      !Array.isArray(state.completedIds) || !state.completedIds.every(id => typeof id === 'string')) return null;
  return {
    ...state,
    pendingDecisionId: null,
    decisions: { ...(state.decisions ?? {}), [decisionId]: choiceId }
  };
}

/**
 * Naprawa starych lub uszkodzonych zapisów: aktywna misja, której nie ma w katalogu albo która
 * jest już ukończona, blokowałaby sagę na zawsze (nie da się jej ukończyć ani przyjąć kolejnej).
 * Taki wpis jest zwalniany bez przyznawania nagrody. Ukończone misje pozostają nietknięte.
 */
export function repairStoryQuestSave(save: StoryQuestSave | null | undefined): StoryQuestSave {
  const state = save ?? emptyStoryQuestSave();
  if (state.activeQuestId === null || state.activeQuestId === undefined) return state;
  const known = STORY_QUESTS.some(quest => quest.id === state.activeQuestId);
  const completed = Array.isArray(state.completedIds) && state.completedIds.includes(state.activeQuestId);
  return known && !completed ? state : { ...state, activeQuestId: null, progress: 0 };
}

export function currentStoryQuest(save: StoryQuestSave | null | undefined, level: number): StoryQuest | null {
  const state = repairStoryQuestSave(save);
  if (!Number.isSafeInteger(level) || level < 1 || state.pendingDecisionId ||
      !Array.isArray(state.completedIds) || !state.completedIds.every(id => typeof id === 'string') ||
      !Number.isSafeInteger(state.progress) || state.progress < 0 ||
      !(state.activeQuestId === null || typeof state.activeQuestId === 'string')) return null;
  return STORY_QUESTS.find(quest =>
    !state.completedIds.includes(quest.id) && level >= quest.levelRequired
  ) ?? null;
}

export function acceptStoryQuest(
  save: StoryQuestSave | null | undefined,
  questId: string,
  level: number
): StoryQuestSave | null {
  const state = repairStoryQuestSave(save);
  const available = currentStoryQuest(state, level);
  if (!available || available.id !== questId || state.activeQuestId || state.completedIds.includes(questId)) return null;
  return { ...state, activeQuestId: questId, progress: 0 };
}

function consumeQuestItem(inventory: InventoryEntry[], vnum: number, quantity: number): InventoryEntry[] {
  let remaining = quantity;
  return inventory.flatMap(item => {
    if (item.vnum !== vnum || remaining <= 0) return [item];
    const consumed = Math.min(item.quantity, remaining);
    remaining -= consumed;
    const left = item.quantity - consumed;
    return left > 0 ? [{ ...item, quantity: left }] : [];
  });
}

export function recordStoryQuestKill(
  save: StoryQuestSave | null | undefined,
  level: number,
  targetMobId: number | null = null,
  dropped: readonly InventoryEntry[] = [],
  inventory: InventoryEntry[] = []
): { save: StoryQuestSave; completed: StoryQuest | null; inventory: InventoryEntry[] } {
  const state = save ?? emptyStoryQuestSave();
  if (!state.activeQuestId || !Number.isSafeInteger(state.progress) || state.progress < 0 ||
      !Array.isArray(state.completedIds) || !state.completedIds.every(id => typeof id === 'string')) {
    return { save: state, completed: null, inventory };
  }
  const quest = STORY_QUESTS.find(row => row.id === state.activeQuestId);
  if (!quest || !Number.isSafeInteger(level) || level < 1 ||
      (quest.targetMobId !== undefined && quest.targetMobId !== targetMobId)) {
    return { save: state, completed: null, inventory };
  }
  let increment = 1;
  let nextInventory = inventory;
  if (quest.objectiveType === 'collect') {
    if (quest.itemVnum === undefined) return { save: state, completed: null, inventory };
    increment = dropped.filter(item => item.vnum === quest.itemVnum)
      .reduce((sum, item) => sum + Math.max(0, Math.floor(item.quantity)), 0);
    if (increment <= 0) return { save: state, completed: null, inventory };
    increment = Math.min(increment, quest.requiredKills - state.progress);
    nextInventory = consumeQuestItem(inventory, quest.itemVnum, increment);
  }
  const progress = state.progress + increment;
  if (progress < quest.requiredKills) {
    return { save: { ...state, progress }, completed: null, inventory: nextInventory };
  }
  return {
    save: {
      ...state,
      activeQuestId: null,
      progress: 0,
      completedIds: [...new Set([...state.completedIds, quest.id])],
      pendingDecisionId: quest.id === 'chronicles-15' ? 'three-oaths' : (state.pendingDecisionId ?? null),
      decisions: state.decisions ?? {}
    },
    completed: quest,
    inventory: nextInventory
  };
}
