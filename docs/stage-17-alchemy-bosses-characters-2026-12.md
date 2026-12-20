# Stage 17 — decyzje R1/R3 i do 4 postaci (20.12.2026)

Decyzje właściciela po audycie Stage 16: **R1 — tak**, **R2 — bez zmian**, **R3 — tak**, **R4 — pomijamy**; nowa funkcja:
do 4 postaci z przełączaniem. Wcześniej scalono PR #61 (naprawa Smoczej Alchemii) i PR #62 (Stage 16).

## R1 — szlif i „+” zwiększają bonus kamienia
- Bonus główny kamienia (SIŁ / INT / ZRC / WIT / maks. PŻ / maks. PE) = wartość z klasy × (1 + 5% × szlif + 4% × „+”).
  Szlif 0–4 (do +20%), „+” 0–6 (do +24%); maksymalnie ×1,44 wartości z klasy. Opór żywiołu i bonusy dodatkowe — jak dotąd tylko z klasy.
- `dragonSoulBonusValue(base, grade, step, strength)` w `src/game/alchemy.ts`; okno alchemii pokazuje nową wartość.
- Przykład: Legendarny Rubin bez szlifu 18 SIŁ → szlif 4 i „+6”: 26 SIŁ.

## R2 — bez zmian
Cor bossa (100%) i mnożnik Yang ×20 dla bossów 103–110 zostają.

## R3 — bossowie 103–110 skalibrowani na +7 i alchemię Rzadką
- `scripts/boss-gear-audit.ts --calibrate --write --levels 103-110 --alchemy-grade 2`: to samo kryterium „na styk” co wcześniej
  (najsłabsza z 8 specjalizacji wygrywa ≥ 2 z 3 walk, Czerwone Mikstury z progiem 90%), ale postać ma komplet 6 kamieni Rzadkich.
- Mnożniki mocy ataku 32 bossów 103–110 wzrosły o ok. 20–25% (np. Gnoll Lord ×8,15 → ×9,98; Czerwony Wódz ×8,03 → ×10,12).
  Razador (kalibrowany na +9, D-B1) ×5,79 → ×7,49. Bossowie spoza 103–110 i Beran-Setaou bez zmian.
- Kontrola (SYMULACJA, poz. 105, 32 bossów, `scripts/stage16-audit.ts bosses`):

| Profil | Bez alchemii | Rzadka | Antyczna | Legendarna |
|---|---|---|---|---|
| tylko +7 i mikstury PŻ | 0–2 / 32 | **20–31 / 32** (63–97%) | 32 / 32 | 32 / 32 |
| profil C (+7, Kamienie Duszy +3, Biolog, kompan) | 27–31 / 32 | 32 / 32 | 32 / 32 | 32 / 32 |

  Pełne tabele: `docs/stage17/bosses-lean.md`, `docs/stage17/bosses-profile-c.md`.
- Skutek: przy samym +7 bossowie 103–110 wymagają teraz alchemii Rzadkiej (lub Kamieni Duszy / Biologa / kompana).

## Do 4 postaci
- Wszystkie postacie są w tej samej tabeli Dexie `characters` (bez nowej wersji schematu); eksport/import obejmuje wszystkie.
- Aktywna postać jest zapamiętana na urządzeniu (localStorage `stones-chronicles:active-character`); stare zapisy z jedną
  postacią działają bez zmian. Bez zapamiętanej — gra wybiera ostatnio zapisaną.
- **Ustawienia i zapis → „Twoje postacie”** (także zębatka w pasku postaci): lista z grafiką klasy, klasą, specjalizacją
  i poziomem; „Graj” przełącza, „Nowa postać” otwiera ekran tworzenia (z „Wróć do postaci …”), limit 4.
- **Postęp równoległy (decyzja właściciela 20.12.2026, zastępuje pierwotne „tylko aktywna”):** wszystkie postacie robią
  postęp w tym samym czasie. Po przełączeniu postać rozlicza czas nieobecności dokładnie jak po zamknięciu gry (walka,
  walka z bossem, wyprawy; ten sam limit offline 8 h) i pokazuje podsumowanie łupów.
- **Usuwanie postaci:** przycisk „Usuń” przy każdej postaci, z potwierdzeniem (operacja nieodwracalna). Po usunięciu aktywnej
  gra przechodzi na ostatnio zapisaną z pozostałych (z rozliczeniem jej nieobecności); po usunięciu ostatniej — ekran tworzenia.

## Testy
- `npm run build` (testy node + `tsc -b` + Vitest + Vite): OK — 66 plików, 974 testy (nowe: R1 ×2, wiele postaci ×5;
  zaktualizowane oczekiwania R1/R3: bonus PŻ Granatu „+5”, mnożniki bossów 103–110 i Razadora).
- Chrome headless: postacie 32/32 (także postęp równoległy: 1 h nieobecności → ok. 800 zabić po przełączeniu; usuwanie nieaktywnej, aktywnej i wszystkich) (320 i 390 px: tworzenie 4 postaci różnych klas, limit, przełączanie, brak nagrody
  offline po przełączeniu, zapamiętanie po przeładowaniu, brak poziomego scrolla), regresja Stage 14 56/56, Stage 15 45/45,
  alchemia 6/6; brak błędów JS.
- **Nie testowano na fizycznym iPhonie ani w trybie PWA na iOS.**
