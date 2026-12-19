# Stones Chronicles — roadmap do pełnego doświadczenia

> Dawniej „Metin2 Idle”. Nazwa zmieniona 18.12.2026; adres gry i repozytorium bez zmian.

Ten dokument ustala docelowy zakres produktu. Celem nie jest wyłącznie uruchamialny MVP ani katalog mechanik. Celem jest spójna, długa rozgrywka RPG inspirowana pętlą progresji Metin2, z własnym balansem Idle i jasno oznaczonym pochodzeniem danych.

## Zasady projektu

1. Nie nazywamy gry „pełną”, dopóki główna pętla rozgrywki, progresja, ekonomia, zawartość, onboarding, zapisy i aktualizacje nie tworzą kompletnego doświadczenia.
2. Dane z TMP4 2023, polskiej Wiki i autorskiego balansu Idle pozostają rozdzielone. Nie przedstawiamy ich jako jednej oficjalnej bazy Gameforge.
3. Brakujących wartości źródłowych nie zgadujemy. Autorskie wartości muszą być oznaczone jako balans Idle.
4. Każda nowa mechanika musi mieć testy logiki, obsługę starszych zapisów, walidację danych wejściowych i opis wpływu na ekonomię.
5. Najpierw doprowadzamy istniejące systemy do jakości produkcyjnej, a następnie rozszerzamy zawartość. Nie dokładamy systemów, które nie łączą się z pętlą gry.
6. Lokalny zapis PWA jest trybem jednoosobowym. Konta, synchronizacja między urządzeniami, handel i wspólny świat wymagają osobnego backendu; nie udajemy multiplayera na IndexedDB.

## Docelowa pętla rozgrywki

Wybór postaci i celu → przygotowanie ekwipunku, statusu i umiejętności → polowanie lub aktywność w świecie → walka, EXP, Yang i łup → decyzje o ekwipunku, ulepszaniu i materiałach → zadania, biolog, alchemia i bossowie → trudniejsze obszary i cele długoterminowe → postęp offline i powrót do kolejnych decyzji.

Każdy ekran ma wspierać tę pętlę. Katalog danych bez aktywnej mechaniki nie jest równoważny grywalnej zawartości.

## Etapy i kryteria akceptacji

### A. Fundament i niezawodność
- [ ] Powtarzalny build, testy jednostkowe i kontrola typów w CI.
- [ ] PWA instalowana na iOS i desktopie; pełny cache aplikacji i danych; czytelny ekran błędu/offline.
- [ ] Migracje IndexedDB wersja po wersji, testy importu/eksportu i odzyskiwania zapisów.
- [ ] Symulacja czasu offline odporna na zmianę zegara, wielokrotne uruchomienie i przerwanie zapisu.
- [ ] Wersjonowanie danych i balansu, bez cichego resetowania istniejących postaci.
- [ ] Backup i możliwość eksportu zapisu przed aktualizacją.

### B. Pełny onboarding i postać
- [ ] Kreator postaci z klasą, specjalizacją, opisem stylu gry i potwierdzeniem wyboru.
- [ ] Wprowadzenie do walki, statusu, PE, ekwipunku, dropu i zapisu offline.
- [ ] Karta postaci pokazuje bazowe statystyki, premie z każdego źródła i wartości końcowe.
- [ ] Rozdawanie i reset punktów statusu z walidacją oraz jasnym kosztem.
- [ ] Umiejętności: nauka, poziomy, mistrzostwa, księgi, kamienie i cooldowny przedstawione w jednym spójnym panelu.
- [ ] Zmiana specjalizacji lub jej ograniczenia opisane i obsłużone bez utraty postępu.

### C. Walka i polowanie
- [ ] Jeden spójny silnik obrażeń dla auto-ataków, aktywnych umiejętności, bossów i polowań offline.
- [ ] Jawne typy obrażeń, odporności, przebicie, krytyk, unik, blok, trucizna, ogłuszenie i regeneracja.
- [ ] Walka pokazuje czytelny log, paski PŻ/PE, efekty, tempo i powód śmierci.
- [ ] Dobór celu uwzględnia poziom, ryzyko, EXP/min, Yang/min, drop i czas zabicia; rekomendacje nie zastępują rzeczywistej symulacji.
- [ ] Strefy polowania i progresja poziomów mają sensowne przejścia, a cele nie są wyłącznie listą rekordów.
- [x] Testy regresji dla każdej klasy i specjalizacji oraz reprezentatywnych typów przeciwników (`src/engine/combat.audit.test.ts`, 18.12.2026).

### D. Ekwipunek, ekonomia i crafting
- [ ] Plecak z filtrowaniem, sortowaniem, stackowaniem, szczegółami przedmiotu i porównaniem z wyposażeniem.
- [ ] Wszystkie sloty, ograniczenia klasowe/poziomowe, bonusy i źródła przedmiotów są spójne.
- [ ] Ulepszanie ma zweryfikowane receptury, materiały, koszty, szanse, porażki i ochronę przed błędami danych.
- [ ] Sklepy/NPC, sprzedaż, zakup, usuwanie i odzysk przedmiotów mają kontrolę ekonomii i potwierdzenia ryzykownych operacji.
- [ ] System materiałów, wytwarzania i receptur ma realne zastosowanie w progresji.
- [ ] Audyt źródeł i odpływów Yang oraz materiałów po każdym większym rozszerzeniu.

### E. Świat, misje i zawartość
- [ ] Mapy są połączone w logiczną progresję; gracz rozumie, gdzie i dlaczego ma iść.
- [ ] NPC mają aktywne funkcje, nie tylko wpisy w encyklopedii.
- [ ] Misje główne, poboczne, dzienne i łańcuchy zadań mają warunki, śledzenie celów, nagrody i zapis postępu.
- [x] Pierwsza aktywna warstwa misji: tablica kontraktów polowania, dobór potworów względem poziomu, zapis aktywnego zlecenia, licznik zabójstw, automatyczna nagroda EXP/Yang i archiwum ukończonych kontraktów. To autorski balans Idle, oddzielony od katalogu Wiki.
- [x] Pierwsza długa saga fabularna: 30 autorskich zadań w 6 rozdziałach, dialogi i zakończenia, zleceniodawcy, wymagania poziomu, cele walki, zapis aktywnego zadania, automatyczne nagrody i dziennik postępu. Treść jest wyraźnie oddzielona od misji źródłowych Wiki.
- [x] Pierwsza decyzja fabularna w połowie sagi: trzy drogi (ujawnienie prawdy, ochrona niewinnych, niezależna wspólnota), trwały zapis wyboru, blokada dalszej misji do czasu decyzji i trzy różne epilogi.
- [x] Cele polowań w sadze powiązane z konkretnymi mobami z danych serwerowych: 16 misji wskazuje nazwany gatunek i automatycznie ustawia właściwy cel; postęp nalicza wyłącznie pokonanie wskazanego potwora. Cztery inne misje wymagają zdobycia konkretnych dropów.
- [x] Pierwsze cztery autorskie łańcuchy zadań pobocznych (12 misji): Listy z pogranicza, Echo starej kopalni, Głosy spod świątyni i Drogi bez powrotu. Każdy ma osobną historię, NPC, wymagania poziomu, zależności, konkretne cele potworów, nagrody i zakończenia. Zadania mają oddzielny zapis i mogą być wykonywane niezależnie od głównej sagi.
- [x] Trzy sekretne epilogi poboczne odblokowywane wyłącznie decyzją z głównej sagi: jawność kronik, ochrona niewinnych albo niezależny zakon. Każda ścieżka ma własnego zleceniodawcę, misję i zakończenie.
- [ ] Metiny, zwykłe potwory, bossowie i eventowe cele są rozróżnione mechanicznie.
- [ ] Drop jest czytelny, możliwy do audytu i powiązany z faktycznym źródłem.
- [ ] Bestiariusz, atlas i dziennik zadań są interfejsem do mechanik, a nie samym katalogiem.

### F. Systemy długoterminowe
- [ ] Biolog z pełnym łańcuchem zadań, cooldownami, szansami i stałymi bonusami.
- [ ] Smocza Alchemia: klasy, czystość, stopnie, poziomy, bonusy, ulepszanie i zarządzanie zestawem.
- [ ] Zwierzaki/kompani: zdobywanie, rozwój, bonusy, aktywacja i czytelny wpływ na postać.
- [ ] Wyprawy mają odrębne cele, ryzyko, nagrody i sensowną relację z aktywnym polowaniem.
- [ ] Bossowie mają mechaniki, nagrody, cooldowny i skalowanie adekwatne do poziomu postaci.
- [ ] Długoterminowe cele, osiągnięcia, tytuły i dziennik postępu.

### G. UX, dostępność i jakość
- [ ] Interfejs dopracowany pod iPhone 15 Pro/Pro Max, małe ekrany i desktop.
- [ ] Wszystkie przyciski mają stany ładowania, błędu, sukcesu i blokady z wyjaśnieniem.
- [ ] Ekrany nie wymagają przewijania poziomego; ważne akcje są osiągalne jedną ręką na telefonie.
- [ ] Dostępność: kontrast, focus, etykiety, obsługa klawiaturą i ograniczenie animacji.
- [x] Pierwsza sesja ma jasne cele; gracz zawsze wie, co może zrobić dalej (karta „Co dalej?”, 18.12.2026).
- [ ] Telemetria lokalna lub anonimowe zdarzenia diagnostyczne tylko po świadomej decyzji i z poszanowaniem prywatności.

### H. Multiplayer i usługi online — osobny zakres
- [ ] Jeśli celem będzie wspólny świat, trzeba zaprojektować backend autorytatywny: konta, sesje, postacie, synchronizację, walidację ekonomii i ochronę przed manipulacją.
- [ ] Handel, rankingi, gildie, PvP i wspólne bossy wymagają serwerowej walidacji; nie mogą opierać się na lokalnym zapisie klienta.
- [ ] Polityka prywatności, bezpieczeństwo, kopie zapasowe, moderacja i koszty utrzymania muszą być zaplanowane przed publicznym multiplayerem.

## Definicja „pełnego doświadczenia”

Wersję można uznać za pełne, spójne doświadczenie single-player Idle RPG, gdy:
- nowy gracz przechodzi onboarding bez pomocy autora;
- może rozwijać postać przez wiele etapów, a nie tylko testować pojedyncze mechaniki;
- polowanie, misje, bossowie, ekwipunek, ulepszanie, ekonomia, biolog, alchemia i wyprawy są wzajemnie powiązane;
- każda kluczowa nagroda ma źródło i zastosowanie;
- nie ma krytycznych błędów utraty postępu ani blokujących błędów zapisu;
- build, testy i aktualizacja PWA są powtarzalne;
- wszystkie ograniczenia danych i autorskiego balansu są uczciwie opisane.

„Pełne doświadczenie” w rozumieniu MMORPG z innymi graczami jest osobnym celem i wymaga backendu. Obecna architektura IndexedDB jest lokalnym trybem single-player.

## Zrealizowane elementy kampanii (13.12.2026)\n\n- [x] Dodano autorską, pięciorozdziałową kampanię z wymaganiami poziomu, celami pokonań i nagrodami EXP/Yang.\n- [x] Postęp kampanii zapisuje się w IndexedDB (migracja v20) i jest naliczany w prawdziwej symulacji walki, także podczas postępu offline.\n- [x] Dodano dziennik kampanii w zakładce Questy; rozdziały odblokowują się sekwencyjnie po spełnieniu wymagań poziomu.\n- [x] Logika kampanii ma testy jednostkowe; dane kampanii są jawnie oznaczone jako autorska zawartość Idle, nie jako misje z Wiki.
- [x] Dodano interaktywny dialog NPC w atlasie świata, z routingiem do istniejących systemów Biologa, alchemii, wyposażenia/ulepszania i dziennika zadań.
- [x] Archiwalne misje Wiki rozpoznają zleceniodawców i pozwalają przejść bezpośrednio do rozmowy z pasującym NPC; parser Wiki ma osobne testy.\n\n## Najbliższa kolejność prac

1. Zamknąć niezawodność CI/PWA i testy aktualizacji.
2. Przeprowadzić audyt całej pętli: postać → polowanie → drop → plecak → ekwipunek → ulepszanie → progres.
3. Naprawić luki i niespójności w istniejących mechanikach przed dodawaniem nowych.
4. Rozwinąć aktywną warstwę świata: progresję lokacji, NPC i misje.
5. Zintegrować długoterminowe systemy z nagrodami i ekonomią.
6. Przeprowadzić testy balansu na kilku profilach postaci od początku do późnej gry.
7. Dopiero potem oznaczyć wydanie jako pełne doświadczenie single-player.

- [x] Trwały system osiągnięć (15 celów) z automatycznym odblokowaniem, paskami postępu, sekretami oraz jednorazowymi nagrodami EXP/Yang odbieranymi z dziennika. Nagrody są oddzielone od zwykłego EXP z walki, aby nie omijać zasad kar za różnicę poziomów. Zapis osiągnięć migruje do schematu bazy v25; osobny znacznik odebrania przedmiotów pozwala starym zapisom odebrać nowe nagrody bez ponownego wypłacania EXP i Yang. Można odbierać nagrody pojedynczo albo zbiorczo.

- [x] Rozszerzono nagrody osiągnięć o prawdziwe przedmioty z katalogu proto: szkatułki, zwoje błogosławieństwa i egzorcyzmu, magiczne kamienie, kamienie kowala, marmury błogosławieństwa i perły. Osiągnięcia poziomu 30 i 75 dają wybór broni zgodnej z klasą (konkretne VNUM-y z proto); przedmioty trafiają do ekwipunku, a wybory broni wymagają osobnego odbioru.

## Audyt Wieży Demonów (14.12.2026)

- [x] Izolacja walki w Wieży od polowania, wypraw i postępu offline.
- [x] Premia ulepszenia wyposażenia wpływa na statystyki.
- [x] Kamienie milowe dla kolejnych 11 bossów.
- [x] Zatwierdzony balans Idle: wyłączenie regeneracji wyłącznie w Wieży Demonów.
- [x] 30-minutowy cooldown po ukończeniu pełnego runu, zapisany w postaci i obsługiwany w UI.
- [x] Test integralności pełnego 34-etapowego przepływu na kontrolowanych danych testowych.
- [ ] Potwierdzenie, że Umarłego Rozpruwacza pokonuje osiągalna postać na rzeczywistych danych i wyposażeniu.
- [x] PR #3 scalony do `main` 17.12.2026 (commit `ddf884b`), wdrożenie Pages zakończone sukcesem.
- [ ] Ręczny test pełnego runu Wieży na rzeczywistym zapisie i na iOS (właściciel nie ma jeszcze postaci o wymaganym poziomie).


### Zatwierdzony etap Wieży Demonów — 15.12.2026
- Właściciel zatwierdził autorską regułę Idle: regeneracja przeciwników wyłączona wyłącznie w Wieży Demonów; globalny silnik walki poza Wieżą pozostaje bez zmian.
- Pełny ukończony run uruchamia 30-minutowy cooldown zapisany w postaci. Cooldown nie resetuje się po odświeżeniu aplikacji i nie jest naliczany za run nieukończony.
- UI odlicza pozostały czas i blokuje ponowne wejście.
- Stan 17.12.2026: Wieża i cooldown są na `main`. Pozostaje ręczny test pełnego runu na rzeczywistym zapisie i iOS. Balans Ninja-łucznika wobec Umarłego Rozpruwacza celowo nie jest zmieniany (decyzja właściciela).
- Na `main` są też kostiumy czasowe (REAL_TIME/REAL_TIME_FIRST_USE) z wygasaniem, osiągnięcia bossów, autorska grafika 14 nakładek na broń oraz zabezpieczenia przed czarnym ekranem w Safari.


### Audyt ulepszania — 15.12.2026
- Zwoje i standardowy przepływ ulepszania korzystają z poziomu odczytanego z nazwy przedmiotu jako źródła nadrzędnego, a z `refineLevel` jako fallbacku.
- Zweryfikowano przypadek starszego zapisu/dropa `Miecz +4` bez `refineLevel`.
- Nie aktywować receptur bez zweryfikowanego `refine_proto`.

### Stabilność PWA — 15.12.2026
- [x] Poprawiono strategię cache Service Workera: network-first dla nawigacji, HTML, JSON i manifestu; cache-first dla statycznych zasobów.
- [x] Dodano testy Service Workera i włączono je do `npm run build`.
- [x] CI dla HEAD `bbb1967` (run [49461524795](https://github.com/encopl/metin2-idle/actions/runs/49461524795)): 59/59 testów Node, 623/623 testów Vitest (32 pliki), TypeScript, build Vite i audyt npm — sukces, 0 podatności.
- [ ] Ręczna weryfikacja instalacji, aktualizacji i pracy offline w Safari na iOS nadal wymaga testu urządzeniowego.

### Spójność walki z bossami — 15.12.2026
- [x] Symulator bossów uwzględnia szybkość ataku z bonusów Biologa tak samo jak zwykła walka.
- [x] Test regresji potwierdza, że +100% szybkości ataku pozwala wykonać pierwszy cios po 1 sekundzie.
- [x] CI dla kodu HEAD 160248b zakończony sukcesem: 59/59 testów Node, 623/623 Vitest, TypeScript, Vite build, npm audit 0 podatności.
- [ ] Ręczne testy przeglądarkowe i iOS pozostają otwarte.

### Audyt walki 8 specjalizacji — 18.12.2026
- [x] Audyt umiejętności, kosztów PE, cooldownów, efektów statusu, śmierci gracza, bossów i spójności online/offline dla wszystkich 8 specjalizacji (`docs/combat-specialization-audit-2026-12.md`).
- [x] Naprawiono 12 błędów technicznych i logicznych z testami regresyjnymi; przycisk wycofania się z walki z bossem.
- [x] Decyzje właściciela D1–D5 i Y1–Y4 wdrożone 18.12.2026 (D1, D2 bez zmian).
- [x] Audyt ekonomii Yang i odpływów waluty (`docs/yang-economy-audit-2026-12.md`); decyzje Y1–Y4 czekają na właściciela.
- [x] Audyt systemów długoterminowych (`docs/long-term-systems-audit-2026-12.md`); decyzje L1–L5 wdrożone.
- [x] System osadzania Kamieni Duszy w ekwipunku (18.12.2026).
- [x] Audyt misji, NPC i prowadzenia gracza (`docs/quest-progression-audit-2026-12.md`): poprawki blokad, karta „Co dalej?”, testy pełnych ścieżek i symulacja 1 → 75.

### Stones Chronicles — etap 3 (18.12.2026)
- [x] Rebranding na Stones Chronicles (tytuł, PWA, iOS, ikony, UI, dokumentacja); techniczne identyfikatory zapisów bez zmian.
- [x] Pierwsza sesja ma jasne cele: karta „Co dalej?” z misją, postępem, nagrodą, źródłem przedmiotu, ostrzeżeniem o zbyt silnym celu i następnym odblokowaniem.
- [x] Decyzje D1–D6 z audytu misji wdrożone 18.12.2026.
- [ ] D7 (`side-09` wstrzymuje `side-12`) i rodzaje Kamieni Duszy bez efektu w PvE — do decyzji.
- [x] Osadzanie Kamieni Duszy w broni i zbrojach.
- [x] Re-kalibracja krzywej EXP na postać z ekwipunkiem (≈ 60 h do 75).
- [x] Treści 55–116: Saga II „Smocze Ognie” (22 misje, rozdziały 7–11) — Etap 7.
- [ ] Ręczny test UX na iPhonie przy 320/375/390/430 px i w trybie PWA.


### Etap 4 — endgame i progresja 1–120 (18.12.2026)
- [x] Audyt progresji 1–120, wyposażenia, Kamieni Duszy, Yang, systemów długoterminowych i bossów (`docs/endgame-progression-audit-2026-12.md`).
- [x] Naprawy: tarcze, sprzedaż wybranej sztuki, wygasanie przedmiotów czasowych w walce z bossem (PR #31).
- [x] Narzędzia symulacji profili A–D i pełnej progresji 1–120.
- [x] Decyzje E1, P1, P2 wdrożone (PR #33).
- [x] G1 — przerabianie przedmiotów +9 na następny model +0 (PR #37) i T1 — mapa Przylądek Smoczego Ognia 90–120 (PR #38).
- [x] Decyzje P3, B1, Y5 wdrożone; S1-W bez zmian (Etap 8). Tempo 105–120 bez zmian.

### Etap 7 — przerabianie, Przylądek, Saga II (18.12.2026)
- [x] G1: Seon-Pyeong / Jae-Seon Kim / Alchemik (Odłamek Energii), łańcuchy z `item_proto` (`refine` +9 → +0).
- [x] T1: mapa Przylądek Smoczego Ognia (Wiki), nagrody mimo różnicy poziomów 20 tylko tam.
- [x] Saga II: 22 misje 59–116 + ponowna kalibracja krzywej (≈ 150 h do 75 zachowane).
- [x] Tempo 105–120 bez zmian — decyzja właściciela (wariant c).

## Stones Chronicles 1.0 — Complete RPG Experience (plan)

Kolejność wynika z audytu Etapu 4: najpierw to, co odblokowuje cele długoterminowe 75–120, potem treść, na końcu stabilizacja.

1. ✅ **Kalibracja tempa (po decyzjach E1/P1/P2)** — wykonane 18.12.2026 (PR #33): ≈ 150 h do 75 dla dobrego ekwipunku. Jedna wspólna kalibracja krzywej EXP z umiejętnościami, miksturami i — jeśli przyjęte — szybkością ataku z przedmiotów oraz atakiem magicznym broni; przeliczenie nagród misji, osiągnięć, Wieży i bossów. Test kalibracji (K2) w CI zamiast obecnej repliki D6.
2. **Kompletna zawartość endgame.** (Częściowo wykonane w Etapie 7: G1, T1, Saga II.) Źródła wyposażenia 80–105 (G1) z wiarygodnych danych TMP4/Wiki; bossowie 89–107 z nagrodami przedmiotów; dodatkowe źródło EXP dla 105–120 (T1).
3. **Rozwój Kamieni Duszy.** Ulepszanie kamieni +0 → +4 w interfejsie osadzania; podgląd bonusu przed osadzeniem; ostrzeżenie przy zastępowaniu przedmiotu z kamieniami.
4. **Szkatułki Biologa.** Zawartość szkatułek 50109–50115 (wymaga źródła) albo jawna nagroda Idle; zastąpienie nagród szybkości ruchu (zadania 1 i 5) odpowiednikami PvE.
5. **Bossowie i nagrody.** Walka zależna od wyposażenia (B1), widoczne szanse dropu, cele „pokonaj bossa X” jako długoterminowe osiągnięcia 75–120.
6. **Nowe cele długoterminowe.** Druga saga 53–90 i łańcuchy poboczne 90–120; osiągnięcia za ulepszenia, alchemię i kolekcje Kamieni Duszy.
7. 🟡 **Pełna pętla progresji** (bilans sesji z kosztem mikstur — wykonane 18.12.2026, PR #35). Podsumowanie sesji z bilansem Yang/h netto (mikstury), mikstury PŻ (Y5), odpływy Yang dla graczy, którzy nie ulepszają.
8. **Finalna stabilizacja.** Pomiar na prawdziwym zapisie, testy iOS/PWA (320–430 px, offline), przegląd wydajności 8 h offline, zamrożenie formatu zapisu 1.0.

### Stage 10 — Endgame Polish & Progression Integrity (19.12.2026)

- [x] Audyt poziomu 120: EXP blokowany we wszystkich źródłach; UI, dziennik, bilans sesji i ranking polowań spójne z limitem.
- [x] Audyt 60 misji, Biologa, zadań pobocznych, kampanii i zleceń — bez błędów technicznych.
- [x] Audyt ekwipunku 90–115: broń 87 i zbroja 90 na maksimum danych; biżuteria 85–100 bez źródła (decyzja D-10-3).
- [x] Audyt bossów po kalibracji Stage 9 przy progu 90% i domyślnym 50% (decyzja D-10-0).
- [x] Regresja 1–120: bez zmian względem Stage 9.
- [x] Decyzje D-10-0 … D-10-3 wdrożone (biżuteria 85–100, osiągnięcia końca sag, pytanie o próg mikstur, zapisy 121+).
- [x] Decyzja D-10-4: kalibracja bossów 103–110.
- [ ] Ręczna checklista iPhone (`docs/stage-10-endgame-integrity-2026-12.md`, sekcje 9 i 11).


### Stage 11 — Endgame Validation & Player Experience (19.12.2026)

Raport: `docs/stage-11-endgame-validation-2026-12.md`.

- [x] Regresja Stage 10 (D-10-0…D-10-4) — naprawione: osiągnięcia ze starych zapisów bez przycisku odbioru, zawyżony komunikat odbioru, pytanie o próg zużywane na bossie w cooldownie.
- [x] Audyt ekonomii 120: pełny gear ≈ 105 mln Yang, polowanie 0,15–0,39 mln/h, bossowie 103–110 opłacalni — bez zmian balansu.
- [x] Audyt ekwipunku 8 specjalizacji: każdy slot na maksimum `item_proto`, brak niepotwierdzonych źródeł — temat zamknięty.
- [x] Bossowie po D-10-4: progi 30/50/90%, +0…+9 — +9 wyraźnie lepsze od +7 (84% → 96%), brak bossów niemożliwych poza Beranem bez systemów.
- [x] Osiągnięcia: jednorazowość i stare zapisy pokryte testami; D-11-1 wdrożone — osiągnięcia poziomowe 90 i 105.
- [x] „Co dalej?”: nagrody osiągnięć do odebrania, kowale Przylądka od 90, biżuteria do 100 na 120.
- [ ] Ręczna checklista iPhone/PWA (`docs/stage-11-endgame-validation-2026-12.md`, sekcja 12).
