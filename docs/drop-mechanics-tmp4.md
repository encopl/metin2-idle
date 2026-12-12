# Mechanika tabel mob_drop_item.txt – audyt TMP4

## Zakres i źródło

Opis dotyczy wyłącznie implementacji w repozytorium `giosoares101/metin2-server` (TMP4, snapshot 2023-08-05) oraz odpowiadającego mu pliku `gamefiles/data/mob_drop_item.txt`. Nie jest to potwierdzenie mechaniki aktualnych oficjalnych serwerów Gameforge PL.

Kod źródłowy:
- `src/game/src/item_manager_read_tables.cpp` – parser grup `kill` i `drop`.
- `src/game/src/item_manager.cpp` – `GetDropPct` i `CreateDropItem`.
- `src/game/src/item_manager.h` – struktura `CMobItemGroup` i kumulowanie wag.

## Potwierdzona semantyka

### Type = drop

- Wpis ma postać: VNUM przedmiotu, ilość, wartość zmiennoprzecinkowa.
- Parser wykonuje `dwPct = (DWORD)(10000.0f * fPercent)`.
- Przy śmierci potwora każdy wpis grupy jest sprawdzany niezależnie.
- Test w `CreateDropItem`: `(dwPct * iDeltaPercent) / 100 >= Random(1, iRandRange)`.
- Grupy `drop` dla tego samego potwora są łączone, a nie wybierany jest z nich jeden wspólny przedmiot.

Wartość np. `0.2` oznacza wejściową wartość 2000 w skali testu 1–10000 przed zastosowaniem modyfikatorów serwera. Nie oznacza automatycznie końcowej szansy 20%.

### Type = kill

- Grupa wymaga pola `Kill_drop`; wartość 0 wyłącza grupę.
- Przy udanym teście grupa wybiera dokładnie jeden przedmiot.
- Pole trzecie wpisu jest wagą `iPartPct`; serwer sumuje te wartości i losuje jeden indeks z zakresu od 1 do sumy.
- Pole czwarte to `iRarePct`, ograniczane przez serwer do zakresu 0–100; dotyczy szansy na rzadkie atrybuty przedmiotu, a nie szansy wystąpienia dropu.
- Test grupy: `(40000 * iDeltaPercent / Kill_drop) >= Random(1, iRandRange)`.

W konsekwencji wartości takie jak 25 i 15 w rekordach `Type=kill` są wagami wyboru wewnątrz grupy, a nie procentową szansą dropu.

## Modyfikatory wspólne

`GetDropPct` wyznacza:
- `iDeltaPercent` z tabeli zależnej od różnicy poziomu zabójcy i potwora; osobna tabela jest używana dla bossów.
- mnożnik `GetMobItemRate(killer)`.
- podwojenie `iDeltaPercent` przy aktywnym premium drop lub określonym unikalnym wyposażeniu.
- `iRandRange` bazowo 4 000 000, zmieniane przez przywilej dropu i wybrane unikalne wyposażenie; na testowym serwerze dystrybucyjnym zakres jest dodatkowo dzielony przez 3.

Nie wszystkie wejścia tych modyfikatorów są obecne w danych prototypu. Są zależne od konfiguracji serwera, konta/postaci, eventów i wyposażenia.

## Decyzja implementacyjna

Nie uruchamiamy jeszcze dropu w grze. Sam plik tabeli nie zawiera wszystkich parametrów potrzebnych do odtworzenia końcowego testu. W szczególności nie mamy zweryfikowanych tabel `aiPercentByDeltaLev`, `aiPercentByDeltaLevForBoss`, konfiguracji `GetMobItemRate`, przywilejów ani statusu premium. Zaimplementowanie samego `chanceRaw` jako procentu byłoby błędem.

Aktualny Bestiariusz może prezentować wpisy i surowe wartości źródłowe. Silnik gry nie przyznaje jeszcze przedmiotów z tych tabel. Do uruchomienia wiernego modelu potrzebne będzie jawne określenie brakujących parametrów albo przyjęcie osobnego, opisanego jako autorski balansu Idle.
