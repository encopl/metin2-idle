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
  'Ostatni płomień',
  // Saga II „Smocze Ognie” (Etap 7, 18.12.2026) — autorska fabuła Idle; cele z mob_proto, mapy z Wiki.
  'Zaraza spod Sohan',
  'Płonące szlaki',
  'Ogień pod ziemią',
  'Wygnańcy Setaou',
  'Przylądek Smoczego Ognia',
  // Saga III „Smocze Przebudzenie” (Stage 9, 19.12.2026) — autorska fabuła Idle; mapy i spawny bossów z polskiej Wiki
  // (Góry Grzmotu, Zbocze Gautama, Nefrytowa Zatoka, Strażnica Nemere, Twierdza Czerwonego Smoka), cele z mob_proto.
  // Wszystkie misje od poz. 120, aby nie skracać zatwierdzonego tempa 105–120 (decyzja właściciela, opcja c z etapu 7).
  'Góry Grzmotu',
  'Zbocze Gautama i Nefrytowa Zatoka',
  'Dwa przebudzone smoki'
] as const;

const chapters: Omit<StoryQuest, 'chapterTitle'>[][] = [
  [
    { id:'chronicles-01', chapter:1, title:'List, którego nikt nie chciał wysłać', giver:'Mira, posłanka z pogranicza', levelRequired:1, requiredKills:5, rewardExp:4450, rewardYang:80, introduction:'Mira znajduje przy trakcie list zapisany atramentem zmieszanym z popiołem. Nadawca ostrzega, że nocą ktoś podpala opuszczone posterunki. Prosi cię, byś sprawdził, czy droga do osady jest bezpieczna.', objectiveText:'Pokonaj 5 przeciwników na pograniczu.', conclusion:'Wróciłeś żywy. Mira rozpoznaje na twoim ekwipunku czarny pył. „To nie zwykły popiół. Ktoś znaczy nim drogę”.' },
    { id:'chronicles-02', chapter:1, title:'Ślady przy spalonym wozie', giver:'Mira, posłanka z pogranicza', levelRequired:1, requiredKills:7, rewardExp:4600, rewardYang:100, introduction:'Przy spalonym wozie znaleziono ślady prowadzące w stronę wzgórz. Woźnica zniknął, a jego ładunek miał trafić do trzech miast. Mira obawia się, że napad nie był przypadkowy.', objectiveText:'Oczyść szlak i pokonaj 7 przeciwników.', conclusion:'Wśród śladów walki znajdujesz znak wyryty w drewnie: trzy kręgi przecięte jedną linią. Mira nigdy wcześniej go nie widziała.' },
    { id:'chronicles-03', chapter:1, title:'Dług strażnika', giver:'Strażnik Dohan', levelRequired:2, requiredKills:8, targetMobId:103, targetMobName:'Alfa Wilk', rewardExp:8230, rewardYang:130, introduction:'Strażnik Dohan przyznaje, że kilka patroli nie wróciło z obchodu. Ukrył raport, bo dowódca obarczyłby winą jego oddział. Teraz chce naprawić swój błąd.', objectiveText:'Pokonaj 8 Alf Wilków (poziom 4), które blokują patrolowy szlak.', conclusion:'Dohan odzyskuje odwagę, by złożyć raport. Wspomina o nocnych światłach na wzgórzu, choć nikt nie powinien tam przebywać.' },
    { id:'chronicles-04', chapter:1, title:'Światła, których nie gasi wiatr', giver:'Kartograf Iseul', levelRequired:3, requiredKills:9, rewardExp:12550, rewardYang:160, introduction:'Kartograf Iseul naniósł na mapę światła widywane po zmroku. Nie są to ogniska: pojawiają się w równych odstępach, jak sygnały. Potrzebuje czasu, by odczytać ich wzór.', objectiveText:'Pokonaj 9 przeciwników, by umożliwić kartografowi spokojną pracę.', conclusion:'Wzór wskazuje trzy miejsca, w których zniknęli kurierzy. Wszystkie leżą przy starych kamieniach granicznych.' },
    { id:'chronicles-05', chapter:1, title:'Kamień bez herbu', giver:'Mira, posłanka z pogranicza', levelRequired:4, requiredKills:10, targetMobId:103, targetMobName:'Alfa Wilk', rewardExp:17540, rewardYang:210, introduction:'Na jednym z kamieni granicznych ktoś skuł herby imperiów. Pod warstwą sadzy widać świeże nacięcia. Mira prosi, byś sprawdził okolicę, zanim napięcie przerodzi się w otwarty konflikt.', objectiveText:'Pokonaj 10 Alf Wilków przy kamieniu granicznym.', conclusion:'Pod kamieniem odkrywasz pustą skrytkę i fragment mapy. Na odwrocie zapisano: „Kopalnia pamięta”.' }
  ],
  [
    { id:'chronicles-06', chapter:2, title:'Głos spod ziemi', giver:'Górnik Borum', levelRequired:5, requiredKills:10, targetMobId:131, targetMobName:'Przeklęty Wilk', rewardExp:25550, rewardYang:260, introduction:'Górnik Borum słyszy pod starą kopalnią rytmiczne uderzenia. Nie brzmią jak praca kilofów. Ostatniej ekipie nakazał uciekać, lecz jeden z górników pozostał na dole.', objectiveText:'Pokonaj 10 Przeklętych Wilków (poziom 8) w drodze do kopalni.', conclusion:'Uderzenia cichną, ale w skale pojawia się szczelina. Z jej wnętrza wydobywa się chłód i zapach mokrego żelaza.' },
    { id:'chronicles-07', chapter:2, title:'Zmiana, która nie wróciła', giver:'Górnik Borum', levelRequired:6, requiredKills:12, rewardExp:35000, rewardYang:310, introduction:'Borum rozpoznaje znak z mapy na starym hełmie zaginionego górnika. Chce odnaleźć pozostałych członków zmiany. Nie prosi o bohaterstwo — tylko o pewność, że nie zostali porzuceni żywcem.', objectiveText:'Pokonaj 12 przeciwników i przeszukaj bezpiecznie okolice kopalni.', conclusion:'Nie znajdujesz zaginionych, ale odnajdujesz ich dziennik. Ostatni wpis wspomina o „głosie, który zna nasze imiona”.' },
    { id:'chronicles-08', chapter:2, title:'Dziennik z mokrymi stronami', giver:'Uczona Nari', levelRequired:7, requiredKills:12, targetMobId:131, targetMobName:'Przeklęty Wilk', rewardExp:45890, rewardYang:350, introduction:'Uczona Nari odczytuje dziennik. Autor opisuje kamienną komnatę i trzy pieczęcie. Każda miała być związana z innym imperium, lecz ktoś próbował je połączyć.', objectiveText:'Pokonaj 12 Przeklętych Wilków, które pilnują śladów zaginionej zmiany.', conclusion:'Na ostatniej stronie znajduje się szkic trzech pieczęci. Jedna została złamana od środka.' },
    { id:'chronicles-09', chapter:2, title:'Kowal i pęknięta pieczęć', giver:'Kowal Mun', levelRequired:8, requiredKills:14, rewardExp:58240, rewardYang:420, introduction:'Kowal Mun ogląda odłamek pieczęci. Metal nie przypomina żadnego stopu z miejscowych kuźni. Twierdzi, że narzędzie, które ją rozbiło, musiało być wykute z tego samego materiału.', objectiveText:'Pokonaj 14 przeciwników, by zabezpieczyć kuźnię i warsztat Muna.', conclusion:'Mun obiecuje odtworzyć znak z odłamka. Zauważa, że nacięcia przypominają ostrze używane w dawnych rytuałach.' },
    { id:'chronicles-10', chapter:2, title:'Trzy imiona w kamieniu', giver:'Uczona Nari', levelRequired:9, requiredKills:15, targetMobId:109, targetMobName:'Czerw. Dzik', rewardExp:71360, rewardYang:480, introduction:'Nari odczytuje imiona dawnych strażników pieczęci. Każdy pochodził z innego imperium. Ich wspólny grób znajduje się w miejscu, które na mapach oznaczono jako pustkowie.', objectiveText:'Pokonaj 15 Czerwonych Dzików (poziom 10) i przygotuj drogę do grobu.', conclusion:'Na kamieniu grobowym widnieje ostrzeżenie: pieczęci nie stworzono, by zamknąć potwora. Miały powstrzymać coś, co potrafi przybrać ludzką twarz.' }
  ],
  [
    { id:'chronicles-11', chapter:3, title:'Posłaniec trzech barw', giver:'Kapitan Jang', levelRequired:10, requiredKills:15, targetMobId:109, targetMobName:'Czerw. Dzik', rewardExp:94960, rewardYang:600, introduction:'Kapitan Jang otrzymuje trzy rozkazy, każdy z inną pieczęcią imperium. Wszystkie nakazują mu zatrzymać poszukiwania. Jang podejrzewa, że ktoś manipuluje dowództwem.', objectiveText:'Pokonaj 15 Czerwonych Dzików, które blokują drogę posłańców.', conclusion:'Jang postanawia wysłać kopie rozkazów do wszystkich trzech stolic. Ktoś jednak znał ich treść, zanim dotarły do adresatów.' },
    { id:'chronicles-12', chapter:3, title:'Cena milczenia', giver:'Mira, posłanka z pogranicza', levelRequired:12, requiredKills:17, targetMobId:111, targetMobName:'Niedźw. Grizzly', rewardExp:162760, rewardYang:720, introduction:'Mira przyznaje, że jej rodzina od pokoleń pilnowała jednego z kamieni granicznych. Jej matka kazała jej milczeć, nawet jeśli znikną całe osady. Teraz Mira chce przerwać ten łańcuch.', objectiveText:'Pokonaj 17 Niedźwiedzi Grizzly (poziom 15), które zbliżyły się do obozu Miry.', conclusion:'Mira pokazuje rodzinny sygnet. W jego wnętrzu ukryto fragment tej samej mapy, którą znaleziono przy spalonym wozie.' },
    { id:'chronicles-13', chapter:3, title:'Archiwum bez drzwi', giver:'Uczona Nari', levelRequired:14, requiredKills:18, rewardExp:282220, rewardYang:850, introduction:'Nari odkrywa, że fragmenty mapy prowadzą do archiwum, którego nie ma na żadnym planie. Wejście ma otworzyć dopiero połączenie trzech znaków. Każdy z nich znajduje się w innym miejscu pogranicza.', objectiveText:'Pokonaj 18 przeciwników, aby zabezpieczyć wyprawę do archiwum.', conclusion:'W archiwum nie ma ksiąg. Są tylko ściany pokryte imionami ludzi, którzy przez stulecia próbowali ostrzec świat.' },
    { id:'chronicles-14', chapter:3, title:'Prawda o trzech pieczęciach', giver:'Kartograf Iseul', levelRequired:16, requiredKills:20, rewardExp:502770, rewardYang:1050, introduction:'Iseul odczytuje mapę i rozumie, że trzy pieczęcie nie należały do imperiów. Imperia powstały później, wokół miejsc, które miały pozostać zapomniane.', objectiveText:'Pokonaj 20 przeciwników, by umożliwić Iseulowi dokończenie odczytu mapy.', conclusion:'Mapa wskazuje Dolinę Cichych Dzwonów. Według zapisków żaden dzwon nie może tam zabrzmieć po zachodzie słońca.' },
    { id:'chronicles-15', chapter:3, title:'Przysięga bez sztandaru', giver:'Kapitan Jang', levelRequired:18, requiredKills:22, targetMobId:301, targetMobName:'Zaprzys. Żołnierz', rewardExp:720710, rewardYang:1250, introduction:'Jang proponuje zawieszenie sporów między oddziałami. Nie ma zgody dowództwa, więc zbiera ochotników bez sztandarów. To ryzykowna decyzja, która może kosztować go stopień.', objectiveText:'Pokonaj 22 Zaprzysiężonych Żołnierzy (poziom 18), którzy próbują rozbić spotkanie.', conclusion:'Pierwszy raz od wielu lat żołnierze trzech imperiów stoją obok siebie. W oddali rozlega się pojedynczy dźwięk dzwonu.' }
  ],
  [
    { id:'chronicles-16', chapter:4, title:'Dolina, która nie odbija echa', giver:'Wędrowczyni Sora', levelRequired:20, requiredKills:22, targetMobId:302, targetMobName:'Zaprzys. Łucznik', rewardExp:960280, rewardYang:1600, introduction:'Wędrowczyni Sora twierdzi, że w dolinie jej własny głos wracał do niej z opóźnieniem, wypowiadając inne słowa. Zna bezpieczną ścieżkę, ale nie pójdzie nią ponownie bez ochrony.', objectiveText:'Pokonaj 22 Zaprzysiężonych Łuczników (poziom 20) przy wejściu do doliny.', conclusion:'W dolinie nie słychać ptaków ani wiatru. Na ziemi leżą dzwonki z wyciętymi językami.' },
    { id:'chronicles-17', chapter:4, title:'Dzwonnik bez cienia', giver:'Wędrowczyni Sora', levelRequired:22, requiredKills:24, rewardExp:1215700, rewardYang:1900, introduction:'Sora widziała postać niosącą dzwon, lecz nie rzucała ona cienia. Postać nie atakowała. Zapytała tylko, czy pamiętasz swoje pierwsze imię.', objectiveText:'Pokonaj 24 przeciwników w dolinie, zanim zapadnie kolejna noc.', conclusion:'Na kamieniu zostaje ślad dłoni. Jest identyczny z odciskiem znalezionym w archiwum.' },
    { id:'chronicles-18', chapter:4, title:'Imię wymazane z kronik', giver:'Uczona Nari', levelRequired:24, requiredKills:26, targetMobId:391, targetMobName:'Mi-Jung', rewardExp:1427800, rewardYang:2200, introduction:'Nari odnajduje w archiwum miejsce po wyrwanej stronie. Zna tylko początek imienia: Ahn. Reszta została celowo usunięta z każdej kopii kronik.', objectiveText:'Pokonaj 26 Mi-Jung (poziom 23), które wtargnęły do archiwum.', conclusion:'Pełne imię brzmi Ahn-Ryong. Był strażnikiem, który dobrowolnie przeszedł na drugą stronę pieczęci.' },
    { id:'chronicles-19', chapter:4, title:'Zdrada strażnika', giver:'Kapitan Jang', levelRequired:26, requiredKills:28, rewardExp:1659170, rewardYang:2500, introduction:'Jang uważa, że Ahn-Ryong nie był zdrajcą. Według niego strażnik poświęcił się, by zamknąć przejście od środka. Ktoś jednak rozbił pieczęć, próbując go uwolnić.', objectiveText:'Pokonaj 28 przeciwników i zabezpiecz obóz ekspedycji.', conclusion:'W obozie znajdujecie ślady współczesnych poszukiwaczy. Ktoś celowo prowadził ich do doliny.' },
    { id:'chronicles-20', chapter:4, title:'Ten, kto otworzył przejście', giver:'Mira, posłanka z pogranicza', levelRequired:28, requiredKills:30, rewardExp:1920790, rewardYang:2900, introduction:'Mira rozpoznaje sygnet na porzuconym dokumencie. Należał do jej matki. Dokument sugeruje, że ktoś z jej rodziny od lat szukał sposobu na otwarcie przejścia.', objectiveText:'Pokonaj 30 przeciwników i powstrzymaj ekspedycję przed dalszym marszem.', conclusion:'Mira przyznaje, że jej matka zniknęła, gdy była dzieckiem. W dokumencie znalazła jednak świeżą notatkę: „Czekam po drugiej stronie”.' }
  ],
  [
    { id:'chronicles-21', chapter:5, title:'Próg przeklętej świątyni', giver:'Mnich Hyeon', levelRequired:30, requiredKills:1, objectiveType:'collect', targetMobId:191, targetMobName:'Lykos', itemVnum:30070, itemName:'Futro Wilka+', rewardExp:2127730, rewardYang:3500, introduction:'Mnich Hyeon strzegł świątyni przez większość życia. Twierdzi, że przejście otwiera się tylko wtedy, gdy ktoś wypowie imię strażnika i nie zażąda niczego w zamian.', objectiveText:'Pokonaj Lykosa i zdobądź Futro Wilka+ (VNUM 30070).', conclusion:'Drzwi ustępują. Za nimi nie ma potworów, tylko schody prowadzące w głąb góry.' },
    { id:'chronicles-22', chapter:5, title:'Korytarz wspomnień', giver:'Mnich Hyeon', levelRequired:33, requiredKills:1, objectiveType:'collect', targetMobId:192, targetMobName:'Scrofa', itemVnum:30004, itemName:'Ząb Dzika', rewardExp:2448940, rewardYang:3900, introduction:'Na ścianach świątyni pojawiają się obrazy z życia tych, którzy przekroczyli próg. Widzisz własną sylwetkę, choć nigdy wcześniej tu nie byłeś. Hyeon ostrzega, by nie ufać temu, co rozpoznajesz.', objectiveText:'Pokonaj Scrofę i zdobądź Ząb Dzika (VNUM 30004).', conclusion:'Na końcu korytarza leży medalion Miry. Jest ciepły, jakby ktoś trzymał go przed chwilą.' },
    { id:'chronicles-23', chapter:5, title:'Głos zza pieczęci', giver:'Mira, posłanka z pogranicza', levelRequired:36, requiredKills:1, objectiveType:'collect', targetMobId:193, targetMobName:'Bera', itemVnum:30072, itemName:'Niedźwiedzia Skóra+', rewardExp:2831270, rewardYang:4500, introduction:'Z wnętrza medalionu dobiega głos matki Miry. Prosi, by nie rozbijać ostatniej pieczęci. Ahn-Ryong nie jest więźniem — stał się jej częścią.', objectiveText:'Pokonaj Berę i zdobądź Niedźwiedzią Skórę+ (VNUM 30072).', conclusion:'Mira po raz pierwszy od lat słyszy głos matki. Wie już, że nie może jej uwolnić bez ryzyka dla całej krainy.' },
    { id:'chronicles-24', chapter:5, title:'Wybór strażnika', giver:'Mnich Hyeon', levelRequired:40, requiredKills:1, objectiveType:'collect', targetMobId:194, targetMobName:'Tigris', itemVnum:30037, itemName:'Szpon Tygrysa', rewardExp:3263990, rewardYang:5200, introduction:'Hyeon wyjaśnia, że pieczęć może zostać odnowiona, ale potrzebuje świadomego strażnika. Nie musi to być ofiara. Strażnik może wracać do świata, dopóki pamięta, dlaczego złożył przysięgę.', objectiveText:'Pokonaj Tigrisa i zdobądź Szpon Tygrysa (VNUM 30037).', conclusion:'Rytuał odpowiada światłem, lecz ktoś po drugiej stronie próbuje go przerwać. Ahn-Ryong wypowiada twoje imię.' },
    { id:'chronicles-25', chapter:5, title:'Ostatnia noc w świątyni', giver:'Uczona Nari', levelRequired:43, requiredKills:40, targetMobId:2001, targetMobName:'Młody Pająk', rewardExp:3814340, rewardYang:6100, introduction:'Nari odczytuje ostatni fragment kroniki. Ahn-Ryong nie próbował wydostać się z pieczęci. Próbował ostrzec was przed czymś, co podąża za każdym, kto pozna prawdę o przejściu.', objectiveText:'Pokonaj 40 Młodych Pająków (poziom 43), które zalęgły się w świątyni.', conclusion:'Na wschodzie pojawia się światło. Po raz pierwszy od wielu lat dzwony w dolinie odzywają się wszystkie naraz.' }
  ],
  [
    { id:'chronicles-26', chapter:6, title:'Powrót imienia', giver:'Ahn-Ryong, strażnik pieczęci', levelRequired:45, requiredKills:42, targetMobId:2105, targetMobName:'Skorpion Łucznik', rewardExp:4026000, rewardYang:7000, introduction:'Ahn-Ryong ukazuje się w ludzkiej postaci. Nie pamięta twarzy, ale pamięta przysięgę. Prosi, byś pomógł mu odzyskać imię zapisane w trzech kamieniach granicznych.', objectiveText:'Pokonaj 42 Skorpiony Łuczniki (poziom 47), które strzegą kamieni imion.', conclusion:'Trzy kamienie rozbłyskują. Ahn-Ryong odzyskuje wspomnienia, ale wraz z nimi wraca pamięć o tym, co nadchodzi.' },
    { id:'chronicles-27', chapter:6, title:'Cień pod sztandarami', giver:'Kapitan Jang', levelRequired:47, requiredKills:45, targetMobId:631, targetMobName:'Elit. Ork', rewardExp:4258650, rewardYang:7900, introduction:'Jang zauważa, że cień pojawia się teraz pod sztandarami wszystkich imperiów. Nie jest armią. Jest szeptem, który podsyca podejrzenia i zamienia dawnych sojuszników we wrogów.', objectiveText:'Pokonaj 45 Elitarnych Orków (poziom 34), które zagrażają wspólnemu obozowi.', conclusion:'Sztandary pozostają na miejscu. Jang rozumie, że prawdziwym przeciwnikiem nie jest armia, lecz strach.' },
    { id:'chronicles-28', chapter:6, title:'Trzy przysięgi', giver:'Mira, posłanka z pogranicza', levelRequired:49, requiredKills:48, targetMobId:2031, targetMobName:'Młody Trujący Pająk', rewardExp:4511480, rewardYang:9000, introduction:'Mira, Jang i Nari składają trzy różne przysięgi: pamiętać, chronić i mówić prawdę. Potrzebują świadka, który nie należy do żadnego z imperiów.', objectiveText:'Pokonaj 48 Młodych Trujących Pająków (poziom 50) przy miejscu przysiąg.', conclusion:'Przysięgi zostają zapisane w nowej kronice. Po raz pierwszy nie wymazano żadnego imienia.' },
    { id:'chronicles-29', chapter:6, title:'Serce za zasłoną', giver:'Ahn-Ryong, strażnik pieczęci', levelRequired:50, requiredKills:5, targetMobId:691, targetMobName:'Wódz Orków', rewardExp:6950220, rewardYang:10500, introduction:'Za pieczęcią znajduje się serce, które bije w rytmie wszystkich trzech imperiów. Ahn-Ryong twierdzi, że to źródło cienia. Nie można go zniszczyć, nie niszcząc również więzi między ludźmi.', objectiveText:'Pokonaj 5 razy Wodza Orków (poziom 50, boss), który strzeże serca pieczęci. Walcz z nim w zakładce Walka → Bossowie (Polowania na bossów).', conclusion:'Serce nie gaśnie. Zmienia rytm. Ahn-Ryong odkrywa, że cień nie jest wrogiem, lecz odbiciem zapomnianych krzywd.' },
    { id:'chronicles-30', chapter:6, title:'Kronika, która trwa', giver:'Mira, posłanka z pogranicza', levelRequired:50, requiredKills:60, targetMobId:703, targetMobName:'Ezot. Wojownik Arahan', rewardExp:7026980, rewardYang:15000, introduction:'Mira proponuje spisać historię bez zwycięzców i pokonanych. Nie kończy to wszystkich konfliktów, ale daje ludziom wybór, którego wcześniej nie mieli. Prosi cię o ostatni patrol — nie po to, by zabijać, lecz by dać kronikarzom czas.', objectiveText:'Pokonaj 60 Ezoterycznych Wojowników Arahan (poziom 41), aby zapewnić bezpieczeństwo kronikarzom.', conclusion:'Kronika zostaje otwarta dla wszystkich trzech imperiów. Na ostatniej stronie zapisano twoje imię, nie jako wybawcy, lecz jako świadka, który nie odwrócił wzroku. To koniec pierwszej sagi. Kolejne rozdziały czekają poza znanymi granicami.' }
  ],
  [
    { id:'chronicles-31', chapter:7, title:'Echo w górach', giver:'Ahn-Ryong, strażnik pieczęci', levelRequired:59, requiredKills:70, targetMobId:903, targetMobName:'Zarażony Człowiek', rewardExp:9431000, rewardYang:23600, introduction:'Kronika została zapisana, ale Ahn-Ryong nie śpi spokojnie. Serce za zasłoną ucichło, lecz jego echo odbija się od szczytów Góry Sohan. Mieszkańcy górskich osad chorują, a ich oczy żarzą się jak węgle.', objectiveText:'Pokonaj 70 Zarażonych Ludzi na Górze Sohan.', conclusion:'Na skórze zarażonych widnieją te same trzy kręgi przecięte linią, które Mira znalazła przy spalonym wozie. Cień nie zniknął. Zmienił tylko skórę.' },
    { id:'chronicles-32', chapter:7, title:'Popiół w świątyni Hwang', giver:'Uczona Nari', levelRequired:61, requiredKills:75, targetMobId:735, targetMobName:'Elit. Ezot. Egzekutor', rewardExp:9525560, rewardYang:24400, introduction:'Nari porównuje znaki zarazy z zapiskami świątyni Hwang. Ezoteryczni fanatycy od tygodni palą tam kadzidło z popiołu zebranego na granicy. Ktoś uczy ich modlitwy do ognia, który nie grzeje.', objectiveText:'Pokonaj 75 Elitarnych Ezoterycznych Egzekutorów w Świątyni Hwang.', conclusion:'W kadzielnicach znajdujesz łuski — zbyt duże jak na jaszczurkę i zbyt ciepłe jak na kamień. Nari blednie: „To łuska smoka. Żywego”.' },
    { id:'chronicles-33', chapter:7, title:'Włócznie zarazy', giver:'Kapitan Jang', levelRequired:64, requiredKills:80, targetMobId:905, targetMobName:'Zarażony Włócznik', rewardExp:9669170, rewardYang:25600, introduction:'Jang prowadzi oddział przez przełęcz, ale zarażeni włócznicy zastawiają drogi. Walczą zbyt sprawnie jak na chorych. Jang podejrzewa, że ktoś nimi dowodzi.', objectiveText:'Pokonaj 80 Zarażonych Włóczników na Górze Sohan.', conclusion:'Jeden z włóczników przed śmiercią szepcze w języku, którego nie zna nikt z oddziału. Ahn-Ryong rozpoznaje tylko jedno słowo: „Przylądek”.' },
    { id:'chronicles-34', chapter:7, title:'Szlak przez pustynię', giver:'Mira, posłanka z pogranicza', levelRequired:66, requiredKills:85, targetMobId:2131, targetMobName:'Best. Człowiek Skorpion', rewardExp:9766100, rewardYang:26400, introduction:'Mira chce dotrzeć na wschód, zanim zaraza zejdzie z gór. Najkrótsza droga prowadzi przez Pustynię Yongbi, gdzie bestialscy ludzie-skorpiony napadają na karawany niosące lekarstwa.', objectiveText:'Pokonaj 85 Bestialskich Ludzi Skorpionów na Pustyni Yongbi.', conclusion:'Karawana dociera do celu. Kupcy opowiadają o rybakach ze wschodu, którzy widzieli nad morzem ogień płonący bez drewna.' }
  ],
  [
    { id:'chronicles-35', chapter:8, title:'Lód, który pamięta', giver:'Ahn-Ryong, strażnik pieczęci', levelRequired:70, requiredKills:85, targetMobId:1104, targetMobName:'Lodowy Lew', rewardExp:9962910, rewardYang:28000, introduction:'Ahn-Ryong twierdzi, że lód na szczytach Sohan pamięta czasy, gdy smoki latały nad imperiami. Lodowe lwy strzegą jaskini, w której zamarzło wspomnienie pierwszej pieczęci.', objectiveText:'Pokonaj 85 Lodowych Lwów na Górze Sohan.', conclusion:'W jaskini widzisz wizję: trzy smoki i jeden, który odmówił snu. Jego ogień nie był gniewem, lecz głodem.' },
    { id:'chronicles-36', chapter:8, title:'Ogniste ślady', giver:'Kapitan Jang', levelRequired:72, requiredKills:90, targetMobId:2201, targetMobName:'Sługa Walczącego Tygr.', rewardExp:10062790, rewardYang:28800, introduction:'Wizja prowadzi na wschód, przez Ognistą Ziemię. Jang znajduje tam ślady wojska, które nie zostawia ognisk, a mimo to ziemia za nim dymi. Słudzy Walczącego Tygrysa pilnują przełęczy, jakby czekali na rozkaz.', objectiveText:'Pokonaj 90 Sług Walczącego Tygrysa na Ognistej Ziemi.', conclusion:'Przy jednym ze sług znajdujesz rozkaz spisany popiołem: „Otwórzcie drogę do morza, zanim pieczęć się domknie”.' },
    { id:'chronicles-37', chapter:8, title:'Duchy bez ciał', giver:'Uczona Nari', levelRequired:76, requiredKills:95, targetMobId:2202, targetMobName:'Ognisty Duch', rewardExp:10366950, rewardYang:30400, introduction:'Nari bada popiół z rozkazu. To nie jest zwykły popiół, lecz resztki duchów, które spłonęły, zanim zdążyły odejść. Ogniste Duchy krążą nad przełęczą i podsycają płomień pod ziemią.', objectiveText:'Pokonaj 95 Ognistych Duchów na Ognistej Ziemi.', conclusion:'Gdy duchy gasną, ziemia stygnie. Pod skorupą lawy płynie jednak dalej żar — na wschód, w stronę czerwonych drzew.' },
    { id:'chronicles-38', chapter:8, title:'Korzenie w ogniu', giver:'Ahn-Ryong, strażnik pieczęci', levelRequired:79, requiredKills:100, targetMobId:2311, targetMobName:'Czerw. Duch Drzewa', rewardExp:10671860, rewardYang:31600, introduction:'Ahn-Ryong rozpoznaje kierunek: Czerwony Las. Dawniej strzegł go krąg starych drzew, dziś ich duchy płoną i atakują każdego, kto zbliży się do korzeni.', objectiveText:'Pokonaj 100 Czerwonych Duchów Drzew w Czerwonym Lesie.', conclusion:'Najstarsze drzewo przemawia słabym szeptem: „Ogień przyszedł od dołu. Ktoś otworzył mu drogę”.' },
    { id:'chronicles-39', chapter:8, title:'Czerwony Las', giver:'Uczona Nari', levelRequired:83, requiredKills:105, targetMobId:2313, targetMobName:'Czerwona Driada', rewardExp:11078400, rewardYang:33200, introduction:'Drzewa Czerwonego Lasu zrzucają liście w środku lata. Driady, dawniej opiekunki lasu, płoną od środka. Nari chce zrozumieć, skąd bierze się ogień w korzeniach.', objectiveText:'Pokonaj 105 Czerwonych Driad w Czerwonym Lesie.', conclusion:'Korzenie najstarszego drzewa sięgają w głąb ziemi, do katakumb. Ciepło płynie stamtąd jak krew w żyłach.' }
  ],
  [
    { id:'chronicles-40', chapter:9, title:'Wrota katakumb', giver:'Kapitan Jang', levelRequired:85, requiredKills:105, targetMobId:2501, targetMobName:'Piekielna Meduza', rewardExp:11281680, rewardYang:34000, introduction:'Korzenie prowadzą do wrót Piekielnych Katakumb. Przy wejściu kłębią się Piekielne Meduzy, zatruwając powietrze, zanim ktokolwiek zdąży zejść w dół.', objectiveText:'Pokonaj 105 Piekielnych Meduz u wrót Piekielnych Katakumb.', conclusion:'Wrota stoją otworem. Ciepło bije z dołu jak z paleniska kowala.' },
    { id:'chronicles-41', chapter:9, title:'Zejście do katakumb', giver:'Kapitan Jang', levelRequired:87, requiredKills:110, targetMobId:2509, targetMobName:'Piekielny Strzelec', rewardExp:11484960, rewardYang:34800, introduction:'Jang nie lubi podziemi, ale prowadzi oddział do Piekielnych Katakumb. Strzelcy piekła trzymają korytarze, jakby czegoś pilnowali.', objectiveText:'Pokonaj 110 Piekielnych Strzelców w Piekielnych Katakumbach.', conclusion:'Na ścianach korytarzy widnieją mapy wybrzeża. Ktoś planował tu drogę dla ognia — z głębi ziemi aż do morza.' },
    { id:'chronicles-42', chapter:9, title:'Rozkazy z ciemności', giver:'Mira, posłanka z pogranicza', levelRequired:89, requiredKills:84, targetMobId:2512, targetMobName:'Piekielny Major', rewardExp:11688230, rewardYang:35600, introduction:'Mira znajduje rozkazy pisane popiołem. Piekielni majorowie przekazują je dalej, do wygnańców w lodowych grotach. Każdy rozkaz kończy się tym samym znakiem: smoczym okiem.', objectiveText:'Pokonaj 84 Piekielnych Majorów w Piekielnych Katakumbach.', conclusion:'Ostatni rozkaz nie jest wiadomością, lecz obietnicą: „Gdy ogień wróci, wygnani odzyskają imię”.' },
    { id:'chronicles-43', chapter:9, title:'Generałowie bez imion', giver:'Ahn-Ryong, strażnik pieczęci', levelRequired:92, requiredKills:51, targetMobId:2514, targetMobName:'Piekielny Generał', rewardExp:11993130, rewardYang:36800, introduction:'Ahn-Ryong rozumie obietnicę. Cień kusi tych, którym odebrano imię — tak jak kiedyś jemu. Piekielni generałowie są pierwszymi, którzy przyjęli tę ofertę.', objectiveText:'Pokonaj 51 Piekielnych Generałów w Piekielnych Katakumbach.', conclusion:'Ahn-Ryong milczy długo. „Gdyby nie ty, byłbym jednym z nich”. Kolejny krok prowadzi do wygnańców Setaou.' }
  ],
  [
    { id:'chronicles-44', chapter:10, title:'Grota Wygnańców', giver:'Uczona Nari', levelRequired:95, requiredKills:88, targetMobId:2402, targetMobName:'Łowca Setaou', rewardExp:12298050, rewardYang:38000, introduction:'Setaou to lud wygnany przed wiekami. Nari wierzy, że nie wszyscy służą cieniowi, ale łowcy Setaou atakują każdego, kto zbliża się do groty.', objectiveText:'Pokonaj 88 Łowców Setaou w Grocie Wygnańców.', conclusion:'Ranny łowca prosi o wodę zamiast o litość. Mówi, że ich przywódcy obiecano powrót na wybrzeże — na Przylądek Smoczego Ognia.' },
    { id:'chronicles-45', chapter:10, title:'Mur z lodu', giver:'Kapitan Jang', levelRequired:97, requiredKills:53, targetMobId:2411, targetMobName:'Żołnierz Setaou', rewardExp:12501320, rewardYang:38800, introduction:'Żołnierze Setaou budują w grocie lodowy mur, za którym przygotowują wyprawę na wschód. Jang chce ją zatrzymać, zanim wygnańcy wypłyną na morze.', objectiveText:'Pokonaj 53 Żołnierzy Setaou w Grocie Wygnańców.', conclusion:'Mur pęka. Za nim stoją łodzie gotowe do drogi i mapy z zaznaczonym portem Admirała Angmura.' },
    { id:'chronicles-46', chapter:10, title:'Ostatnia strzała', giver:'Mira, posłanka z pogranicza', levelRequired:99, requiredKills:58, targetMobId:2412, targetMobName:'Łucznik Setaou', rewardExp:12704590, rewardYang:39600, introduction:'Łucznicy Setaou osłaniają odwrót swoich przywódców. Mira prosi, by nie zabijać tych, którzy się poddadzą — kronika ma pamiętać również ich.', objectiveText:'Pokonaj 58 Łuczników Setaou w Grocie Wygnańców.', conclusion:'Część wygnańców składa broń. Ich starszy przekazuje ci list do Admirała Angmura: „Nie płyńcie za ogniem. On nie zwraca imion, tylko je pali”.' }
  ],
  [
    { id:'chronicles-47', chapter:11, title:'Port w ogniu', giver:'Admirał Angmur', levelRequired:101, requiredKills:127, targetMobId:3001, targetMobName:'Gnoll Wojownik', rewardExp:12907870, rewardYang:40400, introduction:'Admirał Angmur strzeże ostatniego portu na Przylądku Smoczego Ognia. Gnolle wychodzą z wydm każdej nocy, a ich ślepia płoną tym samym światłem, co oczy zarażonych z Sohan.', objectiveText:'Pokonaj 127 Gnolli Wojowników na Przylądku Smoczego Ognia.', conclusion:'Angmur czyta list wygnańców i kiwa głową. „Ogień ma imię. Na tej ziemi nazywają go Martyaxwar”.' },
    { id:'chronicles-48', chapter:11, title:'Kaci z wydm', giver:'Admirał Angmur', levelRequired:105, requiredKills:24, targetMobId:3204, targetMobName:'Mantykora Kat', rewardExp:13314420, rewardYang:42000, introduction:'Mantykory polują na rybaków, a ich kaci zbierają ofiary dla czegoś ukrytego w głębi przylądka. Angmur potrzebuje czystego wybrzeża, by flota mogła wypłynąć.', objectiveText:'Pokonaj 24 Mantykor Katów na Przylądku Smoczego Ognia.', conclusion:'Rybacy wracają na brzeg. Ich sieci wyciągają z morza łuski, takie same jak te ze świątyni Hwang.' },
    { id:'chronicles-49', chapter:11, title:'Czarny Generał', giver:'Kapitan Jang', levelRequired:108, requiredKills:12, targetMobId:3505, targetMobName:'Czarny Generał', rewardExp:13619320, rewardYang:43200, introduction:'Amazońskie wojowniczki strzegą przejścia do serca przylądka. Ich czarni generałowie przysięgli ogniowi wierność w zamian za nieśmiertelność. Jang staje do walki u twego boku.', objectiveText:'Pokonaj 12 Czarnych Generałów na Przylądku Smoczego Ognia.', conclusion:'Ostatni generał przed śmiercią się uśmiecha. „Ogień nie umiera. On tylko czeka na nowego strażnika”.' },
    { id:'chronicles-50', chapter:11, title:'Władca gnolli', giver:'Admirał Angmur', levelRequired:110, requiredKills:5, targetMobId:3090, targetMobName:'Gnoll Lord', rewardExp:13822600, rewardYang:44000, introduction:'Gnoll Lord zjednoczył plemiona wydm pod sztandarem ognia. Dopóki żyje, gnolle nie przestaną napadać na port. Angmur prosi o pojedynki, które złamią wiarę jego wojowników.', objectiveText:'Pokonaj Gnolla Lorda 5 razy.', conclusion:'Plemiona gnolli rozpraszają się po wydmach. Droga do serca przylądka stoi otworem.' },
    { id:'chronicles-51', chapter:11, title:'Straż serca', giver:'Uczona Nari', levelRequired:113, requiredKills:12, targetMobId:3205, targetMobName:'Generał Kor', rewardExp:14127510, rewardYang:45200, introduction:'Nari odczytuje ostatnie znaki: ogień śpi pod przylądkiem, a jego strażnikiem jest Generał Kor ze swoją mantykorzą gwardią. Każdy z nich nosi w sobie iskrę, która budzi Martyaxwara.', objectiveText:'Pokonaj 12 Generałów Kor na Przylądku Smoczego Ognia.', conclusion:'Iskry gasną jedna po drugiej. Ziemia pod stopami drży. Martyaxwar wie, że nadchodzisz.' },
    { id:'chronicles-52', chapter:11, title:'Kronika ognia', giver:'Ahn-Ryong, strażnik pieczęci', levelRequired:116, requiredKills:5, targetMobId:3291, targetMobName:'Martyaxwar', rewardExp:14432420, rewardYang:46400, introduction:'Ahn-Ryong staje przed ostatnią pieczęcią. Martyaxwar nie jest smokiem, lecz tym, co zostało z jego głodu. Strażnik prosi, byś zakończył to, czego on nie zdołał zakończyć przed wiekami.', objectiveText:'Pokonaj Martyaxwara 5 razy.', conclusion:'Ogień gaśnie, a morze przy przylądku po raz pierwszy od stuleci jest chłodne. Mira dopisuje do kroniki drugą część — o tym, że cień można pokonać tylko wtedy, gdy ktoś pamięta, kim był.' }
  ],
  [
    { id:'chronicles-53', chapter:12, title:'Grzmot po ogniu', giver:'Admirał Angmur', levelRequired:120, requiredKills:100, targetMobId:3703, targetMobName:'Gigant Mag', rewardExp:12404000, rewardYang:47600, introduction:'Martyaxwar zgasł, lecz tej samej nocy nad Górami Grzmotu rozbłysły pioruny bez chmur. Admirał Angmur otwiera dla ciebie teleport z Przylądka. Magowie gigantów odprawiają na przełęczach obrzędy, jakby czekali, aż ktoś przyniesie im wieść o upadku ognia.', objectiveText:'Pokonaj 100 Gigantów Magów (poziom 103) w Górach Grzmotu.', conclusion:'Przy jednym z magów znajdujesz rozkaz pisany popiołem, tym samym co w Piekielnych Katakumbach. Tym razem podpisu brak — jest tylko odcisk smoczego szponu.' },
    { id:'chronicles-54', chapter:12, title:'Jedno oko, wiele lat', giver:'Ahn-Ryong, strażnik pieczęci', levelRequired:120, requiredKills:3, targetMobId:3191, targetMobName:'Polifem', rewardExp:12404000, rewardYang:48800, introduction:'Ahn-Ryong rozpoznaje szpon z rozkazu. W wizji z lodowej jaskini widziałeś trzy smoki i jednego, który odmówił snu. Martyaxwar był tylko jego głodem — a głód rozdzielił się, zanim zgasł. Polifem, cyklop z Gór Grzmotu, strzeże drogi, którą uciekła jego część.', objectiveText:'Pokonaj Polifema 3 razy. Walcz z nim w zakładce Walka → Bossowie (Polowania na bossów).', conclusion:'Cyklop pada, a z jego jaskini bije chłód i żar jednocześnie. Ahn-Ryong blednie: „Głód smoka rozdarł się na dwa. Jedna połowa płonie, druga zamarza”.' },
    { id:'chronicles-55', chapter:12, title:'Wódz bez plemienia', giver:'Kapitan Jang', levelRequired:120, requiredKills:3, targetMobId:3596, targetMobName:'Brutalny Czerwony Wódz', rewardExp:12404000, rewardYang:50000, introduction:'Jang dowiaduje się, że ocalałe amazońskie wojowniczki z Przylądka uciekły w Góry Grzmotu. Prowadzi je Brutalny Czerwony Wódz, który obiecuje im nową nieśmiertelność w zamian za krew obcych.', objectiveText:'Pokonaj Brutalnego Czerwonego Wodza 3 razy. Walcz z nim w zakładce Walka → Bossowie (Polowania na bossów).', conclusion:'Bez wodza wojowniczki składają broń. Jedna z nich mówi o kamiennym zboczu, gdzie ogry od tygodni nie śpią, wpatrzone w ogień na horyzoncie.' }
  ],
  [
    { id:'chronicles-56', chapter:13, title:'Ogry z klifu', giver:'Uczona Nari', levelRequired:120, requiredKills:100, targetMobId:3803, targetMobName:'Ogr Bojowy', rewardExp:12404000, rewardYang:51200, introduction:'Z Gór Grzmotu prowadzi teleport na Zbocze Gautama. Nari chce zbadać ołtarze ogrów, ale bojowe ogry pilnują każdej ścieżki. Ich zbroje są ciepłe w dotyku, choć zbocze skuwa szron.', objectiveText:'Pokonaj 100 Ogrów Bojowych (poziom 101) na Zboczu Gautama.', conclusion:'Na ołtarzach Nari odczytuje dwa imiona wyryte obok siebie: jedno w lodzie, drugie w żużlu. Nemere i Razador.' },
    { id:'chronicles-57', chapter:13, title:'Ogr, który nie spał', giver:'Uczona Nari', levelRequired:120, requiredKills:3, targetMobId:3891, targetMobName:'Ogr Maximus', rewardExp:12404000, rewardYang:52400, introduction:'Ogr Maximus od tygodni nie zmrużył oka. Nari uważa, że to on podsyca ołtarze i odprawia obrzęd, który budzi dwa smoki naraz. Dopóki stoi, ogień i lód będą się wzmacniać.', objectiveText:'Pokonaj Ogra Maximusa 3 razy. Walcz z nim w zakładce Walka → Bossowie (Polowania na bossów).', conclusion:'Ołtarze gasną jeden po drugim. W ciszy słychać szum morza od strony Nefrytowej Zatoki — i dźwięk, którego Nari nie potrafi nazwać.' },
    { id:'chronicles-58', chapter:13, title:'Władca zatoki', giver:'Admirał Angmur', levelRequired:120, requiredKills:3, targetMobId:3491, targetMobName:'Tryton', rewardExp:12404000, rewardYang:53600, introduction:'Angmur wraca z wieścią z Nefrytowej Zatoki: Tryton zatopił dwa statki z lekarstwami dla Sohan. Mira prosi, by otworzyć morze, zanim zaraza z gór wróci razem z mrozem.', objectiveText:'Pokonaj Trytona 3 razy. Walcz z nim w zakładce Walka → Bossowie (Polowania na bossów).', conclusion:'Statki docierają na wybrzeże. Marynarze opowiadają, że Góra Sohan pokryła się lodem w środku lata, a nad Ognistą Ziemią niebo płonie każdej nocy.' }
  ],
  [
    { id:'chronicles-59', chapter:14, title:'Strażnica lodu', giver:'Ahn-Ryong, strażnik pieczęci', levelRequired:120, requiredKills:5, targetMobId:6191, targetMobName:'Nemere', rewardExp:12404000, rewardYang:55000, introduction:'Lód z wizji wrócił. Z Góry Sohan prowadzi droga do Strażnicy Nemere, gdzie przebudził się lodowy smok. Ahn-Ryong wie, że to połowa głodu Martyaxwara: chłód, który nie zabija od razu, lecz odbiera pamięć.', objectiveText:'Pokonaj Nemere 5 razy. Walcz z nim w zakładce Walka → Bossowie (Polowania na bossów).', conclusion:'Lód na Sohan pęka, a zarażeni z gór po raz pierwszy od miesięcy przypominają sobie własne imiona. Zostaje już tylko ogień.' },
    { id:'chronicles-60', chapter:14, title:'Twierdza Czerwonego Smoka', giver:'Mira, posłanka z pogranicza', levelRequired:120, requiredKills:5, targetMobId:6091, targetMobName:'Razador', rewardExp:12404000, rewardYang:60000, introduction:'Ostatnia połowa głodu ukryła się w Twierdzy Czerwonego Smoka, do której prowadzi droga z Ognistej Ziemi. Mira, Jang, Nari, Angmur i Ahn-Ryong stają przy bramie. Mira zabiera kronikę — chce zapisać zakończenie, zamiast je wyobrażać.', objectiveText:'Pokonaj Razadora 5 razy. Walcz z nim w zakładce Walka → Bossowie (Polowania na bossów).', conclusion:'Razador pada, a jego żar nie przenosi się już na nikogo. Ahn-Ryong zdejmuje przysięgę strażnika — po raz pierwszy od stuleci nie musi pilnować żadnej pieczęci. Mira zamyka trzecią część kroniki: o tym, że głodu nie da się pokonać mieczem, tylko pamięcią tych, którzy go powstrzymali.' }
  ]
];

export const STORY_QUESTS: readonly StoryQuest[] = chapters.flat().map(quest => ({
  ...quest,
  chapterTitle: chapterTitles[quest.chapter - 1]
}));

/** Sagi kroniki: rozdziały każdej części (do dziennika w interfejsie). */
export const STORY_SAGAS = [
  { id: 'saga-1', title: 'Saga I — Kroniki Trzech Imperiów', chapters: [1, 2, 3, 4, 5, 6] },
  { id: 'saga-2', title: 'Saga II — Smocze Ognie', chapters: [7, 8, 9, 10, 11] },
  { id: 'saga-3', title: 'Saga III — Smocze Przebudzenie', chapters: [12, 13, 14] }
] as const;

/** Numery wszystkich rozdziałów w kolejności. */
export const STORY_CHAPTERS: readonly number[] = [...new Set(STORY_QUESTS.map(quest => quest.chapter))].sort((a, b) => a - b);

export const STORY_EPILOGUE = 'Po upadku Razadora i Nemere głód smoka nie ma już dokąd uciec. Kronika trzech sag jest zamknięta, a jej świadkowie wracają do swoich imperiów. Bossowie i Smocze Sanktuarium Beran-Setaou wciąż czekają na tych, którzy chcą sprawdzić swoje siły.';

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
