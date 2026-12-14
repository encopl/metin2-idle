# Audyt ścieżek ulepszania item_proto

**Stan na 14.12.2026 · źródło:** `public/data/proto_items.json`, migawka TMP4 2023-08-05, locale PL, upstream `giosoares101/metin2-server`.

## Wynik

W lokalnym `item_proto` znajduje się 5 743 rekordów. Prototypy zawierają metadane ścieżek ulepszania, ale nie zawierają tabeli receptur `refine_proto`.

| Kontrola | Wynik |
|---|---:|
| Rekordy item_proto | 5 743 |
| Rekordy z dodatnim polem `refine` | 2 724 |
| Rekordy z dodatnim `refineSet` | 2 652 |
| Różne identyfikatory `refineSet` | 392 |
| Linki `refine` bez dodatniego `refineSet` | 73 |
| Dodatnie `refineSet` bez następnego VNUM | 1 |
| Samowskazujące linki `refine` | 41 |
| Poprawne wejścia do łańcuchów (link + set, bez samowskazania) | 2 651 |
| Brakujące docelowe VNUM-y w tych linkach | 0 |
| Niezgodności typu przedmiotu między źródłem i celem | 0 |
| Wykryte cykle w łańcuchach | 0 |

## Interpretacja

- Pole `refine` pozwala odtworzyć relację VNUM przedmiotu i następnego poziomu. W sprawdzonych linkach docelowe rekordy istnieją i zachowują ten sam typ przedmiotu.
- `refineSet` jest kluczem receptury, a nie poziomem ulepszenia. W prototypach występuje 392 różnych wartości.
- 73 linki nie mają dodatniego `refineSet`; nie mogą uruchomić zwykłego ulepszania opartego o recepturę.
- 41 linków wskazuje ten sam VNUM. Nie tworzą przejścia na kolejny poziom i są odrzucane przez `hasRefinePath`.
- Jeden rekord ma dodatni `refineSet`, ale nie ma dodatniego następnego VNUM. Nie stanowi kompletnej ścieżki ulepszania.
- Brak błędnych docelowych VNUM-ów i różnic typów nie dowodzi kompletności mechaniki. Nie mówi nic o materiałach, koszcie Yang, szansie powodzenia ani skutkach porażki.

## Stan implementacji

- `public/data/refine_recipes.json` pozostaje celowo pusty ze statusem `no_verified_refine_proto`.
- Zwykłe ulepszanie przedmiotów i używanie zwojów są zablokowane, dopóki nie będzie dostępnej tabeli receptur o potwierdzonej proweniencji i zgodnej wersji serwera.
- `src/game/refinement.ts` zawiera historyczny/autorski model szans i kosztów Idle, ale nie jest aktywną ścieżką zwykłego ulepszania w UI. Nie należy traktować go jako działającego fallbacku.
- Kowal w Wieży Demonów jest odrębną mechaniką Idle: jedna próba na run, bez materiałów, z własną szansą i kosztem Yang; porażka niszczy ulepszany przedmiot. To nie jest emulacja `refine_proto`.

## Dalsze działania

1. Pozyskać tabelę `refine_proto` z wiarygodnego źródła i potwierdzić jej zgodność z wersją TMP4 używaną dla prototypów.
2. Uruchomić `scripts/validate-refine-proto.mjs` względem tabeli i `proto_items.json`; rozwiązać brakujące/osierocone sety, duplikaty, materiały i błędne wiersze.
3. Zweryfikować semantykę kosztu, szansy, materiałów i porażki po stronie serwera przed zmianą statusu receptur na `verified`.
4. Dopiero wtedy aktywować zwykłe ulepszanie i zwoje. Nie uzupełniać brakujących receptur na podstawie samych nazw lub poziomów przedmiotów.

## Walidacja regresyjna

Test `scripts/validate-refine-proto.node-test.mjs` sprawdza cały lokalny katalog: unikalność VNUM-ów, istnienie celów, zgodność typów, brak cykli oraz liczniki charakterystyczne dla przypiętej migawki źródłowej.
