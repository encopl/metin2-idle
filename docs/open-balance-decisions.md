# Decyzje balansowe (stan: 19.12.2026, po Stage 10)

## Otwarte

- **D-10-4** — przekalibrować bossów 103–110 po dodaniu biżuterii 85–100 (+7 @90%: 78% → 94% wygranych)? Rekomendacja: tak
  (`docs/stage-10-endgame-integrity-2026-12.md`, sekcja 13).

## Rozstrzygnięte 19.12.2026 (po Stage 10)

- **D-10-0** — próg 50% zostaje; raz na sesję pytanie o 90% przed walką z bossem.
- **D-10-1** — reguła nagród Przylądka także dla zapisów powyżej poz. 120.
- **D-10-2** — osiągnięcia Sagi II (52), Sagi III (60) i poz. 120 z nagrodami endgame (Yang + materiały Angmura).
- **D-10-3** — biżuteria Z Niebiańskich Łez +9 → Rubinowa → Granatowa → Szmaragdowa → Szafirowa (Admirał Angmur, reguła właściciela).

## Rozstrzygnięte 19.12.2026

| Decyzja | Rozstrzygnięcie właściciela | Status |
|---|---|---|
| D-S1 | bez zmian — na tym etapie gracz ma mieć alchemię i Biologa | zamknięte |
| D-C1 | limit poziomu 120 | wdrożone: EXP na 120 nie jest naliczany (`MAX_CHARACTER_LEVEL`) |
| G2 | wdrożyć zbroje 90–105 u Admirała Angmura | wdrożone (`itemEvolution.ts`, ścieżka alternatywna obok Seon-Pyeonga) |
| D-B1 | Razador ma być silniejszy | wdrożone: kalibracja Razadora na +9 (`BOSS_CALIBRATION_REFINE`) |
| D-B2 | bossowie „na styk” z miksturami PŻ i +7 | wdrożone: kalibracja z automatycznymi Czerwonymi Miksturami |
| D-B3 | Tryton i Polifem w porządku; to bossowie endgame z dobrymi nagrodami | zamknięte (nagrody: D-B4) |
| D-B4 | nagrody na limicie 120: mnożnik Yang dla bossów | wdrożone: bossowie 103–110 dają Yang z mob_proto ×20 (`bossRewards.ts`) |
| D-B5 | suwak mikstur: kalibracja na najwyższy próg | wdrożone: kalibracja przy progu 90%; panel bossów ostrzega przy niższym progu |
| D-S3 | Saga III zostaje na 120 | zamknięte |

## Skutki wdrożenia (symulacja, `docs/sim/stage9c-bosses.md`)

- Przy progu 90%: +0 → 15%, +4 → 36%, +7 → 82%, +9 → 96% wygranych (średnio ≈ 30 mikstur na walkę, ≈ 4,5 tys. Yang).
- Przy domyślnym progu 30%: +7 → 14%, +9 → 35%; bez mikstur PŻ: 0%. Bossowie wymagają teraz mikstur i wysokiego progu.
- Mnożniki mocy wzrosły względem etapu 8 (mediana ×3,4); Razador ×0,99 → ×5,47 (+7: 42%, +9: 96%).
- Misja 29 (Wódz Orków, poz. 50): wygrana przy pełnym ekwipunku +7 z miksturami; postać +0 bez umiejętności utyka na tej
  misji (polowanie dalej działa) — zgodnie z zasadą „bossowie wymagają sprzętu”.
- Ogr Maximus pozostaje łatwiejszy od reszty (+0: 62%) — bez zmian, decyzja dotyczyła tylko Razadora.
- Do rozważenia: domyślny próg suwaka (dziś 30%) — w polowaniu niski próg oszczędza mikstury, w bossach wymagany jest 90%.

---

# Archiwum: propozycje z raportu Stage 9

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
