# Stage 10 — Endgame Polish & Progression Integrity (19.12.2026)

> Wszystkie liczby z symulacji to **SYMULACJA** (prawdziwy silnik gry, deterministyczny RNG mulberry32, wiele prób),
> a nie pomiar z rozgrywki. Surowe tabele: `docs/sim/stage10-*.md`.

## 1. Zakres audytu

| Część | Co sprawdzono | Jak |
|---|---|---|
| 10A Endgame 120 | blokada EXP ze wszystkich źródeł, przekroczenie limitu, stare zapisy, UI, cele po 120, nagrody i Yang | przegląd kodu wszystkich wywołań `grantExp` (polowanie, bossowie, saga, kampania, zadania poboczne, zlecenia, wyprawy, Wieża, osiągnięcia), testy, `stage9-audit.ts cap saga3` |
| 10B Questy | 60 misji / 14 rozdziałów, Biolog, zadania poboczne, kampania, zlecenia, osiągnięcia | istniejące testy integralności (`questProgression`, `storyQuests`, `sagaThree`), sonda danych (kolejność poziomów, unikalność, nagrody) |
| 10C Ekwipunek 90–115 | najwyższy przedmiot ze źródłem w grze vs `item_proto`, 8 specjalizacji | `endgame-audit.ts availability` |
| 10D Bossowie | 83 bossów × 8 specjalizacji × 3 próby, +7/+9, próg suwaka 90% i 50% | `boss-gear-audit.ts` |
| 10E UX / iPhone | dziennik trzech sag, poziom maks., nagrody w UI, ostrzeżenia mikstur, panel bossów | przegląd kodu `App.tsx`, `DemonTowerPanel.tsx`, `style.css`; checklista ręczna (sekcja 9) |
| 10F Zapisy i offline | import starych zapisów, poziom > 120, EXP przy limicie, offline 8 h, wyprawy | testy `save.test.ts`, `levelCap.test.ts`, nowe testy Stage 10 |
| Regresja 1–120 | czas dojścia do 120 dla 8 specjalizacji | `progression-sim.ts --scenarios R` |

## 2. Znalezione problemy

Silnik poprawnie blokował EXP na poziomie 120 (D-C1). Problemy dotyczyły tego, **co gra pokazywała** graczowi na 120:

1. **Dziennik walki** na 120 pisał „Pokonano X: +3049 EXP …”, choć EXP nie był naliczany. To samo przy bossach, misjach,
   kampanii, zadaniach pobocznych, zleceniach i wyprawach.
2. **Bilans sesji łupów** (okno po powrocie) sumował ten nienaliczony EXP — na 120 pokazywał np. „EXP: 2 500 000”.
3. **Ranking polowań** („Rekomendowane cele” w Bestiariuszu i na mapie Przylądka) sortował cele według EXP/min, którego
   na 120 nie ma — zachęcał do farmienia EXP, który nie istnieje, zamiast do celów z najlepszym Yang.
4. **„Co dalej?”** i panele (kampania, zlecenia, osiągnięcia, Wieża Demonów, podgląd wyprawy, komunikaty odbioru
   osiągnięć) pokazywały „+N EXP” na 120.
5. **Cel długoterminowy** na 120 był ten sam co od 75 („ulepszaj wyposażenie…”) — nie mówił, że EXP się skończył, ani że
   pozostała Saga III.
6. **Import zapisu** z poziomem 120 (lub > 120) zachowywał resztkę EXP sprzed wprowadzenia limitu.
7. Narzędzie `stage9-audit.ts` miało nieaktualny nagłówek sekcji F („brak twardego limitu poziomu”).

Nie znaleziono błędów w logice misji (60/60 unikalnych, poziomy niemalejące, wszystkie nagrody dodatnie i jednorazowe,
cele i przedmioty zbierania istnieją w danych źródłowych — pokrywają to istniejące testy).

## 3. Wykonane poprawki (bez zmiany balansu)

| Poprawka | Pliki |
|---|---|
| Wspólny tekst nagrody `expRewardText` / stała `EXP_AT_CAP_TEXT` („EXP: poziom maksymalny”) | `src/game/expCurve.ts` |
| Dziennik walki i bossów na 120: „+Yang (poziom maksymalny — bez EXP)”; bilans sesji liczy 0 EXP. Zabicie, które daje awans 119 → 120, nadal raportuje swój EXP | `src/engine/idle.ts`, `src/engine/bosses.ts` |
| Dziennik misji, kampanii, zadań pobocznych, zleceń i wypraw: tekst EXP zależny od poziomu **przed** nagrodą | `src/engine/idle.ts`, `src/engine/bosses.ts` |
| Ranking polowań na 120: EXP/min = 0, kolejność według Yang/min. Poniżej 120 ranking bez zmian (regresja R identyczna) | `src/engine/idle.ts` |
| UI: kampania, zlecenia, osiągnięcia, Wieża, podgląd wyprawy, mapa Przylądka, komunikaty odbioru osiągnięć | `src/App.tsx`, `src/DemonTowerPanel.tsx` |
| „Co dalej?”: nagrody bez „+N EXP” na 120, nowy cel długoterminowy na 120 (Saga III → bossowie 103–110, +9, alchemia, Biolog, osiągnięcia, Wieża) | `src/game/playerGuidance.ts` |
| Import zapisu: EXP = 0 na poziomie ≥ 120 (poziom zachowany) | `src/database/save.ts` |
| Nagłówek sekcji F narzędzia audytu | `scripts/stage9-audit.ts` |

Format zapisu, baza Dexie, krzywa EXP, mnożniki bossów, dropy i statystyki przedmiotów — bez zmian.

## 4. Wyniki testów

- Przed: **858** testów w 58 plikach (zielone), `tsc -b` zielony.
- Po: **871** testów w 59 plikach (zielone), `tsc -b` zielony. Nowy plik `src/game/stage10EndgameIntegrity.test.ts`
  (13 testów): tekst nagrody, dziennik/bilans na 120, awans 119 → 120 w trakcie polowania, ranking na 120 vs 119,
  wyprawa offline na 120, 8 h offline na 120, import zapisów 120 / 123 / 119, „Co dalej?” na 120 przed i po 60 misjach.
- Build (`npm run build`) i CI: patrz opis PR.

## 5. Wyniki symulacji

### Regresja 1–120 (scenariusz R, 8 specjalizacji) — `docs/sim/stage10-progression-R.md`

Godziny do 30/50/75/90/105/120 **identyczne jak w Stage 9** dla wszystkich 8 specjalizacji (mediana ≈ 490 h do 120;
Sura Weapon 781 h zgodnie z decyzją S1-W). Wydatki na ulepszanie wzrosły z ≈ 35,4 do ≈ 37,1 mln Yang — to skutek PR #44
(przerabianie zbroi 70+9 → 90 u Admirała Angmura, 5 mln Yang), nie zmian Stage 10. Saldo Yang na końcu 86–105 mln.

### Bossowie — `docs/sim/stage10-bosses.md`

| Próg suwaka mikstur PŻ | +7 (% wygranych) | +9 | Mikstur PŻ / walkę (+7) | Mediana czasu (+7) |
|---|---|---|---|---|
| 90% (próg kalibracji D-B5) | 82% | 96% | 31 | 129 s |
| **50% (domyślny, PR #46)** | **38%** | **77%** | 21 | 91 s |

Wyniki przy 90% są identyczne z raportem Stage 9 (powtarzalność potwierdzona).

| Boss | +7 @90% | +9 @90% | +7 @50% |
|---|---|---|---|
| Wódz Orków (50) | 100% | 100% | 50% |
| Ogr Maximus (107) | 100% | 100% | 79% — nadal najłatwiejszy |
| Razador (108) | 42% | 96% | 8% |
| Tryton (105) | 87% | 96% | 46% |
| Polifem (106) | 96% | 100% | 58% |
| Beran-Setaou (97) | 0% | 0% | 0% — bez zmian, wymaga pełnego endgame |

Specjalizacje przy +7 @90%: 75% (Sura Weapon) – 87% (Ninja Blade). Bossów powyżej poziomu 110 nie ma w danych gry —
zakres „103–120” w praktyce to 103–110. Koszt mikstur ≈ 31 × 150 = ≈ 4,7 tys. Yang na walkę (+7), nagroda bossów
103–110 = 24,6–46,8 tys. Yang (mob_proto × 20, D-B4) — walki są opłacalne.

## 6. Status nagród endgame (poziom 120)

| Źródło | Na 120 | Ocena |
|---|---|---|
| EXP (wszystkie źródła) | 0, poprawnie blokowany; UI już tego nie ukrywa | OK |
| Saga III (8 misji) | dostępna na 120, nagrody Yang 47,6–60 tys.; wszystkie cele wykonalne przez 8 specjalizacji (profil R: ≥ 2/3 wygranych z każdym bossem, polowanie 10–19 s/zab.) | OK |
| Bossowie 103–110 | 24,6–46,8 tys. Yang + drop + osiągnięcia bossowe (46 progów) | OK |
| Polowanie (Przylądek) | Yang i drop do 120; szacunek ≈ 385 tys. Yang/h na Czerwonym Asasynie (profil D, 832 zab./h × śr. 463 Yang) | OK |
| Ulepszanie | +9 i przerabianie (broń 87, zbroja 90) — główny cel Yang | OK |
| Biolog | ostatnie badanie od poz. 90 — premie stałe pozostają celem | OK |
| Osiągnięcia | poziomowe kończą się na 75, sagowe na 30 misjach; brak osiągnięć „ukończ Sagę II/III” i „poziom 120” | **propozycja D-10-2** |
| Stare zapisy > 120 | poziom zachowany, ale reguła Przylądka daje nagrody tylko do 120 → od 121 nagrody daje 3–17 potworów | **propozycja D-10-1** |

Gra nie zachęca już do farmienia EXP na 120 (ranking według Yang, brak fikcyjnego EXP w dzienniku i bilansie).
Nie wprowadzono nowego systemu endgame.

## 7. Status ekwipunku 90–115

Identyczny dla 8 specjalizacji (`docs/sim/stage10-endgame.md`):

| Slot | Ze źródłem w grze | Najwyższy w item_proto | Uwagi |
|---|---|---|---|
| Broń | 87 | 87 | ciągła ścieżka (Jae-Seon Kim, G1) |
| Zbroja | 90 | 90 | Admirał Angmur (G2, PR #44) — luka zamknięta |
| Hełm | 80 | 80 | brak wyższych w danych |
| Tarcza | 81 | 81 | brak wyższych w danych |
| Buty | 65 | 65 | brak wyższych w danych |
| Bransoleta / Naszyjnik / Kolczyki | 58 / 60 / 62 | 100 | seria Rubinowa/Granatowa/Szmaragdowa/Szafirowa 85–100 bez potwierdzonego źródła (dane dropu, Wiki — brak) |

Wnioski: broń, zbroja, hełm, tarcza i buty są na maksimum danych — nie ma dead endu poza biżuterią. Obecny gear wystarcza
na bossów (+7 @90%: 82% wygranych, +9: 96%). Biżuteria 85–100: **nie dodano źródła** (brak danych) — decyzja D-10-3.

## 8. Status questów

- 60 misji / 14 rozdziałów / 3 sagi: identyfikatory unikalne, poziomy niemalejące (1 → 120), nagrody EXP i Yang dodatnie,
  każda nagroda przyznawana raz (testy pełnej ścieżki Sag I–II i Sagi III), decyzja fabularna po misji 15 nie gubi postępu.
- Cele z `mob_proto`, misje zbierania wymagają przedmiotów, które wypadają z celu (test), cele nie blokują się regułą
  różnicy poziomów (test).
- Biolog: 8 badań 30–90, łańcuch spójny, przedmioty i źródła zweryfikowane; zadania poboczne 15 (4–53), kampania 5 (1–50),
  zlecenia łowieckie bez bossów — bez dublowania i blokad.
- Na 120 misje Sagi III mają sens (Yang, bossowie, osiągnięcia); po 60 misjach „Co dalej?” kieruje do systemów endgame.
- Znane i zatwierdzone: misje S_KNIGHT w Sadze II wymagają alchemii/Biologa (decyzja D-S1, bez zmian).

## 9. Status UX i iPhone Safari

Poprawki UI z sekcji 3. Reguły responsywności z `src/game/uxCss.test.ts` (tekst ≥ 10 px, pola 16 px, cele dotyku ≥ 40 px)
pozostają zielone; nowe teksty mieszczą się w istniejących klasach `small`, bez nowych układów.

**Na fizycznym iPhonie nie testowano.** Checklista do ręcznej weryfikacji (320–430 px, Safari i PWA z ekranu głównego):

1. Postać 120: pasek EXP pokazuje „Poziom maksymalny (120)”, bez „0 / … EXP”.
2. Dziennik walki na 120: wpisy „+N Yang (poziom maksymalny — bez EXP)”, brak „+N EXP”.
3. Okno bilansu sesji po powrocie z offline: EXP 0 na 120.
4. Bestiariusz → Rekomendowane cele i mapa Przylądka: „EXP: poziom maksymalny”, kolejność według Yang/min.
5. Questy: dziennik trzech sag (14 rozdziałów, 60 misji) przewija się płynnie, nagłówki sag się nie ucinają przy 320 px.
6. Kampania, zlecenia, osiągnięcia, Wieża Demonów: nagroda „EXP: poziom maksymalny · +N Yang” mieści się w wierszu.
7. Wyprawy: podgląd nagrody przed startem na 120.
8. Bossowie: suwak mikstur PŻ pamięta ustawienie po zamknięciu i ponownym otwarciu PWA; ostrzeżenie pod 90% czytelne.
9. U Angmura (Ekwipunek): przyciski przerabiania i wytwarzania nie wychodzą poza ekran przy 320 px.
10. Tooltipy ikon w panelu bossów i łupów otwierają się dotknięciem i zamykają drugim dotknięciem.
11. Safe area (notch, pasek domowy) w trybie PWA; obrót ekranu nie psuje układu.

## 10. Status save compatibility i offline

- Stary zapis bez nowych pól: `normalizeCharacter` uzupełnia wartości domyślne (istniejące testy `save.test.ts`).
- Poziom > 120: zachowany, bez awansu i EXP (D-C1); od Stage 10 także EXP = 0 przy imporcie.
- Suwak mikstur PŻ: brak pola → 50%, zapisana wartość zachowana (PR #46, testy).
- Offline do 8 h na 120: bez wyjątków, poziom i EXP stałe, Yang rośnie (nowy test); wyprawa kończąca się offline na 120
  nie daje EXP i nie raportuje go.
- Brak zmian formatu zapisu i schematu Dexie.

## 11. Nierozstrzygnięte decyzje właściciela

| ID | Temat | Rekomendacja |
|---|---|---|
| ~~D-10-0~~ (wdrożona, sekcja 13) | Domyślny próg suwaka 50% vs kalibracja bossów na 90%: przy domyślnym ustawieniu +7 wygrywa 38% walk zamiast 82% (Razador 8%, Wódz Orków 50%). Gra ostrzega pod suwakiem. | Zostawić 50% (Twoja decyzja), ewentualnie: gdy gracz rozpoczyna walkę z bossem z progiem < 90%, pokazać jednorazowe potwierdzenie „ustaw 90%?”. Bez zmiany balansu. |
| ~~D-10-1~~ (wdrożona, sekcja 13) | Stare zapisy z poziomem 121+ (sprzed limitu): reguła Przylądka daje nagrody tylko do 120, więc taka postać ma 3–17 potworów z nagrodami. | Rozszerzyć regułę mapy na „poziom ≥ 120” (nagrody Yang/drop dla zachowanych poziomów > 120). Dotyczy wyłącznie starych zapisów. |
| ~~D-10-2~~ (wdrożona, sekcja 13) | Brak osiągnięć za ukończenie Sagi II, Sagi III (60 misji) i poziom 120. | Dodać 3 osiągnięcia; nagroda tylko Yang (EXP na 120 nie działa) albo bez nagrody — kwotę ustala właściciel. |
| ~~D-10-3~~ (wdrożona, sekcja 13) | Biżuteria 85–100 (Rubinowa…Szafirowa) jest w `item_proto`, ale bez potwierdzonego źródła; zdobywalna biżuteria kończy się na 58–62. | Wskazać źródło (np. stronę Wiki/receptę), które mamy wdrożyć. Do tego czasu bez zmian — nie wymyślamy receptur. |

Bez zmian (wcześniejsze decyzje): krzywa EXP, mnożniki bossów, Razador, Beran-Setaou, Sura Weapon (S1-W), Saga II S_KNIGHT (D-S1).

## 12. Rekomendowany następny etap

**Stage 11 — Endgame Goals & Accessories**: po decyzjach D-10-0…D-10-3 wdrożyć potwierdzenie progu mikstur przed walką,
osiągnięcia końca sag i poziomu 120, regułę nagród dla zapisów > 120 oraz (jeśli właściciel wskaże źródło) ścieżkę
biżuterii 85–100. Równolegle: ręczna weryfikacja checklisty iPhone z sekcji 9.

## 13. Decyzje właściciela po Stage 10 — wdrożone (19.12.2026)

Symulacje: `docs/sim/stage10-owner-decisions.md`.

| ID | Decyzja | Wdrożenie |
|---|---|---|
| D-10-0 | Domyślny próg suwaka 50% zostaje; pytanie o 90% przed walką | Przed pierwszą walką z bossem w sesji, gdy próg < 90%, gra pyta (OK — ustaw 90% i walcz, Anuluj — walcz z obecnym progiem). Odpowiedź zapisuje się jak zwykłe ustawienie suwaka. `src/game/potions.ts`, `src/App.tsx` |
| D-10-1 | Stare zapisy 121+ dostają nagrody na Przylądku | Reguła mapy: nagrody (Yang, drop) dla poziomu ≤ 120 **lub** ≥ 120; EXP i tak nie jest naliczany. `src/game/huntMaps.ts` |
| D-10-2 | Osiągnięcia Sagi II, Sagi III i poziomu 120 z dobrymi nagrodami | „Pogromca Smoczych Ogni” (52 misje): 3 mln Yang, 100× Odłamek Energii, 3× Broszura Szermierki, 10× Zwój Błogosławieństwa, 3× Magiczny Kamień, symboliczne 1 mln EXP. „Kronikarz Trzech Sag” (60 misji): 10 mln Yang, 200× Odłamek Energii, 6× Broszura, 10× Zwój Błog., 5× Magiczny Kamień, 3× Kamień Kowala. „Szczyt potęgi” (poz. 120): 10 mln Yang, 100× Odłamek, 3× Broszura, 6× Zwój Błog., 5× Kamień Kowala, 3× Magiczny Kamień. Na poziomie 120 bez EXP (D-C1). Materiały wystarczają na 1–2 przerobienia u Angmura. `src/game/achievements.ts` |
| D-10-3 | Przerabianie biżuterii Z Niebiańskich Łez na lepszą | Reguła właściciela przy Admirale Angmurze (receptura Idle 10 602, koszt jak jego receptura zbroi: 2× Zwój Błogosławieństwa, 3× Broszura Szermierki, 100× Odłamek Energii, 5 mln Yang, 100%, od poz. 90). Łańcuch +9 → następny +0 dla bransolety, naszyjnika i kolczyków: Z Niebiańskich Łez (54, drop) → Rubinowa (85) → Granatowa (90) → Szmaragdowa (95) → Szafirowa (100). `src/game/itemEvolution.ts` |

Wpływ (symulacja):

- **Ekwipunek:** biżuteria ze źródłem w grze 58–62 → **100** dla wszystkich 8 specjalizacji; nie ma już luk względem `item_proto`.
- **Regresja 1–120 (R):** czas do 120 zmienił się o −2…+2% (mediana bez istotnej zmiany). Lepsza biżuteria przyspiesza
  część specjalizacji, a koszt przerabiania (wydatki 37 → 58 mln Yang) spowalnia ulepszanie u innych. Saldo Yang na końcu 41–83 mln.
- **Bossowie (+7, próg 90%):** 82% → **89%** wygranych; bossowie 103–110: 78% → **94%** (Razador 42% → 62%, Szel 46% → 100%).
  Bossowie 1–102 bez zmian, Beran bez zmian. Kryterium „na styk przy +7” dla 103–110 przestaje obowiązywać, jeśli gracz
  ma nową biżuterię. **Nie zmieniono mnożników bossów** — to osobna decyzja (D-10-4).

### D-10-4 — wdrożona (19.12.2026): kalibracja bossów 103–110

Mnożniki 32 bossów 103–110 przeliczone metodą ze Stage 9 z biżuterią 85–100 w ekwipunku referencyjnym (+0…+8%). Wynik +7 @90%
dla 103–110: 94% → 83% (przed nową biżuterią 78%); Razador +9: 79% (najsilniejszy boss przed Beranem). Szczegóły:
`docs/sim/stage10-owner-decisions.md`. Bossowie spoza zakresu i Beran-Setaou bez zmian.

#### Pytanie (archiwum)

Czy przekalibrować bossów 103–110 (narzędzie `boss-gear-audit.ts --calibrate`, ta sama metoda co w Stage 9) z biżuterią
85–100 w ekwipunku referencyjnym, tak aby wrócić do „na styk” przy +7? Rekomendacja: tak, dla bossów 103–110 (Beran bez zmian).

