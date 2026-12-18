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

## 1. Najważniejsze wnioski

1. **Niskie tempo 2–16 zabić/h na poziomie 90+ to efekt braku wyposażenia, nie błąd.** Ta sama postać z podstawowym ekwipunkiem +4 i miksturami PE (profil B) zabija 70–330 potworów/h (najmniej Sura Weapon), a z rozwiniętymi systemami (C/D) 240–850/h. Mechanika walki skaluje się poprawnie; skok wynika z odejmowania obrony (atak − obrona) i z tego, że bez mikstur PE postać na 90+ prawie nie używa umiejętności. **[Symulacja]**
2. **Krzywa EXP do poziomu 75 jest 2–3,5× szybsza niż zakładane ≈ 60 h.** Przyczyna: kalibracja D6 zakładała postać **bez rozdanych punktów umiejętności i bez mikstur PE**. Odtworzyłem ją w nowym narzędziu (54 h do 75); te same założenia + umiejętności dają 48 h, a + automatyczne mikstury PE (Y1, wdrożone po D6) — 24 h. Mediana realistycznych scenariuszy: 17–34 h do 75. Propozycja E1 w sekcji 13. **[Symulacja]**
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
| body | 30 | 867 · 2.50 | 1063 · 2.90 | 1800 · 4.42 | 1800 · 4.42 | W / W / W / W |
| body | 50 | 491 · 1.57 | 1007 · 2.53 | 1890 · 2.53 | 1890 · 2.53 | W / W / W / W |
| body | 75 | 95 · 0.49 | 574 · 3.56 | 640 · 8.49 | 860 · 12.13 | W / W / W / W |
| body | 90 | 17 · 0.16 | 195 · 1.96 | 535 · 5.63 | 617 · 6.38 | P / P / W / W |
| body | 105 | 60 · 0.09 | 237 · 0.89 | 494 · 4.28 | 583 · 4.92 | P / P / W / W |
| body | 120 | 16 · 0.05 | 239 · 0.93 | 575 · 2.54 | 693 · 2.91 | — / — / — / — |
| mental | 30 | 866 · 2.50 | 961 · 2.69 | 1800 · 4.42 | 1800 · 4.42 | W / W / W / W |
| mental | 50 | 498 · 1.57 | 852 · 2.53 | 1890 · 2.53 | 1890 · 2.53 | W / W / W / W |
| mental | 75 | 92 · 0.47 | 517 · 3.28 | 647 · 8.58 | 844 · 11.93 | W / W / W / W |
| mental | 90 | 57 · 0.12 | 177 · 1.79 | 499 · 5.30 | 574 · 5.99 | P / P / P / W |
| mental | 105 | 53 · 0.08 | 209 · 0.80 | 477 · 4.15 | 579 · 4.89 | W / P / W / W |
| mental | 120 | 13 · 0.05 | 209 · 0.83 | 524 · 2.38 | 632 · 2.72 | — / — / — / — |
| weapon | 30 | 860 · 2.48 | 1003 · 2.78 | 1800 · 4.42 | 1800 · 4.42 | W / W / W / W |
| weapon | 50 | 489 · 1.57 | 893 · 2.53 | 1677 · 2.53 | 1890 · 2.53 | W / W / W / W |
| weapon | 75 | 97 · 0.50 | 270 · 1.50 | 398 · 5.55 | 490 · 6.67 | W / W / W / W |
| weapon | 90 | 14 · 0.13 | 69 · 0.65 | 252 · 2.48 | 341 · 3.30 | P / W / P / W |
| weapon | 105 | 56 · 0.08 | 167 · 0.38 | 243 · 1.92 | 324 · 2.50 | P / P / P / W |
| weapon | 120 | 14 · 0.05 | 78 · 0.26 | 264 · 1.00 | 344 · 1.26 | — / — / — / — |
| black-magic | 30 | 317 · 0.82 | 961 · 2.69 | 1800 · 4.42 | 1800 · 4.42 | W / W / W / W |
| black-magic | 50 | 261 · 0.81 | 945 · 2.53 | 1299 · 2.53 | 1890 · 2.53 | W / W / W / W |
| black-magic | 75 | 38 · 0.19 | 440 · 2.89 | 447 · 6.15 | 535 · 7.22 | W / W / W / W |
| black-magic | 90 | 19 · 0.04 | 288 · 0.47 | 327 · 3.17 | 424 · 4.61 | P / P / W / W |
| black-magic | 105 | 31 · 0.04 | 329 · 0.58 | 325 · 2.51 | 431 · 3.82 | P / W / W / P |
| black-magic | 120 | 0 · 0.00 | 157 · 0.67 | 296 · 1.11 | 377 · 1.91 | — / — / — / — |
| dragon | 30 | 659 · 2.07 | 1359 · 3.51 | 1800 · 4.42 | 1800 · 4.42 | W / W / W / W |
| dragon | 50 | 519 · 1.57 | 1102 · 2.53 | 1890 · 2.53 | 1890 · 2.53 | W / W / W / W |
| dragon | 75 | 95 · 0.49 | 432 · 2.86 | 417 · 5.78 | 527 · 7.12 | W / W / W / W |
| dragon | 90 | 56 · 0.12 | 242 · 0.62 | 303 · 2.95 | 387 · 4.27 | P / W / W / W |
| dragon | 105 | 62 · 0.09 | 145 · 0.46 | 322 · 2.49 | 423 · 3.76 | P / P / P / W |
| dragon | 120 | 17 · 0.06 | 148 · 0.48 | 289 · 1.08 | 366 · 1.88 | — / — / — / — |
| healer | 30 | 659 · 2.07 | 1169 · 3.12 | 1800 · 4.42 | 1800 · 4.42 | W / W / W / W |
| healer | 50 | 516 · 1.57 | 1091 · 2.53 | 1890 · 2.53 | 1890 · 2.53 | W / W / W / W |
| healer | 75 | 93 · 0.48 | 424 · 2.82 | 412 · 5.72 | 525 · 7.09 | W / W / W / W |
| healer | 90 | 17 · 0.16 | 157 · 1.61 | 321 · 3.12 | 406 · 4.44 | W / W / W / W |
| healer | 105 | 60 · 0.09 | 143 · 0.45 | 327 · 2.52 | 431 · 3.82 | W / W / W / W |
| healer | 120 | 17 · 0.06 | 141 · 0.46 | 302 · 1.13 | 379 · 1.92 | — / — / — / — |
| blade | 30 | 856 · 2.48 | 1022 · 2.82 | 1800 · 4.42 | 1800 · 4.42 | W / W / W / W |
| blade | 50 | 494 · 1.57 | 873 · 2.53 | 1890 · 2.53 | 1890 · 2.53 | W / W / W / W |
| blade | 75 | 96 · 0.49 | 439 · 2.89 | 564 · 7.57 | 688 · 9.07 | W / W / W / W |
| blade | 90 | 14 · 0.13 | 139 · 1.29 | 420 · 4.57 | 528 · 5.57 | W / W / W / W |
| blade | 105 | 59 · 0.09 | 289 · 0.53 | 437 · 3.87 | 541 · 4.62 | P / P / W / W |
| blade | 120 | 16 · 0.05 | 159 · 0.67 | 424 · 2.06 | 529 · 2.39 | — / — / — / — |
| archer | 30 | 862 · 2.49 | 1800 · 4.42 | 1800 · 4.42 | 1800 · 4.42 | W / W / W / W |
| archer | 50 | 495 · 1.57 | 1127 · 2.53 | 1890 · 2.53 | 1890 · 2.53 | W / W / W / W |
| archer | 75 | 97 · 0.50 | 529 · 3.34 | 613 · 8.16 | 803 · 11.43 | W / W / W / W |
| archer | 90 | 13 · 0.12 | 205 · 2.05 | 529 · 5.57 | 845 · 7.77 | W / P / W / W |
| archer | 105 | 54 · 0.08 | 276 · 2.16 | 697 · 5.74 | 850 · 7.80 | P / W / P / W |
| archer | 120 | 12 · 0.04 | 135 · 0.44 | 360 · 1.86 | 439 · 2.11 | — / — / — / — |

Obserwacje:
- **Do poziomu 50** wszystkie specjalizacje z profilem C/D trafiają w limit tempa walki (1 800–1 890 zabić/h = cios co 2 s, jedno trafienie na cel). Różnice ujawniają się dopiero od 75.
- **Najsłabsza specjalizacja: Sura Weapon.** Od poz. 90 ma 35–56% tempa wojownika body przy tym samym profilu (np. D/105: 324 wobec 583 zabić/h). Najsilniejszy w endgame: Ninja Archer (D/105: 850 zabić/h, 7,8 mln EXP/h). W pełnej progresji S4 czas do 120 wynosi od 83 h (Archer) do 181 h (Weapon) — 2,2× (sekcja 11).
- **Black Magic bez ekwipunku na 120 nie zabija nic** (0 zabić, 26 śmierci/h) — przy jakimkolwiek wyposażeniu problem znika (B: 157/h).
- **Przeżywalność:** od profilu B śmierci na najlepszym celu spadają do 0–1/h na każdym poziomie. Śmierci występują głównie w profilu A na 30 (40–49/h przy celu z 1 800 zabić/h) i 90–120.
- **Zużycie PE i mikstur:** profil B wypija 43–135 mikstur/h (30–95 tys. Yang/h). C — 0–53/h, D — 0: pula PE z alchemii i kradzież PE w pełni wystarczają.

## 5. Analiza poziomów 1–120

| Przedział | Co ogranicza postęp **[Symulacja]** | Godziny (mediana S1 / S4) |
|---|---|---|
| 1–30 | nic — limit tempa walki; misje dają ≈ 37% EXP do poz. 53 | 10 / 7 |
| 30–50 | nic — postać z ekwipunkiem uderza w limit 1 cios / 2 s | 9 / 4,5 |
| 50–75 | brak mikstur PE (bez nich umiejętności rzadko); od 70 cele „bezpieczne” dla A maleją | 14 / 6 |
| 75–90 | wyposażenie przestaje rosnąć (broń 75, zbroja 66); skok kosztu poziomu na 75 (×5) | 50 / 18 |
| 90–105 | mało potworów wokół 90 (27 rekordów w paśmie ±5 poz.), mediana PŻ 20 tys.; od 100 EXP/PŻ spada do 0,21 | 141 / 27 |
| 105–120 | najwyższy zwykły potwór ma poz. 107; od 110 ranking wybiera cele 95–103 | 256 / 59 |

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
| S1 | 10 | 19 | 34 (31–44) | 83 | 224 | 498 (327–746) | 10 | 9 | 14 | 50 | 141 | 256 |
| S2 | 7 | 13 | 19 (18–24) | 41 | 79 | 171 (115–243) | 7 | 6 | 7 | 21 | 38 | 97 |
| S3 | 10 | 18,5 | 28 (25–32) | 50 | 91 | 201 (134–291) | 10 | 9 | 10 | 22 | 40 | 116 |
| S4 | 7 | 11 | 17 (15–20) | 35 | 64 | 123 (83–181) | 7 | 4,5 | 6 | 18 | 27 | 59 |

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
| K0 | replika D6: ekwipunek +0 na swój poziom, misje, **bez umiejętności i mikstur** | 54 / 67 h | 1 589 / 2 546 h |
| K1 | K0 + punkty umiejętności | 48 / 58 h | 1 201 / 1 913 h |
| K2 | K1 + mikstury PE | 24 / 23 h | 317 / 512 h |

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

## Załącznik A — profile A–D, 8 specjalizacji (pełna tabela)

| Spec | Poz. | Profil | Cel (poz.) | Zab./h | s/zab. | Śm./h | EXP/h | Yang/h brutto | Mikstury PE/h | Yang/h netto | Boss (poz.): wynik, czas |
|---|---|---|---|---|---|---|---|---|---|---|---|
| body | 30 | A | Bezduszna Eun-Jung (26) | 867 | 4 | 45 | 2 498 566 | 249 884 | 0 | 249 884 | Skalista Małpa (30): wygrana, 260 s |
| body | 30 | B | Bezduszna Eun-Jung (26) | 1063 | 3 | 35 | 2 901 934 | 303 650 | 85 | 244 150 | Skalista Małpa (30): wygrana, 70 s |
| body | 30 | C | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 508 872 | 3 | 506 772 | Skalista Małpa (30): wygrana, 18 s |
| body | 30 | D | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 511 274 | 0 | 511 274 | Skalista Małpa (30): wygrana, 16 s |
| body | 50 | A | Bezduszna Jin-Hee (31) | 491 | 7 | 1 | 1 571 780 | 122 310 | 0 | 122 310 | Wódz Orków (50): wygrana, 228 s |
| body | 50 | B | Bezduszna Jin-Hee (31) | 1007 | 4 | 0 | 2 532 110 | 142 166 | 117 | 60 266 | Wódz Orków (50): wygrana, 76 s |
| body | 50 | C | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 2 532 110 | 141 448 | 68 | 93 848 | Wódz Orków (50): wygrana, 27 s |
| body | 50 | D | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 2 532 110 | 141 366 | 0 | 141 366 | Wódz Orków (50): wygrana, 25 s |
| body | 75 | A | Best. Człowiek Skorpion (60) | 95 | 38 | 0 | 485 240 | 63 829 | 0 | 63 829 | Król Demonów (75): wygrana, 210 s |
| body | 75 | B | Best. Człowiek Skorpion (60) | 574 | 6 | 0 | 3 559 024 | 391 390 | 130 | 300 390 | Król Demonów (75): wygrana, 42 s |
| body | 75 | C | Pustynny Zawadiaka (68) | 640 | 6 | 0 | 8 491 560 | 607 836 | 25 | 590 336 | Król Demonów (75): wygrana, 16 s |
| body | 75 | D | Pustynny Zawadiaka (68) | 860 | 4 | 0 | 12 125 330 | 831 039 | 0 | 831 039 | Król Demonów (75): wygrana, 14 s |
| body | 90 | A | Podziemny Lod. Człowiek (83) | 17 | 212 | 5 | 160 016 | 19 145 | 0 | 19 145 | Generał Huashin (90): porażka, 162 s |
| body | 90 | B | Podziemny Lod. Człowiek (83) | 195 | 18 | 0 | 1 958 210 | 218 877 | 131 | 127 177 | Generał Huashin (90): porażka, 156 s |
| body | 90 | C | Podziemny Lod. Człowiek (83) | 535 | 7 | 0 | 5 629 860 | 606 466 | 10 | 599 466 | Generał Huashin (90): wygrana, 161 s |
| body | 90 | D | Podziemny Lod. Człowiek (83) | 617 | 6 | 0 | 6 383 276 | 692 912 | 0 | 692 912 | Generał Huashin (90): wygrana, 161 s |
| body | 105 | A | Gnoll Wojownik (95) | 60 | 60 | 5 | 89 840 | 14 002 | 0 | 14 002 | Główny Gnoll Strażnik (105): porażka, 225 s |
| body | 105 | B | Gnoll Łucznik (96) | 237 | 15 | 0 | 889 163 | 112 681 | 109 | 36 381 | Główny Gnoll Strażnik (105): porażka, 72 s |
| body | 105 | C | Łowca Setaou (89) | 494 | 7 | 0 | 4 277 008 | 426 808 | 16 | 415 608 | Główny Gnoll Strażnik (105): wygrana, 238 s |
| body | 105 | D | Łowca Setaou (89) | 583 | 6 | 0 | 4 918 876 | 497 739 | 0 | 497 739 | Główny Gnoll Strażnik (105): wygrana, 238 s |
| body | 120 | A | Frost Golem (103) | 16 | 225 | 3 | 54 620 | 7653 | 0 | 7653 | — |
| body | 120 | B | Frost Golem (103) | 239 | 15 | 0 | 925 375 | 116 874 | 108 | 41 274 | — |
| body | 120 | C | Frost Golem (103) | 575 | 6 | 0 | 2 539 905 | 283 009 | 0 | 283 009 | — |
| body | 120 | D | Frost Golem (103) | 693 | 5 | 0 | 2 914 555 | 341 058 | 0 | 341 058 | — |
| mental | 30 | A | Bezduszna Eun-Jung (26) | 866 | 4 | 45 | 2 496 508 | 251 307 | 0 | 251 307 | Skalista Małpa (30): wygrana, 258 s |
| mental | 30 | B | Bezduszna Eun-Jung (26) | 961 | 4 | 40 | 2 692 018 | 275 385 | 57 | 235 485 | Skalista Małpa (30): wygrana, 80 s |
| mental | 30 | C | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 511 383 | 0 | 511 383 | Skalista Małpa (30): wygrana, 26 s |
| mental | 30 | D | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 507 768 | 0 | 507 768 | Skalista Małpa (30): wygrana, 16 s |
| mental | 50 | A | Bezduszna Jin-Hee (31) | 498 | 7 | 1 | 1 571 780 | 123 381 | 0 | 123 381 | Wódz Orków (50): wygrana, 210 s |
| mental | 50 | B | Bezduszna Jin-Hee (31) | 852 | 4 | 0 | 2 532 110 | 141 698 | 76 | 88 498 | Wódz Orków (50): wygrana, 96 s |
| mental | 50 | C | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 2 532 110 | 141 581 | 32 | 119 181 | Wódz Orków (50): wygrana, 31 s |
| mental | 50 | D | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 2 532 110 | 140 653 | 0 | 140 653 | Wódz Orków (50): wygrana, 29 s |
| mental | 75 | A | Best. Człowiek Skorpion (60) | 92 | 39 | 0 | 470 372 | 62 276 | 0 | 62 276 | Król Demonów (75): wygrana, 222 s |
| mental | 75 | B | Best. Człowiek Skorpion (60) | 517 | 7 | 0 | 3 276 532 | 355 534 | 135 | 261 034 | Król Demonów (75): wygrana, 54 s |
| mental | 75 | C | Pustynny Zawadiaka (68) | 647 | 6 | 0 | 8 576 624 | 617 167 | 17 | 605 267 | Król Demonów (75): wygrana, 23 s |
| mental | 75 | D | Pustynny Zawadiaka (68) | 844 | 4 | 0 | 11 930 898 | 821 262 | 0 | 821 262 | Król Demonów (75): wygrana, 20 s |
| mental | 90 | A | Czerwona Driada (77) | 57 | 63 | 0 | 120 098 | 63 581 | 0 | 63 581 | Generał Huashin (90): porażka, 261 s |
| mental | 90 | B | Podziemny Lod. Człowiek (83) | 177 | 20 | 0 | 1 792 826 | 198 489 | 129 | 108 189 | Generał Huashin (90): porażka, 230 s |
| mental | 90 | C | Podziemny Lod. Człowiek (83) | 499 | 7 | 0 | 5 299 092 | 564 934 | 22 | 549 534 | Generał Huashin (90): porażka, 138 s |
| mental | 90 | D | Podziemny Lod. Człowiek (83) | 574 | 6 | 0 | 5 988 192 | 648 879 | 0 | 648 879 | Generał Huashin (90): wygrana, 161 s |
| mental | 105 | A | Gnoll Wojownik (95) | 53 | 68 | 1 | 81 041 | 12 658 | 0 | 12 658 | Główny Gnoll Strażnik (105): wygrana, 322 s |
| mental | 105 | B | Gnoll Łucznik (96) | 209 | 17 | 1 | 803 791 | 98 777 | 118 | 16 177 | Główny Gnoll Strażnik (105): porażka, 72 s |
| mental | 105 | C | Łowca Setaou (89) | 477 | 8 | 0 | 4 154 404 | 409 830 | 21 | 395 130 | Główny Gnoll Strażnik (105): wygrana, 238 s |
| mental | 105 | D | Łowca Setaou (89) | 579 | 6 | 0 | 4 890 028 | 498 098 | 0 | 498 098 | Główny Gnoll Strażnik (105): wygrana, 238 s |
| mental | 120 | A | Frost Golem (103) | 13 | 277 | 0 | 45 095 | 6416 | 0 | 6416 | — |
| mental | 120 | B | Frost Golem (103) | 209 | 17 | 0 | 830 125 | 104 090 | 116 | 22 890 | — |
| mental | 120 | C | Frost Golem (103) | 524 | 7 | 0 | 2 377 980 | 258 058 | 3 | 255 958 | — |
| mental | 120 | D | Frost Golem (103) | 632 | 6 | 0 | 2 720 880 | 311 189 | 0 | 311 189 | — |
| weapon | 30 | A | Bezduszna Eun-Jung (26) | 860 | 4 | 49 | 2 484 160 | 248 503 | 0 | 248 503 | Skalista Małpa (30): wygrana, 300 s |
| weapon | 30 | B | Bezduszna Eun-Jung (26) | 1003 | 4 | 41 | 2 778 454 | 288 128 | 53 | 251 028 | Skalista Małpa (30): wygrana, 120 s |
| weapon | 30 | C | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 511 335 | 0 | 511 335 | Skalista Małpa (30): wygrana, 28 s |
| weapon | 30 | D | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 507 774 | 0 | 507 774 | Skalista Małpa (30): wygrana, 20 s |
| weapon | 50 | A | Bezduszna Jin-Hee (31) | 489 | 7 | 1 | 1 571 780 | 122 988 | 0 | 122 988 | Wódz Orków (50): wygrana, 284 s |
| weapon | 50 | B | Bezduszna Jin-Hee (31) | 893 | 4 | 0 | 2 532 110 | 141 326 | 87 | 80 426 | Wódz Orków (50): wygrana, 170 s |
| weapon | 50 | C | Bezduszna Jin-Hee (31) | 1677 | 2 | 0 | 2 532 110 | 141 353 | 53 | 104 253 | Wódz Orków (50): wygrana, 39 s |
| weapon | 50 | D | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 2 532 110 | 141 419 | 0 | 141 419 | Wódz Orków (50): wygrana, 37 s |
| weapon | 75 | A | Best. Człowiek Skorpion (60) | 97 | 37 | 0 | 495 152 | 64 678 | 0 | 64 678 | Król Demonów (75): wygrana, 280 s |
| weapon | 75 | B | Best. Człowiek Skorpion (60) | 270 | 13 | 0 | 1 504 670 | 183 200 | 73 | 132 100 | Król Demonów (75): wygrana, 152 s |
| weapon | 75 | C | Pustynny Zawadiaka (68) | 398 | 9 | 0 | 5 550 776 | 380 567 | 8 | 374 967 | Król Demonów (75): wygrana, 37 s |
| weapon | 75 | D | Pustynny Zawadiaka (68) | 490 | 7 | 0 | 6 668 760 | 466 098 | 0 | 466 098 | Król Demonów (75): wygrana, 23 s |
| weapon | 90 | A | Podziemny Lod. Człowiek (83) | 14 | 257 | 4 | 132 452 | 15 458 | 0 | 15 458 | Generał Huashin (90): porażka, 263 s |
| weapon | 90 | B | Podziemny Lod. Człowiek (83) | 69 | 52 | 0 | 648 392 | 78 765 | 59 | 37 465 | Generał Huashin (90): wygrana, 304 s |
| weapon | 90 | C | Podziemny Lod. Człowiek (83) | 252 | 14 | 0 | 2 481 926 | 282 481 | 0 | 282 481 | Generał Huashin (90): porażka, 132 s |
| weapon | 90 | D | Podziemny Lod. Człowiek (83) | 341 | 11 | 0 | 3 299 658 | 381 202 | 0 | 381 202 | Generał Huashin (90): wygrana, 161 s |
| weapon | 105 | A | Gnoll Wojownik (95) | 56 | 64 | 1 | 84 812 | 13 576 | 0 | 13 576 | Główny Gnoll Strażnik (105): porażka, 230 s |
| weapon | 105 | B | Czerwona Amazonka (95) | 167 | 22 | 1 | 376 469 | 40 049 | 53 | 2949 | Główny Gnoll Strażnik (105): porażka, 72 s |
| weapon | 105 | C | Łowca Setaou (89) | 243 | 15 | 0 | 1 919 066 | 208 316 | 0 | 208 316 | Główny Gnoll Strażnik (105): porażka, 124 s |
| weapon | 105 | D | Łowca Setaou (89) | 324 | 11 | 0 | 2 503 238 | 274 999 | 0 | 274 999 | Główny Gnoll Strażnik (105): wygrana, 238 s |
| weapon | 120 | A | Frost Golem (103) | 14 | 257 | 0 | 48 270 | 6987 | 0 | 6987 | — |
| weapon | 120 | B | Frost Golem (103) | 78 | 46 | 1 | 262 070 | 38 575 | 45 | 7075 | — |
| weapon | 120 | C | Frost Golem (103) | 264 | 14 | 0 | 1 004 750 | 129 061 | 0 | 129 061 | — |
| weapon | 120 | D | Frost Golem (103) | 344 | 10 | 0 | 1 258 750 | 167 806 | 0 | 167 806 | — |
| black-magic | 30 | A | Bezduszna Eun-Jung (26) | 317 | 11 | 0 | 818 936 | 90 530 | 0 | 90 530 | Skalista Małpa (30): wygrana, 58 s |
| black-magic | 30 | B | Bezduszna Eun-Jung (26) | 961 | 4 | 0 | 2 692 018 | 277 646 | 55 | 239 146 | Skalista Małpa (30): wygrana, 58 s |
| black-magic | 30 | C | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 508 874 | 0 | 508 874 | Skalista Małpa (30): wygrana, 28 s |
| black-magic | 30 | D | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 511 574 | 0 | 511 574 | Skalista Małpa (30): wygrana, 20 s |
| black-magic | 50 | A | Bezduszna Jin-Hee (31) | 261 | 14 | 0 | 806 000 | 88 864 | 0 | 88 864 | Wódz Orków (50): wygrana, 96 s |
| black-magic | 50 | B | Bezduszna Jin-Hee (31) | 945 | 4 | 0 | 2 532 110 | 141 133 | 103 | 69 033 | Wódz Orków (50): wygrana, 96 s |
| black-magic | 50 | C | Bezduszna Jin-Hee (31) | 1299 | 3 | 0 | 2 532 110 | 140 713 | 30 | 119 713 | Wódz Orków (50): wygrana, 52 s |
| black-magic | 50 | D | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 2 532 110 | 141 808 | 0 | 141 808 | Wódz Orków (50): wygrana, 31 s |
| black-magic | 75 | A | Best. Człowiek Skorpion (60) | 38 | 95 | 0 | 192 148 | 26 529 | 0 | 26 529 | Król Demonów (75): wygrana, 112 s |
| black-magic | 75 | B | Best. Człowiek Skorpion (60) | 440 | 8 | 0 | 2 894 920 | 304 923 | 119 | 221 623 | Król Demonów (75): wygrana, 124 s |
| black-magic | 75 | C | Pustynny Zawadiaka (68) | 447 | 8 | 0 | 6 146 224 | 425 447 | 22 | 410 047 | Król Demonów (75): wygrana, 40 s |
| black-magic | 75 | D | Pustynny Zawadiaka (68) | 535 | 7 | 0 | 7 215 600 | 508 402 | 0 | 508 402 | Król Demonów (75): wygrana, 29 s |
| black-magic | 90 | A | Czerwona Driada (77) | 19 | 189 | 0 | 39 046 | 21 514 | 0 | 21 514 | Generał Huashin (90): porażka, 143 s |
| black-magic | 90 | B | Czerw. Duch Drzewa (74) | 288 | 13 | 0 | 474 422 | 224 496 | 111 | 146 796 | Generał Huashin (90): porażka, 152 s |
| black-magic | 90 | C | Podziemny Lod. Człowiek (83) | 327 | 11 | 0 | 3 171 026 | 364 288 | 0 | 364 288 | Generał Huashin (90): wygrana, 152 s |
| black-magic | 90 | D | Podziemny Lod. Człowiek (83) | 424 | 8 | 0 | 4 609 992 | 480 169 | 0 | 480 169 | Generał Huashin (90): wygrana, 161 s |
| black-magic | 105 | A | Gnoll Wojownik (95) | 31 | 116 | 3 | 42 787 | 7282 | 0 | 7282 | Główny Gnoll Strażnik (105): porażka, 223 s |
| black-magic | 105 | B | Czerwona Amazonka (95) | 329 | 11 | 0 | 580 103 | 77 586 | 84 | 18 786 | Główny Gnoll Strażnik (105): wygrana, 292 s |
| black-magic | 105 | C | Łowca Setaou (89) | 325 | 11 | 0 | 2 510 450 | 280 140 | 0 | 280 140 | Główny Gnoll Strażnik (105): wygrana, 228 s |
| black-magic | 105 | D | Łowca Setaou (89) | 431 | 8 | 0 | 3 822 652 | 370 089 | 0 | 370 089 | Główny Gnoll Strażnik (105): porażka, 167 s |
| black-magic | 120 | A | Ember Flame Chieftain (107) | 0 | — | 26 | 0 | 0 | 0 | 0 | — |
| black-magic | 120 | B | Frost Golem (103) | 157 | 23 | 0 | 665 025 | 77 776 | 70 | 28 776 | — |
| black-magic | 120 | C | Frost Golem (103) | 296 | 12 | 0 | 1 106 350 | 145 580 | 0 | 145 580 | — |
| black-magic | 120 | D | Frost Golem (103) | 377 | 10 | 0 | 1 911 255 | 188 741 | 0 | 188 741 | — |
| dragon | 30 | A | Bezduszna Eun-Jung (26) | 659 | 5 | 0 | 2 070 502 | 192 516 | 0 | 192 516 | Skalista Małpa (30): wygrana, 56 s |
| dragon | 30 | B | Bezduszna Eun-Jung (26) | 1359 | 3 | 0 | 3 511 102 | 387 130 | 82 | 329 730 | Skalista Małpa (30): wygrana, 56 s |
| dragon | 30 | C | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 510 399 | 0 | 510 399 | Skalista Małpa (30): wygrana, 26 s |
| dragon | 30 | D | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 511 574 | 0 | 511 574 | Skalista Małpa (30): wygrana, 18 s |
| dragon | 50 | A | Bezduszna Jin-Hee (31) | 519 | 7 | 0 | 1 571 780 | 123 128 | 0 | 123 128 | Wódz Orków (50): wygrana, 74 s |
| dragon | 50 | B | Bezduszna Jin-Hee (31) | 1102 | 3 | 0 | 2 532 110 | 141 686 | 123 | 55 586 | Wódz Orków (50): wygrana, 74 s |
| dragon | 50 | C | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 2 532 110 | 140 945 | 31 | 119 245 | Wódz Orków (50): wygrana, 39 s |
| dragon | 50 | D | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 2 532 110 | 141 162 | 0 | 141 162 | Wódz Orków (50): wygrana, 27 s |
| dragon | 75 | A | Best. Człowiek Skorpion (60) | 95 | 38 | 0 | 485 240 | 64 087 | 0 | 64 087 | Król Demonów (75): wygrana, 138 s |
| dragon | 75 | B | Best. Człowiek Skorpion (60) | 432 | 8 | 0 | 2 855 272 | 298 036 | 91 | 234 336 | Król Demonów (75): wygrana, 126 s |
| dragon | 75 | C | Pustynny Zawadiaka (68) | 417 | 9 | 0 | 5 781 664 | 399 341 | 16 | 388 141 | Król Demonów (75): wygrana, 42 s |
| dragon | 75 | D | Pustynny Zawadiaka (68) | 527 | 7 | 0 | 7 118 384 | 499 357 | 0 | 499 357 | Król Demonów (75): wygrana, 27 s |
| dragon | 90 | A | Czerwona Driada (77) | 56 | 64 | 0 | 118 244 | 62 442 | 0 | 62 442 | Generał Huashin (90): porażka, 157 s |
| dragon | 90 | B | Czerwona Driada (77) | 242 | 15 | 0 | 615 218 | 271 202 | 98 | 202 602 | Generał Huashin (90): wygrana, 304 s |
| dragon | 90 | C | Podziemny Lod. Człowiek (83) | 303 | 12 | 0 | 2 950 514 | 337 246 | 4 | 334 446 | Generał Huashin (90): wygrana, 161 s |
| dragon | 90 | D | Podziemny Lod. Człowiek (83) | 387 | 9 | 0 | 4 270 036 | 438 643 | 0 | 438 643 | Generał Huashin (90): wygrana, 161 s |
| dragon | 105 | A | Gnoll Wojownik (95) | 62 | 58 | 1 | 92 354 | 15 267 | 0 | 15 267 | Główny Gnoll Strażnik (105): porażka, 111 s |
| dragon | 105 | B | Gnoll Łucznik (96) | 145 | 25 | 0 | 456 525 | 67 262 | 94 | 1462 | Główny Gnoll Strażnik (105): porażka, 88 s |
| dragon | 105 | C | Łowca Setaou (89) | 322 | 11 | 0 | 2 488 814 | 271 047 | 3 | 268 947 | Główny Gnoll Strażnik (105): porażka, 140 s |
| dragon | 105 | D | Łowca Setaou (89) | 423 | 9 | 0 | 3 764 956 | 365 530 | 0 | 365 530 | Główny Gnoll Strażnik (105): wygrana, 239 s |
| dragon | 120 | A | Frost Golem (103) | 17 | 212 | 0 | 57 795 | 8371 | 0 | 8371 | — |
| dragon | 120 | B | Frost Golem (103) | 148 | 24 | 0 | 484 320 | 72 219 | 82 | 14 819 | — |
| dragon | 120 | C | Frost Golem (103) | 289 | 12 | 0 | 1 084 125 | 140 023 | 0 | 140 023 | — |
| dragon | 120 | D | Frost Golem (103) | 366 | 10 | 0 | 1 876 330 | 182 243 | 0 | 182 243 | — |
| healer | 30 | A | Bezduszna Eun-Jung (26) | 659 | 5 | 0 | 2 070 502 | 191 862 | 0 | 191 862 | Skalista Małpa (30): wygrana, 60 s |
| healer | 30 | B | Bezduszna Eun-Jung (26) | 1169 | 3 | 0 | 3 120 082 | 333 701 | 59 | 292 401 | Skalista Małpa (30): wygrana, 58 s |
| healer | 30 | C | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 511 335 | 0 | 511 335 | Skalista Małpa (30): wygrana, 24 s |
| healer | 30 | D | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 508 880 | 0 | 508 880 | Skalista Małpa (30): wygrana, 20 s |
| healer | 50 | A | Bezduszna Jin-Hee (31) | 516 | 7 | 0 | 1 571 780 | 123 055 | 0 | 123 055 | Wódz Orków (50): wygrana, 76 s |
| healer | 50 | B | Bezduszna Jin-Hee (31) | 1091 | 3 | 0 | 2 532 110 | 142 226 | 108 | 66 626 | Wódz Orków (50): wygrana, 76 s |
| healer | 50 | C | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 2 532 110 | 140 523 | 26 | 122 323 | Wódz Orków (50): wygrana, 50 s |
| healer | 50 | D | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 2 532 110 | 141 302 | 0 | 141 302 | Wódz Orków (50): wygrana, 20 s |
| healer | 75 | A | Best. Człowiek Skorpion (60) | 93 | 39 | 0 | 475 328 | 62 190 | 0 | 62 190 | Król Demonów (75): wygrana, 124 s |
| healer | 75 | B | Best. Człowiek Skorpion (60) | 424 | 8 | 0 | 2 815 624 | 290 037 | 77 | 236 137 | Król Demonów (75): wygrana, 122 s |
| healer | 75 | C | Pustynny Zawadiaka (68) | 412 | 9 | 0 | 5 720 904 | 393 028 | 4 | 390 228 | Król Demonów (75): wygrana, 42 s |
| healer | 75 | D | Pustynny Zawadiaka (68) | 525 | 7 | 0 | 7 094 080 | 501 004 | 0 | 501 004 | Król Demonów (75): wygrana, 29 s |
| healer | 90 | A | Podziemny Lod. Człowiek (83) | 17 | 212 | 2 | 160 016 | 19 845 | 0 | 19 845 | Generał Huashin (90): wygrana, 304 s |
| healer | 90 | B | Podziemny Lod. Człowiek (83) | 157 | 23 | 0 | 1 609 066 | 178 271 | 79 | 122 971 | Generał Huashin (90): wygrana, 304 s |
| healer | 90 | C | Podziemny Lod. Człowiek (83) | 321 | 11 | 0 | 3 115 898 | 357 140 | 0 | 357 140 | Generał Huashin (90): wygrana, 161 s |
| healer | 90 | D | Podziemny Lod. Człowiek (83) | 406 | 9 | 0 | 4 444 608 | 460 348 | 0 | 460 348 | Generał Huashin (90): wygrana, 161 s |
| healer | 105 | A | Gnoll Wojownik (95) | 60 | 60 | 0 | 89 840 | 14 291 | 0 | 14 291 | Główny Gnoll Strażnik (105): wygrana, 322 s |
| healer | 105 | B | Gnoll Łucznik (96) | 143 | 25 | 0 | 450 427 | 65 578 | 75 | 13 078 | Główny Gnoll Strażnik (105): wygrana, 322 s |
| healer | 105 | C | Łowca Setaou (89) | 327 | 11 | 0 | 2 524 874 | 276 317 | 2 | 274 917 | Główny Gnoll Strażnik (105): wygrana, 238 s |
| healer | 105 | D | Łowca Setaou (89) | 431 | 8 | 0 | 3 822 652 | 373 903 | 0 | 373 903 | Główny Gnoll Strażnik (105): wygrana, 238 s |
| healer | 120 | A | Frost Golem (103) | 17 | 212 | 0 | 57 795 | 8222 | 0 | 8222 | — |
| healer | 120 | B | Frost Golem (103) | 141 | 26 | 0 | 462 095 | 67 697 | 69 | 19 397 | — |
| healer | 120 | C | Frost Golem (103) | 302 | 12 | 0 | 1 125 400 | 146 667 | 0 | 146 667 | — |
| healer | 120 | D | Frost Golem (103) | 379 | 9 | 0 | 1 917 605 | 191 626 | 0 | 191 626 | — |
| blade | 30 | A | Bezduszna Eun-Jung (26) | 856 | 4 | 48 | 2 475 928 | 247 664 | 0 | 247 664 | Skalista Małpa (30): wygrana, 180 s |
| blade | 30 | B | Bezduszna Eun-Jung (26) | 1022 | 4 | 38 | 2 817 556 | 294 339 | 49 | 260 039 | Skalista Małpa (30): wygrana, 60 s |
| blade | 30 | C | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 511 335 | 0 | 511 335 | Skalista Małpa (30): wygrana, 20 s |
| blade | 30 | D | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 511 988 | 0 | 511 988 | Skalista Małpa (30): wygrana, 16 s |
| blade | 50 | A | Bezduszna Jin-Hee (31) | 494 | 7 | 1 | 1 571 780 | 122 880 | 0 | 122 880 | Wódz Orków (50): wygrana, 120 s |
| blade | 50 | B | Bezduszna Jin-Hee (31) | 873 | 4 | 0 | 2 532 110 | 142 051 | 65 | 96 551 | Wódz Orków (50): wygrana, 78 s |
| blade | 50 | C | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 2 532 110 | 141 444 | 20 | 127 444 | Wódz Orków (50): wygrana, 29 s |
| blade | 50 | D | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 2 532 110 | 141 194 | 0 | 141 194 | Wódz Orków (50): wygrana, 29 s |
| blade | 75 | A | Best. Człowiek Skorpion (60) | 96 | 38 | 0 | 490 196 | 64 610 | 0 | 64 610 | Król Demonów (75): wygrana, 64 s |
| blade | 75 | B | Best. Człowiek Skorpion (60) | 439 | 8 | 0 | 2 889 964 | 299 788 | 114 | 219 988 | Król Demonów (75): wygrana, 64 s |
| blade | 75 | C | Pustynny Zawadiaka (68) | 564 | 6 | 0 | 7 568 008 | 539 367 | 17 | 527 467 | Król Demonów (75): wygrana, 27 s |
| blade | 75 | D | Pustynny Zawadiaka (68) | 688 | 5 | 0 | 9 074 856 | 647 781 | 0 | 647 781 | Król Demonów (75): wygrana, 21 s |
| blade | 90 | A | Podziemny Lod. Człowiek (83) | 14 | 257 | 6 | 132 452 | 14 863 | 0 | 14 863 | Generał Huashin (90): wygrana, 198 s |
| blade | 90 | B | Podziemny Lod. Człowiek (83) | 139 | 26 | 0 | 1 291 552 | 153 193 | 102 | 81 793 | Generał Huashin (90): wygrana, 90 s |
| blade | 90 | C | Podziemny Lod. Człowiek (83) | 420 | 9 | 0 | 4 573 240 | 473 025 | 12 | 464 625 | Generał Huashin (90): wygrana, 83 s |
| blade | 90 | D | Podziemny Lod. Człowiek (83) | 528 | 7 | 0 | 5 565 544 | 593 027 | 0 | 593 027 | Generał Huashin (90): wygrana, 136 s |
| blade | 105 | A | Gnoll Wojownik (95) | 59 | 61 | 4 | 88 583 | 14 093 | 0 | 14 093 | Główny Gnoll Strażnik (105): porażka, 154 s |
| blade | 105 | B | Czerwona Amazonka (95) | 289 | 12 | 0 | 529 823 | 68 844 | 93 | 3744 | Główny Gnoll Strażnik (105): porażka, 85 s |
| blade | 105 | C | Łowca Setaou (89) | 437 | 8 | 0 | 3 865 924 | 375 405 | 16 | 364 205 | Główny Gnoll Strażnik (105): wygrana, 163 s |
| blade | 105 | D | Łowca Setaou (89) | 541 | 7 | 0 | 4 615 972 | 464 589 | 0 | 464 589 | Główny Gnoll Strażnik (105): wygrana, 121 s |
| blade | 120 | A | Frost Golem (103) | 16 | 225 | 3 | 54 620 | 7980 | 0 | 7980 | — |
| blade | 120 | B | Frost Golem (103) | 159 | 23 | 0 | 671 375 | 78 924 | 88 | 17 324 | — |
| blade | 120 | C | Frost Golem (103) | 424 | 8 | 0 | 2 060 480 | 208 881 | 2 | 207 481 | — |
| blade | 120 | D | Frost Golem (103) | 529 | 7 | 0 | 2 393 855 | 261 391 | 0 | 261 391 | — |
| archer | 30 | A | Bezduszna Eun-Jung (26) | 862 | 4 | 48 | 2 488 276 | 249 613 | 0 | 249 613 | Skalista Małpa (30): wygrana, 160 s |
| archer | 30 | B | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 511 335 | 43 | 481 235 | Skalista Małpa (30): wygrana, 64 s |
| archer | 30 | C | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 511 335 | 0 | 511 335 | Skalista Małpa (30): wygrana, 26 s |
| archer | 30 | D | Bezduszna Eun-Jung (26) | 1800 | 2 | 0 | 4 418 680 | 511 988 | 0 | 511 988 | Skalista Małpa (30): wygrana, 16 s |
| archer | 50 | A | Bezduszna Jin-Hee (31) | 495 | 7 | 1 | 1 571 780 | 122 637 | 0 | 122 637 | Wódz Orków (50): wygrana, 190 s |
| archer | 50 | B | Bezduszna Jin-Hee (31) | 1127 | 3 | 0 | 2 532 110 | 141 288 | 61 | 98 588 | Wódz Orków (50): wygrana, 72 s |
| archer | 50 | C | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 2 532 110 | 141 585 | 19 | 128 285 | Wódz Orków (50): wygrana, 25 s |
| archer | 50 | D | Bezduszna Jin-Hee (31) | 1890 | 2 | 0 | 2 532 110 | 141 213 | 0 | 141 213 | Wódz Orków (50): wygrana, 18 s |
| archer | 75 | A | Best. Człowiek Skorpion (60) | 97 | 37 | 0 | 495 152 | 65 050 | 0 | 65 050 | Król Demonów (75): wygrana, 182 s |
| archer | 75 | B | Best. Człowiek Skorpion (60) | 529 | 7 | 0 | 3 336 004 | 361 511 | 78 | 306 911 | Król Demonów (75): wygrana, 70 s |
| archer | 75 | C | Pustynny Zawadiaka (68) | 613 | 6 | 0 | 8 163 456 | 589 273 | 0 | 589 273 | Król Demonów (75): wygrana, 37 s |
| archer | 75 | D | Pustynny Zawadiaka (68) | 803 | 4 | 0 | 11 432 666 | 772 755 | 0 | 772 755 | Król Demonów (75): wygrana, 27 s |
| archer | 90 | A | Podziemny Lod. Człowiek (83) | 13 | 277 | 6 | 123 264 | 15 018 | 0 | 15 018 | Generał Huashin (90): wygrana, 304 s |
| archer | 90 | B | Podziemny Lod. Człowiek (83) | 205 | 18 | 0 | 2 050 090 | 229 087 | 69 | 180 787 | Generał Huashin (90): porażka, 172 s |
| archer | 90 | C | Podziemny Lod. Człowiek (83) | 529 | 7 | 0 | 5 574 732 | 594 678 | 0 | 594 678 | Generał Huashin (90): wygrana, 121 s |
| archer | 90 | D | Łowca Setaou (89) | 845 | 4 | 0 | 7 768 750 | 737 104 | 0 | 737 104 | Generał Huashin (90): wygrana, 159 s |
| archer | 105 | A | Gnoll Wojownik (95) | 54 | 67 | 4 | 82 298 | 12 736 | 0 | 12 736 | Główny Gnoll Strażnik (105): porażka, 162 s |
| archer | 105 | B | Łowca Setaou (89) | 276 | 13 | 0 | 2 157 062 | 234 558 | 67 | 187 658 | Główny Gnoll Strażnik (105): wygrana, 176 s |
| archer | 105 | C | Łowca Setaou (89) | 697 | 5 | 0 | 5 741 044 | 597 665 | 0 | 597 665 | Główny Gnoll Strażnik (105): porażka, 164 s |
| archer | 105 | D | Łowca Setaou (89) | 850 | 4 | 0 | 7 804 810 | 736 189 | 0 | 736 189 | Główny Gnoll Strażnik (105): wygrana, 193 s |
| archer | 120 | A | Frost Golem (103) | 12 | 300 | 2 | 41 920 | 5790 | 0 | 5790 | — |
| archer | 120 | B | Frost Golem (103) | 135 | 27 | 0 | 443 045 | 66 247 | 75 | 13 747 | — |
| archer | 120 | C | Frost Golem (103) | 360 | 10 | 0 | 1 857 280 | 181 571 | 1 | 180 871 | — |
| archer | 120 | D | Frost Golem (103) | 439 | 8 | 0 | 2 108 105 | 218 604 | 0 | 218 604 | — |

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

## Załącznik F — pełna progresja 1–120

- **S1** — Automatyczne polowanie (drop zakładany z opóźnieniem 10 poz., bez ulepszeń i systemów)
- **S2** — Misje i systemy poboczne (misje, Biolog +10 poz., Boczuś od 40, alchemia Szlifowana od 50 / Rzadka od 80, ulepszenia do +3)
- **S3** — Farmienie i wyposażenie (opóźnienie 5 poz., +7 od 40 / +9 od 75, kamienie +3 od 50 / +4 od 90, alchemia Rzadka od 60 / Antyczna od 90)
- **S4** — Wszystkie systemy (S3 + misje, Biolog +5 poz., alchemia od 30 do Legendarnej od 100, Boczuś od 30, Mini Azrael od 90)

| Scen. | Spec | → 30 | → 50 | → 75 | → 90 | → 105 | → 120 | Wydane Yang (ulepszanie) | Saldo Yang na końcu | Poziomy z ulepszeniem poniżej celu (brak Yang) |
|---|---|---|---|---|---|---|---|---|---|---|
| S1 | body | 10 | 19 | 32 | 69 | 151 | 327 | 0 | 17 391 622 | 0 |
| S1 | mental | 11 | 20 | 36 | 76 | 166 | 358 | 0 | 16 502 180 | 0 |
| S1 | weapon | 11 | 20 | 44 | 135 | 359 | 746 | 0 | 15 214 554 | 0 |
| S1 | black-magic | 14 | 24 | 38 | 102 | 302 | 547 | 0 | 37 051 543 | 0 |
| S1 | dragon | 9.5 | 17 | 31 | 85 | 242 | 510 | 0 | 40 166 938 | 0 |
| S1 | healer | 10 | 18 | 32 | 87 | 248 | 525 | 0 | 41 539 639 | 0 |
| S1 | blade | 10 | 19 | 35 | 81 | 205 | 486 | 0 | 17 956 552 | 0 |
| S1 | archer | 10 | 19 | 32 | 67 | 132 | 358 | 0 | 26 806 236 | 0 |
| S2 | body | 6.9 | 13 | 18 | 34 | 60 | 115 | 873 497 | 36 281 545 | 17 (1–17) |
| S2 | mental | 7.3 | 13 | 20 | 36 | 63 | 120 | 867 247 | 35 347 857 | 17 (1–17) |
| S2 | weapon | 7.3 | 13 | 22 | 50 | 108 | 243 | 873 497 | 42 717 574 | 17 (1–17) |
| S2 | black-magic | 10 | 17 | 24 | 49 | 93 | 212 | 856 944 | 41 631 245 | 18 (1–18) |
| S2 | dragon | 6.0 | 11 | 19 | 45 | 92 | 212 | 867 247 | 40 221 837 | 17 (1–17) |
| S2 | healer | 6.5 | 12 | 20 | 46 | 91 | 208 | 879 747 | 41 409 576 | 17 (1–17) |
| S2 | blade | 7.0 | 13 | 19 | 37 | 68 | 133 | 873 497 | 35 392 868 | 17 (1–17) |
| S2 | archer | 6.8 | 13 | 18 | 33 | 58 | 135 | 879 747 | 38 207 996 | 16 (1–16) |
| S3 | body | 9.6 | 18 | 27 | 42 | 70 | 134 | 20 871 445 | 21 364 278 | 77 (1–98) |
| S3 | mental | 9.9 | 19 | 29 | 45 | 74 | 140 | 21 255 830 | 20 936 476 | 77 (1–98) |
| S3 | weapon | 10 | 19 | 32 | 62 | 129 | 291 | 21 473 647 | 26 029 512 | 74 (1–96) |
| S3 | black-magic | 12 | 21 | 31 | 55 | 107 | 254 | 21 185 473 | 27 324 744 | 75 (1–96) |
| S3 | dragon | 8.5 | 16 | 27 | 53 | 102 | 231 | 21 427 933 | 26 475 353 | 75 (1–96) |
| S3 | healer | 9.1 | 17 | 27 | 54 | 103 | 234 | 21 577 774 | 26 606 036 | 73 (1–95) |
| S3 | blade | 9.7 | 19 | 29 | 47 | 80 | 146 | 21 196 862 | 20 311 860 | 76 (1–97) |
| S3 | archer | 9.1 | 17 | 25 | 42 | 68 | 171 | 21 212 913 | 24 123 233 | 75 (1–97) |
| S4 | body | 6.7 | 11 | 16 | 29 | 51 | 93 | 19 892 646 | 21 884 680 | 79 (1–98) |
| S4 | mental | 7.1 | 12 | 16 | 30 | 52 | 98 | 20 214 516 | 22 416 203 | 79 (1–98) |
| S4 | weapon | 7.1 | 12 | 18 | 42 | 85 | 181 | 19 844 218 | 25 111 925 | 78 (1–97) |
| S4 | black-magic | 8.6 | 13 | 20 | 41 | 71 | 137 | 20 368 723 | 20 866 770 | 78 (1–97) |
| S4 | dragon | 5.9 | 10 | 17 | 38 | 72 | 138 | 19 919 218 | 20 615 421 | 78 (1–97) |
| S4 | healer | 6.3 | 11 | 17 | 38 | 71 | 136 | 20 386 138 | 20 551 786 | 78 (1–97) |
| S4 | blade | 6.9 | 11 | 17 | 33 | 57 | 110 | 20 329 337 | 21 730 810 | 79 (1–98) |
| S4 | archer | 6.5 | 11 | 15 | 30 | 48 | 83 | 20 014 685 | 18 831 095 | 79 (1–98) |

Udział EXP z misji i osiągnięć (S2/S4) oraz godziny w przedziałach (mediana 8 specjalizacji):

| Scen. | 1–30 | 30–50 | 50–75 | 75–90 | 90–105 | 105–120 | EXP z misji 1–53 (% kosztu) |
|---|---|---|---|---|---|---|---|
| S1 | 10 | 9.0 | 14 | 54 | 157 | 268 | 0.0% |
| S2 | 7.0 | 6.0 | 7.5 | 25 | 44 | 117 | 36.6% |
| S3 | 9.7 | 9.0 | 9.8 | 24 | 49 | 129 | 0.0% |
| S4 | 6.9 | 4.5 | 6.2 | 21 | 30 | 65 | 36.6% |

Kontrola kalibracji (`--scenarios K0,K1,K2 --specs body,healer`):

| Scen. | Spec | → 30 | → 50 | → 75 | → 90 | → 105 | → 120 | Wydane Yang (ulepszanie) | Saldo Yang na końcu | Poziomy z ulepszeniem poniżej celu (brak Yang) |
|---|---|---|---|---|---|---|---|---|---|---|
| K0 | body | 8.4 | 15 | 54 | 194 | 643 | 1589 | 0 | 54 941 507 | 0 |
| K0 | healer | 8.7 | 16 | 67 | 327 | 1143 | 2546 | 0 | 93 246 168 | 0 |
| K1 | body | 8.3 | 15 | 48 | 168 | 509 | 1201 | 0 | 54 100 832 | 0 |
| K1 | healer | 8.4 | 15 | 58 | 251 | 833 | 1913 | 0 | 87 523 722 | 0 |
| K2 | body | 7.1 | 13 | 24 | 60 | 142 | 317 | 0 | 16 557 213 | 0 |
| K2 | healer | 6.7 | 12 | 23 | 74 | 235 | 512 | 0 | 35 652 059 | 0 |

## Załącznik G — warianty P1 i P2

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
