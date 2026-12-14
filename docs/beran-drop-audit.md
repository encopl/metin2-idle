# Audyt dropów Berana-Setaou (VNUM 2493)

Data audytu: 14.12.2026

## Zakres i źródła

Porównano:
- `public/data/drop_tables.json` — import `mob_drop_item.txt` z TMP4, źródło opisane w metadanych pliku jako `giosoares101/metin2-server`, wersja danych 2023-08-05;
- `public/data/drop_level_limits.json` — źródłowe progi poziomowe;
- `public/data/proto_items.json` — lokalny katalog przedmiotów;
- `src/engine/bosses.ts` i `src/engine/idle.ts` — dołączenie grup i losowanie nagród.

To audyt zgodności importu i implementacji, nie próba zmiany źródłowych szans ani deklaracja, że neutralne szanse są gwarantowanymi wynikami.

## Kompletność Berana

Beran ma dokładnie dwie grupy:
- `drop`: 23 wpisy;
- `limit`: 13 wpisów, dostępne od poziomu 90.

Wszystkie 36 wpisów mają lokalny rekord `item_proto` o zgodnym VNUM-ie i dokładnej nazwie. Wszystkie ilości i surowe wagi są dodatnie i poprawne. Nie znaleziono brakujących prototypów ani rozbieżności nazw.

### Grupa zwykła — neutralne szanse

Dla `Type=drop` implementacja stosuje `chanceRaw / 400` jako prawdopodobieństwo ułamkowe, czyli `chanceRaw / 4` procent.

| Przedmiot | Ilość na sukces | Szansa pojedynczego wpisu |
|---|---:|---:|
| Krwisty Kamień (dwa osobne wpisy) | 1 oraz 2 | 100% oraz 12,5% |
| Cztery hełmy +4 | 1 | po 5% każdy |
| Cztery pary butów +4 | 1 | po 5% każda |
| Małż | 1 | 18,75% |
| Spróchniała Skrzynia (trzy osobne wpisy) | 1 | po 5% każdy |
| Żelazne Pudełko (trzy osobne wpisy) | 1 | 5%, 10%, 10% |
| Smocza Łuska i Smoczy Szpon | 1 | po 1,25% |
| Księga Obróbki Kamienia | 1 | 0,25% |
| Zwój Błogosławieństwa | 1 | 0,125% |
| Wzmocnienie i Zaczarowanie Przedmiotu | 1 | po 0,125% |

Wpisy o tym samym VNUM-ie są odrębnymi losowaniami źródłowymi. Nie wolno ich scalać w jeden roll: dotyczy to m.in. Krwistego Kamienia, Spróchniałej Skrzyni i Żelaznego Pudełka.

### Grupa limit — poziom 90+

Dla `Type=limit` implementacja stosuje `chanceRaw / 100` jako prawdopodobieństwo ułamkowe, czyli `chanceRaw` procent.

| Przedmiot | Ilość na sukces | Szansa pojedynczego wpisu |
|---|---:|---:|
| Krwisty Kamień | 4 | 5% |
| Biała Perła | 1 | 20% |
| Niebieska Perła | 1 | 10% |
| Krwawa Perła | 1 | 5% |
| Marmur Błogosławieństwa | 1 | 0,5% |
| Spróchniała Skrzynia (dwa wpisy) | 1 | po 25% |
| Żelazne Pudełko (dwa wpisy) | 1 | po 50% |
| Kamień Duchowy (dwa wpisy) | 1 | po 15% |
| Wzmocnienie i Zaczarowanie Przedmiotu | 3 | po 0,2% |

Grupa limit nie losuje się poniżej 90 poziomu. Od poziomu 90 każdy jej wpis wykonuje niezależny roll.

## Weryfikacja mechaniki

- `enrichBossesWithDropTables` wiąże grupy po dokładnym VNUM-ie i odrzuca nieobsługiwane typy oraz grupy limit bez potwierdzonego progu.
- `rollDropGroups` wykonuje niezależne losowanie każdego wpisu w grupie `drop` i `limit`; dla grupy `limit` dodatkowo sprawdza poziom postaci.
- Grupy `kill` używają osobnego triggera `1 / killDrop` i losowania ważonego. Beran nie ma grupy `kill`.
- Nagrody bez dokładnego lokalnego rekordu przedmiotu są odrzucane.
- Istniejące testy jednostkowe sprawdzają próg poziomowy grup `limit`, brak losowania bez potwierdzonego progu oraz ważony wybór grup `kill`.

## Uwaga ekonomiczna: Marmur Błogosławieństwa

W lokalnym `item_proto` wykryto cztery rekordy z bardzo dużą różnicą pól `shopSell` i `shopBuy`: Marmur Błogosławieństwa VNUM 39004 i 70024 (`shopSell: 30000000`, `shopBuy: 50000`) oraz Magiczna Ruda Miedzi VNUM 39005 i 70035 (`shopSell: 25000000`, `shopBuy: 50000`). Wymaga to potwierdzenia semantyki obu pól względem źródłowego prototypu, zanim powstanie mechanika sprzedaży u NPC. Nie interpretuję tych pól jako faktycznej ceny sprzedaży gracza i nie zmieniam danych źródłowych.

## Wnioski i dalsze kroki

1. Import dropów Berana jest kompletny i zgodny z lokalnym `item_proto`.
2. Rozdzielenie grup `drop` i `limit` oraz próg 90 są zgodne z aktualnym źródłem.
3. Nie należy scalać powtarzających się VNUM-ów w ramach grup — każdy wpis ma własny roll.
4. Przed implementacją sprzedaży przedmiotów trzeba rozstrzygnąć znaczenie pól `shopSell` i `shopBuy`, szczególnie dla VNUM 70024.
5. Kolejny audyt powinien objąć dropy pozostałych bossów endgame i ścieżki otwierania skrzyń, bez uzupełniania brakujących prototypów na podstawie domysłów.
