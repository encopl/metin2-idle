# Regresja pełnej progresji 1–120 (Stage 9, 19.12.2026)

> **SYMULACJA** (scenariusz R, `scripts/progression-sim.ts --scenarios R`) + testy Vitest. Nie pomiar z gry.

## 1. Czas (mediana 8 specjalizacji)

| Przedział | 1–30 | 30–50 | 50–75 | 75–90 | 90–105 | 105–116 | 116–120 | Razem do 120 |
|---|---|---|---|---|---|---|---|---|
| Godziny | 18 | 34 | 96 | 49 | 88 | ≈ 160 | ≈ 67 | ≈ 490 |

Wynik identyczny przed i po wdrożeniu Sagi III.

## 2. Przegląd przedziałów

| Przedział | Mapy / cele | Misje | EXP / drop / ekwipunek | Bossowie | Przeżywalność, mikstury | Status |
|---|---|---|---|---|---|---|
| 1–30 | cele sagi i kampanii | Saga I rozdz. 1–4, poboczne, kampania | ok; Yang poniżej celu +4 do poz. 16–17 (oczekiwane) | Wódz Orków od 50 | 0 śmierci (R) | ✓ |
| 30–50 | cele sagi (Lykos, Scrofa, Bera, Tigris, pająki) | Saga I rozdz. 5–6 (zbieranie przedmiotów z dropu) | ok | 40–59: +7 = 98% | 0 śmierci | ✓ |
| 50–75 | Góra Sohan, Świątynia Hwang, Pustynia Yongbi, Ognista Ziemia | Saga II rozdz. 7–8 | ok | 60–79: +7 = 90% | 0 śmierci | ✓ |
| 75–90 | Czerwony Las, Piekielne Katakumby | Saga II rozdz. 8–9 | broń 87 / zbroja 80 przez G1 | 80–94: +7 = 82% | 0 śmierci | ✓ |
| 90–105 | Grota Wygnańców, Przylądek | Saga II rozdz. 10–11 | ekwipunek zamrożony (G2) | 95–104: +7 = 84% | 0 śmierci | ⚠ misja 46 (Sura Weapon, R) |
| 105–116 | Przylądek | Saga II rozdz. 11 | j.w. | 105–110: +7 = 85% | 0 śmierci | ⚠ misje 49, 51 (Weapon, Mental, R) |
| 116–120 | Przylądek | — (Saga III od 120) | j.w. | jw. | 0 śmierci | ✓ (długi grind, zgodnie z decyzją) |

## 3. Techniczne punkty kontrolne

- **Dostępność map:** Przylądek od 90 (test `huntMaps`), reguła nagród do 120.
- **Misje:** każda saga przechodzi w całości w testach (`questProgression`, `sagaThree`); nagrody tylko raz; stare zapisy bez
  pól decyzji działają; zapis po Sadze II poprawnie odblokowuje Sagę III na 120.
- **Ulepszanie:** testy `refinement*`, `itemEvolution` bez zmian — zielone.
- **Koszty mikstur:** mikstury PE są wliczone w saldo Yang netto symulacji R (saldo dodatnie na każdym poziomie od 17); mikstury PŻ pomijalne w polowaniu (0–1/h przy B, 0 przy R), w walkach z bossami 0–4 na walkę.
- **Stare zapisy / offline:** testy `save.test.ts`, `idle.test.ts` (limit offline 8 h, `IDLE_BALANCE.offlineCapSeconds`) — zielone.
  Zmiany etapu 9 nie dotykają formatu zapisu ani bazy Dexie.
- **Kontynuacja po długim offline:** limit 8 h niezmieniony; nowe misje nie mają liczników czasu.

## 4. Znalezione i naprawione

- Dziennik sagi w interfejsie ukrywał Sagę II (rozdziały 7–11) i pokazywał „x/6” rozdziałów — naprawione, test regresji.
- Literówka w narzędziu audytu (`c.story` → `c.storyQuests`) — naprawione.

## 5. Wymaga decyzji

D-S1 (cele S_KNIGHT w Sadze II), D-C1 (limit poziomu), D-B1/B2/B3 (bossowie), G2 (zbroje 90–105), D-S3 (Saga III na
116–119). Zob. `docs/open-balance-decisions.md`.

## Stage 11 — regresja po decyzjach D-10-0…D-10-4 (19.12.2026)

SYMULACJA `progression-sim.ts --scenarios R`: godziny do 120 = 452–778 h (identycznie jak po decyzjach Stage 10),
wydatki na ulepszanie ≈ 58 mln Yang, saldo końcowe 41–83 mln. Szczegóły: `docs/sim/stage11-endgame-validation.md`.
