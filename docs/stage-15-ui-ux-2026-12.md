# Stage 15 — UI/UX Overhaul (19.12.2026)

Cel: spójny, czytelny interfejs mobilnej gry MMORPG w stylu Metin2 / M2idle. Bez zmian mechaniki, balansu, walki, EXP,
dropu, VNUM-ów, formatu zapisu Dexie ani danych postaci. Żaden system nie został usunięty ani ukryty. Item Shop nie istnieje.

## 1. Audyt (stan po Stage 14, telefon 390 px, postać poz. 50)

| Widok | Wysokość strony | Przyciski | Problem |
|---|---|---|---|
| Walka → Bossowie | 80 648 px | 950 | wszystkie ~150 bossów jeden pod drugim, każdy z pełnym opisem i łupem |
| Więcej → Bestiariusz | 37 548 px | 424 | 100 potworów z pełnymi statystykami i dropem |
| Więcej → Mapa i świat | 35 443 px | 12 | 60 map z surowym tekstem Wiki |
| NPC → Mieszkańcy świata | 15 071 px | 53 | 60 NPC z surowym tekstem Wiki |
| Postać → Osiągnięcia | 11 828 px | 83 | 4 kategorie naraz |
| Więcej → Przedmioty | 9 917 px | 12 | trzy długie katalogi |
| Więcej → Questy | 9 165 px | 62 | 5 dużych paneli (saga, poboczne, zlecenia, kampania, archiwum) jeden pod drugim |
| Pulpit | 3 197 px | 30 | najpierw dane powtórzone z paska postaci, „Wymaga uwagi” dopiero trzecie |

Inne: duży nagłówek z logo („STONES CHRONICLES · ONLINE”) na każdym ekranie; trzy różne style zakładek (pigułki, zakładki
Walki, brak w panelach); zaokrąglone panele z gradientem obok złotych ramek z Walki; przyciski w trzech stylach; okno
podsumowania łupów bez stałej stopki (przyciski mogły uciekać poza ekran); w Handlarzu pionowe kolumny przycisków ×1/×10/×100;
emoji kłódki w plecaku. Poziomego przewijania nie było.

## 2. Koncepcja

- **Nawigacja główna bez zmian**: Pulpit · Postać · Ekwipunek · Walka · NPC · Więcej — to dokładnie układ referencji M2idle
  (bez Item Shopu) i zgodny z decyzjami U-12-1…3 (osiągnięcia w Postaci, warsztaty w NPC, katalog w Więcej → Przedmioty).
  Dodatkowe kategorie nie były potrzebne. Ustawienia i zapis: dodatkowo zębatka w pasku postaci.
- **Porządek wewnątrz zakładek**: zakładki wewnętrzne zamiast paneli jeden pod drugim, szczegóły zwinięte w wierszach,
  długie listy dociągane po 20 pozycji.
- **Jeden wygląd**: ciemne karty w złotej ramce, podkreślone zakładki, złote przyciski, jedno okno modalne dla całej gry.

## 3. Co zmieniono

- **Nagłówek**: logo tylko na ekranie tworzenia postaci; w grze od razu kompaktowy pasek postaci.
- **Pasek postaci** (`StatusBar`): większy awatar, poziom w Cinzel, paski PŻ/PE/EXP, Yang, aktywność; **zębatka →
  Ustawienia i zapis**.
- **Zakładki**: sekcje zakładek (`SubTabs`) i nowe zakładki wewnętrzne (`InnerTabs`) w stylu zakładki Walka — podkreślona
  aktywna, przewijane poziomo na wąskich ekranach, licznik powiadomień.
- **Questy**: zakładki Saga · Poboczne · Zlecenia · Kampania · Archiwum (z licznikami nowej misji / decyzji). Treść
  i przyciski bez zmian.
- **Osiągnięcia**: kategorie Walka · Postęp · Odkrywanie · Łowca jako zakładki (licznik nagród do odebrania);
  „Odbierz wszystkie” bez zmian.
- **Bossowie**: przełącznik „Dla mojego poziomu” (poz. −20…+10, trwająca walka zawsze widoczna) / „Wszyscy”, sortowanie po
  poziomie, dociąganie po 20, szczegóły bossa (żywioł, Twój ekwipunek, regeneracja, odporności, enchanty, łup, zwycięstwa)
  zwinięte pod „Szczegóły i łup”; opis zasad w zwijanej sekcji. Suwak mikstur i ostrzeżenie kalibracji zostały na wierzchu.
- **Katalogi** (Bestiariusz, potwory/questy/mapy/NPC z Wiki, Przedmioty): dociąganie po 20 („Pokaż kolejne · X z Y”),
  szczegóły wierszy zwinięte (wyszukiwarki i wszystkie dane bez zmian).
- **Okna**: wspólny komponent `Sheet` (nagłówek z tytułem i przyciskiem zamknięcia, treść przewijana w środku, stała
  stopka z akcjami, Escape zamyka) — używa go Walka (potwory, wyzwania) i teraz **podsumowanie łupów**.
- **Pulpit**: „Wymaga uwagi” i „Aktualna aktywność” na górze (na telefonie).
- **Styl**: panele, przyciski (≥ 44/48 px), kafelki list, Handlarz (×1/×10/×100 w jednym rzędzie), kłódka w plecaku jako
  rysunek SVG zamiast emoji.

## 4. Pliki

- Nowe komponenty w `src/AppNavigation.tsx`: `Sheet` (przeniesiony z `CombatLocationsPanel.tsx`), `InnerTabs`, `MoreButton`;
  zębatka w `StatusBar`.
- `src/game/uiNavigation.ts`: `QUEST_TABS`, `questTabBadges`, `bossFitsLevel`, `LIST_STEP` (+ testy).
- `src/App.tsx`: stan widoku (zakładki Questów/Osiągnięć, zakres bossów, limity list), rozmieszczenie — logika gry bez zmian.
- `src/LootSummaryPanel.tsx` (okno `Sheet`), `src/CombatLocationsPanel.tsx` (import `Sheet`), `src/ItemIcon.tsx` (kłódka SVG).
- `src/style.css`: blok „Stage 15” na końcu (reguły audytu iOS zachowane), `.row-more`.
- Testy: `uiNavigation.test.ts` (+5), `uxCss.test.ts` (+2).

## 5. Wyniki (te same pomiary co w audycie)

| Widok | Przed | Po |
|---|---|---|
| Bossowie | 80 648 px · 950 przycisków | ≈ 5 800 px (20 bossów dla poziomu, szczegóły zwinięte) |
| Bestiariusz | 37 548 px | ≈ 4–7 tys. px (20 + 20 pozycji) |
| Mapa i świat | 35 443 px | ≈ 4 000 px |
| Mieszkańcy świata | 15 071 px | ≈ 5 300 px |
| Osiągnięcia | 11 828 px · 83 przyciski | ≈ 4 800 px · 27 |
| Questy | 9 165 px · 62 przyciski | ≈ 4 800 px (Saga) · 19 |
| Przedmioty | 9 917 px | ≈ 3 800 px |

## 6. Testy (rzeczywiste)

- `npm run build` (testy node + `tsc -b` + Vitest + Vite): OK — 66 plików, 968 testów (było 961).
- Chrome headless, build produkcyjny: test regresji Stage 14 (Walka, grupa, wyzwania, 0 PŻ) **56/56**; nowe sprawdzenia
  Stage 15 przy 320 × 568, 390 × 844 i 1280 × 900 **45/45**: wszystkie 24 widoki otwierają się bez poziomego scrolla,
  logo tylko przy tworzeniu postaci, brak Item Shopu, zębatka → Ustawienia, 5 zakładek Questów z różną treścią,
  kategorie Osiągnięć, Bossowie (zakres, „Wszyscy”, „Pokaż kolejne”, rozwijane szczegóły), okno łupów mieści się
  w ekranie ze stałą stopką i zamyka się, zapis postaci nienaruszony; brak błędów JS.
- Mechanika i symulacje: silnik, dane i zapis nie były zmieniane; pełny zestaw testów silnika i symulacji przechodzi bez zmian.
- **Nie testowano na fizycznym iPhonie ani w trybie PWA na iOS.**

## 7. Znane problemy / dalsze kroki

- Pulpit nadal ma 8 kart (≈ 3 000 px); karta „Status postaci” częściowo powtarza pasek postaci — do decyzji, czy ją zwinąć.
- Karta postaci i Umiejętności są długie (≈ 2,6–3,7 tys. px), ale uporządkowane; nie zmieniane w tym etapie.
- Ikony z m2icondb.com nie ładują się w środowisku testowym (blokada sieci sandboxa), nie w grze.
