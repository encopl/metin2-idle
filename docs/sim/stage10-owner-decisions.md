> **SYMULACJA** — wynik modelu (prawdziwy silnik gry, deterministyczny RNG), nie pomiar z rozgrywki. Wygenerowano 19.12.2026 po wdrożeniu decyzji D-10-0…D-10-3.

## Regresja 1–120 (R) — `npx tsx scripts/progression-sim.ts --scenarios R`

- **R** — Referencja kalibracji: dobry ekwipunek na swój poziom (+4, +7 od 40, +9 od 75), Kamienie Duszy +3 od 50 / +4 od 90, umiejętności, mikstury PE, misje; bez alchemii, Biologa i chowańca

| Scen. | Spec | → 30 | → 50 | → 75 | → 90 | → 105 | → 120 | Wydane Yang (ulepszanie) | Saldo Yang na końcu | Poziomy z ulepszeniem poniżej celu (brak Yang) |
|---|---|---|---|---|---|---|---|---|---|---|
| R | body | 18 | 52 | 148 | 197 | 287 | 505 | 58 045 801 | 42 637 264 | 16 (1–16) |
| R | mental | 19 | 56 | 162 | 212 | 308 | 545 | 58 031 515 | 40 761 369 | 17 (1–17) |
| R | weapon | 18 | 52 | 195 | 271 | 415 | 778 | 58 060 086 | 78 764 778 | 16 (1–16) |
| R | black-magic | 24 | 62 | 148 | 199 | 271 | 480 | 58 045 801 | 82 679 937 | 16 (1–16) |
| R | dragon | 17 | 48 | 140 | 185 | 256 | 452 | 58 045 801 | 56 643 207 | 16 (1–16) |
| R | healer | 17 | 50 | 142 | 186 | 256 | 453 | 58 060 086 | 59 256 739 | 16 (1–16) |
| R | blade | 18 | 55 | 169 | 226 | 325 | 576 | 58 052 051 | 50 302 389 | 16 (1–16) |
| R | archer | 16 | 42 | 128 | 173 | 236 | 470 | 58 060 086 | 55 008 571 | 16 (1–16) |

Udział EXP z misji i osiągnięć (S2/S4) oraz godziny w przedziałach (mediana 8 specjalizacji):

| Scen. | 1–30 | 30–50 | 50–75 | 75–90 | 90–105 | 105–120 | EXP z misji 1–53 (% kosztu) |
|---|---|---|---|---|---|---|---|
| R | 18 | 34 | 96 | 51 | 89 | 234 | 40.0% |

## Bossowie przy progu 90% — `npx tsx scripts/boss-gear-audit.ts --seeds 3 --specs <8 specjalizacji> --refines 7,9`

Bossów: 83, specjalizacje: body, mental, weapon, black-magic, dragon, healer, blade, archer, próby: 3
| Ulepszenie | Wygrane (% walk) | Bossowie zawsze wygrani | Bossowie zawsze przegrani | Śr. PŻ po wygranej | Mediana czasu walki | Śr. mikstur PŻ/walka (maks.) |
|---|---|---|---|---|---|---|
| +7 | 89% | 494/664 | 9/664 | 68% | 135 s | 31 (64) |
| +9 | 97% | 617/664 | 8/664 | 86% | 125 s | 29 (61) |

| Przedział bossów | +7 przed D-10-3 | +7 po D-10-3 |
|---|---|---|
| poz. 1–84 | 90% | 90% |
| poz. 85–102 | 78% | 79% |
| poz. 103–110 | 78% | 94% |

| Boss | +7 przed → po | +9 przed → po |
|---|---|---|
| Razador (108) | 42% → 62% | 96% → 100% |
| Tryton (105) | 87% → 92% | 96% → 100% |
| Brutalny Czerwony Wódz (107) | 58% → 75% | 96% → 100% |
| Szel (107) | 46% → 100% | 100% → 100% |
| Generał Kappa (103) | 50% → 100% | 100% → 100% |
| Beran-Setaou (97) | 0% → 0% | 0% → 0% |

## Dostępność wyposażenia — `npx tsx scripts/endgame-audit.ts availability`

## Dostępność wyposażenia: najwyższy wymagany poziom przedmiotu ze źródłem w grze vs w item_proto

| Spec | weapon | body | head | shield | bracelet | boots | necklace | earrings |
|---|---|---|---|---|---|---|---|---|
| body | 87 / 87 | 90 / 90 | 80 / 80 | 81 / 81 | 100 / 100 | 65 / 65 | 100 / 100 | 100 / 100 |
| mental | 87 / 87 | 90 / 90 | 80 / 80 | 81 / 81 | 100 / 100 | 65 / 65 | 100 / 100 | 100 / 100 |
| weapon | 87 / 87 | 90 / 90 | 80 / 80 | 81 / 81 | 100 / 100 | 65 / 65 | 100 / 100 | 100 / 100 |
| black-magic | 87 / 87 | 90 / 90 | 80 / 80 | 81 / 81 | 100 / 100 | 65 / 65 | 100 / 100 | 100 / 100 |
| dragon | 87 / 87 | 90 / 90 | 80 / 80 | 81 / 81 | 100 / 100 | 65 / 65 | 100 / 100 | 100 / 100 |
| healer | 87 / 87 | 90 / 90 | 80 / 80 | 81 / 81 | 100 / 100 | 65 / 65 | 100 / 100 | 100 / 100 |
| blade | 87 / 87 | 90 / 90 | 80 / 80 | 81 / 81 | 100 / 100 | 65 / 65 | 100 / 100 | 100 / 100 |
| archer | 87 / 87 | 90 / 90 | 80 / 80 | 81 / 81 | 100 / 100 | 65 / 65 | 100 / 100 | 100 / 100 |

Źródła najwyższych przedmiotów (wojownik body):
- weapon: Runiczny Miecz+0 (wym. poz. 87) ← Jae-Seon Kim: Zatruty miecz+9
- body: Pancerz Diabel. Rogu+0 (wym. poz. 90) ← Admirał Angmur: Zbroja Z Czarnej Stali+9
- head: Hełm Mistrza Wojny+0 (wym. poz. 80) ← Płomień (poz. 71) 0.010%; Ognisty Wojownik (poz. 72) 0.010%; Beran-Setaou (poz. 97) 5.000%; Metin Pung-Ma (poz. 75) 0.013%
- shield: Tarcza Tytanów+0 (wym. poz. 81) ← Zły Piekielny Major (poz. 83) 0.015%; Zły Piekielny Rzeźnik (poz. 84) 0.020%; Zły Piekielny Generał (poz. 86) 0.025%; Tartar (poz. 89) 0.080%
- bracelet: Szafirowa Bransoleta+0 (wym. poz. 100) ← Admirał Angmur: Szmaragdowa Bransoleta+9
- boots: Buty Euforii+0 (wym. poz. 65) ← Beran-Setaou (poz. 97) 5.000%
- necklace: Szafirowy Naszyjnik+0 (wym. poz. 100) ← Admirał Angmur: Szmaragdowy Naszyjnik+9
- earrings: Szafirowe Kolczyki+0 (wym. poz. 100) ← Admirał Angmur: Szmaragdowe Kolczyki+9


## D-10-4 — kalibracja bossów 103–110 (po biżuterii 85–100)

Polecenie: `npx tsx scripts/boss-gear-audit.ts --calibrate --levels 103-110 --write` (ta sama metoda co w Stage 9: najwyższy
mnożnik, przy którym najsłabsza z 8 specjalizacji wygrywa ≥ 2 z 3 walk przy +7 i progu 90%; Razador przy +9). Zmiana mnożników
32 bossów: +0…+8% (np. Gnoll Lord 7,87 → 8,15, Razador 5,47 → 5,79). Bossowie spoza 103–110 i Beran bez zmian.

Audyt kontrolny (`boss-gear-audit.ts --seeds 3 --refines 7,9`, 8 specjalizacji, próg 90%):

| Przedział | +7 przed biżuterią | +7 z biżuterią | +7 po kalibracji | +9 po kalibracji |
|---|---|---|---|---|
| poz. 1–84 | 90% | 90% | 90% | 96% |
| poz. 85–102 | 78% | 79% | 79% | 93% |
| poz. 103–110 | 78% | 94% | **83%** | 99% |
| wszyscy | 82% | 89% | **84%** | 96% |

| Boss | +7 (przed / z biżuterią / po kalibracji) | +9 |
|---|---|---|
| Razador (108) | 42% / 62% / 17% | 96% / 100% / 79% |
| Tryton (105) | 87% / 92% / 92% | 96% / 100% / 100% |
| Polifem (106) | 96% / 100% / 83% | 100% |
| Ogr Maximus (107) | 100% / 100% / 92% | 100% |
| Szel (107) | 46% / 100% / 92% | 100% |
| Generał Kappa (103) | 50% / 100% / 79% | 100% |
| Brutalny Czerwony Wódz (107) | 58% / 75% / 67% | 96% / 100% / 100% |
| Nemere (108) | 79% / 96% / 88% | 100% |
