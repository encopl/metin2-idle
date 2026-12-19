# Audyt endgame i progresji 1–120 — grudzień 2026 (Etap 4)

Gałęzie: `claude/endgame-equipment-fixes` (PR #31, naprawy), `claude/endgame-progression-audit` (narzędzia i raport).
Zakres: progresja 1–120, wyposażenie, Kamienie Duszy, ekonomia Yang, systemy długoterminowe, bossowie, pełna symulacja gry.

**Oznaczenia w całym dokumencie**

| Znacznik | Znaczenie |
|---|---|
| **[Metin2]** | dane źródłowe Metin2 (`item_proto`, `mob_proto`, tabele dropu TMP4, Wiki) — niezmieniane |
| **[Idle]** | autorski balans Stones Chronicles (krzywa EXP, tabela ulepszeń, reguły bossów solo, mikstury PE…) |
| **[Symulacja]** | wynik deterministycznej symulacji prawdziwym silnikiem gry — **nie jest pomiarem z gry** |
| **[Pomiar]** | rzeczywisty pomiar na zapisie gracza — **w tym etapie brak** (patrz sekcja 15) |

Dane źródłowe, krzywa EXP, ceny, bonusy Biologa i Smoczego Szafiru oraz balans Wieży Demonów **nie zostały zmienione**. Wszystkie zmiany balansowe są propozycjami (sekcja 13).

---

> **Korekta (18.12.2026, po scaleniu PR #32).** Postać pomiarowa w narzędziach nie miała postępu misji i w trakcie każdej godziny pomiaru kończyła rozdziały kampanii; nagrody EXP tych rozdziałów zawyżały zmierzone EXP/h (o ≈ 0,7 mln/h, najbardziej na poz. 30–75), a w symulacji progresji misje liczyły się podwójnie. Liczba zabić, śmierci, Yang i wyniki bossów nie były dotknięte. Błąd naprawiono w PR #33; tabele w sekcjach 4, 11, 13 oraz załącznikach A i F zastąpiono wynikami przeliczonymi na **tym samym silniku co Etap 4** (commit `340f59e`). Wnioski się nie zmieniły, zmieniły się wartości (np. do 75: 19–44 h zamiast 17–34 h). Liczby w sekcji 9 i Załączniku D pochodzą z pierwotnego przebiegu (procenty wpływu systemów są przybliżone); aktualne — w sekcji 16.

## 1. Najważniejsze wnioski

1. **Niskie tempo 2–16 zabić/h na poziomie 90+ to efekt braku wyposażenia, nie błąd.** Ta sama postać z podstawowym ekwipunkiem +4 i miksturami PE (profil B) zabija 70–330 potworów/h (najmniej Sura Weapon), a z rozwiniętymi systemami (C/D) 240–850/h. Mechanika walki skaluje się poprawnie; skok wynika z odejmowania obrony (atak − obrona) i z tego, że bez mikstur PE postać na 90+ prawie nie używa umiejętności. **[Symulacja]**
2. **Krzywa EXP do poziomu 75 była 1,4–3× szybsza niż zakładane ≈ 60 h.** Przyczyna: kalibracja D6 zakładała postać **bez rozdanych punktów umiejętności i bez mikstur PE**. Odtworzyłem ją w nowym narzędziu (wojownik: dokładnie 60 h do 75); te same założenia + umiejętności dają 56 h, a + automatyczne mikstury PE (Y1, wdrożone po D6) — 29 h. Mediana realistycznych scenariuszy: 19–44 h do 75. Właściciel zdecydował (E1): ≈ 150 h do 75 dla postaci z dobrym ekwipunkiem — wdrożone, sekcja 16. **[Symulacja]**
3. **Ślepa uliczka wyposażenia od poziomu 75.** Żadne źródło w grze (drop potworów, bossowie, Metiny, Wieża, osiągnięcia) nie daje broni powyżej poz. 75, zbroi powyżej 66, butów powyżej 65 ani biżuterii powyżej 58–62, choć `item_proto` ma przedmioty do poz. 105. Postęp 75–120 opiera się wyłącznie na ulepszaniu, Kamieniach Duszy, alchemii, Biologu i chowańcu. Nie blokuje to awansu, ale wyposażenie przestaje rosnąć na 45 poziomów. **[Metin2 + Symulacja]**
4. **Smocza Alchemia jest dominującym systemem endgame** (bez niej EXP/h spada o 43–78%); chowaniec daje 8–26%, Biolog do 25%, Kamienie Duszy 0–20%. **[Symulacja]**
5. **Trzy błędy techniczne naprawione** (PR #31): tarcz nie dało się założyć wcale, przycisk „Sprzedaj” mógł sprzedać przedmiot z Kamieniami Duszy zamiast wybranego, a kostiumy czasowe działały do końca walki z bossem po wygaśnięciu.
6. **Dwie statystyki z `item_proto` są ignorowane przez silnik:** szybkość ataku z broni i bransolet (`APPLY_ATT_SPEED`, 1 535 przedmiotów) oraz atak magiczny broni (`values[1..2]`). Ich włączenie to decyzja balansowa (P1, P2), oszacowana symulacją.
7. **Bossowie są wygrywalni również bez ekwipunku** (wojownik A: 130/152), a wynik od poz. 75 prawie nie zależy od wyposażenia: minimalne obrażenia solo (PŻ/180) przewyższają realne ciosy nawet profilu D, a obrażenia bossa są w praktyce procentem maks. PŻ gracza. **[Idle + Symulacja]**
8. **Treść misji kończy się na poziomie 53** (saga 50, zadania poboczne 53, kampania 50). Przedział 53–120 nie ma żadnej misji. **[Idle]**

---

## 2. Metodologia symulacji

Narzędzia (dokumentacyjne, poza buildem; wszystkie deterministyczne — RNG mulberry32, ponowne uruchomienie daje identyczny wynik):

| Plik | Zakres |
|---|---|
| `scripts/combat-audit-lib.ts` (istniejący) | postać referencyjna, `runHunt` (pętla `simulate()` co 1 s), `bossRun` (`simulateBossFight`) |
| `scripts/endgame-audit-lib.ts` (nowy) | źródła wyposażenia w grze, dobór przedmiotów, profile A–D, budowa postaci (`buildCharacter`), `measure` (1 h polowania) |
| `scripts/endgame-audit.ts` (nowy) | sekcje `profiles`, `availability`, `diagnosis`, `systems`, `bosses`, `tiers` |
| `scripts/endgame-variants.ts` (nowy) | warianty P1 i P2 (bez zmiany silnika) |
| `scripts/progression-sim.ts` (nowy) | pełna symulacja 1–120, scenariusze S1–S4 i kontrola kalibracji K0–K2 |

Uruchomienie: `npx tsx scripts/endgame-audit.ts [sekcja]`, `npx tsx scripts/endgame-variants.ts`, `npx tsx scripts/progression-sim.ts [--specs body,healer] [--scenarios K0,K1,K2] [--json plik]`. Czas: profile ≈ 30 s, pełna progresja 8 specjalizacji × 4 scenariusze ≈ 9 min.

Założenia wspólne:
- **Walka, EXP, Yang, mikstury, bossowie liczone prawdziwym silnikiem gry** (`simulate`, `simulateBossFight`) — bez osobnego silnika.
- Postać: punkty statusu w główną statystykę klasy do 90, potem WIT; 17 punktów w każdą umiejętność ataku/leczenia, potem pasywne (jak w audycie walki).
- Cel polowania: najlepszy cel z rankingu gry (`rankHuntTargets`) wśród zwykłych potworów, które dają nagrody (różnica poziomów < 20, maks. +10 powyżej postaci). Bez kamieni Metin i bossów.
- Mikstury PE: zapas Niebieskiej Mikstury (D) — 400 PE za 700 Yang. Mała mikstura jest tańsza za punkt PE (1,2 wobec 1,75 Yang/PE), więc koszty mikstur w raporcie są **górnym oszacowaniem**.
- Dropy przedmiotów nie są sprzedawane w symulacji (Yang tylko z potworów) — dochód Yang jest **dolnym oszacowaniem**.

## 3. Profile postaci

Wszystkie parametry przedmiotów pochodzą z `item_proto`; „źródło w grze” = tabela dropu (z pominięciem rekordów-zaślepek „????”), szkatułka Wieży Demonów albo broń z osiągnięć.

| Profil | Wyposażenie | Ulepszenie | Kamienie Duszy | Biolog | Smocza Alchemia | Chowaniec | Mikstury PE |
|---|---|---|---|---|---|---|---|
| **A** | brak | — | — | — | — | — | nie |
| **B** | najlepsze ze źródłem w grze na poziom postaci (8 slotów) | +4 | — | — | — | — | tak |
| **C** | jak B | +7 | +3 w każdym gnieździe (broń: Potwora, Śmierci, Penetr.; zbroja: Obrony, Uniku, Uchylenia) | zadania do poziomu postaci | 6 kamieni „Rzadki” (od poz. 30) | Boczuś | tak |
| **D** | jak B | +9 | +4 | jak C | 6 kamieni „Legendarny” (komplet bonusów) | Mini Azrael | tak |

Broń wg specjalizacji: body/mental — dwuręczna lub miecz; weapon/black-magic — miecz; dragon/healer — dzwon lub wachlarz; blade — sztylet lub miecz; archer — łuk. Profil A odpowiada postaci referencyjnej z wcześniejszych audytów (te same liczby).

## 4. Wyniki 8 specjalizacji

Pełna tabela (192 wiersze: cel, zabicia/h, s/zabicie, śmierci/h, EXP/h, Yang/h brutto, mikstury/h, Yang netto, boss) — **Załącznik A**. Skrót: zabicia/h · mln EXP/h; boss najbliższy poziomem: W — wygrana, P — porażka. **[Symulacja]**

| Spec | Poz. | A: zab./h · mln EXP/h | B | C | D | Boss poziomu (A / B / C / D) |
|---|---|---|---|---|---|---|
| body | 30 | 863 · 1.78 | 1062 · 2.19 | 1800 · 3.70 | 1800 · 3.70 | W / W / W / W |
| body | 50 | 489 · 1.20 | 1004 · 1.28 | 1890 · 1.28 | 1890 · 1.28 | W / W / W / W |
| body | 75 | 95 · 0.47 | 574 · 2.84 | 640 · 7.78 | 860 · 10.45 | W / W / W / W |
| body | 90 | 17 · 0.16 | 195 · 1.79 | 535 · 4.92 | 617 · 5.67 | P / P / W / W |
| body | 105 | 60 · 0.08 | 237 · 0.72 | 494 · 3.56 | 583 · 4.20 | P / P / W / W |
| body | 120 | 16 · 0.05 | 239 · 0.76 | 575 · 1.83 | 693 · 2.20 | — / — / — / — |
| mental | 30 | 866 · 1.78 | 953 · 1.96 | 1800 · 3.70 | 1800 · 3.70 | W / W / W / W |
| mental | 50 | 498 · 1.22 | 845 · 1.28 | 1890 · 1.28 | 1890 · 1.28 | W / W / W / W |
| mental | 75 | 92 · 0.46 | 517 · 2.56 | 647 · 7.86 | 844 · 10.26 | W / W / W / W |
| mental | 90 | 57 · 0.11 | 177 · 1.63 | 499 · 4.58 | 574 · 5.27 | P / P / P / W |
| mental | 105 | 53 · 0.07 | 209 · 0.64 | 477 · 3.44 | 579 · 4.18 | W / P / W / W |
| mental | 120 | 13 · 0.04 | 209 · 0.66 | 524 · 1.66 | 632 · 2.01 | — / — / — / — |
| weapon | 30 | 860 · 1.77 | 994 · 2.05 | 1800 · 3.70 | 1800 · 3.70 | W / W / W / W |
| weapon | 50 | 488 · 1.20 | 885 · 1.28 | 1663 · 1.28 | 1890 · 1.28 | W / W / W / W |
| weapon | 75 | 97 · 0.48 | 270 · 1.34 | 398 · 4.84 | 490 · 5.95 | W / W / W / W |
| weapon | 90 | 14 · 0.13 | 69 · 0.63 | 252 · 2.32 | 341 · 3.13 | P / W / P / W |
| weapon | 105 | 56 · 0.07 | 167 · 0.21 | 243 · 1.75 | 324 · 2.34 | P / P / P / W |
| weapon | 120 | 14 · 0.04 | 78 · 0.25 | 264 · 0.84 | 344 · 1.09 | — / — / — / — |
| black-magic | 30 | 317 · 0.65 | 961 · 1.98 | 1800 · 3.70 | 1800 · 3.70 | W / W / W / W |
| black-magic | 50 | 261 · 0.64 | 939 · 1.28 | 1296 · 1.28 | 1890 · 1.28 | W / W / W / W |
| black-magic | 75 | 38 · 0.19 | 440 · 2.18 | 447 · 5.43 | 536 · 6.51 | W / W / W / W |
| black-magic | 90 | 19 · 0.04 | 288 · 0.31 | 327 · 3.00 | 424 · 3.90 | P / P / W / W |
| black-magic | 105 | 31 · 0.04 | 329 · 0.41 | 325 · 2.34 | 431 · 3.11 | P / W / W / P |
| black-magic | 120 | 0 · 0.00 | 157 · 0.50 | 296 · 0.94 | 377 · 1.20 | — / — / — / — |
| dragon | 30 | 659 · 1.36 | 1359 · 2.80 | 1800 · 3.70 | 1800 · 3.70 | W / W / W / W |
| dragon | 50 | 519 · 1.27 | 1111 · 1.28 | 1890 · 1.28 | 1890 · 1.28 | W / W / W / W |
| dragon | 75 | 95 · 0.47 | 432 · 2.14 | 417 · 5.07 | 527 · 6.40 | W / W / W / W |
| dragon | 90 | 56 · 0.10 | 242 · 0.45 | 303 · 2.78 | 387 · 3.56 | P / W / W / W |
| dragon | 105 | 62 · 0.08 | 145 · 0.44 | 322 · 2.32 | 423 · 3.05 | P / P / P / W |
| dragon | 120 | 17 · 0.05 | 148 · 0.47 | 289 · 0.92 | 366 · 1.16 | — / — / — / — |
| healer | 30 | 661 · 1.36 | 1169 · 2.41 | 1800 · 3.70 | 1800 · 3.70 | W / W / W / W |
| healer | 50 | 514 · 1.26 | 1075 · 1.28 | 1890 · 1.28 | 1890 · 1.28 | W / W / W / W |
| healer | 75 | 93 · 0.46 | 424 · 2.10 | 412 · 5.01 | 525 · 6.38 | W / W / W / W |
| healer | 90 | 17 · 0.16 | 157 · 1.44 | 321 · 2.95 | 406 · 3.73 | W / W / W / W |
| healer | 105 | 60 · 0.08 | 143 · 0.44 | 327 · 2.36 | 431 · 3.11 | W / W / W / W |
| healer | 120 | 17 · 0.05 | 141 · 0.45 | 302 · 0.96 | 379 · 1.20 | — / — / — / — |
| blade | 30 | 862 · 1.77 | 1018 · 2.10 | 1800 · 3.70 | 1800 · 3.70 | W / W / W / W |
| blade | 50 | 494 · 1.21 | 862 · 1.28 | 1890 · 1.28 | 1890 · 1.28 | W / W / W / W |
| blade | 75 | 96 · 0.48 | 439 · 2.18 | 564 · 6.85 | 688 · 8.36 | W / W / W / W |
| blade | 90 | 14 · 0.13 | 139 · 1.28 | 420 · 3.86 | 528 · 4.85 | W / W / W / W |
| blade | 105 | 59 · 0.07 | 289 · 0.36 | 437 · 3.15 | 541 · 3.90 | P / P / W / W |
| blade | 120 | 16 · 0.05 | 159 · 0.50 | 424 · 1.35 | 529 · 1.68 | — / — / — / — |
| archer | 30 | 869 · 1.79 | 1800 · 3.70 | 1800 · 3.70 | 1800 · 3.70 | W / W / W / W |
| archer | 50 | 493 · 1.21 | 1125 · 1.28 | 1890 · 1.28 | 1890 · 1.28 | W / W / W / W |
| archer | 75 | 97 · 0.48 | 529 · 2.62 | 613 · 7.45 | 803 · 9.76 | W / W / W / W |
| archer | 90 | 13 · 0.12 | 205 · 1.88 | 529 · 4.86 | 845 · 6.09 | W / P / W / W |
| archer | 105 | 54 · 0.07 | 276 · 1.99 | 697 · 5.03 | 850 · 6.13 | P / W / P / W |
| archer | 120 | 12 · 0.04 | 135 · 0.43 | 360 · 1.14 | 439 · 1.39 | — / — / — / — |

Obserwacje:
- **Do poziomu 50** wszystkie specjalizacje z profilem C/D trafiają w limit tempa walki (1 800–1 890 zabić/h = cios co 2 s, jedno trafienie na cel). Różnice ujawniają się dopiero od 75.
- **Najsłabsza specjalizacja: Sura Weapon.** Od poz. 90 ma 35–56% tempa wojownika body przy tym samym profilu (np. D/105: 324 wobec 583 zabić/h). Najsilniejszy w endgame: Ninja Archer (D/105: 850 zabić/h, 6,1 mln EXP/h). W pełnej progresji S4 czas do 120 wynosi od 83 h (Archer) do 181 h (Weapon) — 2,2× (sekcja 11).
- **Black Magic bez ekwipunku na 120 nie zabija nic** (0 zabić, 26 śmierci/h) — przy jakimkolwiek wyposażeniu problem znika (B: 157/h).
- **Przeżywalność:** od profilu B śmierci na najlepszym celu spadają do 0–1/h na każdym poziomie. Śmierci występują głównie w profilu A na 30 (40–49/h przy celu z 1 800 zabić/h) i 90–120.
- **Zużycie PE i mikstur:** profil B wypija 43–135 mikstur/h (30–95 tys. Yang/h). C — 0–53/h, D — 0: pula PE z alchemii i kradzież PE w pełni wystarczają.

## 5. Analiza poziomów 1–120

| Przedział | Co ogranicza postęp **[Symulacja]** | Godziny (mediana S1 / S4) |
|---|---|---|
| 1–30 | nic — limit tempa walki; misje dają ≈ 37% EXP do poz. 53 | 11 / 7,6 |
| 30–50 | nic — postać z ekwipunkiem uderza w limit 1 cios / 2 s | 12 / 5,4 |
| 50–75 | brak mikstur PE (bez nich umiejętności rzadko); od 70 cele „bezpieczne” dla A maleją | 22 / 7,5 |
| 75–90 | wyposażenie przestaje rosnąć (broń 75, zbroja 66); skok kosztu poziomu na 75 (×5) | 76 / 23 |
| 90–105 | mało potworów wokół 90 (27 rekordów w paśmie ±5 poz.), mediana PŻ 20 tys.; od 100 EXP/PŻ spada do 0,21 | 211 / 36 |
| 105–120 | najwyższy zwykły potwór ma poz. 107; od 110 ranking wybiera cele 95–103 | 389 / 101 |

**Diagnoza 90+ (Załącznik B):** na poziomie 90 nagrody daje 159 zwykłych potworów, ale „bezpiecznych” (ranking: postać przeżywa) dla postaci A jest 29, dla D — 108. Postać A zabija 15 potworów/h, D — 629. Wariant D z hipotetycznymi przedmiotami 90–105 z `item_proto` (bez źródła w grze) zabija 470–790/h — tyle samo lub niewiele więcej niż D z przedmiotami 75 (617–693/h). Wniosek: **od 75 to ulepszenia i systemy, a nie poziom przedmiotu, decydują o tempie**; brak przedmiotów 76–105 jest raczej brakiem celu długoterminowego niż blokadą.

## 6. Analiza wyposażenia

### 6.1 Dostępność (najwyższy wymagany poziom: ze źródłem w grze / w `item_proto`)

| Slot | broń | zbroja | hełm | tarcza | bransoleta | buty | naszyjnik | kolczyki |
|---|---|---|---|---|---|---|---|---|
| Wszystkie specjalizacje | 75 / 87 | 66 / 90 | 80 / 80 | 81 / 81 | 58 / 100 | 65 / 65 | 60 / 100 | 62 / 100 |

Najwyższe źródła (wojownik): broń — Miecz Żalu z osiągnięcia „Legenda pola bitwy” (poz. 75) i szkatułki Wieży; zbroja — Silna Lodowa Wiedźma (12,5%); hełm, buty — Beran-Setaou (5%); tarcza — Zły Piekielny Generał / Tartar (0,02–0,08%); biżuteria — bossowie Piekła (0,01–0,1%). Wymagany poziom 81 tarczy i 80 hełmu to jedyne przedmioty powyżej 75.

### 6.2 Czy wyższy poziom przedmiotu daje przewagę? (postać poz. 75, bez systemów, Załącznik C)

Przejście z przedmiotów na poz. 35 na przedmioty na poz. 75 daje +17–37% ataku i +7–26% EXP/h; ulepszenie +0 → +9 przedmiotów na poz. 75 — kolejne +9–21% EXP/h. Przewaga jest **odczuwalna, ale umiarkowana** — wielokrotnie mniejsza niż wpływ mikstur PE i alchemii.

### 6.3 Kontrola poprawności (lista z zadania)

| Sprawdzenie | Wynik |
|---|---|
| Każdy przedmiot działa zgodnie z przeznaczeniem | **Błąd #1 (naprawiony):** tarcz nie dało się założyć. **Ignorowane statystyki:** `APPLY_ATT_SPEED` (P2), atak magiczny broni (P1), `APPLY_EXP_DOUBLE_BONUS` (20 przedmiotów), `APPLY_MANA_BURN_PCT`; bez efektu w idle z natury: `MOV_SPEED`, `CAST_SPEED`, `RESIST_<klasa>`, `ATTBONUS_<klasa>`, `SKILL_DEFEND_BONUS`, `MAX_STAMINA`. |
| Bonusy naliczane prawidłowo | Tak — atak/obrona z `values`, premia ulepszenia `values[5]` raz, statystyki przez `statusBonuses`, rasowe/żywiołowe z limitami. |
| Bez podwójnego naliczania | Tak — bonusy założonego przedmiotu są wyliczane z `item_proto` + osadzonych kamieni przy każdym założeniu; osadzenie w założonym przedmiocie dopisuje dokładnie bonus kamienia. |
| Zmiana wyposażenia od razu aktualizuje statystyki | Tak — `characterBonuses` liczone na bieżąco, PŻ/PE przycinane `clampVitalsToEquipment`. |
| Zdjęcie usuwa bonusy | Tak. |
| Kamienie działają tylko na założonym przedmiocie | Tak (sekcja 7). |
| Sprzedaż przedmiotu z kamieniem | **Błąd #2 (naprawiony):** przycisk mógł sprzedać inną sztukę o tym samym VNUM. |
| Ulepszanie nie duplikuje | Tak — jedna sztuka zużyta, jedna dodana; blokada przy powtórzonych identyfikatorach; kamienie i limity czasu przenoszone (`copyRefinementMetadata`). |
| Wymagania klasowe i poziomowe | Tak — `canEquipItemData` i ponowna kontrola w `equipItem`. |
| Stare zapisy | Tak — brak nowych pól zapisu; `readSocketedStones` waliduje gniazda. |
| Wygasanie przedmiotów czasowych | **Błąd #3 (naprawiony):** w walce z bossem wygasły kostium działał do końca walki. |

## 7. Kamienie Duszy

Zatwierdzone zasady (broń i zbroja, gniazda z `item_proto` maks. 3, osadzenie zawsze udane, bez wyjmowania, bonus tylko na założonym przedmiocie) **są zaimplementowane poprawnie**; nie zmieniano ich.

- **Gniazda:** broń: 0–3 (3 gniazda ma ≈ 50% baz broni), zbroje: 1–3. Kamień broni pasuje tylko do broni, zbroi tylko do zbroi; pełne gniazda odrzucane; kamień jest zużywany dokładnie 1 raz; przedmiot ze stosu jest wydzielany jako osobna sztuka.
- **Bonusy (+0 → +4)** **[Metin2]**: Potwora 1→8% obrażeń przeciw potworom, Śmierci 1→8 pkt krytyka, Penetr. 1→8 pkt przeszycia, Obrony 2→15 obrony, Uniku/Uchylenia 1→8%, Magii 30→150 PE. Wszystkie trafiają do realnych statystyk walki.
- **Zakładanie/zdejmowanie/zapis/ulepszanie:** gniazda przechodzą z przedmiotem; bonus doliczany przy założeniu, znika przy zdjęciu; stare zapisy bez gniazd działają bez migracji; walidacja z zapisu odrzuca niepoprawne wpisy.
- **Duplikacja:** brak ścieżki — osadzenie zużywa kamień, sprzedaż (po naprawie #2) i ulepszanie operują na konkretnej sztuce.
- **Wpływ na 8 specjalizacji** (D minus kamienie, Załącznik D): 0–20% EXP/h; największy dla Archera (poz. 75: +25%), najmniejszy dla wojownika na 75 (0%). Kamienie są wartościowym, ale drugorzędnym systemem.
- **Uwaga projektowa:** kamienie są tracone przy wymianie przedmiotu na nowy (nie da się ich wyjąć). Przy braku przedmiotów powyżej 75 nie jest to dziś problemem.

## 8. Ekonomia Yang

Uzupełnia `docs/yang-economy-audit-2026-12.md`. **[Symulacja]** (dochód — dolne oszacowanie, mikstury — górne).

- **Dochód netto (po miksturach) z polowania, mediana 8 specjalizacji:** S1 (auto-polowanie): 87k → 254k → 173k → 187k → 93k → **−13k Yang/h** w przedziałach 1–30 … 105–120. S4 (wszystkie systemy): 95k → 487k → 374k → 514k → 495k → 274k Yang/h.
- **Ryzyko blokady przez Yang:** postać ze słabym ekwipunkiem, która kupuje mikstury PE, od poz. ≈ 105 wydaje na nie więcej, niż zarabia (S1, 105–120: mediana −13 tys. Yang/h). Gdy mikstury się skończą, tempo spada do poziomu bez umiejętności — to miękka blokada, nie twarda. (Ujemny bilans na poz. 2–12 we wszystkich scenariuszach to artefakt symulacji: zapas składa się z najdroższej mikstury (D); w grze gracz kupi tańszą (M).)
- **Ulepszanie jako główny odpływ** (koszt oczekiwany wg tabeli Idle, 1 przedmiot / 8 slotów): +4: 24,6 tys. / 197 tys.; +7: 325 tys. / 2,6 mln; +9: 1,74 mln / **13,9 mln**. W S3/S4 (cel +7 od 40, +9 od 75) Yang **ogranicza tempo ulepszania aż do poz. ≈ 95–98** (73–79 poziomów poniżej celu), a łączny wydatek to ≈ 20–21 mln. Yang ma więc realne zastosowanie i nie blokuje progresji.
- **Nadmierne gromadzenie:** gracz, który nie ulepsza (S1, S2), kończy grę z 15–42 mln Yang i wydaje < 1 mln. Poza ulepszaniem i miksturami nie ma odpływów skalujących się z poziomem.
- **Źródła inflacji:** Beran-Setaou (29,25 mln Yang za zwycięstwo co 30 min; profil D wygrywa w ≈ 21 min) i Silna Lodowa Wiedźma (1,07 mln) przewyższają godzinę polowania kilkadziesiąt razy. Bez zmian (dane źródłowe), ale warto o tym wiedzieć przy kolejnych odpływach.
- **Mikstury PŻ** nie mają zastosowania w grze (brak automatycznego użycia i sprzedaży w sklepie) — patrz propozycja Y5.

## 9. Systemy długoterminowe — realna wartość 75–120

Profil D minus jeden system, EXP/h (Załącznik D) **[Symulacja]**:

| System | Wpływ na EXP/h (75 / 90 / 105) | Obrażenia | Przeżywalność | Bossowie | Uwagi |
|---|---|---|---|---|---|
| **Smocza Alchemia** | −47…−51% / −43…−49% / −45…−78% | Rubin +300 ataku, Diament +15% obrażeń umiejętności, Szafir 10% przeciw potworom | +20% i +3 000 PŻ (Jadeit), odporności | krytyk/przeszycie | **najważniejszy system endgame**; daje też PE, więc profil D nie potrzebuje mikstur |
| Chowaniec | −8…−26% | 10–20% przeciw potworom | +500…+1 500 PŻ | tak | 7 dni, z wypraw (1–10%) |
| Biolog | +3…−25% (bez Biologa ranking czasem wybiera inny cel) | +50 ataku, +10% ataku, 8% przeciw potworom (7–8) | +60 obrony, 10–20% redukcji | tak | nagrody 1 i 5 (szybkość ruchu) bez efektu; szkatułki 50109–50115 bez zawartości |
| Kamienie Duszy | 0…−20% | krytyk, przeszycie, przeciw potworom | obrona, unik, blok | krytyk | patrz sekcja 7 |
| Ulepszanie +0→+9 | +10–25% | +premia `values[5]` | obrona | niewielki | główny odpływ Yang |
| Tarcza (po naprawie #1) | 0% na najlepszym celu | — | obrona | — | przy 0 śmierciach obrona nie zmienia tempa |
| Wyprawy | — | — | — | — | źródło chowańców, przedmiotów Biologa i Błogosławieństwa Łowcy (bez zmian od audytu L2) |

**Systemy dekoracyjne lub bez efektu w idle:** nagrody Biologa 1 i 5 (szybkość ruchu), szkatułki-nagrody Biologa, przedmioty z `APPLY_EXP_DOUBLE_BONUS`, rodzaje Kamieni Duszy usunięte z dropu (decyzja 18.12). Wszystkie pozostałe systemy dają realną moc.

## 10. Bossowie i Wieża Demonów

**[Idle + Symulacja]**, Załącznik E:

| Profil | Wojownik body: wygrane / porażki | Szaman healer: wygrane / porażki |
|---|---|---|
| A | 130 / 22 | 146 / 6 |
| B | 133 / 19 | 152 / 0 |
| C | 134 / 18 | 151 / 1 |
| D | 148 / 4 | 151 / 1 |

(152 bossów z kompletnymi danymi walki, postać na poziomie bossa, min. 30; brak walk bez rozstrzygnięcia po wdrożeniu D4.)

- **Wyposażenie prawie nie zmienia wyniku od poz. 75.** Minimalny cios solo to PŻ bossa / 180 (+ regeneracja), np. 5 452 dla Głównego Gnolla Strażnika. Realny cios profilu D (atak ≈ 1 050 przed odjęciem obrony bossa 252) jest wielokrotnie niższy, więc ulepszenia i alchemia nie skracają walki — liczą się tylko krytyki (×2 progu). Obrażenia bossa są ograniczone do 1,2% maks. PŻ gracza na cios, ale przebicie dodaje **własną obronę gracza** do obrażeń, a trucizna zabiera 5% maks. PŻ co 3 s — więc PŻ i obrona nie wydłużają walki. O wyniku decydują krytyki, ogłuszenie i odporność na przebicie/truciznę; walka trwa zwykle 2–5 min.
- **Nagrody:** bossowie poz. 97–105 dają 104–415 tys. EXP za walkę z cooldownem 30 min — dwie walki na godzinę to ≈ 4–17% EXP/h polowania profilu D. Kamienie Metin oznaczone jako bossowie dają 42–51 EXP (dane `mob_proto`). Beran-Setaou: 3,56 mln EXP i 29,25 mln Yang (walka ≈ 21 min dla D).
- **Ryzyko blokady:** brak — po D4 nie ma walk bez rozstrzygnięcia, istnieje przycisk wycofania, walka offline jest zgodna z online (testy z audytu walki).
- **Wieża Demonów:** balans i zasady (śmierć kończy run, próg 16 poziomów) bez zmian; testy istnieją (`demonTower.fight.test.ts`). Jedyna zmiana: Płatnerz Wieży rozpoznaje teraz tarcze (naprawa #1).
- **Brakujące nagrody:** bossowie 75+ nie dają przedmiotów wyposażenia powyżej poz. 81 (patrz 6.1). Propozycje: G1, B1.

## 11. Pełna symulacja progresji 1–120

**[Symulacja]** `scripts/progression-sim.ts`: na każdym poziomie 1–119 postać w stanie wynikającym ze scenariusza poluje 1 h prawdziwym silnikiem; czas poziomu = (koszt − EXP z misji) / EXP na godzinę; ulepszanie opłacane z salda Yang (nowy przedmiot w slocie zaczyna od +0). Nie modeluje wypraw, Wieży, zleceń łowieckich, bossów ani czasu zbierania przedmiotów Biologa (opóźnienie przyjęte ryczałtem).

| Scen. | Założenia |
|---|---|
| **S1** | Głównie automatyczne polowanie: wyposażenie z dropu z opóźnieniem 10 poziomów, +0, bez misji i systemów; mikstury PE |
| **S2** | Misje i systemy poboczne: jak S1, ulepszenia do +3, misje, Biolog z opóźnieniem 10 poz., Boczuś od 40, alchemia „Szlifowany” od 50 / „Rzadki” od 80 |
| **S3** | Farmienie i wyposażenie: opóźnienie 5 poz., +7 od 40 / +9 od 75 (z budżetu Yang), Kamienie +3 od 50 / +4 od 90, alchemia „Rzadki” od 60 / „Antyczny” od 90 |
| **S4** | Wszystkie systemy: S3 + misje, Biolog z opóźnieniem 5 poz., alchemia od 30 do „Legendarny” od 100, Boczuś od 30, Mini Azrael od 90 |

Godziny łącznie od poziomu 1 — mediana 8 specjalizacji (zakres min–maks) i czas przedziałów:

| Scen. | → 30 | → 50 | → 75 | → 90 | → 105 | → 120 | 1–30 | 30–50 | 50–75 | 75–90 | 90–105 | 105–120 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| S1 | 11 | 23 | 44 (39–55) | 109 | 286 | 689 (401–1 128) | 11 | 12 | 22 | 76 | 211 | 389 |
| S2 | 7,7 | 15 | 24 (21–29) | 49 | 92 | 210 (149–283) | 7,8 | 7,8 | 9,3 | 30 | 47 | 137 |
| S3 | 10 | 22 | 36 (33–41) | 62 | 107 | 237 (180–352) | 11 | 12 | 15 | 30 | 52 | 154 |
| S4 | 7,5 | 13 | 19 (18–23) | 40 | 73 | 160 (105–209) | 7,6 | 5,4 | 7,5 | 23 | 36 | 101 |

Pełna tabela per specjalizacja — **Załącznik F**.

| Scen. | Główne źródła EXP | Główne źródła Yang | Główne ograniczenia |
|---|---|---|---|
| S1 | polowanie (100%) | polowanie; mikstury zjadają 30–100% dochodu od 90 | brak umiejętności bez PE na 90+, cele 100+, ujemny bilans Yang od ≈ 105 |
| S2 | polowanie, misje (≈ 37% EXP do 53) | polowanie; 36–43 mln niewydanych Yang | treść misji kończy się na 53; brak odpływów Yang |
| S3 | polowanie | polowanie; ≈ 21 mln wydane na ulepszanie | Yang ogranicza ulepszanie do ≈ 95–98 |
| S4 | polowanie, misje do 53 | polowanie | cele powyżej 105; brak przedmiotów 76+ |

**Kontrola kalibracji krzywej EXP (K0–K2, wojownik body / szaman healer):**

| Scen. | Założenia | → 75 | → 120 |
|---|---|---|---|
| K0 | replika D6: ekwipunek +0 na swój poziom, misje, **bez umiejętności i mikstur** | 60 / 74 h | 1 647 / 2 873 h |
| K1 | K0 + punkty umiejętności | 56 / 64 h | 1 283 / 2 096 h |
| K2 | K1 + mikstury PE | 29 / 29 h | 387 / 711 h |

K0 odtwarza wynik kalibracji D6 (≈ 60 h do 75) — model jest spójny z testem `progression.simulation.test.ts`. Różnica między D6 a rzeczywistym tempem wynika z umiejętności i mikstur PE, nie z błędu w krzywej.

## 12. Wykryte i naprawione błędy

### Naprawione (PR #31, scalony, `fad7b33`)

| # | Błąd | Skutek | Naprawa | Test regresyjny |
|---|---|---|---|---|
| 1 | Wszystkie 120 tarcz w zaimportowanym `item_proto` ma `wear` = `WEAR_UNIQUE` zamiast `WEAR_SHIELD`. | Slotu tarczy nie dało się wypełnić; 33 rodziny tarcz wypadają w grze bez zastosowania; Płatnerz Wieży ich nie przyjmował. | `effectiveWearFlags()` — dla `ARMOR_SHIELD` flaga z podtypu; dane źródłowe bez zmian. | „tarcze…” (4 testy) |
| 2 | Przycisk „Sprzedaj” w plecaku sprzedawał według VNUM. | Przy dwóch sztukach mógł sprzedać przedmiot z osadzonymi Kamieniami Duszy zamiast wybranego. | Sprzedaż wskazanej sztuki (`entryId`); sprzedaż wg VNUM (podsumowanie łupów) najpierw bez kamieni. | „sprzedaż przedmiotu z osadzonymi Kamieniami Duszy” (3 testy) |
| 3 | `simulateBossFight` nie usuwał wygasłych przedmiotów czasowych; sumy premii rasowych, kradzieży i premii do umiejętności nie sprawdzały wygaśnięcia. | Kostium z premią przeciw potworom działał do końca walki z bossem (do 8 h offline). | Wygaśnięcie w swojej sekundzie jak w `simulate()`; wspólny `activeEquippedItems()`. | „przedmioty czasowe w walce z bossem” (2 testy) |

Plik testów: `src/engine/endgame.audit.test.ts` (9 testów; 7 nie przechodzi na kodzie sprzed naprawy). Wynik po naprawach: 51 plików / 799 testów Vitest, testy Node, type-check i build — lokalnie i w CI.

### Wykryte, nienaprawione (wymagają decyzji — zmiana balansu)

| # | Problem | Propozycja |
|---|---|---|
| 4 | `APPLY_ATT_SPEED` z broni i bransolet (1 535 przedmiotów, +15…+40%) jest ignorowany. | P2 |
| 5 | Atak magiczny broni (`values[1..2]` + premia ulepszenia) jest ignorowany; magiczne specjalizacje nie zyskują siły umiejętności z broni. | P1 |
| 6 | `APPLY_EXP_DOUBLE_BONUS` (20 przedmiotów, m.in. kostium czasowy) nie działa. | P3 |
| 7 | Kalibracja D6 nie uwzględnia umiejętności ani mikstur PE. | E1 |
| 8 | Brak źródeł wyposażenia powyżej poz. 75 (broń) / 66 (zbroja). | G1 |

## 13. Propozycje zmian balansu (z symulacjami)

> **Status:** właściciel zatwierdził E1 ze zmienionym celem — ≈ 150 h do 75 dla postaci z dobrym ekwipunkiem. Wdrożono inną kalibrację (sekcja 16); tabela poniżej to pierwotna propozycja (liczby sprzed korekty).

**E1 — Krzywa EXP 1–74 przeliczona z umiejętnościami i miksturami PE.** Ta sama metoda co D6, ale postać używa umiejętności i mikstur (K2). Mnożniki kosztów: **poziomy 1–29 ×1,45; 30–49 ×1,91; 50–74 ×3,59**; od 75 bez zmian. Krzywa pozostaje ściśle rosnąca (koszt 74 → 75: 4,95 mln → 6,96 mln). Po zmianie **trzeba przeliczyć nagrody EXP misji** (test `questExpRewards.test.ts` pilnuje widełek 25–75% kosztu poziomu).

| Scen. | → 75 obecnie | → 75 po E1 | → 120 obecnie | → 120 po E1 |
|---|---|---|---|---|
| K2 (kalibracja) | 24 h | 60 h | 415 h | 451 h |
| S1 | 34 h | 84 h | 498 h | 548 h |
| S2 | 19 h | 45 h | 171 h | 196 h |
| S3 | 28 h | 66 h | 201 h | 236 h |
| S4 | 17 h | 39 h | 123 h | 145 h |

Alternatywa E1-0: zostawić krzywę — gra jest wtedy ≈ 2,5× szybsza do 75 niż zakładano. **Nie proponuję zmian od 75:** krzywa stałego czasu na poziom (8 h) przy malejącym EXP/h na 105+ wymagałaby kilkukrotnego podniesienia kosztów 75–100 (sprawdzone — daje 700–3 000 h do 120). Lepiej najpierw rozwiązać G1 i T1.

**P1 — Atak magiczny broni.** Doliczać `floor((values[1] + values[2]) / 2) + values[5]` do ataku magicznego (jak w Metin2). Wpływ (profil C, Załącznik G): black-magic, dragon, healer **+19…+52% EXP/h** na 75–105; sura weapon +0…+9%; klasy fizyczne bez zmian. Wyrównuje słabszą pozycję magów w endgame.

**P2 — Szybkość ataku z przedmiotów.** Doliczać `APPLY_ATT_SPEED` założonych przedmiotów (broń 15–40%, rośnie z ulepszeniem; bransolety) do szybkości ataku. Wpływ na EXP/h na poz. 75–105 (mediana 8 specjalizacji): **B +11%, C +24%, D +19%** (kwartyle 8–35%; pojedyncze wiersze z dużą zmianą to zmiana celu polowania w rankingu); na poziomach 30–50 limit tempa walki rośnie o ≈ 30% (1 890 → 2 466 zabić/h). Po P2 krzywa EXP wymaga ponownej kalibracji (razem z E1).

**P3 — `APPLY_EXP_DOUBLE_BONUS`.** Szansa (%) na podwójny EXP z zabicia, jak w Metin2. Dotyczy 20 przedmiotów, w tym czasowego kostiumu fryzury.

**G1 — Wyposażenie 76–105.** Dodać źródła dla przedmiotów 80–105 z `item_proto` (np. tabela dropu bossów 89–107, szkatułka Wieży, osiągnięcia „Legenda” na 90/105). Wymaga **wiarygodnego źródła danych** (TMP4/Wiki) — bez niego tylko jako jawna reguła Idle. Symulacja: przedmioty 90–105 dają +0…+30% zabić/h profilu D — główną wartością jest cel długoterminowy, nie tempo.

**T1 — Cele polowania 100+.** Najwyższy zwykły potwór ma poz. 107, a w paśmie 85–95 jest tylko 27 rekordów. Na 110–120 ranking wybiera potwory 95–103. Propozycja: przyznawać pełną nagrodę do różnicy 20 poziomów także postaciom 108–120 wobec najwyższych potworów (już tak działa) i dodać wyprawy/ Wieżę z nagrodą EXP skalowaną poziomem jako alternatywę. Do decyzji.

**B1 — Bossowie zależni od wyposażenia.** (a) przebicie bossa dodaje obrażenia oparte na ataku bossa, a nie obronie gracza; (b) trucizna bossa liczona od obrażeń bossa, a nie % maks. PŻ. Dzięki temu PŻ i obrona gracza wydłużą walkę. Nie zmienia zatwierdzonej reguły minimalnych obrażeń (D4).

**Y5 — Mikstury PŻ.** Automatyczne użycie Czerwonej Mikstury przy < 30% PŻ (cena z `shopBuy`), jak mikstury PE. Daje odpływ Yang dla graczy, którzy nie ulepszają, i zmniejsza śmierci profilu A/B.

**Y6 — Tańsza mikstura PE dla graczy na 105+ bez ekwipunku** — nie proponuję zmiany cen; wystarczy w UI pokazywać bilans „Yang/h netto” w podsumowaniu sesji, aby gracz widział, że mikstury przewyższają dochód.

**S1-W — Sura Weapon.** Najwolniejsza specjalizacja (S1: 746 h do 120 wobec 327 h wojownika). Umiejętności fizyczne skalują się z INT, a atak z SIŁ (opisane w audycie walki). Propozycja do analizy razem z P1: skalowanie umiejętności Sury Weapon z SIŁ.

## 14. Decyzje wymagające zatwierdzenia właściciela

**Status 18.12.2026:** P1 i P2 zatwierdzone i wdrożone; E1 zatwierdzone z celem ≈ 150 h do 75, wdrożone (PR #33). G1, T1 wdrożone (Etap 7); P3, Y5, B1 wdrożone, S1-W — bez zmian (Etap 8, sekcja 18).

| # | Pytanie | Rekomendacja |
|---|---|---|
| E1 | Przeliczyć koszty poziomów 1–74 (×1,45 / ×1,91 / ×3,59) i nagrody misji? | **Tak**, razem z P2, jeśli P2 zostanie przyjęte |
| P1 | Włączyć atak magiczny broni? | **Tak** (zgodne z Metin2, wyrównuje magów) |
| P2 | Włączyć szybkość ataku z przedmiotów? | Tak, ale tylko razem z ponowną kalibracją krzywej |
| P3 | Włączyć `APPLY_EXP_DOUBLE_BONUS`? | Tak (mały zasięg) |
| G1 | Dodać źródła przedmiotów 80–105? Z jakiego źródła danych? | Tak, po znalezieniu danych TMP4/Wiki |
| T1 | Dodatkowe źródło EXP dla 105–120? | Do decyzji |
| B1 | Bossowie: przebicie i trucizna niezależne od maks. PŻ gracza? | Tak |
| Y5 | Automatyczne mikstury PŻ? | Tak |
| S1-W | Skalowanie umiejętności Sury Weapon z SIŁ? | Do analizy |
| Otwarte z wcześniejszych etapów | D7 (`side-09` → `side-12`), nagrody EXP osiągnięć/Wieży/bossów do nowej krzywej, treść 53+ | bez zmian |

## 15. Rzeczywiste pomiary

W tym etapie **nie wykonano pomiarów na prawdziwym zapisie** (właściciel pracuje wyłącznie na iPhonie; środowisko audytu nie ma dostępu do jego zapisu ani do strony gry). Wszystkie liczby powyżej to symulacje. Propozycja pomiaru: eksport zapisu z gry (funkcja eksportu istnieje) → uruchomienie `measure()` na tej postaci → porównanie z dziennikiem sesji offline.

---

## 16. Etap 5 — wdrożone decyzje P1, P2, E1 (18.12.2026, PR #33, `b6fea0f`)

**Wdrożono:**
- **P1** — atak magiczny broni: `floor((values[1] + values[2]) / 2) + values[5]` doliczany do ataku magicznego (jak w Metin2). **[Metin2 → silnik]**
- **P2** — `APPLY_ATT_SPEED` z założonych przedmiotów (broń, bransolety) doliczany do szybkości ataku razem z Biologiem; limit +100% (1 cios/s). **[Metin2 → silnik]**
- **E1** — krzywa EXP: postać z **dobrym ekwipunkiem ≈ 150 h do poziomu 75** (decyzja właściciela). **[Idle]**
- Poprawka narzędzi: postać pomiarowa ma ukończone misje (patrz „Korekta” na początku dokumentu).

**Referencja kalibracji — scenariusz R** (`scripts/progression-sim.ts`): najlepsze wyposażenie ze źródłem w grze na swój poziom, +4 / +7 od 40 / +9 od 75 (opłacane z salda Yang), Kamienie Duszy +3 od 50 / +4 od 90, rozdane umiejętności, automatyczne mikstury PE, saga, zadania poboczne i kampania; **bez** alchemii, Biologa i chowańca. Kalibracja: `scripts/calibrate-exp-curve.ts`, 3 iteracje do zbieżności (EXP/h zależy od zapasu Yang na ulepszenia, a ten — od długości gry).

**Kształt krzywej:** poziomy 1–49 — czas poziomu rośnie liniowo od ≈ 4 min do ≈ 2 h; 50–74 — stały ≈ 3,9 h/poziom; od 75 — koszt poziomu 74 + 1% na poziom (ta sama reguła wzrostu co przed E1). Stałe 8 h/poziom od 75 (cel D6) jest niemożliwe przy ściśle rosnącej krzywej, bo EXP/h od 105 spada ≈ 4× (brak celów, T1). Tabela obejmuje 1–119; nagrody EXP sagi, zadań pobocznych i kampanii przeliczono proporcjonalnie (te same widełki 25–75%). Zlecenia łowieckie (4× EXP potwora), osiągnięcia, bossowie i wyprawy bez zmian.

| Poziom | Koszt przed E1 | Koszt po E1 | Zmiana |
|---|---|---|---|
| 1 | 15 260 | 17 630 | ×1.16 |
| 5 | 33 870 | 86 860 | ×2.56 |
| 10 | 137 500 | 282 480 | ×2.05 |
| 20 | 748 060 | 2 528 780 | ×3.38 |
| 29 | 1 251 170 | 4 813 510 | ×3.85 |
| 30 | 1 251 180 | 5 019 850 | ×4.01 |
| 40 | 1 251 280 | 7 251 380 | ×5.80 |
| 49 | 1 274 650 | 9 270 980 | ×7.27 |
| 50 | 1 278 710 | 9 317 340 | ×7.29 |
| 60 | 1 319 980 | 12 925 000 | ×9.79 |
| 74 | 1 380 000 | 13 859 820 | ×10.04 |
| 75 | 6 956 000 | 13 998 418 | ×2.01 |
| 90 | 7 999 399 | 16 077 391 | ×2.01 |
| 105 | 9 042 800 | 18 156 364 | ×2.01 |
| 119 | 10 016 640 | 20 096 739 | ×2.01 |

**Wyniki po wdrożeniu [Symulacja]** — godziny łącznie od poz. 1, mediana 8 specjalizacji (zakres do 75 i do 120):

| Scen. | → 30 | → 50 | → 75 | → 90 | → 105 | → 120 | zakres → 75 | zakres → 120 |
|---|---|---|---|---|---|---|---|---|
| **R (referencja E1)** | 18 | 52 | **148** | 207 | 316 | 667 | 131–195 | 562–1 140 |
| S1 auto-polowanie | 29 | 82 | 240 | 333 | 510 | 1 033 | 204–306 | 875–2 093 |
| S2 misje i systemy poboczne | 19 | 55 | 109 | 147 | 220 | 415 | 94–133 | 324–545 |
| S3 farmienie i wyposażenie | 26 | 76 | 160 | 192 | 252 | 442 | 128–184 | 361–598 |
| S4 wszystkie systemy | 19 | 42 | 84 | 115 | 165 | 267 | 75–96 | 216–359 |
| K0 +0, bez umiejętności i mikstur (wojownik / szaman) | 24 | 69 | 435 | 757 | 1 731 | 3 682 | 387–483 | 2 601–4 763 |
| K2 +0, umiejętności i mikstury (wojownik / szaman) | 19 | 53 | 167 | 247 | 423 | 889 | 154–180 | 813–966 |

Wnioski:
- Cel E1 spełniony: **148 h** do 75 dla R. Gracz rozwijający wszystkie systemy (S4) potrzebuje ≈ 84 h, gracz tylko polujący na zdobytym ekwipunku bez ulepszeń (S1) ≈ 240 h. Rozwój postaci ma teraz wyraźną wartość czasową.
- Sura Weapon nadal najwolniejsza (R: 195 h do 75, 1 140 h do 120); najszybszy Archer (131 h / 562 h). Rozrzut do 75: 1,5×.
- 75→120 dla R: ≈ 520 h (średnio ≈ 11,5 h/poziom), z czego ≈ 350 h przypada na 105–120 — skutek braku celów polowania 100+ (T1) i wyposażenia 76+ (G1).
- Test `progression.simulation.test.ts` (postać bez umiejętności i mikstur, +0) potwierdza przejście wszystkich misji bez blokad; czas 1 → 75 ≈ 322 h (test: > 150 h, < 400 h).

**Wkład systemów po P1/P2 (profil D minus system, EXP/h, poz. 75 / 90 / 105, 4 specjalizacje)** — Załącznik H:
- Smocza Alchemia: −32…−77% — nadal główny system endgame.
- Chowaniec: −6…−17%; Biolog: +3…−20%; Kamienie Duszy: 0…−12% (wartości dla wojownika na 105 odstają — bez Biologa lub chowańca ranking wybiera inny cel, −55%).
- Mikstury PE i tarcza: 0% dla profilu D (pula PE z alchemii; brak śmierci).

**Otwarte decyzje:** P3, G1, T1, B1, Y5, S1-W (sekcja 14). Najważniejsze dla 105–120: **T1** i **G1**.

## 17. Etap 7 — G1, T1, Saga II (18.12.2026)

**Wdrożono:**
- **G1** (PR #37, `20cf9ce`) — przerabianie: przedmiot +9 → następny model +0 według pola `refine` z `item_proto` **[Metin2]**; przepisy 501 (Seon-Pyeong), 610 (Jae-Seon Kim, Przylądek, poz. 90+) i 530 (zbroje/buty) z Wiki **[Metin2 Wiki]**; Zatruty miecz +9 → Runiczny Miecz +0 — reguła właściciela **[Idle]**; Odłamki Energii u Alchemika — formuła Idle **[Idle]**. Mieczy Cyjanitowych i „Smoka Mroku” brak w `item_proto` — nie dodano ich (zakaz wymyślania przedmiotów).
- **T1** (PR #38, `ae597c3`) — mapa Przylądek Smoczego Ognia: potwory, bossowie i Metiny z Wiki **[Metin2 Wiki]**; nagrody mimo różnicy 20 poziomów tylko na tej mapie **[Idle]**.
- **Saga II „Smocze Ognie”** — 22 misje, poz. 59–116, autorska fabuła **[Idle]**, cele z `mob_proto` **[Metin2]**. Liczba pokonań dla celów o dużym HP skalowana (≈ 900 000 HP łącznie, min. 8). Olbrzymów z Krainy Gigantów (72–178 tys. HP) nie użyto jako celów — postać +0 nie robiła na nich postępu (test progresji utykał na 72).

**Kalibracja [Symulacja]:** saga II dodaje EXP z misji w 59–74, więc R spadło do 133 h do 75. Krzywa od 50 przemnożona ×1,22 (`calibrate-exp-curve.ts --write`, nagrody misji przeliczone proporcjonalnie). Po zmianie:

| Spec | → 75 | → 90 | → 105 | → 120 |
|---|---|---|---|---|
| body | 148 | 196 | 284 | 498 |
| mental | 162 | 211 | 304 | 533 |
| weapon | 195 | 272 | 418 | 782 |
| black-magic | 149 | 201 | 274 | 483 |
| dragon | 141 | 186 | 259 | 461 |
| healer | 142 | 187 | 258 | 460 |
| blade | 169 | 227 | 331 | 585 |
| archer | 131 | 176 | 241 | 483 |
| **mediana** | **148,5** | — | — | **≈ 490** |

Godziny w przedziałach (mediana): 50–75 96 h, 75–90 49 h, 90–105 88 h, **105–120 228 h (≈ 15 h/poziom)**. Test `progression.simulation.test.ts` (+0, bez umiejętności) nadal przechodzi wszystkie misje poniżej 75.

**Decyzja właściciela (18.12.2026): wariant (c)** — tempo 105–120 bez zmian (≈ 15 h/poziom w R); 105–120 to celowo długi endgame. Odrzucone: (a) mnożnik EXP Przylądka, (b) niższy koszt poziomów 105–120.

## 18. Etap 8 — decyzje P3, Y5, B1; S1-W bez zmian (18.12.2026)

- **P3** — `APPLY_EXP_DOUBLE_BONUS` z założonych przedmiotów (i premii Smoczych Kamieni) = szansa % na podwójny EXP z potwora i bossa, limit 100% **[Metin2 → silnik]**. Źródła w `item_proto`: Łuk Niebieskiego Smoka (2–20%), Jadeitowe Buty (1–5%), Pas Mądrości (1–5%), Maska Kifwebe (50%).
- **Y5** — automatyczne Czerwone Mikstury (M/Ś/D: 300/800/1200 PŻ z `values[0]`), w sklepie NPC po cenach `shopBuy`. Próg ustawiany suwakiem (0–90%, domyślnie 30%, 0 = wyłączone) w panelu bossów przed walką i w sklepie; działają w polowaniu, offline i z bossem; koszt w bilansie sesji **[Idle]**.
- **B1** — cios bossa = moc ataku − obrona postaci (min. 15% mocy); moc = średni atak z `mob_proto` × mnożnik bossa (`src/game/bossPower.ts`); przebicie ignoruje obronę, krytyk ×2; trucizna = 20% mocy na tick. Usunięto limit 1,2% maks. PŻ na cios i truciznę 5% maks. PŻ (reguły z sekcji 10 i audytu walki są nieaktualne). Gwarancja minimalnych obrażeń gracza (D4) bez zmian **[Idle]**.
- **Kalibracja B1 [Symulacja]** (`scripts/boss-gear-audit.ts --calibrate --write`): dla każdego z 83 bossów najwyższy mnożnik, przy którym najsłabsza z 8 specjalizacji na poziomie bossa z wyposażeniem +7 (umiejętności, mikstury PE; bez Kamieni Duszy, alchemii, Biologa, chowańca i mikstur PŻ) wygrywa 2 z 3 walk. Mediana mnożnika ≈ 2,5. Beran-Setaou (walka na 900 ciosów) kalibrowany na pełny endgame (profil D).

| Ulepszenie | Wygrane (8 spec. × 83 bossów × 3 próby) | Śr. PŻ po wygranej |
|---|---|---|
| przed B1, +0 / +9 | 89% / 91% | 89% / 90% |
| po B1, +0 | 30% | 41% |
| po B1, +4 | 47% | 35% |
| po B1, +7 | 87% | 35% |
| po B1, +9 | 95% | 46% |

Najsłabiej przy +7: Sura Weapon (71% walk; S1-W bez zmian z decyzji właściciela). Mikstury PŻ dają dodatkowy zapas ponad kalibrację.

**Healer (decyzja właściciela 19.12.2026):** przed zmianą Szaman Healer wygrywał ≈ 99% walk nawet na +0 (leczenie przewyższało obrażenia). Leczenie w walce z bossem działa teraz z 5% skuteczności (`BOSS_HEAL_RATIO`, przegląd wartości 0,5 / 0,3 / 0,15 / 0,08 / 0,05 / 0,03); w polowaniu bez zmian. Healer: +0 32%, +4 53%, +7 98%, +9 99%. Wszystkie specjalizacje razem: +0 22%, +4 41%, +7 87%, +9 95% (śr. PŻ po wygranej 20 / 23 / 28 / 41%).

## Załącznik A — profile A–D, 8 specjalizacji (pełna tabela, po korekcie pomiaru, silnik `340f59e`)

| Spec | Poz. | Profil | Cel (poz.) | Zab./h | s/zab. | Śm./h | EXP/h | Yang/h brutto | Mikstury PE/h | Yang/h netto | Boss (poz.): wynik, czas |
|---|---|---|---|---|---|---|---|---|---|---|---|
| body | 30 | A | Bezduszna Eun-Jung (26) | 863 | 4 | 45 | 1 776 054 | 239 749 | 0 | 239 749 | Skalista Małpa (30): wygrana, 260 s |
| body | 30 | B | Bezduszna Eun-Jung (26) | 1062 | 3 | 35 | 2 185 596 | 295 347 | 85 | 235 847 | Skalista Małpa (30): wygrana, 70 s |
| body | 30 | C | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 500 472 | 3 | 498 372 | Skalista Małpa (30): wygrana, 18 s |
| body | 30 | D | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 502 874 | 0 | 502 874 | Skalista Małpa (30): wygrana, 16 s |
| body | 50 | A | Bezduszna Jin-Hee (31) | 489 | 7 | 1 | 1 198 050 | 159 642 | 0 | 159 642 | Wódz Orków (50): wygrana, 228 s |
| body | 50 | B | Bezduszna Jin-Hee (31) | 1004 | 4 | 0 | 1 278 900 | 173 211 | 117 | 91 311 | Wódz Orków (50): wygrana, 76 s |
| body | 50 | C | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 1 278 900 | 171 800 | 62 | 128 400 | Wódz Orków (50): wygrana, 27 s |
| body | 50 | D | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 1 278 900 | 171 639 | 0 | 171 639 | Wódz Orków (50): wygrana, 25 s |
| body | 75 | A | Best. Człowiek Skorpion (60) | 95 | 38 | 0 | 470 820 | 63 229 | 0 | 63 229 | Król Demonów (75): wygrana, 210 s |
| body | 75 | B | Best. Człowiek Skorpion (60) | 574 | 6 | 0 | 2 844 744 | 382 990 | 130 | 291 990 | Król Demonów (75): wygrana, 42 s |
| body | 75 | C | Pustynny Zawadiaka (68) | 640 | 6 | 0 | 7 777 280 | 599 436 | 25 | 581 936 | Król Demonów (75): wygrana, 16 s |
| body | 75 | D | Pustynny Zawadiaka (68) | 860 | 4 | 0 | 10 450 720 | 804 639 | 0 | 804 639 | Król Demonów (75): wygrana, 14 s |
| body | 90 | A | Podziemny Lod. Człowiek (83) | 17 | 212 | 5 | 156 196 | 19 045 | 0 | 19 045 | Generał Huashin (90): porażka, 162 s |
| body | 90 | B | Podziemny Lod. Człowiek (83) | 195 | 18 | 0 | 1 791 660 | 216 477 | 131 | 124 777 | Generał Huashin (90): porażka, 156 s |
| body | 90 | C | Podziemny Lod. Człowiek (83) | 535 | 7 | 0 | 4 915 580 | 598 066 | 10 | 591 066 | Generał Huashin (90): wygrana, 161 s |
| body | 90 | D | Podziemny Lod. Człowiek (83) | 617 | 6 | 0 | 5 668 996 | 684 512 | 0 | 684 512 | Generał Huashin (90): wygrana, 161 s |
| body | 105 | A | Gnoll Wojownik (95) | 60 | 60 | 5 | 75 420 | 13 402 | 0 | 13 402 | Główny Gnoll Strażnik (105): porażka, 225 s |
| body | 105 | B | Gnoll Łucznik (96) | 237 | 15 | 0 | 722 613 | 110 281 | 109 | 33 981 | Główny Gnoll Strażnik (105): porażka, 72 s |
| body | 105 | C | Łowca Setaou (89) | 494 | 7 | 0 | 3 562 728 | 418 408 | 16 | 407 208 | Główny Gnoll Strażnik (105): wygrana, 238 s |
| body | 105 | D | Łowca Setaou (89) | 583 | 6 | 0 | 4 204 596 | 489 339 | 0 | 489 339 | Główny Gnoll Strażnik (105): wygrana, 238 s |
| body | 120 | A | Frost Golem (103) | 16 | 225 | 3 | 50 800 | 7553 | 0 | 7553 | — |
| body | 120 | B | Frost Golem (103) | 239 | 15 | 0 | 758 825 | 114 474 | 108 | 38 874 | — |
| body | 120 | C | Frost Golem (103) | 575 | 6 | 0 | 1 825 625 | 274 609 | 0 | 274 609 | — |
| body | 120 | D | Frost Golem (103) | 693 | 5 | 0 | 2 200 275 | 332 658 | 0 | 332 658 | — |
| mental | 30 | A | Bezduszna Eun-Jung (26) | 866 | 4 | 45 | 1 782 228 | 243 007 | 0 | 243 007 | Skalista Małpa (30): wygrana, 258 s |
| mental | 30 | B | Bezduszna Eun-Jung (26) | 953 | 4 | 41 | 1 961 274 | 264 108 | 57 | 224 208 | Skalista Małpa (30): wygrana, 80 s |
| mental | 30 | C | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 502 983 | 0 | 502 983 | Skalista Małpa (30): wygrana, 26 s |
| mental | 30 | D | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 499 368 | 0 | 499 368 | Skalista Małpa (30): wygrana, 16 s |
| mental | 50 | A | Bezduszna Jin-Hee (31) | 498 | 7 | 1 | 1 220 100 | 164 044 | 0 | 164 044 | Wódz Orków (50): wygrana, 210 s |
| mental | 50 | B | Bezduszna Jin-Hee (31) | 845 | 4 | 0 | 1 278 900 | 170 755 | 76 | 117 555 | Wódz Orków (50): wygrana, 96 s |
| mental | 50 | C | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 1 278 900 | 171 325 | 34 | 147 525 | Wódz Orków (50): wygrana, 31 s |
| mental | 50 | D | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 1 278 900 | 170 117 | 0 | 170 117 | Wódz Orków (50): wygrana, 29 s |
| mental | 75 | A | Best. Człowiek Skorpion (60) | 92 | 39 | 0 | 455 952 | 61 676 | 0 | 61 676 | Król Demonów (75): wygrana, 222 s |
| mental | 75 | B | Best. Człowiek Skorpion (60) | 517 | 7 | 0 | 2 562 252 | 347 134 | 135 | 252 634 | Król Demonów (75): wygrana, 54 s |
| mental | 75 | C | Pustynny Zawadiaka (68) | 647 | 6 | 0 | 7 862 344 | 608 767 | 17 | 596 867 | Król Demonów (75): wygrana, 23 s |
| mental | 75 | D | Pustynny Zawadiaka (68) | 844 | 4 | 0 | 10 256 288 | 794 862 | 0 | 794 862 | Król Demonów (75): wygrana, 20 s |
| mental | 90 | A | Czerwona Driada (77) | 57 | 63 | 0 | 105 678 | 62 981 | 0 | 62 981 | Generał Huashin (90): porażka, 261 s |
| mental | 90 | B | Podziemny Lod. Człowiek (83) | 177 | 20 | 0 | 1 626 276 | 196 089 | 129 | 105 789 | Generał Huashin (90): porażka, 230 s |
| mental | 90 | C | Podziemny Lod. Człowiek (83) | 499 | 7 | 0 | 4 584 812 | 556 534 | 22 | 541 134 | Generał Huashin (90): porażka, 138 s |
| mental | 90 | D | Podziemny Lod. Człowiek (83) | 574 | 6 | 0 | 5 273 912 | 640 479 | 0 | 640 479 | Generał Huashin (90): wygrana, 161 s |
| mental | 105 | A | Gnoll Wojownik (95) | 53 | 68 | 1 | 66 621 | 12 058 | 0 | 12 058 | Główny Gnoll Strażnik (105): wygrana, 322 s |
| mental | 105 | B | Gnoll Łucznik (96) | 209 | 17 | 1 | 637 241 | 96 377 | 118 | 13 777 | Główny Gnoll Strażnik (105): porażka, 72 s |
| mental | 105 | C | Łowca Setaou (89) | 477 | 8 | 0 | 3 440 124 | 401 430 | 21 | 386 730 | Główny Gnoll Strażnik (105): wygrana, 238 s |
| mental | 105 | D | Łowca Setaou (89) | 579 | 6 | 0 | 4 175 748 | 489 698 | 0 | 489 698 | Główny Gnoll Strażnik (105): wygrana, 238 s |
| mental | 120 | A | Frost Golem (103) | 13 | 277 | 0 | 41 275 | 6316 | 0 | 6316 | — |
| mental | 120 | B | Frost Golem (103) | 209 | 17 | 0 | 663 575 | 101 690 | 116 | 20 490 | — |
| mental | 120 | C | Frost Golem (103) | 524 | 7 | 0 | 1 663 700 | 249 658 | 3 | 247 558 | — |
| mental | 120 | D | Frost Golem (103) | 632 | 6 | 0 | 2 006 600 | 302 789 | 0 | 302 789 | — |
| weapon | 30 | A | Bezduszna Eun-Jung (26) | 860 | 4 | 50 | 1 769 880 | 239 620 | 0 | 239 620 | Skalista Małpa (30): wygrana, 300 s |
| weapon | 30 | B | Bezduszna Eun-Jung (26) | 994 | 4 | 42 | 2 045 652 | 277 476 | 53 | 240 376 | Skalista Małpa (30): wygrana, 120 s |
| weapon | 30 | C | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 502 935 | 0 | 502 935 | Skalista Małpa (30): wygrana, 28 s |
| weapon | 30 | D | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 499 374 | 0 | 499 374 | Skalista Małpa (30): wygrana, 20 s |
| weapon | 50 | A | Bezduszna Jin-Hee (31) | 488 | 7 | 1 | 1 195 600 | 160 336 | 0 | 160 336 | Wódz Orków (50): wygrana, 284 s |
| weapon | 50 | B | Bezduszna Jin-Hee (31) | 885 | 4 | 0 | 1 278 900 | 171 495 | 87 | 110 595 | Wódz Orków (50): wygrana, 170 s |
| weapon | 50 | C | Bezduszna Jin-Hee (31) | 1663 | 2 | 0 | 1 278 900 | 171 658 | 49 | 137 358 | Wódz Orków (50): wygrana, 39 s |
| weapon | 50 | D | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 1 278 900 | 171 389 | 0 | 171 389 | Wódz Orków (50): wygrana, 37 s |
| weapon | 75 | A | Best. Człowiek Skorpion (60) | 97 | 37 | 0 | 480 732 | 64 078 | 0 | 64 078 | Król Demonów (75): wygrana, 280 s |
| weapon | 75 | B | Best. Człowiek Skorpion (60) | 270 | 13 | 0 | 1 338 120 | 180 800 | 73 | 129 700 | Król Demonów (75): wygrana, 152 s |
| weapon | 75 | C | Pustynny Zawadiaka (68) | 398 | 9 | 0 | 4 836 496 | 372 167 | 8 | 366 567 | Król Demonów (75): wygrana, 37 s |
| weapon | 75 | D | Pustynny Zawadiaka (68) | 490 | 7 | 0 | 5 954 480 | 457 698 | 0 | 457 698 | Król Demonów (75): wygrana, 23 s |
| weapon | 90 | A | Podziemny Lod. Człowiek (83) | 14 | 257 | 4 | 128 632 | 15 358 | 0 | 15 358 | Generał Huashin (90): porażka, 263 s |
| weapon | 90 | B | Podziemny Lod. Człowiek (83) | 69 | 52 | 0 | 633 972 | 78 165 | 59 | 36 865 | Generał Huashin (90): wygrana, 304 s |
| weapon | 90 | C | Podziemny Lod. Człowiek (83) | 252 | 14 | 0 | 2 315 376 | 280 081 | 0 | 280 081 | Generał Huashin (90): porażka, 132 s |
| weapon | 90 | D | Podziemny Lod. Człowiek (83) | 341 | 11 | 0 | 3 133 108 | 378 802 | 0 | 378 802 | Generał Huashin (90): wygrana, 161 s |
| weapon | 105 | A | Gnoll Wojownik (95) | 56 | 64 | 1 | 70 392 | 12 976 | 0 | 12 976 | Główny Gnoll Strażnik (105): porażka, 230 s |
| weapon | 105 | B | Czerwona Amazonka (95) | 167 | 22 | 1 | 209 919 | 37 649 | 53 | 549 | Główny Gnoll Strażnik (105): porażka, 72 s |
| weapon | 105 | C | Łowca Setaou (89) | 243 | 15 | 0 | 1 752 516 | 205 916 | 0 | 205 916 | Główny Gnoll Strażnik (105): porażka, 124 s |
| weapon | 105 | D | Łowca Setaou (89) | 324 | 11 | 0 | 2 336 688 | 272 599 | 0 | 272 599 | Główny Gnoll Strażnik (105): wygrana, 238 s |
| weapon | 120 | A | Frost Golem (103) | 14 | 257 | 0 | 44 450 | 6887 | 0 | 6887 | — |
| weapon | 120 | B | Frost Golem (103) | 78 | 46 | 1 | 247 650 | 37 975 | 45 | 6475 | — |
| weapon | 120 | C | Frost Golem (103) | 264 | 14 | 0 | 838 200 | 126 661 | 0 | 126 661 | — |
| weapon | 120 | D | Frost Golem (103) | 344 | 10 | 0 | 1 092 200 | 165 406 | 0 | 165 406 | — |
| black-magic | 30 | A | Bezduszna Eun-Jung (26) | 317 | 11 | 0 | 652 386 | 88 130 | 0 | 88 130 | Skalista Małpa (30): wygrana, 58 s |
| black-magic | 30 | B | Bezduszna Eun-Jung (26) | 961 | 4 | 0 | 1 977 738 | 269 246 | 55 | 230 746 | Skalista Małpa (30): wygrana, 58 s |
| black-magic | 30 | C | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 500 474 | 0 | 500 474 | Skalista Małpa (30): wygrana, 28 s |
| black-magic | 30 | D | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 503 174 | 0 | 503 174 | Skalista Małpa (30): wygrana, 20 s |
| black-magic | 50 | A | Bezduszna Jin-Hee (31) | 261 | 14 | 0 | 639 450 | 86 464 | 0 | 86 464 | Wódz Orków (50): wygrana, 96 s |
| black-magic | 50 | B | Bezduszna Jin-Hee (31) | 939 | 4 | 0 | 1 278 900 | 171 018 | 103 | 98 918 | Wódz Orków (50): wygrana, 96 s |
| black-magic | 50 | C | Bezduszna Jin-Hee (31) | 1296 | 3 | 0 | 1 278 900 | 170 527 | 37 | 144 627 | Wódz Orków (50): wygrana, 52 s |
| black-magic | 50 | D | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 1 278 900 | 171 178 | 0 | 171 178 | Wódz Orków (50): wygrana, 31 s |
| black-magic | 75 | A | Best. Człowiek Skorpion (60) | 38 | 95 | 0 | 188 328 | 26 429 | 0 | 26 429 | Król Demonów (75): wygrana, 112 s |
| black-magic | 75 | B | Best. Człowiek Skorpion (60) | 440 | 8 | 0 | 2 180 640 | 296 523 | 119 | 213 223 | Król Demonów (75): wygrana, 124 s |
| black-magic | 75 | C | Pustynny Zawadiaka (68) | 447 | 8 | 0 | 5 431 944 | 417 047 | 22 | 401 647 | Król Demonów (75): wygrana, 40 s |
| black-magic | 75 | D | Pustynny Zawadiaka (68) | 536 | 7 | 0 | 6 513 472 | 500 980 | 0 | 500 980 | Król Demonów (75): wygrana, 29 s |
| black-magic | 90 | A | Czerwona Driada (77) | 19 | 189 | 0 | 35 226 | 21 414 | 0 | 21 414 | Generał Huashin (90): porażka, 143 s |
| black-magic | 90 | B | Czerw. Duch Drzewa (74) | 288 | 13 | 0 | 307 872 | 222 096 | 111 | 144 396 | Generał Huashin (90): porażka, 152 s |
| black-magic | 90 | C | Podziemny Lod. Człowiek (83) | 327 | 11 | 0 | 3 004 476 | 361 888 | 0 | 361 888 | Generał Huashin (90): wygrana, 152 s |
| black-magic | 90 | D | Podziemny Lod. Człowiek (83) | 424 | 8 | 0 | 3 895 712 | 471 769 | 0 | 471 769 | Generał Huashin (90): wygrana, 161 s |
| black-magic | 105 | A | Gnoll Wojownik (95) | 31 | 116 | 3 | 38 967 | 7182 | 0 | 7182 | Główny Gnoll Strażnik (105): porażka, 223 s |
| black-magic | 105 | B | Czerwona Amazonka (95) | 329 | 11 | 0 | 413 553 | 75 186 | 84 | 16 386 | Główny Gnoll Strażnik (105): wygrana, 292 s |
| black-magic | 105 | C | Łowca Setaou (89) | 325 | 11 | 0 | 2 343 900 | 277 740 | 0 | 277 740 | Główny Gnoll Strażnik (105): wygrana, 228 s |
| black-magic | 105 | D | Łowca Setaou (89) | 431 | 8 | 0 | 3 108 372 | 361 689 | 0 | 361 689 | Główny Gnoll Strażnik (105): porażka, 167 s |
| black-magic | 120 | A | Ember Flame Chieftain (107) | 0 | — | 26 | 0 | 0 | 0 | 0 | — |
| black-magic | 120 | B | Frost Golem (103) | 157 | 23 | 0 | 498 475 | 75 376 | 70 | 26 376 | — |
| black-magic | 120 | C | Frost Golem (103) | 296 | 12 | 0 | 939 800 | 143 180 | 0 | 143 180 | — |
| black-magic | 120 | D | Frost Golem (103) | 377 | 10 | 0 | 1 196 975 | 180 341 | 0 | 180 341 | — |
| dragon | 30 | A | Bezduszna Eun-Jung (26) | 659 | 5 | 0 | 1 356 222 | 183 713 | 0 | 183 713 | Skalista Małpa (30): wygrana, 56 s |
| dragon | 30 | B | Bezduszna Eun-Jung (26) | 1359 | 3 | 0 | 2 796 822 | 378 730 | 82 | 321 330 | Skalista Małpa (30): wygrana, 56 s |
| dragon | 30 | C | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 501 999 | 0 | 501 999 | Skalista Małpa (30): wygrana, 26 s |
| dragon | 30 | D | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 503 174 | 0 | 503 174 | Skalista Małpa (30): wygrana, 18 s |
| dragon | 50 | A | Bezduszna Jin-Hee (31) | 519 | 7 | 0 | 1 271 550 | 171 281 | 0 | 171 281 | Wódz Orków (50): wygrana, 74 s |
| dragon | 50 | B | Bezduszna Jin-Hee (31) | 1111 | 3 | 0 | 1 278 900 | 171 626 | 123 | 85 526 | Wódz Orków (50): wygrana, 74 s |
| dragon | 50 | C | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 1 278 900 | 170 487 | 29 | 150 187 | Wódz Orków (50): wygrana, 39 s |
| dragon | 50 | D | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 1 278 900 | 170 928 | 0 | 170 928 | Wódz Orków (50): wygrana, 27 s |
| dragon | 75 | A | Best. Człowiek Skorpion (60) | 95 | 38 | 0 | 470 820 | 63 487 | 0 | 63 487 | Król Demonów (75): wygrana, 138 s |
| dragon | 75 | B | Best. Człowiek Skorpion (60) | 432 | 8 | 0 | 2 140 992 | 289 636 | 91 | 225 936 | Król Demonów (75): wygrana, 126 s |
| dragon | 75 | C | Pustynny Zawadiaka (68) | 417 | 9 | 0 | 5 067 384 | 390 941 | 16 | 379 741 | Król Demonów (75): wygrana, 42 s |
| dragon | 75 | D | Pustynny Zawadiaka (68) | 527 | 7 | 0 | 6 404 104 | 490 957 | 0 | 490 957 | Król Demonów (75): wygrana, 27 s |
| dragon | 90 | A | Czerwona Driada (77) | 56 | 64 | 0 | 103 824 | 61 842 | 0 | 61 842 | Generał Huashin (90): porażka, 157 s |
| dragon | 90 | B | Czerwona Driada (77) | 242 | 15 | 0 | 448 668 | 268 802 | 98 | 200 202 | Generał Huashin (90): wygrana, 304 s |
| dragon | 90 | C | Podziemny Lod. Człowiek (83) | 303 | 12 | 0 | 2 783 964 | 334 846 | 4 | 332 046 | Generał Huashin (90): wygrana, 161 s |
| dragon | 90 | D | Podziemny Lod. Człowiek (83) | 387 | 9 | 0 | 3 555 756 | 430 243 | 0 | 430 243 | Generał Huashin (90): wygrana, 161 s |
| dragon | 105 | A | Gnoll Wojownik (95) | 62 | 58 | 1 | 77 934 | 14 667 | 0 | 14 667 | Główny Gnoll Strażnik (105): porażka, 111 s |
| dragon | 105 | B | Gnoll Łucznik (96) | 145 | 25 | 0 | 442 105 | 66 662 | 94 | 862 | Główny Gnoll Strażnik (105): porażka, 88 s |
| dragon | 105 | C | Łowca Setaou (89) | 322 | 11 | 0 | 2 322 264 | 268 647 | 3 | 266 547 | Główny Gnoll Strażnik (105): porażka, 140 s |
| dragon | 105 | D | Łowca Setaou (89) | 423 | 9 | 0 | 3 050 676 | 357 130 | 0 | 357 130 | Główny Gnoll Strażnik (105): wygrana, 239 s |
| dragon | 120 | A | Frost Golem (103) | 17 | 212 | 0 | 53 975 | 8271 | 0 | 8271 | — |
| dragon | 120 | B | Frost Golem (103) | 148 | 24 | 0 | 469 900 | 71 619 | 82 | 14 219 | — |
| dragon | 120 | C | Frost Golem (103) | 289 | 12 | 0 | 917 575 | 137 623 | 0 | 137 623 | — |
| dragon | 120 | D | Frost Golem (103) | 366 | 10 | 0 | 1 162 050 | 173 843 | 0 | 173 843 | — |
| healer | 30 | A | Bezduszna Eun-Jung (26) | 661 | 5 | 0 | 1 360 338 | 184 615 | 0 | 184 615 | Skalista Małpa (30): wygrana, 60 s |
| healer | 30 | B | Bezduszna Eun-Jung (26) | 1169 | 3 | 0 | 2 405 802 | 325 301 | 59 | 284 001 | Skalista Małpa (30): wygrana, 58 s |
| healer | 30 | C | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 502 935 | 0 | 502 935 | Skalista Małpa (30): wygrana, 24 s |
| healer | 30 | D | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 500 480 | 0 | 500 480 | Skalista Małpa (30): wygrana, 20 s |
| healer | 50 | A | Bezduszna Jin-Hee (31) | 514 | 7 | 0 | 1 259 300 | 168 366 | 0 | 168 366 | Wódz Orków (50): wygrana, 76 s |
| healer | 50 | B | Bezduszna Jin-Hee (31) | 1075 | 3 | 0 | 1 278 900 | 171 738 | 108 | 96 138 | Wódz Orków (50): wygrana, 76 s |
| healer | 50 | C | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 1 278 900 | 169 893 | 18 | 157 293 | Wódz Orków (50): wygrana, 50 s |
| healer | 50 | D | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 1 278 900 | 170 802 | 0 | 170 802 | Wódz Orków (50): wygrana, 20 s |
| healer | 75 | A | Best. Człowiek Skorpion (60) | 93 | 39 | 0 | 460 908 | 61 590 | 0 | 61 590 | Król Demonów (75): wygrana, 124 s |
| healer | 75 | B | Best. Człowiek Skorpion (60) | 424 | 8 | 0 | 2 101 344 | 281 637 | 77 | 227 737 | Król Demonów (75): wygrana, 122 s |
| healer | 75 | C | Pustynny Zawadiaka (68) | 412 | 9 | 0 | 5 006 624 | 384 628 | 4 | 381 828 | Król Demonów (75): wygrana, 42 s |
| healer | 75 | D | Pustynny Zawadiaka (68) | 525 | 7 | 0 | 6 379 800 | 492 604 | 0 | 492 604 | Król Demonów (75): wygrana, 29 s |
| healer | 90 | A | Podziemny Lod. Człowiek (83) | 17 | 212 | 2 | 156 196 | 19 745 | 0 | 19 745 | Generał Huashin (90): wygrana, 304 s |
| healer | 90 | B | Podziemny Lod. Człowiek (83) | 157 | 23 | 0 | 1 442 516 | 175 871 | 79 | 120 571 | Generał Huashin (90): wygrana, 304 s |
| healer | 90 | C | Podziemny Lod. Człowiek (83) | 321 | 11 | 0 | 2 949 348 | 354 740 | 0 | 354 740 | Generał Huashin (90): wygrana, 161 s |
| healer | 90 | D | Podziemny Lod. Człowiek (83) | 406 | 9 | 0 | 3 730 328 | 451 948 | 0 | 451 948 | Generał Huashin (90): wygrana, 161 s |
| healer | 105 | A | Gnoll Wojownik (95) | 60 | 60 | 0 | 75 420 | 13 691 | 0 | 13 691 | Główny Gnoll Strażnik (105): wygrana, 322 s |
| healer | 105 | B | Gnoll Łucznik (96) | 143 | 25 | 0 | 436 007 | 64 978 | 75 | 12 478 | Główny Gnoll Strażnik (105): wygrana, 322 s |
| healer | 105 | C | Łowca Setaou (89) | 327 | 11 | 0 | 2 358 324 | 273 917 | 2 | 272 517 | Główny Gnoll Strażnik (105): wygrana, 238 s |
| healer | 105 | D | Łowca Setaou (89) | 431 | 8 | 0 | 3 108 372 | 365 503 | 0 | 365 503 | Główny Gnoll Strażnik (105): wygrana, 238 s |
| healer | 120 | A | Frost Golem (103) | 17 | 212 | 0 | 53 975 | 8122 | 0 | 8122 | — |
| healer | 120 | B | Frost Golem (103) | 141 | 26 | 0 | 447 675 | 67 097 | 69 | 18 797 | — |
| healer | 120 | C | Frost Golem (103) | 302 | 12 | 0 | 958 850 | 144 267 | 0 | 144 267 | — |
| healer | 120 | D | Frost Golem (103) | 379 | 9 | 0 | 1 203 325 | 183 226 | 0 | 183 226 | — |
| blade | 30 | A | Bezduszna Eun-Jung (26) | 862 | 4 | 48 | 1 773 996 | 241 442 | 0 | 241 442 | Skalista Małpa (30): wygrana, 180 s |
| blade | 30 | B | Bezduszna Eun-Jung (26) | 1018 | 4 | 40 | 2 095 044 | 285 502 | 48 | 251 902 | Skalista Małpa (30): wygrana, 60 s |
| blade | 30 | C | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 502 935 | 0 | 502 935 | Skalista Małpa (30): wygrana, 20 s |
| blade | 30 | D | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 503 588 | 0 | 503 588 | Skalista Małpa (30): wygrana, 16 s |
| blade | 50 | A | Bezduszna Jin-Hee (31) | 494 | 7 | 1 | 1 210 300 | 162 239 | 0 | 162 239 | Wódz Orków (50): wygrana, 120 s |
| blade | 50 | B | Bezduszna Jin-Hee (31) | 862 | 4 | 0 | 1 278 900 | 172 588 | 65 | 127 088 | Wódz Orków (50): wygrana, 78 s |
| blade | 50 | C | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 1 278 900 | 171 779 | 23 | 155 679 | Wódz Orków (50): wygrana, 29 s |
| blade | 50 | D | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 1 278 900 | 172 566 | 0 | 172 566 | Wódz Orków (50): wygrana, 29 s |
| blade | 75 | A | Best. Człowiek Skorpion (60) | 96 | 38 | 0 | 475 776 | 64 010 | 0 | 64 010 | Król Demonów (75): wygrana, 64 s |
| blade | 75 | B | Best. Człowiek Skorpion (60) | 439 | 8 | 0 | 2 175 684 | 291 388 | 114 | 211 588 | Król Demonów (75): wygrana, 64 s |
| blade | 75 | C | Pustynny Zawadiaka (68) | 564 | 6 | 0 | 6 853 728 | 530 967 | 17 | 519 067 | Król Demonów (75): wygrana, 27 s |
| blade | 75 | D | Pustynny Zawadiaka (68) | 688 | 5 | 0 | 8 360 576 | 639 381 | 0 | 639 381 | Król Demonów (75): wygrana, 21 s |
| blade | 90 | A | Podziemny Lod. Człowiek (83) | 14 | 257 | 6 | 128 632 | 14 763 | 0 | 14 763 | Generał Huashin (90): wygrana, 198 s |
| blade | 90 | B | Podziemny Lod. Człowiek (83) | 139 | 26 | 0 | 1 277 132 | 152 593 | 102 | 81 193 | Generał Huashin (90): wygrana, 90 s |
| blade | 90 | C | Podziemny Lod. Człowiek (83) | 420 | 9 | 0 | 3 858 960 | 464 625 | 12 | 456 225 | Generał Huashin (90): wygrana, 83 s |
| blade | 90 | D | Podziemny Lod. Człowiek (83) | 528 | 7 | 0 | 4 851 264 | 584 627 | 0 | 584 627 | Generał Huashin (90): wygrana, 136 s |
| blade | 105 | A | Gnoll Wojownik (95) | 59 | 61 | 4 | 74 163 | 13 493 | 0 | 13 493 | Główny Gnoll Strażnik (105): porażka, 154 s |
| blade | 105 | B | Czerwona Amazonka (95) | 289 | 12 | 0 | 363 273 | 66 444 | 93 | 1344 | Główny Gnoll Strażnik (105): porażka, 85 s |
| blade | 105 | C | Łowca Setaou (89) | 437 | 8 | 0 | 3 151 644 | 367 005 | 16 | 355 805 | Główny Gnoll Strażnik (105): wygrana, 163 s |
| blade | 105 | D | Łowca Setaou (89) | 541 | 7 | 0 | 3 901 692 | 456 189 | 0 | 456 189 | Główny Gnoll Strażnik (105): wygrana, 121 s |
| blade | 120 | A | Frost Golem (103) | 16 | 225 | 3 | 50 800 | 7880 | 0 | 7880 | — |
| blade | 120 | B | Frost Golem (103) | 159 | 23 | 0 | 504 825 | 76 524 | 88 | 14 924 | — |
| blade | 120 | C | Frost Golem (103) | 424 | 8 | 0 | 1 346 200 | 200 481 | 2 | 199 081 | — |
| blade | 120 | D | Frost Golem (103) | 529 | 7 | 0 | 1 679 575 | 252 991 | 0 | 252 991 | — |
| archer | 30 | A | Bezduszna Eun-Jung (26) | 869 | 4 | 47 | 1 788 402 | 243 498 | 0 | 243 498 | Skalista Małpa (30): wygrana, 160 s |
| archer | 30 | B | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 502 935 | 43 | 472 835 | Skalista Małpa (30): wygrana, 64 s |
| archer | 30 | C | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 502 935 | 0 | 502 935 | Skalista Małpa (30): wygrana, 26 s |
| archer | 30 | D | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 3 704 400 | 503 588 | 0 | 503 588 | Skalista Małpa (30): wygrana, 16 s |
| archer | 50 | A | Bezduszna Jin-Hee (31) | 493 | 7 | 1 | 1 207 850 | 160 895 | 0 | 160 895 | Wódz Orków (50): wygrana, 190 s |
| archer | 50 | B | Bezduszna Jin-Hee (31) | 1125 | 3 | 0 | 1 278 900 | 171 156 | 61 | 128 456 | Wódz Orków (50): wygrana, 72 s |
| archer | 50 | C | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 1 278 900 | 171 639 | 18 | 159 039 | Wódz Orków (50): wygrana, 25 s |
| archer | 50 | D | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 1 278 900 | 172 550 | 0 | 172 550 | Wódz Orków (50): wygrana, 18 s |
| archer | 75 | A | Best. Człowiek Skorpion (60) | 97 | 37 | 0 | 480 732 | 64 450 | 0 | 64 450 | Król Demonów (75): wygrana, 182 s |
| archer | 75 | B | Best. Człowiek Skorpion (60) | 529 | 7 | 0 | 2 621 724 | 353 111 | 78 | 298 511 | Król Demonów (75): wygrana, 70 s |
| archer | 75 | C | Pustynny Zawadiaka (68) | 613 | 6 | 0 | 7 449 176 | 580 873 | 0 | 580 873 | Król Demonów (75): wygrana, 37 s |
| archer | 75 | D | Pustynny Zawadiaka (68) | 803 | 4 | 0 | 9 758 056 | 746 101 | 0 | 746 101 | Król Demonów (75): wygrana, 27 s |
| archer | 90 | A | Podziemny Lod. Człowiek (83) | 13 | 277 | 6 | 119 444 | 14 918 | 0 | 14 918 | Generał Huashin (90): wygrana, 304 s |
| archer | 90 | B | Podziemny Lod. Człowiek (83) | 205 | 18 | 0 | 1 883 540 | 226 687 | 69 | 178 387 | Generał Huashin (90): porażka, 172 s |
| archer | 90 | C | Podziemny Lod. Człowiek (83) | 529 | 7 | 0 | 4 860 452 | 586 278 | 0 | 586 278 | Generał Huashin (90): wygrana, 121 s |
| archer | 90 | D | Łowca Setaou (89) | 845 | 4 | 0 | 6 094 140 | 710 704 | 0 | 710 704 | Generał Huashin (90): wygrana, 159 s |
| archer | 105 | A | Gnoll Wojownik (95) | 54 | 67 | 4 | 67 878 | 12 136 | 0 | 12 136 | Główny Gnoll Strażnik (105): porażka, 162 s |
| archer | 105 | B | Łowca Setaou (89) | 276 | 13 | 0 | 1 990 512 | 232 158 | 67 | 185 258 | Główny Gnoll Strażnik (105): wygrana, 176 s |
| archer | 105 | C | Łowca Setaou (89) | 697 | 5 | 0 | 5 026 764 | 589 265 | 0 | 589 265 | Główny Gnoll Strażnik (105): porażka, 164 s |
| archer | 105 | D | Łowca Setaou (89) | 850 | 4 | 0 | 6 130 200 | 709 789 | 0 | 709 789 | Główny Gnoll Strażnik (105): wygrana, 193 s |
| archer | 120 | A | Frost Golem (103) | 12 | 300 | 2 | 38 100 | 5690 | 0 | 5690 | — |
| archer | 120 | B | Frost Golem (103) | 135 | 27 | 0 | 428 625 | 65 647 | 75 | 13 147 | — |
| archer | 120 | C | Frost Golem (103) | 360 | 10 | 0 | 1 143 000 | 173 171 | 1 | 172 471 | — |
| archer | 120 | D | Frost Golem (103) | 439 | 8 | 0 | 1 393 825 | 210 204 | 0 | 210 204 | — |

## Załącznik B — dostępność wyposażenia i diagnoza 90+

### Dostępność wyposażenia: najwyższy wymagany poziom przedmiotu ze źródłem w grze vs w item_proto

| Spec | weapon | body | head | shield | bracelet | boots | necklace | earrings |
|---|---|---|---|---|---|---|---|---|
| body | 75 / 87 | 66 / 90 | 80 / 80 | 81 / 81 | 58 / 100 | 65 / 65 | 60 / 100 | 62 / 100 |
| mental | 75 / 87 | 66 / 90 | 80 / 80 | 81 / 81 | 58 / 100 | 65 / 65 | 60 / 100 | 62 / 100 |
| weapon | 75 / 87 | 66 / 90 | 80 / 80 | 81 / 81 | 58 / 100 | 65 / 65 | 60 / 100 | 62 / 100 |
| black-magic | 75 / 87 | 66 / 90 | 80 / 80 | 81 / 81 | 58 / 100 | 65 / 65 | 60 / 100 | 62 / 100 |
| dragon | 75 / 87 | 66 / 90 | 80 / 80 | 81 / 81 | 58 / 100 | 65 / 65 | 60 / 100 | 62 / 100 |
| healer | 75 / 87 | 66 / 90 | 80 / 80 | 81 / 81 | 58 / 100 | 65 / 65 | 60 / 100 | 62 / 100 |
| blade | 75 / 87 | 66 / 90 | 80 / 80 | 81 / 81 | 58 / 100 | 65 / 65 | 60 / 100 | 62 / 100 |
| archer | 75 / 87 | 66 / 90 | 80 / 80 | 81 / 81 | 58 / 100 | 65 / 65 | 60 / 100 | 62 / 100 |

Źródła najwyższych przedmiotów (wojownik body):
- weapon: Miecz Żalu+0 (wym. poz. 75) ← Szkatułka Wieży Demonów; Legenda pola bitwy (poz. 75) 100.000%
- body: Zbroja Z Czarnej Stali+0 (wym. poz. 66) ← Silna Lodowa Wiedźma (poz. 89) 12.500%; Tysięczny Wojownik (poz. 77) 0.038%; Tysięczny Wojownik (poz. 77) 0.100%; Ogr Szaleniec (poz. 75) 0.030%
- head: Hełm Mistrza Wojny+0 (wym. poz. 80) ← Płomień (poz. 71) 0.010%; Ognisty Wojownik (poz. 72) 0.010%; Beran-Setaou (poz. 97) 5.000%; Metin Pung-Ma (poz. 75) 0.013%
- shield: Tarcza Tytanów+0 (wym. poz. 81) ← Zły Piekielny Major (poz. 83) 0.015%; Zły Piekielny Rzeźnik (poz. 84) 0.020%; Zły Piekielny Generał (poz. 86) 0.025%; Tartar (poz. 89) 0.080%
- bracelet: Opaska Kryształu Duszy+0 (wym. poz. 58) ← Zły Piekielny Strzelec (poz. 80) 0.010%; Zły Piekielny Rzeźnik (poz. 84) 0.020%; Tartar (poz. 89) 0.080%; Charon (poz. 91) 0.100%
- boots: Buty Euforii+0 (wym. poz. 65) ← Beran-Setaou (poz. 97) 5.000%
- necklace: Naszyjnik Krysz. Duszy+0 (wym. poz. 60) ← Zły Piekielny Strzelec (poz. 80) 0.010%; Zły Piekielny Rzeźnik (poz. 84) 0.020%; Tartar (poz. 89) 0.080%; Charon (poz. 91) 0.100%
- earrings: Kolczyki Krysz. Duszy+0 (wym. poz. 62) ← Zły Piekielny Strzelec (poz. 80) 0.010%; Zły Piekielny Rzeźnik (poz. 84) 0.020%; Tartar (poz. 89) 0.080%; Charon (poz. 91) 0.100%

### Diagnoza 90+: cele, statystyki potworów i wpływ wyposażenia (wojownik body)

| Poz. | Potwory dające nagrody (różnica < 20, poz. ≤ postać+10) | w tym „bezpieczne” dla A / D | Najlepszy cel A | Zab./h A | Najlepszy cel D | Zab./h D | D z przedmiotami 90–105 z item_proto (bez źródła) | Zab./h |
|---|---|---|---|---|---|---|---|---|
| 70 | 212 | 90 / 173 | Best. Człowiek Skorpion (60) | 89 | Pustynny Zawadiaka (68) | 741 | Pustynny Zawadiaka (68) | 741 |
| 75 | 192 | 61 / 146 | Best. Człowiek Skorpion (60) | 93 | Pustynny Zawadiaka (68) | 860 | Pustynny Zawadiaka (68) | 860 |
| 80 | 163 | 47 / 116 | Juk-gui (64) | 204 | Pustynny Zawadiaka (68) | 871 | Pustynny Zawadiaka (68) | 875 |
| 85 | 147 | 37 / 97 | Juk-Mok (67) | 106 | Pustynny Zawadiaka (68) | 873 | Pustynny Zawadiaka (68) | 873 |
| 90 | 159 | 29 / 108 | Podziemny Lod. Człowiek (83) | 15 | Podziemny Lod. Człowiek (83) | 629 | Podziemny Lod. Człowiek (83) | 620 |
| 95 | 157 | 21 / 96 | Podziemny Lod. Człowiek (83) | 20 | Podziemny Lod. Człowiek (83) | 621 | Podziemny Lod. Człowiek (83) | 696 |
| 100 | 147 | 20 / 85 | Podziemny Lod. Człowiek (83) | 23 | Podziemny Lod. Człowiek (83) | 617 | Podziemny Lod. Człowiek (83) | 690 |
| 105 | 100 | 20 / 64 | Gnoll Wojownik (95) | 59 | Łowca Setaou (89) | 594 | Łowca Setaou (89) | 788 |
| 110 | 84 | 24 / 58 | Gnoll Wojownik (95) | 63 | Gnoll Łucznik (96) | 688 | Żołnierz Setaou (91) | 470 |
| 120 | 27 | 2 / 13 | Frost Golem (103) | 17 | Frost Golem (103) | 687 | Frost Golem (103) | 687 |

Statystyki potworów (mediana zwykłych potworów w paśmie ±5 poziomów) i postaci:

| Poz. | Liczba | PŻ | Obrona | Obrażenia | EXP | EXP/PŻ | Atak A / D | Obrona A / D | PŻ A / D |
|---|---|---|---|---|---|---|---|---|---|
| 50 | 101 | 3429 | 62 | 125 | 2000 | 0.50 | 248 / 732 | 102 / 593 | 3368 / 13 017 |
| 60 | 78 | 5382 | 67 | 137 | 2000 | 0.42 | 268 / 802 | 129 / 634 | 4408 / 13 593 |
| 70 | 68 | 7592 | 80 | 160 | 2312 | 0.32 | 288 / 898 | 139 / 686 | 4528 / 15 537 |
| 80 | 63 | 8207 | 75 | 253 | 4626 | 0.48 | 316 / 983 | 149 / 701 | 4648 / 13 881 |
| 90 | 27 | 20 000 | 88 | 231 | 8658 | 0.39 | 344 / 1013 | 159 / 717 | 4768 / 14 025 |
| 100 | 78 | 21 724 | 121 | 208 | 3207 | 0.21 | 370 / 1041 | 169 / 727 | 4888 / 14 169 |
| 105 | 43 | 40 348 | 141 | 212 | 9717 | 0.21 | 383 / 1055 | 174 / 732 | 4948 / 14 241 |

## Załącznik C — poziom przedmiotów a tempo

| Spec | Przedmioty dla poz. | +0: atak · zab./h · EXP/h | +9: atak · zab./h · EXP/h |
|---|---|---|---|
| body | 35 | 351 · 393 · 2 661 988 | 439 · 477 · 3 078 292 |
| body | 45 | 379 · 432 · 2 855 272 | 449 · 482 · 3 103 072 |
| body | 55 | 389 · 439 · 2 889 964 | 454 · 514 · 3 261 664 |
| body | 65 | 429 · 478 · 3 083 248 | 580 · 642 · 3 896 032 |
| body | 75 | 469 · 504 · 3 212 104 | 573 · 637 · 3 871 252 |
| healer | 35 | 313 · 384 · 2 617 384 | 387 · 418 · 2 785 888 |
| healer | 45 | 335 · 420 · 2 795 800 | 411 · 533 · 3 355 828 |
| healer | 55 | 345 · 425 · 2 820 580 | 421 · 548 · 3 430 168 |
| healer | 65 | 355 · 426 · 2 825 536 | 445 · 487 · 3 127 852 |
| healer | 75 | 365 · 421 · 2 800 756 | 502 · 482 · 3 103 072 |
| archer | 35 | 394 · 381 · 2 602 516 | 480 · 446 · 2 924 656 |
| archer | 45 | 455 · 441 · 2 899 876 | 530 · 476 · 3 073 336 |
| archer | 55 | 475 · 448 · 2 934 568 | 549 · 543 · 3 405 388 |
| archer | 65 | 540 · 517 · 3 276 532 | 632 · 585 · 3 613 540 |
| archer | 75 | 540 · 519 · 3 286 444 | 632 · 581 · 3 593 716 |

## Załącznik D — wkład systemów długoterminowych

| body | poz. 75: zab./h · EXP/h | poz. 90: zab./h · EXP/h | poz. 105: zab./h · EXP/h |
|---|---|---|---|
| D (pełny) | 855 · 12 064 570 | 624 · 6 447 592 | 582 · 4 911 664 |
| bez Kamieni Duszy | 854 · 12 052 418 | 569 · 5 942 252 | 577 · 4 875 604 |
| bez Smoczej Alchemii | 861 · 5 941 726 | 339 · 3 281 282 | 410 · 1 964 370 |
| bez Biologa | 884 · 12 416 978 | 527 · 5 556 356 | 516 · 4 435 672 |
| bez chowańca | 731 · 10 557 722 | 532 · 5 602 296 | 530 · 4 536 640 |
| bez mikstur PE | 855 · 12 064 570 | 624 · 6 447 592 | 582 · 4 911 664 |
| bez tarczy | 855 · 12 064 570 | 624 · 6 447 592 | 582 · 4 911 664 |

| healer | poz. 75: zab./h · EXP/h | poz. 90: zab./h · EXP/h | poz. 105: zab./h · EXP/h |
|---|---|---|---|
| D (pełny) | 519 · 7 021 168 | 403 · 4 417 044 | 433 · 3 837 076 |
| bez Kamieni Duszy | 506 · 6 863 192 | 377 · 4 178 156 | 427 · 3 793 804 |
| bez Smoczej Alchemii | 590 · 3 638 320 | 254 · 2 500 302 | 249 · 1 962 338 |
| bez Biologa | 513 · 6 948 256 | 347 · 3 354 786 | 386 · 3 498 112 |
| bez chowańca | 460 · 6 304 200 | 350 · 3 930 080 | 383 · 3 476 476 |
| bez mikstur PE | 519 · 7 021 168 | 403 · 4 417 044 | 433 · 3 837 076 |
| bez tarczy | 519 · 7 021 168 | 403 · 4 417 044 | 433 · 3 837 076 |

| archer | poz. 75: zab./h · EXP/h | poz. 90: zab./h · EXP/h | poz. 105: zab./h · EXP/h |
|---|---|---|---|
| D (pełny) | 802 · 11 420 514 | 846 · 7 775 962 | 843 · 7 754 326 |
| bez Kamieni Duszy | 696 · 9 172 072 | 837 · 7 711 054 | 840 · 7 732 690 |
| bez Smoczej Alchemii | 833 · 5 802 958 | 375 · 4 159 780 | 497 · 4 298 644 |
| bez Biologa | 681 · 8 989 792 | 554 · 5 804 432 | 701 · 6 730 222 |
| bez chowańca | 687 · 9 062 704 | 546 · 5 730 928 | 700 · 6 723 010 |
| bez mikstur PE | 802 · 11 420 514 | 846 · 7 775 962 | 843 · 7 754 326 |
| bez tarczy | 802 · 11 420 514 | 846 · 7 775 962 | 843 · 7 754 326 |

| black-magic | poz. 75: zab./h · EXP/h | poz. 90: zab./h · EXP/h | poz. 105: zab./h · EXP/h |
|---|---|---|---|
| D (pełny) | 541 · 7 288 512 | 430 · 4 665 120 | 431 · 3 822 652 |
| bez Kamieni Duszy | 531 · 7 166 992 | 381 · 4 214 908 | 396 · 3 570 232 |
| bez Smoczej Alchemii | 635 · 3 861 340 | 259 · 2 546 242 | 227 · 858 673 |
| bez Biologa | 554 · 7 446 488 | 375 · 4 159 780 | 371 · 3 389 932 |
| bez chowańca | 492 · 6 693 064 | 362 · 4 040 336 | 352 · 3 252 904 |
| bez mikstur PE | 541 · 7 288 512 | 430 · 4 665 120 | 431 · 3 822 652 |
| bez tarczy | 541 · 7 288 512 | 430 · 4 665 120 | 431 · 3 822 652 |

## Załącznik E — bossowie

| Spec | Profil | Wygrane | Porażki | Brak rozstrzygnięcia w 1 h | Bossów |
|---|---|---|---|---|---|
| body | A | 130 | 22 | 0 | 152 |
| body | B | 133 | 19 | 0 | 152 |
| body | C | 134 | 18 | 0 | 152 |
| body | D | 148 | 4 | 0 | 152 |
| healer | A | 146 | 6 | 0 | 152 |
| healer | B | 152 | 0 | 0 | 152 |
| healer | C | 151 | 1 | 0 | 152 |
| healer | D | 151 | 1 | 0 | 152 |

Bossowie poziomu 75+ (wojownik body, profil D, poziom postaci = poziom bossa):

| Boss | Poz. | PŻ | Wynik | Czas (s) | Nagroda EXP | Yang |
|---|---|---|---|---|---|---|
| Baronówna Pająków | 75 | 2 568 600 | wygrana | 263 | 356 400 | 29 250 |
| Czerwony Smok | 75 | 489 610 | wygrana | 239 | 135 450 | 1145 |
| Duża Zjawa Żółt. Tygr. | 75 | 142 432 | wygrana | 120 | 16 856 | 1258 |
| Elit. Król Demonów | 75 | 48 961 | wygrana | 27 | 24 080 | 1145 |
| Elit. Zjawa Żółt. Tygr. | 75 | 178 040 | wygrana | 136 | 24 080 | 45 800 |
| Król Demonów | 75 | 24 481 | wygrana | 16 | 12 040 | 1145 |
| Metin Pung-Ma | 75 | 469 000 | wygrana | 183 | 42 | 1220 |
| Zjawa Żółt. Tygrysa | 75 | 178 040 | wygrana | 140 | 24 080 | 1258 |
| Umarły Rozpruwacz | 78 | 522 500 | wygrana | 244 | 187 800 | 1190 |
| Metin Ma-An | 80 | 584 000 | wygrana | 184 | 45 | 1295 |
| Metin Zdrady | 80 | 250 000 | wygrana | 101 | 50 | 1500 |
| Wielkanocny Metin | 80 | 584 000 | wygrana | 249 | 450 | 3367 |
| Olbrzymi Duch Drzewa | 84 | 353 840 | wygrana | 202 | 27 236 | 48 200 |
| Metin Odwetu | 85 | 250 000 | wygrana | 118 | 50 | 1500 |
| Metin Tu-Young | 85 | 727 000 | wygrana | 211 | 48 | 1370 |
| Władca Duchów Drzew | 86 | 452 900 | wygrana | 179 | 250 800 | 91 500 |
| Ereb | 89 | 43 770 | wygrana | 44 | 32 720 | 0 |
| Motłoch Azraela | 89 | 43 770 | wygrana | 31 | 32 720 | 0 |
| Piekielny Bastard | 89 | 73 770 | wygrana | 51 | 32 720 | 21 400 |
| Piekielny Bastard | 89 | 73 770 | wygrana | 64 | 32 720 | 21 400 |
| Piekielny Bastard | 89 | 73 770 | wygrana | 60 | 32 720 | 21 400 |
| Silna Lodowa Wiedźma | 89 | 352 410 | wygrana | 139 | 324 800 | 1 070 000 |
| Tartar | 89 | 73 770 | wygrana | 62 | 32 720 | 21 400 |
| Generał Huashin | 90 | 600 000 | wygrana | 161 | 456 600 | 148 500 |
| Metin Jeon-Un | 90 | 905 000 | wygrana | 235 | 51 | 1470 |
| Wielkanocny Metin | 90 | 905 000 | wygrana | 251 | 510 | 3887 |
| Azrael | 91 | 924 600 | wygrana | 256 | 333 600 | 38 150 |
| Charon | 91 | 114 345 | wygrana | 80 | 333 600 | 38 150 |
| Generał Yonghan | 95 | 900 000 | wygrana | 137 | 456 600 | 185 625 |
| Metin Mroku | 95 | 905 000 | wygrana | 219 | 51 | 3367 |
| Metin Żaru | 95 | 905 000 | wygrana | 226 | 51 | 3367 |
| Wielkanocny Metin | 95 | 145 000 | wygrana | 76 | 690 | 4589 |
| Beran-Setaou | 97 | 5 000 000 | wygrana | 1249 | 3 564 000 | 29 250 000 |
| Elit. Dziewięć Ogonów | 97 | 2 568 600 | wygrana | 211 | 356 400 | 29 250 |
| Elit. Ezot. Wojownik | 97 | 2 568 600 | wygrana | 211 | 356 400 | 29 250 |
| Elit. Królowa Pająków | 97 | 2 568 600 | wygrana | 211 | 356 400 | 29 250 |
| Elit. Olbrzymi Żółw | 97 | 2 568 600 | wygrana | 211 | 356 400 | 29 250 |
| Elit. Podły Król Demonów | 97 | 2 568 600 | wygrana | 211 | 356 400 | 29 250 |
| Elit. Wojownik | 97 | 2 568 600 | wygrana | 211 | 356 400 | 29 250 |
| Elit. Zjawa Żółt. Tygr. | 97 | 2 568 600 | wygrana | 211 | 356 400 | 29 250 |
| Niebieska Śmierć | 97 | 2 568 600 | wygrana | 211 | 356 400 | 29 250 |
| Odrodzony Wódz Orków | 97 | 2 568 600 | wygrana | 211 | 356 400 | 29 250 |
| Metin Gniewu | 100 | 1 200 000 | wygrana | 244 | 51 | 3887 |
| Metin Próżności | 100 | 1 200 000 | wygrana | 255 | 51 | 3887 |
| Purgatory Fire Metin | 100 | 1 200 000 | wygrana | 238 | 51 | 3887 |
| Generał Kappa | 103 | 318 384 | wygrana | 208 | 112 984 | 1230 |
| Generał Lobster | 103 | 318 384 | wygrana | 190 | 112 984 | 1230 |
| Gnoll Lord | 103 | 318 384 | wygrana | 190 | 112 984 | 1230 |
| Lemur Hrabia | 103 | 318 384 | wygrana | 190 | 112 984 | 1230 |
| Rakszas | 103 | 318 384 | wygrana | 200 | 112 984 | 1230 |
| Trupia Twarz | 103 | 318 384 | wygrana | 199 | 112 984 | 1230 |
| Trupia Twarz | 103 | 318 384 | wygrana | 210 | 102 713 | 1230 |
| Arges | 104 | 322 784 | wygrana | 200 | 114 077 | 1240 |
| Aku-Boku | 105 | 327 140 | wygrana | 191 | 104 702 | 1250 |
| Arboretum | 105 | 327 140 | wygrana | 191 | 104 702 | 1250 |
| Brutalna Trupia Twarz | 105 | 327 140 | wygrana | 200 | 115 172 | 1250 |
| Czerwony Wódz | 105 | 981 420 | wygrana | 239 | 414 705 | 2250 |
| Główny Gnoll Strażnik | 105 | 981 420 | wygrana | 238 | 414 705 | 2250 |
| Kapitan Shrack | 105 | 327 140 | wygrana | 210 | 115 172 | 1250 |
| Król Krabbs | 105 | 981 420 | wygrana | 238 | 414 705 | 2250 |
| Martyaxwar | 105 | 981 420 | wygrana | 238 | 414 705 | 2250 |
| Metin Nieszczęścia | 105 | 1 500 000 | wygrana | 247 | 51 | 4589 |
| Metin Podłości | 105 | 1 500 000 | wygrana | 244 | 51 | 4589 |
| Straż Przyboczna Lemur | 105 | 981 420 | wygrana | 238 | 414 705 | 2250 |
| Sycomor | 105 | 327 140 | wygrana | 191 | 104 702 | 1250 |
| Tryton | 105 | 981 420 | wygrana | 238 | 414 705 | 2250 |
| Polifem | 106 | 994 620 | wygrana | 238 | 418 645 | 2267 |
| Rzygacz | 106 | 331 540 | wygrana | 210 | 116 266 | 1260 |
| Brutalny Czerwony Wódz | 107 | 1 007 688 | wygrana | 238 | 422 585 | 2285 |
| Król Wobba | 107 | 1 007 688 | wygrana | 238 | 422 585 | 2285 |
| Ogr Maximus | 107 | 1 007 688 | wygrana | 238 | 422 585 | 2285 |
| Szel | 107 | 327 140 | wygrana | 190 | 115 172 | 1250 |
| Nemere | 108 | 1 007 688 | wygrana | 238 | 422 585 | 2285 |
| Razador | 108 | 1 511 532 | porażka | 175 | 422 585 | 2285 |
| Eoten | 110 | 1 047 156 | wygrana | 238 | 394 915 | 2340 |
| Jin-Hee | 110 | 1 047 156 | wygrana | 238 | 394 915 | 2340 |
| Se-Rang | 110 | 1 047 156 | wygrana | 238 | 394 915 | 2340 |
| Skouman | 110 | 1 047 156 | wygrana | 238 | 394 915 | 2340 |
| Wierzbolud | 110 | 1 047 156 | wygrana | 238 | 394 915 | 2340 |

## Załącznik F — pełna progresja 1–120 (po korekcie pomiaru, silnik `340f59e`)

- **S1** — Automatyczne polowanie (drop zakładany z opóźnieniem 10 poz., bez ulepszeń i systemów)
- **S2** — Misje i systemy poboczne (misje, Biolog +10 poz., Boczuś od 40, alchemia Szlifowana od 50 / Rzadka od 80, ulepszenia do +3)
- **S3** — Farmienie i wyposażenie (opóźnienie 5 poz., +7 od 40 / +9 od 75, kamienie +3 od 50 / +4 od 90, alchemia Rzadka od 60 / Antyczna od 90)
- **S4** — Wszystkie systemy (S3 + misje, Biolog +5 poz., alchemia od 30 do Legendarnej od 100, Boczuś od 30, Mini Azrael od 90)
- **R** — Referencja kalibracji: dobry ekwipunek na swój poziom (+4, +7 od 40, +9 od 75), Kamienie Duszy +3 od 50 / +4 od 90, umiejętności, mikstury PE, misje; bez alchemii, Biologa i chowańca

| Scen. | Spec | → 30 | → 50 | → 75 | → 90 | → 105 | → 120 | Wydane Yang (ulepszanie) | Saldo Yang na końcu | Poziomy z ulepszeniem poniżej celu (brak Yang) |
|---|---|---|---|---|---|---|---|---|---|---|
| S1 | body | 11 | 22 | 41 | 86 | 180 | 401 | 0 | 20 891 550 | 0 |
| S1 | mental | 12 | 24 | 46 | 95 | 201 | 448 | 0 | 20 020 387 | 0 |
| S1 | weapon | 12 | 24 | 55 | 154 | 424 | 1128 | 0 | 17 419 656 | 0 |
| S1 | black-magic | 16 | 29 | 52 | 151 | 436 | 778 | 0 | 54 358 291 | 0 |
| S1 | dragon | 11 | 20 | 39 | 115 | 326 | 715 | 0 | 55 382 083 | 0 |
| S1 | healer | 11 | 21 | 40 | 118 | 335 | 734 | 0 | 57 459 207 | 0 |
| S1 | blade | 11 | 23 | 46 | 102 | 245 | 664 | 0 | 21 550 268 | 0 |
| S1 | archer | 11 | 23 | 41 | 83 | 153 | 482 | 0 | 31 271 981 | 0 |
| S2 | body | 7.6 | 15 | 23 | 41 | 72 | 149 | 879 747 | 44 793 019 | 16 (1–16) |
| S2 | mental | 8.0 | 16 | 24 | 43 | 75 | 156 | 867 247 | 43 900 702 | 17 (1–17) |
| S2 | weapon | 8.1 | 16 | 27 | 59 | 122 | 283 | 879 747 | 48 744 617 | 16 (1–16) |
| S2 | black-magic | 11 | 20 | 29 | 59 | 106 | 246 | 856 944 | 47 277 837 | 17 (1–17) |
| S2 | dragon | 6.7 | 13 | 23 | 53 | 103 | 245 | 873 497 | 45 279 164 | 17 (1–17) |
| S2 | healer | 7.0 | 14 | 23 | 53 | 101 | 239 | 885 997 | 46 522 286 | 16 (1–16) |
| S2 | blade | 7.8 | 16 | 24 | 44 | 82 | 181 | 879 747 | 45 190 844 | 16 (1–16) |
| S2 | archer | 7.5 | 15 | 21 | 39 | 68 | 175 | 879 747 | 46 066 279 | 16 (1–16) |
| S3 | body | 10 | 21 | 35 | 53 | 86 | 180 | 22 627 616 | 31 576 433 | 73 (1–95) |
| S3 | mental | 11 | 23 | 37 | 56 | 93 | 190 | 23 389 163 | 31 264 366 | 75 (1–96) |
| S3 | weapon | 11 | 23 | 41 | 77 | 151 | 352 | 23 370 116 | 33 009 326 | 72 (1–94) |
| S3 | black-magic | 14 | 25 | 41 | 71 | 127 | 305 | 23 534 877 | 33 875 548 | 71 (1–93) |
| S3 | dragon | 9.3 | 19 | 34 | 65 | 117 | 271 | 23 409 282 | 31 821 788 | 72 (1–94) |
| S3 | healer | 9.7 | 20 | 35 | 66 | 118 | 275 | 23 644 977 | 32 074 697 | 71 (1–93) |
| S3 | blade | 11 | 22 | 37 | 59 | 98 | 201 | 23 596 782 | 30 107 972 | 73 (1–95) |
| S3 | archer | 9.9 | 20 | 33 | 51 | 82 | 203 | 23 637 477 | 29 472 116 | 74 (1–96) |
| S4 | body | 7.4 | 13 | 19 | 35 | 59 | 118 | 20 280 538 | 30 315 011 | 76 (1–95) |
| S4 | mental | 7.9 | 13 | 19 | 36 | 61 | 121 | 20 880 230 | 30 053 714 | 76 (1–95) |
| S4 | weapon | 7.9 | 13 | 21 | 48 | 94 | 209 | 20 993 276 | 29 428 089 | 76 (1–96) |
| S4 | black-magic | 9.8 | 15 | 23 | 49 | 85 | 187 | 21 282 765 | 31 133 779 | 75 (1–94) |
| S4 | dragon | 6.5 | 12 | 19 | 43 | 82 | 186 | 21 002 338 | 29 572 711 | 77 (1–96) |
| S4 | healer | 7.0 | 12 | 20 | 43 | 81 | 182 | 21 203 746 | 29 609 732 | 76 (1–96) |
| S4 | blade | 7.6 | 13 | 19 | 37 | 66 | 138 | 21 117 586 | 29 597 600 | 76 (1–96) |
| S4 | archer | 7.2 | 12 | 18 | 34 | 56 | 105 | 21 204 491 | 25 188 242 | 76 (1–96) |
| R | body | 7.3 | 15 | 28 | 61 | 123 | 276 | 19 463 937 | 22 414 293 | 77 (1–95) |
| R | mental | 8.0 | 16 | 30 | 66 | 140 | 314 | 19 928 128 | 20 103 427 | 78 (1–95) |
| R | weapon | 7.8 | 16 | 36 | 108 | 282 | 709 | 19 946 510 | 28 423 854 | 74 (1–94) |
| R | black-magic | 9.6 | 18 | 31 | 75 | 175 | 500 | 19 852 890 | 36 093 290 | 73 (1–93) |
| R | dragon | 6.3 | 13 | 26 | 72 | 171 | 440 | 19 870 950 | 22 859 427 | 74 (1–94) |
| R | healer | 6.8 | 14 | 27 | 74 | 175 | 451 | 20 167 344 | 26 020 084 | 73 (1–93) |
| R | blade | 7.5 | 16 | 30 | 73 | 161 | 380 | 20 143 236 | 21 602 951 | 75 (1–95) |
| R | archer | 7.0 | 13 | 25 | 59 | 113 | 376 | 20 492 319 | 26 144 823 | 74 (1–94) |

Udział EXP z misji i osiągnięć (S2/S4) oraz godziny w przedziałach (mediana 8 specjalizacji):

| Scen. | 1–30 | 30–50 | 50–75 | 75–90 | 90–105 | 105–120 | EXP z misji 1–53 (% kosztu) |
|---|---|---|---|---|---|---|---|
| S1 | 11 | 12 | 22 | 76 | 211 | 389 | 0.0% |
| S2 | 7.8 | 7.8 | 9.3 | 30 | 47 | 137 | 36.6% |
| S3 | 11 | 12 | 15 | 30 | 52 | 154 | 0.0% |
| S4 | 7.6 | 5.4 | 7.5 | 23 | 36 | 101 | 36.6% |
| R | 7.5 | 8.0 | 14 | 44 | 98 | 270 | 36.6% |

Kontrola kalibracji (`--scenarios K0,K1,K2 --specs body,healer`):

| Scen. | Spec | → 30 | → 50 | → 75 | → 90 | → 105 | → 120 | Wydane Yang (ulepszanie) | Saldo Yang na końcu | Poziomy z ulepszeniem poniżej celu (brak Yang) |
|---|---|---|---|---|---|---|---|---|---|---|
| K0 | body | 9.5 | 19 | 60 | 215 | 672 | 1647 | 0 | 58 124 993 | 0 |
| K0 | healer | 9.8 | 20 | 74 | 355 | 1239 | 2873 | 0 | 104 174 451 | 0 |
| K1 | body | 9.4 | 19 | 56 | 189 | 540 | 1283 | 0 | 58 056 880 | 0 |
| K1 | healer | 9.5 | 19 | 64 | 267 | 890 | 2096 | 0 | 94 049 803 | 0 |
| K2 | body | 7.8 | 15 | 29 | 72 | 166 | 387 | 0 | 19 276 819 | 0 |
| K2 | healer | 7.4 | 14 | 29 | 96 | 313 | 711 | 0 | 46 490 796 | 0 |

## Załącznik G — warianty P1 i P2 (przed wdrożeniem; EXP/h sprzed korekty pomiaru)

| Spec | Poz. | Profil | Obecnie | P1: +atak mag. broni | P2: +szybkość ataku | Atak mag. broni | Szybkość z przedm. |
|---|---|---|---|---|---|---|---|
| body | 50 | B | 1000 · 2 532 110 | — | 1127 · 2 532 110 | 96 | +27% |
| body | 50 | C | 1890 · 2 532 110 | 1890 · 2 532 110 | 2430 · 2 532 110 | 120 | +30% |
| body | 50 | D | 1890 · 2 532 110 | — | 2466 · 2 532 110 | 141 | +32% |
| body | 75 | B | 571 · 3 544 156 | — | 678 · 4 074 448 | 30 | +36% |
| body | 75 | C | 638 · 8 467 256 | 638 · 8 467 256 | 802 · 11 420 514 | 63 | +44% |
| body | 75 | D | 863 · 12 161 786 | — | 962 · 13 364 834 | 90 | +51% |
| body | 90 | B | 190 · 1 912 270 | — | 212 · 2 114 406 | 30 | +36% |
| body | 90 | C | 524 · 5 528 792 | 524 · 5 528 792 | 614 · 6 355 712 | 63 | +44% |
| body | 90 | D | 626 · 6 465 968 | — | 731 · 8 391 038 | 90 | +51% |
| body | 105 | B | 237 · 889 163 | — | 247 · 919 653 | 30 | +36% |
| body | 105 | C | 478 · 4 161 616 | 478 · 4 161 616 | 579 · 4 890 028 | 63 | +44% |
| body | 105 | D | 592 · 4 983 784 | — | 535 · 11 132 870 | 90 | +51% |
| mental | 50 | B | 838 · 2 532 110 | — | 1027 · 2 532 110 | 96 | +27% |
| mental | 50 | C | 1890 · 2 532 110 | 1890 · 2 532 110 | 2430 · 2 532 110 | 120 | +30% |
| mental | 50 | D | 1890 · 2 532 110 | — | 2466 · 2 532 110 | 141 | +32% |
| mental | 75 | B | 514 · 3 261 664 | — | 580 · 3 588 760 | 30 | +36% |
| mental | 75 | C | 649 · 8 600 928 | 649 · 8 600 928 | 798 · 11 371 906 | 63 | +44% |
| mental | 75 | D | 845 · 11 943 050 | — | 987 · 13 668 634 | 90 | +51% |
| mental | 90 | B | 177 · 1 792 826 | — | 202 · 2 022 526 | 30 | +36% |
| mental | 90 | C | 482 · 5 142 896 | 482 · 5 142 896 | 581 · 6 052 508 | 63 | +44% |
| mental | 90 | D | 555 · 5 813 620 | — | 673 · 6 897 804 | 90 | +51% |
| mental | 105 | B | 208 · 800 742 | — | 229 · 864 771 | 30 | +36% |
| mental | 105 | C | 488 · 4 233 736 | 488 · 4 233 736 | 579 · 4 890 028 | 63 | +44% |
| mental | 105 | D | 576 · 4 868 392 | — | 508 · 10 607 072 | 90 | +51% |
| weapon | 50 | B | 882 · 2 532 110 | — | 1023 · 2 532 110 | 96 | +27% |
| weapon | 50 | C | 1670 · 2 532 110 | 1890 · 2 532 110 | 2195 · 2 532 110 | 120 | +30% |
| weapon | 50 | D | 1890 · 2 532 110 | — | 2466 · 2 532 110 | 141 | +32% |
| weapon | 75 | B | 266 · 1 484 846 | — | 321 · 1 757 426 | 112 | +26% |
| weapon | 75 | C | 390 · 5 453 560 | 389 · 5 441 408 | 485 · 6 608 000 | 129 | +34% |
| weapon | 75 | D | 477 · 6 510 784 | — | 618 · 8 224 216 | 126 | +41% |
| weapon | 90 | B | 69 · 648 392 | — | 84 · 786 212 | 112 | +26% |
| weapon | 90 | C | 257 · 2 527 866 | 282 · 2 757 566 | 319 · 3 097 522 | 129 | +34% |
| weapon | 90 | D | 336 · 3 253 718 | — | 421 · 4 582 428 | 126 | +41% |
| weapon | 105 | B | 169 · 378 983 | — | 95 · 304 075 | 112 | +26% |
| weapon | 105 | C | 243 · 1 919 066 | 254 · 1 998 398 | 312 · 2 416 694 | 129 | +34% |
| weapon | 105 | D | 338 · 2 604 206 | — | 428 · 3 801 016 | 126 | +41% |
| black-magic | 50 | B | 935 · 2 532 110 | — | 1070 · 2 532 110 | 96 | +27% |
| black-magic | 50 | C | 1305 · 2 532 110 | 1305 · 2 532 110 | 1612 · 2 532 110 | 120 | +30% |
| black-magic | 50 | D | 1890 · 2 532 110 | — | 2466 · 2 532 110 | 141 | +32% |
| black-magic | 75 | B | 440 · 2 894 920 | — | 480 · 3 093 160 | 112 | +26% |
| black-magic | 75 | C | 440 · 6 061 160 | 534 · 7 203 448 | 517 · 6 996 864 | 129 | +34% |
| black-magic | 75 | D | 531 · 7 166 992 | — | 647 · 8 576 624 | 126 | +41% |
| black-magic | 90 | B | 283 · 469 077 | — | 183 · 1 847 954 | 112 | +26% |
| black-magic | 90 | C | 337 · 3 262 906 | 413 · 4 508 924 | 393 · 4 325 164 | 129 | +34% |
| black-magic | 90 | D | 424 · 4 609 992 | — | 515 · 5 446 100 | 126 | +41% |
| black-magic | 105 | B | 329 · 580 103 | — | 327 · 577 589 | 112 | +26% |
| black-magic | 105 | C | 317 · 2 452 754 | 419 · 3 736 108 | 385 · 3 490 900 | 129 | +34% |
| black-magic | 105 | D | 423 · 3 764 956 | — | 521 · 4 471 732 | 126 | +41% |
| dragon | 50 | B | 1110 · 2 532 110 | — | 1363 · 2 532 110 | 99 | +28% |
| dragon | 50 | C | 1890 · 2 532 110 | 1890 · 2 532 110 | 2448 · 2 532 110 | 123 | +31% |
| dragon | 50 | D | 1890 · 2 532 110 | — | 2483 · 2 532 110 | 144 | +33% |
| dragon | 75 | B | 425 · 2 820 580 | — | 497 · 3 177 412 | 113 | +26% |
| dragon | 75 | C | 410 · 5 696 600 | 515 · 6 972 560 | 495 · 6 729 520 | 152 | +34% |
| dragon | 75 | D | 528 · 7 130 536 | — | 668 · 8 831 816 | 212 | +41% |
| dragon | 90 | B | 244 · 618 926 | — | 169 · 1 719 322 | 113 | +26% |
| dragon | 90 | C | 304 · 2 959 702 | 391 · 4 306 788 | 370 · 4 113 840 | 152 | +34% |
| dragon | 90 | D | 388 · 4 279 224 | — | 477 · 5 096 956 | 212 | +41% |
| dragon | 105 | B | 145 · 456 525 | — | 160 · 654 390 | 113 | +26% |
| dragon | 105 | C | 322 · 2 488 814 | 390 · 3 526 960 | 411 · 3 678 412 | 152 | +34% |
| dragon | 105 | D | 416 · 3 714 472 | — | 545 · 4 644 820 | 212 | +41% |
| healer | 50 | B | 1077 · 2 532 110 | — | 1239 · 2 532 110 | 99 | +28% |
| healer | 50 | C | 1890 · 2 532 110 | 1890 · 2 532 110 | 2448 · 2 532 110 | 123 | +31% |
| healer | 50 | D | 1890 · 2 532 110 | — | 2483 · 2 532 110 | 144 | +33% |
| healer | 75 | B | 422 · 2 805 712 | — | 487 · 3 127 852 | 113 | +26% |
| healer | 75 | C | 410 · 5 696 600 | 506 · 6 863 192 | 496 · 6 741 672 | 152 | +34% |
| healer | 75 | D | 521 · 7 045 472 | — | 670 · 8 856 120 | 212 | +41% |
| healer | 90 | B | 155 · 1 590 690 | — | 163 · 1 664 194 | 113 | +26% |
| healer | 90 | C | 320 · 3 106 710 | 410 · 4 481 360 | 376 · 4 168 968 | 152 | +34% |
| healer | 90 | D | 405 · 4 435 420 | — | 490 · 5 216 400 | 212 | +41% |
| healer | 105 | B | 140 · 441 280 | — | 155 · 639 145 | 113 | +26% |
| healer | 105 | C | 332 · 2 560 934 | 419 · 3 736 108 | 413 · 3 692 836 | 152 | +34% |
| healer | 105 | D | 432 · 3 829 864 | — | 559 · 4 745 788 | 212 | +41% |
| blade | 50 | B | 855 · 2 532 110 | — | 1029 · 2 532 110 | 96 | +27% |
| blade | 50 | C | 1890 · 2 532 110 | 1890 · 2 532 110 | 2430 · 2 532 110 | 120 | +30% |
| blade | 50 | D | 1890 · 2 532 110 | — | 2466 · 2 532 110 | 141 | +32% |
| blade | 75 | B | 455 · 2 969 260 | — | 495 · 3 167 500 | 38 | +26% |
| blade | 75 | C | 560 · 7 519 400 | 560 · 7 519 400 | 636 · 8 442 952 | 77 | +34% |
| blade | 75 | D | 687 · 9 062 704 | — | 833 · 11 797 226 | 137 | +41% |
| blade | 90 | B | 138 · 1 282 364 | — | 155 · 1 590 690 | 38 | +26% |
| blade | 90 | C | 416 · 4 536 488 | 416 · 4 536 488 | 472 · 5 051 016 | 77 | +34% |
| blade | 90 | D | 541 · 5 684 988 | — | 613 · 6 346 524 | 137 | +41% |
| blade | 105 | B | 290 · 531 080 | — | 177 · 706 223 | 38 | +26% |
| blade | 105 | C | 433 · 3 837 076 | 433 · 3 837 076 | 503 · 4 341 916 | 77 | +34% |
| blade | 105 | D | 550 · 4 680 880 | — | 641 · 5 337 172 | 137 | +41% |
| archer | 50 | B | 1104 · 2 532 110 | — | 1375 · 2 532 110 | 24 | +27% |
| archer | 50 | C | 1890 · 2 532 110 | 1890 · 2 532 110 | 2430 · 2 532 110 | 51 | +30% |
| archer | 50 | D | 1890 · 2 532 110 | — | 2466 · 2 532 110 | 74 | +32% |
| archer | 75 | B | 530 · 3 340 960 | — | 593 · 3 653 188 | 30 | +26% |
| archer | 75 | C | 617 · 8 212 064 | 617 · 8 212 064 | 725 · 10 484 810 | 63 | +34% |
| archer | 75 | D | 796 · 11 347 602 | — | 924 · 12 903 058 | 90 | +41% |
| archer | 90 | B | 203 · 2 031 714 | — | 227 · 2 252 226 | 30 | +26% |
| archer | 90 | C | 531 · 5 593 108 | 531 · 5 593 108 | 816 · 7 559 602 | 63 | +34% |
| archer | 90 | D | 843 · 7 754 326 | — | 989 · 8 807 278 | 90 | +41% |
| archer | 105 | B | 279 · 2 178 698 | — | 310 · 2 402 270 | 30 | +26% |
| archer | 105 | C | 696 · 5 733 832 | 696 · 5 733 832 | 819 · 7 581 238 | 63 | +34% |
| archer | 105 | D | 837 · 7 711 054 | — | 987 · 8 792 854 | 90 | +41% |

## Załącznik H — wkład systemów i poziom przedmiotów po P1/P2 (silnik `b6fea0f`)

### Wkład systemów długoterminowych: profil D minus jeden system (zab./h, EXP/h)

| body | poz. 75: zab./h · EXP/h | poz. 90: zab./h · EXP/h | poz. 105: zab./h · EXP/h |
|---|---|---|---|
| D (pełny) | 961 · 11 678 072 | 731 · 6 716 428 | 530 · 10 321 220 |
| bez Kamieni Duszy | 956 · 11 617 312 | 680 · 6 247 840 | 487 · 9 483 838 |
| bez Smoczej Alchemii | 578 · 7 023 856 | 421 · 3 868 148 | 412 · 2 971 344 |
| bez Biologa | 990 · 12 030 480 | 634 · 5 825 192 | 644 · 4 644 528 |
| bez chowańca | 864 · 10 499 328 | 644 · 5 917 072 | 648 · 4 673 376 |
| bez mikstur PE | 961 · 11 678 072 | 731 · 6 716 428 | 530 · 10 321 220 |
| bez tarczy | 961 · 11 678 072 | 731 · 6 716 428 | 530 · 10 321 220 |

| healer | poz. 75: zab./h · EXP/h | poz. 90: zab./h · EXP/h | poz. 105: zab./h · EXP/h |
|---|---|---|---|
| D (pełny) | 801 · 9 733 752 | 602 · 5 531 176 | 697 · 5 026 764 |
| bez Kamieni Duszy | 800 · 9 721 600 | 584 · 5 365 792 | 688 · 4 961 856 |
| bez Smoczej Alchemii | 546 · 6 634 992 | 411 · 3 776 268 | 419 · 3 021 828 |
| bez Biologa | 797 · 9 685 144 | 558 · 5 126 904 | 612 · 4 413 744 |
| bez chowańca | 735 · 8 931 720 | 566 · 5 200 408 | 603 · 4 348 836 |
| bez mikstur PE | 801 · 9 733 752 | 602 · 5 531 176 | 697 · 5 026 764 |
| bez tarczy | 801 · 9 733 752 | 602 · 5 531 176 | 697 · 5 026 764 |

| archer | poz. 75: zab./h · EXP/h | poz. 90: zab./h · EXP/h | poz. 105: zab./h · EXP/h |
|---|---|---|---|
| D (pełny) | 917 · 11 143 384 | 996 · 7 183 152 | 990 · 7 139 880 |
| bez Kamieni Duszy | 836 · 10 159 072 | 952 · 6 865 824 | 983 · 7 089 396 |
| bez Smoczej Alchemii | 543 · 6 598 536 | 426 · 3 914 088 | 578 · 4 168 536 |
| bez Biologa | 814 · 9 891 728 | 799 · 5 762 388 | 835 · 6 022 020 |
| bez chowańca | 813 · 9 879 576 | 843 · 6 079 716 | 838 · 6 043 656 |
| bez mikstur PE | 917 · 11 143 384 | 996 · 7 183 152 | 990 · 7 139 880 |
| bez tarczy | 917 · 11 143 384 | 996 · 7 183 152 | 990 · 7 139 880 |

| black-magic | poz. 75: zab./h · EXP/h | poz. 90: zab./h · EXP/h | poz. 105: zab./h · EXP/h |
|---|---|---|---|
| D (pełny) | 775 · 9 417 800 | 604 · 5 549 552 | 638 · 4 601 256 |
| bez Kamieni Duszy | 724 · 8 798 048 | 547 · 5 025 836 | 562 · 4 053 144 |
| bez Smoczej Alchemii | 842 · 4 172 952 | 388 · 3 564 944 | 343 · 1 045 807 |
| bez Biologa | 743 · 9 028 936 | 535 · 4 915 580 | 532 · 3 836 784 |
| bez chowańca | 690 · 8 384 880 | 517 · 4 750 196 | 527 · 3 800 724 |
| bez mikstur PE | 775 · 9 417 800 | 604 · 5 549 552 | 638 · 4 601 256 |
| bez tarczy | 775 · 9 417 800 | 604 · 5 549 552 | 638 · 4 601 256 |

### Czy wyższy poziom przedmiotów daje odczuwalną przewagę? (postać poz. 75, tylko wyposażenie, bez systemów)

| Spec | Przedmioty dla poz. | +0: atak · zab./h · EXP/h | +9: atak · zab./h · EXP/h |
|---|---|---|---|
| body | 35 | 351 · 435 · 2 155 860 | 439 · 554 · 2 745 624 |
| body | 45 | 379 · 455 · 2 254 980 | 449 · 562 · 2 785 272 |
| body | 55 | 389 · 455 · 2 254 980 | 454 · 564 · 2 795 184 |
| body | 65 | 429 · 486 · 2 408 616 | 580 · 686 · 3 399 816 |
| body | 75 | 469 · 586 · 2 904 216 | 573 · 791 · 3 920 196 |
| healer | 35 | 313 · 526 · 2 606 856 | 387 · 564 · 2 795 184 |
| healer | 45 | 335 · 555 · 2 750 580 | 411 · 599 · 2 968 644 |
| healer | 55 | 345 · 573 · 2 839 788 | 421 · 679 · 3 365 124 |
| healer | 65 | 355 · 573 · 2 839 788 | 445 · 644 · 3 191 664 |
| healer | 75 | 365 · 544 · 2 696 064 | 502 · 670 · 3 320 520 |
| archer | 35 | 394 · 434 · 2 150 904 | 480 · 512 · 2 537 472 |
| archer | 45 | 455 · 488 · 2 418 528 | 530 · 562 · 2 785 272 |
| archer | 55 | 475 · 511 · 2 532 516 | 549 · 607 · 3 008 292 |
| archer | 65 | 540 · 572 · 2 834 832 | 632 · 700 · 3 469 200 |
| archer | 75 | 540 · 574 · 2 844 744 | 632 · 686 · 3 399 816 |

## 19. Stage 11 — walidacja endgame (19.12.2026)

Ekwipunek 8 specjalizacji na maksimum `item_proto` w każdym slocie (broń 87, zbroja 90, hełm 80, tarcza 81, buty 65 —
tylko z Berana, biżuteria 100). Ekonomia, bossowie i osiągnięcia spójne; poprawki UX i starych zapisów. Raport: `docs/stage-11-endgame-validation-2026-12.md`.
