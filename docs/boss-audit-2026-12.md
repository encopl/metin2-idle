# Audyt bossów i trudności (Stage 9, 19.12.2026)

> **Aktualizacja 19.12.2026:** po decyzjach D-B1/D-B2/D-B4/D-B5 bossowie zostali przekalibrowani z miksturami PŻ (próg 90%),
> Razador na +9, bossowie 103–110 dają Yang ×20. Aktualne wyniki: `docs/sim/stage9c-bosses.md`. Poniższe sekcje opisują stan
> sprzed tych decyzji.

> **SYMULACJA**, nie pomiar z gry. `scripts/boss-gear-audit.ts --specs (8) --refines 0,4,7,9` (83 bossów × 8 specjalizacji ×
> 3 próby, postać na poziomie bossa, bez mikstur PŻ, Kamieni Duszy, alchemii, Biologa i chowańca) oraz `scripts/stage9-audit.ts
> bosses beran classes`. Surowe dane: `docs/sim/stage9-bosses.md`. Mnożniki bossów (`bossPower.ts`) — bez zmian.

## 1. Wynik ogólny (zgodny z etapem 8)

| Ulepszenie | Wygrane | Zawsze wygrani | Zawsze przegrani | Śr. PŻ po wygranej | Mediana walki |
|---|---|---|---|---|---|
| +0 | 22% | 87/664 | 459/664 | 20% | 95 s |
| +4 | 41% | 178/664 | 295/664 | 23% | 122 s |
| +7 | 87% | 473/664 | 19/664 | 28% | 138 s |
| +9 | 95% | 590/664 | 10/664 | 41% | 128 s |

Bossowie wymagają coraz lepszego ekwipunku (cel B1 spełniony): +0 → +9 to 22% → 95%.

## 2. Progresja trudności według poziomu bossa

| Poziom bossa | Bossów | +0 | +7 |
|---|---|---|---|
| 40–59 | 7 | 27% | 98% |
| 60–79 | 20 | 7% | 90% |
| 80–94 | 12 | 9% | 82% |
| 95–104 | 19 | 15% | 84% |
| 105–110 | 24 | 44% | 85% |

Bossowie 105–110 są przy +0 wyraźnie łatwiejsi (44%) niż 60–104 (7–15%) — po kalibracji „najsłabsza specjalizacja +7 wygrywa
2/3” zależność od ulepszenia jest u nich słabsza.

## 3. Bossowie banalni i niemożliwi

- **Banalni** (wygrana przy +0 dla ≥ 6/8 specjalizacji): Elit. Dziewięć Ogonów (97), Ogr Maximus (107), Razador (108).
- **Niemożliwi dla jednej specjalizacji nawet przy +9:** Tryton (105) — Sura Black Magic; Polifem (106) — Warrior Mental.
  Przy poziomie postaci 120 (Saga III) obie walki są wygrywane 3/3 przez wszystkie specjalizacje.
- **Beran-Setaou:** przegrany przy +9 przez wszystkich bez systemów endgame — zgodnie z założeniem (kalibracja na profil D).

## 4. Beran-Setaou — czy pozostaje wymagającym bossem endgame

| Profil | poz. 97 | poz. 120 |
|---|---|---|
| R (+9, kamienie +4, bez alchemii/Biologa/chowańca) | 0/3 (porażka w 17–27 s) | 0/3 |
| C (+7, kamienie +3, Biolog, alchemia Rzadka, Boczuś) | 3/3, 7–13 min, 81–149 mikstur PŻ | — |
| D (pełny endgame) | 3/3, 7–12 min, 0–1 mikstura | 3/3 |

Beran pozostaje wymagający: sam ekwipunek +9 nie wystarcza, potrzebne są systemy (Biolog/alchemia — m.in. odporność na
błyskawice). Uwaga: profil C wygrywa dzięki ≈ 80–150 Czerwonym Miksturom na walkę — mikstury PŻ są tu „kluczem” (D-B2).

## 5. Zależność od RNG

Przy +7: 172 z 664 par boss × specjalizacja (26%) ma wynik 1/3 lub 2/3 — wynik zależy od losowania. To naturalny skutek
kryterium „na styk” (B1). Przy +9 udział maleje (590/664 par to 3/3).

## 6. Mikstury PŻ a B1

Kalibracja B1 była bez mikstur PŻ. Z automatycznymi Czerwonymi Miksturami (próg 30%) postać **+4** wygrywa 3/3 z najbliższymi
bossami 90–110 we wszystkich 8 specjalizacjach, zużywając 0–4 mikstury na walkę (`docs/sim/stage9-classes.md`, profil B).
Mikstury kosztują mało, więc praktyczny próg „na styk” przesuwa się z +7 na ok. +4. Decyzja D-B2.

## 7. Czy wszystkie klasy mają realistyczne szanse

Tak przy +9 (90–99%). Przy +7 najsłabsza Sura Weapon (71%). Rekomendacje: D-B1 (banalni bossowie), D-B2 (mikstury), D-B3
(Tryton / Polifem dla pojedynczych specjalizacji na ich poziomie).

## Stage 11 — bossowie po kalibracji D-10-4 (19.12.2026)

SYMULACJA `boss-gear-audit.ts` (83 bossów × 8 specjalizacji, progi 30/50/90%), szczegóły: `docs/stage-11-endgame-validation-2026-12.md`, sekcje 6.1 i 9.

| Próg | +7 | +9 | 103–110 +7 | 103–110 +9 |
|---|---|---|---|---|
| 30% | 13% | 48% | 10% | 77% |
| 50% | 41% | 82% | 37% | 94% |
| 90% | 84% | 96% | 83% | 99% |

Razador 17–29% (+7) → 79–88% (+9); Beran wymaga profilu C/D (3/3). Mnożniki bez zmian.
