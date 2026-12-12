# Audyt tabel dropu bossów

Data audytu: 2026-12-12

## Źródła i sposób łączenia

- Rekordy bossów: `public/data/bosses.json` (626 wpisów).
- Identyfikatory i rangi potworów: `public/data/proto_mobs.json`.
- Grupy dropu: `public/data/drop_tables.json`.
- Źródłem tabel dropu jest snapshot `giosoares101/metin2-server`, plik `gamefiles/data/mob_drop_item.txt`, TMP4 z 2023-08-05.

Grupy są przypisywane do bossa wyłącznie przez dokładne porównanie `drop_tables.mobId` z liczbowym VNUM bossa. Nazwy potworów nie są używane do łączenia, ponieważ mogą mieć skróty, warianty i duplikaty.

## Wynik audytu

| Pozycja | Liczba |
|---|---:|
| Rekordy bossów BOSS/KING | 626 |
| Wszystkie grupy dropu powiązane z VNUM bossów | 82 |
| Obsługiwane grupy `drop` i `kill` | 54 |
| Bossy z co najmniej jedną obsługiwaną grupą | 43 |
| Wpisy przedmiotów w obsługiwanych grupach | 905 |
| Grupy typu `limit` pominięte | 7 |
| Grupy z typem `null` pominięte | 21 |

Dane liczbowe odnoszą się do obecnego snapshotu importu. Nie oznaczają, że każdy boss bez obsługiwanej grupy nie ma dropu na oficjalnych serwerach.

## Zasady przyznawania nagród

- Nagrody są losowane dopiero po pokonaniu bossa.
- Obsługiwane są wyłącznie grupy `drop` i `kill`.
- Typy `limit` i `null` są pomijane, ponieważ ich semantyka nie jest zaimplementowana.
- Nie jest używany sam `dropItem` z mob_proto jako gwarantowany drop — pole nie dostarcza pełnej tabeli szansy i ilości.
- Nieznane lub brakujące tabele nie są uzupełniane przez dopasowanie po nazwie ani przez wymyślone nagrody.
- Przedmiot jest identyfikowany przez VNUM; stosy w ekwipunku są łączone.
- Nieprawidłowe VNUM, ilości, wartości szansy i mianowniki `killDrop` są odrzucane.
- Yang i EXP bossa nadal pochodzą z rekordu bossa i są przyznawane przy zwycięstwie niezależnie od tego, czy istnieje tabela dropu.

## Interpretacja szansy i ograniczenia

Wartości `chanceRaw` pozostają bez zmian względem pliku źródłowego. Wspólny silnik Idle używa aktualnie neutralnego przelicznika `chanceRaw / 400` dla grup `drop`; w grupach `kill` losuje jeden wpis wagowo po przejściu bramki `1 / killDrop`.

Jest to model bazowy gry Idle, a nie pełna emulacja serwera. Nie są symulowane modyfikatory różnicy poziomów, bonusy premium ani eventowe stawki dropu. Raport importu źródłowego również zaznacza, że surowe wartości nie zostały niezależnie potwierdzone dla wszystkich modyfikatorów runtime.

## Testy

Testy obejmują:
- łączenie wyłącznie po dokładnym VNUM;
- pomijanie nieobsługiwanych typów grup;
- brak nagród przy braku tabeli;
- przyznawanie dropu po zwycięstwie;
- łączenie stosów po VNUM;
- odrzucanie nieprawidłowych VNUM, ilości, szans i `killDrop`;
- niezależne przyznawanie Yang i EXP.
