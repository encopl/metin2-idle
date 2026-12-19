# Stage 14 — UI/UX zakładki Walka (19.12.2026)

Cel: zakładka **Walka → Polowanie** przebudowana według zrzutów M2idle (lista lokacji → szczegóły → wybór potworów /
wyzwań). Zmiana wyłącznie UI/UX: bez zmian EXP, dropu, HP, DMG, VNUM-ów, zasad wyboru przeciwnika, systemu wyzwań
ani zapisu Dexie.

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

- **Wybór wielu przeciwników:** silnik ma jeden cel (`targetMob`), więc licznik to „Wybrano 1 / 1”.
- **Pomijanie dropu:** w grze nie ma systemu wykluczania przedmiotów z dropu. Panel pokazuje podgląd tabeli dropu
  z informacją, że wszystkie wylosowane przedmioty trafiają do plecaka.
- **Czas podróży / Szybka podróż:** brak takiej mechaniki — Podróżuj zmienia aktualną lokację natychmiast; przycisku
  Szybka podróż nie ma.
- **Podobszary mapy** (np. „Ścieżka zwłok”) nie istnieją w danych — Obecna pokazuje całą lokację.
- Mapy z Wiki, których potworów nie ma w mob_proto, są oznaczone „Wkrótce” (domyślnie ukryte filtrem).

## Testy (rzeczywiste wyniki)

- `npm run build` (testy node + `tsc -b` + Vitest + Vite): OK. Vitest: 65 plików, 947 testów (nowe: 14 w
  `combatLocations.test.ts`).
- Chrome headless (build produkcyjny, emulacja telefonu 390×844, dotyk): 50/50 sprawdzeń — zakładki Obecna/Wioska/
  Wszystkie, filtry, podróż, wybór jednego przeciwnika i zastąpienie wyboru, podgląd łupu z nazwą po dotknięciu,
  Anuluj, Walcz na żywo (cel zapisany w IndexedDB, auto walka wznowiona), Wyzwania (Trop/Rozbij, walka z Metinem
  rozpoczęta, blokada w trakcie walki), brak poziomego przewijania i modal w wysokości ekranu przy 320, 390 i 1280 px,
  zapamiętanie lokacji po przeładowaniu, brak błędów JS.
- **Nie testowano na fizycznym iPhonie ani w trybie PWA na iOS.**
