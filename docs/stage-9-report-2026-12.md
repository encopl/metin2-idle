# Stage 9 — Content Expansion & Class Balance Audit (19.12.2026)

> Wszystkie liczby w tym raporcie to **SYMULACJA** (prawdziwy silnik gry, deterministyczny RNG), a nie pomiar z rozgrywki.
> Surowe tabele: `docs/sim/stage9-*.md`. Narzędzia: `scripts/stage9-audit.ts` (nowe), `scripts/boss-gear-audit.ts`,
> `scripts/progression-sim.ts`, `scripts/endgame-audit.ts`.

## Dokumenty etapu

| Dokument | Zawartość |
|---|---|
| `docs/class-audit-2026-12.md` | audyt 8 specjalizacji (DPS, przeżywalność, bossowie, mikstury PŻ, zależność od sprzętu, dead endy) |
| `docs/gear-audit-90-105-2026-12.md` | źródła broni, zbroi i biżuterii 90–105, luki, propozycja G2 (Admirał Angmur, Wiki) |
| `docs/endgame-116-120-2026-12.md` | Saga III, ścieżka 116–120, cele długoterminowe, poziomy powyżej 120 |
| `docs/boss-audit-2026-12.md` | progresja trudności bossów, banalni/niemożliwi bossowie, RNG, Beran-Setaou |
| `docs/progression-1-120-regression-2026-12.md` | regresja całej progresji 1–120 w 7 przedziałach |
| `docs/open-balance-decisions.md` | lista nierozstrzygniętych decyzji właściciela z rekomendacjami |

## Wdrożone (bez zmiany balansu)

1. **Saga III „Smocze Przebudzenie”** — 8 misji, rozdziały 12–14: Góry Grzmotu → Zbocze Gautama i Nefrytowa Zatoka →
   Strażnica Nemere i Twierdza Czerwonego Smoka. Cele z `mob_proto`, spawny potwierdzone na polskiej Wiki, bossowie z listy
   bossów gry. Wszystkie misje wymagają poz. 120, więc **czas dojścia do 120 jest bez zmian** (symulacja R przed i po:
   identyczne godziny dla 8 specjalizacji, mediana ≈ 490 h). Nagrody EXP według zatwierdzonej zasady (50% kosztu poziomu),
   Yang rosnąco 47 600 → 60 000. Format zapisu bez zmian.
2. **Naprawa dziennika sagi** — interfejs pokazywał tylko rozdziały 1–6 (cała Saga II była niewidoczna w dzienniku), licznik
   „Rozdziały x/6” i komunikat „Ukończono obie sagi”. Teraz dziennik jest pogrupowany w trzy sagi, pokazuje poziom każdej misji,
   liczy ukończone rozdziały z 14 i ma epilog trzech sag.
3. **Poprawka narzędzia audytu** — `scripts/endgame-audit-lib.ts` ustawiał nieistniejące pole `c.story` zamiast `c.storyQuests`
   (bez wpływu na wyniki, bo misje nie są przyjmowane automatycznie; poprawione dla jasności).
4. **Nowe narzędzie** `scripts/stage9-audit.ts` (sekcje: classes, bosses, beran, saga3, cap).
5. Testy: +9 (`src/game/sagaThree.test.ts`), zaktualizowane testy katalogu sagi i listy misji z bossami.

## Najważniejsze wnioski (szczegóły w dokumentach)

- **Dead end w Sadze II (S_KNIGHT):** misje 46 (Łucznik Setaou), 49 (Czarny Generał) i 51 (Generał Kor) — Sura Weapon z
  dobrym ekwipunkiem bez alchemii/Biologa (profil R) nie zabija celu w ogóle (regeneracja 10%/5 s > obrażenia), Wojownik
  Mental nie zabija Generała Kor. Saga jest liniowa, więc taka postać utyka. Z profilem C (Biolog, alchemia Rzadka) cele są
  zabijalne. → decyzja D-S1.
- **Brak twardego limitu poziomu:** po 120 EXP nadal rośnie; od poz. 125 nie ma żadnego zwykłego potwora z nagrodami
  (Przylądek daje nagrody tylko do 120). → decyzja D-C1.
- **Zbroja 90–105 ma źródło na Wiki** (Admirał Angmur / Jae-Seon Kim na Przylądku), którego gra nie obsługuje; biżuteria
  85–100 nie ma źródła w danych. → propozycja G2.
- **Mikstury PŻ łagodzą B1:** z automatycznymi Czerwonymi Miksturami postać +4 wygrywa 3/3 z najbliższymi bossami 90–110
  (kalibracja B1 była bez mikstur PŻ). → decyzja D-B2.
- **Bossowie:** banalni przy +0 dla ≥ 6/8 specjalizacji: Elit. Dziewięć Ogonów, Ogr Maximus, Razador; nie do pokonania
  z +9 przez jedną specjalizację: Tryton (Black Magic), Polifem (Mental); Beran-Setaou wymaga systemów endgame (zgodnie
  z założeniem). → decyzje D-B1, D-B3.
- **Sura Weapon** ≈ 0,6× mediany EXP/h od poz. 75 (≈ 780 h do 120) — bez zmian zgodnie z decyzją S1-W.

## Liczba testów

- Przed: 832 testy w 54 plikach.
- Po: 841 testów w 55 plikach (wszystkie zielone lokalnie; build i type-check zielone).

## Kontynuacja

- PR #44–#46 wdrożyły decyzje D-C1, G2, D-B1/D-B2/D-B4/D-B5 i domyślny próg suwaka 50%.
- Stage 10 (`docs/stage-10-endgame-integrity-2026-12.md`) potwierdził powtarzalność wyników bossów przy 90% i dodał
  pomiar przy domyślnym progu 50%; regresja 1–120 bez zmian.

