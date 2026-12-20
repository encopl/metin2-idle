# Stage 16 — UI Polish + Endgame Progression Audit (20.12.2026)

Zakres: drobne, bezpieczne poprawki UI (bez zmian mechaniki, balansu, danych, VNUM-ów i zapisu) oraz audyt progresji
endgame po zmianach Smoczej Alchemii. **Balans nie był kalibrowany** — rekomendacje w sekcji 6 czekają na decyzję właściciela.

## 1. Stan projektu na początku etapu
- `main` = Stage 15 (PR #60, c977a0c): CI zielone, GitHub Pages wdrożone.
- **PR #61 (naprawa Smoczej Alchemii): otwarty, niescalony**, CI zielone, bez konfliktów. Nie był scalany w tym etapie.
  Audyt endgame (sekcja 4) liczono na kodzie PR #61 — bo to on zmienia reguły — w osobnej kopii roboczej, bez scalania.

## 2. Audyt UI po Stage 15 (automatyczny przegląd 24 widoków przy 320 px)
Sprawdzane w przeglądarce (Chrome headless, build produkcyjny): emoji w widocznym tekście, niewczytane grafiki, panele bez
nagłówka, przyciski < 36 px, tekst < 10,5 px, elementy poza ekranem, poziome przewijanie strony.

| Wynik | Szczegóły |
|---|---|
| Emoji w widocznym tekście | brak (dziennik walki usuwa emoji z komunikatów silnika; kłódka plecaka to SVG od Stage 15) |
| Niewczytane grafiki | brak |
| Poziomy scroll strony | brak w żadnym widoku |
| Item Shop | brak w nawigacji i treści |
| **Pusty panel** | Ekwipunek → Kamienie Duszy bez kamieni: pusta ramka bez nagłówka → **poprawione** |
| **Ukryte strony plecaka** | przy 320 px strony VII–X były poza ekranem w przewijanym pasku → **poprawione** (2 rzędy × 5) |
| **Tekst 9–10 px** | nagłówki sekcji (9 px), notatki, etykiety pasków, komunikaty, etykiety slotów → **podniesione do 11–12 px** (slot 10 px) |
| Pozostałe 10 px | tylko etykiety dolnej nawigacji (rozmiar pilnowany przez test audytu iOS, mieszczą się w 6 kolumnach przy 320 px) |
| Powtórzenia na Pulpicie | karta „Status postaci” powtarzała pasek postaci → **uproszczona** (sekcja 3) |

## 3. Pulpit
Pasek postaci (stale widoczny) pokazuje: imię, klasę/specjalizację, poziom, PŻ, PE, EXP, Yang, bieżącą aktywność i stan walki.
Karta „Status postaci” powtarzała imię, poziom, EXP, Yang i AUTO ON/OFF. Teraz to karta **„Postać · statystyki bojowe”**:
Atak, Obrona, Pokonani (tych danych nie ma w pasku), informacja o poziomie maksymalnym (tylko na 120) i przyciski Postać /
Ekwipunek. Źródła danych i obliczenia bez zmian. Kolejność na telefonie: Wymaga uwagi → Aktualna aktywność → Postać → …
„Co dalej?” zostaje rozwinięte — poza misjami pokazuje postęp celów, następne odblokowanie i cel długoterminowy.

## 4. Audyt endgame — SYMULACJE
Wszystkie liczby poniżej to **SYMULACJE** deterministycznym silnikiem gry (`scripts/stage16-audit.ts`, mulberry32) na danych
gry (mob_proto, bossowie, tabele dropu, item_proto). **To nie są dane z rzeczywistej rozgrywki.**

Założenia:
- 8 specjalizacji, poziomy 95 i 105. Postać: profil C z wcześniejszych audytów (ekwipunek +7 na poziom, Kamienie Duszy +3,
  Biolog ukończony do poziomu, kompan Boczuś, mikstury PE) + Czerwone Mikstury z progiem 90%; wariant „lean”: tylko +7 i mikstury.
- Polowanie: 1 h na najlepszym celu z rankingu gry; pojedynczy cel i grupa 3 (Stage 14).
- Bossowie: wszyscy bossowie i Metiny w zakresie „dla mojego poziomu” (−20…+10), jedna walka każdego; limit: 30 min odnowienia
  na bossa i 3600 s walki na godzinę. **Zakłada ręczne uruchamianie walki co ok. 2–2,5 min** (walki z bossem nie startują same).
- Alchemia: Monte Carlo 200 przebiegów; co godzinę otwierane wszystkie Cor, ulepszanie od najniższej klasy, gdy starcza kamieni
  tego samego rodzaju i Yang; cały Yang z polowania przeznaczony na alchemię. „DAWNE zamierzone” = tabele z dragon_soul_table.txt
  (15/10/5/3 kamieni, rozkład wyników) **bez** błędu z bonusami — w praktyce przed PR #61 ulepszanie klasy było niemożliwe.

## 1. Źródła kamieni Smoczej Alchemii (SYMULACJA, 1 h, profil C: +7, Kamienie Duszy +3, Biolog, Boczuś, alchemia Rzadka)

Odłamek: 3% na zabicie, 10 odłamków → surowy Cor (kamień Surowy). Boss/Metin: Cor bossa 100% (kamień Szlifowany 60% / Rzadki 30% / Antyczny 9% / Legendarny 1%), Fasola 25%.

| Poz. | Specjalizacja | AoE | Cel polowania | Zabicia 1 cel / grupa | Surowe Cor/h 1 cel / grupa | Bossowie wygrani / w zakresie | Śr. walka z bossem | Bossowie/h (limit 30 min) | Yang/h polowanie / bossowie |
|---|---|---|---|---|---|---|---|---|---|
| 95 | Wojownik Body | tak | Podziemny Lod. Człowiek (83) | 593 / 652 | 1.5 / 1.7 | 66 / 66 | 135 s | 26.6 | 659 989 / 12 951 176 |
| 95 | Wojownik Mental | tak | Podziemny Lod. Człowiek (83) | 563 / 978 | 1.5 / 3.0 | 66 / 66 | 136 s | 26.6 | 623 240 / 12 920 781 |
| 95 | Sura WP – Broń | tak | Podziemny Lod. Człowiek (83) | 386 / 447 | 1.0 / 1.0 | 66 / 66 | 147 s | 24.6 | 429 815 / 11 954 829 |
| 95 | Sura BM – Magia | tak | Podziemny Lod. Człowiek (83) | 608 / 724 | 2.7 / 2.9 | 66 / 66 | 134 s | 26.8 | 673 242 / 13 047 641 |
| 95 | Szaman Smok | tak | Podziemny Lod. Człowiek (83) | 563 / 570 | 1.7 / 2.1 | 66 / 66 | 143 s | 25.2 | 625 636 / 12 274 673 |
| 95 | Szaman Leczenie | nie | Podziemny Lod. Człowiek (83) | 562 / 536 | 1.7 / 1.5 | 66 / 66 | 142 s | 25.4 | 623 139 / 12 336 230 |
| 95 | Ninja Sztylety | tak | Podziemny Lod. Człowiek (83) | 546 / 723 | 1.4 / 2.0 | 66 / 66 | 110 s | 32.7 | 609 032 / 15 935 927 |
| 95 | Ninja Łuk | nie | Łowca Setaou (89) | 935 / 870 | 3.1 / 2.9 | 66 / 66 | 115 s | 31.3 | 786 009 / 15 230 556 |
| 105 | Wojownik Body | tak | Łowca Setaou (89) | 603 / 664 | 2.0 / 2.2 | 66 / 66 | 147 s | 24.6 | 506 870 / 12 108 768 |
| 105 | Wojownik Mental | tak | Łowca Setaou (89) | 572 / 1006 | 1.7 / 2.9 | 66 / 66 | 147 s | 24.5 | 478 859 / 12 077 553 |
| 105 | Sura WP – Broń | tak | Łowca Setaou (89) | 376 / 455 | 1.0 / 1.8 | 66 / 66 | 154 s | 23.4 | 318 873 / 11 538 578 |
| 105 | Sura BM – Magia | tak | Łowca Setaou (89) | 602 / 696 | 2.3 / 2.5 | 66 / 66 | 140 s | 25.8 | 509 366 / 12 698 191 |
| 105 | Szaman Smok | tak | Łowca Setaou (89) | 575 / 601 | 1.7 / 1.8 | 66 / 66 | 151 s | 23.9 | 484 404 / 11 778 772 |
| 105 | Szaman Leczenie | nie | Łowca Setaou (89) | 589 / 562 | 1.8 / 1.1 | 66 / 66 | 151 s | 23.9 | 495 655 / 11 789 442 |
| 105 | Ninja Sztylety | tak | Łowca Setaou (89) | 557 / 732 | 1.7 / 2.6 | 66 / 66 | 113 s | 31.7 | 469 846 / 15 637 932 |
| 105 | Ninja Łuk | nie | Łowca Setaou (89) | 935 / 870 | 3.1 / 2.7 | 66 / 66 | 122 s | 29.6 | 786 009 / 14 597 222 |

## 2. Tempo ulepszania klasy (SYMULACJA Monte Carlo, 200 przebiegów, prawdziwe funkcje openRawCor / openBossCor / refineDragonSoulGrade)

Strategia: co godzinę otwierane są wszystkie Cor, potem ulepszane kamienie od najniższej klasy, dopóki starcza kamieni tego samego rodzaju i Yang. Zastrzeżenie: zakłada pełne poświęcenie Yang z polowania na alchemię.

| Reguły | Scenariusz (Cor surowe/h · Cor bossa/h · Yang/h) | 6/6 gniazd | 6× Rzadki+ | 6× Antyczny+ | 6× Legendarny | Yang wydane (mediana) |
|---|---|---|---|---|---|---|
| NOWE (PR #61): 2 kamienie, 60% | poz. 95: tylko polowanie (1 cel) (1.7 · 0.0 · 625 636) | 8 h (p90 13) | 43 h (p90 63) | 113 h (p90 175) | 281 h (p90 436) | 18 410 000 |
| NOWE (PR #61): 2 kamienie, 60% | poz. 95: polowanie + bossowie (mediana 8 spec.) (1.7 · 26.6 · 625 636) | 1 h (p90 1) | 1 h (p90 2) | 3 h (p90 6) | 31 h (p90 70) | 19 370 000 |
| NOWE (PR #61): 2 kamienie, 60% | poz. 105: tylko polowanie (1 cel) (1.8 · 0.0 · 495 655) | 8 h (p90 13) | 39 h (p90 70) | 108 h (p90 183) | 281 h (p90 412) | 19 580 000 |
| NOWE (PR #61): 2 kamienie, 60% | poz. 105: polowanie + bossowie (mediana 8 spec.) (1.8 · 24.6 · 495 655) | 1 h (p90 1) | 2 h (p90 2) | 4 h (p90 8) | 40 h (p90 82) | 19 820 000 |
| DAWNE zamierzone (dragon_soul_table.txt: 15/10/5/3 kamieni, tabele szans) | poz. 95: tylko polowanie (1 cel) (1.7 · 0.0 · 625 636) | 9 h (p90 15) | 1791 h (p90 2525) | > 3000 h | > 3000 h | 10 990 000 |
| DAWNE zamierzone (dragon_soul_table.txt: 15/10/5/3 kamieni, tabele szans) | poz. 95: polowanie + bossowie (mediana 8 spec.) (1.7 · 26.6 · 625 636) | 1 h (p90 1) | 2 h (p90 3) | 6 h (p90 10) | 49 h (p90 85) | 15 520 000 |
| DAWNE zamierzone (dragon_soul_table.txt: 15/10/5/3 kamieni, tabele szans) | poz. 105: tylko polowanie (1 cel) (1.8 · 0.0 · 495 655) | 8 h (p90 14) | 1767 h (p90 2619) | > 3000 h | > 3000 h | 11 690 000 |
| DAWNE zamierzone (dragon_soul_table.txt: 15/10/5/3 kamieni, tabele szans) | poz. 105: polowanie + bossowie (mediana 8 spec.) (1.8 · 24.6 · 495 655) | 1 h (p90 1) | 2 h (p90 3) | 7 h (p90 12) | 54 h (p90 89) | 15 660 000 |

## 3. Bossowie endgame 103–110 a klasa kamieni alchemii (SYMULACJA, poz. 105, profil C: +7, mikstury PŻ 90%)

| Specjalizacja | AoE | Bez alchemii: wygrane / śr. czas | Rzadka (2): wygrane / śr. czas | Antyczna (3) | Legendarna (4) |
|---|---|---|---|---|---|
| Wojownik Body | tak | 32/32 · 149 s | 32/32 · 146 s | 32/32 · 145 s | 32/32 · 145 s |
| Wojownik Mental | tak | 32/32 · 149 s | 32/32 · 146 s | 32/32 · 145 s | 32/32 · 145 s |
| Sura WP – Broń | tak | 32/32 · 149 s | 32/32 · 149 s | 32/32 · 146 s | 32/32 · 148 s |
| Sura BM – Magia | tak | 32/32 · 136 s | 32/32 · 134 s | 32/32 · 133 s | 32/32 · 131 s |
| Szaman Smok | tak | 32/32 · 148 s | 32/32 · 145 s | 32/32 · 145 s | 32/32 · 143 s |
| Szaman Leczenie | nie | 32/32 · 148 s | 32/32 · 145 s | 32/32 · 145 s | 32/32 · 144 s |
| Ninja Sztylety | tak | 32/32 · 117 s | 32/32 · 114 s | 32/32 · 114 s | 32/32 · 112 s |
| Ninja Łuk | nie | 32/32 · 121 s | 32/32 · 121 s | 32/32 · 117 s | 32/32 · 122 s |

Bossowie: Gnoll Lord (103), Główny Gnoll Strażnik (105), Arges (104), Polifem (106), Rakszas (103), Martyaxwar (105), Lemur Hrabia (103), Straż Przyboczna Lemur (105), Generał Kappa (103), Tryton (105), Trupia Twarz (103), Czerwony Wódz (105), Brutalna Trupia Twarz (105), Brutalny Czerwony Wódz (107), Generał Lobster (103), Król Krabbs (105), Rzygacz (106), Król Wobba (107), Kapitan Shrack (105), Ogr Maximus (107), Wierzbolud (110), Eoten (110), Skouman (110), Se-Rang (110), Jin-Hee (110), Trupia Twarz (103), Aku-Boku (105), Arboretum (105), Sycomor (105), Razador (108), Szel (107), Nemere (108).

## 3b. Bossowie endgame 103–110 a klasa kamieni (SYMULACJA, poz. 105, tylko ekwipunek +7 i mikstury PŻ 90% — bez Kamieni Duszy, Biologa i kompana)

| Specjalizacja | AoE | Bez alchemii: wygrane / śr. czas | Rzadka (2): wygrane / śr. czas | Antyczna (3) | Legendarna (4) |
|---|---|---|---|---|---|
| Wojownik Body | tak | 24/32 · 165 s | 32/32 · 167 s | 32/32 · 167 s | 32/32 · 167 s |
| Wojownik Mental | tak | 27/32 · 167 s | 32/32 · 167 s | 32/32 · 167 s | 32/32 · 168 s |
| Sura WP – Broń | tak | 24/32 · 165 s | 32/32 · 167 s | 32/32 · 167 s | 32/32 · 167 s |
| Sura BM – Magia | tak | 26/32 · 159 s | 32/32 · 161 s | 32/32 · 160 s | 32/32 · 158 s |
| Szaman Smok | tak | 31/32 · 169 s | 32/32 · 167 s | 32/32 · 167 s | 32/32 · 166 s |
| Szaman Leczenie | nie | 28/32 · 167 s | 32/32 · 167 s | 32/32 · 167 s | 32/32 · 166 s |
| Ninja Sztylety | tak | 28/32 · 121 s | 32/32 · 121 s | 32/32 · 118 s | 32/32 · 124 s |
| Ninja Łuk | nie | 26/32 · 142 s | 32/32 · 152 s | 32/32 · 144 s | 32/32 · 136 s |

Bossowie: Gnoll Lord (103), Główny Gnoll Strażnik (105), Arges (104), Polifem (106), Rakszas (103), Martyaxwar (105), Lemur Hrabia (103), Straż Przyboczna Lemur (105), Generał Kappa (103), Tryton (105), Trupia Twarz (103), Czerwony Wódz (105), Brutalna Trupia Twarz (105), Brutalny Czerwony Wódz (107), Generał Lobster (103), Król Krabbs (105), Rzygacz (106), Król Wobba (107), Kapitan Shrack (105), Ogr Maximus (107), Wierzbolud (110), Eoten (110), Skouman (110), Se-Rang (110), Jin-Hee (110), Trupia Twarz (103), Aku-Boku (105), Arboretum (105), Sycomor (105), Razador (108), Szel (107), Nemere (108).

### Kluczowe ustalenia
1. **Bossowie są główną ekonomią endgame.** Profil C wygrywa ze wszystkimi 66 bossami/Metinami w zakresie w ok. 110–155 s.
   Przy aktywnej grze daje to ~24–33 zwycięstw/h: **~12–16 mln Yang/h z bossów wobec 0,3–0,8 mln Yang/h z polowania**
   (×20 dla bossów 103–110, decyzja Stage 9), ~25 Cor bossa/h i ~6 Smoczych Fasoli/h. Polowanie daje 1–3 surowe Cor/h.
2. **Nowe reguły alchemii (PR #61)** przy farmie bossów: pełne 6 gniazd w 1 h, 6× Rzadki w 1–2 h, 6× Antyczny w 3–4 h,
   6× Legendarny w ~31–40 h (p90 70–82 h). Dawne zamierzone tabele: odpowiednio 2 h / 6–7 h / 49–54 h — przyspieszenie
   ok. **1,3–1,6×**, bo i tak dominuje Cor bossa (kamienie od klasy Szlifowany). Bez bossów (samo polowanie) różnica jest ogromna:
   6× Rzadki **~40 h zamiast ~1 800 h**, 6× Legendarny ~280 h zamiast > 3 000 h.
3. **Szlif i „+” (siła) nie dają żadnej premii.** `activeDragonSoulBonuses` liczy bonus główny i bonusy dodatkowe tylko z klasy
   kamienia (`dragonSoulBonusValue(…, grade)`); krok (szlif) i siła nie są używane. Ulepszanie szlifu i wzmocnienie Fasolą
   kosztują Yang i kamienie, a nic nie zmieniają w statystykach.
4. **Bossowie endgame 103–110:** z samym ekwipunkiem +7 (bez Kamieni Duszy, Biologa, kompana) postać wygrywa 24–31 z 32
   walk (75–97%). **Już Rzadka alchemia (klasa 2) daje 32/32 dla wszystkich 8 specjalizacji**; Antyczna i Legendarna nie
   zmieniają już wyniku ani czasu (walka ~2–3 min). Z profilem C wszystkie walki są wygrane także bez alchemii.
   Przy nowych regułach Rzadki zestaw jest osiągalny w 1–2 h farmy bossów (lub ~40 h polowania), więc kalibracja „na styk”
   (decyzje B1/Stage 9–10) praktycznie przestaje działać zaraz po wejściu w endgame.
5. **AoE vs bez AoE (polowanie na grupę 3):** specjalizacje z umiejętnościami obszarowymi zyskują na grupie do +76% zabić
   (Wojownik Mental 572 → 1006 na poz. 105), bez AoE tracą (Szaman Leczenie 589 → 562, Ninja Łuk 935 → 870). Wpływ na
   odłamki jest mały (1–3 surowe Cor/h), bo i tak przeważają bossowie.
6. **Smocza Fasola:** ~6/h przy farmie bossów — dużo, ale ponieważ „+” nic nie daje (pkt 3), nie przyspiesza progresji.

## 5. Zmienione pliki (UI)
- `src/App.tsx` — karta Pulpitu „Postać · statystyki bojowe”.
- `src/SoulStonePanel.tsx` — nagłówek i informacja zamiast pustego panelu.
- `src/style.css` — blok „Stage 16”: minimalny tekst 11 px, komunikaty 12 px, strony plecaka 2 × 5 przy ≤ 430 px, karta Pulpitu.
- `scripts/stage16-audit.ts` — narzędzie audytu (nie część buildu; uruchamiane na kodzie PR #61), `docs/stage16/*.md` — wyniki.

## 6. Rekomendacje balansu — WYMAGAJĄ DECYZJI WŁAŚCICIELA (nie wdrożone)

### R1. Szlif i „+” bez efektu
- **Problem:** ulepszanie szlifu i wzmocnienie Fasolą nie zmieniają statystyk (pkt 4.3).
- **Dane:** kod `activeDragonSoulBonuses` / `dragonSoulBonusValue`; brak użycia `step` i `strength`.
- **Wpływ:** gracz wydaje Yang, kamienie i Fasolę bez korzyści; system wygląda na zepsuty.
- **Propozycja:** (a) szlif i „+” zwiększają bonus główny, np. +5% za każdy stopień szlifu i +4% za każdy „+”; albo
  (b) ukryć szlif i „+” do czasu decyzji.
- **Ryzyko:** (a) dodatkowo przyspiesza endgame (pkt R2–R3); trzeba przeliczyć bossów 103–110.
- **Testy:** jednostkowe `activeDragonSoulBonuses` (szlif/siła), regresja `combat.audit`, symulacja bossów 103–110.

### R2. Bossowie jako dominujące źródło Yang i Cor
- **Problem:** ~12–16 mln Yang/h i ~25 Cor/h z bossów wobec ~0,5 mln Yang/h i ~2 Cor/h z polowania (pkt 4.1).
- **Wpływ:** polowanie w endgame jest nieopłacalne; cała progresja (Yang na ulepszenia, alchemia) zależy od ręcznego klikania bossów.
- **Propozycja (do wyboru):** obniżyć szansę Cor bossa (np. 100% → 25%), ograniczyć Cor bossa do bossów ≥ poziom postaci −10,
  albo zmniejszyć mnożnik Yang ×20 dla bossów 103–110.
- **Ryzyko:** spowolnienie endgame dla aktywnych graczy; zmiana decyzji Stage 9 (Yang ×20).
- **Testy:** `stage16-audit.ts sources alchemy` przed i po; testy `bossRewards`, `alchemy`.

### R3. Rzadka alchemia przełamuje kalibrację bossów „na styk”
- **Problem:** klasa 2 daje 100% wygranych z bossami 103–110 przy samym +7 (pkt 4.4), a jest osiągalna w 1–2 h.
- **Propozycja:** ponowna kalibracja bossów 103–110 z założeniem „+7 i alchemia Rzadka” (zamiast samego +7) albo osłabienie
  bonusów klasy 2 (np. mniej bonusów dodatkowych).
- **Ryzyko:** gracze bez alchemii przegrywają częściej; trzeba sprawdzić wszystkie 8 specjalizacji.
- **Testy:** `boss-gear-audit.ts`, `stage16-audit.ts bosses` (profil C i lean).

### R4. Polowanie na grupę bez AoE
- **Problem:** specjalizacje bez umiejętności obszarowych (Szaman Leczenie, Ninja Łuk) tracą 5–35% zabić na grupie (pkt 4.5).
- **Propozycja:** pozostawić (decyzja D-14-1 „zostaw jak wyjdzie”) albo dodać informację w oknie wyboru potworów, że grupa
  opłaca się tylko z umiejętnościami obszarowymi.
- **Ryzyko:** brak (opcja informacyjna jest czysto UI).

## 7. Testy
- `npm run build` (testy node + `tsc -b` + Vitest + Vite): OK — 66 plików, 970 testów.
- Chrome headless (build produkcyjny): regresja Stage 14 **56/56**, Stage 15 **45/45** (320 × 568, 390 × 844, 1280 × 900:
  wszystkie 24 widoki bez poziomego scrolla, okna w ekranie ze stałą stopką, zapis nienaruszony, brak błędów JS);
  przegląd Stage 16 przy 320 px: brak emoji, brak niewczytanych grafik, brak paneli bez nagłówka, brak elementów poza ekranem
  (poza paskami przewijanymi celowo: zakładki).
- Mechanika i zapis bez zmian — nie zmieniono silnika, danych ani formatu zapisu.
- **Nie testowano na fizycznym iPhonie ani w trybie PWA na iOS.**

## 8. Znane problemy
- Dolna nawigacja ma etykiety 10 px (zgodnie z audytem iOS) — do ewentualnej zmiany razem z testem `uxCss`.
- Pulpit nadal ma 8 kart (~3 000 px przy 390 px); „Co dalej?” i „Wymaga uwagi” częściowo wymieniają te same misje.
- Symulacja bossów zakłada aktywną grę i jedną walkę każdego bossa na pomiar; rzeczywiste tempo zależy od gracza.
