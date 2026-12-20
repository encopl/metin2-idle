# Stage 18 — World Progression, Exploration & Content Expansion (20.12.2026)

Gałąź: `claude/stage-18-world-progression`. Zakres: Kolekcja Odkrywcy (18A), cele odkrywcy (18B), tytuły kosmetyczne (18C),
Bestiariusz 2.0 (18D). **Bez zmian balansu, ekonomii, walki, dropu, EXP, Yang, VNUM-ów i schematu Dexie.**

## 1. Audyt istniejących systemów (przed implementacją)

| System | Gdzie | Wniosek dla Stage 18 |
| --- | --- | --- |
| Bestiariusz | `App.tsx` (`view==='bestiariusz'`), mob_proto + drop_tables | Lista 1334 rekordów bez filtrów i bez statusu odkrycia. Brak licznika pokonań per potwór. Rozbudowany w miejscu (18D). |
| Lokacje świata | `game/combatLocations.ts` (`buildCombatLocations`) | Jedno źródło map → potwory / bossowie / Metiny (Wiki + mob_proto). Użyte przez kolekcję i filtr mapy — bez drugiego systemu danych. |
| Bossowie / Metiny | `bosses.json`, `bossVictories` | Liczniki zwycięstw już istnieją — użyte bez zmian. |
| NPC | `data/wiki/npcs.json`, pole `npcs_raw` map | Brak zapisu rozmów. Dodano zapis odwiedzonych NPC (18A). |
| Questy (saga, poboczne, zlecenia, kampania, archiwum) | `storyQuests.ts`, `sideQuests.ts`, `huntQuests.ts`, `campaign.ts` | Nie zmieniane. Ich stan zasila kategorię „Systemy” i tytuły „Mistrz questów”. |
| Osiągnięcia | `game/achievements.ts` | Nie zmieniane. Tytuły czytają `syncedAchievementSave(...).unlockedIds` — bez dublowania warunków. |
| Zapis | `database/db.ts`, `database/save.ts` | Postać to jeden dokument Dexie, indeksy `id, name, updatedAt`. Nowe opcjonalne pola nie wymagają nowej wersji schematu. |

## 2. Nowe systemy

### 18A — Kolekcja Odkrywcy (`src/game/discovery.ts`, widok Więcej → Kolekcja Odkrywcy)
- Kategorie: Mapy, Potwory, Bossowie, Metiny, NPC, Systemy gry. Postęp i pasek dla każdej kategorii oraz łącznie.
- Dane: mapy i potwory z `buildCombatLocations` (ta sama lista co zakładka Walka), bossowie i Metiny z listy bossów gry
  (typ z mob_proto: `MONSTER` / `STONE`), NPC z katalogu Wiki (deduplikacja po nazwie). Żadna lista nie jest wpisana na sztywno.
  Wyjątek: lista 14 **istniejących** systemów gry (`GAME_SYSTEMS`) — w danych nie ma katalogu systemów, więc każdy wpis
  opisuje istniejący widok i odczytuje jego stan z zapisu.
- Odkrycie: potwór — pierwsze pokonanie lub bieżący cel polowania; boss / Metin — zwycięstwo (`bossVictories`) lub pokonanie
  jako cel polowania; mapa — odkryty dowolny przeciwnik mapy; NPC — rozmowa lub NPC z odkrytej mapy; system — użycie
  (np. ulepszony przedmiot, osadzony kamień, założony Kamień Smoczej Duszy).
- Grafika: oryginalne portrety z `public/art` (`ArtPic`), dla systemów oryginalne ikony przedmiotów (`ItemPic`). Brak
  grafiki → istniejący fallback (pusta ramka), bez generowanych zastępników.
- Każdy wpis ma przycisk prowadzący do istniejącego systemu (lokacje walki, Bossowie, Bestiariusz, rozmowa z NPC, widok systemu).
- Brak bonusów bojowych; nagrody materiałowe przez cele 18B.

### 18B — Cele odkrywcy (`src/game/explorerGoals.ts`)
- Progi 10 / 25 / 50 / 75 / 100% każdej kategorii i całej kolekcji; liczby celów wynikają z rozmiaru danych.
- Na górze kolekcji 4 najbliższe cele z paskiem, pod spodem lista wszystkich celów.
- **Nagrody (decyzja właściciela 20.12.2026: „Mają być nagrody”)**: progi 25 / 50 / 100% każdej kategorii i całej kolekcji
  dają jednorazowe nagrody materiałowe, odbierane w Kolekcji Odkrywcy (pojedynczo lub „Odbierz nagrody celów”):
  - 25%: Zwój Błogosławieństwa ×1, Szkatułka ×1
  - 50%: Zwój Błogosławieństwa ×2, Szkatułka ×2, Marmur Błogosławieństwa ×1
  - 100%: Zwój Błogosławieństwa ×3, Szkatułka ×3, Magiczny Kamień ×1, Kamień Kowala ×1
  Bez EXP, Yang i bonusów bojowych. 7 pul (6 kategorii + cała kolekcja) × 3 progi = maks. 21 odbiorów na postać.
  Odebrane cele: `discovery.claimedGoalIds` (opcjonalne pole, walidowane przy imporcie).

### 18C — Tytuły kosmetyczne (`src/game/titles.ts`, Postać → Osiągnięcia → „Tytuły kosmetyczne”)
- 23 tytuły w 6 kategoriach: Odkrywca, Łowca, Pogromca bossów, Kolekcjoner, Mistrz questów, Specjalista systemów.
- Warunki: istniejące osiągnięcie (11 tytułów) albo próg Kolekcji Odkrywcy (12 tytułów).
- Wybór / zmiana / zdjęcie jednym przyciskiem; wybrany tytuł widać nad imieniem na pasku statusu.
- Wyłącznie kosmetyczne: test potwierdza, że silnik (`engine/idle.ts`, `engine/bosses.ts`, `game/demonTower.ts`) nie czyta `titleId`.

### 18D — Bestiariusz 2.0 (rozbudowa istniejącego widoku, `src/game/bestiary.ts`)
- Filtry: rodzaj (Wszystkie / Potwory / Bossowie / Metiny), mapa (lokacje Walki), poziom (pasma + „mój poziom”), status (odkryte / nieodkryte), wyszukiwarka.
- Postęp kolekcji Bestiariusza, portret z oryginalnej grafiki (wyszarzony, gdy nieodkryty), status, liczba pokonań, miejsca występowania.
- Zachowane: statystyki, odporności, enchanty, istniejący podgląd dropu, przycisk „Poluj”, archiwum Wiki. Lista jest stronicowana
  („Pokaż kolejne”) zamiast twardego limitu 100 wyników. Dla bossów dodano skrót do zakładki Bossowie.

## 3. Zmiany w istniejących systemach
- `engine/idle.ts` — w `resolveMobDefeat` jedna linia: `discovery = recordMobKill(...)` dla bieżącego celu. Nie zmienia EXP, Yang, dropu, zabić ani kolejności obliczeń (test).
- `database/db.ts` — opcjonalne pola `discovery?` i `titleId?` w `CharacterSave`.
- `database/save.ts` — walidacja nowych pól przy imporcie (`readDiscoverySave`, `readTitleId`).
- `App.tsx` — widok `kolekcja`, Bestiariusz 2.0, panel tytułów, zapis rozmów z NPC (`talkToNpc`), tytuł w pasku statusu; dociąganie map/NPC dla nowych widoków.
- `AppNavigation.tsx` — opcjonalny `title` w `StatusBar`. `uiNavigation.ts` — podwidok „Kolekcja Odkrywcy” w zakładce Więcej.
- `style.css` — style w konwencji Stage 15 (ciemne tło, złote ramki, Cinzel/Inter), siatki `auto-fit` bez poziomego scrolla.

## 4. Pliki
Nowe: `src/game/discovery.ts`, `src/game/explorerGoals.ts`, `src/game/titles.ts`, `src/game/bestiary.ts`, `src/game/stage18.test.ts`, ten raport.
Zmienione: `src/engine/idle.ts`, `src/database/db.ts`, `src/database/save.ts`, `src/App.tsx`, `src/AppNavigation.tsx`, `src/game/uiNavigation.ts`, `src/style.css`.

## 5. Zapis, eksport/import, 4 postacie
- Schemat Dexie **bez zmian** (brak nowej wersji, te same indeksy). Nowe pola są opcjonalne i nieindeksowane.
- Stare zapisy: brak `discovery` i `titleId` → kolekcja liczy odkrycia z istniejących danych (zabicia, `bossVictories`, questy, ekwipunek); liczniki pokonań zwykłych potworów rosną od Stage 18.
- Eksport: bez zmian (eksportuje całe dokumenty wszystkich postaci). Import: nowe pola są walidowane; nieznany tytuł → brak tytułu. Test z 4 postaciami.
- Każda postać ma własną kolekcję i tytuł; równoległy postęp i limit offline 8 h bez zmian (odkrycia zapisują się także w symulacji offline, bo to ta sama funkcja silnika).

## 6. Testy
- `npm run build` (testy node, `tsc -b`, Vitest, `vite build`): **67 plików, 993 testy zielone** (974 → 993, +19 w `stage18.test.ts`).
- Chrome headless (vite preview): nowa postać → Kolekcja Odkrywcy (kategorie, NPC), Bestiariusz (filtr mapy), Osiągnięcia → Tytuły.
  Szerokości 320 / 390 / 1280 px: poziomy scroll = 0 px na wszystkich widokach. Błędy JS: brak (jedyny 404 to nieistniejący `favicon.ico`, stan sprzed Stage 18).
- **Nie testowano na fizycznym iPhonie ani w iOS PWA.**

## 7. Do decyzji właściciela (nic z tego nie zostało wdrożone)
1. ~~Nagrody za cele odkrywcy~~ — **zatwierdzone i wdrożone** (20.12.2026), patrz 18B. Do ewentualnej korekty: ilości materiałów.
2. **Osiągnięcia kategorii „Odkrywanie” za kolekcję** — propozycja: 3 osiągnięcia (25/50/100% kolekcji) w istniejącym systemie osiągnięć; wymaga ustalenia nagród.
3. **Retroaktywne liczniki pokonań** — stare postacie nie mają licznika per potwór sprzed Stage 18. Można jednorazowo oznaczyć
   jako odkryte potwory z ukończonych zleceń łowieckich (kontrakt zawiera VNUM) — to tylko odkrycie, bez nagród. Do akceptacji.

## 8. Znane ograniczenia
- Mapy bez potworów w Wiki (areny, wydarzenia) nie są liczone — tak samo jak w zakładce Walka.
- Kilka NPC z Wiki nie ma portretu w `public/art/npcs` — pokazywana jest pusta ramka (istniejący fallback).
- Kategoria „Potwory” obejmuje potwory przypisane do map świata; pozostałe wpisy mob_proto są w Bestiariuszu (filtr „Wszystkie”).

## 9. Stage 18 — uzupełnienie (decyzje właściciela 20.12.2026, PR po #65)
- **Ilości nagród celów odkrywcy:** bez zmian (zatwierdzone).
- **Osiągnięcia kolekcji** (kategoria „Odkrywanie”): „Ciekawy świata” (25%), „Wytrawny odkrywca” (50%), „Kronikarz Świata” (100% całej kolekcji).
  Nagrody na poziomie innych osiągnięć „Odkrywanie”: 3000 EXP / 2500 Yang + Magiczny Kamień ×1, Szkatułka ×2; 8000 EXP / 6000 Yang + Kamień Kowala ×1,
  Magiczny Kamień ×1, Szkatułka ×3; 15 000 EXP / 12 000 Yang + Kamień Kowala ×2, Magiczny Kamień ×2, Szkatułka ×5.
  Silnik nie ma katalogów map/NPC, więc gra zapamiętuje % kolekcji w `discovery.collectionPercent` (rośnie, nie maleje).
- **Odkrycia ze starych zleceń:** potwory z ukończonych zleceń łowieckich (`hunt-<VNUM>-tier-<n>`) są odkryte bez nowego zapisu; licznik pokonań się nie zmienia.
- **Pulpit:** powiadomienie „Nagrody celów odkrywcy do odebrania” → Kolekcja Odkrywcy. Mapy i NPC (≈430 KB, cache PWA) wczytywane także na Pulpicie.
- **Jedna aktywność walki naraz** (`src/game/activity.ts`): boss, Kamień Metin, wyprawa albo polowanie na potworach.
  Audyt: silnik już wstrzymywał polowanie podczas bossa i wyprawy, a start bossa/wyprawy był blokowany wzajemnie; jednak polowanie
  dało się rozpocząć, zmienić lub włączyć w trakcie walki z bossem/Metinem albo wyprawy (z Walki, z Bestiariusza i przyciskiem auto walki),
  przez co wyglądało to na dwie walki w różnych miejscach. Teraz te akcje są zablokowane z komunikatem, a w Polowaniu widać
  „Polowanie wstrzymane”. Pasek statusu rozróżnia „Boss” i „Metin”. Po zakończeniu bossa/wyprawy wybrana grupa wraca do walki
  (zatwierdzone wcześniej zachowanie offline — test „pozostały czas wraca do zwykłego polowania”). Wieża Demonów: bez zmian (walki
  piętra są natychmiastowe i już blokowane podczas bossa i wyprawy).
- Testy: 998 zielonych.

## 10. Wieża Demonów jako osobna aktywność (decyzja właściciela 20.12.2026)
- Aktywności wykluczają się: boss, Kamień Metin, wyprawa, **Wieża Demonów**, polowanie na potworach.
- Trwający run Wieży (`demonTower.status === 'active'`): silnik wstrzymuje zwykłe polowanie (także offline), nie da się rozpocząć
  bossa / Metina (`canFightBoss`), wyprawy (`startExpedition`) ani włączyć / zmienić polowania. Walki pięter działają normalnie
  (symulacja Wieży przekazuje `towerFight: true`).
- Wieży nie da się rozpocząć w trakcie bossa, Metina ani wyprawy (wcześniej blokowane były tylko walki pięter).
- Nowy przycisk **„Opuść Wieżę”** (z potwierdzeniem): run przepada bez nagrody i bez 30-minutowej przerwy; łupy, zwycięstwa i licznik
  ukończonych runów zostają. Bez tego niedokończony run blokowałby postać na stałe.
- Po ukończeniu lub opuszczeniu Wieży wybrana grupa polowania wraca do walki.
- Test „regeneracja mobów poza Wieżą” dostał bezczynny stan Wieży (dotąd polowanie trwało równolegle z runem).
- Testy: 1001 zielonych.
