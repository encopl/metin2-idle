# Stones Chronicles — status projektu

> Gra nosiła wcześniej roboczą nazwę „Metin2 Idle”. Starsze wpisy poniżej zachowują dawną nazwę jako zapis historyczny.

Stan na: 2026-12-19 (Stage 12)

## Stage 12 — UI/UX Overhaul (19.12.2026)

Raport: `docs/stage-12-ui-ux-overhaul-2026-12.md`. Dolny pasek 6 zakładek (Pulpit, Postać, Ekwipunek, Walka, NPC, Więcej),
Pulpit z powiadomieniami prowadzącymi do akcji, pasek statusu, sekcje w zakładkach. Mechanika, balans i zapis bez zmian.
Testy: 904 → 916. Decyzje U-12-1, U-12-2, U-12-3 zaakceptowane przez właściciela. Otwarte: checklista iPhone (safe area, PWA).

Repozytorium: https://github.com/encopl/metin2-idle

## Stage 11 — Endgame Validation & Player Experience (19.12.2026)

Raport: `docs/stage-11-endgame-validation-2026-12.md`, symulacje: `docs/sim/stage11-endgame-validation.md`, narzędzie: `scripts/stage11-audit.ts`.

- Naprawione: osiągnięcia ze spełnionym warunkiem w starym zapisie (poziom 120, 52/60 misji) są od razu do odebrania;
  komunikat odbioru podaje faktyczne nagrody; pytanie o próg 90% tylko przed faktyczną walką i z zapasem mikstur;
  przerabianie odporne na uszkodzone saldo; „Co dalej?” przypomina o nagrodach osiągnięć i wskazuje kowali Przylądka.
- Audyt (SYMULACJA): bossowie +7 @90% 84%, +9 96% (103–110: 83% / 99%); domyślne 50%: 41% / 82%. Ekonomia 120 spójna
  (pełny gear ≈ 105 mln Yang). Ekwipunek zamknięty audytem. Osiągnięcia jednorazowe.
- Testy: 880 → 901 (61 plików).
- D-11-1 (decyzja właściciela, wdrożone): osiągnięcia „Weteran Przylądka” (poz. 90) i „Pogromca smoczych ziem” (poz. 105)
  z nagrodami głównie materiałowymi (razem 0,75 mln Yang, materiały na jedno przerobienie biżuterii). Testy: 904.
  Otwarte: checklista iPhone.

## Stage 10 — Endgame Polish & Progression Integrity (19.12.2026)

Raport: `docs/stage-10-endgame-integrity-2026-12.md`, symulacje: `docs/sim/stage10-*.md`.

- Poziom 120: dziennik walki, bossów, misji i wypraw, bilans sesji, ranking polowań, „Co dalej?”, kampania, zlecenia,
  osiągnięcia, Wieża i podgląd wyprawy nie pokazują już nienaliczanego EXP („EXP: poziom maksymalny”). Ranking polowań
  na 120 sortuje według Yang. Cel długoterminowy na 120 kieruje do Sagi III i systemów endgame.
- Import zapisu: EXP = 0 na poziomie ≥ 120 (poziom zachowany).
- Audyt: 60 misji bez błędów; ekwipunek — luka tylko w biżuterii 85–100 (brak źródła); bossowie +7 @90%: 82%,
  @50% (domyślny suwak): 38%; regresja 1–120 bez zmian.
- Testy: 858 → 871 (59 plików). Otwarte decyzje: D-10-0 … D-10-3.
- Decyzje właściciela po Stage 10 (wdrożone): D-10-0 pytanie o próg 90% przed walką z bossem; D-10-1 nagrody Przylądka
  dla zapisów 121+; D-10-2 osiągnięcia Sagi II/III i poz. 120; D-10-3 przerabianie biżuterii Z Niebiańskich Łez → 85–100
  u Angmura. Testy: 879 (60 plików). D-10-4: bossowie 103–110 przekalibrowani z nową biżuterią (+7 @90%: 83%).

## Zasady pracy

- Nie dopisywać fikcyjnych danych źródłowych ani nie przedstawiać autorskiego balansu Idle jako oficjalnej mechaniki Gameforge.
- Zachowywać zgodność ze starszymi zapisami postaci i dodawać testy migracji/regresji przy zmianach silnika.
- Po każdej zmianie uruchamiać workflow `Build and type-check`; nie oznaczać pracy jako zakończonej bez potwierdzonego sukcesu.
- Przed zmianami ekonomii EXP/Yang weryfikować jakość źródła i anomalia w danych.

## Zaimplementowane obszary

### Walka i potwory
- Lista bossów pokazuje jawnie nagrodę za zwycięstwo w Yang i EXP z rekordu źródłowego `mob_proto`, aby można było porównać nagrody przed rozpoczęciem walki.
- Walka z celami z `mob_proto`, obsługa typów ataku, regeneracji HP, odporności broni, żywiołów i ras.
- Bonusy rasowe oraz żywioły są przypisywane zwykłym potworom i bossom.
- Bonus `APPLY_ATTBONUS_MONSTER` łączy się z bonusem konkretnej rasy; bonus obrażeń ma limit 100%.
- Odporności żywiołów gracza są uwzględniane w walce z mobami i bossami; limit po stronie gracza 75%.
- Obsługa krytyków, przebić obrony, trucizny, ogłuszenia, spowolnienia, blokowania i uniku.
- Bonusy Onyksu `BLOCK` i `DODGE` są uwzględnione w obronie przed atakami wręcz/dystansowymi; są testy dla mobów i bossów.
- Naprawiono stosowanie enchantów krytyka/przebicia przez zwykłe potwory niezależnie od typu ataku.
- Dane bossów i ich drop są łączone po dokładnym VNUM; regeneracja i enchanty pochodzą z prototypu.
- Flagi AI bossów są przenoszone z `mob_proto`; cele `COWARD` (uciekające) nie mogą być farmione jako stacjonarne walki solo, a starsze aktywne walki z nimi są zamykane bez nagrody. Boss z atakiem 0 nie zadaje sztucznego minimalnego obrażenia.
- Pirat Tanaka (VNUM 5001) ma flagę `COWARD` w źródłowym `mob_proto`, więc nie jest dostępny jako normalny boss do farmienia; nie należy traktować jego rekordowych 50 000 Yang jako standardowej puli farmy.
- Beran-Setaou (VNUM 2493) pozostaje pełnoprawnym bossem endgame: źródłowe 5 000 000 PŻ, 739 obrony i 29 250 000 Yang są zachowane. Test potwierdza, że bonusy z wyposażonej broni, kostiumu/fryzury, Wyglądu Łowcy i aktywnego kompana sumują się w walce z nim. Sloty kostiumu i fryzury są odrębne. Osobny wybór nakładki na broń jest już zaimplementowany jako kosmetyczny system Idle; nie jest to slot ekwipunku źródłowego item_proto. Balans Idle ustawia dla niego 900 bazowych trafień zamiast standardowych 180; mocniejszy ekwipunek, kostium/fryzura z prawdziwymi APPLY, Wygląd Łowcy i aktywny kompan skracają walkę przez normalne bonusy obrażeń. To jawna reguła balansu Idle, nie zmiana danych źródłowych.

### Odzyskiwanie i zapisy
- Import zapisów: `normalizeCharacter` zachowuje teraz postęp sagi, decyzje fabularne, zadania poboczne, kampanię, aktywne/ukończone kontrakty polowania oraz stany osiągnięć; stare lub niekompletne zapisy otrzymują bezpieczne wartości domyślne. Dodano testy regresji i ograniczenia danych wejściowych.
- Symulacja offline i watermark czasu symulacji.
- Starsze cele polowania są odświeżane z aktualnego `mob_proto` przed dalszą symulacją: statystyki, rasa, żywioł, typ ataku, odporności, enchanty, regeneracja i drop.
- Odświeżanie celu nie resetuje postępu walki; HP przeciwnika jest ograniczane do nowego maksymalnego HP.
- Starsze zapisy są filtrowane z wyłączonych przedmiotów.

### Smocza Alchemia
- Sześć typów kamieni, pięć klas, pięć stopni/czystości oraz poziomy siły z dekodowaniem zakresów VNUM `ITEM_DS`.
- Dodatkowe pule bonusów `AdditionalApplys` dla wszystkich typów kamieni; liczba losowanych bonusów uwzględnia teraz `basis + add_min/add_max` z `ApplyNumSettings` (jakość 0–3). Jakość legendarna zachowuje jawnie autorską regułę pełnego zestawu bonusów Idle.
- Bonusy są zachowywane podczas ulepszania klasy, stopnia, siły i dzielenia stosów. Testy obejmują dolne/górne granice liczby bonusów i brak duplikatów.
- Odłamki Smoczego Kamienia VNUM 30270 są automatycznie wymieniane na Cor Draconis VNUM 50255 po zebraniu pełnych pakietów po 10 sztuk.
- Brak limitu dobowego i minimalnego poziomu; liczniki historyczne są zachowane tylko dla zgodności starych zapisów.
- Konwersja obsługuje stare wygasłe wpisy odłamków i nie usuwa niezwiązanych przedmiotów.

### Drop i przedmioty
- Księga Zapomnienia i Opaska Zapomnienia są wyłączone z katalogu, dropów mobów/bossów i migracji zapisów.
- Dropy `drop`, `kill` i `limit` są walidowane względem `item_proto`; boss drop jest łączony po dokładnym VNUM.
- Pula szkatułki Umarłego Rozpruwacza ma walidację dokładnego VNUM i nazwy nagrody; niezgodny rekord jest pomijany. Brakujące 14 z 60 nagród jest jawnie odnotowane, a ich import wymaga wiarygodnego prototypu.
- Zwoje ulepszania są rozpoznawane po danych prototypu, nie po nazwie.
- Źródło dropu zwoju „metin” jest ustalane po nazwie celu zaczynającej się od „Metin ” (`isMetinStoneName`). Wcześniejszy zapis `/^metin\\b/i` nigdy nie pasował, więc kamienie Metin były liczone jak zwykłe potwory.
- Zwój Błogosławieństwa, Magiczny Kamień i pozostałe obsługiwane zwoje mają osobne reguły porażki.
- Nagrody wypraw mają test zgodności VNUM/nazw z `item_proto`.

### Osiągnięcia i nagrody
- Katalog osiągnięć obejmuje obecnie 72 cele (w tym 46 progów zwycięstw bossowych): walkę (1/100/500/1000/5000 pokonanych przeciwników), poziomy (10/25/30/40/50/60/75), sagę, zadania poboczne, kampanię, kontrakty łowieckie, sekretny epilog oraz indywidualne kamienie milowe zwycięstw bossowych.
- Kamienie milowe walki 500 i 5000 oraz poziomów 10, 40 i 60 mają nagrody przedmiotowe; testy regresji sprawdzają progi odblokowania i wybrane zestawy nagród.
- Nagrody obsługują EXP, Yang, przedmioty oraz wybór broni klasowej na poziomach 30 i 75. Nowe osiągnięcia bossowe mają autorskie nagrody EXP/Yang; progi 10 zwycięstw odblokowują kosmetyczne nakładki na broń, bez APPLY i wpływu na walkę.
- Odbiór pojedynczy i zbiorczy rozdziela stan wypłaty EXP/Yang od stanu wypłaty przedmiotów, aby starsze zapisy mogły odebrać nowe przedmioty bez podwójnego przyznania waluty.
- Walidatory builda sprawdzają wszystkie warianty broni osiągnięć względem item_proto (VNUM, nazwa, typ, poziom i ograniczenia klasowe) oraz wszystkie pozycje w blokach nagród przedmiotowych.
- Kontrola katalogu: 14 opcji broni zgodnych z item_proto; wszystkie 40 wystąpień nagród przedmiotowych mają zgodny VNUM, nazwę i typ w item_proto.

- Osiągnięcia bossowe są powiązane z konkretnymi VNUM-ami z `mob_proto` i katalogu bossów. Dla siedmiu dodatkowych bossów dodano progi 1 i 10 zwycięstw; próg 10 odblokowuje indywidualną kosmetyczną nakładkę. Nazwy, ID i rangi są walidowane w buildzie. EXP/Yang i kosmetyki są autorską progresją Metin2 Idle, a nie oficjalnymi dropami Gameforge.

### Wieża Demonów
- Osiągnięcia runów Wieży (1/10/25) i Umarłego Rozpruwacza (1/10/25) są podpięte do właściwych liczników; wspólny resolver postępu jest używany także przez ekran osiągnięć, aby nie pokazywać licznika kontraktów polowania. Test regresji pokrywa oba liczniki.
- Dodano autorski, zapisywany run Wieży Demonów (parter i osiem pięter). Wejście od poziomu 40; po pokonaniu Elit. Króla i skorzystaniu z kowala do przejścia na piętra powyżej wymagany jest poziom 75 (źródłowa reguła dostępu do dalszej części DT).
- Etapy: parter z Metinem Twardości; pierwsze piętro z demonami; drugie piętro z Królem Demonów (1091); trzecie z Metinem Diabła i Metinem Upadku; czwarte z pięcioma Kamieniami Otwarcia; piąte z Elit. Królem Demonów (1092) i kowalem; szóste z Metinami Śmierci i Morderstwa; siódme z Mapą Wieży Zin-Sa-Gui i Kluczem Zin-Bong-In; ósme z Umarłym Rozpruwaczem (1093).
- Każdy przeciwnik jest rozstrzygany przez istniejący silnik walki Idle, a nie przez natychmiastowe przyznanie nagrody: wykorzystuje PŻ, atak, obronę, szybkość, aktywne umiejętności, odporności, regenerację, efekty statusu i dropy z mob_proto. Symulacja zatrzymuje się po pierwszym zabiciu celu, aby nie farmić go wielokrotnie jednym kliknięciem; po walce cel wraca do normalnego treningowego przeciwnika. Postęp piętra, bossowe zwycięstwa i nagroda Rozpruwacza są zapisywane. Wszystkie moby, metiny i bossowie etapów są walidowani względem lokalnego proto_mobs.json. Limit pojedynczej symulacji walki wynosi 30 minut czasu gry.
- Zadania przedmiotowe pięter korzystają z potwierdzonych w lokalnym `item_proto` VNUM-ów: Kamień Otwarcia 50084, Mapa Wieży Zin-Sa-Gui 30302 i Klucz Zin-Bong-In 30304. Każdy z pięciu Brutalnych Demonicznych Łuczników daje jeden Kamień Otwarcia; komplet pięciu jest zużywany przy przejściu na piętro Elit. Króla. Metin Morderstwa daje Mapę Zin-Sa-Gui, która jest wymagana do walki z Nieśmiałym Duchem; po zwycięstwie mapa jest zużywana, a postać otrzymuje Klucz Zin-Bong-In. Klucz jest wymagany do rozpoczęcia walki z Umarłym Rozpruwaczem i zużywany po zwycięstwie. Przyznawanie tych przedmiotów jest deterministyczną regułą zadania w Idle, a nie deklaracją oficjalnych szans dropu Gameforge.
- Po Elit. Królu Demonów pojawia się jeden losowy kowal: Jubiler, Brońmistrz lub Płatnerz. Można wykonać jedną próbę ulepszenia na run, bez materiałów. Premia to +10 punktów procentowych szansy. Tabela bazowa i koszt Yang są autorskim balansem Idle, ponieważ nie ma zweryfikowanego refine_proto; koszt wynosi 1 000 × (poziom ulepszenia + 1)². Nieudana próba niszczy przedmiot i pobiera Yang.
- Umarły Rozpruwacz daje Szkat. Umarłego Rozpruw. (VNUM 50082), potwierdzoną w lokalnym `item_proto` jako `ITEM_GIFTBOX`. Lokalna tabela dropu przypisuje ją bossowi 1093 jako wpis `limit` z `chanceRaw: 100`; osobny wpis dropu wskazuje Zasuszoną Głowę (30319). Skrzynia jest zapisywana jako źródłowy przedmiot `server-proto`, a nie autorska pozycja bez VNUM. Otwieranie jest dostępne z ekwipunku; losuje jeden przedmiot spośród 60 pozycji wykazu Metin2Alerts. Lokalny item_proto potwierdza 46 nagród; 13 kolejnych ma VNUM zewnętrznie potwierdzony, lecz brak ich lokalnych prototypów, a dla jednego VNUM nie znaleziono wystarczającego potwierdzenia. W grze losowane są tylko rekordy z dokładnie zgodną parą VNUM/nazwa w lokalnym item_proto. Przy walce w Wieży gwarantowany drop z grupy `limit` jest wykrywany, więc awaryjna nagroda Wieży nie dubluje skrzyni. Pozostałe wagi są normalizowane do pełnej puli — wynikowe procenty są balansem zastępczym Idle, a nie oficjalnymi szansami. Walidator builda sprawdza pełną listę 60 nazw, wagi oraz zgodność dostępnych prototypów.
- Osiągnięcia: ukończenie Wieży (1/10/25 runów) oraz Umarły Rozpruwacz (1/10/25 zwycięstw). Nagrody EXP/Yang są autorską progresją Idle, nie oficjalnymi dropami.

### Rozwój postaci i systemy poboczne
- **Sloty kosmetyczne są już zaimplementowane**: `costumeBody` i `costumeHair` są częścią `EquipmentSlot`, są wyświetlane osobno w interfejsie, można je zakładać/zdejmować i ich `APPLY` są wliczane przez `equipmentBonuses` oraz `equipmentBossBonusSummary`. Testy obejmują Maska Tengu+ (+30% przeciw potworom) i kostium/fryzurę z HP%. Kostiumy z `REAL_TIME` / `REAL_TIME_FIRST_USE` pozostają celowo blokowane, dopóki nie ma obsługi wygasania. Walidator `validate-costume-proto.node-test.mjs` sprawdza teraz również obecność slotów w modelu zapisu, regułach i UI.
- Klasy i specjalizacje, katalog umiejętności, punkty statusu i progresja ksiąg/kamieni duchowych.
- Ekwipunek, porównywanie bonusów, ograniczenia klasowe i poziomowe.
- Chowańce działają jako czasowe aktywne bonusy PŻ i obrażeń przeciw potworom; walidacja zapisu pobiera wartości z kanonicznej definicji kompana.
- Sloty kostiumu i fryzury działają jako osobne miejsca ekwipunku i są zachowywane w imporcie zapisów; dziewięć klasycznych slotów pozostało bez zmian. Źródłowe APPLY wchodzą do statystyk i podsumowania bonusów bossowych. W aktualnym `proto_items.json` jest 654 wpisów `ITEM_COSTUME` (`COSTUME_BODY` / `COSTUME_HAIR`), wszystkie z `wear: NONE`, a 156 ma niezerowe bonusy `APPLY`. Kostiumy z `REAL_TIME` lub `REAL_TIME_FIRST_USE` są tymczasowo blokowane z jasnym komunikatem, dopóki system wygasania nie będzie obsługiwany; kostiumy stałe i z ograniczeniem poziomu są dostępne. Źródło nie definiuje podtypu nakładki na broń, dlatego czternaście dostępnych wyglądów należy traktować jako jawnie autorski katalog Idle. Nie wolno dopisywać bonusów do rekordów, które ich nie mają.
- Dodano autorski katalog czternastu nakładek na broń (`src/game/weaponSkins.ts`): cztery wyglądy poziomowe, trzy nagrody za zwycięstwa nad Beranem oraz siedem nagród za 10 zwycięstw nad Odrodzonym Wodzem Orków, Niebieską Śmiercią, Silną Lodową Wiedźmą, Baronówną Pająków, Królem Pająków, Czerwonym Smokiem i Olbrzymim Duchem Drzewa. To identyfikatory Idle, nie VNUM-y; nie mają APPLY ani wpływu na walkę. Wybór jest zapisywany w `weaponSkinId`, walidowany przy imporcie, widoczny jako osobna sekcja w ekwipunku i odzwierciedlany ikoną w slocie broni. Starsze zapisy bez wyboru pozostają zgodne. Podpięcie identyfikatora do pełnego renderowania modelu broni pozostaje osobnym krokiem — obecnie działa katalog, odblokowanie poziomem lub osiągnięciem, wybór, zapis i wskaźnik wizualny.
- Wyprawy, nagrody, chowańce, Biolog i dziennik walki.

## Ważne ograniczenia źródeł i balansu

- `public/data/proto_mobs.json` i `public/data/proto_items.json` pochodzą z repozytorium upstream `giosoares101/metin2-server`, migawka TMP4 z 2023-08-05, locale PL. To nie jest potwierdzony oficjalny dump Gameforge PL.
- `public/data/refine_recipes.json` ma status `no_verified_refine_proto` i pustą listę receptur. To celowe: nie wolno dopisywać niezweryfikowanych materiałów, kosztów ani szans.
- Audyt 5 743 rekordów `item_proto` wykazał 2 651 poprawnych wejść do łańcuchów ulepszania; wszystkie sprawdzone cele istnieją i zachowują typ, bez cykli. Nadal brakuje tabeli receptur, a 73 linki nie mają `refineSet`, 41 wskazuje samych siebie, a jeden set nie ma celu. Szczegóły: `docs/refine-proto-audit.md`; walidacja regresyjna działa w CI.
- Zwykłe ulepszanie wyposażenia i użycie zwojów są obecnie zablokowane do czasu pozyskania i weryfikacji `refine_proto`; kod tabeli fallbacku `src/game/refinement.ts` nie jest aktywną ścieżką UI. Nie należy opisywać go jako działającego systemu. Osobną, autorską mechaniką pozostaje jednorazowa próba u losowego kowala Wieży Demonów: bez materiałów, z kosztem i szansą Idle oraz utratą przedmiotu przy porażce.
- Niektóre rekordy mobów (np. nazwy `??`, nietypowe relacje EXP/HP/Yang) wymagają weryfikacji przed zmianą balansu.

## Backlog

1. **Ulepszanie wyposażenia +0–+9**
   - Pozyskać wiarygodną tabelę `refine_proto` dla zgodnego źródła.
   - Zweryfikować wszystkie `refineSet`, materiały, koszty, szanse, docelowe VNUM-y i politykę porażki.
   - Dopiero potem uzupełnić `refine_recipes.json` i włączyć receptury dla potwierdzonych rodzin.

2. **Walka i umiejętności**
   - Kontynuować audyt wzorów obrażeń, obrony, odporności, krytyków, przebić i efektów statusu.
   - Zweryfikować zachowanie aktywnych i pasywnych umiejętności, koszty PE, cooldowny i skalowanie atrybutów.
   - Dodać dalsze testy integracyjne dla mobów i bossów.

3. **Ekonomia i progresja**
   - Przeprowadzić analizę EXP/Yang według poziomu, rangi, mapy i typu źródła.
   - Odrzucać lub oznaczać anomalie danych zamiast arbitralnie zmieniać nagrody.
   - Zweryfikować tempo rozwoju postaci, kosztów i nagród wypraw.

4. **Drop i nagrody**
   - Kontynuować audyt wszystkich ścieżek przyznawania przedmiotów, skrzyń, bossów, wypraw i receptur.
   - Weryfikować VNUM-y, nazwy, stackowanie, ograniczenia poziomowe i brak wyłączonych przedmiotów.

5. **Kosmetyki i wyposażenie endgame**
   - Ukończono: osobne sloty kostiumu ciała i fryzury z mapowaniem `COSTUME_BODY` / `COSTUME_HAIR`, bez zmieniania istniejących dziewięciu slotów.
   - Ukończono: zachowanie nowych slotów w imporcie/eksporcie i test kompatybilności starych zapisów.
   - Ukończono: obsługa źródłowych APPLY w statystykach i bonusach bossowych; czasowe kostiumy zostały odblokowane 17.12.2026 (patrz sekcja „Kostiumy czasowe”).
   - Ukończono: autorski katalog czternastu nakładek na broń — cztery poziomowe, trzy za zwycięstwa nad Beranem i siedem za 10 zwycięstw nad innymi bossami; wybór, walidacja odblokowań, zapis i wskaźnik ikoną działają. Lista bossów pokazuje osobisty licznik pokonań i postęp osiągnięć.
   - Ukończono: licznik zwycięstw nad bossami per VNUM, walidacja importu i progres osiągnięć bossowych; porażki i przeciwnicy COWARD nie zwiększają licznika. Dla Berana lista bossów pokazuje też postęp do trzech kosmetycznych kamieni milowych (1/10/25 zwycięstw).
    - Ukończono: wybrany identyfikator nakładki jest zapisywany i odzwierciedlany ikoną w slocie broni oraz listą kosmetyków. Pełna warstwa ilustracji/renderowania wyglądu broni pozostaje backlogiem; nie przedstawiać ikony jako modelu 3D.
   - Dodać pełną warstwę ilustracji/renderowania wyglądu broni; obecny interfejs obsługuje wybór kosmetyku, jego zapis i wskaźnik ikoną. Nie przedstawiać ikony jako modelu 3D.
   - Wdrożyć semantykę `REAL_TIME` (od zdobycia) i `REAL_TIME_FIRST_USE` (od pierwszego założenia), w tym wygaśnięcie już założonego przedmiotu.

6. **Jakość techniczna**
   - Rozszerzać testy migracji i odporności na niekompletne/stare zapisy.
   - Przeprowadzić audyt zależności npm i naprawiać podatności bez wymuszania ryzykownych aktualizacji major.
   - Testy PWA na urządzeniach mobilnych i kontrola czytelności interfejsu.

## Ostatnie potwierdzone zmiany
- `305bbc3`, `7ae3de9`, `6dbe7a0`, `e1bf411` — zachowanie i walidacja progresji zadań/osiągnięć podczas importu zapisu.
- `5a090fc` — walidacja wszystkich pozycji w wieloelementowych nagrodach osiągnięć.
- `e4217d4`, `eaaf21e`, `dcceb40`, `badfb57` — walidacja nagród przedmiotowych i broni osiągnięć w buildzie.

- `f315fbb` — hydratacja starszego celu polowania przed symulacją offline.
- `bcde931` — regeneracja bossów przy wznowieniu walki offline.
- `89d6508` — ponowne wykorzystanie danych mobów/dropów w bestiariuszu i odzyskiwaniu offline.
- `24ee0f4`, `231cd0b`, `be87304` — pełna hydratacja zapisanych celów z mob_proto i test regresji.
- `2e8740a`, `41c10a6` — usunięcie mutacji wejściowego ekwipunku przy automatycznej konwersji Cor oraz test niezmienności.
- `e43c4ab`, `ef06c4f` — test zgodności nagród wypraw z item_proto; poprawka walidacji zakresów VNUM Smoczych Kamieni.

Ostatni sprawdzony commit: `05cb1692` (14.12.2026). Build and type-check: workflow `49203774783` — success; 49 testów walidatorów Node, 28 plików Vitest i 593 testy — success. Pełny audyt npm: 0 podatności. Workflow publikacyjny `49203449846` zbudował PWA i zachował artefakt `metin2-idle-pwa-build` (ok. 1,3 MB), ale krok Upload Pages artifact został pominięty, a job deploy ma status skipped — GitHub Pages nadal nie jest publicznie wdrożone.


### Szkatułka Umarłego Rozpruwacza — otwieranie
- Panel Wieży pokazuje pełną pulę 60 nagród, dostępne pozycje oraz osobną listę brakujących 14 prototypów z VNUM/stanem weryfikacji i wagą źródłową. Brakujące pozycje pozostają wyłączone z losowania.

- Skrzynia ma źródłowy VNUM 50082 (ITEM_GIFTBOX); otwarcie zużywa jedną skrzynię i przyznaje jeden przedmiot z istniejącym rekordem lokalnego item_proto.
- Wagi pochodzą z tabeli zawartości Szkat. Umarłego Rozpruw. opublikowanej przez Metin2Alerts: https://www.metin2alerts.com/pl/wiki/item/50082-szkat-umarlego-rozpruw. Lokalny proto_items.json zawiera obecnie 46 z 60 pozycji z tej tabeli. Dla 13 kolejnych pozycji znaleziono VNUM w zewnętrznych bazach, ale brak ich rekordów w lokalnym prototypie; dla Firello+4 VNUM nadal wymaga potwierdzenia. Żadna z tych pozycji nie jest przyznawana bez lokalnego rekordu z dokładną nazwą. Wagi dostępnych pozycji są normalizowane do pełnej puli, więc procenty w grze są zastępczym balansem Idle, a nie oficjalnymi szansami.
- To jawne ograniczenie importu katalogu, nie deklaracja, że pozostałe nagrody nie występują w oficjalnej skrzyni. Po uzupełnieniu prototypów pulę można rozszerzyć bez zmiany mechaniki otwierania.
- Otwieranie jest dostępne bezpośrednio z ekwipunku. Wynik jest losowany z wag źródłowych i zapisywany jako server-proto z VNUM oraz poziomem ulepszenia odczytanym z nazwy przedmiotu.


### CI i publikacja PWA
- Workflow Build and type-check wykonuje walidatory źródeł, TypeScript, 28 plików testowych i build produkcyjny. Dla commita `ab534943`: 592 testy Vitest oraz 48 testów walidatorów źródeł zaliczone.
- Pełny audyt npm (zależności produkcyjne i developerskie) wykazuje obecnie 0 podatności. Zaktualizowano Vitest do 5.1.2 i Vite do 6.4.6; Node 22.23.5 spełnia wymaganie Vitest 5 (>=22.12.0).
- Raport npm audit jest publikowany jako artefakt CI na 30 dni, aby łatwo porównywać kolejne aktualizacje. Build blokuje ponadto podatności high/critical w pełnym drzewie zależności.
- Zastosowano podział bundla na osobne chunki React, Dexie i aplikacji: główny JS 338,66 kB (gzip 97,19 kB), vendor React 143,05 kB, storage 99,69 kB; zniknęło ostrzeżenie o pojedynczym chunku >500 kB.
- GitHub Pages nie jest jeszcze włączone dla repozytorium. Workflow zachowuje gotowy katalog `dist` jako artefakt `metin2-idle-pwa-build` na 30 dni. Ostatni run `49202744369` potwierdza, że upload artefaktu Pages został pominięty, a job deploy nie wystartował. Aby uruchomić automatyczną publikację, w ustawieniach repozytorium trzeba wybrać Settings → Pages → Build and deployment → Source: GitHub Actions, a następnie ponownie uruchomić workflow. Nie deklarować publicznego wdrożenia, dopóki krok Deploy to GitHub Pages faktycznie się nie wykona.


### Audyt dropów Berana-Setaou — 14.12.2026
- Dodano `docs/beran-drop-audit.md`: audyt dwóch grup dropu Berana (23 wpisy `drop`, 13 wpisów `limit`), zgodności wszystkich 36 VNUM-ów i nazw z lokalnym `item_proto` oraz źródłowych szans.
- Grupa `limit` Berana wymaga poziomu 90. Powtarzające się VNUM-y są odrębnymi losowaniami i nie mogą być scalane przed rollowaniem.
- Dodano walidator regresyjny sprawdzający kompletność obu grup, próg 90 i zgodność VNUM/nazw z `proto_items.json`.

- Rozszerzono audyt na wszystkie bossy: 47 z 626 rekordów ma w aktualnym imporcie obsługiwane grupy dropu, łącznie 942 wpisy; wszystkie mają dokładne rekordy i nazwy w `item_proto`. Brak grup dla pozostałych bossów nie jest dowodem braku dropu na serwerze źródłowym. Szczegóły: `docs/boss-drop-coverage-audit.md`.
- Walidator źródeł sprawdza teraz również kompletność i zgodność wszystkich zaimportowanych dropów bossów oraz osobno pełny zestaw dropów Berana.

- Lista bossów pokazuje teraz neutralne, przeliczone szanse dropu zamiast surowych `chanceRaw`: dla `drop`, `limit` i ważonych grup `kill` stosowane są odpowiednie wzory, a grupy limit pokazują wymagany poziom.

- Obliczenia neutralnych szans dropu bossów wydzielono do `src/game/bossDropChance.ts` i objęto testami jednostkowymi dla trzech typów grup, triggera ważonego `kill`, progów `limit` i danych nieprawidłowych.
- Panel szkatułki Umarłego Rozpruwacza pokazuje teraz również sumę wag dostępnych i pominiętych nagród, aby jawnie przedstawić skalę normalizacji zastępczej puli.


- Doprecyzowano semantykę pól cenowych `item_proto`: `shopSell`/`gold` to cena sprzedaży NPC graczowi, a `shopBuy`/`shop_buy_price` to podstawa odkupu przedmiotu od gracza (w opisie TMP4 wartość jest dzielona przez 5). Różnice tych pól dla Marmuru Błogosławieństwa i Magicznej Rudy Miedzi nie są same w sobie anomalią; źródłowych wartości nie zmieniono. Szczegóły i źródła: `docs/beran-drop-audit.md`.

### Publikacja GitHub Pages — 14.12.2026
- Użytkownik włączył źródło GitHub Pages: GitHub Actions.
- Potwierdzono pełne wdrożenie: workflow `49206215572`, job `deploy` zakończony sukcesem; środowisko zwróciło URL `https://encopl.github.io/metin2-idle/`.
- Build dla tego wdrożenia: workflow `49206215607`, 52/52 testy Node, 29/29 plików Vitest, 597/597 testów Vitest, audyt npm bez podatności, build produkcyjny zakończony powodzeniem.
- Artefakt `github-pages`: 1 303 931 bajtów.
- Link do działającej wersji dodano do `README.md`. Publikacja uruchamia się automatycznie po zmianach na `main`.

### Dalsze prace — bossowie Wieży Demonów i hardening symulacji
- Walidacja aktywnego piętra odrzuca teraz nieprawidłowy licznik postępu (ujemny, NaN, nieskończony lub poza zakresem). Uszkodzony zapis nie jest już po cichu interpretowany jako postęp 0, co mogłoby ponownie przyznać nagrody z piętra; test regresyjny obejmuje wszystkie te przypadki.
- Dodano osobne osiągnięcia za Króla Demonów (VNUM 1091) i Elitarnego Króla Demonów (VNUM 1092): pierwsze zwycięstwo i 10 zwycięstw. Każde ma własne nagrody EXP/Yang i niezależny warunek progresu.
- Rozszerzono testy, aby potwierdzić, że zwycięstwa nad jednym z tych bossów nie odblokowują trofeów drugiego.
- Zabezpieczono wejście do symulacji walki Wieży Demonów: nieprawidłowy/ujemny czas i budżet większy niż 1800 sekund są odrzucane. Dodano testy regresyjne.
- Poprzedni commit `20acfd5` zawiera walidację pochodzenia przedmiotów kluczowych Wieży: fałszywe VNUM-y z przedmiotów niestandardowych i uszkodzone ilości nie otwierają przejść.

## Audyt Wieży Demonów i walki — 14.12.2026 (gałąź `claude/demon-tower-polish`)

### Naprawione
- **Walka w Wieży nie wpływa już na resztę gry.** Zachowywane są: cel polowania, stan walki i `lastSimulatedAt`. Symulacja używa rzeczywistego zegara (wcześniej do 30 minut w przód, co zamrażało trening, mogło wygaszać przedmioty i kończyć wyprawę przed czasem).
- Walka w Wieży jest blokowana podczas wyprawy, polowania na bossa i przy 0 PŻ, z komunikatem.
- **Kowal Wieży:** poziom przedmiotu jest brany z nazwy w item_proto. Wcześniej wyrzucone „+4” liczyło się jako +0 (100% szansy, 1000 Yang).
- **Ulepszenia dają statystyki:** silnik dodaje `values[5]` z item_proto do ataku broni i obrony zbroi/hełmu/tarczy/butów (mnożnik 1× to balans Idle). Działa też dla już założonych przedmiotów.
- Kilofy/wędki nie dają ataku (ok. 14 600 z danych narzędzia), a przedmioty `ITEM_USE` z flagą `WEAR_` nie są wyposażeniem.
- Brak podwójnego „+N +N” w nazwach, blokada wielokrotnego kliknięcia, układ mobilny panelu, wpis w dzienniku po odblokowaniu osiągnięcia.

### Dodane
- Po dwa osiągnięcia (1 i 10 zwycięstw) dla 11 bossów: 591, 691, 791, 1191, 1901, 2091, 2191, 2206, 2598, 6091, 6191. Nagrody to balans Idle (1: poziom×100 EXP, poziom×300 Yang; 10: poziom×350 EXP, poziom×1800 Yang), razem 1 677 900 Yang i 359 550 EXP jednorazowo.

### Pliki
`src/game/demonTower.ts`, `src/DemonTowerPanel.tsx`, `src/engine/idle.ts`, `src/game/itemRules.ts`, `src/game/achievements.ts`, `src/App.tsx`, `src/style.css`, `package.json`.

### Testy
Dodane: `demonTower.fight.test.ts`, `idle.equipment-values.test.ts`, `achievements.bosses.test.ts`, `scripts/validate-equipment-values.node-test.mjs`. GitHub Actions dla HEAD `3357d66`: 54/54 testów Node, 623/623 testów Vitest (32 pliki), audyt npm: 0 podatności, `tsc -b` i `vite build` — sukces. Testy są uruchomione przez właściwy Vitest; wynik CI jest potwierdzeniem integracji.

### Otwarte problemy
- **Ręczny test Wieży nadal oczekuje.** Właściciel zatwierdził wyłączenie regeneracji wyłącznie w Wieży jako autorski balans Idle. Dodano test integralności 34 etapów z kontrolowanymi danymi testowymi, ale nie jest to dowód balansu na rzeczywistym wyposażeniu. Pełny run na prawdziwych danych trzeba jeszcze sprawdzić w przeglądarce i na iOS. Statystyk mob_proto nie zmieniono.
- Wieża nie zapisuje PŻ przeciwnika między próbami; śmierć postaci w walce nie kończy próby.
- Ekonomia runu: 34 przeciwników, ok. 23 000 Yang i 285 000 EXP (EXP nie jest przyznawany przy różnicy 16+ poziomów); osiągnięcia Wieży to jednorazowo 4 295 000 Yang.
- Zwoje i standardowa ścieżka ulepszania korzystają już z `effectiveRefineLevel(name, storedLevel)`. Zwykłe receptury pozostają zablokowane do czasu weryfikacji `refine_proto`.

### Kolejne zadanie
Ręczny pełny run Wieży na rzeczywistych danych w przeglądarce i na iOS. Po potwierdzeniu — scalenie PR #3 i weryfikacja wdrożenia Pages. Następnie audyt umiejętności i kosztów PE.


### 15.12.2026 — zatwierdzony balans i cooldown Wieży Demonów
- Właściciel zatwierdził wyłączenie regeneracji przeciwników wyłącznie w symulacji walki Wieży Demonów. Zmiana jest autorskim balansem Idle; poza Wieżą `simulate()` zachowuje dotychczasową regenerację mobów.
- Po ukończeniu pełnego runu zapisuje się `demonTower.lastCompletedAt`; następne wejście jest blokowane przez 30 minut. Nieukończone runy nie uruchamiają cooldownu. Starsze zapisy bez tego pola pozostają kompatybilne.
- Panel Wieży pokazuje odliczanie i blokuje przycisk wejścia do czasu końca cooldownu.
- Dodano testy regresji dla braku regeneracji w Wieży, zachowania regeneracji poza Wieżą i granic 30-minutowego cooldownu.
- PR #3: CI zakończone sukcesem dla HEAD `3357d66`; pozostaje otwarty do ręcznych testów przeglądarkowych/iOS. Nie scalono zmian.


### Audyt poziomu ulepszenia w zwojach i ekwipunku — 15.12.2026
- Wykryto przypadek starszych/dropniętych przedmiotów, których kanoniczna nazwa zawiera `+N`, ale zapis nie ma `refineLevel` (lub zachowuje wartość domyślną 0).
- Ujednolicono odczyt poziomu przez `effectiveRefineLevel(name, storedLevel)` w ulepszaniu ekwipunku, obsłudze zwojów, podglądzie szans oraz przenoszeniu przedmiotu między plecakiem i wyposażeniem.
- Dodano test zwoju Yongsin dla przedmiotu `+4` bez pola `refineLevel`: poprawnie używa progu 45%, przy porażce obniża do +3, a przy sukcesie tworzy +5.
- Nie włączono zwykłych receptur. `refine_recipes.json` nadal pozostaje `no_verified_refine_proto`; poprawka przygotowuje prawidłowe rozpoznawanie poziomu, gdy pojawi się zweryfikowane źródło.


### Stabilność aktualizacji PWA i testy Service Workera — 15.12.2026
- Wykryto ryzyko, że cache-first dla `index.html` i plików JSON utrzymywał starą wersję aplikacji lub stare dane po wdrożeniu.
- Service Worker używa teraz network-first dla nawigacji, HTML, JSON i manifestu, z fallbackiem do zapisanej odpowiedzi podczas braku sieci. Zasoby statyczne (np. ikony i hashowane assety) zachowują cache-first.
- Nieznany zasób offline zwraca jawne HTTP 503; nie jest zastępowany `index.html`, co zapobiega próbom parsowania HTML jako JSON.
- Dodano `scripts/service-worker.node-test.mjs` z testami odświeżania app shell, odświeżania i fallbacku JSON, braku błędnego fallbacku HTML, cache-first statycznych zasobów oraz pomijania POST i żądań cross-origin.
- Testy Service Workera są włączone do kroku Node w `npm run build`.
- CI dla HEAD `bbb1967` (run [49461524795](https://github.com/encopl/metin2-idle/actions/runs/49461524795)) zakończył się sukcesem: 59/59 testów Node, 623/623 testów Vitest (32 pliki), `tsc -b`, `vite build` i `npm audit` (0 podatności).
- Ręczny test instalacji, aktualizacji i pracy offline na Safari/iOS nadal jest wymagany.

### Audyt walki z bossami — 15.12.2026
- Wykryto niespójność: zwykły silnik walki uwzględnia attackSpeedPercent z trwałych bonusów Biologa, ale symulator bossów naliczał postęp ataku zawsze po 1 jednostce na sekundę.
- Naprawiono naliczanie zegara ataku w walce z bossami, aby używał tego samego mnożnika szybkości ataku co zwykła walka. Zabezpieczono minimalny dodatni przyrost zegara.
- Dodano test regresji: postać z +100% szybkości ataku z Biologa wykonuje cios w bossie po 1 sekundzie, podczas gdy postać bez bonusu jeszcze nie atakuje.
- CI dla HEAD 160248b (run https://github.com/encopl/metin2-idle/actions/runs/49462336420) zakończony sukcesem: 59/59 testów Node, 623/623 Vitest (32 pliki), TypeScript, build Vite, npm audit — 0 podatności.
- To korekta spójności autorskiego symulatora Idle; nie zmienia statystyk bossów ani danych mob_proto.

## Audyt na realnych danych — 17.12.2026 (HEAD `a99df1b`)

- Symulacja pełnego runu Wieży (34 wrogów, dane z `public/data/*.json`, ekwipunek max-gear dobrany heurystycznie, bez rafinacji): na poziomie 120 ukończyły ją wszystkie 8 specjalizacji; na poziomach 60/75/99 ukończyły wszystkie poza Ninja-łucznikiem (zatrzymuje się na piętrze 8 przy Umarłym Rozpruwaczu, VNUM 1093). Ninja-miecznik na poziomie 60 w tej heurystycznej konfiguracji także się zatrzymuje (atak ok. 313).
- Przyczyna u łucznika: `mob_proto` 1093 ma odporność na łuk 50% (źródło), więc łucznik nie zabija bossa w limicie 1800 s. To nie jest błąd kodu ani brak strzał. Dane źródłowe nie zostały zmienione; ewentualna korekta musiałaby być jawną regułą balansu Idle, więc na razie pozostaje to uwagą projektową.
- Wyniki pochodzą z symulacji autorskiej (heurystyczny ekwipunek), nie potwierdzają balansu w grze. Wymagany nadal ręczny test pełnego runu na realnym zapisie oraz testy iOS Safari przed scaleniem PR #3.
- Ekonomia EXP: potrzebny EXP wynika z autorskiej tabeli `src/game/expCurve.ts` (od 18.12.2026; wcześniej `80 + 45·poziom`), a EXP moba pochodzi ze źródła bez kary za różnicę poziomów. Mediana EXP moba przekracza próg poziomu już od ok. poziomu 50 (np. 2000 EXP przy 4330 potrzebnych), więc tempo awansu zależy głównie od tego, jak silny cel postać zdoła pokonać. Nie zmieniano wartości; ewentualny balans wymaga osobnej, udokumentowanej decyzji.
- Koszty PE umiejętności (z Wiki, dane źródłowe; najdroższe: Krąg Mieczy 318, Wola Życia 307, Wolno Działająca Trucizna 309) są stałe, a maks. PE rośnie o 5 na poziom i z INT. Postać poziomu 60 bez dodatkowych statystyk ma ok. 480 PE, więc żadna umiejętność nie jest poza zasięgiem. Dodano test `src/game/skillManaBudget.test.ts`.

## Czarny ekran w Safari — 17.12.2026

- Zgłoszenie: po otwarciu z linku w Safari widoczny tylko czarny ekran. Przyczyny nie dało się odtworzyć bez dostępu do strony i Safari; najbardziej prawdopodobne: otwarty adres repozytorium zamiast GitHub Pages, brak `crypto.randomUUID` (Safari < 15.4 / kontekst niebezpieczny), błąd renderu bez granicy błędów lub stary cache Service Workera.
- Dodano: `ErrorBoundary` (komunikat zamiast pustej strony, przyciski odświeżenia i czyszczenia cache bez kasowania zapisu), polyfill `crypto.randomUUID`, globalną siatkę bezpieczeństwa w `index.html` (po 6 s pokazuje opis błędu i user agent, gdy aplikacja nie wystartowała) oraz testy `src/polyfills.test.ts`.

## Audyt bossów i dropów — 17.12.2026

- `bosses.json` zawiera cały katalog potworów i NPC (626 rekordów), więc brak wpisu w `drop_tables.json` nie jest błędem dla NPC, Metinów, bram czy dekoracji.
- Bossy z osiągnięciami bez tabeli dropów w danych źródłowych: Lodowa Wiedźma (1191), Szel (6151), Nemere (6191), a także warianty elitarne/odrodzone. Walka i nagrody z osiągnięć (autorski balans Idle) działają, ale łupów nie wymyślamy; uzupełnienie wymaga zweryfikowanych danych `drop_tables`.

## Zgodność zapisów i PWA — 17.12.2026

- Zapis: migracje Dexie do wersji 25 oraz `normalizeCharacter` (z testami w `src/database/save.test.ts`) obejmują stany Wieży Demonów (w tym zapisy bez `lastCompletedAt`) i odrzucają niespójne dane. Nowych pól zapisu w tym etapie nie dodano.
- PWA/iOS: dodano metatagi `apple-mobile-web-app-*` i `mobile-web-app-capable` w `index.html` (instalacja na ekranie głównym iPhone'a). Service Worker v5 i `ErrorBoundary` opisano wyżej. Testy w prawdziwym Safari/iOS nadal wymagają ręcznej weryfikacji.

## Kostiumy czasowe — 17.12.2026

- Kostiumy z limitem `REAL_TIME` (444 w `item_proto`) i `REAL_TIME_FIRST_USE` (160) można już zakładać. Czas trwania (1 dzień, 7 dni, 30 dni) pochodzi z `item_proto`; sposób liczenia to autorski balans Idle.
- Zasady: licznik liczy czas rzeczywisty (także offline i przy zdjętym kostiumie), ustawia się raz przy pierwszym założeniu, jeśli przedmiot nie ma jeszcze `expiresAt`, i jest zachowywany przy zdejmowaniu oraz zamianie. Wygasły kostium znika z plecaka i ze slotu (wpis w dzienniku), nie daje bonusów i nie da się go założyć.
- Zmiany: `EquippedItem.expiresAt` (walidowane w `normalizeCharacter`, stare zapisy bez pola działają), `src/game/timedCostumes.ts`, `equipmentBonuses(c, at)`, czyszczenie w `simulate`, UI plecaka pokazuje pozostały czas. Testy: `src/game/timedCostumes.test.ts`.
- Nakładki na broń są już zaimplementowane na poziomie ikony i zapisu; grafika została dodana 17.12.2026 (bez fikcyjnych APPLY).

## Interfejs mobilny — 17.12.2026

- Test układu w Chromium (esbuild, 375 px i 320 px, wszystkie 10 zakładek po utworzeniu postaci): zakładka Questy poszerzała stronę do 414 px przez długie nierozdzielne teksty z Wiki w wierszach `.wiki-row`. Poprawiono w `src/style.css` (`minmax(0,1fr)`, `min-width:0`, zawijanie tekstu). Po poprawce żadna zakładka nie przekracza szerokości ekranu. Test nie zastępuje sprawdzenia w Safari na iPhonie.

## Grafika nakładek na broń — 17.12.2026

- Dodano autorską grafikę wektorową (SVG generowany z palety i motywu) dla wszystkich 14 nakładek z `src/game/weaponSkins.ts`: `src/game/weaponSkinArt.ts` (dane) i `src/WeaponSkinArt.tsx` (komponent). Nie używa żadnych zasobów z Metin2 ani z innych gier; to ogólny miecz z poświatą i motywem (płomień, błyskawica, korona, łuska, zaćmienie, topór, szron, sieć, jad, żar, liście).
- Grafika pojawia się w slocie „Nakładka na broń” i na liście nakładek. Nakładki nadal zmieniają wyłącznie wygląd (bez APPLY). Testy: `src/game/weaponSkinArt.test.ts`.
- Własne rysunki per broń (np. osobny model dla każdego typu broni) pozostają opcją na przyszłość.

## Audyt walki i 8 specjalizacji — 18.12.2026

Pełny raport: `docs/combat-specialization-audit-2026-12.md`. Narzędzie symulacji: `scripts/combat-audit.ts`.

- Naprawiono: premia szybkości ataku poniżej +100% nie działała (zegar ataku zerowany); Leczenie szamana nie rzucało się nigdy w długiej sesji; śmierć gracza była darmowym leczeniem (przeciwnik zachowywał utracone PŻ — poza Wieżą teraz odnawia się w pełni); walka z bossem bez rozstrzygnięcia blokowała postać na zawsze (nowy przycisk „Wycofaj się”); po zwycięstwie nad bossem offline przepadał pozostały czas sesji; tick online gubił niepełną sekundę; przedmioty czasowe wygasały na początku okna offline; mylące „Przebicie” przy magii; rekordy „????”/„NoNAme” w poleceniach polowania i zleceniach; `simulateBossFight` modyfikował przekazany zapis.
- Testy: `src/engine/combat.audit.test.ts` (32 testy, każda z 8 specjalizacji: online = offline, cooldowny, koszty PE).
- Decyzje dla właściciela (D1–D5): regeneracja PE (rekomendacja: 1 + poziom/10 co 5 s), limit czasu walki z bossem, śmierć gracza w Wieży, bossowie z regeneracją szybszą niż minimalne obrażenia solo, regeneracja PŻ poza walką.

## Audyt ekonomii Yang — 18.12.2026

Raport: `docs/yang-economy-audit-2026-12.md`, narzędzie: `scripts/yang-audit.ts`. Dochód z polowania postaci referencyjnej: ok. 20 tys. Yang/h (poz. 10), 70–260 tys./h (poz. 30–75). Jedyne odpływy to Smocza Alchemia i Kowal Wieży; ulepszanie +0–+9 jest wyłączone (brak `refine_proto`), sklepu nie ma. Błędów technicznych nie znaleziono. Decyzje Y1–Y4 (mikstury PE jako odpływ, sprzedaż łupów, ulepszanie, Yang przy przewadze 20 poziomów) czekają na właściciela.

## Wdrożone decyzje właściciela — 18.12.2026

D3 (śmierć kończy walkę w Wieży), D4 (minimalne obrażenia na bossa po odjęciu regeneracji), D5 (powolna regeneracja PŻ: 1% co 10 s), Y1 (Niebieskie Mikstury i automatyczne użycie), Y2 (sklep NPC, sprzedaż zawsze tańsza niż kupno, podsumowanie łupów z wyborem sprzedaży), Y3 (ulepszanie +0–+9 według tabeli Idle), Y4 (brak Yang przy przewadze poziomów). D1 i D2 bez zmian. Szczegóły: sekcja 8 w `docs/combat-specialization-audit-2026-12.md` i sekcja 6 w `docs/yang-economy-audit-2026-12.md`. Testy: `src/game/ownerDecisions.test.ts`.

## Audyt systemów długoterminowych — 18.12.2026

Raport: `docs/long-term-systems-audit-2026-12.md`. Naprawiono: premie `HP_REGEN`/`SP_REGEN` (Smocze Kamienie i 120 przedmiotów z item_proto) nie działały — teraz przyspieszają regenerację. Najważniejsze ustalenie: zadania Biologa 3–8 są niewykonalne (przedmioty końcowe 30222–30227 nie mają źródła), a 1–2 wymagają setek wypraw. Decyzje L1–L5 czekają na właściciela.

## Wdrożone decyzje L1–L5 — 18.12.2026

Biolog: przedmioty zadań z potworów wg Wiki (2%, Notatka 20% z bossa) bez limitu poziomu, przedmioty końcowe z każdego Metinu (5%); przedmioty misji fabularnych mimo przewagi poziomów; Kamienie Duszy +0–+4 z Metinów (od poz. 45 tylko +3/+4); bonus wyprawy co 30 min; Szafir z bonusami PvE; jeden aktywny chowaniec; Biolog 7–8 z bonusami PvE. Szczegóły: sekcja 6 w `docs/long-term-systems-audit-2026-12.md`.

## Etap 3: rebranding Stones Chronicles — 18.12.2026 (PR #19, `9e902a9`)

Gra nosi nazwę **Stones Chronicles**: tytuł strony, nazwa aplikacji na iOS (`apple-mobile-web-app-title`), manifest PWA (`name`, `short_name`), nowe ikony 192/512, nagłówek i stopka (wersja 0.9.0), README i nagłówki dokumentacji. Cache service workera v5 → v6 odświeża manifest i ikony w zainstalowanych PWA. Bez zmian: adres GitHub Pages, repozytorium, baza IndexedDB `metin2-idle-local`, format eksportu `metin2-idle-save` i zapisy postaci. Test: `src/game/branding.test.ts`. Wdrożenie potwierdzone: strona ma tytuł „Stones Chronicles”, nagłówek „STONES CHRONICLES” i stopkę „WERSJA ROZWOJOWA 0.9.0”.

## Etap 3: audyt misji i prowadzenie gracza — 18.12.2026 (PR #20, `db5b344`)

Raport: `docs/quest-progression-audit-2026-12.md`. Wszystkie 30 misji sagi, 15 zadań pobocznych (13 w jednym przejściu, 15 łącznie przez trzy wybory), 5 rozdziałów kampanii, 8 badań Biologa i zlecenia łowieckie są osiągalne, a nagroda za każdą trafia do gracza tylko raz (testy). Naprawiono: blokadę sagi i zadań pobocznych przez nieznaną lub ukończoną aktywną misję w starym zapisie, pusty identyfikator nagrody Biologa bez wczytanego item_proto oraz ustawianie bossa jako zwykłego celu polowania przy misjach 29 i `side-09`. Nowa karta „Co dalej?” (zakładka Postać) i komunikat o odblokowaniach po awansie. Deterministyczna symulacja 1 → 75: ekwipunek +0 to 19,2 h, bez ekwipunku 58,7 h. Decyzje D1–D7 czekają na właściciela (m.in. 50 zwycięstw nad bossem w misji 29, Matowy Lód tylko z Golema poz. 85, kalibracja krzywej EXP z ekwipunkiem). Projekt Kamieni Duszy: sekcja 7 raportu (niewdrożony). Kartę sprawdzono na wdrożonej stronie w przeglądarce Chromium w chmurze przy szerokości 500 px (węższego okna narzędzie nie obsługuje). Szerokości 320–430 px wymagają ręcznego testu na iPhonie.

## Wdrożone decyzje D1–D6 — 18.12.2026

Misja 29: 5 zwycięstw nad Wodzem Orków. Mini-bossy bez zmian. Biolog 4: Matowy Lód także z Góry Sohan (golem, lód, wieloryb). Biolog 8: Notatka Przywódcy także z Krainy Gigantów. Kamienie Duszy można osadzać w broni i zbrojach (gniazda z item_proto, bez wyjmowania). Krzywa EXP przekalibrowana na postać z ekwipunkiem: 1 → 75 ≈ 60 h w symulacji, nagrody EXP misji przeliczone proporcjonalnie. Szczegóły: sekcja 10 w `docs/quest-progression-audit-2026-12.md`.


## Etap 4: audyt endgame i progresji 1–120 — 18.12.2026

Raport: `docs/endgame-progression-audit-2026-12.md`. Narzędzia: `scripts/endgame-audit-lib.ts`, `scripts/endgame-audit.ts`, `scripts/endgame-variants.ts`, `scripts/progression-sim.ts` (deterministyczne, prawdziwy silnik gry; wyniki to symulacje, nie pomiary).

- [x] **PR #31 (`fad7b33`)** — naprawy: tarcze dało się założyć dopiero po wyprowadzeniu slotu z podtypu `ARMOR_SHIELD` (w `item_proto` mają `WEAR_UNIQUE`); przycisk „Sprzedaj” sprzedaje wybraną sztukę (wcześniej mógł sprzedać przedmiot z Kamieniami Duszy); przedmioty czasowe wygasają w walce z bossem. Testy: `src/engine/endgame.audit.test.ts`.
- [x] Profile A–D dla 8 specjalizacji na poz. 30–120: niskie tempo 90+ bez ekwipunku to efekt braku wyposażenia i mikstur PE, nie błąd skalowania.
- [x] Pełna symulacja 1–120 w 4 scenariuszach: 17–34 h do 75 (cel D6: ≈ 60 h), 123–498 h do 120 (mediany).
- [x] Kontrola kalibracji D6: przyczyną szybszego tempa są umiejętności i mikstury PE (D6 liczona bez nich).
- [ ] Decyzje właściciela: E1 (krzywa 1–74), P1 (atak magiczny broni), P2 (szybkość ataku z przedmiotów), P3, G1 (wyposażenie 80–105), T1, B1, Y5, S1-W — sekcja 14 raportu.
- [ ] Pomiar na prawdziwym zapisie (eksport zapisu z iPhone’a).

## Etap 5: decyzje P1, P2, E1 — 18.12.2026 (PR #33, `b6fea0f`)

- [x] **P1** — atak magiczny broni z `item_proto` (`values[1..2]` + premia ulepszenia) w ataku magicznym.
- [x] **P2** — szybkość ataku z broni i bransolet (`APPLY_ATT_SPEED`), razem z Biologiem, limit +100%.
- [x] **E1** — krzywa EXP: dobry ekwipunek ≈ 150 h do 75 (symulacja: 148 h, mediana 8 specjalizacji); od 75 +1% kosztu na poziom; nagrody misji przeliczone proporcjonalnie. Kalibracja: `scripts/calibrate-exp-curve.ts`.
- [x] Korekta narzędzi audytu (pomiar kończył rozdziały kampanii) i przeliczenie liczb Etapu 4 — sekcja „Korekta” i 16 w `docs/endgame-progression-audit-2026-12.md`.
- [ ] Do decyzji: P3, G1 (wyposażenie 80–105), T1 (EXP 105–120), B1, Y5, S1-W.

## Etap 6: bilans sesji i ochrona Kamieni Duszy — 18.12.2026 (PR #35, `dafad80`)

- [x] Podsumowanie łupów pokazuje bilans sesji: zabicia, EXP, Yang z potworów, zużyte mikstury PE, ich koszt (ceny sklepu) i bilans Yang; ostrzeżenie, gdy mikstury kosztują więcej, niż daje polowanie.
- [x] Potwierdzenie przed sprzedażą przedmiotu z osadzonymi Kamieniami Duszy.
- [ ] Następne (plan 1.0): treści 53+ (druga saga), G1/T1 po decyzji właściciela, ulepszanie Kamieni Duszy (nowa mechanika — do decyzji), pomiar na prawdziwym zapisie, testy iOS/PWA.

## Etap 7: przerabianie, Przylądek Smoczego Ognia, Saga II — 18.12.2026 (PR #37 `20cf9ce`, PR #38 `ae597c3`, PR sagi II)

- [x] **G1** — przerabianie przedmiotu +9 na następny model +0 u Seon-Pyeonga (przepis 501), Jae-Seon Kima na Przylądku (610, od poz. 90) i zbroi/butów (530); łańcuchy z pola `refine` w `item_proto`; Kamienie Duszy przechodzą na nowy przedmiot. Reguła właściciela: Zatruty miecz +9 → Runiczny Miecz +0. Odłamki Energii u Alchemika (formuła Idle). Mieczy Cyjanitowych i „Smoka Mroku” nie ma w `item_proto` — łańcuch kończy się na poz. 87.
- [x] **T1** — mapa Przylądek Smoczego Ognia (poz. 90+, 15 potworów, 5 bossów, 2 Metiny wg Wiki); EXP i łupy do poz. 120 mimo różnicy 20 poziomów — tylko na tej mapie.
- [x] **Saga II „Smocze Ognie”** — 22 autorskie misje (rozdziały 7–11, poz. 59–116), cele z `mob_proto`, dwa pojedynki z bossami (Gnoll Lord, Martyaxwar ×5). Krzywa EXP ponownie skalibrowana (×1,22 od 50), by saga nie skróciła drogi do 75: R = 148,5 h (mediana), → 120 ≈ 490 h.
- [x] Decyzja: tempo 105–120 bez zmian (wariant c, ≈ 15 h/poziom w R) — celowo długi endgame (`docs/endgame-progression-audit-2026-12.md`, sekcja 17).

## Etap 8: decyzje P3, Y5, B1 — 18.12.2026

- [x] **P3** — szansa na podwójny EXP z przedmiotów (`APPLY_EXP_DOUBLE_BONUS`), także z bossów.
- [x] **Y5** — automatyczne Czerwone Mikstury z progiem ustawianym suwakiem (domyślnie 30%), sklep NPC, bilans sesji.
- [x] **B1** — bossowie zależni od wyposażenia: skalibrowana moc ataku, bez limitu % PŻ; +7 na poziomie bossa wygrywa na styk (87% walk), +4 — 47%, +9 — 95%. Narzędzie: `scripts/boss-gear-audit.ts`.
- [x] **S1-W** — bez zmian (decyzja właściciela).
- [x] Leczenie w walce z bossem z 5% skuteczności — Szaman Healer nie jest już niezniszczalny (+0: 32% wygranych, +7: 98%). Raport dla ChatGPT: `docs/raport-dla-chatgpt-2026-12-19.md`.

## Stage 9 (19.12.2026) — rozbudowa treści i audyt klas

- Saga III „Smocze Przebudzenie”: 8 misji (rozdziały 12–14, poz. 120) — Góry Grzmotu, Zbocze Gautama, Nefrytowa Zatoka,
  Nemere i Razador. Łącznie 60 misji w trzech sagach; czas dojścia do 120 bez zmian (symulacja).
- Dziennik sagi pokazuje wszystkie trzy sagi (wcześniej ukrywał rozdziały 7–11).
- Raporty: `docs/stage-9-report-2026-12.md` (indeks), audyt klas, ekwipunku 90–105, endgame 116–120, bossów, regresji 1–120,
  lista decyzji `docs/open-balance-decisions.md`. Wszystkie liczby to symulacje.
