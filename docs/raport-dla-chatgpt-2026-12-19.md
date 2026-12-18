# Stones Chronicles (Metin2 Idle) — raport stanu projektu dla ChatGPT (19.12.2026)

Ten dokument streszcza pracę z 18–19.12.2026 (etapy 3–8: rebranding, misje, endgame, krzywa EXP, przerabianie przedmiotów, nowa mapa, druga saga, bossowie) wraz z decyzjami właściciela. Kontynuuje `docs/raport-dla-chatgpt-2026-12-18.md` (etap 2, PR #14–#18). Służy jako kontekst do dalszej rozmowy o projekcie.

## 1. Projekt w skrócie

- **Gra:** Stones Chronicles (dawniej Metin2 Idle) — jednoosobowe idle MMORPG w przeglądarce (PWA), inspirowane Metin2. Postęp liczony także offline (do 8 h). Poziomy 1–120, 8 specjalizacji: Wojownik (body, mental), Sura (weapon, black-magic), Szaman (dragon, healer), Ninja (blade, archer).
- **Repozytorium:** https://github.com/encopl/metin2-idle (gałąź `main`), **gra:** https://encopl.github.io/metin2-idle/
- **Technologia:** TypeScript, React 18, Vite, Dexie (IndexedDB), Vitest. Wdrożenie: GitHub Pages przez GitHub Actions.
- **Tryb pracy:** właściciel gra i decyduje wyłącznie z iPhone’a (Safari/iOS). Claude pracuje autonomicznie: gałąź `claude/…` → PR przez GitHub REST API → zielone CI → scalenie squash → sprawdzenie wdrożenia Pages. Zmiany balansu wchodzą dopiero po decyzji właściciela.
- **Zasady stałe:** nie zmieniać `mob_proto`/`item_proto`, nie wymyślać przedmiotów, bonusów ani dropów; oddzielać dane Metin2 od autorskiego balansu Idle; stare zapisy muszą działać; każda mechanika ma testy; liczby balansu pochodzą z symulacji prawdziwym silnikiem (deterministyczny RNG), nie z pomiarów gry.

## 2. Co zrobiono (PR #19–#42)

### Etap 3 — rebranding i misje (PR #19–#30)
- Nazwa **Stones Chronicles** (tytuł, manifest PWA, ikony, wersja 0.9.0); IndexedDB i format zapisu bez zmian.
- Audyt misji: 30 misji sagi I, 15 pobocznych, 5 rozdziałów kampanii, Biolog — wszystkie osiągalne, nagrody tylko raz. Naprawione blokady starych zapisów, karta „Co dalej?”.
- Decyzje D1–D6: misja 29 = 5 zwycięstw nad Wodzem Orków, Kamienie Duszy osadzane w broni/zbroi, poprawki źródeł przedmiotów Biologa.

### Etap 4 — audyt endgame i progresji 1–120 (PR #31–#32)
- Naprawy: tarcze (slot z `ARMOR_SHIELD`), sprzedaż wybranej sztuki, wygasanie przedmiotów czasowych w walce z bossem.
- Narzędzia: `scripts/endgame-audit.ts`, `scripts/progression-sim.ts` (scenariusze S1–S4, K0–K2, R), profile A–D.
- Wnioski: martwy punkt wyposażenia od poz. 75, brak celów polowania 100+, bossowie niezależni od ekwipunku.

### Etap 5 — P1, P2, E1 (PR #33–#34)
- **P1:** atak magiczny broni z `item_proto` liczony jak w Metin2.
- **P2:** szybkość ataku z broni i bransolet (limit +100% razem z Biologiem).
- **E1:** nowa krzywa EXP (tabela 1–119): postać z dobrym ekwipunkiem (scenariusz R) ≈ **150 h do poz. 75**; od 75 koszt +1%/poziom; nagrody misji przeliczone proporcjonalnie. Narzędzie: `scripts/calibrate-exp-curve.ts`.
- Korekta własnego błędu pomiaru (postać pomiarowa kończyła misje kampanii i zawyżała EXP/h) — liczby etapu 4 przeliczone i opisane.

### Etap 6 — UX ekonomii (PR #35–#36)
- Bilans sesji w podsumowaniu łupów (zabicia, EXP, Yang, koszt mikstur, ostrzeżenie o stracie).
- Potwierdzenie przed sprzedażą przedmiotu z Kamieniami Duszy.

### Etap 7 — G1, T1, Saga II (PR #37–#40)
- **G1 — przerabianie:** przedmiot +9 → następny model +0 według pola `refine` z `item_proto` (przepisy z Wiki: Seon-Pyeong 501, Jae-Seon Kim 610 na Przylądku od poz. 90, zbroje/buty 530). Reguła właściciela: Zatruty miecz +9 → Runiczny Miecz +0. Kamienie Duszy przechodzą na nowy przedmiot. Odłamki Energii u Alchemika (formuła Idle). Mieczy Cyjanitowych i „Smoka Mroku” nie ma w `item_proto`, więc łańcuch broni kończy się na poz. 87.
- **T1 — Przylądek Smoczego Ognia:** mapa od poz. 90 (15 potworów, 5 bossów, 2 Metiny wg Wiki); EXP i łupy do poz. 120 mimo zasady różnicy 20 poziomów — tylko tam.
- **Saga II „Smocze Ognie”:** 22 misje (rozdziały 7–11, poz. 59–116), autorska fabuła, cele z `mob_proto`, pojedynki z Gnoll Lordem i Martyaxwarem (×5). Krzywa od poz. 50 ×1,22, aby utrzymać ≈ 150 h do 75 (wynik: 148,5 h; ≈ 490 h do 120).
- **Decyzja:** tempo 105–120 (≈ 15 h/poziom) zostaje bez zmian — celowo długi endgame.

### Etap 8 — P3, Y5, B1, Healer (PR #41–#42)
- **P3:** `APPLY_EXP_DOUBLE_BONUS` = szansa na podwójny EXP z potworów i bossów (Łuk Niebieskiego Smoka, Pas Mądrości, Jadeitowe Buty, Maska Kifwebe).
- **Y5:** automatyczne Czerwone Mikstury (300/800/1200 PŻ) w sklepie NPC; próg ustawiany suwakiem 0–90% (domyślnie 30%) w panelu bossów i w sklepie; działają w polowaniu, offline i z bossem.
- **B1 — bossowie zależni od ekwipunku:** cios bossa = moc ataku − obrona (min. 15% mocy), bez dawnego limitu 1,2% maks. PŻ; przebicie ignoruje obronę; trucizna od mocy bossa. Mnożnik mocy dla 83 bossów (`src/game/bossPower.ts`) skalibrowany symulacją (`scripts/boss-gear-audit.ts`): najsłabsza specjalizacja z +7 na poziomie bossa wygrywa 2 z 3 walk. Beran-Setaou kalibrowany na pełny endgame.
- **Healer:** leczenie w walce z bossem działa z 5% skuteczności (wcześniej Szaman Healer wygrywał ≈ 99% walk nawet na +0). Leczenie w polowaniu bez zmian.
- **S1-W (Sura Weapon):** bez zmian — decyzja właściciela.

Wyniki walk z bossami po etapie 8 (8 specjalizacji × 83 bossów × 3 próby, postać na poziomie bossa, bez Kamieni Duszy, alchemii, Biologa, chowańca i mikstur PŻ):

| Ulepszenie | Wygrane | Healer |
|---|---|---|
| przed B1 (+0…+9) | ≈ 90% niezależnie od ulepszenia | ≈ 99% |
| +0 | 22% | 32% |
| +4 | 41% | 53% |
| +7 | 87% | 98% |
| +9 | 95% | 99% |

## 3. Tempo gry (symulacja, scenariusz R — dobry ekwipunek, mediana 8 specjalizacji)

| Do poziomu | 30 | 50 | 75 | 90 | 105 | 120 |
|---|---|---|---|---|---|---|
| Godziny (łącznie) | ≈ 18 | ≈ 52 | **148,5** | ≈ 196 | ≈ 280 | ≈ 490 |

Najwolniejsza Sura Weapon (≈ 780 h do 120), najszybszy Ninja Archer / Szaman (≈ 460–480 h). Na 105–120 ≈ 15 h na poziom.

## 4. Stan techniczny

- 832 testy Vitest (54 pliki), build i type-check zielone, każde scalenie wdrożone na GitHub Pages.
- Zapis: nowe pola opcjonalne (`autoHpPotionPercent`, statystyki sesji) z normalizacją dla starych postaci.
- Najważniejsze pliki: `src/engine/idle.ts` (pętla walki, nagrody), `src/engine/bosses.ts` (bossowie, B1), `src/game/expCurve.ts`, `storyQuests.ts`, `itemEvolution.ts`, `huntMaps.ts`, `potions.ts`, `bossPower.ts`.
- Narzędzia symulacji (`npx tsx`): `scripts/progression-sim.ts`, `calibrate-exp-curve.ts`, `endgame-audit.ts`, `boss-gear-audit.ts`.

## 5. Dokumentacja

- `docs/endgame-progression-audit-2026-12.md` — audyt endgame, sekcje 16–18 opisują etapy 5–8.
- `docs/project-status.md`, `docs/full-experience-roadmap.md` — status i plan.
- `docs/exp-curve-audit-2026-12.md`, `docs/quest-progression-audit-2026-12.md`, `docs/combat-specialization-audit-2026-12.md` (reguły bossów sprzed B1 są tam historyczne).

## 6. Otwarte tematy

- Pomiar na prawdziwym zapisie z iPhone’a (wszystkie liczby to symulacje).
- Ręczny test UX na iPhonie (320–430 px, tryb PWA), m.in. nowy suwak mikstur PŻ.
- Ewentualnie: dalsze źródła wyposażenia 90–105, ulepszanie Kamieni Duszy (nowa mechanika), D7 (`side-09` → `side-12`).
- Treść po poz. 116: saga II kończy się na Martyaxwarze; kolejna opowieść do zaplanowania.
