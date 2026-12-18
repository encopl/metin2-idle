# Audyt tempa EXP/Yang — grudzień 2026

Status: **decyzja właściciela z 18.12.2026 wdrożona** (opcja 3 + twardszy etap 75+): poziomy 1–74 zostają jako szybki start (`80 + 45·L`), od 75 koszt poziomu = `floor((80 + 45·L) · (2 + d²) / 2)`, gdzie `d = L − 74` (czyli ×(1 + 0,5·d²)). Stała `STEEP_EXP_START_LEVEL` w `src/engine/idle.ts`.
Szacunek tej samej metodą (postać bez ekwipunku, optymalny cel): 75→80 ≈ 0,3 h, →90 ≈ 3,8 h, →100 ≈ 13 h (wcześniej ≈ 10 min łącznie). Realny rozwój wymaga ekwipunku, alchemii, ulepszeń i bossów, bo bez nich poziomy 95+ nie mają sustainable celów. Współczynnik 0,5 jest autorskim, łatwym do dostrojenia parametrem. Istniejące zapisy nie tracą poziomów ani EXP.

## Metoda
- Silnik: `rankHuntTargets()` z `src/engine/idle.ts`, dane: `public/data/proto_mobs.json` (TMP4), tylko cele zwykłe (ranga inna niż BOSS/KING).
- Postać syntetyczna: Wojownik (Ciało), **bez ekwipunku, umiejętności i bonusów**; statystyki jak z `grantExp` (+12 PŻ, +2 ataku, +1 obrony na poziom), punkty statusu pół na SIŁ, pół na WIT.
- Dla każdego poziomu wybrano najlepszy cel „sustainable" (czas zabicia ≤ czas przeżycia) z różnicą poziomów <16 (powyżej brak EXP).
- Wynik jest szacunkiem górnym dla postaci bez ekwipunku: pomija czas respawnu gracza, zgon, realny wybór celu przez gracza i krytyki.

## Wyniki (EXP/min najlepszego celu vs EXP potrzebny na poziom)
| Poziom | EXP/min | Yang/min | EXP do następnego | min/poziom |
|---:|---:|---:|---:|---:|
| 1 | 690 | 690 | 125 | 0,18 |
| 10 | 3 784 | 512 | 530 | 0,14 |
| 30 | 19 981 | 2 704 | 1 430 | 0,07 |
| 40 | 28 175 | 3 813 | 1 880 | 0,07 |
| 50 | 5 791 | 1 908 | 2 330 | 0,40 |
| 60 | 5 156 | 1 359 | 2 780 | 0,54 |
| 80 | 11 674 | 373 | 3 680 | 0,32 |

Łączny szacowany czas auto-polowania od poziomu 1: **poziom 10 ≈ 2 min, 30 ≈ 4 min, 50 ≈ 6 min, 75 ≈ 18 min, 100 ≈ 28 min.**
Poniżej poziomu 50 dominuje „Bezduszna Eun-Jung" (poziom 26, 2 058 EXP przy 324 HP — rekord już opisany w `progression-balance-audit.md`). Powyżej ~95 symulowana postać bez ekwipunku nie ma sustainable celów, więc dane dla 100+ są niemiarodajne.

## Wniosek
Krzywa `expNeeded(level) = 80 + 45·level` (autorska, `src/engine/idle.ts`) jest o rzędy wielkości niższa niż EXP z `mob_proto`, które pochodzi z serwera o własnej, znacznie stromszej tabeli EXP. Skutek: poziomy 1–100 przechodzi się w ok. pół godziny, a potem EXP z mobów nie ma żadnego znaczenia (nie ma limitu poziomu — `grantExp` nie ma górnej granicy; limity dotyczą tylko punktów umiejętności (119) i statusu (270)).
To jest rozjazd **autorskiej krzywej** z **danymi źródłowymi**, nie błąd techniczny. Dane źródłowe nie powinny być zmieniane.

## Propozycje (decyzja gameplayowa — nie wdrożono)
1. **Skalowanie krzywej EXP**: zastąpić `80 + 45·L` krzywą zbliżoną do tabeli EXP serwera (wymaga wiarygodnego źródła tabeli `exp_table`; bez niego nie wymyślać). Najbezpieczniej: nowy wzór oznaczony jako autorski, migracja zapisów zachowująca poziom (EXP w obecnym poziomie przeliczony proporcjonalnie).
2. **Limit poziomu**: dodać stałą `MAX_LEVEL` zgodną z serwerem źródłowym (po weryfikacji wartości w źródle) i zatrzymać naliczanie EXP/punktów po jej osiągnięciu.
3. **Zostawić jak jest** jako świadomy „idle" z szybkim startem — wtedy trzeba przesunąć ciężar progresji na ekwipunek, ulepszanie, bossy i Wieżę.

Do czasu decyzji nie zmieniano `expNeeded`, `grantExp` ani żadnych danych.
