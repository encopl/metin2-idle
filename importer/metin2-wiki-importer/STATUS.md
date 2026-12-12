# Status importera

## Potwierdzona próbka polskiej Wiki — 2026-12-12

- Osobny importer próbki pobrał 10 stron: 3 potwory, 3 przedmioty, 1 umiejętność i 3 mapy.
- Wszystkie 10 stron rozpoznano po właściwych szablonach: `Monster/Layout`, `Bronie/Layout`, `Umiejętność/Layout` i `Area/LayoutV2`.
- Próbka zwróciła rzeczywiste pola, m.in. poziom, stopień, EXP bazowe, typ przedmiotu, poziom wymagany, wartości ataku, koszty ulepszeń, parametry umiejętności, imperium i zawartość map.
- Parser szablonów obsługuje szablony zagnieżdżone, np. listy dropu z `{{ti|...}}`.
- Główny importer przechowuje surowe pola, pochodzenie strony, identyfikator i rewizję oraz dodatkowo tworzy ostrożnie znormalizowane pola typowane.
- Nieznane parametry walki (HP, atak, obrona, Yang) pozostają `null`; tekst listy dropu nie jest interpretowany jako procentowa szansa dropu.
- Rekurencyjne przechodzenie po podkategoriach, deduplikacja oraz normalizacja tytułów przy przypisywaniu rekordów są zaimplementowane.
- Testy jednostkowe parsera i normalizacji przechodzą; build PWA przechodzi.

## Ostatnie poprawki odporności

- Jeden test głównego importera zakończył się HTTP 502 z Wiki.
- Dodano ponawianie żądań dla błędów przejściowych, backoff i mniejsze porcje.
- Pobieranie treści stron przeniesiono na `action=parse&prop=wikitext`, który był wcześniej potwierdzony działającą próbką.
- Ograniczono próbkę CI do 24 stron i dodano limit czasu oraz blokadę równoległych importów.
- Najnowszy test głównego importera ma zweryfikować długość pobranego wikitextu, rozkład kategorii i mapowanie znormalizowanych pól.

## Ograniczenia i następne etapy

- Pełny import katalogu nie został jeszcze ukończony ani zweryfikowany.
- Kategorie map, questów i NPC wymagają sprawdzenia pokrycia; nazwa kategorii może nie odpowiadać rzeczywistej strukturze Wiki.
- Normalizacja pól jest pierwszą warstwą. Każdy typ strony musi zostać sprawdzony na reprezentatywnych rekordach przed podłączeniem do mechaniki.
- Tabele dropu wymagają osobnego parsowania i walidacji. Sam tekst listy przedmiotów nie dowodzi procentowej szansy dropu.
- Dane TMP4 2023 są odrębnym, nieoficjalnym źródłem pomocniczym i nie mogą być przedstawiane jako aktualna baza Gameforge PL.
- Przed publiczną dystrybucją trzeba zweryfikować warunki korzystania z Wiki, prawa do baz danych i licencje grafik.
