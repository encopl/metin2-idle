# System dropu – Metin2 Idle

## Źródło i format

Dane pochodzą z `public/data/drop_tables.json`, zaimportowanego z `mob_drop_item.txt` w repozytorium TMP4:
https://github.com/giosoares101/metin2-server/blob/main/gamefiles/data/mob_drop_item.txt

Snapshot źródłowy: TMP4 gamefiles 2023-08-05. To nie jest potwierdzenie konfiguracji aktualnych oficjalnych serwerów Gameforge PL.

Kod źródłowy interpretujący tabele:
- `src/game/src/item_manager_read_tables.cpp`: parser `Type=drop` jako `dwPct = 10000 * fPercent`; dla `Type=kill` parsuje wagę pozycji i `Kill_drop`.
- `src/game/src/item_manager.cpp`: `GetDropPct` ustawia bazowy `iRandRange = 4,000,000`; `CreateDropItem` testuje każdą pozycję grupy `drop` osobno, a grupę `kill` raz i wybiera jedną pozycję według wag.
- `src/game/src/item_manager.h`: `CMobItemGroup::GetOneIndex` wybiera pozycję z wag skumulowanych.

## Co faktycznie działa w grze

Silnik Idle przyznaje drop po pokonaniu zwykłego potwora lub bossa, jeżeli rekord celu ma przypisane grupy. Zwykłe potwory dostają grupy przez dokładne dopasowanie liczbowego VNUM z `proto_mobs.json`; bossy są łączone z tabelami po dokładnym VNUM. Nie ma dopasowywania dropu po samej nazwie.

- `Type=drop`: każdy wpis jest losowany niezależnie z prawdopodobieństwem bazowym `chanceRaw / 400` jako ułamek, z ograniczeniem do 100%. Przykład: `0.2` oznacza bazowo `0.05%`.
- `Type=kill`: grupa uruchamia się z częstością `1 / killDrop`; po aktywacji dokładnie jeden wpis jest wybierany proporcjonalnie do `chanceRaw`. Wartości wpisów są wagami, a nie procentami dropu.
- `Kill_drop = 0` z pustą listą wpisów oznacza wyłączoną grupę i nie przyznaje przedmiotu.
- Ilość przedmiotu pochodzi z pola `quantity`. Zwykłe dropy łączą się tylko ze stosami +0 bez terminu ważności i bez dodatkowych bonusów smoczego kamienia. Stosy z dodatkowymi właściwościami lub terminem ważności pozostają oddzielne.
- Przedmiot resetowania umiejętności VNUM 70037 oraz jego nazwy są wyłączone z dropów.

## Walidacja i niekompletne rekordy

- Silnik wykonuje grupy `drop`, `kill` oraz `limit`. Grupa `limit` jest aktywna dopiero od wskazanego `levelLimit`; wpisy są losowane niezależnie według źródłowej skali `chanceRaw / 100`. Typ `null` pozostaje archiwalny i nie jest wykonywany.
- Grupy bez liczbowego VNUM potwora nie są przypisywane do żadnego potwora.
- Wpisy z nieprawidłowym VNUM, ilością lub szansą są odrzucane przez silnik.
- `scripts/validate-drop-tables.node-test.mjs` sprawdza zgodność liczników raportu, istnienie VNUM przedmiotów w `proto_items.json`, zakresy danych oraz jawnie monitoruje osierocone grupy.
- Aktualny import zawiera 578 grup i 4342 wpisy łącznie. Wśród grup `drop/kill` jest 336 niepustych grup z 2067 wpisami; część nie może być przypisana do potwora z powodu brakującego lub nierozpoznanego VNUM. Dodatkowo 71 grup `limit` ma zapisany próg poziomu, z czego 70 łączy się z aktualnym `proto_mobs.json`. Po dokładnym połączeniu z mob_proto silnik może wykonać 399 grup zawierających 2541 wpisów dla 275 potworów: 329 grup `drop/kill` oraz 70 grup `limit`. Osiem niepustych grup pozostaje nieprzypisanych do potwora w aktualnym proto (155 wpisów); nie są automatycznie dopasowywane po nazwie. Grupy `null` pozostają archiwalne.

## Świadomie pominięte modyfikatory

Serwer źródłowy dodatkowo uwzględnia m.in. różnicę poziomów, globalne stawki dropu, eventy i bonusy premium. Idle nie symuluje tych modyfikatorów, ponieważ nie ma ich kompletnych ustawień. Wartości są neutralną bazą wynikającą z formuły źródłowej, a nie deklaracją identycznych szans jak na dowolnym serwerze Gameforge.

Przy różnicy poziomów wynoszącej co najmniej 20 poziomów (Wieża Demonów: 16) silnik Idle nie przyznaje EXP ani dropu za zwykłego potwora; Yang pozostaje przyznawany. Scroll błogosławieństwa jest rozliczany przez osobną regułę dropu, niezależną od `mob_drop_item.txt`.

Statystyki walki pozostają oparte na prototypach serwera. Dane Wiki są katalogiem referencyjnym i nie nadpisują balansu walki.
