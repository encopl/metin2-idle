# Stage 13 — Postać → Statystyki (19.12.2026)

Cel: profesjonalny ekran statystyk postaci inspirowany klasycznym oknem postaci MMORPG (referencja: screeny M2idle),
bez zmian mechaniki, balansu, walki, EXP, dropu, VNUM-ów ani formatu zapisu Dexie.

## 1. Audyt

- Dotychczasowa „Karta postaci” (`App.tsx`, widok `karta`): siatka 7 liczb (PŻ, atak, obrona, atak/obrona mag., uniki, Yang),
  pasek PE i lista 4 atrybutów z przyciskami +1. Większość bonusów liczonych przez silnik (`characterBonuses`) nie była widoczna.
- Silnik ma komplet danych: `characterBonuses`, `equipmentBonuses`, `mobRaceDamageBonus`, `mobElementResistance`,
  `equipmentApplyResistance`, `expDoubleChance`, `regenBonusPercent`, Smocza Alchemia, Biolog, chowańce.
- Wzór ciosu gracza był wpisany bezpośrednio w pętlę `simulate` — nie dało się go odczytać bez duplikowania.
- Brak w silniku: rekomendacji builda, blokady rozdawania punktów w walce, szybkości zaklęć, obron przed klasami/broniami,
  zakresu min–max obrażeń (cios jest deterministyczny, losowe są tylko krytyk ×2 i przeszycie). Tych elementów **nie dodano**.

## 2. Refaktoryzacja silnika (bez zmiany wyników)

W `src/engine/idle.ts` wydzielono z istniejących miejsc (te same wzory, ta sama kolejność rzutów losowych):

- `playerHitBaseDamage` — cios gracza przed premią „silny przeciwko” i krytykiem; `simulate` używa go teraz zamiast kodu inline,
- `playerCriticalChance`, `healSkillAmount` — używane przez `simulate`,
- `equippedApplyTotal` — używane przez `characterBonuses`,
- `stealPercents`, `killRecoveryPercents` — używane przez `applyDragonSoulSteal` / `applyDragonSoulKillRecovery`,
- `enemyFor` — wyeksportowany (profil celu: cel polowania lub konstrukt treningowy).

Wszystkie 916 wcześniejszych testów przechodzi bez zmian.

## 3. Nowy ekran

`src/game/characterSheet.ts` (czysta logika, bez nowych formuł) + `src/CharacterStatsPanel.tsx` (UI). Podzakładka nazywa się
teraz „Statystyki” (id widoku `karta` bez zmian, więc powiadomienia i skróty działają jak wcześniej).

1. **Karta postaci** — avatar klasy, nick, poziom, klasa · specjalizacja, PŻ/PE z paskami, bieżąca aktywność, EXP w %.
2. **Punkty statystyk** — VIT/INT/STR/DEX (wartość / 90, bonus z ekwipunku i alchemii, opis działania), przyciski +1
   (to samo `allocateStatus` co wcześniej, obszar 44 px), stan rozdawania (punkty, limit). Silnik pozwala rozdawać punkty w walce,
   więc ekran to mówi wprost — nie dodano blokady. Rekomendacji builda nie ma w grze, więc nie jest pokazywana.
3. **Statystyki pochodne** — wartości końcowe, w nawiasie wkład ekwipunku:
   Obrażenia i obrona · Szybkości · Atrybuty (zawsze widoczne) oraz zwijane: Silny przeciwko · Odporności i obrona specjalna ·
   Pozostałe (pokazują aktywne bonusy, zerowe wypisane jednym wierszem).
4. **Wpływ atrybutów** — dla każdej umiejętności ścieżki: aktualny efekt (obrażenia/leczenie) i zmiana za +1 punkt każdego
   atrybutu, wyliczona tym samym silnikiem; pasywne oznaczone „bez skalowania”.
5. **Szacowany cios** — zwykły atak i każda umiejętność ofensywna przeciw aktualnemu celowi: cios, krytyk (×2), szansa na krytyk,
   cios przeszywający. Test porównuje wynik z rzeczywistym `simulate` (identyczna liczba w dzienniku walki).
6. **Bonusy czasowe** — wzmocnienia z wypraw, chowańce (aktywny/nieaktywny) i założone przedmioty czasowe z pozostałym czasem.

Desktop (≥ 900 px): karta postaci na całą szerokość, statystyki pochodne w lewej kolumnie, reszta w prawej.

## 4. Testy

- `npm run build` (testy node, `tsc -b`, Vitest, Vite): OK — 63 pliki, **926 testów** (+10 w `characterSheet.test.ts`).
- Nowe testy: wartości = `characterBonuses`/`equipmentBonuses`, zmiana po założeniu broni, rozbicie atrybutów, grupy,
  szacowany cios zwykły i umiejętności == obrażenia z `simulate`, skalowanie DEX (Ninja) i INT (leczenie), stan punktów, bonusy czasowe.
- Chromium headless (build produkcyjny) przy 320 / 390 / 1280 px: brak przewijania poziomego, brak błędów JS aplikacji
  (jedynie zablokowane w sandboksie ikony m2icondb i Wiki). Scenariusz: nowa postać → wzbogacenie zapisu w IndexedDB →
  odświeżenie → Postać → +1 DEX (wartość 40 → 41, cios Zasadzki 1004 → 1014) → przejścia Ekwipunek/Walka/Pulpit/Postać →
  odświeżenie strony (punkt zachowany w Dexie).
- Nie testowano na fizycznym iPhonie / w trybie PWA na iOS.

## 5. Ograniczenia

- Szacunek dotyczy zwykłego polowania; walka z bossem i Wieża mają osobne wzory i nie są tu pokazywane.
- „Silny przeciwko” zawiera wspólną premię przeciwko potworom (chowaniec, Biolog, alchemia) — tak liczy ją silnik.
- Wkład ekwipunku dla PŻ/PE nie obejmuje premii procentowych (silnik nie rozdziela tych źródeł).

## 6. Ekwipunek → Wyposażenie i plecak (dodane 19.12.2026, druga referencja M2idle)

`src/game/inventoryView.ts` (czysta logika) + zmiany w `App.tsx`, `ItemIcon.tsx`, `style.css`.

- **Wyposażenie w układzie postaci** (siatka 4 kolumny): hełm, fryzura i kostium u góry; broń i zbroja jako wysokie sloty;
  tarcza, kolczyki, bransoleta, naszyjnik obok; pas i buty pod zbroją. Puste sloty z nazwą i przerywaną ramką.
  Akcje slotów (załóż/zdejmij) bez zmian.
- **Plecak ze stronami** I, II, III… po 45 pól (5 × 9), puste pola dopełniają stronę jak w klasycznym ekwipunku.
- **Sortuj** — przełącza kolejność wyświetlania: wg zdobycia / wg rodzaju (broń, zbroja, kostiumy, użytkowe…).
  Zapis postaci i kolejność w nim się nie zmieniają; wybór pamięta urządzenie.
- **Zaznacz** — tryb zaznaczania do sprzedaży: dotknięcie zaznacza przedmiot, pasek pokazuje liczbę sztuk i Yang,
  „Sprzedaj” używa istniejącej funkcji sprzedaży (`sellItems`, po `entryId`), z potwierdzeniem i ostrzeżeniem o Kamieniach Duszy.
  Niesprzedawalne i zablokowane są przygaszone.
- **Zablokuj** — tryb blokowania: dotknięcie blokuje/odblokowuje przedmiot (🔒). Zablokowanego nie sprzedasz w plecaku
  (ani pojedynczo, ani zbiorczo). Blokady są ustawieniem urządzenia (`localStorage`, per postać) — **nie trafiają do zapisu Dexie
  ani do eksportu**, zgodnie z zakazem zmiany formatu zapisu.

Pominięte, bo gra tego nie ma: „Zestaw główny / Zestaw PvP” (brak zestawów i PvP), „Zablokowane w walce” (silnik pozwala
zmieniać wyposażenie w walce).

Testy: `inventoryView.test.ts` (+6). Chromium 320/390/1280 px: brak przewijania poziomego; scenariusz: 54 przedmioty → 2 strony,
blokada pierwszego, zaznaczenie 4 (zablokowany pominięty) → sprzedaż 3 pozycji, sortowanie, strona II, odświeżenie
(blokada i sortowanie zachowane). `npm run build`: 64 pliki, 932 testy.

Ograniczenie: blokada nie chroni przed sprzedażą w „Podsumowaniu łupów” po walce (ono sprzedaje po VNUM-ie, nie po pozycji).

## 7. Umiejętności i oryginalne grafiki (dodane 19.12.2026)

**Postać → Umiejętności** (`src/SkillsPanel.tsx`): nagłówek ścieżki, karta „Punkty umiejętności” (licznik punktów,
księgi i Kamienie Duchowe w plecaku), karty umiejętności: oryginalna ikona, nazwa, etap (Poziom / Mistrz Mx / Wielki Mistrz Gx /
Perfekcyjny), licznik do następnej próby, „Postęp rozwoju” etapu, opis (rodzaj, PE, odnowienie, efekt z Wiki bez znaczników,
skalowanie z Wiki oraz rzeczywiste skalowanie z silnika) i jeden przycisk akcji (+1 punkt / Czytaj księgę / Kamień Duchowy) —
te same funkcje co wcześniej.

**Oryginalne grafiki w samej grze.** `scripts/fetch-original-icons.mjs` + workflow `fetch-original-icons.yml` (GitHub Actions)
pobierają grafiki z M2 IconDB i oficjalnej polskiej Wiki i zapisują je w `public/icons/items` i `public/icons/skills`
(mapy: `public/data/item_icons.json`, `public/data/skill_icons.json`, raport braków: `docs/icons/fetch-report.json`).
Gra używa ich w pierwszej kolejności — działają offline (PWA) i nie zależą od zewnętrznych serwerów.

- Umiejętności: 70/74 stron Wiki, **wszystkie 48 umiejętności 8 ścieżek** mają oryginalną ikonę.
- Przedmioty: 4 958 z 5 742 VNUM-ów (warianty „+N” dzielą ikonę). Z przedmiotów wypadających z potworów brak tylko:
  Kamień Witalności+4 i Szkat. Dziewięciu Ogonów. Pozostałe braki to głównie kostiumy, Smocze Kamienie i przedmioty questowe
  spoza dropu — dla nich zostaje rysunek zastępczy, dopóki źródło nie da grafiki.
- Puste sloty wyposażenia: sama ramka z nazwą (bez rysunków zastępczych).
- Dolny pasek nawigacji, Yang i avatar postaci: oryginalne ikony Metin2 (zwój, hełm, torba, miecz, kilof, mapa; Yang z Wiki;
  avatar = ikona pierwszej umiejętności ścieżki).

Do zrobienia w kolejnych krokach (nadal emoji): ekran tworzenia postaci (klasy), skróty Pulpitu, karty bossów/potworów
(grafiki potworów nie są jeszcze pobierane), NPC i część etykiet w zakładkach Walka/NPC/Więcej.

## 8. Oryginalne grafiki na wszystkich ekranach (19.12.2026)

- `scripts/fetch-original-art.mjs` (Wiki: obraz główny strony → plik pasujący nazwą → wyszukiwarka stron i plików) +
  `scripts/compress-art.mjs` (WebP 160 px) → `public/art/{mobs,npcs,maps,pets,classes}`, mapa `public/data/art.json`.
  Potwory/bossowie 1 386, NPC 303, mapy 118, chowańce 2, portrety klas 4 (oryginalne portrety wyboru postaci). Razem ok. 13 MB.
- Ekrany: tworzenie postaci (portrety klas), pasek postaci (portret klasy), Pulpit (portret aktualnego przeciwnika, ikony alertów,
  skrótów i dziennika), Walka (portret celu, statusy trucizny/ognia/ogłuszenia/spowolnienia = ikony umiejętności,
  portrety w rekomendacjach i na mapie łowieckiej), Bossowie (portret przy każdym bossie i w trwającej walce), Wyprawy,
  Kompani (portrety chowańców), Osiągnięcia (ikona nagrody), Questy i zlecenia (portrety celów), Co dalej? (ikony),
  Wygląd broni (portret bossa z osiągnięcia / ikona broni zamiast rysunków SVG), Alchemia i plecak.
- Dziennik walki: tekst bez emoji, obok wpisu oryginalna ikona.
- Przedmioty bez grafiki w źródłach nie dostają już rysunku zastępczego — kafelek pokazuje nazwę.

Braki źródeł (zostaje pusta ramka lub nazwa): 30 ze 153 bossów (głównie warianty „Wielkanocny Metin”, część Metinów i
przeciwników z nazwą-skrótem z mob_proto), chowaniec Fenek, ok. 780 przedmiotów spoza dropu (kostiumy, Smocze Kamienie, questowe).

## 9. Plecak 10 stron, Smocze Kamienie, Skrzynia Zwierzaka, koło alchemii (19.12.2026)

- Plecak ma zawsze 10 stron (I–X, po 45 pól); przy większej liczbie przedmiotów dochodzą kolejne.
- Ikony Smoczych Kamieni: wszystkie 30 (6 rodzajów × 5 klas, od Surowego do Legendarnego) — `public/icons/dragonsoul`,
  dobierane po VNUM-ie kamienia (110000–164999). Skrzynia Zwierzaka (przedmiot bez VNUM-u) — ikona z Wiki
  (`public/icons/named`), Cor Draconis z bossa — ikona Cor Draconis (szlif.). Mapa: `public/data/extra_icons.json`.
- Smocza Alchemia: graficzne koło (oryginalne okno „Alchemia Smoczych Kamieni” z Metin2), w kolorowych gniazdach założone kamienie:
  biały — Diament, czerwony — Rubin, zielony — Jadeit, niebieski — Szafir, pomarańczowy — Granat, czarny — Onyks.
  Fioletowe gniazdo (Ametyst) jest nieaktywne — tego kamienia nie ma w tej wersji gry. Dotknięcie gniazda: bonusy i „Zdejmij”.
  Lista bonusów gniazd przeniesiona do zwijanej sekcji.
- Ikony przekazywane po VNUM-ie we wszystkich listach (plecak, wyposażenie, dropy, podsumowanie łupów).
- Smocze Kamienie i Odłamki Smoczego Kamienia (VNUM 30270) nie są pokazywane w plecaku — mają osobny „Ekwipunek alchemii”
  w zakładce Smocza Alchemia (siatka z ikonami, szczegóły, Załóż/Zdejmij). To podział widoku: zapis postaci bez zmian,
  automatyczna wymiana odłamków na Cor Draconis działa jak wcześniej. Cor Draconis zostaje w plecaku.
- Poprawiony układ kart „Twoje Smocze Kamienie” na telefonie (przyciski pod opisem zamiast nachodzenia na tekst).

## 10. Nakładki kosmetyczne broni (19.12.2026)

- Podgląd każdej nakładki to **oryginalna ikona broni** (założonej przez gracza, a bez broni — wzorcowej) z autorskim efektem
  nakładki (`src/WeaponSkinLook.tsx`, `fx` w `weaponSkins.ts`): zabarwienie samej broni (maska z kształtu ikony), poświata
  i animowane cząsteczki. Rodzaje efektów: połysk stali, żar, płomienie, błyski, złote drobiny z wirującym pierścieniem,
  zaćmienie, surowa aura, szron, **zielony jad z pajęczą siecią (Pajęcza Cesarzowa)**, żrący kwas (Jad Króla), spadające liście.
- Ramki mają stały rozmiar — ikony mieszczą się w okienkach; portret bossa jako mała odznaka w rogu (gdy Wiki ma grafikę).
- Założona nakładka świeci też na slocie broni w Wyposażeniu. Efekty respektują ustawienie „ogranicz ruch” w systemie.
- Nadal wyłącznie wygląd — bez wpływu na obrażenia, bonusy i zapis (zapis trzyma tylko identyfikator nakładki, jak wcześniej).

## 11. Ulepszanie: porażka bez zwoju niszczy przedmiot (19.12.2026)

Decyzja właściciela: jak w Metin2 — zwykłe ulepszanie u Kowala/w plecaku bez zwoju przy porażce **niszczy** przedmiot
(także przy jawnej tabeli Idle; wcześniej przedmiot zostawał). Przed próbą gra pyta o potwierdzenie i ostrzega o osadzonych
Kamieniach Duszy. Ochrona: zwoje z plecaka, teraz dostępne bezpośrednio przy przedmiocie („Ulepsz z: …”, z szansą i skutkiem
porażki) — Zwój Błogosławieństwa i Podręcznik Kowala obniżają poziom o 1, Zwój Boga Smoków ma własną szansę i też obniża,
Zwój Wojny działa do +3 bez ryzyka. Magiczny Metal według Wiki jest materiałem do wytworzenia Zwoju Boga Smoków, a nie zwojem.
Szanse i koszty bez zmian.
