# Audyt tempa EXP/Yang — grudzień 2026

> **Aktualizacja 18.12.2026 (decyzja D6):** krzywa została przekalibrowana na postać z ekwipunkiem +0 (≈ 60 h do poziomu 75). Opis poniżej dotyczy poprzedniej kalibracji bez ekwipunku. Aktualny opis: sekcja 10 w `quest-progression-audit-2026-12.md`.

Status: **decyzja właściciela z 18.12.2026 wdrożona** (druga wersja — zastępuje wcześniejszy „szybki start + stromo od 75").

Cele czasowe auto-polowania: **1→30 ≈ 15 h, 30→50 ≈ 15 h, 50→75 ≈ 30 h, dalej ≈ 40 h na każde 5 poziomów (≈ 8 h na poziom).**
Wdrożenie: `src/game/expCurve.ts` — tabela kosztów poziomów 1–74 (ściśle rosnąca) wyliczona z tempa postaci referencyjnej oraz koszt od 75 (`EXP_COST_AT_LEVEL_75` + 1% na poziom). Wyliczone czasy dla postaci referencyjnej: 1→30 = 15,1 h, 30→50 = 15,0 h, 50→75 = 30,3 h; 75→80 ≈ 42 h.
Zastrzeżenia: (a) postać referencyjna jest **bez ekwipunku** i używa mediany 10 najlepszych bezpiecznych celów — realna postać z ekwipunkiem, alchemią i ulepszeniami będzie szybsza; (b) od poziomu 80 postać bez ekwipunku nie ma dobrych celów, więc jej czas na 5 poziomów rośnie do ok. 70–80 h, co jest zamierzonym naciskiem na rozwój wyposażenia; (c) stałe są autorskim parametrem do dostrojenia po testach na prawdziwym zapisie. Istniejące zapisy nie tracą poziomów ani EXP (rosną tylko koszty).
Nagrody EXP Wieży Demonów i bossów nie zostały zmienione, ale przy droższych poziomach dają mniej awansów.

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
Krzywa dawna `expNeeded(level) = 80 + 45·level` (autorska, `src/engine/idle.ts`) jest o rzędy wielkości niższa niż EXP z `mob_proto`, które pochodzi z serwera o własnej, znacznie stromszej tabeli EXP. Skutek: poziomy 1–100 przechodzi się w ok. pół godziny, a potem EXP z mobów nie ma żadnego znaczenia (nie ma limitu poziomu — `grantExp` nie ma górnej granicy; limity dotyczą tylko punktów umiejętności (119) i statusu (270)).
To jest rozjazd **autorskiej krzywej** z **danymi źródłowymi**, nie błąd techniczny. Dane źródłowe nie powinny być zmieniane.

## Propozycje (decyzja gameplayowa — nie wdrożono)
1. **Skalowanie krzywej EXP**: zastąpić `80 + 45·L` krzywą zbliżoną do tabeli EXP serwera (wymaga wiarygodnego źródła tabeli `exp_table`; bez niego nie wymyślać). Najbezpieczniej: nowy wzór oznaczony jako autorski, migracja zapisów zachowująca poziom (EXP w obecnym poziomie przeliczony proporcjonalnie).
2. **Limit poziomu**: dodać stałą `MAX_LEVEL` zgodną z serwerem źródłowym (po weryfikacji wartości w źródle) i zatrzymać naliczanie EXP/punktów po jej osiągnięciu.
3. **Zostawić jak jest** jako świadomy „idle" z szybkim startem — wtedy trzeba przesunąć ciężar progresji na ekwipunek, ulepszanie, bossy i Wieżę.

Do czasu decyzji nie zmieniano `expNeeded`, `grantExp` ani żadnych danych.

## Nagrody EXP za misje (decyzja właściciela 18.12.2026)
Nagrody EXP misji fabularnych (30), pobocznych (15) i rozdziałów kampanii (5) zostały przeliczone względem nowej krzywej: **25–50% kosztu poziomu wymaganego poniżej 50. poziomu, 50–75% od 50.** (wartości zaokrąglone do 3 cyfr znaczących; kolejność nagród w obrębie katalogu zachowana). Żadna misja nie daje więcej niż jednego poziomu. Test `questExpRewards.test.ts` pilnuje widełek, więc po dostrojeniu `expCurve.ts` trzeba przeliczyć nagrody.
Wpływ na tempo: ukończenie wszystkich 50 misji skraca drogę do poziomu 75 o ok. 13 h z ok. 60 h (szacunek, przy założeniu ukończenia na poziomie wymaganym).
**Nie zmieniono (świadomie):**
- Zleceń łowieckich — są powtarzalne (każdy potwór, co 10 poziomów); przy nagrodzie rzędu 25–75% poziomu za 10 zabójstw obchodziłyby cele czasowe.
- Nagród EXP osiągnięć, Wieży Demonów i bossów — czekają na osobną decyzję.

## Decyzja E1 (18.12.2026) — zastępuje kalibrację D6

Krzywa przeliczona na postać z **dobrym ekwipunkiem ≈ 150 h do poziomu 75** (scenariusz R: najlepsze wyposażenie ze źródłem w grze na swój poziom, +4/+7/+9, Kamienie Duszy, umiejętności, mikstury PE, misje; bez alchemii, Biologa i chowańca), z uwzględnieniem P1 i P2. Wynik symulacji: 148 h (mediana 8 specjalizacji, zakres 131–195 h). Kształt: 1–49 rosnący czas poziomu (≈ 4 min → ≈ 2 h), 50–74 ≈ 3,9 h/poziom, od 75 koszt(74) + 1%/poziom. Nagrody misji przeliczone proporcjonalnie. Szczegóły, porównanie kosztów i wyniki scenariuszy: `docs/endgame-progression-audit-2026-12.md`, sekcja 16. Narzędzie: `scripts/calibrate-exp-curve.ts`.
