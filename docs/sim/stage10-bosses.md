> **SYMULACJA** — wynik modelu (prawdziwy silnik gry, deterministyczny RNG mulberry32), nie pomiar z rozgrywki. Wygenerowano 19.12.2026 (Stage 10).

Polecenie: `npx tsx scripts/boss-gear-audit.ts --seeds 3 --specs body,mental,weapon,black-magic,dragon,healer,blade,archer --refines 7,9 [--hp-threshold 50]`. 83 bossów × 8 specjalizacji × 3 próby (seedy deterministyczne), postać na poziomie bossa, najlepszy dostępny ekwipunek, automatyczne Czerwone Mikstury (zapas 500).

## Próg suwaka 90% (próg kalibracji D-B5)
Bossów: 83, specjalizacje: body, mental, weapon, black-magic, dragon, healer, blade, archer, próby: 3
| Ulepszenie | Wygrane (% walk) | Bossowie zawsze wygrani | Bossowie zawsze przegrani | Śr. PŻ po wygranej | Mediana czasu walki | Śr. mikstur PŻ/walka (maks.) |
|---|---|---|---|---|---|---|
| +7 | 82% | 402/664 | 15/664 | 67% | 129 s | 31 (64) |
| +9 | 96% | 605/664 | 8/664 | 85% | 125 s | 29 (61) |

## Próg suwaka 50% (domyślny od PR #46)
Bossów: 83, specjalizacje: body, mental, weapon, black-magic, dragon, healer, blade, archer, próby: 3
| Ulepszenie | Wygrane (% walk) | Bossowie zawsze wygrani | Bossowie zawsze przegrani | Śr. PŻ po wygranej | Mediana czasu walki | Śr. mikstur PŻ/walka (maks.) |
|---|---|---|---|---|---|---|
| +7 | 38% | 89/664 | 239/664 | 49% | 91 s | 21 (49) |
| +9 | 77% | 378/664 | 50/664 | 55% | 111 s | 23 (48) |

## Wybrani bossowie i bossowie 103–110 (% wygranych walk, 8 specjalizacji × 3 próby)

| Boss (poz.) | +7 @90% | +9 @90% | +7 @50% | +9 @50% | mikstur/walkę +7@90% | mediana czasu +7@90% | specjalizacje 0/3 przy +7@90% |
|---|---|---|---|---|---|---|---|
| Wódz Orków (50) | 100% | 100% | 50% | 88% | 13 | 54 s | 0/8 |
| Beran-Setaou (97) | 0% | 0% | 0% | 0% | 7 | 32 s | 8/8 |
| Gnoll Lord (103) | 83% | 100% | 17% | 100% | 34 | 146 s | 0/8 |
| Rakszas (103) | 92% | 100% | 21% | 92% | 34 | 149 s | 0/8 |
| Lemur Hrabia (103) | 71% | 100% | 8% | 100% | 33 | 144 s | 0/8 |
| Generał Kappa (103) | 50% | 100% | 8% | 88% | 30 | 130 s | 0/8 |
| Trupia Twarz (103) | 96% | 100% | 33% | 100% | 31 | 150 s | 0/8 |
| Generał Lobster (103) | 62% | 100% | 8% | 92% | 31 | 132 s | 0/8 |
| Arges (104) | 88% | 100% | 25% | 92% | 34 | 148 s | 0/8 |
| Główny Gnoll Strażnik (105) | 92% | 100% | 42% | 88% | 48 | 180 s | 0/8 |
| Martyaxwar (105) | 79% | 100% | 29% | 100% | 48 | 172 s | 0/8 |
| Straż Przyboczna Lemur (105) | 100% | 100% | 71% | 92% | 48 | 181 s | 0/8 |
| Tryton (105) | 87% | 96% | 46% | 46% | 47 | 178 s | 0/8 |
| Czerwony Wódz (105) | 67% | 96% | 8% | 58% | 41 | 158 s | 0/8 |
| Brutalna Trupia Twarz (105) | 75% | 88% | 29% | 75% | 33 | 128 s | 0/8 |
| Król Krabbs (105) | 71% | 92% | 29% | 75% | 42 | 144 s | 0/8 |
| Kapitan Shrack (105) | 83% | 100% | 4% | 96% | 33 | 144 s | 0/8 |
| Aku-Boku (105) | 92% | 100% | 8% | 96% | 33 | 148 s | 0/8 |
| Arboretum (105) | 83% | 100% | 21% | 100% | 32 | 147 s | 0/8 |
| Sycomor (105) | 67% | 100% | 25% | 100% | 32 | 142 s | 1/8 |
| Polifem (106) | 96% | 100% | 58% | 83% | 48 | 181 s | 0/8 |
| Rzygacz (106) | 96% | 100% | 33% | 96% | 34 | 151 s | 0/8 |
| Brutalny Czerwony Wódz (107) | 58% | 96% | 8% | 62% | 36 | 142 s | 0/8 |
| Król Wobba (107) | 75% | 100% | 37% | 92% | 48 | 172 s | 0/8 |
| Ogr Maximus (107) | 100% | 100% | 79% | 100% | 48 | 181 s | 0/8 |
| Szel (107) | 46% | 100% | 0% | 83% | 30 | 128 s | 2/8 |
| Razador (108) | 42% | 96% | 8% | 46% | 37 | 130 s | 1/8 |
| Nemere (108) | 79% | 100% | 46% | 88% | 48 | 167 s | 0/8 |
| Wierzbolud (110) | 71% | 100% | 42% | 71% | 41 | 162 s | 0/8 |
| Eoten (110) | 88% | 100% | 46% | 67% | 44 | 177 s | 0/8 |
| Skouman (110) | 67% | 100% | 25% | 75% | 39 | 154 s | 0/8 |
| Se-Rang (110) | 79% | 96% | 50% | 87% | 43 | 152 s | 0/8 |
| Jin-Hee (110) | 75% | 100% | 33% | 83% | 42 | 152 s | 0/8 |

| Specjalizacja | +7 @90% | +9 @90% | +7 @50% | +9 @50% |
|---|---|---|---|---|
| body | 76% | 96% | 33% | 77% |
| mental | 84% | 96% | 36% | 77% |
| weapon | 75% | 93% | 25% | 64% |
| black-magic | 79% | 94% | 31% | 76% |
| dragon | 84% | 96% | 37% | 77% |
| healer | 85% | 97% | 53% | 84% |
| blade | 87% | 98% | 46% | 80% |
| archer | 86% | 97% | 41% | 82% |
