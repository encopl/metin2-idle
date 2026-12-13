# Audyt progresji i regeneracji potworów

Data audytu: 2026-12-13

## Zakres i wiarygodność danych

Analiza obejmuje 1 334 rekordy `public/data/proto_mobs.json` z snapshotu TMP4 2023-08-05. Jest to publiczny snapshot źródłowego projektu TMP4, nie oficjalny dump Gameforge PL. Nie zmieniono żadnych statystyk źródłowych.

Cele dostępne w zwykłym polowaniu to rekordy, których ranga nie jest `BOSS` ani `KING`. W tym zbiorze jest 708 rekordów z kompletnymi wartościami HP, EXP i Yang.

## Wykryte wysokie proporcje EXP do HP

Sama proporcja EXP/HP nie jest miarą rzeczywistej szybkości farmienia: nie uwzględnia obrony, obrażeń przeciwnika, odporności, żywiołu, rasy, regeneracji ani czasu potrzebnego na pokonanie celu. Wskazuje jednak rekordy, które warto sprawdzać w symulacji walki.

| Potwór | Poziom | HP | EXP | EXP/HP | Atak | Regeneracja |
|---|---:|---:|---:|---:|---:|---:|
| Bezduszna Eun-Jung | 26 | 324 | 2 058 | 6,35 | 66–101 | 22% co 14 s |
| Bezduszna Mi-Jung | 23 | 392 | 1 823 | 4,65 | 71–86 | 17% co 9 s |
| Bezduszna Jin-Hee | 31 | 714 | 2 450 | 3,43 | 88–107 | 32% co 19 s |
| Bezduszna Se-Rang | 28 | 714 | 2 215 | 3,10 | 68–127 | 27% co 19 s |

To rekordy rangi `S_KNIGHT`, a nie `BOSS` ani `KING`. Pozostają dostępne jako cele polowania. Nie obniżono ich EXP ani nie podniesiono HP arbitralnie: ich wysokie obrażenia i regeneracja są częścią danych źródłowych.

## Regeneracja HP – potwierdzone zachowanie źródła

Kod TMP4 `src/game/src/char.cpp`, funkcja `recovery_event`, odnawia HP potwora co `max(1, regen_cycle)` sekund o `max(1, max_hp × regen_percent / 100)`. Regeneracja zatrzymuje się po osiągnięciu maksymalnego HP. Zatrucie wpływa na harmonogram zdarzenia; szczególne zachowanie Berana-Setaou ma osobną logikę.

Źródło: [char.cpp – recovery_event](https://github.com/giosoares101/metin2-server/blob/a11e343b619ae66c5f9fd8e619458e32e8efea28/src/game/src/char.cpp).

Wcześniejsza symulacja Idle nie uwzględniała `regen_cycle` i `regen_percent`, przez co cele o małym HP i wysokim EXP mogły być zbyt łatwe. Obecna implementacja:
- przekazuje oba pola z `mob_proto` do celu polowania;
- nalicza regenerację w sekundowym cyklu walki;
- ogranicza odnowienie do maksymalnego HP;
- resetuje licznik po pokonaniu potwora i zmianie celu;
- uzupełnia brakujące pola w starych zapisach aktywnego celu;
- stosuje tę samą regenerację wobec bossów po wzbogaceniu ich rekordów dokładnym VNUM-em z `mob_proto`.

Walidator danych kontroluje, czy każdy potwór ma nieujemny całkowity `regen_cycle` oraz `regen_percent` w zakresie 0–100.

## Źródła Yang i EXP

Wśród zwykłych celów najwyższe zakresy Yang ma:
- Dowódca Yonghan, poziom 93: 41 500–67 250 Yang;
- Dowódca Huashin, poziom 88: 31 200–46 800 Yang.

Wśród zwykłych celów najwyższy surowy EXP mają rekordy poziomu 107:
- Ember Flame Chieftain i Ignitor: 116 266 EXP przy 497 310 HP;
- Frost Lord: 115 172 EXP przy 327 140 HP.

Nie wykryto niskopoziomowego celu zwykłego z wielomilionową nagrodą Yang. Największe nagrody wielomilionowe należą do rekordów rangi `BOSS`/`KING` i są rozliczane przez osobny system bossów z cooldownem.

## Decyzje

1. Nie zmieniamy oryginalnych wartości EXP, Yang, HP ani obrażeń bez pełnej symulacji czasu zabicia i przeżywalności.
2. Regeneracja z `mob_proto` jest teraz częścią walki zwykłej i walki z bossami.
3. Nie zgadujemy brakujących receptur `refine_proto`; fallback ulepszania pozostaje jawnie oznaczonym balansem Idle.
4. Regresje pól regeneracji są sprawdzane przez `scripts/validate-mob-boss-data.node-test.mjs`, a walki przez testy silnika.
