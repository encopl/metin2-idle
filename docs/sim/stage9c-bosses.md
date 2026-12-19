> **SYMULACJA** — kalibracja bossów po decyzjach D-B1/D-B2/D-B5 (19.12.2026): automatyczne Czerwone Mikstury (D), najwyższy próg suwaka 90%, zapas 500 na walkę; Razador na +9; Beran bez zmian. `scripts/boss-gear-audit.ts`, 8 specjalizacji × 83 bossów × 3 próby, postać na poziomie bossa.

## Próg 90% (kalibracja)
| Ulepszenie | Wygrane (% walk) | Bossowie zawsze wygrani | Bossowie zawsze przegrani | Śr. PŻ po wygranej | Mediana czasu walki | Śr. mikstur PŻ/walka (maks.) |
|---|---|---|---|---|---|---|
| +0 | 15% | 34/664 | 470/664 | 61% | 84 s | 24 (81) |
| +4 | 36% | 109/664 | 277/664 | 60% | 106 s | 28 (76) |
| +7 | 82% | 402/664 | 15/664 | 67% | 129 s | 31 (64) |
| +9 | 96% | 605/664 | 8/664 | 85% | 125 s | 29 (61) |

## Ten sam stan przy progu 30% (domyślny suwak)
| Ulepszenie | Wygrane (% walk) | Bossowie zawsze wygrani | Bossowie zawsze przegrani | Śr. PŻ po wygranej | Mediana czasu walki | Śr. mikstur PŻ/walka (maks.) |
|---|---|---|---|---|---|---|
| +0 | 1% | 8/664 | 654/664 | 88% | 33 s | 6 (31) |
| +4 | 3% | 8/664 | 623/664 | 48% | 44 s | 9 (46) |
| +7 | 14% | 14/664 | 474/664 | 40% | 62 s | 13 (41) |
| +9 | 35% | 75/664 | 255/664 | 41% | 78 s | 15 (39) |

## Bez mikstur PŻ
| Ulepszenie | Wygrane (% walk) | Bossowie zawsze wygrani | Bossowie zawsze przegrani | Śr. PŻ po wygranej | Mediana czasu walki | Śr. mikstur PŻ/walka (maks.) |
|---|---|---|---|---|---|---|
| +7 | 0% | 0/664 | 664/664 | 0% | 20 s | 0 (0) |
| +9 | 0% | 0/664 | 664/664 | 0% | 21 s | 0 (0) |

## Wybrani bossowie (próg 90%; kolumna „+7 przy 30%” dla porównania; mikstury = średnio na walkę przy +7)

| Boss | +0 | +4 | +7 | +9 | +7 przy 30% | Mikstury |
|---|---|---|---|---|---|---|
| Wódz Orków (50) | 25% | 71% | 100% | 100% | 0% | 13 |
| Polifem (106) | 38% | 54% | 96% | 100% | 12% | 48 |
| Brutalny Czerwony Wódz (107) | 4% | 21% | 58% | 96% | 4% | 36 |
| Ogr Maximus (107) | 62% | 88% | 100% | 100% | 38% | 48 |
| Tryton (105) | 12% | 29% | 87% | 96% | 8% | 47 |
| Nemere (108) | 29% | 75% | 79% | 100% | 0% | 48 |
| Razador (108) | 0% | 8% | 42% | 96% | 0% | 37 |

Mnożniki mocy względem etapu 8: mediana ×3.37 (zakres ×2.75–×9.00). Razador ×0.99 → ×5.47, Wódz Orków ×3.97 → ×14.15, Beran-Setaou bez zmian (×9.57).
