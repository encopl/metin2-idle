# Stage 12 — UI/UX Overhaul (19.12.2026)

Cel: uporządkowanie interfejsu bez zmian mechaniki, balansu, zapisu (Dexie) ani VNUM-ów. Żaden system nie został usunięty.

## 1. Audyt stanu przed zmianą

- Jeden plik `App.tsx` (1443 linie), 10 zakładek w siatce 5 × 2 u góry ekranu: Postać, Wyprawy, Wieża, Ekwipunek, Alchemia,
  Bestiariusz, Questy, Biolog, Świat, Opcje.
- Przeładowane ekrany: **Postać** (karta, kompani, PE, status, 6 umiejętności, walka, dziennik — jeden ekran),
  **Ekwipunek** (sklep, suwak mikstur, Kamienie Duszy, wyposażenie, wygląd broni, bonusy, plecak, zwoje, ścieżki ulepszania,
  katalog 60 przedmiotów, dwa archiwa Wiki — ok. 15 sekcji), **Questy** (saga, wątki poboczne, osiągnięcia, kampania, zlecenia,
  archiwum Wiki), **Bestiariusz** (wybór celu farmy + encyklopedia + Przylądek).
- Duplikaty: suwak mikstur PŻ w Ekwipunku i u bossów; rozmowy z NPC w zakładce Świat, a usługi NPC rozrzucone
  (Biolog osobno, kowal w plecaku, sklep w Ekwipunku). Wybór celu polowania ukryty w Bestiariuszu.
- Brak dashboardu i powiadomień — gracz nie wiedział, że ma punkty statusu, nagrody czy łupy do przejrzenia.

## 2. Nowa mapa nawigacji

Stały dolny pasek: **Pulpit | Postać | Ekwipunek | Walka | NPC | Więcej** (ikona, podpis, badge). Każda zakładka ma pasek sekcji.

| Zakładka | Sekcje | Co trafiło (skąd) |
|---|---|---|
| Pulpit | — | Nowy dashboard: status postaci, aktualna aktywność, „Wymaga uwagi”, statystyki farmy, „Co dalej?” (z Postaci), postęp, ostatnie zdarzenia, skróty |
| Postać | Karta postaci · Umiejętności · Kompani i bonusy · Osiągnięcia | statystyki, PE, punkty statusu (Postać); umiejętności (Postać); kompani i bonusy czasowe (Postać); osiągnięcia (Questy) |
| Ekwipunek | Wyposażenie i plecak · Kamienie Duszy · Smocza Alchemia · Wygląd broni | wyposażenie, plecak, bonusy (Ekwipunek); Kamienie Duszy (Ekwipunek); Alchemia (osobna zakładka); nakładki (Ekwipunek) |
| Walka | Polowanie · Bossowie · Wieża Demonów · Wyprawy | karta przeciwnika, auto walka, dziennik (Postać); cel polowania, rekomendacje, Przylądek (Bestiariusz); ustawienia mikstur (Ekwipunek); bossowie i wyprawy (Wyprawy); Wieża (osobna zakładka) |
| NPC | Handlarz · Kowal · Ewolucje · Alchemik · Biolog · Mieszkańcy świata | sklep mikstur (Ekwipunek); ulepszanie, zwoje, ścieżki (Ekwipunek) + odnośnik do kowali Wieży (Jubiler/Brońmistrz/Płatnerz); ewolucje +9 i receptury; rozbijanie na Odłamki Energii; Biolog (osobna zakładka); rozmowy z NPC (Świat) |
| Więcej | Questy · Bestiariusz · Mapa i świat · Przedmioty · Ustawienia i zapis | saga, wątki, zlecenia, kampania, archiwum Wiki (Questy); encyklopedia potworów (Bestiariusz); mapy i umiejętności Wiki (Świat); katalog przedmiotów + archiwa Wiki (Ekwipunek); eksport/import, paczka ikon, dane (Opcje) |

Item Shop nie istnieje i nie został dodany.

## 3. Zmiany UX

- Górny pasek statusu (przyklejony): postać, poziom, paski PŻ / PE / EXP, Yang, bieżąca aktywność; dotknięcie otwiera kartę.
- Powiadomienia Pulpitu zawsze prowadzą do akcji (np. „3 punkty statusu do rozdania” → Postać, „Gotowe nagrody osiągnięć” →
  Osiągnięcia, łupy → podsumowanie sprzedaży, brak mikstur → Handlarz, wstrzymana walka → Polowanie). Te same powiadomienia
  dają badge na dolnym pasku i w paskach sekcji.
- Zakładka zapamiętuje ostatnią sekcję; ponowne dotknięcie aktywnej zakładki wraca do sekcji domyślnej.
- Archiwa Wiki, podgląd ścieżek ulepszania, receptury ewolucji, bonusy wyposażenia i ustawienia mikstur — zwijane (`Fold`).
- Akcje przedmiotu (ulepsz, przerób, rozbij) mają jedną implementację, używaną w szczegółach przedmiotu w Plecaku i u NPC —
  brak dodatkowych kliknięć, brak zdublowanej logiki.
- Komunikat (toast) unosi się nad dolnym paskiem i znika po 7 s.
- Desktop (≥ 900 px): szerokość do 1120 px, Pulpit w dwóch kolumnach, listy bossów/potworów w dwóch kolumnach.
- Teksty nawigacyjne zaktualizowane: „Walka → Bossowie (Polowania na bossów)” (misje sagi, „Co dalej?”), „NPC → Handlarz”
  (pytanie o mikstury), „NPC → Ewolucje” (kowale Przylądka).

## 4. Komponenty

- Nowe: `src/game/uiNavigation.ts` (zakładki, sekcje, mapowanie starych identyfikatorów, powiadomienia, badge),
  `src/AppNavigation.tsx` (`BottomNav`, `SubTabs`, `StatusBar`, `Fold`), `src/game/uiNavigation.test.ts` (12 testów).
- Zmienione: `src/App.tsx` (stan nawigacji, Pulpit, rozmieszczenie istniejących paneli; logika gry bez zmian),
  `src/style.css` (dopisane reguły Stage 12; reguły audytu iOS zachowane), `src/PlayerGuidancePanel.tsx` (etykiety),
  `src/game/storyQuests.ts`, `src/game/potions.ts`, `src/game/playerGuidance.ts` (wyłącznie teksty wskazujące zakładki).

## 5. Testy

- `tsc -b`: OK. `npm run build` (testy node + `tsc -b` + Vitest + Vite): OK. Vitest: 62 pliki, **916 testów** (było 904).
- Chromium (headless, build produkcyjny): wszystkie 6 zakładek i 23 sekcje przy 320, 390 i 1280 px — brak przewijania
  poziomego, brak błędów JS. Scenariusz: utworzenie postaci → powiadomienie → przyjęcie misji → wybór celu farmy →
  statystyki farmy na Pulpicie → wyszukiwanie w Bestiariuszu → rozmowa z NPC i przejście do usługi → pamięć sekcji →
  eksport/import → przeładowanie strony (zapis zachowany).
- **Nie testowano na fizycznym iPhonie ani w trybie PWA na iOS.** Do sprawdzenia ręcznie: safe area u góry (przyklejony
  pasek statusu) i u dołu (dolny pasek nad wskaźnikiem Home), działanie paska sekcji przewijanego palcem.

## 6. Znane problemy / uwagi

- Ikony z m2icondb.com nie ładowały się w środowisku testowym (blokada sieci) — to ograniczenie sandboxa, nie gry.
- Pulpit na telefonie jest długi (8 kart); najważniejsze (status, aktywność, „Wymaga uwagi”) są na górze.

## 7. Decyzje właściciela (zaakceptowane 19.12.2026)

- **U-12-1 (zaakceptowane):** Ulepszanie, zwoje i ewolucje mają pełny „warsztat” w NPC (Kowal, Ewolucje, Alchemik), a w Plecaku zostają
  te same przyciski w szczegółach przedmiotu (skrót, bez kodu podwójnego).
- **U-12-2 (zaakceptowane):** Osiągnięcia umieszczone w zakładce Postać (nie w Więcej).
- **U-12-3 (zaakceptowane):** Katalog przedmiotów (encyklopedia 60 wyników + Wiki) przeniesiony z Ekwipunku do Więcej → Przedmioty.
