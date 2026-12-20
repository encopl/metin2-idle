# Smocza Alchemia — naprawa ulepszania klasy, szlifu i „+” (20.12.2026)

## Błąd
- Każdy kamień z Cor Draconis dostaje bonusy dodatkowe, a ulepszanie klasy/szlifu odrzucało jako materiał kamienie z bonusami.
  W praktyce liczył się tylko wybrany kamień, więc ulepszenie było niemożliwe (do tego wymagane było 15 kamieni na klasę, 4 na szlif).
- Wzmocnienie „+” wymaga Smoczej Fasoli, która nie miała żadnego źródła w grze.

## Decyzje właściciela (20.12.2026)
- **Klasa i szlif**: 2 kamienie tego samego rodzaju (i tej samej klasy / szlifu), **60% szans**. Porażka: przepada 1 kamień-materiał,
  wybrany zostaje. Opłaty w Yang bez zmian (klasa 30/50/70/100 tys., szlif 20/30/40/50 tys.). Zastępuje tabele dragon_soul_table.txt.
- **Smocza Fasola**: drop z bossów i kamieni Metin. Autorski balans: 25% na zwycięstwo; rodzaj wg poziomu przeciwnika —
  < 60: Zielona; 60–89: Zielona 70% / Niebieska 30%; ≥ 90: Zielona 50% / Niebieska 35% / Różowa 15%. Szanse „+” bez zmian.

## Szczegóły
- Kamienie z bonusami dodatkowymi są materiałem (ich bonusy przepadają z materiałem); wynik zachowuje szlif, siłę, wariant
  i bonusy wybranego kamienia. Materiał: najpierw nadmiar w stosie wybranego, potem najsłabszy pasujący kamień; założone kamienie
  nigdy nie są materiałem.
- Okno: licznik (np. „6/2”), szansa 60% i skutek porażki; przycisk „Ulepsz szlif” (dawniej „Ulepsz krok”); komunikaty sukcesu i porażki.
- Pliki: `src/game/dragonSoulAlchemy.ts`, `src/engine/bosses.ts`, `src/App.tsx`, testy `dragonSoulAlchemy.test.ts`.

## Testy
- `npm run build`: OK — 66 plików, 966 testów (11 testów starych tabel zastąpione 9 testami nowych reguł i dropu Fasoli).
- Chrome headless (390 px): 6 kamieni z bonusami → licznik 6/2, „Ulepsz klasę” aktywne i wykonane, „Ulepsz szlif” aktywne,
  Fasola widoczna dla „+”, brak błędów JS. Nie testowano na fizycznym iPhonie.
