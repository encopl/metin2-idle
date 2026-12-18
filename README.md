# Stones Chronicles – idle MMORPG (PWA) 0.9.0

> Dawniej „Metin2 Idle”. Od 18.12.2026 gra nosi nazwę **Stones Chronicles**. Mechaniki i dane nadal są inspirowane Metin2, ale nazwa i branding są samodzielne. Adres gry, repozytorium oraz techniczne identyfikatory zapisów (`metin2-idle-local`, `metin2-idle-save`) pozostały bez zmian, więc istniejące postacie działają dalej.

## Aktualny stan projektu

**Wersja online:** [Uruchom Stones Chronicles](https://encopl.github.io/metin2-idle/)

Aplikacja jest publikowana automatycznie z gałęzi `main` przez GitHub Actions i GitHub Pages. Ostatnie potwierdzone wdrożenie: 14.12.2026, commit `6f6fd535`. Po otwarciu na iPhonie użyj Safari → Udostępnij → Dodaj do ekranu początkowego.

Projekt jest rozwijanym prototypem PWA przeznaczonym do instalacji na iOS przez Safari. Zawiera lokalny zapis postaci, auto walkę, wybór klas i specjalizacji, katalog przedmiotów, bestiariusz oraz zaimportowane tabele dropu. To nadal nie jest ukończona gra ani natywna aplikacja App Store.

Dane źródłowe TMP4 2023 są oddzielone od danych importowanych z polskiej Wiki. Nie należy traktować ich jako oficjalnej, aktualnej bazy Gameforge PL. Brakujące dane pozostają jawnie nieuzupełnione.

Wieżę Demonów da się ukończyć (regeneracja wrogów jest wyłączona tylko w Wieży; po ukończeniu obowiązuje 30-minutowy cooldown). Znane ograniczenie: Ninja-łucznik ma trudności z Umarłym Rozpruwaczem na poziomach 60–99 z powodu 50% odporności na łuki z danych źródłowych `mob_proto`. Szczegóły w `docs/project-status.md`.

## Technologie
- React + TypeScript + Vite
- Dexie / IndexedDB dla lokalnych zapisów
- Web App Manifest + Service Worker dla PWA/offline
- JSON dla danych gry

## Uruchomienie developerskie
Wymagany Node.js 20.19+ lub 22.12+.

```bash
npm install
npm run dev
```

Budowanie:

```bash
npm run build
npm run preview
```

Gotowy katalog publikacyjny to `dist/`.

## Instalacja na iPhonie
1. Opublikuj zawartość `dist/` na hostingu HTTPS (np. GitHub Pages lub Cloudflare Pages).
2. Otwórz adres w Safari na iPhonie.
3. Wybierz Udostępnij → Dodaj do ekranu początkowego.
4. Uruchom ikonę gry i pozostaw ją otwartą online, aż zasoby zostaną pobrane.
5. Następnie sprawdź tryb samolotowy. Gra powinna uruchamiać się z cache.

PWA na iOS wymaga HTTPS do działania Service Workera. Pierwsze uruchomienie i pobranie pełnej paczki wymaga internetu. Dane IndexedDB i cache zajmują miejsce na urządzeniu i mogą podlegać ograniczeniom systemowym.

## Zapisy
Postać jest przechowywana w IndexedDB na urządzeniu. W zakładce Opcje można eksportować i importować plik zapisu. Eksport jest zalecany przed czyszczeniem danych Safari lub reinstalacją.

## Zasady danych Wiki
- Dane źródłowe będą importowane oddzielnie od balansu gry.
- Każdy rekord powinien zawierać identyfikator/tytuł źródłowy, URL, datę importu i pola pochodzenia.
- Nieznane wartości pozostają `null`; brak danych nie może być zastępowany domysłami.
- Przed masowym pobieraniem trzeba sprawdzić warunki korzystania, prawa do baz danych i licencje poszczególnych zasobów. Grafiki należy zastąpić własnymi lub licencjonowanymi.

## Auto Combat i Idle – wersja 0.2.0
- Walka automatyczna działa w pętli symulacji sekundowej, zarówno gdy aplikacja jest otwarta, jak i po rozliczeniu czasu offline.
- Stan przeciwnika i zegary ataku są zapisywane w IndexedDB, więc postęp walki nie resetuje się między kolejnymi sekundami ani po zamknięciu aplikacji.
- Postać otrzymuje EXP i Yang za pokonanych przeciwników; awans zwiększa HP, atak i obronę.
- Auto Combat można wstrzymać i wznowić.
- Wyprawy treningowe mają czas 15, 30 lub 60 minut; kończą się także podczas nieobecności i przyznają EXP/Yang po powrocie.
- Rozliczanie nieobecności jest ograniczone do 8 godzin na jedno uruchomienie.
- W wersji prototypowej przeciwnik „Konstrukt treningowy” i wyprawy treningowe są wyłącznie autorskim balansem testowym. Nie są danymi z Metin2 Wiki. Nie ma jeszcze dropu przedmiotów.
- Schemat IndexedDB został podniesiony do wersji 2, z migracją istniejących zapisów.

## Kolejne etapy
1. Zainstalować zależności i wykonać pełny build w środowisku z dostępem do npm.
2. Przetestować instalację PWA, cache i rozliczanie offline na iOS Safari.
3. Dokończyć importer MediaWiki API i wykonać próbkę z realnej Wiki.
4. Podłączyć zweryfikowane potwory, mapy, umiejętności i tabele dropu; usunąć przeciwnika testowego.
5. Dodać ekwipunek, przedmioty, ulepszanie, questy, NPC i balans Idle.
6. Testować aktualizacje bez utraty zapisów oraz pełną pracę offline.

Importer Wiki (wersja początkowa) znajduje się w `importer/metin2-wiki-importer/`. Jego status i ograniczenia opisuje `STATUS.md`.


## Polowania na bossów (v0.3)

- Każdy boss ma osobny cooldown 30 minut liczony od jego pokonania.
- Cooldown jest zapisywany w lokalnym zapisie postaci i działa po zamknięciu aplikacji.
- Walka wymaga zweryfikowanych pól HP, ataku, EXP i Yang. Jeśli Wiki nie dostarcza pola, pozostaje `null` i boss nie jest udostępniany do walki.
- Dane bossów po imporcie trafiają do `public/data/bosses.json`; wpisy są pochodną kategorii `Kategoria:Potwory/Bossy`.
- Nie wprowadzamy fikcyjnych statystyk.


## Aktualizacja v0.3.0 – polowania na bossów

Wyprawy czasowe zostały zastąpione listą bossów. Po pokonaniu danego bossa jego osobisty respawn/cooldown wynosi 30 minut i jest przechowywany lokalnie. Cooldown działa również po zamknięciu aplikacji.

Dane bossów są ładowane z `public/data/bosses.json`. Ten plik jest generowany przez importer. Walka jest dostępna wyłącznie wtedy, gdy rekord ma źródłowe HP, zakres ataku, EXP i Yang. Brakujące wartości pozostają `null`; boss z niekompletnymi danymi jest widoczny, ale nie można go zaatakować.

Pełny import Wiki nie został wykonany w środowisku budowania, ponieważ nie ma ono dostępu DNS do serwera Wiki. W `../metin2_importer` znajduje się importer i instrukcja uruchomienia próbki oraz pełnego importu na komputerze z internetem.


## Import potworów 1–25

Zaimportowano indeks 59 nazw potworów ze strony Wiki `Potwory 1 - 25 poziom` (rewizja 119859). Strona indeksowa udostępnia nazwy, poziomy i mapy. Szczegółowe statystyki, stopnie, EXP, Yang i drop pozostają `null` do czasu odczytu i walidacji indywidualnych kart potworów. Raport: `public/data/monster_import_report.json`.


## Database update v0.5.0

Monster index extended through levels 1–50. The 26–50 Wiki index contributes names, displayed levels, maps and elements only. Detailed combat stats and drop remain null pending individual page extraction. Bera has a malformed displayed level (`3`) in the source index and is retained with normalized level null.


Current database snapshot: 165 unique monster records from the level-index pages 1–25 and 26–50. The 26–50 page contributes 106 new rows. One source anomaly (Bera level displayed as `3`) is preserved as raw display and normalized level null.


### Import 51–75 poziom (v0.6.0)

Zaimportowano 153 unikalne rekordy z tabeli Wiki, zachowując poziom, lokalizacje, żywioł i status eventowy. Powtórzony wpis tego samego potwora przy poziomach 62 i 64 scalono w jeden rekord z oboma poziomami źródłowymi. Statystyki walki i dropu pozostają null, jeśli nie występują w tabeli indeksowej.


## Import potworów 76–100 (v0.7.0)

Dodano 111 unikalnych rekordów z tabeli [Potwory 76–100 poziom](https://pl-wiki.metin2.gameforge.com/index.php/Potwory_76_-_100_poziom) (rewizja 140801). Zachowano poziom, lokalizacje, żywioł i oznaczenie eventowe. Statystyki walki i dropu nieobecne w indeksie pozostają null.


## Import bazy potworów – 2026-12-12

Dodano listy potworów z zakresów 101–108, 109–125 oraz Potwory Yohara. Import zawiera nazwy, poziomy, mapy i żywioły widoczne na stronach indeksowych. Szczegółowe statystyki pozostają null do czasu importu kart indywidualnych.


## Import katalogu potworów – kategoria Wiki (częściowy)

- `public/data/monster_catalog.json`: 200 nazw zebranych z indeksu kategorii.
- `public/data/monster_catalog_report.json`: raport zakresu i brakujących pól.
- Ostatnia strona zaimportowana w tej iteracji: druga strona kategorii „Potwory” (w widoku Wiki do 200 stron na stronę).
- To nie jest pełny import kategorii (Wiki pokazuje 1231 stron) ani szczegółowych kart. Brakujące wartości pozostają nieuzupełnione.


## Import prototypów TMP4 (2023)

- `public/data/proto_items.json`: 5 743 rekordy przedmiotów z `item_proto`, połączone z nazwami z `item_names_en`.
- `public/data/proto_mobs.json`: 1 334 rekordy potworów z `mob_proto`, połączone z nazwami z `mob_names_en`.
- Import zachowuje VNUM-y, typy, limity, bonusy, wartości, ulepszanie, HP, zakres DMG, DEF, EXP, Yang, odporności, enchanty i umiejętności.
- Raport i metadane źródła: `public/data/proto_import_report.json`.
- Źródło: [giosoares101/metin2-server](https://github.com/giosoares101/metin2-server), gamefiles TMP4 wskazane w upstream README jako wersja 2023-08-05.
- To nie jest oficjalny dump Gameforge PL. Nazwy w tej paczce są angielskie. `mob_proto` nie zawiera tabel procentowych dropu; pole `dropItem` jest jedynie VNUM-em powiązanego przedmiotu.
- Dane prototypów są odseparowane od rekordów polskiej Wiki i nie nadpisują jej danych.
- Uwaga licencyjna: upstream ostrzega, że wykorzystanie komercyjne wymaga odpowiednich licencji. Przed publiczną dystrybucją lub monetyzacją gry należy zweryfikować prawa do tych danych.

## Metin2DB PL source import

A resumable Playwright importer is available in `importer/metin2db-importer/`. A GitHub Actions workflow can run it from the repository's Actions tab (`Import Metin2DB PL`) without a local PC. First run with a small limit (e.g. 20), inspect `public/data/metin2db/import_report.json`, then run with limit `0` for all discoverable entries. Image mirroring is optional and should only be enabled when asset-use rights are confirmed.

The current checked-in Metin2DB data is a four-record verified sample only. See `public/data/metin2db/import_report.json`; it is not the full database.


## Import prototypów TMP4 – polska lokalizacja (v0.8.0)

- `public/data/proto_items.json`: 5 743 przedmioty z `item_proto`, z nazwami PL dopasowanymi po VNUM.
- `public/data/proto_mobs.json`: 1 334 potwory z `mob_proto`, z nazwami PL dopasowanymi po VNUM.
- `public/data/drop_tables.json`: 578 grup i 4 342 wpisy; plik zachowuje również rekordy archiwalne i niekompletne.
- Bestiariusz pokazuje przedmioty z tabel dropu i surową wartość `chanceRaw`; nie opisuje jej jako uniwersalnego procentu. Silnik obsługuje rozpoznane grupy `drop`, `kill` i `limit` według neutralnych formuł opisanych w `docs/drop-mechanics-tmp4.md`.
- W Bestiariuszu można wybrać zwykłego potwora jako cel polowania. Auto walka wykorzystuje jego HP, średni zakres DMG, DEF, EXP i średnią nagrodę Yang; wybrany cel jest zapisywany w postaci i działa przy rozliczaniu offline.
- Bossowie/King nie są dostępni jako zwykłe cele polowania; pozostają w oddzielnym module bossów.
- Źródło: `giosoares101/metin2-server`, pliki TMP4 z 2023-08-05. To nie jest oficjalny dump Gameforge PL. Przed publiczną dystrybucją należy zweryfikować licencje i prawa do danych.



## Zasada różnicy poziomów

- Jeśli postać ma co najmniej 20 poziomów więcej niż wybrany potwór, pokonanie go nie przyznaje EXP ani przedmiotów z dropu.
- Yang pozostaje rozliczany według danych celu; ograniczenie dotyczy EXP i dropu przedmiotów.
- Gdy poziom potwora nie jest znany (`null`), system nie zakłada różnicy poziomów i nie nakłada tej blokady.
- Brak dodatkowego mnożnika EXP nie jest zgadywany: silnik zachowuje bazowe EXP z rekordu źródłowego.


## Audyt mechaniki dropu TMP4

W `docs/drop-mechanics-tmp4.md` opisano semantykę `Type=drop`, `Type=kill` i `Type=limit` potwierdzoną w kodzie TMP4. Silnik wykonuje te trzy typy w neutralnym modelu bez modyfikatorów premium, eventów i tabel różnicy poziomów; nie jest to pełna emulacja serwera. Wpisy z nieznanym typem lub bez dopasowania VNUM pozostają nieaktywne. Dane TMP4 nie są oficjalną bazą Gameforge PL.


## Audyt ekonomii Yang

W `docs/yang-economy-audit.md` zestawiono źródła Yang z normalnego polowania i bossów, nagrody wypraw oraz oczekiwany koszt autorskiego ulepszania +0–+9. Audyt potwierdza, że wielomilionowe rekordy należą do bossów/królów wyłączonych ze zwykłego wyboru celu; wartości źródłowe pozostawiono bez zmian.

## Audyt ulepszania przedmiotów TMP4

Dodano bezpieczny podgląd kolejnego poziomu ulepszania na podstawie pól `refine` i `refineSet` w item_proto. W zaimportowanym katalogu 2 724 przedmioty wskazują istniejący kolejny VNUM. W chwili wykonania audytu nie aktywowano jeszcze ulepszania: snapshot nie zawierał tabeli SQL `refine_proto`, która definiuje materiały, koszt Yang i prawdopodobieństwo. Późniejszy etap dodał jawny balans Idle oparty na Yang, bez fikcyjnych materiałów. Szczegóły audytu: `docs/refinement-audit-tmp4.md`.

## Umiejętności klasowe i specjalizacje

- Każda z ośmiu specjalizacji ma przypisaną umiejętność automatycznie używaną w walce: Body – Wir Miecza, Mental – Duchowe Uderzenie, WP – Uderzenie Palcem, BM – Mroczne Uderzenie, Smok – Strzelający Smok, Leczenie – Rzut Piorunem, Sztylety – Zasadzka, Łuk – Powtarzalny Strzał.
- Czasy ładowania i koszty PE prezentowane w grze pochodzą z zaimportowanych rekordów polskiej Wiki; każda umiejętność ma odnośnik do źródła.
- Silnik automatycznie rzuca umiejętność po upływie cooldownu zarówno w zwykłej walce, jak i podczas polowania na bossa. Zegar umiejętności jest zapisywany w stanie walki.
- Wartość dodatkowych obrażeń umiejętności (80% ataku postaci) jest autorskim balansem Idle, a nie wzorem obrażeń Gameforge.
- Postać ma pasek PE: regeneracja wynosi 1 PE co 5 sekund, a maksymalna pula zaczyna się od 105 PE i rośnie o 5 PE na poziom. Regeneracja działa także podczas wypraw i walk z bossami.
- Rzucenie umiejętności wymaga jednocześnie gotowego cooldownu i pełnego kosztu PE z Wiki; energia jest odejmowana przy rzuceniu. Przy braku PE zegar cooldownu pozostaje gotowy, a umiejętność zostanie użyta po zgromadzeniu wymaganej energii.
- PE, maksymalna pula i częściowy zegar regeneracji są zapisywane lokalnie i uwzględnione w migracji oraz imporcie starszych zapisów.
- Premie specjalizacji do ataku, obrony i HP są również autorskim balansem Idle.

## Statystyki i punkty statusu

- Nowe postacie otrzymują startowe wartości WIT/INT/SIŁ/ZRĘ zgodne z polską Wiki: Wojownik 4/3/6/3, Sura 3/5/5/3, Szaman 4/6/3/3, Ninja 3/3/4/6.
- Za awans postać otrzymuje 3 punkty statusu do rozdania, maksymalnie do poziomu 90; każdą statystykę można podnieść do 90.
- WIT zwiększa maksymalne PŻ o 40 za punkt oraz obronę o 3 na każde 4 punkty. INT zwiększa maksymalne PE o 20 za punkt.
- SIŁ i ZRĘ zwiększają wartość ataku zależnie od klasy według tabeli Wiki; szczegółowe wartości ataku magicznego, obrony magicznej i uników opisano w osobnej sekcji poniżej.
- Punkty statusu, wartości atrybutów i ich premie są przechowywane w zapisie. Migracja IndexedDB i import starszych plików nadają brakujące wartości początkowe.
- Uwaga dotycząca tempa: Wiki opisuje przyznawanie trzech punktów na pierwszych trzech kulkach EXP przed awansem. Idle przyznaje je zbiorczo przy awansie poziomu, zachowując łączną pulę w uproszczonej pętli EXP.

Źródło: [Statystyki i Punkty Statusu – Metin2 Wiki PL](https://pl-wiki.metin2.gameforge.com/index.php/Statystyki_i_Punkty_Statusu), [Okno Statusu – Metin2 Wiki PL](https://pl-wiki.metin2.gameforge.com/index.php/Okno_Statusu).

## Atak magiczny, obrona magiczna i uniki

- INT daje +2 magicznego ataku oraz +1 magicznej obrony za punkt statusu.
- WIT daje +1 magicznej obrony za każde 3 punkty.
- ZRĘ zwiększa wartość uników według progów Wiki: 1 unik na 2 punkty do wartości 10, następnie 1 na 3 punkty do 20 i 1 na 4 punkty do 30.
- Każdy awans poziomu zwiększa bazowy atak magiczny o 2 i bazową obronę magiczną o 1; wartości bazowe są zapisywane i migrowane dla starszych postaci.
- Dla Szamana uwzględniono cykliczny przyrost ataku od INT (1→1→1→2→0→2→1→1→2), a także 1 ataku za każde 3 punkty ZRĘ.
- Karta postaci pokazuje teraz osobno atak magiczny, obronę magiczną i uniki. Są to wartości wyliczane z bazy poziomu i statusu.
- Nie stosujemy jeszcze uników jako procentowej szansy ani nie odejmujemy obrony magicznej od ataków potworów: źródłowe dane celów nie określają typu obrażeń każdego ataku. Te efekty zostaną podłączone, gdy model ataków rozróżni obrażenia fizyczne i magiczne.

Źródło: [Statystyki i Punkty Statusu – Metin2 Wiki PL](https://pl-wiki.metin2.gameforge.com/index.php/Statystyki_i_Punkty_Statusu), [Okno Statusu – Metin2 Wiki PL](https://pl-wiki.metin2.gameforge.com/index.php/Okno_Statusu).
## Typy obrażeń i obrona w walce

- Importowany `battleType` potwora jest zachowywany w wybranym celu polowania. Ataki `MAGIC` trafiają w obronę magiczną; ataki pozostałych typów są rozliczane jako fizyczne.
- Przy atakach fizycznych używana jest obrona fizyczna; uniki są osobnym testem dla zwykłych ataków dystansowych. Przy atakach magicznych używana jest obrona magiczna.
- Odporność `magic` potwora z prototypu redukuje obrażenia magicznego skilla. Dla starszych zapisów bez typu ataku przyjmowany jest bezpieczny wariant `MELEE`.
- Typy wybranych umiejętności sprawdzono w kartach Wiki: Wir Miecza, Duchowe Uderzenie, Uderzenie Palcem, Zasadzka i Powtarzalny Strzał są fizyczne; Mroczne Uderzenie, Strzelający Smok i Rzut Piorunem są magiczne.
- W Idle nadal stosowany jest autorski mnożnik dodatkowych obrażeń 80%. To nie jest oficjalny wzór obrażeń Metin2; model nie odtwarza jeszcze wszystkich modyfikatorów serwera ani wszystkich efektów specjalnych umiejętności. Przebicie obrony jest już obsługiwane według konwersji punktów TMP4.
- Bonusy INT, WIT, SIŁ, ZRĘ i uników z założonego ekwipunku wpływają na pochodne statystyki. Przy zdjęciu przedmiotu PE i PŻ są ograniczane do nowych maksimów.

Źródła: [Statystyki i Punkty Statusu](https://pl-wiki.metin2.gameforge.com/index.php/Statystyki_i_Punkty_Statusu), [Okno Statusu](https://pl-wiki.metin2.gameforge.com/index.php/Okno_Statusu), [Wojownik – Umiejętności](https://pl-wiki.metin2.gameforge.com/index.php/Wojownik/Umiej%C4%99tno%C5%9Bci), [Sura – Umiejętności](https://pl-wiki.metin2.gameforge.com/index.php/Sura/Umiej%C4%99tno%C5%9Bci), [Szaman – Umiejętności](https://pl-wiki.metin2.gameforge.com/index.php/Szaman/Umiej%C4%99tno%C5%9Bci), [Ninja – Umiejętności](https://pl-wiki.metin2.gameforge.com/index.php/Ninja/Umiej%C4%99tno%C5%9Bci).
## Rozwój umiejętności specjalizacji

- Za każdy awans poziomu postać otrzymuje 1 punkt umiejętności; punkty są zapisywane i uwzględniane w eksporcie/importcie postaci. Starsze zapisy otrzymują wyrównanie punktów według dotychczasowego poziomu.
- Punkty można rozdawać od poziomu 5. W tej wersji rozwijana jest jedna umiejętność przypisana do wybranej specjalizacji; pierwsze wydane oczko odblokowuje automatyczne używanie skilla.
- Maksymalnie można zainwestować 20 punktów. Każdy punkt po pierwszym zwiększa autorski mnożnik dodatkowych obrażeń Idle o 5 punktów procentowych. Koszt PE i cooldown pozostają przypisane do danej umiejętności.
- To uproszczony etap systemu rozwoju: Wiki opisuje sześć umiejętności dla każdej klasy, wybór profesji od poziomu 5 oraz przejścia podstawowy → Mistrz → Wielki Mistrz → Perfekcyjny Mistrz. W grze Idle obecnie dostępny jest jeden skill na specjalizację i podstawowa pula 20 punktów; księgi, losowy awans 17–20, stopnie M/G/P i pozostałe umiejętności klasowe będą osobnym etapem.
- Punkty umiejętności są odrębne od punktów statusu. W grze Metin2 każdy awans poziomu daje punkt umiejętności, a punkty statusu są przyznawane osobno.

Źródła: [Umiejętności – Metin2 Wiki PL](https://pl-wiki.metin2.gameforge.com/index.php/Umiej%C4%99tno%C5%9Bci), [Pierwsze kroki do poziomu 5](https://pl-wiki.metin2.gameforge.com/index.php/Pierwsze_kroki_do_poziomu_5), [Poziom](https://pl-wiki.metin2.gameforge.com/index.php/Poziom).
## Księgi umiejętności i mistrzostwo

- Plecak rozpoznaje Księgę Umiejętności VNUM 50300 oraz Kamień Duchowy VNUM 50513 z prototypu TMP4 PL. Księgi są obecne w zaimportowanych tabelach dropu; ich `chanceRaw` pozostaje wartością źródłową, nie deklarujemy z niej procentowej szansy.
- W prototypie podstawowe szkolenie kończy się na 17/17 punktach i automatycznie odblokowuje M1. Starsze zapisy z 18–20 punktami są migrowane do limitu 17.
- M1–G1 działa według polskiej Wiki: każda próba zużywa jedną Księgę Umiejętności, szansa sukcesu wynosi 60%, a potrzeba 55 udanych odczytów. Postęp jest zachowywany po nieudanej próbie.
- Czas oczekiwania w Idle: po sukcesie cooldown wynosi dokładnie 24 godziny, po porażce 6 godzin. Następna data próby jest zapisywana w postaci i zachowuje się po zamknięciu aplikacji.
- Progi udanych odczytów odpowiadają tabeli Wiki: M2=1, M3=3, M4=6, M5=10, M6=15, M7=21, M8=28, M9=36, M10=45, G1=55.
- G1–P jest dostępne przez 10 udanych prób Kamieniem Duchowym. W Idle każda próba ma 60% szans powodzenia i zużywa kamień; cooldown wynosi 24 godziny po sukcesie oraz 6 godzin po porażce. Po 10 sukcesach umiejętność osiąga P. To uproszczona mechanika Idle; koszty punktów rangi z oryginalnego serwera nie są jeszcze modelowane.

Źródła: [Umiejętności](https://pl-wiki.metin2.gameforge.com/index.php/Umiej%C4%99tno%C5%9Bci), [Księga Umiejętności](https://pl-wiki.metin2.gameforge.com/index.php/Ksi%C4%99ga_Umiej%C4%99tno%C5%9Bci), [Kamień Duchowy](https://pl-wiki.metin2.gameforge.com/index.php/Kamie%C5%84_Duchowy).

## Umiejętności profesji

- Każda z ośmiu specjalizacji ma własny zestaw sześciu podstawowych umiejętności, oparty na tabelach polskiej Wiki: Wojownik Ciało/Mental, Sura Broń/BM, Szaman Smok/Leczenie i Ninja Sztylety/Łuk.
- Każda umiejętność ma niezależne punkty podstawowe (0–17), rangę, postęp ksiąg, postęp Kamieni Duchowych i własny czas następnej próby. Punkty umiejętności pozostają wspólną pulą postaci.
- Umiejętności atakujące i lecznicze są automatycznie używane w walce po ich odblokowaniu, z osobnymi zegarami cooldownu i kosztem PE. Leczenie uruchamia się, gdy PŻ spadnie poniżej 80%.
- Umiejętności wspomagające/pasywne dają uproszczone premie Idle po przydzieleniu punktów. Ich wartości są autorskim balansem, nie odwzorowaniem dokładnych buffów serwera.
- Rozwój ksiąg i kamieni działa osobno dla każdej umiejętności: 60% szansy, 24 godziny cooldownu po sukcesie i 6 godzin po porażce. Przedmiot jest zużywany przy każdej próbie.
- Stare zapisy zachowują rozwój dotychczasowej głównej umiejętności. Nowe postępy i czasy odnowienia są zapisywane oddzielnie dla każdej umiejętności.
- Dodatkowe umiejętności późniejszej aktualizacji (np. Riposta/Dopalacz i umiejętności czempiona) są poza podstawowym zestawem sześciu.

Źródła katalogu: [Wojownik](https://pl-wiki.metin2.gameforge.com/index.php/Wojownik/Umiej%C4%99tno%C5%9Bci), [Sura](https://pl-wiki.metin2.gameforge.com/index.php/Sura/Umiej%C4%99tno%C5%9Bci), [Szaman](https://pl-wiki.metin2.gameforge.com/index.php/Szaman/Umiej%C4%99tno%C5%9Bci), [Ninja](https://pl-wiki.metin2.gameforge.com/index.php/Ninja/Umiej%C4%99tno%C5%9Bci).

## Efekty walki i identyfikacja umiejętności

- Każda z 48 umiejętności ma własną ikonę w panelu rozwoju.
- Użycie umiejętności może wywołać efekt statusowy zgodnie z jej opisem: trucizna (12 s), podpalenie (9 s) albo ogłuszenie (2 s). Szanse i czasy są autorskim balansem Idle.
- Trucizna zadaje co 3 sekundy 1,5% bazowego HP zwykłego potwora; podpalenie 2%. W walce z bossami obrażenia okresowe są ograniczone do 0,8% i 1% bazowego HP bossa na tick.
- Cios krytyczny ma bazową szansę 10%, rosnącą o 0,2 punktu procentowego za każdy podstawowy punkt rozwinięcia użytej umiejętności; bonus krytyczny z ekwipunku jest przeliczany z surowych punktów według TMP4. Obrażenia krytyczne ×2.
- Ogłuszenie blokuje kolejny atak przeciwnika. Efekty są zapisywane w stanie walki i pokazywane jako znaczniki podczas walki.
- Wszystkie wartości szans, obrażeń okresowych i czasu efektów to balans autorski, a nie deklaracja dokładnych parametrów oficjalnego serwera.



## Audyt mechaniki walki TMP4

W `docs/combat-mechanics-tmp4.md` zapisano reguły potwierdzone w kodzie serwera: przeliczanie krytyka i przebicia, blok i unik, typy ataków potworów oraz odporności na subtype broni, łuk i magię. Dokument osobno opisuje uproszczenia autorskiego balansu Idle, aby nie mieszać ich z mechaniką źródłową.


### Enchanty potworów i bossów

Z prototypu TMP4 po dokładnym VNUM importowane są również enchanty ataków. Silnik obsługuje truciznę, korektę jej szansy zależną od różnicy poziomów, redukcję obrażeń przez `APPLY_POISON_REDUCE`, ogłuszenie oraz krytyki i przebicia w magicznych atakach potworów. Efekty gracza są zapisywane i rozliczane także w walce offline. Bonus `APPLY_STUN_PCT` z wyposażenia zwiększa szansę ogłuszenia przeciwnika w zwykłej walce i podczas polowania na bossa. Spowolnienie ruchu nie wpływa na tempo walki Idle i nie jest symulowane. Szczegóły źródłowe: `docs/combat-mechanics-tmp4.md`.


## Odporności żywiołowe – rozszerzenie

- Mechanika wyposażenia rozpoznaje sześć żywiołów celu: ogień, wiatr, błyskawice, lód, ziemię i mrok.
- Ta sama mapa bonusów działa dla zwykłych potworów i bossów: odpowiednio `APPLY_RESIST_FIRE`, `APPLY_RESIST_WIND`, `APPLY_RESIST_ELEC`, `APPLY_RESIST_ICE`, `APPLY_RESIST_EARTH` i `APPLY_RESIST_DARK`.
- Odporność z ekwipunku jest sumowana, a następnie ograniczana do 75%. Nieznane typy i neutralny żywioł nie przyznają fikcyjnej odporności.
- Podsumowanie bonusów bossowych pokazuje również odporności na lód, ziemię i mrok.
- Testy obejmują wszystkie sześć żywiołów osobno dla zwykłych potworów i bossów. Wartości limitu są balansem Idle; nie należy ich traktować jako kompletnego odtworzenia serwerowych wzorów PvM.

## Ulepszanie przedmiotów – pierwszy etap

- Przedmioty w plecaku zapisują własny poziom ulepszenia (+0 do +9); migracja bazy Dexie v12 uzupełnia starsze zapisy poziomem +0.
- Przycisk ulepszania pojawia się, gdy prototyp przedmiotu wskazuje istniejący kolejny VNUM przez pole `refine`.
- Sukces zamienia jedną sztukę na przedmiot z kolejnego VNUM. Poziom ulepszenia jest zachowywany jako osobne pole zapisu.
- Niepowodzenie pobiera koszt Yang, ale nie niszczy przedmiotu i nie obniża jego poziomu.
- Aktualny autorski balans Idle: szanse +0→+1 do +8→+9 wynoszą kolejno 90%, 85%, 80%, 70%, 60%, 50%, 40%, 30% i 20%; koszty wynoszą 1 000, 2 500, 5 000, 10 000, 20 000, 40 000, 75 000, 125 000 i 200 000 Yang.
- To jawna tabela balansu Idle, a nie odtworzenie serwerowej `refine_proto`. Materiały i kamienie ulepszające zostaną podłączone dopiero po imporcie wiarygodnych receptur; gra nie udaje, że zna brakujące koszty materiałowe.
- Ulepszanie działa także na już założonym wyposażeniu; po sukcesie aktualizowane są VNUM, nazwa, wartości i bonusy z kolejnego rekordu prototypu. Przy zdejmowaniu lub zamianie przedmiotu poziom ulepszenia jest zachowywany.
- Stosy dropu +0 są rozdzielane od przedmiotów ulepszonych, nawet jeśli mają ten sam VNUM, aby zwykły drop nie usuwał poziomu ulepszenia.


## Kontrakt importu receptur ulepszania

- `public/data/refine_recipes.json` jest jawnym punktem wejścia dla receptur, ale obecnie zawiera pustą listę i status `no_verified_refine_proto`.
- `src/game/refineRecipes.ts` odwzorowuje strukturę TMP4 `TRefineTable`: `id` mapowane na `refineSet`, `prob` na szansę 1–100, `cost` na Yang oraz `material_count` i pary `vnumN/countN` na maksymalnie pięć materiałów. Receptura jest identyfikowana wyłącznie przez `refineSet`, a nie poziom ulepszenia. Odrzucane są błędne rekordy i powtórzone ID.
- Zwykła ścieżka `DoRefine` w audytowanym kodzie TMP4 pobiera materiały i Yang, a po niepowodzeniu usuwa przedmiot bazowy. Scrollowe warianty mają osobne reguły opisane poniżej.
- Ten adapter nie aktywuje samodzielnie materiałowych kosztów w rozgrywce. Najpierw należy zaimportować i zweryfikować rzeczywistą tabelę `refine_proto` z kompatybilnego źródła serwera.
- Dopóki wiarygodna tabela nie jest dostępna, działa wyłącznie jawny, autorski balans Idle opisany wyżej: Yang-only, bez materiałów, a przedmiot pozostaje po porażce. Jest to celowe uproszczenie, nie zachowanie TMP4. Nie przypisujemy losowych VNUM-ów do materiałów.

### Źródłowa semantyka TMP4 `DoRefine`

W repozytorium `giosoares101/metin2-server`:
- `TRefineTable` zawiera `id`, `material_count`, `cost`, `prob` oraz tablicę materiałów `{vnum,count}`.
- `item_proto.refine_set` jest kluczem receptury; pole nie opisuje poziomu.
- Standardowe `CHARACTER::DoRefine` sprawdza Yang i materiały, zużywa materiały przed losowaniem, a przy porażce usuwa przedmiot bazowy i pobiera opłatę.
- Szansa jest losowana jako liczba 1–100 i porównywana z `prob`. Ścieżka gildyjna lub money-only modyfikuje wynik o 10 punktów.
- Ulepszanie ze zwojem ma oddzielną ścieżkę, scroll może chronić przed zniszczeniem lub zmieniać rezultat; nie należy utożsamiać jej z `DoRefine`.

Źródła audytu: `src/common/tables.h` (`TRefineTable`), `src/game/src/char_item.cpp` (`DoRefine` i `DoRefineWithScroll`), `src/game/src/refine.cpp` (`CRefineManager`).

Import receptur (po uzyskaniu eksportu SQL `refine_proto` do JSON):

```bash
node scripts/import-refine-proto.mjs ./refine_proto.json
# albo bezpośrednio z pliku locale/common/refine_table.txt:
node scripts/import-refine-proto.mjs ./refine_table.txt
```

Importer przyjmuje eksport JSON (`id, material_count, cost, prob, vnum0/count0 … vnum4/count4` lub `refineSet, successChance, yangCost, materials`) oraz źródłowy tekst `locale/common/refine_table.txt` w formacie 15 kolumn: `id`, pięć par `vnum/count`, `cost`, `src_vnum`, `result_vnum`, `prob`. Dwa pola VNUM z końca pliku klienta są pomijane, ponieważ serwer TMP4 ładuje recepturę z `id/cost/prob/materials`. Każdy rekord i para materiału są walidowane; błędny wiersz lub duplikat ID przerywa import bez zapisu częściowego. Po imporcie aplikacja odczyta receptury z `public/data/refine_recipes.json`.


### Źródłowa semantyka TMP4 `DoRefineWithScroll`

Moduły `src/game/refineScrolls.ts` i `src/game/refineScrollUsage.ts` odwzorowują reguły z `char_item.cpp`. Typ zwoju jest rozpoznawany po `ITEM_USE/USE_TUNING` i enumie `values[0]`; potwierdzone VNUM-y są pobierane z `public/data/proto_items.json`:
- `value[0]` zwoju jest enumem: CHUKBOK=0, HYUNIRON_CHN=1, YONGSIN=2, MUSIN=3, YAGONG=4, MEMO=5, BDRAGON=6. To nie są VNUM-y przedmiotów.
- CHUKBOK używa bazowej szansy receptury; przy porażce obniża przedmiot do `GetRefineFromVnum()`, jeśli taki wariant istnieje, w przeciwnym razie zachowuje go.
- HYUNIRON_CHN używa bazowej szansy i niszczy przedmiot po porażce.
- YONGSIN używa tabeli szans dla poziomów +0..+8: 100, 75, 65, 55, 45, 40, 35, 25, 20%.
- YAGONG używa tabeli: 100, 100, 90, 80, 70, 60, 50, 30, 20%.
- MUSIN ma 100% powodzenia, ale tylko do +3; MEMO ma 100%, jeśli poziom przedmiotu odpowiada wartości `value[1]` zwoju.
- BDRAGON ma 80% i jest dopuszczony wyłącznie dla kamienia Metin na +4.
- Warianty bez flagi niszczenia po porażce próbują użyć `GetRefineFromVnum()`; gdy brak niższego VNUM-u, przedmiot zostaje zachowany. Materiały i Yang są pobierane także przy niepowodzeniu; zwój jest zużywany przy wykonaniu próby.

Ważne: w źródłowym kodzie HYUNIRON_CHN ma tablicę prawdopodobieństw zadeklarowaną, ale nie jest nią przypisywana `success_prob`; pozostaje bazowa szansa receptury. Dwie dodatkowe tablice `*_euckr` są w tym fragmencie nieużywane. Reguły są zaimplementowane i przetestowane. Próba zwoju wymaga prawdziwej receptury `refine_proto`, zużywa materiały, Yang i zwój, a po porażce stosuje zachowanie właściwe danemu enumowi. UI ekwipunku udostępnia użycie zwoju na przedmiocie z pasującym `RefineSet`.


### Drop zwojów ulepszania – zasady gry Idle

Reguły znajdują się w `src/game/refineScrollDrops.ts` i są podłączone do nagród za pokonanie zwykłych mobów, Metinów oraz bossów:
- **Zwój Błogosławieństwa:** zwykłe moby po osiągnięciu przez postać poziomu 50; Metiny od poziomu 50 Metina; bossowie od poziomu 50 bossa.
- **Magiczne Żelazo:** Metiny i bossowie od poziomu 75, pod warunkiem że postać również osiągnęła poziom 75. Nie wypada ze zwykłych mobów.
- **Memo:** pula dropu każdego bossa, bez ograniczenia poziomu bossa.
- **Pozostałe zwoje** (Yongin, Musina, Yagong i Błękitnego Smoka): losowa pula ze zwykłych mobów po osiągnięciu przez postać poziomu 50, a także z Metinów i bossów.

Ponieważ nie podałeś jeszcze indywidualnych szans, na start przyjęto jawny, autorski rate Idle: 5% na jeden losowy zwój z puli danego źródła przy kwalifikującym się zabiciu. W obrębie puli każdy typ ma równą szansę wyboru. Wartość jest skoncentrowana w jednej stałej `REFINE_SCROLL_DROP_CHANCE`, aby późniejszy balans był prosty. To nie jest twierdzenie o oficjalnym dropie TMP4. Z `public/data/proto_items.json` potwierdzono m.in. Zwój Błogosławieństwa (25040), enum HYUNIRON_CHN / Magiczny Kamień (25041), Zwój Boga Smoków (39022), Zwój Wojny (39014), Podręcznik Kowala (39007) oraz Memo +4/+5 (70027/70028). Dropy tych wariantów zapisują rzeczywiste VNUM-y i nazwy z prototypu. W tym snapshotcie nie znaleziono przedmiotu z enumem BDRAGON=6, dlatego Zwój Błękitnego Smoka pozostaje wewnętrznym wpisem bez wymyślonego VNUM-u.


## Audyt zgodności tabeli ulepszania

Przed importem zewnętrznego `refine_table.txt` można wykonać raport porównujący identyfikatory receptur z `RefineSet` w `item_proto` oraz VNUM-y materiałów z katalogiem przedmiotów:

```bash
node scripts/validate-refine-proto.mjs ./refine_table.txt ./public/data/proto_items.json
```

Audyt jest tylko do odczytu. Wypisuje brakujące receptury, dodatkowe/osierocone zestawy, brakujące VNUM-y materiałów, duplikaty i błędne linie. Zgodność identyfikatorów nie dowodzi zgodności wersji serwera ani poprawności kosztów i szans; raport nie aktywuje ulepszania i nie zmienia `refine_recipes.json`.


### Przedmioty wyłączone z rozgrywki

- Księga Zapomnienia (VNUM `70037`, typ `ITEM_SKILLFORGET`) nie występuje w katalogu gry, nie może zostać zdobyta z dropu ani pozostać w zaimportowanym ekwipunku lub wyposażeniu.
- Opaska Zapomnienia jest również blokowana po nazwie, na wypadek pojawienia się jej w przyszłych danych.
- Rekord Księgi Zapomnienia pozostaje w surowym `proto_items.json` wyłącznie jako część archiwalnego dumpa TMP4; warstwa gry go odfiltrowuje. Księgi Umiejętności używane do rozwoju umiejętności pozostają bez zmian.


## Warianty usług ulepszania

- Dodano `src/game/refinementQuote.ts` jako wspólny walidator i kalkulator kosztu dla ulepszania u kowala gildyjnego, wariantu Yang-only oraz darmowego ulepszania questowego.
- Każdy wariant wymaga jawnego `successChance`, kosztu, listy materiałów i identyfikatora źródła. Moduł nie wymyśla szans ani cen.
- Yang-only nie może pobierać materiałów, a wariant quest-free musi mieć zerowy koszt Yang i pustą listę materiałów.
- Rzut 1–100 zwraca dokładny koszt do atomowego rozliczenia przez silnik. Moduł nie zmienia jeszcze zapisu postaci ani UI; integracja wymaga podłączenia zweryfikowanych receptur i warunków questów.
- Testy obejmują granice szansy, walidację kosztów i materiałów oraz darmowy wariant questowy.


## Skrzynia Zwierzaka i kompani

- Każdy rodzaj wyprawy (trening, eksploracja i polowanie) może przyznać Skrzynię Zwierzaka w ramach 20-procentowej szansy na dodatkową nagrodę.
- Skrzynia jest autorskim przedmiotem balansu Idle i pojawia się w plecaku z przyciskiem „Otwórz skrzynię”.
- Każde otwarcie ma 16% łącznej szansy na kompana. Tabela szans jest jawna i oparta na autorskim balansie Idle:
  - Boczuś: 10% — +1500 maks. PŻ i +10% obrażeń przeciwko potworom.
  - Fenek: 5% — +800 maks. PŻ i +15% obrażeń przeciwko potworom.
  - Mini Azrael: 1% — +500 maks. PŻ i +20% obrażeń przeciwko potworom.
- Każdy kompan działa przez 7 dni. Ponowne zdobycie tego samego kompana przedłuża jego czas o kolejne 7 dni zamiast tworzyć duplikat efektu.
- Różni kompani mogą być aktywni jednocześnie; każdy efekt jest przechowywany w lokalnym zapisie postaci i działa również podczas nieobecności.
- Aktywni kompani są widoczni na karcie postaci wraz z odliczaniem pozostałego czasu i podsumowaniem bonusów.
- Bonusy czasowe z wypraw i kompanów są sumowane z innymi aktywnymi premiami czasowymi i wygasają według zapisanej daty.


### Ochrona ulepszonych przedmiotów jako materiałów

- Receptury `refine_proto` pobierają wymagane materiały wyłącznie ze stosów bazowych `+0`.
- Przedmioty z poziomem ulepszenia `+1` lub wyższym nie są zaliczane do dostępnej liczby materiałów i nie mogą zostać przez tę operację zużyte.
- Wymagana ilość `+0` może być pobrana z wielu stosów tego samego VNUM; zużycie odbywa się dopiero po sprawdzeniu pełnej dostępności wszystkich materiałów.
- Walidacja odrzuca ujemne lub niecałkowite poziomy ulepszenia. Oryginalny ekwipunek pozostaje niezmieniony, jeśli brakuje materiałów.


### Walidacja prób ulepszania zwojami

- Przed rozliczeniem kosztów walidowane są dane receptury, stan Yang, ilości wszystkich stosów i poziomy ulepszenia w ekwipunku.
- Ułamkowe/ujemne ilości, ujemne poziomy ulepszenia, niecałkowity stan Yang i szanse spoza zakresu 0–100 blokują próbę bez pobierania przedmiotów.
- Materiały są pobierane wyłącznie ze stosów +0, także gdy wymaganej ilości nie ma w jednym stosie. Stosy +N pozostają nietknięte.
- Koszt Yang jest zwracany przez jedną funkcję rozliczającą; UI nie odejmuje go ponownie. Szansa wynikająca z rodzaju zwoju jest pokazywana przed próbą.


### Atomowe rozliczanie alternatywnych usług ulepszania

`src/game/refinementQuote.ts` udostępnia teraz `executeRefinementService` jako wspólny silnik rozliczający wycenione usługi:
- Kowal gildyjny może używać jawnie podanej szansy, kosztu Yang i materiałów.
- Usługa Yang-only musi mieć pustą listę materiałów.
- Darmowa usługa questowa musi mieć zerowy koszt Yang i materiałów.
- Przed próbą sprawdzany jest aktualny przedmiot, jego poziom, stan Yang, materiały i wynik losowania.
- Materiały są pobierane tylko ze stosów +0, a przedmiot ulepszany nie może być ponownie materiałem.
- Wynik może jawnie niszczyć, zachowywać lub obniżać przedmiot; downgrade wymaga wskazania prawidłowego niższego VNUM i poziomu co najmniej +1.
- Funkcja zwraca nowy ekwipunek i nowy stan Yang w jednym wyniku, dzięki czemu UI nie powinno odejmować kosztów drugi raz.

Integracja z ekranami NPC i questów pozostaje zależna od dostarczenia zweryfikowanych receptur, warunków dostępu i wartości szans/kosztów. Nie są one zgadywane ani aktywowane automatycznie.


## System Biologa – fundament silnika

- Dodano niezależny moduł src/game/biologist.ts do oddawania przedmiotów, walidacji poziomu, szansy przyjęcia, cooldownu i jednorazowego przyznawania stałych bonusów.
- Każda próba poprawnie zużywa jeden wymagany przedmiot zarówno przy przyjęciu, jak i odrzuceniu; błędny poziom, brak przedmiotu i aktywny cooldown nie pobierają zasobów.
- Postęp, ukończone etapy, timer i bonusy są przeznaczone do przechowywania w zapisie postaci.
- Katalog zadań i VNUM-y nie zostały jeszcze aktywowane: wymagają potwierdzonych danych źródłowych. Moduł nie udaje, że autorskie ID testowe są oficjalnymi przedmiotami Metin2.
- Testy modułu obejmują poziom, zużycie przedmiotu, niepowodzenie, cooldown i ochronę przed podwójną nagrodą.


### Biolog – osiem badań Chaegiraba (2026-12-13)

- Dodano zakładkę Biolog z oddawaniem pojedynczych przedmiotów, licznikiem postępu, szansą przyjęcia, cooldownem, etapem oddania kamienia końcowego i listą ukończonych badań.
- Badanie 1: poziom 30, 10 × Ząb Orka (VNUM 30006), 60% szansy przyjęcia, 12 h cooldownu po udanej próbie, następnie Kamień Duszy Jinunggyi (VNUM 30220); nagroda: +10% szybkości ruchu.
- Badanie 2: poziom 40, odblokowuje się po badaniu 1; 15 × Księga Klątw (VNUM 30047), 60% szansy, 12 h cooldownu po udanej próbie, następnie Świątynny Kamień Duszy (VNUM 30221); nagroda: +5% szybkości ataku.
- Badania 3 i 4 rozszerzają łańcuch: poziom 50, 15 × Pamiątka Po Demonie (30015), Kamień Duszy Sagyi (30222), +60 obrony i Żółta Ebonit. Szkatułka (50111); następnie poziom 60, 20 × Matowy Lód (30050), Kamień Duszy Aurtumryu (30223), +50 ataku i J.Ziel. Ebon. Szkat. (50112). Oba etapy wymagają ukończenia poprzedniego.
- Badanie 5: poziom 70, 25 × Konar Zelkova (30165), Kamień Duszy Gyimok (30224), +11% szybkości ruchu i +10% redukcji obrażeń od potworów; nagroda Zielona Ebonitowa Szkatułka (50113).
- Badanie 6: poziom 80, 30 × Certyfikat Tugyisa (30166), Kamień Duszy Tugyi (30225), +6% szybkości ataku i +10% ataku; nagroda Niebieska Ebonitowa Szkatułka (50114).
- Badanie 7: poziom 85, 40 × Czerw. Konar Duchodrzewa (30167), Kamień Duszy Lasu (30226), +10% odporności na graczy; nagroda Fiol. Ebonit. Szkatułka (50115).
- Badanie 8: poziom 90, 50 × Notatka Przywódcy (30168), Kamień Liderów (30227), +8% ataku przeciw graczom; nagroda Nieb. Ebon. Szkatułka (50114).
- Wymagania, szanse przyjęcia i bonusy pochodzą z oficjalnych stron polskiej Metin2 Wiki. Pierwsze dwa badania zachowują autorski cooldown 12 h po sukcesie; etapy 3–8 używają wiki-owego cooldownu 22 h. Porażka pozwala na natychmiastową kolejną próbę. VNUM-y sprawdzono w dołączonym TMP4 2023 proto_items.json; nazwy prototypów mogą nieznacznie różnić się od nazw opisowych Wiki.
- Kamienie końcowe dodano do bonusowej puli wypraw: Jinunggyi do wypraw treningowych, a Świątynny Kamień Duszy do eksploracji. Pula wypraw nadal uruchamia się z istniejącą szansą 20% na nagrodę dodatkową.
- Wyprawy eksploracyjne mogą dodatkowo przynieść Matowy Lód (30050) i Czerw. Konar Duchodrzewa (30167), a polowania — Certyfikat Tugyisa (30166) i Notatkę Przywódcy (30168). To autorska pula nagród Idle, korzystająca z prawdziwych VNUM-ów z proto; nie zmienia źródłowych dropów potworów.
- Szybkość ataku z nagrody biologa wpływa na częstotliwość ataków auto-walki. +10% ataku z badania 6 zwiększa bazowy atak postaci, a +10% odporności z badania 5 redukuje obrażenia zadawane przez potwory zarówno w zwykłej walce, jak i walce z bossami. Bonusy z badań 7–8 są zapisane i wyświetlane, ale dotyczą wyłącznie PvP; nie wpływają na obecny silnik PvM, ponieważ walki między graczami nie są jeszcze zaimplementowane. Szybkość ruchu jest trwale zapisana i widoczna w premiach; ponieważ gra nie ma jeszcze symulacji przemieszczania postaci, nie zmienia jeszcze czasu walki.
- Źródła: https://pl-wiki.metin2.gameforge.com/index.php/Badania_Biologa_1 oraz https://pl-wiki.metin2.gameforge.com/index.php/Badania_Biologa_2.


### Zmiana zasad Biologa – cooldown (2026-12-13)

- Nieudana próba zużywa oddawany przedmiot, ale nie ustawia cooldownu: można natychmiast oddać kolejny przedmiot.
- Udana próba przyjęcia przedmiotu ustawia 12 godzin cooldownu przed następną próbą w ramach tego badania.
- Badania 1–2 korzystają z 12-godzinnego, a badania 3–8 z 22-godzinnego cooldownu po sukcesie.


#### Nagrody przedmiotowe Biologa

- Po oddaniu kamienia końcowego Badania Biologa 1 przyznają 1 × Czerwoną Ebonitową Szkatułę (VNUM 50109).
- Po oddaniu kamienia końcowego Badania Biologa 2 przyznają 1 × Drogocenną Ebonitową Szkatułkę (VNUM 50110).
- Badanie 3 przyznaje Żółtą Ebonit. Szkatułkę (VNUM 50111), badanie 4 — J.Ziel. Ebon. Szkat. (VNUM 50112), badanie 5 — Ziel. Ebonit. Szkatułkę (VNUM 50113), a badanie 6 — Nieb. Ebon. Szkatułkę (VNUM 50114), badanie 7 — Fiol. Ebonit. Szkatułkę (VNUM 50115), a badanie 8 — Nieb. Ebon. Szkatułkę (VNUM 50114).
- Przedmioty są przyznawane tylko przy finalizacji badania, razem ze stałym bonusem. VNUM-y i nazwy prototypów zweryfikowano w `public/data/proto_items.json`; nazwy odpowiadają nagrodom z polskiej Metin2 Wiki.


#### Obsługa grup dropu z limitem poziomu

- Dodano obsługę grup `Type=limit` z serwerowego `mob_drop_item.txt`. Wymagany poziom postaci (`Level_limit`) jest przechowywany osobno w `public/data/drop_level_limits.json`; zawiera 71 progów przepisanych z pliku źródłowego.
- Grupy limitowane sprawdzają poziom gracza, a każdy wpis losują niezależnie. Szansa wynika z kodu serwera: `dwPct = chanceRaw × 10 000`, losowanie od 1 do 1 000 000, czyli `chanceRaw / 100` jako prawdopodobieństwo (np. 0,55 = 0,55%).
- Ta sama zasada działa podczas zwykłego polowania i walk z bossami. Grupy bez zweryfikowanego progu nie są losowane.

## Materiały specjalne – Wieża Demonów i Matowy Lód

- Pamiątka Po Demonie (VNUM 30015) może wypaść z demonów Wieży Demonów: Demonów Żołnierzy, Łuczników, Włóczników i Szamanów oraz ich wariantów Podłych i Brutalnych. Identyfikatory potworów pochodzą z dołączonego polskojęzycznego `mob_proto` TMP4.
- Początkowa szansa Pamiątki Po Demonie wynosi 5% na pokonanego kwalifikującego się demona. Jest to jawny balans Idle, nie potwierdzona oficjalna wartość serwera.
- „Lodowa kulka” jest nazywana w katalogu „Matowy Lód” (VNUM 30050). Przedmiot jest już obecny w źródłowej grupie dropu Podziemnego Lodowego Golema (VNUM 1137); zachowujemy źródłową nazwę i tabelę.


## Skalowanie obrażeń umiejętności statystykami postaci

- Umiejętności ofensywne otrzymują dodatkowy mnożnik z głównej statystyki klasy: Wojownik — SIŁ, Ninja — ZR, Szaman — INT, Sura — INT.
- Każdy punkt głównej statystyki ponad wartość bazową klasy zwiększa dodatkowy składnik obrażeń skilla o 1,5%. Punkty głównej statystyki z wyposażenia również są uwzględniane.
- Mnożnik działa na obrażenia dodatkowe umiejętności fizycznych i magicznych, przed odpornością broni/żywiołu odpowiednią dla danej ścieżki. Nie zwiększa leczenia ani zwykłych ataków bez użycia skilla.
- Jest to jawny balans gry Idle, a nie deklaracja wzoru obrażeń oficjalnego serwera Metin2.
- Testy obejmują wszystkie cztery klasy, bonus statystyki z ekwipunku oraz poprawne granice losowania kompanów.


### Skalowanie umiejętności w walkach z bossami

Mnożnik głównej statystyki klasy jest stosowany również w osobnym silniku walk bossowych. Dzięki temu SIŁ Wojownika, ZR Ninja oraz INT Szamana i Sury zwiększają dodatkowy składnik obrażeń skilli zarówno podczas zwykłego polowania, jak i walk z bossami. Leczenie nie jest skalowane tym mnożnikiem.

## Smocza Alchemia

- Zaimportowano `dragon_soul_table.txt` z repozytorium źródłowego TMP4 oraz rodziny ITEM_DS z `proto_items.json`. Obsługiwane są sześć typów kamieni: Diament (VNUM 110000), Rubin (120000), Jadeit (130000), Szafir (140000), Granat (150000) i Onyks (160000), pięć klas, kroki 0–4 i wzmocnienia 0–5.
- Odłamki Smoczego Kamienia (VNUM 30270) nie mają terminu ważności — pozostają w ekwipunku bezterminowo. Potwory mają autorską szansę Idle 3% na odłamek; wyprawy również mogą je przyznawać. Każde 10 zebranych odłamków automatycznie zamienia się w 1 × Cor Draconis (surowe, VNUM 50255), bez wymogu poziomu i bez limitu dobowego. Nadwyżka poniżej 10 pozostaje w ekwipunku. Przy pierwszym uruchomieniu symulacji starsze zapisy również automatycznie przeliczają wszystkie pełne pakiety odłamków; konwersja działa także po dropie, wyprawie i ręcznej wymianie.
- Otwarcie surowego Cor daje jeden z sześciu surowych kamieni. Równy rozkład 1/6 jest balansem Idle, ponieważ źródłowa tabela nie podaje wag losowania. Bossowie przyznają specjalny Cor Draconis (bossowy): kamień co najmniej klasy szlifowanej — 60% szlifowany, 30% rzadki, 9% antyczny, 1% legendarny. To autorska nagroda Idle, nie oficjalny VNUM.
- Podstawowe bonusy z `BasicApplys`: Diament +10 INT, Rubin +10 SIŁ, Jadeit +500 maks. PE, Szafir +10 ZR, Granat +1500 maks. PŻ, Onyks +10 WIT. Klasy antyczna i legendarna otrzymują też drugi podstawowy bonus odporności żywiołowej: lód, ogień, wiatr, ziemia, błyskawice lub mrok. Wartości bonusów rosną o 20% wartości bazowej za każdą kolejną klasę — jest to jawny balans Idle. Każdy kamień umieszczony w slocie alchemii działa stale i bezterminowo — nie wymaga aktywacji koła ani odświeżania czasu. Dotyczy to również kamieni ulepszonych; ich bonusy atrybutów wpływają na statystyki, skille i walki z bossami, a odporności na zwykłe walki i bossów. Czas wygaśnięcia dotyczy wyłącznie odłamków, nie gotowych kamieni.
- Ulepszanie klasy korzysta z `RefineGradeTables`: surowy 15 kamieni / 30 000 Yang, szlifowany 10 / 50 000, rzadki 5 / 70 000, antyczny 3 / 100 000. Wynik jest losowany według źródłowych wag klas. Ulepszanie kroku korzysta z `RefineStepTables`: 4 / 3 / 2 / 1 kamień i 20 000 / 30 000 / 40 000 / 50 000 Yang. Wagi wyniku są normalizowane przed losowaniem; źródłowy wiersz kroku 2 sumuje się do 111.
- Wzmocnienie korzysta z `RefineStrengthTables` i prawdziwych materiałów proto: Zielona Smocza Fasola (100300, 10 000 Yang), Niebieska (100400, 20 000 Yang) i Różowa (100500, 30 000 Yang). Szanse dla prób z poziomów +0..+5 są zgodne z tabelą źródłową; +6 jest maksymalnym poziomem. `WeightTables` dodatkowo blokuje próbę, gdy wiersz dla bieżącej klasy, kroku i wzmocnienia ma wagę 0 — dlatego nie każda kombinacja może dojść do +6. Nieudana próba zużywa fasolę i Yang, ale zachowuje kamień. Założone kamienie są chronione przed ulepszaniem.
- Dodatkowe atrybuty z `AdditionalApplys` są losowane przy otwarciu Cor Draconis i zapisywane bezpośrednio w rekordzie kamienia: pule wartości dla wszystkich sześciu typów odpowiadają `dragon_soul_table.txt`, a każde źródłowe `Prob=10` jest jednakową wagą. Dla klas 0–3 liczba dodatkowych atrybutów wynika z `ApplyNumSettings` (grade 0: 0; grade 1: 0–1; grade 2–3: 0–2). **Wyjątek — autorska zasada Idle:** kamień legendarny (grade 4) zawsze ma pełny zestaw wszystkich bonusów przypisanych do danego typu, bez losowania i niezależnie od tego, kiedy został zdobyty lub ulepszony. Przy awansie do klasy legendarnej zestaw jest uzupełniany; starsze legendarne kamienie są traktowane i wyświetlane z kompletem.  UI pokazuje zapisane atrybuty. Atrybuty wybranego kamienia są zachowywane przy ulepszaniu klasy, kroku i wzmocnienia; przy rozdzielaniu stosu nowy kamień również zachowuje własne bonusy. Ekwipunek nie scala kamieni o różnych zestawach dodatkowych atrybutów. W walce aktywnie działają `ATT_BONUS`, `DEF_BONUS`, `MAGIC_ATT_GRADE`, `MAGIC_DEF_GRADE`, `MAX_HP`, `MAX_SP`, `MAX_HP_PCT`, `MAX_SP_PCT`, `SKILL_DAMAGE_BONUS`, `NORMAL_HIT_DAMAGE_BONUS`, `RESIST_CRITICAL`, `RESIST_PENETRATE`, `REFLECT_MELEE`, `STEAL_HP`, `STEAL_SP`, `KILL_HP_RECOVER`, `KILL_SP_RECOVER` oraz Onyksowe `BLOCK` i `DODGE`. `STEAL_HP` i `STEAL_SP` mają niezależną szansę 10% na odzyskanie odpowiedniego procentu faktycznie zadanych obrażeń; `KILL_HP_RECOVER` i `KILL_SP_RECOVER` dzielą jeden proc 10% po zabiciu i przywracają ustawiony procent maksymalnych zasobów. Efekty działają w walce z mobami i bossami, z ograniczeniem do maksymalnych PŻ/PE. `HP_REGEN` i `SP_REGEN` pozostają zapisane i widoczne, ale nie są jeszcze podłączone: silnik Idle nie ma równoważnego źródłowego zegara regeneracji HP (w serwerze zależy m.in. od czasu od ruchu i trucizny), a PE ma własny, prostszy zegar. `SKILL_DEFEND_BONUS` i `NORMAL_HIT_DEFEND_BONUS` oraz premie/odporności klasowe PvP pozostają nieaktywne w PvE: aktualny model mobów i bossów nie rozróżnia ich zwykłych ciosów od umiejętności, a `battleType` opisuje typ ataku (wręcz/dystans/magia), nie kategorię ciosu. Nie przypisujemy więc tych bonusów do niewłaściwych zdarzeń.
