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

### Type = kill

- Grupa wymaga pola `Kill_drop`; wartość 0 wyłącza grupę.
- Przy udanym teście grupa wybiera dokładnie jeden przedmiot.
- Pole trzecie wpisu jest wagą `iPartPct`; serwer sumuje te wartości i losuje jeden indeks z zakresu od 1 do sumy.
- Pole czwarte to `iRarePct`, ograniczane przez serwer do zakresu 0–100; dotyczy szansy na rzadkie atrybuty przedmiotu, a nie szansy wystąpienia dropu.
- Test grupy: `(40000 * iDeltaPercent / Kill_drop) >= Random(1, iRandRange)`.

## Modyfikatory wspólne

`GetDropPct` wyznacza:
- `iDeltaPercent` z tabeli zależnej od różnicy poziomu zabójcy i potwora; osobna tabela jest używana dla bossów.
- mnożnik `GetMobItemRate(killer)`.
- podwojenie `iDeltaPercent` przy aktywnym premium drop lub określonym unikalnym wyposażeniu.
- `iRandRange` bazowo 4 000 000, zmieniane przez przywilej dropu i wybrane unikalne wyposażenie; na testowym serwerze dystrybucyjnym zakres jest dodatkowo dzielony przez 3.

Nie wszystkie wejścia tych modyfikatorów są obecne w danych prototypu. Są zależne od konfiguracji serwera, konta/postaci, eventów i wyposażenia.

## Implementacja w Metin2 Idle

Silnik gry wykorzystuje neutralną interpretację formuł źródłowych bez modyfikatorów zależnych od poziomu zabójcy, konta, eventów i premium:
- `Type=drop`: `chanceRaw / 400` jako prawdopodobieństwo, ograniczone do 100%; każdy wpis jest losowany niezależnie.
- `Type=kill`: bramka `1 / Kill_drop`, a następnie losowanie jednego wpisu proporcjonalnie do wag.
- `Type=limit`: wpis jest losowany tylko wtedy, gdy poziom postaci osiąga próg z `drop_level_limits.json`; prawdopodobieństwo wynosi `chanceRaw / 100`.
- Grupy łączone są wyłącznie po dokładnym VNUM potwora; brak dopasowania nie jest uzupełniany na podstawie nazwy.
- Typ `null`, grupy bez VNUM potwora i grupy z nieznanym VNUM-em pozostają nieaktywne. Wpisy bez istniejącego VNUM przedmiotu nie mogą być bezpiecznie przyznane.
- Drop nie jest przyznawany za zwykłego potwora, gdy różnica poziomów wynosi co najmniej 20 (autorski próg Idle; Wieża Demonów zachowuje 16).

### Stan aktualnego importu

W aktualnym snapshotcie `drop_tables.json` znajduje się 578 grup i 4 342 wpisy: 227 grup `drop`, 119 `kill`, 71 `limit` oraz 161 rekordów z typem `null`. Spośród 417 grup z rozpoznanym typem osiem nie może zostać przypisanych do potwora z `proto_mobs.json`: sześć nie ma VNUM-u, jedna wskazuje VNUM 11041, a jedna grupa `limit` wskazuje VNUM 2475 (próg 85). Nie dopasowujemy ich po nazwie ani nie przenosimy do innych potworów. Rekordy z typem `null` również pozostają archiwalne i niewykonywane.

To jest jawny neutralny model Idle, a nie pełna emulacja serwera ani konfiguracja oficjalnego serwera Gameforge. Regresje danych kontroluje `scripts/validate-drop-tables.node-test.mjs`.
