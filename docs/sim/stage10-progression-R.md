> **SYMULACJA** — wynik modelu (prawdziwy silnik gry, deterministyczny RNG mulberry32), nie pomiar z rozgrywki. Wygenerowano 19.12.2026 (Stage 10).

Polecenie: `npx tsx scripts/progression-sim.ts --scenarios R` (po zmianach Stage 10).

## Pełna symulacja progresji 1–120 (godziny łącznie od poziomu 1, czas samego polowania)

- **R** — Referencja kalibracji: dobry ekwipunek na swój poziom (+4, +7 od 40, +9 od 75), Kamienie Duszy +3 od 50 / +4 od 90, umiejętności, mikstury PE, misje; bez alchemii, Biologa i chowańca

| Scen. | Spec | → 30 | → 50 | → 75 | → 90 | → 105 | → 120 | Wydane Yang (ulepszanie) | Saldo Yang na końcu | Poziomy z ulepszeniem poniżej celu (brak Yang) |
|---|---|---|---|---|---|---|---|---|---|---|
| R | body | 18 | 52 | 148 | 196 | 283 | 498 | 37 140 745 | 86 916 396 | 16 (1–16) |
| R | mental | 19 | 56 | 162 | 211 | 304 | 532 | 37 126 459 | 87 152 739 | 17 (1–17) |
| R | weapon | 18 | 52 | 195 | 272 | 418 | 781 | 37 155 030 | 101 921 328 | 16 (1–16) |
| R | black-magic | 24 | 62 | 148 | 201 | 274 | 483 | 37 140 745 | 104 945 649 | 16 (1–16) |
| R | dragon | 17 | 48 | 140 | 186 | 258 | 461 | 37 140 745 | 100 254 287 | 16 (1–16) |
| R | healer | 17 | 50 | 142 | 187 | 258 | 460 | 37 155 030 | 101 628 527 | 16 (1–16) |
| R | blade | 18 | 55 | 169 | 226 | 330 | 584 | 37 146 995 | 94 138 227 | 16 (1–16) |
| R | archer | 16 | 42 | 128 | 174 | 239 | 481 | 37 155 030 | 94 216 414 | 16 (1–16) |

Udział EXP z misji i osiągnięć (S2/S4) oraz godziny w przedziałach (mediana 8 specjalizacji):

| Scen. | 1–30 | 30–50 | 50–75 | 75–90 | 90–105 | 105–120 | EXP z misji 1–53 (% kosztu) |
|---|---|---|---|---|---|---|---|
| R | 18 | 34 | 96 | 49 | 88 | 228 | 40.0% |
