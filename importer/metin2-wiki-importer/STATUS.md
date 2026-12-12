# Status importera

## Zweryfikowane próbki polskiej Wiki — 2026-12-12

### Próbka kontrolna znanych stron

- Pobrano strony potworów, przedmiotów, map, umiejętności, misji i NPC.
- Łącznie pobrano 35 951 znaków wikitextu.
- Jedna strona była przekierowaniem do innej strony Wiki; pozostałe miały rozpoznawalne pola szablonów.
- Testy normalizacji przeszły dla: poziomu potwora, bazowego EXP, zakresów ataku broni, czasu odnowienia umiejętności i imperium mapy.

### Próbka z rzeczywistych kategorii Wiki

- Próbka kategorii pobrała po 3 rekordy z każdej z 8 kategorii: przedmioty, bronie, zbroje, potwory, mapy, misje, umiejętności i NPC.
- Łącznie: 24 rekordy kategorii i 54 707 znaków wikitextu.
- Wszystkie 24 strony miały rozpoznawalne pola szablonów.
- Zweryfikowano, że prawidłowe kategorie map i questów to odpowiednio `Kategoria:Mapa` i `Kategoria:Misje` (nie `Mapy` i `Questy`).

## Implementacja

- Parser szablonów obsługuje szablony zagnieżdżone, w tym listy przedmiotów z `{{ti|...}}`.
- Importer zachowuje identyfikator strony, URL, rewizję, surowe pola źródłowe i datę importu.
- Normalizuje poziomy, stopnie, EXP, zakresy ataku, wartości ulepszeń, koszty, parametry umiejętności, mapy, odporności i efekty.
- Brakujące HP, atak, obrona i Yang pozostają `null`; tekst listy dropu nie jest interpretowany jako procentowa szansa dropu.
- Obsługiwane są kategorie zagnieżdżone, deduplikacja, normalizacja tytułów, ponawianie błędów HTTP 502 i zapasowe pobieranie treści z revision slot.
- Testy jednostkowe parsera i normalizacji przechodzą; build PWA przechodzi.

## Aktualny etap

- Automatyczny pełny import katalogu został dodany jako kolejny krok po pomyślnej walidacji kategorii.
- Wynik pełnego importu będzie osobnym artefaktem CI; nie zostanie automatycznie włączony do gry, dopóki rekordy i kompletność nie przejdą przeglądu.
- Semantyczne mapowanie questów i NPC wymaga osobnej walidacji szablonów.
- Tabele dropu wymagają osobnego parsowania i walidacji. Sam tekst listy przedmiotów nie dowodzi procentowej szansy dropu.
- Dane TMP4 2023 pozostają odrębnym, nieoficjalnym źródłem pomocniczym, nie są przedstawiane jako aktualna baza Gameforge PL.
- Przed publiczną dystrybucją trzeba zweryfikować warunki korzystania z Wiki, prawa do baz danych i licencje grafik.
