# Metin2 Idle — raport stanu projektu dla ChatGPT (18.12.2026)

Ten dokument streszcza pracę wykonaną 18.12.2026 (etap 2: audyt walki, ekonomii i systemów długoterminowych) wraz z decyzjami właściciela. Służy jako kontekst do dalszej rozmowy o projekcie.

## 1. Projekt w skrócie

- **Gra:** Metin2 Idle — jednoosobowe idle MMORPG w przeglądarce (PWA), inspirowane Metin2. Działa offline, postęp liczony jest także po zamknięciu gry (do 8 h).
- **Repozytorium:** https://github.com/encopl/metin2-idle (gałąź `main`), **gra:** https://encopl.github.io/metin2-idle/
- **Technologia:** TypeScript, React 18, Vite, Dexie (IndexedDB), Vitest. Wdrożenie: GitHub Pages przez GitHub Actions („Build and type-check”, „Deploy playable PWA to GitHub Pages”).
- **Właściciel** pracuje wyłącznie na iPhonie (Safari/iOS), nie uruchamia lokalnie środowiska. Prace wykonuje Claude autonomicznie: gałąź `claude/...` → PR przez GitHub REST API → zielone CI → scalenie squash → weryfikacja wdrożenia.
- **Zasady stałe:** nie zmieniać danych źródłowych (`mob_proto`, `item_proto`) ani zatwierdzonej krzywej EXP; nie wymyślać dropów i nagród bez danych lub zgody właściciela; oddzielać dane Metin2 od autorskiego balansu Idle; każda zmiana zapisu musi działać ze starymi postaciami; każda mechanika ma testy; decyzje balansowe podejmuje właściciel na podstawie konkretnych propozycji.

## 2. Architektura walki (najważniejsze pliki)

- `src/engine/idle.ts` — pętla sekundowa `simulate()` (polowanie online/offline, Wieża Demonów, wyprawy), nagrody, drop, wybór umiejętności (`selectCombatSkill`, `selectCombatSkillWithPotion`), regeneracja.
- `src/engine/bosses.ts` — walki z bossami (`simulateBossFight`), reguła solo: minimum PŻ bossa/180 na cios (+ regeneracja bossa), obrażenia bossa ograniczone do 1,2% maks. PŻ gracza na cios.
- `src/game/classSkills.ts` — 8 specjalizacji × 6 umiejętności (koszty PE i cooldowny z polskiej Wiki).
- `src/game/demonTower.ts` — Wieża Demonów (34 etapy, zatwierdzony balans).
- Nowe moduły z tego dnia: `shop.ts`, `potions.ts`, `lootSession.ts`, `questItemDrops.ts`, `mobNames.ts`, komponent `LootSummaryPanel.tsx`.
- Narzędzia symulacyjne: `scripts/combat-audit.ts`, `scripts/yang-audit.ts` (uruchamiane przez `npx tsx`, deterministyczny RNG, postać referencyjna bez ekwipunku).

8 specjalizacji: Wojownik (body, mental), Sura (weapon, black-magic), Szaman (dragon, healer), Ninja (blade, archer).

## 3. Co zrobiono 18.12.2026 (PR #14–#18)

### PR #14 — audyt walki 8 specjalizacji (12 naprawionych błędów)
1. Premia szybkości ataku poniżej +100% nie działała (zegar ataku był zerowany).
2. Leczenie szamana nigdy się nie rzucało (ataki zużywały PE) — wspólny wybór umiejętności z priorytetem leczenia i rezerwą PE.
3. Śmierć gracza była darmowym leczeniem (przeciwnik zachowywał utracone PŻ) — teraz przeciwnik się odnawia.
4. Postać z 0 PŻ walczyła dalej.
5. Walka z bossem bez rozstrzygnięcia blokowała postać na zawsze — przycisk „Wycofaj się”.
6. Po wygranej z bossem offline przepadała reszta sesji (do 8 h).
7. Symulacja bossa modyfikowała przekazany zapis.
8. Tick online gubił niepełne sekundy (do ok. 37% czasu w Safari).
9. Kostiumy czasowe wygasały na początku okna offline.
10. Mylący komunikat „przebicie” przy magii.
11. Rekordy-zaślepki „????”/„NoNAme” w poleceniach polowania i zleceniach.
12. Rozbieżność rankingu celów z symulacją.
Dodano testy „10 minut offline = 600 ticków online” oraz cooldowny/koszty PE dla każdej specjalizacji.

### PR #15 — audyt ekonomii Yang
Dochód z polowania: ok. 20 tys. Yang/h (poz. 10), 70–260 tys./h (poz. 30–75). Wcześniej jedynymi wydatkami były Smocza Alchemia i Kowal Wieży.

### PR #16 — decyzje właściciela (walka i ekonomia)
- **Wieża:** śmierć postaci kończy walkę porażką (postęp piętra bez zmian).
- **Bossowie z regeneracją:** cios nie słabszy niż PŻ/180 + regeneracja na cios — koniec patów (postać fizyczna bez ekwipunku pokonuje bossa swojego poziomu w 3,5–6 min).
- **Regeneracja PŻ:** powolna, 1% maks. PŻ co 10 s (nie w walce z bossem ani w Wieży).
- **Mikstury PE:** Niebieskie Mikstury (+100/250/400 PE, 120/360/700 Yang z item_proto) w sklepie NPC, automatyczne użycie, gdy gotowej umiejętności brakuje PE (przełącznik).
- **Sprzedaż u NPC:** cena sprzedaży ≤ połowa ceny kupna (w danych źródłowych 1 773 przedmioty miały sprzedaż ≥ kupno). Okno „Zdobyte łupy” po sesji walki (powrót offline, koniec walki z bossem, wyłączenie auto walki) z wyborem: sprzedaj / zostaw.
- **Ulepszanie +0–+9:** włączone według tabeli Idle (90%→20%, 1 000→200 000 Yang, porażka nie niszczy przedmiotu); prawdziwy `refine_proto` będzie miał pierwszeństwo.
- **Przewaga 20 poziomów:** brak EXP, Yang i dropu.
- Bez zmian: bazowa regeneracja PE, brak automatycznego limitu walki z bossem.

### PR #17 — audyt systemów długoterminowych
- Naprawiono: premie `HP_REGEN`/`SP_REGEN` (Smocze Kamienie i 120 przedmiotów) nie działały.
- Ustalono: zadania Biologa 3–8 były niewykonalne (brak źródeł przedmiotów końcowych), 1–2 wymagały setek wypraw; bonus wyprawy nie zależał od długości; Smoczy Szafir i Biolog 7–8 miały tylko bonusy PvP.

### PR #18 — decyzje właściciela L1–L5
- **L1 (Biolog i Kamienie Duszy):** przedmiot aktywnego zadania wypada z potworów wskazanych przez polską Wiki (2%; Notatka Przywódcy 20% z bossa), **bez ograniczeń poziomu**; przedmiot końcowy zadania z każdego kamienia Metin (5%). Przedmioty misji fabularnych wypadają mimo przewagi poziomów. Kamienie Duszy do osadzania (+0–+4) z każdego Metinu (5%): poniżej poz. 45 +0–+2, od poz. 45 tylko +3/+4.
- **L2:** jedno losowanie bonusu wyprawy (20%) za każde 30 minut.
- **L3:** Smoczy Szafir z bonusami PvE: obrażenia przeciw potworom, odporność na potwory, krytyk, przeszycie.
- **L4:** działa jeden chowaniec (wybór gracza, domyślnie najsilniejszy).
- **L5:** Biolog 7 → odporność na potwory 10%, Biolog 8 → obrażenia przeciw potworom 8%.

## 4. Stan techniczny

- Testy: 714 testów Vitest + 59 walidatorów Node, wszystkie zielone w CI; TypeScript bez błędów; build Vite poprawny.
- Każdy PR scalony tylko przy zielonym CI; GitHub Pages wdrożony dla każdego commitu na `main`.
- Zapis: nowe pola (`autoMpPotions`, `lootSession`, `activeCompanionId`, `combatState.hpRegenClock`, `permanentBonus.monsterDamageBonusPercent`) są opcjonalne i walidowane; stare zapisy działają bez migracji.
- Ograniczenie: wyniki balansu pochodzą z symulacji postaci referencyjnej bez ekwipunku, nie z gry na prawdziwym zapisie. Wymagane ręczne testy na iPhonie (Safari): okno łupów, sklep, wycofanie z walki z bossem, wybór chowańca, walka w Wieży zakończona śmiercią.

## 5. Dokumentacja w repozytorium

- `docs/combat-specialization-audit-2026-12.md` — audyt walki, tabele symulacji, decyzje D1–D5.
- `docs/yang-economy-audit-2026-12.md` — ekonomia Yang, decyzje Y1–Y4.
- `docs/long-term-systems-audit-2026-12.md` — Biolog, alchemia, chowańce, wyprawy, decyzje L1–L5.
- `docs/project-status.md`, `docs/full-experience-roadmap.md` — stan projektu i roadmapa.

## 6. Otwarte tematy i następne kroki

1. **Audyt misji, NPC i prowadzenia gracza przez progresję** — następny etap w kolejce.
2. **System osadzania Kamieni Duszy** w ekwipunku (kamienie już wypadają, ale nie ma jeszcze slotów).
3. Zawartość szkatułek Biologa (50109–50115) — brak danych, przedmioty nie mają jeszcze funkcji.
4. Audyt UX i Safari/iOS (szerokości 320–430 px, PWA).
5. Analiza endgame 75–120 i propozycje balansu (postać bez ekwipunku na poziomie 90+ zabija 2–16 potworów/h).
6. Pozyskanie wiarygodnej tabeli `refine_proto` (zastąpi tabelę ulepszania Idle).
7. Po zmianach tempa (regeneracja PŻ, mikstury, bossowie) warto ponownie skalibrować krzywą EXP na prawdziwym zapisie.
