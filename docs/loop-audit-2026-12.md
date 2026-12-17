# Audyt pętli rozgrywki — grudzień 2026

Zakres tej iteracji: ekwipunek/plecak, dropy mobów i zwojów, zapis/import postaci, symulacja walki (`idle.ts`).
Środowisko audytu nie miało lokalnego Vitest/Vite ani WebKit; wynik testów rozstrzyga CI.

## Naprawione
- **Metin traktowany jak zwykły potwór przy dropie zwojów** — `/^metin\\b/i` w literale regex szukał dosłownego `\`. Teraz `isMetinStoneName()` (testy jednostkowe + test integracyjny `simulate`).
  Skutek zmiany: zabicie Metina poziomu ≥50 może dać Zwój Błogosławieństwa niezależnie od poziomu postaci (zgodnie z istniejącymi regułami `eligibleRefineScrollDrops`). Szansa 5% pozostaje bez zmian.

## Sprawdzone bez znalezionych błędów
- Stackowanie i unikalne ID w `addInventoryItem` / `addInventoryUnitSafely` (poziom ulepszenia, wygasanie, dopalacze alchemii).
- Zakładanie/zdejmowanie: ograniczenia klasy i poziomu, zwrot poprzedniego przedmiotu, czasowe kostiumy, kolejka zapisów (`updateCharacter` w transakcji).
- Walidacja importu zapisu (plecak, ekwipunek, Wieża Demonów, questy).

## Do decyzji właściciela (gameplay, nie zmieniano)
1. Przy różnicy poziomów ≥16 gracz nie dostaje EXP ani dropu, ale **dostaje Yang** i postęp kampanii/zadań/kontraktów/osiągnięć. Można farmić questy i Yang na bardzo słabych mobach. Propozycja: nie liczyć postępu zadań dla przeciwników z różnicą ≥16 albo pozostawić jako świadomą wygodę.
2. Efekt naprawy Metinów (wyżej) zwiększa dostępność zwojów dla niskich poziomów postaci z Metinów lvl ≥50 — to jedyne miejsce, gdzie niski poziom postaci dostaje taki drop.

## Jeszcze nieaudytowane
Ekonomia EXP/Yang na minutę per zakres poziomów, koszty ulepszeń, wszystkie 8 specjalizacji i skille, misje/NPC, Biolog/Chowańce/Wyprawy pod kątem nagród, układ mobilny 320–430 px. Ręczny test iOS pozostaje po stronie właściciela.
