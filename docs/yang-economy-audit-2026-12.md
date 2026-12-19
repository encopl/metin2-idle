# Audyt ekonomii Yang i odpływów — grudzień 2026

Uzupełnia `docs/yang-economy-audit.md` (źródła Yang, bossowie, wyprawy). Ten audyt mierzy **dochód rzeczywistą symulacją walki** i inwentaryzuje **wszystkie miejsca, w których Yang znika**. Kod gry nie był zmieniany; dodano narzędzie `scripts/yang-audit.ts`.

## 1. Dochód Yang (postać referencyjna bez ekwipunku, pusta pula PE)

Polowanie: najlepszy bezpieczny cel z rankingu, symulacja 1 h (`scripts/combat-audit-lib.ts`). Wyprawa: wzór `minuty × (3 + poziom) × mnożnik trudności`.

| Poziom | Spec | Cel | Yang/h polowanie | EXP/h | Yang/h wyprawa 1 h (normalna / elitarna) |
|---|---|---|---|---|---|
| 10 | body | Biały Tygrys (5) | 21 570 | 282 933 | 780 / — |
| 10 | healer | Biały Tygrys (5) | 19 224 | 249 433 | 780 / — |
| 30 | body | Bezduszna Eun-Jung (26) | 259 437 | 1 931 117 | 1980 / — |
| 30 | healer | Bezduszna Eun-Jung (26) | 225 277 | 1 690 331 | 1980 / — |
| 50 | body | Skorpion Łucznik (47) | 76 533 | 293 693 | 3180 / 4770 |
| 50 | healer | Skorpion Łucznik (47) | 70 109 | 264 587 | 3180 / 4770 |
| 75 | body | Juk-Mok (67) | 125 329 | 164 633 | 4680 / 7020 |
| 75 | healer | Juk-Mok (67) | 94 426 | 126 633 | 4680 / 7020 |
| 90 | body | Podziemny Lod. Człowiek (83) | 11 478 | 92 623 | 5580 / 8370 |
| 90 | healer | Podziemny Lod. Człowiek (83) | 7747 | 64 316 | 5580 / 8370 |
| 120 | body | Frost Golem (103) | 6360 | 42 018 | 7380 / 11 070 |
| 120 | healer | Frost Golem (103) | 3736 | 25 400 | 7380 / 11 070 |

- Polowanie daje 4–130 razy więcej Yang niż wyprawa tej samej długości; wyprawy są zamierzenie źródłem przedmiotów i bonusów, nie Yang.
- Od poziomu 90 dochód postaci bez ekwipunku spada (słabe cele) — ten sam efekt co w audycie walki.
- Bossowie: stała nagroda `boss.yang` co 30 min na bossa; Beran-Setaou 29 250 000 (szczegóły w `docs/yang-economy-audit.md`).
- Nagrody misji, kampanii, zleceń i osiągnięć dają jednorazowo setki–dziesiątki tysięcy Yang.

## 2. Wszystkie odpływy Yang w obecnym kodzie

| Odpływ | Koszt | Częstotliwość |
|---|---|---|
| Smocza Alchemia — ulepszenie klasy | 30 000 / 50 000 / 70 000 / 100 000 za próbę | wymaga 3–15 kamieni |
| Smocza Alchemia — ulepszenie kroku | 20 000 / 30 000 / 40 000 / 50 000 za próbę | wymaga 1–4 kamieni |
| Smocza Alchemia — wzmocnienie Fasolą | 10 000 / 20 000 / 30 000 za próbę | wymaga Fasoli |
| Kowal Wieży Demonów | 1 000 × (poziom+1)², maks. 81 000 | 1 próba na run (cooldown 30 min) |
| Ulepszanie +0–+9 | — | **wyłączone**: brak zweryfikowanego `refine_proto` (`refine_recipes.json` ma 0 receptur) |

Nie ma sklepu NPC, zakupu mikstur, napraw, opłat za księgi umiejętności ani sprzedaży przedmiotów.

## 3. Wnioski

1. **Brak stałego odpływu.** Jedyne odpływy wymagają materiałów (kamienie, Fasole) lub runu Wieży, więc postać poziomu 30–75 zbiera 70–260 tys. Yang/h bez możliwości ich sensownego wydania. Yang nie ogranicza progresji — dopóki ulepszanie +0–+9 jest wyłączone, waluta praktycznie nie ma zastosowania.
2. **Błędów technicznych nie znaleziono.** Wszystkie odpływy sprawdzają saldo przed pobraniem (`yang < koszt` → odmowa), saldo jest bezpieczną nieujemną liczbą całkowitą, nagrody są dodawane przez `addYangReward`. Testy istniejące pokrywają odmowę przy braku Yang (alchemia, kowal Wieży, ulepszanie). Nowe w etapie walki: wycofanie się z bossa nie daje Yang ani nie omija cooldownu (test w `combat.audit.test.ts`).
3. **Przewaga 20 poziomów nadal daje Yang** (EXP i drop są blokowane) — decyzja oczekująca z 18.12 (pkt 4 w handoffie). Skala jest mała: najsłabsze cele dają kilka–kilkadziesiąt Yang za zabicie.
4. **Pole `shopSell`/`shopBuy` w `item_proto` (3 611 / 3 667 przedmiotów) wymaga ostrożności.** Dla części przedmiotów `shopSell` > `shopBuy` (np. Czerwona Mikstura (M): kupno 30, sprzedaż 32). Bez potwierdzenia semantyki z kodu serwera TMP4 (np. dzielnik ceny sprzedaży) mechanika kupna i sprzedaży mogłaby stworzyć nieskończone źródło Yang.

## 4. Decyzje dla właściciela (propozycje)

**Y1. Mikstury PE jako odpływ Yang i odpowiedź na brak PE (powiązane z D1 z audytu walki).** Automatyczne użycie Niebieskiej Mikstury, gdy PE spadnie poniżej kosztu najtańszej umiejętności, kupowanej po cenie `shopBuy` z `item_proto` (120 / 360 / 700 Yang). Daje stały, skalowany z aktywnością odpływ i przywraca sens umiejętnościom bez zmiany regeneracji. Wymaga potwierdzenia ilości PE z mikstury w źródłach (wartość `values` w `item_proto`) przed wdrożeniem.

**Y2. Sprzedaż łupów u NPC** — dopiero po potwierdzeniu semantyki ceny sprzedaży w kodzie TMP4 (pkt 3.4). Jest to źródło, nie odpływ, więc tylko razem z Y1 lub Y3.

**Y3. Ulepszanie +0–+9** pozostaje największym naturalnym odpływem w Metin2. Blokada (brak `refine_proto`) jest właściwa; priorytetem powinno być pozyskanie wiarygodnej tabeli. Do tego czasu istnieje autorska tabela zapasowa w `src/game/refinement.ts` (1 000–200 000 Yang, oczekiwany koszt pełnego +9 ok. 1,74 mln), ale **nie jest podłączona do interfejsu** — jej włączenie byłoby decyzją balansową.

**Y4. Przewaga 20 poziomów:** czy blokować także Yang (spójnie z EXP i dropem)? Rekomendacja: tak, ale wpływ ekonomiczny jest niewielki.

## 5. Dalsze kroki

- Po decyzji D1/Y1 ponownie uruchomić `scripts/combat-audit.ts` i `scripts/yang-audit.ts`, a także przeliczyć krzywą EXP.
- Każdy nowy system z kosztem Yang dodawać razem z testem odmowy przy braku salda i wpisem w tabeli odpływów powyżej.


## 6. Decyzje właściciela z 18.12.2026 — wdrożenie

- **Y1 — mikstury PE: wdrożone.** Sklep NPC w zakładce Ekwipunek sprzedaje Niebieskie Mikstury (M/Ś/D: +100/250/400 PE z `item_proto.values[1]`, ceny 120/360/700 Yang z `shopBuy`). Gdy gotowej umiejętności brakuje PE, postać sama wypija najmniejszą wystarczającą miksturę — w polowaniu, offline, w Wieży i z bossem. Przełącznik „Automatyczne mikstury PE” (domyślnie włączony; bez mikstur w plecaku nic się nie dzieje). Kod: `src/game/potions.ts`, `selectCombatSkillWithPotion`.
- **Y2 — sprzedaż: wdrożona.** Cena sprzedaży = `shopSell`, ale nie więcej niż połowa `shopBuy`, więc kupno jest zawsze droższe (test sprawdza wszystkie 3 600+ przedmiotów z ceną kupna; np. Czerwona Mikstura (M) 30 → sprzedaż 15 zamiast 32). Nie są skupowane: przedmioty fabularne (`ITEM_QUEST`, `ITEM_UNIQUE`), czasowe, z bonusami alchemii i założone Smocze Kamienie. Kod: `src/game/shop.ts`.
  - **Podsumowanie łupów sesji walki:** drop z polowania, Wieży i bossów trafia do `lootSession` w zapisie. Okno „Zdobyte łupy” otwiera się po powrocie z trybu offline, po zakończeniu walki z bossem i po wyłączeniu auto walki; jest też pasek „Łupy z sesji walki” z przyciskiem. W oknie zaznacza się, co sprzedać; reszta zostaje w plecaku. Przycisk „Sprzedaj” jest też przy każdym przedmiocie w plecaku. Kod: `src/game/lootSession.ts`, `src/LootSummaryPanel.tsx`.
- **Y3 — ulepszanie +0–+9: włączone** według jawnej tabeli Idle (`REFINE_STEPS`: 90% → 20%, 1 000 → 200 000 Yang, bez materiałów). Nieudana zwykła próba nie niszczy przedmiotu. Zwoje ulepszania używają szansy z tej tabeli i własnych zasad porażki. Gdy pojawi się zweryfikowany `refine_proto`, receptura źródłowa automatycznie ma pierwszeństwo (`resolveRefineRecipe`).
- **Y4 — Yang przy przewadze poziomów: zablokowany** razem z EXP i dropem (zwykłe moby: 20 poziomów, Wieża: 16).

Zapis: nowe pola `autoMpPotions`, `lootSession`, `combatState.hpRegenClock` są opcjonalne i walidowane w `normalizeCharacter`; stare zapisy działają bez migracji.

## Stage 11 — ekonomia endgame po biżuterii 85–100 (19.12.2026)

SYMULACJA (`scripts/stage11-audit.ts economy`, szczegóły: `docs/stage-11-endgame-validation-2026-12.md`, sekcje 6.2 i 7):

- Polowanie na 120: mediana 8 specjalizacji ≈ 203 tys. Yang/h netto (profil C, +7) i ≈ 371 tys. (profil D, +9).
- Pełny ekwipunek endgame: ≈ 105 mln Yang (przerabianie biżuterii 60 mln, zbroja 90 + broń 87 10 mln, ulepszanie do +9 ≈ 34,8 mln) — 280–520 h samego polowania.
- Bossowie 103–110: mikstury ≈ 12–13% nagrody; zysk ≈ 31–39 tys. Yang na walkę.
- Progresja 1–120 (R): wydatki ≈ 58 mln, saldo na końcu 41–83 mln — brak bankructwa.
- Osiągnięcia D-10-2: 23 mln Yang (≈ 22% kosztu gearu), jednorazowe. Ekonomia spójna — bez zmian nagród i dropów.
