> **SYMULACJA** — wynik modelu (prawdziwy silnik gry, deterministyczny RNG), nie pomiar z rozgrywki. Wygenerowano 19.12.2026 skryptami `scripts/stage9-audit.ts`, `scripts/boss-gear-audit.ts`, `scripts/progression-sim.ts`.

Bossów: 83, specjalizacje: body, mental, weapon, black-magic, dragon, healer, blade, archer, próby: 3
| Ulepszenie | Wygrane (% walk) | Bossowie zawsze wygrani | Bossowie zawsze przegrani | Śr. PŻ po wygranej | Mediana czasu walki |
|---|---|---|---|---|---|
| +0 | 22% | 87/664 | 459/664 | 20% | 95 s |
| +4 | 41% | 178/664 | 295/664 | 23% | 122 s |
| +7 | 87% | 473/664 | 19/664 | 28% | 138 s |
| +9 | 95% | 590/664 | 10/664 | 41% | 128 s |
## E. Bossowie — podsumowanie `boss-gear-audit.ts` (8 specjalizacji × 83 bossów × 3 próby, postać na poziomie bossa)

| Spec | +0 | +4 | +7 | +9 |
|---|---|---|---|---|
| body | 10% | 33% | 81% | 92% |
| mental | 12% | 30% | 85% | 92% |
| weapon | 10% | 22% | 71% | 90% |
| black-magic | 27% | 39% | 87% | 92% |
| dragon | 22% | 37% | 84% | 98% |
| healer | 32% | 53% | 98% | 99% |
| blade | 34% | 67% | 96% | 98% |
| archer | 27% | 51% | 92% | 97% |

Bossowie przegrywani przez jakąś specjalizację nawet z +9 (3): Beran-Setaou (97: body, mental, weapon, black-magic, dragon, healer, blade, archer); Tryton (105: black-magic); Polifem (106: mental).

Bossowie wygrywani bez ulepszeń (+0) przez ≥ 6 z 8 specjalizacji — potencjalnie „banalni” (3): Elit. Dziewięć Ogonów (97); Ogr Maximus (107); Razador (108).

Zależność od RNG przy +7: 172 z 664 par boss×specjalizacja ma wynik 1/3 lub 2/3 (wynik zależy od losowania), reszta 0/3 albo 3/3.

Progresja trudności (średni odsetek wygranych 8 specjalizacji w przedziałach poziomu bossa):

| Poziom bossa | Bossów | +0 | +7 |
|---|---|---|---|
| 1–39 | 1 | 33% | 100% |
| 40–59 | 7 | 27% | 98% |
| 60–79 | 20 | 7% | 90% |
| 80–94 | 12 | 9% | 82% |
| 95–104 | 19 | 15% | 84% |
| 105–110 | 24 | 44% | 85% |

## E2. Beran-Setaou (poz. 97, walka na 900 ciosów) — wygrane z 3 prób

| Spec | 97 R | 97 C | 97 D | 105 D | 120 R | 120 D |
|---|---|---|---|---|---|---|
| body | 0/3, 17 s, 1 mikstur | 3/3, 761 s, 148 mikstur | 3/3, 697 s, 1 mikstur | 3/3, 697 s, 1 mikstur | 0/3, 25 s, 3 mikstur | 3/3, 695 s, 0 mikstur |
| mental | 0/3, 21 s, 2 mikstur | 3/3, 761 s, 149 mikstur | 3/3, 697 s, 1 mikstur | 3/3, 697 s, 1 mikstur | 0/3, 25 s, 3 mikstur | 3/3, 697 s, 0 mikstur |
| weapon | 0/3, 22 s, 2 mikstur | 3/3, 761 s, 149 mikstur | 3/3, 697 s, 0 mikstur | 3/3, 697 s, 0 mikstur | 0/3, 25 s, 2 mikstur | 3/3, 697 s, 0 mikstur |
| black-magic | 0/3, 17 s, 1 mikstur | 3/3, 628 s, 117 mikstur | 3/3, 565 s, 0 mikstur | 3/3, 565 s, 0 mikstur | 0/3, 20 s, 2 mikstur | 3/3, 565 s, 0 mikstur |
| dragon | 0/3, 21 s, 2 mikstur | 3/3, 761 s, 132 mikstur | 3/3, 698 s, 0 mikstur | 3/3, 698 s, 0 mikstur | 0/3, 22 s, 2 mikstur | 3/3, 698 s, 0 mikstur |
| healer | 0/3, 25 s, 3 mikstur | 3/3, 761 s, 137 mikstur | 3/3, 698 s, 1 mikstur | 3/3, 698 s, 1 mikstur | 0/3, 26 s, 2 mikstur | 3/3, 698 s, 0 mikstur |
| blade | 0/3, 17 s, 1 mikstur | 3/3, 439 s, 81 mikstur | 3/3, 412 s, 0 mikstur | 3/3, 412 s, 0 mikstur | 0/3, 27 s, 2 mikstur | 3/3, 412 s, 0 mikstur |
| archer | 0/3, 17 s, 1 mikstur | 3/3, 463 s, 85 mikstur | 3/3, 495 s, 0 mikstur | 3/3, 495 s, 0 mikstur | 0/3, 27 s, 2 mikstur | 3/3, 495 s, 0 mikstur |

## F. Powyżej poz. 120 (brak twardego limitu poziomu): cele dające nagrody, wojownik body, profil D

| Poz. | Koszt poziomu | Potwory z nagrodami (bez bossów) | Najlepszy cel | Zab./h | EXP/h | Godz. na poziom |
|---|---|---|---|---|---|---|
| 118 | 24 392 822 | 55 | Czerwony Asasyn (96) | 835 | 2 545 915 | 9.6 |
| 120 | 24 807 839 | 27 | Czerwony Asasyn (96) | 832 | 2 536 768 | 9.8 |
| 121 | 25 053 461 | 17 | Frost Golem (103) | 747 | 2 371 725 | 10.6 |
| 122 | 25 299 083 | 15 | Frost Golem (103) | 752 | 2 387 600 | 10.6 |
| 124 | 25 790 327 | 8 | Frost Beard (105) | 334 | 3 245 478 | 7.9 |
| 125 | 26 035 950 | 3 | Ember Flame Chieftain (107) | 0 | 0 | ∞ |
| 126 | 26 281 572 | 3 | Ember Flame Chieftain (107) | 0 | 0 | ∞ |

