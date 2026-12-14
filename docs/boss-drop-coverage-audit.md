# Pokrycie importu dropów bossów

Data audytu: 14.12.2026

## Wynik porównania

Porównano `drop_tables.json`, `drop_level_limits.json`, `proto_items.json` i katalog `bosses.json`, łącząc rekordy wyłącznie po dokładnym VNUM-ie.

- Katalog bossów: 626 rekordów.
- Bossy z co najmniej jedną obsługiwaną grupą `drop`, `kill` lub `limit` w obecnym imporcie: 47.
- Grupy: 42 `drop`, 12 `kill`, 7 `limit`.
- Łączna liczba wpisów w tych grupach: 942.
- Brakujące rekordy item_proto: 0.
- Rozbieżne nazwy względem item_proto: 0.
- Każda zaimportowana grupa `limit` ma źródłowy próg poziomowy; każda grupa `kill` ma dodatni, całkowity `killDrop`.

Wynik nie oznacza, że pozostałe 579 bossów nie ma dropu na serwerze źródłowym. Oznacza wyłącznie, że obecny import `mob_drop_item.txt` nie dostarcza dla nich obsługiwanej grupy dropu w katalogu gry. Nie wolno generować zastępczych nagród na podstawie samego braku danych.

## Największe grupy

| Mob VNUM | Nazwa | Liczba wpisów |
|---:|---|---:|
| 8027 | Metin Jeon-Un | 56 |
| 2493 | Beran-Setaou | 36 |
| 1192 | Silna Lodowa Wiedźma | 35 |
| 8002 | Metin Walki | 35 |
| 8003 | Metin Bitwy | 35 |
| 8009 | Metin Cienia | 34 |
| 8026 | Metin Tu-Young | 34 |
| 5002 | Hae-Tae | 33 |
| 8005 | Metin Czerni | 33 |
| 8004 | Metin Chciwości | 32 |

## Walidacja

Dodano test Node, który dla każdej obsługiwanej grupy dropu przypisanej do VNUM-u z katalogu bossów sprawdza:
- zgodność VNUM-u i dokładnej nazwy każdego przedmiotu z `proto_items.json`;
- istnienie i poprawność progu poziomowego grup `limit`;
- poprawność triggera grup `kill`;
- liczbę 942 wpisów dla aktualnego importu, aby wykrywać nieoczekiwane zmiany danych.

Audyt nie zmienia źródłowych szans, nagród ani prototypów. Szczegółowa analiza Berana znajduje się w `docs/beran-drop-audit.md`.
