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
- Brak nagród i bonusów.

### 18B — Cele odkrywcy (`src/game/explorerGoals.ts`)
- Progi 10 / 25 / 50 / 75 / 100% każdej kategorii i całej kolekcji; liczby celów wynikają z rozmiaru danych.
- Na górze kolekcji 4 najbliższe cele z paskiem, pod spodem lista wszystkich celów.
- **Bez nagród EXP / Yang / przedmiotów** — propozycje w sekcji 7 czekają na decyzję właściciela.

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
- `npm run build` (testy node, `tsc -b`, Vitest, `vite build`): **67 plików, 991 testów zielonych** (974 → 991, +17 w `stage18.test.ts`).
- Chrome headless (vite preview): nowa postać → Kolekcja Odkrywcy (kategorie, NPC), Bestiariusz (filtr mapy), Osiągnięcia → Tytuły.
  Szerokości 320 / 390 / 1280 px: poziomy scroll = 0 px na wszystkich widokach. Błędy JS: brak (jedyny 404 to nieistniejący `favicon.ico`, stan sprzed Stage 18).
- **Nie testowano na fizycznym iPhonie ani w iOS PWA.**

## 7. Do decyzji właściciela (nic z tego nie zostało wdrożone)
1. **Nagrody za cele odkrywcy** — propozycja: materiały bez wpływu na balans walki (np. Zwój Błogosławieństwa / Szkatułka)
   za progi 25/50/100% kategorii. Obecnie cele dają tylko tytuły.
2. **Osiągnięcia kategorii „Odkrywanie” za kolekcję** — propozycja: 3 osiągnięcia (25/50/100% kolekcji) w istniejącym systemie osiągnięć; wymaga ustalenia nagród.
3. **Retroaktywne liczniki pokonań** — stare postacie nie mają licznika per potwór sprzed Stage 18. Można jednorazowo oznaczyć
   jako odkryte potwory z ukończonych zleceń łowieckich (kontrakt zawiera VNUM) — to tylko odkrycie, bez nagród. Do akceptacji.

## 8. Znane ograniczenia
- Mapy bez potworów w Wiki (areny, wydarzenia) nie są liczone — tak samo jak w zakładce Walka.
- Kilka NPC z Wiki nie ma portretu w `public/art/npcs` — pokazywana jest pusta ramka (istniejący fallback).
- Kategoria „Potwory” obejmuje potwory przypisane do map świata; pozostałe wpisy mob_proto są w Bestiariuszu (filtr „Wszystkie”).
