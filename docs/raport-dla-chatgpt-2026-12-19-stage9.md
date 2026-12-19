# Stones Chronicles — raport dla ChatGPT: Stage 9 i decyzje właściciela (19.12.2026)

Kontynuacja `docs/raport-dla-chatgpt-2026-12-19.md` (etapy 3–8, PR #19–#42). Ten dokument opisuje Stage 9 (PR #43–#46).
Wszystkie liczby to **symulacje** prawdziwym silnikiem gry (deterministyczny RNG), a nie pomiary z rozgrywki.

## 1. Projekt w skrócie

- Gra: Stones Chronicles — jednoosobowe idle MMORPG (PWA) inspirowane Metin2; poziomy 1–120, 8 specjalizacji, offline do 8 h.
- Repo: https://github.com/encopl/metin2-idle · gra: https://encopl.github.io/metin2-idle/
- Stack: React 18 + TypeScript + Vite + Dexie + Vitest; wdrożenie GitHub Pages.
- Tryb pracy: właściciel gra i decyduje z iPhone'a; Claude pracuje autonomicznie (gałąź `claude/…` → PR → zielone CI →
  squash-merge → kontrola Pages). Zmiany balansu tylko po decyzji właściciela. Dane `mob_proto`/`item_proto` nietykalne.

## 2. Co zrobiono w Stage 9

### PR #43 — Saga III, naprawa dziennika, audyty
- **Saga III „Smocze Przebudzenie”**: 8 misji (rozdziały 12–14, misje 53–60), wszystkie od poz. 120: Gigant Mag ×100
  i Polifem, Brutalny Czerwony Wódz (Góry Grzmotu); Ogr Bojowy ×100 i Ogr Maximus (Zbocze Gautama); Tryton (Nefrytowa
  Zatoka); Nemere ×5 i Razador ×5 (finał). Cele z `mob_proto`, spawny potwierdzone na polskiej Wiki. Poziom 120, żeby
  nie skracać celowo długiego endgame'u 105–120. Razem 60 misji w trzech sagach.
- **Błąd naprawiony**: dziennik sagi pokazywał tylko rozdziały 1–6 (Saga II niewidoczna) — teraz trzy sagi, 14 rozdziałów.
- **Audyty i raporty** (`docs/stage-9-report-2026-12.md` i powiązane): 8 specjalizacji, ekwipunek 90–105, bossowie,
  regresja 1–120, endgame 116–120. Nowe narzędzie `scripts/stage9-audit.ts`.

### PR #44 — limit poziomu i zbroje 90–105
- **D-C1 — limit poziomu 120**: na 120 EXP nie jest naliczany; UI „Poziom maksymalny”; stare zapisy >120 zachowują poziom.
- **G2 — zbroje 90–105 u Admirała Angmura** (Wiki: Wytwarzanie Zbroi): zbroja 70+9 → zbroja 90 danej klasy (Pancerz
  Diabel. Rogu, Szata Smoczego Jeźdźca, Pancerz Kościopłytowy, Złote Ubranie). 2× Zwój Błogosławieństwa, 3× Broszura
  Szermierki, 100× Odłamek Energii, 5 mln Yang, 100%, od poz. 90, Kamienie Duszy przechodzą. Druga ścieżka obok
  Seon-Pyeonga (zbroja 80). Czas do 120 bez zmian.

### PR #45 — bossowie
- **D-B2 + D-B5**: bossowie „na styk” przy +7 **z automatycznymi Czerwonymi Miksturami**, kalibracja na najwyższy próg
  suwaka (90%), żeby wyższy próg nie ułatwiał walk. Wynik (8 specjalizacji × 83 bossów): +0 15%, +4 36%, +7 82%, +9 96%
  wygranych; ≈ 30 mikstur na walkę (≈ 4,5 tys. Yang). Przy progu 30%: +7 tylko 14%; bez mikstur: 0%.
  Mnożniki mocy bossów wzrosły średnio ≈ ×3,4. Beran-Setaou bez zmian (kalibracja na pełny endgame).
- **D-B1**: Razador silniejszy — kalibrowany na +9 (na swoim poziomie: +7 42%, +9 96%).
- **D-B4**: bossowie 103–110 dają Yang z `mob_proto` ×20 (≈ 45 tys. za zwycięstwo zamiast ≈ 2 250), bo na 120 EXP już
  się nie nalicza.
- Panel bossów ostrzega, gdy próg mikstur jest niższy niż 90%.

### PR #46 — suwak mikstur
- Domyślny próg automatycznych mikstur PŻ: **50%** (wcześniej 30%). Ustawienie gracza jest zapamiętywane w zapisie
  (także 0% = wyłączone). Postacie, które mają już zapisany próg (np. 30%), zachowują go.

## 3. Najważniejsze wyniki audytu (symulacja, scenariusz R — dobry ekwipunek)

| Do poziomu | 30 | 50 | 75 | 90 | 105 | 120 |
|---|---|---|---|---|---|---|
| Godziny (mediana 8 specjalizacji) | 18 | 52 | 148 | 196 | 280 | ≈ 490 |

- 116–120 ≈ 17 h na poziom (Sura Weapon ≈ 26 h). Sura Weapon ≈ 0,6× mediany EXP/h od 75 — bez zmian (decyzja S1-W).
- Przeżywalność: 0 śmierci w polowaniu przy dobrym ekwipunku; mikstury PŻ w polowaniu prawie nieużywane.
- Ekwipunek: broń do 87 (łańcuch przerabiania), zbroja teraz do 90 (G2), hełm 80, tarcza 81, buty 65, biżuteria 58–62
  (biżuteria 85–100 jest w `item_proto`, ale bez potwierdzonego źródła — nie dodana).
- Sagi II misje 46/49/51 (generałowie S_KNIGHT): bez Biologa i alchemii Sura Weapon / Warrior Mental nie zabijają celu —
  właściciel zdecydował: bez zmian, na tym etapie gracz ma mieć alchemię i Biologa.

## 4. Decyzje właściciela z 19.12.2026

| Decyzja | Treść |
|---|---|
| D-S1 | misje S_KNIGHT w Sadze II bez zmian (wymagana alchemia + Biolog) |
| D-C1 | limit poziomu 120 |
| G2 | zbroje 90–105 u Admirała Angmura |
| D-B1 | Razador silniejszy |
| D-B2 | bossowie „na styk” z miksturami i +7 |
| D-B3 | Tryton i Polifem bez zmian — bossowie endgame z dobrymi nagrodami |
| D-B4 | mnożnik Yang dla bossów (wdrożono ×20 dla 103–110; zaakceptowane) |
| D-B5 | kalibracja na najwyższy próg suwaka mikstur |
| D-S3 | Saga III zostaje na poz. 120 |
| suwak | domyślnie 50%, zapamiętuje ustawienie gracza |

## 5. Stan techniczny

- 858 testów Vitest (58 plików), build i type-check zielone, każde scalenie wdrożone na GitHub Pages.
- Format zapisu i baza Dexie bez zmian (nowe pola opcjonalne, stare zapisy działają).
- Kluczowe pliki etapu: `src/game/storyQuests.ts` (sagi), `src/game/itemEvolution.ts` (G2), `src/game/expCurve.ts`
  (`MAX_CHARACTER_LEVEL`), `src/game/bossPower.ts` (mnożniki, `BOSS_CALIBRATION_REFINE`), `src/game/bossRewards.ts` (Yang ×20),
  `src/game/potions.ts` (próg 50%), `scripts/boss-gear-audit.ts` (kalibracja z miksturami, `--hp-threshold`).

## 6. Otwarte tematy

- Ręczny test na iPhonie: dziennik trzech sag, przyciski przerabiania u Angmura, ostrzeżenie przy suwaku w panelu bossów.
- Ogr Maximus pozostaje łatwiejszy od innych bossów (+0: 62%) — decyzja dotyczyła tylko Razadora.
- Misja 29 (Wódz Orków, poz. 50) po nowej kalibracji wymaga pełnego ekwipunku +7 i mikstur; słabsza postać czeka na
  misji (polowanie dalej działa).
- Ścieżki Angmura 105–115 (Ubranie Morfa i in.) wymagają materiałów bez źródła w grze — niewdrożone.
- Na poz. 120 nagrody EXP (także z misji Sagi III) przepadają; nagrodą jest Yang i drop.
