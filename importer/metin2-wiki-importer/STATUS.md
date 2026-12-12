# Status importera

## Potwierdzona próbka polskiej Wiki — 2026-12-12

- Oficjalne API MediaWiki polskiej Wiki odpowiada poprawnie.
- Osobny importer próbki pobrał 10 stron: 3 potwory, 3 przedmioty, 1 umiejętność i 3 mapy.
- Wszystkie 10 stron rozpoznano po właściwych szablonach danych: `Monster/Layout`, `Bronie/Layout`, `Umiejętność/Layout` i `Area/LayoutV2`.
- Import próbki zakończył się bez błędów API.
- Parser wyszukuje szablon danych także wtedy, gdy przed nim występują inne szablony strony.
- Główny importer obsługuje zagnieżdżone szablony MediaWiki i rekurencyjne przechodzenie po podkategoriach.
- Konfiguracja wskazuje kategorie Potwory, Przedmioty, Mapy, Questy, Umiejętności i NPC oraz podkategorie broni i zbroi.
- Rekordy zachowują identyfikator strony, rewizję, URL źródła, datę importu i surowe pola źródłowe. Nieznane pola balansu pozostają puste; parser nie tworzy statystyk.

## Ograniczenia i następne etapy

- Pełny import katalogu nie został jeszcze ukończony ani zweryfikowany.
- Trwa kontrolowany test głównego importera na ograniczonej próbce z kategorii Wiki.
- Aktualny główny importer zapisuje surowe pola szablonów jako dane źródłowe. Przed podłączeniem do gry trzeba dokończyć mapowanie pól na schematy potworów, przedmiotów, map, questów, umiejętności i NPC.
- Tabele dropu wymagają osobnego parsowania i walidacji. Sam tekst listy przedmiotów nie jest dowodem na procentową szansę dropu.
- Nie należy traktować próbki ani danych TMP4 jako kompletnej, oficjalnej bazy Gameforge PL.
- Przed publiczną dystrybucją trzeba zweryfikować warunki korzystania z Wiki i prawa do danych oraz grafik.
