# Audyt 8 specjalizacji (Stage 9, 19.12.2026)

> **SYMULACJA**, nie pomiar z gry. Pełna tabela (8 specjalizacji × 7 poziomów × 3 profile): `docs/sim/stage9-classes.md`.
> Profile: **B** = wyposażenie +4; **R** = referencja krzywej EXP (+7 od 40, +9 od 75, Kamienie Duszy +3/+4, umiejętności,
> mikstury PE, bez alchemii/Biologa/chowańca); **D** = pełny endgame (+9, kamienie +4, Biolog, alchemia Legendarna, Mini Azrael).
> Każdy pomiar: 1 h polowania na najlepszym celu z rankingu gry + 3 walki z najbliższym bossem. Mikstury PŻ: Czerwona (D), próg 30%.

## 1. Czas do poziomu 120 (scenariusz R, `docs/sim/stage9-progression-R.md`)

| Spec | → 75 | → 90 | → 105 | → 120 | 90–105 | 105–120 | 116–120 |
|---|---|---|---|---|---|---|---|
| Warrior Body | 148 | 196 | 283 | 498 | 88 | 214 | 62 |
| Warrior Mental | 162 | 211 | 304 | 532 | 93 | 228 | 66 |
| Sura Weapon | 195 | 272 | 418 | 781 | 145 | 364 | 104 |
| Sura Black Magic | 148 | 201 | 274 | 483 | 73 | 210 | 62 |
| Shaman Dragon | 140 | 186 | 258 | 461 | 72 | 203 | 68 |
| Shaman Healer | 142 | 187 | 258 | 460 | 71 | 202 | 67 |
| Ninja Blade | 169 | 226 | 330 | 584 | 104 | 254 | 74 |
| Ninja Archer | 128 | 174 | 239 | 481 | 65 | 242 | 86 |

Mediana ≈ 490 h do 120 (bez zmian względem etapu 8). Na 116–119 mediana ≈ 17 h na poziom (Sura Weapon ≈ 26 h).

## 2. EXP/h profilu R względem mediany (1,00 = mediana)

| Spec | 30 | 50 | 75 | 90 | 105 | 116 | 120 |
|---|---|---|---|---|---|---|---|
| body | 1.00 | 1.05 | 1.12 | 0.96 | 0.99 | 1.08 | 1.11 |
| mental | 0.95 | 1.00 | 1.03 | 0.90 | 0.90 | 1.01 | 1.01 |
| weapon | 1.00 | 1.00 | 0.64 | 0.59 | 0.57 | 0.66 | 0.63 |
| black-magic | 0.84 | 0.79 | 0.91 | 1.22 | 1.01 | 1.13 | 1.08 |
| dragon | 1.06 | 0.95 | 1.03 | 1.04 | 2.09 | 1.00 | 1.00 |
| healer | 1.06 | 0.94 | 1.06 | 1.08 | 2.14 | 1.00 | 1.00 |
| blade | 0.97 | 1.01 | 0.87 | 0.81 | 0.84 | 0.91 | 0.91 |
| archer | 1.65 | 1.02 | 0.97 | 1.16 | 3.01 | 0.80 | 0.79 |

Na poz. 105 Szaman i Ninja Archer wybierają Łowcę Setaou (poz. 89, Grota Wygnańców) z 2–3× wyższym EXP/h niż reszta
(Czerwony Asasyn na Przylądku). To efekt rankingu celów, nie błąd; od 116 wszyscy polują na Przylądku.

## 3. Przeżywalność i mikstury PŻ

- Profil R i D: **0 śmierci** na godzinę na każdym badanym poziomie (30–120) we wszystkich specjalizacjach.
- Profil B (+4): pojedyncze zużycia mikstur PŻ w polowaniu (0–1/h), 0 śmierci. Koszt mikstur PŻ w polowaniu jest pomijalny.
- Walki z bossami: 0–4 Czerwone Mikstury na walkę przy B, 0–2 przy R. Mikstury realnie podnoszą odsetek wygranych przy
  słabym sprzęcie (zob. `docs/boss-audit-2026-12.md`, decyzja D-B2).

## 4. Skuteczność w bossach (postać na poziomie bossa, bez mikstur PŻ — `boss-gear-audit.ts`)

| Spec | +0 | +4 | +7 | +9 |
|---|---|---|---|---|
| body | 10% | 33% | 81% | 92% |
| mental | 12% | 30% | 85% | 92% |
| weapon | 10% | 22% | 71% | 90% |
| black-magic | 27% | 39% | 87% | 92% |
| dragon | 22% | 37% | 84% | 98% |
| healer | 32% | 53% | 98% | 99% |
| blade | 34% | 67% | 96% | 98% |
| archer | 27% | 51% | 92% | 97% |

Healer po etapie 8 jest nadal najmocniejszy przeciw bossom przy niskim ulepszeniu (+0: 32%), ale różnica do Ninja Blade
jest mała. Sura Weapon jest najsłabsza (+7: 71%).

## 5. Zależność od ekwipunku

- EXP/h rośnie z ekwipunkiem przede wszystkim przez szybsze zabijanie (body): poz. 105 B → R → D ≈ 0,74 → 1,30 → 5,78 mln EXP/h (D przechodzi na Łowcę Setaou), poz. 120 ≈ 0,78 → 1,38 → 2,52 mln EXP/h.
- Bossowie: +0 → +9 podnosi odsetek wygranych z 10–34% do 90–99% (cel B1 spełniony).
- Na 90 → 105 EXP/h spada u większości specjalizacji (najlepsze cele zmieniają się na potwory Przylądka 95–99 z wysoką
  obroną), co wraz z kosztem poziomów tworzy celowo długi endgame.

## 6. Dostępność gearu dla klas

Każda klasa ma ten sam pułap źródeł: broń 87 (łańcuch przerabiania), zbroja 80, hełm 80, tarcza 81, buty 65,
biżuteria 58–62. Szczegóły i luki: `docs/gear-audit-90-105-2026-12.md`.

## 7. Dead endy (najważniejsze)

Saga jest liniowa, więc misja, której celu nie da się zabić, blokuje całą resztę opowieści (także Sagę III).

| Misja (poz.) | Cel | R: s/zab. (body · mental · weapon · black-magic · dragon · healer · blade · archer) | C: weapon |
|---|---|---|---|
| 46 (99) | Łucznik Setaou (93, KNIGHT) | 33 · 38 · **∞** · 20 · 22 · 24 · 35 · 17 | 31 |
| 49 (108) | Czarny Generał (99, S_KNIGHT) | 180 · 450 · **∞** · 113 · 225 · 225 · 129 · 300 | 300 |
| 51 (113) | Generał Kor (101, S_KNIGHT) | 900 · **∞** · **∞** · 180 · 900 · 900 · 180 · 300 | 900 |

„∞” = brak zabicia w 15 minutach (regeneracja celu 10–14% co 3–5 s przewyższa obrażenia). Z Biologiem i alchemią (profil C)
każda specjalizacja zabija te cele, ale Sura Weapon potrzebuje ≈ 3 h na 12 Generałów Kor. Rekomendacja: decyzja D-S1.

## 8. Najważniejsze różnice między buildami

- **Sura Weapon** — najwolniejsza od 75 (≈ 0,6× mediany), najsłabsza w bossach; bez zmian (decyzja S1-W).
- **Ninja Blade** — najlepszy w bossach przy niskim ulepszeniu, nieco wolniejszy w polowaniu (≈ 0,85–0,9×).
- **Ninja Archer** — najszybszy do 105, potem najwolniejszy z „dystansowych” (0,8× na 116–120).
- **Szaman Healer / Dragon** — równi w polowaniu; Healer po osłabieniu leczenia z bossami nadal wysoko (+7: 98%).
- **Warrior Body / Mental, Sura Black Magic** — blisko mediany.

Zmiany balansu klas nie zostały wprowadzone (wymagają decyzji właściciela).
