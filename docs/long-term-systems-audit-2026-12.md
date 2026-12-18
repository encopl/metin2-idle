# Audyt systemów długoterminowych — grudzień 2026

Zakres: Biolog (`src/game/biologist.ts`, `biologistTasks.ts`), Smocza Alchemia (`alchemy.ts`, `dragonSoulAlchemy.ts`, `dragonSoulApplies.ts`), Chowańce (`companions.ts`) i Wyprawy (`startExpedition`, `expeditionRewards`, `applyExpeditionBonusReward` w `src/engine/idle.ts`). Pytanie przewodnie: czy te systemy dają realną moc potrzebną po poziomie 75 i czy da się je ukończyć.

## 1. Biolog — najpoważniejszy problem: zadania 3–8 są niewykonalne

Zadania i nagrody pochodzą z polskiej Wiki (8 zadań, poziomy 30–90). Logika oddawania przedmiotów jest poprawna i dobrze przetestowana (jeden przedmiot na próbę, 60% akceptacji, cooldown tylko po udanej próbie, przedmiot końcowy, nagroda raz). Problem leży w **dostępności przedmiotów**:

| Zadanie | Przedmiot (szt. do oddania) | Skąd w grze | Przedmiot końcowy | Skąd w grze |
|---|---|---|---|---|
| 1 (poz. 30) | Ząb Orka 30006 (10 przyjętych ≈ 17 szt.) | tylko bonus wyprawy „Trening” (2,9% na wyprawę) | Kamień Duszy Jinunggyi 30220 | bonus „Trening” |
| 2 (poz. 40) | Księga Klątw 30047 (15 ≈ 25 szt.) | bonus „Trening” (2,9%) | Świątynny Kamień Duszy 30221 | bonus „Eksploracja” (1,25%) |
| 3 (poz. 50) | Pamiątka Po Demonie 30015 (15 ≈ 25) | bonus „Eksploracja” (1,25%) | Kamień Duszy Sagyi 30222 | **brak źródła** |
| 4 (poz. 60) | Matowy Lód 30050 (20 ≈ 34) | „Eksploracja” + 1 potwór poz. 85 | Kamień Duszy Aurtumryu 30223 | **brak źródła** |
| 5 (poz. 70) | Konar Zelkova 30165 (25 ≈ 42) | „Eksploracja” | Kamień Duszy Gyimok 30224 | **brak źródła** |
| 6 (poz. 80) | Certyfikat Tugyisa 30166 (30 ≈ 50) | bonus „Polowanie” (1,3%) | Kamień Duszy Tugyi 30225 | **brak źródła** |
| 7 (poz. 85) | Czerw. Konar Duchodrzewa 30167 (40 ≈ 67) | „Eksploracja” | Kamień Duszy Lasu 30226 | **brak źródła** |
| 8 (poz. 90) | Notatka Przywódcy 30168 (50 ≈ 84) | „Polowanie” | Kamień Liderów 30227 | **brak źródła** |

- Przedmioty Biologa **nie występują w zaimportowanych tabelach dropu** (`drop_tables.json`) — w Metin2 wypadają z potworów przez skrypty misji, których snapshot nie zawiera. Jedynym źródłem jest bonus wyprawy: 20% szans, a potem losowanie z 7–16 pozycji.
- Szacunek: zadanie 1 wymaga ok. **620 wypraw**, zadanie 2 ok. **950 wypraw** (najkrótsza wyprawa trwa 30 min i wstrzymuje polowanie). Zadania 3–8 **nie da się ukończyć**, bo przedmioty końcowe 30222–30227 nie mają żadnego źródła. Kolejne zadania wymagają ukończenia poprzedniego, więc cała ścieżka zatrzymuje się na zadaniu 3.
- Nagrody 7 i 8 (`playerDamageReductionPercent`, `playerDamageBonusPercent`) dotyczą PvP i w grze jednoosobowej nic nie dają. Premie szybkości ruchu (zadania 1 i 5) również nie mają wpływu na symulację. Działają: szybkość ataku (2, 6), obrona (3), atak (4, 6), redukcja obrażeń od potworów (5).
- Szkatułki-nagrody 50109–50115 nie mają w danych zawartości ani sposobu otwarcia — leżą w plecaku bez użytku.

**Dane do decyzji (polska Wiki, `public/data/wiki/items.json`, pole „pochodzenie”):** Ząb Orka — Ork (proto 601, poz. 26), Czarny Ork (636, poz. 46), Łysy Czarny Ork (656, poz. 46); Księga Klątw — Ezot. Dręczyciel (706, poz. 49), Wysoki Dręczyciel (756, poz. 49); Pamiątka Po Demonie — Demon Żołnierz (1001, poz. 57); Konar Zelkova — Duch Drzewa, Driada, Duch Wierzby, Złe Drzewo, Czerwona Driada, Czerwone Złe Drzewo (2301–2315, poz. 65–82); Certyfikat Tugyisa — Niszczyciel, Wojownik z Toporem, Tysięczny Wojownik, Ogry (1401–1603, poz. 66–77); Notatka Przywódcy — bossowie (m.in. Królowa Pająków, Dziewięć Ogonów, Król Demonów, Generał Huashin). Wiki nie podaje szans dropu ani źródeł Kamieni Duszy 30220–30227, Matowego Lodu i Czerwonego Konaru.

## 2. Smocza Alchemia

- Pętla działa: odłamek wypada z 3% zabić, 10 odłamków zamienia się automatycznie w Cor Draconis, Cor daje losowy kamień z prawdziwego zakresu VNUM, boss daje kamień co najmniej klasy 1 (100%). Ulepszanie klasy, kroku i wzmocnienie mają opłaty i są przetestowane.
- **Naprawiony błąd:** dodatkowe bonusy `HP_REGEN` (Smoczy Jadeit) i `SP_REGEN` (Smoczy Granat) były losowane i pokazywane, ale **nie działały**. To samo dotyczyło 80 przedmiotów z `APPLY_HP_REGEN` i 40 z `APPLY_SP_REGEN` w `item_proto`. Teraz przyspieszają odpowiednio regenerację PŻ i PE o podany procent (polowanie, offline, wyprawa; PE także w walce z bossem), z limitem +400%. Bazowa regeneracja się nie zmieniła (decyzja D1). Funkcja `regenBonusPercent`, testy `src/game/longTermSystems.test.ts`.
- Bez efektu w PvE (nie błąd kodu, tylko PvP): bonusy Smoczego Szafiru `ATT_BONUS_TO_*` i `RESIST_*` (klasy postaci) oraz `SKILL_DEFEND_BONUS` (Diament; potwory nie używają umiejętności). **Smoczy Szafir daje więc tylko DEX** — najsłabszy kamień. Do rozważenia (decyzja L3).
- Moc po 75: komplet kamieni legendarnych daje m.in. +20% i +3 000 PŻ (Jadeit), +300 ataku (Rubin), odporności żywiołów i bonusy krytyka/przebicia — to realne źródło mocy endgame.

## 3. Chowańce

- Skrzynia Zwierzaka (tylko z bonusu wyprawy) daje chowańca w 16% przypadków (Boczuś 10%, Fenek 5%, Mini Azrael 1%), w 84% jest zużywana bez nagrody — UI pokazuje te szanse.
- Chowańce działają 7 dni czasu rzeczywistego, ponowne trafienie przedłuża czas. Różne chowańce i Błogosławieństwo Łowcy sumują się (np. +45% obrażeń przeciw potworom i +2 800 PŻ); limit bonusu obrażeń rasowych to 100%. W Metin2 aktywny jest jeden zwierzak — sumowanie to reguła Idle do potwierdzenia (decyzja L4).
- Błędów nie znaleziono.

## 4. Wyprawy

- EXP i Yang z wypraw są ok. 45× mniejsze niż z polowania (poz. 50: 6 480 EXP/h wobec ok. 290 tys. EXP/h polowania) — wyprawy mają sens tylko dla przedmiotów z bonusu.
- **Szansa na bonus (20%) nie zależy od długości wyprawy.** Wyprawa 30-minutowa daje tyle samo przedmiotów co 4-godzinna, więc opłaca się wyłącznie klikanie najkrótszych wypraw (decyzja L2).
- Wyprawa kończąca się offline jest rozliczana w swojej sekundzie, potem auto walka wraca do celu — zgodnie z online. Błędów nie znaleziono.

## 5. Decyzje dla właściciela

**L1. Źródła przedmiotów Biologa (blokada progresji).** Propozycja: przedmioty zadań wypadają z potworów wskazanych przez polską Wiki (lista w sekcji 1), np. 2% na zabicie dla przedmiotu zadania, tylko gdy postać ma to zadanie (jak w Metin2). Kamienie Duszy 30220–30227 (brak danych w Wiki): 5% z kamieni Metin w przedziale poziomu zadania (±10). Matowy Lód i Czerw. Konar: potwory z tabel dropu + ta sama zasada. Szkatułki 50109–50115: do czasu znalezienia ich zawartości usunąć je z nagród albo zastąpić stałą nagrodą Yang.

**L2. Bonus wyprawy zależny od długości:** np. szansa 20% za każde 30 minut (wyprawa 4 h = 8 losowań).

**L3. Smoczy Szafir w PvE:** zamienić bonusy PvP na ich odpowiedniki PvE (np. `ATT_BONUS_TO_*` → obrażenia przeciw potworom), albo zostawić jako kamień DEX.

**L4. Sumowanie chowańców:** zostawić czy pozwolić na jednego aktywnego chowańca naraz?

**L5. Nagrody Biologa 7 i 8 (PvP):** zamienić na odpowiedniki PvE, np. redukcja obrażeń od potworów i bonus obrażeń przeciw potworom o tej samej wartości.

## 6. Decyzje właściciela z 18.12.2026 — wdrożenie

| Decyzja | Wdrożenie |
|---|---|
| **L1** | Przedmiot aktywnego zadania Biologa wypada z potworów wskazanych przez Wiki: 2% na zabicie, Notatka Przywódcy 20% z bossa (2% wymagałoby ok. 4 000 walk z bossami). **Bez ograniczeń poziomu** — także przy przewadze 20+ poziomów i poniżej wymaganego poziomu zadania. Przedmiot końcowy zadania (Kamień Duszy Jinunggyi … Kamień Liderów) wypada z **każdego** kamienia Metin (5%), gdy zadanie jest aktywne. Czerw. Konar Duchodrzewa: potwory Czerwonego Lasu (2311–2315, reguła Idle — Wiki nie podaje źródła). Panel Biologa pokazuje źródła. |
| **L1 — misje fabularne** | Przedmiot aktywnej misji „zbierz” wypada z celu misji także przy przewadze poziomów (szansa z tabeli dropu). |
| **L1 — Kamienie Duszy +0–+4** | Każdy kamień Metin daje Kamień Duszy do osadzania (17 rodzajów z item_proto, 5%). Metiny poniżej poziomu 45: +0–+2; od poziomu 45 **tylko +3 (75%) i +4 (25%)**. Uwaga: gra nie ma jeszcze systemu osadzania w ekwipunku — kamienie można sprzedać lub ulepszać zwojami. |
| **L2** | Jedno losowanie bonusu (20%) za każde pełne 30 minut wyprawy (4 h = 8 losowań). |
| **L3** | Szafir: bonusy PvP zastąpione PvE — obrażenia przeciw potworom 10%, odporność na potwory 10%, szansa na krytyk 10 pkt, szansa na przeszycie 10 pkt. Stare kamienie są przeliczane przy odczycie (bez duplikatów), zapis się nie zmienia. |
| **L4** | Działa jeden chowaniec: wybrany przez gracza („Ustaw jako aktywnego”), domyślnie najsilniejszy. Pozostałe zachowują swój czas. Nowy chowaniec ze skrzyni nie zastępuje działającego. Błogosławieństwo Łowcy nie jest chowańcem i działa zawsze. |
| **L5** | Biolog 7: odporność na potwory 10% (zamiast odporności na graczy). Biolog 8: obrażenia przeciw potworom 8% (zamiast ataku przeciw graczom). |

Testy: `src/game/longTermDecisions.test.ts`. Nowe pola zapisu (`activeCompanionId`, `permanentBonus.monsterDamageBonusPercent`) są opcjonalne; stare zapisy działają bez migracji.

