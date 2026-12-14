# Audyt tabel dropu bossów

Data aktualizacji: 2026-12-14

## Źródła i sposób łączenia

- Rekordy bossów: `public/data/bosses.json` (626 wpisów).
- Identyfikatory i rangi potworów: `public/data/proto_mobs.json`.
- Grupy dropu: `public/data/drop_tables.json`.
- Progi poziomów dla grup `limit`: `public/data/drop_level_limits.json`.
- Źródłem tabel dropu jest snapshot `giosoares101/metin2-server`, plik `gamefiles/data/mob_drop_item.txt`, TMP4 z 2023-08-05.

Grupy są przypisywane do bossa wyłącznie przez dokładne porównanie liczbowego `drop_tables.mobId` z VNUM bossa. Nazwy potworów nie są używane do łączenia.

## Wynik audytu

| Pozycja | Liczba |
|---|---:|
| Rekordy bossów | 626 |
| Wszystkie grupy dropu powiązane z VNUM bossów | 82 |
| Grupy `drop` | 42 |
| Grupy `kill` | 12 |
| Grupy `limit` z potwierdzonym progiem | 7 |
| Grupy typu `null` (archiwalne) | 21 |
| Wykonywalne grupy łącznie | 61 |
| Bossy z co najmniej jedną wykonywalną grupą | 47 |
| Wpisy przedmiotów w wykonywalnych grupach | 942 |

Wszystkie siedem grup `limit` powiązanych z bossami ma próg poziomu w `drop_level_limits.json` i jest obsługiwanych przez silnik. Typ `null` pozostaje archiwalny i nie jest wykonywany.

## Zasady przyznawania nagród

- Nagrody są losowane dopiero po pokonaniu bossa.
- `Type=drop`: każdy wpis jest losowany niezależnie, neutralna szansa to `chanceRaw / 400` jako ułamek, z ograniczeniem do 100%.
- `Type=kill`: grupa uruchamia się z częstością `1 / killDrop`; po aktywacji jeden wpis jest wybierany proporcjonalnie do `chanceRaw`.
- `Type=limit`: aktywuje się dopiero od zweryfikowanego progu poziomu gracza; każdy wpis jest losowany niezależnie według `chanceRaw / 100` jako ułamek, z ograniczeniem do 100%.
- Typ `null` nie jest wykonywany.
- Nie jest używany sam `dropItem` z `mob_proto` jako gwarantowany drop — pole nie dostarcza pełnej tabeli szansy i ilości.
- Nieznane lub brakujące tabele nie są uzupełniane przez dopasowanie po nazwie ani przez wymyślone nagrody.
- VNUM, ilość i stackability są walidowane/uzupełniane na podstawie `proto_items.json`. Przedmioty `ANTI_STACK`, bronie i wyposażenie trafiają do ekwipunku jako osobne egzemplarze; pozostałe przedmioty mogą łączyć się w bezpieczne stosy.
- Yang i EXP bossa nadal pochodzą z rekordu bossa i są przyznawane przy zwycięstwie niezależnie od tego, czy istnieje tabela dropu.

## Interpretacja i ograniczenia

Wartości `chanceRaw` pozostają bez zmian względem pliku źródłowego. Idle odtwarza neutralne reguły bazowe, ale nie symuluje wszystkich modyfikatorów serwera, takich jak różnica poziomów, bonusy premium i eventowe stawki dropu. Nie należy traktować tych szans jako potwierdzonych wartości dla aktualnych oficjalnych serwerów Gameforge PL.

## Testy

Testy walidacyjne sprawdzają:
- dokładne łączenie po VNUM;
- istnienie każdego nagradzanego przedmiotu w `item_proto`;
- zgodność poziomu, HP i ataku bossa z `mob_proto`;
- obsługę grup `drop`, `kill` i `limit`;
- zachowanie grup bez tabeli oraz grup `null`;
- nieprawidłowe VNUM, ilości, szanse i mianowniki `killDrop`;
- niezależne przyznawanie Yang i EXP;
- stackability na podstawie flag proto.

Źródło TMP4 nie jest oficjalnym dumpem Gameforge PL.



## Kontrola anomalii ekonomii bossów

- VNUM **5001 – Pirat Tanaka** ma w snapshotcie TMP4 poziom 1, 1 EXP i 50 000 Yang, a w `mob_proto` flagę AI `COWARD`. To nie jest normalny cel stacjonarnej walki solo; bez obsługi tej flagi można by traktować go jak powtarzalne źródło 50 000 Yang z 30-minutowym cooldownem.
- Import bossów przenosi teraz `aiFlags` z dokładnego VNUM `mob_proto`. Cele z flagą `COWARD` pozostają widoczne w katalogu, ale nie można rozpocząć z nimi walki solo. Starsze zapisy z aktywną walką z takim celem są bezpiecznie zamykane bez nagrody.
- Atak bossa o wartości 0 nie zadaje sztucznego minimalnego 1 punktu obrażeń. Zachowuje to sens danych dla celów, które nie mają ataku bazowego.
- Pozostałe skrajne wartości (np. Beran-Setaou: 29 250 000 Yang; Lodowa Wiedźma: 535 000–1 070 000 Yang zależnie od wariantu) pozostają zgodne z importowanym `mob_proto`. Nie zmieniamy ich bez potwierdzonego źródła i osobnej decyzji o autorskim balansie Idle.

## Dodatkowe dropy specjalne Idle

Poniższe mechaniki są osobną warstwą autorskiego balansu i nie pochodzą z tabeli `mob_drop_item.txt`:

- **Pamiątka Po Demonie**: 5% szansy na potworach z jawnej listy Wieży Demonów. VNUM 30015, nazwa i typ `ITEM_MATERIAL` są sprawdzane z `item_proto`; przedmiot może się stackować.
- **Zwoje ulepszania**: 5% szansy na kwalifikujące się zabicie, z pulą zależną od źródła i poziomu postaci/potwora. Sześć wpisów tabeli ma rzeczywiste VNUM-y `item_proto`; warianty Notatki Kowala (70027) i Notatki Mędrca (70028) są osobnymi egzemplarzami ze względu na `ANTI_STACK`. Zwój Błękitnego Smoka jest autorskim przedmiotem Idle bez VNUM-u źródłowego.
- **Cor Draconis bossa**: obecna wartość `BOSS_COR_DRACONIS_DROP_CHANCE = 1` oznacza gwarantowany drop w modelu Idle. To świadomy parametr balansu, nie potwierdzona oficjalna szansa serwera.

Walidator `scripts/validate-special-drops.node-test.mjs` sprawdza VNUM-y, nazwy, typy i stackability tych przedmiotów oraz obecność wszystkich VNUM-ów Wieży Demonów w `mob_proto`. Jest uruchamiany w kroku build.
