# Stones Chronicles — raport dla ChatGPT: Stage 12 — UI/UX Overhaul (19.12.2026)

Kontynuacja `docs/raport-dla-chatgpt-2026-12-19-stage9.md`. Ten dokument opisuje Stage 12 (PR #52 i #53).
Stage 12 zmienia **wyłącznie interfejs** — mechanika, balans, zapis (Dexie) i VNUM-y są bez zmian.

## 1. Projekt w skrócie

- Gra: Stones Chronicles — jednoosobowe idle MMORPG (PWA) inspirowane Metin2; poziomy 1–120, 8 specjalizacji, offline do 8 h.
- Repo: https://github.com/encopl/metin2-idle · gra: https://encopl.github.io/metin2-idle/
- Stack: React 18 + TypeScript + Vite + Dexie + Vitest; wdrożenie GitHub Pages.
- Tryb pracy: właściciel gra i decyduje z iPhone'a; Claude pracuje autonomicznie (gałąź `claude/…` → PR → zielone CI →
  merge → kontrola Pages).

## 2. Punkt wyjścia (audyt UI)

- Cały interfejs w jednym `App.tsx` (1443 linie), 10 zakładek w siatce 5 × 2 u góry: Postać, Wyprawy, Wieża, Ekwipunek,
  Alchemia, Bestiariusz, Questy, Biolog, Świat, Opcje.
- Przeładowane ekrany: Postać (karta + kompani + umiejętności + walka + dziennik), Ekwipunek (ok. 15 sekcji: sklep, mikstury,
  Kamienie Duszy, wyposażenie, plecak, zwoje, ścieżki ulepszania, katalogi Wiki), Questy (saga, wątki, osiągnięcia, kampania,
  zlecenia, archiwum Wiki).
- Duplikaty i chaos: suwak mikstur w dwóch miejscach; usługi NPC rozrzucone (sklep w Ekwipunku, kowal w plecaku, rozmowy
  z NPC w Świecie); wybór celu farmy ukryty w Bestiariuszu.
- Brak dashboardu i powiadomień.

## 3. Co zrobiono

### Nawigacja (PR #52)
Stały dolny pasek z 6 zakładkami (ikona, podpis, badge) i paskiem sekcji w każdej zakładce:

| Zakładka | Sekcje |
|---|---|
| Pulpit | dashboard (jeden widok) |
| Postać | Karta postaci · Umiejętności · Kompani i bonusy · Osiągnięcia |
| Ekwipunek | Wyposażenie i plecak · Kamienie Duszy · Smocza Alchemia · Wygląd broni |
| Walka | Polowanie · Bossowie · Wieża Demonów · Wyprawy |
| NPC | Handlarz · Kowal · Ewolucje · Alchemik · Biolog · Mieszkańcy świata |
| Więcej | Questy · Bestiariusz · Mapa i świat · Przedmioty · Ustawienia i zapis |

- Zakładka pamięta ostatnio otwartą sekcję; ponowne dotknięcie aktywnej zakładki wraca do sekcji domyślnej.
- Przyklejony górny pasek statusu: postać, poziom, paski PŻ / PE / EXP, Yang, bieżąca aktywność.
- Item Shop nie istnieje i nie został dodany.

### Pulpit
Status postaci, aktualna aktywność (polowanie / boss / wyprawa / Wieża), „Wymaga uwagi”, statystyki farmy (EXP/min,
Yang/min, czas zabicia, bezpieczeństwo celu), „Co dalej?”, postęp (saga, osiągnięcia, Biolog, Wieża, bossowie), ostatnie
zdarzenia, skróty. Każde powiadomienie prowadzi do akcji, np. „3 punkty statusu do rozdania” → Postać, „Gotowe nagrody
osiągnięć” → Osiągnięcia, łupy z sesji → podsumowanie sprzedaży, brak mikstur → Handlarz, wstrzymana walka → Polowanie.
Te same powiadomienia zasilają badge na pasku.

### Porządki
- Usługi NPC zebrane w jednej zakładce; Kowal pokazuje przedmioty gotowe do ulepszenia, Ewolucje — przedmioty +9 i receptury,
  Alchemik — rozbijanie na Odłamki Energii. Kowale Wieży Demonów (Jubiler, Brońmistrz, Płatnerz) mają odnośnik do Wieży.
- Akcje przedmiotu (ulepsz, przerób, rozbij) mają jedną implementację, używaną w Plecaku i u NPC.
- Archiwa Wiki i informacje drugorzędne w zwijanych sekcjach.
- Komunikaty nad dolnym paskiem, znikają po 7 s.
- Desktop (≥ 900 px): szerokość do 1120 px, Pulpit i listy w dwóch kolumnach.
- Teksty w grze wskazujące zakładki zaktualizowane (np. „Walka → Bossowie”).

### Pliki
- Nowe: `src/game/uiNavigation.ts` (zakładki, sekcje, powiadomienia, badge), `src/AppNavigation.tsx` (BottomNav, SubTabs,
  StatusBar, Fold), `src/game/uiNavigation.test.ts`.
- Zmienione: `src/App.tsx` (nawigacja i Pulpit; logika gry bez zmian), `src/style.css`, teksty w `PlayerGuidancePanel.tsx`,
  `storyQuests.ts`, `potions.ts`, `playerGuidance.ts`.

## 4. Decyzje właściciela (zaakceptowane 19.12.2026)

- **U-12-1:** pełny warsztat ulepszania i ewolucji u NPC, a w Plecaku zostają te same przyciski jako skrót.
- **U-12-2:** Osiągnięcia w zakładce Postać.
- **U-12-3:** katalog przedmiotów przeniesiony do Więcej → Przedmioty.

## 5. Testy

- `tsc -b`, `npm run build`: OK. Vitest: 62 pliki, **916 testów** (było 904; 12 nowych dla nawigacji).
- Headless Chromium (build produkcyjny), 320 / 390 / 1280 px: wszystkie 6 zakładek i 23 sekcje — bez przewijania poziomego
  i bez błędów JS. Scenariusz: nowa postać → powiadomienie → przyjęcie misji → wybór celu farmy → statystyki na Pulpicie →
  Bestiariusz → rozmowa z NPC i przejście do usługi → pamięć sekcji → eksport/import → przeładowanie (zapis zachowany).
- CI i wdrożenie GitHub Pages: zielone dla PR #52 i #53.
- **Nie testowano na fizycznym iPhonie ani w trybie PWA na iOS.**

## 6. Otwarte

- Checklista iPhone: safe area u góry (pasek statusu) i u dołu (dolny pasek nad wskaźnikiem Home), przewijanie paska
  sekcji palcem, tryb PWA.
- Pulpit na telefonie ma 8 kart — do oceny przez właściciela, czy część zwinąć lub usunąć.

Raport techniczny: `docs/stage-12-ui-ux-overhaul-2026-12.md`.
