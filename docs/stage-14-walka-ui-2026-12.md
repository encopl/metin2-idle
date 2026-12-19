# Stage 14 — UI/UX zakładki Walka (19.12.2026)

Cel: zakładka **Walka → Polowanie** przebudowana według zrzutów M2idle (lista lokacji → szczegóły → wybór potworów /
wyzwań). Bez zmian EXP, dropu, HP, DMG, VNUM-ów ani systemu wyzwań. Jedyna zmiana mechaniki to **walka z grupą 3
przeciwników** — na wyraźne polecenie właściciela (sekcja „Decyzja D-14-1”).

## Co powstało

- `src/game/combatLocations.ts` — czysta logika (testowana): lokacje budowane z `public/data/wiki/maps.json`
  (pola `monsters_raw`, `metins_raw`) dopasowane po nazwie do `proto_mobs.json` i listy bossów (`bosses.json`).
  Imperium z pola Wiki lub z opisu mapy („pierwsza mapa w imperium Chunjo”). Zakres poziomów liczony ze zwykłych
  potworów. Reguła wejścia Przylądka Smoczego Ognia (poz. 90) z istniejącego `huntMaps.ts`. Nic nie jest wpisane na sztywno.
- `src/CombatLocationsPanel.tsx` — zakładki **Obecna / Wioska / Wszystkie**, licznik dostępnych wyzwań, filtry (koło
  zębate), lista z grafiką mapy, przedziałem poziomów, znacznikiem **Misja** (aktywna misja sagi, poboczna, zlecenie),
  wyróżnieniem aktualnej lokacji; szczegóły lokacji (panorama mapy z Wiki, „Jesteś tutaj”, **Podróżuj**, **Potwory**,
  **Wyzwania**); okna **Wybierz potwory** i **Wybierz wyzwanie** (dopasowane do wysokości ekranu, treść przewijana
  w środku, Anuluj / Walcz na żywo zawsze na dole).
- `MapArt` w `GameArt.tsx`, style Stage 14 w `style.css` (ciemne tło, złote ramki, Cinzel/Inter, ≥ 320 px).
- `App.tsx`: ładowanie map Wiki dla widoku Polowanie, lista misji dla lokacji, `startLiveHunt` (= istniejące
  `chooseHuntTarget` + wznowienie auto walki, jak przycisk „Wznów auto walkę”). Blok Przylądka przeniesiony do
  szczegółów lokacji; rekomendowane cele w zwijanej sekcji; karta „Aktualna walka” i dziennik bez zmian.

## Użyte istniejące mechaniki (bez kopii logiki)

| Akcja w UI | Wywołanie |
|---|---|
| Walcz na żywo | `chooseHuntTarget` (te same warunki: tylko MONSTER/STONE, kompletne statystyki) |
| Trop (boss) / Rozbij (Metin) | `beginBossFight` → `canFightBoss` / `startBossFight` (odnowienia, pytanie o próg mikstur) |
| Bonus nagród na karcie potwora | reguła 20 poziomów (`OVERLEVEL_NO_REWARD_GAP`), wyjątek mapy, poziom maksymalny |
| Szacunki EXP/min, Yang/min | `rankHuntTargets` |
| Łup z zaznaczonych | tabela dropu potwora z `drop_tables.json` (podgląd, ikony przedmiotów z nazwą po dotknięciu) |

Wybrana lokacja i filtry zapisują się na urządzeniu (localStorage), jak sortowanie plecaka — nie w zapisie postaci.

## Różnice względem referencji (mechanika nie istnieje — nie dodano jej)

- **Pomijanie dropu:** w grze nie ma systemu wykluczania przedmiotów z dropu. Panel pokazuje podgląd tabeli dropu
  z informacją, że wszystkie wylosowane przedmioty trafiają do plecaka.
- **Czas podróży / Szybka podróż:** brak takiej mechaniki — Podróżuj zmienia aktualną lokację natychmiast; przycisku
  Szybka podróż nie ma.
- **Podobszary mapy** (np. „Ścieżka zwłok”) nie istnieją w danych — Obecna pokazuje całą lokację.
- Mapy z Wiki, których potworów nie ma w mob_proto, są oznaczone „Wkrótce” (domyślnie ukryte filtrem).

## Decyzja D-14-1 (właściciel, 19.12.2026): walka z 3 przeciwnikami naraz

- Wybór 1–3 rodzajów potworów; w walce **zawsze 3 przeciwników**: 1 rodzaj → 3× A, 2 rodzaje → 2× A + 1× B, 3 → A, B, C.
- **Wszyscy trzej atakują postać** (każdy we własnym rytmie, ten sam wzór obrażeń, blok/unik, trucizna, ogłuszenie,
  odbicie co przy jednym przeciwniku).
- Zwykły atak trafia aktywnego przeciwnika; **umiejętności obszarowe** (opis Wiki zawiera „obszar…”, np. Wir Miecza,
  Smoczy Wir, Ogniste Uderzenie, Zasadzka) trafiają całą grupę — ten sam wzór obrażeń dla statystyk każdego celu.
- Każde zabicie rozliczane tą samą funkcją co dotąd (`resolveMobDefeat`): EXP, Yang, drop, zwoje, misje, osiągnięcia.
- **Grupa wraca po pokonaniu wszystkich** — po przerwie `HUNT_GROUP_RESPAWN_SECONDS` = 1 s (decyzja właściciela 19.12.2026).
  Śmierć postaci odnawia całą grupę z pełnymi PŻ.
- Balans bez kalibracji (decyzja: „zostaw jak wyjdzie”). Statystyki potworów i nagrody bez zmian.
- Zapis: nowe opcjonalne pole `huntGroup` w postaci (bez nowej wersji schematu Dexie — indeksy bez zmian). Uszkodzona
  grupa w zapisie jest odrzucana, postać wraca do jednego celu. Stare zapisy działają bez zmian.
- Pojedynczy cel pozostaje dla celów ustawianych poza panelem lokacji (Bestiariusz, misje, „Co dalej?”).
  Wieża Demonów wyłącza grupę na czas swojej walki i przywraca ją po niej.
- Karta „Aktualna walka” pokazuje pasek grupy (3 przeciwników z PŻ, kto jest atakowany, odliczanie powrotu grupy).

### Pomiar wpływu na balans (symulacja silnika, 1 h, Wojownik Body, ekwipunek +5/+7, najlepszy bezpieczny cel z rekomendacji)

| Postać | Cel | 1 przeciwnik: zabicia · mikstury PŻ | Grupa 3: zabicia · mikstury PŻ | Zmiana zabić |
|---|---|---|---|---|
| poz. 20, +5 | Bezduszna Eun-Jung (26) | 1324 · 42 | 1104 · 355 | −17% |
| poz. 35, +7 | Bezduszna Eun-Jung (26) | 1325 · 0 | 1119 · 133 | −16% |
| poz. 50, +7 | Bezduszna Jin-Hee (31) | 1494 · 0 | 1313 · 40 | −12% |
| poz. 65, +7 | Best. Człowiek Skorpion (60) | 624 · 42 | 604 · 64 | −3% |
| poz. 80, +7 | Pustynny Zawadiaka (68) | 359 · 0 | 394 · 0 | +10% |
| poz. 95, +7 | Podziemny Lod. Człowiek (83) | 268 · 10 | 315 · 29 | +18% |

Wnioski (pomiar przy przerwie 2 s, przed zmianą na 1 s — przy 1 s spadek na wczesnych poziomach będzie mniejszy): przy szybkich zabiciach (wczesne poziomy) przerwa grupy obniżała tempo o 12–17%, a zużycie
mikstur PŻ rośnie (3 atakujących). Od ok. poz. 75, gdy zabicie trwa dłużej, umiejętności obszarowe dają +10–18% zabić.
Wynik zależy od klasy: specjalizacje bez umiejętności obszarowych tylko tracą tempo i zdrowie.

## Testy (rzeczywiste wyniki)

- `npm run build` (testy node + `tsc -b` + Vitest + Vite): OK. Vitest: 66 plików, 961 testów (nowe: 14 w
  `combatLocations.test.ts`, 13 w `engine/huntGroup.test.ts`, 1 w `save.test.ts`).
- Chrome headless (build produkcyjny, emulacja telefonu 390×844, dotyk): 56/56 sprawdzeń — zakładki Obecna/Wioska/
  Wszystkie, filtry, podróż, wybór 1, 2 i 3 rodzajów (limit 3, skład grupy), grupa zapisana i pasek grupy na karcie walki, podgląd łupu z nazwą po dotknięciu,
  Anuluj, Walcz na żywo (cel i grupa zapisane w IndexedDB, auto walka wznowiona), Wyzwania (Trop/Rozbij, walka z Metinem
  rozpoczęta; przy 0 PŻ postać wypiła miksturę do 100% przed walką), brak poziomego przewijania i modal w wysokości ekranu przy 320, 390 i 1280 px,
  zapamiętanie lokacji po przeładowaniu, brak błędów JS.
- **Nie testowano na fizycznym iPhonie ani w trybie PWA na iOS.**

## Decyzja D-14-2 (właściciel, 19.12.2026): 0 PŻ przy rozpoczęciu walki

- Gdy postać ma 0 PŻ (np. odradza się) i rozpoczyna walkę — „Walcz na żywo”, boss/Metin (Wyzwania i sekcja Bossowie),
  walka w Wieży Demonów — wypija Czerwone Mikstury z ekwipunku do 100% maks. PŻ (najmniejsza wystarczająca, w razie
  potrzeby kolejne) i kończy odradzanie. Niezależnie od progu auto-mikstur. Zużycie trafia do bilansu sesji i dziennika.
- Bez mikstur — jak dotąd (odradzanie; walka z bossem rozpoczęta przy 0 PŻ kończy się porażką).
- `refillHpFromZero` (`potions.ts`), `prepareHpForFight` (`engine/idle.ts`), 5 testów.
