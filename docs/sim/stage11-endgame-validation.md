# Stage 11 — symulacje (19.12.2026)

> Wszystkie liczby to **SYMULACJA** deterministycznym silnikiem gry (mulberry32), nie wyniki rzeczywistej rozgrywki.

Polecenia:

```
S=body,mental,weapon,black-magic,dragon,healer,blade,archer
for t in 90 50 30; do npx tsx scripts/boss-gear-audit.ts --seeds 3 --specs $S --refines 0,4,7,9 --hp-threshold $t --json /tmp/s11/boss-$t.json; done
npx tsx scripts/boss-gear-audit.ts --seeds 10 --specs $S --refines 7,9 --hp-threshold 90 --json /tmp/s11/s10/boss-90.json
npx tsx scripts/stage11-audit.ts economy bosses achievements --boss-dir /tmp/s11
npx tsx scripts/stage9-audit.ts bosses beran --boss-json /tmp/s11/boss-90.json
npx tsx scripts/progression-sim.ts --scenarios R
npx tsx scripts/endgame-audit.ts availability
```

## boss-gear-audit — pełna siatka (3 próby)

### Próg mikstur PŻ 90%

| Ulepszenie | Wygrane (% walk) | Bossowie zawsze wygrani | Bossowie zawsze przegrani | Śr. PŻ po wygranej | Mediana czasu walki | Śr. mikstur PŻ/walka (maks.) |
|---|---|---|---|---|---|---|
| +0 | 16% | 34/664 | 470/664 | 60% | 84 s | 23 (81) |
| +4 | 36% | 93/664 | 267/664 | 60% | 105 s | 28 (76) |
| +7 | 84% | 431/664 | 15/664 | 64% | 133 s | 31 (64) |
| +9 | 96% | 613/664 | 8/664 | 84% | 125 s | 29 (61) |

### Próg mikstur PŻ 50%

| Ulepszenie | Wygrane (% walk) | Bossowie zawsze wygrani | Bossowie zawsze przegrani | Śr. PŻ po wygranej | Mediana czasu walki | Śr. mikstur PŻ/walka (maks.) |
|---|---|---|---|---|---|---|
| +0 | 4% | 11/664 | 614/664 | 54% | 57 s | 13 (43) |
| +4 | 11% | 20/664 | 514/664 | 48% | 64 s | 15 (47) |
| +7 | 41% | 110/664 | 220/664 | 47% | 100 s | 22 (54) |
| +9 | 82% | 454/664 | 42/664 | 52% | 117 s | 24 (46) |

### Próg mikstur PŻ 30%

| Ulepszenie | Wygrane (% walk) | Bossowie zawsze wygrani | Bossowie zawsze przegrani | Śr. PŻ po wygranej | Mediana czasu walki | Śr. mikstur PŻ/walka (maks.) |
|---|---|---|---|---|---|---|
| +0 | 1% | 8/664 | 655/664 | 93% | 34 s | 6 (26) |
| +4 | 3% | 9/664 | 631/664 | 48% | 46 s | 9 (33) |
| +7 | 13% | 22/664 | 488/664 | 39% | 63 s | 13 (45) |
| +9 | 48% | 175/664 | 212/664 | 36% | 90 s | 18 (45) |

### Próg 90%, 10 prób (+7/+9)

| Ulepszenie | Wygrane (% walk) | Bossowie zawsze wygrani | Bossowie zawsze przegrani | Śr. PŻ po wygranej | Mediana czasu walki | Śr. mikstur PŻ/walka (maks.) |
|---|---|---|---|---|---|---|
| +7 | 84% | 248/664 | 8/664 | 65% | 133 s | 31 (64) |
| +9 | 96% | 544/664 | 8/664 | 84% | 125 s | 29 (58) |

## A. Ekonomia endgame (poziom 120) — SYMULACJA

1 h polowania na najlepszym celu z rankingu gry (Przylądek Smoczego Ognia, na 120 ranking według Yang/min). Netto = po Niebieskich Miksturach.

| Spec | Profil | Cel | Zabicia/h | Śmierci | Yang/h brutto | Yang/h netto |
|---|---|---|---|---|---|---|
| body | C | Czerwony Asasyn (96) | 690 | 0 | 320 674 | 226 874 |
| body | D | Czerwony Asasyn (96) | 834 | 0 | 389 348 | 389 348 |
| mental | C | Czerwony Asasyn (96) | 618 | 0 | 286 746 | 189 446 |
| mental | D | Czerwony Asasyn (96) | 846 | 0 | 389 317 | 389 317 |
| weapon | C | Czerwony Asasyn (96) | 435 | 0 | 199 817 | 199 817 |
| weapon | D | Czerwony Asasyn (96) | 618 | 0 | 285 944 | 285 944 |
| black-magic | C | Czerwony Asasyn (96) | 577 | 0 | 265 817 | 265 817 |
| black-magic | D | Czerwony Asasyn (96) | 852 | 0 | 393 566 | 393 566 |
| dragon | C | Czerwony Asasyn (96) | 564 | 0 | 261 323 | 196 923 |
| dragon | D | Czerwony Asasyn (96) | 768 | 0 | 357 411 | 357 411 |
| healer | C | Czerwony Asasyn (96) | 566 | 0 | 261 338 | 206 738 |
| healer | D | Czerwony Asasyn (96) | 787 | 0 | 364 826 | 364 826 |
| blade | C | Czerwony Asasyn (96) | 595 | 0 | 276 399 | 202 899 |
| blade | D | Czerwony Asasyn (96) | 801 | 0 | 370 827 | 370 827 |
| archer | C | Czerwona Amazonka (95) | 905 | 0 | 207 085 | 149 685 |
| archer | D | Czerwona Amazonka (95) | 1092 | 0 | 251 144 | 251 144 |

Mediana netto: profil C 202 899 Yang/h, profil D 370 827 Yang/h.

### Koszt pełnego ekwipunku endgame (tylko Yang; materiały osobno)

| Pozycja | Yang |
|---|---|
| Ulepszenie jednego przedmiotu +0 → +7 (oczekiwany, koszt/szansa) | 325 421 |
| Ulepszenie jednego przedmiotu +0 → +9 (oczekiwany) | 1 742 088 |
| Przerabianie biżuterii 54 → 100: 12 × 5 000 000 | 60 000 000 |
| Zbroja 70+9 → 90 (Angmur) + broń 75+9 → 87 (Jae-Seon Kim) | 10 000 000 |
| Ulepszanie: 8 przedmiotów końcowych + 12 modeli pośrednich biżuterii (85–95) do +9 | 34 841 760 |
| **Razem (przerabianie + ulepszanie)** | **104 841 760** |

Czas sfinansowania samym polowaniem na 120: 517 h (profil C) / 283 h (profil D).
Materiały przerabiania biżuterii: 12 × (2× Zwój Błogosławieństwa, 3× Broszura Szermierki, 100× Odłamek Energii).

### Opłacalność bossów 103–110 (próg mikstur 90%)

Nagroda Yang: 24 600 – 91 780 (mediana 45 000), 34 bossów; Czerwona Mikstura (D) 150 Yang.

| Ulepszenie | % wygranych | Mikstur PŻ / walkę | Koszt mikstur | Śr. czas walki | Oczekiwany zysk / walkę (nagroda × % − mikstury) | Zysk / h walk |
|---|---|---|---|---|---|---|
| +7 | 83% | 39 | 5842 | 151 s | 31 482 | 748 908 |
| +9 | 99% | 37 | 5568 | 149 s | 39 139 | 945 092 |

Zysk/h walk zakłada ciągłe, ręcznie rozpoczynane walki z kolejnymi bossami (34 bossów, każdy z 30-minutowym cooldownem — wystarcza na ciągłą rotację). To górna granica, nie typowa sesja idle.

## B. Bossowie po kalibracji D-10-4 — progi mikstur PŻ 30/50/90% — SYMULACJA

| Próg | +0 | +4 | +7 | +9 | 103–110 +7 | 103–110 +9 | Mikstur PŻ/walkę +7 |
|---|---|---|---|---|---|---|---|
| 30% | 1% | 3% | 13% | 48% | 10% | 77% | 13 |
| 50% | 4% | 11% | 41% | 82% | 37% | 94% | 22 |
| 90% | 16% | 36% | 84% | 96% | 83% | 99% | 31 |

### Wybrani bossowie (średnio 8 specjalizacji)

| Boss (poz.) | +7 @30% | +9 @30% | +7 @50% | +9 @50% | +7 @90% | +9 @90% |
|---|---|---|---|---|---|---|
| Razador (108) | 0% | 4% | 4% | 21% | 17% | 79% |
| Tryton (105) | 25% | 75% | 63% | 88% | 92% | 100% |
| Polifem (106) | 21% | 58% | 63% | 96% | 83% | 100% |
| Ogr Maximus (107) | 21% | 79% | 67% | 96% | 92% | 100% |
| Beran-Setaou (97) | 0% | 0% | 0% | 0% | 0% | 0% |

### Specjalizacje przy progu 90% (wszyscy bossowie / 103–110)

| Spec | +7 | +9 | +7 (103–110) | +9 (103–110) |
|---|---|---|---|---|
| body | 78% | 98% | 74% | 100% |
| mental | 84% | 97% | 83% | 99% |
| weapon | 79% | 94% | 79% | 98% |
| black-magic | 83% | 96% | 79% | 100% |
| dragon | 86% | 96% | 83% | 99% |
| healer | 90% | 97% | 90% | 100% |
| blade | 90% | 97% | 90% | 99% |
| archer | 85% | 97% | 85% | 100% |

Banalni (≥ 75% wygranych przy +0, próg 90%): Skalista Małpa (30), Best. Kapitan (42).
Niemożliwi (0% przy +9): Beran-Setaou (97).
Trudni przy +7 (< 50%, ale wygrywalni z +9): Razador (108) 17% → 79%.
+9 nie poprawia wyniku o ≥ 5 p.p. (poza bossami wygrywanymi w 100% przy +7): Best. Kapitan (42) 96%/100%; Chodząca Małpa (43) 96%/100%; Elit. Ezot. Przyw. (54) 92%/88%; Lord Małp (55) 92%/96%; Królowa Pająków (60) 71%/58%; Hae-Tae (60) 96%/96%; Elit. Duch Ezot. Przyw. (62) 92%/96%; Elit. Dziewięć Ogonów (72) 75%/79%; Król Demonów (75) 96%/100%; Elit. Zjawa Żółt. Tygr. (75) 92%/96%; Duża Zjawa Żółt. Tygr. (75) 96%/100%; Baronówna Pająków (75) 96%/100%; Olbrzymi Duch Drzewa (84) 92%/96%; Piekielny Bastard (89) 88%/92%; Charon (91) 96%/100%; Elit. Zjawa Żółt. Tygr. (97) 96%/100%; Beran-Setaou (97) 0%/0%; Sycomor (105) 96%/100%; Eoten (110) 96%/100%.
Średnio: +7 84% → +9 96% (różnica 12 p.p.).

## C. Osiągnięcia — nagrody (balans Idle)

| Kategoria | Osiągnięć | Yang łącznie | EXP łącznie | Sztuk przedmiotów |
|---|---|---|---|---|
| Walka | 32 | 21 959 970 | 1 753 420 | 24 |
| Postęp | 8 | 10 019 980 | 26 950 | 139 |
| Odkrywanie | 9 | 13 021 350 | 1 028 300 | 372 |
| Łowca | 23 | 1 679 200 | 361 350 | 4 |

Wszystkie osiągnięcia: 72, łącznie 46 680 500 Yang. Osiągnięcia D-10-2: 23 000 000 Yang (49% sumy).
Najwyższe nagrody Yang: Szczyt potęgi 10 000 000; Kronikarz Trzech Sag 10 000 000; Pogromca Smoczego Sanktuarium 10 000 000; Postrach Smoczego Sanktuarium 5 000 000; Pogromca Smoczych Ogni 3 000 000; Koszmar Umarłego Rozpruwacza 2 000 000; Pogromca Berana 1 000 000; Postrach Szczytu Wieży 750 000.
Materiały z D-10-2: 400× Odłamek Energii, 12× Broszura Szermierki, 26× Zwój Błogosławieństwa → wystarczają na 4 z 12 przerobień biżuterii.

## B2. Powtórzenie przy 10 próbach (próg 90%)

Uwaga: ten przebieg mierzył tylko +7 i +9, więc linia „Banalni” (kryterium +0) nie ma tu zastosowania — patrz sekcja B.

### Specjalizacje przy progu 90% (wszyscy bossowie / 103–110)

| Spec | +7 | +9 | +7 (103–110) | +9 (103–110) |
|---|---|---|---|---|
| body | 78% | 97% | 74% | 99% |
| mental | 82% | 96% | 80% | 99% |
| weapon | 79% | 94% | 78% | 99% |
| black-magic | 84% | 97% | 80% | 100% |
| dragon | 85% | 97% | 83% | 99% |
| healer | 90% | 97% | 91% | 100% |
| blade | 89% | 97% | 89% | 99% |
| archer | 86% | 97% | 86% | 100% |

Banalni (≥ 75% wygranych przy +0, próg 90%): brak.
Niemożliwi (0% przy +9): Beran-Setaou (97).
Trudni przy +7 (< 50%, ale wygrywalni z +9): Razador (108) 29% → 88%.
+9 nie poprawia wyniku o ≥ 5 p.p. (poza bossami wygrywanymi w 100% przy +7): Chodząca Małpa (43) 98%/100%; Wódz Orków (50) 98%/100%; Elit. Ezot. Przyw. (54) 90%/89%; Królowa Pająków (60) 73%/73%; Hae-Tae (60) 95%/96%; Lodowa Wiedźma (74) 99%/100%; Elit. Zjawa Żółt. Tygr. (75) 88%/89%; Piekielny Bastard (89) 95%/96%; Generał Huashin (90) 98%/100%; Charon (91) 96%/100%; Azrael (91) 96%/100%; Beran-Setaou (97) 0%/0%; Trupia Twarz (103) 95%/100%; Arboretum (105) 98%/100%; Eoten (110) 95%/100%.
Średnio: +7 84% → +9 96% (różnica 12 p.p.).


## E. Bossowie — podsumowanie `boss-gear-audit.ts` (8 specjalizacji × 83 bossów × 3 próby, postać na poziomie bossa)

| Spec | +0 | +4 | +7 | +9 |
|---|---|---|---|---|
| body | 8% | 33% | 78% | 98% |
| mental | 11% | 30% | 84% | 97% |
| weapon | 6% | 21% | 79% | 94% |
| black-magic | 17% | 32% | 83% | 96% |
| dragon | 18% | 33% | 86% | 96% |
| healer | 18% | 42% | 90% | 97% |
| blade | 25% | 57% | 90% | 97% |
| archer | 21% | 45% | 85% | 97% |

Bossowie przegrywani przez jakąś specjalizację nawet z +9 (1): Beran-Setaou (97: body, mental, weapon, black-magic, dragon, healer, blade, archer).

Bossowie wygrywani bez ulepszeń (+0) przez ≥ 6 z 8 specjalizacji — potencjalnie „banalni” (2): Skalista Małpa (30); Best. Kapitan (42).

Zależność od RNG przy +7: 218 z 664 par boss×specjalizacja ma wynik 1/3 lub 2/3 (wynik zależy od losowania), reszta 0/3 albo 3/3.

Progresja trudności (średni odsetek wygranych 8 specjalizacji w przedziałach poziomu bossa):

| Poziom bossa | Bossów | +0 | +7 |
|---|---|---|---|
| 1–39 | 1 | 100% | 100% |
| 40–59 | 7 | 29% | 96% |
| 60–79 | 20 | 15% | 86% |
| 80–94 | 12 | 21% | 87% |
| 95–104 | 19 | 6% | 79% |
| 105–110 | 24 | 14% | 81% |


## E2. Beran-Setaou (poz. 97, walka na 900 ciosów) — wygrane z 3 prób

| Spec | 97 R | 97 C | 97 D | 105 D | 120 R | 120 D |
|---|---|---|---|---|---|---|
| body | 0/3, 48 s, 10 mikstur | 3/3, 761 s, 155 mikstur | 3/3, 696 s, 34 mikstur | 3/3, 697 s, 26 mikstur | 0/3, 71 s, 15 mikstur | 3/3, 696 s, 24 mikstur |
| mental | 0/3, 61 s, 12 mikstur | 3/3, 761 s, 152 mikstur | 3/3, 696 s, 33 mikstur | 3/3, 697 s, 27 mikstur | 0/3, 92 s, 18 mikstur | 3/3, 697 s, 27 mikstur |
| weapon | 0/3, 54 s, 10 mikstur | 3/3, 761 s, 157 mikstur | 3/3, 697 s, 33 mikstur | 3/3, 697 s, 28 mikstur | 0/3, 97 s, 18 mikstur | 3/3, 698 s, 27 mikstur |
| black-magic | 0/3, 42 s, 9 mikstur | 3/3, 628 s, 124 mikstur | 3/3, 563 s, 26 mikstur | 3/3, 565 s, 22 mikstur | 0/3, 73 s, 15 mikstur | 3/3, 565 s, 21 mikstur |
| dragon | 0/3, 59 s, 11 mikstur | 3/3, 761 s, 139 mikstur | 3/3, 697 s, 31 mikstur | 3/3, 698 s, 23 mikstur | 0/3, 99 s, 18 mikstur | 3/3, 698 s, 22 mikstur |
| healer | 0/3, 57 s, 10 mikstur | 3/3, 761 s, 149 mikstur | 3/3, 697 s, 35 mikstur | 3/3, 698 s, 25 mikstur | 0/3, 99 s, 17 mikstur | 3/3, 698 s, 24 mikstur |
| blade | 0/3, 46 s, 9 mikstur | 3/3, 412 s, 81 mikstur | 3/3, 412 s, 18 mikstur | 3/3, 412 s, 11 mikstur | 0/3, 76 s, 15 mikstur | 3/3, 412 s, 11 mikstur |
| archer | 0/3, 49 s, 9 mikstur | 3/3, 576 s, 115 mikstur | 3/3, 495 s, 22 mikstur | 3/3, 494 s, 17 mikstur | 0/3, 82 s, 15 mikstur | 3/3, 494 s, 16 mikstur |


## Regresja 1–120 (scenariusz R)

## Pełna symulacja progresji 1–120 (godziny łącznie od poziomu 1, czas samego polowania)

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

