# Audyt walki i 8 specjalizacji — grudzień 2026

Gałąź: `claude/combat-specialization-audit`. Zakres: `src/engine/idle.ts` (polowanie, offline, Wieża Demonów), `src/engine/bosses.ts` (bossowie), `src/game/classSkills.ts`, `status.ts`, `specializationRules.ts`, `demonTower.ts`.
Dane źródłowe (`mob_proto`, `item_proto`), krzywa EXP i balans Wieży Demonów **nie zostały zmienione**.

## 1. Architektura walki (stan obecny)

- **Pętla sekundowa.** `simulate(character, seconds, now)` liczy walkę sekunda po sekundzie (limit offline 8 h). Ta sama funkcja obsługuje tick online (co 1 s z `App.tsx`), rozliczenie offline po powrocie i walki w Wieży Demonów (`simulateDemonTowerFight` woła `simulate(…, 1, …)` do pierwszego zabicia).
- **Bossowie** mają osobną pętlę `simulateBossFight` z regułą solo: minimalne obrażenia = PŻ bossa / 180 ciosów (Beran: / 900) i limitem obrażeń bossa 1,2% maks. PŻ gracza na cios co 4 s.
- **Rytm:** gracz atakuje co 2 jednostki zegara (100% szybkości = co 2 s), przeciwnik co 3 s (boss co 4 s), PE +1 co 5 s, odrodzenie 5 s, efekty DoT co 3 s.
- **Umiejętności:** 6 na specjalizację (`SKILLS_BY_SPECIALIZATION`), koszt PE i cooldown z polskiej Wiki. Role: `attack` (obrażenia fizyczne lub magiczne + autorski mnożnik), `heal` (Leczenie szamana), `passive` (stała premia procentowa skalowana punktami 0–17, bez kosztu PE). Rzut zastępuje zwykły cios w danym takcie.
- **Obrażenia:** fizyczne = atak − obrona (+ atak × mnożnik umiejętności), magiczne = atak magiczny × (1 − odporność na magię) × (1 + mnożnik), dalej odporność na broń, bonus rasy (maks. 100%), krytyk ×2. Efekty umiejętności (trucizna, ogień, spowolnienie, ogłuszenie) wynikają z nazwy/opisu umiejętności.
- **Wspólny wybór umiejętności:** nowa funkcja `selectCombatSkill` (polowanie, Wieża i bossowie używają tej samej logiki).

## 2. Osiem specjalizacji

| Klasa | Specjalizacja | Statystyka umiejętności | Umiejętności ataku (typ) | Leczenie | Pasywne |
|---|---|---|---|---|---|
| Wojownik | `body` | STR | Wir Miecza, Szarża (omdlenie), Trzystronne Cięcie, Wola Życia (fiz.) | — | Aura Miecza, Berserk |
| Wojownik | `mental` | STR | Duchowe Uderzenie, Tąpnięcie, Uderzenie Miecza (omdlenie), Walnięcie, Krąg Mieczy (fiz.) | — | Silne Ciało |
| Sura | `weapon` | INT | Uderzenie Palcem, Smoczy Wir (fiz.), Rozproszenie Magii (mag.) | — | Czarowane Ostrze, Czarowana Zbroja, Strach |
| Sura | `black-magic` | INT | Mroczne Uderzenie, Duchowy Cios (spowolnienie), Mroczny Kamień, Ogniste Uderzenie (podpalenie) — mag. | — | Mroczna Ochrona, Ognisty Duch |
| Szaman | `dragon` | INT | Strzelający Smok, Latający Talizman (spowolnienie), Smoczy Skowyt — mag. | — | Błogosławieństwo, Odbicie, Pomoc Smoka |
| Szaman | `healer` | INT | Rzut Piorunem, Burzowy Szpon, Przywołanie Błyskawicy (omdlenie) — mag. | Leczenie | Atak +, Zwinność |
| Ninja | `blade` | DEX | Zasadzka, Szybki Atak, Trująca Chmura, Wirujący Sztylet, Wolno Działająca Trucizna (trucizna) — fiz. | — | Krycie Się |
| Ninja | `archer` | DEX | Powtarzalny Strzał, Deszcz Strzał, Ognista Strzała (podpalenie), Trująca Strzała (trucizna, omdlenie), Iskrzące Uderzenie — fiz. | — | Bezszelestny Chód |

### Stan audytu każdej specjalizacji

Wszystkie 8 specjalizacji przeszło te same testy automatyczne (`src/engine/combat.audit.test.ts`): każda umiejętność ataku i leczenia jest faktycznie używana, cooldown jest respektowany co do sekundy, PE jest pobierane dokładnie w wysokości kosztu, PE nigdy nie spada poniżej zera, a 10 minut offline daje identyczny wynik jak 600 ticków online (zabicia, EXP, Yang, PŻ, PE, PŻ przeciwnika).

- **body / mental / blade / archer (fizyczne):** mechanika poprawna. Umiejętności dają mało (patrz sekcja 5.1), bo PE wystarcza na ok. 15–20 rzutów na godzinę w długiej sesji.
- **weapon:** poprawne. Umiejętności fizyczne skalują się z INT (autorska reguła), a obrażenia bazowe z ataku (STR), więc buduje dwie statystyki naraz — najmniejszy zysk z umiejętności na poziomie 50 (decyzja balansowa, sekcja 5).
- **black-magic / dragon / healer (magiczne):** poprawne. Zwykły cios przy buildzie INT jest słaby, więc tempo zależy prawie wyłącznie od PE (sekcja 5.1).
- **healer — Leczenie:** **było martwe** (0 użyć w długiej sesji na każdym poziomie). Naprawione (sekcja 3, punkt 2).
- **Efekty statusowe:** trucizna i ogień odświeżają czas (bez kumulacji), wygasają co sekundę, trucizna wstrzymuje regenerację przeciwnika; wszystkie efekty przypisane do przeciwnika są czyszczone po zabiciu, a teraz także po śmierci gracza. Ogłuszenie przeciwnika trwa 2 s, spowolnienie wydłuża jego atak o 2 s.

## 3. Wykryte i naprawione błędy

| # | Błąd | Skutek | Naprawa | Test regresyjny |
|---|---|---|---|---|
| 1 | Zegar ataku był zerowany po każdym ciosie zamiast odejmować interwał (`simulate` i `simulateBossFight`). | Premia szybkości ataku poniżej +100% (Biolog) **nie dawała nic**: przy +50% postać nadal biła co 2 s. Ranking celów zakładał, że premia działa. | Zachowanie reszty zegara (z limitem 1 cios/s). | „szybkość ataku” (3 testy, w tym boss i zgodność z rankingiem) |
| 2 | Tańsze ataki szamana zużywały każdą regenerację PE, a Leczenie było ostatnie w kolejce. | **Leczenie nie rzucało się nigdy** w długiej sesji (0/h na wszystkich poziomach). | `selectCombatSkill`: Leczenie ma pierwszeństwo przy PŻ < 80%, a ataki zostawiają rezerwę PE na jego koszt, jeśli postać zna Leczenie. Wynik: 14 leczeń/h od poziomu 75. | „Leczenie szamana” (3 testy) |
| 3 | Po śmierci gracza przeciwnik zachowywał utracone PŻ, a w czasie 5-sekundowego odrodzenia nie regenerował się. | Śmierć działała jak darmowe pełne leczenie: postać „przebijała się” przez cele, których nie mogła pokonać. Przykład: wojownik poz. 10 zabijał 60 celów +5 poziomów na godzinę, umierając 84 razy; po naprawie 0. | Przy śmierci gracza przeciwnik odzyskuje pełne PŻ i traci efekty (jak w Metin2). **Wieża Demonów zachowuje stare zachowanie** (opcja `keepEnemyHpOnPlayerDeath`), bo jej balans jest zatwierdzony — patrz decyzja D3. | „śmierć gracza” |
| 4 | Postać z 0 PŻ poza odrodzeniem (np. boss zabity odbiciem w tym samym ciosie, który zabił gracza) walczyła dalej. | Walka z 0 PŻ aż do kolejnego trafienia. | Taka postać rozpoczyna zwykłe odrodzenie. | „postać z 0 PŻ…” |
| 5 | Walka z bossem bez rozstrzygnięcia: 94 ze 152 bossów z kompletnymi danymi walki regeneruje się szybciej niż minimalne obrażenia solo (PŻ/180 na cios). | Postać, która przeżywa, ale nie przebija regeneracji, **utykała na zawsze**: brak polowania, wypraw i Wieży, także przez 8 h offline. Nie było przycisku przerwania. | Nowa funkcja `retreatFromBossFight` i przycisk „Wycofaj się (bez nagrody)” w karcie walki. Bez nagrody i bez cooldownu bossa. Automatyczny limit czasu walki to decyzja D2. | „walka z bossem bez rozstrzygnięcia” |
| 6 | Po zakończeniu walki z bossem (wygrana lub porażka) znacznik czasu przeskakiwał na „teraz”. | Offline: boss pokonany po 5 minutach z 8 h → **pozostałe 7 h 55 min przepadało** (bez polowania i regeneracji PE). | Znacznik ustawiany na sekundę zakończenia walki; resztę rozlicza `simulate()` w kolejnym ticku. | „po szybkim zwycięstwie offline…” |
| 7 | `simulateBossFight` modyfikował przekazany zapis (`combatState.mpRegenClock`, `skillClocks`). | Ryzyko podwójnego naliczenia przy ponowieniu aktualizacji stanu. | Kopiowanie zagnieżdżonych obiektów. | „nie modyfikuje zapisu…” |
| 8 | Każdy tick gubił niepełną sekundę (`lastSimulatedAt = now`). | Przy interwale co 1,6 s (dławienie timerów w Safari) ok. 37% czasu online przepadało; przy wcześniejszym wywołaniu interwału — cała sekunda. | `nextSimulationWatermark` zachowuje resztę (< 1 s); limit offline nadal przeskakuje do „teraz”. | „znacznik czasu symulacji” |
| 9 | Przedmioty czasowe wygasające w trakcie okna offline były usuwane na jego początku. | Kostium wygasający za 5 min z 8 h nie działał przez całą sesję offline (online działał do wygaśnięcia). Krytyk i ogłuszenie z ekwipunku liczono według zegara urządzenia, nie czasu symulacji. | Wygasanie w sekundzie wygaśnięcia; krytyk/ogłuszenie z premii liczonych dla czasu symulacji. | „przedmioty czasowe offline” |
| 10 | Przebicie obrony losowane i ogłaszane także dla ciosów magicznych (które i tak ignorują obronę). | Mylący wpis „Przebicie obrony” w dzienniku. | Przebicie tylko dla ciosów fizycznych (mob i boss). | „przebicie przy umiejętnościach magicznych” |
| 11 | Rekordy-zaślepki z `mob_proto` („????”, „NoNAme”, 200 rekordów) trafiały do poleceń polowania i zleceń łowieckich. | Na poziomach 75–90 najlepszym „polecanym” celem był „????”. | `isMobNameUsable` (ta sama reguła co dla bossów) w `rankHuntTargets` i `buildHuntContracts`. Katalog/bestiariusz bez zmian. | „cele z nazwami-zaślepkami” |
| 12 | Ranking celów uznawał umiejętność za odblokowaną po samych księgach, symulacja wymaga punktu podstawowego. | Rozbieżność szacunku z walką. | Ten sam warunek (`basicPoints > 0`). | (pokryty testami rankingu) |

Zgodność zapisów: nie dodano pól zapisu. Ułamkowy `playerClock` był już akceptowany przez `normalizeCharacter`; stary zapis z dużym zegarem ataku nie daje serii ciosów (test „zgodność starych zapisów”).

## 4. Testy i wyniki

- Nowy plik `src/engine/combat.audit.test.ts`: 32 testy (w tym po 2 testy na każdą z 8 specjalizacji: spójność online/offline oraz cooldowny i koszty PE).
- Lokalnie (bez dostępu do npm; Vitest uruchamiany przez `tsx` z minimalnym zamiennikiem API): **682/682 testów Vitest przechodzi**, type-check plików silnika bez błędów. Autorytetem jest CI GitHub (`Build and type-check`).
- Wydajność: 8 h offline dla postaci poz. 75 — ok. 0,3 s na komputerze, bez zmian względem `main`.

## 5. Symulacje (postać referencyjna bez ekwipunku)

Narzędzie: `npx tsx scripts/combat-audit.ts` (deterministyczny RNG). Postać: statystyka główna do 90, potem VIT; punkty umiejętności po 17 na kolejne ataki/Leczenie, potem pasywne; bez ekwipunku, alchemii i ulepszeń. Cel: najlepszy bezpieczny cel z `rankHuntTargets` w zakresie ±10 poziomów; „Cel +5” — najlepszy potwór 4–6 poziomów wyżej; „Odp. mag.” — potwór z najwyższą odpornością na magię w zakresie ±5; boss — najbliższy poziomem. Kolumny „PE pełne/puste” to godzina rozpoczęta z pełną pulą PE oraz z pustą (stan ustalony długiej sesji). Wyniki po naprawach:

| Spec | Poz. | Cel (poz.) | Zab./h PE pełne | Zab./h PE puste | Zab./h bez skilli | Skille: zysk pełne / puste | Rzuty/h pełne / puste | Leczenia/h | Śmierci/h | Cel +5: zab./h, śm./h | Odp. mag. (%): zab./h | Boss (poz.): wynik, czas |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| body | 10 | Biały Tygrys (5) | 518 | 517 | 512 | 1% / 1% | 17 / 13 | 0 | 21 | 0, 87 | 10%: 129 | Metin Walki (10): wygrana, 884 s |
| body | 30 | Bezduszna Eun-Jung (26) | 886 | 885 | 882 | 0% / 0% | 18 / 13 | 0 | 34 | 3, 72 | 15%: 109 | Skalista Małpa (30): porażka, 325 s |
| body | 50 | Skorpion Łucznik (47) | 113 | 113 | 104 | 9% / 9% | 23 / 16 | 0 | 15 | 0, 10 | 15%: 94 | Wódz Orków (50): brak rozstrzygnięcia, 3600 s |
| body | 75 | Juk-Mok (67) | 84 | 81 | 72 | 17% / 13% | 25 / 15 | 0 | 7 | 1, 12 | 50%: 74 | Król Demonów (75): brak rozstrzygnięcia, 3600 s |
| body | 90 | Podziemny Lod. Człowiek (83) | 11 | 9 | 9 | 22% / 0% | 26 / 15 | 0 | 9 | 0, 17 | 40%: 0 | Generał Huashin (90): porażka, 162 s |
| body | 120 | Frost Golem (103) | 14 | 14 | 7 | 100% / 100% | 29 / 15 | 0 | 7 | — | — | — |
| mental | 10 | Biały Tygrys (5) | 486 | 486 | 481 | 1% / 1% | 14 / 11 | 0 | 16 | 0, 81 | 10%: 124 | Metin Walki (10): wygrana, 894 s |
| mental | 30 | Bezduszna Eun-Jung (26) | 887 | 885 | 882 | 1% / 0% | 18 / 13 | 0 | 34 | 6, 68 | 15%: 111 | Skalista Małpa (30): porażka, 325 s |
| mental | 50 | Skorpion Łucznik (47) | 112 | 115 | 108 | 4% / 6% | 22 / 15 | 0 | 12 | 0, 9 | 15%: 89 | Wódz Orków (50): brak rozstrzygnięcia, 3600 s |
| mental | 75 | Juk-Mok (67) | 79 | 73 | 70 | 13% / 4% | 24 / 15 | 0 | 6 | 1, 12 | 50%: 70 | Król Demonów (75): brak rozstrzygnięcia, 3600 s |
| mental | 90 | Podziemny Lod. Człowiek (83) | 9 | 8 | 8 | 13% / 0% | 25 / 15 | 0 | 8 | 0, 16 | 40%: 0 | Generał Huashin (90): porażka, 261 s |
| mental | 120 | Frost Golem (103) | 12 | 10 | 8 | 50% / 25% | 28 / 15 | 0 | 3 | — | — | — |
| weapon | 10 | Biały Tygrys (5) | 515 | 516 | 506 | 2% / 2% | 26 / 20 | 0 | 27 | 0, 103 | 10%: 114 | Metin Walki (10): wygrana, 876 s |
| weapon | 30 | Bezduszna Eun-Jung (26) | 870 | 872 | 872 | 0% / 0% | 30 / 21 | 0 | 39 | 0, 81 | 15%: 85 | Skalista Małpa (30): porażka, 325 s |
| weapon | 50 | Skorpion Łucznik (47) | 113 | 108 | 109 | 4% / -1% | 31 / 20 | 0 | 12 | 0, 11 | 15%: 89 | Wódz Orków (50): brak rozstrzygnięcia, 3600 s |
| weapon | 75 | Juk-Mok (67) | 79 | 78 | 72 | 10% / 8% | 33 / 19 | 0 | 7 | 1, 12 | 50%: 71 | Król Demonów (75): brak rozstrzygnięcia, 3600 s |
| weapon | 90 | Podziemny Lod. Człowiek (83) | 12 | 13 | 9 | 33% / 44% | 35 / 19 | 0 | 7 | 0, 15 | 40%: 0 | Generał Huashin (90): porażka, 263 s |
| weapon | 120 | Frost Golem (103) | 13 | 12 | 7 | 86% / 71% | 39 / 19 | 0 | 3 | — | — | — |
| black-magic | 10 | Biały Tygrys (5) | 211 | 192 | 180 | 17% / 7% | 41 / 19 | 0 | 36 | 1, 94 | 10%: 7 | Metin Walki (10): wygrana, 806 s |
| black-magic | 30 | Bezduszna Eun-Jung (26) | 339 | 302 | 292 | 16% / 3% | 70 / 20 | 0 | 0 | 12, 76 | 15%: 23 | Skalista Małpa (30): wygrana, 80 s |
| black-magic | 50 | Silny Skorpion Łucznik (47) | 53 | 31 | 18 | 194% / 72% | 63 / 19 | 0 | 22 | 2, 10 | 15%: 33 | Wódz Orków (50): wygrana, 190 s |
| black-magic | 75 | Duch Drzewa (65) | 52 | 38 | 30 | 73% / 27% | 62 / 19 | 0 | 0 | 4, 12 | 50%: 8 | Król Demonów (75): brak rozstrzygnięcia, 3600 s |
| black-magic | 90 | Frost Crystal (97) | 16 | 6 | 1 | 1500% / 500% | 64 / 19 | 0 | 2 | 0, 16 | 40%: 0 | Generał Huashin (90): porażka, 143 s |
| black-magic | 120 | Ember Flame Chieftain (107) | 0 | 0 | 0 | — / — | 66 / 19 | 0 | 29 | — | — | — |
| dragon | 10 | Biały Tygrys (5) | 460 | 458 | 453 | 2% / 1% | 26 / 12 | 0 | 23 | 4, 87 | 10%: 93 | Metin Walki (10): wygrana, 846 s |
| dragon | 30 | Bezduszna Eun-Jung (26) | 819 | 790 | 792 | 3% / 0% | 62 / 20 | 0 | 0 | 15, 71 | 15%: 103 | Skalista Małpa (30): wygrana, 66 s |
| dragon | 50 | Skorpion Łucznik (47) | 114 | 96 | 93 | 23% / 3% | 62 / 19 | 0 | 14 | 2, 10 | 15%: 88 | Wódz Orków (50): wygrana, 114 s |
| dragon | 75 | Juk-Mok (67) | 75 | 64 | 58 | 29% / 10% | 65 / 18 | 0 | 5 | 6, 10 | 50%: 66 | Król Demonów (75): brak rozstrzygnięcia, 3600 s |
| dragon | 90 | Podziemny Lod. Człowiek (83) | 14 | 6 | 3 | 367% / 100% | 66 / 18 | 0 | 6 | 0, 14 | 40%: 0 | Generał Huashin (90): porażka, 157 s |
| dragon | 120 | Frost Golem (103) | 15 | 10 | 6 | 150% / 67% | 69 / 18 | 0 | 3 | — | — | — |
| healer | 10 | Biały Tygrys (5) | 459 | 452 | 446 | 3% / 1% | 42 / 20 | 0 | 17 | 4, 81 | 10%: 98 | Metin Walki (10): wygrana, 800 s |
| healer | 30 | Bezduszna Eun-Jung (26) | 807 | 779 | 770 | 5% / 1% | 69 / 20 | 0 | 0 | 18, 64 | 15%: 108 | Skalista Małpa (30): wygrana, 74 s |
| healer | 50 | Skorpion Łucznik (47) | 113 | 94 | 92 | 23% / 2% | 67 / 19 | 0 | 13 | 2, 9 | 15%: 91 | Wódz Orków (50): wygrana, 148 s |
| healer | 75 | Juk-Mok (67) | 73 | 60 | 55 | 33% / 9% | 64 / 14 | 14 | 4 | 5, 8 | 50%: 61 | Król Demonów (75): brak rozstrzygnięcia, 3600 s |
| healer | 90 | Podziemny Lod. Człowiek (83) | 14 | 7 | 2 | 600% / 250% | 65 / 14 | 14 | 5 | 0, 13 | 40%: 0 | Generał Huashin (90): porażka, 354 s |
| healer | 120 | Frost Golem (103) | 14 | 9 | 5 | 180% / 80% | 69 / 14 | 14 | 2 | — | — | — |
| blade | 10 | Biały Tygrys (5) | 546 | 553 | 543 | 1% / 2% | 20 / 15 | 0 | 24 | 0, 103 | 10%: 120 | Metin Walki (10): wygrana, 876 s |
| blade | 30 | Bezduszna Eun-Jung (26) | 882 | 884 | 877 | 1% / 1% | 22 / 16 | 0 | 37 | 5, 76 | 15%: 113 | Skalista Małpa (30): porażka, 309 s |
| blade | 50 | Skorpion Łucznik (47) | 119 | 114 | 106 | 12% / 8% | 24 / 15 | 0 | 13 | 0, 11 | 15%: 95 | Wódz Orków (50): brak rozstrzygnięcia, 3600 s |
| blade | 75 | Juk-Mok (67) | 83 | 76 | 73 | 14% / 4% | 26 / 15 | 0 | 5 | 2, 12 | 50%: 75 | Król Demonów (75): brak rozstrzygnięcia, 3600 s |
| blade | 90 | Podziemny Lod. Człowiek (83) | 12 | 9 | 9 | 33% / 0% | 28 / 15 | 0 | 9 | 0, 12 | 40%: 0 | Generał Huashin (90): porażka, 259 s |
| blade | 120 | Frost Golem (103) | 15 | 14 | 7 | 114% / 100% | 30 / 15 | 0 | 7 | — | — | — |
| archer | 10 | Biały Tygrys (5) | 547 | 547 | 543 | 1% / 1% | 20 / 16 | 0 | 24 | 0, 103 | 10%: 115 | Metin Walki (10): wygrana, 874 s |
| archer | 30 | Bezduszna Eun-Jung (26) | 889 | 879 | 877 | 1% / 0% | 28 / 21 | 0 | 36 | 4, 76 | 15%: 111 | Skalista Małpa (30): porażka, 309 s |
| archer | 50 | Skorpion Łucznik (47) | 117 | 115 | 108 | 8% / 6% | 29 / 20 | 0 | 15 | 0, 11 | 15%: 98 | Wódz Orków (50): brak rozstrzygnięcia, 3600 s |
| archer | 75 | Juk-Mok (67) | 80 | 77 | 73 | 10% / 5% | 31 / 19 | 0 | 5 | 2, 12 | 50%: 77 | Król Demonów (75): brak rozstrzygnięcia, 3600 s |
| archer | 90 | Podziemny Lod. Człowiek (83) | 11 | 9 | 9 | 22% / 0% | 33 / 19 | 0 | 9 | 0, 12 | 40%: 0 | Generał Huashin (90): porażka, 452 s |
| archer | 120 | Frost Golem (103) | 12 | 10 | 7 | 71% / 43% | 33 / 20 | 0 | 6 | — | — | — |

### 5.1. Potwierdzone problemy balansu (bez zmian w kodzie)

1. **PE ogranicza umiejętności do ok. 15–20 rzutów na godzinę.** Regeneracja to stałe +1 PE co 5 s (720 PE/h) dla każdej postaci i poziomu, a umiejętności kosztują 37–318 PE. W długiej sesji umiejętności dodają postaciom fizycznym 0–13% tempa do poziomu 75; buildy INT (black-magic, dragon, healer) zależą od PE prawie całkowicie. Przykład poz. 50, pusta pula: body 113 zabić/h, black-magic 31/h.
2. **Brak regeneracji PŻ poza leczeniem.** Postać referencyjna ginie 5–39 razy na godzinę na swoim najlepszym celu (na niskich poziomach ok. co 25 zabić). Śmierć kosztuje tylko 5 s.
3. **Bossowie a klasy fizyczne.** Od poziomu 30 postać fizyczna bez ekwipunku nie pokonuje bossa na swoim poziomie (regeneracja > minimalne obrażenia), a klasy magiczne wygrywają w 1–3 minuty dzięki puli PE. Na poziomie 75 nikt, na 90 wszyscy giną (limit 1,2% PŻ na cios co 4 s zabija w ok. 5,5 min, a minimalne obrażenia potrzebują 6 min). To nie omija mechanik klas — wynika z dwóch autorskich reguł (próg 180 ciosów i regeneracja z `mob_proto`), które się wykluczają.
4. **Poziomy 90–120 bez ekwipunku:** 2–16 zabić/h. Zgodne z założeniem właściciela („od 75 wymagany porządny ekwipunek”), potwierdza, że ekwipunek, alchemia i ulepszenia są niezbędne. Najwyższy poziom zwykłego potwora w danych to 107.

## 6. Decyzje dla właściciela (konkretne propozycje)

**D1. Regeneracja PE.** Przetestowano trzy warianty (pusta pula, zabicia/h, poz. 50 / 75):

| Wariant | body | blade | weapon | black-magic | dragon | healer |
|---|---|---|---|---|---|---|
| Obecnie: +1 PE / 5 s | 113 / 81 | 114 / 76 | 108 / 78 | 31 / 38 | 96 / 64 | 94 / 60 |
| A: 1% maks. PE / 5 s | 128 / 91 | 121 / 94 | 113 / 87 | 213 / 223 | 196 / 154 | 210 / 154 |
| B: 2% maks. PE / 5 s | 136 / 124 | 135 / 123 | 120 / 101 | 377 / 308 | 350 / 244 | 387 / 258 |
| **C: 1 + poziom/10 PE / 5 s** | 140 / 115 | 137 / 114 | 118 / 97 | 71 / 85 | 124 / 97 | 120 / 87 |

Rekomendacja: **wariant C** — wyrównuje specjalizacje (warianty A i B premiują buildy INT 2–3-krotnie). Uwaga: przyspiesza wszystkie postacie (od poz. 50 o ok. 20–45% dla klas fizycznych i ok. 30–130% dla magicznych), więc po wdrożeniu trzeba ponownie skalibrować krzywą EXP (`expCurve.ts` była liczona przy +1 PE / 5 s).

**D2. Limit czasu walki z bossem.** Propozycja: walka bez zwycięstwa kończy się automatycznie po 15 minutach jak porażka (bez nagrody, bez cooldownu). Teraz jest tylko ręczny przycisk „Wycofaj się”, więc pat w trybie offline nadal zjada do 8 h.

**D3. Śmierć gracza w Wieży Demonów.** W Wieży przeciwnik nadal nie odzyskuje PŻ po śmierci gracza (a regeneracja jest tam wyłączona z decyzji z 15.12), więc słaba postać przechodzi piętra, ginąc wielokrotnie w ciągu 30 minut symulacji. Propozycja: śmierć gracza kończy walkę w Wieży porażką (postęp piętra bez zmian). Zmiana jednej opcji w `demonTower.ts`.

**D4. Bossowie z regeneracją.** Wybór jednego: (a) minimalne obrażenia solo liczone po odjęciu regeneracji, aby gwarancja „ok. 6 minut” znów obowiązywała; (b) zostawić — bossy z regeneracją jako cel dla postaci z ekwipunkiem lub trucizną (trucizna wstrzymuje regenerację). Rekomendacja: (a) tylko dla regeneracji, bez zmiany odporności bossów.

**D5. Regeneracja PŻ poza walką.** Propozycja: +1% maks. PŻ co 5 s, gdy postać nie otrzymała obrażeń przez 5 s. Zmniejszy liczbę śmierci; wpływa na tempo, więc do decyzji razem z D1.

## 7. Wskazówki na przyszłość

- Każda zmiana pętli walki powinna przejść test „10 minut offline = 600 ticków online” dla wszystkich specjalizacji (`combat.audit.test.ts`).
- Raport `scripts/combat-audit.ts` uruchamiać przed i po każdej decyzji balansowej (D1–D5) i dopisywać wyniki do tego dokumentu.
- Do rozważenia technicznie: wyciągnięcie wspólnego „rozstrzygnięcia ciosu” z `simulate` i `simulateBossFight` (dziś zsynchronizowane przez `selectCombatSkill` i testy, ale wzory obrażeń są nadal zduplikowane).
- Skalowanie kosztu PE z poziomem umiejętności (dziś stały koszt z Wiki) i mistrzostwa M/G/P wymagają danych źródłowych przed implementacją.


## 8. Decyzje właściciela z 18.12.2026 — wdrożenie

| Decyzja | Wynik | Wdrożenie |
|---|---|---|
| D1 regeneracja PE | bez zmian | — (zamiast tego mikstury PE, Y1) |
| D2 limit walki z bossem | bez zmian | — (pozostaje przycisk „Wycofaj się”) |
| D3 śmierć w Wieży | **kończy walkę** | `simulateDemonTowerFight` zwraca porażkę (`defeated: true`): postęp piętra bez zmian, odrodzenie 5 s, zużyte PE i mikstury przepadają. |
| D4 bossowie z regeneracją | **tak** | Cios w bossa nie jest słabszy niż `PŻ/180 + regeneracja na cios` (`bossRegenPerHit`). Silniejsze ciosy nie dostają premii; bossy bez regeneracji bez zmian. |
| D5 regeneracja PŻ | **powolna** | +1% maks. PŻ co 10 s (min. 1) w zwykłym polowaniu, na wyprawie i przy wyłączonej walce; nie podczas odrodzenia, walki z bossem ani w Wieży. |

Wyniki po wdrożeniu (postać referencyjna, ten sam boss co w tabeli 5): postacie fizyczne pokonują bossa swojego poziomu w 3,5–6 min (poziomy 10–75), magiczne w 1–2 min; na poziomie 90 część specjalizacji nadal przegrywa przez limit obrażeń bossa (wymaga ekwipunku). Śmierci na najlepszym celu: body poz. 50 15 → 10 /h, poz. 75 7 → 4 /h.
