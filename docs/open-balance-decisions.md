# Nierozstrzygnięte decyzje balansowe (stan: 19.12.2026, po Stage 9)

> Liczby to **SYMULACJA**, nie pomiar z gry. Żadna z poniższych zmian nie została wdrożona.

## D-S1 — Generałowie S_KNIGHT w Sadze II (miękka blokada sagi) — PRIORYTET

Problem: misje 46 (Łucznik Setaou, poz. 99), 49 (Czarny Generał, 108), 51 (Generał Kor, 113). Przy profilu R Sura Weapon
nie zabija celów wcale, Warrior Mental nie zabija Generała Kor; inne specjalizacje potrzebują do 15 min na jedno zabicie.
Saga jest liniowa, więc blokuje to resztę Sagi II i całą Sagę III.

| Wariant | Opis | Wpływ |
|---|---|---|
| A (rekomendowany) | zmienić cel na potwora KNIGHT/S_PAWN z tej samej frakcji i mapy (np. 49: Czerwony Kat 98; 51: Mantykora Kat 99 — Sura Weapon przy R na poz. 105 zabija go w ≈ 90 s), liczby 24–40; przed wdrożeniem sprawdzić symulacją każdy nowy cel dla 8 specjalizacji | treść, nie balans klas; nagrody bez zmian |
| B | zmniejszyć wymaganą liczbę zabić (12 → 5) | nie usuwa „∞” dla Sury Weapon |
| C | zostawić, dopisać w opisie misji, że wymaga Biologa/alchemii | brak zmian, blokada pozostaje |

## D-C1 — Limit poziomu 120

Problem: brak twardego limitu; od poz. 125 nie ma zwykłych potworów z nagrodami (Przylądek daje nagrody do 120).

| Wariant | Opis |
|---|---|
| A (rekomendowany) | twardy limit 120: EXP ponad 120 nie podnosi poziomu (pasek pełny, licznik „nadmiarowego” EXP) |
| B | przedłużyć regułę mapy (Przylądek / Góry Grzmotu) do np. 130 — nowa treść 120+ |
| C | bez zmian |

## D-S3 — Saga III na poziomach 116–119

Saga III jest wdrożona od poz. 120, żeby nie skracać endgame'u. Przesunięcie misji 53–56 na 116–119 (po jednej na poziom)
dałoby ≈ 49,6 mln EXP z misji: szacunek z EXP/h symulacji R — 116→120 skraca się z ≈ 67 h do ≈ 26 h (mediana), całość
≈ 490 → ≈ 450 h (−8%). Rekomendacja: **zostawić 120** albo przesunąć tylko jedną misję (−≈ 10 h).

## G2 — Zbroje 90–105 u Admirała Angmura (Wiki)

Zob. `docs/gear-audit-90-105-2026-12.md` §5. Rekomendacja: wdrożyć z kontrolną symulacją tempa.

## D-B1 — Bossowie banalni (Elit. Dziewięć Ogonów, Ogr Maximus, Razador)

Wygrywani przy +0 przez ≥ 6/8 specjalizacji. Rekomendacja: ponowna kalibracja tylko tych trzech na kryterium B1
(`boss-gear-audit.ts --calibrate`) z dodatkowym warunkiem „+0 przegrywa w ≥ 5/8 specjalizacji”.

## D-B2 — Mikstury PŻ a kryterium B1

Z automatycznymi Czerwonymi Miksturami postać +4 wygrywa z bossami 90–110 (0–4 mikstury na walkę). Warianty:
A — limit mikstur PŻ na walkę z bossem (np. 5); B — kalibracja B1 z miksturami; C (rekomendowany na teraz) — zostawić,
mikstury jako świadomy „bufor” dla słabszego sprzętu.

## D-B3 — Tryton (Sura Black Magic) i Polifem (Warrior Mental) przy +9 na ich poziomie

Pojedyncze specjalizacje przegrywają 3/3 przy +9 na poziomie bossa. Na poz. 120 wygrywają. Rekomendacja: bez zmian
(postać zwykle przewyższa poziomem tych bossów), ewentualnie obniżyć mnożnik do wartości, przy której +9 wygrywa 2/3.

## Bez zmian (decyzje już podjęte)

- S1-W: Sura Weapon bez zmian (≈ 0,6× mediany EXP/h od 75, ≈ 780 h do 120).
- Tempo 105–120 celowo długie (etap 7, opcja c).
- Healer: leczenie w walce z bossem 5% (etap 8).
