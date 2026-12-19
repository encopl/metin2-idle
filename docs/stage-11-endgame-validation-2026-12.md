# Stage 11 — Endgame Validation & Player Experience (19.12.2026)

> Wszystkie liczby z symulacji to **SYMULACJA** deterministycznym silnikiem gry (mulberry32, wiele prób), a nie wyniki
> rzeczywistej rozgrywki. Surowe tabele i polecenia: `docs/sim/stage11-endgame-validation.md`.

## 1. Zakres audytu

| Część | Co sprawdzono | Jak |
|---|---|---|
| 11A Regresja Stage 10 | limit 120, EXP ze wszystkich źródeł, Yang/drop na 120, import zapisów 120 i 121+, osiągnięcia końca sag i poz. 120, biżuteria 85–100 i jej ewolucja, koszty przerabiania, auto-mikstury PŻ, pytanie o próg przed walką, bossowie po kalibracji, offline, questy, nagrody bossów, save | przegląd kodu (`achievements.ts`, `itemEvolution.ts`, `potions.ts`, `huntMaps.ts`, `save.ts`, wszystkie wywołania `grantExp` / `addYangReward` / odejmowania Yang, `App.tsx`), istniejące testy Stage 10 + nowy plik testów |
| 11B Ekonomia endgame | polowanie na 120 (8 specjalizacji, profile C +7 i D +9), koszt pełnego gearu, opłacalność bossów, nagrody osiągnięć, saldo po progresji 1–120 | `stage11-audit.ts economy achievements`, `progression-sim.ts --scenarios R` |
| 11C Ekwipunek | 8 slotów × 8 specjalizacji: najwyższy przedmiot ze źródłem w grze vs `item_proto`, źródła, receptury | `endgame-audit.ts availability`, przegląd `itemEvolution.ts` |
| 11D Bossowie | 83 bossów × 8 specjalizacji × +0/+4/+7/+9 × progi 30/50/90%; powtórka +7/+9 @90% na 10 próbach; Beran wg profilu | `boss-gear-audit.ts --hp-threshold`, `stage11-audit.ts bosses`, `stage9-audit.ts bosses beran` |
| 11E Osiągnięcia | 72 osiągnięcia: dane, progi sag, jednorazowość, wyświetlanie postępu, stare zapisy, proporcje nagród | przegląd kodu + testy |
| 11F UX | „Co dalej?”, panel bossów, Angmur, osiągnięcia, sklep mikstur, bestiariusz, bilans offline | przegląd `App.tsx`, `playerGuidance.ts`, `PlayerGuidancePanel.tsx` |
| 11G iPhone / PWA | checklista ręczna (sekcja 9) | przegląd kodu i CSS; **na fizycznym iPhonie nie testowano** |
| 11H Jakość | duplikacja nagród, wywołania `grantExp`/`addYangReward`, odejmowanie Yang, normalizacja zapisu, typy | przegląd kodu, `tsc -b` (strict, `noUnusedLocals`) |

## 2. Znalezione błędy

1. **Osiągnięcia ze starego zapisu nie dało się odebrać** (11A/11E). Osiągnięcia są oceniane tylko po zabiciu potwora,
   walce z bossem i biegu Wieży. Postać, która miała już poziom 120 albo 52/60 misji przed dodaniem osiągnięć D-10-2
   (oraz każdy import takiego zapisu), widziała w panelu „Dokonania” pełny pasek „120 / 120” **bez przycisku odbioru**,
   dopóki czegoś nie pokonała. „Odbierz wszystkie” też ich nie obejmowało.
2. **Komunikat odbioru zawyżał nagrodę** (11E). Gdy zapis miał odebrane już Yang/EXP, a nie przedmioty (zapisy sprzed
   nagród przedmiotowych), komunikat i tak podawał pełne Yang i EXP, choć przyznawano tylko przedmioty.
3. **Pytanie o próg 90% zużywało się na bossie w cooldownie** (11A, D-10-0). Pytanie „raz na sesję” pojawiało się także
   wtedy, gdy walka nie mogła się rozpocząć — potem przy prawdziwej walce już go nie było.
4. **Pytanie o próg nie mówiło o braku mikstur** (11F). Gracz bez Czerwonych Mikstur mógł ustawić 90% i przegrać, nie
   wiedząc, że próg nic nie daje.
5. **Przerabianie u Angmura / Jae-Seon Kima bez ochrony salda** (11A, defensywnie). Kontrola `yang < koszt` przepuszczała
   uszkodzone saldo (NaN) — wynikiem byłoby NaN Yang. Wszystkie inne miejsca odejmujące Yang (ulepszanie, zwoje, sklep,
   alchemia, Wieża) już miały pełną kontrolę. Zapis z normalizacji nie zawiera NaN, więc to zabezpieczenie na przyszłość.
6. **„Co dalej?” nie prowadził do nowych systemów Stage 10** (11F): brak informacji o nagrodach osiągnięć do odebrania,
   brak wskazania kowali Przylądka (Jae-Seon Kim, Admirał Angmur) od poz. 90 i ścieżki biżuterii do 100 na 120.

Nie znaleziono: podwójnego przyznania nagrody, utraty nagrody, duplikacji przedmiotów, ujemnego Yang, błędnego EXP,
blokady questów ani crasha przy starym zapisie (pokrywają to testy z sekcji 4).

## 3. Wykonane poprawki (bez zmiany balansu)

| Poprawka | Pliki |
|---|---|
| `syncedAchievementSave(character)` — czysta, idempotentna synchronizacja: panel „Dokonania”, pojedynczy odbiór i „Odbierz wszystkie” widzą osiągnięcia, których warunek jest już spełniony (stare zapisy, import). Nie przyznaje nagród samodzielnie. | `src/game/achievements.ts`, `src/App.tsx` |
| Komunikat odbioru podaje faktycznie przyznane EXP, Yang i liczbę przedmiotów | `src/App.tsx` |
| Pytanie o próg 90% tylko gdy boss jest gotowy do walki; pytanie podaje zapas Czerwonych Mikstur albo informuje o ich braku i wskazuje sklep | `src/App.tsx`, `src/game/potions.ts` (`hpPotionStock`, opcjonalny parametr `bossHpThresholdQuestion`) |
| Przerabianie: odmowa przy saldzie niebędącym bezpieczną liczbą całkowitą | `src/game/itemEvolution.ts` |
| „Co dalej?”: pozycja 🏆 „Nagrody za osiągnięcia do odebrania” (najcenniejsze najpierw, znika po odbiorze); odblokowanie „Kowale Przylądka Smoczego Ognia” na poz. 90 (próg z receptury, powiadomienie po awansie); cel 90–119 i 120 wskazuje Angmura i biżuterię do Szafirowej (100) | `src/game/playerGuidance.ts`, `src/PlayerGuidancePanel.tsx` |
| Narzędzie audytu Stage 11 (ekonomia 120, zestawienie bossów dla wielu progów, nagrody osiągnięć) | `scripts/stage11-audit.ts` |

Bez zmian: krzywa EXP, balans klas, mnożniki bossów, dropy, statystyki przedmiotów, nagrody osiągnięć, receptury,
format zapisu i schemat Dexie, `mob_proto` / `item_proto`.

## 4. Wyniki testów

- Przed: **880** testów w 60 plikach (zielone), `tsc -b` zielony.
- Po: **901** testów w 61 plikach (zielone), `tsc -b` zielony, `npm run build` zielony (walidatory danych, `tsc`, Vitest, Vite).
- Nowy plik `src/game/stage11EndgameValidation.test.ts` (21 testów):
  - osiągnięcia: unikalne ID, nieujemne nagrody, przedmioty nagród istnieją w `item_proto` pod tą samą nazwą, bossowie
    osiągnięć istnieją w danych, progi 52/60/120 zgodne z sagami, brak EXP w osiągnięciach dostępnych tylko na 120;
  - jednorazowość: pojedynczy odbiór + „odbierz wszystkie” + ponowny odbiór — bez podwójnej nagrody; wybór broni poza „odbierz wszystkie”;
  - stare zapisy: 120 sprzed D-10-2, import 123 (EXP 0, osiągnięcie dostępne), import 52 / 60 misji, zapis bez `claimedItemIds`, idempotencja synchronizacji, EXP osiągnięcia na 120 = 0;
  - przerabianie biżuterii: saldo dokładnie 5 mln → 0, za mało / NaN / ujemne → odmowa, brak materiałów → nic nie zużyte, drugie przerobienie tego samego wpisu nie duplikuje, koszt pełnej ścieżki 12 × 5 mln;
  - pytanie o próg: zapas / brak mikstur, `hpPotionStock` pomija mikstury przeterminowane i inne przedmioty;
  - „Co dalej?”: przypomnienie o nagrodach (także ze starego zapisu) znika po odbiorze, cele 89/95/120, brak mutacji zapisu.
- `playerGuidance.test.ts`: zaktualizowana lista odblokowań (nowe „cape-smiths” na 90).

## 5. Metodologia

- Bossowie: `boss-gear-audit.ts` — postać na poziomie bossa, najlepszy ekwipunek ze źródłem w grze na ten poziom
  (z biżuterią 85–100) z ulepszeniem +0/+4/+7/+9, umiejętności, auto-mikstury PE, 500 Czerwonych Mikstur (D), próg suwaka
  30/50/90%; bez Kamieni Duszy, alchemii, Biologa i chowańca. 3 próby na parę boss × specjalizacja; +7/+9 @90% powtórzone
  na 10 próbach.
- Ekonomia 120: `stage11-audit.ts economy` — 1 h polowania prawdziwym silnikiem na najlepszym celu z rankingu gry, profile
  C (+7, kamienie +3, Biolog, alchemia Rzadka, chowaniec) i D (+9, kamienie +4, alchemia Legendarna). Koszt ulepszania =
  oczekiwany (koszt próby / szansa, tylko Yang). Bossowie: nagroda × % wygranych − mikstury.
- Progresja: `progression-sim.ts --scenarios R` (bez zmian metody względem Stage 9–10).

## 6. Wyniki symulacji

### 6.1 Bossowie po D-10-4 — progi mikstur (średnio 83 bossów × 8 specjalizacji)

| Próg | +0 | +4 | +7 | +9 | 103–110 +7 | 103–110 +9 | Mikstur PŻ/walkę (+7) |
|---|---|---|---|---|---|---|---|
| 30% | 1% | 3% | 13% | 48% | 10% | 77% | 13 |
| 50% (domyślny) | 4% | 11% | 41% | 82% | 37% | 94% | 22 |
| **90% (kalibracja)** | 16% | 36% | **84%** | **96%** | **83%** | **99%** | 31 |

| Boss | +7 @90% | +9 @90% | +7 @50% | +9 @50% | +7 @30% |
|---|---|---|---|---|---|
| Razador (108) | 17% (10 prób: 29%) | 79% (10 prób: 88%) | 4% | 21% | 0% |
| Tryton (105) | 92% | 100% | 63% | 88% | 25% |
| Polifem (106) | 83% | 100% | 63% | 96% | 21% |
| Ogr Maximus (107) | 92% | 100% | 67% | 96% | 21% |
| Beran-Setaou (97) | 0% | 0% | 0% | 0% | 0% |

Specjalizacje @90%: +7 78% (body) – 90% (healer, blade); +9 94% (weapon) – 98% (body). Bossowie 103–110 przy +7: 74–90%.

Beran-Setaou (walka na 900 ciosów, `stage9-audit.ts beran`): 0/3 w profilu R (bez systemów), **3/3 w profilu C i D** dla
wszystkich 8 specjalizacji (412–761 s). Beran zgodnie z założeniem wymaga rozwiniętych systemów (alchemia, Biolog).

### 6.2 Ekonomia na poziomie 120

| | Profil C (+7) | Profil D (+9) |
|---|---|---|
| Polowanie, Yang/h netto (mediana 8 specjalizacji) | ≈ 203 tys. | ≈ 371 tys. |
| Zakres specjalizacji | 150 tys. (archer) – 266 tys. | 251 tys. (archer) – 394 tys. |

| Koszt pełnego ekwipunku endgame (tylko Yang) | Yang |
|---|---|
| Ulepszenie jednego przedmiotu +0 → +9 (oczekiwane) | ≈ 1,74 mln |
| Przerabianie biżuterii 54 → 100 (12 × 5 mln) | 60 mln |
| Zbroja 90 (Angmur) + broń 87 (Jae-Seon Kim) | 10 mln |
| Ulepszanie 8 przedmiotów końcowych + 12 modeli pośrednich biżuterii do +9 | ≈ 34,8 mln |
| **Razem** | **≈ 105 mln** |

Czas sfinansowania samym polowaniem na 120: ≈ 517 h (C) / ≈ 283 h (D). Do tego materiały: 12 × (2 Zwoje Błogosławieństwa,
3 Broszury Szermierki, 100 Odłamków Energii).

Bossowie 103–110 (34 bossów, nagroda 24,6–91,8 tys. Yang, mediana 45 tys.; Czerwona Mikstura (D) 150 Yang):

| Ulepszenie | % wygranych | Mikstur / walkę | Koszt mikstur | Śr. czas | Zysk / walkę | Zysk / h ciągłych walk |
|---|---|---|---|---|---|---|
| +7 | 83% | 39 | ≈ 5,8 tys. | 151 s | ≈ 31 tys. | ≈ 0,75 mln |
| +9 | 99% | 37 | ≈ 5,6 tys. | 149 s | ≈ 39 tys. | ≈ 0,95 mln |

Zysk/h zakłada ciągłe, ręcznie rozpoczynane walki z rotacją bossów (górna granica; typowa sesja idle to polowanie).

Regresja 1–120 (R): godziny do 120 identyczne z raportem decyzji Stage 10 (452–778 h; Sura Weapon 778 h — S1-W). Wydatki na
ulepszanie ≈ 58 mln Yang, saldo na końcu 41–83 mln — **gracz nie zostaje bez Yang**. Pierwsze 16–17 poziomów ma ulepszenie
poniżej celu z braku Yang (znane od Etapu 4, bez wpływu na endgame).

### 6.3 Osiągnięcia

| Kategoria | Osiągnięć | Yang | EXP | Sztuk przedmiotów |
|---|---|---|---|---|
| Walka | 32 | 21,96 mln | 1,75 mln | 24 |
| Postęp | 8 | 10,02 mln | 26,9 tys. | 139 |
| Odkrywanie | 9 | 13,02 mln | 1,03 mln | 372 |
| Łowca | 23 | 1,68 mln | 361 tys. | 4 |

Razem 72 osiągnięcia, 46,7 mln Yang; osiągnięcia D-10-2 to 23 mln (49% sumy) i materiały na 4 z 12 przerobień biżuterii.

## 7. Status ekonomii — **spójna, bez zmian**

- Polowanie na 120 daje 0,15–0,39 mln Yang/h netto; pełny ekwipunek endgame kosztuje ≈ 105 mln → 280–520 h samego
  polowania, mniej z bossami i osiągnięciami. To długi, ale skończony cel — zgodny z decyzją o długim endgame (opcja c).
- Bossowie 103–110 są opłacalni: koszt mikstur ≈ 13% nagrody przy +7, ≈ 12% przy +9; zysk na godzinę walk 2,5–3,7 ×
  polowania (efekt D-B4 ×20 — zamierzony). Inflacji nie ma: Yang nie ma ujścia poza ulepszaniem/przerabianiem/sklepem, a
  te pochłaniają ≈ 105 mln na postać.
- Osiągnięcia D-10-2 (23 mln) to ≈ 22% kosztu pełnego gearu i ≈ 60–110 h polowania — wysoka, ale jednorazowa nagroda za
  ≈ 450–780 h gry; nie jest nieproporcjonalna. Jednorazowość potwierdzona testami (`claimedIds` + `claimedItemIds`).
- Saldo po 1–120: 41–83 mln — wystarcza na kontynuację ulepszania.

## 8. Status ekwipunku — **zamknięty audytem**

| Slot | Ze źródłem w grze / w `item_proto` (8 specjalizacji identycznie) | Źródło najwyższego |
|---|---|---|
| Broń | 87 / 87 | Jae-Seon Kim (G1, przerobienie +9) |
| Zbroja | 90 / 90 | Admirał Angmur (G2) |
| Hełm | 80 / 80 | drop: Płomień, Ognisty Wojownik, Metin Pung-Ma, Beran (5%) |
| Tarcza | 81 / 81 | drop: Źli Piekielni (83–86), Tartar |
| Buty | 65 / 65 | Buty Euforii — wyłącznie Beran-Setaou (5%); dostępne wcześniej Buty Ognistego Ptaka (59) z Silnej Lodowej Wiedźmy 12,5% |
| Bransoleta / Naszyjnik / Kolczyki | 100 / 100 | Admirał Angmur (D-10-3) |

- Ciągła progresja: każdy slot ma przedmiot do maksimum `item_proto`; brak niepotwierdzonych źródeł (każde źródło to drop z
  danych, receptura z Wiki albo jawna reguła właściciela G1/G2/D-10-3). Receptury używają wyłącznie istniejących przedmiotów.
- Biżuteria 100 nie niszczy wcześniejszego balansu: bossowie 1–102 bez zmian względem Stage 10, bossowie 103–110
  przekalibrowani w D-10-4 (wynik +7 @90%: 83%).
- Buty 65 są związane z Beranem — spójne z rolą Berana jako celu „pełnego endgame”; nie jest to dead end (buty 59 dostępne).
- Kamienie Duszy, alchemia i Biolog: bez zmian od Stage 9–10 (audyty `long-term-systems-audit-2026-12.md`); Beran
  pokonywany w profilach C/D potwierdza, że systemy są potrzebne i wystarczające.

## 9. Status bossów

- Trudność rośnie z poziomem (`stage9-audit bosses`: +7 96% w 40–59 → 79–81% w 95–110).
- +9 jest wyraźnie lepsze od +7: średnio +12 p.p. (84% → 96%); Razador 17–29% → 79–88%.
- Biżuteria nie powoduje nadmiernego wzrostu: po D-10-4 bossowie 103–110 przy +7 @90% = 83% (cel „na styk”).
- Banalni (≥ 75% wygranych bez ulepszeń, 3 próby): Skalista Małpa (30) i Bestialski Kapitan (42) — pierwsi bossowie gry,
  co jest naturalne. Niemożliwy: tylko Beran w profilu bez systemów (zamierzone).
- Każda klasa ma realną szansę: najsłabsza spec przy +7 @90% — 74% (body, 103–110).
- Obserwacja: Królowa Pająków (60) — 73% zarówno przy +7, jak i +9 (10 prób). Boss ma krytyk 20% i przebicie 20% w danych,
  więc wynik zależy głównie od losowania, nie od gearu. Bez zmian (dane źródłowe, decyzja trudności należy do właściciela).

## 10. Status osiągnięć

- 72 osiągnięcia, ID unikalne, nagrody nieujemne, przedmioty nagród i bossowie istnieją w danych (testy).
- 52 misje = koniec Sagi II (misja 53 wymaga 120), 60 = wszystkie trzy sagi, 120 = limit poziomu (testy).
- Jednorazowość: potwierdzona (pojedynczy odbiór, „odbierz wszystkie”, ponowny odbiór, zapisy sprzed nagród przedmiotowych).
- Wyświetlanie: naprawione dla starych zapisów (sekcja 2.1); komunikat odbioru podaje faktyczne nagrody.
- Osiągnięcia Biologa: **nie istnieją** — Biolog nagradza stałymi premiami. Osiągnięcia poziomowe: 10, 25, 30, 40, 50, 60, 75,
  120 — przerwa 75 → 120 (≈ 300–600 h). Propozycja D-11-1 (sekcja 13), bez wdrożenia.
- Cele endgame: bossowie (46 progów), Wieża (3), Beran (3), Rozpruwacz (3), sagi, poziom 120 — **wystarczające**.

## 11. Status save compatibility

- Stary zapis bez nowych pól: `normalizeCharacter` uzupełnia wartości (testy Stage 10 + nowe).
- Poziom 120 / 121+: poziom zachowany, EXP 0, osiągnięcie poz. 120 dostępne od razu (nowy test), nagrody Przylądka dla 121+ (D-10-1).
- Zapis z `claimedIds` bez `claimedItemIds`: dostaje tylko przedmioty, bez drugiego Yang/EXP (nowy test).
- Format zapisu i schemat Dexie bez zmian. Synchronizacja osiągnięć nie zapisuje niczego sama — zapis zmienia się dopiero przy odbiorze.

## 12. Status UX

- „Co dalej?”: przypomina o nagrodach osiągnięć, wskazuje kowali Przylądka od 90 i ścieżkę biżuterii na 120.
- Panel bossów: pytanie o próg tylko przed faktyczną walką, z informacją o zapasie mikstur.
- Panel „Dokonania”: osiągnięcia ze spełnionym warunkiem od razu do odebrania.
- Bez zmian układu, CSS ani stylu Stones Chronicles. Pozostałe panele (bestiariusz, mapy, Angmur, wyprawy, bilans offline,
  łupy) — przejrzane, bez nowych problemów względem Stage 10.

### Checklista ręczna iPhone Safari / PWA (Stage 11G)

**Na fizycznym iPhonie nie testowano.** Do wykonania przez właściciela w Safari i w PWA z ekranu głównego, w pionie i w poziomie:

1. Szerokości 320 / 375 / 390 / 430 px: zakładki u góry mieszczą się lub przewijają poziomo; brak poziomego przewijania strony.
2. Bezpieczne obszary: w PWA nagłówek nie wchodzi pod notch / Dynamic Island, dół nie chowa się pod paskiem domowym.
3. Obrót ekranu w trakcie walki z bossem i w panelu Ekwipunku — układ wraca poprawnie, walka trwa.
4. „Co dalej?”: nowa pozycja 🏆 z długą listą tytułów zawija się, przycisk „Questy” przenosi do zakładki.
5. Questy → Dokonania: postać 120 / 60 misji — przyciski „Odbierz nagrodę” widoczne od razu; komunikat po odbiorze.
6. „Odbierz wszystkie dostępne nagrody” — jeden komunikat, brak podwójnych nagród po szybkim podwójnym dotknięciu.
7. Wyprawy → bossowie: przy progu < 90% okno pytania pojawia się raz na sesję, z liczbą mikstur; „Anuluj” zostawia próg.
8. Boss w cooldownie: przycisk nieaktywny, okno pytania nie pojawia się.
9. Suwak mikstur PŻ: przesuwa się palcem, wartość zapamiętana po zamknięciu i ponownym otwarciu PWA.
10. Ekwipunek → przedmiot +9: przycisk „Przerób u Admirał Angmur → …” nie wychodzi poza ekran przy 320 px; okno potwierdzenia czytelne.
11. Długie nazwy (np. „Pancerz Diabel. Rogu+0”, „Szafirowa Bransoleta+9”) i długie listy nagród osiągnięć (5 ikon) — zawijają się.
12. Tooltipy ikon (łupy, bossowie, nagrody): otwierają się dotknięciem, zamykają drugim dotknięciem lub dotknięciem obok.
13. Sklep NPC: przyciski ×1 / ×10 / ×100 mają rozmiar ≥ 40 px.
14. Dziennik questów trzech sag (14 rozdziałów, 60 misji) przewija się płynnie.
15. Bilans sesji po powrocie z offline (postać 120): EXP 0, Yang i łupy zgodne z dziennikiem.
16. PWA offline (tryb samolotowy): aplikacja się otwiera, postęp offline do 8 h nalicza się po powrocie.

## 13. Nierozstrzygnięte decyzje właściciela

| ID | Temat | Symulacja / fakty | Korzyści | Ryzyka | Rekomendacja |
|---|---|---|---|---|---|
| D-11-1 | Osiągnięcia poziomowe 90 i 105 | **Zatwierdzone i wdrożone 19.12.2026** — sekcja 15 | — | — | — |
| D-11-2 | Domyślny próg mikstur 50% | +7: 41% wygranych przy 50% vs 84% przy 90% | — | — | **Bez zmian** (D-10-0 działa; pytanie przed walką teraz pokazuje zapas mikstur) |
| D-11-3 | Razador (108) | +7 @90%: 17–29%, +9: 79–88% | — | — | **Bez zmian** — zgodne z decyzją „Razador musi być silniejszy” |

Bez zmian (wcześniejsze decyzje): krzywa EXP, balans klas, mnożniki bossów (D-10-4), Beran-Setaou, Sura Weapon (S1-W), Saga II S_KNIGHT (D-S1), nagrody D-10-2.

## 14. Rekomendowany następny etap

**Stage 12 — Manual Device Pass & Long-Term Polish**: (1) przejście checklisty iPhone z sekcji 12 przez właściciela i
poprawki tego, co wyjdzie na urządzeniu; (2) decyzja D-11-1; (3) refaktoryzacja techniczna o niskim ryzyku — wspólna
funkcja przyznawania nagród misji/kampanii/zadań pobocznych (dziś powielona w `engine/idle.ts` i `engine/bosses.ts`) oraz
wspólne dodawanie przedmiotów nagród osiągnięć w `App.tsx`, każda z testem równoważności zachowania.

## 15. D-11-1 — wdrożone osiągnięcia poziomowe 90 i 105 (19.12.2026)

Decyzja właściciela: „Ok dodaj osiągnięcia” (propozycja z sekcji 13). Kategoria Postęp, bez wyboru broni:

| ID | Tytuł | Próg | EXP | Yang | Przedmioty |
|---|---|---|---|---|---|
| `level-90` | Weteran Przylądka | 90 | 20 000 | 250 000 | 4× Zwój Błogosławieństwa, 2× Kamień Kowala, 1× Magiczny Kamień, 50× Odłamek Energii |
| `level-105` | Pogromca smoczych ziem | 105 | 30 000 | 500 000 | 4× Zwój Błogosławieństwa, 3× Kamień Kowala, 2× Magiczny Kamień, 50× Odłamek Energii, 3× Broszura Szermierki |

- EXP ≈ 0,1% potrzebnego na poziom (19,6 mln na 90, 22,2 mln na 105) — tempo 90–120 bez zmian.
- Yang razem 0,75 mln ≈ 0,7% kosztu pełnego gearu endgame (≈ 105 mln); około 2–4 h polowania na 120.
- Materiały razem wystarczają na dokładnie jedno przerobienie biżuterii u Angmura (2 Zwoje, 3 Broszury, 100 Odłamków) plus Kamienie Kowala do ulepszania.
- Wszystkie przedmioty istnieją w `item_proto` pod tymi nazwami (test). Stare zapisy (np. 120 / 123) dostają oba osiągnięcia od razu do odebrania (`syncedAchievementSave`), odbiór jednorazowy.
- Osiągnięcia: 72 → 74, suma nagród Yang 46,7 → 47,4 mln. Testy: 901 → 904.
