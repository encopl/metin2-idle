# System dropu – Metin2 Idle

## Źródło i format

Dane pochodzą z `public/data/drop_tables.json`, zaimportowanego z `mob_drop_item.txt` w repozytorium TMP4:
https://github.com/giosoares101/metin2-server/blob/main/gamefiles/data/mob_drop_item.txt

Kod źródłowy interpretujący tabele:
- `src/game/src/item_manager_read_tables.cpp`: `ReadMonsterDropItemGroup` parsuje `Type=drop` jako `dwPct = 10000 * fPercent`; dla `Type=kill` parsuje wagę pozycji i `Kill_drop`.
- `src/game/src/item_manager.cpp`: `GetDropPct` ustawia bazowy `iRandRange = 4,000,000`; `CreateDropItem` testuje grupę `drop` dla każdej pozycji osobno, a grupę `kill` raz na grupę i wybiera jedną pozycję według wag.
- `src/game/src/item_manager.h`: `CMobItemGroup::GetOneIndex` wybiera pozycję z wag skumulowanych.

## Implementacja neutralnego dropu

Aplikacja odtwarza bazowy wariant bez modyfikatorów serwera:
- `Type=drop`: szansa bazowa = `chanceRaw / 400` jako ułamek prawdopodobieństwa. Przykład: surowe `0.2` oznacza bazowo `0.05%`.
- `Type=kill`: grupa uruchamia się z bazową częstością `1 / killDrop`; po uruchomieniu jedna pozycja jest wybierana proporcjonalnie do `chanceRaw`.
- Ilość przedmiotu pochodzi z pola `quantity`; przedmioty o tym samym VNUM są łączone w plecaku.

## Świadomie pominięte modyfikatory

Serwer źródłowy dodatkowo uwzględnia m.in. różnicę poziomów, globalne stawki dropu, eventy i bonusy premium. Idle nie symuluje tych modyfikatorów, ponieważ nie ma ich kompletnych ustawień. Wartości są więc neutralną bazą, nie deklaracją identycznych szans jak na dowolnym serwerze Gameforge.

Statystyki walki pozostają oparte na prototypach serwera. Dane Wiki są katalogiem referencyjnym i nie nadpisują balansu walki.
