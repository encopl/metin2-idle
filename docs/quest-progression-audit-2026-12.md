# Stones Chronicles — audyt misji, NPC i progresji (grudzień 2026)

Data: 18.12.2026. Zakres: Saga (30), zadania poboczne (15), kampania (5), Biolog (8), zlecenia łowieckie, przedmioty misji, prowadzenie gracza, mapa progresji, projekt Kamieni Duszy.

Wszystkie wnioski liczbowe pochodzą z testów i symulacji w repozytorium:

- `src/game/questProgression.test.ts`: integralność danych, pełne ścieżki misji, nagrody tylko raz, stare zapisy.
- `src/engine/progression.simulation.test.ts`: deterministyczna symulacja 1 → 75, misja z bossem, sesja offline.
- `src/game/playerGuidance.test.ts`: karta „Co dalej?” i odblokowania.

Dane źródłowe `mob_proto` / `item_proto` / tabele dropu **nie były zmieniane**.

## 1. Lista misji i stan realizacji

### Saga „Kroniki Trzech Imperiów” (30)

| Misja | Poziom | Cel | Uwagi z audytu |
|---|---|---|---|
| 01–02 | 1 | 5 / 7 dowolnych | OK |
| 03, 05 | 2, 4 | Alfa Wilk (4) ×8 / ×10 | OK |
| 04, 07, 09, 13, 14, 17, 19, 20 | 3–28 | dowolni przeciwnicy | OK (liczy każde pokonanie) |
| 06, 08 | 5, 7 | Przeklęty Wilk (8, KNIGHT) | Bez ekwipunku cel bywa za silny przy poz. 5; z bronią +0 OK |
| 10, 11 | 9, 10 | Czerw. Dzik (10) | OK |
| 12 | 12 | Niedźw. Grizzly (15) | OK |
| 15 | 18 | Zaprzys. Żołnierz (18) | OK; po ukończeniu **wybór fabularny** (blokuje sagę do decyzji) |
| 16 | 20 | Zaprzys. Łucznik (20) | OK |
| 18 | 24 | Mi-Jung (23, S_KNIGHT) ×26 | Mini-boss z regeneracją: dla słabej postaci trudny, ostrzeżenie w karcie |
| 21–24 | 30–40 | Lykos / Scrofa / Bera / Tigris (S_KNIGHT), **zbieranie** | Przedmiot (30070, 30004, 30072, 30037) istnieje w item_proto i jest w tabeli dropu celu. Bez ekwipunku Lykos przy poz. 30 jest niepokonany (regeneracja 12%/4 s) |
| 25, 26, 28 | 43–49 | Pająki / Skorpiony | OK z ekwipunkiem; bez ekwipunku zbyt silne |
| 27 | 47 | Elit. Ork (34) ×45 | OK |
| **29** | 50 | **Wódz Orków (BOSS) ×50** | **Patrz problem P1** |
| 30 | 50 | Ezot. Wojownik Arahan (41) ×60 | OK, ale dostępna dopiero po 29 |

Wynik: wszystkie 30 misji da się ukończyć (test dla każdego z trzech wyborów fabularnych, nagroda dokładnie raz za każdą misję).

### Zadania poboczne (15)

12 zwykłych w czterech łańcuchach + 3 tajne (po jednym na wybór z misji 15). Przy jednym przejściu gracz ukończy **13 z 15** (tajne wykluczają się wzajemnie). To jest zamierzone, a nie błąd. Test potwierdza, że wszystkie 15 jest osiągalnych w trzech różnych przejściach.

- `side-09` (Wódz Orków ×1): cel-boss, jak P1, ale tylko 1 zwycięstwo.
- `side-05`, `side-secret-reveal` (Mi-Jung ×1): mini-boss, wymaga ekwipunku.
- Zadania poboczne są **sekwencyjne** (jedno aktywne). Aktywne `side-09` wstrzymuje `side-12` do pokonania bossa.

### Kampania (5)

Prolog (1), I (5), II (15), III (30), IV (50). Liczy każde pokonanie przy wymaganym poziomie. Poniżej poziomu kolejnego rozdziału postęp nie rośnie (test). Każda nagroda trafia do gracza tylko raz.

### Biolog (8)

Łańcuch 30 → 90, każde badanie wymaga poprzedniego. Test przechodzi cały łańcuch: stałe premie i szkatułki są przyznawane dokładnie raz, a ponowne oddanie jest odrzucane. Wszystkie VNUM-y przedmiotów, przedmiotów końcowych i nagród istnieją w item_proto. Źródła z Wiki istnieją w mob_proto.

### Zlecenia łowieckie

Kontrakty obejmują potwory od poz. −8 do +4 względem postaci i nigdy nie dotyczą bossów (test dla poziomów 1–105). Za 10 pokonań gracz dostaje 4 × EXP potwora. Kontrakt można powtórzyć raz na próg 10 poziomów. Nagroda trafia do gracza tylko raz (test).

## 2. Wykryte problemy

| # | Problem | Waga | Status |
|---|---|---|---|
| B1 | Aktywna misja sagi lub poboczna, której nie ma w katalogu (albo która jest już ukończona), blokowała łańcuch na zawsze: nie dało się jej ukończyć ani przyjąć kolejnej. | Wysoka (stare zapisy) | **Naprawione** |
| B2 | Biolog: nagroda nie-stackowalna (gdy `item_proto` nie był jeszcze wczytany, np. offline) dostawała pusty `id`. Kolejne oddanie kończyło się błędem walidacji, a eksportu nie dało się zaimportować. | Średnia | **Naprawione** |
| B3 | Przyjęcie misji 29 / `side-09` ustawiało Wodza Orków jako zwykły cel polowania. Przy regeneracji bossa (22% co 19 s) postać nie zadaje skutecznych obrażeń, więc idle przez wiele godzin nie dawał żadnego EXP. | Wysoka (pułapka dla gracza) | **Naprawione**: cel polowania bez zmian, komunikat i karta kierują do pojedynków z bossem |
| B4 | W opisie sagi pozostała stara nazwa gry. | Niska | **Naprawione** |
| P1 | Misja 29 wymaga **50 zwycięstw nad bossem** z odnowieniem 30 min. To minimum ~25 h i 50 ręcznie rozpoczętych pojedynków, a misja 30 (finał sagi) czeka na jej ukończenie. | Wysoka (tempo) | **Decyzja właściciela** (D1) |
| P2 | Bez ekwipunku mini-bossy S_KNIGHT z regeneracją (Mi-Jung, Lykos) są niepokonane na poziomie misji. W symulacji bez ekwipunku misja 21 trwała ~22 h. | Średnia | Karta „Co dalej?” ostrzega, zanim gracz straci czas. Zmiana celów należy do właściciela (D2) |
| P3 | Biolog 4 (poz. 60): Matowy Lód wypada według Wiki tylko z Podziemnego Lodowego Golema (poz. 85, S_KNIGHT). Postać 60–70 w praktyce go nie pokona, a łańcuch Biologa 5–8 czeka. | Wysoka (blokada łańcucha) | **Decyzja właściciela** (D3) |
| P4 | Biolog 6 (poz. 80): wszystkie źródła Certyfikatu Tugyisa (Niszczyciel, Ogry) mają 63–178 tys. HP. Ekwipunek +0 nie wystarcza. | Średnia | Do weryfikacji na prawdziwym zapisie |
| P5 | Biolog 8 (poz. 90): Notatka Przywódcy wypada tylko z bossów (20%). Potrzeba ~83 przedmiotów, czyli ok. 400 zwycięstw nad bossami. | Średnia (tempo) | Decyzja właściciela (D4) |
| P6 | Kamienie Duszy: 4 z 17 rodzajów (Masakry, Paranoi, Traumy, Likanów) mają w TMP4 nietypowe bonusy (MANA_BURN, RESIST_SWORD), a stopień +4 nie ma żadnego bonusu. Kolejne 4 rodzaje to premie PvP przeciw klasom. | Średnia | Decyzja właściciela (D5), sekcja 7 |
| P7 | Exploity: nie znaleziono wielokrotnych nagród. Bossowie mogą być celem zwykłego polowania (wybór w Bestiariuszu), ale regeneracja zwykle to uniemożliwia. Nie zmieniano tego. | Niska | Obserwacja |

## 3. Naprawione błędy (PR #20)

- `repairStoryQuestSave` / `repairSideQuestSave` (`src/game/storyQuests.ts`, `src/game/sideQuests.ts`) zwalniają nieznaną lub ukończoną aktywną misję bez nagrody. Działają w `currentStoryQuest`, `acceptStoryQuest`, `currentSideQuest`, `acceptSideQuest` i przy wczytaniu zapisu (`normalizeCharacter`). Ukończone misje, decyzje i postęp poprawnych misji zostają zachowane.
- `src/game/biologist.ts`: pierwsza jednostka nagrody nie-stackowalnej dostaje UUID.
- `src/App.tsx`: misje z celem rangi BOSS/KING nie zmieniają celu polowania. Komunikat kieruje do „Wyprawy → Polowania na bossów”.

## 4. Prowadzenie gracza (karta „Co dalej?”)

`src/game/playerGuidance.ts` (czysta logika) i `src/PlayerGuidancePanel.tsx` (UI) dodają kartę na górze zakładki **Postać**. Kartę można zwinąć, nie ma popupów ani samouczka. Karta pokazuje kolejno:

1. Decyzję fabularną (jeśli czeka) albo aktywną lub kolejną misję sagi (cel, postęp, nagroda, wymagany poziom).
2. Zadanie poboczne, rozdział kampanii, aktywne zlecenie łowieckie.
3. Biologa: aktualne badanie, wymagany poziom, **z jakich potworów wypada przedmiot** albo że przedmiot końcowy wypada z Metinów.
4. Podpowiedź, skąd zdobyć przedmiot misji zbierania („Futro Wilka+ wypada z: Lykos”).
5. Przycisk „Poluj: …” ustawia cel misji, jeśli nie jest aktywny. Przy celu-bossie zamiast niego pojawia się „Otwórz bossów”.
6. Ostrzeżenie, gdy według istniejącego rankingu polowań postać nie pokona celu (regeneracja ≥ obrażenia).
7. Następne odblokowanie systemu oraz cel długoterminowy (30 / 50 / 75 / endgame).

Po awansie gra wyświetla zwykły komunikat z listą nowo odblokowanych systemów.

## 5. Mapa progresji i odblokowania

Progi pochodzą z istniejącego kodu (`SYSTEM_UNLOCKS`). Nowych wymagań nie dodano.

| Poziom | Co się otwiera | Gdzie |
|---|---|---|
| 1 | Saga, kampania (prolog), wyprawy normalne, bossowie (bez progu poziomu), Smocza Alchemia (odłamki 3% z potworów), ulepszanie zwojami | Questy, Wyprawy, Alchemia, Ekwipunek |
| 5 | Punkty umiejętności, rozdział I kampanii | Postać |
| 15 | Rozdział II kampanii | Questy |
| 18 | Wybór fabularny „Los trzech imperiów” → tajne zadanie poboczne (poz. 24) | Questy |
| 20 | Trudne wyprawy (×1,25) | Wyprawy |
| 30 | **Biolog 1**, rozdział III kampanii, świątynia sagi (misje zbierania) | Biolog |
| 40 | **Wieża Demonów**, elitarne wyprawy (×1,5), Biolog 2 | Wieża, Wyprawy |
| 45 | Kamienie Duszy +3/+4 z Metinów poz. ≥ 45 (osadzanie jeszcze niewdrożone) | — |
| 50 | Rozdział IV kampanii, finał sagi (29–30), Biolog 3 | Questy |
| 60–90 | Biolog 4–8 | Biolog |
| 75+ | Krzywa EXP stromsza; potrzebny rozwinięty ekwipunek, alchemia, ulepszenia i bossowie | — |

Kolejność odblokowań jest logiczna. Luka: między 50 a 75 nie pojawia się nic nowego poza Biologiem (który ma blokadę P3) i bossami. Endgame opiera się na ulepszaniu, Smoczych Kamieniach, Wieży i bossach.

### NPC i kierowanie do aktywności

Zleceniodawcy sagi (Mira, Dohan, Iseul, Borum, Nari, Mun, Jang, Sora, Hyeon, Ahn-Ryong) i zadań pobocznych (Hwa, Borum, Nari, Hyeon, Sora, Jang) to postacie fabularne. Prowadzą gracza przez kolejne regiony poziomowe. Przed audytem żaden z nich nie wskazywał systemów (Biolog, Wieża, alchemia). Tę rolę przejęła karta „Co dalej?”. Rozmowy z NPC z Wiki (zakładka Świat) to archiwum bez mechaniki.

## 6. Wyniki symulacji

Deterministyczna symulacja (Wojownik / Ciało, ziarno 20261218, kroki po 5 min, status str : vit ≈ 2 : 1, saga prowadzona automatycznie, pojedynek z bossem co 30 min dla misji z bossem):

| Scenariusz | 10 | 20 | 30 | 40 | 50 | 60 | 70 | 75 | Saga | Poboczne | Kampania |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Bez ekwipunku | 2,6 h | 4,0 h | 5,7 h | 28,1 h* | 31,1 h | 39,2 h | 51,5 h | **58,7 h** | 28/30 | 12 | 5/5 |
| Ekwipunek +0 na poziom | — | 1,6 h | 2,5 h | 3,5 h | 5,3 h | 10,4 h | 16,3 h | **19,2 h** | 28/30 | 12 | 5/5 |

\* Postać bez ekwipunku utknęła ~22 h na Lykosie (P2), bo symulacja trzymała się celu misji. Gracz zmieniłby cel.

Wnioski:

- Żadna misja ze zwykłym celem nie blokuje gracza z ekwipunkiem +0. Każda kończy się w < 3 h od przyjęcia (test).
- Misja 29 wymaga 50 pojedynków. W symulacji do poz. 75 postać zdobyła 24–49 z nich, więc finał sagi trwa dłużej niż droga do 75.
- **Krzywa EXP jest kalibrowana na postać bez ekwipunku.** Już z ekwipunkiem +0 droga 1 → 75 jest ~3× krótsza (19 h zamiast celu ~60 h). Symulacja jest optymistyczna (najlepszy cel co 5 min), ale różnica jest duża. Patrz D6.

## 7. Projekt systemu Kamieni Duszy (niewdrożony)

### Stan obecny

- Kamienie wypadają z Metinów (5%): poniżej poz. 45 stopnie +0–+2, od 45 tylko +3/+4 (`rollSoulStoneDrop`). Trafiają do plecaka jako zwykłe, stackowalne `InventoryEntry` (VNUM 28000 + 100 × stopień + rodzaj).
- `item_proto`: kamienie mają typ `ITEM_METIN`, `wear` = `WEAR_WEAPON` (rodzaje 0–37) lub `WEAR_BODY` (38–43) i jeden bonus w `applies[0]`.
- Przedmioty mają pole `sockets` w proto. Broń ma 0–3 gniazd (690 przedmiotów z 3), zbroje (`ARMOR_BODY`) również 0–3. Hełmy, tarcze, buty i biżuteria mają 0.
- `InventoryEntry` i `EquippedItem` nie mają pola na gniazda.

### Proponowany model danych

- `sockets?: (number | null)[]` w `InventoryEntry` i `EquippedItem`: VNUM osadzonego kamienia lub `null`. Długość ≤ `proto.sockets` (≤ 3).
- Osadzanie tylko w przedmiotach nie-stackowalnych. Przedmiot z kamieniem nigdy się nie stackuje.
- Bonus: `applies[0]` kamienia doliczany w `equipmentBonuses` wyłącznie dla bonusów obsługiwanych przez silnik (przebicie, krytyk, obrona, unik, blok, maks. PE, premia na potwory). Dla pozostałych potrzebna jest decyzja D5.
- Zgodność: stare zapisy bez `sockets` = brak gniazd zajętych. Import waliduje, czy każdy VNUM to kamień o pasującym `wear` i czy liczba ≤ `proto.sockets`.

### Ryzyka duplikacji i utraty

| Ryzyko | Zabezpieczenie |
|---|---|
| Kamień nie zostaje zużyty przy osadzaniu (podwójne kliknięcie) | Zużycie 1 sztuki i zapis gniazda w jednej transakcji `updateCharacter`, wywołanie chronione flagą zajętości |
| Zdejmowanie i zakładanie przedmiotu gubi gniazda | Przenoszenie pola `sockets` w `equip`/`unequip` (jak `refineLevel`) i test |
| Ulepszanie (+N) zeruje gniazda albo je podwaja | `copyRefinementMetadata` przenosi `sockets`. Porażka niszcząca przedmiot niszczy też kamienie (ostrzeżenie w UI) |
| Sprzedaż przedmiotu z kamieniami | Ostrzeżenie. Kamienie przepadają (albo blokada sprzedaży, D5) |
| Stackowanie przedmiotu z gniazdami | `addInventoryItem` traktuje przedmiot z niepustym `sockets` jako unikalny |
| Edycja eksportu (wstrzyknięcie +4 do 3 gniazd) | Walidacja przy imporcie jak dla `refineLevel` |

### Propozycje do decyzji (D5)

1. Osadzanie: zawsze udane (proste) **albo** szansa zależna od stopnia, a przy porażce kamień przepada.
2. Wyjmowanie: brak (jak w Metin2) **albo** wyjęcie niszczy kamień **albo** wyjęcie za Yang.
3. Zastępowanie: nowy kamień niszczy poprzedni w tym gnieździe.
4. Rodzaje bez sensu w PvE (Wojownika/Ninja/Sury/Szamana i 4 rodzaje z nietypowymi bonusami w TMP4): usunąć z dropu **albo** zamienić na premie PvE (jak decyzja L5 dla Biologa).
5. Łączenie kamieni (+N → +N+1): propozycja 3 × ten sam rodzaj i stopień + Yang, szansa 60/50/40/30%. Wymaga zgody.

## 8. Problemy wymagające decyzji właściciela

| # | Decyzja | Propozycja |
|---|---|---|
| D1 | Misja 29: 50 zwycięstw nad Wodzem Orków (≥ 25 h pojedynków) | Zmniejszyć do **5** zwycięstw **albo** liczyć również zwykłych Orków / Elit. Orków jako postęp |
| D2 | Mini-bossy z regeneracją jako cele misji (18, 21) dla słabych postaci | Zostawić (karta ostrzega) **albo** przy celu misji wyłączyć regenerację przeciwnika (jak w Wieży) |
| D3 | Biolog 4: jedyne źródło Matowego Lodu to Golem poz. 85 | Dodać źródło Idle z potworów lodowych poz. 55–65 (wymaga wskazania, bo nie wymyślamy danych) |
| D4 | Biolog 8: Notatka Przywódcy tylko z bossów | Zwiększyć szansę z bossów **albo** dodać źródło z Wieży Demonów |
| D5 | Kamienie Duszy: zasady osadzania, wyjmowania, łączenia, rodzaje PvP i nietypowe | Patrz sekcja 7 |
| D6 | Krzywa EXP skalibrowana bez ekwipunku: z ekwipunkiem +0 droga 1 → 75 ~19 h | Przekalibrować na postać z ekwipunkiem +0 (etap „Re-kalibracja krzywej EXP”) |
| D7 | Zadanie poboczne `side-09` (boss) wstrzymuje `side-12` | Pozwolić na 2 aktywne zadania poboczne **albo** przenieść `side-09` na koniec łańcucha |

Decyzje z handoffu 18.12 (nagrody EXP osiągnięć, Wieży i bossów, próg 20 dla Wieży, Zwój Błogosławieństwa z Metinów 50+, postęp zadań przy przewadze ≥ 20 poziomów) nadal czekają.

## 9. Rekomendacje dalszego rozwoju

1. Po decyzjach D1–D4 uzupełnić dane misji i Biologa (z testami w `questProgression.test.ts`).
2. Kamienie Duszy: wdrożyć model z sekcji 7 za flagą, z testami duplikacji, a potem włączyć po decyzji D5.
3. Re-kalibracja krzywej EXP (D6) z użyciem `progression.simulation.test.ts` jako wzorca.
4. Endgame 75–120: brakuje nowych celów między 50 a 75. Propozycja: druga saga albo kolejne łańcuchy poboczne dla 55–90 (treść autorska).
5. Audyt UX Safari/iOS całej aplikacji (karta „Co dalej?” sprawdzona na 320–430 px, patrz `project-status.md`).

## 10. Wdrożone decyzje właściciela — 18.12.2026 (D1–D6)

| # | Decyzja | Wdrożenie |
|---|---|---|
| D1 | Misja 29: 5 zwycięstw zamiast 50 | `requiredKills: 5`, opis celu wskazuje pojedynki z bossem |
| D2 | Mini-bossy z regeneracją zostają | Bez zmian, karta „Co dalej?” ostrzega |
| D3 | Matowy Lód także z Góry Sohan | Źródła: Golem z Wiki (1137) + Lodowy Golem (1107), Zaczarowany Lód (1101), Wredny Zaczarowany Lód (1171), Lodowy Wieloryb Zab. (1102); szansa 2% |
| D4 | Notatka Przywódcy także z Krainy Gigantów | Niszczyciel, Wojownik z Toporem, Tysięczny Wojownik, Ogr Wojownik / Rzeźnik / Szaleniec (2%); bossowie nadal 20% |
| D5 | Kamienie Duszy do osadzania w broni i zbrojach | `src/game/soulStones.ts`, `src/SoulStonePanel.tsx` (zakładka Ekwipunek) |
| D6 | Krzywa EXP z ekwipunkiem ≈ 60 h do 75 | `src/game/expCurve.ts` przekalibrowany, nagrody EXP misji przeliczone proporcjonalnie |

### Osadzanie Kamieni Duszy — przyjęte zasady

Właściciel zdecydował tylko, że kamienie mają się dać osadzać w broni i zbrojach. Pozostałe zasady przyjęto najprostsze i najbezpieczniejsze (do zmiany na życzenie):

- Gniazda: bronie (`ITEM_WEAPON`) i zbroje (`ARMOR_BODY`), liczba z `item_proto` (0–3). Kamień broni (`WEAR_WEAPON`) tylko do broni, kamień zbroi (`WEAR_BODY`) tylko do zbroi.
- Osadzenie zawsze się udaje i zużywa 1 kamień. Kamienia nie można wyjąć ani podmienić.
- Bonus = `applies` kamienia z `item_proto`, działa, gdy przedmiot jest założony. Gniazda przechodzą przez zakładanie, zdejmowanie, ulepszanie (także u Kowala Wieży) i eksport/import.
- Przedmioty z kamieniami można normalnie sprzedawać (decyzja właściciela). Osadzenie w sztuce ze stosu tworzy osobny przedmiot.
- Rodzaje bez efektu w grze idle (Wojownika/Ninja/Sury/Szamana, Powtórki, Przysp. i cztery nietypowe z TMP4) usunięto z dropu (decyzja właściciela). Z Metinów wypada 7 rodzajów: Penetr., Śmierci, Potwora, Uchylenia, Uniku, Magii, Obrony. Posiadane kamienie usuniętych rodzajów nadal można osadzić.

### Nowa krzywa EXP — wynik symulacji

Deterministyczna symulacja (Wojownik, najlepszy ekwipunek +0 na poziom, najlepszy cel, misje prowadzone automatycznie): **1 → 75 ≈ 60 h** (1→30 ≈ 10 h, 30→50 ≈ 11 h, 50→75 ≈ 39 h), od 75 ≈ 8 h na poziom. Podziału 15/15/30 nie da się uzyskać przy ściśle rosnącej krzywej, bo z ekwipunkiem EXP/h na poz. 30–50 jest wyższy niż na 50–60. Postać bez ekwipunku awansuje wyraźnie wolniej. Test `progression.simulation.test.ts` pilnuje przedziału 52–68 h.
