# Audyt ulepszania przedmiotów TMP4

Data audytu: 2026-12-12  
Źródło: `giosoares101/metin2-server`, snapshot TMP4 wskazany w upstream jako 2023-08-05.

## Co potwierdzają dane

- `gamefiles/conf/item_proto.txt` zawiera dla przedmiotów pola `refine` i `refine_set`.
- W zaimportowanym `public/data/proto_items.json` znajduje się 5 743 rekordów.
- 2 724 rekordy mają niezerowy `refine`; wszystkie wskazane docelowe VNUM-y istnieją w tym samym katalogu.
- Przykładowy łańcuch Miecz+0 (VNUM 10) prowadzi przez VNUM 11–19 do Miecz+9. Pole `refine` wskazuje kolejny VNUM, a `refineSet` identyfikuje zestaw receptury.
- W kodzie serwera `src/common/tables.h` struktura `TRefineTable` zawiera ID receptury, liczbę materiałów, koszt Yang, prawdopodobieństwo i listę materiałów (VNUM + ilość).
- `src/db/src/ClientManagerBoot.cpp` pobiera receptury z tabeli SQL `refine_proto`: `id, cost, prob, vnum0/count0 ... vnum4/count4`.
- `src/game/src/refine.cpp` udostępnia receptury przez ID, a więc samo `refineSet` w item_proto nie wystarcza do wykonania ulepszenia.

## Czego brakuje

W snapshotcie upstream nie ma eksportu tabeli SQL `refine_proto` ani kompletnego zestawu danych receptur. Nie można zatem zweryfikować kosztów Yang, wymaganych materiałów, prawdopodobieństw ani zachowania przedmiotu po niepowodzeniu. Sam kod serwera nie zastępuje danych z tej tabeli.

## Decyzja implementacyjna

- Dodano bezpieczny, tylko do odczytu podgląd ścieżki ulepszania dla przedmiotów posiadanych lub założonych.
- Podgląd pokazuje aktualny przedmiot, kolejny VNUM/nazwę i ID `refineSet`.
- Nie ma aktywnego przycisku ulepszania, nie są pobierane materiały ani Yang i nie jest wykonywane losowanie.
- Nie zgadujemy szans powodzenia ani skutków porażki.
- Aktywny system będzie można włączyć dopiero po imporcie zgodnej tabeli `refine_proto` dla tego samego źródła/wersji i zweryfikowaniu zachowania porażki w kodzie serwera.

## Źródła upstream

- [item_proto.txt](https://github.com/giosoares101/metin2-server/blob/main/gamefiles/conf/item_proto.txt)
- [TRefineTable](https://github.com/giosoares101/metin2-server/blob/main/src/common/tables.h)
- [InitializeRefineTable / SQL refine_proto](https://github.com/giosoares101/metin2-server/blob/main/src/db/src/ClientManagerBoot.cpp)
- [CRefineManager](https://github.com/giosoares101/metin2-server/blob/main/src/game/src/refine.cpp)

To źródło TMP4 nie jest oficjalnym dumpem Gameforge PL.


## Aktualizacja implementacyjna Idle

Powyższy audyt opisuje stan danych źródłowych z 2026-12-12. W późniejszej implementacji dodano:
- jawny autorski fallback Idle oparty na Yang, który zachowuje przedmiot po porażce; nie jest to wierna symulacja standardowego TMP4 `DoRefine`;
- adapter `src/game/refineRecipes.ts` odwzorowujący `TRefineTable`: `id` → `refineSet`, `prob`, `cost` i maksymalnie pięć par VNUM/ilość;
- importer JSON `scripts/import-refine-proto.mjs`, który zapisuje kanoniczny `public/data/refine_recipes.json` i przerywa import, jeśli choć jeden rekord jest niepoprawny lub zduplikowany.

Kod TMP4 `CHARACTER::DoRefine` potwierdza standardową porażkę jako zniszczenie przedmiotu bazowego po wcześniejszym zużyciu materiałów oraz pobranie Yang. Wartość `prob` jest porównywana z losowaniem 1–100. Ulepszanie ze zwojem (`DoRefineWithScroll`) to odrębna ścieżka. Dopóki nie zostanie dostarczony eksport tabeli SQL `refine_proto` z kompatybilnego snapshotu, gra nie pobiera materiałów na podstawie zgadywanych receptur.


## Dodatkowe zabezpieczenia transakcji (2026-12-13)

- Próba ulepszania ponownie waliduje recepturę oraz saldo Yang na granicy funkcji rozliczającej; nie polega wyłącznie na poprawności importera.
- Materiały mogą być pobierane wyłącznie z prawidłowych stosów +0 bez terminu ważności i bez indywidualnych dodatkowych bonusów. Stosy czasowe, ulepszone i zmodyfikowane pozostają nietknięte.
- Dodawanie wyniku ulepszania nie przepełnia stosów do wartości poza bezpiecznym zakresem JavaScript. Pełny lub nieprawidłowy stos pozostaje bez zmian, a wynik trafia do osobnego stosu.
- Te same reguły bezpieczeństwa obejmują alternatywną ścieżkę rozliczania usług ulepszania.
- Zapis celu polowania odrzuca ujemne, ułamkowe, niebezpieczne i odwrócone zakresy obrażeń/Yang.
- Przydzielanie punktów statusu i umiejętności waliduje dostępne punkty oraz aktualną wartość statystyki/umiejętności ponownie wewnątrz mutacji zapisu.
- Nie zmieniono szans, kosztów ani zasad porażki wynikających z tabeli receptur.
